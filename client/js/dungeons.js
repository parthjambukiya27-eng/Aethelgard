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
  addBoxCollider,
  addCylinderCollider,
  removeColliderFromGrid,
  clearDungeonColliders,
  unloadAllWorldChunks,
  updateWorldStreaming,
  updateDayNight
} from "./world.js";
import { createGuardianEnemy, createArcherEnemy, createSkeletonEnemy, resetSingleEnemy } from "./enemies.js";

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
    gatePos: { x: 26, z: 18 },
    timed: true,
    timeLimitSec: 180,
    description:
      "An ancient Rank E subterranean trial chamber sealed behind a glowing gate. Defeat every guardian inside before the arcane timer expires."
  },
  {
    id: "stone_crypt_d",
    type: "stone_crypt",
    name: "Ashen Stone Crypt",
    rank: "D",
    gatePos: { x: -24, z: -34 },
    timed: false,
    timeLimitSec: 0,
    description:
      "A randomized Rank D catacomb crawling with Skeleton Warriors & Marksmen. Dodge floor spike traps, collect 2 Crypt Keys, and unseal Bone Warden Vaelkar's sanctum."
  }
];

const dungeonHooks = {
  onSaveAtEntrance: null,
  onDamagePlayer: null
};

export function registerDungeonHooks(next) {
  if (!next) return;
  if (typeof next.onSaveAtEntrance === "function") dungeonHooks.onSaveAtEntrance = next.onSaveAtEntrance;
  if (typeof next.onDamagePlayer === "function") dungeonHooks.onDamagePlayer = next.onDamagePlayer;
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
    pillarPattern: pillarPattern,
    doorZ: doorZ,
    keyPositions: keyPositions,
    trapPositions: trapZones,
    sarcophagusMirror: rng() > 0.5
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
  const ch = (gameState.storyProgress && gameState.storyProgress.chapter) || gameState.storyPart || 1;
  let upgradeBonus = 0;
  if (gameState.weaponLevels) {
    Object.keys(gameState.weaponLevels).forEach(function (k) {
      upgradeBonus += Math.max(0, (gameState.weaponLevels[k] || 1) - 1);
    });
  }
  const derived = 1 + Math.floor((ch - 1) * 1.25) + Math.floor(upgradeBonus / 2);
  return Math.max(survLv, derived);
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
}

function disposeObjectTree(rootObj) {
  if (!rootObj) return;
  rootObj.traverse(function (node) {
    if (node.geometry && typeof node.geometry.dispose === "function") {
      node.geometry.dispose();
    }
    if (node.material) {
      if (Array.isArray(node.material)) {
        node.material.forEach(function (m) { if (m && typeof m.dispose === "function") m.dispose(); });
      } else if (typeof node.material.dispose === "function") {
        node.material.dispose();
      }
    }
  });
}

