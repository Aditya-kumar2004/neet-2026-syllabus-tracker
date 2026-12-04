const nodemailer = require("nodemailer");

let cachedTransporter = null;
let cachedSignature = "";

function getPublicSiteUrl() {
  const configured = String(process.env.PUBLIC_SITE_URL || "").trim().replace(/\/+$/, "");
  if (configured && configured.startsWith("https://")) {
    return configured;
  }
  return "https://neetsyllabus.vercel.app";
}

function getFromEmail() {
  return String(process.env.MAIL_FROM_EMAIL || process.env.SMTP_USER || "").trim();
}

function getFromName() {
  return String(
    process.env.SMTP_FROM_NAME || "NEET (UG) 2026 Study Tracker",
  ).trim();
}

function getWebhookUrl() {
  return String(process.env.MAIL_WEBHOOK_URL || "").trim();
}

function isWebhookConfigured() {
  const url = getWebhookUrl();
  return url.startsWith("https://") || url.startsWith("http://");
}

function isBrevoConfigured() {
  return Boolean(String(process.env.BREVO_API_KEY || "").trim() && getFromEmail());
}

function isSmtpConfigured() {
  return Boolean(
    String(process.env.SMTP_USER || "").trim() &&
      String(process.env.SMTP_PASS || "").trim(),
  );
}

function isMailerConfigured() {
  return isWebhookConfigured() || isBrevoConfigured() || isSmtpConfigured();
}

function getTransporter() {
  const user = String(process.env.SMTP_USER || "").trim();
  const pass = String(process.env.SMTP_PASS || "").trim();
  if (!user || !pass) {
    const err = new Error(
      "Email delivery credentials (BREVO_API_KEY or SMTP_USER/SMTP_PASS) are not configured.",
    );
    err.code = "SMTP_NOT_CONFIGURED";
    throw err;
  }

  const host = String(process.env.SMTP_HOST || "smtp.gmail.com").trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const signature = `${host}:${port}:${user}`;

  if (cachedTransporter && cachedSignature === signature) {
    return cachedTransporter;
  }

  if (cachedTransporter && typeof cachedTransporter.close === "function") {
    cachedTransporter.close();
  }

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    pool: true,
    maxConnections: 3,
    maxMessages: 50,
    family: 4,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
    auth: {
      user,
      pass,
    },
  });
  cachedSignature = signature;

  return cachedTransporter;
}

async function warmMailerPool() {
  if (isWebhookConfigured()) {
    console.log("HTTPS Mail Relay webhook ready (port 443).");
    return true;
  }

  if (isBrevoConfigured()) {
    console.log(
      `Brevo HTTPS email API ready (port 443, sender=${getFromEmail()}).`,
    );
    return true;
  }

  try {
    const transporter = getTransporter();
    await transporter.verify();
    console.log("Nodemailer SMTP connection pool warmed cleanly.");
    return true;
  } catch (err) {
    console.warn("Nodemailer warmup notice:", err.message);
    return false;
  }
}

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDoctorGreeting(name) {
  const clean = String(name || "")
    .trim()
    .replace(/^dr\.?\s+/i, "")
    .trim();
  return clean ? `Dr. ${clean}` : "Future Doctor";
}

function buildBrandedEmailShell({
  title,
  greetingName,
  badgeText,
  innerHtml,
  showAspirantLine = true,
  badgeColor = "#1e40af",
}) {
  const siteUrl = getPublicSiteUrl();
  const logoUrl = `${siteUrl}/assets/nta-logo.png`;
  const doctorName = formatDoctorGreeting(greetingName);
  const aspirantLine = showAspirantLine
    ? `<p style="margin:0;font-size:13.5px;color:#334155;">Aspirant: <strong>${escapeHtml(doctorName)}</strong></p>`
    : "";

  return `
  <div style="margin:0;padding:24px 12px;background-color:#f1f5f9;font-family:Segoe UI,Arial,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
      <tr>
        <td style="height:5px;background:linear-gradient(90deg,#1f5fbf 0%,#1e8e5a 52%,#c2410c 100%);"></td>
      </tr>
      <tr>
        <td style="padding:24px 24px 16px 24px;text-align:center;background:#f8fafc;border-bottom:1px solid #e2e8f0;">
          <img src="${escapeHtml(logoUrl)}" alt="National Testing Agency" width="76" style="display:inline-block;border-radius:10px;background:#ffffff;padding:4px;border:1px solid #e2e8f0;" />
          <div style="margin-top:10px;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${escapeHtml(badgeColor)};">${escapeHtml(badgeText)}</div>
          <h1 style="margin:6px 0 4px 0;font-size:21px;line-height:1.3;color:#0f172a;">${escapeHtml(title)}</h1>
          ${aspirantLine}
        </td>
      </tr>
      <tr>
        <td style="padding:22px 24px;">
          ${innerHtml}
        </td>
      </tr>
      <tr>
        <td style="padding:14px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;font-size:12px;color:#475569;">
          NEET (UG) 2026 Syllabus Roadmap and Progress Tracker &bull; Made by artifexweb.in
        </td>
      </tr>
    </table>
  </div>`;
}

