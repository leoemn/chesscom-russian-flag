(() => {
  const DISABLED_ATTR = "data-ru-flag-disabled";
  const REPLACED_CLASS = "ru-flag-replaced";
  const ORIGINAL_TITLE_ATTR = "data-ru-flag-orig-title";

  const GREY_FLAG_SELECTORS = [
    ".country-flags-component.country-116",
    ".country-flags-component.country-ru",
    ".country-flags-component.country-RU",
    ".country-flags-component.country-sanctioned",
    ".country-flags-component.country-xx",
    ".country-flags-component.country-XX",
    ".country-icon.country-116",
    ".country-icon.country-ru",
    ".country-icon.country-sanctioned",
    ".country-icon.country-xx",
    'a[href*="on-the-invasion-of-ukraine"] .country-flags-component',
    'a[href*="on-the-invasion-of-ukraine"] [class*="country-"]',
    '[v-tooltip*="stance on the war"]',
    '[title*="stance on the war"]',
    '[aria-label*="stance on the war"]'
  ].join(", ");

  let isEnabled = true;

  function applyEnabledState(enabled) {
    isEnabled = enabled;
    if (enabled) {
      document.documentElement.removeAttribute(DISABLED_ATTR);
      scanAndReplace(document);
    } else {
      document.documentElement.setAttribute(DISABLED_ATTR, "true");
      restoreTooltips();
    }
  }

  function isGreyFlagElement(el) {
    if (!(el instanceof Element)) return false;

    const className = typeof el.className === "string" ? el.className : "";
    if (
      /\bcountry-(116|ru|RU|sanctioned|xx|XX)\b/.test(className) &&
      /(country-flags|country-icon|flag)/i.test(className)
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
    if (parentLink && /(country-flags|country-icon|flag)/i.test(className)) {
      return true;
    }

    return false;
  }

  function markElement(el) {
    if (!el.classList.contains(REPLACED_CLASS)) {
      el.classList.add(REPLACED_CLASS);
    }

    const currentTitle = el.getAttribute("title");
    if (currentTitle && currentTitle !== "Russia") {
      if (!el.hasAttribute(ORIGINAL_TITLE_ATTR)) {
        el.setAttribute(ORIGINAL_TITLE_ATTR, currentTitle);
      }
      el.setAttribute("title", "Russia");
    } else if (!currentTitle) {
      el.setAttribute("title", "Russia");
    }
  }

  function restoreTooltips() {
    document.querySelectorAll(`.${REPLACED_CLASS}`).forEach((el) => {
      if (el.hasAttribute(ORIGINAL_TITLE_ATTR)) {
        el.setAttribute("title", el.getAttribute(ORIGINAL_TITLE_ATTR));
        el.removeAttribute(ORIGINAL_TITLE_ATTR);
      } else if (el.getAttribute("title") === "Russia") {
        el.removeAttribute("title");
      }
    });
  }

  function scanAndReplace(root) {
    if (!isEnabled || !root) return;

    if (root instanceof Element && isGreyFlagElement(root)) {
      markElement(root);
    }

    if (typeof root.querySelectorAll === "function") {
      const matches = root.querySelectorAll(GREY_FLAG_SELECTORS);
      matches.forEach((el) => markElement(el));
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
            scanAndReplace(node);
          }
        }
      } else if (
        mutation.type === "attributes" &&
        mutation.target.nodeType === Node.ELEMENT_NODE
      ) {
        if (isGreyFlagElement(mutation.target)) {
          markElement(mutation.target);
        }
      }
    }
  });

  function startObserver() {
    if (!document.body) {
      document.addEventListener("DOMContentLoaded", startObserver, { once: true });
      return;
    }

    scanAndReplace(document.body);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "title", "v-tooltip", "aria-label"]
    });
  }

  startObserver();
})();
