const toggle = document.getElementById("enabledToggle");
const statusText = document.getElementById("statusText");
const cacheStats = document.getElementById("cacheStats");
const clearCacheBtn = document.getElementById("clearCacheBtn");

function updateUI(enabled) {
  toggle.checked = enabled;
  statusText.textContent = enabled ? "Active on chess.com" : "Paused";
  statusText.classList.toggle("active", enabled);
}

function refreshCacheStats() {
  chrome.runtime.sendMessage({ type: "GET_CACHE_STATS" }, (res) => {
    if (chrome.runtime.lastError || !res) return;
    cacheStats.textContent = `Cached players: ${res.count}`;
  });
}

chrome.storage.sync.get({ enabled: true }, (result) => {
  updateUI(Boolean(result.enabled));
});

refreshCacheStats();

toggle.addEventListener("change", () => {
  const enabled = toggle.checked;
  chrome.storage.sync.set({ enabled }, () => {
    updateUI(enabled);
  });
});

clearCacheBtn.addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "CLEAR_CACHE" }, () => {
    refreshCacheStats();
  });
});
