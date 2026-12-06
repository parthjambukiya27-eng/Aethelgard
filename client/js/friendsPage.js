// ============================================================================
// FRIENDS PAGE CONTROLLER (/client/js/friendsPage.js)
// Search users, send/accept/decline/cancel requests, remove/block friends,
// live online presence, and real-time notifications.
// ============================================================================
import { apiUrl, getBackendBaseUrl, getFetchCredentials } from "./apiConfig.js";

const bannerEl = document.getElementById("friends-banner");
const userSubEl = document.getElementById("friends-user-subtitle");
const gateEl = document.getElementById("friends-login-gate");
const gridEl = document.getElementById("friends-main-grid");
const refreshBtn = document.getElementById("friends-refresh-btn");

const searchForm = document.getElementById("friend-search-form");
const searchInput = document.getElementById("friend-search-input");
const searchResultsEl = document.getElementById("friend-search-results");

const friendsListEl = document.getElementById("friends-list");
const friendsOnlineCountEl = document.getElementById("friends-online-count");
const friendsTotalCountEl = document.getElementById("friends-total-count");

const incomingListEl = document.getElementById("incoming-list");
const incomingCountEl = document.getElementById("incoming-count");

const outgoingListEl = document.getElementById("outgoing-list");
const outgoingCountEl = document.getElementById("outgoing-count");

const blockedListEl = document.getElementById("blocked-list");
const blockedCountEl = document.getElementById("blocked-count");

const notifListEl = document.getElementById("notifications-list");
const notifBadgeEl = document.getElementById("notif-unread-badge");
const notifReadBtn = document.getElementById("notif-mark-read-btn");

let lastSearchQuery = "";
let friendsSocket = null;

function showFriendsBanner(type, message) {
  if (!bannerEl) return;
  bannerEl.className = `auth-banner ${type}`;
  bannerEl.textContent = message;
}

function hideFriendsBanner() {
  if (!bannerEl) return;
  bannerEl.className = "auth-banner hidden";
  bannerEl.textContent = "";
}

async function apiRequest(path, options) {
  const opts = Object.assign({
    credentials: getFetchCredentials(),
    headers: { "Content-Type": "application/json" }
  }, options || {});
  const res = await fetch(apiUrl(path), opts);
  const data = await res.json().catch(() => ({ ok: false, error: "Invalid server response." }));
  return { status: res.status, ok: res.ok && Boolean(data.ok), data };
}

function makeActionBtn(label, className, onClick) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = className;
  btn.textContent = label;
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    try {
      await onClick();
    } finally {
      btn.disabled = false;
    }
  });
  return btn;
}

function makeEmptyLine(text) {
  const div = document.createElement("div");
  div.className = "friend-empty";
  div.textContent = text;
  return div;
}

async function runFriendAction(path, body, successMsg) {
  hideFriendsBanner();
  const res = await apiRequest(path, {
    method: "POST",
    body: body ? JSON.stringify(body) : "{}"
  });
  if (!res.ok) {
    showFriendsBanner("error", (res.data && res.data.error) || "Action failed.");
    return false;
  }
  if (successMsg) showFriendsBanner("success", successMsg);
  await loadFriendsDashboard();
  if (lastSearchQuery.length >= 2) {
    await executeSearch(lastSearchQuery);
  }
  return true;
}

