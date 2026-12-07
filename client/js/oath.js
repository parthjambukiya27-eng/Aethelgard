// ============================================================================
// OATH RANK LEVELING & OATH-BOUND ECHO ALLIES (/client/js/oath.js)
// Original Aethelgard progression: defeat dungeon & world foes to raise your
// Oath Rank (+Power, +Regen, +Echo Command Slots), gather Echo Embers, and
// summon bound bronze-and-aether Echo Allies with [Y].
// ============================================================================
import { CONFIG } from "./config.js";
import { gameState, refs } from "./state.js";
import { SoundFX } from "./audio.js";
import { resolveEntityCollisions } from "./world.js";
import { spawnImpactSparks, showCombatToast } from "./effects.js";

export const ECHO_CATALOG = {
  sentinel: {
    id: "sentinel",
    name: "Oath Sentinel",
    role: "Vanguard",
    shape: "humanoid",
    colorHex: 0x3ef2cf,
    trimHex: 0xc99c42,
    damage: 18,
    maxHp: 140,
    speed: 6.4,
    cooldown: 0.92,
    reach: 2.6,
    desc: "Bound temple vanguard forged from courtyard vows."
  },
  skeleton: {
    id: "skeleton",
    name: "Crypt Bone-Echo",
    role: "Skirmisher",
    shape: "skeleton",
    colorHex: 0x62f7c8,
    trimHex: 0xd8d0bc,
    damage: 21,
    maxHp: 130,
    speed: 6.9,
    cooldown: 0.8,
    reach: 2.5,
    desc: "Nimble ossuary blade-echo bound in the Ashen Stone Crypt."
  },
  archer: {
    id: "archer",
    name: "Rift Marksman Echo",
    role: "Ranger",
    shape: "humanoid",
    colorHex: 0x70d6ff,
    trimHex: 0xb884ff,
    damage: 20,
    maxHp: 120,
    speed: 6.6,
    cooldown: 0.88,
    reach: 3.1,
    desc: "Swift long-reach echo unbound from fallen sharpshooters."
  },
  silt_crawler: {
    id: "silt_crawler",
    name: "Silt-Crawler Echo",
    role: "Ambush Striker",
    shape: "arachnid",
    colorHex: 0x52f2a8,
    trimHex: 0xffc857,
    damage: 24,
    maxHp: 165,
    speed: 7.4,
    cooldown: 0.78,
    reach: 2.6,
    desc: "Six-legged cavern construct bound inside Silk-Web Hollow."
  },
  guardian: {
    id: "guardian",
    name: "Ruins Construct Echo",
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
    name: "Duskblade Echo",
    role: "Flanker",
    shape: "humanoid",
    colorHex: 0x9b7cff,
    trimHex: 0x5ef7ea,
    damage: 27,
    maxHp: 155,
    speed: 7.8,
    cooldown: 0.72,
    reach: 2.55,
    desc: "Twin-blade skirmisher that darts rapidly between threats."
  },
  brute: {
    id: "brute",
    name: "Obsidian Vanguard Echo",
    role: "Breaker",
    shape: "brute",
    colorHex: 0xff9a44,
    trimHex: 0x5ef7ea,
    damage: 34,
    maxHp: 235,
    speed: 5.8,
    cooldown: 1.15,
    reach: 3.0,
    desc: "Heavy war-maul titan echoing fortress ramparts."
  },
  crypt_boss: {
    id: "crypt_boss",
    name: "Echo of Warden Vaelkar",
    role: "Boss Echo",
    shape: "boss_bone",
    colorHex: 0x5ef7b4,
    trimHex: 0xffd54f,
    damage: 42,
    maxHp: 300,
    speed: 6.5,
    cooldown: 0.92,
    reach: 3.3,
    desc: "Commanding sovereign echo claimed from Bone Warden Vaelkar."
  },
  spider_boss: {
    id: "spider_boss",
    name: "Echo of Khareth",
    role: "Boss Echo",
    shape: "boss_arachnid",
    colorHex: 0xffb84d,
    trimHex: 0x5ef7ea,
    damage: 46,
    maxHp: 320,
    speed: 6.9,
    cooldown: 0.86,
    reach: 3.4,
    desc: "Weaver-Sovereign echo claimed from Khareth in Silk-Web Hollow."
  },
  silt_eelkin: {
    id: "silt_eelkin",
    name: "Eelkin Wave-Echo",
    role: "Skirmisher",
    shape: "humanoid",
    colorHex: 0x45e3d8,
    trimHex: 0x3b8f7e,
    damage: 25,
    maxHp: 170,
    speed: 7.1,
    cooldown: 0.82,
    reach: 2.9,
    desc: "Trident-wielding temple swimmer bound in Flooded Temple."
  },
  mire_toadkin: {
    id: "mire_toadkin",
    name: "Mire-Bell Echo",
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
    name: "Cinder-Kettle Echo",
    role: "Breaker",
    shape: "brute",
    colorHex: 0xff8c38,
    trimHex: 0x8f4e28,
    damage: 33,
    maxHp: 230,
    speed: 5.7,
    cooldown: 1.02,
    reach: 3.0,
    desc: "Riveted furnace golem echo forged in Fire Forge."
  },
  rime_stalker: {
    id: "rime_stalker",
    name: "Rime-Horn Echo",
    role: "Flanker",
    shape: "humanoid",
    colorHex: 0x7ce8ff,
    trimHex: 0xd4f6ff,
    damage: 30,
    maxHp: 185,
    speed: 7.7,
    cooldown: 0.78,
    reach: 2.7,
    desc: "Antlered glacier hunter bound inside Ice Fortress."
  },
  aether_seraphon: {
    id: "aether_seraphon",
    name: "Seraphon Wing-Echo",
    role: "Sky Striker",
    shape: "humanoid",
    colorHex: 0xffe066,
    trimHex: 0x62e6ff,
    damage: 32,
    maxHp: 195,
    speed: 7.8,
    cooldown: 0.8,
    reach: 3.1,
    desc: "Sun-bird guardian echo soaring from Sky Ruins."
  },
  prism_harrier: {
    id: "prism_harrier",
    name: "Prism-Mirage Echo",
    role: "Duelist",
    shape: "humanoid",
    colorHex: 0xd8f0ff,
    trimHex: 0x9b7cff,
    damage: 34,
    maxHp: 180,
    speed: 8.1,
    cooldown: 0.7,
    reach: 2.7,
    desc: "Mirror-shard blade echo reclaimed from Mirror Maze."
  },
  umbral_husk: {
    id: "umbral_husk",
    name: "Umbral Husk Echo",
    role: "Mimic",
    shape: "humanoid",
    colorHex: 0xaa70ff,
    trimHex: 0x5ef7ea,
    damage: 36,
    maxHp: 215,
    speed: 7.4,
    cooldown: 0.8,
    reach: 2.8,
    desc: "Adaptive armor echo salvaged from Shadow Realm."
  },
  pillar_herald: {
    id: "pillar_herald",
    name: "Pillar-Bound Echo",
    role: "Invoker",
    shape: "humanoid",
    colorHex: 0xffd56b,
    trimHex: 0x6ef7c8,
    damage: 31,
    maxHp: 185,
    speed: 6.5,
    cooldown: 0.9,
    reach: 3.2,
    desc: "Astrolabe caster echo freed from the Boss Tower."
  },
  rift_legionnaire: {
    id: "rift_legionnaire",
    name: "Legionnaire Echo",
    role: "Phalanx",
    shape: "humanoid",
    colorHex: 0xff9248,
    trimHex: 0xd9a438,
    damage: 37,
    maxHp: 250,
    speed: 6.6,
    cooldown: 0.88,
    reach: 3.2,
    desc: "Shielded hoplon spearman of the highest Rift ranks."
  },
  flood_boss: {
    id: "flood_boss",
    name: "Echo of Thalassor",
    role: "Boss Echo",
    shape: "brute",
    colorHex: 0x45f5e6,
    trimHex: 0xc99c42,
    damage: 50,
    maxHp: 350,
    speed: 6.4,
    cooldown: 0.92,
    reach: 3.5,
    desc: "Tide-Crown Leviathan echo claimed from Flooded Temple."
  },
  forge_boss: {
    id: "forge_boss",
    name: "Echo of Ignis-Vael",
    role: "Boss Echo",
    shape: "brute",
    colorHex: 0xff6b28,
    trimHex: 0xffd54f,
    damage: 52,
    maxHp: 360,
    speed: 6.2,
    cooldown: 0.95,
    reach: 3.5,
    desc: "Brass Kiln-Warden echo forged in Fire Forge."
  },
  ice_boss: {
    id: "ice_boss",
    name: "Echo of Skarveth",
    role: "Boss Echo",
    shape: "brute",
    colorHex: 0x70ecff,
    trimHex: 0xffffff,
    damage: 50,
    maxHp: 350,
    speed: 6.8,
    cooldown: 0.88,
    reach: 3.4,
    desc: "Glacier Sovereign echo won inside Ice Fortress."
  },
  sky_boss: {
    id: "sky_boss",
    name: "Echo of Solarius",
    role: "Boss Echo",
    shape: "boss_bone",
    colorHex: 0xffe46b,
    trimHex: 0x62e6ff,
    damage: 54,
    maxHp: 340,
    speed: 7.4,
    cooldown: 0.84,
    reach: 3.5,
    desc: "Winged Sky-Archon echo reclaimed from Sky Ruins."
  },
  mirror_boss: {
    id: "mirror_boss",
    name: "Echo of Nyxar",
    role: "Boss Echo",
    shape: "boss_bone",
    colorHex: 0xd0e8ff,
    trimHex: 0xb884ff,
    damage: 54,
    maxHp: 340,
    speed: 7.6,
    cooldown: 0.82,
    reach: 3.4,
    desc: "Refracted Arbiter echo bound in Mirror Maze."
  },
  shadow_boss: {
    id: "shadow_boss",
    name: "Echo of Vesper",
    role: "Boss Echo",
    shape: "boss_bone",
    colorHex: 0xb47aff,
    trimHex: 0x5ef7ea,
    damage: 56,
    maxHp: 360,
    speed: 7.4,
    cooldown: 0.82,
    reach: 3.5,
    desc: "Copycat Umbral Sovereign echo claimed in Shadow Realm."
  },
  astral_boss: {
    id: "astral_boss",
    name: "Echo of Voryn",
    role: "Pinnacle Echo",
    shape: "boss_bone",
    colorHex: 0xffe066,
    trimHex: 0xffffff,
    damage: 62,
    maxHp: 420,
    speed: 7.4,
    cooldown: 0.78,
    reach: 3.7,
    desc: "Astral Bell-Ringer sovereign echo claimed atop Boss Tower."
  }
};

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

