// ============================================================================
// GAME CONFIGURATION, REGIONS, WEAPON STATS & GRAPHICS PRESETS
// ============================================================================
export const CONFIG = {
  worldHalfSize: 600,
  playableRadius: 560,
  terrainSegments: 16,
  chunkSize: 60,
  chunkLoadRadius: 185,
  chunkUnloadRadius: 245,
  propDrawRadius: 155,
  landmarkDrawRadius: 215,
  birdDrawBoost: 55,
  enemyActiveRadius: 105,
  crystalDrawRadius: 120,
  colliderCellSize: 32,

  playerRadius: 0.45,
  playerHeight: 1.8,
  walkSpeed: 6.0,
  runSpeed: 10.5,
  jumpSpeed: 9.8,
  gravity: 24.0,

  rollSpeed: 14.5,
  rollDuration: 0.44,
  rollStaminaCost: 25,

  lightAttackCost: 12,
  lightAttackDamage: 20,
  lightAttackDuration: 0.38,
  lightAttackRange: 2.85,

  heavyAttackCost: 28,
  heavyAttackDamage: 45,
  heavyAttackDuration: 0.72,
  heavyAttackRange: 3.25,

  blockStaminaCost: 15,
  blockMoveFactor: 0.58,

  maxArrows: 20,
  bowDrawCost: 8,
  bowCooldown: 0.36,
  bowBaseDamage: 22,
  bowHeadshotMult: 2.0,
  arrowSpeed: 36.0,
  crystalArrowSpeed: 44.0,
  arrowGravity: 13.5,
  aimMoveFactor: 0.62,

  enemyRadius: 0.62,
  enemyHeight: 2.3,
  enemyMaxHealth: 120,
  enemyPatrolSpeed: 2.3,
  enemyChaseSpeed: 5.3,
  enemyNoticeRange: 16.0,
  enemyLoseRange: 27.0,
  enemyAttackRange: 2.55,
  enemyAttackStrikeRange: 2.85,
  enemyAttackDamage: 22,

  archerRadius: 0.5,
  archerHeight: 1.95,
  archerMaxHealth: 85,
  archerPatrolSpeed: 2.5,
  archerMoveSpeed: 4.4,
  archerNoticeRange: 25.0,
  archerLoseRange: 36.0,
  archerMinRange: 8.0,
  archerMaxRange: 20.0,
  archerArrowSpeed: 26.0,
  archerArrowDamage: 16,

  maxHealth: 100,
  maxStamina: 100,
  sprintStaminaDrain: 22,   // per second while sprinting
  staminaRegenRate: 24,     // per second when recovering
  staminaRegenDelay: 0.7,   // seconds after stamina use before regen starts

  cameraDefaultDist: 7.5,
  cameraMinDist: 3.5,
  cameraMaxDist: 15.0,
  cameraSensitivity: 0.0024,
  cameraMinPitch: -0.35,
  cameraMaxPitch: 1.12,
  aimCameraDist: 3.3,
  aimShoulderOffset: 0.72,
  normalFov: 60,
  aimFov: 50,
  crystalFov: 28,

  horseRadius: 0.72,
  horseHeight: 2.0,
  horseWalkSpeed: 8.2,
  horseGallopSpeed: 16.5,
  horseJumpSpeed: 11.2,
  horseWhistleSpeed: 12.0,
  horseGallopStaminaDrain: 11,
  mountCameraDistBoost: 2.4,
  mountCameraHeightBoost: 0.25,
  gallopFov: 66,

  chariotCruiseSpeed: 12.5,
  chariotChargeSpeed: 19.5,
  chariotReverseSpeed: 4.5,
  chariotAccel: 14.0,
  chariotBrake: 22.0,
  chariotDrag: 8.5,
  chariotTurnRate: 1.05,
  chariotChargeStaminaDrain: 13,
  chariotCameraDistBoost: 3.8,
  chariotCameraHeightBoost: 0.45,

  birdRadius: 0.85,
  birdHeight: 1.5,
  birdMaxFuel: 100,
  birdCrystalRefuel: 35,
  birdCrystalRespawn: 24,
  birdCruiseSpeed: 15.0,
  birdBoostSpeed: 22.0,
  birdSlowSpeed: 7.5,
  birdClimbSpeed: 8.5,
  birdGlideSink: 1.35,
  birdEmptySink: 3.8,
  birdDescendSpeed: 9.0,
  birdClimbFuelDrain: 10.5,
  birdGlideFuelDrain: 2.2,
  birdTurnRate: 1.85,
  birdMaxAltitude: 46.0,
  birdCameraDistBoost: 3.3,
  birdCameraHeightBoost: 0.28,

  dayCycleSeconds: 180,
  autoSaveIntervalSec: 180,
  regionCheckpointCooldownSec: 45
};

