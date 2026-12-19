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
  // Games may use service workers (CRACK streams its split files), but
  // stripping this header keeps their scope inside their own /g/<host>/ path.
  "service-worker-allowed",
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
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+(?::\d{1,5})?$/.test(host))
    return false;
  const name = host.split(":")[0];
  if (name === "localhost" || name.endsWith(".localhost") || name.endsWith(".local") || name.endsWith(".internal"))
    return false;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(name)) return false;
  return true;
}

// Ports other than 443 are only allowed on /ws/ paths for the Photon game
// servers (for example Smash Karts connects to ns.photonengine.io:19093).
const PHOTON_WS_PORTS = new Set(["19093", "9093", "4530", "4531", "4532", "4533"]);

function isPhotonHost(name) {
  return (
    name === "photonengine.io" ||
    name.endsWith(".photonengine.io") ||
    name === "exitgames.com" ||
    name.endsWith(".exitgames.com") ||
    name === "photonindustries.io" ||
    name.endsWith(".photonindustries.io")
  );
}

function portAllowed(ws, host) {
  const match = host.match(/:(\d+)$/);
  if (!match) return true;
  const port = Number(match[1]);
  if (port < 1 || port > 65535) return false;
  if (port === 443) return true;
  if (!ws) return false;
  return PHOTON_WS_PORTS.has(match[1]) && isPhotonHost(host.slice(0, match.index));
}

