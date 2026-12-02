/**
 * Google Apps Script — NEET (UG) 2026 Automatic Morning Target Reminder
 *
 * Free setup using your own Google Sheet and Gmail account (no paid keys required).
 * 1. Create a Google Sheet at https://sheets.new
 * 2. Open Extensions -> Apps Script, replace Code.gs with this script, and click Save.
 * 3. Click Deploy -> New deployment -> Web app:
 *      - Execute as: Me
 *      - Who has access: Anyone
 *    Copy the Web app URL and paste it inside the Study Target Page -> Email Reminder Setup.
 * 4. Click Triggers (clock icon on left) -> Add Trigger:
 *      - Function: sendDailyMorningReminders
 *      - Event source: Time-driven
 *      - Type: Day timer
 *      - Time of day: 7am to 8am (or your preferred morning hour)
 */

var DEFAULT_SITE_URL = "https://neetsyllabus.vercel.app";
var TARGETS_SHEET_NAME = "Targets";
var SETTINGS_SHEET_NAME = "Settings";

function doGet() {
  return jsonResponse({
    ok: true,
    service: "NEET (UG) 2026 Study Target Email Reminder",
    timestamp: new Date().toISOString(),
  });
}

function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    var payload = JSON.parse(raw);
    var action = payload.action || "sync";
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (payload.config) {
      saveSettings_(ss, payload.config);
    }

    if (Array.isArray(payload.targets)) {
      syncTargetsSheet_(ss, payload.targets);
    }

    if (action === "send_now") {
      var settings = getSettings_(ss);
      var recipient =
        (payload.config && payload.config.recipientEmail) ||
        settings.recipientEmail;
      var studentName =
        (payload.config && payload.config.studentName) ||
        settings.studentName ||
        "Tanisha Chandel";
      var siteUrl = normalizeSiteUrl_(
        (payload.config && payload.config.siteUrl) || settings.siteUrl,
      );

      if (!recipient) {
        return jsonResponse({
          ok: false,
          error: "Please enter a recipient email address first.",
        });
      }

      var emailTargets = Array.isArray(payload.emailTargets)
        ? payload.emailTargets
        : [];
      if (emailTargets.length === 0) {
        return jsonResponse({
          ok: false,
          error: "No targets were provided for sending the reminder email.",
        });
      }

      var customHeading =
        payload.greetingHeading ||
        "Study Target Reminder for " + (payload.targetDateLabel || "Your Schedule");

      sendProfessionalEmail_(
        recipient,
        studentName,
        siteUrl,
        emailTargets,
        customHeading,
        payload.subjectLine ||
          "NEET (UG) 2026 Study Target Reminder for " + studentName,
      );

      return jsonResponse({
        ok: true,
        sent: true,
        message: "Reminder email sent to " + recipient,
      });
    }

    return jsonResponse({
      ok: true,
      synced: true,
      message: "Targets saved for automatic morning reminder.",
    });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}

/**
 * Run automatically every morning via an Apps Script Time-driven Daily Trigger.
 */
