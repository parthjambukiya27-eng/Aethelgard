// ============================================================================
// ENEMIES (GUARDIAN, ARCHER, OBSIDIAN BRUTE, SHADOW STALKER & FINAL BOSS)
// ============================================================================
import { CONFIG } from "./config.js";
import { gameState, refs, addCollectedMaterial } from "./state.js";
import { SoundFX } from "./audio.js";
import { getTerrainHeight, resolveEntityCollisions, isNightTime } from "./world.js";
import { spawnImpactSparks, showCombatToast, triggerCameraShake, spawnFloatingDamage, triggerHitStop } from "./effects.js";
import { spawnArrowProjectile, damagePlayer } from "./player.js";
import { openEndingScreen, triggerCheckpointSave } from "./worldLife.js";
import { getNightEnemyMultipliers, recordStoryEnemyDefeat } from "./modes.js";
import { awardEchoFromEnemyDefeat } from "./oath.js";
import { onSecretNightBossDefeated } from "./secrets.js";
import { createDungeonMonsterByKind } from "./dungeonMonsters.js";

export function createEnemyHUDElement(name) {
  const layer = document.getElementById("enemy-hud-layer");
  if (!layer) return null;

  const wrapper = document.createElement("div");
  wrapper.className = "enemy-hud-item hidden";

  const alertEl = document.createElement("div");
  alertEl.className = "enemy-alert";

  const nameEl = document.createElement("div");
  nameEl.className = "enemy-name";
  nameEl.textContent = name;

  const track = document.createElement("div");
  track.className = "enemy-bar-track";

  const fill = document.createElement("div");
  fill.className = "enemy-health-fill";

  track.appendChild(fill);
  wrapper.appendChild(alertEl);
  wrapper.appendChild(nameEl);
  wrapper.appendChild(track);
  layer.appendChild(wrapper);

  return { wrapper: wrapper, alertEl: alertEl, fill: fill };
}

export function createGuardianEnemy(customPatrol, customName, variant) {
  const v = variant || "guardian";
  const isBrute = v === "brute";
  const isStalker = v === "stalker";
  const isBoss = v === "boss";

  const scale = isBoss ? 1.55 : (isBrute ? 1.28 : (isStalker ? 0.98 : 1.0));
  const group = new THREE.Group();

  const armorHex = isBoss ? 0x1e1924 : (isBrute ? 0x262129 : (isStalker ? 0x241d38 : 0x3b3842));
  const trimHex = isBoss ? 0xd9a438 : (isBrute ? 0x8f281c : (isStalker ? 0x62369c : 0x9c7238));
  const eyeHex = isBoss ? 0xffbb33 : (isStalker ? 0xc05cff : 0xff4028);
  const coreHex = isBoss ? 0xff3b1f : (isBrute ? 0xff5a1f : (isStalker ? 0x9b3dff : 0xff5522));

  const armorMat = new THREE.MeshLambertMaterial({ color: armorHex });
  const darkIronMat = new THREE.MeshLambertMaterial({ color: 0x1b1920 });
  const trimMat = new THREE.MeshLambertMaterial({ color: trimHex });
  const eyeMat = new THREE.MeshBasicMaterial({ color: eyeHex });
  const coreMat = new THREE.MeshStandardMaterial({
    color: coreHex,
    emissive: coreHex,
    emissiveIntensity: isBoss ? 1.35 : 0.9,
    roughness: 0.3
  });
  const weaponMat = new THREE.MeshStandardMaterial({
    color: isBoss ? 0xffe099 : (isStalker ? 0xb48cff : 0x8f949e),
    metalness: 0.7,
    roughness: 0.3,
    emissive: 0x000000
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

  const torso = trackMesh(new THREE.Mesh(
    new THREE.BoxGeometry(isBrute || isBoss ? 1.04 : 0.88, 1.0, 0.56),
    armorMat
  ));
  torso.position.y = 1.42;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(isBoss ? 0.24 : 0.18, 0), coreMat);
  core.position.set(0, 1.48, 0.3);
  bodyPivot.add(core);

  if (isBoss || isStalker) {
    const cape = trackMesh(new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 1.35, 0.08),
      new THREE.MeshLambertMaterial({ color: isBoss ? 0x6e141a : 0x201533 })
    ));
    cape.position.set(0, 1.25, -0.34);
    cape.rotation.x = 0.14;
    cape.castShadow = true;
    bodyPivot.add(cape);
  }

  [-0.6, 0.6].forEach(function (sx) {
    const pauldron = trackMesh(new THREE.Mesh(
      new THREE.BoxGeometry(isBrute || isBoss ? 0.44 : 0.36, 0.32, 0.54),
      trimMat
    ));
    pauldron.position.set(sx, 1.84, 0);
    pauldron.castShadow = true;
    bodyPivot.add(pauldron);
    if (isBrute || isBoss) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.32, 5), darkIronMat);
      spike.position.set(sx * 1.08, 2.1, 0);
      spike.rotation.z = sx > 0 ? -0.35 : 0.35;
      bodyPivot.add(spike);
    }
  });

  const head = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.46), darkIronMat));
  head.position.y = 2.16;
  head.castShadow = true;
  bodyPivot.add(head);

  if (isBoss) {
    // Sovereign Crown spikes
    for (let c = 0; c < 5; c++) {
      const ang = (c / 5) * Math.PI * 2;
      const crownSpike = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.36, 4), trimMat);
      crownSpike.position.set(Math.sin(ang) * 0.2, 2.54, Math.cos(ang) * 0.2);
      bodyPivot.add(crownSpike);
    }
  } else {
    [-0.18, 0.18].forEach(function (hx) {
      const horn = trackMesh(new THREE.Mesh(new THREE.ConeGeometry(0.08, isBrute ? 0.46 : 0.34, 6), trimMat));
      horn.position.set(hx, 2.48, 0);
      horn.rotation.z = hx > 0 ? -0.3 : 0.3;
      bodyPivot.add(horn);
    });
  }

  [-0.1, 0.1].forEach(function (ex) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.045, 0.05), eyeMat);
    eye.position.set(ex, 2.18, 0.24);
    bodyPivot.add(eye);
  });

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.64, 1.75, 0);
  const leftArmMesh = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.78, 0.24), armorMat));
  leftArmMesh.position.y = -0.36;
  leftArmMesh.castShadow = true;
  leftArm.add(leftArmMesh);
  if (isStalker) {
    const leftDagger = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.04), weaponMat));
    leftDagger.position.set(0, -0.72, 0.25);
    leftDagger.rotation.x = Math.PI * 0.42;
    leftArm.add(leftDagger);
  }
  bodyPivot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.64, 1.75, 0);
  const rightArmMesh = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.78, 0.24), armorMat));
  rightArmMesh.position.y = -0.36;
  rightArmMesh.castShadow = true;
  rightArm.add(rightArmMesh);

  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -0.72, 0.08);
  weaponGroup.rotation.x = Math.PI * 0.45;
  const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, isBoss ? 1.85 : 1.45, 8), darkIronMat);
  haft.position.y = 0.42;
  haft.castShadow = true;
  weaponGroup.add(haft);

  let mainBlade;
  if (isBrute) {
    mainBlade = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.56), weaponMat));
    mainBlade.position.set(0, 1.05, 0.04);
  } else if (isBoss) {
    mainBlade = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.45, 0.26), weaponMat));
    mainBlade.position.set(0, 1.15, 0.04);
  } else if (isStalker) {
    mainBlade = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.78, 0.08), weaponMat));
    mainBlade.position.set(0, 0.78, 0.04);
  } else {
    mainBlade = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.42), weaponMat));
    mainBlade.position.set(0, 0.96, 0.16);
  }
  mainBlade.castShadow = true;
  weaponGroup.add(mainBlade);
  rightArm.add(weaponGroup);
  bodyPivot.add(rightArm);

  function makeLeg(sx) {
    const legPivot = new THREE.Group();
    legPivot.position.set(sx, 0.92, 0);
    const legMesh = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.9, 0.32), darkIronMat));
    legMesh.position.y = -0.45;
    legMesh.castShadow = true;
    legPivot.add(legMesh);
    bodyPivot.add(legPivot);
    return legPivot;
  }
  const leftLeg = makeLeg(-0.24);
  const rightLeg = makeLeg(0.24);

  // Boss shockwave ring telegraph
  let slamRing = null;
  if (isBoss) {
    slamRing = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 5.8, 32),
      new THREE.MeshBasicMaterial({ color: 0xff5226, side: THREE.DoubleSide, transparent: true, opacity: 0.0 })
    );
    slamRing.rotation.x = -Math.PI / 2;
    slamRing.position.y = 0.12;
    slamRing.visible = false;
    group.add(slamRing);
  }

  refs.scene.add(group);

  const maxHp = isBoss ? 480 : (isBrute ? 210 : (isStalker ? 145 : CONFIG.enemyMaxHealth));
  return {
    type: v,
    isBoss: isBoss,
    name: customName || (isBoss ? "Malakor, Iron Sovereign" : (isBrute ? "Obsidian Brute" : (isStalker ? "Shadow Stalker" : "Ancient Guardian"))),
    group: group,
    radius: CONFIG.enemyRadius * scale,
    height: CONFIG.enemyHeight * scale,
    headOffsetY: 2.18 * scale,
    headRadius: 0.35 * scale,
    maxHealth: maxHp,
    health: maxHp,
    patrolSpeed: isStalker ? 3.1 : (isBrute ? 2.0 : CONFIG.enemyPatrolSpeed),
    chaseSpeed: isStalker ? 6.9 : (isBoss ? 5.6 : (isBrute ? 4.7 : CONFIG.enemyChaseSpeed)),
    attackRange: isBoss ? 3.6 : (isBrute ? 3.1 : (isStalker ? 2.3 : CONFIG.enemyAttackRange)),
    strikeRange: isBoss ? 4.3 : (isBrute ? 3.6 : (isStalker ? 2.8 : CONFIG.enemyAttackStrikeRange)),
    attackDamage: isBoss ? 36 : (isBrute ? 32 : (isStalker ? 24 : CONFIG.enemyAttackDamage)),
    windupDuration: isStalker ? 0.38 : (isBrute ? 0.78 : (isBoss ? 0.64 : 0.56)),
    recoverDuration: isStalker ? 0.52 : (isBrute ? 0.90 : 0.72),
    staggerThreshold: isBoss ? 4 : (isBrute ? 3 : 2),
    noticeRange: isBoss ? 24.0 : CONFIG.enemyNoticeRange,
    loseRange: isBoss ? 36.0 : CONFIG.enemyLoseRange,
    homeRadius: isBoss ? 48.0 : 34.0,
    bossSlamCooldown: 4.5,
    bossBoltCooldown: 3.5,
    bossChargeCooldown: 6.0,
    bossPhase: 1,
    isSlamWindup: false,
    isChargeWindup: false,
    state: "PATROL",
    stateTimer: 0,
    patrolPoints: customPatrol || [
      [0, -28],
      [12, -28],
      [4, -36],
      [-12, -29]
    ],
    patrolIndex: 1,
    patrolWaitTimer: 0.5,
    loseTargetTimer: 0,
    hitFlashTimer: 0,
    lightHitsTaken: 0,
    attackDidHit: false,
    alertTimer: 0,
    animTime: 0,
    hud: isBoss ? null : createEnemyHUDElement(customName || (isBrute ? "Obsidian Brute" : (isStalker ? "Shadow Stalker" : "Ancient Guardian"))),
    parts: {
      bodyPivot: bodyPivot,
      leftArm: leftArm,
      rightArm: rightArm,
      leftLeg: leftLeg,
      rightLeg: rightLeg,
      telegraphMesh: mainBlade,
      slamRing: slamRing,
      flashableMeshes: flashableMeshes,
      velocity: new THREE.Vector3(0, 0, 0)
    }
  };
}

