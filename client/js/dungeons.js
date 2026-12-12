// ============================================================================
// REUSABLE INSTANCED DUNGEON SYSTEM (/client/js/dungeons.js)
// Ranks (E, D, C, B, A, S), separate map load/unload, portal gates,
// recommended-level warning, optional timer, entrance save & clear-reward UI.
// ============================================================================
import { CONFIG } from "./config.js";
import { gameState, camState, refs, addCollectedMaterial } from "./state.js";
import { SoundFX } from "./audio.js";
import { spawnImpactSparks, showCombatToast, clearFloatingDamages } from "./effects.js";
import {
  getTerrainHeight,
  getRegionAt,
  isNightTime,
  isBadWeather,
  addBoxCollider,
  addCylinderCollider,
  removeColliderFromGrid,
  clearDungeonColliders,
  unloadAllWorldChunks,
  updateWorldStreaming,
  updateDayNight
} from "./world.js";
import { createGuardianEnemy, createArcherEnemy, createSkeletonEnemy, createSpiderCaveEnemy, resetSingleEnemy, clearWebGlobs } from "./enemies.js";
import { grantOathXp, ensureOathState, relocateOathAlliesNearPlayer } from "./oath.js";
import { attachDungeonSecrets, claimSecretDiscovery, ensureDiscoveryState } from "./secrets.js";
import { apiUrl, getFetchCredentials } from "./apiConfig.js";
import {
  generateMultiSectionPlan,
  buildMultiSectionGeometry,
  buildDistributedSpawnSlots
} from "./dungeonGenerator.js";
import {
  EXTENDED_DUNGEON_DEFS,
  generateExtendedLayout,
  buildExtendedDungeonMap,
  spawnExtendedEnemies,
  updateExtendedDungeon,
  interactExtendedDungeon,
  getExtendedNearAction,
  getExtendedHudStatus,
  disposeObjectTree,
  disposeDungeonEnemies,
  clearDungeonProjectilesAndEffects
} from "./dungeonWorlds.js";

export const DUNGEON_RANKS = {
  E: {
    rank: "E",
    label: "Rank E — Initiate Vault",
    recommendedLevel: 1,
    enemyLevel: 1,
    enemyHpMult: 0.75,
    enemyDmgMult: 0.75,
    size: { width: 28, length: 44, pillars: 4 },
    enemyCount: 3,
    hasBoss: false,
    colorHex: 0x52e69c,
    badgeBg: "#7ce8a6",
    rewards: { gold: 90, wood: 2, ore: 1, crystal: 0, core: 1 }
  },
  D: {
    rank: "D",
    label: "Rank D — Iron Crypt",
    recommendedLevel: 3,
    enemyLevel: 3,
    enemyHpMult: 1.0,
    enemyDmgMult: 1.0,
    size: { width: 34, length: 54, pillars: 6 },
    enemyCount: 5,
    hasBoss: false,
    colorHex: 0x54c6ff,
    badgeBg: "#62c8ff",
    rewards: { gold: 160, wood: 2, ore: 2, crystal: 1, core: 1 }
  },
  C: {
    rank: "C",
    label: "Rank C — Shadow Sanctum",
    recommendedLevel: 5,
    enemyLevel: 5,
    enemyHpMult: 1.35,
    enemyDmgMult: 1.25,
    size: { width: 40, length: 64, pillars: 6 },
    enemyCount: 7,
    hasBoss: true,
    colorHex: 0xb47aff,
    badgeBg: "#b884ff",
    rewards: { gold: 260, wood: 3, ore: 2, crystal: 2, core: 2 }
  },
  B: {
    rank: "B",
    label: "Rank B — Obsidian Keep",
    recommendedLevel: 8,
    enemyLevel: 8,
    enemyHpMult: 1.75,
    enemyDmgMult: 1.5,
    size: { width: 46, length: 74, pillars: 8 },
    enemyCount: 9,
    hasBoss: true,
    colorHex: 0xffa738,
    badgeBg: "#ffae42",
    rewards: { gold: 400, wood: 4, ore: 3, crystal: 3, core: 2 }
  },
  A: {
    rank: "A",
    label: "Rank A — Dread Citadel",
    recommendedLevel: 12,
    enemyLevel: 12,
    enemyHpMult: 2.25,
    enemyDmgMult: 1.85,
    size: { width: 54, length: 88, pillars: 10 },
    enemyCount: 12,
    hasBoss: true,
    colorHex: 0xff5a3c,
    badgeBg: "#ff664d",
    rewards: { gold: 600, wood: 5, ore: 4, crystal: 4, core: 3 }
  },
  S: {
    rank: "S",
    label: "Rank S — Sovereign Abyss",
    recommendedLevel: 16,
    enemyLevel: 16,
    enemyHpMult: 3.0,
    enemyDmgMult: 2.3,
    size: { width: 62, length: 102, pillars: 12 },
    enemyCount: 15,
    hasBoss: true,
    colorHex: 0xffe04a,
    badgeBg: "#ffe04a",
    rewards: { gold: 850, wood: 6, ore: 6, crystal: 5, core: 5 }
  }
};

// Test Dungeon + Dungeon Type 1: Stone Crypt
export const DUNGEON_DEFS = [
  {
    id: "trial_vault_e",
    type: "trial",
    name: "Sunken Trial Vault",
    rank: "E",
    gatePos: { x: -60, z: 108 },
    timed: true,
    timeLimitSec: 300,
    description:
      "An ancient Rank E subterranean trial chamber just outside Sunlit Village. Defeat every guardian inside before the arcane timer expires."
  },
  {
    id: "stone_crypt_d",
    type: "stone_crypt",
    name: "Ashen Stone Crypt",
    rank: "D",
    gatePos: { x: 262, z: -12 },
    timed: false,
    timeLimitSec: 0,
    description:
      "A randomized Rank D catacomb outside Riverford Town crawling with Skeleton Warriors & Marksmen. Dodge floor spike traps, collect 2 Crypt Keys, and unseal Bone Warden Vaelkar's sanctum."
  },
  {
    id: "spider_cave_c",
    type: "spider_cave",
    name: "Silk-Web Hollow",
    rank: "C",
    gatePos: { x: -138, z: -118 },
    timed: false,
    timeLimitSec: 0,
    description:
      "A randomized Rank C cavern deep inside Whispering Forest webbed by Chitinous Silt-Crawlers. Sticky silk pools slow your stride (Dodge Roll [C] or Fireball/heavy strike to clear), cocoons drop ambushes from above, and Khareth, the Weaver of Ash awaits inside."
  }
].concat(EXTENDED_DUNGEON_DEFS);

const dungeonHooks = {
  onSaveAtEntrance: null,
  onDamagePlayer: null
};

export function registerDungeonHooks(next) {
  if (!next) return;
  if (typeof next.onSaveAtEntrance === "function") dungeonHooks.onSaveAtEntrance = next.onSaveAtEntrance;
  if (typeof next.onDamagePlayer === "function") dungeonHooks.onDamagePlayer = next.onDamagePlayer;
}

const RANK_ORDER = ["E", "D", "C", "B", "A", "S"];
export function getNextHigherRank(rankLetter) {
  const idx = RANK_ORDER.indexOf(String(rankLetter || "E").toUpperCase());
  if (idx === -1 || idx >= RANK_ORDER.length - 1) return "S";
  return RANK_ORDER[idx + 1];
}

export function clearVeiledThresholdGate() {
  const vg = refs.veiledGate;
  if (vg && vg.group && refs.scene) {
    refs.scene.remove(vg.group);
    disposeObjectTree(vg.group);
  }
  refs.veiledGate = null;
}

export function spawnVeiledThresholdGate(parentDungeon) {
  if (!parentDungeon || !refs.scene) return null;
  clearVeiledThresholdGate();

  const nextRank = getNextHigherRank(parentDungeon.rankSpec ? parentDungeon.rankSpec.rank : "E");
  const rankSpec = getDungeonRankSpec(nextRank);
  const ret = parentDungeon.returnPos || { x: 0, z: 0 };
  const vx = ret.x + 6.5;
  const vz = ret.z - 2.0;
  const vy = getTerrainHeight(vx, vz);

  const arch = buildPortalArchway(0xff4a6e);
  arch.group.position.set(vx, vy, vz);
  arch.group.scale.setScalar(1.08);
  refs.scene.add(arch.group);

  const def = {
    id: "veiled_" + Date.now(),
    type: parentDungeon.def && parentDungeon.def.type === "spider_cave" ? "spider_cave" : "trial",
    isVeiled: true,
    name: "Veiled Threshold (" + nextRank + ")",
    rank: nextRank,
    gatePos: { x: vx, z: vz },
    timed: false,
    timeLimitSec: 0,
    description:
      "A hidden crimson Veiled Threshold! The return portal locks until all guardians & their warden fall. Grants 2x Oath XP and bonus Echo Embers."
  };

  refs.veiledGate = {
    def: def,
    rankSpec: rankSpec,
    group: arch.group,
    portalDisc: arch.portalDisc,
    portalRing: arch.portalRing,
    keystone: arch.keystone,
    pos: { x: vx, y: vy, z: vz },
    savePos: { x: vx + 3.0, y: vy, z: vz + 1.5 },
    ttlSec: 150
  };
  return refs.veiledGate;
}

export function createDungeonRng(seed) {
  let s = (Number(seed) || Date.now()) >>> 0;
  if (s === 0) s = 123456789;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function generateCryptLayout(rankSpec, seed) {
  const rng = createDungeonRng(seed);
  const w = rankSpec.size.width;
  const len = rankSpec.size.length;
  const halfW = w / 2;
  const halfL = len / 2;
  const doorZ = -Math.round(halfL * 0.34);

  const pillarPattern = Math.floor(rng() * 3);
  const keyWingCandidates = [
    { x: -halfW + 4.2, z: Math.round(halfL * 0.25) },
    { x: halfW - 4.2, z: Math.round(halfL * 0.25) },
    { x: -halfW + 4.2, z: Math.round(doorZ + 5.5) },
    { x: halfW - 4.2, z: Math.round(doorZ + 5.5) }
  ];
  for (let i = keyWingCandidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = keyWingCandidates[i];
    keyWingCandidates[i] = keyWingCandidates[j];
    keyWingCandidates[j] = tmp;
  }
  const keyPositions = [keyWingCandidates[0], keyWingCandidates[1]];

  const trapZones = [
    { x: (rng() - 0.5) * 4.5, z: Math.round(halfL * 0.36) },
    { x: -halfW * 0.5 + (rng() - 0.5) * 2.5, z: Math.round(halfL * 0.05) },
    { x: halfW * 0.5 + (rng() - 0.5) * 2.5, z: Math.round(halfL * 0.05) },
    { x: (rng() - 0.5) * 5.0, z: Math.round(doorZ + 4.2) }
  ];

  return {
    seed: seed,
    pillarPattern: pillarPattern,
    doorZ: doorZ,
    keyPositions: keyPositions,
    trapPositions: trapZones,
    sarcophagusMirror: rng() > 0.5
  };
}

export function generateSpiderCaveLayout(rankSpec, seed) {
  const rng = createDungeonRng(seed);
  const w = rankSpec.size.width;
  const len = rankSpec.size.length;
  const halfW = w / 2;
  const halfL = len / 2;

  const webZones = [
    { x: (rng() - 0.5) * 6.0, z: Math.round(halfL * 0.34), radius: 3.1 + rng() * 0.5 },
    { x: -halfW * 0.36 + (rng() - 0.5) * 2.5, z: Math.round(halfL * 0.06), radius: 3.2 + rng() * 0.6 },
    { x: halfW * 0.36 + (rng() - 0.5) * 2.5, z: Math.round(halfL * 0.04), radius: 3.2 + rng() * 0.6 },
    { x: (rng() - 0.5) * 7.0, z: Math.round(-halfL * 0.24), radius: 3.4 + rng() * 0.6 },
    { x: (rng() - 0.5) * 8.0, z: Math.round(-halfL * 0.52), radius: 3.5 + rng() * 0.7 }
  ];

  const ambushZones = [
    { x: -halfW * 0.42, z: Math.round(halfL * 0.22 + (rng() - 0.5) * 4) },
    { x: halfW * 0.42, z: Math.round(-halfL * 0.06 + (rng() - 0.5) * 4) },
    { x: (rng() > 0.5 ? -1 : 1) * halfW * 0.35, z: Math.round(-halfL * 0.36 + (rng() - 0.5) * 4) }
  ];

  const rockClusters = [];
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const rx = side * (halfW * 0.38 + rng() * (halfW * 0.36));
    const rz = -halfL * 0.65 + (i / 5) * (len * 0.72) + (rng() - 0.5) * 3.0;
    rockClusters.push({ x: rx, z: rz, radius: 1.05 + rng() * 0.45, height: 3.5 + rng() * 3.2 });
  }

  return {
    seed: seed,
    webZones: webZones,
    ambushZones: ambushZones,
    rockClusters: rockClusters,
    sporeHueShift: rng() > 0.5
  };
}

