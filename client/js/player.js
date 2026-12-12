// ============================================================================
// CHARACTER, WEAPONS, BOW/SPEAR, MOVEMENT, COMBAT & THIRD-PERSON CAMERA
// ============================================================================
import { CONFIG, WEAPON_STATS, WEAPON_UPGRADE_RECIPES } from "./config.js";
import { getCatalogEntry } from "./catalog.js";
import { gameState, keys, inputState, camState, refs } from "./state.js";
import { SoundFX } from "./audio.js";
import { getTerrainHeight, getNearbyColliders, resolveEntityCollisions, updateDayNight, updateWorldStreaming, updateSunShadow, isNightTime } from "./world.js";
import { spawnDustPuff, spawnImpactSparks, spawnSlashArc, spawnParryBurst, spawnFloatingDamage, showCombatToast, triggerCameraShake, triggerHitStop, triggerDirectionalHit, clearFloatingDamages } from "./effects.js";
import { damageEnemy, resetAllEnemies, clearWebGlobs } from "./enemies.js";
import { getOathDamageMult, getOathRegenMult, clearOathAllies } from "./oath.js";
import { HIDDEN_WEAPONS } from "./hiddenRelics.js";
import { tryDamageBreakableWalls } from "./secrets.js";
import { resetHorse, resetCamel, resetElephant, resetChariot, resetBird, resetFuelCrystals, updateHorseMovementMounted, updateCamelMounted, updateElephantMounted, tryElephantStomp, updateChariotDriving, updateBirdFlight, getBirdSeatPosition, getChariotDriverPosition, getCamelSeatPosition, getElephantSeatPosition } from "./mounts.js";
import { resetCollectables, closeDialogue, toggleInventoryModal } from "./worldLife.js";
import { clearMagicEffects } from "./magic.js";
import { updateHUD } from "./ui.js";
import { isWeaponUnlocked, completeOnboardingStep } from "./modes.js";

export function buildHeroVisual(cloakHex) {
  const group = new THREE.Group();
  const rollPivot = new THREE.Group();
  rollPivot.position.y = 0.9;
  group.add(rollPivot);

  const visual = new THREE.Group();
  visual.position.y = -0.9;
  rollPivot.add(visual);

  const tunicMat = new THREE.MeshLambertMaterial({ color: 0x2d5b7c });
  const armorMat = new THREE.MeshLambertMaterial({ color: 0xc29b48 });
  const capeMat = new THREE.MeshLambertMaterial({ color: cloakHex || 0x8f2929, side: THREE.DoubleSide });
  const skinMat = new THREE.MeshLambertMaterial({ color: 0xe6bfa0 });
  const bootMat = new THREE.MeshLambertMaterial({ color: 0x422e20 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x9ef7ff });

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.34), tunicMat);
  torso.position.y = 1.08;
  torso.castShadow = true;
  visual.add(torso);

  // Golden shoulder/chest trim & shoulder pauldrons
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.24, 0.38), armorMat);
  chestPlate.position.y = 1.26;
  chestPlate.castShadow = true;
  visual.add(chestPlate);

  [-0.36, 0.36].forEach(function (px) {
    const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.28), armorMat);
    pauldron.position.set(px, 1.38, 0);
    pauldron.rotation.z = px > 0 ? -0.18 : 0.18;
    pauldron.castShadow = true;
    visual.add(pauldron);
  });

  // Belt, brass buckle & segmented lamellar tasset skirt
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 0.36), bootMat);
  belt.position.y = 0.76;
  visual.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.06), armorMat);
  buckle.position.set(0, 0.76, 0.18);
  visual.add(buckle);
  [-0.2, 0, 0.2].forEach(function (tx) {
    const tassetFront = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.04), armorMat);
    tassetFront.position.set(tx, 0.62, 0.17);
    tassetFront.rotation.x = -0.14;
    visual.add(tassetFront);
    const tassetBack = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.04), bootMat);
    tassetBack.position.set(tx, 0.62, -0.17);
    tassetBack.rotation.x = 0.14;
    visual.add(tassetBack);
  });

  // Head & ancient hood
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.62;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.245, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), capeMat);
  hood.rotation.x = -0.25;
  hood.castShadow = true;
  headGroup.add(hood);

  // Subtle glowing eyes facing +Z
  [-0.075, 0.075].forEach(function (ex) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.03, 0.04), eyeMat);
    eye.position.set(ex, 0.02, 0.20);
    headGroup.add(eye);
  });
  visual.add(headGroup);

  // Flowing chlamys cloak & bronze fibula shoulder clasp
  const fibula = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.04, 10), armorMat);
  fibula.rotation.x = Math.PI / 2;
  fibula.position.set(0.24, 1.38, 0.18);
  visual.add(fibula);

  const capePivot = new THREE.Group();
  capePivot.position.set(0, 1.38, -0.18);
  const capeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.86, 0.05), capeMat);
  capeMesh.position.y = -0.43;
  capeMesh.castShadow = true;
  capePivot.add(capeMesh);
  visual.add(capePivot);

  // Arms (pivoted at shoulders)
  function makeArm(sideX) {
    const pivot = new THREE.Group();
    pivot.position.set(sideX, 1.35, 0);
    const armMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.58, 0.16), tunicMat);
    armMesh.position.y = -0.25;
    armMesh.castShadow = true;
    pivot.add(armMesh);
    const bracer = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), armorMat);
    bracer.position.y = -0.44;
    pivot.add(bracer);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), skinMat);
    hand.position.y = -0.56;
    pivot.add(hand);
    visual.add(pivot);
    return pivot;
  }
  const leftArm = makeArm(-0.39);
  const rightArm = makeArm(0.39);

  // Shield on Left Arm (rimmed round shield with bronze studs & inner ring)
  const shieldGroup = new THREE.Group();
  shieldGroup.position.set(-0.14, -0.36, 0.05);
  const shieldMat = new THREE.MeshStandardMaterial({ color: 0x3b4d63, metalness: 0.35, roughness: 0.6 });
  const shieldBody = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.07, 12), shieldMat);
  shieldBody.rotation.z = Math.PI / 2;
  shieldBody.castShadow = true;
  shieldGroup.add(shieldBody);
  const shieldRim = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.04, 6, 16), armorMat);
  shieldRim.rotation.y = Math.PI / 2;
  shieldGroup.add(shieldRim);
  const shieldInnerRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.02, 6, 12), armorMat);
  shieldInnerRing.rotation.y = Math.PI / 2;
  shieldInnerRing.position.x = -0.03;
  shieldGroup.add(shieldInnerRing);
  const shieldBoss = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), armorMat);
  shieldBoss.position.x = -0.05;
  shieldGroup.add(shieldBoss);
  for (let s = 0; s < 8; s++) {
    const sa = (s / 8) * Math.PI * 2;
    const stud = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), armorMat);
    stud.position.set(-0.04, Math.cos(sa) * 0.34, Math.sin(sa) * 0.34);
    shieldGroup.add(stud);
  }
  leftArm.add(shieldGroup);

  // Sword in Right Hand (Bronze/Iron Age leaf-shaped blade with central ridge & crescent guard)
  const swordPivot = new THREE.Group();
  swordPivot.position.set(0, -0.56, 0.04);
  swordPivot.rotation.x = Math.PI * 0.42;
  const hiltMat = new THREE.MeshLambertMaterial({ color: 0x3a2417 });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xdbe4ed,
    metalness: 0.72,
    roughness: 0.25
  });
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 8), hiltMat);
  swordPivot.add(grip);
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), armorMat);
  pommel.position.y = -0.14;
  swordPivot.add(pommel);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.07), armorMat);
  guard.position.y = 0.13;
  swordPivot.add(guard);
  [-0.13, 0.13].forEach(function (gx) {
    const horn = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.06), armorMat);
    horn.position.set(gx, 0.155, 0);
    horn.rotation.z = gx > 0 ? 0.5 : -0.5;
    swordPivot.add(horn);
  });
  const bladeBase = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.38, 0.028), bladeMat);
  bladeBase.position.y = 0.34;
  bladeBase.castShadow = true;
  swordPivot.add(bladeBase);
  const bladeLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.54, 0.032), bladeMat);
  bladeLeaf.position.y = 0.78;
  bladeLeaf.castShadow = true;
  swordPivot.add(bladeLeaf);
  const bladeRidge = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.88, 0.044), armorMat);
  bladeRidge.position.y = 0.6;
  swordPivot.add(bladeRidge);
  const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.24, 4), bladeMat);
  bladeTip.rotation.y = Math.PI / 4;
  bladeTip.position.y = 1.17;
  bladeTip.castShadow = true;
  swordPivot.add(bladeTip);
  rightArm.add(swordPivot);

  // Ancient Bow on Left Hand (3-part Recurve Composite Bow with Siyah tips & Crystal Sight)
  const bowWoodMat = new THREE.MeshLambertMaterial({ color: 0x6b4226 });
  const hornTipMat = new THREE.MeshLambertMaterial({ color: 0xd8cba8 });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x7df5ff,
    emissive: 0x25c8e8,
    emissiveIntensity: 1.1,
    roughness: 0.2
  });
  const stringMat = new THREE.MeshBasicMaterial({ color: 0xeae0cc });

  const bowGroup = new THREE.Group();
  bowGroup.position.set(-0.04, -0.52, 0.12);
  bowGroup.rotation.x = Math.PI * 0.08;

  const bowGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.26, 8), armorMat);
  bowGroup.add(bowGrip);

  const upperLimb = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 0.44, 8), bowWoodMat);
  upperLimb.position.set(0, 0.31, -0.07);
  upperLimb.rotation.x = -0.32;
  upperLimb.castShadow = true;
  bowGroup.add(upperLimb);

  const upperSiyah = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.024, 0.24, 7), hornTipMat);
  upperSiyah.position.set(0, 0.57, -0.1);
  upperSiyah.rotation.x = 0.42;
  bowGroup.add(upperSiyah);

  const lowerLimb = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.024, 0.44, 8), bowWoodMat);
  lowerLimb.position.set(0, -0.31, -0.07);
  lowerLimb.rotation.x = 0.32;
  lowerLimb.castShadow = true;
  bowGroup.add(lowerLimb);

  const lowerSiyah = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.015, 0.24, 7), hornTipMat);
  lowerSiyah.position.set(0, -0.57, -0.1);
  lowerSiyah.rotation.x = -0.42;
  bowGroup.add(lowerSiyah);

  const bowString = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.24, 6), stringMat);
  bowString.position.set(0, 0, -0.07);
  bowGroup.add(bowString);

  // Glowing Crystal Sight mounted on bow riser
  const crystalSightGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), crystalMat);
  crystalSightGem.position.set(0.055, 0.11, 0.03);
  bowGroup.add(crystalSightGem);

  // Nocked arrow preview
  const bowNockedArrow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.82, 6),
    bowWoodMat
  );
  bowNockedArrow.rotation.x = Math.PI / 2;
  bowNockedArrow.position.set(0.04, 0.05, 0.18);
  bowGroup.add(bowNockedArrow);

  bowGroup.visible = false;
  leftArm.add(bowGroup);

  // Quiver on back
  const quiverGroup = new THREE.Group();
  quiverGroup.position.set(-0.18, 1.14, -0.25);
  quiverGroup.rotation.z = -0.32;
  const quiverBody = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.62, 8), bootMat);
  quiverBody.castShadow = true;
  quiverGroup.add(quiverBody);
  [-0.03, 0, 0.03].forEach(function (qx) {
    const fletch = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.04), capeMat);
    fletch.position.set(qx, 0.35, (qx === 0 ? 0.02 : -0.02));
    quiverGroup.add(fletch);
  });
  quiverGroup.visible = false;
  visual.add(quiverGroup);

  // Ancient Spear in Right Hand (hidden until weapon === "spear")
  const spearGroup = buildSpearMesh();
  spearGroup.position.set(0, -0.56, 0.04);
  spearGroup.rotation.x = Math.PI * 0.22;
  spearGroup.visible = false;
  rightArm.add(spearGroup);

  // Double Swords (Forward-curved Kopis twin blades with knuckle-guards)
  const dualBladeMats = [];
  function buildDualBladeMesh() {
    const g = new THREE.Group();
    const dualBladeMat = new THREE.MeshStandardMaterial({
      color: 0xe3eef7,
      emissive: 0x164a5e,
      emissiveIntensity: 0.35,
      metalness: 0.78,
      roughness: 0.2
    });
    dualBladeMats.push(dualBladeMat);
    const dGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 8), hiltMat);
    g.add(dGrip);
    const dKnuckle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.09), armorMat);
    dKnuckle.position.set(0, 0, 0.065);
    g.add(dKnuckle);
    const dGuard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.08), armorMat);
    dGuard.position.y = 0.12;
    g.add(dGuard);
    const dLower = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.36, 0.025), dualBladeMat);
    dLower.position.set(0, 0.3, -0.01);
    dLower.rotation.x = -0.1;
    dLower.castShadow = true;
    g.add(dLower);
    const dUpper = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.44, 0.026), dualBladeMat);
    dUpper.position.set(0, 0.65, 0.03);
    dUpper.rotation.x = 0.18;
    dUpper.castShadow = true;
    g.add(dUpper);
    const dTip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 4), dualBladeMat);
    dTip.rotation.y = Math.PI / 4;
    dTip.rotation.x = 0.26;
    dTip.position.set(0, 0.94, 0.08);
    dTip.castShadow = true;
    g.add(dTip);
    return g;
  }

  const dualRightSword = buildDualBladeMesh();
  dualRightSword.position.set(0, -0.56, 0.04);
  dualRightSword.rotation.x = Math.PI * 0.44;
  dualRightSword.visible = false;
  rightArm.add(dualRightSword);

  const dualLeftSword = buildDualBladeMesh();
  dualLeftSword.position.set(0, -0.56, 0.04);
  dualLeftSword.rotation.x = Math.PI * 0.44;
  dualLeftSword.visible = false;
  leftArm.add(dualLeftSword);

  // Bearded Battle Axe in Right Hand (hidden until weapon === "axe")
  const axeGroup = new THREE.Group();
  axeGroup.position.set(0, -0.56, 0.04);
  axeGroup.rotation.x = Math.PI * 0.42;
  const axeHeadMat = new THREE.MeshStandardMaterial({
    color: 0xd0d8e2,
    emissive: 0x000000,
    metalness: 0.78,
    roughness: 0.28
  });
  const axeHaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 1.38, 8), bowWoodMat);
  axeHaft.position.y = 0.5;
  axeHaft.castShadow = true;
  axeGroup.add(axeHaft);
  const axePommel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.1, 8), armorMat);
  axePommel.position.y = -0.2;
  axeGroup.add(axePommel);
  const axeCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.052, 0.16, 8), armorMat);
  axeCollar.position.y = 1.02;
  axeGroup.add(axeCollar);
  const axeSocket = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.16), axeHeadMat);
  axeSocket.position.set(0, 1.02, 0.06);
  axeSocket.castShadow = true;
  axeGroup.add(axeSocket);
  const axeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.46, 0.34), axeHeadMat);
  axeBlade.position.set(0, 0.96, 0.25);
  axeBlade.rotation.x = 0.12;
  axeBlade.castShadow = true;
  axeGroup.add(axeBlade);
  const axeBeard = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.26, 4), axeHeadMat);
  axeBeard.position.set(0, 0.72, 0.31);
  axeBeard.rotation.x = Math.PI;
  axeBeard.scale.set(0.25, 1.0, 1.1);
  axeGroup.add(axeBeard);
  const axeBackSpike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 5), axeHeadMat);
  axeBackSpike.position.set(0, 1.02, -0.14);
  axeBackSpike.rotation.x = -Math.PI / 2;
  axeGroup.add(axeBackSpike);
  axeGroup.visible = false;
  rightArm.add(axeGroup);

  // Seismic War Hammer in Right Hand (hidden until weapon === "hammer")
  const hammerGroup = new THREE.Group();
  hammerGroup.position.set(0, -0.58, 0.05);
  hammerGroup.rotation.x = Math.PI * 0.42;
  const hammerHeadMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4b2,
    emissive: 0x000000,
    metalness: 0.82,
    roughness: 0.32
  });
  const hamHaft = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 1.54, 8), hiltMat);
  hamHaft.position.y = 0.56;
  hamHaft.castShadow = true;
  hammerGroup.add(hamHaft);
  const hamGripBand = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.14, 8), armorMat);
  hamGripBand.position.y = -0.18;
  hammerGroup.add(hamGripBand);
  const hamHeadCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.064, 0.18, 8), armorMat);
  hamHeadCollar.position.y = 1.18;
  hammerGroup.add(hamHeadCollar);
  const hamBlock = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.44), hammerHeadMat);
  hamBlock.position.set(0, 1.24, 0.06);
  hamBlock.castShadow = true;
  hammerGroup.add(hamBlock);
  const hamStrikeFace = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.09, 8), armorMat);
  hamStrikeFace.rotation.x = Math.PI / 2;
  hamStrikeFace.position.set(0, 1.24, 0.3);
  hammerGroup.add(hamStrikeFace);
  const hamPick = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 4), hammerHeadMat);
  hamPick.rotation.x = -Math.PI / 2;
  hamPick.position.set(0, 1.24, -0.26);
  hammerGroup.add(hamPick);
  hammerGroup.visible = false;
  rightArm.add(hammerGroup);

  // Legs with bronze shin greaves above leather boots
  function makeLeg(sideX) {
    const pivot = new THREE.Group();
    pivot.position.set(sideX, 0.72, 0);
    const legMesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.52, 0.2), bootMat);
    legMesh.position.y = -0.26;
    legMesh.castShadow = true;
    pivot.add(legMesh);
    const greave = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.32, 0.12), armorMat);
    greave.position.set(0, -0.36, 0.055);
    pivot.add(greave);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.18, 0.28), bootMat);
    foot.position.set(0, -0.61, 0.04);
    foot.castShadow = true;
    pivot.add(foot);
    visual.add(pivot);
    return pivot;
  }
  const leftLeg = makeLeg(-0.15);
  const rightLeg = makeLeg(0.15);

  return {
    group: group,
    visual: visual,
    parts: {
      rollPivot: rollPivot,
      headGroup: headGroup,
      leftArm: leftArm,
      rightArm: rightArm,
      leftLeg: leftLeg,
      rightLeg: rightLeg,
      capePivot: capePivot,
      swordPivot: swordPivot,
      shieldGroup: shieldGroup,
      bowGroup: bowGroup,
      bowNockedArrow: bowNockedArrow,
      quiverGroup: quiverGroup,
      spearGroup: spearGroup,
      dualRightSword: dualRightSword,
      dualLeftSword: dualLeftSword,
      axeGroup: axeGroup,
      hammerGroup: hammerGroup,
      weaponGlowMats: {
        sword: bladeMat,
        bow: crystalMat,
        spear: spearGroup.userData ? spearGroup.userData.headMat : null,
        dualswords: dualBladeMats,
        axe: axeHeadMat,
        hammer: hammerHeadMat
      },
      animTime: 0,
      velocity: new THREE.Vector3(0, 0, 0)
    }
  };
}

