// ============================================================================
// STORY, COLLECTABLES, VILLAGERS, QUESTS, UPGRADES, MENUS, GFX & SAVE/LOAD
// ============================================================================
import { CONFIG, MATERIAL_INFO, WEAPON_STATS, WEAPON_UPGRADE_RECIPES, GRAPHICS_PRESETS } from "./config.js";
import { SPELL_CATALOG, SPELL_UPGRADE_RECIPES, VALID_WEAPON_IDS, VALID_SPELL_IDS, getSpellUpgradeMults, getCatalogEntry } from "./catalog.js";
import { gameState, refs, addCollectedMaterial, STORY_CHAPTERS, QUEST_DEFINITIONS, refreshDynamicStoryChapters, DEFAULT_SETTINGS } from "./state.js";
import { SoundFX, MusicEngine } from "./audio.js";
import { getTerrainHeight, getRegionAt, updateDayNight, advanceTimeOfDay, updateWorldStreaming, updateSunShadow, addCylinderCollider } from "./world.js";
import { spawnImpactSparks, showCombatToast, clearFloatingDamages } from "./effects.js";
import { setActiveWeapon, restartGame, getWeaponUpgradeMults, updateWeaponVisualGlow } from "./player.js";
import { setActiveSpell } from "./magic.js";
import { turnToward } from "./enemies.js";
import { hudRefs, toggleHelpDrawer } from "./ui.js";
import { authSession, setCloudSavePresence, updateSaveButtonsAvailability } from "./authClient.js";
import { apiUrl, getFetchCredentials } from "./apiConfig.js";
import {
  registerModeHooks,
  playCutscene,
  updateStoryProgression,
  getBossKeyForEnemy,
  rebuildCampStructures,
  clearCampStructures,
  toggleSurvivalModal,
  syncLocalCatalogOwnership,
  isWeaponUnlocked,
  isSpellUnlocked,
  startOnboardingTutorial
} from "./modes.js";
import { toggleFastTravelModal } from "./wildlife.js";
import { ensureOathState, resetOathState, getOathXpForNextRank, getPlayerLevel, getMaxActiveAllies, getAllyLevelStats, getAllyXpForNextLevel, MAX_ALLY_LEVEL, getOathDamageMult, getOathRegenMult, ECHO_CATALOG, toggleEchoInLoadout } from "./oath.js";
import { getHiddenCollectionSummary } from "./hiddenRelics.js";
import { ensureDiscoveryState, loadDiscoveriesFromServer, equipHiddenWeapon, equipHiddenSpell } from "./secrets.js";
import { ensureDungeonLog, getDungeonLogSummary } from "./dungeons.js";

export function updateMainStory() {
  updateStoryProgression();
}

export function createCollectables() {
  const spots = [
    // Sun Wood (Whispering Forest, Village outskirts & Courtyard)
    { type: "wood", x: -72, z: 62 },
    { type: "wood", x: -86, z: 54 },
    { type: "wood", x: -78, z: -56 },
    { type: "wood", x: -94, z: -66 },
    { type: "wood", x: -116, z: -74 },
    { type: "wood", x: -124, z: -96 },
    { type: "wood", x: -18, z: 10 },
    { type: "wood", x: -24, z: -10 },

    // Ancient Ore (Mountains, Fortified City & Ruins)
    { type: "ore", x: 10, z: -12 },
    { type: "ore", x: -15, z: -6 },
    { type: "ore", x: 86, z: -72 },
    { type: "ore", x: 102, z: -94 },
    { type: "ore", x: 118, z: -96 },
    { type: "ore", x: 134, z: -112 },
    { type: "ore", x: -26, z: -114 },
    { type: "ore", x: 26, z: -124 },

    // Desert Crystals (Scorched Desert & Oasis)
    { type: "crystal", x: 68, z: 58 },
    { type: "crystal", x: 88, z: 72 },
    { type: "crystal", x: 104, z: 82 },
    { type: "crystal", x: 115, z: 82 },
    { type: "crystal", x: 130, z: 92 },
    { type: "crystal", x: 98, z: 112 },
    { type: "crystal", x: 138, z: 68 },
    { type: "crystal", x: 28, z: 18 },

    // Guardian Cores (Shrines, Peaks, Caves & Temples)
    { type: "core", x: -105, z: -90 },
    { type: "core", x: 120, z: -100 },
    { type: "core", x: 0, z: -138 },
    { type: "core", x: 115, z: 108 },
    // Outer Caves, Temples & Towns
    { type: "ore", x: -195, z: -179 },
    { type: "crystal", x: -193, z: -181 },
    { type: "ore", x: 205, z: -185 },
    { type: "core", x: -260, z: 221 },
    { type: "crystal", x: 255, z: 185 },
    { type: "crystal", x: -255, z: -200 },
    { type: "ore", x: 265, z: -245 },
    { type: "wood", x: -242, z: 175 },
    { type: "wood", x: 232, z: 14 }
  ];

  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb87435, emissive: 0x4f2a08, emissiveIntensity: 0.45, roughness: 0.65 });
  const oreMat = new THREE.MeshStandardMaterial({ color: 0xa4c8e0, emissive: 0x265a7a, emissiveIntensity: 0.55, metalness: 0.65, roughness: 0.3 });
  const crystalMat = new THREE.MeshStandardMaterial({ color: 0x6ef7ff, emissive: 0x1fc4e8, emissiveIntensity: 0.95, roughness: 0.2 });
  const coreMat = new THREE.MeshStandardMaterial({ color: 0xff6e38, emissive: 0xd9300c, emissiveIntensity: 1.0, roughness: 0.25 });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffe49c, side: THREE.DoubleSide, transparent: true, opacity: 0.65 });

  spots.forEach(function (sp, idx) {
    const baseY = getTerrainHeight(sp.x, sp.z) + 0.85;
    const group = new THREE.Group();
    group.position.set(sp.x, baseY, sp.z);

    let mesh;
    if (sp.type === "wood") {
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.72, 7), woodMat);
      mesh.rotation.z = Math.PI / 3;
    } else if (sp.type === "ore") {
      mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), oreMat);
    } else if (sp.type === "crystal") {
      mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), crystalMat);
      mesh.scale.set(0.8, 1.35, 0.8);
    } else {
      mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 1), coreMat);
    }
    mesh.castShadow = true;
    group.add(mesh);

    const halo = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.56, 16), ringMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = -0.35;
    group.add(halo);

    refs.scene.add(group);
    refs.collectables.push({
      type: sp.type,
      group: group,
      mesh: mesh,
      baseY: baseY,
      phase: idx * 0.65,
      active: true,
      respawnTimer: 0
    });
  });
}

export function resetCollectables() {
  for (let i = 0; i < refs.collectables.length; i++) {
    refs.collectables[i].active = true;
    refs.collectables[i].respawnTimer = 0;
    refs.collectables[i].group.visible = true;
  }
}

export function updateCollectables(dt) {
  if (!refs.playerGroup) return;
  const pPos = refs.playerGroup.position;
  const drawSq = CONFIG.crystalDrawRadius * CONFIG.crystalDrawRadius;

  for (let i = 0; i < refs.collectables.length; i++) {
    const item = refs.collectables[i];
    if (!item.active) {
      item.respawnTimer -= dt;
      if (item.respawnTimer <= 0) {
        item.active = true;
      } else {
        continue;
      }
    }

    const dx = pPos.x - item.group.position.x;
    const dz = pPos.z - item.group.position.z;
    const distSq = dx * dx + dz * dz;
    if (distSq > drawSq) {
      if (item.group.visible) item.group.visible = false;
      continue;
    }
    if (!item.group.visible) item.group.visible = true;

    item.phase += dt * 2.3;
    item.group.position.y = item.baseY + Math.sin(item.phase) * 0.22;
    item.mesh.rotation.y += dt * 1.5;

    if (!gameState.isDead && distSq <= 6.25 && Math.abs((pPos.y + 0.9) - item.group.position.y) <= 2.5) {
      item.active = false;
      item.respawnTimer = 35;
      item.group.visible = false;
      addCollectedMaterial(item.type, 1);
      if (refs.mp && refs.mp.onMaterialCollect) refs.mp.onMaterialCollect();
      const info = MATERIAL_INFO[item.type];
      SoundFX.pickup(item.type === "crystal" || item.type === "core");
      spawnImpactSparks(item.group.position, info.hex, 12);
      showCombatToast("+1 " + info.name + "!", 1.2);
      if (gameState.inventoryOpen) renderInventoryModal();
    }
  }
}