let pendingGateDef = null;
let nearDungeonAction = null;

export function getDungeonRankSpec(rankLetter) {
  const key = String(rankLetter || "E").toUpperCase();
  return DUNGEON_RANKS[key] || DUNGEON_RANKS.E;
}

export function computePlayerCombatLevel() {
  const survLv = (gameState.survival && gameState.survival.level) || 1;
  const oathLv = (gameState.oath && gameState.oath.rank) || 1;
  const ch = (gameState.storyProgress && gameState.storyProgress.chapter) || gameState.storyPart || 1;
  let upgradeBonus = 0;
  if (gameState.weaponLevels) {
    Object.keys(gameState.weaponLevels).forEach(function (k) {
      upgradeBonus += Math.max(0, (gameState.weaponLevels[k] || 1) - 1);
    });
  }
  const derived = 1 + Math.floor((ch - 1) * 1.25) + Math.floor(upgradeBonus / 2);
  return Math.max(survLv, oathLv, derived);
}

export function formatDungeonTime(totalSeconds) {
  const s = Math.max(0, Math.ceil(totalSeconds || 0));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return (mm < 10 ? "0" + mm : String(mm)) + ":" + (ss < 10 ? "0" + ss : String(ss));
}

function buildSaveObeliskMesh(x, y, z, colorHex) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x3b4048 });
  const runeMat = new THREE.MeshBasicMaterial({ color: colorHex || 0x52f2e2 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 1.1), stoneMat);
  base.position.y = 0.175;
  grp.add(base);

  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.45, 0.55), stoneMat);
  pillar.position.y = 1.05;
  grp.add(pillar);

  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), runeMat);
  crystal.position.y = 2.15;
  grp.add(crystal);

  return { group: grp, crystal: crystal };
}

function buildPortalArchway(colorHex) {
  const archGroup = new THREE.Group();
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x2f333b });
  const trimMat = new THREE.MeshLambertMaterial({ color: 0x8d7240 });
  const portalMat = new THREE.MeshBasicMaterial({
    color: colorHex || 0x52e69c,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide
  });
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide
  });

  // Twin carved stone gate columns + lintel
  [-2.1, 2.1].forEach(function (px) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.6, 0.95), stoneMat);
    col.position.set(px, 2.3, 0);
    col.castShadow = true;
    archGroup.add(col);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.35, 1.18), trimMat);
    cap.position.set(px, 4.65, 0);
    archGroup.add(cap);
  });

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.72, 1.15), stoneMat);
  lintel.position.set(0, 5.1, 0);
  lintel.castShadow = true;
  archGroup.add(lintel);

  const keystone = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), new THREE.MeshBasicMaterial({ color: colorHex || 0x52e69c }));
  keystone.position.set(0, 5.55, 0.55);
  archGroup.add(keystone);

  const portalDisc = new THREE.Mesh(new THREE.CircleGeometry(1.85, 28), portalMat);
  portalDisc.position.set(0, 2.4, 0);
  archGroup.add(portalDisc);

  const portalRing = new THREE.Mesh(new THREE.RingGeometry(1.52, 1.88, 28), ringMat);
  portalRing.position.set(0, 2.4, 0.04);
  archGroup.add(portalRing);

  return { group: archGroup, portalDisc: portalDisc, portalRing: portalRing, keystone: keystone };
}

export function createDungeonGates() {
  refs.onExitDungeon = exitDungeon;
  if (!refs.scene) return;
  refs.dungeonGates = [];

  for (let i = 0; i < DUNGEON_DEFS.length; i++) {
    const def = DUNGEON_DEFS[i];
    const rankSpec = getDungeonRankSpec(def.rank);
    const gx = def.gatePos.x;
    const gz = def.gatePos.z;
    const gy = getTerrainHeight(gx, gz);

    const arch = buildPortalArchway(rankSpec.colorHex);
    arch.group.position.set(gx, gy, gz);
    refs.scene.add(arch.group);

    // Colliders on left & right stone gateposts
    addCylinderCollider(gx - 2.1, gz, 0.58, gy, gy + 5.2);
    addCylinderCollider(gx + 2.1, gz, 0.58, gy, gy + 5.2);

    // Exterior Entrance Save Obelisk right next to the gate
    const sx = gx + 3.4;
    const sz = gz + 1.8;
    const sy = getTerrainHeight(sx, sz);
    const saveObs = buildSaveObeliskMesh(sx, sy, sz, 0x5ef7ea);
    refs.scene.add(saveObs.group);
    addCylinderCollider(sx, sz, 0.62, sy, sy + 2.5);

    refs.dungeonGates.push({
      def: def,
      rankSpec: rankSpec,
      group: arch.group,
      portalDisc: arch.portalDisc,
      portalRing: arch.portalRing,
      keystone: arch.keystone,
      saveGroup: saveObs.group,
      saveCrystal: saveObs.crystal,
      savePos: { x: sx, y: sy, z: sz },
      pos: { x: gx, y: gy, z: gz }
    });
  }
  syncHiddenGatesFromDiscoveries();
}

const HIDDEN_GATE_DEFS = [
  {
    id: "hidden_abyssal_vault",
    conditionType: "fragment",
    requiresFragment: "sea_chart",
    type: "flooded_temple",
    name: "Hidden Abyssal Vault",
    rank: "A",
    gatePos: { x: 192, z: -162 },
    timed: false,
    timeLimitSec: 0,
    isHiddenMapGate: true,
    portalColor: 0xffd54f,
    clue: "Recover the Torn Sea-Chart Fragment inside Sunken Flooded Temple to reveal this vault near Frostpeak Cavern.",
    description:
      "Revealed by the Torn Sea-Chart Fragment! Clear this Rank A drowned vault to claim the Tide-Caller Trident and Abyssal Maelstrom spell."
  },
  {
    id: "hidden_ember_sanctum",
    conditionType: "fragment",
    requiresFragment: "charred_spire",
    type: "fire_forge",
    name: "Hidden Ember-Star Sanctum",
    rank: "B",
    gatePos: { x: -198, z: -142 },
    timed: false,
    timeLimitSec: 0,
    isHiddenMapGate: true,
    portalColor: 0xffd54f,
    clue: "Claim the Charred Spire Map Fragment inside Caldera Fire Forge to unseal this gate north of Whispering Forest.",
    description:
      "Revealed by the Charred Spire Map Fragment! Conquer this hidden kiln vault to claim the Caldera World-Maul and Ashen Meteorfall spell."
  },
  {
    id: "hidden_citadel_sanctum",
    conditionType: "quest",
    requiresQuest: "q3",
    type: "sky_ruins",
    name: "Moonfall Covenant Gate",
    rank: "A",
    gatePos: { x: 92, z: -178 },
    timed: false,
    timeLimitSec: 0,
    portalColor: 0x7ce8a6,
    clue: "Complete Quest: Guardians of the Ruins (Hunter Lyra) to manifest this covenanted sky gate northeast of Fortified City.",
    description:
      "Appears only after completing the Guardians of the Ruins quest! A lofty sky trial suspended above the northern citadel cliffs."
  },
  {
    id: "hidden_moonwell_rift",
    conditionType: "night",
    type: "mirror_maze",
    name: "Crescent Moonwell Rift",
    rank: "A",
    gatePos: { x: -292, z: -172 },
    timed: true,
    timeLimitSec: 240,
    portalColor: 0xaeb8ff,
    clue: "Materializes ONLY at Night (dusk until dawn) beside Moonlight Temple in the deep northwest.",
    description:
      "A shimmering lunar-glass rift that exists solely between dusk and dawn outside Moonlight Temple."
  },
  {
    id: "hidden_stormcaller_vault",
    conditionType: "weather",
    type: "boss_tower",
    name: "Tempest-Bound Gale Vault",
    rank: "B",
    gatePos: { x: 332, z: -96 },
    timed: true,
    timeLimitSec: 260,
    portalColor: 0x70d6ff,
    clue: "Appears ONLY during Bad Weather (Storm or Blizzard) along the eastern highlands east of Frostpeak.",
    description:
      "A thunder-charged monolith revealed only when fierce storms or blizzards sweep across Aethelgard."
  }
];

export function ensureDungeonLog() {
  if (!gameState.dungeonLog || typeof gameState.dungeonLog !== "object") {
    gameState.dungeonLog = { foundIds: [], clearedCounts: {}, bestTimes: {} };
  }
  const log = gameState.dungeonLog;
  if (!Array.isArray(log.foundIds)) log.foundIds = [];
  if (!log.clearedCounts || typeof log.clearedCounts !== "object") log.clearedCounts = {};
  if (!log.bestTimes || typeof log.bestTimes !== "object") log.bestTimes = {};
  return log;
}

export function isHiddenGateConditionMet(def) {
  if (!def) return false;
  if (def.conditionType === "quest") {
    return Boolean(gameState.quests && gameState.quests[def.requiresQuest] === "completed");
  }
  if (def.conditionType === "night") {
    return isNightTime();
  }
  if (def.conditionType === "weather") {
    return isBadWeather();
  }
  if (def.requiresFragment) {
    const disc = ensureDiscoveryState();
    return Array.isArray(disc.mapFragments) && disc.mapFragments.includes(def.requiresFragment);
  }
  return true;
}

export function markDungeonFound(def, announce) {
  if (!def || !def.id) return false;
  const log = ensureDungeonLog();
  if (log.foundIds.includes(def.id)) return false;
  log.foundIds.push(def.id);
  if (announce) {
    showCombatToast("Dungeon Discovered: " + def.name + " (Rank " + def.rank + ")!", 2.2);
  }
  return true;
}

export function recordDungeonClear(def, elapsedSec) {
  if (!def || !def.id) return;
  const log = ensureDungeonLog();
  markDungeonFound(def, false);
  log.clearedCounts[def.id] = (Number(log.clearedCounts[def.id]) || 0) + 1;
  const sec = Math.max(1, Math.round(Number(elapsedSec) || 1));
  if (!log.bestTimes[def.id] || sec < log.bestTimes[def.id]) {
    log.bestTimes[def.id] = sec;
  }
}

export function getAllKnownDungeonDefs() {
  return DUNGEON_DEFS.concat(HIDDEN_GATE_DEFS);
}

export function getDungeonLogSummary() {
  const log = ensureDungeonLog();
  const allDefs = getAllKnownDungeonDefs();
  const foundSet = new Set(log.foundIds);
  const found = [];
  const cleared = [];
  const clues = [];

  for (let i = 0; i < allDefs.length; i++) {
    const def = allDefs[i];
    const rankSpec = getDungeonRankSpec(def.rank);
    const regionName = def.gatePos ? getRegionAt(def.gatePos.x, def.gatePos.z) : "Aethelgard";
    const clears = Number(log.clearedCounts[def.id]) || 0;
    const bestTimeSec = Number(log.bestTimes[def.id]) || 0;
    const isHidden = Boolean(def.conditionType || def.isHiddenMapGate);
    const activeNow = isHidden ? isHiddenGateConditionMet(def) : true;
    const entry = {
      id: def.id,
      name: def.name,
      rank: def.rank,
      rankSpec: rankSpec,
      region: regionName,
      gatePos: def.gatePos,
      clears: clears,
      bestTimeSec: bestTimeSec,
      isHidden: isHidden,
      conditionType: def.conditionType || "overworld",
      activeNow: activeNow,
      clue: def.clue || ("Explore " + regionName + " (" + Math.round(def.gatePos.x) + ", " + Math.round(def.gatePos.z) + ") to discover this Rank " + def.rank + " gate.")
    };

    if (clears > 0) cleared.push(entry);
    if (foundSet.has(def.id) || clears > 0) found.push(entry);
    else clues.push(entry);
  }

  return {
    found: found,
    cleared: cleared,
    clues: clues,
    totalCount: allDefs.length
  };
}

