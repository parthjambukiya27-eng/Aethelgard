// ============================================================================
// POOLED WILDLIFE & FAST TRAVEL SYSTEM (/client/js/wildlife.js)
// Reuses a fixed pool of shared-geometry animals & handles Waystone travel.
// ============================================================================
import { CONFIG, GRAPHICS_PRESETS } from "./config.js";
import { gameState, refs } from "./state.js";
import { SoundFX } from "./audio.js";
import { showCombatToast, spawnImpactSparks } from "./effects.js";
import {
  getTerrainHeight,
  getRiverInfo,
  updateWorldStreaming,
  updateSunShadow
} from "./world.js";

const WILDLIFE_POOL_CAPACITY = 22;

let _wildAssets = null;
function getWildlifeAssets() {
  if (_wildAssets) return _wildAssets;
  _wildAssets = {
    box: new THREE.BoxGeometry(1, 1, 1),
    cone: new THREE.ConeGeometry(0.5, 1, 5),
    deerCoat: new THREE.MeshLambertMaterial({ color: 0xa46d3d }),
    boarCoat: new THREE.MeshLambertMaterial({ color: 0x45352d }),
    foxCoat: new THREE.MeshLambertMaterial({ color: 0xd4622b }),
    hawkCoat: new THREE.MeshLambertMaterial({ color: 0x6b4b32 }),
    bellyWhite: new THREE.MeshLambertMaterial({ color: 0xf2e9dc }),
    hornMat: new THREE.MeshLambertMaterial({ color: 0xd8c9a8 })
  };
  return _wildAssets;
}

function buildWildlifeActor(kind) {
  const a = getWildlifeAssets();
  const group = new THREE.Group();
  let leftWing = null;
  let rightWing = null;
  const legs = [];

  if (kind === "hawk") {
    const body = new THREE.Mesh(a.box, a.hawkCoat);
    body.scale.set(0.26, 0.2, 0.72);
    group.add(body);

    const head = new THREE.Mesh(a.box, a.bellyWhite);
    head.position.set(0, 0.06, 0.42);
    head.scale.set(0.18, 0.16, 0.22);
    group.add(head);

    leftWing = new THREE.Group();
    leftWing.position.set(-0.12, 0.05, 0.05);
    const lwMesh = new THREE.Mesh(a.box, a.hawkCoat);
    lwMesh.position.set(-0.55, 0, -0.05);
    lwMesh.scale.set(1.1, 0.04, 0.36);
    leftWing.add(lwMesh);
    group.add(leftWing);

    rightWing = new THREE.Group();
    rightWing.position.set(0.12, 0.05, 0.05);
    const rwMesh = new THREE.Mesh(a.box, a.hawkCoat);
    rwMesh.position.set(0.55, 0, -0.05);
    rwMesh.scale.set(1.1, 0.04, 0.36);
    rightWing.add(rwMesh);
    group.add(rightWing);
  } else {
    const isDeer = kind === "deer";
    const isBoar = kind === "boar";
    const coat = isDeer ? a.deerCoat : (isBoar ? a.boarCoat : a.foxCoat);
    const bodyW = isDeer ? 0.46 : (isBoar ? 0.56 : 0.32);
    const bodyH = isDeer ? 0.48 : (isBoar ? 0.48 : 0.3);
    const bodyL = isDeer ? 1.15 : (isBoar ? 0.95 : 0.78);
    const legH = isDeer ? 0.64 : (isBoar ? 0.38 : 0.34);

    const body = new THREE.Mesh(a.box, coat);
    body.position.y = legH + bodyH * 0.5;
    body.scale.set(bodyW, bodyH, bodyL);
    body.castShadow = true;
    group.add(body);

    const head = new THREE.Mesh(a.box, coat);
    head.position.set(0, legH + bodyH + (isDeer ? 0.38 : 0.08), bodyL * 0.52);
    head.scale.set(bodyW * 0.65, bodyH * 0.62, bodyL * 0.42);
    head.castShadow = true;
    group.add(head);

    if (isDeer) {
      const neck = new THREE.Mesh(a.box, coat);
      neck.position.set(0, legH + bodyH + 0.14, bodyL * 0.4);
      neck.rotation.x = 0.25;
      neck.scale.set(0.2, 0.46, 0.22);
      group.add(neck);

      [-0.1, 0.1].forEach(function (ax) {
        const antler = new THREE.Mesh(a.cone, a.hornMat);
        antler.position.set(ax, legH + bodyH + 0.68, bodyL * 0.5);
        antler.rotation.z = -ax * 2.2;
        antler.scale.set(0.14, 0.42, 0.14);
        group.add(antler);
      });
    } else if (isBoar) {
      [-0.12, 0.12].forEach(function (tx) {
        const tusk = new THREE.Mesh(a.cone, a.hornMat);
        tusk.position.set(tx, legH + bodyH * 0.75, bodyL * 0.78);
        tusk.rotation.x = Math.PI * 0.25;
        tusk.scale.set(0.08, 0.22, 0.08);
        group.add(tusk);
      });
    } else {
      const tail = new THREE.Mesh(a.box, a.bellyWhite);
      tail.position.set(0, legH + bodyH * 0.6, -bodyL * 0.62);
      tail.rotation.x = 0.45;
      tail.scale.set(0.16, 0.16, 0.46);
      group.add(tail);
    }

    const legCoords = [
      [-bodyW * 0.34, legH, bodyL * 0.34],
      [bodyW * 0.34, legH, bodyL * 0.34],
      [-bodyW * 0.34, legH, -bodyL * 0.34],
      [bodyW * 0.34, legH, -bodyL * 0.34]
    ];
    legCoords.forEach(function (lc) {
      const legPivot = new THREE.Group();
      legPivot.position.set(lc[0], lc[1], lc[2]);
      const legMesh = new THREE.Mesh(a.box, coat);
      legMesh.position.y = -legH * 0.5;
      legMesh.scale.set(0.11, legH, 0.11);
      legPivot.add(legMesh);
      group.add(legPivot);
      legs.push(legPivot);
    });
  }

  group.visible = false;
  refs.scene.add(group);

  return {
    kind: kind,
    group: group,
    legs: legs,
    leftWing: leftWing,
    rightWing: rightWing,
    active: false,
    yaw: Math.random() * Math.PI * 2,
    speed: kind === "hawk" ? 9.5 : (kind === "deer" ? 3.2 : 2.2),
    turnTimer: 1.5,
    animTime: Math.random() * 6,
    altitudeOffset: kind === "hawk" ? (15 + Math.random() * 10) : 0
  };
}

