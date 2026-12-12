// ============================================================================
// HIDDEN WORLD SECRETS, PUZZLES & DISCOVERY ENGINE (/client/js/secrets.js)
// Implements: Breakable cracked walls, ordered torch puzzles, night-only
// bosses, map fragments revealing hidden gates, 3-key chest, & Collection sync.
// ============================================================================
import { gameState, refs } from "./state.js";
import { SoundFX } from "./audio.js";
import { spawnImpactSparks, showCombatToast } from "./effects.js";
import { getTerrainHeight, addBoxCollider, addCylinderCollider, removeColliderFromGrid, isNightTime } from "./world.js";
import { apiUrl, getFetchCredentials } from "./apiConfig.js";
import { authSession } from "./authClient.js";
import { SECRET_DISCOVERY_RULES, HIDDEN_WEAPONS, HIDDEN_SPELLS, getHiddenRelicEntry } from "./hiddenRelics.js";

const secretHooks = {
  onSpawnNightBoss: null,
  onSyncHiddenGates: null,
  onRefreshCollectionUI: null,
  onEquipHiddenStyle: null
};

let nearSecretAction = null;

export function registerSecretHooks(next) {
  if (!next) return;
  if (typeof next.onSpawnNightBoss === "function") secretHooks.onSpawnNightBoss = next.onSpawnNightBoss;
  if (typeof next.onSyncHiddenGates === "function") secretHooks.onSyncHiddenGates = next.onSyncHiddenGates;
  if (typeof next.onRefreshCollectionUI === "function") secretHooks.onRefreshCollectionUI = next.onRefreshCollectionUI;
  if (typeof next.onEquipHiddenStyle === "function") secretHooks.onEquipHiddenStyle = next.onEquipHiddenStyle;
}

export function ensureDiscoveryState() {
  if (!gameState.discoveries || typeof gameState.discoveries !== "object") {
    gameState.discoveries = {
      weapons: [],
      spells: [],
      secretsClaimed: [],
      triVaultKeys: [],
      mapFragments: []
    };
  }
  const d = gameState.discoveries;
  if (!Array.isArray(d.weapons)) d.weapons = [];
  if (!Array.isArray(d.spells)) d.spells = [];
  if (!Array.isArray(d.secretsClaimed)) d.secretsClaimed = [];
  if (!Array.isArray(d.triVaultKeys)) d.triVaultKeys = [];
  if (!Array.isArray(d.mapFragments)) d.mapFragments = [];
  return d;
}

export async function loadDiscoveriesFromServer() {
  ensureDiscoveryState();
  if (!authSession.authenticated || !authSession.dbConnected || typeof fetch !== "function") {
    return gameState.discoveries;
  }
  try {
    const res = await fetch(apiUrl("/api/discoveries"), { credentials: getFetchCredentials() });
    const data = await res.json();
    if (res.ok && data && data.ok && data.discoveries) {
      gameState.discoveries = data.discoveries;
      if (secretHooks.onSyncHiddenGates) secretHooks.onSyncHiddenGates();
      if (secretHooks.onRefreshCollectionUI) secretHooks.onRefreshCollectionUI();
    }
  } catch (_) {}
  return gameState.discoveries;
}

function applyLocalDiscoveryFallback(rule) {
  const d = ensureDiscoveryState();
  (rule.weapons || []).forEach(function (w) { if (!d.weapons.includes(w)) d.weapons.push(w); });
  (rule.spells || []).forEach(function (s) { if (!d.spells.includes(s)) d.spells.push(s); });
  if (!d.secretsClaimed.includes(rule.id)) d.secretsClaimed.push(rule.id);
  if (rule.kind === "tri_key" && rule.keyId && !d.triVaultKeys.includes(rule.keyId)) {
    d.triVaultKeys.push(rule.keyId);
  }
  if (rule.kind === "map_fragment" && rule.fragmentId && !d.mapFragments.includes(rule.fragmentId)) {
    d.mapFragments.push(rule.fragmentId);
  }
  return d;
}

