// ============================================================================
// ORIGINAL DUNGEON MONSTERS & BOSSES (/client/js/dungeonMonsters.js)
// Builds all procedural Three.js rigs for Dungeons #3 through #10:
// Eelkin, Toadkin, Cinder-Kettle, Rime-Horn, Seraphon, Prism Harrier,
// Umbral Husk, Pillar Herald, Rift Legionnaire + Thalassor, Voryn & Wardens.
// ============================================================================
import { CONFIG } from "./config.js";
import { refs } from "./state.js";

const MONSTER_SPECS = {
  silt_eelkin: { name: "Silt-Dredger Eelkin", armor: 0x245e58, trim: 0xc99c42, glow: 0x45f5e6, hp: 145, dmg: 22, spd: 5.8, pat: 2.8, rng: 3.1, stk: 3.6, windup: 0.48, scale: 1.0, shape: "aquatic" },
  mire_toadkin: { name: "Mire-Bell Toadkin", armor: 0x3b4d32, trim: 0xc29542, glow: 0xffb84d, hp: 185, dmg: 26, spd: 4.8, pat: 2.2, rng: 2.9, stk: 3.5, windup: 0.58, scale: 1.15, shape: "bell_toad" },
  cinder_automaton: { name: "Cinder-Kettle Automaton", armor: 0x2b2422, trim: 0xb87638, glow: 0xff5a1f, hp: 205, dmg: 30, spd: 4.9, pat: 2.3, rng: 3.0, stk: 3.6, windup: 0.6, scale: 1.18, shape: "furnace" },
  rime_stalker: { name: "Rime-Horn Stalker", armor: 0xcce8f5, trim: 0x4b748f, glow: 0x62f4ff, hp: 165, dmg: 26, spd: 6.8, pat: 3.0, rng: 2.7, stk: 3.2, windup: 0.42, scale: 1.02, shape: "antler" },
  aether_seraphon: { name: "Aether-Plume Seraphon", armor: 0xc89a42, trim: 0xe8e2d0, glow: 0x62e6ff, hp: 160, dmg: 24, spd: 6.4, pat: 3.2, rng: 14.0, stk: 3.4, windup: 0.54, scale: 1.05, shape: "flying_bird", flying: true },
  prism_harrier: { name: "Prism-Backed Harrier", armor: 0x2a2d3a, trim: 0xd8e6f5, glow: 0xc078ff, hp: 155, dmg: 28, spd: 7.2, pat: 3.1, rng: 2.7, stk: 3.3, windup: 0.4, scale: 1.0, shape: "mirror" },
  umbral_husk: { name: "Umbral Husk-Bearer", armor: 0x2a2430, trim: 0x6c528f, glow: 0xb47aff, hp: 185, dmg: 28, spd: 6.2, pat: 2.7, rng: 2.9, stk: 3.5, windup: 0.48, scale: 1.04, shape: "mimic", copycat: true },
  pillar_herald: { name: "Pillar-Bound Herald", armor: 0xa68c64, trim: 0xd4a448, glow: 0xffe066, hp: 165, dmg: 26, spd: 5.4, pat: 2.6, rng: 12.0, stk: 3.4, windup: 0.56, scale: 1.05, shape: "herald", flying: true },
  rift_legionnaire: { name: "Rift-Forged Legionnaire", armor: 0x7a3428, trim: 0xd9a438, glow: 0xff9248, hp: 230, dmg: 32, spd: 5.5, pat: 2.5, rng: 3.4, stk: 3.9, windup: 0.52, scale: 1.12, shape: "phalanx" },
  flood_boss: { name: "Thalassor, Tide-Crown Automaton", armor: 0x265c59, trim: 0xc99c42, glow: 0x45f5e6, hp: 460, dmg: 35, spd: 5.3, pat: 2.5, rng: 3.8, stk: 4.5, windup: 0.62, scale: 1.54, boss: true, shape: "aquatic" },
  forge_boss: { name: "Ignis-Vael, Brass Kiln-Warden", armor: 0x2b1d1a, trim: 0xc97b32, glow: 0xff5a18, hp: 490, dmg: 38, spd: 5.1, pat: 2.4, rng: 3.8, stk: 4.5, windup: 0.66, scale: 1.56, boss: true, shape: "furnace" },
  ice_boss: { name: "Glacier Warden Skarveth", armor: 0xaedcf0, trim: 0x3b637a, glow: 0x5ef7ea, hp: 480, dmg: 36, spd: 5.9, pat: 2.6, rng: 3.6, stk: 4.4, windup: 0.58, scale: 1.52, boss: true, shape: "antler" },
  sky_boss: { name: "Solarius, Sky-Archon", armor: 0xd4a448, trim: 0xf4f0e4, glow: 0x62e6ff, hp: 500, dmg: 36, spd: 6.4, pat: 2.9, rng: 3.8, stk: 4.5, windup: 0.56, scale: 1.48, boss: true, flying: true, shape: "flying_bird" },
  mirror_boss: { name: "Refracted Arbiter Nyxar", armor: 0x242838, trim: 0xe6f2ff, glow: 0xb884ff, hp: 510, dmg: 37, spd: 6.6, pat: 2.8, rng: 3.6, stk: 4.4, windup: 0.54, scale: 1.48, boss: true, shape: "mirror" },
  shadow_boss: { name: "Vesper-Mirage, Empty Mirror", armor: 0x1b1526, trim: 0x7642b8, glow: 0xc05cff, hp: 530, dmg: 38, spd: 6.4, pat: 2.7, rng: 3.6, stk: 4.4, windup: 0.54, scale: 1.46, boss: true, copycat: true, shape: "mimic" },
  astral_boss: { name: "Voryn, the Astral Bell-Ringer", armor: 0xeae4d6, trim: 0xd9a438, glow: 0xffe066, hp: 600, dmg: 42, spd: 6.3, pat: 2.8, rng: 4.0, stk: 4.7, windup: 0.56, scale: 1.58, boss: true, shape: "astral" }
};

