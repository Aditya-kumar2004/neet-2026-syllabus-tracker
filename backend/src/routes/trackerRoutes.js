const express = require("express");
const { pool } = require("../db/pool");
const { requireAuth } = require("../middleware/auth");
const { sendStudyTargetReminderEmail } = require("../services/mailer");
const {
  runMorningReminderSweep,
  runPreStartReminderSweep,
} = require("../jobs/morningReminders");

const router = express.Router();
router.use(requireAuth);

async function touchUserActivity(userId) {
  try {
    await pool.query(`UPDATE users SET last_active_at = NOW() WHERE id = $1`, [userId]);
  } catch {
    // Non-blocking activity timestamp update
  }
}

function mapTargetRow(row) {
  return {
    id: row.id,
    title: row.title,
    topicIds: Array.isArray(row.topic_ids) ? row.topic_ids : [],
    resolvedTopics: Array.isArray(row.resolved_topics) ? row.resolved_topics : [],
    customTopicsText: row.custom_topics_text || "",
    targetDate: row.target_date,
    startTime: row.start_time || "",
    targetTime: row.target_time,
    emailReminderEnabled: Boolean(row.email_reminder_enabled),
    status: row.status === "completed" ? "completed" : "active",
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : "",
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : "",
    completedAt: row.completed_at ? new Date(row.completed_at).toISOString() : "",
  };
}

function mapTestRecordRow(row) {
  return {
    id: row.id,
    title: row.title,
    physics: Number(row.physics),
    chemistry: Number(row.chemistry),
    biology: Number(row.biology),
    maxPhysics: Number(row.max_physics),
    maxChemistry: Number(row.max_chemistry),
    maxBiology: Number(row.max_biology),
    total: Number(row.total),
    maxTotal: Number(row.max_total),
    recordedAt: row.recorded_at ? new Date(row.recorded_at).toISOString() : "",
  };
}