export async function claimSecretDiscovery(secretId, proof) {
  const rule = SECRET_DISCOVERY_RULES[secretId];
  if (!rule) return { ok: false, error: "Unknown secret" };
  ensureDiscoveryState();

  let claimedRes = null;
  if (authSession.authenticated && authSession.dbConnected && typeof fetch === "function") {
    try {
      const res = await fetch(apiUrl("/api/discoveries/claim"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: getFetchCredentials(),
        body: JSON.stringify({ secretId: secretId, proof: proof || {} })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showCombatToast("Discovery rejected: " + (data && data.error ? data.error : "Invalid proof"), 2.2);
        return { ok: false, error: data && data.error };
      }
      gameState.discoveries = data.discoveries;
      claimedRes = data;
    } catch (err) {
      showCombatToast("Network error recording discovery.", 1.8);
      return { ok: false, error: "network" };
    }
  } else {
    // Offline / unauthenticated solo mode preview check mirroring server rule requirements
    if (rule.kind === "tri_chest") {
      const hasAll = rule.requiredKeys.every(function (k) { return gameState.discoveries.triVaultKeys.includes(k); });
      if (!hasAll) {
        showCombatToast("Locked! Need all 3 Vault Keys (Crypt, Spider Cave, Flooded Temple).", 2.2);
        return { ok: false, error: "missing keys" };
      }
    }
    if (rule.kind === "hidden_gate_clear" && !gameState.discoveries.mapFragments.includes(rule.requiresFragment)) {
      showCombatToast("Hidden gate unverified (Map Fragment missing).", 2.0);
      return { ok: false, error: "missing fragment" };
    }
    applyLocalDiscoveryFallback(rule);
    claimedRes = { ok: true, discoveries: gameState.discoveries };
  }

  SoundFX.questComplete();
  const gained = [];
  (rule.weapons || []).forEach(function (w) {
    const e = HIDDEN_WEAPONS[w];
    if (e) gained.push(e.label + " (Hidden Weapon)");
  });
  (rule.spells || []).forEach(function (s) {
    const e = HIDDEN_SPELLS[s];
    if (e) gained.push(e.label + " (Hidden Spell)");
  });
  if (gained.length > 0) {
    showCombatToast("HIDDEN RELIC DISCOVERED: " + gained.join(" + ") + "! Check Collection Book [I]", 3.4);
  } else if (rule.kind === "tri_key") {
    showCombatToast("FOUND " + rule.title + "! (" + gameState.discoveries.triVaultKeys.length + " / 3 Keys)", 2.6);
  } else if (rule.kind === "map_fragment") {
    showCombatToast("MAP FRAGMENT FOUND: " + rule.title + "! A Hidden Gate appeared on your Minimap!", 3.2);
  }

  if (secretHooks.onSyncHiddenGates) secretHooks.onSyncHiddenGates();
  if (secretHooks.onRefreshCollectionUI) secretHooks.onRefreshCollectionUI();
  return claimedRes;
}

function buildChestMesh(x, y, z, colorHex) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x4b2f1d });
  const trimMat = new THREE.MeshLambertMaterial({ color: colorHex || 0xffd54f });
  const glowMat = new THREE.MeshBasicMaterial({ color: colorHex || 0xffd54f });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.72, 0.95), woodMat);
  base.position.y = 0.36;
  grp.add(base);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.25, 1.02), trimMat);
  lid.position.y = 0.84;
  grp.add(lid);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), glowMat);
  gem.position.y = 1.45;
  grp.add(gem);
  return { group: grp, gem: gem };
}

function buildCrackedWallNode(secretId, x, y, z, bw, bh, bd, rewardOffset, rewardColor, scope) {
  const grp = new THREE.Group();
  const wallMat = new THREE.MeshLambertMaterial({ color: 0x3a3430 });
  const crackMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });

  const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), wallMat);
  wallMesh.position.set(x, y + bh / 2, z);
  grp.add(wallMesh);

  // Visible amber hairline fissures & glowing fracture keystone hinting that the wall can be shattered
  for (let i = -1; i <= 1; i++) {
    const fissure = new THREE.Mesh(new THREE.BoxGeometry(bw > bd ? 0.18 : bw + 0.32, bh * 0.72, bd > bw ? 0.18 : bd + 0.32), crackMat);
    fissure.position.set(x + (bw > bd ? i * 1.15 : 0), y + bh * 0.45, z + (bd > bw ? i * 1.15 : 0));
    fissure.rotation.z = i * 0.24;
    grp.add(fissure);
  }
  const sealOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), crackMat);
  sealOrb.position.set(x, y + 1.8, z);
  grp.add(sealOrb);

  const col = addBoxCollider(x, z, bw, bd, y, y + bh, { isDungeonCollider: scope !== "overworld" });
  const rx = x + rewardOffset.x;
  const rz = z + rewardOffset.z;
  const ry = scope === "overworld" ? getTerrainHeight(rx, rz) : y;
  const chest = buildChestMesh(rx, ry, rz, rewardColor || 0xffd24d);
  chest.group.visible = false;
  grp.add(chest.group);

  return {
    secretId: secretId,
    scope: scope,
    group: grp,
    wallMesh: wallMesh,
    x: x,
    y: y,
    z: z,
    collider: col,
    broken: false,
    chestPos: { x: rx, y: ry, z: rz },
    chest: chest,
    claimed: false
  };
}

