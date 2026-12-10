// ============================================================================
// SURVIVAL MULTIPLAYER CLIENT (/client/js/multiplayer.js)
// Socket.IO room lifecycle, remote heroes/mounts/combat, nameplates & chat.
// ============================================================================
import { CONFIG } from "./config.js";
import { gameState, refs } from "./state.js";
import { authSession } from "./authClient.js";
import { getBackendBaseUrl } from "./apiConfig.js";
import { SoundFX } from "./audio.js";
import { getTerrainHeight, updateDayNight, resolveEntityCollisions } from "./world.js";
import { spawnImpactSparks, spawnSlashArc, spawnParryBurst, spawnFloatingDamage, showCombatToast, triggerCameraShake, triggerHitStop, triggerDirectionalHit } from "./effects.js";
import { buildHeroVisual, spawnArrowProjectile, triggerGameOver } from "./player.js";
import {
  spawnFireballProjectile,
  spawnFireballExplosionVFX,
  spawnFreezeNovaVFX,
  spawnLightningStrikeVFX,
  spawnHealVFX,
  spawnWindDashVFX,
  playSpellSound,
  ensureSpellShieldVisual,
  clearMagicEffects
} from "./magic.js";
import {
  buildHorseModel,
  buildCamelModel,
  buildElephantModel,
  buildChariotModel,
  buildBirdModel,
  animateHorseParts,
  animateCamelParts,
  animateElephantParts,
  animateChariotParts,
  animateBirdParts
} from "./mounts.js";
import { spawnCampStructureMesh } from "./modes.js";
import { buildEchoAllyModel, ECHO_CATALOG } from "./oath.js";

const CLOAK_PALETTE = [0x8f2929, 0x2d7a4f, 0x3b5fa8, 0x76439e];
let _mpProjVec = null;

export const mpState = {
  socket: null,
  connected: false,
  inRoom: false,
  isPrivate: false,
  roomCode: "",
  hostId: "",
  selfId: "",
  maxPlayers: 4,
  players: [],
  disconnectedPlayers: [],
  sharedQuests: [],
  pendingInvite: null,
  inviteDrawerOpen: false,
  nearestDownedTarget: null,
  remoteActors: new Map(),
  localAttackSeq: 0,
  syncTimer: 0,
  idleHeartbeatTimer: 0,
  lastStateKey: "",
  fastTravelFlag: false,
  timeSyncTimer: 0,
  forceNextSync: false,
  hooksRegistered: false
};

function disposeObject3D(root) {
  if (!root || !root.traverse) return;
  root.traverse((node) => {
    if (node.geometry && typeof node.geometry.dispose === "function") {
      node.geometry.dispose();
    }
    if (node.material) {
      if (Array.isArray(node.material)) {
        for (let i = 0; i < node.material.length; i++) {
          if (node.material[i] && typeof node.material[i].dispose === "function") node.material[i].dispose();
        }
      } else if (typeof node.material.dispose === "function") {
        node.material.dispose();
      }
    }
  });
}

const mpCallbacks = {
  onStartSurvivalRoom: null,
  onHudUpdate: null
};

export function isMultiplayerActive() {
  return Boolean(mpState.connected && mpState.inRoom);
}

function getLocalMountKind() {
  if (gameState.isOnBird) return "bird";
  if (gameState.isInChariot) return "chariot";
  if (gameState.isOnElephant) return "elephant";
  if (gameState.isOnCamel) return "camel";
  if (gameState.isMounted) return "horse";
  return "foot";
}

function getLocalMountSpeed() {
  if (gameState.isInChariot && refs.chariotState) return Math.abs(refs.chariotState.speed || 0);
  if (gameState.isOnBird && refs.birdState) return Math.abs(refs.birdState.forwardSpeed || 0);
  if (gameState.isOnElephant && refs.elephantState) return Math.abs(refs.elephantState.speed || 0);
  if (gameState.isOnCamel && refs.camelState) return Math.abs(refs.camelState.speed || 0);
  if (gameState.isMounted) return gameState.isGalloping ? CONFIG.horseGallopSpeed : (gameState.actionLabel === "RIDING" ? CONFIG.horseWalkSpeed : 0);
  return 0;
}

function lerpAngle(cur, target, t) {
  let diff = target - cur;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return cur + diff * t;
}

function applyRemoteWeaponVisibility(parts, weapon) {
  const w = weapon || "sword";
  if (parts.swordPivot) parts.swordPivot.visible = w === "sword";
  if (parts.shieldGroup) parts.shieldGroup.visible = w === "sword";
  if (parts.bowGroup) parts.bowGroup.visible = w === "bow";
  if (parts.quiverGroup) parts.quiverGroup.visible = w === "bow";
  if (parts.spearGroup) parts.spearGroup.visible = w === "spear";
  if (parts.dualRightSword) parts.dualRightSword.visible = w === "dualswords";
  if (parts.dualLeftSword) parts.dualLeftSword.visible = w === "dualswords";
  if (parts.axeGroup) parts.axeGroup.visible = w === "axe";
  if (parts.hammerGroup) parts.hammerGroup.visible = w === "hammer";
}

function createRemoteNameplate(data) {
  const layer = document.getElementById("mp-nameplate-layer");
  if (!layer) return null;

  const wrapper = document.createElement("div");
  wrapper.className = "mp-nameplate hidden";

  const nameRow = document.createElement("div");
  nameRow.className = "mp-nameplate-name";
  nameRow.textContent = data.username || "Adventurer";

  const mountTag = document.createElement("div");
  mountTag.className = "mp-nameplate-mount";

  const track = document.createElement("div");
  track.className = "mp-nameplate-track";

  const fill = document.createElement("div");
  fill.className = "mp-nameplate-fill";
  fill.style.width = "100%";

  track.appendChild(fill);
  wrapper.appendChild(nameRow);
  wrapper.appendChild(mountTag);
  wrapper.appendChild(track);
  layer.appendChild(wrapper);

  return {
    wrapper,
    nameRow,
    mountTag,
    fill,
    lastVisible: false,
    lastName: "",
    lastTag: null,
    lastPct: ""
  };
}

function spawnRemoteActor(data) {
  if (!refs.scene || !data || data.id === mpState.selfId) return null;
  if (mpState.remoteActors.has(data.id)) {
    return mpState.remoteActors.get(data.id);
  }

  const cloakHex = CLOAK_PALETTE[(data.colorIndex || 0) % CLOAK_PALETTE.length];
  const hero = buildHeroVisual(cloakHex);
  hero.group.position.set(data.x || 0, data.y || getTerrainHeight(data.x || 0, data.z || 0), data.z || 0);
  hero.group.rotation.y = data.yaw || Math.PI;
  applyRemoteWeaponVisibility(hero.parts, data.weapon);
  refs.scene.add(hero.group);

  const actor = {
    id: data.id,
    userId: data.userId,
    username: data.username || "Adventurer",
    colorIndex: data.colorIndex || 0,
    hero: hero,
    horse: null,
    horseState: { isGrounded: true, animTime: 0 },
    camel: null,
    camelState: { isGrounded: true, animTime: 0 },
    elephant: null,
    elephantState: { animTime: 0, stompTimer: 0 },
    chariot: null,
    chariotState: { speed: 0, animTime: 0 },
    bird: null,
    birdState: { isFlying: false, forwardSpeed: 0, flapTime: 0 },
    nameplate: createRemoteNameplate(data),
    targetX: data.x || 0,
    targetY: data.y || getTerrainHeight(data.x || 0, data.z || 0),
    targetZ: data.z || 0,
    targetYaw: data.yaw || Math.PI,
    health: typeof data.health === "number" ? data.health : 100,
    maxHealth: typeof data.maxHealth === "number" ? data.maxHealth : 100,
    isDead: Boolean(data.isDead),
    weapon: data.weapon || "sword",
    mount: data.mount || "foot",
    mountSpeed: data.mountSpeed || 0,
    isFlying: Boolean(data.isFlying),
    isGrounded: data.isGrounded !== false,
    isRolling: Boolean(data.isRolling),
    isBlocking: Boolean(data.isBlocking),
    isAiming: Boolean(data.isAiming),
    attackTimer: 0,
    attackDuration: 0.34,
    activeAttack: null,
    lastAttackSeq: data.attackSeq || 0,
    rollTimer: 0,
    shieldTimer: data.shieldActive ? 5.5 : 0,
    shieldMesh: null,
    allyCompanion: null,
    allyKind: "",
    allyLevel: 1,
    allyStance: "follow"
  };

  mpState.remoteActors.set(data.id, actor);
  return actor;
}

function removeRemoteActor(id) {
  const actor = mpState.remoteActors.get(id);
  if (!actor) return;
  const groups = [
    actor.hero && actor.hero.group,
    actor.horse && actor.horse.group,
    actor.camel && actor.camel.group,
    actor.elephant && actor.elephant.group,
    actor.chariot && actor.chariot.group,
    actor.bird && actor.bird.group,
    actor.allyCompanion && actor.allyCompanion.group
  ];
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i];
    if (!g) continue;
    if (refs.scene) refs.scene.remove(g);
    disposeObject3D(g);
  }
  if (actor.nameplate && actor.nameplate.wrapper && actor.nameplate.wrapper.parentNode) {
    actor.nameplate.wrapper.parentNode.removeChild(actor.nameplate.wrapper);
  }
  mpState.remoteActors.delete(id);
}

function clearAllRemoteActors() {
  for (const id of Array.from(mpState.remoteActors.keys())) {
    removeRemoteActor(id);
  }
}

