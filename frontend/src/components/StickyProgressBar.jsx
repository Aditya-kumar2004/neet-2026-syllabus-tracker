export default function StickyProgressBar({
  overall,
  subjects,
  onSelectSubject,
}) {
  return (
    <section
      className="sticky-progress-bar py-2.5 sm:py-3"
      aria-label="Overall syllabus progress summary"
    >
      <div className="tracker-container flex flex-wrap items-center justify-between gap-3 sm:gap-5">
        <div className="flex-1 min-w-[260px] flex flex-col gap-2">
          <div className="flex items-center gap-3 flex-wrap">
            <span
              className="sticky-percentage-number"
              data-testid="overall-percent"
            >
              {overall.completedPercent}%
            </span>
            <div className="flex flex-col">
              <span className="text-sm font-bold text-[var(--text-primary)] leading-tight">
                {overall.completedTopics} of {overall.totalTopics} topics completed
              </span>
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Revision progress: {overall.revisedTopics} of {overall.totalTopics} topics revised ({overall.revisedPercent}%)
              </span>
            </div>
          </div>

          <div
            className="progress colorful-progress-track"
            role="progressbar"
            aria-label="Overall syllabus completion progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={overall.completedPercent}
          >
            <div
              className="progress-bar progress-fill-rainbow"
              style={{ width: `${overall.exactPercent}%` }}
            />
          </div>
        </div>

        <nav
          className="flex flex-wrap items-center gap-2"
          aria-label="Quick jump to subject"
        >
          {subjects.map((subj) => (
            <button
              key={subj.subject}
              type="button"
              className={`subject-chip subject-chip-${subj.slug}`}
              onClick={() => onSelectSubject(subj.subject)}
              aria-label={`Jump to ${subj.subject}: ${subj.completedPercent} percent completed`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: `var(--color-${subj.slug})` }}
                aria-hidden="true"
              />
              <span>{subj.subject}</span>
              <span className="font-extrabold tabular-nums">
                {subj.completedPercent}%
              </span>
            </button>
          ))}
        </nav>
      </div>
    </section>
  );
}