export function getOathCommandCap(rank) {
  const r = Math.max(1, Math.floor(Number(rank) || 1));
  if (r >= 10) return 4;
  if (r >= 6) return 3;
  if (r >= 3) return 2;
  return 1;
}

export function getOathDamageMult() {
  const r = (gameState.oath && gameState.oath.rank) || 1;
  return 1 + Math.max(0, r - 1) * 0.06;
}

export function getOathRegenMult() {
  const r = (gameState.oath && gameState.oath.rank) || 1;
  return 1 + Math.max(0, r - 1) * 0.08;
}

export function ensureOathState() {
  if (!gameState.oath || typeof gameState.oath !== "object") {
    gameState.oath = {
      rank: 1,
      xp: 0,
      embers: 1,
      unlockedEchoKinds: ["sentinel"],
      activeEchoLoadout: ["sentinel"],
      veiledClears: 0
    };
  }
  const o = gameState.oath;
  o.rank = Math.max(1, Math.min(getOathMaxRank(), Math.floor(Number(o.rank) || 1)));
  o.xp = Math.max(0, Math.floor(Number(o.xp) || 0));
  o.embers = Math.max(0, Math.floor(Number(o.embers) || 0));
  o.veiledClears = Math.max(0, Math.floor(Number(o.veiledClears) || 0));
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
  o.activeEchoLoadout = o.activeEchoLoadout.filter(function (k) {
    return o.unlockedEchoKinds.includes(k);
  });
  if (o.activeEchoLoadout.length === 0) o.activeEchoLoadout = [o.unlockedEchoKinds[0]];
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
    const cap = getOathCommandCap(o.rank);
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

export function normalizeEnemyEchoKind(en) {
  if (!en) return "sentinel";
  const t = String(en.type || "guardian");
  if (ECHO_CATALOG[t]) return t;
  return "sentinel";
}

export function awardEchoFromEnemyDefeat(en) {
  if (!en) return null;
  const o = ensureOathState();
  const echoKind = normalizeEnemyEchoKind(en);
  const spec = ECHO_CATALOG[echoKind] || ECHO_CATALOG.sentinel;

  const isBossEnemy = Boolean(en.isBoss || en.isDungeonBoss);
  const firstUnlock = !o.unlockedEchoKinds.includes(echoKind);
  const chance = isBossEnemy ? 1.0 : (en.isDungeonEnemy ? 0.65 : 0.45);
  let emberGain = 0;

  if (firstUnlock || Math.random() < chance) {
    emberGain = isBossEnemy ? 2 : 1;
    o.embers += emberGain;
  }

  if (firstUnlock) {
    o.unlockedEchoKinds.push(echoKind);
    const cap = getOathCommandCap(o.rank);
    if (o.activeEchoLoadout.length < cap) {
      o.activeEchoLoadout.push(echoKind);
    }
    SoundFX.pickup(true);
    showCombatToast("New Echo Bound: " + spec.name + "! Press [Y] to Summon", 2.6);
  }

  const xpAmount = isBossEnemy ? 85 : (en.isDungeonEnemy ? 26 : 16);
  grantOathXp(xpAmount, null);
  return { echoKind: echoKind, firstUnlock: firstUnlock, emberGain: emberGain, xpGain: xpAmount };
}

export function toggleEchoInLoadout(echoKind) {
  const o = ensureOathState();
  if (!o.unlockedEchoKinds.includes(echoKind)) return false;
  const cap = getOathCommandCap(o.rank);
  const idx = o.activeEchoLoadout.indexOf(echoKind);
  if (idx !== -1) {
    if (o.activeEchoLoadout.length <= 1) {
      showCombatToast("Keep at least 1 Echo in your Warband!", 1.4);
      return false;
    }
    o.activeEchoLoadout.splice(idx, 1);
    return true;
  }
  if (o.activeEchoLoadout.length >= cap) {
    o.activeEchoLoadout.shift();
  }
  o.activeEchoLoadout.push(echoKind);
  return true;
}

function buildEchoAllyModel(spec) {
  const grp = new THREE.Group();
  const isBossEcho = spec.shape === "boss_bone" || spec.shape === "boss_arachnid";
  const isArachnid = spec.shape === "arachnid" || spec.shape === "boss_arachnid";
  const scale = isBossEcho ? 1.08 : (spec.shape === "brute" ? 1.04 : 0.88);

  const spiritMat = new THREE.MeshStandardMaterial({
    color: 0x16242b,
    emissive: spec.colorHex,
    emissiveIntensity: 0.42,
    transparent: true,
    opacity: 0.86,
    roughness: 0.35
  });
  const runeMat = new THREE.MeshBasicMaterial({ color: spec.colorHex });
  const trimMat = new THREE.MeshLambertMaterial({ color: spec.trimHex });

  const pivot = new THREE.Group();
  pivot.scale.setScalar(scale);
  grp.add(pivot);

  if (isArachnid) {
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

    if (spec.shape === "boss_arachnid") {
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.36), spiritMat);
      upper.position.set(0, 1.25, 0.28);
      pivot.add(upper);
      const helm = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), trimMat);
      helm.position.set(0, 1.72, 0.3);
      pivot.add(helm);
    }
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

  // Orbiting Aether Crest above ally so it clearly reads as a friendly Echo
  const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), runeMat);
  crest.position.y = isArachnid ? 2.15 : 2.55;
  grp.add(crest);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.58, 20),
    new THREE.MeshBasicMaterial({ color: spec.colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  grp.add(ring);

  return { group: grp, pivot: pivot, crest: crest };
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
    if (a.velocity) a.velocity.set(0, 0, 0);
  }
}

