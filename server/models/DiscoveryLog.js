// ============================================================================
// SERVER-VERIFIED HIDDEN DISCOVERY LOG (/server/models/DiscoveryLog.js)
// Persists hidden weapons, hidden spells, 3-key shards & map fragments per
// user account. Written ONLY by server-verified discovery endpoints.
// ============================================================================
import mongoose from "mongoose";

const discoveryHistorySchema = new mongoose.Schema(
  {
    secretId: { type: String, required: true, maxlength: 64 },
    kind: { type: String, required: true, maxlength: 32 },
    claimedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const discoveryLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true
    },
    weapons: { type: [String], default: [] },
    spells: { type: [String], default: [] },
    secretsClaimed: { type: [String], default: [] },
    triVaultKeys: { type: [String], default: [] },
    mapFragments: { type: [String], default: [] },
    history: { type: [discoveryHistorySchema], default: [] }
  },
  {
    timestamps: true
  }
);

const DiscoveryLog = mongoose.model("DiscoveryLog", discoveryLogSchema);

export default DiscoveryLog;
