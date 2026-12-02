import { useEffect, useState } from "react";
import { contactApi } from "../utils/apiClient";
import { validateEmailValue } from "../utils/clientValidation";

const CELEBRATION_SPARKS = Array.from({ length: 28 }, (_, index) => {
  const angleRad = (index / 28) * Math.PI * 2;
  const ring = index % 3;
  const distance = 150 + ring * 85;
  const palette = ["#1f5fbf", "#1e8e5a", "#f97316", "#eab308", "#38bdf8"];
  return {
    id: `spark-${index}`,
    sx: `${Math.round(Math.cos(angleRad) * distance)}px`,
    sy: `${Math.round(Math.sin(angleRad) * distance - (ring === 1 ? 30 : 0))}px`,
    srot: `${(index * 47) % 360}deg`,
    sdelay: `${(index % 5) * 45}ms`,
    ssize: ring === 0 ? "11px" : ring === 1 ? "9px" : "13px",
    sradius: index % 2 === 0 ? "999px" : "2px",
    scolor: palette[index % palette.length],
  };
});

const HERO_BACKGROUND_SLIDES = [
  {
    id: "hero-bg-institute",
    src: "assets/hero-bg-institute.jpg",
    label: "Medical Campus & Future Doctors · Daily Study Discipline",
    alt: "Modern Indian medical institute atrium with white-coat medical students walking alongside sunlit courtyard",
    objectPosition: "62% 38%",
  },
  {
    id: "hero-bg-study",
    src: "assets/carousel-study-desk.jpg",
    label: "NEET Preparation Study Desk · Focused One-Topic Mastery",
    alt: "Sunlit wooden study desk with biology textbook, study notes, and silver stethoscope",
    objectPosition: "55% 48%",
  },
  {
    id: "hero-bg-operation",
    src: "assets/carousel-operation.jpg",
    label: "Hospital Clinical Excellence · Precision & Calm Dedication",
    alt: "Surgeons and doctors collaborating calmly inside a bright modern hospital operation theatre",
    objectPosition: "58% 34%",
  },
  {
    id: "hero-bg-lab",
    src: "assets/carousel-microscope-lab.jpg",
    label: "Biology & Pathology Science · Clarity Across All 50 Units",
    alt: "Modern bright medical pathology microscope laboratory workbench",
    objectPosition: "55% 45%",
  },
];

const HERO_BG_LOOP_SLIDES = [
  ...HERO_BACKGROUND_SLIDES,
  { ...HERO_BACKGROUND_SLIDES[0], id: "hero-bg-loop-clone" },
];

const FEATURED_CARDS = [
  {
    id: "featured-1",
    src: "assets/hero-showcase-1.jpg",
    tag: "FEATURED GOAL",
    meta: "2026 Syllabus • 50 Units • 610 Topics",
    title: "Your Dr. Identity Workspace",
    desc: "Register once with email verification — keep trust that your study information and topic progress are securely stored and kept strictly private.",
    objectPosition: "50% 24%",
  },
  {
    id: "featured-2",
    src: "assets/hero-showcase-2.jpg",
    tag: "CLINICAL VISION",
    meta: "Practice Tests • Score History • Max 720 Marks",
    title: "Track Test Scores Over Time",
    desc: "Record Physics, Chemistry, and Biology mock test marks automatically by date and monitor highest and average progression.",
    objectPosition: "50% 24%",
  },
  {
    id: "featured-3",
    src: "assets/hero-showcase-3.jpg",
    tag: "MORNING EMAILS",
    meta: "Live Countdown • Interactive Calendar • Email Alerts",
    title: "Never Miss Tomorrow's Target",
    desc: "Schedule upcoming study goals and wake up to personalized morning study reminders with the National Testing Agency logo.",
    objectPosition: "50% 45%",
  },
];

const NAV_ITEMS = [
  { id: "home", label: "Home" },
  { id: "about", label: "About" },
  { id: "syllabus", label: "Syllabus" },
  { id: "study-tools", label: "Study Tools" },
  { id: "contact", label: "Contact" },
];

