import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import BackToTop from "./components/BackToTop";
import ConfirmModal from "./components/ConfirmModal";
import DashboardSummary from "./components/DashboardSummary";
import Footer from "./components/Footer";
import Header from "./components/Header";
import HeroCarousel from "./components/HeroCarousel";
import RoadmapSection from "./components/RoadmapSection";
import StickyProgressBar from "./components/StickyProgressBar";
import ToastContainer from "./components/ToastContainer";
import Toolbar from "./components/Toolbar";
import { SYLLABUS } from "./data/syllabus";
import {
  computeSyllabusStats,
  getDefaultExpandedUnitIds,
  getSubjectSlug,
} from "./utils/progress";
import {
  buildExportPayload,
  collectValidTopicIds,
  getInitialTheme,
  loadSavedProgress,
  loadTestRecords,
  saveProgress,
  saveTestRecords,
  saveThemePreference,
  validateImportedProgress,
} from "./utils/storage";

export default function App() {
  const validTopicIds = useMemo(() => collectValidTopicIds(SYLLABUS), []);

  const [initialLoaded] = useState(() => loadSavedProgress());
  const [storageAvailable, setStorageAvailable] = useState(
    initialLoaded.storageAvailable,
  );
  const [completedIds, setCompletedIds] = useState(initialLoaded.completedIds);
  const [revisedIds, setRevisedIds] = useState(initialLoaded.revisedIds);
  const [examDate, setExamDate] = useState(initialLoaded.examDate);
  const [testRecords, setTestRecords] = useState(() => loadTestRecords());
  const [isTestFormOpen, setIsTestFormOpen] = useState(false);
  const [theme, setTheme] = useState(() => getInitialTheme());

  const [activeSubject, setActiveSubject] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const completedSet = useMemo(() => new Set(completedIds), [completedIds]);
  const revisedSet = useMemo(() => new Set(revisedIds), [revisedIds]);

  const stats = useMemo(
    () => computeSyllabusStats(SYLLABUS, completedSet, revisedSet),
    [completedSet, revisedSet],
  );

  const [expandedUnitIds, setExpandedUnitIds] = useState(() =>
    getDefaultExpandedUnitIds(stats.subjects),
  );
  const [isPrinting, setIsPrinting] = useState(false);

  const [highlightedTopicId, setHighlightedTopicId] = useState(null);
  const [justCompletedUnitId, setJustCompletedUnitId] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [toasts, setToasts] = useState([]);

  const toastCounterRef = useRef(0);
  const highlightTimerRef = useRef(null);
  const celebrationTimerRef = useRef(null);
  const storageWarnedRef = useRef(!initialLoaded.storageAvailable);

  const addToast = useCallback((message, type = "info") => {
    toastCounterRef.current += 1;
    const id = toastCounterRef.current;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.setAttribute("data-bs-theme", theme);
    saveThemePreference(theme);
  }, [theme]);

  const persistSnapshot = useCallback(
    (nextCompletedIds, nextRevisedIds, nextExamDate) => {
      const saved = saveProgress({
        completedIds: nextCompletedIds,
        revisedIds: nextRevisedIds,
        examDate: nextExamDate,
      });
      if (!saved) {
        setStorageAvailable(false);
        if (!storageWarnedRef.current) {
          storageWarnedRef.current = true;
          addToast(
            "Could not save progress to browser local storage. Changes will stay active for this session only.",
            "warning",
          );
        }
      }
    },
    [addToast],
  );

  useEffect(() => {
    function handleBeforePrint() {
      flushSync(() => {
        setIsPrinting(true);
      });
    }
    function handleAfterPrint() {
      setIsPrinting(false);
    }

    window.addEventListener("beforeprint", handleBeforePrint);
    window.addEventListener("afterprint", handleAfterPrint);

    return () => {
      window.removeEventListener("beforeprint", handleBeforePrint);
      window.removeEventListener("afterprint", handleAfterPrint);
      if (highlightTimerRef.current) {
        window.clearTimeout(highlightTimerRef.current);
      }
      if (celebrationTimerRef.current) {
        window.clearTimeout(celebrationTimerRef.current);
      }
    };
  }, []);

  const topicLookup = useMemo(() => {
    const map = new Map();
    for (const subjectEntry of SYLLABUS) {
      for (const unit of subjectEntry.units) {
        for (const topic of unit.topics) {
          map.set(topic.id, { subject: subjectEntry.subject, unit, topic });
        }
      }
    }
    return map;
  }, []);

  const filterCounts = useMemo(() => {
    let all = 0;
    let pending = 0;
    let completed = 0;
    let needsRevision = 0;

    for (const subjectEntry of SYLLABUS) {
      if (
        activeSubject !== "All" &&
        subjectEntry.subject !== activeSubject
      ) {
        continue;
      }
      for (const unit of subjectEntry.units) {
        for (const topic of unit.topics) {
          all += 1;
          const isDone = completedSet.has(topic.id);
          const isRev = revisedSet.has(topic.id);
          if (isDone) {
            completed += 1;
            if (!isRev) {
              needsRevision += 1;
            }
          } else {
            pending += 1;
          }
        }
      }
    }

    return { all, pending, completed, needsRevision };
  }, [activeSubject, completedSet, revisedSet]);

  const visibleSubjects = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    const list = [];

    for (const subjectEntry of SYLLABUS) {
      if (
        activeSubject !== "All" &&
        subjectEntry.subject !== activeSubject
      ) {
        continue;
      }

      const filteredUnits = [];
      for (const unit of subjectEntry.units) {
        const unitTitleMatches =
          normalizedQuery.length > 0 &&
          (unit.title.toLowerCase().includes(normalizedQuery) ||
            `unit ${unit.unit}`.includes(normalizedQuery));

        const visibleTopics = [];
        unit.topics.forEach((topic, idx) => {
          const isDone = completedSet.has(topic.id);
          const isRev = revisedSet.has(topic.id);

          if (statusFilter === "pending" && isDone) {
            return;
          }
          if (statusFilter === "completed" && !isDone) {
            return;
          }
          if (statusFilter === "needs_revision" && (!isDone || isRev)) {
            return;
          }

          if (
            normalizedQuery &&
            !unitTitleMatches &&
            !topic.text.toLowerCase().includes(normalizedQuery)
          ) {
            return;
          }

          visibleTopics.push({
            ...topic,
            topicNumber: idx + 1,
          });
        });

        if (visibleTopics.length > 0) {
          filteredUnits.push({
            ...unit,
            visibleTopics,
          });
        }
      }

      if (filteredUnits.length > 0) {
        list.push({
          subject: subjectEntry.subject,
          slug: getSubjectSlug(subjectEntry.subject),
          units: filteredUnits,
        });
      }
    }

    return list;
  }, [activeSubject, searchQuery, statusFilter, completedSet, revisedSet]);

  const forceExpandUnits =
    isPrinting || searchQuery.trim().length > 0 || statusFilter !== "all";

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const handleJumpToSubject = useCallback((subjectName) => {
    setActiveSubject(subjectName);
    window.setTimeout(() => {
      const targetEl = document.getElementById("roadmap-panel");
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 40);
  }, []);

  const handleContinueNextTopic = useCallback(
    (nextTopic) => {
      if (!nextTopic) {
        return;
      }

      if (activeSubject !== "All" && activeSubject !== nextTopic.subject) {
        setActiveSubject(nextTopic.subject);
      }
      if (searchQuery) {
        setSearchQuery("");
      }
      if (statusFilter === "completed" || statusFilter === "needs_revision") {
        setStatusFilter("all");
      }

      setExpandedUnitIds((prev) => {
        const next = new Set(prev);
        next.add(nextTopic.unitId);
        return next;
      });

      setHighlightedTopicId(nextTopic.topicId);
      if (highlightTimerRef.current) {
        window.clearTimeout(highlightTimerRef.current);
      }
      highlightTimerRef.current = window.setTimeout(() => {
        setHighlightedTopicId(null);
      }, 2600);

      window.setTimeout(() => {
        const rowEl = document.getElementById(`topic-row-${nextTopic.topicId}`);
        if (rowEl) {
          rowEl.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 80);
    },
    [activeSubject, searchQuery, statusFilter],
  );

  const handleToggleTopicCheck = useCallback(
    (topicId, field, checked) => {
      if (field === "completed") {
        const meta = topicLookup.get(topicId);
        if (meta && checked) {
          const unitTopics = meta.unit.topics;
          const prevCompletedInUnit = unitTopics.filter((t) =>
            completedSet.has(t.id),
          ).length;
          const willCompleteUnit =
            prevCompletedInUnit === unitTopics.length - 1 &&
            !completedSet.has(topicId);

          if (willCompleteUnit) {
            setJustCompletedUnitId(meta.unit.id);
            if (celebrationTimerRef.current) {
              window.clearTimeout(celebrationTimerRef.current);
            }
            celebrationTimerRef.current = window.setTimeout(() => {
              setJustCompletedUnitId(null);
            }, 2400);

            addToast(
              `Unit completed! Well done, Tanisha Chandel! (Unit ${meta.unit.unit}: ${meta.unit.title})`,
              "success",
            );
          }

          const validCompletedBefore = completedIds.filter((id) =>
            validTopicIds.has(id),
          ).length;
          if (
            validCompletedBefore === stats.overall.totalTopics - 1 &&
            !completedSet.has(topicId)
          ) {
            addToast(
              `Congratulations, Tanisha Chandel! All ${stats.overall.totalTopics} topics are now completed!`,
              "success",
            );
          }
        }

        const nextCompleted = (() => {
          const next = new Set(completedIds);
          if (checked) {
            next.add(topicId);
          } else {
            next.delete(topicId);
          }
          return Array.from(next);
        })();
        setCompletedIds(nextCompleted);
        persistSnapshot(nextCompleted, revisedIds, examDate);
      } else if (field === "revised") {
        const nextRevised = (() => {
          const next = new Set(revisedIds);
          if (checked) {
            next.add(topicId);
          } else {
            next.delete(topicId);
          }
          return Array.from(next);
        })();
        setRevisedIds(nextRevised);
        persistSnapshot(completedIds, nextRevised, examDate);
      }
    },
    [
      topicLookup,
      completedSet,
      completedIds,
      revisedIds,
      examDate,
      validTopicIds,
      stats.overall.totalTopics,
      addToast,
      persistSnapshot,
    ],
  );

  const handleToggleUnitExpand = useCallback((unitId) => {
    setExpandedUnitIds((prev) => {
      const next = new Set(prev);
      if (next.has(unitId)) {
        next.delete(unitId);
      } else {
        next.add(unitId);
      }
      return next;
    });
  }, []);

  const handleExpandAll = useCallback(() => {
    const allVisibleUnitIds = new Set(expandedUnitIds);
    for (const subjectEntry of visibleSubjects) {
      for (const unit of subjectEntry.units) {
        allVisibleUnitIds.add(unit.id);
      }
    }
    setExpandedUnitIds(allVisibleUnitIds);
  }, [expandedUnitIds, visibleSubjects]);

  const handleCollapseAll = useCallback(() => {
    const visibleIds = new Set();
    for (const subjectEntry of visibleSubjects) {
      for (const unit of subjectEntry.units) {
        visibleIds.add(unit.id);
      }
    }
    setExpandedUnitIds((prev) => {
      const next = new Set(prev);
      for (const id of visibleIds) {
        next.delete(id);
      }
      return next;
    });
  }, [visibleSubjects]);

  const handleMarkUnitComplete = useCallback(
    (unit) => {
      const unitIds = unit.topics.map((t) => t.id);
      const alreadyDone = unitIds.every((id) => completedSet.has(id));
      if (alreadyDone) {
        return;
      }

      const nextSet = new Set(completedIds);
      for (const id of unitIds) {
        nextSet.add(id);
      }
      const nextCompleted = Array.from(nextSet);
      setCompletedIds(nextCompleted);
      persistSnapshot(nextCompleted, revisedIds, examDate);

      setJustCompletedUnitId(unit.id);
      if (celebrationTimerRef.current) {
        window.clearTimeout(celebrationTimerRef.current);
      }
      celebrationTimerRef.current = window.setTimeout(() => {
        setJustCompletedUnitId(null);
      }, 2400);

      addToast(
        `Unit completed! Well done, Tanisha Chandel! (Unit ${unit.unit}: ${unit.title})`,
        "success",
      );
    },
    [completedSet, completedIds, revisedIds, examDate, persistSnapshot, addToast],
  );

  const handleRequestClearUnit = useCallback((unit) => {
    setConfirmState({
      type: "clear_unit",
      unit,
      title: `Clear Unit ${unit.unit} progress?`,
      message: `This will remove all Completed and Revised marks for all ${unit.topics.length} topics in Unit ${unit.unit}: ${unit.title}.`,
      confirmLabel: "Clear unit",
    });
  }, []);

  const handleRequestResetAll = useCallback(() => {
    setConfirmState({
      type: "reset_all",
      title: "Reset all study progress?",
      message: `This will remove all Completed and Revised marks across all ${stats.overall.totalTopics} topics. Export a backup first if you want to keep a copy.`,
      confirmLabel: "Reset all progress",
    });
  }, [stats.overall.totalTopics]);

  const handleConfirmModalAction = useCallback(() => {
    if (!confirmState) {
      return;
    }

    if (confirmState.type === "clear_unit" && confirmState.unit) {
      const unitTopicIds = new Set(confirmState.unit.topics.map((t) => t.id));
      const nextCompleted = completedIds.filter((id) => !unitTopicIds.has(id));
      const nextRevised = revisedIds.filter((id) => !unitTopicIds.has(id));
      setCompletedIds(nextCompleted);
      setRevisedIds(nextRevised);
      persistSnapshot(nextCompleted, nextRevised, examDate);
      addToast(
        `Cleared all marks for Unit ${confirmState.unit.unit}: ${confirmState.unit.title}.`,
        "info",
      );
    } else if (confirmState.type === "reset_all") {
      setCompletedIds([]);
      setRevisedIds([]);
      persistSnapshot([], [], examDate);
      const freshStats = computeSyllabusStats(SYLLABUS, new Set(), new Set());
      setExpandedUnitIds(getDefaultExpandedUnitIds(freshStats.subjects));
      addToast("All study progress has been reset.", "info");
    }

    setConfirmState(null);
  }, [confirmState, completedIds, revisedIds, examDate, persistSnapshot, addToast]);

  const handleExportProgress = useCallback(() => {
    const payload = buildExportPayload({
      completedIds,
      revisedIds,
      examDate,
      testRecords,
    });
    const jsonText = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonText], { type: "application/json" });
    const url = URL.createObjectURL(blob);

    const today = new Date().toISOString().slice(0, 10);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `neet-2026-progress-backup-${today}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);

    addToast(
      "Progress backup file downloaded successfully.",
      "success",
    );
  }, [completedIds, revisedIds, examDate, testRecords, addToast]);

  const handleImportFile = useCallback(
    async (file) => {
      try {
        const text = await file.text();
        const result = validateImportedProgress(text, validTopicIds);
        if (!result.ok) {
          addToast(result.error, "error");
          return;
        }

        const nextExamDate = result.examDate || examDate;
        setCompletedIds(result.completedIds);
        setRevisedIds(result.revisedIds);
        if (result.examDate) {
          setExamDate(result.examDate);
        }
        persistSnapshot(result.completedIds, result.revisedIds, nextExamDate);
        if (result.testRecords) {
          setTestRecords(result.testRecords);
          saveTestRecords(result.testRecords);
        }

        const nextStats = computeSyllabusStats(
          SYLLABUS,
          new Set(result.completedIds),
          new Set(result.revisedIds),
        );
        setExpandedUnitIds(getDefaultExpandedUnitIds(nextStats.subjects));

        const extraNote =
          result.ignoredCount > 0
            ? ` (${result.ignoredCount} unknown entries were ignored.)`
            : "";
        addToast(
          `Progress restored: ${result.completedIds.length} completed and ${result.revisedIds.length} revised topics loaded.${extraNote}`,
          "success",
        );
      } catch {
        addToast(
          "Could not read the selected file. Please try again with a valid backup file.",
          "error",
        );
      }
    },
    [validTopicIds, examDate, persistSnapshot, addToast],
  );

  const handleSaveTestRecord = useCallback(
    (newRecord) => {
      const nextRecords = [...testRecords, newRecord];
      setTestRecords(nextRecords);
      const saved = saveTestRecords(nextRecords);
      if (!saved) {
        addToast(
          "Could not save test marks to browser local storage. The score will stay for this session only.",
          "warning",
        );
      } else {
        addToast(
          `Saved ${newRecord.title}: ${newRecord.total} of ${newRecord.maxTotal} marks.`,
          "success",
        );
      }
    },
    [testRecords, addToast],
  );

  const handleDeleteTestRecord = useCallback(
    (recordId) => {
      const nextRecords = testRecords.filter((item) => item.id !== recordId);
      setTestRecords(nextRecords);
      saveTestRecords(nextRecords);
      addToast("Practice test entry removed.", "info");
    },
    [testRecords, addToast],
  );

  const handleSaveExamDate = useCallback(
    (newDate) => {
      setExamDate(newDate);
      persistSnapshot(completedIds, revisedIds, newDate);
      if (newDate) {
        addToast("Examination date saved.", "success");
      } else {
        addToast("Examination countdown removed.", "info");
      }
    },
    [completedIds, revisedIds, persistSnapshot, addToast],
  );

  const handlePrint = useCallback(() => {
    flushSync(() => {
      setIsPrinting(true);
    });
    window.print();
  }, []);

  const handleResetFilters = useCallback(() => {
    setSearchQuery("");
    setStatusFilter("all");
  }, []);

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div className="print-only-header" aria-hidden="true">
        <h1>NEET (UG) 2026 Syllabus Checklist and Progress Tracker</h1>
        <p>
          Student: Tanisha Chandel &middot; Overall Progress:{" "}
          {stats.overall.completedTopics} of {stats.overall.totalTopics} topics completed ({stats.overall.completedPercent}%) &middot; Revised:{" "}
          {stats.overall.revisedTopics} of {stats.overall.totalTopics} topics ({stats.overall.revisedPercent}%)
        </p>
      </div>

      <Header theme={theme} onToggleTheme={handleToggleTheme} />

      <HeroCarousel overall={stats.overall} />

      <StickyProgressBar
        overall={stats.overall}
        subjects={stats.subjects}
        onSelectSubject={handleJumpToSubject}
      />

      <main id="main-content" className="main-content flex-1 py-6 sm:py-8">
        <DashboardSummary
          overall={stats.overall}
          subjects={stats.subjects}
          nextIncompleteTopic={stats.nextIncompleteTopic}
          examDate={examDate}
          onSaveExamDate={handleSaveExamDate}
          onSelectSubject={handleJumpToSubject}
          onContinueNextTopic={handleContinueNextTopic}
          storageAvailable={storageAvailable}
          testRecords={testRecords}
          isTestFormOpen={isTestFormOpen}
          onToggleTestForm={setIsTestFormOpen}
          onSaveTestRecord={handleSaveTestRecord}
          onDeleteTestRecord={handleDeleteTestRecord}
        />

        <Toolbar
          activeSubject={activeSubject}
          onSelectSubject={setActiveSubject}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          filterCounts={filterCounts}
          onExpandAll={handleExpandAll}
          onCollapseAll={handleCollapseAll}
          onExportProgress={handleExportProgress}
          onImportFile={handleImportFile}
          onRequestResetAll={handleRequestResetAll}
          onPrint={handlePrint}
        />

        <RoadmapSection
          visibleSubjects={visibleSubjects}
          subjectMap={stats.subjectMap}
          unitMap={stats.unitMap}
          completedSet={completedSet}
          revisedSet={revisedSet}
          expandedUnitIds={expandedUnitIds}
          forceExpandUnits={forceExpandUnits}
          searchQuery={searchQuery}
          statusFilter={statusFilter}
          highlightedTopicId={highlightedTopicId}
          justCompletedUnitId={justCompletedUnitId}
          onToggleTopicCheck={handleToggleTopicCheck}
          onToggleUnitExpand={handleToggleUnitExpand}
          onMarkUnitComplete={handleMarkUnitComplete}
          onRequestClearUnit={handleRequestClearUnit}
          onResetFilters={handleResetFilters}
        />
      </main>

      <Footer theme={theme} />

      <BackToTop />

      <ConfirmModal
        isOpen={Boolean(confirmState)}
        title={confirmState ? confirmState.title : ""}
        message={confirmState ? confirmState.message : ""}
        confirmLabel={confirmState ? confirmState.confirmLabel : "Confirm"}
        onConfirm={handleConfirmModalAction}
        onCancel={() => setConfirmState(null)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
