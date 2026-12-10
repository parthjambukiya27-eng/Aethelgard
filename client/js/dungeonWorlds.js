// ============================================================================
// EXTENDED DUNGEON TYPES #3–#10 (/client/js/dungeonWorlds.js)
// #3 Flooded Temple, #4 Fire Forge, #5 Ice Fortress, #6 Sky Ruins,
// #7 Mirror Maze, #8 Shadow Realm, #9 Boss Tower, #10 Endless Trial.
// ============================================================================
import { gameState, refs } from "./state.js";
import { SoundFX } from "./audio.js";
import { spawnImpactSparks, showCombatToast } from "./effects.js";
import { addBoxCollider, addCylinderCollider, moveBoxCollider, removeColliderFromGrid, clearDungeonColliders } from "./world.js";
import {
  createGuardianEnemy,
  createArcherEnemy,
  createSkeletonEnemy,
  createSpiderCaveEnemy,
  createDungeonMonster,
  resetSingleEnemy,
  clearWebGlobs
} from "./enemies.js";
import { grantOathXp, relocateOathAlliesNearPlayer } from "./oath.js";

export const EXTENDED_DUNGEON_DEFS = [
  {
    id: "flooded_temple_c",
    type: "flooded_temple",
    name: "Sunken Flooded Temple",
    rank: "C",
    gatePos: { x: 228, z: 154 },
    timed: false,
    timeLimitSec: 0,
    description:
      "Rank C drowned ziggurat in the southern marsh between Riverford and Sun Temple. Swim pools, ride the Ferry Skiff across the canal, turn 3 Floodgate Valves [T] to drain the sanctum, and defeat Thalassor, Tide-Crown Automaton."
  },
  {
    id: "fire_forge_b",
    type: "fire_forge",
    name: "Caldera Fire Forge",
    rank: "B",
    gatePos: { x: 298, z: 248 },
    timed: false,
    timeLimitSec: 0,
    description:
      "Rank B molten kiln in the far southeast Scorched Dunes beyond Grand Sun Temple. Ride Moving Crucible Platforms above scorching lava against Cinder-Kettle Automatons and Ignis-Vael, Brass Kiln-Warden."
  },
  {
    id: "ice_fortress_b",
    type: "ice_fortress",
    name: "Frostveil Ice Fortress",
    rank: "B",
    gatePos: { x: 315, z: -415 },
    timed: false,
    timeLimitSec: 0,
    description:
      "Rank B glacier keep high on the Snowcrest Highlands approach. Master low-friction slippery ice floors, shelter beside glowing Hearth Braziers during Freezing Gales, and defeat Glacier Warden Skarveth."
  },
  {
    id: "sky_ruins_a",
    type: "sky_ruins",
    name: "Sunspire Sky Ruins",
    rank: "A",
    gatePos: { x: 375, z: -295 },
    timed: false,
    timeLimitSec: 0,
    description:
      "Rank A drifting archipelago off the far eastern cliff past Skywatch Temple. Leap across Floating Sky Platforms while battling hovering Aether-Plume Seraphons and Solarius, Sky-Archon."
  },
  {
    id: "mirror_maze_a",
    type: "mirror_maze",
    name: "Refracted Mirror Maze",
    rank: "A",
    gatePos: { x: -342, z: -268 },
    timed: false,
    timeLimitSec: 0,
    description:
      "Rank A silver-glass labyrinth on the far northwest ridge past Moonlight Temple. Spot the Golden Prism clue to avoid looping Fake Mirror Rooms, enter the Hidden Exit, and face Refracted Arbiter Nyxar."
  },
  {
    id: "shadow_realm_a",
    type: "shadow_realm",
    name: "Umbral Shadow Realm",
    rank: "A",
    gatePos: { x: -368, z: 285 },
    timed: false,
    timeLimitSec: 0,
    description:
      "Rank A pitch-dark void in the outer southwest beyond Highwatch & Shadow Hollow. Light 3 Solar Braziers [T] to shatter Vesper-Mirage's Shadow Shroud while fighting copycat Umbral Husk-Bearers."
  },
  {
    id: "boss_tower_s",
    type: "boss_tower",
    name: "Sovereign Boss Tower",
    rank: "S",
    gatePos: { x: 0, z: -520 },
    timed: false,
    timeLimitSec: 0,
    description:
      "Rank S ascending citadel standing at the far northern edge beyond the Fortified City. Conquer each floor to ascend higher; every 5th floor (5, 10, 15...) pits you against Voryn, the Astral Bell-Ringer."
  },
  {
    id: "endless_trial_s",
    type: "endless_trial",
    name: "Aethelgard Endless Trial",
    rank: "S",
    gatePos: { x: 0, z: 510 },
    timed: false,
    timeLimitSec: 0,
    description:
      "Rank S survival arena deep on the far Southern Frontier Plains. Battle endless escalating waves of Rift monsters and periodic bosses to set high scores on the Endless Trial Leaderboard."
  }
];

function makeSeedRng(seed) {
  let s = (Number(seed) || Date.now()) >>> 0;
  if (s === 0) s = 987654321;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function generateExtendedLayout(type, rankSpec, seed) {
  const rng = makeSeedRng(seed);
  const w = rankSpec.size.width;
  const len = rankSpec.size.length;
  const halfW = w / 2;
  const halfL = len / 2;

  if (type === "flooded_temple") {
    return {
      valves: [
        { x: -halfW + 4.5, z: Math.round(halfL * 0.25 + (rng() - 0.5) * 4) },
        { x: halfW - 4.5, z: Math.round(halfL * 0.1 + (rng() - 0.5) * 4) },
        { x: (rng() > 0.5 ? 1 : -1) * (halfW - 4.5), z: Math.round(-halfL * 0.2 + (rng() - 0.5) * 3) }
      ],
      boatX: (rng() - 0.5) * 4
    };
  }
  if (type === "fire_forge") {
    return {
      platPhase: rng() * Math.PI * 2,
      anvilSide: rng() > 0.5 ? 1 : -1
    };
  }
  if (type === "ice_fortress") {
    return {
      iceZones: [
        { x: (rng() - 0.5) * 4, z: Math.round(halfL * 0.24), r: 5.5 },
        { x: -halfW * 0.35, z: 0, r: 5.8 },
        { x: halfW * 0.35, z: -2, r: 5.8 },
        { x: 0, z: Math.round(-halfL * 0.42), r: 7.2 }
      ],
      braziers: [
        { x: -halfW + 5, z: halfL * 0.32 },
        { x: halfW - 5, z: halfL * 0.12 },
        { x: -halfW + 5, z: -halfL * 0.22 },
        { x: halfW - 5, z: -halfL * 0.48 }
      ]
    };
  }
  if (type === "sky_ruins") {
    return {
      shiftX: (rng() - 0.5) * 3.5,
      platSpeed: 0.7 + rng() * 0.35
    };
  }
  if (type === "mirror_maze") {
    const trueIdx = Math.floor(rng() * 4);
    return { truePortalIndex: trueIdx, mirrorFlip: rng() > 0.5 };
  }
  if (type === "shadow_realm") {
    return {
      braziers: [
        { x: -halfW + 5, z: Math.round(halfL * 0.22 + (rng() - 0.5) * 4) },
        { x: halfW - 5, z: Math.round(-halfL * 0.05 + (rng() - 0.5) * 4) },
        { x: (rng() > 0.5 ? -1 : 1) * (halfW * 0.45), z: Math.round(-halfL * 0.26) }
      ]
    };
  }
  return { variant: Math.floor(rng() * 3) };
}

function addPerimeterWalls(mapGroup, w, len, wallH, wallMat) {
  const halfW = w / 2;
  const halfL = len / 2;
  [
    { x: 0, z: -halfL - 0.6, bw: w + 2.4, bd: 1.2 },
    { x: 0, z: halfL + 0.6, bw: w + 2.4, bd: 1.2 },
    { x: -halfW - 0.6, z: 0, bw: 1.2, bd: len + 2.4 },
    { x: halfW + 0.6, z: 0, bw: 1.2, bd: len + 2.4 }
  ].forEach(function (wl) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(wl.bw, wallH, wl.bd), wallMat);
    mesh.position.set(wl.x, wallH / 2, wl.z);
    mapGroup.add(mesh);
    addBoxCollider(wl.x, wl.z, wl.bw, wl.bd, 0, wallH, { isDungeonCollider: true });
  });
}

