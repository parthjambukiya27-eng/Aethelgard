// ============================================================================
// GAME SAVE VALIDATOR (/server/utils/saveValidation.js)
// Strictly validates & normalizes per-user game save payloads.
// ============================================================================
const VALID_WEAPONS = new Set(["sword", "bow", "spear", "dualswords"]);
const VALID_RIDES = new Set(["foot", "horse", "chariot", "bird"]);
const VALID_QUEST_STATES = new Set(["available", "active", "completed"]);
const VALID_REASONS = new Set([
  "manual",
  "autosave",
  "quest_accepted",
  "quest_completed",
  "story_chapter",
  "weapon_upgrade",
  "boss_defeated",
  "region_checkpoint"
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

export function validateGameSavePayload(body) {
  if (!isPlainObject(body)) {
    return { ok: false, error: "Invalid save payload." };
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
    storyPart: clampInt(worldRaw.storyPart, 1, 4, 1),
    bossDefeated: Boolean(worldRaw.bossDefeated),
    enemiesDefeated: clampInt(worldRaw.enemiesDefeated, 0, 999999, 0),
    timeOfDay: clampNum(worldRaw.timeOfDay, 0, 1, 0.36)
  };

  const checkpointReason =
    typeof body.checkpointReason === "string" && VALID_REASONS.has(body.checkpointReason)
      ? body.checkpointReason
      : "manual";

  return {
    ok: true,
    data: {
      position,
      health,
      stamina,
      inventory,
      weapons,
      rides,
      quests,
      world,
      checkpointReason
    }
  };
}
