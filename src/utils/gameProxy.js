// Store games keep their original site address and open through the in-app
// proxy player (public/search/player.html), which loads the game with the
// Seuss Search Scramjet + Wisp proxy. A game that cannot run through that proxy
// can stay on the Cloudflare Worker relay in cloudflare/game-relay; no Store
// game needs it at present.
export const GAME_RELAY_ORIGIN =
  "https://win11-game-relay.damonrosshutchins.workers.dev";

// Fix obvious typing damage such as "https://https://example.com/".
export const normalizeGameUrl = (url) => {
  if (typeof url !== "string") return url;
  return url.replace(/^(?:https?:\/\/)+(?=https?:\/\/)/i, "");
};

// Turn a game URL into a relay URL. Already-relayed URLs come back unchanged,
// so the helper is safe to run more than once.
export const gameRelayUrl = (url) => {
  if (typeof url !== "string") return url;
  const raw = normalizeGameUrl(url).trim();
  if (!/^https?:\/\//i.test(raw)) return url;
  let target;
  try {
    target = new URL(raw);
  } catch (e) {
    return url;
  }
  if (target.origin === GAME_RELAY_ORIGIN) return raw;
  return (
    GAME_RELAY_ORIGIN +
    "/g/" +
    target.host +
    target.pathname +
    target.search +
    target.hash
  );
};

// Turn a saved relay URL such as
// https://win11-game-relay.damonrosshutchins.workers.dev/g/smashkarts.io/play
// back into the original site URL. Other URLs come back unchanged.
export const gameOriginalUrl = (url) => {
  if (typeof url !== "string") return url;
  const raw = normalizeGameUrl(url).trim();
  let parsed;
  try {
    parsed = new URL(raw);
  } catch (e) {
    return url;
  }
  if (parsed.origin !== GAME_RELAY_ORIGIN) return url;
  const prefix = "/g/";
  if (!parsed.pathname.startsWith(prefix)) return url;
  const rest = parsed.pathname.slice(prefix.length);
  const slash = rest.indexOf("/");
  const host = slash < 0 ? rest : rest.slice(0, slash);
  const path = slash < 0 ? "/" : rest.slice(slash);
  if (!host || host.includes("@")) return url;
  return "https://" + host + path + parsed.search + parsed.hash;
};

// Blender Web needs cross-origin isolation for its WebGPU worker threads. The
// desktop app isolates its own navigations and frames, so Blender opens in its
// normal Store window through the proxy player without a new tab. This helper
// marks the URL that needs that isolation for Store and Browser opens.
export const gameNeedsOwnWindow = (url) => {
  if (typeof url !== "string") return false;
  try {
    const parsed = new URL(normalizeGameUrl(url).trim());
    return (
      parsed.protocol === "https:" &&
      parsed.hostname.toLowerCase() === "developer.puter.com" &&
      /^\/labs\/blender-web(?:\/|$)/i.test(parsed.pathname)
    );
  } catch (e) {
    return false;
  }
};

// Page that loads the original game site through the proxy. It lives in the
// /search/ scope so it shares the Seuss Search service worker and runtime.
export const gamePlayerUrl = (url) => {
  const base = import.meta.env.BASE_URL || "/";
  return (
    base +
    "search/player.html?url=" +
    encodeURIComponent(normalizeGameUrl(url).trim())
  );
};
