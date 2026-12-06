// ============================================================================
// AUTHENTICATION ROUTES (/server/routes/auth.js)
// Register, login, logout, and session check with bcrypt + rate limiting.
// ============================================================================
import express from "express";
import bcrypt from "bcrypt";
import rateLimit from "express-rate-limit";
import User from "../models/User.js";
import { getDatabaseStatus, isDatabaseConnected } from "../db.js";
import { touchUserPresence } from "../presence.js";
import { validateRegistrationInput, validateLoginInput } from "../utils/validation.js";

const router = express.Router();

const BCRYPT_ROUNDS = 12;
const MAX_ACCOUNT_FAILURES = 5;
const ACCOUNT_LOCK_MS = 15 * 60 * 1000;
export const SESSION_COOKIE_NAME = "aethelgard.sid";

// Pre-computed dummy hash timing parity? Using a static valid bcrypt cost-12 comparison
// keeps non-existent account checks close in timing without revealing user existence.
const DUMMY_PASSWORD_HASH = "$2b$12$CwTycUXWue0Thq9StjUM0uJ8uT8hM8Q4z9e4oE5gL9j6f9V2B9uS.";

// Limit repeated login attempts by IP (only counts failed attempts)
const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    error: "Too many failed login attempts from this IP. Please wait 15 minutes and try again."
  }
});

// Limit repeated registration spam
const registerRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    error: "Too many registration attempts. Please try again later."
  }
});

function requireDatabase(req, res, next) {
  if (!isDatabaseConnected()) {
    const status = getDatabaseStatus();
    return res.status(503).json({
      ok: false,
      error: status.configured
        ? "Database is temporarily unavailable. Check your MongoDB Atlas network access and connection string."
        : "MongoDB Atlas is not configured yet. Add your MONGODB_URI in .env and restart the server."
    });
  }
  return next();
}

function regenerateAndSaveSession(req, userPayload) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((regenErr) => {
      if (regenErr) return reject(regenErr);
      req.session.user = userPayload;
      req.session.save((saveErr) => {
        if (saveErr) return reject(saveErr);
        return resolve();
      });
    });
  });
}

// GET /api/auth/me — current authenticated user + DB status
router.get("/me", (req, res) => {
  const status = getDatabaseStatus();
  const rawUser = req.session && req.session.user ? req.session.user : null;
  const user = rawUser ? { id: String(rawUser.id), username: String(rawUser.username) } : null;
  if (user) {
    touchUserPresence(user.id);
  }
  res.json({
    ok: true,
    authenticated: Boolean(user),
    dbConnected: status.connected,
    dbConfigured: status.configured,
    user
  });
});

// POST /api/auth/register — create account with bcrypt password hash
router.post("/register", registerRateLimiter, requireDatabase, async (req, res) => {
  try {
    const check = validateRegistrationInput(req.body);
    if (!check.ok) {
      return res.status(400).json({ ok: false, error: check.message, errors: check.errors });
    }

    const { username, usernameLower, email, password } = check.data;

    const existing = await User.findOne({
      $or: [{ email }, { usernameLower }]
    }).lean();

    if (existing) {
      const conflictField = existing.email === email ? "Email" : "Username";
      return res.status(409).json({
        ok: false,
        error: `${conflictField} is already registered. Please choose another or log in.`
      });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const createdUser = await User.create({
      username,
      usernameLower,
      email,
      passwordHash,
      lastLoginAt: new Date()
    });

    const sessionUser = {
      id: createdUser._id.toString(),
      username: createdUser.username
    };

    await regenerateAndSaveSession(req, sessionUser);

    return res.status(201).json({
      ok: true,
      message: "Account created successfully.",
      user: sessionUser
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({
        ok: false,
        error: "An account with that username or email already exists."
      });
    }
    console.error("[Auth Register Error]", err);
    return res.status(500).json({ ok: false, error: "Server error while registering account." });
  }
});

// POST /api/auth/login — verify credentials with bcrypt & per-account lockout
router.post("/login", loginRateLimiter, requireDatabase, async (req, res) => {
  try {
    const check = validateLoginInput(req.body);
    if (!check.ok) {
      return res.status(400).json({ ok: false, error: check.message });
    }

    const { identifier, password } = check.data;
    const lowered = identifier.toLowerCase();
    const query = identifier.includes("@")
      ? { email: lowered }
      : { usernameLower: lowered };

    const user = await User.findOne(query).select("+passwordHash");

    if (!user) {
      await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
      return res.status(401).json({
        ok: false,
        error: "Invalid username/email or password."
      });
    }

    if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
      const minsLeft = Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000);
      return res.status(423).json({
        ok: false,
        error: `Account temporarily locked due to repeated failed attempts. Try again in ${minsLeft} minute(s).`
      });
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      const updated = await User.findOneAndUpdate(
        { _id: user._id },
        { $inc: { failedLoginAttempts: 1 } },
        { returnDocument: "after" }
      );
      if (updated && updated.failedLoginAttempts >= MAX_ACCOUNT_FAILURES) {
        await User.updateOne(
          { _id: user._id },
          { $set: { lockUntil: new Date(Date.now() + ACCOUNT_LOCK_MS), failedLoginAttempts: 0 } }
        );
        return res.status(423).json({
          ok: false,
          error: "Too many wrong passwords. This account is locked for 15 minutes."
        });
      }
      return res.status(401).json({
        ok: false,
        error: "Invalid username/email or password."
      });
    }

    await User.updateOne(
      { _id: user._id },
      { $set: { failedLoginAttempts: 0, lockUntil: null, lastLoginAt: new Date() } }
    );

    const sessionUser = {
      id: user._id.toString(),
      username: user.username
    };

    await regenerateAndSaveSession(req, sessionUser);

    return res.json({
      ok: true,
      message: "Signed in successfully.",
      user: sessionUser
    });
  } catch (err) {
    console.error("[Auth Login Error]", err);
    return res.status(500).json({ ok: false, error: "Server error while signing in." });
  }
});

// POST /api/auth/logout — destroy session and clear session cookie
router.post("/logout", (req, res) => {
  const isSecure = process.env.COOKIE_SECURE === "true" || process.env.NODE_ENV === "production";
  const clearOpts = {
    path: "/",
    httpOnly: true,
    sameSite: isSecure ? "none" : "lax",
    secure: isSecure
  };

  if (!req.session) {
    res.clearCookie(SESSION_COOKIE_NAME, clearOpts);
    return res.json({ ok: true, message: "Signed out." });
  }

  req.session.destroy((err) => {
    res.clearCookie(SESSION_COOKIE_NAME, clearOpts);
    if (err) {
      console.error("[Auth Logout Error]", err);
      return res.status(500).json({ ok: false, error: "Failed to sign out cleanly." });
    }
    return res.json({ ok: true, message: "Signed out successfully." });
  });
});

export default router;
