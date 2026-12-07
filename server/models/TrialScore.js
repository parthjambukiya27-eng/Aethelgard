// ============================================================================
// ENDLESS TRIAL LEADERBOARD MODEL (/server/models/TrialScore.js)
// Persists top Endless Trial wave, score, kills & duration per run.
// ============================================================================
import mongoose from "mongoose";

const trialScoreSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    username: {
      type: String,
      required: true,
      trim: true,
      maxlength: 32
    },
    score: {
      type: Number,
      required: true,
      min: 0,
      max: 99999999
    },
    wave: {
      type: Number,
      required: true,
      min: 1,
      max: 9999
    },
    kills: {
      type: Number,
      required: true,
      min: 0,
      max: 999999
    },
    oathRank: {
      type: Number,
      default: 1,
      min: 1,
      max: 20
    },
    durationSec: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  {
    timestamps: true
  }
);

trialScoreSchema.index({ score: -1, wave: -1, createdAt: 1 });

const TrialScore = mongoose.model("TrialScore", trialScoreSchema);

export default TrialScore;