export function createVillagers() {
  const specs = [
    {
      id: "lyra",
      name: "Hunter Lyra",
      role: "Ruins Scout",
      x: -5.5,
      z: -6.5,
      yaw: 0.4,
      cloakColor: 0x2e6644,
      tunicColor: 0x5c4832,
      hatColor: 0x3b2a1c,
      questId: "q3",
      greeting: "Watch your step north of the archway! Ancient Guardians and Archers patrol these ruins.",
      activeLine: "Defeat 2 enemies in the ruins or nearby lands, then come back to claim your reward.",
      doneLine: "The roads are safer thanks to you. Visit Sunlit Village to the southwest or Fortified City north!"
    },
    {
      id: "rowan",
      name: "Elder Rowan",
      role: "Village Elder",
      x: -91.5,
      z: 84.5,
      yaw: -0.9,
      cloakColor: 0x6e4228,
      tunicColor: 0xc2b293,
      hatColor: 0x4a3121,
      questId: "q1",
      greeting: "Welcome to Sunlit Village, traveler! Storms damaged our timber beams and we need sturdy Sun Wood.",
      activeLine: "You can find glowing Sun Wood bundles at the edge of Whispering Forest or around our village.",
      doneLine: "Our cottages are strong again! Speak with Blacksmith Bram across the well if you want stronger weapons."
    },
    {
      id: "bram",
      name: "Blacksmith Bram",
      role: "Master Forge",
      x: -102.5,
      z: 81.5,
      yaw: 1.2,
      cloakColor: 0x4d342a,
      tunicColor: 0x3a3d42,
      hatColor: 0x292524,
      questId: "q2",
      canForge: true,
      greeting: "Ha! A warrior with ancient steel! Bring me Ancient Ore and I can temper any weapon you carry.",
      activeLine: "Ancient Ore gleams blue-silver in Frostpeak Mountains (NE) and near Fortified City (N).",
      doneLine: "Fine ore! Open Upgrades anytime with [I] or right here to forge your blades up to Lv. 4."
    },
    {
      id: "mira",
      name: "Herbalist Mira",
      role: "Village Healer",
      x: -83.5,
      z: 94.5,
      yaw: -1.6,
      cloakColor: 0x3f7556,
      tunicColor: 0xe0d2b6,
      hatColor: 0x735634,
      questId: null,
      canHeal: true,
      greeting: "Night falls gently over Aethelgard, and stars rise above the valley. Let me tend your wounds if you are hurt!",
      activeLine: "",
      doneLine: ""
    },
    {
      id: "tariq",
      name: "Scholar Tariq",
      role: "Desert Explorer",
      x: 79.5,
      z: 71.0,
      yaw: 0.7,
      cloakColor: 0xc9963e,
      tunicColor: 0xf2e4c4,
      hatColor: 0x8f3424,
      questId: "q4",
      greeting: "This Desert Oasis shields us from the dunes, yet energy still hums inside the Desert Crystals nearby.",
      activeLine: "Gather 3 Desert Crystals scattered around the Pyramid and Oasis, and I will share our fuel reserves.",
      doneLine: "Fascinating! Those crystals fuel both your Wooden Bird and high-tier weapon tempering."
    },
    {
      id: "sera",
      name: "Captain Sera",
      role: "City Guard",
      x: 5.5,
      z: -112.5,
      yaw: -0.2,
      cloakColor: 0x8c2424,
      tunicColor: 0x707580,
      hatColor: 0xc79d42,
      questId: "q5",
      greeting: "You made it through the Gatehouse! A rogue Citadel Captain and Mountain Guardian threaten our borders.",
      activeLine: "Defeat 5 total enemies across the realm and bring me 1 Guardian Core as proof of victory.",
      doneLine: "You are a true champion of Aethelgard! Save your progress anytime with [P]."
    },
    {
      id: "corin",
      name: "Ferryman Corin",
      role: "Riverford Guide",
      x: 220.0,
      z: 18.0,
      yaw: -1.1,
      cloakColor: 0x265f82,
      tunicColor: 0xd4c3a3,
      hatColor: 0x453123,
      questId: null,
      canHeal: true,
      greeting: "Welcome to Riverford Town, where Silverflow and Frostmelt Rivers meet! Take the east bridge to the Grand Sun Temple, or use the Waystone [N] to travel fast.",
      activeLine: "",
      doneLine: ""
    },
    {
      id: "astrid",
      name: "Ranger Astrid",
      role: "Highwatch Scout",
      x: -251.0,
      z: 168.0,
      yaw: 0.9,
      cloakColor: 0x5c3621,
      tunicColor: 0x3b593f,
      hatColor: 0x26211c,
      questId: null,
      canHeal: true,
      greeting: "Highwatch guards the western frontier. Watch for Shadow Hollow cave to the south and Crystal Grotto north past the woods — wildlife thrives here!",
      activeLine: "",
      doneLine: ""
    },
    // 6 Ancient Lore & Relic Tablets inside Caves & Temples
    {
      id: "lore_crystal_grotto",
      name: "Crystal Grotto Stele",
      role: "Cavern Lore Tablet",
      isLoreTablet: true,
      rewardMat: "crystal",
      x: -195,
      z: -179,
      yaw: 0.65,
      cloakColor: 0x3b4d54,
      tunicColor: 0x566066,
      hatColor: 0x2fd4e8,
      questId: null,
      greeting: "Inscription: 'Beneath the northern roots, rivers of starlight hardened into sky-stone. Travelers who carry crystal warmth may soar above iron walls.'",
      activeLine: "",
      doneLine: "Relic claimed! The carved runes hum softly in the cavern."
    },
    {
      id: "lore_frostpeak_cavern",
      name: "Frostpeak Vein Tablet",
      role: "Alpine Lore Tablet",
      isLoreTablet: true,
      rewardMat: "ore",
      x: 205,
      z: -184,
      yaw: -0.5,
      cloakColor: 0x4b535e,
      tunicColor: 0x676f7a,
      hatColor: 0x99d9f2,
      questId: null,
      greeting: "Inscription: 'Long before Malakor forged his war-mauls, mountain smiths tempered folded iron in glacier meltwater from Frostmelt River.'",
      activeLine: "",
      doneLine: "Relic claimed! Ancient smithing marks gleam along the stone."
    },
    {
      id: "lore_shadow_hollow",
      name: "Shadow Hollow Ledger",
      role: "Frontier Lore Tablet",
      isLoreTablet: true,
      rewardMat: "core",
      x: -260,
      z: 221,
      yaw: 0.1,
      cloakColor: 0x4d3c30,
      tunicColor: 0x5c4b3f,
      hatColor: 0xffa630,
      questId: null,
      greeting: "Inscription: 'When dusk settles over the timberlands, ancient constructs wake hungrier than at noon. Build stone hearths and palisades before nightfall.'",
      activeLine: "",
      doneLine: "Relic claimed! Ember light warms the cavern floor."
    },
    {
      id: "lore_sun_temple",
      name: "Sun Temple Ziggurat Altar",
      role: "Sacred Chronicle",
      isLoreTablet: true,
      rewardMat: "crystal",
      x: 255,
      z: 192,
      yaw: 0,
      cloakColor: 0xc29542,
      tunicColor: 0xd6b06d,
      hatColor: 0xffd56b,
      questId: null,
      greeting: "Inscription: 'Step by step the ziggurat rises toward noon. Five regions shared one crown of bronze and gold until pride walled off the north.'",
      activeLine: "",
      doneLine: "Relic claimed! Sunlight warms the sandstone reliefs."
    },
    {
      id: "lore_moon_temple",
      name: "Moonlight Sanctuary Stele",
      role: "Sacred Chronicle",
      isLoreTablet: true,
      rewardMat: "wood",
      x: -255,
      z: -213,
      yaw: 0,
      cloakColor: 0x8f3f2d,
      tunicColor: 0x6b7760,
      hatColor: 0x70f7ff,
      questId: null,
      greeting: "Inscription: 'Tapered cedar pillars uphold the canopy. Drink not from stagnant shadow, but follow Silverflow eastward to trade and peace.'",
      activeLine: "",
      doneLine: "Relic claimed! Ripples shimmer softly in the moon pool."
    },
    {
      id: "lore_sky_temple",
      name: "Skywatch Sanctuary Stele",
      role: "Sacred Chronicle",
      isLoreTablet: true,
      rewardMat: "ore",
      x: 265,
      z: -258,
      yaw: 0,
      cloakColor: 0x525a66,
      tunicColor: 0x76808f,
      hatColor: 0xdbf0ff,
      questId: null,
      greeting: "Inscription: 'From the eastern heights, wings of carved cedar and brass first lifted above Frostmelt bridge. Look upon the valley and remember.'",
      activeLine: "",
      doneLine: "Relic claimed! Mountain wind sings through the stone colonnade."
    }
  ];

  specs.forEach(function (sp) {
    const group = new THREE.Group();
    const y = getTerrainHeight(sp.x, sp.z);
    group.position.set(sp.x, y, sp.z);
    group.rotation.y = sp.yaw;

    const tunicMat = new THREE.MeshLambertMaterial({ color: sp.tunicColor });
    const cloakMat = new THREE.MeshLambertMaterial({ color: sp.cloakColor });
    const hatMat = new THREE.MeshLambertMaterial({ color: sp.hatColor });
    const skinMat = new THREE.MeshLambertMaterial({ color: 0xe6be9a });
    const bronzeTrimMat = new THREE.MeshLambertMaterial({ color: 0xc99c42 });
    const beaconMat = new THREE.MeshStandardMaterial({
      color: sp.isLoreTablet ? sp.hatColor : 0xffd86b,
      emissive: sp.isLoreTablet ? sp.hatColor : 0xd99b1e,
      emissiveIntensity: 0.9,
      roughness: 0.3
    });

    let indicator;
    if (sp.isLoreTablet) {
      // Carved stone lore stele inside caves & temples
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 0.7), cloakMat);
      plinth.position.y = 0.175;
      plinth.castShadow = true;
      group.add(plinth);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.45, 0.32), tunicMat);
      slab.position.y = 1.05;
      slab.castShadow = true;
      group.add(slab);
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.18, 0.38), bronzeTrimMat);
      crest.position.y = 1.82;
      group.add(crest);
      indicator = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), beaconMat);
      indicator.position.y = 2.3;
      group.add(indicator);
      refs.scene.add(group);
      addCylinderCollider(sp.x, sp.z, 0.65, y - 0.3, y + 2.0);
    } else {
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.78, 0.34), tunicMat);
      torso.position.y = 1.05;
      torso.castShadow = true;
      group.add(torso);

      const cloak = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.84, 0.12), cloakMat);
      cloak.position.set(0, 1.0, -0.18);
      cloak.castShadow = true;
      group.add(cloak);

      [-0.14, 0.14].forEach(function (lx) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.68, 0.2), hatMat);
        leg.position.set(lx, 0.34, 0);
        leg.castShadow = true;
        group.add(leg);
      });

      [-0.38, 0.38].forEach(function (ax) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.16), tunicMat);
        arm.position.set(ax, 1.06, 0);
        arm.castShadow = true;
        group.add(arm);
      });

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.36), skinMat);
      head.position.y = 1.65;
      head.castShadow = true;
      group.add(head);

      const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.18, 8), hatMat);
      hat.position.y = 1.88;
      group.add(hat);

      // Regional & role-specific ancient clothing accents
      if (sp.id === "tariq") {
        // Desert keffiyeh headcloth & headband
        const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.24), cloakMat);
        wrap.position.set(0, 1.66, -0.12);
        group.add(wrap);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 8), bronzeTrimMat);
        band.position.y = 1.81;
        group.add(band);
      } else if (sp.id === "sera") {
        // Crested bronze helm & chest cuirass trim
        const crest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.38), cloakMat);
        crest.position.y = 2.04;
        group.add(crest);
        const cuirass = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.32, 0.38), bronzeTrimMat);
        cuirass.position.y = 1.24;
        group.add(cuirass);
      } else if (sp.id === "bram") {
        // Blacksmith leather forge apron
        const apron = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.85, 0.06), hatMat);
        apron.position.set(0, 0.88, 0.18);
        group.add(apron);
      } else if (sp.id === "rowan") {
        // Elder draped himation shawl
        const shawl = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.4), cloakMat);
        shawl.position.y = 1.38;
        shawl.rotation.z = 0.16;
        group.add(shawl);
      } else if (sp.id === "lyra" || sp.id === "astrid") {
        // Scout back quiver
        const quiv = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.5, 6), hatMat);
        quiv.position.set(-0.14, 1.25, -0.24);
        quiv.rotation.z = -0.35;
        group.add(quiv);
      } else if (sp.id === "corin") {
        // Riverford ferryman wide sash
        const sash = new THREE.Mesh(new THREE.BoxGeometry(0.59, 0.14, 0.37), cloakMat);
        sash.position.y = 0.78;
        group.add(sash);
      }

      indicator = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), beaconMat);
      indicator.position.y = 2.35;
      group.add(indicator);

      refs.scene.add(group);
      addCylinderCollider(sp.x, sp.z, 0.45, y - 0.5, y + 2.1);
    }

    refs.villagers.push({
      id: sp.id,
      name: sp.name,
      role: sp.role,
      isLoreTablet: Boolean(sp.isLoreTablet),
      rewardMat: sp.rewardMat || null,
      questId: sp.questId,
      canForge: Boolean(sp.canForge),
      canHeal: Boolean(sp.canHeal),
      greeting: sp.greeting,
      activeLine: sp.activeLine,
      doneLine: sp.doneLine,
      group: group,
      indicator: indicator,
      beaconMat: beaconMat,
      phase: Math.random() * Math.PI * 2
    });
  });
}

export function getQuestById(qid) {
  for (let i = 0; i < QUEST_DEFINITIONS.length; i++) {
    if (QUEST_DEFINITIONS[i].id === qid) return QUEST_DEFINITIONS[i];
  }
  return null;
}

export function isQuestReadyToComplete(q) {
  return q && gameState.quests[q.id] === "active" && q.checkProgress() >= q.target;
}

export function updateVillagers(dt) {
  if (!refs.playerGroup) return;
  const pPos = refs.playerGroup.position;
  const drawSq = CONFIG.propDrawRadius * CONFIG.propDrawRadius;

  for (let i = 0; i < refs.villagers.length; i++) {
    const v = refs.villagers[i];
    const dx = pPos.x - v.group.position.x;
    const dz = pPos.z - v.group.position.z;
    const distSq = dx * dx + dz * dz;

    if (distSq > drawSq) {
      if (v.group.visible) v.group.visible = false;
      continue;
    }
    if (!v.group.visible) v.group.visible = true;

    v.phase += dt * 2.5;
    v.indicator.position.y = 2.35 + Math.sin(v.phase) * 0.1;
    v.indicator.rotation.y += dt * 1.6;

    // Color-code indicator: Lore Tablets vs Quest Villagers
    if (v.isLoreTablet) {
      const claimed = Array.isArray(gameState.claimedShrines) && gameState.claimedShrines.indexOf(v.id) !== -1;
      if (claimed) {
        v.beaconMat.color.setHex(0x6a8099);
        v.beaconMat.emissive.setHex(0x1c2838);
        v.indicator.scale.setScalar(0.55);
      } else {
        v.beaconMat.color.setHex(0x66f5ff);
        v.beaconMat.emissive.setHex(0x1ea8c7);
        v.indicator.scale.setScalar(1.15);
      }
    } else {
      const q = v.questId ? getQuestById(v.questId) : null;
      const st = q ? gameState.quests[q.id] : "none";
      if (isQuestReadyToComplete(q)) {
        v.beaconMat.color.setHex(0x6eff9e);
        v.beaconMat.emissive.setHex(0x28b85a);
        v.indicator.scale.setScalar(1.25);
      } else if (st === "available") {
        v.beaconMat.color.setHex(0xffd86b);
        v.beaconMat.emissive.setHex(0xd99b1e);
        v.indicator.scale.setScalar(1.05);
      } else if (st === "active") {
        v.beaconMat.color.setHex(0x74e5ff);
        v.beaconMat.emissive.setHex(0x1f8fb0);
        v.indicator.scale.setScalar(0.85);
      } else {
        v.beaconMat.color.setHex(0xa8e6a3);
        v.beaconMat.emissive.setHex(0x3a6e38);
        v.indicator.scale.setScalar(0.65);
      }
    }

    if (!v.isLoreTablet && distSq < 36) {
      turnToward(v.group, pPos.x, pPos.z, 5, dt);
    }
  }
}

export function getNearestVillager() {
  if (!refs.playerGroup || gameState.inDungeon) return null;
  let best = null;
  let bestDist = 4.2;
  for (let i = 0; i < refs.villagers.length; i++) {
    const v = refs.villagers[i];
    const d = Math.hypot(
      refs.playerGroup.position.x - v.group.position.x,
      refs.playerGroup.position.z - v.group.position.z
    );
    const dy = Math.abs(refs.playerGroup.position.y - v.group.position.y);
    if (d <= bestDist && dy <= 3.0) {
      bestDist = d;
      best = v;
    }
  }
  return best;
}

export function tryTalkToNearestVillager() {
  const npc = getNearestVillager();
  if (!npc) return;
  openDialogue(npc);
}

export function releasePointerLockForUI() {
  if (document.pointerLockElement && document.exitPointerLock) {
    try {
      document.exitPointerLock();
    } catch (_) {}
  }
}

export function openDialogue(npc) {
  gameState.activeDialogueNpc = npc;
  gameState.isAiming = false;
  gameState.isBlocking = false;
  releasePointerLockForUI();
  renderDialogueBox();
}

export function closeDialogue() {
  gameState.activeDialogueNpc = null;
  if (hudRefs.dialogueBox) hudRefs.dialogueBox.classList.add("hidden");
}

