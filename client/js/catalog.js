// ============================================================================
// UNIFIED ITEM CATALOG & UNLOCK RULES (/client/js/catalog.js)
// Single source of truth for EVERY weapon, spell, and vehicle:
//   - Combat / movement stats
//   - Story Mode unlock chapter & requirement
//   - Survival Mode unlock level
// Shared by both Client ES modules and Server authorization / save validation.
// ============================================================================

export const WEAPON_CATALOG = {
  sword: {
    id: "sword",
    category: "weapon",
    label: "Sword & Shield",
    summary: "DMG 20/45 • SPD 0.38s • RCH 2.9 • STAM 12/28",
    stats: {
      light: { damage: 20, duration: 0.38, reach: 2.85, stamina: 12, arcDot: 0.15, isHeavy: false, lunge: 2.6 },
      heavy: { damage: 45, duration: 0.72, reach: 3.25, stamina: 28, arcDot: 0.0, isHeavy: true, lunge: 3.8 },
      blockStaminaCost: 15,
      blockMoveFactor: 0.58,
      pvpCooldownMs: 240,
      pvpBaseDamage: { light: 20, heavy: 45, arrow: 20, throw: 20 }
    },
    storyUnlock: {
      chapter: 1,
      requirement: "Starter gear",
      description: "Equipped from the start in Chapter 1."
    },
    survivalUnlockLevel: 1
  },
  bow: {
    id: "bow",
    category: "weapon",
    label: "Ancient Bow",
    summary: "DMG 22 (44 HS) • SPD 0.36s • RCH 50+ • STAM 8",
    stats: {
      maxArrows: 20,
      drawCost: 8,
      cooldown: 0.36,
      baseDamage: 22,
      headshotMult: 2.0,
      arrowSpeed: 36.0,
      crystalArrowSpeed: 44.0,
      arrowGravity: 13.5,
      aimMoveFactor: 0.62,
      pvpCooldownMs: 240,
      pvpHeadshotMult: 1.75,
      pvpBaseDamage: { arrow: 22 }
    },
    storyUnlock: {
      chapter: 2,
      requirement: "Defeat 2 Ruins enemies in Chapter 1",
      description: "Unlocks in Story Chapter 2 after proving yourself in the Courtyard Ruins."
    },
    survivalUnlockLevel: 1
  },
  spear: {
    id: "spear",
    category: "weapon",
    label: "Ancient Spear",
    summary: "DMG 26/36/52 • SPD 0.42s • RCH 4.4 • STAM 14/24",
    stats: {
      thrust: { damage: 26, duration: 0.42, reach: 4.4, stamina: 14, arcDot: 0.55, isHeavy: false, lunge: 3.6 },
      sweep: { damage: 36, duration: 0.64, reach: 4.1, stamina: 24, arcDot: -0.35, isHeavy: true, lunge: 1.8 },
      throwDamage: 52,
      throwSpeed: 31.0,
      throwGravity: 14.5,
      throwStamina: 22,
      pvpCooldownMs: 260,
      pvpBaseDamage: { thrust: 26, sweep: 36, throw: 52 }
    },
    storyUnlock: {
      chapter: 3,
      requirement: "Defeat Forest Shadow Stalker & Desert Obsidian Brute + gather 2 Wood, 2 Ore, 2 Crystal",
      description: "Unlocks in Story Chapter 3 at the Iron Forge."
    },
    survivalUnlockLevel: 1
  },
  dualswords: {
    id: "dualswords",
    category: "weapon",
    label: "Double Swords",
    summary: "DMG 15-26 / 38 • SPD 0.24s • RCH 2.4 • STAM 8/26",
    stats: {
      combo: [
        { damage: 15, duration: 0.24, reach: 2.35, stamina: 8, arcDot: 0.15, isHeavy: false, lunge: 3.2 },
        { damage: 17, duration: 0.24, reach: 2.35, stamina: 8, arcDot: 0.15, isHeavy: false, lunge: 3.4 },
        { damage: 26, duration: 0.34, reach: 2.55, stamina: 11, arcDot: 0.0, isHeavy: true, lunge: 4.2 }
      ],
      spin: { damage: 38, duration: 0.52, reach: 2.75, stamina: 26, arcDot: -1.0, isHeavy: true, lunge: 3.0 },
      pvpCooldownMs: 150,
      pvpBaseDamage: { combo: 18, spin: 38 }
    },
    storyUnlock: {
      chapter: 4,
      requirement: "Defeat Summit Obsidian Brute on Frostpeak Mountains",
      description: "Unlocks in Story Chapter 4 before storming the Fortified City."
    },
    survivalUnlockLevel: 1
  },
  axe: {
    id: "axe",
    category: "weapon",
    label: "Battle Axe",
    shortLabel: "Axe",
    summary: "DMG 30/56 Sunder • SPD 0.48s • RCH 3.1 • STAM 18/32",
    stats: {
      cleave: { damage: 30, duration: 0.48, reach: 3.05, stamina: 18, arcDot: 0.1, isHeavy: false, lunge: 2.8 },
      sunder: { damage: 56, duration: 0.80, reach: 3.25, stamina: 32, arcDot: -0.25, isHeavy: true, lunge: 4.0, shieldBreak: true },
      pvpCooldownMs: 320,
      pvpBaseDamage: { cleave: 30, sunder: 56 }
    },
    storyUnlock: {
      chapter: 2,
      requirement: "Defeat 2 Ruins enemies in Chapter 1",
      description: "Unlocks in Story Chapter 2 alongside the Ancient Bow."
    },
    survivalUnlockLevel: 1
  },
  hammer: {
    id: "hammer",
    category: "weapon",
    label: "War Hammer",
    shortLabel: "Hammer",
    summary: "DMG 36/62 AoE • SPD 0.62s • RCH 3.0/4.4 • STAM 22/36",
    stats: {
      crush: { damage: 36, duration: 0.62, reach: 2.95, stamina: 22, arcDot: 0.25, isHeavy: true, lunge: 2.2 },
      seismic_slam: { damage: 62, duration: 0.96, reach: 4.4, stamina: 36, arcDot: -1.0, isHeavy: true, lunge: 1.8, aoeRadius: 4.4 },
      pvpCooldownMs: 420,
      pvpBaseDamage: { crush: 36, seismic_slam: 62 }
    },
    storyUnlock: {
      chapter: 3,
      requirement: "Complete Relics of Three Lands (Chapter 2)",
      description: "Unlocks in Story Chapter 3 at the Iron Forge."
    },
    survivalUnlockLevel: 1
  }
};

