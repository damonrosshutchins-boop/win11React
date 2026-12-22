import {
  gameOriginalUrl,
  gameRelayUrl,
  normalizeGameUrl,
} from "./gameProxy.js";
import storedata from "../containers/applications/apps/assets/store.json";
import storeextra from "../containers/applications/apps/assets/store-extra.json";

// Store entries from the upstream catalog that point at retired hosts.
// A string value replaces a dead app URL; null marks a dead host used only by screenshots.
const STORE_HOST_FIXES = {
  "d2yh0uqycmhzn9.cloudfront.net": "https://www.miniplay.com/embed/x-trench-run",
  "d326lupd521z61.cloudfront.net": null,
};

// Store entries whose upstream host is retired or now shows a landing page.
// Keyed by host + path, without the scheme or a trailing slash.
const STORE_URL_FIXES = {
  "egg.l5.ca/games/mbg": "https://marbleblastgold.randomityguy.me/",
  "egg.l5.ca/games/mbp": "https://marbleblast.randomityguy.me/",
  "egg.l5.ca/games/mbu": "https://marbleblastultra.randomityguy.me/",
  "run3.io/popgame/fnaf/fnaf1": "https://idlebreakout-game.github.io/embed/fnaf.html",
  "paper-io.com": "https://www.crazygames.com/embed/paper-io-2",
  "playcanv.as/p/2olkuaxf": "https://playcanv.as/apps/8d2875ff/index.html",
  "s3.amazonaws.com/crazygames-unblocked/game/crazy-pixel-apocalypse":
    "https://www.crazygames.com/embed/crazy-pixel-apocalypse",
  "taiko.bui.pm": "https://taiko.asia/",
};

// Games that cannot run through the in-app proxy player stay on the Cloudflare
// Worker relay. No Store game needs the relay now that Smash Karts and its
// Photon WebSocket run through the proxy player. Keyed by host + path, without
// the scheme or a trailing slash.
const RELAY_GAME_KEYS = new Set();

// Games that do not open through the Store proxy player. The proxy refuses to
// fetch a URL on its own origin, so a game hosted on the same GitHub Pages site
// fails through the player; Global-Strike allows framing and runs directly in
// its own frame page. gilla cannot be framed directly in every browser, so its
// frame page (search/gilla.html) embeds it directly where credentialless
// iframes are supported and offers a new-tab button in Firefox and Safari.
// Keyed by host + path, without the scheme or a trailing slash.
const DIRECT_GAME_KEYS = new Set([
  "damonrosshutchins-boop.github.io/global-strike",
  "gilla.portal-network.com",
]);

const urlKey = (url) => {
  try {
    const parsed = new URL(normalizeGameUrl(url).trim());
    return (parsed.host + parsed.pathname.replace(/\/+$/, "") + parsed.search).toLowerCase();
  } catch (e) {
    return null;
  }
};

const urlHost = (url) => {
  try {
    return new URL(url).hostname;
  } catch (e) {
    return null;
  }
};

// The Store entry for Fortnite is the renamed Retrora game. Installed copies
// made before the rename keep the old name, icon and landing URL, so upgrade
// them (and the desktop/taskbar name lists) to the Fortnite identity.
const FORTNITE_APP =
  (storeextra || []).find(
    (app) =>
      app &&
      app.name === "Fortnite" &&
      app.type === "game" &&
      app.data &&
      urlHost(app.data.url) === "retrora.org",
  ) || null;

const isLegacyRetrora = (app) => {
  if (!FORTNITE_APP || !app || app.name === FORTNITE_APP.name) return false;
  const host = urlHost(app.data && app.data.url);
  return (
    app.name === "Retrora" ||
    String(app.icon || "").includes("retrora.org") ||
    host === "retrora.org" ||
    host === "www.retrora.org"
  );
};

// Desktop, taskbar, pinned and recent lists store app names, not objects, so
// they need the same rename when an installed Retrora copy is migrated.
const renameStoredList = (key) => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return;
    const list = JSON.parse(raw);
    if (!Array.isArray(list) || !list.includes("Retrora")) return;
    const next = [];
    for (const name of list) {
      const value = name === "Retrora" ? FORTNITE_APP.name : name;
      if (!next.includes(value)) next.push(value);
    }
    localStorage.setItem(key, JSON.stringify(next));
  } catch (e) {}
};

const isDeadHost = (url) => {
  const host = urlHost(url);
  return (
    host != null && Object.prototype.hasOwnProperty.call(STORE_HOST_FIXES, host)
  );
};

