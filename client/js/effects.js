// ============================================================================
// PARTICLES, SLASH ARCS, AMBIENT MOTES, CAMERA SHAKE & COMBAT TOASTS
// ============================================================================
import { GRAPHICS_PRESETS } from "./config.js";
import { gameState, refs } from "./state.js";
import { pulseControllerHaptics } from "./gamepad.js";

export function getParticleScale() {
  const preset = GRAPHICS_PRESETS[gameState.graphicsQuality] || GRAPHICS_PRESETS.medium;
  return preset.particleScale;
}

export function spawnDustPuff(pos) {
  if (!refs.sharedDustGeo) refs.sharedDustGeo = new THREE.SphereGeometry(0.22, 6, 5);
  if (refs.dustParticles.length >= 28) return;
  const mat = new THREE.MeshBasicMaterial({
    color: 0xd9c7a3,
    transparent: true,
    opacity: 0.65
  });
  const puff = new THREE.Mesh(refs.sharedDustGeo, mat);
  puff.position.set(
    pos.x + (Math.random() - 0.5) * 0.45,
    pos.y + 0.18,
    pos.z + (Math.random() - 0.5) * 0.45
  );
  refs.scene.add(puff);
  refs.dustParticles.push({ mesh: puff, life: 0, maxLife: 0.44 });
}

export function spawnImpactSparks(pos, colorHex, count) {
  if (!refs.sharedSparkGeo) refs.sharedSparkGeo = new THREE.OctahedronGeometry(0.085, 0);
  const scaledCount = Math.max(3, Math.round(count * getParticleScale()));
  const room = Math.max(0, 80 - refs.sparkParticles.length);
  const finalCount = Math.min(scaledCount, room);

  for (let i = 0; i < finalCount; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.95
    });
    const spark = new THREE.Mesh(refs.sharedSparkGeo, mat);
    spark.position.copy(pos);
    const angle = Math.random() * Math.PI * 2;
    const speed = 2.5 + Math.random() * 5.8;
    const vel = new THREE.Vector3(
      Math.cos(angle) * speed,
      2.2 + Math.random() * 4.8,
      Math.sin(angle) * speed
    );
    refs.scene.add(spark);
    refs.sparkParticles.push({ mesh: spark, vel: vel, life: 0, maxLife: 0.36 + Math.random() * 0.2 });
  }
}

export function initAmbientMotes() {
  if (!refs.sharedMoteGeo) refs.sharedMoteGeo = new THREE.OctahedronGeometry(0.065, 0);
  const maxMotes = GRAPHICS_PRESETS.high.moteCount;
  for (let i = 0; i < maxMotes; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffe69c,
      transparent: true,
      opacity: 0.55
    });
    const mesh = new THREE.Mesh(refs.sharedMoteGeo, mat);
    mesh.visible = false;
    refs.scene.add(mesh);
    refs.ambientMotes.push({
      mesh: mesh,
      mat: mat,
      rx: (Math.random() - 0.5) * 38,
      ry: 0.6 + Math.random() * 4.5,
      rz: (Math.random() - 0.5) * 38,
      phase: Math.random() * Math.PI * 2
    });
  }
}

export function updateAmbientMotes(dt) {
  if (!refs.playerGroup || refs.ambientMotes.length === 0) return;
  const preset = GRAPHICS_PRESETS[gameState.graphicsQuality] || GRAPHICS_PRESETS.medium;
  const activeCount = preset.moteCount;
  const hr = (gameState.timeOfDay * 24) % 24;
  const isNight = hr < 6 || hr >= 18.5;
  const px = refs.playerGroup.position.x;
  const py = refs.playerGroup.position.y;
  const pz = refs.playerGroup.position.z;

  for (let i = 0; i < refs.ambientMotes.length; i++) {
    const m = refs.ambientMotes[i];
    if (i >= activeCount) {
      if (m.mesh.visible) m.mesh.visible = false;
      continue;
    }
    if (!m.mesh.visible) m.mesh.visible = true;
    m.phase += dt * (isNight ? 2.4 : 1.4);
    m.mesh.position.set(
      px + m.rx + Math.sin(m.phase) * 0.9,
      py + m.ry + Math.cos(m.phase * 1.3) * 0.45,
      pz + m.rz + Math.cos(m.phase * 0.8) * 0.9
    );
    if (isNight) {
      m.mat.color.setHex(0x8fffa8);
      m.mat.opacity = 0.35 + Math.abs(Math.sin(m.phase * 2.2)) * 0.55;
    } else {
      m.mat.color.setHex(0xffeaa8);
      m.mat.opacity = 0.25 + Math.abs(Math.sin(m.phase)) * 0.25;
    }
  }
}