export function createCharacter() {
  const built = buildHeroVisual(0x8f2929);
  refs.playerGroup = built.group;
  refs.playerVisual = built.visual;
  refs.playerParts = built.parts;

  const startY = getTerrainHeight(0, 0);
  refs.playerGroup.position.set(0, startY, 0);
  refs.playerGroup.rotation.y = Math.PI;
  refs.scene.add(refs.playerGroup);
}

export function buildSpearMesh() {
  const group = new THREE.Group();
  const shaftMat = new THREE.MeshLambertMaterial({ color: 0x6b472b });
  const bronzeMat = new THREE.MeshLambertMaterial({ color: 0xc29b48 });
  const spearHeadMat = new THREE.MeshStandardMaterial({
    color: 0xdbe7f2,
    emissive: 0x1c657a,
    emissiveIntensity: 0.35,
    metalness: 0.78,
    roughness: 0.22
  });

  // Built along +Y so quaternion.setFromUnitVectors(UP, dir) points spearhead forward
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 2.25, 8), shaftMat);
  shaft.position.y = 0.32;
  shaft.castShadow = true;
  group.add(shaft);

  // Butt-spike (sauroter) at base of spear shaft
  const buttSpike = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.22, 6), bronzeMat);
  buttSpike.rotation.x = Math.PI;
  buttSpike.position.y = -0.9;
  group.add(buttSpike);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.18, 8), bronzeMat);
  collar.position.y = 1.42;
  group.add(collar);

  const crossLug = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.04), bronzeMat);
  crossLug.position.y = 1.48;
  group.add(crossLug);

  // Leaf-shaped ribbed spearhead
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.5, 4), spearHeadMat);
  head.rotation.y = Math.PI / 4;
  head.scale.set(1.15, 1.0, 0.55);
  head.position.y = 1.74;
  head.castShadow = true;
  group.add(head);
  const headRib = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.36, 0.048), bronzeMat);
  headRib.position.y = 1.66;
  group.add(headRib);
  group.userData.headMat = spearHeadMat;

  return group;
}

export function buildArrowMesh(isEnemyArrow) {
  const group = new THREE.Group();
  const shaftMat = new THREE.MeshLambertMaterial({ color: isEnemyArrow ? 0x3b2830 : 0x7c5333 });
  const tipMat = new THREE.MeshStandardMaterial({
    color: isEnemyArrow ? 0xff4df0 : 0xdbe6f0,
    emissive: isEnemyArrow ? 0xa3149e : 0x2a7a96,
    emissiveIntensity: isEnemyArrow ? 0.9 : 0.4,
    metalness: 0.7,
    roughness: 0.25
  });
  const fletchMat = new THREE.MeshBasicMaterial({ color: isEnemyArrow ? 0xd94fff : 0x7eeeff });

  // Arrow built along +Y so quaternion.setFromUnitVectors(UP, dir) aligns tip forward
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.85, 6), shaftMat);
  group.add(shaft);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.16, 6), tipMat);
  tip.position.y = 0.48;
  group.add(tip);

  const fletch1 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, 0.01), fletchMat);
  fletch1.position.y = -0.34;
  group.add(fletch1);

  const fletch2 = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.16, 0.09), fletchMat);
  fletch2.position.y = -0.34;
  group.add(fletch2);

  return group;
}

function wrapCamAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function computeLockOnYaw(dx, dz) {
  return Math.atan2(-dx, -dz);
}

export function resolveCameraColliderDist(targetPos, baseDist, sinYaw, cosYaw, sinPitch, cosPitch, getGroundFn, getCollidersFn) {
  let desiredDist = baseDist;
  const steps = 16;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const testDist = baseDist * t;
    const tx = targetPos.x + testDist * sinYaw * cosPitch;
    const ty = targetPos.y + testDist * sinPitch;
    const tz = targetPos.z + testDist * cosYaw * cosPitch;

    const minGroundY = getGroundFn(tx, tz) + 0.45;
    if (ty < minGroundY) {
      desiredDist = Math.max(1.6, testDist * 0.9);
      break;
    }

    let hitWall = false;
    const camCols = getCollidersFn(tx, tz);
    for (let c = 0; c < camCols.length; c++) {
      const col = camCols[c];
      if (col.type === "box" && ty >= col.bottomY && ty <= col.topY) {
        if (tx >= col.minX - 0.28 && tx <= col.maxX + 0.28 &&
            tz >= col.minZ - 0.28 && tz <= col.maxZ + 0.28) {
          desiredDist = Math.max(1.6, testDist * 0.86);
          hitWall = true;
          break;
        }
      } else if (col.type === "cylinder") {
        const minY = typeof col.bottomY === "number" ? col.bottomY : -999;
        const maxY = typeof col.topY === "number" ? col.topY : 999;
        if (ty >= minY && ty <= maxY && Math.hypot(tx - col.x, tz - col.z) <= (col.radius || 0.5) + 0.28) {
          desiredDist = Math.max(1.6, testDist * 0.86);
          hitWall = true;
          break;
        }
      }
    }
    if (hitWall) break;
  }
  return desiredDist;
}

export function toggleTargetLockOn(forceOff) {
  if (forceOff === true || camState.lockedEnemyIndex >= 0) {
    camState.lockedEnemyIndex = -1;
    return false;
  }
  if (!refs.playerGroup || !refs.enemies || refs.enemies.length === 0) return false;

  const pPos = refs.playerGroup.position;
  const fwdX = -Math.sin(camState.yaw);
  const fwdZ = -Math.cos(camState.yaw);
  let bestIdx = -1;
  let bestScore = Infinity;
  let fallbackIdx = -1;
  let fallbackDist = 14;

  for (let i = 0; i < refs.enemies.length; i++) {
    const en = refs.enemies[i];
    if (!en || en.state === "DEAD") continue;
    const dx = en.group.position.x - pPos.x;
    const dz = en.group.position.z - pPos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 32 || dist < 0.01) continue;
    const dot = (dx / dist) * fwdX + (dz / dist) * fwdZ;
    if (dot > 0.15) {
      const score = dist * (1.35 - dot * 0.6);
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    if (dist < fallbackDist) {
      fallbackDist = dist;
      fallbackIdx = i;
    }
  }

  const chosen = bestIdx !== -1 ? bestIdx : fallbackIdx;
  if (chosen !== -1) {
    camState.lockedEnemyIndex = chosen;
    SoundFX.uiClick();
    showCombatToast("Locked On: " + (refs.enemies[chosen].name || "Enemy"), 0.85);
    return true;
  }
  return false;
}

export function updateCamera(dt) {
  const blendTarget = gameState.isAiming ? 1 : 0;
  gameState.aimBlend += (blendTarget - gameState.aimBlend) * Math.min(1, dt * 12);

  const mountTarget = gameState.isMounted ? 1 : 0;
  gameState.mountBlend += (mountTarget - gameState.mountBlend) * Math.min(1, dt * 8);

  const camelTarget = gameState.isOnCamel ? 1 : 0;
  gameState.camelBlend += (camelTarget - gameState.camelBlend) * Math.min(1, dt * 8);

  const elephantTarget = gameState.isOnElephant ? 1 : 0;
  gameState.elephantBlend += (elephantTarget - gameState.elephantBlend) * Math.min(1, dt * 8);

  const chariotTarget = gameState.isInChariot ? 1 : 0;
  gameState.chariotBlend += (chariotTarget - gameState.chariotBlend) * Math.min(1, dt * 8);

  const birdTarget = gameState.isOnBird ? 1 : 0;
  gameState.birdBlend += (birdTarget - gameState.birdBlend) * Math.min(1, dt * 8);

  const isChargingChariot = gameState.isInChariot && refs.chariotState && Math.abs(refs.chariotState.speed) > 13.5;
  const isBoostingBird = gameState.isOnBird && refs.birdState && refs.birdState.isFlying && refs.birdState.forwardSpeed > 18.0;
  const isCamelSprint = gameState.isOnCamel && refs.camelState && refs.camelState.speed > 11.5;
  const isElephantCharge = gameState.isOnElephant && refs.elephantState && refs.elephantState.speed > 8.2;

  // Smooth FOV transition: Normal (baseFov) -> Gallop/Flight (+6) -> Over-Shoulder Aim -> Crystal Sight
  const baseFov = (gameState.settings && gameState.settings.fov) || CONFIG.normalFov;
  let targetFov = baseFov;
  if (gameState.isCrystalSight) targetFov = CONFIG.crystalFov;
  else if (gameState.isAiming) targetFov = Math.min(CONFIG.aimFov, baseFov - 6);
  else if ((gameState.isMounted && gameState.isGalloping) || isCamelSprint || isElephantCharge || isChargingChariot || isBoostingBird) targetFov = baseFov + 6;

  if (Math.abs(refs.camera.fov - targetFov) > 0.05) {
    refs.camera.fov += (targetFov - refs.camera.fov) * Math.min(1, dt * 10);
    refs.camera.updateProjectionMatrix();
  }

  // Smooth scroll-wheel zoom
  const tgtScrollDist = typeof camState.targetDistance === "number" ? camState.targetDistance : camState.distance;
  camState.distance += (tgtScrollDist - camState.distance) * Math.min(1, dt * 14);
  if (camState.manualOrbitTimer > 0) {
    camState.manualOrbitTimer = Math.max(0, camState.manualOrbitTimer - dt);
  }

  // Subtle physical landing dip
  if (camState._wasGrounded === false && gameState.isGrounded && refs.playerParts && refs.playerParts.velocity.y <= 0) {
    camState.landingDip = -0.2;
  }
  camState._wasGrounded = gameState.isGrounded;
  camState.landingDip = (camState.landingDip || 0) + (0 - (camState.landingDip || 0)) * Math.min(1, dt * 12);

  // Target lock-on framing or mount auto-follow
  if (gameState.screenMode === "playing" && !gameState.isDead && camState.lockedEnemyIndex >= 0) {
    const lockedEn = refs.enemies[camState.lockedEnemyIndex];
    const pPos = refs.playerGroup.position;
    if (!lockedEn || lockedEn.state === "DEAD" || lockedEn.group.position.distanceTo(pPos) > 36) {
      camState.lockedEnemyIndex = -1;
    } else {
      const dx = lockedEn.group.position.x - pPos.x;
      const dz = lockedEn.group.position.z - pPos.z;
      const desiredYaw = computeLockOnYaw(dx, dz);
      const steerRate = camState.isDragging ? 2.5 : 8.5;
      camState.yaw += wrapCamAngle(desiredYaw - camState.yaw) * Math.min(1, dt * steerRate);
      const dy = (lockedEn.group.position.y + (lockedEn.height || 1.8) * 0.5) - (pPos.y + 1.45);
      const desiredPitch = Math.max(0.16, Math.min(0.68, 0.34 - dy * 0.035));
      camState.pitch += (desiredPitch - camState.pitch) * Math.min(1, dt * 5.5);
    }
  } else if (gameState.screenMode === "playing" && !isModalOpen() && !gameState.isAiming && (camState.manualOrbitTimer || 0) <= 0) {
    let activeVehicleGroup = null;
    let isVehicleMoving = false;
    if (gameState.isMounted && refs.horseGroup && refs.horseState && refs.horseState.speed > 2.5) {
      activeVehicleGroup = refs.horseGroup;
      isVehicleMoving = true;
    } else if (gameState.isOnCamel && refs.camelGroup && refs.camelState && refs.camelState.speed > 2.0) {
      activeVehicleGroup = refs.camelGroup;
      isVehicleMoving = true;
    } else if (gameState.isOnElephant && refs.elephantGroup && refs.elephantState && refs.elephantState.speed > 2.0) {
      activeVehicleGroup = refs.elephantGroup;
      isVehicleMoving = true;
    } else if (gameState.isInChariot && refs.chariotGroup && refs.chariotState && Math.abs(refs.chariotState.speed) > 2.5) {
      activeVehicleGroup = refs.chariotGroup;
      isVehicleMoving = true;
    } else if (gameState.isOnBird && refs.birdGroup && refs.birdState && refs.birdState.isFlying) {
      activeVehicleGroup = refs.birdGroup;
      isVehicleMoving = true;
    }
    if (isVehicleMoving && activeVehicleGroup) {
      const rotY = activeVehicleGroup.rotation.y;
      const followYaw = computeLockOnYaw(Math.sin(rotY), Math.cos(rotY));
      camState.yaw += wrapCamAngle(followYaw - camState.yaw) * Math.min(1, dt * 2.1);
    }
  }

  const rightX = Math.cos(camState.yaw);
  const rightZ = -Math.sin(camState.yaw);
  const vehicleBlend = Math.max(gameState.mountBlend, gameState.camelBlend, gameState.elephantBlend, gameState.chariotBlend, gameState.birdBlend);
  const shoulder = (CONFIG.aimShoulderOffset + 0.15 * vehicleBlend) * gameState.aimBlend;
  const rideHeight =
    CONFIG.mountCameraHeightBoost * gameState.mountBlend +
    CONFIG.camelCameraHeightBoost * gameState.camelBlend +
    CONFIG.elephantCameraHeightBoost * gameState.elephantBlend +
    CONFIG.chariotCameraHeightBoost * gameState.chariotBlend +
    CONFIG.birdCameraHeightBoost * gameState.birdBlend;

  const rawTargetX = refs.playerGroup.position.x + rightX * shoulder;
  const rawTargetY = refs.playerGroup.position.y + 1.45 + rideHeight * (1 - 0.65 * gameState.aimBlend) + 0.14 * gameState.aimBlend + (camState.landingDip || 0);
  const rawTargetZ = refs.playerGroup.position.z + rightZ * shoulder;

  if (!camState.smoothTarget || Math.hypot(rawTargetX - camState.smoothTarget.x, rawTargetZ - camState.smoothTarget.z) > 10 || Math.abs(rawTargetY - camState.smoothTarget.y) > 8) {
    camState.smoothTarget = new THREE.Vector3(rawTargetX, rawTargetY, rawTargetZ);
    camState.currentDist = null;
  } else {
    const xzAlpha = Math.min(1, dt * 24);
    const yAlpha = Math.min(1, dt * 15);
    camState.smoothTarget.x += (rawTargetX - camState.smoothTarget.x) * xzAlpha;
    camState.smoothTarget.y += (rawTargetY - camState.smoothTarget.y) * yAlpha;
    camState.smoothTarget.z += (rawTargetZ - camState.smoothTarget.z) * xzAlpha;
  }
  const target = camState.smoothTarget;

  const cosPitch = Math.cos(camState.pitch);
  const sinPitch = Math.sin(camState.pitch);
  const sinYaw = Math.sin(camState.yaw);
  const cosYaw = Math.cos(camState.yaw);

  const normalRideDist =
    camState.distance +
    CONFIG.mountCameraDistBoost * gameState.mountBlend +
    CONFIG.camelCameraDistBoost * gameState.camelBlend +
    CONFIG.elephantCameraDistBoost * gameState.elephantBlend +
    CONFIG.chariotCameraDistBoost * gameState.chariotBlend +
    CONFIG.birdCameraDistBoost * gameState.birdBlend;
  const aimRideDist = CONFIG.aimCameraDist + 0.85 * vehicleBlend;
  const baseDist = normalRideDist + (aimRideDist - normalRideDist) * gameState.aimBlend;

  const collidedDist = resolveCameraColliderDist(
    target,
    baseDist,
    sinYaw,
    cosYaw,
    sinPitch,
    cosPitch,
    getTerrainHeight,
    getNearbyColliders
  );

  if (typeof camState.currentDist !== "number") {
    camState.currentDist = collidedDist;
  } else {
    const distRate = collidedDist < camState.currentDist ? 26 : 8;
    camState.currentDist += (collidedDist - camState.currentDist) * Math.min(1, dt * distRate);
  }
  const desiredDist = camState.currentDist;

  const camX = target.x + desiredDist * sinYaw * cosPitch;
  let camY = target.y + desiredDist * sinPitch;
  const camZ = target.z + desiredDist * cosYaw * cosPitch;

  const groundAtCam = getTerrainHeight(camX, camZ) + 0.4;
  if (camY < groundAtCam) camY = groundAtCam;

  let shakeX = 0;
  let shakeY = 0;
  if (gameState.camShakeTimer > 0) {
    shakeX = (Math.random() - 0.5) * gameState.camShakeStrength;
    shakeY = (Math.random() - 0.5) * gameState.camShakeStrength;
  }

  refs.camera.position.set(camX + shakeX, camY + shakeY, camZ);
  refs.camera.lookAt(target);
}

// ============================================================================
// 9. PLAYER MOVEMENT, COLLISION & COMBAT ACTIONS
// ============================================================================
export function getMoveInputVector() {
  if (gameState.isDead || isModalOpen()) return null;
  let forward = 0;
  let right = 0;

  if (keys["KeyW"] || keys["ArrowUp"]) forward += 1;
  if (keys["KeyS"] || keys["ArrowDown"]) forward -= 1;
  if (keys["KeyD"] || keys["ArrowRight"]) right += 1;
  if (keys["KeyA"] || keys["ArrowLeft"]) right -= 1;
  forward = Math.max(-1, Math.min(1, forward + (inputState.padMoveY || 0)));
  right = Math.max(-1, Math.min(1, right + (inputState.padMoveX || 0)));

  if (Math.abs(forward) < 0.01 && Math.abs(right) < 0.01) return null;

  // Convert input into camera-relative world XZ direction
  const camForwardX = -Math.sin(camState.yaw);
  const camForwardZ = -Math.cos(camState.yaw);
  const camRightX = Math.cos(camState.yaw);
  const camRightZ = -Math.sin(camState.yaw);

  const dir = new THREE.Vector3(
    camForwardX * forward + camRightX * right,
    0,
    camForwardZ * forward + camRightZ * right
  );
  if (dir.lengthSq() > 0) dir.normalize();
  return dir;
}

