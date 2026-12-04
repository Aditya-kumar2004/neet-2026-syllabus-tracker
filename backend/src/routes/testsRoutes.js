const express = require("express");
const { pool } = require("../db/pool");
const { requireAuth } = require("../middleware/auth");
const {
  checkSingleAttemptPolicy,
  gradeOnlineTest,
} = require("../utils/testValidation");
const { sendOnlineTestResultEmail } = require("../services/mailer");
const {
  removeProctorSession,
  upsertProctorFrame,
} = require("../services/proctorHub");

const router = express.Router();
router.use(requireAuth);

async function touchUserActivity(userId) {
  try {
    await pool.query(`UPDATE users SET last_active_at = NOW() WHERE id = $1`, [userId]);
  } catch {
    // Non-blocking activity timestamp update
  }
}

function mapAttemptRow(row) {
  return {
    id: row.id,
    testId: row.test_id,
    testTitle: row.test_title,
    subject: row.subject,
    chapterName: row.chapter_name,
    totalQuestions: Number(row.total_questions || 0),
    correctCount: Number(row.correct_count || 0),
    wrongCount: Number(row.wrong_count || 0),
    unattemptedCount: Number(row.unattempted_count || 0),
    score: Number(row.score || 0),
    maxScore: Number(row.max_score || 0),
    marksPerCorrect: Number(row.marks_per_correct || 4),
    negativeMarks: Number(row.negative_marks ?? 1),
    timeTakenSeconds: Number(row.time_taken_seconds || 0),
    cameraVerified: Boolean(row.camera_verified),
    emailSent: Boolean(row.email_sent),
    emailError: row.email_error || "",
    submittedAt: row.submitted_at ? new Date(row.submitted_at).toISOString() : "",
  };
}

// GET /api/tests (List published online topic/chapter MCQ tests + latest student attempt summary)
router.get("/", async (req, res) => {
  try {
    const testsRes = await pool.query(
      `SELECT
         t.id,
         t.title,
         t.subject,
         t.chapter_name,
         t.description,
         t.duration_minutes,
         t.marks_per_correct,
         t.negative_marks,
         jsonb_array_length(COALESCE(t.questions, '[]'::jsonb))::int AS question_count,
         t.created_at,
         t.updated_at,
         la.id AS latest_attempt_id,
         la.score AS latest_score,
         la.max_score AS latest_max_score,
         la.submitted_at AS latest_submitted_at
       FROM online_tests t
       LEFT JOIN LATERAL (
         SELECT a.id, a.score, a.max_score, a.submitted_at
         FROM online_test_attempts a
         WHERE a.test_id = t.id AND a.user_id = $1
         ORDER BY a.submitted_at DESC
         LIMIT 1
       ) la ON TRUE
       WHERE t.is_published = TRUE
       ORDER BY t.created_at DESC`,
      [req.user.id],
    );

    return res.status(200).json({
      ok: true,
      tests: testsRes.rows.map((row) => ({
        id: row.id,
        title: row.title,
        subject: row.subject,
        chapterName: row.chapter_name,
        description: row.description || "",
        durationMinutes: Number(row.duration_minutes || 30),
        marksPerCorrect: Number(row.marks_per_correct || 4),
        negativeMarks: Number(row.negative_marks ?? 1),
        questionCount: Number(row.question_count || 0),
        createdAt: row.created_at ? new Date(row.created_at).toISOString() : "",
        updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : "",
        latestAttempt: row.latest_attempt_id
          ? {
              id: row.latest_attempt_id,
              score: Number(row.latest_score || 0),
              maxScore: Number(row.latest_max_score || 0),
              submittedAt: row.latest_submitted_at
                ? new Date(row.latest_submitted_at).toISOString()
                : "",
            }
          : null,
      })),
    });
  } catch (err) {
    console.error("Fetch published online tests error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not load online topic tests right now.",
    });
  }
});

// GET /api/tests/my-attempts (Student's stored test results with chapter name and marks)
router.get("/my-attempts", async (req, res) => {
  try {
    const attemptsRes = await pool.query(
      `SELECT id, test_id, test_title, subject, chapter_name, total_questions,
              correct_count, wrong_count, unattempted_count, score, max_score,
              marks_per_correct, negative_marks, time_taken_seconds,
              camera_verified, email_sent, email_error, submitted_at
       FROM online_test_attempts
       WHERE user_id = $1
       ORDER BY submitted_at DESC`,
      [req.user.id],
    );

    return res.status(200).json({
      ok: true,
      attempts: attemptsRes.rows.map(mapAttemptRow),
    });
  } catch (err) {
    console.error("Fetch my online test attempts error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not load your stored test results right now.",
    });
  }
});