export function createArcherEnemy(customPatrol, customName) {
  const group = new THREE.Group();

  const cloakMat = new THREE.MeshLambertMaterial({ color: 0x24473b });
  const leatherMat = new THREE.MeshLambertMaterial({ color: 0x3a2b24 });
  const bowMat = new THREE.MeshLambertMaterial({ color: 0x5d3920 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xd06bff });
  const bowTipMat = new THREE.MeshStandardMaterial({
    color: 0xe39cff,
    emissive: 0x000000,
    roughness: 0.3
  });

  const flashableMeshes = [];
  function trackMesh(mesh) {
    mesh.material = mesh.material.clone();
    mesh.userData.baseEmissive = mesh.material.emissive ? mesh.material.emissive.clone() : new THREE.Color(0x000000);
    flashableMeshes.push(mesh);
    return mesh;
  }

  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const torso = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.38), leatherMat));
  torso.position.y = 1.16;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const cape = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.9, 0.08), cloakMat));
  cape.position.set(0, 1.05, -0.22);
  cape.rotation.x = 0.12;
  cape.castShadow = true;
  bodyPivot.add(cape);

  const head = trackMesh(new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), leatherMat));
  head.position.y = 1.76;
  head.castShadow = true;
  bodyPivot.add(head);

  const hood = trackMesh(new THREE.Mesh(
    new THREE.SphereGeometry(0.27, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65),
    cloakMat
  ));
  hood.position.y = 1.78;
  hood.rotation.x = -0.25;
  hood.castShadow = true;
  bodyPivot.add(hood);

  [-0.08, 0.08].forEach(function (ex) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.03, 0.04), eyeMat);
    eye.position.set(ex, 1.76, 0.22);
    bodyPivot.add(eye);
  });

  // Left Arm + Enemy Bow
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.42, 1.44, 0);
  const leftArmMesh = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.6, 0.18), cloakMat));
  leftArmMesh.position.y = -0.28;
  leftArmMesh.castShadow = true;
  leftArm.add(leftArmMesh);

  const enemyBow = new THREE.Group();
  enemyBow.position.set(-0.04, -0.54, 0.12);
  const eLimbTop = trackMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.54, 6), bowMat));
  eLimbTop.position.set(0, 0.25, -0.06);
  eLimbTop.rotation.x = -0.32;
  enemyBow.add(eLimbTop);
  const eLimbBot = trackMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.54, 6), bowMat));
  eLimbBot.position.set(0, -0.25, -0.06);
  eLimbBot.rotation.x = 0.32;
  enemyBow.add(eLimbBot);
  const telegraphArrow = trackMesh(new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 6), bowTipMat));
  telegraphArrow.rotation.x = Math.PI / 2;
  telegraphArrow.position.set(0.05, 0.04, 0.32);
  enemyBow.add(telegraphArrow);
  leftArm.add(enemyBow);
  bodyPivot.add(leftArm);

  // Right Arm
  const rightArm = new THREE.Group();
  rightArm.position.set(0.42, 1.44, 0);
  const rightArmMesh = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.6, 0.18), cloakMat));
  rightArmMesh.position.y = -0.28;
  rightArmMesh.castShadow = true;
  rightArm.add(rightArmMesh);
  bodyPivot.add(rightArm);

  function makeLeg(sx) {
    const legPivot = new THREE.Group();
    legPivot.position.set(sx, 0.78, 0);
    const legMesh = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.76, 0.22), leatherMat));
    legMesh.position.y = -0.38;
    legMesh.castShadow = true;
    legPivot.add(legMesh);
    bodyPivot.add(legPivot);
    return legPivot;
  }
  const leftLeg = makeLeg(-0.16);
  const rightLeg = makeLeg(0.16);

  refs.scene.add(group);

  return {
    type: "archer",
    name: customName || "Ancient Archer",
    group: group,
    radius: CONFIG.archerRadius,
    height: CONFIG.archerHeight,
    headOffsetY: 1.78,
    headRadius: 0.28,
    maxHealth: CONFIG.archerMaxHealth,
    health: CONFIG.archerMaxHealth,
    state: "PATROL",
    stateTimer: 0,
    patrolPoints: customPatrol || [
      [18, -28],
      [22, -35],
      [13, -36]
    ],
    homeRadius: 36.0,
    patrolIndex: 1,
    patrolWaitTimer: 0.6,
    loseTargetTimer: 0,
    hitFlashTimer: 0,
    lightHitsTaken: 0,
    attackDidHit: false,
    alertTimer: 0,
    animTime: 0,
    hud: createEnemyHUDElement(customName || "Ancient Archer"),
    parts: {
      bodyPivot: bodyPivot,
      leftArm: leftArm,
      rightArm: rightArm,
      leftLeg: leftLeg,
      rightLeg: rightLeg,
      telegraphMesh: telegraphArrow,
      flashableMeshes: flashableMeshes,
      velocity: new THREE.Vector3(0, 0, 0)
    }
  };
}

export function createDungeonMonster(kind, customPatrol, customName) {
  return createDungeonMonsterByKind(kind, customPatrol, customName, createEnemyHUDElement);
}

export function createSkeletonEnemy(customPatrol, customName, variant) {
  const v = variant || "skeleton_warrior";
  const isArcher = v === "skeleton_archer";
  const isCryptBoss = v === "crypt_boss";
  const scale = isCryptBoss ? 1.45 : 1.0;

  const group = new THREE.Group();
  const boneMat = new THREE.MeshLambertMaterial({ color: isCryptBoss ? 0xd9d2be : 0xe6dfc9 });
  const darkBoneMat = new THREE.MeshLambertMaterial({ color: 0x99917e });
  const shroudMat = new THREE.MeshLambertMaterial({ color: isCryptBoss ? 0x261d2e : 0x2d3238 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: isCryptBoss ? 0xff5a36 : (isArcher ? 0xd07cff : 0x5ef7b4) });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: isCryptBoss ? 0x62707a : 0x7a8086,
    emissive: 0x000000,
    roughness: 0.38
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

  // Spine, pelvis & 3 ribcage bars
  const spine = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.82, 0.16), darkBoneMat));
  spine.position.y = 1.18;
  bodyPivot.add(spine);
  const pelvis = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.18, 0.24), boneMat));
  pelvis.position.y = 0.86;
  bodyPivot.add(pelvis);
  [1.12, 1.28, 1.44].forEach(function (ry) {
    const rib = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.26), boneMat));
    rib.position.y = ry;
    rib.castShadow = true;
    bodyPivot.add(rib);
  });

  if (isCryptBoss) {
    const shroud = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.25, 0.08), shroudMat));
    shroud.position.set(0, 1.05, -0.22);
    shroud.rotation.x = 0.1;
    bodyPivot.add(shroud);
  }

  // Skull + jaw + glowing eye sockets
  const skull = trackMesh(new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), boneMat));
  skull.position.y = 1.78;
  skull.castShadow = true;
  bodyPivot.add(skull);
  const jaw = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.22), darkBoneMat));
  jaw.position.set(0, 1.62, 0.06);
  bodyPivot.add(jaw);
  [-0.08, 0.08].forEach(function (ex) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.05), eyeMat);
    eye.position.set(ex, 1.8, 0.21);
    bodyPivot.add(eye);
  });
  if (isCryptBoss) {
    [-0.18, 0.18].forEach(function (hx) {
      const horn = trackMesh(new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 6), darkBoneMat));
      horn.position.set(hx, 2.04, 0);
      horn.rotation.z = hx > 0 ? -0.35 : 0.35;
      bodyPivot.add(horn);
    });
  }

  // Skeletal arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34, 1.46, 0);
  const laMesh = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.66, 0.12), boneMat));
  laMesh.position.y = -0.3;
  leftArm.add(laMesh);
  if (isArcher) {
    const bowWood = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 0.1), darkBoneMat));
    bowWood.position.set(0, -0.52, 0.2);
    leftArm.add(bowWood);
  }
  bodyPivot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.34, 1.46, 0);
  const raMesh = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.66, 0.12), boneMat));
  raMesh.position.y = -0.3;
  rightArm.add(raMesh);

  let weaponMesh = laMesh;
  if (!isArcher) {
    const wGrp = new THREE.Group();
    wGrp.position.set(0, -0.62, 0.05);
    wGrp.rotation.x = Math.PI * 0.42;
    const hilt = trackMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.36, 6), darkBoneMat));
    hilt.position.y = 0.16;
    wGrp.add(hilt);
    weaponMesh = trackMesh(new THREE.Mesh(
      new THREE.BoxGeometry(isCryptBoss ? 0.12 : 0.07, isCryptBoss ? 1.25 : 0.88, isCryptBoss ? 0.22 : 0.14),
      bladeMat
    ));
    weaponMesh.position.y = isCryptBoss ? 0.92 : 0.68;
    weaponMesh.castShadow = true;
    wGrp.add(weaponMesh);
    rightArm.add(wGrp);
  }
  bodyPivot.add(rightArm);

  function makeBoneLeg(lx) {
    const lp = new THREE.Group();
    lp.position.set(lx, 0.82, 0);
    const lm = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.82, 0.14), boneMat));
    lm.position.y = -0.41;
    lm.castShadow = true;
    lp.add(lm);
    bodyPivot.add(lp);
    return lp;
  }
  const leftLeg = makeBoneLeg(-0.16);
  const rightLeg = makeBoneLeg(0.16);

  let slamRing = null;
  if (isCryptBoss) {
    slamRing = new THREE.Mesh(
      new THREE.RingGeometry(1.2, 5.2, 28),
      new THREE.MeshBasicMaterial({ color: 0x5ef7b4, side: THREE.DoubleSide, transparent: true, opacity: 0 })
    );
    slamRing.rotation.x = -Math.PI / 2;
    slamRing.position.y = 0.12;
    slamRing.visible = false;
    group.add(slamRing);
  }

  refs.scene.add(group);

  const maxHp = isCryptBoss ? 340 : (isArcher ? 95 : 115);
  return {
    type: isArcher ? "archer" : (isCryptBoss ? "crypt_boss" : "skeleton"),
    isBoss: false,
    isDungeonBoss: isCryptBoss,
    name: customName || (isCryptBoss ? "Bone Warden Vaelkar" : (isArcher ? "Skeleton Marksman" : "Crypt Skeleton")),
    group: group,
    radius: (isArcher ? CONFIG.archerRadius : CONFIG.enemyRadius) * scale,
    height: (isArcher ? CONFIG.archerHeight : CONFIG.enemyHeight) * scale,
    headOffsetY: 2.02 * scale,
    headRadius: 0.34 * scale,
    maxHealth: maxHp,
    health: maxHp,
    patrolSpeed: isCryptBoss ? 2.4 : 2.6,
    chaseSpeed: isCryptBoss ? 5.2 : (isArcher ? CONFIG.archerMoveSpeed : 5.4),
    attackRange: isCryptBoss ? 3.4 : (isArcher ? CONFIG.archerMaxRange : CONFIG.enemyAttackRange),
    strikeRange: isCryptBoss ? 4.0 : CONFIG.enemyAttackStrikeRange,
    attackDamage: isCryptBoss ? 30 : (isArcher ? CONFIG.archerArrowDamage : 22),
    windupDuration: isCryptBoss ? 0.62 : 0.52,
    recoverDuration: isCryptBoss ? 0.78 : 0.68,
    staggerThreshold: isCryptBoss ? 3 : 2,
    noticeRange: 24,
    loseRange: 44,
    bossSlamCooldown: 4.5,
    bossBoltCooldown: 3.8,
    bossChargeCooldown: 6.5,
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
    hud: isCryptBoss ? null : createEnemyHUDElement(customName || (isArcher ? "Skeleton Marksman" : "Crypt Skeleton")),
    parts: {
      bodyPivot: bodyPivot,
      leftArm: leftArm,
      rightArm: rightArm,
      leftLeg: leftLeg,
      rightLeg: rightLeg,
      telegraphMesh: weaponMesh,
      slamRing: slamRing,
      flashableMeshes: flashableMeshes,
      velocity: new THREE.Vector3(0, 0, 0)
    }
  };
}

