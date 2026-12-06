// ============================================================================
// SHARED MUTABLE GAME STATE, INPUT, CAMERA, REFS & QUEST DEFINITIONS
// ============================================================================
import { CONFIG } from "./config.js";
import { resolveOwnedCatalogItems } from "./catalog.js";

export const refs = {
  scene: null, camera: null, renderer: null, clock: null, sunLight: null, hemiLight: null,
  skyData: null,
  playerGroup: null, playerVisual: null, playerParts: null,
  horseGroup: null, horseParts: null, horseState: null,
  camelGroup: null, camelParts: null, camelState: null,
  elephantGroup: null, elephantParts: null, elephantState: null,
  chariotGroup: null, chariotParts: null, chariotState: null,
  birdGroup: null, birdParts: null, birdState: null,
  fuelCrystals: [], collectables: [], villagers: [], enemies: [],
  arrowsInFlight: [], dustParticles: [], sparkParticles: [], slashEffects: [], ambientMotes: [],
  spellProjectiles: [], spellEffects: [], playerShieldMesh: null,
  sharedDustGeo: null, sharedSparkGeo: null, sharedMoteGeo: null,
  minimapTimer: 0, colliderStamp: 0,
  autoSaveTimer: CONFIG.autoSaveIntervalSec,
  regionCheckpointCooldown: 0,
  lastSavedRegion: "Ancient Courtyard",
  saveInFlight: false,
  campMeshes: [],
  terrainTilePool: [],
  waterTilePool: [],
  loadedChunkMap: {},
  chunkDescriptors: {},
  chunkBuildQueue: [],
  wildlifePool: [],
  waystones: [],
  lastStreamChunkKey: "",
  lastTimeOfDayForSurvival: 0.36,
  mp: null,
  colliders: [], colliderGrid: {}, worldChunks: [], compassPips: [], minimapBgCanvas: null
};

export const keys = {};
export const inputState = { rightMouseDown: false };
export const camState = {
  yaw: 0,
  pitch: 0.34,
  distance: CONFIG.cameraDefaultDist,
  isDragging: false,
  lastMouseX: 0,
  lastMouseY: 0,
  pointerLocked: false
};

