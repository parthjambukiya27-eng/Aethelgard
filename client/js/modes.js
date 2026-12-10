// ============================================================================
// GAME MODES CONTROLLER (/client/js/modes.js)
// 1. Story Mode: ordered chapters, text cutscenes, quests, bosses, unlocks.
// 2. Survival/Adventure Mode: hunger, gathering, crafting, camp & night fury.
// ============================================================================
import { CONFIG, WEAPON_STATS, MATERIAL_INFO } from "./config.js";
import {
  WEAPON_CATALOG,
  VEHICLE_CATALOG,
  SPELL_CATALOG,
  getAllCatalogItems,
  getDynamicStoryPlan,
  getStoryChapterBounds,
  getStoryItemsUnlockedAt,
  resolveOwnedCatalogItems,
  computeSurvivalLevel
} from "./catalog.js";
import { gameState, refs, addCollectedMaterial, refreshDynamicStoryChapters } from "./state.js";
import { SoundFX } from "./audio.js";
import { spawnImpactSparks, showCombatToast } from "./effects.js";
import {
  getTerrainHeight,
  isNightTime,
  updateDayNight,
  addBoxCollider,
  addCampCylinderCollider,
  clearCampColliders
} from "./world.js";

const modeHooks = {
  onCheckpoint: null,
  onEnding: null,
  onInventoryRefresh: null,
  onEquipItem: null
};

export function registerModeHooks(hooks) {
  if (hooks.onCheckpoint) modeHooks.onCheckpoint = hooks.onCheckpoint;
  if (hooks.onEnding) modeHooks.onEnding = hooks.onEnding;
  if (hooks.onInventoryRefresh) modeHooks.onInventoryRefresh = hooks.onInventoryRefresh;
  if (hooks.onEquipItem) modeHooks.onEquipItem = hooks.onEquipItem;
}

// ----------------------------------------------------------------------------
// 1. STORY MODE: DYNAMIC CUTSCENES, CHAPTERS, TUTORIALS & ORDERED UNLOCKS
// ----------------------------------------------------------------------------
export const STORY_CUTSCENES = {};

export function getStoryCutsceneDef(chapterNum) {
  const plan = getDynamicStoryPlan();
  const bounds = plan.bounds;
  const ch = Math.max(1, Math.min(bounds.epilogueChapter, Math.floor(Number(chapterNum) || 1)));

  if (ch === 1) {
    const ch1Meta = plan.chapters[1];
    return {
      eyebrow: ch1Meta ? ch1Meta.eyebrow : "CHAPTER 1 — AWAKENING",
      title: ch1Meta ? ch1Meta.title : "Shadows Over the Courtyard",
      slides: [
        "Once-peaceful Aethelgard lies beneath the shadow of Malakor, the Iron Sovereign. Ancient constructs now patrol the northern archway and outer wilds.",
        "You begin armed ONLY with your Basic Sword & Shield [1] — no bow, no spells, no steed yet. Defeat 2 Courtyard raiders (or speak with Hunter Lyra [T]) to unlock: " + (ch1Meta ? ch1Meta.unlockSummary : "Ancient Bow") + "."
      ]
    };
  }

  if (ch >= bounds.epilogueChapter) {
    const epiUnlocks = getStoryItemsUnlockedAt(bounds.epilogueChapter);
    const epiNames = epiUnlocks.length ? (" Final relic unlocked: " + epiUnlocks.map((it) => it.label).join(" + ") + "!") : "";
    return {
      eyebrow: "EPILOGUE — DAWN OF AETHELGARD",
      title: "The Sun Crown Restored",
      slides: [
        "Malakor collapses inside the Citadel Keep, and his dark sorcery scatters into golden morning mist across Sunlit Village, Whispering Forest, Scorched Desert, and Frostpeak Mountains.",
        "Every unlocked relic, spell, and mount of Aethelgard now answers your call freely across all regions." + epiNames + " Thank you for completing Story Mode!"
      ]
    };
  }

  const prevMeta = plan.chapters[ch - 1];
  const curMeta = plan.chapters[ch];
  const unlockedItems = getStoryItemsUnlockedAt(ch);
  const unlockNames = unlockedItems.length
    ? unlockedItems.map((it) => it.label + (it.storyUnlock && it.storyUnlock.isFreeBonus ? " (Free Bonus)" : "")).join(" & ")
    : "Chapter Milestone Rewards";

  return {
    eyebrow: curMeta ? curMeta.eyebrow : ("CHAPTER " + ch),
    title: curMeta ? curMeta.title : ("Chapter " + ch),
    slides: [
      (prevMeta ? (prevMeta.title + " complete! ") : "") + "Unlocked: " + unlockNames + ". After this scene, a short New Item Tutorial will walk you through the controls.",
      (curMeta ? (curMeta.npcHint + " Objective: " + curMeta.requirementLabel + " -> Unlocks " + curMeta.unlockSummary + ".") : "Press onward across Aethelgard!")
    ]
  };
}

export function rebuildDynamicStoryCutscenes() {
  const bounds = getStoryChapterBounds();
  Object.keys(STORY_CUTSCENES).forEach((k) => delete STORY_CUTSCENES[k]);
  for (let ch = 1; ch <= bounds.epilogueChapter; ch++) {
    STORY_CUTSCENES[ch] = getStoryCutsceneDef(ch);
  }
}

rebuildDynamicStoryCutscenes();

let activeCutsceneState = null;
let activeTutorialState = null;

function releaseCursorLock() {
  if (document.pointerLockElement && document.exitPointerLock) {
    try { document.exitPointerLock(); } catch (_) {}
  }
}

export function renderCutsceneOverlay() {
  const overlay = document.getElementById("cutscene-overlay");
  if (!overlay || !activeCutsceneState) return;
  const cs = activeCutsceneState.def;
  const idx = activeCutsceneState.slideIndex;

  const eyebrowEl = document.getElementById("cutscene-eyebrow");
  const titleEl = document.getElementById("cutscene-title");
  const textEl = document.getElementById("cutscene-text");
  const stepEl = document.getElementById("cutscene-step");
  const nextBtn = document.getElementById("cutscene-next-btn");

  if (eyebrowEl) eyebrowEl.textContent = cs.eyebrow;
  if (titleEl) titleEl.textContent = cs.title;
  if (textEl) textEl.textContent = cs.slides[idx] || "";
  if (stepEl) stepEl.textContent = (idx + 1) + " / " + cs.slides.length;
  if (nextBtn) {
    nextBtn.textContent = idx + 1 < cs.slides.length ? "Continue [Space / Enter]" : "Begin Chapter [Space / Enter]";
  }
}

