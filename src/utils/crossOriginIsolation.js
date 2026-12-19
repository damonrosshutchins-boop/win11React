import { gameNeedsOwnWindow } from "./gameProxy.js";

// Cross-origin isolation helpers. The root service worker adds COOP/COEP to app
// navigations; a first visit reloads once after that worker claims the tab so
// Blender Web (and the proxy player around it) can use SharedArrayBuffer worker
// threads without opening a new tab.
export const ISOLATION_RELOADED_KEY = "win11-isolation-reloaded";
export const ISOLATION_PENDING_KEY = "win11-isolation-pending";

export const needsCrossOriginIsolation = (url) => gameNeedsOwnWindow(url);

function canIsolate() {
  return (
    import.meta.env.PROD &&
    typeof navigator !== "undefined" &&
    "serviceWorker" in navigator &&
    window.isSecureContext !== false
  );
}

// Call once at app startup. The page becomes isolated on the next navigation
// after the root worker takes control; sessionStorage stops a reload loop when a
// browser refuses service workers or headers.
export function ensureIsolatedOnStartup() {
  if (!canIsolate() || window.crossOriginIsolated) return;
  let attempted = false;
  try {
    attempted = sessionStorage.getItem(ISOLATION_RELOADED_KEY) === "1";
  } catch {
    return;
  }
  if (attempted) return;

  let fired = false;
  const reloadOnce = () => {
    if (fired || window.crossOriginIsolated) return;
    fired = true;
    try {
      sessionStorage.setItem(ISOLATION_RELOADED_KEY, "1");
    } catch {
      return;
    }
    location.reload();
  };

  const check = () => {
    if (navigator.serviceWorker.controller) reloadOnce();
  };
  if (navigator.serviceWorker.controller) {
    reloadOnce();
    return;
  }
  navigator.serviceWorker.addEventListener("controllerchange", check);
  navigator.serviceWorker.ready.then(check).catch(() => {});
  let checks = 0;
  const timer = setInterval(() => {
    checks++;
    check();
    if (checks >= 20) clearInterval(timer);
  }, 300);
}

// Reload the current tab so the root worker can serve it with isolation headers.
// `pending` tells the reloaded app what to open again (a Browser URL or the
// Blender Store window). Resolves true when a reload was started.
export async function prepareIsolationReload(pending) {
  if (!canIsolate()) return false;
  try {
    sessionStorage.setItem(ISOLATION_PENDING_KEY, JSON.stringify(pending));
  } catch {
    return false;
  }

  const reloadNow = () => {
    location.reload();
    return true;
  };
  if (navigator.serviceWorker.controller) return reloadNow();

  const base = import.meta.env.BASE_URL || "/";
  try {
    const swUrl = new URL(base + "sw.js", location.href).href;
    await navigator.serviceWorker.register(swUrl, {
      scope: new URL(base, location.href).pathname,
      updateViaCache: "none",
    });
    await new Promise((resolve) => {
      if (navigator.serviceWorker.controller) return resolve();
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        navigator.serviceWorker.removeEventListener("controllerchange", finish);
        resolve();
      };
      const timer = setTimeout(finish, 5000);
      navigator.serviceWorker.addEventListener("controllerchange", finish);
      navigator.serviceWorker.ready
        .then(() => {
          if (navigator.serviceWorker.controller) finish();
        })
        .catch(finish);
    });
  } catch (error) {
    console.warn("[Win11 isolation] Worker registration failed:", error);
  }
  return reloadNow();
}

function searchWorkerScope() {
  const base = import.meta.env.BASE_URL || "/";
  return new URL(base + "search/", location.href).pathname;
}

// Keep the search worker current from the desktop. An older search worker did
// not add isolation headers to its pages, which would block the Browser frame
// inside the isolated desktop. Every caller shares one registration/update so
// the Browser, Store and startup paths do not run duplicate worker updates.
let searchWorkerPromise = null;
export function ensureSearchWorker() {
  if (!canIsolate()) return Promise.resolve(null);
  if (!searchWorkerPromise) {
    searchWorkerPromise = registerSearchWorker().catch((error) => {
      console.warn("[Win11 isolation] Search worker registration failed:", error);
      searchWorkerPromise = null;
      return null;
    });
  }
  return searchWorkerPromise;
}

async function registerSearchWorker() {
  const base = import.meta.env.BASE_URL || "/";
  const swUrl = new URL(base + "search/sw.js", location.href).href;
  const scope = searchWorkerScope();
  const registration = await navigator.serviceWorker.register(swUrl, {
    scope,
    updateViaCache: "none",
  });
  await registration.update().catch(() => {});
  if (registration.waiting) registration.waiting.postMessage("seuss-skip-waiting");
  if (registration.installing || registration.waiting) {
    await new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(finish, 5000);
      const watch = (worker) => {
        if (!worker) return;
        if (worker.state === "activated" || worker.state === "redundant") return finish();
        worker.addEventListener("statechange", () => {
          if (worker.state === "activated" || worker.state === "redundant") finish();
        });
      };
      watch(registration.installing);
      watch(registration.waiting);
      registration.addEventListener("updatefound", () => {
        watch(registration.installing);
        if (registration.waiting) registration.waiting.postMessage("seuss-skip-waiting");
      });
    });
  }
  return registration;
}

// The Browser frame can render at once when no older search worker is active:
// the root worker serves the page with isolation headers until the search worker
// claims its scope. When an active search worker exists, wait for the shared
// update so the frame cannot be blocked by an older worker without headers.
export async function prepareSearchFrame() {
  if (!canIsolate()) return;
  const pending = ensureSearchWorker();
  let existing = null;
  try {
    existing = await navigator.serviceWorker.getRegistration(searchWorkerScope());
  } catch {
    existing = null;
  }
  if (existing && existing.active) await pending;
}

export function takePendingIsolation() {
  try {
    const raw = sessionStorage.getItem(ISOLATION_PENDING_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(ISOLATION_PENDING_KEY);
    const pending = JSON.parse(raw);
    return pending && typeof pending === "object" ? pending : null;
  } catch {
    return null;
  }
}