export const gameState = {
  health: CONFIG.maxHealth,
  stamina: CONFIG.maxStamina,
  staminaRegenTimer: 0,
  lowStaminaFlashTimer: 0,
  mana: CONFIG.maxMana,
  manaRegenTimer: 0,
  lowManaFlashTimer: 0,
  isDead: false,

  weapon: "sword",          // "sword" | "bow" | "spear" | "dualswords"
  activeSpell: "fireball",  // "fireball" | "freeze" | "lightning" | "heal" | "shield" | "dash"
  spellCooldowns: { fireball: 0, freeze: 0, lightning: 0, heal: 0, shield: 0, dash: 0 },
  spellLevels: { fireball: 1, freeze: 1, lightning: 1, heal: 1, shield: 1, dash: 1 },
  shieldTimer: 0,
  shieldReduction: 0,
  windDashTimer: 0,
  windDashSpeed: 26,
  windDashDir: null,
  frozenSlowTimer: 0,
  arrows: CONFIG.maxArrows,
  lowArrowFlashTimer: 0,
  bowCooldown: 0,
  isAiming: false,
  isCrystalSight: false,
  crystalToggle: false,
  aimBlend: 0,

  hasSpear: true,
  thrownSpear: null,

  comboStep: 0,
  comboResetTimer: 0,
  queuedCombo: false,

  isGrounded: true,
  coyoteTimer: 0,
  isRolling: false,
  rollTimer: 0,
  rollDir: null,

  isMounted: false,
  mountBlend: 0,
  isGalloping: false,

  isInChariot: false,
  chariotBlend: 0,

  isOnBird: false,
  birdBlend: 0,
  birdFuel: 100,
  birdFuelShowTimer: 0,

  isOnCamel: false,
  camelBlend: 0,
  camelDesertBoostActive: false,

  isOnElephant: false,
  elephantBlend: 0,

  attackType: null,         // "light" | "heavy" | "thrust" | "sweep" | "combo" | "spin" | null
  attackTimer: 0,
  attackDuration: 0.38,
  attackHitDone: false,
  attackHitIds: [],
  isBlocking: false,

  damageFlashTimer: 0,
  toastTimer: 0,
  camShakeTimer: 0,
  camShakeStrength: 0,
  actionLabel: "IDLE",
  minimapWorldMode: false,

  timeOfDay: 0.36, // 0..1 (0.25 dawn, 0.5 noon, 0.75 dusk, 0/1 midnight)
  gold: 0,
  enemiesDefeated: 0,
  materials: {
    wood: 0,
    ore: 0,
    crystal: 0,
    core: 0
  },
  weaponLevels: {
    sword: 1,
    bow: 1,
    spear: 1,
    dualswords: 1,
    axe: 1,
    hammer: 1
  },
  quests: {
    q1: "available", // "available" | "active" | "completed"
    q2: "available",
    q3: "available",
    q4: "available",
    q5: "available"
  },
  activeDialogueNpc: null,
  claimedShrines: [],
  inventoryOpen: false,
  lastSaveLabel: "Not saved yet",

  screenMode: "start", // "start" | "playing" | "paused" | "ending"
  gameMode: "story",   // "story" | "survival"
  storyPart: 1,        // 1 | 2 | 3 | 4 | 5 (epilogue)
  bossDefeated: false,
  cutsceneOpen: false,
  survivalModalOpen: false,
  fastTravelOpen: false,
  weaponWheelOpen: false,
  fpsText: "60 FPS",
  storyProgress: {
    chapter: 1,
    unlockedWeapons: ["sword"],
    unlockedSpells: [],
    unlockedMounts: [],
    bossesDefeated: [],
    seenCutscenes: []
  },
  survival: {
    level: 1,
    hunger: 100,
    rations: 2,
    daysSurvived: 0,
    nightKills: 0,
    campStructures: []
  },
  ownership: resolveOwnedCatalogItems({ mode: "story", storyChapter: 1, survivalLevel: 1 }),
  materialsCollected: {
    wood: 0,
    ore: 0,
    crystal: 0,
    core: 0
  },
  graphicsQuality: "medium", // "low" | "medium" | "high"
  soundEnabled: true
};

export function addCollectedMaterial(type, amount) {
  if (!gameState.materials) return;
  gameState.materials[type] = (gameState.materials[type] || 0) + amount;
  if (!gameState.materialsCollected) {
    gameState.materialsCollected = { wood: 0, ore: 0, crystal: 0, core: 0 };
  }
  gameState.materialsCollected[type] = (gameState.materialsCollected[type] || 0) + amount;
}

