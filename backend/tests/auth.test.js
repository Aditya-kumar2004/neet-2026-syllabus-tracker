const test = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const {
  validateRegistrationInput,
  validateAdminCreateUserInput,
  validateOtpCode,
  validateFeedbackInput,
  validateAdminRoleChange,
  validateAdminDeleteUser,
} = require("../src/utils/validation");
const {
  MAX_OTP_ATTEMPTS,
  createOtpRecord,
  verifyOtpAttempt,
} = require("../src/services/otpService");
const {
  getIstDateInfo,
  runMorningReminderSweep,
  runPreStartReminderSweep,
} = require("../src/jobs/morningReminders");
const {
  BLOCKED_ACCOUNT_MESSAGE,
  requireAdmin,
} = require("../src/middleware/auth");
const {
  isMailerConfigured,
  sendViaWebhook,
  sendViaBrevoApi,
} = require("../src/services/mailer");

function createMockOtpPool() {
  const rows = [];
  let seq = 1;

  return {
    rows,
    async query(sql, params = []) {
      const norm = sql.replace(/\s+/g, " ").trim();

      if (norm.startsWith("UPDATE email_otps SET consumed_at = NOW() WHERE email =")) {
        const [email, purpose] = params;
        for (const r of rows) {
          if (r.email === email && r.purpose === purpose && !r.consumed_at) {
            r.consumed_at = new Date().toISOString();
          }
        }
        return { rows: [] };
      }

      if (norm.startsWith("INSERT INTO email_otps")) {
        const [email, purpose, otp_hash, max_attempts, expires_at] = params;
        rows.push({
          id: seq++,
          email,
          purpose,
          otp_hash,
          attempts: 0,
          max_attempts,
          expires_at,
          consumed_at: null,
          created_at: new Date().toISOString(),
        });
        return { rows: [] };
      }

      if (norm.startsWith("SELECT id, otp_hash, attempts")) {
        const [email, purpose] = params;
        const matched = rows
          .filter((r) => r.email === email && r.purpose === purpose && !r.consumed_at)
          .sort((a, b) => b.id - a.id);
        return { rows: matched.slice(0, 1) };
      }

      if (norm.startsWith("UPDATE email_otps SET attempts =")) {
        const [nextAttempts, exhausted, id] = params;
        const target = rows.find((r) => r.id === id);
        if (target) {
          target.attempts = nextAttempts;
          if (exhausted) {
            target.consumed_at = new Date().toISOString();
          }
        }
        return { rows: [] };
      }

      if (norm.startsWith("UPDATE email_otps SET consumed_at = NOW() WHERE id =")) {
        const [id] = params;
        const target = rows.find((r) => r.id === id);
        if (target) {
          target.consumed_at = new Date().toISOString();
        }
        return { rows: [] };
      }

      throw new Error(`Unhandled mock query: ${norm}`);
    },
  };
}

test("Registration input validation rejects missing fields and weak passwords", () => {
  const bad = validateRegistrationInput({
    firstName: "A",
    lastName: "",
    email: "invalid-email",
    phone: "123",
    location: "",
    password: "abc",
    confirmPassword: "xyz",
  });

  assert.equal(bad.valid, false);
  assert.ok(bad.errors.firstName);
  assert.ok(bad.errors.lastName);
  assert.ok(bad.errors.email);
  assert.ok(bad.errors.phone);
  assert.ok(bad.errors.location);
  assert.ok(bad.errors.password);
  assert.ok(bad.errors.confirmPassword);

  const good = validateRegistrationInput({
    firstName: "Tanisha",
    lastName: "Chandel",
    email: "tanisha@example.com",
    phone: "+91 9876543210",
    location: "Shimla, Himachal Pradesh",
    password: "Study2026",
    confirmPassword: "Study2026",
  });

  assert.equal(good.valid, true);
  assert.equal(good.cleaned.phone, "919876543210");
  assert.equal(good.cleaned.email, "tanisha@example.com");
});

test("OTP code validator requires exactly 6 digits", () => {
  assert.equal(validateOtpCode("12345").valid, false);
  assert.equal(validateOtpCode("12ab56").valid, false);
  assert.equal(validateOtpCode("492817").valid, true);
});