async function sendViaWebhook({ to, subject, html, text, replyTo }, fetchImpl = fetch) {
  const webhookUrl = getWebhookUrl();
  if (!webhookUrl) {
    const err = new Error("MAIL_WEBHOOK_URL is not configured.");
    err.code = "SMTP_NOT_CONFIGURED";
    throw err;
  }

  const res = await fetchImpl(webhookUrl, {
    method: "POST",
    redirect: "follow",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      secret: String(process.env.MAIL_WEBHOOK_SECRET || "").trim(),
      fromName: getFromName(),
      to: String(to || "").trim(),
      subject: String(subject || ""),
      html: html || "",
      text: text || "",
      replyTo: replyTo ? String(replyTo).trim() : "",
    }),
    signal:
      typeof AbortSignal !== "undefined" && AbortSignal.timeout
        ? AbortSignal.timeout(15000)
        : undefined,
  });

  const rawText = await res.text();
  let data = null;
  try {
    data = JSON.parse(rawText);
  } catch {
    throw new Error(
      `Mail relay webhook returned non-JSON (HTTP ${res.status}). Check Apps Script deployment access is set to "Anyone".`,
    );
  }

  if (!res.ok || data?.ok === false) {
    const detail = data?.error || data?.message || `HTTP ${res.status}`;
    throw new Error(`Mail relay webhook failed: ${detail}`);
  }

  console.info(
    `[Mailer:Webhook] Email accepted for ${to} | remainingQuota=${data?.remainingQuota ?? "n/a"}`,
  );
  return {
    transport: "webhook",
    remainingQuota: data?.remainingQuota ?? null,
  };
}

async function sendViaBrevoApi({ to, subject, html, text, replyTo }, fetchImpl = fetch) {
  const apiKey = String(process.env.BREVO_API_KEY || "").trim();
  const fromEmail = getFromEmail();
  if (!apiKey || !fromEmail) {
    const err = new Error(
      "Brevo HTTPS API requires BREVO_API_KEY and a verified sender email (MAIL_FROM_EMAIL or SMTP_USER).",
    );
    err.code = "SMTP_NOT_CONFIGURED";
    throw err;
  }

  const payload = {
    sender: {
      name: getFromName(),
      email: fromEmail,
    },
    to: [{ email: String(to || "").trim() }],
    subject: String(subject || ""),
    htmlContent: html || undefined,
    textContent: text || undefined,
  };
  if (replyTo) {
    payload.replyTo = { email: String(replyTo).trim() };
  }

  const res = await fetchImpl("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "api-key": apiKey,
    },
    body: JSON.stringify(payload),
    signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data?.message || data?.code || `HTTP ${res.status}`;
    throw new Error(`Brevo email API failed: ${detail}`);
  }

  console.info(
    `[Mailer:Brevo] Email accepted for ${to} | messageId=${data?.messageId || "n/a"}`,
  );
  return {
    transport: "brevo",
    messageId: data?.messageId || null,
  };
}

