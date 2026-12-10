// ============================================================================
// HIDDEN RELICS CATALOG & DISCOVERY RULES (/client/js/hiddenRelics.js)
// Single source of truth (shared by Client & Server) for:
//   - 10 Hidden Weapons (stronger than normal weapons, lore + special effect)
//   - 8 Hidden Spells (stronger than normal spells, lore + special effect)
//   - Server-verifiable Secret Discovery rules (breakable walls, ordered
//     torches, night bosses, map fragments -> hidden gates, 3-key chest).
// ============================================================================

export const HIDDEN_WEAPONS = {
  dawnbreaker_blade: {
    id: "dawnbreaker_blade",
    category: "hidden_weapon",
    label: "Solstice Dawnblade",
    baseStyle: "sword",
    colorHex: 0xffd24d,
    summary: "DMG 42/78 • Solar Burn AoE (+18)",
    stats: {
      lightMult: 2.1,
      heavyMult: 1.74,
      reachBonus: 0.35,
      speedMult: 0.9,
      effectType: "solar_burn",
      effectDesc: "Solar Burn: Heavy slashes erupt in golden fire (+18 AoE burst)."
    },
    lore: "Tempered during Aethelgard's Longest Solstice before Malakor sealed the Citadel. Its bronze edge remembers the first dawn.",
    hint: "Shatter the Cracked Ruin Wall in the Sunken Cellar southwest of the Courtyard (-64, 52)."
  },
  glacial_halberd: {
    id: "glacial_halberd",
    category: "hidden_weapon",
    label: "Rime-Cleaver Halberd",
    baseStyle: "spear",
    colorHex: 0x70f4ff,
    summary: "DMG 44/68/88 • Freezes Foes (2.2s)",
    stats: {
      lightMult: 1.7,
      heavyMult: 1.88,
      reachBonus: 0.45,
      speedMult: 0.92,
      effectType: "permafrost_edge",
      effectDesc: "Permafrost Edge: Heavy sweeps encase struck foes in solid glacier ice (2.2s)."
    },
    lore: "Honed from translucent Frostpeak glacier glass by ancient watchmen who guarded the northern passes in silence.",
    hint: "Break the Cracked Glacier Wall hidden inside Frostveil Ice Fortress."
  },
  sunfire_spear: {
    id: "sunfire_spear",
    category: "hidden_weapon",
    label: "Helios Lance",
    baseStyle: "spear",
    colorHex: 0xff9a38,
    summary: "DMG 46/64/95 • Thrown Sunflare (+28 AoE)",
    stats: {
      lightMult: 1.77,
      heavyMult: 1.78,
      reachBonus: 0.55,
      speedMult: 0.9,
      effectType: "sunflare_pierce",
      effectDesc: "Sunflare Piercer: Every thrust & impact radiates blinding solar sparks (+28 bonus burst)."
    },
    lore: "Carried by the Sun-Heralds of the Old Kingdom to ignite temple beacons from twenty paces away.",
    hint: "Light the 4 Courtyard Sun-Torches at (86, -44) in Dawn-to-Dusk order (East -> North -> West -> South)."
  },
  dune_scimitar: {
    id: "dune_scimitar",
    category: "hidden_weapon",
    label: "Sirocco Twin-Fangs",
    baseStyle: "dualswords",
    colorHex: 0xf4c852,
    summary: "DMG 28-44/68 • Restores +8 Stamina/Hit",
    stats: {
      lightMult: 1.82,
      heavyMult: 1.79,
      reachBonus: 0.3,
      speedMult: 0.86,
      effectType: "whirlwind_siphon",
      effectDesc: "Whirlwind Siphon: Attacks siphon +8 Stamina back into your stride."
    },
    lore: "Curved kopis blades etched with desert wind-scripts that sing as they part sandstorms.",
    hint: "Light the 4 Scorched Desert Obelisk Torches at (148, 124) in order (North -> East -> South -> West)."
  },
  lunar_katana: {
    id: "lunar_katana",
    category: "hidden_weapon",
    label: "Crescent Moonblade",
    baseStyle: "sword",
    colorHex: 0xb8a8ff,
    summary: "DMG 46/84 • Extended 6m Crescent Wave",
    stats: {
      lightMult: 2.3,
      heavyMult: 1.86,
      reachBonus: 1.6,
      speedMult: 0.88,
      effectType: "moon_crescent",
      effectDesc: "Moonlight Wave: Every swing cuts through distant foes with a 6m silver shock-arc."
    },
    lore: "Forged from pale star-iron quenched only under midnight pools beside Moonlight Temple.",
    hint: "Defeat the Night-Only Boss Vaelen, Pale Moon Stalker at (-158, -118) after dusk."
  },
  tempest_waraxe: {
    id: "tempest_waraxe",
    category: "hidden_weapon",
    label: "Storm-Caller Cleaver",
    baseStyle: "axe",
    colorHex: 0x70d6ff,
    summary: "DMG 52/92 • Chain Lightning Arc (+26)",
    stats: {
      lightMult: 1.74,
      heavyMult: 1.65,
      reachBonus: 0.35,
      speedMult: 0.9,
      effectType: "chain_thunder",
      effectDesc: "Chain Thunder: Armor Sunder arcs storm lightning (+26 DMG) to up to 2 nearby foes."
    },
    lore: "A bearded bronze cleaver magnetized by sky-storms above the Silverflow cliffs.",
    hint: "Defeat the Night-Only Boss Onyx-Maw Dread Construct at (164, 34) under night skies."
  },
  abyssal_trident: {
    id: "abyssal_trident",
    category: "hidden_weapon",
    label: "Tide-Caller Trident",
    baseStyle: "spear",
    colorHex: 0x45f5e6,
    summary: "DMG 45/72/92 • Lifesteal +6 HP/Hit",
    stats: {
      lightMult: 1.74,
      heavyMult: 2.0,
      reachBonus: 0.5,
      speedMult: 0.9,
      effectType: "tidal_drain",
      effectDesc: "Tidal Drain: Strikes surge with healing water (+6 HP restored per hit)."
    },
    lore: "Wrested from the drowned crown-vaults beneath Silverflow, humming with endless river tides.",
    hint: "Find the Torn Sea-Chart in Flooded Temple to reveal & clear the Hidden Abyssal Gate."
  },
  pyre_greathammer: {
    id: "pyre_greathammer",
    category: "hidden_weapon",
    label: "Caldera World-Maul",
    baseStyle: "hammer",
    colorHex: 0xff6228,
    summary: "DMG 58/104 • 6m Volcanic Slam (+24)",
    stats: {
      lightMult: 1.62,
      heavyMult: 1.68,
      reachBonus: 1.6,
      speedMult: 0.9,
      effectType: "volcanic_slam",
      effectDesc: "Volcanic Eruption: Seismic Slam triggers a 6m molten detonation (+24 bonus DMG)."
    },
    lore: "An oversized kiln-hammer cooled once in a century—still glowing white-hot inside its brass rune grooves.",
    hint: "Recover the Charred Spire Map in Fire Forge to reveal & clear the Hidden Ember-Star Gate."
  },
  astral_twinblades: {
    id: "astral_twinblades",
    category: "hidden_weapon",
    label: "Sovereign Rift-Fangs",
    baseStyle: "dualswords",
    colorHex: 0x5ef7ea,
    summary: "DMG 32-48/76 • +5 Mana/Hit & Rift Crit",
    stats: {
      lightMult: 2.05,
      heavyMult: 2.0,
      reachBonus: 0.4,
      speedMult: 0.82,
      effectType: "aether_siphon",
      effectDesc: "Aether Echo: Restores +5 Mana per blow with amplified rift-spark strikes."
    },
    lore: "Twin bronze daggers bound with intact Mason-King Aether-Cores, unlocked only when three dungeon seals unite.",
    hint: "Collect the 3 Vault Keys across Stone Crypt, Silk-Web Hollow, and Flooded Temple to open the Tri-Key Chest at (0, 74)."
  },
  skyborne_longbow: {
    id: "skyborne_longbow",
    category: "hidden_weapon",
    label: "Zephyr Star-Bow",
    baseStyle: "bow",
    colorHex: 0xffe46b,
    summary: "DMG 42 (84 HS) • High-Speed & Free Arrows",
    stats: {
      lightMult: 1.9,
      heavyMult: 1.9,
      reachBonus: 0,
      speedMult: 0.78,
      effectType: "star_arrows",
      effectDesc: "Weightless Star-Arrows: Consumes 0 arrows, shoots 56-speed flat arcs with +15 headshot shock splash."
    },
    lore: "Carved from lightning-struck mountain cedar strung with celestial silver thread.",
    hint: "Claim the Sky Spire Secret Pedestal on the high northern island of Sunspire Sky Ruins."
  }
};