function buildFloodedTempleMap(def, rankSpec, layout, ctx) {
  const mapGroup = new THREE.Group();
  const w = rankSpec.size.width;
  const len = rankSpec.size.length;
  const halfW = w / 2;
  const halfL = len / 2;
  const wallH = 8.0;

  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x26403c });
  const wallMat = new THREE.MeshLambertMaterial({ color: 0x1a2e2b });
  const roofMat = new THREE.MeshLambertMaterial({ color: 0x101c1a });
  const waterMat = new THREE.MeshBasicMaterial({ color: 0x2299aa, transparent: true, opacity: 0.68, side: THREE.DoubleSide });
  const bronzeMat = new THREE.MeshLambertMaterial({ color: 0xc99c42 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, len), stoneMat);
  floor.rotation.x = -Math.PI / 2;
  mapGroup.add(floor);
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(w + 2, len + 2), roofMat);
  roof.rotation.x = Math.PI / 2;
  roof.position.y = wallH;
  mapGroup.add(roof);
  addPerimeterWalls(mapGroup, w, len, wallH, wallMat);

  // Canal water surface + Sunken Bridge unlocked by 3 Floodgate Valves
  const canalLen = len * 0.54;
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(w - 2, canalLen), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(0, 1.05, -2);
  mapGroup.add(waterMesh);

  const sunkenBridge = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.35, canalLen), stoneMat);
  sunkenBridge.position.set(0, -0.5, -2);
  sunkenBridge.visible = false;
  mapGroup.add(sunkenBridge);

  // Side stepped causeways leading to valves + Boss sanctum barrier while flooded
  const valveTrimMat = new THREE.MeshBasicMaterial({ color: 0x5ef7ea });
  const floodValves = (layout.valves || []).map(function (v, idx) {
    const grp = new THREE.Group();
    grp.position.set(v.x, 0, v.z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 1.1, 8), stoneMat);
    base.position.y = 0.55;
    grp.add(base);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 6, 12), bronzeMat);
    wheel.position.y = 1.45;
    grp.add(wheel);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), valveTrimMat);
    gem.position.y = 1.95;
    grp.add(gem);
    mapGroup.add(grp);
    addCylinderCollider(v.x, v.z, 0.75, 0, 1.4, { isDungeonCollider: true });
    return { id: idx, x: v.x, z: v.z, mesh: grp, wheel: wheel, activated: false };
  });

  // Rideable Ferry Skiff gliding across the deep canal
  const boatGrp = new THREE.Group();
  const boatHull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.45, 5.2), bronzeMat);
  boatHull.position.y = 0.65;
  boatGrp.add(boatHull);
  const boatPos = { x: layout.boatX || 0, z: halfL * 0.2, dir: -1, minZ: -halfL * 0.35, maxZ: halfL * 0.25 };
  boatGrp.position.set(boatPos.x, 0.2, boatPos.z);
  mapGroup.add(boatGrp);
  const boatCollider = addBoxCollider(boatPos.x, boatPos.z, 3.4, 5.2, 0, 1.0, { isDungeonCollider: true });

  const hemi = new THREE.HemisphereLight(0x66e8d8, 0x102022, 0.76);
  mapGroup.add(hemi);
  if (typeof THREE.PointLight === "function") {
    const pt = new THREE.PointLight(0x45f5e6, 1.4, 34);
    pt.position.set(0, 4.8, -halfL * 0.6);
    mapGroup.add(pt);
  }

  const saveObs = ctx.buildSaveObeliskMesh(-4.2, 0, halfL - 5.2, 0x5ef7ea);
  mapGroup.add(saveObs.group);
  addCylinderCollider(-4.2, halfL - 5.2, 0.62, 0, 2.6, { isDungeonCollider: true });
  const exitArch = ctx.buildPortalArchway(0x45f5e6);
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
    floodState: {
      waterMesh: waterMesh,
      waterLevel: 1.05,
      canalMinZ: -2 - canalLen / 2,
      canalMaxZ: -2 + canalLen / 2,
      valves: floodValves,
      sunkenBridge: sunkenBridge,
      bridgeCollider: null,
      drained: false,
      boatGroup: boatGrp,
      boatState: boatPos,
      boatCollider: boatCollider
    }
  };
}