export function summonOrRecallEchoWarband() {
  if (gameState.isDead || gameState.screenMode !== "playing") return false;
  if (refs.mp && refs.mp.isActive()) {
    showCombatToast("Echo Allies are solo-mode companions.", 1.6);
    return false;
  }
  const o = ensureOathState();
  const active = refs.oathAllies || [];

  // Toggle off if already summoned
  if (active.length > 0) {
    clearOathAllies();
    SoundFX.uiClick();
    showCombatToast("Oath Echoes Returned to Vessel.", 1.3);
    return true;
  }

  const manaCost = 18;
  if (gameState.mana < manaCost) {
    gameState.lowManaFlashTimer = 0.4;
    SoundFX.spellFail();
    showCombatToast("Need 18 Mana to Summon Oath Echoes!", 1.4);
    return false;
  }
  if (!refs.playerGroup || !refs.scene) return false;

  gameState.mana -= manaCost;
  gameState.manaRegenTimer = 0.6;

  const cap = getOathCommandCap(o.rank);
  const loadout = o.activeEchoLoadout;
  const pPos = refs.playerGroup.position;
  const dmgScale = getOathDamageMult();

  refs.oathAllies = [];
  for (let i = 0; i < cap; i++) {
    const kind = loadout[i % loadout.length] || "sentinel";
    const spec = ECHO_CATALOG[kind] || ECHO_CATALOG.sentinel;
    const model = buildEchoAllyModel(spec);
    const angle = (i / Math.max(1, cap)) * Math.PI * 2 + 0.7;
    const sx = pPos.x + Math.cos(angle) * 2.8;
    const sz = pPos.z + Math.sin(angle) * 2.8;
    model.group.position.set(sx, pPos.y, sz);
    refs.scene.add(model.group);
    spawnImpactSparks(new THREE.Vector3(sx, pPos.y + 1.0, sz), spec.colorHex, 16);

    refs.oathAllies.push({
      kind: kind,
      name: spec.name,
      spec: spec,
      group: model.group,
      pivot: model.pivot,
      crest: model.crest,
      hp: Math.round(spec.maxHp * dmgScale),
      maxHp: Math.round(spec.maxHp * dmgScale),
      damage: Math.round(spec.damage * dmgScale),
      attackCooldown: 0.25 + i * 0.15,
      animTime: i * 0.9,
      velocity: new THREE.Vector3(0, 0, 0)
    });
  }

  SoundFX.spellShield();
  showCombatToast("Summoned " + refs.oathAllies.length + " Oath Echo Ally" + (refs.oathAllies.length > 1 ? "s" : "") + "!", 1.8);
  return true;
}