// GET /api/tracker/state
router.get("/state", async (req, res) => {
  try {
    const userId = req.user.id;

    await pool.query(
      `INSERT INTO user_progress (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
      [userId],
    );
    await touchUserActivity(userId);

    const [progRes, testsRes, targetsRes] = await Promise.all([
      pool.query(
        `SELECT completed_ids, revised_ids, exam_date, alarm_setting, theme
         FROM user_progress WHERE user_id = $1`,
        [userId],
      ),
      pool.query(
        `SELECT id, title, physics, chemistry, biology, max_physics, max_chemistry, max_biology, total, max_total, recorded_at
         FROM test_records WHERE user_id = $1 ORDER BY recorded_at ASC`,
        [userId],
      ),
      pool.query(
        `SELECT id, title, topic_ids, resolved_topics, custom_topics_text, target_date, start_time, target_time,
                email_reminder_enabled, status, created_at, updated_at, completed_at
         FROM study_targets WHERE user_id = $1 ORDER BY target_date ASC, target_time ASC`,
        [userId],
      ),
    ]);

    const prog = progRes.rows[0] || {};
    return res.status(200).json({
      ok: true,
      user: req.user,
      progress: {
        completedIds: Array.isArray(prog.completed_ids) ? prog.completed_ids : [],
        revisedIds: Array.isArray(prog.revised_ids) ? prog.revised_ids : [],
        examDate: typeof prog.exam_date === "string" ? prog.exam_date : "",
        alarmSetting:
          prog.alarm_setting && typeof prog.alarm_setting === "object"
            ? prog.alarm_setting
            : {
                alarmTime: "",
                alarmLabel: "Study and Practice Test Alarm",
                alarmEnabled: false,
              },
        theme: prog.theme === "dark" ? "dark" : "light",
      },
      testRecords: testsRes.rows.map(mapTestRecordRow),
      studyTargets: targetsRes.rows.map(mapTargetRow),
    });
  } catch (err) {
    console.error("Load tracker state error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not load your saved progress right now.",
    });
  }
});

// PUT /api/tracker/progress
router.put("/progress", async (req, res) => {
  try {
    const userId = req.user.id;
    const completedIds = Array.isArray(req.body?.completedIds)
      ? Array.from(new Set(req.body.completedIds.filter((x) => typeof x === "string")))
      : [];
    const revisedIds = Array.isArray(req.body?.revisedIds)
      ? Array.from(new Set(req.body.revisedIds.filter((x) => typeof x === "string")))
      : [];
    const examDate =
      typeof req.body?.examDate === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(req.body.examDate)
        ? req.body.examDate
        : "";
    const theme = req.body?.theme === "dark" ? "dark" : "light";
    const alarmSetting =
      req.body?.alarmSetting && typeof req.body.alarmSetting === "object"
        ? req.body.alarmSetting
        : undefined;

    if (alarmSetting !== undefined) {
      await pool.query(
        `INSERT INTO user_progress (user_id, completed_ids, revised_ids, exam_date, alarm_setting, theme, updated_at)
         VALUES ($1, $2::jsonb, $3::jsonb, $4, $5::jsonb, $6, NOW())
         ON CONFLICT (user_id) DO UPDATE SET
           completed_ids = EXCLUDED.completed_ids,
           revised_ids = EXCLUDED.revised_ids,
           exam_date = EXCLUDED.exam_date,
           alarm_setting = EXCLUDED.alarm_setting,
           theme = EXCLUDED.theme,
           updated_at = NOW()`,
        [
          userId,
          JSON.stringify(completedIds),
          JSON.stringify(revisedIds),
          examDate,
          JSON.stringify(alarmSetting),
          theme,
        ],
      );
    } else {
      await pool.query(
        `INSERT INTO user_progress (user_id, completed_ids, revised_ids, exam_date, theme, updated_at)
         VALUES ($1, $2::jsonb, $3::jsonb, $4, $5, NOW())
         ON CONFLICT (user_id) DO UPDATE SET
           completed_ids = EXCLUDED.completed_ids,
           revised_ids = EXCLUDED.revised_ids,
           exam_date = EXCLUDED.exam_date,
           theme = EXCLUDED.theme,
           updated_at = NOW()`,
        [
          userId,
          JSON.stringify(completedIds),
          JSON.stringify(revisedIds),
          examDate,
          theme,
        ],
      );
    }

    await touchUserActivity(userId);
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("Save progress error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not save progress right now.",
    });
  }
});

// POST /api/tracker/tests
router.post("/tests", async (req, res) => {
  try {
    const b = req.body || {};
    const physics = Number(b.physics);
    const chemistry = Number(b.chemistry);
    const biology = Number(b.biology);
    const maxPhysics = Number(b.maxPhysics || 180);
    const maxChemistry = Number(b.maxChemistry || 180);
    const maxBiology = Number(b.maxBiology || 360);

    if (
      !Number.isFinite(physics) ||
      !Number.isFinite(chemistry) ||
      !Number.isFinite(biology) ||
      physics < 0 ||
      chemistry < 0 ||
      biology < 0
    ) {
      return res.status(400).json({
        ok: false,
        error: "Please enter valid non-negative marks for Physics, Chemistry, and Biology.",
      });
    }

    const id =
      typeof b.id === "string" && b.id.trim()
        ? b.id.trim()
        : `test-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const title =
      typeof b.title === "string" && b.title.trim()
        ? b.title.trim()
        : "Practice Test";
    const total = physics + chemistry + biology;
    const maxTotal = maxPhysics + maxChemistry + maxBiology;
    const recordedAt = b.recordedAt ? new Date(b.recordedAt) : new Date();

    const insertRes = await pool.query(
      `INSERT INTO test_records (
         id, user_id, title, physics, chemistry, biology,
         max_physics, max_chemistry, max_biology, total, max_total, recorded_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       RETURNING *`,
      [
        id,
        req.user.id,
        title,
        physics,
        chemistry,
        biology,
        maxPhysics,
        maxChemistry,
        maxBiology,
        total,
        maxTotal,
        recordedAt.toISOString(),
      ],
    );

    await touchUserActivity(req.user.id);
    return res.status(201).json({
      ok: true,
      record: mapTestRecordRow(insertRes.rows[0]),
    });
  } catch (err) {
    console.error("Save test record error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not save practice test record.",
    });
  }
});

