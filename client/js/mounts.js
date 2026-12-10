// ============================================================================
// MOUNTS: HORSE, TWO-HORSE CHARIOT, FLYING WOODEN BIRD & FUEL CRYSTALS
// ============================================================================
import { CONFIG } from "./config.js";
import { getCatalogEntry } from "./catalog.js";
import { gameState, keys, inputState, refs } from "./state.js";
import { SoundFX } from "./audio.js";
import { getTerrainHeight, getRegionWeights, getNearbyColliders, resolveEntityCollisions } from "./world.js";
import { spawnDustPuff, spawnImpactSparks, spawnSlashArc, showCombatToast, triggerCameraShake } from "./effects.js";
import { turnToward, damageEnemy } from "./enemies.js";
import { isMountUnlocked } from "./modes.js";

export function buildHorseModel() {
  const group = new THREE.Group();

  const coatMat = new THREE.MeshLambertMaterial({ color: 0x7c4524 });
  const maneMat = new THREE.MeshLambertMaterial({ color: 0x261710 });
  const hoofMat = new THREE.MeshLambertMaterial({ color: 0x1c1816 });
  const saddleMat = new THREE.MeshLambertMaterial({ color: 0x452817 });
  const blanketMat = new THREE.MeshLambertMaterial({ color: 0x8f2929 });
  const goldMat = new THREE.MeshLambertMaterial({ color: 0xd4a64a });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x120e0b });

  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  // Barrel / torso
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.76, 1.92), coatMat);
  barrel.position.set(0, 1.24, 0);
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  bodyPivot.add(barrel);

  // Rounded chest & hindquarters
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), coatMat);
  chest.position.set(0, 1.25, 0.82);
  chest.scale.set(0.95, 0.9, 0.9);
  chest.castShadow = true;
  bodyPivot.add(chest);

  const rump = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), coatMat);
  rump.position.set(0, 1.26, -0.82);
  rump.scale.set(0.95, 0.92, 0.9);
  rump.castShadow = true;
  bodyPivot.add(rump);

  // Royal blanket & saddle
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.2, 0.95), blanketMat);
  blanket.position.set(0, 1.56, -0.05);
  bodyPivot.add(blanket);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.18, 0.68), saddleMat);
  saddle.position.set(0, 1.66, -0.02);
  saddle.castShadow = true;
  bodyPivot.add(saddle);

  const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.14), goldMat);
  pommel.position.set(0, 1.75, 0.25);
  bodyPivot.add(pommel);

  // Neck & Head group
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 1.48, 0.78);
  neckPivot.rotation.x = 0.55;

  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.85, 0.44), coatMat);
  neck.position.set(0, 0.38, 0);
  neck.castShadow = true;
  neckPivot.add(neck);

  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.82, 0.18), maneMat);
  mane.position.set(0, 0.42, -0.24);
  neckPivot.add(mane);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.64), coatMat);
  head.position.set(0, 0.84, 0.22);
  head.rotation.x = 0.42;
  head.castShadow = true;
  neckPivot.add(head);

  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.3), maneMat);
  muzzle.position.set(0, 0.72, 0.54);
  muzzle.rotation.x = 0.42;
  neckPivot.add(muzzle);

  const bridle = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.08, 0.12), goldMat);
  bridle.position.set(0, 0.82, 0.42);
  bridle.rotation.x = 0.42;
  neckPivot.add(bridle);

  [-0.1, 0.1].forEach(function (ex) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 5), coatMat);
    ear.position.set(ex, 1.08, 0.05);
    neckPivot.add(ear);

    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.06), eyeMat);
    eye.position.set(ex * 1.6, 0.88, 0.28);
    neckPivot.add(eye);
  });

  bodyPivot.add(neckPivot);

  // Flowing Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 1.44, -1.08);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.95, 7), maneMat);
  tail.position.set(0, -0.45, -0.08);
  tail.rotation.x = Math.PI - 0.22;
  tail.castShadow = true;
  tailPivot.add(tail);
  bodyPivot.add(tailPivot);

  // 4 Articulated Legs
  function makeHorseLeg(x, z) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.95, z);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.54, 0.24), coatMat);
    upper.position.y = -0.25;
    upper.castShadow = true;
    pivot.add(upper);
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.46, 0.18), coatMat);
    lower.position.y = -0.68;
    lower.castShadow = true;
    pivot.add(lower);
    const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.2), hoofMat);
    hoof.position.y = -0.9;
    pivot.add(hoof);
    bodyPivot.add(pivot);
    return pivot;
  }

  const frontLeftLeg = makeHorseLeg(-0.28, 0.68);
  const frontRightLeg = makeHorseLeg(0.28, 0.68);
  const backLeftLeg = makeHorseLeg(-0.28, -0.68);
  const backRightLeg = makeHorseLeg(0.28, -0.68);

  return {
    group: group,
    parts: {
      bodyPivot: bodyPivot,
      neckPivot: neckPivot,
      tailPivot: tailPivot,
      frontLeftLeg: frontLeftLeg,
      frontRightLeg: frontRightLeg,
      backLeftLeg: backLeftLeg,
      backRightLeg: backRightLeg,
      velocity: new THREE.Vector3(0, 0, 0)
    }
  };
}

export function createHorse() {
  const built = buildHorseModel();
  refs.horseGroup = built.group;
  refs.scene.add(refs.horseGroup);
  refs.horseParts = built.parts;

  refs.horseState = {
    isGrounded: true,
    coyoteTimer: 0,
    comingToWhistle: false,
    animTime: 0
  };

  resetHorse();
}

export function resetHorse() {
  if (!refs.horseGroup) return;
  const hx = 4.6;
  const hz = -3.4;
  refs.horseGroup.position.set(hx, getTerrainHeight(hx, hz), hz);
  refs.horseGroup.rotation.set(0, -Math.PI * 0.82, 0);
  refs.horseParts.velocity.set(0, 0, 0);
  refs.horseParts.bodyPivot.rotation.set(0, 0, 0);
  refs.horseState.isGrounded = true;
  refs.horseState.coyoteTimer = 0;
  refs.horseState.comingToWhistle = false;
  refs.horseState.animTime = 0;
}

export function spawnWhistleRing(pos) {
  const ringGeo = new THREE.RingGeometry(0.35, 0.52, 24);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffe484,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.set(pos.x, pos.y + 1.55, pos.z);
  ring.rotation.x = -Math.PI / 2;
  refs.scene.add(ring);
  refs.slashEffects.push({ mesh: ring, life: 0, maxLife: 0.45 });
}

export function whistleForHorse() {
  if (gameState.isDead || !refs.horseGroup) return;
  if (gameState.inDungeon) {
    showCombatToast("Mounts cannot enter dungeons!", 1.4);
    return;
  }
  if (!isMountUnlocked("horse")) {
    const entry = getCatalogEntry("vehicle", "horse");
    showCombatToast((entry && entry.storyUnlock && entry.storyUnlock.description) || "Warhorse is locked!", 2.0);
    return;
  }
  if (gameState.isMounted) {
    showCombatToast("Already riding your horse!", 1.0);
    return;
  }
  spawnWhistleRing(refs.playerGroup.position);
  refs.horseState.comingToWhistle = true;
  showCombatToast("Whistled for Horse!", 1.2);
}