export function updateOathAllies(dt) {
  const allies = refs.oathAllies || [];
  if (allies.length === 0 || !refs.playerGroup || gameState.isDead) return;

  const pPos = refs.playerGroup.position;
  const foes = refs.enemies || [];

  for (let i = allies.length - 1; i >= 0; i--) {
    const a = allies[i];
    if (!a || !a.group) continue;
    a.animTime += dt * 4.5;
    if (a.crest) {
      a.crest.rotation.y += dt * 2.5;
      a.crest.position.y += Math.sin(a.animTime) * 0.002;
    }
    if (a.attackCooldown > 0) a.attackCooldown = Math.max(0, a.attackCooldown - dt);

    const aPos = a.group.position;
    const prevY = aPos.y;

    // Pick nearest visible, non-dormant living enemy within 26m
    let targetEn = null;
    let bestDist = 26;
    for (let e = 0; e < foes.length; e++) {
      const en = foes[e];
      if (!en || en.state === "DEAD" || en.ambushDormant || !en.group || !en.group.visible) continue;
      const d = Math.hypot(en.group.position.x - aPos.x, en.group.position.z - aPos.z);
      if (d < bestDist) {
        bestDist = d;
        targetEn = en;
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
        a.attackCooldown = a.spec.cooldown;
        a.pivot.rotation.x = 0.25;
        spawnImpactSparks(new THREE.Vector3(tPos.x, tPos.y + 1.1, tPos.z), a.spec.colorHex, 10);
        if (oathHooks.onDamageEnemy) {
          oathHooks.onDamageEnemy(targetEn, a.damage, false, aPos, false);
        }
      }
    } else {
      // Follow hero in clean flanking formation
      const fAng = refs.playerGroup.rotation.y + ((i + 1) / Math.max(1, allies.length)) * Math.PI * 1.4 - 1.8;
      const goalX = pPos.x + Math.sin(fAng) * 3.1;
      const goalZ = pPos.z + Math.cos(fAng) * 3.1;
      const dx = goalX - aPos.x;
      const dz = goalZ - aPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 28) {
        aPos.set(goalX, pPos.y, goalZ);
      } else if (dist > 0.75) {
        const moveSpd = Math.min(8.5, a.spec.speed * (dist > 7 ? 1.25 : 0.95));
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