// GET /api/tests/my-attempts/:attemptId (Question-by-question answer review for a submitted attempt)
router.get("/my-attempts/:attemptId", async (req, res) => {
  try {
    const attemptRes = await pool.query(
      `SELECT a.*, t.questions AS test_questions
       FROM online_test_attempts a
       LEFT JOIN online_tests t ON t.id = a.test_id
       WHERE a.id = $1 AND a.user_id = $2`,
      [req.params.attemptId, req.user.id],
    );

    if (attemptRes.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: "Test result record not found.",
      });
    }

    const row = attemptRes.rows[0];
    const questions = Array.isArray(row.test_questions) ? row.test_questions : [];
    const graded = gradeOnlineTest({
      test: {
        questions,
        marksPerCorrect: row.marks_per_correct,
        negativeMarks: row.negative_marks,
      },
      answers: row.answers || {},
      reviewIds: row.review_ids || [],
      timeTakenSeconds: row.time_taken_seconds,
      cameraVerified: row.camera_verified,
    });

    return res.status(200).json({
      ok: true,
      attempt: mapAttemptRow(row),
      questionResults: graded.questionResults,
    });
  } catch (err) {
    console.error("Fetch test attempt detail error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not load detailed answer review right now.",
    });
  }
});

// GET /api/tests/:id/start (Fetch sanitized questions WITHOUT correctOption or explanations)
router.get("/:id/start", async (req, res) => {
  try {
    const [testRes, existingRes] = await Promise.all([
      pool.query(
        `SELECT id, title, subject, chapter_name, description, duration_minutes,
                marks_per_correct, negative_marks, questions
         FROM online_tests
         WHERE id = $1 AND is_published = TRUE`,
        [req.params.id],
      ),
      pool.query(
        `SELECT id
         FROM online_test_attempts
         WHERE test_id = $1 AND user_id = $2
         ORDER BY submitted_at DESC
         LIMIT 1`,
        [req.params.id, req.user.id],
      ),
    ]);

    if (testRes.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: "Requested online topic test is not available.",
      });
    }

    const policy = checkSingleAttemptPolicy(existingRes.rows[0] || null);
    if (!policy.allowed) {
      return res.status(policy.status).json({
        ok: false,
        code: policy.code,
        attemptId: policy.attemptId,
        error: policy.error,
      });
    }

    const t = testRes.rows[0];
    const rawQuestions = Array.isArray(t.questions) ? t.questions : [];
    const safeQuestions = rawQuestions.map((q, idx) => ({
      id: String(q.id || `q-${idx + 1}`),
      question: String(q.question || ""),
      options: Array.isArray(q.options) ? q.options.slice(0, 4).map(String) : [],
    }));

    await touchUserActivity(req.user.id);

    return res.status(200).json({
      ok: true,
      test: {
        id: t.id,
        title: t.title,
        subject: t.subject,
        chapterName: t.chapter_name,
        description: t.description || "",
        durationMinutes: Number(t.duration_minutes || 30),
        marksPerCorrect: Number(t.marks_per_correct || 4),
        negativeMarks: Number(t.negative_marks ?? 1),
        questionCount: safeQuestions.length,
        questions: safeQuestions,
      },
    });
  } catch (err) {
    console.error("Start online test error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not load the test question paper right now.",
    });
  }
});

