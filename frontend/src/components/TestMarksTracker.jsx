import { useMemo, useState } from "react";
import { getRoundedPercent } from "../utils/progress";

function formatRecordDateTime(isoString) {
  const dateObj = new Date(isoString);
  if (Number.isNaN(dateObj.getTime())) {
    return { dateText: "Unknown date", timeText: "Unknown time" };
  }
  const dateText = dateObj.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const timeText = dateObj.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  return { dateText, timeText };
}

export default function TestMarksTracker({
  testRecords,
  isFormOpen,
  onToggleForm,
  onSaveTestRecord,
  onDeleteTestRecord,
  onOpenOnlineTests,
  onlineTestsCount = 0,
  onlineAttemptsCount = 0,
}) {
  const [testTitle, setTestTitle] = useState("");
  const [physicsInput, setPhysicsInput] = useState("");
  const [chemistryInput, setChemistryInput] = useState("");
  const [biologyInput, setBiologyInput] = useState("");
  const [useCustomMax, setUseCustomMax] = useState(false);
  const [maxPhysicsInput, setMaxPhysicsInput] = useState("180");
  const [maxChemistryInput, setMaxChemistryInput] = useState("180");
  const [maxBiologyInput, setMaxBiologyInput] = useState("360");
  const [formError, setFormError] = useState("");

  const [selectedTestId, setSelectedTestId] = useState("");
  const [showAllProgress, setShowAllProgress] = useState(true);

  const orderedRecords = useMemo(() => {
    return [...testRecords].sort(
      (a, b) =>
        new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime(),
    );
  }, [testRecords]);

  const activeSelectedTest = useMemo(() => {
    if (orderedRecords.length === 0) {
      return null;
    }
    const found = orderedRecords.find((item) => item.id === selectedTestId);
    return found || orderedRecords[0];
  }, [orderedRecords, selectedTestId]);

  const marksSummary = useMemo(() => {
    if (orderedRecords.length === 0) {
      return null;
    }
    const count = orderedRecords.length;
    const latest = orderedRecords[0];
    const previous = orderedRecords.length > 1 ? orderedRecords[1] : null;
    const highest = orderedRecords.reduce(
      (best, curr) => (curr.total > best.total ? curr : best),
      orderedRecords[0],
    );

    const avgTotal = Math.round(
      orderedRecords.reduce((sum, item) => sum + item.total, 0) / count,
    );
    const avgMaxTotal = Math.round(
      orderedRecords.reduce((sum, item) => sum + item.maxTotal, 0) / count,
    );
    const avgPhysicsPercent = Math.round(
      orderedRecords.reduce(
        (sum, item) => sum + getRoundedPercent(item.physics, item.maxPhysics),
        0,
      ) / count,
    );
    const avgChemistryPercent = Math.round(
      orderedRecords.reduce(
        (sum, item) =>
          sum + getRoundedPercent(item.chemistry, item.maxChemistry),
        0,
      ) / count,
    );
    const avgBiologyPercent = Math.round(
      orderedRecords.reduce(
        (sum, item) => sum + getRoundedPercent(item.biology, item.maxBiology),
        0,
      ) / count,
    );

    const scoreChange = previous ? latest.total - previous.total : null;

    return {
      count,
      latest,
      highest,
      avgTotal,
      avgMaxTotal,
      avgPhysicsPercent,
      avgChemistryPercent,
      avgBiologyPercent,
      scoreChange,
    };
  }, [orderedRecords]);

  const livePhysics = Number(physicsInput) || 0;
  const liveChemistry = Number(chemistryInput) || 0;
  const liveBiology = Number(biologyInput) || 0;
  const liveMaxPhysics = useCustomMax ? Number(maxPhysicsInput) || 180 : 180;
  const liveMaxChemistry = useCustomMax
    ? Number(maxChemistryInput) || 180
    : 180;
  const liveMaxBiology = useCustomMax ? Number(maxBiologyInput) || 360 : 360;
  const liveTotal = livePhysics + liveChemistry + liveBiology;
  const liveMaxTotal = liveMaxPhysics + liveMaxChemistry + liveMaxBiology;
  const livePercent = getRoundedPercent(liveTotal, liveMaxTotal);

  function handleFormSubmit(event) {
    event.preventDefault();
    setFormError("");

    const phy = Number(physicsInput);
    const che = Number(chemistryInput);
    const bio = Number(biologyInput);

    if (
      physicsInput === "" ||
      chemistryInput === "" ||
      biologyInput === "" ||
      !Number.isFinite(phy) ||
      !Number.isFinite(che) ||
      !Number.isFinite(bio)
    ) {
      setFormError(
        "Please enter marks for Physics, Chemistry, and Biology before saving.",
      );
      return;
    }

    if (phy < 0 || che < 0 || bio < 0) {
      setFormError("Marks cannot be less than zero.");
      return;
    }

    const maxPhy = useCustomMax ? Number(maxPhysicsInput) : 180;
    const maxChe = useCustomMax ? Number(maxChemistryInput) : 180;
    const maxBio = useCustomMax ? Number(maxBiologyInput) : 360;

    if (
      !Number.isFinite(maxPhy) ||
      !Number.isFinite(maxChe) ||
      !Number.isFinite(maxBio) ||
      maxPhy <= 0 ||
      maxChe <= 0 ||
      maxBio <= 0
    ) {
      setFormError("Maximum marks must be greater than zero for each subject.");
      return;
    }

    if (phy > maxPhy || che > maxChe || bio > maxBio) {
      setFormError(
        `Entered marks cannot exceed the maximum marks (${maxPhy} for Physics, ${maxChe} for Chemistry, ${maxBio} for Biology).`,
      );
      return;
    }

    const nextTestNumber = testRecords.length + 1;
    const savedRecord = {
      id: `test-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: testTitle.trim() || `Practice Test ${nextTestNumber}`,
      physics: phy,
      chemistry: che,
      biology: bio,
      maxPhysics: maxPhy,
      maxChemistry: maxChe,
      maxBiology: maxBio,
      total: phy + che + bio,
      maxTotal: maxPhy + maxChe + maxBio,
      recordedAt: new Date().toISOString(),
    };

    onSaveTestRecord(savedRecord);
    setSelectedTestId(savedRecord.id);
    setTestTitle("");
    setPhysicsInput("");
    setChemistryInput("");
    setBiologyInput("");
    setFormError("");
    onToggleForm(false);
  }

  return (
    <div
      id="test-marks-tracker"
      className="card border rounded-4 shadow-sm p-3.5 sm:p-4 d-print-none flex flex-col h-full min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-0.5">
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: "var(--color-chemistry)" }}
              aria-hidden="true"
            />
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Practice Test Marks and Score Progress
            </span>
          </div>
          <p className="text-xs text-[var(--text-secondary)] mb-0">
            After completing a test, click <strong>Test Given</strong> to save your Physics, Chemistry, and Biology marks with date and time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenOnlineTests && (
            <button
              type="button"
              className="btn btn-primary btn-sm rounded-3 font-bold px-3 py-2 text-xs"
              onClick={onOpenOnlineTests}
            >
              Online Topic Tests ({onlineTestsCount})
              {onlineAttemptsCount > 0 ? ` · ${onlineAttemptsCount} Results` : ""}
            </button>
          )}
          <button
            type="button"
            className={`btn btn-sm rounded-3 font-bold px-3.5 py-2 ${
              isFormOpen ? "btn-outline-secondary" : "btn-success"
            }`}
            onClick={() => onToggleForm(!isFormOpen)}
            aria-expanded={isFormOpen}
          >
            {isFormOpen ? "Close Score Form" : "Test Given"}
          </button>
        </div>
      </div>

      {isFormOpen && (
        <form
          onSubmit={handleFormSubmit}
          className="p-3 sm:p-4 rounded-4 border border-success-subtle mb-4 flex flex-col gap-3"
          style={{ backgroundColor: "var(--color-chemistry-soft)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold mb-0 text-[var(--text-primary)]">
              Enter Practice Test Score
            </h3>
            <label className="d-inline-flex align-items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={useCustomMax}
                onChange={(event) => setUseCustomMax(event.target.checked)}
              />
              <span>Use custom maximum marks</span>
            </label>
          </div>

          {formError && (
            <div className="alert alert-danger py-2 px-3 text-xs font-semibold mb-0">
              {formError}
            </div>
          )}

          <div>
            <label
              htmlFor="practice-test-title"
              className="form-label text-xs font-bold mb-1"
            >
              Test Name (optional)
            </label>
            <input
              id="practice-test-title"
              type="text"
              className="form-control form-control-sm"
              value={testTitle}
              onChange={(event) => setTestTitle(event.target.value)}
              placeholder={`Practice Test ${testRecords.length + 1}`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-2.5 rounded-3 bg-[var(--bg-surface)] border border-[var(--color-physics-border)]">
              <label
                htmlFor="marks-physics"
                className="form-label text-xs font-bold mb-1"
                style={{ color: "var(--color-physics-ink)" }}
              >
                Physics Marks (out of {liveMaxPhysics})
              </label>
              <input
                id="marks-physics"
                type="number"
                min="0"
                max={liveMaxPhysics}
                className="form-control form-control-sm"
                value={physicsInput}
                onChange={(event) => setPhysicsInput(event.target.value)}
                placeholder="0 to 180"
                required
              />
              {useCustomMax && (
                <div className="mt-1.5">
                  <label
                    htmlFor="max-marks-physics"
                    className="text-[11px] text-[var(--text-muted)]"
                  >
                    Maximum Physics marks:
                  </label>
                  <input
                    id="max-marks-physics"
                    type="number"
                    min="1"
                    className="form-control form-control-sm mt-0.5"
                    value={maxPhysicsInput}
                    onChange={(event) => setMaxPhysicsInput(event.target.value)}
                  />
                </div>
              )}
            </div>

            <div className="p-2.5 rounded-3 bg-[var(--bg-surface)] border border-[var(--color-chemistry-border)]">
              <label
                htmlFor="marks-chemistry"
                className="form-label text-xs font-bold mb-1"
                style={{ color: "var(--color-chemistry-ink)" }}
              >
                Chemistry Marks (out of {liveMaxChemistry})
              </label>
              <input
                id="marks-chemistry"
                type="number"
                min="0"
                max={liveMaxChemistry}
                className="form-control form-control-sm"
                value={chemistryInput}
                onChange={(event) => setChemistryInput(event.target.value)}
                placeholder="0 to 180"
                required
              />
              {useCustomMax && (
                <div className="mt-1.5">
                  <label
                    htmlFor="max-marks-chemistry"
                    className="text-[11px] text-[var(--text-muted)]"
                  >
                    Maximum Chemistry marks:
                  </label>
                  <input
                    id="max-marks-chemistry"
                    type="number"
                    min="1"
                    className="form-control form-control-sm mt-0.5"
                    value={maxChemistryInput}
                    onChange={(event) =>
                      setMaxChemistryInput(event.target.value)
                    }
                  />
                </div>
              )}
            </div>

            <div className="p-2.5 rounded-3 bg-[var(--bg-surface)] border border-[var(--color-biology-border)]">
              <label
                htmlFor="marks-biology"
                className="form-label text-xs font-bold mb-1"
                style={{ color: "var(--color-biology-ink)" }}
              >
                Biology Marks (out of {liveMaxBiology})
              </label>
              <input
                id="marks-biology"
                type="number"
                min="0"
                max={liveMaxBiology}
                className="form-control form-control-sm"
                value={biologyInput}
                onChange={(event) => setBiologyInput(event.target.value)}
                placeholder="0 to 360"
                required
              />
              {useCustomMax && (
                <div className="mt-1.5">
                  <label
                    htmlFor="max-marks-biology"
                    className="text-[11px] text-[var(--text-muted)]"
                  >
                    Maximum Biology marks:
                  </label>
                  <input
                    id="max-marks-biology"
                    type="number"
                    min="1"
                    className="form-control form-control-sm mt-0.5"
                    value={maxBiologyInput}
                    onChange={(event) => setMaxBiologyInput(event.target.value)}
                  />
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-sm font-bold text-[var(--text-primary)]">
              Total Score: {liveTotal} of {liveMaxTotal} marks ({livePercent}%)
            </span>
            <button
              type="submit"
              className="btn btn-primary btn-sm rounded-3 font-bold px-4"
            >
              Save test score
            </button>
          </div>
        </form>
      )}

      {orderedRecords.length === 0 ? (
        <div className="flex-1 flex flex-col justify-between gap-3">
          <div className="p-3.5 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-center flex flex-col items-center gap-2">
            <p className="text-sm font-semibold text-[var(--text-primary)] mb-0">
              No practice test scores saved yet.
            </p>
            <p className="text-xs text-[var(--text-secondary)] mb-1 max-w-md">
              After finishing any mock or practice test, click <strong>Test Given</strong> to save your Physics, Chemistry, and Biology marks with date and time.
            </p>
            {!isFormOpen && (
              <button
                type="button"
                className="btn btn-primary btn-sm rounded-3 font-semibold px-4"
                onClick={() => onToggleForm(true)}
              >
                Enter First Practice Test Score
              </button>
            )}
          </div>

          <div className="p-3.5 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                NEET (UG) 2026 Official Marking Scheme
              </span>
              <span className="badge rounded-pill bg-[var(--color-primary-soft)] text-[var(--color-primary)] border border-[var(--color-primary-border)] text-[11px] font-bold px-2.5 py-1">
                Total: 720 Marks
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div
                className="p-2.5 rounded-3 border border-[var(--color-physics-border)]"
                style={{ backgroundColor: "var(--color-physics-soft)" }}
              >
                <span
                  className="block text-xs font-extrabold"
                  style={{ color: "var(--color-physics-ink)" }}
                >
                  Physics
                </span>
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  45 Questions &middot; 180 Marks
                </span>
              </div>

              <div
                className="p-2.5 rounded-3 border border-[var(--color-chemistry-border)]"
                style={{ backgroundColor: "var(--color-chemistry-soft)" }}
              >
                <span
                  className="block text-xs font-extrabold"
                  style={{ color: "var(--color-chemistry-ink)" }}
                >
                  Chemistry
                </span>
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  45 Questions &middot; 180 Marks
                </span>
              </div>

              <div
                className="p-2.5 rounded-3 border border-[var(--color-biology-border)]"
                style={{ backgroundColor: "var(--color-biology-soft)" }}
              >
                <span
                  className="block text-xs font-extrabold"
                  style={{ color: "var(--color-biology-ink)" }}
                >
                  Biology
                </span>
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  90 Questions &middot; 360 Marks
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs font-semibold text-[var(--text-secondary)]">
              <span style={{ color: "var(--color-success)" }}>
                Correct answer: +4 marks
              </span>
              <span style={{ color: "var(--color-danger)" }}>
                Wrong answer: -1 mark
              </span>
              <span>Unanswered: 0 marks</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col gap-3 min-w-0">
          <div className="min-w-0">
            <label
              htmlFor="saved-tests-dropdown"
              className="form-label text-xs font-bold text-[var(--text-primary)] mb-1"
            >
              Saved Practice Tests Dropdown ({orderedRecords.length} saved)
            </label>
            <select
              id="saved-tests-dropdown"
              className="form-select form-select-sm rounded-3 w-full max-w-full"
              value={activeSelectedTest ? activeSelectedTest.id : ""}
              onChange={(event) => setSelectedTestId(event.target.value)}
            >
              {orderedRecords.map((record) => {
                const { dateText, timeText } = formatRecordDateTime(
                  record.recordedAt,
                );
                const percent = getRoundedPercent(
                  record.total,
                  record.maxTotal,
                );
                return (
                  <option key={record.id} value={record.id}>
                    {dateText} at {timeText} — {record.title} — {record.total} of {record.maxTotal} ({percent}%)
                  </option>
                );
              })}
            </select>
          </div>

          {activeSelectedTest && (
            <div className="p-3 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] min-w-0">
              {(() => {
                const { dateText, timeText } = formatRecordDateTime(
                  activeSelectedTest.recordedAt,
                );
                const totalPercent = getRoundedPercent(
                  activeSelectedTest.total,
                  activeSelectedTest.maxTotal,
                );
                const phyPercent = getRoundedPercent(
                  activeSelectedTest.physics,
                  activeSelectedTest.maxPhysics,
                );
                const chePercent = getRoundedPercent(
                  activeSelectedTest.chemistry,
                  activeSelectedTest.maxChemistry,
                );
                const bioPercent = getRoundedPercent(
                  activeSelectedTest.biology,
                  activeSelectedTest.maxBiology,
                );

                return (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm sm:text-base font-bold mb-0 break-words">
                          {activeSelectedTest.title}
                        </h3>
                        <p className="text-xs text-[var(--text-secondary)] mb-0">
                          Date: {dateText} &middot; Time: {timeText}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="badge rounded-pill bg-primary text-white px-3 py-1.5 text-xs font-bold whitespace-normal text-left">
                          Total: {activeSelectedTest.total} / {activeSelectedTest.maxTotal} ({totalPercent}%)
                        </span>
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-sm rounded-3 text-xs py-0.5 px-2"
                          onClick={() =>
                            onDeleteTestRecord(activeSelectedTest.id)
                          }
                        >
                          Remove
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="p-2.5 rounded-3 bg-[var(--bg-surface)] border border-[var(--color-physics-border)]">
                        <div className="flex flex-col gap-0.5 mb-2">
                          <span
                            className="text-xs font-extrabold uppercase tracking-wide"
                            style={{ color: "var(--color-physics-ink)" }}
                          >
                            Physics
                          </span>
                          <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                            {activeSelectedTest.physics} of {activeSelectedTest.maxPhysics} ({phyPercent}%)
                          </span>
                        </div>
                        <div className="progress h-2 rounded-pill">
                          <div
                            className="progress-bar rounded-pill"
                            style={{
                              width: `${phyPercent}%`,
                              backgroundColor: "var(--color-physics)",
                            }}
                          />
                        </div>
                      </div>

                      <div className="p-2.5 rounded-3 bg-[var(--bg-surface)] border border-[var(--color-chemistry-border)]">
                        <div className="flex flex-col gap-0.5 mb-2">
                          <span
                            className="text-xs font-extrabold uppercase tracking-wide"
                            style={{ color: "var(--color-chemistry-ink)" }}
                          >
                            Chemistry
                          </span>
                          <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                            {activeSelectedTest.chemistry} of {activeSelectedTest.maxChemistry} ({chePercent}%)
                          </span>
                        </div>
                        <div className="progress h-2 rounded-pill">
                          <div
                            className="progress-bar rounded-pill"
                            style={{
                              width: `${chePercent}%`,
                              backgroundColor: "var(--color-chemistry)",
                            }}
                          />
                        </div>
                      </div>

                      <div className="p-2.5 rounded-3 bg-[var(--bg-surface)] border border-[var(--color-biology-border)]">
                        <div className="flex flex-col gap-0.5 mb-2">
                          <span
                            className="text-xs font-extrabold uppercase tracking-wide"
                            style={{ color: "var(--color-biology-ink)" }}
                          >
                            Biology
                          </span>
                          <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                            {activeSelectedTest.biology} of {activeSelectedTest.maxBiology} ({bioPercent}%)
                          </span>
                        </div>
                        <div className="progress h-2 rounded-pill">
                          <div
                            className="progress-bar rounded-pill"
                            style={{
                              width: `${bioPercent}%`,
                              backgroundColor: "var(--color-biology)",
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          )}

          {marksSummary && (
            <div className="border-t border-[var(--border-subtle)] pt-3">
              <button
                type="button"
                className="btn btn-link btn-sm p-0 text-xs font-bold text-decoration-none d-inline-flex align-items-center gap-1"
                aria-expanded={showAllProgress}
                onClick={() => setShowAllProgress((prev) => !prev)}
              >
                <span>
                  {showAllProgress
                    ? "Hide overall marks progress summary"
                    : "Show overall marks progress summary"}
                </span>
              </button>

              {showAllProgress && (
                <div className="mt-3 flex flex-col gap-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div
                      className="p-2.5 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                      style={{ borderTop: "3px solid var(--color-primary)" }}
                    >
                      <span className="block text-[11px] font-semibold text-[var(--text-muted)]">
                        Tests Given
                      </span>
                      <strong className="text-lg font-extrabold tabular-nums text-[var(--text-primary)]">
                        {marksSummary.count}
                      </strong>
                    </div>
                    <div
                      className="p-2.5 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                      style={{ borderTop: "3px solid var(--color-physics)" }}
                    >
                      <span className="block text-[11px] font-semibold text-[var(--text-muted)]">
                        Latest Score
                      </span>
                      <strong className="text-base font-extrabold tabular-nums text-[var(--text-primary)]">
                        {marksSummary.latest.total} / {marksSummary.latest.maxTotal}
                      </strong>
                    </div>
                    <div
                      className="p-2.5 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                      style={{ borderTop: "3px solid var(--color-chemistry)" }}
                    >
                      <span className="block text-[11px] font-semibold text-[var(--text-muted)]">
                        Highest Score
                      </span>
                      <strong className="text-base font-extrabold tabular-nums text-[var(--text-primary)]">
                        {marksSummary.highest.total} / {marksSummary.highest.maxTotal}
                      </strong>
                    </div>
                    <div
                      className="p-2.5 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                      style={{ borderTop: "3px solid var(--color-biology)" }}
                    >
                      <span className="block text-[11px] font-semibold text-[var(--text-muted)]">
                        Average Score
                      </span>
                      <strong className="text-base font-extrabold tabular-nums text-[var(--text-primary)]">
                        {marksSummary.avgTotal} / {marksSummary.avgMaxTotal}
                      </strong>
                    </div>
                  </div>

                  {marksSummary.scoreChange !== null && (
                    <div className="px-3 py-2 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold">
                      Latest change compared to previous test:{" "}
                      <span
                        className="font-extrabold"
                        style={{
                          color:
                            marksSummary.scoreChange >= 0
                              ? "var(--color-success)"
                              : "var(--color-danger)",
                        }}
                      >
                        {marksSummary.scoreChange >= 0 ? "+" : ""}
                        {marksSummary.scoreChange} marks
                      </span>
                    </div>
                  )}

                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                      Recent Test Progression
                    </span>
                    {[...orderedRecords].reverse().map((rec) => {
                      const pct = getRoundedPercent(rec.total, rec.maxTotal);
                      const { dateText, timeText } = formatRecordDateTime(
                        rec.recordedAt,
                      );
                      return (
                        <div
                          key={rec.id}
                          className="p-2.5 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col gap-1.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[var(--text-primary)]">
                              {rec.title}
                            </span>
                            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                              {dateText} at {timeText}
                            </span>
                          </div>
                          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
                            <div className="progress flex-1 min-w-[120px] h-2 rounded-pill">
                              <div
                                className="progress-bar progress-fill-rainbow rounded-pill"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="text-xs font-extrabold tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                              {rec.total} of {rec.maxTotal} ({pct}%)
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
