// ============================================================================
// MAGIC SYSTEM (/client/js/magic.js)
// Spells: Fireball, Ice Freeze, Lightning Strike, Healing, Shield & Wind Dash
// Handles spell selection, mana & cooldowns, 3D VFX, upgrades & MP hooks.
// ============================================================================
import { CONFIG } from "./config.js";
import { SPELL_CATALOG, VALID_SPELL_IDS, getCatalogEntry, getScaledSpellStats } from "./catalog.js";
import { gameState, camState, refs } from "./state.js";
import { SoundFX } from "./audio.js";
import { getTerrainHeight, getNearbyColliders, resolveEntityCollisions } from "./world.js";
import { spawnDustPuff, spawnImpactSparks, showCombatToast, triggerCameraShake } from "./effects.js";
import { damageEnemy } from "./enemies.js";
import { getOathDamageMult, getOathRegenMult } from "./oath.js";
import { HIDDEN_SPELLS } from "./hiddenRelics.js";
import { tryDamageBreakableWalls } from "./secrets.js";
import { getCameraAimPoint, closestPointOnSegment, getMoveInputVector, isModalOpen } from "./player.js";
import { isSpellUnlocked } from "./modes.js";

export function getOrderedSpellIds() {
  return VALID_SPELL_IDS;
}

export function getSpellLevel(spellId) {
  const levels = gameState.spellLevels || {};
  return Math.max(1, Math.min(4, Number(levels[spellId]) || 1));
}

export function getSpellStatsSummary(spellId) {
  const entry = SPELL_CATALOG[spellId];
  const stats = getScaledSpellStats(spellId, getSpellLevel(spellId));
  if (!entry || !stats) return "";
  const prefix = stats.level > 1 ? ("Lv." + stats.level + " ") : "";
  if (spellId === "fireball") {
    return prefix + entry.label + " • DMG " + stats.damage + " • MANA " + stats.manaCost + " • CD " + stats.cooldown + "s";
  }
  if (spellId === "freeze") {
    return prefix + entry.label + " • DMG " + stats.damage + " • FREEZE " + stats.freezeDuration + "s • MANA " + stats.manaCost + " • CD " + stats.cooldown + "s";
  }
  if (spellId === "lightning") {
    return prefix + entry.label + " • DMG " + stats.damage + " • RNG " + stats.range + " • MANA " + stats.manaCost + " • CD " + stats.cooldown + "s";
  }
  if (spellId === "heal") {
    return prefix + entry.label + " • +" + stats.healAmount + " HP • MANA " + stats.manaCost + " • CD " + stats.cooldown + "s";
  }
  if (spellId === "shield") {
    return prefix + entry.label + " • -" + Math.round(stats.damageReduction * 100) + "% DMG (" + stats.duration + "s) • MANA " + stats.manaCost + " • CD " + stats.cooldown + "s";
  }
  if (spellId === "dash") {
    return prefix + entry.label + " • SPD " + stats.dashSpeed + " (" + stats.duration + "s) • MANA " + stats.manaCost + " • CD " + stats.cooldown + "s";
  }
  return prefix + entry.label;
}

export function setActiveSpell(spellId, silent) {
  const entry = SPELL_CATALOG[spellId];
  if (!entry) return false;
  if (!isSpellUnlocked(spellId)) {
    const desc = entry.storyUnlock ? entry.storyUnlock.description : "Unlocked in later chapters.";
    if (!silent) {
      SoundFX.spellFail();
      showCombatToast("Locked! " + desc, 2.2);
    }
    return false;
  }
  gameState.activeSpell = spellId;
  if (!silent) {
    SoundFX.uiClick();
    showCombatToast("Spell: " + entry.label + " [X to Cast]", 1.1);
  }
  return true;
}

export function cycleActiveSpell(step) {
  const list = VALID_SPELL_IDS.filter(function (id) { return isSpellUnlocked(id); });
  if (list.length === 0) return false;
  const idx = list.indexOf(gameState.activeSpell);
  const delta = step < 0 ? -1 : 1;
  const nextIdx = (idx === -1 ? 0 : (idx + delta + list.length) % list.length);
  return setActiveSpell(list[nextIdx], false);
}