export function tryJump() {
  if (gameState.isDead || gameState.isRolling || gameState.isInChariot) return;
  if (gameState.isOnBird) {
    if (refs.birdState && !refs.birdState.isFlying) {
      if (gameState.birdFuel <= 0) {
        showCombatToast("No Bird Fuel! Collect a glowing Fuel Crystal!", 1.4);
        return;
      }
      refs.birdState.isFlying = true;
      refs.birdParts.velocity.y = 9.0;
      refs.birdState.forwardSpeed = 12.0;
      SoundFX.jump(true);
      spawnDustPuff(refs.birdGroup.position);
      showCombatToast("Take Off! Hold [Space] to Climb, release to Glide", 1.8);
    }
    return;
  }
  if (gameState.isOnElephant) {
    tryElephantStomp();
    return;
  }
  if (gameState.isOnCamel) {
    if (refs.camelState && (refs.camelState.isGrounded || refs.camelState.coyoteTimer > 0)) {
      refs.camelParts.velocity.y = CONFIG.camelJumpSpeed;
      refs.camelState.isGrounded = false;
      refs.camelState.coyoteTimer = 0;
      SoundFX.jump(false);
      spawnDustPuff(refs.camelGroup.position);
    }
    return;
  }
  if (gameState.isMounted) {
    if (refs.horseState && (refs.horseState.isGrounded || refs.horseState.coyoteTimer > 0)) {
      refs.horseParts.velocity.y = CONFIG.horseJumpSpeed;
      refs.horseState.isGrounded = false;
      refs.horseState.coyoteTimer = 0;
      SoundFX.jump(false);
      spawnDustPuff(refs.horseGroup.position);
    }
    return;
  }
  if (gameState.attackType) return;
  if (gameState.isGrounded || gameState.coyoteTimer > 0) {
    refs.playerParts.velocity.y = CONFIG.jumpSpeed;
    gameState.isGrounded = false;
    gameState.coyoteTimer = 0;
    SoundFX.jump(false);
    spawnDustPuff(refs.playerGroup.position);
  }
}

export function tryDodgeRoll() {
  if (gameState.isDead || gameState.isRolling || gameState.isMounted || gameState.isOnCamel || gameState.isOnElephant || gameState.isInChariot || gameState.isOnBird) return;
  if (gameState.stamina < CONFIG.rollStaminaCost) {
    gameState.lowStaminaFlashTimer = 0.35;
    return;
  }

  // Dodge roll cancels active attack/block cleanly
  gameState.attackType = null;
  gameState.attackTimer = 0;
  gameState.isBlocking = false;
  if (gameState.webSlowTimer > 0) {
    gameState.webSlowTimer = 0;
    showCombatToast("Broke Free from Webs!", 0.9);
  }

  gameState.stamina -= CONFIG.rollStaminaCost;
  gameState.staminaRegenTimer = CONFIG.staminaRegenDelay;
  gameState.isRolling = true;
  gameState.rollTimer = CONFIG.rollDuration;

  const inputDir = getMoveInputVector();
  if (inputDir) {
    gameState.rollDir = inputDir.clone();
    refs.playerGroup.rotation.y = Math.atan2(inputDir.x, inputDir.z);
  } else {
    const angle = refs.playerGroup.rotation.y;
    gameState.rollDir = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
  }

  spawnDustPuff(refs.playerGroup.position);
  completeOnboardingStep("defend");
}

export function setActiveWeapon(weaponName, isHiddenRelicEquip) {
  if (gameState.isDead || gameState.isRolling || gameState.attackType) return;
  if (!WEAPON_STATS[weaponName]) return;
  if (!isHiddenRelicEquip) {
    gameState.activeHiddenWeapon = "";
  }
  if (!isHiddenRelicEquip && !isWeaponUnlocked(weaponName)) {
    const entry = getCatalogEntry("weapon", weaponName);
    const hint = gameState.gameMode === "survival"
      ? ("Unlocks at Survival Level " + ((entry && entry.survivalUnlockLevel) || 1) + ".")
      : ((entry && entry.storyUnlock && entry.storyUnlock.description) || "Complete earlier chapters to unlock.");
    showCombatToast((entry ? entry.label : weaponName) + " is locked! " + hint, 2.0);
    return;
  }
  if (gameState.weapon === weaponName && !isHiddenRelicEquip) return;

  gameState.weapon = weaponName;
  gameState.isBlocking = false;
  gameState.isAiming = false;
  gameState.isCrystalSight = false;
  gameState.crystalToggle = false;
  gameState.comboStep = 0;
  gameState.comboResetTimer = 0;
  gameState.queuedCombo = false;

  refs.playerParts.swordPivot.visible = weaponName === "sword";
  refs.playerParts.shieldGroup.visible = weaponName === "sword";
  refs.playerParts.bowGroup.visible = weaponName === "bow";
  refs.playerParts.quiverGroup.visible = weaponName === "bow";
  refs.playerParts.spearGroup.visible = weaponName === "spear" && gameState.hasSpear;
  refs.playerParts.dualRightSword.visible = weaponName === "dualswords";
  refs.playerParts.dualLeftSword.visible = weaponName === "dualswords";
  if (refs.playerParts.axeGroup) refs.playerParts.axeGroup.visible = weaponName === "axe";
  if (refs.playerParts.hammerGroup) refs.playerParts.hammerGroup.visible = weaponName === "hammer";

  showCombatToast("Equipped: " + WEAPON_STATS[weaponName].label, 1.1);
}

export function handlePrimaryAttack(isShift) {
  if (gameState.weapon === "bow") {
    tryShootArrow();
  } else if (gameState.weapon === "sword") {
    tryAttack(isShift ? "heavy" : "light");
  } else if (gameState.weapon === "spear") {
    if (gameState.isAiming) tryThrowSpear();
    else tryAttack(isShift ? "sweep" : "thrust");
  } else if (gameState.weapon === "dualswords") {
    tryAttack(isShift ? "spin" : "combo");
  } else if (gameState.weapon === "axe") {
    tryAttack(isShift ? "sunder" : "cleave");
  } else if (gameState.weapon === "hammer") {
    tryAttack(isShift ? "seismic_slam" : "crush");
  }
}

export function handleSecondaryAttack() {
  if (gameState.weapon === "sword") {
    tryAttack("heavy");
  } else if (gameState.weapon === "spear") {
    tryAttack("sweep");
  } else if (gameState.weapon === "dualswords") {
    tryAttack("spin");
  } else if (gameState.weapon === "axe") {
    tryAttack("sunder");
  } else if (gameState.weapon === "hammer") {
    tryAttack("seismic_slam");
  }
}

export function isModalOpen() {
  return Boolean(
    gameState.activeDialogueNpc ||
    gameState.inventoryOpen ||
    gameState.cutsceneOpen ||
    gameState.tutorialOpen ||
    gameState.survivalModalOpen ||
    gameState.fastTravelOpen ||
    gameState.settingsOpen ||
    gameState.dungeonGateOpen ||
    gameState.dungeonClearOpen ||
    gameState.leaderboardOpen ||
    gameState.collectionBookOpen ||
    gameState.dungeonLogOpen ||
    gameState.weaponWheelOpen ||
    (refs.mp && refs.mp.isChatFocused && refs.mp.isChatFocused()) ||
    gameState.screenMode !== "playing"
  );
}

export function getWeaponUpgradeMults(weaponName) {
  const lvl = (gameState.weaponLevels && gameState.weaponLevels[weaponName]) || 1;
  if (lvl <= 1) return { dmgMult: 1, reachMult: 1, speedMult: 1, stamMult: 1 };
  return WEAPON_UPGRADE_RECIPES[lvl] || { dmgMult: 1, reachMult: 1, speedMult: 1, stamMult: 1 };
}

function getActiveHiddenWeaponSpec() {
  const hwId = gameState.activeHiddenWeapon;
  if (!hwId || !HIDDEN_WEAPONS[hwId]) return null;
  const owned = gameState.discoveries && Array.isArray(gameState.discoveries.weapons)
    ? gameState.discoveries.weapons
    : [];
  if (!owned.includes(hwId)) return null;
  return HIDDEN_WEAPONS[hwId];
}

export function getScaledAttackSpec(rawSpec, weaponName) {
  if (!rawSpec) return null;
  const m = getWeaponUpgradeMults(weaponName);
  const hw = getActiveHiddenWeaponSpec();
  const useHw = hw && hw.baseStyle === weaponName;
  const hwDmgMult = useHw ? (rawSpec.isHeavy ? hw.stats.heavyMult : hw.stats.lightMult) : 1.0;
  const hwSpdMult = useHw ? (hw.stats.speedMult || 1.0) : 1.0;
  const hwReachAdd = useHw ? (hw.stats.reachBonus || 0) : 0;
  return {
    damage: Math.round(rawSpec.damage * m.dmgMult * hwDmgMult),
    duration: Number((rawSpec.duration * m.speedMult * hwSpdMult).toFixed(2)),
    reach: Number((rawSpec.reach * m.reachMult + hwReachAdd).toFixed(2)),
    stamina: Math.max(4, Math.round(rawSpec.stamina * m.stamMult)),
    arcDot: rawSpec.arcDot,
    isHeavy: rawSpec.isHeavy,
    lunge: rawSpec.lunge
  };
}

export function getCurrentAttackSpec() {
  const stats = WEAPON_STATS[gameState.weapon];
  if (!stats) return null;
  let raw = null;
  if (gameState.weapon === "dualswords" && gameState.attackType === "combo") {
    raw = stats.combo[gameState.comboStep % stats.combo.length];
  } else {
    raw = stats[gameState.attackType] || null;
  }
  return getScaledAttackSpec(raw, gameState.weapon);
}

export function tryAttack(type) {
  if (gameState.isDead || gameState.isRolling || isModalOpen()) return;
  if (gameState.weapon === "bow") return;

  if (gameState.weapon === "spear" && !gameState.hasSpear) {
    showCombatToast("Spear on ground — walk over it to pick up!", 1.1);
    return;
  }

  // Allow buffering next fast combo hit near end of current dual-sword slash
  if (gameState.attackType) {
    if (gameState.weapon === "dualswords" && type === "combo" && gameState.attackType === "combo" && gameState.attackTimer <= 0.14) {
      gameState.queuedCombo = true;
    }
    return;
  }

  let rawSpec = null;
  if (gameState.weapon === "dualswords" && type === "combo") {
    rawSpec = WEAPON_STATS.dualswords.combo[gameState.comboStep % WEAPON_STATS.dualswords.combo.length];
  } else {
    rawSpec = WEAPON_STATS[gameState.weapon] && WEAPON_STATS[gameState.weapon][type];
  }
  const spec = getScaledAttackSpec(rawSpec, gameState.weapon);
  if (!spec) return;

  if (gameState.stamina < spec.stamina) {
    gameState.lowStaminaFlashTimer = 0.35;
    return;
  }

  gameState.stamina -= spec.stamina;
  gameState.staminaRegenTimer = CONFIG.staminaRegenDelay;
  gameState.isBlocking = false;
  gameState.isAiming = false;
  gameState.attackType = type;
  gameState.attackDuration = spec.duration;
  gameState.attackTimer = spec.duration;
  gameState.attackHitDone = false;
  gameState.attackHitIds = [];
  gameState.queuedCombo = false;
  if (gameState.weapon === "axe") {
    SoundFX.axeSwing(type === "sunder");
  } else if (gameState.weapon === "hammer") {
    SoundFX.hammerSwing(type === "seismic_slam");
  } else {
    SoundFX.swing(Boolean(spec.isHeavy));
  }
  if (refs.mp && refs.mp.notifyAttack) refs.mp.notifyAttack(type);
  completeOnboardingStep("attack");

  // Aim toward movement input or camera look direction
  const inputDir = getMoveInputVector();
  if (inputDir) {
    refs.playerGroup.rotation.y = Math.atan2(inputDir.x, inputDir.z);
  } else {
    refs.playerGroup.rotation.y = Math.atan2(-Math.sin(camState.yaw), -Math.cos(camState.yaw));
  }
}

export function tryThrowSpear() {
  if (gameState.weapon !== "spear" || gameState.isDead || gameState.isRolling || gameState.attackType || isModalOpen()) return;
  if (!gameState.hasSpear) {
    showCombatToast("Spear already thrown — walk over it to pick up!", 1.1);
    return;
  }

  const m = getWeaponUpgradeMults("spear");
  const cost = Math.max(8, Math.round(WEAPON_STATS.spear.throwStamina * m.stamMult));
  if (gameState.stamina < cost) {
    gameState.lowStaminaFlashTimer = 0.35;
    return;
  }

  gameState.stamina -= cost;
  gameState.staminaRegenTimer = CONFIG.staminaRegenDelay;
  gameState.hasSpear = false;
  gameState.isAiming = false;
  refs.playerParts.spearGroup.visible = false;
  SoundFX.spearThrow();

  // Turn player toward camera aim direction
  refs.playerGroup.rotation.y = Math.atan2(-Math.sin(camState.yaw), -Math.cos(camState.yaw));
  const forward = new THREE.Vector3(Math.sin(refs.playerGroup.rotation.y), 0, Math.cos(refs.playerGroup.rotation.y));
  const right = new THREE.Vector3(Math.cos(camState.yaw), 0, -Math.sin(camState.yaw));

  const spawnPos = new THREE.Vector3(
    refs.playerGroup.position.x + forward.x * 0.6 + right.x * 0.25,
    refs.playerGroup.position.y + 1.5,
    refs.playerGroup.position.z + forward.z * 0.6 + right.z * 0.25
  );

  const aimPoint = getCameraAimPoint();
  const dir = aimPoint.sub(spawnPos).normalize();
  const vel = dir.multiplyScalar(WEAPON_STATS.spear.throwSpeed);

  const mesh = buildSpearMesh();
  mesh.position.copy(spawnPos);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  refs.scene.add(mesh);

  // Subtle glowing beacon ring shown once spear lands
  const beacon = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.62, 18),
    new THREE.MeshBasicMaterial({ color: 0x6beeff, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
  );
  beacon.rotation.x = -Math.PI / 2;
  beacon.visible = false;
  refs.scene.add(beacon);

  gameState.thrownSpear = {
    mesh: mesh,
    beacon: beacon,
    pos: spawnPos.clone(),
    vel: vel,
    originPos: spawnPos.clone(),
    stuck: false,
    life: 0
  };
  if (refs.mp && refs.mp.isActive()) {
    refs.mp.onProjectileFx("spear", spawnPos, vel);
  }
  showCombatToast("Spear Thrown!", 0.9);
}

export function pickupThrownSpear() {
  const sp = gameState.thrownSpear;
  if (!sp) return;
  refs.scene.remove(sp.mesh);
  refs.scene.remove(sp.beacon);
  gameState.thrownSpear = null;
  gameState.hasSpear = true;
  if (gameState.weapon === "spear") {
    refs.playerParts.spearGroup.visible = true;
  }
  showCombatToast("Spear Picked Up!", 1.1);
}

export function updateThrownSpear(dt) {
  const sp = gameState.thrownSpear;
  if (!sp) return;
  sp.life += dt;

  if (sp.stuck) {
    // Pulse beacon ring
    const pulse = 1 + Math.sin(sp.life * 6) * 0.14;
    sp.beacon.scale.setScalar(pulse);

    // Pick up automatically when player walks close
    if (!gameState.isDead) {
      const pPos = refs.playerGroup.position;
      const distXZ = Math.hypot(pPos.x - sp.pos.x, pPos.z - sp.pos.z);
      if (distXZ <= 2.5 && Math.abs(pPos.y - sp.pos.y) <= 2.6) {
        pickupThrownSpear();
      }
    }
    return;
  }

  const up = new THREE.Vector3(0, 1, 0);
  const prevPos = sp.pos.clone();
  sp.vel.y -= WEAPON_STATS.spear.throwGravity * dt;
  sp.pos.addScaledVector(sp.vel, dt);

  sp.mesh.position.copy(sp.pos);
  if (sp.vel.lengthSq() > 0.001) {
    sp.mesh.quaternion.setFromUnitVectors(up, sp.vel.clone().normalize());
  }

  // Check impact against living enemies
  for (let e = 0; e < refs.enemies.length; e++) {
    const en = refs.enemies[e];
    if (en.state === "DEAD") continue;
    const ePos = en.group.position;
    const bodyMid = new THREE.Vector3(
      ePos.x,
      Math.max(ePos.y + 0.3, Math.min(ePos.y + en.headOffsetY, sp.pos.y)),
      ePos.z
    );
    const closest = closestPointOnSegment(prevPos, sp.pos, bodyMid);
    const horizDist = Math.hypot(closest.x - ePos.x, closest.z - ePos.z);
    if (horizDist <= en.radius + 0.28 && closest.y >= ePos.y - 0.1 && closest.y <= ePos.y + en.height + 0.2) {
      const throwDmg = Math.round(WEAPON_STATS.spear.throwDamage * getWeaponUpgradeMults("spear").dmgMult);
      damageEnemy(en, throwDmg, true, sp.originPos, false);
      // Drop spear onto ground near enemy so player can pick it up
      sp.pos.set(ePos.x, getTerrainHeight(ePos.x, ePos.z) + 0.25, ePos.z);
      sp.mesh.position.copy(sp.pos);
      sp.mesh.rotation.set(0.35, 0.4, 0.2);
      sp.stuck = true;
      sp.beacon.position.set(sp.pos.x, getTerrainHeight(sp.pos.x, sp.pos.z) + 0.08, sp.pos.z);
      sp.beacon.visible = true;
      return;
    }
  }

  // Check impact against remote multiplayer players (server authorizes damage)
  if (refs.mp && refs.mp.isActive()) {
    const mpTargets = refs.mp.getTargets();
    for (let t = 0; t < mpTargets.length; t++) {
      const target = mpTargets[t];
      const tPos = target.group.position;
      const bodyMid = new THREE.Vector3(
        tPos.x,
        Math.max(tPos.y + 0.25, Math.min(tPos.y + target.height, sp.pos.y)),
        tPos.z
      );
      const closest = closestPointOnSegment(prevPos, sp.pos, bodyMid);
      const horizDist = Math.hypot(closest.x - tPos.x, closest.z - tPos.z);
      if (horizDist <= target.radius + 0.3 && closest.y >= tPos.y - 0.1 && closest.y <= tPos.y + target.height + 0.25) {
        refs.mp.onProjectileHit(target.id, "spear", false);
        sp.pos.set(tPos.x, getTerrainHeight(tPos.x, tPos.z) + 0.25, tPos.z);
        sp.mesh.position.copy(sp.pos);
        sp.mesh.rotation.set(0.35, 0.4, 0.2);
        sp.stuck = true;
        sp.beacon.position.set(sp.pos.x, getTerrainHeight(sp.pos.x, sp.pos.z) + 0.08, sp.pos.z);
        sp.beacon.visible = true;
        return;
      }
    }
  }

  // Clamp inside playable world so spear is always retrievable
  const distCenter = Math.hypot(sp.pos.x, sp.pos.z);
  if (distCenter > CONFIG.playableRadius - 1.5) {
    const scale = (CONFIG.playableRadius - 1.5) / distCenter;
    sp.pos.x *= scale;
    sp.pos.z *= scale;
    sp.vel.x *= -0.2;
    sp.vel.z *= -0.2;
  }

  // Obstacle collision -> embed spear in obstacle or drop at its base
  let hitObstacle = false;
  const spearCols = getNearbyColliders(sp.pos.x, sp.pos.z);
  for (let c = 0; c < spearCols.length; c++) {
    const col = spearCols[c];
    if (sp.pos.y < col.bottomY || sp.pos.y > col.topY) continue;
    if (col.type === "cylinder" && Math.hypot(sp.pos.x - col.x, sp.pos.z - col.z) <= col.radius + 0.1) {
      hitObstacle = true;
      break;
    }
    if (col.type === "box" &&
        sp.pos.x >= col.minX - 0.1 && sp.pos.x <= col.maxX + 0.1 &&
        sp.pos.z >= col.minZ - 0.1 && sp.pos.z <= col.maxZ + 0.1) {
      hitObstacle = true;
      break;
    }
  }

  const groundY = getTerrainHeight(sp.pos.x, sp.pos.z);
  if (hitObstacle || sp.pos.y <= groundY) {
    if (!hitObstacle) {
      sp.pos.y = groundY + 0.2;
      sp.mesh.position.copy(sp.pos);
    }
    sp.stuck = true;
    sp.beacon.position.set(sp.pos.x, groundY + 0.08, sp.pos.z);
    sp.beacon.visible = true;
  }
}

