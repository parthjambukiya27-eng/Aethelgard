// ============================================================================
// SURVIVAL MULTIPLAYER SERVER — ROOMS, AUTH GUARD, AUTHORITATIVE COMBAT & CHAT
// Up to 4 logged-in players per room. Server decides all health & damage.
// ============================================================================
import crypto from "crypto";

export const MAX_PLAYERS_PER_ROOM = 4;
export const MAX_HEALTH = 100;
const WORLD_LIMIT = 600;
const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const VALID_WEAPONS = new Set(["sword", "bow", "spear", "dualswords"]);
const VALID_MOUNTS = new Set(["foot", "horse", "chariot", "bird"]);
const VALID_CAMP_KINDS = new Set(["campfire", "tent", "palisade", "watchtower"]);

const WEAPON_DAMAGE = {
  sword: { light: 20, heavy: 45, arrow: 20, throw: 20, cooldownMs: 240 },
  bow: { arrow: 22, headshotMult: 1.75, cooldownMs: 240 },
  spear: { thrust: 26, sweep: 36, throw: 52, cooldownMs: 260 },
  dualswords: { combo: 18, spin: 38, cooldownMs: 150 }
};

const UPGRADE_DMG_MULT = { 1: 1.0, 2: 1.25, 3: 1.55, 4: 1.9 };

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

function serializePlayer(p) {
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
    isDead: p.isDead,
    weapon: p.weapon,
    weaponLevel: p.weaponLevel,
    mount: p.mount,
    mountSpeed: p.mountSpeed,
    isFlying: p.isFlying,
    isGrounded: p.isGrounded,
    isRolling: p.isRolling,
    isBlocking: p.isBlocking,
    isAiming: p.isAiming,
    attackType: p.attackType,
    attackSeq: p.attackSeq,
    actionLabel: p.actionLabel
  };
}