// Spell registry — uses the exact same schema as weapons and vehicles.
export const SPELL_CATALOG = {
  fireball: {
    id: "fireball",
    category: "spell",
    label: "Fireball",
    shortLabel: "Fire",
    hotkey: "5",
    colorHex: 0xff6a24,
    summary: "DMG 42 • MANA 22 • CD 2.2s • AoE 3.4",
    stats: {
      manaCost: 22,
      cooldown: 2.2,
      damage: 42,
      radius: 3.4,
      speed: 28.0,
      range: 48.0,
      gravity: 4.5,
      pvpBaseDamage: 34,
      pvpCooldownMs: 2200
    },
    storyUnlock: {
      chapter: 1,
      requirement: "Starter arcana",
      description: "Available from the start in Chapter 1."
    },
    survivalUnlockLevel: 1
  },
  freeze: {
    id: "freeze",
    category: "spell",
    label: "Ice Freeze",
    shortLabel: "Ice",
    hotkey: "6",
    colorHex: 0x6ef4ff,
    summary: "DMG 22 • FREEZE 3.5s • MANA 24 • CD 5.0s",
    stats: {
      manaCost: 24,
      cooldown: 5.0,
      damage: 22,
      radius: 6.2,
      freezeDuration: 3.5,
      range: 7.0,
      pvpBaseDamage: 20,
      pvpCooldownMs: 5000
    },
    storyUnlock: {
      chapter: 2,
      requirement: "Defeat 2 Ruins enemies in Chapter 1",
      description: "Unlocks in Story Chapter 2 alongside the Ancient Bow."
    },
    survivalUnlockLevel: 1
  },
  lightning: {
    id: "lightning",
    category: "spell",
    label: "Lightning Strike",
    shortLabel: "Bolt",
    hotkey: "7",
    colorHex: 0xffe066,
    summary: "DMG 64 • RNG 38 • MANA 34 • CD 6.0s",
    stats: {
      manaCost: 34,
      cooldown: 6.0,
      damage: 64,
      radius: 3.8,
      range: 38.0,
      pvpBaseDamage: 48,
      pvpCooldownMs: 6000
    },
    storyUnlock: {
      chapter: 4,
      requirement: "Defeat Summit Obsidian Brute on Frostpeak Mountains",
      description: "Unlocks in Story Chapter 4 before storming the Fortified City."
    },
    survivalUnlockLevel: 1
  },
  heal: {
    id: "heal",
    category: "spell",
    label: "Healing",
    shortLabel: "Heal",
    hotkey: "8",
    colorHex: 0x58f59a,
    summary: "HEAL +38 HP • MANA 28 • CD 7.0s",
    stats: {
      manaCost: 28,
      cooldown: 7.0,
      healAmount: 38,
      pvpCooldownMs: 7000
    },
    storyUnlock: {
      chapter: 1,
      requirement: "Starter arcana",
      description: "Available from the start in Chapter 1."
    },
    survivalUnlockLevel: 1
  },
  shield: {
    id: "shield",
    category: "spell",
    label: "Arcane Shield",
    shortLabel: "Shield",
    hotkey: "9",
    colorHex: 0x5cb8ff,
    summary: "WARD -60% DMG • 5.5s • MANA 25 • CD 8.0s",
    stats: {
      manaCost: 25,
      cooldown: 8.0,
      duration: 5.5,
      damageReduction: 0.6,
      pvpCooldownMs: 8000
    },
    storyUnlock: {
      chapter: 3,
      requirement: "Complete Relics of Three Lands (Chapter 2)",
      description: "Unlocks in Story Chapter 3 at the Iron Forge."
    },
    survivalUnlockLevel: 1
  },
  dash: {
    id: "dash",
    category: "spell",
    label: "Wind Dash",
    shortLabel: "Dash",
    hotkey: "0",
    colorHex: 0xc2fff0,
    summary: "SPD 26 • INVULN 0.36s • MANA 16 • CD 2.8s",
    stats: {
      manaCost: 16,
      cooldown: 2.8,
      dashSpeed: 26.0,
      duration: 0.36,
      pvpCooldownMs: 2800
    },
    storyUnlock: {
      chapter: 2,
      requirement: "Defeat 2 Ruins enemies in Chapter 1",
      description: "Unlocks in Story Chapter 2 alongside the Chestnut Warhorse."
    },
    survivalUnlockLevel: 1
  }
};