export function spawnSlashArc(pos, yaw, mode) {
  let radius = 1.7;
  let thickness = 0.35;
  let thetaStart = -Math.PI * 0.45;
  let thetaLen = Math.PI * 0.9;
  let color = 0xc9f4ff;
  let tiltX = Math.PI * 0.46;
  let maxLife = 0.2;

  if (mode === "heavy") {
    radius = 2.15;
    color = 0xffb84d;
    tiltX = Math.PI * 0.15;
    maxLife = 0.28;
  } else if (mode === "thrust") {
    radius = 2.8;
    thickness = 0.28;
    thetaStart = -Math.PI * 0.12;
    thetaLen = Math.PI * 0.24;
    color = 0x8ef5ff;
    tiltX = Math.PI * 0.5;
    maxLife = 0.18;
  } else if (mode === "sweep") {
    radius = 3.2;
    thickness = 0.42;
    thetaStart = -Math.PI * 0.65;
    thetaLen = Math.PI * 1.3;
    color = 0xffcf6e;
    tiltX = Math.PI * 0.48;
    maxLife = 0.26;
  } else if (mode === "combo") {
    radius = 1.55;
    thickness = 0.3;
    color = 0x9ef7ff;
    tiltX = Math.PI * 0.36;
    maxLife = 0.16;
  } else if (mode === "spin") {
    radius = 2.45;
    thickness = 0.48;
    thetaStart = 0;
    thetaLen = Math.PI * 2;
    color = 0x6ef7ff;
    tiltX = Math.PI * 0.5;
    maxLife = 0.32;
  } else if (mode === "cleave") {
    radius = 2.1;
    thickness = 0.44;
    thetaStart = -Math.PI * 0.52;
    thetaLen = Math.PI * 1.05;
    color = 0xff934d;
    tiltX = Math.PI * 0.38;
    maxLife = 0.24;
  } else if (mode === "sunder") {
    radius = 2.55;
    thickness = 0.52;
    thetaStart = -Math.PI * 0.6;
    thetaLen = Math.PI * 1.2;
    color = 0xff5a36;
    tiltX = Math.PI * 0.16;
    maxLife = 0.3;
  } else if (mode === "crush") {
    radius = 2.15;
    thickness = 0.48;
    thetaStart = -Math.PI * 0.48;
    thetaLen = Math.PI * 0.96;
    color = 0xffcf5c;
    tiltX = Math.PI * 0.44;
    maxLife = 0.26;
  } else if (mode === "seismic_slam") {
    radius = 3.85;
    thickness = 0.65;
    thetaStart = 0;
    thetaLen = Math.PI * 2;
    color = 0xffb347;
    tiltX = Math.PI * 0.5;
    maxLife = 0.42;
  }

  const arcGeo = new THREE.RingGeometry(radius - thickness, radius, 22, 1, thetaStart, thetaLen);
  const arcMat = new THREE.MeshBasicMaterial({
    color: color,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85
  });
  const arc = new THREE.Mesh(arcGeo, arcMat);
  arc.position.set(pos.x, mode === "seismic_slam" ? pos.y + 0.16 : pos.y + 1.15, pos.z);
  arc.rotation.order = "YXZ";
  arc.rotation.y = yaw - Math.PI / 2;
  arc.rotation.x = tiltX;
  refs.scene.add(arc);
  refs.slashEffects.push({ mesh: arc, life: 0, maxLife: maxLife });
}

export function showCombatToast(text, duration) {
  const toastEl = document.getElementById("combat-toast");
  if (!toastEl) return;
  toastEl.textContent = text;
  toastEl.classList.remove("hidden");
  gameState.toastTimer = duration || 1.6;
}