export function playCutscene(cutsceneId, onFinishCallback) {
  rebuildDynamicStoryCutscenes();
  const def = STORY_CUTSCENES[cutsceneId] || getStoryCutsceneDef(cutsceneId);
  if (!def) {
    if (onFinishCallback) onFinishCallback();
    return;
  }
  if (!gameState.storyProgress.seenCutscenes.includes(cutsceneId)) {
    gameState.storyProgress.seenCutscenes.push(cutsceneId);
  }
  activeCutsceneState = {
    id: cutsceneId,
    def: def,
    slideIndex: 0,
    onFinish: onFinishCallback || null
  };
  gameState.cutsceneOpen = true;
  gameState.isAiming = false;
  gameState.isBlocking = false;
  if (typeof document !== "undefined" && document.body && document.body.classList) {
    document.body.classList.add("cutscene-active");
  }
  releaseCursorLock();
  renderCutsceneOverlay();
  const overlay = document.getElementById("cutscene-overlay");
  if (overlay) overlay.classList.remove("hidden");
}

export function closeCutscene() {
  const cb = activeCutsceneState ? activeCutsceneState.onFinish : null;
  activeCutsceneState = null;
  gameState.cutsceneOpen = false;
  if (typeof document !== "undefined" && document.body && document.body.classList) {
    document.body.classList.remove("cutscene-active");
  }
  const overlay = document.getElementById("cutscene-overlay");
  if (overlay) overlay.classList.add("hidden");
  if (cb) cb();
}

export function advanceCutscene() {
  if (!activeCutsceneState) return;
  SoundFX.uiClick();
  if (activeCutsceneState.slideIndex + 1 < activeCutsceneState.def.slides.length) {
    activeCutsceneState.slideIndex += 1;
    renderCutsceneOverlay();
  } else {
    closeCutscene();
  }
}

export function syncLocalCatalogOwnership() {
  const sp = gameState.storyProgress || {};
  const sv = gameState.survival || {};
  const owned = resolveOwnedCatalogItems({
    mode: gameState.gameMode,
    storyChapter: sp.chapter || gameState.storyPart || 1,
    survivalLevel: sv.level || 1,
    legacyWeapons: sp.unlockedWeapons,
    legacySpells: sp.unlockedSpells,
    legacyVehicles: sp.unlockedMounts
  });
  gameState.ownership = owned;
  if (gameState.storyProgress) {
    gameState.storyProgress.unlockedWeapons = owned.weapons.slice();
    gameState.storyProgress.unlockedSpells = owned.spells.slice();
    gameState.storyProgress.unlockedMounts = owned.vehicles.slice();
  }
  return owned;
}

export function isWeaponUnlocked(weaponName) {
  if (gameState.ownership && Array.isArray(gameState.ownership.weapons)) {
    return gameState.ownership.weapons.includes(weaponName);
  }
  if (gameState.gameMode !== "story") return true;
  const list = (gameState.storyProgress && gameState.storyProgress.unlockedWeapons) || ["sword"];
  return list.includes(weaponName);
}

export function isSpellUnlocked(spellId) {
  if (gameState.ownership && Array.isArray(gameState.ownership.spells)) {
    return gameState.ownership.spells.includes(spellId);
  }
  const list = (gameState.storyProgress && gameState.storyProgress.unlockedSpells) || [];
  return list.includes(spellId);
}

export function isMountUnlocked(mountKey) {
  if (gameState.ownership && Array.isArray(gameState.ownership.vehicles)) {
    return gameState.ownership.vehicles.includes(mountKey);
  }
  if (gameState.gameMode !== "story") return true;
  const list = (gameState.storyProgress && gameState.storyProgress.unlockedMounts) || [];
  return list.includes(mountKey);
}

function renderItemTutorialOverlay() {
  if (!activeTutorialState) return;
  const item = activeTutorialState.items[activeTutorialState.index];
  if (!item) return;

  const eyebrowEl = document.getElementById("tut-eyebrow");
  const freeBadgeEl = document.getElementById("tut-free-badge");
  const titleEl = document.getElementById("tut-title");
  const statsEl = document.getElementById("tut-stats");
  const controlsEl = document.getElementById("tut-controls");
  const tipEl = document.getElementById("tut-tip");
  const stepEl = document.getElementById("tut-step");
  const equipBtn = document.getElementById("tut-equip-btn");
  const nextBtn = document.getElementById("tut-next-btn");

  const catLabel = (item.category || "item").toUpperCase();
  const isFree = Boolean(item.storyUnlock && item.storyUnlock.isFreeBonus);
  if (eyebrowEl) {
    eyebrowEl.textContent = "NEW " + catLabel + " UNLOCKED • CH." + activeTutorialState.chapterCleared + " COMPLETE";
  }
  if (freeBadgeEl) freeBadgeEl.classList.toggle("hidden", !isFree);
  if (titleEl) titleEl.textContent = item.label || item.id;
  if (statsEl) statsEl.textContent = item.summary || (item.storyUnlock && item.storyUnlock.description) || "";
  if (controlsEl) {
    controlsEl.textContent = (item.tutorial && item.tutorial.controls) ||
      (item.category === "vehicle" ? "Press [G] near mount to ride / dismount" : "Select from HUD or Weapon Wheel [Tab]");
  }
  if (tipEl) {
    tipEl.textContent = (item.tutorial && item.tutorial.tip) ||
      (item.storyUnlock && item.storyUnlock.description) ||
      "Test your newly unlocked gear in the world!";
  }
  if (stepEl) {
    stepEl.textContent = (activeTutorialState.index + 1) + " / " + activeTutorialState.items.length;
  }
  if (equipBtn) {
    const canEquip = item.category === "weapon" || item.category === "spell";
    equipBtn.classList.toggle("hidden", !canEquip);
    equipBtn.textContent = item.category === "spell" ? "Select Spell & Try" : "Equip & Try Now";
  }
  if (nextBtn) {
    nextBtn.textContent = activeTutorialState.index + 1 < activeTutorialState.items.length
      ? "Next New Item [Space]"
      : "Got It [Space / Enter]";
  }
}

