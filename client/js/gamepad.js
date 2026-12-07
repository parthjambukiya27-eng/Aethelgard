// ============================================================================
// CONTROLLER / GAMEPAD API SUPPORT (/client/js/gamepad.js)
// Standard dual-stick movement, camera orbit, combat triggers, menus & rumble.
// ============================================================================
import { CONFIG } from "./config.js";
import { gameState, inputState, camState } from "./state.js";

const hooks = {
  onPrimaryAttack: null,
  onSecondaryAttack: null,
  onThrowSpear: null,
  onJump: null,
  onDodgeRoll: null,
  onMountOrInteract: null,
  onCastSpell: null,
  onCycleWeapon: null,
  onCycleSpell: null,
  onWhistle: null,
  onToggleLockOn: null,
  onTogglePause: null,
  onToggleMinimap: null,
  onToggleJournal: null,
  onCancelUI: null,
  onConfirmUI: null,
  onNavigateUI: null,
  onShowToast: null,
  onPlayClick: null
};

let prevButtons = {};
let prevTriggerRight = false;
let prevTriggerLeft = false;
let navRepeatTimer = 0;

export function registerGamepadHooks(nextHooks) {
  if (!nextHooks) return;
  Object.keys(hooks).forEach(function (k) {
    if (typeof nextHooks[k] === "function") hooks[k] = nextHooks[k];
  });
}

export function applyStickDeadzone(rawVal, deadzone) {
  const dz = typeof deadzone === "number" ? deadzone : 0.16;
  const abs = Math.abs(rawVal || 0);
  if (abs <= dz) return 0;
  const scaled = (abs - dz) / (1 - dz);
  const curved = scaled * scaled * 0.45 + scaled * 0.55;
  return rawVal < 0 ? -Math.min(1, curved) : Math.min(1, curved);
}

function getActiveGamepad() {
  if (typeof navigator === "undefined" || typeof navigator.getGamepads !== "function") return null;
  const pads = navigator.getGamepads();
  if (!pads) return null;
  for (let i = 0; i < pads.length; i++) {
    if (pads[i] && pads[i].connected) return pads[i];
  }
  return null;
}

export function updateGamepadBadge() {
  if (typeof document === "undefined") return;
  const badge = document.getElementById("gamepad-status-badge");
  if (!badge) return;
  badge.classList.toggle("hidden", !inputState.padConnected);
  if (inputState.padConnected) {
    badge.textContent = "Gamepad Active • A:Jump B:Roll X:Use Y:Spell";
  }
}

export function pulseControllerHaptics(durationMs, weakMag, strongMag) {
  if (!inputState.padConnected) return;
  const pad = getActiveGamepad();
  if (!pad || !pad.vibrationActuator || typeof pad.vibrationActuator.playEffect !== "function") return;
  try {
    pad.vibrationActuator.playEffect("dual-rumble", {
      startDelay: 0,
      duration: Math.max(25, Math.min(240, durationMs || 60)),
      weakMagnitude: Math.max(0, Math.min(1, weakMag || 0.3)),
      strongMagnitude: Math.max(0, Math.min(1, strongMag || 0.6))
    });
  } catch (_) {}
}

function clearPadInputs() {
  inputState.padMoveX = 0;
  inputState.padMoveY = 0;
  inputState.padAimBlock = false;
  inputState.padSprint = false;
  inputState.padJumpHold = false;
  inputState.padDescendHold = false;
  prevButtons = {};
  prevTriggerRight = false;
  prevTriggerLeft = false;
}

export function initGamepad() {
  if (typeof window === "undefined") return;
  window.addEventListener("gamepadconnected", function (e) {
    inputState.padConnected = true;
    inputState.padName = (e && e.gamepad && e.gamepad.id) ? e.gamepad.id : "Controller";
    updateGamepadBadge();
    if (hooks.onShowToast) hooks.onShowToast("Controller Connected", 1.8);
  });
  window.addEventListener("gamepaddisconnected", function () {
    const still = getActiveGamepad();
    inputState.padConnected = Boolean(still);
    if (!still) {
      inputState.padName = "";
      clearPadInputs();
    }
    updateGamepadBadge();
  });
  const existing = getActiveGamepad();
  if (existing) {
    inputState.padConnected = true;
    inputState.padName = existing.id || "Controller";
    updateGamepadBadge();
  }
}

