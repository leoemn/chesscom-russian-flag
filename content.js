(() => {
  const DISABLED_ATTR = "data-flag-restorer-disabled";
  const RESTORED_ATTR = "data-restored-country";
  const LOOKED_UP_ATTR = "data-flag-checked-user";
  const ORIGINAL_TITLE_ATTR = "data-flag-orig-title";

  // Neutral / non-country pseudo codes on Chess.com that should remain grey
  const NEUTRAL_CODES = new Set([
    "XX", "UNKNOWN", "XE", "XW", "XC", "XG", "XA", "XB", "XP", "EU", "UN"
  ]);

  const GREY_FLAG_SELECTORS = [
    ".country-flags-component.country-116",
    ".country-flags-component.country-ru",
    ".country-flags-component.country-RU",
    ".country-flags-component.country-by",
    ".country-flags-component.country-BY",
    ".country-flags-component.country-sanctioned",
    ".country-flags-component.country-xx",
    ".country-flags-component.country-XX",
    ".country-icon.country-116",
    ".country-icon.country-ru",
    ".country-icon.country-by",
    ".country-icon.country-sanctioned",
    ".country-icon.country-xx",
    'a[href*="on-the-invasion-of-ukraine"] .country-flags-component',
    'a[href*="on-the-invasion-of-ukraine"] [class*="country-"]',
    '[v-tooltip*="stance on the war"]',
    '[title*="stance on the war"]',
    '[aria-label*="stance on the war"]'
  ].join(", ");

  const regionNames =
    typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function"
      ? new Intl.DisplayNames(["en"], { type: "region" })
      : null;

  let isEnabled = true;

  function getCountryName(code) {
    if (code === "RU") return "Russia";
    if (code === "BY") return "Belarus";
    try {
      return regionNames ? regionNames.of(code) || code : code;
    } catch {
      return code;
    }
  }

  function applyEnabledState(enabled) {
    isEnabled = enabled;
    if (enabled) {
      document.documentElement.removeAttribute(DISABLED_ATTR);
      scanAndProcess(document);
    } else {
      document.documentElement.setAttribute(DISABLED_ATTR, "true");
      restoreTooltips();
    }
  }

  function detectExplicitCountryFromClass(el) {
    const cls = typeof el.className === "string" ? el.className : "";
    if (/\bcountry-(116|ru|RU)\b/.test(cls)) return "RU";
    if (/\bcountry-(by|BY)\b/.test(cls)) return "BY";
    return null;
  }

  function isGreyFlagElement(el) {
    if (!(el instanceof Element)) return false;

    const cls = typeof el.className === "string" ? el.className : "";
    if (
      /\bcountry-(116|ru|RU|by|BY|sanctioned|xx|XX)\b/.test(cls) &&
      /(country-flags|country-icon|flag)/i.test(cls)
    ) {
      return true;
    }

    const tooltipText = (
      el.getAttribute("v-tooltip") ||
      el.getAttribute("title") ||
      el.getAttribute("aria-label") ||
      ""
    ).toLowerCase();

    if (tooltipText.includes("stance on the war")) {
      return true;
    }

    const parentLink = el.closest('a[href*="on-the-invasion-of-ukraine"]');
    if (parentLink && /(country-flags|country-icon|flag)/i.test(cls)) {
      return true;
    }

    return false;
  }

  function extractUsernameFromHref(href) {
    if (!href) return null;
    const match = href.match(/\/member\/([^/?#]+)/i);
    return match ? decodeURIComponent(match[1]).trim().toLowerCase() : null;
  }

  function findNearbyUsername(flagEl) {
    // 1. Check nearby structured player containers first
    const containerSelectors = [
      ".user-tagline-component",
      ".player-tagline",
      ".player-component",
      ".user-username-wrapper",
      ".profile-card-info",
      ".v5-header-profile",
      ".chat-message-component",
      ".leaderboard-row",
      "tr",
      "li"
    ];

    for (const sel of containerSelectors) {
      const container = flagEl.closest(sel);
      if (!container) continue;

      const memberLink = container.querySelector('a[href*="/member/"]');
      if (memberLink) {
        const user = extractUsernameFromHref(memberLink.getAttribute("href"));
        if (user) return user;
      }

      const usernameEl = container.querySelector(
        '[data-test-element="user-tagline-username"], .user-username-component, .profile-card-username, .username'
      );
      if (usernameEl) {
        const text = usernameEl.textContent.trim();
        if (text && /^[A-Za-z0-9_-]{2,32}$/.test(text)) {
          return text.toLowerCase();
        }
      }
    }

    // 2. Walk up a few parent levels looking for a /member/ link
    let parent = flagEl.parentElement;
    for (let depth = 0; depth < 4 && parent; depth += 1) {
      const links = parent.querySelectorAll('a[href*="/member/"]');
      if (links.length === 1) {
        const user = extractUsernameFromHref(links[0].getAttribute("href"));
        if (user) return user;
      }
      parent = parent.parentElement;
    }

    // 3. Fallback: if we are on a player's profile page and this flag is in the profile header
    const profileMatch = window.location.pathname.match(/^\/member\/([^/?#]+)/i);
    if (profileMatch && flagEl.closest(".profile-header-component, .profile-card-component, main")) {
      return decodeURIComponent(profileMatch[1]).trim().toLowerCase();
    }

    return null;
  }

  function applyCountryToFlag(el, code) {
    if (!code || NEUTRAL_CODES.has(code)) return;

    const countryName = getCountryName(code);

    if (code === "RU" || code === "BY") {
      el.setAttribute(RESTORED_ATTR, code);
    } else {
      // For any other country that might be greyed out, restore Chess.com's own flag class
      el.setAttribute(RESTORED_ATTR, code);
      el.classList.remove("country-sanctioned", "country-xx", "country-XX");
      el.classList.add(`country-${code.toLowerCase()}`);
    }

    const currentTitle = el.getAttribute("title");
    if (currentTitle && currentTitle !== countryName) {
      if (!el.hasAttribute(ORIGINAL_TITLE_ATTR)) {
        el.setAttribute(ORIGINAL_TITLE_ATTR, currentTitle);
      }
      el.setAttribute("title", countryName);
    } else if (!currentTitle) {
      el.setAttribute("title", countryName);
    }
  }

  function restoreTooltips() {
    document.querySelectorAll(`[${RESTORED_ATTR}]`).forEach((el) => {
      if (el.hasAttribute(ORIGINAL_TITLE_ATTR)) {
        el.setAttribute("title", el.getAttribute(ORIGINAL_TITLE_ATTR));
        el.removeAttribute(ORIGINAL_TITLE_ATTR);
      } else {
        el.removeAttribute("title");
      }
    });
  }

  function processFlagElement(el) {
    if (!isEnabled) return;

    // 1. Instant class-based detection (zero network calls)
    const explicitCode = detectExplicitCountryFromClass(el);
    if (explicitCode) {
      applyCountryToFlag(el, explicitCode);
      return;
    }

    // 2. Generic grey/sanctioned flag -> identify player and query cached public API
    const username = findNearbyUsername(el);
    if (!username) return;

    if (el.getAttribute(LOOKED_UP_ATTR) === username) return;
    el.setAttribute(LOOKED_UP_ATTR, username);

    chrome.runtime.sendMessage(
      { type: "LOOKUP_COUNTRY", username },
      (response) => {
        if (chrome.runtime.lastError || !response || !response.code) return;
        if (!isEnabled || !el.isConnected) return;
        applyCountryToFlag(el, response.code);
      }
    );
  }

  function scanAndProcess(root) {
    if (!isEnabled || !root) return;

    if (root instanceof Element && isGreyFlagElement(root)) {
      processFlagElement(root);
    }

    if (typeof root.querySelectorAll === "function") {
      root.querySelectorAll(GREY_FLAG_SELECTORS).forEach((el) => {
        processFlagElement(el);
      });
    }
  }

  // Load saved preference as early as possible
  chrome.storage.sync.get({ enabled: true }, (result) => {
    applyEnabledState(Boolean(result.enabled));
  });

  // React immediately when toggled from popup
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === "sync" && changes.enabled) {
      applyEnabledState(Boolean(changes.enabled.newValue));
    }
  });

  // Observe dynamic SPA updates on Chess.com
  const observer = new MutationObserver((mutations) => {
    if (!isEnabled) return;

    for (const mutation of mutations) {
      if (mutation.type === "childList") {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            scanAndProcess(node);
          }
        }
      } else if (
        mutation.type === "attributes" &&
        mutation.target.nodeType === Node.ELEMENT_NODE
      ) {
        if (isGreyFlagElement(mutation.target)) {
          processFlagElement(mutation.target);
        }
      }
    }
  });

  function startObserver() {
    if (!document.body) {
      document.addEventListener("DOMContentLoaded", startObserver, { once: true });
      return;
    }

    scanAndProcess(document.body);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "title", "v-tooltip", "aria-label"]
    });
  }

  startObserver();
})();
