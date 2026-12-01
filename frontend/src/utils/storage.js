export const STORAGE_KEY = "neet2026_progress_v1";
export const THEME_STORAGE_KEY = "neet2026_theme_v1";
export const TEST_RECORDS_STORAGE_KEY = "neet2026_test_records_v1";
export const ALARM_STORAGE_KEY = "neet2026_alarm_v1";

/**
 * Checks whether browser local storage is readable and writable.
 * Private browsing or strict browser security settings can block storage access.
 */
export function checkStorageAvailable() {
  try {
    const testKey = "__neet2026_storage_test__";
    window.localStorage.setItem(testKey, "1");
    window.localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

/**
 * Collects all valid topic identifiers from the syllabus array.
 */
export function collectValidTopicIds(syllabus) {
  const validIds = new Set();
  for (const subjectItem of syllabus) {
    for (const unit of subjectItem.units) {
      for (const topic of unit.topics) {
        validIds.add(topic.id);
      }
    }
  }
  return validIds;
}

/**
 * Loads saved progress from browser local storage.
 * Keeps unknown topic identifiers in reserve so future syllabus edits do not erase data,
 * while ensuring only string identifiers are loaded safely.
 */
export function loadSavedProgress() {
  const fallback = {
    completedIds: [],
    revisedIds: [],
    examDate: "",
    storageAvailable: false,
  };

  if (!checkStorageAvailable()) {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ...fallback, storageAvailable: true };
    }

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ...fallback, storageAvailable: true };
    }

    const completedIds = Array.isArray(parsed.completedIds)
      ? Array.from(
          new Set(parsed.completedIds.filter((id) => typeof id === "string")),
        )
      : [];

    const revisedIds = Array.isArray(parsed.revisedIds)
      ? Array.from(
          new Set(parsed.revisedIds.filter((id) => typeof id === "string")),
        )
      : [];

    const examDate =
      typeof parsed.examDate === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(parsed.examDate)
        ? parsed.examDate
        : "";

    return {
      completedIds,
      revisedIds,
      examDate,
      storageAvailable: true,
    };
  } catch {
    return { ...fallback, storageAvailable: true };
  }
}

/**
 * Saves progress to browser local storage using topic identifiers only.
 */