function buildTorchPuzzleRing(secretId, cx, cz, expectedOrder) {
  const grp = new THREE.Group();
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x3a3732 });
  const unlitMat = new THREE.MeshBasicMaterial({ color: 0x4a4238 });
  const cy = getTerrainHeight(cx, cz);

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 0.85, 8), stoneMat);
  plinth.position.set(cx, cy + 0.425, cz);
  grp.add(plinth);
  addCylinderCollider(cx, cz, 1.2, cy, cy + 1.0);

  const offsets = {
    E: { dx: 5.5, dz: 0 },
    N: { dx: 0, dz: -5.5 },
    W: { dx: -5.5, dz: 0 },
    S: { dx: 0, dz: 5.5 }
  };

  const torches = [];
  ["E", "N", "W", "S"].forEach(function (dir) {
    const tx = cx + offsets[dir].dx;
    const tz = cz + offsets[dir].dz;
    const ty = getTerrainHeight(tx, tz);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.5, 8), stoneMat);
    post.position.set(tx, ty + 0.75, tz);
    grp.add(post);
    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), unlitMat.clone());
    flame.position.set(tx, ty + 1.85, tz);
    grp.add(flame);
    addCylinderCollider(tx, tz, 0.45, ty, ty + 1.8);
    torches.push({ dir: dir, x: tx, y: ty, z: tz, flame: flame, lit: false });
  });

  return {
    secretId: secretId,
    cx: cx,
    cy: cy,
    cz: cz,
    expectedOrder: expectedOrder,
    group: grp,
    torches: torches,
    sequence: [],
    solved: false
  };
}

export function initOverworldSecrets() {
  if (!refs.scene) return;
  const rootGroup = new THREE.Group();

  // 1. Overworld Breakable Cracked Wall Sanctuary (-64, 52) -> Solstice Dawnblade
  const owWall = buildCrackedWallNode(
    "wall_sunken_cellar",
    -64,
    getTerrainHeight(-64, 49),
    49,
    4.6,
    4.2,
    1.1,
    { x: 0, z: 4.0 },
    0xffd24d,
    "overworld"
  );
  rootGroup.add(owWall.group);
  // 3-sided ruined alcove enclosure behind the cracked wall
  const alcoveMat = new THREE.MeshLambertMaterial({ color: 0x2f2b27 });
  [
    { x: -64, z: 56.2, w: 6.4, d: 1.0 },
    { x: -66.8, z: 52.5, w: 1.0, d: 7.4 },
    { x: -61.2, z: 52.5, w: 1.0, d: 7.4 }
  ].forEach(function (wl) {
    const wy = getTerrainHeight(wl.x, wl.z);
    const m = new THREE.Mesh(new THREE.BoxGeometry(wl.w, 4.2, wl.d), alcoveMat);
    m.position.set(wl.x, wy + 2.1, wl.z);
    rootGroup.add(m);
    addBoxCollider(wl.x, wl.z, wl.w, wl.d, wy, wy + 4.2);
  });

  // 2. Two Ordered Torch Sequence Puzzles
  const torchSun = buildTorchPuzzleRing("torch_courtyard_sun", 86, -44, ["E", "N", "W", "S"]);
  rootGroup.add(torchSun.group);
  const torchDesert = buildTorchPuzzleRing("torch_desert_obelisk", 148, 124, ["N", "E", "S", "W"]);
  rootGroup.add(torchDesert.group);

  // 3. Tri-Key Sovereign Vault Chest at (0, 74)
  const ty = getTerrainHeight(0, 74);
  const triChest = buildChestMesh(0, ty, 74, 0x5ef7ea);
  rootGroup.add(triChest.group);
  addCylinderCollider(0, 74, 0.9, ty, ty + 1.4);

  refs.scene.add(rootGroup);
  refs.overworldSecrets = {
    rootGroup: rootGroup,
    breakableWalls: [owWall],
    torchPuzzles: [torchSun, torchDesert],
    triChest: { secretId: "trikey_sovereign_chest", x: 0, y: ty, z: 74, chest: triChest }
  };
  refs.nightBossRefs = { vaelen: null, onyxmaw: null };
}

