const LIVE_SESSION_TTL_MS = 12000;
const ADMIN_WATCH_WINDOW_MS = 10000;
const MAX_FRAME_DATA_URL_LENGTH = 180000;

const activeSessions = new Map();
let lastAdminWatchAtMs = 0;

function isValidJpegDataUrl(value) {
  if (typeof value !== "string" || !value) {
    return false;
  }
  if (value.length > MAX_FRAME_DATA_URL_LENGTH) {
    return false;
  }
  return /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value);
}

function purgeExpiredSessions(nowMs = Date.now()) {
  for (const [key, session] of activeSessions.entries()) {
    if (nowMs - session.updatedAtMs > LIVE_SESSION_TTL_MS) {
      activeSessions.delete(key);
    }
  }
}

function buildSessionKey(userId, testId) {
  return `${userId}:${testId}`;
}

function upsertProctorFrame({
  userId,
  studentName,
  studentEmail,
  testId,
  testTitle,
  subject,
  chapterName,
  frameDataUrl,
  currentQuestionIndex = 0,
  totalQuestions = 0,
  answeredCount = 0,
  remainingSeconds = 0,
  cameraActive = true,
  nowMs = Date.now(),
}) {
  purgeExpiredSessions(nowMs);
  const key = buildSessionKey(userId, testId);
  const existing = activeSessions.get(key);
  const safeFrame = isValidJpegDataUrl(frameDataUrl)
    ? frameDataUrl
    : existing?.frameDataUrl || "";

  const record = {
    sessionKey: key,
    userId,
    studentName: String(studentName || "Student"),
    studentEmail: String(studentEmail || ""),
    testId: String(testId || ""),
    testTitle: String(testTitle || "Online Test"),
    subject: String(subject || ""),
    chapterName: String(chapterName || ""),
    frameDataUrl: safeFrame,
    currentQuestionIndex: Math.max(0, Number(currentQuestionIndex) || 0),
    totalQuestions: Math.max(0, Number(totalQuestions) || 0),
    answeredCount: Math.max(0, Number(answeredCount) || 0),
    remainingSeconds: Math.max(0, Number(remainingSeconds) || 0),
    cameraActive: Boolean(cameraActive),
    startedAtMs: existing ? existing.startedAtMs : nowMs,
    updatedAtMs: nowMs,
  };

  activeSessions.set(key, record);
  return {
    adminWatching: nowMs - lastAdminWatchAtMs <= ADMIN_WATCH_WINDOW_MS,
  };
}

function removeProctorSession(userId, testId) {
  const key = buildSessionKey(userId, testId);
  return activeSessions.delete(key);
}

function markAdminWatching(nowMs = Date.now()) {
  lastAdminWatchAtMs = nowMs;
}

function getLiveProctorSessions({ nowMs = Date.now(), markWatching = false } = {}) {
  if (markWatching) {
    lastAdminWatchAtMs = nowMs;
  }
  purgeExpiredSessions(nowMs);

  return Array.from(activeSessions.values())
    .sort((a, b) => a.startedAtMs - b.startedAtMs)
    .map((s) => ({
      sessionKey: s.sessionKey,
      userId: s.userId,
      studentName: s.studentName,
      studentEmail: s.studentEmail,
      testId: s.testId,
      testTitle: s.testTitle,
      subject: s.subject,
      chapterName: s.chapterName,
      frameDataUrl: s.frameDataUrl,
      currentQuestionIndex: s.currentQuestionIndex,
      totalQuestions: s.totalQuestions,
      answeredCount: s.answeredCount,
      remainingSeconds: s.remainingSeconds,
      cameraActive: s.cameraActive,
      startedAt: new Date(s.startedAtMs).toISOString(),
      updatedAt: new Date(s.updatedAtMs).toISOString(),
      ageMs: Math.max(0, nowMs - s.updatedAtMs),
    }));
}

function getLiveProctorCount(nowMs = Date.now()) {
  purgeExpiredSessions(nowMs);
  return activeSessions.size;
}

function clearAllProctorSessions() {
  activeSessions.clear();
  lastAdminWatchAtMs = 0;
}

module.exports = {
  LIVE_SESSION_TTL_MS,
  isValidJpegDataUrl,
  upsertProctorFrame,
  removeProctorSession,
  markAdminWatching,
  getLiveProctorSessions,
  getLiveProctorCount,
  clearAllProctorSessions,
};
