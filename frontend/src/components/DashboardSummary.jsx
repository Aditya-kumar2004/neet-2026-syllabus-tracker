import { useState } from "react";
import { calculateExamCountdown } from "../utils/progress";
import AlarmClockCard from "./AlarmClockCard";
import TestMarksTracker from "./TestMarksTracker";

function CircularRing({ exactPercent, roundedPercent, subjectSlug, subjectName }) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (exactPercent / 100) * circumference;

  return (
    <div
      className={`ring-wrapper ring-${subjectSlug}`}
      role="progressbar"
      aria-label={`${subjectName} completion progress`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={roundedPercent}
    >
      <svg className="progress-ring-svg" viewBox="0 0 84 84" aria-hidden="true">
        <circle className="progress-ring-bg" cx="42" cy="42" r={radius} />
        <circle
          className="progress-ring-fill"
          cx="42"
          cy="42"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <span className="progress-ring-label">{roundedPercent}%</span>
    </div>
  );
}

export default function DashboardSummary({
  studentName = "Aspirant",
  overall,
  subjects,
  nextIncompleteTopic,
  examDate,
  onSaveExamDate,
  onSelectSubject,
  onContinueNextTopic,
  storageAvailable,
  testRecords,
  isTestFormOpen,
  onToggleTestForm,
  onSaveTestRecord,
  onDeleteTestRecord,
  onOpenOnlineTests,
  onlineTestsCount = 0,
  onlineAttemptsCount = 0,
}) {
  const [howToUseOpen, setHowToUseOpen] = useState(false);
  const [isEditingExamDate, setIsEditingExamDate] = useState(false);
  const [draftDate, setDraftDate] = useState(examDate || "");

  const countdown = calculateExamCountdown(examDate);
  const isWholeSyllabusComplete =
    overall.totalTopics > 0 && overall.completedTopics === overall.totalTopics;

  function handleOpenDateEditor() {
    setDraftDate(examDate || "");
    setIsEditingExamDate(true);
  }

  function handleDateSubmit(event) {
    event.preventDefault();
    onSaveExamDate(draftDate);
    setIsEditingExamDate(false);
  }

  function handleClearDate() {
    setDraftDate("");
    onSaveExamDate("");
    setIsEditingExamDate(false);
  }

  return (
    <section
      className="dashboard-section mb-5"
      aria-label="Study dashboard overview"
    >
      <div className="tracker-container">
        {!storageAvailable && (
          <div
            className="alert alert-warning d-flex align-items-start gap-3 rounded-4 shadow-sm mb-4"
            role="alert"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="shrink-0 mt-0.5"
              aria-hidden="true"
            >
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
            </svg>
            <p className="mb-0 text-sm">
              Browser local storage is not available right now, such as in private browsing mode. You can still use the tracker during this visit, but your progress will not be saved after you close this page.
            </p>
          </div>
        )}

        {isWholeSyllabusComplete && (
          <div
            className="alert alert-success d-flex align-items-start gap-3 rounded-4 shadow-sm mb-4"
            role="status"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="shrink-0 mt-0.5"
              aria-hidden="true"
            >
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
            <div>
              <h2 className="text-lg font-bold mb-1">
                Congratulations, {studentName}! Full Syllabus Completed
              </h2>
              <p className="mb-0 text-sm">
                You have completed all {overall.totalTopics} topics across all {overall.totalUnits} units in Physics, Chemistry, and Biology. Keep revising to stay confident for the examination.
              </p>
            </div>
          </div>
        )}

        <div className="mb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm rounded-3 d-inline-flex align-items-center gap-2 font-semibold"
              aria-expanded={howToUseOpen}
              aria-controls="how-to-use-panel"
              onClick={() => setHowToUseOpen((prev) => !prev)}
            >
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                <path d="M12 17h.01" />
              </svg>
              <span>How to use this tracker</span>
              <svg
                width="16"
                height="16"
                className={`chevron-icon ${howToUseOpen ? "is-open" : ""}`}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>

            {!countdown && !isEditingExamDate && (
              <button
                type="button"
                className="btn btn-outline-primary btn-sm rounded-3 d-inline-flex align-items-center gap-2 font-semibold"
                onClick={handleOpenDateEditor}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
                  <line x1="16" x2="16" y1="2" y2="6" />
                  <line x1="8" x2="8" y1="2" y2="6" />
                  <line x1="3" x2="21" y1="10" y2="10" />
                </svg>
                <span>Set examination date</span>
              </button>
            )}
          </div>

          {howToUseOpen && (
            <div
              id="how-to-use-panel"
              className="card border rounded-4 shadow-sm p-3 sm:p-4 mt-3"
            >
              <ul className="mb-0 pl-5 flex flex-col gap-2 text-sm text-[var(--text-secondary)]">
                <li>
                  Tick the <strong className="text-[var(--text-primary)]">Completed</strong> checkbox when you finish studying a topic. Your unit, subject, and overall percentages update automatically.
                </li>
                <li>
                  Tick the <strong className="text-[var(--text-primary)]">Revised</strong> checkbox after your second pass of a topic. Revision progress is tracked separately so your main study score stays accurate.
                </li>
                <li>
                  Use search, filters, backup export or import, and print tools anytime. Everything saves automatically inside this browser.
                </li>
              </ul>
            </div>
          )}

          {isEditingExamDate && (
            <form
              className="card border border-primary-subtle rounded-4 shadow-sm p-3 sm:p-4 mt-3 d-flex flex-row flex-wrap align-items-center justify-content-between gap-3"
              onSubmit={handleDateSubmit}
            >
              <label
                htmlFor="exam-date-input"
                className="font-semibold text-sm text-[var(--text-primary)] mb-0"
              >
                Choose your examination date:
              </label>
              <div className="d-flex flex-wrap align-items-center gap-2">
                <input
                  id="exam-date-input"
                  type="date"
                  className="form-control form-control-sm w-auto"
                  value={draftDate}
                  onChange={(event) => setDraftDate(event.target.value)}
                />
                <button type="submit" className="btn btn-primary btn-sm">
                  Save date
                </button>
                {examDate && (
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={handleClearDate}
                  >
                    Remove countdown
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-link btn-sm text-decoration-none"
                  onClick={() => setIsEditingExamDate(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-4 mb-4">
          {subjects.map((subj) => (
            <button
              key={subj.subject}
              type="button"
              className={`subject-summary-card subject-card-${subj.slug} w-full text-left p-3.5 sm:p-4 flex items-center gap-3 sm:gap-4 cursor-pointer`}
              onClick={() => onSelectSubject(subj.subject)}
              aria-label={`Open ${subj.subject} roadmap. ${subj.completedTopics} of ${subj.totalTopics} topics completed, ${subj.completedUnits} of ${subj.totalUnits} units completed.`}
            >
              <CircularRing
                exactPercent={subj.exactPercent}
                roundedPercent={subj.completedPercent}
                subjectSlug={subj.slug}
                subjectName={subj.subject}
              />
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 mb-1">
                  <h2
                    className="text-lg sm:text-xl font-bold mb-0"
                    style={{ color: `var(--color-${subj.slug}-ink)` }}
                  >
                    {subj.subject}
                  </h2>
                  <span className="text-xs font-semibold text-[var(--text-muted)] whitespace-nowrap">
                    Open roadmap &rarr;
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[var(--text-primary)] mb-0.5">
                  <strong>{subj.completedTopics}</strong> of{" "}
                  <strong>{subj.totalTopics}</strong> topics completed
                </p>
                <p className="text-xs font-medium text-[var(--text-secondary)] mb-1">
                  {subj.completedUnits} of {subj.totalUnits} units completed
                </p>
                <span
                  className="badge rounded-pill font-semibold text-[11px] px-2.5 py-1 whitespace-normal text-left leading-snug"
                  style={{
                    backgroundColor: `var(--color-${subj.slug}-soft)`,
                    color: `var(--color-${subj.slug}-ink)`,
                    border: `1px solid var(--color-${subj.slug}-border)`,
                  }}
                >
                  Revision: {subj.revisedTopics} of {subj.totalTopics} revised
                </span>
              </div>
            </button>
          ))}
        </div>

        <div
          className={`grid gap-4 mb-4 ${
            countdown ? "grid-cols-1 lg:grid-cols-[2fr_1fr]" : "grid-cols-1"
          }`}
        >
          <div className="card border rounded-4 shadow-sm p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Next up to study
              </span>
              {nextIncompleteTopic && (
                <span
                  className="badge rounded-pill font-bold px-3 py-1"
                  style={{
                    backgroundColor: `var(--color-${nextIncompleteTopic.subjectSlug}-soft)`,
                    color: `var(--color-${nextIncompleteTopic.subjectSlug}-ink)`,
                    border: `1px solid var(--color-${nextIncompleteTopic.subjectSlug}-border)`,
                  }}
                >
                  {nextIncompleteTopic.subject} &middot; Unit{" "}
                  {nextIncompleteTopic.unitNumber}
                </span>
              )}
            </div>

            {nextIncompleteTopic ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    {nextIncompleteTopic.unitTitle}
                  </p>
                  <p className="text-base font-semibold text-[var(--text-primary)] mb-0">
                    {nextIncompleteTopic.topicText}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-primary px-4 py-2 rounded-3 font-semibold shrink-0"
                  onClick={() => onContinueNextTopic(nextIncompleteTopic)}
                >
                  Continue
                </button>
              </div>
            ) : (
              <p className="text-sm font-semibold text-[var(--color-success)] mb-0">
                Every topic in the syllabus is completed. Great job, {studentName}!
              </p>
            )}
          </div>

          {countdown && (
            <div className="card border border-primary-subtle rounded-4 shadow-sm p-4">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Days to examination
                </span>
                <button
                  type="button"
                  className="btn btn-link btn-sm p-0 text-xs font-semibold"
                  onClick={handleOpenDateEditor}
                >
                  Change date
                </button>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-[var(--color-primary)] tabular-nums">
                  {countdown.daysRemaining >= 0 ? countdown.daysRemaining : 0}
                </span>
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  {countdown.daysRemaining === 1
                    ? "day remaining"
                    : countdown.daysRemaining === 0
                      ? "examination day is today"
                      : countdown.daysRemaining < 0
                        ? "examination date has passed"
                        : "days remaining"}
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-1 mb-0">
                Target date: {countdown.formattedDate}
              </p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <AlarmClockCard
            studentName={studentName}
            onOpenTestGiven={() => {
              onToggleTestForm(true);
              window.setTimeout(() => {
                const el = document.getElementById("test-marks-tracker");
                if (el) {
                  el.scrollIntoView({ behavior: "smooth", block: "center" });
                }
              }, 60);
            }}
          />

          <TestMarksTracker
            testRecords={testRecords}
            isFormOpen={isTestFormOpen}
            onToggleForm={onToggleTestForm}
            onSaveTestRecord={onSaveTestRecord}
            onDeleteTestRecord={onDeleteTestRecord}
            onOpenOnlineTests={onOpenOnlineTests}
            onlineTestsCount={onlineTestsCount}
            onlineAttemptsCount={onlineAttemptsCount}
          />
        </div>
      </div>
    </section>
  );
}
