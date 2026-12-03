const express = require("express");
const bcrypt = require("bcryptjs");
const { pool } = require("../db/pool");
const {
  normalizeEmail,
  validateEmailField,
  validatePasswordField,
  validateAdminCreateUserInput,
  validateLoginInput,
  validateAdminRoleChange,
  validateAdminDeleteUser,
} = require("../utils/validation");
const {
  signAuthToken,
  requireAuth,
  requireAdmin,
} = require("../middleware/auth");
const { getIstDateInfo } = require("../jobs/morningReminders");
const { sendAdminFeedbackReplyEmail } = require("../services/mailer");

const router = express.Router();

function getLatestIsoTimestamp(values = []) {
  let bestMs = 0;
  for (const val of values) {
    if (!val) continue;
    const ms = new Date(val).getTime();
    if (Number.isFinite(ms) && ms > bestMs) {
      bestMs = ms;
    }
  }
  return bestMs > 0 ? new Date(bestMs).toISOString() : "";
}

function formatAdminPublicUser(row) {
  const completedTopicsCount = Number(row.completed_topics_count || 0);
  const revisedTopicsCount = Number(row.revised_topics_count || 0);
  const hasRealProgress = completedTopicsCount > 0 || revisedTopicsCount > 0;
  const lastActiveAt = getLatestIsoTimestamp([
    row.last_active_at,
    row.last_test_at,
    row.last_target_at,
    hasRealProgress ? row.progress_updated_at : null,
  ]);

  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    fullName: `${row.first_name} ${row.last_name}`.trim(),
    email: row.email,
    phone: row.phone,
    location: row.location,
    role: row.role || "student",
    isVerified: Boolean(row.is_verified),
    isBlocked: Boolean(row.is_blocked),
    blockedReason: row.blocked_reason || "",
    blockedAt: row.blocked_at ? new Date(row.blocked_at).toISOString() : "",
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : "",
    lastActiveAt,
    loginCount: Number(row.login_count || 0),
    progressUpdatedAt: row.progress_updated_at
      ? new Date(row.progress_updated_at).toISOString()
      : "",
    completedTopicsCount,
    revisedTopicsCount,
    testCount: Number(row.test_count || 0),
    avgTestScore:
      row.avg_test_score !== null && row.avg_test_score !== undefined
        ? Math.round(Number(row.avg_test_score))
        : 0,
    activeTargetsCount: Number(row.active_targets_count || 0),
    completedTargetsCount: Number(row.completed_targets_count || 0),
    totalTargetsCount: Number(row.total_targets_count || 0),
  };
}

// GET /api/admin/bootstrap-status
router.get("/bootstrap-status", async (_req, res) => {
  try {
    const countRes = await pool.query(
      `SELECT COUNT(*)::int AS admin_count FROM users WHERE role = 'admin'`,
    );
    const adminCount = Number(countRes.rows[0]?.admin_count || 0);
    return res.status(200).json({
      ok: true,
      needsSetup: adminCount === 0,
    });
  } catch (err) {
    console.error("Admin bootstrap check error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not verify admin setup status.",
    });
  }
});

