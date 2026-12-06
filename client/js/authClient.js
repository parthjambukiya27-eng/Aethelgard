// ============================================================================
// IN-GAME ACCOUNT BAR & PER-MODE SESSION STATE (/client/js/authClient.js)
// Syncs Start & Pause menus with /api/auth/me and /api/save per mode.
// ============================================================================
import { gameState } from "./state.js";
import { apiUrl, getFetchCredentials } from "./apiConfig.js";

export const authSession = {
  checked: false,
  authenticated: false,
  dbConnected: false,
  dbConfigured: false,
  user: null,
  modes: {
    story: { hasSave: false, savedAt: null, chapter: 1 },
    survival: { hasSave: false, savedAt: null, daysSurvived: 0 }
  }
};

export function updateSaveButtonsAvailability() {
  const storyCont = document.getElementById("start-story-continue-btn");
  const survCont = document.getElementById("start-survival-continue-btn");
  const storyMeta = document.getElementById("story-save-meta");
  const survMeta = document.getElementById("survival-save-meta");
  const pauseLoad = document.getElementById("pause-load-btn");
  const invStatus = document.getElementById("inv-save-status");

  const storySave = authSession.modes.story;
  const survSave = authSession.modes.survival;

  if (storyCont) {
    storyCont.classList.toggle("hidden", !(authSession.authenticated && storySave.hasSave));
  }
  if (survCont) {
    survCont.classList.toggle("hidden", !(authSession.authenticated && survSave.hasSave));
  }

  if (storyMeta) {
    if (!authSession.authenticated) {
      storyMeta.textContent = "Log in to save Story progress";
    } else if (storySave.hasSave) {
      const t = storySave.savedAt ? new Date(storySave.savedAt).toLocaleTimeString() : "saved";
      storyMeta.textContent = "Chapter " + (storySave.chapter || 1) + " • Saved " + t;
    } else {
      storyMeta.textContent = "No Story cloud save yet";
    }
  }

  if (survMeta) {
    if (!authSession.authenticated) {
      survMeta.textContent = "Log in to save Survival progress";
    } else if (survSave.hasSave) {
      const t = survSave.savedAt ? new Date(survSave.savedAt).toLocaleTimeString() : "saved";
      survMeta.textContent = "Days: " + (survSave.daysSurvived || 0) + " • Saved " + t;
    } else {
      survMeta.textContent = "No Survival cloud save yet";
    }
  }

  const activeMode = gameState.gameMode === "survival" ? "survival" : "story";
  const activeModeSave = authSession.modes[activeMode];

  if (pauseLoad) {
    pauseLoad.disabled = !(authSession.authenticated && activeModeSave.hasSave);
  }
  if (invStatus && authSession.checked) {
    if (!authSession.authenticated) {
      invStatus.textContent = "Log in (/login) to save to MongoDB";
    } else if (activeModeSave.savedAt) {
      invStatus.textContent = activeMode.toUpperCase() + " saved (" + new Date(activeModeSave.savedAt).toLocaleTimeString() + ")";
    } else if (!activeModeSave.hasSave) {
      invStatus.textContent = "No " + activeMode.toUpperCase() + " cloud save yet";
    }
  }
}

export function setCloudSavePresence(mode, hasSave, savedAt, extra) {
  const m = mode === "survival" ? "survival" : "story";
  authSession.modes[m].hasSave = Boolean(hasSave);
  authSession.modes[m].savedAt = savedAt || null;
  if (extra && m === "story" && typeof extra.chapter === "number") {
    authSession.modes.story.chapter = extra.chapter;
  }
  if (extra && m === "survival" && typeof extra.daysSurvived === "number") {
    authSession.modes.survival.daysSurvived = extra.daysSurvived;
  }
  updateSaveButtonsAvailability();
}

export async function refreshFriendsBadge() {
  if (!authSession.authenticated || !authSession.dbConnected) return;
  try {
    const res = await fetch(apiUrl("/api/friends/summary"), { credentials: getFetchCredentials() });
    if (!res.ok) return;
    const data = await res.json();
    if (!data || !data.ok) return;
    const alertCount = Number(data.incomingCount || 0) + Number(data.unreadCount || 0);
    const links = document.querySelectorAll(".friends-nav-link");
    for (let i = 0; i < links.length; i++) {
      links[i].textContent = alertCount > 0
        ? `Friends (${alertCount} new)`
        : (data.onlineFriends > 0 ? `Friends (${data.onlineFriends} online)` : "Friends");
    }
  } catch (_) {}
}