export function ensureSpellShieldVisual(group, currentMesh) {
  if (!group) return null;
  if (currentMesh) return currentMesh;
  const shieldGeo = new THREE.IcosahedronGeometry(1.18, 1);
  const shieldMat = new THREE.MeshBasicMaterial({
    color: 0x5cc8ff,
    wireframe: false,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const mesh = new THREE.Mesh(shieldGeo, shieldMat);
  mesh.position.y = 1.05;

  const wireGeo = new THREE.IcosahedronGeometry(1.2, 1);
  const wireMat = new THREE.MeshBasicMaterial({
    color: 0x9ef4ff,
    wireframe: true,
    transparent: true,
    opacity: 0.45,
    depthWrite: false
  });
  const wire = new THREE.Mesh(wireGeo, wireMat);
  mesh.add(wire);
  mesh.visible = false;
  group.add(mesh);
  return mesh;
}

export function playSpellSound(spellId) {
  if (spellId === "fireball") SoundFX.spellFireball();
  else if (spellId === "freeze") SoundFX.spellFreeze();
  else if (spellId === "lightning") SoundFX.spellLightning();
  else if (spellId === "heal") SoundFX.spellHeal();
  else if (spellId === "shield") SoundFX.spellShield();
  else if (spellId === "dash") SoundFX.spellDash();
}

export function spawnFireballExplosionVFX(pos, radius) {
  if (!refs.scene) return;
  const r = Math.max(2.0, Number(radius) || 3.4);

  const orbGeo = new THREE.SphereGeometry(0.65, 14, 12);
  const orbMat = new THREE.MeshBasicMaterial({
    color: 0xff7b29,
    transparent: true,
    opacity: 0.85,
    depthWrite: false
  });
  const orb = new THREE.Mesh(orbGeo, orbMat);
  orb.position.copy(pos);
  refs.scene.add(orb);
  refs.spellEffects.push({
    kind: "expand_orb",
    mesh: orb,
    life: 0,
    maxLife: 0.38,
    maxScale: r * 1.45,
    startOpacity: 0.85
  });

  const ringGeo = new THREE.RingGeometry(0.4, 0.85, 24);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffcf55,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
    depthWrite: false
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(pos.x, getTerrainHeight(pos.x, pos.z) + 0.14, pos.z);
  refs.scene.add(ring);
  refs.spellEffects.push({
    kind: "expand_ring",
    mesh: ring,
    life: 0,
    maxLife: 0.42,
    maxScale: r * 1.5,
    startOpacity: 0.85
  });

  SoundFX.spellFireballImpact();
  spawnImpactSparks(pos, 0xff6b24, 24);
  spawnImpactSparks(pos, 0xffdd55, 12);
  triggerCameraShake(0.24, 0.2);
}

export function spawnFireballProjectile(originPos, velocity, isRemoteVisual, scaledStats) {
  if (!refs.scene) return;
  if (refs.spellProjectiles.length >= 24) {
    const oldest = refs.spellProjectiles.shift();
    if (oldest && oldest.mesh) refs.scene.remove(oldest.mesh);
  }

  const grp = new THREE.Group();
  const coreGeo = new THREE.SphereGeometry(0.26, 12, 10);
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xffe07d });
  const core = new THREE.Mesh(coreGeo, coreMat);
  grp.add(core);

  const haloGeo = new THREE.SphereGeometry(0.42, 12, 10);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xff5a1f,
    transparent: true,
    opacity: 0.55,
    depthWrite: false
  });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  grp.add(halo);

  grp.position.copy(originPos);
  refs.scene.add(grp);

  refs.spellProjectiles.push({
    kind: "fireball",
    mesh: grp,
    pos: originPos.clone(),
    vel: velocity.clone(),
    originPos: originPos.clone(),
    isRemoteVisual: Boolean(isRemoteVisual),
    stats: scaledStats || getScaledSpellStats("fireball", 1),
    trailTimer: 0,
    life: 0
  });
}

export function spawnFreezeNovaVFX(originPos, radius) {
  if (!refs.scene) return;
  const r = Math.max(3.5, Number(radius) || 6.2);
  const groundY = getTerrainHeight(originPos.x, originPos.z);

  const ringGeo = new THREE.RingGeometry(0.6, 1.15, 28);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x7ef7ff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
    depthWrite: false
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(originPos.x, Math.max(originPos.y, groundY) + 0.16, originPos.z);
  refs.scene.add(ring);
  refs.spellEffects.push({
    kind: "expand_ring",
    mesh: ring,
    life: 0,
    maxLife: 0.52,
    maxScale: r * 0.95,
    startOpacity: 0.9
  });

  // Ring of crystalline ice spikes
  const shardCount = 8;
  for (let i = 0; i < shardCount; i++) {
    const ang = (i / shardCount) * Math.PI * 2;
    const dist = r * 0.45;
    const sx = originPos.x + Math.cos(ang) * dist;
    const sz = originPos.z + Math.sin(ang) * dist;
    const sy = getTerrainHeight(sx, sz);
    const shardGeo = new THREE.ConeGeometry(0.24, 1.35, 5);
    const shardMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0x9ef9ff : 0x56d8ff,
      transparent: true,
      opacity: 0.88
    });
    const shard = new THREE.Mesh(shardGeo, shardMat);
    shard.position.set(sx, sy + 0.55, sz);
    shard.rotation.z = Math.cos(ang) * 0.22;
    shard.rotation.x = -Math.sin(ang) * 0.22;
    refs.scene.add(shard);
    refs.spellEffects.push({
      kind: "fade_mesh",
      mesh: shard,
      life: 0,
      maxLife: 0.75,
      startOpacity: 0.88
    });
  }

  SoundFX.spellFreeze();
  spawnImpactSparks(new THREE.Vector3(originPos.x, originPos.y + 0.8, originPos.z), 0x8ef9ff, 22);
}