export function openItemTutorialQueue(items, chapterCleared, onFinishCallback) {
  const list = Array.isArray(items) ? items.filter(Boolean) : [];
  if (list.length === 0) {
    if (onFinishCallback) onFinishCallback();
    return;
  }
  activeTutorialState = {
    items: list,
    index: 0,
    chapterCleared: chapterCleared || 1,
    onFinish: onFinishCallback || null
  };
  gameState.tutorialOpen = true;
  gameState.isAiming = false;
  gameState.isBlocking = false;
  releaseCursorLock();
  renderItemTutorialOverlay();
  const overlay = document.getElementById("item-tutorial-overlay");
  if (overlay) overlay.classList.remove("hidden");
}

export function closeItemTutorial() {
  const cb = activeTutorialState ? activeTutorialState.onFinish : null;
  activeTutorialState = null;
  gameState.tutorialOpen = false;
  const overlay = document.getElementById("item-tutorial-overlay");
  if (overlay) overlay.classList.add("hidden");
  if (cb) cb();
}

export function advanceItemTutorial() {
  if (!activeTutorialState) return;
  SoundFX.uiClick();
  if (activeTutorialState.index + 1 < activeTutorialState.items.length) {
    activeTutorialState.index += 1;
    renderItemTutorialOverlay();
  } else {
    closeItemTutorial();
  }
}

export function equipCurrentTutorialItem() {
  if (!activeTutorialState) return;
  const item = activeTutorialState.items[activeTutorialState.index];
  if (item && modeHooks.onEquipItem) {
    modeHooks.onEquipItem(item);
  }
  advanceItemTutorial();
}

function unlockStoryItemsForChapter(chapterNum) {
  const sp = gameState.storyProgress;
  const newlyUnlocked = [];
  getAllCatalogItems().forEach(function (item) {
    if (!item || !item.storyUnlock || item.storyUnlock.chapter > chapterNum) return;
    if (item.category === "weapon") {
      if (!sp.unlockedWeapons.includes(item.id)) {
        sp.unlockedWeapons.push(item.id);
        newlyUnlocked.push(item);
      }
    } else if (item.category === "spell") {
      if (!sp.unlockedSpells.includes(item.id)) {
        sp.unlockedSpells.push(item.id);
        newlyUnlocked.push(item);
      }
    } else if (item.category === "vehicle") {
      if (!sp.unlockedMounts.includes(item.id)) {
        sp.unlockedMounts.push(item.id);
        newlyUnlocked.push(item);
      }
    }
  });
  syncLocalCatalogOwnership();
  if (gameState.ownership && gameState.ownership.spells && gameState.ownership.spells.length > 0 && !gameState.activeSpell) {
    gameState.activeSpell = gameState.ownership.spells[0];
  }
  return newlyUnlocked;
}

export function getBossKeyForEnemy(en) {
  if (!en) return null;
  if (en.isBoss) return "malakor";
  if (en.name === "Forest Shadow Stalker") return "forest_stalker";
  if (en.name === "Desert Obsidian Brute") return "desert_brute";
  if (en.name === "Summit Obsidian Brute") return "mountain_brute";
  if (en.name === "Gate Shadow Stalker") return "gate_stalker";
  if (en.name === "Grotto Flame Guardian") return "grotto_guardian";
  if (en.name === "Hollow Boneguard") return "hollow_warden";
  if (en.name === "Moonlight Warden") return "moonlight_warden";
  if (en.name === "Sun Temple Colossus") return "sun_colossus";
  return null;
}

export function recordStoryEnemyDefeat(en) {
  if (gameState.gameMode !== "story") return;
  const bossKey = getBossKeyForEnemy(en);
  if (bossKey && !gameState.storyProgress.bossesDefeated.includes(bossKey)) {
    gameState.storyProgress.bossesDefeated.push(bossKey);
    if (bossKey !== "malakor") {
      showCombatToast("Story Boss Defeated: " + en.name + "!", 2.5);
    }
  }
  updateStoryProgression();
}

function isStoryChapterComplete(ch, meta, sp) {
  const mc = gameState.materialsCollected || {};
  const m = gameState.materials || {};
  const shrines = Array.isArray(gameState.claimedShrines) ? gameState.claimedShrines : [];
  if (ch === 1) return gameState.enemiesDefeated >= 2;
  if (ch === 2) return Math.max(mc.wood || 0, m.wood || 0) >= 3 || gameState.quests.q1 === "completed";
  if (ch === 3) return sp.bossesDefeated.includes("grotto_guardian") || shrines.includes("lore_crystal_grotto");
  if (ch === 4) return Math.max(mc.ore || 0, m.ore || 0) >= 3 || gameState.quests.q2 === "completed";
  if (ch === 5) return sp.bossesDefeated.includes("desert_brute");
  if (ch === 6) return sp.bossesDefeated.includes("forest_stalker");
  if (ch === 7) return sp.bossesDefeated.includes("hollow_warden") || gameState.enemiesDefeated >= 8;
  if (ch === 8) return sp.bossesDefeated.includes("moonlight_warden") || shrines.includes("lore_moontemple") || gameState.enemiesDefeated >= 10;
  if (ch === 9) return sp.bossesDefeated.includes("gate_stalker") || gameState.quests.q5 === "completed";
  if (ch === 10) return sp.bossesDefeated.includes("sun_colossus") || shrines.includes("lore_suntemple") || gameState.enemiesDefeated >= 12;
  if (ch === 11) return sp.bossesDefeated.includes("mountain_brute");
  if (meta && meta.isFinale) return Boolean(gameState.bossDefeated || sp.bossesDefeated.includes("malakor"));
  if (meta && meta.bossKey) return sp.bossesDefeated.includes(meta.bossKey);
  return gameState.enemiesDefeated >= Math.min(18, ch + 2);
}

