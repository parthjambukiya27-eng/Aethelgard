// ============================================================================
// MAIN ENTRY POINT & GAME LOOP (/client/js/main.js)
// ============================================================================
import { setupErrorDisplay } from "./errors.js";
import { gameState, camState, refs } from "./state.js";
import { createSceneAndRenderer, createSkyAndLighting, createTerrain, createObstacles, updateDayNight, updateWorldStreaming, separateCharacters, updateSunShadow } from "./world.js";
import { createExpandedWorld } from "./worldExtras.js";
import { createWildlifePool, updateWildlife, updateWaystones, setupFastTravelUI } from "./wildlife.js";
import { createCharacter, updateArrows, updateThrownSpear, updateCamera, updatePlayer, updateWeaponVisualGlow } from "./player.js";
import { updateMagic } from "./magic.js";
import { initAmbientMotes, updateAmbientMotes, updateEffects } from "./effects.js";
import { createEnemies, updateEnemies } from "./enemies.js";
import { createHorse, createCamel, createElephant, createChariot, createBird, createFuelCrystals, updateHorse, updateCamelIdle, updateElephantIdle, updateChariotIdle, updateBirdIdle, updateFuelCrystals, getChariotDriverPosition, getBirdSeatPosition, getCamelSeatPosition, getElephantSeatPosition } from "./mounts.js";
import { createCollectables, createVillagers, updateCollectables, updateVillagers, updateMainStory, updateAutoSaveAndCheckpoints, setupPhase9UIButtons, setupPhase10Menus, loadGraphicsAndAudioPrefs, setupPhase11Settings, applyGraphicsSettings, startNewMode } from "./worldLife.js";
import { hudRefs, initCompass, initMinimapBackground, setupInputAndCamera, updateHUD } from "./ui.js";
import { initAccountBar } from "./authClient.js";
import { updateSurvivalMode, setupModeOverlaysUI } from "./modes.js";
import { initMultiplayer, updateMultiplayer, registerMultiplayerHooks } from "./multiplayer.js";

setupErrorDisplay();

let _fpsFrames = 0;
let _fpsAccum = 0;

function updateFpsDisplay(rawDt) {
  _fpsFrames++;
  _fpsAccum += rawDt;
  if (_fpsAccum >= 0.4) {
    const fps = Math.round(_fpsFrames / _fpsAccum);
    const chunkCount = Object.keys(refs.loadedChunkMap || {}).length;
    const el = hudRefs.fpsCounter;
    if (el) {
      el.textContent = fps + " FPS • " + chunkCount + " Chunks";
      el.classList.toggle("fps-warn", fps >= 30 && fps < 50);
      el.classList.toggle("fps-low", fps < 30);
    }
    _fpsFrames = 0;
    _fpsAccum = 0;
  }
}

function animate() {
  requestAnimationFrame(animate);
  const rawDt = Math.max(0.0001, refs.clock.getDelta());
  const dt = Math.min(0.05, rawDt);
  updateFpsDisplay(rawDt);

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

  refs.minimapTimer = Math.max(0, refs.minimapTimer - dt);
  updateDayNight(dt, false);
  updateAmbientMotes(dt);
  updatePlayer(dt);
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
  updateEnemies(dt);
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
    initAccountBar();
    registerMultiplayerHooks({
      onStartSurvivalRoom: function () { startNewMode("survival"); }
    });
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