function syncRemoteRoster(players) {
  mpState.players = Array.isArray(players) ? players : [];
  const activeIds = new Set(mpState.players.map((p) => p.id));
  for (const existingId of Array.from(mpState.remoteActors.keys())) {
    if (!activeIds.has(existingId)) removeRemoteActor(existingId);
  }
  for (const p of mpState.players) {
    if (p.id !== mpState.selfId && !mpState.remoteActors.has(p.id)) {
      spawnRemoteActor(p);
    }
  }
  refreshMultiplayerLobbyUI();
}

function appendChatMessage(packet) {
  const log = document.getElementById("mp-chat-messages");
  if (!log || !packet) return;

  const row = document.createElement("div");
  row.className = "mp-chat-line" + (packet.system ? " system" : "");

  if (packet.system) {
    row.textContent = packet.text || "";
  } else {
    const sender = document.createElement("span");
    sender.className = "mp-chat-sender";
    sender.textContent = (packet.username || "Player") + ": ";
    const body = document.createElement("span");
    body.className = "mp-chat-text";
    body.textContent = packet.text || "";
    row.appendChild(sender);
    row.appendChild(body);
  }

  log.appendChild(row);
  while (log.children.length > 45) {
    log.removeChild(log.firstChild);
  }
  log.scrollTop = log.scrollHeight;
}

function clearChatMessages() {
  const log = document.getElementById("mp-chat-messages");
  if (log) log.innerHTML = "";
}

function setLobbyStatus(msg, isErr) {
  const el = document.getElementById("mp-lobby-status");
  if (!el) return;
  el.textContent = msg || "";
  el.classList.toggle("error", Boolean(isErr));
}

export function refreshMultiplayerLobbyUI() {
  const startAuthNote = document.getElementById("mp-auth-required");
  const startControls = document.getElementById("mp-lobby-controls");
  const hostBtn = document.getElementById("mp-host-btn");
  const joinBtn = document.getElementById("mp-join-btn");
  const pauseHostBtn = document.getElementById("pause-mp-host-btn");
  const pauseJoinBtn = document.getElementById("pause-mp-join-btn");
  const pauseLeaveBtn = document.getElementById("pause-mp-leave-btn");
  const pauseRoomBadge = document.getElementById("pause-mp-room-badge");
  const pauseMpSection = document.getElementById("pause-mp-section");

  const hudBadge = document.getElementById("mp-room-badge");
  const chatBox = document.getElementById("mp-chat-box");

  const authed = Boolean(authSession.authenticated);

  if (startAuthNote) startAuthNote.classList.toggle("hidden", authed);
  if (startControls) startControls.classList.toggle("hidden", !authed);
  if (hostBtn) hostBtn.disabled = !authed;
  if (joinBtn) joinBtn.disabled = !authed;

  if (pauseMpSection) {
    pauseMpSection.classList.toggle("hidden", gameState.gameMode !== "survival");
  }
  if (pauseHostBtn) pauseHostBtn.disabled = !authed;
  if (pauseJoinBtn) pauseJoinBtn.disabled = !authed;
  if (pauseLeaveBtn) pauseLeaveBtn.classList.toggle("hidden", !mpState.inRoom);

  if (pauseRoomBadge) {
    if (!authed) {
      pauseRoomBadge.textContent = "Log in (/login) required for Survival Multiplayer.";
    } else if (mpState.inRoom) {
      pauseRoomBadge.textContent =
        "Room " + mpState.roomCode + " • " + mpState.players.length + "/" + mpState.maxPlayers + " Players" +
        (mpState.hostId === mpState.selfId ? " (Host)" : "");
    } else {
      pauseRoomBadge.textContent = "Not in a room — Host or enter a code to play together.";
    }
  }

  if (hudBadge) {
    if (mpState.inRoom) {
      hudBadge.textContent = "CO-OP ROOM " + mpState.roomCode + " (" + mpState.players.length + "/" + mpState.maxPlayers + ")";
      hudBadge.classList.remove("hidden");
    } else {
      hudBadge.classList.add("hidden");
    }
  }

  if (chatBox) {
    chatBox.classList.toggle("hidden", !mpState.inRoom || gameState.screenMode === "start");
  }

  renderPartyPanel();
}

function renderPartyPanel() {
  const panel = document.getElementById("mp-party-panel");
  const titleEl = document.getElementById("mp-party-title");
  const rosterEl = document.getElementById("mp-party-roster");
  const sqEl = document.getElementById("mp-shared-quests");
  const drawerEl = document.getElementById("mp-invite-drawer");
  if (!panel) return;

  const showPanel = mpState.inRoom && gameState.screenMode !== "start";
  panel.classList.toggle("hidden", !showPanel);
  if (!showPanel) return;

  if (titleEl) {
    titleEl.textContent = (mpState.isPrivate ? "PRIVATE PARTY (" : "PARTY (") +
      mpState.players.length + "/" + mpState.maxPlayers + ") • " + mpState.roomCode;
  }

  if (drawerEl) {
    drawerEl.classList.toggle("hidden", !mpState.inviteDrawerOpen);
  }

  if (rosterEl) {
    rosterEl.innerHTML = "";
    mpState.players.forEach((p) => {
      const row = document.createElement("div");
      row.className = "mp-party-row" + (p.isDead ? " downed" : "");

      const top = document.createElement("div");
      top.className = "mp-party-top";

      const nameWrap = document.createElement("span");
      nameWrap.className = "mp-party-name";
      const dot = document.createElement("span");
      dot.className = "mp-party-dot";
      const hex = CLOAK_PALETTE[(p.colorIndex || 0) % CLOAK_PALETTE.length];
      dot.style.background = "#" + hex.toString(16).padStart(6, "0");
      const label = document.createElement("span");
      label.textContent = (p.username || "Player") + (p.id === mpState.hostId ? " ★" : "") + (p.id === mpState.selfId ? " (You)" : "");
      nameWrap.appendChild(dot);
      nameWrap.appendChild(label);

      const hpText = document.createElement("span");
      const liveActor = p.id === mpState.selfId ? null : mpState.remoteActors.get(p.id);
      const hpVal = p.id === mpState.selfId ? Math.round(gameState.health) : Math.round(liveActor ? liveActor.health : (p.health ?? 100));
      const deadFlag = p.id === mpState.selfId ? gameState.isDead : Boolean(liveActor ? liveActor.isDead : p.isDead);
      hpText.textContent = deadFlag ? "DOWNED" : (hpVal + " HP");

      top.appendChild(nameWrap);
      top.appendChild(hpText);

      const track = document.createElement("div");
      track.className = "mp-party-hp-track";
      const fill = document.createElement("div");
      fill.className = "mp-party-hp-fill";
      fill.style.width = Math.max(0, Math.min(100, hpVal)) + "%";
      track.appendChild(fill);

      row.appendChild(top);
      row.appendChild(track);
      rosterEl.appendChild(row);
    });

    (mpState.disconnectedPlayers || []).forEach((dc) => {
      const row = document.createElement("div");
      row.className = "mp-party-row disconnected";
      const top = document.createElement("div");
      top.className = "mp-party-top";
      const nameWrap = document.createElement("span");
      nameWrap.className = "mp-party-name";
      nameWrap.textContent = dc.username || "Player";
      const st = document.createElement("span");
      st.textContent = "DISCONNECTED";
      top.appendChild(nameWrap);
      top.appendChild(st);
      const sub = document.createElement("div");
      sub.className = "mp-party-status";
      sub.textContent = "Reconnect slot held (" + (dc.secondsLeft || 60) + "s)";
      row.appendChild(top);
      row.appendChild(sub);
      rosterEl.appendChild(row);
    });
  }

  if (sqEl) {
    sqEl.innerHTML = "";
    (mpState.sharedQuests || []).forEach((q) => {
      const row = document.createElement("div");
      row.className = "mp-shared-quest-row" + (q.status === "completed" ? " done" : "");
      const top = document.createElement("div");
      top.className = "mp-sq-top";

      const title = document.createElement("span");
      title.textContent = q.title;
      top.appendChild(title);

      if (q.status === "available") {
        const startBtn = document.createElement("button");
        startBtn.type = "button";
        startBtn.className = "mp-mini-action";
        startBtn.textContent = "Start";
        startBtn.addEventListener("click", () => {
          if (mpState.socket) {
            mpState.socket.emit("quest:share_start", { questId: q.id }, (res) => {
              if (res && !res.ok && res.error) showCombatToast(res.error, 1.5);
            });
          }
        });
        top.appendChild(startBtn);
      } else {
        const stSpan = document.createElement("span");
        stSpan.textContent = q.status === "completed" ? "DONE" : (q.progress + "/" + q.target);
        top.appendChild(stSpan);
      }

      const sub = document.createElement("div");
      sub.className = "mp-party-status";
      sub.textContent = q.rewardText || "";
      row.appendChild(top);
      row.appendChild(sub);
      sqEl.appendChild(row);
    });
  }
}

function renderInviteFriendsDrawer(friends) {
  const listEl = document.getElementById("mp-invite-friends-list");
  if (!listEl) return;
  listEl.innerHTML = "";
  if (!Array.isArray(friends) || friends.length === 0) {
    const empty = document.createElement("div");
    empty.className = "mp-party-status";
    empty.textContent = "No friends yet. Add friends at /friends!";
    listEl.appendChild(empty);
    return;
  }

  friends.forEach((f) => {
    const row = document.createElement("div");
    row.className = "mp-inv-row";

    const name = document.createElement("span");
    name.textContent = f.username + (f.online ? "" : " (Offline)");
    row.appendChild(name);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "mp-mini-action";
    if (f.inThisRoom) {
      btn.textContent = "In Party";
      btn.disabled = true;
    } else if (f.alreadyInvited) {
      btn.textContent = "Invited";
      btn.disabled = true;
    } else if (!f.online) {
      btn.textContent = "Offline";
      btn.disabled = true;
    } else {
      btn.textContent = "Invite";
      btn.addEventListener("click", () => {
        if (!mpState.socket) return;
        btn.disabled = true;
        mpState.socket.emit("party:invite", { targetUserId: f.userId }, (res) => {
          if (res && res.ok) {
            btn.textContent = "Invited";
            showCombatToast("Invited " + f.username + "!", 1.8);
          } else {
            btn.disabled = false;
            showCombatToast((res && res.error) || "Could not send invite.", 2.0);
          }
        });
      });
    }
    row.appendChild(btn);
    listEl.appendChild(row);
  });
}