export function updateStoryProgression() {
  if (gameState.gameMode !== "story") return;
  if (gameState.screenMode !== "playing" || gameState.isDead) return;

  const plan = refreshDynamicStoryChapters();
  const bounds = plan.bounds;
  const sp = gameState.storyProgress;
  const ch = sp.chapter || 1;
  if (ch >= bounds.epilogueChapter) return;

  const meta = plan.chapters[ch];
  if (!meta || !isStoryChapterComplete(ch, meta, sp)) return;

  const nextCh = ch + 1;
  sp.chapter = nextCh;
  gameState.storyPart = nextCh;
  const newlyUnlocked = unlockStoryItemsForChapter(nextCh);

  gameState.gold += meta.goldReward || 100;
  if (ch === 1) {
    gameState.arrows = Math.min(CONFIG.maxArrows, gameState.arrows + 10);
    addCollectedMaterial("ore", 1);
  } else if (ch === 2) {
    addCollectedMaterial("wood", 2);
  } else if (ch === 4 || ch === 8 || ch === 10) {
    addCollectedMaterial("core", 1);
  } else if (ch === 5) {
    addCollectedMaterial("crystal", 2);
  } else if (ch === 11) {
    gameState.birdFuel = CONFIG.birdMaxFuel;
    addCollectedMaterial("core", 2);
  }
  gameState.health = CONFIG.maxHealth;
  gameState.mana = CONFIG.maxMana;

  SoundFX.questComplete();
  const isEndingNow = nextCh >= bounds.epilogueChapter;
  if (modeHooks.onCheckpoint) {
    modeHooks.onCheckpoint(
      isEndingNow ? "boss_defeated" : "story_chapter",
      isEndingNow ? "Story Victory Saved!" : ("Chapter " + nextCh + " Checkpoint Saved!")
    );
  }

  playCutscene(nextCh, function () {
    const afterTutorials = isEndingNow
      ? function () { if (modeHooks.onEnding) modeHooks.onEnding(); }
      : null;
    if (newlyUnlocked.length > 0) {
      openItemTutorialQueue(newlyUnlocked, ch, afterTutorials);
    } else if (afterTutorials) {
      afterTutorials();
    }
  });
}

// ----------------------------------------------------------------------------
// 2. SURVIVAL / ADVENTURE MODE: HUNGER, CRAFTING, CAMP BUILDING, NIGHT BUFF
// ----------------------------------------------------------------------------
export const CRAFT_RECIPES = [
  {
    id: "rations",
    title: "Travel Rations (x2)",
    desc: "Restore +42 Hunger & +15 HP anytime with [U].",
    cost: { wood: 1, ore: 0, crystal: 0, core: 0 }
  },
  {
    id: "arrows",
    title: "Quiver Bundle (+10 Arrows)",
    desc: "Replenish Bow ammunition up to 20.",
    cost: { wood: 1, ore: 1, crystal: 0, core: 0 }
  },
  {
    id: "fuel",
    title: "Crystal Bird Fuel (+50 Fuel)",
    desc: "Charge your Flying Wooden Bird for exploration.",
    cost: { wood: 0, ore: 0, crystal: 1, core: 0 }
  },
  {
    id: "tonic",
    title: "Wilds Vitality Tonic",
    desc: "Full Health, Full Stamina & +25 Hunger.",
    cost: { wood: 1, ore: 0, crystal: 1, core: 0 }
  }
];

export const CAMP_BLUEPRINTS = [
  {
    kind: "campfire",
    title: "Stone Campfire",
    desc: "Warm glow at night, +3.5 HP/s nearby, unlocks Rest Until Dawn.",
    cost: { wood: 2, ore: 0, crystal: 0, core: 0 }
  },
  {
    kind: "tent",
    title: "Traveler Tent",
    desc: "Shelter that slows hunger drain nearby and marks camp.",
    cost: { wood: 3, ore: 0, crystal: 1, core: 0 }
  },
  {
    kind: "palisade",
    title: "Wooden Palisade Wall",
    desc: "Spiked timber barricade with solid collision to defend camp.",
    cost: { wood: 2, ore: 1, crystal: 0, core: 0 }
  },
  {
    kind: "watchtower",
    title: "Beacon Watchtower",
    desc: "Tall lantern tower lighting the wilds against night beasts.",
    cost: { wood: 3, ore: 2, crystal: 1, core: 0 }
  }
];

export function formatMatCost(cost) {
  const parts = [];
  if (cost.wood) parts.push(cost.wood + " Wood");
  if (cost.ore) parts.push(cost.ore + " Ore");
  if (cost.crystal) parts.push(cost.crystal + " Crystal");
  if (cost.core) parts.push(cost.core + " Core");
  return parts.join(" + ");
}

export function canAffordCost(cost) {
  return (
    gameState.materials.wood >= (cost.wood || 0) &&
    gameState.materials.ore >= (cost.ore || 0) &&
    gameState.materials.crystal >= (cost.crystal || 0) &&
    gameState.materials.core >= (cost.core || 0)
  );
}

export function spendMatCost(cost) {
  gameState.materials.wood -= cost.wood || 0;
  gameState.materials.ore -= cost.ore || 0;
  gameState.materials.crystal -= cost.crystal || 0;
  gameState.materials.core -= cost.core || 0;
}

export function getNightEnemyMultipliers() {
  if (gameState.gameMode === "survival" && isNightTime()) {
    return {
      active: true,
      damageMult: 1.45,
      speedMult: 1.28,
      noticeMult: 1.4,
      windupMult: 0.8
    };
  }
  return {
    active: false,
    damageMult: 1,
    speedMult: 1,
    noticeMult: 1,
    windupMult: 1
  };
}

export function eatSurvivalRation() {
  if (gameState.gameMode !== "survival") {
    showCombatToast("Hunger & Rations are active in Survival Mode.", 1.4);
    return false;
  }
  if ((gameState.survival.rations || 0) <= 0) {
    showCombatToast("No Rations! Press [K] to Craft Travel Rations from 1 Sun Wood.", 1.8);
    return false;
  }
  if (gameState.survival.hunger >= 99 && gameState.health >= CONFIG.maxHealth) {
    showCombatToast("Already full!", 1.1);
    return false;
  }
  gameState.survival.rations -= 1;
  gameState.survival.hunger = Math.min(100, gameState.survival.hunger + 42);
  if (refs.mp && refs.mp.isActive()) {
    refs.mp.onPlayerAction("eat_ration");
    showCombatToast("Ate Ration! (+42 Hunger, Healing via Server)", 1.5);
  } else {
    gameState.health = Math.min(CONFIG.maxHealth, gameState.health + 15);
    showCombatToast("Ate Ration! (+42 Hunger, +15 HP)", 1.5);
  }
  SoundFX.pickup(false);
  spawnImpactSparks(refs.playerGroup.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x8ef582, 10);
  if (gameState.survivalModalOpen) renderSurvivalModal();
  return true;
}

