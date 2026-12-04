// ============================================================================
// STORY, COLLECTABLES, VILLAGERS, QUESTS, UPGRADES, MENUS, GFX & SAVE/LOAD
// ============================================================================
import { CONFIG, MATERIAL_INFO, WEAPON_STATS, WEAPON_UPGRADE_RECIPES, GRAPHICS_PRESETS } from "./config.js";
import { gameState, refs, addCollectedMaterial, STORY_CHAPTERS, QUEST_DEFINITIONS } from "./state.js";
import { SoundFX } from "./audio.js";
import { getTerrainHeight, updateDayNight, advanceTimeOfDay, updateWorldStreaming, updateSunShadow, addCylinderCollider } from "./world.js";
import { spawnImpactSparks, showCombatToast } from "./effects.js";
import { setActiveWeapon, restartGame, getWeaponUpgradeMults, updateWeaponVisualGlow } from "./player.js";
import { turnToward } from "./enemies.js";
import { hudRefs } from "./ui.js";

export function updateMainStory() {
  if (gameState.screenMode !== "playing" || gameState.isDead) return;

  if (gameState.storyPart === 1 && gameState.enemiesDefeated >= 2) {
    gameState.storyPart = 2;
    gameState.gold += 75;
    addCollectedMaterial("ore", 1);
    SoundFX.questComplete();
    showCombatToast("Story Part II: Relics of Three Lands! (+75g, +1 Ore)", 3.2);
  } else if (gameState.storyPart === 2) {
    const mc = gameState.materialsCollected;
    const hasWood = Math.max(mc.wood, gameState.materials.wood) >= 2;
    const hasOre = Math.max(mc.ore, gameState.materials.ore) >= 2;
    const hasCrystal = Math.max(mc.crystal, gameState.materials.crystal) >= 2;
    if (hasWood && hasOre && hasCrystal) {
      gameState.storyPart = 3;
      gameState.gold += 150;
      addCollectedMaterial("core", 2);
      gameState.health = CONFIG.maxHealth;
      SoundFX.questComplete();
      showCombatToast("Story Part III: Storm Fortified City & Defeat Malakor!", 3.6);
    }
  }
}

export function createCollectables() {
  const spots = [
    // Sun Wood (Whispering Forest, Village outskirts & Courtyard)
    { type: "wood", x: -72, z: 62 },
    { type: "wood", x: -86, z: 54 },
    { type: "wood", x: -78, z: -56 },
    { type: "wood", x: -94, z: -66 },
    { type: "wood", x: -116, z: -74 },
    { type: "wood", x: -124, z: -96 },
    { type: "wood", x: -18, z: 10 },
    { type: "wood", x: -24, z: -10 },

    // Ancient Ore (Mountains, Fortified City & Ruins)
    { type: "ore", x: 10, z: -12 },
    { type: "ore", x: -15, z: -6 },
    { type: "ore", x: 86, z: -72 },
    { type: "ore", x: 102, z: -94 },
    { type: "ore", x: 118, z: -96 },
    { type: "ore", x: 134, z: -112 },
    { type: "ore", x: -26, z: -114 },
    { type: "ore", x: 26, z: -124 },

    // Desert Crystals (Scorched Desert & Oasis)
    { type: "crystal", x: 68, z: 58 },
    { type: "crystal", x: 88, z: 72 },
    { type: "crystal", x: 104, z: 82 },
    { type: "crystal", x: 115, z: 82 },
    { type: "crystal", x: 130, z: 92 },
    { type: "crystal", x: 98, z: 112 },
    { type: "crystal", x: 138, z: 68 },
    { type: "crystal", x: 28, z: 18 },

    // Guardian Cores (Shrines, Peaks & Pyramid)
    { type: "core", x: -105, z: -90 },
    { type: "core", x: 120, z: -100 },
    { type: "core", x: 0, z: -138 },
    { type: "core", x: 115, z: 108 }
  ];

  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb87435, emissive: 0x4f2a08, emissiveIntensity: 0.45, roughness: 0.65 });
  const oreMat = new THREE.MeshStandardMaterial({ color: 0xa4c8e0, emissive: 0x265a7a, emissiveIntensity: 0.55, metalness: 0.65, roughness: 0.3 });
  const crystalMat = new THREE.MeshStandardMaterial({ color: 0x6ef7ff, emissive: 0x1fc4e8, emissiveIntensity: 0.95, roughness: 0.2 });
  const coreMat = new THREE.MeshStandardMaterial({ color: 0xff6e38, emissive: 0xd9300c, emissiveIntensity: 1.0, roughness: 0.25 });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffe49c, side: THREE.DoubleSide, transparent: true, opacity: 0.65 });

  spots.forEach(function (sp, idx) {
    const baseY = getTerrainHeight(sp.x, sp.z) + 0.85;
    const group = new THREE.Group();
    group.position.set(sp.x, baseY, sp.z);

    let mesh;
    if (sp.type === "wood") {
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.72, 7), woodMat);
      mesh.rotation.z = Math.PI / 3;
    } else if (sp.type === "ore") {
      mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), oreMat);
    } else if (sp.type === "crystal") {
      mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), crystalMat);
      mesh.scale.set(0.8, 1.35, 0.8);
    } else {
      mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 1), coreMat);
    }
    mesh.castShadow = true;
    group.add(mesh);

    const halo = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.56, 16), ringMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = -0.35;
    group.add(halo);

    refs.scene.add(group);
    refs.collectables.push({
      type: sp.type,
      group: group,
      mesh: mesh,
      baseY: baseY,
      phase: idx * 0.65,
      active: true,
      respawnTimer: 0
    });
  });
}

export function resetCollectables() {
  for (let i = 0; i < refs.collectables.length; i++) {
    refs.collectables[i].active = true;
    refs.collectables[i].respawnTimer = 0;
    refs.collectables[i].group.visible = true;
  }
}

