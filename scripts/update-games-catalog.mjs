// Build public/search/games-catalog.js from the Ultimate Catalog of Web Game
// Ports README, the DuckMath game catalog
// (gabadagabadgoo/duckmath.github.io), and every playable game in the GN-Math
// catalog (gn-math.dev/games.html). Only entries with playable links are kept.
//
// Usage:
//   node scripts/update-games-catalog.mjs [Ultimate Catalog README path or URL]
//
// The combined catalog is filtered before it reaches the site:
//   - no adult/NSFW, furry, or femboy entries;
//   - no links hosted on a Cloudflare Worker test domain (no workers.dev);
//   - no duplicate play URLs;
//   - every play link is checked live (including GitHub Pages soft 404s and
//     parked-domain lander shells), and dead links are removed unless a
//     working GN-Math mirror exists for the same exact game.
//
// GN-Math links are rewritten to direct game HTML on gn-math.github.io/html/
// (the gn-math.dev wrapper loads too slowly through the Wisp relay, and the old
// gn-math.github.io/web-port/ pages return GitHub Pages 404s). Old web-port
// links whose games moved are matched to the current GN-Math list by name.
// Every allowed game in the GN-Math catalog is also added as its own "GN-Math"
// entry, using the same blocked-name, Worker-host, duplicate and live-link
// filters as the other catalogs. GN-Math entries tagged as tools (soundboard,
// code editor, chat bot, comments board, standalone emulators) are not games
// and are skipped.
//
// DuckMath's backup_classes.json holds old maddox05.github.io links that no
// longer serve files. DuckMath now hosts most of those games on the
// classroomlesson.github.io/basic-ruffle-player mirror, so this generator
// rewrites the old base to that mirror (the Wisp relay cannot reach
// db.duckmath.org). A small map points retired or slow links at their live
// pages, including the Scratch embeds behind the two TurboWarp projects, and
// eggshock.net is skipped because the site no longer serves a game.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_SOURCE =
  "https://raw.githubusercontent.com/Carter54git/Ultimate-Catalog-Of-Web-Game-Ports/main/README.md";
const DUCKMATH_README_URL =
  "https://raw.githubusercontent.com/gabadagabadgoo/duckmath.github.io/main/README.md";
const DUCKMATH_GAMES_URL =
  "https://raw.githubusercontent.com/gabadagabadgoo/duckmath.github.io/main/backup_classes.json";
const DUCKMATH_OLD_BASE = "https://maddox05.github.io/basic-ruffle-player";
const DUCKMATH_NEW_BASE = "https://classroomlesson.github.io/basic-ruffle-player";
const DUCKMATH_LINK_REWRITES = new Map([
  [
    "https://maddox05.github.io/basic-ruffle-player/html/io_pinball/gabe.html",
    "https://classroomlesson.github.io/basic-ruffle-player/html/io_pinball/index.html",
  ],
  [
    "https://wellsousaaa.github.io/Five-Nights-at-Freddys-Web/",
    "https://unblocked-games.s3.amazonaws.com/fnaf.html",
  ],
  [
    "https://turbowarp.org/404950182/embed",
    "https://scratch.mit.edu/projects/404950182/embed",
  ],
  [
    "https://turbowarp.org/10128407/embed",
    "https://scratch.mit.edu/projects/10128407/embed",
  ],
]);
const DUCKMATH_DEAD_HOSTS = new Set(["eggshock.net", "www.eggshock.net"]);
const GN_MATH_CATALOG_URL = "https://gn-math.dev/games.html";
const GN_MATH_HTML_BASE = "https://gn-math.github.io/html/";
// Current GN-Math titles that differ slightly from retired catalog names.
const GN_MATH_NAME_ALIASES = new Map([
  ["deadseat", "the deadseat"],
  ["feed grow fish", "feed and grow fish"],
]);
const LINK_CHECK_CONCURRENCY = 24;
const LINK_CHECK_TIMEOUT_MS = 15000;
const LINK_CHECK_HEAD_LIMIT = 4500;
const CATALOG_FETCH_TIMEOUT_MS = 30000;
const LINK_CHECK_HEADERS = {
  "user-agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
  accept: "text/html,application/xhtml+xml,*/*;q=0.8",
};
const OUT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../public/search/games-catalog.js",
);