export const HIDDEN_SPELLS = {
  crimson_nova: {
    id: "crimson_nova",
    category: "hidden_spell",
    label: "Crimson Sepulcher Nova",
    colorHex: 0xff405a,
    summary: "DMG 78 AoE • +12 HP Drain • MANA 30 • CD 4.0s",
    stats: { manaCost: 30, cooldown: 4.0, damage: 78, radius: 7.5, healAmount: 12 },
    lore: "An ancient funerary incantation that turns crypt-fire outward while knitting the caster's wounds.",
    hint: "Break the Cracked West Ossuary Wall inside Ashen Stone Crypt."
  },
  solar_lance: {
    id: "solar_lance",
    category: "hidden_spell",
    label: "Sunbeam Javelin",
    colorHex: 0xffd54f,
    summary: "DMG 92 Line • 30m Beam • MANA 26 • CD 3.2s",
    stats: { manaCost: 26, cooldown: 3.2, damage: 92, range: 30.0, radius: 3.2 },
    lore: "Concentrates noon sunlight into a searing brass lance capable of piercing ranks of stone guardians.",
    hint: "Solve the Courtyard Sun-Torch Order Puzzle at (86, -44)."
  },
  sand_vortex: {
    id: "sand_vortex",
    category: "hidden_spell",
    label: "Shifting Sirocco",
    colorHex: 0xf2b84b,
    summary: "DMG 68 AoE • Pull & Slow • MANA 24 • CD 4.2s",
    stats: { manaCost: 24, cooldown: 4.2, damage: 68, radius: 7.2, freezeDuration: 2.2 },
    lore: "Summons the whispering desert whirlwind sealed beneath Sandstone Obelisks millennia ago.",
    hint: "Solve the Scorched Desert Torch Sequence Puzzle at (148, 124)."
  },
  moonfall_barrage: {
    id: "moonfall_barrage",
    category: "hidden_spell",
    label: "Starlight Barrage",
    colorHex: 0xaeb8ff,
    summary: "DMG 3x36 (108) • Tri-Burst • MANA 32 • CD 4.5s",
    stats: { manaCost: 32, cooldown: 4.5, damage: 36, burstCount: 3, radius: 4.5, speed: 32 },
    lore: "Calls three falling crescents of cold moonlight that hunt enemies across moonlit battlefields.",
    hint: "Defeat Night-Only Boss Vaelen, Pale Moon Stalker at (-158, -118)."
  },
  tidal_surge: {
    id: "tidal_surge",
    category: "hidden_spell",
    label: "Abyssal Maelstrom",
    colorHex: 0x45f5e6,
    summary: "DMG 84 AoE • +25 Stamina • MANA 28 • CD 4.0s",
    stats: { manaCost: 28, cooldown: 4.0, damage: 84, radius: 7.5, staminaRestore: 25 },
    lore: "A surging river-spirit crest that slams surrounding foes back and refreshes weary limbs.",
    hint: "Clear the Hidden Abyssal Vault revealed by the Torn Sea-Chart."
  },
  meteor_rain: {
    id: "meteor_rain",
    category: "hidden_spell",
    label: "Ashen Meteorfall",
    colorHex: 0xff6b24,
    summary: "DMG 115 AoE • 6.5m Blast • MANA 38 • CD 5.5s",
    stats: { manaCost: 38, cooldown: 5.5, damage: 115, radius: 6.5, range: 36 },
    lore: "Tears glowing furnace stones from the upper vault to crash upon fortified battlements.",
    hint: "Clear the Hidden Ember-Star Sanctum revealed by the Charred Spire Map."
  },
  void_singularity: {
    id: "void_singularity",
    category: "hidden_spell",
    label: "Aether Vortex",
    colorHex: 0xc05cff,
    summary: "DMG 105 AoE • Pulls Foes In • MANA 36 • CD 5.0s",
    stats: { manaCost: 36, cooldown: 5.0, damage: 105, radius: 8.5, range: 28 },
    lore: "Compresses shattered Rift seals into a brief gravity well before detonating in arcane light.",
    hint: "Unlock the Tri-Key Sovereign Chest at (0, 74) using keys from Stone Crypt, Spider Cave & Flooded Temple."
  },
  chronos_ward: {
    id: "chronos_ward",
    category: "hidden_spell",
    label: "Astral Time-Ward",
    colorHex: 0xffe066,
    summary: "+55 HP • -80% DMG (6.5s) • MANA 30 • CD 7.5s",
    stats: { manaCost: 30, cooldown: 7.5, healAmount: 55, duration: 6.5, damageReduction: 0.8 },
    lore: "The Mason-Kings' supreme preservation weave—mending mortal flesh inside suspended time.",
    hint: "Claim the Sanctum Seal Chest inside Umbral Shadow Realm or Floor 5 of Sovereign Boss Tower."
  }
};