// POST /api/admin/setup (One-time setup strictly permitted only while zero admins exist)
router.post("/setup", async (req, res) => {
  const client = await pool.connect();
  try {
    const firstName = String(req.body?.firstName || "").trim();
    const lastName = String(req.body?.lastName || "").trim();
    const email = normalizeEmail(req.body?.email);
    const location = String(req.body?.location || "New Delhi, India").trim();
    const password = String(req.body?.password || "");
    const confirmPassword = String(req.body?.confirmPassword || "");

    if (firstName.length < 2 || lastName.length < 1) {
      return res.status(400).json({
        ok: false,
        error: "Please enter the administrator's first and last name.",
      });
    }
    const emailErr = validateEmailField(email);
    if (emailErr) {
      return res.status(400).json({ ok: false, error: emailErr });
    }
    const pwdErr = validatePasswordField(password, "Password");
    if (pwdErr) {
      return res.status(400).json({ ok: false, error: pwdErr });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({
        ok: false,
        error: "Password and confirmation password do not match.",
      });
    }

    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(928172)");

    const adminCheck = await client.query(
      `SELECT COUNT(*)::int AS admin_count FROM users WHERE role = 'admin'`,
    );
    if (Number(adminCheck.rows[0]?.admin_count || 0) > 0) {
      await client.query("ROLLBACK");
      return res.status(403).json({
        ok: false,
        error: "An administrator account is already configured. Please sign in.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const existingUser = await client.query(
      `SELECT id FROM users WHERE email = $1`,
      [email],
    );

    let adminRow;
    if (existingUser.rows.length > 0) {
      const updated = await client.query(
        `UPDATE users
         SET first_name = $1,
             last_name = $2,
             location = $3,
             password_hash = $4,
             role = 'admin',
             is_verified = TRUE,
             is_blocked = FALSE,
             blocked_reason = '',
             blocked_at = NULL,
             updated_at = NOW()
         WHERE email = $5
         RETURNING id, first_name, last_name, email, phone, location, role, is_verified, is_blocked, created_at`,
        [firstName, lastName, location, passwordHash, email],
      );
      adminRow = updated.rows[0];
    } else {
      const inserted = await client.query(
        `INSERT INTO users (first_name, last_name, email, phone, location, password_hash, role, is_verified)
         VALUES ($1, $2, $3, '0000000000', $4, $5, 'admin', TRUE)
         RETURNING id, first_name, last_name, email, phone, location, role, is_verified, is_blocked, created_at`,
        [firstName, lastName, email, location, passwordHash],
      );
      adminRow = inserted.rows[0];
    }

    await client.query(
      `INSERT INTO user_progress (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
      [adminRow.id],
    );
    await client.query("COMMIT");

    const token = signAuthToken(adminRow);
    return res.status(201).json({
      ok: true,
      message: "Admin account initialized cleanly.",
      token,
      user: formatAdminPublicUser(adminRow),
    });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Admin setup error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not initialize admin account right now.",
    });
  } finally {
    client.release();
  }
});

// POST /api/admin/login
router.post("/login", async (req, res) => {
  try {
    const check = validateLoginInput(req.body || {});
    if (!check.valid) {
      return res.status(400).json({
        ok: false,
        error: Object.values(check.errors)[0],
      });
    }

    const { email, password } = check.cleaned;
    const userRes = await pool.query(
      `SELECT id, first_name, last_name, email, phone, location, password_hash, role, is_verified, is_blocked, created_at
       FROM users WHERE email = $1`,
      [email],
    );

    if (userRes.rows.length === 0) {
      return res.status(401).json({
        ok: false,
        error: "Invalid administrator credentials.",
      });
    }

    const user = userRes.rows[0];
    const matches = await bcrypt.compare(password, user.password_hash);
    if (!matches) {
      return res.status(401).json({
        ok: false,
        error: "Invalid administrator credentials.",
      });
    }

    if (user.role !== "admin") {
      return res.status(403).json({
        ok: false,
        error: "Administrator role is required to enter the Admin Panel.",
      });
    }

    if (user.is_blocked) {
      return res.status(403).json({
        ok: false,
        error: "This administrator account is currently disabled.",
      });
    }

    const token = signAuthToken(user);
    return res.status(200).json({
      ok: true,
      message: `Welcome to Admin Panel, ${user.first_name} ${user.last_name}.`,
      token,
      user: formatAdminPublicUser(user),
    });
  } catch (err) {
    console.error("Admin login error:", err);
    return res.status(500).json({
      ok: false,
      error: "Admin login failed due to a server error.",
    });
  }
});

// Protected routes below
router.use(requireAuth, requireAdmin);

// GET /api/admin/overview
router.get("/overview", async (_req, res) => {
  try {
    const { todayIst } = getIstDateInfo();

    const [usersRes, testsRes, targetsRes, feedbackRes] = await Promise.all([
      pool.query(
        `SELECT
           COUNT(*) FILTER (WHERE role <> 'admin')::int AS total_students,
           COUNT(*) FILTER (WHERE role <> 'admin' AND is_verified = TRUE)::int AS verified_students,
           COUNT(*) FILTER (WHERE is_blocked = TRUE)::int AS blocked_students,
           COUNT(*) FILTER (WHERE role <> 'admin' AND is_verified = FALSE)::int AS unverified_students
         FROM users`,
      ),
      pool.query(`SELECT COUNT(*)::int AS total_tests FROM test_records`),
      pool.query(
        `SELECT
           COUNT(*) FILTER (WHERE status = 'active')::int AS active_targets,
           COUNT(*) FILTER (WHERE status = 'completed')::int AS completed_targets,
           COUNT(*) FILTER (WHERE morning_sent_on = $1)::int AS morning_sent_today,
           COUNT(*) FILTER (WHERE pre_start_sent_on = $1)::int AS pre_start_sent_today
         FROM study_targets`,
        [todayIst],
      ),
      pool.query(
        `SELECT
           COUNT(*)::int AS total_feedback,
           COUNT(*) FILTER (WHERE COALESCE(status, 'new') = 'new')::int AS unread_feedback
         FROM feedback_messages`,
      ),
    ]);

    const u = usersRes.rows[0] || {};
    const t = testsRes.rows[0] || {};
    const st = targetsRes.rows[0] || {};
    const fb = feedbackRes.rows[0] || {};

    return res.status(200).json({
      ok: true,
      todayIst,
      overview: {
        totalStudents: Number(u.total_students || 0),
        verifiedStudents: Number(u.verified_students || 0),
        blockedStudents: Number(u.blocked_students || 0),
        unverifiedStudents: Number(u.unverified_students || 0),
        totalTestsLogged: Number(t.total_tests || 0),
        activeTargetsCount: Number(st.active_targets || 0),
        completedTargetsCount: Number(st.completed_targets || 0),
        morningEmailsSentToday: Number(st.morning_sent_today || 0),
        preStartAlertsSentToday: Number(st.pre_start_sent_today || 0),
        totalFeedbackCount: Number(fb.total_feedback || 0),
        unreadFeedbackCount: Number(fb.unread_feedback || 0),
      },
    });
  } catch (err) {
    console.error("Admin overview error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not load admin dashboard metrics.",
    });
  }
});

// GET /api/admin/users (Never selects or returns password_hash)
router.get("/users", async (req, res) => {
  try {
    const search = String(req.query?.search || "").trim();
    const filter = String(req.query?.filter || "all").trim().toLowerCase();

    const conditions = [];
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      conditions.push(
        `(u.first_name ILIKE $${idx} OR u.last_name ILIKE $${idx} OR u.email ILIKE $${idx} OR u.location ILIKE $${idx} OR u.phone ILIKE $${idx})`,
      );
    }

    if (filter === "blocked") {
      conditions.push("u.is_blocked = TRUE");
    } else if (filter === "verified") {
      conditions.push("u.role <> 'admin' AND u.is_verified = TRUE AND u.is_blocked = FALSE");
    } else if (filter === "unverified") {
      conditions.push("u.role <> 'admin' AND u.is_verified = FALSE AND u.is_blocked = FALSE");
    } else if (filter === "admins") {
      conditions.push("u.role = 'admin'");
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const usersRes = await pool.query(
      `SELECT
         u.id,
         u.first_name,
         u.last_name,
         u.email,
         u.phone,
         u.location,
         u.role,
         u.is_verified,
         u.is_blocked,
         u.blocked_reason,
         u.blocked_at,
         u.created_at,
         u.last_active_at,
         COALESCE(u.login_count, 0) AS login_count,
         up.updated_at AS progress_updated_at,
         jsonb_array_length(COALESCE(up.completed_ids, '[]'::jsonb)) AS completed_topics_count,
         jsonb_array_length(COALESCE(up.revised_ids, '[]'::jsonb)) AS revised_topics_count,
         COALESCE(tr.test_count, 0) AS test_count,
         tr.avg_test_score,
         tr.last_test_at,
         COALESCE(st.active_targets_count, 0) AS active_targets_count,
         COALESCE(st.completed_targets_count, 0) AS completed_targets_count,
         COALESCE(st.total_targets_count, 0) AS total_targets_count,
         st.last_target_at
       FROM users u
       LEFT JOIN user_progress up ON up.user_id = u.id
       LEFT JOIN (
         SELECT user_id,
                COUNT(*)::int AS test_count,
                AVG(total) AS avg_test_score,
                MAX(COALESCE(created_at, recorded_at)) AS last_test_at
         FROM test_records
         GROUP BY user_id
       ) tr ON tr.user_id = u.id
       LEFT JOIN (
         SELECT user_id,
                COUNT(*) FILTER (WHERE status = 'active')::int AS active_targets_count,
                COUNT(*) FILTER (WHERE status = 'completed')::int AS completed_targets_count,
                COUNT(*)::int AS total_targets_count,
                MAX(GREATEST(updated_at, created_at, COALESCE(completed_at, updated_at))) AS last_target_at
         FROM study_targets
         GROUP BY user_id
       ) st ON st.user_id = u.id
       ${whereClause}
       ORDER BY u.role = 'admin' DESC, u.created_at DESC`,
      params,
    );

    return res.status(200).json({
      ok: true,
      users: usersRes.rows.map(formatAdminPublicUser),
    });
  } catch (err) {
    console.error("Admin users query error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not load user directory.",
    });
  }
});

// GET /api/admin/users/:id/activity (Detailed user progress, scheduled tasks, test scores, & usage)
router.get("/users/:id/activity", async (req, res) => {
  try {
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      return res.status(400).json({ ok: false, error: "Invalid user ID." });
    }

    const { todayIst } = getIstDateInfo();

    const userRes = await pool.query(
      `SELECT
         u.id,
         u.first_name,
         u.last_name,
         u.email,
         u.phone,
         u.location,
         u.role,
         u.is_verified,
         u.is_blocked,
         u.blocked_reason,
         u.blocked_at,
         u.created_at,
         u.last_active_at,
         COALESCE(u.login_count, 0) AS login_count,
         up.completed_ids,
         up.revised_ids,
         up.exam_date,
         up.alarm_setting,
         up.theme,
         up.updated_at AS progress_updated_at
       FROM users u
       LEFT JOIN user_progress up ON up.user_id = u.id
       WHERE u.id = $1`,
      [targetId],
    );

    if (userRes.rows.length === 0) {
      return res.status(404).json({ ok: false, error: "User not found." });
    }

    const uRow = userRes.rows[0];
    const [testsRes, targetsRes, otpsRes] = await Promise.all([
      pool.query(
        `SELECT id, title, physics, chemistry, biology, max_physics, max_chemistry, max_biology,
                total, max_total, recorded_at, created_at
         FROM test_records
         WHERE user_id = $1
         ORDER BY recorded_at DESC`,
        [targetId],
      ),
      pool.query(
        `SELECT id, title, topic_ids, resolved_topics, custom_topics_text, target_date,
                start_time, target_time, email_reminder_enabled, status,
                morning_sent_on, pre_start_sent_on, completed_at, created_at, updated_at
         FROM study_targets
         WHERE user_id = $1
         ORDER BY target_date DESC, target_time ASC`,
        [targetId],
      ),
      pool.query(
        `SELECT id, purpose, attempts, max_attempts, expires_at, consumed_at, created_at
         FROM email_otps
         WHERE email = $1
         ORDER BY created_at DESC
         LIMIT 10`,
        [uRow.email],
      ),
    ]);

    const completedIds = Array.isArray(uRow.completed_ids) ? uRow.completed_ids : [];
    const revisedIds = Array.isArray(uRow.revised_ids) ? uRow.revised_ids : [];
    const testRecords = testsRes.rows.map((r) => ({
      id: r.id,
      title: r.title,
      physics: Number(r.physics),
      chemistry: Number(r.chemistry),
      biology: Number(r.biology),
      maxPhysics: Number(r.max_physics),
      maxChemistry: Number(r.max_chemistry),
      maxBiology: Number(r.max_biology),
      total: Number(r.total),
      maxTotal: Number(r.max_total),
      recordedAt: r.recorded_at ? new Date(r.recorded_at).toISOString() : "",
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : "",
    }));

    const studyTargets = targetsRes.rows.map((r) => ({
      id: r.id,
      title: r.title,
      topicIds: Array.isArray(r.topic_ids) ? r.topic_ids : [],
      resolvedTopics: Array.isArray(r.resolved_topics) ? r.resolved_topics : [],
      customTopicsText: r.custom_topics_text || "",
      targetDate: r.target_date,
      startTime: r.start_time || "",
      targetTime: r.target_time,
      emailReminderEnabled: Boolean(r.email_reminder_enabled),
      status: r.status === "completed" ? "completed" : "active",
      morningSentOn: r.morning_sent_on || "",
      preStartSentOn: r.pre_start_sent_on || "",
      completedAt: r.completed_at ? new Date(r.completed_at).toISOString() : "",
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : "",
      updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : "",
    }));

    const avgTestScore =
      testRecords.length > 0
        ? Math.round(testRecords.reduce((sum, t) => sum + t.total, 0) / testRecords.length)
        : 0;
    const latestTestAt = getLatestIsoTimestamp(
      testRecords.map((t) => t.createdAt || t.recordedAt),
    );
    const latestTargetAt = getLatestIsoTimestamp(
      studyTargets.flatMap((t) => [t.updatedAt, t.createdAt, t.completedAt]),
    );

    const formattedUser = formatAdminPublicUser({
      ...uRow,
      completed_topics_count: completedIds.length,
      revised_topics_count: revisedIds.length,
      test_count: testRecords.length,
      avg_test_score: avgTestScore,
      last_test_at: latestTestAt || null,
      active_targets_count: studyTargets.filter((t) => t.status === "active").length,
      completed_targets_count: studyTargets.filter((t) => t.status === "completed").length,
      total_targets_count: studyTargets.length,
      last_target_at: latestTargetAt || null,
    });

    return res.status(200).json({
      ok: true,
      todayIst,
      user: formattedUser,
      progress: {
        completedIds,
        revisedIds,
        examDate: typeof uRow.exam_date === "string" ? uRow.exam_date : "",
        alarmSetting:
          uRow.alarm_setting && typeof uRow.alarm_setting === "object"
            ? uRow.alarm_setting
            : { alarmTime: "", alarmLabel: "", alarmEnabled: false },
        theme: uRow.theme === "dark" ? "dark" : "light",
        updatedAt: uRow.progress_updated_at
          ? new Date(uRow.progress_updated_at).toISOString()
          : "",
      },
      testRecords,
      studyTargets,
      recentOtps: otpsRes.rows.map((o) => ({
        id: o.id,
        purpose: o.purpose,
        attempts: Number(o.attempts || 0),
        maxAttempts: Number(o.max_attempts || 3),
        expiresAt: o.expires_at ? new Date(o.expires_at).toISOString() : "",
        consumedAt: o.consumed_at ? new Date(o.consumed_at).toISOString() : "",
        createdAt: o.created_at ? new Date(o.created_at).toISOString() : "",
      })),
    });
  } catch (err) {
    console.error("Admin user activity detail error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not load this user's progress and scheduled tasks.",
    });
  }
});

// POST /api/admin/users (Admin directly creates or activates a verified user account)
router.post("/users", async (req, res) => {
  const check = validateAdminCreateUserInput(req.body || {});
  if (!check.valid) {
    return res.status(400).json({
      ok: false,
      error: Object.values(check.errors)[0],
      fieldErrors: check.errors,
    });
  }

  const { firstName, lastName, email, phone, location, password, role } = check.cleaned;
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existingRes = await client.query(
      `SELECT id, is_verified, is_blocked
       FROM users
       WHERE email = $1
       FOR UPDATE`,
      [email],
    );

    if (existingRes.rows.length > 0) {
      const existing = existingRes.rows[0];
      if (existing.is_blocked) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          ok: false,
          error:
            "A blocked account with this email already exists. Unblock it in the directory instead.",
        });
      }
      if (existing.is_verified) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          ok: false,
          error: "A verified account with this email address already exists.",
        });
      }
    }

    const passwordHash = await bcrypt.hash(password, 10);
    let userRow;

    if (existingRes.rows.length > 0) {
      // Activate and finalize any stuck unverified self-registration for this email.
      const updatedRes = await client.query(
        `UPDATE users
         SET first_name = $1,
             last_name = $2,
             phone = $3,
             location = $4,
             password_hash = $5,
             role = $6,
             is_verified = TRUE,
             updated_at = NOW()
         WHERE email = $7
         RETURNING id, first_name, last_name, email, phone, location, role, is_verified, is_blocked, blocked_reason, blocked_at, created_at`,
        [firstName, lastName, phone, location, passwordHash, role, email],
      );
      userRow = updatedRes.rows[0];

      await client.query(
        `UPDATE email_otps
         SET consumed_at = NOW()
         WHERE email = $1 AND purpose = 'register' AND consumed_at IS NULL`,
        [email],
      );
    } else {
      const insertedRes = await client.query(
        `INSERT INTO users (first_name, last_name, email, phone, location, password_hash, role, is_verified)
         VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)
         RETURNING id, first_name, last_name, email, phone, location, role, is_verified, is_blocked, blocked_reason, blocked_at, created_at`,
        [firstName, lastName, email, phone, location, passwordHash, role],
      );
      userRow = insertedRes.rows[0];
    }

    await client.query(
      `INSERT INTO user_progress (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
      [userRow.id],
    );

    await client.query("COMMIT");

    return res.status(201).json({
      ok: true,
      message: `${
        userRow.role === "admin" ? "Administrator" : "User"
      } account created cleanly for ${userRow.first_name} ${userRow.last_name} (${userRow.email}). They can sign in immediately.`,
      user: formatAdminPublicUser(userRow),
    });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    if (err && err.code === "23505") {
      return res.status(409).json({
        ok: false,
        error: "An account with this email address already exists.",
      });
    }
    console.error("Admin create user error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not create user account right now.",
    });
  } finally {
    client.release();
  }
});

// PATCH /api/admin/users/:id/block
router.patch("/users/:id/block", async (req, res) => {
  try {
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      return res.status(400).json({ ok: false, error: "Invalid user ID." });
    }

    if (targetId === req.user.id) {
      return res.status(400).json({
        ok: false,
        error: "You cannot block your own administrator account.",
      });
    }

    const existingRes = await pool.query(
      `SELECT id, role, first_name, last_name, email FROM users WHERE id = $1`,
      [targetId],
    );
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ ok: false, error: "User not found." });
    }

    const shouldBlock = Boolean(req.body?.blocked);
    if (shouldBlock && existingRes.rows[0].role === "admin") {
      const activeAdminsRes = await pool.query(
        `SELECT COUNT(*)::int AS active_admins
         FROM users WHERE role = 'admin' AND is_blocked = FALSE`,
      );
      if (Number(activeAdminsRes.rows[0]?.active_admins || 0) <= 1) {
        return res.status(400).json({
          ok: false,
          error: "At least one active administrator account must remain unblocked.",
        });
      }
    }
    const reason = shouldBlock
      ? String(req.body?.reason || "Blocked by NTA Admin due to policy violation.").trim()
      : "";

    const updated = await pool.query(
      `UPDATE users
       SET is_blocked = $1,
           blocked_reason = $2,
           blocked_at = CASE WHEN $1 THEN NOW() ELSE NULL END,
           updated_at = NOW()
       WHERE id = $3
       RETURNING id, first_name, last_name, email, phone, location, role, is_verified, is_blocked, blocked_reason, blocked_at, created_at`,
      [shouldBlock, reason, targetId],
    );

    const row = updated.rows[0];
    return res.status(200).json({
      ok: true,
      message: shouldBlock
        ? `${row.first_name} ${row.last_name} (${row.email}) has been blocked.`
        : `${row.first_name} ${row.last_name} (${row.email}) has been unblocked cleanly.`,
      user: formatAdminPublicUser(row),
    });
  } catch (err) {
    console.error("Block/unblock user error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not update account block status right now.",
    });
  }
});

