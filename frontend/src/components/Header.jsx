import { useState } from "react";
import { formatDoctorName } from "../utils/progress";

function LogoSlot({ src, alt, shortLabel, fullLabel, className }) {
  const [hasFailed, setHasFailed] = useState(false);

  return (
    <div className={`flex items-center justify-center ${className}`}>
      {src && !hasFailed ? (
        <img
          src={src}
          alt={alt}
          className="header-logo-img"
          decoding="async"
          onError={() => setHasFailed(true)}
          onLoad={(event) => {
            if (event.currentTarget.naturalWidth === 0) {
              setHasFailed(true);
            }
          }}
        />
      ) : (
        <div className="logo-fallback-badge shadow-sm" role="img" aria-label={alt}>
          <span className="logo-fallback-code">{shortLabel}</span>
          <span className="logo-fallback-name">{fullLabel}</span>
        </div>
      )}
    </div>
  );
}

export default function Header({
  theme,
  onToggleTheme,
  currentUser = null,
  onLogout,
  onJumpToAuth,
}) {
  const isDark = theme === "dark";
  const [titleLogoFailed, setTitleLogoFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const badgeLabel = currentUser
    ? formatDoctorName(currentUser)
    : "NEET (UG) 2026 Personal Study Portal";

  return (
    <header className="site-header relative overflow-hidden">
      <img
        src={
          isDark
            ? "assets/section-banner-bg.jpg"
            : "assets/section-banner-light-bg.jpg"
        }
        alt=""
        aria-hidden="true"
        className="section-bg-image"
        decoding="async"
        fetchPriority="high"
      />
      <div className="section-bg-overlay" aria-hidden="true" />
      <div className="tricolor-accent-ribbon relative z-10" aria-hidden="true" />
      <div className="tracker-container relative z-10 py-3 pb-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="header-guide-badge badge rounded-pill border border-primary-subtle bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex-1 min-w-0 sm:flex-initial px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold whitespace-normal sm:whitespace-nowrap text-left leading-snug">
            National Testing Agency Official Syllabus Guide
          </span>

          <div className="flex items-center gap-2 shrink-0">
            {currentUser ? (
              <button
                type="button"
                className="btn btn-outline-danger btn-sm rounded-pill px-3 py-1.5 text-xs font-bold"
                onClick={onLogout}
              >
                Sign Out
              </button>
            ) : (
              onJumpToAuth && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm rounded-pill px-3 py-1.5 text-xs font-bold shadow-xs"
                  onClick={onJumpToAuth}
                >
                  Login / Register
                </button>
              )
            )}

            <button
              type="button"
              className="header-theme-toggle btn btn-outline-secondary d-inline-flex align-items-center justify-center shrink-0"
              onClick={onToggleTheme}
              aria-pressed={isDark}
              aria-label={isDark ? "Switch to light white theme" : "Switch to dark theme"}
              title={isDark ? "Switch to white theme" : "Switch to dark theme"}
            >
              {isDark ? (
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2" />
                  <path d="M12 20v2" />
                  <path d="m4.93 4.93 1.41 1.41" />
                  <path d="m17.66 17.66 1.41 1.41" />
                  <path d="M2 12h2" />
                  <path d="M20 12h2" />
                  <path d="m6.34 17.66-1.41 1.41" />
                  <path d="m19.07 4.93-1.41 1.41" />
                </svg>
              ) : (
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                </svg>
              )}
            </button>
          </div>
        </div>

        <div className="header-brand-grid">
          <LogoSlot
            src="assets/nta-logo.png"
            alt="National Testing Agency logo"
            shortLabel="NTA"
            fullLabel="National Testing Agency"
            className="header-logo-left"
          />

          <div className="header-title-center text-center flex flex-col items-center gap-2">
            <p className="text-xs sm:text-sm font-semibold tracking-wide text-[var(--text-secondary)] mb-0">
              National Eligibility cum Entrance Test (Undergraduate)
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {!titleLogoFailed && (
                <img
                  src="assets/favicon.png"
                  alt=""
                  aria-hidden="true"
                  className="header-title-logo shadow-xs"
                  onError={() => setTitleLogoFailed(true)}
                />
              )}
              <h1 className="site-title mb-0">
                National Testing Agency &middot; NEET (UG) 2026 Syllabus Roadmap &amp; Progress Tracker
              </h1>
            </div>

            <div className="student-profile-wrap relative inline-flex items-center justify-center max-w-full mt-1">
              <div
                className="student-shine-badge relative overflow-hidden inline-flex flex-wrap items-center justify-center gap-2 rounded-2xl sm:rounded-full py-1.5 pl-1.5 pr-3 sm:pr-4 max-w-full text-xs sm:text-sm font-extrabold text-white"
                title={
                  currentUser && currentUser.location
                    ? `${formatDoctorName(currentUser)} — ${currentUser.location}`
                    : undefined
                }
              >
                {!avatarFailed ? (
                  <img
                    src="assets/student-avatar.png"
                    alt={`Doctor avatar for ${currentUser ? formatDoctorName(currentUser) : "future doctor"}`}
                    className="student-avatar-img rounded-full object-cover shrink-0"
                    decoding="async"
                    onError={() => setAvatarFailed(true)}
                  />
                ) : (
                  <span className="w-8 h-8 rounded-full bg-white/25 flex items-center justify-center shrink-0">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                  </span>
                )}

                <span className="relative z-10 inline-flex items-center gap-1.5 min-w-0 max-w-full break-words text-center tracking-wide drop-shadow-xs">
                  <span>{badgeLabel}</span>
                </span>
              </div>
            </div>
          </div>

          <LogoSlot
            src={null}
            alt="National Eligibility cum Entrance Test logo"
            shortLabel="NEET"
            fullLabel="Undergraduate 2026"
            className="header-logo-right"
          />
        </div>
      </div>
    </header>
  );
}