function buildStoneCryptMap(def, rankSpec, layout) {
  const mapGroup = new THREE.Group();
  const w = rankSpec.size.width;
  const len = rankSpec.size.length;
  const halfW = w / 2;
  const halfL = len / 2;
  const wallH = 7.8;

  const floorMat = new THREE.MeshLambertMaterial({ color: 0x262b2d });
  const aisleMat = new THREE.MeshLambertMaterial({ color: 0x343b3e });
  const wallMat = new THREE.MeshLambertMaterial({ color: 0x1d2224 });
  const mossMat = new THREE.MeshLambertMaterial({ color: 0x2f4538 });
  const boneMat = new THREE.MeshLambertMaterial({ color: 0xd8d0bc });
  const ceilingMat = new THREE.MeshLambertMaterial({ color: 0x111517 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, len), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  mapGroup.add(floor);

  const aisle = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.08, len - 6), aisleMat);
  aisle.position.set(0, 0.04, 0);
  mapGroup.add(aisle);

  const roof = new THREE.Mesh(new THREE.PlaneGeometry(w + 2, len + 2), ceilingMat);
  roof.rotation.x = Math.PI / 2;
  roof.position.y = wallH;
  mapGroup.add(roof);

  const walls = [
    { x: 0, z: -halfL - 0.6, bw: w + 2.4, bd: 1.2 },
    { x: 0, z: halfL + 0.6, bw: w + 2.4, bd: 1.2 },
    { x: -halfW - 0.6, z: 0, bw: 1.2, bd: len + 2.4 },
    { x: halfW + 0.6, z: 0, bw: 1.2, bd: len + 2.4 }
  ];
  walls.forEach(function (wl) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(wl.bw, wallH, wl.bd), wallMat);
    mesh.position.set(wl.x, wallH / 2, wl.z);
    mapGroup.add(mesh);
    addBoxCollider(wl.x, wl.z, wl.bw, wl.bd, 0, wallH, { isDungeonCollider: true });
  });

  // Partition walls dividing Sanctum Room (North of doorZ) with a 6.4m doorway
  const doorZ = layout.doorZ;
  const sideWallW = Math.max(4, (w - 6.4) / 2);
  [-halfW + sideWallW / 2, halfW - sideWallW / 2].forEach(function (wx) {
    const part = new THREE.Mesh(new THREE.BoxGeometry(sideWallW, wallH, 1.4), wallMat);
    part.position.set(wx, wallH / 2, doorZ);
    mapGroup.add(part);
    addBoxCollider(wx, doorZ, sideWallW, 1.4, 0, wallH, { isDungeonCollider: true });
  });

  // Locked Iron Sanctum Door inside central opening
  const doorGroup = new THREE.Group();
  doorGroup.position.set(0, 0, doorZ);
  const ironMat = new THREE.MeshLambertMaterial({ color: 0x4b535e });
  const barOffsets = [-2.4, -1.6, -0.8, 0, 0.8, 1.6, 2.4];
  barOffsets.forEach(function (bx) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, wallH - 0.4, 8), ironMat);
    bar.position.set(bx, (wallH - 0.4) / 2, 0);
    doorGroup.add(bar);
  });
  const lockSigil = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45, 0),
    new THREE.MeshBasicMaterial({ color: 0xffc857 })
  );
  lockSigil.position.set(0, 2.2, 0.25);
  doorGroup.add(lockSigil);
  mapGroup.add(doorGroup);
  const doorCollider = addBoxCollider(0, doorZ, 6.4, 1.2, 0, wallH, { isDungeonCollider: true });

  // Randomized crypt pillars + skeletal catacomb sconces
  const colShift = layout.pillarPattern === 1 ? 1.8 : (layout.pillarPattern === 2 ? -1.4 : 0);
  const torchMat = new THREE.MeshBasicMaterial({ color: 0x5ef7b4 });
  [-1, 0, 1].forEach(function (idx) {
    const pz = Math.round(idx * (len * 0.2) + colShift);
    if (Math.abs(pz - doorZ) < 3.8) return;
    [-halfW * 0.42, halfW * 0.42].forEach(function (px) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(1.3, wallH, 1.3), mossMat);
      pil.position.set(px, wallH / 2, pz);
      mapGroup.add(pil);
      const braz = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), torchMat);
      braz.position.set(px, 2.6, pz + 0.72);
      mapGroup.add(braz);
      addBoxCollider(px, pz, 1.3, 1.3, 0, wallH, { isDungeonCollider: true });
    });
  });

  // Carved Stone Sarcophagi in side alcoves
  const sarPositions = layout.sarcophagusMirror
    ? [[-halfW + 2.8, 6], [halfW - 2.8, -2], [-halfW + 2.8, -halfL + 6]]
    : [[halfW - 2.8, 6], [-halfW + 2.8, -2], [halfW - 2.8, -halfL + 6]];
  sarPositions.forEach(function (sp) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.0, 3.6), wallMat);
    base.position.set(sp[0], 0.5, sp[1]);
    mapGroup.add(base);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 3.3), boneMat);
    lid.position.set(sp[0], 1.1, sp[1]);
    mapGroup.add(lid);
    addBoxCollider(sp[0], sp[1], 2.2, 3.6, 0, 1.3, { isDungeonCollider: true });
  });

  // Collectible Golden Skeleton Keys on Pedestals
  const cryptKeys = [];
  const keyMat = new THREE.MeshBasicMaterial({ color: 0xffd54f });
  layout.keyPositions.forEach(function (kp, idx) {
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

  // Floor Spike Traps (warning plate + rising spike cones)
  const cryptTraps = [];
  const spikeMat = new THREE.MeshLambertMaterial({ color: 0xaab4c2 });
  layout.trapPositions.forEach(function (tp, idx) {
    const plateMat = new THREE.MeshStandardMaterial({ color: 0x3b3234, emissive: 0x000000 });
    const plate = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 2.8), plateMat);
    plate.position.set(tp.x, 0.06, tp.z);
    mapGroup.add(plate);

    const spikesGroup = new THREE.Group();
    spikesGroup.position.set(tp.x, -0.55, tp.z);
    [-0.7, 0.7].forEach(function (sx) {
      [-0.7, 0.7].forEach(function (sz) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.05, 6), spikeMat);
        cone.position.set(sx, 0.52, sz);
        spikesGroup.add(cone);
      });
    });
    mapGroup.add(spikesGroup);
    cryptTraps.push({
      x: tp.x,
      z: tp.z,
      plateMat: plateMat,
      spikesGroup: spikesGroup,
      timer: idx * 0.85,
      hitCooldown: 0
    });
  });

  // Atmospheric lighting
  const hemi = new THREE.HemisphereLight(0x6bd4b5, 0x16141e, 0.72);
  mapGroup.add(hemi);
  if (typeof THREE.PointLight === "function") {
    const ptStart = new THREE.PointLight(0x5ef7ea, 1.2, 26);
    ptStart.position.set(0, 4.2, halfL - 5);
    mapGroup.add(ptStart);
    const ptSanctum = new THREE.PointLight(0xff7744, 1.4, 32);
    ptSanctum.position.set(0, 4.8, -halfL * 0.72);
    mapGroup.add(ptSanctum);
  }

  const saveObs = buildSaveObeliskMesh(-4.2, 0, halfL - 5.2, 0x5ef7ea);
  mapGroup.add(saveObs.group);
  addCylinderCollider(-4.2, halfL - 5.2, 0.62, 0, 2.6, { isDungeonCollider: true });

  const exitArch = buildPortalArchway(0x66e6ff);
  exitArch.group.position.set(0, 0, halfL - 1.6);
  mapGroup.add(exitArch.group);

  refs.scene.add(mapGroup);
  return {
    mapGroup: mapGroup,
    exitArch: exitArch,
    exitPos: { x: 0, z: halfL - 1.6 },
    saveCrystal: saveObs.crystal,
    savePos: { x: -4.2, z: halfL - 5.2 },
    spawnPos: { x: 0, z: halfL - 6.8 },
    cryptKeys: cryptKeys,
    cryptTraps: cryptTraps,
    cryptDoor: {
      z: doorZ,
      mesh: doorGroup,
      sigil: lockSigil,
      collider: doorCollider,
      unlocked: false,
      keysRequired: cryptKeys.length
    }
  };
}