export const VEHICLE_CATALOG = {
  horse: {
    id: "horse",
    category: "vehicle",
    label: "Chestnut Warhorse",
    summary: "SPD 8.2 / 16.5 Gallop • JUMP 11.2 • Whistle [V]",
    stats: {
      radius: 0.72,
      height: 2.0,
      walkSpeed: 8.2,
      gallopSpeed: 16.5,
      jumpSpeed: 11.2,
      whistleSpeed: 12.0,
      gallopStaminaDrain: 11,
      cameraDistBoost: 2.4,
      cameraHeightBoost: 0.25,
      gallopFov: 66,
      maxServerSpeed: 24
    },
    storyUnlock: {
      chapter: 2,
      requirement: "Defeat 2 Ruins enemies in Chapter 1",
      description: "Unlocks in Story Chapter 2 alongside the Ancient Bow."
    },
    survivalUnlockLevel: 1
  },
  chariot: {
    id: "chariot",
    category: "vehicle",
    label: "Two-Horse Chariot",
    summary: "SPD 12.5 / 19.5 Charge • Wide Turns • 360° Archery",
    stats: {
      cruiseSpeed: 12.5,
      chargeSpeed: 19.5,
      reverseSpeed: 4.5,
      accel: 14.0,
      brake: 22.0,
      drag: 8.5,
      turnRate: 1.05,
      chargeStaminaDrain: 13,
      cameraDistBoost: 3.8,
      cameraHeightBoost: 0.45,
      maxServerSpeed: 25
    },
    storyUnlock: {
      chapter: 3,
      requirement: "Complete Relics of Three Lands (Chapter 2)",
      description: "Unlocks in Story Chapter 3 at the Iron Forge."
    },
    survivalUnlockLevel: 1
  },
  bird: {
    id: "bird",
    category: "vehicle",
    label: "Flying Wooden Bird",
    summary: "SPD 15.0 / 22.0 Boost • ALT 46 • Crystal Fuel 100",
    stats: {
      radius: 0.85,
      height: 1.5,
      maxFuel: 100,
      crystalRefuel: 35,
      crystalRespawn: 24,
      cruiseSpeed: 15.0,
      boostSpeed: 22.0,
      slowSpeed: 7.5,
      climbSpeed: 8.5,
      glideSink: 1.35,
      emptySink: 3.8,
      descendSpeed: 9.0,
      climbFuelDrain: 10.5,
      glideFuelDrain: 2.2,
      turnRate: 1.85,
      maxAltitude: 46.0,
      cameraDistBoost: 3.3,
      cameraHeightBoost: 0.28,
      maxServerSpeed: 30
    },
    storyUnlock: {
      chapter: 4,
      requirement: "Defeat Summit Obsidian Brute on Frostpeak Mountains",
      description: "Unlocks in Story Chapter 4 for aerial flight over the Citadel."
    },
    survivalUnlockLevel: 1
  },
  camel: {
    id: "camel",
    category: "vehicle",
    label: "Desert Camel",
    summary: "SPD 7.4 / 14.5 Stride • +35% Desert Speed • Half Stamina Drain",
    stats: {
      radius: 0.78,
      height: 2.25,
      walkSpeed: 7.4,
      sprintSpeed: 14.5,
      desertSpeedMult: 1.35,
      jumpSpeed: 8.8,
      turnRate: 6.5,
      staminaDrain: 5.5,
      cameraDistBoost: 2.6,
      cameraHeightBoost: 0.55,
      maxServerSpeed: 24
    },
    storyUnlock: {
      chapter: 2,
      requirement: "Defeat 2 Ruins enemies in Chapter 1",
      description: "Unlocks in Story Chapter 2 for crossing the Scorched Desert."
    },
    survivalUnlockLevel: 1
  },
  elephant: {
    id: "elephant",
    category: "vehicle",
    label: "War Elephant",
    summary: "SPD 5.6 / 11.8 Charge • Tramples Foes (48 DMG) • [Space] Stomp",
    stats: {
      radius: 1.42,
      height: 3.4,
      walkSpeed: 5.6,
      chargeSpeed: 11.8,
      reverseSpeed: 3.2,
      accel: 10.0,
      brake: 16.0,
      drag: 7.0,
      turnRate: 2.2,
      staminaDrain: 14.0,
      trampleDamage: 48,
      stompDamage: 52,
      stompRadius: 5.0,
      stompCooldown: 2.4,
      stompStamina: 22,
      cameraDistBoost: 4.4,
      cameraHeightBoost: 1.45,
      maxServerSpeed: 18
    },
    storyUnlock: {
      chapter: 3,
      requirement: "Complete Relics of Three Lands (Chapter 2)",
      description: "Unlocks in Story Chapter 3 to trample Fortress defenders."
    },
    survivalUnlockLevel: 1
  }
};

