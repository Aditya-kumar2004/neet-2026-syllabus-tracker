const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAME_REGEX = /^[A-Za-z][A-Za-z\s'.-]{1,78}$/;
const OTP_REGEX = /^\d{6}$/;

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function normalizePhone(value) {
  const digits = String(value || "").replace(/\D/g, "");
  return digits;
}

function validateNameField(value, fieldLabel) {
  const clean = String(value || "").trim();
  if (!clean) {
    return `${fieldLabel} is required.`;
  }
  if (clean.length < 2) {
    return `${fieldLabel} must be at least 2 characters.`;
  }
  if (!NAME_REGEX.test(clean)) {
    return `${fieldLabel} should contain letters only.`;
  }
  return "";
}

function validateEmailField(value) {
  const clean = normalizeEmail(value);
  if (!clean) {
    return "Email address is required.";
  }
  if (!EMAIL_REGEX.test(clean)) {
    return "Please enter a valid email address.";
  }
  return "";
}

function validatePhoneField(value) {
  const digits = normalizePhone(value);
  if (!digits) {
    return "Phone number is required.";
  }
  if (digits.length < 10 || digits.length > 15) {
    return "Phone number must contain between 10 and 15 digits.";
  }
  return "";
}

function validateLocationField(value) {
  const clean = String(value || "").trim();
  if (!clean) {
    return "City or location is required.";
  }
  if (clean.length < 2 || clean.length > 140) {
    return "Location must be between 2 and 140 characters.";
  }
  return "";
}

function validatePasswordField(value, fieldLabel = "Password") {
  const raw = String(value || "");
  if (!raw) {
    return `${fieldLabel} is required.`;
  }
  if (raw.length < 6) {
    return `${fieldLabel} must be at least 6 characters long.`;
  }
  if (!/[A-Za-z]/.test(raw) || !/\d/.test(raw)) {
    return `${fieldLabel} must include at least one letter and one number.`;
  }
  return "";
}

function validateRegistrationInput(body) {
  const errors = {};
  const firstNameErr = validateNameField(body.firstName, "First name");
  const lastNameErr = validateNameField(body.lastName, "Last name");
  const emailErr = validateEmailField(body.email);
  const phoneErr = validatePhoneField(body.phone);
  const locationErr = validateLocationField(body.location);
  const passwordErr = validatePasswordField(body.password, "Password");

  if (firstNameErr) errors.firstName = firstNameErr;
  if (lastNameErr) errors.lastName = lastNameErr;
  if (emailErr) errors.email = emailErr;
  if (phoneErr) errors.phone = phoneErr;
  if (locationErr) errors.location = locationErr;
  if (passwordErr) errors.password = passwordErr;

  if (String(body.confirmPassword || "") !== String(body.password || "")) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    cleaned: {
      firstName: String(body.firstName || "").trim(),
      lastName: String(body.lastName || "").trim(),
      email: normalizeEmail(body.email),
      phone: normalizePhone(body.phone),
      location: String(body.location || "").trim(),
      password: String(body.password || ""),
    },
  };
}

function validateLoginInput(body) {
  const errors = {};
  const emailErr = validateEmailField(body.email);
  if (emailErr) errors.email = emailErr;
  if (!String(body.password || "")) {
    errors.password = "Password is required.";
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
    cleaned: {
      email: normalizeEmail(body.email),
      password: String(body.password || ""),
    },
  };
}

function validateOtpCode(otp) {
  const clean = String(otp || "").trim();
  if (!OTP_REGEX.test(clean)) {
    return { valid: false, error: "Please enter a valid 6-digit OTP code.", cleaned: clean };
  }
  return { valid: true, error: "", cleaned: clean };
}