function renderSearchResults(results) {
  if (!searchResultsEl) return;
  searchResultsEl.innerHTML = "";
  if (!Array.isArray(results) || results.length === 0) {
    searchResultsEl.appendChild(makeEmptyLine("No matching players found."));
    return;
  }

  results.forEach((u) => {
    const row = document.createElement("div");
    row.className = "friend-row";

    const info = document.createElement("div");
    info.className = "friend-row-info";
    const nameLine = document.createElement("div");
    nameLine.className = "friend-name-line";
    nameLine.textContent = u.username;
    const sub = document.createElement("div");
    sub.className = "friend-sub";

    const actions = document.createElement("div");
    actions.className = "friend-actions";

    if (u.relation === "friends") {
      sub.textContent = "Already friends";
      actions.appendChild(makeActionBtn("Remove", "btn btn-danger-sm", () =>
        runFriendAction(`/api/friends/remove/${encodeURIComponent(u.requestId)}`, {}, `Removed ${u.username}.`)
      ));
    } else if (u.relation === "outgoing") {
      sub.textContent = "Request pending";
      actions.appendChild(makeActionBtn("Cancel", "btn btn-sm", () =>
        runFriendAction(`/api/friends/cancel/${encodeURIComponent(u.requestId)}`, {}, `Cancelled request to ${u.username}.`)
      ));
    } else if (u.relation === "incoming") {
      sub.textContent = "Sent you a request";
      actions.appendChild(makeActionBtn("Accept", "btn btn-sm primary", () =>
        runFriendAction(`/api/friends/accept/${encodeURIComponent(u.requestId)}`, {}, `${u.username} added as friend!`)
      ));
      actions.appendChild(makeActionBtn("Decline", "btn btn-danger-sm", () =>
        runFriendAction(`/api/friends/decline/${encodeURIComponent(u.requestId)}`, {}, `Declined ${u.username}.`)
      ));
    } else if (u.relation === "blocked_by_me") {
      sub.textContent = "Blocked by you";
      actions.appendChild(makeActionBtn("Unblock", "btn btn-sm", () =>
        runFriendAction(`/api/friends/unblock/${encodeURIComponent(u.requestId)}`, {}, `Unblocked ${u.username}.`)
      ));
    } else {
      sub.textContent = "Player";
      actions.appendChild(makeActionBtn("Add Friend", "btn btn-sm primary", () =>
        runFriendAction("/api/friends/request", { username: u.username }, `Friend request sent to ${u.username}!`)
      ));
      actions.appendChild(makeActionBtn("Block", "btn btn-danger-sm", () =>
        runFriendAction("/api/friends/block", { username: u.username }, `Blocked ${u.username}.`)
      ));
    }

    info.appendChild(nameLine);
    info.appendChild(sub);
    row.appendChild(info);
    row.appendChild(actions);
    searchResultsEl.appendChild(row);
  });
}

async function executeSearch(query) {
  const clean = query.trim();
  if (clean.length < 2) {
    showFriendsBanner("warning", "Enter at least 2 characters to search usernames.");
    return;
  }
  lastSearchQuery = clean;
  const res = await apiRequest(`/api/friends/search?q=${encodeURIComponent(clean)}`, { method: "GET" });
  if (!res.ok) {
    showFriendsBanner("error", (res.data && res.data.error) || "Search failed.");
    return;
  }
  renderSearchResults(res.data.results || []);
}

