const cron = require("node-cron");
const { pool } = require("../db/pool");
const {
  isMailerConfigured,
  sendStudyTargetReminderEmail,
  sendPreStartTargetReminderEmail,
} = require("../services/mailer");

function getIstDateInfo(now = new Date()) {
  const dateFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const readableFmt = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const hourFmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    hourCycle: "h23",
  });
  const minuteFmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    minute: "2-digit",
  });
  const parsedHour = Number.parseInt(hourFmt.format(now), 10);
  const parsedMinute = Number.parseInt(minuteFmt.format(now), 10);
  const hourIst = Number.isFinite(parsedHour) ? (parsedHour === 24 ? 0 : parsedHour) : 0;
  const minuteIst = Number.isFinite(parsedMinute) ? parsedMinute : 0;

  return {
    todayIst: dateFmt.format(now),
    readableIst: readableFmt.format(now),
    hourIst,
    minuteIst,
    nowMinutesIst: hourIst * 60 + minuteIst,
  };
}

function parseTimeMinutes(timeStr) {
  const parts = String(timeStr || "").split(":");
  if (parts.length !== 2) {
    return null;
  }
  const hh = Number(parts[0]);
  const mm = Number(parts[1]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) {
    return null;
  }
  return hh * 60 + mm;
}

function groupRowsByUser(rows) {
  const groupedByUser = new Map();
  for (const row of rows) {
    const existing = groupedByUser.get(row.user_id) || {
      email: row.email,
      fullName: `${row.first_name} ${row.last_name}`.trim(),
      targets: [],
    };
    existing.targets.push({
      id: row.id,
      title: row.title,
      targetDate: row.target_date,
      startTime: row.start_time || "",
      targetTime: row.target_time,
      resolvedTopics: Array.isArray(row.resolved_topics) ? row.resolved_topics : [],
      customTopicsText: row.custom_topics_text || "",
    });
    groupedByUser.set(row.user_id, existing);
  }
  return groupedByUser;
}

function formatDoctorDisplayName(fullName) {
  const cleanName = String(fullName || "")
    .trim()
    .replace(/^dr\.?\s+/i, "")
    .trim();
  return cleanName ? `Dr. ${cleanName}` : "Future Doctor";
}

async function runMorningReminderSweep(now = new Date(), deps = {}) {
  const smtpReady =
    typeof deps.smtpConfigured === "boolean"
      ? deps.smtpConfigured
      : isMailerConfigured();
  if (!smtpReady) {
    return { sentUsers: 0 };
  }

  const db = deps.db || pool;
  const mailSender = deps.sendEmail || sendStudyTargetReminderEmail;
  const { todayIst, readableIst, hourIst } = getIstDateInfo(now);

  // Wait until 07:00 AM IST before delivering morning greeting emails.
  if (hourIst < 7) {
    return { sentUsers: 0 };
  }

  // Between 07:00-11:59 AM IST, send all targets scheduled for today.
  // After 12:00 PM IST (e.g. if the server started late), only catch up targets
  // that were scheduled before today so newly created same-day afternoon targets
  // don't trigger a belated "Good Morning" email.
  const isMorningWindow = hourIst < 12;

  const res = await db.query(
    `SELECT st.*, u.first_name, u.last_name, u.email
     FROM study_targets st
     INNER JOIN users u ON u.id = st.user_id
     WHERE u.is_verified = TRUE
       AND st.status = 'active'
       AND st.email_reminder_enabled = TRUE
       AND st.target_date = $1
       AND COALESCE(st.morning_sent_on, '') <> $1
       AND ($2::boolean = TRUE OR (st.created_at AT TIME ZONE 'Asia/Kolkata')::date < $1::date)
     ORDER BY st.target_time ASC`,
    [todayIst, isMorningWindow],
  );

  if (res.rows.length === 0) {
    return { sentUsers: 0 };
  }

  const groupedByUser = groupRowsByUser(res.rows);

  let sentUsers = 0;
  for (const group of groupedByUser.values()) {
    const doctorName = formatDoctorDisplayName(group.fullName);

    try {
      await mailSender({
        to: group.email,
        fullName: doctorName,
        targets: group.targets,
        headingText: `Good Morning, ${doctorName}! Today Is Your Study Target`,
        dateLabel: readableIst,
        subjectLine: `Good Morning ${doctorName}! Today's NEET (UG) 2026 Study Targets — ${readableIst}`,
      });

      const sentIds = group.targets.map((t) => t.id);
      await db.query(
        `UPDATE study_targets
         SET morning_sent_on = $1
         WHERE id = ANY($2::varchar[])`,
        [todayIst, sentIds],
      );
      sentUsers += 1;
    } catch (err) {
      console.error(
        `Morning target email error for ${group.email}:`,
        err.message,
      );
    }
  }

  return { sentUsers };
}

