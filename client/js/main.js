// ============================================================================
// MAIN ENTRY POINT & GAME LOOP (/client/js/main.js)
// ============================================================================
import { setupErrorDisplay } from "./errors.js";
import { VALID_WEAPON_IDS } from "./catalog.js";
import { gameState, camState, refs } from "./state.js";
import { createSceneAndRenderer, createSkyAndLighting, createTerrain, createObstacles, updateDayNight, updateWeather, updateWorldStreaming, separateCharacters, updateSunShadow, getRegionAt, isNightTime } from "./world.js";
import { SoundFX, MusicEngine, updateCaveAmbience } from "./audio.js";
import { showCombatToast } from "./effects.js";
import { createExpandedWorld } from "./worldExtras.js";
import { createWildlifePool, updateWildlife, updateWaystones, setupFastTravelUI, toggleFastTravelModal } from "./wildlife.js";
import { createCharacter, updateArrows, updateThrownSpear, updateCamera, updatePlayer, updateWeaponVisualGlow, setActiveWeapon, tryJump, tryDodgeRoll, handlePrimaryAttack, handleSecondaryAttack, tryThrowSpear, toggleTargetLockOn, damagePlayer } from "./player.js";
import { updateMagic, cycleActiveSpell, tryCastSpell } from "./magic.js";
import { initAmbientMotes, updateAmbientMotes, updateEffects } from "./effects.js";
import { createEnemies, updateEnemies, damageEnemy, syncNightSecretBosses } from "./enemies.js";
import { registerOathHooks, updateOathAllies } from "./oath.js";
import { initOverworldSecrets, updateSecrets, handleSecretsInteract, registerSecretHooks, loadDiscoveriesFromServer } from "./secrets.js";
import { createHorse, createCamel, createElephant, createChariot, createBird, createFuelCrystals, updateHorse, updateCamelIdle, updateElephantIdle, updateChariotIdle, updateBirdIdle, updateFuelCrystals, getChariotDriverPosition, getBirdSeatPosition, getCamelSeatPosition, getElephantSeatPosition, tryMountOrDismount, whistleForHorse } from "./mounts.js";
import { createCollectables, createVillagers, updateCollectables, updateVillagers, updateMainStory, updateAutoSaveAndCheckpoints, setupPhase9UIButtons, setupPhase10Menus, loadGraphicsAndAudioPrefs, setupPhase11Settings, applyGraphicsSettings, startNewMode, togglePauseMenu, toggleSettingsModal, toggleInventoryModal, toggleCollectionBook, renderCollectionBook, saveGameToCloud, getNearestVillager, tryTalkToNearestVillager, handleDialoguePrimaryOrClose, closeDialogue } from "./worldLife.js";
import { hudRefs, initCompass, initMinimapBackground, setupInputAndCamera, updateHUD, navigateVisibleMenu } from "./ui.js";
import { initAccountBar } from "./authClient.js";
import { updateSurvivalMode, setupModeOverlaysUI, updateOnboardingTutorial, completeOnboardingStep, isWeaponUnlocked, advanceCutscene, closeCutscene, advanceItemTutorial, closeItemTutorial, toggleSurvivalModal } from "./modes.js";
import { initMultiplayer, updateMultiplayer, registerMultiplayerHooks } from "./multiplayer.js";
import { initGamepad, pollGamepad, registerGamepadHooks } from "./gamepad.js";
import { createDungeonGates, setupDungeonUI, registerDungeonHooks, updateDungeons, handleDungeonInteract, closeDungeonGateModal, closeDungeonClearModal, closeLeaderboardModal, syncHiddenGatesFromDiscoveries } from "./dungeons.js";

setupErrorDisplay();

let _fpsFrames = 0;
let _fpsAccum = 0;

function updateFpsDisplay(rawDt) {
  const el = hudRefs.fpsCounter;
  if (gameState.settings && gameState.settings.showFpsCounter === false) {
    if (el) el.classList.add("hidden");
    return;
  }
  _fpsFrames++;
  _fpsAccum += rawDt;
  if (_fpsAccum >= 0.4) {
    const fps = Math.round(_fpsFrames / _fpsAccum);
    const chunkCount = Object.keys(refs.loadedChunkMap || {}).length;
    if (el) {
      el.classList.remove("hidden");
      el.textContent = fps + " FPS • " + chunkCount + " Chunks";
      el.classList.toggle("fps-warn", fps >= 30 && fps < 50);
      el.classList.toggle("fps-low", fps < 30);
    }
    _fpsFrames = 0;
    _fpsAccum = 0;
  }
}