// PUT /api/tracker/tests/bulk (used when importing a backup file)
router.put("/tests/bulk", async (req, res) => {
  const client = await pool.connect();
  try {
    const records = Array.isArray(req.body?.testRecords) ? req.body.testRecords : [];
    await client.query("BEGIN");
    await client.query(`DELETE FROM test_records WHERE user_id = $1`, [req.user.id]);

    for (const r of records) {
      await client.query(
        `INSERT INTO test_records (
           id, user_id, title, physics, chemistry, biology,
           max_physics, max_chemistry, max_biology, total, max_total, recorded_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         ON CONFLICT (id) DO NOTHING`,
        [
          String(r.id || `test-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
          req.user.id,
          String(r.title || "Practice Test"),
          Number(r.physics || 0),
          Number(r.chemistry || 0),
          Number(r.biology || 0),
          Number(r.maxPhysics || 180),
          Number(r.maxChemistry || 180),
          Number(r.maxBiology || 360),
          Number(r.total || 0),
          Number(r.maxTotal || 720),
          r.recordedAt ? new Date(r.recordedAt).toISOString() : new Date().toISOString(),
        ],
      );
    }

    await client.query("COMMIT");
    return res.status(200).json({ ok: true });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Bulk test import error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not restore test records.",
    });
  } finally {
    client.release();
  }
});

// DELETE /api/tracker/tests/:id
router.delete("/tests/:id", async (req, res) => {
  try {
    await pool.query(
      `DELETE FROM test_records WHERE id = $1 AND user_id = $2`,
      [req.params.id, req.user.id],
    );
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("Delete test record error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not remove practice test entry.",
    });
  }
});

// POST /api/tracker/targets (Create or update target)
router.post("/targets", async (req, res) => {
  try {
    const b = req.body || {};
    const targetDate =
      typeof b.targetDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.targetDate)
        ? b.targetDate
        : "";
    if (!targetDate) {
      return res.status(400).json({ ok: false, error: "Valid target date is required." });
    }

    const id =
      typeof b.id === "string" && b.id.trim()
        ? b.id.trim()
        : `target-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const title =
      typeof b.title === "string" && b.title.trim()
        ? b.title.trim()
        : "Daily Study Target";
    const startTime =
      typeof b.startTime === "string" && /^\d{2}:\d{2}$/.test(b.startTime)
        ? b.startTime
        : "";
    const targetTime =
      typeof b.targetTime === "string" && /^\d{2}:\d{2}$/.test(b.targetTime)
        ? b.targetTime
        : "21:00";
    if (startTime && startTime >= targetTime) {
      return res.status(400).json({
        ok: false,
        error: "Target finish time must be later than start time.",
      });
    }
    const topicIds = Array.isArray(b.topicIds) ? b.topicIds : [];
    const resolvedTopics = Array.isArray(b.resolvedTopics) ? b.resolvedTopics : [];
    const customTopicsText =
      typeof b.customTopicsText === "string" ? b.customTopicsText.trim() : "";
    const emailReminderEnabled = b.emailReminderEnabled !== false;

    const existingRes = await pool.query(
      `SELECT id FROM study_targets WHERE id = $1 AND user_id = $2`,
      [id, req.user.id],
    );

    let savedRow;
    if (existingRes.rows.length > 0) {
      const updateRes = await pool.query(
        `UPDATE study_targets
         SET title = $1,
             topic_ids = $2::jsonb,
             resolved_topics = $3::jsonb,
             custom_topics_text = $4,
             target_date = $5,
             start_time = $6,
             target_time = $7,
             email_reminder_enabled = $8,
             morning_sent_on = CASE WHEN target_date <> $5 THEN '' ELSE morning_sent_on END,
             pre_start_sent_on = CASE WHEN target_date <> $5 OR COALESCE(start_time, '') <> $6 THEN '' ELSE pre_start_sent_on END,
             updated_at = NOW()
         WHERE id = $9 AND user_id = $10
         RETURNING *`,
        [
          title,
          JSON.stringify(topicIds),
          JSON.stringify(resolvedTopics),
          customTopicsText,
          targetDate,
          startTime,
          targetTime,
          emailReminderEnabled,
          id,
          req.user.id,
        ],
      );
      savedRow = updateRes.rows[0];
    } else {
      const insertRes = await pool.query(
        `INSERT INTO study_targets (
           id, user_id, title, topic_ids, resolved_topics, custom_topics_text,
           target_date, start_time, target_time, email_reminder_enabled, status
         ) VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,$6,$7,$8,$9,$10,'active')
         RETURNING *`,
        [
          id,
          req.user.id,
          title,
          JSON.stringify(topicIds),
          JSON.stringify(resolvedTopics),
          customTopicsText,
          targetDate,
          startTime,
          targetTime,
          emailReminderEnabled,
        ],
      );
      savedRow = insertRes.rows[0];
    }

    if (savedRow.status === "active" && savedRow.start_time && savedRow.email_reminder_enabled) {
      runPreStartReminderSweep().catch((sweepErr) => {
        console.warn("Immediate pre-start reminder check notice:", sweepErr.message);
      });
    }

    await touchUserActivity(req.user.id);
    return res.status(200).json({
      ok: true,
      target: mapTargetRow(savedRow),
    });
  } catch (err) {
    console.error("Save target error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not save study target right now.",
    });
  }
});

// PATCH /api/tracker/targets/:id/toggle
router.patch("/targets/:id/toggle", async (req, res) => {
  try {
    const existingRes = await pool.query(
      `SELECT id, status FROM study_targets WHERE id = $1 AND user_id = $2`,
      [req.params.id, req.user.id],
    );
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ ok: false, error: "Study target not found." });
    }

    const nextStatus =
      existingRes.rows[0].status === "completed" ? "active" : "completed";
    const completedAt = nextStatus === "completed" ? new Date().toISOString() : null;

    const updateRes = await pool.query(
      `UPDATE study_targets
       SET status = $1, completed_at = $2, updated_at = NOW()
       WHERE id = $3 AND user_id = $4
       RETURNING *`,
      [nextStatus, completedAt, req.params.id, req.user.id],
    );

    await touchUserActivity(req.user.id);
    return res.status(200).json({
      ok: true,
      target: mapTargetRow(updateRes.rows[0]),
    });
  } catch (err) {
    console.error("Toggle target status error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not update target completion status.",
    });
  }
});