export function syncHiddenGatesFromDiscoveries() {
  const sceneAvailable = Boolean(refs.scene);
  if (!refs.hiddenGates) refs.hiddenGates = [];

  for (let i = 0; i < HIDDEN_GATE_DEFS.length; i++) {
    const def = HIDDEN_GATE_DEFS[i];
    const activeNow = isHiddenGateConditionMet(def);
    let existing = null;
    for (let j = 0; j < refs.hiddenGates.length; j++) {
      if (refs.hiddenGates[j] && refs.hiddenGates[j].def && refs.hiddenGates[j].def.id === def.id) {
        existing = refs.hiddenGates[j];
        break;
      }
    }

    if (!existing && activeNow && sceneAvailable) {
      const rankSpec = getDungeonRankSpec(def.rank);
      const gx = def.gatePos.x;
      const gz = def.gatePos.z;
      const gy = getTerrainHeight(gx, gz);
      const arch = buildPortalArchway(def.portalColor || 0xffd54f);
      arch.group.position.set(gx, gy, gz);
      arch.group.visible = !gameState.inDungeon;
      refs.scene.add(arch.group);
      const colL = addCylinderCollider(gx - 2.1, gz, 0.58, gy, gy + 5.2);
      const colR = addCylinderCollider(gx + 2.1, gz, 0.58, gy, gy + 5.2);

      existing = {
        def: def,
        rankSpec: rankSpec,
        group: arch.group,
        portalDisc: arch.portalDisc,
        portalRing: arch.portalRing,
        keystone: arch.keystone,
        colliders: [colL, colR],
        isManifested: true,
        pos: { x: gx, y: gy, z: gz },
        savePos: { x: gx + 3.2, y: gy, z: gz + 1.8 }
      };
      refs.hiddenGates.push(existing);
    } else if (existing) {
      existing.isManifested = activeNow;
      if (existing.colliders) {
        for (let c = 0; c < existing.colliders.length; c++) {
          existing.colliders[c]._removed = !activeNow;
        }
      }
      if (!activeNow && existing.group) {
        existing.group.visible = false;
      }
    }
  }
}

function setOverworldActorsVisible(visible) {
  const sky = refs.skyData;
  if (sky) {
    if (sky.skyDome) sky.skyDome.visible = visible;
    if (sky.starPoints) sky.starPoints.visible = visible;
    if (sky.cloudGroup) sky.cloudGroup.visible = visible;
    if (sky.sunMesh) sky.sunMesh.visible = visible;
    if (sky.moonMesh) sky.moonMesh.visible = visible;
  }
  const listGroups = [
    refs.villagers,
    refs.wildlifePool
  ];
  listGroups.forEach(function (arr) {
    if (!arr) return;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i] && arr[i].group) arr[i].group.visible = visible;
    }
  });
  [refs.collectables, refs.fuelCrystals, refs.waystones].forEach(function (arr) {
    if (!arr) return;
    for (let i = 0; i < arr.length; i++) {
      const m = arr[i] && (arr[i].group || arr[i].mesh);
      if (m) m.visible = visible;
    }
  });
  if (refs.campMeshes) {
    for (let i = 0; i < refs.campMeshes.length; i++) {
      if (refs.campMeshes[i]) refs.campMeshes[i].visible = visible;
    }
  }
  [refs.horseGroup, refs.camelGroup, refs.elephantGroup, refs.chariotGroup, refs.birdGroup].forEach(function (g) {
    if (g) g.visible = visible;
  });
  if (refs.dungeonGates) {
    for (let i = 0; i < refs.dungeonGates.length; i++) {
      refs.dungeonGates[i].group.visible = visible;
      refs.dungeonGates[i].saveGroup.visible = visible;
    }
  }
  if (refs.hiddenGates) {
    for (let i = 0; i < refs.hiddenGates.length; i++) {
      const hg = refs.hiddenGates[i];
      if (hg && hg.group) hg.group.visible = visible && Boolean(hg.isManifested);
    }
  }
}

function buildStoneCryptMap(def, rankSpec, layout) {
  const plan = generateMultiSectionPlan(def, rankSpec, (layout && layout.seed) || Date.now());
  const base = buildMultiSectionGeometry(plan, def, rankSpec, getWorldCtx());
  const mapGroup = base.mapGroup;
  const wallH = 7.6;

  const mossMat = new THREE.MeshLambertMaterial({ color: 0x2f4538 });
  const boneMat = new THREE.MeshLambertMaterial({ color: 0xd8d0bc });
  const ironMat = new THREE.MeshLambertMaterial({ color: 0x4b535e });
  const keyMat = new THREE.MeshBasicMaterial({ color: 0xffd54f });

  // Locked Iron Sanctum Door sealing the North exit of Middle Chamber -> Deeper Section
  const mid = plan.middleRoom;
  const doorGap = (mid.openN && mid.openN[0]) ? mid.openN[0] : [mid.cx - 3.4, mid.cx + 3.4];
  const doorX = (doorGap[0] + doorGap[1]) * 0.5;
  const doorW = Math.max(6.4, doorGap[1] - doorGap[0] + 0.6);
  const doorZ = mid.z0;

  const doorGroup = new THREE.Group();
  doorGroup.position.set(doorX, 0, doorZ);
  for (let bx = -doorW * 0.4; bx <= doorW * 0.4 + 0.05; bx += 0.85) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, wallH - 0.4, 8), ironMat);
    bar.position.set(bx, (wallH - 0.4) / 2, 0);
    doorGroup.add(bar);
  }
  const lockSigil = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45, 0),
    new THREE.MeshBasicMaterial({ color: 0xffc857 })
  );
  lockSigil.position.set(0, 2.2, 0.25);
  doorGroup.add(lockSigil);
  mapGroup.add(doorGroup);
  const doorCollider = addBoxCollider(doorX, doorZ, doorW, 1.2, 0, wallH, { isDungeonCollider: true });

  // Crypt Sarcophagi inside Middle Chamber flanks
  [
    [mid.x0 + 3.2, mid.cz - 2.2],
    [mid.x1 - 3.2, mid.cz + 2.2]
  ].forEach(function (sp) {
    const sarc = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.0, 3.2), mossMat);
    sarc.position.set(sp[0], 0.5, sp[1]);
    mapGroup.add(sarc);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 3.0), boneMat);
    lid.position.set(sp[0], 1.1, sp[1]);
    mapGroup.add(lid);
    addBoxCollider(sp[0], sp[1], 2.2, 3.4, 0, 1.3, { isDungeonCollider: true });
  });

  // 2 Collectible Golden Skeleton Keys inside randomized Branch / Middle flanks (south of doorZ)
  const keyCoords = [];
  if (plan.branchChests.length >= 1) keyCoords.push({ x: plan.branchChests[0].x, z: plan.branchChests[0].z + 2.2 });
  else keyCoords.push({ x: mid.x0 + 3.2, z: mid.cz + 3.6 });
  if (plan.branchChests.length >= 2) keyCoords.push({ x: plan.branchChests[1].x, z: plan.branchChests[1].z + 2.2 });
  else keyCoords.push({ x: mid.x1 - 3.2, z: mid.cz - 3.6 });

  const cryptKeys = [];
  keyCoords.forEach(function (kp, idx) {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.9, 8), mossMat);
    ped.position.set(kp.x, 0.45, kp.z);
    mapGroup.add(ped);
    const kGrp = new THREE.Group();
    kGrp.position.set(kp.x, 1.45, kp.z);
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 6, 12), keyMat);
    bow.position.y = 0.22;
    kGrp.add(bow);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.08), keyMat);
    shaft.position.y = -0.08;
    kGrp.add(shaft);
    mapGroup.add(kGrp);
    cryptKeys.push({ id: idx, x: kp.x, z: kp.z, mesh: kGrp, collected: false });
  });

  refs.scene.add(mapGroup);
  return Object.assign({}, base, {
    plan: plan,
    cryptKeys: cryptKeys,
    cryptDoor: {
      x: doorX,
      z: doorZ,
      mesh: doorGroup,
      sigil: lockSigil,
      collider: doorCollider,
      unlocked: false,
      keysRequired: cryptKeys.length
    }
  });
}

function buildSpiderCaveMap(def, rankSpec, layout) {
  const plan = generateMultiSectionPlan(def, rankSpec, (layout && layout.seed) || Date.now());
  const base = buildMultiSectionGeometry(plan, def, rankSpec, getWorldCtx());
  const mapGroup = base.mapGroup;

  const rockMat = new THREE.MeshLambertMaterial({ color: 0x191d1e });
  const silkMat = new THREE.MeshBasicMaterial({
    color: 0xdce6df,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide
  });
  const sporeMat = new THREE.MeshBasicMaterial({ color: (layout && layout.sporeHueShift) ? 0x5ef7b4 : 0xffb347 });
  const cocoonMat = new THREE.MeshStandardMaterial({
    color: 0xd9cbb8,
    emissive: 0x6b3e12,
    emissiveIntensity: 0.45,
    roughness: 0.55
  });

  // Cave stalagmites tucked near tunnel bends & chamber corners
  plan.entranceIndices.forEach(function (sIdx, idx) {
    const sec = plan.sections[sIdx];
    const rx = sec.cx + (idx % 2 === 0 ? -sec.w * 0.34 : sec.w * 0.34);
    const rz = sec.cz;
    const h = 3.6 + (idx % 3) * 0.8;
    const stal = new THREE.Mesh(new THREE.ConeGeometry(0.95, h, 7), rockMat);
    stal.position.set(rx, h / 2, rz);
    mapGroup.add(stal);
    const crys = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), sporeMat);
    crys.position.set(rx, 1.7, rz);
    mapGroup.add(crys);
    addCylinderCollider(rx, rz, 0.85, 0, h, { isDungeonCollider: true });
  });

  // Sticky Floor Web Pools across Entrance, Middle Chamber & Deeper Section
  const webSpecs = [];
  if (plan.entranceIndices.length > 1) {
    const es = plan.sections[plan.entranceIndices[1]];
    webSpecs.push({ x: es.cx, z: es.cz, r: 3.1 });
  }
  const mid = plan.middleRoom;
  webSpecs.push({ x: mid.cx - 4.2, z: mid.cz + 1.8, r: 3.4 });
  webSpecs.push({ x: mid.cx + 4.2, z: mid.cz - 2.0, r: 3.4 });
  if (plan.deeperIndices.length > 0) {
    const ds = plan.sections[plan.deeperIndices[0]];
    webSpecs.push({ x: ds.cx, z: ds.cz, r: 3.2 });
  }
  webSpecs.push({ x: plan.bossRoom.cx, z: plan.bossRoom.cz + 4.0, r: 3.6 });

  const webPatches = webSpecs.map(function (ws) {
    const webGrp = new THREE.Group();
    webGrp.position.set(ws.x, 0.045, ws.z);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(ws.r, 18), silkMat);
    disc.rotation.x = -Math.PI / 2;
    webGrp.add(disc);
    const ring = new THREE.Mesh(new THREE.RingGeometry(ws.r * 0.55, ws.r * 0.72, 16), silkMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    webGrp.add(ring);
    mapGroup.add(webGrp);
    return { x: ws.x, z: ws.z, radius: ws.r, mesh: webGrp, suppressedTimer: 0 };
  });

  // Hanging Amber-Silk Ambush Cocoons in Middle Chamber & Deeper Section
  const ambushCoords = [
    { x: mid.cx - 4.5, z: mid.cz - 3.5 },
    { x: mid.cx + 4.5, z: mid.cz + 3.0 }
  ];
  if (plan.deeperIndices.length > 0) {
    const ds = plan.sections[plan.deeperIndices[0]];
    ambushCoords.push({ x: ds.cx, z: ds.cz - 3.5 });
  }
  const ambushNodes = ambushCoords.map(function (az) {
    const cGrp = new THREE.Group();
    cGrp.position.set(az.x, 0, az.z);
    const sac = new THREE.Mesh(new THREE.SphereGeometry(0.68, 10, 8), cocoonMat);
    sac.scale.set(0.85, 1.45, 0.85);
    sac.position.y = 3.6;
    cGrp.add(sac);
    const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.6, 6), silkMat);
    thread.position.y = 6.1;
    cGrp.add(thread);
    mapGroup.add(cGrp);
    return { x: az.x, z: az.z, mesh: cGrp, triggered: false, enemy: null };
  });

  refs.scene.add(mapGroup);
  return Object.assign({}, base, {
    plan: plan,
    webPatches: webPatches,
    ambushNodes: ambushNodes
  });
}