// PATCH /api/admin/users/:id/role
router.patch("/users/:id/role", async (req, res) => {
  try {
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      return res.status(400).json({ ok: false, error: "Invalid user ID." });
    }

    const [targetRes, adminCountRes] = await Promise.all([
      pool.query(
        `SELECT id, first_name, last_name, email, role, is_verified, is_blocked
         FROM users WHERE id = $1`,
        [targetId],
      ),
      pool.query(`SELECT COUNT(*)::int AS admin_count FROM users WHERE role = 'admin'`),
    ]);

    const check = validateAdminRoleChange({
      targetUser: targetRes.rows[0] || null,
      actingAdminId: req.user.id,
      requestedRole: req.body?.role,
      adminCount: Number(adminCountRes.rows[0]?.admin_count || 0),
    });

    if (!check.valid) {
      return res.status(check.status).json({ ok: false, error: check.error });
    }

    const updated = await pool.query(
      `UPDATE users
       SET role = $1,
           updated_at = NOW()
       WHERE id = $2
       RETURNING id, first_name, last_name, email, phone, location, role, is_verified, is_blocked, blocked_reason, blocked_at, created_at`,
      [check.nextRole, targetId],
    );

    const row = updated.rows[0];
    return res.status(200).json({
      ok: true,
      message:
        check.nextRole === "admin"
          ? `${row.first_name} ${row.last_name} (${row.email}) is now an Administrator.`
          : `${row.first_name} ${row.last_name} (${row.email}) has been switched to a User (Student) account.`,
      user: formatAdminPublicUser(row),
    });
  } catch (err) {
    console.error("Role update error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not update user role right now.",
    });
  }
});

