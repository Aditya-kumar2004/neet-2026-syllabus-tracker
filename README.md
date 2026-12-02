<div align="center">
  <img src="frontend/public/assets/nta-logo.png" alt="National Testing Agency Logo" width="120" />
  &nbsp;&nbsp;
  <img src="frontend/public/assets/student-avatar.png" alt="Student Doctor Avatar" width="96" />
  <br />
  <img src="frontend/public/assets/favicon.png" alt="NEET 2026 Circular Emblem" width="44" />

  <h1>NEET (UG) 2026 Syllabus Roadmap and Progress Tracker</h1>
  <p>
    <strong>Multi-User Study Platform with Landing Page, Student Authentication, Live Countdown, Practice Test Marks, and Morning Reminder Emails</strong>
  </p>

  <p>
    <strong>Built with:</strong>
    React 19 &bull; Vite &bull; Tailwind CSS v4 &bull; Bootstrap 5 &bull; Node.js &bull; Express 5 &bull; PostgreSQL &bull; Nodemailer
  </p>
</div>

---

## Overview

The **NEET (UG) 2026 Syllabus Roadmap and Progress Tracker** is a full-stack study web application built for aspiring medical students to register personal accounts, sign in securely with email One-Time Password verification, and track every topic across **Physics**, **Chemistry**, and **Biology** (**50 units** and **610 individual topics**) inside PostgreSQL.

Each signed-in student sees their own registered full name across the header badge, motivational carousel, roadmap completion notifications, printable checklist, study target planner, and morning reminder emails.

---

## Complete Syllabus Coverage

| Subject | Total Units | Total Individual Topics | Signature Colour |
| :--- | :---: | :---: | :--- |
| **Physics** | 20 | 274 | Royal Blue |
| **Chemistry** | 20 | 219 | Emerald Green |
| **Biology** | 10 | 117 | Sunset Orange |
| **Total** | **50** | **610** | — |

---

## Key Features

### 1. Professional Landing Page and Split Authentication Screen
- **Hero Showcase Section**: Highlights **50 Units**, **610 Topics**, and **720 Marks** alongside **3 interactive medical hero showcase images** (`hero-showcase-1.jpg`, `hero-showcase-2.jpg`, `hero-showcase-3.jpg`) with clickable thumbnails.
- **Single-Screen Split Authentication Card**:
  - **Left Half**: Automatic right-to-left sliding medical inspiration carousel (`auth-motivation-1.jpg`, doctor, campus, and hospital scenes) with simple motivational quotes.
  - **Right Half**: Switch between **Login**, **Register**, and **Forgot Password** in one view:
    - **Student Registration**: Collects first name, last name, email address, phone number, location/city, password, and password confirmation with validation and 6-digit email verification via Nodemailer.
    - **Forgot Password Recovery**: Requests an email One-Time Password, verifies it with a strict **maximum of 3 wrong attempts**, and lets the student set a new password cleanly.

<div align="center">
  <img src="frontend/public/assets/hero-showcase-1.jpg" alt="NEET Student Preparation Hero" width="31%" />
  &nbsp;
  <img src="frontend/public/assets/hero-showcase-2.jpg" alt="Hospital Medical Vision Hero" width="31%" />
  &nbsp;
  <img src="frontend/public/assets/hero-showcase-3.jpg" alt="Clinical Science Precision Hero" width="31%" />
</div>

### 2. Per-User PostgreSQL Persistence and Personalized Header/Footer
- **Authenticated Workspace**: Shows **Student: &lt;Your Registered Name&gt;** with the shining green pill badge, doctor avatar (`student-avatar.png`), and clean **Sign Out** button.
- **Professional Footer**: Features the **National Testing Agency logo** (`nta-logo.png`), study portal status, official National Testing Agency / National Medical Commission portal links, and `Made by artifexweb.in`.
- **White &amp; Dark Themes**: Crisp pure-white light theme (`section-banner-light-bg.jpg`) and pure-black (`#000000`) dark theme (`section-banner-bg.jpg`) synced per user.

### 3. Visual Syllabus Roadmap, Live Study Clock, and Practice Test Tracker
- **Two Checkboxes per Topic**: Track both **Completed** and **Revised** topics individually across all 50 units with sticky progress bar, subject rings, jump-to-next-topic guide, filters, JSON backup/import validation, and print mode (`@media print`).
- **Live Analog Watch, Alarm, and Countdown Timer**: Set study alarms and `180` / `60` / `30` minute mock test timers with Web Audio chimes and sliding **Daily Study Motivation** cards.
- **Practice Test Marks Tracker**: Save **Physics**, **Chemistry**, and **Biology** test scores out of 720 marks to PostgreSQL and track latest, highest, average, and progression charts.

