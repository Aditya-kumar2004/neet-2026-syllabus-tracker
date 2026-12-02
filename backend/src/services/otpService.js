const crypto = require("node:crypto");
const bcrypt = require("bcryptjs");

const MAX_OTP_ATTEMPTS = 3;
const OTP_EXPIRY_MINUTES = 10;

function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

async function createOtpRecord(pool, { email, purpose }) {
  const otp = generateSixDigitOtp();
  const otpHash = await bcrypt.hash(otp, 10);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

  // Invalidate any previous unconsumed OTP for this email and purpose.
  await pool.query(
    `UPDATE email_otps
     SET consumed_at = NOW()
     WHERE email = $1 AND purpose = $2 AND consumed_at IS NULL`,
    [email, purpose],
  );

  await pool.query(
    `INSERT INTO email_otps (email, purpose, otp_hash, attempts, max_attempts, expires_at)
     VALUES ($1, $2, $3, 0, $4, $5)`,
    [email, purpose, otpHash, MAX_OTP_ATTEMPTS, expiresAt.toISOString()],
  );

  return {
    otp,
    expiresMinutes: OTP_EXPIRY_MINUTES,
    maxAttempts: MAX_OTP_ATTEMPTS,
  };
}

/**
 * Verifies a 6-digit OTP and strictly enforces a maximum of 3 verification attempts.
 */
async function verifyOtpAttempt(pool, { email, purpose, otp }) {
  const res = await pool.query(
    `SELECT id, otp_hash, attempts, max_attempts, expires_at
     FROM email_otps
     WHERE email = $1 AND purpose = $2 AND consumed_at IS NULL
     ORDER BY created_at DESC
     LIMIT 1`,
    [email, purpose],
  );

  if (res.rows.length === 0) {
    return {
      ok: false,
      status: 400,
      code: "OTP_NOT_FOUND",
      remainingAttempts: 0,
      error: "No active OTP code was found. Please request a new OTP.",
    };
  }

  const record = res.rows[0];
  if (new Date(record.expires_at).getTime() < Date.now()) {
    await pool.query(`UPDATE email_otps SET consumed_at = NOW() WHERE id = $1`, [
      record.id,
    ]);
    return {
      ok: false,
      status: 400,
      code: "OTP_EXPIRED",
      remainingAttempts: 0,
      error: "This OTP code has expired. Please request a new OTP.",
    };
  }

  if (record.attempts >= record.max_attempts) {
    await pool.query(`UPDATE email_otps SET consumed_at = NOW() WHERE id = $1`, [
      record.id,
    ]);
    return {
      ok: false,
      status: 429,
      code: "MAX_ATTEMPTS_EXCEEDED",
      remainingAttempts: 0,
      error:
        "Maximum 3 OTP verification attempts exceeded. Please request a new OTP.",
    };
  }

  const isMatch = await bcrypt.compare(String(otp), record.otp_hash);
  if (!isMatch) {
    const nextAttempts = record.attempts + 1;
    const exhausted = nextAttempts >= record.max_attempts;
    const remaining = Math.max(0, record.max_attempts - nextAttempts);

    await pool.query(
      `UPDATE email_otps
       SET attempts = $1,
           consumed_at = CASE WHEN $2 THEN NOW() ELSE NULL END
       WHERE id = $3`,
      [nextAttempts, exhausted, record.id],
    );

    return {
      ok: false,
      status: exhausted ? 429 : 400,
      code: exhausted ? "MAX_ATTEMPTS_EXCEEDED" : "OTP_INVALID",
      remainingAttempts: remaining,
      error: exhausted
        ? "Maximum 3 incorrect OTP attempts reached. Please request a new OTP."
        : `Incorrect OTP code. You have ${remaining} ${
            remaining === 1 ? "attempt" : "attempts"
          } remaining.`,
    };
  }

  await pool.query(`UPDATE email_otps SET consumed_at = NOW() WHERE id = $1`, [
    record.id,
  ]);

  return {
    ok: true,
    status: 200,
    remainingAttempts: record.max_attempts - record.attempts,
  };
}

module.exports = {
  MAX_OTP_ATTEMPTS,
  OTP_EXPIRY_MINUTES,
  createOtpRecord,
  verifyOtpAttempt,
};
