// Corrections to a proxied request's destination before it is sent.
//
// Eggs for Bart is served from raw.githack, but its page sets its asset base
// to jsDelivr. jsDelivr refuses cold files from that repository with "Package
// size exceeded the configured limit of 50 MB", so its split game files fail
// to load. The same repository files are on raw.githack, so send jsDelivr
// requests for that repository to the matching raw.githack path instead.
export function routeTarget(remote) {
  if (!remote || String(remote.hostname || "").toLowerCase() !== "cdn.jsdelivr.net") return remote;
  const match = /^\/gh\/(Vanta-git\/egg-fior-bart)@([^/]+)(\/.*)?$/i.exec(String(remote.pathname || ""));
  if (!match) return remote;
  try {
    const next = new URL(remote.href);
    next.hostname = "raw.githack.com";
    next.pathname = "/" + match[1] + "/" + match[2] + (match[3] || "/");
    return next;
  } catch {
    return remote;
  }
}

// Wisp relays commonly allow only web ports (80, 443, 8080, 8443) and close
// other TCP streams. Smash Karts talks to Photon Realtime on wss ports 19093
// and 9093, which FreeWisp refuses. Photon also serves the same WebSocket
// endpoints on port 443, so connect Photon hosts there instead.
const PHOTON_HOST = /(?:^|\.)(?:photonengine\.io|exitgames\.com|photonindustries\.io)$/i;
const PHOTON_PORTS = new Set(["9093", "19093", "4530", "4531", "4532", "4533"]);
export function socketTarget(url) {
  let parsed;
  try { parsed = new URL(typeof url === "string" ? url : url.href); } catch { return url; }
  if (parsed.protocol !== "wss:" || !PHOTON_PORTS.has(parsed.port)) return url;
  if (!PHOTON_HOST.test(parsed.hostname)) return url;
  parsed.port = "443";
  return typeof url === "string" ? parsed.href : parsed;
}

// Blender Web at Puter Labs creates WebGPU worker threads with shared WebAssembly
// memory. Browsers allow that only on a cross-origin isolated page, so the proxy
// player adds COOP/COEP headers for this page when it runs as its own window.
const ISOLATED_HOST = "developer.puter.com";
const ISOLATED_PATH = /^\/labs\/blender-web(?:\/|$)/i;
export function needsIsolation(url) {
  try {
    const parsed = new URL(typeof url === "string" ? url : url.href);
    return parsed.protocol === "https:" &&
      parsed.hostname.toLowerCase() === ISOLATED_HOST &&
      ISOLATED_PATH.test(parsed.pathname);
  } catch {
    return false;
  }
}