function buildFireForgeMap(def, rankSpec, layout, ctx) {
  const mapGroup = new THREE.Group();
  const w = rankSpec.size.width;
  const len = rankSpec.size.length;
  const halfW = w / 2;
  const halfL = len / 2;
  const wallH = 8.5;

  const basaltMat = new THREE.MeshLambertMaterial({ color: 0x241c1a });
  const wallMat = new THREE.MeshLambertMaterial({ color: 0x1a1414 });
  const bronzeMat = new THREE.MeshLambertMaterial({ color: 0xc27832 });
  const lavaMat = new THREE.MeshBasicMaterial({ color: 0xff5a18 });

  // Solid south & north terraces flanking central molten lava pit
  const lavaMinZ = -halfL * 0.38;
  const lavaMaxZ = halfL * 0.32;
  const pitLen = lavaMaxZ - lavaMinZ;

  const southDeck = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, halfL - lavaMaxZ), basaltMat);
  southDeck.position.set(0, 0.4, (halfL + lavaMaxZ) / 2);
  mapGroup.add(southDeck);
  addBoxCollider(0, (halfL + lavaMaxZ) / 2, w, halfL - lavaMaxZ, -0.2, 1.0, { isDungeonCollider: true });

  const northDeck = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, halfL + lavaMinZ), basaltMat);
  northDeck.position.set(0, 0.4, (-halfL + lavaMinZ) / 2);
  mapGroup.add(northDeck);
  addBoxCollider(0, (-halfL + lavaMinZ) / 2, w, halfL + lavaMinZ, -0.2, 1.0, { isDungeonCollider: true });

  const lavaPit = new THREE.Mesh(new THREE.PlaneGeometry(w, pitLen + 2), lavaMat);
  lavaPit.rotation.x = -Math.PI / 2;
  lavaPit.position.set(0, 0.05, (lavaMaxZ + lavaMinZ) / 2);
  mapGroup.add(lavaPit);

  const roof = new THREE.Mesh(new THREE.PlaneGeometry(w + 2, len + 2), wallMat);
  roof.rotation.x = Math.PI / 2;
  roof.position.y = wallH;
  mapGroup.add(roof);
  addPerimeterWalls(mapGroup, w, len, wallH, wallMat);

  // 3 Moving Crucible Platforms crossing the lava pit
  const movingPlatforms = [];
  for (let i = 0; i < 3; i++) {
    const zPos = lavaMaxZ - (i + 0.5) * (pitLen / 3);
    const pGrp = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.55, 4.8), bronzeMat);
    pGrp.add(slab);
    pGrp.position.set(0, 0.9, zPos);
    mapGroup.add(pGrp);
    const col = addBoxCollider(0, zPos, 4.8, 4.8, 0.4, 1.18, { isDungeonCollider: true });
    movingPlatforms.push({
      mesh: pGrp,
      x: 0,
      y: 1.18,
      z: zPos,
      bw: 4.8,
      bd: 4.8,
      baseX: 0,
      ampX: Math.max(4, halfW - 6),
      speed: 0.75 + i * 0.22,
      phase: (layout.platPhase || 0) + i * 2.1,
      collider: col
    });
  }

  const hemi = new THREE.HemisphereLight(0xff8e42, 0x24120c, 0.8);
  mapGroup.add(hemi);
  if (typeof THREE.PointLight === "function") {
    const pt = new THREE.PointLight(0xff6b28, 1.6, 40);
    pt.position.set(0, 5.0, 0);
    mapGroup.add(pt);
  }

  const saveObs = ctx.buildSaveObeliskMesh(-4.2, 1.0, halfL - 5.2, 0xff9a44);
  mapGroup.add(saveObs.group);
  addCylinderCollider(-4.2, halfL - 5.2, 0.62, 1.0, 3.6, { isDungeonCollider: true });
  const exitArch = ctx.buildPortalArchway(0xff7b29);
  exitArch.group.position.set(0, 1.0, halfL - 1.6);
  mapGroup.add(exitArch.group);
  refs.scene.add(mapGroup);

  return {
    mapGroup: mapGroup,
    exitArch: exitArch,
    exitPos: { x: 0, z: halfL - 1.6 },
    saveCrystal: saveObs.crystal,
    savePos: { x: -4.2, z: halfL - 5.2 },
    spawnPos: { x: 0, y: 1.05, z: halfL - 6.8 },
    movingPlatforms: movingPlatforms,
    forgeState: { lavaMinZ: lavaMinZ, lavaMaxZ: lavaMaxZ, burnCooldown: 0 }
  };
}

function buildIceFortressMap(def, rankSpec, layout, ctx) {
  const mapGroup = new THREE.Group();
  const w = rankSpec.size.width;
  const len = rankSpec.size.length;
  const halfL = len / 2;
  const wallH = 8.2;

  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x3b4958 });
  const wallMat = new THREE.MeshLambertMaterial({ color: 0x293846 });
  const iceMat = new THREE.MeshBasicMaterial({ color: 0x8ef2ff, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
  const emberMat = new THREE.MeshBasicMaterial({ color: 0xff8c30 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, len), stoneMat);
  floor.rotation.x = -Math.PI / 2;
  mapGroup.add(floor);
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(w + 2, len + 2), wallMat);
  roof.rotation.x = Math.PI / 2;
  roof.position.y = wallH;
  mapGroup.add(roof);
  addPerimeterWalls(mapGroup, w, len, wallH, wallMat);

  const iceZones = (layout.iceZones || []).map(function (iz) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(iz.r, 20), iceMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(iz.x, 0.04, iz.z);
    mapGroup.add(disc);
    return iz;
  });

  const heatBraziers = (layout.braziers || []).map(function (hb) {
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.45, 1.0, 8), wallMat);
    bowl.position.set(hb.x, 0.5, hb.z);
    mapGroup.add(bowl);
    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), emberMat);
    flame.position.set(hb.x, 1.35, hb.z);
    mapGroup.add(flame);
    addCylinderCollider(hb.x, hb.z, 0.7, 0, 1.4, { isDungeonCollider: true });
    return { x: hb.x, z: hb.z, flame: flame };
  });

  const hemi = new THREE.HemisphereLight(0xbbeeff, 0x1c2836, 0.85);
  mapGroup.add(hemi);
  const saveObs = ctx.buildSaveObeliskMesh(-4.2, 0, halfL - 5.2, 0x70ecff);
  mapGroup.add(saveObs.group);
  addCylinderCollider(-4.2, halfL - 5.2, 0.62, 0, 2.6, { isDungeonCollider: true });
  const exitArch = ctx.buildPortalArchway(0x70ecff);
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
    iceState: { iceZones: iceZones, braziers: heatBraziers, windTimer: 0, windCooldown: 0 }
  };
}

function buildSkyRuinsMap(def, rankSpec, layout, ctx) {
  const mapGroup = new THREE.Group();
  const w = rankSpec.size.width;
  const len = rankSpec.size.length;
  const halfL = len / 2;

  const marbleMat = new THREE.MeshLambertMaterial({ color: 0xe8e0cf });
  const goldMat = new THREE.MeshLambertMaterial({ color: 0xd4a448 });

  // No floor/roof — series of Floating Marble Islands + Moving Sky Platforms
  const skyIslands = [
    { x: 0, z: halfL - 5, bw: 12, bd: 11, y: 0 },
    { x: layout.shiftX || 0, z: halfL * 0.25, bw: 8.5, bd: 8.5, y: 1.2 },
    { x: 0, z: -halfL * 0.55, bw: Math.min(20, w - 8), bd: 18, y: 1.8 }
  ];
  skyIslands.forEach(function (isl) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(isl.bw, 1.4, isl.bd), marbleMat);
    slab.position.set(isl.x, isl.y - 0.7, isl.z);
    mapGroup.add(slab);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(isl.bw + 0.3, 0.24, isl.bd + 0.3), goldMat);
    trim.position.set(isl.x, isl.y - 0.12, isl.z);
    mapGroup.add(trim);
    addBoxCollider(isl.x, isl.z, isl.bw, isl.bd, isl.y - 1.4, isl.y, { isDungeonCollider: true });
  });

  // Moving Floating Bridge Platforms bridging mid-air gap
  const movingPlatforms = [];
  [-1, 1].forEach(function (side, idx) {
    const pz = -halfL * (0.04 + idx * 0.14);
    const grp = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.6, 5.2), goldMat);
    grp.add(slab);
    grp.position.set(side * 3.5, 1.35, pz);
    mapGroup.add(grp);
    const col = addBoxCollider(side * 3.5, pz, 5.2, 5.2, 0.9, 1.65, { isDungeonCollider: true });
    movingPlatforms.push({
      mesh: grp,
      x: side * 3.5,
      y: 1.65,
      z: pz,
      bw: 5.2,
      bd: 5.2,
      baseX: 0,
      ampX: 7.5,
      speed: layout.platSpeed || 0.85,
      phase: idx * Math.PI,
      collider: col
    });
  });

  const hemi = new THREE.HemisphereLight(0xeef6ff, 0x7099c4, 1.0);
  mapGroup.add(hemi);
  const saveObs = ctx.buildSaveObeliskMesh(-4.2, 0, halfL - 5.2, 0xffe066);
  mapGroup.add(saveObs.group);
  addCylinderCollider(-4.2, halfL - 5.2, 0.62, 0, 2.6, { isDungeonCollider: true });
  const exitArch = ctx.buildPortalArchway(0xffe066);
  exitArch.group.position.set(0, 0, halfL - 1.6);
  mapGroup.add(exitArch.group);
  refs.scene.add(mapGroup);

  return {
    mapGroup: mapGroup,
    exitArch: exitArch,
    exitPos: { x: 0, z: halfL - 1.6 },
    saveCrystal: saveObs.crystal,
    savePos: { x: -4.2, z: halfL - 5.2 },
    spawnPos: { x: 0, y: 0.1, z: halfL - 6.8 },
    movingPlatforms: movingPlatforms,
    skyState: { safePos: { x: 0, y: 0.2, z: halfL - 6.8 }, skyIslands: skyIslands }
  };
}

