const express = require("express");
const { pool } = require("../db/pool");
const { validateFeedbackInput } = require("../utils/validation");
const { sendFeedbackThankYouEmail } = require("../services/mailer");

const router = express.Router();

// POST /api/contact/feedback
router.post("/feedback", async (req, res) => {
  const check = validateFeedbackInput(req.body || {});
  if (!check.valid) {
    return res.status(400).json({
      ok: false,
      error: Object.values(check.errors)[0],
      fieldErrors: check.errors,
    });
  }

  const { name, email, message } = check.cleaned;

  try {
    await pool.query(
      `INSERT INTO feedback_messages (sender_name, sender_email, message)
       VALUES ($1, $2, $3)`,
      [name, email, message],
    );
  } catch (dbErr) {
    console.warn("Could not persist feedback note in PostgreSQL:", dbErr.message);
  }

  try {
    await sendFeedbackThankYouEmail({
      to: email,
      fullName: name,
      message,
    });
  } catch (mailErr) {
    if (mailErr && mailErr.code === "SMTP_NOT_CONFIGURED") {
      return res.status(503).json({
        ok: false,
        error:
          "Email delivery service is temporarily unavailable. Please try again later.",
      });
    }
    console.error("Feedback thank-you email error:", mailErr);
    return res.status(500).json({
      ok: false,
      error: "Could not send confirmation email right now. Please try again shortly.",
    });
  }

  return res.status(200).json({
    ok: true,
    name,
    email,
    message: `Thank you for your feedback, ${name}! Please check your email (${email}) — we will review your feedback within 24 hours.`,
  });
});

module.exports = router;