function sendDailyMorningReminders() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var settings = getSettings_(ss);
  if (!settings.recipientEmail) {
    return;
  }

  var sheet = ss.getSheetByName(TARGETS_SHEET_NAME);
  if (!sheet || sheet.getLastRow() < 2) {
    return;
  }

  var timeZone = "Asia/Kolkata";
  var todayStr = Utilities.formatDate(new Date(), timeZone, "yyyy-MM-dd");
  var readableToday = Utilities.formatDate(
    new Date(),
    timeZone,
    "EEEE, d MMMM yyyy",
  );

  var values = sheet.getDataRange().getValues();
  var matchingTargets = [];
  var matchingRowIndexes = [];

  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var id = String(row[0] || "");
    var title = String(row[1] || "Daily Study Target");
    var targetDate = normalizeSheetDate_(row[2], timeZone);
    var targetTime = normalizeSheetTime_(row[3]);
    var status = String(row[4] || "active");
    var reminderEnabled = String(row[5] || "YES");
    var topicsJson = String(row[6] || "[]");
    var customNotes = String(row[7] || "");
    var sentOnDate = normalizeSheetDate_(row[9], timeZone);

    if (
      status === "active" &&
      reminderEnabled === "YES" &&
      targetDate === todayStr &&
      sentOnDate !== todayStr
    ) {
      var resolvedTopics = [];
      try {
        resolvedTopics = JSON.parse(topicsJson);
      } catch (parseErr) {
        resolvedTopics = [];
      }

      matchingTargets.push({
        id: id,
        title: title,
        targetDate: targetDate,
        targetTime: targetTime,
        resolvedTopics: Array.isArray(resolvedTopics) ? resolvedTopics : [],
        customTopicsText: customNotes,
      });
      matchingRowIndexes.push(i + 1);
    }
  }

  if (matchingTargets.length === 0) {
    return;
  }

  var studentName = settings.studentName || "Tanisha Chandel";
  var siteUrl = normalizeSiteUrl_(settings.siteUrl);

  sendProfessionalEmail_(
    settings.recipientEmail,
    studentName,
    siteUrl,
    matchingTargets,
    "Good Morning, " + studentName + "! Today's Study Target (" + readableToday + ")",
    "Good Morning " + studentName + " — Today's NEET (UG) 2026 Study Targets (" + readableToday + ")",
  );

  for (var r = 0; r < matchingRowIndexes.length; r++) {
    sheet.getRange(matchingRowIndexes[r], 10).setValue(todayStr);
  }
}

function getOrCreateSheet_(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0 && headers && headers.length) {
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold");
  }
  return sheet;
}

function saveSettings_(ss, config) {
  var sheet = getOrCreateSheet_(ss, SETTINGS_SHEET_NAME, ["Key", "Value"]);
  var values = sheet.getDataRange().getValues();
  var existing = {};
  for (var i = 1; i < values.length; i++) {
    existing[String(values[i][0])] = i + 1;
  }

  var entries = {
    recipientEmail: String(config.recipientEmail || "").trim(),
    studentName: String(config.studentName || "Tanisha Chandel").trim(),
    siteUrl: normalizeSiteUrl_(config.siteUrl),
    morningReminderHour: String(config.morningReminderHour || "07:00"),
    updatedAt: new Date().toISOString(),
  };

  Object.keys(entries).forEach(function (key) {
    if (existing[key]) {
      sheet.getRange(existing[key], 2).setValue(entries[key]);
    } else {
      sheet.appendRow([key, entries[key]]);
    }
  });
}

function getSettings_(ss) {
  var sheet = ss.getSheetByName(SETTINGS_SHEET_NAME);
  var result = {
    recipientEmail: "",
    studentName: "Tanisha Chandel",
    siteUrl: DEFAULT_SITE_URL,
    morningReminderHour: "07:00",
  };
  if (!sheet || sheet.getLastRow() < 2) {
    return result;
  }
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    var key = String(values[i][0] || "");
    var val = String(values[i][1] || "");
    if (key) {
      result[key] = val;
    }
  }
  return result;
}

function syncTargetsSheet_(ss, targets) {
  var headers = [
    "ID",
    "Title",
    "TargetDate",
    "TargetTime",
    "Status",
    "ReminderEnabled",
    "TopicsJSON",
    "CustomNotes",
    "UpdatedAt",
    "SentOnDate",
  ];
  var sheet = getOrCreateSheet_(ss, TARGETS_SHEET_NAME, headers);
  var oldValues = sheet.getLastRow() > 1 ? sheet.getDataRange().getValues() : [];
  var sentMap = {};
  for (var i = 1; i < oldValues.length; i++) {
    var oldId = String(oldValues[i][0] || "");
    var oldSent = normalizeSheetDate_(oldValues[i][9], "Asia/Kolkata");
    if (oldId && oldSent) {
      sentMap[oldId] = oldSent;
    }
  }

  sheet.clearContents();
  sheet.appendRow(headers);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold");

  if (!targets || targets.length === 0) {
    return;
  }

  var rows = targets.map(function (t) {
    return [
      String(t.id || ""),
      String(t.title || "Daily Study Target"),
      String(t.targetDate || ""),
      String(t.targetTime || "21:00"),
      t.status === "completed" ? "completed" : "active",
      t.emailReminderEnabled !== false ? "YES" : "NO",
      JSON.stringify(Array.isArray(t.resolvedTopics) ? t.resolvedTopics : []),
      String(t.customTopicsText || ""),
      String(t.updatedAt || new Date().toISOString()),
      sentMap[String(t.id || "")] || "",
    ];
  });

  sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
  sheet.getRange(2, 3, rows.length, 2).setNumberFormat("@");
}