export function renderDialogueBox() {
  const npc = gameState.activeDialogueNpc;
  if (!npc || !hudRefs.dialogueBox) return;

  hudRefs.dialogueBox.classList.remove("hidden");
  if (hudRefs.dlgSpeaker) hudRefs.dlgSpeaker.textContent = npc.name;
  if (hudRefs.dlgRole) hudRefs.dlgRole.textContent = npc.role;

  if (npc.isLoreTablet) {
    const claimed = Array.isArray(gameState.claimedShrines) && gameState.claimedShrines.indexOf(npc.id) !== -1;
    const rewardMat = npc.rewardMat || "crystal";
    if (hudRefs.dlgText) {
      hudRefs.dlgText.textContent = claimed ? npc.doneLine : npc.greeting;
    }
    if (!claimed && hudRefs.dlgQuestBox) {
      hudRefs.dlgQuestBox.classList.remove("hidden");
      if (hudRefs.dlgQuestTitle) hudRefs.dlgQuestTitle.textContent = "Ancient Lore & Shrine Relic";
      if (hudRefs.dlgQuestDesc) {
        hudRefs.dlgQuestDesc.textContent = "Shrine Offering • Reward: +60 Gold & +2 " + rewardMat.toUpperCase();
      }
    } else if (hudRefs.dlgQuestBox) {
      hudRefs.dlgQuestBox.classList.add("hidden");
    }
    if (hudRefs.dlgActionBtn) {
      if (!claimed) {
        hudRefs.dlgActionBtn.textContent = "Claim Shrine Relic (+60g, +2 Materials) [T]";
        hudRefs.dlgActionBtn.classList.remove("hidden");
      } else {
        hudRefs.dlgActionBtn.classList.add("hidden");
      }
    }
    if (hudRefs.dlgHealBtn) hudRefs.dlgHealBtn.classList.add("hidden");
    if (hudRefs.dlgForgeBtn) hudRefs.dlgForgeBtn.classList.add("hidden");
    return;
  }

  const q = npc.questId ? getQuestById(npc.questId) : null;
  const st = q ? gameState.quests[q.id] : "none";

  if (hudRefs.dlgText) {
    if (st === "completed") hudRefs.dlgText.textContent = npc.doneLine;
    else if (st === "active") hudRefs.dlgText.textContent = npc.activeLine;
    else hudRefs.dlgText.textContent = npc.greeting;
  }

  if (q && st !== "completed" && hudRefs.dlgQuestBox) {
    hudRefs.dlgQuestBox.classList.remove("hidden");
    const prog = q.checkProgress();
    if (hudRefs.dlgQuestTitle) {
      hudRefs.dlgQuestTitle.textContent = "Quest: " + q.title + " (" + prog + " / " + q.target + " " + q.unit + ")";
    }
    if (hudRefs.dlgQuestDesc) {
      hudRefs.dlgQuestDesc.textContent = q.desc + " • Reward: " + q.rewardText;
    }
  } else if (hudRefs.dlgQuestBox) {
    hudRefs.dlgQuestBox.classList.add("hidden");
  }

  if (hudRefs.dlgActionBtn) {
    if (q && st === "available") {
      hudRefs.dlgActionBtn.textContent = "Accept Quest [T]";
      hudRefs.dlgActionBtn.classList.remove("hidden");
    } else if (q && isQuestReadyToComplete(q)) {
      hudRefs.dlgActionBtn.textContent = "Complete Quest & Claim Reward [T]";
      hudRefs.dlgActionBtn.classList.remove("hidden");
    } else {
      hudRefs.dlgActionBtn.classList.add("hidden");
    }
  }

  if (hudRefs.dlgHealBtn) {
    hudRefs.dlgHealBtn.classList.toggle("hidden", !npc.canHeal);
  }
  if (hudRefs.dlgForgeBtn) {
    hudRefs.dlgForgeBtn.classList.toggle("hidden", !npc.canForge);
  }
}

export function handleDialoguePrimaryOrClose() {
  const npc = gameState.activeDialogueNpc;
  if (!npc) return;

  if (npc.isLoreTablet) {
    if (!Array.isArray(gameState.claimedShrines)) gameState.claimedShrines = [];
    if (gameState.claimedShrines.indexOf(npc.id) === -1) {
      gameState.claimedShrines.push(npc.id);
      const rewardMat = npc.rewardMat || "crystal";
      gameState.gold += 60;
      gameState.materials[rewardMat] = (gameState.materials[rewardMat] || 0) + 2;
      gameState.materialsCollected[rewardMat] = (gameState.materialsCollected[rewardMat] || 0) + 2;
      SoundFX.questComplete();
      spawnImpactSparks(refs.playerGroup.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 0x66f5ff, 20);
      showCombatToast("Shrine Relic Claimed: +60 Gold & +2 " + rewardMat.toUpperCase() + "!", 2.4);
      triggerCheckpointSave("shrine_claimed", "Checkpoint Saved (Lore Shrine!)");
      updateStoryProgression();
      renderDialogueBox();
      return;
    }
    closeDialogue();
    return;
  }

  const q = npc.questId ? getQuestById(npc.questId) : null;
  const st = q ? gameState.quests[q.id] : "none";

  if (q && st === "available") {
    gameState.quests[q.id] = "active";
    showCombatToast("Quest Accepted: " + q.title, 1.8);
    triggerCheckpointSave("quest_accepted");
    if (isQuestReadyToComplete(q)) {
      renderDialogueBox();
      return;
    }
    closeDialogue();
    return;
  }

  if (q && isQuestReadyToComplete(q)) {
    gameState.quests[q.id] = "completed";
    q.grantReward();
    SoundFX.questComplete();
    spawnImpactSparks(refs.playerGroup.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xffdf6b, 22);
    showCombatToast("Quest Complete: " + q.title + " (" + q.rewardText + ")", 2.8);
    triggerCheckpointSave("quest_completed", "Checkpoint Saved (Quest Complete!)");
    updateStoryProgression();
    renderDialogueBox();
    return;
  }

  closeDialogue();
}

export function toggleInventoryModal(forceOpen) {
  const next = typeof forceOpen === "boolean" ? forceOpen : !gameState.inventoryOpen;
  gameState.inventoryOpen = next;
  if (next) {
    closeDialogue();
    toggleSurvivalModal(false);
    gameState.isAiming = false;
    gameState.isBlocking = false;
    releasePointerLockForUI();
    renderInventoryModal();
    if (hudRefs.inventoryOverlay) hudRefs.inventoryOverlay.classList.remove("hidden");
  } else {
    if (hudRefs.inventoryOverlay) hudRefs.inventoryOverlay.classList.add("hidden");
  }
}

export function renderCollectionBook() {
  if (typeof document === "undefined") return;
  const d = ensureDiscoveryState();
  const sum = getHiddenCollectionSummary(d);
  const countEl = document.getElementById("col-count-summary");
  const metaEl = document.getElementById("col-progress-meta");
  const wListEl = document.getElementById("col-weapons-list");
  const sListEl = document.getElementById("col-spells-list");

  if (countEl) countEl.textContent = sum.foundCount + " / " + sum.totalCount + " Discovered";
  if (metaEl) metaEl.textContent = "Vault Keys: " + d.triVaultKeys.length + "/3 • Map Fragments: " + d.mapFragments.length + "/2";

  if (wListEl) {
    wListEl.textContent = "";
    sum.weapons.forEach(function (w) {
      const row = document.createElement("div");
      row.className = "inv-item" + (w.discovered ? "" : " locked");
      const left = document.createElement("div");
      left.innerHTML =
        '<div class="inv-item-title">' + w.label + '</div>' +
        '<div class="inv-item-sub">' + w.summary + '</div>' +
        (w.discovered ? ('<div class="collection-lore">"' + w.lore + '"</div>') : '') +
        '<div class="inv-item-sub">' + (w.discovered ? w.effectDesc : w.hint) + '</div>';
      row.appendChild(left);
      if (w.discovered) {
        const isEq = gameState.activeHiddenWeapon === w.id;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "dlg-btn" + (isEq ? " primary" : "");
        btn.textContent = isEq ? "Equipped" : "Equip";
        btn.addEventListener("click", function () {
          equipHiddenWeapon(w.id);
          renderCollectionBook();
        });
        row.appendChild(btn);
      } else {
        const b = document.createElement("span");
        b.className = "inv-badge";
        b.textContent = "???";
        row.appendChild(b);
      }
      wListEl.appendChild(row);
    });
  }

  if (sListEl) {
    sListEl.textContent = "";
    sum.spells.forEach(function (s) {
      const row = document.createElement("div");
      row.className = "inv-item" + (s.discovered ? "" : " locked");
      const left = document.createElement("div");
      left.innerHTML =
        '<div class="inv-item-title">' + s.label + '</div>' +
        '<div class="inv-item-sub">' + s.summary + '</div>' +
        (s.discovered ? ('<div class="collection-lore">"' + s.lore + '"</div>') : '') +
        (s.discovered ? '' : ('<div class="inv-item-sub">' + s.hint + '</div>'));
      row.appendChild(left);
      if (s.discovered) {
        const isEq = gameState.activeHiddenSpell === s.id;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "dlg-btn" + (isEq ? " primary" : "");
        btn.textContent = isEq ? "Attuned [R]" : "Attune [R]";
        btn.addEventListener("click", function () {
          equipHiddenSpell(s.id);
          renderCollectionBook();
        });
        row.appendChild(btn);
      } else {
        const b = document.createElement("span");
        b.className = "inv-badge";
        b.textContent = "???";
        row.appendChild(b);
      }
      sListEl.appendChild(row);
    });
  }
}

export function toggleCollectionBook(forceOpen) {
  const next = typeof forceOpen === "boolean" ? forceOpen : !gameState.collectionBookOpen;
  gameState.collectionBookOpen = next;
  const overlay = typeof document !== "undefined" ? document.getElementById("collection-overlay") : null;
  if (next) {
    closeDialogue();
    toggleInventoryModal(false);
    toggleSurvivalModal(false);
    toggleDungeonLogModal(false);
    releasePointerLockForUI();
    renderCollectionBook();
    loadDiscoveriesFromServer();
    if (overlay) overlay.classList.remove("hidden");
  } else if (overlay) {
    overlay.classList.add("hidden");
  }
}

export function renderDungeonLog() {
  const sum = getDungeonLogSummary();
  const sumEl = typeof document !== "undefined" ? document.getElementById("dl-summary") : null;
  const metaEl = typeof document !== "undefined" ? document.getElementById("dl-meta") : null;
  const clearedEl = typeof document !== "undefined" ? document.getElementById("dl-cleared-list") : null;
  const foundEl = typeof document !== "undefined" ? document.getElementById("dl-found-list") : null;
  const cluesEl = typeof document !== "undefined" ? document.getElementById("dl-clues-list") : null;

  if (sumEl) {
    sumEl.textContent = "Found: " + sum.found.length + " / " + sum.totalCount + " • Cleared: " + sum.cleared.length + " • Clues: " + sum.clues.length;
  }
  if (metaEl) {
    const wx = gameState.weather === "storm" ? "Storm Active" : (gameState.weather === "blizzard" ? "Blizzard Active" : "Skies Clear");
    metaEl.textContent = "Weather: " + wx + " • Easy E/D gates sit near Villages • B/A/S gates wait in outer frontiers";
  }

  function fillList(el, entries, mode) {
    if (!el) return;
    el.innerHTML = "";
    if (!entries || entries.length === 0) {
      const emp = document.createElement("div");
      emp.className = "inv-item locked";
      emp.innerHTML = '<div class="inv-item-sub">' + (mode === "cleared" ? "No dungeons cleared yet." : (mode === "found" ? "Explore roads & villages to discover gates." : "Every dungeon gate discovered!")) + '</div>';
      el.appendChild(emp);
      return;
    }
    entries.forEach(function (entry) {
      const row = document.createElement("div");
      row.className = "inv-item" + (mode === "clue" && !entry.activeNow ? " locked" : "");
      const posTxt = entry.gatePos ? (" (" + Math.round(entry.gatePos.x) + ", " + Math.round(entry.gatePos.z) + ")") : "";
      const subText = mode === "cleared"
        ? ("Rank " + entry.rank + " • Clears: " + entry.clears + " • Best: " + entry.bestTimeSec + "s • " + entry.region)
        : (mode === "found"
          ? ("Rank " + entry.rank + " • " + entry.region + posTxt + (entry.isHidden ? (entry.activeNow ? " • Manifested Now" : " • Dormant Condition") : ""))
          : ("Rank " + entry.rank + " • " + entry.clue + (entry.isHidden && entry.activeNow ? " [ACTIVE NOW]" : "")));
      const badgeText = mode === "cleared"
        ? ("RANK " + entry.rank)
        : (mode === "found" ? (entry.clears > 0 ? "CLEARED" : "FOUND") : (entry.isHidden ? "HIDDEN CLUE" : "CLUE"));
      row.innerHTML =
        '<div><div class="inv-item-title">' + entry.name + '</div><div class="inv-item-sub">' + subText + '</div></div>' +
        '<span class="inv-badge' + (mode === "cleared" ? " done" : "") + '">' + badgeText + '</span>';
      el.appendChild(row);
    });
  }

  fillList(clearedEl, sum.cleared, "cleared");
  fillList(foundEl, sum.found, "found");
  fillList(cluesEl, sum.clues, "clue");
}

export function toggleDungeonLogModal(forceOpen) {
  const next = typeof forceOpen === "boolean" ? forceOpen : !gameState.dungeonLogOpen;
  gameState.dungeonLogOpen = next;
  const overlay = typeof document !== "undefined" ? document.getElementById("dungeon-log-overlay") : null;
  if (next) {
    closeDialogue();
    toggleInventoryModal(false);
    toggleSurvivalModal(false);
    toggleCollectionBook(false);
    releasePointerLockForUI();
    renderDungeonLog();
    if (overlay) overlay.classList.remove("hidden");
  } else if (overlay) {
    overlay.classList.add("hidden");
  }
}