function isExtendedDungeonType(type) {
  return EXTENDED_DUNGEON_DEFS.some(function (d) { return d.type === type; });
}

function getWorldCtx() {
  return {
    buildSaveObeliskMesh: buildSaveObeliskMesh,
    buildPortalArchway: buildPortalArchway,
    disposeObjectTree: disposeObjectTree,
    onDamagePlayer: dungeonHooks.onDamagePlayer
  };
}

function buildDungeonArenaMap(def, rankSpec, layout) {
  if (def && def.type === "stone_crypt") {
    return buildStoneCryptMap(def, rankSpec, layout);
  }
  if (def && def.type === "spider_cave") {
    return buildSpiderCaveMap(def, rankSpec, layout);
  }
  if (def && isExtendedDungeonType(def.type)) {
    return buildExtendedDungeonMap(def, rankSpec, layout, getWorldCtx());
  }
  const plan = generateMultiSectionPlan(def, rankSpec, (layout && layout.seed) || Date.now());
  const base = buildMultiSectionGeometry(plan, def, rankSpec, getWorldCtx());
  refs.scene.add(base.mapGroup);
  return Object.assign({}, base, { plan: plan });
}

function finalizeDungeonSectionEnemies(spawned, rankSpec, minHp) {
  const floorHp = minHp || 40;
  for (let i = 0; i < spawned.length; i++) {
    const en = spawned[i];
    const hpScale = en._secHpScale || 1.0;
    const dmgScale = en._secDmgScale || 1.0;
    en.isDungeonEnemy = true;
    en.maxHealth = Math.max(floorHp, Math.round(en.maxHealth * rankSpec.enemyHpMult * hpScale));
    en.health = en.maxHealth;
    en.attackDamage = Math.max(8, Math.round(en.attackDamage * rankSpec.enemyDmgMult * dmgScale));
    en.noticeRange = 20;
    en.loseRange = 36;
    resetSingleEnemy(en);
    const sp = en.patrolPoints[0];
    en.group.position.set(sp[0], en.ambushDormant ? 4.4 : 0, sp[1]);
    if (en.ambushDormant) {
      en.group.visible = false;
    }
  }
  return spawned;
}

function spawnCryptEnemies(def, rankSpec, layout, arena) {
  const slots = buildDistributedSpawnSlots(arena.plan, rankSpec);
  const spawned = [];
  function pushTag(en, slot) {
    en._secHpScale = slot.hpScale;
    en._secDmgScale = slot.dmgScale;
    spawned.push(en);
  }
  slots.entrance.forEach(function (sl, i) { pushTag(createSkeletonEnemy(sl.patrol, "Crypt Scout", i % 2 === 1 ? "skeleton_archer" : "skeleton_warrior"), sl); });
  slots.branches.forEach(function (sl) { pushTag(createSkeletonEnemy(sl.patrol, "Ossuary Skeleton", "skeleton_warrior"), sl); });
  slots.middle.forEach(function (sl, i) { pushTag(createSkeletonEnemy(sl.patrol, i === 0 ? "Tomb Marksman" : "Catacomb Guard", i === 0 ? "skeleton_archer" : "skeleton_warrior"), sl); });
  slots.deeper.forEach(function (sl, i) { pushTag(createSkeletonEnemy(sl.patrol, "Crypt Boneguard", i % 2 === 0 ? "skeleton_warrior" : "skeleton_archer"), sl); });
  if (slots.boss) pushTag(createSkeletonEnemy(slots.boss.patrol, "Bone Warden Vaelkar", "crypt_boss"), slots.boss);
  slots.bossEscorts.forEach(function (sl) { pushTag(createSkeletonEnemy(sl.patrol, "Sanctum Skeleton", "skeleton_warrior"), sl); });
  return finalizeDungeonSectionEnemies(spawned, rankSpec, 45);
}

function spawnSpiderCaveEnemies(def, rankSpec, layout, arena) {
  const slots = buildDistributedSpawnSlots(arena.plan, rankSpec);
  const spawned = [];
  function pushTag(en, slot) {
    en._secHpScale = slot.hpScale;
    en._secDmgScale = slot.dmgScale;
    spawned.push(en);
  }
  slots.entrance.forEach(function (sl) { pushTag(createSpiderCaveEnemy(sl.patrol, "Cave Silt-Scout", "silt_crawler"), sl); });
  slots.branches.forEach(function (sl) { pushTag(createSpiderCaveEnemy(sl.patrol, "Web-Loom Crawler", "silt_crawler"), sl); });
  slots.middle.forEach(function (sl) { pushTag(createSpiderCaveEnemy(sl.patrol, "Chitinous Silt-Crawler", "silt_crawler"), sl); });
  slots.deeper.forEach(function (sl) { pushTag(createSpiderCaveEnemy(sl.patrol, "Deep Brood-Crawler", "silt_crawler"), sl); });
  const nodes = (arena && arena.ambushNodes) || [];
  nodes.forEach(function (node) {
    const amb = createSpiderCaveEnemy([[node.x, node.z], [node.x, node.z + 3]], "Ambush Silt-Crawler", "silt_crawler");
    amb.ambushDormant = true;
    amb.group.visible = false;
    node.enemy = amb;
    spawned.push(amb);
  });
  if (slots.boss) pushTag(createSpiderCaveEnemy(slots.boss.patrol, "Khareth, the Weaver of Ash", "spider_boss"), slots.boss);
  slots.bossEscorts.forEach(function (sl) { pushTag(createSpiderCaveEnemy(sl.patrol, "Nestguard Silt-Crawler", "silt_crawler"), sl); });
  return finalizeDungeonSectionEnemies(spawned, rankSpec, 52);
}

function spawnDungeonEnemies(def, rankSpec, layout, arena) {
  if (def && def.type === "stone_crypt") {
    return spawnCryptEnemies(def, rankSpec, layout, arena);
  }
  if (def && def.type === "spider_cave") {
    return spawnSpiderCaveEnemies(def, rankSpec, layout, arena);
  }
  if (def && isExtendedDungeonType(def.type)) {
    return spawnExtendedEnemies(def, rankSpec, layout, arena, 1);
  }
  const slots = buildDistributedSpawnSlots(arena.plan, rankSpec);
  const spawned = [];
  function pushTag(en, slot) {
    en._secHpScale = slot.hpScale;
    en._secDmgScale = slot.dmgScale;
    spawned.push(en);
  }
  slots.entrance.forEach(function (sl) { pushTag(createGuardianEnemy(sl.patrol, "Cave Construct (" + def.rank + ")", "guardian"), sl); });
  slots.branches.forEach(function (sl) { pushTag(createGuardianEnemy(sl.patrol, "Vault Raider (" + def.rank + ")", "guardian"), sl); });
  slots.middle.forEach(function (sl, i) {
    pushTag(i === 0
      ? createArcherEnemy(sl.patrol, "Vault Marksman (" + def.rank + ")")
      : createGuardianEnemy(sl.patrol, "Sanctum Guard (" + def.rank + ")", "guardian"), sl);
  });
  slots.deeper.forEach(function (sl, i) {
    pushTag(i % 2 === 0
      ? createGuardianEnemy(sl.patrol, "Deep Stalker (" + def.rank + ")", rankSpec.rank === "E" ? "guardian" : "stalker")
      : createArcherEnemy(sl.patrol, "Deep Marksman (" + def.rank + ")"), sl);
  });
  if (slots.boss) {
    const boss = createGuardianEnemy(slots.boss.patrol, "Vault Warden (" + def.rank + ")", rankSpec.hasBoss ? "brute" : "guardian");
    boss.isDungeonBoss = true;
    pushTag(boss, slots.boss);
  }
  slots.bossEscorts.forEach(function (sl) { pushTag(createGuardianEnemy(sl.patrol, "Warden Guard (" + def.rank + ")", "guardian"), sl); });
  return finalizeDungeonSectionEnemies(spawned, rankSpec, 40);
}

export function openDungeonGateModal(gateObj) {
  if (!gateObj || gameState.inDungeon) return;
  pendingGateDef = gateObj;
  const def = gateObj.def;
  const rankSpec = gateObj.rankSpec;
  const playerLv = computePlayerCombatLevel();
  const recLv = rankSpec.recommendedLevel;
  const underLeveled = playerLv < recLv;

  if (typeof document !== "undefined") {
    const badge = document.getElementById("dg-rank-badge");
    const title = document.getElementById("dg-title");
    const desc = document.getElementById("dg-desc");
    const grid = document.getElementById("dg-stats-grid");
    const warn = document.getElementById("dg-level-warning");

    if (badge) {
      badge.textContent = "RANK " + rankSpec.rank;
      badge.style.background = rankSpec.badgeBg;
    }
    if (title) title.textContent = def.name;
    if (desc) desc.textContent = def.description;
    if (grid) {
      grid.textContent = "";
      const cells = [
        { k: "RECOMMENDED LEVEL", v: "Lv." + recLv + " (You: Lv." + playerLv + ")" },
        { k: "VAULT SIZE & FOES", v: rankSpec.size.width + "×" + rankSpec.size.length + "m • " + rankSpec.enemyCount + " Foes" },
        { k: "ARCANE TIMER", v: def.timed ? formatDungeonTime(def.timeLimitSec) : "Untimed" },
        { k: "CLEAR REWARD", v: "+" + rankSpec.rewards.gold + "g • +" + rankSpec.rewards.core + " Core" }
      ];
      cells.forEach(function (c) {
        const cell = document.createElement("div");
        cell.className = "dungeon-stat-cell";
        const span = document.createElement("span");
        span.textContent = c.k;
        const strong = document.createElement("strong");
        strong.textContent = c.v;
        cell.appendChild(span);
        cell.appendChild(strong);
        grid.appendChild(cell);
      });
    }
    if (warn) {
      warn.classList.remove("hidden");
      warn.classList.toggle("safe", !underLeveled);
      warn.textContent = underLeveled
        ? ("WARNING: Your level (Lv." + playerLv + ") is below Recommended Level (Lv." + recLv + "). Save at the entrance before entering!")
        : ("Recommended level met (Lv." + playerLv + " / Lv." + recLv + "). Save point available at the entrance.");
    }
    const overlay = document.getElementById("dungeon-gate-overlay");
    if (overlay) overlay.classList.remove("hidden");
  }

  gameState.dungeonGateOpen = true;
  gameState.isAiming = false;
  gameState.isBlocking = false;
  if (typeof document !== "undefined" && document.pointerLockElement && document.exitPointerLock) {
    try { document.exitPointerLock(); } catch (_) {}
  }
}

export function closeDungeonGateModal() {
  gameState.dungeonGateOpen = false;
  pendingGateDef = null;
  if (typeof document !== "undefined") {
    const overlay = document.getElementById("dungeon-gate-overlay");
    if (overlay) overlay.classList.add("hidden");
  }
}

export function triggerEntranceSavePoint() {
  SoundFX.pickup(true);
  gameState.health = Math.min(CONFIG.maxHealth, gameState.health + 35);
  gameState.mana = CONFIG.maxMana;
  if (refs.playerGroup) {
    spawnImpactSparks(refs.playerGroup.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x5ef7ea, 18);
  }
  if (dungeonHooks.onSaveAtEntrance) {
    dungeonHooks.onSaveAtEntrance({
      reason: "dungeon_entrance",
      toastMessage: "Saved at Dungeon Entrance! (+Health & Full Mana)"
    });
  } else {
    showCombatToast("Entrance Checkpoint Reached! (+Health & Full Mana)", 1.8);
  }
}

