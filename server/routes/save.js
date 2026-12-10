// ============================================================================
// PER-USER, PER-MODE CLOUD SAVE ROUTES (/server/routes/save.js)
// Enforces session auth, separate Story/Survival saves, and strict ownership.
// ============================================================================
import express from "express";
import rateLimit from "express-rate-limit";
import GameSave from "../models/GameSave.js";
import DiscoveryLog from "../models/DiscoveryLog.js";
import { sanitizeDiscoveryDoc } from "./discoveries.js";
import { getDatabaseStatus, isDatabaseConnected } from "../db.js";
import {
  validateGameSavePayload,
  normalizeGameMode,
  applyServerOwnershipToSave
} from "../utils/saveValidation.js";
import { computeSurvivalLevel, resolveOwnedCatalogItems } from "../../client/js/catalog.js";

function sanitizeSaveDoc(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
  const mode = plain.mode === "survival" ? "survival" : "story";
  const story = plain.story ? { ...plain.story } : { chapter: 1, unlockedWeapons: ["sword"], unlockedSpells: [], unlockedMounts: [], bossesDefeated: [], seenCutscenes: [] };
  const survival = plain.survival ? { ...plain.survival } : { level: 1, hunger: 100, rations: 2, daysSurvived: 0, nightKills: 0, campStructures: [] };
  const world = plain.world || { storyPart: 1, enemiesDefeated: 0 };

  const survivalLevel = computeSurvivalLevel({
    daysSurvived: survival.daysSurvived,
    nightKills: survival.nightKills,
    enemiesDefeated: world.enemiesDefeated,
    savedLevel: survival.level
  });
  survival.level = survivalLevel;

  const prevOwn = plain.ownership || {};
  const ownership = resolveOwnedCatalogItems({
    mode,
    storyChapter: story.chapter || world.storyPart || 1,
    survivalLevel,
    legacyWeapons: [...(story.unlockedWeapons || []), ...(prevOwn.weapons || [])],
    legacySpells: [...(story.unlockedSpells || []), ...(prevOwn.spells || [])],
    legacyVehicles: [...(story.unlockedMounts || []), ...(prevOwn.vehicles || [])]
  });

  story.unlockedWeapons = ownership.weapons.slice();
  story.unlockedSpells = ownership.spells.slice();
  story.unlockedMounts = ownership.vehicles.slice();

  const rawWeapons = plain.weapons || {};
  const rawWeaponLvls = rawWeapons.levels || {};
  const weapons = {
    active: ownership.weapons.includes(rawWeapons.active) ? rawWeapons.active : (ownership.weapons[0] || "sword"),
    hasSpear: typeof rawWeapons.hasSpear === "boolean" ? rawWeapons.hasSpear : true,
    levels: {
      sword: Number(rawWeaponLvls.sword) || 1,
      bow: Number(rawWeaponLvls.bow) || 1,
      spear: Number(rawWeaponLvls.spear) || 1,
      dualswords: Number(rawWeaponLvls.dualswords) || 1,
      axe: Number(rawWeaponLvls.axe) || 1,
      hammer: Number(rawWeaponLvls.hammer) || 1
    }
  };

  const rawSpells = plain.spells || {};
  const rawSpellLvls = rawSpells.levels || {};
  const spells = {
    active: ownership.spells.includes(rawSpells.active) ? rawSpells.active : (ownership.spells[0] || "fireball"),
    levels: {
      fireball: Number(rawSpellLvls.fireball) || 1,
      freeze: Number(rawSpellLvls.freeze) || 1,
      lightning: Number(rawSpellLvls.lightning) || 1,
      heal: Number(rawSpellLvls.heal) || 1,
      shield: Number(rawSpellLvls.shield) || 1,
      dash: Number(rawSpellLvls.dash) || 1
    }
  };

  return {
    mode,
    position: plain.position,
    health: plain.health,
    stamina: plain.stamina,
    mana: typeof plain.mana === "number" ? plain.mana : 100,
    inventory: plain.inventory,
    weapons,
    spells,
    rides: plain.rides,
    quests: plain.quests,
    world: plain.world,
    story,
    survival,
    ownership,
    oath: plain.oath || {
      rank: 1,
      xp: 0,
      embers: 1,
      unlockedEchoKinds: ["sentinel"],
      activeEchoLoadout: ["sentinel"],
      allyStats: {},
      allyCommand: "follow",
      bindPity: {},
      veiledClears: 0
    },
    dungeonLog: plain.dungeonLog || { foundIds: [], clearedCounts: {}, bestTimes: {} },
    hiddenGear: plain.hiddenGear || { weapon: "", spell: "" },
    checkpointReason: plain.checkpointReason,
    savedAt: plain.savedAt
  };
}

export function createSaveRouter({
  SaveModel = GameSave,
  DiscoveryModel = DiscoveryLog,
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

  // GET /api/save/ownership?mode=story|survival — server-authoritative owned items
  router.get("/ownership", saveRateLimiter, requireAuth, requireDatabase, async (req, res) => {
    try {
      const ownerId = req.session.user.id;
      const mode = normalizeGameMode(req.query && req.query.mode) || "story";
      const existing = await SaveModel.findOne({ userId: ownerId, mode });
      if (existing) {
        const sanitized = sanitizeSaveDoc(existing);
        return res.json({
          ok: true,
          mode,
          survivalLevel: sanitized.survival.level,
          storyChapter: sanitized.story.chapter,
          ownership: sanitized.ownership
        });
      }
      const starterOwnership = resolveOwnedCatalogItems({ mode, storyChapter: 1, survivalLevel: 1 });
      return res.json({
        ok: true,
        mode,
        survivalLevel: 1,
        storyChapter: 1,
        ownership: starterOwnership
      });
    } catch (err) {
      console.error("[Ownership Read Error]", err);
      return res.status(500).json({ ok: false, error: "Failed to resolve item ownership." });
    }
  });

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

      let verifiedDisc = { weapons: [], spells: [] };
      const usingMockSaveOnly = SaveModel !== GameSave && DiscoveryModel === DiscoveryLog;
      if (!usingMockSaveOnly && DiscoveryModel && typeof DiscoveryModel.findOne === "function") {
        try {
          const discDoc = await DiscoveryModel.findOne({ userId: ownerId });
          verifiedDisc = sanitizeDiscoveryDoc(discDoc);
        } catch (discErr) {
          if (discErr && discErr.name === "CastError") {
            verifiedDisc = { weapons: [], spells: [] };
          } else {
            throw discErr;
          }
        }
      }
      const ownedPayload = applyServerOwnershipToSave(check.data, existing, verifiedDisc);
      const updateFields = {
        ...ownedPayload,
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