export function createDungeonMonsterByKind(kind, customPatrol, customName, makeHudFn) {
  const spec = MONSTER_SPECS[kind] || MONSTER_SPECS.silt_eelkin;
  const isBossActor = Boolean(spec.boss);
  const scale = spec.scale || 1.0;

  const group = new THREE.Group();
  const armorMat = new THREE.MeshLambertMaterial({ color: spec.armor });
  const trimMat = new THREE.MeshLambertMaterial({ color: spec.trim });
  const glowMat = new THREE.MeshBasicMaterial({ color: spec.glow });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: spec.trim,
    emissive: 0x000000,
    roughness: 0.35
  });

  const flashableMeshes = [];
  function trackMesh(mesh) {
    mesh.material = mesh.material.clone();
    mesh.userData.baseEmissive = mesh.material.emissive ? mesh.material.emissive.clone() : new THREE.Color(0x000000);
    flashableMeshes.push(mesh);
    return mesh;
  }

  const bodyPivot = new THREE.Group();
  bodyPivot.scale.setScalar(scale);
  group.add(bodyPivot);

  const torsoW = spec.shape === "bell_toad" || spec.shape === "furnace" ? 1.04 : 0.84;
  const torso = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(torsoW, 1.02, 0.56), armorMat));
  torso.position.y = 1.42;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(isBossActor ? 0.24 : 0.17, 0), glowMat);
  core.position.set(0, 1.46, 0.31);
  bodyPivot.add(core);

  // Shape-specific authentic silhouettes
  if (spec.shape === "aquatic") {
    [-0.12, 0.12].forEach(function (fz, idx) {
      const fin = trackMesh(new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 4), glowMat));
      fin.position.set(0, 1.55 - idx * 0.25, -0.36);
      fin.rotation.x = -Math.PI * 0.42;
      bodyPivot.add(fin);
    });
  } else if (spec.shape === "bell_toad") {
    const bell = trackMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.58, 10), trimMat));
    bell.position.set(0, 1.65, -0.38);
    bodyPivot.add(bell);
  } else if (spec.shape === "furnace") {
    [-0.48, 0.48].forEach(function (cx) {
      const chimney = trackMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.48, 8), trimMat));
      chimney.position.set(cx, 2.05, -0.1);
      bodyPivot.add(chimney);
    });
  } else if (spec.shape === "antler") {
    [-0.22, 0.22].forEach(function (ax) {
      const horn = trackMesh(new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.62, 5), glowMat));
      horn.position.set(ax, 2.38, 0);
      horn.rotation.z = ax > 0 ? -0.45 : 0.45;
      bodyPivot.add(horn);
    });
  } else if (spec.shape === "flying_bird") {
    [-0.85, 0.85].forEach(function (wx) {
      const wing = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.12, 0.42), trimMat));
      wing.position.set(wx, 1.62, -0.1);
      wing.rotation.z = wx > 0 ? 0.22 : -0.22;
      bodyPivot.add(wing);
    });
  } else if (spec.shape === "mirror") {
    for (let s = 0; s < 4; s++) {
      const ang = (s / 4) * Math.PI * 2 + 0.4;
      const shard = trackMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), trimMat));
      shard.position.set(Math.cos(ang) * 0.72, 1.48 + (s % 2) * 0.22, Math.sin(ang) * 0.72);
      bodyPivot.add(shard);
    }
  } else if (spec.shape === "astral") {
    for (let r = 0; r < 3; r++) {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.32 + r * 0.16, 0.03, 6, 18), glowMat);
      halo.position.set(0, 2.28, -0.08);
      halo.rotation.x = r * 0.55;
      bodyPivot.add(halo);
    }
  } else if (spec.shape === "herald") {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.04, 6, 16), glowMat);
    ring.position.set(0, 1.45, 0);
    bodyPivot.add(ring);
  }

  // Head / Mask
  const head = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.46), armorMat));
  head.position.y = 2.18;
  head.castShadow = true;
  bodyPivot.add(head);

  const eyeBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.08), glowMat);
  eyeBar.position.set(0, 2.2, 0.24);
  bodyPivot.add(eyeBar);

  // Arms & Weapon / Shield
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.6, 1.65, 0);
  const laMesh = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.24), armorMat));
  laMesh.position.y = -0.34;
  leftArm.add(laMesh);
  if (spec.shape === "phalanx") {
    const shield = trackMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.1, 14), trimMat));
    shield.rotation.x = Math.PI / 2;
    shield.position.set(-0.18, -0.36, 0.28);
    leftArm.add(shield);
  }
  bodyPivot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.6, 1.65, 0);
  const raMesh = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.24), armorMat));
  raMesh.position.y = -0.34;
  rightArm.add(raMesh);

  const wGrp = new THREE.Group();
  wGrp.position.set(0, -0.66, 0.08);
  wGrp.rotation.x = Math.PI * 0.42;
  const shaft = trackMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.15, 6), trimMat));
  shaft.position.y = 0.52;
  wGrp.add(shaft);
  const blade = trackMesh(new THREE.Mesh(
    new THREE.BoxGeometry(isBossActor ? 0.24 : 0.14, isBossActor ? 0.92 : 0.65, 0.24),
    bladeMat
  ));
  blade.position.y = isBossActor ? 1.15 : 0.9;
  wGrp.add(blade);
  rightArm.add(wGrp);
  bodyPivot.add(rightArm);

  function makeLeg(lx) {
    const lp = new THREE.Group();
    lp.position.set(lx, 0.9, 0);
    const lm = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.88, 0.28), armorMat));
    lm.position.y = -0.44;
    lp.add(lm);
    bodyPivot.add(lp);
    return lp;
  }
  const leftLeg = makeLeg(-0.22);
  const rightLeg = makeLeg(0.22);

  let slamRing = null;
  if (isBossActor) {
    slamRing = new THREE.Mesh(
      new THREE.RingGeometry(1.3, 6.2, 28),
      new THREE.MeshBasicMaterial({ color: spec.glow, side: THREE.DoubleSide, transparent: true, opacity: 0 })
    );
    slamRing.rotation.x = -Math.PI / 2;
    slamRing.position.y = 0.12;
    slamRing.visible = false;
    group.add(slamRing);
  }

  refs.scene.add(group);
  const label = customName || spec.name;

  return {
    type: kind,
    isBoss: false,
    isDungeonBoss: isBossActor,
    isFlyingEnemy: Boolean(spec.flying),
    hoverBaseY: spec.flying ? (isBossActor ? 1.45 : 2.15) : 0,
    copiesPlayerWeapon: Boolean(spec.copycat),
    hasFrontShield: spec.shape === "phalanx",
    name: label,
    group: group,
    radius: CONFIG.enemyRadius * scale,
    height: CONFIG.enemyHeight * scale,
    headOffsetY: 2.38 * scale,
    headRadius: 0.36 * scale,
    maxHealth: spec.hp,
    health: spec.hp,
    patrolSpeed: spec.pat,
    chaseSpeed: spec.spd,
    attackRange: spec.rng,
    strikeRange: spec.stk,
    attackDamage: spec.dmg,
    windupDuration: spec.windup,
    recoverDuration: isBossActor ? 0.78 : 0.66,
    staggerThreshold: isBossActor ? 3 : 2,
    noticeRange: 26,
    loseRange: 50,
    bossSlamCooldown: 4.2,
    bossBoltCooldown: spec.flying ? 2.1 : 3.4,
    bossChargeCooldown: 5.8,
    bossPhase: 1,
    isSlamWindup: false,
    isChargeWindup: false,
    state: "PATROL",
    stateTimer: 0,
    patrolPoints: customPatrol || [[0, -10], [4, -10]],
    patrolIndex: 1,
    patrolWaitTimer: 0.4,
    loseTargetTimer: 0,
    hitFlashTimer: 0,
    lightHitsTaken: 0,
    attackDidHit: false,
    alertTimer: 0,
    animTime: 0,
    hud: (!isBossActor && typeof makeHudFn === "function") ? makeHudFn(label) : null,
    parts: {
      bodyPivot: bodyPivot,
      leftArm: leftArm,
      rightArm: rightArm,
      leftLeg: leftLeg,
      rightLeg: rightLeg,
      telegraphMesh: blade,
      slamRing: slamRing,
      flashableMeshes: flashableMeshes,
      velocity: new THREE.Vector3(0, 0, 0)
    }
  };
}
