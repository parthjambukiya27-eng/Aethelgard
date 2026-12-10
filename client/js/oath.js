// ============================================================================
// OATH RANK, SPIRIT BINDING & COMMANDABLE SPIRIT ALLIES (/client/js/oath.js)
// Original Aethelgard spirit companions across Story, Survival & Multiplayer:
//   - Defeating Dungeon & World Bosses gives a probabilistic chance to bind
//     their unique original spirit (with pity bonus & Ember shards on resist).
//   - Active Ally limit scales cleanly with Player Level (1..5; 1 in MP).
//   - Allies follow, fight, earn XP & level up individually (Lv.1..10), and
//     respond to simple command keys: [Y] Summon/Recall, [[] Follow, []] Attack, [\] Guard.
// ============================================================================
import { CONFIG } from "./config.js";
import { computeSurvivalLevel } from "./catalog.js";
import { gameState, camState, refs } from "./state.js";
import { SoundFX } from "./audio.js";
import { resolveEntityCollisions } from "./world.js";
import { spawnImpactSparks, showCombatToast } from "./effects.js";

export const MAX_ALLY_LEVEL = 10;

export const ECHO_CATALOG = {
  sentinel: {
    id: "sentinel",
    name: "Oath Sentinel Spirit",
    role: "Vanguard",
    shape: "humanoid",
    colorHex: 0x3ef2cf,
    trimHex: 0xc99c42,
    damage: 18,
    maxHp: 140,
    speed: 6.4,
    cooldown: 0.92,
    reach: 2.6,
    desc: "Bound temple vanguard spirit forged from courtyard vows."
  },
  skeleton: {
    id: "skeleton",
    name: "Crypt Bone-Spirit",
    role: "Skirmisher",
    shape: "skeleton",
    colorHex: 0x62f7c8,
    trimHex: 0xd8d0bc,
    damage: 21,
    maxHp: 130,
    speed: 6.9,
    cooldown: 0.8,
    reach: 2.5,
    desc: "Nimble ossuary blade-spirit bound in the Ashen Stone Crypt."
  },
  archer: {
    id: "archer",
    name: "Rift Marksman Spirit",
    role: "Ranger",
    shape: "humanoid",
    ranged: true,
    colorHex: 0x70d6ff,
    trimHex: 0xb884ff,
    damage: 20,
    maxHp: 120,
    speed: 6.6,
    cooldown: 0.88,
    reach: 9.5,
    desc: "Swift long-reach marksman spirit unbound from fallen sharpshooters."
  },
  silt_crawler: {
    id: "silt_crawler",
    name: "Silt-Crawler Spirit",
    role: "Ambush Striker",
    shape: "arachnid",
    colorHex: 0x52f2a8,
    trimHex: 0xffc857,
    damage: 24,
    maxHp: 165,
    speed: 7.4,
    cooldown: 0.78,
    reach: 2.6,
    desc: "Six-legged cavern construct spirit bound inside Silk-Web Hollow."
  },
  guardian: {
    id: "guardian",
    name: "Ruins Construct Spirit",
    role: "Bruiser",
    shape: "humanoid",
    colorHex: 0x52e69c,
    trimHex: 0xd4a448,
    damage: 23,
    maxHp: 175,
    speed: 6.2,
    cooldown: 0.96,
    reach: 2.7,
    desc: "Stalwart bronze protector echoing ancient ruin garrisons."
  },
  stalker: {
    id: "stalker",
    name: "Duskblade Spirit",
    role: "Flanker",
    shape: "humanoid",
    colorHex: 0x9b7cff,
    trimHex: 0x5ef7ea,
    damage: 27,
    maxHp: 155,
    speed: 7.8,
    cooldown: 0.72,
    reach: 2.55,
    desc: "Twin-blade skirmisher spirit that darts rapidly between threats."
  },
  brute: {
    id: "brute",
    name: "Obsidian Vanguard Spirit",
    role: "Breaker",
    shape: "brute",
    colorHex: 0xff9a44,
    trimHex: 0x5ef7ea,
    damage: 34,
    maxHp: 235,
    speed: 5.8,
    cooldown: 1.15,
    reach: 3.0,
    desc: "Heavy war-maul titan spirit echoing fortress ramparts."
  },
  silt_eelkin: {
    id: "silt_eelkin",
    name: "Eelkin Wave-Spirit",
    role: "Skirmisher",
    shape: "humanoid",
    colorHex: 0x45e3d8,
    trimHex: 0x3b8f7e,
    damage: 25,
    maxHp: 170,
    speed: 7.1,
    cooldown: 0.82,
    reach: 2.9,
    desc: "Trident-wielding temple swimmer bound in Sunken Flooded Temple."
  },
  mire_toadkin: {
    id: "mire_toadkin",
    name: "Mire-Bell Spirit",
    role: "Bruiser",
    shape: "brute",
    colorHex: 0x8ad96b,
    trimHex: 0xd4a448,
    damage: 29,
    maxHp: 210,
    speed: 5.9,
    cooldown: 1.0,
    reach: 2.9,
    desc: "Resonant temple-bell defender claimed from sunken shrines."
  },
  cinder_automaton: {
    id: "cinder_automaton",
    name: "Cinder-Kettle Spirit",
    role: "Breaker",
    shape: "brute",
    colorHex: 0xff8c38,
    trimHex: 0x8f4e28,
    damage: 33,
    maxHp: 230,
    speed: 5.7,
    cooldown: 1.02,
    reach: 3.0,
    desc: "Riveted furnace spirit forged in Caldera Fire Forge."
  },
  rime_stalker: {
    id: "rime_stalker",
    name: "Rime-Horn Spirit",
    role: "Flanker",
    shape: "humanoid",
    colorHex: 0x7ce8ff,
    trimHex: 0xd4f6ff,
    damage: 30,
    maxHp: 185,
    speed: 7.7,
    cooldown: 0.78,
    reach: 2.7,
    desc: "Antlered glacier hunter bound inside Frostveil Ice Fortress."
  },
  aether_seraphon: {
    id: "aether_seraphon",
    name: "Seraphon Wing-Spirit",
    role: "Sky Striker",
    shape: "humanoid",
    ranged: true,
    colorHex: 0xffe066,
    trimHex: 0x62e6ff,
    damage: 32,
    maxHp: 195,
    speed: 7.8,
    cooldown: 0.8,
    reach: 9.0,
    desc: "Sun-bird guardian spirit soaring from Sunspire Sky Ruins."
  },
  prism_harrier: {
    id: "prism_harrier",
    name: "Prism-Mirage Spirit",
    role: "Duelist",
    shape: "humanoid",
    colorHex: 0xd8f0ff,
    trimHex: 0x9b7cff,
    damage: 34,
    maxHp: 180,
    speed: 8.1,
    cooldown: 0.7,
    reach: 2.7,
    desc: "Mirror-shard blade spirit reclaimed from Refracted Mirror Maze."
  },
  umbral_husk: {
    id: "umbral_husk",
    name: "Umbral Husk Spirit",
    role: "Mimic",
    shape: "humanoid",
    colorHex: 0xaa70ff,
    trimHex: 0x5ef7ea,
    damage: 36,
    maxHp: 215,
    speed: 7.4,
    cooldown: 0.8,
    reach: 2.8,
    desc: "Adaptive armor spirit salvaged from Umbral Shadow Realm."
  },
  pillar_herald: {
    id: "pillar_herald",
    name: "Pillar-Bound Spirit",
    role: "Invoker",
    shape: "humanoid",
    ranged: true,
    colorHex: 0xffd56b,
    trimHex: 0x6ef7c8,
    damage: 31,
    maxHp: 185,
    speed: 6.5,
    cooldown: 0.9,
    reach: 10.0,
    desc: "Astrolabe caster spirit freed from the Sovereign Boss Tower."
  },
  rift_legionnaire: {
    id: "rift_legionnaire",
    name: "Legionnaire Spirit",
    role: "Phalanx",
    shape: "humanoid",
    colorHex: 0xff9248,
    trimHex: 0xd9a438,
    damage: 37,
    maxHp: 250,
    speed: 6.6,
    cooldown: 0.88,
    reach: 3.2,
    desc: "Shielded hoplon spearman spirit of the highest Rift ranks."
  },
  // ---- ORIGINAL DUNGEON BOSS & SOVEREIGN SPIRITS ----
  crypt_boss: {
    id: "crypt_boss",
    name: "Spirit of Warden Vaelkar",
    role: "Boss Spirit",
    isBossSpirit: true,
    bossRank: "D",
    shape: "boss_warden",
    colorHex: 0x5ef7b4,
    trimHex: 0xffd54f,
    damage: 42,
    maxHp: 300,
    speed: 6.5,
    cooldown: 0.9,
    reach: 3.4,
    desc: "Horned ossuary sentinel carrying a luminous soul-lantern & halberd."
  },
  spider_boss: {
    id: "spider_boss",
    name: "Spirit of Khareth",
    role: "Boss Spirit",
    isBossSpirit: true,
    bossRank: "C",
    shape: "boss_arachnid",
    colorHex: 0xffb84d,
    trimHex: 0x5ef7ea,
    damage: 46,
    maxHp: 320,
    speed: 7.0,
    cooldown: 0.84,
    reach: 3.4,
    desc: "Veiled ember-silk weaver spirit with prism carapace and 6 bronze limbs."
  },
  flood_boss: {
    id: "flood_boss",
    name: "Spirit of Thalassor",
    role: "Boss Spirit",
    isBossSpirit: true,
    bossRank: "C",
    shape: "boss_tide",
    colorHex: 0x45f5e6,
    trimHex: 0xc99c42,
    damage: 50,
    maxHp: 350,
    speed: 6.4,
    cooldown: 0.9,
    reach: 3.5,
    desc: "Tide-Crown automaton spirit hovering above a swirling azure eddy."
  },
  forge_boss: {
    id: "forge_boss",
    name: "Spirit of Ignis-Vael",
    role: "Boss Spirit",
    isBossSpirit: true,
    bossRank: "B",
    shape: "boss_kiln",
    colorHex: 0xff6b28,
    trimHex: 0xffd54f,
    damage: 52,
    maxHp: 365,
    speed: 6.2,
    cooldown: 0.94,
    reach: 3.5,
    desc: "Furnace-hearted brass warden vented with molten starlight flames."
  },
  ice_boss: {
    id: "ice_boss",
    name: "Spirit of Skarveth",
    role: "Boss Spirit",
    isBossSpirit: true,
    bossRank: "B",
    shape: "boss_glacier",
    colorHex: 0x70ecff,
    trimHex: 0xffffff,
    damage: 50,
    maxHp: 355,
    speed: 6.8,
    cooldown: 0.88,
    reach: 3.4,
    desc: "Frost-antlered glacier guardian crowned in shimmering permafrost."
  },
  sky_boss: {
    id: "sky_boss",
    name: "Spirit of Solarius",
    role: "Boss Spirit",
    isBossSpirit: true,
    bossRank: "A",
    ranged: true,
    shape: "boss_seraph",
    colorHex: 0xffe46b,
    trimHex: 0x62e6ff,
    damage: 54,
    maxHp: 345,
    speed: 7.4,
    cooldown: 0.84,
    reach: 11.0,
    desc: "Four-winged solar archon spirit bearing a spinning astrolabe ring."
  },
  mirror_boss: {
    id: "mirror_boss",
    name: "Spirit of Nyxar",
    role: "Boss Spirit",
    isBossSpirit: true,
    bossRank: "A",
    ranged: true,
    shape: "boss_mirror",
    colorHex: 0xd0e8ff,
    trimHex: 0xb884ff,
    damage: 54,
    maxHp: 345,
    speed: 7.6,
    cooldown: 0.82,
    reach: 10.0,
    desc: "Geometric silver-prism arbiter ringed by 4 orbiting diamond shards."
  },
  shadow_boss: {
    id: "shadow_boss",
    name: "Spirit of Vesper",
    role: "Boss Spirit",
    isBossSpirit: true,
    bossRank: "A",
    shape: "boss_mask",
    colorHex: 0xb47aff,
    trimHex: 0x5ef7ea,
    damage: 56,
    maxHp: 365,
    speed: 7.4,
    cooldown: 0.82,
    reach: 3.5,
    desc: "Masked eclipse duel-spirit wreathed in translucent twilight mist."
  },
  astral_boss: {
    id: "astral_boss",
    name: "Spirit of Voryn",
    role: "Pinnacle Spirit",
    isBossSpirit: true,
    bossRank: "S",
    ranged: true,
    shape: "boss_bell",
    colorHex: 0xffe066,
    trimHex: 0xffffff,
    damage: 62,
    maxHp: 420,
    speed: 7.4,
    cooldown: 0.78,
    reach: 12.0,
    desc: "Celestial sanctuary bell-spirit suspended inside dual starlight rings."
  },
  boss: {
    id: "boss",
    name: "Spirit of Iron Sovereign",
    role: "Citadel Spirit",
    isBossSpirit: true,
    bossRank: "S",
    shape: "boss_sovereign",
    colorHex: 0xff5a3c,
    trimHex: 0xffd54f,
    damage: 64,
    maxHp: 440,
    speed: 7.1,
    cooldown: 0.8,
    reach: 3.8,
    desc: "Gilded iron remnant spirit bound from Malakor atop the Fortified City."
  }
};

