import { useEffect, useRef } from "react";

export default function ConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
}) {
  const cancelButtonRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const previousFocused = document.activeElement;
    if (cancelButtonRef.current) {
      cancelButtonRef.current.focus();
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        onCancel();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (previousFocused && typeof previousFocused.focus === "function") {
        previousFocused.focus();
      }
    };
  }, [isOpen, onCancel]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="confirm-modal-overlay fixed inset-0 flex items-center justify-center p-4"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onCancel();
        }
      }}
    >
      <div
        className="confirm-modal-card w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-4 p-4 sm:p-5 shadow-lg"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        aria-describedby="confirm-modal-message"
      >
        <div className="flex items-start gap-3 mb-3">
          <span
            className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
            style={{
              backgroundColor: "var(--color-danger-soft)",
              color: "var(--color-danger)",
              border: "1px solid var(--color-danger-border)",
            }}
            aria-hidden="true"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
            </svg>
          </span>
          <div className="min-w-0 flex-1">
            <h2
              id="confirm-modal-title"
              className="text-lg sm:text-xl font-bold mb-1 text-[var(--text-primary)] break-words"
            >
              {title}
            </h2>
            <p
              id="confirm-modal-message"
              className="text-xs sm:text-sm text-[var(--text-secondary)] mb-0 leading-relaxed break-words"
            >
              {message}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <button
            ref={cancelButtonRef}
            type="button"
            className="btn btn-outline-secondary rounded-3 font-semibold px-4"
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger rounded-3 font-semibold px-4"
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
