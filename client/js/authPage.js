// ============================================================================
// CLIENT AUTH PAGES CONTROLLER (/client/js/authPage.js)
// Handles Register, Login, and Logout page interactions & validation.
// ============================================================================
import { apiUrl, getFetchCredentials } from "./apiConfig.js";

const USERNAME_RE = /^[a-zA-Z0-9_-]{3,24}$/;
const EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

function showBanner(type, text) {
  const banner = document.getElementById("auth-banner");
  if (!banner) return;
  banner.className = `auth-banner ${type}`;
  banner.textContent = text;
}

function hideBanner() {
  const banner = document.getElementById("auth-banner");
  if (!banner) return;
  banner.className = "auth-banner hidden";
  banner.textContent = "";
}

async function fetchAuthState() {
  const res = await fetch(apiUrl("/api/auth/me"), { credentials: getFetchCredentials() });
  return res.json();
}

async function handleRegisterPage() {
  const form = document.getElementById("register-form");
  const submitBtn = document.getElementById("register-submit-btn");

  try {
    const status = await fetchAuthState();
    if (!status.dbConnected) {
      showBanner(
        "warning",
        status.dbConfigured
          ? "MongoDB Atlas is currently unreachable. Check your Atlas IP access list and password in .env."
          : "MongoDB Atlas is not connected yet. Add your MONGODB_URI in .env and restart the server."
      );
    } else if (status.authenticated && status.user) {
      showBanner(
        "success",
        `You are already signed in as ${status.user.username}. Return to Aethelgard or sign out first.`
      );
    }
  } catch (_) {}

  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideBanner();

    const username = document.getElementById("username").value.trim();
    const email = document.getElementById("email").value.trim().toLowerCase();
    const password = document.getElementById("password").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    if (!USERNAME_RE.test(username)) {
      showBanner("error", "Username must be 3-24 characters using letters, numbers, _ or -.");
      return;
    }
    if (!EMAIL_RE.test(email) || email.length > 120) {
      showBanner("error", "Please enter a valid email address.");
      return;
    }
    if (password.length < 8 || password.length > 128 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
      showBanner("error", "Password must be 8-128 characters and include at least one letter and one number.");
      return;
    }
    if (password !== confirmPassword) {
      showBanner("error", "Passwords do not match.");
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Creating Account...";

    try {
      const res = await fetch(apiUrl("/api/auth/register"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: getFetchCredentials(),
        body: JSON.stringify({ username, email, password, confirmPassword })
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        showBanner("error", data.error || "Registration failed.");
        return;
      }

      showBanner("success", `Welcome to Aethelgard, ${data.user.username}! Redirecting to game...`);
      setTimeout(() => {
        window.location.href = "/";
      }, 700);
    } catch (_) {
      showBanner("error", "Network error while contacting server.");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Create Account";
    }
  });
}

async function handleLoginPage() {
  const form = document.getElementById("login-form");
  const submitBtn = document.getElementById("login-submit-btn");

  try {
    const status = await fetchAuthState();
    if (!status.dbConnected) {
      showBanner(
        "warning",
        status.dbConfigured
          ? "MongoDB Atlas is currently unreachable. Check your Atlas IP access list and password in .env."
          : "MongoDB Atlas is not connected yet. Add your MONGODB_URI in .env and restart the server."
      );
    } else if (status.authenticated && status.user) {
      showBanner(
        "success",
        `Already signed in as ${status.user.username}. You can return to Aethelgard or log into another account.`
      );
    }
  } catch (_) {}

  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideBanner();

    const identifier = document.getElementById("identifier").value.trim();
    const password = document.getElementById("password").value;

    if (identifier.length < 3 || identifier.length > 120) {
      showBanner("error", "Enter a valid username or email.");
      return;
    }
    if (!password) {
      showBanner("error", "Enter your password.");
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Signing In...";

    try {
      const res = await fetch(apiUrl("/api/auth/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: getFetchCredentials(),
        body: JSON.stringify({ identifier, password })
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        showBanner("error", data.error || "Sign in failed.");
        return;
      }

      showBanner("success", `Welcome back, ${data.user.username}! Entering Aethelgard...`);
      setTimeout(() => {
        window.location.href = "/";
      }, 650);
    } catch (_) {
      showBanner("error", "Network error while contacting server.");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Log In";
    }
  });
}

async function performLogout() {
  const msgEl = document.getElementById("logout-message");
  const retryBtn = document.getElementById("logout-retry-btn");
  if (retryBtn) retryBtn.disabled = true;

  try {
    const res = await fetch(apiUrl("/api/auth/logout"), {
      method: "POST",
      credentials: getFetchCredentials()
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      showBanner("success", "Your session cookie has been cleared safely.");
      if (msgEl) msgEl.textContent = "You have been signed out of Aethelgard.";
      if (retryBtn) retryBtn.classList.add("hidden");
    } else {
      showBanner("error", data.error || "Could not complete sign out.");
      if (retryBtn) retryBtn.disabled = false;
    }
  } catch (_) {
    showBanner("error", "Network error while signing out.");
    if (retryBtn) retryBtn.disabled = false;
  }
}

function handleLogoutPage() {
  const retryBtn = document.getElementById("logout-retry-btn");
  if (retryBtn) {
    retryBtn.addEventListener("click", performLogout);
  }
  performLogout();
}

const pageKind = document.body.getAttribute("data-auth-page");
if (pageKind === "register") handleRegisterPage();
else if (pageKind === "login") handleLoginPage();
else if (pageKind === "logout") handleLogoutPage();
