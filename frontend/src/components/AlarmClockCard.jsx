import { useEffect, useMemo, useRef, useState } from "react";
import {
  playSingleChime,
  startAlarmLoop,
  stopAlarmLoop,
  unlockAudioPlayback,
} from "../utils/alarmAudio";
import { loadAlarmSetting, saveAlarmSetting } from "../utils/storage";

function buildMotivationQuotes(studentName) {
  const name = studentName || "Doctor Aspirant";
  return [
    "Small steps every day build big results. One topic finished today brings you one step closer to becoming a doctor.",
    "Do not worry about the whole syllabus at once. Just finish the next topic in front of you with calm focus.",
    "Every hour you study today gives you strength and confidence inside the examination hall.",
    "Mistakes in practice tests are your best teachers. Review them, learn from them, and grow stronger.",
    "Steady daily effort beats last-minute rushing. Keep going at a calm and steady pace.",
    `Believe in your hard work, ${name}. One day you will wear the white medical coat with pride.`,
    "Revision turns what you read once into clear memory you can trust during the examination.",
    "Stay patient and trust your daily study plan. Tough topics become easy after careful practice.",
    "Focus on completing one single topic at a time, and watch your progress climb steadily.",
    "Your future patients will thank you for the kindness, focus, and discipline you are building right now.",
    "Take a deep breath, stay positive, and give your honest best to this study session.",
    "Hard work done quietly every day brings proud results on examination day.",
  ];
}

const QUOTE_BACKDROPS = [
  { src: "assets/carousel-doctor.jpg", objectPosition: "50% 24%" },
  { src: "assets/carousel-study-desk.jpg", objectPosition: "50% 50%" },
  { src: "assets/carousel-hospital-hall.jpg", objectPosition: "50% 24%" },
  { src: "assets/carousel-operation.jpg", objectPosition: "50% 35%" },
  { src: "assets/carousel-medical-library.jpg", objectPosition: "50% 50%" },
  { src: "assets/carousel-microscope-lab.jpg", objectPosition: "50% 45%" },
  { src: "assets/carousel-heartbeat-monitor.jpg", objectPosition: "50% 55%" },
  { src: "assets/carousel-medical-campus.jpg", objectPosition: "50% 26%" },
  { src: "assets/carousel-morning-study.jpg", objectPosition: "50% 52%" },
  { src: "assets/carousel-chemistry-lab.svg", objectPosition: "50% 50%" },
  { src: "assets/carousel-care-pulse.svg", objectPosition: "50% 50%" },
  { src: "assets/carousel-night-dedication.svg", objectPosition: "50% 50%" },
];

function formatClockDigits(num) {
  return String(num).padStart(2, "0");
}

function getTargetTimestamp(seconds) {
  return Date.now() + seconds * 1000;
}

function getRemainingSeconds(targetTimestamp) {
  return Math.max(0, Math.ceil((targetTimestamp - Date.now()) / 1000));
}

function formatTimerSeconds(totalSeconds) {
  const safe = Math.max(0, totalSeconds);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return `${formatClockDigits(hours)}:${formatClockDigits(minutes)}:${formatClockDigits(seconds)}`;
}

function AnalogClockWatch({ now }) {
  const seconds = now.getSeconds();
  const minutes = now.getMinutes() + seconds / 60;
  const hours = (now.getHours() % 12) + minutes / 60;

  const secondAngle = seconds * 6;
  const minuteAngle = minutes * 6;
  const hourAngle = hours * 30;

  const tickMarks = Array.from({ length: 12 }, (_, index) => index * 30);

  return (
    <svg
      className="analog-watch-svg shrink-0"
      width="116"
      height="116"
      viewBox="0 0 120 120"
      role="img"
      aria-label={`Live clock showing ${now.toLocaleTimeString("en-IN")}`}
    >
      <circle
        cx="60"
        cy="60"
        r="55"
        fill="var(--bg-surface)"
        stroke="var(--border-strong)"
        strokeWidth="3"
      />
      <circle
        cx="60"
        cy="60"
        r="50"
        fill="none"
        stroke="var(--color-primary-border)"
        strokeWidth="1.5"
      />

      {tickMarks.map((deg) => (
        <line
          key={deg}
          x1="60"
          y1="10"
          x2="60"
          y2={deg % 90 === 0 ? "17" : "14"}
          stroke="var(--text-secondary)"
          strokeWidth={deg % 90 === 0 ? "2.6" : "1.5"}
          strokeLinecap="round"
          transform={`rotate(${deg} 60 60)`}
        />
      ))}

      {/* Hour hand (Physics blue) */}
      <line
        x1="60"
        y1="64"
        x2="60"
        y2="31"
        stroke="var(--color-physics)"
        strokeWidth="4.2"
        strokeLinecap="round"
        transform={`rotate(${hourAngle} 60 60)`}
      />

      {/* Minute hand (Chemistry green) */}
      <line
        x1="60"
        y1="66"
        x2="60"
        y2="21"
        stroke="var(--color-chemistry)"
        strokeWidth="3"
        strokeLinecap="round"
        transform={`rotate(${minuteAngle} 60 60)`}
      />

      {/* Second hand (Biology orange) */}
      <line
        x1="60"
        y1="70"
        x2="60"
        y2="16"
        stroke="var(--color-biology)"
        strokeWidth="1.8"
        strokeLinecap="round"
        transform={`rotate(${secondAngle} 60 60)`}
      />

      <circle cx="60" cy="60" r="4.5" fill="var(--color-primary)" />
    </svg>
  );
}

