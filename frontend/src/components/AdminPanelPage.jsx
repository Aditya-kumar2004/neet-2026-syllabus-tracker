import { useCallback, useEffect, useState } from "react";
import { adminApi } from "../utils/apiClient";
import { validateRegisterForm } from "../utils/clientValidation";

const EMPTY_CREATE_USER_FORM = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  location: "",
  role: "student",
  password: "",
  confirmPassword: "",
};

const ADMIN_TABS = [
  { id: "users", label: "Users & Block Control" },
  { id: "feedback", label: "Contact Inbox" },
  { id: "reminders", label: "Target Reminders" },
  { id: "security", label: "OTP Security Logs" },
];

function formatShortDateTime(isoStr) {
  if (!isoStr) {
    return "—";
  }
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) {
    return isoStr;
  }
  return dt.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getOtpStatusBadge(log) {
  if (log.consumedAt) {
    if (log.attempts >= log.maxAttempts) {
      return {
        label: "Locked (3/3)",
        cls: "bg-danger-subtle text-danger-emphasis border-danger-subtle",
      };
    }
    return {
      label: "Completed / Used",
      cls: "bg-success-subtle text-success-emphasis border-success-subtle",
    };
  }
  if (log.expiresAt && new Date(log.expiresAt).getTime() < Date.now()) {
    return {
      label: "Expired",
      cls: "bg-secondary-subtle text-secondary-emphasis border-secondary-subtle",
    };
  }
  return {
    label: "Active",
    cls: "bg-warning-subtle text-warning-emphasis border-warning-subtle",
  };
}