// DELETE /api/tracker/targets/:id
router.delete("/targets/:id", async (req, res) => {
  try {
    await pool.query(
      `DELETE FROM study_targets WHERE id = $1 AND user_id = $2`,
      [req.params.id, req.user.id],
    );
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("Delete target error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not delete study target.",
    });
  }
});

// POST /api/tracker/targets/send-reminder
router.post("/targets/send-reminder", async (req, res) => {
  try {
    const targetIds = Array.isArray(req.body?.targetIds) ? req.body.targetIds : [];
    const recipientEmail =
      String(req.body?.recipientEmail || "").trim() || req.user.email;
    const greetingName =
      String(req.body?.studentName || "").trim() || req.user.fullName;

    let queryRes;
    if (targetIds.length > 0) {
      queryRes = await pool.query(
        `SELECT * FROM study_targets
         WHERE user_id = $1 AND id = ANY($2::varchar[])
         ORDER BY target_date ASC, target_time ASC`,
        [req.user.id, targetIds],
      );
    } else {
      queryRes = await pool.query(
        `SELECT * FROM study_targets
         WHERE user_id = $1 AND status = 'active'
         ORDER BY target_date ASC, target_time ASC
         LIMIT 5`,
        [req.user.id],
      );
    }

    if (queryRes.rows.length === 0) {
      return res.status(400).json({
        ok: false,
        error: "No active study targets found to send in the email reminder.",
      });
    }

    const targetsToEmail = queryRes.rows.map(mapTargetRow);
    const label = String(
      req.body?.targetDateLabel || targetsToEmail[0].targetDate,
    );

    try {
      await sendStudyTargetReminderEmail({
        to: recipientEmail,
        fullName: greetingName,
        targets: targetsToEmail,
        headingText: `Good Morning, ${greetingName}! Study Target Reminder (${label})`,
        subjectLine: `NEET (UG) 2026 Study Target Reminder for ${greetingName} — ${label}`,
      });
    } catch (mailErr) {
      if (mailErr && mailErr.code === "SMTP_NOT_CONFIGURED") {
        return res.status(503).json({
          ok: false,
          error:
            "Email reminder service is temporarily unavailable.",
        });
      }
      throw mailErr;
    }

    return res.status(200).json({
      ok: true,
      message: `Professional reminder email sent to ${recipientEmail}.`,
    });
  } catch (err) {
    console.error("Send target reminder error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not send reminder email right now.",
    });
  }
});

// POST /api/tracker/targets/check-reminders (Triggers due pre-start/morning sweeps safely)
router.post("/targets/check-reminders", async (_req, res) => {
  try {
    const preStartRes = await runPreStartReminderSweep();
    runMorningReminderSweep().catch(() => {});
    return res.status(200).json({
      ok: true,
      preStartSentUsers: preStartRes?.sentUsers || 0,
    });
  } catch (err) {
    console.warn("Due reminder check error:", err.message);
    return res.status(500).json({
      ok: false,
      error: "Could not check due reminders right now.",
    });
  }
});

module.exports = router;
