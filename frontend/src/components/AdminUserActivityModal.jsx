import { useEffect, useMemo, useState } from "react";
import { SYLLABUS } from "../data/syllabus";
import {
  formatAdminDateTime,
  formatRelativeActivityTime,
  getUserEngagementSummary,
} from "../utils/adminActivity";
import {
  calculateExamCountdown,
  computeSyllabusStats,
  getRoundedPercent,
} from "../utils/progress";
import {
  formatDurationLabel,
  formatReadableDate,
  formatTime12Hour,
} from "../utils/targetReminders";

export default function AdminUserActivityModal({
  isOpen,
  loading,
  error,
  data,
  initialTab = "progress",
  loadingAttemptId = null,
  onOpenAttemptPaper,
  onClose,
  onRetry,
}) {
  const [modalTab, setModalTab] = useState(initialTab);
  const [subjectFilter, setSubjectFilter] = useState("All");
  const [unitStatusFilter, setUnitStatusFilter] = useState("all");
  const [expandedUnitId, setExpandedUnitId] = useState("");
  const [taskFilter, setTaskFilter] = useState("all");

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    function handleEsc(event) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isOpen, onClose]);

  const user = data?.user || null;
  const progress = data?.progress || null;
  const todayIst = data?.todayIst || "";

  const completedSet = useMemo(
    () => new Set(Array.isArray(progress?.completedIds) ? progress.completedIds : []),
    [progress],
  );
  const revisedSet = useMemo(
    () => new Set(Array.isArray(progress?.revisedIds) ? progress.revisedIds : []),
    [progress],
  );

  const syllabusStats = useMemo(
    () => computeSyllabusStats(SYLLABUS, completedSet, revisedSet),
    [completedSet, revisedSet],
  );

  const unitTopicsMap = useMemo(() => {
    const map = new Map();
    for (const subj of SYLLABUS) {
      for (const unit of subj.units) {
        map.set(unit.id, unit.topics);
      }
    }
    return map;
  }, []);

  const filteredUnits = useMemo(() => {
    const rows = [];
    for (const subj of syllabusStats.subjects) {
      if (subjectFilter !== "All" && subj.subject !== subjectFilter) {
        continue;
      }
      for (const unit of subj.units) {
        if (unitStatusFilter !== "all" && unit.status !== unitStatusFilter) {
          continue;
        }
        rows.push({
          ...unit,
          subject: subj.subject,
          slug: subj.slug,
        });
      }
    }
    return rows;
  }, [syllabusStats, subjectFilter, unitStatusFilter]);

  const targetMetrics = useMemo(() => {
    const list = Array.isArray(data?.studyTargets) ? data.studyTargets : [];
    const enriched = list.map((t) => {
      const isCompleted = t.status === "completed";
      const isOverdue = !isCompleted && Boolean(todayIst && t.targetDate < todayIst);
      const isToday = !isCompleted && Boolean(todayIst && t.targetDate === todayIst);
      return {
        ...t,
        isCompleted,
        isOverdue,
        isToday,
      };
    });

    return {
      all: enriched,
      completedCount: enriched.filter((t) => t.isCompleted).length,
      overdueCount: enriched.filter((t) => t.isOverdue).length,
      activeCount: enriched.filter((t) => !t.isCompleted).length,
    };
  }, [data, todayIst]);

  const visibleTargets = useMemo(() => {
    if (taskFilter === "active") {
      return targetMetrics.all.filter((t) => !t.isCompleted);
    }
    if (taskFilter === "overdue") {
      return targetMetrics.all.filter((t) => t.isOverdue);
    }
    if (taskFilter === "completed") {
      return targetMetrics.all.filter((t) => t.isCompleted);
    }
    return targetMetrics.all;
  }, [targetMetrics, taskFilter]);

  const testSummary = useMemo(() => {
    const tests = Array.isArray(data?.testRecords) ? data.testRecords : [];
    const onlineAttempts = Array.isArray(data?.onlineTestAttempts)
      ? data.onlineTestAttempts
      : [];
    if (tests.length === 0) {
      return { tests, onlineAttempts, highest: null, average: 0, avgMax: 720 };
    }
    const highest = tests.reduce(
      (best, curr) => (curr.total > best.total ? curr : best),
      tests[0],
    );
    const average = Math.round(
      tests.reduce((sum, item) => sum + item.total, 0) / tests.length,
    );
    const avgMax = Math.round(
      tests.reduce((sum, item) => sum + item.maxTotal, 0) / tests.length,
    );
    return { tests, onlineAttempts, highest, average, avgMax };
  }, [data]);

  const activityFeed = useMemo(() => {
    if (!user) {
      return [];
    }
    const events = [];

    if (user.lastActiveAt) {
      events.push({
        id: "ev-last-active",
        ts: user.lastActiveAt,
        badge: "Usage",
        badgeCls: "bg-success-subtle text-success-emphasis",
        title: "Last seen active in NEET Workspace",
        detail: `${formatRelativeActivityTime(user.lastActiveAt)} · ${user.loginCount || 0} recorded sign-in(s)`,
      });
    }

    if (
      progress?.updatedAt &&
      (syllabusStats.overall.completedTopics > 0 || syllabusStats.overall.revisedTopics > 0)
    ) {
      events.push({
        id: "ev-syllabus-update",
        ts: progress.updatedAt,
        badge: "Syllabus",
        badgeCls: "bg-primary-subtle text-primary-emphasis",
        title: `Syllabus progress saved (${syllabusStats.overall.completedTopics}/610 completed, ${syllabusStats.overall.revisedTopics} revised)`,
        detail: `Overall roadmap mastery: ${syllabusStats.overall.completedPercent}%`,
      });
    }

    for (const att of testSummary.onlineAttempts) {
      events.push({
        id: `ev-online-test-${att.id}`,
        ts: att.submittedAt,
        badge: "Topic Test",
        badgeCls: "bg-success-subtle text-success-emphasis",
        title: `Completed topic test: ${att.testTitle} (${att.chapterName})`,
        detail: `Score ${att.score}/${att.maxScore} · ${att.correctCount} right, ${att.wrongCount} wrong · Camera ${att.cameraVerified ? "ON" : "N/A"} · Email ${att.emailSent ? "Sent" : "Pending"}`,
      });
    }

    for (const test of testSummary.tests) {
      events.push({
        id: `ev-test-${test.id}`,
        ts: test.recordedAt || test.createdAt,
        badge: "Mock Test",
        badgeCls: "bg-primary-subtle text-primary-emphasis",
        title: `Logged mock test: ${test.title}`,
        detail: `Score ${test.total}/${test.maxTotal} (${getRoundedPercent(test.total, test.maxTotal)}%) — Phy ${test.physics}, Chem ${test.chemistry}, Bio ${test.biology}`,
      });
    }

    for (const target of targetMetrics.all) {
      if (target.completedAt) {
        events.push({
          id: `ev-target-done-${target.id}`,
          ts: target.completedAt,
          badge: "Task Done",
          badgeCls: "bg-success-subtle text-success-emphasis",
          title: `Completed scheduled task: ${target.title}`,
          detail: `Scheduled for ${target.targetDate} (${target.startTime ? `${formatTime12Hour(target.startTime)} – ` : ""}${formatTime12Hour(target.targetTime)})`,
        });
      }
      if (target.createdAt) {
        events.push({
          id: `ev-target-create-${target.id}`,
          ts: target.createdAt,
          badge: "Scheduled",
          badgeCls: "bg-warning-subtle text-warning-emphasis",
          title: `Scheduled study task: ${target.title}`,
          detail: `For ${target.targetDate} · Currently ${target.isCompleted ? "Completed" : target.isOverdue ? "Overdue / Pending" : "Active"}`,
        });
      }
    }

    for (const otp of Array.isArray(data?.recentOtps) ? data.recentOtps : []) {
      events.push({
        id: `ev-otp-${otp.id}`,
        ts: otp.createdAt,
        badge: "Auth",
        badgeCls: "bg-secondary-subtle text-secondary-emphasis",
        title: `Requested ${otp.purpose === "forgot_password" ? "Password Reset" : "Verification"} OTP`,
        detail: `Attempts used: ${otp.attempts}/${otp.maxAttempts}`,
      });
    }

    if (user.createdAt) {
      events.push({
        id: "ev-created",
        ts: user.createdAt,
        badge: "Joined",
        badgeCls: "bg-secondary-subtle text-secondary-emphasis",
        title: "Account created on platform",
        detail: `${user.email} · ${user.location || "Location not specified"}`,
      });
    }

    return events
      .filter((e) => e.ts)
      .sort((a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime());
  }, [user, progress, syllabusStats, testSummary, targetMetrics, data]);

  if (!isOpen) {
    return null;
  }

  const engagement = getUserEngagementSummary(user);
  const examCountdown = progress?.examDate
    ? calculateExamCountdown(progress.examDate)
    : null;
  const taskCompletionRate = getRoundedPercent(
    targetMetrics.completedCount,
    targetMetrics.all.length,
  );

  return (
    <div
      className="confirm-modal-overlay fixed inset-0 flex items-center justify-center p-2.5 sm:p-4"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="confirm-modal-card w-full max-w-4xl max-h-[92dvh] overflow-y-auto rounded-4 p-3.5 sm:p-5 shadow-lg flex flex-col gap-3.5"
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-inspector-title"
      >
        {/* Top Modal Header */}
        <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
          <div className="min-w-0 flex-1">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--color-primary)] block mb-0.5">
              Student Progress &amp; Activity Inspector
            </span>
            <h2
              id="user-inspector-title"
              className="text-lg sm:text-xl font-extrabold text-[var(--text-primary)] mb-0.5 break-words"
            >
              {user ? user.fullName : "Loading Student Profile..."}
            </h2>
            {user && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                <span className="break-all font-semibold">{user.email}</span>
                {user.phone && <span className="break-words">&bull; {user.phone}</span>}
                {user.location && <span className="break-words">&bull; {user.location}</span>}
              </div>
            )}
          </div>

          <button
            type="button"
            className="btn btn-outline-secondary btn-sm rounded-3 text-xs font-semibold shrink-0"
            onClick={onClose}
          >
            Close
          </button>
        </div>

        {loading ? (
          <div className="py-10 text-center flex flex-col items-center gap-2">
            <div className="spinner-border spinner-border-sm text-primary" role="status" />
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-0">
              Loading syllabus completion, scheduled tasks, test scores, and usage timeline...
            </p>
          </div>
        ) : error ? (
          <div className="p-4 rounded-3 border border-danger-subtle bg-danger-subtle text-danger-emphasis text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2">
            <span>{error}</span>
            {onRetry && (
              <button
                type="button"
                className="btn btn-danger btn-sm rounded-3 text-xs font-bold"
                onClick={onRetry}
              >
                Retry
              </button>
            )}
          </div>
        ) : user ? (
          <>
            {/* Status & Usage Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`badge rounded-pill border text-[11px] px-2.5 py-1 ${engagement.pillClass}`}>
                  {engagement.label}
                </span>
                <span className="badge rounded-pill bg-secondary-subtle text-secondary-emphasis border border-secondary-subtle text-[11px] px-2.5 py-1">
                  Role: {user.role === "admin" ? "Admin" : "User"}
                </span>
                {examCountdown && (
                  <span className="badge rounded-pill bg-primary-subtle text-primary-emphasis border border-primary-subtle text-[11px] px-2.5 py-1">
                    Exam Date: {examCountdown.formattedDate} ({Math.max(0, examCountdown.daysRemaining)}d left)
                  </span>
                )}
                {progress?.alarmSetting?.alarmEnabled && progress.alarmSetting.alarmTime && (
                  <span className="badge rounded-pill bg-success-subtle text-success-emphasis border border-success-subtle text-[11px] px-2.5 py-1">
                    Daily Alarm: {progress.alarmSetting.alarmTime}
                  </span>
                )}
              </div>

              <div className="min-w-0 text-[11px] text-[var(--text-secondary)] font-medium break-words">
                {engagement.detail}
              </div>
            </div>

            {/* 4 Key Tracking Cards */}
            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-2.5 [&>*]:min-w-0">
              <div className="p-3 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col gap-0.5">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Syllabus Progress
                </span>
                <strong className="text-lg sm:text-xl font-extrabold tabular-nums text-[var(--text-primary)]">
                  {syllabusStats.overall.completedPercent}%
                </strong>
                <span className="text-[11px] text-[var(--text-secondary)]">
                  {syllabusStats.overall.completedTopics}/610 topics · {syllabusStats.overall.revisedTopics} revised
                </span>
              </div>

              <div className="p-3 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col gap-0.5">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Scheduled Tasks
                </span>
                <strong className="text-lg sm:text-xl font-extrabold tabular-nums text-[var(--text-primary)]">
                  {targetMetrics.completedCount} / {targetMetrics.all.length}
                </strong>
                <span className="text-[11px] text-[var(--text-secondary)]">
                  {targetMetrics.all.length === 0
                    ? "No tasks scheduled yet"
                    : `${taskCompletionRate}% done · ${targetMetrics.overdueCount} overdue`}
                </span>
              </div>

              <div className="p-3 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col gap-0.5">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Practice Tests
                </span>
                <strong className="text-lg sm:text-xl font-extrabold tabular-nums text-[var(--text-primary)]">
                  {testSummary.tests.length} Tests
                </strong>
                <span className="text-[11px] text-[var(--text-secondary)]">
                  {testSummary.tests.length === 0
                    ? "No mock tests logged"
                    : `Avg ${testSummary.average}/${testSummary.avgMax} · Best ${testSummary.highest.total}/${testSummary.highest.maxTotal}`}
                </span>
              </div>

              <div className="p-3 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col gap-0.5">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Platform Usage
                </span>
                <strong className="text-base sm:text-lg font-extrabold text-[var(--text-primary)] truncate">
                  {user.lastActiveAt ? formatRelativeActivityTime(user.lastActiveAt) : "Never active"}
                </strong>
                <span className="text-[11px] text-[var(--text-secondary)]">
                  Sign-ins: {user.loginCount || 0} · Joined {formatAdminDateTime(user.createdAt)}
                </span>
              </div>
            </div>

            {/* Detail Section Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-[var(--border-subtle)]">
              {[
                {
                  id: "progress",
                  label: `Syllabus Progress (${syllabusStats.overall.completedTopics}/610)`,
                },
                {
                  id: "targets",
                  label: `Scheduled Tasks (${targetMetrics.all.length})`,
                },
                {
                  id: "tests",
                  label: `Tests (${testSummary.onlineAttempts.length + testSummary.tests.length})`,
                },
                {
                  id: "activity",
                  label: `Activity Timeline (${activityFeed.length})`,
                },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`btn btn-sm rounded-pill px-3 py-1 text-xs font-bold ${
                    modalTab === t.id ? "btn-primary" : "btn-outline-secondary"
                  }`}
                  onClick={() => setModalTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* TAB A: SYLLABUS PROGRESS */}
            {modalTab === "progress" && (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {syllabusStats.subjects.map((subj) => (
                    <div
                      key={subj.subject}
                      className="p-3 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col gap-1.5"
                      style={{ borderTop: `3px solid var(--color-${subj.slug})` }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong
                          className="text-sm font-extrabold"
                          style={{ color: `var(--color-${subj.slug}-ink)` }}
                        >
                          {subj.subject}
                        </strong>
                        <span className="text-xs font-extrabold tabular-nums text-[var(--text-primary)]">
                          {subj.completedPercent}%
                        </span>
                      </div>
                      <div className="progress h-2 rounded-pill bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                        <div
                          className="progress-bar rounded-pill"
                          style={{
                            width: `${subj.exactPercent}%`,
                            backgroundColor: `var(--color-${subj.slug})`,
                          }}
                        />
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        {subj.completedTopics}/{subj.totalTopics} topics · {subj.revisedTopics} revised · {subj.completedUnits}/{subj.totalUnits} units
                      </div>
                    </div>
                  ))}
                </div>

                {/* Unit Filter Controls */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {["All", "Physics", "Chemistry", "Biology"].map((s) => (
                      <button
                        key={s}
                        type="button"
                        className={`btn btn-sm rounded-pill px-2.5 py-0.5 text-[11px] font-bold ${
                          subjectFilter === s ? "btn-primary" : "btn-outline-secondary"
                        }`}
                        onClick={() => setSubjectFilter(s)}
                      >
                        {s}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: "all", label: "All Units" },
                      { id: "in_progress", label: "In Progress" },
                      { id: "completed", label: "Completed" },
                      { id: "not_started", label: "Not Started" },
                    ].map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        className={`btn btn-sm rounded-pill px-2.5 py-0.5 text-[11px] font-semibold ${
                          unitStatusFilter === st.id ? "btn-success" : "btn-outline-secondary"
                        }`}
                        onClick={() => setUnitStatusFilter(st.id)}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2 max-h-[340px] overflow-y-auto pr-1">
                  {filteredUnits.length === 0 ? (
                    <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                      No units match the selected filters.
                    </div>
                  ) : (
                    filteredUnits.map((unit) => {
                      const isExpanded = expandedUnitId === unit.id;
                      const unitTopics = unitTopicsMap.get(unit.id) || [];
                      return (
                        <div
                          key={unit.id}
                          className="rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden"
                        >
                          <button
                            type="button"
                            className="w-full text-left p-2.5 sm:px-3 bg-transparent border-0 flex flex-wrap items-center justify-between gap-2 hover:bg-[var(--bg-subtle)] cursor-pointer"
                            onClick={() =>
                              setExpandedUnitId(isExpanded ? "" : unit.id)
                            }
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold">
                                <span style={{ color: `var(--color-${unit.slug}-ink)` }}>
                                  {unit.subject} · Unit {unit.unit}
                                </span>
                                <span
                                  className={`badge rounded-pill text-[10px] ${
                                    unit.status === "completed"
                                      ? "bg-success-subtle text-success-emphasis"
                                      : unit.status === "in_progress"
                                        ? "bg-primary-subtle text-primary-emphasis"
                                        : "bg-secondary-subtle text-secondary-emphasis"
                                  }`}
                                >
                                  {unit.status === "completed"
                                    ? "Completed"
                                    : unit.status === "in_progress"
                                      ? "In Progress"
                                      : "Not Started"}
                                </span>
                              </div>
                              <div className="text-xs font-bold text-[var(--text-primary)] break-words">
                                {unit.title}
                              </div>
                            </div>

                            <div className="text-left sm:text-right shrink-0">
                              <div className="text-xs font-extrabold tabular-nums text-[var(--text-primary)]">
                                {unit.completedTopics}/{unit.totalTopics} ({unit.completedPercent}%)
                              </div>
                              <div className="text-[10.5px] text-[var(--text-muted)]">
                                {unit.revisedTopics} revised · {isExpanded ? "Hide" : "Topics"}
                              </div>
                            </div>
                          </button>

                          {isExpanded && (
                            <ul className="list-unstyled mb-0 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] divide-y divide-[var(--border-subtle)]">
                              {unitTopics.map((tp, idx) => {
                                const done = completedSet.has(tp.id);
                                const rev = revisedSet.has(tp.id);
                                return (
                                  <li
                                    key={tp.id}
                                    className="px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px]"
                                  >
                                    <span
                                      className={`min-w-0 flex-1 break-words ${
                                        done
                                          ? "text-[var(--text-primary)] font-medium"
                                          : "text-[var(--text-muted)]"
                                      }`}
                                    >
                                      {idx + 1}. {tp.text}
                                    </span>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <span
                                        className={`badge rounded-pill text-[10px] ${
                                          done
                                            ? "bg-success-subtle text-success-emphasis"
                                            : "bg-secondary-subtle text-secondary-emphasis"
                                        }`}
                                      >
                                        {done ? "Completed" : "Pending"}
                                      </span>
                                      {rev && (
                                        <span className="badge rounded-pill bg-primary-subtle text-primary-emphasis text-[10px]">
                                          Revised
                                        </span>
                                      )}
                                    </div>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* TAB B: SCHEDULED TASKS */}
            {modalTab === "targets" && (
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: "all", label: `All (${targetMetrics.all.length})` },
                      { id: "active", label: `Active (${targetMetrics.activeCount})` },
                      { id: "overdue", label: `Overdue (${targetMetrics.overdueCount})` },
                      { id: "completed", label: `Completed (${targetMetrics.completedCount})` },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        className={`btn btn-sm rounded-pill px-2.5 py-0.5 text-[11px] font-bold ${
                          taskFilter === f.id ? "btn-primary" : "btn-outline-secondary"
                        }`}
                        onClick={() => setTaskFilter(f.id)}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {targetMetrics.overdueCount > 0 && (
                    <span className="badge rounded-pill bg-warning-subtle text-warning-emphasis border border-warning-subtle text-[11px] px-2.5 py-1">
                      {targetMetrics.overdueCount} scheduled task(s) past target date
                    </span>
                  )}
                </div>

                {visibleTargets.length === 0 ? (
                  <div className="p-6 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-center text-xs text-[var(--text-muted)]">
                    No scheduled study tasks found in this category.
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                    {visibleTargets.map((target) => {
                      const dur = formatDurationLabel(target.startTime, target.targetTime);
                      return (
                        <article
                          key={target.id}
                          className="p-3 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col gap-1.5 text-xs"
                          style={{
                            borderLeft: target.isCompleted
                              ? "4px solid var(--color-success)"
                              : target.isOverdue
                                ? "4px solid var(--color-danger)"
                                : "4px solid var(--color-primary)",
                          }}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                                <span
                                  className={`badge rounded-pill text-[10.5px] font-bold ${
                                    target.isCompleted
                                      ? "bg-success-subtle text-success-emphasis"
                                      : target.isOverdue
                                        ? "bg-danger-subtle text-danger-emphasis"
                                        : target.isToday
                                          ? "bg-warning-subtle text-warning-emphasis"
                                          : "bg-primary-subtle text-primary-emphasis"
                                  }`}
                                >
                                  {target.isCompleted
                                    ? "Completed"
                                    : target.isOverdue
                                      ? "Overdue / Missed"
                                      : target.isToday
                                        ? "Scheduled Today"
                                        : "Upcoming"}
                                </span>
                                <span className="font-semibold text-[var(--text-secondary)]">
                                  {formatReadableDate(target.targetDate) || target.targetDate}{" "}
                                  &bull;{" "}
                                  {target.startTime
                                    ? `${formatTime12Hour(target.startTime)} – ${formatTime12Hour(target.targetTime)}`
                                    : formatTime12Hour(target.targetTime)}
                                  {dur ? ` (${dur})` : ""}
                                </span>
                              </div>
                              <div className="text-sm font-extrabold text-[var(--text-primary)] break-words">
                                {target.title}
                              </div>
                            </div>
                          </div>

                          {Array.isArray(target.resolvedTopics) &&
                            target.resolvedTopics.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {target.resolvedTopics.map((tp, idx) => (
                                  <span
                                    key={`${target.id}-tp-${tp.id || idx}`}
                                    className="badge rounded-pill px-2 py-0.5 text-[10.5px] font-semibold bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] whitespace-normal text-left"
                                  >
                                    {tp.subject} (Unit {tp.unitNumber}): {tp.text}
                                  </span>
                                ))}
                              </div>
                            )}

                          {target.customTopicsText && (
                            <div className="p-2 rounded-3 bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11.5px] text-[var(--text-secondary)] whitespace-pre-line break-words">
                              {target.customTopicsText}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)]">
                            <span>
                              07:00 AM Email: {target.morningSentOn || (target.emailReminderEnabled ? "Pending" : "Disabled")}
                            </span>
                            <span>5-Min Alert: {target.preStartSentOn || "Pending"}</span>
                            {target.completedAt && (
                              <span className="font-semibold text-[var(--color-success)]">
                                Completed on {formatAdminDateTime(target.completedAt)}
                              </span>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB C: PRACTICE & TOPIC TEST SCORES */}
            {modalTab === "tests" && (
              <div className="flex flex-col gap-3 max-h-[380px] overflow-y-auto pr-1">
                {testSummary.onlineAttempts.length > 0 && (
                  <div className="grid grid-cols-1 min-[340px]:grid-cols-3 gap-2 text-xs">
                    <div className="p-2.5 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                      <span className="block text-[10px] font-bold uppercase text-[var(--text-muted)]">
                        Topic Tests Attempted
                      </span>
                      <strong className="text-base font-extrabold text-[var(--color-primary)]">
                        {testSummary.onlineAttempts.length}
                      </strong>
                    </div>
                    <div className="p-2.5 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                      <span className="block text-[10px] font-bold uppercase text-[var(--text-muted)]">
                        Topic Avg Accuracy
                      </span>
                      <strong className="text-base font-extrabold text-[var(--color-success)]">
                        {Math.round(
                          testSummary.onlineAttempts.reduce(
                            (sum, item) => sum + getRoundedPercent(item.score, item.maxScore),
                            0,
                          ) / testSummary.onlineAttempts.length,
                        )}
                        %
                      </strong>
                    </div>
                    <div className="p-2.5 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                      <span className="block text-[10px] font-bold uppercase text-[var(--text-muted)]">
                        Manual Mock Logs
                      </span>
                      <strong className="text-base font-extrabold text-[var(--text-primary)]">
                        {testSummary.tests.length}
                      </strong>
                    </div>
                  </div>
                )}

                {testSummary.onlineAttempts.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--color-primary)]">
                      Proctored Online Topic Tests ({testSummary.onlineAttempts.length})
                    </span>
                    {testSummary.onlineAttempts.map((att) => {
                      const pct = getRoundedPercent(att.score, att.maxScore);
                      return (
                        <div
                          key={att.id}
                          className="p-3 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col gap-2 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-extrabold text-sm text-[var(--text-primary)] break-words">
                                {att.testTitle}
                              </div>
                              <div className="text-[11px] font-semibold text-[var(--color-primary)] break-words">
                                {att.subject} &bull; Chapter: {att.chapterName}
                              </div>
                            </div>
                            <span className="badge rounded-pill bg-success text-white px-3 py-1 text-xs font-bold tabular-nums">
                              {att.score} / {att.maxScore} ({pct}%)
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)]">
                            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[var(--text-secondary)]">
                              <span>Right: {att.correctCount}</span>
                              <span>Wrong: {att.wrongCount}</span>
                              <span>Skipped: {att.unattemptedCount}</span>
                              <span>Camera: {att.cameraVerified ? "Live ON" : "Off"}</span>
                              <span>Email: {att.emailSent ? "Sent" : "Not Sent"}</span>
                              <span>Submitted {formatAdminDateTime(att.submittedAt)}</span>
                            </div>
                            {onOpenAttemptPaper && (
                              <button
                                type="button"
                                className="btn btn-outline-primary btn-sm rounded-3 text-[11px] font-bold shrink-0"
                                disabled={loadingAttemptId === att.id}
                                onClick={() => onOpenAttemptPaper(att.id)}
                              >
                                {loadingAttemptId === att.id
                                  ? "Loading..."
                                  : "View Answer Sheet"}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {testSummary.tests.length === 0 && testSummary.onlineAttempts.length === 0 ? (
                  <div className="p-6 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-center text-xs text-[var(--text-muted)]">
                    This user has not taken any topic tests or logged any mock scores yet.
                  </div>
                ) : testSummary.tests.length > 0 ? (
                  testSummary.tests.map((rec) => {
                    const totalPct = getRoundedPercent(rec.total, rec.maxTotal);
                    return (
                      <div
                        key={rec.id}
                        className="p-3 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col gap-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-extrabold text-sm text-[var(--text-primary)] break-words">
                              {rec.title}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)]">
                              Recorded {formatAdminDateTime(rec.recordedAt)}
                            </div>
                          </div>
                          <span className="badge rounded-pill bg-primary text-white px-3 py-1 text-xs font-bold tabular-nums">
                            {rec.total} / {rec.maxTotal} ({totalPct}%)
                          </span>
                        </div>

                        <div className="grid grid-cols-1 min-[340px]:grid-cols-3 gap-2 text-center [&>*]:min-w-0">
                          <div className="p-1.5 sm:p-2 rounded-3 bg-[var(--bg-surface)] border border-[var(--color-physics-border)]">
                            <div className="text-[10.5px] font-bold text-[var(--color-physics-ink)]">
                              Physics
                            </div>
                            <div className="font-extrabold tabular-nums">
                              {rec.physics}/{rec.maxPhysics}
                            </div>
                          </div>
                          <div className="p-1.5 sm:p-2 rounded-3 bg-[var(--bg-surface)] border border-[var(--color-chemistry-border)]">
                            <div className="text-[10.5px] font-bold text-[var(--color-chemistry-ink)]">
                              Chemistry
                            </div>
                            <div className="font-extrabold tabular-nums">
                              {rec.chemistry}/{rec.maxChemistry}
                            </div>
                          </div>
                          <div className="p-1.5 sm:p-2 rounded-3 bg-[var(--bg-surface)] border border-[var(--color-biology-border)]">
                            <div className="text-[10.5px] font-bold text-[var(--color-biology-ink)]">
                              Biology
                            </div>
                            <div className="font-extrabold tabular-nums">
                              {rec.biology}/{rec.maxBiology}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                ) : null}
              </div>
            )}

            {/* TAB D: RECENT ACTIVITY TIMELINE */}
            {modalTab === "activity" && (
              <div className="flex flex-col gap-2 max-h-[380px] overflow-y-auto pr-1">
                {activityFeed.length === 0 ? (
                  <div className="p-6 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-center text-xs text-[var(--text-muted)]">
                    No activity recorded for this account yet.
                  </div>
                ) : (
                  activityFeed.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-3 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1.5 sm:gap-2 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                          <span className={`badge rounded-pill text-[10px] font-bold ${ev.badgeCls}`}>
                            {ev.badge}
                          </span>
                          <strong className="text-[var(--text-primary)] break-words">
                            {ev.title}
                          </strong>
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] break-words">
                          {ev.detail}
                        </div>
                      </div>
                      <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                        {formatAdminDateTime(ev.ts)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}