// DELETE /api/admin/users/:id (Permanently deletes user and their cascading progress/targets/records)
router.delete("/users/:id", async (req, res) => {
  const targetId = Number(req.params.id);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    return res.status(400).json({ ok: false, error: "Invalid user ID." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const [targetRes, adminCountRes] = await Promise.all([
      client.query(
        `SELECT id, first_name, last_name, email, role
         FROM users WHERE id = $1 FOR UPDATE`,
        [targetId],
      ),
      client.query(`SELECT COUNT(*)::int AS admin_count FROM users WHERE role = 'admin'`),
    ]);

    const targetUser = targetRes.rows[0] || null;
    const check = validateAdminDeleteUser({
      targetUser,
      actingAdminId: req.user.id,
      adminCount: Number(adminCountRes.rows[0]?.admin_count || 0),
    });

    if (!check.valid) {
      await client.query("ROLLBACK");
      return res.status(check.status).json({ ok: false, error: check.error });
    }

    await client.query(`DELETE FROM email_otps WHERE email = $1`, [targetUser.email]);
    await client.query(`DELETE FROM users WHERE id = $1`, [targetId]);
    await client.query("COMMIT");

    const fullName = `${targetUser.first_name} ${targetUser.last_name}`.trim();
    return res.status(200).json({
      ok: true,
      deletedUserId: targetId,
      message: `Account for ${fullName} (${targetUser.email}) has been deleted permanently.`,
    });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Delete user error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not delete user account right now.",
    });
  } finally {
    client.release();
  }
});