async function sendMail({ to, subject, html, text, replyTo }) {
  if (isWebhookConfigured()) {
    return sendViaWebhook({ to, subject, html, text, replyTo });
  }

  if (isBrevoConfigured()) {
    return sendViaBrevoApi({ to, subject, html, text, replyTo });
  }

  const transporter = getTransporter();
  const fromName = getFromName();
  const fromEmail = String(process.env.SMTP_USER || "").trim();

  const mailOptions = {
    from: `"${fromName}" <${fromEmail}>`,
    to,
    subject,
    text,
    html,
  };
  if (replyTo) {
    mailOptions.replyTo = replyTo;
  }

  const info = await transporter.sendMail(mailOptions);
  const rejected = Array.isArray(info?.rejected) ? info.rejected : [];
  if (rejected.length > 0) {
    throw new Error(`Email delivery was rejected for ${rejected.join(", ")}`);
  }

  const accepted = Array.isArray(info?.accepted) ? info.accepted : [];
  if (accepted.length === 0) {
    throw new Error("Mail server did not confirm acceptance for the recipient address.");
  }

  console.info(
    `[Mailer] Email accepted for ${to} | messageId=${info?.messageId || "n/a"}`,
  );
  return info;
}

async function sendRegistrationOtpEmail({ to, fullName, otp, expiresMinutes }) {
  const innerHtml = `
    <p style="margin:0 0 14px 0;font-size:14.5px;line-height:1.6;color:#1e293b;">
      Hello <strong>${escapeHtml(fullName)}</strong>,<br/>
      Welcome to the <strong>NEET (UG) 2026 Syllabus Roadmap and Progress Tracker</strong>! Use the one-time verification code below to verify your email address and activate your study account:
    </p>
    <div style="margin:20px 0;padding:18px;text-align:center;background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;">
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#1e40af;margin-bottom:6px;">One-Time Password (OTP)</div>
      <div style="font-size:32px;font-weight:800;letter-spacing:0.25em;color:#0f172a;">${escapeHtml(otp)}</div>
    </div>
    <div style="padding:12px 14px;border-radius:10px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-size:13px;line-height:1.55;">
      <strong>Important Notice:</strong> This verification code expires in <strong>${expiresMinutes} minutes</strong> and allows a maximum of <strong>3 verification attempts</strong>.
    </div>
  `;

  const html = buildBrandedEmailShell({
    title: "Verify Your Study Account",
    greetingName: fullName,
    badgeText: "Account Registration Verification",
    innerHtml,
  });

  const text = `Hello ${fullName},\n\nWelcome to NEET (UG) 2026 Syllabus Roadmap and Progress Tracker.\nYour verification OTP code is: ${otp}\n\nThis code expires in ${expiresMinutes} minutes and allows up to 3 verification attempts.`;

  return sendMail({
    to,
    subject: `Verify your NEET (UG) 2026 Tracker account — OTP: ${otp}`,
    html,
    text,
  });
}

async function sendForgotPasswordOtpEmail({ to, fullName, otp, expiresMinutes }) {
  const innerHtml = `
    <p style="margin:0 0 14px 0;font-size:14.5px;line-height:1.6;color:#1e293b;">
      Dear <strong>${escapeHtml(fullName)}</strong>,<br/>
      We received a request to reset the password for your <strong>NEET (UG) 2026 Syllabus Tracker</strong> account. Enter the 6-digit OTP code below to verify your identity:
    </p>
    <div style="margin:20px 0;padding:18px;text-align:center;background:#fff7ed;border:1px solid #fed7aa;border-radius:12px;">
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#c2410c;margin-bottom:6px;">Password Reset Verification Code</div>
      <div style="font-size:32px;font-weight:800;letter-spacing:0.25em;color:#0f172a;">${escapeHtml(otp)}</div>
    </div>
    <div style="padding:12px 14px;border-radius:10px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font-size:13px;line-height:1.55;">
      <strong>Security Limit:</strong> This OTP expires in <strong>${expiresMinutes} minutes</strong> and permits a <strong>maximum of 3 attempts</strong>. If you did not request a password reset, you can safely ignore this email.
    </div>
  `;

  const html = buildBrandedEmailShell({
    title: "Password Reset Verification",
    greetingName: fullName,
    badgeText: "Account Password Recovery",
    badgeColor: "#15803d",
    innerHtml,
  });

  const text = `Dear ${fullName},\n\nYour password reset verification OTP is: ${otp}\n\nIt expires in ${expiresMinutes} minutes and permits a maximum of 3 verification attempts.`;

  return sendMail({
    to,
    subject: `Password Reset OTP — NEET (UG) 2026 Study Tracker`,
    html,
    text,
  });
}

