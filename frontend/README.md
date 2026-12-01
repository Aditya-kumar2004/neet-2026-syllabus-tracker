<div align="center">
  <img src="public/assets/nta-logo.png" alt="National Testing Agency Logo" width="120" />
  &nbsp;&nbsp;
  <img src="public/assets/student-avatar.png" alt="Student Doctor Avatar" width="96" />
  <br />
  <img src="public/assets/favicon.png" alt="NEET 2026 Circular Emblem" width="44" />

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

A personal study tracking web application built for **Tanisha Chandel** to track every topic of the official NEET (UG) 2026 syllabus across **Physics**, **Chemistry**, and **Biology** (**50 units** and **610 individual topics**), manage study sessions with a live analog clock watch and alarm timer, and record **Physics, Chemistry, and Biology** practice test marks with date and time history.

---

## Syllabus Breakdown

| Subject | Total Units | Total Individual Topics |
| :--- | :---: | :---: |
| **Physics** | 20 | 274 |
| **Chemistry** | 20 | 219 |
| **Biology** | 10 | 117 |
| **Total** | **50** | **610** |

---

## Key Features

- **Student Header and Theme-Aware Artwork**: Bright shining green **Student: Tanisha Chandel** badge with circular doctor avatar (`student-avatar.png`), paired with a crisp bright-white doctor and stethoscope clinical illustration (`section-banner-light-bg.jpg`) in white theme and a glowing wave and DNA banner (`section-banner-bg.jpg`) in pure-black dark theme.
- **Always-Visible Sticky Progress Bar**: Live overall percentage, completed count (`X of 610 topics completed`), separate revision count, rainbow progress bar, and clickable subject chips.
- **Dashboard Summary Cards**: Circular progress rings for **Physics**, **Chemistry**, and **Biology**, **Next up to study** jump card, optional **Days to examination** countdown, collapsible **How to use this tracker** guide, and full completion banner.
- **Medical Inspiration Carousel and Quotes**: Automatic right-to-left sliding carousel across **13 motivational medical and study slides** (hospital, doctor vision, medical campus, study desk, laboratory, library, morning focus, and **NEET (UG) 2026 Target**), plus automatic right-to-left sliding **Daily Study Motivation** cards.
- **Live Clock Watch, Alarm, and Test Timer**: Live moving analog watch, digital clock, scheduled time-of-day alarm, and countdown test timer (`180 Minutes`, `60 Minutes`, `30 Minutes`, or custom minutes) with Web Audio chimes.
- **Practice Test Marks Tracker**: Click **Test Given** to record **Physics**, **Chemistry**, and **Biology** marks with automatic date and time stamps, browse past scores in the **Saved Practice Tests Dropdown**, and view **Latest Score**, **Highest Score**, **Average Score**, and **Recent Test Progression**.
- **Visual Unit Roadmap**: Connected vertical timeline showing **Not started**, **In progress**, and **Completed** unit nodes, with two checkboxes (**Completed** and **Revised**) per topic.
- **Search, Filters, Backup, and Print**: Live search highlighting, status filters (**All**, **Pending**, **Completed**, **Needs revision**), **Pure White** light theme and **Pure Black (`#000000`)** dark theme, backup `.json` export and import validation, and a clean `@media print` checklist layout.

<div align="center">
  <img src="public/assets/section-banner-light-bg.jpg" alt="Light Theme Doctor and Medical Banner Background" width="94%" />
  <br /><br />
  <img src="public/assets/carousel-doctor.jpg" alt="Doctor Vision Illustration" width="46%" />
  &nbsp;
  <img src="public/assets/carousel-operation.jpg" alt="Operation Theatre Excellence Illustration" width="46%" />
</div>

---

## Folder Structure

```text
frontend/
  .gitignore
  eslint.config.js
  index.html
  package.json
  vite.config.js
  README.md
  public/
    assets/
      favicon.png                  (circular 128x128 National Testing Agency tab icon)
      nta-logo.png                 (National Testing Agency logo, replaceable anytime)
      carousel-doctor.jpg          (doctor inspiration portrait)
      carousel-operation.jpg       (operation theatre excellence scene)
      carousel-study-desk.jpg      (sunlit study desk with stethoscope and anatomy book)
      carousel-hospital-hall.jpg   (Indian doctors walking in sunlit hospital corridor)
      carousel-medical-library.jpg (quiet medical library study desk)
      carousel-microscope-lab.jpg  (biology optical microscope laboratory)
      carousel-heartbeat-monitor.jpg (clinical monitor and stethoscope scene)
      carousel-medical-campus.jpg  (Indian medical students on sunny campus lawn)
      carousel-morning-study.jpg   (morning desk, notebook, and jasmine plant)
      carousel-chemistry-lab.svg   (chemistry flasks and molecular vector scene)
      carousel-care-pulse.svg      (stethoscope and heartbeat wave vector scene)
      carousel-night-dedication.svg (evening study lamp dedication vector scene)
      section-banner-bg.jpg        (dark-mode medical wave and DNA banner background)
      section-banner-light-bg.jpg  (light-mode doctor, stethoscope, pulse, and DNA background)
      student-avatar.png           (circular doctor avatar for Tanisha Chandel)
  src/
    App.jsx
    main.jsx
    data/
      syllabus.js                (complete 50-unit, 610-topic syllabus data)
    utils/
      progress.js                (dynamic progress and countdown calculations)
      storage.js                 (browser local storage, backup validation, and themes)
      alarmAudio.js              (Web Audio API alarm chime helper)
    components/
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

1. Open a terminal inside the `frontend` folder:
   ```bash
   cd frontend
   ```
2. Install packages:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
4. Open the local web address shown in the terminal (usually `http://localhost:5173`).

### Build and Lint Commands

```bash
npm run lint
npm run build
npm run preview
```

---

## How to Deploy for Free

1. **Netlify**: Run `npm run build`, open [Netlify Drop](https://app.netlify.com/drop), and drop the `frontend/dist` folder.
2. **GitHub Pages**: Build `frontend/dist` (relative asset paths are enabled via `base: './'` in `vite.config.js`) and publish it with GitHub Pages.
3. **Vercel**: Connect your repository with Root Directory set to `frontend`, Build Command set to `npm run build`, and Output Directory set to `dist`.

---

## How to Replace Logos and Edit Syllabus Data

- **Logos**: Replace `public/assets/nta-logo.png` or add `public/assets/neet-logo.png` with official images from `https://nta.ac.in` and `https://neet.nta.nic.in`.
- **Syllabus**: Edit `src/data/syllabus.js`. Keep topic `id` values unchanged so saved browser progress stays intact.

---

## Official Data Source Note

Syllabus source: **National Medical Commission (Under Graduate Medical Education Board)** Public Notice Number `U-14023/19/NEET (UG Exam)/UGMEB` dated `22-12-2025`, published by the **National Testing Agency** on `08-01-2026`. This is an unofficial personal study tracker and is not affiliated with the National Testing Agency or the National Medical Commission. For official information visit [https://neet.nta.nic.in](https://neet.nta.nic.in) and [https://www.nmc.org.in](https://www.nmc.org.in).

---

<div align="center">
  Made by <a href="https://www.artifexweb.in/">artifexweb.in</a>
</div>
