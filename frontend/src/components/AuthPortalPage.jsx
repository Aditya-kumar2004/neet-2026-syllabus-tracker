import { useEffect, useState } from "react";
import { authApi } from "../utils/apiClient";
import { formatDoctorName } from "../utils/progress";
import {
  validateEmailValue,
  validateLoginForm,
  validatePasswordValue,
  validateRegisterForm,
} from "../utils/clientValidation";

const AUTH_SHOWCASE_SLIDES = [
  {
    id: "auth-slide-1",
    src: "assets/auth-motivation-1.jpg",
    tag: "White Coat Dream",
    quote:
      "Every single topic you understand deeply today brings your dream of becoming a doctor closer.",
    author: "Future Doctor Mindset",
    objectPosition: "50% 18%",
  },
  {
    id: "auth-slide-2",
    src: "assets/carousel-doctor.jpg",
    tag: "Medical Dedication",
    quote:
      "Wherever the art of Medicine is loved, there is also a love of Humanity.",
    author: "Hippocrates",
    objectPosition: "50% 20%",
  },
  {
    id: "auth-slide-3",
    src: "assets/carousel-medical-campus.jpg",
    tag: "NEET (UG) 2026 Goal",
    quote:
      "Calm daily study beats last-minute rushing. Finish today's study target one step at a time.",
    author: "Consistent Study Plan",
    objectPosition: "50% 24%",
  },
  {
    id: "auth-slide-4",
    src: "assets/carousel-hospital-hall.jpg",
    tag: "Healing Purpose",
    quote:
      "The discipline you build during NEET preparation prepares you to care for real patients with pride.",
    author: "Clinical Excellence",
    objectPosition: "50% 20%",
  },
];

const AUTH_LOOP_SLIDES = [
  ...AUTH_SHOWCASE_SLIDES,
  { ...AUTH_SHOWCASE_SLIDES[0], id: "auth-slide-loop-clone" },
];