export function updateCollectables(dt) {
  if (!refs.playerGroup) return;
  const pPos = refs.playerGroup.position;
  const drawSq = CONFIG.crystalDrawRadius * CONFIG.crystalDrawRadius;

  for (let i = 0; i < refs.collectables.length; i++) {
    const item = refs.collectables[i];
    if (!item.active) {
      item.respawnTimer -= dt;
      if (item.respawnTimer <= 0) {
        item.active = true;
      } else {
        continue;
      }
    }

    const dx = pPos.x - item.group.position.x;
    const dz = pPos.z - item.group.position.z;
    const distSq = dx * dx + dz * dz;
    if (distSq > drawSq) {
      if (item.group.visible) item.group.visible = false;
      continue;
    }
    if (!item.group.visible) item.group.visible = true;

    item.phase += dt * 2.3;
    item.group.position.y = item.baseY + Math.sin(item.phase) * 0.22;
    item.mesh.rotation.y += dt * 1.5;

    if (!gameState.isDead && distSq <= 6.25 && Math.abs((pPos.y + 0.9) - item.group.position.y) <= 2.5) {
      item.active = false;
      item.respawnTimer = 35;
      item.group.visible = false;
      addCollectedMaterial(item.type, 1);
      const info = MATERIAL_INFO[item.type];
      SoundFX.pickup(item.type === "crystal" || item.type === "core");
      spawnImpactSparks(item.group.position, info.hex, 12);
      showCombatToast("+1 " + info.name + "!", 1.2);
      if (gameState.inventoryOpen) renderInventoryModal();
    }
  }
}

export function createVillagers() {
  const specs = [
    {
      id: "lyra",
      name: "Hunter Lyra",
      role: "Ruins Scout",
      x: -5.5,
      z: -6.5,
      yaw: 0.4,
      cloakColor: 0x2e6644,
      tunicColor: 0x5c4832,
      hatColor: 0x3b2a1c,
      questId: "q3",
      greeting: "Watch your step north of the archway! Ancient Guardians and Archers patrol these ruins.",
      activeLine: "Defeat 2 enemies in the ruins or nearby lands, then come back to claim your reward.",
      doneLine: "The roads are safer thanks to you. Visit Sunlit Village to the southwest or Fortified City north!"
    },
    {
      id: "rowan",
      name: "Elder Rowan",
      role: "Village Elder",
      x: -91.5,
      z: 84.5,
      yaw: -0.9,
      cloakColor: 0x6e4228,
      tunicColor: 0xc2b293,
      hatColor: 0x4a3121,
      questId: "q1",
      greeting: "Welcome to Sunlit Village, traveler! Storms damaged our timber beams and we need sturdy Sun Wood.",
      activeLine: "You can find glowing Sun Wood bundles at the edge of Whispering Forest or around our village.",
      doneLine: "Our cottages are strong again! Speak with Blacksmith Bram across the well if you want stronger weapons."
    },
    {
      id: "bram",
      name: "Blacksmith Bram",
      role: "Master Forge",
      x: -102.5,
      z: 81.5,
      yaw: 1.2,
      cloakColor: 0x4d342a,
      tunicColor: 0x3a3d42,
      hatColor: 0x292524,
      questId: "q2",
      canForge: true,
      greeting: "Ha! A warrior with ancient steel! Bring me Ancient Ore and I can temper any weapon you carry.",
      activeLine: "Ancient Ore gleams blue-silver in Frostpeak Mountains (NE) and near Fortified City (N).",
      doneLine: "Fine ore! Open Upgrades anytime with [I] or right here to forge your blades up to Lv. 4."
    },
    {
      id: "mira",
      name: "Herbalist Mira",
      role: "Village Healer",
      x: -83.5,
      z: 94.5,
      yaw: -1.6,
      cloakColor: 0x3f7556,
      tunicColor: 0xe0d2b6,
      hatColor: 0x735634,
      questId: null,
      canHeal: true,
      greeting: "Night falls gently over Aethelgard, and stars rise above the valley. Let me tend your wounds if you are hurt!",
      activeLine: "",
      doneLine: ""
    },
    {
      id: "tariq",
      name: "Scholar Tariq",
      role: "Desert Explorer",
      x: 79.5,
      z: 71.0,
      yaw: 0.7,
      cloakColor: 0xc9963e,
      tunicColor: 0xf2e4c4,
      hatColor: 0x8f3424,
      questId: "q4",
      greeting: "This Desert Oasis shields us from the dunes, yet energy still hums inside the Desert Crystals nearby.",
      activeLine: "Gather 3 Desert Crystals scattered around the Pyramid and Oasis, and I will share our fuel reserves.",
      doneLine: "Fascinating! Those crystals fuel both your Wooden Bird and high-tier weapon tempering."
    },
    {
      id: "sera",
      name: "Captain Sera",
      role: "City Guard",
      x: 5.5,
      z: -112.5,
      yaw: -0.2,
      cloakColor: 0x8c2424,
      tunicColor: 0x707580,
      hatColor: 0xc79d42,
      questId: "q5",
      greeting: "You made it through the Gatehouse! A rogue Citadel Captain and Mountain Guardian threaten our borders.",
      activeLine: "Defeat 5 total enemies across the realm and bring me 1 Guardian Core as proof of victory.",
      doneLine: "You are a true champion of Aethelgard! Save your progress anytime with [P]."
    }
  ];

  specs.forEach(function (sp) {
    const group = new THREE.Group();
    const y = getTerrainHeight(sp.x, sp.z);
    group.position.set(sp.x, y, sp.z);
    group.rotation.y = sp.yaw;

    const tunicMat = new THREE.MeshLambertMaterial({ color: sp.tunicColor });
    const cloakMat = new THREE.MeshLambertMaterial({ color: sp.cloakColor });
    const hatMat = new THREE.MeshLambertMaterial({ color: sp.hatColor });
    const skinMat = new THREE.MeshLambertMaterial({ color: 0xe6be9a });
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xffd86b,
      emissive: 0xd99b1e,
      emissiveIntensity: 0.9,
      roughness: 0.3
    });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.78, 0.34), tunicMat);
    torso.position.y = 1.05;
    torso.castShadow = true;
    group.add(torso);

    const cloak = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.84, 0.12), cloakMat);
    cloak.position.set(0, 1.0, -0.18);
    cloak.castShadow = true;
    group.add(cloak);

    [-0.14, 0.14].forEach(function (lx) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.68, 0.2), hatMat);
      leg.position.set(lx, 0.34, 0);
      leg.castShadow = true;
      group.add(leg);
    });

    [-0.38, 0.38].forEach(function (ax) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.16), tunicMat);
      arm.position.set(ax, 1.06, 0);
      arm.castShadow = true;
      group.add(arm);
    });

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.36), skinMat);
    head.position.y = 1.65;
    head.castShadow = true;
    group.add(head);

    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.18, 8), hatMat);
    hat.position.y = 1.88;
    group.add(hat);

    // Floating quest/dialogue diamond above villager's head
    const indicator = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), beaconMat);
    indicator.position.y = 2.35;
    group.add(indicator);

    refs.scene.add(group);
    addCylinderCollider(sp.x, sp.z, 0.45, y - 0.5, y + 2.1);

    refs.villagers.push({
      id: sp.id,
      name: sp.name,
      role: sp.role,
      questId: sp.questId,
      canForge: Boolean(sp.canForge),
      canHeal: Boolean(sp.canHeal),
      greeting: sp.greeting,
      activeLine: sp.activeLine,
      doneLine: sp.doneLine,
      group: group,
      indicator: indicator,
      beaconMat: beaconMat,
      phase: Math.random() * Math.PI * 2
    });
  });
}