export function enterDungeon(gateObj) {
  refs.onExitDungeon = exitDungeon;
  const targetGate = gateObj || pendingGateDef;
  if (!targetGate || gameState.inDungeon) return false;
  if (refs.mp && refs.mp.isActive()) {
    showCombatToast("Leave your multiplayer room before entering a solo dungeon.", 2.0);
    return false;
  }

  closeDungeonGateModal();

  // Ensure player enters cleanly on foot
  gameState.isMounted = false;
  gameState.isOnCamel = false;
  gameState.isOnElephant = false;
  gameState.isInChariot = false;
  gameState.isOnBird = false;
  gameState.isGalloping = false;
  gameState.camelDesertBoostActive = false;
  gameState.mountBlend = 0;
  gameState.camelBlend = 0;
  gameState.elephantBlend = 0;
  gameState.chariotBlend = 0;
  gameState.birdBlend = 0;
  if (refs.horseState) refs.horseState.comingToWhistle = false;
  if (refs.birdState) {
    refs.birdState.isFlying = false;
    refs.birdState.forwardSpeed = 0;
  }
  if (refs.birdGroup && refs.birdParts && refs.birdParts.velocity) {
    refs.birdParts.velocity.set(0, 0, 0);
    refs.birdGroup.position.y = getTerrainHeight(refs.birdGroup.position.x, refs.birdGroup.position.z);
  }
  if (typeof document !== "undefined") {
    const mp = document.getElementById("mount-prompt");
    if (mp) mp.classList.add("hidden");
    const tp = document.getElementById("talk-prompt");
    if (tp) tp.classList.add("hidden");
  }
  clearFloatingDamages();
  clearWebGlobs();
  clearDungeonProjectilesAndEffects();

  const def = targetGate.def;
  const rankSpec = targetGate.rankSpec || getDungeonRankSpec(def.rank);
  const isVeiledGate = Boolean(def.isVeiled);
  if (isVeiledGate && refs.veiledGate && refs.veiledGate.def && refs.veiledGate.def.id === def.id) {
    clearVeiledThresholdGate();
  }

  // Snapshot overworld enemies and lighting
  const savedEnemies = (refs.enemies || []).slice();
  for (let i = 0; i < savedEnemies.length; i++) {
    if (savedEnemies[i].group) savedEnemies[i].group.visible = false;
    if (savedEnemies[i].hud && savedEnemies[i].hud.wrapper) {
      savedEnemies[i].hud.wrapper.classList.add("hidden");
    }
  }

  refs.savedOverworldState = {
    returnPos: {
      x: targetGate.pos.x,
      y: targetGate.pos.y,
      z: targetGate.pos.z + 4.4,
      yaw: 0
    },
    enemies: savedEnemies,
    fogColor: refs.scene && refs.scene.fog ? refs.scene.fog.color.getHex() : 0xd8c39e,
    fogDensity: refs.scene && refs.scene.fog ? refs.scene.fog.density : 0.0034,
    ambientIntensity: refs.hemiLight ? refs.hemiLight.intensity : 0.65,
    sunIntensity: refs.sunLight ? refs.sunLight.intensity : 1.0
  };

  setOverworldActorsVisible(false);
  unloadAllWorldChunks();

  gameState.inDungeon = true;
  markDungeonFound(def, false);
  const seed = Date.now() ^ Math.floor(Math.random() * 1e9);
  const layout = def.type === "stone_crypt"
    ? generateCryptLayout(rankSpec, seed)
    : (def.type === "spider_cave"
      ? generateSpiderCaveLayout(rankSpec, seed)
      : (isExtendedDungeonType(def.type) ? generateExtendedLayout(def.type, rankSpec, seed) : { seed: seed }));
  const arena = buildDungeonArenaMap(def, rankSpec, layout);
  const dungeonEnemies = spawnDungeonEnemies(def, rankSpec, layout, arena);
  refs.enemies = dungeonEnemies;

  refs.activeDungeon = {
    def: def,
    rankSpec: rankSpec,
    layout: layout,
    plan: arena.plan || null,
    isVeiled: Boolean(def.isVeiled),
    exitLocked: Boolean(def.isVeiled),
    mapGroup: arena.mapGroup,
    exitArch: arena.exitArch,
    exitPos: arena.exitPos,
    bossExitArch: arena.bossExitArch || null,
    bossExitPos: arena.bossExitPos || null,
    saveCrystal: arena.saveCrystal,
    savePos: arena.savePos,
    checkpointCrystal: arena.checkpointCrystal || null,
    checkpointPos: arena.checkpointPos || null,
    floorPickups: arena.floorPickups || [],
    dungeonChests: arena.dungeonChests || [],
    sectionChunks: arena.sectionChunks || [],
    lightSources: arena.lightSources || [],
    lightPool: arena.lightPool || [],
    torchFlames: arena.torchFlames || [],
    glowCrystals: arena.glowCrystals || [],
    hasDungeonTorch: false,
    weaponSharpBuff: 1.0,
    cryptKeys: arena.cryptKeys || [],
    keysCollected: 0,
    cryptTraps: arena.cryptTraps || [],
    cryptDoor: arena.cryptDoor || null,
    webPatches: arena.webPatches || [],
    ambushNodes: arena.ambushNodes || [],
    movingPlatforms: arena.movingPlatforms || [],
    floodState: arena.floodState || null,
    forgeState: arena.forgeState || null,
    iceState: arena.iceState || null,
    skyState: arena.skyState || null,
    mirrorState: arena.mirrorState || null,
    shadowState: arena.shadowState || null,
    ascendArch: arena.ascendArch || null,
    ascendPos: arena.ascendPos || null,
    towerFloor: 1,
    floorCleared: false,
    trialWave: 1,
    trialKills: 0,
    trialScore: 0,
    waveClearedPending: false,
    waveDelayTimer: 0,
    returnPos: refs.savedOverworldState.returnPos,
    timed: Boolean(def.timed),
    timeLimitSec: def.timeLimitSec || 0,
    remainingSec: def.timed ? (def.timeLimitSec || 300) : 0,
    elapsedSec: 0,
    totalEnemies: dungeonEnemies.length,
    cleared: false
  };
  attachDungeonSecrets(refs.activeDungeon, arena.mapGroup);

  if (refs.scene && refs.scene.fog) {
    if (def.isVeiled) {
      refs.scene.fog.color.setHex(0x180a16);
      refs.scene.fog.density = 0.026;
    } else if (def.type === "sky_ruins") {
      refs.scene.fog.color.setHex(0x6d9ed0);
      refs.scene.fog.density = 0.010;
    } else if (def.type === "shadow_realm") {
      refs.scene.fog.color.setHex(0x050308);
      refs.scene.fog.density = 0.048;
    } else if (def.type === "fire_forge") {
      refs.scene.fog.color.setHex(0x1f0a06);
      refs.scene.fog.density = 0.024;
    } else if (def.type === "ice_fortress") {
      refs.scene.fog.color.setHex(0x142636);
      refs.scene.fog.density = 0.020;
    } else if (def.type === "flooded_temple") {
      refs.scene.fog.color.setHex(0x081a1e);
      refs.scene.fog.density = 0.024;
    } else {
      refs.scene.fog.color.setHex(def.type === "spider_cave" ? 0x09100e : 0x090d14);
      refs.scene.fog.density = def.type === "spider_cave" ? 0.027 : 0.025;
    }
  }
  if (refs.hemiLight) refs.hemiLight.intensity = def.type === "sky_ruins" ? 0.58 : (def.type === "shadow_realm" ? 0.10 : 0.18);
  if (refs.sunLight) refs.sunLight.intensity = def.type === "sky_ruins" ? 0.85 : 0.04;

  if (refs.playerGroup) {
    refs.playerGroup.position.set(arena.spawnPos.x, arena.spawnPos.y || 0, arena.spawnPos.z);
    refs.playerGroup.rotation.set(0, Math.PI, 0);
    if (refs.playerParts && refs.playerParts.velocity) refs.playerParts.velocity.set(0, 0, 0);
  }
  updateDungeonSectionStreaming(refs.activeDungeon, 0, refs.playerGroup ? refs.playerGroup.position : arena.spawnPos);
  relocateOathAlliesNearPlayer();
  camState.yaw = 0;
  camState.smoothTarget = null;
  camState.lockedEnemyIndex = -1;

  SoundFX.questComplete();
  showCombatToast("Entered " + def.name + " (Rank " + rankSpec.rank + ")", 2.2);
  return true;
}

function showDungeonClearOverlay(active) {
  const rankSpec = active.rankSpec;
  const rewards = rankSpec.rewards;
  const isVeiled = Boolean(active.isVeiled);
  const o = ensureOathState();
  const rankMult = 1 + Math.max(0, RANK_ORDER.indexOf(rankSpec.rank));
  const clearXp = (isVeiled ? 160 : 85) + rankMult * 22;
  const clearEmbers = isVeiled ? 2 : 1;

  gameState.gold = (gameState.gold || 0) + rewards.gold + (isVeiled ? 120 : 0);
  if (rewards.wood > 0) addCollectedMaterial("wood", rewards.wood);
  if (rewards.ore > 0) addCollectedMaterial("ore", rewards.ore);
  if (rewards.crystal > 0) addCollectedMaterial("crystal", rewards.crystal);
  if (rewards.core > 0) addCollectedMaterial("core", rewards.core);
  o.embers += clearEmbers;
  if (isVeiled) o.veiledClears += 1;
  grantOathXp(clearXp, null);
  recordDungeonClear(active.def, active.elapsedSec);

  if (active.def && active.def.isHiddenMapGate) {
    claimSecretDiscovery(active.def.id, { cleared: true, dungeonId: active.def.id });
  }

  let spawnedVeiled = null;
  if (!isVeiled && (o.veiledClears === 0 || Math.random() < 0.55)) {
    spawnedVeiled = spawnVeiledThresholdGate(active);
    if (spawnedVeiled) {
      showCombatToast("HIDDEN RIFT OPENED: " + spawnedVeiled.def.name + "!", 3.0);
    }
  }

  if (typeof document !== "undefined") {
    const badge = document.getElementById("dc-rank-badge");
    const title = document.getElementById("dc-title");
    const summary = document.getElementById("dc-time-summary");
    const list = document.getElementById("dc-rewards-list");
    const veiledBtn = document.getElementById("dc-veiled-btn");

    if (badge) {
      badge.textContent = "RANK " + rankSpec.rank;
      badge.style.background = rankSpec.badgeBg;
    }
    if (title) title.textContent = active.def.name + " Cleared!";
    if (summary) {
      summary.textContent = "All " + active.totalEnemies + " dungeon foes defeated in " +
        formatDungeonTime(active.elapsedSec) +
        (active.timed ? (" (Remaining: " + formatDungeonTime(active.remainingSec) + ").") : ".") +
        (spawnedVeiled ? (" A Hidden Veiled Threshold (" + spawnedVeiled.def.name + ") fractured open outside!") : "");
    }
    if (list) {
      list.textContent = "";
      const items = [
        "+" + (rewards.gold + (isVeiled ? 120 : 0)) + " Gold",
        "+" + clearXp + " Oath XP",
        "+" + clearEmbers + " Echo Ember",
        rewards.wood > 0 ? ("+" + rewards.wood + " Sun Wood") : null,
        rewards.ore > 0 ? ("+" + rewards.ore + " Ancient Ore") : null,
        rewards.crystal > 0 ? ("+" + rewards.crystal + " Desert Crystal") : null,
        rewards.core > 0 ? ("+" + rewards.core + " Guardian Core") : null
      ].filter(Boolean);
      items.forEach(function (txt) {
        const chip = document.createElement("span");
        chip.className = "dungeon-reward-chip";
        chip.textContent = txt;
        list.appendChild(chip);
      });
    }
    if (veiledBtn) {
      veiledBtn.classList.toggle("hidden", !spawnedVeiled);
    }
    const overlay = document.getElementById("dungeon-clear-overlay");
    if (overlay) overlay.classList.remove("hidden");
  }

  gameState.dungeonClearOpen = true;
  if (typeof document !== "undefined" && document.pointerLockElement && document.exitPointerLock) {
    try { document.exitPointerLock(); } catch (_) {}
  }
}

