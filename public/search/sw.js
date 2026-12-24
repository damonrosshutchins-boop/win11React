// GitHub Pages-compatible worker bootstrap. win11React search-only copy:
// the arcade Cookie Clicker and Paper Mario hooks are removed.
// Never let a missing or broken dependency abort service-worker installation.
(() => {
  const root = new URL("./", self.location.href);
  // Keep in sync with package.json and the page clients. Changing this import
  // makes the browser install a worker that matches the new Scramjet runtime.
  const RUNTIME_VERSION = "2.1.4";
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
  // Spotify's free web player serves ads from its own hosts and CDNs, which the
  // general list above does not cover. Block Spotify's first-party ad and
  // tracking hosts and the ad-audio paths used by uBlock Origin's Spotify
  // filters. A blocked audio request gets a silent 1-second MP4 (the same idea
  // as uBlock Origin's noop-1s.mp4 redirect) and any other blocked request gets
  // an empty 200, so the player moves on instead of stalling on a failed ad.
  const SPOTIFY_AD_HOSTS = /^(?:(?:audio-ads|ads-akp|ads-fa|adstudio|adeventtracker|pixel|pixel-static|aet)\.spotify\.com|(?:ads-fa|mp3ad|adstudio-assets)\.scdn\.co|adstudio-assets\.spotifycdn\.com)$/;
  // One second of silent AAC audio in an MP4 container.
  const SILENT_MP4_B64 = "AAAAHGZ0eXBpc29tAAACAGlzb21pc28ybXA0MQAAA7ttb292AAAAbG12aGQAAAAAAAAAAAAAAAAAAKxEAACsRAABAAABAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAC5XRyYWsAAABcdGtoZAAAAAMAAAAAAAAAAAAAAAEAAAAAAACsRAAAAAAAAAAAAAAAAQEAAAAAAQAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAACRlZHRzAAAAHGVsc3QAAAAAAAAAAQAArEQAAAQAAAEAAAAAAl1tZGlhAAAAIG1kaGQAAAAAAAAAAAAAAAAAAKxEAAC0AFXEAAAAAAAtaGRscgAAAAAAAAAAc291bgAAAAAAAAAAAAAAAFNvdW5kSGFuZGxlcgAAAAIIbWluZgAAABBzbWhkAAAAAAAAAAAAAAAkZGluZgAAABxkcmVmAAAAAAAAAAEAAAAMdXJsIAAAAAEAAAHMc3RibAAAAH5zdHNkAAAAAAAAAAEAAABubXA0YQAAAAAAAAABAAAAAAAAAAAAAQAQAAAAAKxEAAAAAAA2ZXNkcwAAAAADgICAJQABAASAgIAXQBUAAAAAAF3AAAAF5AWAgIAFEghW5QAGgICAAQIAAAAUYnRydAAAAAAAAF3AAAAF5AAAABhzdHRzAAAAAAAAAAEAAAAtAAAEAAAAABxzdHNjAAAAAAAAAAEAAAABAAAALQAAAAEAAADIc3RzegAAAAAAAAAAAAAALQAAABUAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAABRzdGNvAAAAAAAAAAEAAAPnAAAAGnNncGQBAAAAcm9sbAAAAAIAAAAB//8AAAAcc2JncAAAAAByb2xsAAAAAQAAAC0AAAABAAAAYnVkdGEAAABabWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAbWRpcmFwcGwAAAAAAAAAAAAAAAAtaWxzdAAAACWpdG9vAAAAHWRhdGEAAAABAAAAAExhdmY2My4xNi4xMDAAAAAIZnJlZQAAAM1tZGF03gIATGF2YzYzLjI0LjEwMAAAAEAOAAAgBwAAIAcAACAHAAAgBwAAIAcAACAHAAAgBwAAIAcAACAHAAAgBwAAIAcAACAHAAAgBwAAIAcAACAHAAAgBwAAIAcAACAHAAAgBwAAIAcAACAHAAAgBwAAIAcAACAHAAAgBwAAIAcAACAHAAAgBwAAIAcAACAHAAAgBwAAIAcAACAHAAAgBwAAIAcAACAHAAAgBwAAIAcAACAHAAAgBwAAIAcAACAHAAAgBwAAIAc=";
  let silentMp4 = null;
  function silentMp4Bytes() {
    if (!silentMp4) {
      const raw = atob(SILENT_MP4_B64);
      silentMp4 = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) silentMp4[i] = raw.charCodeAt(i);
    }
    return silentMp4;
  }
  function isSpotifyAdAudio(target) {
    const host = target.hostname.toLowerCase();
    const path = target.pathname;
    if (host === "adstudio-assets.scdn.co" || host === "adstudio-assets.spotifycdn.com")
      return /^\/audio\//i.test(path);
    if (host === "scdn.co" || host.endsWith(".scdn.co")) return /^\/(?:mp3|mp3-ad)\//i.test(path);
    return false;
  }
  function spotifyAdResponse(request) {
    const target = encodedTarget(request.url);
    if (!target) return null;
    const host = target.hostname.toLowerCase();
    const adHost = SPOTIFY_AD_HOSTS.test(host);
    const adAudio = isSpotifyAdAudio(target);
    if (!adHost && !adAudio) return null;
    // Every method is answered here, so tracking beacons sent with POST or
    // sendBeacon never reach the relay either.
    console.info("[Seuss ad block]", request.method, host + target.pathname);
    const dest = request.destination || "";
    const media = adAudio || dest === "audio" || dest === "video" || request.headers.has("range");
    if (media && request.method === "GET") {
      const body = silentMp4Bytes();
      return new Response(body, {
        status: 200,
        headers: { "content-type": "audio/mp4", "cache-control": "no-store" }
      });
    }
    // Empty 200: no visible network error, and nothing for a script, beacon,
    // XHR or prefetch to act on. HEAD replies carry no body automatically.
    return new Response(null, {
      status: 200,
      headers: { "content-type": "text/plain", "cache-control": "no-store" }
    });
  }
  // Spotify's free web player shows ad slots and Premium upsell banners around
  // the player. The worker already blocks Spotify's ad requests above; this
  // small style hides the ad boxes, ad cards and Premium upsell prompts that
  // remain, plus the "Advertisement" label in the now-playing bar. It leaves
  // the player, library, search, footer and login controls alone: only precise
  // Spotify hooks are used, so unrelated elements are never matched. Proxied
  // hrefs are routed and percent-encoded by Scramjet, so the one href rule
  // matches only the plain ref name, never a slash or equals sign. The style
  // sits in the first cascade layer: important declarations in an earlier layer
  // win, so these rules also beat Spotify's own @layer encore rules that use
  // !important. It goes after <meta charset> so the encoding hint stays in the
  // first 1024 bytes the HTML prescan reads, and before Spotify's stylesheet so
  // its layer is declared first.
  const SPOTIFY_HOST = "open.spotify.com";
  const SPOTIFY_PAGE_STYLE = `<style id="seuss-spotify-hide-ads">
@layer seuss-spotify-hide {
  [data-testid="ad-slot-container"],
  [data-testid="ad-container"],
  [data-testid="ad-companion-card"],
  [data-testid="ad-countdown-timer"],
  [data-testid="ad-link"],
  [data-testid="scroll-card-ad"],
  [data-context-item-type="ad"],
  [data-testid="context-item-info-ad-title"],
  [data-testid="context-item-info-ad-subtitle"],
  [data-testid="upgrade-button"],
  [data-testid*="upsell" i],
  [data-testid="signup-bar"],
  a[href*="web_loggedin_upgrade_menu" i] {
    display: none !important;
  }
}
</style>`;
  function patchSpotifyPage(html, page) {
    if (page.hostname.toLowerCase() !== SPOTIFY_HOST) return html;
    const charset = /<meta\b[^>]*\bcharset\s*=[^>]*>/i.exec(html);
    const firstCss = /<link\b[^>]*\brel\s*=\s*["']?stylesheet\b|<style\b/i.exec(html);
    let at = -1;
    if (charset && (!firstCss || charset.index < firstCss.index)) at = charset.index + charset[0].length;
    if (at < 0) {
      const head = /<head\b[^>]*>/i.exec(html) || /<html\b[^>]*>/i.exec(html);
      if (head) at = head.index + head[0].length;
    }
    if (at < 0) return SPOTIFY_PAGE_STYLE + html;
    return html.slice(0, at) + SPOTIFY_PAGE_STYLE + html.slice(at);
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
  // CRACK is a Unity WebGPU build. When the browser offers no WebGPU adapter,
  // Unity starts a Null graphics device, downloads the whole build and shows a
  // black screen. Give the browser a software adapter when it has one, and check
  // for an adapter before the build starts so a clear message replaces the black
  // screen and the large download.
  const CRACK_WEBGPU_HOOK =
    "<script>(function(){try{var g=navigator.gpu;" +
    "if(!g||typeof g.requestAdapter!==\"function\"||g.__seussWebGPU)return;" +
    "var ask=g.requestAdapter.bind(g);" +
    "g.requestAdapter=function(o){return ask(o).then(function(a){" +
    "if(a||(o&&o.forceFallbackAdapter))return a;" +
    "var f={forceFallbackAdapter:true};if(o&&typeof o===\"object\")for(var k in o)if(k!==\"forceFallbackAdapter\")f[k]=o[k];" +
    "return ask(f);});};g.__seussWebGPU=true;}catch(e){}})();</script>";
  const CRACK_WEBGPU_START =
    "Promise.resolve().then(function(){" +
    "var message=\"CRACK needs WebGPU, which this browser could not provide. Turn on hardware acceleration or open CRACK in a recent Chrome or Edge window.\";" +
    "if(!navigator.gpu)throw new Error(message);" +
    "return navigator.gpu.requestAdapter().catch(function(){return null;}).then(function(a){" +
    "if(!a)return navigator.gpu.requestAdapter({forceFallbackAdapter:true}).catch(function(){return null;});" +
    "return a;}).then(function(a){if(!a)throw new Error(message);});" +
    "}).then(loadGame).catch(fail);";
  // CRACK is a Unity WebGPU build whose wasm memory starts at 256 MB and can
  // grow to 4 GB. Its WebGPU glue hands the whole wasm heap (HEAPU8/HEAPU32) to
  // writeTexture, writeBuffer and setBindGroup. Firefox 162 and older throw
  // "ArrayBufferView ... larger than 2 GB" for such a view (Mozilla bug 2022805,
  // fixed in Firefox 164), so joining a room fails once its data grows the heap
  // past that size. Chrome and Edge accept large views. Give those methods a
  // same-buffer view of only the bytes they read: it stays under the limit and
  // points at the same heap data. Firefox copies the whole view into shared
  // memory when it cannot size a multi-aspect depth/stencil copy, so a texture
  // view stops at the copy size instead of the heap end.
  const CRACK_WEBGPU_HEAP_VIEW = `<script>(function(){try{
if(!ArrayBuffer.isView)return;
var LIMIT=2143289344;
function byteView(data,offsetBytes,mostBytes){
  if(!ArrayBuffer.isView(data)||data.byteLength<=LIMIT)return null;
  offsetBytes=Number(offsetBytes);
  if(!isFinite(offsetBytes)||offsetBytes<0||offsetBytes>data.byteLength)return null;
  var take=data.byteLength-offsetBytes;
  if(mostBytes!=null&&mostBytes<take)take=mostBytes;
  if(take>LIMIT)take=LIMIT;
  if(!(take>=0))return null;
  try{return new Uint8Array(data.buffer,data.byteOffset+offsetBytes,take);}catch(e){return null;}
}
function textureBytes(layout,size){
  try{
    if(!layout||size==null)return null;
    var dims=typeof size==="object"&&typeof size.length==="number"?size:[size.width,size.height,size.depthOrArrayLayers];
    var width=Number(dims[0]);
    var height=dims[1]==null?1:Number(dims[1]);
    var depth=dims[2]==null?1:Number(dims[2]);
    if(!(width>0)||!(height>0)||!(depth>0))return 0;
    var bytesPerRow=layout.bytesPerRow==null?0:Number(layout.bytesPerRow);
    var rowsPerImage=layout.rowsPerImage==null?height:Number(layout.rowsPerImage);
    if(!isFinite(width)||!isFinite(height)||!isFinite(depth)||!isFinite(bytesPerRow)||!isFinite(rowsPerImage))return null;
    if(!(rowsPerImage>=height))rowsPerImage=height;
    if(!(bytesPerRow>0))bytesPerRow=width*16;
    var total=((depth-1)*rowsPerImage+height)*bytesPerRow;
    return total>=0&&total<Infinity?total:null;
  }catch(e){return null;}
}
function mark(fn){try{Object.defineProperty(fn,"__seussHeapView",{value:true});}catch(e){}return fn;}
function patchWriteTexture(proto){
  if(!proto||typeof proto.writeTexture!=="function"||proto.writeTexture.__seussHeapView)return;
  var writeTexture=proto.writeTexture;
  proto.writeTexture=mark(function(destination,data,dataLayout,size){
    if(dataLayout){
      var view=null;
      try{view=byteView(data,dataLayout.offset==null?0:dataLayout.offset,textureBytes(dataLayout,size));}catch(e){view=null;}
      if(view){
        var layout={offset:0,bytesPerRow:dataLayout.bytesPerRow,rowsPerImage:dataLayout.rowsPerImage};
        return writeTexture.call(this,destination,view,layout,size);
      }
    }
    return writeTexture.apply(this,arguments);
  });
}
function patchWriteBuffer(proto){
  if(!proto||typeof proto.writeBuffer!=="function"||proto.writeBuffer.__seussHeapView)return;
  var writeBuffer=proto.writeBuffer;
  proto.writeBuffer=mark(function(buffer,bufferOffset,data,dataOffset,size){
    var view=null,count=size;
    try{
      if(ArrayBuffer.isView(data)&&data.byteLength>LIMIT){
        var elementSize=data.BYTES_PER_ELEMENT||1;
        var start=dataOffset==null?0:Number(dataOffset);
        var total=size==null?null:Number(size)*elementSize;
        if(isFinite(start)&&start>=0&&(total==null||(isFinite(total)&&total>=0))){
          view=byteView(data,start*elementSize,total);
          if(view&&total!=null)count=total;
        }
      }
    }catch(e){view=null;}
    if(view)return writeBuffer.call(this,buffer,bufferOffset,view,0,count);
    return writeBuffer.apply(this,arguments);
  });
}
function patchBindGroup(proto){
  if(!proto||typeof proto.setBindGroup!=="function"||proto.setBindGroup.__seussHeapView)return;
  var setBindGroup=proto.setBindGroup;
  proto.setBindGroup=mark(function(index,bindGroup,dynamicOffsets,start,count){
    if(arguments.length>=4&&ArrayBuffer.isView(dynamicOffsets)&&dynamicOffsets.byteLength>LIMIT&&typeof dynamicOffsets.BYTES_PER_ELEMENT==="number"){
      var view=null;
      try{
        var elementSize=dynamicOffsets.BYTES_PER_ELEMENT;
        var from=start==null?NaN:Number(start);
        var length=count==null?NaN:Number(count);
        if(isFinite(from)&&from>=0&&isFinite(length)&&length>=0){
          var startByte=from*elementSize;
          if(startByte>dynamicOffsets.byteLength)startByte=dynamicOffsets.byteLength;
          var available=Math.floor((dynamicOffsets.byteLength-startByte)/elementSize);
          var take=Math.min(length,available);
          view=new dynamicOffsets.constructor(dynamicOffsets.buffer,dynamicOffsets.byteOffset+startByte,take);
        }
      }catch(e){view=null;}
      if(view)return setBindGroup.call(this,index,bindGroup,view,0,count);
    }
    return setBindGroup.apply(this,arguments);
  });
}
var queue=window.GPUQueue&&window.GPUQueue.prototype;
if(queue){patchWriteTexture(queue);patchWriteBuffer(queue);}
patchBindGroup(window.GPURenderPassEncoder&&window.GPURenderPassEncoder.prototype);
patchBindGroup(window.GPUComputePassEncoder&&window.GPUComputePassEncoder.prototype);
}catch(e){}})();</script>`;
  // Scramjet hides navigator.serviceWorker in proxied pages, so the page never
  // hears the byte progress messages the proxy worker sends for the split
  // startup files and its loading screen stays on "Preparing…" for the whole
  // download. Hand the page a message-only stand-in once the Scramjet client is
  // ready: no register or unregister, and it forwards only the worker's
  // crack-load-bytes progress messages. Until then hand out the real container,
  // because the Scramjet client stores whatever it reads from navigator.
  const CRACK_SW_SHIM =
    "<script>(function(){try{" +
    "var listeners=[],real=null,found=false,wired=false,shim;" +
    "try{real=navigator.serviceWorker||null;}catch(e){}" +
    "function locate(){" +
    "if(found)return true;" +
    "try{var syms=Object.getOwnPropertySymbols(document);" +
    "for(var i=0;i<syms.length;i++)if(String(syms[i]).indexOf(\"scramjet client global\")>=0){" +
    "var client=document[syms[i]],sw=client&&client.serviceWorker;" +
    "if(sw&&typeof sw.addEventListener===\"function\"&&typeof sw.register===\"function\"){real=sw;found=true;}}}" +
    "catch(e){}" +
    "return found;" +
    "}" +
    "function wire(){" +
    "if(wired||!real)return;" +
    "wired=true;" +
    "try{real.addEventListener(\"message\",function(event){var d=event&&event.data;" +
    "if(!d||d.type!==\"crack-load-bytes\")return;" +
    "for(var i=listeners.length-1;i>=0;i--)try{listeners[i]({data:d,source:shim.controller});}catch(e){}});}catch(e){}" +
    "}" +
    "shim={addEventListener:function(type,fn){if(type===\"message\"&&typeof fn===\"function\"&&listeners.indexOf(fn)<0){wire();listeners.push(fn);}}," +
    "removeEventListener:function(type,fn){var i=listeners.indexOf(fn);if(i>=0)listeners.splice(i,1);}};" +
    "Object.defineProperty(shim,\"controller\",{get:function(){try{return real?real.controller:null;}catch(e){return null;}}});" +
    "Object.defineProperty(navigator,\"serviceWorker\",{get:function(){" +
    "if(found||locate()){wire();return shim;}" +
    "return real||undefined;},configurable:true});" +
    "if(locate())wire();" +
    "document.addEventListener(\"DOMContentLoaded\",function(){locate();wire();});" +
    "}catch(e){}})();</script>";
  function patchCrackPage(html, page) {
    if (page.hostname.toLowerCase() !== CRACK_HOST) return html;
    if (page.pathname !== "/" && page.pathname !== "/index.html") return html;
    let patched = html.replace(/\.then\(\s*startSplitBuild\s*\)/, "");
    if (patched === html) {
      console.warn("[Seuss proxy] CRACK loader hook not found; split files may not load");
      return patched;
    }
    const start = /Promise\.resolve\(\)\.then\(\s*loadGame\s*\)\.catch\(\s*fail\s*\);?/;
    if (start.test(patched)) patched = patched.replace(start, CRACK_WEBGPU_START);
    else console.warn("[Seuss proxy] CRACK start hook not found; WebGPU check skipped");
    const inject = CRACK_WEBGPU_HOOK + CRACK_WEBGPU_HEAP_VIEW + CRACK_SW_SHIM;
    const head = /<head\b[^>]*>/i.exec(patched) || /<html\b[^>]*>/i.exec(patched);
    if (head) {
      const at = head.index + head[0].length;
      patched = patched.slice(0, at) + inject + patched.slice(at);
    } else {
      patched = inject + patched;
    }
    return patched;
  }
  // GN-Math puts an obfuscated ad wrapper (<script data-r="...">) and a
  // Google tag snippet in every game page. Remove that wrapper before the page
  // runs so pop-up/ad requests do not compete with the game; the game's own
  // scripts, base URL and assets stay untouched.
  const GN_MATH_HOST = "gn-math.github.io";
  // Dynamically inserted scripts load asynchronously by default, so two scripts
  // appended in order can run out of order when the first response is slower
  // through the relay. Some game loaders add a runtime and then its game script
  // without waiting; keep dynamically created scripts ordered.
  // Games run in the player's iframe, so Keyboard.lock() always throws there
  // (it requires a top-level window). Some engines call it without catching;
  // return a settled promise instead so startup can continue without key lock.
  const GN_MATH_SCRIPT_ORDER = '<script>(function(){var create=Document.prototype.createElement;Document.prototype.createElement=function(name,options){var el=create.call(this,name,options);if(String(name).toLowerCase()==="script"){try{el.async=false;}catch(e){}}return el;};try{if(window.top!==window&&navigator.keyboard&&typeof navigator.keyboard.lock==="function"){var lock=navigator.keyboard.lock.bind(navigator.keyboard);navigator.keyboard.lock=function(){try{return Promise.resolve(lock.apply(navigator.keyboard,arguments)).catch(function(){})}catch(e){return Promise.resolve()}};}}catch(e){}})();</script>';
  function patchGnMathPage(html, page) {
    if (page.hostname.toLowerCase() !== GN_MATH_HOST || !/^\/html\//i.test(page.pathname)) return html;
    let patched = html
      .replace(/<script\b[^>]*\bdata-r\s*=\s*(?:"[^"]*"|'[^']*'|)[^>]*>[\s\S]*?<\/script>/gi, "")
      .replace(/<script\b[^>]*\bsrc\s*=\s*(?:"[^"]*googletagmanager\.com\/gtag\/js[^"]*"|'[^']*googletagmanager\.com\/gtag\/js[^']*')[^>]*>\s*<\/script>/gi, "");
    const head = /<head\b[^>]*>/i.exec(patched) || /<html\b[^>]*>/i.exec(patched);
    if (head) {
      const at = head.index + head[0].length;
      patched = patched.slice(0, at) + GN_MATH_SCRIPT_ORDER + patched.slice(at);
    } else {
      patched = GN_MATH_SCRIPT_ORDER + patched;
    }
    return patched;
  }
  // Retrora's browser play page has a built-in local test profile (?auth=0)
  // that skips its account portal without a Retrora login. The proxy serves
  // the page as retrora.org, so its isLocal() check fails and the page
  // redirects to /portal/. Only the Store launch URL with auth=0 asks for the
  // guest profile: its play document gets a marker on the rewritten
  // frontend.js import, and only that marked script is patched, so opening
  // Retrora normally through the proxy keeps the portal login redirect. The
  // marked page also defaults a fresh profile to offline mode, so the guest
  // starts in the offline Battle Royale lobby, and starts the first-match
  // world bundle download in parallel byte ranges when the modes screen opens
  // instead of letting it wait behind other relay work on Play.
  const RETRORA_HOST = "retrora.org";
  const RETRORA_MARK = "seuss_retrora";
  function patchRetroraPage(html, page) {
    if (page.hostname.toLowerCase() !== RETRORA_HOST || !/^\/play\//i.test(page.pathname)) return html;
    if (page.searchParams.get("auth") !== "0") return html;
    if (page.searchParams.get("release") !== "1.8.1") return html;
    const hook = /(retrora\.org%2Fplay%2Ffrontend\.js)(%3F[^"?#\s<]*)?/gi;
    let patched = html.replace(hook, (match, base, query) => {
      if (new RegExp("%26" + RETRORA_MARK + "%3D", "i").test(query || "")) return match;
      return base + (query ? query + "%26" + RETRORA_MARK + "%3D1" : "%3F" + RETRORA_MARK + "%3D1");
    });
    if (patched === html) console.warn("[Seuss proxy] Retrora frontend hook not found; the play page may redirect to login");
    const offline = /offline:\s*saved\.offline === true/;
    if (offline.test(patched)) patched = patched.replace(offline, "offline: saved.offline !== false");
    else console.warn("[Seuss proxy] Retrora offline default not found; offline mode may need to be picked in settings");
    // A match cannot start until Retrora downloads its 127 MB world bundle
    // from /play/ through the relay (the origin does not send CORS headers for
    // that folder). Start the download as soon as the modes screen opens and
    // split it into byte ranges so several relay connections fetch it at once;
    // Play reuses that download or waits for it instead of starting a new one.
    // Match art starts only after the world ranges are in flight so it cannot
    // hold up the download. The finished bytes still pass Retrora's own size
    // and SHA-256 check before the world is installed.
    const worldBegin = patched.indexOf("async function prepareWorldAssets(mm)");
    const worldHead = "async function readyUp(partyConfirmed = false)";
    const worldEnd = worldBegin < 0 ? -1 : patched.indexOf(worldHead, worldBegin);
    const readyBrace = worldEnd < 0 ? -1 : patched.indexOf("{", worldEnd + worldHead.length);
    const worldHookApplied = worldBegin >= 0 && readyBrace > worldBegin;
    if (worldHookApplied) {
      const worldOld = patched.slice(worldBegin, readyBrace + 1);
      patched = patched.replace(worldOld, [
        "let worldDownload = null;",
        "let worldStarted = null;",
        "let worldStartedResolve = null;",
        "function markWorldStarted() {",
        "  if (worldStartedResolve) { worldStartedResolve(); worldStartedResolve = null; }",
        "}",
        "function retroraWorldStarted() {",
        "  if (state.worldResult || state.worldPrepared) return Promise.resolve();",
        "  return worldStarted || Promise.resolve();",
        "}",
        "function retroraWorldDownload() {",
        "  if (state.worldPrepared) return Promise.resolve(state.worldResult || null);",
        "  if (state.worldResult) return Promise.resolve(state.worldResult);",
        "  if (worldDownload) return worldDownload;",
        "  if (!worldStarted) worldStarted = new Promise((resolve) => { worldStartedResolve = resolve; });",
        "  const task = (async () => {",
        "    const response = await fetch(`./world-1.8.1.json?v=${BUILD}`, { cache: \"no-cache\" });",
        "    if (!response.ok) throw new Error(\"The island assets are unavailable. Try again.\");",
        "    const manifest = fe.worldBundleManifest(await response.json());",
        "    const url = new URL(manifest.file, document.baseURI);",
        "    url.searchParams.set(\"v\", manifest.sha256);",
        "    let store = null;",
        "    try { store = await caches.open(\"retrora-world-1.8.1\"); } catch {}",
        "    const verify = async (bytes) => {",
        "      if (bytes.byteLength !== manifest.bytes) throw new Error(\"The island download is incomplete. Try again.\");",
        "      const digest = await crypto.subtle.digest(\"SHA-256\", bytes);",
        "      const hash = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, \"0\")).join(\"\");",
        "      if (hash !== manifest.sha256) throw new Error(\"The island download could not be verified. Try again.\");",
        "      return bytes;",
        "    };",
        "    const cached = store ? await store.match(url.href).catch(() => null) : null;",
        "    if (cached) {",
        "      try {",
        "        const bytes = await verify(await cached.arrayBuffer());",
        "        markWorldStarted();",
        "        return { manifest, bytes, saved: true };",
        "      } catch { await store.delete(url.href).catch(() => {}); }",
        "    }",
        "    let downloaded = null;",
        "    const rangeAbort = new AbortController();",
        "    try {",
        "      const size = manifest.bytes;",
        "      const count = Math.min(8, Math.max(1, size));",
        "      const chunk = Math.ceil(size / count);",
        "      const requests = [];",
        "      for (let i = 0; i < count; i++) {",
        "        const start = i * chunk;",
        "        const end = Math.min(size - 1, start + chunk - 1);",
        "        if (start > end) break;",
        "        requests.push(fetch(url, { headers: { Range: \"bytes=\" + start + \"-\" + end }, signal: rangeAbort.signal, cache: \"no-store\" }));",
        "      }",
        "      const responses = await Promise.all(requests);",
        "      if (responses.length > 1 && responses.every((response) => response.status === 206)) {",
        "        markWorldStarted();",
        "        const merged = new Uint8Array(size);",
        "        let received = 0;",
        "        await Promise.all(responses.map(async (response, index) => {",
        "          const start = index * chunk;",
        "          const part = new Uint8Array(await response.arrayBuffer());",
        "          if (start + part.byteLength > size) throw new Error(\"The island download is incomplete. Try again.\");",
        "          merged.set(part, start);",
        "          received += part.byteLength;",
        "        }));",
        "        if (received !== size) throw new Error(\"The island download is incomplete. Try again.\");",
        "        downloaded = new Response(merged);",
        "      } else {",
        "        rangeAbort.abort();",
        "        for (const response of responses) { try { await response.body?.cancel(); } catch {} }",
        "        markWorldStarted();",
        "        downloaded = await fetch(url, { cache: \"no-store\" });",
        "      }",
        "    } catch (error) {",
        "      rangeAbort.abort();",
        "      console.warn(\"[Retrora] Chunked world download failed; using one request:\", error);",
        "      markWorldStarted();",
        "      downloaded = await fetch(url, { cache: \"no-store\" });",
        "    }",
        "    if (!downloaded.ok) throw new Error(\"The island assets are unavailable. Try again.\");",
        "    const bytes = await verify(await downloaded.arrayBuffer());",
        "    let saved = false;",
        "    if (store) saved = await store.put(url.href, new Response(bytes, { headers: { \"content-type\": \"application/octet-stream\" } })).then(() => true).catch(() => false);",
        "    return { manifest, bytes, saved };",
        "  })();",
        "  worldDownload = task;",
        "  task.then((result) => { state.worldResult = result; }, () => {}).finally(() => {",
        "    markWorldStarted();",
        "    if (worldDownload === task) worldDownload = null;",
        "    worldStarted = null;",
        "  });",
        "  return task;",
        "}",
        "function prefetchWorldBundle() {",
        "  if (isCh5Release || state.worldPrepared || state.worldResult || !state.view || typeof state.view.install_world_bundle !== \"function\") return;",
        "  retroraWorldDownload().catch((error) => console.warn(\"[Retrora] World bundle prefetch failed:\", error));",
        "}",
        "async function prepareWorldAssets(mm) {",
        "  if (state.worldPrepared || typeof state.view.install_world_bundle !== \"function\") return true;",
        "  const controller = new AbortController();",
        "  mm.assetsAbort = controller;",
        "  matchmaking(\"Loading\");",
        "  try {",
        "    const aborted = new Promise((_, reject) => {",
        "      const stop = () => reject(new Error(\"The island download was cancelled.\"));",
        "      if (controller.signal.aborted) stop();",
        "      else controller.signal.addEventListener(\"abort\", stop, { once: true });",
        "    });",
        "    aborted.catch(() => {});",
        "    const result = await Promise.race([retroraWorldDownload(), aborted]);",
        "    if (mm.cancelled) return false;",
        "    const packages = state.view.install_world_bundle(new Uint8Array(result.bytes));",
        "    if (packages !== result.manifest.packages) throw new Error(\"The island assets could not be prepared. Try again.\");",
        "    state.worldResult = null;",
        "    state.worldPrepared = true;",
        "    state.worldBundleReceipt = { sha256: result.manifest.sha256, packages, textures: result.manifest.textures, saved: result.saved };",
        "    return true;",
        "  } catch (error) {",
        "    if (!mm.cancelled) mm.why = error && error.message ? error.message : \"The island assets could not be loaded. Try again.\";",
        "    return false;",
        "  } finally {",
        "    delete mm.assetsAbort;",
        "  }",
        "}",
        "",
        "async function readyUp(partyConfirmed = false) {"
      ].join("\n"));
    } else {
      console.warn("[Seuss proxy] Retrora world assets hook not found; leaving the match loader unchanged");
    }
    const modesShown = /show\("modes"\);\r?\n  void loadLocker\(\);/;
    if (worldHookApplied && modesShown.test(patched)) {
      patched = patched.replace(modesShown, 'show("modes");\n  setTimeout(prefetchWorldBundle, 0);\n  void loadLocker();');
    } else if (worldHookApplied) {
      console.warn("[Seuss proxy] Retrora modes hook not found; world prefetch will start on Play");
    }
    const lobbyShown = /lobbyTab\("play"\);\r?\n    show\("lobby"\);/;
    if (worldHookApplied && lobbyShown.test(patched)) {
      patched = patched.replace(lobbyShown, 'lobbyTab("play");\n    show("lobby");\n    setTimeout(prefetchWorldBundle, 0);');
    }
    const artStart = /state\.mm = mm;\r?\n  void prepareMatchArt\(\);\r?\n  \$\("ready"\)\.textContent = "Cancel";/;
    if (worldHookApplied && artStart.test(patched)) {
      patched = patched.replace(artStart, 'state.mm = mm;\n  retroraWorldDownload().catch(() => {});\n  void retroraWorldStarted().then(() => { if (!mm.cancelled) prepareMatchArt(); });\n  $("ready").textContent = "Cancel";');
    } else if (worldHookApplied) {
      console.warn("[Seuss proxy] Retrora match art hook not found; match art may delay the world bundle");
    }
    // Store windows embed the player inside another frame. Focus the game when
    // the match starts so Space and WASD work without an extra click first.
    const matchShown = /show\("match"\);\r?\n  state\.timings\.drop = Math\.round\(performance\.now\(\)\);\r?\n  lockPointer\(\);/;
    if (worldHookApplied && matchShown.test(patched)) {
      patched = patched.replace(matchShown, 'show("match");\n  state.timings.drop = Math.round(performance.now());\n  try { window.focus(); } catch {}\n  lockPointer();');
    } else if (worldHookApplied) {
      console.warn("[Seuss proxy] Retrora match focus hook not found; click the game view before using the keyboard");
    }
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
  // Retrora keeps its game data in a CORS-enabled bucket under /gamefiles/.
  // The play page streams many multi-gigabyte pak ranges from that folder while
  // it boots and loads a match. Sending those ranges through the relay fills
  // the transport's per-host connection pool, so the world bundle (served from
  // /play/ without CORS) waits behind them and a match never starts. Fetch the
  // public game data directly from the browser instead; if the direct request
  // fails, fall back to the relay below so the game still loads.
  function isRetroraGameFile(target) {
    return !!target && target.protocol === "https:" &&
      target.hostname.toLowerCase() === RETRORA_HOST &&
      /^\/gamefiles\//i.test(target.pathname);
  }
  // Fetch CORS-enabled game ranges directly from the browser; if the direct
  // request fails, fall back to the relay below. The game aborts range reads it
  // no longer needs while streaming, so cancel the direct fetch too, or those
  // abandoned ranges keep using connections and starve the ranges it waits for.
  // An aborted request is not a direct-fetch failure, so never retry it through
  // the relay. Do not use the HTTP cache for these ranges: on a cache miss
  // Chromium serializes many small ranges of one pak and slows the first match
  // load by several times; the game engine handles its own caching.
  async function fetchDirectRange(event, target, label) {
    const request = event.request;
    if (request.method !== "GET" && request.method !== "HEAD") return null;
    if (request.signal?.aborted) return new Response(null, { status: 499 });
    try {
      const headers = new Headers();
      const range = request.headers.get("range");
      if (range) headers.set("range", range);
      const response = await fetch(target.href, {
        method: request.method,
        headers,
        credentials: "omit",
        cache: "no-store",
        signal: request.signal
      });
      if (response.ok || response.status === 416) return response;
      try { await response.body?.cancel(); } catch { /* no body */ }
      console.warn("[Seuss proxy] " + label + " direct status " + response.status + "; using the relay:", target.pathname);
      return null;
    } catch (error) {
      if (request.signal?.aborted || error?.name === "AbortError") {
        return new Response(null, { status: 499 });
      }
      console.warn("[Seuss proxy] " + label + " direct fetch failed; using the relay:", target.pathname, error);
      return null;
    }
  }
  async function fetchRetroraGameFile(event, target) {
    return fetchDirectRange(event, target, "Retrora game file");
  }
  // Dispatch streams its large game files and wasm parts from GitHub's media
  // host. That host sends CORS headers and supports Range requests, so fetch
  // those files directly from the browser and keep the relay as a fallback.
  // Game data stays in the game's own memory cache, not in Cache Storage.
  const DISPATCH_MEDIA_HOST = "media.githubusercontent.com";
  const DISPATCH_MEDIA_PREFIX = "/media/Nawsif/hctapsid/main/";
  function isDispatchData(target) {
    return !!target && target.protocol === "https:" &&
      target.hostname.toLowerCase() === DISPATCH_MEDIA_HOST &&
      target.pathname.startsWith(DISPATCH_MEDIA_PREFIX);
  }
  async function fetchDispatchData(event, target) {
    return fetchDirectRange(event, target, "Dispatch data");
  }
  // R.E.P.O. (genizy/web-port repo) is a Unity WebGL build. Its page merges 19
  // build parts into Blob URLs and then loads an obfuscated Unity loader.
  // Through Scramjet that loader is far too slow: its self-defence code calls
  // the Function constructor in a loop, and Scramjet's Function proxy rewrites
  // every generated function (it compiles a fresh rewriter wasm over and over).
  // raw.githubusercontent.com also serves the misnamed framework.js.gz as
  // text/plain with nosniff, so the browser refuses to run it. For this one
  // page, skip Scramjet: the worker answers the frame navigation with its own
  // copy of the page that has no Scramjet runtime. The page's <base> points at
  // "<frame>/repo/", and every file below that path (loader, framework, wasm and
  // data parts, StreamingAssets probes) is served from raw.githubusercontent.com
  // with the relay as fallback. The Unity loader then runs with native browser
  // functions, and its scripts arrive with the right MIME types.
  const REPO_RAW_BASE = "https://raw.githubusercontent.com/genizy/web-port/main/repo/";
  const REPO_PARTS = { wasm: 3, data: 16 };
  const REPO_STYLE = [
    "body { padding: 0; margin: 0 }",
    "#unity-container { position: absolute }",
    "#unity-container.unity-desktop { left: 50%; top: 50%; transform: translate(-50%, -50%) }",
    "#unity-container.unity-mobile { position: fixed; width: 100%; height: 100% }",
    "#unity-canvas { background: #231F20 }",
    ".unity-mobile #unity-canvas { width: 100%; height: 100% }",
    "#unity-loading-bar { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); display: none }",
    "#unity-logo { width: 154px; height: 130px; background: url('" + REPO_RAW_BASE + "TemplateData/unity-logo-dark.png') no-repeat center }",
    "#unity-progress-bar-empty { width: 141px; height: 18px; margin-top: 10px; margin-left: 6.5px; background: url('" + REPO_RAW_BASE + "TemplateData/progress-bar-empty-dark.png') no-repeat center }",
    "#unity-progress-bar-full { width: 0%; height: 18px; margin-top: 10px; background: url('" + REPO_RAW_BASE + "TemplateData/progress-bar-full-dark.png') no-repeat center }",
    "#unity-warning { position: absolute; left: 50%; top: 5%; transform: translate(-50%); background: white; padding: 10px; display: none }",
    "html, body { margin: 0; padding: 0; overflow: hidden; height: 100%; width: 100% }",
    "#unity-container { width: 100%; height: 100%; position: fixed; top: 0; left: 0 }"
  ].join("\n");
  function isRepoPage(target) {
    if (!target || target.protocol !== "https:") return false;
    const host = target.hostname.toLowerCase();
    if (host === "raw.githack.com" || host === "rawcdn.githack.com" || host === "raw.githubusercontent.com") {
      return /^[/]genizy[/]web-port[/](?:main|master)[/]repo[/]index[.]html$/i.test(target.pathname);
    }
    if (host === "cdn.jsdelivr.net" || host === "gcore.jsdelivr.net") {
      return /^[/]gh[/]genizy[/]web-port@(?:main|master)[/]repo[/]index[.]html$/i.test(target.pathname);
    }
    return false;
  }
  // Map a Build path to the real repository file name, with part bounds checked.
  function repoBuildFile(rel) {
    const match = /^Build[/]NewestBuild[.](loader[.]js|framework[.]js[.]gz|(wasm|data)[.]gz[.]part(\d+))$/i.exec(rel);
    if (!match) return null;
    if (/^loader/i.test(match[1])) return "NewestBuild.loader.js";
    if (/^framework/i.test(match[1])) return "NewestBuild.framework.js.gz";
    const kind = match[2].toLowerCase();
    const part = Number(match[3]);
    if (!Number.isInteger(part) || part < 1 || part > REPO_PARTS[kind]) return null;
    return "NewestBuild." + kind + ".gz.part" + part;
  }
  // Return the file path below the R.E.P.O. <base> for a same-origin request
  // shaped like <root>/scramjet/<window>/<frame>/repo/<path>.
  function repoRelativePath(pathname) {
    const marker = "/scramjet/";
    const at = pathname.indexOf(marker);
    if (at < 0) return null;
    const parts = pathname.slice(at + marker.length).split("/");
    if (parts.length < 4 || parts[2] !== "repo") return null;
    let rel;
    try { rel = decodeURIComponent(parts.slice(3).join("/")); } catch { return null; }
    if (!rel || rel.startsWith("/") || rel.includes("\\")) return null;
    if (rel.split("/").some((part) => !part || part === "." || part === "..")) return null;
    return rel;
  }
  async function repoAssetResponse(event, rel) {
    const request = event.request;
    if (request.method !== "GET" && request.method !== "HEAD") return null;
    const build = repoBuildFile(rel);
    const path = build ? "Build/" + build : rel.split("/").map(encodeURIComponent).join("/");
    const upstream = REPO_RAW_BASE + path;
    const script = /[.](?:js|js[.]gz)$/i.test(build || rel);
    const notFound = () => new Response("Not found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
    });
    let response = null;
    if (!(request.signal && request.signal.aborted)) {
      try {
        const direct = await fetch(upstream, {
          method: request.method,
          credentials: "omit",
          cache: "no-store",
          signal: request.signal
        });
        if (direct.ok) response = direct;
        else if (direct.status === 404) {
          try { await direct.body?.cancel(); } catch { /* no body */ }
          return notFound();
        } else try { await direct.body?.cancel(); } catch { /* no body */ }
      } catch (error) {
        if (request.signal?.aborted || error?.name === "AbortError") {
          return new Response(null, { status: 499 });
        }
      }
    }
    if (!response) {
      // raw.githubusercontent.com may be blocked on some networks; fetch the
      // same file through the frame's relay route.
      const url = new URL(request.url);
      const at = url.pathname.indexOf("/repo/");
      const prefix = at > 0 ? url.origin + url.pathname.slice(0, at + 1) : "";
      const routed = prefix.includes("/scramjet/") ? prefix + encodeURIComponent(upstream) : "";
      if (routed) {
        try {
          const relayed = await self.$scramjetController.route({
            request: new Request(routed, { method: "GET", headers: { accept: "*/*" } }),
            clientId: event.clientId || undefined
          });
          if (relayed && relayed.ok) response = relayed;
          else if (relayed && relayed.status === 404) {
            try { await relayed.body?.cancel(); } catch { /* no body */ }
            return notFound();
          } else if (relayed) try { await relayed.body?.cancel(); } catch { /* no body */ }
        } catch (error) {
          console.warn("[Seuss proxy] R.E.P.O. relay fetch failed:", rel, error);
        }
      }
    }
    if (!response) {
      console.warn("[Seuss proxy] R.E.P.O. file unavailable:", rel);
      return new Response("R.E.P.O. file is not available: " + rel, {
        status: 502,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
      });
    }
    return new Response(request.method === "HEAD" ? null : response.body, {
      status: 200,
      headers: {
        "Content-Type": script ? "application/javascript; charset=utf-8" : "application/octet-stream",
        "Cache-Control": "no-store"
      }
    });
  }
  function repoPageHtml(baseUrl) {
    return `<!DOCTYPE html>
<html lang="en-us">
<head>
<base href="${baseUrl}">
<meta charset="utf-8">
<title>Unity WebGL Player | R.E.P.O</title>
<style>
${REPO_STYLE}
</style>
<script>/* readFrame() in search-client.js treats same-origin HTML without $scramjet as a lost route; this page is intentional. */ window.$scramjet = window.$scramjet || { repoFastPath: true };</script>
</head>
<body>
<div id="loading-text" style="color: black; font-family: cursive; font-size: 48px; text-align: center; margin-top: 20px;">LOADING...</div>
<div id="unity-container" class="unity-desktop" hidden>
<canvas id="unity-canvas" tabindex="-1"></canvas>
<div id="unity-loading-bar">
<div id="unity-logo"></div>
<div id="unity-progress-bar-empty">
<div id="unity-progress-bar-full"></div>
</div>
</div>
<div id="unity-warning"> </div>
</div>
<script>
var container = document.querySelector("#unity-container");
var canvas = document.querySelector("#unity-canvas");
var loadingBar = document.querySelector("#unity-loading-bar");
var progressBarFull = document.querySelector("#unity-progress-bar-full");
var warningBanner = document.querySelector("#unity-warning");
var loadingText = document.querySelector("#loading-text");
var partsDone = 0;
var partsTotal = ${REPO_PARTS.wasm + REPO_PARTS.data};

function unityShowBanner(msg, type) {
  function updateBannerVisibility() {
    warningBanner.style.display = warningBanner.children.length ? "block" : "none";
  }
  var div = document.createElement("div");
  div.innerHTML = msg;
  warningBanner.appendChild(div);
  if (type == "error") div.style = "background: red; padding: 10px;";
  else if (type == "warning") {
    div.style = "background: yellow; padding: 10px;";
    setTimeout(function () {
      warningBanner.removeChild(div);
      updateBannerVisibility();
    }, 5000);
  }
  updateBannerVisibility();
}

function mergeFiles(fileParts) {
  return new Promise(function (resolve, reject) {
    var buffers = [];
    function fetchPart(index) {
      if (index >= fileParts.length) {
        resolve(URL.createObjectURL(new Blob(buffers)));
        return;
      }
      var attempt = 0;
      function tryFetch() {
        fetch(fileParts[index], { cache: "no-store" }).then(function (response) {
          if (!response.ok) throw new Error("HTTP " + response.status);
          return response.arrayBuffer();
        }).then(function (data) {
          if (!data || !data.byteLength) throw new Error("Empty part");
          buffers.push(data);
          partsDone++;
          loadingText.textContent = "LOADING... " + partsDone + " / " + partsTotal;
          fetchPart(index + 1);
        }).catch(function (error) {
          attempt++;
          if (attempt >= 5) { reject(error); return; }
          console.warn("[R.E.P.O.] retrying " + fileParts[index] + " (" + attempt + ")", error);
          setTimeout(tryFetch, 500 * attempt);
        });
      }
      tryFetch();
    }
    fetchPart(0);
  });
}

function getParts(file, start, end) {
  var parts = [];
  for (var i = start; i <= end; i++) parts.push(file + ".part" + i);
  return parts;
}

Promise.all([
  mergeFiles(getParts("Build/NewestBuild.wasm.gz", 1, ${REPO_PARTS.wasm})),
  mergeFiles(getParts("Build/NewestBuild.data.gz", 1, ${REPO_PARTS.data}))
]).then(function (urls) {
  var wasmUrl = urls[0];
  var dataUrl = urls[1];
  container.hidden = false;
  var buildUrl = "Build";
  var loaderUrl = buildUrl + "/NewestBuild.loader.js";
  var config = {
    dataUrl: dataUrl,
    frameworkUrl: buildUrl + "/NewestBuild.framework.js.gz",
    codeUrl: wasmUrl,
    streamingAssetsUrl: "StreamingAssets",
    companyName: "Stupid Game",
    productName: "R.E.P.O",
    productVersion: "0.1"
  };
  if (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)) {
    var meta = document.createElement("meta");
    meta.name = "viewport";
    meta.content = "width=device-width, height=device-height, initial-scale=1.0, user-scalable=no, shrink-to-fit=yes";
    document.getElementsByTagName("head")[0].appendChild(meta);
    container.className = "unity-mobile";
    canvas.className = "unity-mobile";
  } else {
    function resizeCanvas() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      canvas.style.width = window.innerWidth + "px";
      canvas.style.height = window.innerHeight + "px";
    }
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
  }
  loadingBar.style.display = "block";
  var script = document.createElement("script");
  script.src = loaderUrl;
  script.onload = function () {
    createUnityInstance(canvas, config, function (progress) {
      progressBarFull.style.width = 100 * progress + "%";
    }).then(function (unityInstance) {
      loadingBar.style.display = "none";
      if (loadingText) loadingText.remove();
    }).catch(function (message) {
      loadingText.textContent = "R.E.P.O. failed to start: " + message;
      loadingText.style.fontSize = "24px";
      loadingBar.style.display = "none";
      console.error(message);
    });
  };
  script.onerror = function () {
    loadingText.textContent = "Could not load the game loader.";
    loadingText.style.fontSize = "24px";
    loadingBar.style.display = "none";
  };
  document.body.appendChild(script);
}).catch(function (error) {
  loadingText.textContent = "Could not load R.E.P.O.: " + (error && error.message ? error.message : error);
  loadingText.style.fontSize = "24px";
  console.error(error);
});
<\/script>
</body>
</html>`;
  }
  function repoPageResponse(event) {
    const baseUrl = new URL("./repo/", event.request.url).href;
    const response = new Response(repoPageHtml(baseUrl), {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store"
      }
    });
    return withIsolation(response);
  }
  // Cuphead (the wasm.rip wrapper page) is a 1.3 GB Unity WebGL build from
  // woahhcrackers/CupheadWeb, served by raw.githubusercontent.com as 26 split
  // 50 MB data parts, one wasm file, a loader and a framework script. The page
  // normally probes each part with HEAD requests, fetches all 26 parts at the
  // same time through the proxy relay, has no progress display and shows two
  // alert boxes. Through the relay the parallel part downloads fail mid-transfer.
  // raw.githubusercontent.com also serves the loader and framework as text/plain
  // with nosniff, so a page served without the Scramjet rewriter must return
  // them with JavaScript MIME types. For this page, skip Scramjet like R.E.P.O.:
  // the worker answers the frame navigation with its own copy of the page, which
  // has no Scramjet runtime, shows progress, downloads the parts one at a time
  // with retries, and loads every file below "<frame>/cuphead/" from
  // raw.githubusercontent.com with the right MIME types and the relay as
  // fallback. One part at a time keeps memory use low and keeps the relay
  // fallback stable; three parallel relay downloads stalled after the first
  // three parts.
  const CUPHEAD_RAW_BASE = "https://raw.githubusercontent.com/woahhcrackers/CupheadWeb/main/";
  const CUPHEAD_DATA_PARTS = 26;
  const CUPHEAD_STYLE = [
    "html, body { margin: 0; padding: 0; overflow: hidden; height: 100%; width: 100%; background: #000 }",
    "#unity-canvas { width: 100vw; height: 100vh; display: block; background: #000 }",
    "#loading-text { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); color: #fff; font: 24px Arial; text-align: center; z-index: 10; width: 90% }",
    "#unity-container { width: 100%; height: 100%; position: fixed; top: 0; left: 0 }",
    "#unity-loading-bar { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); display: none }",
    "#unity-logo { width: 154px; height: 130px; background: url('" + CUPHEAD_RAW_BASE + "TemplateData/unity-logo-dark.png') no-repeat center }",
    "#unity-progress-bar-empty { width: 141px; height: 18px; margin-top: 10px; margin-left: 6.5px; background: url('" + CUPHEAD_RAW_BASE + "TemplateData/progress-bar-empty-dark.png') no-repeat center }",
    "#unity-progress-bar-full { width: 0%; height: 18px; margin-top: 10px; background: url('" + CUPHEAD_RAW_BASE + "TemplateData/progress-bar-full-dark.png') no-repeat center }",
    "#unity-warning { position: absolute; left: 50%; top: 5%; transform: translateX(-50%); background: white; padding: 10px; display: none; max-width: 90% }"
  ].join("\n");
  function isCupheadPage(target) {
    if (!target || target.protocol !== "https:") return false;
    if (target.hostname.toLowerCase() !== "wasm.rip") return false;
    return /^[/]files[/]cuphead(?:[/]index[.]html)?[/]?$/i.test(target.pathname);
  }
  // Map a path below "<frame>/cuphead/" to an allowed repository file name.
  function cupheadFile(rel) {
    const build = /^Build[/]Cuphead[.](loader[.]js|framework[.]js|wasm|data[.]([0-9]{3}))$/i.exec(rel);
    if (build) {
      if (build[2]) {
        const part = Number(build[2]);
        if (!Number.isInteger(part) || part < 1 || part > CUPHEAD_DATA_PARTS) return null;
        return "Build/Cuphead.data." + String(part).padStart(3, "0");
      }
      if (/^loader/i.test(build[1])) return "Build/Cuphead.loader.js";
      if (/^framework/i.test(build[1])) return "Build/Cuphead.framework.js";
      return "Build/Cuphead.wasm";
    }
    if (rel === "StreamingAssets/UnityServicesProjectConfiguration.json") return rel;
    return null;
  }
  // Return the file path below the Cuphead <base> for a same-origin request
  // shaped like <root>/scramjet/<window>/<frame>/cuphead/<path>.
  function cupheadRelativePath(pathname) {
    const marker = "/scramjet/";
    const at = pathname.indexOf(marker);
    if (at < 0) return null;
    const parts = pathname.slice(at + marker.length).split("/");
    if (parts.length < 4 || parts[2] !== "cuphead") return null;
    let rel;
    try { rel = decodeURIComponent(parts.slice(3).join("/")); } catch { return null; }
    if (!rel || rel.startsWith("/") || rel.includes("\\")) return null;
    if (rel.split("/").some((part) => !part || part === "." || part === "..")) return null;
    return rel;
  }
  function cupheadContentType(file) {
    if (/[.]wasm$/i.test(file)) return "application/wasm";
    if (/[.]js$/i.test(file)) return "application/javascript; charset=utf-8";
    if (/[.]json$/i.test(file)) return "application/json; charset=utf-8";
    return "application/octet-stream";
  }
  async function cupheadAssetResponse(event, rel) {
    const request = event.request;
    if (request.method !== "GET" && request.method !== "HEAD") return null;
    const notFound = () => new Response("Not found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
    });
    const file = cupheadFile(rel);
    if (!file) return notFound();
    const upstream = CUPHEAD_RAW_BASE + file.split("/").map(encodeURIComponent).join("/");
    let response = null;
    if (!(request.signal && request.signal.aborted)) {
      try {
        const direct = await fetch(upstream, {
          method: request.method,
          credentials: "omit",
          cache: "no-store",
          signal: request.signal
        });
        if (direct.ok) response = direct;
        else if (direct.status === 404) {
          try { await direct.body?.cancel(); } catch { /* no body */ }
          return notFound();
        } else try { await direct.body?.cancel(); } catch { /* no body */ }
      } catch (error) {
        if (request.signal?.aborted || error?.name === "AbortError") {
          return new Response(null, { status: 499 });
        }
      }
    }
    if (!response) {
      // raw.githubusercontent.com may be blocked on some networks; fetch the
      // same file through the frame's relay route. A worker that was stopped and
      // restarted has an empty controller table until a page answers its revive
      // message. Ask the page to revive the route and retry, so a relay-only
      // load recovers instead of failing with "Cannot read properties of
      // undefined (reading 'rpc')" while the route is missing.
      const url = new URL(request.url);
      const at = url.pathname.indexOf("/cuphead/");
      const prefix = at > 0 ? url.origin + url.pathname.slice(0, at + 1) : "";
      const routed = prefix.includes("/scramjet/") ? prefix + encodeURIComponent(upstream) : "";
      const retryDelays = [0, 800, 1600, 3200];
      if (routed) {
        for (let attempt = 0; attempt < retryDelays.length && !response; attempt++) {
          if (retryDelays[attempt]) await new Promise((resolve) => setTimeout(resolve, retryDelays[attempt]));
          try {
            const relayed = await self.$scramjetController.route({
              request: new Request(routed, { method: "GET", headers: { accept: "*/*" } }),
              clientId: event.clientId || undefined
            });
            if (relayed && relayed.ok) {
              response = relayed;
            } else if (relayed && relayed.status === 404) {
              try { await relayed.body?.cancel(); } catch { /* no body */ }
              return notFound();
            } else {
              if (relayed) try { await relayed.body?.cancel(); } catch { /* no body */ }
              console.warn("[Seuss proxy] Cuphead relay attempt failed:", file, "HTTP " + (relayed ? relayed.status : "none"));
            }
          } catch (error) {
            console.warn("[Seuss proxy] Cuphead relay fetch failed:", file, error);
          }
          if (!response) {
            try {
              const clients = await self.clients.matchAll({ includeUncontrolled: true });
              for (const client of clients) client.postMessage({ $controller$swrevive: {} });
            } catch { /* no clients */ }
          }
        }
      }
    }
    if (!response) {
      console.warn("[Seuss proxy] Cuphead file unavailable:", file);
      return new Response("Cuphead file is not available: " + file, {
        status: 502,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
      });
    }
    const headers = {
      "Content-Type": cupheadContentType(file),
      "Cache-Control": "no-store"
    };
    const length = response.headers.get("content-length");
    if (length && !response.headers.get("content-encoding")) headers["Content-Length"] = length;
    return new Response(request.method === "HEAD" ? null : response.body, {
      status: 200,
      headers
    });
  }
  function cupheadPageHtml(baseUrl) {
    return `<!DOCTYPE html>
<html lang="en-us">
<head>
<base href="${baseUrl}">
<meta charset="utf-8">
<title>Unity WebGL Player | Cuphead</title>
<style>
${CUPHEAD_STYLE}
</style>
<script>/* readFrame() in search-client.js treats same-origin HTML without $scramjet as a lost route; this page is intentional. */ window.$scramjet = window.$scramjet || { cupheadFastPath: true };</script>
</head>
<body>
<div id="loading-text">LOADING... 0 / ${CUPHEAD_DATA_PARTS + 1}</div>
<div id="unity-container" class="unity-desktop" hidden>
<canvas id="unity-canvas" tabindex="-1"></canvas>
<div id="unity-loading-bar">
<div id="unity-logo"></div>
<div id="unity-progress-bar-empty">
<div id="unity-progress-bar-full"></div>
</div>
</div>
<div id="unity-warning"> </div>
</div>
<script>
var container = document.querySelector("#unity-container");
var canvas = document.querySelector("#unity-canvas");
var loadingBar = document.querySelector("#unity-loading-bar");
var progressBarFull = document.querySelector("#unity-progress-bar-full");
var warningBanner = document.querySelector("#unity-warning");
var loadingText = document.querySelector("#loading-text");
var partsTotal = ${CUPHEAD_DATA_PARTS + 1};
var dataParts = ${CUPHEAD_DATA_PARTS};

function unityShowBanner(msg, type) {
  function updateBannerVisibility() {
    warningBanner.style.display = warningBanner.children.length ? "block" : "none";
  }
  var div = document.createElement("div");
  div.innerHTML = msg;
  warningBanner.appendChild(div);
  if (type == "error") div.style = "background: red; padding: 10px;";
  else if (type == "warning") {
    div.style = "background: yellow; padding: 10px;";
    setTimeout(function () {
      warningBanner.removeChild(div);
      updateBannerVisibility();
    }, 5000);
  }
  updateBannerVisibility();
}

function fetchWithRetry(url) {
  var attempt = 0;
  function run() {
    return fetch(url, { cache: "no-store" }).then(function (response) {
      if (!response.ok) throw new Error("HTTP " + response.status);
      var want = Number(response.headers.get("content-length") || 0);
      return response.arrayBuffer().then(function (data) {
        if (!data || !data.byteLength) throw new Error("Empty file");
        if (want && data.byteLength !== want) throw new Error("Short file: " + data.byteLength + " of " + want + " bytes");
        return data;
      });
    }).catch(function (error) {
      attempt++;
      if (attempt >= 5) throw error;
      console.warn("[Cuphead] retrying " + url + " (" + attempt + ")", error);
      return new Promise(function (resolve) { setTimeout(resolve, 600 * attempt); }).then(run);
    });
  }
  return run();
}

function loadAll(urls) {
  var files = [];
  function next(index) {
    if (index >= urls.length) return Promise.resolve(files);
    return fetchWithRetry(urls[index]).then(function (data) {
      files.push(data);
      loadingText.textContent = "LOADING... " + files.length + " / " + partsTotal;
      return next(index + 1);
    });
  }
  return next(0);
}

var urls = [];
for (var i = 1; i <= dataParts; i++) urls.push("Build/Cuphead.data." + String(i).padStart(3, "0"));
urls.push("Build/Cuphead.wasm");

loadAll(urls).then(function (files) {
  var dataUrl = URL.createObjectURL(new Blob(files.slice(0, dataParts)));
  var wasmUrl = URL.createObjectURL(new Blob([files[dataParts]], { type: "application/wasm" }));
  files = null;
  container.hidden = false;
  loadingText.style.display = "none";
  var buildUrl = "Build";
  var config = {
    dataUrl: dataUrl,
    frameworkUrl: buildUrl + "/Cuphead.framework.js",
    codeUrl: wasmUrl,
    streamingAssetsUrl: new URL("StreamingAssets/", document.baseURI).href,
    companyName: "crackers",
    productName: "Cuphead",
    productVersion: "1.0",
    showBanner: unityShowBanner
  };
  if (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)) {
    var meta = document.createElement("meta");
    meta.name = "viewport";
    meta.content = "width=device-width, height=device-height, initial-scale=1.0, user-scalable=no";
    document.getElementsByTagName("head")[0].appendChild(meta);
    container.className = "unity-mobile";
  } else {
    function resizeCanvas() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      canvas.style.width = window.innerWidth + "px";
      canvas.style.height = window.innerHeight + "px";
    }
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
  }
  loadingBar.style.display = "block";
  var script = document.createElement("script");
  script.src = buildUrl + "/Cuphead.loader.js";
  script.onload = function () {
    createUnityInstance(canvas, config, function (progress) {
      progressBarFull.style.width = 100 * progress + "%";
    }).then(function () {
      loadingBar.style.display = "none";
      if (loadingText) loadingText.remove();
    }).catch(function (message) {
      loadingText.style.display = "block";
      loadingText.textContent = "Cuphead failed to start: " + message;
      loadingText.style.fontSize = "18px";
      loadingBar.style.display = "none";
      console.error(message);
    });
  };
  script.onerror = function () {
    loadingText.style.display = "block";
    loadingText.textContent = "Could not load the game loader.";
    loadingText.style.fontSize = "24px";
    loadingBar.style.display = "none";
  };
  document.body.appendChild(script);
}).catch(function (error) {
  loadingText.style.display = "block";
  loadingText.textContent = "Could not load Cuphead: " + (error && error.message ? error.message : error);
  loadingText.style.fontSize = "18px";
  console.error(error);
});
<\/script>
</body>
</html>`;
  }
  function cupheadPageResponse(event) {
    const baseUrl = new URL("./cuphead/", event.request.url).href;
    const response = new Response(cupheadPageHtml(baseUrl), {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store"
      }
    });
    return withIsolation(response);
  }
  // PEAK's hosted page on truffled.lol (also embedded by the wasm.rip wrapper
  // page) still points its CDN base at the old wasmdotrip/Peak-Port repo, which
  // was removed. The port now lives in AlexBoops/peak-port; rewrite the CDN
  // base so the page loads its build from the current repository.
  const PEAK_OLD_CDN = "https://cdn.jsdelivr.net/gh/wasmdotrip/Peak-Port@main";
  const PEAK_NEW_CDN = "https://cdn.jsdelivr.net/gh/AlexBoops/peak-port@main";
  function patchPeakPage(html, page) {
    if (page.hostname.toLowerCase() !== "truffled.lol" || !/^\/games\/peak\/index\.html$/i.test(page.pathname)) return html;
    let patched = html;
    if (patched.includes(PEAK_OLD_CDN)) patched = patched.split(PEAK_OLD_CDN).join(PEAK_NEW_CDN);
    patched = patched.replace(/wasmdotrip%2FPeak-Port%40main/gi, "AlexBoops%2Fpeak-port%40main");
    if (patched === html && !html.includes(PEAK_NEW_CDN)) {
      console.warn("[Seuss proxy] PEAK CDN hook not found; the game may fail to load its build");
    }
    return patched;
  }
  // Escape the Backrooms is an Unreal Engine WebAssembly port whose page loads
  // 18 wasm parts at the same time and starts the game's online WebWorks lobby
  // through a relay host the proxy cannot reach. Through the proxy, open the
  // page in its own offline single-player mode (?steam=offline) and fetch the
  // wasm parts one at a time with retries, so one dropped relay stream does
  // not abort the whole compile. The page's on-demand data loader already
  // retries its own part fetches.
  const BACKROOMS_HOST = "escape-the-backrooms-web.weoneguyy.workers.dev";
  function patchBackroomsPage(html, page) {
    if (page.hostname.toLowerCase() !== BACKROOMS_HOST) return html;
    let patched = html;
    const offline = '<script id="seuss-backrooms-offline">try{if(!new URLSearchParams(location.search).has("steam"))history.replaceState(null,"","?steam=offline");}catch(e){location.search="?steam=offline";}<\/script>';
    const pageScript = /(<script\b[^>]*\bsrc=["']uew_page\.js(?:\?[^"']*)?["'][^>]*><\/script>)/i;
    if (!patched.includes("seuss-backrooms-offline")) {
      if (pageScript.test(patched)) patched = patched.replace(pageScript, offline + "$1");
      else console.warn("[Seuss proxy] Backrooms page hook not found: uew_page.js script tag");
    }
    const fromMatch = /^[ \t]*const res = parts\.map\(u => fetch\(u\)\);[ \t]*\r?$/m.exec(patched);
    const from = fromMatch ? fromMatch.index : -1;
    const instantiate = from >= 0 ? patched.indexOf("WebAssembly.instantiateStreaming", from) : -1;
    let close = -1;
    if (instantiate > from) {
      const head = patched.slice(from, instantiate);
      const endRe = /^[ \t]*\}\);[ \t]*\r?$/gm;
      let m;
      while ((m = endRe.exec(head))) close = from + m.index;
    }
    const lineEnd = close > from ? patched.indexOf("\n", close) : -1;
    if (from < 0 || lineEnd <= from) {
      console.warn("[Seuss proxy] Backrooms page hook not found: wasm part loader");
    } else {
      const loader = `      // Seuss proxy: buffer and retry each wasm part instead of opening all
      // part downloads at once, so a dropped relay stream can recover.
      const loadPart = async u => {
        let lastError = null;
        for (let attempt = 0; attempt < 6; attempt++) {
          if (attempt) await new Promise(r => setTimeout(r, 800 << Math.min(attempt - 1, 3)));
          try {
            const r = await fetch(u, { cache: "no-store" });
            if (!r.ok) throw new Error(\`HTTP \${r.status} for \${u}\`);
            const want = Number(r.headers.get("content-length") || 0);
            const buf = new Uint8Array(await r.arrayBuffer());
            if (want && buf.length !== want) throw new Error("Short response for " + u + ": " + buf.length + " of " + want + " bytes");
            if (!buf.length) throw new Error(\`Empty response for \${u}\`);
            return buf;
          } catch (e) {
            lastError = e;
            console.warn("[Seuss proxy] Backrooms wasm part retry:", u, e && e.message ? e.message : e);
          }
        }
        throw lastError || new Error(\`Failed to load \${u}\`);
      };
      const body = new ReadableStream({
        async start(ctl) {
          try {
            for (let i = 0; i < parts.length; i++) {
              const value = await loadPart(parts[i]);
              got += value.length;
              status.textContent = \`Loading code \${Math.round(got / 1048576)} MB\`;
              ctl.enqueue(value);
            }
            status.textContent = "Compiling…";
            ctl.close();
          } catch (e) {
            status.textContent = "Failed to load: " + (e && e.message ? e.message : e);
            try { ctl.error(e); } catch { /* already closed */ }
          }
        }
      });
`;
      patched = patched.slice(0, from) + loader + patched.slice(lineEnd + 1);
    }
    return patched;
  }
  // On-demand game data comes in 16 MB parts with no Range support, and one
  // relay stream can close early or fail. Buffer each part here, check its
  // length against Content-Length, and retry before handing any bytes to the
  // game; a truncated pak part crashes the engine later during loading.
  function isBackroomsData(target) {
    return !!target && target.protocol === "https:" &&
      target.hostname.toLowerCase() === BACKROOMS_HOST &&
      /^\/data\/\d+(?:\.\d+)?$/.test(target.pathname);
  }
  async function fetchBackroomsData(event, target) {
    const request = event.request;
    if (request.method !== "GET") return proxyResponse(event);
    let lastError = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      if (request.signal?.aborted) return new Response(null, { status: 499 });
      if (attempt) await new Promise(r => setTimeout(r, 700 << Math.min(attempt - 1, 3)));
      let response;
      try {
        if (attempt === 0) {
          response = await self.$scramjetController.route(event);
        } else {
          const routed = routedUrlFor(request.url, target.href);
          response = routed
            ? await self.$scramjetController.route({
                request: new Request(routed, { method: "GET", headers: { accept: request.headers.get("accept") || "*/*" } }),
                clientId: event.clientId || undefined
              })
            : await self.$scramjetController.route(event);
        }
      } catch (error) {
        lastError = error;
        continue;
      }
      if (!response) { lastError = new Error("empty response"); continue; }
      if (!response.ok) {
        lastError = new Error("HTTP " + response.status);
        const permanent = response.status >= 400 && response.status < 500 && response.status !== 408 && response.status !== 429;
        try { await response.body?.cancel(); } catch { /* no body */ }
        if (permanent) break;
        continue;
      }
      let body;
      try {
        body = await response.arrayBuffer();
      } catch (error) {
        lastError = error;
        continue;
      }
      const encoding = response.headers.get("content-encoding");
      const expected = encoding ? 0 : Number(response.headers.get("content-length") || 0);
      if (!body.byteLength || (expected && body.byteLength !== expected)) {
        lastError = new Error("short data part: " + body.byteLength + " of " + expected + " bytes");
        console.warn("[Seuss proxy] Backrooms data retry:", target.pathname, lastError.message);
        continue;
      }
      // The body is decoded and complete, so drop any encoding headers and set
      // the length to the stored bytes. Retries resend GET without Range, which
      // is safe because the origin ignores Range and always sends the full part.
      const headers = new Headers(response.headers);
      headers.delete("content-encoding");
      headers.set("content-length", String(body.byteLength));
      return new Response(body, { status: response.status, statusText: response.statusText, headers });
    }
    console.warn("[Seuss proxy] Backrooms data failed after retries:", target.pathname, lastError);
    return new Response("Backrooms data failed: " + (lastError && lastError.message ? lastError.message : lastError), {
      status: 502,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
    });
  }
  // GTA5: the game site runs its own service worker to join split files
  // (name.p000, name.p001, ...), answer Range requests and serve POST
  // /data/batch from them. A proxied page cannot register the site worker, and
  // the split files exist only as pieces, so the proxy worker does that work
  // here and starts the page in its local mode instead of its worker setup.
  // Pieces come directly from the game site when the browser can fetch them
  // (the site allows CORS), and go through the relay when direct fetch fails.
  // The proxy does not keep pieces or whole data files in Cache Storage: the
  // game's read worker already keeps the blocks it needs in its own persistent
  // store, so a second copy would double disk use (several GB on first boot).
  // Only the small JSON metadata files are cached here; recent pieces stay in
  // memory until the read worker has stored their blocks.
  const GTA5_HOST = "damon-gta5.pages.dev";
  const GTA5_ORIGIN = "https://" + GTA5_HOST;
  const GTA5_META_CACHE = "seuss-gta5-meta-v2";
  const GTA5_OLD_CACHES = ["seuss-gta5-pieces-v1", "seuss-gta5-whole-v1"];
  const GTA5_MIME = {
    ".bin": "application/octet-stream", ".cfg": "text/plain; charset=utf-8",
    ".csv": "text/csv; charset=utf-8", ".dat": "application/octet-stream",
    ".dll": "application/octet-stream", ".fxc": "application/octet-stream",
    ".gfx": "application/octet-stream", ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
    ".meta": "application/octet-stream", ".ogg": "audio/ogg", ".png": "image/png",
    ".rpf": "application/octet-stream", ".sps": "application/octet-stream",
    ".svg": "image/svg+xml", ".txt": "text/plain; charset=utf-8",
    ".wasm": "application/wasm", ".webp": "image/webp", ".woff": "font/woff",
    ".xml": "application/xml; charset=utf-8", ".ymt": "application/octet-stream"
  };
  const GTA5_MEM_MAX = 96 * 1024 * 1024;
  // Cloudflare Pages ignores Range headers, so a piece request returns the
  // whole piece. Most boot reads only need the first few KB of a piece, though:
  // for a small range near the start, read the piece stream only up to the
  // needed byte and cancel the rest. A piece needed past that prefix is then
  // fetched whole once, so sequential reads never download the prefix again.
  const GTA5_PREFIX_MAX = 256 * 1024;
  const gta5Mem = new Map();
  const gta5Fetches = new Map();
  const gta5FullPieces = new Set();
  let gta5MemBytes = 0;
  const gta5Sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  let gta5Split = null, gta5SplitLoad = null;
  let gta5Sizes = null, gta5SizesLoad = null;
  function patchGta5Page(html, page) {
    if (page.hostname.toLowerCase() !== GTA5_HOST) return html;
    if (page.pathname !== "/" && page.pathname !== "/index.html") return html;
    const local = /const\s+local\s*=\s*\[[^\]]*\]\.includes\([^;]*\)\s*;/;
    if (!local.test(html)) {
      console.warn("[Seuss proxy] GTA5 local-mode hook not found; the page may show the mirror error");
      return html;
    }
    return html.replace(local, "const local = true; // Seuss proxy serves the game's split files");
  }
  function gta5Mime(path) {
    const match = /\.[^./]+$/.exec(path);
    return (match && GTA5_MIME[match[0].toLowerCase()]) || "application/octet-stream";
  }
  function gta5Url(path) {
    return GTA5_ORIGIN + "/" + path.split("/").map(encodeURIComponent).join("/");
  }
  async function gta5Upstream(event, targetUrl) {
    let lastError = null;
    try {
      const direct = await fetch(targetUrl, { mode: "cors", credentials: "omit", cache: "no-store" });
      if (direct.ok) return direct;
      lastError = new Error("HTTP " + direct.status);
    } catch (error) {
      lastError = error;
    }
    const routed = routedUrlFor(event.request.url, targetUrl);
    if (routed) {
      try {
        const response = await self.$scramjetController.route({
          request: new Request(routed, { method: "GET", headers: { accept: "*/*" } }),
          clientId: event.clientId || undefined
        });
        if (response && response.ok) return response;
        lastError = new Error("relay HTTP " + (response && response.status));
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError || new Error("Could not fetch " + targetUrl);
  }
  async function gta5Retry(run) {
    let lastError = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      if (attempt) await gta5Sleep(150 * 2 ** (attempt - 1));
      try {
        return await run();
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError;
  }
  // Quick network errors are common when many piece downloads are stopped early,
  // so retry the whole download (headers and body) a few times before failing.
  function gta5Download(event, targetUrl) {
    return gta5Retry(async () => {
      const response = await gta5Upstream(event, targetUrl);
      return new Uint8Array(await response.arrayBuffer());
    });
  }
  async function gta5ReadCache(cacheName, targetUrl) {
    try {
      const cache = await caches.open(cacheName);
      const hit = await cache.match(targetUrl);
      if (hit) return new Uint8Array(await hit.arrayBuffer());
    } catch { /* cache unavailable */ }
    return null;
  }
  async function gta5WriteCache(cacheName, targetUrl, bytes, contentType) {
    if (bytes.byteLength > 64 * 1024 * 1024) return;
    try {
      const cache = await caches.open(cacheName);
      await cache.put(targetUrl, new Response(bytes, {
        headers: { "content-type": contentType || "application/octet-stream" }
      }));
    } catch { /* storage full or private mode: fetch again next time */ }
  }
  function gta5Remember(key, bytes) {
    if (bytes.byteLength > 32 * 1024 * 1024) return bytes;
    const old = gta5Mem.get(key);
    if (old) {
      gta5Mem.delete(key);
      gta5MemBytes -= old.byteLength;
    }
    gta5Mem.set(key, bytes);
    gta5MemBytes += bytes.byteLength;
    while (gta5MemBytes > GTA5_MEM_MAX && gta5Mem.size > 1) {
      const first = gta5Mem.entries().next().value;
      gta5Mem.delete(first[0]);
      gta5MemBytes -= first[1].byteLength;
    }
    return bytes;
  }
  function gta5Forget(key) {
    const old = gta5Mem.get(key);
    if (!old) return;
    gta5Mem.delete(key);
    gta5MemBytes -= old.byteLength;
  }
  function gta5RememberPrefix(key, bytes) {
    const old = gta5Mem.get(key);
    if (old && old.byteLength >= bytes.byteLength) return gta5Remember(key, old);
    return gta5Remember(key, bytes);
  }
  async function gta5LoadJson(event, path) {
    const targetUrl = gta5Url(path);
    const cached = await gta5ReadCache(GTA5_META_CACHE, targetUrl);
    if (cached) {
      try { return JSON.parse(new TextDecoder().decode(cached)); } catch { /* refetch */ }
    }
    const bytes = await gta5Download(event, targetUrl);
    await gta5WriteCache(GTA5_META_CACHE, targetUrl, bytes, "application/json; charset=utf-8");
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  function gta5SplitInfo(event) {
    if (gta5Split) return Promise.resolve(gta5Split);
    if (!gta5SplitLoad) {
      gta5SplitLoad = gta5LoadJson(event, "split-files.json")
        .then((json) => {
          const files = new Map();
          for (const [name, info] of Object.entries((json && json.files) || {})) {
            if (Array.isArray(info) && info.length >= 2) {
              files.set(name, [Number(info[0]), Number(info[1]), Number(info[2]) || 0]);
            }
          }
          gta5Split = { files };
          return gta5Split;
        })
        .finally(() => { gta5SplitLoad = null; });
    }
    return gta5SplitLoad;
  }
  function gta5DataSizes(event) {
    if (gta5Sizes) return Promise.resolve(gta5Sizes);
    if (!gta5SizesLoad) {
      gta5SizesLoad = gta5LoadJson(event, "data/manifest.json")
        .then((json) => {
          const sizes = new Map();
          for (const file of (json && json.files) || []) {
            if (Array.isArray(file) && file.length >= 2) sizes.set(file[0], Number(file[1]));
          }
          gta5Sizes = sizes;
          return sizes;
        })
        .finally(() => { gta5SizesLoad = null; });
    }
    return gta5SizesLoad;
  }
  async function gta5Bytes(event, path, cacheName) {
    const targetUrl = gta5Url(path);
    const key = (cacheName || "memory") + ":" + path;
    const remembered = gta5Mem.get(key);
    if (remembered) return gta5Remember(key, remembered);
    if (cacheName) {
      const cached = await gta5ReadCache(cacheName, targetUrl);
      if (cached) return gta5Remember(key, cached);
    }
    let pending = gta5Fetches.get(targetUrl);
    if (!pending) {
      pending = (async () => {
        const bytes = await gta5Download(event, targetUrl);
        if (cacheName) await gta5WriteCache(cacheName, targetUrl, bytes, gta5Mime(path));
        return bytes;
      })().finally(() => { gta5Fetches.delete(targetUrl); });
      gta5Fetches.set(targetUrl, pending);
    }
    return gta5Remember(key, await pending);
  }
  function gta5PieceBytes(event, rel, index) {
    const path = rel + ".p" + String(index).padStart(3, "0");
    return gta5Bytes(event, path, null);
  }
  function gta5FullPiece(event, rel, index, targetUrl) {
    if (!gta5FullPieces.has(targetUrl)) {
      gta5FullPieces.add(targetUrl);
      if (gta5FullPieces.size > 50000) gta5FullPieces.delete(gta5FullPieces.values().next().value);
    }
    gta5Forget("prefix:" + rel + ".p" + String(index).padStart(3, "0"));
    return gta5PieceBytes(event, rel, index);
  }
  // Read only the first `length` bytes of a piece and stop the upstream
  // download. The origin ignores Range for pieces, so reading less is the only
  // way to avoid paying for the unused tail.
  function gta5FetchPrefix(event, targetUrl, length) {
    return gta5Retry(async () => {
      const response = await gta5Upstream(event, targetUrl);
      if (!response.body || typeof response.body.getReader !== "function") {
        const all = new Uint8Array(await response.arrayBuffer());
        if (all.byteLength >= length) return all.slice(0, length);
        throw new Error("short prefix (" + all.byteLength + " of " + length + " bytes)");
      }
      const reader = response.body.getReader();
      const out = new Uint8Array(length);
      let got = 0;
      try {
        while (got < length) {
          const { done, value } = await reader.read();
          if (done) break;
          const take = Math.min(value.byteLength, length - got);
          out.set(value.subarray(0, take), got);
          got += take;
        }
      } finally {
        try {
          const canceled = reader.cancel();
          if (canceled && typeof canceled.catch === "function") canceled.catch(() => {});
        } catch { /* stream already closed */ }
      }
      if (got >= length) return out;
      throw new Error("short prefix (" + got + " of " + length + " bytes)");
    });
  }
  function gta5RangeFor(header, size) {
    if (!header) return size > 0 ? { start: 0, end: size - 1, partial: false } : { start: 0, end: -1, partial: false };
    if (!(size > 0)) return null;
    const match = /^bytes=(\d*)-(\d*)$/i.exec(String(header).trim());
    if (!match || (!match[1] && !match[2])) return null;
    let start, end;
    if (!match[1]) {
      const suffix = Number(match[2]);
      if (!(suffix > 0)) return null;
      start = Math.max(0, size - suffix);
      end = size - 1;
    } else {
      start = Number(match[1]);
      end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
    }
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start || start >= size) return null;
    return { start, end, partial: true };
  }
  function gta5AssetHeaders(path, range, size) {
    const headers = new Headers({
      "Accept-Ranges": "bytes",
      "Cache-Control": "no-store",
      "Content-Type": gta5Mime(path),
      "Content-Length": String(range.end >= range.start ? range.end - range.start + 1 : 0)
    });
    if (range.partial) headers.set("Content-Range", "bytes " + range.start + "-" + range.end + "/" + size);
    return headers;
  }
  function gta5Stream(iterable) {
    const iterator = iterable[Symbol.asyncIterator]();
    return new ReadableStream({
      async pull(controller) {
        try {
          const { done, value } = await iterator.next();
          if (done) controller.close();
          else if (value.byteLength) controller.enqueue(value);
        } catch (error) {
          controller.error(error);
        }
      },
      async cancel() {
        try { await iterator.return?.(); } catch { /* already closed */ }
      }
    });
  }
  async function* gta5IterateSplit(event, rel, info, start, end) {
    const chunk = info[1];
    const first = Math.floor(start / chunk), last = Math.floor(end / chunk);
    for (let k = first; k <= last; k++) {
      const pieceStart = k * chunk;
      const pieceSize = Math.min(chunk, info[0] - pieceStart);
      const from = Math.max(start, pieceStart) - pieceStart;
      const to = Math.min(end + 1, pieceStart + pieceSize) - pieceStart;
      if (to <= from) continue;
      const path = rel + ".p" + String(k).padStart(3, "0");
      const targetUrl = gta5Url(path);
      const prefixKey = "prefix:" + path;
      let bytes = null;
      if (to <= GTA5_PREFIX_MAX && to < pieceSize) {
        if (gta5Fetches.has(targetUrl)) {
          // A full piece fetch is already in flight; share it.
          bytes = await gta5FullPiece(event, rel, k, targetUrl);
        } else if (!gta5FullPieces.has(targetUrl)) {
          const prefix = gta5Mem.get(prefixKey);
          if (prefix && prefix.byteLength >= to) {
            bytes = gta5RememberPrefix(prefixKey, prefix);
          } else if (!prefix) {
            let fetched = null;
            try {
              fetched = await gta5FetchPrefix(event, targetUrl, to);
            } catch (error) {
              console.warn("[Seuss proxy] GTA5 piece prefix failed; fetching the full piece:", path, error);
            }
            if (fetched && fetched.byteLength >= to) {
              bytes = gta5RememberPrefix(prefixKey, fetched);
            } else {
              bytes = await gta5FullPiece(event, rel, k, targetUrl);
            }
          } else {
            // The piece is needed past its cached prefix: fetch it whole.
            bytes = await gta5FullPiece(event, rel, k, targetUrl);
          }
        }
      }
      if (!bytes) bytes = await gta5FullPiece(event, rel, k, targetUrl);
      const available = Math.min(to, bytes.byteLength);
      if (available > from) yield bytes.subarray(from, available);
    }
  }
  async function* gta5IterateWhole(event, rel, start, end) {
    const bytes = await gta5Bytes(event, rel, null);
    const from = Math.min(start, bytes.byteLength);
    const to = Math.min(end + 1, bytes.byteLength);
    if (to > from) yield bytes.subarray(from, to);
  }
  async function* gta5IterateBatch(event, plan) {
    for (const item of plan) {
      if (!item.length) continue;
      const end = item.start + item.length - 1;
      if (item.info) yield* gta5IterateSplit(event, item.rel, item.info, item.start, end);
      else yield* gta5IterateWhole(event, item.rel, item.start, end);
    }
  }
  async function gta5ServeSplit(event, request, rel, info) {
    const size = info[0];
    const range = gta5RangeFor(request.headers.get("range"), size);
    if (!range) {
      return new Response(null, { status: 416, headers: {
        "Accept-Ranges": "bytes", "Content-Range": "bytes */" + size, "Content-Length": "0"
      } });
    }
    const headers = gta5AssetHeaders(rel, range, size);
    const status = range.partial ? 206 : 200;
    if (request.method === "HEAD" || range.end < range.start) return new Response(null, { status, headers });
    return new Response(gta5Stream(gta5IterateSplit(event, rel, info, range.start, range.end)), { status, headers });
  }
  async function gta5ServeWhole(event, request, rel) {
    const bytes = await gta5Bytes(event, rel, null);
    const size = bytes.byteLength;
    const range = gta5RangeFor(request.headers.get("range"), size);
    if (!range) {
      return new Response(null, { status: 416, headers: {
        "Accept-Ranges": "bytes", "Content-Range": "bytes */" + size, "Content-Length": "0"
      } });
    }
    const headers = gta5AssetHeaders(rel, range, size);
    const status = range.partial ? 206 : 200;
    if (request.method === "HEAD" || range.end < range.start) return new Response(null, { status, headers });
    return new Response(bytes.subarray(range.start, range.end + 1), { status, headers });
  }
  async function gta5ServeBatch(event, request) {
    let parsed;
    try {
      parsed = await request.json();
      if (!Array.isArray(parsed) || parsed.length > 1000) throw new Error("Invalid batch");
    } catch {
      return new Response("Invalid data batch", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    }
    try {
      const split = await gta5SplitInfo(event);
      const sizes = await gta5DataSizes(event);
      const plan = [], lengths = [];
      let total = 0;
      for (const run of parsed) {
        if (!Array.isArray(run) || run.length !== 3) throw new Error("Invalid run");
        const [name, rawStart, rawEnd] = run;
        const start = Number(rawStart), end = Number(rawEnd);
        if (typeof name !== "string" || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start) {
          throw new Error("Invalid byte range");
        }
        const rel = "data/" + name;
        const info = split.files.get(rel);
        const size = info ? info[0] : sizes.get(name);
        if (!Number.isFinite(size)) throw new Error("Unknown data file: " + name);
        const length = Math.max(0, Math.min(end + 1, size) - start);
        lengths.push(length);
        total += length;
        if (total > 128 * 1024 * 1024) throw new Error("Batch exceeds 128 MiB");
        plan.push({ rel, info, start, length });
      }
      const headers = {
        "Cache-Control": "no-store",
        "Content-Type": "application/octet-stream",
        "X-Run-Lengths": lengths.join(",")
      };
      return new Response(gta5Stream(gta5IterateBatch(event, plan)), { status: 200, headers });
    } catch (error) {
      return new Response("Invalid data batch: " + (error && error.message ? error.message : error), {
        status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    }
  }
  // The engine's wasm_httpfs_manifest_js() loads /data/manifest.json with a
  // synchronous XMLHttpRequest, which Scramjet's worker runtime cannot carry.
  // The function reads globalThis.__httpfsManifest first, so preload the
  // manifest bytes at the top of the proxied game.js (it is needed in every
  // engine worker).
  async function patchGta5Script(event, response) {
    if (!response || !response.body) return response;
    const page = encodedTarget(event.request.url);
    if (!page || page.hostname.toLowerCase() !== GTA5_HOST ||
      !/^\/b\/[^/]+\/game\.js$/i.test(page.pathname)) return response;
    if (!/javascript/i.test(response.headers.get("content-type") || "")) return response;
    const js = await response.clone().text();
    if (js.includes("Seuss proxy GTA5 manifest")) return response;
    const bytes = await gta5Bytes(event, "data/manifest.json", GTA5_META_CACHE);
    const manifest = new TextDecoder().decode(bytes);
    const preload = "/* Seuss proxy GTA5 manifest */;(function(){try{globalThis.__seussGta5ManifestBytes=new TextEncoder().encode(" +
      JSON.stringify(manifest) + ");globalThis.__httpfsManifest=globalThis.__seussGta5ManifestBytes;}catch(e){}})();\n";
    // wasm_httpfs_manifest_js clears __httpfsManifest after the first copy. Put
    // the bytes back if the engine asks again, so it never falls back to the
    // synchronous XHR that the proxy runtime cannot serve.
    const postload = ";(function(){try{var orig=globalThis.wasm_httpfs_manifest_js;if(typeof orig==='function'&&orig.__seussWrapped!==true){var wrapped=function(buf,cap){try{if(globalThis.__httpfsManifest===undefined&&globalThis.__seussGta5ManifestBytes)globalThis.__httpfsManifest=globalThis.__seussGta5ManifestBytes;}catch(e){}return orig(buf,cap);};wrapped.__seussWrapped=true;globalThis.wasm_httpfs_manifest_js=wrapped;}}catch(e){}})();\n";
    const patched = preload + js + postload;
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    headers.delete("content-encoding");
    return new Response(patched, { status: response.status, statusText: response.statusText, headers });
  }
  // Scramjet removes `debugger` statements from the JavaScript it rewrites.
  // The .NET 9 WebAssembly runtime used by Stardew Valley contains
  // `if (...) debugger}` in its runtime module; removing `debugger` leaves
  // `if (...)}`, which is invalid JavaScript, so the game stops with
  // "Unexpected token '}'". Put the `debugger` back in the rewritten module.
  function isStardewRuntimeScript(target) {
    if (!target || target.protocol !== "https:") return false;
    const host = target.hostname.toLowerCase();
    const path = target.pathname;
    if (host === "raw.githack.com") {
      return /^\/degloved-net\/stardew-wasm\/(?:main|master)\/_framework\/dotnet\.runtime\.[^/]+\.js$/i.test(path);
    }
    if (host === "cdn.jsdelivr.net") {
      return /^\/gh\/degloved-net\/stardew-wasm@(?:main|master)\/_framework\/dotnet\.runtime\.[^/]+\.js$/i.test(path);
    }
    return false;
  }
  async function patchStardewScript(event, response) {
    if (!response || !response.body) return response;
    const page = encodedTarget(event.request.url);
    if (!isStardewRuntimeScript(page)) return response;
    if (!/javascript/i.test(response.headers.get("content-type") || "")) return response;
    const js = await response.clone().text();
    const patched = js.replace(/,globalThis\.dotnetDebugger\)\}/g, ",globalThis.dotnetDebugger)debugger}");
    if (patched === js) return response;
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    headers.delete("content-encoding");
    return new Response(patched, { status: response.status, statusText: response.statusText, headers });
  }
  async function gta5Response(event, target) {
    const request = event.request;
    const path = target.pathname;
    if (path === "/data/batch") {
      if (request.method !== "POST") return null;
      return gta5ServeBatch(event, request);
    }
    if (request.method !== "GET" && request.method !== "HEAD") return null;
    if (path.startsWith("/data/batchc/")) {
      return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    }
    let rel;
    try { rel = decodeURIComponent(path.slice(1)); } catch { rel = path.slice(1); }
    const split = await gta5SplitInfo(event);
    if (path.startsWith("/data/")) {
      const info = split.files.get(rel);
      if (info) return gta5ServeSplit(event, request, rel, info);
      return gta5ServeWhole(event, request, rel);
    }
    if (path.startsWith("/b/")) {
      const info = split.files.get(rel);
      if (info) return gta5ServeSplit(event, request, rel, info);
    }
    return null;
  }
  // Read the routed document through a clone so an untouched page keeps its
  // original body; only a page whose base or loader hook actually moved is rebuilt.
  async function rewriteBase(event, response) {
    if (!response || !response.body ||
      !/text\/html/i.test(response.headers.get("content-type") || "")) return response;
    const page = encodedTarget(event.request.url);
    if (!page) return response;
    const html = await response.clone().text();
    const patched = patchPeakPage(patchBackroomsPage(patchSpotifyPage(patchGta5Page(patchRetroraPage(patchGnMathPage(patchCrackPage(resolveBase(stripIntegrity(html), page), page), page), page), page), page), page), page);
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
    // Report startup download bytes to the game page, like the site's own
    // parts worker does, so its loading screen shows real progress.
    const startup = key === "Build/WebBuild.data" || key === "Build/WebBuild.wasm";
    const reportClient = startup && request.method === "GET" && !request.headers.get("range") && event.clientId
      ? self.clients.get(event.clientId).catch(() => null) : null;
    const startupTotal = reportClient
      ? (Number(manifest["Build/WebBuild.data"] && manifest["Build/WebBuild.data"].size) || 0) +
        (Number(manifest["Build/WebBuild.wasm"] && manifest["Build/WebBuild.wasm"].size) || 0)
      : 0;
    let loaded = 0;
    let reported = -1;
    const report = () => {
      if (!reportClient || !startupTotal) return;
      reported = loaded;
      const snapshot = { type: "crack-load-bytes", asset: key, loaded, size, total: startupTotal };
      reportClient.then(client => { if (client) client.postMessage(snapshot); }).catch(() => {});
    };
    report();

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
                report();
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
              // The page can cancel a range read mid-part (for example when the
              // video element moves to a new range); that is not a short part.
              if (closed) return;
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
              loaded += to - from;
              if (at + to > end) {
                closed = true;
                report();
                stop();
                controller.close();
              } else if (loaded - reported >= 1048576) {
                report();
              }
              return;
            }
          }
        } catch (error) {
          if (closed) return;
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
        page.pathname === root.pathname + "player.html" ||
        page.pathname === root.pathname + "spotify.html" ||
        page.pathname === root.pathname + "gilla.html";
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
      response = await patchGta5Script(event, response);
    } catch (error) {
      console.warn("[Seuss proxy] GTA5 script patch skipped:", error);
    }
    try {
      response = await patchStardewScript(event, response);
    } catch (error) {
      console.warn("[Seuss proxy] Stardew script patch skipped:", error);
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
      const spotifyAd = spotifyAdResponse(event.request);
      if (spotifyAd) {
        event.respondWith(spotifyAd);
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
      // R.E.P.O. fast path: the game page is served without the Scramjet
      // runtime, and its Build files come from the worker under the frame path.
      if (event.request.mode === "navigate") {
        const pageTarget = encodedTarget(event.request.url);
        if (pageTarget && isCupheadPage(pageTarget)) {
          event.respondWith(cupheadPageResponse(event));
          return;
        }
        if (pageTarget && isRepoPage(pageTarget)) {
          event.respondWith(repoPageResponse(event));
          return;
        }
      }
      if ((event.request.method === "GET" || event.request.method === "HEAD") &&
          probeUrl.origin === self.location.origin &&
          probeUrl.pathname.startsWith(root.pathname)) {
        const cupheadRel = cupheadRelativePath(probeUrl.pathname);
        if (cupheadRel) {
          event.respondWith(cupheadAssetResponse(event, cupheadRel));
          return;
        }
        const repoRel = repoRelativePath(probeUrl.pathname);
        if (repoRel) {
          event.respondWith(repoAssetResponse(event, repoRel));
          return;
        }
      }
      if (self.$scramjetController.shouldRoute(event)) {
        const target = encodedTarget(event.request.url);
        if (target && target.hostname.toLowerCase() === GTA5_HOST &&
            (target.pathname === "/data/batch" || target.pathname.startsWith("/data/") ||
             target.pathname.startsWith("/b/"))) {
          event.respondWith((async () => {
            try {
              const handled = await gta5Response(event, target);
              if (handled) return handled;
            } catch (error) {
              console.warn("[Seuss proxy] GTA5 data request failed:", target.pathname, error);
              return new Response("GTA5 data request failed: " + (error && error.message ? error.message : error), {
                status: 502,
                headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
              });
            }
            return proxyResponse(event);
          })());
          return;
        }
        if (target && target.hostname.toLowerCase() === CRACK_HOST &&
            /^\/(?:Build|StreamingAssets)\//.test(target.pathname)) {
          event.respondWith(serveCrackSplitFile(event, target));
          return;
        }
        if (isRetroraGameFile(target)) {
          event.respondWith((async () => {
            const direct = await fetchRetroraGameFile(event, target);
            return direct || proxyResponse(event);
          })());
          return;
        }
        if (isDispatchData(target)) {
          event.respondWith((async () => {
            const direct = await fetchDispatchData(event, target);
            return direct || proxyResponse(event);
          })());
          return;
        }
        if (isBackroomsData(target)) {
          event.respondWith(fetchBackroomsData(event, target));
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
  self.addEventListener("activate", (event) => event.waitUntil((async () => {
    await self.clients.claim();
    // Remove the duplicate piece and whole-file caches written by earlier
    // versions of the GTA5 proxy support.
    for (const name of GTA5_OLD_CACHES) {
      try { await caches.delete(name); } catch { /* cache unavailable */ }
    }
  })()));
  // An updated worker can stay in "waiting" while another tab is open. Let the
  // page promote it on demand instead of making the visitor close every tab
  // before a proxy fix can take effect.
  self.addEventListener("message", (event) => {
    if (event.data === "seuss-skip-waiting" && typeof self.skipWaiting === "function")
      event.waitUntil(self.skipWaiting());
  });
})();