export const VALID_ECHO_IDS = Object.keys(ECHO_CATALOG);

export const ALLY_COMMANDS = {
  follow: { id: "follow", key: "[", label: "Follow", desc: "Escort hero closely; intercept attackers within 14m." },
  attack: { id: "attack", key: "]", label: "Attack", desc: "Seek enemies aggressively within 32m (favors locked target)." },
  guard: { id: "guard", key: "\\", label: "Guard", desc: "Hold anchored ground & defend within 16m radius." }
};

const COMMAND_ORDER = ["follow", "attack", "guard"];

const oathHooks = {
  onDamageEnemy: null
};

export function registerOathHooks(next) {
  if (!next) return;
  if (typeof next.onDamageEnemy === "function") oathHooks.onDamageEnemy = next.onDamageEnemy;
}

export function getOathMaxRank() {
  return 20;
}

export function getOathXpForNextRank(rank) {
  const r = Math.max(1, Math.floor(Number(rank) || 1));
  return 100 + (r - 1) * 75;
}

export function getPlayerLevel() {
  const oathRank = (gameState.oath && Number(gameState.oath.rank)) || 1;
  if (gameState.gameMode === "survival") {
    const s = gameState.survival || {};
    const survLv = computeSurvivalLevel({
      daysSurvived: s.daysSurvived || 0,
      nightKills: s.nightKills || 0,
      enemiesDefeated: gameState.enemiesDefeated || 0,
      savedLevel: s.level || 1
    });
    return Math.max(1, Math.min(20, Math.max(survLv, oathRank)));
  }
  const ch = (gameState.storyProgress && Number(gameState.storyProgress.chapter)) || Number(gameState.storyPart) || 1;
  return Math.max(1, Math.min(20, Math.max(ch, oathRank)));
}

