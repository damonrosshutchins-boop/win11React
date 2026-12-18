/**
 * win11-game-relay — Cloudflare Worker relay for the games in the win11React Store.
 *
 * URL shapes:
 *   https://<worker>/g/<upstream-host>/<path>?<query>   HTTP(S) page and assets
 *   https://<worker>/ws/<upstream-host>/<path>?<query>  WebSocket upgrade relay
 *   https://<worker>/__health                           JSON health check
 *
 * A request for any other path that arrives with a Referer containing
 * /g/<host>/ is treated as a root-relative request from that game page and is
 * sent to the same upstream host. HTML gets its URLs and CSS rewritten, a small
 * runtime shim is injected so dynamic fetch/XHR/WebSocket/worker URLs stay on
 * the relay, and framing headers (CSP, X-Frame-Options, COOP/COEP) are removed.
 */

const PROXY_PREFIX = "/g/";
const WS_PREFIX = "/ws/";
const MAX_REWRITE_BYTES = 8 * 1024 * 1024;
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const STRIP_RESPONSE_HEADERS = new Set([
  "content-security-policy",
  "content-security-policy-report-only",
  "cross-origin-embedder-policy",
  "cross-origin-opener-policy",
  "cross-origin-resource-policy",
  "permissions-policy",
  "referrer-policy",
  "public-key-pins",
  "public-key-pins-report-only",
  "strict-transport-security",
  "x-frame-options",
  "x-content-type-options",
  "report-to",
  "nel",
  "expect-ct",
  "clear-site-data",
  "origin-agent-cluster",
  "link",
  "content-encoding",
  "content-length",
  "transfer-encoding",
  "connection",
  "keep-alive",
  "alt-svc",
  "server-timing",
  "set-cookie",
]);

const STRIP_REQUEST_HEADERS = new Set([
  "host",
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "accept-encoding",
  "sec-fetch-site",
  "sec-fetch-mode",
  "sec-fetch-dest",
  "sec-fetch-user",
  "cf-connecting-ip",
  "cf-ipcountry",
  "cf-ray",
  "cf-visitor",
  "cf-worker",
  "x-forwarded-for",
  "x-forwarded-proto",
  "x-forwarded-host",
  "x-real-ip",
  "cdn-loop",
]);

function isValidHost(host) {
  if (!host || host.length > 253) return false;
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+(:443)?$/.test(host))
    return false;
  const name = host.split(":")[0];
  if (name === "localhost" || name.endsWith(".localhost") || name.endsWith(".local") || name.endsWith(".internal"))
    return false;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(name)) return false;
  return true;
}

function parseProxyPath(pathname) {
  const ws = pathname.startsWith(WS_PREFIX);
  if (!ws && !pathname.startsWith(PROXY_PREFIX)) return null;
  const rest = pathname.slice((ws ? WS_PREFIX : PROXY_PREFIX).length);
  const slash = rest.indexOf("/");
  let rawHost = slash === -1 ? rest : rest.slice(0, slash);
  let host;
  try {
    host = decodeURIComponent(rawHost).toLowerCase();
  } catch {
    return null;
  }
  if (!isValidHost(host)) return null;
  return { ws, host, path: slash === -1 ? "/" : rest.slice(slash) };
}

function proxyFromReferer(request, url) {
  const referer = request.headers.get("referer") || "";
  let refererUrl;
  try {
    refererUrl = new URL(referer);
  } catch {
    return null;
  }
  // Root-relative fallback requests must come from a page served by this Worker.
  if (refererUrl.origin !== url.origin) return null;
  const match = refererUrl.pathname.match(/^\/g\/([^/?#]+)/);
  if (!match) return null;
  let host;
  try {
    host = decodeURIComponent(match[1]).toLowerCase();
  } catch {
    return null;
  }
  if (!isValidHost(host)) return null;
  return { host, path: url.pathname + url.search };
}

function proxiedTarget(target) {
  return PROXY_PREFIX + target.host + target.pathname + target.search + (target.hash || "");
}

function rewriteRef(raw, host) {
  const value = String(raw);
  const trimmed = value.trim();
  if (!trimmed) return value;
  if (/^(?:data|blob|javascript|about|mailto|tel|sms|magnet|file):/i.test(trimmed) || trimmed.startsWith("#"))
    return value;
  if (trimmed.startsWith("//")) {
    try {
      const target = new URL("https:" + trimmed);
      return PROXY_PREFIX + target.host + target.pathname + target.search + target.hash;
    } catch {
      return value;
    }
  }
  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith(PROXY_PREFIX) || trimmed.startsWith(WS_PREFIX)) return value;
    return PROXY_PREFIX + host + trimmed;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const target = new URL(trimmed);
      return PROXY_PREFIX + target.host + target.pathname + target.search + target.hash;
    } catch {
      return value;
    }
  }
  return value;
}