export function formatRecipeCost(rec) {
  const parts = [];
  if (rec.wood) parts.push(rec.wood + " Wood");
  if (rec.ore) parts.push(rec.ore + " Ore");
  if (rec.crystal) parts.push(rec.crystal + " Crystal");
  if (rec.core) parts.push(rec.core + " Core");
  return parts.join(" + ");
}

export function tryUpgradeWeapon(weaponKey) {
  const curLvl = gameState.weaponLevels[weaponKey] || 1;
  if (curLvl >= 4) return;
  const nextLvl = curLvl + 1;
  const rec = WEAPON_UPGRADE_RECIPES[nextLvl];
  if (!rec) return;

  if (
    gameState.materials.wood < rec.wood ||
    gameState.materials.ore < rec.ore ||
    gameState.materials.crystal < rec.crystal ||
    gameState.materials.core < rec.core
  ) {
    showCombatToast("Need " + formatRecipeCost(rec), 1.5);
    return;
  }

  gameState.materials.wood -= rec.wood;
  gameState.materials.ore -= rec.ore;
  gameState.materials.crystal -= rec.crystal;
  gameState.materials.core -= rec.core;
  gameState.weaponLevels[weaponKey] = nextLvl;
  updateWeaponVisualGlow();
  SoundFX.questComplete();
  spawnImpactSparks(refs.playerGroup.position.clone().add(new THREE.Vector3(0, 1.3, 0)), 0xffcf55, 20);
  showCombatToast(WEAPON_STATS[weaponKey].label + " upgraded to Lv." + nextLvl + "!", 2.0);
  triggerCheckpointSave("weapon_upgrade", "Checkpoint Saved (Weapon Lv." + nextLvl + ")");
  renderInventoryModal();
}

export function tryUpgradeSpell(spellKey) {
  const entry = SPELL_CATALOG[spellKey];
  if (!entry) return;
  if (!isSpellUnlocked(spellKey)) {
    showCombatToast("Unlock " + entry.label + " first!", 1.4);
    return;
  }
  const curLvl = (gameState.spellLevels && gameState.spellLevels[spellKey]) || 1;
  if (curLvl >= 4) return;
  const nextLvl = curLvl + 1;
  const rec = SPELL_UPGRADE_RECIPES[nextLvl];
  if (!rec) return;

  if (
    gameState.materials.wood < rec.wood ||
    gameState.materials.ore < rec.ore ||
    gameState.materials.crystal < rec.crystal ||
    gameState.materials.core < rec.core
  ) {
    showCombatToast("Need " + formatRecipeCost(rec), 1.5);
    return;
  }

  gameState.materials.wood -= rec.wood;
  gameState.materials.ore -= rec.ore;
  gameState.materials.crystal -= rec.crystal;
  gameState.materials.core -= rec.core;
  if (!gameState.spellLevels) {
    gameState.spellLevels = { fireball: 1, freeze: 1, lightning: 1, heal: 1, shield: 1, dash: 1 };
  }
  gameState.spellLevels[spellKey] = nextLvl;
  SoundFX.questComplete();
  spawnImpactSparks(refs.playerGroup.position.clone().add(new THREE.Vector3(0, 1.3, 0)), entry.colorHex || 0x70d6ff, 22);
  showCombatToast(entry.label + " upgraded to Lv." + nextLvl + "!", 2.0);
  triggerCheckpointSave("spell_upgrade", "Checkpoint Saved (Spell Lv." + nextLvl + ")");
  renderInventoryModal();
}

export function renderInventoryModal() {
  if (hudRefs.invGold) hudRefs.invGold.textContent = "Gold: " + gameState.gold + "  •  Arrows: " + gameState.arrows + "/" + CONFIG.maxArrows;
  if (hudRefs.invSaveStatus) hudRefs.invSaveStatus.textContent = gameState.lastSaveLabel;

  if (hudRefs.invMaterialsList) {
    hudRefs.invMaterialsList.innerHTML = "";
    ["wood", "ore", "crystal", "core"].forEach(function (key) {
      const info = MATERIAL_INFO[key];
      const row = document.createElement("div");
      row.className = "inv-item";
      row.innerHTML =
        '<div><div class="inv-item-title" style="color:' + info.color + '">' + info.name + '</div>' +
        '<div class="inv-item-sub">' + info.desc + '</div></div>' +
        '<span class="inv-badge">x' + gameState.materials[key] + '</span>';
      hudRefs.invMaterialsList.appendChild(row);
    });
  }

  if (hudRefs.invUpgradesList) {
    hudRefs.invUpgradesList.innerHTML = "";
    VALID_WEAPON_IDS.forEach(function (wKey) {
      const unlocked = isWeaponUnlocked(wKey);
      const entry = getCatalogEntry("weapon", wKey);
      const curLvl = (gameState.weaponLevels && gameState.weaponLevels[wKey]) || 1;
      const nextRec = curLvl < 4 ? WEAPON_UPGRADE_RECIPES[curLvl + 1] : null;
      const canAfford = unlocked && nextRec &&
        gameState.materials.wood >= nextRec.wood &&
        gameState.materials.ore >= nextRec.ore &&
        gameState.materials.crystal >= nextRec.crystal &&
        gameState.materials.core >= nextRec.core;

      const row = document.createElement("div");
      row.className = "inv-item";

      const left = document.createElement("div");
      const bonusPct = Math.round((getWeaponUpgradeMults(wKey).dmgMult - 1) * 100);
      left.innerHTML =
        '<div class="inv-item-title">' + WEAPON_STATS[wKey].label + ' (Lv.' + curLvl + '/4)</div>' +
        '<div class="inv-item-sub">' +
        (!unlocked
          ? ((entry && entry.storyUnlock && entry.storyUnlock.description) || "Locked")
          : (nextRec
              ? ("Next: +" + Math.round((nextRec.dmgMult - 1) * 100) + "% DMG • Cost: " + formatRecipeCost(nextRec))
              : ("MAX LEVEL (+" + bonusPct + "% DMG)"))) +
        '</div>';
      row.appendChild(left);

      if (!unlocked) {
        const badge = document.createElement("span");
        badge.className = "inv-badge";
        badge.textContent = "LOCKED";
        row.appendChild(badge);
      } else if (nextRec) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "dlg-btn" + (canAfford ? " primary" : "");
        btn.disabled = !canAfford;
        btn.textContent = "Upgrade";
        btn.addEventListener("click", function () { tryUpgradeWeapon(wKey); });
        row.appendChild(btn);
      } else {
        const badge = document.createElement("span");
        badge.className = "inv-badge done";
        badge.textContent = "MAXED";
        row.appendChild(badge);
      }

      hudRefs.invUpgradesList.appendChild(row);
    });
  }

  if (hudRefs.invSpellUpgradesList) {
    hudRefs.invSpellUpgradesList.innerHTML = "";
    VALID_SPELL_IDS.forEach(function (sKey) {
      const entry = SPELL_CATALOG[sKey];
      if (!entry) return;
      const unlocked = isSpellUnlocked(sKey);
      const curLvl = (gameState.spellLevels && gameState.spellLevels[sKey]) || 1;
      const nextRec = curLvl < 4 ? SPELL_UPGRADE_RECIPES[curLvl + 1] : null;
      const canAfford = unlocked && nextRec &&
        gameState.materials.wood >= nextRec.wood &&
        gameState.materials.ore >= nextRec.ore &&
        gameState.materials.crystal >= nextRec.crystal &&
        gameState.materials.core >= nextRec.core;

      const row = document.createElement("div");
      row.className = "inv-item";

      const left = document.createElement("div");
      const bonusPct = Math.round((getSpellUpgradeMults(curLvl).powerMult - 1) * 100);
      left.innerHTML =
        '<div class="inv-item-title">' + entry.label + ' (Lv.' + curLvl + '/4)</div>' +
        '<div class="inv-item-sub">' +
        (!unlocked
          ? (entry.storyUnlock ? entry.storyUnlock.description : "Locked")
          : (nextRec
              ? ("Next: +" + Math.round((nextRec.powerMult - 1) * 100) + "% Power, -Mana/CD • Cost: " + formatRecipeCost(nextRec))
              : ("MAX LEVEL (+" + bonusPct + "% Power)"))) +
        '</div>';
      row.appendChild(left);

      if (!unlocked) {
        const badge = document.createElement("span");
        badge.className = "inv-badge";
        badge.textContent = "LOCKED";
        row.appendChild(badge);
      } else if (nextRec) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "dlg-btn" + (canAfford ? " primary" : "");
        btn.disabled = !canAfford;
        btn.textContent = "Upgrade";
        btn.addEventListener("click", function () { tryUpgradeSpell(sKey); });
        row.appendChild(btn);
      } else {
        const badge = document.createElement("span");
        badge.className = "inv-badge done";
        badge.textContent = "MAXED";
        row.appendChild(badge);
      }

      hudRefs.invSpellUpgradesList.appendChild(row);
    });
  }

  if (hudRefs.invQuestsList) {
    hudRefs.invQuestsList.innerHTML = "";
    let doneCount = 0;
    QUEST_DEFINITIONS.forEach(function (q) {
      const st = gameState.quests[q.id];
      if (st === "completed") doneCount++;
      const prog = q.checkProgress();
      const ready = st === "active" && prog >= q.target;

      let badgeClass = "inv-badge";
      let badgeText = "Available";
      if (st === "completed") { badgeClass += " done"; badgeText = "Completed"; }
      else if (ready) { badgeClass += " ready"; badgeText = "Turn In!"; }
      else if (st === "active") { badgeText = prog + " / " + q.target; }

      const row = document.createElement("div");
      row.className = "inv-item";
      row.innerHTML =
        '<div><div class="inv-item-title">' + q.title + '</div>' +
        '<div class="inv-item-sub">' + q.giverName + '<br>' + q.desc + ' (' + q.rewardText + ')</div></div>' +
        '<span class="' + badgeClass + '">' + badgeText + '</span>';
      hudRefs.invQuestsList.appendChild(row);
    });
    if (hudRefs.invQuestSummary) {
      hudRefs.invQuestSummary.textContent = doneCount + " / " + QUEST_DEFINITIONS.length;
    }
  }

  if (hudRefs.invOathSummary && hudRefs.invEchoesList) {
    const o = ensureOathState();
    const nextXp = getOathXpForNextRank(o.rank);
    const dmgPct = Math.round((getOathDamageMult() - 1) * 100);
    const regPct = Math.round((getOathRegenMult() - 1) * 100);
    const pLv = getPlayerLevel();
    const cap = getMaxActiveAllies(pLv);
    hudRefs.invOathSummary.textContent =
      "Player Lv." + pLv + " (Oath " + o.rank + ": " + o.xp + "/" + nextXp + " XP) • +" + dmgPct + "% DMG, +" + regPct + "% Regen • Max Active Allies: " + cap + " • Embers: " + o.embers + " • Command: " + (o.allyCommand || "follow").toUpperCase();

    hudRefs.invEchoesList.innerHTML = "";
    o.unlockedEchoKinds.forEach(function (kind) {
      const spec = ECHO_CATALOG[kind];
      if (!spec) return;
      const inLoadout = o.activeEchoLoadout.includes(kind);
      const aSt = getAllyLevelStats(kind);
      const needXp = getAllyXpForNextLevel(aSt.level);
      const scaledDmg = Math.round(spec.damage * (1 + (aSt.level - 1) * 0.12));
      const row = document.createElement("div");
      row.className = "inv-item";
      const left = document.createElement("div");
      const xpTag = aSt.level >= MAX_ALLY_LEVEL ? "MAX" : (aSt.xp + "/" + needXp + " XP");
      const bossTag = spec.isBossSpirit ? " • ★ Boss Spirit" : "";
      left.innerHTML =
        '<div class="inv-item-title">' + spec.name + ' <small>(Lv.' + aSt.level + ' ' + spec.role + bossTag + ')</small></div>' +
        '<div class="inv-item-sub">DMG ' + scaledDmg + ' • ' + xpTag + ' • Kills: ' + aSt.kills + ' — ' + spec.desc + '</div>';
      row.appendChild(left);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dlg-btn" + (inLoadout ? " primary" : "");
      btn.textContent = inLoadout ? "In Warband" : "Assign";
      btn.addEventListener("click", function () {
        if (toggleEchoInLoadout(kind)) {
          SoundFX.uiClick();
          renderInventoryModal();
        }
      });
      row.appendChild(btn);
      hudRefs.invEchoesList.appendChild(row);
    });
  }
}