export function tryMountOrDismount() {
  if (gameState.isDead || gameState.isRolling || gameState.attackType) return;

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
    // Dismount safely to the left side of the chariot basket
    gameState.isInChariot = false;
    const yaw = refs.chariotGroup.rotation.y;
    const leftX = Math.cos(yaw);
    const leftZ = -Math.sin(yaw);
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    refs.playerGroup.position.set(
      refs.chariotGroup.position.x - fx * 0.55 + leftX * 1.85,
      refs.chariotGroup.position.y,
      refs.chariotGroup.position.z - fz * 0.55 + leftZ * 1.85
    );
    refs.playerParts.velocity.set(0, 0, 0);
    const supportY = resolveEntityCollisions(
      refs.playerGroup.position, refs.playerGroup.position.y, refs.playerParts.velocity,
      CONFIG.playerRadius, CONFIG.playerHeight
    );
    refs.playerGroup.position.y = supportY;
    refs.playerParts.leftLeg.rotation.set(0, 0, 0);
    refs.playerParts.rightLeg.rotation.set(0, 0, 0);
    showCombatToast("Dismounted Chariot", 0.9);
    return;
  }

  if (gameState.isOnElephant && refs.elephantGroup) {
    gameState.isOnElephant = false;
    if (refs.elephantState) refs.elephantState.speed = 0;
    const leftX = Math.cos(refs.elephantGroup.rotation.y);
    const leftZ = -Math.sin(refs.elephantGroup.rotation.y);
    refs.playerGroup.position.set(
      refs.elephantGroup.position.x + leftX * 2.15,
      refs.elephantGroup.position.y,
      refs.elephantGroup.position.z + leftZ * 2.15
    );
    refs.playerParts.velocity.set(0, 0, 0);
    const supportY = resolveEntityCollisions(
      refs.playerGroup.position, refs.playerGroup.position.y, refs.playerParts.velocity,
      CONFIG.playerRadius, CONFIG.playerHeight
    );
    refs.playerGroup.position.y = supportY;
    refs.playerParts.leftLeg.rotation.set(0, 0, 0);
    refs.playerParts.rightLeg.rotation.set(0, 0, 0);
    showCombatToast("Dismounted War Elephant", 0.9);
    return;
  }

  if (gameState.isOnCamel && refs.camelGroup) {
    gameState.isOnCamel = false;
    gameState.camelDesertBoostActive = false;
    if (refs.camelState) refs.camelState.speed = 0;
    const leftX = Math.cos(refs.camelGroup.rotation.y);
    const leftZ = -Math.sin(refs.camelGroup.rotation.y);
    refs.playerGroup.position.set(
      refs.camelGroup.position.x + leftX * 1.45,
      refs.camelGroup.position.y,
      refs.camelGroup.position.z + leftZ * 1.45
    );
    refs.playerParts.velocity.set(0, 0, 0);
    const supportY = resolveEntityCollisions(
      refs.playerGroup.position, refs.playerGroup.position.y, refs.playerParts.velocity,
      CONFIG.playerRadius, CONFIG.playerHeight
    );
    refs.playerGroup.position.y = supportY;
    refs.playerParts.leftLeg.rotation.set(0, 0, 0);
    refs.playerParts.rightLeg.rotation.set(0, 0, 0);
    showCombatToast("Dismounted Desert Camel", 0.9);
    return;
  }

  if (gameState.isMounted && refs.horseGroup) {
    // Dismount safely to the left side of the horse
    gameState.isMounted = false;
    gameState.isGalloping = false;
    const leftX = Math.cos(refs.horseGroup.rotation.y);
    const leftZ = -Math.sin(refs.horseGroup.rotation.y);
    refs.playerGroup.position.set(
      refs.horseGroup.position.x + leftX * 1.35,
      refs.horseGroup.position.y,
      refs.horseGroup.position.z + leftZ * 1.35
    );
    refs.playerParts.velocity.set(0, 0, 0);
    const supportY = resolveEntityCollisions(
      refs.playerGroup.position, refs.playerGroup.position.y, refs.playerParts.velocity,
      CONFIG.playerRadius, CONFIG.playerHeight
    );
    refs.playerGroup.position.y = supportY;
    refs.playerParts.leftLeg.rotation.set(0, 0, 0);
    refs.playerParts.rightLeg.rotation.set(0, 0, 0);
    showCombatToast("Dismounted", 0.9);
    return;
  }

  if (gameState.inDungeon) {
    showCombatToast("Mounts cannot be used inside dungeons!", 1.4);
    return;
  }

  const horseDist = refs.horseGroup ? Math.hypot(
    refs.playerGroup.position.x - refs.horseGroup.position.x,
    refs.playerGroup.position.z - refs.horseGroup.position.z
  ) : Infinity;

  let chariotDist = Infinity;
  if (refs.chariotGroup) {
    const cPos = getChariotDriverPosition();
    chariotDist = Math.hypot(refs.playerGroup.position.x - cPos.x, refs.playerGroup.position.z - cPos.z);
  }

  const birdDist = refs.birdGroup ? Math.hypot(
    refs.playerGroup.position.x - refs.birdGroup.position.x,
    refs.playerGroup.position.z - refs.birdGroup.position.z
  ) : Infinity;

  const camelDist = refs.camelGroup ? Math.hypot(
    refs.playerGroup.position.x - refs.camelGroup.position.x,
    refs.playerGroup.position.z - refs.camelGroup.position.z
  ) : Infinity;

  const elephantDist = refs.elephantGroup ? Math.hypot(
    refs.playerGroup.position.x - refs.elephantGroup.position.x,
    refs.playerGroup.position.z - refs.elephantGroup.position.z
  ) : Infinity;

  const canMountHorse = horseDist <= 3.8 && Math.abs(refs.playerGroup.position.y - refs.horseGroup.position.y) <= 2.6;
  const canBoardChariot = chariotDist <= 4.0 && Math.abs(refs.playerGroup.position.y - refs.chariotGroup.position.y) <= 2.8;
  const canMountBird = birdDist <= 4.0 && Math.abs(refs.playerGroup.position.y - refs.birdGroup.position.y) <= 2.8;
  const canMountCamel = camelDist <= 4.0 && Math.abs(refs.playerGroup.position.y - refs.camelGroup.position.y) <= 2.8;
  const canMountElephant = elephantDist <= 4.6 && Math.abs(refs.playerGroup.position.y - refs.elephantGroup.position.y) <= 3.2;

  const mountCandidates = [];
  if (canMountBird) mountCandidates.push({ key: "bird", dist: birdDist });
  if (canBoardChariot) mountCandidates.push({ key: "chariot", dist: chariotDist });
  if (canMountElephant) mountCandidates.push({ key: "elephant", dist: elephantDist });
  if (canMountCamel) mountCandidates.push({ key: "camel", dist: camelDist });
  if (canMountHorse) mountCandidates.push({ key: "horse", dist: horseDist });
  mountCandidates.sort(function (a, b) { return a.dist - b.dist; });

  if (mountCandidates.length > 0) {
    const picked = mountCandidates[0].key;
    if (!isMountUnlocked(picked)) {
      const entry = getCatalogEntry("vehicle", picked);
      showCombatToast((entry && entry.storyUnlock && entry.storyUnlock.description) || (picked + " is locked!"), 2.0);
      return;
    }
    gameState.isRolling = false;
    gameState.isBlocking = false;
    if (picked === "bird") {
      gameState.isOnBird = true;
      refs.playerGroup.position.copy(getBirdSeatPosition());
      refs.playerGroup.rotation.y = refs.birdGroup.rotation.y;
      showCombatToast("Mounted Wooden Bird! Press [Space] to Take Off", 1.8);
      return;
    }
    if (picked === "chariot") {
      gameState.isInChariot = true;
      refs.playerGroup.position.copy(getChariotDriverPosition());
      refs.playerGroup.rotation.y = refs.chariotGroup.rotation.y;
      showCombatToast("Boarded War Chariot!", 1.1);
      return;
    }
    if (picked === "elephant") {
      gameState.isOnElephant = true;
      refs.playerGroup.position.copy(getElephantSeatPosition());
      refs.playerGroup.rotation.y = refs.elephantGroup.rotation.y;
      showCombatToast("Mounted War Elephant! ([Shift] Trample Charge • [Space] Earth Stomp)", 1.9);
      return;
    }
    if (picked === "camel") {
      gameState.isOnCamel = true;
      refs.playerGroup.position.copy(getCamelSeatPosition());
      refs.playerGroup.rotation.y = refs.camelGroup.rotation.y;
      showCombatToast("Mounted Desert Camel! (+35% Sand Speed, Low Stamina)", 1.6);
      return;
    }
    if (picked === "horse") {
      gameState.isMounted = true;
      refs.horseState.comingToWhistle = false;
      refs.playerGroup.position.set(
        refs.horseGroup.position.x,
        refs.horseGroup.position.y + 1.04,
        refs.horseGroup.position.z
      );
      refs.playerGroup.rotation.y = refs.horseGroup.rotation.y;
      showCombatToast("Mounted Steed!", 1.0);
      return;
    }
  }

  showCombatToast("Too far — walk closer or [V] Whistle for Horse!", 1.2);
}

export function updateHorseMovementMounted(dt, moveDir, wantsGallop) {
  const hPos = refs.horseGroup.position;
  const prevY = hPos.y;
  let speed = 0;
  let galloping = false;

  if (moveDir) {
    if (wantsGallop && !gameState.isAiming && !gameState.isBlocking && gameState.stamina > 0.5) {
      galloping = true;
      speed = CONFIG.horseGallopSpeed;
      gameState.stamina = Math.max(0, gameState.stamina - CONFIG.horseGallopStaminaDrain * dt);
      gameState.staminaRegenTimer = CONFIG.staminaRegenDelay;
      if (gameState.stamina <= 0.5) {
        gameState.lowStaminaFlashTimer = 0.25;
      }
      if (refs.horseState.isGrounded && Math.random() < 0.45) {
        spawnDustPuff(hPos);
      }
    } else {
      speed = gameState.isAiming ? CONFIG.horseWalkSpeed * 0.72 : CONFIG.horseWalkSpeed;
    }

    hPos.x += moveDir.x * speed * dt;
    hPos.z += moveDir.z * speed * dt;
    turnToward(refs.horseGroup, hPos.x + moveDir.x * 5, hPos.z + moveDir.z * 5, 9, dt);
  }

  gameState.isGalloping = galloping;

  const wasGrounded = refs.horseState.isGrounded;
  refs.horseParts.velocity.y -= CONFIG.gravity * dt;
  hPos.y += refs.horseParts.velocity.y * dt;

  const supportY = resolveEntityCollisions(
    hPos, prevY, refs.horseParts.velocity, CONFIG.horseRadius, CONFIG.horseHeight
  );
  const slopeSnap = wasGrounded && refs.horseParts.velocity.y <= 0 && (hPos.y - supportY) <= 0.4;

  if (hPos.y <= supportY || slopeSnap) {
    hPos.y = supportY;
    refs.horseParts.velocity.y = 0;
    refs.horseState.isGrounded = true;
    refs.horseState.coyoteTimer = 0.12;
  } else {
    refs.horseState.isGrounded = false;
    refs.horseState.coyoteTimer = Math.max(0, refs.horseState.coyoteTimer - dt);
  }

  animateHorse(dt, speed, galloping);
  return speed;
}

export function updateHorse(dt) {
  if (!refs.horseGroup || gameState.isMounted) return;

  const hPos = refs.horseGroup.position;
  if (!refs.horseState.comingToWhistle && refs.playerGroup) {
    const dist = Math.hypot(refs.playerGroup.position.x - hPos.x, refs.playerGroup.position.z - hPos.z);
    if (dist > CONFIG.propDrawRadius) {
      if (refs.horseGroup.visible) refs.horseGroup.visible = false;
      return;
    }
  }
  if (!refs.horseGroup.visible) refs.horseGroup.visible = true;

  const prevY = hPos.y;
  let speed = 0;
  let galloping = false;

  if (refs.horseState.comingToWhistle && !gameState.isDead) {
    const pPos = refs.playerGroup.position;
    const dx = pPos.x - hPos.x;
    const dz = pPos.z - hPos.z;
    const dist = Math.hypot(dx, dz);

    if (dist <= 2.6) {
      refs.horseState.comingToWhistle = false;
      turnToward(refs.horseGroup, pPos.x, pPos.z, 8, dt);
    } else {
      galloping = dist > 7.5;
      speed = galloping ? CONFIG.horseWhistleSpeed : CONFIG.horseWalkSpeed;
      turnToward(refs.horseGroup, pPos.x, pPos.z, 8, dt);
      hPos.x += (dx / dist) * speed * dt;
      hPos.z += (dz / dist) * speed * dt;
      if (galloping && refs.horseState.isGrounded && Math.random() < 0.35) {
        spawnDustPuff(hPos);
      }
    }
  }

  const wasGrounded = refs.horseState.isGrounded;
  refs.horseParts.velocity.y -= CONFIG.gravity * dt;
  hPos.y += refs.horseParts.velocity.y * dt;

  const supportY = resolveEntityCollisions(
    hPos, prevY, refs.horseParts.velocity, CONFIG.horseRadius, CONFIG.horseHeight
  );
  const slopeSnap = wasGrounded && refs.horseParts.velocity.y <= 0 && (hPos.y - supportY) <= 0.4;

  if (hPos.y <= supportY || slopeSnap) {
    hPos.y = supportY;
    refs.horseParts.velocity.y = 0;
    refs.horseState.isGrounded = true;
    refs.horseState.coyoteTimer = 0.12;
  } else {
    refs.horseState.isGrounded = false;
  }

  animateHorse(dt, speed, galloping);
}

export function animateHorseParts(hp, hState, dt, speed, galloping) {
  if (!hState.isGrounded) {
    hp.frontLeftLeg.rotation.x = -0.75;
    hp.frontRightLeg.rotation.x = -0.65;
    hp.backLeftLeg.rotation.x = 0.65;
    hp.backRightLeg.rotation.x = 0.55;
    hp.bodyPivot.rotation.x = -0.14;
    hp.neckPivot.rotation.x = 0.42;
    hp.tailPivot.rotation.x = 0.45;
    return;
  }

  if (speed > 0.2) {
    const rate = galloping ? 15.0 : 8.5;
    const amp = galloping ? 0.78 : 0.46;
    hState.animTime += dt * rate;

    if (galloping) {
      const fPhase = Math.sin(hState.animTime) * amp;
      const bPhase = Math.sin(hState.animTime - 1.35) * amp;
      hp.frontLeftLeg.rotation.x = fPhase;
      hp.frontRightLeg.rotation.x = Math.sin(hState.animTime + 0.35) * amp;
      hp.backLeftLeg.rotation.x = bPhase;
      hp.backRightLeg.rotation.x = Math.sin(hState.animTime - 1.0) * amp;
      hp.bodyPivot.rotation.x = Math.cos(hState.animTime) * 0.06;
      hp.neckPivot.rotation.x = 0.68 + Math.sin(hState.animTime) * 0.09;
      hp.tailPivot.rotation.x = 0.55 + Math.sin(hState.animTime * 1.5) * 0.12;
    } else {
      const swing = Math.sin(hState.animTime) * amp;
      hp.frontLeftLeg.rotation.x = swing;
      hp.backRightLeg.rotation.x = swing;
      hp.frontRightLeg.rotation.x = -swing;
      hp.backLeftLeg.rotation.x = -swing;
      hp.bodyPivot.rotation.x = 0;
      hp.neckPivot.rotation.x = 0.55 + Math.sin(hState.animTime * 2) * 0.04;
      hp.tailPivot.rotation.x = 0.2 + Math.sin(hState.animTime) * 0.06;
    }
  } else {
    hState.animTime += dt * 1.8;
    const settle = Math.min(1, dt * 10);
    hp.frontLeftLeg.rotation.x *= 1 - settle;
    hp.frontRightLeg.rotation.x *= 1 - settle;
    hp.backLeftLeg.rotation.x *= 1 - settle;
    hp.backRightLeg.rotation.x *= 1 - settle;
    hp.bodyPivot.rotation.x *= 1 - settle;
    hp.neckPivot.rotation.x = 0.55 + Math.sin(hState.animTime) * 0.03;
    hp.tailPivot.rotation.z = Math.sin(hState.animTime * 1.4) * 0.08;
    hp.tailPivot.rotation.x = 0.12;
  }
}