// GET /api/admin/feedback
router.get("/feedback", async (_req, res) => {
  try {
    const fbRes = await pool.query(
      `SELECT id, sender_name, sender_email, message, COALESCE(status, 'new') AS status,
              COALESCE(admin_note, '') AS admin_note, replied_at, created_at
       FROM feedback_messages
       ORDER BY created_at DESC`,
    );

    return res.status(200).json({
      ok: true,
      feedback: fbRes.rows.map((row) => ({
        id: row.id,
        senderName: row.sender_name,
        senderEmail: row.sender_email,
        message: row.message,
        status: row.status || "new",
        adminNote: row.admin_note || "",
        repliedAt: row.replied_at ? new Date(row.replied_at).toISOString() : "",
        createdAt: row.created_at ? new Date(row.created_at).toISOString() : "",
      })),
    });
  } catch (err) {
    console.error("Admin feedback list error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not load feedback messages.",
    });
  }
});

// PATCH /api/admin/feedback/:id/status
router.patch("/feedback/:id/status", async (req, res) => {
  try {
    const feedbackId = Number(req.params.id);
    const nextStatus = ["new", "reviewed", "replied"].includes(req.body?.status)
      ? req.body.status
      : "reviewed";

    await pool.query(
      `UPDATE feedback_messages SET status = $1 WHERE id = $2`,
      [nextStatus, feedbackId],
    );
    return res.status(200).json({ ok: true, status: nextStatus });
  } catch (err) {
    console.error("Update feedback status error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not update feedback status.",
    });
  }
});

