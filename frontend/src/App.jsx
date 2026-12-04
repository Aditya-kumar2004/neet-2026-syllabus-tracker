import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import AuthPortalPage from "./components/AuthPortalPage";
import AdminPanelPage from "./components/AdminPanelPage";
import BackToTop from "./components/BackToTop";
import ConfirmModal from "./components/ConfirmModal";
import DashboardSummary from "./components/DashboardSummary";
import Footer from "./components/Footer";
import Header from "./components/Header";
import HeroCarousel from "./components/HeroCarousel";
import LandingPage from "./components/LandingPage";
import RoadmapSection from "./components/RoadmapSection";
import StickyProgressBar from "./components/StickyProgressBar";
import TargetPlannerPage from "./components/TargetPlannerPage";
import OnlineTestCenterPage from "./components/OnlineTestCenterPage";
import ToastContainer from "./components/ToastContainer";
import Toolbar from "./components/Toolbar";
import { SYLLABUS } from "./data/syllabus";
import {
  loadSavedAuthToken,
  saveAuthToken,
  testsApi,
  trackerApi,
} from "./utils/apiClient";
import {
  computeSyllabusStats,
  formatDoctorName,
  getDefaultExpandedUnitIds,
  getSubjectSlug,
} from "./utils/progress";
import {
  buildExportPayload,
  collectValidTopicIds,
  getInitialTheme,
  loadAlarmSetting,
  loadEmailConfig,
  loadSavedProgress,
  loadStudyTargets,
  loadTestRecords,
  saveAlarmSetting,
  saveEmailConfig,
  saveProgress,
  saveStudyTargets,
  saveTestRecords,
  saveThemePreference,
  validateImportedProgress,
} from "./utils/storage";
import {
  addDaysToDateString,
  formatDurationLabel,
  formatReadableDate,
  formatTime12Hour,
  getLocalDateString,
  resolveTargetTopics,
  sendInstantReminderViaAppsScript,
  syncTargetsToAppsScript,
} from "./utils/targetReminders";
import { playSingleChime, unlockAudioPlayback } from "./utils/alarmAudio";

function normalizeAuthRoute(pathname) {
  const clean =
    String(pathname || "/")
      .trim()
      .toLowerCase()
      .replace(/\/+$/, "") || "/";
  if (
    clean === "/login" ||
    clean === "/register" ||
    clean === "/forgot-password" ||
    clean === "/admin"
  ) {
    return clean;
  }
  return "/";
}

