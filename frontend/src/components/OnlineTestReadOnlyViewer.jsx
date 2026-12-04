import { useEffect, useState } from "react";
import { getRoundedPercent } from "../utils/progress";
import {
  formatTestDuration,
  getOptionLetter,
  getSubjectThemeStyle,
} from "../utils/testQuestionsParser";

function formatSubmittedAt(isoStr) {
  if (!isoStr) return "—";
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return isoStr;
  return dt.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function OnlineTestReadOnlyViewer({
  attempt,
  questionResults = [],
  studentLabel = "",
  onClose,
}) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [viewMode, setViewMode] = useState("single"); // "single" | "all"
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);

  useEffect(() => {
    if (typeof document === "undefined") {
      return undefined;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function handleEsc(e) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.body.style.overflow = prevOverflow || "";
      window.removeEventListener("keydown", handleEsc);
    };
  }, [onClose]);

  const subjectTheme = getSubjectThemeStyle(attempt?.subject);
  const pct = getRoundedPercent(attempt?.score || 0, attempt?.maxScore || 0);
  const activeItem = questionResults[currentIdx] || null;

  function renderLockedQuestionCard(qr, qIndex) {
    const selectedLetter =
      qr.selectedOption !== null && qr.selectedOption !== undefined
        ? getOptionLetter(qr.selectedOption)
        : null;
    const correctLetter = getOptionLetter(qr.correctOption);

    return (
      <div key={qr.id} className="flex flex-col gap-4 text-left">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-subtle)]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge rounded-pill bg-primary text-white px-3 py-1 text-xs font-extrabold">
              Question {qIndex + 1} of {questionResults.length}
            </span>
            <span className="text-[11px] font-semibold text-[var(--text-muted)]">
              +{attempt?.marksPerCorrect || 4} / -{attempt?.negativeMarks ?? 1}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {selectedLetter ? (
              <span className="badge rounded-pill bg-primary-subtle text-primary-emphasis border border-primary-subtle text-[10.5px] font-bold">
                Your Selection: Option {selectedLetter}
              </span>
            ) : (
              <span className="badge rounded-pill bg-secondary-subtle text-secondary-emphasis border border-secondary-subtle text-[10.5px] font-bold">
                Not Attempted
              </span>
            )}
            <span
              className={`badge rounded-pill border text-[10.5px] font-bold ${
                qr.status === "correct"
                  ? "bg-success-subtle text-success-emphasis border-success-subtle"
                  : qr.status === "wrong"
                    ? "bg-danger-subtle text-danger-emphasis border-danger-subtle"
                    : "bg-secondary-subtle text-secondary-emphasis border-secondary-subtle"
              }`}
            >
              {qr.status === "correct"
                ? `Correct (+${attempt?.marksPerCorrect || 4})`
                : qr.status === "wrong"
                  ? `Wrong (-${attempt?.negativeMarks ?? 1})`
                  : `Correct Answer: Option ${correctLetter}`}
            </span>
          </div>
        </div>

        <div className="text-sm sm:text-base font-bold text-[var(--text-primary)] leading-relaxed whitespace-pre-line break-words">
          {qr.question}
        </div>

        {/* Non-editable locked options */}
        <div
          className="flex flex-col gap-2.5"
          role="list"
          aria-label={`Locked options for question ${qIndex + 1}`}
        >
          {qr.options.map((optText, optIdx) => {
            const letter = getOptionLetter(optIdx);
            const isSelected = qr.selectedOption === optIdx;
            const isCorrect = qr.correctOption === optIdx;

            let cardCls =
              "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] opacity-90";
            let badgeCls =
              "bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-strong)]";

            if (isSelected && isCorrect) {
              cardCls = "border-success bg-success-subtle/60 shadow-xs";
              badgeCls = "bg-success text-white";
            } else if (isSelected && !isCorrect) {
              cardCls = "border-danger bg-danger-subtle/60 shadow-xs";
              badgeCls = "bg-danger text-white";
            } else if (isCorrect) {
              cardCls = "border-success bg-success-subtle/35";
              badgeCls = "bg-success text-white";
            }

            return (
              <div
                key={letter}
                role="listitem"
                aria-disabled="true"
                className={`w-full text-left p-3 sm:p-3.5 rounded-4 border flex items-start justify-between gap-3 cursor-not-allowed select-text ${cardCls}`}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${badgeCls}`}
                  >
                    {letter}
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] pt-0.5 break-words">
                    {optText}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1 shrink-0 pt-0.5">
                  {isSelected && (
                    <span
                      className={`badge rounded-pill text-[10px] font-bold ${
                        isCorrect
                          ? "bg-success text-white"
                          : "bg-danger text-white"
                      }`}
                    >
                      Your Choice
                    </span>
                  )}
                  {isCorrect && (
                    <span className="badge rounded-pill bg-success-subtle text-success-emphasis border border-success-subtle text-[10px] font-bold">
                      Correct Answer
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {qr.explanation && (
          <div className="p-3 rounded-3 border border-primary-subtle bg-[var(--color-primary-soft)] text-xs text-[var(--text-primary)]">
            <strong className="text-[var(--color-primary)]">Explanation: </strong>
            {qr.explanation}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[1100] h-[100dvh] w-screen overflow-hidden bg-[var(--bg-page)] flex flex-col text-left"
      role="dialog"
      aria-modal="true"
      aria-label="Submitted Topic Test Read-Only View"
    >
      {/* Fixed Header */}
      <header className="shrink-0 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shadow-xs">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
            {studentLabel && (
              <span className="badge rounded-pill bg-primary-subtle text-primary-emphasis border border-primary-subtle text-[10px] font-extrabold">
                Student: {studentLabel}
              </span>
            )}
            <span
              className="badge rounded-pill px-2 py-0.5 text-[10px] font-bold"
              style={{
                backgroundColor: subjectTheme.soft,
                color: subjectTheme.ink,
                border: `1px solid ${subjectTheme.border}`,
              }}
            >
              {attempt?.subject}
            </span>
            <span className="text-[11px] font-bold text-[var(--color-primary)] break-words">
              {attempt?.chapterName}
            </span>
            <span className="badge rounded-pill bg-secondary-subtle text-secondary-emphasis border border-secondary-subtle text-[10px] font-extrabold">
              Submitted · Locked (Read-Only)
            </span>
          </div>
          <h1 className="text-sm sm:text-base font-extrabold text-[var(--text-primary)] mb-0 truncate">
            {attempt?.testTitle}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="badge rounded-pill bg-success text-white px-3 py-1.5 text-xs font-extrabold tabular-nums">
            Marks: {attempt?.score} / {attempt?.maxScore} ({pct}%)
          </span>

          <button
            type="button"
            className="btn btn-outline-primary btn-sm rounded-pill px-3 py-1.5 text-xs font-bold"
            onClick={() => setViewMode((m) => (m === "single" ? "all" : "single"))}
          >
            {viewMode === "single" ? "View All Questions" : "One-by-One View"}
          </button>

          <button
            type="button"
            className="btn btn-outline-secondary btn-sm rounded-pill px-3.5 py-1.5 text-xs font-bold"
            onClick={onClose}
          >
            &larr; Back to Tests
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 p-2.5 sm:p-4 grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)] md:grid-rows-1 md:grid-cols-[260px_minmax(0,1fr)] lg:grid-cols-[296px_minmax(0,1fr)] gap-3 sm:gap-4 overflow-hidden">
        {/* LEFT SIDEBAR: Attempt Summary & Locked Palette */}
        <aside className="min-h-0 flex flex-col gap-2.5 overflow-hidden">
          <div className="shrink-0 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-4 shadow-xs p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--color-primary)]">
                Submission Locked
              </span>
              <span className="text-[11px] font-bold text-[var(--text-muted)]">
                {formatTestDuration(attempt?.timeTakenSeconds)}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)] mb-0 leading-snug">
              Submitted {formatSubmittedAt(attempt?.submittedAt)}. Retakes and answer changes are disabled.
            </p>
            <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
              <div className="p-1.5 rounded-3 bg-success-subtle text-success-emphasis font-bold">
                Right: {attempt?.correctCount || 0}
              </div>
              <div className="p-1.5 rounded-3 bg-danger-subtle text-danger-emphasis font-bold">
                Wrong: {attempt?.wrongCount || 0}
              </div>
              <div className="p-1.5 rounded-3 bg-secondary-subtle text-secondary-emphasis font-bold">
                Skip: {attempt?.unattemptedCount || 0}
              </div>
            </div>
            {viewMode === "single" && questionResults.length > 0 && (
              <button
                type="button"
                className="btn btn-outline-primary btn-sm rounded-3 text-[11px] font-bold md:hidden"
                onClick={() => setMobilePaletteOpen((p) => !p)}
              >
                {mobilePaletteOpen ? "Hide Question Palette" : "Show Question Palette"}
              </button>
            )}
          </div>

          {viewMode === "single" && questionResults.length > 0 && (
            <div
              className={`bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-4 shadow-xs p-3 flex-col gap-2.5 overflow-hidden ${
                mobilePaletteOpen
                  ? "flex max-h-[30dvh] md:max-h-none md:flex-1 md:min-h-0"
                  : "hidden md:flex md:flex-1 md:min-h-0"
              }`}
            >
              <div className="shrink-0 flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-primary)]">
                  Question Palette
                </span>
                <span className="text-[11px] font-bold text-[var(--text-muted)]">
                  Read-Only
                </span>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-5 sm:grid-cols-6 md:grid-cols-5 gap-2 p-0.5 content-start">
                {questionResults.map((qr, idx) => {
                  const isCurr = idx === currentIdx;
                  let tileCls =
                    "bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-strong)]";
                  if (qr.status === "correct") {
                    tileCls = "bg-success text-white border-success";
                  } else if (qr.status === "wrong") {
                    tileCls = "bg-danger text-white border-danger";
                  }
                  return (
                    <button
                      key={qr.id}
                      type="button"
                      onClick={() => {
                        setCurrentIdx(idx);
                        setMobilePaletteOpen(false);
                      }}
                      className={`h-9 w-full rounded-3 border-2 font-extrabold text-xs flex items-center justify-center ${tileCls} ${
                        isCurr ? "outline outline-2 outline-primary outline-offset-1 shadow-xs" : ""
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </aside>

        {/* RIGHT STAGE: READ-ONLY QUESTION & SELECTED OPTION VIEWER */}
        <div className="min-h-0 flex flex-col bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-4 shadow-sm overflow-hidden min-w-0">
          {questionResults.length === 0 ? (
            <div className="p-6 text-center text-xs sm:text-sm text-[var(--text-muted)] m-auto">
              Question paper details are unavailable (this test may have been removed by Admin).
            </div>
          ) : viewMode === "all" ? (
            <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-5 flex flex-col gap-6">
              {questionResults.map((qr, idx) => renderLockedQuestionCard(qr, idx))}
            </div>
          ) : (
            activeItem && (
              <>
                <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-5">
                  {renderLockedQuestionCard(activeItem, currentIdx)}
                </div>

                <div className="shrink-0 px-3.5 sm:px-5 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm rounded-3 font-bold px-3.5 py-2 text-xs"
                    disabled={currentIdx === 0}
                    onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  >
                    &larr; Previous Question
                  </button>

                  <span className="text-[11px] font-bold text-[var(--text-muted)]">
                    Locked Read-Only View
                  </span>

                  {currentIdx < questionResults.length - 1 ? (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm rounded-3 font-bold px-3.5 py-2 text-xs"
                      onClick={() =>
                        setCurrentIdx((i) => Math.min(questionResults.length - 1, i + 1))
                      }
                    >
                      Next Question &rarr;
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-outline-primary btn-sm rounded-3 font-bold px-3.5 py-2 text-xs"
                      onClick={onClose}
                    >
                      Close Review
                    </button>
                  )}
                </div>
              </>
            )
          )}
        </div>
      </div>
    </div>
  );
}