export function getCameraAimPoint() {
  const rayOrigin = refs.camera.position.clone();
  const rayDir = new THREE.Vector3();
  refs.camera.getWorldDirection(rayDir);

  let bestT = 50.0;

  // Check enemies along crosshair ray so close-to-mid shots converge accurately
  for (let i = 0; i < refs.enemies.length; i++) {
    const en = refs.enemies[i];
    if (en.state === "DEAD") continue;
    const center = new THREE.Vector3(
      en.group.position.x,
      en.group.position.y + en.headOffsetY * 0.65,
      en.group.position.z
    );
    const toCenter = center.clone().sub(rayOrigin);
    const proj = toCenter.dot(rayDir);
    if (proj > 1.5 && proj < bestT) {
      const perpSq = toCenter.lengthSq() - proj * proj;
      if (perpSq <= en.radius * en.radius * 1.8) {
        bestT = proj;
      }
    }
  }

  if (refs.mp && refs.mp.isActive()) {
    const mpTargets = refs.mp.getTargets();
    for (let t = 0; t < mpTargets.length; t++) {
      const target = mpTargets[t];
      const center = new THREE.Vector3(
        target.group.position.x,
        target.group.position.y + target.headOffsetY * 0.65,
        target.group.position.z
      );
      const toCenter = center.clone().sub(rayOrigin);
      const proj = toCenter.dot(rayDir);
      if (proj > 1.5 && proj < bestT) {
        const perpSq = toCenter.lengthSq() - proj * proj;
        if (perpSq <= target.radius * target.radius * 2.1) {
          bestT = proj;
        }
      }
    }
  }

  return rayOrigin.addScaledVector(rayDir, bestT);
}

export function spawnArrowProjectile(originPos, velocity, isFromPlayer, isRemoteVisual) {
  if (refs.arrowsInFlight.length >= 90) {
    const oldest = refs.arrowsInFlight.shift();
    if (oldest && oldest.mesh && refs.scene) {
      refs.scene.remove(oldest.mesh);
    }
  }
  const mesh = buildArrowMesh(!isFromPlayer);
  mesh.position.copy(originPos);
  const up = new THREE.Vector3(0, 1, 0);
  const dir = velocity.clone().normalize();
  mesh.quaternion.setFromUnitVectors(up, dir);
  refs.scene.add(mesh);

  refs.arrowsInFlight.push({
    mesh: mesh,
    pos: originPos.clone(),
    vel: velocity.clone(),
    originPos: originPos.clone(),
    isFromPlayer: isFromPlayer,
    isRemoteVisual: Boolean(isRemoteVisual),
    stuck: false,
    life: 0
  });

  if (isFromPlayer && !isRemoteVisual && refs.mp && refs.mp.isActive()) {
    refs.mp.onProjectileFx("arrow", originPos, velocity);
  }
}

export function tryShootArrow() {
  if (gameState.weapon !== "bow" || isModalOpen()) return;
  if (gameState.isDead || gameState.isRolling || gameState.bowCooldown > 0) return;

  const hw = getActiveHiddenWeaponSpec();
  const isStarBow = Boolean(hw && hw.id === "skyborne_longbow");
  if (!isStarBow && gameState.arrows <= 0) {
    gameState.lowArrowFlashTimer = 0.4;
    showCombatToast("Out of Arrows!", 1.1);
    return;
  }

  const m = getWeaponUpgradeMults("bow");
  const drawCost = Math.max(3, Math.round(CONFIG.bowDrawCost * m.stamMult));
  if (gameState.stamina < drawCost) {
    gameState.lowStaminaFlashTimer = 0.35;
    return;
  }

  if (!isStarBow) gameState.arrows -= 1;
  gameState.stamina -= drawCost;
  gameState.staminaRegenTimer = CONFIG.staminaRegenDelay;
  gameState.bowCooldown = CONFIG.bowCooldown * m.speedMult * (isStarBow ? hw.stats.speedMult : 1.0);
  SoundFX.bowShot();

  // Align character toward camera look direction when firing
  refs.playerGroup.rotation.y = Math.atan2(-Math.sin(camState.yaw), -Math.cos(camState.yaw));

  const forward = new THREE.Vector3(
    Math.sin(refs.playerGroup.rotation.y),
    0,
    Math.cos(refs.playerGroup.rotation.y)
  );
  const right = new THREE.Vector3(Math.cos(camState.yaw), 0, -Math.sin(camState.yaw));

  const spawnPos = new THREE.Vector3(
    refs.playerGroup.position.x + forward.x * 0.55 + right.x * 0.12,
    refs.playerGroup.position.y + 1.48,
    refs.playerGroup.position.z + forward.z * 0.55 + right.z * 0.12
  );

  const aimPoint = getCameraAimPoint();
  const shootDir = aimPoint.sub(spawnPos).normalize();
  const speed = isStarBow ? 56.0 : (gameState.isCrystalSight ? CONFIG.crystalArrowSpeed : CONFIG.arrowSpeed);
  const vel = shootDir.multiplyScalar(speed);

  spawnArrowProjectile(spawnPos, vel, true);
}

export function closestPointOnSegment(a, b, p) {
  const ab = new THREE.Vector3().subVectors(b, a);
  const lenSq = ab.lengthSq();
  if (lenSq < 0.000001) return a.clone();
  const ap = new THREE.Vector3().subVectors(p, a);
  const t = Math.max(0, Math.min(1, ap.dot(ab) / lenSq));
  return a.clone().addScaledVector(ab, t);
}

export function updateArrows(dt) {
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = refs.arrowsInFlight.length - 1; i >= 0; i--) {
    const ar = refs.arrowsInFlight[i];
    ar.life += dt;

    if (ar.stuck) {
      if (ar.life > 4.5) {
        refs.scene.remove(ar.mesh);
        refs.arrowsInFlight.splice(i, 1);
      }
      continue;
    }

    if (ar.life > 5.0) {
      refs.scene.remove(ar.mesh);
      refs.arrowsInFlight.splice(i, 1);
      continue;
    }

    const prevPos = ar.pos.clone();
    ar.vel.y -= CONFIG.arrowGravity * dt;
    ar.pos.addScaledVector(ar.vel, dt);

    ar.mesh.position.copy(ar.pos);
    if (ar.vel.lengthSq() > 0.001) {
      ar.mesh.quaternion.setFromUnitVectors(up, ar.vel.clone().normalize());
    }

    let consumed = false;

    if (ar.isFromPlayer && !ar.isRemoteVisual) {
      // Check against all living enemies (Headshot sphere first, then body)
      for (let e = 0; e < refs.enemies.length; e++) {
        const en = refs.enemies[e];
        if (en.state === "DEAD") continue;

        const ePos = en.group.position;
        const headCenter = new THREE.Vector3(ePos.x, ePos.y + en.headOffsetY, ePos.z);
        const closestHead = closestPointOnSegment(prevPos, ar.pos, headCenter);
        const headDist = closestHead.distanceTo(headCenter);

        const hwBow = getActiveHiddenWeaponSpec();
        const starMult = (hwBow && hwBow.id === "skyborne_longbow") ? hwBow.stats.lightMult : 1.0;
        const bowDmg = Math.round(CONFIG.bowBaseDamage * getWeaponUpgradeMults("bow").dmgMult * getOathDamageMult() * starMult);
        if (headDist <= en.headRadius * 1.35) {
          const dmg = Math.round(bowDmg * CONFIG.bowHeadshotMult) + (starMult > 1 ? 15 : 0);
          damageEnemy(en, dmg, true, ar.originPos, true);
          if (starMult > 1) spawnImpactSparks(ePos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0xffe46b, 14);
          refs.scene.remove(ar.mesh);
          refs.arrowsInFlight.splice(i, 1);
          consumed = true;
          break;
        }

        // Body capsule/cylinder check
        const bodyMid = new THREE.Vector3(
          ePos.x,
          Math.max(ePos.y + 0.3, Math.min(ePos.y + en.headOffsetY - 0.15, ar.pos.y)),
          ePos.z
        );
        const closestBody = closestPointOnSegment(prevPos, ar.pos, bodyMid);
        const horizDist = Math.hypot(closestBody.x - ePos.x, closestBody.z - ePos.z);
        if (
          horizDist <= en.radius + 0.16 &&
          closestBody.y >= ePos.y - 0.05 &&
          closestBody.y <= ePos.y + en.headOffsetY + 0.1
        ) {
          damageEnemy(en, bowDmg, false, ar.originPos, false);
          refs.scene.remove(ar.mesh);
          refs.arrowsInFlight.splice(i, 1);
          consumed = true;
          break;
        }
      }

      // Check against remote multiplayer players (server decides damage)
      if (!consumed && refs.mp && refs.mp.isActive()) {
        const mpTargets = refs.mp.getTargets();
        for (let t = 0; t < mpTargets.length; t++) {
          const target = mpTargets[t];
          const tPos = target.group.position;
          const headCenter = new THREE.Vector3(tPos.x, tPos.y + target.headOffsetY, tPos.z);
          const closestHead = closestPointOnSegment(prevPos, ar.pos, headCenter);
          if (closestHead.distanceTo(headCenter) <= target.headRadius * 1.4) {
            refs.mp.onProjectileHit(target.id, "arrow", true);
            refs.scene.remove(ar.mesh);
            refs.arrowsInFlight.splice(i, 1);
            consumed = true;
            break;
          }
          const bodyMid = new THREE.Vector3(
            tPos.x,
            Math.max(tPos.y + 0.25, Math.min(tPos.y + target.headOffsetY - 0.15, ar.pos.y)),
            tPos.z
          );
          const closestBody = closestPointOnSegment(prevPos, ar.pos, bodyMid);
          const horizDist = Math.hypot(closestBody.x - tPos.x, closestBody.z - tPos.z);
          if (horizDist <= target.radius + 0.2 && closestBody.y >= tPos.y - 0.05 && closestBody.y <= tPos.y + target.headOffsetY + 0.1) {
            refs.mp.onProjectileHit(target.id, "arrow", false);
            refs.scene.remove(ar.mesh);
            refs.arrowsInFlight.splice(i, 1);
            consumed = true;
            break;
          }
        }
      }
    } else if (!ar.isFromPlayer && !gameState.isDead) {
      // Enemy arrow vs Player
      const pPos = refs.playerGroup.position;
      const chestCenter = new THREE.Vector3(pPos.x, pPos.y + 1.05, pPos.z);
      const closestPlayer = closestPointOnSegment(prevPos, ar.pos, chestCenter);
      if (closestPlayer.distanceTo(chestCenter) <= 0.62) {
        const archerDmg = (gameState.gameMode === "survival" && isNightTime())
          ? Math.round(CONFIG.archerArrowDamage * 1.45)
          : CONFIG.archerArrowDamage;
        damagePlayer(archerDmg, ar.originPos, "archer");
        refs.scene.remove(ar.mesh);
        refs.arrowsInFlight.splice(i, 1);
        consumed = true;
      }
    }

    if (consumed) continue;

    // Obstacle collision -> stick arrow into wall/pillar/boulder
    let hitObstacle = false;
    const arrowCols = getNearbyColliders(ar.pos.x, ar.pos.z);
    for (let c = 0; c < arrowCols.length; c++) {
      const col = arrowCols[c];
      if (ar.pos.y < col.bottomY || ar.pos.y > col.topY) continue;
      if (col.type === "cylinder") {
        if (Math.hypot(ar.pos.x - col.x, ar.pos.z - col.z) <= col.radius) {
          hitObstacle = true;
          break;
        }
      } else if (col.type === "box") {
        if (
          ar.pos.x >= col.minX && ar.pos.x <= col.maxX &&
          ar.pos.z >= col.minZ && ar.pos.z <= col.maxZ
        ) {
          hitObstacle = true;
          break;
        }
      }
    }

    // Terrain collision -> stick arrow into the ground
    const groundY = getTerrainHeight(ar.pos.x, ar.pos.z);
    if (hitObstacle || ar.pos.y <= groundY) {
      if (!hitObstacle) {
        ar.pos.y = groundY + 0.04;
        ar.mesh.position.copy(ar.pos);
      }
      ar.stuck = true;
      ar.life = 0;
    }
  }
}

export function triggerGameOver() {
  gameState.health = 0;
  gameState.isDead = true;
  gameState.isRolling = false;
  gameState.attackType = null;
  gameState.isBlocking = false;
  gameState.actionLabel = "DEFEATED";

  if (document.pointerLockElement && document.exitPointerLock) {
    document.exitPointerLock();
  }

  const overlay = document.getElementById("gameover-overlay");
  if (overlay) overlay.classList.remove("hidden");
}

export function restartGame() {
  if (gameState.inDungeon && refs.onExitDungeon) {
    refs.onExitDungeon("restart");
  }
  // Reset player state & position
  gameState.health = CONFIG.maxHealth;
  gameState.stamina = CONFIG.maxStamina;
  gameState.staminaRegenTimer = 0;
  gameState.lowStaminaFlashTimer = 0;
  gameState.isDead = false;
  gameState.arrows = CONFIG.maxArrows;
  gameState.lowArrowFlashTimer = 0;
  gameState.bowCooldown = 0;
  gameState.isAiming = false;
  gameState.isCrystalSight = false;
  gameState.crystalToggle = false;
  gameState.aimBlend = 0;
  gameState.isGrounded = true;
  gameState.coyoteTimer = 0;
  gameState.isRolling = false;
  gameState.rollTimer = 0;
  gameState.attackType = null;
  gameState.attackTimer = 0;
  gameState.attackHitDone = false;
  gameState.isBlocking = false;
  gameState.damageFlashTimer = 0;
  gameState.hitStopTimer = 0;
  gameState.hitDirTimer = 0;
  gameState.hitDirSourcePos = null;
  gameState.toastTimer = 0;
  gameState.camShakeTimer = 0;
  gameState.webSlowTimer = 0;
  clearWebGlobs();
  clearOathAllies();
  clearFloatingDamages();
  gameState.actionLabel = "IDLE";

  refs.playerGroup.position.set(0, getTerrainHeight(0, 0), 0);
  refs.playerGroup.rotation.set(0, Math.PI, 0);
  refs.playerParts.velocity.set(0, 0, 0);
  refs.playerParts.rollPivot.rotation.set(0, 0, 0);
  refs.playerParts.rollPivot.position.y = 0.9;
  refs.playerVisual.rotation.set(0, 0, 0);

  // Clear arrows in flight / stuck arrows & particles
  for (let i = 0; i < refs.arrowsInFlight.length; i++) {
    refs.scene.remove(refs.arrowsInFlight[i].mesh);
  }
  refs.arrowsInFlight = [];
  for (let i = 0; i < refs.dustParticles.length; i++) {
    refs.scene.remove(refs.dustParticles[i].mesh);
    refs.dustParticles[i].mesh.material.dispose();
  }
  refs.dustParticles = [];
  for (let i = 0; i < refs.sparkParticles.length; i++) {
    refs.scene.remove(refs.sparkParticles[i].mesh);
    refs.sparkParticles[i].mesh.material.dispose();
  }
  refs.sparkParticles = [];
  for (let i = 0; i < refs.slashEffects.length; i++) {
    refs.scene.remove(refs.slashEffects[i].mesh);
    refs.slashEffects[i].mesh.geometry.dispose();
    refs.slashEffects[i].mesh.material.dispose();
  }
  refs.slashEffects = [];

  // Restore spear if thrown
  if (gameState.thrownSpear) {
    refs.scene.remove(gameState.thrownSpear.mesh);
    refs.scene.remove(gameState.thrownSpear.beacon);
    gameState.thrownSpear = null;
  }
  gameState.hasSpear = true;
  gameState.comboStep = 0;
  gameState.comboResetTimer = 0;
  gameState.queuedCombo = false;
  gameState.isMounted = false;
  gameState.mountBlend = 0;
  gameState.isGalloping = false;
  gameState.isOnCamel = false;
  gameState.camelBlend = 0;
  gameState.camelDesertBoostActive = false;
  gameState.isOnElephant = false;
  gameState.elephantBlend = 0;
  gameState.isInChariot = false;
  gameState.chariotBlend = 0;
  gameState.isOnBird = false;
  gameState.birdBlend = 0;
  gameState.birdFuel = CONFIG.birdMaxFuel;
  gameState.birdFuelShowTimer = 0;
  if (refs.playerParts && refs.playerParts.spearGroup) {
    refs.playerParts.spearGroup.visible = gameState.weapon === "spear";
  }

  // Reset camera & overlays
  camState.yaw = 0;
  camState.pitch = 0.34;
  camState.distance = CONFIG.cameraDefaultDist;
  camState.targetDistance = CONFIG.cameraDefaultDist;
  camState.currentDist = CONFIG.cameraDefaultDist;
  camState.smoothTarget = null;
  camState.lockedEnemyIndex = -1;
  camState.landingDip = 0;
  camState.manualOrbitTimer = 0;
  refs.camera.fov = (gameState.settings && gameState.settings.fov) || CONFIG.normalFov;
  refs.camera.updateProjectionMatrix();

  const overlay = document.getElementById("gameover-overlay");
  if (overlay) overlay.classList.add("hidden");
  const toastEl = document.getElementById("combat-toast");
  if (toastEl) toastEl.classList.add("hidden");

  closeDialogue();
  toggleInventoryModal(false);
  clearMagicEffects();
  if (refs.mp && refs.mp.isActive()) {
    refs.mp.onPlayerAction("respawn");
    updateWeaponVisualGlow();
    updateDayNight(0, true);
    updateWorldStreaming(true);
    updateSunShadow();
    updateHUD();
    return;
  }
  resetHorse();
  resetCamel();
  resetElephant();
  resetChariot();
  resetBird();
  resetFuelCrystals();
  resetCollectables();
  resetAllEnemies();
  updateWeaponVisualGlow();
  updateDayNight(0, true);
  updateWorldStreaming(true);
  updateSunShadow();
  updateHUD();
}