export function createSpiderCaveEnemy(customPatrol, customName, variant) {
  const v = variant || "silt_crawler";
  const isSpiderBoss = v === "spider_boss";
  const scale = isSpiderBoss ? 1.52 : 1.0;

  const group = new THREE.Group();
  const carapaceMat = new THREE.MeshLambertMaterial({ color: isSpiderBoss ? 0x221c24 : 0x2b2d34 });
  const bronzeMat = new THREE.MeshLambertMaterial({ color: isSpiderBoss ? 0xc8953c : 0x8f6b36 });
  const silverMaskMat = new THREE.MeshLambertMaterial({ color: 0xc9d0d8 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: isSpiderBoss ? 0xff4c29 : 0xffb336 });
  const glandMat = new THREE.MeshStandardMaterial({
    color: isSpiderBoss ? 0xff7b29 : 0x5ef7ea,
    emissive: isSpiderBoss ? 0xff5a18 : 0x35d6c8,
    emissiveIntensity: 1.0,
    roughness: 0.3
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

  // Basalt arachnid abdomen + bronze thorax
  const abdomen = trackMesh(new THREE.Mesh(new THREE.SphereGeometry(0.56, 12, 10), carapaceMat));
  abdomen.scale.set(1.05, 0.78, 1.38);
  abdomen.position.set(0, 0.78, -0.48);
  abdomen.castShadow = true;
  bodyPivot.add(abdomen);

  const spinneret = trackMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), glandMat));
  spinneret.position.set(0, 0.86, -1.24);
  bodyPivot.add(spinneret);

  const thorax = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.52, 0.78), bronzeMat));
  thorax.position.set(0, 0.78, 0.25);
  thorax.castShadow = true;
  bodyPivot.add(thorax);

  const mandibles = [];
  [-0.22, 0.22].forEach(function (mx) {
    const fang = trackMesh(new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.34, 6), silverMaskMat));
    fang.position.set(mx, 0.66, 0.72);
    fang.rotation.x = Math.PI * 0.55;
    bodyPivot.add(fang);
    mandibles.push(fang);
  });

  // 4 glowing arachnid eyes
  [[-0.14, 0.88], [0.14, 0.88], [-0.07, 0.96], [0.07, 0.96]].forEach(function (ep) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.05), eyeMat);
    eye.position.set(ep[0], isSpiderBoss ? ep[1] + 0.74 : ep[1], isSpiderBoss ? 0.52 : 0.65);
    bodyPivot.add(eye);
  });

  // 6 articulated scythe legs
  const spiderLegs = [];
  [-1, 1].forEach(function (side) {
    [-0.36, 0.05, 0.44].forEach(function (lz, rowIdx) {
      const legPivot = new THREE.Group();
      legPivot.position.set(side * 0.38, 0.74, lz);
      const upperLeg = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.11, 0.11), bronzeMat));
      upperLeg.position.set(side * 0.3, 0.14, 0);
      upperLeg.rotation.z = side > 0 ? 0.38 : -0.38;
      legPivot.add(upperLeg);

      const lowerLeg = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.74, 0.11), carapaceMat));
      lowerLeg.position.set(side * 0.58, -0.22, 0);
      lowerLeg.rotation.z = side > 0 ? -0.18 : 0.18;
      lowerLeg.castShadow = true;
      legPivot.add(lowerLeg);

      legPivot.userData.side = side;
      legPivot.userData.phase = rowIdx * 1.05 + (side > 0 ? 0 : Math.PI);
      bodyPivot.add(legPivot);
      spiderLegs.push(legPivot);
    });
  });

  // Khareth boss upper sovereign torso + silver 4-eyed funerary mask + scythe arms
  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  leftArm.position.set(-0.46, 1.48, 0.28);
  rightArm.position.set(0.46, 1.48, 0.28);
  bodyPivot.add(leftArm);
  bodyPivot.add(rightArm);
  bodyPivot.add(leftLeg);
  bodyPivot.add(rightLeg);

  let weaponMesh = thorax;
  if (isSpiderBoss) {
    const upperTorso = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.78, 0.44), bronzeMat));
    upperTorso.position.set(0, 1.38, 0.26);
    upperTorso.castShadow = true;
    bodyPivot.add(upperTorso);

    const helm = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.38), silverMaskMat));
    helm.position.set(0, 1.98, 0.3);
    bodyPivot.add(helm);

    const crest = trackMesh(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 6, 12, Math.PI), bronzeMat));
    crest.position.set(0, 2.22, 0.28);
    bodyPivot.add(crest);

    const laMesh = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.65, 0.16), bronzeMat));
    laMesh.position.y = -0.3;
    leftArm.add(laMesh);
    const raMesh = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.65, 0.16), bronzeMat));
    raMesh.position.y = -0.3;
    rightArm.add(raMesh);

    const scythe = trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 0.24), silverMaskMat));
    scythe.position.set(0, -0.78, 0.24);
    scythe.rotation.x = Math.PI * 0.38;
    rightArm.add(scythe);
    weaponMesh = scythe;
  }

  let slamRing = null;
  if (isSpiderBoss) {
    slamRing = new THREE.Mesh(
      new THREE.RingGeometry(1.3, 5.8, 28),
      new THREE.MeshBasicMaterial({ color: 0xffa738, side: THREE.DoubleSide, transparent: true, opacity: 0 })
    );
    slamRing.rotation.x = -Math.PI / 2;
    slamRing.position.y = 0.12;
    slamRing.visible = false;
    group.add(slamRing);
  }

  refs.scene.add(group);

  const maxHp = isSpiderBoss ? 410 : 135;
  return {
    type: isSpiderBoss ? "spider_boss" : "silt_crawler",
    isBoss: false,
    isDungeonBoss: isSpiderBoss,
    name: customName || (isSpiderBoss ? "Khareth, the Weaver of Ash" : "Chitinous Silt-Crawler"),
    group: group,
    radius: (isSpiderBoss ? 1.18 : 0.72) * 1.0,
    height: isSpiderBoss ? 3.25 : 1.35,
    headOffsetY: isSpiderBoss ? 2.85 : 1.05,
    headRadius: isSpiderBoss ? 0.48 : 0.42,
    maxHealth: maxHp,
    health: maxHp,
    patrolSpeed: isSpiderBoss ? 2.6 : 3.1,
    chaseSpeed: isSpiderBoss ? 5.6 : 6.4,
    attackRange: isSpiderBoss ? 3.6 : 2.55,
    strikeRange: isSpiderBoss ? 4.3 : 3.0,
    attackDamage: isSpiderBoss ? 32 : 20,
    windupDuration: isSpiderBoss ? 0.58 : 0.44,
    recoverDuration: isSpiderBoss ? 0.76 : 0.62,
    staggerThreshold: isSpiderBoss ? 3 : 2,
    noticeRange: 24,
    loseRange: 48,
    webSpitCooldown: isSpiderBoss ? 3.2 : 4.2,
    bossSlamCooldown: 4.2,
    bossBoltCooldown: 3.4,
    bossChargeCooldown: 5.8,
    bossPhase: 1,
    broodSummoned: false,
    ambushDormant: false,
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
    hud: isSpiderBoss ? null : createEnemyHUDElement(customName || "Chitinous Silt-Crawler"),
    parts: {
      bodyPivot: bodyPivot,
      leftArm: leftArm,
      rightArm: rightArm,
      leftLeg: leftLeg,
      rightLeg: rightLeg,
      spiderLegs: spiderLegs,
      telegraphMesh: weaponMesh,
      slamRing: slamRing,
      flashableMeshes: flashableMeshes,
      velocity: new THREE.Vector3(0, 0, 0)
    }
  };
}