export function attachDungeonSecrets(active, mapGroup) {
  if (!active || !mapGroup) return;
  const type = active.def && active.def.type;
  const plan = active.plan || null;
  const w = active.rankSpec.size.width;
  const len = active.rankSpec.size.length;
  const halfW = w / 2;
  const halfL = len / 2;
  active.dungeonSecrets = { walls: [], pickups: [] };

  function addPickupNode(secretId, x, y, z, colorHex, label) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.38, 0),
      new THREE.MeshBasicMaterial({ color: colorHex || 0xffd54f })
    );
    orb.position.y = 1.45;
    grp.add(orb);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.75, 16),
      new THREE.MeshBasicMaterial({ color: colorHex || 0xffd54f, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    grp.add(ring);
    mapGroup.add(grp);
    active.dungeonSecrets.pickups.push({
      secretId: secretId,
      label: label,
      x: x,
      y: y,
      z: z,
      mesh: grp,
      orb: orb,
      claimed: false
    });
  }

  const deepSec = plan && plan.deeperIndices && plan.deeperIndices.length > 0
    ? plan.sections[plan.deeperIndices[0]]
    : (plan ? plan.middleRoom : null);
  const bossSec = plan ? plan.bossRoom : null;
  const sr0 = plan && plan.secretRooms && plan.secretRooms[0];
  const srList = plan && plan.secretRooms ? plan.secretRooms : [];

  function attachCrackedAtSecretRoom(id, sr, colorHex, scope) {
    const offX = sr.side > 0 ? (sr.chestX - sr.wallX) : (sr.chestX - sr.wallX);
    const cw = buildCrackedWallNode(id, sr.wallX, 0, sr.wallZ, sr.bw, 4.8, sr.bd, { x: offX, z: 0 }, colorHex, scope);
    mapGroup.add(cw.group);
    active.dungeonSecrets.walls.push(cw);
  }

  let usedSecretIdx = -1;
  if (type === "stone_crypt") {
    if (sr0) {
      attachCrackedAtSecretRoom("wall_crypt_ossuary", sr0, 0xff405a, "stone_crypt");
      usedSecretIdx = 0;
    } else {
      const cw = buildCrackedWallNode("wall_crypt_ossuary", -halfW + 3.2, 0, 12, 1.1, 5.2, 4.4, { x: -2.0, z: 0 }, 0xff405a, "stone_crypt");
      mapGroup.add(cw.group);
      active.dungeonSecrets.walls.push(cw);
    }
    const kx = deepSec ? deepSec.cx + 2.4 : (halfW - 3.6);
    const kz = deepSec ? deepSec.cz : (-halfL + 6);
    addPickupNode("trikey_crypt", kx, 0, kz, 0x54c6ff, "Vault Key I (Stone Crypt)");
  } else if (type === "spider_cave") {
    const kx = deepSec ? deepSec.cx - 2.2 : (-halfW + 4.2);
    const kz = deepSec ? deepSec.cz : (-halfL + 6);
    addPickupNode("trikey_spider", kx, 0, kz, 0x52f2a8, "Vault Key II (Silk-Web Hollow)");
  } else if (type === "flooded_temple") {
    const mx = deepSec ? deepSec.cx - 2.2 : (-halfW + 4.5);
    const mz = deepSec ? deepSec.cz + 3.0 : (-halfL + 6);
    const kx = bossSec ? bossSec.x1 - 4.0 : (halfW - 4.5);
    const kz = bossSec ? bossSec.cz + 4.0 : (-halfL + 6);
    addPickupNode("map_sea_chart", mx, 0, mz, 0xffe066, "Torn Sea-Chart Fragment");
    addPickupNode("trikey_flood", kx, 0, kz, 0x45f5e6, "Vault Key III (Flooded Temple)");
  } else if (type === "fire_forge") {
    const fx = deepSec ? deepSec.cx + 2.2 : (halfW - 4.5);
    const fz = deepSec ? deepSec.cz : (-halfL + 6);
    addPickupNode("map_charred_spire", fx, 0, fz, 0xff9a38, "Charred Spire Map Fragment");
  } else if (type === "ice_fortress") {
    if (sr0) {
      attachCrackedAtSecretRoom("wall_ice_vault", sr0, 0x70f4ff, "ice_fortress");
      usedSecretIdx = 0;
    } else {
      const cw = buildCrackedWallNode("wall_ice_vault", halfW - 3.2, 0, -4, 1.1, 5.2, 4.4, { x: 2.0, z: 0 }, 0x70f4ff, "ice_fortress");
      mapGroup.add(cw.group);
      active.dungeonSecrets.walls.push(cw);
    }
  } else if (type === "sky_ruins") {
    const sx = bossSec ? bossSec.cx : 0;
    const sz = bossSec ? bossSec.z0 + 6.5 : (-halfL * 0.55 - 5.5);
    addPickupNode("sky_spire_pedestal", sx, bossSec ? 0 : 1.8, sz, 0xffe46b, "Sky Spire Pedestal");
  } else if (type === "shadow_realm") {
    const sx = bossSec ? bossSec.cx + 4.5 : 0;
    const sz = bossSec ? bossSec.z0 + 6.5 : (-halfL + 5.5);
    addPickupNode("shadow_seal_chest", sx, 0, sz, 0xc05cff, "Sanctum Seal Vault");
  }

  // Remaining branch secret rooms become destructible Secret Passage caches
  srList.forEach(function (sr, idx) {
    if (idx === usedSecretIdx) return;
    attachCrackedAtSecretRoom("bonus_cache_" + idx, sr, 0xffd54f, type || "trial");
  });
}