function renderAccountBar(el, data) {
  if (!el) return;
  el.innerHTML = "";

  const statusSpan = document.createElement("span");
  statusSpan.className = "account-status";

  const linksDiv = document.createElement("div");
  linksDiv.className = "account-links";

  if (data && data.authenticated && data.user) {
    const anySave = authSession.modes.story.hasSave || authSession.modes.survival.hasSave;
    statusSpan.textContent = "Signed in: " + data.user.username + (anySave ? " • Choose a mode below" : " • Select Story or Survival");
    statusSpan.classList.add("signed-in");

    const friendsLink = document.createElement("a");
    friendsLink.href = "/friends";
    friendsLink.className = "account-link friends-nav-link";
    friendsLink.textContent = "Friends";
    linksDiv.appendChild(friendsLink);

    const logoutLink = document.createElement("a");
    logoutLink.href = "/logout";
    logoutLink.className = "account-link danger";
    logoutLink.textContent = "Log Out";
    linksDiv.appendChild(logoutLink);
  } else {
    if (data && !data.dbConnected) {
      statusSpan.textContent = data.dbConfigured
        ? "Atlas offline (check .env)"
        : "Guest (Atlas .env pending)";
    } else {
      statusSpan.textContent = "Guest Mode (Log in for separate cloud saves)";
    }

    const loginLink = document.createElement("a");
    loginLink.href = "/login";
    loginLink.className = "account-link primary";
    loginLink.textContent = "Log In";

    const regLink = document.createElement("a");
    regLink.href = "/register";
    regLink.className = "account-link";
    regLink.textContent = "Register";

    linksDiv.appendChild(loginLink);
    linksDiv.appendChild(regLink);
  }

  el.appendChild(statusSpan);
  el.appendChild(linksDiv);
}

export async function refreshCloudSaveStatus() {
  if (!authSession.authenticated || !authSession.dbConnected) {
    authSession.modes.story = { hasSave: false, savedAt: null, chapter: 1 };
    authSession.modes.survival = { hasSave: false, savedAt: null, daysSurvived: 0 };
    updateSaveButtonsAvailability();
    return;
  }
  try {
    const res = await fetch(apiUrl("/api/save"), { credentials: getFetchCredentials() });
    if (res.ok) {
      const saveData = await res.json();
      if (saveData && saveData.modes) {
        if (saveData.modes.story) {
          authSession.modes.story = {
            hasSave: Boolean(saveData.modes.story.hasSave),
            savedAt: saveData.modes.story.savedAt || null,
            chapter: saveData.modes.story.chapter || 1
          };
        }
        if (saveData.modes.survival) {
          authSession.modes.survival = {
            hasSave: Boolean(saveData.modes.survival.hasSave),
            savedAt: saveData.modes.survival.savedAt || null,
            daysSurvived: saveData.modes.survival.daysSurvived || 0
          };
        }
      }
    }
  } catch (_) {}
  updateSaveButtonsAvailability();
}

export async function initAccountBar() {
  const startBar = document.getElementById("start-account-bar");
  const pauseBar = document.getElementById("pause-account-bar");

  try {
    const res = await fetch(apiUrl("/api/auth/me"), { credentials: getFetchCredentials() });
    if (!res.ok) throw new Error("Failed auth status request");
    const data = await res.json();

    authSession.checked = true;
    authSession.authenticated = Boolean(data.authenticated);
    authSession.dbConnected = Boolean(data.dbConnected);
    authSession.dbConfigured = Boolean(data.dbConfigured);
    authSession.user = data.user || null;

    await refreshCloudSaveStatus();

    renderAccountBar(startBar, data);
    renderAccountBar(pauseBar, data);
    if (authSession.authenticated && authSession.dbConnected) {
      refreshFriendsBadge();
    }
    document.dispatchEvent(new Event("aethelgard:auth-ready"));
  } catch (_) {
    authSession.checked = true;
    authSession.authenticated = false;
    const fallback = { authenticated: false, dbConnected: true, user: null };
    renderAccountBar(startBar, fallback);
    renderAccountBar(pauseBar, fallback);
    updateSaveButtonsAvailability();
    document.dispatchEvent(new Event("aethelgard:auth-ready"));
  }
}