### 4. Study Target Page, Calendar, and Nodemailer Morning Reminders
- **Target Planner &amp; Live Decreasing Countdown**: Schedule daily study targets with specific syllabus topics or notes, interactive monthly calendar, full edit support, completion history, and real-time `Days : Hours : Minutes : Seconds remaining` countdowns.
- **Automated Morning Emails (`node-cron` + Nodemailer)**: Express automatically emails each student at `07:00 AM` (`Asia/Kolkata`) on scheduled target dates (plus an instant **Send Reminder Email Now** button) with the **National Testing Agency** logo and personalized greeting. An optional Google Apps Script fallback (`google-apps-script/EmailReminder.gs`) is also retained for static deployments.

---

## Folder Structure

```text
NEET SYllabus/
  README.md                          (Root repository documentation)
  google-apps-script/
    EmailReminder.gs                 (Optional static Google Sheets + Gmail script)
  backend/
    .env.example                     (PostgreSQL, JWT, and Nodemailer environment template)
    package.json                     (Express 5, pg, Nodemailer, bcryptjs, jwt, node-cron)
    README.md                        (Backend API, database, and SMTP setup documentation)
    src/
      server.js                      (Express app startup, CORS, schema check, cron launch)
      db/
        schema.sql                   (users, email_otps, user_progress, test_records, study_targets)
        pool.js                      (PostgreSQL connection pool and auto-schema initializer)
      middleware/
        auth.js                      (Bearer session token and password reset token guards)
      routes/
        authRoutes.js                (Register, 3-attempt OTP verification, Login, Forgot Password)
        trackerRoutes.js             (Progress, test marks, study targets, and instant reminder APIs)
      services/
        otpService.js                (6-digit OTP generation, bcrypt hashing, max 3-attempt check)
        mailer.js                    (Nodemailer HTML templates with National Testing Agency logo)
      jobs/
        morningReminders.js          (Daily 07:00 AM Asia/Kolkata reminder email job)
      utils/
        validation.js                (Server-side registration, login, and OTP validation)
    tests/
      auth.test.js                   (Validation and OTP attempt-limit unit tests)
  frontend/
    .gitignore
    eslint.config.js
    index.html
    package.json
    vite.config.js                   (Proxies /api requests to http://localhost:5000 in development)
    README.md
    public/assets/                   (Hero, login carousel, motivational, and NTA artwork)
    src/
      App.jsx                        (Session restoration, Landing/Dashboard switch, API sync)
      main.jsx
      data/syllabus.js               (Complete 50-unit, 610-topic syllabus dataset)
      utils/
        apiClient.js                 (Express API client for auth and PostgreSQL tracker endpoints)
        clientValidation.js          (Instant client-side form field validation)
        progress.js
        storage.js
        targetReminders.js
        alarmAudio.js
      components/
        LandingPage.jsx              (Top Navbar Home/About/Syllabus/Contact + Deep Emerald Hero with 3 images)
        AuthPortalPage.jsx           (Dedicated full-screen /login, /register, and /forgot-password split pages)
        Header.jsx
        HeroCarousel.jsx
        StickyProgressBar.jsx
        DashboardSummary.jsx
        AlarmClockCard.jsx
        TestMarksTracker.jsx
        Toolbar.jsx
        RoadmapSection.jsx
        UnitCard.jsx
        TopicRow.jsx
        TargetPlannerPage.jsx
        TargetCalendar.jsx
        TargetEmailSetup.jsx
        ConfirmModal.jsx
        ToastContainer.jsx
        BackToTop.jsx
        Footer.jsx
      styles/
        tokens.css
        app.css
        print.css
```

---

## How to Run Locally (Full Stack)

### Step 1: Prepare PostgreSQL Database
Make sure PostgreSQL is running locally (`localhost:5432`) and create the database:

```sql
CREATE DATABASE neet_syllabus_tracker;
```

### Step 2: Configure &amp; Start the Express Backend
1. Copy `backend/.env.example` to `backend/.env` and set your PostgreSQL password (`DATABASE_URL`), `JWT_SECRET`, and Gmail App Password (`SMTP_USER`, `SMTP_PASS`).
2. Start the backend server:
   ```bash
   cd backend
   npm install
   npm run dev
   ```
   The API starts on `http://localhost:5000` and initializes the PostgreSQL tables automatically.

### Step 3: Start the React Frontend
1. Open a second terminal inside `frontend`:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
2. Open the local web address printed by Vite (such as `http://localhost:5173`). Vite automatically forwards `/api/*` requests to `http://localhost:5000`.

### Verification Commands

```bash
# Backend unit tests
cd backend
npm test

# Frontend lint and production bundle
cd ../frontend
npm run lint
npm run build
```

---

## Official Data Source Notice

Syllabus source: **National Medical Commission (Under Graduate Medical Education Board)** Public Notice Number `U-14023/19/NEET (UG Exam)/UGMEB` dated `22-12-2025`, published by the **National Testing Agency** on `08-01-2026`. This is an unofficial personal study tracker and is not affiliated with the National Testing Agency or the National Medical Commission. For official information visit [https://neet.nta.nic.in](https://neet.nta.nic.in) and [https://www.nmc.org.in](https://www.nmc.org.in).

---

<div align="center">
  Made by <a href="https://www.artifexweb.in/">artifexweb.in</a>
</div>
