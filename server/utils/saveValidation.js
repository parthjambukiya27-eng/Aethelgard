// ============================================================================
// GAME SAVE VALIDATOR (/server/utils/saveValidation.js)
// Strictly validates & normalizes per-user, per-mode game save payloads.
// ============================================================================
export const VALID_GAME_MODES = new Set(["story", "survival"]);
const VALID_WEAPONS = new Set(["sword", "bow", "spear", "dualswords"]);
const VALID_MOUNTS = new Set(["horse", "chariot", "bird"]);
const VALID_RIDES = new Set(["foot", "horse", "chariot", "bird"]);
const VALID_QUEST_STATES = new Set(["available", "active", "completed"]);
const VALID_BOSSES = new Set(["forest_stalker", "desert_brute", "mountain_brute", "malakor"]);
const VALID_CAMP_KINDS = new Set(["campfire", "tent", "palisade", "watchtower"]);
const VALID_REASONS = new Set([
  "manual",
  "autosave",
  "quest_accepted",
  "quest_completed",
  "story_chapter",
  "weapon_upgrade",
  "boss_defeated",
  "region_checkpoint",
  "camp_built"
]);

function isPlainObject(val) {
  return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}

function clampNum(val, min, max, fallback) {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

function clampInt(val, min, max, fallback) {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function parsePoint(raw, required) {
  if (raw === null || raw === undefined) {
    return required ? null : null;
  }
  if (!isPlainObject(raw)) return null;
  if (
    typeof raw.x !== "number" || !Number.isFinite(raw.x) ||
    typeof raw.y !== "number" || !Number.isFinite(raw.y) ||
    typeof raw.z !== "number" || !Number.isFinite(raw.z)
  ) {
    return null;
  }
  return {
    x: clampNum(raw.x, -260, 260, 0),
    y: clampNum(raw.y, -20, 120, 0),
    z: clampNum(raw.z, -260, 260, 0),
    yaw: clampNum(raw.yaw, -100, 100, 0)
  };
}

function filterStringSet(arr, allowedSet, ensureItem) {
  const out = [];
  if (Array.isArray(arr)) {
    for (const item of arr) {
      if (typeof item === "string" && allowedSet.has(item) && !out.includes(item)) {
        out.push(item);
      }
    }
  }
  if (ensureItem && !out.includes(ensureItem)) {
    out.unshift(ensureItem);
  }
  return out;
}

export function normalizeGameMode(rawMode) {
  if (typeof rawMode === "string" && VALID_GAME_MODES.has(rawMode)) {
    return rawMode;
  }
  return null;
}

export function validateGameSavePayload(body) {
  if (!isPlainObject(body)) {
    return { ok: false, error: "Invalid save payload." };
  }

  const mode = body.mode === undefined ? "story" : normalizeGameMode(body.mode);
  if (!mode) {
    return { ok: false, error: "Invalid game mode. Expected 'story' or 'survival'." };
  }

  const position = parsePoint(body.position, true);
  if (!position) {
    return { ok: false, error: "Valid player position (x, y, z) is required." };
  }

  if (typeof body.health !== "number" || !Number.isFinite(body.health)) {
    return { ok: false, error: "Valid health number is required." };
  }

  const health = clampNum(body.health, 1, 100, 100);
  const stamina = clampNum(body.stamina, 0, 100, 100);

  const invRaw = isPlainObject(body.inventory) ? body.inventory : {};
  const matRaw = isPlainObject(invRaw.materials) ? invRaw.materials : {};
  const colRaw = isPlainObject(invRaw.materialsCollected) ? invRaw.materialsCollected : matRaw;

  const inventory = {
    gold: clampInt(invRaw.gold, 0, 9999999, 0),
    arrows: clampInt(invRaw.arrows, 0, 20, 20),
    materials: {
      wood: clampInt(matRaw.wood, 0, 99999, 0),
      ore: clampInt(matRaw.ore, 0, 99999, 0),
      crystal: clampInt(matRaw.crystal, 0, 99999, 0),
      core: clampInt(matRaw.core, 0, 99999, 0)
    },
    materialsCollected: {
      wood: clampInt(colRaw.wood, 0, 99999, 0),
      ore: clampInt(colRaw.ore, 0, 99999, 0),
      crystal: clampInt(colRaw.crystal, 0, 99999, 0),
      core: clampInt(colRaw.core, 0, 99999, 0)
    }
  };

  const weapRaw = isPlainObject(body.weapons) ? body.weapons : {};
  const lvlRaw = isPlainObject(weapRaw.levels) ? weapRaw.levels : {};
  const weapons = {
    active: typeof weapRaw.active === "string" && VALID_WEAPONS.has(weapRaw.active) ? weapRaw.active : "sword",
    hasSpear: typeof weapRaw.hasSpear === "boolean" ? weapRaw.hasSpear : true,
    levels: {
      sword: clampInt(lvlRaw.sword, 1, 4, 1),
      bow: clampInt(lvlRaw.bow, 1, 4, 1),
      spear: clampInt(lvlRaw.spear, 1, 4, 1),
      dualswords: clampInt(lvlRaw.dualswords, 1, 4, 1)
    }
  };

  const ridesRaw = isPlainObject(body.rides) ? body.rides : {};
  const rides = {
    active: typeof ridesRaw.active === "string" && VALID_RIDES.has(ridesRaw.active) ? ridesRaw.active : "foot",
    birdFuel: clampNum(ridesRaw.birdFuel, 0, 100, 100),
    horse: parsePoint(ridesRaw.horse, false),
    chariot: parsePoint(ridesRaw.chariot, false),
    bird: parsePoint(ridesRaw.bird, false)
  };

  const qRaw = isPlainObject(body.quests) ? body.quests : {};
  const pickQ = (k) => (typeof qRaw[k] === "string" && VALID_QUEST_STATES.has(qRaw[k]) ? qRaw[k] : "available");
  const quests = {
    q1: pickQ("q1"),
    q2: pickQ("q2"),
    q3: pickQ("q3"),
    q4: pickQ("q4"),
    q5: pickQ("q5")
  };

  const worldRaw = isPlainObject(body.world) ? body.world : {};
  const world = {
    storyPart: clampInt(worldRaw.storyPart, 1, 5, 1),
    bossDefeated: Boolean(worldRaw.bossDefeated),
    enemiesDefeated: clampInt(worldRaw.enemiesDefeated, 0, 999999, 0),
    timeOfDay: clampNum(worldRaw.timeOfDay, 0, 1, 0.36)
  };

  const storyRaw = isPlainObject(body.story) ? body.story : {};
  const seenCutscenes = [];
  if (Array.isArray(storyRaw.seenCutscenes)) {
    for (const num of storyRaw.seenCutscenes) {
      if (typeof num === "number" && Number.isInteger(num) && num >= 1 && num <= 5 && !seenCutscenes.includes(num)) {
        seenCutscenes.push(num);
      }
    }
  }
  const story = {
    chapter: clampInt(storyRaw.chapter, 1, 5, world.storyPart),
    unlockedWeapons: filterStringSet(
      storyRaw.unlockedWeapons,
      VALID_WEAPONS,
      "sword"
    ),
    unlockedMounts: filterStringSet(storyRaw.unlockedMounts, VALID_MOUNTS, null),
    bossesDefeated: filterStringSet(storyRaw.bossesDefeated, VALID_BOSSES, null),
    seenCutscenes
  };

  const survRaw = isPlainObject(body.survival) ? body.survival : {};
  const campStructures = [];
  if (Array.isArray(survRaw.campStructures)) {
    for (let i = 0; i < Math.min(24, survRaw.campStructures.length); i++) {
      const item = survRaw.campStructures[i];
      if (!isPlainObject(item) || typeof item.kind !== "string" || !VALID_CAMP_KINDS.has(item.kind)) continue;
      const pt = parsePoint(item, true);
      if (pt) {
        campStructures.push({ kind: item.kind, ...pt });
      }
    }
  }
  const survival = {
    hunger: clampNum(survRaw.hunger, 0, 100, 100),
    rations: clampInt(survRaw.rations, 0, 999, 2),
    daysSurvived: clampInt(survRaw.daysSurvived, 0, 99999, 0),
    nightKills: clampInt(survRaw.nightKills, 0, 999999, 0),
    campStructures
  };

  const checkpointReason =
    typeof body.checkpointReason === "string" && VALID_REASONS.has(body.checkpointReason)
      ? body.checkpointReason
      : "manual";

  return {
    ok: true,
    data: {
      mode,
      position,
      health,
      stamina,
      inventory,
      weapons,
      rides,
      quests,
      world,
      story,
      survival,
      checkpointReason
    }
  };
}
