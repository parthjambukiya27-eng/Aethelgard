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
    tutorial: {
      controls: "[Left-Click / J] Light Slash • [E] Heavy Cleave • [Right-Click / F] Shield Block",
      tip: "Your sole starting gear in Story Mode. Block frontal blows or Dodge Roll [C] while learning enemy attacks."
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
      requirement: "Defeat 2 Courtyard raiders in Chapter 1",
      description: "Unlocks after completing Chapter 1 (Courtyard Raiders)."
    },
    tutorial: {
      controls: "[2] Equip Bow • Hold [Right-Click] Aim • [Q] Crystal Sight • [Left-Click / J] Fire",
      tip: "Arrows drop with gravity — aim slightly above distant targets and shoot heads for 2x damage!"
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
      chapter: 9,
      requirement: "Defeat Moonlight Warden at Moonlight Temple (Chapter 8)",
      description: "Unlocks after clearing Story Chapter 8."
    },
    tutorial: {
      controls: "[3] Equip Spear • [J] Thrust • [E] 220° Sweep • Hold [Right-Click / F] Throw",
      tip: "Longest melee reach in your arsenal! Retrieve thrown spears at the glowing cyan ground beacon."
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
      chapter: 12,
      requirement: "Defeat Summit Obsidian Brute on Frostpeak Mountains (Chapter 11)",
      description: "Unlocks after clearing Story Chapter 11 before the Citadel Siege."
    },
    tutorial: {
      controls: "[4] Equip Dual Swords • Tap [J] 3-Hit Combo • [E / F] 360° Spin Attack",
      tip: "Blistering 0.24s combo swings — overwhelm Malakor's elite Citadel guards up close!"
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
      chapter: 5,
      requirement: "Deliver 3 Ancient Ore to Blacksmith Bram (Chapter 4)",
      description: "Unlocks after clearing Story Chapter 4 at the Iron Forge."
    },
    tutorial: {
      controls: "Hold [Tab] Weapon Wheel -> Battle Axe • [J] Cleave • [E / F] Armor Sunder",
      tip: "Heavy bearded axe: Armor Sunder (56 DMG) shatters shields and staggers armored guardians."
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
      chapter: 8,
      requirement: "Defeat Hollow Boneguard near Shadow Hollow (Chapter 7)",
      description: "Unlocks after clearing Story Chapter 7."
    },
    tutorial: {
      controls: "Hold [Tab] Weapon Wheel -> War Hammer • [J] Crush • [E / F] Seismic Slam AoE",
      tip: "Seismic Slam slams a 4.4-unit shockwave into the earth (62 DMG), sending groups flying."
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
      chapter: 4,
      requirement: "Inspect Crystal Grotto Stele & defeat Grotto Flame Guardian (Chapter 3)",
      description: "Unlocks after clearing Story Chapter 3."
    },
    tutorial: {
      controls: "[5] Select Fireball • [X] Cast AoE Fire Orb (42 DMG, 22 Mana, 2.2s CD)",
      tip: "Blasts a 3.4-unit fiery explosion on impact — upgrade spells Lv.1-4 inside Journal [I]!"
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
      chapter: 5,
      isFreeBonus: true,
      requirement: "Free low-level frost rune gifted by Blacksmith Bram (Chapter 4)",
      description: "Unlocks free alongside the Battle Axe after Story Chapter 4."
    },
    tutorial: {
      controls: "[6] Select Ice Freeze • [X] Cast Frost Nova (22 DMG + 3.5s Freeze, 24 Mana)",
      tip: "Low-level utility magic gifted free at the Forge — locks fast enemies in solid ice!"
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
      chapter: 13,
      requirement: "Defeat Malakor, Iron Sovereign inside Fortified City (Chapter 12)",
      description: "Unlocks upon conquering Story Chapter 12 (Final Boss)."
    },
    tutorial: {
      controls: "[7] Select Lightning Strike • Aim • [X] Call Sky Bolt (64 DMG, 34 Mana)",
      tip: "Calls a thunderbolt from the sky onto the targeted area. Reign supreme in Epilogue Free Roam!"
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
      chapter: 2,
      isFreeBonus: true,
      requirement: "Free low-level healing magic earned after clearing Chapter 1",
      description: "Unlocks free alongside the Ancient Bow after Story Chapter 1."
    },
    tutorial: {
      controls: "[8] Select Healing • [X] Restore +38 HP (28 Mana, 7.0s CD)",
      tip: "Introduces your blue Mana Bar! Cast whenever wounded in the wilds; Mana regenerates passively."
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
      chapter: 9,
      isFreeBonus: true,
      requirement: "Lunar ward granted alongside Ancient Spear (Chapter 8)",
      description: "Unlocks after clearing Story Chapter 8."
    },
    tutorial: {
      controls: "[9] Select Arcane Shield • [X] Activate (-60% Incoming DMG for 5.5s)",
      tip: "Wraps your hero in a rune dome that cuts melee, arrow, and magic damage taken."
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
      chapter: 7,
      requirement: "Defeat Forest Shadow Stalker in Whispering Forest (Chapter 6)",
      description: "Unlocks after clearing Story Chapter 6."
    },
    tutorial: {
      controls: "[0] Select Wind Dash • [X] Cast Forward Burst (16 Mana, 2.8s CD)",
      tip: "Propel forward on foot with brief invulnerability frames to slip past heavy boss swings."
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
      chapter: 3,
      requirement: "Complete Elder Rowan's Timber quest in Sunlit Village (Chapter 2)",
      description: "Unlocks after clearing Story Chapter 2."
    },
    tutorial: {
      controls: "[G] Mount/Dismount • [Shift] Gallop • [Space] Jump • [V] Whistle",
      tip: "Gallops at 16.5 speed across Aethelgard, supports horseback combat, and answers [V] Whistle anywhere."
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
      chapter: 10,
      requirement: "Defeat Gate Shadow Stalker & secure Northern Aqueduct (Chapter 9)",
      description: "Unlocks after clearing Story Chapter 9."
    },
    tutorial: {
      controls: "[G] Board/Dismount • [W/S] Drive • [A/D] Wide Turn • [Shift] Charge • [2] Shoot",
      tip: "High-speed war cart with sweeping turns — loose Bow arrows 360° while rolling forward!"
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
      chapter: 12,
      requirement: "Defeat Summit Obsidian Brute atop Frostpeak Mountains (Chapter 11)",
      description: "Unlocks after clearing Story Chapter 11 for aerial flight over the Citadel."
    },
    tutorial: {
      controls: "[G] Mount • [Space] Take Off & Climb • Release Glide • [Shift] Boost • [C] Descend",
      tip: "Refuel at glowing cyan Fuel Crystals (+35) to soar over city walls and fire arrows from the sky!"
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
      chapter: 6,
      requirement: "Defeat Desert Obsidian Brute & aid Scholar Tariq (Chapter 5)",
      description: "Unlocks after clearing Story Chapter 5."
    },
    tutorial: {
      controls: "[G] Mount/Dismount • [Shift] Desert Stride (+35% on Sand) • [Space] Jump",
      tip: "Pacing gait uses half Warhorse stamina drain and gains +35% speed across Scorched Desert dunes!"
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
      chapter: 11,
      requirement: "Defeat Sun Temple Colossus east of Riverford (Chapter 10)",
      description: "Unlocks after clearing Story Chapter 10."
    },
    tutorial: {
      controls: "[G] Mount Howdah • [W/S] March • [A/D] Steer • [Shift] Trample • [Space] Earth Stomp",
      tip: "Heavy siege beast: [Shift] tramples foes (48 DMG) and [Space] triggers a 52 DMG Earth Stomp AoE!"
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

// Dynamic Story Progression Templates — auto-adapts whenever items are added or removed
export const STORY_CHAPTER_TEMPLATES = {
  1: {
    eyebrow: "CHAPTER 1 — AWAKENING",
    title: "Shadows Over Courtyard",
    region: "Ancient Courtyard",
    requirementLabel: "Defeat 2 Courtyard raiders",
    kind: "quest",
    npcHint: "Speak with Hunter Lyra [T] at (-5.5, -6.5) or clear 2 Courtyard guards.",
    goldReward: 75,
    extraNote: "+10 Arrows, +1 Ancient Ore"
  },
  2: {
    eyebrow: "CHAPTER 2 — TIMBER & STEEDS",
    title: "Aid for Sunlit Village",
    region: "Sunlit Village (SW)",
    requirementLabel: "Collect 3 Sun Wood & complete Elder Rowan's quest",
    kind: "quest",
    npcHint: "Speak with Elder Rowan [T] at Sunlit Village (-91.5, 84.5).",
    goldReward: 100,
    extraNote: "+2 Sun Wood (Free Builder Gift)"
  },
  3: {
    eyebrow: "CHAPTER 3 — EMBER OF THE GROTTO",
    title: "Secrets Beneath the Roots",
    region: "Crystal Grotto Cave (NW)",
    requirementLabel: "Inspect Crystal Grotto Stele or defeat cavern/ruins threat",
    kind: "boss",
    bossKey: "grotto_guardian",
    npcHint: "Venture northwest to Crystal Grotto Cave (-195, -179).",
    goldReward: 120,
    extraNote: "Mana Conduit Awakened"
  },
  4: {
    eyebrow: "CHAPTER 4 — IRON OF THE FORGE",
    title: "Master Bram's Tempering",
    region: "Sunlit Village / Peaks",
    requirementLabel: "Collect 3 Ancient Ore & speak with Blacksmith Bram",
    kind: "quest",
    npcHint: "Deliver Ancient Ore to Blacksmith Bram [T] at (-102.5, 81.5).",
    goldReward: 140,
    extraNote: "+1 Guardian Core"
  },
  5: {
    eyebrow: "CHAPTER 5 — DUNES OF THE SOVEREIGN",
    title: "Trial of the Scorched Desert",
    region: "Scorched Desert (SE)",
    requirementLabel: "Defeat Desert Obsidian Brute",
    kind: "boss",
    bossKey: "desert_brute",
    npcHint: "Battle the brute near the Grand Pyramid & Oasis (105, 85).",
    goldReward: 160,
    extraNote: "+2 Desert Crystals"
  },
  6: {
    eyebrow: "CHAPTER 6 — CURSE OF THE CANOPY",
    title: "Shadows in Whispering Forest",
    region: "Whispering Forest (NW)",
    requirementLabel: "Defeat Forest Shadow Stalker",
    kind: "boss",
    bossKey: "forest_stalker",
    npcHint: "Hunt the Forest Shadow Stalker near (-96, -78).",
    goldReward: 175,
    extraNote: "Full Health & Mana"
  },
  7: {
    eyebrow: "CHAPTER 7 — HOLLOW OF IRON",
    title: "Frontier Watch at Highwatch",
    region: "Highwatch & Shadow Hollow (W)",
    requirementLabel: "Defeat 8 total foes or clear Frontier Guardian",
    kind: "boss",
    bossKey: "hollow_warden",
    npcHint: "Report to Ranger Astrid (-251, 168) or purge Shadow Hollow.",
    goldReward: 190,
    extraNote: "+2 Ancient Ore"
  },
  8: {
    eyebrow: "CHAPTER 8 — SANCTUM OF THE MOON",
    title: "Trials of Moonlight Temple",
    region: "Moonlight Temple (Deep NW)",
    requirementLabel: "Inspect Moonlight Temple or defeat 10 total foes",
    kind: "boss",
    bossKey: "moonlight_warden",
    npcHint: "Visit Moonlight Temple (-255, -210) in the deep northwest.",
    goldReward: 210,
    extraNote: "+1 Guardian Core"
  },
  9: {
    eyebrow: "CHAPTER 9 — ROAD OF THE CHARIOTEER",
    title: "Breach the Outer Gate",
    region: "Fortified City Gatehouse (N)",
    requirementLabel: "Defeat Gate Shadow Stalker",
    kind: "boss",
    bossKey: "gate_stalker",
    npcHint: "Clear the Gate Shadow Stalker guarding (-18, -114).",
    goldReward: 230,
    extraNote: "+10 Arrows"
  },
  10: {
    eyebrow: "CHAPTER 10 — COLOSSUS OF THE SUN",
    title: "Eastern River & Temple",
    region: "Riverford & Sun Temple (E/SE)",
    requirementLabel: "Speak with Ferryman Corin or defeat 12 total foes",
    kind: "boss",
    bossKey: "sun_colossus",
    npcHint: "Cross Silverflow Bridge to Riverford (220, 18) & Sun Temple.",
    goldReward: 260,
    extraNote: "+2 Guardian Cores"
  },
  11: {
    eyebrow: "CHAPTER 11 — ASCENT OF FROSTPEAK",
    title: "Wings Above the Glacier",
    region: "Frostpeak Mountains (NE)",
    requirementLabel: "Defeat Summit Obsidian Brute",
    kind: "boss",
    bossKey: "mountain_brute",
    npcHint: "Climb northeast to Frostpeak Summit (114, -96).",
    goldReward: 290,
    extraNote: "Full Bird Fuel"
  },
  12: {
    eyebrow: "CHAPTER 12 — THE IRON SOVEREIGN",
    title: "Fall of Malakor",
    region: "Fortified City Keep (N)",
    requirementLabel: "Defeat Malakor, Iron Sovereign",
    kind: "boss",
    bossKey: "malakor",
    isFinale: true,
    npcHint: "Storm the Citadel Keep at (0, -135) & defeat Malakor!",
    goldReward: 400,
    extraNote: "All Relics & Epilogue Restored"
  }
};

export function getAllCatalogItems() {
  const out = [];
  Object.values(WEAPON_CATALOG).forEach((entry) => out.push(entry));
  Object.values(SPELL_CATALOG).forEach((entry) => out.push(entry));
  Object.values(VEHICLE_CATALOG).forEach((entry) => out.push(entry));
  return out;
}

export function getStoryItemsUnlockedAt(targetChapter) {
  const ch = Math.max(1, Math.floor(Number(targetChapter) || 1));
  return getAllCatalogItems().filter((entry) => {
    const unlockCh = entry && entry.storyUnlock ? Number(entry.storyUnlock.chapter) : 1;
    return unlockCh === ch;
  });
}

export function getStoryChapterBounds(extraMaxChapter) {
  let maxUnlockChapter = 2;
  const items = getAllCatalogItems();
  for (let i = 0; i < items.length; i++) {
    const uc = Number(items[i] && items[i].storyUnlock && items[i].storyUnlock.chapter) || 1;
    if (uc > maxUnlockChapter) maxUnlockChapter = uc;
  }
  const tplNums = Object.keys(STORY_CHAPTER_TEMPLATES).map(Number).filter(Number.isFinite);
  const highestTpl = tplNums.length ? Math.max(...tplNums) : 1;
  const minEnd = Math.max(highestTpl + 1, maxUnlockChapter, Number(extraMaxChapter) || 1);
  // Epilogue chapter starts immediately after the final playable chapter
  const epilogueChapter = Math.max(maxUnlockChapter, highestTpl + 1, minEnd);
  const finalPlayableChapter = Math.max(1, epilogueChapter - 1);
  return {
    starterChapter: 1,
    maxUnlockChapter,
    finalPlayableChapter,
    epilogueChapter
  };
}

export function getDynamicStoryPlan() {
  const bounds = getStoryChapterBounds();
  const chapters = {};
  for (let ch = 1; ch <= bounds.finalPlayableChapter; ch++) {
    const tpl = STORY_CHAPTER_TEMPLATES[ch] || null;
    const rewardItems = getStoryItemsUnlockedAt(ch + 1);
    const primaryRewards = rewardItems.filter((item) => !(item.storyUnlock && item.storyUnlock.isFreeBonus));
    const bonusRewards = rewardItems.filter((item) => Boolean(item.storyUnlock && item.storyUnlock.isFreeBonus));
    const unlockSummary = rewardItems.length
      ? rewardItems.map((it) => it.label + (it.storyUnlock && it.storyUnlock.isFreeBonus ? " (Free)" : "")).join(" + ")
      : "Gold & Relic Milestone";

    chapters[ch] = {
      chapter: ch,
      eyebrow: tpl ? tpl.eyebrow : `CHAPTER ${ch} — EXPEDITION`,
      title: tpl ? tpl.title : (primaryRewards[0] ? `Relic of ${primaryRewards[0].label}` : `Trail Milestone ${ch}`),
      region: tpl ? tpl.region : "Aethelgard Realm",
      requirementLabel: tpl ? tpl.requirementLabel : `Defeat ${ch + 2} enemies or complete frontier quest`,
      kind: tpl ? tpl.kind : "quest",
      bossKey: tpl ? tpl.bossKey || null : null,
      isFinale: tpl ? Boolean(tpl.isFinale) : (ch === bounds.finalPlayableChapter),
      npcHint: tpl ? tpl.npcHint : "Explore nearby landmarks and defeat regional threats.",
      goldReward: tpl ? tpl.goldReward : 100 + ch * 20,
      extraNote: tpl ? tpl.extraNote : "",
      rewardItems,
      primaryRewards,
      bonusRewards,
      unlockSummary
    };
  }
  return { bounds, chapters };
}

export function resolveOwnedCatalogItems(ctx) {
  const opts = ctx || {};
  const mode = opts.mode === "survival" ? "survival" : "story";
  const maxChapter = getStoryChapterBounds().epilogueChapter;
  const chapter = Math.max(1, Math.min(maxChapter, Math.floor(Number(opts.storyChapter) || 1)));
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
