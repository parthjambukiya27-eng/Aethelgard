// ============================================================================
// FRIEND NOTIFICATION MONGOOSE MODEL (/server/models/FriendNotification.js)
// Persists incoming friend request and acceptance alerts per user in MongoDB.
// ============================================================================
import mongoose from "mongoose";

const friendNotificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    actorUsername: {
      type: String,
      required: true,
      trim: true,
      maxlength: 24
    },
    type: {
      type: String,
      enum: ["friend_request", "friend_accepted"],
      required: true
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200
    },
    read: {
      type: Boolean,
      default: false,
      index: true
    }
  },
  {
    timestamps: true
  }
);

friendNotificationSchema.index({ userId: 1, createdAt: -1 });

const FriendNotification = mongoose.model("FriendNotification", friendNotificationSchema);

export default FriendNotification;