function refreshOnlineFriendsInviteList() {
  if (!mpState.socket || !mpState.connected) return;
  mpState.socket.emit("party:online_friends", {}, (res) => {
    if (res && res.ok) {
      renderInviteFriendsDrawer(res.friends || []);
    }
  });
}

function showPartyInvitePopup(invite) {
  mpState.pendingInvite = invite || null;
  const box = document.getElementById("mp-invite-popup");
  const textEl = document.getElementById("mp-invite-popup-text");
  if (!box) return;
  if (!invite) {
    box.classList.add("hidden");
    return;
  }
  if (textEl) {
    textEl.textContent =
      (invite.inviterName || "A friend") + " invited you to a " +
      (invite.isPrivate ? "Private " : "") + "Survival Party (" +
      invite.roomCode + " • " + (invite.playerCount || 1) + "/" + (invite.maxPlayers || 4) + ").";
  }
  box.classList.remove("hidden");
}

function respondToPendingInvite(accept) {
  const invite = mpState.pendingInvite;
  if (!invite || !mpState.socket) {
    showPartyInvitePopup(null);
    return;
  }
  const code = invite.roomCode;
  showPartyInvitePopup(null);
  mpState.socket.emit("party:respond_invite", {
    roomCode: code,
    accept: Boolean(accept),
    initialState: accept ? buildInitialPlayerStatePayload() : undefined
  }, (res) => {
    if (!accept) {
      showCombatToast("Declined party invite.", 1.5);
      return;
    }
    if (!res || !res.ok || !res.room) {
      showCombatToast((res && res.error) || "Could not join party.", 2.2);
      return;
    }
    applyJoinedRoomSnapshot(res);
    showCombatToast(res.reconnected ? ("Reconnected to Party " + res.room.code + "!") : ("Joined Private Party " + res.room.code + "!"), 2.4);
  });
}

export function tryReviveNearestTeammate() {
  if (!isMultiplayerActive() || !mpState.socket || gameState.isDead || !mpState.nearestDownedTarget) {
    return false;
  }
  const target = mpState.nearestDownedTarget;
  mpState.socket.emit("party:revive", { targetId: target.id }, (res) => {
    if (res && !res.ok && res.error) {
      showCombatToast(res.error, 1.5);
    }
  });
  return true;
}

