// ============================================================================
// IN-GAME ACCOUNT BAR CONTROLLER (/client/js/authClient.js)
// Syncs Start & Pause menu account bars with /api/auth/me session state.
// ============================================================================
function renderAccountBar(el, data) {
  if (!el) return;
  el.innerHTML = "";

  const statusSpan = document.createElement("span");
  statusSpan.className = "account-status";

  const linksDiv = document.createElement("div");
  linksDiv.className = "account-links";

  if (data && data.authenticated && data.user) {
    statusSpan.textContent = "Hero: " + data.user.username;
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
      statusSpan.textContent = "Not signed in";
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

export async function initAccountBar() {
  const startBar = document.getElementById("start-account-bar");
  const pauseBar = document.getElementById("pause-account-bar");
  if (!startBar && !pauseBar) return;

  try {
    const res = await fetch("/api/auth/me", { credentials: "same-origin" });
    if (!res.ok) throw new Error("Failed auth status request");
    const data = await res.json();
    renderAccountBar(startBar, data);
    renderAccountBar(pauseBar, data);
  } catch (_) {
    const fallback = { authenticated: false, dbConnected: true, user: null };
    renderAccountBar(startBar, fallback);
    renderAccountBar(pauseBar, fallback);
  }
}