export function getQuestById(qid) {
  for (let i = 0; i < QUEST_DEFINITIONS.length; i++) {
    if (QUEST_DEFINITIONS[i].id === qid) return QUEST_DEFINITIONS[i];
  }
  return null;
}

export function isQuestReadyToComplete(q) {
  return q && gameState.quests[q.id] === "active" && q.checkProgress() >= q.target;
}

export function updateVillagers(dt) {
  if (!refs.playerGroup) return;
  const pPos = refs.playerGroup.position;
  const drawSq = CONFIG.propDrawRadius * CONFIG.propDrawRadius;

  for (let i = 0; i < refs.villagers.length; i++) {
    const v = refs.villagers[i];
    const dx = pPos.x - v.group.position.x;
    const dz = pPos.z - v.group.position.z;
    const distSq = dx * dx + dz * dz;

    if (distSq > drawSq) {
      if (v.group.visible) v.group.visible = false;
      continue;
    }
    if (!v.group.visible) v.group.visible = true;

    v.phase += dt * 2.5;
    v.indicator.position.y = 2.35 + Math.sin(v.phase) * 0.1;
    v.indicator.rotation.y += dt * 1.6;

    // Color-code indicator: Gold = quest ready/available, Cyan = active, Soft Green = no active quest
    const q = v.questId ? getQuestById(v.questId) : null;
    const st = q ? gameState.quests[q.id] : "none";
    if (isQuestReadyToComplete(q)) {
      v.beaconMat.color.setHex(0x6eff9e);
      v.beaconMat.emissive.setHex(0x28b85a);
      v.indicator.scale.setScalar(1.25);
    } else if (st === "available") {
      v.beaconMat.color.setHex(0xffd86b);
      v.beaconMat.emissive.setHex(0xd99b1e);
      v.indicator.scale.setScalar(1.05);
    } else if (st === "active") {
      v.beaconMat.color.setHex(0x74e5ff);
      v.beaconMat.emissive.setHex(0x1f8fb0);
      v.indicator.scale.setScalar(0.85);
    } else {
      v.beaconMat.color.setHex(0xa8e6a3);
      v.beaconMat.emissive.setHex(0x3a6e38);
      v.indicator.scale.setScalar(0.65);
    }

    if (distSq < 36) {
      turnToward(v.group, pPos.x, pPos.z, 5, dt);
    }
  }
}

export function getNearestVillager() {
  if (!refs.playerGroup) return null;
  let best = null;
  let bestDist = 4.2;
  for (let i = 0; i < refs.villagers.length; i++) {
    const v = refs.villagers[i];
    const d = Math.hypot(
      refs.playerGroup.position.x - v.group.position.x,
      refs.playerGroup.position.z - v.group.position.z
    );
    const dy = Math.abs(refs.playerGroup.position.y - v.group.position.y);
    if (d <= bestDist && dy <= 3.0) {
      bestDist = d;
      best = v;
    }
  }
  return best;
}

export function tryTalkToNearestVillager() {
  const npc = getNearestVillager();
  if (!npc) return;
  openDialogue(npc);
}

export function releasePointerLockForUI() {
  if (document.pointerLockElement && document.exitPointerLock) {
    try {
      document.exitPointerLock();
    } catch (_) {}
  }
}

export function openDialogue(npc) {
  gameState.activeDialogueNpc = npc;
  gameState.isAiming = false;
  gameState.isBlocking = false;
  releasePointerLockForUI();
  renderDialogueBox();
}

export function closeDialogue() {
  gameState.activeDialogueNpc = null;
  if (hudRefs.dialogueBox) hudRefs.dialogueBox.classList.add("hidden");
}