function buildCloudSavePayload(reason) {
  const activeRide = gameState.isOnBird
    ? "bird"
    : (gameState.isInChariot ? "chariot" : (gameState.isOnElephant ? "elephant" : (gameState.isOnCamel ? "camel" : (gameState.isMounted ? "horse" : "foot"))));

  function pointOf(group) {
    if (!group) return null;
    return {
      x: group.position.x,
      y: group.position.y,
      z: group.position.z,
      yaw: group.rotation.y
    };
  }

  return {
    mode: gameState.gameMode === "survival" ? "survival" : "story",
    position: (gameState.inDungeon && refs.activeDungeon && refs.activeDungeon.returnPos)
      ? {
        x: refs.activeDungeon.returnPos.x,
        y: refs.activeDungeon.returnPos.y,
        z: refs.activeDungeon.returnPos.z,
        yaw: refs.activeDungeon.returnPos.yaw || 0
      }
      : pointOf(refs.playerGroup),
    health: Math.max(1, gameState.health),
    stamina: gameState.stamina,
    mana: gameState.mana,
    inventory: {
      gold: gameState.gold,
      arrows: gameState.arrows,
      materials: Object.assign({}, gameState.materials),
      materialsCollected: Object.assign({}, gameState.materialsCollected)
    },
    weapons: {
      active: gameState.weapon,
      hasSpear: Boolean(gameState.hasSpear),
      levels: Object.assign({}, gameState.weaponLevels)
    },
    spells: {
      active: gameState.activeSpell || "fireball",
      levels: Object.assign({}, gameState.spellLevels)
    },
    rides: {
      active: activeRide,
      birdFuel: gameState.birdFuel,
      horse: pointOf(refs.horseGroup),
      camel: pointOf(refs.camelGroup),
      elephant: pointOf(refs.elephantGroup),
      chariot: pointOf(refs.chariotGroup),
      bird: pointOf(refs.birdGroup)
    },
    quests: Object.assign({}, gameState.quests),
    world: {
      storyPart: gameState.storyPart,
      bossDefeated: Boolean(gameState.bossDefeated),
      enemiesDefeated: gameState.enemiesDefeated,
      timeOfDay: gameState.timeOfDay
    },
    story: {
      chapter: gameState.storyProgress.chapter,
      unlockedWeapons: gameState.storyProgress.unlockedWeapons.slice(),
      unlockedMounts: gameState.storyProgress.unlockedMounts.slice(),
      bossesDefeated: gameState.storyProgress.bossesDefeated.slice(),
      seenCutscenes: gameState.storyProgress.seenCutscenes.slice()
    },
    survival: {
      hunger: gameState.survival.hunger,
      rations: gameState.survival.rations,
      daysSurvived: gameState.survival.daysSurvived,
      nightKills: gameState.survival.nightKills,
      campStructures: gameState.survival.campStructures.slice()
    },
    oath: Object.assign({}, ensureOathState()),
    dungeonLog: Object.assign({}, ensureDungeonLog()),
    hiddenGear: {
      weapon: gameState.activeHiddenWeapon || "",
      spell: gameState.activeHiddenSpell || ""
    },
    checkpointReason: reason || "manual"
  };
}

