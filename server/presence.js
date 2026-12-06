// ============================================================================
// ONLINE PRESENCE & REAL-TIME FRIEND NOTIFICATION HUB (/server/presence.js)
// Tracks active Socket.IO connections & recent HTTP heartbeats for signed-in users.
// ============================================================================
const ONLINE_HEARTBEAT_TTL_MS = 45 * 1000;

let _io = null;
const socketsByUser = new Map();    // userId -> Set<socketId>
const heartbeatsByUser = new Map(); // userId -> timestamp ms
const roomByUser = new Map();       // userId -> roomCode

export function attachPresenceIO(ioInstance) {
  _io = ioInstance || null;
}

export function touchUserPresence(userId) {
  if (!userId) return;
  heartbeatsByUser.set(String(userId), Date.now());
}

export function registerUserSocket(userId, socket) {
  if (!userId || !socket) return;
  const uid = String(userId);
  if (!socketsByUser.has(uid)) {
    socketsByUser.set(uid, new Set());
  }
  socketsByUser.get(uid).add(socket.id);
  touchUserPresence(uid);
  if (typeof socket.join === "function") {
    socket.join(`user:${uid}`);
  }
}

export function unregisterUserSocket(userId, socket) {
  if (!userId || !socket) return;
  const uid = String(userId);
  const set = socketsByUser.get(uid);
  if (set) {
    set.delete(socket.id);
    if (set.size === 0) {
      socketsByUser.delete(uid);
      roomByUser.delete(uid);
    }
  }
}

export function setUserRoomStatus(userId, roomCode) {
  if (!userId) return;
  const uid = String(userId);
  if (roomCode) roomByUser.set(uid, String(roomCode));
  else roomByUser.delete(uid);
}

export function isUserOnline(userId) {
  if (!userId) return false;
  const uid = String(userId);
  const set = socketsByUser.get(uid);
  if (set && set.size > 0) return true;
  const last = heartbeatsByUser.get(uid);
  return typeof last === "number" && (Date.now() - last) < ONLINE_HEARTBEAT_TTL_MS;
}

export function getUserPresence(userId) {
  const uid = String(userId || "");
  const online = isUserOnline(uid);
  const inRoom = online && roomByUser.has(uid);
  return {
    online,
    inRoom,
    statusText: !online ? "Offline" : (inRoom ? "In Multiplayer Room" : "Online")
  };
}

export function emitToUser(userId, eventName, payload) {
  if (!_io || !userId || !eventName) return;
  try {
    _io.to(`user:${String(userId)}`).emit(eventName, payload);
  } catch (_) {}
}