function buildDungeonArenaMap(def, rankSpec, layout) {
  if (def && def.type === "stone_crypt") {
    return buildStoneCryptMap(def, rankSpec, layout);
  }
  const mapGroup = new THREE.Group();
  const w = rankSpec.size.width;
  const len = rankSpec.size.length;
  const halfW = w / 2;
  const halfL = len / 2;
  const wallH = 7.5;

  const floorMat = new THREE.MeshLambertMaterial({ color: 0x262932 });
  const tileAccentMat = new THREE.MeshLambertMaterial({ color: 0x323746 });
  const wallMat = new THREE.MeshLambertMaterial({ color: 0x1b1e26 });
  const ceilingMat = new THREE.MeshLambertMaterial({ color: 0x12141b });

  // Dungeon Floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, len), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  mapGroup.add(floor);

  // Center Carpet / Rune Aisle
  const aisle = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, len - 6), tileAccentMat);
  aisle.position.set(0, 0.04, 0);
  aisle.receiveShadow = true;
  mapGroup.add(aisle);

  // Ceiling Roof
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(w + 2, len + 2), ceilingMat);
  roof.rotation.x = Math.PI / 2;
  roof.position.y = wallH;
  mapGroup.add(roof);

  // Perimeter Stone Walls + Box Colliders
  const walls = [
    { x: 0, z: -halfL - 0.6, bw: w + 2.4, bd: 1.2 }, // North back wall
    { x: 0, z: halfL + 0.6, bw: w + 2.4, bd: 1.2 },  // South entrance wall
    { x: -halfW - 0.6, z: 0, bw: 1.2, bd: len + 2.4 }, // West wall
    { x: halfW + 0.6, z: 0, bw: 1.2, bd: len + 2.4 }   // East wall
  ];
  walls.forEach(function (wl) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(wl.bw, wallH, wl.bd), wallMat);
    mesh.position.set(wl.x, wallH / 2, wl.z);
    mesh.receiveShadow = true;
    mapGroup.add(mesh);
    addBoxCollider(wl.x, wl.z, wl.bw, wl.bd, 0, wallH, { isDungeonCollider: true });
  });

  // Interior Carved Pillars + Glowing Torch Braziers
  const pillarCount = rankSpec.size.pillars || 4;
  const rows = Math.max(2, Math.floor(pillarCount / 2));
  const brazierMat = new THREE.MeshBasicMaterial({ color: rankSpec.colorHex });
  for (let r = 0; r < rows; r++) {
    const pz = -halfL * 0.65 + (r / Math.max(1, rows - 1)) * (len * 0.56);
    [-halfW * 0.48, halfW * 0.48].forEach(function (px) {
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, wallH, 10), wallMat);
      pil.position.set(px, wallH / 2, pz);
      pil.castShadow = true;
      mapGroup.add(pil);

      const runeBand = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.35, 10), brazierMat);
      runeBand.position.set(px, 2.2, pz);
      mapGroup.add(runeBand);

      addCylinderCollider(px, pz, 0.88, 0, wallH, { isDungeonCollider: true });
    });
  }

  // Soft dungeon interior lighting
  const hemi = new THREE.HemisphereLight(0x7aa4b8, 0x1c1824, 0.75);
  mapGroup.add(hemi);
  if (typeof THREE.PointLight === "function") {
    const ptEntrance = new THREE.PointLight(0x6af5e4, 1.2, 26);
    ptEntrance.position.set(0, 4.2, halfL - 5);
    mapGroup.add(ptEntrance);
    const ptBoss = new THREE.PointLight(rankSpec.colorHex, 1.35, 34);
    ptBoss.position.set(0, 4.5, -halfL * 0.55);
    mapGroup.add(ptBoss);
  }

  // Interior Entrance Save Obelisk (Left side of entrance hall)
  const saveObs = buildSaveObeliskMesh(-4.2, 0, halfL - 5.2, 0x5ef7ea);
  mapGroup.add(saveObs.group);
  addCylinderCollider(-4.2, halfL - 5.2, 0.62, 0, 2.6, { isDungeonCollider: true });

  // Interior Return Portal at South Threshold
  const exitArch = buildPortalArchway(0x66e6ff);
  exitArch.group.position.set(0, 0, halfL - 1.6);
  mapGroup.add(exitArch.group);

  refs.scene.add(mapGroup);
  return {
    mapGroup: mapGroup,
    exitArch: exitArch,
    exitPos: { x: 0, z: halfL - 1.6 },
    saveCrystal: saveObs.crystal,
    savePos: { x: -4.2, z: halfL - 5.2 },
    spawnPos: { x: 0, z: halfL - 6.8 }
  };
}