export function createWildlifePool() {
  const kinds = ["deer", "deer", "boar", "fox", "hawk"];
  refs.wildlifePool = [];
  for (let i = 0; i < WILDLIFE_POOL_CAPACITY; i++) {
    refs.wildlifePool.push(buildWildlifeActor(kinds[i % kinds.length]));
  }
}

function relocateWildlifeNearPlayer(w) {
  if (!refs.playerGroup) return false;
  const px = refs.playerGroup.position.x;
  const pz = refs.playerGroup.position.z;

  for (let attempt = 0; attempt < 6; attempt++) {
    const ang = Math.random() * Math.PI * 2;
    const dist = 42 + Math.random() * 68;
    const tx = Math.max(-CONFIG.playableRadius + 15, Math.min(CONFIG.playableRadius - 15, px + Math.cos(ang) * dist));
    const tz = Math.max(-CONFIG.playableRadius + 15, Math.min(CONFIG.playableRadius - 15, pz + Math.sin(ang) * dist));

    if (w.kind !== "hawk" && getRiverInfo(tx, tz).dist < 11) {
      continue;
    }

    const ty = getTerrainHeight(tx, tz);
    if (w.kind !== "hawk" && ty > 16) continue;

    w.group.position.set(tx, ty + w.altitudeOffset, tz);
    w.yaw = Math.random() * Math.PI * 2;
    w.group.rotation.y = w.yaw;
    w.turnTimer = 2.0 + Math.random() * 3.0;
    w.active = true;
    w.group.visible = true;
    return true;
  }
  return false;
}