export function renderDialogueBox() {
  const npc = gameState.activeDialogueNpc;
  if (!npc || !hudRefs.dialogueBox) return;

  hudRefs.dialogueBox.classList.remove("hidden");
  if (hudRefs.dlgSpeaker) hudRefs.dlgSpeaker.textContent = npc.name;
  if (hudRefs.dlgRole) hudRefs.dlgRole.textContent = npc.role;

  const q = npc.questId ? getQuestById(npc.questId) : null;
  const st = q ? gameState.quests[q.id] : "none";

  if (hudRefs.dlgText) {
    if (st === "completed") hudRefs.dlgText.textContent = npc.doneLine;
    else if (st === "active") hudRefs.dlgText.textContent = npc.activeLine;
    else hudRefs.dlgText.textContent = npc.greeting;
  }

  if (q && st !== "completed" && hudRefs.dlgQuestBox) {
    hudRefs.dlgQuestBox.classList.remove("hidden");
    const prog = q.checkProgress();
    if (hudRefs.dlgQuestTitle) {
      hudRefs.dlgQuestTitle.textContent = "Quest: " + q.title + " (" + prog + " / " + q.target + " " + q.unit + ")";
    }
    if (hudRefs.dlgQuestDesc) {
      hudRefs.dlgQuestDesc.textContent = q.desc + " • Reward: " + q.rewardText;
    }
  } else if (hudRefs.dlgQuestBox) {
    hudRefs.dlgQuestBox.classList.add("hidden");
  }

  if (hudRefs.dlgActionBtn) {
    if (q && st === "available") {
      hudRefs.dlgActionBtn.textContent = "Accept Quest [T]";
      hudRefs.dlgActionBtn.classList.remove("hidden");
    } else if (q && isQuestReadyToComplete(q)) {
      hudRefs.dlgActionBtn.textContent = "Complete Quest & Claim Reward [T]";
      hudRefs.dlgActionBtn.classList.remove("hidden");
    } else {
      hudRefs.dlgActionBtn.classList.add("hidden");
    }
  }

  if (hudRefs.dlgHealBtn) {
    hudRefs.dlgHealBtn.classList.toggle("hidden", !npc.canHeal);
  }
  if (hudRefs.dlgForgeBtn) {
    hudRefs.dlgForgeBtn.classList.toggle("hidden", !npc.canForge);
  }
}

export function handleDialoguePrimaryOrClose() {
  const npc = gameState.activeDialogueNpc;
  if (!npc) return;

  const q = npc.questId ? getQuestById(npc.questId) : null;
  const st = q ? gameState.quests[q.id] : "none";

  if (q && st === "available") {
    gameState.quests[q.id] = "active";
    showCombatToast("Quest Accepted: " + q.title, 1.8);
    if (isQuestReadyToComplete(q)) {
      renderDialogueBox();
      return;
    }
    closeDialogue();
    return;
  }

  if (q && isQuestReadyToComplete(q)) {
    gameState.quests[q.id] = "completed";
    q.grantReward();
    SoundFX.questComplete();
    spawnImpactSparks(refs.playerGroup.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xffdf6b, 22);
    showCombatToast("Quest Complete: " + q.title + " (" + q.rewardText + ")", 2.8);
    renderDialogueBox();
    return;
  }

  closeDialogue();
}

export function toggleInventoryModal(forceOpen) {
  const next = typeof forceOpen === "boolean" ? forceOpen : !gameState.inventoryOpen;
  gameState.inventoryOpen = next;
  if (next) {
    closeDialogue();
    gameState.isAiming = false;
    gameState.isBlocking = false;
    releasePointerLockForUI();
    renderInventoryModal();
    if (hudRefs.inventoryOverlay) hudRefs.inventoryOverlay.classList.remove("hidden");
  } else {
    if (hudRefs.inventoryOverlay) hudRefs.inventoryOverlay.classList.add("hidden");
  }
}

export function formatRecipeCost(rec) {
  const parts = [];
  if (rec.wood) parts.push(rec.wood + " Wood");
  if (rec.ore) parts.push(rec.ore + " Ore");
  if (rec.crystal) parts.push(rec.crystal + " Crystal");
  if (rec.core) parts.push(rec.core + " Core");
  return parts.join(" + ");
}

export function tryUpgradeWeapon(weaponKey) {
  const curLvl = gameState.weaponLevels[weaponKey] || 1;
  if (curLvl >= 4) return;
  const nextLvl = curLvl + 1;
  const rec = WEAPON_UPGRADE_RECIPES[nextLvl];
  if (!rec) return;

  if (
    gameState.materials.wood < rec.wood ||
    gameState.materials.ore < rec.ore ||
    gameState.materials.crystal < rec.crystal ||
    gameState.materials.core < rec.core
  ) {
    showCombatToast("Need " + formatRecipeCost(rec), 1.5);
    return;
  }

  gameState.materials.wood -= rec.wood;
  gameState.materials.ore -= rec.ore;
  gameState.materials.crystal -= rec.crystal;
  gameState.materials.core -= rec.core;
  gameState.weaponLevels[weaponKey] = nextLvl;
  updateWeaponVisualGlow();
  SoundFX.questComplete();
  spawnImpactSparks(refs.playerGroup.position.clone().add(new THREE.Vector3(0, 1.3, 0)), 0xffcf55, 20);
  showCombatToast(WEAPON_STATS[weaponKey].label + " upgraded to Lv." + nextLvl + "!", 2.0);
  renderInventoryModal();
}

