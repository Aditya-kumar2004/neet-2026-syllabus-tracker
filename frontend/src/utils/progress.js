/**
 * Clamps a numeric percentage safely between 0 and 100 without NaN.
 */
export function clampPercent(value) {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(100, Math.max(0, value));
}

/**
 * Computes exact (unrounded) percentage between 0 and 100 for visual progress bars.
 */
export function getExactPercent(completed, total) {
  if (!total || total <= 0) {
    return 0;
  }
  return clampPercent((completed / total) * 100);
}

/**
 * Computes rounded whole-number percentage between 0 and 100 for text labels.
 */
export function getRoundedPercent(completed, total) {
  if (!total || total <= 0) {
    return 0;
  }
  return clampPercent(Math.round((completed / total) * 100));
}

/**
 * Converts a subject name into a safe CSS class and identifier slug.
 */
export function getSubjectSlug(subjectName) {
  return subjectName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

/**
 * Prefixes a student's name cleanly with "Dr." without duplicating an existing prefix.
 */
export function formatDoctorName(nameOrUser, fallback = "Future Doctor") {
  const raw =
    nameOrUser && typeof nameOrUser === "object"
      ? String(
          nameOrUser.fullName ||
            `${nameOrUser.firstName || ""} ${nameOrUser.lastName || ""}`,
        ).trim()
      : String(nameOrUser || "").trim();

  if (!raw) {
    return fallback;
  }

  const stripped = raw.replace(/^dr\.?\s+/i, "").trim();
  if (!stripped) {
    return fallback;
  }
  return `Dr. ${stripped}`;
}

/**
 * Computes overall, subject-level, and unit-level statistics dynamically from SYLLABUS.
 */
export function computeSyllabusStats(syllabus, completedSet, revisedSet) {
  let totalTopics = 0;
  let completedTopics = 0;
  let revisedTopics = 0;
  let totalUnits = 0;
  let completedUnits = 0;
  let nextIncompleteTopic = null;

  const subjectMap = {};
  const unitMap = {};

  const subjects = syllabus.map((subjectEntry) => {
    let subjectTotalTopics = 0;
    let subjectCompletedTopics = 0;
    let subjectRevisedTopics = 0;
    let subjectCompletedUnits = 0;
    let firstUnfinishedUnitId = null;

    const units = subjectEntry.units.map((unitEntry) => {
      const unitTotal = unitEntry.topics.length;
      let unitCompleted = 0;
      let unitRevised = 0;

      for (const topic of unitEntry.topics) {
        const isDone = completedSet.has(topic.id);
        const isRevised = revisedSet.has(topic.id);
        if (isDone) {
          unitCompleted += 1;
        } else if (!nextIncompleteTopic) {
          nextIncompleteTopic = {
            subject: subjectEntry.subject,
            subjectSlug: getSubjectSlug(subjectEntry.subject),
            unitId: unitEntry.id,
            unitNumber: unitEntry.unit,
            unitTitle: unitEntry.title,
            topicId: topic.id,
            topicText: topic.text,
          };
        }
        if (isRevised) {
          unitRevised += 1;
        }
      }

      const unitCompletedPercent = getRoundedPercent(unitCompleted, unitTotal);
      const unitExactPercent = getExactPercent(unitCompleted, unitTotal);
      const unitRevisedPercent = getRoundedPercent(unitRevised, unitTotal);
      const unitExactRevisedPercent = getExactPercent(unitRevised, unitTotal);

      let status = "not_started";
      if (unitTotal > 0 && unitCompleted === unitTotal) {
        status = "completed";
        subjectCompletedUnits += 1;
      } else if (unitCompleted > 0) {
        status = "in_progress";
      }

      if (status !== "completed" && !firstUnfinishedUnitId) {
        firstUnfinishedUnitId = unitEntry.id;
      }

      subjectTotalTopics += unitTotal;
      subjectCompletedTopics += unitCompleted;
      subjectRevisedTopics += unitRevised;

      const unitStats = {
        id: unitEntry.id,
        unit: unitEntry.unit,
        title: unitEntry.title,
        totalTopics: unitTotal,
        completedTopics: unitCompleted,
        revisedTopics: unitRevised,
        completedPercent: unitCompletedPercent,
        exactPercent: unitExactPercent,
        revisedPercent: unitRevisedPercent,
        exactRevisedPercent: unitExactRevisedPercent,
        status,
      };
      unitMap[unitEntry.id] = unitStats;
      return unitStats;
    });

    const subjectTotalUnits = subjectEntry.units.length;
    totalTopics += subjectTotalTopics;
    completedTopics += subjectCompletedTopics;
    revisedTopics += subjectRevisedTopics;
    totalUnits += subjectTotalUnits;
    completedUnits += subjectCompletedUnits;

    const subjectStats = {
      subject: subjectEntry.subject,
      slug: getSubjectSlug(subjectEntry.subject),
      totalTopics: subjectTotalTopics,
      completedTopics: subjectCompletedTopics,
      revisedTopics: subjectRevisedTopics,
      completedPercent: getRoundedPercent(
        subjectCompletedTopics,
        subjectTotalTopics,
      ),
      exactPercent: getExactPercent(subjectCompletedTopics, subjectTotalTopics),
      revisedPercent: getRoundedPercent(
        subjectRevisedTopics,
        subjectTotalTopics,
      ),
      exactRevisedPercent: getExactPercent(
        subjectRevisedTopics,
        subjectTotalTopics,
      ),
      totalUnits: subjectTotalUnits,
      completedUnits: subjectCompletedUnits,
      firstUnfinishedUnitId,
      units,
    };

    subjectMap[subjectEntry.subject] = subjectStats;
    return subjectStats;
  });

  const overall = {
    totalTopics,
    completedTopics,
    revisedTopics,
    completedPercent: getRoundedPercent(completedTopics, totalTopics),
    exactPercent: getExactPercent(completedTopics, totalTopics),
    revisedPercent: getRoundedPercent(revisedTopics, totalTopics),
    exactRevisedPercent: getExactPercent(revisedTopics, totalTopics),
    totalUnits,
    completedUnits,
  };

  return {
    overall,
    subjects,
    subjectMap,
    unitMap,
    nextIncompleteTopic,
  };
}

/**
 * Computes initial expanded unit identifiers:
 * completed units start collapsed, and the first unfinished unit per subject starts expanded.
 */
export function getDefaultExpandedUnitIds(subjectsStats) {
  const expanded = new Set();
  for (const subjectStats of subjectsStats) {
    if (subjectStats.firstUnfinishedUnitId) {
      expanded.add(subjectStats.firstUnfinishedUnitId);
    }
  }
  return expanded;
}

/**
 * Computes day difference between today (local midnight) and the selected examination date.
 */
export function calculateExamCountdown(examDateStr) {
  if (!examDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(examDateStr)) {
    return null;
  }

  const [year, month, day] = examDateStr.split("-").map(Number);
  const target = new Date(year, month - 1, day);
  if (Number.isNaN(target.getTime())) {
    return null;
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = target.getTime() - today.getTime();
  const daysRemaining = Math.round(diffMs / (1000 * 60 * 60 * 24));

  const formattedDate = target.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return {
    daysRemaining,
    formattedDate,
  };
}
