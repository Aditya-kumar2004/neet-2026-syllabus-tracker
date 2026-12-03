import { memo } from "react";
import TopicRow from "./TopicRow";

function renderHighlightedTitle(title, query) {
  const trimmed = query.trim();
  if (!trimmed) {
    return title;
  }

  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(${escaped})`, "gi");
  const parts = title.split(regex);

  if (parts.length === 1) {
    return title;
  }

  return parts.map((part, index) =>
    part.toLowerCase() === trimmed.toLowerCase() ? (
      <mark key={index} className="search-highlight">
        {part}
      </mark>
    ) : (
      <span key={index}>{part}</span>
    ),
  );
}

function RoadmapNode({ unitNumber, status, exactPercent, justCompleted }) {
  const radius = 19;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (exactPercent / 100) * circumference;

  return (
    <div
      className={`roadmap-node roadmap-node-${status} ${
        justCompleted ? "is-celebrating" : ""
      }`}
      aria-hidden="true"
    >
      {status === "in_progress" && (
        <svg className="node-progress-svg" viewBox="0 0 44 44">
          <circle className="node-ring-track" cx="22" cy="22" r={radius} />
          <circle
            className="node-ring-fill"
            cx="22"
            cy="22"
            r={radius}
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
      )}
      {status === "completed" ? (
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="20 6 9 17 4 12" />
        </svg>
      ) : (
        <span className="relative z-10">{unitNumber}</span>
      )}
    </div>
  );
}

const UnitCard = memo(function UnitCard({
  unit,
  unitStats,
  visibleTopics,
  completedSet,
  revisedSet,
  isExpanded,
  searchQuery,
  highlightedTopicId,
  justCompleted,
  onToggleExpand,
  onMarkUnitComplete,
  onRequestClearUnit,
}) {
  const {
    completedTopics,
    totalTopics,
    revisedTopics,
    completedPercent,
    exactPercent,
    revisedPercent,
    status,
  } = unitStats;

  const statusLabel =
    status === "completed"
      ? "Completed"
      : status === "in_progress"
        ? "In progress"
        : "Not started";

  const statusBadgeStyle =
    status === "completed"
      ? {
          backgroundColor: "var(--color-success-soft)",
          color: "var(--color-success)",
          border: "1px solid var(--color-success-border)",
        }
      : status === "in_progress"
        ? {
            backgroundColor: "var(--subject-accent-soft)",
            color: "var(--subject-accent-ink)",
            border: "1px solid var(--subject-accent-border)",
          }
        : {
            backgroundColor: "var(--bg-subtle)",
            color: "var(--text-secondary)",
            border: "1px solid var(--border-subtle)",
          };

  const hasAnyMarked = completedTopics > 0 || revisedTopics > 0;

  return (
    <article
      id={`unit-card-${unit.id}`}
      className={`roadmap-unit-item unit-status-${status} ${
        justCompleted ? "unit-just-completed" : ""
      }`}
    >
      <RoadmapNode
        unitNumber={unit.unit}
        status={status}
        exactPercent={exactPercent}
        justCompleted={justCompleted}
      />

      <div className="unit-card">
        <div className="unit-card-header">
          <button
            type="button"
            className="unit-toggle-trigger"
            aria-expanded={isExpanded}
            aria-controls={`unit-body-${unit.id}`}
            onClick={() => onToggleExpand(unit.id)}
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-0.5">
                <span
                  className="unit-number-label text-[11px] font-extrabold uppercase tracking-wider"
                  style={{ color: "var(--subject-accent-ink)" }}
                >
                  Unit {unit.unit}
                </span>
                <span
                  className="unit-status-badge badge rounded-pill text-[10.5px] font-bold px-2 py-0.5"
                  style={statusBadgeStyle}
                >
                  {statusLabel}
                </span>
              </div>
              <h3 className="unit-title text-[15px] sm:text-base font-bold leading-snug mb-0">
                {renderHighlightedTitle(unit.title, searchQuery)}
              </h3>
            </div>

            <div className="unit-progress-summary flex flex-col gap-1 min-w-0">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <span className="unit-percent-text text-sm sm:text-[15px] font-extrabold tabular-nums text-[var(--text-primary)]">
                  {completedPercent}%
                </span>
                <span className="unit-count-text text-[11px] sm:text-xs font-semibold tabular-nums text-[var(--text-secondary)]">
                  {completedTopics} of {totalTopics} topics completed
                </span>
              </div>

              <div
                className="progress h-1.5 rounded-pill border border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
                role="progressbar"
                aria-label={`Unit ${unit.unit} ${unit.title} completion progress`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={completedPercent}
              >
                <div
                  className="progress-bar rounded-pill"
                  style={{
                    width: `${exactPercent}%`,
                    backgroundColor: "var(--subject-accent)",
                  }}
                />
              </div>

              <p className="unit-revision-line text-[11px] text-[var(--text-muted)] mb-0">
                Revision progress: {revisedTopics} of {totalTopics} topics revised ({revisedPercent}%)
              </p>
            </div>

            <span
              className="unit-chevron-wrap w-7 h-7 rounded-full flex items-center justify-center bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-[var(--border-subtle)]"
              aria-hidden="true"
            >
              <svg
                width="15"
                height="15"
                className={`chevron-icon ${isExpanded ? "is-open" : ""}`}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </span>
          </button>
        </div>

        {isExpanded && (
          <div id={`unit-body-${unit.id}`} className="unit-card-body is-expanded">
            <div className="unit-actions-bar flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)]">
              <span className="text-xs sm:text-sm font-semibold text-[var(--text-secondary)]">
                {visibleTopics.length === unit.topics.length
                  ? `Showing all ${unit.topics.length} topics`
                  : `Showing ${visibleTopics.length} of ${unit.topics.length} matching topics`}
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm rounded-3 font-semibold"
                  disabled={completedTopics === totalTopics}
                  onClick={() => onMarkUnitComplete(unit)}
                >
                  Mark all completed
                </button>
                <button
                  type="button"
                  className="btn btn-outline-danger btn-sm rounded-3 font-semibold"
                  disabled={!hasAnyMarked}
                  onClick={() => onRequestClearUnit(unit)}
                >
                  Clear unit
                </button>
              </div>
            </div>

            <ul className="topic-list">
              {visibleTopics.map((topic) => (
                <TopicRow
                  key={topic.id}
                  topic={topic}
                  topicNumber={topic.topicNumber}
                  isCompleted={completedSet.has(topic.id)}
                  isRevised={revisedSet.has(topic.id)}
                  searchQuery={searchQuery}
                  isHighlighted={highlightedTopicId === topic.id}
                />
              ))}
            </ul>
          </div>
        )}
      </div>
    </article>
  );
});

export default UnitCard;
