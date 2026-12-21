// Corrections to a proxied request's destination before it is sent.
//
// jsDelivr refuses GitHub repositories larger than 50 MB with "Package size
// exceeded the configured limit of 50 MB", and it blocks some users outright
// (for example genizy), so every game asset from those repos returned HTTP 403.
// Raw.githack serves the same files without that limit, with correct MIME types
// and range support. Send jsDelivr /gh/ requests for those repositories to the
// matching raw.githack path. The list holds the GN-Math asset repos found over
// the limit or blocked; branch overrides are the default branches that differ
// from main. Do not add a repository only because its directory URL returns 403:
// jsDelivr still serves its individual files, while raw.githack answers some of
// them with a 301 to raw.githubusercontent.com, which is very slow through the
// relay (the waycrosspublicmedia FNF mods work this way).
const JSDELIVR_OVER_LIMIT = new Set((
  "67-factory/oneshotthing 67-factory/web-ports angrybirds-s4uk/angrybirdschrome-source-html5 " +
  "blazerida/fnaf bubblfan/biologyexams bubblfan/brainrot bubblfan/cg-rip bubblfan/escape-road-3 " +
  "bubblfan/ice-dodo bubblfan/quake3 bubblfan/sprunki bubblfan/survivor bubblfan/vex bubblfan/web-port " +
  "bubbls/dosbox bubbls/escape-road bubbls/fnf-mods bubbls/ports bubbls/tanuki-sunset bubbls/ugs-assets " +
  "bubbls/webmonkeyball bubbls/youtube-playables camzzz-vrgt/chain-chillas-web " +
  "camzzz-vrgt/gamble-with-your-friends-web camzzz-vrgt/the-one-fish-web clever-portal/endacopia " +
  "clever-portal/useless degloved-net/s.p.l.i.t degloved-net/stardew-wasm entraptadoeztechnology/fridayfunk " +
  "faralong/all faralong/test fireplayz132/fnf_bob.s_onslaught " +
  "fork-so-the-site-i-take-wont-be-deleted/bulbasaurchat.github.io genizy/fancade genizy/google-class " +
  "genizy/ice-dodo genizy/ovo-3-dimension genizymath/fnfm " +
  "giorgirick2-gif/game-webports-onawebsite greeniyt/y insayneboko/fih-port " +
  "jmhq20120212-cmd/gangbeast-webport larpinguser/fa72c1decf204689a638fe1ed96acaed " +
  "larpinguser/helloworldscriptbasicfunctioncsharpiscool larpinguser/pikuniku larpinguser/q8j " +
  "larpinguser/ravenfield loseless02/traffic-racer mll-enh/die mll-enh/diesmosfilehost " +
  "new25said/new25said.github.io paracks342/endroll pixelsuft/hl reeyuki/inscryptionwebport " +
  "reeyuki/plagueincevolved samtheskeleton/fnf-mods-v2 slqntdevss/kindergarten3port " +
  "slqntdevss/shiftatmidnightport somerandomfella/portsandrips stinkalistic/junk stinkalistic/ugs " +
  "taskmaster773/google-class thirstygithub/mcsmw wasm-rip/helltaker-web " +
  "web-dashers/web-dashers.github.io web-ports/20-minutes web-ports/adgac web-ports/baldi-mods " +
  "web-ports/buster-jam web-ports/celeste web-ports/christmas-massacre web-ports/clover-pit " +
  "web-ports/cruelty-squad web-ports/cuphead web-ports/daddygame web-ports/duck-8 web-ports/fish " +
  "web-ports/flying-gorilla web-ports/fnac web-ports/fnaf-into-the-pit web-ports/fnaf-world-refreshed " +
  "web-ports/garten-of-banban web-ports/gash web-ports/gorilla-tag web-ports/granny " +
  "web-ports/hollow-knight-silksong web-ports/in-stars-and-time web-ports/iron-lung web-ports/jsab " +
  "web-ports/la-madriguera web-ports/lethal-ape web-ports/look-outside web-ports/milk-bag-games " +
  "web-ports/mindwave web-ports/miside web-ports/needy-streamer-overload web-ports/peaks-of-yore " +
  "web-ports/pet-the-cat web-ports/power-hover web-ports/raldi web-ports/roam0120 " +
  "web-ports/saihate-station web-ports/sally-face web-ports/scoutdingo web-ports/slendytubbies " +
  "web-ports/slime-ranchers web-ports/soft-and-wet web-ports/spaceflight-simulator web-ports/srb2 " +
  "web-ports/sugary-spire-pizzano web-ports/tabs web-ports/the-joy-of-creation-story-mode " +
  "web-ports/untitled-goose-game gn-math/assets wnasmile/lamar yksoft1/yksoft1.github.io ytsodacan/tf2-build"
).split(/\s+/));
const JSDELIVR_DEFAULT_BRANCH = {
  "bubblfan/quake3": "master",
  "bubbls/tanuki-sunset": "master",
  "degloved-net/stardew-wasm": "master",
  "paracks342/endroll": "master",
  "somerandomfella/portsandrips": "master",
  "web-ports/hollow-knight-silksong": "master",
  "yksoft1/yksoft1.github.io": "master"
};