// POST /api/tests/:id/submit (Evaluate answers on server, store result, email student marks)
router.post("/:id/submit", async (req, res) => {
  try {
    const [testRes, existingRes] = await Promise.all([
      pool.query(
        `SELECT id, title, subject, chapter_name, duration_minutes,
                marks_per_correct, negative_marks, questions
         FROM online_tests
         WHERE id = $1 AND is_published = TRUE`,
        [req.params.id],
      ),
      pool.query(
        `SELECT id
         FROM online_test_attempts
         WHERE test_id = $1 AND user_id = $2
         ORDER BY submitted_at DESC
         LIMIT 1`,
        [req.params.id, req.user.id],
      ),
    ]);

    if (testRes.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: "This test is no longer published or could not be found.",
      });
    }

    const policy = checkSingleAttemptPolicy(existingRes.rows[0] || null);
    if (!policy.allowed) {
      return res.status(policy.status).json({
        ok: false,
        code: policy.code,
        attemptId: policy.attemptId,
        error: policy.error,
      });
    }

    const testRow = testRes.rows[0];
    const body = req.body || {};
    const graded = gradeOnlineTest({
      test: testRow,
      answers: body.answers,
      reviewIds: body.reviewIds,
      timeTakenSeconds: body.timeTakenSeconds,
      cameraVerified: body.cameraVerified,
    });

    const attemptId = `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const insertRes = await pool.query(
      `INSERT INTO online_test_attempts (
         id, test_id, user_id, test_title, subject, chapter_name,
         answers, review_ids, total_questions, correct_count, wrong_count,
         unattempted_count, score, max_score, marks_per_correct, negative_marks,
         time_taken_seconds, camera_verified
       ) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
       RETURNING *`,
      [
        attemptId,
        testRow.id,
        req.user.id,
        testRow.title,
        testRow.subject,
        testRow.chapter_name,
        JSON.stringify(graded.cleanAnswers),
        JSON.stringify(graded.cleanReviewIds),
        graded.totalQuestions,
        graded.correctCount,
        graded.wrongCount,
        graded.unattemptedCount,
        graded.score,
        graded.maxScore,
        graded.marksPerCorrect,
        graded.negativeMarks,
        graded.timeTakenSeconds,
        graded.cameraVerified,
      ],
    );

    let emailSent = false;
    let emailError = "";
    try {
      await sendOnlineTestResultEmail({
        to: req.user.email,
        fullName: req.user.fullName,
        testTitle: testRow.title,
        subject: testRow.subject,
        chapterName: testRow.chapter_name,
        score: graded.score,
        maxScore: graded.maxScore,
        correctCount: graded.correctCount,
        wrongCount: graded.wrongCount,
        unattemptedCount: graded.unattemptedCount,
        totalQuestions: graded.totalQuestions,
        marksPerCorrect: graded.marksPerCorrect,
        negativeMarks: graded.negativeMarks,
        timeTakenSeconds: graded.timeTakenSeconds,
        cameraVerified: graded.cameraVerified,
      });
      emailSent = true;
    } catch (mailErr) {
      emailSent = false;
      emailError = mailErr.message || "Email delivery failed.";
      console.warn("Online test score email failed:", emailError);
    }

    const updatedAttemptRes = await pool.query(
      `UPDATE online_test_attempts
       SET email_sent = $1, email_error = $2
       WHERE id = $3
       RETURNING *`,
      [emailSent, emailError, attemptId],
    );

    await touchUserActivity(req.user.id);

    const savedAttempt = mapAttemptRow(
      updatedAttemptRes.rows[0] || insertRes.rows[0],
    );
    removeProctorSession(req.user.id, testRow.id);

    return res.status(201).json({
      ok: true,
      submission: {
        attemptId: savedAttempt.id,
        testId: savedAttempt.testId,
        testTitle: savedAttempt.testTitle,
        subject: savedAttempt.subject,
        chapterName: savedAttempt.chapterName,
        totalQuestions: savedAttempt.totalQuestions,
        attemptedCount: graded.attemptedCount,
        cameraVerified: savedAttempt.cameraVerified,
        emailSent,
        emailError,
        recipientEmail: req.user.email,
        submittedAt: savedAttempt.submittedAt,
      },
      attempt: savedAttempt,
    });
  } catch (err) {
    console.error("Submit online test error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not submit your test right now. Please try again.",
    });
  }
});

// POST /api/tests/:id/proctor-frame (Student sends live compressed JPEG frame while in active test)
router.post("/:id/proctor-frame", async (req, res) => {
  try {
    const body = req.body || {};
    const status = upsertProctorFrame({
      userId: req.user.id,
      studentName: req.user.fullName,
      studentEmail: req.user.email,
      testId: req.params.id,
      testTitle: body.testTitle,
      subject: body.subject,
      chapterName: body.chapterName,
      frameDataUrl: body.frameDataUrl,
      currentQuestionIndex: body.currentQuestionIndex,
      totalQuestions: body.totalQuestions,
      answeredCount: body.answeredCount,
      remainingSeconds: body.remainingSeconds,
      cameraActive: body.cameraActive !== false,
    });

    return res.status(200).json({
      ok: true,
      adminWatching: status.adminWatching,
    });
  } catch (err) {
    console.error("Proctor frame update error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not update live proctor feed.",
    });
  }
});

// POST /api/tests/:id/proctor-stop (Stops live feed immediately when exiting test)
router.post("/:id/proctor-stop", async (req, res) => {
  removeProctorSession(req.user.id, req.params.id);
  return res.status(200).json({ ok: true });
});

module.exports = router;
