import { useMemo, useState } from "react";
import {
  addDaysToDateString,
  formatReadableDate,
  getLocalDateString,
} from "../utils/targetReminders";

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function TargetCalendar({
  targets,
  selectedDate,
  onSelectDate,
  onPlanForDate,
}) {
  const todayStr = getLocalDateString();
  const tomorrowStr = addDaysToDateString(todayStr, 1);

  const initialAnchor =
    selectedDate && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate)
      ? selectedDate
      : todayStr;
  const [viewYear, setViewYear] = useState(() => Number(initialAnchor.slice(0, 4)));
  const [viewMonth, setViewMonth] = useState(
    () => Number(initialAnchor.slice(5, 7)) - 1,
  );

  const countsByDate = useMemo(() => {
    const map = new Map();
    for (const t of targets) {
      const entry = map.get(t.targetDate) || { active: 0, completed: 0 };
      if (t.status === "completed") {
        entry.completed += 1;
      } else {
        entry.active += 1;
      }
      map.set(t.targetDate, entry);
    }
    return map;
  }, [targets]);

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startDay = firstOfMonth.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < startDay; i += 1) {
      cells.push({ type: "empty", key: `empty-start-${i}` });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      cells.push({
        type: "day",
        key: dateStr,
        day,
        dateStr,
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const monthHeading = new Date(viewYear, viewMonth, 1).toLocaleDateString(
    "en-IN",
    { month: "long", year: "numeric" },
  );

  function goToPreviousMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function goToNextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function jumpToDate(dateStr) {
    setViewYear(Number(dateStr.slice(0, 4)));
    setViewMonth(Number(dateStr.slice(5, 7)) - 1);
    onSelectDate(dateStr);
  }

  return (
    <div className="card border rounded-4 shadow-sm p-3.5 sm:p-4 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="min-w-0">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] block">
            Study Target Calendar
          </span>
          <h3 className="text-base font-extrabold mb-0 text-[var(--text-primary)]">
            {monthHeading}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm rounded-3 px-2.5 py-1 text-xs font-semibold"
            onClick={() => jumpToDate(todayStr)}
          >
            Today
          </button>
          <button
            type="button"
            className="btn btn-outline-primary btn-sm rounded-3 px-2.5 py-1 text-xs font-semibold"
            onClick={() => jumpToDate(tomorrowStr)}
          >
            Tomorrow
          </button>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm rounded-3 px-2 py-1 text-xs font-bold"
            onClick={goToPreviousMonth}
            aria-label="Previous month"
          >
            &lt;
          </button>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm rounded-3 px-2 py-1 text-xs font-bold"
            onClick={goToNextMonth}
            aria-label="Next month"
          >
            &gt;
          </button>
        </div>
      </div>

      <div className="target-calendar-weekdays grid grid-cols-7 gap-1 mb-1.5">
        {WEEKDAY_LABELS.map((label) => (
          <div
            key={label}
            className="text-center text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] py-1"
          >
            {label}
          </div>
        ))}
      </div>

      <div className="target-calendar-grid grid grid-cols-7 gap-1">
        {calendarCells.map((cell) => {
          if (cell.type === "empty") {
            return <div key={cell.key} className="target-calendar-empty" />;
          }

          const counts = countsByDate.get(cell.dateStr);
          const isToday = cell.dateStr === todayStr;
          const isSelected = cell.dateStr === selectedDate;
          const hasActive = Boolean(counts && counts.active > 0);
          const hasCompleted = Boolean(counts && counts.completed > 0);

          return (
            <button
              key={cell.key}
              type="button"
              onClick={() =>
                onSelectDate(isSelected ? "" : cell.dateStr)
              }
              aria-pressed={isSelected}
              aria-label={`${formatReadableDate(cell.dateStr)}${
                hasActive ? `, ${counts.active} active target` : ""
              }${hasCompleted ? `, ${counts.completed} completed target` : ""}`}
              className={`target-calendar-day ${isToday ? "is-today" : ""} ${
                isSelected ? "is-selected" : ""
              } ${hasActive ? "has-active" : ""}`}
            >
              <span className="target-calendar-num">{cell.day}</span>
              {(hasActive || hasCompleted) && (
                <span className="target-calendar-dots" aria-hidden="true">
                  {hasActive && (
                    <span
                      className="target-cal-dot is-active"
                      title={`${counts.active} active`}
                    />
                  )}
                  {hasCompleted && (
                    <span
                      className="target-cal-dot is-completed"
                      title={`${counts.completed} completed`}
                    />
                  )}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 mt-3 border-t border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="target-cal-dot is-active" aria-hidden="true" />
            <span>Active target</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="target-cal-dot is-completed" aria-hidden="true" />
            <span>Completed saved</span>
          </span>
        </div>

        {selectedDate && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              className="btn btn-outline-primary btn-sm rounded-pill px-2.5 py-0.5 text-[11px] font-semibold"
              onClick={() => onPlanForDate(selectedDate)}
            >
              + Add target for {selectedDate}
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm rounded-pill px-2.5 py-0.5 text-[11px] font-semibold"
              onClick={() => onSelectDate("")}
            >
              All dates
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
