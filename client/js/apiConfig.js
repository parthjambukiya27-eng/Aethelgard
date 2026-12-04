// ============================================================================
// BACKEND API & SOCKET.IO URL CONFIG (/client/js/apiConfig.js)
// Uses same-origin locally / on Render; uses Render backend when on Vercel.
// ============================================================================
export const RENDER_BACKEND_URL = "https://aethelgard-wj2h.onrender.com";

export function getBackendBaseUrl() {
  if (typeof window !== "undefined" && window.location && window.location.hostname) {
    const host = window.location.hostname.toLowerCase();
    if (host.endsWith(".vercel.app")) {
      return RENDER_BACKEND_URL;
    }
  }
  return "";
}

export function apiUrl(path) {
  return getBackendBaseUrl() + path;
}

export function getFetchCredentials() {
  return getBackendBaseUrl() ? "include" : "same-origin";
}