export function tryDamageBreakableWalls(hitPos, reach, isHeavyOrExplosion) {
  if (!hitPos) return false;
  const list = [];
  if (!gameState.inDungeon && refs.overworldSecrets && refs.overworldSecrets.breakableWalls) {
    refs.overworldSecrets.breakableWalls.forEach(function (w) { list.push(w); });
  }
  if (gameState.inDungeon && refs.activeDungeon && refs.activeDungeon.dungeonSecrets) {
    refs.activeDungeon.dungeonSecrets.walls.forEach(function (w) { list.push(w); });
  }
  let anyBroken = false;
  for (let i = 0; i < list.length; i++) {
    const w = list[i];
    if (w.broken) continue;
    const dist = Math.hypot(hitPos.x - w.x, hitPos.z - w.z);
    if (dist <= (reach || 3.4) + 1.8) {
      if (!isHeavyOrExplosion) {
        showCombatToast("Cracked Wall! Shatter with Heavy Attack [E], Hammer, Axe, or Fireball!", 1.5);
        continue;
      }
      w.broken = true;
      if (w.wallMesh) w.wallMesh.visible = false;
      if (w.collider) removeColliderFromGrid(w.collider);
      if (w.chest && w.chest.group) w.chest.group.visible = true;
      SoundFX.hammerSlam();
      spawnImpactSparks(new THREE.Vector3(w.x, w.y + 1.8, w.z), 0xffb347, 28);
      showCombatToast("SECRET ROOM UNCOVERED! Inspect the Relic Chest [T]!", 2.4);
      anyBroken = true;
    }
  }
  return anyBroken;
}