function spawnCryptEnemies(def, rankSpec, layout) {
  const spawned = [];
  const halfL = rankSpec.size.length / 2;
  const doorZ = layout.doorZ;

  // Skeleton guards near Key wings + corridor
  layout.keyPositions.forEach(function (kp, idx) {
    const gx = kp.x > 0 ? kp.x - 2.6 : kp.x + 2.6;
    const sk = createSkeletonEnemy(
      [[gx, kp.z], [gx, kp.z + 3.5]],
      idx === 0 ? "Ossuary Skeleton" : "Crypt Boneguard",
      idx % 2 === 1 ? "skeleton_archer" : "skeleton_warrior"
    );
    spawned.push(sk);
  });

  // Hallway skeleton patrol south of locked door
  spawned.push(createSkeletonEnemy([[-4, doorZ + 7], [4, doorZ + 7]], "Catacomb Sentinel", "skeleton_warrior"));
  spawned.push(createSkeletonEnemy([[0, doorZ + 11], [3.5, doorZ + 14]], "Tomb Marksman", "skeleton_archer"));

  // Inner Boss Sanctum (north of locked door): Bone Warden Vaelkar + Skeleton Guard
  const bossZ = -halfL + 7.5;
  spawned.push(createSkeletonEnemy([[0, bossZ], [-4, bossZ + 4], [4, bossZ + 4]], "Bone Warden Vaelkar", "crypt_boss"));
  spawned.push(createSkeletonEnemy([[-6, bossZ + 5], [6, bossZ + 5]], "Sanctum Skeleton", "skeleton_warrior"));

  for (let i = 0; i < spawned.length; i++) {
    const en = spawned[i];
    en.isDungeonEnemy = true;
    en.maxHealth = Math.max(45, Math.round(en.maxHealth * rankSpec.enemyHpMult));
    en.health = en.maxHealth;
    en.attackDamage = Math.max(8, Math.round(en.attackDamage * rankSpec.enemyDmgMult));
    en.noticeRange = 22;
    en.loseRange = 46;
    resetSingleEnemy(en);
    const sp = en.patrolPoints[0];
    en.group.position.set(sp[0], 0, sp[1]);
  }
  return spawned;
}