function attachSocketListeners(socket) {
  socket.on("connect", () => {
    mpState.connected = true;
    mpState.selfId = socket.id;
    refreshMultiplayerLobbyUI();
  });

  socket.on("connect_error", (err) => {
    mpState.connected = false;
    const msg = err && err.message ? err.message : "Could not connect to multiplayer server.";
    setLobbyStatus(msg, true);
    refreshMultiplayerLobbyUI();
  });

  socket.on("disconnect", () => {
    mpState.connected = false;
    if (mpState.inRoom) {
      mpState.inRoom = false;
      mpState.isPrivate = false;
      mpState.roomCode = "";
      mpState.players = [];
      mpState.disconnectedPlayers = [];
      mpState.sharedQuests = [];
      clearAllRemoteActors();
      showCombatToast("Disconnected from multiplayer room.", 2.4);
    }
    refreshMultiplayerLobbyUI();
  });

  socket.on("party:roster", (data) => {
    if (!data) return;
    if (data.hostId) mpState.hostId = data.hostId;
    if (typeof data.isPrivate === "boolean") mpState.isPrivate = data.isPrivate;
    if (Array.isArray(data.disconnectedPlayers)) mpState.disconnectedPlayers = data.disconnectedPlayers;
    if (Array.isArray(data.players)) syncRemoteRoster(data.players);
    else renderPartyPanel();
    if (mpState.inviteDrawerOpen) refreshOnlineFriendsInviteList();
  });

  socket.on("party:quests", (data) => {
    if (!data || !Array.isArray(data.sharedQuests)) return;
    mpState.sharedQuests = data.sharedQuests;
    renderPartyPanel();
  });

  socket.on("party:quest_completed", (data) => {
    if (!data) return;
    gameState.gold += Number(data.rewardGold || 0);
    gameState.mana = Math.min(CONFIG.maxMana, gameState.mana + 25);
    if (data.questId === "party_harvest" && gameState.survival) {
      gameState.survival.rations = Math.min(12, (gameState.survival.rations || 0) + 2);
    }
    SoundFX.questComplete();
    showCombatToast("Shared Quest Complete: " + (data.title || "Party Objective") + "!", 2.8);
  });

  socket.on("party:invite_received", (invite) => {
    if (!invite || !invite.roomCode) return;
    SoundFX.pickup(true);
    showPartyInvitePopup(invite);
    showCombatToast((invite.inviterName || "Friend") + " invited you to Survival Party " + invite.roomCode + "!", 3.2);
  });

  socket.on("player:revived", (data) => {
    if (!data) return;
    if (data.targetId === mpState.selfId) {
      gameState.isDead = false;
      gameState.health = data.health || 50;
      gameState.mana = data.mana || Math.max(gameState.mana, 35);
      const gov = document.getElementById("gameover-overlay");
      if (gov) gov.classList.add("hidden");
      if (refs.playerParts) {
        refs.playerParts.rollPivot.rotation.set(0, 0, 0);
        refs.playerParts.rollPivot.position.y = 0.9;
      }
      SoundFX.spellHeal();
      if (refs.playerGroup) spawnHealVFX(refs.playerGroup.position);
      showCombatToast("Revived by " + (data.reviverName || "Teammate") + "!", 2.2);
    } else {
      const target = mpState.remoteActors.get(data.targetId);
      if (target) {
        target.isDead = false;
        target.health = data.health || 50;
        if (target.hero && target.hero.group) spawnHealVFX(target.hero.group.position);
      }
    }
    renderPartyPanel();
  });

  socket.on("room:player_joined", (data) => {
    if (!data) return;
    if (data.hostId) mpState.hostId = data.hostId;
    syncRemoteRoster(data.players || []);
    if (data.player && data.player.id !== mpState.selfId) {
      SoundFX.questComplete();
      showCombatToast((data.player.username || "Player") + " joined the Survival room!", 2.2);
    }
  });

  socket.on("room:player_left", (data) => {
    if (!data) return;
    if (data.hostId) mpState.hostId = data.hostId;
    if (data.playerId) removeRemoteActor(data.playerId);
    syncRemoteRoster(data.players || []);
    if (data.username) {
      showCombatToast(data.username + " left the room.", 2.0);
    }
  });

  socket.on("player:state", (data) => {
    if (!data || data.id === mpState.selfId) return;
    let actor = mpState.remoteActors.get(data.id);
    if (!actor) actor = spawnRemoteActor(data);
    if (!actor) return;

    actor.targetX = data.x;
    actor.targetY = data.y;
    actor.targetZ = data.z;
    actor.targetYaw = data.yaw;
    actor.health = typeof data.health === "number" ? data.health : actor.health;
    actor.maxHealth = typeof data.maxHealth === "number" ? data.maxHealth : actor.maxHealth;
    actor.isDead = Boolean(data.isDead);
    if (actor.weapon !== data.weapon) {
      actor.weapon = data.weapon || "sword";
      applyRemoteWeaponVisibility(actor.hero.parts, actor.weapon);
    }
    actor.mount = data.mount || "foot";
    actor.mountSpeed = data.mountSpeed || 0;
    actor.isFlying = Boolean(data.isFlying);
    actor.isGrounded = data.isGrounded !== false;
    if (data.isRolling && !actor.isRolling) actor.rollTimer = CONFIG.rollDuration;
    actor.isRolling = Boolean(data.isRolling);
    actor.isBlocking = Boolean(data.isBlocking);
    actor.isAiming = Boolean(data.isAiming);
    const nextAlly = data.activeAlly && typeof data.activeAlly === "object" && ECHO_CATALOG[data.activeAlly.kind]
      ? data.activeAlly
      : null;
    actor.allyKind = nextAlly ? nextAlly.kind : "";
    actor.allyLevel = nextAlly ? Math.max(1, Math.min(10, Number(nextAlly.level) || 1)) : 1;
    actor.allyStance = nextAlly ? (nextAlly.stance || "follow") : "follow";
    if (data.shieldActive && actor.shieldTimer <= 0) {
      actor.shieldTimer = 1.0;
    } else if (!data.shieldActive && actor.shieldTimer > 0 && actor.shieldTimer <= 1.0) {
      actor.shieldTimer = 0;
    }

    if (typeof data.attackSeq === "number" && data.attackSeq > actor.lastAttackSeq) {
      actor.lastAttackSeq = data.attackSeq;
      actor.activeAttack = data.attackType || "light";
      actor.attackDuration = (actor.activeAttack === "heavy" || actor.activeAttack === "sunder")
        ? 0.58
        : (actor.activeAttack === "seismic_slam" ? 0.78 : (actor.activeAttack === "combo" ? 0.24 : 0.36));
      actor.attackTimer = actor.attackDuration;
      spawnSlashArc(actor.hero.group.position, actor.targetYaw, actor.activeAttack);
      if (actor.activeAttack === "cleave" || actor.activeAttack === "sunder") {
        SoundFX.axeSwing(actor.activeAttack === "sunder");
      } else if (actor.activeAttack === "crush" || actor.activeAttack === "seismic_slam") {
        SoundFX.hammerSwing(actor.activeAttack === "seismic_slam");
      } else {
        SoundFX.swing(actor.activeAttack === "heavy");
      }
    }
  });

  socket.on("combat:projectile_fx", (data) => {
    if (!data || data.senderId === mpState.selfId) return;
    const origin = new THREE.Vector3(data.ox, data.oy, data.oz);
    const vel = new THREE.Vector3(data.vx, data.vy, data.vz);
    spawnArrowProjectile(origin, vel, true, true);
    if (data.kind === "spear") SoundFX.spearThrow();
    else SoundFX.bowShot();
  });

  socket.on("spell:cast", (data) => {
    if (!data || data.senderId === mpState.selfId) return;
    const actor = mpState.remoteActors.get(data.senderId);
    const origin = new THREE.Vector3(data.ox || 0, data.oy || 1.4, data.oz || 0);
    const dir = new THREE.Vector3(data.dirX || 0, data.dirY || 0, data.dirZ || 1).normalize();

    if (data.spellId === "fireball") {
      spawnFireballProjectile(origin, dir.multiplyScalar(data.speed || 28), true, {
        gravity: 4.5,
        radius: data.radius || 3.4
      });
      playSpellSound("fireball");
    } else if (data.spellId === "freeze") {
      const fPos = actor && actor.hero ? actor.hero.group.position : origin;
      spawnFreezeNovaVFX(fPos, data.radius || 6.2);
    } else if (data.spellId === "lightning") {
      spawnLightningStrikeVFX(new THREE.Vector3(data.sx || 0, data.sy || 0, data.sz || 0));
    } else if (data.spellId === "heal") {
      const hPos = actor && actor.hero ? actor.hero.group.position : origin;
      spawnHealVFX(hPos);
    } else if (data.spellId === "shield") {
      if (actor && actor.hero && actor.hero.group) {
        actor.shieldTimer = (data.durationMs || 5500) / 1000;
        actor.shieldMesh = ensureSpellShieldVisual(actor.hero.group, actor.shieldMesh);
        if (actor.shieldMesh) actor.shieldMesh.visible = true;
      }
      playSpellSound("shield");
    } else if (data.spellId === "dash") {
      const dPos = actor && actor.hero ? actor.hero.group.position : origin;
      spawnWindDashVFX(dPos, dir);
    }
  });

  socket.on("spell:impact", (data) => {
    if (!data || data.senderId === mpState.selfId) return;
    if (data.spellId === "fireball") {
      spawnFireballExplosionVFX(
        new THREE.Vector3(data.ix || 0, data.iy || 0, data.iz || 0),
        data.radius || 3.4
      );
    }
  });

  socket.on("player:damaged", (data) => {
    if (!data) return;
    if (data.targetId === mpState.selfId) {
      gameState.health = Math.max(0, Math.min(CONFIG.maxHealth, Number(data.health) || 0));

      if (data.dodged) {
        showCombatToast("DODGED!", 0.9);
        if (refs.playerGroup) {
          spawnFloatingDamage(
            new THREE.Vector3(refs.playerGroup.position.x, refs.playerGroup.position.y + 1.8, refs.playerGroup.position.z),
            "DODGED!",
            "dodge"
          );
        }
        return;
      }
      if (data.blocked) {
        SoundFX.block();
        if (refs.playerGroup) {
          const fwd = new THREE.Vector3(Math.sin(refs.playerGroup.rotation.y), 0, Math.cos(refs.playerGroup.rotation.y));
          const parryPos = refs.playerGroup.position.clone().add(new THREE.Vector3(fwd.x * 0.65, 1.15, fwd.z * 0.65));
          spawnParryBurst(parryPos);
          spawnFloatingDamage(parryPos.clone().add(new THREE.Vector3(0, 0.35, 0)), "BLOCKED!", "block");
          const prevY = refs.playerGroup.position.y;
          refs.playerGroup.position.x += (data.knockX || 0) * 0.55;
          refs.playerGroup.position.z += (data.knockZ || 0) * 0.55;
          if (refs.playerParts && refs.playerParts.velocity) {
            resolveEntityCollisions(refs.playerGroup.position, prevY, refs.playerParts.velocity, CONFIG.playerRadius, CONFIG.playerHeight);
          }
        }
        triggerCameraShake(0.14, 0.16);
        triggerHitStop(0.036);
        showCombatToast("BLOCKED!", 0.9);
        return;
      }

      if (data.guardBroken) {
        showCombatToast("GUARD BROKEN! -" + data.damage, 1.1);
      } else if (data.shielded) {
        SoundFX.spellShieldBlock();
        showCombatToast("WARD ABSORBED! -" + data.damage, 1.1);
      } else if (data.attackerId !== "pve") {
        showCombatToast((data.isHeadshot ? "HEADSHOT! " : "") + data.attackerName + " hit you (-" + data.damage + " HP)", 1.3);
      }
      if (data.frozenMs && data.frozenMs > 0) {
        gameState.frozenSlowTimer = Math.max(gameState.frozenSlowTimer || 0, data.frozenMs / 1000);
        SoundFX.spellFreeze();
        showCombatToast("FROZEN BY ICE! (-55% Speed)", 1.5);
      }

      gameState.damageFlashTimer = 0.3;
      SoundFX.hurt();
      triggerCameraShake(0.24, 0.22);
      if (refs.playerGroup) {
        const attackerActor = data.attackerId && data.attackerId !== "pve" ? mpState.remoteActors.get(data.attackerId) : null;
        const hitOrigin = attackerActor && attackerActor.hero && attackerActor.hero.group
          ? attackerActor.hero.group.position
          : {
            x: refs.playerGroup.position.x - (data.knockX || 0) * 3,
            z: refs.playerGroup.position.z - (data.knockZ || 0) * 3
          };
        triggerDirectionalHit(hitOrigin);
        spawnImpactSparks(
          new THREE.Vector3(refs.playerGroup.position.x, refs.playerGroup.position.y + 1.1, refs.playerGroup.position.z),
          0xff4242,
          12
        );
        spawnFloatingDamage(
          new THREE.Vector3(refs.playerGroup.position.x, refs.playerGroup.position.y + 1.75, refs.playerGroup.position.z),
          "-" + data.damage,
          "player"
        );
        const prevY = refs.playerGroup.position.y;
        refs.playerGroup.position.x += (data.knockX || 0) * 0.85;
        refs.playerGroup.position.z += (data.knockZ || 0) * 0.85;
        if (refs.playerParts && refs.playerParts.velocity) {
          resolveEntityCollisions(refs.playerGroup.position, prevY, refs.playerParts.velocity, CONFIG.playerRadius, CONFIG.playerHeight);
        }
      }

      if (gameState.health <= 0 && !gameState.isDead) {
        triggerGameOver();
      }
      return;
    }

    const target = mpState.remoteActors.get(data.targetId);
    if (target) {
      target.health = data.health;
      if (target.hero && target.hero.group) {
        const tPos = target.hero.group.position;
        spawnImpactSparks(
          new THREE.Vector3(tPos.x, tPos.y + 1.25, tPos.z),
          data.blocked ? 0x6be8ff : (data.isHeadshot ? 0xffe252 : 0xff5a45),
          data.blocked ? 10 : 14
        );
      }
      if (data.attackerId === mpState.selfId) {
        const hitBasePos = target.hero && target.hero.group
          ? target.hero.group.position
          : (refs.playerGroup ? refs.playerGroup.position : null);
        if (data.dodged) {
          showCombatToast(target.username + " dodged!", 0.85);
          if (hitBasePos) {
            spawnFloatingDamage(new THREE.Vector3(hitBasePos.x, hitBasePos.y + 1.85, hitBasePos.z), "DODGED!", "dodge");
          }
        } else if (data.blocked) {
          SoundFX.block();
          showCombatToast(target.username + " blocked!", 0.85);
          if (hitBasePos) {
            spawnParryBurst(new THREE.Vector3(hitBasePos.x, hitBasePos.y + 1.25, hitBasePos.z));
            spawnFloatingDamage(new THREE.Vector3(hitBasePos.x, hitBasePos.y + 1.85, hitBasePos.z), "BLOCKED!", "block");
          }
        } else {
          const isHeavyPvp = data.damage >= 35 || Boolean(data.isHeadshot);
          SoundFX.hit(data.damage >= 35, Boolean(data.isHeadshot));
          showCombatToast((data.isHeadshot ? "HEADSHOT " : "HIT ") + target.username + " (-" + data.damage + ")", 1.0);
          if (hitBasePos) {
            spawnFloatingDamage(
              new THREE.Vector3(hitBasePos.x, hitBasePos.y + (data.isHeadshot ? 2.1 : 1.8), hitBasePos.z),
              (data.isHeadshot ? "HEADSHOT! -" : "-") + data.damage,
              data.isHeadshot ? "headshot" : (isHeavyPvp ? "heavy" : "normal")
            );
          }
          if (isHeavyPvp) {
            triggerHitStop(data.isHeadshot ? 0.05 : 0.038);
          }
        }
      }
    }
  });

  socket.on("player:correction", (data) => {
    if (!data || !refs.playerGroup) return;
    refs.playerGroup.position.set(Number(data.x) || 0, Number(data.y) || 0, Number(data.z) || 0);
    if (refs.playerParts && refs.playerParts.velocity) refs.playerParts.velocity.set(0, 0, 0);
  });

  socket.on("player:ownership", (data) => {
    if (!data || !data.ownership) return;
    gameState.ownership = {
      weapons: Array.isArray(data.ownership.weapons) ? data.ownership.weapons.slice() : ["sword"],
      spells: Array.isArray(data.ownership.spells) ? data.ownership.spells.slice() : [],
      vehicles: Array.isArray(data.ownership.vehicles) ? data.ownership.vehicles.slice() : []
    };
    if (typeof data.survivalLevel === "number" && gameState.survival) {
      gameState.survival.level = data.survivalLevel;
    }
    if (data.mount === "foot") {
      gameState.isMounted = false;
      gameState.isOnCamel = false;
      gameState.isOnElephant = false;
      gameState.isInChariot = false;
      gameState.isOnBird = false;
    }
    showCombatToast("Server enforced owned items.", 1.6);
  });

  socket.on("player:health", (data) => {
    if (!data) return;
    if (data.playerId === mpState.selfId) {
      gameState.health = Math.max(0, Math.min(CONFIG.maxHealth, Number(data.health) || 0));
    } else {
      const target = mpState.remoteActors.get(data.playerId);
      if (target) target.health = data.health;
    }
  });

  socket.on("player:died", (data) => {
    if (!data) return;
    if (data.targetId === mpState.selfId) {
      gameState.health = 0;
      if (!gameState.isDead) triggerGameOver();
    } else {
      const target = mpState.remoteActors.get(data.targetId);
      if (target) {
        target.health = 0;
        target.isDead = true;
      }
    }
  });

  socket.on("player:respawned", (data) => {
    if (!data) return;
    if (data.playerId === mpState.selfId) {
      gameState.health = data.health || CONFIG.maxHealth;
      gameState.mana = data.mana || CONFIG.maxMana;
      gameState.isDead = false;
      gameState.stamina = CONFIG.maxStamina;
      clearMagicEffects();
      if (refs.playerGroup) {
        refs.playerGroup.position.set(0, getTerrainHeight(0, 0), 0);
      }
      if (refs.playerParts) {
        refs.playerParts.rollPivot.rotation.set(0, 0, 0);
        refs.playerParts.rollPivot.position.y = 0.9;
      }
      mpState.fastTravelFlag = true;
      mpState.forceNextSync = true;
      showCombatToast("Respawned at Ancient Courtyard!", 1.8);
    } else {
      const target = mpState.remoteActors.get(data.playerId);
      if (target) {
        target.health = data.health || CONFIG.maxHealth;
        target.isDead = false;
      }
    }
  });

  socket.on("camp:built", (data) => {
    if (!data || !data.structure) return;
    if (!gameState.survival.campStructures) gameState.survival.campStructures = [];
    gameState.survival.campStructures.push(data.structure);
    spawnCampStructureMesh(data.structure);
    showCombatToast((data.builderName || "Ally") + " built a " + data.structure.kind + "!", 1.8);
  });

  socket.on("world:time", (data) => {
    if (!data || typeof data.timeOfDay !== "number") return;
    if (mpState.hostId !== mpState.selfId) {
      gameState.timeOfDay = data.timeOfDay;
      updateDayNight(0, true);
    }
  });

  socket.on("chat:message", (packet) => {
    appendChatMessage(packet);
  });
}

