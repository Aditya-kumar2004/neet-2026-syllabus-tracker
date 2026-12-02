const jwt = require("jsonwebtoken");
const { pool } = require("../db/pool");

const BLOCKED_ACCOUNT_MESSAGE =
  "You have been blocked. Please contact the NTA team through the Contact page.";

function getJwtSecret() {
  return (
    process.env.JWT_SECRET ||
    "development_only_fallback_secret_change_in_backend_env"
  );
}

function signAuthToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      type: "session",
    },
    getJwtSecret(),
    { expiresIn: "30d" },
  );
}

function signPasswordResetToken(email) {
  return jwt.sign(
    {
      email,
      type: "password_reset",
    },
    getJwtSecret(),
    { expiresIn: "15m" },
  );
}

function verifyToken(token) {
  return jwt.verify(token, getJwtSecret());
}

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : "";

    if (!token) {
      return res.status(401).json({
        ok: false,
        error: "Please sign in to access your study progress.",
      });
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.type !== "session" || !decoded.sub) {
      return res.status(401).json({
        ok: false,
        error: "Invalid session token. Please sign in again.",
      });
    }

    const userRes = await pool.query(
      `SELECT id, first_name, last_name, email, phone, location, role, is_verified, is_blocked, blocked_reason
       FROM users
       WHERE id = $1`,
      [decoded.sub],
    );

    if (userRes.rows.length === 0 || !userRes.rows[0].is_verified) {
      return res.status(401).json({
        ok: false,
        error: "Account not found or not verified. Please sign in again.",
      });
    }

    const u = userRes.rows[0];
    if (u.is_blocked) {
      return res.status(403).json({
        ok: false,
        code: "ACCOUNT_BLOCKED",
        reason: u.blocked_reason || "",
        error: BLOCKED_ACCOUNT_MESSAGE,
      });
    }

    req.user = {
      id: u.id,
      firstName: u.first_name,
      lastName: u.last_name,
      fullName: `${u.first_name} ${u.last_name}`.trim(),
      email: u.email,
      phone: u.phone,
      location: u.location,
      role: u.role || "student",
      isBlocked: Boolean(u.is_blocked),
    };

    return next();
  } catch {
    return res.status(401).json({
      ok: false,
      error: "Your session has expired. Please sign in again.",
    });
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({
      ok: false,
      error: "Administrator access required.",
    });
  }
  return next();
}

module.exports = {
  BLOCKED_ACCOUNT_MESSAGE,
  signAuthToken,
  signPasswordResetToken,
  verifyToken,
  requireAuth,
  requireAdmin,
};
