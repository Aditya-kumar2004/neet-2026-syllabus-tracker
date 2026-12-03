import { useState } from "react";
import appsScriptSource from "../utils/EmailReminder.gs?raw";
import { formatDoctorName } from "../utils/progress";
import {
  addDaysToDateString,
  formatDurationLabel,
  formatReadableDate,
  formatTime12Hour,
  getLocalDateString,
  resolveTargetTopics,
} from "../utils/targetReminders";

export function EmailPreviewModal({
  isOpen,
  onClose,
  onOpenTargets,
  studentName,
  previewTargets,
  headingText,
  topicLookup,
}) {
  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="confirm-modal-overlay fixed inset-0 flex items-center justify-center p-3 sm:p-4"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="confirm-modal-card w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-4 shadow-lg p-3.5 sm:p-5"
        role="dialog"
        aria-modal="true"
        aria-labelledby="email-preview-title"
      >
        <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-[var(--border-subtle)]">
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              Morning Email Preview
            </span>
            <h3
              id="email-preview-title"
              className="text-base sm:text-lg font-bold mb-0 text-[var(--text-primary)] break-words"
            >
              How Your Good Morning Email Will Look
            </h3>
          </div>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm rounded-3 font-semibold shrink-0"
            onClick={onClose}
          >
            Close
          </button>
        </div>

        {/* Simulated Professional HTML Email */}
        <div className="email-preview-shell rounded-4 overflow-hidden border border-slate-200 bg-white text-slate-900 shadow-sm break-words">
          <div className="tricolor-accent-ribbon" />
          <div className="p-5 text-center bg-slate-50 border-b border-slate-200">
            <img
              src="assets/nta-logo.png"
              alt="National Testing Agency"
              className="w-16 h-16 mx-auto rounded-3 bg-white p-1 border border-slate-200 object-contain"
            />
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 mt-2">
              Good Morning Study Greeting
            </div>
            <h4 className="text-lg sm:text-xl font-extrabold text-slate-900 mt-1 mb-1">
              {headingText}
            </h4>
            <p className="text-xs sm:text-sm text-slate-600 mb-0">
              Aspirant: <strong>{studentName || "Future Doctor"}</strong>
            </p>
          </div>

          <div className="p-4 sm:p-5 flex flex-col gap-3.5">
            <p className="text-sm text-slate-700 leading-relaxed mb-0">
              Good morning, <strong>{studentName || "Future Doctor"}</strong>!
              <br />
              Here is what you have scheduled for{" "}
              <strong>
                today&apos;s study{" "}
                {previewTargets.length === 1 ? "target" : "targets"}
              </strong>
              :
            </p>

            {previewTargets.length > 0 && (
              <div className="p-3 rounded-3 bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-800">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 mb-1.5">
                  Today&apos;s Planned Targets ({previewTargets.length})
                </div>
                <ul className="pl-5 mb-0 flex flex-col gap-1">
                  {previewTargets.map((target, index) => {
                    const resolved = resolveTargetTopics(
                      target.topicIds,
                      topicLookup,
                    );
                    const topicNote =
                      resolved.length > 0
                        ? ` (${resolved
                            .slice(0, 2)
                            .map((tp) => tp.text)
                            .join(", ")}${
                            resolved.length > 2
                              ? ` +${resolved.length - 2} more`
                              : ""
                          })`
                        : "";
                    const durText = formatDurationLabel(
                      target.startTime,
                      target.targetTime,
                    );
                    const timeWindow = target.startTime
                      ? `${formatTime12Hour(target.startTime)} – ${formatTime12Hour(target.targetTime)}${durText ? ` (${durText})` : ""}`
                      : `Goal: ${formatTime12Hour(target.targetTime)}`;
                    return (
                      <li key={target.id || index}>
                        <strong>{target.title}</strong>
                        {topicNote} &mdash; {timeWindow}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div className="p-3 rounded-3 bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-900">
              <strong>Today&apos;s Positive Note:</strong> Take a calm breath, enjoy learning each concept step by step, and feel proud with every target you honestly finish. You&apos;ve got this!
            </div>

            {previewTargets.length === 0 ? (
              <div className="p-3.5 rounded-3 border border-slate-200 bg-slate-50 text-sm text-slate-600">
                No active study target is saved yet. Add your study topics and target date on the planner to see today&apos;s full target breakdown right here!
              </div>
            ) : (
              previewTargets.map((target, index) => {
                const resolved = resolveTargetTopics(target.topicIds, topicLookup);
                const durText = formatDurationLabel(
                  target.startTime,
                  target.targetTime,
                );
                const timeWindow = target.startTime
                  ? `${formatTime12Hour(target.startTime)} – ${formatTime12Hour(target.targetTime)}${durText ? ` (${durText})` : ""}`
                  : `Goal Time: ${formatTime12Hour(target.targetTime)}`;
                return (
                  <div
                    key={target.id || index}
                    className="p-3.5 rounded-3 border border-slate-200 bg-white"
                    style={{ borderLeft: "4px solid #15803d" }}
                  >
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 mb-1">
                      Today&apos;s Target {index + 1} &bull; {timeWindow} ({formatReadableDate(target.targetDate)})
                    </div>
                    <div className="text-base font-bold text-slate-900 mb-2">
                      {target.title}
                    </div>

                    {resolved.length > 0 && (
                      <ul className="pl-5 mb-2 flex flex-col gap-1 text-xs sm:text-sm text-slate-700">
                        {resolved.map((tp) => (
                          <li key={tp.id}>
                            <strong>
                              {tp.subject} (Unit {tp.unitNumber}):
                            </strong>{" "}
                            {tp.text}
                          </li>
                        ))}
                      </ul>
                    )}

                    {target.customTopicsText && (
                      <div
                        className="p-2.5 rounded-2 bg-slate-50 text-xs text-slate-700 whitespace-pre-line"
                        style={{ borderLeft: "3px solid #15803d" }}
                      >
                        <strong className="text-emerald-800 block mb-0.5">
                          Your Study Notes:
                        </strong>
                        {target.customTopicsText}
                      </div>
                    )}
                  </div>
                );
              })
            )}

            <div className="p-3 rounded-3 bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-700">
              <strong>Celebrate Genuine Wins:</strong> Once you genuinely finish today&apos;s study session, open your Study Target Planner and mark your target completed!
            </div>

            <div className="text-center pt-1">
              <button
                type="button"
                className="btn contact-submit-green px-5 py-2 rounded-full text-xs sm:text-sm font-bold border-0"
                onClick={() => {
                  if (onOpenTargets) {
                    onOpenTargets();
                  } else {
                    onClose();
                  }
                }}
              >
                Open Today&apos;s Study Targets
              </button>
            </div>
          </div>

          <div className="p-3 bg-slate-50 border-t border-slate-200 text-center text-[11px] text-slate-500">
            NEET (UG) 2026 Syllabus Roadmap and Progress Tracker &bull; Made by artifexweb.in
          </div>
        </div>
      </div>
    </div>
  );
}

export default function TargetEmailSetup({
  currentUser = null,
  defaultStudentName = "Aspirant",
  emailConfig,
  targets,
  isSyncing,
  isSendingEmail,
  onSaveEmailConfig,
  onSyncNow,
  onSendReminderNow,
  onOpenPreview,
  onNotify,
}) {
  const [recipientEmail, setRecipientEmail] = useState(
    emailConfig.recipientEmail || currentUser?.email || "",
  );
  const [studentName, setStudentName] = useState(
    emailConfig.studentName ||
      (currentUser ? formatDoctorName(currentUser) : defaultStudentName),
  );
  const [appsScriptUrl, setAppsScriptUrl] = useState(
    emailConfig.appsScriptUrl || "",
  );
  const [showGuide, setShowGuide] = useState(
    !currentUser && (!emailConfig.appsScriptUrl || !emailConfig.recipientEmail),
  );
  const [copiedScript, setCopiedScript] = useState(false);

  const hasExpressMailer = Boolean(currentUser);
  const hasAppsScript = Boolean(
    emailConfig.recipientEmail && emailConfig.appsScriptUrl,
  );
  const isConfigured = hasExpressMailer || hasAppsScript;

  const todayStr = getLocalDateString();
  const tomorrowStr = addDaysToDateString(todayStr, 1);
  const tomorrowActiveCount = targets.filter(
    (t) =>
      t.status === "active" &&
      t.targetDate === tomorrowStr &&
      t.emailReminderEnabled !== false,
  ).length;
  const activeCount = targets.filter((t) => t.status === "active").length;
  const reminderEnabledCount = targets.filter(
    (t) => t.status === "active" && t.emailReminderEnabled !== false,
  ).length;

  function handleSaveSubmit(event) {
    event.preventDefault();
    const trimmedEmail = (recipientEmail || currentUser?.email || "").trim();
    const trimmedUrl = appsScriptUrl.trim();
    const trimmedName =
      studentName.trim() ||
      (currentUser ? formatDoctorName(currentUser) : defaultStudentName);

    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      onNotify("Please enter a valid email address for reminder emails.", "warning");
      return;
    }

    if (
      trimmedUrl &&
      !trimmedUrl.startsWith("https://script.google.com/")
    ) {
      onNotify(
        "The Google Apps Script Web App link should start with https://script.google.com/",
        "warning",
      );
      return;
    }

    const updated = {
      ...emailConfig,
      recipientEmail: trimmedEmail,
      studentName: trimmedName,
      appsScriptUrl: trimmedUrl,
    };
    onSaveEmailConfig(updated);
    if (trimmedUrl) {
      onSyncNow(updated);
    }
  }

  async function handleCopyScript() {
    try {
      await navigator.clipboard.writeText(appsScriptSource);
      setCopiedScript(true);
      onNotify("Google Apps Script code copied to your clipboard.", "success");
      window.setTimeout(() => setCopiedScript(false), 3000);
    } catch {
      onNotify(
        "Could not copy automatically. You can open google-apps-script/EmailReminder.gs in the project folder.",
        "warning",
      );
    }
  }

  return (
    <div className="card border rounded-4 shadow-sm p-3.5 sm:p-4 flex flex-col gap-3 min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-0.5">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{
                backgroundColor: isConfigured
                  ? "var(--color-success)"
                  : "var(--color-warning)",
              }}
              aria-hidden="true"
            />
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {hasExpressMailer
                ? "Automatic Morning Study Greeting"
                : "Morning Study Email Reminder Setup"}
            </span>
          </div>
          <p className="text-xs text-[var(--text-secondary)] mb-0 break-words">
            {hasExpressMailer
              ? `Active for ${formatDoctorName(currentUser)} (${currentUser.email}). Whenever you schedule a target for tomorrow or an upcoming date, an uplifting Good Morning email with every chapter and note is sent automatically at 07:00 AM IST on that morning.`
              : "Receive an uplifting Good Morning email with the National Testing Agency logo, your name, and scheduled study targets every morning on their target date."}
          </p>
        </div>

        <span
          className={`badge rounded-pill px-2.5 py-1 text-[11px] font-bold shrink-0 ${
            isConfigured
              ? "bg-success-subtle text-success-emphasis border border-success-subtle"
              : "bg-warning-subtle text-warning-emphasis border border-warning-subtle"
          }`}
        >
          {hasExpressMailer
            ? "Auto 07:00 AM Active"
            : hasAppsScript
              ? "Connected & Auto-Syncing"
              : "Setup Required"}
        </span>
      </div>

      {hasExpressMailer ? (
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1 border-t border-[var(--border-subtle)]">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
            <span className="badge rounded-pill bg-[var(--bg-subtle)] text-[var(--text-primary)] border border-[var(--border-subtle)] px-2.5 py-1">
              Scheduled for Tomorrow: {tomorrowActiveCount}
            </span>
            <span className="badge rounded-pill bg-[var(--bg-subtle)] text-[var(--text-primary)] border border-[var(--border-subtle)] px-2.5 py-1">
              Active Morning Reminders: {reminderEnabledCount}
            </span>
          </div>

          <button
            type="button"
            className="btn contact-submit-green btn-sm rounded-3 font-semibold"
            onClick={onOpenPreview}
          >
            Preview Good Morning Email
          </button>
        </div>
      ) : (
      <>
      <form onSubmit={handleSaveSubmit} className="flex flex-col gap-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="reminder-recipient-email"
              className="form-label text-xs font-bold mb-1"
            >
              Student Email Address
            </label>
            <input
              id="reminder-recipient-email"
              type="email"
              className="form-control form-control-sm"
              value={recipientEmail}
              onChange={(event) => setRecipientEmail(event.target.value)}
              placeholder={currentUser?.email || "student@example.com"}
              required
            />
          </div>

          <div>
            <label
              htmlFor="reminder-student-name"
              className="form-label text-xs font-bold mb-1"
            >
              Greeting Name in Email
            </label>
            <input
              id="reminder-student-name"
              type="text"
              className="form-control form-control-sm"
              value={studentName}
              onChange={(event) => setStudentName(event.target.value)}
              placeholder={
                currentUser ? formatDoctorName(currentUser) : "Dr. Full Name"
              }
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="reminder-apps-script-url"
            className="form-label text-xs font-bold mb-1"
          >
            Google Apps Script Web App Link
          </label>
          <input
            id="reminder-apps-script-url"
            type="url"
            className="form-control form-control-sm"
            value={appsScriptUrl}
            onChange={(event) => setAppsScriptUrl(event.target.value)}
            placeholder="https://script.google.com/macros/s/.../exec"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="submit"
            className="btn btn-primary btn-sm rounded-3 font-semibold"
            disabled={isSyncing}
          >
            {isSyncing ? "Syncing..." : "Save & Sync Targets"}
          </button>

          <button
            type="button"
            className="btn btn-success btn-sm rounded-3 font-semibold"
            disabled={!isConfigured || isSendingEmail || activeCount === 0}
            onClick={() => onSendReminderNow()}
          >
            {isSendingEmail
              ? "Sending Email..."
              : tomorrowActiveCount > 0
                ? `Send Tomorrow's Reminder Now (${tomorrowActiveCount})`
                : "Send Reminder Email Now"}
          </button>

          <button
            type="button"
            className="btn btn-outline-primary btn-sm rounded-3 font-semibold"
            onClick={onOpenPreview}
          >
            Preview Email Look
          </button>

          <button
            type="button"
            className="btn btn-link btn-sm text-xs font-semibold p-0 ms-auto"
            onClick={() => setShowGuide((prev) => !prev)}
          >
            {showGuide ? "Hide 2-Minute Setup Guide" : "Show 2-Minute Setup Guide"}
          </button>
        </div>

        {emailConfig.lastSyncedAt && (
          <p className="text-[11px] text-[var(--text-muted)] mb-0">
            Last synced for automatic morning reminders:{" "}
            {new Date(emailConfig.lastSyncedAt).toLocaleString("en-IN")}
          </p>
        )}
      </form>

      {showGuide && (
        <div className="p-3 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col gap-2 text-xs text-[var(--text-secondary)] break-words overflow-x-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-[var(--text-primary)]">
              Free Setup Using Google Sheets + Gmail (One-Time Setup)
            </strong>
            <button
              type="button"
              className="btn btn-outline-primary btn-sm rounded-pill px-3 py-1 text-xs font-bold"
              onClick={handleCopyScript}
            >
              {copiedScript ? "Copied Script Code" : "Copy Google Apps Script Code"}
            </button>
          </div>
          <ol className="mb-0 pl-4 flex flex-col gap-1.5 leading-relaxed">
            <li>
              Open <a href="https://sheets.new" target="_blank" rel="noopener noreferrer" className="font-semibold text-[var(--color-primary)]">sheets.new</a> while signed in to your Gmail account and name the sheet <strong>NEET 2026 Targets</strong>.
            </li>
            <li>
              Click <strong>Extensions &rarr; Apps Script</strong>, delete the starter lines, click <strong>Copy Google Apps Script Code</strong> above, paste it inside, and press Save.
            </li>
            <li>
              Click <strong>Deploy &rarr; New deployment</strong>, pick type <strong>Web app</strong>, set <strong>Execute as: Me</strong> and <strong>Who has access: Anyone</strong>, authorize Gmail permissions once, and copy the Web app address ending in <code>/exec</code>.
            </li>
            <li>
              Paste that address above and click <strong>Save &amp; Sync Targets</strong>.
            </li>
            <li>
              For automatic morning reminders every day when you schedule targets for tomorrow: in Apps Script click <strong>Triggers (clock icon) &rarr; Add Trigger</strong>, choose function <strong>sendDailyMorningReminders</strong>, event source <strong>Time-driven</strong>, type <strong>Day timer</strong>, and pick <strong>7am to 8am</strong> (or your preferred morning time).
            </li>
          </ol>
        </div>
      )}
      </>
      )}
    </div>
  );
}