export function spawnLightningStrikeVFX(strikePos) {
  if (!refs.scene) return;
  const boltGroup = new THREE.Group();
  const boltMat = new THREE.MeshBasicMaterial({
    color: 0xfff3a8,
    transparent: true,
    opacity: 0.98
  });

  const segments = 6;
  const skyHeight = 26;
  let curX = strikePos.x;
  let curY = strikePos.y + skyHeight;
  let curZ = strikePos.z;
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < segments; i++) {
    const t = (i + 1) / segments;
    const nextX = i === segments - 1 ? strikePos.x : strikePos.x + (Math.random() - 0.5) * 2.4;
    const nextY = strikePos.y + skyHeight * (1 - t);
    const nextZ = i === segments - 1 ? strikePos.z : strikePos.z + (Math.random() - 0.5) * 2.4;

    const startVec = new THREE.Vector3(curX, curY, curZ);
    const endVec = new THREE.Vector3(nextX, nextY, nextZ);
    const segVec = new THREE.Vector3().subVectors(endVec, startVec);
    const len = segVec.length();

    const segGeo = new THREE.CylinderGeometry(0.11, 0.16, len, 6);
    const segMesh = new THREE.Mesh(segGeo, boltMat.clone());
    segMesh.position.copy(startVec).addScaledVector(segVec, 0.5);
    segMesh.quaternion.setFromUnitVectors(up, segVec.clone().normalize());
    boltGroup.add(segMesh);

    curX = nextX;
    curY = nextY;
    curZ = nextZ;
  }

  refs.scene.add(boltGroup);
  refs.spellEffects.push({
    kind: "lightning_bolt",
    mesh: boltGroup,
    life: 0,
    maxLife: 0.34,
    startOpacity: 0.98
  });

  const impactRingGeo = new THREE.RingGeometry(0.4, 0.9, 24);
  const impactRingMat = new THREE.MeshBasicMaterial({
    color: 0xffe46b,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
    depthWrite: false
  });
  const impactRing = new THREE.Mesh(impactRingGeo, impactRingMat);
  impactRing.rotation.x = -Math.PI / 2;
  impactRing.position.set(strikePos.x, strikePos.y + 0.14, strikePos.z);
  refs.scene.add(impactRing);
  refs.spellEffects.push({
    kind: "expand_ring",
    mesh: impactRing,
    life: 0,
    maxLife: 0.4,
    maxScale: 4.0,
    startOpacity: 0.92
  });

  SoundFX.spellLightning();
  spawnImpactSparks(new THREE.Vector3(strikePos.x, strikePos.y + 0.8, strikePos.z), 0xffe875, 26);
  spawnImpactSparks(new THREE.Vector3(strikePos.x, strikePos.y + 0.8, strikePos.z), 0x8ef2ff, 12);
  triggerCameraShake(0.28, 0.22);
}

export function spawnHealVFX(pos) {
  if (!refs.scene) return;
  const ringGeo = new THREE.TorusGeometry(0.85, 0.07, 8, 24);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x62ff9e,
    transparent: true,
    opacity: 0.9,
    depthWrite: false
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(pos.x, pos.y + 0.25, pos.z);
  refs.scene.add(ring);
  refs.spellEffects.push({
    kind: "rise_ring",
    mesh: ring,
    life: 0,
    maxLife: 0.72,
    startOpacity: 0.9
  });

  SoundFX.spellHeal();
  spawnImpactSparks(new THREE.Vector3(pos.x, pos.y + 1.1, pos.z), 0x6bffa8, 22);
  spawnImpactSparks(new THREE.Vector3(pos.x, pos.y + 1.3, pos.z), 0xffe985, 10);
}

export function spawnWindDashVFX(pos, dir) {
  if (!refs.scene) return;
  const forward = dir && dir.lengthSq() > 0.001 ? dir.clone().normalize() : new THREE.Vector3(0, 0, 1);
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < 3; i++) {
    const ringGeo = new THREE.TorusGeometry(0.65 + i * 0.16, 0.045, 6, 18);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xc2fff0,
      transparent: true,
      opacity: 0.82 - i * 0.15,
      depthWrite: false
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(
      pos.x - forward.x * (i * 0.7),
      pos.y + 0.95,
      pos.z - forward.z * (i * 0.7)
    );
    ring.quaternion.setFromUnitVectors(up, forward);
    ring.rotateX(Math.PI / 2);
    refs.scene.add(ring);
    refs.spellEffects.push({
      kind: "expand_wind",
      mesh: ring,
      life: 0,
      maxLife: 0.36 + i * 0.06,
      maxScale: 1.9,
      startOpacity: 0.82 - i * 0.15
    });
  }

  SoundFX.spellDash();
  spawnDustPuff(pos);
  spawnImpactSparks(new THREE.Vector3(pos.x, pos.y + 0.9, pos.z), 0xc2fff0, 14);
}