function buildMirrorMazeMap(def, rankSpec, layout, ctx) {
  const mapGroup = new THREE.Group();
  const w = rankSpec.size.width;
  const len = rankSpec.size.length;
  const halfW = w / 2;
  const halfL = len / 2;
  const wallH = 8.0;

  const floorMat = new THREE.MeshLambertMaterial({ color: 0x202636 });
  const wallMat = new THREE.MeshLambertMaterial({ color: 0x161b26 });
  const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xcfe8ff, emissive: 0x263858, metalness: 0.7, roughness: 0.2 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, len), floorMat);
  floor.rotation.x = -Math.PI / 2;
  mapGroup.add(floor);
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(w + 2, len + 2), wallMat);
  roof.rotation.x = Math.PI / 2;
  roof.position.y = wallH;
  mapGroup.add(roof);
  addPerimeterWalls(mapGroup, w, len, wallH, wallMat);

  // Full barrier wall separating South Labyrinth from Boss Sanctum (crossed via True Hidden Mirror Exit!)
  const barrierZ = -Math.round(halfL * 0.22);
  const barrier = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, 1.4), mirrorMat);
  barrier.position.set(0, wallH / 2, barrierZ);
  mapGroup.add(barrier);
  addBoxCollider(0, barrierZ, w, 1.4, 0, wallH, { isDungeonCollider: true });

  // 4 Reflective Mirror Portals (1 hidden true exit + 3 looping fake rooms!)
  const portalXs = [-halfW * 0.66, -halfW * 0.22, halfW * 0.22, halfW * 0.66];
  const mirrorPortals = portalXs.map(function (px, idx) {
    const isTrue = idx === (layout.truePortalIndex || 0);
    const frame = ctx.buildPortalArchway(isTrue ? 0xd8c6ff : 0xb8b8ff);
    frame.group.scale.setScalar(0.8);
    frame.group.position.set(px, 0, barrierZ + 1.8);
    mapGroup.add(frame.group);

    // Golden Prism Clue Pedestal glows faintly beside the true hidden exit
    if (isTrue) {
      const clue = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        new THREE.MeshBasicMaterial({ color: 0xffd54f })
      );
      clue.position.set(px + 2.1, 1.35, barrierZ + 2.4);
      mapGroup.add(clue);
    }
    return { id: idx, x: px, z: barrierZ + 2.2, isTrue: isTrue, ring: frame.portalRing, cooldown: 0 };
  });

  const hemi = new THREE.HemisphereLight(0xb2ccff, 0x161428, 0.8);
  mapGroup.add(hemi);
  const saveObs = ctx.buildSaveObeliskMesh(-4.2, 0, halfL - 5.2, 0xc08cff);
  mapGroup.add(saveObs.group);
  addCylinderCollider(-4.2, halfL - 5.2, 0.62, 0, 2.6, { isDungeonCollider: true });
  const exitArch = ctx.buildPortalArchway(0xc08cff);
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
    mirrorState: { portals: mirrorPortals, barrierZ: barrierZ, resetPos: { x: 0, z: halfL - 7.5 } }
  };
}

function buildShadowRealmMap(def, rankSpec, layout, ctx) {
  const mapGroup = new THREE.Group();
  const w = rankSpec.size.width;
  const len = rankSpec.size.length;
  const halfL = len / 2;
  const wallH = 8.4;

  const obsidianMat = new THREE.MeshLambertMaterial({ color: 0x120e1a });
  const trimMat = new THREE.MeshLambertMaterial({ color: 0x3b265e });
  const unlitMat = new THREE.MeshBasicMaterial({ color: 0x452c6e });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, len), obsidianMat);
  floor.rotation.x = -Math.PI / 2;
  mapGroup.add(floor);
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(w + 2, len + 2), obsidianMat);
  roof.rotation.x = Math.PI / 2;
  roof.position.y = wallH;
  mapGroup.add(roof);
  addPerimeterWalls(mapGroup, w, len, wallH, trimMat);

  // 3 Unlit Solar Braziers to shatter Shadow Sovereign's Shroud
  const braziers = (layout.braziers || []).map(function (bz, idx) {
    const grp = new THREE.Group();
    grp.position.set(bz.x, 0, bz.z);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.44, 1.05, 8), trimMat);
    bowl.position.y = 0.52;
    grp.add(bowl);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), unlitMat.clone());
    orb.position.y = 1.45;
    grp.add(orb);
    let light = null;
    if (typeof THREE.PointLight === "function") {
      light = new THREE.PointLight(0xffe066, 0, 26);
      light.position.y = 2.4;
      grp.add(light);
    }
    mapGroup.add(grp);
    addCylinderCollider(bz.x, bz.z, 0.72, 0, 1.6, { isDungeonCollider: true });
    return { id: idx, x: bz.x, z: bz.z, orb: orb, light: light, lit: false };
  });

  const hemi = new THREE.HemisphereLight(0x6e44b8, 0x090710, 0.45);
  mapGroup.add(hemi);
  const saveObs = ctx.buildSaveObeliskMesh(-4.2, 0, halfL - 5.2, 0xb47aff);
  mapGroup.add(saveObs.group);
  addCylinderCollider(-4.2, halfL - 5.2, 0.62, 0, 2.6, { isDungeonCollider: true });
  const exitArch = ctx.buildPortalArchway(0xb47aff);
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
    shadowState: { braziers: braziers, litCount: 0 }
  };
}

