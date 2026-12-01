function ToastIcon({ type }) {
  if (type === "success") {
    return (
      <svg
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <polyline points="20 6 9 17 4 12" />
      </svg>
    );
  }
  if (type === "warning") {
    return (
      <svg
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 9v4" />
        <path d="M12 17h.01" />
        <path d="m10.29 3.86-8.3 14.37A2 2 0 0 0 3.72 21h16.56a2 2 0 0 0 1.73-3l-8.3-14.37a2 2 0 0 0-3.42 0Z" />
      </svg>
    );
  }
  if (type === "error") {
    return (
      <svg
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" />
        <path d="m15 9-6 6" />
        <path d="m9 9 6 6" />
      </svg>
    );
  }
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </svg>
  );
}

function getToastTheme(type) {
  if (type === "success") {
    return {
      title: "Completed and Saved",
      accent: "#16a34a",
      gradient: "linear-gradient(135deg, #16a34a, #10b981)",
      pillBg: "var(--color-success-soft)",
      pillText: "var(--color-success)",
      border: "var(--color-success-border)",
    };
  }
  if (type === "warning") {
    return {
      title: "Storage Notice",
      accent: "#d97706",
      gradient: "linear-gradient(135deg, #d97706, #f59e0b)",
      pillBg: "var(--color-warning-soft)",
      pillText: "var(--color-warning)",
      border: "var(--color-warning-border)",
    };
  }
  if (type === "error") {
    return {
      title: "Action Needed",
      accent: "#dc2626",
      gradient: "linear-gradient(135deg, #dc2626, #ef4444)",
      pillBg: "var(--color-danger-soft)",
      pillText: "var(--color-danger)",
      border: "var(--color-danger-border)",
    };
  }
  return {
    title: "Tracker Update",
    accent: "#2563eb",
    gradient: "linear-gradient(135deg, #1f3a8a, #2563eb)",
    pillBg: "var(--color-primary-soft)",
    pillText: "var(--color-primary)",
    border: "var(--color-primary-border)",
  };
}

export default function ToastContainer({ toasts, onDismiss }) {
  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      className="toast-container fixed bottom-3 left-3 right-3 sm:left-auto sm:bottom-4 sm:right-4 z-[1090] flex flex-col gap-3 sm:w-full sm:max-w-[410px]"
      aria-live="polite"
      aria-atomic="false"
      aria-label="Notifications"
    >
      {toasts.map((toast) => {
        const theme = getToastTheme(toast.type);
        return (
          <div
            key={toast.id}
            className="toast-notification-card relative overflow-hidden rounded-2xl shadow-lg"
            style={{ borderColor: theme.border }}
            role="status"
          >
            {/* Left vertical colour accent bar */}
            <span
              className="absolute left-0 top-0 bottom-0 w-1.5"
              style={{ background: theme.gradient }}
              aria-hidden="true"
            />

            <div className="flex items-start gap-3 py-3.5 pl-4 pr-3.5">
              <span
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white shadow-xs"
                style={{ background: theme.gradient }}
                aria-hidden="true"
              >
                <ToastIcon type={toast.type} />
              </span>

              <div className="flex-1 min-w-0 pt-0.5">
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className="inline-block rounded-full px-2 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wider"
                    style={{
                      backgroundColor: theme.pillBg,
                      color: theme.pillText,
                    }}
                  >
                    {theme.title}
                  </span>
                </div>
                <p className="text-sm font-semibold text-[var(--text-primary)] mb-0 leading-snug">
                  {toast.message}
                </p>
              </div>

              <button
                type="button"
                className="toast-dismiss-btn w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                onClick={() => onDismiss(toast.id)}
                aria-label="Close notification"
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>

            {/* Subtle auto-dismiss countdown strip */}
            <span
              className="toast-timer-bar block h-[3px] w-full"
              style={{ background: theme.gradient }}
              aria-hidden="true"
            />
          </div>
        );
      })}
    </div>
  );
}