export function getMaxActiveAllies(playerLevel) {
  if (refs.mp && refs.mp.isActive()) return 1;
  const lv = Math.max(1, Math.floor(Number(playerLevel !== undefined ? playerLevel : getPlayerLevel()) || 1));
  if (lv >= 15) return 5;
  if (lv >= 10) return 4;
  if (lv >= 6) return 3;
  if (lv >= 3) return 2;
  return 1;
}

export function getOathCommandCap(rank) {
  return getMaxActiveAllies(rank !== undefined ? rank : getPlayerLevel());
}

export function getOathDamageMult() {
  const r = (gameState.oath && gameState.oath.rank) || 1;
  return 1 + Math.max(0, r - 1) * 0.06;
}

export function getOathRegenMult() {
  const r = (gameState.oath && gameState.oath.rank) || 1;
  return 1 + Math.max(0, r - 1) * 0.08;
}

export function getAllyXpForNextLevel(level) {
  const lv = Math.max(1, Math.floor(Number(level) || 1));
  return 55 + (lv - 1) * 45;
}

export function getAllyLevelStats(echoKind) {
  const o = ensureOathState();
  const raw = o.allyStats && o.allyStats[echoKind];
  if (!raw || typeof raw !== "object") {
    return { level: 1, xp: 0, kills: 0 };
  }
  const level = Math.max(1, Math.min(MAX_ALLY_LEVEL, Math.floor(Number(raw.level) || 1)));
  const xp = Math.max(0, Math.floor(Number(raw.xp) || 0));
  const kills = Math.max(0, Math.floor(Number(raw.kills) || 0));
  return { level: level, xp: xp, kills: kills };
}

export function calculateBossSpiritBindChance(playerLevel, bossRank, pityBonus) {
  const lv = Math.max(1, Math.floor(Number(playerLevel) || 1));
  const rankBase = { E: 0.78, D: 0.74, C: 0.68, B: 0.62, A: 0.56, S: 0.50 };
  const base = rankBase[String(bossRank || "C").toUpperCase()] || 0.65;
  const lvBonus = Math.min(0.24, (lv - 1) * 0.015);
  const pity = Math.max(0, Number(pityBonus) || 0);
  return Math.max(0.50, Math.min(0.96, base + lvBonus + pity));
}