function findLightningStrikeTarget(stats) {
  const maxRange = stats.range || 38;
  const rayOrigin = refs.camera ? refs.camera.position.clone() : refs.playerGroup.position.clone();
  const rayDir = new THREE.Vector3();
  if (refs.camera) {
    refs.camera.getWorldDirection(rayDir);
  } else {
    rayDir.set(Math.sin(refs.playerGroup.rotation.y), -0.1, Math.cos(refs.playerGroup.rotation.y)).normalize();
  }

  const pPos = refs.playerGroup.position;
  let bestTarget = null;
  let bestDist = Infinity;

  function considerCandidate(pos, heightOffset) {
    const fromPlayer = pos.distanceTo(pPos);
    if (fromPlayer > maxRange) return;
    const center = new THREE.Vector3(pos.x, pos.y + heightOffset, pos.z);
    const toCand = center.clone().sub(rayOrigin);
    const proj = toCand.dot(rayDir);
    if (proj < 1.0) return;
    const perpDist = Math.sqrt(Math.max(0, toCand.lengthSq() - proj * proj));
    if (perpDist <= 4.2 && fromPlayer < bestDist) {
      bestDist = fromPlayer;
      bestTarget = new THREE.Vector3(pos.x, getTerrainHeight(pos.x, pos.z), pos.z);
    }
  }

  for (let i = 0; i < refs.enemies.length; i++) {
    const en = refs.enemies[i];
    if (en.state === "DEAD") continue;
    considerCandidate(en.group.position, en.headOffsetY * 0.6);
  }
  if (refs.mp && refs.mp.isActive()) {
    const mpTargets = refs.mp.getTargets();
    for (let t = 0; t < mpTargets.length; t++) {
      considerCandidate(mpTargets[t].group.position, 1.0);
    }
  }
  if (bestTarget) return bestTarget;

  // Fall back along camera aim point clamped within spell range
  const aimPt = getCameraAimPoint();
  const offset = new THREE.Vector3(aimPt.x - pPos.x, 0, aimPt.z - pPos.z);
  const lenXZ = offset.length();
  const clampedDist = Math.min(maxRange, Math.max(6.0, lenXZ));
  const dirXZ = lenXZ > 0.01
    ? offset.divideScalar(lenXZ)
    : new THREE.Vector3(-Math.sin(camState.yaw), 0, -Math.cos(camState.yaw)).normalize();

  const sx = Math.max(-CONFIG.playableRadius + 3, Math.min(CONFIG.playableRadius - 3, pPos.x + dirXZ.x * clampedDist));
  const sz = Math.max(-CONFIG.playableRadius + 3, Math.min(CONFIG.playableRadius - 3, pPos.z + dirXZ.z * clampedDist));
  return new THREE.Vector3(sx, getTerrainHeight(sx, sz), sz);
}

function applyPveSpellEffect(spellId, stats, castOrigin, shootDir, strikePos) {
  if (spellId === "fireball") {
    const vel = shootDir.clone().multiplyScalar(stats.speed || 28);
    spawnFireballProjectile(castOrigin, vel, false, stats);
    SoundFX.spellFireball();
    return;
  }

  if (spellId === "freeze") {
    const pPos = refs.playerGroup.position;
    spawnFreezeNovaVFX(pPos, stats.radius);
    let frozenCount = 0;
    for (let i = 0; i < refs.enemies.length; i++) {
      const en = refs.enemies[i];
      if (en.state === "DEAD") continue;
      const dist = Math.hypot(en.group.position.x - pPos.x, en.group.position.z - pPos.z);
      if (dist <= stats.radius && Math.abs(en.group.position.y - pPos.y) <= 4.5) {
        en.frozenTimer = Math.max(en.frozenTimer || 0, stats.freezeDuration);
        if (en.state === "ATTACK_WINDUP") {
          en.state = "CHASE";
          en.isSlamWindup = false;
        }
        damageEnemy(en, stats.damage, false, pPos, false);
        frozenCount++;
      }
    }
    showCombatToast(frozenCount > 0 ? ("ICE FREEZE! Froze " + frozenCount + " foe" + (frozenCount > 1 ? "s" : "")) : "ICE FREEZE!", 1.4);
    return;
  }

  if (spellId === "lightning") {
    const sPos = strikePos || findLightningStrikeTarget(stats);
    spawnLightningStrikeVFX(sPos);
    let hitCount = 0;
    for (let i = 0; i < refs.enemies.length; i++) {
      const en = refs.enemies[i];
      if (en.state === "DEAD") continue;
      const dist = Math.hypot(en.group.position.x - sPos.x, en.group.position.z - sPos.z);
      if (dist <= stats.radius && Math.abs(en.group.position.y - sPos.y) <= 6.5) {
        damageEnemy(en, stats.damage, true, sPos, false);
        hitCount++;
      }
    }
    showCombatToast(hitCount > 0 ? ("LIGHTNING STRIKE! -" + stats.damage + " DMG") : "LIGHTNING STRIKE!", 1.4);
    return;
  }

  if (spellId === "heal") {
    if (!refs.mp || !refs.mp.isActive()) {
      gameState.health = Math.min(CONFIG.maxHealth, gameState.health + stats.healAmount);
    }
    spawnHealVFX(refs.playerGroup.position);
    showCombatToast("HEALING! +" + stats.healAmount + " HP", 1.5);
    return;
  }

  if (spellId === "shield") {
    gameState.shieldTimer = stats.duration;
    gameState.shieldReduction = stats.damageReduction;
    refs.playerShieldMesh = ensureSpellShieldVisual(refs.playerGroup, refs.playerShieldMesh);
    if (refs.playerShieldMesh) refs.playerShieldMesh.visible = true;
    SoundFX.spellShield();
    spawnImpactSparks(refs.playerGroup.position.clone().add(new THREE.Vector3(0, 1.1, 0)), 0x6be8ff, 18);
    showCombatToast("ARCANE SHIELD! (-" + Math.round(stats.damageReduction * 100) + "% DMG for " + stats.duration + "s)", 1.7);
    return;
  }

  if (spellId === "dash") {
    if (gameState.isMounted || gameState.isInChariot || gameState.isOnBird) {
      showCombatToast("Dismount to Wind Dash on foot!", 1.3);
      return;
    }
    const moveVec = getMoveInputVector();
    const dashDir = moveVec || new THREE.Vector3(-Math.sin(camState.yaw), 0, -Math.cos(camState.yaw)).normalize();
    refs.playerGroup.rotation.y = Math.atan2(dashDir.x, dashDir.z);
    gameState.windDashDir = dashDir.clone();
    gameState.windDashSpeed = stats.dashSpeed || 26;
    gameState.windDashTimer = stats.duration || 0.36;
    spawnWindDashVFX(refs.playerGroup.position, dashDir);
    showCombatToast("WIND DASH!", 1.0);
  }
}