function formatTime12h(timeStr) {
  const parts = String(timeStr || "21:00").split(":");
  const h = Number(parts[0]);
  const m = Number(parts[1] || 0);
  if (!Number.isFinite(h)) {
    return timeStr || "09:00 PM";
  }
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${suffix}`;
}

function formatDurationText(startTime, endTime) {
  const sp = String(startTime || "").split(":");
  const ep = String(endTime || "").split(":");
  if (sp.length !== 2 || ep.length !== 2) {
    return "";
  }
  const sMin = Number(sp[0]) * 60 + Number(sp[1]);
  const eMin = Number(ep[0]) * 60 + Number(ep[1]);
  if (!Number.isFinite(sMin) || !Number.isFinite(eMin) || eMin <= sMin) {
    return "";
  }
  const diff = eMin - sMin;
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  if (h > 0 && m > 0) {
    return `${h} ${h === 1 ? "hr" : "hrs"} ${m} ${m === 1 ? "min" : "mins"}`;
  }
  if (h > 0) {
    return `${h} ${h === 1 ? "hour" : "hours"}`;
  }
  return `${m} ${m === 1 ? "min" : "mins"}`;
}

function formatTargetWindowLabel(target) {
  const endLabel = formatTime12h(target.targetTime || "21:00");
  if (target.startTime && /^\d{2}:\d{2}$/.test(target.startTime)) {
    const startLabel = formatTime12h(target.startTime);
    const dur = formatDurationText(target.startTime, target.targetTime || "21:00");
    return dur
      ? `${startLabel} – ${endLabel} (${dur})`
      : `${startLabel} – ${endLabel}`;
  }
  return `Goal: ${endLabel}`;
}

function renderTargetSummaryBullets(targets) {
  return targets
    .map((target) => {
      const topicNames = Array.isArray(target.resolvedTopics)
        ? target.resolvedTopics.map((tp) => tp.text).filter(Boolean)
        : [];
      const topicsNote =
        topicNames.length > 0
          ? ` (${topicNames.slice(0, 3).join(", ")}${topicNames.length > 3 ? ` +${topicNames.length - 3} more` : ""})`
          : "";
      return `<li><strong>${escapeHtml(target.title || "Daily Study Target")}</strong>${escapeHtml(topicsNote)} &mdash; ${escapeHtml(formatTargetWindowLabel(target))}</li>`;
    })
    .join("");
}

function renderTargetCardsHtml(targets, labelPrefix = "Today's Target") {
  return targets
    .map((target, idx) => {
      const topics = Array.isArray(target.resolvedTopics)
        ? target.resolvedTopics
        : [];
      let topicsHtml = "";
      if (topics.length > 0) {
        topicsHtml =
          '<ul style="margin:8px 0 0 0;padding-left:18px;color:#1e293b;font-size:13.5px;line-height:1.65;">' +
          topics
            .map(
              (tp) =>
                `<li style="margin-bottom:4px;"><strong>${escapeHtml(tp.subject || "Topic")} (Unit ${escapeHtml(String(tp.unitNumber || ""))}):</strong> ${escapeHtml(tp.text || "")}</li>`,
            )
            .join("") +
          "</ul>";
      }

      const notesText = String(target.customTopicsText || "").trim();
      const customHtml = notesText
        ? `<div style="margin-top:10px;padding:10px 12px;background:#f8fafc;border-left:3px solid #15803d;border-radius:6px;color:#334155;font-size:13px;line-height:1.55;"><strong style="color:#15803d;">Your Study Notes:</strong><br/>${escapeHtml(notesText).replace(/\n/g, "<br/>")}</div>`
        : "";

      return `
        <div style="margin-bottom:16px;padding:16px;border:1px solid #cbd5e1;border-left:4px solid #15803d;border-radius:10px;background:#ffffff;">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#15803d;margin-bottom:4px;">
            ${escapeHtml(labelPrefix)} ${idx + 1} &bull; ${escapeHtml(formatTargetWindowLabel(target))} (${escapeHtml(target.targetDate || "")})
          </div>
          <div style="font-size:16px;font-weight:700;color:#0f172a;margin-bottom:6px;">
            ${escapeHtml(target.title || "Daily Study Target")}
          </div>
          ${topicsHtml}
          ${customHtml}
        </div>
      `;
    })
    .join("");
}

function appendTargetPlainLines(plainLines, targets) {
  targets.forEach((t, i) => {
    plainLines.push(
      `${i + 1}. ${t.title} — ${t.targetDate} (${formatTargetWindowLabel(t)})`,
    );
    if (Array.isArray(t.resolvedTopics)) {
      t.resolvedTopics.forEach((tp) => {
        plainLines.push(`   - ${tp.subject} (Unit ${tp.unitNumber || ""}): ${tp.text}`);
      });
    }
    if (t.customTopicsText) {
      plainLines.push(`   Notes: ${t.customTopicsText}`);
    }
    plainLines.push("");
  });
}

async function sendStudyTargetReminderEmail({
  to,
  fullName,
  targets,
  headingText,
  dateLabel = "",
  subjectLine,
}) {
  const siteUrl = getPublicSiteUrl();
  const targetPageUrl = `${siteUrl}/#targets`;
  const cleanName = String(fullName || "").trim() || "Future Doctor";
  const targetsHtml = renderTargetCardsHtml(targets, "Today's Target");

  const dateLine = dateLabel
    ? `Welcome to a fresh study day (<strong>${escapeHtml(dateLabel)}</strong>).`
    : "Welcome to a fresh, focused study day.";

  const todayTargetSummaryItems = renderTargetSummaryBullets(targets);

  const innerHtml = `
    <p style="margin:0 0 12px 0;font-size:15px;line-height:1.65;color:#1e293b;">
      Good morning, <strong>${escapeHtml(cleanName)}</strong>!<br/>
      ${dateLine} Here is what you have scheduled for <strong>today&rsquo;s study ${targets.length === 1 ? "target" : "targets"}</strong>:
    </p>
    <div style="margin:0 0 16px 0;padding:12px 16px;border-radius:10px;background:#f8fafc;border:1px solid #cbd5e1;color:#0f172a;font-size:13.5px;line-height:1.6;">
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#15803d;margin-bottom:6px;">
        Today&rsquo;s Planned Targets (${targets.length})
      </div>
      <ul style="margin:0;padding-left:18px;">
        ${todayTargetSummaryItems}
      </ul>
    </div>
    <div style="margin:0 0 18px 0;padding:13px 16px;border-radius:10px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-size:13.5px;line-height:1.6;">
      <strong>Today&rsquo;s Positive Note:</strong> Take a calm breath, enjoy learning each concept step by step, and feel proud with every target you honestly finish. You&rsquo;ve got this!
    </div>
    ${targetsHtml}
    <div style="margin-top:16px;padding:13px 16px;border-radius:10px;background:#f8fafc;border:1px solid #cbd5e1;color:#334155;font-size:13.5px;line-height:1.6;">
      <strong>Celebrate Genuine Wins:</strong> Once you genuinely finish today&rsquo;s study session, open your Study Target Planner and mark your target completed!
    </div>
    <div style="text-align:center;margin-top:22px;">
      <a href="${escapeHtml(targetPageUrl)}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#15803d;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;">Open Today&rsquo;s Study Targets</a>
    </div>
  `;

  const html = buildBrandedEmailShell({
    title: headingText || `Good Morning, ${cleanName}!`,
    greetingName: cleanName,
    badgeText: "Good Morning Study Greeting",
    badgeColor: "#15803d",
    innerHtml,
  });

  const plainLines = [
    headingText || `Good Morning, ${cleanName}!`,
    "",
    `Good morning, ${cleanName}!`,
    `Today you have ${targets.length} study ${targets.length === 1 ? "target" : "targets"} planned:`,
    "",
  ];
  appendTargetPlainLines(plainLines, targets);
  plainLines.push("Stay calm, focused, and enjoy your study session today!");
  plainLines.push(`Open your Study Targets: ${targetPageUrl}`);

  return sendMail({
    to,
    subject: subjectLine,
    html,
    text: plainLines.join("\n"),
  });
}

