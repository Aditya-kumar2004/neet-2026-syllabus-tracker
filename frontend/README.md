<div align="center">
  <img src="public/assets/nta-logo.png" alt="National Testing Agency Logo" width="120" />
  &nbsp;&nbsp;
  <img src="public/assets/student-avatar.png" alt="Student Doctor Avatar" width="96" />
  <br />
  <img src="public/assets/favicon.png" alt="NEET 2026 Circular Emblem" width="44" />

  <h1>NEET (UG) 2026 Syllabus Roadmap and Progress Tracker &mdash; Frontend</h1>
  <p>
    <strong>Landing Page, Split Student Authentication, Study Roadmap, Live Study Alarm Clock, Target Calendar, and Practice Test Marks Tracker</strong>
  </p>

  <p>
    <strong>Built with:</strong>
    React 19 &bull; JavaScript &bull; Vite &bull; Tailwind CSS v4 &bull; Bootstrap 5
  </p>
</div>

---

## Overview

This `frontend/` application provides the user interface for the **NEET (UG) 2026 Syllabus Roadmap and Progress Tracker**, connecting to the Express + PostgreSQL backend (`../backend`) via authenticated JSON APIs while retaining local browser caching for responsiveness.

---

## Syllabus Breakdown

| Subject | Total Units | Total Individual Topics |
| :--- | :---: | :---: |
| **Physics** | 20 | 274 |
| **Chemistry** | 20 | 219 |
| **Biology** | 10 | 117 |
| **Total** | **50** | **610** |

---

## Key Frontend Features

- **Landing Page &amp; 3-Image Hero Section** (`LandingPage.jsx`): Displays key preparation metrics (`50 Units`, `610 Topics`, `720 Marks`) alongside interactive thumbnails switching between `hero-showcase-1.jpg`, `hero-showcase-2.jpg`, and `hero-showcase-3.jpg`.
- **Single-Screen Split Authentication** (`LandingPage.jsx`): Left half shows an auto-gliding 4-slide medical inspiration carousel; right half switches between **Login**, **Register** (with email One-Time Password verification), and **Forgot Password** (maximum 3 wrong code attempts) with instant client-side field validation (`clientValidation.js`).
- **Dynamic Student Personalization**: Displays the signed-in student's registered name dynamically across `Header.jsx`, `HeroCarousel.jsx`, `DashboardSummary.jsx`, `AlarmClockCard.jsx`, `TargetPlannerPage.jsx`, `TargetEmailSetup.jsx`, `Footer.jsx`, and `@media print`.
- **Live Clock Watch, Alarm, and Test Timer**: Moving analog watch, digital clock, scheduled alarm, and countdown test timer (`180`, `60`, or `30` minutes) with Web Audio chimes.
- **Practice Test Marks Tracker**: Record Physics, Chemistry, and Biology scores out of 720 marks and track score progression persisted to PostgreSQL.
- **Study Target Page, Calendar, Countdown, and Nodemailer Reminders**: Schedule study targets, view second-by-second countdowns, browse the interactive monthly calendar, save completion history, and trigger immediate or automated morning emails via the Express backend (`apiClient.js`).

<div align="center">
  <img src="public/assets/hero-showcase-1.jpg" alt="Hero Showcase 1" width="31%" />
  &nbsp;
  <img src="public/assets/hero-showcase-2.jpg" alt="Hero Showcase 2" width="31%" />
  &nbsp;
  <img src="public/assets/hero-showcase-3.jpg" alt="Hero Showcase 3" width="31%" />
</div>

---

## Folder Structure

```text
frontend/
  .gitignore
  eslint.config.js
  index.html
  package.json
  vite.config.js                 (Proxies /api requests to http://localhost:5000 during dev)
  README.md
  public/
    assets/
      favicon.png
      nta-logo.png
      student-avatar.png
      hero-showcase-1.jpg        (Hero showcase medical student portrait)
      hero-showcase-2.jpg        (Hero showcase doctors hospital corridor)
      hero-showcase-3.jpg        (Hero showcase precision lab & clinical scene)
      auth-motivation-1.jpg      (Split auth carousel medical portrait)
      carousel-*.jpg / .svg      (13 roadmap carousel & motivation card backdrops)
      section-banner-bg.jpg      (Dark-mode medical wave & DNA background)
      section-banner-light-bg.jpg (Light-mode doctor & stethoscope background)
  src/
    App.jsx
    main.jsx
    data/syllabus.js
    utils/
      apiClient.js               (Bearer-authenticated fetch client for /api/auth & /api/tracker)
      clientValidation.js        (Form validators matching Express backend rules)
      progress.js
      storage.js
      targetReminders.js
      alarmAudio.js
      EmailReminder.gs
    components/
      LandingPage.jsx
      AuthPortalPage.jsx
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

## How to Run Locally

1. Start the Express + PostgreSQL server inside `../backend` first (`npm run dev`).
2. Open a terminal inside `frontend/`:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
3. Open the local web address shown in the terminal (for example `http://localhost:5173`). If hosting frontend separately from backend, set `VITE_API_BASE_URL` to your Express API base URL.

### Build and Lint Commands

```bash
npm run lint
npm run build
npm run preview
```

---

## Official Data Source Note

Syllabus source: **National Medical Commission (Under Graduate Medical Education Board)** Public Notice Number `U-14023/19/NEET (UG Exam)/UGMEB` dated `22-12-2025`, published by the **National Testing Agency** on `08-01-2026`. This is an unofficial personal study tracker and is not affiliated with the National Testing Agency or the National Medical Commission. For official information visit [https://neet.nta.nic.in](https://neet.nta.nic.in) and [https://www.nmc.org.in](https://www.nmc.org.in).

---

<div align="center">
  Made by <a href="https://www.artifexweb.in/">artifexweb.in</a>
</div>
