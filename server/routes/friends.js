// ============================================================================
// FRIENDS SYSTEM ROUTES (/server/routes/friends.js)
// Search users, send/accept/decline/cancel requests, remove/block friends,
// online presence, notifications, server-side permissions & anti-spam limits.
// ============================================================================
import express from "express";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import mongoose from "mongoose";
import User from "../models/User.js";
import Friendship, { makePairKey } from "../models/Friendship.js";
import FriendNotification from "../models/FriendNotification.js";
import { getDatabaseStatus, isDatabaseConnected } from "../db.js";
import {
  touchUserPresence,
  getUserPresence,
  emitToUser
} from "../presence.js";

const USERNAME_SEARCH_RE = /^[a-zA-Z0-9_-]{2,24}$/;
const USERNAME_EXACT_RE = /^[a-zA-Z0-9_-]{3,24}$/;
const MAX_PENDING_OUTGOING = 20;
const DEFAULT_DECLINE_COOLDOWN_MS = 5 * 60 * 1000;

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isValidEntityId(id) {
  if (typeof id !== "string" || !id.trim()) return false;
  return mongoose.Types.ObjectId.isValid(id.trim()) || /^[a-zA-Z0-9_-]{4,64}$/.test(id.trim());
}

export function createFriendsRouter({
  UserModel = User,
  FriendshipModel = Friendship,
  NotificationModel = FriendNotification,
  checkDbConnected = isDatabaseConnected,
  getDbStatus = getDatabaseStatus,
  presence = { touchUserPresence, getUserPresence, emitToUser },
  declineCooldownMs = DEFAULT_DECLINE_COOLDOWN_MS,
  requestLimitMax = 10,
  actionLimitMax = 45,
  searchLimitMax = 40
} = {}) {
  const router = express.Router();

  const keyBySessionOrIp = (req) => {
    const uid = req.session && req.session.user && req.session.user.id;
    return uid ? `u:${uid}` : ipKeyGenerator(req.ip || "127.0.0.1");
  };

  const requestSendLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: requestLimitMax,
    keyGenerator: keyBySessionOrIp,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      ok: false,
      error: "Friend request limit reached. Please wait a few minutes before sending more requests."
    }
  });

  const actionLimiter = rateLimit({
    windowMs: 5 * 60 * 1000,
    max: actionLimitMax,
    keyGenerator: keyBySessionOrIp,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      ok: false,
      error: "Too many friend actions too quickly. Please slow down."
    }
  });

  const searchLimiter = rateLimit({
    windowMs: 2 * 60 * 1000,
    max: searchLimitMax,
    keyGenerator: keyBySessionOrIp,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      ok: false,
      error: "Too many user searches. Please wait a moment."
    }
  });

  function requireAuth(req, res, next) {
    const sessionUser = req.session && req.session.user;
    if (!sessionUser || typeof sessionUser.id !== "string" || !sessionUser.id) {
      return res.status(401).json({
        ok: false,
        error: "Authentication required. Please log in to use Friends."
      });
    }
    if (presence && typeof presence.touchUserPresence === "function") {
      presence.touchUserPresence(sessionUser.id);
    }
    return next();
  }

  function requireDatabase(_req, res, next) {
    if (!checkDbConnected()) {
      const status = getDbStatus();
      return res.status(503).json({
        ok: false,
        error: status.configured
          ? "MongoDB Atlas is temporarily unavailable."
          : "MongoDB Atlas is not configured in .env yet."
      });
    }
    return next();
  }

  async function resolveTargetUser(body) {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return { error: "Invalid request payload.", status: 400 };
    }
    if (typeof body.userId === "string" && isValidEntityId(body.userId)) {
      const u = await UserModel.findById(body.userId.trim()).select("_id username usernameLower").lean();
      return u ? { user: u } : { error: "Player account not found.", status: 404 };
    }
    if (typeof body.username === "string") {
      const clean = body.username.trim();
      if (!USERNAME_EXACT_RE.test(clean)) {
        return { error: "Enter a valid username (3-24 characters, letters/numbers/_/-).", status: 400 };
      }
      const u = await UserModel.findOne({ usernameLower: clean.toLowerCase() })
        .select("_id username usernameLower")
        .lean();
      return u ? { user: u } : { error: "Player account not found.", status: 404 };
    }
    return { error: "Target username or userId is required.", status: 400 };
  }

  // GET /api/friends/summary — lightweight badge count for Start/Pause menus
  router.get("/summary", requireAuth, requireDatabase, async (req, res) => {
    try {
      const meId = String(req.session.user.id);
      const [incomingCount, unreadCount, acceptedRows] = await Promise.all([
        FriendshipModel.countDocuments({ recipientId: meId, status: "pending" }),
        NotificationModel.countDocuments({ userId: meId, read: false }),
        FriendshipModel.find({
          status: "accepted",
          $or: [{ requesterId: meId }, { recipientId: meId }]
        }).select("requesterId recipientId").lean()
      ]);

      let onlineFriends = 0;
      for (const row of acceptedRows) {
        const otherId = String(row.requesterId) === meId ? String(row.recipientId) : String(row.requesterId);
        const st = presence.getUserPresence(otherId);
        if (st && st.online) onlineFriends++;
      }

      return res.json({
        ok: true,
        incomingCount,
        unreadCount,
        onlineFriends,
        totalFriends: acceptedRows.length
      });
    } catch (err) {
      console.error("[Friends] Summary error:", err);
      return res.status(500).json({ ok: false, error: "Could not load friends summary." });
    }
  });

  // POST /api/friends/heartbeat — keeps online indicator active while browsing
  router.post("/heartbeat", requireAuth, (_req, res) => {
    return res.json({ ok: true });
  });

  // GET /api/friends — full friends list, pending incoming/outgoing, blocked & notifications
  router.get("/", requireAuth, requireDatabase, async (req, res) => {
    try {
      const meId = String(req.session.user.id);
      const [docs, notifications] = await Promise.all([
        FriendshipModel.find({
          status: { $in: ["pending", "accepted", "blocked"] },
          $or: [{ requesterId: meId }, { recipientId: meId }]
        }).sort({ updatedAt: -1 }).lean(),
        NotificationModel.find({ userId: meId })
          .sort({ createdAt: -1 })
          .limit(25)
          .lean()
      ]);

      const counterpartIds = new Set();
      for (const doc of docs) {
        const otherId = String(doc.requesterId) === meId ? String(doc.recipientId) : String(doc.requesterId);
        counterpartIds.add(otherId);
      }

      const users = counterpartIds.size > 0
        ? await UserModel.find({ _id: { $in: Array.from(counterpartIds) } })
            .select("_id username")
            .lean()
        : [];
      const userMap = new Map(users.map((u) => [String(u._id), u]));

      const friends = [];
      const incoming = [];
      const outgoing = [];
      const blocked = [];

      for (const doc of docs) {
        const otherId = String(doc.requesterId) === meId ? String(doc.recipientId) : String(doc.requesterId);
        const other = userMap.get(otherId);
        if (!other) continue;

        if (doc.status === "accepted") {
          const p = presence.getUserPresence(otherId);
          friends.push({
            requestId: String(doc._id),
            userId: otherId,
            username: other.username,
            online: Boolean(p && p.online),
            inRoom: Boolean(p && p.inRoom),
            statusText: (p && p.statusText) || "Offline",
            since: doc.updatedAt || doc.createdAt
          });
        } else if (doc.status === "pending") {
          if (String(doc.recipientId) === meId) {
            incoming.push({
              requestId: String(doc._id),
              userId: otherId,
              username: other.username,
              createdAt: doc.createdAt
            });
          } else {
            outgoing.push({
              requestId: String(doc._id),
              userId: otherId,
              username: other.username,
              createdAt: doc.createdAt
            });
          }
        } else if (doc.status === "blocked" && String(doc.blockedBy) === meId) {
          blocked.push({
            requestId: String(doc._id),
            userId: otherId,
            username: other.username,
            blockedAt: doc.updatedAt || doc.createdAt
          });
        }
      }

      friends.sort((a, b) => {
        if (a.online !== b.online) return a.online ? -1 : 1;
        return a.username.localeCompare(b.username);
      });

      const unreadCount = notifications.reduce((acc, n) => acc + (n.read ? 0 : 1), 0);

      return res.json({
        ok: true,
        me: {
          id: meId,
          username: String(req.session.user.username)
        },
        friends,
        incoming,
        outgoing,
        blocked,
        notifications: notifications.map((n) => ({
          id: String(n._id),
          type: n.type,
          actorUsername: n.actorUsername,
          message: n.message,
          read: Boolean(n.read),
          createdAt: n.createdAt
        })),
        unreadCount
      });
    } catch (err) {
      console.error("[Friends] Load list error:", err);
      return res.status(500).json({ ok: false, error: "Could not load friends list." });
    }
  });

  // GET /api/friends/search?q=username — search players without exposing emails/blocks
  router.get("/search", requireAuth, searchLimiter, requireDatabase, async (req, res) => {
    try {
      const meId = String(req.session.user.id);
      const rawQuery = req.query && typeof req.query.q === "string" ? req.query.q.trim() : "";
      if (!USERNAME_SEARCH_RE.test(rawQuery)) {
        return res.status(400).json({
          ok: false,
          error: "Search query must be 2-24 characters (letters, numbers, _ or -)."
        });
      }

      const prefixRe = new RegExp("^" + escapeRegex(rawQuery.toLowerCase()));
      const candidates = await UserModel.find({
        usernameLower: prefixRe,
        _id: { $ne: meId }
      })
        .select("_id username")
        .limit(12)
        .lean();

      if (candidates.length === 0) {
        return res.json({ ok: true, results: [] });
      }

      const pairKeys = candidates.map((c) => makePairKey(meId, c._id));
      const rels = await FriendshipModel.find({ pairKey: { $in: pairKeys } }).lean();
      const relByKey = new Map(rels.map((r) => [r.pairKey, r]));

      const results = [];
      for (const cand of candidates) {
        const candId = String(cand._id);
        const rel = relByKey.get(makePairKey(meId, candId));
        if (rel && rel.status === "blocked" && String(rel.blockedBy) !== meId) {
          // Do not expose users who blocked the requester
          continue;
        }

        let relation = "none";
        if (rel) {
          if (rel.status === "accepted") relation = "friends";
          else if (rel.status === "blocked" && String(rel.blockedBy) === meId) relation = "blocked_by_me";
          else if (rel.status === "pending") {
            relation = String(rel.requesterId) === meId ? "outgoing" : "incoming";
          }
        }

        results.push({
          userId: candId,
          username: cand.username,
          relation,
          requestId: rel ? String(rel._id) : null
        });
      }

      return res.json({ ok: true, results });
    } catch (err) {
      console.error("[Friends] Search error:", err);
      return res.status(500).json({ ok: false, error: "Could not search players." });
    }
  });

  // POST /api/friends/request — send a friend request (anti-spam + block checks)
  router.post("/request", requireAuth, requestSendLimiter, requireDatabase, async (req, res) => {
    try {
      const meId = String(req.session.user.id);
      const meName = String(req.session.user.username);

      const resolved = await resolveTargetUser(req.body);
      if (resolved.error) {
        return res.status(resolved.status).json({ ok: false, error: resolved.error });
      }
      const target = resolved.user;
      const targetId = String(target._id);

      if (targetId === meId) {
        return res.status(400).json({ ok: false, error: "You cannot send a friend request to yourself." });
      }

      const pairKey = makePairKey(meId, targetId);
      const existing = await FriendshipModel.findOne({ pairKey });

      if (existing) {
        if (existing.status === "accepted") {
          return res.status(409).json({ ok: false, error: "You are already friends with " + target.username + "." });
        }
        if (existing.status === "blocked") {
          return res.status(403).json({
            ok: false,
            error: String(existing.blockedBy) === meId
              ? "You have blocked this player. Unblock them first to send a request."
              : "Unable to send friend request to this player."
          });
        }
        if (existing.status === "pending") {
          if (String(existing.requesterId) === meId) {
            return res.status(409).json({ ok: false, error: "Friend request already sent to " + target.username + "." });
          }
          return res.status(409).json({
            ok: false,
            error: target.username + " already sent you a friend request. Accept it in Incoming Requests."
          });
        }
        if (existing.status === "declined" && String(existing.requesterId) === meId && existing.declinedAt) {
          const elapsed = Date.now() - new Date(existing.declinedAt).getTime();
          if (elapsed < declineCooldownMs) {
            return res.status(429).json({
              ok: false,
              error: "Please wait a few minutes before sending another friend request to this player."
            });
          }
        }
      }

      const pendingSentCount = await FriendshipModel.countDocuments({
        requesterId: meId,
        status: "pending"
      });
      if (pendingSentCount >= MAX_PENDING_OUTGOING) {
        return res.status(429).json({
          ok: false,
          error: `You can have at most ${MAX_PENDING_OUTGOING} pending outgoing requests at once.`
        });
      }

      let savedDoc;
      if (existing) {
        existing.requesterId = meId;
        existing.recipientId = targetId;
        existing.status = "pending";
        existing.blockedBy = null;
        existing.declinedAt = null;
        savedDoc = await existing.save();
      } else {
        savedDoc = await FriendshipModel.create({
          pairKey,
          requesterId: meId,
          recipientId: targetId,
          status: "pending",
          blockedBy: null,
          declinedAt: null
        });
      }

      const notif = await NotificationModel.create({
        userId: targetId,
        actorId: meId,
        actorUsername: meName,
        type: "friend_request",
        message: `${meName} sent you a friend request.`,
        read: false
      });

      presence.emitToUser(targetId, "friends:notify", {
        id: String(notif._id),
        type: "friend_request",
        actorUsername: meName,
        message: notif.message,
        createdAt: notif.createdAt
      });

      return res.status(201).json({
        ok: true,
        requestId: String(savedDoc._id),
        status: "pending",
        recipient: {
          userId: targetId,
          username: target.username
        }
      });
    } catch (err) {
      console.error("[Friends] Send request error:", err);
      return res.status(500).json({ ok: false, error: "Could not send friend request." });
    }
  });

  // POST /api/friends/accept/:id — only recipient of pending request may accept
  router.post("/accept/:id", requireAuth, actionLimiter, requireDatabase, async (req, res) => {
    try {
      const meId = String(req.session.user.id);
      const meName = String(req.session.user.username);
      const reqId = req.params.id;
      if (!isValidEntityId(reqId)) {
        return res.status(400).json({ ok: false, error: "Invalid request ID." });
      }

      const doc = await FriendshipModel.findById(reqId.trim());
      if (!doc) {
        return res.status(404).json({ ok: false, error: "Friend request not found." });
      }
      if (String(doc.recipientId) !== meId) {
        return res.status(403).json({ ok: false, error: "Forbidden: only the recipient can accept this request." });
      }
      if (doc.status !== "pending") {
        return res.status(409).json({ ok: false, error: "This friend request is no longer pending." });
      }

      doc.status = "accepted";
      doc.declinedAt = null;
      await doc.save();

      const requesterId = String(doc.requesterId);
      await NotificationModel.updateMany(
        { userId: meId, actorId: requesterId, type: "friend_request", read: false },
        { $set: { read: true } }
      );

      const notif = await NotificationModel.create({
        userId: requesterId,
        actorId: meId,
        actorUsername: meName,
        type: "friend_accepted",
        message: `${meName} accepted your friend request.`,
        read: false
      });

      presence.emitToUser(requesterId, "friends:notify", {
        id: String(notif._id),
        type: "friend_accepted",
        actorUsername: meName,
        message: notif.message,
        createdAt: notif.createdAt
      });

      return res.json({ ok: true, status: "accepted" });
    } catch (err) {
      console.error("[Friends] Accept error:", err);
      return res.status(500).json({ ok: false, error: "Could not accept friend request." });
    }
  });

  // POST /api/friends/decline/:id — only recipient of pending request may decline
  router.post("/decline/:id", requireAuth, actionLimiter, requireDatabase, async (req, res) => {
    try {
      const meId = String(req.session.user.id);
      const reqId = req.params.id;
      if (!isValidEntityId(reqId)) {
        return res.status(400).json({ ok: false, error: "Invalid request ID." });
      }

      const doc = await FriendshipModel.findById(reqId.trim());
      if (!doc) {
        return res.status(404).json({ ok: false, error: "Friend request not found." });
      }
      if (String(doc.recipientId) !== meId) {
        return res.status(403).json({ ok: false, error: "Forbidden: only the recipient can decline this request." });
      }
      if (doc.status !== "pending") {
        return res.status(409).json({ ok: false, error: "This friend request is no longer pending." });
      }

      doc.status = "declined";
      doc.declinedAt = new Date();
      await doc.save();

      await NotificationModel.updateMany(
        { userId: meId, actorId: String(doc.requesterId), type: "friend_request", read: false },
        { $set: { read: true } }
      );

      return res.json({ ok: true, status: "declined" });
    } catch (err) {
      console.error("[Friends] Decline error:", err);
      return res.status(500).json({ ok: false, error: "Could not decline friend request." });
    }
  });

  // POST /api/friends/cancel/:id — only requester of pending request may cancel
  router.post("/cancel/:id", requireAuth, actionLimiter, requireDatabase, async (req, res) => {
    try {
      const meId = String(req.session.user.id);
      const reqId = req.params.id;
      if (!isValidEntityId(reqId)) {
        return res.status(400).json({ ok: false, error: "Invalid request ID." });
      }

      const doc = await FriendshipModel.findById(reqId.trim());
      if (!doc) {
        return res.status(404).json({ ok: false, error: "Friend request not found." });
      }
      if (String(doc.requesterId) !== meId) {
        return res.status(403).json({ ok: false, error: "Forbidden: only the sender can cancel this request." });
      }
      if (doc.status !== "pending") {
        return res.status(409).json({ ok: false, error: "This friend request is no longer pending." });
      }

      const recipientId = String(doc.recipientId);
      await FriendshipModel.deleteOne({ _id: doc._id });
      await NotificationModel.deleteMany({
        userId: recipientId,
        actorId: meId,
        type: "friend_request",
        read: false
      });

      presence.emitToUser(recipientId, "friends:updated", { reason: "cancelled" });

      return res.json({ ok: true, status: "cancelled" });
    } catch (err) {
      console.error("[Friends] Cancel error:", err);
      return res.status(500).json({ ok: false, error: "Could not cancel friend request." });
    }
  });

  async function handleRemoveFriend(req, res) {
    try {
      const meId = String(req.session.user.id);
      const reqId = req.params.id;
      if (!isValidEntityId(reqId)) {
        return res.status(400).json({ ok: false, error: "Invalid friend ID." });
      }

      const doc = await FriendshipModel.findById(reqId.trim());
      if (!doc) {
        return res.status(404).json({ ok: false, error: "Friendship not found." });
      }
      const isParticipant = String(doc.requesterId) === meId || String(doc.recipientId) === meId;
      if (!isParticipant) {
        return res.status(403).json({ ok: false, error: "Forbidden: you cannot remove someone else's friendship." });
      }
      if (doc.status !== "accepted") {
        return res.status(409).json({ ok: false, error: "This user is not currently on your friends list." });
      }

      const otherId = String(doc.requesterId) === meId ? String(doc.recipientId) : String(doc.requesterId);
      await FriendshipModel.deleteOne({ _id: doc._id });
      presence.emitToUser(otherId, "friends:updated", { reason: "removed" });

      return res.json({ ok: true, removed: true });
    } catch (err) {
      console.error("[Friends] Remove error:", err);
      return res.status(500).json({ ok: false, error: "Could not remove friend." });
    }
  }

  router.post("/remove/:id", requireAuth, actionLimiter, requireDatabase, handleRemoveFriend);
  router.delete("/:id", requireAuth, actionLimiter, requireDatabase, handleRemoveFriend);

  // POST /api/friends/block — block a player (prevents future requests & hides online state)
  router.post("/block", requireAuth, actionLimiter, requireDatabase, async (req, res) => {
    try {
      const meId = String(req.session.user.id);
      const resolved = await resolveTargetUser(req.body);
      if (resolved.error) {
        return res.status(resolved.status).json({ ok: false, error: resolved.error });
      }
      const target = resolved.user;
      const targetId = String(target._id);

      if (targetId === meId) {
        return res.status(400).json({ ok: false, error: "You cannot block yourself." });
      }

      const pairKey = makePairKey(meId, targetId);
      const existing = await FriendshipModel.findOne({ pairKey });

      if (existing && existing.status === "blocked" && String(existing.blockedBy) !== meId) {
        return res.status(403).json({ ok: false, error: "Forbidden: cannot override an existing block placed by another user." });
      }

      let saved;
      if (existing) {
        existing.requesterId = meId;
        existing.recipientId = targetId;
        existing.status = "blocked";
        existing.blockedBy = meId;
        existing.declinedAt = null;
        saved = await existing.save();
      } else {
        saved = await FriendshipModel.create({
          pairKey,
          requesterId: meId,
          recipientId: targetId,
          status: "blocked",
          blockedBy: meId,
          declinedAt: null
        });
      }

      await NotificationModel.updateMany(
        {
          $or: [
            { userId: meId, actorId: targetId, read: false },
            { userId: targetId, actorId: meId, read: false }
          ]
        },
        { $set: { read: true } }
      );

      presence.emitToUser(targetId, "friends:updated", { reason: "blocked" });

      return res.json({
        ok: true,
        status: "blocked",
        requestId: String(saved._id),
        username: target.username
      });
    } catch (err) {
      console.error("[Friends] Block error:", err);
      return res.status(500).json({ ok: false, error: "Could not block player." });
    }
  });

  // POST /api/friends/unblock/:id — ONLY blockedBy owner can unblock
  router.post("/unblock/:id", requireAuth, actionLimiter, requireDatabase, async (req, res) => {
    try {
      const meId = String(req.session.user.id);
      const reqId = req.params.id;
      if (!isValidEntityId(reqId)) {
        return res.status(400).json({ ok: false, error: "Invalid block record ID." });
      }

      const doc = await FriendshipModel.findById(reqId.trim());
      if (!doc) {
        return res.status(404).json({ ok: false, error: "Blocked record not found." });
      }
      if (doc.status !== "blocked") {
        return res.status(409).json({ ok: false, error: "This player is not blocked." });
      }
      if (String(doc.blockedBy) !== meId) {
        return res.status(403).json({ ok: false, error: "Forbidden: only the blocker can unblock this player." });
      }

      await FriendshipModel.deleteOne({ _id: doc._id });
      return res.json({ ok: true, unblocked: true });
    } catch (err) {
      console.error("[Friends] Unblock error:", err);
      return res.status(500).json({ ok: false, error: "Could not unblock player." });
    }
  });

  // POST /api/friends/notifications/read — mark own notifications as read
  router.post("/notifications/read", requireAuth, actionLimiter, requireDatabase, async (req, res) => {
    try {
      const meId = String(req.session.user.id);
      const notifId = req.body && typeof req.body.notificationId === "string" ? req.body.notificationId.trim() : null;

      if (notifId) {
        if (!isValidEntityId(notifId)) {
          return res.status(400).json({ ok: false, error: "Invalid notification ID." });
        }
        await NotificationModel.updateOne({ _id: notifId, userId: meId }, { $set: { read: true } });
      } else {
        await NotificationModel.updateMany({ userId: meId, read: false }, { $set: { read: true } });
      }

      return res.json({ ok: true });
    } catch (err) {
      console.error("[Friends] Mark read error:", err);
      return res.status(500).json({ ok: false, error: "Could not update notifications." });
    }
  });

  return router;
}

const defaultFriendsRouter = createFriendsRouter();
export default defaultFriendsRouter;
