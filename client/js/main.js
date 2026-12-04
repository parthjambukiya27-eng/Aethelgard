// ============================================================================
// MAIN ENTRY POINT & GAME LOOP (/client/js/main.js)
// ============================================================================
import { setupErrorDisplay } from "./errors.js";
import { gameState, camState, refs } from "./state.js";
import { createSceneAndRenderer, createSkyAndLighting, createTerrain, createObstacles, updateDayNight, updateWorldStreaming, separateCharacters, updateSunShadow } from "./world.js";
import { createCharacter, updateArrows, updateThrownSpear, updateCamera, updatePlayer, updateWeaponVisualGlow } from "./player.js";
import { initAmbientMotes, updateAmbientMotes, updateEffects } from "./effects.js";
import { createEnemies, updateEnemies } from "./enemies.js";
import { createHorse, createChariot, createBird, createFuelCrystals, updateHorse, updateChariotIdle, updateBirdIdle, updateFuelCrystals, getChariotDriverPosition, getBirdSeatPosition } from "./mounts.js";
import { createCollectables, createVillagers, updateCollectables, updateVillagers, updateMainStory, updateAutoSaveAndCheckpoints, setupPhase9UIButtons, setupPhase10Menus, loadGraphicsAndAudioPrefs, setupPhase11Settings, applyGraphicsSettings } from "./worldLife.js";
import { initCompass, initMinimapBackground, setupInputAndCamera, updateHUD } from "./ui.js";
import { initAccountBar } from "./authClient.js";
import { updateSurvivalMode, setupModeOverlaysUI } from "./modes.js";

setupErrorDisplay();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, refs.clock.getDelta());

  if (gameState.screenMode === "start") {
    camState.yaw += dt * 0.14;
    updateDayNight(dt * 0.35, false);
    updateAmbientMotes(dt);
    updateWorldStreaming();
    updateSunShadow();
    updateCamera(dt);
    refs.minimapTimer = Math.max(0, refs.minimapTimer - dt);
    updateHUD();
    refs.renderer.render(refs.scene, refs.camera);
    return;
  }

  if (gameState.screenMode === "paused" || gameState.screenMode === "ending") {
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
  updateChariotIdle(dt);
  updateBirdIdle(dt);
  updateFuelCrystals(dt);
  updateCollectables(dt);
  updateVillagers(dt);
  updateEnemies(dt);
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
  } else if (gameState.isInChariot && refs.chariotGroup) {
    refs.playerGroup.position.copy(getChariotDriverPosition());
  } else if (gameState.isOnBird && refs.birdGroup) {
    refs.playerGroup.position.copy(getBirdSeatPosition());
  }
  updateArrows(dt);
  updateThrownSpear(dt);
  updateEffects(dt);
  updateWorldStreaming();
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
    createCharacter();
    createHorse();
    createChariot();
    createBird();
    createFuelCrystals();
    createCollectables();
    createVillagers();
    createEnemies();
    initAmbientMotes();
    initCompass();
    initMinimapBackground();
    setupInputAndCamera();
    setupPhase9UIButtons();
    setupPhase10Menus();
    setupPhase11Settings();
    setupModeOverlaysUI();
    initAccountBar();
    applyGraphicsSettings(gameState.graphicsQuality, true);
    updateWeaponVisualGlow();
    updateWorldStreaming();
    updateSunShadow();
    updateHUD();
    animate();
  } catch (err) {
    window.showGameError(err && err.stack ? err.stack : String(err));
  }
}

init();