export function damagePlayer(amount, attackerPos, enemyKind) {
  if (gameState.isDead) return;

  // Invulnerability frames during dodge roll or wind dash
  if (gameState.isRolling || gameState.windDashTimer > 0) {
    showCombatToast(gameState.windDashTimer > 0 ? "WIND EVADED!" : "DODGED!", 0.85);
    if (refs.playerGroup) {
      spawnFloatingDamage(
        new THREE.Vector3(refs.playerGroup.position.x, refs.playerGroup.position.y + 1.8, refs.playerGroup.position.z),
        gameState.windDashTimer > 0 ? "EVADED!" : "DODGED!",
        "dodge"
      );
    }
    return;
  }

  const playerPos = refs.playerGroup.position;
  const toAttacker = new THREE.Vector3(
    attackerPos.x - playerPos.x,
    0,
    attackerPos.z - playerPos.z
  ).normalize();
  const playerForward = new THREE.Vector3(
    Math.sin(refs.playerGroup.rotation.y),
    0,
    Math.cos(refs.playerGroup.rotation.y)
  );
  const facingDot = playerForward.dot(toAttacker);

  // In multiplayer, server authorizes & broadcasts all HP/damage changes
  if (refs.mp && refs.mp.isActive()) {
    let guardBroken = false;
    const frontalBlock = gameState.isBlocking && facingDot > -0.25;
    if (frontalBlock) {
      if (gameState.stamina >= CONFIG.blockStaminaCost) {
        gameState.stamina -= CONFIG.blockStaminaCost;
        gameState.staminaRegenTimer = CONFIG.staminaRegenDelay;
      } else {
        gameState.stamina = 0;
        gameState.lowStaminaFlashTimer = 0.45;
        gameState.isBlocking = false;
        guardBroken = true;
      }
    }
    refs.mp.onPveHit({
      enemyKind: enemyKind || "guardian",
      isNight: gameState.gameMode === "survival" && isNightTime(),
      isRolling: false,
      isBlocking: gameState.isBlocking,
      frontalBlock: frontalBlock,
      guardBroken: guardBroken,
      knockX: -toAttacker.x,
      knockZ: -toAttacker.z
    });
    return;
  }

  // Shield block check (must be blocking and facing generally toward attacker)
  if (gameState.isBlocking && facingDot > -0.25) {
    const shieldImpactPos = new THREE.Vector3(
      playerPos.x + playerForward.x * 0.65,
      playerPos.y + 1.15,
      playerPos.z + playerForward.z * 0.65
    );

    if (gameState.stamina >= CONFIG.blockStaminaCost) {
      gameState.stamina -= CONFIG.blockStaminaCost;
      gameState.staminaRegenTimer = CONFIG.staminaRegenDelay;
      SoundFX.block();
      spawnParryBurst(shieldImpactPos);
      triggerCameraShake(0.14, 0.16);
      triggerHitStop(0.036);
      spawnFloatingDamage(shieldImpactPos.clone().add(new THREE.Vector3(0, 0.35, 0)), "BLOCKED!", "block");
      showCombatToast("BLOCKED!", 0.85);
      // Small knockback
      playerPos.x -= toAttacker.x * 0.55;
      playerPos.z -= toAttacker.z * 0.55;
      return;
    } else {
      // Guard break! Low stamina absorbs only half the blow
      gameState.stamina = 0;
      gameState.lowStaminaFlashTimer = 0.45;
      gameState.isBlocking = false;
      amount = Math.round(amount * 0.5);
      showCombatToast("GUARD BROKEN!", 1.1);
    }
  }

  // Arcane Shield ward mitigation (solo mode; MP shield is checked server-side)
  if (gameState.shieldTimer > 0 && gameState.shieldReduction > 0) {
    amount = Math.max(1, Math.round(amount * (1 - gameState.shieldReduction)));
    SoundFX.spellShieldBlock();
    spawnImpactSparks(
      new THREE.Vector3(playerPos.x, playerPos.y + 1.15, playerPos.z),
      0x6be8ff,
      14
    );
    showCombatToast("WARD ABSORBED! -" + amount, 0.9);
  }

  // Player takes health damage
  gameState.health = Math.max(0, gameState.health - amount);
  gameState.damageFlashTimer = 0.3;
  triggerDirectionalHit(attackerPos);
  SoundFX.hurt();
  triggerCameraShake(0.24, 0.22);
  if (enemyKind === "slam" || enemyKind === "boss") {
    triggerHitStop(0.046);
  }
  spawnImpactSparks(
    new THREE.Vector3(playerPos.x, playerPos.y + 1.1, playerPos.z),
    0xff4242,
    12
  );
  spawnFloatingDamage(
    new THREE.Vector3(playerPos.x, playerPos.y + 1.75, playerPos.z),
    "-" + amount,
    "player"
  );

  // Knockback
  playerPos.x -= toAttacker.x * 0.9;
  playerPos.z -= toAttacker.z * 0.9;

  if (gameState.health <= 0) {
    triggerGameOver();
  }
}

export function checkPlayerMeleeHit() {
  const spec = getCurrentAttackSpec();
  if (!spec) return;

  const pPos = refs.playerGroup.position;
  const isSeismicSlam = gameState.attackType === "seismic_slam";
  const isSunder = gameState.attackType === "sunder";
  const reach = spec.reach + ((gameState.isMounted || gameState.isOnCamel || gameState.isOnElephant) ? 0.55 : 0);
  const maxVertDiff = (gameState.isMounted || gameState.isOnCamel || gameState.isOnElephant) ? 3.8 : (isSeismicSlam ? 3.2 : 2.2);
  const playerForward = new THREE.Vector3(
    Math.sin(refs.playerGroup.rotation.y),
    0,
    Math.cos(refs.playerGroup.rotation.y)
  );
  const hitCenter = isSeismicSlam
    ? new THREE.Vector3(pPos.x + playerForward.x * 1.1, pPos.y, pPos.z + playerForward.z * 1.1)
    : pPos;

  if (isSeismicSlam) {
    SoundFX.hammerSlam();
    spawnImpactSparks(hitCenter.clone().add(new THREE.Vector3(0, 0.35, 0)), 0xffb347, 26);
    triggerCameraShake(0.3, 0.24);
  }
  tryDamageBreakableWalls(hitCenter, reach, Boolean(spec.isHeavy || gameState.weapon === "hammer" || gameState.weapon === "axe"));

  const hw = getActiveHiddenWeaponSpec();
  const activeHw = hw && hw.baseStyle === gameState.weapon ? hw : null;

  for (let i = 0; i < refs.enemies.length; i++) {
    const en = refs.enemies[i];
    if (en.state === "DEAD") continue;
    if (gameState.attackHitIds.indexOf(i) !== -1) continue;

    const ePos = en.group.position;
    const toEnemy = new THREE.Vector3(ePos.x - hitCenter.x, 0, ePos.z - hitCenter.z);
    const dist = toEnemy.length();

    const vertLimit = en.isFlyingEnemy ? Math.max(maxVertDiff, 3.6) : maxVertDiff;
    if (dist > reach || Math.abs(pPos.y - ePos.y) > vertLimit) continue;

    const dir = dist > 0.001 ? toEnemy.clone().divideScalar(dist) : playerForward;
    const dot = playerForward.dot(dir);

    if (isSeismicSlam || dot >= spec.arcDot || dist < 1.45) {
      gameState.attackHitIds.push(i);
      const dBuff = (gameState.inDungeon && refs.activeDungeon && refs.activeDungeon.weaponSharpBuff) ? refs.activeDungeon.weaponSharpBuff : 1.0;
      damageEnemy(en, Math.round(spec.damage * getOathDamageMult() * dBuff), spec.isHeavy, pPos, false);
      if (isSunder) {
        spawnImpactSparks(new THREE.Vector3(ePos.x, ePos.y + 1.2, ePos.z), 0xff5a36, 12);
      }
      if (activeHw && activeHw.stats) {
        const eff = activeHw.stats.effectType;
        if (eff === "solar_burn" && spec.isHeavy) {
          spawnImpactSparks(ePos.clone().add(new THREE.Vector3(0, 1.0, 0)), 0xffd24d, 16);
          damageEnemy(en, 18, false, pPos, false);
        } else if (eff === "permafrost_edge" && spec.isHeavy && en.state !== "DEAD") {
          en.frozenTimer = Math.max(en.frozenTimer || 0, 2.2);
          spawnImpactSparks(ePos.clone().add(new THREE.Vector3(0, 1.0, 0)), 0x70f4ff, 14);
        } else if (eff === "sunflare_pierce") {
          spawnImpactSparks(ePos.clone().add(new THREE.Vector3(0, 1.0, 0)), 0xff9a38, 12);
          damageEnemy(en, 18, false, pPos, false);
        } else if (eff === "whirlwind_siphon") {
          gameState.stamina = Math.min(CONFIG.maxStamina, gameState.stamina + 8);
        } else if (eff === "chain_thunder" && spec.isHeavy) {
          let arcCount = 0;
          for (let k = 0; k < refs.enemies.length && arcCount < 2; k++) {
            const other = refs.enemies[k];
            if (!other || other === en || other.state === "DEAD") continue;
            if (other.group.position.distanceTo(ePos) <= 6.8) {
              arcCount++;
              spawnImpactSparks(other.group.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x70d6ff, 14);
              damageEnemy(other, 26, false, ePos, false);
            }
          }
        } else if (eff === "tidal_drain") {
          gameState.health = Math.min(CONFIG.maxHealth, gameState.health + 6);
        } else if (eff === "volcanic_slam" && isSeismicSlam) {
          spawnImpactSparks(ePos.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xff6228, 20);
          damageEnemy(en, 24, true, pPos, false);
        } else if (eff === "aether_siphon") {
          gameState.mana = Math.min(CONFIG.maxMana, gameState.mana + 5);
        }
      }
    }
  }

  // Check melee hits against remote multiplayer players (server authorizes damage)
  if (refs.mp && refs.mp.isActive()) {
    const mpTargets = refs.mp.getTargets();
    for (let t = 0; t < mpTargets.length; t++) {
      const target = mpTargets[t];
      const hitKey = "mp_" + target.id;
      if (gameState.attackHitIds.indexOf(hitKey) !== -1) continue;

      const tPos = target.group.position;
      const toTarget = new THREE.Vector3(tPos.x - hitCenter.x, 0, tPos.z - hitCenter.z);
      const dist = toTarget.length();
      if (dist > reach || Math.abs(pPos.y - tPos.y) > maxVertDiff) continue;

      const dir = dist > 0.001 ? toTarget.clone().divideScalar(dist) : playerForward;
      const dot = playerForward.dot(dir);
      if (isSeismicSlam || dot >= spec.arcDot || dist < 1.55) {
        gameState.attackHitIds.push(hitKey);
        refs.mp.onMeleeHit(target.id, gameState.weapon, gameState.attackType);
      }
    }
  }
}

function getAttackHitStart(attackType) {
  if (attackType === "seismic_slam") return 0.52;
  if (attackType === "heavy" || attackType === "sunder") return 0.44;
  if (attackType === "crush") return 0.36;
  if (attackType === "spin") return 0.15;
  return 0.25;
}

