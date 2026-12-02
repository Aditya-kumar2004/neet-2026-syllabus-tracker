export const DEFAULT_PUBLIC_SITE_URL = "https://neetsyllabus.vercel.app";

/**
 * Formats a local Date into YYYY-MM-DD without UTC midnight drift.
 */
export function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysToDateString(dateStr, offsetDays) {
  const [y, m, d] = String(dateStr).split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + offsetDays);
  return getLocalDateString(dt);
}

export function formatReadableDate(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return "";
  }
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function formatTime12Hour(timeStr) {
  const [hourRaw, minuteRaw] = String(timeStr || "21:00").split(":");
  const hour = Number(hourRaw);
  const minute = Number(minuteRaw || 0);
  if (!Number.isFinite(hour)) {
    return timeStr || "09:00 PM";
  }
  const period = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 || 12;
  return `${String(hour12).padStart(2, "0")}:${String(minute).padStart(2, "0")} ${period}`;
}

export function parseTimeToMinutes(timeStr) {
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

export function addMinutesToTime(timeStr, offsetMinutes) {
  const base = parseTimeToMinutes(timeStr);
  if (base === null) {
    return "21:30";
  }
  const clamped = Math.min(23 * 60 + 59, Math.max(0, base + offsetMinutes));
  const hh = String(Math.floor(clamped / 60)).padStart(2, "0");
  const mm = String(clamped % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function calculateDurationMinutes(startTime, endTime) {
  const startMin = parseTimeToMinutes(startTime);
  const endMin = parseTimeToMinutes(endTime);
  if (startMin === null || endMin === null || endMin <= startMin) {
    return 0;
  }
  return endMin - startMin;
}

export function formatDurationLabel(startTime, endTime) {
  const mins = calculateDurationMinutes(startTime, endTime);
  if (mins <= 0) {
    return "";
  }
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) {
    return `${h} ${h === 1 ? "hr" : "hrs"} ${m} ${m === 1 ? "min" : "mins"}`;
  }
  if (h > 0) {
    return `${h} ${h === 1 ? "hour" : "hours"}`;
  }
  return `${m} ${m === 1 ? "min" : "mins"}`;
}

function buildDateTimeMs(dateStr, timeStr, second = 0) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = String(timeStr || "21:00")
    .split(":")
    .map(Number);
  return new Date(
    y,
    m - 1,
    d,
    Number.isFinite(hh) ? hh : 21,
    Number.isFinite(mm) ? mm : 0,
    second,
  ).getTime();
}

function formatDiffParts(diffMs) {
  const totalSeconds = Math.max(0, Math.floor(diffMs / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const parts = [];
  if (days > 0) {
    parts.push(`${days} ${days === 1 ? "Day" : "Days"}`);
  }
  parts.push(`${String(hours).padStart(2, "0")} Hours`);
  parts.push(`${String(minutes).padStart(2, "0")} Minutes`);
  parts.push(`${String(seconds).padStart(2, "0")} Seconds`);
  return { days, hours, minutes, seconds, formatted: parts.join(" : ") };
}

/**
 * Computes decreasing live countdown values supporting Start Time + Finish Time windows.
 */
export function getRemainingCountdown(
  targetDate,
  targetTime,
  nowMs,
  startTime = "",
) {
  if (!targetDate || !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
    return {
      isOverdue: false,
      phase: "unscheduled",
      isStartingSoon: false,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      urgency: "calm",
      countdownHeading: "Decreasing Countdown Timer",
      shortLabel: "No deadline set",
    };
  }

  const hasValidStart =
    typeof startTime === "string" && /^\d{2}:\d{2}$/.test(startTime);
  const startMs = hasValidStart
    ? buildDateTimeMs(targetDate, startTime, 0)
    : null;
  const endMs = buildDateTimeMs(targetDate, targetTime || "21:00", 59);

  if (startMs !== null && nowMs < startMs) {
    const diffMs = startMs - nowMs;
    const isStartingSoon = diffMs <= 5 * 60 * 1000;
    const { days, hours, minutes, seconds, formatted } = formatDiffParts(diffMs);
    let urgency = "calm";
    if (diffMs <= 30 * 60 * 1000) {
      urgency = "urgent";
    } else if (diffMs < 24 * 3600 * 1000) {
      urgency = "soon";
    }

    return {
      isOverdue: false,
      phase: "upcoming",
      isStartingSoon,
      days,
      hours,
      minutes,
      seconds,
      urgency,
      countdownHeading: isStartingSoon
        ? "Starting Within 5 Minutes!"
        : "Starts In",
      shortLabel: `${formatted} until start`,
    };
  }

  const diffMs = endMs - nowMs;
  if (diffMs <= 0) {
    const passedHours = Math.floor(Math.abs(diffMs) / 3600000);
    return {
      isOverdue: true,
      phase: "overdue",
      isStartingSoon: false,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      urgency: "overdue",
      countdownHeading: "Session Window Finished",
      shortLabel:
        passedHours > 0
          ? `Finish time passed (${passedHours} hours ago)`
          : "Finish time reached — mark completed when finished",
    };
  }

  const { days, hours, minutes, seconds, formatted } = formatDiffParts(diffMs);
  let urgency = "calm";
  if (startMs !== null || diffMs < 3 * 3600 * 1000) {
    urgency = "urgent";
  } else if (diffMs < 24 * 3600 * 1000) {
    urgency = "soon";
  }

  return {
    isOverdue: false,
    phase: startMs !== null ? "in_progress" : "countdown",
    isStartingSoon: false,
    days,
    hours,
    minutes,
    seconds,
    urgency,
    countdownHeading:
      startMs !== null
        ? "In Progress — Time Left to Finish"
        : "Decreasing Countdown Timer",
    shortLabel:
      startMs !== null ? `${formatted} left to finish` : `${formatted} remaining`,
  };
}

/**
 * Resolves stored topic identifiers into human-readable subject/unit/topic objects.
 */
export function resolveTargetTopics(topicIds, topicLookup) {
  if (!Array.isArray(topicIds) || !topicLookup) {
    return [];
  }
  const list = [];
  for (const id of topicIds) {
    const entry = topicLookup.get(id);
    if (entry) {
      list.push({
        id,
        subject: entry.subject,
        unitNumber: entry.unit.unit,
        unitTitle: entry.unit.title,
        text: entry.topic.text,
      });
    }
  }
  return list;
}

export function getEffectivePublicOrigin() {
  if (
    typeof window !== "undefined" &&
    window.location &&
    window.location.origin.startsWith("https://") &&
    !window.location.origin.includes("localhost")
  ) {
    return window.location.origin;
  }
  return DEFAULT_PUBLIC_SITE_URL;
}

/**
 * Sends a CORS-safe simple POST request to Google Apps Script (no preflight OPTIONS).
 */
async function postToAppsScript(scriptUrl, payload) {
  const cleanUrl = String(scriptUrl || "").trim();
  if (!cleanUrl || !cleanUrl.startsWith("https://script.google.com/")) {
    throw new Error(
      "Please enter a valid Google Apps Script Web App address starting with https://script.google.com/",
    );
  }

  const response = await fetch(cleanUrl, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain;charset=utf-8",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(
      `Email server returned status ${response.status}. Check Web App access setting ("Anyone").`,
    );
  }

  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(
      "Unexpected response from Google Apps Script. Make sure you pasted the /exec Web App link.",
    );
  }

  if (!data.ok) {
    throw new Error(data.error || "Could not complete request with Google Apps Script.");
  }

  return data;
}

export async function syncTargetsToAppsScript({ config, targets, topicLookup }) {
  const enriched = targets.map((t) => ({
    ...t,
    resolvedTopics: resolveTargetTopics(t.topicIds, topicLookup),
  }));

  return postToAppsScript(config.appsScriptUrl, {
    action: "sync",
    config: {
      ...config,
      siteUrl: getEffectivePublicOrigin(),
    },
    targets: enriched,
  });
}

export async function sendInstantReminderViaAppsScript({
  config,
  allTargets,
  targetsToEmail,
  topicLookup,
  greetingHeading,
  subjectLine,
  targetDateLabel,
}) {
  const enrichedAll = allTargets.map((t) => ({
    ...t,
    resolvedTopics: resolveTargetTopics(t.topicIds, topicLookup),
  }));
  const enrichedEmail = targetsToEmail.map((t) => ({
    ...t,
    resolvedTopics: resolveTargetTopics(t.topicIds, topicLookup),
  }));

  return postToAppsScript(config.appsScriptUrl, {
    action: "send_now",
    config: {
      ...config,
      siteUrl: getEffectivePublicOrigin(),
    },
    targets: enrichedAll,
    emailTargets: enrichedEmail,
    greetingHeading,
    subjectLine,
    targetDateLabel,
  });
}
