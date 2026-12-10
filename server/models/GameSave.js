// ============================================================================
// GAME SAVE MONGOOSE MODEL (/server/models/GameSave.js)
// Stores separate per-user, per-mode ("story" | "survival") save documents.
// ============================================================================
import mongoose from "mongoose";
import { VALID_WEAPON_IDS, VALID_SPELL_IDS, VALID_VEHICLE_IDS } from "../../client/js/catalog.js";

const pointSchema = new mongoose.Schema(
  {
    x: { type: Number, required: true },
    y: { type: Number, required: true },
    z: { type: Number, required: true },
    yaw: { type: Number, default: 0 }
  },
  { _id: false }
);

const campStructureSchema = new mongoose.Schema(
  {
    kind: {
      type: String,
      enum: ["campfire", "tent", "palisade", "watchtower"],
      required: true
    },
    x: { type: Number, required: true },
    y: { type: Number, required: true },
    z: { type: Number, required: true },
    yaw: { type: Number, default: 0 }
  },
  { _id: false }
);

const gameSaveSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    mode: {
      type: String,
      enum: ["story", "survival"],
      required: true,
      default: "story"
    },
    position: {
      type: pointSchema,
      required: true
    },
    health: {
      type: Number,
      required: true,
      min: 1,
      max: 100
    },
    stamina: {
      type: Number,
      required: true,
      min: 0,
      max: 100
    },
    mana: {
      type: Number,
      default: 100,
      min: 0,
      max: 100
    },
    inventory: {
      gold: { type: Number, default: 0, min: 0 },
      arrows: { type: Number, default: 20, min: 0, max: 20 },
      materials: {
        wood: { type: Number, default: 0, min: 0 },
        ore: { type: Number, default: 0, min: 0 },
        crystal: { type: Number, default: 0, min: 0 },
        core: { type: Number, default: 0, min: 0 }
      },
      materialsCollected: {
        wood: { type: Number, default: 0, min: 0 },
        ore: { type: Number, default: 0, min: 0 },
        crystal: { type: Number, default: 0, min: 0 },
        core: { type: Number, default: 0, min: 0 }
      }
    },
    weapons: {
      active: {
        type: String,
        enum: VALID_WEAPON_IDS,
        default: "sword"
      },
      hasSpear: { type: Boolean, default: true },
      levels: {
        sword: { type: Number, default: 1, min: 1, max: 4 },
        bow: { type: Number, default: 1, min: 1, max: 4 },
        spear: { type: Number, default: 1, min: 1, max: 4 },
        dualswords: { type: Number, default: 1, min: 1, max: 4 },
        axe: { type: Number, default: 1, min: 1, max: 4 },
        hammer: { type: Number, default: 1, min: 1, max: 4 }
      }
    },
    spells: {
      active: {
        type: String,
        enum: VALID_SPELL_IDS,
        default: "fireball"
      },
      levels: {
        fireball: { type: Number, default: 1, min: 1, max: 4 },
        freeze: { type: Number, default: 1, min: 1, max: 4 },
        lightning: { type: Number, default: 1, min: 1, max: 4 },
        heal: { type: Number, default: 1, min: 1, max: 4 },
        shield: { type: Number, default: 1, min: 1, max: 4 },
        dash: { type: Number, default: 1, min: 1, max: 4 }
      }
    },
    rides: {
      active: {
        type: String,
        enum: ["foot", ...VALID_VEHICLE_IDS],
        default: "foot"
      },
      birdFuel: { type: Number, default: 100, min: 0, max: 100 },
      horse: { type: pointSchema, default: null },
      camel: { type: pointSchema, default: null },
      elephant: { type: pointSchema, default: null },
      chariot: { type: pointSchema, default: null },
      bird: { type: pointSchema, default: null }
    },
    quests: {
      q1: { type: String, enum: ["available", "active", "completed"], default: "available" },
      q2: { type: String, enum: ["available", "active", "completed"], default: "available" },
      q3: { type: String, enum: ["available", "active", "completed"], default: "available" },
      q4: { type: String, enum: ["available", "active", "completed"], default: "available" },
      q5: { type: String, enum: ["available", "active", "completed"], default: "available" }
    },
    world: {
      storyPart: { type: Number, default: 1, min: 1, max: 99 },
      bossDefeated: { type: Boolean, default: false },
      enemiesDefeated: { type: Number, default: 0, min: 0 },
      timeOfDay: { type: Number, default: 0.36, min: 0, max: 1 }
    },
    story: {
      chapter: { type: Number, default: 1, min: 1, max: 99 },
      unlockedWeapons: { type: [String], default: ["sword"] },
      unlockedSpells: { type: [String], default: [] },
      unlockedMounts: { type: [String], default: [] },
      bossesDefeated: { type: [String], default: [] },
      seenCutscenes: { type: [Number], default: [] }
    },
    survival: {
      level: { type: Number, default: 1, min: 1 },
      hunger: { type: Number, default: 100, min: 0, max: 100 },
      rations: { type: Number, default: 2, min: 0 },
      daysSurvived: { type: Number, default: 0, min: 0 },
      nightKills: { type: Number, default: 0, min: 0 },
      campStructures: { type: [campStructureSchema], default: [] }
    },
    ownership: {
      weapons: { type: [String], default: ["sword"] },
      spells: { type: [String], default: [] },
      vehicles: { type: [String], default: [] }
    },
    oath: {
      rank: { type: Number, default: 1, min: 1, max: 20 },
      xp: { type: Number, default: 0, min: 0 },
      embers: { type: Number, default: 1, min: 0 },
      unlockedEchoKinds: { type: [String], default: ["sentinel"] },
      activeEchoLoadout: { type: [String], default: ["sentinel"] },
      allyStats: { type: mongoose.Schema.Types.Mixed, default: { sentinel: { level: 1, xp: 0, kills: 0 } } },
      allyCommand: { type: String, enum: ["follow", "attack", "guard"], default: "follow" },
      bindPity: { type: mongoose.Schema.Types.Mixed, default: {} },
      veiledClears: { type: Number, default: 0, min: 0 }
    },
    hiddenGear: {
      weapon: { type: String, default: "", maxlength: 48 },
      spell: { type: String, default: "", maxlength: 48 }
    },
    dungeonLog: {
      foundIds: { type: [String], default: [] },
      clearedCounts: { type: mongoose.Schema.Types.Mixed, default: {} },
      bestTimes: { type: mongoose.Schema.Types.Mixed, default: {} }
    },
    checkpointReason: {
      type: String,
      default: "manual",
      maxlength: 40
    },
    savedAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

gameSaveSchema.index({ userId: 1, mode: 1 }, { unique: true });

const GameSave = mongoose.model("GameSave", gameSaveSchema);

export default GameSave;