export const VALID_HIDDEN_WEAPON_IDS = Object.keys(HIDDEN_WEAPONS);
export const VALID_HIDDEN_SPELL_IDS = Object.keys(HIDDEN_SPELLS);

export const SECRET_DISCOVERY_RULES = {
  wall_sunken_cellar: {
    id: "wall_sunken_cellar",
    kind: "breakable_wall",
    title: "Sunken Cellar Cracked Wall",
    location: { scope: "overworld", x: -64, z: 52, radius: 14 },
    weapons: ["dawnbreaker_blade"],
    spells: []
  },
  wall_crypt_ossuary: {
    id: "wall_crypt_ossuary",
    kind: "breakable_wall",
    title: "Ashen Crypt West Cracked Wall",
    location: { scope: "stone_crypt", x: -12, z: 0, radius: 18 },
    weapons: [],
    spells: ["crimson_nova"]
  },
  wall_ice_vault: {
    id: "wall_ice_vault",
    kind: "breakable_wall",
    title: "Ice Fortress Cracked Glacier Wall",
    location: { scope: "ice_fortress", x: 14, z: -4, radius: 18 },
    weapons: ["glacial_halberd"],
    spells: []
  },
  torch_courtyard_sun: {
    id: "torch_courtyard_sun",
    kind: "torch_order",
    title: "Courtyard Sun-Torch Ring",
    location: { scope: "overworld", x: 86, z: -44, radius: 16 },
    expectedOrder: ["E", "N", "W", "S"],
    weapons: ["sunfire_spear"],
    spells: ["solar_lance"]
  },
  torch_desert_obelisk: {
    id: "torch_desert_obelisk",
    kind: "torch_order",
    title: "Desert Obelisk Torch Ring",
    location: { scope: "overworld", x: 148, z: 124, radius: 16 },
    expectedOrder: ["N", "E", "S", "W"],
    weapons: ["dune_scimitar"],
    spells: ["sand_vortex"]
  },
  night_boss_vaelen: {
    id: "night_boss_vaelen",
    kind: "night_boss",
    title: "Vaelen, Pale Moon Stalker",
    location: { scope: "overworld", x: -158, z: -118, radius: 42 },
    weapons: ["lunar_katana"],
    spells: ["moonfall_barrage"]
  },
  night_boss_onyxmaw: {
    id: "night_boss_onyxmaw",
    kind: "night_boss",
    title: "Onyx-Maw Dread Construct",
    location: { scope: "overworld", x: 164, z: 34, radius: 42 },
    weapons: ["tempest_waraxe"],
    spells: []
  },
  map_sea_chart: {
    id: "map_sea_chart",
    kind: "map_fragment",
    fragmentId: "sea_chart",
    title: "Torn Sea-Chart Fragment",
    location: { scope: "flooded_temple", x: 0, z: -14, radius: 22 },
    revealsGateId: "hidden_abyssal_vault",
    weapons: [],
    spells: []
  },
  hidden_abyssal_vault: {
    id: "hidden_abyssal_vault",
    kind: "hidden_gate_clear",
    requiresFragment: "sea_chart",
    title: "Hidden Abyssal Vault Clear",
    gatePos: { x: 192, z: -162 },
    weapons: ["abyssal_trident"],
    spells: ["tidal_surge"]
  },
  map_charred_spire: {
    id: "map_charred_spire",
    kind: "map_fragment",
    fragmentId: "charred_spire",
    title: "Charred Spire Map Fragment",
    location: { scope: "fire_forge", x: 0, z: -18, radius: 24 },
    revealsGateId: "hidden_ember_sanctum",
    weapons: [],
    spells: []
  },
  hidden_ember_sanctum: {
    id: "hidden_ember_sanctum",
    kind: "hidden_gate_clear",
    requiresFragment: "charred_spire",
    title: "Hidden Ember-Star Sanctum Clear",
    gatePos: { x: -198, z: -142 },
    weapons: ["pyre_greathammer"],
    spells: ["meteor_rain"]
  },
  trikey_crypt: {
    id: "trikey_crypt",
    kind: "tri_key",
    keyId: "crypt_tri_key",
    title: "Vault Key I (Stone Crypt)",
    location: { scope: "stone_crypt", x: 10, z: -14, radius: 24 },
    weapons: [],
    spells: []
  },
  trikey_spider: {
    id: "trikey_spider",
    kind: "tri_key",
    keyId: "spider_tri_key",
    title: "Vault Key II (Silk-Web Hollow)",
    location: { scope: "spider_cave", x: -10, z: -16, radius: 24 },
    weapons: [],
    spells: []
  },
  trikey_flood: {
    id: "trikey_flood",
    kind: "tri_key",
    keyId: "flood_tri_key",
    title: "Vault Key III (Flooded Temple)",
    location: { scope: "flooded_temple", x: 0, z: -16, radius: 24 },
    weapons: [],
    spells: []
  },
  trikey_sovereign_chest: {
    id: "trikey_sovereign_chest",
    kind: "tri_chest",
    requiredKeys: ["crypt_tri_key", "spider_tri_key", "flood_tri_key"],
    title: "Tri-Key Sovereign Chest",
    location: { scope: "overworld", x: 0, z: 74, radius: 14 },
    weapons: ["astral_twinblades"],
    spells: ["void_singularity"]
  },
  sky_spire_pedestal: {
    id: "sky_spire_pedestal",
    kind: "dungeon_secret",
    title: "Sky Spire Secret Pedestal",
    location: { scope: "sky_ruins", x: 0, z: -22, radius: 28 },
    weapons: ["skyborne_longbow"],
    spells: []
  },
  shadow_seal_chest: {
    id: "shadow_seal_chest",
    kind: "dungeon_secret",
    title: "Sanctum Seal Vault",
    location: { scope: "shadow_realm", x: 0, z: -22, radius: 28 },
    weapons: [],
    spells: ["chronos_ward"]
  }
};

