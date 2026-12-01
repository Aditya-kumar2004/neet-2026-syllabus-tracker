import { useRef } from "react";

const SUBJECT_TABS = ["Physics", "Chemistry", "Biology", "All"];

export default function Toolbar({
  activeSubject,
  onSelectSubject,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  filterCounts,
  onExpandAll,
  onCollapseAll,
  onExportProgress,
  onImportFile,
  onRequestResetAll,
  onPrint,
}) {
  const fileInputRef = useRef(null);

  const filterOptions = [
    { id: "all", label: "All", count: filterCounts.all },
    { id: "pending", label: "Pending", count: filterCounts.pending },
    { id: "completed", label: "Completed", count: filterCounts.completed },
    {
      id: "needs_revision",
      label: "Needs revision",
      count: filterCounts.needsRevision,
    },
  ];

  function handleImportButtonClick() {
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
      fileInputRef.current.click();
    }
  }

  function handleFileChange(event) {
    const file = event.target.files && event.target.files[0];
    if (file) {
      onImportFile(file);
    }
  }

  function getTabStyle(tab, isActive) {
    if (!isActive) {
      return undefined;
    }
    if (tab === "Physics") {
      return { backgroundColor: "#1f5fbf", borderColor: "#1f5fbf", color: "#ffffff" };
    }
    if (tab === "Chemistry") {
      return { backgroundColor: "#1e8e5a", borderColor: "#1e8e5a", color: "#ffffff" };
    }
    if (tab === "Biology") {
      return { backgroundColor: "#c2410c", borderColor: "#c2410c", color: "#ffffff" };
    }
    return { backgroundColor: "#1e3a8a", borderColor: "#1e3a8a", color: "#ffffff" };
  }

  return (
    <section
      className="toolbar-section mb-5"
      aria-label="Syllabus filters and tools"
    >
      <div className="tracker-container">
        <div className="card border rounded-4 shadow-sm p-3 sm:p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="flex flex-wrap gap-2"
              role="tablist"
              aria-label="Choose subject roadmap"
            >
              {SUBJECT_TABS.map((tab) => {
                const isActive = activeSubject === tab;
                const tabSlug = tab.toLowerCase();
                const displayLabel = tab === "All" ? "All Subjects" : tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    id={`tab-${tabSlug}`}
                    aria-selected={isActive}
                    aria-controls="roadmap-panel"
                    className={`btn btn-sm rounded-3 font-semibold px-3 py-2 ${
                      isActive ? "shadow-xs" : "btn-outline-secondary"
                    }`}
                    style={getTabStyle(tab, isActive)}
                    onClick={() => onSelectSubject(tab)}
                  >
                    {displayLabel}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-auto sm:flex-1 min-w-0 sm:min-w-[240px] sm:max-w-[360px] flex items-center">
              <label htmlFor="syllabus-search" className="visually-hidden">
                Search units or topics
              </label>
              <svg
                width="17"
                height="17"
                className="absolute left-3 text-[var(--text-muted)] pointer-events-none"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                id="syllabus-search"
                type="search"
                className="form-control ps-5 pe-5 rounded-3 text-sm"
                value={searchQuery}
                onChange={(event) => onSearchChange(event.target.value)}
                placeholder="Search units or topics..."
                aria-label="Search units or topics"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="btn btn-sm btn-light position-absolute end-1 py-0.5 px-2 text-xs font-semibold"
                  onClick={() => onSearchChange("")}
                  aria-label="Clear search text"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[var(--border-subtle)]">
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label="Filter topics by progress status"
            >
              {filterOptions.map((option) => {
                const isSelected = statusFilter === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={`btn btn-sm rounded-pill d-inline-flex align-items-center gap-2 font-semibold ${
                      isSelected ? "btn-primary" : "btn-outline-secondary"
                    }`}
                    aria-pressed={isSelected}
                    onClick={() => onStatusFilterChange(option.id)}
                  >
                    <span>{option.label}</span>
                    <span
                      className={`badge rounded-pill tabular-nums ${
                        isSelected
                          ? "bg-white text-primary"
                          : "bg-secondary-subtle text-secondary-emphasis"
                      }`}
                    >
                      {option.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm rounded-3 font-semibold"
                onClick={onExpandAll}
              >
                Expand all
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm rounded-3 font-semibold"
                onClick={onCollapseAll}
              >
                Collapse all
              </button>
              <button
                type="button"
                className="btn btn-outline-primary btn-sm rounded-3 font-semibold"
                onClick={onExportProgress}
              >
                Export progress
              </button>
              <button
                type="button"
                className="btn btn-outline-primary btn-sm rounded-3 font-semibold"
                onClick={handleImportButtonClick}
              >
                Import progress
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="visually-hidden"
                aria-label="Upload exported progress backup file"
                onChange={handleFileChange}
              />
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm rounded-3 font-semibold"
                onClick={onPrint}
                aria-label="Print or save checklist as Portable Document Format"
              >
                Print or Save
              </button>
              <button
                type="button"
                className="btn btn-outline-danger btn-sm rounded-3 font-semibold"
                onClick={onRequestResetAll}
              >
                Reset all progress
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