export function craftSurvivalItem(recipeId) {
  if (gameState.gameMode !== "survival") return;
  const rec = CRAFT_RECIPES.find(function (r) { return r.id === recipeId; });
  if (!rec) return;
  if (!canAffordCost(rec.cost)) {
    showCombatToast("Need " + formatMatCost(rec.cost), 1.4);
    return;
  }
  spendMatCost(rec.cost);
  if (recipeId === "rations") {
    gameState.survival.rations += 2;
    if (refs.mp && refs.mp.isActive()) refs.mp.onPlayerAction("craft_ration");
    showCombatToast("Crafted 2 Travel Rations! ([U] to Eat)", 1.6);
  } else if (recipeId === "arrows") {
    gameState.arrows = Math.min(CONFIG.maxArrows, gameState.arrows + 10);
    showCombatToast("Crafted +10 Arrows!", 1.4);
  } else if (recipeId === "fuel") {
    gameState.birdFuel = Math.min(CONFIG.birdMaxFuel, gameState.birdFuel + 50);
    gameState.birdFuelShowTimer = 3.0;
    showCombatToast("Crafted +50 Bird Fuel!", 1.4);
  } else if (recipeId === "tonic") {
    if (refs.mp && refs.mp.isActive()) {
      refs.mp.onPlayerAction("drink_tonic");
    } else {
      gameState.health = CONFIG.maxHealth;
    }
    gameState.stamina = CONFIG.maxStamina;
    gameState.survival.hunger = Math.min(100, gameState.survival.hunger + 25);
    showCombatToast("Drank Vitality Tonic! (Full HP/Stam, +25 Hunger)", 1.7);
  }
  SoundFX.questComplete();
  spawnImpactSparks(refs.playerGroup.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xffcf55, 14);
  renderSurvivalModal();
  if (gameState.inventoryOpen && modeHooks.onInventoryRefresh) modeHooks.onInventoryRefresh();
}

export function spawnCampStructureMesh(struct) {
  if (!refs.scene) return;
  const group = new THREE.Group();
  group.position.set(struct.x, struct.y, struct.z);
  group.rotation.y = struct.yaw || 0;

  const woodMat = new THREE.MeshLambertMaterial({ color: 0x6b4324 });
  const darkWoodMat = new THREE.MeshLambertMaterial({ color: 0x452a16 });
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x7a7770 });
  const canvasMat = new THREE.MeshLambertMaterial({ color: 0xdec89c, side: THREE.DoubleSide });
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xff8a24,
    emissive: 0xff4500,
    emissiveIntensity: 1.35,
    roughness: 0.3
  });

  let flameMesh = null;

  if (struct.kind === "campfire") {
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), stoneMat);
      stone.position.set(Math.cos(ang) * 0.58, 0.12, Math.sin(ang) * 0.58);
      group.add(stone);
    }
    for (let l = 0; l < 2; l++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 6), darkWoodMat);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = l === 0 ? 0.5 : -0.5;
      log.position.y = 0.12;
      group.add(log);
    }
    flameMesh = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.68, 6), emberMat);
    flameMesh.position.y = 0.42;
    group.add(flameMesh);

    const light = new THREE.PointLight(0xff8c38, 1.4, 15);
    light.position.y = 0.9;
    group.add(light);
    addCampCylinderCollider(struct.x, struct.z, 0.55, struct.y - 0.3, struct.y + 0.8);
  } else if (struct.kind === "tent") {
    const leftPanel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.1, 2.8), canvasMat);
    leftPanel.position.set(-0.72, 0.9, 0);
    leftPanel.rotation.z = -0.62;
    leftPanel.castShadow = true;
    group.add(leftPanel);

    const rightPanel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.1, 2.8), canvasMat);
    rightPanel.position.set(0.72, 0.9, 0);
    rightPanel.rotation.z = 0.62;
    rightPanel.castShadow = true;
    group.add(rightPanel);

    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.0, 6), woodMat);
    ridge.rotation.x = Math.PI / 2;
    ridge.position.y = 1.78;
    group.add(ridge);

    addCampCylinderCollider(struct.x, struct.z, 1.35, struct.y - 0.3, struct.y + 1.8);
  } else if (struct.kind === "palisade") {
    const fx = Math.sin(struct.yaw || 0);
    const fz = Math.cos(struct.yaw || 0);
    for (let s = -3; s <= 3; s++) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 2.5, 7), woodMat);
      post.position.set(s * 0.42, 1.25, 0);
      post.castShadow = true;
      group.add(post);

      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.45, 7), darkWoodMat);
      tip.position.set(s * 0.42, 2.7, 0);
      group.add(tip);
    }
    const cross = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.18, 0.22), darkWoodMat);
    cross.position.y = 1.3;
    group.add(cross);

    // 3 solid cylinder colliders along the wall width so collision matches wall orientation
    const rx = fz;
    const rz = -fx;
    [-1.0, 0, 1.0].forEach(function (off) {
      addCampCylinderCollider(struct.x + rx * off, struct.z + rz * off, 0.55, struct.y - 0.3, struct.y + 2.8);
    });
  } else if (struct.kind === "watchtower") {
    [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]].forEach(function (pt) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 4.6, 7), woodMat);
      post.position.set(pt[0], 2.3, pt[1]);
      post.castShadow = true;
      group.add(post);
    });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 2.1), darkWoodMat);
    deck.position.y = 3.5;
    deck.castShadow = true;
    group.add(deck);
    const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), emberMat);
    lantern.position.y = 4.2;
    group.add(lantern);
    const towerLight = new THREE.PointLight(0xffba52, 1.5, 22);
    towerLight.position.y = 4.3;
    group.add(towerLight);

    addBoxCollider(struct.x, struct.z, 1.85, 1.85, struct.y - 0.3, struct.y + 3.6, { isCampCollider: true });
  }

  refs.scene.add(group);
  refs.campMeshes.push({
    kind: struct.kind,
    group: group,
    flameMesh: flameMesh,
    phase: Math.random() * Math.PI * 2
  });
}