function renderDashboard(data) {
  const friends = Array.isArray(data.friends) ? data.friends : [];
  const incoming = Array.isArray(data.incoming) ? data.incoming : [];
  const outgoing = Array.isArray(data.outgoing) ? data.outgoing : [];
  const blocked = Array.isArray(data.blocked) ? data.blocked : [];
  const notifications = Array.isArray(data.notifications) ? data.notifications : [];
  const unreadCount = Number(data.unreadCount || 0);

  if (userSubEl && data.me) {
    userSubEl.textContent = `Signed in as ${data.me.username} — search heroes, track online status, and manage your fellowship.`;
  }

  // Friends list with online presence
  if (friendsListEl) {
    friendsListEl.innerHTML = "";
    const onlineCnt = friends.filter((f) => f.online).length;
    if (friendsOnlineCountEl) friendsOnlineCountEl.textContent = String(onlineCnt);
    if (friendsTotalCountEl) friendsTotalCountEl.textContent = String(friends.length);

    if (friends.length === 0) {
      friendsListEl.appendChild(makeEmptyLine("No friends yet. Search by username above to send a request."));
    } else {
      friends.forEach((f) => {
        const row = document.createElement("div");
        row.className = "friend-row";

        const info = document.createElement("div");
        info.className = "friend-row-info";

        const nameLine = document.createElement("div");
        nameLine.className = "friend-name-line";
        const dot = document.createElement("span");
        dot.className = "status-dot " + (f.inRoom ? "in-room" : (f.online ? "online" : "offline"));
        const nm = document.createElement("span");
        nm.textContent = f.username;
        nameLine.appendChild(dot);
        nameLine.appendChild(nm);

        const sub = document.createElement("div");
        sub.className = "friend-sub";
        sub.textContent = f.statusText || (f.online ? "Online" : "Offline");

        info.appendChild(nameLine);
        info.appendChild(sub);

        const actions = document.createElement("div");
        actions.className = "friend-actions";
        actions.appendChild(makeActionBtn("Remove", "btn btn-sm", () =>
          runFriendAction(`/api/friends/remove/${encodeURIComponent(f.requestId)}`, {}, `Removed ${f.username} from friends.`)
        ));
        actions.appendChild(makeActionBtn("Block", "btn btn-danger-sm", () =>
          runFriendAction("/api/friends/block", { userId: f.userId }, `Blocked ${f.username}.`)
        ));

        row.appendChild(info);
        row.appendChild(actions);
        friendsListEl.appendChild(row);
      });
    }
  }

  // Incoming requests
  if (incomingListEl) {
    incomingListEl.innerHTML = "";
    if (incomingCountEl) incomingCountEl.textContent = String(incoming.length);
    if (incoming.length === 0) {
      incomingListEl.appendChild(makeEmptyLine("No incoming friend requests."));
    } else {
      incoming.forEach((reqItem) => {
        const row = document.createElement("div");
        row.className = "friend-row";

        const info = document.createElement("div");
        info.className = "friend-row-info";
        const nameLine = document.createElement("div");
        nameLine.className = "friend-name-line";
        nameLine.textContent = reqItem.username;
        const sub = document.createElement("div");
        sub.className = "friend-sub";
        sub.textContent = "Wants to be friends";
        info.appendChild(nameLine);
        info.appendChild(sub);

        const actions = document.createElement("div");
        actions.className = "friend-actions";
        actions.appendChild(makeActionBtn("Accept", "btn btn-sm primary", () =>
          runFriendAction(`/api/friends/accept/${encodeURIComponent(reqItem.requestId)}`, {}, `Accepted ${reqItem.username}!`)
        ));
        actions.appendChild(makeActionBtn("Decline", "btn btn-sm", () =>
          runFriendAction(`/api/friends/decline/${encodeURIComponent(reqItem.requestId)}`, {}, `Declined ${reqItem.username}.`)
        ));
        actions.appendChild(makeActionBtn("Block", "btn btn-danger-sm", () =>
          runFriendAction("/api/friends/block", { userId: reqItem.userId }, `Blocked ${reqItem.username}.`)
        ));

        row.appendChild(info);
        row.appendChild(actions);
        incomingListEl.appendChild(row);
      });
    }
  }

  // Outgoing requests
  if (outgoingListEl) {
    outgoingListEl.innerHTML = "";
    if (outgoingCountEl) outgoingCountEl.textContent = String(outgoing.length);
    if (outgoing.length === 0) {
      outgoingListEl.appendChild(makeEmptyLine("No pending sent requests."));
    } else {
      outgoing.forEach((reqItem) => {
        const row = document.createElement("div");
        row.className = "friend-row";

        const info = document.createElement("div");
        info.className = "friend-row-info";
        const nameLine = document.createElement("div");
        nameLine.className = "friend-name-line";
        nameLine.textContent = reqItem.username;
        const sub = document.createElement("div");
        sub.className = "friend-sub";
        sub.textContent = "Awaiting response";
        info.appendChild(nameLine);
        info.appendChild(sub);

        const actions = document.createElement("div");
        actions.className = "friend-actions";
        actions.appendChild(makeActionBtn("Cancel", "btn btn-danger-sm", () =>
          runFriendAction(`/api/friends/cancel/${encodeURIComponent(reqItem.requestId)}`, {}, `Cancelled request to ${reqItem.username}.`)
        ));

        row.appendChild(info);
        row.appendChild(actions);
        outgoingListEl.appendChild(row);
      });
    }
  }

  // Blocked users
  if (blockedListEl) {
    blockedListEl.innerHTML = "";
    if (blockedCountEl) blockedCountEl.textContent = String(blocked.length);
    if (blocked.length === 0) {
      blockedListEl.appendChild(makeEmptyLine("No blocked players."));
    } else {
      blocked.forEach((b) => {
        const row = document.createElement("div");
        row.className = "friend-row";

        const info = document.createElement("div");
        info.className = "friend-row-info";
        const nameLine = document.createElement("div");
        nameLine.className = "friend-name-line";
        nameLine.textContent = b.username;
        const sub = document.createElement("div");
        sub.className = "friend-sub";
        sub.textContent = "Blocked";
        info.appendChild(nameLine);
        info.appendChild(sub);

        const actions = document.createElement("div");
        actions.className = "friend-actions";
        actions.appendChild(makeActionBtn("Unblock", "btn btn-sm", () =>
          runFriendAction(`/api/friends/unblock/${encodeURIComponent(b.requestId)}`, {}, `Unblocked ${b.username}.`)
        ));

        row.appendChild(info);
        row.appendChild(actions);
        blockedListEl.appendChild(row);
      });
    }
  }

  // Notifications
  if (notifListEl) {
    notifListEl.innerHTML = "";
    if (notifBadgeEl) {
      notifBadgeEl.textContent = String(unreadCount);
      notifBadgeEl.classList.toggle("hidden", unreadCount <= 0);
    }
    if (notifications.length === 0) {
      notifListEl.appendChild(makeEmptyLine("No notifications yet."));
    } else {
      notifications.forEach((n) => {
        const item = document.createElement("div");
        item.className = "notif-item" + (n.read ? "" : " unread");
        const msg = document.createElement("div");
        msg.textContent = n.message;
        const tm = document.createElement("span");
        tm.className = "notif-time";
        tm.textContent = n.createdAt ? new Date(n.createdAt).toLocaleString() : "";
        item.appendChild(msg);
        item.appendChild(tm);
        notifListEl.appendChild(item);
      });
    }
  }
}