export function getBossSpiritBindAttemptMeta(echoKind) {
  const o = ensureOathState();
  const spec = ECHO_CATALOG[echoKind] || ECHO_CATALOG.crypt_boss;
  const pity = Math.max(0, Math.min(0.35, Number((o.bindPity && o.bindPity[echoKind]) || 0)));
  const rank = spec.bossRank || (refs.activeDungeon && refs.activeDungeon.def && refs.activeDungeon.def.rank) || "C";
  return {
    chance: calculateBossSpiritBindChance(getPlayerLevel(), rank, pity),
    pity: pity,
    rank: rank
  };
}

export function ensureOathState() {
  if (!gameState.oath || typeof gameState.oath !== "object") {
    gameState.oath = {
      rank: 1,
      xp: 0,
      embers: 1,
      unlockedEchoKinds: ["sentinel"],
      activeEchoLoadout: ["sentinel"],
      allyStats: { sentinel: { level: 1, xp: 0, kills: 0 } },
      allyCommand: "follow",
      bindPity: {},
      veiledClears: 0
    };
  }
  const o = gameState.oath;
  o.rank = Math.max(1, Math.min(getOathMaxRank(), Math.floor(Number(o.rank) || 1)));
  o.xp = Math.max(0, Math.floor(Number(o.xp) || 0));
  o.embers = Math.max(0, Math.floor(Number(o.embers) || 0));
  o.veiledClears = Math.max(0, Math.floor(Number(o.veiledClears) || 0));
  if (!ALLY_COMMANDS[o.allyCommand]) o.allyCommand = "follow";
  if (!o.bindPity || typeof o.bindPity !== "object") o.bindPity = {};

  if (!Array.isArray(o.unlockedEchoKinds) || o.unlockedEchoKinds.length === 0) {
    o.unlockedEchoKinds = ["sentinel"];
  }
  o.unlockedEchoKinds = o.unlockedEchoKinds.filter(function (k, idx, arr) {
    return Boolean(ECHO_CATALOG[k]) && arr.indexOf(k) === idx;
  });
  if (o.unlockedEchoKinds.length === 0) o.unlockedEchoKinds = ["sentinel"];

  if (!Array.isArray(o.activeEchoLoadout) || o.activeEchoLoadout.length === 0) {
    o.activeEchoLoadout = [o.unlockedEchoKinds[0]];
  }
  o.activeEchoLoadout = o.activeEchoLoadout.filter(function (k, idx, arr) {
    return o.unlockedEchoKinds.includes(k) && arr.indexOf(k) === idx;
  });
  if (o.activeEchoLoadout.length === 0) o.activeEchoLoadout = [o.unlockedEchoKinds[0]];

  if (!o.allyStats || typeof o.allyStats !== "object") o.allyStats = {};
  const cleanStats = {};
  for (let i = 0; i < o.unlockedEchoKinds.length; i++) {
    const kind = o.unlockedEchoKinds[i];
    const st = o.allyStats[kind];
    cleanStats[kind] = {
      level: st ? Math.max(1, Math.min(MAX_ALLY_LEVEL, Math.floor(Number(st.level) || 1))) : 1,
      xp: st ? Math.max(0, Math.floor(Number(st.xp) || 0)) : 0,
      kills: st ? Math.max(0, Math.floor(Number(st.kills) || 0)) : 0
    };
  }
  o.allyStats = cleanStats;
  return o;
}

export function resetOathState() {
  clearOathAllies();
  gameState.oath = {
    rank: 1,
    xp: 0,
    embers: 1,
    unlockedEchoKinds: ["sentinel"],
    activeEchoLoadout: ["sentinel"],
    allyStats: { sentinel: { level: 1, xp: 0, kills: 0 } },
    allyCommand: "follow",
    bindPity: {},
    veiledClears: 0
  };
}

export function grantOathXp(amount, sourceLabel) {
  const o = ensureOathState();
  const gain = Math.max(0, Math.round(Number(amount) || 0));
  if (gain <= 0 || o.rank >= getOathMaxRank()) return false;

  o.xp += gain;
  let leveled = false;
  while (o.rank < getOathMaxRank()) {
    const need = getOathXpForNextRank(o.rank);
    if (o.xp < need) break;
    o.xp -= need;
    o.rank += 1;
    o.embers += 1;
    leveled = true;
  }
  if (o.rank >= getOathMaxRank()) o.xp = 0;

  if (leveled) {
    SoundFX.questComplete();
    const cap = getMaxActiveAllies(getPlayerLevel());
    const dmgPct = Math.round((getOathDamageMult() - 1) * 100);
    if (refs.playerGroup) {
      spawnImpactSparks(
        refs.playerGroup.position.clone().add(new THREE.Vector3(0, 1.4, 0)),
        0x5ef7ea,
        30
      );
    }
    showCombatToast(
      "OATH RANK UP! Lv." + o.rank + " (+" + dmgPct + "% DMG, Max Allies: " + cap + ", +1 Ember!)",
      3.0
    );
  } else if (sourceLabel) {
    showCombatToast(sourceLabel + " • +" + gain + " Oath XP", 1.5);
  }
  return leveled;
}

