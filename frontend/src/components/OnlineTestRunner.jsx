import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { testsApi } from "../utils/apiClient";
import {
  detectExamDeviceRestriction,
  formatTestDuration,
  getOptionLetter,
  getSubjectThemeStyle,
} from "../utils/testQuestionsParser";

function formatClockSeconds(sec) {
  const safe = Math.max(0, Math.floor(Number(sec) || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const rem = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export default function OnlineTestRunner({
  authToken,
  currentUser,
  testPaper,
  onCancel,
  onCompleted,
  onGoToResults,
  onNotify,
}) {
  const questions = useMemo(
    () => (Array.isArray(testPaper?.questions) ? testPaper.questions : []),
    [testPaper],
  );
  const totalSecondsConfigured = Math.max(
    60,
    Math.round(Number(testPaper?.durationMinutes || 30) * 60),
  );

  // Phases: "camera_check" | "active" | "submitted"
  const [phase, setPhase] = useState("camera_check");
  const [cameraStatus, setCameraStatus] = useState("idle"); // "idle" | "requesting" | "live" | "error"
  const [cameraError, setCameraError] = useState("");
  const [cameraVerified, setCameraVerified] = useState(false);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [visitedIds, setVisitedIds] = useState(() => new Set());
  const [reviewIds, setReviewIds] = useState(() => new Set());
  const [remainingSeconds, setRemainingSeconds] = useState(totalSecondsConfigured);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(() =>
    typeof document !== "undefined" ? Boolean(document.fullscreenElement) : false,
  );
  const [submitting, setSubmitting] = useState(false);
  const [submissionResult, setSubmissionResult] = useState(null);

  const streamRef = useRef(null);
  const videoElRef = useRef(null);
  const canvasElRef = useRef(null);
  const startedAtMsRef = useRef(0);
  const autoSubmittedRef = useRef(false);
  const answersRef = useRef(answers);
  const reviewIdsRef = useRef(reviewIds);
  const cameraVerifiedRef = useRef(cameraVerified);
  const currentIdxRef = useRef(currentIdx);
  const remainingSecondsRef = useRef(remainingSeconds);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);
  useEffect(() => {
    reviewIdsRef.current = reviewIds;
  }, [reviewIds]);
  useEffect(() => {
    cameraVerifiedRef.current = cameraVerified;
  }, [cameraVerified]);
  useEffect(() => {
    currentIdxRef.current = currentIdx;
  }, [currentIdx]);
  useEffect(() => {
    remainingSecondsRef.current = remainingSeconds;
  }, [remainingSeconds]);

  const stopCameraTracks = useCallback(() => {
    const stream = streamRef.current;
    if (stream) {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      }
      streamRef.current = null;
    }
    if (videoElRef.current) {
      videoElRef.current.srcObject = null;
    }
  }, []);

  const exitFullscreenSafely = useCallback(async () => {
    try {
      if (
        typeof document !== "undefined" &&
        document.fullscreenElement &&
        typeof document.exitFullscreen === "function"
      ) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen exit errors
    }
  }, []);

  const enterFullscreenSafely = useCallback(async () => {
    try {
      if (
        typeof document !== "undefined" &&
        document.documentElement &&
        typeof document.documentElement.requestFullscreen === "function" &&
        !document.fullscreenElement
      ) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Fallback fixed viewport overlay still provides locked fullscreen presentation
    }
  }, []);

  // Ensure all webcam tracks release and fullscreen/body lock clean up on unmount
  useEffect(() => {
    return () => {
      stopCameraTracks();
      exitFullscreenSafely();
      if (typeof document !== "undefined") {
        document.body.style.overflow = "";
      }
    };
  }, [stopCameraTracks, exitFullscreenSafely]);

  // Lock page scrolling behind fixed exam workspace while test is active
  useEffect(() => {
    if (typeof document === "undefined") {
      return undefined;
    }
    const prevOverflow = document.body.style.overflow;
    if (phase === "active") {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = prevOverflow || "";
    }
    return () => {
      document.body.style.overflow = prevOverflow || "";
    };
  }, [phase]);

  useEffect(() => {
    if (typeof document === "undefined") {
      return undefined;
    }
    function handleFsChange() {
      setIsBrowserFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => document.removeEventListener("fullscreenchange", handleFsChange);
  }, []);

  // Prevent leaving active test via browser Back button or tab reload without submitting
  useEffect(() => {
    if (phase !== "active" || typeof window === "undefined") {
      return undefined;
    }
    window.history.pushState({ examLocked: true }, "", window.location.href);

    function handlePopState() {
      window.history.pushState({ examLocked: true }, "", window.location.href);
      setConfirmExitOpen(true);
    }

    function handleBeforeUnload(event) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("popstate", handlePopState);
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [phase]);

  // Attach live stream cleanly to whichever <video> node is currently mounted
  const bindVideoRef = useCallback(
    (node) => {
      videoElRef.current = node;
      if (node && streamRef.current) {
        if (node.srcObject !== streamRef.current) {
          node.srcObject = streamRef.current;
        }
        const playPromise = node.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(() => {});
        }
      }
    },
    [],
  );

  useEffect(() => {
    if (cameraStatus === "live" && videoElRef.current && streamRef.current) {
      if (videoElRef.current.srcObject !== streamRef.current) {
        videoElRef.current.srcObject = streamRef.current;
      }
      const playPromise = videoElRef.current.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {});
      }
    }
  }, [cameraStatus, phase]);

  async function requestLiveCamera() {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== "function"
    ) {
      setCameraStatus("error");
      setCameraVerified(false);
      setCameraError(
        "Live camera access requires a modern browser on HTTPS or localhost with camera support.",
      );
      return false;
    }

    setCameraStatus("requesting");
    setCameraError("");
    stopCameraTracks();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 480 },
          height: { ideal: 360 },
        },
        audio: false,
      });

      streamRef.current = stream;
      setCameraVerified(true);
      setCameraStatus("live");

      const tracks = stream.getVideoTracks();
      if (tracks[0]) {
        tracks[0].onended = () => {
          setCameraStatus("error");
          setCameraError("Camera feed ended unexpectedly. Re-enable your camera.");
        };
      }
      return true;
    } catch (err) {
      setCameraStatus("error");
      setCameraVerified(false);
      if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
        setCameraError(
          "Camera permission was denied. Click the camera icon in your browser address bar, select Allow, and retry.",
        );
      } else if (err?.name === "NotFoundError" || err?.name === "DevicesNotFoundError") {
        setCameraError(
          "No webcam was found on this device. Connect a camera and try again.",
        );
      } else {
        setCameraError(
          err?.message || "Could not turn on your camera right now.",
        );
      }
      return false;
    }
  }

  async function handleStartExamWithCamera() {
    const deviceCheck = detectExamDeviceRestriction();
    if (deviceCheck.blocked) {
      onNotify(deviceCheck.message, "warning");
      return;
    }
    let ok = cameraStatus === "live" && Boolean(streamRef.current);
    if (!ok) {
      ok = await requestLiveCamera();
    }
    if (!ok) {
      return;
    }
    startedAtMsRef.current = Date.now();
    autoSubmittedRef.current = false;
    setRemainingSeconds(totalSecondsConfigured);
    setVisitedIds(questions[0] ? new Set([questions[0].id]) : new Set());
    setPhase("active");
    enterFullscreenSafely();
  }

  const submitExam = useCallback(
    async ({ isAutoSubmit = false } = {}) => {
      if (submitting || phase === "submitted") {
        return;
      }
      setSubmitting(true);
      setConfirmSubmitOpen(false);

      const elapsedSec = startedAtMsRef.current
        ? Math.max(
            1,
            Math.min(
              totalSecondsConfigured,
              Math.round((Date.now() - startedAtMsRef.current) / 1000),
            ),
          )
        : 0;

      try {
        const res = await testsApi.submitTest(authToken, testPaper.id, {
          answers: answersRef.current,
          reviewIds: Array.from(reviewIdsRef.current),
          timeTakenSeconds: elapsedSec,
          cameraVerified: Boolean(cameraVerifiedRef.current && streamRef.current),
        });

        stopCameraTracks();
        exitFullscreenSafely();
        setSubmissionResult(res.submission);
        setPhase("submitted");
        if (onCompleted) {
          onCompleted(res.attempt, res.submission);
        }
        onNotify(
          isAutoSubmit
            ? "Time ended — your test was submitted automatically. Please check your email for your marks."
            : "Test submitted! Please check your email to see your marks.",
          "success",
        );
      } catch (err) {
        onNotify(err.message || "Could not submit your test right now.", "error");
        autoSubmittedRef.current = false;
      } finally {
        setSubmitting(false);
      }
    },
    [
      submitting,
      phase,
      totalSecondsConfigured,
      authToken,
      testPaper.id,
      stopCameraTracks,
      exitFullscreenSafely,
      onCompleted,
      onNotify,
    ],
  );

  // Active exam countdown timer
  useEffect(() => {
    if (phase !== "active") {
      return undefined;
    }
    const intervalId = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          if (!autoSubmittedRef.current) {
            autoSubmittedRef.current = true;
            window.setTimeout(() => {
              submitExam({ isAutoSubmit: true });
            }, 0);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [phase, submitExam]);

  // Stream live compressed webcam frames + question progress to Admin Proctoring Monitor while active
  useEffect(() => {
    if (phase !== "active" || !authToken || !testPaper?.id) {
      return undefined;
    }

    let cancelled = false;
    let timerId = null;

    const captureFrameDataUrl = () => {
      const video = videoElRef.current;
      if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
        return "";
      }
      if (!canvasElRef.current) {
        canvasElRef.current = document.createElement("canvas");
      }
      const targetWidth = Math.min(320, video.videoWidth);
      const scale = targetWidth / video.videoWidth;
      const targetHeight = Math.max(120, Math.round(video.videoHeight * scale));
      const canvas = canvasElRef.current;
      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return "";
      ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
      return canvas.toDataURL("image/jpeg", 0.55);
    };

    const pushHeartbeat = async () => {
      if (cancelled) return;
      const frameDataUrl = captureFrameDataUrl();
      const answeredCount = Object.keys(answersRef.current || {}).length;
      let nextDelayMs = 2000;

      try {
        const res = await testsApi.sendProctorFrame(authToken, testPaper.id, {
          testTitle: testPaper.title,
          subject: testPaper.subject,
          chapterName: testPaper.chapterName,
          frameDataUrl,
          currentQuestionIndex: currentIdxRef.current,
          totalQuestions: questions.length,
          answeredCount,
          remainingSeconds: remainingSecondsRef.current,
          cameraActive: Boolean(streamRef.current),
        });
        if (res?.adminWatching) {
          nextDelayMs = 700;
        }
      } catch {
        nextDelayMs = 2500;
      }

      if (!cancelled) {
        timerId = window.setTimeout(pushHeartbeat, nextDelayMs);
      }
    };

    timerId = window.setTimeout(pushHeartbeat, 350);

    return () => {
      cancelled = true;
      if (timerId) {
        window.clearTimeout(timerId);
      }
      testsApi.stopProctoring(authToken, testPaper.id).catch(() => {});
    };
  }, [
    phase,
    authToken,
    testPaper?.id,
    testPaper?.title,
    testPaper?.subject,
    testPaper?.chapterName,
    questions.length,
  ]);

  const activeQuestion = questions[currentIdx] || null;

  const paletteStats = useMemo(() => {
    let answered = 0;
    let marked = 0;
    let answeredAndMarked = 0;
    let unvisited = 0;

    for (const q of questions) {
      const hasAns =
        Object.prototype.hasOwnProperty.call(answers, q.id) &&
        answers[q.id] !== null &&
        answers[q.id] !== undefined;
      const isMarked = reviewIds.has(q.id);
      if (hasAns && isMarked) {
        answeredAndMarked += 1;
      } else if (hasAns) {
        answered += 1;
      } else if (isMarked) {
        marked += 1;
      } else if (!visitedIds.has(q.id)) {
        unvisited += 1;
      }
    }

    return {
      total: questions.length,
      answered: answered + answeredAndMarked,
      markedOnly: marked,
      answeredAndMarked,
      unvisited,
      unanswered: questions.length - (answered + answeredAndMarked),
    };
  }, [questions, answers, reviewIds, visitedIds]);

  function goToQuestion(idx) {
    if (idx < 0 || idx >= questions.length) return;
    setCurrentIdx(idx);
    const targetQ = questions[idx];
    if (targetQ) {
      setVisitedIds((prev) => {
        const next = new Set(prev);
        next.add(targetQ.id);
        return next;
      });
    }
  }

  function handleSelectOption(optIndex) {
    if (!activeQuestion) return;
    setAnswers((prev) => ({
      ...prev,
      [activeQuestion.id]: optIndex,
    }));
  }

  function handleClearResponse() {
    if (!activeQuestion) return;
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[activeQuestion.id];
      return next;
    });
  }

  function handleMarkForReviewAndNext() {
    if (!activeQuestion) return;
    setReviewIds((prev) => {
      const next = new Set(prev);
      if (next.has(activeQuestion.id)) {
        next.delete(activeQuestion.id);
      } else {
        next.add(activeQuestion.id);
      }
      return next;
    });
    if (currentIdx < questions.length - 1) {
      goToQuestion(currentIdx + 1);
    }
  }

  function handleSaveAndNext() {
    if (currentIdx < questions.length - 1) {
      goToQuestion(currentIdx + 1);
    } else {
      setConfirmSubmitOpen(true);
    }
  }

  const subjectTheme = getSubjectThemeStyle(testPaper?.subject);

  // PHASE 1: PRE-TEST INSTRUCTIONS & LIVE CAMERA CHECK
  if (phase === "camera_check") {
    const deviceCheck = detectExamDeviceRestriction();
    if (deviceCheck.blocked) {
      return (
        <div className="tracker-container py-5">
          <div className="card border rounded-4 shadow-sm p-5 max-w-lg mx-auto text-center flex flex-col items-center gap-3">
            <span className="w-14 h-14 rounded-full bg-warning-subtle text-warning-emphasis border border-warning-subtle flex items-center justify-center">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                <line x1="8" y1="21" x2="16" y2="21" />
                <line x1="12" y1="17" x2="12" y2="21" />
              </svg>
            </span>
            <h1 className="text-xl font-extrabold text-[var(--text-primary)] mb-0">
              Please Give Exam From Laptop
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-0 leading-relaxed">
              {deviceCheck.message}
            </p>
            <button
              type="button"
              className="btn btn-primary btn-sm rounded-3 font-bold px-4 py-2"
              onClick={() => {
                stopCameraTracks();
                onCancel();
              }}
            >
              &larr; Back to Topic Tests
            </button>
          </div>
        </div>
      );
    }

    const maxMarks = questions.length * (Number(testPaper?.marksPerCorrect) || 4);
    return (
      <div className="tracker-container py-4">
        <div className="card border rounded-4 shadow-sm p-4 sm:p-5 max-w-4xl mx-auto flex flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span
                  className="badge rounded-pill px-2.5 py-1 text-[11px] font-bold"
                  style={{
                    backgroundColor: subjectTheme.soft,
                    color: subjectTheme.ink,
                    border: `1px solid ${subjectTheme.border}`,
                  }}
                >
                  {testPaper.subject}
                </span>
                <span className="badge rounded-pill bg-primary-subtle text-primary-emphasis text-[11px] font-bold">
                  Chapter: {testPaper.chapterName}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--text-primary)] mb-0.5 break-words">
                {testPaper.title}
              </h1>
              {testPaper.description && (
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-0">
                  {testPaper.description}
                </p>
              )}
            </div>

            <button
              type="button"
              className="btn btn-outline-secondary btn-sm rounded-3 text-xs font-semibold shrink-0"
              onClick={() => {
                stopCameraTracks();
                onCancel();
              }}
            >
              &larr; Back to Tests
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-4 items-start">
            {/* Left Side: Live Camera Preview Box */}
            <div className="p-3 rounded-4 border border-[var(--border-strong)] bg-[var(--bg-subtle)] flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-primary)]">
                  Live Camera Proctoring
                </span>
                <span
                  className={`badge rounded-pill text-[10px] font-bold ${
                    cameraStatus === "live"
                      ? "bg-success text-white"
                      : cameraStatus === "error"
                        ? "bg-danger text-white"
                        : "bg-secondary-subtle text-secondary-emphasis"
                  }`}
                >
                  {cameraStatus === "live"
                    ? "CAMERA ON"
                    : cameraStatus === "requesting"
                      ? "CONNECTING..."
                      : cameraStatus === "error"
                        ? "CAMERA OFF"
                        : "NOT STARTED"}
                </span>
              </div>

              <div className="relative w-full aspect-[4/3] rounded-3 overflow-hidden bg-slate-900 flex items-center justify-center border border-[var(--border-subtle)]">
                {cameraStatus === "live" ? (
                  <video
                    ref={bindVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className="w-full h-full object-cover"
                    style={{ transform: "scaleX(-1)" }}
                  />
                ) : (
                  <div className="p-3 text-center text-white/80 text-xs flex flex-col items-center gap-1.5">
                    <svg
                      width="28"
                      height="28"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      aria-hidden="true"
                    >
                      <path d="M23 7l-7 5 7 5V7z" />
                      <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                    </svg>
                    <span>
                      {cameraStatus === "requesting"
                        ? "Waiting for camera permission..."
                        : "Click below to turn on your live front camera before starting."}
                    </span>
                  </div>
                )}
              </div>

              <button
                type="button"
                className="btn btn-outline-primary btn-sm rounded-3 text-xs font-bold w-full"
                disabled={cameraStatus === "requesting"}
                onClick={requestLiveCamera}
              >
                {cameraStatus === "live"
                  ? "Camera Ready"
                  : cameraStatus === "requesting"
                    ? "Requesting Permission..."
                    : "Turn On Camera Preview"}
              </button>
            </div>

            {/* Right Side: Rules & Exam Summary */}
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="p-2.5 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-subtle)]">
                  <span className="block text-[10.5px] font-bold uppercase text-[var(--text-muted)]">
                    Questions
                  </span>
                  <strong className="text-base font-extrabold text-[var(--text-primary)]">
                    {questions.length} MCQs
                  </strong>
                </div>
                <div className="p-2.5 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-subtle)]">
                  <span className="block text-[10.5px] font-bold uppercase text-[var(--text-muted)]">
                    Duration
                  </span>
                  <strong className="text-base font-extrabold text-[var(--text-primary)]">
                    {testPaper.durationMinutes} min
                  </strong>
                </div>
                <div className="p-2.5 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-subtle)]">
                  <span className="block text-[10.5px] font-bold uppercase text-[var(--text-muted)]">
                    Max Marks
                  </span>
                  <strong className="text-base font-extrabold text-[var(--color-primary)]">
                    {maxMarks}
                  </strong>
                </div>
                <div className="p-2.5 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-subtle)]">
                  <span className="block text-[10.5px] font-bold uppercase text-[var(--text-muted)]">
                    Marking
                  </span>
                  <strong className="text-sm font-extrabold text-[var(--text-primary)]">
                    +{testPaper.marksPerCorrect} / -{testPaper.negativeMarks}
                  </strong>
                </div>
              </div>

              <div className="p-3.5 rounded-4 border border-primary-subtle bg-[var(--color-primary-soft)] text-xs sm:text-sm text-[var(--text-primary)] flex flex-col gap-1.5">
                <strong className="text-[var(--color-primary)]">
                  Before You Start This Topic Test:
                </strong>
                <ul className="mb-0 pl-4 flex flex-col gap-1 text-xs text-[var(--text-secondary)]">
                  <li>
                    Your live camera stays visible in a small monitor on the left side during the entire test and is streamed to the Admin Live Proctoring Monitor while the exam runs.
                  </li>
                  <li>
                    Use <strong>Previous</strong>, <strong>Save &amp; Next</strong>, and{" "}
                    <strong>Mark for Review</strong> anytime, or jump directly using the Question Palette.
                  </li>
                  <li>
                    After submitting, your score is sent to <strong>{currentUser?.email}</strong>{" "}
                    and stored automatically in your <strong>Test Results</strong> page with chapter name{" "}
                    <strong>{testPaper.chapterName}</strong>.
                  </li>
                </ul>
              </div>

              {cameraError && (
                <div className="alert alert-danger py-2.5 px-3 text-xs font-semibold mb-0 flex flex-wrap items-center justify-between gap-2">
                  <span>{cameraError}</span>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm rounded-3 text-xs font-bold shrink-0"
                    onClick={requestLiveCamera}
                  >
                    Retry Camera
                  </button>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2 pt-1">
                <button
                  type="button"
                  className="btn btn-outline-secondary rounded-3 px-3.5 py-2 text-xs sm:text-sm font-semibold"
                  onClick={() => {
                    stopCameraTracks();
                    onCancel();
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn contact-submit-green rounded-3 px-4 py-2 text-xs sm:text-sm font-bold shadow-xs"
                  disabled={cameraStatus === "requesting" || questions.length === 0}
                  onClick={handleStartExamWithCamera}
                >
                  {cameraStatus === "live"
                    ? "Start Topic Test Now"
                    : "Allow Camera & Start Test"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // PHASE 3: TEST SUBMITTED — CHECK EMAIL CONFIRMATION SCREEN
  if (phase === "submitted" && submissionResult) {
    return (
      <div className="tracker-container py-5">
        <div className="card border rounded-4 shadow-sm p-4 sm:p-6 max-w-xl mx-auto text-center flex flex-col items-center gap-3.5">
          <span
            className="w-14 h-14 rounded-full flex items-center justify-center"
            style={{
              backgroundColor: "var(--color-success-soft)",
              color: "var(--color-success)",
              border: "2px solid var(--color-chemistry-border)",
            }}
            aria-hidden="true"
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </span>

          <div>
            <span className="badge rounded-pill bg-success-subtle text-success-emphasis border border-success-subtle text-[11px] font-bold mb-2">
              Topic Test Submitted
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--text-primary)] mb-1">
              Please Check Your Email to See Your Marks
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-0 leading-relaxed">
              {submissionResult.emailSent ? (
                <>
                  Your evaluated scorecard has been sent to{" "}
                  <strong className="text-[var(--text-primary)] break-all">
                    {submissionResult.recipientEmail}
                  </strong>
                  . Your marks and chapter record are also saved on your{" "}
                  <strong>Test Result Page</strong>.
                </>
              ) : (
                <>
                  Your answers have been evaluated and saved to your{" "}
                  <strong>Test Result Page</strong>.{" "}
                  <span className="text-[var(--color-warning)] font-semibold">
                    (Email notification could not be delivered to{" "}
                    {submissionResult.recipientEmail} right now:{" "}
                    {submissionResult.emailError || "Mail server unavailable"}.)
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="w-full p-3.5 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-left text-xs flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[var(--text-muted)] font-semibold">Test Name:</span>
              <strong className="text-[var(--text-primary)] break-words">
                {submissionResult.testTitle}
              </strong>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[var(--text-muted)] font-semibold">Subject &amp; Chapter:</span>
              <strong className="text-[var(--color-primary)] break-words">
                {submissionResult.subject} &bull; {submissionResult.chapterName}
              </strong>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[var(--text-muted)] font-semibold">Questions Attempted:</span>
              <strong className="text-[var(--text-primary)]">
                {submissionResult.attemptedCount} of {submissionResult.totalQuestions}
              </strong>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[var(--text-muted)] font-semibold">Camera Proctoring:</span>
              <strong className="text-[var(--color-success)]">
                {submissionResult.cameraVerified ? "Active During Test" : "Not Recorded"}
              </strong>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2 w-full">
            <button
              type="button"
              className="btn btn-primary rounded-3 px-4 py-2 text-xs sm:text-sm font-bold"
              onClick={onGoToResults}
            >
              Open Test Result Page
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary rounded-3 px-4 py-2 text-xs sm:text-sm font-semibold"
              onClick={onCancel}
            >
              Back to Topic Tests
            </button>
          </div>
        </div>
      </div>
    );
  }

  // PHASE 2: LOCKED FULL-VIEWPORT FIXED EXAM WORKSPACE
  const isSelected =
    activeQuestion &&
    Object.prototype.hasOwnProperty.call(answers, activeQuestion.id) &&
    answers[activeQuestion.id] !== null &&
    answers[activeQuestion.id] !== undefined;
  const isMarked = activeQuestion ? reviewIds.has(activeQuestion.id) : false;
  const isLowTime = remainingSeconds <= 120;

  return (
    <div
      className="fixed inset-0 z-[1050] h-[100dvh] w-screen overflow-hidden bg-[var(--bg-page)] flex flex-col text-left"
      role="region"
      aria-label="Full-Screen Live Proctored Exam Workspace"
    >
      {/* Fixed Top Exam Header */}
      <header className="shrink-0 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shadow-xs">
        <div className="min-w-0 flex-1 text-left">
          <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
            <span
              className="badge rounded-pill px-2 py-0.5 text-[10px] font-bold"
              style={{
                backgroundColor: subjectTheme.soft,
                color: subjectTheme.ink,
                border: `1px solid ${subjectTheme.border}`,
              }}
            >
              {testPaper.subject}
            </span>
            <span className="text-[11px] font-bold text-[var(--color-primary)] break-words">
              {testPaper.chapterName}
            </span>
          </div>
          <h1 className="text-sm sm:text-base font-extrabold text-[var(--text-primary)] mb-0 truncate">
            {testPaper.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            className={`px-3 py-1 rounded-pill border text-xs sm:text-sm font-extrabold tabular-nums ${
              isLowTime
                ? "bg-danger-subtle text-danger-emphasis border-danger-subtle animate-pulse"
                : "bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-strong)]"
            }`}
            aria-label="Time remaining"
          >
            Time: {formatClockSeconds(remainingSeconds)}
          </div>

          {!isBrowserFullscreen && (
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm rounded-pill px-2.5 py-1 text-[11px] font-bold hidden sm:inline-flex items-center gap-1"
              onClick={enterFullscreenSafely}
              title="Switch to full browser screen"
            >
              Enter Fullscreen
            </button>
          )}

          <button
            type="button"
            className="btn btn-outline-danger btn-sm rounded-pill px-2.5 py-1 text-[11px] font-bold"
            disabled={submitting}
            onClick={() => setConfirmExitOpen(true)}
            title="You must submit your test before leaving"
          >
            Exit
          </button>

          <button
            type="button"
            className="btn contact-submit-green btn-sm rounded-pill px-3.5 py-1.5 text-xs font-bold"
            disabled={submitting}
            onClick={() => setConfirmSubmitOpen(true)}
          >
            {submitting ? "Submitting..." : "Submit Test"}
          </button>
        </div>
      </header>

      {/* Fixed Screen Inner Split: Left Camera & Palette | Right Fixed Question Workspace */}
      <div className="flex-1 min-h-0 p-2.5 sm:p-4 grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)] md:grid-rows-1 md:grid-cols-[260px_minmax(0,1fr)] lg:grid-cols-[296px_minmax(0,1fr)] gap-3 sm:gap-4 overflow-hidden">
        {/* LEFT COLUMN (On mobile: Left small live camera + compact controls beside it) */}
        <aside className="min-h-0 flex flex-col gap-2.5 overflow-hidden">
          <div className="shrink-0 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-4 shadow-xs p-2.5 sm:p-3">
            <div className="flex flex-row md:flex-col items-center md:items-stretch gap-2.5">
              {/* Small Live Camera Preview — always sits on LEFT on mobile & LEFT sidebar on tablet/desktop */}
              <div className="w-28 min-[400px]:w-32 md:w-full shrink-0">
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wide text-[var(--color-success)]">
                    <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
                    <span>Live Camera</span>
                  </span>
                </div>
                <div className="w-full aspect-[4/3] rounded-3 overflow-hidden bg-slate-900 border border-[var(--border-subtle)] flex items-center justify-center">
                  {cameraStatus === "live" ? (
                    <video
                      ref={bindVideoRef}
                      autoPlay
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                      style={{ transform: "scaleX(-1)" }}
                    />
                  ) : (
                    <span className="text-[10px] text-white/80 p-1 text-center">
                      Camera Paused
                    </span>
                  )}
                </div>
              </div>

              {/* Mobile Compact Summary + Palette Toggle (beside left-side camera on small screens) */}
              <div className="flex-1 min-w-0 flex flex-col gap-1.5 md:hidden">
                <div className="text-xs font-bold text-[var(--text-primary)]">
                  Question {currentIdx + 1} of {questions.length}
                </div>
                <div className="flex flex-wrap gap-1 text-[10.5px] font-semibold">
                  <span className="badge rounded-pill bg-success-subtle text-success-emphasis">
                    Ans: {paletteStats.answered}
                  </span>
                  <span className="badge rounded-pill bg-warning-subtle text-warning-emphasis">
                    Review: {paletteStats.markedOnly + paletteStats.answeredAndMarked}
                  </span>
                  <span className="badge rounded-pill bg-secondary-subtle text-secondary-emphasis">
                    Left: {paletteStats.unanswered}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-0.5">
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm rounded-3 text-[11px] font-bold"
                    onClick={() => setMobilePaletteOpen((p) => !p)}
                  >
                    {mobilePaletteOpen ? "Hide Palette" : "Question Palette"}
                  </button>
                  {!isBrowserFullscreen && (
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm rounded-3 text-[11px] font-bold"
                      onClick={enterFullscreenSafely}
                    >
                      Fullscreen
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Question Palette Card */}
          <div
            className={`bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-4 shadow-xs p-3 flex-col gap-2.5 overflow-hidden ${
              mobilePaletteOpen ? "flex max-h-[34dvh] md:max-h-none md:flex-1 md:min-h-0" : "hidden md:flex md:flex-1 md:min-h-0"
            }`}
          >
            <div className="shrink-0 flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-primary)]">
                Question Palette
              </span>
              <span className="text-[11px] font-bold text-[var(--text-muted)]">
                {paletteStats.answered}/{paletteStats.total} Saved
              </span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-5 sm:grid-cols-6 md:grid-cols-5 gap-2 p-0.5 content-start">
              {questions.map((q, idx) => {
                const isCurr = idx === currentIdx;
                const qAns =
                  Object.prototype.hasOwnProperty.call(answers, q.id) &&
                  answers[q.id] !== null &&
                  answers[q.id] !== undefined;
                const qRev = reviewIds.has(q.id);

                let tileStyle =
                  "bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-strong)] hover:bg-[var(--bg-page)]";
                if (qAns && qRev) {
                  tileStyle = "bg-info text-white border-info";
                } else if (qAns) {
                  tileStyle = "bg-success text-white border-success";
                } else if (qRev) {
                  tileStyle = "bg-warning text-dark border-warning";
                }

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      goToQuestion(idx);
                      setMobilePaletteOpen(false);
                    }}
                    className={`h-9 w-full rounded-3 border-2 font-extrabold text-xs flex items-center justify-center transition-colors ${tileStyle} ${
                      isCurr
                        ? "outline outline-2 outline-primary outline-offset-1 shadow-xs"
                        : ""
                    }`}
                    aria-label={`Question ${idx + 1}`}
                    aria-current={isCurr ? "step" : undefined}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="shrink-0 grid grid-cols-2 gap-1.5 pt-2 border-t border-[var(--border-subtle)] text-[10.5px] font-semibold text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-1 bg-success shrink-0" />
                Answered ({paletteStats.answered})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-1 bg-warning shrink-0" />
                Review ({paletteStats.markedOnly + paletteStats.answeredAndMarked})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-1 border border-secondary shrink-0" />
                Remaining ({paletteStats.unanswered})
              </span>
            </div>
          </div>
        </aside>

        {/* RIGHT COLUMN: FIXED QUESTION PANEL (Scrollable Q+Options inside, Fixed Header & Bottom Nav) */}
        {activeQuestion && (
          <div className="min-h-0 flex flex-col bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-4 shadow-sm overflow-hidden min-w-0">
            <div className="shrink-0 px-3.5 sm:px-5 py-2.5 sm:py-3 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge rounded-pill bg-primary text-white px-3 py-1 text-xs font-extrabold">
                  Question {currentIdx + 1} of {questions.length}
                </span>
                <span className="text-[11px] font-bold text-[var(--color-success)]">
                  +{testPaper.marksPerCorrect} / -{testPaper.negativeMarks}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {isMarked && (
                  <span className="badge rounded-pill bg-warning-subtle text-warning-emphasis border border-warning-subtle text-[10.5px] font-bold">
                    Marked for Review
                  </span>
                )}
                <span
                  className={`badge rounded-pill border text-[10.5px] font-bold ${
                    isSelected
                      ? "bg-success-subtle text-success-emphasis border-success-subtle"
                      : "bg-secondary-subtle text-secondary-emphasis border-secondary-subtle"
                  }`}
                >
                  {isSelected
                    ? `Selected: Option ${getOptionLetter(answers[activeQuestion.id])}`
                    : "Not Answered"}
                </span>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-5 flex flex-col gap-4">
              <div className="text-sm sm:text-base font-bold text-[var(--text-primary)] leading-relaxed whitespace-pre-line break-words">
                {activeQuestion.question}
              </div>

              <div className="flex flex-col gap-2.5" role="radiogroup" aria-label="Answer options">
                {activeQuestion.options.map((optText, optIdx) => {
                  const chosen = answers[activeQuestion.id] === optIdx;
                  const letter = getOptionLetter(optIdx);
                  return (
                    <button
                      key={letter}
                      type="button"
                      role="radio"
                      aria-checked={chosen}
                      onClick={() => handleSelectOption(optIdx)}
                      className={`w-full text-left p-3 sm:p-3.5 rounded-4 border flex items-start gap-3 transition-colors ${
                        chosen
                          ? "border-primary bg-[var(--color-primary-soft)] shadow-xs"
                          : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-surface)]"
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${
                          chosen
                            ? "bg-primary text-white"
                            : "bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-strong)]"
                        }`}
                      >
                        {letter}
                      </span>
                      <span className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] pt-0.5 break-words">
                        {optText}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom Fixed Navigation Bar */}
            <div className="shrink-0 px-3.5 sm:px-5 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm rounded-3 font-bold px-3 py-2 text-xs"
                  disabled={currentIdx === 0}
                  onClick={() => goToQuestion(currentIdx - 1)}
                >
                  &larr; Previous
                </button>
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm rounded-3 font-semibold px-3 py-2 text-xs"
                  disabled={!isSelected}
                  onClick={handleClearResponse}
                >
                  Clear Response
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-warning btn-sm rounded-3 font-bold px-3 py-2 text-xs text-dark"
                  onClick={handleMarkForReviewAndNext}
                >
                  {isMarked
                    ? currentIdx < questions.length - 1
                      ? "Unmark & Next"
                      : "Unmark Review"
                    : currentIdx < questions.length - 1
                      ? "Mark for Review & Next"
                      : "Mark for Review"}
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm rounded-3 font-bold px-3.5 py-2 text-xs"
                  onClick={handleSaveAndNext}
                >
                  {currentIdx < questions.length - 1
                    ? "Save & Next →"
                    : "Save & Finish Test"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Exit Blocked Until Test Submission Instruction Modal */}
      {confirmExitOpen && (
        <div
          className="confirm-modal-overlay fixed inset-0 flex items-center justify-center p-4"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setConfirmExitOpen(false);
            }
          }}
        >
          <div
            className="confirm-modal-card w-full max-w-md rounded-4 p-4 sm:p-5 shadow-lg flex flex-col gap-3"
            role="dialog"
            aria-modal="true"
            aria-labelledby="exit-locked-title"
          >
            <span className="badge rounded-pill bg-danger-subtle text-danger-emphasis border border-danger-subtle text-[10.5px] font-extrabold self-start">
              EXAM IN PROGRESS &bull; EXIT LOCKED
            </span>
            <h3
              id="exit-locked-title"
              className="text-lg font-extrabold text-[var(--color-danger)] mb-0"
            >
              Submit Test Required Before Exiting
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-0 leading-relaxed">
              Once you have started a proctored test, you <strong>cannot exit</strong> midway. You must finish your answers and click{" "}
              <strong className="text-[var(--text-primary)]">Submit Test</strong> &mdash; only after submitting can you leave the exam screen.
            </p>
            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm rounded-3 font-semibold px-3"
                onClick={() => setConfirmExitOpen(false)}
              >
                Continue Test
              </button>
              <button
                type="button"
                className="btn contact-submit-green btn-sm rounded-3 font-bold px-4"
                onClick={() => {
                  setConfirmExitOpen(false);
                  setConfirmSubmitOpen(true);
                }}
              >
                Review &amp; Submit Test
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Submit Modal */}
      {confirmSubmitOpen && (
        <div
          className="confirm-modal-overlay fixed inset-0 flex items-center justify-center p-4"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) {
              setConfirmSubmitOpen(false);
            }
          }}
        >
          <div
            className="confirm-modal-card w-full max-w-md rounded-4 p-4 sm:p-5 shadow-lg flex flex-col gap-3"
            role="dialog"
            aria-modal="true"
          >
            <h3 className="text-lg font-extrabold text-[var(--text-primary)] mb-0">
              Submit Test Paper?
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-0">
              Once submitted, your answers will be evaluated, emailed to{" "}
              <strong className="break-all">{currentUser?.email}</strong>, and saved on your Test Result page.
            </p>

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-2 rounded-3 border border-success-subtle bg-success-subtle text-success-emphasis">
                <div className="font-bold">Answered</div>
                <div className="text-base font-extrabold">{paletteStats.answered}</div>
              </div>
              <div className="p-2 rounded-3 border border-warning-subtle bg-warning-subtle text-warning-emphasis">
                <div className="font-bold">Review</div>
                <div className="text-base font-extrabold">
                  {paletteStats.markedOnly + paletteStats.answeredAndMarked}
                </div>
              </div>
              <div className="p-2 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)]">
                <div className="font-bold">Skipped</div>
                <div className="text-base font-extrabold">{paletteStats.unanswered}</div>
              </div>
            </div>

            <div className="text-[11px] text-[var(--text-muted)] text-center">
              Elapsed time: {formatTestDuration(totalSecondsConfigured - remainingSeconds)}
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm rounded-3 font-semibold"
                disabled={submitting}
                onClick={() => setConfirmSubmitOpen(false)}
              >
                Continue Test
              </button>
              <button
                type="button"
                className="btn contact-submit-green btn-sm rounded-3 font-bold px-4"
                disabled={submitting}
                onClick={() => submitExam({ isAutoSubmit: false })}
              >
                {submitting ? "Submitting..." : "Yes, Submit Test"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
