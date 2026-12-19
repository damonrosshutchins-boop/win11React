// Root Win11React service worker. Every app navigation is served with COOP and
// COEP headers so the desktop and its same-origin frames (Browser, Seuss Search,
// the proxy player) are cross-origin isolated. Blender Web needs that isolation
// for SharedArrayBuffer WebGPU worker threads. COEP is credentialless so normal
// cross-origin images and scripts on the desktop keep loading.
const PRECACHE_PREFIX = "win11-precache-";
const manifest = self.__WB_MANIFEST;

function hashText(text) {
  let hash = 5381;
  for (let i = 0; i < text.length; i++) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0;
  return hash.toString(36);
}

const scopeUrl = new URL("./", self.registration.scope);
const searchPrefix = new URL("search/", scopeUrl).pathname;
const shellUrl = new URL("index.html", self.registration.scope).href;
const cacheName = PRECACHE_PREFIX + hashText(JSON.stringify(manifest));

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

function isHtml(response) {
  return /text\/html/i.test(response.headers.get("content-type") || "");
}

async function offlineShell() {
  try {
    const cache = await caches.open(cacheName);
    return await cache.match(shellUrl);
  } catch {
    return null;
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await Promise.all(manifest.map(async (entry) => {
      const relative = typeof entry === "string" ? entry : entry.url;
      const url = new URL(relative, self.registration.scope).href;
      try {
        const response = await fetch(new Request(url, { cache: "reload" }));
        if (response.ok) await cache.put(url, response);
      } catch (error) {
        console.warn("[Win11 PWA] Precache skipped:", url, error);
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      const legacyWorkboxCache = "workbox-precache-v2-" + self.registration.scope;
      await Promise.all(
        keys
          .filter(
            (key) =>
              (key.startsWith(PRECACHE_PREFIX) && key !== cacheName) ||
              key === legacyWorkboxCache ||
              key === legacyWorkboxCache.replace(/\/$/, "")
          )
          .map((key) => caches.delete(key))
      );
    } catch (error) {
      console.warn("[Win11 PWA] Cache cleanup skipped:", error);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(scopeUrl.pathname)) return;
  const inSearch = url.pathname.startsWith(searchPrefix);

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          return isHtml(response) ? withIsolation(response) : response;
        }
        // The Browser app's search pages belong to the search worker; never
        // replace one of them with the desktop shell.
        if (inSearch) return response || Response.error();
        // Unknown app routes and 404 pages fall back to the cached app shell,
        // as the previous Workbox navigation route did.
        if (response && response.status === 404) {
          const shell = await offlineShell();
          if (shell) return withIsolation(shell);
        }
        return response || Response.error();
      } catch (error) {
        if (!inSearch) {
          const shell = await offlineShell();
          if (shell) return withIsolation(shell);
        }
        return Response.error();
      }
    })());
    return;
  }

  // Search files and proxy traffic belong to the search worker; until it claims
  // its scope, let them go straight to the network.
  if (inSearch) return;

  event.respondWith((async () => {
    try {
      const cache = await caches.open(cacheName);
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;
    } catch (error) {
      // Cache Storage can be unavailable in private browsing; use the network.
    }
    return fetch(request);
  })());
});