function sendProfessionalEmail_(
  recipient,
  studentName,
  siteUrl,
  targets,
  headingText,
  subjectLine,
) {
  var logoUrl = siteUrl + "/assets/nta-logo.png";
  var targetPageUrl = siteUrl + "/#targets";

  var targetsHtml = targets
    .map(function (target, idx) {
      var topics = Array.isArray(target.resolvedTopics)
        ? target.resolvedTopics
        : [];
      var topicsHtml = "";

      if (topics.length > 0) {
        topicsHtml +=
          '<ul style="margin:8px 0 0 0;padding-left:18px;color:#1e293b;font-size:13.5px;line-height:1.6;">';
        topics.forEach(function (tp) {
          topicsHtml +=
            '<li style="margin-bottom:4px;"><strong>' +
            escapeHtml_(tp.subject || "Topic") +
            " (Unit " +
            escapeHtml_(String(tp.unitNumber || "")) +
            "):</strong> " +
            escapeHtml_(tp.text || "") +
            "</li>";
        });
        topicsHtml += "</ul>";
      }

      var customHtml = "";
      if (target.customTopicsText && target.customTopicsText.trim()) {
        customHtml =
          '<div style="margin-top:10px;padding:10px 12px;background:#f8fafc;border-left:3px solid #1e8e5a;border-radius:6px;color:#334155;font-size:13px;line-height:1.5;">' +
          '<strong style="color:#047857;">Study Notes:</strong><br/>' +
          escapeHtml_(target.customTopicsText).replace(/\n/g, "<br/>") +
          "</div>";
      }

      return (
        '<div style="margin-bottom:16px;padding:16px;border:1px solid #cbd5e1;border-left:4px solid #1e3a8a;border-radius:10px;background:#ffffff;">' +
        '<div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#1e40af;margin-bottom:4px;">' +
        "Study Target " +
        (idx + 1) +
        " &bull; Deadline: " +
        escapeHtml_(target.targetDate || "") +
        " at " +
        escapeHtml_(formatTime12h_(target.targetTime || "21:00")) +
        "</div>" +
        '<div style="font-size:16px;font-weight:700;color:#0f172a;margin-bottom:6px;">' +
        escapeHtml_(target.title || "Daily Study Target") +
        "</div>" +
        topicsHtml +
        customHtml +
        "</div>"
      );
    })
    .join("");

  var htmlBody =
    '<div style="margin:0;padding:24px 12px;background-color:#f1f5f9;font-family:Segoe UI,Arial,sans-serif;">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">' +
    '<tr><td style="height:5px;background:linear-gradient(90deg,#1f5fbf 0%,#1e8e5a 52%,#c2410c 100%);"></td></tr>' +
    '<tr><td style="padding:24px 24px 16px 24px;text-align:center;background:#f8fafc;border-bottom:1px solid #e2e8f0;">' +
    '<img src="' +
    escapeHtml_(logoUrl) +
    '" alt="National Testing Agency" width="76" style="display:inline-block;border-radius:10px;background:#ffffff;padding:4px;border:1px solid #e2e8f0;" />' +
    '<div style="margin-top:10px;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#1e40af;">NEET (UG) 2026 Personal Study Roadmap</div>' +
    '<h1 style="margin:6px 0 4px 0;font-size:21px;line-height:1.3;color:#0f172a;">' +
    escapeHtml_(headingText) +
    "</h1>" +
    '<p style="margin:0;font-size:13.5px;color:#334155;">Prepared with care for <strong>' +
    escapeHtml_(studentName) +
    "</strong></p>" +
    "</td></tr>" +
    '<tr><td style="padding:22px 24px;">' +
    '<p style="margin:0 0 16px 0;font-size:14.5px;line-height:1.6;color:#1e293b;">' +
    "Dear <strong>" +
    escapeHtml_(studentName) +
    "</strong>,<br/>" +
    "Wishing you a calm, focused, and productive study day ahead. Here is your scheduled NEET (UG) 2026 study target checklist to keep you steady on track toward becoming a doctor:" +
    "</p>" +
    targetsHtml +
    '<div style="margin-top:18px;padding:14px 16px;border-radius:10px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-size:13.5px;line-height:1.55;">' +
    "<strong>Keep Going Strong:</strong> Complete one topic at a time with steady focus. Remember to mark your target completed inside the tracker once finished." +
    "</div>" +
    '<div style="text-align:center;margin-top:22px;">' +
    '<a href="' +
    escapeHtml_(targetPageUrl) +
    '" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#1e3a8a;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;">Open My Study Target Page</a>' +
    "</div>" +
    "</td></tr>" +
    '<tr><td style="padding:14px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;font-size:12px;color:#475569;">' +
    "NEET (UG) 2026 Syllabus Roadmap and Progress Tracker &bull; Made by artifexweb.in" +
    "</td></tr>" +
    "</table></div>";

  var plainLines = [
    headingText,
    "",
    "Dear " + studentName + ",",
    "Here is your scheduled NEET (UG) 2026 study target reminder:",
    "",
  ];
  targets.forEach(function (target, idx) {
    plainLines.push(
      idx +
        1 +
        ". " +
        target.title +
        " (" +
        target.targetDate +
        " at " +
        formatTime12h_(target.targetTime) +
        ")",
    );
    if (Array.isArray(target.resolvedTopics)) {
      target.resolvedTopics.forEach(function (tp) {
        plainLines.push("   - " + tp.subject + ": " + tp.text);
      });
    }
    if (target.customTopicsText) {
      plainLines.push("   Notes: " + target.customTopicsText);
    }
    plainLines.push("");
  });
  plainLines.push("Open your tracker: " + targetPageUrl);

  MailApp.sendEmail({
    to: recipient,
    subject: subjectLine,
    body: plainLines.join("\n"),
    htmlBody: htmlBody,
  });
}