async function sendPreStartTargetReminderEmail({
  to,
  fullName,
  targets,
  minutesBefore = 5,
}) {
  const siteUrl = getPublicSiteUrl();
  const targetPageUrl = `${siteUrl}/#targets`;
  const cleanName = String(fullName || "").trim() || "Future Doctor";
  const targetsHtml = renderTargetCardsHtml(targets, "Starting Soon");
  const summaryBullets = renderTargetSummaryBullets(targets);
  const firstWindow = targets[0] ? formatTargetWindowLabel(targets[0]) : "";
  const timePhrase =
    minutesBefore <= 1 ? "in 1 minute" : `in ${minutesBefore} minutes`;

  const innerHtml = `
    <p style="margin:0 0 12px 0;font-size:15px;line-height:1.65;color:#1e293b;">
      Hi <strong>${escapeHtml(cleanName)}</strong>,<br/>
      Heads up &mdash; your scheduled study target begins <strong>${escapeHtml(timePhrase)}</strong> (${escapeHtml(firstWindow)})! Here is your upcoming task and target checklist:
    </p>
    <div style="margin:0 0 16px 0;padding:12px 16px;border-radius:10px;background:#fffbeb;border:1px solid #fde68a;color:#92400e;font-size:13.5px;line-height:1.6;">
      <strong>5-Minute Pre-Start Reminder:</strong> Clear your desk, open NCERT &amp; your notebook, and get ready to start right on time!
      <ul style="margin:8px 0 0 0;padding-left:18px;color:#0f172a;">
        ${summaryBullets}
      </ul>
    </div>
    ${targetsHtml}
    <div style="text-align:center;margin-top:20px;">
      <a href="${escapeHtml(targetPageUrl)}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#15803d;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;">Open Study Target Session</a>
    </div>
  `;

  const html = buildBrandedEmailShell({
    title: `Starting Soon: ${targets[0]?.title || "Your Study Target"}`,
    greetingName: cleanName,
    badgeText: "5-Minute Start Reminder",
    badgeColor: "#b45309",
    innerHtml,
  });

  const plainLines = [
    `Hi ${cleanName},`,
    "",
    `Reminder: Your scheduled study target starts ${timePhrase}!`,
    "",
  ];
  appendTargetPlainLines(plainLines, targets);
  plainLines.push(`Open your Study Targets: ${targetPageUrl}`);

  return sendMail({
    to,
    subject: `Starts ${timePhrase}: ${targets[0]?.title || "Your Study Target"} — NEET (UG) 2026`,
    html,
    text: plainLines.join("\n"),
  });
}