function tickAdaptiveMusic(dt) {
  const pPos = refs.playerGroup ? refs.playerGroup.position : null;
  const reg = pPos ? getRegionAt(pPos.x, pPos.z) : null;
  MusicEngine.update(dt, {
    regionId: reg ? reg.id : "",
    isNight: isNightTime()
  });
}

function animate() {
  requestAnimationFrame(animate);
  const rawDt = Math.max(0.0001, refs.clock.getDelta());
  const dt = Math.min(0.05, rawDt);
  updateFpsDisplay(rawDt);
  pollGamepad(rawDt);
  tickAdaptiveMusic(dt);

  if (gameState.screenMode === "start") {
    camState.yaw += dt * 0.14;
    updateDayNight(dt * 0.35, false);
    updateAmbientMotes(dt);
    updateWorldStreaming(false);
    updateSunShadow();
    updateCamera(dt);
    refs.minimapTimer = Math.max(0, refs.minimapTimer - dt);
    updateHUD();
    refs.renderer.render(refs.scene, refs.camera);
    return;
  }

  if (gameState.screenMode === "paused" || gameState.screenMode === "ending") {
    updateMultiplayer(dt);
    refs.minimapTimer = 0;
    updateHUD();
    refs.renderer.render(refs.scene, refs.camera);
    return;
  }

  if (gameState.hitStopTimer > 0) {
    gameState.hitStopTimer = Math.max(0, gameState.hitStopTimer - dt);
    updateMultiplayer(dt);
    updateEffects(dt);
    updateCamera(dt);
    updateHUD();
    refs.renderer.render(refs.scene, refs.camera);
    return;
  }

  refs.minimapTimer = Math.max(0, refs.minimapTimer - dt);
  updateDayNight(dt, false);
  updateWeather(dt);
  updateAmbientMotes(dt);
  updatePlayer(dt);
  if (!gameState.inDungeon) {
    updateHorse(dt);
    updateCamelIdle(dt);
    updateElephantIdle(dt);
    updateChariotIdle(dt);
    updateBirdIdle(dt);
    updateFuelCrystals(dt);
    updateCollectables(dt);
    updateVillagers(dt);
    updateWildlife(dt);
    updateWaystones();
  }
  updateEnemies(dt);
  updateOathAllies(dt);
  updateDungeons(dt);
  updateCaveAmbience(dt);
  updateSecrets(dt);
  updateMultiplayer(dt);
  updateMainStory();
  updateSurvivalMode(dt);
  updateAutoSaveAndCheckpoints(dt);
  separateCharacters();
  if (gameState.isMounted && refs.horseGroup) {
    refs.playerGroup.position.set(
      refs.horseGroup.position.x,
      refs.horseGroup.position.y + 1.04,
      refs.horseGroup.position.z
    );
  } else if (gameState.isOnElephant && refs.elephantGroup) {
    refs.playerGroup.position.copy(getElephantSeatPosition());
  } else if (gameState.isOnCamel && refs.camelGroup) {
    refs.playerGroup.position.copy(getCamelSeatPosition());
  } else if (gameState.isInChariot && refs.chariotGroup) {
    refs.playerGroup.position.copy(getChariotDriverPosition());
  } else if (gameState.isOnBird && refs.birdGroup) {
    refs.playerGroup.position.copy(getBirdSeatPosition());
  }
  updateArrows(dt);
  updateThrownSpear(dt);
  updateMagic(dt);
  updateEffects(dt);
  updateWorldStreaming(false);
  updateSunShadow();
  updateCamera(dt);
  updateOnboardingTutorial(camState.yaw, camState.lockedEnemyIndex);
  updateHUD();

  refs.renderer.render(refs.scene, refs.camera);
}

