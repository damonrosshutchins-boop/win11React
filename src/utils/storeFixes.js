// Store entries from the upstream catalog that point at retired hosts.
// A string value replaces a dead app URL; null marks a dead host used only by screenshots.
const STORE_HOST_FIXES = {
  "d2yh0uqycmhzn9.cloudfront.net": "https://www.miniplay.com/embed/x-trench-run",
  "d326lupd521z61.cloudfront.net": null,
};

const urlHost = (url) => {
  try {
    return new URL(url).hostname;
  } catch (e) {
    return null;
  }
};

const isDeadHost = (url) => {
  const host = urlHost(url);
  return (
    host != null && Object.prototype.hasOwnProperty.call(STORE_HOST_FIXES, host)
  );
};

// Point dead store links at a working host and drop dead gallery images.
export const fixStoreApp = (app) => {
  const data = app && app.data;
  if (!data) return app;

  let url = data.url;
  let gallery = data.gallery;
  let changed = false;

  const host = urlHost(url);
  if (host && typeof STORE_HOST_FIXES[host] === "string") {
    url = STORE_HOST_FIXES[host];
    changed = true;
  }

  if (Array.isArray(gallery)) {
    const liveGallery = gallery.filter((x) => !isDeadHost(x));
    if (liveGallery.length != gallery.length) {
      gallery = liveGallery;
      changed = true;
    }
  }

  return changed ? { ...app, data: { ...data, url, gallery } } : app;
};

// Repair apps installed before a Store host moved, so their saved URL stops failing.
export const fixInstalledApps = (installed) => {
  let changed = false;
  const fixed = installed.map((app) => {
    const next = fixStoreApp(app);
    if (next !== app) changed = true;
    return next;
  });
  if (changed) localStorage.setItem("installed", JSON.stringify(fixed));
  return fixed;
};

const storeUrlKey = (url) => {
  if (!url) return "";
  return String(url)
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/+$/, "");
};

// Append local Store entries that the fetched catalog does not contain yet.
export const mergeStoreApps = (remoteApps, localApps) => {
  const seen = new Set(
    remoteApps.map((a) => storeUrlKey(a && a.data && a.data.url)),
  );
  const extra = localApps.filter(
    (a) => a && a.data && !seen.has(storeUrlKey(a.data.url)),
  );
  return remoteApps.concat(extra);
};
