const ALLOWED_TEST_SUBJECTS = ["Physics", "Chemistry", "Biology", "Full Mock"];

function normalizeSubject(raw) {
  const clean = String(raw || "").trim();
  const match = ALLOWED_TEST_SUBJECTS.find(
    (s) => s.toLowerCase() === clean.toLowerCase(),
  );
  return match || "";
}

function normalizeCorrectOption(value) {
  if (typeof value === "number" && Number.isInteger(value)) {
    return value >= 0 && value <= 3 ? value : -1;
  }
  const str = String(value ?? "").trim().toUpperCase();
  if (str === "0" || str === "A") return 0;
  if (str === "1" || str === "B") return 1;
  if (str === "2" || str === "C") return 2;
  if (str === "3" || str === "D") return 3;
  return -1;
}

/**
 * Validates and normalizes an Admin MCQ test paper payload before DB storage.
 */
function validateOnlineTestInput(body = {}) {
  const errors = {};
  const title = String(body.title || "").trim();
  const subject = normalizeSubject(body.subject);
  const chapterName = String(body.chapterName || "").trim();
  const description = String(body.description || "").trim().slice(0, 600);

  if (title.length < 3 || title.length > 180) {
    errors.title = "Test title must be between 3 and 180 characters.";
  }
  if (!subject) {
    errors.subject = "Subject must be Physics, Chemistry, Biology, or Full Mock.";
  }
  if (chapterName.length < 2 || chapterName.length > 180) {
    errors.chapterName = "Chapter / topic name must be between 2 and 180 characters.";
  }

  const durationMinutes = Number(body.durationMinutes ?? 30);
  if (
    !Number.isInteger(durationMinutes) ||
    durationMinutes < 1 ||
    durationMinutes > 300
  ) {
    errors.durationMinutes = "Duration must be between 1 and 300 minutes.";
  }

  const marksPerCorrect = Number(body.marksPerCorrect ?? 4);
  if (
    !Number.isInteger(marksPerCorrect) ||
    marksPerCorrect < 1 ||
    marksPerCorrect > 20
  ) {
    errors.marksPerCorrect = "Marks per correct answer must be between 1 and 20.";
  }

  const negativeMarks = Number(body.negativeMarks ?? 1);
  if (!Number.isInteger(negativeMarks) || negativeMarks < 0 || negativeMarks > 10) {
    errors.negativeMarks = "Negative marks must be between 0 and 10.";
  }

  const rawQuestions = Array.isArray(body.questions) ? body.questions : [];
  if (rawQuestions.length === 0) {
    errors.questions = "Add at least 1 multiple-choice question with 4 options and an answer.";
  } else if (rawQuestions.length > 200) {
    errors.questions = "A single topic test cannot exceed 200 questions.";
  }

  const normalizedQuestions = [];
  const usedIds = new Set();

  for (let i = 0; i < rawQuestions.length; i += 1) {
    const item = rawQuestions[i] || {};
    const qText = String(item.question || "").trim();
    const rawOptions = Array.isArray(item.options) ? item.options : [];
    const options = rawOptions.slice(0, 4).map((opt) => String(opt || "").trim());
    const correctOption = normalizeCorrectOption(item.correctOption);
    const explanation = String(item.explanation || "").trim().slice(0, 1000);

    if (qText.length < 2) {
      errors.questions = `Question ${i + 1} must have question text.`;
      break;
    }
    if (options.length !== 4 || options.some((opt) => opt.length === 0)) {
      errors.questions = `Question ${i + 1} must provide all 4 non-empty options (A, B, C, D).`;
      break;
    }
    if (correctOption < 0 || correctOption > 3) {
      errors.questions = `Question ${i + 1} must have a valid correct option (A, B, C, or D).`;
      break;
    }

    let qId = String(item.id || "").trim() || `q-${i + 1}`;
    if (usedIds.has(qId)) {
      qId = `q-${i + 1}-${Math.random().toString(36).slice(2, 5)}`;
    }
    usedIds.add(qId);

    normalizedQuestions.push({
      id: qId,
      question: qText,
      options,
      correctOption,
      explanation,
    });
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    cleaned: {
      title,
      subject: subject || "Physics",
      chapterName,
      description,
      durationMinutes: Number.isInteger(durationMinutes) ? durationMinutes : 30,
      marksPerCorrect: Number.isInteger(marksPerCorrect) ? marksPerCorrect : 4,
      negativeMarks: Number.isInteger(negativeMarks) ? negativeMarks : 1,
      isPublished: body.isPublished !== false,
      questions: normalizedQuestions,
    },
  };
}

