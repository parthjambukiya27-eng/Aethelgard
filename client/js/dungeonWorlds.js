// ============================================================================
// EXTENDED DUNGEON TYPES #3–#10 (/client/js/dungeonWorlds.js)
// #3 Flooded Temple, #4 Fire Forge, #5 Ice Fortress, #6 Sky Ruins,
// #7 Mirror Maze, #8 Shadow Realm, #9 Boss Tower, #10 Endless Trial.
// ============================================================================
import {
  generateMultiSectionPlan,
  buildMultiSectionGeometry,
  buildDistributedSpawnSlots
} from "./dungeonGenerator.js";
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
      seed: seed,
      boatX: (rng() - 0.5) * 4
    };
  }
  if (type === "fire_forge") {
    return {
      seed: seed,
      platPhase: rng() * Math.PI * 2,
      anvilSide: rng() > 0.5 ? 1 : -1
    };
  }
  if (type === "ice_fortress") {
    return { seed: seed };
  }
  if (type === "sky_ruins") {
    return {
      seed: seed,
      shiftX: (rng() - 0.5) * 3.5,
      platSpeed: 0.7 + rng() * 0.35
    };
  }
  if (type === "mirror_maze") {
    const trueIdx = Math.floor(rng() * 4);
    return { seed: seed, truePortalIndex: trueIdx, mirrorFlip: rng() > 0.5 };
  }
  if (type === "shadow_realm") {
    return { seed: seed };
  }
  return { seed: seed, variant: Math.floor(rng() * 3) };
}

function buildFloodedOverlay(plan, base, layout) {
  const mid = plan.middleRoom;
  const mapGroup = base.mapGroup;
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x26403c });
  const waterMat = new THREE.MeshBasicMaterial({ color: 0x2299aa, transparent: true, opacity: 0.68, side: THREE.DoubleSide });
  const bronzeMat = new THREE.MeshLambertMaterial({ color: 0xc99c42 });
  const valveTrimMat = new THREE.MeshBasicMaterial({ color: 0x5ef7ea });

  const canalLen = Math.max(8, mid.l - 4.5);
  const canalW = Math.max(10, mid.w - 2.0);
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(canalW, canalLen), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(mid.cx, 1.05, mid.cz);
  mapGroup.add(waterMesh);

  const sunkenBridge = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.35, canalLen), stoneMat);
  sunkenBridge.position.set(mid.cx, -0.5, mid.cz);
  sunkenBridge.visible = false;
  mapGroup.add(sunkenBridge);

  const valvePts = [
    { x: mid.x0 + 2.5, z: mid.cz + canalLen * 0.32 },
    { x: mid.x1 - 2.5, z: mid.cz },
    { x: mid.x0 + 2.5, z: mid.cz - canalLen * 0.32 }
  ];
  const floodValves = valvePts.map(function (v, idx) {
    const grp = new THREE.Group();
    grp.position.set(v.x, 0, v.z);
    const vBase = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 1.1, 8), stoneMat);
    vBase.position.y = 0.55;
    grp.add(vBase);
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

  const boatGrp = new THREE.Group();
  const boatHull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.45, 5.2), bronzeMat);
  boatHull.position.y = 0.65;
  boatGrp.add(boatHull);
  const boatPos = {
    x: mid.cx + (layout.boatX || 0),
    z: mid.cz + canalLen * 0.25,
    dir: -1,
    minZ: mid.cz - canalLen * 0.32,
    maxZ: mid.cz + canalLen * 0.32
  };
  boatGrp.position.set(boatPos.x, 0.2, boatPos.z);
  mapGroup.add(boatGrp);
  const boatCollider = addBoxCollider(boatPos.x, boatPos.z, 3.4, 5.2, 0, 1.0, { isDungeonCollider: true });

  return {
    floodState: {
      waterMesh: waterMesh,
      waterLevel: 1.05,
      canalMinX: mid.cx - canalW * 0.5,
      canalMaxX: mid.cx + canalW * 0.5,
      canalMinZ: mid.cz - canalLen * 0.5,
      canalMaxZ: mid.cz + canalLen * 0.5,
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

function buildFireForgeOverlay(plan, base, layout) {
  const mid = plan.middleRoom;
  const mapGroup = base.mapGroup;
  const bronzeMat = new THREE.MeshLambertMaterial({ color: 0xc27832 });
  const lavaMat = new THREE.MeshBasicMaterial({ color: 0xff5a18 });

  const lavaW = Math.max(10, mid.w - 2.4);
  const pitLen = Math.max(9, mid.l - 5.0);
  const lavaMinZ = mid.cz - pitLen * 0.5;
  const lavaMaxZ = mid.cz + pitLen * 0.5;

  const lavaPit = new THREE.Mesh(new THREE.PlaneGeometry(lavaW, pitLen), lavaMat);
  lavaPit.rotation.x = -Math.PI / 2;
  lavaPit.position.set(mid.cx, 0.06, mid.cz);
  mapGroup.add(lavaPit);

  const movingPlatforms = [];
  for (let i = 0; i < 3; i++) {
    const zPos = lavaMaxZ - (i + 0.5) * (pitLen / 3);
    const pGrp = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.55, 4.4), bronzeMat);
    pGrp.add(slab);
    pGrp.position.set(mid.cx, 0.75, zPos);
    mapGroup.add(pGrp);
    const col = addBoxCollider(mid.cx, zPos, 4.6, 4.4, 0.2, 1.05, { isDungeonCollider: true });
    movingPlatforms.push({
      mesh: pGrp,
      x: mid.cx,
      y: 1.05,
      z: zPos,
      bw: 4.6,
      bd: 4.4,
      baseX: mid.cx,
      ampX: Math.max(3.2, lavaW * 0.5 - 3.6),
      speed: 0.75 + i * 0.2,
      phase: (layout.platPhase || 0) + i * 2.1,
      collider: col
    });
  }

  return {
    movingPlatforms: movingPlatforms,
    forgeState: {
      lavaMinX: mid.cx - lavaW * 0.5,
      lavaMaxX: mid.cx + lavaW * 0.5,
      lavaMinZ: lavaMinZ,
      lavaMaxZ: lavaMaxZ,
      burnCooldown: 0
    }
  };
}