export function updateEffects(dt) {
  for (let i = refs.dustParticles.length - 1; i >= 0; i--) {
    const p = refs.dustParticles[i];
    p.life += dt;
    const t = p.life / p.maxLife;
    if (t >= 1) {
      refs.scene.remove(p.mesh);
      p.mesh.material.dispose();
      refs.dustParticles.splice(i, 1);
    } else {
      p.mesh.scale.setScalar(1 + t * 1.8);
      p.mesh.position.y += dt * 0.8;
      p.mesh.material.opacity = 0.65 * (1 - t);
    }
  }

  for (let i = refs.sparkParticles.length - 1; i >= 0; i--) {
    const s = refs.sparkParticles[i];
    s.life += dt;
    const t = s.life / s.maxLife;
    if (t >= 1) {
      refs.scene.remove(s.mesh);
      s.mesh.material.dispose();
      refs.sparkParticles.splice(i, 1);
    } else {
      s.vel.y -= 14 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.rotation.x += dt * 9;
      s.mesh.rotation.y += dt * 7;
      s.mesh.scale.setScalar(1 - t * 0.72);
      s.mesh.material.opacity = 0.95 * (1 - t);
    }
  }

  for (let i = refs.slashEffects.length - 1; i >= 0; i--) {
    const sl = refs.slashEffects[i];
    sl.life += dt;
    const t = sl.life / sl.maxLife;
    if (t >= 1) {
      refs.scene.remove(sl.mesh);
      sl.mesh.geometry.dispose();
      sl.mesh.material.dispose();
      refs.slashEffects.splice(i, 1);
    } else {
      sl.mesh.scale.setScalar(1 + t * (sl.expandRate || 0.25));
      sl.mesh.material.opacity = 0.85 * (1 - t);
    }
  }

  if (gameState.hitDirTimer > 0) {
    gameState.hitDirTimer = Math.max(0, gameState.hitDirTimer - dt);
    if (gameState.hitDirTimer === 0) gameState.hitDirSourcePos = null;
  }

  if (refs.floatingDamages && refs.floatingDamages.length > 0 && refs.camera && typeof THREE !== "undefined") {
    const proj = _dmgProjVec || (_dmgProjVec = new THREE.Vector3());
    const w = window.innerWidth;
    const h = window.innerHeight;
    for (let i = refs.floatingDamages.length - 1; i >= 0; i--) {
      const d = refs.floatingDamages[i];
      d.life += dt;
      const t = d.life / d.maxLife;
      if (t >= 1) {
        if (d.el && d.el.parentNode) d.el.parentNode.removeChild(d.el);
        refs.floatingDamages.splice(i, 1);
        continue;
      }
      d.y += d.vy * dt;
      d.vy = Math.max(0.25, d.vy - dt * 1.15);
      proj.set(d.x, d.y, d.z).project(refs.camera);
      if (proj.z > 1) {
        d.el.style.opacity = "0";
        continue;
      }
      const sx = (proj.x * 0.5 + 0.5) * w;
      const sy = (-proj.y * 0.5 + 0.5) * h;
      const popScale = t < 0.14 ? (1.35 - (t / 0.14) * 0.35) : 1.0;
      const alpha = t > 0.5 ? Math.max(0, 1 - (t - 0.5) / 0.5) : 1;
      d.el.style.transform = "translate(-50%, -50%) translate(" + sx.toFixed(1) + "px, " + sy.toFixed(1) + "px) scale(" + popScale.toFixed(3) + ")";
      d.el.style.opacity = alpha.toFixed(3);
    }
  }
}

let _dmgProjVec = null;

export function triggerHitStop(duration) {
  if (gameState.screenMode !== "playing" || gameState.isDead) return;
  const clamped = Math.min(0.06, Math.max(0, duration || 0.04));
  if (clamped > 0) {
    gameState.hitStopTimer = Math.max(gameState.hitStopTimer || 0, clamped);
    pulseControllerHaptics(Math.round(clamped * 1800), 0.35, 0.75);
  }
}

export function triggerDirectionalHit(attackerPos) {
  if (!attackerPos) return;
  gameState.hitDirTimer = 0.65;
  gameState.hitDirSourcePos = { x: attackerPos.x, z: attackerPos.z };
}

export function spawnParryBurst(pos) {
  if (!pos || typeof THREE === "undefined" || !refs.scene) return;
  spawnImpactSparks(pos, 0x7aeaff, 16);
  spawnImpactSparks(pos, 0xffffff, 8);
  const ringGeo = new THREE.RingGeometry(0.18, 0.42, 20);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x8ef2ff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.95
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.copy(pos);
  if (refs.camera) ring.lookAt(refs.camera.position);
  refs.scene.add(ring);
  refs.slashEffects.push({ mesh: ring, life: 0, maxLife: 0.18, expandRate: 2.6 });
}

export function spawnFloatingDamage(worldPos, label, kind) {
  if (gameState.settings && gameState.settings.showDamageNumbers === false) return;
  if (typeof document === "undefined" || !worldPos) return;
  const layer = document.getElementById("floating-damage-layer");
  if (!layer) return;

  if (!refs.floatingDamages) refs.floatingDamages = [];
  if (refs.floatingDamages.length >= 18) {
    const oldest = refs.floatingDamages.shift();
    if (oldest && oldest.el && oldest.el.parentNode) oldest.el.parentNode.removeChild(oldest.el);
  }

  const el = document.createElement("div");
  el.className = "floating-dmg-num dmg-" + (kind || "normal");
  el.textContent = label;
  layer.appendChild(el);

  refs.floatingDamages.push({
    el: el,
    x: worldPos.x + (Math.random() - 0.5) * 0.45,
    y: worldPos.y + 0.15,
    z: worldPos.z + (Math.random() - 0.5) * 0.45,
    vy: kind === "headshot" ? 1.55 : 1.15,
    life: 0,
    maxLife: kind === "headshot" ? 1.05 : 0.82
  });
}

export function clearFloatingDamages() {
  if (!refs.floatingDamages) return;
  for (let i = 0; i < refs.floatingDamages.length; i++) {
    const d = refs.floatingDamages[i];
    if (d && d.el && d.el.parentNode) d.el.parentNode.removeChild(d.el);
  }
  refs.floatingDamages = [];
}

export function triggerCameraShake(strength, duration) {
  if (gameState.settings && gameState.settings.cameraShake === false) return;
  gameState.camShakeStrength = Math.max(gameState.camShakeStrength, strength);
  gameState.camShakeTimer = Math.max(gameState.camShakeTimer, duration);
}