export function createEnemies() {
  refs.enemies = [
    createGuardianEnemy(),
    createArcherEnemy(),
    createGuardianEnemy([[-96, -78], [-114, -78], [-112, -94]], "Forest Shadow Stalker", "stalker"),
    createGuardianEnemy([[98, 84], [108, 106], [126, 82]], "Desert Obsidian Brute", "brute"),
    createArcherEnemy([[88, 96], [96, 112], [80, 110]], "Dune Marksman"),
    createGuardianEnemy([[-18, -114], [18, -114], [16, -124]], "Gate Shadow Stalker", "stalker"),
    createArcherEnemy([[-22, -124], [-18, -142], [-28, -134]], "Citadel Archer"),
    createGuardianEnemy([[114, -96], [126, -96], [124, -112]], "Summit Obsidian Brute", "brute"),
    createGuardianEnemy([[0, -135], [-9, -129], [9, -129]], "Malakor, Iron Sovereign", "boss")
  ];
  resetAllEnemies();
}

export function resetSingleEnemy(en) {
  const start = en.patrolPoints[0];
  en.group.position.set(start[0], getTerrainHeight(start[0], start[1]), start[1]);
  en.group.rotation.set(0, 0, 0);
  en.group.visible = true;
  en.parts.bodyPivot.rotation.set(0, 0, 0);
  en.parts.bodyPivot.position.y = 0;
  en.parts.leftArm.rotation.set(0, 0, 0);
  en.parts.rightArm.rotation.set(0, 0, 0);
  en.parts.leftLeg.rotation.set(0, 0, 0);
  en.parts.rightLeg.rotation.set(0, 0, 0);
  en.parts.velocity.set(0, 0, 0);

  en.health = en.maxHealth;
  en.state = "PATROL";
  en.stateTimer = 0;
  en.patrolIndex = 1;
  en.patrolWaitTimer = 0.5;
  en.loseTargetTimer = 0;
  en.leashCooldown = 0;
  en.hitFlashTimer = 0;
  en.frozenTimer = 0;
  en.lightHitsTaken = 0;
  en.attackDidHit = false;
  en.alertTimer = 0;
  en.isSlamWindup = false;
  en.isChargeWindup = false;
  en.bossSlamCooldown = 4.5;
  en.bossBoltCooldown = 3.5;
  en.bossChargeCooldown = 6.0;
  en.bossPhase = 1;
  if (en.parts.slamRing) {
    en.parts.slamRing.visible = false;
    en.parts.slamRing.material.opacity = 0;
  }
  setEnemyHitFlash(en, false);
  if (en.parts.telegraphMesh) {
    en.parts.telegraphMesh.material.emissive.setHex(0x000000);
  }
}

export function resetAllEnemies() {
  for (let i = 0; i < refs.enemies.length; i++) {
    resetSingleEnemy(refs.enemies[i]);
  }
}

export function setEnemyHitFlash(en, active) {
  for (let i = 0; i < en.parts.flashableMeshes.length; i++) {
    const m = en.parts.flashableMeshes[i];
    if (m.material.emissive) {
      if (active) {
        m.material.emissive.setHex(0xff6644);
      } else if (en.frozenTimer > 0) {
        m.material.emissive.setHex(0x2898cc);
      } else {
        m.material.emissive.copy(m.userData.baseEmissive);
      }
    }
  }
}

export function damageEnemy(en, amount, isHeavy, attackerPos, isHeadshot) {
  if (en.state === "DEAD") return;
  if (en.bossShadowShielded) {
    amount = Math.max(2, Math.round(amount * 0.25));
    showCombatToast("Shadow Shroud! Ignite all 3 Solar Braziers [T] to weaken!", 1.5);
  }
  if (en.hasFrontShield && !isHeavy && !isHeadshot && attackerPos) {
    const toAtkX = attackerPos.x - en.group.position.x;
    const toAtkZ = attackerPos.z - en.group.position.z;
    const fDot = Math.sin(en.group.rotation.y) * toAtkX + Math.cos(en.group.rotation.y) * toAtkZ;
    if (fDot > 0.2) {
      amount = Math.max(3, Math.round(amount * 0.45));
      showCombatToast("Legionnaire Shielded! Use Heavy/Hammer or Flank!", 1.1);
    }
  }

  en.health = Math.max(0, en.health - amount);
  en.hitFlashTimer = 0.14;
  setEnemyHitFlash(en, true);

  const ePos = en.group.position;
  const knockDir = new THREE.Vector3(ePos.x - attackerPos.x, 0, ePos.z - attackerPos.z).normalize();
  const knockDist = isHeadshot ? 0.9 : (isHeavy ? 1.35 : 0.6);
  const prevY = ePos.y;
  ePos.x += knockDir.x * knockDist;
  ePos.z += knockDir.z * knockDist;
  const supportY = resolveEntityCollisions(ePos, prevY, en.parts.velocity, en.radius, en.height);
  if (ePos.y < supportY || en.health <= 0) ePos.y = supportY;

  SoundFX.hit(Boolean(isHeavy), Boolean(isHeadshot));

  const sparkY = isHeadshot ? ePos.y + en.headOffsetY : ePos.y + en.headOffsetY * 0.65;
  spawnImpactSparks(
    new THREE.Vector3(ePos.x, sparkY, ePos.z),
    isHeadshot ? 0xffe252 : (isHeavy ? 0xffb84d : 0xffffff),
    isHeadshot ? 18 : (isHeavy ? 16 : 10)
  );
  triggerCameraShake(isHeadshot || isHeavy ? 0.2 : 0.1, isHeavy ? 0.16 : 0.1);

  const dmgPos = new THREE.Vector3(ePos.x, ePos.y + en.headOffsetY * (isHeadshot ? 1.15 : 0.9), ePos.z);
  const dmgKind = isHeadshot ? "headshot" : (isHeavy ? "heavy" : "normal");
  spawnFloatingDamage(dmgPos, (isHeadshot ? "HEADSHOT! -" : "-") + amount, dmgKind);

  if (isHeadshot) {
    triggerHitStop(0.052);
  } else if (en.health <= 0) {
    triggerHitStop(0.048);
  } else if (isHeavy) {
    triggerHitStop(0.04);
  }

  if (isHeadshot && en.health > 0) {
    showCombatToast("HEADSHOT! -" + amount, 1.0);
  }

  if ((en.isBoss || en.isDungeonBoss) && en.health > 0) {
    const nextPhase = getBossPhase(en);
    if (nextPhase > (en.bossPhase || 1)) {
      en.bossPhase = nextPhase;
      SoundFX.bossSlam();
      triggerCameraShake(0.28, 0.26);
      spawnImpactSparks(
        new THREE.Vector3(ePos.x, ePos.y + 1.5, ePos.z),
        nextPhase === 3 ? 0xff2e2e : 0xff7b2e,
        34
      );
      showCombatToast(
        nextPhase === 3
          ? (en.name + ": PHASE III — ENRAGED!")
          : (en.name + ": PHASE II — FURY!"),
        2.4
      );
      en.bossBoltCooldown = 0.7;
      en.bossSlamCooldown = 1.2;
      en.bossChargeCooldown = 1.8;

      if (en.type === "spider_boss" && nextPhase >= 2 && !en.broodSummoned) {
        en.broodSummoned = true;
        [-3.4, 3.4].forEach(function (ox, idx) {
          const sx = ePos.x + ox;
          const sz = ePos.z + 2.6;
          const brood = createSpiderCaveEnemy([[sx, sz], [sx - ox * 0.5, sz + 3.5]], "Ash-Brood Crawler", "silt_crawler");
          brood.isDungeonEnemy = Boolean(en.isDungeonEnemy);
          brood.maxHealth = 95;
          brood.health = 95;
          brood.group.position.set(sx, ePos.y, sz);
          brood.state = "CHASE";
          brood.alertTimer = 1.2;
          refs.enemies.push(brood);
          if (refs.activeDungeon) {
            refs.activeDungeon.totalEnemies = (refs.activeDungeon.totalEnemies || 0) + 1;
          }
          spawnImpactSparks(new THREE.Vector3(sx, ePos.y + 0.8, sz), 0xffb336, 16);
        });
        showCombatToast("Khareth Hatched 2 Ash-Brood Crawlers!", 2.2);
      }
    }
  }

  if (en.health <= 0) {
    en.state = "DEAD";
    en.stateTimer = 0;
    en.isSlamWindup = false;
    if (en.parts.slamRing) en.parts.slamRing.visible = false;
    gameState.enemiesDefeated += 1;
    if (refs.activeDungeon && refs.activeDungeon.def && refs.activeDungeon.def.type === "endless_trial") {
      refs.activeDungeon.trialKills = (refs.activeDungeon.trialKills || 0) + 1;
    }
    if (refs.mp && refs.mp.onEnemyKill) refs.mp.onEnemyKill();
    addCollectedMaterial("core", (en.isBoss || en.isDungeonBoss) ? 3 : 1);
    gameState.gold += en.isBoss ? 300 : (en.isDungeonBoss ? 120 : 25);
    if (gameState.gameMode === "survival" && isNightTime()) {
      gameState.survival.nightKills += 1;
      gameState.gold += 40;
      const bonusTypes = ["wood", "ore", "crystal"];
      addCollectedMaterial(bonusTypes[gameState.enemiesDefeated % bonusTypes.length], 1);
    }
    if (en.parts.telegraphMesh) en.parts.telegraphMesh.material.emissive.setHex(0x000000);
    spawnImpactSparks(new THREE.Vector3(ePos.x, ePos.y + 1.2, ePos.z), 0xff5522, en.isBoss ? 40 : 24);
    awardEchoFromEnemyDefeat(en);
    onSecretNightBossDefeated(en);

    if (en.isBoss) {
      gameState.bossDefeated = true;
      gameState.storyPart = 5;
      SoundFX.victory();
      showCombatToast("MALAKOR DEFEATED! The Sun Crown is Restored!", 4.0);
      if (gameState.gameMode === "story") {
        recordStoryEnemyDefeat(en);
      } else {
        triggerCheckpointSave("boss_defeated", "Checkpoint Saved (Victory!)");
        setTimeout(function () {
          if (!gameState.isDead && gameState.bossDefeated) {
            openEndingScreen();
          }
        }, 1500);
      }
    } else {
      const allDead = refs.enemies.every(function (other) { return other.state === "DEAD"; });
      if (allDead) {
        showCombatToast("All Enemies Defeated! (+1 Core, +25g) Press R to Reset", 4.0);
      } else if (gameState.gameMode === "survival" && isNightTime()) {
        showCombatToast("Night Slayer! " + en.name + " Defeated (+65g, +1 Core & Mat)", 2.5);
      } else {
        showCombatToast((isHeadshot ? "HEADSHOT! " : "") + en.name + " Defeated! (+1 Core, +25g)", 2.5);
      }
      recordStoryEnemyDefeat(en);
    }
    return;
  }

  // Always notice player if attacked while patrolling
  if (en.state === "PATROL") {
    en.state = "CHASE";
    en.alertTimer = 1.2;
    alertNearbyAllies(en, 14);
  }

  // Headshots, heavy hits, or reaching stagger threshold stagger enemy
  en.lightHitsTaken = (isHeavy || isHeadshot) ? 0 : en.lightHitsTaken + 1;
  const threshold = en.staggerThreshold || 2;
  if ((isHeadshot || isHeavy || en.lightHitsTaken >= threshold) && !en.isSlamWindup && !en.isChargeWindup) {
    en.lightHitsTaken = 0;
    en.state = "STAGGER";
    en.stateTimer = en.isBoss ? 0.22 : 0.32;
    if (en.parts.telegraphMesh) en.parts.telegraphMesh.material.emissive.setHex(0x000000);
  }
}