export function clearCampStructures() {
  for (let i = 0; i < refs.campMeshes.length; i++) {
    if (refs.scene && refs.campMeshes[i].group) {
      refs.scene.remove(refs.campMeshes[i].group);
    }
  }
  refs.campMeshes = [];
  clearCampColliders();
}

export function rebuildCampStructures() {
  clearCampStructures();
  if (gameState.gameMode !== "survival") return;
  const list = (gameState.survival && gameState.survival.campStructures) || [];
  for (let i = 0; i < list.length; i++) {
    spawnCampStructureMesh(list[i]);
  }
}

export function buildCampStructure(kind) {
  if (gameState.gameMode !== "survival") {
    showCombatToast("Camp building is unlocked in Survival / Adventure Mode!", 1.6);
    return;
  }
  const bp = CAMP_BLUEPRINTS.find(function (b) { return b.kind === kind; });
  if (!bp) return;
  if ((gameState.survival.campStructures || []).length >= 24) {
    showCombatToast("Maximum 24 camp structures reached!", 1.5);
    return;
  }
  if (!canAffordCost(bp.cost)) {
    showCombatToast("Need " + formatMatCost(bp.cost), 1.5);
    return;
  }

  const pPos = refs.playerGroup.position;
  const yaw = refs.playerGroup.rotation.y;
  const dist = kind === "palisade" ? 3.2 : (kind === "watchtower" || kind === "tent" ? 3.6 : 2.3);
  const bx = Math.max(-CONFIG.playableRadius + 4, Math.min(CONFIG.playableRadius - 4, pPos.x + Math.sin(yaw) * dist));
  const bz = Math.max(-CONFIG.playableRadius + 4, Math.min(CONFIG.playableRadius - 4, pPos.z + Math.cos(yaw) * dist));
  const by = getTerrainHeight(bx, bz);

  spendMatCost(bp.cost);
  const struct = { kind: kind, x: bx, y: by, z: bz, yaw: yaw };
  gameState.survival.campStructures.push(struct);
  spawnCampStructureMesh(struct);
  if (refs.mp && refs.mp.isActive()) refs.mp.onCampBuilt(struct);

  SoundFX.questComplete();
  spawnImpactSparks(new THREE.Vector3(bx, by + 1.0, bz), 0xffc663, 18);
  showCombatToast("Built " + bp.title + "!", 1.6);
  if (modeHooks.onCheckpoint) modeHooks.onCheckpoint("camp_built", "Camp Saved (" + bp.title + ")");
  renderSurvivalModal();
}

export function isNearCampStructure(kindList) {
  if (gameState.gameMode !== "survival" || !refs.playerGroup) return false;
  const pPos = refs.playerGroup.position;
  const list = (gameState.survival && gameState.survival.campStructures) || [];
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    if (kindList && !kindList.includes(s.kind)) continue;
    const d = Math.hypot(pPos.x - s.x, pPos.z - s.z);
    if (d <= 6.8 && Math.abs(pPos.y - s.y) <= 3.5) {
      return s.kind;
    }
  }
  return false;
}

export function restAtCamp() {
  if (gameState.gameMode !== "survival") return;
  if (!isNearCampStructure(["campfire", "tent"])) {
    showCombatToast("Walk near a Campfire or Tent you built to rest!", 1.8);
    return;
  }
  if ((gameState.survival.rations || 0) > 0 && gameState.survival.hunger < 80) {
    gameState.survival.rations -= 1;
    gameState.survival.hunger = Math.min(100, gameState.survival.hunger + 35);
  }
  if (refs.mp && refs.mp.isActive()) {
    refs.mp.onPlayerAction("rest_camp");
  } else {
    gameState.health = Math.min(CONFIG.maxHealth, gameState.health + 45);
  }
  gameState.stamina = CONFIG.maxStamina;
  if (isNightTime()) {
    gameState.survival.daysSurvived += 1;
  }
  gameState.timeOfDay = 0.28; // Dawn
  refs.lastTimeOfDayForSurvival = 0.28;
  updateDayNight(0, true);
  SoundFX.questComplete();
  spawnImpactSparks(refs.playerGroup.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xffe484, 18);
  showCombatToast("Rested at Camp until Dawn! (+45 HP)", 2.0);
  if (modeHooks.onCheckpoint) modeHooks.onCheckpoint("camp_built", "Camp Rest Saved!");
  renderSurvivalModal();
}

let starvationWarnCooldown = 0;
let mpCampfireTimer = 0;
let mpStarveTimer = 0;