export function updatePlayer(dt) {
  const pos = refs.playerGroup.position;
  const prevY = pos.y;

  if (gameState.damageFlashTimer > 0) {
    gameState.damageFlashTimer = Math.max(0, gameState.damageFlashTimer - dt);
  }
  if (gameState.webSlowTimer > 0) {
    gameState.webSlowTimer = Math.max(0, gameState.webSlowTimer - dt);
  }
  if (gameState.bowCooldown > 0) {
    gameState.bowCooldown = Math.max(0, gameState.bowCooldown - dt);
  }
  if (gameState.lowArrowFlashTimer > 0) {
    gameState.lowArrowFlashTimer = Math.max(0, gameState.lowArrowFlashTimer - dt);
  }
  if (gameState.comboResetTimer > 0 && !gameState.attackType) {
    gameState.comboResetTimer = Math.max(0, gameState.comboResetTimer - dt);
    if (gameState.comboResetTimer === 0) gameState.comboStep = 0;
  }
  if (gameState.toastTimer > 0) {
    gameState.toastTimer = Math.max(0, gameState.toastTimer - dt);
    if (gameState.toastTimer === 0) {
      const toastEl = document.getElementById("combat-toast");
      if (toastEl) toastEl.classList.add("hidden");
    }
  }
  if (gameState.camShakeTimer > 0) {
    gameState.camShakeTimer = Math.max(0, gameState.camShakeTimer - dt);
    if (gameState.camShakeTimer === 0) gameState.camShakeStrength = 0;
  }

  if (gameState.birdFuelShowTimer > 0) {
    gameState.birdFuelShowTimer = Math.max(0, gameState.birdFuelShowTimer - dt);
  }
  if (gameState.isDead) {
    if (gameState.isMounted) {
      gameState.isMounted = false;
      gameState.isGalloping = false;
    }
    if (gameState.isOnCamel) {
      gameState.isOnCamel = false;
      gameState.camelDesertBoostActive = false;
    }
    if (gameState.isOnElephant) {
      gameState.isOnElephant = false;
    }
    if (gameState.isInChariot) {
      gameState.isInChariot = false;
    }
    if (gameState.isOnBird) {
      gameState.isOnBird = false;
    }
    refs.playerParts.velocity.y -= CONFIG.gravity * dt;
    pos.y += refs.playerParts.velocity.y * dt;
    const supportY = resolveEntityCollisions(
      pos, prevY, refs.playerParts.velocity, CONFIG.playerRadius, CONFIG.playerHeight
    );
    if (pos.y <= supportY) {
      pos.y = supportY;
      refs.playerParts.velocity.y = 0;
    }
    refs.playerParts.rollPivot.rotation.x += (-Math.PI / 2 - refs.playerParts.rollPivot.rotation.x) * Math.min(1, dt * 8);
    refs.playerParts.rollPivot.position.y += (0.28 - refs.playerParts.rollPivot.position.y) * Math.min(1, dt * 8);
    return;
  }

  const moveDir = getMoveInputVector();
  const wantsRun = Boolean(keys["ShiftLeft"] || keys["ShiftRight"] || inputState.padSprint);

  if (gameState.weapon === "sword") {
    const wantsBlock = Boolean(inputState.rightMouseDown || keys["KeyF"] || inputState.padAimBlock);
    gameState.isBlocking = wantsBlock && !gameState.isRolling && !gameState.attackType;
    gameState.isAiming = false;
    gameState.isCrystalSight = false;
  } else if (gameState.weapon === "bow") {
    gameState.isBlocking = false;
    const wantsAim = Boolean(inputState.rightMouseDown || inputState.padAimBlock || gameState.crystalToggle);
    gameState.isAiming = wantsAim && !gameState.isRolling;
    gameState.isCrystalSight = gameState.isAiming && gameState.crystalToggle;
  } else if (gameState.weapon === "spear") {
    gameState.isBlocking = false;
    gameState.isAiming = Boolean((inputState.rightMouseDown || inputState.padAimBlock) && gameState.hasSpear && !gameState.isRolling && !gameState.attackType);
    gameState.isCrystalSight = false;
  } else {
    gameState.isBlocking = false;
    gameState.isAiming = false;
    gameState.isCrystalSight = false;
  }

  // Flying Wooden Bird flow (take off, climb, glide, land & shoot arrows in flight)
  if (gameState.isOnBird && refs.birdGroup) {
    gameState.isRolling = false;
    let combatLabel = null;

    if (gameState.attackType) {
      const totalDur = gameState.attackDuration || 0.38;
      gameState.attackTimer -= dt;
      const progress = 1 - Math.max(0, gameState.attackTimer) / totalDur;
      const activeStart = getAttackHitStart(gameState.attackType);
      if (progress >= activeStart && !gameState.attackHitDone) {
        gameState.attackHitDone = true;
        spawnSlashArc(pos, refs.playerGroup.rotation.y, gameState.attackType);
        checkPlayerMeleeHit();
      }
      const finishedType = gameState.attackType;
      if (gameState.attackTimer <= 0) {
        gameState.attackType = null;
        refs.playerVisual.rotation.y = 0;
      }
      combatLabel = "AERIAL " + finishedType.toUpperCase();
    } else if (gameState.isCrystalSight) {
      combatLabel = "CRYSTAL SIGHT";
    } else if (gameState.isAiming) {
      combatLabel = gameState.weapon === "spear" ? "AIMING SPEAR" : "AERIAL AIM";
    } else if (gameState.isBlocking) {
      combatLabel = "AERIAL BLOCK";
    }

    const flightState = updateBirdFlight(dt, wantsRun);
    pos.copy(getBirdSeatPosition());

    if (gameState.isAiming || gameState.attackType) {
      const aimYaw = Math.atan2(-Math.sin(camState.yaw), -Math.cos(camState.yaw));
      let diff = aimYaw - refs.playerGroup.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      refs.playerGroup.rotation.y += diff * Math.min(1, dt * 16);
    } else {
      let diff = refs.birdGroup.rotation.y - refs.playerGroup.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      refs.playerGroup.rotation.y += diff * Math.min(1, dt * 12);
    }

    if (combatLabel) gameState.actionLabel = combatLabel;
    else gameState.actionLabel = flightState;

    if (gameState.staminaRegenTimer > 0) {
      gameState.staminaRegenTimer = Math.max(0, gameState.staminaRegenTimer - dt);
    } else if (!gameState.attackType && gameState.stamina < CONFIG.maxStamina) {
      gameState.stamina = Math.min(CONFIG.maxStamina, gameState.stamina + CONFIG.staminaRegenRate * dt);
    }
    if (gameState.lowStaminaFlashTimer > 0) {
      gameState.lowStaminaFlashTimer = Math.max(0, gameState.lowStaminaFlashTimer - dt);
    }
    if (refs.playerParts.bowNockedArrow) {
      refs.playerParts.bowNockedArrow.visible =
        gameState.weapon === "bow" && gameState.arrows > 0 && gameState.bowCooldown <= 0;
    }

    animateCharacter(dt, refs.birdState.forwardSpeed, refs.birdState.forwardSpeed > 18);
    return;
  }

  // Chariot driving & shooting flow
  if (gameState.isOnBird && refs.birdGroup) {
    const groundAtBird = getTerrainHeight(refs.birdGroup.position.x, refs.birdGroup.position.z);
    if (refs.birdState.isFlying && refs.birdGroup.position.y - groundAtBird > 2.6) {
      showCombatToast("Hold [C] to descend near ground before dismounting!", 1.4);
      return;
    }
    gameState.isOnBird = false;
    refs.birdState.isFlying = false;
    refs.birdState.forwardSpeed = 0;
    refs.birdParts.velocity.set(0, 0, 0);
    const leftX = Math.cos(refs.birdGroup.rotation.y);
    const leftZ = -Math.sin(refs.birdGroup.rotation.y);
    refs.playerGroup.position.set(
      refs.birdGroup.position.x + leftX * 1.65,
      refs.birdGroup.position.y,
      refs.birdGroup.position.z + leftZ * 1.65
    );
    refs.playerParts.velocity.set(0, 0, 0);
    const supportY = resolveEntityCollisions(
      refs.playerGroup.position, refs.playerGroup.position.y, refs.playerParts.velocity,
      CONFIG.playerRadius, CONFIG.playerHeight
    );
    refs.playerGroup.position.y = supportY;
    refs.playerParts.leftLeg.rotation.set(0, 0, 0);
    refs.playerParts.rightLeg.rotation.set(0, 0, 0);
    showCombatToast("Dismounted Wooden Bird", 0.9);
    return;
  }

  if (gameState.isInChariot && refs.chariotGroup) {
    gameState.isRolling = false;
    let combatLabel = null;

    if (gameState.attackType) {
      const totalDur = gameState.attackDuration || 0.38;
      gameState.attackTimer -= dt;
      const progress = 1 - Math.max(0, gameState.attackTimer) / totalDur;
      const activeStart = getAttackHitStart(gameState.attackType);

      if (progress >= activeStart && !gameState.attackHitDone) {
        gameState.attackHitDone = true;
        spawnSlashArc(pos, refs.playerGroup.rotation.y, gameState.attackType);
        checkPlayerMeleeHit();
      }
      if (gameState.attackType === "spin" && progress >= 0.15 && progress <= 0.85) {
        checkPlayerMeleeHit();
      }

      const finishedType = gameState.attackType;
      if (gameState.attackTimer <= 0) {
        gameState.attackType = null;
        refs.playerVisual.rotation.y = 0;
        if (finishedType === "combo") {
          gameState.comboStep = (gameState.comboStep + 1) % WEAPON_STATS.dualswords.combo.length;
          gameState.comboResetTimer = 0.55;
          if (gameState.queuedCombo) {
            gameState.queuedCombo = false;
            tryAttack("combo");
          }
        }
      }
      combatLabel = "CHARIOT ATTACK";
    } else if (gameState.isCrystalSight) {
      combatLabel = "CRYSTAL SIGHT";
    } else if (gameState.isAiming) {
      combatLabel = gameState.weapon === "spear" ? "AIMING SPEAR" : "AIMING BOW";
    } else if (gameState.isBlocking) {
      combatLabel = "CHARIOT BLOCK";
    }

    const driveSpeed = updateChariotDriving(dt, wantsRun);
    const driverPos = getChariotDriverPosition();
    pos.copy(driverPos);

    if (gameState.isAiming || gameState.attackType) {
      const aimYaw = Math.atan2(-Math.sin(camState.yaw), -Math.cos(camState.yaw));
      let diff = aimYaw - refs.playerGroup.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      refs.playerGroup.rotation.y += diff * Math.min(1, dt * 16);
    } else {
      let diff = refs.chariotGroup.rotation.y - refs.playerGroup.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      refs.playerGroup.rotation.y += diff * Math.min(1, dt * 12);
    }

    if (combatLabel) {
      gameState.actionLabel = combatLabel;
    } else if (Math.abs(driveSpeed) > 13.5) {
      gameState.actionLabel = "CHARIOT CHARGE";
    } else if (Math.abs(driveSpeed) > 0.3) {
      gameState.actionLabel = "DRIVING CHARIOT";
    } else {
      gameState.actionLabel = "IN CHARIOT";
    }

    const isCharging = wantsRun && Math.abs(driveSpeed) > 13.0;
    if (gameState.staminaRegenTimer > 0) {
      gameState.staminaRegenTimer = Math.max(0, gameState.staminaRegenTimer - dt);
    } else if (!isCharging && !gameState.attackType && gameState.stamina < CONFIG.maxStamina) {
      const regenRate = (gameState.isBlocking ? CONFIG.staminaRegenRate * 0.35 : CONFIG.staminaRegenRate) * getOathRegenMult();
      gameState.stamina = Math.min(CONFIG.maxStamina, gameState.stamina + regenRate * dt);
    }

    if (gameState.lowStaminaFlashTimer > 0) {
      gameState.lowStaminaFlashTimer = Math.max(0, gameState.lowStaminaFlashTimer - dt);
    }
    if (refs.playerParts.bowNockedArrow) {
      refs.playerParts.bowNockedArrow.visible =
        gameState.weapon === "bow" && gameState.arrows > 0 && gameState.bowCooldown <= 0;
    }

    animateCharacter(dt, Math.abs(driveSpeed), isCharging);
    return;
  }

  // War Elephant mounted riding, trample & Howdah archery/combat flow
  if (gameState.isOnElephant && refs.elephantGroup) {
    gameState.isRolling = false;
    let combatLabel = null;

    if (gameState.attackType) {
      const totalDur = gameState.attackDuration || 0.38;
      gameState.attackTimer -= dt;
      const progress = 1 - Math.max(0, gameState.attackTimer) / totalDur;
      const activeStart = getAttackHitStart(gameState.attackType);
      if (progress >= activeStart && !gameState.attackHitDone) {
        gameState.attackHitDone = true;
        spawnSlashArc(pos, refs.playerGroup.rotation.y, gameState.attackType);
        checkPlayerMeleeHit();
      }
      const finishedType = gameState.attackType;
      if (gameState.attackTimer <= 0) {
        gameState.attackType = null;
        refs.playerVisual.rotation.y = 0;
        if (finishedType === "combo") {
          gameState.comboStep = (gameState.comboStep + 1) % WEAPON_STATS.dualswords.combo.length;
          gameState.comboResetTimer = 0.55;
        }
      }
      combatLabel = "HOWDAH ATTACK";
    } else if (gameState.isCrystalSight) {
      combatLabel = "CRYSTAL SIGHT";
    } else if (gameState.isAiming) {
      combatLabel = gameState.weapon === "spear" ? "AIMING SPEAR" : "HOWDAH AIM";
    } else if (gameState.isBlocking) {
      combatLabel = "HOWDAH BLOCK";
    }

    const eleSpeed = updateElephantMounted(dt, wantsRun);
    pos.copy(getElephantSeatPosition());

    if (gameState.isAiming || gameState.attackType) {
      const aimYaw = Math.atan2(-Math.sin(camState.yaw), -Math.cos(camState.yaw));
      let diff = aimYaw - refs.playerGroup.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      refs.playerGroup.rotation.y += diff * Math.min(1, dt * 16);
    } else {
      let diff = refs.elephantGroup.rotation.y - refs.playerGroup.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      refs.playerGroup.rotation.y += diff * Math.min(1, dt * 10);
    }

    if (combatLabel) gameState.actionLabel = combatLabel;
    else if (refs.elephantState && refs.elephantState.stompTimer > 0) gameState.actionLabel = "EARTH STOMP";
    else if (eleSpeed > 8.2) gameState.actionLabel = "TRAMPLE CHARGE";
    else if (Math.abs(eleSpeed) > 0.3) gameState.actionLabel = "ELEPHANT MARCH";
    else gameState.actionLabel = "ON WAR ELEPHANT";

    const isCharging = wantsRun && eleSpeed > 8.2;
    if (gameState.staminaRegenTimer > 0) {
      gameState.staminaRegenTimer = Math.max(0, gameState.staminaRegenTimer - dt);
    } else if (!isCharging && !gameState.attackType && gameState.stamina < CONFIG.maxStamina) {
      const regenRate = (gameState.isBlocking ? CONFIG.staminaRegenRate * 0.35 : CONFIG.staminaRegenRate) * getOathRegenMult();
      gameState.stamina = Math.min(CONFIG.maxStamina, gameState.stamina + regenRate * dt);
    }

    if (gameState.lowStaminaFlashTimer > 0) {
      gameState.lowStaminaFlashTimer = Math.max(0, gameState.lowStaminaFlashTimer - dt);
    }
    if (refs.playerParts.bowNockedArrow) {
      refs.playerParts.bowNockedArrow.visible =
        gameState.weapon === "bow" && gameState.arrows > 0 && gameState.bowCooldown <= 0;
    }

    animateCharacter(dt, Math.abs(eleSpeed), isCharging);
    return;
  }

  // Camel mounted riding & combat flow
  if (gameState.isOnCamel && refs.camelGroup) {
    gameState.isRolling = false;
    let combatLabel = null;

    if (gameState.attackType) {
      const totalDur = gameState.attackDuration || 0.38;
      gameState.attackTimer -= dt;
      const progress = 1 - Math.max(0, gameState.attackTimer) / totalDur;
      const activeStart = getAttackHitStart(gameState.attackType);

      if (progress >= activeStart && !gameState.attackHitDone) {
        gameState.attackHitDone = true;
        spawnSlashArc(pos, refs.playerGroup.rotation.y, gameState.attackType);
        checkPlayerMeleeHit();
      }
      if (gameState.attackType === "spin" && progress >= 0.15 && progress <= 0.85) {
        checkPlayerMeleeHit();
      }

      const finishedType = gameState.attackType;
      if (gameState.attackTimer <= 0) {
        gameState.attackType = null;
        refs.playerVisual.rotation.y = 0;
        if (finishedType === "combo") {
          gameState.comboStep = (gameState.comboStep + 1) % WEAPON_STATS.dualswords.combo.length;
          gameState.comboResetTimer = 0.55;
          if (gameState.queuedCombo) {
            gameState.queuedCombo = false;
            tryAttack("combo");
          }
        }
      }
      combatLabel = "CAMEL ATTACK";
    } else if (gameState.isCrystalSight) {
      combatLabel = "CRYSTAL SIGHT";
    } else if (gameState.isAiming) {
      combatLabel = gameState.weapon === "spear" ? "AIMING SPEAR" : "AIMING BOW";
    } else if (gameState.isBlocking) {
      combatLabel = "CAMEL BLOCK";
    }

    const camelSpeed = updateCamelMounted(dt, moveDir, wantsRun);
    pos.copy(getCamelSeatPosition());

    if (gameState.isAiming || gameState.attackType) {
      const aimYaw = Math.atan2(-Math.sin(camState.yaw), -Math.cos(camState.yaw));
      let diff = aimYaw - refs.playerGroup.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      refs.playerGroup.rotation.y += diff * Math.min(1, dt * 16);
    } else {
      let diff = refs.camelGroup.rotation.y - refs.playerGroup.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      refs.playerGroup.rotation.y += diff * Math.min(1, dt * 10);
    }

    if (combatLabel) {
      gameState.actionLabel = combatLabel;
    } else if (refs.camelState && !refs.camelState.isGrounded) {
      gameState.actionLabel = "CAMEL JUMP";
    } else if (camelSpeed > 11.5) {
      gameState.actionLabel = gameState.camelDesertBoostActive ? "DESERT STRIDE" : "CAMEL CANTER";
    } else if (camelSpeed > 0.3) {
      gameState.actionLabel = "CAMEL PACE";
    } else {
      gameState.actionLabel = "ON CAMEL";
    }

    if (gameState.staminaRegenTimer > 0) {
      gameState.staminaRegenTimer = Math.max(0, gameState.staminaRegenTimer - dt);
    } else if (!(wantsRun && moveDir) && !gameState.attackType && gameState.stamina < CONFIG.maxStamina) {
      const regenRate = (gameState.isBlocking ? CONFIG.staminaRegenRate * 0.35 : CONFIG.staminaRegenRate) * getOathRegenMult();
      gameState.stamina = Math.min(CONFIG.maxStamina, gameState.stamina + regenRate * dt);
    }

    if (gameState.lowStaminaFlashTimer > 0) {
      gameState.lowStaminaFlashTimer = Math.max(0, gameState.lowStaminaFlashTimer - dt);
    }
    if (refs.playerParts.bowNockedArrow) {
      refs.playerParts.bowNockedArrow.visible =
        gameState.weapon === "bow" && gameState.arrows > 0 && gameState.bowCooldown <= 0;
    }

    animateCharacter(dt, camelSpeed, camelSpeed > 11.5);
    return;
  }

  // Mounted combat & riding flow (horse handles locomotion; rider handles weapons)
  if (gameState.isMounted && refs.horseGroup) {
    gameState.isRolling = false;
    let combatLabel = null;

    if (gameState.attackType) {
      const spec = getCurrentAttackSpec();
      const totalDur = gameState.attackDuration || 0.38;
      gameState.attackTimer -= dt;
      const progress = 1 - Math.max(0, gameState.attackTimer) / totalDur;
      const activeStart = getAttackHitStart(gameState.attackType);

      if (progress >= activeStart && !gameState.attackHitDone) {
        gameState.attackHitDone = true;
        spawnSlashArc(pos, refs.playerGroup.rotation.y, gameState.attackType);
        checkPlayerMeleeHit();
      }
      if (gameState.attackType === "spin" && progress >= 0.15 && progress <= 0.85) {
        checkPlayerMeleeHit();
      }

      const finishedType = gameState.attackType;
      if (gameState.attackTimer <= 0) {
        gameState.attackType = null;
        refs.playerVisual.rotation.y = 0;
        if (finishedType === "combo") {
          gameState.comboStep = (gameState.comboStep + 1) % WEAPON_STATS.dualswords.combo.length;
          gameState.comboResetTimer = 0.55;
          if (gameState.queuedCombo) {
            gameState.queuedCombo = false;
            tryAttack("combo");
          }
        }
      }

      if (finishedType === "thrust") combatLabel = "MOUNTED THRUST";
      else if (finishedType === "sweep") combatLabel = "MOUNTED SWEEP";
      else if (finishedType === "combo") combatLabel = "MOUNTED COMBO " + (gameState.comboStep + 1) + "/3";
      else if (finishedType === "spin") combatLabel = "MOUNTED SPIN";
      else if (finishedType === "heavy") combatLabel = "MOUNTED HEAVY";
      else combatLabel = "MOUNTED SLASH";
    } else if (gameState.isCrystalSight) {
      combatLabel = "CRYSTAL SIGHT";
    } else if (gameState.isAiming) {
      combatLabel = gameState.weapon === "spear" ? "AIMING SPEAR" : "AIMING BOW";
    } else if (gameState.isBlocking) {
      combatLabel = "MOUNTED BLOCK";
    }

    // Update horse physics & movement, then seat player on saddle
    const rideSpeed = updateHorseMovementMounted(dt, moveDir, wantsRun);
    pos.set(refs.horseGroup.position.x, refs.horseGroup.position.y + 1.04, refs.horseGroup.position.z);

    if (gameState.isAiming || gameState.attackType) {
      const aimYaw = Math.atan2(-Math.sin(camState.yaw), -Math.cos(camState.yaw));
      let diff = aimYaw - refs.playerGroup.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      refs.playerGroup.rotation.y += diff * Math.min(1, dt * 16);
    } else {
      let diff = refs.horseGroup.rotation.y - refs.playerGroup.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      refs.playerGroup.rotation.y += diff * Math.min(1, dt * 12);
    }

    if (combatLabel) {
      gameState.actionLabel = combatLabel;
    } else if (!refs.horseState.isGrounded) {
      gameState.actionLabel = "HORSE JUMP";
    } else if (gameState.isGalloping) {
      gameState.actionLabel = "GALLOPING";
    } else if (rideSpeed > 0.2) {
      gameState.actionLabel = "RIDING";
    } else {
      gameState.actionLabel = "MOUNTED";
    }

    // Stamina regen when not galloping or attacking
    if (gameState.staminaRegenTimer > 0) {
      gameState.staminaRegenTimer = Math.max(0, gameState.staminaRegenTimer - dt);
    } else if (!gameState.isGalloping && !gameState.attackType && gameState.stamina < CONFIG.maxStamina) {
      const regenRate = (gameState.isBlocking ? CONFIG.staminaRegenRate * 0.35 : CONFIG.staminaRegenRate) * getOathRegenMult();
      gameState.stamina = Math.min(CONFIG.maxStamina, gameState.stamina + regenRate * dt);
    }

    if (gameState.lowStaminaFlashTimer > 0) {
      gameState.lowStaminaFlashTimer = Math.max(0, gameState.lowStaminaFlashTimer - dt);
    }
    if (refs.playerParts.bowNockedArrow) {
      refs.playerParts.bowNockedArrow.visible =
        gameState.weapon === "bow" && gameState.arrows > 0 && gameState.bowCooldown <= 0;
    }

    animateCharacter(dt, rideSpeed, gameState.isGalloping);
    return;
  }

  gameState.isGalloping = false;

  let currentSpeed = 0;
  let isSprinting = false;

  if (gameState.isRolling) {
    gameState.rollTimer -= dt;
    const progress = 1 - Math.max(0, gameState.rollTimer) / CONFIG.rollDuration;
    const burst = CONFIG.rollSpeed * (1.15 - 0.45 * progress);
    pos.x += gameState.rollDir.x * burst * dt;
    pos.z += gameState.rollDir.z * burst * dt;

    if (Math.random() < 0.45) spawnDustPuff(pos);

    if (gameState.rollTimer <= 0) {
      gameState.isRolling = false;
      refs.playerParts.rollPivot.rotation.x = 0;
      refs.playerParts.rollPivot.position.y = 0.9;
    }
    gameState.actionLabel = "DODGE ROLL";
  } else if (gameState.attackType) {
    const spec = getCurrentAttackSpec();
    const totalDur = gameState.attackDuration || 0.38;
    gameState.attackTimer -= dt;
    const progress = 1 - Math.max(0, gameState.attackTimer) / totalDur;

    const activeStart = getAttackHitStart(gameState.attackType);
    if (spec && progress >= activeStart && progress <= activeStart + 0.35) {
      pos.x += Math.sin(refs.playerGroup.rotation.y) * spec.lunge * dt;
      pos.z += Math.cos(refs.playerGroup.rotation.y) * spec.lunge * dt;
    }

    if (progress >= activeStart && !gameState.attackHitDone) {
      gameState.attackHitDone = true;
      spawnSlashArc(pos, refs.playerGroup.rotation.y, gameState.attackType);
      checkPlayerMeleeHit();
    }

    // Spin attack can hit enemies throughout the 360-degree turn
    if (gameState.attackType === "spin" && progress >= 0.15 && progress <= 0.85) {
      checkPlayerMeleeHit();
    }

    const finishedType = gameState.attackType;
    if (gameState.attackTimer <= 0) {
      gameState.attackType = null;
      refs.playerVisual.rotation.y = 0;

      if (finishedType === "combo") {
        gameState.comboStep = (gameState.comboStep + 1) % WEAPON_STATS.dualswords.combo.length;
        gameState.comboResetTimer = 0.55;
        if (gameState.queuedCombo) {
          gameState.queuedCombo = false;
          tryAttack("combo");
        }
      }
    }

    if (finishedType === "thrust") gameState.actionLabel = "SPEAR THRUST";
    else if (finishedType === "sweep") gameState.actionLabel = "SPEAR SWEEP";
    else if (finishedType === "combo") gameState.actionLabel = "DUAL COMBO " + (gameState.comboStep + 1) + "/3";
    else if (finishedType === "spin") gameState.actionLabel = "SPIN ATTACK";
    else if (finishedType === "cleave") gameState.actionLabel = "AXE CLEAVE";
    else if (finishedType === "sunder") gameState.actionLabel = "ARMOR SUNDER";
    else if (finishedType === "crush") gameState.actionLabel = "HAMMER CRUSH";
    else if (finishedType === "seismic_slam") gameState.actionLabel = "SEISMIC SLAM";
    else if (finishedType === "heavy") gameState.actionLabel = "HEAVY ATTACK";
    else gameState.actionLabel = "LIGHT ATTACK";
  } else if (moveDir) {
    if (wantsRun && !gameState.isBlocking && !gameState.isAiming && gameState.stamina > 0.5) {
      isSprinting = true;
      currentSpeed = CONFIG.runSpeed;
      gameState.stamina = Math.max(0, gameState.stamina - CONFIG.sprintStaminaDrain * dt);
      gameState.staminaRegenTimer = CONFIG.staminaRegenDelay;
      if (gameState.stamina <= 0.5) {
        gameState.lowStaminaFlashTimer = 0.25;
      }
    } else if (gameState.isBlocking) {
      currentSpeed = CONFIG.walkSpeed * CONFIG.blockMoveFactor;
    } else if (gameState.isAiming) {
      currentSpeed = CONFIG.walkSpeed * CONFIG.aimMoveFactor;
    } else {
      currentSpeed = CONFIG.walkSpeed;
    }
    if (gameState.frozenSlowTimer > 0 || gameState.webSlowTimer > 0) {
      currentSpeed *= 0.46;
    }
    if (gameState.swimActive) {
      currentSpeed *= 0.62;
    }

    if (gameState.onIceFloor && refs.playerParts) {
      const targetVx = moveDir.x * currentSpeed;
      const targetVz = moveDir.z * currentSpeed;
      refs.playerParts.iceVelX = (refs.playerParts.iceVelX || 0) + (targetVx - (refs.playerParts.iceVelX || 0)) * Math.min(1, dt * 2.2);
      refs.playerParts.iceVelZ = (refs.playerParts.iceVelZ || 0) + (targetVz - (refs.playerParts.iceVelZ || 0)) * Math.min(1, dt * 2.2);
      pos.x += refs.playerParts.iceVelX * dt;
      pos.z += refs.playerParts.iceVelZ * dt;
    } else {
      if (refs.playerParts) {
        refs.playerParts.iceVelX = moveDir.x * currentSpeed * 0.5;
        refs.playerParts.iceVelZ = moveDir.z * currentSpeed * 0.5;
      }
      pos.x += moveDir.x * currentSpeed * dt;
      pos.z += moveDir.z * currentSpeed * dt;
    }

    const targetYaw = gameState.isAiming
      ? Math.atan2(-Math.sin(camState.yaw), -Math.cos(camState.yaw))
      : Math.atan2(moveDir.x, moveDir.z);

    let diff = targetYaw - refs.playerGroup.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    refs.playerGroup.rotation.y += diff * Math.min(1, dt * 14);

    if (gameState.isCrystalSight) gameState.actionLabel = "CRYSTAL SIGHT";
    else if (gameState.isAiming) gameState.actionLabel = gameState.weapon === "spear" ? "AIMING SPEAR" : "AIMING BOW";
    else if (gameState.isBlocking) gameState.actionLabel = "BLOCKING";
    else if (gameState.swimActive) gameState.actionLabel = "SWIMMING";
    else if (gameState.webSlowTimer > 0) gameState.actionLabel = "WEB-BOUND";
    else if (gameState.onIceFloor) gameState.actionLabel = "SLIDING (ICE)";
    else gameState.actionLabel = isSprinting ? "RUNNING" : "WALKING";
  } else {
    if (gameState.onIceFloor && refs.playerParts && (Math.abs(refs.playerParts.iceVelX || 0) > 0.1 || Math.abs(refs.playerParts.iceVelZ || 0) > 0.1)) {
      const friction = Math.max(0, 1 - dt * 1.15);
      refs.playerParts.iceVelX *= friction;
      refs.playerParts.iceVelZ *= friction;
      pos.x += refs.playerParts.iceVelX * dt;
      pos.z += refs.playerParts.iceVelZ * dt;
    } else if (refs.playerParts) {
      refs.playerParts.iceVelX = 0;
      refs.playerParts.iceVelZ = 0;
    }
    if (gameState.isAiming) {
      const aimYaw = Math.atan2(-Math.sin(camState.yaw), -Math.cos(camState.yaw));
      let diff = aimYaw - refs.playerGroup.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      refs.playerGroup.rotation.y += diff * Math.min(1, dt * 16);
    }

    if (gameState.isCrystalSight) gameState.actionLabel = "CRYSTAL SIGHT";
    else if (gameState.isAiming) gameState.actionLabel = gameState.weapon === "spear" ? "AIMING SPEAR" : "AIMING BOW";
    else if (gameState.isBlocking) gameState.actionLabel = "BLOCKING";
    else gameState.actionLabel = "IDLE";
  }

  const wasGrounded = gameState.isGrounded;

  // Gravity & vertical velocity
  refs.playerParts.velocity.y -= CONFIG.gravity * dt;
  pos.y += refs.playerParts.velocity.y * dt;

  // Collide with terrain, obstacles, and support surfaces
  const supportY = resolveEntityCollisions(
    pos, prevY, refs.playerParts.velocity, CONFIG.playerRadius, CONFIG.playerHeight
  );

  // Snap gently when walking/rolling down hills so character stays grounded on slopes
  const slopeSnap = wasGrounded && refs.playerParts.velocity.y <= 0 && (pos.y - supportY) <= 0.35;

  if (pos.y <= supportY || slopeSnap) {
    pos.y = supportY;
    refs.playerParts.velocity.y = 0;
    gameState.isGrounded = true;
    gameState.coyoteTimer = 0.1;
  } else {
    gameState.isGrounded = false;
    gameState.coyoteTimer = Math.max(0, gameState.coyoteTimer - dt);
    if (!gameState.isRolling && !gameState.attackType && !gameState.isAiming) {
      gameState.actionLabel = refs.playerParts.velocity.y > 0 ? "JUMPING" : "FALLING";
    }
  }

  // Stamina regeneration (slower while holding shield up)
  if (gameState.staminaRegenTimer > 0) {
    gameState.staminaRegenTimer = Math.max(0, gameState.staminaRegenTimer - dt);
  } else if (!isSprinting && !gameState.isRolling && !gameState.attackType && gameState.stamina < CONFIG.maxStamina) {
    const regenRate = (gameState.isBlocking ? CONFIG.staminaRegenRate * 0.35 : CONFIG.staminaRegenRate) * getOathRegenMult();
    gameState.stamina = Math.min(CONFIG.maxStamina, gameState.stamina + regenRate * dt);
  }

  if (gameState.lowStaminaFlashTimer > 0) {
    gameState.lowStaminaFlashTimer = Math.max(0, gameState.lowStaminaFlashTimer - dt);
  }

  // Show nocked arrow only in bow mode when ready to shoot
  if (refs.playerParts.bowNockedArrow) {
    refs.playerParts.bowNockedArrow.visible =
      gameState.weapon === "bow" && gameState.arrows > 0 && gameState.bowCooldown <= 0;
  }

  animateCharacter(dt, currentSpeed, isSprinting);
}

