const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const express = require("express");
const cors = require("cors");
const { pool, ensureDatabaseSchema } = require("./db/pool");
const authRoutes = require("./routes/authRoutes");
const trackerRoutes = require("./routes/trackerRoutes");
const contactRoutes = require("./routes/contactRoutes");
const adminRoutes = require("./routes/adminRoutes");
const testsRoutes = require("./routes/testsRoutes");
const { warmMailerPool } = require("./services/mailer");
const { startMorningReminderJob } = require("./jobs/morningReminders");

const app = express();
const PORT = Number(process.env.PORT || 5000);

const allowedOrigins = String(
  process.env.ALLOWED_ORIGINS ||
    "http://localhost:5173,http://localhost:5175,https://neetsyllabus.vercel.app",
)
  .split(",")
  .map((item) => item.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
  }),
);

app.use(express.json({ limit: "2mb" }));

app.get("/", (req, res) => {
  res.status(200).json({
    ok: true,
    service: "NEET (UG) 2026 Backend API",
    health: "/api/health",
  });
});

app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.status(200).json({
      ok: true,
      service: "NEET (UG) 2026 Backend API",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(503).json({
      ok: false,
      service: "NEET (UG) 2026 Backend API",
      database: "disconnected",
      error: err.message,
      timestamp: new Date().toISOString(),
    });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/tracker", trackerRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/tests", testsRoutes);

async function startServer() {
  try {
    await ensureDatabaseSchema();
    console.log("PostgreSQL schema verified cleanly.");
  } catch (err) {
    console.warn("Database initialization warning:", err.message);
  }

  startMorningReminderJob();

  app.listen(PORT, () => {
    console.log(`Express API running on http://localhost:${PORT}`);
    warmMailerPool();
  });
}

startServer();