function ensureSocketIoScript() {
  if (typeof window.io === "function") return Promise.resolve();
  return new Promise((resolve, reject) => {
    const src = getBackendBaseUrl() + "/socket.io/socket.io.js";
    const existing = Array.from(document.getElementsByTagName("script")).find((el) => el.src && el.src.endsWith("/socket.io/socket.io.js"));
    if (existing) {
      if (typeof window.io === "function") return resolve();
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Socket.IO client script failed to load.")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Socket.IO client script failed to load from backend."));
    document.head.appendChild(script);
  });
}

export async function ensureSocketConnected() {
  if (!authSession.authenticated) {
    throw new Error("Please log in (/login) to use Survival Multiplayer.");
  }
  await ensureSocketIoScript();
  if (typeof window.io !== "function") {
    throw new Error("Socket.IO client script did not load.");
  }
  if (mpState.socket && mpState.connected) {
    return mpState.socket;
  }

  if (!mpState.socket) {
    const backendBase = getBackendBaseUrl();
    mpState.socket = window.io(backendBase || undefined, { withCredentials: true, autoConnect: true });
    attachSocketListeners(mpState.socket);
  } else if (!mpState.socket.connected) {
    mpState.socket.connect();
  }

  return new Promise((resolve, reject) => {
    if (mpState.socket.connected) {
      mpState.connected = true;
      mpState.selfId = mpState.socket.id;
      return resolve(mpState.socket);
    }
    const onConn = () => {
      cleanup();
      mpState.connected = true;
      mpState.selfId = mpState.socket.id;
      resolve(mpState.socket);
    };
    const onErr = (err) => {
      cleanup();
      reject(err instanceof Error ? err : new Error("Multiplayer connection failed."));
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("Connection to multiplayer server timed out."));
    }, 6000);
    function cleanup() {
      clearTimeout(timer);
      mpState.socket.off("connect", onConn);
      mpState.socket.off("connect_error", onErr);
    }
    mpState.socket.on("connect", onConn);
    mpState.socket.on("connect_error", onErr);
  });
}

function buildInitialPlayerStatePayload() {
  const pos = refs.playerGroup ? refs.playerGroup.position : { x: 0, y: 0, z: 0 };
  return {
    x: pos.x,
    y: pos.y,
    z: pos.z,
    yaw: refs.playerGroup ? refs.playerGroup.rotation.y : Math.PI,
    weapon: gameState.weapon || "sword",
    weaponLevel: (gameState.weaponLevels && gameState.weaponLevels[gameState.weapon || "sword"]) || 1,
    mount: getLocalMountKind()
  };
}

function enterSurvivalForRoom() {
  if (gameState.screenMode === "start" || gameState.gameMode !== "survival") {
    if (mpCallbacks.onStartSurvivalRoom) {
      mpCallbacks.onStartSurvivalRoom();
    }
  } else if (gameState.screenMode === "paused") {
    const pauseOv = document.getElementById("pause-overlay");
    if (pauseOv) pauseOv.classList.add("hidden");
    gameState.screenMode = "playing";
  }
}

export async function createSurvivalRoom(privateFriendsOnly) {
  try {
    setLobbyStatus("Connecting...", false);
    const sock = await ensureSocketConnected();
    enterSurvivalForRoom();

    sock.emit("room:create", {
      mode: "survival",
      privateFriendsOnly: Boolean(privateFriendsOnly),
      timeOfDay: gameState.timeOfDay,
      campStructures: (gameState.survival && gameState.survival.campStructures) || [],
      initialState: buildInitialPlayerStatePayload()
    }, (res) => {
      if (!res || !res.ok || !res.room) {
        setLobbyStatus((res && res.error) || "Could not create room.", true);
        showCombatToast((res && res.error) || "Failed to create room", 2.0);
        return;
      }
      clearChatMessages();
      clearAllRemoteActors();
      mpState.inRoom = true;
      mpState.isPrivate = Boolean(res.room.isPrivate);
      mpState.selfId = res.selfId || sock.id;
      mpState.roomCode = res.room.code;
      mpState.hostId = res.room.hostId;
      mpState.maxPlayers = res.room.maxPlayers || 4;
      mpState.disconnectedPlayers = res.room.disconnectedPlayers || [];
      mpState.sharedQuests = res.room.sharedQuests || [];
      syncRemoteRoster(res.room.players || []);
      const selfEntry = (res.room.players || []).find((p) => p.id === mpState.selfId);
      if (selfEntry && selfEntry.ownership) {
        gameState.ownership = {
          weapons: selfEntry.ownership.weapons.slice(),
          spells: (selfEntry.ownership.spells || []).slice(),
          vehicles: selfEntry.ownership.vehicles.slice()
        };
        if (typeof selfEntry.survivalLevel === "number" && gameState.survival) {
          gameState.survival.level = selfEntry.survivalLevel;
        }
      }
      setLobbyStatus((mpState.isPrivate ? "Private Party " : "Created room ") + res.room.code, false);
      showCombatToast(
        mpState.isPrivate
          ? ("Private Party " + res.room.code + " created! Invite online friends from the HUD.")
          : ("Survival Room " + res.room.code + " Created! Share code to invite up to 4 players."),
        3.2
      );
      refreshMultiplayerLobbyUI();
    });
  } catch (err) {
    setLobbyStatus(err.message || "Multiplayer error.", true);
    showCombatToast(err.message || "Multiplayer connection failed", 2.2);
  }
}

function applyJoinedRoomSnapshot(res) {
  enterSurvivalForRoom();
  clearChatMessages();
  clearAllRemoteActors();
  mpState.inRoom = true;
  mpState.isPrivate = Boolean(res.room.isPrivate);
  mpState.selfId = res.selfId || (mpState.socket && mpState.socket.id) || "";
  mpState.roomCode = res.room.code;
  mpState.hostId = res.room.hostId;
  mpState.maxPlayers = res.room.maxPlayers || 4;
  mpState.disconnectedPlayers = res.room.disconnectedPlayers || [];
  mpState.sharedQuests = res.room.sharedQuests || [];

  if (typeof res.room.timeOfDay === "number") {
    gameState.timeOfDay = res.room.timeOfDay;
    updateDayNight(0, true);
  }
  if (Array.isArray(res.room.campStructures)) {
    res.room.campStructures.forEach((struct) => {
      if (!gameState.survival.campStructures) gameState.survival.campStructures = [];
      gameState.survival.campStructures.push(struct);
      spawnCampStructureMesh(struct);
    });
  }

  syncRemoteRoster(res.room.players || []);
  const selfEntry = (res.room.players || []).find((p) => p.id === mpState.selfId);
  if (selfEntry && selfEntry.ownership) {
    gameState.ownership = {
      weapons: selfEntry.ownership.weapons.slice(),
      spells: (selfEntry.ownership.spells || []).slice(),
      vehicles: selfEntry.ownership.vehicles.slice()
    };
    if (typeof selfEntry.survivalLevel === "number" && gameState.survival) {
      gameState.survival.level = selfEntry.survivalLevel;
    }
  }
  setLobbyStatus("Joined room " + res.room.code, false);
  refreshMultiplayerLobbyUI();
}

