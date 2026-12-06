// ============================================================================
// FRIENDSHIP MONGOOSE MODEL (/server/models/Friendship.js)
// Stores friend requests, accepted friendships, cooldown declines & blocks.
// Canonical pairKey enforces a single authoritative record per user pair.
// ============================================================================
import mongoose from "mongoose";

export function makePairKey(idA, idB) {
  const a = String(idA);
  const b = String(idB);
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

const friendshipSchema = new mongoose.Schema(
  {
    pairKey: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    requesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    status: {
      type: String,
      enum: ["pending", "accepted", "declined", "blocked"],
      required: true,
      index: true
    },
    blockedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    declinedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

friendshipSchema.index({ requesterId: 1, status: 1 });
friendshipSchema.index({ recipientId: 1, status: 1 });

const Friendship = mongoose.model("Friendship", friendshipSchema);

export default Friendship;