export function awardAllyXpFromKill(xpAmount, preferredKillerKind) {
  const o = ensureOathState();
  const active = refs.oathAllies || [];
  if (active.length === 0) return [];
  const baseXp = Math.max(5, Math.round(Number(xpAmount) || 20));
  const leveledList = [];
  const seenKinds = new Set();

  for (let i = 0; i < active.length; i++) {
    const ally = active[i];
    if (!ally || !ally.kind || seenKinds.has(ally.kind)) continue;
    seenKinds.add(ally.kind);
    const st = o.allyStats[ally.kind] || { level: 1, xp: 0, kills: 0 };
    st.kills += 1;
    if (st.level < MAX_ALLY_LEVEL) {
      const mult = preferredKillerKind === ally.kind ? 1.5 : 1.0;
      st.xp += Math.round(baseXp * mult);
      let didLevel = false;
      while (st.level < MAX_ALLY_LEVEL) {
        const need = getAllyXpForNextLevel(st.level);
        if (st.xp < need) break;
        st.xp -= need;
        st.level += 1;
        didLevel = true;
      }
      if (st.level >= MAX_ALLY_LEVEL) st.xp = 0;
      if (didLevel) {
        leveledList.push({ kind: ally.kind, level: st.level });
        // Refresh active ally stats immediately so leveling up empowers mid-fight
        const spec = ally.spec || ECHO_CATALOG[ally.kind] || ECHO_CATALOG.sentinel;
        const dmgScale = getOathDamageMult() * (1 + (st.level - 1) * 0.12);
        const hpScale = getOathDamageMult() * (1 + (st.level - 1) * 0.10);
        ally.level = st.level;
        ally.maxHp = Math.round(spec.maxHp * hpScale);
        ally.hp = ally.maxHp;
        ally.damage = Math.round(spec.damage * dmgScale);
        if (ally.group) {
          spawnImpactSparks(ally.group.position.clone().add(new THREE.Vector3(0, 1.3, 0)), 0xffe066, 20);
        }
        showCombatToast(spec.name + " leveled up to Lv." + st.level + "!", 2.4);
        SoundFX.pickup(true);
      }
    }
    o.allyStats[ally.kind] = st;
  }
  return leveledList;
}

export function normalizeEnemyEchoKind(en) {
  if (!en) return "sentinel";
  const t = String(en.type || "guardian");
  if (ECHO_CATALOG[t]) return t;
  return "sentinel";
}

export function awardEchoFromEnemyDefeat(en, options) {
  if (!en) return null;
  const o = ensureOathState();
  const echoKind = normalizeEnemyEchoKind(en);
  const spec = ECHO_CATALOG[echoKind] || ECHO_CATALOG.sentinel;

  const isBossEnemy = Boolean(en.isBoss || en.isDungeonBoss || spec.isBossSpirit);
  const notYetBound = !o.unlockedEchoKinds.includes(echoKind);
  let firstUnlock = false;
  let bindAttempted = false;
  let bindChance = 1.0;
  let emberGain = 0;

  if (isBossEnemy) {
    bindAttempted = notYetBound;
    if (notYetBound) {
      const meta = getBossSpiritBindAttemptMeta(echoKind);
      bindChance = meta.chance;
      const roll = options && typeof options.roll === "number" ? options.roll : Math.random();
      if (roll < bindChance) {
        firstUnlock = true;
        delete o.bindPity[echoKind];
      } else {
        // Build pity resonance on failure so re-clearing the boss steadily boosts bind chance
        o.bindPity[echoKind] = Number(Math.min(0.35, (meta.pity || 0) + 0.12).toFixed(2));
        emberGain = 2;
        o.embers += emberGain;
        showCombatToast(
          spec.name + " resisted binding (" + Math.round(bindChance * 100) + "% chance) — +2 Embers & +12% next attempt!",
          3.2
        );
      }
    } else {
      emberGain = 2;
      o.embers += emberGain;
    }
  } else {
    const chance = en.isDungeonEnemy ? 0.45 : 0.25;
    const roll = options && typeof options.roll === "number" ? options.roll : Math.random();
    if (notYetBound && roll < chance) {
      firstUnlock = true;
    } else if (roll < (en.isDungeonEnemy ? 0.6 : 0.4)) {
      emberGain = 1;
      o.embers += 1;
    }
  }

  if (firstUnlock) {
    o.unlockedEchoKinds.push(echoKind);
    if (!o.allyStats[echoKind]) o.allyStats[echoKind] = { level: 1, xp: 0, kills: 0 };
    const cap = getMaxActiveAllies(getPlayerLevel());
    if (o.activeEchoLoadout.length < cap) {
      o.activeEchoLoadout.push(echoKind);
    }
    emberGain += isBossEnemy ? 2 : 1;
    o.embers += isBossEnemy ? 2 : 1;
    SoundFX.pickup(true);
    showCombatToast("SPIRIT BOUND: " + spec.name + " joined your Warband! Press [Y] to Summon", 3.0);
  }

  const xpAmount = isBossEnemy ? 85 : (en.isDungeonEnemy ? 26 : 16);
  grantOathXp(xpAmount, null);
  // Active summoned Spirit Allies earn XP alongside the hero
  if ((refs.oathAllies || []).length > 0) {
    awardAllyXpFromKill(isBossEnemy ? 85 : (en.isDungeonEnemy ? 34 : 22), en._lastHitByAlly || null);
  }

  return {
    echoKind: echoKind,
    isBossSpirit: isBossEnemy,
    bindAttempted: bindAttempted,
    bindChance: bindChance,
    firstUnlock: firstUnlock,
    emberGain: emberGain,
    xpGain: xpAmount
  };
}

export function toggleEchoInLoadout(echoKind) {
  const o = ensureOathState();
  if (!o.unlockedEchoKinds.includes(echoKind)) return false;
  const cap = getMaxActiveAllies(getPlayerLevel());
  const idx = o.activeEchoLoadout.indexOf(echoKind);
  if (idx !== -1) {
    if (o.activeEchoLoadout.length <= 1) {
      showCombatToast("Keep at least 1 Spirit Ally in your Warband!", 1.4);
      return false;
    }
    o.activeEchoLoadout.splice(idx, 1);
    return true;
  }
  while (o.activeEchoLoadout.length >= cap) {
    o.activeEchoLoadout.shift();
  }
  o.activeEchoLoadout.push(echoKind);
  return true;
}

