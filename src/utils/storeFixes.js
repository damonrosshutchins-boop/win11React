import { gameRelayUrl, normalizeGameUrl } from "./gameProxy.js";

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

const isDeadHost = (url) => {
  const host = urlHost(url);
  return (
    host != null && Object.prototype.hasOwnProperty.call(STORE_HOST_FIXES, host)
  );
};

// Point dead store links at a working host, drop dead gallery images and send
// Store games through the Cloudflare relay. Other Store apps stay direct.
export const fixStoreApp = (app) => {
  const data = app && app.data;
  if (!data) return app;

  let url = data.url;
  let gallery = data.gallery;
  let changed = false;

  const host = urlHost(url);
  if (host && typeof STORE_HOST_FIXES[host] === "string") {
    url = STORE_HOST_FIXES[host];
    changed = true;
  }

  const normalized = normalizeGameUrl(url);
  if (normalized !== url) {
    url = normalized;
    changed = true;
  }

  const key = urlKey(url);
  if (key && Object.prototype.hasOwnProperty.call(STORE_URL_FIXES, key)) {
    url = STORE_URL_FIXES[key];
    changed = true;
  }

  // installApp saves a copy with type "app"; the gameRelay marker keeps the
  // game URL on the relay when that saved copy is repaired on the next load.
  const isGame = app.type === "game" || app.gameRelay === true;
  const gameRelay = isGame && data.type === "IFrame";
  if (gameRelay) {
    const relayed = gameRelayUrl(url);
    if (relayed !== url) {
      url = relayed;
      changed = true;
    }
    if (app.gameRelay !== true) changed = true;
  }

  if (Array.isArray(gallery)) {
    const liveGallery = gallery.filter((x) => !isDeadHost(x));
    if (liveGallery.length != gallery.length) {
      gallery = liveGallery;
      changed = true;
    }
  }

  return changed
    ? {
        ...app,
        ...(gameRelay ? { gameRelay: true } : null),
        data: { ...data, url, ...(Array.isArray(gallery) ? { gallery } : null) },
      }
    : app;
};

// Repair apps installed before a Store host moved, so their saved URL stops failing.
export const fixInstalledApps = (installed) => {
  let changed = false;
  const fixed = installed.map((app) => {
    const next = fixStoreApp(app);
    if (next !== app) changed = true;
    return next;
  });
  if (changed) localStorage.setItem("installed", JSON.stringify(fixed));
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