export function turnToward(obj, targetX, targetZ, rate, dt) {
  const dx = targetX - obj.position.x;
  const dz = targetZ - obj.position.z;
  if (dx * dx + dz * dz < 0.0001) return;
  const targetYaw = Math.atan2(dx, dz);
  let diff = targetYaw - obj.rotation.y;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  obj.rotation.y += diff * Math.min(1, dt * rate);
}

let _prevPlayerPos = null;
let _playerVelX = 0;
let _playerVelZ = 0;

export function alertNearbyAllies(sourceEn, radius) {
  if (!sourceEn || !sourceEn.group || !refs.enemies) return;
  const r = radius || 14;
  const sx = sourceEn.group.position.x;
  const sz = sourceEn.group.position.z;
  for (let i = 0; i < refs.enemies.length; i++) {
    const ally = refs.enemies[i];
    if (!ally || ally === sourceEn || ally.state !== "PATROL" || ally.isBoss || (ally.leashCooldown || 0) > 0 || !ally.group) continue;
    const dist = Math.hypot(ally.group.position.x - sx, ally.group.position.z - sz);
    if (dist <= r) {
      ally.state = "CHASE";
      ally.alertTimer = 0.9;
      ally.loseTargetTimer = 0;
    }
  }
}

export function predictLeadTarget(spawnPos, targetPos, velX, velZ, projSpeed) {
  const dx = targetPos.x - spawnPos.x;
  const dz = targetPos.z - spawnPos.z;
  const horizDist = Math.hypot(dx, dz);
  const flightTime = Math.max(0.12, horizDist / Math.max(1, projSpeed));
  const leadSec = Math.min(0.85, flightTime * 0.6);
  return {
    x: targetPos.x + (velX || 0) * leadSec,
    y: targetPos.y,
    z: targetPos.z + (velZ || 0) * leadSec,
    flightTime: flightTime
  };
}

export function computeEnemySteerDir(en, idx, enemies, pPos) {
  const ePos = en.group.position;
  const dx = pPos.x - ePos.x;
  const dz = pPos.z - ePos.z;
  const dist = Math.hypot(dx, dz) || 1;
  let dirX = dx / dist;
  let dirZ = dz / dist;

  if (!en._strafeSign) en._strafeSign = (idx % 2 === 0) ? 1 : -1;
  const tanX = -dirZ * en._strafeSign;
  const tanZ = dirX * en._strafeSign;

  // Role flanking: stalkers weave diagonally toward flanks while closing in
  if (en.type === "stalker" && dist > 2.6 && dist < 13) {
    dirX += tanX * 0.55;
    dirZ += tanZ * 0.55;
  }

  // Soft separation from nearby living enemies so packs fan out cleanly
  if (enemies && enemies.length > 1) {
    for (let j = 0; j < enemies.length; j++) {
      if (j === idx) continue;
      const other = enemies[j];
      if (!other || other.state === "DEAD" || !other.group) continue;
      const ox = ePos.x - other.group.position.x;
      const oz = ePos.z - other.group.position.z;
      const od = Math.hypot(ox, oz);
      if (od > 0.01 && od < 2.4) {
        const push = ((2.4 - od) / 2.4) * 0.95;
        dirX += (ox / od) * push;
        dirZ += (oz / od) * push;
      }
    }
  }

  // Obstacle slide nudge if recently blocked
  if ((en._sideStepTimer || 0) > 0) {
    dirX += tanX * 0.9;
    dirZ += tanZ * 0.9;
  }

  const len = Math.hypot(dirX, dirZ) || 1;
  return { x: dirX / len, z: dirZ / len, tanX: tanX, tanZ: tanZ };
}

export function getBossPhase(en) {
  if (!en || (!en.isBoss && !en.isDungeonBoss) || !en.maxHealth) return 1;
  const ratio = en.health / en.maxHealth;
  if (ratio <= 0.30) return 3;
  if (ratio <= 0.65) return 2;
  return 1;
}

export function fireEnemyBallisticArrow(en, yawOffset) {
  const ePos = en.group.position;
  const pPos = refs.playerGroup.position;

  const forward = new THREE.Vector3(Math.sin(en.group.rotation.y), 0, Math.cos(en.group.rotation.y));
  const spawnPos = new THREE.Vector3(
    ePos.x + forward.x * 0.55,
    ePos.y + 1.45,
    ePos.z + forward.z * 0.55
  );
  const rawTarget = { x: pPos.x, y: pPos.y + 1.08, z: pPos.z };
  const lead = en.isBoss
    ? { x: rawTarget.x + _playerVelX * 0.35, y: rawTarget.y, z: rawTarget.z + _playerVelZ * 0.35 }
    : predictLeadTarget(spawnPos, rawTarget, _playerVelX, _playerVelZ, CONFIG.archerArrowSpeed);
  const targetPos = new THREE.Vector3(lead.x, lead.y, lead.z);

  const toTarget = new THREE.Vector3().subVectors(targetPos, spawnPos);
  const horizDist = Math.hypot(toTarget.x, toTarget.z);
  const flightTime = Math.max(0.12, horizDist / CONFIG.archerArrowSpeed);

  let vx = toTarget.x / flightTime;
  let vz = toTarget.z / flightTime;
  if (yawOffset) {
    const c = Math.cos(yawOffset);
    const s = Math.sin(yawOffset);
    const rx = vx * c - vz * s;
    const rz = vx * s + vz * c;
    vx = rx;
    vz = rz;
  }
  const vy = (toTarget.y + 0.5 * CONFIG.arrowGravity * flightTime * flightTime) / flightTime;

  spawnArrowProjectile(spawnPos, new THREE.Vector3(vx, vy, vz), false);
}

export function clearWebGlobs() {
  const globs = refs.enemyWebGlobs || [];
  for (let i = 0; i < globs.length; i++) {
    if (globs[i] && globs[i].mesh && refs.scene) {
      refs.scene.remove(globs[i].mesh);
    }
  }
  refs.enemyWebGlobs = [];
}

export function spawnWebGlobProjectile(en, yawOffset) {
  if (!refs.scene || !refs.playerGroup) return;
  if (!refs.enemyWebGlobs) refs.enemyWebGlobs = [];
  const ePos = en.group.position;
  const pPos = refs.playerGroup.position;
  const spawnPos = new THREE.Vector3(ePos.x, ePos.y + (en.isDungeonBoss ? 1.8 : 0.9), ePos.z);
  const dx = pPos.x - spawnPos.x;
  const dy = (pPos.y + 0.95) - spawnPos.y;
  const dz = pPos.z - spawnPos.z;
  const dist = Math.max(0.5, Math.hypot(dx, dz));
  const speed = 19.0;
  let vx = (dx / dist) * speed;
  let vz = (dz / dist) * speed;
  if (yawOffset) {
    const c = Math.cos(yawOffset);
    const s = Math.sin(yawOffset);
    const rx = vx * c - vz * s;
    const rz = vx * s + vz * c;
    vx = rx;
    vz = rz;
  }
  const flight = dist / speed;
  const vy = (dy + 0.5 * 8.5 * flight * flight) / Math.max(0.1, flight);

  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xe6f2e8 })
  );
  mesh.position.copy(spawnPos);
  refs.scene.add(mesh);
  refs.enemyWebGlobs.push({
    mesh: mesh,
    pos: spawnPos.clone(),
    vel: new THREE.Vector3(vx, vy, vz),
    originPos: spawnPos.clone(),
    damage: en.isDungeonBoss ? 14 : 10,
    life: 0
  });
}

function updateWebGlobs(dt) {
  const globs = refs.enemyWebGlobs || [];
  if (globs.length === 0 || !refs.playerGroup) return;
  const pPos = refs.playerGroup.position;
  for (let i = globs.length - 1; i >= 0; i--) {
    const g = globs[i];
    g.life += dt;
    if (g.life > 3.2) {
      if (refs.scene && g.mesh) refs.scene.remove(g.mesh);
      globs.splice(i, 1);
      continue;
    }
    g.vel.y -= 8.5 * dt;
    g.pos.addScaledVector(g.vel, dt);
    if (g.mesh) g.mesh.position.copy(g.pos);

    if (!gameState.isDead && Math.hypot(g.pos.x - pPos.x, g.pos.z - pPos.z) <= 0.85 && Math.abs(g.pos.y - (pPos.y + 1.0)) <= 1.15) {
      if (!gameState.isRolling && !gameState.isBlocking && gameState.windDashTimer <= 0) {
        gameState.webSlowTimer = Math.max(gameState.webSlowTimer || 0, 1.9);
        showCombatToast("SILK-BOUND! Dodge Roll [C] to break free!", 1.4);
      }
      damagePlayer(g.damage, g.originPos, "spider_web");
      spawnImpactSparks(g.pos, 0xe6f2e8, 10);
      if (refs.scene && g.mesh) refs.scene.remove(g.mesh);
      globs.splice(i, 1);
      continue;
    }

    if (g.pos.y <= getTerrainHeight(g.pos.x, g.pos.z)) {
      spawnImpactSparks(g.pos, 0xd4e2d8, 6);
      if (refs.scene && g.mesh) refs.scene.remove(g.mesh);
      globs.splice(i, 1);
    }
  }
}

function getEnemyHomeAnchor(en) {
  if (en._homeAnchor) return en._homeAnchor;
  const pts = en && Array.isArray(en.patrolPoints) ? en.patrolPoints : null;
  if (pts && pts.length > 0) {
    let sx = 0;
    let sz = 0;
    for (let i = 0; i < pts.length; i++) {
      sx += pts[i][0];
      sz += pts[i][1];
    }
    en._homeAnchor = { x: sx / pts.length, z: sz / pts.length };
  } else {
    const pos = en && en.group ? en.group.position : { x: 0, z: 0 };
    en._homeAnchor = { x: pos.x, z: pos.z };
  }
  return en._homeAnchor;
}