function buildIceFortressOverlay(plan, base) {
  const mid = plan.middleRoom;
  const boss = plan.bossRoom;
  const mapGroup = base.mapGroup;
  const wallMat = new THREE.MeshLambertMaterial({ color: 0x293846 });
  const iceMat = new THREE.MeshBasicMaterial({ color: 0x8ef2ff, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
  const emberMat = new THREE.MeshBasicMaterial({ color: 0xff8c30 });

  const iceZones = [
    { x: mid.cx - 3.8, z: mid.cz + 1.5, r: 4.8 },
    { x: mid.cx + 3.8, z: mid.cz - 1.5, r: 4.8 },
    { x: boss.cx, z: boss.cz + 2.0, r: 6.4 }
  ];
  plan.deeperIndices.forEach(function (dIdx) {
    const ds = plan.sections[dIdx];
    iceZones.push({ x: ds.cx, z: ds.cz, r: 4.0 });
  });
  iceZones.forEach(function (iz) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(iz.r, 18), iceMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(iz.x, 0.04, iz.z);
    mapGroup.add(disc);
  });

  const brazierPts = [
    { x: mid.x0 + 3.0, z: mid.cz },
    { x: mid.x1 - 3.0, z: mid.cz },
    { x: boss.x0 + 4.5, z: boss.cz + 4.0 },
    { x: boss.x1 - 4.5, z: boss.cz - 4.0 }
  ];
  const braziers = brazierPts.map(function (bp) {
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.45, 0.9, 8), wallMat);
    bowl.position.set(bp.x, 0.45, bp.z);
    mapGroup.add(bowl);
    const fire = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), emberMat);
    fire.position.set(bp.x, 1.35, bp.z);
    mapGroup.add(fire);
    addCylinderCollider(bp.x, bp.z, 0.72, 0, 1.5, { isDungeonCollider: true });
    return { x: bp.x, z: bp.z, fire: fire };
  });

  return {
    iceState: { iceZones: iceZones, braziers: braziers, windTimer: 0, windCooldown: 0 }
  };
}