export function updateSurvivalMode(dt) {
  // Animate placed campfires subtly
  for (let i = 0; i < refs.campMeshes.length; i++) {
    const cm = refs.campMeshes[i];
    if (cm.flameMesh) {
      cm.phase += dt * 9.5;
      const flicker = 0.88 + Math.sin(cm.phase) * 0.16;
      cm.flameMesh.scale.set(flicker, 0.92 + Math.cos(cm.phase * 1.3) * 0.2, flicker);
    }
  }

  if (gameState.gameMode !== "survival" || gameState.screenMode !== "playing" || gameState.isDead) {
    return;
  }

  const nextSurvLvl = computeSurvivalLevel({
    daysSurvived: gameState.survival.daysSurvived,
    nightKills: gameState.survival.nightKills,
    enemiesDefeated: gameState.enemiesDefeated,
    savedLevel: gameState.survival.level || 1
  });
  if (nextSurvLvl > (gameState.survival.level || 1)) {
    gameState.survival.level = nextSurvLvl;
    syncLocalCatalogOwnership();
    showCombatToast("Survival Level " + nextSurvLvl + " Reached!", 2.2);
  }

  // Track day rollovers across dawn (0.25)
  const prevT = refs.lastTimeOfDayForSurvival;
  const curT = gameState.timeOfDay;
  if (prevT > 0.75 && curT < 0.25) {
    gameState.survival.daysSurvived += 1;
    showCombatToast("Dawn! Survived Night #" + gameState.survival.daysSurvived, 2.4);
  }
  refs.lastTimeOfDayForSurvival = curT;

  const nearFire = isNearCampStructure(["campfire"]);
  const nearTent = isNearCampStructure(["tent"]);

  const mpActive = Boolean(refs.mp && refs.mp.isActive());
  if (nearFire && gameState.health < CONFIG.maxHealth) {
    if (mpActive) {
      mpCampfireTimer += dt;
      if (mpCampfireTimer >= 1.0) {
        mpCampfireTimer = 0;
        refs.mp.onPlayerAction("campfire_tick");
      }
    } else {
      gameState.health = Math.min(CONFIG.maxHealth, gameState.health + 3.5 * dt);
    }
  } else {
    mpCampfireTimer = 0;
  }

  const isExerting = gameState.actionLabel === "SPRINTING" || gameState.actionLabel === "GALLOPING" || gameState.attackType;
  let drainRate = isExerting ? 1.25 : 0.72;
  if (nearFire || nearTent) drainRate *= 0.45;

  gameState.survival.hunger = Math.max(0, gameState.survival.hunger - drainRate * dt);

  starvationWarnCooldown = Math.max(0, starvationWarnCooldown - dt);
  if (gameState.survival.hunger <= 0) {
    if (gameState.health > 1) {
      if (mpActive) {
        mpStarveTimer += dt;
        if (mpStarveTimer >= 1.0) {
          mpStarveTimer = 0;
          refs.mp.onPlayerAction("starvation_tick");
        }
      } else {
        gameState.health = Math.max(1, gameState.health - 2.0 * dt);
      }
    }
    if (starvationWarnCooldown <= 0) {
      starvationWarnCooldown = 7.5;
      showCombatToast("Starving! Press [U] to Eat Ration or [K] to Craft!", 2.2);
    }
  } else if (gameState.survival.hunger < 25 && starvationWarnCooldown <= 0) {
    starvationWarnCooldown = 14.0;
    showCombatToast("Hungry! Eat Rations [U] or build a Campfire [K].", 2.0);
  }
}

export function toggleSurvivalModal(forceOpen) {
  if (gameState.gameMode !== "survival") {
    showCombatToast("Crafting & Camp Building are in Survival Mode!", 1.6);
    return;
  }
  const next = typeof forceOpen === "boolean" ? forceOpen : !gameState.survivalModalOpen;
  gameState.survivalModalOpen = next;
  const overlay = document.getElementById("survival-overlay");
  if (next) {
    gameState.isAiming = false;
    gameState.isBlocking = false;
    releaseCursorLock();
    renderSurvivalModal();
    if (overlay) overlay.classList.remove("hidden");
  } else {
    if (overlay) overlay.classList.add("hidden");
  }
}

export function renderSurvivalModal() {
  const craftList = document.getElementById("surv-craft-list");
  const campList = document.getElementById("surv-camp-list");
  const statsEl = document.getElementById("surv-stats-summary");
  const restBtn = document.getElementById("surv-rest-btn");
  const eatBtn = document.getElementById("surv-eat-btn");

  if (statsEl) {
    const nightTag = isNightTime() ? "NIGHT (Enemies +45% DMG)" : "DAY";
    statsEl.textContent =
      "Hunger: " + Math.round(gameState.survival.hunger) + "/100  •  Rations: " + gameState.survival.rations +
      "  •  Camp Built: " + gameState.survival.campStructures.length + "/24  •  " + nightTag;
  }

  if (eatBtn) {
    eatBtn.disabled = gameState.survival.rations <= 0;
    eatBtn.textContent = "Eat Ration [U] (" + gameState.survival.rations + ")";
  }
  if (restBtn) {
    const near = Boolean(isNearCampStructure(["campfire", "tent"]));
    restBtn.disabled = !near;
    restBtn.textContent = near ? "Rest at Camp Until Dawn" : "Stand Near Campfire/Tent to Rest";
  }

  if (craftList) {
    craftList.innerHTML = "";
    CRAFT_RECIPES.forEach(function (rec) {
      const afford = canAffordCost(rec.cost);
      const row = document.createElement("div");
      row.className = "inv-item";

      const left = document.createElement("div");
      left.innerHTML =
        '<div class="inv-item-title">' + rec.title + "</div>" +
        '<div class="inv-item-sub">' + rec.desc + "<br>Cost: " + formatMatCost(rec.cost) + "</div>";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dlg-btn" + (afford ? " primary" : "");
      btn.disabled = !afford;
      btn.textContent = "Craft";
      btn.addEventListener("click", function () { craftSurvivalItem(rec.id); });

      row.appendChild(left);
      row.appendChild(btn);
      craftList.appendChild(row);
    });
  }

  if (campList) {
    campList.innerHTML = "";
    CAMP_BLUEPRINTS.forEach(function (bp) {
      const afford = canAffordCost(bp.cost);
      const row = document.createElement("div");
      row.className = "inv-item";

      const left = document.createElement("div");
      left.innerHTML =
        '<div class="inv-item-title">' + bp.title + "</div>" +
        '<div class="inv-item-sub">' + bp.desc + "<br>Cost: " + formatMatCost(bp.cost) + "</div>";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dlg-btn" + (afford ? " primary" : "");
      btn.disabled = !afford;
      btn.textContent = "Build Here";
      btn.addEventListener("click", function () { buildCampStructure(bp.kind); });

      row.appendChild(left);
      row.appendChild(btn);
      campList.appendChild(row);
    });
  }
}

export function getOnboardingSteps() {
  return ONBOARDING_STEPS;
}

export const ONBOARDING_STEPS = [
  {
    key: "move",
    title: "Move & Sprint",
    desc: "Hold [W][A][S][D] or Arrows to move across the Courtyard (hold [Shift] to sprint)."
  },
  {
    key: "camera",
    title: "Camera & Lock-On",
    desc: "Click screen to look around, Scroll to zoom, and press [Middle-Click] or [Q] to lock onto enemies."
  },
  {
    key: "attack",
    title: "Sword Combat",
    desc: "Press [Left-Click] or [J] for Light Slash, or [E] / [Shift+Click] for Heavy Cleave."
  },
  {
    key: "defend",
    title: "Block & Dodge Roll",
    desc: "Hold [Right-Click] to raise your Shield Block, or press [C] to Dodge Roll through hits."
  },
  {
    key: "explore",
    title: "Quests & Journal",
    desc: "Press [T] near glowing NPCs (Hunter Lyra ahead) or open Journal & Upgrades with [I]."
  }
];