export function tryCastSpell(spellOverride) {
  if (gameState.isDead || gameState.isRolling || isModalOpen()) return false;
  const ownedSpells = (gameState.ownership && Array.isArray(gameState.ownership.spells)) ? gameState.ownership.spells : [];
  if (!spellOverride && (!gameState.activeSpell || ownedSpells.length === 0)) {
    SoundFX.spellFail();
    showCombatToast("No spells unlocked yet! Clear Chapter 1 to earn free Healing magic.", 2.0);
    return false;
  }
  const spellId = spellOverride || gameState.activeSpell || "fireball";
  const entry = getCatalogEntry("spell", spellId);
  if (!entry) return false;

  if (!isSpellUnlocked(spellId)) {
    SoundFX.spellFail();
    showCombatToast("Spell Locked! " + (entry.storyUnlock ? entry.storyUnlock.description : ""), 2.0);
    return false;
  }

  const cdLeft = (gameState.spellCooldowns && gameState.spellCooldowns[spellId]) || 0;
  if (cdLeft > 0.05) {
    SoundFX.spellFail();
    showCombatToast(entry.label + " ready in " + cdLeft.toFixed(1) + "s", 1.1);
    return false;
  }

  const stats = getScaledSpellStats(spellId, getSpellLevel(spellId));
  if (!stats) return false;

  if (spellId === "heal" && gameState.health >= CONFIG.maxHealth - 0.5) {
    showCombatToast("Health is already full!", 1.1);
    return false;
  }

  if (spellId === "dash" && (gameState.isMounted || gameState.isInChariot || gameState.isOnBird)) {
    showCombatToast("Dismount [G] to use Wind Dash!", 1.3);
    return false;
  }

  if (gameState.mana < stats.manaCost) {
    gameState.lowManaFlashTimer = 0.45;
    SoundFX.spellFail();
    showCombatToast("Low Mana (" + Math.floor(gameState.mana) + "/" + stats.manaCost + ")", 1.2);
    return false;
  }

  const pPos = refs.playerGroup.position;
  refs.playerGroup.rotation.y = Math.atan2(-Math.sin(camState.yaw), -Math.cos(camState.yaw));
  const forward = new THREE.Vector3(Math.sin(refs.playerGroup.rotation.y), 0, Math.cos(refs.playerGroup.rotation.y));
  const castOrigin = new THREE.Vector3(
    pPos.x + forward.x * 0.75,
    pPos.y + 1.48,
    pPos.z + forward.z * 0.75
  );
  const aimPt = getCameraAimPoint();
  const shootDir = aimPt.clone().sub(castOrigin).normalize();
  const strikePos = spellId === "lightning" ? findLightningStrikeTarget(stats) : pPos.clone();

  if (refs.mp && refs.mp.isActive() && refs.mp.onSpellCast) {
    // Multiplayer: server validates ownership, mana, cooldown & applies PvP/buff damage
    refs.mp.onSpellCast({
      spellId: spellId,
      ox: castOrigin.x,
      oy: castOrigin.y,
      oz: castOrigin.z,
      dirX: shootDir.x,
      dirY: shootDir.y,
      dirZ: shootDir.z,
      sx: strikePos.x,
      sy: strikePos.y,
      sz: strikePos.z
    }, function (res) {
      if (!res || !res.ok) {
        if (res && typeof res.mana === "number") gameState.mana = res.mana;
        if (res && res.spellCooldowns) {
          for (const k in res.spellCooldowns) {
            gameState.spellCooldowns[k] = Math.max(0, (Number(res.spellCooldowns[k]) || 0) / 1000);
          }
        }
        SoundFX.spellFail();
        if (res && res.reason === "no_mana") gameState.lowManaFlashTimer = 0.45;
        showCombatToast((res && res.error) || "Cannot cast " + entry.label + "!", 1.3);
        return;
      }

      if (typeof res.mana === "number") gameState.mana = res.mana;
      gameState.manaRegenTimer = CONFIG.manaRegenDelay;
      gameState.spellCooldowns[spellId] = (Number(res.cooldownMs) || stats.cooldownMs) / 1000;
      applyPveSpellEffect(spellId, stats, castOrigin, shootDir, strikePos);
    });
    return true;
  }

  // Solo Mode execution
  gameState.mana = Math.max(0, gameState.mana - stats.manaCost);
  gameState.manaRegenTimer = CONFIG.manaRegenDelay;
  gameState.spellCooldowns[spellId] = stats.cooldown;
  applyPveSpellEffect(spellId, stats, castOrigin, shootDir, strikePos);
  return true;
}