export function animateHorse(dt, speed, galloping) {
  animateHorseParts(refs.horseParts, refs.horseState, dt, speed, galloping);
}

// ============================================================================
// 10C. TWO-HORSE CHARIOT SYSTEM (WIDE TURNING, COLLISION, DRIVE & ARCHERY)
// ============================================================================
export function buildChariotHorse(coatHex) {
  const horse = new THREE.Group();
  const coatMat = new THREE.MeshLambertMaterial({ color: coatHex });
  const maneMat = new THREE.MeshLambertMaterial({ color: 0x1e140e });
  const goldMat = new THREE.MeshLambertMaterial({ color: 0xd6aa4d });
  const hoofMat = new THREE.MeshLambertMaterial({ color: 0x191513 });

  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.68, 1.75), coatMat);
  barrel.position.set(0, 1.18, 0);
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  horse.add(barrel);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.4, 9, 7), coatMat);
  chest.position.set(0, 1.18, 0.74);
  chest.scale.set(0.92, 0.88, 0.9);
  chest.castShadow = true;
  horse.add(chest);

  const harness = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.24), goldMat);
  harness.position.set(0, 1.2, 0.65);
  horse.add(harness);

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 1.4, 0.72);
  neckPivot.rotation.x = 0.54;
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.78, 0.38), coatMat);
  neck.position.set(0, 0.34, 0);
  neck.castShadow = true;
  neckPivot.add(neck);
  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.74, 0.15), maneMat);
  mane.position.set(0, 0.36, -0.22);
  neckPivot.add(mane);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.58), coatMat);
  head.position.set(0, 0.76, 0.2);
  head.rotation.x = 0.42;
  head.castShadow = true;
  neckPivot.add(head);
  const bridle = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.07, 0.1), goldMat);
  bridle.position.set(0, 0.74, 0.38);
  bridle.rotation.x = 0.42;
  neckPivot.add(bridle);
  horse.add(neckPivot);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.85, 6), maneMat);
  tail.position.set(0, 1.0, -0.96);
  tail.rotation.x = Math.PI - 0.25;
  tail.castShadow = true;
  horse.add(tail);

  function makeLeg(lx, lz) {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, 0.9, lz);
    const legMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.8, 0.2), coatMat);
    legMesh.position.y = -0.38;
    legMesh.castShadow = true;
    legPivot.add(legMesh);
    const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.21), hoofMat);
    hoof.position.y = -0.82;
    legPivot.add(hoof);
    horse.add(legPivot);
    return legPivot;
  }

  const fl = makeLeg(-0.22, 0.62);
  const fr = makeLeg(0.22, 0.62);
  const bl = makeLeg(-0.22, -0.62);
  const br = makeLeg(0.22, -0.62);

  return { group: horse, fl: fl, fr: fr, bl: bl, br: br, neckPivot: neckPivot };
}

export function buildChariotWheel() {
  const wheel = new THREE.Group();
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x5c381f });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x45484f, metalness: 0.6, roughness: 0.4 });
  const bronzeMat = new THREE.MeshLambertMaterial({ color: 0xc99c42 });

  const tire = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.06, 8, 18), rimMat);
  tire.rotation.y = Math.PI / 2;
  tire.castShadow = true;
  wheel.add(tire);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.2, 10), bronzeMat);
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);

  for (let s = 0; s < 6; s++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.1, 0.06), woodMat);
    spoke.rotation.x = (s / 6) * Math.PI;
    spoke.castShadow = true;
    wheel.add(spoke);
  }

  return wheel;
}

export function buildChariotModel() {
  const group = new THREE.Group();
  const tiltPivot = new THREE.Group();
  group.add(tiltPivot);

  const woodMat = new THREE.MeshLambertMaterial({ color: 0x6b4124 });
  const darkWoodMat = new THREE.MeshLambertMaterial({ color: 0x472a16 });
  const bronzeMat = new THREE.MeshLambertMaterial({ color: 0xc99c42 });
  const redClothMat = new THREE.MeshLambertMaterial({ color: 0x8f2929 });
  const reinMat = new THREE.MeshBasicMaterial({ color: 0x2b190d });
  const emblemMat = new THREE.MeshStandardMaterial({
    color: 0x63ecff,
    emissive: 0x1ba8bd,
    emissiveIntensity: 0.75
  });

  // Cart platform & sides (rear basket at z = -0.55)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.14, 1.32), darkWoodMat);
  floor.position.set(0, 0.62, -0.55);
  floor.castShadow = true;
  floor.receiveShadow = true;
  tiltPivot.add(floor);

  const frontShield = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.95, 0.14), woodMat);
  frontShield.position.set(0, 1.12, 0.08);
  frontShield.castShadow = true;
  tiltPivot.add(frontShield);

  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.14, 0.18), bronzeMat);
  frontTrim.position.set(0, 1.56, 0.08);
  tiltPivot.add(frontTrim);

  const banner = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.55, 0.16), redClothMat);
  banner.position.set(0, 1.1, 0.1);
  tiltPivot.add(banner);

  const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), emblemMat);
  emblem.position.set(0, 1.12, 0.2);
  tiltPivot.add(emblem);

  // Side rails (left and right of driver)
  [-0.78, 0.78].forEach(function (sx) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 1.24), woodMat);
    sideWall.position.set(sx, 1.08, -0.52);
    sideWall.castShadow = true;
    tiltPivot.add(sideWall);
  });

  // Axle & Two Spoked Wheels
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.25, 8), darkWoodMat);
  axle.rotation.z = Math.PI / 2;
  axle.position.set(0, 0.62, -0.55);
  tiltPivot.add(axle);

  const leftWheel = buildChariotWheel();
  leftWheel.position.set(-1.04, 0.62, -0.55);
  tiltPivot.add(leftWheel);

  const rightWheel = buildChariotWheel();
  rightWheel.position.set(1.04, 0.62, -0.55);
  tiltPivot.add(rightWheel);

  // Central Draft Pole & Front Yoke
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.5, 8), darkWoodMat);
  pole.rotation.x = Math.PI / 2;
  pole.position.set(0, 0.84, 1.32);
  pole.castShadow = true;
  tiltPivot.add(pole);

  const yoke = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.1, 0.14), bronzeMat);
  yoke.position.set(0, 1.32, 2.32);
  tiltPivot.add(yoke);

  // Two Harnessed Horses side-by-side
  const leftHorse = buildChariotHorse(0x9e6334);
  leftHorse.group.position.set(-0.62, 0, 1.65);
  tiltPivot.add(leftHorse.group);

  const rightHorse = buildChariotHorse(0x4d2a18);
  rightHorse.group.position.set(0.62, 0, 1.65);
  tiltPivot.add(rightHorse.group);

  // Reins stretching from horses back to chariot front rail
  [-0.62, 0.62].forEach(function (rx) {
    const rein = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 2.25, 5), reinMat);
    rein.rotation.x = Math.PI / 2 - 0.14;
    rein.position.set(rx * 0.72, 1.62, 1.15);
    tiltPivot.add(rein);
  });

  return {
    group: group,
    parts: {
      tiltPivot: tiltPivot,
      leftWheel: leftWheel,
      rightWheel: rightWheel,
      leftHorse: leftHorse,
      rightHorse: rightHorse
    }
  };
}

export function createChariot() {
  const built = buildChariotModel();
  refs.chariotGroup = built.group;
  refs.scene.add(refs.chariotGroup);
  refs.chariotParts = built.parts;

  refs.chariotState = {
    speed: 0,
    animTime: 0
  };

  resetChariot();
}

export function resetChariot() {
  if (!refs.chariotGroup) return;
  const cx = -6.2;
  const cz = -2.2;
  refs.chariotGroup.position.set(cx, getTerrainHeight(cx, cz), cz);
  refs.chariotGroup.rotation.set(0, Math.PI, 0);
  refs.chariotParts.tiltPivot.rotation.set(0, 0, 0);
  refs.chariotState.speed = 0;
  refs.chariotState.animTime = 0;
}

export function getChariotDriverPosition() {
  const yaw = refs.chariotGroup.rotation.y;
  return new THREE.Vector3(
    refs.chariotGroup.position.x - Math.sin(yaw) * 0.55,
    refs.chariotGroup.position.y + 0.7,
    refs.chariotGroup.position.z - Math.cos(yaw) * 0.55
  );
}

export function pushCircleOutOfObstacles(cx, cz, cy, r, h) {
  let outX = cx;
  let outZ = cz;
  const nearCols = getNearbyColliders(outX, outZ);

  for (let i = 0; i < nearCols.length; i++) {
    const col = nearCols[i];
    if (cy >= col.topY - 0.2 || cy + h <= col.bottomY + 0.05) continue;

    if (col.type === "cylinder") {
      const dx = outX - col.x;
      const dz = outZ - col.z;
      const dist = Math.hypot(dx, dz);
      const minDist = col.radius + r;
      if (dist < minDist) {
        if (dist > 0.0001) {
          const push = (minDist - dist) / dist;
          outX += dx * push;
          outZ += dz * push;
        } else {
          outX += minDist;
        }
      }
    } else if (col.type === "box") {
      const closestX = Math.max(col.minX, Math.min(outX, col.maxX));
      const closestZ = Math.max(col.minZ, Math.min(outZ, col.maxZ));
      const dx = outX - closestX;
      const dz = outZ - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < r * r) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const overlap = r - dist;
          outX += (dx / dist) * overlap;
          outZ += (dz / dist) * overlap;
        } else {
          outX += r;
        }
      }
    }
  }

  // Also keep chariot outside single horse so they don't overlap
  if (refs.horseGroup) {
    const dx = outX - refs.horseGroup.position.x;
    const dz = outZ - refs.horseGroup.position.z;
    const dist = Math.hypot(dx, dz);
    const minDist = r + CONFIG.horseRadius;
    if (dist < minDist && dist > 0.0001) {
      const push = (minDist - dist) / dist;
      outX += dx * push;
      outZ += dz * push;
    }
  }

  // World perimeter clamp
  const distCenter = Math.hypot(outX, outZ);
  if (distCenter > CONFIG.playableRadius - 1.2) {
    const scale = (CONFIG.playableRadius - 1.2) / distCenter;
    outX *= scale;
    outZ *= scale;
  }

  return { dx: outX - cx, dz: outZ - cz };
}

export function resolveChariotCollisions() {
  const cPos = refs.chariotGroup.position;
  const yaw = refs.chariotGroup.rotation.y;
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);

  // Two-circle hull: front horses + rear cart
  const frontX = cPos.x + fx * 1.45;
  const frontZ = cPos.z + fz * 1.45;
  const pFront = pushCircleOutOfObstacles(frontX, frontZ, cPos.y, 1.05, 2.0);

  const rearX = cPos.x - fx * 0.45 + pFront.dx;
  const rearZ = cPos.z - fz * 0.45 + pFront.dz;
  const pRear = pushCircleOutOfObstacles(rearX, rearZ, cPos.y, 1.15, 2.0);

  const totalDx = pFront.dx + pRear.dx;
  const totalDz = pFront.dz + pRear.dz;
  cPos.x += totalDx;
  cPos.z += totalDz;

  const pushMag = Math.hypot(totalDx, totalDz);
  if (pushMag > 0.05 && Math.abs(refs.chariotState.speed) > 6.5) {
    refs.chariotState.speed *= 0.42;
    triggerCameraShake(0.18, 0.15);
    spawnDustPuff(new THREE.Vector3(cPos.x + fx * 1.4, cPos.y, cPos.z + fz * 1.4));
  }
}

