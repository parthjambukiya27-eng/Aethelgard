// ============================================================================
// SURVIVAL MULTIPLAYER SERVER — ROOMS, AUTH GUARD, AUTHORITATIVE COMBAT & CHAT
// Up to 4 logged-in players per room. Server decides all health & damage.
// ============================================================================
import crypto from "crypto";
import GameSave from "../models/GameSave.js";
import User from "../models/User.js";
import Friendship, { makePairKey } from "../models/Friendship.js";
import { isDatabaseConnected } from "../db.js";
import {
  registerUserSocket,
  unregisterUserSocket,
  setUserRoomStatus,
  isUserOnline,
  getUserPresence,
  emitToUser
} from "../presence.js";

import { VALID_ECHO_KINDS } from "../utils/saveValidation.js";

const RECONNECT_GRACE_MS = 60 * 1000;
const REVIVE_RANGE = 5.5;
const REVIVE_COOLDOWN_MS = 2000;
const MIN_INVITE_INTERVAL_MS = 800;
const MIN_QUEST_PROGRESS_MS = 300;
const SHARED_QUEST_TEMPLATES = [
  { id: "party_guardians", title: "Borderland Defense", kind: "kills", target: 4, rewardGold: 120, rewardText: "+120 Gold, +25 HP & +25 Mana" },
  { id: "party_harvest", title: "Fellowship Stockpile", kind: "gather", target: 6, rewardGold: 150, rewardText: "+150 Gold, +25 HP & +2 Rations" },
  { id: "party_slayers", title: "Champions of the Wilds", kind: "kills", target: 8, rewardGold: 220, rewardText: "+220 Gold & Full Party Heal" }
];
import {
  WEAPON_CATALOG,
  SPELL_CATALOG,
  VEHICLE_CATALOG,
  CATALOG_UPGRADE_RECIPES,
  VALID_WEAPON_IDS,
  VALID_SPELL_IDS,
  VALID_VEHICLE_IDS,
  getScaledSpellStats,
  computeSurvivalLevel,
  resolveOwnedCatalogItems
} from "../../client/js/catalog.js";

export const MAX_PLAYERS_PER_ROOM = 4;
export const MAX_HEALTH = 100;
export const MAX_MANA = 100;
const MANA_REGEN_RATE = 9.0;
const MANA_REGEN_DELAY_MS = 900;
const FIREBALL_TTL_MS = 4500;
const WORLD_LIMIT = 600;
const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const MIRA_POS = { x: -95, z: 92 };
const MIN_STATE_INTERVAL_MS = 32;
const MIN_PROJ_FX_INTERVAL_MS = 180;
const MIN_CAMP_INTERVAL_MS = 1200;
const MIN_ROOM_OP_INTERVAL_MS = 700;
const MAX_CAMP_PER_PLAYER = 8;
const MAX_CAMP_PER_ROOM = 32;
const ROLL_DURATION_MS = 680;
const ROLL_COOLDOWN_MS = 950;
const PROJECTILE_TTL_MS = 5500;

const VALID_WEAPONS = new Set(VALID_WEAPON_IDS);
const VALID_SPELLS = new Set(VALID_SPELL_IDS);
const VALID_MOUNTS = new Set(["foot", ...VALID_VEHICLE_IDS]);
const VALID_CAMP_KINDS = new Set(["campfire", "tent", "palisade", "watchtower"]);
const VALID_ALLY_KINDS = VALID_ECHO_KINDS;
const VALID_ALLY_STANCES = new Set(["follow", "attack", "guard"]);

const MOUNT_MAX_SPEED = Object.assign(
  { foot: 16 },
  Object.fromEntries(VALID_VEHICLE_IDS.map((id) => [id, (VEHICLE_CATALOG[id] && VEHICLE_CATALOG[id].stats.maxServerSpeed) || 24]))
);

const WAYSTONE_HUBS = [
  [0, 0], [6, 6], [-95, 74], [0, -92], [-95, -78], [76, 62], [112, -96],
  [215, 22], [-245, 162], [242, 185], [-245, -200], [254, -242], [-186, -165]
];

function isValidWaystoneDestination(x, z) {
  for (let i = 0; i < WAYSTONE_HUBS.length; i++) {
    if (Math.hypot(x - WAYSTONE_HUBS[i][0], z - WAYSTONE_HUBS[i][1]) <= 14) return true;
  }
  return false;
}

const WEAPON_DAMAGE = Object.fromEntries(
  VALID_WEAPON_IDS.map((id) => {
    const st = (WEAPON_CATALOG[id] && WEAPON_CATALOG[id].stats) || {};
    return [
      id,
      {
        ...(st.pvpBaseDamage || {}),
        ...(st.pvpHeadshotMult ? { headshotMult: st.pvpHeadshotMult } : {}),
        cooldownMs: st.pvpCooldownMs || 240
      }
    ];
  })
);

const UPGRADE_DMG_MULT = {
  1: 1.0,
  2: CATALOG_UPGRADE_RECIPES[2].dmgMult,
  3: CATALOG_UPGRADE_RECIPES[3].dmgMult,
  4: CATALOG_UPGRADE_RECIPES[4].dmgMult
};

const PVE_DAMAGE = {
  guardian: 18,
  archer: 14,
  stalker: 24,
  brute: 32,
  boss: 36,
  slam: 42
};

