import { useState } from "react";
import { formatDoctorName } from "../utils/progress";

export default function Footer({
  theme = "light",
  currentUser = null,
  onNavigate = null,
}) {
  const [logoFailed, setLogoFailed] = useState(false);
  const [ntaFailed, setNtaFailed] = useState(false);
  const isDark = theme === "dark";

  return (
    <footer className="site-footer relative overflow-hidden border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] mt-auto">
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
      />
      <div className="section-bg-overlay" aria-hidden="true" />
      <div className="tricolor-accent-ribbon relative z-10" aria-hidden="true" />

      <div className="tracker-container relative z-10 py-6 pb-16 sm:pb-14 lg:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1.5fr_1fr] gap-5 pb-5 border-b border-[var(--border-subtle)]">
          {/* Brand and student summary using official NTA & emblem logos */}
          <div className="footer-info-block flex flex-col gap-2.5">
            <div className="flex items-center gap-2.5">
              {!ntaFailed && (
                <img
                  src="assets/nta-logo.png"
                  alt="National Testing Agency logo"
                  className="w-11 h-11 rounded-3 bg-white p-1 border border-[var(--border-subtle)] object-contain shrink-0 shadow-xs"
                  decoding="async"
                  onError={() => setNtaFailed(true)}
                />
              )}
              {!logoFailed && (
                <img
                  src="assets/favicon.png"
                  alt=""
                  aria-hidden="true"
                  className="w-8 h-8 rounded-full bg-white p-0.5 border border-[var(--border-subtle)] shrink-0"
                  decoding="async"
                  onError={() => setLogoFailed(true)}
                />
              )}
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold mb-0 text-[var(--text-primary)]">
                  NEET (UG) 2026 Study Tracker
                </h2>
                <p className="text-xs font-semibold text-[var(--text-secondary)] mb-0 truncate">
                  {currentUser
                    ? `${formatDoctorName(currentUser)}${
                        currentUser.location ? ` · ${currentUser.location}` : ""
                      }`
                    : "Official Syllabus Study Portal"}
                </p>
              </div>
            </div>

            <p className="footer-storage-note d-inline-flex align-items-center gap-2 text-xs sm:text-sm font-semibold text-[var(--color-success)] mb-0">
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
                <path d="m9 12 2 2 4-4" />
              </svg>
              <span>
                {currentUser
                  ? "Keep trust — your progress and information are securely stored and kept private."
                  : "Register or sign in to keep your progress securely stored and receive OTP email alerts."}
              </span>
            </p>
          </div>

          {/* Official notice */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              Official Syllabus Source Notice
            </span>
            <p className="footer-source-text text-xs sm:text-[13px] leading-relaxed text-[var(--text-secondary)] mb-0">
              Syllabus source: NMC (UGMEB) Public Notice No. U-14023/19/NEET (UG Exam)/UGMEB dated 22-12-2025, published by NTA on 08-01-2026. This is an unofficial personal study tracker and is not affiliated with NTA or NMC. For official information visit{" "}
              <a
                href="https://neet.nta.nic.in"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[var(--color-primary)]"
              >
                https://neet.nta.nic.in
              </a>{" "}
              and{" "}
              <a
                href="https://www.nmc.org.in"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[var(--color-primary)]"
              >
                https://www.nmc.org.in
              </a>
              .
            </p>
          </div>

          {/* Official portals */}
          <div className="footer-links-col flex flex-col gap-2 d-print-none">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              Official Websites
            </span>
            <div className="flex flex-col gap-1.5">
              <a
                href="https://neet.nta.nic.in"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline-primary btn-sm rounded-3 text-left d-inline-flex align-items-center justify-between gap-2 font-semibold text-xs"
              >
                <span>NEET Official Portal</span>
                <span aria-hidden="true">&rarr;</span>
              </a>
              <a
                href="https://nta.ac.in"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline-secondary btn-sm rounded-3 text-left d-inline-flex align-items-center justify-between gap-2 font-semibold text-xs"
              >
                <span>National Testing Agency</span>
                <span aria-hidden="true">&rarr;</span>
              </a>
              <a
                href="https://www.nmc.org.in"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline-secondary btn-sm rounded-3 text-left d-inline-flex align-items-center justify-between gap-2 font-semibold text-xs"
              >
                <span>National Medical Commission</span>
                <span aria-hidden="true">&rarr;</span>
              </a>
            </div>
          </div>
        </div>

        {/* Bottom credit bar */}
        <div className="pt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-xs font-medium text-[var(--text-muted)] mb-0">
              NEET (UG) 2026 Personal Study Roadmap &middot; Physics, Chemistry, and Biology
            </p>
            {typeof onNavigate === "function" && (
              <button
                type="button"
                className="btn btn-link btn-sm p-0 text-xs font-bold text-decoration-none text-[var(--text-muted)]"
                onClick={() => onNavigate("/admin")}
              >
                Admin Panel
              </button>
            )}
          </div>

          <a
            href="https://www.artifexweb.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="footer-credit-pill ml-auto sm:ml-0 d-inline-flex align-items-center gap-2 px-3.5 py-1.5 rounded-pill border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] text-[var(--color-primary)] text-xs font-bold text-decoration-none shadow-xs"
          >
            <span>Made by artifexweb.in</span>
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
              <polyline points="15 3 21 3 21 9" />
              <line x1="10" x2="21" y1="14" y2="3" />
            </svg>
          </a>
        </div>
      </div>
    </footer>
  );
}