export default function AuthPortalPage({
  mode = "login",
  theme = "light",
  onToggleTheme,
  onNavigate,
  onAuthSuccess,
  onNotify,
  prefillEmail = "",
  prefillNotice = "",
  prefillStep = "form",
  prefillOtpMessage = "",
  prefillBlockedMessage = "",
}) {
  const isDark = theme === "dark";
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [carouselTransition, setCarouselTransition] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  // Login form state
  const [loginValues, setLoginValues] = useState({
    email: prefillEmail || "",
    password: "",
  });
  const [loginErrors, setLoginErrors] = useState({});
  const [blockedNotice, setBlockedNotice] = useState(
    prefillBlockedMessage || "",
  );
  const [loginLoading, setLoginLoading] = useState(false);

  // Register form & OTP verification state
  const [registerStep, setRegisterStep] = useState(prefillStep || "form");
  const [registerValues, setRegisterValues] = useState({
    firstName: "",
    lastName: "",
    email: prefillEmail || "",
    phone: "",
    location: "",
    password: "",
    confirmPassword: "",
  });
  const [registerErrors, setRegisterErrors] = useState({});
  const [registerNotice, setRegisterNotice] = useState(prefillNotice || "");
  const [registerOtp, setRegisterOtp] = useState("");
  const [registerAttemptsLeft, setRegisterAttemptsLeft] = useState(3);
  const [registerOtpMessage, setRegisterOtpMessage] = useState(
    prefillOtpMessage || "",
  );
  const [registerLoading, setRegisterLoading] = useState(false);

  // Forgot password state ("request" -> "verify" -> "reset" -> "success")
  const [forgotStep, setForgotStep] = useState("request");
  const [forgotEmail, setForgotEmail] = useState(prefillEmail || "");
  const [forgotOtp, setForgotOtp] = useState("");
  const [forgotAttemptsLeft, setForgotAttemptsLeft] = useState(3);
  const [forgotResetToken, setForgotResetToken] = useState("");
  const [forgotNewPassword, setForgotNewPassword] = useState("");
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState("");
  const [forgotError, setForgotError] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotRedirectSeconds, setForgotRedirectSeconds] = useState(4);

  useEffect(() => {
    if (mode !== "forgot" || forgotStep !== "success") {
      return undefined;
    }

    const cleanEmail = forgotEmail.trim().toLowerCase();
    const intervalId = window.setInterval(() => {
      setForgotRedirectSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    const redirectTimer = window.setTimeout(() => {
      setForgotStep("request");
      onNavigate("/login", { email: cleanEmail });
    }, 4000);

    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(redirectTimer);
    };
  }, [mode, forgotStep, forgotEmail, onNavigate]);

  // Automatic right-to-left sliding inspiration carousel inside left 50% panel
  useEffect(() => {
    const timer = window.setInterval(() => {
      setCarouselTransition(true);
      setCarouselIndex((prev) =>
        prev >= AUTH_SHOWCASE_SLIDES.length
          ? AUTH_SHOWCASE_SLIDES.length
          : prev + 1,
      );
    }, 4200);
    return () => window.clearInterval(timer);
  }, []);

  function handleCarouselTransitionEnd() {
    if (carouselIndex === AUTH_SHOWCASE_SLIDES.length) {
      setCarouselTransition(false);
      setCarouselIndex(0);
    }
  }

  const activeSlide =
    AUTH_SHOWCASE_SLIDES[carouselIndex % AUTH_SHOWCASE_SLIDES.length];

  async function handleLoginSubmit(event) {
    event.preventDefault();
    const errs = validateLoginForm(loginValues);
    setLoginErrors(errs);
    if (Object.keys(errs).length > 0) {
      return;
    }

    setBlockedNotice("");
    setLoginLoading(true);
    try {
      const res = await authApi.login({
        email: loginValues.email.trim().toLowerCase(),
        password: loginValues.password,
      });
      onNotify(res.message || "Signed in successfully.", "success");
      onAuthSuccess(res.token, res.user);
    } catch (err) {
      if (err.data?.code === "ACCOUNT_BLOCKED") {
        const msg =
          err.message ||
          "You have been blocked. Please contact the NTA team through the Contact page.";
        setBlockedNotice(msg);
        setLoginErrors({});
        onNotify(msg, "error");
      } else if (
        err.data?.code === "ACCOUNT_NOT_FOUND" ||
        err.status === 404 ||
        err.data?.needsVerification
      ) {
        const cleanEmail = err.data?.email || loginValues.email.trim().toLowerCase();
        const noticeMsg = `No account exists for ${cleanEmail} yet. Please register below to create your account and verify your email.`;
        setRegisterValues((prev) => ({ ...prev, email: cleanEmail }));
        setRegisterStep("form");
        setRegisterErrors({});
        setRegisterNotice(noticeMsg);
        onNavigate("/register", {
          email: cleanEmail,
          step: "form",
          notice: noticeMsg,
        });
        onNotify(
          err.message ||
            "No account exists with this email. Please register first.",
          "warning",
        );
      } else {
        setLoginErrors({ form: err.message });
        onNotify(err.message, "error");
      }
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleRegisterSubmit(event) {
    event.preventDefault();
    const errs = validateRegisterForm(registerValues);
    setRegisterErrors(errs);
    if (Object.keys(errs).length > 0) {
      return;
    }

    setRegisterLoading(true);
    try {
      const res = await authApi.register({
        ...registerValues,
        email: registerValues.email.trim().toLowerCase(),
      });
      setRegisterStep("otp");
      setRegisterOtp("");
      setRegisterAttemptsLeft(res.maxAttempts || 3);
      setRegisterOtpMessage(res.message);
      setRegisterNotice("");
      onNotify(res.message, "success");
    } catch (err) {
      const fieldErrs = err.data?.fieldErrors || {};
      setRegisterErrors({ ...fieldErrs, form: err.message });
      onNotify(err.message, "error");
    } finally {
      setRegisterLoading(false);
    }
  }

  async function handleVerifyRegisterOtp(event) {
    event.preventDefault();
    if (!/^\d{6}$/.test(registerOtp.trim())) {
      setRegisterOtpMessage("Please enter a valid 6-digit OTP code.");
      return;
    }

    setRegisterLoading(true);
    try {
      const res = await authApi.verifyRegisterOtp({
        email: registerValues.email.trim().toLowerCase(),
        otp: registerOtp.trim(),
      });
      onNotify(res.message || "Email verified!", "success");
      onAuthSuccess(res.token, res.user);
    } catch (err) {
      if (typeof err.data?.remainingAttempts === "number") {
        setRegisterAttemptsLeft(err.data.remainingAttempts);
      }
      setRegisterOtpMessage(err.message);
      onNotify(err.message, "error");
    } finally {
      setRegisterLoading(false);
    }
  }

  async function handleResendRegisterOtp() {
    setRegisterLoading(true);
    try {
      const res = await authApi.resendRegisterOtp({
        email: registerValues.email.trim().toLowerCase(),
      });
      setRegisterOtp("");
      setRegisterAttemptsLeft(res.maxAttempts || 3);
      setRegisterOtpMessage(res.message);
      onNotify(res.message, "success");
    } catch (err) {
      setRegisterOtpMessage(err.message);
      onNotify(err.message, "error");
    } finally {
      setRegisterLoading(false);
    }
  }

  async function handleRequestForgotOtp(event) {
    event.preventDefault();
    const emailErr = validateEmailValue(forgotEmail);
    if (emailErr) {
      setForgotError(emailErr);
      return;
    }
    setForgotError("");
    setForgotLoading(true);
    try {
      const res = await authApi.requestForgotOtp({
        email: forgotEmail.trim().toLowerCase(),
      });
      setForgotStep("verify");
      setForgotOtp("");
      setForgotAttemptsLeft(res.maxAttempts || 3);
      onNotify(res.message, "success");
    } catch (err) {
      setForgotError(err.message);
      onNotify(err.message, "error");
    } finally {
      setForgotLoading(false);
    }
  }

  async function handleVerifyForgotOtp(event) {
    event.preventDefault();
    if (!/^\d{6}$/.test(forgotOtp.trim())) {
      setForgotError("Please enter the 6-digit OTP sent to your email.");
      return;
    }
    setForgotError("");
    setForgotLoading(true);
    try {
      const res = await authApi.verifyForgotOtp({
        email: forgotEmail.trim().toLowerCase(),
        otp: forgotOtp.trim(),
      });
      setForgotResetToken(res.resetToken);
      setForgotStep("reset");
      onNotify("OTP verified cleanly! Set your new password below.", "success");
    } catch (err) {
      if (typeof err.data?.remainingAttempts === "number") {
        setForgotAttemptsLeft(err.data.remainingAttempts);
      }
      setForgotError(err.message);
      onNotify(err.message, "error");
    } finally {
      setForgotLoading(false);
    }
  }

  async function handleResetForgotPassword(event) {
    event.preventDefault();
    const pwdErr = validatePasswordValue(forgotNewPassword, "New password");
    if (pwdErr) {
      setForgotError(pwdErr);
      return;
    }
    if (forgotNewPassword !== forgotConfirmPassword) {
      setForgotError("New password and confirm password do not match.");
      return;
    }

    setForgotError("");
    setForgotLoading(true);
    try {
      const cleanEmail = forgotEmail.trim().toLowerCase();
      const res = await authApi.resetPassword({
        resetToken: forgotResetToken,
        newPassword: forgotNewPassword,
        confirmPassword: forgotConfirmPassword,
      });
      setForgotResetToken("");
      setForgotOtp("");
      setForgotNewPassword("");
      setForgotConfirmPassword("");
      setLoginValues((prev) => ({
        ...prev,
        email: cleanEmail,
        password: "",
      }));
      setForgotRedirectSeconds(4);
      setForgotStep("success");
      onNotify(
        res.message || "Congratulations! Your password has been changed.",
        "success",
      );
    } catch (err) {
      setForgotError(err.message);
      onNotify(err.message, "error");
    } finally {
      setForgotLoading(false);
    }
  }

  return (
    <div className="auth-portal-split flex flex-col lg:grid lg:grid-cols-2">
      {/* Left 50%: Rich Emerald Brand Bar on Mobile, Full Inspiration Panel on Desktop */}
      <div className="auth-portal-left flex flex-col justify-between px-3.5 py-2.5 sm:px-6 sm:py-3.5 lg:p-8 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            className="btn btn-link p-0 text-decoration-none d-inline-flex align-items-center gap-2 text-white text-left min-w-0"
            onClick={() => onNavigate("/")}
          >
            <img
              src="assets/nta-logo.png"
              alt="National Testing Agency logo"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-3 bg-white p-0.5 object-contain shrink-0"
            />
            <span className="font-bold text-sm sm:text-base lg:text-lg tracking-tight text-white truncate">
              NEET 2026 Roadmap
            </span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              className="lg:hidden header-theme-toggle btn d-inline-flex align-items-center justify-center border border-white/25 text-white bg-white/10"
              onClick={onToggleTheme}
              aria-pressed={isDark}
              aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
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
              className="btn btn-sm rounded-pill px-3 py-1.5 text-xs font-semibold border border-white/25 text-white bg-white/10"
              onClick={() => onNavigate("/")}
            >
              &larr; Home
            </button>
          </div>
        </div>

        {/* Center Sliding Carousel Frame (Desktop split view) */}
        <div className="hidden lg:block my-3 lg:my-4">
          <div className="relative mx-auto max-w-[430px] rounded-4 overflow-hidden border border-white/20 shadow-lg bg-black/25 h-[160px] sm:h-[220px] lg:h-[clamp(200px,38dvh,310px)]">
            <div
              className="flex w-full h-full"
              style={{
                transform: `translate3d(-${carouselIndex * 100}%, 0, 0)`,
                transition: carouselTransition
                  ? "transform 680ms cubic-bezier(0.25, 0.8, 0.25, 1)"
                  : "none",
              }}
              onTransitionEnd={handleCarouselTransitionEnd}
            >
              {AUTH_LOOP_SLIDES.map((slide, index) => (
                <div
                  key={slide.id}
                  className="relative w-full h-full shrink-0"
                  aria-hidden={index !== carouselIndex}
                >
                  <img
                    src={slide.src}
                    alt={slide.tag}
                    className="w-full h-full object-cover"
                    style={{ objectPosition: slide.objectPosition }}
                    loading={index === 0 ? "eager" : "lazy"}
                    decoding="async"
                  />
                  <div
                    className="absolute inset-0 flex items-end p-4"
                    style={{
                      background:
                        "linear-gradient(180deg, rgba(7,38,29,0.08) 35%, rgba(7,38,29,0.78) 100%)",
                    }}
                  >
                    <span className="badge rounded-pill bg-white/95 text-slate-900 text-[11px] font-bold px-3 py-1">
                      {slide.tag}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-center gap-1.5 mt-3">
            {AUTH_SHOWCASE_SLIDES.map((s, idx) => {
              const isCurrent =
                idx === carouselIndex % AUTH_SHOWCASE_SLIDES.length;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setCarouselTransition(true);
                    setCarouselIndex(idx);
                  }}
                  aria-label={`View inspiration slide ${idx + 1}`}
                  className="border-0 p-0 rounded-pill"
                  style={{
                    width: isCurrent ? "22px" : "8px",
                    height: "7px",
                    backgroundColor: isCurrent
                      ? "#f97316"
                      : "rgba(255,255,255,0.38)",
                    transition: "all 220ms ease",
                  }}
                />
              );
            })}
          </div>
        </div>

        {/* Bottom Editorial Quote (Desktop split view) */}
        <div className="hidden lg:block max-w-md">
          <blockquote className="auth-portal-quote text-base sm:text-lg lg:text-xl text-white/95 leading-snug mb-2">
            &ldquo;{activeSlide.quote}&rdquo;
          </blockquote>
          <p className="text-xs sm:text-sm font-medium text-white/75 mb-0">
            &mdash; {activeSlide.author}
          </p>
        </div>
      </div>

      {/* Right 50%: Elevated Professional Form Card Over Subtle Medical Canvas */}
      <div className="auth-portal-right relative flex flex-col p-2.5 sm:p-5 lg:px-8 lg:py-4">
        <img
          src={
            isDark
              ? "assets/section-banner-bg.jpg"
              : "assets/section-banner-light-bg.jpg"
          }
          alt=""
          aria-hidden="true"
          className="auth-right-bg-pattern"
          decoding="async"
        />

        <div className="hidden lg:flex lg:absolute lg:top-4 lg:right-5 z-20">
          <button
            type="button"
            className="header-theme-toggle btn btn-outline-secondary d-inline-flex align-items-center justify-center bg-[var(--bg-surface)]"
            onClick={onToggleTheme}
            aria-pressed={isDark}
            aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
            title={isDark ? "Switch to white theme" : "Switch to dark theme"}
          >
            {isDark ? (
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2m-7.07-15.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2m-15.66 5.66-1.41 1.41m12.73-12.73-1.41 1.41" />
              </svg>
            ) : (
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
              </svg>
            )}
          </button>
        </div>

        <div className="relative z-10 w-full max-w-[490px] mx-auto my-1 sm:my-auto">
          <div className="auth-portal-card rounded-4">
            <div className="tricolor-accent-ribbon" aria-hidden="true" />

            <div className="p-3 sm:p-5 flex flex-col gap-2.5 sm:gap-3">
              {/* Top Card Badge */}
              <div className="flex items-center justify-between gap-2">
                <span className="auth-portal-eyebrow inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill text-[11px] font-extrabold uppercase tracking-wider min-w-0 max-w-full">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: "#10b981" }}
                    aria-hidden="true"
                  />
                  <span className="truncate">
                    {mode === "login"
                      ? "Student Sign In"
                      : mode === "register"
                        ? registerStep === "otp"
                          ? "Email Verification"
                          : registerValues.firstName.trim() ||
                              registerValues.lastName.trim()
                            ? `Registering: ${formatDoctorName({
                                firstName: registerValues.firstName,
                                lastName: registerValues.lastName,
                              })}`
                            : "New Registration"
                        : "Password Recovery"}
                  </span>
                </span>

                <img
                  src="assets/favicon.png"
                  alt="NEET emblem"
                  className="w-6 h-6 rounded-full bg-white p-0.5 border border-[var(--border-subtle)] shrink-0"
                />
              </div>

              {mode !== "forgot" && (
                <div
                  className="auth-mode-switcher grid grid-cols-2 gap-1 p-1 rounded-3"
                  role="tablist"
                  aria-label="Account portal mode"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "login"}
                    className={`auth-mode-tab rounded-2 py-1.5 text-xs ${
                      mode === "login" ? "is-active" : ""
                    }`}
                    onClick={() => onNavigate("/login")}
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "register"}
                    className={`auth-mode-tab rounded-2 py-1.5 text-xs ${
                      mode === "register" ? "is-active" : ""
                    }`}
                    onClick={() => onNavigate("/register")}
                  >
                    Register
                  </button>
                </div>
              )}

              {/* DEDICATED LOGIN VIEW */}
              {mode === "login" && (
                <div>
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight mb-1 text-[var(--text-primary)]">
                    Welcome back
                  </h1>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-4">
                    Sign in to access your NEET (UG) 2026 study roadmap and saved progress.
                  </p>

                  <form onSubmit={handleLoginSubmit} className="flex flex-col gap-3.5" noValidate>
                    {blockedNotice && (
                      <div className="alert alert-danger py-2.5 px-3 text-xs font-semibold mb-0 flex flex-col gap-1.5">
                        <div className="font-extrabold text-sm">Account Blocked</div>
                        <div>{blockedNotice}</div>
                        <div>
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm rounded-pill px-3 py-1 text-xs font-bold bg-white mt-0.5"
                            onClick={() => onNavigate("/", { hash: "#contact" })}
                          >
                            Contact NTA Team &rarr;
                          </button>
                        </div>
                      </div>
                    )}

                    {loginErrors.form && (
                      <div className="alert alert-danger py-2 px-3 text-xs font-semibold mb-0">
                        {loginErrors.form}
                      </div>
                    )}

                    <div>
                      <label htmlFor="login-email" className="form-label text-xs font-bold mb-1">
                        Email Address
                      </label>
                      <div className="input-group auth-input-group">
                        <span className="input-group-text" aria-hidden="true">
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <rect width="20" height="16" x="2" y="4" rx="2" />
                            <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                          </svg>
                        </span>
                        <input
                          id="login-email"
                          type="email"
                          autoComplete="email"
                          className={`form-control py-2 text-sm ${
                            loginErrors.email ? "is-invalid" : ""
                          }`}
                          value={loginValues.email}
                          onChange={(event) => {
                            setLoginValues((prev) => ({
                              ...prev,
                              email: event.target.value,
                            }));
                            setLoginErrors((prev) => ({ ...prev, email: "", form: "" }));
                          }}
                          placeholder="student@example.com"
                          required
                        />
                      </div>
                      {loginErrors.email && (
                        <div className="invalid-feedback d-block text-xs">
                          {loginErrors.email}
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label htmlFor="login-password" className="form-label text-xs font-bold mb-0">
                          Password
                        </label>
                        <button
                          type="button"
                          className="btn btn-link btn-sm p-0 text-xs auth-portal-link"
                          onClick={() => {
                            const typed = loginValues.email.trim().toLowerCase();
                            setForgotEmail(typed);
                            setForgotStep("request");
                            setForgotError("");
                            onNavigate("/forgot-password", { email: typed });
                          }}
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="input-group auth-input-group">
                        <span className="input-group-text" aria-hidden="true">
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <rect width="18" height="11" x="3" y="11" rx="2" />
                            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                          </svg>
                        </span>
                        <input
                          id="login-password"
                          type={showPassword ? "text" : "password"}
                          autoComplete="current-password"
                          className={`form-control py-2 text-sm ${
                            loginErrors.password ? "is-invalid" : ""
                          }`}
                          value={loginValues.password}
                          onChange={(event) => {
                            setLoginValues((prev) => ({
                              ...prev,
                              password: event.target.value,
                            }));
                            setLoginErrors((prev) => ({
                              ...prev,
                              password: "",
                              form: "",
                            }));
                          }}
                          placeholder="Enter your password"
                          required
                        />
                        <button
                          type="button"
                          className="btn btn-outline-secondary text-xs font-semibold px-3"
                          onClick={() => setShowPassword((prev) => !prev)}
                        >
                          {showPassword ? "Hide" : "Show"}
                        </button>
                      </div>
                      {loginErrors.password && (
                        <div className="invalid-feedback d-block text-xs">
                          {loginErrors.password}
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      className="btn auth-portal-submit rounded-3 py-2.5 text-sm mt-1"
                      disabled={loginLoading}
                    >
                      {loginLoading ? "Signing In..." : "Sign In to Study Tracker"}
                    </button>
                  </form>

                  <p className="text-center text-xs sm:text-sm text-[var(--text-secondary)] mt-4 mb-0">
                    Don&apos;t have an account?{" "}
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0 text-xs sm:text-sm auth-portal-link align-baseline"
                      onClick={() => {
                        const typed = loginValues.email.trim().toLowerCase();
                        setRegisterValues((prev) => ({ ...prev, email: typed }));
                        setRegisterStep("form");
                        setRegisterNotice("");
                        onNavigate("/register", { email: typed });
                      }}
                    >
                      Register
                    </button>
                  </p>
                </div>
              )}

              {/* DEDICATED REGISTER + OTP VIEW */}
              {mode === "register" && registerStep === "form" && (
                <div>
                  <h1 className="text-lg sm:text-xl font-extrabold tracking-tight mb-0.5 text-[var(--text-primary)]">
                    Create account
                  </h1>
                  <p className="text-xs text-[var(--text-secondary)] mb-2">
                    Join NEET (UG) 2026 Roadmap and save every topic under your name.
                  </p>

                  <form onSubmit={handleRegisterSubmit} className="flex flex-col gap-2" noValidate>
                    {registerNotice && (
                      <div className="alert alert-warning py-2 px-3 text-xs font-semibold mb-0">
                        {registerNotice}
                      </div>
                    )}

                    {registerErrors.form && (
                      <div className="alert alert-danger py-2 px-3 text-xs font-semibold mb-0">
                        {registerErrors.form}
                      </div>
                    )}

                    <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
                      <div className="min-w-0">
                        <label htmlFor="reg-first-name" className="form-label text-[11px] sm:text-xs font-bold mb-0.5">
                          First Name
                        </label>
                        <div className="input-group auth-input-group">
                          <span className="input-group-text" aria-hidden="true">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <circle cx="12" cy="8" r="4" />
                              <path d="M20 21a8 8 0 0 0-16 0" />
                            </svg>
                          </span>
                          <input
                            id="reg-first-name"
                            type="text"
                            className={`form-control py-1.5 text-sm min-w-0 ${
                              registerErrors.firstName ? "is-invalid" : ""
                            }`}
                            value={registerValues.firstName}
                            onChange={(event) => {
                              setRegisterValues((prev) => ({
                                ...prev,
                                firstName: event.target.value,
                              }));
                              setRegisterErrors((prev) => ({
                                ...prev,
                                firstName: "",
                                form: "",
                              }));
                            }}
                            placeholder="First name"
                            required
                          />
                        </div>
                        {registerErrors.firstName && (
                          <div className="invalid-feedback d-block text-xs">
                            {registerErrors.firstName}
                          </div>
                        )}
                      </div>

                      <div className="min-w-0">
                        <label htmlFor="reg-last-name" className="form-label text-[11px] sm:text-xs font-bold mb-0.5">
                          Last Name
                        </label>
                        <div className="input-group auth-input-group">
                          <span className="input-group-text" aria-hidden="true">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <circle cx="12" cy="8" r="4" />
                              <path d="M20 21a8 8 0 0 0-16 0" />
                            </svg>
                          </span>
                          <input
                            id="reg-last-name"
                            type="text"
                            className={`form-control py-1.5 text-sm min-w-0 ${
                              registerErrors.lastName ? "is-invalid" : ""
                            }`}
                            value={registerValues.lastName}
                            onChange={(event) => {
                              setRegisterValues((prev) => ({
                                ...prev,
                                lastName: event.target.value,
                              }));
                              setRegisterErrors((prev) => ({
                                ...prev,
                                lastName: "",
                                form: "",
                              }));
                            }}
                            placeholder="Last name"
                            required
                          />
                        </div>
                        {registerErrors.lastName && (
                          <div className="invalid-feedback d-block text-xs">
                            {registerErrors.lastName}
                          </div>
                        )}
                      </div>
                    </div>

                    <div>
                      <label htmlFor="reg-email" className="form-label text-[11px] sm:text-xs font-bold mb-0.5">
                        Email Address
                      </label>
                      <div className="input-group auth-input-group">
                        <span className="input-group-text" aria-hidden="true">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <rect width="20" height="16" x="2" y="4" rx="2" />
                            <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                          </svg>
                        </span>
                        <input
                          id="reg-email"
                          type="email"
                          className={`form-control py-1.5 text-sm ${
                            registerErrors.email ? "is-invalid" : ""
                          }`}
                          value={registerValues.email}
                          onChange={(event) => {
                            setRegisterValues((prev) => ({
                              ...prev,
                              email: event.target.value,
                            }));
                            setRegisterErrors((prev) => ({
                              ...prev,
                              email: "",
                              form: "",
                            }));
                          }}
                          placeholder="you@example.com"
                          required
                        />
                      </div>
                      {registerErrors.email && (
                        <div className="invalid-feedback d-block text-xs">
                          {registerErrors.email}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
                      <div className="min-w-0">
                        <label htmlFor="reg-phone" className="form-label text-[11px] sm:text-xs font-bold mb-0.5">
                          Phone Number
                        </label>
                        <div className="input-group auth-input-group">
                          <span className="input-group-text" aria-hidden="true">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92Z" />
                            </svg>
                          </span>
                          <input
                            id="reg-phone"
                            type="tel"
                            className={`form-control py-1.5 text-sm min-w-0 ${
                              registerErrors.phone ? "is-invalid" : ""
                            }`}
                            value={registerValues.phone}
                            onChange={(event) => {
                              setRegisterValues((prev) => ({
                                ...prev,
                                phone: event.target.value,
                              }));
                              setRegisterErrors((prev) => ({
                                ...prev,
                                phone: "",
                                form: "",
                              }));
                            }}
                            placeholder="10-digit mobile"
                            required
                          />
                        </div>
                        {registerErrors.phone && (
                          <div className="invalid-feedback d-block text-xs">
                            {registerErrors.phone}
                          </div>
                        )}
                      </div>

                      <div className="min-w-0">
                        <label htmlFor="reg-location" className="form-label text-[11px] sm:text-xs font-bold mb-0.5 truncate block">
                          Location (City, State)
                        </label>
                        <div className="input-group auth-input-group">
                          <span className="input-group-text" aria-hidden="true">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                              <circle cx="12" cy="10" r="3" />
                            </svg>
                          </span>
                          <input
                            id="reg-location"
                            type="text"
                            className={`form-control py-1.5 text-sm min-w-0 ${
                              registerErrors.location ? "is-invalid" : ""
                            }`}
                            value={registerValues.location}
                            onChange={(event) => {
                              setRegisterValues((prev) => ({
                                ...prev,
                                location: event.target.value,
                              }));
                              setRegisterErrors((prev) => ({
                                ...prev,
                                location: "",
                                form: "",
                              }));
                            }}
                            placeholder="City, State"
                            required
                          />
                        </div>
                        {registerErrors.location && (
                          <div className="invalid-feedback d-block text-xs">
                            {registerErrors.location}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
                      <div className="min-w-0">
                        <label htmlFor="reg-password" className="form-label text-[11px] sm:text-xs font-bold mb-0.5">
                          Password
                        </label>
                        <div className="input-group auth-input-group">
                          <span className="input-group-text" aria-hidden="true">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <rect width="18" height="11" x="3" y="11" rx="2" />
                              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                            </svg>
                          </span>
                          <input
                            id="reg-password"
                            type={showPassword ? "text" : "password"}
                            className={`form-control py-1.5 text-sm min-w-0 ${
                              registerErrors.password ? "is-invalid" : ""
                            }`}
                            value={registerValues.password}
                            onChange={(event) => {
                              setRegisterValues((prev) => ({
                                ...prev,
                                password: event.target.value,
                              }));
                              setRegisterErrors((prev) => ({
                                ...prev,
                                password: "",
                                form: "",
                              }));
                            }}
                            placeholder="Password"
                            required
                          />
                        </div>
                        {registerErrors.password && (
                          <div className="invalid-feedback d-block text-xs">
                            {registerErrors.password}
                          </div>
                        )}
                      </div>

                      <div className="min-w-0">
                        <label
                          htmlFor="reg-confirm-password"
                          className="form-label text-[11px] sm:text-xs font-bold mb-0.5"
                        >
                          Confirm
                        </label>
                        <div className="input-group auth-input-group">
                          <span className="input-group-text" aria-hidden="true">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M20 6 9 17l-5-5" />
                            </svg>
                          </span>
                          <input
                            id="reg-confirm-password"
                            type={showPassword ? "text" : "password"}
                            className={`form-control py-1.5 text-sm min-w-0 ${
                              registerErrors.confirmPassword ? "is-invalid" : ""
                            }`}
                            value={registerValues.confirmPassword}
                            onChange={(event) => {
                              setRegisterValues((prev) => ({
                                ...prev,
                                confirmPassword: event.target.value,
                              }));
                              setRegisterErrors((prev) => ({
                                ...prev,
                                confirmPassword: "",
                                form: "",
                              }));
                            }}
                            placeholder="Confirm"
                            required
                          />
                        </div>
                        {registerErrors.confirmPassword && (
                          <div className="invalid-feedback d-block text-xs">
                            {registerErrors.confirmPassword}
                          </div>
                        )}
                      </div>
                    </div>

                    <label className="d-inline-flex align-items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showPassword}
                        onChange={(event) => setShowPassword(event.target.checked)}
                      />
                      <span>Show passwords</span>
                    </label>

                    <button
                      type="submit"
                      className="btn auth-portal-submit rounded-3 py-2 text-sm"
                      disabled={registerLoading}
                    >
                      {registerLoading ? "Sending Email OTP..." : "Create Account & Verify Email"}
                    </button>
                  </form>

                  <p className="text-center text-xs sm:text-sm text-[var(--text-secondary)] mt-2 mb-0">
                    Already have an account?{" "}
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0 text-xs sm:text-sm auth-portal-link align-baseline"
                      onClick={() => onNavigate("/login")}
                    >
                      Sign in
                    </button>
                  </p>
                </div>
              )}

              {mode === "register" && registerStep === "otp" && (
                <form onSubmit={handleVerifyRegisterOtp} className="flex flex-col gap-3.5" noValidate>
                  <div>
                    <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight mb-1 text-[var(--text-primary)]">
                      Verify your email
                    </h1>
                    <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-0">
                      Enter the 6-digit One-Time Password sent to{" "}
                      <strong>{registerValues.email}</strong>.
                    </p>
                  </div>

                  <div className="p-3 rounded-3 border border-success-subtle bg-success-subtle text-success-emphasis text-xs font-semibold flex flex-col gap-1">
                    <span>
                      {registerOtpMessage ||
                        "Check your inbox or spam folder for your verification code."}
                    </span>
                    <span>
                      Remaining verification attempts:{" "}
                      <strong>{registerAttemptsLeft} of 3</strong>
                    </span>
                  </div>

                  <div>
                    <label htmlFor="reg-otp-code" className="form-label text-xs font-bold mb-1">
                      6-Digit Email OTP
                    </label>
                    <input
                      id="reg-otp-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      className="form-control text-center text-xl font-extrabold tracking-[0.35em]"
                      value={registerOtp}
                      onChange={(event) =>
                        setRegisterOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
                      }
                      placeholder="000000"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn auth-portal-submit rounded-3 py-2.5 text-sm"
                    disabled={registerLoading || registerAttemptsLeft <= 0}
                  >
                    {registerLoading ? "Verifying OTP..." : "Verify Email & Open Tracker"}
                  </button>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm rounded-3 text-xs font-semibold"
                      onClick={handleResendRegisterOtp}
                      disabled={registerLoading}
                    >
                      Resend New OTP
                    </button>
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0 text-xs font-semibold text-decoration-none"
                      onClick={() => {
                        setRegisterStep("form");
                        setRegisterOtp("");
                        setRegisterAttemptsLeft(3);
                      }}
                    >
                      Edit Registration Details
                    </button>
                  </div>
                </form>
              )}

              {/* DEDICATED FORGOT PASSWORD VIEW */}
              {mode === "forgot" && (
                <div className="flex flex-col gap-3">
                  {forgotStep !== "success" && (
                    <>
                      <div>
                        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight mb-1 text-[var(--text-primary)]">
                          Reset password
                        </h1>
                        <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-0">
                          {forgotStep === "request"
                            ? "Enter your registered email to receive a 6-digit verification OTP."
                            : forgotStep === "verify"
                              ? "Verify the 6-digit OTP sent to your email (maximum 3 attempts)."
                              : "OTP verified cleanly. Enter your new password below."}
                        </p>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 text-[10px] sm:text-[11px] font-bold">
                        {[
                          { id: "request", label: "1. Email" },
                          { id: "verify", label: "2. Verify OTP" },
                          { id: "reset", label: "3. New Password" },
                        ].map((s, idx) => {
                          const stepOrder = { request: 0, verify: 1, reset: 2 };
                          const currentIdx = stepOrder[forgotStep] ?? 0;
                          const isDone = idx < currentIdx;
                          const isActive = idx === currentIdx;
                          return (
                            <div
                              key={s.id}
                              className={`px-1.5 sm:px-2 py-1.5 rounded-2 text-center border flex items-center justify-center leading-tight min-w-0 ${
                                isActive
                                  ? "bg-success-subtle text-success-emphasis border-success-subtle"
                                  : isDone
                                    ? "bg-[var(--bg-subtle)] text-success-emphasis border-[var(--border-subtle)]"
                                    : "bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]"
                              }`}
                            >
                              {isDone ? "✓ " : ""}
                              {s.label}
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}

                  {forgotError && forgotStep !== "success" && (
                    <div className="alert alert-danger py-2 px-3 text-xs font-semibold mb-0">
                      {forgotError}
                    </div>
                  )}

                  {forgotStep === "request" && (
                    <form onSubmit={handleRequestForgotOtp} className="flex flex-col gap-3.5" noValidate>
                      <div>
                        <label htmlFor="forgot-email" className="form-label text-xs font-bold mb-1">
                          Registered Email Address
                        </label>
                        <div className="input-group auth-input-group">
                          <span className="input-group-text" aria-hidden="true">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <rect width="20" height="16" x="2" y="4" rx="2" />
                              <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                            </svg>
                          </span>
                          <input
                            id="forgot-email"
                            type="email"
                            className="form-control py-2 text-sm"
                            value={forgotEmail}
                            onChange={(event) => setForgotEmail(event.target.value)}
                            placeholder="you@example.com"
                            required
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        className="btn auth-portal-submit rounded-3 py-2.5 text-sm"
                        disabled={forgotLoading}
                      >
                        {forgotLoading ? "Sending OTP..." : "Send Password Reset OTP"}
                      </button>
                    </form>
                  )}

                  {forgotStep === "verify" && (
                    <form onSubmit={handleVerifyForgotOtp} className="flex flex-col gap-3.5" noValidate>
                      <div className="p-3 rounded-3 border border-warning-subtle bg-warning-subtle text-warning-emphasis text-xs font-semibold">
                        OTP sent to <strong>{forgotEmail}</strong>. Remaining verification attempts:{" "}
                        <strong>{forgotAttemptsLeft} of 3</strong>.
                      </div>

                      <div>
                        <label htmlFor="forgot-otp" className="form-label text-xs font-bold mb-1">
                          Enter 6-Digit OTP
                        </label>
                        <input
                          id="forgot-otp"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          className="form-control text-center text-xl font-extrabold tracking-[0.35em]"
                          value={forgotOtp}
                          onChange={(event) =>
                            setForgotOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
                          }
                          placeholder="000000"
                          required
                        />
                      </div>

                      <button
                        type="submit"
                        className="btn auth-portal-submit rounded-3 py-2.5 text-sm"
                        disabled={forgotLoading || forgotAttemptsLeft <= 0}
                      >
                        {forgotLoading ? "Verifying OTP..." : "Verify OTP Code"}
                      </button>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          className="btn btn-outline-secondary btn-sm rounded-3 text-xs font-semibold"
                          onClick={handleRequestForgotOtp}
                          disabled={forgotLoading}
                        >
                          Send Fresh OTP
                        </button>
                        <button
                          type="button"
                          className="btn btn-link btn-sm p-0 text-xs font-semibold text-decoration-none"
                          onClick={() => {
                            setForgotStep("request");
                            setForgotOtp("");
                            setForgotAttemptsLeft(3);
                            setForgotError("");
                          }}
                        >
                          Change Email
                        </button>
                      </div>
                    </form>
                  )}

                  {forgotStep === "reset" && (
                    <form
                      onSubmit={handleResetForgotPassword}
                      className="flex flex-col gap-3"
                      noValidate
                    >
                      <div className="p-2.5 rounded-3 border border-success-subtle bg-success-subtle text-success-emphasis text-xs font-semibold">
                        OTP verified for <strong>{forgotEmail}</strong>. You can now set your new password.
                      </div>

                      <div>
                        <label
                          htmlFor="forgot-new-pwd"
                          className="form-label text-xs font-bold mb-1"
                        >
                          New Password
                        </label>
                        <input
                          id="forgot-new-pwd"
                          type={showPassword ? "text" : "password"}
                          className="form-control py-2 text-sm"
                          value={forgotNewPassword}
                          onChange={(event) => setForgotNewPassword(event.target.value)}
                          placeholder="At least 6 characters with a number"
                          required
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="forgot-confirm-pwd"
                          className="form-label text-xs font-bold mb-1"
                        >
                          Confirm Password
                        </label>
                        <input
                          id="forgot-confirm-pwd"
                          type={showPassword ? "text" : "password"}
                          className="form-control py-2 text-sm"
                          value={forgotConfirmPassword}
                          onChange={(event) => setForgotConfirmPassword(event.target.value)}
                          placeholder="Re-enter new password"
                          required
                        />
                      </div>

                      <label className="d-inline-flex align-items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={showPassword}
                          onChange={(event) => setShowPassword(event.target.checked)}
                        />
                        <span>Show passwords</span>
                      </label>

                      <button
                        type="submit"
                        className="btn auth-portal-submit rounded-3 py-2.5 text-sm"
                        disabled={forgotLoading}
                      >
                        {forgotLoading ? "Updating Password..." : "Save New Password"}
                      </button>
                    </form>
                  )}

                  {forgotStep === "success" && (
                    <div className="text-center flex flex-col items-center gap-3 py-2">
                      <div className="feedback-celebration-badge-ring d-inline-flex align-items-center justify-center">
                        <svg
                          width="30"
                          height="30"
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
                        Password Changed
                      </span>

                      <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight mb-0 text-[var(--text-primary)]">
                        Congratulations!
                      </h1>

                      <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed mb-0">
                        Your password for{" "}
                        <strong className="text-[var(--text-primary)]">
                          {forgotEmail}
                        </strong>{" "}
                        has been changed successfully.
                      </p>

                      <div className="w-full p-2.5 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-secondary)]">
                        Redirecting to the Login page in{" "}
                        <strong className="text-[var(--text-primary)]">
                          {forgotRedirectSeconds}{" "}
                          {forgotRedirectSeconds === 1 ? "second" : "seconds"}
                        </strong>
                        ...
                      </div>

                      <button
                        type="button"
                        className="btn auth-portal-submit rounded-pill px-5 py-2 text-sm w-full"
                        onClick={() => {
                          const cleanEmail = forgotEmail.trim().toLowerCase();
                          setForgotStep("request");
                          onNavigate("/login", { email: cleanEmail });
                        }}
                      >
                        Go to Login Now &rarr;
                      </button>
                    </div>
                  )}

                  {forgotStep !== "success" && (
                    <p className="text-center text-xs sm:text-sm text-[var(--text-secondary)] mt-1 mb-0">
                      Remembered your password?{" "}
                      <button
                        type="button"
                        className="btn btn-link btn-sm p-0 text-xs sm:text-sm auth-portal-link align-baseline"
                        onClick={() => onNavigate("/login")}
                      >
                        Back to Sign In
                      </button>
                    </p>
                  )}
                </div>
              )}

              {/* Card Security & Sync Strip */}
              <div className="pt-2.5 mt-0.5 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-center gap-2.5 text-[11px] font-semibold text-[var(--text-muted)]">
                <span className="d-inline-flex align-items-center gap-1">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
                    <path d="m9 12 2 2 4-4" />
                  </svg>
                  <span>Email OTP Protected</span>
                </span>
                <span>&bull;</span>
                <span>Information Stored Securely &amp; Privately</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
