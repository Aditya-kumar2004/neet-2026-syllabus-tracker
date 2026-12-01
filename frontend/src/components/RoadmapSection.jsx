import UnitCard from "./UnitCard";

export default function RoadmapSection({
  visibleSubjects,
  subjectMap,
  unitMap,
  completedSet,
  revisedSet,
  expandedUnitIds,
  forceExpandUnits,
  searchQuery,
  statusFilter,
  highlightedTopicId,
  justCompletedUnitId,
  onToggleTopicCheck,
  onToggleUnitExpand,
  onMarkUnitComplete,
  onRequestClearUnit,
  onResetFilters,
}) {
  const activeTabSlug =
    visibleSubjects.length === 1 ? visibleSubjects[0].slug : "all";

  /**
   * Single event-delegation handler for all topic checkboxes.
   */
  function handleDelegatedChange(event) {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.type !== "checkbox") {
      return;
    }

    const topicId = target.dataset.topicId;
    const field = target.dataset.field;
    if (!topicId || (field !== "completed" && field !== "revised")) {
      return;
    }

    onToggleTopicCheck(topicId, field, target.checked);
  }

  return (
    <section
      id="roadmap-panel"
      role="tabpanel"
      aria-labelledby={`tab-${activeTabSlug}`}
      className="roadmap-section"
      onChange={handleDelegatedChange}
    >
      <div className="tracker-container">
        {visibleSubjects.length === 0 ? (
          <div className="card border rounded-4 shadow-sm p-6 text-center flex flex-col items-center gap-3">
            <h2 className="text-xl font-bold mb-0">No matching topics found</h2>
            <p className="text-sm text-[var(--text-secondary)] max-w-lg mb-0">
              {statusFilter === "needs_revision" && !searchQuery.trim()
                ? "You do not have any completed topics waiting for revision right now. Tick Completed on a topic first, and any topic without a Revised mark will appear here."
                : "No units or topics matched your current search or filter settings."}
            </p>
            <button
              type="button"
              className="btn btn-primary rounded-3 font-semibold px-4"
              onClick={onResetFilters}
            >
              Clear search and filters
            </button>
          </div>
        ) : (
          visibleSubjects.map((subjectBlock) => {
            const stats = subjectMap[subjectBlock.subject];
            return (
              <div
                key={subjectBlock.subject}
                id={`subject-section-${subjectBlock.slug}`}
                className={`subject-roadmap-block subject-theme-${subjectBlock.slug} mb-8`}
              >
                <div className="subject-banner p-3.5 sm:p-4 mb-4 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: "var(--subject-accent)" }}
                        aria-hidden="true"
                      />
                      <h2
                        className="subject-banner-title text-xl sm:text-2xl font-extrabold mb-0"
                        style={{ color: "var(--subject-accent-ink)" }}
                      >
                        {subjectBlock.subject}
                      </h2>
                    </div>
                    <p className="subject-banner-meta text-xs sm:text-sm text-[var(--text-secondary)] mb-0">
                      {stats.totalUnits} units &middot; {stats.totalTopics} topics
                      &middot; {stats.completedTopics} completed ({stats.completedPercent}%)
                    </p>
                  </div>

                  <div className="w-full sm:w-auto sm:flex-1 min-w-0 sm:min-w-[240px] sm:max-w-[380px] flex flex-col gap-1.5">
                    <div
                      className="progress h-2.5 rounded-pill border border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
                      role="progressbar"
                      aria-label={`${subjectBlock.subject} syllabus progress`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={stats.completedPercent}
                    >
                      <div
                        className="progress-bar rounded-pill"
                        style={{
                          width: `${stats.exactPercent}%`,
                          backgroundColor: "var(--subject-accent)",
                        }}
                      />
                    </div>
                    <span className="subject-banner-revision text-xs font-medium text-[var(--text-muted)]">
                      Revision progress: {stats.revisedTopics} of {stats.totalTopics} topics revised ({stats.revisedPercent}%)
                    </span>
                  </div>
                </div>

                <div className="roadmap-timeline">
                  {subjectBlock.units.map((unitEntry) => {
                    const unitStats = unitMap[unitEntry.id];
                    const isExpanded =
                      forceExpandUnits || expandedUnitIds.has(unitEntry.id);

                    return (
                      <UnitCard
                        key={unitEntry.id}
                        unit={unitEntry}
                        unitStats={unitStats}
                        visibleTopics={unitEntry.visibleTopics}
                        completedSet={completedSet}
                        revisedSet={revisedSet}
                        isExpanded={isExpanded}
                        searchQuery={searchQuery}
                        highlightedTopicId={highlightedTopicId}
                        justCompleted={justCompletedUnitId === unitEntry.id}
                        onToggleExpand={onToggleUnitExpand}
                        onMarkUnitComplete={onMarkUnitComplete}
                        onRequestClearUnit={onRequestClearUnit}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
