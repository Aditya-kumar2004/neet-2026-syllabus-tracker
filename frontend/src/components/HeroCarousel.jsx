import { useEffect, useRef, useState } from "react";

const BASE_SLIDES = [
  {
    id: "doctor-vision",
    type: "image",
    src: "assets/carousel-doctor.jpg",
    alt: "Confident young Indian female doctor in white coat with stethoscope in a modern sunlit hospital",
    badge: "Doctor Vision",
    badgeColor: "#1f5fbf",
    title: "Your White Coat Journey — NEET (UG) 2026",
    subtitle:
      "Every single topic you finish today brings your dream of becoming a doctor closer, Tanisha Chandel.",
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
];

// Clone the first slide at the end so the track always glides continuously from right to left.
const TRACK_SLIDES = [
  ...BASE_SLIDES,
  { ...BASE_SLIDES[0], id: "doctor-vision-loop-clone" },
];

export default function HeroCarousel({ overall }) {
  const [trackIndex, setTrackIndex] = useState(0);
  const [transitionEnabled, setTransitionEnabled] = useState(true);
  const timerRef = useRef(null);

  const activeDotIndex = trackIndex % BASE_SLIDES.length;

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
      setTrackIndex((prev) =>
        prev >= BASE_SLIDES.length ? BASE_SLIDES.length : prev + 1,
      );
    }, 4500);

    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
      }
    };
  }, []);

  function handleTransitionEnd() {
    if (trackIndex === BASE_SLIDES.length) {
      // Snap invisibly back to real slide 0 after gliding smoothly into the cloned first slide.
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
        setTrackIndex((prev) =>
          prev >= BASE_SLIDES.length ? BASE_SLIDES.length : prev + 1,
        );
      }, 4500);
    }
  }

  function handleNext() {
    setTransitionEnabled(true);
    setTrackIndex((prev) =>
      prev >= BASE_SLIDES.length ? BASE_SLIDES.length : prev + 1,
    );
    restartAutoSlide();
  }

  function handlePrev() {
    setTransitionEnabled(true);
    if (trackIndex === 0) {
      setTrackIndex(BASE_SLIDES.length - 1);
    } else {
      setTrackIndex((prev) => prev - 1);
    }
    restartAutoSlide();
  }

  function handleSelectDot(index) {
    setTransitionEnabled(true);
    setTrackIndex(index);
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
            className="carousel-track flex h-[220px] sm:h-[270px] lg:h-[310px] w-full"
            style={{
              transform: `translate3d(-${trackIndex * 100}%, 0, 0)`,
              transition: transitionEnabled
                ? "transform 650ms cubic-bezier(0.25, 0.8, 0.25, 1)"
                : "none",
            }}
            onTransitionEnd={handleTransitionEnd}
          >
            {TRACK_SLIDES.map((slide, index) => {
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
                      />
                      <div className="carousel-caption-overlay absolute inset-0 flex flex-col justify-end py-4 sm:py-6 px-12 sm:px-16">
                        <div className="max-w-2xl">
                          <span
                            className="badge rounded-pill px-3 py-1 text-xs font-bold text-white mb-2 shadow-xs"
                            style={{ backgroundColor: slide.badgeColor }}
                          >
                            {slide.badge}
                          </span>
                          <h2 className="text-lg sm:text-2xl font-extrabold text-white mb-1 drop-shadow-sm">
                            {slide.title}
                          </h2>
                          <p className="text-xs sm:text-sm text-slate-100 mb-0 leading-snug">
                            {slide.subtitle}
                          </p>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="relative w-full h-full flex flex-col justify-center py-4 sm:py-6 px-12 sm:px-16">
                      <img
                        src={slide.src}
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 w-full h-full object-cover scale-105"
                        style={{ objectPosition: "50% 25%" }}
                      />
                      <div className="carousel-blueprint-backdrop absolute inset-0" />
                      <div className="relative z-10 max-w-3xl flex flex-col gap-2">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <img
                            src="assets/favicon.png"
                            alt=""
                            aria-hidden="true"
                            className="w-8 h-8 rounded-full bg-white p-0.5 border border-white/60 shadow-xs"
                          />
                          <span
                            className="badge rounded-pill px-3 py-1 text-xs font-bold text-white"
                            style={{ backgroundColor: slide.badgeColor }}
                          >
                            {slide.badge}
                          </span>
                        </div>
                        <h2 className="text-lg sm:text-2xl font-extrabold text-white mb-0 drop-shadow-sm">
                          {slide.title}
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-100 mb-1 max-w-2xl">
                          {slide.subtitle}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <span className="badge rounded-pill px-3 py-1.5 text-xs font-bold bg-white text-[#1e40af] shadow-xs">
                            {overall.totalUnits} Syllabus Units
                          </span>
                          <span className="badge rounded-pill px-3 py-1.5 text-xs font-bold bg-white text-[#047857] shadow-xs">
                            {overall.totalTopics} Individual Topics
                          </span>
                          <span className="badge rounded-pill px-3 py-1.5 text-xs font-bold bg-white text-[#c2410c] shadow-xs">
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

          <div className="carousel-controls-bar absolute bottom-3 right-3 z-20 flex items-center gap-1.5 px-2.5 py-1.5 rounded-pill">
            {BASE_SLIDES.map((slide, index) => (
              <button
                key={slide.id}
                type="button"
                className={`carousel-dot ${index === activeDotIndex ? "is-active" : ""}`}
                onClick={() => handleSelectDot(index)}
                aria-label={`Show slide ${index + 1}: ${slide.badge}`}
                aria-current={index === activeDotIndex ? "true" : undefined}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
