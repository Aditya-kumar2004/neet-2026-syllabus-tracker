import { useEffect, useMemo, useRef, useState } from "react";
import { SYLLABUS } from "../data/syllabus";
import TargetCalendar from "./TargetCalendar";
import TargetEmailSetup, { EmailPreviewModal } from "./TargetEmailSetup";
import { formatDoctorName } from "../utils/progress";
import {
  addDaysToDateString,
  addMinutesToTime,
  calculateDurationMinutes,
  formatDurationLabel,
  formatReadableDate,
  formatTime12Hour,
  getLocalDateString,
  getRemainingCountdown,
  resolveTargetTopics,
} from "../utils/targetReminders";

function createEmptyDraft(defaultDate) {
  return {
    title: "",
    targetDate: defaultDate,
    startTime: "19:30",
    targetTime: "21:00",
    topicIds: [],
    customTopicsText: "",
    emailReminderEnabled: true,
  };
}

export default function TargetPlannerPage({
  currentUser = null,
  studentName = "Aspirant",
  targets,
  topicLookup,
  completedSet,
  emailConfig,
  isSyncing,
  isSendingEmail,
  onSaveTarget,
  onDeleteTarget,
  onToggleTargetComplete,
  onSaveEmailConfig,
  onSyncNow,
  onSendReminderNow,
  onNotify,
}) {
  const effectiveStudentName =
    emailConfig.studentName ||
    (currentUser ? formatDoctorName(currentUser) : studentName);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const todayStr = getLocalDateString(new Date(nowMs));
  const tomorrowStr = addDaysToDateString(todayStr, 1);

  const [editingTargetId, setEditingTargetId] = useState(null);
  const [draft, setDraft] = useState(() =>
    createEmptyDraft(addDaysToDateString(getLocalDateString(), 1)),
  );

  const [pickerSubject, setPickerSubject] = useState(SYLLABUS[0].subject);
  const [pickerUnitId, setPickerUnitId] = useState(SYLLABUS[0].units[0].id);
  const [pickerSearch, setPickerSearch] = useState("");

  const [selectedCalendarDate, setSelectedCalendarDate] = useState("");
  const [activeTab, setActiveTab] = useState("active");
  const [tickLinkedTopics, setTickLinkedTopics] = useState(true);
  const [previewState, setPreviewState] = useState(null);
  const [honestyTarget, setHonestyTarget] = useState(null);

  const formCardRef = useRef(null);
  const targetsListRef = useRef(null);

  // Live 1-second timer so every active target's remaining time decreases cleanly in real time.
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!honestyTarget) {
      return undefined;
    }
    function handleEsc(event) {
      if (event.key === "Escape") {
        setHonestyTarget(null);
      }
    }
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [honestyTarget]);

  const currentSubjectObj = useMemo(
    () => SYLLABUS.find((s) => s.subject === pickerSubject) || SYLLABUS[0],
    [pickerSubject],
  );

  const currentUnitObj = useMemo(
    () =>
      currentSubjectObj.units.find((u) => u.id === pickerUnitId) ||
      currentSubjectObj.units[0],
    [currentSubjectObj, pickerUnitId],
  );

  const filteredPickerTopics = useMemo(() => {
    const query = pickerSearch.trim().toLowerCase();
    if (!query) {
      return currentUnitObj.topics;
    }
    return currentUnitObj.topics.filter((topic) =>
      topic.text.toLowerCase().includes(query),
    );
  }, [currentUnitObj, pickerSearch]);

  const activeTargetsCount = targets.filter((t) => t.status === "active").length;
  const tomorrowTargetsCount = targets.filter(
    (t) => t.status === "active" && t.targetDate === tomorrowStr,
  ).length;
  const completedTargetsCount = targets.filter(
    (t) => t.status === "completed",
  ).length;

  const filteredTargets = useMemo(() => {
    const list = targets.filter((target) => {
      if (activeTab === "active" && target.status !== "active") {
        return false;
      }
      if (activeTab === "completed" && target.status !== "completed") {
        return false;
      }
      if (selectedCalendarDate && target.targetDate !== selectedCalendarDate) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === "active" ? -1 : 1;
      }
      if (a.status === "completed") {
        return String(b.completedAt || b.updatedAt).localeCompare(
          String(a.completedAt || a.updatedAt),
        );
      }
      const keyA = `${a.targetDate}T${a.startTime || a.targetTime}`;
      const keyB = `${b.targetDate}T${b.startTime || b.targetTime}`;
      return keyA.localeCompare(keyB);
    });
  }, [targets, activeTab, selectedCalendarDate]);

  function handleSelectPickerSubject(subjectName) {
    setPickerSubject(subjectName);
    const subj = SYLLABUS.find((s) => s.subject === subjectName);
    if (subj && subj.units[0]) {
      setPickerUnitId(subj.units[0].id);
    }
    setPickerSearch("");
  }

  function handleToggleTopicInDraft(topicId) {
    setDraft((prev) => {
      const exists = prev.topicIds.includes(topicId);
      const nextTopicIds = exists
        ? prev.topicIds.filter((id) => id !== topicId)
        : [...prev.topicIds, topicId];
      return { ...prev, topicIds: nextTopicIds };
    });
  }

  function handleStartEdit(target) {
    setEditingTargetId(target.id);
    setDraft({
      title: target.title,
      targetDate: target.targetDate,
      startTime: target.startTime || "19:30",
      targetTime: target.targetTime || "21:00",
      topicIds: [...target.topicIds],
      customTopicsText: target.customTopicsText || "",
      emailReminderEnabled: target.emailReminderEnabled !== false,
    });
    if (formCardRef.current) {
      formCardRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function handleCancelEdit() {
    setEditingTargetId(null);
    setDraft(createEmptyDraft(selectedCalendarDate || tomorrowStr));
  }

  function handlePlanForDate(dateStr) {
    setEditingTargetId(null);
    setDraft((prev) => ({
      ...createEmptyDraft(dateStr),
      title: prev.title,
      topicIds: prev.topicIds,
      customTopicsText: prev.customTopicsText,
    }));
    if (formCardRef.current) {
      formCardRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function handleFormSubmit(event) {
    event.preventDefault();
    if (!draft.targetDate) {
      onNotify("Please select a target date.", "warning");
      return;
    }

    const trimmedTitle = draft.title.trim();
    const trimmedNotes = draft.customTopicsText.trim();
    if (!trimmedTitle && draft.topicIds.length === 0 && !trimmedNotes) {
      onNotify(
        "Please select at least one syllabus topic, enter a target title, or write your target notes.",
        "warning",
      );
      return;
    }

    if (
      draft.startTime &&
      calculateDurationMinutes(draft.startTime, draft.targetTime) <= 0
    ) {
      onNotify("Finish Time must be later than Start Time.", "warning");
      return;
    }

    const resolved = resolveTargetTopics(draft.topicIds, topicLookup);
    const autoTitle =
      trimmedTitle ||
      (resolved.length > 0
        ? `${resolved[0].subject}: ${resolved[0].text}${
            resolved.length > 1 ? ` (+${resolved.length - 1} more)` : ""
          }`
        : trimmedNotes.split("\n")[0].slice(0, 70));

    onSaveTarget({
      id: editingTargetId,
      title: autoTitle,
      targetDate: draft.targetDate,
      startTime: draft.startTime || "",
      targetTime: draft.targetTime || "21:00",
      topicIds: draft.topicIds,
      customTopicsText: trimmedNotes,
      emailReminderEnabled: draft.emailReminderEnabled,
    });

    setEditingTargetId(null);
    setDraft(createEmptyDraft(selectedCalendarDate || tomorrowStr));
    setActiveTab("active");
  }

  function openGeneralEmailPreview() {
    const todayList = targets.filter(
      (t) =>
        t.status === "active" &&
        t.targetDate === todayStr &&
        t.emailReminderEnabled !== false,
    );
    const tomorrowList = targets.filter(
      (t) =>
        t.status === "active" &&
        t.targetDate === tomorrowStr &&
        t.emailReminderEnabled !== false,
    );
    const fallbackActive = targets.filter((t) => t.status === "active").slice(0, 3);
    const activeList =
      todayList.length > 0
        ? todayList
        : tomorrowList.length > 0
          ? tomorrowList
          : fallbackActive;
    const dateLabel =
      todayList.length > 0
        ? formatReadableDate(todayStr)
        : tomorrowList.length > 0
          ? formatReadableDate(tomorrowStr)
          : activeList.length > 0
            ? formatReadableDate(activeList[0].targetDate)
            : formatReadableDate(todayStr);

    setPreviewState({
      targets: activeList,
      headingText: `Good Morning, ${effectiveStudentName}! Today Is Your Study Target (${dateLabel})`,
    });
  }

  function handleOpenTargetsFromPreview() {
    setPreviewState(null);
    setActiveTab("active");
    setSelectedCalendarDate("");
    window.setTimeout(() => {
      const hasActive = targets.some((t) => t.status === "active");
      const targetEl = hasActive ? targetsListRef.current : formCardRef.current;
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 40);
  }

  function getDateBadgeText(dateStr) {
    if (dateStr === todayStr) {
      return "Today";
    }
    if (dateStr === tomorrowStr) {
      return "Tomorrow";
    }
    return formatReadableDate(dateStr);
  }

  return (
    <section
      className="target-planner-section"
      aria-label="Study Target Planner and Morning Email Reminder"
    >
      <div className="tracker-container flex flex-col gap-4">
        {/* Top Target Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <div className="card border rounded-4 shadow-sm p-3.5 sm:p-4">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-primary)]">
              Active Targets
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <strong className="text-2xl sm:text-3xl font-extrabold tabular-nums text-[var(--text-primary)]">
                {activeTargetsCount}
              </strong>
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                targets counting down live
              </span>
            </div>
          </div>

          <div
            className="card border rounded-4 shadow-sm p-3.5 sm:p-4"
            style={{ borderColor: "var(--color-physics-border)" }}
          >
            <span
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--color-physics-ink)" }}
            >
              Scheduled for Tomorrow
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <strong className="text-2xl sm:text-3xl font-extrabold tabular-nums text-[var(--text-primary)]">
                {tomorrowTargetsCount}
              </strong>
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                ready for morning email reminder
              </span>
            </div>
          </div>

          <div
            className="card border rounded-4 shadow-sm p-3.5 sm:p-4"
            style={{ borderColor: "var(--color-chemistry-border)" }}
          >
            <span
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--color-chemistry-ink)" }}
            >
              Completed Targets Saved
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <strong className="text-2xl sm:text-3xl font-extrabold tabular-nums text-[var(--text-primary)]">
                {completedTargetsCount}
              </strong>
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                saved permanently in history
              </span>
            </div>
          </div>
        </div>

        {/* Main Workspace: Create/Edit Form + Calendar | Saved Targets List + Email Setup */}
        <div className="grid grid-cols-1 xl:grid-cols-[1.02fr_1.35fr] gap-4 items-start">
          {/* Left Column: Form + Calendar */}
          <div className="flex flex-col gap-4 min-w-0">
            <form
              ref={formCardRef}
              onSubmit={handleFormSubmit}
              className={`card border rounded-4 shadow-sm p-3.5 sm:p-4 flex flex-col gap-3 min-w-0 ${
                editingTargetId ? "border-primary" : ""
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-primary)]">
                    {editingTargetId ? "Editing Saved Target" : "Set New Study Target"}
                  </span>
                  <h2 className="text-lg font-extrabold mb-0 text-[var(--text-primary)]">
                    {editingTargetId
                      ? "Update Your Target Details"
                      : "Plan Topics, Date, Time, and Notes"}
                  </h2>
                </div>
                {editingTargetId && (
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm rounded-3 text-xs font-semibold"
                    onClick={handleCancelEdit}
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div>
                <label
                  htmlFor="target-title-input"
                  className="form-label text-xs font-bold mb-1"
                >
                  Target Title
                </label>
                <input
                  id="target-title-input"
                  type="text"
                  className="form-control form-control-sm"
                  value={draft.title}
                  onChange={(event) =>
                    setDraft((prev) => ({ ...prev, title: event.target.value }))
                  }
                  placeholder="For example: Complete Motion in a Straight Line + 40 Numericals"
                />
              </div>

              {/* Date + Quick Buttons + Time */}
              <div className="flex flex-col gap-3">
                <div>
                  <label
                    htmlFor="target-date-input"
                    className="form-label text-xs font-bold mb-1"
                  >
                    Target Date
                  </label>
                  <input
                    id="target-date-input"
                    type="date"
                    className="form-control form-control-sm"
                    value={draft.targetDate}
                    onChange={(event) =>
                      setDraft((prev) => ({
                        ...prev,
                        targetDate: event.target.value,
                      }))
                    }
                    required
                  />
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {[
                      { label: "Today", value: todayStr },
                      { label: "Tomorrow", value: tomorrowStr },
                      { label: "+3 Days", value: addDaysToDateString(todayStr, 3) },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        className={`btn btn-sm rounded-pill px-2.5 py-0.5 text-[11px] font-semibold ${
                          draft.targetDate === preset.value
                            ? "btn-primary"
                            : "btn-outline-secondary"
                        }`}
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            targetDate: preset.value,
                          }))
                        }
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="form-label text-xs font-bold mb-1 d-block">
                    Schedule Study Window (Start &amp; Finish Time)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor="target-start-time-input"
                        className="text-[11px] font-semibold text-[var(--text-muted)] mb-0.5 block"
                      >
                        Start Time
                      </label>
                      <input
                        id="target-start-time-input"
                        type="time"
                        className="form-control form-control-sm"
                        value={draft.startTime}
                        onChange={(event) => {
                          const nextStart = event.target.value;
                          setDraft((prev) => ({
                            ...prev,
                            startTime: nextStart,
                            targetTime:
                              nextStart && nextStart >= prev.targetTime
                                ? addMinutesToTime(nextStart, 60)
                                : prev.targetTime,
                          }));
                        }}
                        required
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="target-time-input"
                        className="text-[11px] font-semibold text-[var(--text-muted)] mb-0.5 block"
                      >
                        Finish Time
                      </label>
                      <input
                        id="target-time-input"
                        type="time"
                        className="form-control form-control-sm"
                        value={draft.targetTime}
                        onChange={(event) =>
                          setDraft((prev) => ({
                            ...prev,
                            targetTime: event.target.value,
                          }))
                        }
                        required
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    {[
                      { label: "+30 min", mins: 30 },
                      { label: "+1 hr", mins: 60 },
                      { label: "+1.5 hrs", mins: 90 },
                      { label: "+2 hrs", mins: 120 },
                    ].map((preset) => {
                      const targetForPreset = addMinutesToTime(
                        draft.startTime || "19:30",
                        preset.mins,
                      );
                      return (
                        <button
                          key={preset.mins}
                          type="button"
                          className={`btn btn-sm rounded-pill px-2.5 py-0.5 text-[11px] font-semibold ${
                            draft.targetTime === targetForPreset
                              ? "btn-primary"
                              : "btn-outline-secondary"
                          }`}
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              targetTime: addMinutesToTime(
                                prev.startTime || "19:30",
                                preset.mins,
                              ),
                            }))
                          }
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                  {(() => {
                    const durText = formatDurationLabel(
                      draft.startTime,
                      draft.targetTime,
                    );
                    if (!durText) {
                      return (
                        <p className="text-[11px] font-semibold text-danger mt-1.5 mb-0">
                          Finish time must be after start time.
                        </p>
                      );
                    }
                    return (
                      <div className="mt-1.5 px-2.5 py-1 rounded-2 border border-success-subtle bg-success-subtle text-success-emphasis text-[11px] font-bold">
                        Time Allocated: {durText} ({formatTime12Hour(draft.startTime)}{" "}
                        &ndash; {formatTime12Hour(draft.targetTime)}) &bull; 5-min reminder before start
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Pick Specific Syllabus Topics */}
              <div className="p-3 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--text-primary)]">
                    Select Syllabus Topics ({draft.topicIds.length} selected)
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {SYLLABUS.map((subj) => (
                      <button
                        key={subj.subject}
                        type="button"
                        className={`btn btn-sm rounded-pill px-2.5 py-0.5 text-[11px] font-semibold ${
                          pickerSubject === subj.subject
                            ? "btn-primary"
                            : "btn-outline-secondary"
                        }`}
                        onClick={() => handleSelectPickerSubject(subj.subject)}
                      >
                        {subj.subject}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
                  <select
                    className="form-select form-select-sm w-full max-w-full min-w-0"
                    aria-label="Choose unit to pick topics"
                    value={currentUnitObj.id}
                    onChange={(event) => setPickerUnitId(event.target.value)}
                  >
                    {currentSubjectObj.units.map((u) => (
                      <option key={u.id} value={u.id}>
                        Unit {u.unit}: {u.title}
                      </option>
                    ))}
                  </select>

                  <input
                    type="search"
                    className="form-control form-control-sm"
                    value={pickerSearch}
                    onChange={(event) => setPickerSearch(event.target.value)}
                    placeholder="Filter topics in this unit..."
                    aria-label="Filter topics inside chosen unit"
                  />
                </div>

                <div className="target-topic-picker-list flex flex-col gap-1 max-h-44 overflow-y-auto pr-1">
                  {filteredPickerTopics.length === 0 ? (
                    <span className="text-xs text-[var(--text-muted)] py-2">
                      No matching topics in this unit.
                    </span>
                  ) : (
                    filteredPickerTopics.map((topic) => {
                      const isPicked = draft.topicIds.includes(topic.id);
                      const isDoneInSyllabus = completedSet.has(topic.id);
                      return (
                        <label
                          key={topic.id}
                          className={`target-picker-row flex items-start gap-2 p-2 rounded-2 border cursor-pointer text-xs ${
                            isPicked ? "is-picked" : ""
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="mt-0.5 shrink-0"
                            checked={isPicked}
                            onChange={() => handleToggleTopicInDraft(topic.id)}
                          />
                          <span className="flex-1 min-w-0 break-words text-[var(--text-primary)] leading-snug">
                            {topic.text}
                          </span>
                          {isDoneInSyllabus && (
                            <span className="badge rounded-pill bg-success-subtle text-success-emphasis text-[10px] shrink-0">
                              Done
                            </span>
                          )}
                        </label>
                      );
                    })
                  )}
                </div>

                {draft.topicIds.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[var(--border-subtle)]">
                    {resolveTargetTopics(draft.topicIds, topicLookup).map((tp) => (
                      <button
                        key={tp.id}
                        type="button"
                        onClick={() => handleToggleTopicInDraft(tp.id)}
                        className="btn btn-sm rounded-3 px-2.5 py-1 text-[11px] font-semibold d-inline-flex align-items-center gap-1.5 whitespace-normal text-left max-w-full"
                        style={{
                          backgroundColor: `var(--color-${tp.subject.toLowerCase()}-soft)`,
                          color: `var(--color-${tp.subject.toLowerCase()}-ink)`,
                          border: `1px solid var(--color-${tp.subject.toLowerCase()}-border)`,
                        }}
                        title="Click to remove this topic from target"
                      >
                        <span className="min-w-0 break-words">
                          {tp.subject}: {tp.text}
                        </span>
                        <span className="shrink-0" aria-hidden="true">&times;</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="target-custom-notes"
                  className="form-label text-xs font-bold mb-1"
                >
                  Write Custom Topics or Study Plan Notes (Optional)
                </label>
                <textarea
                  id="target-custom-notes"
                  rows="3"
                  className="form-control form-control-sm"
                  value={draft.customTopicsText}
                  onChange={(event) =>
                    setDraft((prev) => ({
                      ...prev,
                      customTopicsText: event.target.value,
                    }))
                  }
                  placeholder="Write any extra book chapters, questions to solve, formulas to revise, or custom goals..."
                />
              </div>

              <label className="d-inline-flex align-items-center gap-2 text-xs font-semibold text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.emailReminderEnabled}
                  onChange={(event) =>
                    setDraft((prev) => ({
                      ...prev,
                      emailReminderEnabled: event.target.checked,
                    }))
                  }
                />
                <span>
                  Send an encouraging Good Morning email automatically at 07:00 AM on this target date
                </span>
              </label>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="submit"
                  className="btn btn-primary btn-sm rounded-3 font-bold px-4 py-2"
                >
                  {editingTargetId ? "Update Saved Target" : "Save Study Target"}
                </button>
                {editingTargetId && (
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm rounded-3 font-semibold"
                    onClick={handleCancelEdit}
                  >
                    Discard Edit
                  </button>
                )}
              </div>
            </form>

            <TargetCalendar
              targets={targets}
              selectedDate={selectedCalendarDate}
              onSelectDate={setSelectedCalendarDate}
              onPlanForDate={handlePlanForDate}
            />
          </div>

          {/* Right Column: Active/Completed Targets List + Morning Email Reminder Setup */}
          <div className="flex flex-col gap-4 min-w-0">
            <div
              id="targets-list"
              ref={targetsListRef}
              className="card border rounded-4 shadow-sm p-3.5 sm:p-4 flex flex-col gap-3 min-w-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    {
                      id: "active",
                      label: "Active Targets",
                      count: activeTargetsCount,
                    },
                    {
                      id: "completed",
                      label: "Completed Saved",
                      count: completedTargetsCount,
                    },
                    {
                      id: "all",
                      label: "All Targets",
                      count: targets.length,
                    },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      className={`btn btn-sm rounded-pill px-3 py-1 text-xs font-bold d-inline-flex align-items-center gap-1.5 ${
                        activeTab === tab.id ? "btn-primary" : "btn-outline-secondary"
                      }`}
                      onClick={() => setActiveTab(tab.id)}
                    >
                      <span>{tab.label}</span>
                      <span className="badge rounded-pill bg-white text-dark border text-[10.5px] tabular-nums">
                        {tab.count}
                      </span>
                    </button>
                  ))}
                </div>

                {selectedCalendarDate && (
                  <div className="flex items-center gap-2">
                    <span className="badge rounded-pill bg-[var(--color-primary-soft)] text-[var(--color-primary)] border border-[var(--color-primary-border)] px-2.5 py-1 text-xs font-semibold">
                      Date: {getDateBadgeText(selectedCalendarDate)}
                    </span>
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm rounded-pill px-2.5 py-0.5 text-[11px] font-semibold"
                      onClick={() => setSelectedCalendarDate("")}
                    >
                      Show all dates
                    </button>
                  </div>
                )}
              </div>

              <label className="d-inline-flex align-items-center gap-2 text-xs font-medium text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={tickLinkedTopics}
                  onChange={(event) => setTickLinkedTopics(event.target.checked)}
                />
                <span>
                  Also mark selected syllabus topics as Completed in the Syllabus Roadmap when completing a target
                </span>
              </label>

              {filteredTargets.length === 0 ? (
                <div className="p-5 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-center flex flex-col items-center gap-2">
                  <p className="text-sm font-bold text-[var(--text-primary)] mb-0">
                    {selectedCalendarDate
                      ? `No ${activeTab === "all" ? "" : activeTab} targets found for ${getDateBadgeText(
                          selectedCalendarDate,
                        )}.`
                      : activeTab === "completed"
                        ? "No completed targets saved yet."
                        : "No active study targets set yet."}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] mb-0 max-w-md">
                    {selectedCalendarDate
                      ? "Click the button below to create a target for this date, or show all dates."
                      : "Use the form on the left to choose topics, date, and target time—your countdown timer will start immediately."}
                  </p>
                  {selectedCalendarDate && (
                    <div className="flex flex-wrap gap-2 mt-1">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm rounded-3 font-semibold"
                        onClick={() => handlePlanForDate(selectedCalendarDate)}
                      >
                        Add Target for {selectedCalendarDate}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm rounded-3 font-semibold"
                        onClick={() => setSelectedCalendarDate("")}
                      >
                        Show all dates
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {filteredTargets.map((target) => {
                    const isCompleted = target.status === "completed";
                    const countdown = getRemainingCountdown(
                      target.targetDate,
                      target.targetTime,
                      nowMs,
                      target.startTime || "",
                    );
                    const durationLabel = formatDurationLabel(
                      target.startTime,
                      target.targetTime,
                    );
                    const resolvedTopics = resolveTargetTopics(
                      target.topicIds,
                      topicLookup,
                    );

                    return (
                      <article
                        key={target.id}
                        className={`target-item-card p-3.5 rounded-4 border flex flex-col gap-2.5 ${
                          isCompleted ? "is-completed" : ""
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                              <span
                                className={`badge rounded-pill px-2.5 py-0.5 text-[11px] font-bold ${
                                  isCompleted
                                    ? "bg-success-subtle text-success-emphasis border border-success-subtle"
                                    : target.targetDate === todayStr
                                      ? "bg-warning-subtle text-warning-emphasis border border-warning-subtle"
                                      : "bg-[var(--color-primary-soft)] text-[var(--color-primary)] border border-[var(--color-primary-border)]"
                                }`}
                              >
                                {isCompleted
                                  ? "Completed"
                                  : getDateBadgeText(target.targetDate)}
                              </span>
                              <span className="text-xs font-semibold text-[var(--text-secondary)]">
                                {formatReadableDate(target.targetDate)}{" "}
                                {target.startTime
                                  ? `from ${formatTime12Hour(target.startTime)} to ${formatTime12Hour(target.targetTime)}`
                                  : `at ${formatTime12Hour(target.targetTime)}`}
                              </span>
                              {durationLabel && (
                                <span className="badge rounded-pill bg-[var(--color-primary-soft)] text-[var(--color-primary)] border border-[var(--color-primary-border)] text-[10.5px] font-bold">
                                  Time Given: {durationLabel}
                                </span>
                              )}
                              {target.startTime && !isCompleted && (
                                <span className="badge rounded-pill bg-warning-subtle text-warning-emphasis text-[10.5px] font-semibold">
                                  5-Min Start Alert On
                                </span>
                              )}
                              {target.emailReminderEnabled && !isCompleted && (
                                <span className="badge rounded-pill bg-success-subtle text-success-emphasis text-[10.5px] font-semibold">
                                  Good Morning Email On (07:00 AM)
                                </span>
                              )}
                            </div>

                            <h3 className="text-base font-bold text-[var(--text-primary)] mb-0 break-words">
                              {target.title}
                            </h3>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm rounded-3 text-xs font-semibold"
                              onClick={() => handleStartEdit(target)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className={`btn btn-sm rounded-3 text-xs font-bold ${
                                isCompleted
                                  ? "btn-outline-primary"
                                  : "btn-success"
                              }`}
                              onClick={() => {
                                if (isCompleted) {
                                  onToggleTargetComplete(
                                    target.id,
                                    tickLinkedTopics,
                                  );
                                } else {
                                  setHonestyTarget(target);
                                }
                              }}
                            >
                              {isCompleted ? "Reopen Target" : "Mark Completed"}
                            </button>
                          </div>
                        </div>

                        {/* Live Decreasing Time Display OR Completion Stamp */}
                        {!isCompleted ? (
                          <div
                            className={`target-countdown-banner is-${countdown.urgency} px-3 py-2 rounded-3 flex flex-wrap items-center justify-between gap-2`}
                          >
                            <span className="text-[11px] font-extrabold uppercase tracking-wider">
                              {countdown.countdownHeading}
                            </span>
                            <span className="text-xs sm:text-sm font-extrabold tabular-nums">
                              {countdown.shortLabel}
                            </span>
                          </div>
                        ) : (
                          <div className="px-3 py-2 rounded-3 border border-[var(--color-success-border)] bg-[var(--color-success-soft)] text-xs font-semibold text-[var(--color-success)]">
                            Saved as completed{" "}
                            {target.completedAt
                              ? `on ${new Date(target.completedAt).toLocaleString("en-IN")}`
                              : "successfully"}
                            .
                          </div>
                        )}

                        {resolvedTopics.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {resolvedTopics.map((tp) => {
                              const topicDone = completedSet.has(tp.id);
                              return (
                                <span
                                  key={tp.id}
                                  className="badge rounded-pill px-2.5 py-1 text-[11px] font-semibold whitespace-normal text-left"
                                  style={{
                                    backgroundColor: `var(--color-${tp.subject.toLowerCase()}-soft)`,
                                    color: `var(--color-${tp.subject.toLowerCase()}-ink)`,
                                    border: `1px solid var(--color-${tp.subject.toLowerCase()}-border)`,
                                  }}
                                >
                                  {tp.subject} (Unit {tp.unitNumber}): {tp.text}
                                  {topicDone ? " (Done)" : ""}
                                </span>
                              );
                            })}
                          </div>
                        )}

                        {target.customTopicsText && (
                          <div className="p-2.5 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs text-[var(--text-secondary)] whitespace-pre-line break-words leading-relaxed">
                            {target.customTopicsText}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)]">
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              className="btn btn-link btn-sm p-0 text-xs font-semibold text-decoration-none"
                              onClick={() =>
                                setPreviewState({
                                  targets: [target],
                                  headingText: `Good Morning, ${effectiveStudentName}! Today Is Your Study Target (${getDateBadgeText(
                                    target.targetDate,
                                  )})`,
                                })
                              }
                            >
                              Preview Good Morning email
                            </button>

                            {!currentUser &&
                              emailConfig.recipientEmail &&
                              emailConfig.appsScriptUrl && (
                                <button
                                  type="button"
                                  className="btn btn-link btn-sm p-0 text-xs font-semibold text-decoration-none"
                                  disabled={isSendingEmail}
                                  onClick={() => onSendReminderNow(target)}
                                >
                                  Send email reminder now
                                </button>
                              )}
                          </div>

                          <button
                            type="button"
                            className="btn btn-link btn-sm p-0 text-xs font-semibold text-danger text-decoration-none"
                            onClick={() => onDeleteTarget(target.id)}
                          >
                            Delete
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            <TargetEmailSetup
              key={currentUser?.id || "guest"}
              currentUser={currentUser}
              defaultStudentName={studentName}
              emailConfig={emailConfig}
              targets={targets}
              isSyncing={isSyncing}
              isSendingEmail={isSendingEmail}
              onSaveEmailConfig={onSaveEmailConfig}
              onSyncNow={onSyncNow}
              onSendReminderNow={onSendReminderNow}
              onOpenPreview={openGeneralEmailPreview}
              onNotify={onNotify}
            />
          </div>
        </div>
      </div>

      <EmailPreviewModal
        isOpen={Boolean(previewState)}
        onClose={() => setPreviewState(null)}
        onOpenTargets={handleOpenTargetsFromPreview}
        studentName={effectiveStudentName}
        previewTargets={previewState ? previewState.targets : []}
        headingText={previewState ? previewState.headingText : ""}
        topicLookup={topicLookup}
      />

      {honestyTarget && (
        <div
          className="confirm-modal-overlay fixed inset-0 flex items-center justify-center p-4"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setHonestyTarget(null);
            }
          }}
        >
          <div
            className="confirm-modal-card w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-4 p-4 sm:p-5 shadow-lg flex flex-col gap-3.5"
            role="dialog"
            aria-modal="true"
            aria-labelledby="honesty-check-title"
            aria-describedby="honesty-check-desc"
          >
            <div className="flex items-start gap-3">
              <span
                className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: "var(--color-success-soft)",
                  color: "var(--color-success)",
                  border: "1px solid var(--color-success-border)",
                }}
                aria-hidden="true"
              >
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
                  <path d="m9 12 2 2 4-4" />
                </svg>
              </span>
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--color-success)] block mb-0.5">
                  Honest Progress Check
                </span>
                <h2
                  id="honesty-check-title"
                  className="text-lg sm:text-xl font-extrabold mb-1 text-[var(--text-primary)]"
                >
                  Have You Genuinely Completed This Task?
                </h2>
                <p
                  id="honesty-check-desc"
                  className="text-xs sm:text-sm text-[var(--text-secondary)] mb-0 leading-relaxed"
                >
                  Are you honestly saying you have studied and completed your task completely — genuinely finished rather than just checking it off?
                </p>
              </div>
            </div>

            <div className="p-3 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs flex flex-col gap-1">
              <span className="font-bold text-[var(--text-primary)]">
                {honestyTarget.title}
              </span>
              <span className="text-[var(--text-muted)]">
                Scheduled for {formatReadableDate(honestyTarget.targetDate)} at{" "}
                {formatTime12Hour(honestyTarget.targetTime)}
              </span>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                className="btn btn-outline-secondary rounded-3 font-semibold px-3.5 py-2 text-xs sm:text-sm"
                onClick={() => setHonestyTarget(null)}
              >
                Not Yet — Keep Studying
              </button>
              <button
                type="button"
                className="btn contact-submit-green rounded-3 font-bold px-4 py-2 text-xs sm:text-sm"
                onClick={() => {
                  const targetId = honestyTarget.id;
                  setHonestyTarget(null);
                  onToggleTargetComplete(targetId, tickLinkedTopics);
                }}
              >
                Yes, Honestly Completed
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
