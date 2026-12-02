import { useEffect, useMemo, useRef, useState } from "react";

function buildBaseSlides(studentName) {
  const displayName = studentName || "Doctor Aspirant";
  return [
    {
      id: "doctor-vision",
      type: "image",
      src: "assets/carousel-doctor.jpg",
      alt: "Confident young Indian female doctor in white coat with stethoscope in a modern sunlit hospital",
      badge: "Doctor Vision",
      badgeColor: "#1f5fbf",
      title: "Your White Coat Journey — NEET (UG) 2026",
      subtitle: `Every single topic you finish today brings your dream of becoming a doctor closer, ${displayName}.`,
      objectPosition: "50% 22%",
    },
    {
      id: "operation-excellence",
      type: "image",
      src: "assets/carousel-operation.jpg",
      alt: "Focused surgical team in a bright modern hospital operation theatre under surgical lights",
      badge: "Medical Excellence",
      badgeColor: "#1e8e5a",
      title: "Precision, Calm Focus, and Dedication",
      subtitle:
        "Strong mastery across Physics, Chemistry, and Biology prepares you for medical school and clinical excellence.",
      objectPosition: "50% 35%",
    },
    {
      id: "neet-blueprint",
      type: "blueprint",
      src: "assets/section-banner-bg.jpg",
      alt: "Medical wave and DNA background behind NEET (UG) 2026 syllabus target summary",
      badge: "NEET (UG) 2026 Target",
      badgeColor: "#c2410c",
      title: "Complete Syllabus Roadmap and Practice Test Tracker",
      subtitle:
        "Follow every unit one topic at a time, set your study alarm clock, and track your Physics, Chemistry, and Biology scores.",
    },
    {
      id: "study-desk-focus",
      type: "image",
      src: "assets/carousel-study-desk.jpg",
      alt: "Sunlit wooden study desk with open anatomy and biology books alongside a silver stethoscope",
      badge: "Daily Focus",
      badgeColor: "#1f5fbf",
      title: "One Chapter Every Single Day",
      subtitle:
        "Every page you read today builds the medical knowledge that will help real patients tomorrow.",
      objectPosition: "50% 50%",
    },
    {
      id: "hospital-corridor-dream",
      type: "image",
      src: "assets/carousel-hospital-hall.jpg",
      alt: "Two smiling young Indian doctors in crisp white coats walking together down a bright hospital hallway",
      badge: "Future Doctor",
      badgeColor: "#15803d",
      title: "Keep Walking Toward Your Dream",
      subtitle: `One day you will walk down hospital corridors wearing your own white medical coat, ${displayName}.`,
      objectPosition: "50% 24%",
    },
    {
      id: "medical-library-effort",
      type: "image",
      src: "assets/carousel-medical-library.jpg",
      alt: "Quiet sunlit medical college library desk with warm desk lamp, stacked reference books, and highlighters",
      badge: "Steady Effort",
      badgeColor: "#1e40af",
      title: "Small Steps Create Big Results",
      subtitle:
        "Even one focused hour of study when you feel tired puts you ahead of yesterday.",
      objectPosition: "50% 50%",
    },
    {
      id: "microscope-biology-love",
      type: "image",
      src: "assets/carousel-microscope-lab.jpg",
      alt: "Sunlit modern biology and pathology laboratory with a binocular optical microscope and stained glass slides",
      badge: "Biology Love",
      badgeColor: "#047857",
      title: "Curiosity Makes Science Simple",
      subtitle:
        "Enjoy discovering how the human body works, and difficult Biology chapters become simple stories.",
      objectPosition: "50% 45%",
    },
    {
      id: "heartbeat-calm-mind",
      type: "image",
      src: "assets/carousel-heartbeat-monitor.jpg",
      alt: "Calm softly lit clinical room with a clean heartbeat monitor waveform and stethoscope on the table",
      badge: "Calm Mind",
      badgeColor: "#0f766e",
      title: "Stay Calm During Every Practice Test",
      subtitle:
        "Mistakes in practice tests are helpful guides. Review them patiently and grow stronger every week.",
      objectPosition: "50% 55%",
    },
    {
      id: "medical-campus-vision",
      type: "image",
      src: "assets/carousel-medical-campus.jpg",
      alt: "Five happy Indian medical college students wearing white coats and stethoscopes on a sunny green campus lawn",
      badge: "Medical Campus",
      badgeColor: "#c2410c",
      title: "Picture Yourself at Medical College",
      subtitle:
        "Hold that bright dream in your mind whenever a Physics numerical feels tough, and keep trying.",
      objectPosition: "50% 26%",
    },
    {
      id: "fresh-morning-study",
      type: "image",
      src: "assets/carousel-morning-study.jpg",
      alt: "Morning sunlight falling over a clean white study desk with an open notebook, fountain pen, teacup, and plant",
      badge: "Fresh Morning",
      badgeColor: "#1e8e5a",
      title: "Start Every Morning With Hope",
      subtitle:
        "You do not need to finish the whole syllabus in one day. Just finish today's planned topics cleanly.",
      objectPosition: "50% 52%",
    },
    {
      id: "chemistry-practice",
      type: "image",
      src: "assets/carousel-chemistry-lab.svg",
      alt: "Medical chemistry laboratory glassware with bright emerald and blue solutions and molecular rings",
      badge: "Chemistry Focus",
      badgeColor: "#0d9488",
      title: "Regular Revision Builds Confidence",
      subtitle:
        "Practice Chemistry formulas and reactions calmly step by step until solving questions feels natural.",
      objectPosition: "50% 50%",
    },
    {
      id: "kindness-and-care",
      type: "image",
      src: "assets/carousel-care-pulse.svg",
      alt: "Medical stethoscope and glowing green heartbeat line representing compassionate healthcare",
      badge: "Why You Study",
      badgeColor: "#1d4ed8",
      title: "Kindness and Hard Work Together",
      subtitle:
        "Your honest effort today will bring health, relief, and smiles to many families in the future.",
      objectPosition: "50% 50%",
    },
    {
      id: "quiet-evening-dedication",
      type: "image",
      src: "assets/carousel-night-dedication.svg",
      alt: "Warm evening study lamp illuminating a stack of textbooks and an open notebook under a starry window",
      badge: "Quiet Dedication",
      badgeColor: "#4338ca",
      title: "Hard Work Never Goes Wasted",
      subtitle: `Every peaceful evening revision session stays ready in your memory inside the examination hall, ${displayName}.`,
      objectPosition: "50% 50%",
    },
  ];
}