function normalizeSiteUrl_(url) {
  if (!url || typeof url !== "string") {
    return DEFAULT_SITE_URL;
  }
  var clean = url.trim().replace(/\/+$/, "");
  if (clean.indexOf("https://") !== 0 || clean.indexOf("localhost") !== -1) {
    return DEFAULT_SITE_URL;
  }
  return clean;
}

function normalizeSheetDate_(value, timeZone) {
  if (!value) {
    return "";
  }
  if (value instanceof Date) {
    return Utilities.formatDate(value, timeZone || "Asia/Kolkata", "yyyy-MM-dd");
  }
  var str = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  return "";
}

function normalizeSheetTime_(value) {
  if (!value) {
    return "21:00";
  }
  if (value instanceof Date) {
    return Utilities.formatDate(value, "Asia/Kolkata", "HH:mm");
  }
  var str = String(value).trim();
  if (/^\d{2}:\d{2}/.test(str)) {
    return str.slice(0, 5);
  }
  return "21:00";
}

function formatTime12h_(timeStr) {
  var parts = String(timeStr || "21:00").split(":");
  var h = Number(parts[0]);
  var m = Number(parts[1] || 0);
  if (!Number.isFinite(h)) {
    return timeStr;
  }
  var suffix = h >= 12 ? "PM" : "AM";
  var h12 = h % 12 || 12;
  return (h12 < 10 ? "0" : "") + h12 + ":" + (m < 10 ? "0" : "") + m + " " + suffix;
}

function escapeHtml_(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  );
}