export function setAllyCommandMode(modeId) {
  const o = ensureOathState();
  const cmd = ALLY_COMMANDS[modeId] || ALLY_COMMANDS.follow;
  o.allyCommand = cmd.id;
  const pPos = refs.playerGroup ? refs.playerGroup.position : null;
  const allies = refs.oathAllies || [];
  for (let i = 0; i < allies.length; i++) {
    const a = allies[i];
    if (!a) continue;
    a.stance = cmd.id;
    if (cmd.id === "guard" && pPos) {
      const ang = (i / Math.max(1, allies.length)) * Math.PI * 2;
      a.guardPos = { x: pPos.x + Math.cos(ang) * 2.4, z: pPos.z + Math.sin(ang) * 2.4 };
    } else {
      a.guardPos = null;
    }
  }
  SoundFX.uiClick();
  showCombatToast("Ally Command [" + cmd.key + "]: " + cmd.label + " — " + cmd.desc, 1.8);
  return cmd.id;
}

export function cycleAllyCommandMode() {
  const o = ensureOathState();
  const idx = COMMAND_ORDER.indexOf(o.allyCommand || "follow");
  const next = COMMAND_ORDER[(idx + 1) % COMMAND_ORDER.length];
  return setAllyCommandMode(next);
}

export function getAllyCommandLabel() {
  const o = ensureOathState();
  return ALLY_COMMANDS[o.allyCommand] || ALLY_COMMANDS.follow;
}

export function buildEchoAllyModel(specInput, allyLevel) {
  const spec = typeof specInput === "string" ? (ECHO_CATALOG[specInput] || ECHO_CATALOG.sentinel) : (specInput || ECHO_CATALOG.sentinel);
  const lv = Math.max(1, Math.min(MAX_ALLY_LEVEL, Number(allyLevel) || 1));
  const grp = new THREE.Group();
  const isBossSpirit = Boolean(spec.isBossSpirit || (spec.shape && spec.shape.indexOf("boss_") === 0));
  const scale = (isBossSpirit ? 1.1 : (spec.shape === "brute" ? 1.04 : 0.88)) * (1 + Math.min(0.22, (lv - 1) * 0.025));

  const spiritMat = new THREE.MeshStandardMaterial({
    color: 0x16242b,
    emissive: spec.colorHex,
    emissiveIntensity: 0.44 + (lv - 1) * 0.04,
    transparent: true,
    opacity: 0.86,
    roughness: 0.35
  });
  const runeMat = new THREE.MeshBasicMaterial({ color: spec.colorHex });
  const trimMat = new THREE.MeshLambertMaterial({ color: spec.trimHex });

  const pivot = new THREE.Group();
  pivot.scale.setScalar(scale);
  grp.add(pivot);

  const shape = spec.shape || "humanoid";
  const orbitingParts = [];

  if (shape === "arachnid" || shape === "boss_arachnid") {
    const abd = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), spiritMat);
    abd.scale.set(1.0, 0.75, 1.35);
    abd.position.set(0, 0.72, -0.34);
    pivot.add(abd);

    const thorax = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.65), spiritMat);
    thorax.position.set(0, 0.72, 0.25);
    pivot.add(thorax);

    const spinneret = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), runeMat);
    spinneret.position.set(0, 0.85, -0.82);
    pivot.add(spinneret);

    [-0.55, 0.55].forEach(function (sx) {
      [-0.25, 0.1, 0.42].forEach(function (sz) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.1), trimMat);
        leg.position.set(sx * 1.1, 0.42, sz);
        leg.rotation.z = sx > 0 ? -0.55 : 0.55;
        pivot.add(leg);
      });
    });

    if (shape === "boss_arachnid") {
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.36), spiritMat);
      upper.position.set(0, 1.25, 0.28);
      pivot.add(upper);
      const veiledHelm = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.34, 6), trimMat);
      veiledHelm.position.set(0, 1.72, 0.3);
      pivot.add(veiledHelm);
    }
  } else if (shape === "boss_seraph" || shape === "boss_bell" || shape === "boss_mirror") {
    // Floating geometric/astral sovereign spirit designs
    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.45, 7), spiritMat);
    robe.position.y = 1.05;
    pivot.add(robe);

    const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), runeMat);
    head.position.y = 2.02;
    pivot.add(head);

    if (shape === "boss_seraph") {
      [-1, 1].forEach(function (side) {
        for (let w = 0; w < 2; w++) {
          const wing = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.32), trimMat);
          wing.position.set(side * (0.58 + w * 0.22), 1.56 - w * 0.24, -0.18);
          wing.rotation.z = side * (0.38 - w * 0.22);
          pivot.add(wing);
        }
      });
    } else if (shape === "boss_bell") {
      const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 0.62, 10), trimMat);
      bell.position.set(0, 1.32, 0.25);
      pivot.add(bell);
      const starRing = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.04, 6, 20), runeMat);
      starRing.position.y = 1.6;
      pivot.add(starRing);
      orbitingParts.push(starRing);
    } else {
      // boss_mirror: 4 orbiting reflective diamond prism shards
      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2;
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), k % 2 === 0 ? runeMat : trimMat);
        shard.scale.set(0.7, 1.4, 0.4);
        shard.position.set(Math.cos(ang) * 0.68, 1.45, Math.sin(ang) * 0.68);
        pivot.add(shard);
        orbitingParts.push(shard);
      }
    }
  } else if (shape === "boss_tide" || shape === "boss_kiln" || shape === "boss_glacier" || shape === "boss_warden" || shape === "boss_mask" || shape === "boss_sovereign") {
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.96, 0.5), spiritMat);
    torso.position.y = 1.32;
    pivot.add(torso);

    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), runeMat);
    chestCore.position.set(0, 1.36, 0.28);
    pivot.add(chestCore);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.42), spiritMat);
    head.position.y = 2.02;
    pivot.add(head);

    if (shape === "boss_warden" || shape === "boss_glacier") {
      [-0.24, 0.24].forEach(function (hx) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.58, 5), shape === "boss_glacier" ? runeMat : trimMat);
        horn.position.set(hx, 2.38, 0);
        horn.rotation.z = hx > 0 ? -0.4 : 0.4;
        pivot.add(horn);
      });
    } else if (shape === "boss_kiln") {
      [-0.36, 0.36].forEach(function (cx) {
        const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.48, 8), trimMat);
        stack.position.set(cx, 1.98, -0.14);
        pivot.add(stack);
      });
    } else if (shape === "boss_tide") {
      const eddy = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.24, 0.72, 10), runeMat);
      eddy.position.y = 0.55;
      pivot.add(eddy);
    } else if (shape === "boss_mask" || shape === "boss_sovereign") {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.22, 6), trimMat);
      crown.position.y = 2.3;
      pivot.add(crown);
      const eclipse = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.04, 6, 16), runeMat);
      eclipse.position.set(0, 1.65, -0.26);
      pivot.add(eclipse);
      orbitingParts.push(eclipse);
    }

    [-0.2, 0.2].forEach(function (lx) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.24), spiritMat);
      leg.position.set(lx, 0.42, 0);
      pivot.add(leg);
    });
  } else {
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.88, 0.44), spiritMat);
    torso.position.y = 1.28;
    pivot.add(torso);

    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), runeMat);
    chestCore.position.set(0, 1.34, 0.24);
    pivot.add(chestCore);

    [-0.48, 0.48].forEach(function (sx) {
      const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.42), trimMat);
      pauldron.position.set(sx, 1.66, 0);
      pivot.add(pauldron);
    });

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.42, 0.4), spiritMat);
    head.position.y = 1.96;
    pivot.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.06), runeMat);
    visor.position.set(0, 1.98, 0.21);
    pivot.add(visor);

    [-0.18, 0.18].forEach(function (lx) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.72, 0.22), spiritMat);
      leg.position.set(lx, 0.42, 0);
      pivot.add(leg);
    });
  }

  // Orbiting Spirit Crest above ally
  const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), runeMat);
  crest.position.y = (shape === "arachnid" || shape === "boss_arachnid") ? 2.15 : 2.58;
  grp.add(crest);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.58, 20),
    new THREE.MeshBasicMaterial({ color: spec.colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  grp.add(ring);

  return { group: grp, pivot: pivot, crest: crest, orbitingParts: orbitingParts };
}

export function clearOathAllies() {
  const list = refs.oathAllies || [];
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (a && a.group && refs.scene) {
      refs.scene.remove(a.group);
    }
  }
  refs.oathAllies = [];
}