export function renderInventoryModal() {
  if (hudRefs.invGold) hudRefs.invGold.textContent = "Gold: " + gameState.gold + "  •  Arrows: " + gameState.arrows + "/" + CONFIG.maxArrows;
  if (hudRefs.invSaveStatus) hudRefs.invSaveStatus.textContent = gameState.lastSaveLabel;

  if (hudRefs.invMaterialsList) {
    hudRefs.invMaterialsList.innerHTML = "";
    ["wood", "ore", "crystal", "core"].forEach(function (key) {
      const info = MATERIAL_INFO[key];
      const row = document.createElement("div");
      row.className = "inv-item";
      row.innerHTML =
        '<div><div class="inv-item-title" style="color:' + info.color + '">' + info.name + '</div>' +
        '<div class="inv-item-sub">' + info.desc + '</div></div>' +
        '<span class="inv-badge">x' + gameState.materials[key] + '</span>';
      hudRefs.invMaterialsList.appendChild(row);
    });
  }

  if (hudRefs.invUpgradesList) {
    hudRefs.invUpgradesList.innerHTML = "";
    ["sword", "bow", "spear", "dualswords"].forEach(function (wKey) {
      const curLvl = gameState.weaponLevels[wKey] || 1;
      const nextRec = curLvl < 4 ? WEAPON_UPGRADE_RECIPES[curLvl + 1] : null;
      const canAfford = nextRec &&
        gameState.materials.wood >= nextRec.wood &&
        gameState.materials.ore >= nextRec.ore &&
        gameState.materials.crystal >= nextRec.crystal &&
        gameState.materials.core >= nextRec.core;

      const row = document.createElement("div");
      row.className = "inv-item";

      const left = document.createElement("div");
      const bonusPct = Math.round((getWeaponUpgradeMults(wKey).dmgMult - 1) * 100);
      left.innerHTML =
        '<div class="inv-item-title">' + WEAPON_STATS[wKey].label + ' (Lv.' + curLvl + '/4)</div>' +
        '<div class="inv-item-sub">' +
        (nextRec ? ("Next: +" + Math.round((nextRec.dmgMult - 1) * 100) + "% DMG • Cost: " + formatRecipeCost(nextRec)) : ("MAX LEVEL (+" + bonusPct + "% DMG)")) +
        '</div>';
      row.appendChild(left);

      if (nextRec) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "dlg-btn" + (canAfford ? " primary" : "");
        btn.disabled = !canAfford;
        btn.textContent = "Upgrade";
        btn.addEventListener("click", function () { tryUpgradeWeapon(wKey); });
        row.appendChild(btn);
      } else {
        const badge = document.createElement("span");
        badge.className = "inv-badge done";
        badge.textContent = "MAXED";
        row.appendChild(badge);
      }

      hudRefs.invUpgradesList.appendChild(row);
    });
  }

  if (hudRefs.invQuestsList) {
    hudRefs.invQuestsList.innerHTML = "";
    let doneCount = 0;
    QUEST_DEFINITIONS.forEach(function (q) {
      const st = gameState.quests[q.id];
      if (st === "completed") doneCount++;
      const prog = q.checkProgress();
      const ready = st === "active" && prog >= q.target;

      let badgeClass = "inv-badge";
      let badgeText = "Available";
      if (st === "completed") { badgeClass += " done"; badgeText = "Completed"; }
      else if (ready) { badgeClass += " ready"; badgeText = "Turn In!"; }
      else if (st === "active") { badgeText = prog + " / " + q.target; }

      const row = document.createElement("div");
      row.className = "inv-item";
      row.innerHTML =
        '<div><div class="inv-item-title">' + q.title + '</div>' +
        '<div class="inv-item-sub">' + q.giverName + '<br>' + q.desc + ' (' + q.rewardText + ')</div></div>' +
        '<span class="' + badgeClass + '">' + badgeText + '</span>';
      hudRefs.invQuestsList.appendChild(row);
    });
    if (hudRefs.invQuestSummary) {
      hudRefs.invQuestSummary.textContent = doneCount + " / " + QUEST_DEFINITIONS.length;
    }
  }
}

export function saveGameToStorage() {
  try {
    const payload = {
      version: 1,
      savedAt: new Date().toLocaleTimeString(),
      player: {
        x: refs.playerGroup.position.x,
        y: refs.playerGroup.position.y,
        z: refs.playerGroup.position.z,
        yaw: refs.playerGroup.rotation.y
      },
      state: {
        health: gameState.health,
        stamina: gameState.stamina,
        weapon: gameState.weapon,
        arrows: gameState.arrows,
        birdFuel: gameState.birdFuel,
        timeOfDay: gameState.timeOfDay,
        gold: gameState.gold,
        enemiesDefeated: gameState.enemiesDefeated,
        materials: Object.assign({}, gameState.materials),
        materialsCollected: Object.assign({}, gameState.materialsCollected),
        weaponLevels: Object.assign({}, gameState.weaponLevels),
        quests: Object.assign({}, gameState.quests),
        storyPart: gameState.storyPart,
        bossDefeated: gameState.bossDefeated,
        isMounted: gameState.isMounted,
        isInChariot: gameState.isInChariot,
        isOnBird: gameState.isOnBird
      },
      mounts: {
        horse: refs.horseGroup ? [refs.horseGroup.position.x, refs.horseGroup.position.y, refs.horseGroup.position.z, refs.horseGroup.rotation.y] : null,
        chariot: refs.chariotGroup ? [refs.chariotGroup.position.x, refs.chariotGroup.position.y, refs.chariotGroup.position.z, refs.chariotGroup.rotation.y] : null,
        bird: refs.birdGroup ? [refs.birdGroup.position.x, refs.birdGroup.position.y, refs.birdGroup.position.z, refs.birdGroup.rotation.y] : null
      }
    };
    localStorage.setItem(CONFIG.saveStorageKey, JSON.stringify(payload));
    gameState.lastSaveLabel = "Saved at " + payload.savedAt;
    showCombatToast("Game Saved to localStorage!", 1.4);
    if (gameState.inventoryOpen) renderInventoryModal();
  } catch (err) {
    showCombatToast("Save failed: " + (err && err.message ? err.message : "storage blocked"), 2.0);
  }
}