function renderOnboardingTutorial() {
  if (typeof document === "undefined") return;
  const el = document.getElementById("onboarding-tutorial");
  if (!el) return;
  const ob = gameState.onboarding;
  const hide = !ob || !ob.active || gameState.screenMode !== "playing" || gameState.isDead ||
    gameState.cutsceneOpen || gameState.tutorialOpen || gameState.inventoryOpen ||
    gameState.survivalModalOpen || gameState.fastTravelOpen || gameState.settingsOpen ||
    Boolean(gameState.activeDialogueNpc);
  el.classList.toggle("hidden", hide);
  if (hide) return;

  const idx = Math.max(0, Math.min(ONBOARDING_STEPS.length - 1, ob.step || 0));
  const cur = ONBOARDING_STEPS[idx];
  const badge = document.getElementById("onb-step-badge");
  const title = document.getElementById("onb-title");
  const desc = document.getElementById("onb-desc");
  const dots = document.getElementById("onb-progress-dots");

  if (badge) badge.textContent = "TRAINING " + (idx + 1) + " / " + ONBOARDING_STEPS.length;
  if (title) title.textContent = cur.title;
  if (desc) desc.textContent = cur.desc;
  if (dots) {
    dots.textContent = "";
    for (let i = 0; i < ONBOARDING_STEPS.length; i++) {
      const dot = document.createElement("span");
      const done = Boolean(ob.doneKeys && ob.doneKeys[ONBOARDING_STEPS[i].key]);
      dot.className = "onb-dot" + (done ? " done" : (i === idx ? " active" : ""));
      dots.appendChild(dot);
    }
  }
}

export function startOnboardingTutorial(forceReplay) {
  let alreadyDone = false;
  if (!forceReplay) {
    try {
      alreadyDone = typeof localStorage !== "undefined" && localStorage.getItem("aethelgard_onboarded_v1") === "1";
    } catch (_) {}
  }
  if (alreadyDone) return false;

  const pPos = refs.playerGroup ? refs.playerGroup.position : { x: 0, z: 0 };
  gameState.onboarding = {
    active: true,
    completed: false,
    step: 0,
    doneKeys: {},
    startX: pPos.x || 0,
    startZ: pPos.z || 0,
    startYaw: null
  };
  renderOnboardingTutorial();
  return true;
}

export function skipOnboardingTutorial() {
  if (!gameState.onboarding) return;
  gameState.onboarding.active = false;
  gameState.onboarding.completed = true;
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem("aethelgard_onboarded_v1", "1");
  } catch (_) {}
  renderOnboardingTutorial();
  showCombatToast("Tutorial skipped — replay anytime in Settings.", 1.6);
}

export function completeOnboardingStep(stepKey) {
  const ob = gameState.onboarding;
  if (!ob || !ob.active) return false;
  if (!ob.doneKeys) ob.doneKeys = {};
  if (ob.doneKeys[stepKey]) return false;

  const prevStep = ob.step || 0;
  ob.doneKeys[stepKey] = true;
  while (ob.step < ONBOARDING_STEPS.length && ob.doneKeys[ONBOARDING_STEPS[ob.step].key]) {
    ob.step += 1;
  }

  if (ob.step >= ONBOARDING_STEPS.length) {
    ob.active = false;
    ob.completed = true;
    gameState.gold = (gameState.gold || 0) + 25;
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem("aethelgard_onboarded_v1", "1");
    } catch (_) {}
    SoundFX.questComplete();
    showCombatToast("Basics Training Complete! (+25 Gold)", 2.2);
    renderOnboardingTutorial();
    return true;
  }

  if (ob.step > prevStep) {
    SoundFX.pickup(false);
    if (refs.playerGroup) {
      ob.startX = refs.playerGroup.position.x;
      ob.startZ = refs.playerGroup.position.z;
    }
  }
  renderOnboardingTutorial();
  return ob.step > prevStep;
}

export function updateOnboardingTutorial(camYaw, lockedEnemyIdx) {
  const ob = gameState.onboarding;
  if (!ob || !ob.active) return;

  if (ob.startYaw === null && typeof camYaw === "number") {
    ob.startYaw = camYaw;
  }
  if (refs.playerGroup) {
    const dist = Math.hypot(refs.playerGroup.position.x - (ob.startX || 0), refs.playerGroup.position.z - (ob.startZ || 0));
    if (dist >= 2.2) {
      completeOnboardingStep("move");
    }
  }
  if ((typeof lockedEnemyIdx === "number" && lockedEnemyIdx >= 0) || (typeof camYaw === "number" && ob.startYaw !== null && Math.abs(camYaw - ob.startYaw) >= 0.35)) {
    completeOnboardingStep("camera");
  }
  if (gameState.isBlocking) {
    completeOnboardingStep("defend");
  }
  renderOnboardingTutorial();
}

export function setupModeOverlaysUI() {
  const csNext = document.getElementById("cutscene-next-btn");
  const csSkip = document.getElementById("cutscene-skip-btn");
  if (csNext) csNext.addEventListener("click", advanceCutscene);
  if (csSkip) csSkip.addEventListener("click", function () { SoundFX.uiClick(); closeCutscene(); });

  const tutNext = document.getElementById("tut-next-btn");
  const tutEquip = document.getElementById("tut-equip-btn");
  if (tutNext) tutNext.addEventListener("click", advanceItemTutorial);
  if (tutEquip) tutEquip.addEventListener("click", equipCurrentTutorialItem);

  const onbSkip = document.getElementById("onb-skip-btn");
  if (onbSkip) {
    onbSkip.addEventListener("click", function () {
      SoundFX.uiClick();
      skipOnboardingTutorial();
    });
  }

  const survClose = document.getElementById("surv-close-btn");
  const survEat = document.getElementById("surv-eat-btn");
  const survRest = document.getElementById("surv-rest-btn");
  const survOpenBtn = document.getElementById("hud-camp-btn");

  if (survClose) survClose.addEventListener("click", function () { toggleSurvivalModal(false); });
  if (survEat) survEat.addEventListener("click", eatSurvivalRation);
  if (survRest) survRest.addEventListener("click", restAtCamp);
  if (survOpenBtn) survOpenBtn.addEventListener("click", function (e) {
    e.stopPropagation();
    toggleSurvivalModal();
  });
}