function rewriteCssUrls(css, host) {
  let out = css.replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)/gi, (match, dq, sq, bare) => {
    const raw = (dq !== undefined ? dq : sq !== undefined ? sq : bare || "").trim();
    if (!raw) return match;
    const next = rewriteRef(raw, host);
    if (next === raw) return match;
    return 'url("' + next.replace(/"/g, '\\"') + '")';
  });
  out = out.replace(/@import\s+(?:"([^"]+)"|'([^']+)')/gi, (match, dq, sq) => {
    const raw = dq !== undefined ? dq : sq;
    const next = rewriteRef(raw, host);
    if (next === raw) return match;
    return '@import "' + next.replace(/"/g, '\\"') + '"';
  });
  return out;
}

function buildShim(host) {
  const hostJson = JSON.stringify(host);
  return (
    '<script data-win11-relay>(function(){' +
    "var H=" + hostJson + ',O=location.origin,P="/g/"+H;' +
    "function toHttp(u){var s;try{s=String(u)}catch(e){return u}" +
    'if(!s||/^(data|blob|javascript|about|mailto|tel):/i.test(s)||s.charAt(0)==="#")return u;' +
    "var a;try{a=new URL(s,document.baseURI)}catch(e){return u}" +
    'if(a.protocol!=="http:"&&a.protocol!=="https:")return u;' +
    "if(a.origin===O){" +
    ' if(a.pathname.indexOf("/g/")===0||a.pathname.indexOf("/ws/")===0)return u;' +
    " return O+P+a.pathname+a.search+a.hash}" +
    'return O+"/g/"+a.host+a.pathname+a.search+a.hash}' +
    "function toWs(u){var a;try{a=new URL(String(u),document.baseURI)}catch(e){return u}" +
    'if(a.protocol!=="ws:"&&a.protocol!=="wss:")return u;var p=location.protocol==="https:"?"wss:":"ws:";' +
    'if(a.host===location.host){if(a.pathname.indexOf("/ws/")===0)return u;return p+"//"+location.host+"/ws/"+H+a.pathname+a.search}' +
    'return p+"//"+location.host+"/ws/"+a.host+a.pathname+a.search}' +
    "try{var f=window.fetch;if(f)window.fetch=function(input,init){try{" +
    'if(typeof input==="string"||input instanceof URL){input=toHttp(input)}' +
    'else if(input&&typeof input.url==="string"){var nu=toHttp(input.url);if(nu!==input.url){input=new Request(nu,input)}}' +
    "}catch(e){}return f.call(this,input,init)}}catch(e){}" +
    "try{var xo=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(){var a=Array.prototype.slice.call(arguments);" +
    "try{if(a.length>1)a[1]=toHttp(a[1])}catch(e){}return xo.apply(this,a)}}catch(e){}" +
    "try{if(navigator.sendBeacon){var sb=navigator.sendBeacon;navigator.sendBeacon=function(u,d){try{u=toHttp(u)}catch(e){}return sb.call(navigator,u,d)}}}catch(e){}" +
    "try{if(window.WebSocket){window.WebSocket=new Proxy(window.WebSocket,{construct:function(T,args){try{args[0]=toWs(args[0])}catch(e){}return new T(args[0],args[1])}})}}catch(e){}" +
    "try{if(window.EventSource){window.EventSource=new Proxy(window.EventSource,{construct:function(T,args){try{args[0]=toHttp(args[0])}catch(e){}return new T(args[0],args[1])}})}}catch(e){}" +
    "try{if(window.Worker){window.Worker=new Proxy(window.Worker,{construct:function(T,args){try{args[0]=toHttp(args[0])}catch(e){}return new T(args[0],args[1])}})}}catch(e){}" +
    "try{if(navigator.serviceWorker){navigator.serviceWorker.register=function(){return Promise.resolve({scope:location.origin+P,updateViaCache:\"none\",installing:null,waiting:null,active:null,addEventListener:function(){},removeEventListener:function(){},unregister:function(){return Promise.resolve(true)}})}}}catch(e){}" +
    "try{var sa=Element.prototype.setAttribute;Element.prototype.setAttribute=function(n,v){try{if(typeof v===\"string\"&&/^(src|href|poster|background|action|data-src)$/i.test(n))v=toHttp(v)}catch(e){}return sa.call(this,n,v)}}catch(e){}" +
    "try{var ps=history.pushState,rs=history.replaceState;" +
    'function fs(u){try{var a=new URL(String(u),document.baseURI);if(a.origin===O&&a.pathname.indexOf("/g/")!==0&&a.pathname.indexOf("/ws/")!==0)return O+P+a.pathname+a.search+a.hash}catch(e){}return u}' +
    "history.pushState=function(s,t,u){if(u!==undefined&&u!==null)u=fs(u);return ps.call(history,s,t,u)};" +
    "history.replaceState=function(s,t,u){if(u!==undefined&&u!==null)u=fs(u);return rs.call(history,s,t,u)}}catch(e){}" +
    "function wrap(ctor,prop){try{var d=Object.getOwnPropertyDescriptor(ctor.prototype,prop);if(!d||!d.set||!d.configurable)return;" +
    'Object.defineProperty(ctor.prototype,prop,{configurable:true,enumerable:d.enumerable,get:d.get,set:function(v){try{if(typeof v==="string")v=toHttp(v)}catch(e){}return d.set.call(this,v)}})}catch(e){}}' +
    'wrap(window.HTMLImageElement,"src");wrap(window.HTMLScriptElement,"src");wrap(window.HTMLMediaElement,"src");wrap(window.HTMLSourceElement,"src");wrap(window.HTMLLinkElement,"href");wrap(window.HTMLIFrameElement,"src");' +
    "})();</script>"
  );
}