function init() {
  if (typeof THREE === "undefined") {
    window.showGameError(
      "Three.js failed to load from the CDN.\n" +
      "Check your internet connection and reload index.html."
    );
    return;
  }

  try {
    loadGraphicsAndAudioPrefs();
    createSceneAndRenderer();
    createSkyAndLighting();
    createTerrain();
    createObstacles();
    createExpandedWorld();
    createCharacter();
    createHorse();
    createCamel();
    createElephant();
    createChariot();
    createBird();
    createFuelCrystals();
    createCollectables();
    createVillagers();
    createEnemies();
    createDungeonGates();
    initOverworldSecrets();
    createWildlifePool();
    initAmbientMotes();
    initCompass();
    initMinimapBackground();
    setupInputAndCamera();
    setupPhase9UIButtons();
    setupPhase10Menus();
    setupPhase11Settings();
    setupModeOverlaysUI();
    setupFastTravelUI();
    setupDungeonUI();
    registerDungeonHooks({
      onSaveAtEntrance: saveGameToCloud,
      onDamagePlayer: damagePlayer
    });
    registerOathHooks({
      onDamageEnemy: damageEnemy
    });
    registerSecretHooks({
      onSpawnNightBoss: syncNightSecretBosses,
      onSyncHiddenGates: syncHiddenGatesFromDiscoveries,
      onRefreshCollectionUI: renderCollectionBook,
      onEquipHiddenStyle: setActiveWeapon
    });
    loadDiscoveriesFromServer();
    initAccountBar();
    registerMultiplayerHooks({
      onStartSurvivalRoom: function () { startNewMode("survival"); }
    });
    registerGamepadHooks({
      onPrimaryAttack: handlePrimaryAttack,
      onSecondaryAttack: handleSecondaryAttack,
      onThrowSpear: tryThrowSpear,
      onJump: tryJump,
      onDodgeRoll: tryDodgeRoll,
      onMountOrInteract: function () {
        if (handleSecretsInteract()) return;
        if (handleDungeonInteract()) return;
        const nearNpc = getNearestVillager();
        if (nearNpc) {
          tryTalkToNearestVillager();
          completeOnboardingStep("explore");
        } else {
          tryMountOrDismount();
        }
      },
      onCastSpell: tryCastSpell,
      onCycleWeapon: function (dir) {
        const unlocked = VALID_WEAPON_IDS.filter(function (id) { return isWeaponUnlocked(id); });
        if (unlocked.length <= 1) return;
        const idx = unlocked.indexOf(gameState.weapon);
        const nextIdx = idx === -1 ? 0 : (idx + (dir >= 0 ? 1 : -1) + unlocked.length) % unlocked.length;
        setActiveWeapon(unlocked[nextIdx]);
      },
      onCycleSpell: cycleActiveSpell,
      onWhistle: whistleForHorse,
      onToggleLockOn: toggleTargetLockOn,
      onTogglePause: function () {
        if (gameState.screenMode === "playing" && !gameState.isDead) togglePauseMenu(true);
        else if (gameState.screenMode === "paused") togglePauseMenu(false);
      },
      onToggleMinimap: function () {
        gameState.minimapWorldMode = !gameState.minimapWorldMode;
      },
      onToggleJournal: function () {
        if (gameState.survivalModalOpen) toggleSurvivalModal(false);
        if (gameState.fastTravelOpen) toggleFastTravelModal(false);
        toggleInventoryModal();
        completeOnboardingStep("explore");
      },
      onCancelUI: function () {
        if (gameState.dungeonGateOpen) closeDungeonGateModal();
        else if (gameState.dungeonClearOpen) closeDungeonClearModal();
        else if (gameState.leaderboardOpen) closeLeaderboardModal();
        else if (gameState.collectionBookOpen) toggleCollectionBook(false);
        else if (gameState.settingsOpen) toggleSettingsModal(false);
        else if (gameState.fastTravelOpen) toggleFastTravelModal(false);
        else if (gameState.survivalModalOpen) toggleSurvivalModal(false);
        else if (gameState.inventoryOpen) toggleInventoryModal(false);
        else if (gameState.activeDialogueNpc) closeDialogue();
        else if (gameState.tutorialOpen) closeItemTutorial();
        else if (gameState.cutsceneOpen) closeCutscene();
        else if (gameState.screenMode === "paused") togglePauseMenu(false);
      },
      onConfirmUI: function () {
        if (gameState.cutsceneOpen) advanceCutscene();
        else if (gameState.tutorialOpen) advanceItemTutorial();
        else if (gameState.activeDialogueNpc) handleDialoguePrimaryOrClose();
        else if (typeof document !== "undefined" && document.activeElement && document.activeElement.tagName === "BUTTON") {
          document.activeElement.click();
        } else if (gameState.screenMode === "start") {
          startNewMode("story");
        } else if (gameState.screenMode === "paused") {
          togglePauseMenu(false);
        }
      },
      onNavigateUI: navigateVisibleMenu,
      onShowToast: showCombatToast,
      onPlayClick: function () { SoundFX.uiClick(); }
    });
    initGamepad();
    initMultiplayer();
    applyGraphicsSettings(gameState.graphicsQuality, true);
    updateWeaponVisualGlow();
    updateWorldStreaming(true);
    updateSunShadow();
    updateHUD();
    animate();
  } catch (err) {
    window.showGameError(err && err.stack ? err.stack : String(err));
  }
}

init();