/**
 * Computes deterministic server-side score against the stored answer key.
 */
function gradeOnlineTest({
  test,
  answers = {},
  reviewIds = [],
  timeTakenSeconds = 0,
  cameraVerified = false,
}) {
  const questions = Array.isArray(test?.questions) ? test.questions : [];
  const marksPerCorrect = Number(test?.marks_per_correct ?? test?.marksPerCorrect ?? 4);
  const negativeMarks = Number(test?.negative_marks ?? test?.negativeMarks ?? 1);
  const safeAnswers = answers && typeof answers === "object" ? answers : {};
  const cleanAnswers = {};

  let correctCount = 0;
  let wrongCount = 0;
  let unattemptedCount = 0;

  const reviewSet = new Set(
    Array.isArray(reviewIds) ? reviewIds.map((id) => String(id)) : [],
  );

  const questionResults = questions.map((q) => {
    const qId = String(q.id);
    const rawSelected = Object.prototype.hasOwnProperty.call(safeAnswers, qId)
      ? safeAnswers[qId]
      : null;
    const selectedOption =
      rawSelected === null || rawSelected === undefined || rawSelected === ""
        ? null
        : normalizeCorrectOption(rawSelected);

    const validSelected =
      selectedOption !== null && selectedOption >= 0 && selectedOption <= 3
        ? selectedOption
        : null;

    if (validSelected !== null) {
      cleanAnswers[qId] = validSelected;
    }

    const correctOption = normalizeCorrectOption(q.correctOption);
    let status = "unattempted";
    if (validSelected === null) {
      unattemptedCount += 1;
    } else if (validSelected === correctOption) {
      status = "correct";
      correctCount += 1;
    } else {
      status = "wrong";
      wrongCount += 1;
    }

    return {
      id: qId,
      question: q.question,
      options: q.options,
      selectedOption: validSelected,
      correctOption,
      explanation: q.explanation || "",
      status,
      markedForReview: reviewSet.has(qId),
    };
  });

  const totalQuestions = questions.length;
  const maxScore = totalQuestions * marksPerCorrect;
  const score = correctCount * marksPerCorrect - wrongCount * negativeMarks;
  const parsedTime = Math.max(0, Math.round(Number(timeTakenSeconds) || 0));

  return {
    totalQuestions,
    correctCount,
    wrongCount,
    unattemptedCount,
    attemptedCount: correctCount + wrongCount,
    score,
    maxScore,
    marksPerCorrect,
    negativeMarks,
    timeTakenSeconds: parsedTime,
    cameraVerified: Boolean(cameraVerified),
    cleanAnswers,
    cleanReviewIds: Array.from(reviewSet).filter((id) =>
      questions.some((q) => String(q.id) === id),
    ),
    questionResults,
  };
}

function checkSingleAttemptPolicy(existingAttempt) {
  if (existingAttempt && existingAttempt.id) {
    return {
      allowed: false,
      status: 409,
      code: "ALREADY_SUBMITTED",
      attemptId: existingAttempt.id,
      error:
        "You have already completed this test. Retakes are disabled and submitted answers cannot be edited.",
    };
  }
  return { allowed: true };
}

module.exports = {
  ALLOWED_TEST_SUBJECTS,
  normalizeSubject,
  normalizeCorrectOption,
  validateOnlineTestInput,
  gradeOnlineTest,
  checkSingleAttemptPolicy,
};