export const MATERIAL_INFO = {
  wood: { name: "Sun Wood", color: "#c98542", hex: 0xb87435, desc: "From Whispering Forest & Village edge" },
  ore: { name: "Ancient Ore", color: "#9ec4dc", hex: 0x7da4bf, desc: "From Frostpeak Mountains & City Ruins" },
  crystal: { name: "Desert Crystal", color: "#6ef7ff", hex: 0x4de6ff, desc: "From Scorched Desert dunes & Oasis" },
  core: { name: "Guardian Core", color: "#ff7448", hex: 0xff5a2c, desc: "Dropped by enemies & guarded shrines" }
};

export const WEAPON_UPGRADE_RECIPES = {
  2: { wood: 2, ore: 2, crystal: 0, core: 0, dmgMult: 1.25, reachMult: 1.04, speedMult: 0.94, stamMult: 0.90 },
  3: { wood: 0, ore: 3, crystal: 2, core: 0, dmgMult: 1.55, reachMult: 1.10, speedMult: 0.88, stamMult: 0.82 },
  4: { wood: 0, ore: 0, crystal: 3, core: 2, dmgMult: 1.90, reachMult: 1.16, speedMult: 0.82, stamMult: 0.74 }
};


export const WORLD_REGIONS = [
  { id: "courtyard", name: "Ancient Courtyard", short: "RUINS", x: 0, z: 0, radius: 34, color: "#90aa62" },
  { id: "city", name: "Fortified City", short: "CITY", x: 0, z: -135, radius: 52, color: "#cfc4b2" },
  { id: "village", name: "Sunlit Village", short: "VILLAGE", x: -95, z: 85, radius: 48, color: "#7ed45c" },
  { id: "forest", name: "Whispering Forest", short: "FOREST", x: -105, z: -85, radius: 56, color: "#3b9447" },
  { id: "desert", name: "Scorched Desert", short: "DESERT", x: 105, z: 85, radius: 58, color: "#ebc063" },
  { id: "mountains", name: "Frostpeak Mountains", short: "PEAKS", x: 120, z: -105, radius: 62, color: "#d6ebfa" },
  { id: "riverford", name: "Riverford Town", short: "RIVERFORD", x: 225, z: 20, radius: 54, color: "#70d6ff" },
  { id: "highwatch", name: "Highwatch Town", short: "HIGHWATCH", x: -255, z: 165, radius: 54, color: "#f5b864" },
  { id: "suntemple", name: "Sun Temple", short: "SUN TMPL", x: 255, z: 195, radius: 50, color: "#ffe066" },
  { id: "moontemple", name: "Moonlight Temple", short: "MOON TMPL", x: -255, z: -210, radius: 52, color: "#80e8ff" },
  { id: "skytemple", name: "Skywatch Temple", short: "SKY TMPL", x: 265, z: -255, radius: 52, color: "#e8f2ff" },
  { id: "crystalgrotto", name: "Crystal Grotto Cave", short: "CAVE", x: -195, z: -175, radius: 36, color: "#55f7ff" }
];

export const WORLD_ROADS = [
  [0, -14, 0, -104],          // Courtyard -> Fortified City
  [-8, 8, -95, 85],           // Courtyard -> Sunlit Village
  [-8, -8, -105, -85],        // Courtyard -> Whispering Forest
  [8, 8, 95, 78],             // Courtyard -> Desert Oasis
  [10, 0, 225, 20],           // Courtyard -> Riverford Town (crosses Silverflow Bridge)
  [225, 20, 255, 195],        // Riverford -> Sun Temple
  [-95, 85, -255, 165],       // Sunlit Village -> Highwatch Town
  [-105, -85, -255, -210],    // Whispering Forest -> Moonlight Temple
  [120, -105, 265, -255],     // Frostpeak -> Skywatch Temple
  [0, -135, 120, -105]        // Fortified City -> Frostpeak Foothills
];