export default function AdminPanelPage({
  theme = "light",
  authToken = "",
  currentUser = null,
  onToggleTheme,
  onAdminAuthenticated,
  onNavigate,
  onLogout,
  onNotify,
}) {
  const isDark = theme === "dark";
  const isAdminAuthenticated = Boolean(
    authToken && currentUser && currentUser.role === "admin",
  );

  // Bootstrap & Login states
  const [checkingBootstrap, setCheckingBootstrap] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);

  const [setupForm, setSetupForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    location: "New Delhi, India",
    password: "",
    confirmPassword: "",
  });

  // Admin dashboard states
  const [activeTab, setActiveTab] = useState("users");
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [feedbackList, setFeedbackList] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [securityLogs, setSecurityLogs] = useState([]);
  const [dataLoading, setDataLoading] = useState(false);

  const [userSearch, setUserSearch] = useState("");
  const [userFilter, setUserFilter] = useState("all");
  const [busyUserId, setBusyUserId] = useState(null);

  // Modals
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createForm, setCreateForm] = useState(() => ({ ...EMPTY_CREATE_USER_FORM }));
  const [createErrors, setCreateErrors] = useState({});
  const [createShowPwd, setCreateShowPwd] = useState(false);
  const [createBusy, setCreateBusy] = useState(false);
  const [blockModalUser, setBlockModalUser] = useState(null);
  const [blockReason, setBlockReason] = useState(
    "Misuse or violation of platform guidelines.",
  );
  const [roleModalState, setRoleModalState] = useState(null);
  const [replyModalItem, setReplyModalItem] = useState(null);
  const [replyText, setReplyText] = useState("");
  const [replySending, setReplySending] = useState(false);

  useEffect(() => {
    let active = true;
    adminApi
      .getBootstrapStatus()
      .then((res) => {
        if (active) {
          setNeedsSetup(Boolean(res.needsSetup));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) {
          setCheckingBootstrap(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const loadAdminDashboard = useCallback(
    async (searchOverride = userSearch, filterOverride = userFilter) => {
      if (!authToken || currentUser?.role !== "admin") {
        return;
      }
      setDataLoading(true);
      try {
        const [ovRes, usrRes, fbRes, remRes, secRes] = await Promise.all([
          adminApi.fetchOverview(authToken),
          adminApi.fetchUsers(authToken, {
            search: searchOverride,
            filter: filterOverride,
          }),
          adminApi.fetchFeedback(authToken),
          adminApi.fetchReminders(authToken),
          adminApi.fetchSecurityLogs(authToken),
        ]);
        setOverview(ovRes.overview || null);
        setUsers(Array.isArray(usrRes.users) ? usrRes.users : []);
        setFeedbackList(Array.isArray(fbRes.feedback) ? fbRes.feedback : []);
        setReminders(Array.isArray(remRes.reminders) ? remRes.reminders : []);
        setSecurityLogs(Array.isArray(secRes.logs) ? secRes.logs : []);
      } catch (err) {
        onNotify(err.message || "Could not load admin dashboard data.", "error");
      } finally {
        setDataLoading(false);
      }
    },
    [authToken, currentUser, userSearch, userFilter, onNotify],
  );

  useEffect(() => {
    if (!isAdminAuthenticated) {
      return undefined;
    }
    const timerId = window.setTimeout(() => {
      loadAdminDashboard(userSearch, userFilter);
    }, 0);
    return () => window.clearTimeout(timerId);
    // Initial hydration runs when admin authentication state becomes active.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdminAuthenticated, authToken]);

  async function handleSetupSubmit(event) {
    event.preventDefault();
    setAuthError("");
    setAuthBusy(true);
    try {
      const res = await adminApi.setupFirstAdmin(setupForm);
      setNeedsSetup(false);
      onNotify(res.message || "Admin account initialized cleanly.", "success");
      onAdminAuthenticated(res.token, res.user);
    } catch (err) {
      setAuthError(err.message || "Could not create admin account.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleAdminLoginSubmit(event) {
    event.preventDefault();
    setAuthError("");
    setAuthBusy(true);
    try {
      const res = await adminApi.login({
        email: loginEmail.trim().toLowerCase(),
        password: loginPassword,
      });
      onNotify(res.message || "Signed in to Admin Panel.", "success");
      onAdminAuthenticated(res.token, res.user);
    } catch (err) {
      setAuthError(err.message || "Invalid administrator credentials.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleConfirmBlock() {
    if (!blockModalUser) {
      return;
    }
    const target = blockModalUser;
    setBusyUserId(target.id);
    try {
      const res = await adminApi.toggleBlockUser(authToken, target.id, {
        blocked: true,
        reason: blockReason.trim() || "Blocked by NTA Admin due to misuse.",
      });
      setBlockModalUser(null);
      onNotify(res.message || "User blocked successfully.", "warning");
      await loadAdminDashboard();
    } catch (err) {
      onNotify(err.message || "Failed to block user.", "error");
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleUnblockUser(user) {
    setBusyUserId(user.id);
    try {
      const res = await adminApi.toggleBlockUser(authToken, user.id, {
        blocked: false,
        reason: "",
      });
      onNotify(res.message || "User unblocked cleanly.", "success");
      await loadAdminDashboard();
    } catch (err) {
      onNotify(err.message || "Failed to unblock user.", "error");
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleConfirmRoleChange() {
    if (!roleModalState?.user) {
      return;
    }
    const { user, nextRole } = roleModalState;
    setBusyUserId(user.id);
    try {
      const res = await adminApi.updateUserRole(authToken, user.id, nextRole);
      setRoleModalState(null);
      onNotify(res.message || "User role updated cleanly.", "success");
      await loadAdminDashboard();
    } catch (err) {
      onNotify(err.message || "Failed to update user role.", "error");
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleMarkFeedbackReviewed(item) {
    try {
      await adminApi.updateFeedbackStatus(authToken, item.id, "reviewed");
      onNotify("Marked feedback as reviewed.", "success");
      await loadAdminDashboard();
    } catch (err) {
      onNotify(err.message || "Could not update feedback status.", "error");
    }
  }

  function openCreateUserModal(prefillUser = null) {
    setCreateForm({
      firstName: prefillUser?.firstName || "",
      lastName: prefillUser?.lastName || "",
      email: prefillUser?.email || "",
      phone: prefillUser?.phone || "",
      location: prefillUser?.location || "",
      role: prefillUser?.role === "admin" ? "admin" : "student",
      password: "",
      confirmPassword: "",
    });
    setCreateErrors({});
    setCreateShowPwd(false);
    setCreateModalOpen(true);
  }

  async function handleCreateUserSubmit(event) {
    event.preventDefault();
    const errs = validateRegisterForm(createForm);
    setCreateErrors(errs);
    if (Object.keys(errs).length > 0) {
      return;
    }

    setCreateBusy(true);
    try {
      const res = await adminApi.createUser(authToken, {
        ...createForm,
        email: createForm.email.trim().toLowerCase(),
      });
      setCreateModalOpen(false);
      setCreateForm({ ...EMPTY_CREATE_USER_FORM });
      setCreateErrors({});
      onNotify(
        res.message || "User account created and verified cleanly.",
        "success",
      );
      await loadAdminDashboard(userSearch, userFilter);
    } catch (err) {
      const fieldErrs = err.data?.fieldErrors || {};
      setCreateErrors({ ...fieldErrs, form: err.message });
      onNotify(err.message || "Could not create user account.", "error");
    } finally {
      setCreateBusy(false);
    }
  }

  async function handleSendFeedbackReply(event) {
    event.preventDefault();
    if (!replyModalItem) {
      return;
    }
    setReplySending(true);
    try {
      const res = await adminApi.replyFeedback(
        authToken,
        replyModalItem.id,
        replyText.trim(),
      );
      setReplyModalItem(null);
      setReplyText("");
      onNotify(res.message || "Reply email sent.", "success");
      await loadAdminDashboard();
    } catch (err) {
      onNotify(err.message || "Could not send reply email.", "error");
    } finally {
      setReplySending(false);
    }
  }

  function renderAuthGate() {
    return (
      <div className="min-h-screen flex flex-col justify-center bg-[var(--bg-page)] p-4 sm:p-6">
        <div className="max-w-md w-full mx-auto">
          <div className="flex items-center justify-between gap-2 mb-3">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm rounded-pill px-3 py-1.5 text-xs font-bold"
              onClick={() => onNavigate("/")}
            >
              &larr; Home
            </button>
            <button
              type="button"
              className="header-theme-toggle btn btn-outline-secondary d-inline-flex align-items-center justify-center bg-[var(--bg-surface)]"
              onClick={onToggleTheme}
              aria-pressed={isDark}
              aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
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
          </div>

          <div className="auth-portal-card rounded-4">
            <div className="tricolor-accent-ribbon" aria-hidden="true" />
            <div className="p-4 sm:p-5 flex flex-col gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="auth-portal-eyebrow inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill text-[11px] font-extrabold uppercase tracking-wider min-w-0">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: "#15803d" }}
                  />
                  <span className="truncate">
                    {needsSetup ? "First-Time Admin Setup" : "NTA Admin Console"}
                  </span>
                </span>
                <img
                  src="assets/nta-logo.png"
                  alt="NTA Logo"
                  className="w-7 h-7 rounded-2 bg-white p-0.5 object-contain border border-[var(--border-subtle)] shrink-0"
                />
              </div>

              {checkingBootstrap ? (
                <div className="py-6 text-center text-xs text-[var(--text-secondary)]">
                  Checking Admin Console status...
                </div>
              ) : needsSetup ? (
                <form onSubmit={handleSetupSubmit} className="flex flex-col gap-2.5">
                  <div>
                    <h1 className="text-xl font-extrabold text-[var(--text-primary)] mb-1">
                      Initialize Admin Account
                    </h1>
                    <p className="text-xs text-[var(--text-secondary)] mb-0">
                      Create the primary Administrator login for NEET (UG) 2026 Admin Panel. This setup locks permanently once created.
                    </p>
                  </div>

                  {authError && (
                    <div className="alert alert-danger py-2 px-3 text-xs font-semibold mb-0">
                      {authError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="admin-setup-fn" className="form-label text-xs font-bold mb-1">
                        First Name
                      </label>
                      <input
                        id="admin-setup-fn"
                        type="text"
                        className="form-control form-control-sm"
                        value={setupForm.firstName}
                        onChange={(e) =>
                          setSetupForm((p) => ({ ...p, firstName: e.target.value }))
                        }
                        placeholder="Admin"
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="admin-setup-ln" className="form-label text-xs font-bold mb-1">
                        Last Name
                      </label>
                      <input
                        id="admin-setup-ln"
                        type="text"
                        className="form-control form-control-sm"
                        value={setupForm.lastName}
                        onChange={(e) =>
                          setSetupForm((p) => ({ ...p, lastName: e.target.value }))
                        }
                        placeholder="Panel"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="admin-setup-email" className="form-label text-xs font-bold mb-1">
                      Administrator Email
                    </label>
                    <input
                      id="admin-setup-email"
                      type="email"
                      className="form-control form-control-sm"
                      value={setupForm.email}
                      onChange={(e) =>
                        setSetupForm((p) => ({ ...p, email: e.target.value }))
                      }
                      placeholder="admin@neetsyllabus.in"
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="admin-setup-loc" className="form-label text-xs font-bold mb-1">
                      Office / Location
                    </label>
                    <input
                      id="admin-setup-loc"
                      type="text"
                      className="form-control form-control-sm"
                      value={setupForm.location}
                      onChange={(e) =>
                        setSetupForm((p) => ({ ...p, location: e.target.value }))
                      }
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="admin-setup-pwd" className="form-label text-xs font-bold mb-1">
                        Password
                      </label>
                      <input
                        id="admin-setup-pwd"
                        type={showPwd ? "text" : "password"}
                        className="form-control form-control-sm"
                        value={setupForm.password}
                        onChange={(e) =>
                          setSetupForm((p) => ({ ...p, password: e.target.value }))
                        }
                        placeholder="Min 6 chars + number"
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="admin-setup-cpwd" className="form-label text-xs font-bold mb-1">
                        Confirm Password
                      </label>
                      <input
                        id="admin-setup-cpwd"
                        type={showPwd ? "text" : "password"}
                        className="form-control form-control-sm"
                        value={setupForm.confirmPassword}
                        onChange={(e) =>
                          setSetupForm((p) => ({ ...p, confirmPassword: e.target.value }))
                        }
                        placeholder="Confirm"
                        required
                      />
                    </div>
                  </div>

                  <label className="d-inline-flex align-items-center gap-1.5 text-xs text-[var(--text-secondary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showPwd}
                      onChange={(e) => setShowPwd(e.target.checked)}
                    />
                    <span>Show passwords</span>
                  </label>

                  <button
                    type="submit"
                    className="btn auth-portal-submit rounded-3 py-2 text-sm mt-1"
                    disabled={authBusy}
                  >
                    {authBusy ? "Creating Admin Account..." : "Create Admin & Open Panel"}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleAdminLoginSubmit} className="flex flex-col gap-3">
                  <div>
                    <h1 className="text-xl font-extrabold text-[var(--text-primary)] mb-1">
                      Administrator Sign In
                    </h1>
                    <p className="text-xs text-[var(--text-secondary)] mb-0">
                      Sign in with an authorized administrator account to manage students, blocks, feedback, and email reminders.
                    </p>
                  </div>

                  {currentUser && currentUser.role !== "admin" && (
                    <div className="alert alert-warning py-2 px-3 text-xs font-semibold mb-0">
                      Signed in as student (<strong>{currentUser.email}</strong>). Enter administrator credentials below to switch to Admin Panel.
                    </div>
                  )}

                  {authError && (
                    <div className="alert alert-danger py-2 px-3 text-xs font-semibold mb-0">
                      {authError}
                    </div>
                  )}

                  <div>
                    <label htmlFor="admin-login-email" className="form-label text-xs font-bold mb-1">
                      Administrator Email
                    </label>
                    <input
                      id="admin-login-email"
                      type="email"
                      className="form-control py-2 text-sm"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="admin@neetsyllabus.in"
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="admin-login-pwd" className="form-label text-xs font-bold mb-1">
                      Password
                    </label>
                    <div className="input-group auth-input-group">
                      <input
                        id="admin-login-pwd"
                        type={showPwd ? "text" : "password"}
                        className="form-control py-2 text-sm"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Enter administrator password"
                        required
                      />
                      <button
                        type="button"
                        className="btn btn-outline-secondary text-xs font-semibold px-3"
                        onClick={() => setShowPwd((p) => !p)}
                      >
                        {showPwd ? "Hide" : "Show"}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="btn auth-portal-submit rounded-3 py-2.5 text-sm mt-1"
                    disabled={authBusy}
                  >
                    {authBusy ? "Verifying Admin..." : "Open Admin Panel"}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!isAdminAuthenticated) {
    return renderAuthGate();
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-page)]">
      {/* Top Admin Header */}
      <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] sticky top-0 z-30">
        <div className="tricolor-accent-ribbon" aria-hidden="true" />
        <div className="tracker-container py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 max-w-full">
            <img
              src="assets/nta-logo.png"
              alt="NTA Logo"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-3 bg-white p-0.5 object-contain border border-[var(--border-subtle)] shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-extrabold text-[var(--text-primary)] leading-tight truncate">
                NEET (UG) 2026 &mdash; Admin Control Panel
              </div>
              <div className="text-[11px] font-semibold text-[var(--color-success)] truncate">
                Administrator: {currentUser.fullName} ({currentUser.email})
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm rounded-pill px-3 py-1 text-xs font-bold"
              onClick={() => loadAdminDashboard()}
              disabled={dataLoading}
            >
              {dataLoading ? "Refreshing..." : "Refresh Data"}
            </button>
            <button
              type="button"
              className="btn btn-outline-primary btn-sm rounded-pill px-3 py-1 text-xs font-bold"
              onClick={() => onNavigate("/")}
            >
              Back to Tracker
            </button>
            <button
              type="button"
              className="header-theme-toggle btn btn-outline-secondary d-inline-flex align-items-center justify-center"
              onClick={onToggleTheme}
              aria-pressed={isDark}
              aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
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
              className="btn btn-outline-danger btn-sm rounded-pill px-3 py-1 text-xs font-bold"
              onClick={onLogout}
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 py-6">
        <div className="tracker-container flex flex-col gap-5">
          {/* Overview KPI Cards */}
          {overview && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { label: "Total Students", value: overview.totalStudents, tone: "primary" },
                { label: "Verified Active", value: overview.verifiedStudents, tone: "success" },
                { label: "Blocked Users", value: overview.blockedStudents, tone: "danger" },
                { label: "Mock Tests Logged", value: overview.totalTestsLogged, tone: "primary" },
                { label: "Morning Sent Today", value: overview.morningEmailsSentToday, tone: "success" },
                { label: "Unread Feedback", value: overview.unreadFeedbackCount, tone: "warning" },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="card border rounded-4 p-3.5 shadow-sm flex flex-col gap-1"
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    {kpi.label}
                  </span>
                  <span className="text-2xl font-extrabold text-[var(--text-primary)] tabular-nums">
                    {kpi.value}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Section Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {ADMIN_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`btn btn-sm rounded-pill px-3.5 py-1.5 text-xs font-bold ${
                  activeTab === tab.id ? "btn-primary" : "btn-outline-secondary"
                }`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
                {tab.id === "feedback" && overview?.unreadFeedbackCount > 0 && (
                  <span className="badge rounded-pill bg-danger text-white ms-1.5 text-[10px]">
                    {overview.unreadFeedbackCount}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* TAB 1: USERS & BLOCK CONTROL */}
          {activeTab === "users" && (
            <div className="card border rounded-4 shadow-sm p-3.5 sm:p-4 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="text-base sm:text-lg font-extrabold mb-0.5 text-[var(--text-primary)]">
                    Registered Users Directory (Privacy Protected)
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] mb-0">
                    Inspect student activity or create &amp; verify accounts directly if a user cannot complete registration. Passwords are encrypted and never exposed.
                  </p>
                </div>

                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto">
                  <form
                    className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto"
                    onSubmit={(e) => {
                      e.preventDefault();
                      loadAdminDashboard(userSearch, userFilter);
                    }}
                  >
                    <input
                      type="search"
                      className="form-control form-control-sm w-full sm:w-52"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search name, email, location..."
                    />
                    <button
                      type="submit"
                      className="btn btn-primary btn-sm rounded-3 text-xs font-bold w-full sm:w-auto"
                    >
                      Search
                    </button>
                  </form>

                  <button
                    type="button"
                    className="btn contact-submit-green btn-sm rounded-3 text-xs font-bold whitespace-nowrap w-full sm:w-auto"
                    onClick={() => openCreateUserModal()}
                  >
                    + Create Account
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: "all", label: "All Users" },
                  { id: "verified", label: "Active Verified" },
                  { id: "blocked", label: "Blocked Users" },
                  { id: "unverified", label: "Unverified" },
                  { id: "admins", label: "Admins" },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`btn btn-sm rounded-pill px-3 py-1 text-[11px] font-bold ${
                      userFilter === f.id ? "btn-primary" : "btn-outline-secondary"
                    }`}
                    onClick={() => {
                      setUserFilter(f.id);
                      loadAdminDashboard(userSearch, f.id);
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Mobile / Small Tablet Card List */}
              <div className="md:hidden flex flex-col gap-3">
                {users.length === 0 ? (
                  <div className="text-center py-5 text-xs text-[var(--text-muted)]">
                    No matching user records found.
                  </div>
                ) : (
                  users.map((u) => {
                    const isAdminRole = u.role === "admin";
                    const isCurrentSignedInAdmin = u.id === currentUser?.id;
                    return (
                      <article
                        key={`mobile-${u.id}`}
                        className="p-3.5 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col gap-2.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-extrabold text-[var(--text-primary)] break-words">
                              {u.fullName}
                              {isAdminRole && (
                                <span className="badge rounded-pill bg-primary-subtle text-primary-emphasis ms-1.5 text-[10px]">
                                  Admin
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)]">
                              Joined {formatShortDateTime(u.createdAt)}
                            </div>
                          </div>

                          {u.isBlocked ? (
                            <span className="badge rounded-pill bg-danger-subtle text-danger-emphasis border border-danger-subtle text-[10.5px] shrink-0">
                              Blocked
                            </span>
                          ) : u.isVerified ? (
                            <span className="badge rounded-pill bg-success-subtle text-success-emphasis border border-success-subtle text-[10.5px] shrink-0">
                              Verified Active
                            </span>
                          ) : (
                            <span className="badge rounded-pill bg-warning-subtle text-warning-emphasis border border-warning-subtle text-[10.5px] shrink-0">
                              OTP Pending
                            </span>
                          )}
                        </div>

                        {u.isBlocked && u.blockedReason && (
                          <div className="text-[11px] text-danger font-medium break-words">
                            Reason: {u.blockedReason}
                          </div>
                        )}

                        <div className="text-xs flex flex-col gap-0.5 break-all">
                          <div className="font-semibold text-[var(--text-primary)]">{u.email}</div>
                          <div className="text-[var(--text-secondary)]">
                            {u.phone || "—"} &bull; {u.location || "—"}
                          </div>
                        </div>

                        <div className="p-2 rounded-3 bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)]">
                          <div>{u.completedTopicsCount}/610 topics</div>
                          <div>
                            {u.testCount} tests (avg {u.avgTestScore}/720) &bull;{" "}
                            {u.activeTargetsCount} active targets
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)]">
                          {isCurrentSignedInAdmin ? (
                            <span className="badge rounded-pill bg-primary-subtle text-primary-emphasis border border-primary-subtle text-[10.5px]">
                              Admin (You) &bull; Current Session
                            </span>
                          ) : (
                            <>
                              {isAdminRole ? (
                                <button
                                  type="button"
                                  className="btn btn-outline-secondary btn-sm rounded-3 text-[11px] font-bold px-2.5 py-1"
                                  disabled={busyUserId === u.id}
                                  onClick={() =>
                                    setRoleModalState({ user: u, nextRole: "student" })
                                  }
                                >
                                  Make User
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="btn btn-outline-primary btn-sm rounded-3 text-[11px] font-bold px-2.5 py-1"
                                  disabled={
                                    busyUserId === u.id || u.isBlocked || !u.isVerified
                                  }
                                  onClick={() =>
                                    setRoleModalState({ user: u, nextRole: "admin" })
                                  }
                                >
                                  Make Admin
                                </button>
                              )}

                              <div className="flex flex-wrap items-center gap-1.5">
                                {!u.isVerified && !u.isBlocked && (
                                  <button
                                    type="button"
                                    className="btn contact-submit-green btn-sm rounded-3 text-[11px] font-bold px-2.5 py-1"
                                    onClick={() => openCreateUserModal(u)}
                                  >
                                    Activate Account
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className={`btn btn-sm rounded-3 text-[11px] font-bold px-2.5 py-1 ${
                                    u.isBlocked
                                      ? "btn-outline-secondary opacity-50"
                                      : "btn-outline-danger"
                                  }`}
                                  disabled={busyUserId === u.id || u.isBlocked}
                                  onClick={() => {
                                    setBlockModalUser(u);
                                    setBlockReason(
                                      "Misuse or violation of platform guidelines.",
                                    );
                                  }}
                                >
                                  {u.isBlocked ? "Blocked" : "Block User"}
                                </button>
                                <button
                                  type="button"
                                  className={`btn btn-sm rounded-3 text-[11px] font-bold px-2.5 py-1 ${
                                    u.isBlocked
                                      ? "btn-success"
                                      : "btn-outline-success opacity-50"
                                  }`}
                                  disabled={busyUserId === u.id || !u.isBlocked}
                                  onClick={() => handleUnblockUser(u)}
                                >
                                  {busyUserId === u.id && u.isBlocked
                                    ? "Updating..."
                                    : "Unblock User"}
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>

              <div className="hidden md:block table-responsive">
                <table className="table table-sm align-middle mb-0 text-xs">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                      <th>User Name</th>
                      <th>Email &amp; Phone</th>
                      <th>Location</th>
                      <th>Status</th>
                      <th>Progress</th>
                      <th>Role</th>
                      <th className="text-end">Access Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-5 text-[var(--text-muted)]">
                          No matching user records found.
                        </td>
                      </tr>
                    ) : (
                      users.map((u) => {
                        const isAdminRole = u.role === "admin";
                        const isCurrentSignedInAdmin = u.id === currentUser?.id;
                        return (
                          <tr key={u.id}>
                            <td>
                              <div className="font-bold text-[var(--text-primary)]">
                                {u.fullName}
                                {isAdminRole && (
                                  <span className="badge rounded-pill bg-primary-subtle text-primary-emphasis ms-1.5 text-[10px]">
                                    Admin
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[var(--text-muted)]">
                                Joined {formatShortDateTime(u.createdAt)}
                              </div>
                            </td>
                            <td>
                              <div className="font-semibold text-[var(--text-primary)]">
                                {u.email}
                              </div>
                              <div className="text-[11px] text-[var(--text-muted)]">
                                {u.phone}
                              </div>
                            </td>
                            <td>
                              <span className="font-medium text-[var(--text-secondary)]">
                                {u.location || "—"}
                              </span>
                            </td>
                            <td>
                              {u.isBlocked ? (
                                <div className="flex flex-col gap-0.5">
                                  <span className="badge rounded-pill bg-danger-subtle text-danger-emphasis border border-danger-subtle self-start text-[10.5px]">
                                    Blocked
                                  </span>
                                  {u.blockedReason && (
                                    <span className="text-[10.5px] text-danger max-w-[200px]">
                                      {u.blockedReason}
                                    </span>
                                  )}
                                </div>
                              ) : u.isVerified ? (
                                <span className="badge rounded-pill bg-success-subtle text-success-emphasis border border-success-subtle text-[10.5px]">
                                  Verified Active
                                </span>
                              ) : (
                                <span className="badge rounded-pill bg-warning-subtle text-warning-emphasis border border-warning-subtle text-[10.5px]">
                                  OTP Pending
                                </span>
                              )}
                            </td>
                            <td className="text-[11px] text-[var(--text-secondary)]">
                              <div>{u.completedTopicsCount}/610 topics</div>
                              <div>
                                {u.testCount} tests (avg {u.avgTestScore}/720) &bull;{" "}
                                {u.activeTargetsCount} active targets
                              </div>
                            </td>
                            <td>
                              {isCurrentSignedInAdmin ? (
                                <span className="badge rounded-pill bg-primary-subtle text-primary-emphasis border border-primary-subtle text-[10.5px]">
                                  Admin (You)
                                </span>
                              ) : isAdminRole ? (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="badge rounded-pill bg-primary-subtle text-primary-emphasis border border-primary-subtle text-[10.5px]">
                                    Admin
                                  </span>
                                  <button
                                    type="button"
                                    className="btn btn-outline-secondary btn-sm rounded-3 text-[11px] font-bold px-2.5 py-0.5"
                                    disabled={busyUserId === u.id}
                                    onClick={() =>
                                      setRoleModalState({ user: u, nextRole: "student" })
                                    }
                                  >
                                    Make User
                                  </button>
                                </div>
                              ) : (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="badge rounded-pill bg-secondary-subtle text-secondary-emphasis border border-secondary-subtle text-[10.5px]">
                                    User
                                  </span>
                                  <button
                                    type="button"
                                    className="btn btn-outline-primary btn-sm rounded-3 text-[11px] font-bold px-2.5 py-0.5"
                                    disabled={
                                      busyUserId === u.id || u.isBlocked || !u.isVerified
                                    }
                                    title={
                                      u.isBlocked
                                        ? "Unblock user first before making Admin"
                                        : !u.isVerified
                                          ? "User must verify OTP before becoming Admin"
                                          : "Promote this user to Administrator"
                                    }
                                    onClick={() =>
                                      setRoleModalState({ user: u, nextRole: "admin" })
                                    }
                                  >
                                    Make Admin
                                  </button>
                                </div>
                              )}
                            </td>
                            <td className="text-end">
                              {isCurrentSignedInAdmin ? (
                                <span className="text-[11px] text-[var(--text-muted)] font-semibold">
                                  Current Session
                                </span>
                              ) : (
                                <div className="d-inline-flex flex-wrap items-center justify-end gap-1.5">
                                  {!u.isVerified && !u.isBlocked && (
                                    <button
                                      type="button"
                                      className="btn contact-submit-green btn-sm rounded-3 text-[11px] font-bold px-2.5"
                                      onClick={() => openCreateUserModal(u)}
                                    >
                                      Activate Account
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className={`btn btn-sm rounded-3 text-[11px] font-bold px-2.5 ${
                                      u.isBlocked
                                        ? "btn-outline-secondary opacity-50"
                                        : "btn-outline-danger"
                                    }`}
                                    disabled={busyUserId === u.id || u.isBlocked}
                                    title={
                                      u.isBlocked
                                        ? "Already blocked"
                                        : "Block this user from signing in"
                                    }
                                    onClick={() => {
                                      setBlockModalUser(u);
                                      setBlockReason(
                                        "Misuse or violation of platform guidelines.",
                                      );
                                    }}
                                  >
                                    {u.isBlocked ? "Blocked" : "Block User"}
                                  </button>
                                  <button
                                    type="button"
                                    className={`btn btn-sm rounded-3 text-[11px] font-bold px-2.5 ${
                                      u.isBlocked
                                        ? "btn-success"
                                        : "btn-outline-success opacity-50"
                                    }`}
                                    disabled={busyUserId === u.id || !u.isBlocked}
                                    title={
                                      u.isBlocked
                                        ? "Restore access for this blocked account"
                                        : "Account is active (not blocked)"
                                    }
                                    onClick={() => handleUnblockUser(u)}
                                  >
                                    {busyUserId === u.id && u.isBlocked
                                      ? "Updating..."
                                      : "Unblock User"}
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: CONTACT & FEEDBACK INBOX */}
          {activeTab === "feedback" && (
            <div className="card border rounded-4 shadow-sm p-3.5 sm:p-4 flex flex-col gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold mb-0.5 text-[var(--text-primary)]">
                  Contact &amp; Blocked-User Appeal Inbox
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mb-0">
                  Review messages submitted through the website Contact page and reply directly to users by email.
                </p>
              </div>

              {feedbackList.length === 0 ? (
                <div className="py-5 text-center text-xs text-[var(--text-muted)]">
                  No contact or feedback messages received yet.
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {feedbackList.map((fb) => (
                    <div
                      key={fb.id}
                      className="p-3.5 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col gap-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs min-w-0">
                          <strong className="text-[var(--text-primary)] break-words">
                            {fb.senderName}
                          </strong>
                          <span className="text-[var(--text-secondary)] break-all">
                            ({fb.senderEmail})
                          </span>
                          <span
                            className={`badge rounded-pill text-[10.5px] ${
                              fb.status === "replied"
                                ? "bg-success-subtle text-success-emphasis"
                                : fb.status === "reviewed"
                                  ? "bg-primary-subtle text-primary-emphasis"
                                  : "bg-warning-subtle text-warning-emphasis"
                            }`}
                          >
                            {fb.status}
                          </span>
                        </div>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          {formatShortDateTime(fb.createdAt)}
                        </span>
                      </div>

                      <p className="text-xs sm:text-sm text-[var(--text-primary)] mb-0 whitespace-pre-line break-words">
                        {fb.message}
                      </p>

                      {fb.adminNote && (
                        <div className="p-2.5 rounded-3 border border-success-subtle bg-success-subtle text-success-emphasis text-xs break-words">
                          <strong>Sent Reply ({formatShortDateTime(fb.repliedAt)}):</strong>{" "}
                          {fb.adminNote}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          className="btn contact-submit-green btn-sm rounded-3 text-xs font-bold"
                          onClick={() => {
                            setReplyModalItem(fb);
                            setReplyText("");
                          }}
                        >
                          Reply via Email
                        </button>
                        {fb.status === "new" && (
                          <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm rounded-3 text-xs font-semibold"
                            onClick={() => handleMarkFeedbackReviewed(fb)}
                          >
                            Mark Reviewed
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: REMINDERS & TARGETS */}
          {activeTab === "reminders" && (
            <div className="card border rounded-4 shadow-sm p-3.5 sm:p-4 flex flex-col gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold mb-0.5 text-[var(--text-primary)]">
                  Scheduled Study Targets &amp; Email Reminder Monitor
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mb-0">
                  Track automated 07:00 AM Good Morning emails and 5-minute pre-start alerts across students.
                </p>
              </div>

              {/* Mobile / Small Tablet Card List */}
              <div className="md:hidden flex flex-col gap-2.5">
                {reminders.length === 0 ? (
                  <div className="text-center py-5 text-xs text-[var(--text-muted)]">
                    No study targets scheduled yet.
                  </div>
                ) : (
                  reminders.map((r) => (
                    <div
                      key={`mobile-rem-${r.id}`}
                      className="p-3 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col gap-1.5 text-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-[var(--text-primary)] break-words">
                            {r.studentName}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] break-all">
                            {r.studentEmail}
                          </div>
                        </div>
                        <span
                          className={`badge rounded-pill text-[10.5px] shrink-0 ${
                            r.status === "completed"
                              ? "bg-success-subtle text-success-emphasis"
                              : "bg-primary-subtle text-primary-emphasis"
                          }`}
                        >
                          {r.status}
                        </span>
                      </div>
                      <div className="font-semibold text-[var(--text-primary)] break-words">
                        {r.title}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        {r.targetDate}{" "}
                        {r.startTime ? `${r.startTime}–${r.targetTime}` : r.targetTime}
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-[var(--text-muted)]">
                        <span>Morning: {r.morningSentOn || "Pending"}</span>
                        <span>&bull;</span>
                        <span>5-Min Alert: {r.preStartSentOn || "Pending"}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="hidden md:block table-responsive">
                <table className="table table-sm align-middle mb-0 text-xs">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                      <th>Student</th>
                      <th>Target Title</th>
                      <th>Date &amp; Window</th>
                      <th>Status</th>
                      <th>Morning Sent</th>
                      <th>5-Min Alert Sent</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reminders.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-5 text-[var(--text-muted)]">
                          No study targets scheduled yet.
                        </td>
                      </tr>
                    ) : (
                      reminders.map((r) => (
                        <tr key={r.id}>
                          <td>
                            <div className="font-bold text-[var(--text-primary)]">
                              {r.studentName}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)]">
                              {r.studentEmail}
                            </div>
                          </td>
                          <td className="font-semibold text-[var(--text-primary)]">
                            {r.title}
                          </td>
                          <td>
                            {r.targetDate}{" "}
                            {r.startTime ? `${r.startTime}–${r.targetTime}` : r.targetTime}
                          </td>
                          <td>
                            <span
                              className={`badge rounded-pill text-[10.5px] ${
                                r.status === "completed"
                                  ? "bg-success-subtle text-success-emphasis"
                                  : "bg-primary-subtle text-primary-emphasis"
                              }`}
                            >
                              {r.status}
                            </span>
                          </td>
                          <td>{r.morningSentOn || "Pending"}</td>
                          <td>{r.preStartSentOn || "Pending"}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: SECURITY & OTP LOGS */}
          {activeTab === "security" && (
            <div className="card border rounded-4 shadow-sm p-3.5 sm:p-4 flex flex-col gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold mb-0.5 text-[var(--text-primary)]">
                  OTP Verification &amp; Lockout Audit Logs
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mb-0">
                  Recent verification attempts and lockouts across registration and password resets.
                </p>
              </div>

              {/* Mobile / Small Tablet Card List */}
              <div className="md:hidden flex flex-col gap-2.5">
                {securityLogs.length === 0 ? (
                  <div className="text-center py-5 text-xs text-[var(--text-muted)]">
                    No OTP activity logged yet.
                  </div>
                ) : (
                  securityLogs.map((log) => {
                    const badge = getOtpStatusBadge(log);
                    return (
                      <div
                        key={`mobile-sec-${log.id}`}
                        className="p-3 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col gap-1.5 text-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <span className="font-semibold text-[var(--text-primary)] break-all min-w-0 flex-1">
                            {log.email}
                          </span>
                          <span className={`badge rounded-pill border text-[10.5px] shrink-0 ${badge.cls}`}>
                            {badge.label}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
                          <span>Purpose: {log.purpose}</span>
                          <span className="tabular-nums">
                            Attempts: {log.attempts} / {log.maxAttempts}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {formatShortDateTime(log.createdAt)}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="hidden md:block table-responsive">
                <table className="table table-sm align-middle mb-0 text-xs">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                      <th>Email</th>
                      <th>Purpose</th>
                      <th>Attempts Used</th>
                      <th>Status</th>
                      <th>Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {securityLogs.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-center py-5 text-[var(--text-muted)]">
                          No OTP activity logged yet.
                        </td>
                      </tr>
                    ) : (
                      securityLogs.map((log) => {
                        const badge = getOtpStatusBadge(log);
                        return (
                          <tr key={log.id}>
                            <td className="font-semibold text-[var(--text-primary)]">
                              {log.email}
                            </td>
                            <td className="text-[var(--text-secondary)]">{log.purpose}</td>
                            <td className="tabular-nums">
                              {log.attempts} / {log.maxAttempts}
                            </td>
                            <td>
                              <span className={`badge rounded-pill border text-[10.5px] ${badge.cls}`}>
                                {badge.label}
                              </span>
                            </td>
                            <td className="text-[var(--text-muted)]">
                              {formatShortDateTime(log.createdAt)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Create Verified User / Admin Account Modal */}
      {createModalOpen && (
        <div
          className="confirm-modal-overlay fixed inset-0 flex items-center justify-center p-3 sm:p-4"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget && !createBusy) {
              setCreateModalOpen(false);
            }
          }}
        >
          <form
            onSubmit={handleCreateUserSubmit}
            className="confirm-modal-card w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-4 p-4 sm:p-5 shadow-lg flex flex-col gap-3"
            noValidate
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--color-success)] block mb-0.5">
                  Direct Account Provisioning
                </span>
                <h3 className="text-lg font-extrabold text-[var(--text-primary)] mb-0.5">
                  Create User Account
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mb-0">
                  Create a verified student or admin account immediately without requiring email OTP (also activates pending unverified sign-ups).
                </p>
              </div>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm rounded-3 text-xs font-semibold shrink-0"
                disabled={createBusy}
                onClick={() => setCreateModalOpen(false)}
              >
                Close
              </button>
            </div>

            {createErrors.form && (
              <div className="alert alert-danger py-2 px-3 text-xs font-semibold mb-0">
                {createErrors.form}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="admin-create-fn" className="form-label text-xs font-bold mb-1">
                  First Name
                </label>
                <input
                  id="admin-create-fn"
                  type="text"
                  className={`form-control form-control-sm ${
                    createErrors.firstName ? "is-invalid" : ""
                  }`}
                  value={createForm.firstName}
                  onChange={(e) => {
                    setCreateForm((p) => ({ ...p, firstName: e.target.value }));
                    setCreateErrors((p) => ({ ...p, firstName: "", form: "" }));
                  }}
                  placeholder="First name"
                  required
                />
                {createErrors.firstName && (
                  <div className="invalid-feedback d-block text-xs">
                    {createErrors.firstName}
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="admin-create-ln" className="form-label text-xs font-bold mb-1">
                  Last Name
                </label>
                <input
                  id="admin-create-ln"
                  type="text"
                  className={`form-control form-control-sm ${
                    createErrors.lastName ? "is-invalid" : ""
                  }`}
                  value={createForm.lastName}
                  onChange={(e) => {
                    setCreateForm((p) => ({ ...p, lastName: e.target.value }));
                    setCreateErrors((p) => ({ ...p, lastName: "", form: "" }));
                  }}
                  placeholder="Last name"
                  required
                />
                {createErrors.lastName && (
                  <div className="invalid-feedback d-block text-xs">
                    {createErrors.lastName}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="admin-create-email" className="form-label text-xs font-bold mb-1">
                  Email Address
                </label>
                <input
                  id="admin-create-email"
                  type="email"
                  className={`form-control form-control-sm ${
                    createErrors.email ? "is-invalid" : ""
                  }`}
                  value={createForm.email}
                  onChange={(e) => {
                    setCreateForm((p) => ({ ...p, email: e.target.value }));
                    setCreateErrors((p) => ({ ...p, email: "", form: "" }));
                  }}
                  placeholder="student@example.com"
                  required
                />
                {createErrors.email && (
                  <div className="invalid-feedback d-block text-xs">
                    {createErrors.email}
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="admin-create-phone" className="form-label text-xs font-bold mb-1">
                  Phone Number
                </label>
                <input
                  id="admin-create-phone"
                  type="tel"
                  className={`form-control form-control-sm ${
                    createErrors.phone ? "is-invalid" : ""
                  }`}
                  value={createForm.phone}
                  onChange={(e) => {
                    setCreateForm((p) => ({ ...p, phone: e.target.value }));
                    setCreateErrors((p) => ({ ...p, phone: "", form: "" }));
                  }}
                  placeholder="10-digit mobile"
                  required
                />
                {createErrors.phone && (
                  <div className="invalid-feedback d-block text-xs">
                    {createErrors.phone}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="admin-create-loc" className="form-label text-xs font-bold mb-1">
                  Location (City, State)
                </label>
                <input
                  id="admin-create-loc"
                  type="text"
                  className={`form-control form-control-sm ${
                    createErrors.location ? "is-invalid" : ""
                  }`}
                  value={createForm.location}
                  onChange={(e) => {
                    setCreateForm((p) => ({ ...p, location: e.target.value }));
                    setCreateErrors((p) => ({ ...p, location: "", form: "" }));
                  }}
                  placeholder="City, State"
                  required
                />
                {createErrors.location && (
                  <div className="invalid-feedback d-block text-xs">
                    {createErrors.location}
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="admin-create-role" className="form-label text-xs font-bold mb-1">
                  Account Role
                </label>
                <select
                  id="admin-create-role"
                  className="form-select form-select-sm"
                  value={createForm.role}
                  onChange={(e) =>
                    setCreateForm((p) => ({ ...p, role: e.target.value }))
                  }
                >
                  <option value="student">User (Student)</option>
                  <option value="admin">Administrator</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="admin-create-pwd" className="form-label text-xs font-bold mb-1">
                  Password
                </label>
                <input
                  id="admin-create-pwd"
                  type={createShowPwd ? "text" : "password"}
                  className={`form-control form-control-sm ${
                    createErrors.password ? "is-invalid" : ""
                  }`}
                  value={createForm.password}
                  onChange={(e) => {
                    setCreateForm((p) => ({ ...p, password: e.target.value }));
                    setCreateErrors((p) => ({ ...p, password: "", form: "" }));
                  }}
                  placeholder="Min 6 chars + number"
                  required
                />
                {createErrors.password && (
                  <div className="invalid-feedback d-block text-xs">
                    {createErrors.password}
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="admin-create-cpwd" className="form-label text-xs font-bold mb-1">
                  Confirm Password
                </label>
                <input
                  id="admin-create-cpwd"
                  type={createShowPwd ? "text" : "password"}
                  className={`form-control form-control-sm ${
                    createErrors.confirmPassword ? "is-invalid" : ""
                  }`}
                  value={createForm.confirmPassword}
                  onChange={(e) => {
                    setCreateForm((p) => ({
                      ...p,
                      confirmPassword: e.target.value,
                    }));
                    setCreateErrors((p) => ({
                      ...p,
                      confirmPassword: "",
                      form: "",
                    }));
                  }}
                  placeholder="Confirm password"
                  required
                />
                {createErrors.confirmPassword && (
                  <div className="invalid-feedback d-block text-xs">
                    {createErrors.confirmPassword}
                  </div>
                )}
              </div>
            </div>

            <label className="d-inline-flex align-items-center gap-1.5 text-xs text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={createShowPwd}
                onChange={(e) => setCreateShowPwd(e.target.checked)}
              />
              <span>Show passwords</span>
            </label>

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm rounded-3 font-semibold px-3"
                disabled={createBusy}
                onClick={() => setCreateModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn contact-submit-green btn-sm rounded-3 font-bold px-4"
                disabled={createBusy}
              >
                {createBusy ? "Creating Account..." : "Create Verified Account"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Block User Confirmation Modal */}
      {blockModalUser && (
        <div
          className="confirm-modal-overlay fixed inset-0 flex items-center justify-center p-4"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setBlockModalUser(null);
            }
          }}
        >
          <div className="confirm-modal-card w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-4 p-4 sm:p-5 shadow-lg flex flex-col gap-3">
            <h3 className="text-lg font-extrabold text-[var(--text-primary)] mb-0">
              Block User Account?
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-0 break-words">
              Blocking <strong>{blockModalUser.fullName}</strong> ({blockModalUser.email}) will immediately prevent sign-in and prompt them to contact the NTA team via the Contact page. You can unblock them anytime.
            </p>
            <div>
              <label htmlFor="block-reason-input" className="form-label text-xs font-bold mb-1">
                Reason (shown or recorded for admin log)
              </label>
              <input
                id="block-reason-input"
                type="text"
                className="form-control form-control-sm"
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                placeholder="Reason for blocking..."
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm rounded-3 font-semibold px-3"
                onClick={() => setBlockModalUser(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm rounded-3 font-bold px-3.5"
                disabled={busyUserId === blockModalUser.id}
                onClick={handleConfirmBlock}
              >
                {busyUserId === blockModalUser.id ? "Blocking..." : "Confirm Block"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Role Change Confirmation Modal */}
      {roleModalState?.user && (
        <div
          className="confirm-modal-overlay fixed inset-0 flex items-center justify-center p-4"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setRoleModalState(null);
            }
          }}
        >
          <div className="confirm-modal-card w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-4 p-4 sm:p-5 shadow-lg flex flex-col gap-3">
            <h3 className="text-lg font-extrabold text-[var(--text-primary)] mb-0">
              {roleModalState.nextRole === "admin"
                ? "Promote User to Admin?"
                : "Switch Admin to User?"}
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-0 break-words">
              {roleModalState.nextRole === "admin" ? (
                <>
                  <strong>{roleModalState.user.fullName}</strong> (
                  {roleModalState.user.email}) will gain full access to the NTA Admin
                  Control Panel, user directory, block/unblock controls, and contact inbox.
                </>
              ) : (
                <>
                  <strong>{roleModalState.user.fullName}</strong> (
                  {roleModalState.user.email}) will become a standard User (Student) and
                  will no longer have access to the Admin Control Panel.
                </>
              )}
            </p>
            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm rounded-3 font-semibold px-3"
                onClick={() => setRoleModalState(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`btn btn-sm rounded-3 font-bold px-3.5 ${
                  roleModalState.nextRole === "admin" ? "btn-primary" : "btn-secondary"
                }`}
                disabled={busyUserId === roleModalState.user.id}
                onClick={handleConfirmRoleChange}
              >
                {busyUserId === roleModalState.user.id
                  ? "Updating..."
                  : roleModalState.nextRole === "admin"
                    ? "Confirm Make Admin"
                    : "Confirm Make User"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reply to Feedback Modal */}
      {replyModalItem && (
        <div
          className="confirm-modal-overlay fixed inset-0 flex items-center justify-center p-4"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setReplyModalItem(null);
            }
          }}
        >
          <form
            onSubmit={handleSendFeedbackReply}
            className="confirm-modal-card w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-4 p-4 sm:p-5 shadow-lg flex flex-col gap-3"
          >
            <h3 className="text-lg font-extrabold text-[var(--text-primary)] mb-0 break-words">
              Reply to {replyModalItem.senderName}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mb-0 break-all">
              To: <strong>{replyModalItem.senderEmail}</strong>
            </p>
            <textarea
              rows={4}
              className="form-control form-control-sm"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Write your official reply message..."
              required
            />
            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm rounded-3 font-semibold px-3"
                onClick={() => setReplyModalItem(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn contact-submit-green btn-sm rounded-3 font-bold px-4"
                disabled={replySending}
              >
                {replySending ? "Sending Email..." : "Send Reply Email"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
