<div align="center">
  <h1>NEET (UG) 2026 Backend API &mdash; Express, PostgreSQL, and Nodemailer</h1>
  <p>
    Authentication, One-Time Password email verification, PostgreSQL user progress persistence, and automated morning study target reminders
  </p>
</div>

---

## Tech Stack

- **Node.js &amp; Express 5** (`src/server.js`)
- **PostgreSQL (`pg`)** (`src/db/schema.sql`, `src/db/pool.js`)
- **Nodemailer** (`src/services/mailer.js`) for registration, password reset, and daily study target reminder emails
- **JSON Web Tokens (`jsonwebtoken`)** &amp; **`bcryptjs`** (`src/middleware/auth.js`, `src/services/otpService.js`)
- **`node-cron`** (`src/jobs/morningReminders.js`) for scheduled `07:00 AM` (`Asia/Kolkata`) target reminders

---

## Database Setup

Ensure PostgreSQL is running locally on port `5432` and create the database once using `psql`:

```sql
CREATE DATABASE neet_syllabus_tracker;
```

On server startup (`src/server.js`), `ensureDatabaseSchema()` automatically creates the required tables (`users`, `email_otps`, `user_progress`, `test_records`, `study_targets`) from `src/db/schema.sql`.

---

## Environment Configuration (`backend/.env`)

Create a `backend/.env` file copied from `backend/.env.example`:

```env
PORT=5000
DATABASE_URL=postgres://postgres:YOUR_POSTGRES_PASSWORD@localhost:5432/neet_syllabus_tracker
JWT_SECRET=replace_with_a_long_random_jwt_secret_string
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:5175,https://neetsyllabus.vercel.app
PUBLIC_SITE_URL=https://neetsyllabus.vercel.app
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_gmail_address@gmail.com
SMTP_PASS=your_16_char_gmail_app_password
SMTP_FROM_NAME=NEET (UG) 2026 Study Tracker
```

---

## Endpoints Overview

- `GET /api/health` &mdash; Server health check
- `POST /api/auth/register` &mdash; Validate fields, create or update unverified user, and send 6-digit registration email One-Time Password
- `POST /api/auth/register/verify-otp` &mdash; Verify registration One-Time Password (maximum 3 attempts) and return session token
- `POST /api/auth/register/resend-otp` &mdash; Send a fresh registration code
- `POST /api/auth/login` &mdash; Authenticate student with email and password and issue session token
- `POST /api/auth/forgot-password/request-otp` &mdash; Send 6-digit password reset One-Time Password via Nodemailer
- `POST /api/auth/forgot-password/verify-otp` &mdash; Verify reset code (maximum 3 attempts) and issue short-lived reset token
- `POST /api/auth/forgot-password/reset` &mdash; Save updated password hash
- `GET /api/auth/me` &mdash; Fetch authenticated student profile
- `GET /api/tracker/state` &mdash; Load user syllabus progress, practice test marks, and study targets
- `PUT /api/tracker/progress` &mdash; Save `completedIds`, `revisedIds`, `examDate`, `alarmSetting`, and `theme`
- `POST /api/tracker/tests`, `PUT /api/tracker/tests/bulk`, `DELETE /api/tracker/tests/:id` &mdash; Practice test score management
- `POST /api/tracker/targets`, `PATCH /api/tracker/targets/:id/toggle`, `DELETE /api/tracker/targets/:id` &mdash; Study target creation, editing, completion history, and deletion
- `POST /api/tracker/targets/send-reminder` &mdash; Send an immediate study target reminder email via Nodemailer

---

## Commands

```bash
cd backend
npm install
npm run dev      # Start Express server with file watching (node --watch src/server.js)
npm start        # Start production server (node src/server.js)
npm test         # Run unit tests (node --test tests/*.test.js)
```