function getEnemyHomeRadius(en) {
  if (en && en.isDungeonEnemy) return 90;
  return (en && en.homeRadius) || (en && en.isBoss ? 48 : 34);
}

function isPlayerInsideTerritory(en, pPos) {
  const home = getEnemyHomeAnchor(en);
  const maxR = getEnemyHomeRadius(en);
  return Math.hypot(pPos.x - home.x, pPos.z - home.z) <= maxR;
}

function disengageEnemyToHome(en) {
  en.state = "PATROL";
  en.stateTimer = 0;
  en.patrolIndex = 0;
  en.patrolWaitTimer = 0.25;
  en.loseTargetTimer = 0;
  en.alertTimer = 0;
  en.leashCooldown = 2.2;
  en.isSlamWindup = false;
  en.isChargeWindup = false;
  if (en.parts && en.parts.slamRing) en.parts.slamRing.visible = false;
  if (en.parts && en.parts.telegraphMesh && en.parts.telegraphMesh.material && en.parts.telegraphMesh.material.emissive) {
    en.parts.telegraphMesh.material.emissive.setHex(0x000000);
  }
  if (en.parts && en.parts.bodyPivot) en.parts.bodyPivot.rotation.x = 0;
}

export function updateSingleEnemy(en, dt, enemyIndex) {
  if (en.ambushDormant) return;
  const ePos = en.group.position;
  const prevX = ePos.x;
  const prevY = ePos.y;
  const prevZ = ePos.z;
  const pPos = refs.playerGroup.position;
  if (en._sideStepTimer > 0) en._sideStepTimer = Math.max(0, en._sideStepTimer - dt);
  if (en._aiDashCooldown > 0) en._aiDashCooldown = Math.max(0, en._aiDashCooldown - dt);
  if (en._aiDashTimer > 0) en._aiDashTimer = Math.max(0, en._aiDashTimer - dt);
  if (en.leashCooldown > 0) en.leashCooldown = Math.max(0, en.leashCooldown - dt);

  if (en.hitFlashTimer > 0) {
    en.hitFlashTimer -= dt;
    if (en.hitFlashTimer <= 0) setEnemyHitFlash(en, false);
  }
  if (en.frozenTimer > 0) {
    en.frozenTimer = Math.max(0, en.frozenTimer - dt);
    if (en.frozenTimer > 0 && en.hitFlashTimer <= 0) {
      for (let i = 0; i < en.parts.flashableMeshes.length; i++) {
        const fm = en.parts.flashableMeshes[i];
        if (fm.material && fm.material.emissive) fm.material.emissive.setHex(0x2898cc);
      }
    } else if (en.frozenTimer <= 0) {
      setEnemyHitFlash(en, false);
    }
  }
  if (en.alertTimer > 0) {
    en.alertTimer = Math.max(0, en.alertTimer - dt);
  }

  if (en.state === "DEAD") {
    en.stateTimer += dt;
    const rawCollapse = Math.min(1, en.stateTimer / 0.55);
    const collapse = 1 - Math.pow(1 - rawCollapse, 3);
    en.parts.bodyPivot.rotation.x = -collapse * (Math.PI / 2);
    en.parts.bodyPivot.rotation.z = 0;
    en.parts.bodyPivot.position.y = -collapse * 0.4;
    if (en.stateTimer > 2.8) {
      en.group.visible = false;
    }
    return;
  }

  if (en.frozenTimer > 0) {
    en.parts.velocity.y -= CONFIG.gravity * dt;
    ePos.y += en.parts.velocity.y * dt;
    const supportY = resolveEntityCollisions(
      ePos, prevY, en.parts.velocity, en.radius, en.height
    );
    if (ePos.y <= supportY || (en.parts.velocity.y <= 0 && ePos.y - supportY <= 0.35)) {
      ePos.y = supportY;
      en.parts.velocity.y = 0;
    }
    return;
  }

  const dx = pPos.x - ePos.x;
  const dz = pPos.z - ePos.z;
  const distToPlayer = Math.hypot(dx, dz);
  let moveSpeed = 0;

  const night = getNightEnemyMultipliers();

  if (en.type !== "archer") {
    // --- MELEE ENEMIES (GUARDIAN, BRUTE, STALKER, SKELETON & BOSSES) ---
    const isBossActor = Boolean(en.isBoss || en.isDungeonBoss);
    const bossPhase = isBossActor ? getBossPhase(en) : 1;
    const patSpeed = en.patrolSpeed || CONFIG.enemyPatrolSpeed;
    const chSpeed = (en.chaseSpeed || CONFIG.enemyChaseSpeed) * night.speedMult * (bossPhase === 3 ? 1.22 : (bossPhase === 2 ? 1.12 : 1.0));
    let atkRange = en.attackRange || CONFIG.enemyAttackRange;
    let stkRange = en.strikeRange || CONFIG.enemyAttackStrikeRange;
    let atkDmg = Math.round((en.attackDamage || CONFIG.enemyAttackDamage) * night.damageMult);
    let wDur = (en.windupDuration || 0.56) * night.windupMult * (bossPhase === 3 ? 0.85 : 1.0);
    if (en.copiesPlayerWeapon) {
      const w = gameState.weapon || "sword";
      if (w === "bow") {
        en.bossBoltCooldown = Math.max(0, (en.bossBoltCooldown || 0) - dt);
        if (en.state === "CHASE" && en.bossBoltCooldown <= 0 && distToPlayer > 5.0 && distToPlayer < 26) {
          en.bossBoltCooldown = 2.0;
          fireEnemyBallisticArrow(en, 0);
        }
      } else if (w === "spear") {
        atkRange = Math.max(atkRange, 4.1);
        stkRange = Math.max(stkRange, 4.6);
      } else if (w === "dualswords") {
        wDur *= 0.72;
        atkDmg = Math.round(atkDmg * 0.85);
      } else if (w === "hammer" || w === "axe") {
        wDur *= 1.15;
        atkDmg = Math.round(atkDmg * 1.25);
      }
    }
    if (en.isFlyingEnemy && en.state === "CHASE") {
      en.bossBoltCooldown = Math.max(0, (en.bossBoltCooldown || 0) - dt);
      if (en.bossBoltCooldown <= 0 && distToPlayer > 4.2 && distToPlayer < 28) {
        en.bossBoltCooldown = en.isDungeonBoss ? 2.0 : 2.8;
        fireEnemyBallisticArrow(en, 0);
      }
    }
    const rDur = (en.isSlamWindup || en.isChargeWindup) ? 1.12 : (en.recoverDuration || 0.72);
    const nRange = (en.noticeRange || CONFIG.enemyNoticeRange) * night.noticeMult;
    const lRange = (en.loseRange || CONFIG.enemyLoseRange) * night.noticeMult;

    if (isBossActor && en.state === "CHASE") {
      en.bossSlamCooldown = Math.max(0, (en.bossSlamCooldown || 0) - dt);
      en.bossBoltCooldown = Math.max(0, (en.bossBoltCooldown || 0) - dt);
      en.bossChargeCooldown = Math.max(0, (en.bossChargeCooldown || 0) - dt);
      // Boss throws dark bolt (or 3-bolt fan in Phase 3) if player kites out of melee reach
      if (en.bossBoltCooldown <= 0 && (distToPlayer > 7.5 || Math.abs(pPos.y - ePos.y) > 3.2) && distToPlayer < 36) {
        en.bossBoltCooldown = bossPhase === 3 ? 3.1 : 3.6;
        if (bossPhase >= 3) {
          fireEnemyBallisticArrow(en, -0.22);
          fireEnemyBallisticArrow(en, 0);
          fireEnemyBallisticArrow(en, 0.22);
        } else {
          fireEnemyBallisticArrow(en, 0);
        }
        spawnImpactSparks(new THREE.Vector3(ePos.x, ePos.y + 2.2, ePos.z), bossPhase === 3 ? 0xff2a2a : 0xff4422, bossPhase === 3 ? 16 : 10);
      }
    }

    if (en.state === "STAGGER") {
      en.stateTimer -= dt;
      en.parts.bodyPivot.rotation.x = -0.22;
      en.parts.rightArm.rotation.x = -0.3;
      if (en.stateTimer <= 0) {
        en.parts.bodyPivot.rotation.x = 0;
        if (gameState.isDead || !isPlayerInsideTerritory(en, pPos)) {
          disengageEnemyToHome(en);
        } else {
          en.state = "CHASE";
        }
      }
    } else if (en.state === "PATROL") {
      en.parts.bodyPivot.rotation.x = 0;
      en.parts.telegraphMesh.material.emissive.setHex(0x000000);

      if (!gameState.isDead && (en.leashCooldown || 0) <= 0 && distToPlayer <= nRange && isPlayerInsideTerritory(en, pPos)) {
        const forward = new THREE.Vector3(Math.sin(en.group.rotation.y), 0, Math.cos(en.group.rotation.y));
        const toPlayer = new THREE.Vector3(dx, 0, dz).normalize();
        if (forward.dot(toPlayer) > -0.15 || distToPlayer <= Math.min(10.5, nRange)) {
          en.state = "CHASE";
          en.alertTimer = 1.3;
          en.loseTargetTimer = 0;
          alertNearbyAllies(en, 14);
        }
      }

      if (en.state === "PATROL") {
        if (en.patrolWaitTimer > 0) {
          en.patrolWaitTimer -= dt;
        } else {
          const wp = en.patrolPoints[en.patrolIndex];
          const wdx = wp[0] - ePos.x;
          const wdz = wp[1] - ePos.z;
          const wDist = Math.hypot(wdx, wdz);
          if (wDist < 0.7) {
            en.patrolIndex = (en.patrolIndex + 1) % en.patrolPoints.length;
            en.patrolWaitTimer = 1.0;
          } else {
            moveSpeed = patSpeed;
            turnToward(en.group, wp[0], wp[1], 6, dt);
            ePos.x += (wdx / wDist) * moveSpeed * dt;
            ePos.z += (wdz / wDist) * moveSpeed * dt;
          }
        }
      }
    } else if (en.state === "CHASE") {
      en.parts.bodyPivot.rotation.x = 0.08;
      en.parts.telegraphMesh.material.emissive.setHex(0x000000);

      if (gameState.isDead) {
        disengageEnemyToHome(en);
      } else {
        const homeAnchor = getEnemyHomeAnchor(en);
        const homeRadius = getEnemyHomeRadius(en);
        const enemyDistFromHome = Math.hypot(ePos.x - homeAnchor.x, ePos.z - homeAnchor.z);
        const playerDistFromHome = Math.hypot(pPos.x - homeAnchor.x, pPos.z - homeAnchor.z);

        if (playerDistFromHome > homeRadius || enemyDistFromHome > homeRadius) {
          disengageEnemyToHome(en);
        } else {
          turnToward(en.group, pPos.x, pPos.z, 9, dt);
          if (distToPlayer > lRange) {
            en.loseTargetTimer += dt;
            if (en.loseTargetTimer > 1.2) {
              disengageEnemyToHome(en);
            }
          } else {
            en.loseTargetTimer = 0;
          }
        }

        if (en.state === "CHASE") {
          let allySwingingNear = false;
          if (!en.isBoss && en.type === "guardian" && distToPlayer <= atkRange + 1.8) {
            for (let j = 0; j < refs.enemies.length; j++) {
              const other = refs.enemies[j];
              if (!other || other === en || other.state === "DEAD" || other.isBoss) continue;
              if ((other.state === "ATTACK_WINDUP" || other.state === "ATTACK_STRIKE") && other.group.position.distanceTo(pPos) <= 4.0) {
                allySwingingNear = true;
                break;
              }
            }
          }

          if (isBossActor && bossPhase >= 2 && en.bossSlamCooldown <= 0 && distToPlayer <= 6.4) {
            en.isSlamWindup = true;
            en.isChargeWindup = false;
            en.bossSlamCooldown = bossPhase === 3 ? 4.4 : 5.5;
            en.state = "ATTACK_WINDUP";
            en.stateTimer = 0.85;
            en.attackDidHit = false;
          } else if (isBossActor && bossPhase >= 2 && en.bossChargeCooldown <= 0 && distToPlayer >= 6.5 && distToPlayer <= 18.0 && Math.abs(pPos.y - ePos.y) < 3.0) {
            en.isChargeWindup = true;
            en.isSlamWindup = false;
            en.bossChargeCooldown = bossPhase === 3 ? 5.2 : 6.5;
            en.state = "ATTACK_WINDUP";
            en.stateTimer = 0.62;
            en.attackDidHit = false;
          } else if ((en.type === "silt_crawler" || en.type === "spider_boss") && distToPlayer >= 6.5 && distToPlayer <= 20.0) {
            en.webSpitCooldown = Math.max(0, (en.webSpitCooldown || 0) - dt);
            if (en.webSpitCooldown <= 0) {
              en.webSpitCooldown = en.type === "spider_boss" ? 3.2 : 4.2;
              if (en.type === "spider_boss" && bossPhase >= 3) {
                spawnWebGlobProjectile(en, -0.2);
                spawnWebGlobProjectile(en, 0);
                spawnWebGlobProjectile(en, 0.2);
              } else {
                spawnWebGlobProjectile(en, 0);
              }
            }
          }
          if (en.state === "CHASE" && distToPlayer <= atkRange && !allySwingingNear) {
            en.isSlamWindup = false;
            en.isChargeWindup = false;
            en.state = "ATTACK_WINDUP";
            en.stateTimer = wDur;
            en.attackDidHit = false;
          } else if (en.state === "CHASE" && distToPlayer > 0.1) {
            const steer = computeEnemySteerDir(en, enemyIndex || 0, refs.enemies, pPos);
            if (en.type === "stalker" && distToPlayer > 4.2 && distToPlayer < 11.0 && (en._aiDashCooldown || 0) <= 0) {
              en._aiDashTimer = 0.3;
              en._aiDashCooldown = 4.2;
            }
            if (allySwingingNear) {
              moveSpeed = chSpeed * 0.68;
              ePos.x += steer.tanX * moveSpeed * dt;
              ePos.z += steer.tanZ * moveSpeed * dt;
            } else {
              moveSpeed = chSpeed * ((en._aiDashTimer || 0) > 0 ? 1.75 : 1.0);
              ePos.x += steer.x * moveSpeed * dt;
              ePos.z += steer.z * moveSpeed * dt;
            }
          }
        }
      }
    } else if (en.state === "ATTACK_WINDUP") {
      const windupTurnRate = en.type === "brute" ? 5.5 : 10;
      turnToward(en.group, pPos.x, pPos.z, windupTurnRate, dt);
      en.stateTimer -= dt;
      const dur = en.isSlamWindup ? 0.85 : (en.isChargeWindup ? 0.62 : wDur);
      const p = 1 - Math.max(0, en.stateTimer) / dur;
      en.parts.rightArm.rotation.x = (en.isChargeWindup ? -2.45 : -2.25) * p;
      if (en.type === "stalker" || en.isSlamWindup || en.isChargeWindup) {
        en.parts.leftArm.rotation.x = (en.isChargeWindup ? -1.85 : -2.1) * p;
      }
      en.parts.bodyPivot.rotation.x = -0.15 * p;
      en.parts.telegraphMesh.material.emissive.setHex(
        en.isChargeWindup ? 0xffaa1d : (en.isSlamWindup ? 0xff4518 : 0xb83808)
      );

      if (en.parts.slamRing) {
        if (en.isSlamWindup) {
          en.parts.slamRing.visible = true;
          en.parts.slamRing.material.opacity = 0.25 + p * 0.55;
          en.parts.slamRing.scale.setScalar(0.35 + p * 0.65);
        } else {
          en.parts.slamRing.visible = false;
        }
      }

      if (en.stateTimer <= 0) {
        en.state = "ATTACK_STRIKE";
        en._strikeDuration = en.isChargeWindup ? 0.34 : 0.18;
        en.stateTimer = en._strikeDuration;
      }
    } else if (en.state === "ATTACK_STRIKE") {
      en.stateTimer -= dt;
      const sDur = en._strikeDuration || 0.18;
      const p = 1 - Math.max(0, en.stateTimer) / sDur;
      en.parts.rightArm.rotation.x = -2.25 + 2.85 * p;
      if (en.type === "stalker" || en.isSlamWindup || en.isChargeWindup) {
        en.parts.leftArm.rotation.x = -2.1 + 2.6 * p;
      }
      en.parts.bodyPivot.rotation.x = -0.15 + 0.35 * p;
      if (en.isChargeWindup) {
        ePos.x += Math.sin(en.group.rotation.y) * 15.5 * dt;
        ePos.z += Math.cos(en.group.rotation.y) * 15.5 * dt;
        if (Math.random() < 0.45) {
          spawnImpactSparks(new THREE.Vector3(ePos.x, ePos.y + 0.5, ePos.z), 0xff9b28, 3);
        }
      } else if (!en.isSlamWindup && en.type === "brute" && p < 0.6) {
        ePos.x += Math.sin(en.group.rotation.y) * 2.4 * dt;
        ePos.z += Math.cos(en.group.rotation.y) * 2.4 * dt;
      }

      if (!en.attackDidHit && (en.isChargeWindup ? distToPlayer <= 3.8 : p >= 0.45)) {
        if (en.isChargeWindup) {
          if (Math.abs(pPos.y - ePos.y) < 2.5) {
            en.attackDidHit = true;
            SoundFX.bossSlam();
            triggerCameraShake(0.28, 0.24);
            spawnImpactSparks(ePos.clone().add(new THREE.Vector3(0, 1.0, 0)), 0xff8c2b, 22);
            damagePlayer(40, ePos, "boss");
          }
        } else if (en.isSlamWindup) {
          en.attackDidHit = true;
          SoundFX.bossSlam();
          spawnImpactSparks(ePos.clone().add(new THREE.Vector3(0, 0.4, 0)), 0xff6b2b, bossPhase === 3 ? 40 : 28);
          triggerCameraShake(0.28, 0.24);
          if (distToPlayer <= (bossPhase === 3 ? 6.4 : 5.8) && Math.abs(pPos.y - ePos.y) < 2.6) {
            damagePlayer(bossPhase === 3 ? 46 : 42, ePos, "slam");
          }
        } else {
          en.attackDidHit = true;
          const forward = new THREE.Vector3(Math.sin(en.group.rotation.y), 0, Math.cos(en.group.rotation.y));
          const toPlayer = distToPlayer > 0.001
            ? new THREE.Vector3(dx / distToPlayer, 0, dz / distToPlayer)
            : forward;
          if (distToPlayer <= stkRange && Math.abs(pPos.y - ePos.y) < 2.4 && forward.dot(toPlayer) > 0.15) {
            damagePlayer(atkDmg, ePos, en.isBoss ? "boss" : (en.type || "guardian"));
          }
        }
      }

      if (en.stateTimer <= 0) {
        en.isSlamWindup = false;
        en.isChargeWindup = false;
        if (en.parts.slamRing) en.parts.slamRing.visible = false;
        en.state = "ATTACK_RECOVER";
        en.stateTimer = rDur;
        en.parts.telegraphMesh.material.emissive.setHex(0x000000);
      }
    } else if (en.state === "ATTACK_RECOVER") {
      en.stateTimer -= dt;
      const p = 1 - Math.max(0, en.stateTimer) / rDur;
      en.parts.rightArm.rotation.x = 0.6 * (1 - p);
      en.parts.leftArm.rotation.x *= 1 - p;
      en.parts.bodyPivot.rotation.x = 0.2 * (1 - p);
      if (en.stateTimer <= 0) {
        if (gameState.isDead || !isPlayerInsideTerritory(en, pPos)) {
          disengageEnemyToHome(en);
        } else {
          en.state = "CHASE";
        }
      }
    }
  } else {
    // --- ANCIENT ARCHER RANGED AI ---
    if (en.state === "STAGGER") {
      en.stateTimer -= dt;
      en.parts.bodyPivot.rotation.x = -0.22;
      en.parts.leftArm.rotation.x = -0.4;
      if (en.stateTimer <= 0) {
        en.parts.bodyPivot.rotation.x = 0;
        if (gameState.isDead || !isPlayerInsideTerritory(en, pPos)) {
          disengageEnemyToHome(en);
        } else {
          en.state = "CHASE";
        }
      }
    } else if (en.state === "PATROL") {
      en.parts.bodyPivot.rotation.x = 0;
      en.parts.telegraphMesh.material.emissive.setHex(0x000000);

      if (!gameState.isDead && (en.leashCooldown || 0) <= 0 && distToPlayer <= CONFIG.archerNoticeRange && isPlayerInsideTerritory(en, pPos)) {
        en.state = "CHASE";
        en.alertTimer = 1.3;
        en.loseTargetTimer = 0;
        alertNearbyAllies(en, 14);
      }

      if (en.state === "PATROL") {
        if (en.patrolWaitTimer > 0) {
          en.patrolWaitTimer -= dt;
        } else {
          const wp = en.patrolPoints[en.patrolIndex];
          const wdx = wp[0] - ePos.x;
          const wdz = wp[1] - ePos.z;
          const wDist = Math.hypot(wdx, wdz);
          if (wDist < 0.7) {
            en.patrolIndex = (en.patrolIndex + 1) % en.patrolPoints.length;
            en.patrolWaitTimer = 1.1;
          } else {
            moveSpeed = CONFIG.archerPatrolSpeed;
            turnToward(en.group, wp[0], wp[1], 6, dt);
            ePos.x += (wdx / wDist) * moveSpeed * dt;
            ePos.z += (wdz / wDist) * moveSpeed * dt;
          }
        }
      }
    } else if (en.state === "CHASE") {
      en.parts.bodyPivot.rotation.x = 0;
      en.parts.telegraphMesh.material.emissive.setHex(0x000000);

      if (gameState.isDead) {
        disengageEnemyToHome(en);
      } else {
        const homeAnchor = getEnemyHomeAnchor(en);
        const homeRadius = getEnemyHomeRadius(en);
        const enemyDistFromHome = Math.hypot(ePos.x - homeAnchor.x, ePos.z - homeAnchor.z);
        const playerDistFromHome = Math.hypot(pPos.x - homeAnchor.x, pPos.z - homeAnchor.z);

        if (playerDistFromHome > homeRadius || enemyDistFromHome > homeRadius) {
          disengageEnemyToHome(en);
        } else {
          turnToward(en.group, pPos.x, pPos.z, 10, dt);
          if (distToPlayer > CONFIG.archerLoseRange) {
            en.loseTargetTimer += dt;
            if (en.loseTargetTimer > 1.2) {
              disengageEnemyToHome(en);
            }
          } else {
            en.loseTargetTimer = 0;
          }

          if (en.state === "CHASE") {
            if (distToPlayer < CONFIG.archerMinRange && distToPlayer > 0.1) {
              // Backpedal away when player gets too close
              moveSpeed = CONFIG.archerMoveSpeed;
              ePos.x -= (dx / distToPlayer) * moveSpeed * dt;
              ePos.z -= (dz / distToPlayer) * moveSpeed * dt;
            } else if (distToPlayer > CONFIG.archerMaxRange) {
              // Move into optimal bow range
              moveSpeed = CONFIG.archerMoveSpeed;
              ePos.x += (dx / distToPlayer) * moveSpeed * dt;
              ePos.z += (dz / distToPlayer) * moveSpeed * dt;
            } else {
              // Within range -> aim and fire!
              en.state = "ATTACK_WINDUP";
              en.stateTimer = 0.85;
              en.attackDidHit = false;
            }
          }
        }
      }
    } else if (en.state === "ATTACK_WINDUP") {
      turnToward(en.group, pPos.x, pPos.z, 10, dt);
      en.stateTimer -= dt;
      en.parts.leftArm.rotation.set(-1.45, 0.1, 0);
      en.parts.rightArm.rotation.set(-1.3, -0.5, 0.2);
      en.parts.telegraphMesh.material.emissive.setHex(0xd436ff);

      if (en.stateTimer <= 0) {
        fireEnemyBallisticArrow(en);
        en.parts.telegraphMesh.material.emissive.setHex(0x000000);
        en.state = "ATTACK_RECOVER";
        en.stateTimer = 1.15;
      }
    } else if (en.state === "ATTACK_RECOVER") {
      turnToward(en.group, pPos.x, pPos.z, 6, dt);
      en.stateTimer -= dt;
      en.parts.leftArm.rotation.set(-0.35, 0, 0);
      en.parts.rightArm.rotation.set(-0.2, 0, 0);
      if (distToPlayer > 0.1) {
        if (!en._strafeSign) en._strafeSign = ((enemyIndex || 0) % 2 === 0) ? 1 : -1;
        const strafeSpeed = CONFIG.archerMoveSpeed * 0.58;
        const tanX = (-dz / distToPlayer) * en._strafeSign;
        const tanZ = (dx / distToPlayer) * en._strafeSign;
        moveSpeed = strafeSpeed;
        ePos.x += tanX * strafeSpeed * dt;
        ePos.z += tanZ * strafeSpeed * dt;
      }
      if (en.stateTimer <= 0) {
        if (gameState.isDead || !isPlayerInsideTerritory(en, pPos)) {
          disengageEnemyToHome(en);
        } else {
          en.state = "CHASE";
        }
      }
    }
  }

  // Gravity + terrain/obstacle collisions (flying enemies hover above floor)
  if (en.isFlyingEnemy) {
    const hoverTargetY = getTerrainHeight(ePos.x, ePos.z) + (en.hoverBaseY || 2.0) + Math.sin(en.animTime * 2.0) * 0.25;
    ePos.y += (hoverTargetY - ePos.y) * Math.min(1, dt * 6);
    en.parts.velocity.y = 0;
  } else {
    en.parts.velocity.y -= CONFIG.gravity * dt;
    ePos.y += en.parts.velocity.y * dt;
    const supportY = resolveEntityCollisions(
      ePos, prevY, en.parts.velocity, en.radius, en.height
    );
    if (ePos.y <= supportY || (en.parts.velocity.y <= 0 && ePos.y - supportY <= 0.35)) {
      ePos.y = supportY;
      en.parts.velocity.y = 0;
    }
  }

  // If chasing enemy got blocked by an obstacle wall, trigger brief lateral sidestep
  if (en.state === "CHASE" && moveSpeed > 0.5 && dt > 0.001) {
    const movedXZ = Math.hypot(ePos.x - prevX, ePos.z - prevZ);
    if (movedXZ < moveSpeed * dt * 0.25 && (en._sideStepTimer || 0) <= 0) {
      en._strafeSign = -(en._strafeSign || 1);
      en._sideStepTimer = 0.48;
    }
  }

  // Limb & torso stride animation during patrol/chase
  if (moveSpeed > 0.2) {
    en.animTime += dt * (moveSpeed * 1.9);
    const swing = Math.sin(en.animTime) * 0.55;
    en.parts.leftLeg.rotation.x = swing;
    en.parts.rightLeg.rotation.x = -swing;
    if (en.parts.spiderLegs) {
      for (let sl = 0; sl < en.parts.spiderLegs.length; sl++) {
        const leg = en.parts.spiderLegs[sl];
        const ph = en.animTime * 1.45 + (leg.userData.phase || 0);
        leg.rotation.y = Math.sin(ph) * 0.26;
        leg.rotation.x = Math.cos(ph) * 0.14;
      }
    }
    if (en.state === "PATROL" || en.state === "CHASE") {
      en.parts.leftArm.rotation.set(-swing * 0.55, 0, 0);
      en.parts.rightArm.rotation.set(swing * 0.5 - 0.15, 0, 0);
      en.parts.bodyPivot.position.y = Math.abs(Math.sin(en.animTime)) * 0.032;
      en.parts.bodyPivot.rotation.z = Math.sin(en.animTime) * 0.048;
      const targetHunch = en.state === "CHASE" ? 0.09 : 0;
      en.parts.bodyPivot.rotation.x += (targetHunch - en.parts.bodyPivot.rotation.x) * Math.min(1, dt * 10);
    }
  } else if (en.state === "PATROL" || en.state === "CHASE") {
    en.animTime += dt * 2.2;
    const damp = Math.max(0, 1 - dt * 10);
    en.parts.bodyPivot.position.y = Math.sin(en.animTime) * 0.02;
    en.parts.bodyPivot.rotation.z *= damp;
    en.parts.bodyPivot.rotation.x *= damp;
    en.parts.leftLeg.rotation.x *= damp;
    en.parts.rightLeg.rotation.x *= damp;
    en.parts.leftArm.rotation.x *= damp;
    en.parts.rightArm.rotation.x *= damp;
  }
}

