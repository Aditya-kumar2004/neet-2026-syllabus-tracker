import { useMemo, useRef, useState } from "react";
import { SYLLABUS } from "../data/syllabus";
import { adminApi } from "../utils/apiClient";
import {
  getOptionLetter,
  getSubjectThemeStyle,
  parseBulkQuestionsInput,
} from "../utils/testQuestionsParser";

const SUBJECT_OPTIONS = ["Physics", "Chemistry", "Biology", "Full Mock"];

function createBlankQuestion(index = 1) {
  return {
    id: `q-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 5)}`,
    question: "",
    options: ["", "", "", ""],
    correctOption: 0,
    explanation: "",
  };
}

function createInitialDraft() {
  return {
    id: null,
    title: "",
    subject: "Physics",
    chapterMode: "select",
    chapterName: SYLLABUS[0]?.units[0]?.title || "",
    customChapterName: "",
    description: "",
    durationMinutes: 30,
    marksPerCorrect: 4,
    negativeMarks: 1,
    isPublished: true,
    questions: [createBlankQuestion(1)],
  };
}

export default function AdminOnlineTestsManager({
  authToken,
  tests = [],
  onRefresh,
  onNotify,
}) {
  const [subjectFilter, setSubjectFilter] = useState("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState(() => createInitialDraft());
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [bulkOpen, setBulkOpen] = useState(true);
  const [bulkText, setBulkText] = useState("");
  const [bulkError, setBulkError] = useState("");
  const bulkFileInputRef = useRef(null);

  const [busyTestId, setBusyTestId] = useState(null);
  const [deleteConfirmTest, setDeleteConfirmTest] = useState(null);

  const chapterOptionsBySubject = useMemo(() => {
    const map = {};
    for (const subj of SYLLABUS) {
      map[subj.subject] = subj.units.map(
        (u) => `Unit ${u.unit}: ${u.title}`,
      );
    }
    map["Full Mock"] = ["Complete NEET Syllabus Mock", "Class 11 Syllabus", "Class 12 Syllabus"];
    return map;
  }, []);

  const visibleTests = useMemo(() => {
    if (subjectFilter === "All") {
      return tests;
    }
    return tests.filter((t) => t.subject === subjectFilter);
  }, [tests, subjectFilter]);

  function openNewTestModal() {
    const firstSubject = "Physics";
    const firstChapter = chapterOptionsBySubject[firstSubject]?.[0] || "";
    setDraft({
      ...createInitialDraft(),
      subject: firstSubject,
      chapterName: firstChapter,
      chapterMode: firstChapter ? "select" : "custom",
    });
    setFormError("");
    setBulkOpen(true);
    setBulkText("");
    setBulkError("");
    setModalOpen(true);
  }

  function openEditTestModal(testItem) {
    const subject = testItem.subject || "Physics";
    const presets = chapterOptionsBySubject[subject] || [];
    const matchesPreset = presets.includes(testItem.chapterName);

    setDraft({
      id: testItem.id,
      title: testItem.title || "",
      subject,
      chapterMode: matchesPreset ? "select" : "custom",
      chapterName: matchesPreset ? testItem.chapterName : presets[0] || "",
      customChapterName: matchesPreset ? "" : testItem.chapterName || "",
      description: testItem.description || "",
      durationMinutes: Number(testItem.durationMinutes || 30),
      marksPerCorrect: Number(testItem.marksPerCorrect || 4),
      negativeMarks: Number(testItem.negativeMarks ?? 1),
      isPublished: Boolean(testItem.isPublished),
      questions:
        Array.isArray(testItem.questions) && testItem.questions.length > 0
          ? testItem.questions.map((q, idx) => ({
              id: q.id || `q-${idx + 1}`,
              question: q.question || "",
              options:
                Array.isArray(q.options) && q.options.length === 4
                  ? [...q.options]
                  : ["", "", "", ""],
              correctOption:
                typeof q.correctOption === "number" ? q.correctOption : 0,
              explanation: q.explanation || "",
            }))
          : [createBlankQuestion(1)],
    });
    setFormError("");
    setBulkOpen(true);
    setBulkText("");
    setBulkError("");
    setModalOpen(true);
  }

  function handleSubjectChange(nextSubject) {
    const presets = chapterOptionsBySubject[nextSubject] || [];
    setDraft((prev) => ({
      ...prev,
      subject: nextSubject,
      chapterMode: presets.length > 0 ? "select" : "custom",
      chapterName: presets[0] || "",
    }));
  }

  function updateQuestion(qIndex, patch) {
    setDraft((prev) => ({
      ...prev,
      questions: prev.questions.map((q, idx) =>
        idx === qIndex ? { ...q, ...patch } : q,
      ),
    }));
  }

  function updateQuestionOption(qIndex, optIndex, value) {
    setDraft((prev) => ({
      ...prev,
      questions: prev.questions.map((q, idx) => {
        if (idx !== qIndex) return q;
        const nextOpts = [...q.options];
        nextOpts[optIndex] = value;
        return { ...q, options: nextOpts };
      }),
    }));
  }

  function addQuestionRow() {
    setDraft((prev) => ({
      ...prev,
      questions: [...prev.questions, createBlankQuestion(prev.questions.length + 1)],
    }));
  }

  function removeQuestionRow(qIndex) {
    setDraft((prev) => {
      if (prev.questions.length <= 1) {
        return prev;
      }
      return {
        ...prev,
        questions: prev.questions.filter((_, idx) => idx !== qIndex),
      };
    });
  }

  const bulkPreview = useMemo(() => {
    if (!bulkText.trim()) {
      return null;
    }
    return parseBulkQuestionsInput(bulkText);
  }, [bulkText]);

  function handleImportBulkQuestions(rawOverride = null) {
    setBulkError("");
    const sourceText = typeof rawOverride === "string" ? rawOverride : bulkText;
    const parsed = parseBulkQuestionsInput(sourceText);
    if (parsed.error) {
      setBulkError(parsed.error);
      return;
    }

    setDraft((prev) => {
      const hasOnlyEmptyPlaceholder =
        prev.questions.length === 1 &&
        !prev.questions[0].question.trim() &&
        prev.questions[0].options.every((o) => !o.trim());
      return {
        ...prev,
        questions: hasOnlyEmptyPlaceholder
          ? parsed.questions
          : [...prev.questions, ...parsed.questions],
      };
    });
    setBulkText("");
    setBulkOpen(false);
    const skipNotice =
      parsed.skipped && parsed.skipped.length > 0
        ? ` (Skipped ${parsed.skipped.slice(0, 5).join(", ")}${parsed.skipped.length > 5 ? "..." : ""} — check missing option/answer)`
        : "";
    onNotify(
      `Imported ${parsed.questions.length} MCQ question(s)${skipNotice}.`,
      parsed.skipped?.length ? "warning" : "success",
    );
  }

  function handleBulkFileUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || "");
      setBulkText(content);
      setBulkOpen(true);
      setBulkError("");
    };
    reader.onerror = () => {
      setBulkError("Could not read the selected file.");
    };
    reader.readAsText(file);
  }

  function handleFillSampleTemplate() {
    setBulkText(
      `1. What is the SI unit of Linear Momentum?\nA) kg m/s^2\nB) kg m/s\nC) N/s\nD) J s\nAnswer: B\nExplanation: Momentum = mass x velocity.\n\n2. Which quantity is a scalar?\nA) Velocity\nB) Force\nC) Work\nD) Acceleration\nAnswer: C\nExplanation: Work is dot product of force and displacement.`,
    );
    setBulkError("");
  }

  function handleDownloadCsvTemplate() {
    const csvSample = [
      "question,optionA,optionB,optionC,optionD,answer,explanation",
      '"What is the SI unit of Force?","Joule","Newton","Watt","Pascal","B","Force = mass x acceleration (Newton)."',
      '"Slope of velocity-time graph gives?","Distance","Displacement","Acceleration","Speed","C","dv/dt equals acceleration."',
    ].join("\n");
    const blob = new Blob([csvSample], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "neet-mcq-bulk-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleSaveTest(event) {
    event.preventDefault();
    setFormError("");

    const resolvedChapter =
      draft.chapterMode === "custom"
        ? draft.customChapterName.trim()
        : draft.chapterName.trim();

    if (draft.title.trim().length < 3) {
      setFormError("Please enter a test paper title (at least 3 characters).");
      return;
    }
    if (resolvedChapter.length < 2) {
      setFormError("Please select or enter the chapter / topic name.");
      return;
    }

    for (let i = 0; i < draft.questions.length; i += 1) {
      const q = draft.questions[i];
      if (!q.question.trim()) {
        setFormError(`Question ${i + 1} needs question text.`);
        return;
      }
      if (q.options.some((opt) => !String(opt || "").trim())) {
        setFormError(`Question ${i + 1} must have all 4 non-empty options (A, B, C, D).`);
        return;
      }
    }

    const payload = {
      title: draft.title.trim(),
      subject: draft.subject,
      chapterName: resolvedChapter,
      description: draft.description.trim(),
      durationMinutes: Number(draft.durationMinutes) || 30,
      marksPerCorrect: Number(draft.marksPerCorrect) || 4,
      negativeMarks: Math.max(0, Number(draft.negativeMarks) || 0),
      isPublished: Boolean(draft.isPublished),
      questions: draft.questions.map((q, idx) => ({
        id: q.id || `q-${idx + 1}`,
        question: q.question.trim(),
        options: q.options.map((o) => o.trim()),
        correctOption: Number(q.correctOption),
        explanation: String(q.explanation || "").trim(),
      })),
    };

    setSaving(true);
    try {
      const res = draft.id
        ? await adminApi.updateOnlineTest(authToken, draft.id, payload)
        : await adminApi.createOnlineTest(authToken, payload);
      setModalOpen(false);
      onNotify(res.message || "Topic test paper saved cleanly.", "success");
      await onRefresh();
    } catch (err) {
      setFormError(err.message || "Could not save topic test.");
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePublish(testItem) {
    setBusyTestId(testItem.id);
    try {
      const res = await adminApi.updateOnlineTest(authToken, testItem.id, {
        title: testItem.title,
        subject: testItem.subject,
        chapterName: testItem.chapterName,
        description: testItem.description,
        durationMinutes: testItem.durationMinutes,
        marksPerCorrect: testItem.marksPerCorrect,
        negativeMarks: testItem.negativeMarks,
        isPublished: !testItem.isPublished,
        questions: testItem.questions,
      });
      onNotify(
        res.message ||
          `Test ${!testItem.isPublished ? "published to students" : "moved to draft"}.`,
        "success",
      );
      await onRefresh();
    } catch (err) {
      onNotify(err.message || "Could not update publish status.", "error");
    } finally {
      setBusyTestId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteConfirmTest) return;
    setBusyTestId(deleteConfirmTest.id);
    try {
      const res = await adminApi.deleteOnlineTest(authToken, deleteConfirmTest.id);
      setDeleteConfirmTest(null);
      onNotify(res.message || "Topic test deleted.", "info");
      await onRefresh();
    } catch (err) {
      onNotify(err.message || "Could not delete topic test.", "error");
    } finally {
      setBusyTestId(null);
    }
  }

  const currentSubjectPresets = chapterOptionsBySubject[draft.subject] || [];

  return (
    <div className="card border rounded-4 shadow-sm p-3.5 sm:p-4 flex flex-col gap-4">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-base sm:text-lg font-extrabold mb-0.5 text-[var(--text-primary)]">
            Online Topic &amp; Chapter MCQ Tests (With Answer Key)
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mb-0">
            Create topic-wise MCQ question papers with correct answers. Student answers are checked automatically on the server with live camera proctoring, emailed upon completion, and stored under their Test Results page.
          </p>
        </div>

        <button
          type="button"
          className="btn contact-submit-green btn-sm rounded-3 text-xs font-bold whitespace-nowrap w-full sm:w-auto shrink-0"
          onClick={openNewTestModal}
        >
          + Create Topic MCQ Test
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {["All", ...SUBJECT_OPTIONS].map((subj) => (
          <button
            key={subj}
            type="button"
            className={`btn btn-sm rounded-pill px-3 py-1 text-[11px] font-bold ${
              subjectFilter === subj ? "btn-primary" : "btn-outline-secondary"
            }`}
            onClick={() => setSubjectFilter(subj)}
          >
            {subj}
          </button>
        ))}
      </div>

      {visibleTests.length === 0 ? (
        <div className="p-6 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-center flex flex-col items-center gap-2">
          <p className="text-sm font-bold text-[var(--text-primary)] mb-0">
            No topic MCQ tests created yet
            {subjectFilter !== "All" ? ` for ${subjectFilter}` : ""}.
          </p>
          <p className="text-xs text-[var(--text-secondary)] mb-1 max-w-md">
            Click <strong>+ Create Topic MCQ Test</strong> to add your first chapter question paper with answer key (supports adding questions one-by-one or pasting a question list).
          </p>
          <button
            type="button"
            className="btn btn-primary btn-sm rounded-3 font-bold px-3.5"
            onClick={openNewTestModal}
          >
            Add First Topic Test Paper
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {visibleTests.map((t) => {
            const theme = getSubjectThemeStyle(t.subject);
            const maxMarks = t.questionCount * t.marksPerCorrect;
            return (
              <article
                key={t.id}
                className="p-3.5 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col justify-between gap-3 min-w-0"
                style={{ borderTop: `3px solid ${theme.accent}` }}
              >
                <div className="flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className="badge rounded-pill px-2.5 py-1 text-[10.5px] font-bold"
                      style={{
                        backgroundColor: theme.soft,
                        color: theme.ink,
                        border: `1px solid ${theme.border}`,
                      }}
                    >
                      {t.subject}
                    </span>
                    <span
                      className={`badge rounded-pill border text-[10.5px] font-bold ${
                        t.isPublished
                          ? "bg-success-subtle text-success-emphasis border-success-subtle"
                          : "bg-secondary-subtle text-secondary-emphasis border-secondary-subtle"
                      }`}
                    >
                      {t.isPublished ? "Published Live" : "Draft Hidden"}
                    </span>
                  </div>

                  <h3 className="text-sm sm:text-base font-extrabold text-[var(--text-primary)] mb-0 break-words">
                    {t.title}
                  </h3>
                  <div className="text-xs font-semibold text-[var(--color-primary)] break-words">
                    Chapter / Topic: {t.chapterName}
                  </div>
                  {t.description && (
                    <p className="text-xs text-[var(--text-secondary)] mb-0 break-words">
                      {t.description}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-[var(--text-secondary)] pt-2 border-t border-[var(--border-subtle)]">
                  <span>{t.questionCount} MCQs ({maxMarks} Marks)</span>
                  <span>&bull; {t.durationMinutes} min</span>
                  <span>
                    &bull; +{t.marksPerCorrect} / -{t.negativeMarks}
                  </span>
                  <span>&bull; {t.attemptCount || 0} student attempts</span>
                  {t.avgScore !== null && t.avgScore !== undefined && (
                    <span>&bull; Avg: {t.avgScore}/{maxMarks}</span>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm rounded-3 text-xs font-bold px-3"
                    disabled={busyTestId === t.id}
                    onClick={() => openEditTestModal(t)}
                  >
                    Edit Paper &amp; Questions
                  </button>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      className={`btn btn-sm rounded-3 text-xs font-semibold ${
                        t.isPublished ? "btn-outline-secondary" : "btn-outline-success"
                      }`}
                      disabled={busyTestId === t.id}
                      onClick={() => handleTogglePublish(t)}
                    >
                      {t.isPublished ? "Unpublish" : "Publish"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-danger btn-sm rounded-3 text-xs font-semibold"
                      disabled={busyTestId === t.id}
                      onClick={() => setDeleteConfirmTest(t)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Topic MCQ Test Modal */}
      {modalOpen && (
        <div
          className="confirm-modal-overlay fixed inset-0 flex items-center justify-center p-2.5 sm:p-4"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) {
              setModalOpen(false);
            }
          }}
        >
          <form
            onSubmit={handleSaveTest}
            className="confirm-modal-card w-full max-w-3xl max-h-[92dvh] overflow-y-auto rounded-4 p-4 sm:p-5 shadow-lg flex flex-col gap-3.5"
            noValidate
          >
            <div className="flex items-start justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
              <div className="min-w-0">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--color-primary)] block mb-0.5">
                  Admin Question Paper Authoring
                </span>
                <h3 className="text-lg font-extrabold text-[var(--text-primary)] mb-0">
                  {draft.id ? "Edit Topic MCQ Test" : "Create New Topic MCQ Test"}
                </h3>
              </div>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm rounded-3 text-xs font-semibold shrink-0"
                disabled={saving}
                onClick={() => setModalOpen(false)}
              >
                Close
              </button>
            </div>

            {formError && (
              <div className="alert alert-danger py-2 px-3 text-xs font-semibold mb-0">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="admin-test-title" className="form-label text-xs font-bold mb-1">
                  Test Title
                </label>
                <input
                  id="admin-test-title"
                  type="text"
                  className="form-control form-control-sm"
                  value={draft.title}
                  onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g., Kinematics Topic Test 1"
                  required
                />
              </div>

              <div>
                <label htmlFor="admin-test-subject" className="form-label text-xs font-bold mb-1">
                  Subject
                </label>
                <select
                  id="admin-test-subject"
                  className="form-select form-select-sm"
                  value={draft.subject}
                  onChange={(e) => handleSubjectChange(e.target.value)}
                >
                  {SUBJECT_OPTIONS.map((subj) => (
                    <option key={subj} value={subj}>
                      {subj}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label htmlFor="admin-test-chapter" className="form-label text-xs font-bold mb-0">
                    Chapter / Topic Name
                  </label>
                  <button
                    type="button"
                    className="btn btn-link p-0 text-[11px] font-bold text-decoration-none"
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        chapterMode: p.chapterMode === "select" ? "custom" : "select",
                      }))
                    }
                  >
                    {draft.chapterMode === "select"
                      ? "Type custom topic instead"
                      : "Pick from NEET units"}
                  </button>
                </div>

                {draft.chapterMode === "select" ? (
                  <select
                    id="admin-test-chapter"
                    className="form-select form-select-sm"
                    value={draft.chapterName}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, chapterName: e.target.value }))
                    }
                  >
                    {currentSubjectPresets.map((unitName) => (
                      <option key={unitName} value={unitName}>
                        {unitName}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="admin-test-chapter"
                    type="text"
                    className="form-control form-control-sm"
                    value={draft.customChapterName}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, customChapterName: e.target.value }))
                    }
                    placeholder="Enter chapter or topic name"
                  />
                )}
              </div>

              <div>
                <label htmlFor="admin-test-desc" className="form-label text-xs font-bold mb-1">
                  Instructions / Description (optional)
                </label>
                <input
                  id="admin-test-desc"
                  type="text"
                  className="form-control form-control-sm"
                  value={draft.description}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, description: e.target.value }))
                  }
                  placeholder="e.g., NCERT line-by-line MCQs with live camera check"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label htmlFor="admin-test-duration" className="form-label text-xs font-bold mb-1">
                  Duration (Min)
                </label>
                <input
                  id="admin-test-duration"
                  type="number"
                  min={1}
                  max={300}
                  className="form-control form-control-sm"
                  value={draft.durationMinutes}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, durationMinutes: e.target.value }))
                  }
                />
              </div>

              <div>
                <label htmlFor="admin-test-pos" className="form-label text-xs font-bold mb-1">
                  Correct (+Marks)
                </label>
                <input
                  id="admin-test-pos"
                  type="number"
                  min={1}
                  max={20}
                  className="form-control form-control-sm"
                  value={draft.marksPerCorrect}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, marksPerCorrect: e.target.value }))
                  }
                />
              </div>

              <div>
                <label htmlFor="admin-test-neg" className="form-label text-xs font-bold mb-1">
                  Negative (-Marks)
                </label>
                <input
                  id="admin-test-neg"
                  type="number"
                  min={0}
                  max={10}
                  className="form-control form-control-sm"
                  value={draft.negativeMarks}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, negativeMarks: e.target.value }))
                  }
                />
              </div>

              <div className="flex items-end pb-1">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-[var(--text-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.isPublished}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, isPublished: e.target.checked }))
                    }
                  />
                  <span>Publish to Students</span>
                </label>
              </div>
            </div>

            {/* Bulk Question Paste Importer */}
            <div className="p-3 rounded-3 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[var(--text-primary)]">
                  Questions ({draft.questions.length}) &bull; Max{" "}
                  {draft.questions.length * (Number(draft.marksPerCorrect) || 4)} Marks
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm rounded-3 text-xs font-bold"
                    onClick={() => setBulkOpen((prev) => !prev)}
                  >
                    {bulkOpen ? "Hide Bulk Paste" : "Paste Questions in Bulk"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm rounded-3 text-xs font-bold"
                    onClick={addQuestionRow}
                  >
                    + Add Question
                  </button>
                </div>
              </div>

              {bulkOpen && (
                <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] text-[var(--text-secondary)] mb-0">
                      Paste all 50+ questions together in <strong>Text</strong> (`1. ... A) ... B) ... C) ... D) ... Answer: B` or separate `Answer Key` at bottom), <strong>CSV</strong>, or <strong>JSON</strong> — or upload a file directly.
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <input
                        ref={bulkFileInputRef}
                        type="file"
                        accept=".txt,.csv,.json"
                        className="d-none"
                        onChange={handleBulkFileUpload}
                      />
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm rounded-3 text-[11px] font-bold"
                        onClick={() => bulkFileInputRef.current?.click()}
                      >
                        Upload .txt / .csv / .json
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm rounded-3 text-[11px] font-semibold"
                        onClick={handleDownloadCsvTemplate}
                      >
                        CSV Template
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-primary btn-sm rounded-3 text-[11px] font-semibold"
                        onClick={handleFillSampleTemplate}
                      >
                        Load Example
                      </button>
                    </div>
                  </div>
                  {bulkError && (
                    <div className="alert alert-danger py-1.5 px-2.5 text-xs mb-0">
                      {bulkError}
                    </div>
                  )}
                  <textarea
                    rows={6}
                    className="form-control form-control-sm text-xs font-monospace"
                    value={bulkText}
                    onChange={(e) => {
                      setBulkText(e.target.value);
                      setBulkError("");
                    }}
                    placeholder={`Paste 50 questions like:\n1. Which quantity has dimensions [M L T^-2]?\nA) Work\nB) Force\nC) Power\nD) Pressure\nAnswer: B\n\n(Or put an Answer Key at the bottom: Answer Key: 1-B, 2-A...)`}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] font-bold">
                      {bulkPreview ? (
                        bulkPreview.questions.length > 0 ? (
                          <span className="text-[var(--color-success)]">
                            Ready to import {bulkPreview.questions.length} valid MCQ(s)
                            {bulkPreview.skipped?.length
                              ? ` · Skipped: ${bulkPreview.skipped.join(", ")}`
                              : ""}
                          </span>
                        ) : (
                          <span className="text-[var(--color-danger)]">
                            {bulkPreview.error}
                          </span>
                        )
                      ) : (
                        <span className="text-[var(--text-muted)]">
                          Live preview count appears here as you paste
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn contact-submit-green btn-sm rounded-3 text-xs font-bold"
                      disabled={!bulkPreview || bulkPreview.questions.length === 0}
                      onClick={() => handleImportBulkQuestions()}
                    >
                      {bulkPreview && bulkPreview.questions.length > 0
                        ? `Import All ${bulkPreview.questions.length} Questions`
                        : "Parse & Import Questions"}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Individual MCQ Question Builders */}
            <div className="flex flex-col gap-3">
              {draft.questions.map((q, qIdx) => (
                <div
                  key={q.id}
                  className="p-3 rounded-4 border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col gap-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="badge rounded-pill bg-primary-subtle text-primary-emphasis text-xs font-bold">
                      Question {qIdx + 1}
                    </span>
                    {draft.questions.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-outline-danger btn-sm rounded-3 text-[11px] font-semibold py-0.5 px-2"
                        onClick={() => removeQuestionRow(qIdx)}
                      >
                        Remove Q{qIdx + 1}
                      </button>
                    )}
                  </div>

                  <div>
                    <textarea
                      rows={2}
                      className="form-control form-control-sm text-xs"
                      value={q.question}
                      onChange={(e) => updateQuestion(qIdx, { question: e.target.value })}
                      placeholder={`Enter MCQ question ${qIdx + 1}...`}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((optVal, optIdx) => {
                      const letter = getOptionLetter(optIdx);
                      const isCorrect = q.correctOption === optIdx;
                      return (
                        <div
                          key={letter}
                          className={`p-2 rounded-3 border flex items-center gap-2 ${
                            isCorrect
                              ? "border-success bg-success-subtle/30"
                              : "border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
                          }`}
                        >
                          <button
                            type="button"
                            className={`btn btn-sm rounded-circle w-7 h-7 p-0 text-xs font-extrabold shrink-0 ${
                              isCorrect ? "btn-success" : "btn-outline-secondary"
                            }`}
                            onClick={() =>
                              updateQuestion(qIdx, { correctOption: optIdx })
                            }
                            title={`Mark Option ${letter} as the correct answer`}
                          >
                            {letter}
                          </button>
                          <input
                            type="text"
                            className="form-control form-control-sm text-xs"
                            value={optVal}
                            onChange={(e) =>
                              updateQuestionOption(qIdx, optIdx, e.target.value)
                            }
                            placeholder={`Option ${letter}`}
                            required
                          />
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <span className="text-[11px] font-bold text-[var(--color-success)] shrink-0">
                      Correct Answer: Option {getOptionLetter(q.correctOption)}
                    </span>
                    <input
                      type="text"
                      className="form-control form-control-sm text-xs"
                      value={q.explanation || ""}
                      onChange={(e) =>
                        updateQuestion(qIdx, { explanation: e.target.value })
                      }
                      placeholder="Optional explanation / solution shown on Test Results review"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                className="btn btn-outline-primary btn-sm rounded-3 font-bold text-xs"
                onClick={addQuestionRow}
              >
                + Add Another Question
              </button>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm rounded-3 font-semibold text-xs"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn contact-submit-green btn-sm rounded-3 font-bold text-xs px-4"
                  disabled={saving}
                >
                  {saving
                    ? "Saving Test..."
                    : draft.id
                      ? "Save Changes"
                      : "Create & Save Topic Test"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Delete Test Confirmation Modal */}
      {deleteConfirmTest && (
        <div
          className="confirm-modal-overlay fixed inset-0 flex items-center justify-center p-4"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busyTestId) {
              setDeleteConfirmTest(null);
            }
          }}
        >
          <div
            className="confirm-modal-card w-full max-w-md rounded-4 p-4 sm:p-5 shadow-lg flex flex-col gap-3"
            role="dialog"
            aria-modal="true"
          >
            <h3 className="text-lg font-extrabold text-[var(--color-danger)] mb-0">
              Delete Topic Test Permanently?
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-0">
              Are you sure you want to delete <strong>{deleteConfirmTest.title}</strong> ({deleteConfirmTest.chapterName})? All saved student attempts linked to this test will also be removed.
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm rounded-3 font-semibold"
                disabled={Boolean(busyTestId)}
                onClick={() => setDeleteConfirmTest(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm rounded-3 font-bold px-3"
                disabled={Boolean(busyTestId)}
                onClick={handleConfirmDelete}
              >
                {busyTestId ? "Deleting..." : "Yes, Delete Test"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