function isBtnDown(pad, idx) {
  const b = pad.buttons && pad.buttons[idx];
  return Boolean(b && (b.pressed || b.value > 0.5));
}

function consumeEdge(pad, idx) {
  const down = isBtnDown(pad, idx);
  const was = Boolean(prevButtons[idx]);
  prevButtons[idx] = down;
  return down && !was;
}

function isUiBlockingGameplay() {
  return Boolean(
    gameState.screenMode !== "playing" ||
    gameState.isDead ||
    gameState.cutsceneOpen ||
    gameState.tutorialOpen ||
    gameState.inventoryOpen ||
    gameState.survivalModalOpen ||
    gameState.fastTravelOpen ||
    gameState.settingsOpen ||
    gameState.weaponWheelOpen ||
    gameState.activeDialogueNpc
  );
}

export function pollGamepad(dt) {
  const pad = getActiveGamepad();
  if (!pad) {
    if (inputState.padConnected) {
      inputState.padConnected = false;
      inputState.padName = "";
      clearPadInputs();
      updateGamepadBadge();
    }
    return;
  }

  if (!inputState.padConnected) {
    inputState.padConnected = true;
    inputState.padName = pad.id || "Controller";
    updateGamepadBadge();
  }

  // Left analog stick -> Movement & steering
  const lx = applyStickDeadzone(pad.axes[0] || 0, 0.16);
  const ly = applyStickDeadzone(-(pad.axes[1] || 0), 0.16);
  inputState.padMoveX = lx;
  inputState.padMoveY = ly;

  if (Math.hypot(lx, ly) < 0.14) {
    inputState.padSprint = false;
  }

  // Start button toggles pause anytime during play/pause
  if (consumeEdge(pad, 9) && hooks.onTogglePause) {
    hooks.onTogglePause();
    return;
  }

  // UI / Menu navigation mode
  if (isUiBlockingGameplay()) {
    inputState.padAimBlock = false;
    inputState.padJumpHold = false;
    inputState.padDescendHold = false;

    if (consumeEdge(pad, 0) && hooks.onConfirmUI) hooks.onConfirmUI();
    if (consumeEdge(pad, 1) && hooks.onCancelUI) hooks.onCancelUI();

    navRepeatTimer = Math.max(0, navRepeatTimer - (dt || 0.016));
    const up = consumeEdge(pad, 12) || (ly > 0.65 && navRepeatTimer <= 0);
    const down = consumeEdge(pad, 13) || (ly < -0.65 && navRepeatTimer <= 0);
    if (up && hooks.onNavigateUI) {
      navRepeatTimer = 0.22;
      hooks.onNavigateUI(-1);
    } else if (down && hooks.onNavigateUI) {
      navRepeatTimer = 0.22;
      hooks.onNavigateUI(1);
    }
    // Keep other button states updated cleanly so exiting UI never fires stale edges
    for (let i = 2; i < 16; i++) {
      if (i !== 9 && i !== 12 && i !== 13) prevButtons[i] = isBtnDown(pad, i);
    }
    prevTriggerLeft = Boolean(pad.buttons[6] && pad.buttons[6].value > 0.35);
    prevTriggerRight = Boolean(pad.buttons[7] && pad.buttons[7].value > 0.45);
    return;
  }

  // Right analog stick -> Smooth camera orbit
  const rx = applyStickDeadzone(pad.axes[2] || 0, 0.16);
  const ry = applyStickDeadzone(pad.axes[3] || 0, 0.16);
  if (rx !== 0 || ry !== 0) {
    const sensScale = gameState.isCrystalSight ? 0.45 : (gameState.isAiming ? 0.72 : 1.0);
    const userSens = gameState.settings && typeof gameState.settings.mouseSensitivity === "number"
      ? gameState.settings.mouseSensitivity
      : 1.0;
    const ySign = (gameState.settings && gameState.settings.invertY) ? -1 : 1;
    const stepDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
    camState.manualOrbitTimer = 1.6;
    camState.yaw -= rx * 2.4 * sensScale * userSens * stepDt;
    camState.pitch += ry * ySign * 1.85 * sensScale * userSens * stepDt;
    camState.pitch = Math.max(CONFIG.cameraMinPitch, Math.min(CONFIG.cameraMaxPitch, camState.pitch));
  }

  // LT (6): Shield Block / Over-Shoulder Aim / Spear Throw on release
  const ltDown = Boolean(pad.buttons[6] && (pad.buttons[6].pressed || pad.buttons[6].value > 0.35));
  inputState.padAimBlock = ltDown;
  if (!ltDown && prevTriggerLeft && gameState.weapon === "spear" && gameState.hasSpear && hooks.onThrowSpear) {
    hooks.onThrowSpear();
  }
  prevTriggerLeft = ltDown;

  // RT (7): Heavy / Secondary Attack
  const rtDown = Boolean(pad.buttons[7] && (pad.buttons[7].pressed || pad.buttons[7].value > 0.45));
  if (rtDown && !prevTriggerRight && hooks.onSecondaryAttack) {
    hooks.onSecondaryAttack();
  }
  prevTriggerRight = rtDown;

  // RB (5): Primary Attack
  if (consumeEdge(pad, 5) && hooks.onPrimaryAttack) hooks.onPrimaryAttack(false);

  // A (0): Jump / Bird Ascend
  if (consumeEdge(pad, 0) && hooks.onJump) hooks.onJump();
  inputState.padJumpHold = isBtnDown(pad, 0);

  // B (1): Dodge Roll / Bird Descend
  if (consumeEdge(pad, 1) && hooks.onDodgeRoll) hooks.onDodgeRoll();
  inputState.padDescendHold = isBtnDown(pad, 1);

  // X (2): Talk / Mount / Revive Interact
  if (consumeEdge(pad, 2) && hooks.onMountOrInteract) hooks.onMountOrInteract();

  // Y (3): Cast Selected Spell
  if (consumeEdge(pad, 3) && hooks.onCastSpell) hooks.onCastSpell();

  // LB (4): Cycle Unlocked Weapon
  if (consumeEdge(pad, 4) && hooks.onCycleWeapon) hooks.onCycleWeapon(1);

  // L3 (10): Toggle Sprint while moving
  if (consumeEdge(pad, 10)) {
    inputState.padSprint = !inputState.padSprint;
    if (hooks.onPlayClick) hooks.onPlayClick();
  }

  // R3 (11): Target Lock-On
  if (consumeEdge(pad, 11) && hooks.onToggleLockOn) hooks.onToggleLockOn();

  // Select / View (8): Toggle Minimap World Zoom
  if (consumeEdge(pad, 8) && hooks.onToggleMinimap) hooks.onToggleMinimap();

  // D-Pad Up (12): Crystal Sight (when aiming Bow) or Whistle for Horse
  if (consumeEdge(pad, 12)) {
    if (gameState.weapon === "bow") {
      gameState.crystalToggle = !gameState.crystalToggle;
    } else if (hooks.onWhistle) {
      hooks.onWhistle();
    }
  }

  // D-Pad Down (13): Journal & Upgrades
  if (consumeEdge(pad, 13) && hooks.onToggleJournal) hooks.onToggleJournal();

  // D-Pad Left (14) / Right (15): Cycle Active Spell
  if (consumeEdge(pad, 14) && hooks.onCycleSpell) hooks.onCycleSpell(-1);
  if (consumeEdge(pad, 15) && hooks.onCycleSpell) hooks.onCycleSpell(1);
}
