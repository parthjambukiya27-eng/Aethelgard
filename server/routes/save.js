// ============================================================================
// PER-USER, PER-MODE CLOUD SAVE ROUTES (/server/routes/save.js)
// Enforces session auth, separate Story/Survival saves, and strict ownership.
// ============================================================================
import express from "express";
import rateLimit from "express-rate-limit";
import GameSave from "../models/GameSave.js";
import { getDatabaseStatus, isDatabaseConnected } from "../db.js";
import { validateGameSavePayload, normalizeGameMode } from "../utils/saveValidation.js";

function sanitizeSaveDoc(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === "function" ? doc.toObject() : doc;
  return {
    mode: plain.mode || "story",
    position: plain.position,
    health: plain.health,
    stamina: plain.stamina,
    inventory: plain.inventory,
    weapons: plain.weapons,
    rides: plain.rides,
    quests: plain.quests,
    world: plain.world,
    story: plain.story,
    survival: plain.survival,
    checkpointReason: plain.checkpointReason,
    savedAt: plain.savedAt
  };
}

export function createSaveRouter({
  SaveModel = GameSave,
  checkDbConnected = isDatabaseConnected,
  getDbStatus = getDatabaseStatus
} = {}) {
  const router = express.Router();

  const saveRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 35,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      ok: false,
      error: "Save rate limit reached. Saves happen at checkpoints and every few minutes."
    }
  });

  function requireAuth(req, res, next) {
    const sessionUser = req.session && req.session.user;
    if (!sessionUser || typeof sessionUser.id !== "string" || !sessionUser.id) {
      return res.status(401).json({
        ok: false,
        error: "Authentication required. Please log in to save or load your progress."
      });
    }
    return next();
  }

  function requireDatabase(req, res, next) {
    if (!checkDbConnected()) {
      const status = getDbStatus();
      return res.status(503).json({
        ok: false,
        error: status.configured
          ? "MongoDB Atlas is temporarily unavailable."
          : "MongoDB Atlas is not configured in .env yet."
      });
    }
    return next();
  }

  function rejectCrossUserAccess(req, res, next) {
    const ownerId = req.session.user.id;
    const requestedIds = [
      req.query && req.query.userId,
      req.body && req.body.userId,
      req.body && req.body.ownerId
    ].filter((v) => v !== undefined && v !== null);

    for (const candidate of requestedIds) {
      if (String(candidate) !== String(ownerId)) {
        return res.status(403).json({
          ok: false,
          error: "Forbidden: you can only read or modify your own saved data."
        });
      }
    }
    return next();
  }

  // Block any parameterized /api/save/:targetUserId access targeting another user
  router.all("/:targetUserId", requireAuth, (req, res) => {
    const ownerId = req.session.user.id;
    if (String(req.params.targetUserId) !== String(ownerId)) {
      return res.status(403).json({
        ok: false,
        error: "Forbidden: you can only access your own saved data."
      });
    }
    return res.status(400).json({
      ok: false,
      error: "Use /api/save directly; your account is identified from your session cookie."
    });
  });

  // GET /api/save — read ONLY the logged-in user's save(s), isolated per mode
  router.get("/", saveRateLimiter, requireAuth, rejectCrossUserAccess, requireDatabase, async (req, res) => {
    try {
      const ownerId = req.session.user.id;
      const requestedMode = req.query && req.query.mode !== undefined ? normalizeGameMode(req.query.mode) : null;

      if (req.query && req.query.mode !== undefined && !requestedMode) {
        return res.status(400).json({
          ok: false,
          error: "Invalid mode query parameter. Expected 'story' or 'survival'."
        });
      }

      const docs = await SaveModel.find({ userId: ownerId });
      const byMode = { story: null, survival: null };

      for (const doc of docs) {
        if (String(doc.userId) !== String(ownerId)) {
          return res.status(403).json({ ok: false, error: "Forbidden: ownership check failed." });
        }
        const m = doc.mode === "survival" ? "survival" : "story";
        byMode[m] = sanitizeSaveDoc(doc);
      }

      const modesSummary = {
        story: {
          hasSave: Boolean(byMode.story),
          savedAt: byMode.story ? byMode.story.savedAt : null,
          chapter: byMode.story && byMode.story.story ? byMode.story.story.chapter : 1
        },
        survival: {
          hasSave: Boolean(byMode.survival),
          savedAt: byMode.survival ? byMode.survival.savedAt : null,
          daysSurvived: byMode.survival && byMode.survival.survival ? byMode.survival.survival.daysSurvived : 0
        }
      };

      const activeMode = requestedMode || "story";
      const activeSave = byMode[activeMode];

      return res.json({
        ok: true,
        mode: requestedMode,
        hasSave: requestedMode ? Boolean(activeSave) : (Boolean(byMode.story) || Boolean(byMode.survival)),
        save: requestedMode ? activeSave : null,
        modes: modesSummary
      });
    } catch (err) {
      console.error("[Save Load Error]", err);
      return res.status(500).json({ ok: false, error: "Failed to load saved game." });
    }
  });

  // PUT /api/save (and POST alias) — save ONLY the logged-in user's data for the chosen mode
  async function handleUpsertSave(req, res) {
    try {
      const ownerId = req.session.user.id;
      const check = validateGameSavePayload(req.body);
      if (!check.ok) {
        return res.status(400).json({ ok: false, error: check.error });
      }

      const mode = check.data.mode;
      const existing = await SaveModel.findOne({ userId: ownerId, mode });
      if (existing && String(existing.userId) !== String(ownerId)) {
        return res.status(403).json({
          ok: false,
          error: "Forbidden: ownership check failed."
        });
      }

      const updateFields = {
        ...check.data,
        userId: ownerId,
        mode,
        savedAt: new Date()
      };

      const saved = await SaveModel.findOneAndUpdate(
        { userId: ownerId, mode },
        { $set: updateFields },
        { returnDocument: "after", upsert: true, runValidators: true }
      );

      if (saved && String(saved.userId) !== String(ownerId)) {
        return res.status(403).json({
          ok: false,
          error: "Forbidden: ownership check failed."
        });
      }

      return res.json({
        ok: true,
        mode,
        save: sanitizeSaveDoc(saved)
      });
    } catch (err) {
      console.error("[Save Write Error]", err);
      return res.status(500).json({ ok: false, error: "Failed to save game progress." });
    }
  }

  router.put("/", saveRateLimiter, requireAuth, rejectCrossUserAccess, requireDatabase, handleUpsertSave);
  router.post("/", saveRateLimiter, requireAuth, rejectCrossUserAccess, requireDatabase, handleUpsertSave);

  // DELETE /api/save?mode=story|survival — delete ONLY the logged-in user's save for that mode
  router.delete("/", saveRateLimiter, requireAuth, rejectCrossUserAccess, requireDatabase, async (req, res) => {
    try {
      const ownerId = req.session.user.id;
      const rawMode = (req.query && req.query.mode) || (req.body && req.body.mode);
      const mode = rawMode !== undefined ? normalizeGameMode(rawMode) : "story";

      if (!mode) {
        return res.status(400).json({
          ok: false,
          error: "Invalid mode. Expected 'story' or 'survival'."
        });
      }

      const existing = await SaveModel.findOne({ userId: ownerId, mode });
      if (existing && String(existing.userId) !== String(ownerId)) {
        return res.status(403).json({
          ok: false,
          error: "Forbidden: ownership check failed."
        });
      }

      const result = await SaveModel.deleteOne({ userId: ownerId, mode });
      return res.json({
        ok: true,
        mode,
        deletedCount: result && typeof result.deletedCount === "number" ? result.deletedCount : 0
      });
    } catch (err) {
      console.error("[Save Delete Error]", err);
      return res.status(500).json({ ok: false, error: "Failed to clear saved game." });
    }
  });

  return router;
}

export default createSaveRouter();