function buildTowerOrTrialMap(def, rankSpec, layout, ctx) {
  const isTower = def.type === "boss_tower";
  const mapGroup = new THREE.Group();
  const w = rankSpec.size.width;
  const len = rankSpec.size.length;
  const halfW = w / 2;
  const halfL = len / 2;
  const wallH = 9.0;

  const floorMat = new THREE.MeshLambertMaterial({ color: isTower ? 0x26232d : 0x232930 });
  const wallMat = new THREE.MeshLambertMaterial({ color: isTower ? 0x1b1822 : 0x171c22 });
  const goldMat = new THREE.MeshLambertMaterial({ color: 0xd9a438 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, len), floorMat);
  floor.rotation.x = -Math.PI / 2;
  mapGroup.add(floor);
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(w + 2, len + 2), wallMat);
  roof.rotation.x = Math.PI / 2;
  roof.position.y = wallH;
  mapGroup.add(roof);
  addPerimeterWalls(mapGroup, w, len, wallH, wallMat);

  [-halfW * 0.45, halfW * 0.45].forEach(function (px) {
    [-halfL * 0.35, halfL * 0.2].forEach(function (pz) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.0, wallH, 10), goldMat);
      col.position.set(px, wallH / 2, pz);
      mapGroup.add(col);
      addCylinderCollider(px, pz, 0.95, 0, wallH, { isDungeonCollider: true });
    });
  });

  const hemi = new THREE.HemisphereLight(isTower ? 0xffd588 : 0x8ad8ff, 0x12141a, 0.85);
  mapGroup.add(hemi);
  const saveObs = ctx.buildSaveObeliskMesh(-4.2, 0, halfL - 5.2, 0xffe04a);
  mapGroup.add(saveObs.group);
  addCylinderCollider(-4.2, halfL - 5.2, 0.62, 0, 2.6, { isDungeonCollider: true });

  const exitArch = ctx.buildPortalArchway(0xffe04a);
  exitArch.group.position.set(0, 0, halfL - 1.6);
  mapGroup.add(exitArch.group);

  let ascendArch = null;
  if (isTower) {
    ascendArch = ctx.buildPortalArchway(0x5ef7ea);
    ascendArch.group.position.set(0, 0, -halfL + 3.2);
    ascendArch.group.visible = false;
    mapGroup.add(ascendArch.group);
  }

  refs.scene.add(mapGroup);
  return {
    mapGroup: mapGroup,
    exitArch: exitArch,
    exitPos: { x: 0, z: halfL - 1.6 },
    saveCrystal: saveObs.crystal,
    savePos: { x: -4.2, z: halfL - 5.2 },
    spawnPos: { x: 0, z: halfL - 6.8 },
    ascendArch: ascendArch,
    ascendPos: isTower ? { x: 0, z: -halfL + 3.2 } : null
  };
}

export function buildExtendedDungeonMap(def, rankSpec, layout, ctx) {
  if (def.type === "flooded_temple") return buildFloodedTempleMap(def, rankSpec, layout, ctx);
  if (def.type === "fire_forge") return buildFireForgeMap(def, rankSpec, layout, ctx);
  if (def.type === "ice_fortress") return buildIceFortressMap(def, rankSpec, layout, ctx);
  if (def.type === "sky_ruins") return buildSkyRuinsMap(def, rankSpec, layout, ctx);
  if (def.type === "mirror_maze") return buildMirrorMazeMap(def, rankSpec, layout, ctx);
  if (def.type === "shadow_realm") return buildShadowRealmMap(def, rankSpec, layout, ctx);
  return buildTowerOrTrialMap(def, rankSpec, layout, ctx);
}

function finalizeSpawnList(spawned, rankSpec, extraMult) {
  const mult = extraMult || 1.0;
  for (let i = 0; i < spawned.length; i++) {
    const en = spawned[i];
    en.isDungeonEnemy = true;
    en.maxHealth = Math.max(55, Math.round(en.maxHealth * rankSpec.enemyHpMult * mult));
    en.health = en.maxHealth;
    en.attackDamage = Math.max(10, Math.round(en.attackDamage * rankSpec.enemyDmgMult * (1 + (mult - 1) * 0.55)));
    en.noticeRange = 26;
    en.loseRange = 54;
    resetSingleEnemy(en);
    const sp = en.patrolPoints[0];
    en.group.position.set(sp[0], en.isFlyingEnemy ? (en.hoverBaseY || 2.0) : (en.spawnY || 0), sp[1]);
  }
  return spawned;
}

export function spawnExtendedEnemies(def, rankSpec, layout, arena, extraWaveOrFloor) {
  const halfL = rankSpec.size.length / 2;
  const spawned = [];

  if (def.type === "flooded_temple") {
    spawned.push(createDungeonMonster("silt_eelkin", [[-6, halfL * 0.25], [6, halfL * 0.25]], "Silt-Dredger Eelkin"));
    spawned.push(createDungeonMonster("mire_toadkin", [[-5, 0], [5, 0]], "Mire-Bell Toadkin"));
    spawned.push(createDungeonMonster("silt_eelkin", [[7, -halfL * 0.2], [2, -halfL * 0.15]], "Canal Eelkin"));
    spawned.push(createDungeonMonster("flood_boss", [[0, -halfL + 8], [-4, -halfL + 11], [4, -halfL + 11]], "Thalassor, Tide-Crown Automaton"));
    return finalizeSpawnList(spawned, rankSpec, 1.0);
  }
  if (def.type === "fire_forge") {
    spawned.push(createDungeonMonster("cinder_automaton", [[-6, halfL * 0.45], [6, halfL * 0.45]], "Cinder-Kettle Automaton"));
    spawned.push(createDungeonMonster("cinder_automaton", [[-5, -halfL * 0.5], [5, -halfL * 0.5]], "Crucible Furnace Golem"));
    spawned.push(createDungeonMonster("forge_boss", [[0, -halfL + 7.5], [-4, -halfL + 10], [4, -halfL + 10]], "Ignis-Vael, Brass Kiln-Warden"));
    spawned.forEach(function (e) { e.spawnY = 1.05; });
    return finalizeSpawnList(spawned, rankSpec, 1.0);
  }
  if (def.type === "ice_fortress") {
    spawned.push(createDungeonMonster("rime_stalker", [[-5, halfL * 0.2], [5, halfL * 0.2]], "Rime-Horn Stalker"));
    spawned.push(createDungeonMonster("rime_stalker", [[6, -halfL * 0.15], [-6, -halfL * 0.15]], "Glacier Prowler"));
    spawned.push(createDungeonMonster("ice_boss", [[0, -halfL + 8], [-5, -halfL + 11], [5, -halfL + 11]], "Glacier Warden Skarveth"));
    return finalizeSpawnList(spawned, rankSpec, 1.0);
  }
  if (def.type === "sky_ruins") {
    spawned.push(createDungeonMonster("aether_seraphon", [[-4, halfL * 0.22], [4, halfL * 0.22]], "Aether-Plume Seraphon"));
    spawned.push(createDungeonMonster("aether_seraphon", [[5, -halfL * 0.25], [-5, -halfL * 0.25]], "Gale Seraphon"));
    spawned.push(createDungeonMonster("sky_boss", [[0, -halfL * 0.55], [-4, -halfL * 0.5], [4, -halfL * 0.5]], "Solarius, Sky-Archon"));
    return finalizeSpawnList(spawned, rankSpec, 1.0);
  }
  if (def.type === "mirror_maze") {
    spawned.push(createDungeonMonster("prism_harrier", [[-5, halfL * 0.15], [5, halfL * 0.15]], "Prism-Backed Harrier"));
    spawned.push(createDungeonMonster("prism_harrier", [[6, -halfL * 0.05], [-6, -halfL * 0.05]], "Glass-Mask Harrier"));
    spawned.push(createDungeonMonster("mirror_boss", [[0, -halfL + 7.5], [-4, -halfL + 10], [4, -halfL + 10]], "Refracted Arbiter Nyxar"));
    return finalizeSpawnList(spawned, rankSpec, 1.0);
  }
  if (def.type === "shadow_realm") {
    spawned.push(createDungeonMonster("umbral_husk", [[-5, halfL * 0.2], [5, halfL * 0.2]], "Umbral Husk-Bearer"));
    spawned.push(createDungeonMonster("umbral_husk", [[6, -halfL * 0.1], [-6, -halfL * 0.1]], "Echoing Husk-Bearer"));
    const sb = createDungeonMonster("shadow_boss", [[0, -halfL + 8], [-5, -halfL + 11], [5, -halfL + 11]], "Vesper-Mirage, Empty Mirror");
    sb.bossShadowShielded = true;
    spawned.push(sb);
    return finalizeSpawnList(spawned, rankSpec, 1.0);
  }
  if (def.type === "boss_tower") {
    const floorNum = Math.max(1, extraWaveOrFloor || 1);
    const mult = 0.72 + floorNum * 0.14;
    if (floorNum % 5 === 0) {
      spawned.push(createDungeonMonster("astral_boss", [[0, -halfL + 10], [-5, -halfL + 14], [5, -halfL + 14]], "Voryn, the Astral Bell-Ringer (Fl." + floorNum + ")"));
      spawned.push(createDungeonMonster("rift_legionnaire", [[-6, 0], [6, 0]], "Tower Phalanx"));
    } else {
      spawned.push(createDungeonMonster("rift_legionnaire", [[-5, 4], [5, 4]], "Rift-Forged Legionnaire"));
      spawned.push(createDungeonMonster("pillar_herald", [[0, -halfL * 0.25], [4, -halfL * 0.25]], "Pillar-Bound Herald"));
      if (floorNum >= 3) {
        spawned.push(createDungeonMonster("rift_legionnaire", [[-7, -halfL * 0.45], [7, -halfL * 0.45]], "Tower Vanguard"));
      }
    }
    return finalizeSpawnList(spawned, rankSpec, mult);
  }
  // Endless Trial wave spawning
  const wave = Math.max(1, extraWaveOrFloor || 1);
  const wMult = 0.68 + wave * 0.18;
  const pool = ["skeleton", "silt_crawler", "silt_eelkin", "cinder_automaton", "rime_stalker", "aether_seraphon", "prism_harrier", "umbral_husk", "rift_legionnaire"];
  const count = Math.min(8, 2 + wave);
  for (let i = 0; i < count; i++) {
    const px = ((i % 3) - 1) * 7.5;
    const pz = -halfL * 0.55 + Math.floor(i / 3) * 10;
    const kind = pool[(wave + i) % pool.length];
    if (kind === "skeleton") spawned.push(createSkeletonEnemy([[px, pz], [px + 3, pz + 3]], "Wave Skeleton", "skeleton_warrior"));
    else if (kind === "silt_crawler") spawned.push(createSpiderCaveEnemy([[px, pz], [px - 3, pz + 3]], "Wave Silt-Crawler", "silt_crawler"));
    else spawned.push(createDungeonMonster(kind, [[px, pz], [px + 3, pz]], null));
  }
  if (wave % 3 === 0) {
    const bossPool = ["flood_boss", "forge_boss", "ice_boss", "astral_boss"];
    const bKind = bossPool[Math.floor(wave / 3 - 1) % bossPool.length];
    spawned.push(createDungeonMonster(bKind, [[0, -halfL + 10], [-4, -halfL + 14]], null));
  }
  return finalizeSpawnList(spawned, rankSpec, wMult);
}

