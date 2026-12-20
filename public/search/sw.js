// GitHub Pages-compatible worker bootstrap. win11React search-only copy:
// the arcade Cookie Clicker and Paper Mario hooks are removed.
// Never let a missing or broken dependency abort service-worker installation.
(() => {
  const root = new URL("./", self.location.href);
  // Keep in sync with package.json and the page clients. Changing this import
  // makes the browser install a worker that matches the new Scramjet runtime.
  const RUNTIME_VERSION = "2.1.1";
  const controllerUrl = new URL("controller/controller.sw.js?v=" + RUNTIME_VERSION, root).href;
  let controllerLoaded = false;
  let loadFailure = null;
  try {
    importScripts(controllerUrl);
    controllerLoaded =
      typeof self.$scramjetController !== "undefined" &&
      typeof self.$scramjetController.shouldRoute === "function" &&
      typeof self.$scramjetController.route === "function";
    if (!controllerLoaded) {
      loadFailure = "Controller imported but did not initialize";
    }
  } catch (error) {
    loadFailure = error ? `${error.name || "Error"}: ${error.message || String(error)}${error.stack ? " | " + error.stack : ""}` : "Unknown import failure";
    console.error("Service worker dependency failed:", controllerUrl, error);
  }

  self.addEventListener("message", (event) => {
    if (event.data === "seuss-worker-diagnostics") {
      event.source?.postMessage({
        type: "seuss-worker-diagnostics",
        loaded: controllerLoaded,
        error: loadFailure,
        controllerUrl
      });
    } else if (event.data === "seuss-isolation-ready") {
      event.source?.postMessage({ type: "seuss-isolation-ready" });
    }
  });
  // Ads and trackers are refused here, before the proxy opens a connection for
  // them. The routing prefix encodes the destination host in one path segment,
  // so the target is recovered from that and matched against ad networks only:
  // site and media hosts are never on this list.
  const AD_HOSTS = /^(?:[a-z0-9-]+\.)*(?:adsterra\.com|popads\.net|propellerads\.com|onclickads\.net|google-analytics\.com|googletagmanager\.com|doubleclick\.net|googlesyndication\.com|googleadservices\.com|googletagservices\.com|adservice\.google\.[a-z.]+|adnxs\.com|amazon-adsystem\.com|criteo\.(?:com|net)|taboola\.com|outbrain\.com|pubmatic\.com|rubiconproject\.com|openx\.net|moatads\.com|adsrvr\.org|casalemedia\.com|sharethrough\.com|teads\.tv|smartadserver\.com|yieldmo\.com|mgid\.com|zedo\.com|advertising\.com|adroll\.com|quantserve\.com|bluekai\.com|demdex\.net|everesttech\.net|bidswitch\.net|33across\.com|gumgum\.com|smaato\.net|inmobi\.com|applovin\.com|unityads\.unity3d\.com|vungle\.com|chartboost\.com|ironsrc\.com|adcolony\.com|fyber\.com|tapjoy\.com|scorecardresearch\.com|sitescout\.com|turn\.com|adinplay\.com|atmtd\.com|bids\.ws|opti-digital\.com|id5-sync\.com|bellnewyork\.org|rev\.iq|r9x\.in)$/;
  // The routing prefix encodes the destination in one path segment. The ad
  // check, the base rewrite and the synthetic routes below recover it here.
  function routeInfo(url) {
    let parsed;
    try { parsed = new URL(url); } catch { return null; }
    const segments = parsed.pathname.split("/");
    for (let i = 0; i < segments.length; i++) {
      const segment = segments[i];
      if (!segment || segment.length < 8) continue;
      let decoded;
      try { decoded = decodeURIComponent(segment); } catch { continue; }
      if (!/^https?:\/\//i.test(decoded)) continue;
      try { return { target: new URL(decoded), origin: parsed.origin, segments, at: i }; } catch { return null; }
    }
    return null;
  }
  function encodedTarget(url) {
    const info = routeInfo(url);
    return info ? info.target : null;
  }
  function blockedHost(request) {
    const target = encodedTarget(request.url);
    if (!target) return null;
    const host = target.hostname.toLowerCase();
    return AD_HOSTS.test(host) ? host : null;
  }
  // A page that ships <base href="./"> resolves its build files against this
  // worker's flat routing prefix instead of its own folder, so a port that
  // stitches split parts 404s every one of them. The base only tells the page
  // where relative URLs start, so resolve a relative base against the real page
  // URL before the document arrives and let the proxy encode the absolute
  // target exactly as it does for every other page.
  // A proxied response is not the byte-for-byte document the origin signed, so
  // the original Subresource Integrity hashes cannot match. Scramjet rewrites
  // URLs and may decode the body; leaving integrity in place makes the browser
  // reject the very stylesheet that makes a site usable (Discord is a clear
  // example). The proxy response is already the trust boundary.
  function stripIntegrity(html) {
    return html.replace(/\sintegrity\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  }
  function resolveBase(html, page) {
    return html.replace(/<base\b[^>]*>/gi, (tag) => {
      const match = tag.match(/(\bhref\s*=\s*)(["']?)([^"'\s>]*)\2/i);
      if (!match) return tag;
      const value = match[3];
      // A base that names an origin, or one protocol-relative to it, is the
      // page's own business; only a relative base depends on the prefix.
      if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(value)) return tag;
      let directory;
      try { directory = new URL(value, page).href; } catch { return tag; }
      return tag.replace(match[0], match[1] + '"' + directory + '"');
    });
  }
  // CRACK starts its own service worker to stitch the split build files. Scramjet
  // hides navigator.serviceWorker in proxied pages, and the game's worker cannot
  // register on the proxy origin for its own scope. The proxy worker stitches the
  // same split files below, so skip the game's service-worker loader step.
  const CRACK_HOST = "crack.zaddy.space";
  function patchCrackPage(html, page) {
    if (page.hostname.toLowerCase() !== CRACK_HOST) return html;
    if (page.pathname !== "/" && page.pathname !== "/index.html") return html;
    const patched = html.replace(/\.then\(\s*startSplitBuild\s*\)/, "");
    if (patched === html) console.warn("[Seuss proxy] CRACK loader hook not found; split files may not load");
    return patched;
  }
  // GN-Math puts an obfuscated ad wrapper (<script data-r="...">) and a
  // Google tag snippet in every game page. Remove that wrapper before the page
  // runs so pop-up/ad requests do not compete with the game; the game's own
  // scripts, base URL and assets stay untouched.
  const GN_MATH_HOST = "gn-math.github.io";
  function patchGnMathPage(html, page) {
    if (page.hostname.toLowerCase() !== GN_MATH_HOST || !/^\/html\//i.test(page.pathname)) return html;
    return html
      .replace(/<script\b[^>]*\bdata-r\s*=\s*(?:"[^"]*"|'[^']*'|)[^>]*>[\s\S]*?<\/script>/gi, "")
      .replace(/<script\b[^>]*\bsrc\s*=\s*(?:"[^"]*googletagmanager\.com\/gtag\/js[^"]*"|'[^']*googletagmanager\.com\/gtag\/js[^']*')[^>]*>\s*<\/script>/gi, "");
  }
  // Retrora's browser play page has a built-in local test profile (?auth=0)
  // that skips its account portal without a Retrora login. The proxy serves
  // the page as retrora.org, so its isLocal() check fails and the page
  // redirects to /portal/. Only the Store launch URL with auth=0 asks for the
  // guest profile: its play document gets a marker on the rewritten
  // frontend.js import, and only that marked script is patched, so opening
  // Retrora normally through the proxy keeps the portal login redirect. The
  // marked page also defaults a fresh profile to offline mode, so the guest
  // starts in the offline Battle Royale lobby.
  const RETRORA_HOST = "retrora.org";
  const RETRORA_MARK = "seuss_retrora";
  function patchRetroraPage(html, page) {
    if (page.hostname.toLowerCase() !== RETRORA_HOST || !/^\/play\//i.test(page.pathname)) return html;
    if (page.searchParams.get("auth") !== "0") return html;
    const hook = /(retrora\.org%2Fplay%2Ffrontend\.js)(%3F[^"?#\s<]*)?/gi;
    let patched = html.replace(hook, (match, base, query) => {
      if (new RegExp("%26" + RETRORA_MARK + "%3D", "i").test(query || "")) return match;
      return base + (query ? query + "%26" + RETRORA_MARK + "%3D1" : "%3F" + RETRORA_MARK + "%3D1");
    });
    if (patched === html) console.warn("[Seuss proxy] Retrora frontend hook not found; the play page may redirect to login");
    const offline = /offline:\s*saved\.offline === true/;
    if (offline.test(patched)) patched = patched.replace(offline, "offline: saved.offline !== false");
    else console.warn("[Seuss proxy] Retrora offline default not found; offline mode may need to be picked in settings");
    return patched;
  }
  async function patchRetroraScript(event, response) {
    if (!response || !response.body) return response;
    const page = encodedTarget(event.request.url);
    if (!page || page.hostname.toLowerCase() !== RETRORA_HOST || page.pathname !== "/play/frontend.js" ||
      page.searchParams.get(RETRORA_MARK) !== "1") return response;
    if (!/javascript/i.test(response.headers.get("content-type") || "")) return response;
    const js = await response.clone().text();
    const patched = js.replace(
      /export function isLocal\(\)[^{]*\{\s*return \$scramjet\$wrap\(location\)\.hostname === "127\.0\.0\.1"\s*\|\|\s*\$scramjet\$wrap\(location\)\.hostname === "localhost";\s*\}/,
      "export function isLocal() { return true; }"
    );
    if (patched === js) {
      console.warn("[Seuss proxy] Retrora local hook not found; the play page may redirect to login");
      return response;
    }
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    headers.delete("content-encoding");
    return new Response(patched, { status: response.status, statusText: response.statusText, headers });
  }
  // Read the routed document through a clone so an untouched page keeps its
  // original body; only a page whose base or loader hook actually moved is rebuilt.
  async function rewriteBase(event, response) {
    if (!response || !response.body ||
      !/text\/html/i.test(response.headers.get("content-type") || "")) return response;
    const page = encodedTarget(event.request.url);
    if (!page) return response;
    const html = await response.clone().text();
    const patched = patchRetroraPage(patchGnMathPage(patchCrackPage(resolveBase(stripIntegrity(html), page), page), page), page);
    if (patched === html) return response;
    const headers = new Headers(response.headers);
    // The body was decoded to text, so the encoded length no longer applies.
    headers.delete("content-length");
    headers.delete("content-encoding");
    return new Response(patched, { status: response.status, statusText: response.statusText, headers });
  }
  // Build the same kind of routed address for another URL on the same frame route.
  function routedUrlFor(requestUrl, targetUrl) {
    const info = routeInfo(requestUrl);
    if (!info) return null;
    return info.origin + info.segments.slice(0, info.at).join("/") + "/" + encodeURIComponent(targetUrl);
  }
  // CRACK serves its large Unity build files only as 20 MB parts. The proxy
  // worker stitches those parts here for the game.
  const CRACK_MANIFEST_URL = "https://crack.zaddy.space/parts-manifest.js";
  const CRACK_PART_BYTES = 20000000;
  let crackManifest = null;
  let crackManifestLoad = null;
  async function loadCrackManifest(event) {
    if (crackManifest) return crackManifest;
    if (crackManifestLoad) return crackManifestLoad;
    const manifestUrl = routedUrlFor(event.request.url, CRACK_MANIFEST_URL);
    if (!manifestUrl) return null;
    crackManifestLoad = (async () => {
      const response = await self.$scramjetController.route({
        request: new Request(manifestUrl, { method: "GET" }),
        clientId: event.clientId || undefined
      });
      if (!response || !response.ok) throw new Error("parts manifest HTTP " + (response && response.status));
      const source = await response.text();
      const json = source.replace(/^\s*self\.CRACK_PARTS\s*=\s*/, "").replace(/;\s*$/, "");
      crackManifest = JSON.parse(json);
      return crackManifest;
    })().finally(() => { crackManifestLoad = null; });
    return crackManifestLoad;
  }
  function byteRange(header, size) {
    if (!header) return { start: 0, end: size - 1, partial: false };
    const match = /^bytes=(\d*)-(\d*)$/i.exec(String(header).trim());
    if (!match || (!match[1] && !match[2])) return null;
    const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
    const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= size) return null;
    return { start, end, partial: true };
  }
  async function openCrackPart(event, partPath) {
    const partUrl = "https://" + CRACK_HOST + "/" + partPath;
    for (let attempt = 0; ; attempt++) {
      try {
        const routed = routedUrlFor(event.request.url, partUrl);
        if (!routed) throw new Error("No frame route for " + partUrl);
        const response = await self.$scramjetController.route({
          request: new Request(routed, { method: "GET", headers: { accept: "*/*" } }),
          clientId: event.clientId || undefined
        });
        if (!response || !response.ok) throw new Error("Missing game part (HTTP " + (response && response.status) + "): " + partUrl);
        return response.body.getReader();
      } catch (error) {
        if (attempt >= 1) throw error;
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    }
  }
  async function serveCrackSplitFile(event, target) {
    const request = event.request;
    if (request.method !== "GET" && request.method !== "HEAD") return proxyResponse(event);
    let manifest;
    try {
      manifest = await loadCrackManifest(event);
    } catch (error) {
      console.warn("[Seuss proxy] CRACK manifest skipped:", error);
      return proxyResponse(event);
    }
    if (!manifest) return proxyResponse(event);
    let key;
    try { key = decodeURIComponent(target.pathname).replace(/^\/+/, ""); } catch { return proxyResponse(event); }
    if (!Object.prototype.hasOwnProperty.call(manifest, key)) return proxyResponse(event);
    const entry = manifest[key];
    const size = Number(entry && entry.size) || 0;
    const parts = Array.isArray(entry && entry.parts) ? entry.parts : [];
    if (!size || !parts.length) return proxyResponse(event);
    const range = byteRange(request.headers.get("range"), size);
    if (!range) return new Response(null, { status: 416, headers: {
      "content-range": "bytes */" + size, "accept-ranges": "bytes"
    } });
    const { start, end, partial } = range;
    const headers = new Headers({
      "content-type": entry.type || "application/octet-stream",
      "content-length": String(end - start + 1),
      "accept-ranges": "bytes"
    });
    if (entry.sha256) headers.set("etag", '"' + entry.sha256 + '"');
    if (partial) headers.set("content-range", "bytes " + start + "-" + end + "/" + size);
    const status = partial ? 206 : 200;
    if (request.method === "HEAD") return new Response(null, { status, headers });

    let index = Math.floor(start / CRACK_PART_BYTES);
    const last = Math.floor(end / CRACK_PART_BYTES);
    let reader = null;
    let partStart = 0;
    let partSize = 0;
    let seen = 0;
    let closed = false;
    const stop = () => {
      if (reader) {
        try { reader.cancel(); } catch { /* already closed */ }
        reader = null;
      }
    };
    const body = new ReadableStream({
      async pull(controller) {
        try {
          while (!closed) {
            if (!reader) {
              if (index > last) {
                closed = true;
                controller.close();
                return;
              }
              partStart = index * CRACK_PART_BYTES;
              partSize = Math.min(CRACK_PART_BYTES, size - partStart);
              seen = 0;
              reader = await openCrackPart(event, parts[index]);
            }
            const { done, value } = await reader.read();
            if (done) {
              if (seen !== partSize) throw new Error("Incorrect game part size: " + parts[index]);
              reader = null;
              index++;
              continue;
            }
            const at = partStart + seen;
            seen += value.byteLength;
            const from = Math.max(0, start - at);
            const to = Math.min(value.byteLength, end - at + 1);
            if (to > from) {
              controller.enqueue(value.subarray(from, to));
              if (at + to > end) {
                closed = true;
                stop();
                controller.close();
              }
              return;
            }
          }
        } catch (error) {
          closed = true;
          stop();
          console.error("[Seuss proxy] CRACK part failed:", error);
          controller.error(error);
        }
      },
      cancel() {
        closed = true;
        stop();
      }
    });
    return new Response(body, { status, headers });
  }
  const ISOLATED_HOST = "developer.puter.com";
  const ISOLATED_PATH = /^\/labs\/blender-web(?:\/|$)/i;
  function needsIsolation(target) {
    return !!target && target.protocol === "https:" &&
      target.hostname.toLowerCase() === ISOLATED_HOST &&
      ISOLATED_PATH.test(target.pathname);
  }
  // Every search page and proxied document is served cross-origin isolated.
  // The desktop app that embeds these frames is isolated too, so Blender Web
  // gets SharedArrayBuffer worker threads inside its ordinary Browser or Store
  // window. COEP is credentialless so proxied sites keep loading their normal
  // cross-origin images and scripts.
  function withIsolation(response) {
    if (!response) return response;
    const headers = new Headers(response.headers);
    headers.set("Cross-Origin-Opener-Policy", "same-origin");
    headers.set("Cross-Origin-Embedder-Policy", "credentialless");
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers
    });
  }
  function isLocalSearchPage(url) {
    try {
      const page = new URL(url);
      if (page.origin !== self.location.origin) return false;
      return page.pathname === root.pathname ||
        page.pathname === root.pathname + "index.html" ||
        page.pathname === root.pathname + "games.html" ||
        page.pathname === root.pathname + "player.html";
    } catch {
      return false;
    }
  }
  async function proxyResponse(event) {
    const routed = await self.$scramjetController.route(event);
    // XHR HEAD aborts when a service worker returns a body with the response;
    // HEAD replies carry headers only, so drop the wrapped body here.
    if (event.request.method === "HEAD") {
      if (routed.body) routed.body.cancel().catch(() => {});
      return new Response(null, {
        status: routed.status,
        statusText: routed.statusText,
        headers: routed.headers
      });
    }
    let response = routed;
    try {
      // Scramjet rewrites worker scripts into a loader that imports the proxy
      // runtime, so the origin response's length and encoding no longer apply.
      // A worker loaded from a COEP (credentialless) document must also get a
      // COEP header on its own script response, or Chrome rejects it with
      // ERR_BLOCKED_BY_RESPONSE (coep-frame-resource-needs-coep-header).
      const destination = event.request.destination;
      if (destination === "worker" || destination === "sharedworker") {
        const headers = new Headers(response.headers);
        headers.delete("content-length");
        headers.delete("content-encoding");
        headers.set("Cross-Origin-Embedder-Policy", "credentialless");
        response = new Response(response.body, {
          status: response.status,
          statusText: response.statusText,
          headers
        });
      }
    } catch (error) {
      console.warn("[Seuss proxy] Worker header fix skipped:", error);
    }
    try {
      response = await patchRetroraScript(event, response);
    } catch (error) {
      console.warn("[Seuss proxy] Retrora script patch skipped:", error);
    }
    try {
      response = await rewriteBase(event, response);
    } catch (error) {
      console.warn("[Seuss proxy] Base resolution skipped:", error);
    }
    if (event.request.mode === "navigate" || needsIsolation(encodedTarget(event.request.url))) {
      response = withIsolation(response);
    }
    return response;
  }
  self.addEventListener("fetch", (event) => {
    if (!controllerLoaded) return;
    try {
      // The page probes a synthetic path under its frame prefix to prove the
      // routing table is still installed. Answer it here instead of letting an
      // unparseable URL reach Scramjet and print a 500 in the console.
      const probeUrl = new URL(event.request.url);
      if (event.request.method === "GET" && probeUrl.pathname.endsWith("/route-check")) {
        event.respondWith(new Response(null, {
          status: 204,
          headers: { "x-seuss-route-check": "1", "cache-control": "no-store" }
        }));
        return;
      }
      const blocked = blockedHost(event.request);
      if (blocked) {
        console.info("[Seuss ad block]", blocked);
        event.respondWith(new Response(null, { status: 204, statusText: "Blocked ad host" }));
        return;
      }
      if (event.request.mode === "navigate" && isLocalSearchPage(event.request.url)) {
        event.respondWith(
          fetch(event.request)
            .then(response => response.ok ? withIsolation(response) : response)
            .catch(error => {
              console.warn("[Seuss proxy] Search page fetch failed:", error);
              return Response.error();
            })
        );
        return;
      }
      if (self.$scramjetController.shouldRoute(event)) {
        const target = encodedTarget(event.request.url);
        if (target && target.hostname.toLowerCase() === CRACK_HOST &&
            /^\/(?:Build|StreamingAssets)\//.test(target.pathname)) {
          event.respondWith(serveCrackSplitFile(event, target));
          return;
        }
        event.respondWith(proxyResponse(event));
      }
    } catch (error) {
      console.error("Worker routing error:", error);
    }
  });
  // waitUntil keeps the worker alive until skipWaiting settles; without it the
  // browser may stop the worker mid-install and leave the old build controlling.
  self.addEventListener("install", (event) => event.waitUntil(self.skipWaiting()));
  self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
  // An updated worker can stay in "waiting" while another tab is open. Let the
  // page promote it on demand instead of making the visitor close every tab
  // before a proxy fix can take effect.
  self.addEventListener("message", (event) => {
    if (event.data === "seuss-skip-waiting" && typeof self.skipWaiting === "function")
      event.waitUntil(self.skipWaiting());
  });
})();
