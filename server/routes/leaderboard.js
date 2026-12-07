// ============================================================================
// ENDLESS TRIAL LEADERBOARD ROUTES (/server/routes/leaderboard.js)
// GET /api/leaderboard/trial   -> top 20 Endless Trial scores
// POST /api/leaderboard/trial  -> authenticated submission (with DB fallback)
// ============================================================================
import express from "express";
import rateLimit from "express-rate-limit";
import TrialScore from "../models/TrialScore.js";
import { getDatabaseStatus } from "../db.js";

const router = express.Router();
const memoryScores = [];

const submitLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: "Too many leaderboard submissions. Wait a moment." }
});

function sanitizeInt(val, min, max, fallback) {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}

router.get("/trial", async (_req, res) => {
  try {
    const dbStatus = getDatabaseStatus();
    if (dbStatus.connected) {
      const rows = await TrialScore.find({})
        .sort({ score: -1, wave: -1, createdAt: 1 })
        .limit(20)
        .select("username score wave kills oathRank durationSec createdAt")
        .lean();
      return res.json({ ok: true, entries: rows });
    }
    const sorted = memoryScores
      .slice()
      .sort((a, b) => (b.score - a.score) || (b.wave - a.wave))
      .slice(0, 20);
    return res.json({ ok: true, entries: sorted });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Failed to load Endless Trial leaderboard." });
  }
});

router.post("/trial", submitLimiter, async (req, res) => {
  if (!req.session || !req.session.user || !req.session.user.id) {
    return res.status(401).json({ ok: false, error: "Log in to submit your Endless Trial score." });
  }
  const body = req.body && typeof req.body === "object" ? req.body : null;
  if (!body) {
    return res.status(400).json({ ok: false, error: "Invalid leaderboard payload." });
  }

  const wave = sanitizeInt(body.wave, 1, 9999, 1);
  const kills = sanitizeInt(body.kills, 0, 999999, 0);
  const score = sanitizeInt(body.score, 0, 99999999, 0);
  const oathRank = sanitizeInt(body.oathRank, 1, 20, 1);
  const durationSec = sanitizeInt(body.durationSec, 0, 86400, 0);
  const username = String(req.session.user.username || "Adventurer").slice(0, 32);

  const entry = {
    username,
    score,
    wave,
    kills,
    oathRank,
    durationSec,
    createdAt: new Date().toISOString()
  };

  try {
    const dbStatus = getDatabaseStatus();
    if (dbStatus.connected) {
      await TrialScore.create({
        userId: req.session.user.id,
        username,
        score,
        wave,
        kills,
        oathRank,
        durationSec
      });
    } else {
      memoryScores.push(entry);
      if (memoryScores.length > 50) {
        memoryScores.sort((a, b) => b.score - a.score);
        memoryScores.length = 50;
      }
    }
    return res.status(201).json({ ok: true, entry });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Could not save Endless Trial score." });
  }
});

export default router;
