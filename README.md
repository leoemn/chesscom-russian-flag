# Flag Restorer for Chess.com (RU / BY)

A lightweight Chrome & Edge extension (Manifest V3) that accurately identifies greyed-out player flags on Chess.com and restores each player's actual national flag (Russia, Belarus, and any other greyed-out country), while leaving genuinely International accounts untouched.

## Features
- **Accurate per-country detection** — uses instant DOM class matching when available, and Chess.com's free public API (`api.chess.com/pub/player/{username}`) to distinguish Russia (`RU`), Belarus (`BY`), other countries, and genuinely International (`XX`) players.
- **Fast & rate-limit friendly** — serial request queue with 30-day local caching in `chrome.storage.local` so repeat visits make zero extra requests.
- **Works across all Chess.com pages** — live games, profiles, leaderboards, clubs, and game analysis.
- **One-click toggle & cache control** — enable/pause anytime or clear cached lookups from the toolbar popup.
- **Privacy-friendly** — no tracking, no analytics, no third-party servers.

## How to Install (Chrome / Edge / Brave)
1. Download the latest `chesscom-flag-restorer-v1.1.0.zip` from the [Releases](https://github.com/leoemn/chesscom-russian-flag/releases) page.
2. Extract (unzip) the downloaded folder somewhere permanent on your computer.
3. Open Chrome and go to `chrome://extensions/` (or `edge://extensions/` in Edge).
4. Turn on **Developer mode** in the top-right corner.
5. Click **Load unpacked** and select the extracted folder (the one containing `manifest.json`).
6. Open [chess.com](https://www.chess.com) — greyed-out flags will now show their accurate national flags.

## Updating from an Older Version
1. Download and extract the new release ZIP, replacing the files in your extension folder.
2. Open `chrome://extensions/` and click the **Reload (↻)** icon on the extension card.
