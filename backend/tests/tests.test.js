const test = require("node:test");
const assert = require("node:assert/strict");
const {
  validateOnlineTestInput,
  gradeOnlineTest,
  checkSingleAttemptPolicy,
} = require("../src/utils/testValidation");

test("validateOnlineTestInput validates chapter, subject, and normalizes A/B/C/D options", () => {
  const result = validateOnlineTestInput({
    title: "Kinematics Practice Test 1",
    subject: "physics",
    chapterName: "Kinematics",
    durationMinutes: 20,
    marksPerCorrect: 4,
    negativeMarks: 1,
    isPublished: true,
    questions: [
      {
        question: "SI unit of velocity is?",
        options: ["m/s", "m/s^2", "N", "J"],
        correctOption: "A",
        explanation: "Velocity is displacement per unit time (m/s).",
      },
      {
        question: "Slope of velocity-time graph gives?",
        options: ["Displacement", "Acceleration", "Force", "Momentum"],
        correctOption: 1,
      },
    ],
  });

  assert.equal(result.valid, true);
  assert.equal(result.cleaned.subject, "Physics");
  assert.equal(result.cleaned.questions.length, 2);
  assert.equal(result.cleaned.questions[0].correctOption, 0);
  assert.equal(result.cleaned.questions[1].correctOption, 1);
});

test("validateOnlineTestInput rejects missing options or invalid answer key", () => {
  const bad = validateOnlineTestInput({
    title: "Incomplete Paper",
    subject: "Chemistry",
    chapterName: "Thermodynamics",
    questions: [
      {
        question: "Sample question?",
        options: ["A", "B", "", "D"],
        correctOption: "Z",
      },
    ],
  });

  assert.equal(bad.valid, false);
  assert.ok(bad.errors.questions);
});

test("gradeOnlineTest scores NEET +4 / -1 / 0 accurately and builds review breakdown", () => {
  const graded = gradeOnlineTest({
    test: {
      marks_per_correct: 4,
      negative_marks: 1,
      questions: [
        {
          id: "q1",
          question: "Q1?",
          options: ["A", "B", "C", "D"],
          correctOption: 0,
        },
        {
          id: "q2",
          question: "Q2?",
          options: ["A", "B", "C", "D"],
          correctOption: 2,
        },
        {
          id: "q3",
          question: "Q3?",
          options: ["A", "B", "C", "D"],
          correctOption: 3,
        },
      ],
    },
    answers: {
      q1: 0, // +4
      q2: 1, // -1
    },
    reviewIds: ["q2", "q3"],
    timeTakenSeconds: 185,
    cameraVerified: true,
  });

  assert.equal(graded.totalQuestions, 3);
  assert.equal(graded.correctCount, 1);
  assert.equal(graded.wrongCount, 1);
  assert.equal(graded.unattemptedCount, 1);
  assert.equal(graded.score, 3);
  assert.equal(graded.maxScore, 12);
  assert.equal(graded.cameraVerified, true);
  assert.equal(graded.timeTakenSeconds, 185);
  assert.equal(graded.questionResults[0].status, "correct");
  assert.equal(graded.questionResults[1].status, "wrong");
  assert.equal(graded.questionResults[1].markedForReview, true);
  assert.equal(graded.questionResults[2].status, "unattempted");
});

test("checkSingleAttemptPolicy blocks retakes once an attempt already exists", () => {
  const firstTime = checkSingleAttemptPolicy(null);
  assert.equal(firstTime.allowed, true);

  const retake = checkSingleAttemptPolicy({ id: "att-123" });
  assert.equal(retake.allowed, false);
  assert.equal(retake.status, 409);
  assert.equal(retake.code, "ALREADY_SUBMITTED");
  assert.equal(retake.attemptId, "att-123");
});
