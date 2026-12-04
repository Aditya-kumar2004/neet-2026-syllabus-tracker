export const AUTH_TOKEN_STORAGE_KEY = "neet2026_auth_token_v1";

function getApiBase() {
  const envUrl =
    typeof import.meta !== "undefined" && import.meta.env
      ? String(import.meta.env.VITE_API_BASE_URL || "").trim()
      : "";
  return envUrl.replace(/\/+$/, "");
}

export function loadSavedAuthToken() {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function saveAuthToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage restriction
  }
}

async function apiRequest(path, { method = "GET", body, token } = {}) {
  const baseUrl = getApiBase();
  const headers = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(
      "Unable to connect right now. Please verify the service is running or try again in a moment.",
    );
  }

  let data;
  try {
    data = await response.json();
  } catch {
    data = { ok: false, error: `Server returned status ${response.status}.` };
  }

  if (!response.ok || data.ok === false) {
    const err = new Error(data.error || "Request failed.");
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const authApi = {
  register(payload) {
    return apiRequest("/api/auth/register", { method: "POST", body: payload });
  },
  verifyRegisterOtp(payload) {
    return apiRequest("/api/auth/register/verify-otp", {
      method: "POST",
      body: payload,
    });
  },
  resendRegisterOtp(payload) {
    return apiRequest("/api/auth/register/resend-otp", {
      method: "POST",
      body: payload,
    });
  },
  login(payload) {
    return apiRequest("/api/auth/login", { method: "POST", body: payload });
  },
  requestForgotOtp(payload) {
    return apiRequest("/api/auth/forgot-password/request-otp", {
      method: "POST",
      body: payload,
    });
  },
  verifyForgotOtp(payload) {
    return apiRequest("/api/auth/forgot-password/verify-otp", {
      method: "POST",
      body: payload,
    });
  },
  resetPassword(payload) {
    return apiRequest("/api/auth/forgot-password/reset", {
      method: "POST",
      body: payload,
    });
  },
};

export const trackerApi = {
  fetchState(token) {
    return apiRequest("/api/tracker/state", { token });
  },
  saveProgress(token, payload) {
    return apiRequest("/api/tracker/progress", {
      method: "PUT",
      token,
      body: payload,
    });
  },
  createTestRecord(token, record) {
    return apiRequest("/api/tracker/tests", {
      method: "POST",
      token,
      body: record,
    });
  },
  replaceTestRecordsBulk(token, testRecords) {
    return apiRequest("/api/tracker/tests/bulk", {
      method: "PUT",
      token,
      body: { testRecords },
    });
  },
  deleteTestRecord(token, id) {
    return apiRequest(`/api/tracker/tests/${encodeURIComponent(id)}`, {
      method: "DELETE",
      token,
    });
  },
  saveTarget(token, targetPayload) {
    return apiRequest("/api/tracker/targets", {
      method: "POST",
      token,
      body: targetPayload,
    });
  },
  toggleTarget(token, id) {
    return apiRequest(`/api/tracker/targets/${encodeURIComponent(id)}/toggle`, {
      method: "PATCH",
      token,
    });
  },
  deleteTarget(token, id) {
    return apiRequest(`/api/tracker/targets/${encodeURIComponent(id)}`, {
      method: "DELETE",
      token,
    });
  },
  sendTargetReminderEmail(token, payload) {
    return apiRequest("/api/tracker/targets/send-reminder", {
      method: "POST",
      token,
      body: payload,
    });
  },
  checkDueReminders(token) {
    return apiRequest("/api/tracker/targets/check-reminders", {
      method: "POST",
      token,
    });
  },
};

export const contactApi = {
  sendFeedback(payload) {
    return apiRequest("/api/contact/feedback", {
      method: "POST",
      body: payload,
    });
  },
};

export const adminApi = {
  getBootstrapStatus() {
    return apiRequest("/api/admin/bootstrap-status");
  },
  setupFirstAdmin(payload) {
    return apiRequest("/api/admin/setup", {
      method: "POST",
      body: payload,
    });
  },
  login(payload) {
    return apiRequest("/api/admin/login", {
      method: "POST",
      body: payload,
    });
  },
  fetchOverview(token) {
    return apiRequest("/api/admin/overview", { token });
  },
  fetchUsers(token, { search = "", filter = "all" } = {}) {
    const params = new URLSearchParams();
    if (search.trim()) {
      params.set("search", search.trim());
    }
    if (filter && filter !== "all") {
      params.set("filter", filter);
    }
    const qs = params.toString();
    return apiRequest(`/api/admin/users${qs ? `?${qs}` : ""}`, { token });
  },
  fetchUserActivity(token, userId) {
    return apiRequest(`/api/admin/users/${encodeURIComponent(userId)}/activity`, {
      token,
    });
  },
  createUser(token, payload) {
    return apiRequest("/api/admin/users", {
      method: "POST",
      token,
      body: payload,
    });
  },
  toggleBlockUser(token, userId, { blocked, reason = "" }) {
    return apiRequest(`/api/admin/users/${encodeURIComponent(userId)}/block`, {
      method: "PATCH",
      token,
      body: { blocked, reason },
    });
  },
  updateUserRole(token, userId, role) {
    return apiRequest(`/api/admin/users/${encodeURIComponent(userId)}/role`, {
      method: "PATCH",
      token,
      body: { role },
    });
  },
  deleteUser(token, userId) {
    return apiRequest(`/api/admin/users/${encodeURIComponent(userId)}`, {
      method: "DELETE",
      token,
    });
  },
  fetchFeedback(token) {
    return apiRequest("/api/admin/feedback", { token });
  },
  updateFeedbackStatus(token, feedbackId, status) {
    return apiRequest(
      `/api/admin/feedback/${encodeURIComponent(feedbackId)}/status`,
      {
        method: "PATCH",
        token,
        body: { status },
      },
    );
  },
  replyFeedback(token, feedbackId, replyMessage) {
    return apiRequest(
      `/api/admin/feedback/${encodeURIComponent(feedbackId)}/reply`,
      {
        method: "POST",
        token,
        body: { replyMessage },
      },
    );
  },
  fetchReminders(token) {
    return apiRequest("/api/admin/reminders", { token });
  },
  fetchSecurityLogs(token) {
    return apiRequest("/api/admin/security-logs", { token });
  },
  fetchOnlineTests(token) {
    return apiRequest("/api/admin/tests", { token });
  },
  createOnlineTest(token, payload) {
    return apiRequest("/api/admin/tests", {
      method: "POST",
      token,
      body: payload,
    });
  },
  updateOnlineTest(token, testId, payload) {
    return apiRequest(`/api/admin/tests/${encodeURIComponent(testId)}`, {
      method: "PUT",
      token,
      body: payload,
    });
  },
  deleteOnlineTest(token, testId) {
    return apiRequest(`/api/admin/tests/${encodeURIComponent(testId)}`, {
      method: "DELETE",
      token,
    });
  },
  fetchAllTestAttempts(
    token,
    { search = "", subject = "All", testId = "", userId = "" } = {},
  ) {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (subject && subject !== "All") params.set("subject", subject);
    if (testId) params.set("testId", testId);
    if (userId) params.set("userId", String(userId));
    const qs = params.toString();
    return apiRequest(`/api/admin/test-attempts${qs ? `?${qs}` : ""}`, { token });
  },
  fetchStudentAttemptDetail(token, attemptId) {
    return apiRequest(
      `/api/admin/test-attempts/${encodeURIComponent(attemptId)}`,
      { token },
    );
  },
  fetchLiveProctorSessions(token) {
    return apiRequest("/api/admin/proctor/live", { token });
  },
};

export const testsApi = {
  listTests(token) {
    return apiRequest("/api/tests", { token });
  },
  listMyAttempts(token) {
    return apiRequest("/api/tests/my-attempts", { token });
  },
  getAttemptDetail(token, attemptId) {
    return apiRequest(`/api/tests/my-attempts/${encodeURIComponent(attemptId)}`, {
      token,
    });
  },
  startTest(token, testId) {
    return apiRequest(`/api/tests/${encodeURIComponent(testId)}/start`, { token });
  },
  submitTest(token, testId, payload) {
    return apiRequest(`/api/tests/${encodeURIComponent(testId)}/submit`, {
      method: "POST",
      token,
      body: payload,
    });
  },
  sendProctorFrame(token, testId, payload) {
    return apiRequest(`/api/tests/${encodeURIComponent(testId)}/proctor-frame`, {
      method: "POST",
      token,
      body: payload,
    });
  },
  stopProctoring(token, testId) {
    return apiRequest(`/api/tests/${encodeURIComponent(testId)}/proctor-stop`, {
      method: "POST",
      token,
      body: {},
    });
  },
};