function validateFeedbackInput(body) {
  const errors = {};
  const cleanName = String(body.name || "").trim();
  const cleanMessage = String(body.message || "").trim();
  const emailErr = validateEmailField(body.email);

  if (!cleanName || cleanName.length < 2) {
    errors.name = "Please enter your name (at least 2 characters).";
  } else if (cleanName.length > 120) {
    errors.name = "Name cannot exceed 120 characters.";
  }

  if (emailErr) {
    errors.email = emailErr;
  }

  if (!cleanMessage || cleanMessage.length < 3) {
    errors.message = "Please enter your feedback message (at least 3 characters).";
  } else if (cleanMessage.length > 2000) {
    errors.message = "Feedback message cannot exceed 2000 characters.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    cleaned: {
      name: cleanName,
      email: normalizeEmail(body.email),
      message: cleanMessage,
    },
  };
}

function normalizeRoleValue(requestedRole) {
  const rawRole = String(requestedRole || "")
    .trim()
    .toLowerCase();
  if (!rawRole || rawRole === "user" || rawRole === "student") {
    return "student";
  }
  if (rawRole === "admin") {
    return "admin";
  }
  return "";
}

function validateAdminCreateUserInput(body = {}) {
  const baseCheck = validateRegistrationInput(body);
  const errors = { ...baseCheck.errors };
  const role = normalizeRoleValue(body.role);

  if (!role) {
    errors.role = "Role must be either user (student) or admin.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    cleaned: {
      ...baseCheck.cleaned,
      role: role || "student",
    },
  };
}

function validateAdminRoleChange({
  targetUser,
  actingAdminId,
  requestedRole,
  adminCount,
}) {
  const rawRole = String(requestedRole || "")
    .trim()
    .toLowerCase();
  const nextRole = rawRole === "user" ? "student" : rawRole;
  if (nextRole !== "admin" && nextRole !== "student") {
    return {
      valid: false,
      status: 400,
      error: "Role must be either user (student) or admin.",
    };
  }

  if (!targetUser) {
    return { valid: false, status: 404, error: "User not found." };
  }

  const currentRole = targetUser.role === "admin" ? "admin" : "student";
  if (currentRole === nextRole) {
    return {
      valid: false,
      status: 400,
      error: `Account is already assigned the ${nextRole === "admin" ? "Admin" : "User"} role.`,
    };
  }

  if (targetUser.id === actingAdminId && nextRole !== "admin") {
    return {
      valid: false,
      status: 400,
      error: "You cannot change your own currently signed-in administrator role to User.",
    };
  }

  if (currentRole === "admin" && nextRole === "student" && Number(adminCount || 0) <= 1) {
    return {
      valid: false,
      status: 400,
      error: "At least one administrator account must remain active.",
    };
  }

  if (nextRole === "admin" && !targetUser.is_verified) {
    return {
      valid: false,
      status: 400,
      error: "This user must verify their email OTP before becoming an Admin.",
    };
  }

  if (nextRole === "admin" && targetUser.is_blocked) {
    return {
      valid: false,
      status: 400,
      error: "Please unblock this user first before changing their role to Admin.",
    };
  }

  return { valid: true, nextRole };
}

function validateAdminDeleteUser({ targetUser, actingAdminId, adminCount }) {
  if (!targetUser) {
    return { valid: false, status: 404, error: "User not found." };
  }

  if (targetUser.id === actingAdminId) {
    return {
      valid: false,
      status: 400,
      error: "You cannot delete your own currently signed-in administrator account.",
    };
  }

  if (targetUser.role === "admin" && Number(adminCount || 0) <= 1) {
    return {
      valid: false,
      status: 400,
      error: "At least one administrator account must remain active.",
    };
  }

  return { valid: true };
}

module.exports = {
  normalizeEmail,
  normalizePhone,
  validateEmailField,
  validatePasswordField,
  validateRegistrationInput,
  validateAdminCreateUserInput,
  validateLoginInput,
  validateOtpCode,
  validateFeedbackInput,
  validateAdminRoleChange,
  validateAdminDeleteUser,
};