export function updateChariotDriving(dt, wantsCharge) {
  let throttle = 0;
  let steer = 0;
  if (keys["KeyW"] || keys["ArrowUp"]) throttle += 1;
  if (keys["KeyS"] || keys["ArrowDown"]) throttle -= 1;
  if (keys["KeyA"] || keys["ArrowLeft"]) steer += 1;
  if (keys["KeyD"] || keys["ArrowRight"]) steer -= 1;
  throttle = Math.max(-1, Math.min(1, throttle + (inputState.padMoveY || 0)));
  steer = Math.max(-1, Math.min(1, steer - (inputState.padMoveX || 0)));

  let canCharge = false;
  if (throttle > 0 && wantsCharge && !gameState.isAiming && gameState.stamina > 0.5) {
    canCharge = true;
    gameState.stamina = Math.max(0, gameState.stamina - CONFIG.chariotChargeStaminaDrain * dt);
    gameState.staminaRegenTimer = CONFIG.staminaRegenDelay;
    if (gameState.stamina <= 0.5) gameState.lowStaminaFlashTimer = 0.25;
  }

  const targetMax = canCharge ? CONFIG.chariotChargeSpeed : CONFIG.chariotCruiseSpeed;

  if (throttle > 0) {
    if (refs.chariotState.speed < 0) {
      refs.chariotState.speed = Math.min(0, refs.chariotState.speed + CONFIG.chariotBrake * dt);
    } else {
      refs.chariotState.speed = Math.min(targetMax, refs.chariotState.speed + CONFIG.chariotAccel * dt);
    }
  } else if (throttle < 0) {
    if (refs.chariotState.speed > 0) {
      refs.chariotState.speed = Math.max(0, refs.chariotState.speed - CONFIG.chariotBrake * dt);
    } else {
      refs.chariotState.speed = Math.max(-CONFIG.chariotReverseSpeed, refs.chariotState.speed - CONFIG.chariotAccel * 0.7 * dt);
    }
  } else {
    // Coasting drag
    if (refs.chariotState.speed > 0) {
      refs.chariotState.speed = Math.max(0, refs.chariotState.speed - CONFIG.chariotDrag * dt);
    } else if (refs.chariotState.speed < 0) {
      refs.chariotState.speed = Math.min(0, refs.chariotState.speed + CONFIG.chariotDrag * dt);
    }
  }

  // Wide turning arc (requires speed/momentum, turns gently in broad sweeps)
  if (steer !== 0) {
    const speedNorm = Math.max(0.24, Math.min(1.0, Math.abs(refs.chariotState.speed) / 5.5));
    const dirSign = refs.chariotState.speed < -0.4 ? -1 : 1;
    refs.chariotGroup.rotation.y += steer * CONFIG.chariotTurnRate * speedNorm * dirSign * dt;
  }

  const cPos = refs.chariotGroup.position;
  const yaw = refs.chariotGroup.rotation.y;
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);

  cPos.x += fx * refs.chariotState.speed * dt;
  cPos.z += fz * refs.chariotState.speed * dt;

  resolveChariotCollisions();

  // Grounding & natural hill pitch
  const frontY = getTerrainHeight(cPos.x + fx * 1.55, cPos.z + fz * 1.55);
  const rearY = getTerrainHeight(cPos.x - fx * 0.55, cPos.z - fz * 0.55);
  cPos.y = (frontY + rearY) * 0.5;
  const targetTilt = Math.atan2(rearY - frontY, 2.1);
  refs.chariotParts.tiltPivot.rotation.x += (targetTilt - refs.chariotParts.tiltPivot.rotation.x) * Math.min(1, dt * 10);

  if (Math.abs(refs.chariotState.speed) > 10.5 && Math.random() < 0.45) {
    spawnDustPuff(new THREE.Vector3(cPos.x - fx * 0.6, cPos.y, cPos.z - fz * 0.6));
  }

  animateChariot(dt, refs.chariotState.speed);
  return refs.chariotState.speed;
}

export function updateChariotIdle(dt) {
  if (!refs.chariotGroup || gameState.isInChariot) return;

  if (refs.playerGroup) {
    const dist = Math.hypot(
      refs.playerGroup.position.x - refs.chariotGroup.position.x,
      refs.playerGroup.position.z - refs.chariotGroup.position.z
    );
    if (dist > CONFIG.propDrawRadius && Math.abs(refs.chariotState.speed) <= 0.05) {
      if (refs.chariotGroup.visible) refs.chariotGroup.visible = false;
      return;
    }
  }
  if (!refs.chariotGroup.visible) refs.chariotGroup.visible = true;

  // Coast to a gentle stop if dismounted while rolling
  if (Math.abs(refs.chariotState.speed) > 0.05) {
    refs.chariotState.speed *= Math.max(0, 1 - 3.5 * dt);
    const yaw = refs.chariotGroup.rotation.y;
    refs.chariotGroup.position.x += Math.sin(yaw) * refs.chariotState.speed * dt;
    refs.chariotGroup.position.z += Math.cos(yaw) * refs.chariotState.speed * dt;
    resolveChariotCollisions();
    const cPos = refs.chariotGroup.position;
    const frontY = getTerrainHeight(cPos.x + Math.sin(yaw) * 1.55, cPos.z + Math.cos(yaw) * 1.55);
    const rearY = getTerrainHeight(cPos.x - Math.sin(yaw) * 0.55, cPos.z - Math.cos(yaw) * 0.55);
    cPos.y = (frontY + rearY) * 0.5;
    refs.chariotParts.tiltPivot.rotation.x = Math.atan2(rearY - frontY, 2.1);
  } else {
    refs.chariotState.speed = 0;
  }

  animateChariot(dt, refs.chariotState.speed);
}

export function animateChariotParts(cp, cState, dt, speed) {
  const absSpeed = Math.abs(speed);

  cp.leftWheel.rotation.x += (speed * dt) / 0.58;
  cp.rightWheel.rotation.x += (speed * dt) / 0.58;

  const horses = [cp.leftHorse, cp.rightHorse];
  if (absSpeed > 0.25) {
    const rate = absSpeed > 13 ? 14.5 : 8.5;
    const amp = absSpeed > 13 ? 0.72 : 0.45;
    cState.animTime += dt * rate;

    horses.forEach(function (h, idx) {
      const offset = idx * 0.4;
      const swing = Math.sin(cState.animTime + offset) * amp;
      h.fl.rotation.x = swing;
      h.br.rotation.x = swing;
      h.fr.rotation.x = -swing;
      h.bl.rotation.x = -swing;
      h.neckPivot.rotation.x = 0.56 + Math.sin(cState.animTime * 1.5 + offset) * 0.06;
    });
  } else {
    cState.animTime += dt * 1.6;
    const settle = Math.min(1, dt * 10);
    horses.forEach(function (h, idx) {
      h.fl.rotation.x *= 1 - settle;
      h.fr.rotation.x *= 1 - settle;
      h.bl.rotation.x *= 1 - settle;
      h.br.rotation.x *= 1 - settle;
      h.neckPivot.rotation.x = 0.54 + Math.sin(cState.animTime + idx) * 0.03;
    });
  }
}

export function animateChariot(dt, speed) {
  animateChariotParts(refs.chariotParts, refs.chariotState, dt, speed);
}

// ============================================================================
// 10D. FLYING WOODEN BIRD & WORLD FUEL CRYSTALS (PHASE 7)
// ============================================================================
export function createFuelCrystals() {
  const spots = [
    // Central Ruins
    [7, 6, 1.4],
    [-9.5, 7, 2.8],
    [-10, 4, 3.0],
    [0, -14, 6.4],
    [0, -34, 8.8],
    [-28, 18, 7.8],
    [30, 20, 8.0],
    [-24, -22, 2.0],
    [24, -10, 2.2],
    [0, 30, 2.5],
    // Sunlit Village (SW)
    [-95, 85, 4.4],
    [-112, 75, 7.4],
    [-77, 98, 7.4],
    // Whispering Forest (NW)
    [-105, -85, 7.2],
    [-82, -62, 5.5],
    [-126, -92, 6.0],
    // Scorched Desert (SE)
    [115, 95, 16.5],
    [82, 68, 2.8],
    [134, 72, 8.4],
    // Fortified City (N)
    [0, -104, 10.6],
    [-36, -104, 14.5],
    [36, -166, 14.5],
    [0, -148, 22.0],
    // Frostpeak Mountains (NE)
    [120, -105, 6.8],
    [120, -114, 8.2],
    [102, -88, 12.0],
    [138, -90, 14.2],
    // Outer Frontier: Caves, Towns & Temples
    [-195, -175, 2.2],
    [205, -180, 2.4],
    [255, 195, 5.2],
    [-255, -210, 4.8],
    [265, -255, 4.5],
    [225, 20, 4.0],
    [-255, 165, 4.2]
  ];

  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x6ef7ff,
    emissive: 0x1fc4e8,
    emissiveIntensity: 1.15,
    roughness: 0.2
  });
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xffe484,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72
  });

  spots.forEach(function (s, idx) {
    const x = s[0];
    const z = s[1];
    const baseY = getTerrainHeight(x, z) + s[2];

    const group = new THREE.Group();
    group.position.set(x, baseY, z);

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), crystalMat);
    gem.scale.set(0.75, 1.35, 0.75);
    group.add(gem);

    const halo = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.72, 18), haloMat);
    halo.rotation.x = Math.PI / 2;
    group.add(halo);

    refs.scene.add(group);
    refs.fuelCrystals.push({
      group: group,
      gem: gem,
      baseY: baseY,
      phase: idx * 0.9,
      active: true,
      respawnTimer: 0
    });
  });
}

export function resetFuelCrystals() {
  for (let i = 0; i < refs.fuelCrystals.length; i++) {
    const fc = refs.fuelCrystals[i];
    fc.active = true;
    fc.respawnTimer = 0;
    fc.group.visible = true;
  }
}

export function updateFuelCrystals(dt) {
  const pPos = refs.playerGroup.position;
  const drawSq = CONFIG.crystalDrawRadius * CONFIG.crystalDrawRadius;

  for (let i = 0; i < refs.fuelCrystals.length; i++) {
    const fc = refs.fuelCrystals[i];
    if (!fc.active) {
      fc.respawnTimer -= dt;
      if (fc.respawnTimer <= 0) {
        fc.active = true;
      } else {
        continue;
      }
    }

    const dx = pPos.x - fc.group.position.x;
    const dz = pPos.z - fc.group.position.z;
    const distSq = dx * dx + dz * dz;
    if (distSq > drawSq) {
      if (fc.group.visible) fc.group.visible = false;
      continue;
    }
    if (!fc.group.visible) fc.group.visible = true;

    fc.phase += dt * 2.4;
    fc.group.position.y = fc.baseY + Math.sin(fc.phase) * 0.28;
    fc.gem.rotation.y += dt * 1.8;

    // Collect crystal from foot, horse, chariot, or flying wooden bird
    if (!gameState.isDead && distSq <= 7.29) {
      const dy = Math.abs((pPos.y + 0.9) - fc.group.position.y);
      if (dy <= 2.7) {
        fc.active = false;
        fc.respawnTimer = CONFIG.birdCrystalRespawn;
        fc.group.visible = false;
        gameState.birdFuel = Math.min(CONFIG.birdMaxFuel, gameState.birdFuel + CONFIG.birdCrystalRefuel);
        gameState.birdFuelShowTimer = 3.0;
        SoundFX.pickup(true);
        spawnImpactSparks(fc.group.position, 0x6ef7ff, 14);
        showCombatToast("+" + CONFIG.birdCrystalRefuel + " Bird Fuel!", 1.2);
      }
    }
  }
}