export async function joinSurvivalRoom(rawCode) {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code) {
    setLobbyStatus("Enter a room code first.", true);
    showCombatToast("Enter a 6-character room code first!", 1.8);
    return;
  }

  try {
    setLobbyStatus("Joining room " + code + "...", false);
    const sock = await ensureSocketConnected();

    sock.emit("room:join", {
      mode: "survival",
      code: code,
      initialState: buildInitialPlayerStatePayload()
    }, (res) => {
      if (!res || !res.ok || !res.room) {
        const msg = (res && res.error) || "Could not join room.";
        setLobbyStatus(msg, true);
        showCombatToast(msg, 2.4);
        return;
      }
      applyJoinedRoomSnapshot(res);
      showCombatToast(res.reconnected ? ("Reconnected to Party " + res.room.code + "!") : ("Joined Survival Room " + res.room.code + "!"), 2.4);
    });
  } catch (err) {
    setLobbyStatus(err.message || "Multiplayer error.", true);
    showCombatToast(err.message || "Multiplayer connection failed", 2.2);
  }
}

export function leaveMultiplayerRoom() {
  if (mpState.socket && mpState.inRoom) {
    mpState.socket.emit("room:leave");
  }
  mpState.inRoom = false;
  mpState.isPrivate = false;
  mpState.roomCode = "";
  mpState.hostId = "";
  mpState.players = [];
  mpState.disconnectedPlayers = [];
  mpState.sharedQuests = [];
  mpState.inviteDrawerOpen = false;
  mpState.nearestDownedTarget = null;
  clearAllRemoteActors();
  clearChatMessages();
  setLobbyStatus("", false);
  refreshMultiplayerLobbyUI();
}

export function registerMultiplayerHooks(hooks) {
  if (hooks && hooks.onStartSurvivalRoom) mpCallbacks.onStartSurvivalRoom = hooks.onStartSurvivalRoom;
  if (hooks && hooks.onHudUpdate) mpCallbacks.onHudUpdate = hooks.onHudUpdate;
}

export function initMultiplayer() {
  if (!mpState.hooksRegistered) {
    mpState.hooksRegistered = true;

    refs.mp = {
      isActive: isMultiplayerActive,
      getTargets: function () {
        if (!isMultiplayerActive()) return [];
        const list = [];
        for (const actor of mpState.remoteActors.values()) {
          if (!actor.isDead && actor.hero && actor.hero.group) {
            list.push({
              id: actor.id,
              username: actor.username,
              group: actor.hero.group,
              radius: 0.56,
              height: 1.85,
              headOffsetY: 1.62,
              headRadius: 0.25
            });
          }
        }
        return list;
      },
      onMeleeHit: function (targetId, weapon, attackType) {
        if (!isMultiplayerActive() || !mpState.socket) return;
        mpState.socket.emit("combat:melee_hit", { targetId, weapon, attackType });
      },
      onProjectileHit: function (targetId, kind, isHeadshot) {
        if (!isMultiplayerActive() || !mpState.socket) return;
        mpState.socket.emit("combat:projectile_hit", { targetId, kind, isHeadshot });
      },
      onProjectileFx: function (kind, originPos, vel) {
        if (!isMultiplayerActive() || !mpState.socket) return;
        mpState.socket.emit("combat:projectile_fx", {
          kind,
          ox: originPos.x, oy: originPos.y, oz: originPos.z,
          vx: vel.x, vy: vel.y, vz: vel.z
        });
      },
      onPveHit: function (payload) {
        if (!isMultiplayerActive() || !mpState.socket) return;
        mpState.socket.emit("combat:pve_hit", payload);
      },
      onSpellCast: function (payload, ack) {
        if (!isMultiplayerActive() || !mpState.socket) return;
        mpState.socket.emit("spell:cast", payload, ack);
      },
      onSpellImpact: function (spellId, pos) {
        if (!isMultiplayerActive() || !mpState.socket) return;
        mpState.socket.emit("spell:impact", {
          spellId,
          ix: pos.x,
          iy: pos.y,
          iz: pos.z
        });
      },
      onPlayerAction: function (type) {
        if (!isMultiplayerActive() || !mpState.socket) return;
        mpState.socket.emit("player:action", { type });
      },
      onCampBuilt: function (structure) {
        if (!isMultiplayerActive() || !mpState.socket) return;
        mpState.socket.emit("camp:built", structure);
      },
      onEnemyKill: function () {
        if (!isMultiplayerActive() || !mpState.socket) return;
        mpState.socket.emit("quest:share_progress", { kind: "kills" });
      },
      onMaterialCollect: function () {
        if (!isMultiplayerActive() || !mpState.socket) return;
        mpState.socket.emit("quest:share_progress", { kind: "gather" });
      },
      tryReviveNearest: tryReviveNearestTeammate,
      notifyAttack: function () {
        mpState.localAttackSeq += 1;
        mpState.forceNextSync = true;
      },
      notifyFastTravel: function () {
        mpState.fastTravelFlag = true;
        mpState.forceNextSync = true;
      },
      leaveRoom: leaveMultiplayerRoom,
      isChatFocused: function () {
        const el = document.activeElement;
        return Boolean(el && (el.id === "mp-chat-input" || el.id === "mp-join-code" || el.id === "pause-mp-join-code"));
      }
    };
  }

  // Wire Start Menu & Pause Menu multiplayer buttons and chat bar
  const hostPrivateBtn = document.getElementById("mp-host-private-btn");
  const hostBtn = document.getElementById("mp-host-btn");
  const joinBtn = document.getElementById("mp-join-btn");
  const joinInput = document.getElementById("mp-join-code");

  const pauseHostPrivateBtn = document.getElementById("pause-mp-host-private-btn");
  const pauseHostBtn = document.getElementById("pause-mp-host-btn");
  const pauseJoinBtn = document.getElementById("pause-mp-join-btn");
  const pauseJoinInput = document.getElementById("pause-mp-join-code");
  const pauseLeaveBtn = document.getElementById("pause-mp-leave-btn");

  const hudInviteBtn = document.getElementById("mp-hud-invite-btn");
  const inviteRefreshBtn = document.getElementById("mp-invite-refresh-btn");
  const inviteAcceptBtn = document.getElementById("mp-invite-accept-btn");
  const inviteDeclineBtn = document.getElementById("mp-invite-decline-btn");

  const chatForm = document.getElementById("mp-chat-form");
  const chatInput = document.getElementById("mp-chat-input");

  if (hostPrivateBtn) hostPrivateBtn.addEventListener("click", () => createSurvivalRoom(true));
  if (hostBtn) hostBtn.addEventListener("click", () => createSurvivalRoom(false));
  if (joinBtn) {
    joinBtn.addEventListener("click", () => joinSurvivalRoom(joinInput ? joinInput.value : ""));
  }
  if (joinInput) {
    joinInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        joinSurvivalRoom(joinInput.value);
      }
    });
  }

  if (pauseHostPrivateBtn) pauseHostPrivateBtn.addEventListener("click", () => createSurvivalRoom(true));
  if (pauseHostBtn) pauseHostBtn.addEventListener("click", () => createSurvivalRoom(false));
  if (hudInviteBtn) {
    hudInviteBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      mpState.inviteDrawerOpen = !mpState.inviteDrawerOpen;
      renderPartyPanel();
      if (mpState.inviteDrawerOpen) refreshOnlineFriendsInviteList();
    });
  }
  if (inviteRefreshBtn) {
    inviteRefreshBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      refreshOnlineFriendsInviteList();
    });
  }
  if (inviteAcceptBtn) inviteAcceptBtn.addEventListener("click", () => respondToPendingInvite(true));
  if (inviteDeclineBtn) inviteDeclineBtn.addEventListener("click", () => respondToPendingInvite(false));
  if (pauseJoinBtn) {
    pauseJoinBtn.addEventListener("click", () => joinSurvivalRoom(pauseJoinInput ? pauseJoinInput.value : ""));
  }
  if (pauseJoinInput) {
    pauseJoinInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        joinSurvivalRoom(pauseJoinInput.value);
      }
    });
  }
  if (pauseLeaveBtn) {
    pauseLeaveBtn.addEventListener("click", () => {
      leaveMultiplayerRoom();
      showCombatToast("Left multiplayer room (Solo Survival).", 1.6);
    });
  }

  if (chatForm && chatInput) {
    chatForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = chatInput.value.trim();
      if (!text || !isMultiplayerActive() || !mpState.socket) {
        chatInput.blur();
        return;
      }
      mpState.socket.emit("chat:send", { text }, (res) => {
        if (res && !res.ok && res.error) {
          showCombatToast(res.error, 1.5);
        }
      });
      chatInput.value = "";
      chatInput.blur();
    });
  }

  document.addEventListener("aethelgard:auth-ready", () => {
    refreshMultiplayerLobbyUI();
    if (authSession.authenticated && authSession.dbConnected) {
      ensureSocketConnected().catch(() => {});
    }
  });
  refreshMultiplayerLobbyUI();
}

