<div align="center">
  <img src="frontend/public/assets/nta-logo.png" alt="National Testing Agency Logo" width="120" />
  &nbsp;&nbsp;
  <img src="frontend/public/assets/student-avatar.png" alt="Student Doctor Avatar" width="96" />
  <br />
  <img src="frontend/public/assets/favicon.png" alt="NEET 2026 Circular Emblem" width="44" />

  <h1>NEET (UG) 2026 Syllabus Roadmap and Progress Tracker</h1>
  <p>
    <strong>Personal Study Roadmap, Live Study Alarm Clock, and Practice Test Marks Tracker</strong>
    <br />
    Prepared for <strong>Tanisha Chandel</strong>
  </p>

  <p>
    <strong>Built with:</strong>
    React 19 &bull; JavaScript &bull; Vite &bull; Tailwind CSS &bull; Bootstrap &bull; Browser Local Storage
  </p>
</div>

---

## Overview

The **NEET (UG) 2026 Syllabus Roadmap and Progress Tracker** is a complete, responsive study web application designed to help **Tanisha Chandel** track every single topic across **Physics**, **Chemistry**, and **Biology**, stay disciplined with a live study clock and alarm timer, and record **Physics, Chemistry, and Biology** practice test marks over time.

Everything runs directly in the browser with automatic saving—no account sign-in or backend server is required.

---

## Complete Syllabus Coverage

All topics from the official NEET (UG) 2026 syllabus are split into individual, one-by-one checkboxes so each concept can be studied and ticked separately:

| Subject | Total Units | Total Individual Topics | Signature Colour |
| :--- | :---: | :---: | :--- |
| **Physics** | 20 | 274 | Royal Blue |
| **Chemistry** | 20 | 219 | Emerald Green |
| **Biology** | 10 | 117 | Sunset Orange |
| **Total** | **50** | **610** | — |

---

## Key Features

### 1. Header Identity and Theme-Aware Medical Banners
- **Student Profile Badge**: Displays a bright shining green **Student: Tanisha Chandel** badge paired with a custom circular doctor avatar.
- **Theme-Specific Header and Footer Backgrounds**:
  - **White Theme (Default)**: Crisp doctor, stethoscope, medical cross, electrocardiogram heartbeat pulse, and DNA illustration on a clean pure-white canvas (`section-banner-light-bg.jpg`).
  - **Dark Theme**: Pure black (`#000000`) surfaces paired with a dark medical wave and DNA banner (`section-banner-bg.jpg`).

<div align="center">
  <img src="frontend/public/assets/section-banner-light-bg.jpg" alt="Light Theme Doctor and Clinical Medical Background" width="94%" />
</div>

### 2. Visual Syllabus Roadmap and Live Progress
- **Always-Visible Sticky Top Bar**: Shows overall completion percentage, completed topic count (`X of 610 topics completed`), separate revision progress, and clickable subject chips for **Physics**, **Chemistry**, and **Biology**.
- **Dashboard Subject Cards**: Three subject summary cards with animated circular progress rings, completed topics, and completed units. Clicking any card jumps straight to that subject.
- **Vertical Journey Roadmap**: Connected unit timeline showing three clear node states: **Not started**, **In progress** (circular progress arc), and **Completed** (solid checkmark badge).
- **Two Checkboxes per Topic**:
  - **Completed**: Marks a topic as studied and updates unit, subject, and overall percentages immediately.
  - **Revised**: Tracks second-pass revision progress separately without altering the main completion percentage.
- **Next Up to Study**: Automatically highlights the first incomplete topic with a **Continue** button that expands and scrolls straight to that row.

### 3. Medical Inspiration Carousel and Daily Motivation
- **Right-to-Left Sliding Inspiration Banner**: Automatically glides seamlessly across **Doctor Vision** (`carousel-doctor.jpg`), **Medical Excellence** (`carousel-operation.jpg`), and **NEET (UG) 2026 Target** (`section-banner-bg.jpg`).
- **Daily Study Motivation Box**: Slides automatically from right to left every 5 seconds with uplifting study quotes over medical photography backgrounds.

<div align="center">
  <img src="frontend/public/assets/carousel-doctor.jpg" alt="Doctor Vision Illustration" width="46%" />
  &nbsp;
  <img src="frontend/public/assets/carousel-operation.jpg" alt="Operation Theatre Excellence Illustration" width="46%" />
</div>

### 4. Live Clock Watch, Study Alarm, and Countdown Timer
- **Live Analog Clock Watch and Digital Clock**: Displays real-time moving hour, minute, and second hands alongside the current date and time.
- **Scheduled Clock Alarm**: Set a time-of-day alarm with a custom label, saved automatically in browser local storage.
- **Practice Test Countdown Timer**: Quick preset buttons (`180 Minutes`, `60 Minutes`, `30 Minutes`) or custom duration with `Start timer`, `Pause`, `Reset`, and built-in Web Audio chime alerts.

### 5. Practice Test Marks Tracker ("Test Given")
- **Score Entry Form**: Click **Test Given** after any mock or practice test to enter marks scored in **Physics**, **Chemistry**, and **Biology** (supports standard `720` total marks or custom maximum marks).
- **Saved Practice Tests Dropdown**: Automatically stamps the **Date and Time** on each saved test and lists every entry inside a dropdown selector (`Date at Time — Test Name — Score (Percentage)`).
- **Marks Progress Summary**: Displays **Tests Given**, **Latest Score**, **Highest Score**, **Average Score**, score change compared to the previous test, and a progression bar list for every saved test.