// POST /api/admin/feedback/:id/reply
router.post("/feedback/:id/reply", async (req, res) => {
  try {
    const feedbackId = Number(req.params.id);
    const replyMessage = String(req.body?.replyMessage || "").trim();
    if (replyMessage.length < 3) {
      return res.status(400).json({
        ok: false,
        error: "Please write a reply message (at least 3 characters).",
      });
    }

    const fbRes = await pool.query(
      `SELECT id, sender_name, sender_email, message FROM feedback_messages WHERE id = $1`,
      [feedbackId],
    );
    if (fbRes.rows.length === 0) {
      return res.status(404).json({ ok: false, error: "Feedback entry not found." });
    }

    const entry = fbRes.rows[0];
    await sendAdminFeedbackReplyEmail({
      to: entry.sender_email,
      recipientName: entry.sender_name,
      originalMessage: entry.message,
      replyMessage,
    });

    await pool.query(
      `UPDATE feedback_messages
       SET status = 'replied', admin_note = $1, replied_at = NOW()
       WHERE id = $2`,
      [replyMessage, feedbackId],
    );

    return res.status(200).json({
      ok: true,
      message: `Reply email sent cleanly to ${entry.sender_email}.`,
    });
  } catch (err) {
    console.error("Admin feedback reply error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not send reply email right now.",
    });
  }
});