// Repair a Store app URL: undo old relay URLs, normalize it and apply the
// dead-host fixes. The result is always the app's own site address.
const fixUrl = (url) => {
  let next = gameOriginalUrl(url);
  const normalized = normalizeGameUrl(next);
  if (normalized !== next) next = normalized;

  const host = urlHost(next);
  if (host && typeof STORE_HOST_FIXES[host] === "string") {
    next = STORE_HOST_FIXES[host];
  }

  const key = urlKey(next);
  if (key && Object.prototype.hasOwnProperty.call(STORE_URL_FIXES, key)) {
    next = STORE_URL_FIXES[key];
  }
  return next;
};

// Addresses of every known Store game, so a game installed before the proxy
// marker existed is still recognised as a game and opened through the player.
const GAME_URL_KEYS = new Set();
const learnGames = (apps) => {
  for (const app of apps || []) {
    if (!app || app.type !== "game" || !app.data || app.data.type !== "IFrame")
      continue;
    const key = urlKey(fixUrl(app.data.url));
    if (key) GAME_URL_KEYS.add(key);
  }
};
learnGames(storedata.concat(storeextra));

// Add the fetched Store catalog's games to the known game addresses, so games
// installed before the proxy marker existed are upgraded when the Store loads.
export const learnStoreGames = (apps) => learnGames(apps);

// Point dead store links at a working host, drop dead gallery images and mark
// Store games for the proxy player (or the relay for the few exceptions).
// Direct games and other Store apps stay on their own URL.
export const fixStoreApp = (app) => {
  const data = app && app.data;
  if (!data) return app;

  const original = fixUrl(data.url);
  let url = original;
  let gallery = data.gallery;
  let changed = url !== data.url;

  // installApp saves a copy with type "app", so the gameProxy/gameRelay marker
  // keeps a saved game on its player, and a known game address upgrades games
  // installed before the marker existed.
  const isGame =
    app.type === "game" ||
    app.gameProxy === true ||
    app.gameRelay === true ||
    (data.type === "IFrame" && GAME_URL_KEYS.has(urlKey(original)));
  const directGame =
    isGame &&
    data.type === "IFrame" &&
    DIRECT_GAME_KEYS.has(urlKey(original));
  const gameProxy = isGame && data.type === "IFrame" && !directGame;
  const relayGame = gameProxy && RELAY_GAME_KEYS.has(urlKey(original));
  if (relayGame) {
    url = gameRelayUrl(original);
    if (url !== original) changed = true;
  }
  const wanted = relayGame ? "gameRelay" : gameProxy ? "gameProxy" : null;
  const other = relayGame ? "gameProxy" : "gameRelay";
  if (wanted && (app[wanted] !== true || other in app)) changed = true;
  if (directGame && ("gameProxy" in app || "gameRelay" in app)) changed = true;

  if (Array.isArray(gallery)) {
    const liveGallery = gallery.filter((x) => !isDeadHost(x));
    if (liveGallery.length != gallery.length) {
      gallery = liveGallery;
      changed = true;
    }
  }

  if (!changed) return app;

  const next = { ...app };
  delete next.gameRelay;
  delete next.gameProxy;
  if (wanted) next[wanted] = true;
  next.data = { ...data, url, ...(Array.isArray(gallery) ? { gallery } : null) };
  return next;
};

// Repair apps installed before a Store host moved or before games used the
// proxy player, so saved games keep working and point at their own site.
export const fixInstalledApps = (installed) => {
  let changed = false;
  let renamed = false;
  const fixed = installed.map((app) => {
    let next = fixStoreApp(app);
    if (isLegacyRetrora(next)) {
      renamed = true;
      next = {
        ...next,
        name: FORTNITE_APP.name,
        icon: FORTNITE_APP.icon,
        gameProxy: next.data && next.data.type === "IFrame" ? true : next.gameProxy,
        data: {
          ...next.data,
          url: FORTNITE_APP.data.url,
          desc: FORTNITE_APP.data.desc,
          feat: FORTNITE_APP.data.feat,
        },
      };
      delete next.gameRelay;
    }
    if (next !== app) changed = true;
    return next;
  });
  if (changed) localStorage.setItem("installed", JSON.stringify(fixed));
  if (renamed)
    for (const key of ["desktop", "taskbar", "pinned", "recent"])
      renameStoredList(key);
  return fixed;
};

const storeUrlKey = (url) => {
  if (!url) return "";
  return String(url)
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/+$/, "");
};

// Append local Store entries that the fetched catalog does not contain yet.
export const mergeStoreApps = (remoteApps, localApps) => {
  const seen = new Set(
    remoteApps.map((a) => storeUrlKey(a && a.data && a.data.url)),
  );
  const extra = localApps.filter(
    (a) => a && a.data && !seen.has(storeUrlKey(a.data.url)),
  );
  return remoteApps.concat(extra);
};