export const QUEST_DEFINITIONS = [
  {
    id: "q1",
    title: "Timber for the Village",
    giverId: "rowan",
    giverName: "Elder Rowan (Sunlit Village)",
    desc: "Collect 3 Sun Wood to repair the village cottages.",
    checkProgress: function () { return Math.min(3, gameState.materials.wood); },
    target: 3,
    unit: "Sun Wood",
    rewardText: "+100 Gold, +1 Desert Crystal, Full Heal",
    grantReward: function () {
      gameState.gold += 100;
      addCollectedMaterial("crystal", 1);
      if (refs.mp && refs.mp.isActive()) refs.mp.onPlayerAction("quest_heal");
      else gameState.health = CONFIG.maxHealth;
    }
  },
  {
    id: "q2",
    title: "Iron of the Peaks",
    giverId: "bram",
    giverName: "Blacksmith Bram (Sunlit Village)",
    desc: "Collect 3 Ancient Ore from Frostpeak Mountains or ruins.",
    checkProgress: function () { return Math.min(3, gameState.materials.ore); },
    target: 3,
    unit: "Ancient Ore",
    rewardText: "+120 Gold, +2 Sun Wood, +1 Guardian Core",
    grantReward: function () {
      gameState.gold += 120;
      addCollectedMaterial("wood", 2);
      addCollectedMaterial("core", 1);
    }
  },
  {
    id: "q3",
    title: "Guardians of the Ruins",
    giverId: "lyra",
    giverName: "Hunter Lyra (Ancient Courtyard)",
    desc: "Defeat 2 enemies threatening the ancient lands.",
    checkProgress: function () { return Math.min(2, gameState.enemiesDefeated); },
    target: 2,
    unit: "Enemies",
    rewardText: "+120 Gold, +10 Arrows, +2 Ancient Ore",
    grantReward: function () {
      gameState.gold += 120;
      gameState.arrows = Math.min(CONFIG.maxArrows, gameState.arrows + 10);
      addCollectedMaterial("ore", 2);
    }
  },
  {
    id: "q4",
    title: "Secrets of the Dunes",
    giverId: "tariq",
    giverName: "Scholar Tariq (Desert Oasis)",
    desc: "Gather 3 Desert Crystals from the Scorched Desert.",
    checkProgress: function () { return Math.min(3, gameState.materials.crystal); },
    target: 3,
    unit: "Desert Crystals",
    rewardText: "+150 Gold, +50 Bird Fuel, +1 Guardian Core",
    grantReward: function () {
      gameState.gold += 150;
      gameState.birdFuel = Math.min(CONFIG.birdMaxFuel, gameState.birdFuel + 50);
      gameState.birdFuelShowTimer = 3.0;
      addCollectedMaterial("core", 1);
    }
  },
  {
    id: "q5",
    title: "Heart of the Citadel",
    giverId: "sera",
    giverName: "Captain Sera (Fortified City)",
    desc: "Defeat 5 total enemies and bring 1 Guardian Core.",
    checkProgress: function () {
      return Math.min(5, gameState.enemiesDefeated) + (gameState.materials.core >= 1 ? 1 : 0);
    },
    target: 6,
    unit: "Steps (5 Kills + 1 Core)",
    rewardText: "+250 Gold, +2 Desert Crystals, +2 Guardian Cores",
    grantReward: function () {
      gameState.gold += 250;
      addCollectedMaterial("crystal", 2);
      addCollectedMaterial("core", 2);
      gameState.health = CONFIG.maxHealth;
      gameState.stamina = CONFIG.maxStamina;
    }
  }
];

export const STORY_CHAPTERS = {
  1: {
    label: "CHAPTER 1: SHADOWS OVER RUINS",
    getObjective: function () {
      return "Defeat 2 Ruins enemies (" + Math.min(2, gameState.enemiesDefeated) + " / 2) to unlock Bow & Horse";
    }
  },
  2: {
    label: "CHAPTER 2: FOREST & DUNES",
    getObjective: function () {
      const hasForest = gameState.storyProgress.bossesDefeated.includes("forest_stalker") ? 1 : 0;
      const hasDesert = gameState.storyProgress.bossesDefeated.includes("desert_brute") ? 1 : 0;
      const w = Math.min(2, gameState.materialsCollected.wood);
      const o = Math.min(2, gameState.materialsCollected.ore);
      const c = Math.min(2, gameState.materialsCollected.crystal);
      return "Bosses " + (hasForest + hasDesert) + "/2 • Wood " + w + "/2 Ore " + o + "/2 Crys " + c + "/2";
    }
  },
  3: {
    label: "CHAPTER 3: ASCENT OF FROSTPEAK",
    getObjective: function () {
      const done = gameState.storyProgress.bossesDefeated.includes("mountain_brute") ? 1 : 0;
      return "Defeat Summit Obsidian Brute (NE Peaks) (" + done + " / 1) to unlock Bird & Dual Swords";
    }
  },
  4: {
    label: "CHAPTER 4: THE FINAL FORTRESS",
    getObjective: function () {
      return "Storm Fortified City (North) & defeat Malakor, Iron Sovereign";
    }
  },
  5: {
    label: "EPILOGUE: SUN CROWN RESTORED",
    getObjective: function () {
      return "Peace restored across Aethelgard!";
    }
  }
};