export function loadGameFromStorage(isStartup) {
  try {
    const raw = localStorage.getItem(CONFIG.saveStorageKey);
    if (!raw) {
      if (!isStartup) showCombatToast("No saved game found yet. Press [P] to Save!", 1.5);
      return false;
    }
    const data = JSON.parse(raw);
    if (!data || !data.state || !data.player) return false;

    const s = data.state;
    gameState.isDead = false;
    gameState.health = typeof s.health === "number" ? Math.max(1, Math.min(CONFIG.maxHealth, s.health)) : CONFIG.maxHealth;
    gameState.stamina = typeof s.stamina === "number" ? Math.max(0, Math.min(CONFIG.maxStamina, s.stamina)) : CONFIG.maxStamina;
    gameState.arrows = typeof s.arrows === "number" ? s.arrows : CONFIG.maxArrows;
    gameState.birdFuel = typeof s.birdFuel === "number" ? s.birdFuel : CONFIG.birdMaxFuel;
    gameState.timeOfDay = typeof s.timeOfDay === "number" ? s.timeOfDay : 0.36;
    gameState.gold = typeof s.gold === "number" ? s.gold : 0;
    gameState.enemiesDefeated = typeof s.enemiesDefeated === "number" ? s.enemiesDefeated : 0;

    if (s.materials) Object.assign(gameState.materials, s.materials);
    if (s.materialsCollected) Object.assign(gameState.materialsCollected, s.materialsCollected);
    else if (s.materials) Object.assign(gameState.materialsCollected, s.materials);
    if (s.weaponLevels) Object.assign(gameState.weaponLevels, s.weaponLevels);
    if (s.quests) Object.assign(gameState.quests, s.quests);
    gameState.storyPart = typeof s.storyPart === "number" ? s.storyPart : 1;
    gameState.bossDefeated = Boolean(s.bossDefeated);
    if (gameState.bossDefeated) {
      for (let i = 0; i < refs.enemies.length; i++) {
        if (refs.enemies[i].isBoss) {
          refs.enemies[i].state = "DEAD";
          refs.enemies[i].health = 0;
          refs.enemies[i].group.visible = false;
        }
      }
    }

    gameState.isMounted = Boolean(s.isMounted);
    gameState.isInChariot = Boolean(s.isInChariot);
    gameState.isOnBird = Boolean(s.isOnBird);
    gameState.mountBlend = gameState.isMounted ? 1 : 0;
    gameState.chariotBlend = gameState.isInChariot ? 1 : 0;
    gameState.birdBlend = gameState.isOnBird ? 1 : 0;

    if (data.mounts) {
      if (data.mounts.horse && refs.horseGroup) {
        refs.horseGroup.position.set(data.mounts.horse[0], data.mounts.horse[1], data.mounts.horse[2]);
        refs.horseGroup.rotation.y = data.mounts.horse[3] || 0;
        refs.horseGroup.visible = true;
      }
      if (data.mounts.chariot && refs.chariotGroup) {
        refs.chariotGroup.position.set(data.mounts.chariot[0], data.mounts.chariot[1], data.mounts.chariot[2]);
        refs.chariotGroup.rotation.y = data.mounts.chariot[3] || 0;
        refs.chariotGroup.visible = true;
      }
      if (data.mounts.bird && refs.birdGroup) {
        refs.birdGroup.position.set(data.mounts.bird[0], data.mounts.bird[1], data.mounts.bird[2]);
        refs.birdGroup.rotation.y = data.mounts.bird[3] || 0;
        refs.birdGroup.visible = true;
        refs.birdState.isFlying = false;
      }
    }

    refs.playerGroup.position.set(data.player.x, data.player.y, data.player.z);
    refs.playerGroup.rotation.y = data.player.yaw || 0;
    refs.playerParts.velocity.set(0, 0, 0);

    if (s.weapon && WEAPON_STATS[s.weapon]) {
      gameState.weapon = "";
      setActiveWeapon(s.weapon);
    }

    const overlay = document.getElementById("gameover-overlay");
    if (overlay) overlay.classList.add("hidden");

    updateWeaponVisualGlow();
    updateDayNight(0, true);
    updateWorldStreaming();
    updateSunShadow();
    gameState.lastSaveLabel = "Loaded (" + (data.savedAt || "saved") + ")";
    if (gameState.inventoryOpen) renderInventoryModal();
    showCombatToast(isStartup ? "Resumed Saved Adventure! ([P] Save, [I] Journal)" : "Loaded Saved Game!", 2.0);
    return true;
  } catch (err) {
    if (!isStartup) showCombatToast("Load failed: " + (err && err.message ? err.message : "corrupt save"), 2.0);
    return false;
  }
}

export function clearSavedGame() {
  try {
    localStorage.removeItem(CONFIG.saveStorageKey);
    gameState.lastSaveLabel = "Save cleared";
    showCombatToast("Saved data cleared", 1.3);
    if (gameState.inventoryOpen) renderInventoryModal();
  } catch (_) {}
}

