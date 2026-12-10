// ============================================================================
// GAME SAVE VALIDATOR (/server/utils/saveValidation.js)
// Strictly validates saves & enforces server-side item ownership via catalog.js.
// ============================================================================
import {
  VALID_WEAPON_IDS,
  VALID_SPELL_IDS,
  VALID_VEHICLE_IDS,
  computeSurvivalLevel,
  resolveOwnedCatalogItems,
  getStoryChapterBounds
} from "../../client/js/catalog.js";
import { VALID_HIDDEN_WEAPON_IDS, VALID_HIDDEN_SPELL_IDS } from "../../client/js/hiddenRelics.js";

const VALID_HIDDEN_WEAPONS = new Set(VALID_HIDDEN_WEAPON_IDS);
const VALID_HIDDEN_SPELLS = new Set(VALID_HIDDEN_SPELL_IDS);

export const VALID_GAME_MODES = new Set(["story", "survival"]);
const VALID_WEAPONS = new Set(VALID_WEAPON_IDS);
const VALID_SPELLS = new Set(VALID_SPELL_IDS);
const VALID_MOUNTS = new Set(VALID_VEHICLE_IDS);
const VALID_RIDES = new Set(["foot", ...VALID_VEHICLE_IDS]);
const VALID_QUEST_STATES = new Set(["available", "active", "completed"]);
const VALID_BOSSES = new Set([
  "grotto_guardian",
  "forest_stalker",
  "desert_brute",
  "hollow_warden",
  "moonlight_warden",
  "gate_stalker",
  "sun_colossus",
  "mountain_brute",
  "malakor"
]);
const VALID_CAMP_KINDS = new Set(["campfire", "tent", "palisade", "watchtower"]);
export const VALID_ECHO_KINDS = new Set([
  "sentinel",
  "guardian",
  "stalker",
  "brute",
  "skeleton",
  "archer",
  "silt_crawler",
  "silt_eelkin",
  "mire_toadkin",
  "cinder_automaton",
  "rime_stalker",
  "aether_seraphon",
  "prism_harrier",
  "umbral_husk",
  "pillar_herald",
  "rift_legionnaire",
  "crypt_boss",
  "spider_boss",
  "flood_boss",
  "forge_boss",
  "ice_boss",
  "sky_boss",
  "mirror_boss",
  "shadow_boss",
  "astral_boss",
  "boss"
]);
const VALID_ALLY_COMMANDS = new Set(["follow", "attack", "guard"]);
const VALID_REASONS = new Set([
  "manual",
  "autosave",
  "quest_accepted",
  "quest_completed",
  "story_chapter",
  "shrine_claimed",
  "weapon_upgrade",
  "spell_upgrade",
  "boss_defeated",
  "region_checkpoint",
  "camp_built",
  "dungeon_entrance",
  "oath_rank"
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
    x: clampNum(raw.x, -900, 900, 0),
    y: clampNum(raw.y, -30, 160, 0),
    z: clampNum(raw.z, -900, 900, 0),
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
  const mana = clampNum(body.mana, 0, 100, 100);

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
  const weaponLevels = {};
  for (const wId of VALID_WEAPON_IDS) {
    weaponLevels[wId] = clampInt(lvlRaw[wId], 1, 4, 1);
  }
  const weapons = {
    active: typeof weapRaw.active === "string" && VALID_WEAPONS.has(weapRaw.active) ? weapRaw.active : "sword",
    hasSpear: typeof weapRaw.hasSpear === "boolean" ? weapRaw.hasSpear : true,
    levels: weaponLevels
  };

  const spRaw = isPlainObject(body.spells) ? body.spells : {};
  const spLvlRaw = isPlainObject(spRaw.levels) ? spRaw.levels : {};
  const spells = {
    active: typeof spRaw.active === "string" && VALID_SPELLS.has(spRaw.active) ? spRaw.active : "fireball",
    levels: {
      fireball: clampInt(spLvlRaw.fireball, 1, 4, 1),
      freeze: clampInt(spLvlRaw.freeze, 1, 4, 1),
      lightning: clampInt(spLvlRaw.lightning, 1, 4, 1),
      heal: clampInt(spLvlRaw.heal, 1, 4, 1),
      shield: clampInt(spLvlRaw.shield, 1, 4, 1),
      dash: clampInt(spLvlRaw.dash, 1, 4, 1)
    }
  };

  const ridesRaw = isPlainObject(body.rides) ? body.rides : {};
  const rides = {
    active: typeof ridesRaw.active === "string" && VALID_RIDES.has(ridesRaw.active) ? ridesRaw.active : "foot",
    birdFuel: clampNum(ridesRaw.birdFuel, 0, 100, 100),
    horse: parsePoint(ridesRaw.horse, false),
    camel: parsePoint(ridesRaw.camel, false),
    elephant: parsePoint(ridesRaw.elephant, false),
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

  const maxStoryChapter = getStoryChapterBounds().epilogueChapter;
  const worldRaw = isPlainObject(body.world) ? body.world : {};
  const world = {
    storyPart: clampInt(worldRaw.storyPart, 1, maxStoryChapter, 1),
    bossDefeated: Boolean(worldRaw.bossDefeated),
    enemiesDefeated: clampInt(worldRaw.enemiesDefeated, 0, 999999, 0),
    timeOfDay: clampNum(worldRaw.timeOfDay, 0, 1, 0.36)
  };

  const storyRaw = isPlainObject(body.story) ? body.story : {};
  const seenCutscenes = [];
  if (Array.isArray(storyRaw.seenCutscenes)) {
    for (const num of storyRaw.seenCutscenes) {
      if (typeof num === "number" && Number.isInteger(num) && num >= 1 && num <= maxStoryChapter && !seenCutscenes.includes(num)) {
        seenCutscenes.push(num);
      }
    }
  }
  const chapter = clampInt(storyRaw.chapter, 1, maxStoryChapter, world.storyPart);
  const survRaw = isPlainObject(body.survival) ? body.survival : {};
  const oathRaw = isPlainObject(body.oath) ? body.oath : {};
  const unlockedEchoKinds = filterStringSet(oathRaw.unlockedEchoKinds, VALID_ECHO_KINDS, "sentinel");
  const rawLoadout = filterStringSet(oathRaw.activeEchoLoadout, VALID_ECHO_KINDS, unlockedEchoKinds[0] || "sentinel")
    .filter((k) => unlockedEchoKinds.includes(k))
    .slice(0, 5);
  const rawAllyStats = isPlainObject(oathRaw.allyStats) ? oathRaw.allyStats : {};
  const allyStats = {};
  for (const kind of unlockedEchoKinds) {
    const st = isPlainObject(rawAllyStats[kind]) ? rawAllyStats[kind] : {};
    allyStats[kind] = {
      level: clampInt(st.level, 1, 10, 1),
      xp: clampInt(st.xp, 0, 999999, 0),
      kills: clampInt(st.kills, 0, 999999, 0)
    };
  }
  const rawPity = isPlainObject(oathRaw.bindPity) ? oathRaw.bindPity : {};
  const bindPity = {};
  for (const k of VALID_ECHO_KINDS) {
    if (typeof rawPity[k] === "number" && Number.isFinite(rawPity[k]) && rawPity[k] > 0) {
      bindPity[k] = clampNum(rawPity[k], 0, 0.35, 0);
    }
  }
  const oath = {
    rank: clampInt(oathRaw.rank, 1, 20, 1),
    xp: clampInt(oathRaw.xp, 0, 999999, 0),
    embers: clampInt(oathRaw.embers, 0, 99999, 1),
    unlockedEchoKinds,
    activeEchoLoadout: rawLoadout.length > 0 ? rawLoadout : [unlockedEchoKinds[0] || "sentinel"],
    allyStats,
    allyCommand: typeof oathRaw.allyCommand === "string" && VALID_ALLY_COMMANDS.has(oathRaw.allyCommand) ? oathRaw.allyCommand : "follow",
    bindPity,
    veiledClears: clampInt(oathRaw.veiledClears, 0, 99999, 0)
  };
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
  const survivalLevel = computeSurvivalLevel({
    daysSurvived: clampInt(survRaw.daysSurvived, 0, 99999, 0),
    nightKills: clampInt(survRaw.nightKills, 0, 999999, 0),
    enemiesDefeated: world.enemiesDefeated,
    savedLevel: survRaw.level
  });

  // Server computes owned weapons, spells & vehicles from catalog unlock rules
  const ownership = resolveOwnedCatalogItems({
    mode,
    storyChapter: chapter,
    survivalLevel
  });

  if (!ownership.weapons.includes(weapons.active)) {
    weapons.active = ownership.weapons[0] || "sword";
  }
  if (ownership.spells.length > 0 && !ownership.spells.includes(spells.active)) {
    spells.active = ownership.spells[0];
  }
  if (rides.active !== "foot" && !ownership.vehicles.includes(rides.active)) {
    rides.active = "foot";
  }

  const story = {
    chapter,
    unlockedWeapons: ownership.weapons.slice(),
    unlockedSpells: ownership.spells.slice(),
    unlockedMounts: ownership.vehicles.slice(),
    bossesDefeated: filterStringSet(storyRaw.bossesDefeated, VALID_BOSSES, null),
    seenCutscenes
  };

  const survival = {
    level: survivalLevel,
    hunger: clampNum(survRaw.hunger, 0, 100, 100),
    rations: clampInt(survRaw.rations, 0, 999, 2),
    daysSurvived: clampInt(survRaw.daysSurvived, 0, 99999, 0),
    nightKills: clampInt(survRaw.nightKills, 0, 999999, 0),
    campStructures
  };

  const hgRaw = isPlainObject(body.hiddenGear) ? body.hiddenGear : {};
  const hiddenGear = {
    weapon: typeof hgRaw.weapon === "string" && VALID_HIDDEN_WEAPONS.has(hgRaw.weapon) ? hgRaw.weapon : "",
    spell: typeof hgRaw.spell === "string" && VALID_HIDDEN_SPELLS.has(hgRaw.spell) ? hgRaw.spell : ""
  };

  const dlRaw = isPlainObject(body.dungeonLog) ? body.dungeonLog : {};
  const foundIds = [];
  if (Array.isArray(dlRaw.foundIds)) {
    for (let i = 0; i < Math.min(32, dlRaw.foundIds.length); i++) {
      const id = dlRaw.foundIds[i];
      if (typeof id === "string" && id.length > 0 && id.length <= 40 && !foundIds.includes(id)) {
        foundIds.push(id);
      }
    }
  }
  const clearedCounts = {};
  if (isPlainObject(dlRaw.clearedCounts)) {
    for (const k of Object.keys(dlRaw.clearedCounts).slice(0, 32)) {
      if (typeof k === "string" && k.length > 0 && k.length <= 40) {
        clearedCounts[k] = clampInt(dlRaw.clearedCounts[k], 0, 99999, 0);
      }
    }
  }
  const bestTimes = {};
  if (isPlainObject(dlRaw.bestTimes)) {
    for (const k of Object.keys(dlRaw.bestTimes).slice(0, 32)) {
      if (typeof k === "string" && k.length > 0 && k.length <= 40) {
        bestTimes[k] = clampInt(dlRaw.bestTimes[k], 0, 999999, 0);
      }
    }
  }
  const dungeonLog = { foundIds, clearedCounts, bestTimes };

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
      mana,
      inventory,
      weapons,
      spells,
      rides,
      quests,
      world,
      story,
      survival,
      ownership,
      oath,
      dungeonLog,
      hiddenGear,
      checkpointReason
    }
  };
}