export async function saveGameToCloud(options) {
  const opts = options || {};
  const reason = opts.reason || "manual";
  const silent = Boolean(opts.silent);
  const toastMessage = opts.toastMessage || null;

  if (refs.mp && refs.mp.isActive()) {
    if (!silent) showCombatToast("Cloud Save/Load is disabled inside Multiplayer rooms.", 1.8);
    return false;
  }
  if (!authSession.authenticated) {
    if (!silent) showCombatToast("Log in (/login) to save progress to MongoDB!", 2.0);
    return false;
  }
  if (!authSession.dbConnected) {
    if (!silent) showCombatToast("MongoDB Atlas offline — check .env connection string.", 2.2);
    return false;
  }
  if (!refs.playerGroup || gameState.isDead || gameState.health <= 0) {
    if (!silent) showCombatToast("Cannot save while defeated!", 1.6);
    return false;
  }
  if (refs.saveInFlight) {
    return false;
  }

  refs.saveInFlight = true;
  try {
    const payload = buildCloudSavePayload(reason);
    const res = await fetch(apiUrl("/api/save"), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: getFetchCredentials(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (res.status === 401) {
      authSession.authenticated = false;
      setCloudSavePresence("story", false, null);
      setCloudSavePresence("survival", false, null);
      if (!silent) showCombatToast("Session expired — please log in again to save.", 2.2);
      return false;
    }

    if (!res.ok || !data.ok || !data.save) {
      if (!silent) showCombatToast("Save failed: " + (data.error || "server error"), 2.0);
      return false;
    }

    const savedMode = data.save.mode === "survival" ? "survival" : "story";
    // Apply server-controlled ownership returned by MongoDB save endpoint
    if (data.save.ownership) {
      gameState.ownership = {
        weapons: Array.isArray(data.save.ownership.weapons) ? data.save.ownership.weapons.slice() : ["sword"],
        spells: Array.isArray(data.save.ownership.spells) ? data.save.ownership.spells.slice() : [],
        vehicles: Array.isArray(data.save.ownership.vehicles) ? data.save.ownership.vehicles.slice() : []
      };
      if (gameState.storyProgress) {
        gameState.storyProgress.unlockedWeapons = gameState.ownership.weapons.slice();
        gameState.storyProgress.unlockedSpells = gameState.ownership.spells.slice();
        gameState.storyProgress.unlockedMounts = gameState.ownership.vehicles.slice();
      }
      if (!gameState.ownership.weapons.includes(gameState.weapon)) {
        gameState.weapon = "";
        setActiveWeapon(gameState.ownership.weapons[0] || "sword");
      }
      if (gameState.ownership.spells.length > 0 && !gameState.ownership.spells.includes(gameState.activeSpell)) {
        setActiveSpell(gameState.ownership.spells[0], true);
      }
    }
    const savedTime = new Date(data.save.savedAt || Date.now()).toLocaleTimeString();
    gameState.lastSaveLabel = savedMode.toUpperCase() + " saved at " + savedTime;
    refs.autoSaveTimer = CONFIG.autoSaveIntervalSec;
    setCloudSavePresence(
      savedMode,
      true,
      data.save.savedAt,
      savedMode === "story"
        ? { chapter: gameState.storyProgress.chapter }
        : { daysSurvived: gameState.survival.daysSurvived }
    );

    if (!silent) {
      const msg = toastMessage || ("Saved " + savedMode.toUpperCase() + " to MongoDB (" + (authSession.user ? authSession.user.username : "Account") + ")!");
      showCombatToast(msg, 1.6);
    }
    if (gameState.inventoryOpen) renderInventoryModal();
    return true;
  } catch (err) {
    if (!silent) {
      showCombatToast("Cloud save failed: " + (err && err.message ? err.message : "network error"), 2.0);
    }
    return false;
  } finally {
    refs.saveInFlight = false;
  }
}

export function triggerCheckpointSave(reason, toastLabel) {
  if (!authSession.authenticated || !authSession.dbConnected) return;
  if (gameState.isDead || gameState.health <= 0) return;
  refs.autoSaveTimer = CONFIG.autoSaveIntervalSec;
  saveGameToCloud({
    reason: reason,
    silent: !toastLabel,
    toastMessage: toastLabel || null
  });
}

export function updateAutoSaveAndCheckpoints(dt) {
  if (refs.mp && refs.mp.isActive()) return;
  if (gameState.screenMode !== "playing" || gameState.isDead || gameState.health <= 0) return;
  if (!refs.playerGroup) return;

  refs.regionCheckpointCooldown = Math.max(0, refs.regionCheckpointCooldown - dt);
  refs.autoSaveTimer -= dt;

  if (refs.autoSaveTimer <= 0) {
    refs.autoSaveTimer = CONFIG.autoSaveIntervalSec;
    if (authSession.authenticated && authSession.dbConnected) {
      saveGameToCloud({
        reason: "autosave",
        silent: false,
        toastMessage: "Auto-saved progress to MongoDB!"
      });
    }
    return;
  }

  if (refs.regionCheckpointCooldown <= 0 && !gameState.isOnBird) {
    const curRegion = getRegionAt(refs.playerGroup.position.x, refs.playerGroup.position.z);
    if (curRegion && curRegion !== refs.lastSavedRegion) {
      refs.lastSavedRegion = curRegion;
      refs.regionCheckpointCooldown = CONFIG.regionCheckpointCooldownSec;
      triggerCheckpointSave("region_checkpoint", "Checkpoint: " + curRegion);
    }
  }
}

export async function loadGameFromCloud(requestedMode, isStartup) {
  if (refs.mp && refs.mp.isActive()) {
    if (!isStartup && typeof requestedMode !== "boolean") {
      showCombatToast("Cannot load solo saves inside a Multiplayer room.", 1.8);
    }
    return false;
  }
  const mode = (requestedMode === "story" || requestedMode === "survival")
    ? requestedMode
    : (gameState.gameMode === "survival" ? "survival" : "story");
  const startupFlag = typeof requestedMode === "boolean" ? requestedMode : Boolean(isStartup);

  if (!authSession.authenticated) {
    if (!startupFlag) showCombatToast("Log in (/login) to load your MongoDB save!", 2.0);
    return false;
  }
  if (!authSession.dbConnected) {
    if (!startupFlag) showCombatToast("MongoDB Atlas offline — check .env connection string.", 2.2);
    return false;
  }

  try {
    const res = await fetch(apiUrl("/api/save?mode=" + encodeURIComponent(mode)), { credentials: getFetchCredentials() });
    const result = await res.json();

    if (res.status === 401) {
      authSession.authenticated = false;
      setCloudSavePresence("story", false, null);
      setCloudSavePresence("survival", false, null);
      if (!startupFlag) showCombatToast("Session expired — please log in again.", 2.0);
      return false;
    }

    if (!res.ok || !result.ok) {
      if (!startupFlag) showCombatToast("Load failed: " + (result.error || "server error"), 2.0);
      return false;
    }

    if (!result.hasSave || !result.save) {
      setCloudSavePresence(mode, false, null);
      if (!startupFlag) showCombatToast("No " + mode.toUpperCase() + " save found yet. Press [P] to Save!", 1.6);
      return false;
    }

    const data = result.save;
    const inv = data.inventory || {};
    const weap = data.weapons || {};
    const rides = data.rides || {};
    const world = data.world || {};
    const story = data.story || {};
    const surv = data.survival || {};

    gameState.gameMode = mode;
    gameState.isDead = false;
    gameState.health = typeof data.health === "number" ? Math.max(1, Math.min(CONFIG.maxHealth, data.health)) : CONFIG.maxHealth;
    gameState.stamina = typeof data.stamina === "number" ? Math.max(0, Math.min(CONFIG.maxStamina, data.stamina)) : CONFIG.maxStamina;
    gameState.mana = typeof data.mana === "number" ? Math.max(0, Math.min(CONFIG.maxMana, data.mana)) : CONFIG.maxMana;
    gameState.arrows = typeof inv.arrows === "number" ? inv.arrows : CONFIG.maxArrows;
    gameState.gold = typeof inv.gold === "number" ? inv.gold : 0;

    if (inv.materials) {
      gameState.materials.wood = Number(inv.materials.wood) || 0;
      gameState.materials.ore = Number(inv.materials.ore) || 0;
      gameState.materials.crystal = Number(inv.materials.crystal) || 0;
      gameState.materials.core = Number(inv.materials.core) || 0;
    }
    if (inv.materialsCollected) {
      gameState.materialsCollected.wood = Number(inv.materialsCollected.wood) || 0;
      gameState.materialsCollected.ore = Number(inv.materialsCollected.ore) || 0;
      gameState.materialsCollected.crystal = Number(inv.materialsCollected.crystal) || 0;
      gameState.materialsCollected.core = Number(inv.materialsCollected.core) || 0;
    } else if (inv.materials) {
      gameState.materialsCollected.wood = gameState.materials.wood;
      gameState.materialsCollected.ore = gameState.materials.ore;
      gameState.materialsCollected.crystal = gameState.materials.crystal;
      gameState.materialsCollected.core = gameState.materials.core;
    }

    if (weap.levels) {
      VALID_WEAPON_IDS.forEach(function (wKey) {
        gameState.weaponLevels[wKey] = Math.max(1, Math.min(4, Number(weap.levels[wKey]) || 1));
      });
    }
    const spData = data.spells || {};
    const spLvls = spData.levels || {};
    gameState.spellLevels = {
      fireball: Math.max(1, Math.min(4, Number(spLvls.fireball) || 1)),
      freeze: Math.max(1, Math.min(4, Number(spLvls.freeze) || 1)),
      lightning: Math.max(1, Math.min(4, Number(spLvls.lightning) || 1)),
      heal: Math.max(1, Math.min(4, Number(spLvls.heal) || 1)),
      shield: Math.max(1, Math.min(4, Number(spLvls.shield) || 1)),
      dash: Math.max(1, Math.min(4, Number(spLvls.dash) || 1))
    };
    gameState.hasSpear = typeof weap.hasSpear === "boolean" ? weap.hasSpear : true;
    if (gameState.hasSpear && gameState.thrownSpear) {
      if (refs.scene && gameState.thrownSpear.mesh) refs.scene.remove(gameState.thrownSpear.mesh);
      gameState.thrownSpear = null;
    }

    if (data.quests) Object.assign(gameState.quests, data.quests);

    gameState.storyPart = typeof world.storyPart === "number" ? world.storyPart : 1;
    gameState.enemiesDefeated = typeof world.enemiesDefeated === "number" ? world.enemiesDefeated : 0;
    gameState.timeOfDay = typeof world.timeOfDay === "number" ? world.timeOfDay : 0.36;
    refs.lastTimeOfDayForSurvival = gameState.timeOfDay;
    gameState.bossDefeated = Boolean(world.bossDefeated);

    if (mode === "story") {
      gameState.storyProgress = {
        chapter: typeof story.chapter === "number" ? story.chapter : gameState.storyPart,
        unlockedWeapons: Array.isArray(story.unlockedWeapons) && story.unlockedWeapons.length ? story.unlockedWeapons.slice() : ["sword"],
        unlockedSpells: Array.isArray(story.unlockedSpells) ? story.unlockedSpells.slice() : [],
        unlockedMounts: Array.isArray(story.unlockedMounts) ? story.unlockedMounts.slice() : [],
        bossesDefeated: Array.isArray(story.bossesDefeated) ? story.bossesDefeated.slice() : [],
        seenCutscenes: Array.isArray(story.seenCutscenes) ? story.seenCutscenes.slice() : []
      };
      gameState.storyPart = gameState.storyProgress.chapter;
      gameState.survival = { level: 1, hunger: 100, rations: 2, daysSurvived: 0, nightKills: 0, campStructures: [] };
    } else {
      gameState.storyProgress = {
        chapter: 1,
        unlockedWeapons: Array.isArray(story.unlockedWeapons) ? story.unlockedWeapons.slice() : ["sword", "bow", "spear", "dualswords"],
        unlockedSpells: Array.isArray(story.unlockedSpells) ? story.unlockedSpells.slice() : [],
        unlockedMounts: Array.isArray(story.unlockedMounts) ? story.unlockedMounts.slice() : ["horse", "chariot", "bird"],
        bossesDefeated: [],
        seenCutscenes: []
      };
      gameState.survival = {
        level: typeof surv.level === "number" ? Math.max(1, surv.level) : 1,
        hunger: typeof surv.hunger === "number" ? surv.hunger : 100,
        rations: typeof surv.rations === "number" ? surv.rations : 2,
        daysSurvived: typeof surv.daysSurvived === "number" ? surv.daysSurvived : 0,
        nightKills: typeof surv.nightKills === "number" ? surv.nightKills : 0,
        campStructures: Array.isArray(surv.campStructures) ? surv.campStructures.slice() : []
      };
    }

    // Apply server-controlled ownership (with safe fallback for legacy saves)
    if (data.ownership && Array.isArray(data.ownership.weapons)) {
      gameState.ownership = {
        weapons: data.ownership.weapons.slice(),
        spells: Array.isArray(data.ownership.spells) ? data.ownership.spells.slice() : [],
        vehicles: Array.isArray(data.ownership.vehicles) ? data.ownership.vehicles.slice() : []
      };
    } else {
      syncLocalCatalogOwnership();
    }

    if (data.oath && typeof data.oath === "object") {
      gameState.oath = {
        rank: data.oath.rank || 1,
        xp: data.oath.xp || 0,
        embers: typeof data.oath.embers === "number" ? data.oath.embers : 1,
        unlockedEchoKinds: Array.isArray(data.oath.unlockedEchoKinds) ? data.oath.unlockedEchoKinds.slice() : ["sentinel"],
        activeEchoLoadout: Array.isArray(data.oath.activeEchoLoadout) ? data.oath.activeEchoLoadout.slice() : ["sentinel"],
        allyStats: (data.oath.allyStats && typeof data.oath.allyStats === "object") ? JSON.parse(JSON.stringify(data.oath.allyStats)) : {},
        allyCommand: data.oath.allyCommand || "follow",
        bindPity: (data.oath.bindPity && typeof data.oath.bindPity === "object") ? Object.assign({}, data.oath.bindPity) : {},
        veiledClears: data.oath.veiledClears || 0
      };
      ensureOathState();
    } else {
      resetOathState();
    }
    const hg = data.hiddenGear || {};
    gameState.activeHiddenWeapon = typeof hg.weapon === "string" ? hg.weapon : "";
    gameState.activeHiddenSpell = typeof hg.spell === "string" ? hg.spell : "";
    if (data.dungeonLog && typeof data.dungeonLog === "object") {
      gameState.dungeonLog = {
        foundIds: Array.isArray(data.dungeonLog.foundIds) ? data.dungeonLog.foundIds.slice() : [],
        clearedCounts: (data.dungeonLog.clearedCounts && typeof data.dungeonLog.clearedCounts === "object") ? Object.assign({}, data.dungeonLog.clearedCounts) : {},
        bestTimes: (data.dungeonLog.bestTimes && typeof data.dungeonLog.bestTimes === "object") ? Object.assign({}, data.dungeonLog.bestTimes) : {}
      };
      ensureDungeonLog();
    } else {
      gameState.dungeonLog = { foundIds: [], clearedCounts: {}, bestTimes: {} };
    }
    loadDiscoveriesFromServer();

    for (let i = 0; i < refs.enemies.length; i++) {
      const en = refs.enemies[i];
      const bKey = getBossKeyForEnemy(en);
      const isDefeated = (en.isBoss && gameState.bossDefeated) ||
        (mode === "story" && bKey && gameState.storyProgress.bossesDefeated.includes(bKey));
      if (isDefeated) {
        en.state = "DEAD";
        en.health = 0;
        en.group.visible = false;
      }
    }

    gameState.birdFuel = typeof rides.birdFuel === "number" ? rides.birdFuel : CONFIG.birdMaxFuel;
    gameState.isMounted = rides.active === "horse";
    gameState.isOnCamel = rides.active === "camel";
    gameState.isOnElephant = rides.active === "elephant";
    gameState.isInChariot = rides.active === "chariot";
    gameState.isOnBird = rides.active === "bird";
    gameState.mountBlend = gameState.isMounted ? 1 : 0;
    gameState.camelBlend = gameState.isOnCamel ? 1 : 0;
    gameState.elephantBlend = gameState.isOnElephant ? 1 : 0;
    gameState.chariotBlend = gameState.isInChariot ? 1 : 0;
    gameState.birdBlend = gameState.isOnBird ? 1 : 0;

    if (rides.horse && refs.horseGroup) {
      refs.horseGroup.position.set(rides.horse.x, rides.horse.y, rides.horse.z);
      refs.horseGroup.rotation.y = rides.horse.yaw || 0;
      refs.horseGroup.visible = true;
    }
    if (rides.camel && refs.camelGroup) {
      refs.camelGroup.position.set(rides.camel.x, rides.camel.y, rides.camel.z);
      refs.camelGroup.rotation.y = rides.camel.yaw || 0;
      refs.camelGroup.visible = true;
      if (refs.camelState) refs.camelState.speed = 0;
    }
    if (rides.elephant && refs.elephantGroup) {
      refs.elephantGroup.position.set(rides.elephant.x, rides.elephant.y, rides.elephant.z);
      refs.elephantGroup.rotation.y = rides.elephant.yaw || 0;
      refs.elephantGroup.visible = true;
      if (refs.elephantState) refs.elephantState.speed = 0;
    }
    if (rides.chariot && refs.chariotGroup) {
      refs.chariotGroup.position.set(rides.chariot.x, rides.chariot.y, rides.chariot.z);
      refs.chariotGroup.rotation.y = rides.chariot.yaw || 0;
      refs.chariotGroup.visible = true;
      if (refs.chariotState) refs.chariotState.speed = 0;
    }
    if (rides.bird && refs.birdGroup) {
      refs.birdGroup.position.set(rides.bird.x, rides.bird.y, rides.bird.z);
      refs.birdGroup.rotation.y = rides.bird.yaw || 0;
      refs.birdGroup.visible = true;
      if (refs.birdState) refs.birdState.isFlying = false;
    }

    if (gameState.inDungeon && refs.onExitDungeon) {
      refs.onExitDungeon("load");
    }
    if (data.position && refs.playerGroup) {
      refs.playerGroup.position.set(data.position.x, data.position.y, data.position.z);
      refs.playerGroup.rotation.y = data.position.yaw || 0;
      refs.playerParts.velocity.set(0, 0, 0);
      refs.lastSavedRegion = getRegionAt(data.position.x, data.position.z);
    }

    if (weap.active && WEAPON_STATS[weap.active]) {
      gameState.weapon = "";
      setActiveWeapon(weap.active);
    }
    const desiredSpell = (data.spells && data.spells.active && gameState.ownership.spells.includes(data.spells.active))
      ? data.spells.active
      : (gameState.ownership.spells[0] || "");
    if (desiredSpell) {
      if (!setActiveSpell(desiredSpell, true)) {
        gameState.activeSpell = gameState.ownership.spells[0] || "";
      }
    } else {
      gameState.activeSpell = "";
    }

    rebuildCampStructures();

    const overlay = document.getElementById("gameover-overlay");
    if (overlay) overlay.classList.add("hidden");

    updateWeaponVisualGlow();
    updateDayNight(0, true);
    updateWorldStreaming();
    updateSunShadow();
    refs.autoSaveTimer = CONFIG.autoSaveIntervalSec;
    setCloudSavePresence(
      mode,
      true,
      data.savedAt,
      mode === "story"
        ? { chapter: gameState.storyProgress.chapter }
        : { daysSurvived: gameState.survival.daysSurvived }
    );
    const savedTime = data.savedAt ? new Date(data.savedAt).toLocaleTimeString() : "cloud";
    gameState.lastSaveLabel = mode.toUpperCase() + " loaded (" + savedTime + ")";
    if (gameState.inventoryOpen) renderInventoryModal();
    showCombatToast("Loaded " + mode.toUpperCase() + " Save from MongoDB!", 2.0);
    return true;
  } catch (err) {
    if (!startupFlag) showCombatToast("Load failed: " + (err && err.message ? err.message : "network error"), 2.0);
    return false;
  }
}

export async function clearSavedGame() {
  if (refs.mp && refs.mp.isActive()) {
    showCombatToast("Cloud Save management is disabled inside Multiplayer rooms.", 1.8);
    return;
  }
  if (!authSession.authenticated) {
    showCombatToast("Log in (/login) to manage your cloud save!", 1.8);
    return;
  }
  const mode = gameState.gameMode === "survival" ? "survival" : "story";
  try {
    const res = await fetch(apiUrl("/api/save?mode=" + encodeURIComponent(mode)), {
      method: "DELETE",
      credentials: getFetchCredentials()
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      showCombatToast("Clear failed: " + (data.error || "server error"), 1.8);
      return;
    }
    setCloudSavePresence(mode, false, null);
    gameState.lastSaveLabel = mode.toUpperCase() + " save cleared";
    showCombatToast("Cleared " + mode.toUpperCase() + " MongoDB save", 1.4);
    if (gameState.inventoryOpen) renderInventoryModal();
  } catch (_) {
    showCombatToast("Failed to clear MongoDB save", 1.6);
  }
}

export function setupPhase9UIButtons() {
  if (hudRefs.dlgActionBtn) {
    hudRefs.dlgActionBtn.addEventListener("click", handleDialoguePrimaryOrClose);
  }
  if (hudRefs.dlgHealBtn) {
    hudRefs.dlgHealBtn.addEventListener("click", function () {
      if (refs.mp && refs.mp.isActive()) {
        refs.mp.onPlayerAction("mira_heal");
      } else {
        gameState.health = CONFIG.maxHealth;
      }
      gameState.stamina = CONFIG.maxStamina;
      spawnImpactSparks(refs.playerGroup.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x6ef7a8, 18);
      showCombatToast("Mira healed your wounds! (Full Health)", 1.6);
    });
  }
  if (hudRefs.dlgForgeBtn) {
    hudRefs.dlgForgeBtn.addEventListener("click", function () {
      toggleInventoryModal(true);
    });
  }
  if (hudRefs.dlgCloseBtn) {
    hudRefs.dlgCloseBtn.addEventListener("click", closeDialogue);
  }
  if (hudRefs.invCloseBtn) {
    hudRefs.invCloseBtn.addEventListener("click", function () { toggleInventoryModal(false); });
  }
  if (hudRefs.saveGameBtn) {
    hudRefs.saveGameBtn.addEventListener("click", function () { saveGameToCloud({ reason: "manual" }); });
  }
  if (hudRefs.loadGameBtn) {
    hudRefs.loadGameBtn.addEventListener("click", function () { loadGameFromCloud(false); });
  }
  if (hudRefs.clearSaveBtn) {
    hudRefs.clearSaveBtn.addEventListener("click", clearSavedGame);
  }
  if (hudRefs.advanceTimeBtn) {
    hudRefs.advanceTimeBtn.addEventListener("click", function () {
      if (refs.mp && refs.mp.isActive()) {
        showCombatToast("Time is synchronized in Multiplayer rooms.", 1.5);
        return;
      }
      advanceTimeOfDay(3);
    });
  }
}

export function hasSavedGame(mode) {
  const m = (mode === "story" || mode === "survival") ? mode : (gameState.gameMode === "survival" ? "survival" : "story");
  return Boolean(authSession.authenticated && authSession.modes && authSession.modes[m] && authSession.modes[m].hasSave);
}

export function startNewMode(mode) {
  const targetMode = mode === "survival" ? "survival" : "story";
  if (targetMode !== "survival" && refs.mp && refs.mp.isActive()) {
    refs.mp.leaveRoom();
  }
  gameState.gameMode = targetMode;
  gameState.gold = 0;
  gameState.enemiesDefeated = 0;
  gameState.storyPart = 1;
  gameState.bossDefeated = false;
  gameState.materials = targetMode === "survival"
    ? { wood: 3, ore: 1, crystal: 1, core: 0 }
    : { wood: 0, ore: 0, crystal: 0, core: 0 };
  gameState.materialsCollected = Object.assign({}, gameState.materials);
  gameState.weaponLevels = {};
  VALID_WEAPON_IDS.forEach(function (wKey) { gameState.weaponLevels[wKey] = 1; });
  gameState.spellLevels = { fireball: 1, freeze: 1, lightning: 1, heal: 1, shield: 1, dash: 1 };
  gameState.mana = CONFIG.maxMana;
  gameState.quests = { q1: "available", q2: "available", q3: "available", q4: "available", q5: "available" };
  gameState.claimedShrines = [];
  gameState.activeHiddenWeapon = "";
  gameState.activeHiddenSpell = "";
  gameState.hiddenSpellCooldown = 0;
  resetOathState();
  gameState.dungeonLog = { foundIds: [], clearedCounts: {}, bestTimes: {} };
  gameState.weather = "clear";
  gameState.weatherTimer = 85;
  gameState.timeOfDay = 0.36;
  refs.lastTimeOfDayForSurvival = 0.36;
  if (gameState.inDungeon && refs.onExitDungeon) {
    refs.onExitDungeon("new_mode");
  }
  gameState.screenMode = "playing";
  refs.autoSaveTimer = CONFIG.autoSaveIntervalSec;
  refs.regionCheckpointCooldown = CONFIG.regionCheckpointCooldownSec;
  refs.lastSavedRegion = "Ancient Courtyard";

  if (targetMode === "story") {
    refreshDynamicStoryChapters();
    gameState.storyProgress = {
      chapter: 1,
      unlockedWeapons: ["sword"],
      unlockedSpells: [],
      unlockedMounts: [],
      bossesDefeated: [],
      seenCutscenes: []
    };
    gameState.survival = { level: 1, hunger: 100, rations: 2, daysSurvived: 0, nightKills: 0, campStructures: [] };
  } else {
    gameState.storyProgress = {
      chapter: 1,
      unlockedWeapons: [],
      unlockedSpells: [],
      unlockedMounts: [],
      bossesDefeated: [],
      seenCutscenes: []
    };
    gameState.survival = { level: 1, hunger: 100, rations: 3, daysSurvived: 0, nightKills: 0, campStructures: [] };
  }
  syncLocalCatalogOwnership();
  gameState.activeSpell = (gameState.ownership && gameState.ownership.spells && gameState.ownership.spells[0]) || "";

  gameState.weapon = "";
  setActiveWeapon("sword");
  clearCampStructures();
  restartGame();
  updateSaveButtonsAvailability();

  if (hudRefs.startOverlay) hudRefs.startOverlay.classList.add("hidden");
  if (hudRefs.pauseOverlay) hudRefs.pauseOverlay.classList.add("hidden");
  if (hudRefs.endingOverlay) hudRefs.endingOverlay.classList.add("hidden");

  if (targetMode === "story") {
    playCutscene(1, function () {
      startOnboardingTutorial(false);
    });
  } else {
    showCombatToast("Survival Mode: Gather, Craft [K], Eat [U], & Survive Stronger Night Foes!", 3.2);
    startOnboardingTutorial(false);
  }
}

export function startNewAdventure() {
  startNewMode(gameState.gameMode || "story");
}

export function openStartMenu() {
  if (gameState.inDungeon && refs.onExitDungeon) {
    refs.onExitDungeon("menu");
  }
  if (refs.mp && refs.mp.isActive()) {
    refs.mp.leaveRoom();
  }
  closeDialogue();
  toggleInventoryModal(false);
  toggleSurvivalModal(false);
  toggleFastTravelModal(false);
  releasePointerLockForUI();
  gameState.screenMode = "start";
  if (hudRefs.pauseOverlay) hudRefs.pauseOverlay.classList.add("hidden");
  if (hudRefs.endingOverlay) hudRefs.endingOverlay.classList.add("hidden");
  updateSaveButtonsAvailability();
  if (hudRefs.startOverlay) hudRefs.startOverlay.classList.remove("hidden");
}

let _leaveConfirmTimerId = null;
let _leaveConfirmActive = false;

export function resetLeaveConfirmation() {
  _leaveConfirmActive = false;
  if (_leaveConfirmTimerId) {
    clearTimeout(_leaveConfirmTimerId);
    _leaveConfirmTimerId = null;
  }
  const btn = typeof document !== "undefined" ? document.getElementById("pause-title-btn") : null;
  if (btn) btn.textContent = "Switch Mode / Start Menu";
}

export function handlePauseLeaveClick() {
  const btn = typeof document !== "undefined" ? document.getElementById("pause-title-btn") : null;
  if (!_leaveConfirmActive) {
    _leaveConfirmActive = true;
    if (btn) btn.textContent = "Confirm Return to Menu? (Click Again)";
    if (_leaveConfirmTimerId) clearTimeout(_leaveConfirmTimerId);
    _leaveConfirmTimerId = setTimeout(function () {
      resetLeaveConfirmation();
    }, 3200);
    return false;
  }
  resetLeaveConfirmation();
  openStartMenu();
  return true;
}

export function renderPauseQuickStats() {
  const el = typeof document !== "undefined" ? document.getElementById("pause-quick-stats") : null;
  if (!el) return;
  const pPos = refs.playerGroup ? refs.playerGroup.position : null;
  const reg = pPos ? getRegionAt(pPos.x, pPos.z) : null;
  const items = [
    { label: "HEALTH", val: Math.ceil(gameState.health) + " / " + CONFIG.maxHealth },
    { label: "GOLD", val: String(gameState.gold || 0) },
    { label: "DEFEATED", val: String(gameState.enemiesDefeated || 0) },
    { label: "REGION", val: reg ? reg.name : "Courtyard" }
  ];
  el.textContent = "";
  for (let i = 0; i < items.length; i++) {
    const pill = document.createElement("div");
    pill.className = "pause-stat-pill";
    const lbl = document.createElement("span");
    lbl.textContent = items[i].label;
    const val = document.createElement("strong");
    val.textContent = items[i].val;
    pill.appendChild(lbl);
    pill.appendChild(val);
    el.appendChild(pill);
  }
}

export function togglePauseMenu(forcePause) {
  const shouldPause = typeof forcePause === "boolean" ? forcePause : gameState.screenMode !== "paused";
  resetLeaveConfirmation();
  if (shouldPause) {
    closeDialogue();
    toggleInventoryModal(false);
    toggleSurvivalModal(false);
    toggleFastTravelModal(false);
    toggleSettingsModal(false);
    releasePointerLockForUI();
    gameState.screenMode = "paused";
    if (hudRefs.pauseStorySummary) {
      if (gameState.gameMode === "survival") {
        const s = gameState.survival;
        hudRefs.pauseStorySummary.textContent =
          "SURVIVAL MODE — Days: " + s.daysSurvived + " • Hunger: " + Math.round(s.hunger) + "% • Camp Built: " + s.campStructures.length;
      } else {
        const chIdx = (gameState.storyProgress && gameState.storyProgress.chapter) || gameState.storyPart || 1;
        const ch = STORY_CHAPTERS[chIdx] || STORY_CHAPTERS[1];
        hudRefs.pauseStorySummary.textContent = "STORY MODE — " + ch.label + " — " + ch.getObjective();
      }
    }
    if (hudRefs.pauseCampBtn) {
      hudRefs.pauseCampBtn.classList.toggle("hidden", gameState.gameMode !== "survival");
    }
    updateSaveButtonsAvailability();
    renderPauseQuickStats();
    if (hudRefs.pauseOverlay) hudRefs.pauseOverlay.classList.remove("hidden");
  } else {
    toggleSettingsModal(false);
    gameState.screenMode = "playing";
    if (hudRefs.pauseOverlay) hudRefs.pauseOverlay.classList.add("hidden");
  }
}

export function openEndingScreen() {
  closeDialogue();
  toggleInventoryModal(false);
  releasePointerLockForUI();
  gameState.screenMode = "ending";

  let questsDone = 0;
  QUEST_DEFINITIONS.forEach(function (q) {
    if (gameState.quests[q.id] === "completed") questsDone++;
  });
  const bestLvl = Math.max.apply(
    null,
    VALID_WEAPON_IDS.map(function (wKey) { return (gameState.weaponLevels && gameState.weaponLevels[wKey]) || 1; })
  );

  if (hudRefs.endingStats) {
    hudRefs.endingStats.innerHTML =
      "<div><strong>Enemies Defeated:</strong> " + gameState.enemiesDefeated + "</div>" +
      "<div><strong>Quests Completed:</strong> " + questsDone + " / " + QUEST_DEFINITIONS.length + "</div>" +
      "<div><strong>Gold Earned:</strong> " + gameState.gold + "</div>" +
      "<div><strong>Highest Weapon:</strong> Lv." + bestLvl + " / 4</div>";
  }
  if (hudRefs.endingOverlay) hudRefs.endingOverlay.classList.remove("hidden");
}

export function setupPhase10Menus() {
  registerModeHooks({
    onCheckpoint: triggerCheckpointSave,
    onEnding: openEndingScreen,
    onInventoryRefresh: renderInventoryModal,
    onEquipItem: function (item) {
      if (!item) return;
      if (item.category === "weapon") {
        setActiveWeapon(item.id);
      } else if (item.category === "spell") {
        setActiveSpell(item.id, false);
      }
    }
  });

  if (hudRefs.pauseMenuBtn) {
    hudRefs.pauseMenuBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      if (gameState.screenMode === "playing" && !gameState.isDead) togglePauseMenu(true);
      else if (gameState.screenMode === "paused") togglePauseMenu(false);
    });
  }
  if (hudRefs.startStoryNewBtn) {
    hudRefs.startStoryNewBtn.addEventListener("click", function () { startNewMode("story"); });
  }
  if (hudRefs.startStoryContinueBtn) {
    hudRefs.startStoryContinueBtn.addEventListener("click", async function () {
      if (await loadGameFromCloud("story", false)) {
        gameState.screenMode = "playing";
        if (hudRefs.startOverlay) hudRefs.startOverlay.classList.add("hidden");
      }
    });
  }
  if (hudRefs.startSurvivalNewBtn) {
    hudRefs.startSurvivalNewBtn.addEventListener("click", function () { startNewMode("survival"); });
  }
  if (hudRefs.startSurvivalContinueBtn) {
    hudRefs.startSurvivalContinueBtn.addEventListener("click", async function () {
      if (await loadGameFromCloud("survival", false)) {
        gameState.screenMode = "playing";
        if (hudRefs.startOverlay) hudRefs.startOverlay.classList.add("hidden");
      }
    });
  }
  if (hudRefs.startControlsBtn) {
    hudRefs.startControlsBtn.addEventListener("click", function () {
      SoundFX.uiClick();
      toggleHelpDrawer();
    });
  }
  if (hudRefs.pauseResumeBtn) {
    hudRefs.pauseResumeBtn.addEventListener("click", function () { togglePauseMenu(false); });
  }
  if (hudRefs.pauseJournalBtn) {
    hudRefs.pauseJournalBtn.addEventListener("click", function () {
      gameState.screenMode = "playing";
      if (hudRefs.pauseOverlay) hudRefs.pauseOverlay.classList.add("hidden");
      toggleInventoryModal(true);
    });
  }
  if (hudRefs.pauseCampBtn) {
    hudRefs.pauseCampBtn.addEventListener("click", function () {
      gameState.screenMode = "playing";
      if (hudRefs.pauseOverlay) hudRefs.pauseOverlay.classList.add("hidden");
      toggleSurvivalModal(true);
    });
  }
  if (hudRefs.pauseSaveBtn) {
    hudRefs.pauseSaveBtn.addEventListener("click", function () { saveGameToCloud({ reason: "manual" }); });
  }
  if (hudRefs.pauseLoadBtn) {
    hudRefs.pauseLoadBtn.addEventListener("click", async function () {
      if (await loadGameFromCloud(gameState.gameMode, false)) {
        togglePauseMenu(false);
      }
    });
  }
  if (hudRefs.pauseTitleBtn) {
    hudRefs.pauseTitleBtn.addEventListener("click", handlePauseLeaveClick);
  }
  if (hudRefs.endingExploreBtn) {
    hudRefs.endingExploreBtn.addEventListener("click", function () {
      gameState.screenMode = "playing";
      if (hudRefs.endingOverlay) hudRefs.endingOverlay.classList.add("hidden");
    });
  }
  if (hudRefs.endingRestartBtn) {
    hudRefs.endingRestartBtn.addEventListener("click", startNewAdventure);
  }

  updateSaveButtonsAvailability();
}

export function applyGraphicsSettings(qualityName, skipSave) {
  const q = GRAPHICS_PRESETS[qualityName] ? qualityName : "medium";
  const preset = GRAPHICS_PRESETS[q];
  gameState.graphicsQuality = q;

  CONFIG.propDrawRadius = preset.propDrawRadius;
  CONFIG.landmarkDrawRadius = preset.landmarkDrawRadius;
  if (preset.chunkLoadRadius) CONFIG.chunkLoadRadius = preset.chunkLoadRadius;
  if (preset.chunkUnloadRadius) CONFIG.chunkUnloadRadius = preset.chunkUnloadRadius;
  updateWorldStreaming(true);

  if (refs.renderer) {
    refs.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatioCap));
    refs.renderer.shadowMap.enabled = preset.shadows;
    refs.renderer.setSize(window.innerWidth, window.innerHeight);
  }
  if (refs.sunLight) {
    refs.sunLight.castShadow = preset.shadows;
    if (refs.sunLight.shadow && refs.sunLight.shadow.mapSize.width !== preset.shadowSize) {
      refs.sunLight.shadow.mapSize.width = preset.shadowSize;
      refs.sunLight.shadow.mapSize.height = preset.shadowSize;
      if (refs.sunLight.shadow.map) {
        refs.sunLight.shadow.map.dispose();
        refs.sunLight.shadow.map = null;
      }
    }
  }
  if (refs.scene && refs.scene.fog) {
    refs.scene.fog.density = preset.fogDensity;
  }

  const gfxBtns = document.querySelectorAll(".gfx-btn[data-gfx]");
  for (let i = 0; i < gfxBtns.length; i++) {
    gfxBtns[i].classList.toggle("active", gfxBtns[i].getAttribute("data-gfx") === q);
  }

  if (!skipSave) {
    saveUserPrefs();
    showCombatToast("Graphics set to " + q.toUpperCase(), 1.2);
  }
}