export default function HeroCarousel({ overall, studentName = "Aspirant" }) {
  const baseSlides = useMemo(() => buildBaseSlides(studentName), [studentName]);
  const trackSlides = useMemo(
    () => [...baseSlides, { ...baseSlides[0], id: "doctor-vision-loop-clone" }],
    [baseSlides],
  );
  const baseLength = baseSlides.length;

  const [trackIndex, setTrackIndex] = useState(0);
  const [transitionEnabled, setTransitionEnabled] = useState(true);
  const timerRef = useRef(null);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      return undefined;
    }

    timerRef.current = window.setInterval(() => {
      setTransitionEnabled(true);
      setTrackIndex((prev) => (prev >= baseLength ? baseLength : prev + 1));
    }, 4500);

    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
      }
    };
  }, [baseLength]);

  function handleTransitionEnd() {
    if (trackIndex === baseLength) {
      setTransitionEnabled(false);
      setTrackIndex(0);
    }
  }

  function restartAutoSlide() {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
    }
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!prefersReducedMotion) {
      timerRef.current = window.setInterval(() => {
        setTransitionEnabled(true);
        setTrackIndex((prev) => (prev >= baseLength ? baseLength : prev + 1));
      }, 4500);
    }
  }

  function handleNext() {
    setTransitionEnabled(true);
    setTrackIndex((prev) => (prev >= baseLength ? baseLength : prev + 1));
    restartAutoSlide();
  }

  function handlePrev() {
    setTransitionEnabled(true);
    if (trackIndex === 0) {
      setTrackIndex(baseLength - 1);
    } else {
      setTrackIndex((prev) => prev - 1);
    }
    restartAutoSlide();
  }

  return (
    <section
      className="hero-carousel-section py-3 sm:py-4 d-print-none"
      aria-roledescription="carousel"
      aria-label="Medical and NEET inspiration gallery"
    >
      <div className="tracker-container">
        <div className="carousel-frame relative overflow-hidden rounded-4 border border-[var(--border-subtle)] shadow-sm">
          <div
            className="carousel-track flex h-[285px] sm:h-[290px] lg:h-[310px] w-full"
            style={{
              transform: `translate3d(-${trackIndex * 100}%, 0, 0)`,
              transition: transitionEnabled
                ? "transform 650ms cubic-bezier(0.25, 0.8, 0.25, 1)"
                : "none",
            }}
            onTransitionEnd={handleTransitionEnd}
          >
            {trackSlides.map((slide, index) => {
              const isVisible = index === trackIndex;
              return (
                <div
                  key={slide.id}
                  className="relative w-full h-full shrink-0 overflow-hidden"
                  aria-hidden={!isVisible}
                >
                  {slide.type === "image" ? (
                    <>
                      <img
                        src={slide.src}
                        alt={slide.alt}
                        className="w-full h-full object-cover"
                        style={{ objectPosition: slide.objectPosition }}
                        loading={index === 0 ? "eager" : "lazy"}
                        decoding="async"
                        fetchPriority={index === 0 ? "high" : "low"}
                      />
                      <div className="carousel-caption-overlay absolute inset-0 flex flex-col justify-end py-4 sm:py-6 px-10 sm:px-16">
                        <div className="max-w-2xl">
                          <span
                            className="badge rounded-pill px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-bold text-white mb-1.5 sm:mb-2 shadow-xs"
                            style={{ backgroundColor: slide.badgeColor }}
                          >
                            {slide.badge}
                          </span>
                          <h2 className="text-base sm:text-2xl font-extrabold text-white mb-1 drop-shadow-sm leading-snug">
                            {slide.title}
                          </h2>
                          <p className="text-xs sm:text-sm text-slate-100 mb-0 leading-snug">
                            {slide.subtitle}
                          </p>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="relative w-full h-full flex flex-col justify-center py-4 sm:py-6 px-10 sm:px-16">
                      <img
                        src={slide.src}
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 w-full h-full object-cover scale-105"
                        style={{ objectPosition: "50% 25%" }}
                        loading="lazy"
                        decoding="async"
                      />
                      <div className="carousel-blueprint-backdrop absolute inset-0" />
                      <div className="relative z-10 max-w-3xl flex flex-col gap-1.5 sm:gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <img
                            src="assets/favicon.png"
                            alt=""
                            aria-hidden="true"
                            className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-white p-0.5 border border-white/60 shadow-xs"
                          />
                          <span
                            className="badge rounded-pill px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-bold text-white"
                            style={{ backgroundColor: slide.badgeColor }}
                          >
                            {slide.badge}
                          </span>
                        </div>
                        <h2 className="text-[15px] sm:text-2xl font-extrabold text-white mb-0 drop-shadow-sm leading-snug">
                          {slide.title}
                        </h2>
                        <p className="text-[11px] sm:text-sm text-slate-100 mb-0.5 sm:mb-1 max-w-2xl leading-snug">
                          {slide.subtitle}
                        </p>
                        <div className="flex flex-wrap gap-1.5 sm:gap-2">
                          <span className="badge rounded-pill px-2 sm:px-3 py-1 sm:py-1.5 text-[10.5px] sm:text-xs font-bold bg-white text-[#1e40af] shadow-xs whitespace-normal text-left">
                            {overall.totalUnits} Syllabus Units
                          </span>
                          <span className="badge rounded-pill px-2 sm:px-3 py-1 sm:py-1.5 text-[10.5px] sm:text-xs font-bold bg-white text-[#047857] shadow-xs whitespace-normal text-left">
                            {overall.totalTopics} Individual Topics
                          </span>
                          <span className="badge rounded-pill px-2 sm:px-3 py-1 sm:py-1.5 text-[10.5px] sm:text-xs font-bold bg-white text-[#c2410c] shadow-xs whitespace-normal text-left">
                            720 Maximum Examination Marks
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <button
            type="button"
            className="carousel-nav-btn carousel-nav-prev"
            onClick={handlePrev}
            aria-label="Previous inspiration image"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>

          <button
            type="button"
            className="carousel-nav-btn carousel-nav-next"
            onClick={handleNext}
            aria-label="Next inspiration image"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </div>
      </div>
    </section>
  );
}