export function updateWildlife(dt) {
  if (!refs.wildlifePool || refs.wildlifePool.length === 0 || !refs.playerGroup) return;
  const preset = GRAPHICS_PRESETS[gameState.graphicsQuality] || GRAPHICS_PRESETS.medium;
  const maxAllowed = preset.wildlifeMax || 16;
  const pPos = refs.playerGroup.position;

  for (let i = 0; i < refs.wildlifePool.length; i++) {
    const w = refs.wildlifePool[i];
    if (i >= maxAllowed) {
      if (w.active) {
        w.active = false;
        w.group.visible = false;
      }
      continue;
    }

    const pos = w.group.position;
    const dx = pos.x - pPos.x;
    const dz = pos.z - pPos.z;
    const distSq = dx * dx + dz * dz;

    if (!w.active || distSq > 138 * 138) {
      relocateWildlifeNearPlayer(w);
      continue;
    }

    if (w.kind === "hawk") {
      w.yaw += dt * 0.35;
      pos.x += Math.sin(w.yaw) * w.speed * dt;
      pos.z += Math.cos(w.yaw) * w.speed * dt;
      const targetY = getTerrainHeight(pos.x, pos.z) + w.altitudeOffset;
      pos.y += (targetY - pos.y) * Math.min(1, dt * 2.5);
      w.group.rotation.y = w.yaw;
      w.animTime += dt * 5.0;
      const flap = Math.sin(w.animTime) * 0.26;
      if (w.leftWing) w.leftWing.rotation.z = flap;
      if (w.rightWing) w.rightWing.rotation.z = -flap;
      continue;
    }

    // Land wildlife flees smoothly if player approaches closely
    let moveSpeed = w.speed;
    if (distSq < 196) {
      w.yaw = Math.atan2(dx, dz);
      moveSpeed = w.speed * 2.3;
    } else {
      w.turnTimer -= dt;
      if (w.turnTimer <= 0) {
        w.turnTimer = 2.0 + Math.random() * 3.5;
        w.yaw += (Math.random() - 0.5) * 2.2;
      }
    }

    const nx = pos.x + Math.sin(w.yaw) * moveSpeed * dt;
    const nz = pos.z + Math.cos(w.yaw) * moveSpeed * dt;

    // Avoid walking straight into rivers or out of bounds
    if (Math.hypot(nx, nz) > CONFIG.playableRadius - 15 || getRiverInfo(nx, nz).dist < 9.5) {
      w.yaw += Math.PI * 0.75;
    } else {
      pos.x = nx;
      pos.z = nz;
      pos.y = getTerrainHeight(nx, nz);
    }

    w.group.rotation.y = w.yaw;
    w.animTime += dt * moveSpeed * 3.2;
    const swing = Math.sin(w.animTime) * 0.55;
    if (w.legs.length === 4) {
      w.legs[0].rotation.x = swing;
      w.legs[3].rotation.x = swing;
      w.legs[1].rotation.x = -swing;
      w.legs[2].rotation.x = -swing;
    }
  }
}

// ============================================================================
// FAST TRAVEL WAYSTONES & TELEPORT
// ============================================================================
export function updateWaystones() {
  if (!refs.waystones || !refs.playerGroup || gameState.isDead) return;
  const px = refs.playerGroup.position.x;
  const pz = refs.playerGroup.position.z;

  for (let i = 0; i < refs.waystones.length; i++) {
    const ws = refs.waystones[i];
    if (ws.discovered) continue;
    const d = Math.hypot(px - ws.x, pz - ws.z);
    if (d <= 14) {
      ws.discovered = true;
      SoundFX.pickup(true);
      showCombatToast("Waystone Discovered: " + ws.name + "! Press [N] to Fast Travel", 2.8);
    }
  }
}

export function renderFastTravelModal() {
  const list = document.getElementById("ft-waystone-list");
  const hint = document.getElementById("ft-status-text");
  if (!list || !refs.waystones) return;

  const px = refs.playerGroup ? refs.playerGroup.position.x : 0;
  const pz = refs.playerGroup ? refs.playerGroup.position.z : 0;
  if (hint) {
    const discCount = refs.waystones.filter(function (w) { return w.discovered; }).length;
    hint.textContent = "Discovered: " + discCount + " / " + refs.waystones.length + " Waystones (All major hubs & visited shrines ready)";
  }

  list.innerHTML = "";
  refs.waystones.forEach(function (ws) {
    const dist = Math.round(Math.hypot(px - ws.x, pz - ws.z));
    const row = document.createElement("div");
    row.className = "inv-item";

    const left = document.createElement("div");
    left.innerHTML =
      '<div class="inv-item-title">' + ws.name + (ws.discovered ? "" : " (Remote)") + "</div>" +
      '<div class="inv-item-sub">' + ws.area + " • Distance: " + dist + "m • (" + ws.x + ", " + -ws.z + ")</div>";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "dlg-btn primary";
    btn.disabled = dist <= 8;
    btn.textContent = dist <= 8 ? "Here" : "Fast Travel";
    btn.addEventListener("click", function () {
      fastTravelTo(ws.id);
    });

    row.appendChild(left);
    row.appendChild(btn);
    list.appendChild(row);
  });
}