function spawnDungeonEnemies(def, rankSpec, layout) {
  if (def && def.type === "stone_crypt") {
    return spawnCryptEnemies(def, rankSpec, layout);
  }
  const spawned = [];
  const halfW = rankSpec.size.width / 2 - 4.5;
  const halfL = rankSpec.size.length / 2;
  const count = rankSpec.enemyCount || 3;

  for (let i = 0; i < count; i++) {
    const laneX = ((i % 3) - 1) * Math.min(7.5, halfW * 0.72);
    const depthFrac = 0.08 + (i / Math.max(1, count - 1)) * 0.58;
    const pz = -halfL * depthFrac;
    const isLast = i === count - 1;

    let en = null;
    if (rankSpec.hasBoss && isLast) {
      en = createGuardianEnemy([[laneX, pz], [laneX - 4, pz + 4], [laneX + 4, pz + 4]], "Vault Warden (" + def.rank + ")", "brute");
    } else if (i % 4 === 2) {
      en = createArcherEnemy([[laneX, pz], [laneX + 3, pz]], "Vault Marksman (" + def.rank + ")");
    } else if (rankSpec.rank !== "E" && i % 3 === 1) {
      en = createGuardianEnemy([[laneX, pz], [laneX - 3, pz + 3]], "Vault Stalker (" + def.rank + ")", "stalker");
    } else {
      en = createGuardianEnemy([[laneX, pz], [laneX + 3.5, pz + 3]], "Vault Construct (" + def.rank + ")", "guardian");
    }

    en.isDungeonEnemy = true;
    en.maxHealth = Math.max(40, Math.round(en.maxHealth * rankSpec.enemyHpMult));
    en.health = en.maxHealth;
    en.attackDamage = Math.max(8, Math.round(en.attackDamage * rankSpec.enemyDmgMult));
    en.noticeRange = 26;
    en.loseRange = 45;
    resetSingleEnemy(en);
    en.group.position.set(laneX, 0, pz);
    spawned.push(en);
  }
  return spawned;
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
  gameState.mountBlend = 0;
  gameState.camelBlend = 0;
  gameState.elephantBlend = 0;
  gameState.chariotBlend = 0;
  gameState.birdBlend = 0;
  clearFloatingDamages();

  const def = targetGate.def;
  const rankSpec = targetGate.rankSpec || getDungeonRankSpec(def.rank);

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
  const layout = def.type === "stone_crypt" ? generateCryptLayout(rankSpec, Date.now() ^ Math.floor(Math.random() * 1e9)) : null;
  const arena = buildDungeonArenaMap(def, rankSpec, layout);
  const dungeonEnemies = spawnDungeonEnemies(def, rankSpec, layout);
  refs.enemies = dungeonEnemies;

  refs.activeDungeon = {
    def: def,
    rankSpec: rankSpec,
    layout: layout,
    mapGroup: arena.mapGroup,
    exitArch: arena.exitArch,
    exitPos: arena.exitPos,
    saveCrystal: arena.saveCrystal,
    savePos: arena.savePos,
    cryptKeys: arena.cryptKeys || [],
    keysCollected: 0,
    cryptTraps: arena.cryptTraps || [],
    cryptDoor: arena.cryptDoor || null,
    returnPos: refs.savedOverworldState.returnPos,
    timed: Boolean(def.timed),
    timeLimitSec: def.timeLimitSec || 0,
    remainingSec: def.timed ? (def.timeLimitSec || 180) : 0,
    elapsedSec: 0,
    totalEnemies: dungeonEnemies.length,
    cleared: false
  };

  if (refs.scene && refs.scene.fog) {
    refs.scene.fog.color.setHex(0x0c1118);
    refs.scene.fog.density = 0.015;
  }
  if (refs.hemiLight) refs.hemiLight.intensity = 0.55;
  if (refs.sunLight) refs.sunLight.intensity = 0.25;

  if (refs.playerGroup) {
    refs.playerGroup.position.set(arena.spawnPos.x, 0, arena.spawnPos.z);
    refs.playerGroup.rotation.set(0, Math.PI, 0);
    if (refs.playerParts && refs.playerParts.velocity) refs.playerParts.velocity.set(0, 0, 0);
  }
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

  gameState.gold = (gameState.gold || 0) + rewards.gold;
  if (rewards.wood > 0) addCollectedMaterial("wood", rewards.wood);
  if (rewards.ore > 0) addCollectedMaterial("ore", rewards.ore);
  if (rewards.crystal > 0) addCollectedMaterial("crystal", rewards.crystal);
  if (rewards.core > 0) addCollectedMaterial("core", rewards.core);

  if (typeof document !== "undefined") {
    const badge = document.getElementById("dc-rank-badge");
    const title = document.getElementById("dc-title");
    const summary = document.getElementById("dc-time-summary");
    const list = document.getElementById("dc-rewards-list");

    if (badge) {
      badge.textContent = "RANK " + rankSpec.rank;
      badge.style.background = rankSpec.badgeBg;
    }
    if (title) title.textContent = active.def.name + " Cleared!";
    if (summary) {
      summary.textContent = "All " + active.totalEnemies + " dungeon foes defeated in " +
        formatDungeonTime(active.elapsedSec) +
        (active.timed ? (" (Remaining: " + formatDungeonTime(active.remainingSec) + ").") : ".");
    }
    if (list) {
      list.textContent = "";
      const items = [
        "+" + rewards.gold + " Gold",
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

export function exitDungeon(outcome) {
  if (!gameState.inDungeon) return false;
  closeDungeonClearModal();
  closeDungeonGateModal();
  clearFloatingDamages();

  // Remove & dispose dungeon enemies and their HUD nodes
  const dEnemies = refs.enemies || [];
  for (let i = 0; i < dEnemies.length; i++) {
    const en = dEnemies[i];
    if (en && en.group && refs.scene) refs.scene.remove(en.group);
    if (en && en.hud && en.hud.wrapper && en.hud.wrapper.parentNode) {
      en.hud.wrapper.parentNode.removeChild(en.hud.wrapper);
    }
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
  camState.smoothTarget = null;
  camState.lockedEnemyIndex = -1;
  updateDayNight(0, true);
  updateWorldStreaming(true);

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
    spawnImpactSparks(new THREE.Vector3(0, 2.0, active.cryptDoor.z), 0xffd54f, 26);
  }
  showCombatToast("Sanctum Door Unlocked! Defeat Bone Warden Vaelkar!", 2.5);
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
  if (nearDungeonAction.type === "exit") {
    exitDungeon(refs.activeDungeon && refs.activeDungeon.cleared ? "cleared" : "voluntary");
    return true;
  }
  if (nearDungeonAction.type === "crypt_door") {
    unlockCryptDoor(refs.activeDungeon);
    return true;
  }
  return false;
}

export function updateDungeons(dt) {
  const pPos = refs.playerGroup ? refs.playerGroup.position : null;
  nearDungeonAction = null;

  const promptEl = typeof document !== "undefined" ? document.getElementById("dungeon-prompt") : null;
  const hudEl = typeof document !== "undefined" ? document.getElementById("dungeon-hud") : null;

  if (!gameState.inDungeon) {
    if (hudEl) hudEl.classList.add("hidden");
    const gates = refs.dungeonGates || [];
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g.portalRing) g.portalRing.rotation.z += dt * 1.4;
      if (g.keystone) g.keystone.rotation.y += dt * 1.2;
      if (g.saveCrystal) g.saveCrystal.rotation.y += dt * 1.8;

      if (pPos && gameState.screenMode === "playing" && !gameState.isDead) {
        const saveDist = Math.hypot(pPos.x - g.savePos.x, pPos.z - g.savePos.z);
        const gateDist = Math.hypot(pPos.x - g.pos.x, pPos.z - g.pos.z);
        if (saveDist <= 3.0) {
          nearDungeonAction = { type: "save", gate: g };
        } else if (gateDist <= 4.0) {
          nearDungeonAction = { type: "gate", gate: g };
        }
      }
    }
  } else {
    const active = refs.activeDungeon;
    if (!active) return;

    if (active.exitArch && active.exitArch.portalRing) active.exitArch.portalRing.rotation.z += dt * 1.6;
    if (active.saveCrystal) active.saveCrystal.rotation.y += dt * 1.8;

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

      if (active.timed) {
        active.remainingSec = Math.max(0, active.remainingSec - dt);
        if (active.remainingSec <= 0) {
          exitDungeon("timeout");
          return;
        }
      }
      if (alive === 0) {
        active.cleared = true;
        SoundFX.questComplete();
        showDungeonClearOverlay(active);
      }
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
        if (active.cryptDoor) {
          extraEl.classList.remove("hidden");
          extraEl.textContent = active.cryptDoor.unlocked
            ? "Door: UNLOCKED"
            : ("Keys: " + (active.keysCollected || 0) + " / " + active.cryptDoor.keysRequired);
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
      const exitDist = Math.hypot(pPos.x - active.exitPos.x, pPos.z - active.exitPos.z);
      const doorDist = active.cryptDoor && !active.cryptDoor.unlocked
        ? Math.hypot(pPos.x, pPos.z - active.cryptDoor.z)
        : Infinity;
      if (saveDist <= 3.0) {
        nearDungeonAction = { type: "save" };
      } else if (doorDist <= 3.2) {
        nearDungeonAction = { type: "crypt_door" };
      } else if (exitDist <= 3.5) {
        nearDungeonAction = { type: "exit" };
      }
    }
  }

  if (promptEl) {
    if (nearDungeonAction && !gameState.dungeonGateOpen && !gameState.dungeonClearOpen && gameState.screenMode === "playing" && !gameState.isDead) {
      if (nearDungeonAction.type === "gate") {
        promptEl.textContent = "Press [T] to Inspect " + nearDungeonAction.gate.def.name + " (Rank " + nearDungeonAction.gate.def.rank + ")";
      } else if (nearDungeonAction.type === "save") {
        promptEl.textContent = "Press [T] to Save at Entrance";
      } else if (nearDungeonAction.type === "crypt_door") {
        const active = refs.activeDungeon;
        const req = active && active.cryptDoor ? active.cryptDoor.keysRequired : 2;
        const cur = active ? (active.keysCollected || 0) : 0;
        promptEl.textContent = cur >= req
          ? "Press [T] to Unlock Sanctum Door"
          : ("Locked Sanctum Door — Need " + req + " Crypt Keys (" + cur + "/" + req + ")");
      } else {
        promptEl.textContent = "Press [T] to Exit Dungeon Portal";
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
  const exitBtn = document.getElementById("dc-exit-btn");

  if (enterBtn) enterBtn.addEventListener("click", function () { SoundFX.uiClick(); enterDungeon(); });
  if (saveBtn) saveBtn.addEventListener("click", function () { SoundFX.uiClick(); triggerEntranceSavePoint(); });
  if (cancelBtn) cancelBtn.addEventListener("click", function () { SoundFX.uiClick(); closeDungeonGateModal(); });
  if (stayBtn) stayBtn.addEventListener("click", function () { SoundFX.uiClick(); closeDungeonClearModal(); });
  if (exitBtn) exitBtn.addEventListener("click", function () { SoundFX.uiClick(); exitDungeon("cleared"); });
}