export function saveProgress({ completedIds, revisedIds, examDate }) {
  try {
    const payload = {
      version: 1,
      completedIds: Array.from(new Set(completedIds)),
      revisedIds: Array.from(new Set(revisedIds)),
      examDate: examDate || "",
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

/**
 * Builds an exportable backup payload containing topic progress, optional exam date, and test marks.
 */
export function buildExportPayload({
  completedIds,
  revisedIds,
  examDate,
  testRecords = [],
}) {
  return {
    application: "NEET (UG) 2026 Syllabus Roadmap and Progress Tracker",
    student: "Tanisha Chandel",
    version: 1,
    exportedAt: new Date().toISOString(),
    completedIds: Array.from(new Set(completedIds)),
    revisedIds: Array.from(new Set(revisedIds)),
    examDate: examDate || "",
    testRecords: Array.isArray(testRecords) ? testRecords : [],
  };
}

/**
 * Sanitizes a single saved practice test record.
 */
function sanitizeTestRecord(item) {
  if (!item || typeof item !== "object") {
    return null;
  }
  const physics = Number(item.physics);
  const chemistry = Number(item.chemistry);
  const biology = Number(item.biology);
  if (
    !Number.isFinite(physics) ||
    !Number.isFinite(chemistry) ||
    !Number.isFinite(biology) ||
    physics < 0 ||
    chemistry < 0 ||
    biology < 0
  ) {
    return null;
  }

  const maxPhysics =
    Number.isFinite(Number(item.maxPhysics)) && Number(item.maxPhysics) > 0
      ? Number(item.maxPhysics)
      : 180;
  const maxChemistry =
    Number.isFinite(Number(item.maxChemistry)) && Number(item.maxChemistry) > 0
      ? Number(item.maxChemistry)
      : 180;
  const maxBiology =
    Number.isFinite(Number(item.maxBiology)) && Number(item.maxBiology) > 0
      ? Number(item.maxBiology)
      : 360;

  return {
    id: typeof item.id === "string" && item.id ? item.id : `test-${Date.now()}`,
    title:
      typeof item.title === "string" && item.title.trim()
        ? item.title.trim()
        : "Practice Test",
    physics,
    chemistry,
    biology,
    maxPhysics,
    maxChemistry,
    maxBiology,
    total: physics + chemistry + biology,
    maxTotal: maxPhysics + maxChemistry + maxBiology,
    recordedAt:
      typeof item.recordedAt === "string" && item.recordedAt
        ? item.recordedAt
        : new Date().toISOString(),
  };
}

export function loadTestRecords() {
  if (!checkStorageAvailable()) {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(TEST_RECORDS_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.map(sanitizeTestRecord).filter(Boolean);
  } catch {
    return [];
  }
}

export function saveTestRecords(records) {
  try {
    window.localStorage.setItem(
      TEST_RECORDS_STORAGE_KEY,
      JSON.stringify(records),
    );
    return true;
  } catch {
    return false;
  }
}

export function loadAlarmSetting() {
  const defaultSetting = {
    alarmTime: "",
    alarmLabel: "Study and Practice Test Alarm",
    alarmEnabled: false,
  };
  if (!checkStorageAvailable()) {
    return defaultSetting;
  }
  try {
    const raw = window.localStorage.getItem(ALARM_STORAGE_KEY);
    if (!raw) {
      return defaultSetting;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return defaultSetting;
    }
    return {
      alarmTime:
        typeof parsed.alarmTime === "string" &&
        /^\d{2}:\d{2}$/.test(parsed.alarmTime)
          ? parsed.alarmTime
          : "",
      alarmLabel:
        typeof parsed.alarmLabel === "string" && parsed.alarmLabel.trim()
          ? parsed.alarmLabel.trim()
          : "Study and Practice Test Alarm",
      alarmEnabled: Boolean(parsed.alarmEnabled && parsed.alarmTime),
    };
  } catch {
    return defaultSetting;
  }
}

export function saveAlarmSetting(setting) {
  try {
    window.localStorage.setItem(ALARM_STORAGE_KEY, JSON.stringify(setting));
    return true;
  } catch {
    return false;
  }
}

/**
 * Validates an imported backup JSON string against the expected shape.
 * Unknown topic identifiers are ignored safely without failing the import.
 */
export function validateImportedProgress(rawText, validTopicIds) {
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error:
        "This file is not valid JavaScript Object Notation. Please choose a backup file exported from this tracker.",
    };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {
      ok: false,
      error:
        "The backup file structure is not valid. Please choose an exported progress file.",
    };
  }

  if (
    !Array.isArray(parsed.completedIds) ||
    !parsed.completedIds.every((item) => typeof item === "string")
  ) {
    return {
      ok: false,
      error:
        "The backup file is missing a valid list of completed topic identifiers.",
    };
  }

  if (
    parsed.revisedIds !== undefined &&
    (!Array.isArray(parsed.revisedIds) ||
      !parsed.revisedIds.every((item) => typeof item === "string"))
  ) {
    return {
      ok: false,
      error:
        "The backup file contains an invalid list of revised topic identifiers.",
    };
  }

  if (
    parsed.examDate !== undefined &&
    typeof parsed.examDate !== "string"
  ) {
    return {
      ok: false,
      error: "The backup file contains an invalid examination date value.",
    };
  }

  const rawCompleted = Array.from(new Set(parsed.completedIds));
  const rawRevised = Array.isArray(parsed.revisedIds)
    ? Array.from(new Set(parsed.revisedIds))
    : [];

  const validCompleted = rawCompleted.filter((id) => validTopicIds.has(id));
  const validRevised = rawRevised.filter((id) => validTopicIds.has(id));

  const ignoredCount =
    rawCompleted.length -
    validCompleted.length +
    (rawRevised.length - validRevised.length);

  const examDate =
    typeof parsed.examDate === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(parsed.examDate)
      ? parsed.examDate
      : "";

  const testRecords = Array.isArray(parsed.testRecords)
    ? parsed.testRecords.map(sanitizeTestRecord).filter(Boolean)
    : null;

  return {
    ok: true,
    completedIds: validCompleted,
    revisedIds: validRevised,
    examDate,
    testRecords,
    ignoredCount,
  };
}

/**
 * Resolves the initial theme from saved preference, defaulting to the crisp white light theme.
 */
export function getInitialTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") {
      return saved;
    }
  } catch {
    // Ignore storage error and fall back to white light theme
  }

  return "light";
}

export function saveThemePreference(theme) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage error when private mode is active
  }
}