// Keep this list strict. The user asked for zero NSFW, furry, or femboy games,
// including the named entries and any others in either catalog.
const BLOCKED = [
  /\bnsfw\b/i,
  /\bporn/i,
  /\bhentai\b/i,
  /\beroge\b/i,
  /\bfemboy\b/i,
  /\bfurry\b/i,
  /\bprotogen\b/i,
  /\byiff\b/i,
  /\bsex\s+with\b/i,
  /\bsex\s+simulator\b/i,
  /\bdoki[\s-]+doki(?:\s+literature\s+club)?\b/i,
  /\bmy[\s-]+dictator[\s-]+stalin\b/i,
  /\bstalin-yuri\b/i,
  /\bmy[\s-]+femboy[\s-]+roommate\b/i,
  /\bmfr-webport\b/i,
  /\bcute-orange-cat\/mfr\b/i,
  /\bmy[\s-]+furry[\s-]+protogen\b/i,
  /\bmy-furry-protogen\b/i,
  /\bmy[\s-]+talking[\s-]+baby[\s-]+hippo\b/i,
  /\bgn-math\.dev\/\?id=840\b/i,
  /\bgn-math\.github\.io\/html\/840(?:-fix\d*)?\.html\b/i,
  /\bmyulk\b/i,
  /\bswhport\b/i,
  /\bemeraldgreenr\b/i,
  /\batreyu802\b/i,
  /\bmachosallad\/myulk\b/i,
  /\bhitler\b/i,
  /\bepstein\b/i,
  /\bbat\s+to\s+bed\b/i,
  /\bbeat\s+banger\b/i,
  /\bchasing\s+tails\b/i,
  /\bgenital\s+jousting\b/i,
  /\bajtabjs\/bbport\b/i,
  /\bgays-studio\/(?:battobed|mfr|chasingtails)/i,
  /\bclass\s+of\s+['’]?09\b/i,
  /\bclass-of-09\b/i,
  /\bfear\s*(?:&|and)\s*hunger\b/i,
  /\btsukihime\b/i,
  /\bkagetsu\s+tohya\b/i,
  /\bkagetstream\b/i,
  /\bpenthouse\s+paradise\b/i,
  /\bduke-penthouse\b/i,
  /\bwebfishing\b/i,
  /\bweb-fishing\b/i,
  /\byandere\s+simulator\b/i,
];

const isBlocked = (text) => BLOCKED.some((pattern) => pattern.test(text));

function parseCatalog(markdown) {
  const rows = [];
  let letter = "";
  for (const line of markdown.split(/\r?\n/)) {
    const heading = line.match(/^##\s+([A-Z#])\s+<sub>·\s*(\d+)<\/sub>/);
    if (heading) {
      letter = heading[1];
      continue;
    }
    if (!line.trimStart().startsWith("|")) continue;
    const cells = line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());
    if (cells.length !== 3) continue;
    if (/^:?-{2,}:?$/.test(cells[0]) || cells[0].toLowerCase() === "game") continue;

    const name = cells[0].replace(/⭐/g, "").replace(/\s+/g, " ").trim();
    const play = cells[1].match(/\((https?:\/\/[^)\s]+)\)/);
    const source = cells[2].match(/\((https?:\/\/[^)\s]+)\)/);
    if (!name) continue;
    rows.push({
      name,
      letter: /^[A-Z#]$/.test(letter) ? letter : "#",
      play: play ? play[1].trim() : "",
      source: source ? source[1].trim() : "",
    });
  }
  return rows;
}

function parseDuckMathNames(markdown) {
  const names = new Map();
  const list = markdown.match(/<!--\s*GAMES_LIST_START\s*-->([\s\S]*?)<!--\s*GAMES_LIST_END\s*-->/);
  if (!list) return names;
  for (const line of list[1].split(/\r?\n/)) {
    const item = line.match(/^-\s+\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/);
    if (!item) continue;
    let slug = "";
    try {
      slug = (new URL(item[2]).searchParams.get("title") || "").trim();
    } catch {
      continue;
    }
    if (!slug) continue;
    const display = item[1].replace(/\s+Unblocked\s*$/i, "").replace(/\s+/g, " ").trim();
    if (display) names.set(slug.toLowerCase(), display);
  }
  return names;
}

