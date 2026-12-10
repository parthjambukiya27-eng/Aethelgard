// ============================================================================
// SERVER-AUTHORITATIVE HIDDEN DISCOVERY ROUTES (/server/routes/discoveries.js)
// Validates puzzle solutions, breakable walls, night-only bosses, map
// fragments & 3-key dungeon chests so finds cannot be forged by the client.
// ============================================================================
import express from "express";
import rateLimit from "express-rate-limit";
import DiscoveryLog from "../models/DiscoveryLog.js";
import { isDatabaseConnected, getDatabaseStatus } from "../db.js";
import {
  SECRET_DISCOVERY_RULES,
  VALID_HIDDEN_WEAPON_IDS,
  VALID_HIDDEN_SPELL_IDS
} from "../../client/js/hiddenRelics.js";

const VALID_WEAPON_SET = new Set(VALID_HIDDEN_WEAPON_IDS);
const VALID_SPELL_SET = new Set(VALID_HIDDEN_SPELL_IDS);

export function sanitizeDiscoveryDoc(doc) {
  if (!doc) {
    return {
      weapons: [],
      spells: [],
      secretsClaimed: [],
      triVaultKeys: [],
      mapFragments: []
    };
  }
  const obj = typeof doc.toObject === "function" ? doc.toObject() : doc;
  const filterArr = (arr, allow) => {
    const out = [];
    if (Array.isArray(arr)) {
      for (const item of arr) {
        if (typeof item === "string" && (!allow || allow.has(item)) && !out.includes(item)) {
          out.push(item);
        }
      }
    }
    return out;
  };
  return {
    weapons: filterArr(obj.weapons, VALID_WEAPON_SET),
    spells: filterArr(obj.spells, VALID_SPELL_SET),
    secretsClaimed: filterArr(obj.secretsClaimed, null),
    triVaultKeys: filterArr(obj.triVaultKeys, null),
    mapFragments: filterArr(obj.mapFragments, null)
  };
}

export function verifyDiscoveryProof(rule, proof, existingState) {
  if (!rule || !proof || typeof proof !== "object" || Array.isArray(proof)) {
    return { ok: false, error: "Invalid discovery proof payload." };
  }
  const px = typeof proof.x === "number" && Number.isFinite(proof.x) ? proof.x : null;
  const pz = typeof proof.z === "number" && Number.isFinite(proof.z) ? proof.z : null;

  function withinOverworldLoc(loc) {
    if (px === null || pz === null) return false;
    return Math.hypot(px - loc.x, pz - loc.z) <= (loc.radius || 18);
  }

  if (rule.kind === "breakable_wall") {
    if (proof.wallBroken !== true) {
      return { ok: false, error: "Cracked wall has not been shattered." };
    }
    if (rule.location.scope === "overworld") {
      if (!withinOverworldLoc(rule.location)) {
        return { ok: false, error: "Player coordinates do not match cracked wall location." };
      }
    } else if (proof.dungeonType !== rule.location.scope) {
      return { ok: false, error: "Wrong dungeon for this breakable wall secret." };
    }
    return { ok: true };
  }

  if (rule.kind === "torch_order") {
    if (!withinOverworldLoc(rule.location)) {
      return { ok: false, error: "Must solve the torch ring at its ancient shrine." };
    }
    if (!Array.isArray(proof.sequence) || proof.sequence.length !== rule.expectedOrder.length) {
      return { ok: false, error: "Torch sequence length does not match puzzle." };
    }
    for (let i = 0; i < rule.expectedOrder.length; i++) {
      if (proof.sequence[i] !== rule.expectedOrder[i]) {
        return { ok: false, error: "Torches were not lit in the required order." };
      }
    }
    return { ok: true };
  }

  if (rule.kind === "night_boss") {
    if (proof.bossDefeated !== true) {
      return { ok: false, error: "Night boss defeat was not verified." };
    }
    const tod = typeof proof.timeOfDay === "number" && Number.isFinite(proof.timeOfDay) ? proof.timeOfDay : 0.5;
    if (!(tod < 0.23 || tod > 0.77)) {
      return { ok: false, error: "Night bosses only manifest between dusk and dawn." };
    }
    if (!withinOverworldLoc(rule.location)) {
      return { ok: false, error: "Player is too far from the night boss lair." };
    }
    return { ok: true };
  }

  if (rule.kind === "map_fragment") {
    if (proof.acquired !== true || proof.dungeonType !== rule.location.scope) {
      return { ok: false, error: "Map fragment must be recovered inside its matching dungeon." };
    }
    return { ok: true };
  }

  if (rule.kind === "hidden_gate_clear") {
    const frags = (existingState && Array.isArray(existingState.mapFragments)) ? existingState.mapFragments : [];
    if (!frags.includes(rule.requiresFragment)) {
      return { ok: false, error: "Hidden gate cannot be claimed without first recovering its Map Fragment." };
    }
    if (proof.cleared !== true || proof.dungeonId !== rule.id) {
      return { ok: false, error: "Hidden gate vault must be cleared before claiming rewards." };
    }
    return { ok: true };
  }

  if (rule.kind === "tri_key") {
    if (proof.pickedUp !== true || proof.dungeonType !== rule.location.scope) {
      return { ok: false, error: "Dungeon Vault Key must be recovered inside its dungeon." };
    }
    return { ok: true };
  }

  if (rule.kind === "tri_chest") {
    if (!withinOverworldLoc(rule.location)) {
      return { ok: false, error: "Must stand at the Tri-Key Sovereign Chest shrine." };
    }
    const ownedKeys = (existingState && Array.isArray(existingState.triVaultKeys)) ? existingState.triVaultKeys : [];
    for (const reqKey of rule.requiredKeys) {
      if (!ownedKeys.includes(reqKey)) {
        return { ok: false, error: "Missing one or more required dungeon keys (" + reqKey + ")." };
      }
    }
    return { ok: true };
  }

  if (rule.kind === "dungeon_secret") {
    if (proof.claimed !== true || proof.dungeonType !== rule.location.scope) {
      return { ok: false, error: "Secret relic must be claimed inside its dungeon." };
    }
    return { ok: true };
  }

  return { ok: false, error: "Unsupported discovery rule." };
}