export function setupPhase9UIButtons() {
  if (hudRefs.dlgActionBtn) {
    hudRefs.dlgActionBtn.addEventListener("click", handleDialoguePrimaryOrClose);
  }
  if (hudRefs.dlgHealBtn) {
    hudRefs.dlgHealBtn.addEventListener("click", function () {
      gameState.health = CONFIG.maxHealth;
      gameState.stamina = CONFIG.maxStamina;
      spawnImpactSparks(refs.playerGroup.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x6ef7a8, 18);
      showCombatToast("Mira healed your wounds! (Full Health)", 1.6);
    });
  }
  if (hudRefs.dlgForgeBtn) {
    hudRefs.dlgForgeBtn.addEventListener("click", function () {
      toggleInventoryModal(true);
    });
  }
  if (hudRefs.dlgCloseBtn) {
    hudRefs.dlgCloseBtn.addEventListener("click", closeDialogue);
  }
  if (hudRefs.invCloseBtn) {
    hudRefs.invCloseBtn.addEventListener("click", function () { toggleInventoryModal(false); });
  }
  if (hudRefs.saveGameBtn) {
    hudRefs.saveGameBtn.addEventListener("click", saveGameToStorage);
  }
  if (hudRefs.loadGameBtn) {
    hudRefs.loadGameBtn.addEventListener("click", function () { loadGameFromStorage(false); });
  }
  if (hudRefs.clearSaveBtn) {
    hudRefs.clearSaveBtn.addEventListener("click", clearSavedGame);
  }
  if (hudRefs.advanceTimeBtn) {
    hudRefs.advanceTimeBtn.addEventListener("click", function () { advanceTimeOfDay(3); });
  }
}

export function hasSavedGame() {
  try {
    return Boolean(localStorage.getItem(CONFIG.saveStorageKey));
  } catch (_) {
    return false;
  }
}

export function startNewAdventure() {
  gameState.gold = 0;
  gameState.enemiesDefeated = 0;
  gameState.storyPart = 1;
  gameState.bossDefeated = false;
  gameState.materials = { wood: 0, ore: 0, crystal: 0, core: 0 };
  gameState.materialsCollected = { wood: 0, ore: 0, crystal: 0, core: 0 };
  gameState.weaponLevels = { sword: 1, bow: 1, spear: 1, dualswords: 1 };
  gameState.quests = { q1: "available", q2: "available", q3: "available", q4: "available", q5: "available" };
  gameState.timeOfDay = 0.36;
  gameState.screenMode = "playing";

  restartGame();
  if (hudRefs.startOverlay) hudRefs.startOverlay.classList.add("hidden");
  if (hudRefs.pauseOverlay) hudRefs.pauseOverlay.classList.add("hidden");
  if (hudRefs.endingOverlay) hudRefs.endingOverlay.classList.add("hidden");
  showCombatToast("Chapter I: Defeat 2 enemies in the Ancient Ruins!", 2.8);
}

export function openStartMenu() {
  closeDialogue();
  toggleInventoryModal(false);
  releasePointerLockForUI();
  gameState.screenMode = "start";
  if (hudRefs.pauseOverlay) hudRefs.pauseOverlay.classList.add("hidden");
  if (hudRefs.endingOverlay) hudRefs.endingOverlay.classList.add("hidden");
  if (hudRefs.startContinueBtn) {
    hudRefs.startContinueBtn.classList.toggle("hidden", !hasSavedGame());
  }
  if (hudRefs.startOverlay) hudRefs.startOverlay.classList.remove("hidden");
}

export function togglePauseMenu(forcePause) {
  const shouldPause = typeof forcePause === "boolean" ? forcePause : gameState.screenMode !== "paused";
  if (shouldPause) {
    closeDialogue();
    toggleInventoryModal(false);
    releasePointerLockForUI();
    gameState.screenMode = "paused";
    if (hudRefs.pauseStorySummary) {
      const ch = STORY_CHAPTERS[gameState.storyPart] || STORY_CHAPTERS[1];
      hudRefs.pauseStorySummary.textContent = ch.label + " — " + ch.getObjective();
    }
    if (hudRefs.pauseLoadBtn) hudRefs.pauseLoadBtn.disabled = !hasSavedGame();
    if (hudRefs.pauseOverlay) hudRefs.pauseOverlay.classList.remove("hidden");
  } else {
    gameState.screenMode = "playing";
    if (hudRefs.pauseOverlay) hudRefs.pauseOverlay.classList.add("hidden");
  }
}

export function openEndingScreen() {
  closeDialogue();
  toggleInventoryModal(false);
  releasePointerLockForUI();
  gameState.screenMode = "ending";

  let questsDone = 0;
  QUEST_DEFINITIONS.forEach(function (q) {
    if (gameState.quests[q.id] === "completed") questsDone++;
  });
  const bestLvl = Math.max(
    gameState.weaponLevels.sword,
    gameState.weaponLevels.bow,
    gameState.weaponLevels.spear,
    gameState.weaponLevels.dualswords
  );

  if (hudRefs.endingStats) {
    hudRefs.endingStats.innerHTML =
      "<div><strong>Enemies Defeated:</strong> " + gameState.enemiesDefeated + "</div>" +
      "<div><strong>Quests Completed:</strong> " + questsDone + " / " + QUEST_DEFINITIONS.length + "</div>" +
      "<div><strong>Gold Earned:</strong> " + gameState.gold + "</div>" +
      "<div><strong>Highest Weapon:</strong> Lv." + bestLvl + " / 4</div>";
  }
  if (hudRefs.endingOverlay) hudRefs.endingOverlay.classList.remove("hidden");
}