export function getHiddenRelicEntry(id) {
  return HIDDEN_WEAPONS[id] || HIDDEN_SPELLS[id] || null;
}

export function getHiddenCollectionSummary(discoveredObj) {
  const disc = discoveredObj || {};
  const foundW = new Set(Array.isArray(disc.weapons) ? disc.weapons : []);
  const foundS = new Set(Array.isArray(disc.spells) ? disc.spells : []);

  const weapons = VALID_HIDDEN_WEAPON_IDS.map(function (id) {
    const entry = HIDDEN_WEAPONS[id];
    const unlocked = foundW.has(id);
    return {
      id: id,
      discovered: unlocked,
      label: unlocked ? entry.label : "???",
      summary: unlocked ? entry.summary : "??? (Secret Weapon)",
      effectDesc: unlocked ? entry.stats.effectDesc : "Effect unknown until discovered.",
      lore: unlocked ? entry.lore : "???",
      hint: unlocked ? ("Discovered • " + entry.hint) : "Clue: " + entry.hint,
      baseStyle: entry.baseStyle,
      colorHex: entry.colorHex
    };
  });

  const spells = VALID_HIDDEN_SPELL_IDS.map(function (id) {
    const entry = HIDDEN_SPELLS[id];
    const unlocked = foundS.has(id);
    return {
      id: id,
      discovered: unlocked,
      label: unlocked ? entry.label : "???",
      summary: unlocked ? entry.summary : "??? (Secret Spell)",
      lore: unlocked ? entry.lore : "???",
      hint: unlocked ? ("Discovered • " + entry.hint) : "Clue: " + entry.hint,
      colorHex: entry.colorHex
    };
  });

  return {
    weapons: weapons,
    spells: spells,
    foundCount: foundW.size + foundS.size,
    totalCount: VALID_HIDDEN_WEAPON_IDS.length + VALID_HIDDEN_SPELL_IDS.length
  };
}