export function handleSecretsInteract() {
  if (!nearSecretAction) return false;
  const pPos = refs.playerGroup ? refs.playerGroup.position : { x: 0, z: 0 };

  if (nearSecretAction.type === "wall_chest") {
    const w = nearSecretAction.wall;
    if (!w || !w.broken || w.claimed) return true;
    w.claimed = true;
    if (w.chest && w.chest.group) w.chest.group.visible = false;
    if (String(w.secretId || "").indexOf("bonus_cache_") === 0) {
      gameState.gold = (gameState.gold || 0) + 60;
      gameState.health = Math.min(100, (gameState.health || 0) + 30);
      gameState.mana = Math.min(100, (gameState.mana || 0) + 35);
      SoundFX.questComplete();
      spawnImpactSparks(new THREE.Vector3(pPos.x, 1.4, pPos.z), 0xffd54f, 24);
      showCombatToast("Secret Passage Cache: +60 Gold, +30 HP & +35 Mana!", 2.4);
      return true;
    }
    claimSecretDiscovery(w.secretId, {
      wallBroken: true,
      dungeonType: w.scope,
      x: pPos.x,
      z: pPos.z
    });
    return true;
  }

  if (nearSecretAction.type === "torch") {
    const puz = nearSecretAction.puzzle;
    const t = nearSecretAction.torch;
    if (!puz || puz.solved || !t) return true;
    if (t.lit) {
      showCombatToast("Torch " + t.dir + " is already lit (" + puz.sequence.join(" -> ") + ")", 1.2);
      return true;
    }
    t.lit = true;
    if (t.flame && t.flame.material && t.flame.material.color) t.flame.material.color.setHex(0xffc842);
    SoundFX.spellFireball();
    spawnImpactSparks(new THREE.Vector3(t.x, t.y + 1.8, t.z), 0xffc842, 14);
    puz.sequence.push(t.dir);

    if (puz.sequence.length >= puz.expectedOrder.length) {
      const ok = puz.expectedOrder.every(function (d, idx) { return puz.sequence[idx] === d; });
      if (ok) {
        puz.solved = true;
        claimSecretDiscovery(puz.secretId, {
          sequence: puz.sequence.slice(),
          x: puz.cx,
          z: puz.cz
        });
      } else {
        puz.sequence = [];
        puz.torches.forEach(function (tr) {
          tr.lit = false;
          if (tr.flame && tr.flame.material && tr.flame.material.color) tr.flame.material.color.setHex(0x4a4238);
        });
        SoundFX.spellFail();
        showCombatToast("Wrong Torch Order! All 4 torches extinguished — try again.", 2.2);
      }
    } else {
      showCombatToast("Lit " + t.dir + " Torch (" + puz.sequence.join(" -> ") + ")", 1.3);
    }
    return true;
  }

  if (nearSecretAction.type === "tri_chest") {
    const tc = nearSecretAction.chest;
    claimSecretDiscovery(tc.secretId, { x: tc.x, z: tc.z });
    return true;
  }

  if (nearSecretAction.type === "dungeon_pickup") {
    const pk = nearSecretAction.pickup;
    if (!pk || pk.claimed) return true;
    pk.claimed = true;
    if (pk.mesh) pk.mesh.visible = false;
    const dType = refs.activeDungeon && refs.activeDungeon.def ? refs.activeDungeon.def.type : "";
    claimSecretDiscovery(pk.secretId, {
      acquired: true,
      pickedUp: true,
      claimed: true,
      dungeonType: dType,
      x: pPos.x,
      z: pPos.z
    });
    return true;
  }
  return false;
}

export function onSecretNightBossDefeated(en) {
  if (!en || !en.nightSecretId) return;
  const ePos = en.group ? en.group.position : { x: 0, z: 0 };
  claimSecretDiscovery(en.nightSecretId, {
    bossDefeated: true,
    timeOfDay: gameState.timeOfDay,
    x: ePos.x,
    z: ePos.z
  });
}

