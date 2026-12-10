// ============================================================================
// SHARED MUTABLE GAME STATE, INPUT, CAMERA, REFS & QUEST DEFINITIONS
// ============================================================================
import { CONFIG } from "./config.js";
import { resolveOwnedCatalogItems, getDynamicStoryPlan } from "./catalog.js";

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
  arrowsInFlight: [], dustParticles: [], sparkParticles: [], slashEffects: [], ambientMotes: [], floatingDamages: [],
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
  dungeonGates: [],
  activeDungeon: null,
  savedOverworldState: null,
  onExitDungeon: null,
  veiledGate: null,
  hiddenGates: [],
  oathAllies: [],
  enemyWebGlobs: [],
  overworldSecrets: null,
  nightBossRefs: {},
  lastStreamChunkKey: "",
  lastTimeOfDayForSurvival: 0.36,
  mp: null,
  colliders: [], colliderGrid: {}, worldChunks: [], compassPips: [], minimapBgCanvas: null
};

export const keys = {};
export const inputState = {
  rightMouseDown: false,
  padConnected: false,
  padName: "",
  padMoveX: 0,
  padMoveY: 0,
  padAimBlock: false,
  padSprint: false,
  padJumpHold: false,
  padDescendHold: false
};
export const camState = {
  yaw: 0,
  pitch: 0.34,
  distance: CONFIG.cameraDefaultDist,
  targetDistance: CONFIG.cameraDefaultDist,
  currentDist: CONFIG.cameraDefaultDist,
  smoothTarget: null,
  manualOrbitTimer: 0,
  lockedEnemyIndex: -1,
  landingDip: 0,
  _wasGrounded: true,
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
  activeSpell: "",          // "" until first spell unlocks (or "fireball" in Survival)
  spellCooldowns: { fireball: 0, freeze: 0, lightning: 0, heal: 0, shield: 0, dash: 0 },
  spellLevels: { fireball: 1, freeze: 1, lightning: 1, heal: 1, shield: 1, dash: 1 },
  shieldTimer: 0,
  shieldReduction: 0,
  windDashTimer: 0,
  windDashSpeed: 26,
  windDashDir: null,
  frozenSlowTimer: 0,
  webSlowTimer: 0,
  swimActive: false,
  onIceFloor: false,
  onDungeonBoat: false,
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
  hitStopTimer: 0,
  hitDirTimer: 0,
  hitDirSourcePos: null,
  toastTimer: 0,
  camShakeTimer: 0,
  camShakeStrength: 0,
  actionLabel: "IDLE",
  minimapWorldMode: false,

  timeOfDay: 0.36, // 0..1 (0.25 dawn, 0.5 noon, 0.75 dusk, 0/1 midnight)
  weather: "clear", // "clear" | "storm" | "blizzard"
  weatherTimer: 85,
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
  tutorialOpen: false,
  onboarding: {
    active: false,
    completed: false,
    step: 0,
    doneKeys: {},
    startX: 0,
    startZ: 0,
    startYaw: 0
  },
  survivalModalOpen: false,
  fastTravelOpen: false,
  settingsOpen: false,
  dungeonGateOpen: false,
  dungeonClearOpen: false,
  leaderboardOpen: false,
  collectionBookOpen: false,
  dungeonLogOpen: false,
  dungeonLog: {
    foundIds: [],
    clearedCounts: {},
    bestTimes: {}
  },
  inDungeon: false,
  activeHiddenWeapon: "",
  activeHiddenSpell: "",
  hiddenSpellCooldown: 0,
  discoveries: {
    weapons: [],
    spells: [],
    secretsClaimed: [],
    triVaultKeys: [],
    mapFragments: []
  },
  weaponWheelOpen: false,
  fpsText: "60 FPS",
  oath: {
    rank: 1,
    xp: 0,
    embers: 1,
    unlockedEchoKinds: ["sentinel"],
    activeEchoLoadout: ["sentinel"],
    veiledClears: 0
  },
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
  soundEnabled: true,
  settings: {
    sfxVolume: 1.0,
    musicVolume: 0.7,
    mouseSensitivity: 1.0,
    invertY: false,
    fov: 60,
    cameraShake: true,
    showDamageNumbers: true,
    showFpsCounter: true,
    uiScale: 1.0
  }
};