// Read the game host from a /g/<host>/... path.
function gameHostFromPath(pathname) {
  const match = pathname.match(/^\/g\/([^/?#]+)/);
  if (!match) return null;
  try {
    const host = decodeURIComponent(match[1]).toLowerCase();
    return isValidHost(host) ? host : null;
  } catch {
    return null;
  }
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
  if (!isValidHost(host) || !portAllowed(ws, host)) return null;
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
  const host = gameHostFromPath(refererUrl.pathname);
  if (!host || !portAllowed(false, host)) return null;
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

const IMPORT_MAP_REWRITES = {
  "https://esm.sh/": PROXY_PREFIX + "esm.sh/",
};

function buildShim(host) {
  const hostJson = JSON.stringify(host);
  return String.raw`<script data-win11-relay>(function(){
var H=${hostJson},O=location.origin,P="/g/"+H;
function toHttp(u){var s;try{s=String(u)}catch(e){return u}
if(!s||/^(data|blob|javascript|about|mailto|tel):/i.test(s)||s.charAt(0)==="#")return u;
var a;try{a=new URL(s,document.baseURI)}catch(e){return u}
if(a.protocol!=="http:"&&a.protocol!=="https:")return u;
if(a.origin===O){
 if(a.pathname.indexOf("/g/")===0||a.pathname.indexOf("/ws/")===0)return u;
 return O+P+a.pathname+a.search+a.hash}
return O+"/g/"+a.host+a.pathname+a.search+a.hash}
function toWs(u){var a;try{a=new URL(String(u),document.baseURI)}catch(e){return u}
if(a.protocol!=="ws:"&&a.protocol!=="wss:")return u;var p=location.protocol==="https:"?"wss:":"ws:";
if(a.host===location.host){if(a.pathname.indexOf("/ws/")===0)return u;return p+"//"+location.host+"/ws/"+H+a.pathname+a.search}
return p+"//"+location.host+"/ws/"+a.host+a.pathname+a.search}
function toCss(t){try{return String(t).replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)/gi,function(m,a,b,c){var r=(a!==undefined?a:b!==undefined?b:c||"").trim();if(!r||r.charAt(0)==="#"||/^(data|blob):/i.test(r))return m;var n=toHttp(r);if(n===r)return m;return 'url("'+String(n).replace(/"/g,'\\"')+'")';}).replace(/@import\s+(?:"([^"]+)"|'([^']+)')/gi,function(m,a,b){var r=a!==undefined?a:b;var n=toHttp(r);return n===r?m:'@im'+'port "'+n+'"';});}catch(e){return t}}
try{var f=window.fetch;if(f)window.fetch=function(input,init){try{
if(typeof input==="string"||input instanceof URL){input=toHttp(input)}
else if(input&&typeof input.url==="string"){var nu=toHttp(input.url);if(nu!==input.url){input=new Request(nu,input)}}
}catch(e){}return f.call(this,input,init)}}catch(e){}
try{var xo=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(){var a=Array.prototype.slice.call(arguments);
try{if(a.length>1)a[1]=toHttp(a[1])}catch(e){}return xo.apply(this,a)}}catch(e){}
try{if(navigator.sendBeacon){var sb=navigator.sendBeacon;navigator.sendBeacon=function(u,d){try{u=toHttp(u)}catch(e){}return sb.call(navigator,u,d)}}}catch(e){}
try{if(window.WebSocket){window.WebSocket=new Proxy(window.WebSocket,{construct:function(T,args){try{args[0]=toWs(args[0])}catch(e){}return Reflect.construct(T,args)}})}}catch(e){}
try{if(window.EventSource){window.EventSource=new Proxy(window.EventSource,{construct:function(T,args){try{args[0]=toHttp(args[0])}catch(e){}return Reflect.construct(T,args)}})}}catch(e){}
try{if(window.Worker){window.Worker=new Proxy(window.Worker,{construct:function(T,args){try{args[0]=toHttp(args[0])}catch(e){}return Reflect.construct(T,args)}})}}catch(e){}
try{var A=window.Audio;if(A)window.Audio=new Proxy(A,{construct:function(T,args){try{if(args.length&&typeof args[0]==="string")args[0]=toHttp(args[0])}catch(e){}return Reflect.construct(T,args)},apply:function(T,th,args){try{if(args.length&&typeof args[0]==="string")args[0]=toHttp(args[0])}catch(e){}return Reflect.apply(T,th,args)}})}catch(e){}
try{var sa=Element.prototype.setAttribute;Element.prototype.setAttribute=function(n,v){try{if(typeof v==="string"){var k=String(n).toLowerCase();if(k==="style")v=toCss(v);else if(k==="srcset"||k==="imagesrcset")v=v.split(",").map(function(x){var m=x.trim().match(/^(\S+)(\s+.*)?$/);if(!m)return x;var u=toHttp(m[1]);return u===m[1]?x:u+(m[2]||"")}).join(", ");else if(/^(src|href|poster|background|action|formaction|data-src|data-href|data-url|data-main|xlink:href)$/i.test(k))v=toHttp(v)}}catch(e){}return sa.call(this,n,v)}}catch(e){}
try{var ps=history.pushState,rs=history.replaceState;
function fs(u){try{var a=new URL(String(u),document.baseURI);if(a.origin===O&&a.pathname.indexOf("/g/")!==0&&a.pathname.indexOf("/ws/")!==0)return O+P+a.pathname+a.search+a.hash}catch(e){}return u}
history.pushState=function(s,t,u){if(u!==undefined&&u!==null)u=fs(u);return ps.call(history,s,t,u)};
history.replaceState=function(s,t,u){if(u!==undefined&&u!==null)u=fs(u);return rs.call(history,s,t,u)}}catch(e){}
function wrap(ctor,prop){try{var d=Object.getOwnPropertyDescriptor(ctor.prototype,prop);if(!d||!d.set||!d.configurable)return;
Object.defineProperty(ctor.prototype,prop,{configurable:true,enumerable:d.enumerable,get:d.get,set:function(v){try{if(typeof v==="string")v=toHttp(v)}catch(e){}return d.set.call(this,v)}})}catch(e){}}
wrap(window.HTMLImageElement,"src");wrap(window.HTMLScriptElement,"src");wrap(window.HTMLMediaElement,"src");wrap(window.HTMLSourceElement,"src");wrap(window.HTMLLinkElement,"href");wrap(window.HTMLIFrameElement,"src");
try{var ac=Node.prototype.appendChild;Node.prototype.appendChild=function(c){try{
if(c&&c.nodeType===3&&this&&this.nodeType===1&&this.tagName==="STYLE"){if(typeof c.data==="string")c.data=toCss(c.data)}
else if(c&&c.nodeType===1&&c.tagName==="STYLE"){for(var i=0;i<c.childNodes.length;i++){var x=c.childNodes[i];if(x.nodeType===3&&typeof x.data==="string")x.data=toCss(x.data)}}
}catch(e){}return ac.call(this,c)}}catch(e){}
try{var ib=Node.prototype.insertBefore;Node.prototype.insertBefore=function(c,r){try{
if(c&&c.nodeType===1&&c.tagName==="STYLE"){for(var i=0;i<c.childNodes.length;i++){var x=c.childNodes[i];if(x.nodeType===3&&typeof x.data==="string")x.data=toCss(x.data)}}
}catch(e){}return ib.call(this,c,r)}}catch(e){}
try{var tc=Object.getOwnPropertyDescriptor(Node.prototype,"textContent");if(tc&&tc.set&&tc.configurable)Object.defineProperty(Node.prototype,"textContent",{configurable:true,enumerable:tc.enumerable,get:tc.get,set:function(v){try{if(this&&this.nodeType===1&&this.tagName==="STYLE"&&typeof v==="string")v=toCss(v)}catch(e){}return tc.set.call(this,v)}})}catch(e){}
try{var ih=Object.getOwnPropertyDescriptor(Element.prototype,"innerHTML");if(ih&&ih.set&&ih.configurable)Object.defineProperty(Element.prototype,"innerHTML",{configurable:true,enumerable:ih.enumerable,get:ih.get,set:function(v){try{if(this&&this.tagName==="STYLE"&&typeof v==="string")v=toCss(v)}catch(e){}return ih.set.call(this,v)}})}catch(e){}
try{var ir=CSSStyleSheet.prototype.insertRule;CSSStyleSheet.prototype.insertRule=function(r){try{if(typeof r==="string"&&(r.indexOf("url(")>=0||r.indexOf("@import")>=0))r=toCss(r)}catch(e){}return ir.apply(this,arguments)}}catch(e){}
try{var sp=CSSStyleDeclaration.prototype.setProperty;CSSStyleDeclaration.prototype.setProperty=function(n,v,p){try{if(typeof v==="string"&&(v.indexOf("url(")>=0||v.indexOf("@import")>=0))v=toCss(v)}catch(e){}return sp.apply(this,arguments)}}catch(e){}
try{if(window.FontFace)window.FontFace=new Proxy(window.FontFace,{construct:function(T,args){try{if(args.length>1&&typeof args[1]==="string")args[1]=toCss(args[1])}catch(e){}return Reflect.construct(T,args)}})}catch(e){}
})();</script>`;
}

function mergeImportMap(body) {
  const closeAt = body.toLowerCase().lastIndexOf("</script");
  const text = body.slice(0, closeAt);
  const tail = body.slice(closeAt);
  try {
    const map = JSON.parse(text);
    if (map && typeof map === "object") {
      if (!map.imports || typeof map.imports !== "object") map.imports = {};
      for (const [key, value] of Object.entries(IMPORT_MAP_REWRITES)) {
        if (!(key in map.imports)) map.imports[key] = value;
      }
      return JSON.stringify(map).replace(/</g, "\\u003c") + tail;
    }
  } catch {
    // Keep an import map we cannot parse as it is.
  }
  return body;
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

// Full documents get the import map and runtime shim. HTML fragments (for
// example game template files) must stay script-free: some games parse their
// text and treat anything extra as markup or directives.
function isHtmlFragment(html) {
  return !/<(?:!doctype\s+html|html[\s>]|head[\s>]|body[\s>])/i.test(html);
}

function rewriteHtml(html, host, injectShim) {
  const blockRe = /<script\b[^>]*>[\s\S]*?<\/script\s*>|<style\b[^>]*>[\s\S]*?<\/style\s*>/gi;
  let out = "";
  let last = 0;
  let match;
  let importMapFound = false;
  while ((match = blockRe.exec(html))) {
    out += rewriteMarkup(html.slice(last, match.index), host);
    const block = match[0];
    const openEnd = block.indexOf(">");
    const openTag = block.slice(0, openEnd + 1);
    if (/^<script/i.test(block)) {
      let scriptRest = block.slice(openEnd + 1);
      if (/\btype\s*=\s*["']?importmap["']?/i.test(openTag)) {
        importMapFound = true;
        scriptRest = mergeImportMap(scriptRest);
      }
      // Keep code inside <script> untouched: rewriting it breaks inline JS.
      out += rewriteAttributes(stripIntegrity(openTag), host) + scriptRest;
    } else {
      const closeAt = block.toLowerCase().lastIndexOf("</style");
      const css = block.slice(openEnd + 1, closeAt);
      out += rewriteAttributes(openTag, host) + rewriteCssUrls(css, host) + block.slice(closeAt);
    }
    last = blockRe.lastIndex;
  }
  out += rewriteMarkup(html.slice(last), host);
  if (!injectShim) return out;
  const importMapTag = importMapFound
    ? ""
    : '<script type="importmap" data-win11-relay-map>' +
      JSON.stringify({ imports: IMPORT_MAP_REWRITES }) +
      "</script>";
  const inject = importMapTag + buildShim(host);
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

// esm.sh modules can import dependencies with root-relative paths such as
// "/base64-js@1.5.1/es2022/base64-js.mjs". On the relay that path would leave
// the /g/<host>/ prefix, so point those imports back at the module host.
function rewriteModuleImports(code, host) {
  const prefix = PROXY_PREFIX + host + "/";
  return code
    .replace(/(\b(?:from|import)\s*\(\s*)(["'])\/(?!\/)/g, (match, lead, quote) => lead + quote + prefix)
    .replace(/(\b(?:from|import)\s*)(["'])\/(?!\/)/g, (match, lead, quote) => lead + quote + prefix);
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

function contentSecurityPolicy(workerOrigin) {
  const wsOrigin = workerOrigin.replace(/^http/, "ws");
  return [
    "default-src 'self' data: blob:",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob: data:",
    "style-src 'self' 'unsafe-inline' blob: data:",
    "img-src 'self' data: blob:",
    "font-src 'self' data: blob:",
    "media-src 'self' data: blob:",
    "connect-src 'self' " + wsOrigin + " data: blob:",
    "frame-src 'self' blob: data:",
    "worker-src 'self' blob: data:",
    "child-src 'self' blob: data:",
    "object-src 'self' blob: data:",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

// Poki's SDK tells its API which page hosts the game (href/referrer query
// parameters) and returns game data only for allowed sites. The SDK runs on the
// relay, so map relay URLs in those parameters back to the true game origin.
function unrelayPokiParam(raw, workerOrigin) {
  try {
    const parsed = new URL(raw);
    if (parsed.origin !== workerOrigin) return raw;
    const host = gameHostFromPath(parsed.pathname);
    if (!host) return raw;
    const rest = parsed.pathname.match(/^\/g\/[^/]+(\/.*)?$/);
    return "https://" + host + ((rest && rest[1]) || "/") + parsed.search + parsed.hash;
  } catch {
    return raw;
  }
}

function rewritePokiTarget(target, workerOrigin) {
  if (target.hostname !== "devs-api.poki.com") return;
  for (const key of ["href", "referrer"]) {
    const value = target.searchParams.get(key);
    if (!value) continue;
    const next = unrelayPokiParam(value, workerOrigin);
    if (next !== value) target.searchParams.set(key, next);
  }
}

function gameHostFromRequest(request, workerOrigin) {
  try {
    const ref = new URL(request.headers.get("referer") || "");
    if (ref.origin !== workerOrigin) return null;
    return gameHostFromPath(ref.pathname);
  } catch {
    return null;
  }
}

// The InMobi consent manager (cmp.inmobi.com) puts the page hostname in its
// request URLs. Through the relay that is the Worker hostname, which the
// service does not know, so it answers 204 and the game stalls on its loading
// screen. Swap in the game host from the request Referer.
function rewriteCmpTarget(target, request, workerOrigin) {
  if (target.hostname !== "cmp.inmobi.com" && target.hostname !== "api.cmp.inmobi.com") return;
  const workerHost = new URL(workerOrigin).hostname;
  if (!target.pathname.includes(workerHost) && !target.search.includes(workerHost)) return;
  const gameHost = gameHostFromRequest(request, workerOrigin);
  if (!gameHost) return;
  target.pathname = target.pathname.split(workerHost).join(gameHost);
  target.search = target.search.split(workerHost).join(gameHost);
}

async function proxyHttp(request, host, pathWithQuery, workerOrigin) {
  const target = new URL("https://" + host + pathWithQuery);
  rewritePokiTarget(target, workerOrigin);
  rewriteCmpTarget(target, request, workerOrigin);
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
  const isModuleJs = host === "esm.sh" && /(java|ecma)script/.test(contentType);
  // Fetch/XHR responses are HTML fragments (for example game template files).
  // They get URL rewrites but no import map or runtime shim. Fall back to the
  // markup shape when the browser sends no Sec-Fetch-Dest header.
  const fetchDest = (request.headers.get("sec-fetch-dest") || "").toLowerCase();
  const isFragment = (text) =>
    fetchDest
      ? fetchDest !== "document" && fetchDest !== "iframe" && fetchDest !== "frame"
      : isHtmlFragment(text);
  if ((isHtml || isCss || isModuleJs) && upstream.status === 200 && method !== "HEAD") {
    const buffer = await upstream.arrayBuffer();
    if (buffer.byteLength <= MAX_REWRITE_BYTES) {
      const text = decodeText(new Uint8Array(buffer), contentType);
      const body = isHtml
        ? rewriteHtml(text, host, !isFragment(text))
        : isCss
          ? rewriteCssUrls(text, host)
          : rewriteModuleImports(text, host);
      const responseHeaders = cleanHeaders(upstream.headers, host, { dropValidators: true });
      responseHeaders.set("content-type", contentType.split(";")[0].trim() + "; charset=utf-8");
      responseHeaders.set("cache-control", "no-store");
      if (isHtml) responseHeaders.set("content-security-policy", contentSecurityPolicy(workerOrigin));
      return new Response(body, { status: 200, statusText: upstream.statusText, headers: responseHeaders });
    }
  }
  const responseHeaders = cleanHeaders(upstream.headers, host);
  if (isHtml) responseHeaders.set("content-security-policy", contentSecurityPolicy(workerOrigin));
  return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: responseHeaders });
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/__health") {
      return new Response(JSON.stringify({ ok: true, service: "win11-game-relay", version: 6 }), {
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
    return proxyHttp(request, host, pathWithQuery, url.origin);
  },
};
