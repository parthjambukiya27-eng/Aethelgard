// ============================================================================
// GAME SAVE MONGOOSE MODEL (/server/models/GameSave.js)
// Stores one per-user cloud save document linked strictly via userId.
// ============================================================================
import mongoose from "mongoose";

const pointSchema = new mongoose.Schema(
  {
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
      unique: true,
      index: true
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
        enum: ["sword", "bow", "spear", "dualswords"],
        default: "sword"
      },
      hasSpear: { type: Boolean, default: true },
      levels: {
        sword: { type: Number, default: 1, min: 1, max: 4 },
        bow: { type: Number, default: 1, min: 1, max: 4 },
        spear: { type: Number, default: 1, min: 1, max: 4 },
        dualswords: { type: Number, default: 1, min: 1, max: 4 }
      }
    },
    rides: {
      active: {
        type: String,
        enum: ["foot", "horse", "chariot", "bird"],
        default: "foot"
      },
      birdFuel: { type: Number, default: 100, min: 0, max: 100 },
      horse: { type: pointSchema, default: null },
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
      storyPart: { type: Number, default: 1, min: 1, max: 4 },
      bossDefeated: { type: Boolean, default: false },
      enemiesDefeated: { type: Number, default: 0, min: 0 },
      timeOfDay: { type: Number, default: 0.36, min: 0, max: 1 }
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

const GameSave = mongoose.model("GameSave", gameSaveSchema);

export default GameSave;