function buildSkyRuinsOverlay(plan, base, layout) {
  const mid = plan.middleRoom;
  const mapGroup = base.mapGroup;
  const goldMat = new THREE.MeshLambertMaterial({ color: 0xd4a448 });

  const movingPlatforms = [];
  [-1, 1].forEach(function (side, idx) {
    const pz = mid.cz + (idx === 0 ? 3.2 : -3.2);
    const grp = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.6, 5.0), goldMat);
    grp.add(slab);
    grp.position.set(mid.cx + side * 3.0, 1.35, pz);
    mapGroup.add(grp);
    const col = addBoxCollider(mid.cx + side * 3.0, pz, 5.0, 5.0, 0.9, 1.65, { isDungeonCollider: true });
    movingPlatforms.push({
      mesh: grp,
      x: mid.cx + side * 3.0,
      y: 1.65,
      z: pz,
      bw: 5.0,
      bd: 5.0,
      baseX: mid.cx,
      ampX: Math.max(4.0, mid.w * 0.34),
      speed: layout.platSpeed || 0.85,
      phase: idx * Math.PI,
      collider: col
    });
  });

  return {
    movingPlatforms: movingPlatforms,
    skyState: { safePos: { x: mid.cx, y: 0.2, z: mid.z1 - 2.4 } }
  };
}

function buildMirrorMazeOverlay(plan, base, layout, ctx) {
  const mid = plan.middleRoom;
  const mapGroup = base.mapGroup;
  const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xcfe8ff, emissive: 0x263858, metalness: 0.7, roughness: 0.2 });

  const doorGap = (mid.openN && mid.openN[0]) ? mid.openN[0] : [mid.cx - 3.4, mid.cx + 3.4];
  const barX = (doorGap[0] + doorGap[1]) * 0.5;
  const barW = Math.max(7.0, doorGap[1] - doorGap[0] + 1.0);
  const barrierZ = mid.z0;

  const barrier = new THREE.Mesh(new THREE.BoxGeometry(barW, 7.6, 1.2), mirrorMat);
  barrier.position.set(barX, 3.8, barrierZ);
  mapGroup.add(barrier);
  addBoxCollider(barX, barrierZ, barW, 1.2, 0, 7.6, { isDungeonCollider: true });

  const stepW = Math.min(4.8, mid.w * 0.2);
  const portalXs = [mid.cx - stepW * 1.5, mid.cx - stepW * 0.5, mid.cx + stepW * 0.5, mid.cx + stepW * 1.5];
  const mirrorPortals = portalXs.map(function (px, idx) {
    const isTrue = idx === (layout.truePortalIndex || 0);
    const frame = ctx.buildPortalArchway(isTrue ? 0xd8c6ff : 0xb8b8ff);
    frame.group.scale.setScalar(0.8);
    frame.group.position.set(px, 0, barrierZ + 2.6);
    mapGroup.add(frame.group);
    if (isTrue) {
      const clue = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), new THREE.MeshBasicMaterial({ color: 0xffd54f }));
      clue.position.set(px + 1.8, 1.35, barrierZ + 3.1);
      mapGroup.add(clue);
    }
    return { id: idx, x: px, z: barrierZ + 2.8, isTrue: isTrue, ring: frame.portalRing, cooldown: 0 };
  });

  return {
    mirrorState: {
      portals: mirrorPortals,
      barrierX: barX,
      barrierZ: barrierZ,
      resetPos: { x: mid.cx, z: mid.z1 - 3.0 }
    }
  };
}

