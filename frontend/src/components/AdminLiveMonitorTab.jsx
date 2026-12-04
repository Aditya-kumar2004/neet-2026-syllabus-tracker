import { useCallback, useEffect, useRef, useState } from "react";
import { adminApi } from "../utils/apiClient";
import { getSubjectThemeStyle } from "../utils/testQuestionsParser";

function formatClockSeconds(sec) {
  const safe = Math.max(0, Math.floor(Number(sec) || 0));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export default function AdminLiveMonitorTab({
  authToken,
  onCountChange,
  onInspectStudent,
}) {
  const [sessions, setSessions] = useState([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");
  const [zoomedKey, setZoomedKey] = useState(null);
  const inFlightRef = useRef(false);

  const pollLiveStreams = useCallback(async () => {
    if (!authToken || inFlightRef.current) {
      return;
    }
    inFlightRef.current = true;
    try {
      const res = await adminApi.fetchLiveProctorSessions(authToken);
      const list = Array.isArray(res.sessions) ? res.sessions : [];
      setSessions(list);
      setFetchError("");
      if (onCountChange) {
        onCountChange(list.length);
      }
    } catch (err) {
      setFetchError(err.message || "Could not reach live proctor stream.");
    } finally {
      inFlightRef.current = false;
      setInitialLoading(false);
    }
  }, [authToken, onCountChange]);

  useEffect(() => {
    const startTimer = window.setTimeout(pollLiveStreams, 0);
    const intervalId = window.setInterval(pollLiveStreams, 750);
    return () => {
      window.clearTimeout(startTimer);
      window.clearInterval(intervalId);
    };
  }, [pollLiveStreams]);

  const zoomedSession =
    zoomedKey ? sessions.find((s) => s.sessionKey === zoomedKey) || null : null;

  return (
    <div className="card border rounded-4 shadow-sm p-3.5 sm:p-4 flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-0.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-pill bg-danger-subtle text-danger-emphasis border border-danger-subtle text-[10.5px] font-extrabold uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-danger animate-pulse" />
              <span>Real-Time Proctor Feed</span>
            </span>
            <span className="text-[11px] font-bold text-[var(--text-muted)]">
              Auto-refreshing live
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-extrabold mb-0.5 text-[var(--text-primary)]">
            Live Student Camera Monitor ({sessions.length} active)
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mb-0">
            Watch live webcam feeds and active question progress of students currently taking online topic tests. Feeds stop automatically when students submit or exit.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-outline-primary btn-sm rounded-3 text-xs font-bold shrink-0 self-start sm:self-center"
          onClick={pollLiveStreams}
        >
          Refresh Feed
        </button>
      </div>

      {fetchError && (
        <div className="alert alert-warning py-2 px-3 text-xs font-semibold mb-0">
          {fetchError}
        </div>
      )}

      {initialLoading ? (
        <div className="py-10 text-center flex flex-col items-center gap-2">
          <div className="spinner-border spinner-border-sm text-primary" role="status" />
          <p className="text-xs text-[var(--text-secondary)] mb-0">
            Connecting to live exam camera feeds...
          </p>
        </div>
      ) : sessions.length === 0 ? (
        <div className="p-6 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-center flex flex-col items-center gap-2">
          <svg
            width="36"
            height="36"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            className="text-[var(--text-muted)]"
            aria-hidden="true"
          >
            <path d="M23 7l-7 5 7 5V7z" />
            <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
          </svg>
          <p className="text-sm font-bold text-[var(--text-primary)] mb-0">
            No students are currently giving a test.
          </p>
          <p className="text-xs text-[var(--text-secondary)] mb-0 max-w-md">
            Keep this monitor open — as soon as any student starts an online topic test with Live Camera ON, their live webcam stream will appear right here automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {sessions.map((s) => {
            const theme = getSubjectThemeStyle(s.subject);
            const isFresh = s.ageMs < 4000;
            return (
              <article
                key={s.sessionKey}
                className="rounded-4 border border-[var(--border-strong)] bg-[var(--bg-subtle)] overflow-hidden flex flex-col shadow-xs min-w-0"
                style={{ borderTop: `3px solid ${theme.accent}` }}
              >
                {/* Live Webcam Feed */}
                <div className="relative w-full aspect-[4/3] bg-slate-950 flex items-center justify-center overflow-hidden">
                  {s.frameDataUrl ? (
                    <img
                      src={s.frameDataUrl}
                      alt={`Live camera feed for ${s.studentName}`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-xs text-white/75 p-4 text-center">
                      Waiting for first video frame...
                    </div>
                  )}

                  <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-2 pointer-events-none">
                    <span
                      className={`badge rounded-pill text-[10px] font-extrabold px-2.5 py-1 inline-flex items-center gap-1 ${
                        s.cameraActive && isFresh
                          ? "bg-success text-white"
                          : "bg-warning text-dark"
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                      <span>
                        {!s.cameraActive
                          ? "CAMERA PAUSED"
                          : isFresh
                            ? "LIVE CAMERA"
                            : "SYNCING..."}
                      </span>
                    </span>

                    <span className="badge rounded-pill bg-dark/80 text-white text-[10.5px] font-extrabold tabular-nums px-2.5 py-1">
                      {formatClockSeconds(s.remainingSeconds)} left
                    </span>
                  </div>
                </div>

                {/* Live Student & Exam Info */}
                <div className="p-3 flex flex-col gap-2 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      {onInspectStudent ? (
                        <button
                          type="button"
                          onClick={() =>
                            onInspectStudent({
                              id: s.userId,
                              fullName: s.studentName,
                              email: s.studentEmail,
                            })
                          }
                          className="btn btn-link p-0 text-left text-decoration-none text-sm font-extrabold text-[var(--color-primary)] hover:underline whitespace-normal max-w-full break-words"
                        >
                          {s.studentName}
                        </button>
                      ) : (
                        <div className="text-sm font-extrabold text-[var(--text-primary)] break-words">
                          {s.studentName}
                        </div>
                      )}
                      <div className="text-[11px] text-[var(--text-muted)] break-all">
                        {s.studentEmail}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btn-outline-primary btn-sm rounded-3 text-[11px] font-bold shrink-0"
                      onClick={() => setZoomedKey(s.sessionKey)}
                    >
                      Zoom Feed
                    </button>
                  </div>

                  <div className="pt-1.5 border-t border-[var(--border-subtle)] flex flex-col gap-1">
                    <div className="font-bold text-[var(--text-primary)] break-words">
                      {s.testTitle}
                    </div>
                    <div className="text-[11px] font-semibold text-[var(--color-primary)] break-words">
                      {s.subject} &bull; {s.chapterName}
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-0.5 text-[10.5px] font-semibold">
                      <span className="badge rounded-pill bg-primary-subtle text-primary-emphasis">
                        On Q {s.currentQuestionIndex + 1} / {s.totalQuestions || "?"}
                      </span>
                      <span className="badge rounded-pill bg-success-subtle text-success-emphasis">
                        Answered: {s.answeredCount}
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Enlarge Live Camera Modal */}
      {zoomedSession && (
        <div
          className="confirm-modal-overlay fixed inset-0 flex items-center justify-center p-3 sm:p-4"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setZoomedKey(null);
            }
          }}
        >
          <div
            className="confirm-modal-card w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-4 p-4 sm:p-5 shadow-lg flex flex-col gap-3"
            role="dialog"
            aria-modal="true"
          >
            <div className="flex flex-wrap items-start justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
              <div className="min-w-0">
                <span className="badge rounded-pill bg-danger text-white text-[10px] font-extrabold mb-1">
                  LIVE PROCTOR VIEW
                </span>
                <h3 className="text-lg font-extrabold text-[var(--text-primary)] mb-0 break-words">
                  {zoomedSession.studentName}
                </h3>
                <div className="text-xs text-[var(--text-secondary)] break-words">
                  {zoomedSession.testTitle} &bull; {zoomedSession.chapterName}
                </div>
              </div>

              <button
                type="button"
                className="btn btn-outline-secondary btn-sm rounded-3 text-xs font-semibold shrink-0"
                onClick={() => setZoomedKey(null)}
              >
                Close
              </button>
            </div>

            <div className="w-full aspect-[4/3] rounded-4 overflow-hidden bg-slate-950 flex items-center justify-center border border-[var(--border-strong)]">
              {zoomedSession.frameDataUrl ? (
                <img
                  src={zoomedSession.frameDataUrl}
                  alt={`Enlarged live feed for ${zoomedSession.studentName}`}
                  className="w-full h-full object-contain"
                />
              ) : (
                <span className="text-xs text-white/75">Waiting for camera frame...</span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <span>
                Currently viewing Q {zoomedSession.currentQuestionIndex + 1} of{" "}
                {zoomedSession.totalQuestions} (Answered: {zoomedSession.answeredCount})
              </span>
              <span className="text-[var(--color-primary)] tabular-nums">
                Time Remaining: {formatClockSeconds(zoomedSession.remainingSeconds)}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