export function buildBirdModel() {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const cedarMat = new THREE.MeshLambertMaterial({ color: 0x8f562b });
  const darkWoodMat = new THREE.MeshLambertMaterial({ color: 0x523018 });
  const wingPlankMat = new THREE.MeshLambertMaterial({ color: 0xab6c38 });
  const brassMat = new THREE.MeshLambertMaterial({ color: 0xd4a64a });
  const saddleMat = new THREE.MeshLambertMaterial({ color: 0x7a2323 });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x70f7ff,
    emissive: 0x1fc4e8,
    emissiveIntensity: 1.0,
    roughness: 0.25
  });

  // Carved wooden fuselage
  const fuselage = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.56, 1.95), cedarMat);
  fuselage.position.set(0, 0.72, 0);
  fuselage.castShadow = true;
  fuselage.receiveShadow = true;
  bodyPivot.add(fuselage);

  // Brass chest keel & saddle
  const keel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 1.7), brassMat);
  keel.position.set(0, 0.42, 0.08);
  bodyPivot.add(keel);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.65), saddleMat);
  saddle.position.set(0, 1.04, -0.05);
  bodyPivot.add(saddle);

  // Glowing Fuel Crystal Core behind saddle
  const fuelCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), crystalMat);
  fuelCore.position.set(0, 1.06, -0.58);
  bodyPivot.add(fuelCore);

  // Wooden Head & Beak (+Z forward)
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.52), cedarMat);
  neck.position.set(0, 0.96, 0.98);
  neck.rotation.x = -0.35;
  neck.castShadow = true;
  bodyPivot.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.48), darkWoodMat);
  head.position.set(0, 1.18, 1.24);
  head.castShadow = true;
  bodyPivot.add(head);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.48, 4), brassMat);
  beak.rotation.x = Math.PI / 2;
  beak.rotation.y = Math.PI / 4;
  beak.position.set(0, 1.14, 1.66);
  beak.castShadow = true;
  bodyPivot.add(beak);

  [-0.21, 0.21].forEach(function (ex) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.1), crystalMat);
    eye.position.set(ex, 1.22, 1.32);
    bodyPivot.add(eye);
  });

  // Articulated Left & Right Wooden Wings
  function makeWing(sideSign) {
    const wingPivot = new THREE.Group();
    wingPivot.position.set(sideSign * 0.38, 0.88, 0.12);

    const innerWing = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 0.72), wingPlankMat);
    innerWing.position.set(sideSign * 0.72, 0, -0.08);
    innerWing.castShadow = true;
    wingPivot.add(innerWing);

    const outerWing = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 0.52), cedarMat);
    outerWing.position.set(sideSign * 1.92, 0.02, -0.18);
    outerWing.rotation.y = -sideSign * 0.18;
    outerWing.castShadow = true;
    wingPivot.add(outerWing);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.1), brassMat);
    trim.position.set(sideSign * 0.75, 0, 0.26);
    wingPivot.add(trim);

    bodyPivot.add(wingPivot);
    return wingPivot;
  }

  const leftWing = makeWing(-1);
  const rightWing = makeWing(1);

  // Fanned Wooden Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.82, -0.96);
  [-0.24, 0, 0.24].forEach(function (tx, i) {
    const feather = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.9), i === 1 ? cedarMat : wingPlankMat);
    feather.position.set(tx, 0, -0.44);
    feather.rotation.y = -tx * 0.7;
    feather.castShadow = true;
    tailPivot.add(feather);
  });
  bodyPivot.add(tailPivot);

  // Landing Skids / Talons
  [-0.26, 0.26].forEach(function (sx) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.08), darkWoodMat);
    strut.position.set(sx, 0.24, 0.1);
    bodyPivot.add(strut);
    const skid = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.95), brassMat);
    skid.position.set(sx, 0.04, 0.12);
    bodyPivot.add(skid);
  });

  return {
    group: group,
    parts: {
      bodyPivot: bodyPivot,
      leftWing: leftWing,
      rightWing: rightWing,
      tailPivot: tailPivot,
      fuelCore: fuelCore,
      velocity: new THREE.Vector3(0, 0, 0)
    }
  };
}

export function createBird() {
  const built = buildBirdModel();
  refs.birdGroup = built.group;
  refs.scene.add(refs.birdGroup);
  refs.birdParts = built.parts;

  refs.birdState = {
    isFlying: false,
    forwardSpeed: 0,
    flapTime: 0
  };

  resetBird();
}

export function resetBird() {
  if (!refs.birdGroup) return;
  const bx = 2.0;
  const bz = 5.4;
  refs.birdGroup.position.set(bx, getTerrainHeight(bx, bz), bz);
  refs.birdGroup.rotation.set(0, Math.PI, 0);
  refs.birdParts.bodyPivot.rotation.set(0, 0, 0);
  refs.birdParts.leftWing.rotation.set(0, 0, 0.26);
  refs.birdParts.rightWing.rotation.set(0, 0, -0.26);
  refs.birdParts.tailPivot.rotation.set(0, 0, 0);
  refs.birdParts.velocity.set(0, 0, 0);
  refs.birdState.isFlying = false;
  refs.birdState.forwardSpeed = 0;
  refs.birdState.flapTime = 0;
}

export function getBirdSeatPosition() {
  return new THREE.Vector3(
    refs.birdGroup.position.x,
    refs.birdGroup.position.y + 0.56,
    refs.birdGroup.position.z
  );
}

export function updateBirdFlight(dt, wantsBoost) {
  const bPos = refs.birdGroup.position;
  const prevY = bPos.y;

  const padSteer = -(inputState.padMoveX || 0);
  const steer = Math.max(-1, Math.min(1, ((keys["KeyA"] || keys["ArrowLeft"] ? 1 : 0) - (keys["KeyD"] || keys["ArrowRight"] ? 1 : 0)) + padSteer));
  const wantsClimb = Boolean(keys["Space"] || inputState.padJumpHold);
  const wantsDescend = Boolean(keys["KeyC"] || inputState.padDescendHold);
  const wantsFast = Boolean(keys["KeyW"] || keys["ArrowUp"] || (inputState.padMoveY || 0) > 0.35 || wantsBoost);
  const wantsSlow = Boolean(keys["KeyS"] || keys["ArrowDown"] || (inputState.padMoveY || 0) < -0.35);

  // Update fuel core brightness
  if (refs.birdParts.fuelCore) {
    refs.birdParts.fuelCore.material.emissiveIntensity = gameState.birdFuel > 0 ? 0.35 + (gameState.birdFuel / CONFIG.birdMaxFuel) * 0.9 : 0.05;
  }

  if (!refs.birdState.isFlying) {
    // Grounded taxi / waiting for takeoff
    refs.birdState.forwardSpeed = 0;
    if (steer !== 0) {
      refs.birdGroup.rotation.y += steer * 1.6 * dt;
    }
    const groundY = resolveEntityCollisions(
      bPos, prevY, refs.birdParts.velocity, CONFIG.birdRadius, CONFIG.birdHeight
    );
    bPos.y = groundY;
    refs.birdParts.velocity.y = 0;
    animateBird(dt, 0, false, false, false, 0);
    return "BIRD GROUNDED";
  }

  // Steering & wing bank
  if (steer !== 0) {
    refs.birdGroup.rotation.y += steer * CONFIG.birdTurnRate * dt;
  }

  // Forward airspeed
  let targetSpeed = CONFIG.birdCruiseSpeed;
  if (wantsBoost && !wantsSlow) targetSpeed = CONFIG.birdBoostSpeed;
  else if (wantsFast) targetSpeed = CONFIG.birdCruiseSpeed + 3.0;
  else if (wantsSlow) targetSpeed = CONFIG.birdSlowSpeed;

  refs.birdState.forwardSpeed += (targetSpeed - refs.birdState.forwardSpeed) * Math.min(1, dt * 4.5);

  const yaw = refs.birdGroup.rotation.y;
  bPos.x += Math.sin(yaw) * refs.birdState.forwardSpeed * dt;
  bPos.z += Math.cos(yaw) * refs.birdState.forwardSpeed * dt;

  // Vertical climb / glide / descend
  let isClimbing = false;
  if (wantsClimb && gameState.birdFuel > 0) {
    isClimbing = true;
    refs.birdParts.velocity.y += (CONFIG.birdClimbSpeed - refs.birdParts.velocity.y) * Math.min(1, dt * 5.0);
    gameState.birdFuel = Math.max(0, gameState.birdFuel - CONFIG.birdClimbFuelDrain * dt);
  } else if (wantsDescend) {
    refs.birdParts.velocity.y += (-CONFIG.birdDescendSpeed - refs.birdParts.velocity.y) * Math.min(1, dt * 5.5);
  } else if (gameState.birdFuel <= 0) {
    // Out of fuel: gentle safe emergency glide downward
    refs.birdParts.velocity.y += (-CONFIG.birdEmptySink - refs.birdParts.velocity.y) * Math.min(1, dt * 4.0);
  } else {
    // Easy level glide
    refs.birdParts.velocity.y += (-CONFIG.birdGlideSink - refs.birdParts.velocity.y) * Math.min(1, dt * 4.0);
    gameState.birdFuel = Math.max(0, gameState.birdFuel - CONFIG.birdGlideFuelDrain * dt);
  }

  bPos.y += refs.birdParts.velocity.y * dt;

  const groundY = getTerrainHeight(bPos.x, bPos.z);
  if (bPos.y > groundY + CONFIG.birdMaxAltitude) {
    bPos.y = groundY + CONFIG.birdMaxAltitude;
    if (refs.birdParts.velocity.y > 0) refs.birdParts.velocity.y = 0;
  }

  // Resolve obstacle/terrain collisions & landing
  const supportY = resolveEntityCollisions(
    bPos, prevY, refs.birdParts.velocity, CONFIG.birdRadius, CONFIG.birdHeight
  );

  if (bPos.y <= supportY + 0.05 && refs.birdParts.velocity.y <= 0.5) {
    bPos.y = supportY;
    refs.birdParts.velocity.y = 0;
    refs.birdState.isFlying = false;
    refs.birdState.forwardSpeed = 0;
    spawnDustPuff(bPos);
    showCombatToast("Landed", 0.9);
    animateBird(dt, 0, false, false, false, 0);
    return "BIRD LANDED";
  }

  const isTakeoffOrClimb = isClimbing || (!wantsDescend && refs.birdParts.velocity.y > 1.2);
  animateBird(
    dt,
    refs.birdState.forwardSpeed,
    isTakeoffOrClimb,
    !isTakeoffOrClimb && !wantsDescend,
    wantsDescend,
    steer
  );
  if (isClimbing) return "BIRD CLIMBING";
  if (wantsDescend) return "BIRD DESCENDING";
  return gameState.birdFuel <= 0 ? "GLIDING (NO FUEL)" : "BIRD GLIDING";
}

export function updateBirdIdle(dt) {
  if (!refs.birdGroup || gameState.isOnBird) return;
  const bPos = refs.birdGroup.position;
  if (refs.playerGroup) {
    const dist = Math.hypot(refs.playerGroup.position.x - bPos.x, refs.playerGroup.position.z - bPos.z);
    if (dist > CONFIG.propDrawRadius) {
      if (refs.birdGroup.visible) refs.birdGroup.visible = false;
      return;
    }
  }
  if (!refs.birdGroup.visible) refs.birdGroup.visible = true;
  const prevY = bPos.y;
  refs.birdParts.velocity.y -= CONFIG.gravity * dt;
  bPos.y += refs.birdParts.velocity.y * dt;
  const supportY = resolveEntityCollisions(
    bPos, prevY, refs.birdParts.velocity, CONFIG.birdRadius, CONFIG.birdHeight
  );
  if (bPos.y <= supportY) {
    bPos.y = supportY;
    refs.birdParts.velocity.y = 0;
    refs.birdState.isFlying = false;
  }
  if (refs.birdParts.fuelCore) {
    refs.birdParts.fuelCore.material.emissiveIntensity = gameState.birdFuel > 0 ? 0.35 + (gameState.birdFuel / CONFIG.birdMaxFuel) * 0.9 : 0.05;
  }
  animateBird(dt, 0, false, false, false, 0);
}