function animateRemoteActor(actor, dt, moveSpeed) {
  const p = actor.hero.parts;
  const visual = actor.hero.visual;

  if (actor.isDead) {
    p.rollPivot.rotation.x += (-Math.PI / 2 - p.rollPivot.rotation.x) * Math.min(1, dt * 8);
    p.rollPivot.position.y += (0.28 - p.rollPivot.position.y) * Math.min(1, dt * 8);
    return;
  }

  if (actor.isRolling && actor.rollTimer > 0) {
    actor.rollTimer = Math.max(0, actor.rollTimer - dt);
    const prog = 1 - actor.rollTimer / CONFIG.rollDuration;
    p.rollPivot.rotation.x = prog * Math.PI * 2;
    p.rollPivot.position.y = 0.68;
    p.leftArm.rotation.set(-0.9, 0, 0);
    p.rightArm.rotation.set(-0.9, 0, 0);
    p.leftLeg.rotation.x = 0.8;
    p.rightLeg.rotation.x = 0.8;
    return;
  }

  p.rollPivot.rotation.x = 0;
  p.rollPivot.position.y = 0.9;

  if (actor.mount === "bird") {
    p.leftLeg.rotation.set(-0.55, 0, -0.32);
    p.rightLeg.rotation.set(-0.55, 0, 0.32);
    visual.rotation.x = actor.isFlying ? 0.12 : 0.02;
    p.capePivot.rotation.x = actor.isFlying ? 0.62 : 0.14;
  } else if (actor.mount === "chariot") {
    p.leftLeg.rotation.set(0, 0, -0.08);
    p.rightLeg.rotation.set(0, 0, 0.08);
    visual.rotation.x = 0.04;
    p.capePivot.rotation.x = actor.mountSpeed > 12 ? 0.62 : 0.18;
  } else if (actor.mount === "elephant") {
    p.leftLeg.rotation.set(-0.48, 0, -0.44);
    p.rightLeg.rotation.set(-0.48, 0, 0.44);
    visual.rotation.x = actor.mountSpeed > 8.2 ? 0.08 : 0.02;
    p.capePivot.rotation.x = actor.mountSpeed > 8.2 ? 0.45 : 0.14;
  } else if (actor.mount === "camel") {
    p.leftLeg.rotation.set(-0.56, 0, -0.36);
    p.rightLeg.rotation.set(-0.56, 0, 0.36);
    visual.rotation.x = actor.mountSpeed > 11.5 ? 0.1 : 0.02;
    p.capePivot.rotation.x = actor.mountSpeed > 11.5 ? 0.52 : 0.18;
  } else if (actor.mount === "horse") {
    p.leftLeg.rotation.set(-0.62, 0, -0.34);
    p.rightLeg.rotation.set(-0.62, 0, 0.34);
    visual.rotation.x = actor.mountSpeed > 11 ? 0.16 : 0.04;
    p.capePivot.rotation.x = actor.mountSpeed > 11 ? 0.62 : 0.2;
  } else if (!actor.isGrounded) {
    p.leftLeg.rotation.set(0.35, 0, 0);
    p.rightLeg.rotation.set(-0.25, 0, 0);
    p.capePivot.rotation.x = 0.45;
    visual.rotation.x = 0;
  } else if (moveSpeed > 0.35) {
    const isSprint = moveSpeed > 8.5;
    p.animTime += dt * (isSprint ? 13.5 : 8.5);
    const swing = Math.sin(p.animTime) * (isSprint ? 0.8 : 0.52);
    p.leftLeg.rotation.set(swing, 0, 0);
    p.rightLeg.rotation.set(-swing, 0, 0);
    p.rollPivot.position.y = 0.9 + Math.abs(Math.sin(p.animTime)) * 0.05;
    visual.rotation.x = isSprint ? 0.14 : 0.05;
    p.capePivot.rotation.x = isSprint ? 0.55 : 0.24;
  } else {
    p.animTime += dt * 2.2;
    const settle = Math.min(1, dt * 10);
    p.leftLeg.rotation.x *= 1 - settle;
    p.rightLeg.rotation.x *= 1 - settle;
    p.leftLeg.rotation.z *= 1 - settle;
    p.rightLeg.rotation.z *= 1 - settle;
    p.rollPivot.position.y = 0.9 + Math.sin(p.animTime) * 0.016;
    visual.rotation.x *= 1 - settle;
    p.capePivot.rotation.x = 0.08 + Math.sin(p.animTime) * 0.03;
  }

  // Arm combat poses
  if (actor.attackTimer > 0) {
    actor.attackTimer = Math.max(0, actor.attackTimer - dt);
    const t = 1 - actor.attackTimer / (actor.attackDuration || 0.36);
    const swingCurve = Math.sin(t * Math.PI);
    if (actor.activeAttack === "spin") {
      visual.rotation.y = t * Math.PI * 2;
      p.leftArm.rotation.set(-1.2, 0, -1.25);
      p.rightArm.rotation.set(-1.2, 0, 1.25);
    } else if (actor.activeAttack === "seismic_slam") {
      p.leftArm.rotation.set(-2.3 * swingCurve, -0.25, 0);
      p.rightArm.rotation.set(-2.4 * swingCurve, 0.25, 0);
    } else if (actor.activeAttack === "crush") {
      p.leftArm.rotation.set(-1.1 * swingCurve, 0.4, 0);
      p.rightArm.rotation.set(-1.4 * swingCurve, 0.9 * swingCurve, 0.35);
    } else if (actor.activeAttack === "thrust" || actor.activeAttack === "sweep") {
      p.leftArm.rotation.set(-0.65, 0.4, 0);
      p.rightArm.rotation.set(-1.65 * swingCurve, 0.65 * swingCurve, 0);
    } else {
      p.rightArm.rotation.set(-1.8 * swingCurve, 0.75 * swingCurve, 0.25);
      p.leftArm.rotation.set(actor.isBlocking ? -1.32 : -0.2, actor.isBlocking ? 0.88 : 0, 0);
    }
    return;
  }

  visual.rotation.y = 0;
  if (actor.weapon === "bow" && actor.isAiming) {
    p.leftArm.rotation.set(-1.45, 0.15, 0);
    p.rightArm.rotation.set(-1.35, -0.55, 0.25);
  } else if (actor.isBlocking && actor.weapon === "sword") {
    p.leftArm.rotation.set(-1.32, 0.88, 0.25);
    p.rightArm.rotation.set(-0.2, 0, 0.08);
  } else if (moveSpeed > 0.35) {
    const swing = Math.sin(p.animTime) * 0.5;
    p.leftArm.rotation.set(-swing * 0.65, 0, 0);
    p.rightArm.rotation.set(swing * 0.65, 0, 0);
  } else {
    p.leftArm.rotation.set(0, 0, 0);
    p.rightArm.rotation.set(-0.18, 0, 0.08);
  }
}

function updateRemoteMountVisuals(actor, dt) {
  const pos = actor.hero.group.position;
  const yaw = actor.hero.group.rotation.y;

  // Lazy-build each mount only when the remote player actually rides it
  if (actor.mount === "horse" && !actor.horse && refs.scene) {
    actor.horse = buildHorseModel();
    refs.scene.add(actor.horse.group);
  } else if (actor.mount === "camel" && !actor.camel && refs.scene) {
    actor.camel = buildCamelModel();
    refs.scene.add(actor.camel.group);
  } else if (actor.mount === "elephant" && !actor.elephant && refs.scene) {
    actor.elephant = buildElephantModel();
    refs.scene.add(actor.elephant.group);
  } else if (actor.mount === "chariot" && !actor.chariot && refs.scene) {
    actor.chariot = buildChariotModel();
    refs.scene.add(actor.chariot.group);
  } else if (actor.mount === "bird" && !actor.bird && refs.scene) {
    actor.bird = buildBirdModel();
    refs.scene.add(actor.bird.group);
  }

  if (actor.horse) actor.horse.group.visible = actor.mount === "horse";
  if (actor.camel) actor.camel.group.visible = actor.mount === "camel";
  if (actor.elephant) actor.elephant.group.visible = actor.mount === "elephant";
  if (actor.chariot) actor.chariot.group.visible = actor.mount === "chariot";
  if (actor.bird) actor.bird.group.visible = actor.mount === "bird";

  if (actor.mount === "horse" && actor.horse) {
    actor.horse.group.position.set(pos.x, pos.y - 1.04, pos.z);
    actor.horse.group.rotation.y = yaw;
    actor.horseState.isGrounded = actor.isGrounded;
    animateHorseParts(actor.horse.parts, actor.horseState, dt, actor.mountSpeed, actor.mountSpeed > 11);
  } else if (actor.mount === "camel" && actor.camel) {
    actor.camel.group.position.set(pos.x, pos.y - 1.32, pos.z);
    actor.camel.group.rotation.y = yaw;
    actor.camelState.isGrounded = actor.isGrounded;
    animateCamelParts(actor.camel.parts, actor.camelState, dt, actor.mountSpeed, actor.mountSpeed > 11.5);
  } else if (actor.mount === "elephant" && actor.elephant) {
    actor.elephant.group.position.set(pos.x, pos.y - 2.48, pos.z);
    actor.elephant.group.rotation.y = yaw;
    animateElephantParts(actor.elephant.parts, actor.elephantState, dt, actor.mountSpeed, actor.mountSpeed > 8.2);
  } else if (actor.mount === "chariot" && actor.chariot) {
    actor.chariot.group.position.set(
      pos.x + Math.sin(yaw) * 0.55,
      pos.y - 0.7,
      pos.z + Math.cos(yaw) * 0.55
    );
    actor.chariot.group.rotation.y = yaw;
    animateChariotParts(actor.chariot.parts, actor.chariotState, dt, actor.mountSpeed);
  } else if (actor.mount === "bird" && actor.bird) {
    actor.bird.group.position.set(pos.x, pos.y - 0.88, pos.z);
    actor.bird.group.rotation.y = yaw;
    actor.birdState.isFlying = actor.isFlying;
    animateBirdParts(actor.bird.parts, actor.birdState, dt, actor.mountSpeed, actor.isFlying && actor.mountSpeed < 17, actor.isFlying, false, 0);
  }
}

function setNameplateVisible(np, visible) {
  if (np.lastVisible !== visible) {
    np.lastVisible = visible;
    np.wrapper.classList.toggle("hidden", !visible);
  }
}