export const CATALOG_UPGRADE_RECIPES = {
  2: { wood: 2, ore: 2, crystal: 0, core: 0, dmgMult: 1.25, reachMult: 1.04, speedMult: 0.94, stamMult: 0.90 },
  3: { wood: 0, ore: 3, crystal: 2, core: 0, dmgMult: 1.55, reachMult: 1.10, speedMult: 0.88, stamMult: 0.82 },
  4: { wood: 0, ore: 0, crystal: 3, core: 2, dmgMult: 1.90, reachMult: 1.16, speedMult: 0.82, stamMult: 0.74 }
};

export const SPELL_UPGRADE_RECIPES = {
  2: { wood: 1, ore: 1, crystal: 2, core: 0, powerMult: 1.25, cooldownMult: 0.92, manaMult: 0.92 },
  3: { wood: 0, ore: 2, crystal: 3, core: 1, powerMult: 1.55, cooldownMult: 0.84, manaMult: 0.84 },
  4: { wood: 0, ore: 1, crystal: 4, core: 2, powerMult: 1.90, cooldownMult: 0.76, manaMult: 0.76 }
};

export const GAME_CATALOG = {
  weapons: WEAPON_CATALOG,
  spells: SPELL_CATALOG,
  vehicles: VEHICLE_CATALOG,
  upgrades: CATALOG_UPGRADE_RECIPES,
  spellUpgrades: SPELL_UPGRADE_RECIPES
};

export const VALID_WEAPON_IDS = Object.keys(WEAPON_CATALOG);
export const VALID_SPELL_IDS = Object.keys(SPELL_CATALOG);
export const VALID_VEHICLE_IDS = Object.keys(VEHICLE_CATALOG);

export function getCatalogEntry(category, id) {
  if (category === "weapon") return WEAPON_CATALOG[id] || null;
  if (category === "spell") return SPELL_CATALOG[id] || null;
  if (category === "vehicle" || category === "mount") return VEHICLE_CATALOG[id] || null;
  return null;
}

export function getSpellUpgradeMults(level) {
  const lvl = Math.max(1, Math.min(4, Math.floor(Number(level) || 1)));
  if (lvl <= 1) return { powerMult: 1.0, cooldownMult: 1.0, manaMult: 1.0 };
  return SPELL_UPGRADE_RECIPES[lvl] || { powerMult: 1.0, cooldownMult: 1.0, manaMult: 1.0 };
}