export function animateBirdParts(bp, bState, dt, speed, isClimbing, isGliding, isDescending, steer) {
  if (!Number.isFinite(bState.flapTime)) bState.flapTime = 0;

  if (!bState.isFlying) {
    const settle = Math.min(1, dt * 8);
    bp.bodyPivot.rotation.x *= 1 - settle;
    bp.bodyPivot.rotation.z *= 1 - settle;
    bp.leftWing.rotation.z += (0.26 - bp.leftWing.rotation.z) * settle;
    bp.rightWing.rotation.z += (-0.26 - bp.rightWing.rotation.z) * settle;
    bp.leftWing.rotation.y *= 1 - settle;
    bp.rightWing.rotation.y *= 1 - settle;
    bp.tailPivot.rotation.x *= 1 - settle;
    return;
  }

  const targetBank = -steer * 0.32;
  const targetPitch = isClimbing ? -0.22 : (isDescending ? 0.24 : 0.02);
  bp.bodyPivot.rotation.z += (targetBank - bp.bodyPivot.rotation.z) * Math.min(1, dt * 7);
  bp.bodyPivot.rotation.x += (targetPitch - bp.bodyPivot.rotation.x) * Math.min(1, dt * 7);

  const wingBlend = Math.min(1, dt * 14);
  if (isClimbing) {
    bState.flapTime += dt * 11.0;
    const flap = Math.sin(bState.flapTime) * 0.56;
    bp.leftWing.rotation.z += (-flap - bp.leftWing.rotation.z) * wingBlend;
    bp.rightWing.rotation.z += (flap - bp.rightWing.rotation.z) * wingBlend;
    bp.leftWing.rotation.y += (0 - bp.leftWing.rotation.y) * Math.min(1, dt * 8);
    bp.rightWing.rotation.y += (0 - bp.rightWing.rotation.y) * Math.min(1, dt * 8);
    bp.tailPivot.rotation.x += (0.16 - bp.tailPivot.rotation.x) * Math.min(1, dt * 8);
  } else if (isDescending) {
    bp.leftWing.rotation.z += (0.14 - bp.leftWing.rotation.z) * Math.min(1, dt * 8);
    bp.rightWing.rotation.z += (-0.14 - bp.rightWing.rotation.z) * Math.min(1, dt * 8);
    bp.leftWing.rotation.y += (-0.20 - bp.leftWing.rotation.y) * Math.min(1, dt * 8);
    bp.rightWing.rotation.y += (0.20 - bp.rightWing.rotation.y) * Math.min(1, dt * 8);
    bp.tailPivot.rotation.x += (-0.14 - bp.tailPivot.rotation.x) * Math.min(1, dt * 8);
  } else if (isGliding) {
    bState.flapTime += dt * 1.8;
    const breeze = Math.sin(bState.flapTime) * 0.02;
    bp.leftWing.rotation.z += ((-0.10 - breeze) - bp.leftWing.rotation.z) * Math.min(1, dt * 8);
    bp.rightWing.rotation.z += ((0.10 + breeze) - bp.rightWing.rotation.z) * Math.min(1, dt * 8);
    bp.leftWing.rotation.y += (-0.06 - bp.leftWing.rotation.y) * Math.min(1, dt * 8);
    bp.rightWing.rotation.y += (0.06 - bp.rightWing.rotation.y) * Math.min(1, dt * 8);
    bp.tailPivot.rotation.x += (-0.05 - bp.tailPivot.rotation.x) * Math.min(1, dt * 8);
  }
}

export function animateBird(dt, speed, isClimbing, isGliding, isDescending, steer) {
  animateBirdParts(refs.birdParts, refs.birdState, dt, speed, isClimbing, isGliding, isDescending, steer);
}

// ============================================================================
// 10E. DESERT DROMEDARY CAMEL (PACING GAIT, DESERT STRIDE & PACKS)
// ============================================================================
export function buildCamelModel() {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const sandMat = new THREE.MeshLambertMaterial({ color: 0xd4a96a });
  const bellyMat = new THREE.MeshLambertMaterial({ color: 0xe6c893 });
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x3b2a1c });
  const blanketMat = new THREE.MeshLambertMaterial({ color: 0xa12828 });
  const packMat = new THREE.MeshLambertMaterial({ color: 0x6b4523 });
  const goldMat = new THREE.MeshLambertMaterial({ color: 0xd9a848 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x120e0b });

  // Torso barrel
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.78, 2.0), sandMat);
  barrel.position.set(0, 1.4, 0);
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  bodyPivot.add(barrel);

  const underBelly = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 1.68), bellyMat);
  underBelly.position.set(0, 0.96, 0);
  bodyPivot.add(underBelly);

  // Signature Dromedary Hump + Nomad Blanket & Twin Leather Packs
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.56, 12, 10), sandMat);
  hump.position.set(0, 1.92, 0.05);
  hump.scale.set(0.86, 1.05, 1.15);
  hump.castShadow = true;
  bodyPivot.add(hump);

  const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.16, 1.1), blanketMat);
  blanket.position.set(0, 1.82, -0.18);
  bodyPivot.add(blanket);

  const saddleSeat = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.18, 0.64), darkMat);
  saddleSeat.position.set(0, 1.95, -0.32);
  saddleSeat.castShadow = true;
  bodyPivot.add(saddleSeat);

  [-0.56, 0.56].forEach(function (px) {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.44, 0.58), packMat);
    pack.position.set(px, 1.5, -0.18);
    pack.castShadow = true;
    bodyPivot.add(pack);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.14), goldMat);
    strap.position.set(px, 1.54, -0.18);
    bodyPivot.add(strap);
  });

  // Curved S-shaped Neck & Camel Head (+Z forward)
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 1.38, 0.94);

  const lowerNeck = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.72, 0.44), sandMat);
  lowerNeck.position.set(0, 0.2, 0.22);
  lowerNeck.rotation.x = 0.72;
  lowerNeck.castShadow = true;
  neckPivot.add(lowerNeck);

  const upperNeck = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.72, 0.36), sandMat);
  upperNeck.position.set(0, 0.72, 0.44);
  upperNeck.rotation.x = 0.08;
  upperNeck.castShadow = true;
  neckPivot.add(upperNeck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.64), sandMat);
  head.position.set(0, 1.08, 0.66);
  head.rotation.x = 0.18;
  head.castShadow = true;
  neckPivot.add(head);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.34), bellyMat);
  snout.position.set(0, 1.0, 0.96);
  snout.rotation.x = 0.18;
  neckPivot.add(snout);

  const halter = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.12), goldMat);
  halter.position.set(0, 1.04, 0.84);
  neckPivot.add(halter);

  [-0.14, 0.14].forEach(function (ex) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.09), sandMat);
    ear.position.set(ex, 1.26, 0.46);
    neckPivot.add(ear);
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.07), eyeMat);
    eye.position.set(ex * 1.25, 1.12, 0.72);
    neckPivot.add(eye);
  });

  bodyPivot.add(neckPivot);

  // Tufted Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 1.54, -1.04);
  const tailShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.75, 6), sandMat);
  tailShaft.position.set(0, -0.36, -0.06);
  tailShaft.rotation.x = 0.16;
  tailPivot.add(tailShaft);
  const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), darkMat);
  tuft.position.set(0, -0.74, -0.12);
  tailPivot.add(tuft);
  bodyPivot.add(tailPivot);

  // 4 Tall Camel Legs with padded desert feet
  function makeCamelLeg(lx, lz) {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, 1.12, lz);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.62, 0.24), sandMat);
    upper.position.y = -0.28;
    upper.castShadow = true;
    legPivot.add(upper);
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.54, 0.17), bellyMat);
    lower.position.y = -0.78;
    lower.castShadow = true;
    legPivot.add(lower);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.1, 8), darkMat);
    pad.position.y = -1.08;
    legPivot.add(pad);
    bodyPivot.add(legPivot);
    return legPivot;
  }

  const frontLeftLeg = makeCamelLeg(-0.31, 0.74);
  const frontRightLeg = makeCamelLeg(0.31, 0.74);
  const backLeftLeg = makeCamelLeg(-0.31, -0.74);
  const backRightLeg = makeCamelLeg(0.31, -0.74);

  return {
    group: group,
    parts: {
      bodyPivot: bodyPivot,
      neckPivot: neckPivot,
      tailPivot: tailPivot,
      frontLeftLeg: frontLeftLeg,
      frontRightLeg: frontRightLeg,
      backLeftLeg: backLeftLeg,
      backRightLeg: backRightLeg,
      velocity: new THREE.Vector3(0, 0, 0)
    }
  };
}

export function createCamel() {
  const built = buildCamelModel();
  refs.camelGroup = built.group;
  refs.scene.add(refs.camelGroup);
  refs.camelParts = built.parts;

  refs.camelState = {
    isGrounded: true,
    coyoteTimer: 0,
    speed: 0,
    animTime: 0
  };

  resetCamel();
}

export function resetCamel() {
  if (!refs.camelGroup) return;
  const cx = 11.5;
  const cz = 7.5;
  refs.camelGroup.position.set(cx, getTerrainHeight(cx, cz), cz);
  refs.camelGroup.rotation.set(0, -Math.PI * 0.65, 0);
  refs.camelParts.velocity.set(0, 0, 0);
  refs.camelParts.bodyPivot.rotation.set(0, 0, 0);
  refs.camelState.isGrounded = true;
  refs.camelState.coyoteTimer = 0;
  refs.camelState.speed = 0;
  refs.camelState.animTime = 0;
}

export function getCamelSeatPosition() {
  return new THREE.Vector3(
    refs.camelGroup.position.x,
    refs.camelGroup.position.y + 1.32,
    refs.camelGroup.position.z
  );
}

export function animateCamelParts(cp, cState, dt, speed, sprinting) {
  if (!cState.isGrounded) {
    cp.frontLeftLeg.rotation.x = -0.58;
    cp.frontRightLeg.rotation.x = -0.45;
    cp.backLeftLeg.rotation.x = 0.52;
    cp.backRightLeg.rotation.x = 0.44;
    cp.bodyPivot.rotation.x = -0.1;
    cp.bodyPivot.rotation.z = 0;
    cp.neckPivot.rotation.x = 0.22;
    return;
  }

  if (speed > 0.25) {
    // True camel pacing gait: left legs swing together, right legs opposite + side sway
    const rate = sprinting ? 10.5 : 6.8;
    const amp = sprinting ? 0.66 : 0.44;
    cState.animTime += dt * rate;
    const pace = Math.sin(cState.animTime) * amp;
    cp.frontLeftLeg.rotation.x = pace;
    cp.backLeftLeg.rotation.x = pace * 0.92;
    cp.frontRightLeg.rotation.x = -pace;
    cp.backRightLeg.rotation.x = -pace * 0.92;
    cp.bodyPivot.rotation.z = Math.cos(cState.animTime) * (sprinting ? 0.055 : 0.032);
    cp.bodyPivot.rotation.x = Math.sin(cState.animTime * 2) * 0.02;
    cp.neckPivot.rotation.x = Math.sin(cState.animTime * 2) * 0.08;
    cp.tailPivot.rotation.x = 0.18 + Math.sin(cState.animTime) * 0.08;
  } else {
    cState.animTime += dt * 1.5;
    const settle = Math.min(1, dt * 8);
    cp.frontLeftLeg.rotation.x *= 1 - settle;
    cp.frontRightLeg.rotation.x *= 1 - settle;
    cp.backLeftLeg.rotation.x *= 1 - settle;
    cp.backRightLeg.rotation.x *= 1 - settle;
    cp.bodyPivot.rotation.z *= 1 - settle;
    cp.bodyPivot.rotation.x *= 1 - settle;
    cp.neckPivot.rotation.x = Math.sin(cState.animTime) * 0.04;
    cp.tailPivot.rotation.z = Math.sin(cState.animTime * 1.3) * 0.06;
  }
}