export function setupPhase10Menus() {
  if (hudRefs.pauseMenuBtn) {
    hudRefs.pauseMenuBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      if (gameState.screenMode === "playing" && !gameState.isDead) togglePauseMenu(true);
      else if (gameState.screenMode === "paused") togglePauseMenu(false);
    });
  }
  if (hudRefs.startNewBtn) {
    hudRefs.startNewBtn.addEventListener("click", startNewAdventure);
  }
  if (hudRefs.startContinueBtn) {
    hudRefs.startContinueBtn.addEventListener("click", function () {
      if (loadGameFromStorage(false)) {
        gameState.screenMode = "playing";
        if (hudRefs.startOverlay) hudRefs.startOverlay.classList.add("hidden");
      }
    });
  }
  if (hudRefs.startControlsBtn) {
    hudRefs.startControlsBtn.addEventListener("click", function () {
      const list = document.getElementById("controls-list");
      const btn = document.getElementById("toggle-controls-btn");
      if (list && btn) {
        const collapsed = list.classList.toggle("collapsed");
        btn.textContent = collapsed ? "Show [H]" : "Hide [H]";
      }
    });
  }
  if (hudRefs.pauseResumeBtn) {
    hudRefs.pauseResumeBtn.addEventListener("click", function () { togglePauseMenu(false); });
  }
  if (hudRefs.pauseJournalBtn) {
    hudRefs.pauseJournalBtn.addEventListener("click", function () {
      gameState.screenMode = "playing";
      if (hudRefs.pauseOverlay) hudRefs.pauseOverlay.classList.add("hidden");
      toggleInventoryModal(true);
    });
  }
  if (hudRefs.pauseSaveBtn) {
    hudRefs.pauseSaveBtn.addEventListener("click", saveGameToStorage);
  }
  if (hudRefs.pauseLoadBtn) {
    hudRefs.pauseLoadBtn.addEventListener("click", function () {
      if (loadGameFromStorage(false)) {
        togglePauseMenu(false);
      }
    });
  }
  if (hudRefs.pauseTitleBtn) {
    hudRefs.pauseTitleBtn.addEventListener("click", openStartMenu);
  }
  if (hudRefs.endingExploreBtn) {
    hudRefs.endingExploreBtn.addEventListener("click", function () {
      gameState.screenMode = "playing";
      if (hudRefs.endingOverlay) hudRefs.endingOverlay.classList.add("hidden");
    });
  }
  if (hudRefs.endingRestartBtn) {
    hudRefs.endingRestartBtn.addEventListener("click", startNewAdventure);
  }

  if (hudRefs.startContinueBtn) {
    hudRefs.startContinueBtn.classList.toggle("hidden", !hasSavedGame());
  }
}

export function applyGraphicsSettings(qualityName, skipSave) {
  const q = GRAPHICS_PRESETS[qualityName] ? qualityName : "medium";
  const preset = GRAPHICS_PRESETS[q];
  gameState.graphicsQuality = q;

  CONFIG.propDrawRadius = preset.propDrawRadius;
  CONFIG.landmarkDrawRadius = preset.landmarkDrawRadius;

  if (refs.renderer) {
    refs.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatioCap));
    refs.renderer.shadowMap.enabled = preset.shadows;
    refs.renderer.setSize(window.innerWidth, window.innerHeight);
  }
  if (refs.sunLight) {
    refs.sunLight.castShadow = preset.shadows;
    if (refs.sunLight.shadow && refs.sunLight.shadow.mapSize.width !== preset.shadowSize) {
      refs.sunLight.shadow.mapSize.width = preset.shadowSize;
      refs.sunLight.shadow.mapSize.height = preset.shadowSize;
      if (refs.sunLight.shadow.map) {
        refs.sunLight.shadow.map.dispose();
        refs.sunLight.shadow.map = null;
      }
    }
  }
  if (refs.scene && refs.scene.fog) {
    refs.scene.fog.density = preset.fogDensity;
  }

  const gfxBtns = document.querySelectorAll(".gfx-btn[data-gfx]");
  for (let i = 0; i < gfxBtns.length; i++) {
    gfxBtns[i].classList.toggle("active", gfxBtns[i].getAttribute("data-gfx") === q);
  }

  if (!skipSave) {
    try {
      localStorage.setItem("aethelgard_graphics_v1", JSON.stringify({
        quality: q,
        sound: gameState.soundEnabled
      }));
    } catch (_) {}
    showCombatToast("Graphics set to " + q.toUpperCase(), 1.2);
  }
}

export function updateSoundButtonsUI() {
  const s1 = document.getElementById("start-sound-btn");
  const s2 = document.getElementById("pause-sound-btn");
  const label = gameState.soundEnabled ? "Sound: ON" : "Sound: OFF";
  [s1, s2].forEach(function (btn) {
    if (!btn) return;
    btn.textContent = label;
    btn.classList.toggle("active", gameState.soundEnabled);
  });
}

export function toggleSoundEnabled() {
  gameState.soundEnabled = !gameState.soundEnabled;
  if (gameState.soundEnabled) SoundFX.uiClick();
  updateSoundButtonsUI();
  try {
    localStorage.setItem("aethelgard_graphics_v1", JSON.stringify({
      quality: gameState.graphicsQuality,
      sound: gameState.soundEnabled
    }));
  } catch (_) {}
}

export function loadGraphicsAndAudioPrefs() {
  try {
    const raw = localStorage.getItem("aethelgard_graphics_v1");
    if (!raw) return;
    const prefs = JSON.parse(raw);
    if (prefs && GRAPHICS_PRESETS[prefs.quality]) {
      gameState.graphicsQuality = prefs.quality;
    }
    if (prefs && typeof prefs.sound === "boolean") {
      gameState.soundEnabled = prefs.sound;
    }
  } catch (_) {}
}

export function setupPhase11Settings() {
  const gfxBtns = document.querySelectorAll(".gfx-btn[data-gfx]");
  for (let i = 0; i < gfxBtns.length; i++) {
    gfxBtns[i].addEventListener("click", function () {
      SoundFX.unlock();
      SoundFX.uiClick();
      applyGraphicsSettings(this.getAttribute("data-gfx"), false);
    });
  }
  const s1 = document.getElementById("start-sound-btn");
  const s2 = document.getElementById("pause-sound-btn");
  [s1, s2].forEach(function (btn) {
    if (btn) btn.addEventListener("click", toggleSoundEnabled);
  });
  updateSoundButtonsUI();
}