export function closeDungeonClearModal() {
  gameState.dungeonClearOpen = false;
  if (typeof document !== "undefined") {
    const overlay = document.getElementById("dungeon-clear-overlay");
    if (overlay) overlay.classList.add("hidden");
  }
}

export async function submitAndOpenTrialLeaderboard(runStats) {
  if (runStats && typeof fetch === "function") {
    try {
      await fetch(apiUrl("/api/leaderboard/trial"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: getFetchCredentials(),
        body: JSON.stringify(runStats)
      });
    } catch (_) {}
  }
  if (typeof document === "undefined") return;
  const listEl = document.getElementById("lb-entries-list");
  const summaryEl = document.getElementById("lb-run-summary");
  const overlay = document.getElementById("leaderboard-overlay");
  if (summaryEl) {
    summaryEl.textContent = runStats
      ? ("Your Run: Wave " + runStats.wave + " • Score " + runStats.score + " • " + runStats.kills + " Kills (" + formatDungeonTime(runStats.durationSec) + ")")
      : "Top Aethelgard Endless Trial Warriors";
  }
  if (listEl) {
    listEl.textContent = "Loading leaderboard...";
    try {
      const res = await fetch(apiUrl("/api/leaderboard/trial"), { credentials: getFetchCredentials() });
      const data = await res.json();
      const entries = (data && data.ok && Array.isArray(data.entries)) ? data.entries : [];
      listEl.textContent = "";
      if (entries.length === 0) {
        const empty = document.createElement("div");
        empty.className = "inv-item-sub";
        empty.textContent = "No Endless Trial scores recorded yet. Survive waves and exit the Trial to post a score!";
        listEl.appendChild(empty);
      } else {
        entries.forEach(function (ent, idx) {
          const row = document.createElement("div");
          row.className = "inv-item";
          row.innerHTML =
            '<div><div class="inv-item-title">#' + (idx + 1) + ' ' + String(ent.username || "Adventurer") + '</div>' +
            '<div class="inv-item-sub">Wave ' + (ent.wave || 1) + ' • ' + (ent.kills || 0) + ' Kills • Oath Lv.' + (ent.oathRank || 1) + '</div></div>' +
            '<span class="inv-badge done">' + (ent.score || 0) + ' pts</span>';
          listEl.appendChild(row);
        });
      }
    } catch (_) {
      listEl.textContent = "Unable to reach leaderboard server.";
    }
  }
  if (overlay) overlay.classList.remove("hidden");
  gameState.leaderboardOpen = true;
}

export function closeLeaderboardModal() {
  gameState.leaderboardOpen = false;
  if (typeof document !== "undefined") {
    const overlay = document.getElementById("leaderboard-overlay");
    if (overlay) overlay.classList.add("hidden");
  }
}

export function exitDungeon(outcome) {
  if (!gameState.inDungeon) return false;
  const leavingActive = refs.activeDungeon;
  const trialStats = (leavingActive && leavingActive.def && leavingActive.def.type === "endless_trial")
    ? {
        wave: leavingActive.trialWave || 1,
        kills: leavingActive.trialKills || 0,
        score: leavingActive.trialScore || ((leavingActive.trialWave || 1) * 250 + (leavingActive.trialKills || 0) * 35),
        oathRank: (gameState.oath && gameState.oath.rank) || 1,
        durationSec: Math.round(leavingActive.elapsedSec || 0)
      }
    : null;
  closeDungeonClearModal();
  closeDungeonGateModal();
  clearFloatingDamages();
  clearWebGlobs();
  clearDungeonProjectilesAndEffects();
  gameState.webSlowTimer = 0;
  gameState.swimActive = false;
  gameState.onIceFloor = false;
  gameState.onDungeonBoat = false;

  // Remove & dispose dungeon enemies, geometries/materials, torch light, and their HUD nodes
  disposeDungeonEnemies(refs.enemies);
  if (refs.dungeonTorchLight && refs.playerGroup && typeof refs.playerGroup.remove === "function") {
    refs.playerGroup.remove(refs.dungeonTorchLight);
    refs.dungeonTorchLight = null;
  }

  // Unload dungeon 3D map & colliders cleanly
  if (refs.activeDungeon && refs.activeDungeon.mapGroup && refs.scene) {
    refs.scene.remove(refs.activeDungeon.mapGroup);
    disposeObjectTree(refs.activeDungeon.mapGroup);
  }
  clearDungeonColliders();

  const saved = refs.savedOverworldState;
  refs.activeDungeon = null;
  gameState.inDungeon = false;

  if (saved) {
    refs.enemies = saved.enemies || [];
    for (let i = 0; i < refs.enemies.length; i++) {
      if (refs.enemies[i] && refs.enemies[i].group && refs.enemies[i].state !== "DEAD") {
        refs.enemies[i].group.visible = true;
      }
    }
    if (refs.scene && refs.scene.fog) {
      refs.scene.fog.color.setHex(saved.fogColor);
      refs.scene.fog.density = saved.fogDensity;
    }
    if (refs.hemiLight) refs.hemiLight.intensity = saved.ambientIntensity;
    if (refs.sunLight) refs.sunLight.intensity = saved.sunIntensity;
    if (refs.playerGroup && saved.returnPos) {
      const rx = saved.returnPos.x;
      const rz = saved.returnPos.z;
      const ry = getTerrainHeight(rx, rz);
      refs.playerGroup.position.set(rx, ry, rz);
      refs.playerGroup.rotation.set(0, saved.returnPos.yaw || 0, 0);
      if (refs.playerParts && refs.playerParts.velocity) refs.playerParts.velocity.set(0, 0, 0);
    }
  } else {
    refs.enemies = [];
  }

  refs.savedOverworldState = null;
  setOverworldActorsVisible(true);
  if (refs.veiledGate && refs.veiledGate.group) {
    refs.veiledGate.group.visible = true;
  }
  camState.smoothTarget = null;
  camState.lockedEnemyIndex = -1;
  updateDayNight(0, true);
  updateWorldStreaming(true);
  relocateOathAlliesNearPlayer();

  if (typeof document !== "undefined") {
    const hud = document.getElementById("dungeon-hud");
    if (hud) hud.classList.add("hidden");
  }

  if (outcome === "timeout") {
    showCombatToast("Seal Collapsed! Time Expired — Returned to Gate.", 2.8);
  } else if (outcome === "cleared") {
    showCombatToast("Returned to Aethelgard Victorious!", 2.0);
  } else if (outcome === "voluntary") {
    showCombatToast("Exited Dungeon to Overworld.", 1.5);
  }
  if (trialStats && (outcome === "voluntary" || outcome === "cleared" || outcome === "restart")) {
    submitAndOpenTrialLeaderboard(trialStats);
  }
  return true;
}

export function unlockCryptDoor(active) {
  if (!active || !active.cryptDoor || active.cryptDoor.unlocked) return false;
  if ((active.keysCollected || 0) < (active.cryptDoor.keysRequired || 2)) {
    showCombatToast("Locked! Need " + active.cryptDoor.keysRequired + " Crypt Keys (" + (active.keysCollected || 0) + "/" + active.cryptDoor.keysRequired + ").", 1.8);
    return false;
  }
  active.cryptDoor.unlocked = true;
  if (active.cryptDoor.collider) {
    removeColliderFromGrid(active.cryptDoor.collider);
  }
  if (active.cryptDoor.mesh) {
    active.cryptDoor.mesh.visible = false;
  }
  SoundFX.questComplete();
  if (refs.playerGroup) {
    spawnImpactSparks(new THREE.Vector3(active.cryptDoor.x || 0, 2.0, active.cryptDoor.z), 0xffd54f, 26);
  }
  showCombatToast("Sanctum Door Unlocked! Face Bone Warden Vaelkar!", 2.5);
  return true;
}

function openDungeonChest(ch, active) {
  if (!ch || ch.opened || !ch.unlocked) return false;
  ch.opened = true;
  if (ch.gem) ch.gem.visible = false;
  const rMult = active && active.rankSpec ? (1 + ["E", "D", "C", "B", "A", "S"].indexOf(active.rankSpec.rank) * 0.45) : 1;
  const isBoss = ch.tier === "boss";
  const isDeep = ch.tier === "deep";
  const gold = Math.round((isBoss ? 120 : (isDeep ? 65 : 35)) * rMult);
  const ore = isBoss ? 2 : 1;
  const crys = (isBoss || isDeep) ? 1 : 0;
  gameState.gold = (gameState.gold || 0) + gold;
  addCollectedMaterial("ore", ore);
  if (crys > 0) addCollectedMaterial("crystal", crys);
  if (isBoss) addCollectedMaterial("core", 1);
  gameState.arrows = Math.min(CONFIG.maxArrows, (gameState.arrows || 0) + (isBoss ? 8 : 4));
  gameState.health = Math.min(CONFIG.maxHealth, gameState.health + (isBoss ? 35 : 20));
  SoundFX.pickup(true);
  spawnImpactSparks(new THREE.Vector3(ch.x, 1.2, ch.z), isBoss ? 0xffe46b : 0x5ef7ea, 22);
  showCombatToast(
    (isBoss ? "Boss Reward Chest: " : (isDeep ? "Deep Reliquary Chest: " : "Dungeon Chest: ")) +
      "+" + gold + "g, +" + ore + " Ore" + (crys > 0 ? ", +" + crys + " Crystal" : "") + (isBoss ? ", +1 Core!" : "!"),
    2.4
  );
  return true;
}

export function handleDungeonInteract() {
  if (!nearDungeonAction) return false;
  if (nearDungeonAction.type === "gate") {
    openDungeonGateModal(nearDungeonAction.gate);
    return true;
  }
  if (nearDungeonAction.type === "save") {
    triggerEntranceSavePoint();
    return true;
  }
  if (nearDungeonAction.type === "chest") {
    openDungeonChest(nearDungeonAction.chest, refs.activeDungeon);
    return true;
  }
  if (nearDungeonAction.type === "exit") {
    const active = refs.activeDungeon;
    if (active && active.exitLocked && !active.cleared) {
      showCombatToast("Veiled Threshold Sealed! Defeat all enemies to unseal the exit!", 2.0);
      return true;
    }
    exitDungeon(active && active.cleared ? "cleared" : "voluntary");
    return true;
  }
  if (nearDungeonAction.type === "crypt_door") {
    unlockCryptDoor(refs.activeDungeon);
    return true;
  }
  if (interactExtendedDungeon(refs.activeDungeon, nearDungeonAction, getWorldCtx())) {
    return true;
  }
  return false;
}

