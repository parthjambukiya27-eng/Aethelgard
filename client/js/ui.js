// ============================================================================
// HUD, COMPASS, MINIMAP & INPUT HANDLERS
// ============================================================================
import { CONFIG, MATERIAL_INFO, WORLD_REGIONS, WORLD_ROADS, WEAPON_STATS, COMPASS_CARDINALS } from "./config.js";
import { gameState, keys, inputState, camState, refs, STORY_CHAPTERS, QUEST_DEFINITIONS } from "./state.js";
import { SoundFX } from "./audio.js";
import { showCombatToast } from "./effects.js";
import { getTerrainHeight, getRegionWeights, getRegionAt, getRiverInfo, advanceTimeOfDay, smoothstep, isNightTime, getWeatherLabel, isBadWeather } from "./world.js";
import { setActiveWeapon, tryJump, tryDodgeRoll, handlePrimaryAttack, handleSecondaryAttack, tryAttack, tryThrowSpear, isModalOpen, restartGame, getWeaponStatsSummary, toggleTargetLockOn } from "./player.js";
import { setActiveSpell, cycleActiveSpell, tryCastSpell, tryCastHiddenSpell, getSpellStatsSummary } from "./magic.js";
import { whistleForHorse, tryMountOrDismount, getChariotDriverPosition } from "./mounts.js";
import { getNearestVillager, tryTalkToNearestVillager, closeDialogue, handleDialoguePrimaryOrClose, toggleInventoryModal, toggleCollectionBook, toggleDungeonLogModal, saveGameToCloud, loadGameFromCloud, togglePauseMenu, toggleSettingsModal } from "./worldLife.js";
import { isWeaponUnlocked, isSpellUnlocked, advanceCutscene, closeCutscene, advanceItemTutorial, closeItemTutorial, toggleSurvivalModal, eatSurvivalRation, completeOnboardingStep } from "./modes.js";
import { VALID_WEAPON_IDS, VALID_SPELL_IDS, WEAPON_CATALOG, SPELL_CATALOG, VEHICLE_CATALOG } from "./catalog.js";
import { toggleFastTravelModal } from "./wildlife.js";
import { handleDungeonInteract, closeDungeonGateModal, closeDungeonClearModal, closeLeaderboardModal, ensureDungeonLog, DUNGEON_RANKS } from "./dungeons.js";
import { summonOrRecallEchoWarband, setAllyCommandMode, getAllyCommandLabel, getPlayerLevel, getMaxActiveAllies, getOathXpForNextRank, ensureOathState } from "./oath.js";
import { handleSecretsInteract, ensureDiscoveryState } from "./secrets.js";
import { HIDDEN_WEAPONS, HIDDEN_SPELLS, VALID_HIDDEN_WEAPON_IDS, VALID_HIDDEN_SPELL_IDS } from "./hiddenRelics.js";

export const hudRefs = {
  healthFill: document.getElementById("health-fill"),
  healthValue: document.getElementById("health-value"),
  staminaFill: document.getElementById("stamina-fill"),
  staminaValue: document.getElementById("stamina-value"),
  staminaTrack: document.getElementById("stamina-track"),
  manaFill: document.getElementById("mana-fill"),
  manaValue: document.getElementById("mana-value"),
  manaTrack: document.getElementById("mana-track"),
  slotSword: document.getElementById("slot-sword"),
  slotBow: document.getElementById("slot-bow"),
  slotSpear: document.getElementById("slot-spear"),
  slotDual: document.getElementById("slot-dualswords"),
  slotAxe: document.getElementById("slot-axe"),
  slotHammer: document.getElementById("slot-hammer"),
  openWheelBtn: document.getElementById("open-wheel-btn"),
  weaponWheelOverlay: document.getElementById("weapon-wheel-overlay"),
  weaponWheelBox: document.getElementById("weapon-wheel-box"),
  weaponWheelSvg: document.getElementById("weapon-wheel-svg"),
  weaponWheelLabels: document.getElementById("weapon-wheel-labels"),
  wheelWeaponName: document.getElementById("wheel-weapon-name"),
  wheelWeaponStats: document.getElementById("wheel-weapon-stats"),
  wheelWeaponHint: document.getElementById("wheel-weapon-hint"),
  weaponStats: document.getElementById("weapon-stats"),
  spellStats: document.getElementById("spell-stats"),
  spellSlotFireball: document.getElementById("spell-slot-fireball"),
  spellSlotFreeze: document.getElementById("spell-slot-freeze"),
  spellSlotLightning: document.getElementById("spell-slot-lightning"),
  spellSlotHeal: document.getElementById("spell-slot-heal"),
  spellSlotShield: document.getElementById("spell-slot-shield"),
  spellSlotDash: document.getElementById("spell-slot-dash"),
  spellCdFireball: document.getElementById("spell-cd-fireball"),
  spellCdFreeze: document.getElementById("spell-cd-freeze"),
  spellCdLightning: document.getElementById("spell-cd-lightning"),
  spellCdHeal: document.getElementById("spell-cd-heal"),
  spellCdShield: document.getElementById("spell-cd-shield"),
  spellCdDash: document.getElementById("spell-cd-dash"),
  arrowRow: document.getElementById("arrow-row"),
  ammoLabel: document.getElementById("ammo-label"),
  arrowValue: document.getElementById("arrow-value"),
  bowReticle: document.getElementById("bow-reticle"),
  crystalSight: document.getElementById("crystal-sight"),
  mountPrompt: document.getElementById("mount-prompt"),
  birdFuelRow: document.getElementById("bird-fuel-row"),
  birdFuelFill: document.getElementById("bird-fuel-fill"),
  birdFuelValue: document.getElementById("bird-fuel-value"),
  compassTrack: document.getElementById("compass-track"),
  regionBadge: document.getElementById("region-badge"),
  timeBadge: document.getElementById("time-badge"),
  weatherBadge: document.getElementById("weather-badge"),
  qtCount: document.getElementById("qt-count"),
  qtBody: document.getElementById("qt-body"),
  talkPrompt: document.getElementById("talk-prompt"),
  dialogueBox: document.getElementById("dialogue-box"),
  dlgSpeaker: document.getElementById("dlg-speaker"),
  dlgRole: document.getElementById("dlg-role"),
  dlgText: document.getElementById("dlg-text"),
  dlgQuestBox: document.getElementById("dlg-quest-box"),
  dlgQuestTitle: document.getElementById("dlg-quest-title"),
  dlgQuestDesc: document.getElementById("dlg-quest-desc"),
  dlgActionBtn: document.getElementById("dlg-action-btn"),
  dlgHealBtn: document.getElementById("dlg-heal-btn"),
  dlgForgeBtn: document.getElementById("dlg-forge-btn"),
  dlgCloseBtn: document.getElementById("dlg-close-btn"),
  inventoryOverlay: document.getElementById("inventory-overlay"),
  invGold: document.getElementById("inv-gold"),
  invSaveStatus: document.getElementById("inv-save-status"),
  invMaterialsList: document.getElementById("inv-materials-list"),
  invUpgradesList: document.getElementById("inv-upgrades-list"),
  invSpellUpgradesList: document.getElementById("inv-spell-upgrades-list"),
  invQuestsList: document.getElementById("inv-quests-list"),
  invQuestSummary: document.getElementById("inv-quest-summary"),
  invOathSummary: document.getElementById("inv-oath-summary"),
  invEchoesList: document.getElementById("inv-echoes-list"),
  oathRankLabel: document.getElementById("oath-rank-label"),
  oathXpValue: document.getElementById("oath-xp-value"),
  oathXpFill: document.getElementById("oath-xp-fill"),
  oathAllyStatus: document.getElementById("oath-ally-status"),
  summonEchoBtn: document.getElementById("summon-echo-btn"),
  allyCmdFollow: document.getElementById("ally-cmd-follow"),
  allyCmdAttack: document.getElementById("ally-cmd-attack"),
  allyCmdGuard: document.getElementById("ally-cmd-guard"),
  hiddenRelicStatus: document.getElementById("hidden-relic-status"),
  hiddenSpellBtn: document.getElementById("hidden-spell-btn"),
  openCollectionBtn: document.getElementById("open-collection-btn"),
  invCloseBtn: document.getElementById("inv-close-btn"),
  saveGameBtn: document.getElementById("save-game-btn"),
  loadGameBtn: document.getElementById("load-game-btn"),
  clearSaveBtn: document.getElementById("clear-save-btn"),
  advanceTimeBtn: document.getElementById("advance-time-btn"),
  storyChapterLabel: document.getElementById("story-chapter-label"),
  storyObjectiveLabel: document.getElementById("story-objective-label"),
  pauseMenuBtn: document.getElementById("pause-menu-btn"),
  bossHud: document.getElementById("boss-hud"),
  bossNameLabel: document.getElementById("boss-name-label"),
  bossPhaseBadge: document.getElementById("boss-phase-badge"),
  bossHealthFill: document.getElementById("boss-health-fill"),
  bossHpText: document.getElementById("boss-hp-text"),
  startOverlay: document.getElementById("start-overlay"),
  startStoryNewBtn: document.getElementById("start-story-new-btn"),
  startStoryContinueBtn: document.getElementById("start-story-continue-btn"),
  startSurvivalNewBtn: document.getElementById("start-survival-new-btn"),
  startSurvivalContinueBtn: document.getElementById("start-survival-continue-btn"),
  startControlsBtn: document.getElementById("start-controls-btn"),
  pauseOverlay: document.getElementById("pause-overlay"),
  pauseStorySummary: document.getElementById("pause-story-summary"),
  pauseResumeBtn: document.getElementById("pause-resume-btn"),
  pauseJournalBtn: document.getElementById("pause-journal-btn"),
  pauseCampBtn: document.getElementById("pause-camp-btn"),
  pauseSaveBtn: document.getElementById("pause-save-btn"),
  pauseLoadBtn: document.getElementById("pause-load-btn"),
  pauseTitleBtn: document.getElementById("pause-title-btn"),
  hungerRow: document.getElementById("hunger-row"),
  hungerFill: document.getElementById("hunger-fill"),
  hungerValue: document.getElementById("hunger-value"),
  hungerTrack: document.getElementById("hunger-track"),
  rationsBadge: document.getElementById("rations-badge"),
  survivalNightBadge: document.getElementById("survival-night-badge"),
  hudCampBtn: document.getElementById("hud-camp-btn"),
  endingOverlay: document.getElementById("ending-overlay"),
  endingStats: document.getElementById("ending-stats"),
  endingExploreBtn: document.getElementById("ending-explore-btn"),
  endingRestartBtn: document.getElementById("ending-restart-btn"),
  minimapCanvas: document.getElementById("minimap-canvas"),
  minimapCoords: document.getElementById("minimap-coords"),
  minimapMode: document.getElementById("minimap-mode"),
  fpsCounter: document.getElementById("fps-counter"),
  stateBadge: document.getElementById("state-badge"),
  damageFlash: document.getElementById("damage-flash"),
  damageDirIndicator: document.getElementById("damage-direction-indicator")
};