function clampNum(val, min, max, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function getSessionUser(socket) {
  const sess = socket && socket.request && socket.request.session;
  if (!sess || !sess.user || !sess.user.id || !sess.user.username) {
    return null;
  }
  return {
    id: String(sess.user.id),
    username: String(sess.user.username).slice(0, 24)
  };
}

function generateRoomCode(rooms) {
  for (let attempt = 0; attempt < 24; attempt++) {
    let code = "";
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) {
      code += ROOM_CODE_CHARS[bytes[i] % ROOM_CODE_CHARS.length];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString("hex").toUpperCase();
}

function recomputePlayerMana(player, now) {
  const prevAt = player.lastManaRegenAt || now;
  const resumeAt = player.manaRegenResumeAt || 0;
  const effectiveStart = Math.max(prevAt, resumeAt);
  if (now > effectiveStart && player.mana < player.maxMana && !player.isDead) {
    const dtSec = (now - effectiveStart) / 1000;
    player.mana = Math.min(player.maxMana, Number((player.mana + dtSec * MANA_REGEN_RATE).toFixed(2)));
  }
  player.lastManaRegenAt = now;
  return player.mana;
}

function applyShieldMitigation(target, rawDmg, now) {
  if (rawDmg <= 0) return { damage: 0, shielded: false };
  if (target.shieldExpiresAt > now && target.shieldReduction > 0) {
    const reduced = Math.max(1, Math.round(rawDmg * (1 - target.shieldReduction)));
    return { damage: reduced, shielded: true };
  }
  return { damage: rawDmg, shielded: false };
}

function getCooldownRemainingMap(player, now) {
  const out = {};
  for (const id of VALID_SPELL_IDS) {
    const readyAt = (player.spellCooldowns && player.spellCooldowns[id]) || 0;
    out[id] = Math.max(0, readyAt - now);
  }
  return out;
}

function serializePlayer(p) {
  const now = Date.now();
  return {
    id: p.id,
    userId: p.userId,
    username: p.username,
    colorIndex: p.colorIndex,
    x: p.x,
    y: p.y,
    z: p.z,
    yaw: p.yaw,
    pitch: p.pitch,
    health: p.health,
    maxHealth: p.maxHealth,
    mana: Math.round(p.mana),
    maxMana: p.maxMana,
    isDead: p.isDead,
    weapon: p.weapon,
    weaponLevel: p.weaponLevel,
    spellLevels: p.spellLevels,
    mount: p.mount,
    ownership: p.ownership,
    survivalLevel: p.survivalLevel,
    shieldActive: p.shieldExpiresAt > now,
    frozenActive: p.frozenUntil > now,
    mountSpeed: p.mountSpeed,
    isFlying: p.isFlying,
    isGrounded: p.isGrounded,
    isRolling: p.isRolling,
    isBlocking: p.isBlocking,
    isAiming: p.isAiming,
    attackType: p.attackType,
    attackSeq: p.attackSeq,
    actionLabel: p.actionLabel,
    activeAlly: p.activeAlly || null
  };
}

function createSharedQuestsState() {
  return SHARED_QUEST_TEMPLATES.map((q) => ({
    id: q.id,
    title: q.title,
    kind: q.kind,
    target: q.target,
    rewardGold: q.rewardGold,
    rewardText: q.rewardText,
    status: q.id === "party_guardians" ? "active" : "available",
    progress: 0,
    startedBy: null
  }));
}

function serializeDisconnectedList(room) {
  const now = Date.now();
  const out = [];
  if (!room || !room.disconnectedPlayers) return out;
  for (const [uid, rec] of room.disconnectedPlayers.entries()) {
    if (rec.reconnectUntil > now) {
      out.push({
        userId: uid,
        username: rec.username,
        colorIndex: rec.colorIndex,
        secondsLeft: Math.max(1, Math.ceil((rec.reconnectUntil - now) / 1000))
      });
    }
  }
  return out;
}

function serializeRoom(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    isPrivate: Boolean(room.isPrivate),
    maxPlayers: MAX_PLAYERS_PER_ROOM,
    timeOfDay: room.timeOfDay,
    campStructures: room.campStructures.slice(),
    players: Array.from(room.players.values()).map(serializePlayer),
    disconnectedPlayers: serializeDisconnectedList(room),
    sharedQuests: Array.isArray(room.sharedQuests) ? room.sharedQuests.map((q) => ({ ...q })) : []
  };
}

function pickNextColorIndex(room) {
  const used = new Set();
  for (const p of room.players.values()) used.add(p.colorIndex);
  for (let i = 0; i < MAX_PLAYERS_PER_ROOM; i++) {
    if (!used.has(i)) return i;
  }
  return room.players.size % MAX_PLAYERS_PER_ROOM;
}

function makeChatPacket(senderId, username, text, system = false) {
  return {
    id: crypto.randomBytes(6).toString("hex"),
    senderId,
    username,
    text,
    system,
    ts: Date.now()
  };
}

function isNearCampHealSpot(room, player) {
  for (let i = 0; i < room.campStructures.length; i++) {
    const s = room.campStructures[i];
    if (s.kind !== "campfire" && s.kind !== "tent") continue;
    if (Math.hypot(player.x - s.x, player.z - s.z) <= 11.0 && Math.abs(player.y - s.y) <= 5.0) {
      return true;
    }
  }
  return false;
}

export function createMultiplayerController(io, {
  SaveModel = GameSave,
  UserModel = User,
  FriendshipModel = Friendship,
  checkDbConnected = isDatabaseConnected,
  presence = { isUserOnline, getUserPresence, emitToUser }
} = {}) {
  const rooms = new Map();
  const socketToRoom = new Map();

  function emitPartyRoster(room) {
    if (!room) return;
    io.to(room.code).emit("party:roster", {
      hostId: room.hostId,
      isPrivate: Boolean(room.isPrivate),
      players: Array.from(room.players.values()).map(serializePlayer),
      disconnectedPlayers: serializeDisconnectedList(room),
      pendingInvites: room.pendingInvites
        ? Array.from(room.pendingInvites.values()).map((inv) => ({ userId: inv.toUserId, username: inv.toUsername }))
        : []
    });
  }

  async function resolvePlayerServerOwnership(userId) {
    let savedDoc = null;
    if (checkDbConnected()) {
      try {
        savedDoc = await SaveModel.findOne({ userId, mode: "survival" }).lean();
      } catch (_) {}
    }
    const surv = (savedDoc && savedDoc.survival) || {};
    const world = (savedDoc && savedDoc.world) || {};
    const prevOwn = (savedDoc && savedDoc.ownership) || {};
    const prevStory = (savedDoc && savedDoc.story) || {};
    const survivalLevel = computeSurvivalLevel({
      daysSurvived: surv.daysSurvived,
      nightKills: surv.nightKills,
      enemiesDefeated: world.enemiesDefeated,
      savedLevel: surv.level
    });
    const ownership = resolveOwnedCatalogItems({
      mode: "survival",
      survivalLevel,
      legacyWeapons: [...(prevOwn.weapons || []), ...(prevStory.unlockedWeapons || [])],
      legacySpells: [...(prevOwn.spells || []), ...(prevStory.unlockedSpells || [])],
      legacyVehicles: [...(prevOwn.vehicles || []), ...(prevStory.unlockedMounts || [])]
    });
    const rawSpellLvls = (savedDoc && savedDoc.spells && savedDoc.spells.levels) || {};
    const spellLevels = {};
    for (const sId of VALID_SPELL_IDS) {
      spellLevels[sId] = Math.max(1, Math.min(4, Math.floor(Number(rawSpellLvls[sId]) || 1)));
    }
    return { ownership, survivalLevel, spellLevels };
  }

  // Require authenticated login session at Socket.IO handshake
  io.use((socket, next) => {
    const user = getSessionUser(socket);
    if (!user) {
      return next(new Error("Authentication required. Please log in to join multiplayer."));
    }
    socket.data.user = user;
    return next();
  });

  function leaveCurrentRoom(socket, notifyReason = "left") {
    const code = socketToRoom.get(socket.id);
    if (!code) return;
    socketToRoom.delete(socket.id);
    socket.leave(code);
    if (socket.data && socket.data.user) {
      setUserRoomStatus(socket.data.user.id, null);
    }

    const room = rooms.get(code);
    if (!room) return;

    const leaving = room.players.get(socket.id);
    room.players.delete(socket.id);

    if (room.players.size === 0) {
      if (room.disconnectedPlayers) {
        for (const rec of room.disconnectedPlayers.values()) {
          if (rec.timer) clearTimeout(rec.timer);
        }
        room.disconnectedPlayers.clear();
      }
      rooms.delete(code);
      return;
    }

    if (leaving && notifyReason === "disconnect" && room.disconnectedPlayers) {
      const uid = String(leaving.userId);
      const prevRec = room.disconnectedPlayers.get(uid);
      if (prevRec && prevRec.timer) clearTimeout(prevRec.timer);
      const timer = setTimeout(() => {
        const cur = room.disconnectedPlayers && room.disconnectedPlayers.get(uid);
        if (cur && cur.timer === timer) {
          room.disconnectedPlayers.delete(uid);
          emitPartyRoster(room);
        }
      }, RECONNECT_GRACE_MS);
      if (typeof timer.unref === "function") timer.unref();

      room.disconnectedPlayers.set(uid, {
        userId: uid,
        username: leaving.username,
        colorIndex: leaving.colorIndex,
        x: leaving.x,
        y: leaving.y,
        z: leaving.z,
        yaw: leaving.yaw,
        health: leaving.health,
        maxHealth: leaving.maxHealth,
        isDead: leaving.isDead,
        weapon: leaving.weapon,
        mount: leaving.mount,
        reconnectUntil: Date.now() + RECONNECT_GRACE_MS,
        timer
      });
    }

    if (room.hostId === socket.id) {
      const nextPlayer = room.players.values().next().value;
      if (nextPlayer) room.hostId = nextPlayer.id;
    }

    const who = leaving ? leaving.username : "Adventurer";
    const msgText = notifyReason === "disconnect"
      ? `${who} disconnected (60s reconnect window held).`
      : `${who} left the room.`;

    io.to(code).emit("room:player_left", {
      playerId: socket.id,
      username: who,
      hostId: room.hostId,
      players: Array.from(room.players.values()).map(serializePlayer),
      disconnectedPlayers: serializeDisconnectedList(room)
    });
    emitPartyRoster(room);
    io.to(code).emit("chat:message", makeChatPacket("system", "System", msgText, true));
  }

  function createPlayerRecord(socket, room, initial = {}, ownedCtx = null) {
    const user = socket.data.user;
    const now = Date.now();
    const owned = (ownedCtx && ownedCtx.ownership) || resolveOwnedCatalogItems({ mode: "survival", survivalLevel: 1 });
    const survivalLevel = (ownedCtx && ownedCtx.survivalLevel) || 1;
    const defaultSpellLevels = {};
    for (const sId of VALID_SPELL_IDS) defaultSpellLevels[sId] = 1;
    const spellLevels = (ownedCtx && ownedCtx.spellLevels) || defaultSpellLevels;
    const spellCooldowns = {};
    for (const sId of VALID_SPELL_IDS) spellCooldowns[sId] = 0;
    const reqWeapon = VALID_WEAPONS.has(initial.weapon) && owned.weapons.includes(initial.weapon)
      ? initial.weapon
      : (owned.weapons[0] || "sword");
    const reqMount = initial.mount === "foot" || (VALID_MOUNTS.has(initial.mount) && owned.vehicles.includes(initial.mount))
      ? initial.mount
      : "foot";

    return {
      id: socket.id,
      userId: user.id,
      username: user.username,
      colorIndex: pickNextColorIndex(room),
      x: clampNum(initial.x, -12, 12, 0),
      y: clampNum(initial.y, -20, 40, 0),
      z: clampNum(initial.z, -12, 12, 0),
      yaw: clampNum(initial.yaw, -Math.PI * 4, Math.PI * 4, Math.PI),
      pitch: clampNum(initial.pitch, -2, 2, 0),
      health: MAX_HEALTH,
      maxHealth: MAX_HEALTH,
      mana: MAX_MANA,
      maxMana: MAX_MANA,
      lastManaRegenAt: now,
      manaRegenResumeAt: 0,
      isDead: false,
      weapon: reqWeapon,
      weaponLevel: 1, // Server-authoritative; cannot be spoofed via client state
      spellLevels,
      spellCooldowns,
      recentFireballs: [],
      shieldExpiresAt: 0,
      shieldReduction: 0,
      frozenUntil: 0,
      windDashExpiresAt: 0,
      mount: reqMount,
      ownership: owned,
      survivalLevel,
      mountSpeed: 0,
      isFlying: false,
      isGrounded: true,
      isRolling: false,
      rollExpiresAt: 0,
      lastRollAt: 0,
      isBlocking: false,
      isAiming: false,
      attackType: null,
      attackSeq: 0,
      actionLabel: "IDLE",
      activeAlly: null,
      rations: 3,
      questHealed: false,
      campCount: 0,
      recentProjectiles: [],
      lastStateAt: now,
      lastFastTravelAt: 0,
      lastProjFxAt: 0,
      lastCampAt: 0,
      lastCombatAt: 0,
      lastPveAt: 0,
      lastHealAt: 0,
      lastTonicAt: 0,
      lastCraftAt: 0,
      lastStarveAt: 0,
      lastChatAt: 0,
      lastInviteAt: 0,
      lastReviveAt: 0,
      lastQuestProgressAt: 0
    };
  }

  function getRoomAndPlayer(socket) {
    const code = socketToRoom.get(socket.id);
    if (!code) return null;
    const room = rooms.get(code);
    if (!room) return null;
    const player = room.players.get(socket.id);
    if (!player) return null;
    return { room, player };
  }

  io.on("connection", (socket) => {
    const user = getSessionUser(socket);
    if (!user) {
      socket.disconnect(true);
      return;
    }
    socket.data.user = user;
    socket.data.lastRoomOpAt = 0;
    registerUserSocket(user.id, socket);

    socket.on("room:create", async (payload, ack) => {
      const cb = typeof ack === "function" ? ack : () => {};
      const authedUser = getSessionUser(socket);
      if (!authedUser) {
        return cb({ ok: false, error: "Only logged-in users can create a room." });
      }
      const now = Date.now();
      if (now - socket.data.lastRoomOpAt < MIN_ROOM_OP_INTERVAL_MS) {
        return cb({ ok: false, error: "Please wait a moment before creating another room." });
      }
      socket.data.lastRoomOpAt = now;

      if (payload && payload.mode && payload.mode !== "survival") {
        return cb({ ok: false, error: "Multiplayer is available in Survival / Adventure mode only." });
      }

      const ownedCtx = await resolvePlayerServerOwnership(authedUser.id);
      leaveCurrentRoom(socket, "left");

      const code = generateRoomCode(rooms);
      const isPrivate = Boolean(payload && payload.privateFriendsOnly);
      const room = {
        code,
        hostId: socket.id,
        hostUserId: authedUser.id,
        isPrivate,
        invitedUserIds: new Set([authedUser.id]),
        pendingInvites: new Map(),
        disconnectedPlayers: new Map(),
        sharedQuests: createSharedQuestsState(),
        createdAt: now,
        timeOfDay: clampNum(payload && payload.timeOfDay, 0, 1, 0.36),
        players: new Map(),
        campStructures: Array.isArray(payload && payload.campStructures)
          ? payload.campStructures.slice(0, 12).filter((s) => s && VALID_CAMP_KINDS.has(s.kind)).map((s) => ({
            kind: s.kind,
            x: clampNum(s.x, -WORLD_LIMIT, WORLD_LIMIT, 0),
            y: clampNum(s.y, -20, 120, 0),
            z: clampNum(s.z, -WORLD_LIMIT, WORLD_LIMIT, 0),
            yaw: clampNum(s.yaw, -Math.PI * 4, Math.PI * 4, 0)
          }))
          : []
      };

      const player = createPlayerRecord(socket, room, payload && payload.initialState, ownedCtx);
      room.players.set(socket.id, player);
      rooms.set(code, room);
      socketToRoom.set(socket.id, code);
      socket.join(code);
      setUserRoomStatus(authedUser.id, code);

      const snapshot = serializeRoom(room);
      cb({ ok: true, selfId: socket.id, room: snapshot });
      emitPartyRoster(room);
      socket.emit("chat:message", makeChatPacket(
        "system",
        "System",
        isPrivate
          ? `Created Private Friends Party (${code}, 1/${MAX_PLAYERS_PER_ROOM}). Invite online friends to join!`
          : `Created Survival Room ${code} (1/${MAX_PLAYERS_PER_ROOM}). Share this code with friends!`,
        true
      ));
    });

    async function joinValidatedRoom(socket, room, authedUser, initialState, cb) {
      for (const existing of room.players.values()) {
        if (existing.userId === authedUser.id && existing.id !== socket.id) {
          return cb({
            ok: false,
            error: "This account is already in the room. Sign in with a second account to join together."
          });
        }
      }

      if (room.isPrivate && !room.invitedUserIds.has(authedUser.id)) {
        return cb({
          ok: false,
          error: "This Survival room is private. Only invited friends can join."
        });
      }

      if (room.players.size >= MAX_PLAYERS_PER_ROOM) {
        return cb({ ok: false, error: `Room "${room.code}" is full (max ${MAX_PLAYERS_PER_ROOM} players).` });
      }

      const ownedCtx = await resolvePlayerServerOwnership(authedUser.id);
      leaveCurrentRoom(socket, "left");

      const player = createPlayerRecord(socket, room, initialState, ownedCtx);

      // Restore disconnect grace snapshot if reconnecting within window
      let reconnected = false;
      const grace = room.disconnectedPlayers && room.disconnectedPlayers.get(authedUser.id);
      if (grace && grace.reconnectUntil > Date.now()) {
        if (grace.timer) clearTimeout(grace.timer);
        room.disconnectedPlayers.delete(authedUser.id);
        player.colorIndex = grace.colorIndex;
        player.x = grace.x;
        player.y = grace.y;
        player.z = grace.z;
        player.yaw = grace.yaw;
        player.health = grace.health;
        player.isDead = Boolean(grace.isDead);
        player.weapon = grace.weapon;
        player.mount = grace.mount;
        reconnected = true;
      } else {
        const angle = (room.players.size * Math.PI) / 2;
        player.x = Number((Math.cos(angle) * 2.8).toFixed(2));
        player.z = Number((Math.sin(angle) * 2.8).toFixed(2));
      }

      if (room.pendingInvites) room.pendingInvites.delete(authedUser.id);

      room.players.set(socket.id, player);
      socketToRoom.set(socket.id, room.code);
      socket.join(room.code);
      setUserRoomStatus(authedUser.id, room.code);

      const serializedPlayer = serializePlayer(player);
      const snapshot = serializeRoom(room);

      cb({ ok: true, selfId: socket.id, room: snapshot, reconnected });
      socket.to(room.code).emit("room:player_joined", {
        player: serializedPlayer,
        hostId: room.hostId,
        players: snapshot.players,
        disconnectedPlayers: snapshot.disconnectedPlayers,
        reconnected
      });
      emitPartyRoster(room);
      io.to(room.code).emit("chat:message", makeChatPacket(
        "system",
        "System",
        reconnected
          ? `${player.username} reconnected to the party (${room.players.size}/${MAX_PLAYERS_PER_ROOM}).`
          : `${player.username} joined Room ${room.code} (${room.players.size}/${MAX_PLAYERS_PER_ROOM}).`,
        true
      ));
      return true;
    }

    socket.on("room:join", async (payload, ack) => {
      const cb = typeof ack === "function" ? ack : () => {};
      const authedUser = getSessionUser(socket);
      if (!authedUser) {
        return cb({ ok: false, error: "Only logged-in users can join a room." });
      }
      const now = Date.now();
      if (now - socket.data.lastRoomOpAt < MIN_ROOM_OP_INTERVAL_MS) {
        return cb({ ok: false, error: "Please wait a moment before joining a room." });
      }
      socket.data.lastRoomOpAt = now;

      if (payload && payload.mode && payload.mode !== "survival") {
        return cb({ ok: false, error: "Multiplayer is available in Survival / Adventure mode only." });
      }

      const rawCode = typeof (payload && payload.code) === "string" ? payload.code : "";
      const code = rawCode.trim().toUpperCase();
      if (!/^[A-Z0-9]{4,8}$/.test(code)) {
        return cb({ ok: false, error: "Enter a valid 6-character room code." });
      }

      const room = rooms.get(code);
      if (!room) {
        return cb({ ok: false, error: `Room "${code}" does not exist.` });
      }

      return joinValidatedRoom(socket, room, authedUser, payload && payload.initialState, cb);
    });

    socket.on("room:leave", (_payload, ack) => {
      leaveCurrentRoom(socket, "left");
      if (typeof ack === "function") ack({ ok: true });
    });

    socket.on("player:state", (data) => {
      const ctx = getRoomAndPlayer(socket);
      if (!ctx || !data || typeof data !== "object") return;
      const { room, player } = ctx;

      const now = Date.now();
      if (now - player.lastStateAt < MIN_STATE_INTERVAL_MS) return;

      const elapsedSec = Math.max(0.05, (now - player.lastStateAt) / 1000);
      player.lastStateAt = now;

      const requestedMount = VALID_MOUNTS.has(data.mount) ? data.mount : player.mount;
      const mountAllowed = requestedMount === "foot" || (player.ownership && player.ownership.vehicles.includes(requestedMount));
      const nextMount = mountAllowed ? requestedMount : player.mount;

      const requestedWeapon = VALID_WEAPONS.has(data.weapon) ? data.weapon : player.weapon;
      const weaponAllowed = Boolean(player.ownership && player.ownership.weapons.includes(requestedWeapon));

      if (!mountAllowed || (data.weapon && !weaponAllowed)) {
        socket.emit("player:ownership", {
          ownership: player.ownership,
          weapon: player.weapon,
          mount: player.mount,
          survivalLevel: player.survivalLevel
        });
      }

      const nextX = clampNum(data.x, -WORLD_LIMIT, WORLD_LIMIT, player.x);
      const nextY = clampNum(data.y, -25, 160, player.y);
      const nextZ = clampNum(data.z, -WORLD_LIMIT, WORLD_LIMIT, player.z);

      // Speed/teleport guard unless triggered via valid fast-travel jump or active Wind Dash
      const baseMaxSpeed = MOUNT_MAX_SPEED[nextMount] || MOUNT_MAX_SPEED.foot;
      const maxSpeed = now <= player.windDashExpiresAt ? Math.max(baseMaxSpeed, 30) : baseMaxSpeed;
      const maxAllowedDist = maxSpeed * elapsedSec + 5.5;
      const movedXZ = Math.hypot(nextX - player.x, nextZ - player.z);
      const movedY = Math.abs(nextY - player.y);
      const fastTraveled = Boolean(data.fastTraveled) &&
        (now - player.lastFastTravelAt >= 2000) &&
        isValidWaystoneDestination(nextX, nextZ);

      if (fastTraveled) {
        player.lastFastTravelAt = now;
      } else if (movedXZ > maxAllowedDist || movedY > (nextMount === "bird" ? 32 : 16)) {
        socket.emit("player:correction", { x: player.x, y: player.y, z: player.z });
        return;
      }

      player.x = nextX;
      player.y = nextY;
      player.z = nextZ;
      player.yaw = clampNum(data.yaw, -Math.PI * 8, Math.PI * 8, player.yaw);
      player.pitch = clampNum(data.pitch, -2.5, 2.5, player.pitch);
      if (weaponAllowed) player.weapon = requestedWeapon;
      player.mount = nextMount;
      player.mountSpeed = clampNum(data.mountSpeed, 0, 35, 0);
      player.isFlying = nextMount === "bird" && Boolean(data.isFlying);
      player.isGrounded = data.isGrounded !== undefined ? Boolean(data.isGrounded) : true;

      // Bounded dodge-roll invulnerability window with server cooldown
      const wantsRoll = Boolean(data.isRolling);
      if (wantsRoll && !player.isRolling && (now - player.lastRollAt >= ROLL_COOLDOWN_MS)) {
        player.lastRollAt = now;
        player.rollExpiresAt = now + ROLL_DURATION_MS;
      }
      player.isRolling = wantsRoll && (now <= player.rollExpiresAt);

      player.isBlocking = Boolean(data.isBlocking) && player.weapon === "sword";
      player.isAiming = Boolean(data.isAiming);
      player.attackType = typeof data.attackType === "string" ? data.attackType.slice(0, 16) : null;
      player.attackSeq = Math.max(0, Math.floor(clampNum(data.attackSeq, 0, 1e9, player.attackSeq)));
      player.actionLabel = typeof data.actionLabel === "string" ? data.actionLabel.slice(0, 24) : "IDLE";

      if (data.activeAlly && typeof data.activeAlly === "object" && VALID_ALLY_KINDS.has(data.activeAlly.kind)) {
        player.activeAlly = {
          kind: data.activeAlly.kind,
          level: Math.max(1, Math.min(10, Math.floor(clampNum(data.activeAlly.level, 1, 10, 1)))),
          stance: VALID_ALLY_STANCES.has(data.activeAlly.stance) ? data.activeAlly.stance : "follow"
        };
      } else {
        player.activeAlly = null;
      }

      socket.to(room.code).emit("player:state", serializePlayer(player));
    });

    socket.on("combat:projectile_fx", (data) => {
      const ctx = getRoomAndPlayer(socket);
      if (!ctx || !data || typeof data !== "object") return;
      const { room, player } = ctx;
      if (player.isDead) return;

      const now = Date.now();
      if (now - player.lastProjFxAt < MIN_PROJ_FX_INTERVAL_MS) return;
      player.lastProjFxAt = now;

      const kind = data.kind === "spear" ? "spear" : "arrow";
      player.recentProjectiles = player.recentProjectiles.filter((p) => now - p.ts < PROJECTILE_TTL_MS);
      if (player.recentProjectiles.length < 8) {
        player.recentProjectiles.push({ kind, ts: now });
      }

      socket.to(room.code).emit("combat:projectile_fx", {
        senderId: player.id,
        kind,
        ox: clampNum(data.ox, player.x - 4, player.x + 4, player.x),
        oy: clampNum(data.oy, player.y - 2, player.y + 5, player.y + 1.4),
        oz: clampNum(data.oz, player.z - 4, player.z + 4, player.z),
        vx: clampNum(data.vx, -120, 120, 0),
        vy: clampNum(data.vy, -120, 120, 0),
        vz: clampNum(data.vz, -120, 120, 0)
      });
    });

    // Server-authoritative PvP melee hit check
    socket.on("combat:melee_hit", (data, ack) => {
      const cb = typeof ack === "function" ? ack : () => {};
      const ctx = getRoomAndPlayer(socket);
      if (!ctx || !data || typeof data !== "object") return cb({ ok: false });
      const { room, player: attacker } = ctx;
      if (attacker.isDead) return cb({ ok: false });

      const targetId = typeof data.targetId === "string" ? data.targetId : "";
      const target = room.players.get(targetId);
      if (!target || target.id === attacker.id || target.isDead) return cb({ ok: false });

      const weapon = VALID_WEAPONS.has(data.weapon) ? data.weapon : attacker.weapon;
      const specTable = WEAPON_DAMAGE[weapon] || WEAPON_DAMAGE.sword;
      const now = Date.now();
      if (now - attacker.lastCombatAt < specTable.cooldownMs) {
        return cb({ ok: false, reason: "cooldown" });
      }

      // Verify proximity using server-tracked positions (+ tolerance for net latency & mounts)
      const dx = target.x - attacker.x;
      const dz = target.z - attacker.z;
      const dy = Math.abs(target.y - attacker.y);
      if (Math.hypot(dx, dz) > 7.2 || dy > 4.5) {
        return cb({ ok: false, reason: "out_of_range" });
      }
      attacker.lastCombatAt = now;

      const attackType = typeof data.attackType === "string" ? data.attackType : "light";
      const baseDmg = specTable[attackType] || specTable.light || specTable.thrust || specTable.combo || specTable.cleave || specTable.crush || 20;
      const lvlMult = UPGRADE_DMG_MULT[attacker.weaponLevel] || 1.0;
      let dmg = Math.round(baseDmg * lvlMult);

      let dodged = false;
      let blocked = false;
      let guardBroken = false;
      let shielded = false;
      if (now <= target.rollExpiresAt) {
        dodged = true;
        dmg = 0;
      } else if (target.isBlocking && target.weapon === "sword") {
        const len = Math.hypot(dx, dz) || 1;
        const toAttackerX = -dx / len;
        const toAttackerZ = -dz / len;
        const tFwdX = Math.sin(target.yaw);
        const tFwdZ = Math.cos(target.yaw);
        if (tFwdX * toAttackerX + tFwdZ * toAttackerZ > -0.3) {
          if (attackType === "sunder") {
            guardBroken = true;
            dmg = Math.round(dmg * 0.65);
          } else {
            blocked = true;
            dmg = 0;
          }
        }
      }
      if (!dodged && !blocked && dmg > 0) {
        const wardRes = applyShieldMitigation(target, dmg, now);
        dmg = wardRes.damage;
        shielded = wardRes.shielded;
      }

      if (dmg > 0) {
        target.health = Math.max(0, target.health - dmg);
      }

      const len = Math.hypot(dx, dz) || 1;
      const knockX = Number((dx / len).toFixed(3));
      const knockZ = Number((dz / len).toFixed(3));

      io.to(room.code).emit("player:damaged", {
        targetId: target.id,
        attackerId: attacker.id,
        attackerName: attacker.username,
        weapon,
        damage: dmg,
        blocked,
        guardBroken,
        dodged,
        shielded,
        isHeadshot: false,
        health: target.health,
        maxHealth: target.maxHealth,
        knockX,
        knockZ
      });

      if (target.health <= 0 && !target.isDead) {
        target.isDead = true;
        io.to(room.code).emit("player:died", {
          targetId: target.id,
          targetName: target.username,
          killerId: attacker.id,
          killerName: attacker.username
        });
        io.to(room.code).emit("chat:message", makeChatPacket(
          "system",
          "System",
          `${attacker.username} defeated ${target.username}!`,
          true
        ));
      }

      return cb({ ok: true, damage: dmg, blocked, dodged, health: target.health });
    });

    // Server-authoritative PvP projectile hit check (bow arrow / thrown spear)
    socket.on("combat:projectile_hit", (data, ack) => {
      const cb = typeof ack === "function" ? ack : () => {};
      const ctx = getRoomAndPlayer(socket);
      if (!ctx || !data || typeof data !== "object") return cb({ ok: false });
      const { room, player: attacker } = ctx;
      if (attacker.isDead) return cb({ ok: false });

      const targetId = typeof data.targetId === "string" ? data.targetId : "";
      const target = room.players.get(targetId);
      if (!target || target.id === attacker.id || target.isDead) return cb({ ok: false });

      const kind = data.kind === "spear" ? "spear" : "bow";
      const projKind = kind === "spear" ? "spear" : "arrow";
      const specTable = WEAPON_DAMAGE[kind] || WEAPON_DAMAGE.bow;
      const now = Date.now();
      if (now - attacker.lastCombatAt < specTable.cooldownMs) {
        return cb({ ok: false, reason: "cooldown" });
      }

      const dx = target.x - attacker.x;
      const dz = target.z - attacker.z;
      const distXZ = Math.hypot(dx, dz);
      const maxRange = kind === "spear" ? 85 : 145;
      if (distXZ > maxRange) {
        return cb({ ok: false, reason: "out_of_range" });
      }

      // Verify a matching projectile was actually fired recently by this attacker
      attacker.recentProjectiles = attacker.recentProjectiles.filter((p) => now - p.ts < PROJECTILE_TTL_MS);
      const projIdx = attacker.recentProjectiles.findIndex((p) => p.kind === projKind);
      if (projIdx === -1) {
        return cb({ ok: false, reason: "no_projectile" });
      }
      attacker.recentProjectiles.splice(projIdx, 1);
      attacker.lastCombatAt = now;

      const isHeadshot = kind === "bow" && Boolean(data.isHeadshot);
      const baseDmg = kind === "spear" ? WEAPON_DAMAGE.spear.throw : WEAPON_DAMAGE.bow.arrow;
      const lvlMult = UPGRADE_DMG_MULT[attacker.weaponLevel] || 1.0;
      let dmg = Math.round(baseDmg * lvlMult * (isHeadshot ? WEAPON_DAMAGE.bow.headshotMult : 1));

      let dodged = false;
      let blocked = false;
      let shielded = false;
      if (now <= target.rollExpiresAt) {
        dodged = true;
        dmg = 0;
      } else if (target.isBlocking && target.weapon === "sword" && !isHeadshot) {
        const len = Math.hypot(dx, dz) || 1;
        const toAttackerX = -dx / len;
        const toAttackerZ = -dz / len;
        const tFwdX = Math.sin(target.yaw);
        const tFwdZ = Math.cos(target.yaw);
        if (tFwdX * toAttackerX + tFwdZ * toAttackerZ > -0.3) {
          blocked = true;
          dmg = 0;
        }
      }
      if (!dodged && !blocked && dmg > 0) {
        const wardRes = applyShieldMitigation(target, dmg, now);
        dmg = wardRes.damage;
        shielded = wardRes.shielded;
      }

      if (dmg > 0) {
        target.health = Math.max(0, target.health - dmg);
      }

      const len = Math.hypot(dx, dz) || 1;
      io.to(room.code).emit("player:damaged", {
        targetId: target.id,
        attackerId: attacker.id,
        attackerName: attacker.username,
        weapon: kind,
        damage: dmg,
        blocked,
        dodged,
        shielded,
        isHeadshot,
        health: target.health,
        maxHealth: target.maxHealth,
        knockX: Number((dx / len).toFixed(3)),
        knockZ: Number((dz / len).toFixed(3))
      });

      if (target.health <= 0 && !target.isDead) {
        target.isDead = true;
        io.to(room.code).emit("player:died", {
          targetId: target.id,
          targetName: target.username,
          killerId: attacker.id,
          killerName: attacker.username
        });
        io.to(room.code).emit("chat:message", makeChatPacket(
          "system",
          "System",
          `${attacker.username} felled ${target.username}${isHeadshot ? " with a headshot" : ""}!`,
          true
        ));
      }

      return cb({ ok: true, damage: dmg, blocked, dodged, health: target.health });
    });

    // Server-authoritative PvE damage (server computes night bonus from room.timeOfDay & roll window)
    socket.on("combat:pve_hit", (data) => {
      const ctx = getRoomAndPlayer(socket);
      if (!ctx || !data || typeof data !== "object") return;
      const { room, player } = ctx;
      if (player.isDead) return;

      const now = Date.now();
      if (now - player.lastPveAt < 220) return;
      player.lastPveAt = now;

      const enemyKind = typeof data.enemyKind === "string" ? data.enemyKind : "guardian";
      const base = PVE_DAMAGE[enemyKind] || PVE_DAMAGE.guardian;
      const isNightServer = room.timeOfDay < 0.23 || room.timeOfDay > 0.77;
      const nightMult = isNightServer ? 1.45 : 1.0;
      let dmg = Math.round(base * nightMult);

      let dodged = false;
      let blocked = false;
      let shielded = false;
      if (now <= player.rollExpiresAt) {
        dodged = true;
        dmg = 0;
      } else if (player.isBlocking && data.frontalBlock) {
        if (data.guardBroken) {
          dmg = Math.round(dmg * 0.5);
        } else {
          blocked = true;
          dmg = 0;
        }
      }
      if (!dodged && !blocked && dmg > 0) {
        const wardRes = applyShieldMitigation(player, dmg, now);
        dmg = wardRes.damage;
        shielded = wardRes.shielded;
      }

      if (dmg > 0) {
        player.health = Math.max(0, player.health - dmg);
      }

      io.to(room.code).emit("player:damaged", {
        targetId: player.id,
        attackerId: "pve",
        attackerName: enemyKind,
        weapon: "pve",
        damage: dmg,
        blocked,
        dodged,
        shielded,
        isHeadshot: false,
        health: player.health,
        maxHealth: player.maxHealth,
        knockX: clampNum(data.knockX, -1, 1, 0),
        knockZ: clampNum(data.knockZ, -1, 1, 0),
        guardBroken: Boolean(data.guardBroken)
      });

      if (player.health <= 0 && !player.isDead) {
        player.isDead = true;
        io.to(room.code).emit("player:died", {
          targetId: player.id,
          targetName: player.username,
          killerId: "pve",
          killerName: enemyKind
        });
        io.to(room.code).emit("chat:message", makeChatPacket(
          "system",
          "System",
          `${player.username} fell to an ancient foe.`,
          true
        ));
      }
    });

    // Server-authoritative healing (validated proximity, rations & cooldowns), starvation, and respawn
    socket.on("player:action", (data) => {
      const ctx = getRoomAndPlayer(socket);
      if (!ctx || !data || typeof data !== "object") return;
      const { room, player } = ctx;
      const type = String(data.type || "");
      const now = Date.now();

      if (type === "respawn") {
        player.isDead = false;
        player.health = MAX_HEALTH;
        player.mana = MAX_MANA;
        player.lastManaRegenAt = now;
        player.manaRegenResumeAt = 0;
        player.shieldExpiresAt = 0;
        player.shieldReduction = 0;
        player.frozenUntil = 0;
        player.windDashExpiresAt = 0;
        player.recentFireballs = [];
        for (const sId of VALID_SPELL_IDS) player.spellCooldowns[sId] = 0;
        player.x = 0;
        player.y = 0;
        player.z = 0;
        player.lastStateAt = now;
        io.to(room.code).emit("player:respawned", {
          playerId: player.id,
          health: player.health,
          maxHealth: player.maxHealth,
          mana: player.mana,
          maxMana: player.maxMana
        });
        io.to(room.code).emit("chat:message", makeChatPacket(
          "system",
          "System",
          `${player.username} respawned at the Ancient Courtyard.`,
          true
        ));
        return;
      }

      if (player.isDead) return;

      if (type === "craft_ration") {
        if (now - player.lastCraftAt < 1200) return;
        player.lastCraftAt = now;
        player.rations = Math.min(12, player.rations + 2);
        return;
      }

      if (type === "starvation_tick") {
        if (now - player.lastStarveAt < 850) return;
        player.lastStarveAt = now;
        if (player.health > 1) {
          player.health = Math.max(1, player.health - 2);
          io.to(room.code).emit("player:health", {
            playerId: player.id,
            health: player.health,
            maxHealth: player.maxHealth,
            reason: "starvation"
          });
        }
        return;
      }

      if (now - player.lastHealAt < 750) return;
      let delta = 0;
      if (type === "eat_ration") {
        if (player.rations <= 0) return;
        player.rations -= 1;
        delta = 28;
      } else if (type === "drink_tonic") {
        if (now - player.lastTonicAt < 15000) return;
        player.lastTonicAt = now;
        delta = 60;
      } else if (type === "campfire_tick") {
        if (!isNearCampHealSpot(room, player)) return;
        delta = 4;
      } else if (type === "rest_camp") {
        if (!isNearCampHealSpot(room, player)) return;
        delta = 45;
      } else if (type === "mira_heal") {
        if (Math.hypot(player.x - MIRA_POS.x, player.z - MIRA_POS.z) > 16.0) return;
        delta = MAX_HEALTH;
      } else if (type === "quest_heal") {
        if (player.questHealed) return;
        player.questHealed = true;
        delta = MAX_HEALTH;
      } else {
        return;
      }

      player.lastHealAt = now;
      player.health = Math.min(MAX_HEALTH, player.health + delta);
      io.to(room.code).emit("player:health", {
        playerId: player.id,
        health: player.health,
        maxHealth: player.maxHealth,
        reason: type
      });
    });

    // Server-authoritative Magic Casting (ownership, mana, cooldown & spell damage)
    socket.on("spell:cast", (data, ack) => {
      const cb = typeof ack === "function" ? ack : () => {};
      const ctx = getRoomAndPlayer(socket);
      if (!ctx || !data || typeof data !== "object") {
        return cb({ ok: false, error: "Not in an active room." });
      }
      const { room, player } = ctx;
      if (player.isDead) {
        return cb({ ok: false, error: "Cannot cast while defeated." });
      }

      const spellId = typeof data.spellId === "string" ? data.spellId : "";
      if (!VALID_SPELLS.has(spellId)) {
        return cb({ ok: false, reason: "invalid_spell", error: "Unknown spell." });
      }
      if (!player.ownership || !player.ownership.spells.includes(spellId)) {
        return cb({ ok: false, reason: "not_owned", error: "Spell is not owned." });
      }

      const now = Date.now();
      recomputePlayerMana(player, now);
      const spellLvl = (player.spellLevels && player.spellLevels[spellId]) || 1;
      const stats = getScaledSpellStats(spellId, spellLvl);
      if (!stats) {
        return cb({ ok: false, error: "Spell data unavailable." });
      }

      const readyAt = (player.spellCooldowns && player.spellCooldowns[spellId]) || 0;
      if (now < readyAt) {
        return cb({
          ok: false,
          reason: "cooldown",
          remainingMs: readyAt - now,
          mana: player.mana,
          spellCooldowns: getCooldownRemainingMap(player, now),
          error: `${SPELL_CATALOG[spellId].label} is on cooldown (${((readyAt - now) / 1000).toFixed(1)}s).`
        });
      }

      if (player.mana < stats.manaCost) {
        return cb({
          ok: false,
          reason: "no_mana",
          mana: player.mana,
          requiredMana: stats.manaCost,
          spellCooldowns: getCooldownRemainingMap(player, now),
          error: `Not enough Mana (${Math.floor(player.mana)}/${stats.manaCost}).`
        });
      }

      player.mana = Math.max(0, Number((player.mana - stats.manaCost).toFixed(2)));
      player.manaRegenResumeAt = now + MANA_REGEN_DELAY_MS;
      player.lastManaRegenAt = now;
      player.spellCooldowns[spellId] = now + stats.cooldownMs;

      const ox = clampNum(data.ox, player.x - 4, player.x + 4, player.x);
      const oy = clampNum(data.oy, player.y - 2, player.y + 5, player.y + 1.4);
      const oz = clampNum(data.oz, player.z - 4, player.z + 4, player.z);
      const dirX = clampNum(data.dirX, -1, 1, Math.sin(player.yaw));
      const dirY = clampNum(data.dirY, -1, 1, 0);
      const dirZ = clampNum(data.dirZ, -1, 1, Math.cos(player.yaw));
      const maxRange = (stats.range || 38) + 6;
      const sx = clampNum(data.sx, player.x - maxRange, player.x + maxRange, player.x);
      const sy = clampNum(data.sy, -25, 160, player.y);
      const sz = clampNum(data.sz, player.z - maxRange, player.z + maxRange, player.z);

      let durationMs = 0;
      const hitTargets = [];

      function applySpellPvpHit(target, baseDmg, knockOriginX, knockOriginZ, extraFreezeMs) {
        let dmg = baseDmg;
        let dodged = false;
        let shielded = false;
        if (now <= target.rollExpiresAt) {
          dodged = true;
          dmg = 0;
        } else {
          const wardRes = applyShieldMitigation(target, dmg, now);
          dmg = wardRes.damage;
          shielded = wardRes.shielded;
        }
        if (dmg > 0) {
          target.health = Math.max(0, target.health - dmg);
        }
        if (extraFreezeMs > 0 && !dodged) {
          target.frozenUntil = Math.max(target.frozenUntil || 0, now + extraFreezeMs);
        }
        const kdx = target.x - knockOriginX;
        const kdz = target.z - knockOriginZ;
        const klen = Math.hypot(kdx, kdz) || 1;
        io.to(room.code).emit("player:damaged", {
          targetId: target.id,
          attackerId: player.id,
          attackerName: player.username,
          weapon: spellId,
          damage: dmg,
          blocked: false,
          dodged,
          shielded,
          frozenMs: dodged ? 0 : (extraFreezeMs || 0),
          isHeadshot: false,
          health: target.health,
          maxHealth: target.maxHealth,
          knockX: Number((kdx / klen).toFixed(3)),
          knockZ: Number((kdz / klen).toFixed(3))
        });
        hitTargets.push({ id: target.id, damage: dmg, dodged, shielded });
        if (target.health <= 0 && !target.isDead) {
          target.isDead = true;
          io.to(room.code).emit("player:died", {
            targetId: target.id,
            targetName: target.username,
            killerId: player.id,
            killerName: player.username
          });
          io.to(room.code).emit("chat:message", makeChatPacket(
            "system",
            "System",
            `${player.username} defeated ${target.username} with ${SPELL_CATALOG[spellId].label}!`,
            true
          ));
        }
      }

      if (spellId === "fireball") {
        player.recentFireballs = player.recentFireballs.filter((f) => now <= f.expiresAt);
        if (player.recentFireballs.length < 6) {
          player.recentFireballs.push({
            castAt: now,
            expiresAt: now + FIREBALL_TTL_MS,
            damage: stats.pvpDamage,
            radius: stats.radius
          });
        }
      } else if (spellId === "freeze") {
        const freezeMs = Math.round((stats.freezeDuration || 3.5) * 1000);
        for (const target of room.players.values()) {
          if (target.id === player.id || target.isDead) continue;
          const distXZ = Math.hypot(target.x - player.x, target.z - player.z);
          if (distXZ <= (stats.radius || 6.2) + 1.5 && Math.abs(target.y - player.y) <= 5.0) {
            applySpellPvpHit(target, stats.pvpDamage, player.x, player.z, freezeMs);
          }
        }
      } else if (spellId === "lightning") {
        for (const target of room.players.values()) {
          if (target.id === player.id || target.isDead) continue;
          const distXZ = Math.hypot(target.x - sx, target.z - sz);
          if (distXZ <= (stats.radius || 3.8) + 1.4 && Math.abs(target.y - sy) <= 7.5) {
            applySpellPvpHit(target, stats.pvpDamage, sx, sz, 0);
          }
        }
      } else if (spellId === "heal") {
        player.health = Math.min(MAX_HEALTH, player.health + (stats.healAmount || 38));
        io.to(room.code).emit("player:health", {
          playerId: player.id,
          health: player.health,
          maxHealth: player.maxHealth,
          reason: "spell_heal"
        });
      } else if (spellId === "shield") {
        durationMs = Math.round((stats.duration || 5.5) * 1000);
        player.shieldExpiresAt = now + durationMs;
        player.shieldReduction = Math.min(0.82, stats.damageReduction || 0.6);
      } else if (spellId === "dash") {
        durationMs = Math.round((stats.duration || 0.36) * 1000);
        if (player.mount === "foot") {
          player.windDashExpiresAt = now + durationMs + 350;
          player.rollExpiresAt = Math.max(player.rollExpiresAt, now + durationMs + 250);
        }
      }

      socket.to(room.code).emit("spell:cast", {
        senderId: player.id,
        username: player.username,
        spellId,
        ox, oy, oz,
        dirX, dirY, dirZ,
        sx, sy, sz,
        speed: stats.speed || 28,
        radius: stats.radius || 3.4,
        durationMs
      });

      return cb({
        ok: true,
        spellId,
        mana: player.mana,
        maxMana: player.maxMana,
        cooldownMs: stats.cooldownMs,
        durationMs,
        health: player.health,
        hits: hitTargets
      });
    });

    // Server-authoritative Fireball splash impact check
    socket.on("spell:impact", (data, ack) => {
      const cb = typeof ack === "function" ? ack : () => {};
      const ctx = getRoomAndPlayer(socket);
      if (!ctx || !data || typeof data !== "object") return cb({ ok: false });
      const { room, player: attacker } = ctx;
      if (attacker.isDead) return cb({ ok: false });

      const spellId = data.spellId === "fireball" ? "fireball" : "";
      if (!spellId) return cb({ ok: false });

      const now = Date.now();
      attacker.recentFireballs = attacker.recentFireballs.filter((f) => now <= f.expiresAt);
      const fb = attacker.recentFireballs.shift();
      if (!fb) {
        return cb({ ok: false, reason: "no_projectile" });
      }

      const ix = clampNum(data.ix, attacker.x - 65, attacker.x + 65, attacker.x);
      const iy = clampNum(data.iy, -25, 160, attacker.y);
      const iz = clampNum(data.iz, attacker.z - 65, attacker.z + 65, attacker.z);

      const hits = [];
      for (const target of room.players.values()) {
        if (target.id === attacker.id || target.isDead) continue;
        const distXZ = Math.hypot(target.x - ix, target.z - iz);
        if (distXZ <= fb.radius + 1.5 && Math.abs(target.y - iy) <= 5.5) {
          let dmg = fb.damage;
          let dodged = false;
          let shielded = false;
          if (now <= target.rollExpiresAt) {
            dodged = true;
            dmg = 0;
          } else {
            const wardRes = applyShieldMitigation(target, dmg, now);
            dmg = wardRes.damage;
            shielded = wardRes.shielded;
          }
          if (dmg > 0) {
            target.health = Math.max(0, target.health - dmg);
          }
          const kdx = target.x - ix;
          const kdz = target.z - iz;
          const klen = Math.hypot(kdx, kdz) || 1;
          io.to(room.code).emit("player:damaged", {
            targetId: target.id,
            attackerId: attacker.id,
            attackerName: attacker.username,
            weapon: "fireball",
            damage: dmg,
            blocked: false,
            dodged,
            shielded,
            isHeadshot: false,
            health: target.health,
            maxHealth: target.maxHealth,
            knockX: Number((kdx / klen).toFixed(3)),
            knockZ: Number((kdz / klen).toFixed(3))
          });
          hits.push({ id: target.id, damage: dmg, dodged, shielded });
          if (target.health <= 0 && !target.isDead) {
            target.isDead = true;
            io.to(room.code).emit("player:died", {
              targetId: target.id,
              targetName: target.username,
              killerId: attacker.id,
              killerName: attacker.username
            });
            io.to(room.code).emit("chat:message", makeChatPacket(
              "system",
              "System",
              `${attacker.username} felled ${target.username} with Fireball!`,
              true
            ));
          }
        }
      }

      socket.to(room.code).emit("spell:impact", {
        senderId: attacker.id,
        spellId: "fireball",
        ix, iy, iz,
        radius: fb.radius
      });

      return cb({ ok: true, hits });
    });

    socket.on("camp:built", (data) => {
      const ctx = getRoomAndPlayer(socket);
      if (!ctx || !data || typeof data !== "object") return;
      const { room, player } = ctx;
      if (!VALID_CAMP_KINDS.has(data.kind)) return;
      const now = Date.now();
      if (now - player.lastCampAt < MIN_CAMP_INTERVAL_MS) return;
      if (player.campCount >= MAX_CAMP_PER_PLAYER || room.campStructures.length >= MAX_CAMP_PER_ROOM) return;
      player.lastCampAt = now;
      player.campCount += 1;

      const struct = {
        kind: data.kind,
        x: clampNum(data.x, player.x - 10, player.x + 10, player.x),
        y: clampNum(data.y, player.y - 6, player.y + 6, player.y),
        z: clampNum(data.z, player.z - 10, player.z + 10, player.z),
        yaw: clampNum(data.yaw, -Math.PI * 4, Math.PI * 4, 0)
      };
      room.campStructures.push(struct);
      socket.to(room.code).emit("camp:built", {
        builderName: player.username,
        structure: struct
      });
    });

    socket.on("world:time", (data) => {
      const ctx = getRoomAndPlayer(socket);
      if (!ctx || !data || typeof data !== "object") return;
      const { room, player } = ctx;
      if (room.hostId !== player.id) return;
      room.timeOfDay = clampNum(data.timeOfDay, 0, 1, room.timeOfDay);
      socket.to(room.code).emit("world:time", { timeOfDay: room.timeOfDay });
    });

    socket.on("chat:send", (data, ack) => {
      const cb = typeof ack === "function" ? ack : () => {};
      const authedUser = getSessionUser(socket);
      if (!authedUser) return cb({ ok: false, error: "Authentication required." });
      const ctx = getRoomAndPlayer(socket);
      if (!ctx) return cb({ ok: false, error: "Join a room first to chat." });

      const { room, player } = ctx;
      const now = Date.now();
      if (now - player.lastChatAt < 400) {
        return cb({ ok: false, error: "You are sending messages too fast." });
      }
      const raw = typeof (data && data.text) === "string" ? data.text : "";
      const text = raw.replace(/[\r\n\t]+/g, " ").trim().slice(0, 200);
      if (!text) return cb({ ok: false, error: "Message cannot be empty." });

      player.lastChatAt = now;
      io.to(room.code).emit("chat:message", makeChatPacket(player.id, player.username, text, false));
      return cb({ ok: true });
    });

    // List accepted friends and their online / invited / in-party status
    socket.on("party:online_friends", async (_payload, ack) => {
      const cb = typeof ack === "function" ? ack : () => {};
      const authedUser = getSessionUser(socket);
      if (!authedUser) return cb({ ok: false, error: "Authentication required." });
      if (!checkDbConnected()) return cb({ ok: false, error: "Database unavailable." });
      try {
        const meId = authedUser.id;
        const rows = await FriendshipModel.find({
          status: "accepted",
          $or: [{ requesterId: meId }, { recipientId: meId }]
        }).lean();

        const otherIds = rows.map((r) => String(r.requesterId) === meId ? String(r.recipientId) : String(r.requesterId));
        const friendUsers = otherIds.length > 0
          ? await UserModel.find({ _id: { $in: otherIds } }).select("_id username").lean()
          : [];

        const ctx = getRoomAndPlayer(socket);
        const room = ctx ? ctx.room : null;
        const inRoomUserIds = room ? new Set(Array.from(room.players.values()).map((p) => String(p.userId))) : new Set();

        const list = friendUsers.map((u) => {
          const uid = String(u._id);
          const p = presence.getUserPresence(uid);
          return {
            userId: uid,
            username: u.username,
            online: Boolean(p && p.online),
            inRoom: Boolean(p && p.inRoom),
            statusText: (p && p.statusText) || "Offline",
            inThisRoom: inRoomUserIds.has(uid),
            alreadyInvited: Boolean(room && room.pendingInvites && room.pendingInvites.has(uid))
          };
        });
        list.sort((a, b) => (a.online !== b.online ? (a.online ? -1 : 1) : a.username.localeCompare(b.username)));
        return cb({ ok: true, friends: list });
      } catch (err) {
        return cb({ ok: false, error: "Could not fetch friends list." });
      }
    });

    // Invite an online accepted friend into current Survival room
    socket.on("party:invite", async (data, ack) => {
      const cb = typeof ack === "function" ? ack : () => {};
      const authedUser = getSessionUser(socket);
      if (!authedUser) return cb({ ok: false, error: "Authentication required." });
      const ctx = getRoomAndPlayer(socket);
      if (!ctx || !data || typeof data !== "object") {
        return cb({ ok: false, error: "Join or host a Survival room first." });
      }
      const { room, player } = ctx;
      const now = Date.now();
      if (now - player.lastInviteAt < MIN_INVITE_INTERVAL_MS) {
        return cb({ ok: false, error: "Please wait before sending another invite." });
      }
      if (room.players.size >= MAX_PLAYERS_PER_ROOM) {
        return cb({ ok: false, error: `Room is full (${MAX_PLAYERS_PER_ROOM}/${MAX_PLAYERS_PER_ROOM}).` });
      }

      const targetUserId = typeof data.targetUserId === "string" ? data.targetUserId.trim() : "";
      if (!targetUserId || targetUserId === authedUser.id) {
        return cb({ ok: false, error: "Select an online friend to invite." });
      }
      if (!checkDbConnected()) {
        return cb({ ok: false, error: "Database unavailable to verify friendship." });
      }

      const pairKey = makePairKey(authedUser.id, targetUserId);
      const rel = await FriendshipModel.findOne({ pairKey, status: "accepted" });
      if (!rel) {
        return cb({ ok: false, error: "Only accepted friends can be invited to this private party." });
      }
      if (!presence.isUserOnline(targetUserId)) {
        return cb({ ok: false, error: "That friend is currently offline." });
      }

      for (const member of room.players.values()) {
        if (String(member.userId) === targetUserId) {
          return cb({ ok: false, error: `${member.username} is already in your party.` });
        }
      }

      const targetUser = await UserModel.findById(targetUserId).select("_id username").lean();
      if (!targetUser) {
        return cb({ ok: false, error: "Friend account not found." });
      }

      player.lastInviteAt = now;
      room.invitedUserIds.add(targetUserId);
      room.pendingInvites.set(targetUserId, {
        fromUserId: authedUser.id,
        fromUsername: player.username,
        toUserId: targetUserId,
        toUsername: targetUser.username,
        createdAt: now
      });

      presence.emitToUser(targetUserId, "party:invite_received", {
        roomCode: room.code,
        isPrivate: Boolean(room.isPrivate),
        inviterId: authedUser.id,
        inviterName: player.username,
        playerCount: room.players.size,
        maxPlayers: MAX_PLAYERS_PER_ROOM
      });

      emitPartyRoster(room);
      io.to(room.code).emit("chat:message", makeChatPacket(
        "system",
        "System",
        `${player.username} invited ${targetUser.username} to the party.`,
        true
      ));
      return cb({ ok: true, invitedUsername: targetUser.username });
    });

    // Accept (Join) or Decline a party invite
    socket.on("party:respond_invite", async (data, ack) => {
      const cb = typeof ack === "function" ? ack : () => {};
      const authedUser = getSessionUser(socket);
      if (!authedUser) return cb({ ok: false, error: "Authentication required." });
      const rawCode = typeof (data && data.roomCode) === "string" ? data.roomCode : "";
      const code = rawCode.trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        return cb({ ok: false, error: "That party room has already closed." });
      }
      if (!room.invitedUserIds.has(authedUser.id)) {
        return cb({ ok: false, error: "You do not have an active invite for this private room." });
      }

      const accept = Boolean(data && data.accept);
      if (!accept) {
        room.invitedUserIds.delete(authedUser.id);
        if (room.pendingInvites) room.pendingInvites.delete(authedUser.id);
        emitPartyRoster(room);
        io.to(room.code).emit("chat:message", makeChatPacket(
          "system",
          "System",
          `${authedUser.username} declined the party invite.`,
          true
        ));
        return cb({ ok: true, declined: true });
      }

      return joinValidatedRoom(socket, room, authedUser, data && data.initialState, cb);
    });

    // Shared Party Quests: start / advance together
    socket.on("quest:share_start", (data, ack) => {
      const cb = typeof ack === "function" ? ack : () => {};
      const ctx = getRoomAndPlayer(socket);
      if (!ctx || !data || typeof data !== "object") return cb({ ok: false, error: "Not in a party room." });
      const { room, player } = ctx;
      const qId = typeof data.questId === "string" ? data.questId : "";
      const quest = room.sharedQuests && room.sharedQuests.find((q) => q.id === qId);
      if (!quest) return cb({ ok: false, error: "Unknown shared quest." });
      if (quest.status !== "available") return cb({ ok: false, error: "Quest already active or completed." });

      quest.status = "active";
      quest.startedBy = player.username;
      io.to(room.code).emit("party:quests", { sharedQuests: room.sharedQuests });
      io.to(room.code).emit("chat:message", makeChatPacket(
        "system",
        "System",
        `${player.username} started Shared Quest: ${quest.title} (0/${quest.target}).`,
        true
      ));
      return cb({ ok: true, sharedQuests: room.sharedQuests });
    });

    socket.on("quest:share_progress", (data) => {
      const ctx = getRoomAndPlayer(socket);
      if (!ctx || !data || typeof data !== "object") return;
      const { room, player } = ctx;
      if (player.isDead) return;
      const now = Date.now();
      if (now - player.lastQuestProgressAt < MIN_QUEST_PROGRESS_MS) return;
      player.lastQuestProgressAt = now;

      const kind = data.kind === "gather" ? "gather" : "kills";
      let updated = false;
      for (const q of room.sharedQuests || []) {
        if (q.status !== "active" || q.kind !== kind) continue;
        q.progress = Math.min(q.target, q.progress + 1);
        updated = true;
        if (q.progress >= q.target) {
          q.status = "completed";
          const healAmt = q.id === "party_slayers" ? MAX_HEALTH : 25;
          for (const ally of room.players.values()) {
            if (!ally.isDead) {
              ally.health = Math.min(MAX_HEALTH, ally.health + healAmt);
              ally.mana = Math.min(MAX_MANA, ally.mana + 25);
              if (q.id === "party_harvest") ally.rations = Math.min(12, ally.rations + 2);
              io.to(room.code).emit("player:health", {
                playerId: ally.id,
                health: ally.health,
                maxHealth: ally.maxHealth,
                reason: "shared_quest"
              });
            }
          }
          io.to(room.code).emit("party:quest_completed", {
            questId: q.id,
            title: q.title,
            rewardGold: q.rewardGold,
            rewardText: q.rewardText,
            completedBy: player.username
          });
          io.to(room.code).emit("chat:message", makeChatPacket(
            "system",
            "System",
            `Shared Quest Complete: ${q.title}! (${q.rewardText})`,
            true
          ));
        }
      }
      if (updated) {
        io.to(room.code).emit("party:quests", { sharedQuests: room.sharedQuests });
      }
    });

    // Co-op Revive Downed Teammate (server verifies alive reviver, dead target & proximity)
    socket.on("party:revive", (data, ack) => {
      const cb = typeof ack === "function" ? ack : () => {};
      const ctx = getRoomAndPlayer(socket);
      if (!ctx || !data || typeof data !== "object") return cb({ ok: false, error: "Not in a party room." });
      const { room, player: reviver } = ctx;
      if (reviver.isDead) return cb({ ok: false, error: "You cannot revive while defeated." });

      const now = Date.now();
      if (now - reviver.lastReviveAt < REVIVE_COOLDOWN_MS) {
        return cb({ ok: false, error: "Revive cooling down." });
      }

      const targetId = typeof data.targetId === "string" ? data.targetId : "";
      const target = room.players.get(targetId);
      if (!target || target.id === reviver.id) {
        return cb({ ok: false, error: "Teammate not found." });
      }
      if (!target.isDead) {
        return cb({ ok: false, error: `${target.username} does not need reviving.` });
      }

      const distXZ = Math.hypot(target.x - reviver.x, target.z - reviver.z);
      const distY = Math.abs(target.y - reviver.y);
      if (distXZ > REVIVE_RANGE || distY > 4.0) {
        return cb({ ok: false, error: `Move closer to ${target.username} to revive them.` });
      }

      reviver.lastReviveAt = now;
      target.isDead = false;
      target.health = 50;
      target.mana = Math.max(target.mana || 0, 35);
      target.rollExpiresAt = now + 1500;
      target.lastStateAt = now;

      io.to(room.code).emit("player:revived", {
        targetId: target.id,
        targetName: target.username,
        reviverId: reviver.id,
        reviverName: reviver.username,
        health: target.health,
        maxHealth: target.maxHealth,
        mana: target.mana,
        maxMana: target.maxMana,
        x: target.x,
        y: target.y,
        z: target.z
      });
      emitPartyRoster(room);
      io.to(room.code).emit("chat:message", makeChatPacket(
        "system",
        "System",
        `${reviver.username} revived ${target.username}!`,
        true
      ));
      return cb({ ok: true, targetId: target.id, health: target.health });
    });

    socket.on("disconnect", () => {
      unregisterUserSocket(user.id, socket);
      leaveCurrentRoom(socket, "disconnect");
    });
  });

  return {
    rooms,
    getStats() {
      return {
        roomCount: rooms.size,
        totalPlayers: socketToRoom.size
      };
    }
  };
}
