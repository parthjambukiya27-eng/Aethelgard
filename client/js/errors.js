// ============================================================================
// ERROR HANDLING & COPYABLE ON-SCREEN ERROR DISPLAY
// ============================================================================
export function setupErrorDisplay() {
  const errorBox = document.getElementById("error-box");
  const errorText = document.getElementById("error-text");
  const copyBtn = document.getElementById("copy-error-btn");

  window.showGameError = function showGameError(message) {
    if (!errorBox || !errorText) return;
    errorBox.classList.remove("hidden");
    const stamp = new Date().toLocaleTimeString();
    errorText.textContent += (errorText.textContent ? "\n\n" : "") + "[" + stamp + "] " + message;
  };

  window.addEventListener("error", function (event) {
    const loc = event.filename ? " (" + event.filename + ":" + event.lineno + ")" : "";
    window.showGameError((event.message || "Unknown script error") + loc);
  });

  window.addEventListener("unhandledrejection", function (event) {
    const reason = event.reason && event.reason.stack ? event.reason.stack : String(event.reason);
    window.showGameError("Unhandled Promise Rejection: " + reason);
  });

  if (copyBtn) {
    copyBtn.addEventListener("click", function () {
      const text = errorText ? errorText.textContent : "";
      function markCopied() {
        copyBtn.textContent = "Copied!";
        setTimeout(function () { copyBtn.textContent = "Copy Error"; }, 1500);
      }
      function fallbackCopy() {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); markCopied(); } catch (_) {}
        document.body.removeChild(ta);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(markCopied).catch(fallbackCopy);
      } else {
        fallbackCopy();
      }
    });
  }
}
