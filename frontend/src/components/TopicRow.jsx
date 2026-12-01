import { memo } from "react";

function renderHighlightedText(text, query) {
  const trimmed = query.trim();
  if (!trimmed) {
    return text;
  }

  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(${escaped})`, "gi");
  const parts = text.split(regex);

  if (parts.length === 1) {
    return text;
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

const TopicRow = memo(function TopicRow({
  topic,
  topicNumber,
  isCompleted,
  isRevised,
  searchQuery,
  isHighlighted,
}) {
  return (
    <li
      id={`topic-row-${topic.id}`}
      className={`topic-row ${isCompleted ? "is-completed" : ""} ${
        isRevised ? "is-revised" : ""
      } ${isHighlighted ? "is-target-highlight" : ""}`}
    >
      <div className="flex items-start gap-2.5 flex-1 min-w-0">
        <span className="topic-index text-xs sm:text-sm font-bold text-[var(--text-muted)] min-w-6 tabular-nums pt-0.5">
          {topicNumber}.
        </span>
        <span className="topic-text text-sm sm:text-[15px] leading-relaxed text-[var(--text-primary)] break-words">
          {renderHighlightedText(topic.text, searchQuery)}
        </span>
      </div>

      <div className="topic-checkboxes w-full sm:w-auto grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
        <label
          className={`check-control check-control-completed shadow-xs ${
            isCompleted ? "is-checked" : ""
          }`}
        >
          <input
            type="checkbox"
            className="check-input"
            checked={isCompleted}
            data-topic-id={topic.id}
            data-field="completed"
            aria-label={`Mark topic ${topicNumber} (${topic.text}) as completed`}
            readOnly
          />
          <span className="check-box" aria-hidden="true">
            <svg
              className="check-box-tick"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="3.5 8.5 6.5 11.5 12.5 4.5" />
            </svg>
          </span>
          <span className="check-label text-xs sm:text-[13px] font-semibold">
            Completed
          </span>
        </label>

        <label
          className={`check-control check-control-revised shadow-xs ${
            isRevised ? "is-checked" : ""
          }`}
        >
          <input
            type="checkbox"
            className="check-input"
            checked={isRevised}
            data-topic-id={topic.id}
            data-field="revised"
            aria-label={`Mark topic ${topicNumber} (${topic.text}) as revised`}
            readOnly
          />
          <span className="check-box" aria-hidden="true">
            <svg
              className="check-box-tick"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="3.5 8.5 6.5 11.5 12.5 4.5" />
            </svg>
          </span>
          <span className="check-label text-xs sm:text-[13px] font-semibold">
            Revised
          </span>
        </label>
      </div>
    </li>
  );
});

export default TopicRow;
