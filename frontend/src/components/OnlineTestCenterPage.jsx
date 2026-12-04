import { useEffect, useMemo, useState } from "react";
import { testsApi } from "../utils/apiClient";
import { getRoundedPercent } from "../utils/progress";
import {
  detectExamDeviceRestriction,
  formatTestDuration,
  getOptionLetter,
  getSubjectThemeStyle,
} from "../utils/testQuestionsParser";
import OnlineTestRunner from "./OnlineTestRunner";
import OnlineTestReadOnlyViewer from "./OnlineTestReadOnlyViewer";
import TestMarksTracker from "./TestMarksTracker";

function formatAttemptTimestamp(isoStr) {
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

export default function OnlineTestCenterPage({
  authToken,
  currentUser,
  onlineTests = [],
  onlineAttempts = [],
  testsLoading = false,
  onRefreshTests,
  onNotify,
  // Manual mock test log props (kept synced on Test Results page too)
  testRecords = [],
  isTestFormOpen = false,
  onToggleTestForm,
  onSaveTestRecord,
  onDeleteTestRecord,
}) {
  const [innerTab, setInnerTab] = useState("available"); // "available" | "results"
  const [subjectFilter, setSubjectFilter] = useState("All");
  const [searchText, setSearchText] = useState("");

  const [startingTestId, setStartingTestId] = useState(null);
  const [activeExamPaper, setActiveExamPaper] = useState(null);
  const [lockedPaperData, setLockedPaperData] = useState(null);
  const [laptopOnlyModalTest, setLaptopOnlyModalTest] = useState(null);
  const [deviceRestriction, setDeviceRestriction] = useState(() =>
    detectExamDeviceRestriction(),
  );

  useEffect(() => {
    function handleResize() {
      setDeviceRestriction(detectExamDeviceRestriction());
    }
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const [reviewAttemptId, setReviewAttemptId] = useState(null);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewDetail, setReviewDetail] = useState(null);

  const filteredTests = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return onlineTests.filter((t) => {
      if (subjectFilter !== "All" && t.subject !== subjectFilter) {
        return false;
      }
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.chapterName.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q)
      );
    });
  }, [onlineTests, subjectFilter, searchText]);

  const resultsOverview = useMemo(() => {
    if (onlineAttempts.length === 0) {
      return { totalGiven: 0, avgPercent: 0, bestAttempt: null };
    }
    const avgPercent = Math.round(
      onlineAttempts.reduce(
        (sum, att) => sum + getRoundedPercent(att.score, att.maxScore),
        0,
      ) / onlineAttempts.length,
    );
    const bestAttempt = onlineAttempts.reduce((best, curr) => {
      const currPct = getRoundedPercent(curr.score, curr.maxScore);
      const bestPct = getRoundedPercent(best.score, best.maxScore);
      return currPct > bestPct ? curr : best;
    }, onlineAttempts[0]);
    return {
      totalGiven: onlineAttempts.length,
      avgPercent,
      bestAttempt,
    };
  }, [onlineAttempts]);

  async function handleOpenSubmittedPaper(attemptId, loadingKey = attemptId) {
    setStartingTestId(loadingKey);
    try {
      const res = await testsApi.getAttemptDetail(authToken, attemptId);
      setLockedPaperData({
        attempt: res.attempt,
        questionResults: Array.isArray(res.questionResults) ? res.questionResults : [],
      });
    } catch (err) {
      onNotify(err.message || "Could not open submitted test paper.", "error");
    } finally {
      setStartingTestId(null);
    }
  }

  async function handleLaunchTest(testItem) {
    if (testItem.latestAttempt?.id) {
      await handleOpenSubmittedPaper(testItem.latestAttempt.id, testItem.id);
      return;
    }
    const check = detectExamDeviceRestriction();
    setDeviceRestriction(check);
    if (check.blocked) {
      setLaptopOnlyModalTest(testItem);
      return;
    }
    setStartingTestId(testItem.id);
    try {
      const res = await testsApi.startTest(authToken, testItem.id);
      if (!res.test || !Array.isArray(res.test.questions) || res.test.questions.length === 0) {
        onNotify("This test paper does not have questions yet.", "warning");
        return;
      }
      setActiveExamPaper(res.test);
    } catch (err) {
      if (err?.data?.code === "ALREADY_SUBMITTED" && err?.data?.attemptId) {
        if (onRefreshTests) {
          onRefreshTests();
        }
        await handleOpenSubmittedPaper(err.data.attemptId, testItem.id);
        return;
      }
      onNotify(err.message || "Could not start this test right now.", "error");
    } finally {
      setStartingTestId(null);
    }
  }

  async function handleOpenAttemptReview(attempt) {
    if (reviewAttemptId === attempt.id) {
      setReviewAttemptId(null);
      setReviewDetail(null);
      return;
    }
    setReviewAttemptId(attempt.id);
    setReviewLoading(true);
    setReviewDetail(null);
    try {
      const res = await testsApi.getAttemptDetail(authToken, attempt.id);
      setReviewDetail(res);
    } catch (err) {
      onNotify(err.message || "Could not load answer review.", "error");
    } finally {
      setReviewLoading(false);
    }
  }

  // If viewing an already-submitted test in locked read-only mode
  if (lockedPaperData) {
    return (
      <OnlineTestReadOnlyViewer
        attempt={lockedPaperData.attempt}
        questionResults={lockedPaperData.questionResults}
        onClose={() => setLockedPaperData(null)}
      />
    );
  }

  // If a student has an active test open (camera setup, running exam, or post-submit receipt), show the Runner
  if (activeExamPaper) {
    return (
      <OnlineTestRunner
        key={activeExamPaper.id}
        authToken={authToken}
        currentUser={currentUser}
        testPaper={activeExamPaper}
        onCancel={() => {
          setActiveExamPaper(null);
          if (onRefreshTests) {
            onRefreshTests();
          }
        }}
        onCompleted={() => {
          if (onRefreshTests) {
            onRefreshTests();
          }
        }}
        onGoToResults={() => {
          setActiveExamPaper(null);
          setInnerTab("results");
          if (onRefreshTests) {
            onRefreshTests();
          }
        }}
        onNotify={onNotify}
      />
    );
  }

  return (
    <div className="tracker-container flex flex-col gap-5">
      {/* Header Card */}
      <section className="card border rounded-4 shadow-sm p-4 sm:p-5 flex flex-col gap-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="min-w-0 flex-1">
            <span className="badge rounded-pill bg-[var(--color-primary-soft)] text-[var(--color-primary)] border border-[var(--color-primary-border)] text-[11px] font-extrabold uppercase tracking-wider mb-1.5">
              Live Camera Proctored MCQ Tests
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--text-primary)] mb-1">
              Topic Tests &amp; Test Result Page
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-0">
              Attempt chapter-wise NEET MCQ tests with live front camera proctoring (one submission per test). Upon submission, your evaluated marks are sent to{" "}
              <strong className="break-words">{currentUser?.email}</strong> and saved here under{" "}
              <strong>Test Result Page</strong> with the chapter name.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:inline-flex gap-2 shrink-0">
            <button
              type="button"
              className={`btn btn-sm rounded-pill px-3.5 py-2 text-xs font-bold ${
                innerTab === "available" ? "btn-primary shadow-xs" : "btn-outline-secondary"
              }`}
              onClick={() => setInnerTab("available")}
            >
              Topic Tests ({onlineTests.length})
            </button>
            <button
              type="button"
              className={`btn btn-sm rounded-pill px-3.5 py-2 text-xs font-bold ${
                innerTab === "results" ? "btn-primary shadow-xs" : "btn-outline-secondary"
              }`}
              onClick={() => setInnerTab("results")}
            >
              Test Results ({onlineAttempts.length + testRecords.length})
            </button>
          </div>
        </div>
      </section>

      {/* VIEW 1: AVAILABLE TOPIC MCQ TESTS */}
      {innerTab === "available" && (
        <section className="card border rounded-4 shadow-sm p-3.5 sm:p-4 flex flex-col gap-4">
          {deviceRestriction.blocked && (
            <div className="p-3.5 rounded-4 border border-warning-subtle bg-warning-subtle text-warning-emphasis flex items-start gap-3">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                className="shrink-0 mt-0.5"
                aria-hidden="true"
              >
                <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                <line x1="8" y1="21" x2="16" y2="21" />
                <line x1="12" y1="17" x2="12" y2="21" />
              </svg>
              <div className="text-xs sm:text-sm min-w-0">
                <strong className="block">{deviceRestriction.title}</strong>
                <span>{deviceRestriction.message}</span>
              </div>
            </div>
          )}

          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {["All", "Physics", "Chemistry", "Biology", "Full Mock"].map((subj) => (
                <button
                  key={subj}
                  type="button"
                  className={`btn btn-sm rounded-pill px-3 py-1 text-xs font-bold ${
                    subjectFilter === subj ? "btn-primary" : "btn-outline-secondary"
                  }`}
                  onClick={() => setSubjectFilter(subj)}
                >
                  {subj}
                </button>
              ))}
            </div>

            <input
              type="search"
              className="form-control form-control-sm w-full md:w-64"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search test or chapter name..."
            />
          </div>

          {testsLoading ? (
            <div className="py-10 text-center flex flex-col items-center gap-2">
              <div className="spinner-border spinner-border-sm text-primary" role="status" />
              <p className="text-xs text-[var(--text-secondary)] mb-0">
                Loading available topic tests...
              </p>
            </div>
          ) : filteredTests.length === 0 ? (
            <div className="p-6 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-center flex flex-col items-center gap-2">
              <p className="text-sm font-bold text-[var(--text-primary)] mb-0">
                {onlineTests.length === 0
                  ? "No topic tests published yet."
                  : "No tests match your selected filter."}
              </p>
              <p className="text-xs text-[var(--text-secondary)] mb-0 max-w-md">
                {onlineTests.length === 0
                  ? "Once the Admin publishes a chapter MCQ question paper, it will appear right here ready for your proctored test."
                  : "Try clearing the search box or switching subject filters."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredTests.map((t) => {
                const theme = getSubjectThemeStyle(t.subject);
                const maxMarks = t.questionCount * t.marksPerCorrect;
                return (
                  <article
                    key={t.id}
                    className="p-4 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col justify-between gap-3 min-w-0"
                    style={{ borderTop: `3px solid ${theme.accent}` }}
                  >
                    <div className="flex flex-col gap-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className="badge rounded-pill px-2.5 py-1 text-[10.5px] font-bold"
                          style={{
                            backgroundColor: theme.soft,
                            color: theme.ink,
                            border: `1px solid ${theme.border}`,
                          }}
                        >
                          {t.subject}
                        </span>
                        {t.latestAttempt && (
                          <span className="badge rounded-pill bg-success-subtle text-success-emphasis border border-success-subtle text-[10.5px] font-bold">
                            Submitted &bull; {t.latestAttempt.score}/{t.latestAttempt.maxScore}
                          </span>
                        )}
                      </div>

                      <div>
                        <h2 className="text-base font-extrabold text-[var(--text-primary)] mb-0.5 break-words">
                          {t.title}
                        </h2>
                        <div className="text-xs font-semibold text-[var(--color-primary)] break-words">
                          Chapter: {t.chapterName}
                        </div>
                      </div>

                      {t.description && (
                        <p className="text-xs text-[var(--text-secondary)] mb-0 break-words">
                          {t.description}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col gap-2.5 pt-2 border-t border-[var(--border-subtle)]">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-[var(--text-secondary)]">
                        <span>{t.questionCount} MCQs</span>
                        <span>&bull; {maxMarks} Marks</span>
                        <span>&bull; {t.durationMinutes} Min</span>
                        <span>&bull; +{t.marksPerCorrect}/-{t.negativeMarks}</span>
                      </div>

                      {t.latestAttempt ? (
                        <button
                          type="button"
                          className="btn btn-outline-primary btn-sm rounded-3 text-xs font-bold w-full py-2"
                          disabled={startingTestId === t.id}
                          onClick={() => handleLaunchTest(t)}
                        >
                          {startingTestId === t.id
                            ? "Opening Submitted Paper..."
                            : "View Submitted Test (Read-Only)"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={`btn btn-sm rounded-3 text-xs font-bold w-full py-2 ${
                            deviceRestriction.blocked
                              ? "btn-warning text-dark"
                              : "contact-submit-green"
                          }`}
                          disabled={startingTestId === t.id}
                          onClick={() => handleLaunchTest(t)}
                        >
                          {startingTestId === t.id
                            ? "Loading Question Paper..."
                            : deviceRestriction.blocked
                              ? "Please Give Exam From Laptop"
                              : "Start Test (Camera On)"}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* VIEW 2: USER TEST RESULT PAGE (SAVED TOPIC TESTS WITH CHAPTER NAME + MANUAL LOGS) */}
      {innerTab === "results" && (
        <div className="flex flex-col gap-5">
          <section className="card border rounded-4 shadow-sm p-3.5 sm:p-4 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[var(--text-primary)] mb-0.5">
                  Online Topic Test Results (Saved With Chapter Name)
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mb-0">
                  Every completed MCQ topic test, chapter name, score, and email delivery status is stored permanently under your account.
                </p>
              </div>
              {resultsOverview.totalGiven > 0 && (
                <div className="flex flex-wrap gap-2 text-xs font-bold">
                  <span className="badge rounded-pill bg-primary-subtle text-primary-emphasis px-3 py-1.5">
                    Tests Completed: {resultsOverview.totalGiven}
                  </span>
                  <span className="badge rounded-pill bg-success-subtle text-success-emphasis px-3 py-1.5">
                    Avg Accuracy: {resultsOverview.avgPercent}%
                  </span>
                </div>
              )}
            </div>

            {onlineAttempts.length === 0 ? (
              <div className="p-6 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-center flex flex-col items-center gap-2">
                <p className="text-sm font-bold text-[var(--text-primary)] mb-0">
                  You haven&apos;t completed an online topic test yet.
                </p>
                <p className="text-xs text-[var(--text-secondary)] mb-1 max-w-md">
                  Finish any published chapter test and your marks + chapter name will appear right here (and be emailed to you).
                </p>
                <button
                  type="button"
                  className="btn btn-primary btn-sm rounded-3 font-bold px-3.5"
                  onClick={() => setInnerTab("available")}
                >
                  Browse Topic Tests
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {onlineAttempts.map((att) => {
                  const pct = getRoundedPercent(att.score, att.maxScore);
                  const theme = getSubjectThemeStyle(att.subject);
                  const isReviewing = reviewAttemptId === att.id;

                  return (
                    <article
                      key={att.id}
                      className="p-3.5 sm:p-4 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col gap-3"
                      style={{ borderLeft: `4px solid ${theme.accent}` }}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            <span
                              className="badge rounded-pill px-2.5 py-0.5 text-[10.5px] font-bold"
                              style={{
                                backgroundColor: theme.soft,
                                color: theme.ink,
                                border: `1px solid ${theme.border}`,
                              }}
                            >
                              {att.subject}
                            </span>
                            <span className="badge rounded-pill bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] text-[10.5px] font-bold">
                              Chapter: {att.chapterName}
                            </span>
                          </div>
                          <h3 className="text-sm sm:text-base font-extrabold text-[var(--text-primary)] mb-0.5 break-words">
                            {att.testTitle}
                          </h3>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            Submitted {formatAttemptTimestamp(att.submittedAt)} &bull; Time:{" "}
                            {formatTestDuration(att.timeTakenSeconds)}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <div className="px-3.5 py-2 rounded-3 bg-[var(--bg-surface)] border border-[var(--border-strong)] text-center">
                            <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                              Marks Scored
                            </div>
                            <div className="text-base sm:text-lg font-extrabold text-[var(--color-primary)] tabular-nums">
                              {att.score} / {att.maxScore}{" "}
                              <span className="text-xs font-bold text-[var(--text-secondary)]">
                                ({pct}%)
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)] text-[11px] font-semibold">
                        <div className="flex flex-wrap gap-2">
                          <span className="badge rounded-pill bg-success-subtle text-success-emphasis">
                            Correct: {att.correctCount}
                          </span>
                          <span className="badge rounded-pill bg-danger-subtle text-danger-emphasis">
                            Wrong: {att.wrongCount}
                          </span>
                          <span className="badge rounded-pill bg-secondary-subtle text-secondary-emphasis">
                            Skipped: {att.unattemptedCount}
                          </span>
                          <span
                            className={`badge rounded-pill ${
                              att.cameraVerified
                                ? "bg-success-subtle text-success-emphasis"
                                : "bg-secondary-subtle text-secondary-emphasis"
                            }`}
                          >
                            {att.cameraVerified ? "Camera Verified" : "No Camera"}
                          </span>
                          <span
                            className={`badge rounded-pill ${
                              att.emailSent
                                ? "bg-primary-subtle text-primary-emphasis"
                                : "bg-warning-subtle text-warning-emphasis"
                            }`}
                          >
                            {att.emailSent ? "Mailed to Inbox" : "Email Pending"}
                          </span>
                        </div>

                        <button
                          type="button"
                          className="btn btn-outline-primary btn-sm rounded-3 text-xs font-bold"
                          onClick={() => handleOpenAttemptReview(att)}
                        >
                          {isReviewing ? "Hide Answer Review" : "View Answers & Solutions"}
                        </button>
                      </div>

                      {isReviewing && (
                        <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-col gap-2">
                          {reviewLoading ? (
                            <div className="py-4 text-center text-xs text-[var(--text-secondary)]">
                              Loading question paper &amp; solutions...
                            </div>
                          ) : reviewDetail?.questionResults?.length > 0 ? (
                            reviewDetail.questionResults.map((qr, qIdx) => (
                              <div
                                key={qr.id}
                                className="p-3 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs flex flex-col gap-1.5"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <strong className="text-[var(--text-primary)]">
                                    Q{qIdx + 1}. {qr.question}
                                  </strong>
                                  <span
                                    className={`badge rounded-pill text-[10px] font-bold shrink-0 ${
                                      qr.status === "correct"
                                        ? "bg-success-subtle text-success-emphasis"
                                        : qr.status === "wrong"
                                          ? "bg-danger-subtle text-danger-emphasis"
                                          : "bg-secondary-subtle text-secondary-emphasis"
                                    }`}
                                  >
                                    {qr.status === "correct"
                                      ? `+${att.marksPerCorrect} Correct`
                                      : qr.status === "wrong"
                                        ? `-${att.negativeMarks} Wrong`
                                        : "0 Skipped"}
                                  </span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                  {qr.options.map((optTxt, optI) => {
                                    const isCorr = optI === qr.correctOption;
                                    const isChosen = optI === qr.selectedOption;
                                    return (
                                      <div
                                        key={optI}
                                        className={`px-2.5 py-1.5 rounded-2 border text-[11px] ${
                                          isCorr
                                            ? "border-success bg-success-subtle text-success-emphasis font-bold"
                                            : isChosen
                                              ? "border-danger bg-danger-subtle text-danger-emphasis font-semibold"
                                              : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                                        }`}
                                      >
                                        {getOptionLetter(optI)}) {optTxt}
                                        {isCorr ? " (Answer)" : ""}
                                        {isChosen && !isCorr ? " (Your Choice)" : ""}
                                      </div>
                                    );
                                  })}
                                </div>
                                {qr.explanation && (
                                  <div className="text-[11px] text-[var(--text-secondary)] pt-0.5">
                                    <strong>Explanation:</strong> {qr.explanation}
                                  </div>
                                )}
                              </div>
                            ))
                          ) : (
                            <div className="text-xs text-[var(--text-muted)]">
                              Detailed question breakdown unavailable (test may have been removed by Admin).
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Existing Manual Practice / Full-Mock Score Tracker integrated smoothly below */}
          <TestMarksTracker
            testRecords={testRecords}
            isFormOpen={isTestFormOpen}
            onToggleForm={onToggleTestForm}
            onSaveTestRecord={onSaveTestRecord}
            onDeleteTestRecord={onDeleteTestRecord}
          />
        </div>
      )}

      {/* Laptop / Desktop Required Modal */}
      {laptopOnlyModalTest && (
        <div
          className="confirm-modal-overlay fixed inset-0 flex items-center justify-center p-4"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setLaptopOnlyModalTest(null);
            }
          }}
        >
          <div
            className="confirm-modal-card w-full max-w-md rounded-4 p-4 sm:p-5 shadow-lg flex flex-col gap-3 text-center items-center"
            role="dialog"
            aria-modal="true"
            aria-labelledby="laptop-only-title"
          >
            <span
              className="w-12 h-12 rounded-full flex items-center justify-center bg-warning-subtle text-warning-emphasis border border-warning-subtle"
              aria-hidden="true"
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
              >
                <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                <line x1="8" y1="21" x2="16" y2="21" />
                <line x1="12" y1="17" x2="12" y2="21" />
              </svg>
            </span>

            <h3
              id="laptop-only-title"
              className="text-lg font-extrabold text-[var(--text-primary)] mb-0"
            >
              Please Give Exam From Laptop
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-0 leading-relaxed">
              {deviceRestriction.message ||
                "Online proctored tests cannot be opened on a mobile phone. Please sign in on a laptop or desktop computer to start this test."}{" "}
              (<strong className="text-[var(--text-primary)]">{laptopOnlyModalTest.title}</strong>)
            </p>
            <button
              type="button"
              className="btn btn-primary btn-sm rounded-3 font-bold px-4 py-2 mt-1"
              onClick={() => setLaptopOnlyModalTest(null)}
            >
              Okay, Understood
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