function updateRemoteNameplate(actor) {
  const np = actor.nameplate;
  if (!np || !refs.camera) return;

  if (gameState.screenMode !== "playing") {
    setNameplateVisible(np, false);
    return;
  }

  const pos = actor.hero.group.position;
  const dist = refs.playerGroup ? pos.distanceTo(refs.playerGroup.position) : 0;
  if (dist > 145) {
    setNameplateVisible(np, false);
    return;
  }

  if (!_mpProjVec) _mpProjVec = new THREE.Vector3();
  _mpProjVec.set(pos.x, pos.y + 2.32, pos.z);
  _mpProjVec.project(refs.camera);

  if (_mpProjVec.z > 1) {
    setNameplateVisible(np, false);
    return;
  }

  const sx = (_mpProjVec.x * 0.5 + 0.5) * window.innerWidth;
  const sy = (-_mpProjVec.y * 0.5 + 0.5) * window.innerHeight;
  np.wrapper.style.left = sx.toFixed(1) + "px";
  np.wrapper.style.top = sy.toFixed(1) + "px";
  setNameplateVisible(np, true);

  const hostBadge = actor.id === mpState.hostId ? " ★" : "";
  const fullName = actor.username + hostBadge;
  if (np.lastName !== fullName) {
    np.lastName = fullName;
    np.nameRow.textContent = fullName;
  }

  let tag = "";
  if (actor.isDead) tag = "DEFEATED";
  else if (actor.mount === "horse") tag = "RIDING HORSE";
  else if (actor.mount === "camel") tag = "RIDING CAMEL";
  else if (actor.mount === "elephant") tag = "WAR ELEPHANT";
  else if (actor.mount === "chariot") tag = "CHARIOT";
  else if (actor.mount === "bird") tag = actor.isFlying ? "FLYING BIRD" : "WOODEN BIRD";
  if (np.lastTag !== tag) {
    np.lastTag = tag;
    np.mountTag.textContent = tag;
    np.mountTag.classList.toggle("hidden", !tag);
  }

  const pct = Math.max(0, Math.min(100, (actor.health / (actor.maxHealth || 100)) * 100)).toFixed(1) + "%";
  if (np.lastPct !== pct) {
    np.lastPct = pct;
    np.fill.style.width = pct;
  }
}

export function updateMultiplayer(dt) {
  if (!isMultiplayerActive()) return;

  // 1. Interpolate & animate all remote players
  for (const actor of mpState.remoteActors.values()) {
    const g = actor.hero.group;
    const prevX = g.position.x;
    const prevZ = g.position.z;
    const blend = Math.min(1, dt * 14);

    g.position.x += (actor.targetX - g.position.x) * blend;
    g.position.y += (actor.targetY - g.position.y) * blend;
    g.position.z += (actor.targetZ - g.position.z) * blend;
    g.rotation.y = lerpAngle(g.rotation.y, actor.targetYaw, blend);

    const speed = dt > 0.0001 ? Math.hypot(g.position.x - prevX, g.position.z - prevZ) / dt : 0;
    animateRemoteActor(actor, dt, speed);
    updateRemoteMountVisuals(actor, dt);
    updateRemoteNameplate(actor);
    if (actor.shieldTimer > 0 && !actor.isDead) {
      actor.shieldTimer = Math.max(0, actor.shieldTimer - dt);
      actor.shieldMesh = ensureSpellShieldVisual(actor.hero.group, actor.shieldMesh);
      if (actor.shieldMesh) {
        actor.shieldMesh.visible = true;
        actor.shieldMesh.rotation.y += dt * 1.4;
      }
    } else if (actor.shieldMesh) {
      actor.shieldMesh.visible = false;
    }

    // Simple synced Spirit Companion hovering beside teammate
    if (actor.allyKind && !actor.isDead && refs.scene) {
      if (!actor.allyCompanion || actor.allyCompanion.kind !== actor.allyKind) {
        if (actor.allyCompanion && actor.allyCompanion.group) {
          refs.scene.remove(actor.allyCompanion.group);
          disposeObject3D(actor.allyCompanion.group);
        }
        const m = buildEchoAllyModel(actor.allyKind, actor.allyLevel || 1);
        m.group.position.set(g.position.x + 2.2, g.position.y, g.position.z + 1.2);
        refs.scene.add(m.group);
        actor.allyCompanion = { kind: actor.allyKind, group: m.group, crest: m.crest, orbitingParts: m.orbitingParts, animTime: 0 };
      }
      const comp = actor.allyCompanion;
      comp.animTime += dt * 3.8;
      const sideX = g.position.x + Math.sin(g.rotation.y - 1.35) * 2.5;
      const sideZ = g.position.z + Math.cos(g.rotation.y - 1.35) * 2.5;
      comp.group.position.x += (sideX - comp.group.position.x) * Math.min(1, dt * 8);
      comp.group.position.y += (g.position.y - comp.group.position.y) * Math.min(1, dt * 8);
      comp.group.position.z += (sideZ - comp.group.position.z) * Math.min(1, dt * 8);
      comp.group.rotation.y = lerpAngle(comp.group.rotation.y, g.rotation.y, Math.min(1, dt * 8));
      if (comp.crest) comp.crest.rotation.y += dt * 2.4;
      if (comp.orbitingParts) {
        for (let op = 0; op < comp.orbitingParts.length; op++) comp.orbitingParts[op].rotation.y += dt * 2.0;
      }
    } else if (actor.allyCompanion && actor.allyCompanion.group) {
      if (refs.scene) refs.scene.remove(actor.allyCompanion.group);
      disposeObject3D(actor.allyCompanion.group);
      actor.allyCompanion = null;
    }
  }

  // Update nearby downed teammate revive prompt
  const revivePrompt = document.getElementById("mp-revive-prompt");
  let bestDowned = null;
  if (!gameState.isDead && gameState.screenMode === "playing" && refs.playerGroup) {
    let bestD = 4.6;
    for (const actor of mpState.remoteActors.values()) {
      if (!actor.isDead || !actor.hero || !actor.hero.group) continue;
      const d = actor.hero.group.position.distanceTo(refs.playerGroup.position);
      if (d <= bestD) {
        bestD = d;
        bestDowned = actor;
      }
    }
  }
  mpState.nearestDownedTarget = bestDowned;
  if (revivePrompt) {
    if (bestDowned) {
      revivePrompt.textContent = "Press [R] to Revive " + bestDowned.username;
      revivePrompt.classList.remove("hidden");
    } else {
      revivePrompt.classList.add("hidden");
    }
  }

  // 2. Push local state at 18 Hz when active/moving, or 2 Hz heartbeat when idle
  if (gameState.screenMode === "playing" && refs.playerGroup && mpState.socket) {
    mpState.syncTimer -= dt;
    mpState.idleHeartbeatTimer -= dt;
    if (mpState.syncTimer <= 0 || mpState.forceNextSync) {
      const pPos = refs.playerGroup.position;
      const weapon = gameState.weapon || "sword";
      const mount = getLocalMountKind();
      const qx = pPos.x.toFixed(2);
      const qy = pPos.y.toFixed(2);
      const qz = pPos.z.toFixed(2);
      const qYaw = refs.playerGroup.rotation.y.toFixed(2);
      const firstAlly = (refs.oathAllies && refs.oathAllies.length > 0) ? refs.oathAllies[0] : null;
      const activeAllyPayload = firstAlly
        ? { kind: firstAlly.kind, level: firstAlly.level || 1, stance: firstAlly.stance || "follow" }
        : null;
      const allyKey = activeAllyPayload ? (activeAllyPayload.kind + ":" + activeAllyPayload.level + ":" + activeAllyPayload.stance) : "";
      const stateKey = qx + "|" + qy + "|" + qz + "|" + qYaw + "|" + weapon + "|" + mount + "|" +
        (gameState.isRolling ? 1 : 0) + "|" + (gameState.isBlocking ? 1 : 0) + "|" +
        (gameState.isAiming ? 1 : 0) + "|" + mpState.localAttackSeq + "|" + allyKey;

      const changed = stateKey !== mpState.lastStateKey;
      if (changed || mpState.idleHeartbeatTimer <= 0 || mpState.forceNextSync) {
        mpState.lastStateKey = stateKey;
        mpState.syncTimer = 0.055;
        mpState.idleHeartbeatTimer = 0.5;
        mpState.forceNextSync = false;
        const fastTraveled = mpState.fastTravelFlag;
        mpState.fastTravelFlag = false;

        mpState.socket.emit("player:state", {
          x: Number(pPos.x.toFixed(3)),
          y: Number(pPos.y.toFixed(3)),
          z: Number(pPos.z.toFixed(3)),
          yaw: Number(refs.playerGroup.rotation.y.toFixed(3)),
          weapon: weapon,
          mount: mount,
          mountSpeed: Number(getLocalMountSpeed().toFixed(2)),
          isFlying: Boolean(gameState.isOnBird && refs.birdState && refs.birdState.isFlying),
          isGrounded: gameState.isMounted
            ? Boolean(refs.horseState && refs.horseState.isGrounded)
            : gameState.isGrounded,
          isRolling: Boolean(gameState.isRolling),
          isBlocking: Boolean(gameState.isBlocking),
          isAiming: Boolean(gameState.isAiming),
          attackType: gameState.attackType || null,
          attackSeq: mpState.localAttackSeq,
          actionLabel: gameState.actionLabel || "IDLE",
          fastTraveled: fastTraveled,
          activeAlly: activeAllyPayload
        });
      } else {
        mpState.syncTimer = 0.055;
      }
    }

    if (mpState.hostId === mpState.selfId) {
      mpState.timeSyncTimer -= dt;
      if (mpState.timeSyncTimer <= 0) {
        mpState.timeSyncTimer = 1.5;
        mpState.socket.emit("world:time", { timeOfDay: gameState.timeOfDay });
      }
    }
  }
}
