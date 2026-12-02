const express = require("express");
const bcrypt = require("bcryptjs");
const { pool } = require("../db/pool");
const {
  normalizeEmail,
  validateEmailField,
  validatePasswordField,
  validateRegistrationInput,
  validateLoginInput,
  validateOtpCode,
} = require("../utils/validation");
const { createOtpRecord, verifyOtpAttempt } = require("../services/otpService");
const {
  sendRegistrationOtpEmail,
  sendForgotPasswordOtpEmail,
} = require("../services/mailer");
const {
  BLOCKED_ACCOUNT_MESSAGE,
  signAuthToken,
  signPasswordResetToken,
  verifyToken,
  requireAuth,
} = require("../middleware/auth");

const router = express.Router();

function formatPublicUser(row) {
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
  };
}

function handleMailError(res, err) {
  if (err && err.code === "SMTP_NOT_CONFIGURED") {
    return res.status(503).json({
      ok: false,
      error:
        "Email verification service is temporarily unavailable. Please contact support.",
    });
  }
  console.error("Mail delivery error:", err);
  return res.status(500).json({
    ok: false,
    error: "Could not deliver the OTP email right now. Please try again shortly.",
  });
}

// POST /api/auth/register
router.post("/register", async (req, res) => {
  try {
    const check = validateRegistrationInput(req.body || {});
    if (!check.valid) {
      return res.status(400).json({
        ok: false,
        error: Object.values(check.errors)[0],
        fieldErrors: check.errors,
      });
    }

    const { firstName, lastName, email, phone, location, password } = check.cleaned;
    const existingRes = await pool.query(
      `SELECT id, is_verified, is_blocked, blocked_reason FROM users WHERE email = $1`,
      [email],
    );

    if (existingRes.rows.length > 0 && existingRes.rows[0].is_blocked) {
      return res.status(403).json({
        ok: false,
        code: "ACCOUNT_BLOCKED",
        email,
        reason: existingRes.rows[0].blocked_reason || "",
        error: BLOCKED_ACCOUNT_MESSAGE,
      });
    }

    if (existingRes.rows.length > 0 && existingRes.rows[0].is_verified) {
      return res.status(409).json({
        ok: false,
        error: "An account with this email address already exists. Please sign in.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    if (existingRes.rows.length === 0) {
      await pool.query(
        `INSERT INTO users (first_name, last_name, email, phone, location, password_hash, is_verified)
         VALUES ($1, $2, $3, $4, $5, $6, FALSE)`,
        [firstName, lastName, email, phone, location, passwordHash],
      );
    } else {
      await pool.query(
        `UPDATE users
         SET first_name = $1, last_name = $2, phone = $3, location = $4,
             password_hash = $5, updated_at = NOW()
         WHERE email = $6`,
        [firstName, lastName, phone, location, passwordHash, email],
      );
    }

    const { otp, expiresMinutes, maxAttempts } = await createOtpRecord(pool, {
      email,
      purpose: "register",
    });

    try {
      await sendRegistrationOtpEmail({
        to: email,
        fullName: `${firstName} ${lastName}`.trim(),
        otp,
        expiresMinutes,
      });
    } catch (mailErr) {
      return handleMailError(res, mailErr);
    }

    return res.status(200).json({
      ok: true,
      message: `A 6-digit verification OTP has been sent to ${email}.`,
      email,
      maxAttempts,
      expiresMinutes,
    });
  } catch (err) {
    console.error("Registration error:", err);
    return res.status(500).json({
      ok: false,
      error: "Registration failed due to a server error.",
    });
  }
});

// POST /api/auth/register/verify-otp
router.post("/register/verify-otp", async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const emailErr = validateEmailField(email);
    if (emailErr) {
      return res.status(400).json({ ok: false, error: emailErr });
    }

    const otpCheck = validateOtpCode(req.body?.otp);
    if (!otpCheck.valid) {
      return res.status(400).json({ ok: false, error: otpCheck.error });
    }

    const userRes = await pool.query(
      `SELECT id, first_name, last_name, email, phone, location, is_verified
       FROM users WHERE email = $1`,
      [email],
    );
    if (userRes.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: "No registration record found for this email address.",
      });
    }
    if (userRes.rows[0].is_verified) {
      return res.status(400).json({
        ok: false,
        error: "This account is already verified. Please sign in.",
      });
    }

    const verification = await verifyOtpAttempt(pool, {
      email,
      purpose: "register",
      otp: otpCheck.cleaned,
    });

    if (!verification.ok) {
      return res.status(verification.status).json({
        ok: false,
        code: verification.code,
        remainingAttempts: verification.remainingAttempts,
        error: verification.error,
      });
    }

    const updatedRes = await pool.query(
      `UPDATE users
       SET is_verified = TRUE, updated_at = NOW()
       WHERE id = $1
       RETURNING id, first_name, last_name, email, phone, location, role, is_verified, is_blocked`,
      [userRes.rows[0].id],
    );

    const user = updatedRes.rows[0];
    await pool.query(
      `INSERT INTO user_progress (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
      [user.id],
    );

    const token = signAuthToken(user);
    return res.status(200).json({
      ok: true,
      message: "Email verified! Welcome to your NEET (UG) 2026 study roadmap.",
      token,
      user: formatPublicUser(user),
    });
  } catch (err) {
    console.error("Verify registration OTP error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not verify OTP right now.",
    });
  }
});

// POST /api/auth/register/resend-otp
router.post("/register/resend-otp", async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const emailErr = validateEmailField(email);
    if (emailErr) {
      return res.status(400).json({ ok: false, error: emailErr });
    }

    const userRes = await pool.query(
      `SELECT id, first_name, last_name, is_verified FROM users WHERE email = $1`,
      [email],
    );
    if (userRes.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: "No registration found for this email address.",
      });
    }
    if (userRes.rows[0].is_verified) {
      return res.status(400).json({
        ok: false,
        error: "Account is already verified. Please sign in.",
      });
    }

    const u = userRes.rows[0];
    const { otp, expiresMinutes, maxAttempts } = await createOtpRecord(pool, {
      email,
      purpose: "register",
    });

    try {
      await sendRegistrationOtpEmail({
        to: email,
        fullName: `${u.first_name} ${u.last_name}`.trim(),
        otp,
        expiresMinutes,
      });
    } catch (mailErr) {
      return handleMailError(res, mailErr);
    }

    return res.status(200).json({
      ok: true,
      message: `A new verification OTP has been sent to ${email}.`,
      maxAttempts,
      expiresMinutes,
    });
  } catch (err) {
    console.error("Resend registration OTP error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not send a new verification OTP right now.",
    });
  }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  try {
    const check = validateLoginInput(req.body || {});
    if (!check.valid) {
      return res.status(400).json({
        ok: false,
        error: Object.values(check.errors)[0],
        fieldErrors: check.errors,
      });
    }

    const { email, password } = check.cleaned;
    const userRes = await pool.query(
      `SELECT id, first_name, last_name, email, phone, location, password_hash, role, is_verified, is_blocked, blocked_reason
       FROM users WHERE email = $1`,
      [email],
    );

    if (userRes.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        code: "ACCOUNT_NOT_FOUND",
        email,
        error:
          "No account exists with this email address. Please register first to create your account.",
      });
    }

    const user = userRes.rows[0];
    const passwordMatches = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatches) {
      return res.status(401).json({
        ok: false,
        error: "Invalid email address or password.",
      });
    }

    if (user.is_blocked) {
      return res.status(403).json({
        ok: false,
        code: "ACCOUNT_BLOCKED",
        email: user.email,
        reason: user.blocked_reason || "",
        error: BLOCKED_ACCOUNT_MESSAGE,
      });
    }

    if (!user.is_verified) {
      const { otp, expiresMinutes, maxAttempts } = await createOtpRecord(pool, {
        email,
        purpose: "register",
      });
      try {
        await sendRegistrationOtpEmail({
          to: email,
          fullName: `${user.first_name} ${user.last_name}`.trim(),
          otp,
          expiresMinutes,
        });
      } catch (mailErr) {
        return handleMailError(res, mailErr);
      }

      return res.status(403).json({
        ok: false,
        needsVerification: true,
        email,
        maxAttempts,
        error:
          "Your email is not verified yet. A fresh 6-digit OTP has been sent to your email.",
      });
    }

    const token = signAuthToken(user);
    return res.status(200).json({
      ok: true,
      message: `Welcome back, ${user.first_name} ${user.last_name}!`,
      token,
      user: formatPublicUser(user),
    });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({
      ok: false,
      error: "Sign-in failed due to a server error.",
    });
  }
});

// POST /api/auth/forgot-password/request-otp
router.post("/forgot-password/request-otp", async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const emailErr = validateEmailField(email);
    if (emailErr) {
      return res.status(400).json({ ok: false, error: emailErr });
    }

    const userRes = await pool.query(
      `SELECT id, first_name, last_name, is_verified, is_blocked, blocked_reason FROM users WHERE email = $1`,
      [email],
    );

    if (userRes.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: "No registered account was found with that email address.",
      });
    }

    const u = userRes.rows[0];
    if (u.is_blocked) {
      return res.status(403).json({
        ok: false,
        code: "ACCOUNT_BLOCKED",
        email,
        reason: u.blocked_reason || "",
        error: BLOCKED_ACCOUNT_MESSAGE,
      });
    }
    const { otp, expiresMinutes, maxAttempts } = await createOtpRecord(pool, {
      email,
      purpose: "forgot_password",
    });

    try {
      await sendForgotPasswordOtpEmail({
        to: email,
        fullName: `${u.first_name} ${u.last_name}`.trim(),
        otp,
        expiresMinutes,
      });
    } catch (mailErr) {
      return handleMailError(res, mailErr);
    }

    return res.status(200).json({
      ok: true,
      message: `Password reset OTP sent to ${email}.`,
      email,
      maxAttempts,
      expiresMinutes,
    });
  } catch (err) {
    console.error("Forgot password request error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not send password reset OTP right now.",
    });
  }
});

// POST /api/auth/forgot-password/verify-otp (Enforces max 3 OTP attempts)
router.post("/forgot-password/verify-otp", async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const emailErr = validateEmailField(email);
    if (emailErr) {
      return res.status(400).json({ ok: false, error: emailErr });
    }

    const otpCheck = validateOtpCode(req.body?.otp);
    if (!otpCheck.valid) {
      return res.status(400).json({ ok: false, error: otpCheck.error });
    }

    const verification = await verifyOtpAttempt(pool, {
      email,
      purpose: "forgot_password",
      otp: otpCheck.cleaned,
    });

    if (!verification.ok) {
      return res.status(verification.status).json({
        ok: false,
        code: verification.code,
        remainingAttempts: verification.remainingAttempts,
        error: verification.error,
      });
    }

    const resetToken = signPasswordResetToken(email);
    return res.status(200).json({
      ok: true,
      message: "OTP verified! Now choose your new password.",
      resetToken,
    });
  } catch (err) {
    console.error("Verify forgot-password OTP error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not verify password reset OTP right now.",
    });
  }
});

// POST /api/auth/forgot-password/reset
router.post("/forgot-password/reset", async (req, res) => {
  try {
    const resetToken = String(req.body?.resetToken || "").trim();
    const newPassword = String(req.body?.newPassword || "");
    const confirmPassword = String(req.body?.confirmPassword || "");

    if (!resetToken) {
      return res.status(400).json({
        ok: false,
        error: "Password reset verification token is missing. Please verify your OTP again.",
      });
    }

    let decoded;
    try {
      decoded = verifyToken(resetToken);
    } catch {
      return res.status(401).json({
        ok: false,
        error: "Password reset session expired. Please request and verify a fresh OTP.",
      });
    }

    if (!decoded || decoded.type !== "password_reset" || !decoded.email) {
      return res.status(401).json({
        ok: false,
        error: "Invalid password reset verification token.",
      });
    }

    const pwdErr = validatePasswordField(newPassword, "New password");
    if (pwdErr) {
      return res.status(400).json({ ok: false, error: pwdErr });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        ok: false,
        error: "New password and confirmation password do not match.",
      });
    }

    const targetRes = await pool.query(
      `SELECT id, is_blocked, blocked_reason FROM users WHERE email = $1`,
      [decoded.email],
    );
    if (targetRes.rows.length > 0 && targetRes.rows[0].is_blocked) {
      return res.status(403).json({
        ok: false,
        code: "ACCOUNT_BLOCKED",
        email: decoded.email,
        reason: targetRes.rows[0].blocked_reason || "",
        error: BLOCKED_ACCOUNT_MESSAGE,
      });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await pool.query(
      `UPDATE users
       SET password_hash = $1, is_verified = TRUE, updated_at = NOW()
       WHERE email = $2`,
      [passwordHash, decoded.email],
    );

    return res.status(200).json({
      ok: true,
      message: "Password updated successfully! You can now sign in with your new password.",
    });
  } catch (err) {
    console.error("Password reset error:", err);
    return res.status(500).json({
      ok: false,
      error: "Could not update password right now.",
    });
  }
});

// GET /api/auth/me
router.get("/me", requireAuth, async (req, res) => {
  return res.status(200).json({
    ok: true,
    user: req.user,
  });
});

module.exports = router;