export function updateCamelMounted(dt, moveDir, wantsSprint) {
  const cPos = refs.camelGroup.position;
  const prevY = cPos.y;
  const rw = getRegionWeights(cPos.x, cPos.z);
  const onDesertSand = rw.desert > 0.22;

  if (onDesertSand && !gameState.camelDesertBoostActive) {
    gameState.camelDesertBoostActive = true;
    showCombatToast("Desert Stride! (+35% Camel Sand Speed)", 1.5);
  } else if (!onDesertSand) {
    gameState.camelDesertBoostActive = false;
  }

  let targetSpeed = 0;
  let sprinting = false;

  if (moveDir) {
    if (wantsSprint && !gameState.isAiming && !gameState.isBlocking && gameState.stamina > 0.5) {
      sprinting = true;
      targetSpeed = CONFIG.camelSprintSpeed;
      gameState.stamina = Math.max(0, gameState.stamina - CONFIG.camelStaminaDrain * dt);
      gameState.staminaRegenTimer = CONFIG.staminaRegenDelay;
      if (gameState.stamina <= 0.5) gameState.lowStaminaFlashTimer = 0.25;
      if (refs.camelState.isGrounded && Math.random() < 0.35) spawnDustPuff(cPos);
    } else {
      targetSpeed = gameState.isAiming ? CONFIG.camelWalkSpeed * 0.75 : CONFIG.camelWalkSpeed;
    }
    if (onDesertSand) targetSpeed *= CONFIG.camelDesertMult;
    turnToward(refs.camelGroup, cPos.x + moveDir.x * 5, cPos.z + moveDir.z * 5, CONFIG.camelTurnRate, dt);
  }

  // Smooth camel momentum / inertia handling
  refs.camelState.speed += (targetSpeed - refs.camelState.speed) * Math.min(1, dt * 6.5);
  if (moveDir && refs.camelState.speed > 0.05) {
    cPos.x += moveDir.x * refs.camelState.speed * dt;
    cPos.z += moveDir.z * refs.camelState.speed * dt;
  }

  // Keep Camel separated from Horse/Bird/Chariot
  const sep = pushCircleOutOfObstacles(cPos.x, cPos.z, cPos.y, CONFIG.camelRadius, CONFIG.camelHeight);
  cPos.x += sep.dx;
  cPos.z += sep.dz;

  const wasGrounded = refs.camelState.isGrounded;
  refs.camelParts.velocity.y -= CONFIG.gravity * dt;
  cPos.y += refs.camelParts.velocity.y * dt;

  const supportY = resolveEntityCollisions(
    cPos, prevY, refs.camelParts.velocity, CONFIG.camelRadius, CONFIG.camelHeight
  );
  const slopeSnap = wasGrounded && refs.camelParts.velocity.y <= 0 && (cPos.y - supportY) <= 0.45;

  if (cPos.y <= supportY || slopeSnap) {
    cPos.y = supportY;
    refs.camelParts.velocity.y = 0;
    refs.camelState.isGrounded = true;
    refs.camelState.coyoteTimer = 0.14;
  } else {
    refs.camelState.isGrounded = false;
    refs.camelState.coyoteTimer = Math.max(0, refs.camelState.coyoteTimer - dt);
  }

  animateCamelParts(refs.camelParts, refs.camelState, dt, refs.camelState.speed, sprinting);
  return refs.camelState.speed;
}

export function updateCamelIdle(dt) {
  if (!refs.camelGroup || gameState.isOnCamel) return;
  const cPos = refs.camelGroup.position;
  if (refs.playerGroup) {
    const dist = Math.hypot(refs.playerGroup.position.x - cPos.x, refs.playerGroup.position.z - cPos.z);
    if (dist > CONFIG.propDrawRadius) {
      if (refs.camelGroup.visible) refs.camelGroup.visible = false;
      return;
    }
  }
  if (!refs.camelGroup.visible) refs.camelGroup.visible = true;

  const prevY = cPos.y;
  refs.camelParts.velocity.y -= CONFIG.gravity * dt;
  cPos.y += refs.camelParts.velocity.y * dt;
  const supportY = resolveEntityCollisions(
    cPos, prevY, refs.camelParts.velocity, CONFIG.camelRadius, CONFIG.camelHeight
  );
  if (cPos.y <= supportY) {
    cPos.y = supportY;
    refs.camelParts.velocity.y = 0;
    refs.camelState.isGrounded = true;
  }
  refs.camelState.speed = 0;
  animateCamelParts(refs.camelParts, refs.camelState, dt, 0, false);
}

// ============================================================================
// 10F. ARMORED WAR ELEPHANT (WIDE TURNING, TRAMPLE CHARGE & EARTH STOMP)
// ============================================================================
export function buildElephantModel() {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const hideMat = new THREE.MeshLambertMaterial({ color: 0x626770 });
  const bellyMat = new THREE.MeshLambertMaterial({ color: 0x767c85 });
  const ironArmorMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, metalness: 0.65, roughness: 0.35 });
  const goldMat = new THREE.MeshLambertMaterial({ color: 0xd4a442 });
  const crimsonMat = new THREE.MeshLambertMaterial({ color: 0x8f2424 });
  const ivoryMat = new THREE.MeshLambertMaterial({ color: 0xf4ebd2 });
  const nailMat = new THREE.MeshLambertMaterial({ color: 0x222024 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffd266 });

  // Massive barrel torso + rounded back & chest
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.48, 2.85), hideMat);
  body.position.set(0, 1.92, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  bodyPivot.add(body);

  const backArch = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 10), hideMat);
  backArch.position.set(0, 2.38, 0.15);
  backArch.scale.set(0.95, 0.55, 1.35);
  backArch.castShadow = true;
  bodyPivot.add(backArch);

  const belly = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.35, 2.4), bellyMat);
  belly.position.set(0, 1.18, 0);
  bodyPivot.add(belly);

  // Royal War Blanket & Armored Wooden Howdah Platform
  const warCloth = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.55, 1.8), crimsonMat);
  warCloth.position.set(0, 2.45, -0.1);
  bodyPivot.add(warCloth);

  const howdahBase = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.18, 1.38), ironArmorMat);
  howdahBase.position.set(0, 2.82, -0.1);
  howdahBase.castShadow = true;
  bodyPivot.add(howdahBase);

  [-0.64, 0.64].forEach(function (sx) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 1.34), goldMat);
    rail.position.set(sx, 3.08, -0.1);
    rail.castShadow = true;
    bodyPivot.add(rail);
  });
  const backRail = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.46, 0.1), goldMat);
  backRail.position.set(0, 3.1, -0.74);
  bodyPivot.add(backRail);

  // Armored Skull, Fan Ears, Ivory Tusks & Articulated Trunk (+Z forward)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 2.22, 1.48);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.12, 1.05), hideMat);
  skull.position.set(0, 0.05, 0.25);
  skull.castShadow = true;
  headPivot.add(skull);

  const browArmor = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.52, 0.22), ironArmorMat);
  browArmor.position.set(0, 0.28, 0.72);
  headPivot.add(browArmor);

  const browCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), goldMat);
  browCrest.position.set(0, 0.36, 0.86);
  headPivot.add(browCrest);

  // Fan Ears
  function makeEar(sideSign) {
    const earPivot = new THREE.Group();
    earPivot.position.set(sideSign * 0.62, 0.15, 0.12);
    const earMesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.96, 0.78), hideMat);
    earMesh.position.set(sideSign * 0.12, -0.05, -0.25);
    earMesh.rotation.y = -sideSign * 0.48;
    earMesh.castShadow = true;
    earPivot.add(earMesh);
    headPivot.add(earPivot);
    return earPivot;
  }
  const leftEar = makeEar(-1);
  const rightEar = makeEar(1);

  // Curved Ivory Tusks with bronze war-tips
  [-0.36, 0.36].forEach(function (tx) {
    const tuskLower = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.78, 8), ivoryMat);
    tuskLower.position.set(tx, -0.26, 0.86);
    tuskLower.rotation.x = Math.PI * 0.34;
    tuskLower.castShadow = true;
    headPivot.add(tuskLower);

    const tuskTip = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.52, 8), goldMat);
    tuskTip.position.set(tx, -0.32, 1.38);
    tuskTip.rotation.x = Math.PI * 0.16;
    tuskTip.castShadow = true;
    headPivot.add(tuskTip);

    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), eyeMat);
    eye.position.set(tx * 1.48, 0.22, 0.62);
    headPivot.add(eye);
  });

  // Articulated Trunk
  const trunkPivot = new THREE.Group();
  trunkPivot.position.set(0, -0.18, 0.74);
  const trunkUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.85, 8), hideMat);
  trunkUpper.position.set(0, -0.4, 0.08);
  trunkUpper.rotation.x = -0.18;
  trunkUpper.castShadow = true;
  trunkPivot.add(trunkUpper);
  const trunkTip = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.09, 0.62, 8), bellyMat);
  trunkTip.position.set(0, -0.96, 0.26);
  trunkTip.rotation.x = 0.38;
  trunkPivot.add(trunkTip);
  headPivot.add(trunkPivot);

  bodyPivot.add(headPivot);

  // Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 2.15, -1.46);
  const tailMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.9, 6), hideMat);
  tailMesh.position.set(0, -0.45, -0.06);
  tailMesh.rotation.x = 0.15;
  tailPivot.add(tailMesh);
  bodyPivot.add(tailPivot);

  // 4 Thick Pillar Legs with bronze leg armor cuffs
  function makeElephantLeg(lx, lz) {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, 1.32, lz);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 1.25, 10), hideMat);
    col.position.y = -0.58;
    col.castShadow = true;
    legPivot.add(col);
    const anklet = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.22, 10), goldMat);
    anklet.position.y = -0.98;
    legPivot.add(anklet);
    const footPad = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.16, 10), nailMat);
    footPad.position.y = -1.22;
    legPivot.add(footPad);
    bodyPivot.add(legPivot);
    return legPivot;
  }

  const frontLeftLeg = makeElephantLeg(-0.56, 0.92);
  const frontRightLeg = makeElephantLeg(0.56, 0.92);
  const backLeftLeg = makeElephantLeg(-0.56, -0.92);
  const backRightLeg = makeElephantLeg(0.56, -0.92);

  return {
    group: group,
    parts: {
      bodyPivot: bodyPivot,
      headPivot: headPivot,
      trunkPivot: trunkPivot,
      leftEar: leftEar,
      rightEar: rightEar,
      tailPivot: tailPivot,
      frontLeftLeg: frontLeftLeg,
      frontRightLeg: frontRightLeg,
      backLeftLeg: backLeftLeg,
      backRightLeg: backRightLeg,
      velocity: new THREE.Vector3(0, 0, 0)
    }
  };
}

export function createElephant() {
  const built = buildElephantModel();
  refs.elephantGroup = built.group;
  refs.scene.add(refs.elephantGroup);
  refs.elephantParts = built.parts;

  refs.elephantState = {
    speed: 0,
    animTime: 0,
    stompTimer: 0,
    stompCooldown: 0,
    trampleCooldown: 0
  };

  resetElephant();
}

