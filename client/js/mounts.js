// ============================================================================
// MOUNTS: HORSE, TWO-HORSE CHARIOT, FLYING WOODEN BIRD & FUEL CRYSTALS
// ============================================================================
import { CONFIG } from "./config.js";
import { getCatalogEntry } from "./catalog.js";
import { gameState, keys, refs } from "./state.js";
import { SoundFX } from "./audio.js";
import { getTerrainHeight, getNearbyColliders, resolveEntityCollisions } from "./world.js";
import { spawnDustPuff, spawnImpactSparks, showCombatToast, triggerCameraShake } from "./effects.js";
import { turnToward } from "./enemies.js";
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

  const canMountHorse = horseDist <= 3.8 && Math.abs(refs.playerGroup.position.y - refs.horseGroup.position.y) <= 2.6;
  const canBoardChariot = chariotDist <= 4.0 && Math.abs(refs.playerGroup.position.y - refs.chariotGroup.position.y) <= 2.8;
  const canMountBird = birdDist <= 4.0 && Math.abs(refs.playerGroup.position.y - refs.birdGroup.position.y) <= 2.8;

  if (canMountBird && (!canMountHorse || birdDist <= horseDist) && (!canBoardChariot || birdDist <= chariotDist)) {
    if (!isMountUnlocked("bird")) {
      const entry = getCatalogEntry("vehicle", "bird");
      showCombatToast((entry && entry.storyUnlock && entry.storyUnlock.description) || "Flying Wooden Bird is locked!", 2.0);
      return;
    }
    gameState.isOnBird = true;
    gameState.isRolling = false;
    gameState.isBlocking = false;
    refs.playerGroup.position.copy(getBirdSeatPosition());
    refs.playerGroup.rotation.y = refs.birdGroup.rotation.y;
    showCombatToast("Mounted Wooden Bird! Press [Space] to Take Off", 1.8);
    return;
  }

  if (canBoardChariot && (!canMountHorse || chariotDist <= horseDist)) {
    if (!isMountUnlocked("chariot")) {
      const entry = getCatalogEntry("vehicle", "chariot");
      showCombatToast((entry && entry.storyUnlock && entry.storyUnlock.description) || "Two-Horse Chariot is locked!", 2.0);
      return;
    }
    gameState.isInChariot = true;
    gameState.isRolling = false;
    gameState.isBlocking = false;
    const driverPos = getChariotDriverPosition();
    refs.playerGroup.position.copy(driverPos);
    refs.playerGroup.rotation.y = refs.chariotGroup.rotation.y;
    showCombatToast("Boarded War Chariot!", 1.1);
    return;
  }

  if (canMountHorse) {
    if (!isMountUnlocked("horse")) {
      const entry = getCatalogEntry("vehicle", "horse");
      showCombatToast((entry && entry.storyUnlock && entry.storyUnlock.description) || "Chestnut Warhorse is locked!", 2.0);
      return;
    }
    gameState.isMounted = true;
    gameState.isRolling = false;
    gameState.isBlocking = false;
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

  const steer = (keys["KeyA"] || keys["ArrowLeft"] ? 1 : 0) - (keys["KeyD"] || keys["ArrowRight"] ? 1 : 0);
  const wantsClimb = Boolean(keys["Space"]);
  const wantsDescend = Boolean(keys["KeyC"]);
  const wantsFast = Boolean(keys["KeyW"] || keys["ArrowUp"] || wantsBoost);
  const wantsSlow = Boolean(keys["KeyS"] || keys["ArrowDown"]);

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

