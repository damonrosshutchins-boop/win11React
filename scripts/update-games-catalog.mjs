// Build public/search/games-catalog.js from the Ultimate Catalog of Web Game
// Ports README and the DuckMath game catalog (gabadagabadgoo/duckmath.github.io).
// Only entries with playable links are kept.
//
// Usage:
//   node scripts/update-games-catalog.mjs [Ultimate Catalog README path or URL]
//
// The combined catalog is filtered before it reaches the site:
//   - no adult/NSFW, furry, or femboy entries;
//   - no links hosted on a Cloudflare Worker test domain (no workers.dev);
//   - no duplicate play URLs.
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
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not fetch ${label}: HTTP ${response.status}`);
  return response.text();
}

async function fetchJson(url, label) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not fetch ${label}: HTTP ${response.status}`);
  return response.json();
}

const LETTER_ORDER = ["#", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

async function main() {
  const source = process.argv[2] || DEFAULT_SOURCE;
  const [markdown, duckReadme, duckBackup] = await Promise.all([
    /^https?:\/\//i.test(source) ? fetchText(source, "Ultimate Catalog README") : readFile(source, "utf8"),
    fetchText(DUCKMATH_README_URL, "DuckMath README"),
    fetchJson(DUCKMATH_GAMES_URL, "DuckMath game list"),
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
  const output = `// Generated by scripts/update-games-catalog.mjs from the Ultimate Catalog of
// Web Game Ports and DuckMath (github.com/gabadagabadgoo/duckmath.github.io).
// Playable browser builds only. Adult/NSFW, furry, and femboy entries and
// Worker-hosted links are filtered out. Each entry names its source.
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
  console.log(`Wrote ${games.length} games to ${OUT}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