function updateMovingPlatforms(active, dt, pPos) {
  const plats = active.movingPlatforms || [];
  if (plats.length === 0) return;
  for (let i = 0; i < plats.length; i++) {
    const pl = plats[i];
    const prevX = pl.x;
    pl.phase += dt * pl.speed;
    pl.x = pl.baseX + Math.sin(pl.phase) * pl.ampX;
    const dx = pl.x - prevX;
    if (pl.mesh) pl.mesh.position.x = pl.x;
    pl.collider = moveBoxCollider(pl.collider, pl.x, pl.z, pl.bw, pl.bd, pl.y - 0.6, pl.y);

    if (pPos && Math.abs(pPos.y - pl.y) <= 0.45 && Math.abs(pPos.x - prevX) <= pl.bw * 0.55 && Math.abs(pPos.z - pl.z) <= pl.bd * 0.55) {
      pPos.x += dx;
    }
  }
}

export function disposeObjectTree(rootObj) {
  if (!rootObj || typeof rootObj.traverse !== "function") return;
  rootObj.traverse(function (node) {
    if (node.geometry && typeof node.geometry.dispose === "function") {
      node.geometry.dispose();
    }
    if (node.material) {
      if (Array.isArray(node.material)) {
        for (let i = 0; i < node.material.length; i++) {
          if (node.material[i] && typeof node.material[i].dispose === "function") node.material[i].dispose();
        }
      } else if (typeof node.material.dispose === "function") {
        node.material.dispose();
      }
    }
  });
}

export function disposeDungeonEnemies(enemies) {
  const list = enemies || [];
  for (let i = 0; i < list.length; i++) {
    const en = list[i];
    if (!en) continue;
    if (en.group) {
      if (refs.scene) refs.scene.remove(en.group);
      disposeObjectTree(en.group);
    }
    if (en.hud && en.hud.wrapper && en.hud.wrapper.parentNode) {
      en.hud.wrapper.parentNode.removeChild(en.hud.wrapper);
    }
  }
}

export function clearDungeonProjectilesAndEffects() {
  if (Array.isArray(refs.arrowsInFlight)) {
    for (let i = 0; i < refs.arrowsInFlight.length; i++) {
      const ar = refs.arrowsInFlight[i];
      if (ar && ar.mesh) {
        if (refs.scene) refs.scene.remove(ar.mesh);
        disposeObjectTree(ar.mesh);
      }
    }
    refs.arrowsInFlight.length = 0;
  }
  if (Array.isArray(refs.spellProjectiles)) {
    for (let i = 0; i < refs.spellProjectiles.length; i++) {
      const sp = refs.spellProjectiles[i];
      if (sp && sp.mesh) {
        if (refs.scene) refs.scene.remove(sp.mesh);
        disposeObjectTree(sp.mesh);
      }
    }
    refs.spellProjectiles.length = 0;
  }
  if (gameState.thrownSpear) {
    if (gameState.thrownSpear.mesh) {
      if (refs.scene) refs.scene.remove(gameState.thrownSpear.mesh);
      disposeObjectTree(gameState.thrownSpear.mesh);
    }
    if (gameState.thrownSpear.beacon) {
      if (refs.scene) refs.scene.remove(gameState.thrownSpear.beacon);
      disposeObjectTree(gameState.thrownSpear.beacon);
    }
    gameState.thrownSpear = null;
    gameState.hasSpear = true;
    if (refs.playerParts && refs.playerParts.spearGroup) {
      refs.playerParts.spearGroup.visible = gameState.weapon === "spear";
    }
  }
}

