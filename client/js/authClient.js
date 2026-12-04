// ============================================================================
// IN-GAME ACCOUNT BAR & SESSION STATE (/client/js/authClient.js)
// Syncs Start & Pause menus with /api/auth/me and /api/save availability.
// ============================================================================
export const authSession = {
  checked: false,
  authenticated: false,
  dbConnected: false,
  dbConfigured: false,
  user: null,
  hasCloudSave: false,
  lastSavedAt: null
};

function updateSaveButtonsAvailability() {
  const startCont = document.getElementById("start-continue-btn");
  const pauseLoad = document.getElementById("pause-load-btn");
  const invStatus = document.getElementById("inv-save-status");

  if (startCont) {
    startCont.classList.toggle("hidden", !(authSession.authenticated && authSession.hasCloudSave));
  }
  if (pauseLoad) {
    pauseLoad.disabled = !(authSession.authenticated && authSession.hasCloudSave);
  }
  if (invStatus && authSession.checked) {
    if (!authSession.authenticated) {
      invStatus.textContent = "Log in (/login) to save to MongoDB";
    } else if (authSession.lastSavedAt) {
      invStatus.textContent = "Cloud saved (" + new Date(authSession.lastSavedAt).toLocaleTimeString() + ")";
    } else if (!authSession.hasCloudSave) {
      invStatus.textContent = "No cloud save yet";
    }
  }
}

export function setCloudSavePresence(hasSave, savedAt) {
  authSession.hasCloudSave = Boolean(hasSave);
  authSession.lastSavedAt = savedAt || null;
  updateSaveButtonsAvailability();
}

function renderAccountBar(el, data) {
  if (!el) return;
  el.innerHTML = "";

  const statusSpan = document.createElement("span");
  statusSpan.className = "account-status";

  const linksDiv = document.createElement("div");
  linksDiv.className = "account-links";

  if (data && data.authenticated && data.user) {
    statusSpan.textContent = "Hero: " + data.user.username + (data.hasCloudSave ? " (Save Ready)" : "");
    statusSpan.classList.add("signed-in");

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
      statusSpan.textContent = "Guest (Log in to save)";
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
    authSession.hasCloudSave = false;
    authSession.lastSavedAt = null;
    updateSaveButtonsAvailability();
    return;
  }
  try {
    const res = await fetch("/api/save", { credentials: "same-origin" });
    if (res.ok) {
      const saveData = await res.json();
      authSession.hasCloudSave = Boolean(saveData && saveData.hasSave);
      authSession.lastSavedAt = saveData && saveData.save ? saveData.save.savedAt : null;
    }
  } catch (_) {}
  updateSaveButtonsAvailability();
}

export async function initAccountBar() {
  const startBar = document.getElementById("start-account-bar");
  const pauseBar = document.getElementById("pause-account-bar");

  try {
    const res = await fetch("/api/auth/me", { credentials: "same-origin" });
    if (!res.ok) throw new Error("Failed auth status request");
    const data = await res.json();

    authSession.checked = true;
    authSession.authenticated = Boolean(data.authenticated);
    authSession.dbConnected = Boolean(data.dbConnected);
    authSession.dbConfigured = Boolean(data.dbConfigured);
    authSession.user = data.user || null;

    await refreshCloudSaveStatus();

    const uiState = {
      ...data,
      hasCloudSave: authSession.hasCloudSave
    };
    renderAccountBar(startBar, uiState);
    renderAccountBar(pauseBar, uiState);
  } catch (_) {
    authSession.checked = true;
    authSession.authenticated = false;
    authSession.hasCloudSave = false;
    const fallback = { authenticated: false, dbConnected: true, user: null, hasCloudSave: false };
    renderAccountBar(startBar, fallback);
    renderAccountBar(pauseBar, fallback);
    updateSaveButtonsAvailability();
  }
}