let activePreStartSweep = null;

async function runPreStartReminderSweepInternal(now = new Date(), deps = {}) {
  const smtpReady =
    typeof deps.smtpConfigured === "boolean"
      ? deps.smtpConfigured
      : isMailerConfigured();
  if (!smtpReady) {
    return { sentUsers: 0 };
  }

  const db = deps.db || pool;
  const mailSender = deps.sendPreStartEmail || sendPreStartTargetReminderEmail;
  const { todayIst, nowMinutesIst } = getIstDateInfo(now);

  const res = await db.query(
    `SELECT st.*, u.first_name, u.last_name, u.email
     FROM study_targets st
     INNER JOIN users u ON u.id = st.user_id
     WHERE u.is_verified = TRUE
       AND st.status = 'active'
       AND st.email_reminder_enabled = TRUE
       AND st.target_date = $1
       AND COALESCE(st.start_time, '') <> ''
       AND COALESCE(st.pre_start_sent_on, '') <> $1
     ORDER BY st.start_time ASC`,
    [todayIst],
  );

  if (res.rows.length === 0) {
    return { sentUsers: 0 };
  }

  const dueRows = res.rows.filter((row) => {
    const startMins = parseTimeMinutes(row.start_time);
    if (startMins === null) {
      return false;
    }
    const diff = startMins - nowMinutesIst;
    return diff >= 0 && diff <= 5;
  });

  if (dueRows.length === 0) {
    return { sentUsers: 0 };
  }

  const groupedByUser = groupRowsByUser(dueRows);
  let sentUsers = 0;

  for (const group of groupedByUser.values()) {
    const doctorName = formatDoctorDisplayName(group.fullName);
    const firstStartMins = parseTimeMinutes(group.targets[0]?.startTime);
    const minutesBefore =
      firstStartMins !== null ? Math.max(1, firstStartMins - nowMinutesIst) : 5;

    try {
      await mailSender({
        to: group.email,
        fullName: doctorName,
        targets: group.targets,
        minutesBefore,
      });

      const sentIds = group.targets.map((t) => t.id);
      await db.query(
        `UPDATE study_targets
         SET pre_start_sent_on = $1
         WHERE id = ANY($2::varchar[])`,
        [todayIst, sentIds],
      );
      sentUsers += 1;
    } catch (err) {
      console.error(
        `5-minute pre-start reminder email error for ${group.email}:`,
        err.message,
      );
    }
  }

  return { sentUsers };
}

async function runPreStartReminderSweep(now = new Date(), deps = {}) {
  if (deps && Object.keys(deps).length > 0) {
    return runPreStartReminderSweepInternal(now, deps);
  }
  if (activePreStartSweep) {
    return activePreStartSweep;
  }
  activePreStartSweep = runPreStartReminderSweepInternal(now, deps).finally(() => {
    activePreStartSweep = null;
  });
  return activePreStartSweep;
}

function startMorningReminderJob() {
  // Primary schedule every day at 07:00 AM Asia/Kolkata, plus 10-minute morning/daytime
  // catch-up (guarded by morning_sent_on <> todayIst so each user receives at most once per day).
  const morningTask = cron.schedule(
    "*/10 7-23 * * *",
    () => {
      runMorningReminderSweep().catch((err) => {
        console.error("Scheduled morning reminder job failed:", err.message);
      });
    },
    { timezone: "Asia/Kolkata" },
  );

  // Check every 1 minute for targets starting within 5 minutes.
  const preStartTask = cron.schedule(
    "* * * * *",
    () => {
      runPreStartReminderSweep().catch((err) => {
        console.error("Scheduled 5-minute pre-start reminder job failed:", err.message);
      });
    },
    { timezone: "Asia/Kolkata" },
  );

  // Brief post-startup catch-up in case the server booted after 07:00 AM IST.
  const startupTimer = setTimeout(() => {
    runMorningReminderSweep().catch((err) => {
      console.error("Startup morning reminder check failed:", err.message);
    });
    runPreStartReminderSweep().catch((err) => {
      console.error("Startup pre-start reminder check failed:", err.message);
    });
  }, 5000);
  if (typeof startupTimer.unref === "function") {
    startupTimer.unref();
  }

  return {
    stop() {
      morningTask.stop();
      preStartTask.stop();
    },
  };
}

module.exports = {
  getIstDateInfo,
  parseTimeMinutes,
  runMorningReminderSweep,
  runPreStartReminderSweep,
  startMorningReminderJob,
};