export function navigateVisibleMenu(delta) {
  if (typeof document === "undefined") return false;
  if ((gameState.screenMode !== "start" && gameState.screenMode !== "paused") || gameState.settingsOpen) return false;
  const activeTag = document.activeElement ? document.activeElement.tagName : "";
  if (activeTag === "INPUT" || activeTag === "TEXTAREA") return false;
  const overlayId = gameState.screenMode === "start" ? "start-overlay" : "pause-overlay";
  const overlay = document.getElementById(overlayId);
  if (!overlay) return false;
  const rawBtns = overlay.querySelectorAll("button");
  const btns = [];
  for (let i = 0; i < rawBtns.length; i++) {
    const b = rawBtns[i];
    if (b.classList.contains("hidden") || b.closest(".hidden")) continue;
    btns.push(b);
  }
  if (btns.length === 0) return false;
  const curIdx = btns.indexOf(document.activeElement);
  const step = delta >= 0 ? 1 : -1;
  const nextIdx = curIdx === -1 ? (step > 0 ? 0 : btns.length - 1) : (curIdx + step + btns.length) % btns.length;
  btns[nextIdx].focus();
  SoundFX.uiClick();
  return true;
}

export function wrapAnglePI(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function computeDirectionalHitDeg(dx, dz, camYaw) {
  const sinY = Math.sin(camYaw);
  const cosY = Math.cos(camYaw);
  const forwardProj = dx * (-sinY) + dz * (-cosY);
  const rightProj = dx * cosY + dz * (-sinY);
  return (Math.atan2(rightProj, forwardProj) * 180) / Math.PI;
}

export function initCompass() {
  if (!hudRefs.compassTrack) return;
  hudRefs.compassTrack.innerHTML = "";
  refs.compassPips = [];

  COMPASS_CARDINALS.forEach(function (c) {
    const el = document.createElement("span");
    el.className = "compass-mark" + (c.north ? " north" : "");
    el.textContent = c.label;
    hudRefs.compassTrack.appendChild(el);
    refs.compassPips.push({ kind: "cardinal", angle: c.angle, el: el });
  });

  WORLD_REGIONS.forEach(function (reg) {
    const el = document.createElement("span");
    el.className = "compass-pip";
    el.style.color = reg.color;
    el.textContent = "◆ " + reg.short;
    hudRefs.compassTrack.appendChild(el);
    refs.compassPips.push({ kind: "region", region: reg, el: el });
  });
}

export function updateCompass() {
  if (!hudRefs.compassTrack || refs.compassPips.length === 0 || !refs.playerGroup) return;
  const px = refs.playerGroup.position.x;
  const pz = refs.playerGroup.position.z;
  const heading = Math.atan2(-Math.sin(camState.yaw), -Math.cos(camState.yaw));
  const stripEl = hudRefs.compassTrack.parentElement;
  const stripW = (stripEl && stripEl.clientWidth) ? stripEl.clientWidth : 256;
  const halfW = stripW * 0.5;
  const pxPerRad = 155;

  for (let i = 0; i < refs.compassPips.length; i++) {
    const item = refs.compassPips[i];
    let targetAngle = item.angle;
    let skip = false;

    if (item.kind === "region") {
      if (gameState.inDungeon) {
        skip = true;
      } else {
        const dx = item.region.x - px;
        const dz = item.region.z - pz;
        const dist = Math.hypot(dx, dz);
        if (dist < 14) {
          skip = true;
        } else {
          targetAngle = Math.atan2(dx, -dz);
        }
      }
    }

    if (skip) {
      item.el.style.display = "none";
      continue;
    }

    const rel = wrapAnglePI(targetAngle - heading);
    const xPos = halfW + rel * pxPerRad;
    if (xPos < 8 || xPos > stripW - 8) {
      item.el.style.display = "none";
    } else {
      item.el.style.display = "block";
      item.el.style.left = xPos.toFixed(1) + "px";
    }
  }

  if (hudRefs.regionBadge) {
    hudRefs.regionBadge.textContent = (gameState.inDungeon && refs.activeDungeon && refs.activeDungeon.def)
      ? refs.activeDungeon.def.name
      : getRegionAt(px, pz);
  }
}

export function initMinimapBackground() {
  const size = 260;
  const worldSpan = CONFIG.worldHalfSize * 2;
  const off = document.createElement("canvas");
  off.width = size;
  off.height = size;
  const ctx = off.getContext("2d");
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let py = 0; py < size; py++) {
    const wz = (py / size - 0.5) * worldSpan;
    for (let px = 0; px < size; px++) {
      const wx = (px / size - 0.5) * worldSpan;
      const h = getTerrainHeight(wx, wz);
      const w = getRegionWeights(wx, wz);
      const rInfo = getRiverInfo(wx, wz);

      let r = 68;
      let g = 112;
      let b = 56;

      if (w.village > 0.01 || w.highwatch > 0.01 || w.riverford > 0.01) {
        const tw = Math.min(1, w.village + w.highwatch + w.riverford);
        r += (104 - r) * tw * 0.7;
        g += (156 - g) * tw * 0.7;
        b += (68 - b) * tw * 0.7;
      }
      if (w.forest > 0.01) {
        r += (42 - r) * w.forest * 0.85;
        g += (86 - g) * w.forest * 0.85;
        b += (40 - b) * w.forest * 0.85;
      }
      if (w.desert > 0.01) {
        r += (216 - r) * Math.min(1, w.desert * 1.15);
        g += (178 - g) * Math.min(1, w.desert * 1.15);
        b += (96 - b) * Math.min(1, w.desert * 1.15);
      }
      if (w.city > 0.01) {
        r += (148 - r) * Math.min(1, w.city * 1.05);
        g += (142 - g) * Math.min(1, w.city * 1.05);
        b += (130 - b) * Math.min(1, w.city * 1.05);
      }
      if (w.snowMountains > 0.04 || w.mountains > 0.1 || h > 11) {
        const rockT = smoothstep(5.5, 13.0, h);
        const snowT = smoothstep(w.snowMountains > 0.2 ? 7.5 : 13.5, w.snowMountains > 0.2 ? 15.0 : 21.5, h);
        r = r + (116 - r) * rockT + (235 - r) * Math.max(snowT, w.snowMountains * 0.72);
        g = g + (114 - g) * rockT + (242 - g) * Math.max(snowT, w.snowMountains * 0.72);
        b = b + (118 - b) * rockT + (248 - b) * Math.max(snowT, w.snowMountains * 0.72);
        const iceD = Math.hypot(wx - 335, wz + 478);
        if (iceD < 20) {
          const it = 1 - smoothstep(8, 20, iceD);
          r += (155 - r) * it;
          g += (220 - g) * it;
          b += (245 - b) * it;
        }
      }

      if (rInfo.dist < 8.5 && rInfo.waterY > -50) {
        const wb = 1 - smoothstep(4.5, 8.5, rInfo.dist);
        r = r + (46 - r) * wb;
        g = g + (166 - g) * wb;
        b = b + (206 - b) * wb;
      }

      const shade = Math.max(0.76, Math.min(1.18, 0.92 + h * 0.014));
      const idx = (py * size + px) * 4;
      data[idx] = Math.min(255, Math.max(0, r * shade));
      data[idx + 1] = Math.min(255, Math.max(0, g * shade));
      data[idx + 2] = Math.min(255, Math.max(0, b * shade));
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  function toBg(wx, wz) {
    return {
      x: (wx / worldSpan + 0.5) * size,
      y: (wz / worldSpan + 0.5) * size
    };
  }

  // Connected kingdom roads
  ctx.strokeStyle = "rgba(196, 174, 126, 0.78)";
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  WORLD_ROADS.forEach(function (rd) {
    const p1 = toBg(rd[0], rd[1]);
    const p2 = toBg(rd[2], rd[3]);
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
  });
  ctx.stroke();

  // Desert Oasis pond
  const oasis = toBg(82, 68);
  ctx.fillStyle = "#2ba8b8";
  ctx.beginPath();
  ctx.arc(oasis.x, oasis.y, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Fortified City outline
  const cityTopLeft = toBg(-36, -166);
  ctx.strokeStyle = "#ded7c8";
  ctx.lineWidth = 1.6;
  ctx.strokeRect(cityTopLeft.x, cityTopLeft.y, (72 / worldSpan) * size, (62 / worldSpan) * size);

  refs.minimapBgCanvas = off;
}

export function updateMinimap() {
  const canvas = hudRefs.minimapCanvas;
  if (!canvas || !refs.playerGroup) return;
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const radius = w * 0.49;

  const px = refs.playerGroup.position.x;
  const pz = refs.playerGroup.position.z;
  const worldSpan = CONFIG.worldHalfSize * 2;
  const isDungeon = Boolean(gameState.inDungeon && refs.activeDungeon);
  const isWorld = !isDungeon && gameState.minimapWorldMode;
  const scale = isDungeon ? (radius / 55) : (isWorld ? (radius * 1.92) / worldSpan : radius / 120);

  function worldToMap(wx, wz) {
    if (isWorld) {
      return { x: cx + wx * scale, y: cy + wz * scale };
    }
    return { x: cx + (wx - px) * scale, y: cy + (wz - pz) * scale };
  }

  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = isDungeon ? "#12161f" : "#1d2219";
  ctx.fillRect(0, 0, w, h);

  if (!isDungeon) {
    if (refs.minimapBgCanvas) {
      const topLeft = worldToMap(-CONFIG.worldHalfSize, -CONFIG.worldHalfSize);
      const drawSpan = worldSpan * scale;
      ctx.drawImage(refs.minimapBgCanvas, topLeft.x, topLeft.y, drawSpan, drawSpan);
    }

    // Playable valley border ring
    const centerPt = worldToMap(0, 0);
    ctx.strokeStyle = "rgba(255, 220, 145, 0.35)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(centerPt.x, centerPt.y, CONFIG.playableRadius * scale, 0, Math.PI * 2);
    ctx.stroke();

    // Region labels
    ctx.font = "bold 8px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    WORLD_REGIONS.forEach(function (reg) {
      const pt = worldToMap(reg.x, reg.z);
      if (Math.hypot(pt.x - cx, pt.y - cy) <= radius + 12) {
        ctx.fillStyle = reg.color;
        ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
        ctx.fillStyle = "rgba(15, 13, 10, 0.8)";
        ctx.fillText(reg.short, pt.x + 1, pt.y - 4);
        ctx.fillStyle = reg.color;
        ctx.fillText(reg.short, pt.x, pt.y - 5);
      }
    });

    // Active Fuel Crystals & Collectable Materials
    for (let i = 0; i < refs.fuelCrystals.length; i++) {
      const fc = refs.fuelCrystals[i];
      if (!fc.active) continue;
      const pt = worldToMap(fc.group.position.x, fc.group.position.z);
      if (Math.hypot(pt.x - cx, pt.y - cy) > radius) continue;
      ctx.fillStyle = "#6ef7ff";
      ctx.fillRect(pt.x - 1.5, pt.y - 1.5, 3, 3);
    }

    for (let i = 0; i < refs.collectables.length; i++) {
      const colItem = refs.collectables[i];
      if (!colItem.active) continue;
      const pt = worldToMap(colItem.group.position.x, colItem.group.position.z);
      if (Math.hypot(pt.x - cx, pt.y - cy) > radius) continue;
      ctx.fillStyle = MATERIAL_INFO[colItem.type].color;
      ctx.fillRect(pt.x - 1.2, pt.y - 1.2, 2.4, 2.4);
    }

    // Fast Travel Waystone markers
    if (refs.waystones) {
      for (let i = 0; i < refs.waystones.length; i++) {
        const ws = refs.waystones[i];
        const pt = worldToMap(ws.x, ws.z);
        if (Math.hypot(pt.x - cx, pt.y - cy) > radius) continue;
        ctx.fillStyle = "#62f4ff";
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-2.4, -2.4, 4.8, 4.8);
        ctx.restore();
      }
    }

    // Friendly Villagers
    for (let i = 0; i < refs.villagers.length; i++) {
      const v = refs.villagers[i];
      const pt = worldToMap(v.group.position.x, v.group.position.z);
      if (Math.hypot(pt.x - cx, pt.y - cy) > radius) continue;
      ctx.fillStyle = "#7dff9b";
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mount markers (Horse, Chariot, Wooden Bird)
    function drawMountDot(grp, color) {
      if (!grp) return;
      const pt = worldToMap(grp.position.x, grp.position.z);
      if (Math.hypot(pt.x - cx, pt.y - cy) > radius) return;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#111";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    drawMountDot(refs.horseGroup, "#f2c14e");
    drawMountDot(refs.camelGroup, "#e6b868");
    drawMountDot(refs.elephantGroup, "#8ca0b8");
    drawMountDot(refs.chariotGroup, "#e88a38");
    drawMountDot(refs.birdGroup, "#5ad9ff");

    // Survival camp structures on minimap
    if (gameState.gameMode === "survival" && gameState.survival && gameState.survival.campStructures) {
      for (let i = 0; i < gameState.survival.campStructures.length; i++) {
        const cs = gameState.survival.campStructures[i];
        const pt = worldToMap(cs.x, cs.z);
        if (Math.hypot(pt.x - cx, pt.y - cy) > radius) continue;
        ctx.fillStyle = cs.kind === "campfire" ? "#ff9233" : "#9af7a6";
        ctx.fillRect(pt.x - 2.5, pt.y - 2.5, 5, 5);
      }
    }
  } else {
    // Dungeon minimap: connected 5-section floorplan, chests, checkpoint & portals
    if (refs.activeDungeon.plan && Array.isArray(refs.activeDungeon.plan.sections)) {
      const secs = refs.activeDungeon.plan.sections;
      for (let i = 0; i < secs.length; i++) {
        const s = secs[i];
        const tl = worldToMap(s.x0, s.z0);
        const br = worldToMap(s.x1, s.z1);
        ctx.fillStyle = s.kind === "boss_room" ? "rgba(110, 48, 56, 0.72)" : (s.kind === "middle_chamber" ? "rgba(44, 68, 72, 0.78)" : "rgba(46, 56, 70, 0.78)");
        ctx.fillRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
        ctx.strokeStyle = "rgba(180, 215, 225, 0.35)";
        ctx.lineWidth = 1;
        ctx.strokeRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
      }
    }
    if (refs.activeDungeon.dungeonChests) {
      for (let c = 0; c < refs.activeDungeon.dungeonChests.length; c++) {
        const ch = refs.activeDungeon.dungeonChests[c];
        if (!ch.unlocked || ch.opened) continue;
        const cp = worldToMap(ch.x, ch.z);
        if (Math.hypot(cp.x - cx, cp.y - cy) <= radius) {
          ctx.fillStyle = "#ffd54f";
          ctx.fillRect(cp.x - 2.2, cp.y - 2.2, 4.4, 4.4);
        }
      }
    }
    if (refs.activeDungeon.savePos) {
      const sp = worldToMap(refs.activeDungeon.savePos.x, refs.activeDungeon.savePos.z);
      if (Math.hypot(sp.x - cx, sp.y - cy) <= radius) {
        ctx.fillStyle = "#5ef7ea";
        ctx.fillRect(sp.x - 2.8, sp.y - 2.8, 5.6, 5.6);
      }
    }
    if (refs.activeDungeon.checkpointPos) {
      const mp = worldToMap(refs.activeDungeon.checkpointPos.x, refs.activeDungeon.checkpointPos.z);
      if (Math.hypot(mp.x - cx, mp.y - cy) <= radius) {
        ctx.fillStyle = "#ffe066";
        ctx.fillRect(mp.x - 2.6, mp.y - 2.6, 5.2, 5.2);
      }
    }
    [refs.activeDungeon.exitPos, refs.activeDungeon.bossExitPos].forEach(function (pos) {
      if (!pos) return;
      const ep = worldToMap(pos.x, pos.z);
      if (Math.hypot(ep.x - cx, ep.y - cy) <= radius) {
        ctx.fillStyle = "#88ffaa";
        ctx.beginPath();
        ctx.arc(ep.x, ep.y, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  // Dungeon gates & rank letters (E..S) on minimap
  const dLog = ensureDungeonLog();
  function drawMinimapGateBadge(ptX, ptY, fillHex, rankChar, isCleared, sz) {
    ctx.fillStyle = fillHex;
    ctx.strokeStyle = isCleared ? "#6eff9e" : "#12100d";
    ctx.lineWidth = isCleared ? 1.8 : 1.2;
    ctx.beginPath();
    ctx.moveTo(ptX, ptY - sz);
    ctx.lineTo(ptX + sz, ptY);
    ctx.lineTo(ptX, ptY + sz);
    ctx.lineTo(ptX - sz, ptY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (rankChar) {
      ctx.font = "bold 8px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.strokeStyle = "rgba(8, 8, 10, 0.92)";
      ctx.lineWidth = 2.4;
      ctx.strokeText(rankChar, ptX, ptY - sz - 5);
      ctx.fillStyle = fillHex;
      ctx.fillText(rankChar, ptX, ptY - sz - 5);
    }
  }

  if (!gameState.inDungeon && refs.dungeonGates) {
    for (let i = 0; i < refs.dungeonGates.length; i++) {
      const g = refs.dungeonGates[i];
      const pt = worldToMap(g.pos.x, g.pos.z);
      if (Math.hypot(pt.x - cx, pt.y - cy) > radius) continue;
      const isCleared = Boolean(dLog.clearedCounts && dLog.clearedCounts[g.def.id] > 0);
      drawMinimapGateBadge(pt.x, pt.y, g.rankSpec.badgeBg || "#7ce8a6", g.rankSpec.rank, isCleared, 5.2);
    }
  }
  if (!gameState.inDungeon && refs.hiddenGates) {
    for (let i = 0; i < refs.hiddenGates.length; i++) {
      const hg = refs.hiddenGates[i];
      if (!hg || !hg.isManifested) continue;
      const pt = worldToMap(hg.pos.x, hg.pos.z);
      if (Math.hypot(pt.x - cx, pt.y - cy) <= radius) {
        const isCleared = Boolean(dLog.clearedCounts && dLog.clearedCounts[hg.def.id] > 0);
        const rankCh = (hg.rankSpec && hg.rankSpec.rank) || "?";
        const colHex = hg.def && hg.def.conditionType === "night"
          ? "#aeb8ff"
          : (hg.def && hg.def.conditionType === "weather"
            ? "#70d6ff"
            : (hg.def && hg.def.conditionType === "quest" ? "#7ce8a6" : "#ffd54f"));
        drawMinimapGateBadge(pt.x, pt.y, colHex, rankCh, isCleared, 5.8);
      }
    }
  }
  if (!gameState.inDungeon && refs.veiledGate) {
    const vg = refs.veiledGate;
    const pt = worldToMap(vg.pos.x, vg.pos.z);
    if (Math.hypot(pt.x - cx, pt.y - cy) <= radius) {
      const vRank = (vg.rankSpec && vg.rankSpec.rank) || "V";
      drawMinimapGateBadge(pt.x, pt.y, "#ff4a6e", vRank, false, 5.8);
    }
  }

  // Nearby live enemies
  for (let i = 0; i < refs.enemies.length; i++) {
    const en = refs.enemies[i];
    if (en.state === "DEAD") continue;
    const pt = worldToMap(en.group.position.x, en.group.position.z);
    if (Math.hypot(pt.x - cx, pt.y - cy) > radius) continue;
    ctx.fillStyle = "#ff453a";
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player directional arrow
  const playerPt = worldToMap(px, pz);
  const heading = Math.atan2(-Math.sin(camState.yaw), -Math.cos(camState.yaw));
  ctx.save();
  ctx.translate(playerPt.x, playerPt.y);
  ctx.rotate(heading);
  ctx.fillStyle = "#fff5cc";
  ctx.strokeStyle = "#1a140c";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -6.5);
  ctx.lineTo(-4.2, 4.5);
  ctx.lineTo(0, 2.2);
  ctx.lineTo(4.2, 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();

  if (hudRefs.minimapCoords) {
    hudRefs.minimapCoords.textContent = Math.round(px) + ", " + Math.round(-pz);
  }
  if (hudRefs.minimapMode) {
    hudRefs.minimapMode.textContent = isDungeon ? "DUNGEON" : (isWorld ? "WORLD [M]" : "LOCAL [M]");
  }
}

export const _projVec = new THREE.Vector3();

export function updateHUD() {
  const hpPct = Math.max(0, Math.min(100, (gameState.health / CONFIG.maxHealth) * 100));
  const stamPct = Math.max(0, Math.min(100, (gameState.stamina / CONFIG.maxStamina) * 100));

  if (hudRefs.healthFill) hudRefs.healthFill.style.width = hpPct.toFixed(1) + "%";
  if (hudRefs.healthValue) {
    hudRefs.healthValue.textContent = Math.round(gameState.health) + " / " + CONFIG.maxHealth;
  }

  if (hudRefs.staminaFill) hudRefs.staminaFill.style.width = stamPct.toFixed(1) + "%";
  if (hudRefs.staminaValue) {
    hudRefs.staminaValue.textContent = Math.round(gameState.stamina) + " / " + CONFIG.maxStamina;
  }

  if (hudRefs.staminaTrack) {
    hudRefs.staminaTrack.classList.toggle("low-flash", gameState.lowStaminaFlashTimer > 0);
  }

  const manaPct = Math.max(0, Math.min(100, (gameState.mana / CONFIG.maxMana) * 100));
  if (hudRefs.manaFill) hudRefs.manaFill.style.width = manaPct.toFixed(1) + "%";
  if (hudRefs.manaValue) {
    hudRefs.manaValue.textContent = Math.round(gameState.mana) + " / " + CONFIG.maxMana;
  }
  if (hudRefs.manaTrack) {
    hudRefs.manaTrack.classList.toggle("low-flash", gameState.lowManaFlashTimer > 0);
  }

  const spellHudMap = {
    fireball: [hudRefs.spellSlotFireball, hudRefs.spellCdFireball],
    freeze: [hudRefs.spellSlotFreeze, hudRefs.spellCdFreeze],
    lightning: [hudRefs.spellSlotLightning, hudRefs.spellCdLightning],
    heal: [hudRefs.spellSlotHeal, hudRefs.spellCdHeal],
    shield: [hudRefs.spellSlotShield, hudRefs.spellCdShield],
    dash: [hudRefs.spellSlotDash, hudRefs.spellCdDash]
  };
  for (let i = 0; i < VALID_SPELL_IDS.length; i++) {
    const sId = VALID_SPELL_IDS[i];
    const pair = spellHudMap[sId];
    if (!pair || !pair[0]) continue;
    const slotEl = pair[0];
    const cdEl = pair[1];
    const cdSec = (gameState.spellCooldowns && gameState.spellCooldowns[sId]) || 0;
    slotEl.classList.toggle("active", isSpellUnlocked(sId) && gameState.activeSpell === sId);
    slotEl.classList.toggle("locked", !isSpellUnlocked(sId));
    slotEl.classList.toggle("on-cd", cdSec > 0.05);
    if (cdEl) {
      cdEl.textContent = cdSec > 0.05 ? (cdSec.toFixed(1) + "s") : "";
    }
  }
  if (hudRefs.spellStats) {
    if (gameState.activeSpell && isSpellUnlocked(gameState.activeSpell)) {
      hudRefs.spellStats.textContent = getSpellStatsSummary(gameState.activeSpell);
    } else {
      const sortedSpells = Object.values(SPELL_CATALOG).sort(function (a, b) {
        return (a.storyUnlock.chapter || 99) - (b.storyUnlock.chapter || 99);
      });
      const firstSpell = sortedSpells[0];
      hudRefs.spellStats.textContent = firstSpell
        ? ("No Spells Yet • Clear Ch." + Math.max(1, (firstSpell.storyUnlock.chapter || 2) - 1) + " -> " + firstSpell.label)
        : "No Spells Unlocked Yet";
    }
  }

  if (hudRefs.slotSword) {
    hudRefs.slotSword.classList.toggle("active", gameState.weapon === "sword");
    hudRefs.slotSword.classList.toggle("locked", !isWeaponUnlocked("sword"));
  }
  if (hudRefs.slotBow) {
    hudRefs.slotBow.classList.toggle("active", gameState.weapon === "bow");
    hudRefs.slotBow.classList.toggle("locked", !isWeaponUnlocked("bow"));
  }
  if (hudRefs.slotSpear) {
    hudRefs.slotSpear.classList.toggle("active", gameState.weapon === "spear");
    hudRefs.slotSpear.classList.toggle("locked", !isWeaponUnlocked("spear"));
  }
  if (hudRefs.slotDual) {
    hudRefs.slotDual.classList.toggle("active", gameState.weapon === "dualswords");
    hudRefs.slotDual.classList.toggle("locked", !isWeaponUnlocked("dualswords"));
  }
  if (hudRefs.slotAxe) {
    hudRefs.slotAxe.classList.toggle("active", gameState.weapon === "axe");
    hudRefs.slotAxe.classList.toggle("locked", !isWeaponUnlocked("axe"));
  }
  if (hudRefs.slotHammer) {
    hudRefs.slotHammer.classList.toggle("active", gameState.weapon === "hammer");
    hudRefs.slotHammer.classList.toggle("locked", !isWeaponUnlocked("hammer"));
  }

  // Survival Mode Hunger, Night Fury & Craft/Camp HUD controls
  const isSurvival = gameState.gameMode === "survival";
  if (hudRefs.hungerRow) {
    hudRefs.hungerRow.classList.toggle("hidden", !isSurvival);
    if (isSurvival && gameState.survival) {
      const hVal = Math.max(0, Math.min(100, gameState.survival.hunger));
      if (hudRefs.hungerFill) hudRefs.hungerFill.style.width = hVal.toFixed(1) + "%";
      if (hudRefs.hungerValue) hudRefs.hungerValue.textContent = Math.round(hVal) + " / 100";
      if (hudRefs.rationsBadge) hudRefs.rationsBadge.textContent = "(Rations: " + gameState.survival.rations + " [U])";
      if (hudRefs.hungerTrack) hudRefs.hungerTrack.classList.toggle("low-flash", hVal < 25);
    }
  }
  if (hudRefs.hudCampBtn) hudRefs.hudCampBtn.classList.toggle("hidden", !isSurvival);
  if (hudRefs.survivalNightBadge) {
    hudRefs.survivalNightBadge.classList.toggle("hidden", !(isSurvival && isNightTime()));
  }

  if (hudRefs.weaponStats && WEAPON_STATS[gameState.weapon]) {
    hudRefs.weaponStats.textContent = getWeaponStatsSummary(gameState.weapon);
  }

  if (hudRefs.ammoLabel && hudRefs.arrowValue && hudRefs.arrowRow) {
    if (gameState.weapon === "spear") {
      hudRefs.ammoLabel.textContent = "SPEAR";
      hudRefs.arrowValue.textContent = gameState.hasSpear ? "IN HAND" : "ON GROUND";
      hudRefs.arrowRow.classList.toggle("low-flash", !gameState.hasSpear);
    } else if (gameState.weapon === "dualswords") {
      hudRefs.ammoLabel.textContent = "STYLE";
      hudRefs.arrowValue.textContent = "COMBO x3 / SPIN";
      hudRefs.arrowRow.classList.remove("low-flash");
    } else if (gameState.weapon === "axe") {
      hudRefs.ammoLabel.textContent = "STYLE";
      hudRefs.arrowValue.textContent = "CLEAVE / SUNDER";
      hudRefs.arrowRow.classList.remove("low-flash");
    } else if (gameState.weapon === "hammer") {
      hudRefs.ammoLabel.textContent = "STYLE";
      hudRefs.arrowValue.textContent = "CRUSH / SLAM AoE";
      hudRefs.arrowRow.classList.remove("low-flash");
    } else {
      hudRefs.ammoLabel.textContent = "ARROWS";
      hudRefs.arrowValue.textContent = gameState.arrows + " / " + CONFIG.maxArrows;
      hudRefs.arrowRow.classList.toggle("low-flash", gameState.lowArrowFlashTimer > 0 || gameState.arrows === 0);
    }
  }

  if (hudRefs.bowReticle) {
    hudRefs.bowReticle.classList.toggle("hidden", !gameState.isAiming || gameState.isDead);
  }
  if (hudRefs.crystalSight) {
    hudRefs.crystalSight.classList.toggle("hidden", !gameState.isCrystalSight || gameState.isDead);
  }

  if (hudRefs.birdFuelRow) {
    const showFuel = gameState.isOnBird || gameState.birdFuelShowTimer > 0;
    hudRefs.birdFuelRow.classList.toggle("hidden", !showFuel);
    if (showFuel) {
      const fuelPct = Math.max(0, Math.min(100, (gameState.birdFuel / CONFIG.birdMaxFuel) * 100));
      if (hudRefs.birdFuelFill) hudRefs.birdFuelFill.style.width = fuelPct.toFixed(1) + "%";
      if (hudRefs.birdFuelValue) {
        hudRefs.birdFuelValue.textContent = Math.round(gameState.birdFuel) + " / " + CONFIG.birdMaxFuel;
      }
    }
  }

  if (hudRefs.mountPrompt) {
    if (gameState.isDead || gameState.inDungeon || !refs.horseGroup) {
      hudRefs.mountPrompt.classList.add("hidden");
    } else if (gameState.isOnBird) {
      if (refs.birdState && refs.birdState.isFlying) {
        hudRefs.mountPrompt.textContent = "Flying • [Space] Climb • Release Glide • [C] Descend • [2] Shoot Arrows";
      } else {
        hudRefs.mountPrompt.textContent = "Wooden Bird • [Space] Take Off • [G] Dismount • Collect Cyan Crystals for Fuel";
      }
      hudRefs.mountPrompt.classList.remove("hidden");
    } else if (gameState.isInChariot) {
      hudRefs.mountPrompt.textContent = "Chariot • [W/S] Drive • [A/D] Wide Turn • [Shift] Charge • [2] Shoot Arrows • [G] Dismount";
      hudRefs.mountPrompt.classList.remove("hidden");
    } else if (gameState.isOnElephant) {
      hudRefs.mountPrompt.textContent = "War Elephant • [W/S] March • [A/D] Steer • [Shift] Trample Charge • [Space] Earth Stomp • [G] Dismount";
      hudRefs.mountPrompt.classList.remove("hidden");
    } else if (gameState.isOnCamel) {
      hudRefs.mountPrompt.textContent = "Desert Camel • [Shift] Desert Stride (+35% in Dunes) • [Space] Jump • [G] Dismount";
      hudRefs.mountPrompt.classList.remove("hidden");
    } else if (gameState.isMounted) {
      hudRefs.mountPrompt.textContent = "Mounted • [G] Dismount • [Shift] Gallop • [Space] Jump";
      hudRefs.mountPrompt.classList.remove("hidden");
    } else {
      const py = refs.playerGroup.position.y;
      const horseDist = Math.hypot(
        refs.playerGroup.position.x - refs.horseGroup.position.x,
        refs.playerGroup.position.z - refs.horseGroup.position.z
      );
      const camelDist = refs.camelGroup ? Math.hypot(
        refs.playerGroup.position.x - refs.camelGroup.position.x,
        refs.playerGroup.position.z - refs.camelGroup.position.z
      ) : Infinity;
      const elephantDist = refs.elephantGroup ? Math.hypot(
        refs.playerGroup.position.x - refs.elephantGroup.position.x,
        refs.playerGroup.position.z - refs.elephantGroup.position.z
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

      const nearbyPrompts = [];
      if (birdDist <= 4.0 && refs.birdGroup && Math.abs(py - refs.birdGroup.position.y) <= 2.8) {
        nearbyPrompts.push({ d: birdDist, msg: "Press [G] to Mount Flying Wooden Bird" });
      }
      if (chariotDist <= 4.0 && refs.chariotGroup && Math.abs(py - refs.chariotGroup.position.y) <= 2.8) {
        nearbyPrompts.push({ d: chariotDist, msg: "Press [G] to Board Two-Horse Chariot" });
      }
      if (camelDist <= 4.0 && refs.camelGroup && Math.abs(py - refs.camelGroup.position.y) <= 2.8) {
        nearbyPrompts.push({ d: camelDist, msg: "Press [G] to Mount Desert Camel" });
      }
      if (elephantDist <= 4.6 && refs.elephantGroup && Math.abs(py - refs.elephantGroup.position.y) <= 3.2) {
        nearbyPrompts.push({ d: elephantDist, msg: "Press [G] to Mount War Elephant" });
      }
      if (horseDist <= 3.8 && refs.horseGroup && Math.abs(py - refs.horseGroup.position.y) <= 2.6) {
        nearbyPrompts.push({ d: horseDist, msg: "Press [G] to Mount Horse" });
      }
      nearbyPrompts.sort(function (a, b) { return a.d - b.d; });

      if (nearbyPrompts.length > 0) {
        hudRefs.mountPrompt.textContent = nearbyPrompts[0].msg;
        hudRefs.mountPrompt.classList.remove("hidden");
      } else {
        hudRefs.mountPrompt.classList.add("hidden");
      }
    }
  }

  if (hudRefs.stateBadge) {
    hudRefs.stateBadge.textContent = gameState.actionLabel;
  }

  const oath = ensureOathState();
  const nextXp = getOathXpForNextRank(oath.rank);
  const oathPct = oath.rank >= 20 ? 100 : Math.max(0, Math.min(100, (oath.xp / Math.max(1, nextXp)) * 100));
  if (hudRefs.oathRankLabel) hudRefs.oathRankLabel.textContent = "OATH LV." + oath.rank;
  if (hudRefs.oathXpValue) hudRefs.oathXpValue.textContent = oath.rank >= 20 ? "MAX" : (oath.xp + " / " + nextXp + " XP");
  if (hudRefs.oathXpFill) hudRefs.oathXpFill.style.width = oathPct.toFixed(1) + "%";
  const activeCount = (refs.oathAllies || []).length;
  const pLevel = getPlayerLevel();
  const maxCmd = getMaxActiveAllies(pLevel);
  const cmd = getAllyCommandLabel();
  if (hudRefs.oathAllyStatus) {
    hudRefs.oathAllyStatus.textContent = "Lv." + pLevel + " • Allies: " + activeCount + "/" + maxCmd + " • Embers: " + oath.embers;
  }
  if (hudRefs.summonEchoBtn) {
    hudRefs.summonEchoBtn.classList.toggle("active", activeCount > 0);
    hudRefs.summonEchoBtn.textContent = activeCount > 0 ? "Recall Allies [Y]" : "Summon Ally [Y]";
  }
  if (hudRefs.allyCmdFollow) hudRefs.allyCmdFollow.classList.toggle("active", cmd.id === "follow");
  if (hudRefs.allyCmdAttack) hudRefs.allyCmdAttack.classList.toggle("active", cmd.id === "attack");
  if (hudRefs.allyCmdGuard) hudRefs.allyCmdGuard.classList.toggle("active", cmd.id === "guard");
  const disc = ensureDiscoveryState();
  const discTotal = VALID_HIDDEN_WEAPON_IDS.length + VALID_HIDDEN_SPELL_IDS.length;
  const discFound = disc.weapons.length + disc.spells.length;
  if (hudRefs.hiddenRelicStatus) {
    const hw = gameState.activeHiddenWeapon && HIDDEN_WEAPONS[gameState.activeHiddenWeapon];
    hudRefs.hiddenRelicStatus.textContent = hw ? hw.label : ("Relics: " + discFound + "/" + discTotal);
  }
  if (hudRefs.hiddenSpellBtn) {
    const hs = gameState.activeHiddenSpell && HIDDEN_SPELLS[gameState.activeHiddenSpell];
    const hCd = gameState.hiddenSpellCooldown || 0;
    hudRefs.hiddenSpellBtn.textContent = hs
      ? (hCd > 0.05 ? (hs.label.split(" ")[0] + " " + hCd.toFixed(1) + "s") : (hs.label.split(" ")[0] + " [R]"))
      : "Relic [R]";
  }

  if (hudRefs.damageFlash) {
    hudRefs.damageFlash.classList.toggle("active", gameState.damageFlashTimer > 0);
  }
  if (hudRefs.damageDirIndicator) {
    const showDir = gameState.hitDirTimer > 0 && gameState.hitDirSourcePos && refs.playerGroup && gameState.screenMode === "playing";
    hudRefs.damageDirIndicator.classList.toggle("hidden", !showDir);
    if (showDir) {
      const pPos = refs.playerGroup.position;
      const deg = computeDirectionalHitDeg(
        gameState.hitDirSourcePos.x - pPos.x,
        gameState.hitDirSourcePos.z - pPos.z,
        camState.yaw
      );
      hudRefs.damageDirIndicator.style.transform = "rotate(" + deg.toFixed(1) + "deg)";
      hudRefs.damageDirIndicator.style.opacity = Math.min(1, gameState.hitDirTimer / 0.35).toFixed(2);
    }
  }

  // Day/Night clock badge
  if (hudRefs.timeBadge) {
    const totalMins = Math.floor(gameState.timeOfDay * 24 * 60);
    const hh = Math.floor(totalMins / 60) % 24;
    const mm = totalMins % 60;
    const pad = function (n) { return n < 10 ? "0" + n : "" + n; };
    const phaseName = (hh >= 6 && hh < 18) ? "DAY" : ((hh >= 18 && hh < 20) ? "DUSK" : ((hh >= 5 && hh < 6) ? "DAWN" : "NIGHT"));
    hudRefs.timeBadge.textContent = phaseName + " " + pad(hh) + ":" + pad(mm);
    hudRefs.timeBadge.style.color = phaseName === "NIGHT" ? "#a6c8ff" : (phaseName === "DUSK" || phaseName === "DAWN" ? "#ffb980" : "#ffe7a3");
  }
  if (hudRefs.weatherBadge) {
    hudRefs.weatherBadge.textContent = getWeatherLabel();
    hudRefs.weatherBadge.classList.toggle("stormy", isBadWeather());
  }

  // Compact Quest Tracker
  if (hudRefs.qtCount && hudRefs.qtBody) {
    let completedCount = 0;
    const lines = [];
    for (let i = 0; i < QUEST_DEFINITIONS.length; i++) {
      const q = QUEST_DEFINITIONS[i];
      const st = gameState.quests[q.id];
      if (st === "completed") {
        completedCount++;
      } else if (st === "active") {
        const prog = q.checkProgress();
        const ready = prog >= q.target;
        lines.push("• " + q.title + ": " + (ready ? "Ready! Talk to NPC" : (prog + "/" + q.target)));
      }
    }
    hudRefs.qtCount.textContent = completedCount + " / " + QUEST_DEFINITIONS.length;
    if (lines.length > 0) {
      hudRefs.qtBody.textContent = lines.slice(0, 2).join("  |  ");
    } else if (completedCount >= QUEST_DEFINITIONS.length) {
      hudRefs.qtBody.textContent = "All 5 Quests Completed! Press [I] for Journal.";
    } else {
      hudRefs.qtBody.textContent = "Talk [T] to Hunter Lyra or visit Sunlit Village (SW).";
    }
  }

  // 3-Part / Ordered Story Tracker vs Survival Mode Tracker
  if (hudRefs.storyChapterLabel && hudRefs.storyObjectiveLabel) {
    if (gameState.gameMode === "survival") {
      hudRefs.storyChapterLabel.textContent = "SURVIVAL / ADVENTURE";
      const s = gameState.survival || { daysSurvived: 0, campStructures: [], nightKills: 0 };
      hudRefs.storyObjectiveLabel.textContent =
        "Days: " + s.daysSurvived + " • Camp: " + s.campStructures.length + " • Night Kills: " + s.nightKills + " • [K] Craft";
    } else {
      const chIdx = (gameState.storyProgress && gameState.storyProgress.chapter) || gameState.storyPart || 1;
      const ch = STORY_CHAPTERS[chIdx] || STORY_CHAPTERS[1];
      hudRefs.storyChapterLabel.textContent = ch.label;
      hudRefs.storyObjectiveLabel.textContent = ch.getObjective();
    }
  }

  // Boss Health Bar when inside / near Fortified City
  if (hudRefs.bossHud) {
    let bossEn = null;
    for (let i = 0; i < refs.enemies.length; i++) {
      if (refs.enemies[i].isBoss || refs.enemies[i].isDungeonBoss) { bossEn = refs.enemies[i]; break; }
    }
    const bossDist = bossEn && refs.playerGroup ? bossEn.group.position.distanceTo(refs.playerGroup.position) : Infinity;
    const showBoss = bossEn && bossEn.state !== "DEAD" && bossDist <= 65 && gameState.screenMode === "playing" && !gameState.isDead;
    hudRefs.bossHud.classList.toggle("hidden", !showBoss);
    if (showBoss) {
      const bPct = Math.max(0, Math.min(100, (bossEn.health / bossEn.maxHealth) * 100));
      const phase = bPct <= 30 ? 3 : (bPct <= 65 ? 2 : 1);
      if (hudRefs.bossNameLabel) hudRefs.bossNameLabel.textContent = bossEn.name.toUpperCase();
      if (hudRefs.bossPhaseBadge) {
        if (bossEn.type === "spider_boss") {
          hudRefs.bossPhaseBadge.textContent = phase === 3
            ? "PHASE III — ASH COCOON FRENZY"
            : (phase === 2 ? "PHASE II — HATCHING BROOD" : "PHASE I — SILK & STEEL");
        } else if (bossEn.type === "crypt_boss") {
          hudRefs.bossPhaseBadge.textContent = phase === 3
            ? "PHASE III — TOMB WRATH"
            : (phase === 2 ? "PHASE II — OSSUARY FURY" : "PHASE I — BONE WARDEN");
        } else if (bossEn.type === "flood_boss") {
          hudRefs.bossPhaseBadge.textContent = phase === 3
            ? "PHASE III — LEVIATHAN DELUGE"
            : (phase === 2 ? "PHASE II — TIDAL SURGE" : "PHASE I — EBB & SMASH");
        } else if (bossEn.type === "forge_boss") {
          hudRefs.bossPhaseBadge.textContent = phase === 3
            ? "PHASE III — CRUCIBLE MELTDOWN"
            : (phase === 2 ? "PHASE II — SLAG OVERFLOW" : "PHASE I — KILN GUARD");
        } else if (bossEn.type === "ice_boss") {
          hudRefs.bossPhaseBadge.textContent = phase === 3
            ? "PHASE III — ABSOLUTE ZERO"
            : (phase === 2 ? "PHASE II — WHITEOUT GALE" : "PHASE I — GLACIER WALL");
        } else if (bossEn.type === "sky_boss") {
          hudRefs.bossPhaseBadge.textContent = phase === 3
            ? "PHASE III — SOLAR TEMPEST"
            : (phase === 2 ? "PHASE II — GALE ASCENT" : "PHASE I — SKY ARCHON");
        } else if (bossEn.type === "mirror_boss") {
          hudRefs.bossPhaseBadge.textContent = phase === 3
            ? "PHASE III — SHATTERED PRISM"
            : (phase === 2 ? "PHASE II — REFRACTED EDGE" : "PHASE I — SILVER GLASS");
        } else if (bossEn.type === "shadow_boss") {
          hudRefs.bossPhaseBadge.textContent = phase === 3
            ? "PHASE III — TOTAL ECLIPSE"
            : (phase === 2 ? "PHASE II — TWILIGHT MIMIC" : "PHASE I — VEIL OF ASH");
        } else if (bossEn.type === "astral_boss") {
          hudRefs.bossPhaseBadge.textContent = phase === 3
            ? "PHASE III — SHATTERED CONCORD"
            : (phase === 2 ? "PHASE II — ECHOING HARMONICS" : "PHASE I — CHIME & CRESCENT");
        } else {
          hudRefs.bossPhaseBadge.textContent = phase === 3
            ? "PHASE III — SOVEREIGN'S WRATH"
            : (phase === 2 ? "PHASE II — MOLTEN FURY" : "PHASE I — IRON GUARD");
        }
      }
      hudRefs.bossHud.classList.toggle("phase-2", phase === 2);
      hudRefs.bossHud.classList.toggle("phase-3", phase === 3);
      if (hudRefs.bossHealthFill) hudRefs.bossHealthFill.style.width = bPct.toFixed(1) + "%";
      if (hudRefs.bossHpText) hudRefs.bossHpText.textContent = Math.ceil(bossEn.health) + " / " + bossEn.maxHealth;
    }
  }

  // Talk prompt when near a villager
  if (hudRefs.talkPrompt) {
    const nearNpc = (!gameState.isDead && !isModalOpen()) ? getNearestVillager() : null;
    if (nearNpc) {
      hudRefs.talkPrompt.textContent = nearNpc.isLoreTablet
        ? ("Press [T] to Inspect " + nearNpc.name + " (" + nearNpc.role + ")")
        : ("Press [T] to Talk to " + nearNpc.name + " (" + nearNpc.role + ")");
      hudRefs.talkPrompt.classList.remove("hidden");
    } else {
      hudRefs.talkPrompt.classList.add("hidden");
    }
  }

  updateCompass();
  if (refs.minimapTimer <= 0) {
    refs.minimapTimer = 0.05; // ~20 FPS minimap redraws keep HUD crisp & fast
    updateMinimap();
  }

  const pointerPrompt = document.getElementById("pointer-prompt");
  if (pointerPrompt) {
    pointerPrompt.classList.toggle("hidden", camState.pointerLocked || isModalOpen());
  }

  // Project each enemy's overhead health bar into 2D screen space
  for (let i = 0; i < refs.enemies.length; i++) {
    const en = refs.enemies[i];
    if (!en.hud) continue;

    const dist = en.group.position.distanceTo(refs.playerGroup.position);
    const shouldShow = en.state !== "DEAD" && dist < 44;

    if (!shouldShow) {
      en.hud.wrapper.classList.add("hidden");
      continue;
    }

    _projVec.set(
      en.group.position.x,
      en.group.position.y + en.height + 0.45,
      en.group.position.z
    );
    _projVec.project(refs.camera);

    if (_projVec.z > 1) {
      en.hud.wrapper.classList.add("hidden");
    } else {
      const sx = (_projVec.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-_projVec.y * 0.5 + 0.5) * window.innerHeight;
      en.hud.wrapper.style.left = sx.toFixed(1) + "px";
      en.hud.wrapper.style.top = sy.toFixed(1) + "px";
      en.hud.wrapper.classList.remove("hidden");
      en.hud.wrapper.classList.toggle("locked", camState.lockedEnemyIndex === i);

      const ePct = Math.max(0, Math.min(100, (en.health / en.maxHealth) * 100));
      en.hud.fill.style.width = ePct.toFixed(1) + "%";
      if (en.alertTimer > 0) en.hud.alertEl.textContent = "!";
      else if (en.state === "ATTACK_WINDUP") en.hud.alertEl.textContent = "!!";
      else en.hud.alertEl.textContent = "";
    }
  }
}


let _helpCategory = "all";

export function getHelpEntriesData() {
  const entries = [
    { cat: "controls", title: "Move, Run & Jump", tag: "Keys", desc: "WASD / Arrows to move • Hold Shift to Sprint • Space to Jump • C to Dodge Roll." },
    { cat: "controls", title: "Melee & Bow Combat", tag: "Combat", desc: "Left-Click or J for Primary Attack • E or Shift+Click for Heavy Attack • Right-Click or F to Block / Aim / Throw Spear • Q Lock-On / Crystal Sight." },
    { cat: "controls", title: "Weapons & Magic Switching", tag: "Hotbar", desc: "1–4 Quick Weapons • Hold Tab for Weapon Wheel • 5–0 or Z to select Spells • X to Cast • R to Cast Hidden Relic Spell." },
    { cat: "controls", title: "Spirit Allies & Commands", tag: "Allies", desc: "Y to Summon / Recall Allies • [ Follow • ] Attack (32m) • \\ Guard Spot (16m)." },
    { cat: "controls", title: "Exploration & Menus", tag: "Menus", desc: "T Talk / Inspect / Enter Gate • I Journal & Warband • ; Dungeon Log • N Fast Travel • K Craft/Camp • U Ration • M Minimap Zoom • O Time +3h • P/L Save/Load • H Help • B Pause." },
    { cat: "controls", title: "Vehicles & Co-op", tag: "World", desc: "G Mount / Dismount • V Whistle for Horse • Enter to Chat in Multiplayer • R near downed ally to Revive." }
  ];

  Object.values(WEAPON_CATALOG).forEach(function (w) {
    entries.push({
      cat: "weapons",
      title: w.label + " [" + (w.hotkey || "Tab") + "]",
      tag: "Weapon",
      desc: (w.summary || "") + " — " + ((w.tutorial && w.tutorial.tip) || "")
    });
  });
  entries.push({
    cat: "weapons",
    title: "10 Hidden Relic Weapons",
    tag: "Secret",
    desc: "Solstice Dawnblade, Rime-Cleaver Halberd, Helios Lance, Sirocco Twin-Fangs, Crescent Moonblade, Storm-Caller Cleaver, Tide-Caller Trident, Caldera World-Maul, Sovereign Rift-Fangs & Zephyr Star-Bow. Check Book on HUD for clues!"
  });

  Object.values(SPELL_CATALOG).forEach(function (s) {
    entries.push({
      cat: "spells",
      title: s.label + " [" + (s.hotkey || "Z") + "]",
      tag: "Spell",
      desc: (s.summary || "") + " — " + ((s.tutorial && s.tutorial.tip) || "")
    });
  });
  entries.push({
    cat: "spells",
    title: "8 Hidden Relic Spells [R]",
    tag: "Secret",
    desc: "Crimson Sepulcher Nova, Sunbeam Javelin, Shifting Sirocco, Starlight Barrage, Abyssal Maelstrom, Ashen Meteorfall, Aether Vortex & Astral Time-Ward."
  });

  Object.values(VEHICLE_CATALOG).forEach(function (v) {
    entries.push({
      cat: "vehicles",
      title: v.label + " [G]",
      tag: "Mount",
      desc: (v.summary || "") + " — " + ((v.tutorial && v.tutorial.tip) || "")
    });
  });

  Object.values(DUNGEON_RANKS).forEach(function (r) {
    entries.push({
      cat: "dungeons",
      title: r.label,
      tag: "Rank " + r.rank,
      desc: "Rec Lv." + r.recommendedLevel + " • Foes: " + r.enemyCount + (r.hasBoss ? " + Boss" : "") + " (" + r.enemyHpMult + "x HP) • Reward: +" + r.rewards.gold + " Gold, +" + r.rewards.core + " Core. Easy gates sit near Villages; hard gates lie far out."
    });
  });

  entries.push(
    { cat: "tips", title: "Conditional Hidden Gates", tag: "Tip", desc: "Some gates appear ONLY after completing Quests (Moonfall Gate NE of City), at Night (Crescent Moonwell Rift), in Bad Weather Storms/Blizzards (Tempest Vault), or via Map Fragments." },
    { cat: "tips", title: "Boss Spirit Binding", tag: "Tip", desc: "Defeating Dungeon Bosses gives a chance to bind their original Spirit Ally (with rising pity chance on resist). Active ally limit scales with Player Level (1–5 solo, 1 in Multiplayer)." },
    { cat: "tips", title: "Enemy Territory & Leashing", tag: "Tip", desc: "World enemies stay peaceful until you enter their range and stop chasing once you leave their territory." },
    { cat: "tips", title: "UI & Readability Settings", tag: "Tip", desc: "Open Pause [B] -> Settings to adjust Interface Size (80%–125%), Graphics, FOV, Volume, and Controls." }
  );
  return entries;
}

export function renderHelpDrawer() {
  const listEl = typeof document !== "undefined" ? document.getElementById("help-entries") : null;
  if (!listEl) return;
  const searchEl = document.getElementById("help-search-input");
  const query = searchEl && searchEl.value ? searchEl.value.trim().toLowerCase() : "";
  const all = getHelpEntriesData();
  const filtered = all.filter(function (item) {
    if (_helpCategory !== "all" && item.cat !== _helpCategory) return false;
    if (!query) return true;
    return (item.title + " " + item.tag + " " + item.desc).toLowerCase().indexOf(query) !== -1;
  });

  listEl.innerHTML = "";
  if (filtered.length === 0) {
    const empty = document.createElement("div");
    empty.className = "help-entry-card";
    empty.innerHTML = '<div class="help-entry-desc">No matches for "' + query.replace(/</g, "&lt;") + '". Try searching: boss, horse, dungeon, spear, [Y].</div>';
    listEl.appendChild(empty);
    return;
  }
  filtered.forEach(function (item) {
    const card = document.createElement("div");
    card.className = "help-entry-card";
    card.innerHTML =
      '<div class="help-entry-title"><span>' + item.title + '</span><span class="help-entry-tag">' + item.tag + '</span></div>' +
      '<div class="help-entry-desc">' + item.desc + '</div>';
    listEl.appendChild(card);
  });
}

export function toggleHelpDrawer(forceOpen) {
  const drawer = typeof document !== "undefined" ? document.getElementById("help-drawer") : null;
  const tabBtn = typeof document !== "undefined" ? document.getElementById("help-tab-btn") : null;
  if (!drawer) return false;
  const willOpen = typeof forceOpen === "boolean" ? forceOpen : drawer.classList.contains("closed");
  drawer.classList.toggle("closed", !willOpen);
  if (tabBtn) tabBtn.setAttribute("aria-expanded", willOpen ? "true" : "false");
  if (willOpen) {
    renderHelpDrawer();
  }
  return willOpen;
}

export function setupInputAndCamera() {
  const canvas = refs.renderer.domElement;
  const promptEl = document.getElementById("pointer-prompt");
  const helpTabBtn = document.getElementById("help-tab-btn");
  const helpCloseBtn = document.getElementById("help-close-btn");
  const helpSearchInput = document.getElementById("help-search-input");
  const helpDrawer = document.getElementById("help-drawer");
  const partyCollapseBtn = document.getElementById("party-collapse-btn");
  const chatCollapseBtn = document.getElementById("chat-collapse-btn");
  const restartBtn = document.getElementById("restart-btn");

  if (helpDrawer && !helpDrawer.classList.contains("closed")) {
    helpDrawer.classList.add("closed");
  }
  renderHelpDrawer();

  if (helpTabBtn) {
    helpTabBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      SoundFX.uiClick();
      toggleHelpDrawer();
    });
  }
  if (helpCloseBtn) {
    helpCloseBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      SoundFX.uiClick();
      toggleHelpDrawer(false);
    });
  }
  if (helpSearchInput) {
    helpSearchInput.addEventListener("input", function () {
      renderHelpDrawer();
    });
  }
  const catBtns = document.querySelectorAll(".help-cat-btn[data-help-cat]");
  for (let i = 0; i < catBtns.length; i++) {
    catBtns[i].addEventListener("click", function (e) {
      e.stopPropagation();
      SoundFX.uiClick();
      _helpCategory = this.getAttribute("data-help-cat") || "all";
      for (let k = 0; k < catBtns.length; k++) {
        catBtns[k].classList.toggle("active", catBtns[k] === this);
      }
      renderHelpDrawer();
    });
  }
  if (partyCollapseBtn) {
    partyCollapseBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      const panel = document.getElementById("mp-party-panel");
      if (!panel) return;
      const collapsed = panel.classList.toggle("collapsed");
      partyCollapseBtn.textContent = collapsed ? "+" : "−";
    });
  }
  if (chatCollapseBtn) {
    chatCollapseBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      const box = document.getElementById("mp-chat-box");
      if (!box) return;
      const collapsed = box.classList.toggle("collapsed");
      chatCollapseBtn.textContent = collapsed ? "+" : "−";
    });
  }

  if (restartBtn) {
    restartBtn.addEventListener("click", function () {
      restartGame();
    });
  }
  if (hudRefs.summonEchoBtn) {
    hudRefs.summonEchoBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      SoundFX.unlock();
      summonOrRecallEchoWarband();
    });
  }
  if (hudRefs.allyCmdFollow) {
    hudRefs.allyCmdFollow.addEventListener("click", function (e) { e.stopPropagation(); SoundFX.unlock(); setAllyCommandMode("follow"); });
  }
  if (hudRefs.allyCmdAttack) {
    hudRefs.allyCmdAttack.addEventListener("click", function (e) { e.stopPropagation(); SoundFX.unlock(); setAllyCommandMode("attack"); });
  }
  if (hudRefs.allyCmdGuard) {
    hudRefs.allyCmdGuard.addEventListener("click", function (e) { e.stopPropagation(); SoundFX.unlock(); setAllyCommandMode("guard"); });
  }
  if (hudRefs.hiddenSpellBtn) {
    hudRefs.hiddenSpellBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      SoundFX.unlock();
      tryCastHiddenSpell();
    });
  }
  if (hudRefs.openCollectionBtn) {
    hudRefs.openCollectionBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      SoundFX.unlock();
      toggleCollectionBook();
    });
  }
  const invColBtn = document.getElementById("inv-collection-btn");
  if (invColBtn) invColBtn.addEventListener("click", function () { SoundFX.uiClick(); toggleCollectionBook(true); });
  const colCloseBtn = document.getElementById("col-close-btn");
  if (colCloseBtn) colCloseBtn.addEventListener("click", function () { SoundFX.uiClick(); toggleCollectionBook(false); });
  const openDlBtn = document.getElementById("open-dungeon-log-btn");
  if (openDlBtn) openDlBtn.addEventListener("click", function (e) { e.stopPropagation(); SoundFX.unlock(); toggleDungeonLogModal(); });
  const invDlBtn = document.getElementById("inv-dungeon-log-btn");
  if (invDlBtn) invDlBtn.addEventListener("click", function () { SoundFX.uiClick(); toggleDungeonLogModal(true); });
  const dlCloseBtn = document.getElementById("dl-close-btn");
  if (dlCloseBtn) dlCloseBtn.addEventListener("click", function () { SoundFX.uiClick(); toggleDungeonLogModal(false); });

  const spellClickMap = {
    fireball: hudRefs.spellSlotFireball,
    freeze: hudRefs.spellSlotFreeze,
    lightning: hudRefs.spellSlotLightning,
    heal: hudRefs.spellSlotHeal,
    shield: hudRefs.spellSlotShield,
    dash: hudRefs.spellSlotDash
  };
  Object.entries(spellClickMap).forEach(function ([sId, el]) {
    if (!el) return;
    el.addEventListener("click", function (e) {
      e.stopPropagation();
      SoundFX.unlock();
      if (gameState.screenMode === "playing" && !gameState.isDead) {
        setActiveSpell(sId, false);
      }
    });
  });

  const weaponClickMap = {
    sword: hudRefs.slotSword,
    bow: hudRefs.slotBow,
    spear: hudRefs.slotSpear,
    dualswords: hudRefs.slotDual,
    axe: hudRefs.slotAxe,
    hammer: hudRefs.slotHammer
  };
  Object.entries(weaponClickMap).forEach(function ([wId, el]) {
    if (!el) return;
    el.addEventListener("click", function (e) {
      e.stopPropagation();
      SoundFX.unlock();
      if (gameState.screenMode === "playing" && !gameState.isDead) {
        setActiveWeapon(wId);
      }
    });
  });

  // Radial Weapon Wheel logic (driven dynamically from VALID_WEAPON_IDS)
  let wheelHoveredWeapon = null;
  let wheelSliceEls = [];
  let wheelLabelEls = [];

  function setWheelHovered(wId) {
    wheelHoveredWeapon = wId;
    for (let i = 0; i < wheelSliceEls.length; i++) {
      const sw = wheelSliceEls[i].getAttribute("data-weapon");
      wheelSliceEls[i].classList.toggle("hovered", sw === wId);
    }
    const targetId = wId || gameState.weapon || "sword";
    const entry = WEAPON_CATALOG[targetId];
    if (!entry) return;
    const lvl = (gameState.weaponLevels && gameState.weaponLevels[targetId]) || 1;
    const unlocked = isWeaponUnlocked(targetId);
    if (hudRefs.wheelWeaponName) {
      hudRefs.wheelWeaponName.textContent = entry.label + (lvl > 1 ? (" Lv." + lvl) : "");
    }
    if (hudRefs.wheelWeaponStats) {
      hudRefs.wheelWeaponStats.textContent = getWeaponStatsSummary(targetId) || entry.summary || "";
    }
    if (hudRefs.wheelWeaponHint) {
      hudRefs.wheelWeaponHint.textContent = unlocked
        ? "Release [Tab] or Click to Equip"
        : ((entry.storyUnlock && entry.storyUnlock.description) || "Locked");
    }
  }

  function buildWeaponWheel() {
    const svg = hudRefs.weaponWheelSvg;
    const labelsEl = hudRefs.weaponWheelLabels;
    if (!svg || !labelsEl) return;
    svg.innerHTML = "";
    labelsEl.innerHTML = "";
    wheelSliceEls = [];
    wheelLabelEls = [];

    const count = VALID_WEAPON_IDS.length;
    if (count === 0) return;
    const cx = 180;
    const cy = 180;
    const rOuter = 172;
    const rInner = 74;
    const rLabel = (rOuter + rInner) * 0.5;
    const step = (Math.PI * 2) / count;
    const gap = 0.025;

    for (let i = 0; i < count; i++) {
      const wId = VALID_WEAPON_IDS[i];
      const entry = WEAPON_CATALOG[wId];
      const a0 = -Math.PI / 2 - step / 2 + i * step + gap;
      const a1 = a0 + step - gap * 2;
      const aMid = (a0 + a1) * 0.5;

      const x0o = cx + Math.cos(a0) * rOuter;
      const y0o = cy + Math.sin(a0) * rOuter;
      const x1o = cx + Math.cos(a1) * rOuter;
      const y1o = cy + Math.sin(a1) * rOuter;
      const x1i = cx + Math.cos(a1) * rInner;
      const y1i = cy + Math.sin(a1) * rInner;
      const x0i = cx + Math.cos(a0) * rInner;
      const y0i = cy + Math.sin(a0) * rInner;

      const largeArc = (a1 - a0) > Math.PI ? 1 : 0;
      const d = [
        "M", x0o.toFixed(2), y0o.toFixed(2),
        "A", rOuter, rOuter, 0, largeArc, 1, x1o.toFixed(2), y1o.toFixed(2),
        "L", x1i.toFixed(2), y1i.toFixed(2),
        "A", rInner, rInner, 0, largeArc, 0, x0i.toFixed(2), y0i.toFixed(2),
        "Z"
      ].join(" ");

      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", d);
      path.setAttribute("data-weapon", wId);
      const unlocked = isWeaponUnlocked(wId);
      path.setAttribute("class", "wheel-slice" + (gameState.weapon === wId ? " active" : "") + (!unlocked ? " locked" : ""));
      path.addEventListener("mouseenter", function () { setWheelHovered(wId); });
      path.addEventListener("click", function (ev) {
        ev.stopPropagation();
        closeWeaponWheel(wId);
      });
      svg.appendChild(path);
      wheelSliceEls.push(path);

      const lbl = document.createElement("div");
      lbl.className = "wheel-label" + (!unlocked ? " locked" : "");
      lbl.style.left = (cx + Math.cos(aMid) * rLabel).toFixed(1) + "px";
      lbl.style.top = (cy + Math.sin(aMid) * rLabel).toFixed(1) + "px";
      const lvl = (gameState.weaponLevels && gameState.weaponLevels[wId]) || 1;
      lbl.innerHTML = (entry.shortLabel || entry.label) + '<span class="wheel-label-lvl">' + (unlocked ? ("Lv." + lvl) : "LOCKED") + "</span>";
      labelsEl.appendChild(lbl);
      wheelLabelEls.push(lbl);
    }
  }

  function openWeaponWheel() {
    if (gameState.weaponWheelOpen || gameState.isDead || gameState.screenMode !== "playing") return;
    if (gameState.inventoryOpen || gameState.survivalModalOpen || gameState.fastTravelOpen || gameState.activeDialogueNpc || gameState.cutsceneOpen || gameState.tutorialOpen) return;
    gameState.weaponWheelOpen = true;
    gameState.isAiming = false;
    gameState.isBlocking = false;
    inputState.rightMouseDown = false;
    if (document.pointerLockElement && document.exitPointerLock) {
      try { document.exitPointerLock(); } catch (_) {}
    }
    buildWeaponWheel();
    setWheelHovered(gameState.weapon || "sword");
    if (hudRefs.weaponWheelOverlay) hudRefs.weaponWheelOverlay.classList.remove("hidden");
  }

  function closeWeaponWheel(explicitWeapon) {
    if (!gameState.weaponWheelOpen) return;
    const chosen = explicitWeapon !== undefined ? explicitWeapon : wheelHoveredWeapon;
    gameState.weaponWheelOpen = false;
    if (hudRefs.weaponWheelOverlay) hudRefs.weaponWheelOverlay.classList.add("hidden");
    if (chosen && chosen !== gameState.weapon) {
      setActiveWeapon(chosen);
    }
    wheelHoveredWeapon = null;
  }

  if (hudRefs.openWheelBtn) {
    hudRefs.openWheelBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      SoundFX.unlock();
      if (gameState.weaponWheelOpen) closeWeaponWheel(null);
      else openWeaponWheel();
    });
  }

  if (hudRefs.weaponWheelOverlay) {
    hudRefs.weaponWheelOverlay.addEventListener("mousemove", function (e) {
      if (!gameState.weaponWheelOpen || !hudRefs.weaponWheelBox) return;
      const rect = hudRefs.weaponWheelBox.getBoundingClientRect();
      const dx = e.clientX - (rect.left + rect.width * 0.5);
      const dy = e.clientY - (rect.top + rect.height * 0.5);
      if (Math.hypot(dx, dy) < 42) return;
      const count = VALID_WEAPON_IDS.length;
      if (count === 0) return;
      const step = (Math.PI * 2) / count;
      let ang = Math.atan2(dy, dx) + Math.PI / 2 + step / 2;
      while (ang < 0) ang += Math.PI * 2;
      while (ang >= Math.PI * 2) ang -= Math.PI * 2;
      const idx = Math.floor(ang / step) % count;
      setWheelHovered(VALID_WEAPON_IDS[idx]);
    });
    hudRefs.weaponWheelOverlay.addEventListener("click", function (e) {
      if (e.target === hudRefs.weaponWheelOverlay) {
        closeWeaponWheel(null);
      }
    });
  }

  window.addEventListener("keydown", function (e) {
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") {
      if (e.code === "Escape" && e.target.blur) e.target.blur();
      return;
    }

    const code = e.code;
    keys[code] = true;

    if (code === "Enter" && gameState.screenMode === "playing" && !isModalOpen() && refs.mp && refs.mp.isActive()) {
      const chatInput = document.getElementById("mp-chat-input");
      if (chatInput) {
        e.preventDefault();
        for (const k in keys) keys[k] = false;
        inputState.rightMouseDown = false;
        if (document.pointerLockElement && document.exitPointerLock) {
          try { document.exitPointerLock(); } catch (_) {}
        }
        chatInput.focus();
      }
      return;
    }

    if (code === "KeyR" && gameState.screenMode === "playing" && !gameState.isDead && !isModalOpen() && refs.mp && refs.mp.isActive && refs.mp.isActive() && refs.mp.tryReviveNearest && refs.mp.tryReviveNearest()) {
      return;
    }
    if (code === "KeyR" && gameState.isDead && gameState.screenMode === "playing") {
      restartGame();
      return;
    }
    if (code === "KeyR" && gameState.screenMode === "playing" && !gameState.isDead && !isModalOpen()) {
      if (!(refs.mp && refs.mp.isActive())) {
        tryCastHiddenSpell();
        return;
      }
    }

    if (code === "KeyH" && !gameState.cutsceneOpen) {
      SoundFX.uiClick();
      toggleHelpDrawer();
      return;
    }

    if (gameState.cutsceneOpen) {
      if (code === "Space" || code === "Enter") {
        e.preventDefault();
        advanceCutscene();
      } else if (code === "Escape") {
        closeCutscene();
      }
      return;
    }

    if (gameState.tutorialOpen) {
      if (code === "Space" || code === "Enter") {
        e.preventDefault();
        advanceItemTutorial();
      } else if (code === "Escape") {
        closeItemTutorial();
      }
      return;
    }

    if (code === "Tab" && gameState.screenMode === "playing" && !gameState.isDead) {
      e.preventDefault();
      if (!e.repeat) {
        if (gameState.weaponWheelOpen) closeWeaponWheel(null);
        else openWeaponWheel();
      }
      return;
    }

    if (code === "Escape") {
      if (gameState.dungeonGateOpen) closeDungeonGateModal();
      else if (gameState.dungeonClearOpen) closeDungeonClearModal();
      else if (gameState.leaderboardOpen) closeLeaderboardModal();
      else if (gameState.collectionBookOpen) toggleCollectionBook(false);
      else if (gameState.dungeonLogOpen) toggleDungeonLogModal(false);
      else if (gameState.settingsOpen) toggleSettingsModal(false);
      else if (gameState.weaponWheelOpen) closeWeaponWheel(null);
      else if (gameState.fastTravelOpen) toggleFastTravelModal(false);
      else if (gameState.survivalModalOpen) toggleSurvivalModal(false);
      else if (gameState.inventoryOpen) toggleInventoryModal(false);
      else if (gameState.activeDialogueNpc) closeDialogue();
      else if (gameState.screenMode === "playing" && !gameState.isDead) togglePauseMenu(true);
      else if (gameState.screenMode === "paused") togglePauseMenu(false);
      return;
    }

    if (code === "KeyB" && !gameState.isDead) {
      if (gameState.screenMode === "playing" && !gameState.inventoryOpen && !gameState.survivalModalOpen && !gameState.fastTravelOpen && !gameState.activeDialogueNpc) {
        togglePauseMenu(true);
      } else if (gameState.screenMode === "paused") {
        togglePauseMenu(false);
      }
      return;
    }

    if ((code === "ArrowDown" || code === "ArrowUp") && (gameState.screenMode === "start" || gameState.screenMode === "paused") && !gameState.settingsOpen) {
      if (navigateVisibleMenu(code === "ArrowDown" ? 1 : -1)) {
        e.preventDefault();
      }
      return;
    }

    if (gameState.screenMode !== "playing" || gameState.isDead) return;

    if (code === "KeyI") {
      SoundFX.unlock();
      if (gameState.survivalModalOpen) toggleSurvivalModal(false);
      if (gameState.fastTravelOpen) toggleFastTravelModal(false);
      toggleInventoryModal();
      completeOnboardingStep("explore");
      return;
    } else if (code === "KeyK") {
      SoundFX.unlock();
      if (gameState.inventoryOpen) toggleInventoryModal(false);
      if (gameState.fastTravelOpen) toggleFastTravelModal(false);
      toggleSurvivalModal();
      return;
    } else if (code === "KeyN") {
      SoundFX.unlock();
      if (gameState.inventoryOpen) toggleInventoryModal(false);
      if (gameState.survivalModalOpen) toggleSurvivalModal(false);
      toggleFastTravelModal();
      return;
    } else if (code === "KeyU") {
      SoundFX.unlock();
      eatSurvivalRation();
      return;
    } else if (code === "KeyT") {
      SoundFX.unlock();
      if (gameState.activeDialogueNpc) handleDialoguePrimaryOrClose();
      else if (handleSecretsInteract()) return;
      else if (handleDungeonInteract()) return;
      else if (!gameState.inventoryOpen) {
        tryTalkToNearestVillager();
        completeOnboardingStep("explore");
      }
      return;
    } else if (code === "KeyP") {
      SoundFX.uiClick();
      saveGameToCloud({ reason: "manual" });
      return;
    } else if (code === "KeyL") {
      SoundFX.uiClick();
      loadGameFromCloud(false);
      return;
    } else if (code === "Semicolon") {
      SoundFX.unlock();
      toggleDungeonLogModal();
      return;
    } else if (code === "KeyO") {
      SoundFX.uiClick();
      if (refs.mp && refs.mp.isActive()) {
        showCombatToast("Time is synchronized in Multiplayer rooms.", 1.5);
      } else {
        advanceTimeOfDay(3);
      }
      return;
    }

    SoundFX.unlock();

    if (isModalOpen()) return;

    if (code === "Digit1") {
      setActiveWeapon("sword");
    } else if (code === "Digit2") {
      setActiveWeapon("bow");
    } else if (code === "Digit3") {
      setActiveWeapon("spear");
    } else if (code === "Digit4") {
      setActiveWeapon("dualswords");
    } else if (code === "Digit5") {
      setActiveSpell("fireball", false);
    } else if (code === "Digit6") {
      setActiveSpell("freeze", false);
    } else if (code === "Digit7") {
      setActiveSpell("lightning", false);
    } else if (code === "Digit8") {
      setActiveSpell("heal", false);
    } else if (code === "Digit9") {
      setActiveSpell("shield", false);
    } else if (code === "Digit0") {
      setActiveSpell("dash", false);
    } else if (code === "KeyZ") {
      cycleActiveSpell(1);
    } else if (code === "KeyX") {
      tryCastSpell();
    } else if (code === "KeyY") {
      summonOrRecallEchoWarband();
    } else if (code === "BracketLeft") {
      setAllyCommandMode("follow");
    } else if (code === "BracketRight") {
      setAllyCommandMode("attack");
    } else if (code === "Backslash") {
      setAllyCommandMode("guard");
    } else if (code === "Space") {
      e.preventDefault();
      tryJump();
    } else if (code === "KeyC") {
      tryDodgeRoll();
    } else if (code === "KeyG") {
      tryMountOrDismount();
    } else if (code === "KeyV") {
      whistleForHorse();
    } else if (code === "KeyJ") {
      handlePrimaryAttack(false);
    } else if (code === "KeyE") {
      handleSecondaryAttack();
    } else if (code === "KeyF") {
      if (gameState.weapon === "spear") tryThrowSpear();
      else if (gameState.weapon === "dualswords") tryAttack("spin");
      else if (gameState.weapon === "axe") tryAttack("sunder");
      else if (gameState.weapon === "hammer") tryAttack("seismic_slam");
    } else if (code === "KeyQ") {
      if (gameState.weapon === "bow") {
        gameState.crystalToggle = !gameState.crystalToggle;
      } else {
        toggleTargetLockOn();
      }
    } else if (code === "KeyM") {
      gameState.minimapWorldMode = !gameState.minimapWorldMode;
    }
  });

  window.addEventListener("keyup", function (e) {
    keys[e.code] = false;
    if (e.code === "Tab" && gameState.weaponWheelOpen) {
      e.preventDefault();
      closeWeaponWheel(wheelHoveredWeapon);
    }
  });

  window.addEventListener("blur", function () {
    for (const k in keys) keys[k] = false;
    inputState.rightMouseDown = false;
    camState.isDragging = false;
  });

  // Pointer lock + drag fallback
  canvas.addEventListener("click", function () {
    if (gameState.isDead || isModalOpen()) return;
    if (document.pointerLockElement !== canvas && canvas.requestPointerLock) {
      try {
        canvas.requestPointerLock();
      } catch (_) {
        // Drag fallback still works if pointer lock is unavailable
      }
    }
  });

  canvas.addEventListener("contextmenu", function (e) {
    e.preventDefault();
  });

  canvas.addEventListener("mousedown", function (e) {
    SoundFX.unlock();
    if (gameState.isDead || isModalOpen()) return;
    if (e.button === 1) {
      e.preventDefault();
      toggleTargetLockOn();
    } else if (e.button === 2) {
      e.preventDefault();
      inputState.rightMouseDown = true;
      if (gameState.weapon === "dualswords") {
        tryAttack("spin");
      } else if (gameState.weapon === "axe") {
        tryAttack("sunder");
      } else if (gameState.weapon === "hammer") {
        tryAttack("seismic_slam");
      }
    } else if (e.button === 0) {
      if (camState.pointerLocked) {
        const isShift = Boolean(keys["ShiftLeft"] || keys["ShiftRight"]);
        handlePrimaryAttack(isShift);
      } else {
        camState.isDragging = true;
        camState.lastMouseX = e.clientX;
        camState.lastMouseY = e.clientY;
      }
    }
  });

  window.addEventListener("mouseup", function (e) {
    if (e.button === 1) {
      e.preventDefault();
      toggleTargetLockOn();
    } else if (e.button === 2) {
      if (inputState.rightMouseDown && gameState.weapon === "spear" && gameState.hasSpear && !gameState.isDead && !gameState.isRolling) {
        tryThrowSpear();
      }
      inputState.rightMouseDown = false;
      gameState.crystalToggle = false;
    }
    if (e.button === 0) camState.isDragging = false;
  });

  document.addEventListener("pointerlockchange", function () {
    camState.pointerLocked = document.pointerLockElement === canvas;
    if (promptEl) {
      promptEl.classList.toggle("hidden", camState.pointerLocked);
    }
  });

  window.addEventListener("mousemove", function (e) {
    let dx = 0;
    let dy = 0;

    if (camState.pointerLocked) {
      dx = e.movementX || 0;
      dy = e.movementY || 0;
    } else if (camState.isDragging) {
      dx = e.clientX - camState.lastMouseX;
      dy = e.clientY - camState.lastMouseY;
      camState.lastMouseX = e.clientX;
      camState.lastMouseY = e.clientY;
    } else {
      return;
    }

    const sensScale = gameState.isCrystalSight ? 0.45 : (gameState.isAiming ? 0.72 : 1.0);
    const userSens = gameState.settings && typeof gameState.settings.mouseSensitivity === "number"
      ? gameState.settings.mouseSensitivity
      : 1.0;
    const ySign = (gameState.settings && gameState.settings.invertY) ? -1 : 1;
    if (dx !== 0 || dy !== 0) {
      camState.manualOrbitTimer = 1.6;
    }
    camState.yaw -= dx * CONFIG.cameraSensitivity * sensScale * userSens;
    camState.pitch += dy * ySign * CONFIG.cameraSensitivity * sensScale * userSens;
    camState.pitch = Math.max(
      CONFIG.cameraMinPitch,
      Math.min(CONFIG.cameraMaxPitch, camState.pitch)
    );
  });

  canvas.addEventListener("wheel", function (e) {
    e.preventDefault();
    const cur = typeof camState.targetDistance === "number" ? camState.targetDistance : camState.distance;
    camState.targetDistance = Math.max(
      CONFIG.cameraMinDist,
      Math.min(CONFIG.cameraMaxDist, cur + e.deltaY * 0.006)
    );
  }, { passive: false });
}
