const CACHE_KEY = "playerCountryCache_v1";
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const MAX_CACHE_ENTRIES = 5000;
const REQUEST_GAP_MS = 160;

let memoryCache = null;
let cacheLoadedPromise = null;
const inFlight = new Map();
const queue = [];
let processingQueue = false;
let backoffUntil = 0;

function loadCache() {
  if (memoryCache) return Promise.resolve(memoryCache);
  if (!cacheLoadedPromise) {
    cacheLoadedPromise = new Promise((resolve) => {
      chrome.storage.local.get({ [CACHE_KEY]: {} }, (res) => {
        memoryCache = res[CACHE_KEY] || {};
        resolve(memoryCache);
      });
    });
  }
  return cacheLoadedPromise;
}

let saveTimer = null;
function scheduleSaveCache() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    if (!memoryCache) return;

    const keys = Object.keys(memoryCache);
    if (keys.length > MAX_CACHE_ENTRIES) {
      keys
        .sort((a, b) => (memoryCache[a].ts || 0) - (memoryCache[b].ts || 0))
        .slice(0, keys.length - MAX_CACHE_ENTRIES)
        .forEach((k) => delete memoryCache[k]);
    }

    chrome.storage.local.set({ [CACHE_KEY]: memoryCache });
  }, 500);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchPlayerCountry(username) {
  const url = `https://api.chess.com/pub/player/${encodeURIComponent(username)}`;
  const response = await fetch(url, {
    headers: { Accept: "application/json" }
  });

  if (response.status === 429) {
    backoffUntil = Date.now() + 5000;
    return null;
  }

  if (response.status === 404) {
    return "UNKNOWN";
  }

  if (!response.ok) {
    return null;
  }

  const data = await response.json();
  if (typeof data.country === "string") {
    const match = data.country.match(/\/country\/([A-Za-z]{2})$/);
    if (match) {
      return match[1].toUpperCase();
    }
  }

  return "XX";
}

async function processQueue() {
  if (processingQueue) return;
  processingQueue = true;

  while (queue.length > 0) {
    const now = Date.now();
    if (backoffUntil > now) {
      await sleep(backoffUntil - now);
    }

    const item = queue.shift();
    try {
      const code = await fetchPlayerCountry(item.username);
      if (code) {
        const cache = await loadCache();
        cache[item.username] = { code, ts: Date.now() };
        scheduleSaveCache();
      }
      item.resolve(code || "XX");
    } catch {
      item.resolve("XX");
    } finally {
      inFlight.delete(item.username);
    }

    if (queue.length > 0) {
      await sleep(REQUEST_GAP_MS);
    }
  }

  processingQueue = false;
}

async function getPlayerCountry(rawUsername) {
  const username = String(rawUsername || "").trim().toLowerCase();
  if (!username) return "XX";

  const cache = await loadCache();
  const cached = cache[username];
  if (cached && cached.code && Date.now() - (cached.ts || 0) < CACHE_TTL_MS) {
    return cached.code;
  }

  if (inFlight.has(username)) {
    return inFlight.get(username);
  }

  const promise = new Promise((resolve) => {
    queue.push({ username, resolve });
    processQueue();
  });

  inFlight.set(username, promise);
  return promise;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message !== "object") return false;

  if (message.type === "LOOKUP_COUNTRY") {
    getPlayerCountry(message.username)
      .then((code) => sendResponse({ code }))
      .catch(() => sendResponse({ code: "XX" }));
    return true;
  }

  if (message.type === "GET_CACHE_STATS") {
    loadCache().then((cache) => {
      sendResponse({ count: Object.keys(cache).length });
    });
    return true;
  }

  if (message.type === "CLEAR_CACHE") {
    memoryCache = {};
    chrome.storage.local.remove(CACHE_KEY, () => {
      sendResponse({ ok: true });
    });
    return true;
  }

  return false;
});