export default function LandingPage({
  theme = "light",
  onToggleTheme,
  onNavigate,
  onNotify,
}) {
  const isDark = theme === "dark";
  const [activeNav, setActiveNav] = useState("home");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [bgIndex, setBgIndex] = useState(0);
  const [bgTransition, setBgTransition] = useState(true);
  const [featuredIndex, setFeaturedIndex] = useState(0);

  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactSending, setContactSending] = useState(false);
  const [feedbackCelebration, setFeedbackCelebration] = useState(null);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    function handleScroll() {
      setIsScrolled(window.scrollY > 36);
    }
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    function scrollToCurrentHash() {
      const hash = window.location.hash.replace(/^#/, "");
      if (hash && ["home", "about", "syllabus", "study-tools", "contact"].includes(hash)) {
        window.setTimeout(() => {
          const el = document.getElementById(hash);
          if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }, 60);
      }
    }
    scrollToCurrentHash();
    window.addEventListener("hashchange", scrollToCurrentHash);
    return () => window.removeEventListener("hashchange", scrollToCurrentHash);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setBgTransition(true);
      setBgIndex((prev) =>
        prev >= HERO_BACKGROUND_SLIDES.length
          ? HERO_BACKGROUND_SLIDES.length
          : prev + 1,
      );
      setFeaturedIndex((prev) => (prev + 1) % FEATURED_CARDS.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, []);

  function handleBgTransitionEnd() {
    if (bgIndex === HERO_BACKGROUND_SLIDES.length) {
      setBgTransition(false);
      setBgIndex(0);
    }
  }

  function handlePrevSlide() {
    const total = HERO_BACKGROUND_SLIDES.length;
    setBgTransition(true);
    setBgIndex((prev) => ((prev % total) - 1 + total) % total);
    setFeaturedIndex((prev) => (prev - 1 + FEATURED_CARDS.length) % FEATURED_CARDS.length);
  }

  function handleNextSlide() {
    setBgTransition(true);
    setBgIndex((prev) =>
      prev >= HERO_BACKGROUND_SLIDES.length
        ? HERO_BACKGROUND_SLIDES.length
        : prev + 1,
    );
    setFeaturedIndex((prev) => (prev + 1) % FEATURED_CARDS.length);
  }

  function scrollToSection(sectionId) {
    setActiveNav(sectionId);
    setMobileMenuOpen(false);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  useEffect(() => {
    if (!feedbackCelebration) {
      return undefined;
    }
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setFeedbackCelebration(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [feedbackCelebration]);

  async function handleContactSubmit(event) {
    event.preventDefault();
    const cleanName = contactName.trim();
    const cleanEmail = contactEmail.trim().toLowerCase();
    const cleanMessage = contactMessage.trim();

    if (cleanName.length < 2) {
      onNotify("Please enter your name (at least 2 characters).", "warning");
      return;
    }
    const emailErr = validateEmailValue(cleanEmail);
    if (emailErr) {
      onNotify(emailErr, "warning");
      return;
    }
    if (cleanMessage.length < 3) {
      onNotify("Please enter your feedback message (at least 3 characters).", "warning");
      return;
    }

    setContactSending(true);
    try {
      const res = await contactApi.sendFeedback({
        name: cleanName,
        email: cleanEmail,
        message: cleanMessage,
      });
      setContactName("");
      setContactEmail("");
      setContactMessage("");
      setFeedbackCelebration({
        name: res.name || cleanName,
        email: res.email || cleanEmail,
        message: cleanMessage,
      });
      onNotify(
        res.message ||
          `Thank you for your feedback! Please check your email (${cleanEmail}) — we will review it within 24 hours.`,
        "success",
      );
    } catch (err) {
      onNotify(
        err.message ||
          "Could not send your feedback email right now. Please try again in a moment.",
        "error",
      );
    } finally {
      setContactSending(false);
    }
  }

  const activeBgSlide =
    HERO_BACKGROUND_SLIDES[bgIndex % HERO_BACKGROUND_SLIDES.length];
  const activeFeatured = FEATURED_CARDS[featuredIndex];

  return (
    <div className="landing-page-shell flex flex-col">
      {/* Top Navbar (Transparent Over Bright Hero Image, Glass When Scrolled) */}
      <header
        className={`landing-navbar ${
          isScrolled || mobileMenuOpen ? "is-scrolled" : ""
        }`}
      >
        <div className="tracker-container py-2.5 sm:py-3">
          <div className="flex items-center justify-between gap-2 sm:gap-3">
            <a
              href="#home"
              onClick={(event) => {
                event.preventDefault();
                scrollToSection("home");
              }}
              className="d-inline-flex align-items-center gap-2.5 text-decoration-none shrink-0"
            >
              <img
                src="assets/nta-logo.png"
                alt="National Testing Agency logo"
                className="w-9 h-9 rounded-3 bg-white p-0.5 border border-[var(--border-subtle)] object-contain shrink-0"
              />
              <div className="flex flex-col leading-tight">
                <span className="landing-nav-brand-text font-extrabold text-sm sm:text-base tracking-tight">
                  NEET (UG) 2026
                </span>
                <span className="landing-nav-subtext text-[10px] font-bold uppercase tracking-wider">
                  Syllabus Roadmap
                </span>
              </div>
            </a>

            {/* Desktop Center Nav Links */}
            <nav
              className="hidden lg:flex items-center gap-1"
              aria-label="Landing navigation"
            >
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(event) => {
                    event.preventDefault();
                    scrollToSection(item.id);
                  }}
                  className={`landing-nav-link ${
                    activeNav === item.id ? "is-active" : ""
                  }`}
                >
                  {item.label}
                </a>
              ))}
            </nav>

            {/* Right Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                className="header-theme-toggle landing-nav-ghost-btn btn d-inline-flex align-items-center justify-center shrink-0"
                onClick={onToggleTheme}
                aria-pressed={isDark}
                aria-label={isDark ? "Switch to white theme" : "Switch to dark theme"}
                title={isDark ? "Switch to white theme" : "Switch to dark theme"}
              >
                {isDark ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2M12 20v2m-7.07-15.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2m-15.66 5.66-1.41 1.41m12.73-12.73-1.41 1.41" />
                  </svg>
                ) : (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                  </svg>
                )}
              </button>

              <button
                type="button"
                className="btn landing-nav-ghost-btn btn-sm rounded-pill px-3 py-1.5 text-xs sm:text-sm font-bold"
                onClick={() => onNavigate("/login")}
              >
                Login
              </button>

              <button
                type="button"
                className="btn landing-nav-cta btn-sm rounded-pill px-3 sm:px-4 py-1.5 text-xs sm:text-sm shadow-xs"
                onClick={() => onNavigate("/register")}
              >
                Get Started
              </button>

              <button
                type="button"
                className="lg:hidden btn btn-outline-secondary btn-sm rounded-3 px-2 py-1"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-expanded={mobileMenuOpen}
                aria-label="Toggle navigation menu"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <nav
              className="lg:hidden flex flex-wrap gap-1.5 pt-2.5 mt-2.5 border-t border-[var(--border-subtle)]"
              aria-label="Mobile navigation"
            >
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(event) => {
                    event.preventDefault();
                    scrollToSection(item.id);
                  }}
                  className={`landing-nav-link ${
                    activeNav === item.id ? "is-active" : ""
                  }`}
                >
                  {item.label}
                </a>
              ))}
            </nav>
          )}
        </div>
      </header>

      {/* Hero Section with Full-Bleed Medical Background Carousel (Bright & Visible in Light & Dark Modes) */}
      <section
        id="home"
        className="lumiere-hero-section pt-24 pb-10 sm:pt-28 sm:pb-12 lg:pt-28 lg:pb-12"
      >
        {/* Layer 1: Full-Bleed Sliding Background Photograph Carousel */}
        <div className="lumiere-hero-bg-layer" aria-hidden="true">
          <div
            className="flex w-full h-full"
            style={{
              transform: `translate3d(-${bgIndex * 100}%, 0, 0)`,
              transition: bgTransition
                ? "transform 780ms cubic-bezier(0.25, 0.8, 0.25, 1)"
                : "none",
            }}
            onTransitionEnd={handleBgTransitionEnd}
          >
            {HERO_BG_LOOP_SLIDES.map((slide, idx) => (
              <div key={slide.id} className="lumiere-hero-bg-slide relative">
                <img
                  src={slide.src}
                  alt={slide.alt}
                  className="lumiere-hero-bg-img"
                  style={{ objectPosition: slide.objectPosition }}
                  loading={idx === 0 ? "eager" : "lazy"}
                  decoding="async"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Layer 2: Theme-Aware Light-Touch Gradient Readability Scrim */}
        <div className="lumiere-hero-overlay" aria-hidden="true" />

        {/* Layer 3: Foreground Hero Content */}
        <div className="tracker-container relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-7 lg:gap-10 items-center">
            {/* Left Copy & Carousel Controls */}
            <div className="flex flex-col gap-4">
              <div className="lumiere-hero-pill inline-flex items-center gap-2 self-start px-3 py-1 rounded-pill text-xs font-extrabold">
                <span
                  className="lumiere-hero-status-dot w-2 h-2 rounded-full"
                  aria-hidden="true"
                />
                <span>National Testing Agency &middot; Official NEET (UG) 2026 Roadmap</span>
              </div>

              <h1 className="lumiere-hero-title mb-0">
                MASTER EVERY TOPIC.
                <br />
                <span className="lumiere-hero-accent">BECOME A DOCTOR.</span>
              </h1>

              <p className="lumiere-hero-subtitle text-sm sm:text-base leading-relaxed max-w-xl mb-0 font-semibold">
                Sign in to your personal{" "}
                <strong className="lumiere-hero-strong">Dr. Workspace</strong> to check off all 610 Physics, Chemistry, and Biology topics one by one, monitor 720-mark mock tests, and receive morning email study reminders.
              </p>

              {/* Feature Pills */}
              <div className="flex flex-wrap gap-2">
                {[
                  "610 Checkboxes Synced",
                  "720-Mark Test History",
                  "Scheduled Email Alerts",
                ].map((label) => (
                  <span
                    key={label}
                    className="lumiere-hero-pill px-3 py-1.5 rounded-3 text-xs font-bold"
                  >
                    {label}
                  </span>
                ))}
              </div>

              {/* Primary & Secondary Actions */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  className="btn hero-green-cta rounded-3 px-5 py-2.5 text-sm shadow-sm d-inline-flex align-items-center gap-2"
                  onClick={() => onNavigate("/register")}
                >
                  <span>Create Free Account</span>
                  <span aria-hidden="true">&rarr;</span>
                </button>

                <button
                  type="button"
                  className="btn lumiere-hero-pill rounded-3 px-5 py-2.5 text-sm font-bold"
                  onClick={() => onNavigate("/login")}
                >
                  Sign In to Tracker
                </button>
              </div>

              {/* Background Carousel Controls (Reference Style) */}
              <div className="flex flex-wrap items-center gap-2.5 pt-3">
                <button
                  type="button"
                  className="lumiere-hero-control-btn d-inline-flex align-items-center justify-center p-0"
                  onClick={handlePrevSlide}
                  aria-label="Previous hero background slide"
                >
                  &#8249;
                </button>
                <button
                  type="button"
                  className="lumiere-hero-control-btn d-inline-flex align-items-center justify-center p-0"
                  onClick={handleNextSlide}
                  aria-label="Next hero background slide"
                >
                  &#8250;
                </button>

                <div className="flex items-center gap-1.5 mx-1">
                  {HERO_BACKGROUND_SLIDES.map((slide, idx) => {
                    const isCurrent =
                      idx === bgIndex % HERO_BACKGROUND_SLIDES.length;
                    return (
                      <button
                        key={slide.id}
                        type="button"
                        onClick={() => {
                          setBgTransition(true);
                          setBgIndex(idx);
                          setFeaturedIndex(idx % FEATURED_CARDS.length);
                        }}
                        aria-label={`Show hero background slide ${idx + 1}`}
                        className={`lumiere-hero-dot border-0 p-0 rounded-pill ${
                          isCurrent ? "is-active" : ""
                        }`}
                        style={{
                          width: isCurrent ? "24px" : "8px",
                          height: "6px",
                          transition: "all 220ms ease",
                        }}
                      />
                    );
                  })}
                </div>

                <span className="lumiere-hero-slide-caption text-xs font-semibold">
                  {activeBgSlide.label}
                </span>
              </div>
            </div>

            {/* Right Column: Featured Spotlight Card */}
            <div className="lumiere-featured-card rounded-4 p-4 flex flex-col gap-2.5 max-w-[375px] w-full mx-auto lg:ms-auto">
              <div className="relative overflow-hidden rounded-3 border border-[var(--border-subtle)] h-[165px] sm:h-[185px]">
                <img
                  src={activeFeatured.src}
                  alt={activeFeatured.title}
                  className="w-full h-full object-cover"
                  style={{ objectPosition: activeFeatured.objectPosition }}
                  decoding="async"
                />
                <span className="lumiere-featured-badge badge rounded-pill text-[10.5px] font-extrabold uppercase tracking-wider px-2.5 py-1 position-absolute top-3 start-3 shadow-xs">
                  {activeFeatured.tag}
                </span>
              </div>

              <div className="lumiere-featured-meta text-[11px] font-bold uppercase tracking-wider">
                {activeFeatured.meta}
              </div>

              <h2 className="text-lg sm:text-xl font-extrabold mb-0 leading-snug">
                {activeFeatured.title}
              </h2>

              <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-0 leading-relaxed">
                {activeFeatured.desc}
              </p>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <div className="flex items-center gap-1.5">
                  {FEATURED_CARDS.map((card, idx) => (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setFeaturedIndex(idx)}
                      className={`lumiere-featured-step-btn btn btn-sm rounded-pill px-2.5 py-1 text-[11px] font-bold ${
                        idx === featuredIndex ? "is-active" : ""
                      }`}
                    >
                      0{idx + 1}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  className="btn btn-link btn-sm p-0 text-xs auth-portal-link"
                  onClick={() => onNavigate("/register")}
                >
                  Open Workspace &rarr;
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* About Section (Emerald, Teal & Warm Amber Editorial Showcase) */}
      <section
        id="about"
        className="py-12 sm:py-16 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)]"
      >
        <div className="tracker-container flex flex-col gap-8">
          {/* Structured Section Header */}
          <div className="max-w-3xl mx-auto text-center flex flex-col items-center gap-2.5">
            <span className="about-eyebrow-pill inline-flex items-center gap-2 px-3 py-1 rounded-pill text-xs font-extrabold uppercase tracking-wider">
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: "#10b981" }}
                aria-hidden="true"
              />
              <span>About This Platform</span>
            </span>

            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[var(--text-primary)] mb-0 tracking-tight">
              Built for Structured Daily Preparation Under Your Own Doctor Identity
            </h2>

            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed mb-0">
              Every verified aspirant receives a personalized{" "}
              <strong className="text-[var(--text-primary)]">
                Dr. &lt;Your Full Name&gt;
              </strong>{" "}
              workspace connecting official National Medical Commission syllabus chapters, practice test analytics, and morning study reminders — keep trust that your information is stored securely and kept private.
            </p>
          </div>

          {/* Balanced Two-Column Editorial Mosaic & Feature Pillars */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.02fr_0.98fr] gap-6 lg:gap-10 items-center">
            {/* Left: Framed 3-Image Mosaic + Verified Metrics */}
            <div className="flex flex-col gap-3.5">
              <div className="relative rounded-4 overflow-hidden border border-[var(--border-subtle)] shadow-sm h-56 sm:h-64">
                <img
                  src="assets/carousel-doctor.jpg"
                  alt="Medical doctor in crisp white coat"
                  className="w-full h-full object-cover"
                  style={{ objectPosition: "50% 20%" }}
                  loading="lazy"
                />
                <div
                  className="absolute inset-x-0 bottom-0 p-3.5 sm:p-4 flex items-center justify-between gap-2"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(4,47,36,0.9) 100%)",
                  }}
                >
                  <div>
                    <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-emerald-300 block">
                      Personalized Header &amp; Profile
                    </span>
                    <span className="text-sm sm:text-base font-bold text-white">
                      Dr. Identity Study Workspace
                    </span>
                  </div>
                  <span className="badge rounded-pill bg-emerald-500 text-white px-2.5 py-1 text-[11px] font-bold">
                    Secure &amp; Private
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div className="rounded-4 overflow-hidden border border-[var(--border-subtle)] shadow-sm h-40 sm:h-44">
                  <img
                    src="assets/carousel-medical-campus.jpg"
                    alt="Medical students walking together on campus"
                    className="w-full h-full object-cover"
                    style={{ objectPosition: "50% 24%" }}
                    loading="lazy"
                  />
                </div>
                <div className="rounded-4 overflow-hidden border border-[var(--border-subtle)] shadow-sm h-40 sm:h-44">
                  <img
                    src="assets/carousel-morning-study.jpg"
                    alt="Morning study desk notebook and biology preparation"
                    className="w-full h-full object-cover"
                    style={{ objectPosition: "50% 50%" }}
                    loading="lazy"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                <div
                  className="p-3 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-center"
                  style={{ borderBottom: "3px solid #1e8e5a" }}
                >
                  <div className="text-lg sm:text-xl font-extrabold text-[var(--text-primary)]">
                    50
                  </div>
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Syllabus Units
                  </div>
                </div>
                <div
                  className="p-3 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-center"
                  style={{ borderBottom: "3px solid #d97706" }}
                >
                  <div className="text-lg sm:text-xl font-extrabold text-[var(--text-primary)]">
                    610
                  </div>
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Topic Checkboxes
                  </div>
                </div>
                <div
                  className="p-3 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-center"
                  style={{ borderBottom: "3px solid #c2410c" }}
                >
                  <div className="text-lg sm:text-xl font-extrabold text-[var(--text-primary)]">
                    720
                  </div>
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Max Test Marks
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Three Professional Pillars & Official Standard */}
            <div className="flex flex-col gap-3.5">
              <article
                className="about-pillar-card rounded-4 p-4 flex items-start gap-3.5"
                style={{ borderLeft: "4px solid #1e8e5a" }}
              >
                <div className="about-icon-emerald w-10 h-10 rounded-3 d-inline-flex align-items-center justify-center shrink-0">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
                    <path d="m9 12 2 2 4-4" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[var(--text-primary)] mb-1">
                    Verified Email One-Time Password Security
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-0 leading-relaxed">
                    Account registration and forgot-password recovery both deliver private 6-digit email codes with a strict limit of 3 verification attempts to protect your study data.
                  </p>
                </div>
              </article>

              <article
                className="about-pillar-card rounded-4 p-4 flex items-start gap-3.5"
                style={{ borderLeft: "4px solid #d97706" }}
              >
                <div className="about-icon-amber w-10 h-10 rounded-3 d-inline-flex align-items-center justify-center shrink-0">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <ellipse cx="12" cy="5" rx="9" ry="3" />
                    <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
                    <path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[var(--text-primary)] mb-1">
                    Keep Trust — Your Information Stays Secure &amp; Private
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-0 leading-relaxed">
                    All your syllabus checkboxes, Physics/Chemistry/Biology test marks, and study targets are stored securely and kept strictly private. Sign in from any device to restore your workspace anytime.
                  </p>
                </div>
              </article>

              <article
                className="about-pillar-card rounded-4 p-4 flex items-start gap-3.5"
                style={{ borderLeft: "4px solid #c2410c" }}
              >
                <div className="about-icon-terracotta w-10 h-10 rounded-3 d-inline-flex align-items-center justify-center shrink-0">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <rect width="18" height="18" x="3" y="4" rx="2" />
                    <path d="M16 2v4M8 2v4M3 10h18" />
                    <path d="m9 16 2 2 4-4" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[var(--text-primary)] mb-1">
                    Target Calendar &amp; Morning Reminders
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-0 leading-relaxed">
                    Plan topics by calendar date with real-time decreasing countdown clocks and automated morning greeting emails featuring the National Testing Agency logo.
                  </p>
                </div>
              </article>

              <div className="p-3.5 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-wrap items-center justify-between gap-3 mt-1">
                <div className="text-xs text-[var(--text-secondary)] leading-snug">
                  <strong className="text-[var(--text-primary)] block">
                    Official Syllabus Standard
                  </strong>
                  <span>
                    National Medical Commission Public Notice U-14023/19/NEET (UG Exam)/UGMEB
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="btn about-cta-emerald btn-sm rounded-pill px-4 py-2 text-xs shadow-xs"
                    onClick={() => onNavigate("/register")}
                  >
                    Create Account &rarr;
                  </button>
                  <button
                    type="button"
                    className="btn about-cta-outline btn-sm rounded-pill px-3.5 py-2 text-xs"
                    onClick={() => scrollToSection("syllabus")}
                  >
                    View Syllabus
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Syllabus Overview Section */}
      <section id="syllabus" className="py-10 sm:py-14 bg-[var(--bg-page)] border-b border-[var(--border-subtle)]">
        <div className="tracker-container flex flex-col gap-6">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--color-chemistry-ink)]">
              Complete NEET (UG) 2026 Breakdown
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] mt-1 mb-2">
              50 Units Split Into 610 Individual Topics
            </h2>
            <p className="text-sm text-[var(--text-secondary)] mb-0">
              Aligned with National Medical Commission notice U-14023/19/NEET (UG Exam)/UGMEB. Every single topic can be marked Completed and Revised independently.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                subject: "Physics",
                units: "20 Units",
                topics: "274 Topics",
                desc: "Mechanics, Thermodynamics, Electrodynamics, Optics, Modern Physics, and Experimental Skills.",
                accent: "var(--color-physics)",
                bg: "var(--color-physics-soft)",
              },
              {
                subject: "Chemistry",
                units: "20 Units",
                topics: "219 Topics",
                desc: "Physical Chemistry, Inorganic Coordination & Periodicity, and Organic Hydrocarbons & Biomolecules.",
                accent: "var(--color-chemistry)",
                bg: "var(--color-chemistry-soft)",
              },
              {
                subject: "Biology",
                units: "10 Units",
                topics: "117 Topics",
                desc: "Diversity, Human & Plant Physiology, Cell Biology, Genetics, Biotechnology, and Ecology.",
                accent: "var(--color-biology)",
                bg: "var(--color-biology-soft)",
              },
            ].map((item) => (
              <div
                key={item.subject}
                className="card border rounded-4 shadow-sm p-5 flex flex-col gap-2.5"
                style={{ borderTop: `4px solid ${item.accent}` }}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-extrabold text-[var(--text-primary)] mb-0">
                    {item.subject}
                  </h3>
                  <span
                    className="badge rounded-pill px-2.5 py-1 text-xs font-bold"
                    style={{ backgroundColor: item.bg, color: item.accent }}
                  >
                    {item.units}
                  </span>
                </div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                  {item.topics}
                </div>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-0 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* New Dedicated Section: How Students Use This Tracker */}
      <section id="study-tools" className="py-10 sm:py-14 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)]">
        <div className="tracker-container flex flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <span className="lumiere-featured-meta text-xs font-extrabold uppercase tracking-wider">
                Built Around Daily Practice
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] mt-1 mb-1">
                Everything Included Inside Your Study Workspace
              </h2>
              <p className="text-sm text-[var(--text-secondary)] mb-0">
                Follow a clear 4-part daily workflow from morning email reminder to mock test score analysis.
              </p>
            </div>

            <button
              type="button"
              className="btn landing-nav-cta btn-sm rounded-pill px-4 py-2 text-xs sm:text-sm"
              onClick={() => onNavigate("/register")}
            >
              Get Started Now &rarr;
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                step: "01",
                title: "Register & Verify Email",
                desc: "Create your account with your name, email, phone, and city, verify via 6-digit OTP, and unlock your personalized Dr. workspace.",
              },
              {
                step: "02",
                title: "Follow the Visual Roadmap",
                desc: "Expand all 50 syllabus units, check Completed and Revised topics separately, filter weak areas, or print clean checklists.",
              },
              {
                step: "03",
                title: "Log 720-Mark Test Scores",
                desc: "Use the built-in 180-minute exam countdown clock and save Physics, Chemistry, and Biology mock marks with trend bars.",
              },
              {
                step: "04",
                title: "Schedule Target Email Alerts",
                desc: "Pick tomorrow's study topics on the calendar, watch the live countdown tick down, and receive automated 07:00 AM email reminders.",
              },
            ].map((tool) => (
              <div
                key={tool.step}
                className="card border rounded-4 shadow-sm p-4 flex flex-col gap-2.5"
              >
                <div className="study-tool-step-badge d-inline-flex align-items-center justify-center">
                  {tool.step}
                </div>
                <h3 className="text-base font-extrabold text-[var(--text-primary)] mb-0">
                  {tool.title}
                </h3>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-0 leading-relaxed">
                  {tool.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="py-10 sm:py-14 bg-[var(--bg-page)]">
        <div className="tracker-container">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10 items-start">
            <div className="flex flex-col gap-3">
              <span className="lumiere-featured-meta text-xs font-extrabold uppercase tracking-wider">
                Contact &amp; Support
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] mb-0">
                Questions About Study Tracking or Reminders?
              </h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-0">
                Send a note anytime or open the login portal directly to continue your syllabus roadmap and study target calendar.
              </p>

              <div className="flex flex-col gap-2.5 pt-2 text-xs sm:text-sm text-[var(--text-secondary)]">
                <div className="p-3 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                  <strong className="text-[var(--text-primary)] block">Official Syllabus Portals</strong>
                  <span>National Testing Agency (neet.nta.nic.in) &amp; National Medical Commission (nmc.org.in)</span>
                </div>
                <div className="p-3 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                  <strong className="text-[var(--text-primary)] block">Existing Students</strong>
                  <button
                    type="button"
                    className="btn btn-link btn-sm p-0 text-xs sm:text-sm auth-portal-link"
                    onClick={() => onNavigate("/login")}
                  >
                    Open Dedicated Sign In Page &rarr;
                  </button>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleContactSubmit}
              className="card border rounded-4 shadow-sm p-4 sm:p-5 flex flex-col gap-3"
              noValidate
            >
              <h3 className="text-base font-extrabold text-[var(--text-primary)] mb-0">
                Send a Quick Note
              </h3>
              <div>
                <label htmlFor="contact-name" className="form-label text-xs font-bold mb-1">
                  Your Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  className="form-control form-control-sm"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Enter your name"
                  required
                />
              </div>
              <div>
                <label htmlFor="contact-email" className="form-label text-xs font-bold mb-1">
                  Email Address
                </label>
                <input
                  id="contact-email"
                  type="email"
                  className="form-control form-control-sm"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                />
                <div className="form-text text-[11px] text-[var(--text-muted)] mt-1">
                  Please double-check your email spelling so your confirmation arrives cleanly (also check Spam/Promotions if needed).
                </div>
              </div>
              <div>
                <label htmlFor="contact-msg" className="form-label text-xs font-bold mb-1">
                  Message
                </label>
                <textarea
                  id="contact-msg"
                  rows={3}
                  className="form-control form-control-sm"
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="Share feedback or ask a question..."
                  required
                />
              </div>
              <button
                type="submit"
                className="btn contact-submit-green btn-sm rounded-3 font-bold py-2"
                disabled={contactSending}
              >
                {contactSending ? "Sending Feedback..." : "Send Message"}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Celebration Spark Popup Modal After Feedback Submission */}
      {feedbackCelebration && (
        <div
          className="feedback-celebration-overlay d-flex align-items-center justify-content-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="feedback-celebration-title"
          onClick={() => setFeedbackCelebration(null)}
        >
          <div className="feedback-spark-layer" aria-hidden="true">
            {CELEBRATION_SPARKS.map((spark) => (
              <span
                key={spark.id}
                className="feedback-spark-piece"
                style={{
                  "--sx": spark.sx,
                  "--sy": spark.sy,
                  "--srot": spark.srot,
                  "--sdelay": spark.sdelay,
                  "--ssize": spark.ssize,
                  "--sradius": spark.sradius,
                  "--scolor": spark.scolor,
                }}
              />
            ))}
          </div>

          <div
            className="feedback-celebration-card rounded-4 p-5 sm:p-6 text-center flex flex-col items-center gap-3"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="feedback-celebration-badge-ring d-inline-flex align-items-center justify-center">
              <svg
                width="32"
                height="32"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </div>

            <span className="badge rounded-pill bg-success-subtle text-success-emphasis border border-success-subtle px-3 py-1 text-xs font-bold">
              Feedback Received
            </span>

            <h3
              id="feedback-celebration-title"
              className="text-xl sm:text-2xl font-extrabold text-[var(--text-primary)] mb-0"
            >
              Thank You for Your Feedback, {feedbackCelebration.name}!
            </h3>

            <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed mb-0">
              Please check your email (
              <strong className="text-[var(--text-primary)]">
                {feedbackCelebration.email}
              </strong>
              ) for your confirmation message. We appreciate your message and will review your feedback within{" "}
              <strong className="text-[var(--text-primary)]">24 hours</strong>.
            </p>

            <div className="w-full p-3 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs text-[var(--text-secondary)] italic">
              &ldquo;{feedbackCelebration.message}&rdquo;
            </div>

            <button
              type="button"
              className="btn contact-submit-green rounded-pill px-5 py-2 text-sm font-bold shadow-xs mt-1"
              onClick={() => setFeedbackCelebration(null)}
            >
              Continue Exploring NEET 2026
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