export function clearMagicEffects() {
  if (refs.scene) {
    for (let i = 0; i < refs.spellProjectiles.length; i++) {
      if (refs.spellProjectiles[i].mesh) refs.scene.remove(refs.spellProjectiles[i].mesh);
    }
    for (let i = 0; i < refs.spellEffects.length; i++) {
      if (refs.spellEffects[i].mesh) refs.scene.remove(refs.spellEffects[i].mesh);
    }
  }
  refs.spellProjectiles = [];
  refs.spellEffects = [];
  if (refs.playerShieldMesh) refs.playerShieldMesh.visible = false;
  gameState.shieldTimer = 0;
  gameState.shieldReduction = 0;
  gameState.windDashTimer = 0;
  gameState.windDashDir = null;
  gameState.frozenSlowTimer = 0;
  gameState.mana = CONFIG.maxMana;
  gameState.manaRegenTimer = 0;
  gameState.lowManaFlashTimer = 0;
  for (let i = 0; i < VALID_SPELL_IDS.length; i++) {
    gameState.spellCooldowns[VALID_SPELL_IDS[i]] = 0;
  }
}

export function tryCastHiddenSpell() {
  if (gameState.isDead || isModalOpen()) return false;
  const hsId = gameState.activeHiddenSpell;
  const hs = hsId ? HIDDEN_SPELLS[hsId] : null;
  const owned = gameState.discoveries && Array.isArray(gameState.discoveries.spells)
    ? gameState.discoveries.spells
    : [];
  if (!hs || !owned.includes(hsId)) {
    showCombatToast("No Hidden Spell attuned! Open Collection Book [I] after finding one.", 1.7);
    return false;
  }
  if ((gameState.hiddenSpellCooldown || 0) > 0) {
    showCombatToast("Hidden Spell cooling down (" + gameState.hiddenSpellCooldown.toFixed(1) + "s)", 1.0);
    return false;
  }
  if (gameState.mana < hs.stats.manaCost) {
    gameState.lowManaFlashTimer = 0.4;
    SoundFX.spellFail();
    showCombatToast("Need " + hs.stats.manaCost + " Mana for " + hs.label + "!", 1.3);
    return false;
  }
  if (!refs.playerGroup) return false;

  gameState.mana -= hs.stats.manaCost;
  gameState.manaRegenTimer = 0.7;
  gameState.hiddenSpellCooldown = hs.stats.cooldown;

  const pPos = refs.playerGroup.position;
  const dmgMult = getOathDamageMult();
  const s = hs.stats;
  const forward = new THREE.Vector3(Math.sin(refs.playerGroup.rotation.y), 0, Math.cos(refs.playerGroup.rotation.y));
  const impactCenter = pPos.clone().addScaledVector(forward, s.range ? Math.min(12, s.range * 0.45) : 0);

  SoundFX.bossSlam();
  triggerCameraShake(0.28, 0.22);
  spawnImpactSparks(impactCenter.clone().add(new THREE.Vector3(0, 1.0, 0)), hs.colorHex, 32);
  tryDamageBreakableWalls(impactCenter, s.radius || 5, true);

  if (s.healAmount) {
    gameState.health = Math.min(CONFIG.maxHealth, gameState.health + s.healAmount);
  }
  if (s.staminaRestore) {
    gameState.stamina = Math.min(CONFIG.maxStamina, gameState.stamina + s.staminaRestore);
  }
  if (hsId === "chronos_ward") {
    gameState.shieldTimer = Math.max(gameState.shieldTimer || 0, s.duration || 6.5);
    gameState.shieldReduction = Math.max(gameState.shieldReduction || 0, s.damageReduction || 0.8);
    showCombatToast(hs.label + "! (+55 HP, -80% DMG Ward)", 1.8);
    return true;
  }

  const dmg = Math.round((s.damage || 70) * (s.burstCount || 1) * dmgMult);
  const rad = s.radius || 7.0;
  let hits = 0;
  for (let i = 0; i < (refs.enemies || []).length; i++) {
    const en = refs.enemies[i];
    if (!en || en.state === "DEAD" || en.ambushDormant) continue;
    const dist = Math.hypot(en.group.position.x - impactCenter.x, en.group.position.z - impactCenter.z);
    if (dist <= rad + (en.radius || 0.7)) {
      hits++;
      if (s.freezeDuration) en.frozenTimer = Math.max(en.frozenTimer || 0, s.freezeDuration);
      if (hsId === "void_singularity") {
        en.group.position.x += (impactCenter.x - en.group.position.x) * 0.45;
        en.group.position.z += (impactCenter.z - en.group.position.z) * 0.45;
      }
      damageEnemy(en, dmg, true, pPos, false);
    }
  }
  showCombatToast(hs.label + "! (" + hits + " Foes Hit)", 1.6);
  return true;
}