export function toggleFastTravelModal(forceOpen) {
  if (gameState.screenMode !== "playing" || gameState.isDead) return;
  const next = typeof forceOpen === "boolean" ? forceOpen : !gameState.fastTravelOpen;
  if (next && gameState.inDungeon) {
    showCombatToast("Exit the dungeon portal before using Fast Travel!", 1.6);
    return;
  }
  gameState.fastTravelOpen = next;
  const overlay = document.getElementById("fast-travel-overlay");
  if (next) {
    gameState.isAiming = false;
    gameState.isBlocking = false;
    if (document.pointerLockElement && document.exitPointerLock) {
      try { document.exitPointerLock(); } catch (_) {}
    }
    renderFastTravelModal();
    if (overlay) overlay.classList.remove("hidden");
  } else {
    if (overlay) overlay.classList.add("hidden");
  }
}

export function fastTravelTo(waystoneId) {
  if (gameState.inDungeon) {
    showCombatToast("Exit the dungeon portal before using Fast Travel!", 1.6);
    return;
  }
  const ws = (refs.waystones || []).find(function (w) { return w.id === waystoneId; });
  if (!ws || !refs.playerGroup) return;

  ws.discovered = true;
  const tx = ws.x + 2.6;
  const tz = ws.z + 2.6;
  const ty = getTerrainHeight(tx, tz);

  if (gameState.isMounted && refs.horseGroup) {
    refs.horseGroup.position.set(tx, ty, tz);
    if (refs.horseParts) refs.horseParts.velocity.set(0, 0, 0);
    refs.playerGroup.position.set(tx, ty + 1.04, tz);
  } else if (gameState.isInChariot && refs.chariotGroup) {
    refs.chariotGroup.position.set(tx, ty, tz);
    if (refs.chariotState) refs.chariotState.speed = 0;
    refs.playerGroup.position.set(tx, ty + 1.0, tz);
  } else if (gameState.isOnBird && refs.birdGroup) {
    refs.birdGroup.position.set(tx, ty + 0.2, tz);
    if (refs.birdState) {
      refs.birdState.isFlying = false;
      refs.birdState.forwardSpeed = 0;
    }
    if (refs.birdParts) refs.birdParts.velocity.set(0, 0, 0);
    refs.playerGroup.position.set(tx, ty + 0.76, tz);
  } else {
    refs.playerGroup.position.set(tx, ty, tz);
  }

  if (refs.playerParts) refs.playerParts.velocity.set(0, 0, 0);
  if (refs.mp && refs.mp.notifyFastTravel) refs.mp.notifyFastTravel();

  toggleFastTravelModal(false);
  updateWorldStreaming(true);
  updateSunShadow();
  refs.minimapTimer = 0;
  SoundFX.questComplete();
  spawnImpactSparks(refs.playerGroup.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x6ef7ff, 22);
  showCombatToast("Fast Traveled to " + ws.name + "!", 2.0);
}

export function setupFastTravelUI() {
  const closeBtn = document.getElementById("ft-close-btn");
  const mapBtn = document.getElementById("minimap-ft-btn");
  const pauseBtn = document.getElementById("pause-ft-btn");
  if (closeBtn) closeBtn.addEventListener("click", function () { toggleFastTravelModal(false); });
  if (mapBtn) mapBtn.addEventListener("click", function (e) {
    e.stopPropagation();
    toggleFastTravelModal();
  });
  if (pauseBtn) pauseBtn.addEventListener("click", function () {
    const pauseOverlay = document.getElementById("pause-overlay");
    if (pauseOverlay) pauseOverlay.classList.add("hidden");
    gameState.screenMode = "playing";
    toggleFastTravelModal(true);
  });
}