async function sendFeedbackThankYouEmail({ to, fullName, message }) {
  const siteUrl = getPublicSiteUrl();
  const cleanName = String(fullName || "").trim() || "Student";

  const innerHtml = `
    <p style="margin:0 0 14px 0;font-size:14.5px;line-height:1.65;color:#1e293b;">
      Dear <strong>${escapeHtml(cleanName)}</strong>,<br/>
      Thank you for your feedback! We have received your message through the <strong>NEET (UG) 2026 Syllabus Roadmap and Progress Tracker</strong>.
    </p>
    <div style="margin:16px 0;padding:14px 16px;border-radius:10px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-size:13.5px;line-height:1.6;">
      <strong>24-Hour Review Promise:</strong> We truly value your suggestions and feedback. Our team will review your feedback within <strong>24 hours</strong>.
    </div>
    <div style="margin:16px 0;padding:14px 16px;border-radius:10px;background:#f8fafc;border:1px solid #cbd5e1;border-left:4px solid #15803d;">
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#15803d;margin-bottom:6px;">
        Your Submitted Feedback
      </div>
      <p style="margin:0;font-size:13.5px;line-height:1.55;color:#334155;">
        &ldquo;${escapeHtml(message).replace(/\n/g, "<br/>")}&rdquo;
      </p>
    </div>
    <p style="margin:14px 0 0 0;font-size:13.5px;line-height:1.6;color:#475569;">
      Warm regards,<br/>
      <strong>NEET (UG) 2026 Syllabus Roadmap Team</strong>
    </p>
    <div style="text-align:center;margin-top:22px;">
      <a href="${escapeHtml(siteUrl)}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#15803d;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;">Open NEET (UG) 2026 Study Tracker</a>
    </div>
  `;

  const html = buildBrandedEmailShell({
    title: "Thank You for Your Feedback!",
    greetingName: cleanName,
    badgeText: "Feedback Confirmation",
    badgeColor: "#15803d",
    showAspirantLine: false,
    innerHtml,
  });

  const text = `Dear ${cleanName},\n\nThank you for your feedback! We have received your message through the NEET (UG) 2026 Syllabus Roadmap and Progress Tracker.\n\nOur team will review your feedback within 24 hours.\n\nYour Submitted Feedback:\n"${message}"\n\nWarm regards,\nNEET (UG) 2026 Syllabus Roadmap Team\nVisit: ${siteUrl}`;

  return sendMail({
    to,
    subject: `Thank You for Your Feedback — NEET (UG) 2026 Study Tracker`,
    html,
    text,
  });
}

