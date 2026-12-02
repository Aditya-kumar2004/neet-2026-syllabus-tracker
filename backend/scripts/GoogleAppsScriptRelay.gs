/**
 * Google Apps Script — Free HTTPS Gmail Relay for NEET (UG) 2026 Backend
 *
 * Works on Render Free Tier (uses HTTPS port 443; never blocked like SMTP ports 25/465/587)
 * and sends emails directly from your own Gmail account without third-party SMTP bans.
 *
 * Setup (2 minutes):
 * 1. Open https://script.new while signed into your Gmail account.
 * 2. Delete everything in Code.gs and paste this entire file, then click Save (Ctrl+S).
 * 3. Optional security: set SECRET_KEY below (and add the same MAIL_WEBHOOK_SECRET in Render).
 * 4. Click Deploy -> New deployment -> Select type: Web app:
 *      - Execute as: Me
 *      - Who has access: Anyone
 * 5. Click Deploy, click "Authorize access" -> Advanced -> Go to project -> Allow.
 * 6. Copy the Web app URL (ends with /exec) and set it as MAIL_WEBHOOK_URL in Render Environment.
 */

var SECRET_KEY = "";

function jsonOut_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

function doGet() {
  return jsonOut_({
    ok: true,
    service: "NEET (UG) 2026 Gmail HTTPS Relay",
    remainingDailyQuota: MailApp.getRemainingDailyQuota(),
  });
}

function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    var data = JSON.parse(raw);

    var propSecret =
      PropertiesService.getScriptProperties().getProperty("MAIL_WEBHOOK_SECRET") || "";
    var expectedSecret = String(propSecret || SECRET_KEY || "").trim();
    if (expectedSecret && String(data.secret || "").trim() !== expectedSecret) {
      return jsonOut_({ ok: false, error: "Invalid webhook secret." });
    }

    var to = String(data.to || "").trim();
    var subject = String(data.subject || "").trim();
    if (!to || !subject) {
      return jsonOut_({ ok: false, error: "Recipient email and subject are required." });
    }

    var mailOptions = {
      to: to,
      subject: subject,
      body: String(data.text || subject),
      htmlBody: String(data.html || data.text || ""),
      name: String(data.fromName || "NEET (UG) 2026 Study Tracker"),
    };
    if (data.replyTo && String(data.replyTo).trim()) {
      mailOptions.replyTo = String(data.replyTo).trim();
    }

    MailApp.sendEmail(mailOptions);

    return jsonOut_({
      ok: true,
      remainingQuota: MailApp.getRemainingDailyQuota(),
    });
  } catch (err) {
    return jsonOut_({
      ok: false,
      error: err && err.message ? err.message : "Failed to send email via Gmail relay.",
    });
  }
}