async function loadFriendsDashboard() {
  const res = await apiRequest("/api/friends", { method: "GET" });
  if (res.status === 401) {
    if (gateEl) gateEl.classList.remove("hidden");
    if (gridEl) gridEl.classList.add("hidden");
    return false;
  }
  if (!res.ok) {
    if (gateEl) gateEl.classList.add("hidden");
    if (gridEl) gridEl.classList.remove("hidden");
    showFriendsBanner("error", (res.data && res.data.error) || "Could not load friends.");
    return false;
  }
  if (gateEl) gateEl.classList.add("hidden");
  if (gridEl) gridEl.classList.remove("hidden");
  renderDashboard(res.data);
  return true;
}

function connectFriendsSocket() {
  if (friendsSocket || typeof window.io !== "function") return;
  const baseUrl = getBackendBaseUrl();
  friendsSocket = baseUrl
    ? window.io(baseUrl, { withCredentials: true })
    : window.io({ withCredentials: true });

  friendsSocket.on("friends:notify", (payload) => {
    if (payload && payload.message) {
      showFriendsBanner("success", payload.message);
    }
    loadFriendsDashboard();
  });

  friendsSocket.on("friends:updated", () => {
    loadFriendsDashboard();
  });
}

if (searchForm) {
  searchForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideFriendsBanner();
    await executeSearch(searchInput ? searchInput.value : "");
  });
}

if (refreshBtn) {
  refreshBtn.addEventListener("click", async () => {
    hideFriendsBanner();
    await loadFriendsDashboard();
  });
}

if (notifReadBtn) {
  notifReadBtn.addEventListener("click", async () => {
    await runFriendAction("/api/friends/notifications/read", {}, "All notifications marked as read.");
  });
}

(async () => {
  const ok = await loadFriendsDashboard();
  if (ok) {
    connectFriendsSocket();
    window.setInterval(() => {
      apiRequest("/api/friends/heartbeat", { method: "POST", body: "{}" }).catch(() => {});
      loadFriendsDashboard().catch(() => {});
    }, 20000);
  }
})();