const ATTR_RE =
  /(\s(?:src|href|poster|action|formaction|data-src|data-href|data-url|data-main|background|xlink:href|srcset|imagesrcset))\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi;

function rewriteAttributes(text, host) {
  return text.replace(ATTR_RE, (match, name, dq, sq, bare) => {
    const raw = dq !== undefined ? dq : sq !== undefined ? sq : bare;
    const quote = dq !== undefined ? '"' : sq !== undefined ? "'" : '"';
    const attr = name.trim().toLowerCase();
    let next;
    if (attr === "srcset" || attr === "imagesrcset") {
      next = raw
        .split(",")
        .map((part) => {
          const candidate = part.trim().match(/^(\S+)(\s+.*)?$/);
          if (!candidate) return part;
          const replaced = rewriteRef(candidate[1], host);
          return replaced === candidate[1] ? part : replaced + (candidate[2] || "");
        })
        .join(", ");
    } else {
      next = rewriteRef(raw, host);
    }
    return next === raw ? match : name + "=" + quote + next + quote;
  });
}

const stripIntegrity = (text) =>
  text.replace(/\sintegrity\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");

// Rewrite plain markup: drop CSP and referrer meta tags, strip SRI hashes (the
// relayed files change), rewrite URL attributes and CSS url() references.
function rewriteMarkup(text, host) {
  let out = text.replace(/<meta\b[^>]*http-equiv\s*=\s*["']?content-security-policy["']?[^>]*>/gi, "");
  out = out.replace(/<meta\b[^>]*name\s*=\s*["']?referrer["']?[^>]*>/gi, "");
  out = stripIntegrity(out);
  out = rewriteAttributes(out, host);
  return rewriteCssUrls(out, host);
}

function rewriteHtml(html, host) {
  const blockRe = /<script\b[^>]*>[\s\S]*?<\/script\s*>|<style\b[^>]*>[\s\S]*?<\/style\s*>/gi;
  let out = "";
  let last = 0;
  let match;
  while ((match = blockRe.exec(html))) {
    out += rewriteMarkup(html.slice(last, match.index), host);
    const block = match[0];
    const openEnd = block.indexOf(">");
    const openTag = block.slice(0, openEnd + 1);
    if (/^<script/i.test(block)) {
      // Keep code inside <script> untouched: rewriting it breaks inline JS.
      out += rewriteAttributes(stripIntegrity(openTag), host) + block.slice(openEnd + 1);
    } else {
      const closeAt = block.toLowerCase().lastIndexOf("</style");
      const css = block.slice(openEnd + 1, closeAt);
      out += rewriteAttributes(openTag, host) + rewriteCssUrls(css, host) + block.slice(closeAt);
    }
    last = blockRe.lastIndex;
  }
  out += rewriteMarkup(html.slice(last), host);
  const inject = buildShim(host);
  if (/<head\b[^>]*>/i.test(out)) out = out.replace(/<head\b[^>]*>/i, (m) => m + inject);
  else if (/<html\b[^>]*>/i.test(out)) out = out.replace(/<html\b[^>]*>/i, (m) => m + "<head>" + inject + "</head>");
  else if (/<script\b/i.test(out)) out = out.replace(/<script\b/i, (m) => inject + m);
  else out = inject + out;
  return out;
}

function decodeText(bytes, contentType) {
  const declared = (contentType.match(/charset=["']?([^;"'\s]+)/i) || [])[1];
  let charset = declared || "utf-8";
  if (!declared) {
    const head = new TextDecoder("latin1").decode(bytes.subarray(0, 2048));
    const meta = head.match(/<meta[^>]+charset=["']?\s*([a-z0-9_-]+)/i);
    if (meta) charset = meta[1];
  }
  try {
    return new TextDecoder(charset).decode(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}

function rewriteCookie(cookie, host) {
  const parts = cookie.split(";").map((part) => part.trim()).filter(Boolean);
  const kept = [];
  let hasPath = false;
  let sameSiteNone = false;
  let hasSecure = false;
  for (const part of parts) {
    const lower = part.toLowerCase();
    if (lower.startsWith("domain=")) continue;
    if (lower.startsWith("path=")) {
      let cookiePath = part.slice(5).trim() || "/";
      if (!cookiePath.startsWith("/")) cookiePath = "/" + cookiePath;
      // Scope cookies to this game's relay prefix so games cannot read each other's cookies.
      kept.push("Path=" + PROXY_PREFIX + host + cookiePath);
      hasPath = true;
      continue;
    }
    if (lower.startsWith("partitioned")) continue;
    if (lower === "secure") hasSecure = true;
    if (lower.replace(/\s+/g, "") === "samesite=none") sameSiteNone = true;
    kept.push(part);
  }
  if (!hasPath) kept.push("Path=" + PROXY_PREFIX + host + "/");
  if (sameSiteNone && !hasSecure) kept.push("Secure");
  return kept.join("; ");
}

function cleanHeaders(source, host, { dropValidators = false } = {}) {
  const headers = new Headers();
  for (const [key, value] of source) {
    const lower = key.toLowerCase();
    if (STRIP_RESPONSE_HEADERS.has(lower)) continue;
    if (dropValidators && (lower === "etag" || lower === "last-modified" || lower === "content-md5" || lower === "digest"))
      continue;
    headers.set(key, value);
  }
  let cookies = [];
  try {
    cookies = typeof source.getSetCookie === "function" ? source.getSetCookie() : [];
  } catch {
    cookies = [];
  }
  if (!cookies.length) {
    const single = source.get("set-cookie");
    if (single) cookies = [single];
  }
  for (const cookie of cookies) headers.append("set-cookie", rewriteCookie(cookie, host));
  return headers;
}

function upstreamHeaders(request, target) {
  const headers = new Headers();
  for (const [name, value] of request.headers) {
    const lower = name.toLowerCase();
    if (STRIP_REQUEST_HEADERS.has(lower)) continue;
    if (lower === "referer" || lower === "origin") continue;
    headers.set(name, value);
  }
  headers.set("referer", target.href);
  if (request.method !== "GET" && request.method !== "HEAD") headers.set("origin", target.origin);
  if (!headers.has("user-agent")) headers.set("user-agent", BROWSER_UA);
  return headers;
}

async function proxyWebSocket(request, host, pathWithQuery) {
  const target = "https://" + host + pathWithQuery;
  const upstream = new Request(target, request);
  upstream.headers.delete("host");
  upstream.headers.delete("cf-connecting-ip");
  upstream.headers.delete("cf-ray");
  upstream.headers.set("origin", "https://" + host);
  return fetch(upstream);
}

async function proxyHttp(request, host, pathWithQuery) {
  const target = new URL("https://" + host + pathWithQuery);
  const method = request.method;
  const headers = upstreamHeaders(request, target);
  const init = { method, headers, redirect: "manual" };
  if (method !== "GET" && method !== "HEAD" && request.body) init.body = request.body;
  let upstream;
  try {
    upstream = await fetch(target.href, init);
  } catch (error) {
    const reason = error && error.message ? error.message : String(error);
    return new Response("win11-game-relay: could not reach " + target.origin + " (" + reason + ")\n", {
      status: 502,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }
  if (upstream.status >= 300 && upstream.status < 400) {
    const location = upstream.headers.get("location");
    const responseHeaders = cleanHeaders(upstream.headers, host);
    if (location) {
      try {
        const next = new URL(location, target);
        if (next.protocol === "http:" || next.protocol === "https:") responseHeaders.set("location", proxiedTarget(next));
      } catch {
        responseHeaders.set("location", location);
      }
    }
    return new Response(null, { status: upstream.status, statusText: upstream.statusText, headers: responseHeaders });
  }
  const contentType = (upstream.headers.get("content-type") || "").toLowerCase();
  const isHtml = contentType.includes("text/html") || contentType.includes("application/xhtml+xml");
  const isCss = contentType.includes("text/css");
  if ((isHtml || isCss) && upstream.status === 200 && method !== "HEAD") {
    const buffer = await upstream.arrayBuffer();
    if (buffer.byteLength <= MAX_REWRITE_BYTES) {
      const text = decodeText(new Uint8Array(buffer), contentType);
      const body = isHtml ? rewriteHtml(text, host) : rewriteCssUrls(text, host);
      const responseHeaders = cleanHeaders(upstream.headers, host, { dropValidators: true });
      responseHeaders.set("content-type", contentType.split(";")[0].trim() + "; charset=utf-8");
      responseHeaders.set("cache-control", "no-store");
      return new Response(body, { status: 200, statusText: upstream.statusText, headers: responseHeaders });
    }
  }
  const responseHeaders = cleanHeaders(upstream.headers, host);
  return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: responseHeaders });
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/__health") {
      return new Response(JSON.stringify({ ok: true, service: "win11-game-relay", version: 1 }), {
        headers: { "content-type": "application/json", "cache-control": "no-store" },
      });
    }
    const parsed = parseProxyPath(url.pathname);
    let host, pathWithQuery, ws;
    if (parsed) {
      host = parsed.host;
      pathWithQuery = parsed.path + url.search;
      ws = parsed.ws;
    } else {
      const fallback = proxyFromReferer(request, url);
      if (fallback) {
        host = fallback.host;
        pathWithQuery = fallback.path;
        ws = false;
      }
    }
    if (!host) {
      if (url.pathname === "/") {
        return new Response(
          "win11-game-relay\n\nOpen a Store game from win11React, or use /g/<host>/<path>.\n",
          { status: 200, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } },
        );
      }
      return new Response("win11-game-relay: unknown path\n", {
        status: 404,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }
    const wantsUpgrade = (request.headers.get("upgrade") || "").toLowerCase() === "websocket";
    if (ws && !wantsUpgrade) {
      return new Response("win11-game-relay: websocket upgrade required\n", {
        status: 426,
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
      });
    }
    if (ws || wantsUpgrade) {
      try {
        return await proxyWebSocket(request, host, pathWithQuery);
      } catch (error) {
        const reason = error && error.message ? error.message : String(error);
        return new Response("win11-game-relay: websocket failed (" + reason + ")\n", {
          status: 502,
          headers: { "content-type": "text/plain; charset=utf-8" },
        });
      }
    }
    return proxyHttp(request, host, pathWithQuery);
  },
};
