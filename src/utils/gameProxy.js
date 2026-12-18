// Store games open through the Cloudflare Worker relay in
// cloudflare/game-relay instead of the game host. The relay rewrites the game
// page and keeps its traffic on win11-game-relay.damonrosshutchins.workers.dev.
export const GAME_RELAY_ORIGIN =
  "https://win11-game-relay.damonrosshutchins.workers.dev";

// Fix obvious typing damage such as "https://https://example.com/".
export const normalizeGameUrl = (url) => {
  if (typeof url !== "string") return url;
  return url.replace(/^(?:https?:\/\/)+(?=https?:\/\/)/i, "");
};

export const isGameRelayUrl = (url) =>
  typeof url === "string" && url.startsWith(GAME_RELAY_ORIGIN + "/g/");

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
