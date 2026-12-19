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