export function getScaledSpellStats(spellId, level) {
  const entry = SPELL_CATALOG[spellId];
  if (!entry || !entry.stats) return null;
  const s = entry.stats;
  const m = getSpellUpgradeMults(level);
  const lvl = Math.max(1, Math.min(4, Math.floor(Number(level) || 1)));
  return {
    id: spellId,
    level: lvl,
    manaCost: Math.max(4, Math.round(s.manaCost * m.manaMult)),
    cooldown: Number((s.cooldown * m.cooldownMult).toFixed(2)),
    cooldownMs: Math.round((s.pvpCooldownMs || s.cooldown * 1000) * m.cooldownMult),
    damage: s.damage ? Math.round(s.damage * m.powerMult) : 0,
    pvpDamage: s.pvpBaseDamage ? Math.round(s.pvpBaseDamage * m.powerMult) : 0,
    healAmount: s.healAmount ? Math.round(s.healAmount * m.powerMult) : 0,
    freezeDuration: s.freezeDuration ? Number((s.freezeDuration * (1 + (lvl - 1) * 0.16)).toFixed(2)) : 0,
    duration: s.duration ? Number((s.duration * (1 + (lvl - 1) * 0.18)).toFixed(2)) : 0,
    damageReduction: s.damageReduction ? Math.min(0.82, Number((s.damageReduction + (lvl - 1) * 0.06).toFixed(2))) : 0,
    dashSpeed: s.dashSpeed ? Number((s.dashSpeed * (1 + (lvl - 1) * 0.08)).toFixed(2)) : 0,
    radius: s.radius ? Number((s.radius * (1 + (lvl - 1) * 0.08)).toFixed(2)) : 0,
    range: s.range || 0,
    speed: s.speed || 0,
    gravity: s.gravity || 0
  };
}

export function computeSurvivalLevel(params) {
  const p = params || {};
  const days = Math.max(0, Number(p.daysSurvived) || 0);
  const nightKills = Math.max(0, Number(p.nightKills) || 0);
  const enemiesDefeated = Math.max(0, Number(p.enemiesDefeated) || 0);
  const savedLevel = Math.max(1, Math.floor(Number(p.savedLevel) || 1));
  const earned = 1 + Math.floor((days * 2 + nightKills + Math.floor(enemiesDefeated / 3)) / 3);
  return Math.min(99, Math.max(savedLevel, earned));
}

export function resolveOwnedCatalogItems(ctx) {
  const opts = ctx || {};
  const mode = opts.mode === "survival" ? "survival" : "story";
  const chapter = Math.max(1, Math.min(5, Math.floor(Number(opts.storyChapter) || 1)));
  const survivalLevel = Math.max(1, Math.floor(Number(opts.survivalLevel) || 1));

  // Preserve any valid legacy unlocks already persisted on an existing MongoDB save
  const legacyWeapons = new Set(Array.isArray(opts.legacyWeapons) ? opts.legacyWeapons : []);
  const legacySpells = new Set(Array.isArray(opts.legacySpells) ? opts.legacySpells : []);
  const legacyVehicles = new Set(Array.isArray(opts.legacyVehicles) ? opts.legacyVehicles : []);

  const weapons = [];
  for (let i = 0; i < VALID_WEAPON_IDS.length; i++) {
    const id = VALID_WEAPON_IDS[i];
    const item = WEAPON_CATALOG[id];
    const unlocked = mode === "survival"
      ? (survivalLevel >= item.survivalUnlockLevel || legacyWeapons.has(id))
      : (chapter >= item.storyUnlock.chapter || legacyWeapons.has(id));
    if (unlocked) weapons.push(id);
  }
  if (weapons.length === 0 && WEAPON_CATALOG.sword) weapons.push("sword");

  const spells = [];
  for (let i = 0; i < VALID_SPELL_IDS.length; i++) {
    const id = VALID_SPELL_IDS[i];
    const item = SPELL_CATALOG[id];
    const unlocked = mode === "survival"
      ? (survivalLevel >= item.survivalUnlockLevel || legacySpells.has(id))
      : (chapter >= item.storyUnlock.chapter || legacySpells.has(id));
    if (unlocked) spells.push(id);
  }

  const vehicles = [];
  for (let i = 0; i < VALID_VEHICLE_IDS.length; i++) {
    const id = VALID_VEHICLE_IDS[i];
    const item = VEHICLE_CATALOG[id];
    const unlocked = mode === "survival"
      ? (survivalLevel >= item.survivalUnlockLevel || legacyVehicles.has(id))
      : (chapter >= item.storyUnlock.chapter || legacyVehicles.has(id));
    if (unlocked) vehicles.push(id);
  }

  return { weapons, spells, vehicles };
}
