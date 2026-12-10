// ============================================================================
// AETHELGARD — EXPRESS WEB SERVER (/server/index.js)
// Serves /client, connects MongoDB Atlas via Mongoose, and runs session auth.
// ============================================================================
import "dotenv/config";
import crypto from "crypto";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import session from "express-session";
import MongoStore from "connect-mongo";
import mongoose from "mongoose";
import { Server as SocketIOServer } from "socket.io";
import { connectToDatabase, getDatabaseStatus } from "./db.js";
import authRouter, { SESSION_COOKIE_NAME } from "./routes/auth.js";
import saveRouter from "./routes/save.js";
import friendsRouter from "./routes/friends.js";
import leaderboardRouter from "./routes/leaderboard.js";
import discoveriesRouter from "./routes/discoveries.js";
import { createMultiplayerController } from "./multiplayer/rooms.js";
import { attachPresenceIO } from "./presence.js";
import { GAME_CATALOG } from "../client/js/catalog.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const clientDir = path.resolve(__dirname, "..", "client");
const isSecureCookie =
  process.env.COOKIE_SECURE === "true" || process.env.NODE_ENV === "production";

if (isSecureCookie) {
  app.set("trust proxy", 1);
}

app.disable("x-powered-by");

// Connect to MongoDB Atlas (non-fatal if .env MONGODB_URI still needs user input)
const dbInit = await connectToDatabase();

// Session signing secret from .env
let sessionSecret = process.env.SESSION_SECRET ? process.env.SESSION_SECRET.trim() : "";
if (!sessionSecret || sessionSecret.length < 32 || sessionSecret.includes("replace-with-a-long")) {
  sessionSecret = crypto.randomBytes(48).toString("hex");
  console.warn("[Session] SESSION_SECRET missing or weak in .env; generated a temporary runtime secret.");
}

const VERCEL_PROJECT_ORIGIN_RE = /^https:\/\/aethelgard(-[a-z0-9-]+)?\.vercel\.app$/i;
const EXTRA_ORIGINS = new Set(
  String(process.env.CLIENT_ORIGIN || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
);

function isAllowedCrossOrigin(origin) {
  if (!origin || typeof origin !== "string") return false;
  if (origin === "https://aethelgard-jb.vercel.app") return true;
  if (VERCEL_PROJECT_ORIGIN_RE.test(origin)) return true;
  return EXTRA_ORIGINS.has(origin);
}

// Security response headers & cross-origin support for Vercel -> Render
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "same-origin");

  const origin = req.headers && req.headers.origin;
  if (origin && isAllowedCrossOrigin(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Vary", "Origin");
    if (req.method === "OPTIONS") {
      return res.sendStatus(204);
    }
  }
  return next();
});

// Strict JSON body parsing (16 KB limit)
app.use(express.json({ limit: "16kb" }));
app.use((err, req, res, next) => {
  if (err && err.type === "entity.parse.failed") {
    return res.status(400).json({ ok: false, error: "Invalid JSON request body." });
  }
  return next(err);
});

// Persistent MongoDB session store when Atlas is connected; memory fallback before setup
const sessionConfig = {
  name: SESSION_COOKIE_NAME,
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: isSecureCookie ? "none" : "lax",
    secure: isSecureCookie,
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  }
};

if (dbInit.connected) {
  sessionConfig.store = MongoStore.create({
    client: mongoose.connection.getClient(),
    collectionName: "sessions",
    ttl: 7 * 24 * 60 * 60,
    touchAfter: 24 * 3600
  });
}

const sessionMiddleware = session(sessionConfig);
app.use(sessionMiddleware);

function isSameOriginRequest(req) {
  const host = req.headers && req.headers.host;
  const origin = req.headers && req.headers.origin;
  if (!origin) return true;
  if (isAllowedCrossOrigin(origin)) return true;
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch (_) {
    return false;
  }
}

// Guard state-changing API routes against cross-origin browser submissions
app.use("/api", (req, res, next) => {
  if (req.method !== "GET" && req.method !== "HEAD" && req.method !== "OPTIONS") {
    if (!isSameOriginRequest(req)) {
      return res.status(403).json({ ok: false, error: "Forbidden: cross-origin request rejected." });
    }
  }
  return next();
});

// Dedicated auth pages
app.get("/login", (req, res) => {
  res.sendFile(path.join(clientDir, "login.html"));
});

app.get("/register", (req, res) => {
  res.sendFile(path.join(clientDir, "register.html"));
});

app.get("/logout", (req, res) => {
  res.sendFile(path.join(clientDir, "logout.html"));
});

app.get("/friends", (req, res) => {
  res.sendFile(path.join(clientDir, "friends.html"));
});

// API endpoints
app.use("/api/auth", authRouter);
app.use("/api/save", saveRouter);
app.use("/api/friends", friendsRouter);
app.use("/api/leaderboard", leaderboardRouter);
app.use("/api/discoveries", discoveriesRouter);

app.get("/api/catalog", (_req, res) => {
  res.json({ ok: true, catalog: GAME_CATALOG });
});

app.get("/api/health", (req, res) => {
  const dbStatus = getDatabaseStatus();
  res.json({
    ok: true,
    game: "Aethelgard",
    dbConnected: dbStatus.connected,
    dbConfigured: dbStatus.configured,
    time: new Date().toISOString()
  });
});

// Reject unknown API endpoints as JSON 404 rather than HTML
app.use("/api", (req, res) => {
  res.status(404).json({ ok: false, error: "API endpoint not found." });
});

// Serve static HTML, CSS, and ES module JS files from /client
app.use(express.static(clientDir));

// Fallback to client/index.html for unknown GET routes
app.get("*", (req, res) => {
  res.sendFile(path.join(clientDir, "index.html"));
});

const httpServer = http.createServer(app);
const io = new SocketIOServer(httpServer, {
  cors: {
    origin: (origin, cb) => {
      if (!origin || isAllowedCrossOrigin(origin)) return cb(null, true);
      return cb(null, false);
    },
    credentials: true
  },
  allowRequest: (req, cb) => {
    if (!isSameOriginRequest(req)) {
      return cb("Cross-origin WebSocket rejected.", false);
    }
    return cb(null, true);
  }
});

// Share Express session middleware with Socket.IO so only logged-in users can connect
io.engine.use(sessionMiddleware);
attachPresenceIO(io);
createMultiplayerController(io);

httpServer.listen(PORT, () => {
  console.log(`Aethelgard server is running at http://localhost:${PORT}`);
  console.log("Auth pages: /register, /login, /logout");
  console.log("Multiplayer: Socket.IO Survival rooms (max 4 players)");
  console.log("Press Ctrl+C to stop.");
});