export function easeOutCubic(t) {
  const c = Math.max(0, Math.min(1, t));
  const inv = 1 - c;
  return 1 - inv * inv * inv;
}

export function easeInOutQuad(t) {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function blendVal(cur, tgt, rate, dt) {
  return cur + (tgt - cur) * Math.min(1, dt * rate);
}

function blendRot(obj, tx, ty, tz, rate, dt) {
  if (!obj) return;
  const a = Math.min(1, dt * rate);
  obj.rotation.x += (tx - obj.rotation.x) * a;
  obj.rotation.y += (ty - obj.rotation.y) * a;
  obj.rotation.z += (tz - obj.rotation.z) * a;
}

export function animateCharacter(dt, speed, isSprinting) {
  const p = refs.playerParts;
  const vy = p.velocity ? p.velocity.y : 0;

  if (gameState.isRolling) {
    const progress = 1 - Math.max(0, gameState.rollTimer) / CONFIG.rollDuration;
    p.rollPivot.rotation.x = progress * Math.PI * 2;
    p.rollPivot.position.y = 0.68;
    p.leftArm.rotation.set(-0.9, 0, 0);
    p.rightArm.rotation.set(-0.9, 0, 0);
    p.leftLeg.rotation.x = 0.8;
    p.rightLeg.rotation.x = 0.8;
    p.capePivot.rotation.x = 0.5;
    refs.playerVisual.rotation.set(0, 0, 0);
    if (p.headGroup) p.headGroup.rotation.set(0.18, 0, 0);
    return;
  }

  p.rollPivot.rotation.x = 0;
  p.rollPivot.position.y = 0.9;

  // Subtle head tracking with camera pitch + idle breath
  if (p.headGroup) {
    const lookPitch = Math.max(-0.28, Math.min(0.24, -camState.pitch * 0.25));
    const idleNod = speed <= 0.2 && !gameState.attackType ? Math.sin(p.animTime) * 0.025 : 0;
    p.headGroup.rotation.x = blendVal(p.headGroup.rotation.x, lookPitch + idleNod, 14, dt);
  }

  // Legs, torso lean & cape locomotion
  if (gameState.isOnBird) {
    p.leftLeg.rotation.set(-0.55, 0, -0.32);
    p.rightLeg.rotation.set(-0.55, 0, 0.32);
    refs.playerVisual.rotation.x = blendVal(refs.playerVisual.rotation.x, refs.birdState && refs.birdState.isFlying ? 0.12 : 0.02, 12, dt);
    p.capePivot.rotation.x = (refs.birdState && refs.birdState.isFlying ? 0.65 : 0.14) + Math.sin(p.animTime * 2.2) * 0.08;
  } else if (gameState.isInChariot) {
    p.leftLeg.rotation.set(0, 0, -0.08);
    p.rightLeg.rotation.set(0, 0, 0.08);
    refs.playerVisual.rotation.x = blendVal(refs.playerVisual.rotation.x, 0.04, 12, dt);
    p.capePivot.rotation.x = (speed > 13 ? 0.65 : (speed > 1 ? 0.28 : 0.08)) + Math.sin(p.animTime * 2) * 0.05;
  } else if (gameState.isOnElephant) {
    p.leftLeg.rotation.set(-0.48, 0, -0.44);
    p.rightLeg.rotation.set(-0.48, 0, 0.44);
    refs.playerVisual.rotation.x = blendVal(refs.playerVisual.rotation.x, speed > 8.2 ? 0.08 : 0.02, 12, dt);
    p.capePivot.rotation.x = (speed > 8.2 ? 0.45 : 0.14) + Math.sin(p.animTime * 2) * 0.05;
  } else if (gameState.isOnCamel) {
    p.leftLeg.rotation.set(-0.56, 0, -0.36);
    p.rightLeg.rotation.set(-0.56, 0, 0.36);
    refs.playerVisual.rotation.x = blendVal(refs.playerVisual.rotation.x, speed > 11.5 ? 0.1 : 0.02, 12, dt);
    p.capePivot.rotation.x = (speed > 11.5 ? 0.52 : 0.18) + Math.sin(p.animTime * 2) * 0.06;
  } else if (gameState.isMounted) {
    p.leftLeg.rotation.set(-0.62, 0, -0.34);
    p.rightLeg.rotation.set(-0.62, 0, 0.34);
    refs.playerVisual.rotation.x = blendVal(refs.playerVisual.rotation.x, gameState.isGalloping ? 0.16 : 0.04, 12, dt);
    p.capePivot.rotation.x = (gameState.isGalloping ? 0.68 : 0.22) + Math.sin(p.animTime * 2) * 0.06;
  } else if (!gameState.isGrounded) {
    // Dynamic airborne jump vs falling poses
    p.animTime += dt * 4.5;
    if (vy > 1.0) {
      blendRot(p.leftLeg, -0.78, 0, 0, 14, dt);
      blendRot(p.rightLeg, 0.42, 0, 0, 14, dt);
      refs.playerVisual.rotation.x = blendVal(refs.playerVisual.rotation.x, -0.06, 12, dt);
      p.capePivot.rotation.x = blendVal(p.capePivot.rotation.x, 0.34, 10, dt);
    } else {
      blendRot(p.leftLeg, 0.34, 0, -0.06, 12, dt);
      blendRot(p.rightLeg, -0.32, 0, 0.06, 12, dt);
      refs.playerVisual.rotation.x = blendVal(refs.playerVisual.rotation.x, 0.06, 12, dt);
      p.capePivot.rotation.x = blendVal(p.capePivot.rotation.x, 0.72 + Math.sin(p.animTime * 2.5) * 0.1, 10, dt);
    }
  } else if (speed > 0.2) {
    const rate = isSprinting ? 13.5 : 8.5;
    const amp = isSprinting ? 0.82 : 0.52;
    p.animTime += dt * rate;
    const swing = Math.sin(p.animTime) * amp;
    p.leftLeg.rotation.set(swing, 0, 0);
    p.rightLeg.rotation.set(-swing, 0, 0);
    p.rollPivot.position.y = 0.9 + Math.abs(Math.sin(p.animTime)) * (isSprinting ? 0.065 : 0.032);
    refs.playerVisual.rotation.x = blendVal(refs.playerVisual.rotation.x, isSprinting ? 0.14 : 0.05, 12, dt);
    refs.playerVisual.rotation.z = blendVal(refs.playerVisual.rotation.z, Math.sin(p.animTime) * (isSprinting ? 0.038 : 0.02), 14, dt);
    p.capePivot.rotation.x = (isSprinting ? 0.55 : 0.25) + Math.sin(p.animTime * 2) * 0.08;
  } else {
    p.animTime += dt * 2.2;
    const settle = Math.min(1, dt * 10);
    p.leftLeg.rotation.x *= 1 - settle;
    p.rightLeg.rotation.x *= 1 - settle;
    p.leftLeg.rotation.z *= 1 - settle;
    p.rightLeg.rotation.z *= 1 - settle;
    p.rollPivot.position.y = 0.9 + Math.sin(p.animTime) * 0.016;
    const targetLeanX = gameState.isBlocking ? 0.08 : 0;
    refs.playerVisual.rotation.x = blendVal(refs.playerVisual.rotation.x, targetLeanX, 12, dt);
    refs.playerVisual.rotation.z = blendVal(refs.playerVisual.rotation.z, 0, 12, dt);
    p.capePivot.rotation.x = 0.08 + Math.sin(p.animTime) * 0.03;
  }

  // Bow mode arm poses
  if (gameState.weapon === "bow") {
    refs.playerVisual.rotation.y = blendVal(refs.playerVisual.rotation.y, 0, 16, dt);
    if (gameState.isAiming) {
      blendRot(p.leftArm, -1.45 - camState.pitch * 0.45, 0.15, 0, 22, dt);
      blendRot(p.rightArm, -1.35 - camState.pitch * 0.45, -0.55, 0.25, 22, dt);
    } else if (!gameState.isGrounded) {
      const airSpread = vy > 1.0 ? 0.14 : 0.28;
      blendRot(p.leftArm, vy > 1.0 ? -0.9 : -0.55, 0, -airSpread, 14, dt);
      blendRot(p.rightArm, vy > 1.0 ? -0.9 : -0.55, 0, airSpread, 14, dt);
    } else if (speed > 0.2) {
      const amp = isSprinting ? 0.82 : 0.52;
      p.leftArm.rotation.set(-Math.sin(p.animTime) * amp * 0.5, 0, 0);
      p.rightArm.rotation.set(Math.sin(p.animTime) * amp * 0.65, 0, 0);
    } else {
      const sway = Math.sin(p.animTime) * 0.03;
      blendRot(p.leftArm, -0.25 + sway, 0.1, 0, 12, dt);
      blendRot(p.rightArm, -0.15 - sway, 0, 0.05, 12, dt);
    }
    return;
  }

  // Spear mode arm poses
  if (gameState.weapon === "spear") {
    if (gameState.attackType === "thrust") {
      const t = 1 - Math.max(0, gameState.attackTimer) / gameState.attackDuration;
      p.leftArm.rotation.set(-0.65, 0.45, 0);
      if (t < 0.25) {
        const k = easeInOutQuad(t / 0.25);
        p.rightArm.rotation.set(0.35 * k, 0, 0.1);
        p.spearGroup.rotation.x = Math.PI * (0.22 + 0.24 * k);
        refs.playerVisual.rotation.y = -0.2 * k;
      } else if (t < 0.6) {
        const k = easeOutCubic((t - 0.25) / 0.35);
        p.rightArm.rotation.set(0.35 - 1.85 * k, 0, 0);
        p.spearGroup.rotation.x = Math.PI * 0.48;
        refs.playerVisual.rotation.y = -0.2 + 0.28 * k;
      } else {
        const k = easeInOutQuad((t - 0.6) / 0.4);
        p.rightArm.rotation.set(-1.5 * (1 - k), 0, 0);
        p.spearGroup.rotation.x = Math.PI * (0.48 - 0.26 * k);
        refs.playerVisual.rotation.y = 0.08 * (1 - k);
      }
    } else if (gameState.attackType === "sweep") {
      const t = 1 - Math.max(0, gameState.attackTimer) / gameState.attackDuration;
      p.leftArm.rotation.set(-0.8, 0.4, 0);
      p.spearGroup.rotation.x = Math.PI * 0.5;
      if (t < 0.3) {
        const k = easeInOutQuad(t / 0.3);
        p.rightArm.rotation.set(-1.25 * k, -1.0 * k, -0.5 * k);
        refs.playerVisual.rotation.y = -0.62 * k;
      } else if (t < 0.7) {
        const k = easeOutCubic((t - 0.3) / 0.4);
        p.rightArm.rotation.set(-1.25, -1.0 + 2.3 * k, -0.5 + 0.9 * k);
        refs.playerVisual.rotation.y = -0.62 + 1.32 * k;
      } else {
        const k = easeInOutQuad((t - 0.7) / 0.3);
        p.rightArm.rotation.set(-1.25 * (1 - k), 1.3 * (1 - k), 0.4 * (1 - k));
        refs.playerVisual.rotation.y = 0.7 * (1 - k);
      }
    } else if (gameState.isAiming) {
      refs.playerVisual.rotation.y = blendVal(refs.playerVisual.rotation.y, 0, 16, dt);
      blendRot(p.leftArm, -0.6, 0.2, 0, 18, dt);
      blendRot(p.rightArm, -2.2 - camState.pitch * 0.4, 0, 0.12, 18, dt);
      p.spearGroup.rotation.x = Math.PI * 0.42;
    } else {
      refs.playerVisual.rotation.y = blendVal(refs.playerVisual.rotation.y, 0, 16, dt);
      p.spearGroup.rotation.x = Math.PI * 0.22;
      if (!gameState.isGrounded) {
        const airSpread = vy > 1.0 ? 0.14 : 0.28;
        blendRot(p.leftArm, vy > 1.0 ? -0.9 : -0.55, 0, -airSpread, 14, dt);
        blendRot(p.rightArm, vy > 1.0 ? -0.9 : -0.55, 0, airSpread, 14, dt);
      } else if (speed > 0.2) {
        const amp = isSprinting ? 0.82 : 0.52;
        p.leftArm.rotation.set(-Math.sin(p.animTime) * amp * 0.65, 0, 0);
        p.rightArm.rotation.set(Math.sin(p.animTime) * amp * 0.45 - 0.25, 0, 0.1);
      } else {
        const sway = Math.sin(p.animTime) * 0.03;
        blendRot(p.leftArm, sway, 0, 0, 12, dt);
        blendRot(p.rightArm, -0.28 - sway, 0, 0.12, 12, dt);
      }
    }
    return;
  }

  // Double Swords mode arm poses
  if (gameState.weapon === "dualswords") {
    if (gameState.attackType === "spin") {
      const t = 1 - Math.max(0, gameState.attackTimer) / gameState.attackDuration;
      refs.playerVisual.rotation.y = t * Math.PI * 2;
      p.leftArm.rotation.set(-1.2, 0, -1.25);
      p.rightArm.rotation.set(-1.2, 0, 1.25);
    } else if (gameState.attackType === "combo") {
      const t = 1 - Math.max(0, gameState.attackTimer) / gameState.attackDuration;
      const swingCurve = Math.sin(easeOutCubic(t) * Math.PI);
      if (gameState.comboStep === 0) {
        p.rightArm.rotation.set(-1.35 * swingCurve, 1.1 * swingCurve, 0.35 * swingCurve);
        p.leftArm.rotation.set(-0.35, 0, -0.2);
        refs.playerVisual.rotation.y = 0.35 * swingCurve;
      } else if (gameState.comboStep === 1) {
        p.leftArm.rotation.set(-1.35 * swingCurve, -1.1 * swingCurve, -0.35 * swingCurve);
        p.rightArm.rotation.set(-0.35, 0, 0.2);
        refs.playerVisual.rotation.y = -0.35 * swingCurve;
      } else {
        p.leftArm.rotation.set(-1.55 * swingCurve, 0.85 * swingCurve, 0.4 * swingCurve);
        p.rightArm.rotation.set(-1.55 * swingCurve, -0.85 * swingCurve, -0.4 * swingCurve);
        refs.playerVisual.rotation.y = 0;
      }
    } else {
      refs.playerVisual.rotation.y = blendVal(refs.playerVisual.rotation.y, 0, 16, dt);
      if (!gameState.isGrounded) {
        const airSpread = vy > 1.0 ? 0.18 : 0.32;
        blendRot(p.leftArm, vy > 1.0 ? -0.9 : -0.55, 0, -airSpread, 14, dt);
        blendRot(p.rightArm, vy > 1.0 ? -0.9 : -0.55, 0, airSpread, 14, dt);
      } else if (speed > 0.2) {
        const amp = isSprinting ? 0.82 : 0.52;
        p.leftArm.rotation.set(-Math.sin(p.animTime) * amp * 0.75, 0, -0.15);
        p.rightArm.rotation.set(Math.sin(p.animTime) * amp * 0.75, 0, 0.15);
      } else {
        const sway = Math.sin(p.animTime) * 0.03;
        blendRot(p.leftArm, -0.22 + sway, 0, -0.18, 12, dt);
        blendRot(p.rightArm, -0.22 - sway, 0, 0.18, 12, dt);
      }
    }
    return;
  }

  // Battle Axe mode arm poses
  if (gameState.weapon === "axe") {
    p.axeGroup.rotation.x = Math.PI * 0.42;
    if (gameState.attackType === "cleave") {
      const t = 1 - Math.max(0, gameState.attackTimer) / gameState.attackDuration;
      p.leftArm.rotation.set(-0.35, 0.2, 0);
      if (t < 0.28) {
        const k = easeInOutQuad(t / 0.28);
        p.rightArm.rotation.set(-1.35 * k, -0.75 * k, -0.45 * k);
        refs.playerVisual.rotation.y = -0.34 * k;
      } else if (t < 0.65) {
        const k = easeOutCubic((t - 0.28) / 0.37);
        p.rightArm.rotation.set(-1.35 + 2.05 * k, -0.75 + 1.65 * k, -0.45 + 0.8 * k);
        refs.playerVisual.rotation.y = -0.34 + 0.7 * k;
      } else {
        const k = easeInOutQuad((t - 0.65) / 0.35);
        p.rightArm.rotation.set(0.7 * (1 - k), 0.9 * (1 - k), 0.35 * (1 - k));
        refs.playerVisual.rotation.y = 0.36 * (1 - k);
      }
    } else if (gameState.attackType === "sunder") {
      const t = 1 - Math.max(0, gameState.attackTimer) / gameState.attackDuration;
      p.leftArm.rotation.set(-0.55, 0.35, 0);
      if (t < 0.44) {
        const k = easeInOutQuad(t / 0.44);
        p.rightArm.rotation.set(-2.55 * k, -0.35 * k, -0.3 * k);
        refs.playerVisual.rotation.y = -0.44 * k;
      } else if (t < 0.72) {
        const k = easeOutCubic((t - 0.44) / 0.28);
        p.rightArm.rotation.set(-2.55 + 3.15 * k, -0.35 + 0.75 * k, -0.3 + 0.4 * k);
        refs.playerVisual.rotation.y = -0.44 + 0.8 * k;
      } else {
        const k = easeInOutQuad((t - 0.72) / 0.28);
        p.rightArm.rotation.set(0.6 * (1 - k), 0.4 * (1 - k), 0.1 * (1 - k));
        refs.playerVisual.rotation.y = 0.36 * (1 - k);
      }
    } else {
      refs.playerVisual.rotation.y = blendVal(refs.playerVisual.rotation.y, 0, 16, dt);
      if (!gameState.isGrounded) {
        const airSpread = vy > 1.0 ? 0.14 : 0.28;
        blendRot(p.leftArm, vy > 1.0 ? -0.9 : -0.55, 0, -airSpread, 14, dt);
        blendRot(p.rightArm, vy > 1.0 ? -0.9 : -0.55, 0, airSpread, 14, dt);
      } else if (speed > 0.2) {
        const amp = isSprinting ? 0.82 : 0.52;
        p.leftArm.rotation.set(-Math.sin(p.animTime) * amp * 0.65, 0, 0);
        p.rightArm.rotation.set(Math.sin(p.animTime) * amp * 0.45 - 0.22, 0, 0.16);
      } else {
        const sway = Math.sin(p.animTime) * 0.03;
        blendRot(p.leftArm, -0.12 + sway, 0, -0.1, 12, dt);
        blendRot(p.rightArm, -0.26 - sway, 0, 0.14, 12, dt);
      }
    }
    return;
  }

  // War Hammer mode arm poses (braced heavy maul)
  if (gameState.weapon === "hammer") {
    p.hammerGroup.rotation.x = Math.PI * 0.42;
    if (gameState.attackType === "crush") {
      const t = 1 - Math.max(0, gameState.attackTimer) / gameState.attackDuration;
      if (t < 0.36) {
        const k = easeInOutQuad(t / 0.36);
        p.rightArm.rotation.set(-1.4 * k, -0.95 * k, -0.45 * k);
        p.leftArm.rotation.set(-1.15 * k, -0.25 * k, 0);
        refs.playerVisual.rotation.y = -0.46 * k;
      } else if (t < 0.7) {
        const k = easeOutCubic((t - 0.36) / 0.34);
        p.rightArm.rotation.set(-1.4 + 1.9 * k, -0.95 + 1.9 * k, -0.45 + 0.85 * k);
        p.leftArm.rotation.set(-1.15 + 1.25 * k, -0.25 + 1.15 * k, 0);
        refs.playerVisual.rotation.y = -0.46 + 0.92 * k;
      } else {
        const k = easeInOutQuad((t - 0.7) / 0.3);
        p.rightArm.rotation.set(0.5 * (1 - k), 0.95 * (1 - k), 0.4 * (1 - k));
        p.leftArm.rotation.set(0.1 * (1 - k), 0.9 * (1 - k), 0);
        refs.playerVisual.rotation.y = 0.46 * (1 - k);
      }
    } else if (gameState.attackType === "seismic_slam") {
      const t = 1 - Math.max(0, gameState.attackTimer) / gameState.attackDuration;
      if (t < 0.52) {
        const k = easeInOutQuad(t / 0.52);
        p.rightArm.rotation.set(-2.75 * k, 0.25 * k, 0);
        p.leftArm.rotation.set(-2.55 * k, -0.25 * k, 0);
        refs.playerVisual.rotation.x = -0.14 * k;
      } else if (t < 0.76) {
        const k = easeOutCubic((t - 0.52) / 0.24);
        p.rightArm.rotation.set(-2.75 + 3.45 * k, 0.25 * (1 - k), 0);
        p.leftArm.rotation.set(-2.55 + 3.15 * k, -0.25 * (1 - k), 0);
        refs.playerVisual.rotation.x = -0.14 + 0.36 * k;
      } else {
        const k = easeInOutQuad((t - 0.76) / 0.24);
        p.rightArm.rotation.set(0.7 * (1 - k), 0, 0);
        p.leftArm.rotation.set(0.6 * (1 - k), 0, 0);
        refs.playerVisual.rotation.x = 0.22 * (1 - k);
      }
    } else {
      refs.playerVisual.rotation.y = blendVal(refs.playerVisual.rotation.y, 0, 16, dt);
      if (!gameState.isGrounded) {
        const airSpread = vy > 1.0 ? 0.14 : 0.28;
        blendRot(p.leftArm, vy > 1.0 ? -0.9 : -0.55, 0, -airSpread, 14, dt);
        blendRot(p.rightArm, vy > 1.0 ? -0.9 : -0.55, 0, airSpread, 14, dt);
      } else if (speed > 0.2) {
        const amp = isSprinting ? 0.82 : 0.52;
        p.leftArm.rotation.set(-0.55 - Math.sin(p.animTime) * amp * 0.25, 0.35, 0);
        p.rightArm.rotation.set(-0.55 + Math.sin(p.animTime) * amp * 0.25, -0.35, 0);
      } else {
        const sway = Math.sin(p.animTime) * 0.025;
        blendRot(p.leftArm, -0.55 + sway, 0.42, 0.1, 12, dt);
        blendRot(p.rightArm, -0.55 - sway, -0.38, -0.1, 12, dt);
      }
    }
    return;
  }

  // Left Arm (Shield) pose with smooth guard transition
  if (gameState.isBlocking) {
    blendRot(p.leftArm, -1.32, 0.88, 0.25, 22, dt);
  } else if (!gameState.isGrounded) {
    blendRot(p.leftArm, vy > 1.0 ? -0.9 : -0.55, 0, vy > 1.0 ? -0.14 : -0.28, 14, dt);
  } else if (speed > 0.2) {
    const amp = isSprinting ? 0.82 : 0.52;
    p.leftArm.rotation.set(-Math.sin(p.animTime) * amp * 0.7, 0, 0);
  } else {
    blendRot(p.leftArm, Math.sin(p.animTime) * 0.03, 0, 0, 12, dt);
  }

  // Right Arm (Sword) pose with eased anticipation + strike
  if (gameState.attackType === "light") {
    const t = 1 - Math.max(0, gameState.attackTimer) / gameState.attackDuration;
    if (t < 0.25) {
      const k = easeInOutQuad(t / 0.25);
      p.rightArm.rotation.set(-1.18 * k, -0.62 * k, -0.35 * k);
      refs.playerVisual.rotation.y = -0.26 * k;
    } else if (t < 0.6) {
      const k = easeOutCubic((t - 0.25) / 0.35);
      p.rightArm.rotation.set(-1.18 + 1.88 * k, -0.62 + 1.48 * k, -0.35 + 0.65 * k);
      refs.playerVisual.rotation.y = -0.26 + 0.58 * k;
    } else {
      const k = easeInOutQuad((t - 0.6) / 0.4);
      p.rightArm.rotation.set(0.7 * (1 - k), 0.86 * (1 - k), 0.3 * (1 - k));
      refs.playerVisual.rotation.y = 0.32 * (1 - k);
    }
    p.swordPivot.rotation.x = Math.PI * 0.46;
  } else if (gameState.attackType === "heavy") {
    const t = 1 - Math.max(0, gameState.attackTimer) / gameState.attackDuration;
    if (t < 0.42) {
      const k = easeInOutQuad(t / 0.42);
      p.rightArm.rotation.set(-2.38 * k, -0.25 * k, -0.2 * k);
      refs.playerVisual.rotation.y = -0.38 * k;
    } else if (t < 0.68) {
      const k = easeOutCubic((t - 0.42) / 0.26);
      p.rightArm.rotation.set(-2.38 + 2.88 * k, -0.25 + 0.65 * k, -0.2 + 0.3 * k);
      refs.playerVisual.rotation.y = -0.38 + 0.68 * k;
    } else {
      const k = easeInOutQuad((t - 0.68) / 0.32);
      p.rightArm.rotation.set(0.5 * (1 - k), 0.4 * (1 - k), 0.1 * (1 - k));
      refs.playerVisual.rotation.y = 0.3 * (1 - k);
    }
    p.swordPivot.rotation.x = Math.PI * 0.48;
  } else {
    refs.playerVisual.rotation.y = blendVal(refs.playerVisual.rotation.y, 0, 16, dt);
    p.swordPivot.rotation.x = Math.PI * 0.42;
    if (!gameState.isGrounded) {
      blendRot(p.rightArm, vy > 1.0 ? -0.9 : -0.55, 0, vy > 1.0 ? 0.14 : 0.28, 14, dt);
    } else if (speed > 0.2) {
      const amp = isSprinting ? 0.82 : 0.52;
      p.rightArm.rotation.set(Math.sin(p.animTime) * amp * 0.75, 0, 0);
    } else {
      const sway = Math.sin(p.animTime) * 0.03;
      blendRot(p.rightArm, -0.18 - sway, 0, 0.08, 12, dt);
    }
  }
}


export function getWeaponStatsSummary(weaponName) {
  const m = getWeaponUpgradeMults(weaponName);
  const lvl = (gameState.weaponLevels && gameState.weaponLevels[weaponName]) || 1;
  const prefix = lvl > 1 ? ("Lv." + lvl + " • ") : "";

  if (weaponName === "sword") {
    const l = getScaledAttackSpec(WEAPON_STATS.sword.light, "sword");
    const h = getScaledAttackSpec(WEAPON_STATS.sword.heavy, "sword");
    return prefix + "DMG " + l.damage + "/" + h.damage + " • SPD " + l.duration + "s • RCH " + l.reach + " • STAM " + l.stamina + "/" + h.stamina;
  }
  if (weaponName === "bow") {
    const dmg = Math.round(CONFIG.bowBaseDamage * m.dmgMult);
    const hs = Math.round(dmg * CONFIG.bowHeadshotMult);
    const spd = (CONFIG.bowCooldown * m.speedMult).toFixed(2);
    const stam = Math.max(3, Math.round(CONFIG.bowDrawCost * m.stamMult));
    return prefix + "DMG " + dmg + " (" + hs + " HS) • SPD " + spd + "s • RCH 50+ • STAM " + stam;
  }
  if (weaponName === "spear") {
    const t = getScaledAttackSpec(WEAPON_STATS.spear.thrust, "spear");
    const s = getScaledAttackSpec(WEAPON_STATS.spear.sweep, "spear");
    const th = Math.round(WEAPON_STATS.spear.throwDamage * m.dmgMult);
    return prefix + "DMG " + t.damage + "/" + s.damage + "/" + th + " • SPD " + t.duration + "s • RCH " + t.reach + " • STAM " + t.stamina + "/" + s.stamina;
  }
  if (weaponName === "dualswords") {
    const c0 = getScaledAttackSpec(WEAPON_STATS.dualswords.combo[0], "dualswords");
    const c2 = getScaledAttackSpec(WEAPON_STATS.dualswords.combo[2], "dualswords");
    const sp = getScaledAttackSpec(WEAPON_STATS.dualswords.spin, "dualswords");
    return prefix + "DMG " + c0.damage + "-" + c2.damage + " / " + sp.damage + " • SPD " + c0.duration + "s • RCH " + c0.reach + " • STAM " + c0.stamina + "/" + sp.stamina;
  }
  if (weaponName === "axe") {
    const cl = getScaledAttackSpec(WEAPON_STATS.axe.cleave, "axe");
    const su = getScaledAttackSpec(WEAPON_STATS.axe.sunder, "axe");
    return prefix + "DMG " + cl.damage + "/" + su.damage + " Sunder • SPD " + cl.duration + "s • RCH " + cl.reach + " • STAM " + cl.stamina + "/" + su.stamina;
  }
  if (weaponName === "hammer") {
    const cr = getScaledAttackSpec(WEAPON_STATS.hammer.crush, "hammer");
    const sl = getScaledAttackSpec(WEAPON_STATS.hammer.seismic_slam, "hammer");
    return prefix + "DMG " + cr.damage + "/" + sl.damage + " AoE • SPD " + cr.duration + "s • RCH " + cr.reach + "/" + sl.reach + " • STAM " + cr.stamina + "/" + sl.stamina;
  }
  return "";
}

export function updateWeaponVisualGlow() {
  if (!refs.playerParts || !refs.playerParts.weaponGlowMats) return;
  const gm = refs.playerParts.weaponGlowMats;

  function applyGlow(mat, lvl, baseHex) {
    if (!mat) return;
    if (lvl <= 1) {
      mat.emissive.setHex(baseHex);
      mat.emissiveIntensity = baseHex === 0x000000 ? 0 : 0.35;
    } else if (lvl === 2) {
      mat.emissive.setHex(0x286a8a);
      mat.emissiveIntensity = 0.5;
    } else if (lvl === 3) {
      mat.emissive.setHex(0x36b5e8);
      mat.emissiveIntensity = 0.78;
    } else {
      mat.emissive.setHex(0xffc94a);
      mat.emissiveIntensity = 0.95;
    }
  }

  applyGlow(gm.sword, gameState.weaponLevels.sword, 0x000000);
  applyGlow(gm.spear, gameState.weaponLevels.spear, 0x1c657a);
  if (gm.axe) applyGlow(gm.axe, gameState.weaponLevels.axe || 1, 0x000000);
  if (gm.hammer) applyGlow(gm.hammer, gameState.weaponLevels.hammer || 1, 0x000000);
  if (gm.dualswords) {
    gm.dualswords.forEach(function (m) { applyGlow(m, gameState.weaponLevels.dualswords, 0x164a5e); });
  }
  if (gm.bow) {
    gm.bow.emissiveIntensity = 0.95 + (gameState.weaponLevels.bow - 1) * 0.45;
  }
}