export function updateDungeonSectionStreaming(active, dt, pPos) {
  if (!active) return;
  const chunks = active.sectionChunks || [];
  const visibleMap = {};
  const streamRadiusBase = 60;

  for (let i = 0; i < chunks.length; i++) {
    const ch = chunks[i];
    if (!ch || !ch.group) continue;
    let vis = true;
    if (pPos) {
      const dist = Math.hypot(pPos.x - ch.cx, pPos.z - ch.cz);
      vis = dist <= streamRadiusBase + (ch.halfSpan || 14);
    }
    if (ch.group.visible !== vis) ch.group.visible = vis;
    visibleMap[ch.idx] = vis;
  }

  const animTime = (active.elapsedSec || 0) + (dt || 0);
  const flames = active.torchFlames || [];
  for (let f = 0; f < flames.length; f++) {
    const tf = flames[f];
    if (!tf || !tf.flame || visibleMap[tf.sectionIdx] === false) continue;
    const pulse = 1 + Math.sin(animTime * 13.5 + tf.phase) * 0.22;
    if (tf.flame.scale && typeof tf.flame.scale.set === "function") {
      tf.flame.scale.set(0.85 + pulse * 0.1, 1.35 * pulse, 0.85 + pulse * 0.1);
    }
    if (tf.core && tf.core.scale && typeof tf.core.scale.set === "function") {
      tf.core.scale.set(pulse, pulse, pulse);
    }
  }

  const crystals = active.glowCrystals || [];
  for (let g = 0; g < crystals.length; g++) {
    const gc = crystals[g];
    if (!gc || !gc.group || visibleMap[gc.sectionIdx] === false) continue;
    const throb = 1 + Math.sin(animTime * 2.4 + gc.phase) * 0.07;
    if (gc.group.scale && typeof gc.group.scale.set === "function") {
      gc.group.scale.set(1, throb, 1);
    }
  }

  const pool = active.lightPool || [];
  const sources = active.lightSources || [];
  if (pool.length > 0 && sources.length > 0) {
    const px = pPos ? pPos.x : 0;
    const pz = pPos ? pPos.z : 0;
    const candidates = [];
    for (let s = 0; s < sources.length; s++) {
      const src = sources[s];
      if (!src) continue;
      if (visibleMap[src.sectionIdx] === false) continue;
      const dx = px - src.x;
      const dz = pz - src.z;
      const dSq = dx * dx + dz * dz;
      if (dSq <= 48 * 48) {
        candidates.push({ src: src, dSq: dSq, idx: s });
      }
    }
    candidates.sort(function (a, b) { return a.dSq - b.dSq; });
    for (let l = 0; l < pool.length; l++) {
      const pt = pool[l];
      if (!pt) continue;
      if (l < candidates.length) {
        const c = candidates[l].src;
        const flicker = c.kind === "torch"
          ? (1 + Math.sin(animTime * 11.5 + candidates[l].idx * 1.7) * 0.14)
          : (1 + Math.sin(animTime * 2.5 + candidates[l].idx) * 0.10);
        if (pt.color && typeof pt.color.setHex === "function") pt.color.setHex(c.color);
        pt.position.set(c.x, c.y, c.z);
        pt.distance = c.distance || 22;
        pt.intensity = c.baseIntensity * flicker;
      } else {
        pt.intensity = 0;
      }
    }
  }

  if (refs.dungeonTorchLight) {
    refs.dungeonTorchLight.intensity = 1.6 + Math.sin(animTime * 14.0) * 0.16;
  }
}