test("OTP verification strictly enforces a maximum of 3 attempts", async () => {
  const mockPool = createMockOtpPool();
  const { otp, maxAttempts } = await createOtpRecord(mockPool, {
    email: "tanisha@example.com",
    purpose: "forgot_password",
  });

  assert.equal(maxAttempts, MAX_OTP_ATTEMPTS);
  assert.equal(maxAttempts, 3);
  const wrongOtp = otp === "000000" ? "111111" : "000000";

  // Attempt 1 wrong -> 2 left
  const try1 = await verifyOtpAttempt(mockPool, {
    email: "tanisha@example.com",
    purpose: "forgot_password",
    otp: wrongOtp,
  });
  assert.equal(try1.ok, false);
  assert.equal(try1.remainingAttempts, 2);

  // Attempt 2 wrong -> 1 left
  const try2 = await verifyOtpAttempt(mockPool, {
    email: "tanisha@example.com",
    purpose: "forgot_password",
    otp: wrongOtp,
  });
  assert.equal(try2.ok, false);
  assert.equal(try2.remainingAttempts, 1);

  // Attempt 3 wrong -> locked / exhausted
  const try3 = await verifyOtpAttempt(mockPool, {
    email: "tanisha@example.com",
    purpose: "forgot_password",
    otp: wrongOtp,
  });
  assert.equal(try3.ok, false);
  assert.equal(try3.status, 429);
  assert.equal(try3.code, "MAX_ATTEMPTS_EXCEEDED");
  assert.equal(try3.remainingAttempts, 0);

  // Subsequent attempt even with the right OTP must fail because max 3 attempts were used
  const try4 = await verifyOtpAttempt(mockPool, {
    email: "tanisha@example.com",
    purpose: "forgot_password",
    otp,
  });
  assert.equal(try4.ok, false);
  assert.equal(try4.code, "OTP_NOT_FOUND");
});

test("Valid OTP succeeds within 3 attempts", async () => {
  const mockPool = createMockOtpPool();
  const { otp } = await createOtpRecord(mockPool, {
    email: "student@example.com",
    purpose: "register",
  });

  const wrongOtp = otp === "000000" ? "111111" : "000000";
  await verifyOtpAttempt(mockPool, {
    email: "student@example.com",
    purpose: "register",
    otp: wrongOtp,
  });

  const okRes = await verifyOtpAttempt(mockPool, {
    email: "student@example.com",
    purpose: "register",
    otp,
  });
  assert.equal(okRes.ok, true);
  assert.equal(okRes.status, 200);
  assert.ok(await bcrypt.compare(otp, mockPool.rows[0].otp_hash));
});

