// ============================================================================
// PROCEDURAL WEB AUDIO SOUND & ADAPTIVE MUSIC ENGINE (100% CODE-GENERATED)
// ============================================================================
import { gameState, refs } from "./state.js";

let _audioCtx = null;
let _noiseBuf = null;

function ensureSharedAudioCtx() {
  if (!gameState.soundEnabled) return null;
  if (!_audioCtx) {
    const AudioCtx = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
    if (!AudioCtx) return null;
    _audioCtx = new AudioCtx();
  }
  if (_audioCtx.state === "suspended") {
    try { _audioCtx.resume(); } catch (_) {}
  }
  if (!_noiseBuf && _audioCtx) {
    const len = Math.floor(_audioCtx.sampleRate * 0.5);
    _noiseBuf = _audioCtx.createBuffer(1, len, _audioCtx.sampleRate);
    const data = _noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }
  return _audioCtx;
}

export const SoundFX = (function () {
  function getSfxVolScale() {
    if (!gameState.soundEnabled) return 0;
    if (gameState.settings && typeof gameState.settings.sfxVolume === "number") {
      return Math.max(0, Math.min(1, gameState.settings.sfxVolume));
    }
    return 1;
  }

  function ensureCtx() {
    return ensureSharedAudioCtx();
  }

  function scheduleToneRaw(freqStart, freqEnd, dur, type, vol, delay) {
    const scale = getSfxVolScale();
    if (scale <= 0.001) return;
    const c = ensureCtx();
    if (!c) return;
    const t0 = c.currentTime + (delay || 0);
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freqStart, t0);
    if (freqEnd && freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
    }
    gain.gain.setValueAtTime(Math.max(0.0001, (vol || 0.12) * scale), t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function playTone(freqStart, freqEnd, dur, type, vol, delay, noEcho) {
    const baseVol = vol || 0.12;
    const baseDelay = delay || 0;
    scheduleToneRaw(freqStart, freqEnd, dur, type, baseVol, baseDelay);
    if (gameState.inDungeon && !noEcho && baseVol >= 0.035 && dur <= 0.55) {
      scheduleToneRaw(freqStart, freqEnd, dur * 0.9, type, baseVol * 0.28, baseDelay + 0.16);
      scheduleToneRaw(freqStart, freqEnd, dur * 0.8, type, baseVol * 0.12, baseDelay + 0.34);
    }
  }

  function scheduleNoiseRaw(filterFreq, q, dur, vol, delay) {
    const scale = getSfxVolScale();
    if (scale <= 0.001) return;
    const c = ensureCtx();
    if (!c || !_noiseBuf) return;
    const t0 = c.currentTime + (delay || 0);
    const src = c.createBufferSource();
    src.buffer = _noiseBuf;
    const filter = c.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(filterFreq || 900, t0);
    filter.Q.setValueAtTime(q || 1.2, t0);
    const gain = c.createGain();
    gain.gain.setValueAtTime(Math.max(0.0001, (vol || 0.14) * scale), t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  function playNoise(filterFreq, q, dur, vol, delay, noEcho) {
    const baseVol = vol || 0.14;
    const baseDelay = delay || 0;
    const baseFreq = filterFreq || 900;
    scheduleNoiseRaw(baseFreq, q, dur, baseVol, baseDelay);
    if (gameState.inDungeon && !noEcho && baseVol >= 0.05 && dur <= 0.45) {
      scheduleNoiseRaw(Math.max(180, baseFreq * 0.72), (q || 1.2) * 1.15, dur * 0.9, baseVol * 0.24, baseDelay + 0.16);
    }
  }

  return {
    unlock: function () { ensureCtx(); },
    uiClick: function () {
      playTone(540, 720, 0.06, "triangle", 0.07, 0, true);
    },
    swing: function (isHeavy) {
      playNoise(isHeavy ? 420 : 880, 1.0, isHeavy ? 0.24 : 0.14, isHeavy ? 0.18 : 0.12);
      playTone(isHeavy ? 180 : 260, 90, isHeavy ? 0.2 : 0.12, "triangle", 0.06);
    },
    axeSwing: function (isSunder) {
      playNoise(isSunder ? 320 : 540, 0.85, isSunder ? 0.30 : 0.19, isSunder ? 0.22 : 0.15);
      playTone(isSunder ? 145 : 205, 62, isSunder ? 0.26 : 0.16, "sawtooth", 0.09);
    },
    hammerSwing: function (isSlam) {
      playNoise(isSlam ? 240 : 380, 0.7, isSlam ? 0.32 : 0.22, isSlam ? 0.2 : 0.14);
      playTone(isSlam ? 115 : 155, 48, isSlam ? 0.28 : 0.18, "triangle", 0.1);
    },
    hammerSlam: function () {
      playTone(88, 28, 0.42, "sawtooth", 0.24);
      playNoise(220, 0.6, 0.35, 0.24);
      playTone(135, 55, 0.24, "triangle", 0.12, 0.04);
    },
    bowShot: function () {
      playTone(340, 140, 0.12, "triangle", 0.12);
      playNoise(1800, 1.5, 0.1, 0.09);
    },
    spearThrow: function () {
      playNoise(720, 1.4, 0.22, 0.16);
      playTone(280, 110, 0.18, "sine", 0.08);
    },
    hit: function (isHeavy, isHeadshot) {
      playTone(isHeavy ? 115 : 155, 45, isHeavy ? 0.2 : 0.12, "sawtooth", isHeavy ? 0.18 : 0.13);
      playNoise(isHeadshot ? 2100 : 1100, 1.1, 0.12, 0.14);
      if (isHeadshot) {
        playTone(980, 1420, 0.18, "sine", 0.14, 0.02);
      }
    },
    block: function () {
      playTone(520, 410, 0.16, "square", 0.09);
      playTone(890, 680, 0.22, "triangle", 0.11);
    },
    hurt: function () {
      playTone(135, 55, 0.22, "sawtooth", 0.16);
      playNoise(460, 0.9, 0.14, 0.12);
    },
    jump: function (isBird) {
      if (isBird) {
        playNoise(340, 0.8, 0.22, 0.14);
        playTone(150, 230, 0.18, "sine", 0.07);
      } else {
        playTone(190, 320, 0.12, "sine", 0.07);
      }
    },
    pickup: function (isCrystal) {
      if (isCrystal) {
        playTone(660, 880, 0.14, "sine", 0.1, 0);
        playTone(990, 1320, 0.18, "sine", 0.09, 0.06);
      } else {
        playTone(523, 659, 0.12, "triangle", 0.09, 0);
        playTone(659, 784, 0.16, "triangle", 0.09, 0.06);
      }
    },
    questComplete: function () {
      playTone(523.25, 523.25, 0.18, "triangle", 0.11, 0);
      playTone(659.25, 659.25, 0.18, "triangle", 0.11, 0.1);
      playTone(783.99, 783.99, 0.22, "triangle", 0.12, 0.2);
      playTone(1046.5, 1046.5, 0.35, "sine", 0.12, 0.3);
    },
    bossSlam: function () {
      playTone(95, 32, 0.45, "sawtooth", 0.22);
      playNoise(280, 0.8, 0.38, 0.2);
    },
    spellFireball: function () {
      playNoise(680, 0.9, 0.28, 0.16);
      playTone(210, 420, 0.22, "sawtooth", 0.09);
    },
    spellFireballImpact: function () {
      playTone(130, 38, 0.36, "sawtooth", 0.2);
      playNoise(360, 0.7, 0.34, 0.22);
    },
    spellFreeze: function () {
      playNoise(2400, 2.2, 0.32, 0.14);
      playTone(880, 1320, 0.25, "sine", 0.11);
      playTone(1180, 740, 0.28, "triangle", 0.08, 0.05);
    },
    spellLightning: function () {
      playNoise(2600, 0.6, 0.26, 0.24);
      playTone(920, 95, 0.24, "sawtooth", 0.16);
      playNoise(420, 0.8, 0.38, 0.18, 0.06);
    },
    spellHeal: function () {
      playTone(523.25, 659.25, 0.22, "sine", 0.11, 0);
      playTone(659.25, 783.99, 0.24, "sine", 0.11, 0.08);
      playTone(783.99, 1046.5, 0.32, "triangle", 0.1, 0.16);
    },
    spellShield: function () {
      playTone(340, 510, 0.28, "triangle", 0.12);
      playTone(680, 860, 0.26, "sine", 0.09, 0.04);
    },
    spellShieldBlock: function () {
      playTone(760, 1140, 0.18, "sine", 0.12);
      playTone(540, 420, 0.16, "triangle", 0.08);
    },
    spellDash: function () {
      playNoise(1500, 1.3, 0.22, 0.18);
      playTone(320, 720, 0.18, "sine", 0.09);
    },
    spellFail: function () {
      playTone(210, 145, 0.12, "triangle", 0.08);
    },
    victory: function () {
      playTone(392, 392, 0.2, "triangle", 0.12, 0);
      playTone(523.25, 523.25, 0.2, "triangle", 0.12, 0.14);
      playTone(659.25, 659.25, 0.24, "triangle", 0.13, 0.28);
      playTone(783.99, 783.99, 0.55, "sine", 0.15, 0.44);
    },
    caveDrip: function () {
      const baseF = 860 + Math.random() * 680;
      playTone(baseF, baseF * 1.48, 0.075, "sine", 0.065, 0, true);
      playNoise(2200, 2.8, 0.032, 0.022, 0, true);
      playTone(baseF * 1.04, baseF * 1.5, 0.065, "sine", 0.030, 0.13, true);
      playTone(baseF * 1.06, baseF * 1.52, 0.055, "sine", 0.015, 0.27, true);
      playTone(baseF * 1.08, baseF * 1.52, 0.050, "sine", 0.007, 0.44, true);
    },
    caveWind: function () {
      const windFreq = 220 + Math.random() * 140;
      playNoise(windFreq, 2.4, 1.15, 0.048, 0, true);
      playNoise(windFreq * 0.78, 2.8, 0.95, 0.024, 0.28, true);
    }
  };
})();

const MUSIC_THEMES = {
  menu: {
    bpm: 70,
    filterHz: 1050,
    drumLevel: 0,
    wave: "triangle",
    scaleHz: [146.83, 196.0, 220.0, 261.63, 293.66, 329.63, 392.0],
    bassHz: [73.42, 65.41, 82.41, 73.42],
    pattern: [0, -1, 2, -1, 4, -1, 3, 2, 1, -1, 3, -1, 5, -1, 4, -1]
  },
  explore: {
    bpm: 82,
    filterHz: 1300,
    drumLevel: 0,
    wave: "triangle",
    scaleHz: [146.83, 174.61, 196.0, 220.0, 261.63, 293.66, 349.23, 392.0],
    bassHz: [73.42, 87.31, 98.0, 73.42],
    pattern: [0, 3, 5, -1, 4, 3, 2, -1, 1, 3, 6, -1, 5, 4, 3, -1]
  },
  desert: {
    bpm: 88,
    filterHz: 1500,
    drumLevel: 0.16,
    wave: "triangle",
    scaleHz: [146.83, 155.56, 185.0, 196.0, 220.0, 233.08, 261.63, 293.66],
    bassHz: [73.42, 73.42, 77.78, 73.42],
    pattern: [0, 1, 2, 4, 5, 4, 2, -1, 0, 2, 4, 7, 5, 4, 1, -1]
  },
  snow: {
    bpm: 72,
    filterHz: 1850,
    drumLevel: 0,
    wave: "sine",
    scaleHz: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
    bassHz: [110.0, 98.0, 87.31, 98.0],
    pattern: [0, -1, 3, 5, -1, 4, 2, -1, 1, -1, 4, 6, -1, 5, 3, -1]
  },
  night: {
    bpm: 68,
    filterHz: 920,
    drumLevel: 0,
    wave: "sine",
    scaleHz: [164.81, 196.0, 220.0, 246.94, 293.66, 329.63],
    bassHz: [82.41, 73.42, 65.41, 82.41],
    pattern: [0, -1, -1, 3, -1, 2, -1, 4, 1, -1, -1, 5, -1, 3, 2, -1]
  },
  dungeon: {
    bpm: 64,
    filterHz: 780,
    drumLevel: 0.12,
    wave: "sine",
    scaleHz: [130.81, 146.83, 155.56, 196.0, 220.0, 261.63],
    bassHz: [65.41, 58.27, 61.74, 55.0],
    pattern: [0, -1, 2, -1, -1, 3, 1, -1, 0, -1, 4, -1, 2, 1, -1, -1]
  },
  combat: {
    bpm: 116,
    filterHz: 1950,
    drumLevel: 0.42,
    wave: "sawtooth",
    scaleHz: [146.83, 174.61, 196.0, 220.0, 261.63, 293.66, 349.23],
    bassHz: [73.42, 73.42, 65.41, 87.31],
    pattern: [0, 3, 5, 3, 0, 4, 3, 2, 1, 3, 6, 4, 2, 5, 3, 1]
  },
  boss: {
    bpm: 132,
    filterHz: 2300,
    drumLevel: 0.72,
    wave: "sawtooth",
    scaleHz: [146.83, 155.56, 174.61, 196.0, 220.0, 233.08, 293.66],
    bassHz: [73.42, 77.78, 65.41, 58.27],
    pattern: [0, 0, 4, 5, 1, 4, 6, 4, 0, 2, 5, 6, 4, 3, 1, 2]
  },
  victory: {
    bpm: 92,
    filterHz: 1700,
    drumLevel: 0,
    wave: "triangle",
    scaleHz: [174.61, 196.0, 220.0, 261.63, 293.66, 329.63, 349.23, 440.0],
    bassHz: [87.31, 98.0, 110.0, 87.31],
    pattern: [0, 2, 4, 6, 7, -1, 5, 4, 2, 3, 5, 7, 6, -1, 4, -1]
  }
};

export function resolveMusicTheme(info) {
  if (gameState.screenMode === "ending") return "victory";
  if (gameState.screenMode !== "playing") return "menu";

  const enemies = refs.enemies || [];
  const pPos = refs.playerGroup ? refs.playerGroup.position : null;
  let inCombat = false;
  if (pPos && !gameState.isDead) {
    for (let i = 0; i < enemies.length; i++) {
      const en = enemies[i];
      if (!en || en.state === "DEAD" || !en.group) continue;
      const dx = en.group.position.x - pPos.x;
      const dz = en.group.position.z - pPos.z;
      const dist = Math.hypot(dx, dz);
      if ((en.isBoss || en.isDungeonBoss) && dist <= 58) return "boss";
      if (dist <= 32 && (en.state === "CHASE" || en.state === "ATTACK_WINDUP" || en.state === "ATTACK_STRIKE" || en.state === "ATTACK_RECOVER")) {
        inCombat = true;
      }
    }
  }
  if (inCombat) return "combat";
  if (gameState.inDungeon) return "dungeon";

  if (info && info.isNight) return "night";
  const regId = info && info.regionId ? info.regionId : "";
  if (regId === "desert" || regId === "suntemple") return "desert";
  if (regId === "mountains" || regId === "snowmountains") return "snow";
  return "explore";
}

export const MusicEngine = (function () {
  let musicBus = null;
  let musicFilter = null;
  let stepIndex = 0;
  let stepAccum = 0;
  let currentThemeName = "menu";

  function getTargetMusicGain() {
    if (!gameState.soundEnabled) return 0;
    const vol = gameState.settings && typeof gameState.settings.musicVolume === "number"
      ? Math.max(0, Math.min(1, gameState.settings.musicVolume))
      : 0.7;
    if (vol <= 0.001) return 0;
    const duck = gameState.screenMode === "playing" ? 1.0 : 0.45;
    return vol * 0.22 * duck;
  }

  function ensureMusicNodes() {
    if (!_audioCtx) return null;
    if (!musicBus || !musicFilter) {
      musicFilter = _audioCtx.createBiquadFilter();
      musicFilter.type = "lowpass";
      musicFilter.frequency.value = 1250;
      musicBus = _audioCtx.createGain();
      musicBus.gain.value = 0;
      musicFilter.connect(musicBus);
      musicBus.connect(_audioCtx.destination);
    }
    return { ctx: _audioCtx, bus: musicBus, filter: musicFilter };
  }

  function scheduleStepNote(nodes, theme, idx) {
    const c = nodes.ctx;
    const now = c.currentTime;
    const stepDur = 60 / theme.bpm / 2;

    // Warm root pad / bass pulse every 4 steps (half bar)
    if (idx % 4 === 0) {
      const barIdx = Math.floor(idx / 4) % theme.bassHz.length;
      const bassOsc = c.createOscillator();
      const bassGain = c.createGain();
      bassOsc.type = theme.drumLevel > 0.3 ? "triangle" : "sine";
      bassOsc.frequency.setValueAtTime(theme.bassHz[barIdx], now);
      const padVol = theme.drumLevel > 0.3 ? 0.28 : 0.22;
      bassGain.gain.setValueAtTime(0.0001, now);
      bassGain.gain.linearRampToValueAtTime(padVol, now + 0.05);
      bassGain.gain.exponentialRampToValueAtTime(0.0001, now + stepDur * 3.8);
      bassOsc.connect(bassGain);
      bassGain.connect(nodes.filter);
      bassOsc.start(now);
      bassOsc.stop(now + stepDur * 4.0);
    }

    // Melody / motif pluck
    const noteIdx = theme.pattern[idx % theme.pattern.length];
    if (noteIdx >= 0 && theme.scaleHz[noteIdx]) {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = theme.wave;
      osc.frequency.setValueAtTime(theme.scaleHz[noteIdx], now);
      const noteLen = Math.min(0.65, stepDur * (theme.drumLevel > 0.3 ? 1.1 : 1.75));
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(theme.wave === "sawtooth" ? 0.14 : 0.2, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + noteLen);
      osc.connect(g);
      g.connect(nodes.filter);
      osc.start(now);
      osc.stop(now + noteLen + 0.02);
    }

    // Ancient percussion thud & frame-drum tick in combat/boss/desert
    if (theme.drumLevel > 0 && (idx % 4 === 0 || (theme.drumLevel > 0.5 && idx % 2 === 0))) {
      const dOsc = c.createOscillator();
      const dGain = c.createGain();
      dOsc.type = "sine";
      dOsc.frequency.setValueAtTime(idx % 4 === 0 ? 115 : 85, now);
      dOsc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
      dGain.gain.setValueAtTime(0.28 * theme.drumLevel, now);
      dGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      dOsc.connect(dGain);
      dGain.connect(nodes.filter);
      dOsc.start(now);
      dOsc.stop(now + 0.18);
    }
  }

  return {
    getCurrentTheme: function () { return currentThemeName; },
    syncVolume: function () {
      const nodes = ensureMusicNodes();
      if (!nodes) return;
      const g = getTargetMusicGain();
      nodes.bus.gain.setTargetAtTime(g, nodes.ctx.currentTime, 0.2);
    },
    update: function (dt, info) {
      const nextTheme = resolveMusicTheme(info);
      let forceDownbeat = false;
      if (nextTheme !== currentThemeName) {
        currentThemeName = nextTheme;
        stepIndex = 0;
        stepAccum = 0;
        forceDownbeat = true;
      }

      const targetGain = getTargetMusicGain();
      const nodes = ensureMusicNodes();
      if (!nodes) return;

      nodes.bus.gain.setTargetAtTime(targetGain, nodes.ctx.currentTime, 0.28);
      if (targetGain <= 0.001) return;

      const theme = MUSIC_THEMES[currentThemeName] || MUSIC_THEMES.explore;
      nodes.filter.frequency.setTargetAtTime(theme.filterHz, nodes.ctx.currentTime, 0.35);

      const clampedDt = Math.min(0.1, Math.max(0, dt || 0));
      const stepDur = 60 / theme.bpm / 2;
      stepAccum += clampedDt;
      if (forceDownbeat || stepAccum >= stepDur) {
        stepAccum = forceDownbeat ? 0 : (stepAccum % stepDur);
        scheduleStepNote(nodes, theme, stepIndex);
        stepIndex = (stepIndex + 1) % theme.pattern.length;
      }
    }
  };
})();

let _caveDripTimer = 1.6;
let _caveWindTimer = 5.0;
export function updateCaveAmbience(dt) {
  if (!gameState.inDungeon || gameState.screenMode !== "playing" || gameState.isDead || !gameState.soundEnabled) return;
  _caveDripTimer -= dt;
  if (_caveDripTimer <= 0) {
    SoundFX.caveDrip();
    // Occasional rapid second droplet drip from stalactites
    _caveDripTimer = Math.random() < 0.24 ? (0.45 + Math.random() * 0.55) : (2.1 + Math.random() * 3.0);
  }
  _caveWindTimer -= dt;
  if (_caveWindTimer <= 0) {
    _caveWindTimer = 6.8 + Math.random() * 5.8;
    SoundFX.caveWind();
  }
}