async function sendAdminFeedbackReplyEmail({
  to,
  recipientName,
  originalMessage,
  replyMessage,
}) {
  const siteUrl = getPublicSiteUrl();
  const cleanName = String(recipientName || "").trim() || "Student";

  const innerHtml = `
    <p style="margin:0 0 14px 0;font-size:14.5px;line-height:1.65;color:#1e293b;">
      Dear <strong>${escapeHtml(cleanName)}</strong>,<br/>
      Thank you for reaching out to the <strong>NEET (UG) 2026 Syllabus Roadmap Support Team</strong>. Here is our response regarding your message:
    </p>
    <div style="margin:14px 0;padding:14px 16px;border-radius:10px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-size:14px;line-height:1.65;">
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#15803d;margin-bottom:6px;">
        Response from Support Team
      </div>
      ${escapeHtml(replyMessage).replace(/\n/g, "<br/>")}
    </div>
    ${
      originalMessage
        ? `<div style="margin:14px 0;padding:12px 14px;border-radius:10px;background:#f8fafc;border:1px solid #cbd5e1;color:#475569;font-size:13px;line-height:1.55;">
             <strong>Your Original Message:</strong><br/>&ldquo;${escapeHtml(originalMessage).replace(/\n/g, "<br/>")}&rdquo;
           </div>`
        : ""
    }
    <div style="text-align:center;margin-top:20px;">
      <a href="${escapeHtml(siteUrl)}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#15803d;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;">Visit NEET (UG) 2026 Tracker</a>
    </div>
  `;

  const html = buildBrandedEmailShell({
    title: "Response to Your Inquiry",
    greetingName: cleanName,
    badgeText: "Support Team Reply",
    badgeColor: "#15803d",
    showAspirantLine: false,
    innerHtml,
  });

  const text = `Dear ${cleanName},\n\nResponse from NEET (UG) 2026 Syllabus Roadmap Support Team:\n\n${replyMessage}\n\n${originalMessage ? `Your Original Message:\n"${originalMessage}"\n\n` : ""}Visit: ${siteUrl}`;

  return sendMail({
    to,
    subject: `Reply from NEET (UG) 2026 Support Team`,
    html,
    text,
  });
}