function normalizeDuckMathLink(rawLink) {
  const link = String(rawLink || "").trim();
  if (DUCKMATH_LINK_REWRITES.has(link)) return DUCKMATH_LINK_REWRITES.get(link);
  if (link.startsWith(`${DUCKMATH_OLD_BASE}/`)) {
    return `${DUCKMATH_NEW_BASE}${link.slice(DUCKMATH_OLD_BASE.length)}`;
  }
  return link;
}

function letterFor(name) {
  const first = String(name).trim().charAt(0).toUpperCase();
  return /^[A-Z]$/.test(first) ? first : "#";
}

function isWorkerHost(url) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === "workers.dev" || host.endsWith(".workers.dev");
  } catch {
    return true;
  }
}

function validateDuckMathCatalog(names, backup) {
  if (!Array.isArray(backup)) throw new Error("DuckMath game list is not an array.");
  const backupTitles = backup
    .map((row) => String(row?.title || "").trim().toLowerCase())
    .filter(Boolean);
  const backupSet = new Set(backupTitles);
  const missingLinks = [...names.keys()].filter((key) => !backupSet.has(key));
  const missingNames = [...backupSet].filter((key) => !names.has(key));
  const duplicateTitles = backupTitles.filter((key, index) => backupTitles.indexOf(key) !== index);
  if (missingLinks.length || missingNames.length || duplicateTitles.length) {
    throw new Error(
      "DuckMath README and backup_classes.json do not match. " +
        `No link: [${missingLinks.join(", ")}]. ` +
        `No README title: [${missingNames.join(", ")}]. ` +
        `Duplicate backup titles: [${duplicateTitles.join(", ")}].`,
    );
  }
}

function collectGnMathGames(gnCatalog, seen) {
  const stats = {
    rows: 0,
    added: 0,
    blocked: [],
    skippedHost: [],
    skippedDupe: [],
  };
  const games = [];
  for (const zone of gnCatalog.games) {
    stats.rows++;
    if (zone.blocked) {
      stats.blocked.push(zone.name);
      continue;
    }
    if (isWorkerHost(zone.url)) {
      stats.skippedHost.push(zone.name);
      continue;
    }
    if (seen.has(zone.url)) {
      stats.skippedDupe.push(zone.name);
      continue;
    }
    seen.add(zone.url);
    games.push({
      name: zone.name,
      url: zone.url,
      letter: letterFor(zone.name),
      source: "GN-Math",
    });
    stats.added++;
  }
  return { games, stats };
}

function collectDuckMathGames(backup, names, seen) {
  const stats = {
    rows: 0,
    added: 0,
    blocked: [],
    skippedHost: [],
    skippedUnavailable: [],
    skippedDupe: [],
    skippedInvalid: [],
  };
  const games = [];
  for (const row of backup) {
    stats.rows++;
    const rawTitle = String(row?.title || "").trim();
    const name = names.get(rawTitle.toLowerCase()) || rawTitle.replace(/-/g, " ").trim();
    if (!name) continue;
    const rawUrl = normalizeDuckMathLink(row?.link);
    const blockedText = [name, rawTitle, rawUrl, row?.desc, row?.categories, row?.top_message]
      .filter(Boolean)
      .join(" ");
    if (isBlocked(blockedText)) {
      stats.blocked.push(name);
      continue;
    }
    let href;
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error("bad protocol");
      href = parsed.href;
      if (DUCKMATH_DEAD_HOSTS.has(parsed.hostname.toLowerCase())) {
        stats.skippedUnavailable.push(name);
        continue;
      }
    } catch {
      stats.skippedInvalid.push(name);
      continue;
    }
    if (isWorkerHost(href)) {
      stats.skippedHost.push(name);
      continue;
    }
    if (seen.has(href)) {
      stats.skippedDupe.push(name);
      continue;
    }
    seen.add(href);
    games.push({ name, url: href, letter: letterFor(name), source: "DuckMath" });
    stats.added++;
  }
  return { games, stats };
}