// Reconcile server ownership for both newly submitted payloads and legacy DB saves
export function applyServerOwnershipToSave(saveData, existingDoc, verifiedDiscoveries) {
  const disc = verifiedDiscoveries && typeof verifiedDiscoveries === "object" ? verifiedDiscoveries : {};
  const ownedHiddenW = Array.isArray(disc.weapons) ? disc.weapons : [];
  const ownedHiddenS = Array.isArray(disc.spells) ? disc.spells : [];
  if (saveData.hiddenGear) {
    if (saveData.hiddenGear.weapon && !ownedHiddenW.includes(saveData.hiddenGear.weapon)) {
      saveData.hiddenGear.weapon = "";
    }
    if (saveData.hiddenGear.spell && !ownedHiddenS.includes(saveData.hiddenGear.spell)) {
      saveData.hiddenGear.spell = "";
    }
  }
  const mode = saveData.mode === "survival" ? "survival" : "story";
  const existing = existingDoc && typeof existingDoc.toObject === "function"
    ? existingDoc.toObject()
    : (existingDoc || null);

  const prevStory = (existing && existing.story) || {};
  const prevSurv = (existing && existing.survival) || {};
  const prevOwn = (existing && existing.ownership) || {};

  const maxStoryChapter = getStoryChapterBounds().epilogueChapter;
  const curChapter = clampInt(
    Math.max(saveData.story ? saveData.story.chapter : 1, prevStory.chapter || 1),
    1,
    maxStoryChapter,
    1
  );

  const survivalLevel = computeSurvivalLevel({
    daysSurvived: Math.max((saveData.survival && saveData.survival.daysSurvived) || 0, prevSurv.daysSurvived || 0),
    nightKills: Math.max((saveData.survival && saveData.survival.nightKills) || 0, prevSurv.nightKills || 0),
    enemiesDefeated: (saveData.world && saveData.world.enemiesDefeated) || 0,
    savedLevel: Math.max((saveData.survival && saveData.survival.level) || 1, prevSurv.level || 1)
  });

  // Preserve valid legacy unlocks stored on existing MongoDB documents so old saves never break
  const legacyWeapons = existing
    ? filterStringSet([...(prevStory.unlockedWeapons || []), ...(prevOwn.weapons || [])], VALID_WEAPONS, null)
    : [];
  const legacySpells = existing
    ? filterStringSet([...(prevStory.unlockedSpells || []), ...(prevOwn.spells || [])], VALID_SPELLS, null)
    : [];
  const legacyVehicles = existing
    ? filterStringSet([...(prevStory.unlockedMounts || []), ...(prevOwn.vehicles || [])], VALID_MOUNTS, null)
    : [];

  const ownership = resolveOwnedCatalogItems({
    mode,
    storyChapter: curChapter,
    survivalLevel,
    legacyWeapons,
    legacySpells,
    legacyVehicles
  });

  if (saveData.story) {
    saveData.story.chapter = curChapter;
    saveData.story.unlockedWeapons = ownership.weapons.slice();
    saveData.story.unlockedSpells = ownership.spells.slice();
    saveData.story.unlockedMounts = ownership.vehicles.slice();
  }
  if (saveData.survival) {
    saveData.survival.level = survivalLevel;
  }
  if (saveData.weapons && !ownership.weapons.includes(saveData.weapons.active)) {
    saveData.weapons.active = ownership.weapons[0] || "sword";
  }
  if (saveData.spells && ownership.spells.length > 0 && !ownership.spells.includes(saveData.spells.active)) {
    saveData.spells.active = ownership.spells[0];
  }
  if (saveData.rides && saveData.rides.active !== "foot" && !ownership.vehicles.includes(saveData.rides.active)) {
    saveData.rides.active = "foot";
  }
  saveData.ownership = ownership;
  return saveData;
}