export function relocateOathAlliesNearPlayer() {
  if (!refs.playerGroup || !refs.oathAllies) return;
  const pPos = refs.playerGroup.position;
  for (let i = 0; i < refs.oathAllies.length; i++) {
    const a = refs.oathAllies[i];
    if (!a || !a.group) continue;
    const ang = (i / Math.max(1, refs.oathAllies.length)) * Math.PI * 2 + 0.6;
    a.group.position.set(pPos.x + Math.cos(ang) * 2.8, pPos.y, pPos.z + Math.sin(ang) * 2.8);
    if (a.guardPos) a.guardPos = { x: a.group.position.x, z: a.group.position.z };
    if (a.velocity) a.velocity.set(0, 0, 0);
  }
}

export function summonOrRecallEchoWarband() {
  if (gameState.isDead || gameState.screenMode !== "playing") return false;
  const o = ensureOathState();
  const active = refs.oathAllies || [];

  // Toggle off if already summoned
  if (active.length > 0) {
    clearOathAllies();
    SoundFX.uiClick();
    showCombatToast("Spirit Allies Returned to Vessel.", 1.3);
    return true;
  }

  const isMp = Boolean(refs.mp && refs.mp.isActive());
  const manaCost = isMp ? 12 : 18;
  if (gameState.mana < manaCost) {
    gameState.lowManaFlashTimer = 0.4;
    SoundFX.spellFail();
    showCombatToast("Need " + manaCost + " Mana to Summon Spirit Allies!", 1.4);
    return false;
  }
  if (!refs.playerGroup || !refs.scene) return false;

  gameState.mana -= manaCost;
  gameState.manaRegenTimer = 0.6;

  // Player-level scaled active cap (capped at 1 simple companion in multiplayer)
  const cap = getMaxActiveAllies(getPlayerLevel());
  const loadout = o.activeEchoLoadout;
  const pPos = refs.playerGroup.position;
  const cmdId = o.allyCommand || "follow";

  refs.oathAllies = [];
  for (let i = 0; i < cap; i++) {
    const kind = loadout[i % loadout.length] || "sentinel";
    const spec = ECHO_CATALOG[kind] || ECHO_CATALOG.sentinel;
    const allySt = getAllyLevelStats(kind);
    const dmgScale = getOathDamageMult() * (1 + (allySt.level - 1) * 0.12);
    const hpScale = getOathDamageMult() * (1 + (allySt.level - 1) * 0.10);
    const cdScale = Math.max(0.65, 1 - (allySt.level - 1) * 0.03);
    const model = buildEchoAllyModel(spec, allySt.level);
    const angle = (i / Math.max(1, cap)) * Math.PI * 2 + 0.7;
    const sx = pPos.x + Math.cos(angle) * 2.8;
    const sz = pPos.z + Math.sin(angle) * 2.8;
    model.group.position.set(sx, pPos.y, sz);
    refs.scene.add(model.group);
    spawnImpactSparks(new THREE.Vector3(sx, pPos.y + 1.0, sz), spec.colorHex, 16);

    refs.oathAllies.push({
      kind: kind,
      name: spec.name,
      level: allySt.level,
      spec: spec,
      group: model.group,
      pivot: model.pivot,
      crest: model.crest,
      orbitingParts: model.orbitingParts,
      stance: cmdId,
      guardPos: cmdId === "guard" ? { x: sx, z: sz } : null,
      hp: Math.round(spec.maxHp * hpScale),
      maxHp: Math.round(spec.maxHp * hpScale),
      damage: Math.round(spec.damage * dmgScale),
      cooldownScale: cdScale,
      attackCooldown: 0.25 + i * 0.15,
      animTime: i * 0.9,
      velocity: new THREE.Vector3(0, 0, 0)
    });
  }

  SoundFX.spellShield();
  const label = isMp ? "Spirit Companion (MP)" : (refs.oathAllies.length > 1 ? "Spirit Allies" : "Spirit Ally");
  showCombatToast("Summoned " + refs.oathAllies.length + " " + label + " [" + (ALLY_COMMANDS[cmdId]?.label || "Follow") + "]!", 1.8);
  return true;
}