function formatDurationSeconds(totalSec) {
  const sec = Math.max(0, Math.round(Number(totalSec) || 0));
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}m ${rem}s`;
}

async function sendOnlineTestResultEmail({
  to,
  fullName,
  testTitle,
  subject,
  chapterName,
  score,
  maxScore,
  correctCount,
  wrongCount,
  unattemptedCount,
  totalQuestions,
  marksPerCorrect,
  negativeMarks,
  timeTakenSeconds,
  cameraVerified,
}) {
  const siteUrl = getPublicSiteUrl();
  const resultsPageUrl = `${siteUrl}/#tests`;
  const cleanName = String(fullName || "").trim() || "Future Doctor";
  const pct = maxScore > 0 ? Math.max(0, Math.round((score / maxScore) * 100)) : 0;
  const durationLabel = formatDurationSeconds(timeTakenSeconds);

  const innerHtml = `
    <p style="margin:0 0 14px 0;font-size:14.5px;line-height:1.65;color:#1e293b;">
      Congratulations <strong>${escapeHtml(cleanName)}</strong>!<br/>
      You have completed your proctored online topic test on the <strong>NEET (UG) 2026 Syllabus Roadmap &amp; Study Tracker</strong>. Here is your official evaluated score report:
    </p>

    <div style="margin:16px 0;padding:18px;border-radius:12px;background:#eff6ff;border:1px solid #bfdbfe;text-align:center;">
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#1e40af;margin-bottom:4px;">
        ${escapeHtml(subject)} &bull; Chapter: ${escapeHtml(chapterName)}
      </div>
      <div style="font-size:15px;font-weight:800;color:#0f172a;margin-bottom:10px;">
        ${escapeHtml(testTitle)}
      </div>
      <div style="font-size:32px;font-weight:900;color:#15803d;line-height:1.1;">
        ${score} / ${maxScore}
      </div>
      <div style="margin-top:6px;font-size:13px;font-weight:700;color:#334155;">
        Score Percentage: ${pct}% &bull; Marking: +${marksPerCorrect} / -${negativeMarks}
      </div>
    </div>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin-bottom:16px;">
      <tr>
        <td style="padding:10px;border:1px solid #e2e8f0;background:#f0fdf4;text-align:center;width:33.33%;">
          <div style="font-size:11px;font-weight:700;color:#166534;text-transform:uppercase;">Correct</div>
          <div style="font-size:18px;font-weight:800;color:#15803d;">${correctCount}</div>
        </td>
        <td style="padding:10px;border:1px solid #e2e8f0;background:#fef2f2;text-align:center;width:33.33%;">
          <div style="font-size:11px;font-weight:700;color:#991b1b;text-transform:uppercase;">Wrong</div>
          <div style="font-size:18px;font-weight:800;color:#dc2626;">${wrongCount}</div>
        </td>
        <td style="padding:10px;border:1px solid #e2e8f0;background:#f8fafc;text-align:center;width:33.33%;">
          <div style="font-size:11px;font-weight:700;color:#475569;text-transform:uppercase;">Skipped</div>
          <div style="font-size:18px;font-weight:800;color:#0f172a;">${unattemptedCount}</div>
        </td>
      </tr>
    </table>

    <div style="padding:12px 16px;border-radius:10px;background:#f8fafc;border:1px solid #cbd5e1;font-size:13px;line-height:1.6;color:#334155;">
      <strong>Total Questions:</strong> ${totalQuestions}<br/>
      <strong>Time Taken:</strong> ${escapeHtml(durationLabel)}<br/>
      <strong>Live Camera Proctoring:</strong> ${cameraVerified ? "Active & Verified" : "Not Available on Device"}<br/>
      <strong>Stored Result:</strong> Saved to your Test Results page under <em>${escapeHtml(chapterName)}</em>.
    </div>

    <div style="text-align:center;margin-top:20px;">
      <a href="${escapeHtml(resultsPageUrl)}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#15803d;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;">View Saved Test Results</a>
    </div>
  `;

  const html = buildBrandedEmailShell({
    title: `Test Score: ${testTitle}`,
    greetingName: cleanName,
    badgeText: "Official Topic Test Score Report",
    badgeColor: "#15803d",
    innerHtml,
  });

  const text = [
    `NEET (UG) 2026 — Official Topic Test Score Report`,
    `Student: ${cleanName}`,
    `Test: ${testTitle}`,
    `Subject: ${subject}`,
    `Chapter: ${chapterName}`,
    `Final Marks: ${score} / ${maxScore} (${pct}%)`,
    `Correct: ${correctCount} (+${marksPerCorrect} each)`,
    `Wrong: ${wrongCount} (-${negativeMarks} each)`,
    `Unattempted: ${unattemptedCount} / ${totalQuestions}`,
    `Time Taken: ${durationLabel}`,
    `Camera Proctoring: ${cameraVerified ? "Active" : "Not Available"}`,
    "",
    `Your marks and chapter name have also been saved to your Test Results page: ${resultsPageUrl}`,
  ].join("\n");

  return sendMail({
    to,
    subject: `Your Test Score: ${score}/${maxScore} in ${chapterName} (${testTitle}) — NEET 2026`,
    html,
    text,
  });
}

module.exports = {
  isMailerConfigured,
  warmMailerPool,
  sendMail,
  sendViaWebhook,
  sendViaBrevoApi,
  sendRegistrationOtpEmail,
  sendForgotPasswordOtpEmail,
  sendStudyTargetReminderEmail,
  sendPreStartTargetReminderEmail,
  sendFeedbackThankYouEmail,
  sendAdminFeedbackReplyEmail,
  sendOnlineTestResultEmail,
};