export function spawnNextEndlessWave(active, rankSpec) {
  disposeDungeonEnemies(refs.enemies);
  clearWebGlobs();
  clearDungeonProjectilesAndEffects();
  const nextWave = (active.trialWave || 1) + 1;
  active.trialWave = nextWave;
  const foes = spawnExtendedEnemies(active.def, rankSpec, active.layout, null, nextWave);
  refs.enemies = foes;
  active.totalEnemies = foes.length;
  active.waveClearedPending = false;
  SoundFX.questComplete();
  showCombatToast("WAVE " + nextWave + " INCOMING!", 2.2);
  grantOathXp(40 + nextWave * 10, "Wave Clear");
}

export function ascendBossTowerFloor(active, ctx) {
  const rankSpec = active.rankSpec;
  const nextFloor = (active.towerFloor || 1) + 1;

  disposeDungeonEnemies(refs.enemies);
  clearWebGlobs();
  clearDungeonProjectilesAndEffects();
  if (active.mapGroup && refs.scene) {
    refs.scene.remove(active.mapGroup);
    disposeObjectTree(active.mapGroup);
  }
  clearDungeonColliders();

  const arena = buildTowerOrTrialMap(active.def, rankSpec, active.layout, ctx);
  const foes = spawnExtendedEnemies(active.def, rankSpec, active.layout, arena, nextFloor);
  refs.enemies = foes;

  active.towerFloor = nextFloor;
  active.mapGroup = arena.mapGroup;
  active.exitArch = arena.exitArch;
  active.exitPos = arena.exitPos;
  active.saveCrystal = arena.saveCrystal;
  active.savePos = arena.savePos;
  active.ascendArch = arena.ascendArch;
  active.ascendPos = arena.ascendPos;
  active.totalEnemies = foes.length;
  active.floorCleared = false;

  if (refs.playerGroup) {
    refs.playerGroup.position.set(arena.spawnPos.x, 0, arena.spawnPos.z);
    if (refs.playerParts && refs.playerParts.velocity) refs.playerParts.velocity.set(0, 0, 0);
  }
  relocateOathAlliesNearPlayer();
  SoundFX.questComplete();
  const isBossFloor = nextFloor % 5 === 0;
  showCombatToast(
    isBossFloor ? ("FLOOR " + nextFloor + ": BOSS FLOOR — VORYN AWAITS!") : ("Ascended to Tower Floor " + nextFloor + "!"),
    2.5
  );
  grantOathXp(55 + nextFloor * 12, "Floor Cleared");
  return true;
}

export function interactExtendedDungeon(active, action, ctx) {
  if (!active || !action) return false;
  if (action.type === "flood_valve") {
    const v = action.valve;
    if (!v || v.activated) return true;
    v.activated = true;
    if (v.wheel) v.wheel.rotation.z += 1.4;
    SoundFX.pickup(true);
    spawnImpactSparks(new THREE.Vector3(v.x, 1.5, v.z), 0x45f5e6, 20);
    const fs = active.floodState;
    const countLit = fs.valves.filter(function (x) { return x.activated; }).length;
    if (countLit >= fs.valves.length) {
      fs.drained = true;
      if (fs.waterMesh) fs.waterMesh.position.y = 0.14;
      if (fs.sunkenBridge) {
        fs.sunkenBridge.visible = true;
        fs.sunkenBridge.position.y = 0.15;
        fs.bridgeCollider = addBoxCollider(0, -2, 6.2, active.rankSpec.size.length * 0.54, -0.2, 0.35, { isDungeonCollider: true });
      }
      showCombatToast("All 3 Floodgates Open! Canal Drained — Face Thalassor!", 2.5);
    } else {
      showCombatToast("Floodgate Valve Turned (" + countLit + " / " + fs.valves.length + ")", 1.7);
    }
    return true;
  }
  if (action.type === "shadow_brazier") {
    const bz = action.brazier;
    if (!bz || bz.lit) return true;
    bz.lit = true;
    if (bz.orb && bz.orb.material && bz.orb.material.color) bz.orb.material.color.setHex(0xffe066);
    if (bz.light) bz.light.intensity = 1.9;
    SoundFX.spellFireball();
    spawnImpactSparks(new THREE.Vector3(bz.x, 1.6, bz.z), 0xffe066, 20);
    const ss = active.shadowState;
    ss.litCount = ss.braziers.filter(function (x) { return x.lit; }).length;
    if (refs.scene && refs.scene.fog) {
      refs.scene.fog.density = Math.max(0.014, 0.045 - ss.litCount * 0.01);
    }
    if (ss.litCount >= ss.braziers.length) {
      (refs.enemies || []).forEach(function (en) { en.bossShadowShielded = false; });
      showCombatToast("All 3 Solar Braziers Lit! Vesper-Mirage's Shadow Shroud Shattered!", 2.6);
    } else {
      showCombatToast("Solar Brazier Lit (" + ss.litCount + " / " + ss.braziers.length + ")", 1.7);
    }
    return true;
  }
  if (action.type === "mirror_portal") {
    const mp = action.portal;
    if (!mp || !refs.playerGroup) return true;
    const ms = active.mirrorState;
    if (mp.isTrue) {
      refs.playerGroup.position.set(0, 0.1, ms.barrierZ - 3.6);
      SoundFX.questComplete();
      spawnImpactSparks(refs.playerGroup.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xd8c6ff, 24);
      showCombatToast("Hidden Mirror Exit Found! Face Refracted Arbiter Nyxar!", 2.5);
    } else {
      refs.playerGroup.position.set(ms.resetPos.x, 0.1, ms.resetPos.z);
      SoundFX.spellFail();
      const ambush = createDungeonMonster("prism_harrier", [[2, ms.resetPos.z - 4], [-2, ms.resetPos.z - 4]], "Mirage Decoy");
      ambush.isDungeonEnemy = true;
      ambush.maxHealth = 65;
      ambush.health = 65;
      ambush.group.position.set(0, 0, ms.resetPos.z - 5);
      ambush.state = "CHASE";
      refs.enemies.push(ambush);
      active.totalEnemies += 1;
      showCombatToast("ILLUSION! Fake Mirror Room — Follow the Golden Prism Clue!", 2.4);
    }
    return true;
  }
  if (action.type === "tower_ascend") {
    return ascendBossTowerFloor(active, ctx);
  }
  return false;
}