### 6. Search, Filters, Themes, Backup, and Print
- **Search and Filters**: Search by unit or topic name with live match highlighting, and filter by **All**, **Pending**, **Completed**, or **Needs revision**.
- **Export and Import Backup**: Download a `.json` backup file containing topic progress, optional examination date, and saved practice test scores, and restore it anytime with strict structure validation.
- **Print or Save as Portable Document Format**: Dedicated `@media print` layout prints a clean black-and-white checklist showing all units and topic checkboxes without splitting units awkwardly across pages.

---

## Folder Structure

```text
NEET SYllabus/
  README.md                          (Root repository documentation)
  frontend/
    .gitignore                       (Ignored build outputs and dependencies)
    eslint.config.js                 (ESLint rules for React and hooks)
    index.html                       (Application entry HTML and circular tab icon)
    package.json                     (React, Vite, Tailwind CSS, Bootstrap dependencies)
    vite.config.js                   (Vite and Tailwind CSS v4 configuration)
    README.md                        (Frontend application documentation)
    public/
      assets/
        nta-logo.png                 (National Testing Agency logo)
        favicon.png                  (Circular 128x128 browser tab icon)
        carousel-doctor.jpg          (High-resolution doctor inspiration image)
        carousel-operation.jpg       (High-resolution surgical operation theatre image)
        section-banner-bg.jpg        (Dark-mode medical wave and DNA banner background)
        section-banner-light-bg.jpg  (Light-mode doctor, stethoscope, pulse, and DNA background)
        student-avatar.png           (Circular doctor avatar for Tanisha Chandel)
        neet-logo.png                (Optional: add official NEET logo file here)
    src/
      App.jsx                        (Main application state and event handlers)
      main.jsx                       (React root mount and stylesheet entry)
      data/
        syllabus.js                  (Complete 50-unit, 610-topic syllabus data)
      utils/
        progress.js                  (Percentage, unit status, and countdown calculations)
        storage.js                   (Local storage, backup validation, and theme helpers)
        alarmAudio.js                (Web Audio API chime synthesizer for alarms)
      components/
        Header.jsx                   (Logos, title, student badge, theme toggle)
        HeroCarousel.jsx             (Right-to-left sliding medical image carousel)
        StickyProgressBar.jsx        (Sticky overall progress and subject jump chips)
        DashboardSummary.jsx         (Subject rings, next topic, exam countdown, tools)
        AlarmClockCard.jsx           (Analog watch, alarm, timer, and motivation slider)
        TestMarksTracker.jsx         (Test Given form, saved dropdown, marks progress)
        Toolbar.jsx                  (Subject tabs, search, filters, backup, print, reset)
        RoadmapSection.jsx           (Vertical roadmap timeline and delegated events)
        UnitCard.jsx                 (Unit node, progress bar, actions, collapsible body)
        TopicRow.jsx                 (Topic text with Completed and Revised checkboxes)
        ConfirmModal.jsx             (Accessible confirmation dialog)
        ToastContainer.jsx           (Notification cards with countdown bar)
        BackToTop.jsx                (Floating scroll-to-top button)
        Footer.jsx                   (Official source notice, portal links, credit)
      styles/
        tokens.css                   (White light theme and pure black dark theme tokens)
        app.css                      (Tailwind CSS, Bootstrap layers, and custom styles)
        print.css                    (Clean printable checklist stylesheet)
```

---

## How to Run Locally

1. Open a terminal inside the `frontend` folder:
   ```bash
   cd frontend
   ```
2. Install project packages:
   ```bash
   npm install
   ```
3. Start the local development server:
   ```bash
   npm run dev
   ```
4. Open the local web address shown in the terminal (for example `http://localhost:5173`).

### Build and Lint Verification

```bash
cd frontend
npm run lint
npm run build
```

Running the build generates the ready-to-host static website inside `frontend/dist/`.

---

## How to Deploy for Free

- **Netlify**: Run `npm run build` inside `frontend/`, visit [Netlify Drop](https://app.netlify.com/drop), and drag the `frontend/dist` folder onto the page.
- **Vercel**: Import the repository, set the **Root Directory** to `frontend`, **Build Command** to `npm run build`, and **Output Directory** to `dist`.
- **GitHub Pages**: Publish the generated `frontend/dist` folder via GitHub Actions or your Pages branch (`vite.config.js` uses `base: './'` so relative asset paths resolve cleanly).

---

## Replacing Logos and Editing Syllabus Data

- **Logos**: Place or replace image files inside `frontend/public/assets/` as `nta-logo.png` and `neet-logo.png`. If `neet-logo.png` is not placed, a clean fallback badge renders automatically.
- **Syllabus**: Edit `frontend/src/data/syllabus.js`. Keep existing `id` strings unchanged to preserve saved progress, as progress matches strictly by topic `id`.
- **Browser Storage Keys**:
  - `neet2026_progress_v1` — Completed and revised topic identifiers plus examination date
  - `neet2026_test_records_v1` — Saved practice test marks, dates, and times
  - `neet2026_alarm_v1` — Scheduled study alarm time and note
  - `neet2026_theme_v1` — Saved theme choice (`light` or `dark`)

---

## Official Data Source Notice

Syllabus source: **National Medical Commission (Under Graduate Medical Education Board)** Public Notice Number `U-14023/19/NEET (UG Exam)/UGMEB` dated `22-12-2025`, published by the **National Testing Agency** on `08-01-2026`. This is an unofficial personal study tracker and is not affiliated with the National Testing Agency or the National Medical Commission. For official information visit [https://neet.nta.nic.in](https://neet.nta.nic.in) and [https://www.nmc.org.in](https://www.nmc.org.in).

---

<div align="center">
  Made by <a href="https://www.artifexweb.in/">artifexweb.in</a>
</div>