export function updateOathAllies(dt) {
  const allies = refs.oathAllies || [];
  if (allies.length === 0 || !refs.playerGroup || gameState.isDead) return;

  const pPos = refs.playerGroup.position;
  const foes = refs.enemies || [];
  const o = ensureOathState();
  const globalStance = o.allyCommand || "follow";
  const lockedFoe = (camState.lockedEnemyIndex >= 0 && foes[camState.lockedEnemyIndex]) ? foes[camState.lockedEnemyIndex] : null;

  for (let i = allies.length - 1; i >= 0; i--) {
    const a = allies[i];
    if (!a || !a.group) continue;
    a.animTime += dt * 4.5;
    if (a.crest) {
      a.crest.rotation.y += dt * (2.5 + (a.level || 1) * 0.2);
      a.crest.position.y += Math.sin(a.animTime) * 0.002;
    }
    if (a.orbitingParts) {
      for (let op = 0; op < a.orbitingParts.length; op++) {
        a.orbitingParts[op].rotation.y += dt * 2.2;
      }
    }
    if (a.attackCooldown > 0) a.attackCooldown = Math.max(0, a.attackCooldown - dt);

    const aPos = a.group.position;
    const prevY = aPos.y;
    const stance = a.stance || globalStance;
    const anchorX = stance === "guard" && a.guardPos ? a.guardPos.x : pPos.x;
    const anchorZ = stance === "guard" && a.guardPos ? a.guardPos.z : pPos.z;
    const searchRadius = stance === "attack" ? 32 : (stance === "guard" ? 16 : 16);

    let targetEn = null;
    if (
      stance === "attack" &&
      lockedFoe &&
      lockedFoe.state !== "DEAD" &&
      !lockedFoe.ambushDormant &&
      lockedFoe.group &&
      lockedFoe.group.visible &&
      Math.hypot(lockedFoe.group.position.x - aPos.x, lockedFoe.group.position.z - aPos.z) <= 34
    ) {
      targetEn = lockedFoe;
    } else {
      let bestDist = searchRadius;
      const meleeDefenseRadius = Math.max(4.5, (a.spec.reach || 2.6) + 0.6);
      for (let e = 0; e < foes.length; e++) {
        const en = foes[e];
        if (!en || en.state === "DEAD" || en.ambushDormant || !en.group || !en.group.visible) continue;
        const d = Math.hypot(en.group.position.x - aPos.x, en.group.position.z - aPos.z);
        const distAnchor = Math.hypot(en.group.position.x - anchorX, en.group.position.z - anchorZ);
        if (distAnchor > searchRadius && d > meleeDefenseRadius) continue;
        if (d < bestDist) {
          bestDist = d;
          targetEn = en;
        }
      }
    }

    if (targetEn) {
      const tPos = targetEn.group.position;
      const dx = tPos.x - aPos.x;
      const dz = tPos.z - aPos.z;
      const dist = Math.hypot(dx, dz) || 1;
      a.group.rotation.y = Math.atan2(dx, dz);

      if (dist > a.spec.reach) {
        const step = a.spec.speed * dt;
        aPos.x += (dx / dist) * step;
        aPos.z += (dz / dist) * step;
        a.pivot.position.y = Math.abs(Math.sin(a.animTime * 2.2)) * 0.06;
      } else if (a.attackCooldown <= 0) {
        a.attackCooldown = a.spec.cooldown * (a.cooldownScale || 1);
        a.pivot.rotation.x = 0.25;
        targetEn._lastHitByAlly = a.kind;
        spawnImpactSparks(new THREE.Vector3(tPos.x, tPos.y + 1.1, tPos.z), a.spec.colorHex, a.spec.ranged ? 14 : 10);
        if (oathHooks.onDamageEnemy) {
          oathHooks.onDamageEnemy(targetEn, a.damage, false, aPos, false);
        }
      }
    } else {
      let goalX;
      let goalZ;
      if (stance === "guard" && a.guardPos) {
        goalX = a.guardPos.x;
        goalZ = a.guardPos.z;
      } else {
        const fAng = refs.playerGroup.rotation.y + ((i + 1) / Math.max(1, allies.length)) * Math.PI * 1.4 - 1.8;
        goalX = pPos.x + Math.sin(fAng) * 3.1;
        goalZ = pPos.z + Math.cos(fAng) * 3.1;
      }
      const dx = goalX - aPos.x;
      const dz = goalZ - aPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 28 && stance !== "guard") {
        aPos.set(goalX, pPos.y, goalZ);
      } else if (dist > 0.75) {
        const moveSpd = Math.min(8.8, a.spec.speed * (dist > 7 ? 1.25 : 0.95));
        a.group.rotation.y = Math.atan2(dx, dz);
        aPos.x += (dx / dist) * moveSpd * dt;
        aPos.z += (dz / dist) * moveSpd * dt;
        a.pivot.position.y = Math.abs(Math.sin(a.animTime * 2.0)) * 0.05;
      }
    }

    a.pivot.rotation.x *= Math.max(0, 1 - dt * 10);
    a.velocity.y -= CONFIG.gravity * dt;
    aPos.y += a.velocity.y * dt;
    const supportY = resolveEntityCollisions(aPos, prevY, a.velocity, 0.55, 1.8);
    if (aPos.y <= supportY || (a.velocity.y <= 0 && aPos.y - supportY <= 0.35)) {
      aPos.y = supportY;
      a.velocity.y = 0;
    }
  }
}