function clampSetting(val, min, max, fallback) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function ensureSettingsObj() {
  if (!gameState.settings) {
    gameState.settings = {
      sfxVolume: DEFAULT_SETTINGS.sfxVolume,
      musicVolume: DEFAULT_SETTINGS.musicVolume,
      mouseSensitivity: DEFAULT_SETTINGS.mouseSensitivity,
      invertY: DEFAULT_SETTINGS.invertY,
      fov: DEFAULT_SETTINGS.fov,
      cameraShake: DEFAULT_SETTINGS.cameraShake,
      showDamageNumbers: DEFAULT_SETTINGS.showDamageNumbers,
      showFpsCounter: DEFAULT_SETTINGS.showFpsCounter,
      uiScale: DEFAULT_SETTINGS.uiScale
    };
  }
  return gameState.settings;
}

export function saveUserPrefs() {
  const s = ensureSettingsObj();
  try {
    localStorage.setItem("aethelgard_graphics_v1", JSON.stringify({
      quality: gameState.graphicsQuality,
      sound: gameState.soundEnabled,
      sfxVolume: s.sfxVolume,
      musicVolume: s.musicVolume,
      mouseSensitivity: s.mouseSensitivity,
      invertY: s.invertY,
      fov: s.fov,
      cameraShake: s.cameraShake,
      showDamageNumbers: s.showDamageNumbers,
      showFpsCounter: s.showFpsCounter,
      uiScale: s.uiScale
    }));
  } catch (_) {}
}