export function syncNightSecretBosses(isNight) {
  if (gameState.inDungeon || !refs.scene) return;
  if (!refs.nightBossRefs) refs.nightBossRefs = { vaelen: null, onyxmaw: null };
  const specs = [
    { key: "vaelen", secretId: "night_boss_vaelen", kind: "astral_boss", name: "Vaelen, Pale Moon Stalker", x: -158, z: -118 },
    { key: "onyxmaw", secretId: "night_boss_onyxmaw", kind: "forge_boss", name: "Onyx-Maw Dread Construct", x: 164, z: 34 }
  ];
  for (let i = 0; i < specs.length; i++) {
    const sp = specs[i];
    let boss = refs.nightBossRefs[sp.key];
    if (isNight) {
      if (!boss) {
        boss = createDungeonMonster(sp.kind, [[sp.x, sp.z], [sp.x + 6, sp.z + 5]], sp.name);
        boss.nightSecretId = sp.secretId;
        boss.isNightSecretBoss = true;
        resetSingleEnemy(boss);
        refs.nightBossRefs[sp.key] = boss;
        if (!refs.enemies.includes(boss)) refs.enemies.push(boss);
      } else if (boss.state !== "DEAD") {
        boss.group.visible = true;
      }
    } else if (boss && boss.state !== "DEAD") {
      boss.group.visible = false;
      boss.state = "PATROL";
    }
  }
}