export function resetElephant() {
  if (!refs.elephantGroup) return;
  const ex = -11.5;
  const ez = 12.5;
  refs.elephantGroup.position.set(ex, getTerrainHeight(ex, ez), ez);
  refs.elephantGroup.rotation.set(0, Math.PI * 0.78, 0);
  refs.elephantParts.velocity.set(0, 0, 0);
  refs.elephantParts.bodyPivot.rotation.set(0, 0, 0);
  refs.elephantState.speed = 0;
  refs.elephantState.animTime = 0;
  refs.elephantState.stompTimer = 0;
  refs.elephantState.stompCooldown = 0;
  refs.elephantState.trampleCooldown = 0;
}

export function getElephantSeatPosition() {
  return new THREE.Vector3(
    refs.elephantGroup.position.x,
    refs.elephantGroup.position.y + 2.48,
    refs.elephantGroup.position.z
  );
}

export function tryElephantStomp() {
  if (!gameState.isOnElephant || !refs.elephantGroup || !refs.elephantState) return;
  if (refs.elephantState.stompCooldown > 0) {
    showCombatToast("Earth Stomp ready in " + refs.elephantState.stompCooldown.toFixed(1) + "s", 1.0);
    return;
  }
  if (gameState.stamina < CONFIG.elephantStompStamina) {
    gameState.lowStaminaFlashTimer = 0.4;
    showCombatToast("Need " + CONFIG.elephantStompStamina + " Stamina for Earth Stomp!", 1.1);
    return;
  }

  gameState.stamina -= CONFIG.elephantStompStamina;
  gameState.staminaRegenTimer = CONFIG.staminaRegenDelay;
  refs.elephantState.stompCooldown = CONFIG.elephantStompCooldown;
  refs.elephantState.stompTimer = 0.55;

  const ePos = refs.elephantGroup.position;
  SoundFX.hammerSlam();
  spawnSlashArc(ePos, refs.elephantGroup.rotation.y, "seismic_slam");
  spawnImpactSparks(ePos.clone().add(new THREE.Vector3(0, 0.35, 0)), 0xffb84d, 26);
  triggerCameraShake(0.32, 0.28);

  let hitCount = 0;
  for (let i = 0; i < refs.enemies.length; i++) {
    const en = refs.enemies[i];
    if (en.state === "DEAD") continue;
    const d = Math.hypot(en.group.position.x - ePos.x, en.group.position.z - ePos.z);
    if (d <= CONFIG.elephantStompRadius && Math.abs(en.group.position.y - ePos.y) <= 4.0) {
      damageEnemy(en, CONFIG.elephantStompDamage, true, ePos, false);
      hitCount++;
    }
  }
  showCombatToast(hitCount > 0 ? ("EARTH STOMP! Hit " + hitCount + " foe" + (hitCount > 1 ? "s" : "")) : "EARTH STOMP!", 1.4);
}

export function animateElephantParts(ep, eState, dt, speed, charging) {
  if (eState.stompTimer > 0) {
    const p = 1 - Math.max(0, eState.stompTimer) / 0.55;
    const slam = Math.sin(p * Math.PI);
    ep.frontLeftLeg.rotation.x = -0.85 * slam;
    ep.frontRightLeg.rotation.x = -0.85 * slam;
    ep.trunkPivot.rotation.x = -0.95 * slam;
    ep.leftEar.rotation.y = 0.55 * slam;
    ep.rightEar.rotation.y = -0.55 * slam;
    ep.bodyPivot.rotation.x = -0.14 * slam;
    return;
  }

  if (Math.abs(speed) > 0.25) {
    const rate = charging ? 8.2 : 5.0;
    const amp = charging ? 0.52 : 0.34;
    eState.animTime += dt * rate;
    const swing = Math.sin(eState.animTime) * amp;
    ep.frontLeftLeg.rotation.x = swing;
    ep.backRightLeg.rotation.x = swing;
    ep.frontRightLeg.rotation.x = -swing;
    ep.backLeftLeg.rotation.x = -swing;
    ep.bodyPivot.rotation.z = Math.cos(eState.animTime) * (charging ? 0.045 : 0.025);
    ep.bodyPivot.rotation.x = charging ? 0.04 : 0;
    ep.trunkPivot.rotation.x = charging ? -0.45 + Math.sin(eState.animTime * 2) * 0.14 : Math.sin(eState.animTime) * 0.1;
    ep.leftEar.rotation.y = 0.22 + Math.sin(eState.animTime * 2) * 0.12;
    ep.rightEar.rotation.y = -0.22 - Math.sin(eState.animTime * 2) * 0.12;
  } else {
    eState.animTime += dt * 1.4;
    const settle = Math.min(1, dt * 8);
    ep.frontLeftLeg.rotation.x *= 1 - settle;
    ep.frontRightLeg.rotation.x *= 1 - settle;
    ep.backLeftLeg.rotation.x *= 1 - settle;
    ep.backRightLeg.rotation.x *= 1 - settle;
    ep.bodyPivot.rotation.z *= 1 - settle;
    ep.bodyPivot.rotation.x *= 1 - settle;
    ep.trunkPivot.rotation.x = Math.sin(eState.animTime) * 0.08;
    ep.leftEar.rotation.y = 0.12 + Math.sin(eState.animTime * 1.5) * 0.06;
    ep.rightEar.rotation.y = -0.12 - Math.sin(eState.animTime * 1.5) * 0.06;
    ep.tailPivot.rotation.z = Math.sin(eState.animTime * 1.6) * 0.06;
  }
}

export function updateElephantMounted(dt, wantsCharge) {
  const ePos = refs.elephantGroup.position;
  const es = refs.elephantState;
  const prevY = ePos.y;

  es.stompCooldown = Math.max(0, (es.stompCooldown || 0) - dt);
  es.stompTimer = Math.max(0, (es.stompTimer || 0) - dt);
  es.trampleCooldown = Math.max(0, (es.trampleCooldown || 0) - dt);

  let throttle = 0;
  let steer = 0;
  if (keys["KeyW"] || keys["ArrowUp"]) throttle += 1;
  if (keys["KeyS"] || keys["ArrowDown"]) throttle -= 1;
  if (keys["KeyA"] || keys["ArrowLeft"]) steer += 1;
  if (keys["KeyD"] || keys["ArrowRight"]) steer -= 1;
  throttle = Math.max(-1, Math.min(1, throttle + (inputState.padMoveY || 0)));
  steer = Math.max(-1, Math.min(1, steer - (inputState.padMoveX || 0)));

  let charging = false;
  if (throttle > 0 && wantsCharge && !gameState.isAiming && !gameState.isBlocking && gameState.stamina > 0.5) {
    charging = true;
    gameState.stamina = Math.max(0, gameState.stamina - CONFIG.elephantStaminaDrain * dt);
    gameState.staminaRegenTimer = CONFIG.staminaRegenDelay;
    if (gameState.stamina <= 0.5) gameState.lowStaminaFlashTimer = 0.25;
  }

  const maxFwd = charging ? CONFIG.elephantChargeSpeed : CONFIG.elephantWalkSpeed;
  if (throttle > 0) {
    if (es.speed < 0) es.speed = Math.min(0, es.speed + CONFIG.elephantBrake * dt);
    else es.speed = Math.min(maxFwd, es.speed + CONFIG.elephantAccel * dt);
  } else if (throttle < 0) {
    if (es.speed > 0) es.speed = Math.max(0, es.speed - CONFIG.elephantBrake * dt);
    else es.speed = Math.max(-CONFIG.elephantReverseSpeed, es.speed - CONFIG.elephantAccel * 0.7 * dt);
  } else {
    if (es.speed > 0) es.speed = Math.max(0, es.speed - CONFIG.elephantDrag * dt);
    else if (es.speed < 0) es.speed = Math.min(0, es.speed + CONFIG.elephantDrag * dt);
  }

  if (steer !== 0) {
    const turnScale = Math.abs(es.speed) > 0.3 ? 1.0 : 0.55;
    refs.elephantGroup.rotation.y += steer * CONFIG.elephantTurnRate * turnScale * dt;
  }

  const yaw = refs.elephantGroup.rotation.y;
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  ePos.x += fx * es.speed * dt;
  ePos.z += fz * es.speed * dt;

  // Obstacle & mount collision + impact slowdown
  const push = pushCircleOutOfObstacles(ePos.x, ePos.z, ePos.y, CONFIG.elephantRadius, CONFIG.elephantHeight);
  ePos.x += push.dx;
  ePos.z += push.dz;
  if (Math.hypot(push.dx, push.dz) > 0.06 && Math.abs(es.speed) > 6.5) {
    es.speed *= 0.45;
    triggerCameraShake(0.2, 0.16);
    spawnDustPuff(new THREE.Vector3(ePos.x + fx * 1.4, ePos.y, ePos.z + fz * 1.4));
  }

  const supportY = resolveEntityCollisions(
    ePos, prevY, refs.elephantParts.velocity, CONFIG.elephantRadius, CONFIG.elephantHeight
  );
  if (ePos.y <= supportY || Math.abs(ePos.y - supportY) <= 0.5) {
    ePos.y = supportY;
    refs.elephantParts.velocity.y = 0;
  } else {
    refs.elephantParts.velocity.y -= CONFIG.gravity * dt;
    ePos.y = Math.max(supportY, ePos.y + refs.elephantParts.velocity.y * dt);
  }

  // Trample enemies at high charge speed
  if (es.speed > 8.2 && es.trampleCooldown <= 0) {
    for (let i = 0; i < refs.enemies.length; i++) {
      const en = refs.enemies[i];
      if (en.state === "DEAD") continue;
      const dist = Math.hypot(en.group.position.x - ePos.x, en.group.position.z - ePos.z);
      if (dist <= CONFIG.elephantRadius + en.radius + 0.75 && Math.abs(en.group.position.y - ePos.y) <= 3.0) {
        es.trampleCooldown = 0.55;
        damageEnemy(en, CONFIG.elephantTrampleDamage, true, ePos, false);
        showCombatToast("TRAMPLED " + en.name + "! -" + CONFIG.elephantTrampleDamage, 1.2);
        break;
      }
    }
  }

  if (charging && Math.random() < 0.4) spawnDustPuff(ePos);
  animateElephantParts(refs.elephantParts, es, dt, es.speed, charging);
  return es.speed;
}

export function updateElephantIdle(dt) {
  if (!refs.elephantGroup || gameState.isOnElephant) return;
  const ePos = refs.elephantGroup.position;
  if (refs.playerGroup) {
    const dist = Math.hypot(refs.playerGroup.position.x - ePos.x, refs.playerGroup.position.z - ePos.z);
    if (dist > CONFIG.propDrawRadius) {
      if (refs.elephantGroup.visible) refs.elephantGroup.visible = false;
      return;
    }
  }
  if (!refs.elephantGroup.visible) refs.elephantGroup.visible = true;

  const prevY = ePos.y;
  refs.elephantParts.velocity.y -= CONFIG.gravity * dt;
  ePos.y += refs.elephantParts.velocity.y * dt;
  const supportY = resolveEntityCollisions(
    ePos, prevY, refs.elephantParts.velocity, CONFIG.elephantRadius, CONFIG.elephantHeight
  );
  if (ePos.y <= supportY) {
    ePos.y = supportY;
    refs.elephantParts.velocity.y = 0;
  }
  refs.elephantState.speed = 0;
  refs.elephantState.stompCooldown = Math.max(0, (refs.elephantState.stompCooldown || 0) - dt);
  refs.elephantState.stompTimer = Math.max(0, (refs.elephantState.stompTimer || 0) - dt);
  animateElephantParts(refs.elephantParts, refs.elephantState, dt, 0, false);
}

