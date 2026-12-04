// ============================================================================
// MONGODB ATLAS CONNECTION HELPER (/server/db.js)
// ============================================================================
import mongoose from "mongoose";
import GameSave from "./models/GameSave.js";

let lastDbError = null;

export function isMongoUriConfigured(uri) {
  if (typeof uri !== "string") return false;
  const trimmed = uri.trim().replace(/^["']|["']$/g, "").trim();
  if (!trimmed) return false;
  if (!trimmed.startsWith("mongodb://") && !trimmed.startsWith("mongodb+srv://")) {
    return false;
  }
  if (
    trimmed.includes("<db_username>") ||
    trimmed.includes("<db_password>") ||
    trimmed.includes("<cluster-host>")
  ) {
    return false;
  }
  return true;
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}

export function getDatabaseStatus() {
  return {
    connected: isDatabaseConnected(),
    configured: isMongoUriConfigured(process.env.MONGODB_URI),
    error: lastDbError
  };
}

function getMongoUriHint(uri) {
  if (!uri.includes("@")) {
    return "Missing '@' between credentials and cluster host (if your password contains '#', dotenv stops reading at '#' unless wrapped in double quotes and '#' is encoded as %23).";
  }
  const atCount = (uri.match(/@/g) || []).length;
  if (atCount > 1) {
    return "Multiple '@' symbols found — if your password contains '@', replace '@' with '%40'.";
  }
  if (/[<>]/.test(uri)) {
    return "Angle brackets '<' or '>' are still in the URI — remove them around your username and password.";
  }
  if (/\s/.test(uri)) {
    return "Spaces or line breaks found inside MONGODB_URI — keep the whole URI on a single line with no spaces.";
  }
  const afterProtocol = uri.replace(/^mongodb(\+srv)?:\/\//, "");
  const [creds, hostPart] = afterProtocol.split("@");
  if (!creds || !creds.includes(":")) {
    return "Credentials must be in 'username:password@cluster...' format.";
  }
  if (!hostPart || !hostPart.includes(".")) {
    return "Cluster hostname looks incomplete after '@'. Expected something like 'cluster0.xxxxx.mongodb.net/aethelgard?...'.";
  }
  return "If your password has special characters (@ : / ? # % & +), URL-encode them (e.g. @ -> %40, # -> %23, : -> %3A, ? -> %3F) and keep the URI on one line.";
}

export async function connectToDatabase() {
  const rawUri = process.env.MONGODB_URI ? process.env.MONGODB_URI.trim() : "";
  const uri = rawUri.replace(/^["']|["']$/g, "").trim();
  if (!isMongoUriConfigured(uri)) {
    lastDbError = "MONGODB_URI is not configured in .env yet.";
    console.warn("[MongoDB] MONGODB_URI in .env still uses placeholders or is empty. Add your Atlas connection string to enable Register/Login.");
    return { connected: false, reason: "not_configured" };
  }

  try {
    mongoose.set("strictQuery", true);
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 6000
    });
    lastDbError = null;
    await GameSave.syncIndexes().catch(() => {});
    console.log("[MongoDB] Connected to MongoDB Atlas cleanly.");
    return { connected: true };
  } catch (err) {
    lastDbError = err && err.message ? err.message : "Failed to connect to MongoDB Atlas.";
    console.error("[MongoDB] Connection error:", lastDbError);
    if (lastDbError.toLowerCase().includes("invalid connection string")) {
      console.error("[MongoDB] Hint:", getMongoUriHint(uri));
    }
    return { connected: false, reason: lastDbError };
  }
}