export const FAST_TRAVEL_WAYSTONES = [
  { id: "courtyard", name: "Ancient Courtyard", area: "Central Ruins", x: 6, z: 6 },
  { id: "village", name: "Sunlit Village", area: "Southwest Town", x: -95, z: 74 },
  { id: "city", name: "Fortified City Gate", area: "Northern Citadel", x: 0, z: -92 },
  { id: "forest", name: "Whispering Shrine", area: "Northwest Woods", x: -95, z: -78 },
  { id: "desert", name: "Desert Oasis", area: "Southeast Dunes", x: 76, z: 62 },
  { id: "mountains", name: "Frostpeak Summit", area: "Northeast Peaks", x: 112, z: -96 },
  { id: "riverford", name: "Riverford Town", area: "East Riverside Town", x: 215, z: 22 },
  { id: "highwatch", name: "Highwatch Town", area: "West Frontier Town", x: -245, z: 162 },
  { id: "suntemple", name: "Grand Sun Temple", area: "Outer Southeast", x: 242, z: 185 },
  { id: "moontemple", name: "Moonlight Temple", area: "Deep Northwest", x: -245, z: -200 },
  { id: "skytemple", name: "Skywatch Temple", area: "Outer Northeast", x: 254, z: -242 },
  { id: "crystalgrotto", name: "Crystal Grotto Cave", area: "Cavern Entrance", x: -186, z: -165 }
];

// Per-weapon combat attributes: damage, speed (duration), reach & stamina cost
export const WEAPON_STATS = {
  sword: {
    label: "Sword & Shield",
    summary: "DMG 20/45 • SPD 0.38s • RCH 2.9 • STAM 12/28",
    light: { damage: 20, duration: 0.38, reach: 2.85, stamina: 12, arcDot: 0.15, isHeavy: false, lunge: 2.6 },
    heavy: { damage: 45, duration: 0.72, reach: 3.25, stamina: 28, arcDot: 0.0, isHeavy: true, lunge: 3.8 }
  },
  bow: {
    label: "Ancient Bow",
    summary: "DMG 22 (44 HS) • SPD 0.36s • RCH 50+ • STAM 8"
  },
  spear: {
    label: "Ancient Spear",
    summary: "DMG 26/36/52 • SPD 0.42s • RCH 4.4 • STAM 14/24",
    thrust: { damage: 26, duration: 0.42, reach: 4.4, stamina: 14, arcDot: 0.55, isHeavy: false, lunge: 3.6 },
    sweep: { damage: 36, duration: 0.64, reach: 4.1, stamina: 24, arcDot: -0.35, isHeavy: true, lunge: 1.8 },
    throwDamage: 52,
    throwSpeed: 31.0,
    throwGravity: 14.5,
    throwStamina: 22
  },
  dualswords: {
    label: "Double Swords",
    summary: "DMG 15-26 / 38 • SPD 0.24s • RCH 2.4 • STAM 8/26",
    combo: [
      { damage: 15, duration: 0.24, reach: 2.35, stamina: 8, arcDot: 0.15, isHeavy: false, lunge: 3.2 },
      { damage: 17, duration: 0.24, reach: 2.35, stamina: 8, arcDot: 0.15, isHeavy: false, lunge: 3.4 },
      { damage: 26, duration: 0.34, reach: 2.55, stamina: 11, arcDot: 0.0, isHeavy: true, lunge: 4.2 }
    ],
    spin: { damage: 38, duration: 0.52, reach: 2.75, stamina: 26, arcDot: -1.0, isHeavy: true, lunge: 3.0 }
  }
};

export const GRAPHICS_PRESETS = {
  low: {
    pixelRatioCap: 1.0,
    shadows: false,
    shadowSize: 512,
    chunkLoadRadius: 135,
    chunkUnloadRadius: 185,
    propDrawRadius: 115,
    landmarkDrawRadius: 155,
    particleScale: 0.45,
    moteCount: 0,
    wildlifeMax: 10,
    fogDensity: 0.0046
  },
  medium: {
    pixelRatioCap: 1.5,
    shadows: true,
    shadowSize: 1024,
    chunkLoadRadius: 185,
    chunkUnloadRadius: 245,
    propDrawRadius: 155,
    landmarkDrawRadius: 215,
    particleScale: 0.85,
    moteCount: 24,
    wildlifeMax: 16,
    fogDensity: 0.0034
  },
  high: {
    pixelRatioCap: 2.0,
    shadows: true,
    shadowSize: 2048,
    chunkLoadRadius: 240,
    chunkUnloadRadius: 310,
    propDrawRadius: 210,
    landmarkDrawRadius: 270,
    particleScale: 1.25,
    moteCount: 52,
    wildlifeMax: 22,
    fogDensity: 0.0028
  }
};


export const COMPASS_CARDINALS = [
  { label: "N", angle: 0, north: true },
  { label: "NE", angle: Math.PI * 0.25, north: false },
  { label: "E", angle: Math.PI * 0.5, north: false },
  { label: "SE", angle: Math.PI * 0.75, north: false },
  { label: "S", angle: Math.PI, north: false },
  { label: "SW", angle: -Math.PI * 0.75, north: false },
  { label: "W", angle: -Math.PI * 0.5, north: false },
  { label: "NW", angle: -Math.PI * 0.25, north: false }
];