function buildShadowRealmOverlay(plan, base) {
  const mid = plan.middleRoom;
  const mapGroup = base.mapGroup;
  const trimMat = new THREE.MeshLambertMaterial({ color: 0x3b265e });
  const unlitMat = new THREE.MeshBasicMaterial({ color: 0x452c6e });

  const pts = [
    { x: mid.x0 + 3.4, z: mid.cz - 2.5 },
    { x: mid.x1 - 3.4, z: mid.cz - 2.5 },
    { x: plan.bossRoom.cx, z: plan.bossRoom.z1 - 4.0 }
  ];
  const braziers = pts.map(function (bz, idx) {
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

  return { shadowState: { braziers: braziers, litCount: 0 } };
}

export function buildExtendedDungeonMap(def, rankSpec, layout, ctx) {
  const plan = generateMultiSectionPlan(def, rankSpec, (layout && layout.seed) || Date.now());
  const base = buildMultiSectionGeometry(plan, def, rankSpec, ctx);
  let extra = {};

  if (def.type === "flooded_temple") extra = buildFloodedOverlay(plan, base, layout);
  else if (def.type === "fire_forge") extra = buildFireForgeOverlay(plan, base, layout);
  else if (def.type === "ice_fortress") extra = buildIceFortressOverlay(plan, base);
  else if (def.type === "sky_ruins") extra = buildSkyRuinsOverlay(plan, base, layout);
  else if (def.type === "mirror_maze") extra = buildMirrorMazeOverlay(plan, base, layout, ctx);
  else if (def.type === "shadow_realm") extra = buildShadowRealmOverlay(plan, base);
  else if (def.type === "boss_tower") {
    const ascendArch = ctx.buildPortalArchway(0x5ef7ea);
    ascendArch.group.position.set(plan.bossExitPos.x, 0, plan.bossExitPos.z);
    ascendArch.group.visible = false;
    base.mapGroup.add(ascendArch.group);
    extra = { ascendArch: ascendArch, ascendPos: plan.bossExitPos };
  }

  refs.scene.add(base.mapGroup);
  return Object.assign({}, base, { plan: plan }, extra);
}

function finalizeSpawnList(spawned, rankSpec, extraMult) {
  const mult = extraMult || 1.0;
  for (let i = 0; i < spawned.length; i++) {
    const en = spawned[i];
    const hScale = en._secHpScale || 1.0;
    const dScale = en._secDmgScale || 1.0;
    en.isDungeonEnemy = true;
    en.maxHealth = Math.max(55, Math.round(en.maxHealth * rankSpec.enemyHpMult * mult * hScale));
    en.health = en.maxHealth;
    en.attackDamage = Math.max(10, Math.round(en.attackDamage * rankSpec.enemyDmgMult * (1 + (mult - 1) * 0.55) * dScale));
    en.noticeRange = 20;
    en.loseRange = 36;
    resetSingleEnemy(en);
    const sp = en.patrolPoints[0];
    en.group.position.set(sp[0], en.isFlyingEnemy ? (en.hoverBaseY || 2.0) : (en.spawnY || 0), sp[1]);
  }
  return spawned;
}

export function spawnExtendedEnemies(def, rankSpec, layout, arena, extraWaveOrFloor) {
  const plan = (arena && arena.plan) || generateMultiSectionPlan(def, rankSpec, (layout && layout.seed) || 1);
  const slots = buildDistributedSpawnSlots(plan, rankSpec);
  const spawned = [];
  function pushMob(kind, patrol, name, slot, extra) {
    const en = createDungeonMonster(kind, patrol, name);
    if (slot) {
      en._secHpScale = slot.hpScale;
      en._secDmgScale = slot.dmgScale;
    }
    if (extra) Object.assign(en, extra);
    spawned.push(en);
    return en;
  }

  const mobPairs = {
    flooded_temple: { mob: "silt_eelkin", alt: "mire_toadkin", boss: "flood_boss", mobName: "Silt-Dredger Eelkin", altName: "Mire-Bell Toadkin", bossName: "Thalassor, Tide-Crown Automaton" },
    fire_forge: { mob: "cinder_automaton", alt: "cinder_automaton", boss: "forge_boss", mobName: "Cinder-Kettle Automaton", altName: "Crucible Golem", bossName: "Ignis-Vael, Brass Kiln-Warden" },
    ice_fortress: { mob: "rime_stalker", alt: "rime_stalker", boss: "ice_boss", mobName: "Rime-Horn Stalker", altName: "Glacier Prowler", bossName: "Glacier Warden Skarveth" },
    sky_ruins: { mob: "aether_seraphon", alt: "aether_seraphon", boss: "sky_boss", mobName: "Aether-Plume Seraphon", altName: "Gale Seraphon", bossName: "Solarius, Sky-Archon" },
    mirror_maze: { mob: "prism_harrier", alt: "prism_harrier", boss: "mirror_boss", mobName: "Prism-Backed Harrier", altName: "Glass-Mask Harrier", bossName: "Refracted Arbiter Nyxar" },
    shadow_realm: { mob: "umbral_husk", alt: "umbral_husk", boss: "shadow_boss", mobName: "Umbral Husk-Bearer", altName: "Echoing Husk-Bearer", bossName: "Vesper-Mirage, Empty Mirror", shieldBoss: true }
  };

  const mp = mobPairs[def.type];
  if (mp) {
    slots.entrance.forEach(function (sl) { pushMob(mp.mob, sl.patrol, mp.mobName, sl); });
    slots.branches.forEach(function (sl) { pushMob(mp.alt, sl.patrol, mp.altName, sl); });
    slots.middle.forEach(function (sl, i) { pushMob(i % 2 === 0 ? mp.mob : mp.alt, sl.patrol, i % 2 === 0 ? mp.mobName : mp.altName, sl); });
    slots.deeper.forEach(function (sl, i) { pushMob(i % 2 === 0 ? mp.alt : mp.mob, sl.patrol, i % 2 === 0 ? mp.altName : mp.mobName, sl); });
    if (slots.boss) {
      pushMob(mp.boss, slots.boss.patrol, mp.bossName, slots.boss, mp.shieldBoss ? { bossShadowShielded: true } : null);
    }
    slots.bossEscorts.forEach(function (sl) { pushMob(mp.mob, sl.patrol, mp.mobName, sl); });
    return finalizeSpawnList(spawned, rankSpec, 1.0);
  }

  if (def.type === "boss_tower") {
    const floorNum = Math.max(1, extraWaveOrFloor || 1);
    const mult = 0.72 + floorNum * 0.14;
    slots.entrance.forEach(function (sl) { pushMob("rift_legionnaire", sl.patrol, "Tower Gatekeeper", sl); });
    slots.branches.forEach(function (sl) { pushMob("pillar_herald", sl.patrol, "Pillar-Bound Herald", sl); });
    slots.middle.forEach(function (sl, i) { pushMob(i % 2 === 0 ? "rift_legionnaire" : "pillar_herald", sl.patrol, i % 2 === 0 ? "Rift-Forged Legionnaire" : "Pillar-Bound Herald", sl); });
    slots.deeper.forEach(function (sl) { pushMob("rift_legionnaire", sl.patrol, "Tower Vanguard", sl); });
    if (floorNum % 5 === 0) {
      pushMob("astral_boss", slots.boss.patrol, "Voryn, the Astral Bell-Ringer (Fl." + floorNum + ")", slots.boss);
      slots.bossEscorts.forEach(function (sl) { pushMob("rift_legionnaire", sl.patrol, "Tower Phalanx", sl); });
    } else {
      pushMob("rift_legionnaire", slots.boss.patrol, "Floor Warden (Fl." + floorNum + ")", slots.boss);
      pushMob("pillar_herald", [[plan.bossRoom.cx - 5, plan.bossRoom.cz], [plan.bossRoom.cx + 5, plan.bossRoom.cz]], "Sanctum Herald", null);
    }
    return finalizeSpawnList(spawned, rankSpec, mult);
  }

  // Endless Trial wave spawning inside the Coliseum bossRoom
  const br = plan.bossRoom;
  const wave = Math.max(1, extraWaveOrFloor || 1);
  const wMult = 0.68 + wave * 0.18;
  const pool = ["skeleton", "silt_crawler", "silt_eelkin", "cinder_automaton", "rime_stalker", "aether_seraphon", "prism_harrier", "umbral_husk", "rift_legionnaire"];
  const count = Math.min(8, 2 + wave);
  for (let i = 0; i < count; i++) {
    const px = br.cx + ((i % 3) - 1) * 7.5;
    const pz = br.cz - 4.0 + Math.floor(i / 3) * 7.5;
    const kind = pool[(wave + i) % pool.length];
    if (kind === "skeleton") spawned.push(createSkeletonEnemy([[px, pz], [px + 3, pz + 3]], "Wave Skeleton", "skeleton_warrior"));
    else if (kind === "silt_crawler") spawned.push(createSpiderCaveEnemy([[px, pz], [px - 3, pz + 3]], "Wave Silt-Crawler", "silt_crawler"));
    else spawned.push(createDungeonMonster(kind, [[px, pz], [px + 3, pz]], null));
  }
  if (wave % 3 === 0) {
    const bossPool = ["flood_boss", "forge_boss", "ice_boss", "astral_boss"];
    const bKind = bossPool[Math.floor(wave / 3 - 1) % bossPool.length];
    spawned.push(createDungeonMonster(bKind, [[br.cx, br.cz - 4], [br.cx - 4, br.cz + 2]], null));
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
  const disposedTex = typeof Set === "function" ? new Set() : null;
  function disposeMat(mat) {
    if (!mat) return;
    if (mat.map && typeof mat.map.dispose === "function") {
      if (!disposedTex || !disposedTex.has(mat.map)) {
        if (disposedTex) disposedTex.add(mat.map);
        mat.map.dispose();
      }
    }
    if (typeof mat.dispose === "function") mat.dispose();
  }
  rootObj.traverse(function (node) {
    if (node.geometry && typeof node.geometry.dispose === "function") {
      node.geometry.dispose();
    }
    if (node.material) {
      if (Array.isArray(node.material)) {
        for (let i = 0; i < node.material.length; i++) {
          disposeMat(node.material[i]);
        }
      } else {
        disposeMat(node.material);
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
  const foes = spawnExtendedEnemies(active.def, rankSpec, active.layout, active, nextWave);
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

  const arena = buildExtendedDungeonMap(active.def, rankSpec, { seed: Date.now() ^ (nextFloor * 7919) }, ctx);
  const foes = spawnExtendedEnemies(active.def, rankSpec, active.layout, arena, nextFloor);
  refs.enemies = foes;

  active.towerFloor = nextFloor;
  active.plan = arena.plan;
  active.mapGroup = arena.mapGroup;
  active.exitArch = arena.exitArch;
  active.exitPos = arena.exitPos;
  active.bossExitArch = arena.bossExitArch || null;
  active.bossExitPos = arena.bossExitPos || null;
  active.saveCrystal = arena.saveCrystal;
  active.savePos = arena.savePos;
  active.checkpointCrystal = arena.checkpointCrystal || null;
  active.checkpointPos = arena.checkpointPos || null;
  active.floorPickups = arena.floorPickups || [];
  active.dungeonChests = arena.dungeonChests || [];
  active.cryptTraps = arena.cryptTraps || [];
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
        const cx = (fs.canalMinX + fs.canalMaxX) * 0.5;
        const cz = (fs.canalMinZ + fs.canalMaxZ) * 0.5;
        const cLen = fs.canalMaxZ - fs.canalMinZ;
        fs.sunkenBridge.visible = true;
        fs.sunkenBridge.position.set(cx, 0.15, cz);
        fs.bridgeCollider = addBoxCollider(cx, cz, 5.6, cLen, -0.2, 0.35, { isDungeonCollider: true });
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
      refs.playerGroup.position.set(ms.barrierX || 0, 0.1, ms.barrierZ - 3.6);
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
    } else if (
      !fs.drained &&
      pPos.x >= fs.canalMinX && pPos.x <= fs.canalMaxX &&
      pPos.z >= fs.canalMinZ && pPos.z <= fs.canalMaxZ &&
      pPos.y <= 0.45
    ) {
      gameState.swimActive = true;
    }
  }

  if (active.forgeState && pPos) {
    const fg = active.forgeState;
    fg.burnCooldown = Math.max(0, fg.burnCooldown - dt);
    if (
      pPos.x >= fg.lavaMinX && pPos.x <= fg.lavaMaxX &&
      pPos.z >= fg.lavaMinZ && pPos.z <= fg.lavaMaxZ &&
      pPos.y < 0.75
    ) {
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