async function fetchText(url, label) {
  const response = await fetch(url, {
    headers: { "user-agent": LINK_CHECK_HEADERS["user-agent"] },
    signal: AbortSignal.timeout(CATALOG_FETCH_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Could not fetch ${label}: HTTP ${response.status}`);
  return response.text();
}

async function fetchJson(url, label) {
  const response = await fetch(url, {
    headers: { "user-agent": LINK_CHECK_HEADERS["user-agent"] },
    signal: AbortSignal.timeout(CATALOG_FETCH_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Could not fetch ${label}: HTTP ${response.status}`);
  return response.json();
}

function normalizeGameName(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Stricter variant for GN-Math replacement matching: keep parenthetical
// qualifiers so a card cannot silently change into a different game version.
function normalizeExactName(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function extractJsonArray(text, start) {
  const open = text.indexOf("[", start);
  if (open === -1) throw new Error("Could not find the GN-Math game array.");
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = open; i < text.length; i++) {
    const char = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "[") depth++;
    else if (char === "]") {
      depth--;
      if (depth === 0) return JSON.parse(text.slice(open, i + 1));
    }
  }
  throw new Error("The GN-Math game array is not closed.");
}

async function fetchGnMathCatalog() {
  const html = await fetchText(GN_MATH_CATALOG_URL, "GN-Math game list");
  const marker = "window.__gnSearchZones=";
  const markerAt = html.indexOf(marker);
  if (markerAt === -1) throw new Error("Could not find the GN-Math game list in games.html.");
  const zones = extractJsonArray(html, markerAt + marker.length);
  const byId = new Map();
  const byName = new Map();
  const blockedUrls = new Set();
  const toolUrls = new Set();
  const toolNames = [];
  const games = [];
  for (const zone of zones) {
    if (!zone || !Number.isInteger(zone.id) || zone.id < 0) continue;
    const match = String(zone.url || "").match(/^\{HTML_URL\}\/(.+)$/);
    if (!match) continue;
    const file = match[1];
    const name = String(zone.name || "").replace(/\s+/g, " ").trim();
    const url = `${GN_MATH_HTML_BASE}${file}`;
    const tags = Array.isArray(zone.special) ? zone.special.map((tag) => String(tag).toLowerCase()) : [];
    if (tags.includes("tools")) {
      toolUrls.add(url);
      if (name) toolNames.push(name);
      continue;
    }
    const author = String(zone.author || "");
    const authorLink = String(zone.authorLink || "");
    const blocked = isBlocked([name, url, author, authorLink].filter(Boolean).join(" "));
    if (blocked) blockedUrls.add(url);
    if (name) games.push({ id: zone.id, name, url, author, authorLink, blocked });
    if (blocked) continue;
    byId.set(zone.id, file);
    const key = normalizeExactName(name);
    if (key && !byName.has(key)) byName.set(key, file);
  }
  if (!byId.size) throw new Error("The GN-Math game list is empty.");
  return { byId, byName, blockedUrls, toolUrls, toolNames, games };
}

function gnMathDevId(href) {
  try {
    const url = new URL(href);
    if (url.protocol !== "https:" || url.hostname.toLowerCase() !== "gn-math.dev") return null;
    if (url.pathname !== "/" && url.pathname !== "/games.html") return null;
    const id = url.searchParams.get("id");
    if (!id || !/^\d+$/.test(id)) return null;
    return Number(id);
  } catch {
    return null;
  }
}

async function readResponseHead(response, limit) {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (total < limit) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(Buffer.from(value));
      total += value.byteLength;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function checkLink(url) {
  try {
    const response = await fetch(url, {
      redirect: "follow",
      headers: LINK_CHECK_HEADERS,
      signal: AbortSignal.timeout(LINK_CHECK_TIMEOUT_MS),
    });
    const status = response.status;
    const text = await readResponseHead(response, LINK_CHECK_HEAD_LIMIT);
    let finalUrl = url;
    try { finalUrl = response.url || url; } catch {}
    const low = text.toLowerCase();
    const ghp =
      low.includes("there isn't a github pages site here") ||
      (low.includes("github pages") &&
        (low.includes("site not found") || low.includes("page not found")));
    const titleMatch = text.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim().slice(0, 100) : "";
    const lowTitle = title.toLowerCase();
    const soft404 =
      ghp ||
      (text.length < 4000 && (lowTitle.includes("404") || lowTitle.includes("not found")));
    let finalHost = "";
    let finalPath = "";
    try {
      const parsedFinal = new URL(finalUrl);
      finalHost = parsedFinal.hostname.toLowerCase();
      finalPath = parsedFinal.pathname;
    } catch {}
    const parkingShell =
      /window\.location(?:\.href)?\s*=\s*["']\/lander\b|location\.(?:replace|assign)\(\s*["']\/lander\b/i.test(text) ||
      (text.length < 800 &&
        /domain (?:is )?for sale|buy this domain|parked domain|this domain has expired/i.test(low));
    if (status >= 400) return { ok: false, reason: `HTTP ${status}` };
    if (soft404) return { ok: false, reason: title ? `soft 404 (${title})` : "soft 404" };
    if (/^\/lander(?:\/|$)/i.test(finalPath) || parkingShell) {
      return { ok: false, reason: "parked domain" };
    }
    if (finalHost === "safebrowse.io" || finalHost.endsWith(".safebrowse.io")) {
      return { ok: false, reason: "blocked redirect" };
    }
    return { ok: true, status };
  } catch (error) {
    const reason =
      error?.name === "TimeoutError"
        ? "timeout"
        : error?.cause?.code || error?.cause?.message || error?.message || String(error);
    return { ok: false, reason: String(reason).slice(0, 120) };
  }
}

async function runPool(items, limit, fn) {
  let cursor = 0;
  async function worker() {
    while (true) {
      const index = cursor++;
      if (index >= items.length) return;
      await fn(items[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
}

async function checkLinks(urls) {
  const unique = [...new Set(urls)];
  const results = new Map();
  await runPool(unique, LINK_CHECK_CONCURRENCY, async (url) => {
    results.set(url, await checkLink(url));
  });
  // Retry transient failures once so a busy host does not remove a live game.
  const retry = unique.filter((url) => {
    const result = results.get(url);
    return !result?.ok && /^(timeout|HTTP 50[234]|ECONNRESET|ETIMEDOUT|EAI_AGAIN)/.test(result?.reason || "");
  });
  await runPool(retry, LINK_CHECK_CONCURRENCY, async (url) => {
    const result = await checkLink(url);
    if (result.ok) results.set(url, result);
  });
  return results;
}

const LETTER_ORDER = ["#", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

async function main() {
  const source = process.argv[2] || DEFAULT_SOURCE;
  const [markdown, duckReadme, duckBackup, gnCatalog] = await Promise.all([
    /^https?:\/\//i.test(source) ? fetchText(source, "Ultimate Catalog README") : readFile(source, "utf8"),
    fetchText(DUCKMATH_README_URL, "DuckMath README"),
    fetchJson(DUCKMATH_GAMES_URL, "DuckMath game list"),
    fetchGnMathCatalog(),
  ]);

  const rows = parseCatalog(markdown);
  const playable = rows.filter((row) => row.play);
  const blocked = playable.filter((row) => isBlocked(`${row.name} ${row.play} ${row.source}`));
  const blockedAll = rows.filter((row) => isBlocked(`${row.name} ${row.play} ${row.source}`));

  const seen = new Set();
  const games = [];
  let skippedHost = 0;
  let skippedDupe = 0;
  let skippedInvalid = 0;
  let gnDevRewritten = 0;
  const gnDevUnmapped = [];

  for (const row of playable) {
    if (isBlocked(`${row.name} ${row.play} ${row.source}`)) continue;
    let href;
    try {
      const parsed = new URL(row.play);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error("bad protocol");
      href = parsed.href;
    } catch {
      skippedInvalid++;
      continue;
    }
    const devId = gnMathDevId(href);
    if (devId !== null) {
      const file = gnCatalog.byId.get(devId);
      if (!file) {
        gnDevUnmapped.push(row.name);
        continue;
      }
      href = `${GN_MATH_HTML_BASE}${file}`;
      gnDevRewritten++;
    }
    if (isWorkerHost(href)) {
      skippedHost++;
      continue;
    }
    if (seen.has(href)) {
      skippedDupe++;
      continue;
    }
    seen.add(href);
    games.push({ name: row.name, url: href, letter: row.letter, source: "Ultimate Catalog" });
  }

  const duckNames = parseDuckMathNames(duckReadme);
  validateDuckMathCatalog(duckNames, duckBackup);
  const duck = collectDuckMathGames(duckBackup, duckNames, seen);
  games.push(...duck.games);

  // Ultimate Catalog or DuckMath links that point at a GN-Math file whose
  // metadata is blocked, or at a GN-Math tool rather than a game, are dropped
  // here too.
  const blockedByGn = games.filter((game) => gnCatalog.blockedUrls.has(game.url));
  const nonGameByGn = games.filter((game) => gnCatalog.toolUrls.has(game.url));
  if (blockedByGn.length || nonGameByGn.length) {
    const allowed = games.filter((game) =>
      !gnCatalog.blockedUrls.has(game.url) && !gnCatalog.toolUrls.has(game.url));
    games.length = 0;
    games.push(...allowed);
  }
  const gn = collectGnMathGames(gnCatalog, seen);
  games.push(...gn.games);

  console.log(`Checking ${games.length} game links...`);
  const linkResults = await checkLinks(games.map((game) => game.url));
  const live = [];
  const dead = [];
  for (const game of games) {
    const result = linkResults.get(game.url);
    if (result?.ok) live.push(game);
    else dead.push({ ...game, reason: result?.reason || "link check failed" });
  }

  const liveByKey = new Map();
  for (const game of live) {
    const key = normalizeGameName(game.name);
    if (!liveByKey.has(key)) liveByKey.set(key, []);
    liveByKey.get(key).push(game);
  }
  const liveUrls = new Set(live.map((game) => game.url));
  const replacementPlans = [];
  const plannedFallbacks = new Set();
  const removedDuplicates = [];
  const removed = [];

  for (const game of dead) {
    const key = normalizeGameName(game.name);
    if ((liveByKey.get(key) || []).length) {
      removedDuplicates.push(game);
      continue;
    }
    const exactKey = normalizeExactName(game.name);
    const gnKey = GN_MATH_NAME_ALIASES.get(exactKey) || exactKey;
    const file = gnCatalog.byName.get(gnKey);
    const fallback = file ? `${GN_MATH_HTML_BASE}${file}` : "";
    if (!fallback || liveUrls.has(fallback) || plannedFallbacks.has(fallback)) {
      removed.push(game);
      continue;
    }
    plannedFallbacks.add(fallback);
    replacementPlans.push({ game, fallback });
  }

  const recovered = [];
  if (replacementPlans.length) {
    console.log(`Checking ${replacementPlans.length} GN-Math replacement links...`);
    const fallbackResults = await checkLinks(replacementPlans.map((plan) => plan.fallback));
    for (const { game, fallback } of replacementPlans) {
      const result = fallbackResults.get(fallback);
      if (result?.ok) {
        game.url = fallback;
        delete game.reason;
        live.push(game);
        liveUrls.add(fallback);
        recovered.push(game);
      } else {
        game.reason = `replacement failed (${result?.reason || "link check failed"})`;
        removed.push(game);
      }
    }
  }

  const finalSeen = new Set();
  const finalGames = [];
  for (const game of live) {
    if (finalSeen.has(game.url)) continue;
    finalSeen.add(game.url);
    finalGames.push({ name: game.name, url: game.url, letter: game.letter, source: game.source });
  }
  games.length = 0;
  games.push(...finalGames);

  games.sort((a, b) => {
    const letterDiff = LETTER_ORDER.indexOf(a.letter) - LETTER_ORDER.indexOf(b.letter);
    if (letterDiff !== 0) return letterDiff;
    return a.name.localeCompare(b.name, "en", { sensitivity: "base" });
  });

  if (!games.length) throw new Error("No games parsed from the catalogs.");
  for (const game of games) {
    if (isBlocked(`${game.name} ${game.url}`)) {
      throw new Error(`Blocked game remained in output: ${game.name}`);
    }
    if (isWorkerHost(game.url)) throw new Error(`Worker host remained: ${game.url}`);
  }

  const body = games.map((game) => JSON.stringify(game)).join(",\n");
  const output = `// Generated by scripts/update-games-catalog.mjs from GN-Math
// (gn-math.dev/games.html), the Ultimate Catalog of Web Game Ports
// (github.com/Carter54git/Ultimate-Catalog-Of-Web-Game-Ports) and DuckMath
// (github.com/gabadagabadgoo/duckmath.github.io).
// Playable browser builds only. Adult/NSFW, furry, and femboy entries,
// Worker-hosted links, and dead links are filtered out. Each entry names its
// source.
window.GAMES_CATALOG = [\n${body}\n];\n`;
  if (/workers\.dev/i.test(output)) throw new Error("Worker host string found in output.");

  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, output, "utf8");

  console.log(`Ultimate Catalog rows: ${rows.length}`);
  console.log(`Ultimate Catalog playable builds: ${playable.length}`);
  console.log(`Ultimate Catalog blocked playable rows: ${blocked.length} (${[...new Set(blocked.map((row) => row.name))].join("; ")})`);
  console.log(`Ultimate Catalog blocked rows overall: ${blockedAll.length}`);
  console.log(`Ultimate Catalog skipped Worker hosts: ${skippedHost}`);
  console.log(`Ultimate Catalog skipped duplicate URLs: ${skippedDupe}`);
  console.log(`Ultimate Catalog skipped invalid URLs: ${skippedInvalid}`);
  console.log(`DuckMath rows: ${duck.stats.rows}`);
  console.log(`DuckMath README entries: ${duckNames.size} (matches backup_classes.json)`);
  console.log(`DuckMath blocked: ${duck.stats.blocked.length} (${duck.stats.blocked.join("; ")})`);
  console.log(`DuckMath unavailable links skipped: ${duck.stats.skippedUnavailable.length} (${duck.stats.skippedUnavailable.join("; ")})`);
  console.log(`DuckMath skipped Worker hosts: ${duck.stats.skippedHost.length} (${duck.stats.skippedHost.join("; ")})`);
  console.log(`DuckMath skipped duplicate URLs: ${duck.stats.skippedDupe.length} (${duck.stats.skippedDupe.join("; ")})`);
  console.log(`DuckMath skipped invalid URLs: ${duck.stats.skippedInvalid.length} (${duck.stats.skippedInvalid.join("; ")})`);
  console.log(`DuckMath games added: ${duck.stats.added}`);
  console.log(`GN-Math catalog entries loaded: ${gnCatalog.games.length + gnCatalog.toolNames.length}`);
  console.log(
    `GN-Math tool-only entries skipped (not games): ${gnCatalog.toolNames.length} (${gnCatalog.toolNames.join("; ")})`,
  );
  console.log(`GN-Math wrapper links rewritten to direct HTML: ${gnDevRewritten}`);
  if (gnDevUnmapped.length) {
    console.log(
      `GN-Math wrapper links dropped (no current game): ${gnDevUnmapped.length} (${gnDevUnmapped.join("; ")})`,
    );
  }
  console.log(
    `Games blocked by GN-Math metadata: ${blockedByGn.length}` +
      (blockedByGn.length ? ` (${blockedByGn.map((game) => game.name).join("; ")})` : ""),
  );
  console.log(
    `Non-game entries dropped using GN-Math tool tags: ${nonGameByGn.length}` +
      (nonGameByGn.length ? ` (${nonGameByGn.map((game) => game.name).join("; ")})` : ""),
  );
  console.log(
    `GN-Math blocked by filters: ${gn.stats.blocked.length} (${gn.stats.blocked.join("; ")})`,
  );
  console.log(`GN-Math skipped Worker hosts: ${gn.stats.skippedHost.length}`);
  console.log(
    `GN-Math skipped duplicate URLs: ${gn.stats.skippedDupe.length}` +
      (gn.stats.skippedDupe.length ? ` (${gn.stats.skippedDupe.join("; ")})` : ""),
  );
  console.log(`GN-Math games added: ${gn.stats.added}`);
  console.log(`Link check: ${live.length - recovered.length} live, ${dead.length} dead`);
  console.log(
    `Dead links replaced with working GN-Math mirrors: ${recovered.length}` +
      (recovered.length ? ` (${recovered.map((game) => game.name).join("; ")})` : ""),
  );
  console.log(
    `Dead duplicate games removed (live version kept): ${removedDuplicates.length}` +
      (removedDuplicates.length ? ` (${removedDuplicates.map((game) => game.name).join("; ")})` : ""),
  );
  console.log(
    `Dead games removed: ${removed.length}` +
      (removed.length ? ` (${removed.map((game) => `${game.name} [${game.reason}]`).join("; ")})` : ""),
  );
  const sourceCounts = {};
  for (const game of games) sourceCounts[game.source] = (sourceCounts[game.source] || 0) + 1;
  console.log(
    `By source: ${Object.entries(sourceCounts).map(([source, count]) => `${source} ${count}`).join(", ")}`,
  );
  console.log(`Wrote ${games.length} games to ${OUT}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