export function updateEnemies(dt) {
  updateWebGlobs(dt);
  const px = refs.playerGroup.position.x;
  const pz = refs.playerGroup.position.z;
  if (_prevPlayerPos && dt > 0.0005) {
    const pdx = px - _prevPlayerPos.x;
    const pdz = pz - _prevPlayerPos.z;
    if (Math.hypot(pdx, pdz) < 12) {
      const rawVx = Math.max(-22, Math.min(22, pdx / dt));
      const rawVz = Math.max(-22, Math.min(22, pdz / dt));
      _playerVelX += (rawVx - _playerVelX) * Math.min(1, dt * 12);
      _playerVelZ += (rawVz - _playerVelZ) * Math.min(1, dt * 12);
    } else {
      _playerVelX = 0;
      _playerVelZ = 0;
    }
  }
  _prevPlayerPos = { x: px, z: pz };
  const activeSq = CONFIG.enemyActiveRadius * CONFIG.enemyActiveRadius;

  for (let i = 0; i < refs.enemies.length; i++) {
    const en = refs.enemies[i];
    const dx = en.group.position.x - px;
    const dz = en.group.position.z - pz;
    const distSq = dx * dx + dz * dz;

    // Only draw and update enemies near the player (keep chasing ones updating until they lose target)
    if (distSq > activeSq && (en.state === "PATROL" || en.state === "DEAD")) {
      if (en.group.visible) en.group.visible = false;
      continue;
    }

    if (en.state !== "DEAD" || en.stateTimer <= 2.8) {
      if (!en.group.visible) en.group.visible = true;
    }
    updateSingleEnemy(en, dt, i);
  }
}