test("Feedback input validation accepts clean input and rejects empty/invalid submissions", () => {
  const bad = validateFeedbackInput({
    name: "A",
    email: "not-an-email",
    message: "hi",
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.name);
  assert.ok(bad.errors.email);
  assert.ok(bad.errors.message);

  const good = validateFeedbackInput({
    name: "Dr. Aditya Kumar",
    email: "  Aditya@Example.com ",
    message: "Very helpful syllabus roadmap and target planner!",
  });
  assert.equal(good.valid, true);
  assert.equal(good.cleaned.email, "aditya@example.com");
});

test("Morning reminder scheduler sends uplifting greeting at 07:00 IST and waits before 07:00 IST", async () => {
  const beforeDawn = new Date("2026-12-03T00:30:00+05:30");
  assert.equal(getIstDateInfo(beforeDawn).hourIst, 0);

  let queryCount = 0;
  const earlyRes = await runMorningReminderSweep(beforeDawn, {
    smtpConfigured: true,
    db: {
      async query() {
        queryCount += 1;
        return { rows: [] };
      },
    },
    sendEmail: async () => {},
  });
  assert.equal(earlyRes.sentUsers, 0);
  assert.equal(queryCount, 0);

  const morningTime = new Date("2026-12-03T07:05:00+05:30");
  const updates = [];
  const sentEmails = [];
  const mockDb = {
    async query(sql, params) {
      if (sql.includes("FROM study_targets")) {
        assert.equal(params[0], "2026-12-03");
        assert.equal(params[1], true);
        return {
          rows: [
            {
              id: "t-1",
              user_id: 7,
              first_name: "Aditya",
              last_name: "Kumar",
              email: "aditya@example.com",
              title: "Complete Mechanics & Genetics",
              target_date: "2026-12-03",
              target_time: "21:00",
              resolved_topics: [{ subject: "Physics", unitNumber: 2, text: "Kinematics" }],
              custom_topics_text: "Solve 30 PYQs",
            },
          ],
        };
      }
      if (sql.includes("UPDATE study_targets")) {
        updates.push(params);
        return { rows: [] };
      }
      throw new Error(`Unexpected SQL: ${sql}`);
    },
  };

  const morningRes = await runMorningReminderSweep(morningTime, {
    smtpConfigured: true,
    db: mockDb,
    sendEmail: async (payload) => {
      sentEmails.push(payload);
    },
  });

  assert.equal(morningRes.sentUsers, 1);
  assert.equal(sentEmails.length, 1);
  assert.equal(sentEmails[0].to, "aditya@example.com");
  assert.match(sentEmails[0].headingText, /Good Morning, Dr\. Aditya Kumar!/);
  assert.equal(updates.length, 1);
  assert.deepEqual(updates[0], ["2026-12-03", ["t-1"]]);
});

test("Pre-start reminder triggers exactly within 5 minutes before target start_time", async () => {
  const sentPreStart = [];
  const markedPreStart = [];

  const mockDb = {
    async query(sql, params) {
      if (sql.includes("FROM study_targets")) {
        return {
          rows: [
            {
              id: "t-pre-1",
              user_id: 9,
              first_name: "Aditya",
              last_name: "Kumar",
              email: "aditya@example.com",
              title: "Evening Physics Session",
              target_date: "2026-12-02",
              start_time: "21:00",
              target_time: "22:30",
              resolved_topics: [{ subject: "Physics", unitNumber: 1, text: "System of units" }],
              custom_topics_text: "Revise formulas",
            },
          ],
        };
      }
      if (sql.includes("SET pre_start_sent_on")) {
        markedPreStart.push(params);
        return { rows: [] };
      }
      throw new Error(`Unexpected SQL: ${sql}`);
    },
  };

  // At 20:50 (10 mins before 21:00) -> should NOT fire yet
  const tooEarly = await runPreStartReminderSweep(new Date("2026-12-02T20:50:00+05:30"), {
    smtpConfigured: true,
    db: mockDb,
    sendPreStartEmail: async (p) => sentPreStart.push(p),
  });
  assert.equal(tooEarly.sentUsers, 0);
  assert.equal(sentPreStart.length, 0);

  // At 20:55 (5 mins before 21:00) -> MUST fire!
  const rightOnTime = await runPreStartReminderSweep(new Date("2026-12-02T20:55:00+05:30"), {
    smtpConfigured: true,
    db: mockDb,
    sendPreStartEmail: async (p) => sentPreStart.push(p),
  });
  assert.equal(rightOnTime.sentUsers, 1);
  assert.equal(sentPreStart.length, 1);
  assert.equal(sentPreStart[0].minutesBefore, 5);
  assert.equal(sentPreStart[0].targets[0].title, "Evening Physics Session");
  assert.deepEqual(markedPreStart[0], ["2026-12-02", ["t-pre-1"]]);
});

test("Admin guard rejects student role with 403 and permits admin role cleanly", () => {
  let nextCalled = false;
  let capturedStatus = 200;
  let capturedJson = null;

  const mockRes = {
    status(code) {
      capturedStatus = code;
      return this;
    },
    json(payload) {
      capturedJson = payload;
      return payload;
    },
  };

  requireAdmin({ user: { id: 1, role: "student" } }, mockRes, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false);
  assert.equal(capturedStatus, 403);
  assert.equal(capturedJson.ok, false);

  let adminAllowed = false;
  requireAdmin({ user: { id: 2, role: "admin" } }, mockRes, () => {
    adminAllowed = true;
  });
  assert.equal(adminAllowed, true);
  assert.match(BLOCKED_ACCOUNT_MESSAGE, /Contact page/i);
});

test("Brevo HTTPS mailer sends OTP payloads via port 443 REST API and reports configuration status", async () => {
  const prevBrevo = process.env.BREVO_API_KEY;
  const prevFrom = process.env.MAIL_FROM_EMAIL;
  const prevUser = process.env.SMTP_USER;
  const prevPass = process.env.SMTP_PASS;

  try {
    process.env.BREVO_API_KEY = "xkeysib-test-token";
    process.env.MAIL_FROM_EMAIL = "sender@example.com";
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;

    assert.equal(isMailerConfigured(), true);

    let capturedUrl = "";
    let capturedOpts = null;
    const result = await sendViaBrevoApi(
      {
        to: "student@example.com",
        subject: "OTP Test",
        html: "<p>123456</p>",
        text: "123456",
        replyTo: "support@example.com",
      },
      async (url, opts) => {
        capturedUrl = url;
        capturedOpts = opts;
        return {
          ok: true,
          status: 201,
          async json() {
            return { messageId: "<brevo-msg-1>" };
          },
        };
      },
    );

    assert.equal(capturedUrl, "https://api.brevo.com/v3/smtp/email");
    assert.equal(capturedOpts.method, "POST");
    assert.equal(capturedOpts.headers["api-key"], "xkeysib-test-token");
    const parsedBody = JSON.parse(capturedOpts.body);
    assert.equal(parsedBody.sender.email, "sender@example.com");
    assert.deepEqual(parsedBody.to, [{ email: "student@example.com" }]);
    assert.equal(parsedBody.replyTo.email, "support@example.com");
    assert.equal(result.transport, "brevo");
    assert.equal(result.messageId, "<brevo-msg-1>");

    await assert.rejects(
      sendViaBrevoApi(
        { to: "student@example.com", subject: "Fail", text: "hi" },
        async () => ({
          ok: false,
          status: 401,
          async json() {
            return { message: "Invalid API key" };
          },
        }),
      ),
      /Brevo email API failed: Invalid API key/,
    );
  } finally {
    if (prevBrevo === undefined) delete process.env.BREVO_API_KEY;
    else process.env.BREVO_API_KEY = prevBrevo;
    if (prevFrom === undefined) delete process.env.MAIL_FROM_EMAIL;
    else process.env.MAIL_FROM_EMAIL = prevFrom;
    if (prevUser === undefined) delete process.env.SMTP_USER;
    else process.env.SMTP_USER = prevUser;
    if (prevPass === undefined) delete process.env.SMTP_PASS;
    else process.env.SMTP_PASS = prevPass;
  }
});

test("HTTPS Gmail relay webhook delivers payloads and catches non-JSON deployment permission errors", async () => {
  const prevUrl = process.env.MAIL_WEBHOOK_URL;
  const prevSecret = process.env.MAIL_WEBHOOK_SECRET;
  const prevBrevo = process.env.BREVO_API_KEY;
  const prevUser = process.env.SMTP_USER;
  const prevPass = process.env.SMTP_PASS;

  try {
    process.env.MAIL_WEBHOOK_URL = "https://script.google.com/macros/s/demo/exec";
    process.env.MAIL_WEBHOOK_SECRET = "relay-secret-123";
    delete process.env.BREVO_API_KEY;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;

    assert.equal(isMailerConfigured(), true);

    let capturedBody = null;
    const res = await sendViaWebhook(
      {
        to: "student@example.com",
        subject: "Verify OTP",
        html: "<b>654321</b>",
        text: "654321",
        replyTo: "help@example.com",
      },
      async (url, opts) => {
        assert.equal(url, "https://script.google.com/macros/s/demo/exec");
        assert.equal(opts.redirect, "follow");
        capturedBody = JSON.parse(opts.body);
        return {
          ok: true,
          status: 200,
          async text() {
            return JSON.stringify({ ok: true, remainingQuota: 98 });
          },
        };
      },
    );

    assert.equal(capturedBody.secret, "relay-secret-123");
    assert.equal(capturedBody.to, "student@example.com");
    assert.equal(capturedBody.replyTo, "help@example.com");
    assert.equal(res.transport, "webhook");
    assert.equal(res.remainingQuota, 98);

    await assert.rejects(
      sendViaWebhook(
        { to: "student@example.com", subject: "OTP", text: "123456" },
        async () => ({
          ok: true,
          status: 200,
          async text() {
            return "<html>Sign in - Google Accounts</html>";
          },
        }),
      ),
      /access is set to "Anyone"/,
    );
  } finally {
    if (prevUrl === undefined) delete process.env.MAIL_WEBHOOK_URL;
    else process.env.MAIL_WEBHOOK_URL = prevUrl;
    if (prevSecret === undefined) delete process.env.MAIL_WEBHOOK_SECRET;
    else process.env.MAIL_WEBHOOK_SECRET = prevSecret;
    if (prevBrevo === undefined) delete process.env.BREVO_API_KEY;
    else process.env.BREVO_API_KEY = prevBrevo;
    if (prevUser === undefined) delete process.env.SMTP_USER;
    else process.env.SMTP_USER = prevUser;
    if (prevPass === undefined) delete process.env.SMTP_PASS;
    else process.env.SMTP_PASS = prevPass;
  }
});

test("Admin role change validator enforces safe user <-> admin transitions", () => {
  const verifiedStudent = {
    id: 2,
    role: "student",
    is_verified: true,
    is_blocked: false,
  };
  const secondAdmin = {
    id: 3,
    role: "admin",
    is_verified: true,
    is_blocked: false,
  };

  // Promote verified active student -> admin
  const promote = validateAdminRoleChange({
    targetUser: verifiedStudent,
    actingAdminId: 1,
    requestedRole: "admin",
    adminCount: 1,
  });
  assert.equal(promote.valid, true);
  assert.equal(promote.nextRole, "admin");

  // Demote another admin -> student ("user" alias supported)
  const demote = validateAdminRoleChange({
    targetUser: secondAdmin,
    actingAdminId: 1,
    requestedRole: "user",
    adminCount: 2,
  });
  assert.equal(demote.valid, true);
  assert.equal(demote.nextRole, "student");

  // Prevent self-demotion
  const selfDemote = validateAdminRoleChange({
    targetUser: { id: 1, role: "admin", is_verified: true, is_blocked: false },
    actingAdminId: 1,
    requestedRole: "student",
    adminCount: 2,
  });
  assert.equal(selfDemote.valid, false);
  assert.equal(selfDemote.status, 400);

  // Prevent removing last remaining admin
  const lastAdmin = validateAdminRoleChange({
    targetUser: secondAdmin,
    actingAdminId: 1,
    requestedRole: "student",
    adminCount: 1,
  });
  assert.equal(lastAdmin.valid, false);
  assert.equal(lastAdmin.status, 400);

  // Prevent promoting blocked or unverified users
  const blockedPromote = validateAdminRoleChange({
    targetUser: { ...verifiedStudent, is_blocked: true },
    actingAdminId: 1,
    requestedRole: "admin",
    adminCount: 1,
  });
  assert.equal(blockedPromote.valid, false);

  const unverifiedPromote = validateAdminRoleChange({
    targetUser: { ...verifiedStudent, is_verified: false },
    actingAdminId: 1,
    requestedRole: "admin",
    adminCount: 1,
  });
  assert.equal(unverifiedPromote.valid, false);
});

test("Admin create-user validator handles student/admin roles and validates registration fields", () => {
  const defaultRoleRes = validateAdminCreateUserInput({
    firstName: "Aarav",
    lastName: "Sharma",
    email: "  Aarav@Example.com ",
    phone: "+91 9876543210",
    location: "Jaipur, Rajasthan",
    password: "Neet2026",
    confirmPassword: "Neet2026",
  });
  assert.equal(defaultRoleRes.valid, true);
  assert.equal(defaultRoleRes.cleaned.role, "student");
  assert.equal(defaultRoleRes.cleaned.email, "aarav@example.com");

  const adminRoleRes = validateAdminCreateUserInput({
    firstName: "Meera",
    lastName: "Nair",
    email: "meera@example.com",
    phone: "9876543210",
    location: "Kochi, Kerala",
    role: "admin",
    password: "Admin2026",
    confirmPassword: "Admin2026",
  });
  assert.equal(adminRoleRes.valid, true);
  assert.equal(adminRoleRes.cleaned.role, "admin");

  const invalidRoleRes = validateAdminCreateUserInput({
    firstName: "Aarav",
    lastName: "Sharma",
    email: "aarav@example.com",
    phone: "9876543210",
    location: "Jaipur, Rajasthan",
    role: "superadmin",
    password: "Neet2026",
    confirmPassword: "Neet2026",
  });
  assert.equal(invalidRoleRes.valid, false);
  assert.ok(invalidRoleRes.errors.role);

  const mismatchPwdRes = validateAdminCreateUserInput({
    firstName: "Aarav",
    lastName: "Sharma",
    email: "aarav@example.com",
    phone: "9876543210",
    location: "Jaipur, Rajasthan",
    role: "user",
    password: "Neet2026",
    confirmPassword: "Different2026",
  });
  assert.equal(mismatchPwdRes.valid, false);
  assert.ok(mismatchPwdRes.errors.confirmPassword);
});

test("Admin delete-user validator protects current session and last remaining admin", () => {
  assert.equal(
    validateAdminDeleteUser({
      targetUser: { id: 12, role: "student" },
      actingAdminId: 1,
      adminCount: 1,
    }).valid,
    true,
  );

  assert.equal(
    validateAdminDeleteUser({
      targetUser: { id: 2, role: "admin" },
      actingAdminId: 1,
      adminCount: 2,
    }).valid,
    true,
  );

  const missingUser = validateAdminDeleteUser({
    targetUser: null,
    actingAdminId: 1,
    adminCount: 1,
  });
  assert.equal(missingUser.valid, false);
  assert.equal(missingUser.status, 404);

  const selfDelete = validateAdminDeleteUser({
    targetUser: { id: 1, role: "admin" },
    actingAdminId: 1,
    adminCount: 2,
  });
  assert.equal(selfDelete.valid, false);
  assert.equal(selfDelete.status, 400);

  const lastAdminDelete = validateAdminDeleteUser({
    targetUser: { id: 2, role: "admin" },
    actingAdminId: 1,
    adminCount: 1,
  });
  assert.equal(lastAdminDelete.valid, false);
  assert.equal(lastAdminDelete.status, 400);
});