function explodeFireballAt(proj, impactPos) {
  const stats = proj.stats || getScaledSpellStats("fireball", 1);
  spawnFireballExplosionVFX(impactPos, stats.radius);
  tryDamageBreakableWalls(impactPos, stats.radius + 1.5, true);

  if (refs.activeDungeon && refs.activeDungeon.webPatches) {
    for (let w = 0; w < refs.activeDungeon.webPatches.length; w++) {
      const wp = refs.activeDungeon.webPatches[w];
      if (wp.suppressedTimer <= 0 && Math.hypot(wp.x - impactPos.x, wp.z - impactPos.z) <= stats.radius + wp.radius) {
        wp.suppressedTimer = 14.0;
        if (wp.mesh) wp.mesh.visible = false;
      }
    }
  }

  if (!proj.isRemoteVisual) {
    // Damage all nearby living enemies in blast radius
    const fbDmg = Math.round(stats.damage * getOathDamageMult());
    for (let i = 0; i < refs.enemies.length; i++) {
      const en = refs.enemies[i];
      if (en.state === "DEAD") continue;
      const d = Math.hypot(en.group.position.x - impactPos.x, en.group.position.z - impactPos.z);
      if (d <= stats.radius + en.radius) {
        damageEnemy(en, fbDmg, true, impactPos, false);
      }
    }
    if (refs.mp && refs.mp.isActive() && refs.mp.onSpellImpact) {
      refs.mp.onSpellImpact("fireball", impactPos);
    }
  }
}