export function updateSecrets(dt) {
  nearSecretAction = null;
  const pPos = refs.playerGroup ? refs.playerGroup.position : null;
  const playing = gameState.screenMode === "playing" && !gameState.isDead && pPos;

  if (!gameState.inDungeon && refs.overworldSecrets) {
    const ow = refs.overworldSecrets;

    // Spin floating tri-chest gem + check proximity
    if (ow.triChest && ow.triChest.chest && ow.triChest.chest.gem) {
      ow.triChest.chest.gem.rotation.y += dt * 1.8;
    }
    if (playing && ow.triChest) {
      const distC = Math.hypot(pPos.x - ow.triChest.x, pPos.z - ow.triChest.z);
      if (distC <= 3.6) {
        nearSecretAction = { type: "tri_chest", chest: ow.triChest };
      }
    }

    // Breakable walls
    for (let i = 0; i < ow.breakableWalls.length; i++) {
      const w = ow.breakableWalls[i];
      if (w.broken && !w.claimed && w.chest && w.chest.gem) {
        w.chest.gem.rotation.y += dt * 2.0;
        if (playing && Math.hypot(pPos.x - w.chestPos.x, pPos.z - w.chestPos.z) <= 3.0) {
          nearSecretAction = { type: "wall_chest", wall: w };
        }
      }
    }

    // Ordered Torch Rings
    for (let p = 0; p < ow.torchPuzzles.length; p++) {
      const puz = ow.torchPuzzles[p];
      if (puz.solved) continue;
      for (let t = 0; t < puz.torches.length; t++) {
        const tr = puz.torches[t];
        if (tr.flame) tr.flame.rotation.y += dt * (tr.lit ? 3.2 : 1.0);
        if (playing && !nearSecretAction && Math.hypot(pPos.x - tr.x, pPos.z - tr.z) <= 2.6) {
          nearSecretAction = { type: "torch", puzzle: puz, torch: tr };
        }
      }
    }

    // Night-Only World Bosses
    const night = isNightTime();
    if (secretHooks.onSpawnNightBoss) {
      secretHooks.onSpawnNightBoss(night);
    }
  } else if (gameState.inDungeon && refs.activeDungeon && refs.activeDungeon.dungeonSecrets) {
    const ds = refs.activeDungeon.dungeonSecrets;
    for (let i = 0; i < ds.walls.length; i++) {
      const w = ds.walls[i];
      if (w.broken && !w.claimed && w.chest && w.chest.gem) {
        w.chest.gem.rotation.y += dt * 2.0;
        if (playing && Math.hypot(pPos.x - w.chestPos.x, pPos.z - w.chestPos.z) <= 3.0) {
          nearSecretAction = { type: "wall_chest", wall: w };
        }
      }
    }
    for (let j = 0; j < ds.pickups.length; j++) {
      const pk = ds.pickups[j];
      if (pk.claimed) continue;
      if (pk.orb) pk.orb.rotation.y += dt * 2.4;
      if (playing && !nearSecretAction && Math.hypot(pPos.x - pk.x, pPos.z - pk.z) <= 2.6) {
        nearSecretAction = { type: "dungeon_pickup", pickup: pk };
      }
    }
  }

  const promptEl = typeof document !== "undefined" ? document.getElementById("secret-prompt") : null;
  if (promptEl) {
    if (nearSecretAction && playing && !gameState.inventoryOpen && !gameState.collectionBookOpen) {
      if (nearSecretAction.type === "wall_chest") {
        promptEl.textContent = "Press [T] to Open Hidden Relic Chest";
      } else if (nearSecretAction.type === "torch") {
        promptEl.textContent = "Press [T] to Light " + nearSecretAction.torch.dir + " Sun-Torch";
      } else if (nearSecretAction.type === "tri_chest") {
        const d = ensureDiscoveryState();
        const cnt = d.triVaultKeys.length;
        promptEl.textContent = cnt >= 3
          ? "Press [T] to Unlock Tri-Key Sovereign Chest (3/3 Keys)"
          : ("Tri-Key Sovereign Chest Locked (" + cnt + " / 3 Dungeon Vault Keys)");
      } else if (nearSecretAction.type === "dungeon_pickup") {
        promptEl.textContent = "Press [T] to Claim " + nearSecretAction.pickup.label;
      }
      promptEl.classList.remove("hidden");
    } else {
      promptEl.classList.add("hidden");
    }
  }
}

export function equipHiddenWeapon(id) {
  const d = ensureDiscoveryState();
  if (!HIDDEN_WEAPONS[id] || !d.weapons.includes(id)) {
    showCombatToast("Undiscovered relic! Find it first to unlock.", 1.6);
    return false;
  }
  gameState.activeHiddenWeapon = gameState.activeHiddenWeapon === id ? "" : id;
  if (gameState.activeHiddenWeapon) {
    if (secretHooks.onEquipHiddenStyle) {
      secretHooks.onEquipHiddenStyle(HIDDEN_WEAPONS[id].baseStyle, true);
    }
    SoundFX.questComplete();
    showCombatToast("Equipped Hidden Weapon: " + HIDDEN_WEAPONS[id].label + "!", 1.8);
  } else {
    showCombatToast("Unequipped Hidden Weapon (using standard weapon).", 1.4);
  }
  return true;
}

export function equipHiddenSpell(id) {
  const d = ensureDiscoveryState();
  if (!HIDDEN_SPELLS[id] || !d.spells.includes(id)) {
    showCombatToast("Undiscovered spell! Find it first to unlock.", 1.6);
    return false;
  }
  gameState.activeHiddenSpell = gameState.activeHiddenSpell === id ? "" : id;
  if (gameState.activeHiddenSpell) {
    SoundFX.questComplete();
    showCombatToast("Attuned Hidden Spell: " + HIDDEN_SPELLS[id].label + " [R to Cast]!", 1.8);
  } else {
    showCombatToast("Cleared Hidden Spell slot.", 1.4);
  }
  return true;
}