export default function AlarmClockCard({
  onOpenTestGiven,
  studentName = "Aspirant",
}) {
  const motivationQuotes = useMemo(
    () => buildMotivationQuotes(studentName),
    [studentName],
  );
  const quoteTrackItems = useMemo(
    () => [
      ...motivationQuotes.map((text, idx) => ({
        id: `quote-${idx}`,
        text,
        ...QUOTE_BACKDROPS[idx % QUOTE_BACKDROPS.length],
      })),
      {
        id: "quote-loop-clone",
        text: motivationQuotes[0],
        ...QUOTE_BACKDROPS[0],
      },
    ],
    [motivationQuotes],
  );
  const quoteCount = motivationQuotes.length;
  const [now, setNow] = useState(() => new Date());
  const [alarmSetting, setAlarmSetting] = useState(() => loadAlarmSetting());
  const [draftTime, setDraftTime] = useState(
    () => loadAlarmSetting().alarmTime || "07:00",
  );
  const [draftLabel, setDraftLabel] = useState(
    () => loadAlarmSetting().alarmLabel || "Practice Test Alarm",
  );

  const [timerMinutesInput, setTimerMinutesInput] = useState("180");
  const [timerSecondsLeft, setTimerSecondsLeft] = useState(180 * 60);
  const [timerEndMs, setTimerEndMs] = useState(0);
  const timerRunning = timerEndMs > 0;

  const [ringingReason, setRingingReason] = useState("");
  const [quoteTrackIndex, setQuoteTrackIndex] = useState(0);
  const [quoteTransitionEnabled, setQuoteTransitionEnabled] = useState(true);
  const lastTriggeredMinuteRef = useRef("");
  const quoteTimerRef = useRef(null);

  useEffect(() => {
    const interval = window.setInterval(() => {
      const current = new Date();
      setNow(current);

      if (alarmSetting.alarmEnabled && alarmSetting.alarmTime) {
        const hh = formatClockDigits(current.getHours());
        const mm = formatClockDigits(current.getMinutes());
        const currentHHMM = `${hh}:${mm}`;
        const dateMinuteKey = `${current.toDateString()}-${currentHHMM}`;

        if (
          currentHHMM === alarmSetting.alarmTime &&
          lastTriggeredMinuteRef.current !== dateMinuteKey
        ) {
          lastTriggeredMinuteRef.current = dateMinuteKey;
          setRingingReason(
            alarmSetting.alarmLabel || `Alarm for ${alarmSetting.alarmTime}`,
          );
          startAlarmLoop();
        }
      }

      if (timerEndMs > 0) {
        const remaining = getRemainingSeconds(timerEndMs);
        if (remaining <= 0) {
          setTimerEndMs(0);
          setTimerSecondsLeft(0);
          setRingingReason("Practice test countdown timer finished");
          startAlarmLoop();
        } else {
          setTimerSecondsLeft(remaining);
        }
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [alarmSetting, timerEndMs]);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      return undefined;
    }

    quoteTimerRef.current = window.setInterval(() => {
      setQuoteTransitionEnabled(true);
      setQuoteTrackIndex((prev) => (prev >= quoteCount ? quoteCount : prev + 1));
    }, 5000);

    return () => {
      if (quoteTimerRef.current) {
        window.clearInterval(quoteTimerRef.current);
      }
    };
  }, [quoteCount]);

  useEffect(() => {
    return () => {
      stopAlarmLoop();
    };
  }, []);

  function handleQuoteTransitionEnd() {
    if (quoteTrackIndex === quoteCount) {
      setQuoteTransitionEnabled(false);
      setQuoteTrackIndex(0);
    }
  }

  function handleSetAlarm(event) {
    event.preventDefault();
    unlockAudioPlayback();
    if (!draftTime) {
      return;
    }
    const nextSetting = {
      alarmTime: draftTime,
      alarmLabel: draftLabel.trim() || "Study and Practice Test Alarm",
      alarmEnabled: true,
    };
    setAlarmSetting(nextSetting);
    saveAlarmSetting(nextSetting);
  }

  function handleDisableAlarm() {
    const nextSetting = {
      ...alarmSetting,
      alarmEnabled: false,
    };
    setAlarmSetting(nextSetting);
    saveAlarmSetting(nextSetting);
  }

  function handleStopAlarm() {
    stopAlarmLoop();
    setRingingReason("");
  }

  function handleStartPresetTimer(minutes) {
    unlockAudioPlayback();
    const totalSeconds = minutes * 60;
    setTimerMinutesInput(String(minutes));
    setTimerSecondsLeft(totalSeconds);
    setTimerEndMs(getTargetTimestamp(totalSeconds));
  }

  function handleApplyCustomTimer(event) {
    event.preventDefault();
    unlockAudioPlayback();
    const parsed = Number(timerMinutesInput);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return;
    }
    const clampedMinutes = Math.min(600, Math.max(1, Math.round(parsed)));
    const totalSeconds =
      timerSecondsLeft > 0 &&
        timerSecondsLeft < clampedMinutes * 60 &&
        !timerRunning
        ? timerSecondsLeft
        : clampedMinutes * 60;
    setTimerMinutesInput(String(clampedMinutes));
    setTimerSecondsLeft(totalSeconds);
    setTimerEndMs(getTargetTimestamp(totalSeconds));
  }

  function handlePauseTimer() {
    if (timerEndMs > 0) {
      setTimerSecondsLeft(getRemainingSeconds(timerEndMs));
    }
    setTimerEndMs(0);
  }

  function handleResetTimer() {
    setTimerEndMs(0);
    const parsed = Number(timerMinutesInput);
    const minutes =
      Number.isFinite(parsed) && parsed > 0 ? Math.min(600, parsed) : 180;
    setTimerSecondsLeft(Math.round(minutes) * 60);
  }

  function handleRingCompleteOpenTest() {
    handleStopAlarm();
    onOpenTestGiven();
  }

  const digitalTimeString = now.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  const readableDateString = now.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="card border rounded-4 shadow-sm p-3.5 sm:p-4 d-print-none flex flex-col h-full min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <span
            className="w-2.5 h-2.5 rounded-full"
            style={{ backgroundColor: "var(--color-physics)" }}
            aria-hidden="true"
          />
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Live Clock Watch and Study Alarm
          </span>
        </div>

        <button
          type="button"
          className="btn btn-outline-secondary btn-sm rounded-3 text-xs font-semibold py-1 px-2.5"
          onClick={() => {
            unlockAudioPlayback();
            playSingleChime();
          }}
        >
          Test alarm sound
        </button>
      </div>

      {ringingReason && (
        <div
          className="alert alert-warning rounded-4 d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 shadow-sm"
          role="alert"
        >
          <div>
            <strong className="d-block">Alarm is ringing</strong>
            <span className="text-sm">{ringingReason}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-danger btn-sm rounded-3 font-semibold"
              onClick={handleStopAlarm}
            >
              Stop alarm
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm rounded-3 font-semibold"
              onClick={handleRingCompleteOpenTest}
            >
              Test Given
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-center gap-4 pb-3 mb-3 border-b border-[var(--border-subtle)]">
        <AnalogClockWatch now={now} />

        <div className="text-center sm:text-left min-w-0">
          <div className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums text-[var(--text-primary)]">
            {digitalTimeString}
          </div>
          <p className="text-xs sm:text-sm font-medium text-[var(--text-secondary)] mb-2">
            {readableDateString}
          </p>

          {alarmSetting.alarmEnabled && alarmSetting.alarmTime ? (
            <div className="d-inline-flex flex-wrap align-items-center gap-2 max-w-full">
              <span className="badge rounded-pill bg-success-subtle text-success-emphasis border border-success-subtle px-3 py-1.5 text-xs font-bold whitespace-normal text-left">
                Alarm active at {alarmSetting.alarmTime} ({alarmSetting.alarmLabel})
              </span>
              <button
                type="button"
                className="btn btn-outline-danger btn-sm rounded-pill py-0.5 px-2.5 text-xs font-semibold"
                onClick={handleDisableAlarm}
              >
                Turn off
              </button>
            </div>
          ) : (
            <span className="badge rounded-pill bg-secondary-subtle text-secondary-emphasis px-3 py-1 text-xs font-semibold">
              No scheduled alarm active
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <form
          onSubmit={handleSetAlarm}
          className="p-3 rounded-3 border border-[var(--border-subtle)] flex flex-col gap-2"
        >
          <span className="text-xs font-bold text-[var(--text-primary)]">
            Set Clock Alarm
          </span>
          <div className="flex flex-col gap-2">
            <label htmlFor="study-alarm-time" className="visually-hidden">
              Alarm time
            </label>
            <input
              id="study-alarm-time"
              type="time"
              className="form-control form-control-sm w-full"
              value={draftTime}
              onChange={(event) => setDraftTime(event.target.value)}
              required
            />
            <label htmlFor="study-alarm-label" className="visually-hidden">
              Alarm note
            </label>
            <input
              id="study-alarm-label"
              type="text"
              className="form-control form-control-sm w-full"
              value={draftLabel}
              onChange={(event) => setDraftLabel(event.target.value)}
              placeholder="Alarm note..."
            />
          </div>
          <button
            type="submit"
            className="btn btn-outline-primary btn-sm rounded-3 font-semibold align-self-start"
          >
            Set alarm
          </button>
        </form>

        <div className="p-3 rounded-3 border border-[var(--border-subtle)] flex flex-col gap-2 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--text-primary)]">
              Practice Test Countdown Timer
            </span>
            <span className="text-base font-extrabold tabular-nums text-[var(--color-primary)]">
              {formatTimerSeconds(timerSecondsLeft)}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { label: "180 Minutes", minutes: 180 },
              { label: "60 Minutes", minutes: 60 },
              { label: "30 Minutes", minutes: 30 },
            ].map((preset) => (
              <button
                key={preset.minutes}
                type="button"
                className="btn btn-outline-secondary btn-sm rounded-pill text-xs py-0.5 px-2.5 font-semibold"
                onClick={() => handleStartPresetTimer(preset.minutes)}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={handleApplyCustomTimer}
            className="flex flex-wrap items-center gap-2"
          >
            <label htmlFor="custom-timer-minutes" className="visually-hidden">
              Minutes for practice test timer
            </label>
            <input
              id="custom-timer-minutes"
              type="number"
              min="1"
              max="600"
              className="form-control form-control-sm w-24"
              value={timerMinutesInput}
              onChange={(event) => setTimerMinutesInput(event.target.value)}
            />
            {!timerRunning ? (
              <button
                type="submit"
                className="btn btn-primary btn-sm rounded-3 font-semibold"
              >
                Start timer
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-warning btn-sm rounded-3 font-semibold"
                onClick={handlePauseTimer}
              >
                Pause
              </button>
            )}
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm rounded-3 font-semibold"
              onClick={handleResetTimer}
            >
              Reset
            </button>
          </form>
        </div>
      </div>

      <div className="motivation-quote-card mt-3 flex-1 relative overflow-hidden rounded-4 border border-[var(--border-subtle)] shadow-xs">
        <div
          className="flex w-full h-full"
          style={{
            transform: `translate3d(-${quoteTrackIndex * 100}%, 0, 0)`,
            transition: quoteTransitionEnabled
              ? "transform 650ms cubic-bezier(0.25, 0.8, 0.25, 1)"
              : "none",
          }}
          onTransitionEnd={handleQuoteTransitionEnd}
        >
          {quoteTrackItems.map((item, index) => (
            <div
              key={item.id}
              className="relative w-full h-full shrink-0 flex flex-col justify-end p-3.5 pt-11 sm:p-4 sm:pt-12"
              aria-hidden={index !== quoteTrackIndex}
            >
              <img
                src={item.src}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover"
                style={{ objectPosition: item.objectPosition }}
                loading={index === 0 ? "eager" : "lazy"}
                decoding="async"
              />
              <div className="motivation-quote-overlay absolute inset-0" />
              <p className="relative z-10 text-sm sm:text-[15px] font-semibold leading-relaxed text-white mb-0 drop-shadow-sm">
                &ldquo;{item.text}&rdquo;
              </p>
            </div>
          ))}
        </div>

        <div className="absolute top-3 left-4 right-4 z-20 flex flex-wrap items-center justify-between gap-2">
          <span className="badge rounded-pill px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider bg-[#c2410c] text-white shadow-xs">
            Daily Study Motivation
          </span>
        </div>
      </div>
    </div>
  );
}
