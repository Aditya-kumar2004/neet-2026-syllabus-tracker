import { useMemo, useState } from "react";
import { getRoundedPercent } from "../utils/progress";
import {
  formatTestDuration,
  getSubjectThemeStyle,
} from "../utils/testQuestionsParser";

function formatShortSubmitted(isoStr) {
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

export default function AdminTestResultsTab({
  attempts = [],
  tests = [],
  onOpenStudentInspector,
  onOpenAttemptPaper,
  loadingAttemptId = null,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("All");
  const [studentFilterId, setStudentFilterId] = useState("all");
  const [testFilterId, setTestFilterId] = useState("all");

  // Count how many tests each student has attempted across all loaded submissions
  const studentCounts = useMemo(() => {
    const map = new Map();
    for (const att of attempts) {
      const existing = map.get(att.userId);
      if (existing) {
        existing.count += 1;
        existing.totalScore += att.score;
        existing.totalMax += att.maxScore;
      } else {
        map.set(att.userId, {
          userId: att.userId,
          studentName: att.studentName,
          studentEmail: att.studentEmail,
          count: 1,
          totalScore: att.score,
          totalMax: att.maxScore,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [attempts]);

  const filteredAttempts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return attempts.filter((att) => {
      if (subjectFilter !== "All" && att.subject !== subjectFilter) {
        return false;
      }
      if (studentFilterId !== "all" && String(att.userId) !== String(studentFilterId)) {
        return false;
      }
      if (testFilterId !== "all" && String(att.testId) !== String(testFilterId)) {
        return false;
      }
      if (!q) return true;
      return (
        att.studentName.toLowerCase().includes(q) ||
        att.studentEmail.toLowerCase().includes(q) ||
        att.testTitle.toLowerCase().includes(q) ||
        att.chapterName.toLowerCase().includes(q)
      );
    });
  }, [attempts, subjectFilter, studentFilterId, testFilterId, searchQuery]);

  const summaryMetrics = useMemo(() => {
    if (filteredAttempts.length === 0) {
      return {
        submissions: 0,
        uniqueStudents: 0,
        avgAccuracy: 0,
        cameraCount: 0,
      };
    }
    const studentSet = new Set(filteredAttempts.map((a) => a.userId));
    const avgAccuracy = Math.round(
      filteredAttempts.reduce(
        (sum, a) => sum + getRoundedPercent(a.score, a.maxScore),
        0,
      ) / filteredAttempts.length,
    );
    const cameraCount = filteredAttempts.filter((a) => a.cameraVerified).length;
    return {
      submissions: filteredAttempts.length,
      uniqueStudents: studentSet.size,
      avgAccuracy,
      cameraCount,
    };
  }, [filteredAttempts]);

  function openStudentModalFromId(userId) {
    if (!onOpenStudentInspector) return;
    const found = attempts.find((a) => a.userId === userId);
    if (found) {
      onOpenStudentInspector(
        {
          id: found.userId,
          fullName: found.studentName,
          email: found.studentEmail,
        },
        "tests",
      );
    }
  }

  return (
    <div className="card border rounded-4 shadow-sm p-3.5 sm:p-4 flex flex-col gap-4">
      <div>
        <h2 className="text-base sm:text-lg font-extrabold mb-0.5 text-[var(--text-primary)]">
          Student Topic Test Results &amp; Attempt Tracker
        </h2>
        <p className="text-xs text-[var(--text-secondary)] mb-0">
          Monitor every student&apos;s submitted MCQ tests, chapter names, marks, total tests attempted per student, camera proctoring status, and full answer sheets.
        </p>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 [&>*]:min-w-0">
        <div
          className="p-3 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col gap-0.5"
          style={{ borderTop: "3px solid var(--color-primary)" }}
        >
          <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Showing Submissions
          </span>
          <strong className="text-xl font-extrabold text-[var(--text-primary)] tabular-nums">
            {summaryMetrics.submissions}
          </strong>
        </div>

        <div
          className="p-3 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col gap-0.5"
          style={{ borderTop: "3px solid var(--color-chemistry)" }}
        >
          <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Students Tested
          </span>
          <strong className="text-xl font-extrabold text-[var(--text-primary)] tabular-nums">
            {summaryMetrics.uniqueStudents}
          </strong>
        </div>

        <div
          className="p-3 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col gap-0.5"
          style={{ borderTop: "3px solid var(--color-physics)" }}
        >
          <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Avg Score Accuracy
          </span>
          <strong className="text-xl font-extrabold text-[var(--color-primary)] tabular-nums">
            {summaryMetrics.avgAccuracy}%
          </strong>
        </div>

        <div
          className="p-3 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col gap-0.5"
          style={{ borderTop: "3px solid var(--color-biology)" }}
        >
          <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Camera Proctored
          </span>
          <strong className="text-xl font-extrabold text-[var(--text-primary)] tabular-nums">
            {summaryMetrics.cameraCount}/{summaryMetrics.submissions}
          </strong>
        </div>
      </div>

      {/* Quick Per-Student Attempt Count Filter Strip */}
      {studentCounts.length > 0 && (
        <div className="p-3 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              Tests Attempted Per Student ({studentCounts.length})
            </span>
            {studentFilterId !== "all" && (
              <button
                type="button"
                className="btn btn-link p-0 text-[11px] font-bold text-decoration-none"
                onClick={() => setStudentFilterId("all")}
              >
                Show All Students
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {studentCounts.map((s) => {
              const isSelected = String(studentFilterId) === String(s.userId);
              const avgPct = getRoundedPercent(s.totalScore, s.totalMax);
              return (
                <button
                  key={s.userId}
                  type="button"
                  onClick={() =>
                    setStudentFilterId((prev) =>
                      String(prev) === String(s.userId) ? "all" : String(s.userId),
                    )
                  }
                  className={`btn btn-sm rounded-pill px-3 py-1 text-[11px] font-bold ${
                    isSelected ? "btn-primary" : "btn-outline-secondary"
                  }`}
                  title={`${s.studentEmail} · Click to filter this student's test results`}
                >
                  {s.studentName}: {s.count} {s.count === 1 ? "test" : "tests"} ({avgPct}%)
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Search & Filter Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <input
          type="search"
          className="form-control form-control-sm"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search student, email, chapter..."
        />

        <select
          className="form-select form-select-sm"
          value={studentFilterId}
          onChange={(e) => setStudentFilterId(e.target.value)}
          aria-label="Filter by student"
        >
          <option value="all">All Students ({studentCounts.length})</option>
          {studentCounts.map((s) => (
            <option key={s.userId} value={s.userId}>
              {s.studentName} ({s.count} {s.count === 1 ? "test" : "tests"})
            </option>
          ))}
        </select>

        <select
          className="form-select form-select-sm"
          value={testFilterId}
          onChange={(e) => setTestFilterId(e.target.value)}
          aria-label="Filter by topic test"
        >
          <option value="all">All Topic Tests ({tests.length})</option>
          {tests.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title} — {t.chapterName}
            </option>
          ))}
        </select>

        <div className="flex flex-wrap gap-1 items-center">
          {["All", "Physics", "Chemistry", "Biology", "Full Mock"].map((subj) => (
            <button
              key={subj}
              type="button"
              className={`btn btn-sm rounded-pill px-2.5 py-1 text-[11px] font-bold ${
                subjectFilter === subj ? "btn-primary" : "btn-outline-secondary"
              }`}
              onClick={() => setSubjectFilter(subj)}
            >
              {subj}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {filteredAttempts.length === 0 ? (
        <div className="p-6 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-center text-xs text-[var(--text-muted)]">
          {attempts.length === 0
            ? "No students have submitted an online topic test yet."
            : "No test submissions match your current filters."}
        </div>
      ) : (
        <>
          {/* Mobile / Tablet Card Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 lg:hidden">
            {filteredAttempts.map((att) => {
              const pct = getRoundedPercent(att.score, att.maxScore);
              const theme = getSubjectThemeStyle(att.subject);
              return (
                <article
                  key={`mobile-res-${att.id}`}
                  className="p-3.5 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col gap-2 min-w-0"
                  style={{ borderLeft: `4px solid ${theme.accent}` }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => openStudentModalFromId(att.userId)}
                        className="btn btn-link p-0 text-left text-decoration-none text-sm font-extrabold text-[var(--color-primary)] hover:underline whitespace-normal max-w-full break-words"
                      >
                        {att.studentName}
                      </button>
                      <div className="text-[11px] text-[var(--text-muted)] break-all">
                        {att.studentEmail}
                      </div>
                    </div>
                    <span className="badge rounded-pill bg-success text-white px-2.5 py-1 text-xs font-bold tabular-nums shrink-0">
                      {att.score}/{att.maxScore} ({pct}%)
                    </span>
                  </div>

                  <div>
                    <div className="text-xs font-extrabold text-[var(--text-primary)] break-words">
                      {att.testTitle}
                    </div>
                    <div className="text-[11px] font-semibold text-[var(--color-primary)] break-words">
                      {att.subject} &bull; {att.chapterName}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[10.5px] font-semibold">
                    <span className="badge rounded-pill bg-success-subtle text-success-emphasis">
                      Right: {att.correctCount}
                    </span>
                    <span className="badge rounded-pill bg-danger-subtle text-danger-emphasis">
                      Wrong: {att.wrongCount}
                    </span>
                    <span className="badge rounded-pill bg-secondary-subtle text-secondary-emphasis">
                      Skip: {att.unattemptedCount}
                    </span>
                    <span className="badge rounded-pill bg-[var(--bg-surface)] text-[var(--text-secondary)] border">
                      {att.cameraVerified ? "Camera ON" : "No Camera"}
                    </span>
                    <span className="badge rounded-pill bg-[var(--bg-surface)] text-[var(--text-secondary)] border">
                      {att.emailSent ? "Email Sent" : "Email Failed"}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)] text-[11px]">
                    <span className="text-[var(--text-muted)]">
                      {formatShortSubmitted(att.submittedAt)} &bull; {formatTestDuration(att.timeTakenSeconds)}
                    </span>
                    <button
                      type="button"
                      className="btn btn-outline-primary btn-sm rounded-3 text-xs font-bold"
                      disabled={loadingAttemptId === att.id}
                      onClick={() => onOpenAttemptPaper && onOpenAttemptPaper(att.id)}
                    >
                      {loadingAttemptId === att.id ? "Loading..." : "View Answer Sheet"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop Full Table */}
          <div className="hidden lg:block table-responsive">
            <table className="table table-sm align-middle mb-0 text-xs">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  <th>Student</th>
                  <th>Topic Test &amp; Chapter</th>
                  <th>Marks</th>
                  <th>Breakdown</th>
                  <th>Proctoring &amp; Email</th>
                  <th>Submitted</th>
                  <th className="text-end">Paper</th>
                </tr>
              </thead>
              <tbody>
                {filteredAttempts.map((att) => {
                  const pct = getRoundedPercent(att.score, att.maxScore);
                  const theme = getSubjectThemeStyle(att.subject);
                  return (
                    <tr key={att.id}>
                      <td>
                        <button
                          type="button"
                          onClick={() => openStudentModalFromId(att.userId)}
                          className="btn btn-link p-0 text-left text-decoration-none font-bold text-[var(--color-primary)] hover:underline whitespace-normal max-w-full break-words"
                          title="Click to inspect student profile and all tests"
                        >
                          {att.studentName}
                        </button>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {att.studentEmail}
                        </div>
                      </td>
                      <td>
                        <div className="font-bold text-[var(--text-primary)]">
                          {att.testTitle}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span
                            className="badge rounded-pill px-2 py-0.5 text-[10px] font-bold"
                            style={{
                              backgroundColor: theme.soft,
                              color: theme.ink,
                              border: `1px solid ${theme.border}`,
                            }}
                          >
                            {att.subject}
                          </span>
                          <span className="text-[11px] font-semibold text-[var(--color-primary)]">
                            {att.chapterName}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className="badge rounded-pill bg-success text-white px-2.5 py-1 text-xs font-extrabold tabular-nums">
                          {att.score}/{att.maxScore} ({pct}%)
                        </span>
                      </td>
                      <td className="text-[11px]">
                        <div className="font-semibold text-[var(--text-primary)]">
                          {att.correctCount} right &bull; {att.wrongCount} wrong &bull;{" "}
                          {att.unattemptedCount} skip
                        </div>
                        <div className="text-[10.5px] text-[var(--text-muted)]">
                          Time: {formatTestDuration(att.timeTakenSeconds)}
                        </div>
                      </td>
                      <td>
                        <div className="flex flex-col gap-0.5 text-[10.5px] font-semibold">
                          <span
                            className={
                              att.cameraVerified
                                ? "text-[var(--color-success)]"
                                : "text-[var(--text-muted)]"
                            }
                          >
                            Camera: {att.cameraVerified ? "Live ON" : "Not Recorded"}
                          </span>
                          <span
                            className={
                              att.emailSent
                                ? "text-[var(--color-primary)]"
                                : "text-[var(--color-warning)]"
                            }
                          >
                            Email: {att.emailSent ? "Sent" : "Not Sent"}
                          </span>
                        </div>
                      </td>
                      <td className="text-[11px] text-[var(--text-secondary)]">
                        {formatShortSubmitted(att.submittedAt)}
                      </td>
                      <td className="text-end">
                        <button
                          type="button"
                          className="btn btn-outline-primary btn-sm rounded-3 text-[11px] font-bold"
                          disabled={loadingAttemptId === att.id}
                          onClick={() => onOpenAttemptPaper && onOpenAttemptPaper(att.id)}
                        >
                          {loadingAttemptId === att.id ? "Opening..." : "View Answers"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
