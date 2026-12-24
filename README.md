# Win11React

[![Follow me](https://img.shields.io/github/followers/blueedgetechno?label=follow%20me&style=social)](https://github.com/blueedgetechno)
[![Follow Twitter](https://img.shields.io/twitter/follow/blueedgetechno?label=Follow%20me&style=social)](https://twitter.com/blueedgetechno)
[![Join](https://img.shields.io/discord/868499076432408627.svg?label=&logo=discord&logoColor=ffffff&color=7389D8&labelColor=6A7EC2)](https://discord.gg/NcjaNdwtnR)
[![Build & Deploy](https://github.com/blueedgetechno/win11React/actions/workflows/deploy.yml/badge.svg)](https://github.com/blueedgetechno/win11React/actions/workflows/Build-Deploy.yml)
[![PR Preview](https://github.com/blueedgetechno/win11React/actions/workflows/pr-preview.yml/badge.svg)](https://github.com/blueedgetechno/win11React/actions/workflows/PR-Preview.yml)
![Uptime](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/win11react/status/master/api/win11-react/uptime.json)
[![Translate](https://badges.crowdin.net/win11react/localized.svg)](https://translate.win11react.com/)

[!["Buy Me A Coffee"](https://www.buymeacoffee.com/assets/img/custom_images/orange_img.png)](https://www.buymeacoffee.com/blueedgetechno)

This open source project is made in the hope to replicate the Windows 11 desktop experience on web, using standard web technologies like React, CSS (SCSS), and JS.

## Notice

> This project is **not in anyway affiliated with Microsoft** and **should not be confused with Microsoft’s Operating System** or Products.
> This is **not** a Windows 365 cloud PC.

**THIS IS NOT THE APP STORE REPO**:
[App Store](https://github.com/win11react/store)

**Documentation**:
https://win11react-docs.andrewstech.me/

## _This project is still a work in progress._

#### Live Experience🌈: [win11.blueedge.me](https://win11.blueedge.me)

#### GitHub Pages (this fork): [damonrosshutchins-boop.github.io/win11React](https://damonrosshutchins-boop.github.io/win11React/)

#### Seuss Search proxy (this fork): [damonrosshutchins-boop.github.io/win11React/search/](https://damonrosshutchins-boop.github.io/win11React/search/)

The Browser app opens Seuss Search v3, the search-driven relay browser from
[Dr-seuss-Moives-Games-test](https://github.com/damonrosshutchins-boop/Dr-seuss-Moives-Games-test),
bundled under `public/search/`. It is the search page and proxy engines only:
there are no game-library links and no arcade password gate. Start-menu
**Search online** passes its query to the same page. The tab-disguise controls
(👻 and Open cloaked) only disguise the page inside the Browser window; they do
not rename the outer win11React tab. The proxy runtime is built from Mercury
Workshop packages under AGPL-3.0-only; see `public/search/THIRD-PARTY-NOTICES.txt`.

#### Store game proxy (this fork)

Store games keep their original site address (for example
`https://venge.io/`) and open through the in-app proxy player
`public/search/player.html`. The player uses the same bundled Seuss Search
proxy runtime as the Browser app (`public/search/`: Scramjet with the libcurl
and Epoxy engines over a Wisp relay), so all game traffic is relayed instead
of loaded directly, and ad and tracker hosts in the search service worker's
block list are refused before the relay opens a connection. The player has no
top bar with a site address or load time; the game fills the whole frame.
Games opened from the Games list get only a small floating Back to Games
button. Its relay and engine follow the Browser app's Seuss Search
settings. `src/utils/gameProxy.js` builds the player URL and decodes old relay
URLs; `src/utils/storeFixes.js` marks Store games with `gameProxy`, keeps
their original URL in the fetched Store catalog, the bundled extra games and
installed copies, and turns games that were saved with
`https://win11-game-relay.damonrosshutchins.workers.dev/g/...` URLs back into
their own site URLs. Store apps that are not games stay direct iframes. Dead
Store game links are pointed at working mirrors in
`src/utils/storeFixes.js`. No Store game needs the Cloudflare Worker relay in
`cloudflare/game-relay/` (deployed at
`win11-game-relay.damonrosshutchins.workers.dev`, routes under
`/g/<host>/<path>`) now; `RELAY_GAME_KEYS` in `src/utils/storeFixes.js` keeps
the relay option for future games. Smash Karts runs through the player: its
Photon Realtime WebSocket asks for port 19093, which Wisp relays refuse, so
`public/search/proxy-routing.js` sends Photon hosts to the same WebSocket
endpoint on port 443. Blender Web runs through the player inside its normal
Store window and is also a quick link on the main Seuss Search page. It needs
cross-origin isolation for its WebGPU worker threads, so the root service
worker (`src/sw.js`) adds COOP and credentialless COEP headers to desktop
navigations, and the search service worker adds them to its pages and proxied
documents. A first visit reloads the same tab once after the root worker takes
control; the Store and Browser windows then load Blender without a new tab. A
standalone player page still reloads once to pick up the headers. CRACK runs
through the player: the search service worker stitches its split game files
from the parts the proxy fetches, since Scramjet
hides `navigator.serviceWorker` inside proxied pages and the game's own worker
cannot register there. CRACK's wasm memory can grow to 4 GB, and its Unity
WebGPU glue passes the whole wasm heap to WebGPU calls. Firefox 162 and older
reject such views once they pass 2 GB (Mozilla bug 2022805, fixed in Firefox
164), so the search worker adds a small page script that hands those calls a
same-buffer view of just the bytes they read. Games on raw.githack are opened
with iframe navigation headers, so raw.githack serves the game page instead of
its external content
notice. Eggs for Bart sets its asset base to jsDelivr, and its split game parts
load from jsDelivr, which is much faster through the relay than raw.githack's
redirect of the big parts to raw.githubusercontent.com; if jsDelivr refuses a
cold file with its 50 MB package limit, the proxy transport falls back to the
same raw.githack repository for that request. Retrora's browser
play page opens as the Fortnite Store game: for the Store URL with Retrora's
built-in guest test profile (`?auth=0`), the search worker marks and patches
the rewritten frontend import so the proxied page counts as local and defaults
a fresh profile to offline mode. The Store entry then opens directly to the
Season 1 modes screen and Battle Royale lobby without a Retrora login. Retrora
serves its public game data under `/gamefiles/` with CORS enabled, so the search
worker sends those range requests directly from the browser instead of through
the relay, skips the browser HTTP cache for those ranges, and cancels reads the
game aborts. That keeps the large `.pak` reads from filling the relay's
connection pool and lets the first match stream its character and island assets
quickly while the world bundle downloads from `/play/` through the relay. For
the Store guest page the worker also starts the world download as soon as the
modes screen opens and splits the bundle into parallel byte-range requests, so
it is cached before Play when possible and several relay connections fetch it
at once. Match art waits until those ranges are in flight so its asset work
does not delay the world download. If range requests fail it falls back to one
full request. If a direct game-file request fails, the worker falls back to
the relay. Other Retrora pages keep the normal portal redirect. The **cs2** Store
game (CS2GO, `https://cs2go.3kh0.net/`) opens through the proxy player with no
extra proxy change. The **gta5** Store game (`https://damon-gta5.pages.dev/`)
also opens through the player, but the site normally relies on its own service
worker to join split game files (`name.p000`, `name.p001`, ...), answer Range
requests and serve its `POST /data/batch` reads. The search worker starts the
proxied page in its local mode instead of the site worker setup
(`patchGta5Page`) and provides those data endpoints itself (`gta5Response` in
`public/search/sw.js`), reading the `.pNNN` pieces from the game site directly
when CORS allows and through the relay when a direct fetch fails. Cloudflare
Pages ignores Range headers on pieces, so the proxy reads the piece stream only
up to the needed byte for small ranges near the start of a piece and cancels the
rest; a piece needed past that prefix is fetched whole and kept in memory for
later reads. The proxy keeps
only the small JSON metadata files in Cache Storage; the game's own read worker
already keeps the needed blocks in its persistent store, so caching the pieces
again would double disk use. The page, scripts and workers still load through
the proxy. The proxy preloads
`/data/manifest.json` into `game.js`, because the engine's manifest loader uses
a synchronous XMLHttpRequest that the proxy runtime cannot serve. The game needs
WebGPU and a recent Chrome or Edge.
The **ShellShock Live** Store game (`https://shellshock.zaddy.space/`)
opens through the proxy player with no extra proxy change. The site downloads
its Unity WebGL build as 20 MB parts in the browser and joins them into Blob
URLs, so the proxy only carries the normal file requests. Press Enter on the
title screen and choose No to the tutorial question to open the main menu, which
includes Singleplayer and other modes.
The **Dispatch** Store game (`https://dispatch.zaddy.space/`) opens through the
player and streams about 23 GB of game data on demand from GitHub's media host
(`https://media.githubusercontent.com/media/Nawsif/hctapsid/main/`). The page
rewrites its LFS paths to that host; the search worker fetches those requests
directly from the browser (`isDispatchData` / `fetchDispatchData` in
`public/search/sw.js`) because the media host allows CORS and Range requests,
and falls back to the relay if a direct fetch fails. The page, `game.js`,
`data/index.txt` and other small files still load through the relay. Game data
stays in the game's memory cache and is not copied into Cache Storage. The
first screen downloads about 1 GB of code and data. Press any key on the title
screen, choose PLAY, then press Space to confirm the subtitle and content pages
of the "Tailor Your Experience" setup. On the Quick Time Events page, select
Cinematic or Interactive, then press Space to confirm it; the intro and first
dialogue scene load and play in the player.
The **Escape the Backrooms** Store game
(`https://escape-the-backrooms-web.weoneguyy.workers.dev/`) is an Unreal Engine 4
WebAssembly port. It needs WebGPU and 64-bit WebAssembly memory, so use a recent
desktop Chrome, Edge or Brave with hardware acceleration. The page normally
starts an online WebWorks lobby (`https://g4f.farted.net/backrooms-relay`) and
fetches 18 wasm parts at the same time. The proxy cannot reach that lobby relay,
and the relay can drop one of the parallel wasm downloads, so
`patchBackroomsPage` in `public/search/sw.js` switches the page to its built-in
offline single-player mode (`?steam=offline`) when the page loads through the
proxy, and changes the wasm loader to fetch the parts one at a time with
retries. `fetchBackroomsData` in the same worker buffers each 16 MB data part,
checks its length against Content-Length and retries a short or failed part,
because a truncated pak part crashes the engine during loading. The page's own
data loader caches 1 MB blocks in memory (682 MB) and fetches each part through
the relay on demand; the first title screen downloads about 4 GB, so the first
load takes several minutes. Press OK on the autosave warning, choose PLAY GAME, accept the license,
choose Story Mode, type a save name in the lobby, then choose Start game.
Online co-op invites are not available through the proxy.
Games with a domain lock in their code, such as the X Trench Run embed on
Miniplay, still fail through a proxy because they only run on their own host.
The **R.E.P.O.** Store game
(`https://raw.githack.com/genizy/web-port/main/repo/index.html`) is a Unity WebGL
port from the `repo/` folder of `genizy/web-port`. Its page carries a jsDelivr
`<base>` for that repository, which is over jsDelivr's size limit and is
blocked for the `genizy` user, so the build files come from
raw.githubusercontent.com instead. The page normally merges 19 split build parts
(`NewestBuild.wasm.gz` 3 parts, `NewestBuild.data.gz` 16 parts, about 370 MB) into
Blob URLs and then loads an obfuscated Unity loader. Through Scramjet that
loader is far too slow: its self-defence code calls the `Function` constructor
in a loop, and Scramjet's `Function` proxy rewrites every generated function.
The raw host also sends the misnamed `NewestBuild.framework.js.gz` as
`text/plain` with `nosniff`, so the browser refuses to run it. For this page,
`public/search/sw.js` skips Scramjet: it answers the frame navigation with its
own copy of the page, which has no Scramjet runtime, and serves the loader,
framework and 19 parts under the frame path from raw.githubusercontent.com,
with the relay as fallback. The loader then gets the right JavaScript MIME
types and native browser functions. The page shows `LOADING... n / 19` while the
parts download (about 20-40 seconds on a fast connection), then the Unity
progress bar, then the title menu. Choose SINGLEPLAYER to start; online co-op
is not available through the proxy.
The **Stardew Valley** Store game
(`https://raw.githack.com/degloved-net/stardew-wasm/main/index.html`) is a .NET 9
WebAssembly port. The author's play link on degloved.net is behind an Anubis
anti-bot gate that the relay cannot pass, so the Store opens the `main` branch
page from the repository instead. The page offers "Play without music" (about
64 MB) or "Play with music" (about 540 MB), downloads the `Content.tar` parts,
caches them in browser storage and loads `_framework/dotnet.js`. Scramjet
removes `debugger` statements from the JavaScript it rewrites; the runtime
module `_framework/dotnet.runtime.*.js` contains `if (...) debugger}`, so the
removal leaves invalid JavaScript and the game fails with
`SyntaxError: Unexpected token '}'`. `patchStardewScript` in
`public/search/sw.js` puts the `debugger` back in that rewritten module. After
the content download and cache steps, the game reaches its title screen.
The **PEAK** Store game (`https://wasm.rip/files/peak/PEAK.html`) is a Unity
WebGL port. The wasm.rip page embeds the hosted page on truffled.lol with a
`cdn=` value that points at the removed `wasmdotrip/Peak-Port` repository. The
port now lives in `AlexBoops/peak-port`, so `patchPeakPage` in
`public/search/sw.js` rewrites the old CDN base in the embedded page to the
current repository. Choose PLAY OFFLINE on the title menu; online lobbies are
not available through the proxy.

The **Cuphead** Store game (`https://wasm.rip/files/cuphead/index.html`) is a
Unity WebGL port from `woahhcrackers/CupheadWeb`. Its page merges 26 data parts
(50 MB each, about 1.3 GB in total) and the wasm file into Blob URLs, then loads
the loader, framework and build from raw.githubusercontent.com. The original
page probes each part with HEAD requests, fetches all 26 parts at the same time,
has no progress display and shows two alert boxes. Through the relay the
parallel part downloads fail mid-transfer. For this page, `public/search/sw.js`
skips Scramjet: it answers the frame navigation with its own copy of the page,
which has no Scramjet runtime, shows `LOADING... n / 27` while it downloads the
parts one at a time with retries, and serves the loader, framework, wasm and
parts below `<frame>/cuphead/` from raw.githubusercontent.com with the JavaScript
and wasm MIME types that raw.githubusercontent.com does not send, with the
relay as fallback. One part at a time keeps the relay fallback stable; three
parallel relay downloads stalled. Afterwards the Unity progress bar shows, then
the title menu.

#### Games app (this fork)

A Store app named **Games** (`src/containers/applications/apps/assets/store-extra.json`)
opens `public/search/games.html`, a local launcher for the playable browser
builds from [GN-Math](https://gn-math.dev/games.html), the
[Ultimate Catalog of Web Game Ports](https://github.com/Carter54git/Ultimate-Catalog-Of-Web-Game-Ports)
and [DuckMath](https://github.com/gabadagabadgoo/duckmath.github.io).
Every game opens through `public/search/player.html` inside the Games window,
with a small floating Back to Games button over the game. The Games entry sets
`allowGamePermissions` so the iframe can pass autoplay, fullscreen and gamepad
permissions to the player. All game traffic uses the same Seuss Search proxy
and Wisp relay as the other Store games and no Cloudflare Worker relay is used.
The launcher list is generated into `public/search/games-catalog.js` by
`scripts/update-games-catalog.mjs` (or `npm run games:catalog`). The generator
keeps only entries that have a playable link, removes adult, NSFW, furry and
femboy entries (including GN-Math author links), removes links hosted on Worker
test domains, and checks every remaining link live. Dead links are replaced
with the current `gn-math.github.io/html/` game page when GN-Math has a matching
game; otherwise they are removed (or the dead duplicate is dropped when a live
entry for the same game already exists). GN-Math's slow `gn-math.dev/?id=`
wrapper links and retired `gn-math.github.io/web-port/` links are rewritten to
the direct GN-Math hosted game pages. Every allowed game in GN-Math's
`games.html` list is added to the catalog: games not already present from
another source get a `GN-Math` entry when their `gn-math.github.io/html/` page
is live. The search service worker
(`public/search/sw.js`) removes GN-Math's injected `<script data-r="...">` ad
wrapper and the external Google tag loader from proxied GN-Math game pages, and
its ad host list refuses the wrapper's ad and tracker hosts. It also gives
EmulatorJS worker scripts the isolation header they need, returns bodyless
HEAD replies, uses the Epoxy engine for HEAD checks, and turns off computed
property wrapping on GN-Math so EmulatorJS cores decompress at normal speed.
For DuckMath it
rewrites the retired `maddox05.github.io/basic-ruffle-player` base to DuckMath's
current `classroomlesson.github.io/basic-ruffle-player` mirror (the relay cannot
reach `db.duckmath.org`), points retired or slow links at their live pages
(I/O Pinball, Five Nights at Freddy's Web, and the Scratch embeds for Fortnite Z
and Paper Minecraft), and skips `Sh3llSh0ck` because `eggshock.net` no longer
serves a game. The generator also checks that the DuckMath README and
`backup_classes.json` list the same games. Each entry records its source
(`GN-Math`, `Ultimate Catalog` or `DuckMath`); cards show it and search includes
it. It currently lists 1,540 games: 766 from GN-Math, 523 from the Ultimate
Catalog and 251 from DuckMath. The list includes all 881 unique allowed GN-Math
game pages (766 GN-Math entries plus 115 already present from the Ultimate
Catalog); GN-Math entries tagged as tools (soundboard, code editor, chat bot,
comments board and standalone emulators) are skipped because they are not
games. Source-only catalog entries without a playable build are not listed.

#### Spotify app (this fork)

The built-in **Spotify** app opens the real Spotify web player
(`https://open.spotify.com/`) through the same Seuss proxy (Scramjet + Wisp
relay) as the Browser app. `public/search/spotify.html` loads the page in a
full-window frame, and `spotify.jsx` shows that frame in the Spotify window.

- Sign in with a Spotify account inside the page.
- The search worker (`public/search/sw.js`) blocks Spotify's first-party ad and
  tracking hosts and its known ad-audio paths before a request reaches the relay.
  Blocked audio gets a silent 1-second clip, so playback can continue past it.
- For `open.spotify.com` pages, the worker also adds a small style to the page
  that hides the ad slots, ad cards and ad labels Spotify leaves behind, and its
  Premium upgrade button, account-menu upgrade link, upsell banners and sign-up
  bar. The style sits in the first CSS cascade layer, so its `!important` rules
  win over Spotify's own Encore layer; the player, library, search, footer and
  login controls stay.
- Spotify can change its page markup at any time, so a selector may stop
  matching after a redesign.

The earlier self-contained player under `public/spotify/` (Apple Music previews
and Spotify-login playback) was removed in favour of the proxied web player.

![Home](./public/img/home.jpg)

## Translation

You can find other language versions of Win11React here.

Simplified Chinese(**[中文简体](https://github.com/inwinter04/win11React_CN)**)

# Gallery

![image](https://user-images.githubusercontent.com/89068816/154832868-6ec81a0b-0bc3-4e77-a4bf-3391b852fe9c.png)

![pic1](./public/img/gallery2.jpg)

![image](https://user-images.githubusercontent.com/89068816/154832942-b3e435dd-5fe4-4bc1-a9be-34262698625d.png)

# Why

WHY NOT? Why not just waste a week of your life creating a React project, just to cover up your insecurities of how incompetent you are. Just why not!

# Features

- [x] Start Menu, Search Menu and Widgets
- [x] Desktop and Right Click action
- [x] Side Navigation and Calendar View
- [x] Snap windows in different layouts
- [x] Browser, Store, Terminal, Calculator
- [x] Notepad, Vscode, Whiteboard
- [x] Settings
- [x] Drag and Resize windows
- [x] Startup and Lock screen
- [x] Themes and Background
- [x] Multilang Support

📑 [Suggest More](https://github.com/blueedgetechno/win11React/issues/new/choose)

# Stack

- Framework - React (^17.0.2) + Redux
- Component/UI Library - None!!
- Styling Solution - SCSS and CSS Modules (tailwind).
- Icons - fontawesome

## FAQ

- Is this the full operating system?
  - No, This is not a full operating system and It is also not affiliated by Microsoft in anyway.
- How long did it take?
  - Honestly It took 2-3 days collecting assets, 2-3 planning and about 6 days programming it.
- Did you use any UI/Library?
  - No.
- Can I contribute?
  - Yes, you can! Open an issue, create a pull request, head over to [discussions](https://github.com/blueedgetechno/win11React/discussions) or join the [Discord](https://discord.gg/NcjaNdwtnR).
- Where did you get the inspiration from, if you have?
  - I got the inspiration from [this youtube video](https://www.youtube.com/watch?v=OtOmxa9UMe8).
- What is the answer of Life, the Universe, and Everything?
  - 42

![Answer](./public/answer.png)

## 🌟 Star this project

### [⏫ Scroll to the ⭐️ button](#start-of-content)

If you believe this project has potential, feel free to **star this repo** just like many amazing people have 👇
![](https://user-images.githubusercontent.com/89068816/188550244-3cd2bca6-7135-418f-9dcd-25ea6bd96d5f.gif)

## Local Deployment

# Docker

To use docker use the following command:
`docker run -d --restart unless-stopped --name win11react -p 3000:3000 blueedge/win11react:latest`

# Home Assistant

[![Open your Home Assistant instance and show the add add-on repository dialog with a specific repository URL pre-filled.](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2Funofficial-skills%2Faddons)

# Balena-Cloud

[![Balena Deploy Button](https://www.balena.io/deploy.svg)](https://dashboard.balena-cloud.com/deploy?repoUrl=https://github.com/blueedgetechno/win11React)

---

# Compiled

You can find a compiled `.exe` in the **Releases** section or via clicking [HERE](https://github.com/blueedgetechno/win11React/releases)

**WINGET - WINDOWS PACKAGE MANAGER**
If you have one of the latest windows builds then you can enter the command below in **CMD**

`winget install blueedge.win11react`

## Online Deployment

[![Deploy](https://www.herokucdn.com/deploy/button.svg)](https://heroku.com/deploy)

[![Deploy on Railway](https://railway.app/button.svg)](https://railway.app/new/template?template=https%3A%2F%2Fgithub.com%2Fblueedgetechno%2Fwin11React&envs=PORT&PORTDesc=Port+of+the+application&PORTDefault=3000&referralCode=BatemaDevelopment)

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/blueedgetechno/win11React)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fblueedgetechno%2Fwindows11%2F&project-name=windows11&repo-name=windows11-react&demo-title=Windows%2011%20Demo&demo-description=Static&demo-url=https%3A%2F%2Fwin11.blueedge.me%2F)

## Contributors

<a href="https://github.com/blueedgetechno/win11React/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=blueedgetechno/win11React" />
</a>

### Known Issues

- Blur not working in Firefox browser.

###### Solution:

1. Open `about:config` in your firefox browser.
2. Search for `layout.css.backdrop-filter.enabled` and set it to `true`.

## License

⚖️ CC0-1.0 License

## Sharing

Although our license does allow for this project to be reposted, modified and shared without permission from us, we do kindly ask that credits are given to the original GitHub page and the Win11 react team when reposting the project publicly.