export function updateMagic(dt) {
  // 1. Mana regeneration & cooldown decay
  if (!gameState.isDead && gameState.screenMode === "playing") {
    if (gameState.manaRegenTimer > 0) {
      gameState.manaRegenTimer = Math.max(0, gameState.manaRegenTimer - dt);
    } else if (gameState.mana < CONFIG.maxMana) {
      gameState.mana = Math.min(CONFIG.maxMana, gameState.mana + CONFIG.manaRegenRate * getOathRegenMult() * dt);
    }
  }

  if (gameState.lowManaFlashTimer > 0) {
    gameState.lowManaFlashTimer = Math.max(0, gameState.lowManaFlashTimer - dt);
  }
  if (gameState.frozenSlowTimer > 0) {
    gameState.frozenSlowTimer = Math.max(0, gameState.frozenSlowTimer - dt);
  }
  if (gameState.hiddenSpellCooldown > 0) {
    gameState.hiddenSpellCooldown = Math.max(0, gameState.hiddenSpellCooldown - dt);
  }

  for (let i = 0; i < VALID_SPELL_IDS.length; i++) {
    const id = VALID_SPELL_IDS[i];
    if (gameState.spellCooldowns[id] > 0) {
      gameState.spellCooldowns[id] = Math.max(0, gameState.spellCooldowns[id] - dt);
    }
  }

  // 2. Active Arcane Shield aura
  if (gameState.shieldTimer > 0 && !gameState.isDead) {
    gameState.shieldTimer = Math.max(0, gameState.shieldTimer - dt);
    if (refs.playerShieldMesh) {
      refs.playerShieldMesh.visible = true;
      refs.playerShieldMesh.rotation.y += dt * 1.4;
      refs.playerShieldMesh.rotation.x += dt * 0.6;
      const pulse = 0.24 + Math.sin(performance.now() * 0.006) * 0.07;
      refs.playerShieldMesh.material.opacity = pulse;
    }
  } else {
    gameState.shieldTimer = 0;
    gameState.shieldReduction = 0;
    if (refs.playerShieldMesh) refs.playerShieldMesh.visible = false;
  }

  // 3. Active Wind Dash movement burst
  if (gameState.windDashTimer > 0 && refs.playerGroup && !gameState.isDead) {
    gameState.windDashTimer = Math.max(0, gameState.windDashTimer - dt);
    const dir = gameState.windDashDir;
    if (dir) {
      const pos = refs.playerGroup.position;
      const prevY = pos.y;
      pos.x += dir.x * gameState.windDashSpeed * dt;
      pos.z += dir.z * gameState.windDashSpeed * dt;
      if (refs.playerParts && refs.playerParts.velocity) {
        const supportY = resolveEntityCollisions(pos, prevY, refs.playerParts.velocity, CONFIG.playerRadius, CONFIG.playerHeight);
        if (pos.y < supportY) pos.y = supportY;
      }
      if (Math.random() < 0.65) spawnDustPuff(pos);
    }
    gameState.actionLabel = "WIND DASH";
    if (gameState.windDashTimer <= 0) {
      gameState.windDashDir = null;
    }
  }

  // 4. Update Fireball projectiles
  for (let i = refs.spellProjectiles.length - 1; i >= 0; i--) {
    const p = refs.spellProjectiles[i];
    p.life += dt;
    p.trailTimer += dt;
    if (p.life > 3.5) {
      if (refs.scene && p.mesh) refs.scene.remove(p.mesh);
      refs.spellProjectiles.splice(i, 1);
      continue;
    }

    const prevPos = p.pos.clone();
    p.vel.y -= (p.stats.gravity || 4.5) * dt;
    p.pos.addScaledVector(p.vel, dt);
    if (p.mesh) {
      p.mesh.position.copy(p.pos);
      p.mesh.rotation.y += dt * 8;
    }
    if (p.trailTimer >= 0.06) {
      p.trailTimer = 0;
      spawnImpactSparks(p.pos, 0xff7b29, 3);
    }

    let impacted = false;

    if (!p.isRemoteVisual) {
      for (let e = 0; e < refs.enemies.length; e++) {
        const en = refs.enemies[e];
        if (en.state === "DEAD") continue;
        const ePos = en.group.position;
        const bodyMid = new THREE.Vector3(
          ePos.x,
          Math.max(ePos.y + 0.3, Math.min(ePos.y + en.headOffsetY, p.pos.y)),
          ePos.z
        );
        const closest = closestPointOnSegment(prevPos, p.pos, bodyMid);
        if (Math.hypot(closest.x - ePos.x, closest.z - ePos.z) <= en.radius + 0.55 &&
            closest.y >= ePos.y - 0.2 && closest.y <= ePos.y + en.height + 0.4) {
          impacted = true;
          break;
        }
      }

      if (!impacted && refs.mp && refs.mp.isActive()) {
        const mpTargets = refs.mp.getTargets();
        for (let t = 0; t < mpTargets.length; t++) {
          const target = mpTargets[t];
          const tPos = target.group.position;
          const bodyMid = new THREE.Vector3(tPos.x, Math.max(tPos.y + 0.3, Math.min(tPos.y + target.height, p.pos.y)), tPos.z);
          const closest = closestPointOnSegment(prevPos, p.pos, bodyMid);
          if (Math.hypot(closest.x - tPos.x, closest.z - tPos.z) <= target.radius + 0.65 &&
              closest.y >= tPos.y - 0.2 && closest.y <= tPos.y + target.height + 0.4) {
            impacted = true;
            break;
          }
        }
      }
    }

    if (!impacted) {
      const cols = getNearbyColliders(p.pos.x, p.pos.z);
      for (let c = 0; c < cols.length; c++) {
        const col = cols[c];
        if (p.pos.y < col.bottomY || p.pos.y > col.topY) continue;
        if (col.type === "cylinder" && Math.hypot(p.pos.x - col.x, p.pos.z - col.z) <= col.radius + 0.3) {
          impacted = true;
          break;
        }
        if (col.type === "box" &&
            p.pos.x >= col.minX - 0.3 && p.pos.x <= col.maxX + 0.3 &&
            p.pos.z >= col.minZ - 0.3 && p.pos.z <= col.maxZ + 0.3) {
          impacted = true;
          break;
        }
      }
    }

    const groundY = getTerrainHeight(p.pos.x, p.pos.z);
    if (!impacted && p.pos.y <= groundY + 0.2) {
      p.pos.y = groundY + 0.2;
      impacted = true;
    }

    if (impacted) {
      explodeFireballAt(p, p.pos.clone());
      if (refs.scene && p.mesh) refs.scene.remove(p.mesh);
      refs.spellProjectiles.splice(i, 1);
    }
  }

  // 5. Animate transient 3D spell effects
  for (let i = refs.spellEffects.length - 1; i >= 0; i--) {
    const fx = refs.spellEffects[i];
    fx.life += dt;
    const t = Math.min(1, fx.life / fx.maxLife);
    if (t >= 1) {
      if (refs.scene && fx.mesh) {
        refs.scene.remove(fx.mesh);
        if (fx.mesh.geometry) fx.mesh.geometry.dispose();
        if (fx.mesh.material) fx.mesh.material.dispose();
        if (fx.mesh.traverse) {
          fx.mesh.traverse(function (ch) {
            if (ch.geometry) ch.geometry.dispose();
            if (ch.material) ch.material.dispose();
          });
        }
      }
      refs.spellEffects.splice(i, 1);
      continue;
    }

    if (fx.kind === "expand_orb" || fx.kind === "expand_ring" || fx.kind === "expand_wind") {
      fx.mesh.scale.setScalar(1 + t * (fx.maxScale || 2.5));
      if (fx.mesh.material) fx.mesh.material.opacity = (fx.startOpacity || 0.85) * (1 - t);
    } else if (fx.kind === "rise_ring") {
      fx.mesh.position.y += dt * 2.2;
      fx.mesh.scale.setScalar(1 + Math.sin(t * Math.PI) * 0.35);
      if (fx.mesh.material) fx.mesh.material.opacity = (fx.startOpacity || 0.9) * (1 - t);
    } else if (fx.kind === "lightning_bolt") {
      fx.mesh.traverse(function (ch) {
        if (ch.material) ch.material.opacity = (fx.startOpacity || 0.98) * (1 - t);
      });
    } else if (fx.kind === "fade_mesh") {
      if (fx.mesh.material) fx.mesh.material.opacity = (fx.startOpacity || 0.88) * (1 - t);
    }
  }
}