// Eggs for Bart is served from raw.githack, but its page sets its asset base
// to jsDelivr. jsDelivr serves that repository now, and its split game parts
// load much faster from jsDelivr than from raw.githack, which redirects the
// big parts to raw.githubusercontent.com (a very slow path through the free
// relay). Keep those requests on jsDelivr. If jsDelivr refuses a cold file with
// 403 ("Package size exceeded the configured limit of 50 MB"), the transport's
// jsdelivrFallback below sends that request to raw.githack instead.
export function routeTarget(remote) {
  if (!remote) return remote;
  const host = String(remote.hostname || "").toLowerCase();
  if (host !== "cdn.jsdelivr.net" && host !== "gcore.jsdelivr.net") return remote;
  const path = String(remote.pathname || "");
  const match = /^\/gh\/([^/]+)\/([^/@]+)(?:@([^/]+))?(\/.*)?$/i.exec(path);
  if (!match) return remote;
  const repo = match[1] + "/" + match[2];
  const repoKey = repo.toLowerCase();
  try {
    const next = new URL(remote.href);
    if (!JSDELIVR_OVER_LIMIT.has(repoKey)) return remote;
    let ref = match[3] || "";
    if (!ref || ref === "latest") ref = JSDELIVR_DEFAULT_BRANCH[repoKey] || "main";
    let rest = match[4] || "/";
    if (!rest.startsWith("/")) rest = "/" + rest;
    next.hostname = "raw.githack.com";
    next.pathname = "/" + repo + "/" + ref + rest;
    return next;
  } catch {
    return remote;
  }
}

// Fallback for a jsDelivr /gh/ URL that returned 403 (a repository over the
// 50 MB package limit, an unknown blocked user, or a cold file refused after
// the static list above). branchOverride is used only when the URL has no ref
// or @latest, so a retry can try master.
export function jsdelivrFallback(remote, branchOverride) {
  if (!remote) return null;
  const host = String(remote.hostname || "").toLowerCase();
  if (host !== "cdn.jsdelivr.net" && host !== "gcore.jsdelivr.net") return null;
  const path = String(remote.pathname || "");
  const match = /^\/gh\/([^/]+)\/([^/@]+)(?:@([^/]+))?(\/.*)?$/i.exec(path);
  if (!match) return null;
  const repo = match[1] + "/" + match[2];
  const repoKey = repo.toLowerCase();
  let ref = match[3] || "";
  if (!ref || ref === "latest") {
    ref = branchOverride || JSDELIVR_DEFAULT_BRANCH[repoKey] || "main";
  }
  let rest = match[4] || "/";
  if (!rest.startsWith("/")) rest = "/" + rest;
  try {
    const next = new URL(remote.href);
    next.hostname = "raw.githack.com";
    next.pathname = "/" + repo + "/" + ref + rest;
    return next;
  } catch {
    return null;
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
// memory. Browsers allow that only on a cross-origin isolated page, so the
// desktop app and search service worker add COOP/COEP headers around its frame.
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