// GET /api/admin/reminders
router.get("/reminders", async (_req, res) => {
  try {
    const remRes = await pool.query(
      `SELECT st.id, st.title, st.target_date, st.start_time, st.target_time,
              st.email_reminder_enabled, st.status, st.morning_sent_on, st.pre_start_sent_on,
              u.first_name, u.last_name, u.email, u.location
       FROM study_targets st
       INNER JOIN users u ON u.id = st.user_id
       ORDER BY st.target_date DESC, st.target_time ASC
       LIMIT 100`,
    );

    return res.status(200).json({
      ok: true,
      reminders: remRes.rows.map((r) => ({
        id: r.id,
        title: r.title,
        targetDate: r.target_date,
        startTime: r.start_time || "",
        targetTime: r.target_time,
        emailReminderEnabled: Boolean(r.email_reminder_enabled),
        status: r.status,
        morningSentOn: r.morning_sent_on || "",
        preStartSentOn: r.pre_start_sent_on || "",
        studentName: `${r.first_name} ${r.last_name}`.trim(),
        studentEmail: r.email,
        studentLocation: r.location,
      })),
    });
  } catch (err) {
    console.error("Admin reminders list error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not load scheduled reminder queue.",
    });
  }
});

// GET /api/admin/security-logs (Never returns otp_hash)
router.get("/security-logs", async (_req, res) => {
  try {
    const otpRes = await pool.query(
      `SELECT id, email, purpose, attempts, max_attempts, expires_at, consumed_at, created_at
       FROM email_otps
       ORDER BY created_at DESC
       LIMIT 60`,
    );

    return res.status(200).json({
      ok: true,
      logs: otpRes.rows.map((row) => ({
        id: row.id,
        email: row.email,
        purpose: row.purpose,
        attempts: Number(row.attempts || 0),
        maxAttempts: Number(row.max_attempts || 3),
        expiresAt: row.expires_at ? new Date(row.expires_at).toISOString() : "",
        consumedAt: row.consumed_at ? new Date(row.consumed_at).toISOString() : "",
        createdAt: row.created_at ? new Date(row.created_at).toISOString() : "",
      })),
    });
  } catch (err) {
    console.error("Admin security logs error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not load OTP activity logs.",
    });
  }
});

module.exports = router;