export function createDiscoveriesRouter({
  DiscoveryModel = DiscoveryLog,
  checkDbConnected = isDatabaseConnected,
  getDbStatus = getDatabaseStatus
} = {}) {
  const router = express.Router();

  const limiter = rateLimit({
    windowMs: 60 * 1000,
    max: 45,
    standardHeaders: true,
    legacyHeaders: false,
    message: { ok: false, error: "Too many discovery requests. Please wait." }
  });

  function requireAuth(req, res, next) {
    const sessionUser = req.session && req.session.user;
    if (!sessionUser || typeof sessionUser.id !== "string" || !sessionUser.id) {
      return res.status(401).json({ ok: false, error: "Log in to view or record hidden discoveries." });
    }
    return next();
  }

  function requireDatabase(req, res, next) {
    if (!checkDbConnected()) {
      const status = getDbStatus();
      return res.status(503).json({
        ok: false,
        error: status.configured ? "MongoDB Atlas is temporarily unavailable." : "MongoDB Atlas not configured."
      });
    }
    return next();
  }

  router.get("/", limiter, requireAuth, requireDatabase, async (req, res) => {
    try {
      const ownerId = req.session.user.id;
      const doc = await DiscoveryModel.findOne({ userId: ownerId });
      return res.json({
        ok: true,
        discoveries: sanitizeDiscoveryDoc(doc)
      });
    } catch (err) {
      console.error("[Discoveries Read Error]", err);
      return res.status(500).json({ ok: false, error: "Failed to read discoveries." });
    }
  });

  router.post("/claim", limiter, requireAuth, requireDatabase, async (req, res) => {
    try {
      const ownerId = req.session.user.id;
      const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : null;
      if (!body) {
        return res.status(400).json({ ok: false, error: "Invalid request body." });
      }
      if ((body.userId && String(body.userId) !== String(ownerId)) || (body.ownerId && String(body.ownerId) !== String(ownerId))) {
        return res.status(403).json({ ok: false, error: "Forbidden: cannot claim discoveries for another user." });
      }

      const secretId = typeof body.secretId === "string" ? body.secretId.trim() : "";
      const rule = SECRET_DISCOVERY_RULES[secretId];
      if (!rule) {
        return res.status(400).json({ ok: false, error: "Unknown hidden secret ID." });
      }

      const existing = await DiscoveryModel.findOne({ userId: ownerId });
      const current = sanitizeDiscoveryDoc(existing);
      const proofCheck = verifyDiscoveryProof(rule, body.proof, current);
      if (!proofCheck.ok) {
        return res.status(403).json({ ok: false, error: proofCheck.error });
      }

      const nextWeapons = current.weapons.slice();
      for (const w of (rule.weapons || [])) {
        if (VALID_WEAPON_SET.has(w) && !nextWeapons.includes(w)) nextWeapons.push(w);
      }
      const nextSpells = current.spells.slice();
      for (const s of (rule.spells || [])) {
        if (VALID_SPELL_SET.has(s) && !nextSpells.includes(s)) nextSpells.push(s);
      }
      const nextSecrets = current.secretsClaimed.slice();
      const alreadyClaimed = nextSecrets.includes(secretId);
      if (!alreadyClaimed) nextSecrets.push(secretId);

      const nextTriKeys = current.triVaultKeys.slice();
      if (rule.kind === "tri_key" && rule.keyId && !nextTriKeys.includes(rule.keyId)) {
        nextTriKeys.push(rule.keyId);
      }

      const nextMapFrags = current.mapFragments.slice();
      if (rule.kind === "map_fragment" && rule.fragmentId && !nextMapFrags.includes(rule.fragmentId)) {
        nextMapFrags.push(rule.fragmentId);
      }

      const update = {
        $set: {
          userId: ownerId,
          weapons: nextWeapons,
          spells: nextSpells,
          secretsClaimed: nextSecrets,
          triVaultKeys: nextTriKeys,
          mapFragments: nextMapFrags
        }
      };
      if (!alreadyClaimed) {
        update.$push = {
          history: { secretId: rule.id, kind: rule.kind, claimedAt: new Date() }
        };
      }

      const saved = await DiscoveryModel.findOneAndUpdate(
        { userId: ownerId },
        update,
        { returnDocument: "after", upsert: true, runValidators: true }
      );

      return res.json({
        ok: true,
        alreadyClaimed,
        newlyUnlockedWeapons: rule.weapons || [],
        newlyUnlockedSpells: rule.spells || [],
        discoveries: sanitizeDiscoveryDoc(saved)
      });
    } catch (err) {
      console.error("[Discovery Claim Error]", err);
      return res.status(500).json({ ok: false, error: "Failed to record hidden discovery." });
    }
  });

  return router;
}

export default createDiscoveriesRouter();
