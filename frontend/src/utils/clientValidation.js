const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAME_REGEX = /^[A-Za-z][A-Za-z\s'.-]{1,78}$/;

export function validateEmailValue(email) {
  const clean = String(email || "").trim().toLowerCase();
  if (!clean) {
    return "Email address is required.";
  }
  if (!EMAIL_REGEX.test(clean)) {
    return "Please enter a valid email address.";
  }
  return "";
}

export function validatePasswordValue(password, label = "Password") {
  const raw = String(password || "");
  if (!raw) {
    return `${label} is required.`;
  }
  if (raw.length < 6) {
    return `${label} must be at least 6 characters long.`;
  }
  if (!/[A-Za-z]/.test(raw) || !/\d/.test(raw)) {
    return `${label} must include at least one letter and one number.`;
  }
  return "";
}

export function validateRegisterForm(values) {
  const errors = {};

  const first = String(values.firstName || "").trim();
  if (!first) {
    errors.firstName = "First name is required.";
  } else if (first.length < 2 || !NAME_REGEX.test(first)) {
    errors.firstName = "Enter a valid first name using letters only.";
  }

  const last = String(values.lastName || "").trim();
  if (!last) {
    errors.lastName = "Last name is required.";
  } else if (last.length < 2 || !NAME_REGEX.test(last)) {
    errors.lastName = "Enter a valid last name using letters only.";
  }

  const emailErr = validateEmailValue(values.email);
  if (emailErr) {
    errors.email = emailErr;
  }

  const phoneDigits = String(values.phone || "").replace(/\D/g, "");
  if (!phoneDigits) {
    errors.phone = "Phone number is required.";
  } else if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    errors.phone = "Enter a valid 10 to 15 digit phone number.";
  }

  const loc = String(values.location || "").trim();
  if (!loc) {
    errors.location = "City or state location is required.";
  } else if (loc.length < 2) {
    errors.location = "Location must be at least 2 characters.";
  }

  const pwdErr = validatePasswordValue(values.password, "Password");
  if (pwdErr) {
    errors.password = pwdErr;
  }

  if (String(values.confirmPassword || "") !== String(values.password || "")) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return errors;
}

export function validateLoginForm(values) {
  const errors = {};
  const emailErr = validateEmailValue(values.email);
  if (emailErr) {
    errors.email = emailErr;
  }
  if (!String(values.password || "")) {
    errors.password = "Password is required.";
  }
  return errors;
}