export function updateDungeons(dt) {
  const pPos = refs.playerGroup ? refs.playerGroup.position : null;
  nearDungeonAction = null;

  const promptEl = typeof document !== "undefined" ? document.getElementById("dungeon-prompt") : null;
  const hudEl = typeof document !== "undefined" ? document.getElementById("dungeon-hud") : null;

  if (!gameState.inDungeon) {
    if (hudEl) hudEl.classList.add("hidden");
    syncHiddenGatesFromDiscoveries();
    const flyBoost = (gameState.isOnBird && refs.birdState && refs.birdState.isFlying) ? (CONFIG.birdDrawBoost || 55) : 0;
    const gateDrawDist = (CONFIG.landmarkDrawRadius || 215) + flyBoost;
    const gateDrawSq = gateDrawDist * gateDrawDist;

    const gates = refs.dungeonGates || [];
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      const dx = pPos ? (pPos.x - g.pos.x) : 0;
      const dz = pPos ? (pPos.z - g.pos.z) : 0;
      const distSq = dx * dx + dz * dz;
      const inDraw = !pPos || distSq <= gateDrawSq;
      if (g.group && g.group.visible !== inDraw) g.group.visible = inDraw;
      if (g.saveGroup && g.saveGroup.visible !== inDraw) g.saveGroup.visible = inDraw;
      if (!inDraw) continue;

      if (g.portalRing) g.portalRing.rotation.z += dt * 1.4;
      if (g.keystone) g.keystone.rotation.y += dt * 1.2;
      if (g.saveCrystal) g.saveCrystal.rotation.y += dt * 1.8;

      if (pPos && gameState.screenMode === "playing" && !gameState.isDead) {
        if (distSq <= 42 * 42) markDungeonFound(g.def, true);
        const saveDist = Math.hypot(pPos.x - g.savePos.x, pPos.z - g.savePos.z);
        const gateDist = Math.sqrt(distSq);
        if (saveDist <= 3.0) {
          nearDungeonAction = { type: "save", gate: g };
        } else if (gateDist <= 4.0) {
          nearDungeonAction = { type: "gate", gate: g };
        }
      }
    }

    if (refs.veiledGate) {
      const vg = refs.veiledGate;
      vg.ttlSec -= dt;
      if (vg.ttlSec <= 0) {
        clearVeiledThresholdGate();
      } else {
        if (vg.portalRing) vg.portalRing.rotation.z += dt * 2.2;
        if (vg.keystone) vg.keystone.rotation.y += dt * 2.0;
        if (pPos && gameState.screenMode === "playing" && !gameState.isDead && !nearDungeonAction) {
          if (Math.hypot(pPos.x - vg.pos.x, pPos.z - vg.pos.z) <= 4.2) {
            nearDungeonAction = { type: "gate", gate: vg };
          }
        }
      }
    }

    const hGates = refs.hiddenGates || [];
    for (let i = 0; i < hGates.length; i++) {
      const hg = hGates[i];
      if (!hg || !hg.isManifested) {
        if (hg && hg.group) hg.group.visible = false;
        continue;
      }
      const dx = pPos ? (pPos.x - hg.pos.x) : 0;
      const dz = pPos ? (pPos.z - hg.pos.z) : 0;
      const distSq = dx * dx + dz * dz;
      const inDraw = !pPos || distSq <= gateDrawSq;
      if (hg.group && hg.group.visible !== inDraw) hg.group.visible = inDraw;
      if (!inDraw) continue;

      if (hg.portalRing) hg.portalRing.rotation.z += dt * 2.0;
      if (hg.keystone) hg.keystone.rotation.y += dt * 1.8;
      if (pPos && gameState.screenMode === "playing" && !gameState.isDead) {
        if (distSq <= 42 * 42) markDungeonFound(hg.def, true);
        if (!nearDungeonAction && Math.sqrt(distSq) <= 4.2) {
          nearDungeonAction = { type: "gate", gate: hg };
        }
      }
    }
  } else {
    const active = refs.activeDungeon;
    if (!active) return;

    updateDungeonSectionStreaming(active, dt, pPos);

    if (active.exitArch && active.exitArch.portalRing) active.exitArch.portalRing.rotation.z += dt * 1.6;
    if (active.bossExitArch && active.bossExitArch.portalRing) active.bossExitArch.portalRing.rotation.z += dt * 1.6;
    if (active.saveCrystal) active.saveCrystal.rotation.y += dt * 1.8;
    if (active.checkpointCrystal) active.checkpointCrystal.rotation.y += dt * 1.8;

    // Spin & auto-collect small dungeon floor pickups (herbs, coins, torch, weapon, core shard)
    if (active.floorPickups && pPos) {
      for (let p = 0; p < active.floorPickups.length; p++) {
        const pk = active.floorPickups[p];
        if (pk.collected) continue;
        if (pk.spinMesh) pk.spinMesh.rotation.y += dt * 2.2;
        if (Math.hypot(pPos.x - pk.x, pPos.z - pk.z) <= 2.2) {
          pk.collected = true;
          if (pk.mesh) pk.mesh.visible = false;
          SoundFX.pickup(true);
          spawnImpactSparks(new THREE.Vector3(pk.x, 0.9, pk.z), 0xffd54f, 14);
          if (pk.kind === "herb") {
            gameState.health = Math.min(CONFIG.maxHealth, gameState.health + 25);
            if (gameState.gameMode === "survival" && gameState.survival) gameState.survival.rations += 1;
            showCombatToast("Picked up " + pk.label + "!", 1.8);
          } else if (pk.kind === "coin") {
            gameState.gold = (gameState.gold || 0) + 30;
            showCombatToast("Picked up Ancient Coins (+30 Gold)!", 1.8);
          } else if (pk.kind === "torch") {
            active.hasDungeonTorch = true;
            if (typeof THREE.PointLight === "function" && refs.playerGroup && !refs.dungeonTorchLight) {
              const tLight = new THREE.PointLight(0xffb85c, 1.45, 24);
              tLight.position.set(0.4, 1.8, 0.3);
              refs.playerGroup.add(tLight);
              refs.dungeonTorchLight = tLight;
            }
            showCombatToast("Lit Explorer's Torch! Darkness pushed back", 2.0);
          } else if (pk.kind === "weapon") {
            active.weaponSharpBuff = Math.max(active.weaponSharpBuff || 1.0, 1.15);
            gameState.gold = (gameState.gold || 0) + 15;
            gameState.arrows = Math.min(CONFIG.maxArrows, (gameState.arrows || 0) + 10);
            showCombatToast("Claimed " + pk.label + " (+10 Arrows)!", 2.0);
          } else {
            addCollectedMaterial("ore", 1);
            gameState.mana = Math.min(CONFIG.maxMana, gameState.mana + 40);
            showCombatToast("Claimed " + pk.label + "!", 2.0);
          }
        }
      }
    }
    if (active.dungeonChests) {
      for (let c = 0; c < active.dungeonChests.length; c++) {
        const ch = active.dungeonChests[c];
        if (!ch.opened && ch.unlocked && ch.gem) ch.gem.rotation.y += dt * 2.0;
      }
    }

    let alive = 0;
    const foes = refs.enemies || [];
    for (let i = 0; i < foes.length; i++) {
      if (foes[i] && foes[i].state !== "DEAD") alive++;
    }

    const pausedForModal = gameState.dungeonGateOpen || gameState.dungeonClearOpen || gameState.inventoryOpen || gameState.settingsOpen || gameState.screenMode !== "playing";
    if (!pausedForModal && !active.cleared && !gameState.isDead) {
      active.elapsedSec += dt;

      // Update Stone Crypt keys, spike traps, and locked door sigil
      if (active.cryptKeys && pPos) {
        for (let k = 0; k < active.cryptKeys.length; k++) {
          const ck = active.cryptKeys[k];
          if (ck.collected || !ck.mesh) continue;
          ck.mesh.rotation.y += dt * 2.1;
          ck.mesh.position.y = 1.45 + Math.sin(active.elapsedSec * 3.0 + k) * 0.14;
          if (Math.hypot(pPos.x - ck.x, pPos.z - ck.z) <= 2.3) {
            ck.collected = true;
            ck.mesh.visible = false;
            active.keysCollected = (active.keysCollected || 0) + 1;
            SoundFX.pickup(true);
            spawnImpactSparks(new THREE.Vector3(ck.x, 1.5, ck.z), 0xffd54f, 18);
            const req = active.cryptDoor ? active.cryptDoor.keysRequired : active.cryptKeys.length;
            showCombatToast("Found Crypt Key! (" + active.keysCollected + " / " + req + ")", 1.8);
          }
        }
      }

      if (active.cryptTraps && pPos) {
        for (let t = 0; t < active.cryptTraps.length; t++) {
          const tr = active.cryptTraps[t];
          tr.timer += dt;
          if (tr.hitCooldown > 0) tr.hitCooldown = Math.max(0, tr.hitCooldown - dt);
          const cycle = tr.timer % 3.1;
          if (cycle < 1.6) {
            tr.plateMat.emissive.setHex(0x000000);
            tr.spikesGroup.position.y = -0.55;
          } else if (cycle < 2.35) {
            tr.plateMat.emissive.setHex(0xff8c1a);
            tr.spikesGroup.position.y = -0.45 + Math.sin(tr.timer * 35) * 0.04;
          } else {
            tr.plateMat.emissive.setHex(0xff2a20);
            tr.spikesGroup.position.y = 0.02;
            if (tr.hitCooldown <= 0 && Math.hypot(pPos.x - tr.x, pPos.z - tr.z) <= 1.55 && pPos.y < 1.15) {
              tr.hitCooldown = 0.95;
              if (dungeonHooks.onDamagePlayer) {
                dungeonHooks.onDamagePlayer(16, { x: tr.x, z: tr.z }, "trap");
              }
            }
          }
        }
      }

      if (active.cryptDoor && !active.cryptDoor.unlocked && active.cryptDoor.sigil) {
        active.cryptDoor.sigil.rotation.y += dt * 1.5;
      }

      // Update Spider Cave sticky webs & ceiling cocoon ambushes
      if (active.webPatches && pPos) {
        let touchingWeb = false;
        const playerSwingingHeavy = Boolean(
          gameState.attackType === "heavy" ||
          gameState.attackType === "spin" ||
          gameState.attackType === "sweep" ||
          gameState.attackType === "sunder" ||
          gameState.attackType === "seismic_slam"
        );
        for (let w = 0; w < active.webPatches.length; w++) {
          const wp = active.webPatches[w];
          if (wp.suppressedTimer > 0) {
            wp.suppressedTimer = Math.max(0, wp.suppressedTimer - dt);
            if (wp.mesh) wp.mesh.visible = wp.suppressedTimer <= 0;
            continue;
          }
          const distW = Math.hypot(pPos.x - wp.x, pPos.z - wp.z);
          if (playerSwingingHeavy && distW <= wp.radius + 1.8) {
            wp.suppressedTimer = 12.0;
            if (wp.mesh) wp.mesh.visible = false;
            spawnImpactSparks(new THREE.Vector3(wp.x, 0.35, wp.z), 0xe6f2e8, 12);
            showCombatToast("Web Cleared! (12s)", 1.3);
            continue;
          }
          if (distW <= wp.radius && pPos.y < 1.2) {
            touchingWeb = true;
          }
        }
        if (touchingWeb && !gameState.isRolling && gameState.windDashTimer <= 0) {
          if ((gameState.webSlowTimer || 0) <= 0) {
            showCombatToast("Sticky Web! Movement Slowed — Dodge Roll [C] to break free", 1.5);
          }
          gameState.webSlowTimer = Math.max(gameState.webSlowTimer || 0, 0.28);
        }
      }

      if (active.ambushNodes && pPos) {
        for (let a = 0; a < active.ambushNodes.length; a++) {
          const an = active.ambushNodes[a];
          if (an.triggered) continue;
          if (Math.hypot(pPos.x - an.x, pPos.z - an.z) <= 7.2) {
            an.triggered = true;
            if (an.mesh) an.mesh.visible = false;
            spawnImpactSparks(new THREE.Vector3(an.x, 3.2, an.z), 0xffb336, 20);
            if (an.enemy && an.enemy.state !== "DEAD") {
              an.enemy.ambushDormant = false;
              an.enemy.group.visible = true;
              an.enemy.group.position.set(an.x, 4.2, an.z);
              an.enemy.state = "CHASE";
              an.enemy.alertTimer = 1.6;
              SoundFX.bossSlam();
              showCombatToast("AMBUSH! " + an.enemy.name + " dropped from above!", 2.0);
            }
          }
        }
      }

      let skipStandardClear = false;
      if (active.def && isExtendedDungeonType(active.def.type)) {
        const extRes = updateExtendedDungeon(active, dt, alive, pPos, getWorldCtx());
        if (extRes && extRes.skipStandardClear) skipStandardClear = true;
      }

      if (active.timed) {
        active.remainingSec = Math.max(0, active.remainingSec - dt);
        if (active.remainingSec <= 0) {
          exitDungeon("timeout");
          return;
        }
      }
      if (!skipStandardClear && alive === 0) {
        active.cleared = true;
        active.exitLocked = false;
        if (active.dungeonChests) {
          for (let c = 0; c < active.dungeonChests.length; c++) {
            if (active.dungeonChests[c].id === "boss_reward_chest") {
              active.dungeonChests[c].unlocked = true;
              if (active.dungeonChests[c].mesh) active.dungeonChests[c].mesh.visible = true;
            }
          }
        }
        if (active.bossExitArch && active.bossExitArch.group) active.bossExitArch.group.visible = true;
        SoundFX.questComplete();
        showDungeonClearOverlay(active);
      }
    } else if (pausedForModal) {
      gameState.swimActive = false;
      gameState.onIceFloor = false;
      gameState.onDungeonBoat = false;
    }

    if (hudEl && gameState.screenMode === "playing") {
      hudEl.classList.remove("hidden");
      const rankEl = document.getElementById("dungeon-rank-badge");
      const nameEl = document.getElementById("dungeon-name-hud");
      const foesEl = document.getElementById("dungeon-enemies-left");
      const extraEl = document.getElementById("dungeon-extra-hud");
      const timerEl = document.getElementById("dungeon-timer-hud");
      if (rankEl) {
        rankEl.textContent = "RANK " + active.rankSpec.rank;
        rankEl.style.background = active.rankSpec.badgeBg;
      }
      if (nameEl) nameEl.textContent = active.def.name;
      if (foesEl) foesEl.textContent = "Foes: " + alive + " / " + active.totalEnemies;
      if (extraEl) {
        const extHud = isExtendedDungeonType(active.def.type) ? getExtendedHudStatus(active, pPos) : null;
        if (active.cryptDoor) {
          extraEl.classList.remove("hidden");
          extraEl.textContent = active.cryptDoor.unlocked
            ? "Door: UNLOCKED"
            : ("Keys: " + (active.keysCollected || 0) + " / " + active.cryptDoor.keysRequired);
        } else if (active.def && active.def.type === "spider_cave") {
          const cocoonsLeft = (active.ambushNodes || []).filter(function (n) { return !n.triggered; }).length;
          extraEl.classList.remove("hidden");
          extraEl.textContent = cocoonsLeft > 0 ? ("Cocoons: " + cocoonsLeft + " • Avoid Webs") : "Nest Awakened";
        } else if (extHud) {
          extraEl.classList.remove("hidden");
          extraEl.textContent = extHud;
        } else if (active.isVeiled) {
          extraEl.classList.remove("hidden");
          extraEl.textContent = active.cleared ? "Threshold Unsealed" : "Exit Sealed";
        } else {
          extraEl.classList.add("hidden");
        }
      }
      if (timerEl) {
        timerEl.textContent = active.timed ? formatDungeonTime(active.remainingSec) : "Untimed";
        timerEl.classList.toggle("urgent", active.timed && active.remainingSec <= 30);
      }
    }

    if (pPos && gameState.screenMode === "playing" && !gameState.isDead) {
      const saveDist = Math.hypot(pPos.x - active.savePos.x, pPos.z - active.savePos.z);
      const cpDist = active.checkpointPos ? Math.hypot(pPos.x - active.checkpointPos.x, pPos.z - active.checkpointPos.z) : Infinity;
      const exitDist = Math.hypot(pPos.x - active.exitPos.x, pPos.z - active.exitPos.z);
      const bossExitDist = active.bossExitPos ? Math.hypot(pPos.x - active.bossExitPos.x, pPos.z - active.bossExitPos.z) : Infinity;
      const doorDist = active.cryptDoor && !active.cryptDoor.unlocked
        ? Math.hypot(pPos.x - (active.cryptDoor.x || 0), pPos.z - active.cryptDoor.z)
        : Infinity;
      let nearChest = null;
      if (active.dungeonChests) {
        for (let c = 0; c < active.dungeonChests.length; c++) {
          const ch = active.dungeonChests[c];
          if (ch.unlocked && !ch.opened && Math.hypot(pPos.x - ch.x, pPos.z - ch.z) <= 2.9) {
            nearChest = ch;
            break;
          }
        }
      }
      const extAction = isExtendedDungeonType(active.def.type) ? getExtendedNearAction(active, pPos) : null;
      if (extAction) {
        nearDungeonAction = extAction;
      } else if (saveDist <= 2.5 || cpDist <= 2.5) {
        nearDungeonAction = { type: "save", isCheckpoint: cpDist <= 2.5 };
      } else if (nearChest) {
        nearDungeonAction = { type: "chest", chest: nearChest };
      } else if (doorDist <= 3.4) {
        nearDungeonAction = { type: "crypt_door" };
      } else if (exitDist <= 3.5 || (bossExitDist <= 3.5 && (!active.def || active.def.type !== "boss_tower"))) {
        nearDungeonAction = { type: "exit" };
      }
    }
  }

  if (promptEl) {
    if (nearDungeonAction && !gameState.dungeonGateOpen && !gameState.dungeonClearOpen && !gameState.leaderboardOpen && gameState.screenMode === "playing" && !gameState.isDead) {
      if (nearDungeonAction.type === "gate") {
        promptEl.textContent = "Press [T] to Inspect " + nearDungeonAction.gate.def.name + " (Rank " + nearDungeonAction.gate.def.rank + ")";
      } else if (nearDungeonAction.type === "save") {
        promptEl.textContent = nearDungeonAction.isCheckpoint ? "Press [T] to Rest & Save at Checkpoint" : "Press [T] to Save at Entrance";
      } else if (nearDungeonAction.type === "chest") {
        promptEl.textContent = nearDungeonAction.chest.tier === "boss"
          ? "Press [T] to Open Boss Reward Chest"
          : "Press [T] to Open Dungeon Chest";
      } else if (nearDungeonAction.type === "crypt_door") {
        const active = refs.activeDungeon;
        const req = active && active.cryptDoor ? active.cryptDoor.keysRequired : 2;
        const cur = active ? (active.keysCollected || 0) : 0;
        promptEl.textContent = cur >= req
          ? "Press [T] to Unlock Sanctum Door"
          : ("Locked Sanctum Door — Need " + req + " Crypt Keys (" + cur + "/" + req + ")");
      } else if (nearDungeonAction.type === "flood_valve") {
        promptEl.textContent = "Press [T] to Turn Floodgate Valve";
      } else if (nearDungeonAction.type === "shadow_brazier") {
        promptEl.textContent = "Press [T] to Ignite Solar Brazier";
      } else if (nearDungeonAction.type === "mirror_portal") {
        promptEl.textContent = "Press [T] to Step Through Mirror Portal";
      } else if (nearDungeonAction.type === "tower_ascend") {
        const nxt = ((refs.activeDungeon && refs.activeDungeon.towerFloor) || 1) + 1;
        promptEl.textContent = "Press [T] to Ascend to Floor " + nxt;
      } else {
        const active = refs.activeDungeon;
        promptEl.textContent = (active && active.exitLocked && !active.cleared)
          ? "Veiled Threshold Sealed — Defeat all foes to exit"
          : (active && active.def && active.def.type === "endless_trial" ? "Press [T] to Finish & Submit Score" : "Press [T] to Exit Dungeon Portal");
      }
      promptEl.classList.remove("hidden");
    } else {
      promptEl.classList.add("hidden");
    }
  }
}

export function setupDungeonUI() {
  refs.onExitDungeon = exitDungeon;
  if (typeof document === "undefined") return;
  const enterBtn = document.getElementById("dg-enter-btn");
  const saveBtn = document.getElementById("dg-save-btn");
  const cancelBtn = document.getElementById("dg-cancel-btn");
  const stayBtn = document.getElementById("dc-stay-btn");
  const veiledBtn = document.getElementById("dc-veiled-btn");
  const exitBtn = document.getElementById("dc-exit-btn");
  const lbCloseBtn = document.getElementById("lb-close-btn");

  if (enterBtn) enterBtn.addEventListener("click", function () { SoundFX.uiClick(); enterDungeon(); });
  if (saveBtn) saveBtn.addEventListener("click", function () { SoundFX.uiClick(); triggerEntranceSavePoint(); });
  if (cancelBtn) cancelBtn.addEventListener("click", function () { SoundFX.uiClick(); closeDungeonGateModal(); });
  if (stayBtn) stayBtn.addEventListener("click", function () { SoundFX.uiClick(); closeDungeonClearModal(); });
  if (veiledBtn) {
    veiledBtn.addEventListener("click", function () {
      SoundFX.uiClick();
      const targetVeiled = refs.veiledGate;
      if (!targetVeiled) return;
      exitDungeon("cleared");
      enterDungeon(targetVeiled);
    });
  }
  if (exitBtn) exitBtn.addEventListener("click", function () { SoundFX.uiClick(); exitDungeon("cleared"); });
  if (lbCloseBtn) lbCloseBtn.addEventListener("click", function () { SoundFX.uiClick(); closeLeaderboardModal(); });
}
