// ============================================================================
// PROCEDURAL WEB AUDIO SOUND ENGINE (100% CODE-GENERATED SOUNDS)
// ============================================================================
import { gameState } from "./state.js";

export const SoundFX = (function () {
  let ctx = null;
  let noiseBuf = null;

  function ensureCtx() {
    if (!gameState.soundEnabled) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === "suspended") {
      try { ctx.resume(); } catch (_) {}
    }
    if (!noiseBuf && ctx) {
      const len = Math.floor(ctx.sampleRate * 0.5);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    return ctx;
  }

  function playTone(freqStart, freqEnd, dur, type, vol, delay) {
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
    gain.gain.setValueAtTime(Math.max(0.0001, vol || 0.12), t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function playNoise(filterFreq, q, dur, vol, delay) {
    const c = ensureCtx();
    if (!c || !noiseBuf) return;
    const t0 = c.currentTime + (delay || 0);
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const filter = c.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(filterFreq || 900, t0);
    filter.Q.setValueAtTime(q || 1.2, t0);
    const gain = c.createGain();
    gain.gain.setValueAtTime(Math.max(0.0001, vol || 0.14), t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  return {
    unlock: function () { ensureCtx(); },
    uiClick: function () {
      playTone(540, 720, 0.06, "triangle", 0.07);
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
    }
  };
})();