export default function App() {
  const validTopicIds = useMemo(() => collectValidTopicIds(SYLLABUS), []);

  const [routePath, setRoutePath] = useState(() => {
    if (typeof window === "undefined") {
      return "/";
    }
    const normalized = normalizeAuthRoute(window.location.pathname);
    if (window.location.pathname !== normalized) {
      window.history.replaceState(
        {},
        "",
        `${normalized}${window.location.hash || ""}`,
      );
    }
    return normalized;
  });
  const [authPrefill, setAuthPrefill] = useState({
    email: "",
    notice: "",
    step: "form",
    otpMessage: "",
    blockedMessage: "",
  });

  const [authToken, setAuthToken] = useState(() => loadSavedAuthToken());
  const [currentUser, setCurrentUser] = useState(null);
  const [isAuthChecking, setIsAuthChecking] = useState(() =>
    Boolean(loadSavedAuthToken()),
  );
  const studentName = currentUser ? formatDoctorName(currentUser) : "Future Doctor";

  const [initialLoaded] = useState(() => loadSavedProgress());
  const [storageAvailable, setStorageAvailable] = useState(
    initialLoaded.storageAvailable,
  );
  const [completedIds, setCompletedIds] = useState(initialLoaded.completedIds);
  const [revisedIds, setRevisedIds] = useState(initialLoaded.revisedIds);
  const [examDate, setExamDate] = useState(initialLoaded.examDate);
  const [testRecords, setTestRecords] = useState(() => loadTestRecords());
  const [isTestFormOpen, setIsTestFormOpen] = useState(false);
  const [studyTargets, setStudyTargets] = useState(() =>
    loadStudyTargets(validTopicIds),
  );
  const [emailConfig, setEmailConfig] = useState(() => loadEmailConfig());
  const [isSyncingTargets, setIsSyncingTargets] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [activePage, setActivePage] = useState(() => {
    if (typeof window === "undefined") {
      return "roadmap";
    }
    if (window.location.hash === "#targets") {
      return "targets";
    }
    if (window.location.hash === "#tests") {
      return "tests";
    }
    return "roadmap";
  });
  const [onlineTests, setOnlineTests] = useState([]);
  const [onlineAttempts, setOnlineAttempts] = useState([]);
  const [onlineTestsLoading, setOnlineTestsLoading] = useState(false);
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
  const [preStartAlertTarget, setPreStartAlertTarget] = useState(null);
  const [toasts, setToasts] = useState([]);

  const toastCounterRef = useRef(0);
  const highlightTimerRef = useRef(null);
  const celebrationTimerRef = useRef(null);
  const storageWarnedRef = useRef(!initialLoaded.storageAvailable);
  const notifiedPreStartRef = useRef(new Set());
  const lastBackendReminderPingRef = useRef(0);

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

  // Trigger a 5-minute pre-start reminder popup + chime when a scheduled target is about to start today.
  useEffect(() => {
    if (!currentUser || studyTargets.length === 0) {
      return undefined;
    }

    const checkUpcomingStarts = () => {
      const now = new Date();
      const nowMs = now.getTime();
      const todayStr = getLocalDateString(now);

      for (const target of studyTargets) {
        if (
          target.status !== "active" ||
          target.targetDate !== todayStr ||
          !target.startTime ||
          !/^\d{2}:\d{2}$/.test(target.startTime)
        ) {
          continue;
        }

        const key = `${target.id}|${target.targetDate}|${target.startTime}`;
        if (notifiedPreStartRef.current.has(key)) {
          continue;
        }

        const [y, m, d] = target.targetDate.split("-").map(Number);
        const [sh, sm] = target.startTime.split(":").map(Number);
        const [eh, em] = (target.targetTime || "23:59").split(":").map(Number);
        const startMs = new Date(y, m - 1, d, sh, sm, 0).getTime();
        const endMs = new Date(y, m - 1, d, eh, em, 59).getTime();
        const diffMs = startMs - nowMs;

        // Trigger popup within 5 mins before start, or up to 45s after start if created/resumed right on time.
        if (diffMs > -45 * 1000 && diffMs <= 5 * 60 * 1000 && nowMs <= endMs) {
          notifiedPreStartRef.current.add(key);
          const minutesLeft = diffMs <= 0 ? 0 : Math.max(1, Math.ceil(diffMs / 60000));
          setPreStartAlertTarget({ ...target, minutesLeft });
          try {
            playSingleChime();
          } catch {
            // Audio autoplay can be restricted until user interacts; keep alert popup visible.
          }
          addToast(
            minutesLeft === 0
              ? `Starting right now: ${target.title}`
              : `Starting in ${minutesLeft} ${minutesLeft === 1 ? "minute" : "minutes"}: ${target.title}`,
            "info",
          );
          if (authToken) {
            lastBackendReminderPingRef.current = nowMs;
            trackerApi.checkDueReminders(authToken).catch(() => {});
          }
          break;
        }
      }

      // Keep Render server awake & trigger backend email sweep every 60s when today has upcoming targets.
      if (authToken && nowMs - lastBackendReminderPingRef.current >= 60000) {
        const hasUpcomingToday = studyTargets.some(
          (t) =>
            t.status === "active" &&
            t.targetDate === todayStr &&
            t.startTime &&
            t.emailReminderEnabled !== false,
        );
        if (hasUpcomingToday) {
          lastBackendReminderPingRef.current = nowMs;
          trackerApi.checkDueReminders(authToken).catch(() => {});
        }
      }
    };

    const handleVisibilityCheck = () => {
      if (document.visibilityState === "visible") {
        checkUpcomingStarts();
      }
    };

    const initialTimer = window.setTimeout(checkUpcomingStarts, 150);
    const intervalId = window.setInterval(checkUpcomingStarts, 5000);
    document.addEventListener("visibilitychange", handleVisibilityCheck);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityCheck);
    };
  }, [currentUser, authToken, studyTargets, addToast]);

  const persistSnapshot = useCallback(
    (nextCompletedIds, nextRevisedIds, nextExamDate, themeOverride = theme) => {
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
      if (authToken) {
        trackerApi
          .saveProgress(authToken, {
            completedIds: nextCompletedIds,
            revisedIds: nextRevisedIds,
            examDate: nextExamDate,
            alarmSetting: loadAlarmSetting(),
            theme: themeOverride,
          })
          .catch((err) => {
            addToast(
              err.message || "Could not save syllabus progress right now.",
              "warning",
            );
          });
      }
    },
    [authToken, theme, addToast],
  );

  const hydrateStateFromBackend = useCallback(
    (data) => {
      if (!data) {
        return;
      }

      if (data.user) {
        setCurrentUser(data.user);
        const currentLocalEmail = loadEmailConfig();
        const mergedEmail = {
          ...currentLocalEmail,
          recipientEmail: data.user.email,
          studentName: formatDoctorName(data.user),
        };
        setEmailConfig(mergedEmail);
        saveEmailConfig(mergedEmail);
      }

      if (data.progress) {
        const nextCompleted = Array.isArray(data.progress.completedIds)
          ? data.progress.completedIds.filter((id) => validTopicIds.has(id))
          : [];
        const nextRevised = Array.isArray(data.progress.revisedIds)
          ? data.progress.revisedIds.filter((id) => validTopicIds.has(id))
          : [];
        const nextExamDate =
          typeof data.progress.examDate === "string"
            ? data.progress.examDate
            : "";
        const nextTheme = data.progress.theme === "dark" ? "dark" : "light";

        setCompletedIds(nextCompleted);
        setRevisedIds(nextRevised);
        setExamDate(nextExamDate);
        setTheme(nextTheme);
        saveProgress({
          completedIds: nextCompleted,
          revisedIds: nextRevised,
          examDate: nextExamDate,
        });
        if (data.progress.alarmSetting) {
          saveAlarmSetting(data.progress.alarmSetting);
        }

        const nextStats = computeSyllabusStats(
          SYLLABUS,
          new Set(nextCompleted),
          new Set(nextRevised),
        );
        setExpandedUnitIds(getDefaultExpandedUnitIds(nextStats.subjects));
      }

      if (Array.isArray(data.testRecords)) {
        setTestRecords(data.testRecords);
        saveTestRecords(data.testRecords);
      }

      if (Array.isArray(data.studyTargets)) {
        setStudyTargets(data.studyTargets);
        saveStudyTargets(data.studyTargets);
      }
    },
    [validTopicIds],
  );

  useEffect(() => {
    if (!authToken || currentUser) {
      return undefined;
    }
    let cancelled = false;
    trackerApi
      .fetchState(authToken)
      .then((data) => {
        if (!cancelled) {
          hydrateStateFromBackend(data);
        }
      })
      .catch((err) => {
        if (cancelled) {
          return;
        }
        if (err.status === 401 || err.status === 403) {
          saveAuthToken("");
          setAuthToken("");
          setCurrentUser(null);
          if (err.data?.code === "ACCOUNT_BLOCKED") {
            setAuthPrefill({
              email: "",
              notice: "",
              step: "form",
              otpMessage: "",
              blockedMessage:
                err.message ||
                "You have been blocked. Please contact the NTA team through the Contact page.",
            });
            setRoutePath("/login");
            if (typeof window !== "undefined") {
              window.history.replaceState(null, "", "/login");
            }
          }
        } else {
          addToast(
            err.message || "Could not restore your saved workspace right now.",
            "warning",
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsAuthChecking(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authToken, currentUser, hydrateStateFromBackend, addToast]);

  const handleAuthSuccess = useCallback(
    async (token, user) => {
      saveAuthToken(token);
      setAuthToken(token);
      setCurrentUser(user);
      setIsAuthChecking(false);
      const wantsTargetsHash =
        typeof window !== "undefined" && window.location.hash === "#targets";
      setActivePage(wantsTargetsHash ? "targets" : "roadmap");
      setRoutePath("/");
      if (typeof window !== "undefined" && window.location.pathname !== "/") {
        window.history.replaceState(
          null,
          "",
          wantsTargetsHash ? "/#targets" : "/",
        );
      }

      const currentLocalEmail = loadEmailConfig();
      const updatedConfig = {
        ...currentLocalEmail,
        recipientEmail: user.email,
        studentName: formatDoctorName(user),
      };
      setEmailConfig(updatedConfig);
      saveEmailConfig(updatedConfig);

      try {
        const stateData = await trackerApi.fetchState(token);
        hydrateStateFromBackend(stateData);
      } catch (err) {
        addToast(
          err.message ||
            "Signed in successfully, though loading your saved progress encountered a temporary issue.",
          "warning",
        );
      }
    },
    [hydrateStateFromBackend, addToast],
  );

  const handleLogout = useCallback(() => {
    saveAuthToken("");
    setAuthToken("");
    setCurrentUser(null);
    setIsAuthChecking(false);
    setActivePage("roadmap");
    setRoutePath("/");
    if (typeof window !== "undefined" && window.location.pathname !== "/") {
      window.history.replaceState(null, "", "/");
    }
    setCompletedIds([]);
    setRevisedIds([]);
    setExamDate("");
    setTestRecords([]);
    setStudyTargets([]);
    setOnlineTests([]);
    setOnlineAttempts([]);
    saveProgress({ completedIds: [], revisedIds: [], examDate: "" });
    saveTestRecords([]);
    saveStudyTargets([]);
    saveEmailConfig({
      recipientEmail: "",
      studentName: "",
      appsScriptUrl: "",
      lastSyncedAt: "",
    });
    setEmailConfig({
      recipientEmail: "",
      studentName: "",
      appsScriptUrl: "",
      lastSyncedAt: "",
    });
    const freshStats = computeSyllabusStats(SYLLABUS, new Set(), new Set());
    setExpandedUnitIds(getDefaultExpandedUnitIds(freshStats.subjects));
    addToast("You have signed out cleanly.", "info");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [addToast]);

  useEffect(() => {
    function syncActivePageFromHash() {
      if (window.location.hash === "#targets") {
        setActivePage("targets");
      } else if (window.location.hash === "#tests") {
        setActivePage("tests");
      } else {
        setActivePage("roadmap");
      }
    }
    function handlePopState() {
      setRoutePath(normalizeAuthRoute(window.location.pathname));
      syncActivePageFromHash();
    }
    function handleHashChange() {
      syncActivePageFromHash();
    }
    window.addEventListener("popstate", handlePopState);
    window.addEventListener("hashchange", handleHashChange);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("hashchange", handleHashChange);
    };
  }, []);

  const loadOnlineTestsData = useCallback(async () => {
    if (!authToken) {
      return;
    }
    setOnlineTestsLoading(true);
    try {
      const [testsRes, attemptsRes] = await Promise.all([
        testsApi.listTests(authToken).catch(() => ({ tests: [] })),
        testsApi.listMyAttempts(authToken).catch(() => ({ attempts: [] })),
      ]);
      setOnlineTests(Array.isArray(testsRes.tests) ? testsRes.tests : []);
      setOnlineAttempts(Array.isArray(attemptsRes.attempts) ? attemptsRes.attempts : []);
    } finally {
      setOnlineTestsLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    if (!authToken || !currentUser) {
      return undefined;
    }
    const timerId = window.setTimeout(() => {
      loadOnlineTestsData();
    }, 0);
    return () => window.clearTimeout(timerId);
  }, [authToken, currentUser, loadOnlineTestsData]);

  const handleAdminAuthenticated = useCallback(
    async (token, user) => {
      saveAuthToken(token);
      setAuthToken(token);
      setCurrentUser(user);
      setIsAuthChecking(false);
      setRoutePath("/admin");
      if (typeof window !== "undefined" && window.location.pathname !== "/admin") {
        window.history.replaceState(null, "", "/admin");
      }
      try {
        const stateData = await trackerApi.fetchState(token);
        hydrateStateFromBackend(stateData);
      } catch {
        // Admin profile works cleanly even without existing progress
      }
    },
    [hydrateStateFromBackend],
  );

  const navigateTo = useCallback((nextPath, options = {}) => {
    const target = normalizeAuthRoute(nextPath);
    const hash = options.hash ? String(options.hash) : "";
    const fullUrl = hash ? `${target}${hash.startsWith("#") ? hash : `#${hash}`}` : target;
    setAuthPrefill({
      email: options.email || "",
      notice: options.notice || "",
      step: options.step || "form",
      otpMessage: options.otpMessage || "",
      blockedMessage: options.blockedMessage || "",
    });
    setRoutePath(target);
    if (typeof window !== "undefined") {
      window.history.pushState(null, "", fullUrl);
    }
    if (hash) {
      window.setTimeout(() => {
        const el = document.getElementById(hash.replace(/^#/, ""));
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, 80);
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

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
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    if (authToken) {
      trackerApi
        .saveProgress(authToken, {
          completedIds,
          revisedIds,
          examDate,
          alarmSetting: loadAlarmSetting(),
          theme: nextTheme,
        })
        .catch(() => {});
    }
  }, [theme, authToken, completedIds, revisedIds, examDate]);

  const handleSelectPage = useCallback(
    (pageName) => {
      setActivePage(pageName);
      const nextHash =
        pageName === "targets"
          ? "#targets"
          : pageName === "tests"
            ? "#tests"
            : "#roadmap";
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, "", nextHash);
      }
      if (pageName === "tests") {
        loadOnlineTestsData();
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [loadOnlineTestsData],
  );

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
              `Unit completed! Well done, ${studentName}! (Unit ${meta.unit.unit}: ${meta.unit.title})`,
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
              `Congratulations, ${studentName}! All ${stats.overall.totalTopics} topics are now completed!`,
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
      studentName,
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
        `Unit completed! Well done, ${studentName}! (Unit ${unit.unit}: ${unit.title})`,
        "success",
      );
    },
    [
      completedSet,
      completedIds,
      revisedIds,
      examDate,
      studentName,
      persistSnapshot,
      addToast,
    ],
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
      studyTargets,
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
  }, [completedIds, revisedIds, examDate, testRecords, studyTargets, addToast]);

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
          if (authToken) {
            trackerApi
              .replaceTestRecordsBulk(authToken, result.testRecords)
              .catch(() => {});
          }
        }
        if (result.studyTargets) {
          setStudyTargets(result.studyTargets);
          saveStudyTargets(result.studyTargets);
          if (authToken) {
            Promise.all(
              result.studyTargets.map((targetItem) =>
                trackerApi.saveTarget(authToken, {
                  ...targetItem,
                  resolvedTopics: resolveTargetTopics(
                    targetItem.topicIds,
                    topicLookup,
                  ),
                }),
              ),
            ).catch(() => {});
          }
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
    [validTopicIds, examDate, authToken, topicLookup, persistSnapshot, addToast],
  );

  const handleSaveTestRecord = useCallback(
    (newRecord) => {
      const nextRecords = [...testRecords, newRecord];
      setTestRecords(nextRecords);
      const saved = saveTestRecords(nextRecords);
      if (authToken) {
        trackerApi.createTestRecord(authToken, newRecord).catch((err) => {
          addToast(
            err.message || "Could not save practice test marks right now.",
            "warning",
          );
        });
      }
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
    [testRecords, authToken, addToast],
  );

  const handleDeleteTestRecord = useCallback(
    (recordId) => {
      const nextRecords = testRecords.filter((item) => item.id !== recordId);
      setTestRecords(nextRecords);
      saveTestRecords(nextRecords);
      if (authToken) {
        trackerApi.deleteTestRecord(authToken, recordId).catch((err) => {
          addToast(
            err.message || "Could not remove practice test marks right now.",
            "warning",
          );
        });
      }
      addToast("Practice test entry removed.", "info");
    },
    [testRecords, authToken, addToast],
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

  const syncTargetsQuietly = useCallback(
    async (nextTargets, configOverride = emailConfig) => {
      if (!configOverride.recipientEmail || !configOverride.appsScriptUrl) {
        return;
      }
      setIsSyncingTargets(true);
      try {
        await syncTargetsToAppsScript({
          config: configOverride,
          targets: nextTargets,
          topicLookup,
        });
        const stampedConfig = {
          ...configOverride,
          lastSyncedAt: new Date().toISOString(),
        };
        setEmailConfig(stampedConfig);
        saveEmailConfig(stampedConfig);
      } catch {
        // Keep local target save intact even when offline or script URL needs adjustment
      } finally {
        setIsSyncingTargets(false);
      }
    },
    [emailConfig, topicLookup],
  );

  const handleSaveTarget = useCallback(
    (payload) => {
      unlockAudioPlayback();
      const nowIso = new Date().toISOString();
      const targetId =
        payload.id ||
        `target-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const resolvedTopics = resolveTargetTopics(payload.topicIds, topicLookup);

      let nextTargets;
      if (payload.id) {
        nextTargets = studyTargets.map((existing) =>
          existing.id === payload.id
            ? {
                ...existing,
                title: payload.title,
                targetDate: payload.targetDate,
                startTime: payload.startTime || "",
                targetTime: payload.targetTime,
                topicIds: payload.topicIds,
                customTopicsText: payload.customTopicsText,
                emailReminderEnabled: payload.emailReminderEnabled,
                updatedAt: nowIso,
              }
            : existing,
        );
        addToast("Study target updated successfully.", "success");
      } else {
        const newTarget = {
          id: targetId,
          title: payload.title,
          targetDate: payload.targetDate,
          startTime: payload.startTime || "",
          targetTime: payload.targetTime,
          topicIds: payload.topicIds,
          customTopicsText: payload.customTopicsText,
          emailReminderEnabled: payload.emailReminderEnabled,
          status: "active",
          createdAt: nowIso,
          updatedAt: nowIso,
          completedAt: "",
        };
        nextTargets = [newTarget, ...studyTargets];
        addToast(
          `Study target saved for ${formatReadableDate(payload.targetDate)}.`,
          "success",
        );
      }

      setStudyTargets(nextTargets);
      saveStudyTargets(nextTargets);
      if (authToken) {
        trackerApi
          .saveTarget(authToken, {
            id: targetId,
            title: payload.title,
            targetDate: payload.targetDate,
            startTime: payload.startTime || "",
            targetTime: payload.targetTime,
            topicIds: payload.topicIds,
            resolvedTopics,
            customTopicsText: payload.customTopicsText,
            emailReminderEnabled: payload.emailReminderEnabled,
          })
          .catch((err) => {
            addToast(
              err.message || "Could not save study target right now.",
              "warning",
            );
          });
      }
      syncTargetsQuietly(nextTargets);
    },
    [studyTargets, authToken, topicLookup, addToast, syncTargetsQuietly],
  );

  const handleToggleTargetComplete = useCallback(
    (targetId, alsoTickSyllabusTopics) => {
      const target = studyTargets.find((item) => item.id === targetId);
      if (!target) {
        return;
      }

      const nowIso = new Date().toISOString();
      const markingDone = target.status !== "completed";
      const nextTargets = studyTargets.map((item) =>
        item.id === targetId
          ? {
              ...item,
              status: markingDone ? "completed" : "active",
              completedAt: markingDone ? nowIso : "",
              updatedAt: nowIso,
            }
          : item,
      );

      setStudyTargets(nextTargets);
      saveStudyTargets(nextTargets);
      if (authToken) {
        trackerApi.toggleTarget(authToken, targetId).catch((err) => {
          addToast(
            err.message || "Could not update study target status right now.",
            "warning",
          );
        });
      }
      syncTargetsQuietly(nextTargets);

      let tickedSyllabusCount = 0;
      if (markingDone && alsoTickSyllabusTopics && target.topicIds.length > 0) {
        const nextSet = new Set(completedIds);
        for (const id of target.topicIds) {
          if (!nextSet.has(id)) {
            nextSet.add(id);
            tickedSyllabusCount += 1;
          }
        }
        if (tickedSyllabusCount > 0) {
          const nextCompleted = Array.from(nextSet);
          setCompletedIds(nextCompleted);
          persistSnapshot(nextCompleted, revisedIds, examDate);
        }
      }

      if (markingDone) {
        const topicMsg =
          tickedSyllabusCount > 0
            ? ` Also marked ${tickedSyllabusCount} syllabus ${
                tickedSyllabusCount === 1 ? "topic" : "topics"
              } completed.`
            : "";
        addToast(
          `Target completed and saved to your history!${topicMsg}`,
          "success",
        );
      } else {
        addToast("Target moved back to Active Targets.", "info");
      }
    },
    [
      studyTargets,
      completedIds,
      revisedIds,
      examDate,
      authToken,
      persistSnapshot,
      syncTargetsQuietly,
      addToast,
    ],
  );

  const handleDeleteTarget = useCallback(
    (targetId) => {
      const nextTargets = studyTargets.filter((item) => item.id !== targetId);
      setStudyTargets(nextTargets);
      saveStudyTargets(nextTargets);
      if (authToken) {
        trackerApi.deleteTarget(authToken, targetId).catch((err) => {
          addToast(
            err.message || "Could not remove study target right now.",
            "warning",
          );
        });
      }
      syncTargetsQuietly(nextTargets);
      addToast("Study target removed.", "info");
    },
    [studyTargets, authToken, syncTargetsQuietly, addToast],
  );

  const handleSaveEmailConfig = useCallback(
    (updatedConfig) => {
      setEmailConfig(updatedConfig);
      saveEmailConfig(updatedConfig);
      addToast("Email reminder settings saved.", "success");
    },
    [addToast],
  );

  const handleSyncTargetsNow = useCallback(
    async (configOverride = emailConfig) => {
      if (!configOverride.recipientEmail || !configOverride.appsScriptUrl) {
        addToast(
          "Please fill in both your Gmail address and Google Apps Script Web App link.",
          "warning",
        );
        return;
      }

      setIsSyncingTargets(true);
      try {
        await syncTargetsToAppsScript({
          config: configOverride,
          targets: studyTargets,
          topicLookup,
        });
        const stamped = {
          ...configOverride,
          lastSyncedAt: new Date().toISOString(),
        };
        setEmailConfig(stamped);
        saveEmailConfig(stamped);
        addToast(
          "Targets synced to Google Sheets for automatic morning reminder emails.",
          "success",
        );
      } catch (err) {
        addToast(err.message || "Could not sync targets to Apps Script.", "error");
      } finally {
        setIsSyncingTargets(false);
      }
    },
    [emailConfig, studyTargets, topicLookup, addToast],
  );

  const handleSendReminderNow = useCallback(
    async (singleTarget = null) => {
      const hasAppsScript = Boolean(
        emailConfig.recipientEmail && emailConfig.appsScriptUrl,
      );
      if (!authToken && !hasAppsScript) {
        addToast(
          "Sign in with your account or configure a Google Apps Script link first.",
          "warning",
        );
        return;
      }

      const todayStr = getLocalDateString();
      const tomorrowStr = addDaysToDateString(todayStr, 1);

      let listToSend;
      let targetDateLabel;

      if (singleTarget) {
        listToSend = [singleTarget];
        targetDateLabel = formatReadableDate(singleTarget.targetDate);
      } else {
        const tomorrowTargets = studyTargets.filter(
          (t) =>
            t.status === "active" &&
            t.targetDate === tomorrowStr &&
            t.emailReminderEnabled !== false,
        );
        if (tomorrowTargets.length > 0) {
          listToSend = tomorrowTargets;
          targetDateLabel = `Tomorrow (${formatReadableDate(tomorrowStr)})`;
        } else {
          listToSend = studyTargets.filter((t) => t.status === "active").slice(0, 5);
          targetDateLabel = listToSend[0]
            ? formatReadableDate(listToSend[0].targetDate)
            : formatReadableDate(todayStr);
        }
      }

      if (listToSend.length === 0) {
        addToast(
          "Add at least one active study target before sending a reminder email.",
          "warning",
        );
        return;
      }

      const greetingName =
        emailConfig.studentName || currentUser?.fullName || studentName;
      const recipientAddress =
        emailConfig.recipientEmail || currentUser?.email || "";

      setIsSendingEmail(true);
      try {
        if (authToken) {
          const response = await trackerApi.sendTargetReminderEmail(authToken, {
            targetIds: listToSend.map((t) => t.id),
            recipientEmail: recipientAddress,
            studentName: greetingName,
            targetDateLabel,
          });
          addToast(
            response.message ||
              `Professional reminder email sent to ${recipientAddress}.`,
            "success",
          );
        } else {
          await sendInstantReminderViaAppsScript({
            config: emailConfig,
            allTargets: studyTargets,
            targetsToEmail: listToSend,
            topicLookup,
            targetDateLabel,
            greetingHeading: `Good Morning, ${greetingName}! Study Target Reminder (${targetDateLabel})`,
            subjectLine: `NEET (UG) 2026 Study Target Reminder for ${greetingName} — ${targetDateLabel}`,
          });
          const stamped = {
            ...emailConfig,
            lastSyncedAt: new Date().toISOString(),
          };
          setEmailConfig(stamped);
          saveEmailConfig(stamped);
          addToast(
            `Professional reminder email sent to ${emailConfig.recipientEmail}.`,
            "success",
          );
        }
      } catch (err) {
        addToast(
          err.message || "Could not send reminder email right now.",
          "error",
        );
      } finally {
        setIsSendingEmail(false);
      }
    },
    [
      authToken,
      currentUser,
      studentName,
      emailConfig,
      studyTargets,
      topicLookup,
      addToast,
    ],
  );

  const activeTargetsCount = useMemo(
    () => studyTargets.filter((t) => t.status === "active").length,
    [studyTargets],
  );

  if (!isAuthChecking && routePath === "/admin") {
    return (
      <div className="app-shell">
        <AdminPanelPage
          theme={theme}
          authToken={authToken}
          currentUser={currentUser}
          onToggleTheme={handleToggleTheme}
          onAdminAuthenticated={handleAdminAuthenticated}
          onNavigate={navigateTo}
          onLogout={handleLogout}
          onNotify={addToast}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  if (
    !isAuthChecking &&
    !currentUser &&
    (routePath === "/login" ||
      routePath === "/register" ||
      routePath === "/forgot-password")
  ) {
    const authMode =
      routePath === "/register"
        ? "register"
        : routePath === "/forgot-password"
          ? "forgot"
          : "login";

    return (
      <div className="app-shell">
        <AuthPortalPage
          key={`${authMode}-${authPrefill.email}-${authPrefill.step}-${authPrefill.blockedMessage ? "blk" : "ok"}`}
          mode={authMode}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onNavigate={navigateTo}
          onAuthSuccess={handleAuthSuccess}
          onNotify={addToast}
          prefillEmail={authPrefill.email}
          prefillNotice={authPrefill.notice}
          prefillStep={authPrefill.step}
          prefillOtpMessage={authPrefill.otpMessage}
          prefillBlockedMessage={authPrefill.blockedMessage}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  if (!isAuthChecking && !currentUser) {
    return (
      <div className="app-shell">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <main id="main-content" className="main-content flex-1">
          <LandingPage
            theme={theme}
            onToggleTheme={handleToggleTheme}
            onNavigate={navigateTo}
            onNotify={addToast}
          />
        </main>
        <Footer theme={theme} currentUser={null} onNavigate={navigateTo} />
        <BackToTop />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div className="print-only-header" aria-hidden="true">
        <h1>NEET (UG) 2026 Syllabus Checklist and Progress Tracker</h1>
        <p>
          Student: {studentName} &middot; Overall Progress:{" "}
          {stats.overall.completedTopics} of {stats.overall.totalTopics} topics completed ({stats.overall.completedPercent}%) &middot; Revised:{" "}
          {stats.overall.revisedTopics} of {stats.overall.totalTopics} topics ({stats.overall.revisedPercent}%)
        </p>
      </div>

      <Header
        theme={theme}
        onToggleTheme={handleToggleTheme}
        currentUser={currentUser}
        onLogout={handleLogout}
        onJumpToAuth={() => navigateTo("/login")}
      />

      {isAuthChecking ? (
        <main id="main-content" className="main-content flex-1 py-12">
          <div className="tracker-container flex items-center justify-center">
            <div className="card border rounded-4 shadow-sm p-6 text-center max-w-md w-full">
              <div
                className="spinner-border text-primary mx-auto mb-3"
                role="status"
                aria-hidden="true"
              />
              <h2 className="text-base font-extrabold mb-1 text-[var(--text-primary)]">
                Loading Your NEET (UG) 2026 Workspace
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-0">
                Keep trust — securely restoring your saved syllabus progress, test marks, and study targets.
              </p>
            </div>
          </div>
        </main>
      ) : (
        <>
          <nav
            className="page-switcher-bar d-print-none"
            aria-label="Primary application pages"
          >
            <div className="tracker-container py-2">
              <div className="grid grid-cols-2 sm:inline-flex gap-2">
                <button
                  type="button"
                  className={`page-nav-pill btn btn-sm rounded-pill px-2 sm:px-3 py-1.5 text-[11.5px] sm:text-xs font-bold leading-tight min-w-0 d-inline-flex align-items-center justify-center gap-1.5 sm:gap-2 ${
                    activePage === "roadmap" ? "btn-primary shadow-xs" : "btn-outline-secondary"
                  }`}
                  onClick={() => handleSelectPage("roadmap")}
                  aria-current={activePage === "roadmap" ? "page" : undefined}
                >
                  <span className="truncate">Syllabus Roadmap</span>
                  <span className="badge rounded-pill bg-white text-dark border text-[10px] sm:text-[10.5px] tabular-nums shrink-0">
                    {stats.overall.completedPercent}%
                  </span>
                </button>

                <button
                  type="button"
                  className={`page-nav-pill btn btn-sm rounded-pill px-2 sm:px-3 py-1.5 text-[11.5px] sm:text-xs font-bold leading-tight min-w-0 d-inline-flex align-items-center justify-center gap-1.5 sm:gap-2 ${
                    activePage === "targets" ? "btn-primary shadow-xs" : "btn-outline-secondary"
                  }`}
                  onClick={() => handleSelectPage("targets")}
                  aria-current={activePage === "targets" ? "page" : undefined}
                >
                  <span className="truncate">Study Target Page</span>
                  <span className="badge rounded-pill bg-white text-dark border text-[10px] sm:text-[10.5px] tabular-nums shrink-0">
                    {activeTargetsCount}
                  </span>
                </button>

                <button
                  type="button"
                  className={`page-nav-pill btn btn-sm rounded-pill px-2 sm:px-3 py-1.5 text-[11.5px] sm:text-xs font-bold leading-tight min-w-0 d-inline-flex align-items-center justify-center gap-1.5 sm:gap-2 ${
                    activePage === "tests" ? "btn-primary shadow-xs" : "btn-outline-secondary"
                  } ${currentUser.role !== "admin" ? "col-span-2 sm:col-auto" : ""}`}
                  onClick={() => handleSelectPage("tests")}
                  aria-current={activePage === "tests" ? "page" : undefined}
                >
                  <span className="truncate">Tests &amp; Results</span>
                  <span className="badge rounded-pill bg-white text-dark border text-[10px] sm:text-[10.5px] tabular-nums shrink-0">
                    {onlineTests.length}
                  </span>
                </button>

                {currentUser.role === "admin" && (
                  <button
                    type="button"
                    className="page-nav-pill btn btn-outline-success btn-sm rounded-pill px-2 sm:px-3 py-1.5 text-[11.5px] sm:text-xs font-bold d-inline-flex align-items-center justify-center gap-1.5"
                    onClick={() => navigateTo("/admin")}
                  >
                    <span className="truncate">Admin Panel</span>
                  </button>
                )}
              </div>
            </div>
          </nav>

          {activePage === "roadmap" ? (
            <>
              <HeroCarousel
                key={`hero-${currentUser.id}`}
                overall={stats.overall}
                studentName={studentName}
              />

              <StickyProgressBar
                overall={stats.overall}
                subjects={stats.subjects}
                onSelectSubject={handleJumpToSubject}
              />

              <main id="main-content" className="main-content flex-1 py-6 sm:py-8">
                <DashboardSummary
                  key={`dash-${currentUser.id}`}
                  studentName={studentName}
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
                  onOpenOnlineTests={() => handleSelectPage("tests")}
                  onlineTestsCount={onlineTests.length}
                  onlineAttemptsCount={onlineAttempts.length}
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
            </>
          ) : activePage === "tests" ? (
            <main id="main-content" className="main-content flex-1 py-6 sm:py-8">
              <OnlineTestCenterPage
                key={`online-tests-${currentUser.id}`}
                authToken={authToken}
                currentUser={currentUser}
                onlineTests={onlineTests}
                onlineAttempts={onlineAttempts}
                testsLoading={onlineTestsLoading}
                onRefreshTests={loadOnlineTestsData}
                onNotify={addToast}
                testRecords={testRecords}
                isTestFormOpen={isTestFormOpen}
                onToggleTestForm={setIsTestFormOpen}
                onSaveTestRecord={handleSaveTestRecord}
                onDeleteTestRecord={handleDeleteTestRecord}
              />
            </main>
          ) : (
            <main id="main-content" className="main-content flex-1 py-6 sm:py-8">
              <TargetPlannerPage
                key={`targets-${currentUser.id}`}
                currentUser={currentUser}
                studentName={studentName}
                targets={studyTargets}
                topicLookup={topicLookup}
                completedSet={completedSet}
                emailConfig={emailConfig}
                isSyncing={isSyncingTargets}
                isSendingEmail={isSendingEmail}
                onSaveTarget={handleSaveTarget}
                onDeleteTarget={handleDeleteTarget}
                onToggleTargetComplete={handleToggleTargetComplete}
                onSaveEmailConfig={handleSaveEmailConfig}
                onSyncNow={handleSyncTargetsNow}
                onSendReminderNow={handleSendReminderNow}
                onNotify={addToast}
              />
            </main>
          )}
        </>
      )}

      <Footer theme={theme} currentUser={currentUser} onNavigate={navigateTo} />

      <BackToTop />

      <ConfirmModal
        isOpen={Boolean(confirmState)}
        title={confirmState ? confirmState.title : ""}
        message={confirmState ? confirmState.message : ""}
        confirmLabel={confirmState ? confirmState.confirmLabel : "Confirm"}
        onConfirm={handleConfirmModalAction}
        onCancel={() => setConfirmState(null)}
      />

      {preStartAlertTarget && (
        <div
          className="confirm-modal-overlay fixed inset-0 flex items-center justify-center p-4"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setPreStartAlertTarget(null);
            }
          }}
        >
          <div
            className="confirm-modal-card w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-4 p-4 sm:p-5 shadow-lg flex flex-col gap-3.5"
            role="dialog"
            aria-modal="true"
            aria-labelledby="prestart-alert-title"
          >
            <div className="flex items-start gap-3">
              <span
                className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: "var(--color-warning-soft)",
                  color: "var(--color-warning)",
                  border: "1px solid var(--color-warning-border)",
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
                  <circle cx="12" cy="12" r="9" />
                  <polyline points="12 7 12 12 15.5 14" />
                </svg>
              </span>
              <div className="min-w-0 flex-1">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--color-warning)] block mb-0.5">
                  5-Minute Target Start Reminder
                </span>
                <h2
                  id="prestart-alert-title"
                  className="text-lg sm:text-xl font-extrabold mb-1 text-[var(--text-primary)]"
                >
                  {preStartAlertTarget.minutesLeft === 0
                    ? "Starting Right Now!"
                    : `Starting in ~${preStartAlertTarget.minutesLeft} ${preStartAlertTarget.minutesLeft === 1 ? "Minute" : "Minutes"}!`}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-0 leading-relaxed">
                  Get ready for your planned study task right on time:
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col gap-1.5 text-xs min-w-0">
              <div className="font-bold text-sm text-[var(--text-primary)] break-words">
                {preStartAlertTarget.title}
              </div>
              <div className="font-semibold text-[var(--color-success)]">
                {formatTime12Hour(preStartAlertTarget.startTime)} &ndash;{" "}
                {formatTime12Hour(preStartAlertTarget.targetTime)}
                {formatDurationLabel(
                  preStartAlertTarget.startTime,
                  preStartAlertTarget.targetTime,
                )
                  ? ` (${formatDurationLabel(
                      preStartAlertTarget.startTime,
                      preStartAlertTarget.targetTime,
                    )} allocated)`
                  : ""}
              </div>
              {(() => {
                const resolved = resolveTargetTopics(
                  preStartAlertTarget.topicIds,
                  topicLookup,
                );
                if (resolved.length === 0) {
                  return null;
                }
                return (
                  <ul className="pl-4 mb-0 text-[var(--text-secondary)]">
                    {resolved.slice(0, 4).map((tp) => (
                      <li key={tp.id}>
                        <strong>{tp.subject}:</strong> {tp.text}
                      </li>
                    ))}
                  </ul>
                );
              })()}
              {preStartAlertTarget.customTopicsText && (
                <div className="text-[var(--text-secondary)] italic">
                  Notes: {preStartAlertTarget.customTopicsText}
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                className="btn btn-outline-secondary rounded-3 font-semibold px-3.5 py-2 text-xs sm:text-sm"
                onClick={() => {
                  setPreStartAlertTarget(null);
                  handleSelectPage("targets");
                }}
              >
                Open Study Target Page
              </button>
              <button
                type="button"
                className="btn contact-submit-green rounded-3 font-bold px-4 py-2 text-xs sm:text-sm"
                onClick={() => setPreStartAlertTarget(null)}
              >
                I&apos;m Ready — Start Studying
              </button>
            </div>
          </div>
        </div>
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