export function applyLiveSettingsEffects() {
  const s = ensureSettingsObj();
  const uiScale = clampSetting(s.uiScale, 0.8, 1.25, DEFAULT_SETTINGS.uiScale);
  s.uiScale = uiScale;
  if (typeof document !== "undefined" && document.documentElement && document.documentElement.style && document.documentElement.style.setProperty) {
    document.documentElement.style.setProperty("--hud-scale", uiScale.toFixed(2));
  }
  const fpsEl = typeof document !== "undefined" ? document.getElementById("fps-counter") : null;
  if (fpsEl) fpsEl.classList.toggle("hidden", s.showFpsCounter === false);
  if (s.showDamageNumbers === false) clearFloatingDamages();
  if (s.cameraShake === false) {
    gameState.camShakeTimer = 0;
    gameState.camShakeStrength = 0;
  }
  updateSoundButtonsUI();
  MusicEngine.syncVolume();
}

export function syncSettingsModalUI() {
  if (typeof document === "undefined") return;
  const s = ensureSettingsObj();
  const fovSlider = document.getElementById("set-fov-slider");
  const fovVal = document.getElementById("set-fov-val");
  if (fovSlider) fovSlider.value = String(Math.round(s.fov));
  if (fovVal) fovVal.textContent = Math.round(s.fov) + "°";

  const scaleSlider = document.getElementById("set-ui-scale-slider");
  const scaleVal = document.getElementById("set-ui-scale-val");
  const curScale = clampSetting(s.uiScale, 0.8, 1.25, DEFAULT_SETTINGS.uiScale);
  if (scaleSlider) scaleSlider.value = curScale.toFixed(2);
  if (scaleVal) scaleVal.textContent = Math.round(curScale * 100) + "%";

  const showFpsEl = document.getElementById("set-show-fps");
  if (showFpsEl) showFpsEl.checked = s.showFpsCounter !== false;

  const soundEl = document.getElementById("set-sound-enabled");
  if (soundEl) soundEl.checked = Boolean(gameState.soundEnabled);

  const sfxSlider = document.getElementById("set-sfx-vol");
  const sfxVal = document.getElementById("set-sfx-vol-val");
  const sfxPct = Math.round(s.sfxVolume * 100);
  if (sfxSlider) sfxSlider.value = String(sfxPct);
  if (sfxVal) sfxVal.textContent = sfxPct + "%";

  const musicSlider = document.getElementById("set-music-vol");
  const musicVal = document.getElementById("set-music-vol-val");
  const musicPct = Math.round(s.musicVolume * 100);
  if (musicSlider) musicSlider.value = String(musicPct);
  if (musicVal) musicVal.textContent = musicPct + "%";

  const sensSlider = document.getElementById("set-sens-slider");
  const sensVal = document.getElementById("set-sens-val");
  if (sensSlider) sensSlider.value = s.mouseSensitivity.toFixed(1);
  if (sensVal) sensVal.textContent = s.mouseSensitivity.toFixed(1) + "x";

  const invertEl = document.getElementById("set-invert-y");
  if (invertEl) invertEl.checked = Boolean(s.invertY);

  const shakeEl = document.getElementById("set-cam-shake");
  if (shakeEl) shakeEl.checked = s.cameraShake !== false;

  const dmgEl = document.getElementById("set-dmg-nums");
  if (dmgEl) dmgEl.checked = s.showDamageNumbers !== false;
}

export function toggleSettingsModal(forceOpen) {
  const overlay = typeof document !== "undefined" ? document.getElementById("settings-overlay") : null;
  const next = typeof forceOpen === "boolean" ? forceOpen : !gameState.settingsOpen;
  gameState.settingsOpen = next;
  if (overlay) overlay.classList.toggle("hidden", !next);
  if (next) syncSettingsModalUI();
}

export function resetSettingsToDefaults() {
  const s = ensureSettingsObj();
  gameState.soundEnabled = DEFAULT_SETTINGS.sound;
  s.sfxVolume = DEFAULT_SETTINGS.sfxVolume;
  s.musicVolume = DEFAULT_SETTINGS.musicVolume;
  s.mouseSensitivity = DEFAULT_SETTINGS.mouseSensitivity;
  s.invertY = DEFAULT_SETTINGS.invertY;
  s.fov = DEFAULT_SETTINGS.fov;
  s.cameraShake = DEFAULT_SETTINGS.cameraShake;
  s.showDamageNumbers = DEFAULT_SETTINGS.showDamageNumbers;
  s.showFpsCounter = DEFAULT_SETTINGS.showFpsCounter;
  s.uiScale = DEFAULT_SETTINGS.uiScale;
  applyGraphicsSettings(DEFAULT_SETTINGS.quality, true);
  applyLiveSettingsEffects();
  syncSettingsModalUI();
  saveUserPrefs();
  showCombatToast("Settings reset to defaults", 1.2);
}

export function updateSoundButtonsUI() {
  const s1 = document.getElementById("start-sound-btn");
  const s2 = document.getElementById("pause-sound-btn");
  const label = gameState.soundEnabled ? "Sound: ON" : "Sound: OFF";
  [s1, s2].forEach(function (btn) {
    if (!btn) return;
    btn.textContent = label;
    btn.classList.toggle("active", gameState.soundEnabled);
  });
}

export function toggleSoundEnabled() {
  gameState.soundEnabled = !gameState.soundEnabled;
  if (gameState.soundEnabled) SoundFX.uiClick();
  updateSoundButtonsUI();
  syncSettingsModalUI();
  saveUserPrefs();
}

export function loadGraphicsAndAudioPrefs() {
  const s = ensureSettingsObj();
  try {
    const raw = localStorage.getItem("aethelgard_graphics_v1");
    if (!raw) {
      applyLiveSettingsEffects();
      return;
    }
    const prefs = JSON.parse(raw);
    if (prefs && GRAPHICS_PRESETS[prefs.quality]) {
      gameState.graphicsQuality = prefs.quality;
    }
    if (prefs && typeof prefs.sound === "boolean") {
      gameState.soundEnabled = prefs.sound;
    }
    if (prefs && typeof prefs.sfxVolume !== "undefined") {
      s.sfxVolume = clampSetting(prefs.sfxVolume, 0, 1, DEFAULT_SETTINGS.sfxVolume);
    }
    if (prefs && typeof prefs.musicVolume !== "undefined") {
      s.musicVolume = clampSetting(prefs.musicVolume, 0, 1, DEFAULT_SETTINGS.musicVolume);
    }
    if (prefs && typeof prefs.mouseSensitivity !== "undefined") {
      s.mouseSensitivity = clampSetting(prefs.mouseSensitivity, 0.3, 2.5, DEFAULT_SETTINGS.mouseSensitivity);
    }
    if (prefs && typeof prefs.invertY === "boolean") {
      s.invertY = prefs.invertY;
    }
    if (prefs && typeof prefs.fov !== "undefined") {
      s.fov = Math.round(clampSetting(prefs.fov, 50, 85, DEFAULT_SETTINGS.fov));
    }
    if (prefs && typeof prefs.cameraShake === "boolean") {
      s.cameraShake = prefs.cameraShake;
    }
    if (prefs && typeof prefs.showDamageNumbers === "boolean") {
      s.showDamageNumbers = prefs.showDamageNumbers;
    }
    if (prefs && typeof prefs.showFpsCounter === "boolean") {
      s.showFpsCounter = prefs.showFpsCounter;
    }
    if (prefs && typeof prefs.uiScale !== "undefined") {
      s.uiScale = clampSetting(prefs.uiScale, 0.8, 1.25, DEFAULT_SETTINGS.uiScale);
    }
  } catch (_) {}
  applyLiveSettingsEffects();
}

export function setupPhase11Settings() {
  const gfxBtns = document.querySelectorAll(".gfx-btn[data-gfx]");
  for (let i = 0; i < gfxBtns.length; i++) {
    gfxBtns[i].addEventListener("click", function () {
      SoundFX.unlock();
      SoundFX.uiClick();
      applyGraphicsSettings(this.getAttribute("data-gfx"), false);
    });
  }
  const s1 = document.getElementById("start-sound-btn");
  const s2 = document.getElementById("pause-sound-btn");
  [s1, s2].forEach(function (btn) {
    if (btn) btn.addEventListener("click", toggleSoundEnabled);
  });

  const startSetBtn = document.getElementById("start-settings-btn");
  const pauseSetBtn = document.getElementById("pause-settings-btn");
  [startSetBtn, pauseSetBtn].forEach(function (btn) {
    if (btn) {
      btn.addEventListener("click", function () {
        SoundFX.unlock();
        SoundFX.uiClick();
        toggleSettingsModal(true);
      });
    }
  });

  const settingsOverlay = document.getElementById("settings-overlay");
  if (settingsOverlay) {
    settingsOverlay.addEventListener("click", function (e) {
      if (e.target === settingsOverlay) toggleSettingsModal(false);
    });
  }
  const closeBtn = document.getElementById("settings-close-btn");
  const doneBtn = document.getElementById("settings-done-btn");
  [closeBtn, doneBtn].forEach(function (btn) {
    if (btn) {
      btn.addEventListener("click", function () {
        SoundFX.uiClick();
        toggleSettingsModal(false);
      });
    }
  });
  const resetBtn = document.getElementById("settings-reset-btn");
  if (resetBtn) {
    resetBtn.addEventListener("click", function () {
      SoundFX.uiClick();
      resetSettingsToDefaults();
    });
  }
  const replayTutBtn = document.getElementById("settings-replay-tut-btn");
  if (replayTutBtn) {
    replayTutBtn.addEventListener("click", function () {
      SoundFX.uiClick();
      toggleSettingsModal(false);
      if (gameState.screenMode === "paused") togglePauseMenu(false);
      else if (gameState.screenMode === "start") startNewMode(gameState.gameMode || "story");
      startOnboardingTutorial(true);
    });
  }

  const s = ensureSettingsObj();
  const bindSetting = function (id, evt, handler) {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener(evt, function () {
      handler(el);
      applyLiveSettingsEffects();
      syncSettingsModalUI();
      saveUserPrefs();
    });
  };

  bindSetting("set-sound-enabled", "change", function (el) {
    gameState.soundEnabled = Boolean(el.checked);
    if (gameState.soundEnabled) SoundFX.uiClick();
  });
  bindSetting("set-sfx-vol", "input", function (el) {
    s.sfxVolume = clampSetting(Number(el.value) / 100, 0, 1, DEFAULT_SETTINGS.sfxVolume);
  });
  bindSetting("set-music-vol", "input", function (el) {
    s.musicVolume = clampSetting(Number(el.value) / 100, 0, 1, DEFAULT_SETTINGS.musicVolume);
  });
  bindSetting("set-sens-slider", "input", function (el) {
    s.mouseSensitivity = clampSetting(el.value, 0.3, 2.5, DEFAULT_SETTINGS.mouseSensitivity);
  });
  bindSetting("set-invert-y", "change", function (el) {
    s.invertY = Boolean(el.checked);
  });
  bindSetting("set-fov-slider", "input", function (el) {
    s.fov = Math.round(clampSetting(el.value, 50, 85, DEFAULT_SETTINGS.fov));
  });
  bindSetting("set-ui-scale-slider", "input", function (el) {
    s.uiScale = Number(clampSetting(el.value, 0.8, 1.25, DEFAULT_SETTINGS.uiScale).toFixed(2));
  });
  bindSetting("set-show-fps", "change", function (el) {
    s.showFpsCounter = Boolean(el.checked);
  });
  bindSetting("set-cam-shake", "change", function (el) {
    s.cameraShake = Boolean(el.checked);
  });
  bindSetting("set-dmg-nums", "change", function (el) {
    s.showDamageNumbers = Boolean(el.checked);
  });

  applyLiveSettingsEffects();
  syncSettingsModalUI();
}

