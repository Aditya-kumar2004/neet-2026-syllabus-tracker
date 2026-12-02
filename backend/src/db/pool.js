const fs = require("node:fs");
const path = require("node:path");
const bcrypt = require("bcryptjs");
const { Pool } = require("pg");

const connectionString = process.env.DATABASE_URL || "";

const isLocalDb =
  connectionString.includes("localhost") ||
  connectionString.includes("127.0.0.1") ||
  connectionString.includes("::1");

const useSsl =
  !isLocalDb &&
  (connectionString.includes("sslmode=require") ||
    connectionString.includes("render.com") ||
    process.env.PGSSLMODE === "require" ||
    process.env.NODE_ENV === "production");

const pool = new Pool({
  connectionString: connectionString || undefined,
  ssl: useSsl ? { rejectUnauthorized: false } : false,
});

async function ensureDatabaseSchema() {
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set in backend/.env. Configure PostgreSQL before starting the server.",
    );
  }
  const schemaPath = path.join(__dirname, "schema.sql");
  const schemaSql = fs.readFileSync(schemaPath, "utf8");
  await pool.query(schemaSql);

  const envAdminEmail = String(process.env.ADMIN_EMAIL || "")
    .trim()
    .toLowerCase();
  const envAdminPassword = String(process.env.ADMIN_PASSWORD || "");
  if (envAdminEmail) {
    const existing = await pool.query(`SELECT id FROM users WHERE email = $1`, [
      envAdminEmail,
    ]);
    if (existing.rows.length > 0) {
      await pool.query(
        `UPDATE users
         SET role = 'admin', is_verified = TRUE, is_blocked = FALSE, blocked_reason = '', blocked_at = NULL, updated_at = NOW()
         WHERE email = $1`,
        [envAdminEmail],
      );
    } else if (envAdminPassword.length >= 6) {
      const passwordHash = await bcrypt.hash(envAdminPassword, 10);
      await pool.query(
        `INSERT INTO users (first_name, last_name, email, phone, location, password_hash, role, is_verified)
         VALUES ('NTA', 'Admin', $1, '0000000000', 'New Delhi', $2, 'admin', TRUE)`,
        [envAdminEmail, passwordHash],
      );
    }
  }
}

module.exports = {
  pool,
  ensureDatabaseSchema,
};
