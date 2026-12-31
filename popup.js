const toggle = document.getElementById("enabledToggle");
const statusText = document.getElementById("statusText");

function updateUI(enabled) {
  toggle.checked = enabled;
  statusText.textContent = enabled ? "Active on chess.com" : "Paused";
  statusText.classList.toggle("active", enabled);
}

chrome.storage.sync.get({ enabled: true }, (result) => {
  updateUI(Boolean(result.enabled));
});

toggle.addEventListener("change", () => {
  const enabled = toggle.checked;
  chrome.storage.sync.set({ enabled }, () => {
    updateUI(enabled);
  });
});
