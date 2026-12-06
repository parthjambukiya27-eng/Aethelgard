// ============================================================================
// GAME CONFIGURATION, REGIONS & GRAPHICS PRESETS (stats sourced from catalog.js)
// ============================================================================
import { WEAPON_CATALOG, VEHICLE_CATALOG, CATALOG_UPGRADE_RECIPES } from "./catalog.js";

export const CONFIG = {
  worldHalfSize: 780,
  playableRadius: 735,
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

  lightAttackCost: WEAPON_CATALOG.sword.stats.light.stamina,
  lightAttackDamage: WEAPON_CATALOG.sword.stats.light.damage,
  lightAttackDuration: WEAPON_CATALOG.sword.stats.light.duration,
  lightAttackRange: WEAPON_CATALOG.sword.stats.light.reach,

  heavyAttackCost: WEAPON_CATALOG.sword.stats.heavy.stamina,
  heavyAttackDamage: WEAPON_CATALOG.sword.stats.heavy.damage,
  heavyAttackDuration: WEAPON_CATALOG.sword.stats.heavy.duration,
  heavyAttackRange: WEAPON_CATALOG.sword.stats.heavy.reach,

  blockStaminaCost: WEAPON_CATALOG.sword.stats.blockStaminaCost,
  blockMoveFactor: WEAPON_CATALOG.sword.stats.blockMoveFactor,

  maxArrows: WEAPON_CATALOG.bow.stats.maxArrows,
  bowDrawCost: WEAPON_CATALOG.bow.stats.drawCost,
  bowCooldown: WEAPON_CATALOG.bow.stats.cooldown,
  bowBaseDamage: WEAPON_CATALOG.bow.stats.baseDamage,
  bowHeadshotMult: WEAPON_CATALOG.bow.stats.headshotMult,
  arrowSpeed: WEAPON_CATALOG.bow.stats.arrowSpeed,
  crystalArrowSpeed: WEAPON_CATALOG.bow.stats.crystalArrowSpeed,
  arrowGravity: WEAPON_CATALOG.bow.stats.arrowGravity,
  aimMoveFactor: WEAPON_CATALOG.bow.stats.aimMoveFactor,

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
  maxMana: 100,
  sprintStaminaDrain: 22,   // per second while sprinting
  staminaRegenRate: 24,     // per second when recovering
  staminaRegenDelay: 0.7,   // seconds after stamina use before regen starts
  manaRegenRate: 9.0,       // per second when recovering
  manaRegenDelay: 0.9,      // seconds after casting before mana regen starts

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

  horseRadius: VEHICLE_CATALOG.horse.stats.radius,
  horseHeight: VEHICLE_CATALOG.horse.stats.height,
  horseWalkSpeed: VEHICLE_CATALOG.horse.stats.walkSpeed,
  horseGallopSpeed: VEHICLE_CATALOG.horse.stats.gallopSpeed,
  horseJumpSpeed: VEHICLE_CATALOG.horse.stats.jumpSpeed,
  horseWhistleSpeed: VEHICLE_CATALOG.horse.stats.whistleSpeed,
  horseGallopStaminaDrain: VEHICLE_CATALOG.horse.stats.gallopStaminaDrain,
  mountCameraDistBoost: VEHICLE_CATALOG.horse.stats.cameraDistBoost,
  mountCameraHeightBoost: VEHICLE_CATALOG.horse.stats.cameraHeightBoost,
  gallopFov: VEHICLE_CATALOG.horse.stats.gallopFov,

  chariotCruiseSpeed: VEHICLE_CATALOG.chariot.stats.cruiseSpeed,
  chariotChargeSpeed: VEHICLE_CATALOG.chariot.stats.chargeSpeed,
  chariotReverseSpeed: VEHICLE_CATALOG.chariot.stats.reverseSpeed,
  chariotAccel: VEHICLE_CATALOG.chariot.stats.accel,
  chariotBrake: VEHICLE_CATALOG.chariot.stats.brake,
  chariotDrag: VEHICLE_CATALOG.chariot.stats.drag,
  chariotTurnRate: VEHICLE_CATALOG.chariot.stats.turnRate,
  chariotChargeStaminaDrain: VEHICLE_CATALOG.chariot.stats.chargeStaminaDrain,
  chariotCameraDistBoost: VEHICLE_CATALOG.chariot.stats.cameraDistBoost,
  chariotCameraHeightBoost: VEHICLE_CATALOG.chariot.stats.cameraHeightBoost,

  birdRadius: VEHICLE_CATALOG.bird.stats.radius,
  birdHeight: VEHICLE_CATALOG.bird.stats.height,
  birdMaxFuel: VEHICLE_CATALOG.bird.stats.maxFuel,
  birdCrystalRefuel: VEHICLE_CATALOG.bird.stats.crystalRefuel,
  birdCrystalRespawn: VEHICLE_CATALOG.bird.stats.crystalRespawn,
  birdCruiseSpeed: VEHICLE_CATALOG.bird.stats.cruiseSpeed,
  birdBoostSpeed: VEHICLE_CATALOG.bird.stats.boostSpeed,
  birdSlowSpeed: VEHICLE_CATALOG.bird.stats.slowSpeed,
  birdClimbSpeed: VEHICLE_CATALOG.bird.stats.climbSpeed,
  birdGlideSink: VEHICLE_CATALOG.bird.stats.glideSink,
  birdEmptySink: VEHICLE_CATALOG.bird.stats.emptySink,
  birdDescendSpeed: VEHICLE_CATALOG.bird.stats.descendSpeed,
  birdClimbFuelDrain: VEHICLE_CATALOG.bird.stats.climbFuelDrain,
  birdGlideFuelDrain: VEHICLE_CATALOG.bird.stats.glideFuelDrain,
  birdTurnRate: VEHICLE_CATALOG.bird.stats.turnRate,
  birdMaxAltitude: VEHICLE_CATALOG.bird.stats.maxAltitude,
  birdCameraDistBoost: VEHICLE_CATALOG.bird.stats.cameraDistBoost,
  birdCameraHeightBoost: VEHICLE_CATALOG.bird.stats.cameraHeightBoost,

  camelRadius: VEHICLE_CATALOG.camel.stats.radius,
  camelHeight: VEHICLE_CATALOG.camel.stats.height,
  camelWalkSpeed: VEHICLE_CATALOG.camel.stats.walkSpeed,
  camelSprintSpeed: VEHICLE_CATALOG.camel.stats.sprintSpeed,
  camelDesertMult: VEHICLE_CATALOG.camel.stats.desertSpeedMult,
  camelJumpSpeed: VEHICLE_CATALOG.camel.stats.jumpSpeed,
  camelTurnRate: VEHICLE_CATALOG.camel.stats.turnRate,
  camelStaminaDrain: VEHICLE_CATALOG.camel.stats.staminaDrain,
  camelCameraDistBoost: VEHICLE_CATALOG.camel.stats.cameraDistBoost,
  camelCameraHeightBoost: VEHICLE_CATALOG.camel.stats.cameraHeightBoost,

  elephantRadius: VEHICLE_CATALOG.elephant.stats.radius,
  elephantHeight: VEHICLE_CATALOG.elephant.stats.height,
  elephantWalkSpeed: VEHICLE_CATALOG.elephant.stats.walkSpeed,
  elephantChargeSpeed: VEHICLE_CATALOG.elephant.stats.chargeSpeed,
  elephantReverseSpeed: VEHICLE_CATALOG.elephant.stats.reverseSpeed,
  elephantAccel: VEHICLE_CATALOG.elephant.stats.accel,
  elephantBrake: VEHICLE_CATALOG.elephant.stats.brake,
  elephantDrag: VEHICLE_CATALOG.elephant.stats.drag,
  elephantTurnRate: VEHICLE_CATALOG.elephant.stats.turnRate,
  elephantStaminaDrain: VEHICLE_CATALOG.elephant.stats.staminaDrain,
  elephantTrampleDamage: VEHICLE_CATALOG.elephant.stats.trampleDamage,
  elephantStompDamage: VEHICLE_CATALOG.elephant.stats.stompDamage,
  elephantStompRadius: VEHICLE_CATALOG.elephant.stats.stompRadius,
  elephantStompCooldown: VEHICLE_CATALOG.elephant.stats.stompCooldown,
  elephantStompStamina: VEHICLE_CATALOG.elephant.stats.stompStamina,
  elephantCameraDistBoost: VEHICLE_CATALOG.elephant.stats.cameraDistBoost,
  elephantCameraHeightBoost: VEHICLE_CATALOG.elephant.stats.cameraHeightBoost,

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

export const WEAPON_UPGRADE_RECIPES = CATALOG_UPGRADE_RECIPES;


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
  { id: "crystalgrotto", name: "Crystal Grotto Cave", short: "CAVE", x: -195, z: -175, radius: 36, color: "#55f7ff" },
  { id: "snowmountains", name: "Snowcrest Highlands", short: "SNOW PKS", x: 380, z: -450, radius: 135, color: "#eef7ff" }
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
  [265, -255, 380, -450],     // Skywatch Temple -> Snowcrest Highlands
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
  { id: "crystalgrotto", name: "Crystal Grotto Cave", area: "Cavern Entrance", x: -186, z: -165 },
  { id: "snowmountains", name: "Snowcrest Monastery", area: "High Snow Mountains", x: 368, z: -420 }
];

// Per-weapon combat attributes sourced directly from catalog.js
export const WEAPON_STATS = Object.fromEntries(
  Object.entries(WEAPON_CATALOG).map(function ([key, entry]) {
    return [key, Object.assign({ label: entry.label, summary: entry.summary }, entry.stats)];
  })
);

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
