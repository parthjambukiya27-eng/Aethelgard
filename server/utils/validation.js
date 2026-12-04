// ============================================================================
// AUTH INPUT VALIDATION (/server/utils/validation.js)
// Enforces strict string types and formats to prevent malformed/injected input.
// ============================================================================
const USERNAME_REGEX = /^[a-zA-Z0-9_-]{3,24}$/;
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export function validateRegistrationInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, message: "Invalid request payload." };
  }

  const { username, email, password, confirmPassword } = body;
  const errors = {};

  if (typeof username !== "string") {
    errors.username = "Username must be a text string.";
  } else {
    const cleanUser = username.trim();
    if (!USERNAME_REGEX.test(cleanUser)) {
      errors.username = "Username must be 3-24 characters using letters, numbers, _ or -.";
    }
  }

  if (typeof email !== "string") {
    errors.email = "Email must be a text string.";
  } else {
    const cleanEmail = email.trim().toLowerCase();
    if (cleanEmail.length > 120 || !EMAIL_REGEX.test(cleanEmail)) {
      errors.email = "Enter a valid email address (max 120 characters).";
    }
  }

  if (typeof password !== "string") {
    errors.password = "Password must be a text string.";
  } else if (password.length < 8 || password.length > 128) {
    errors.password = "Password must be between 8 and 128 characters.";
  } else if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    errors.password = "Password must include at least one letter and one number.";
  }

  if (typeof confirmPassword !== "string" || confirmPassword !== password) {
    errors.confirmPassword = "Passwords do not match.";
  }

  const firstError = Object.values(errors)[0];
  if (firstError) {
    return { ok: false, message: firstError, errors };
  }

  const cleanUsername = username.trim();
  return {
    ok: true,
    data: {
      username: cleanUsername,
      usernameLower: cleanUsername.toLowerCase(),
      email: email.trim().toLowerCase(),
      password
    }
  };
}

export function validateLoginInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, message: "Invalid request payload." };
  }

  const { identifier, password } = body;
  if (typeof identifier !== "string" || typeof password !== "string") {
    return { ok: false, message: "Username/email and password are required." };
  }

  const cleanIdentifier = identifier.trim();
  if (cleanIdentifier.length < 3 || cleanIdentifier.length > 120) {
    return { ok: false, message: "Enter a valid username or email (3-120 characters)." };
  }

  if (password.length < 1 || password.length > 128) {
    return { ok: false, message: "Enter your password." };
  }

  return {
    ok: true,
    data: {
      identifier: cleanIdentifier,
      password
    }
  };
}