export function updateExtendedDungeon(active, dt, aliveCount, pPos, ctx) {
  gameState.swimActive = false;
  gameState.onIceFloor = false;
  gameState.onDungeonBoat = false;

  updateMovingPlatforms(active, dt, pPos);

  if (active.floodState && pPos) {
    const fs = active.floodState;
    const bs = fs.boatState;
    const prevZ = bs.z;
    bs.z += bs.dir * 3.8 * dt;
    if (bs.z <= bs.minZ) { bs.z = bs.minZ; bs.dir = 1; }
    if (bs.z >= bs.maxZ) { bs.z = bs.maxZ; bs.dir = -1; }
    if (fs.boatGroup) fs.boatGroup.position.set(bs.x, 0.2, bs.z);
    fs.boatCollider = moveBoxCollider(fs.boatCollider, bs.x, bs.z, 3.4, 5.2, 0, 1.0);

    const onBoat = Math.abs(pPos.x - bs.x) <= 1.85 && Math.abs(pPos.z - prevZ) <= 2.75 && pPos.y >= 0.7;
    if (onBoat) {
      gameState.onDungeonBoat = true;
      pPos.z += (bs.z - prevZ);
    } else if (!fs.drained && pPos.z >= fs.canalMinZ && pPos.z <= fs.canalMaxZ && pPos.y <= 0.45) {
      gameState.swimActive = true;
    }
  }

  if (active.forgeState && pPos) {
    const fg = active.forgeState;
    fg.burnCooldown = Math.max(0, fg.burnCooldown - dt);
    if (pPos.z >= fg.lavaMinZ && pPos.z <= fg.lavaMaxZ && pPos.y < 0.75) {
      if (fg.burnCooldown <= 0) {
        fg.burnCooldown = 0.85;
        spawnImpactSparks(new THREE.Vector3(pPos.x, 0.4, pPos.z), 0xff5a18, 12);
        showCombatToast("MOLTEN LAVA! Ride Moving Crucible Platforms!", 1.4);
        if (ctx.onDamagePlayer) ctx.onDamagePlayer(16, { x: pPos.x, z: pPos.z }, "lava");
      }
    }
  }

  if (active.iceState && pPos) {
    const is = active.iceState;
    for (let z = 0; z < is.iceZones.length; z++) {
      if (Math.hypot(pPos.x - is.iceZones[z].x, pPos.z - is.iceZones[z].z) <= is.iceZones[z].r && pPos.y < 0.8) {
        gameState.onIceFloor = true;
        break;
      }
    }
    is.windTimer += dt;
    is.windCooldown = Math.max(0, is.windCooldown - dt);
    const cyc = is.windTimer % 11.5;
    if (cyc >= 7.5 && is.windCooldown <= 0) {
      is.windCooldown = 1.0;
      const nearFire = is.braziers.some(function (b) { return Math.hypot(pPos.x - b.x, pPos.z - b.z) <= 4.3; });
      if (!nearFire) {
        showCombatToast("FREEZING GALE! Shelter beside a glowing Hearth Brazier!", 1.4);
        if (ctx.onDamagePlayer) ctx.onDamagePlayer(6, { x: pPos.x, z: pPos.z }, "frost_wind");
      }
    }
  }

  if (active.skyState && pPos) {
    if (pPos.y <= -4.5) {
      const sp = active.skyState.safePos;
      pPos.set(sp.x, sp.y + 0.5, sp.z);
      if (refs.playerParts && refs.playerParts.velocity) refs.playerParts.velocity.set(0, 0, 0);
      showCombatToast("Fell into Sky Abyss! Returned to Platform", 1.8);
      if (ctx.onDamagePlayer) ctx.onDamagePlayer(18, { x: sp.x, z: sp.z }, "fall");
    }
  }

  if (active.mirrorState) {
    active.mirrorState.portals.forEach(function (mp) {
      if (mp.ring) mp.ring.rotation.z += dt * 1.8;
    });
  }

  // Boss Tower floor completion -> reveal Ascension Portal rather than ending run
  if (active.def.type === "boss_tower") {
    if (aliveCount === 0 && !active.floorCleared) {
      active.floorCleared = true;
      if (active.ascendArch && active.ascendArch.group) active.ascendArch.group.visible = true;
      SoundFX.questComplete();
      const gBonus = 75 + (active.towerFloor || 1) * 25;
      gameState.gold = (gameState.gold || 0) + gBonus;
      showCombatToast("Floor " + (active.towerFloor || 1) + " Cleared! (+" + gBonus + "g) Step North [T] to Ascend!", 2.8);
    }
    if (active.ascendArch && active.ascendArch.portalRing && active.floorCleared) {
      active.ascendArch.portalRing.rotation.z += dt * 2.0;
    }
    return { skipStandardClear: true };
  }

  // Endless Trial wave chaining
  if (active.def.type === "endless_trial") {
    active.trialScore = (active.trialWave || 1) * 250 + (active.trialKills || 0) * 35;
    if (aliveCount === 0 && !active.waveClearedPending) {
      active.waveClearedPending = true;
      active.waveDelayTimer = 2.0;
      gameState.health = Math.min(100, gameState.health + 15);
      gameState.mana = Math.min(100, gameState.mana + 20);
      showCombatToast("Wave " + (active.trialWave || 1) + " Cleared! (+HP/Mana) Next wave incoming...", 1.8);
    } else if (active.waveClearedPending) {
      active.waveDelayTimer -= dt;
      if (active.waveDelayTimer <= 0) {
        spawnNextEndlessWave(active, active.rankSpec);
      }
    }
    return { skipStandardClear: true };
  }

  return { skipStandardClear: false };
}

export function getExtendedNearAction(active, pPos) {
  if (!active || !pPos) return null;
  if (active.floodState) {
    for (let i = 0; i < active.floodState.valves.length; i++) {
      const v = active.floodState.valves[i];
      if (!v.activated && Math.hypot(pPos.x - v.x, pPos.z - v.z) <= 3.0) {
        return { type: "flood_valve", valve: v };
      }
    }
  }
  if (active.shadowState) {
    for (let i = 0; i < active.shadowState.braziers.length; i++) {
      const bz = active.shadowState.braziers[i];
      if (!bz.lit && Math.hypot(pPos.x - bz.x, pPos.z - bz.z) <= 3.0) {
        return { type: "shadow_brazier", brazier: bz };
      }
    }
  }
  if (active.mirrorState) {
    for (let i = 0; i < active.mirrorState.portals.length; i++) {
      const mp = active.mirrorState.portals[i];
      if (Math.hypot(pPos.x - mp.x, pPos.z - mp.z) <= 2.6) {
        return { type: "mirror_portal", portal: mp };
      }
    }
  }
  if (active.def && active.def.type === "boss_tower" && active.floorCleared && active.ascendPos) {
    if (Math.hypot(pPos.x - active.ascendPos.x, pPos.z - active.ascendPos.z) <= 3.5) {
      return { type: "tower_ascend" };
    }
  }
  return null;
}

export function getExtendedHudStatus(active, pPos) {
  if (!active) return null;
  if (active.floodState) {
    const lit = active.floodState.valves.filter(function (v) { return v.activated; }).length;
    return active.floodState.drained ? "Canal: DRAINED" : ("Valves: " + lit + " / " + active.floodState.valves.length);
  }
  if (active.forgeState) {
    return "Forge: Ride Moving Platforms";
  }
  if (active.iceState) {
    const cyc = active.iceState.windTimer % 11.5;
    return cyc >= 7.5 ? "BLIZZARD GALE: Seek Brazier!" : (cyc >= 5.0 ? "Gale Warning: Move to Fire" : "Ice Keep: Stay Warm");
  }
  if (active.skyState) {
    return "Sky Ruins: Floating Isles";
  }
  if (active.mirrorState) {
    return "Find Golden Prism Exit";
  }
  if (active.shadowState) {
    return "Braziers: " + active.shadowState.litCount + " / " + active.shadowState.braziers.length;
  }
  if (active.def.type === "boss_tower") {
    const fl = active.towerFloor || 1;
    return "Tower Fl." + fl + (fl % 5 === 0 ? " (BOSS)" : "") + (active.floorCleared ? " • Ascend!" : "");
  }
  if (active.def.type === "endless_trial") {
    return "Wave " + (active.trialWave || 1) + " • Score: " + (active.trialScore || 0);
  }
  return null;
}