export const DEFAULT_SETTINGS = {
  quality: "medium",
  sound: true,
  sfxVolume: 1.0,
  musicVolume: 0.7,
  mouseSensitivity: 1.0,
  invertY: false,
  fov: 60,
  cameraShake: true,
  showDamageNumbers: true,
  showFpsCounter: true,
  uiScale: 1.0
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

export const STORY_CHAPTERS = {};

export function computeDynamicChapterObjective(chNum, chapterMeta) {
  if (chNum === 1) {
    return "Basic Sword only • Defeat 2 Courtyard raiders (" + Math.min(2, gameState.enemiesDefeated) + " / 2) -> Unlock " + chapterMeta.unlockSummary;
  }
  if (chNum === 2) {
    const w = Math.min(3, gameState.materials.wood);
    return "Village Timber (" + w + "/3 Sun Wood) for Elder Rowan -> Unlock " + chapterMeta.unlockSummary;
  }
  if (chNum === 3) {
    const done = (gameState.storyProgress.bossesDefeated.includes("grotto_guardian") ||
      (gameState.claimedShrines && gameState.claimedShrines.includes("lore_crystal_grotto"))) ? 1 : 0;
    return "Crystal Grotto (NW): Inspect Stele or purge threat (" + done + "/1) -> Unlock " + chapterMeta.unlockSummary;
  }
  if (chNum === 4) {
    const o = Math.min(3, gameState.materials.ore);
    return "Iron Ore (" + o + "/3 Ancient Ore) for Blacksmith Bram -> Unlock " + chapterMeta.unlockSummary;
  }
  if (chNum === 5) {
    const done = gameState.storyProgress.bossesDefeated.includes("desert_brute") ? 1 : 0;
    return "Scorched Desert: Defeat Desert Obsidian Brute (" + done + "/1) -> Unlock " + chapterMeta.unlockSummary;
  }
  if (chNum === 6) {
    const done = gameState.storyProgress.bossesDefeated.includes("forest_stalker") ? 1 : 0;
    return "Whispering Forest: Defeat Forest Shadow Stalker (" + done + "/1) -> Unlock " + chapterMeta.unlockSummary;
  }
  if (chNum === 7) {
    const prog = Math.min(8, gameState.enemiesDefeated);
    return "Highwatch Frontier: Defeat 8 total foes (" + prog + "/8) -> Unlock " + chapterMeta.unlockSummary;
  }
  if (chNum === 8) {
    const done = (gameState.storyProgress.bossesDefeated.includes("moonlight_warden") ||
      (gameState.claimedShrines && gameState.claimedShrines.includes("lore_moontemple")) ||
      gameState.enemiesDefeated >= 10) ? 1 : 0;
    return "Moonlight Temple (Deep NW): Claim Relic or 10 kills (" + done + "/1) -> Unlock " + chapterMeta.unlockSummary;
  }
  if (chNum === 9) {
    const done = gameState.storyProgress.bossesDefeated.includes("gate_stalker") ? 1 : 0;
    return "City Gate: Defeat Gate Shadow Stalker (" + done + "/1) -> Unlock " + chapterMeta.unlockSummary;
  }
  if (chNum === 10) {
    const done = (gameState.storyProgress.bossesDefeated.includes("sun_colossus") ||
      (gameState.claimedShrines && gameState.claimedShrines.includes("lore_suntemple")) ||
      gameState.enemiesDefeated >= 12) ? 1 : 0;
    return "Riverford & Sun Temple: Claim Solar Relic or 12 kills (" + done + "/1) -> Unlock " + chapterMeta.unlockSummary;
  }
  if (chNum === 11) {
    const done = gameState.storyProgress.bossesDefeated.includes("mountain_brute") ? 1 : 0;
    return "Frostpeak Summit: Defeat Summit Obsidian Brute (" + done + "/1) -> Unlock " + chapterMeta.unlockSummary;
  }
  if (chapterMeta.isFinale) {
    return "Fortified City Keep: Defeat Malakor, Iron Sovereign -> Unlock " + chapterMeta.unlockSummary;
  }
  const targetKills = Math.min(18, chNum + 2);
  return chapterMeta.requirementLabel + " (" + Math.min(targetKills, gameState.enemiesDefeated) + "/" + targetKills + ") -> Unlock " + chapterMeta.unlockSummary;
}

export function refreshDynamicStoryChapters() {
  const plan = getDynamicStoryPlan();
  Object.keys(STORY_CHAPTERS).forEach((k) => delete STORY_CHAPTERS[k]);

  for (let ch = 1; ch <= plan.bounds.finalPlayableChapter; ch++) {
    const meta = plan.chapters[ch];
    STORY_CHAPTERS[ch] = {
      label: "CH. " + ch + "/" + plan.bounds.finalPlayableChapter + ": " + meta.title.toUpperCase(),
      getObjective: function () {
        return computeDynamicChapterObjective(ch, meta);
      }
    };
  }
  STORY_CHAPTERS[plan.bounds.epilogueChapter] = {
    label: "EPILOGUE: DAWN OF AETHELGARD",
    getObjective: function () {
      return "Peace restored! Every unlocked weapon, spell & vehicle is yours.";
    }
  };
  return plan;
}

refreshDynamicStoryChapters();

