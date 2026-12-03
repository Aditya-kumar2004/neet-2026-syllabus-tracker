export function formatAdminDateTime(isoStr) {
  if (!isoStr) {
    return "—";
  }
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) {
    return isoStr;
  }
  return dt.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatRelativeActivityTime(isoStr) {
  if (!isoStr) {
    return "No activity recorded yet";
  }
  const ms = new Date(isoStr).getTime();
  if (!Number.isFinite(ms)) {
    return "Unknown";
  }
  const diffMs = Math.max(0, Date.now() - ms);
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 2) {
    return "Just now";
  }
  if (diffMins < 60) {
    return `${diffMins}m ago`;
  }
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) {
    return "1 day ago";
  }
  return `${diffDays} days ago`;
}

export function getUserEngagementSummary(user) {
  if (!user) {
    return {
      label: "Unknown",
      detail: "",
      pillClass: "bg-secondary-subtle text-secondary-emphasis border-secondary-subtle",
    };
  }

  if (user.isBlocked) {
    return {
      label: "Blocked Account",
      detail: user.blockedReason || "Access paused by administrator",
      pillClass: "bg-danger-subtle text-danger-emphasis border-danger-subtle",
    };
  }

  if (!user.isVerified) {
    return {
      label: "OTP Pending",
      detail: "Has not completed email verification yet",
      pillClass: "bg-warning-subtle text-warning-emphasis border-warning-subtle",
    };
  }

  const hasStudyActivity =
    Number(user.completedTopicsCount || 0) > 0 ||
    Number(user.revisedTopicsCount || 0) > 0 ||
    Number(user.testCount || 0) > 0 ||
    Number(user.totalTargetsCount || 0) > 0 ||
    Number(user.loginCount || 0) > 0 ||
    Boolean(user.lastActiveAt);

  if (!hasStudyActivity) {
    return {
      label: "Not Started Yet",
      detail: "Verified account, but has not started tracking topics or tests yet",
      pillClass: "bg-secondary-subtle text-secondary-emphasis border-secondary-subtle",
    };
  }

  const refIso = user.lastActiveAt || user.createdAt;
  const ms = refIso ? new Date(refIso).getTime() : 0;
  const diffDays = ms ? Math.floor(Math.max(0, Date.now() - ms) / (1000 * 60 * 60 * 24)) : 0;

  if (diffDays === 0) {
    return {
      label: "Active Today",
      detail: "Actively using the tracker today",
      pillClass: "bg-success-subtle text-success-emphasis border-success-subtle",
    };
  }
  if (diffDays <= 3) {
    return {
      label: `Active ${diffDays}d ago`,
      detail: "Studying consistently over recent days",
      pillClass: "bg-success-subtle text-success-emphasis border-success-subtle",
    };
  }
  if (diffDays <= 7) {
    return {
      label: `Used ${diffDays}d ago`,
      detail: "Moderately active this week",
      pillClass: "bg-primary-subtle text-primary-emphasis border-primary-subtle",
    };
  }
  return {
    label: `Inactive ${diffDays}d`,
    detail: "Has not recorded study activity in over a week",
    pillClass: "bg-warning-subtle text-warning-emphasis border-warning-subtle",
  };
}