function serializeRoom(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    maxPlayers: MAX_PLAYERS_PER_ROOM,
    timeOfDay: room.timeOfDay,
    campStructures: room.campStructures.slice(),
    players: Array.from(room.players.values()).map(serializePlayer)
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

export function createMultiplayerController(io) {
  const rooms = new Map();
  const socketToRoom = new Map();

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

    const room = rooms.get(code);
    if (!room) return;

    const leaving = room.players.get(socket.id);
    room.players.delete(socket.id);

    if (room.players.size === 0) {
      rooms.delete(code);
      return;
    }

    if (room.hostId === socket.id) {
      const nextPlayer = room.players.values().next().value;
      if (nextPlayer) room.hostId = nextPlayer.id;
    }

    const who = leaving ? leaving.username : "Adventurer";
    const msgText = notifyReason === "disconnect"
      ? `${who} disconnected.`
      : `${who} left the room.`;

    io.to(code).emit("room:player_left", {
      playerId: socket.id,
      username: who,
      hostId: room.hostId,
      players: Array.from(room.players.values()).map(serializePlayer)
    });
    io.to(code).emit("chat:message", makeChatPacket("system", "System", msgText, true));
  }

  function createPlayerRecord(socket, room, initial = {}) {
    const user = socket.data.user;
    return {
      id: socket.id,
      userId: user.id,
      username: user.username,
      colorIndex: pickNextColorIndex(room),
      x: clampNum(initial.x, -WORLD_LIMIT, WORLD_LIMIT, 0),
      y: clampNum(initial.y, -20, 120, 0),
      z: clampNum(initial.z, -WORLD_LIMIT, WORLD_LIMIT, 0),
      yaw: clampNum(initial.yaw, -Math.PI * 4, Math.PI * 4, Math.PI),
      pitch: clampNum(initial.pitch, -2, 2, 0),
      health: MAX_HEALTH,
      maxHealth: MAX_HEALTH,
      isDead: false,
      weapon: VALID_WEAPONS.has(initial.weapon) ? initial.weapon : "sword",
      weaponLevel: Math.round(clampNum(initial.weaponLevel, 1, 4, 1)),
      mount: VALID_MOUNTS.has(initial.mount) ? initial.mount : "foot",
      mountSpeed: 0,
      isFlying: false,
      isGrounded: true,
      isRolling: false,
      isBlocking: false,
      isAiming: false,
      attackType: null,
      attackSeq: 0,
      actionLabel: "IDLE",
      lastCombatAt: 0,
      lastPveAt: 0,
      lastHealAt: 0,
      lastStarveAt: 0,
      lastChatAt: 0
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

    socket.on("room:create", (payload, ack) => {
      const cb = typeof ack === "function" ? ack : () => {};
      const authedUser = getSessionUser(socket);
      if (!authedUser) {
        return cb({ ok: false, error: "Only logged-in users can create a room." });
      }
      if (payload && payload.mode && payload.mode !== "survival") {
        return cb({ ok: false, error: "Multiplayer is available in Survival / Adventure mode only." });
      }

      leaveCurrentRoom(socket, "left");

      const code = generateRoomCode(rooms);
      const room = {
        code,
        hostId: socket.id,
        createdAt: Date.now(),
        timeOfDay: clampNum(payload && payload.timeOfDay, 0, 1, 0.36),
        players: new Map(),
        campStructures: Array.isArray(payload && payload.campStructures)
          ? payload.campStructures.slice(0, 24).filter((s) => s && VALID_CAMP_KINDS.has(s.kind)).map((s) => ({
            kind: s.kind,
            x: clampNum(s.x, -WORLD_LIMIT, WORLD_LIMIT, 0),
            y: clampNum(s.y, -20, 120, 0),
            z: clampNum(s.z, -WORLD_LIMIT, WORLD_LIMIT, 0),
            yaw: clampNum(s.yaw, -Math.PI * 4, Math.PI * 4, 0)
          }))
          : []
      };

      const player = createPlayerRecord(socket, room, payload && payload.initialState);
      room.players.set(socket.id, player);
      rooms.set(code, room);
      socketToRoom.set(socket.id, code);
      socket.join(code);

      const snapshot = serializeRoom(room);
      cb({ ok: true, selfId: socket.id, room: snapshot });
      socket.emit("chat:message", makeChatPacket(
        "system",
        "System",
        `Created Survival Room ${code} (1/${MAX_PLAYERS_PER_ROOM}). Share this code with friends!`,
        true
      ));
    });

    socket.on("room:join", (payload, ack) => {
      const cb = typeof ack === "function" ? ack : () => {};
      const authedUser = getSessionUser(socket);
      if (!authedUser) {
        return cb({ ok: false, error: "Only logged-in users can join a room." });
      }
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
      if (room.players.size >= MAX_PLAYERS_PER_ROOM) {
        return cb({ ok: false, error: `Room "${code}" is full (max ${MAX_PLAYERS_PER_ROOM} players).` });
      }

      leaveCurrentRoom(socket, "left");

      const player = createPlayerRecord(socket, room, payload && payload.initialState);
      // Slight spawn offset so joining players do not stack exactly on (0,0,0)
      const angle = (room.players.size * Math.PI) / 2;
      player.x = Number((Math.cos(angle) * 2.8).toFixed(2));
      player.z = Number((Math.sin(angle) * 2.8).toFixed(2));

      room.players.set(socket.id, player);
      socketToRoom.set(socket.id, code);
      socket.join(code);

      const serializedPlayer = serializePlayer(player);
      const snapshot = serializeRoom(room);

      cb({ ok: true, selfId: socket.id, room: snapshot });
      socket.to(code).emit("room:player_joined", {
        player: serializedPlayer,
        hostId: room.hostId,
        players: snapshot.players
      });
      io.to(code).emit("chat:message", makeChatPacket(
        "system",
        "System",
        `${player.username} joined Room ${code} (${room.players.size}/${MAX_PLAYERS_PER_ROOM}).`,
        true
      ));
    });

    socket.on("room:leave", (_payload, ack) => {
      leaveCurrentRoom(socket, "left");
      if (typeof ack === "function") ack({ ok: true });
    });

    socket.on("player:state", (data) => {
      const ctx = getRoomAndPlayer(socket);
      if (!ctx || !data || typeof data !== "object") return;
      const { room, player } = ctx;

      player.x = clampNum(data.x, -WORLD_LIMIT, WORLD_LIMIT, player.x);
      player.y = clampNum(data.y, -25, 160, player.y);
      player.z = clampNum(data.z, -WORLD_LIMIT, WORLD_LIMIT, player.z);
      player.yaw = clampNum(data.yaw, -Math.PI * 8, Math.PI * 8, player.yaw);
      player.pitch = clampNum(data.pitch, -2.5, 2.5, player.pitch);
      if (VALID_WEAPONS.has(data.weapon)) player.weapon = data.weapon;
      if (data.weaponLevel !== undefined) {
        player.weaponLevel = Math.round(clampNum(data.weaponLevel, 1, 4, player.weaponLevel));
      }
      if (VALID_MOUNTS.has(data.mount)) player.mount = data.mount;
      player.mountSpeed = clampNum(data.mountSpeed, 0, 45, 0);
      player.isFlying = Boolean(data.isFlying);
      player.isGrounded = data.isGrounded !== undefined ? Boolean(data.isGrounded) : true;
      player.isRolling = Boolean(data.isRolling);
      player.isBlocking = Boolean(data.isBlocking);
      player.isAiming = Boolean(data.isAiming);
      player.attackType = typeof data.attackType === "string" ? data.attackType.slice(0, 16) : null;
      player.attackSeq = Math.max(0, Math.floor(clampNum(data.attackSeq, 0, 1e9, player.attackSeq)));
      player.actionLabel = typeof data.actionLabel === "string" ? data.actionLabel.slice(0, 24) : "IDLE";

      socket.to(room.code).emit("player:state", serializePlayer(player));
    });

    socket.on("combat:projectile_fx", (data) => {
      const ctx = getRoomAndPlayer(socket);
      if (!ctx || !data || typeof data !== "object") return;
      const { room, player } = ctx;
      if (player.isDead) return;
      const kind = data.kind === "spear" ? "spear" : "arrow";
      socket.to(room.code).emit("combat:projectile_fx", {
        senderId: player.id,
        kind,
        ox: clampNum(data.ox, -WORLD_LIMIT, WORLD_LIMIT, player.x),
        oy: clampNum(data.oy, -25, 160, player.y + 1.4),
        oz: clampNum(data.oz, -WORLD_LIMIT, WORLD_LIMIT, player.z),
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
      const baseDmg = specTable[attackType] || specTable.light || specTable.thrust || specTable.combo || 20;
      const lvlMult = UPGRADE_DMG_MULT[attacker.weaponLevel] || 1.0;
      let dmg = Math.round(baseDmg * lvlMult);

      let dodged = false;
      let blocked = false;
      if (target.isRolling) {
        dodged = true;
        dmg = 0;
      } else if (target.isBlocking && target.weapon === "sword") {
        // Check if target is facing generally toward attacker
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
        dodged,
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
      const specTable = WEAPON_DAMAGE[kind] || WEAPON_DAMAGE.bow;
      const now = Date.now();
      if (now - attacker.lastCombatAt < specTable.cooldownMs) {
        return cb({ ok: false, reason: "cooldown" });
      }
      attacker.lastCombatAt = now;

      const isHeadshot = kind === "bow" && Boolean(data.isHeadshot);
      const baseDmg = kind === "spear" ? WEAPON_DAMAGE.spear.throw : WEAPON_DAMAGE.bow.arrow;
      const lvlMult = UPGRADE_DMG_MULT[attacker.weaponLevel] || 1.0;
      let dmg = Math.round(baseDmg * lvlMult * (isHeadshot ? WEAPON_DAMAGE.bow.headshotMult : 1));

      const dx = target.x - attacker.x;
      const dz = target.z - attacker.z;
      let dodged = false;
      let blocked = false;
      if (target.isRolling) {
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

    // Server-authoritative PvE damage (client reports enemy hit; server computes & applies HP loss)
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
      const nightMult = data.isNight ? 1.45 : 1.0;
      let dmg = Math.round(base * nightMult);

      let dodged = false;
      let blocked = false;
      if (player.isRolling || data.isRolling) {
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

    // Server-authoritative healing, starvation, and respawn
    socket.on("player:action", (data) => {
      const ctx = getRoomAndPlayer(socket);
      if (!ctx || !data || typeof data !== "object") return;
      const { room, player } = ctx;
      const type = String(data.type || "");
      const now = Date.now();

      if (type === "respawn") {
        player.isDead = false;
        player.health = MAX_HEALTH;
        player.x = 0;
        player.y = 0;
        player.z = 0;
        io.to(room.code).emit("player:respawned", {
          playerId: player.id,
          health: player.health,
          maxHealth: player.maxHealth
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
      if (type === "eat_ration") delta = 28;
      else if (type === "drink_tonic") delta = 60;
      else if (type === "campfire_tick") delta = 4;
      else if (type === "rest_camp") delta = 45;
      else if (type === "mira_heal" || type === "quest_heal") delta = MAX_HEALTH;
      else return;

      player.lastHealAt = now;
      player.health = Math.min(MAX_HEALTH, player.health + delta);
      io.to(room.code).emit("player:health", {
        playerId: player.id,
        health: player.health,
        maxHealth: player.maxHealth,
        reason: type
      });
    });

    socket.on("camp:built", (data) => {
      const ctx = getRoomAndPlayer(socket);
      if (!ctx || !data || typeof data !== "object") return;
      const { room, player } = ctx;
      if (!VALID_CAMP_KINDS.has(data.kind)) return;
      if (room.campStructures.length >= 36) return;

      const struct = {
        kind: data.kind,
        x: clampNum(data.x, -WORLD_LIMIT, WORLD_LIMIT, player.x),
        y: clampNum(data.y, -20, 120, player.y),
        z: clampNum(data.z, -WORLD_LIMIT, WORLD_LIMIT, player.z),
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

    socket.on("disconnect", () => {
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
