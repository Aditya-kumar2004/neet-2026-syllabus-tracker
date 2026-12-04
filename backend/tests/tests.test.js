const test = require("node:test");
const assert = require("node:assert/strict");
const {
  validateOnlineTestInput,
  gradeOnlineTest,
  checkSingleAttemptPolicy,
} = require("../src/utils/testValidation");
const {
  isValidJpegDataUrl,
  upsertProctorFrame,
  removeProctorSession,
  getLiveProctorSessions,
  clearAllProctorSessions,
} = require("../src/services/proctorHub");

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

test("proctorHub validates JPEG frames, tracks active test streams, and expires stale sessions", () => {
  clearAllProctorSessions();

  assert.equal(isValidJpegDataUrl("data:image/jpeg;base64,/9j/4AAQSkZJRg=="), true);
  assert.equal(isValidJpegDataUrl("data:image/svg+xml,<svg></svg>"), false);

  const now = 1000000;
  upsertProctorFrame({
    userId: 7,
    studentName: "Dr. Riya Verma",
    studentEmail: "riya@example.com",
    testId: "ot-1",
    testTitle: "Kinematics Test",
    subject: "Physics",
    chapterName: "Unit 2: Kinematics",
    frameDataUrl: "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
    currentQuestionIndex: 2,
    totalQuestions: 20,
    answeredCount: 2,
    remainingSeconds: 1500,
    cameraActive: true,
    nowMs: now,
  });

  const live = getLiveProctorSessions({ nowMs: now + 1000, markWatching: true });
  assert.equal(live.length, 1);
  assert.equal(live[0].studentName, "Dr. Riya Verma");
  assert.equal(live[0].answeredCount, 2);

  const nextStatus = upsertProctorFrame({
    userId: 7,
    studentName: "Dr. Riya Verma",
    studentEmail: "riya@example.com",
    testId: "ot-1",
    frameDataUrl: "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
    nowMs: now + 2000,
  });
  assert.equal(nextStatus.adminWatching, true);

  // Stale sessions beyond 12s TTL are auto-purged
  assert.equal(getLiveProctorSessions({ nowMs: now + 20000 }).length, 0);

  removeProctorSession(7, "ot-1");
  clearAllProctorSessions();
});
