(function () {
  "use strict";

  var API_URL = "https://itunes.apple.com/search";
  var SPOTIFY_AUTHORIZE_URL = "https://accounts.spotify.com/authorize";
  var SPOTIFY_TOKEN_URL = "https://accounts.spotify.com/api/token";
  var SPOTIFY_API_URL = "https://api.spotify.com/v1";
  var SPOTIFY_SDK_URL = "https://sdk.scdn.co/spotify-player.js";
  var SPOTIFY_SCOPES = "streaming user-read-private user-modify-playback-state";
  var SPOTIFY_PLAYER_NAME = "win11React Spotify";
  var FALLBACK_ART = "./ic_spotify_logo.svg";

  var STORAGE_KEY = "win11-spotify-v1";
  var CLIENT_KEY = "win11-spotify-client-v1";
  var AUTH_KEY = "win11-spotify-auth-v1";
  var AUTH_ERROR_KEY = "win11-spotify-auth-error-v1";
  var JUST_LOGIN_KEY = "win11-spotify-just-login-v1";
  var PKCE_KEY = "win11-spotify-pkce-v1";
  var CLIENT_ID_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;
  var PKCE_MAX_AGE_MS = 15 * 60 * 1000;
  var MAX_RECENT = 12;
  var SEARCH_LIMIT = 25;
  var HOME_LIMIT = 12;
  var MAX_QUEUE_URIS = 100;

  var HOME_SECTIONS = [
    { id: "weeknd", title: "The Weeknd Radio", blurb: "Hits from The Weeknd and guests", query: "The Weeknd" },
    { id: "taylor", title: "Taylor Swift Radio", blurb: "Taylor Swift favorites", query: "Taylor Swift" },
    { id: "dua", title: "Dua Lipa Radio", blurb: "Dance-pop to keep you moving", query: "Dua Lipa" },
    { id: "badbunny", title: "Bad Bunny Radio", blurb: "Latin hits and reggaeton", query: "Bad Bunny" },
    { id: "billie", title: "Billie Eilish Radio", blurb: "Alt-pop essentials", query: "Billie Eilish" }
  ];

  var BROWSE = [
    { label: "Pop", term: "pop hits", color: "#e13300" },
    { label: "Hip-Hop", term: "hip hop hits", color: "#ba5d07" },
    { label: "Rock", term: "rock classics", color: "#b0282f" },
    { label: "Electronic", term: "electronic dance", color: "#158a8a" },
    { label: "R&B", term: "r&b hits", color: "#7358ff" },
    { label: "Latin", term: "latin hits", color: "#c41e3a" },
    { label: "Country", term: "country hits", color: "#8d5b2a" },
    { label: "Jazz", term: "jazz classics", color: "#3d5a80" },
    { label: "Chill", term: "chill acoustic", color: "#2a6f6b" },
    { label: "Workout", term: "workout songs", color: "#d7263d" },
    { label: "Indie", term: "indie rock", color: "#4a4e69" },
    { label: "Classical", term: "classical music", color: "#5c4d7d" }
  ];

  var CHIPS = ["Blinding Lights", "Taylor Swift", "The Weeknd", "Dua Lipa", "Billie Eilish", "Bad Bunny", "Queen", "Daft Punk"];

  var ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    play: '<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/>',
    prev: '<path d="M6 5v14"/><path d="M19 6v12l-10-6z" fill="currentColor" stroke="none"/>',
    next: '<path d="M18 5v14"/><path d="M5 6v12l10-6z" fill="currentColor" stroke="none"/>',
    shuffle: '<path d="M3 7h3.2c2 0 3.2 1 4.4 2.7l2.6 3.6c1.2 1.7 2.4 3.7 4.4 3.7H21"/><path d="m17 3 4 4-4 4"/><path d="M3 17h3.2c1.2 0 2.1-.4 2.9-1.1"/><path d="M14.1 9.1C14.9 8.4 15.8 8 17 8h4"/><path d="m17 13 4 4-4 4"/>',
    repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    repeatOne: '<path d="m17 2 4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/><path d="M11 10.5l1.8-1v5"/><path d="M11.2 14.5h3.2"/>',
    heart: '<path d="M12 20.5s-7.4-4.5-9.2-8.9A5.2 5.2 0 0 1 12 6.7a5.2 5.2 0 0 1 9.2 4.9c-1.8 4.4-9.2 8.9-9.2 8.9z"/>',
    heartFilled: '<path d="M12 20.5s-7.4-4.5-9.2-8.9A5.2 5.2 0 0 1 12 6.7a5.2 5.2 0 0 1 9.2 4.9c-1.8 4.4-9.2 8.9-9.2 8.9z" fill="currentColor" stroke="none"/>',
    volume: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6"/><path d="M18 6.5a7.6 7.6 0 0 1 0 11"/>',
    mute: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="m16 9.5 5 5"/><path d="m21 9.5-5 5"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    sliders: '<path d="M4 21v-7"/><path d="M4 10V3"/><path d="M12 21v-9"/><path d="M12 8V3"/><path d="M20 21v-5"/><path d="M20 12V3"/><path d="M1 14h6"/><path d="M9 8h6"/><path d="M17 16h6"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>'
  };

  var el = {};
  var audio = null;
  var homeById = new Map();
  var lists = new Map();
  var searchCache = new Map();
  var searchDebounce = null;
  var searchAbort = null;
  var searchSeq = 0;
  var playToken = 0;
  var errorSkip = 0;
  var seekDragging = false;
  var toastTimer = null;

  var state = {
    view: "home",
    query: "",
    searchStatus: "idle",
    searchError: "",
    searchResults: [],
    home: [],
    playlist: null,
    current: null,
    queue: [],
    index: -1,
    context: "",
    playing: false,
    currentTime: 0,
    duration: 0,
    shuffle: false,
    repeat: "off",
    volume: 0.8,
    muted: false,
    liked: [],
    recent: []
  };

  var auth = {
    clientId: "",
    tokens: null,
    profile: null,
    premium: false,
    productKnown: false,
    sdk: "off",
    deviceId: "",
    notice: "",
    justLoggedIn: false
  };

  var player = null;
  var refreshPromise = null;
  var sessionSeq = 0;
  var sdkScriptState = "none";
  var sdkCallbacks = [];
  var popupWatch = null;
  var pendingPlay = null;
  var loadedMode = "it";
  var homeRequested = false;
  var sdkAnchor = { at: 0, pos: 0 };
  var lastSdkUri = "";
  var setupReturnFocus = null;
  var resumeAfterShow = false;

  function $(id) {
    return document.getElementById(id);
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatTime(seconds) {
    var total = isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
    var mins = Math.floor(total / 60);
    var secs = total % 60;
    return mins + ":" + (secs < 10 ? "0" : "") + secs;
  }

  function isHttpsUrl(value) {
    return typeof value === "string" && value.indexOf("https://") === 0;
  }

  function isSpotifyUri(uri) {
    return typeof uri === "string" && uri.indexOf("spotify:track:") === 0;
  }

  function isSpotifyTrack(track) {
    return !!(track && isSpotifyUri(track.uri));
  }

  function isPreviewable(track) {
    return !!(track && isHttpsUrl(track.preview));
  }

  function isSafeArtwork(value) {
    return isHttpsUrl(value) || value === FALLBACK_ART;
  }

  function isValidTrack(track) {
    return !!(track && track.id != null && typeof track.title === "string" && typeof track.artist === "string" &&
      isSafeArtwork(track.artwork) && (isPreviewable(track) || isSpotifyTrack(track)));
  }

  function icon(name, size) {
    var body = ICONS[name];
    if (!body) return "";
    var px = size || 20;
    return '<svg width="' + px + '" height="' + px + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + body + "</svg>";
  }

  function paintIcons(root) {
    (root || document).querySelectorAll("[data-icon]").forEach(function (node) {
      var name = node.getAttribute("data-icon");
      if (ICONS[name]) node.innerHTML = icon(name, 20);
    });
  }

  function setBtnIcon(btn, name, size) {
    if (!btn) return;
    var span = btn.querySelector(".ic");
    if (!span) return;
    span.removeAttribute("data-icon");
    span.innerHTML = icon(name, size || 18);
  }

  function safeCall(target, method, arg) {
    if (!target || typeof target[method] !== "function") return null;
    var result = null;
    try {
      result = target[method](arg);
    } catch (e) {
      return null;
    }
    if (result && typeof result.then === "function") result.then(null, function () {});
    return result;
  }

  function withTimeout(promise, ms) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var timer = setTimeout(function () {
        if (done) return;
        done = true;
        var err = new Error("Spotify did not answer in time");
        err.timeout = true;
        reject(err);
      }, ms);
      promise.then(function (value) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(value);
      }, function (err) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        reject(err);
      });
    });
  }

  function isSafeReturnUrl(url) {
    if (typeof url !== "string" || !url) return false;
    try {
      var parsed = new URL(url, window.location.href);
      return parsed.origin === window.location.origin;
    } catch (e) {
      return false;
    }
  }

  /* ---------- Spotify login (Authorization Code with PKCE) ---------- */

  function readSavedClientId() {
    try {
      var value = (localStorage.getItem(CLIENT_KEY) || "").trim();
      return CLIENT_ID_PATTERN.test(value) ? value : "";
    } catch (e) {
      return "";
    }
  }

  function readConfigClientId() {
    var cfg = window.SPOTIFY_CONFIG;
    var value = cfg && typeof cfg.CLIENT_ID === "string" ? cfg.CLIENT_ID.trim() : "";
    return CLIENT_ID_PATTERN.test(value) ? value : "";
  }

  function resolveClientId() {
    return readSavedClientId() || readConfigClientId();
  }

  function redirectUri() {
    return window.location.origin + window.location.pathname;
  }

  function randomString(length) {
    var chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    var bytes = new Uint8Array(length);
    window.crypto.getRandomValues(bytes);
    var out = "";
    for (var i = 0; i < length; i++) out += chars.charAt(bytes[i] % chars.length);
    return out;
  }

  function base64Url(buffer) {
    var bytes = new Uint8Array(buffer);
    var binary = "";
    for (var i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function sha256Bytes(text) {
    return window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  }

  function readPkce() {
    try {
      var raw = localStorage.getItem(PKCE_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      return data && typeof data === "object" ? data : null;
    } catch (e) {
      return null;
    }
  }

  function writePkce(data) {
    try { localStorage.setItem(PKCE_KEY, JSON.stringify(data)); } catch (e) {}
  }

  function clearPkce() {
    try { localStorage.removeItem(PKCE_KEY); } catch (e) {}
  }

  function readStoredAuth() {
    try {
      var raw = localStorage.getItem(AUTH_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      var t = data && data.tokens;
      if (!t || typeof t.access_token !== "string" || typeof t.refresh_token !== "string") return null;
      var p = data.profile;
      return {
        tokens: {
          access_token: t.access_token,
          refresh_token: t.refresh_token,
          expires_at: Number(t.expires_at) || 0,
          scope: typeof t.scope === "string" ? t.scope : "",
          client_id: typeof t.client_id === "string" ? t.client_id : ""
        },
        profile: p && typeof p.name === "string" ? { name: p.name, id: String(p.id || ""), product: String(p.product || "") } : null
      };
    } catch (e) {
      return null;
    }
  }

  function saveAuth() {
    try {
      if (!auth.tokens) {
        localStorage.removeItem(AUTH_KEY);
        return;
      }
      localStorage.setItem(AUTH_KEY, JSON.stringify({ tokens: auth.tokens, profile: auth.profile }));
    } catch (e) {}
  }

  function storeAuthError(message) {
    try { localStorage.setItem(AUTH_ERROR_KEY, message); } catch (e) {}
  }

  function peekAuthError() {
    try { return localStorage.getItem(AUTH_ERROR_KEY) || ""; } catch (e) { return ""; }
  }

  function drainAuthError() {
    var message = peekAuthError();
    if (!message) return;
    try { localStorage.removeItem(AUTH_ERROR_KEY); } catch (e) {}
    showToast(message);
  }

  function markJustLoggedIn() {
    auth.justLoggedIn = true;
    try { localStorage.setItem(JUST_LOGIN_KEY, "1"); } catch (e) {}
    try { localStorage.removeItem(AUTH_ERROR_KEY); } catch (e) {}
  }

  function consumeJustLoggedIn() {
    var flag = auth.justLoggedIn;
    auth.justLoggedIn = false;
    try {
      if (localStorage.getItem(JUST_LOGIN_KEY) === "1") {
        flag = true;
        localStorage.removeItem(JUST_LOGIN_KEY);
      }
    } catch (e) {}
    return flag;
  }

  function clearJustLoggedIn() {
    auth.justLoggedIn = false;
    try { localStorage.removeItem(JUST_LOGIN_KEY); } catch (e) {}
  }

  async function exchangeCode(code, pkce) {
    var body = new URLSearchParams();
    body.set("grant_type", "authorization_code");
    body.set("code", code);
    body.set("redirect_uri", pkce.redirectUri);
    body.set("client_id", pkce.clientId);
    body.set("code_verifier", pkce.verifier);
    var res = await fetch(SPOTIFY_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString()
    });
    if (!res.ok) throw new Error("Spotify login could not be finished (" + res.status + ")");
    var data = await res.json();
    if (!data || typeof data.access_token !== "string" || typeof data.refresh_token !== "string") {
      throw new Error("Spotify login returned no token");
    }
    auth.clientId = pkce.clientId;
    auth.tokens = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: Date.now() + (Number(data.expires_in) || 3600) * 1000,
      scope: typeof data.scope === "string" ? data.scope : "",
      client_id: pkce.clientId
    };
    auth.profile = null;
    auth.premium = false;
    auth.productKnown = false;
    auth.sdk = "off";
    auth.deviceId = "";
    auth.notice = "";
    saveAuth();
    markJustLoggedIn();
  }

  function finishAuthFailure(message, cleanUrl, pkce) {
    storeAuthError(message);
    if (pkce && pkce.popup) {
      window.close();
      setTimeout(function () {
        if (el.view) {
          el.view.innerHTML = '<section class="search-head"><h1>Sign in failed</h1><p>' + esc(message) + '</p></section>' +
            '<div class="state-box"><a class="retry-btn" href="./index.html">Back to Spotify</a></div>';
        }
      }, 450);
      return;
    }
    window.location.replace(cleanUrl);
  }

  function handleAuthCallback() {
    var search = window.location.search || "";
    if (!search) return false;
    var params = new URLSearchParams(search);
    var code = params.get("code");
    var error = params.get("error");
    var stateParam = params.get("state");
    if (!code && !error) return false;
    var cleanUrl = window.location.pathname + window.location.hash;
    var pkce = readPkce();
    clearPkce();
    if (error) {
      finishAuthFailure(error === "access_denied" ? "Spotify login was cancelled." : "Spotify login failed. Try again.", cleanUrl, pkce);
      return true;
    }
    var fresh = !!(pkce && Number(pkce.createdAt) > 0 && Date.now() - Number(pkce.createdAt) < PKCE_MAX_AGE_MS);
    if (!fresh || !pkce.verifier || !pkce.redirectUri || !pkce.clientId || pkce.state !== stateParam) {
      finishAuthFailure("Spotify login check failed. Try again.", cleanUrl, pkce);
      return true;
    }
    if (el.view) {
      el.view.innerHTML = '<section class="search-head"><h1>Signing in to Spotify</h1><p>Finishing your Spotify login...</p></section>' +
        '<div class="spinner-row"><span class="spinner" aria-hidden="true"></span><span>Connecting your Spotify account...</span></div>';
    }
    exchangeCode(code, pkce).then(function () {
      if (pkce.popup) {
        window.close();
        setTimeout(function () {
          if (el.view) {
            el.view.innerHTML = '<section class="search-head"><h1>You are logged in</h1><p>Close this window and return to Spotify.</p></section>';
          }
        }, 450);
        return;
      }
      if (isSafeReturnUrl(pkce.returnUrl)) window.location.replace(pkce.returnUrl);
      else window.location.replace(cleanUrl);
    }).catch(function () {
      finishAuthFailure("Spotify login failed. Check the Client ID and Redirect URI, then try again.", cleanUrl, pkce);
    });
    return true;
  }

  function watchPopup(popup) {
    if (popupWatch) {
      clearInterval(popupWatch);
      popupWatch = null;
    }
    popupWatch = setInterval(function () {
      var closed = !popup || popup.closed;
      if (closed || loggedIn()) {
        clearInterval(popupWatch);
        popupWatch = null;
        if (closed && !loggedIn()) clearPkce();
      }
    }, 700);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return legacyCopy(); });
    }
    return Promise.resolve(legacyCopy());
  }

  function legacyCopy() {
    try {
      var input = el.redirectUri;
      input.focus();
      input.select();
      var ok = document.execCommand("copy");
      try { window.getSelection().removeAllRanges(); } catch (e) {}
      return !!ok;
    } catch (e) {
      return false;
    }
  }

  function openSetup() {
    if (!el.setupModal) return;
    setupReturnFocus = document.activeElement;
    el.redirectUri.value = redirectUri();
    el.clientIdInput.value = readSavedClientId() || readConfigClientId();
    el.setupError.textContent = "";
    el.setupError.hidden = true;
    el.setupModal.hidden = false;
    try {
      el.clientIdInput.focus();
      el.clientIdInput.select();
    } catch (e) {}
  }

  function closeSetup() {
    if (!el.setupModal || el.setupModal.hidden) return;
    el.setupModal.hidden = true;
    var target = setupReturnFocus;
    setupReturnFocus = null;
    if (target && typeof target.focus === "function" && document.contains(target)) {
      try { target.focus(); } catch (e) {}
    }
  }

  function saveSetup() {
    var value = el.clientIdInput.value.trim();
    if (!CLIENT_ID_PATTERN.test(value)) {
      el.setupError.textContent = "That is not a Spotify Client ID. Copy the Client ID from your Spotify developer app (32 letters and numbers).";
      el.setupError.hidden = false;
      try { el.clientIdInput.focus(); } catch (e) {}
      return;
    }
    try { localStorage.setItem(CLIENT_KEY, value); } catch (e) {}
    auth.clientId = value;
    closeSetup();
    beginAuth();
  }

  function requestLogin() {
    if (loggedIn()) return;
    var clientId = resolveClientId();
    if (!clientId) {
      openSetup();
      return;
    }
    auth.clientId = clientId;
    beginAuth();
  }

  async function beginAuth() {
    var clientId = resolveClientId();
    if (!clientId) {
      openSetup();
      return;
    }
    auth.clientId = clientId;
    if (!window.crypto || !window.crypto.subtle || typeof window.crypto.getRandomValues !== "function") {
      showToast("Spotify login needs a secure page (HTTPS).");
      return;
    }
    var popup = null;
    try {
      popup = window.open("about:blank", "win11-spotify-login", "width=480,height=740");
    } catch (e) {
      popup = null;
    }
    if (popup) {
      try {
        popup.document.title = "Spotify login";
        popup.document.body.style.cssText = "margin:0;padding:28px;background:#121212;color:#fff;font-family:Segoe UI,Arial,sans-serif;";
        popup.document.body.textContent = "Opening Spotify login...";
      } catch (e) {}
    }
    var verifier = randomString(64);
    var stateParam = randomString(16);
    var challenge;
    try {
      challenge = base64Url(await sha256Bytes(verifier));
    } catch (e) {
      if (popup) { try { popup.close(); } catch (err) {} }
      showToast("Could not start Spotify login. Try again.");
      return;
    }
    var returnUrl = "";
    if (window.top !== window.self) {
      try {
        if (window.top.location.origin === window.location.origin) returnUrl = window.top.location.href;
      } catch (e) {
        returnUrl = "";
      }
    }
    writePkce({
      createdAt: Date.now(),
      verifier: verifier,
      state: stateParam,
      redirectUri: redirectUri(),
      clientId: clientId,
      returnUrl: returnUrl,
      popup: !!popup
    });
    var params = new URLSearchParams();
    params.set("client_id", clientId);
    params.set("response_type", "code");
    params.set("redirect_uri", redirectUri());
    params.set("state", stateParam);
    params.set("scope", SPOTIFY_SCOPES);
    params.set("code_challenge_method", "S256");
    params.set("code_challenge", challenge);
    var url = SPOTIFY_AUTHORIZE_URL + "?" + params.toString();
    if (popup) {
      try {
        popup.location.href = url;
      } catch (e) {
        try { popup.close(); } catch (err) {}
        popup = null;
      }
    }
    if (!popup) {
      try {
        window.top.location.href = url;
      } catch (e) {
        window.location.href = url;
      }
      return;
    }
    watchPopup(popup);
  }

  /* ---------- Spotify access token and Web API ---------- */

  function loggedIn() {
    return !!(auth.tokens && auth.tokens.access_token);
  }

  function fullMode() {
    return loggedIn() && auth.premium && auth.sdk !== "error";
  }

  function currentCatalogMode() {
    return fullMode() ? "sp" : "it";
  }

  function checkingSession() {
    return loggedIn() && !auth.productKnown && auth.sdk === "connecting";
  }

  function handleAuthError(err) {
    if (err && err.expired) {
      if (loggedIn()) {
        signOut(true);
        showToast("Spotify login expired. Log in again.");
      }
      return true;
    }
    return false;
  }

  async function getAccessToken(force) {
    if (!auth.tokens) {
      var missing = new Error("Not logged in to Spotify");
      missing.expired = true;
      throw missing;
    }
    if (!force && Date.now() < auth.tokens.expires_at - 60000) return auth.tokens.access_token;
    if (refreshPromise) return refreshPromise;
    refreshPromise = (async function () {
      var tokens = auth.tokens;
      if (!tokens || !tokens.refresh_token) {
        var gone = new Error("Not logged in to Spotify");
        gone.expired = true;
        throw gone;
      }
      var body = new URLSearchParams();
      body.set("grant_type", "refresh_token");
      body.set("refresh_token", tokens.refresh_token);
      body.set("client_id", tokens.client_id || auth.clientId || resolveClientId());
      var res = await fetch(SPOTIFY_TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString()
      });
      if (res.status === 400 || res.status === 401) {
        var expired = new Error("Spotify login expired");
        expired.expired = true;
        throw expired;
      }
      if (!res.ok) throw new Error("Could not refresh the Spotify login (" + res.status + ")");
      var data = await res.json();
      if (!data || typeof data.access_token !== "string") throw new Error("Could not refresh the Spotify login");
      if (!auth.tokens) {
        var ended = new Error("Not logged in to Spotify");
        ended.expired = true;
        throw ended;
      }
      auth.tokens.access_token = data.access_token;
      if (typeof data.refresh_token === "string" && data.refresh_token) auth.tokens.refresh_token = data.refresh_token;
      auth.tokens.expires_at = Date.now() + (Number(data.expires_in) || 3600) * 1000;
      if (typeof data.scope === "string") auth.tokens.scope = data.scope;
      saveAuth();
      return auth.tokens.access_token;
    })();
    try {
      return await refreshPromise;
    } finally {
      refreshPromise = null;
    }
  }

  async function spotifyApi(path, options) {
    options = options || {};
    var token = await getAccessToken();
    function send(tk) {
      var headers = { Authorization: "Bearer " + tk };
      var init = { method: options.method || "GET", headers: headers };
      if (options.signal) init.signal = options.signal;
      if (options.body !== undefined) {
        headers["Content-Type"] = "application/json";
        init.body = JSON.stringify(options.body);
      }
      return fetch(SPOTIFY_API_URL + path, init);
    }
    var res = await send(token);
    if (res.status === 401) {
      token = await getAccessToken(true);
      res = await send(token);
    }
    if (res.status === 204) return null;
    if (!res.ok) {
      var message = "";
      try {
        var data = await res.json();
        if (data && data.error) message = typeof data.error === "string" ? data.error : String(data.error.message || "");
      } catch (e) {}
      var err = new Error(message || ("Spotify returned " + res.status));
      err.status = res.status;
      if (res.status === 401) err.expired = true;
      throw err;
    }
    return res.json();
  }

  function pickArtwork(images) {
    if (!Array.isArray(images)) return "";
    var best = "";
    var bestScore = Infinity;
    var any = "";
    for (var i = 0; i < images.length; i++) {
      var img = images[i];
      if (!img || !isHttpsUrl(img.url)) continue;
      if (!any) any = img.url;
      var width = Number(img.width) > 0 ? Number(img.width) : 0;
      if (width >= 300 && Math.abs(width - 400) < bestScore) {
        best = img.url;
        bestScore = Math.abs(width - 400);
      }
    }
    return best || any;
  }

  function normalizeSpotifyTrack(item) {
    if (!item || typeof item.id !== "string" || !item.id || typeof item.name !== "string" || !isSpotifyUri(item.uri)) return null;
    var artists = Array.isArray(item.artists)
      ? item.artists.map(function (a) { return a && a.name ? String(a.name) : ""; }).filter(Boolean)
      : [];
    return {
      id: "sp_" + item.id,
      title: item.name,
      artist: artists.join(", ") || "Unknown artist",
      album: item.album && item.album.name ? String(item.album.name) : "",
      artwork: pickArtwork(item.album && item.album.images) || FALLBACK_ART,
      preview: isHttpsUrl(item.preview_url) ? item.preview_url : "",
      durationMs: Number(item.duration_ms) > 0 ? Number(item.duration_ms) : 0,
      uri: item.uri
    };
  }

  function trackFromSdk(sdkTrack, durationMs) {
    var artists = Array.isArray(sdkTrack.artists)
      ? sdkTrack.artists.map(function (a) { return a && a.name ? String(a.name) : ""; }).filter(Boolean)
      : [];
    var id = typeof sdkTrack.id === "string" && sdkTrack.id ? sdkTrack.id : String(sdkTrack.uri || "").split(":").pop();
    return {
      id: "sp_" + id,
      title: String(sdkTrack.name || "Unknown title"),
      artist: artists.join(", ") || "Unknown artist",
      album: sdkTrack.album && sdkTrack.album.name ? String(sdkTrack.album.name) : "",
      artwork: pickArtwork(sdkTrack.album && sdkTrack.album.images) || FALLBACK_ART,
      preview: "",
      durationMs: Number(durationMs) > 0 ? Number(durationMs) : 0,
      uri: sdkTrack.uri
    };
  }

  /* ---------- Spotify Web Playback SDK ---------- */

  function onSdkScriptReady() {
    sdkScriptState = "loaded";
    var waiting = sdkCallbacks.splice(0);
    waiting.forEach(function (cb) {
      try { cb(true); } catch (e) {}
    });
  }

  function ensureSdkLoaded(cb) {
    if (window.Spotify && window.Spotify.Player) {
      cb(true);
      return;
    }
    if (sdkScriptState === "loaded") {
      cb(false);
      return;
    }
    sdkCallbacks.push(cb);
    if (sdkScriptState === "loading") return;
    sdkScriptState = "loading";
    window.onSpotifyWebPlaybackSDKReady = onSdkScriptReady;
    var script = document.createElement("script");
    script.src = SPOTIFY_SDK_URL;
    script.async = true;
    script.onerror = function () {
      sdkScriptState = "error";
      var waiting = sdkCallbacks.splice(0);
      waiting.forEach(function (fn) {
        try { fn(false); } catch (e) {}
      });
    };
    document.head.appendChild(script);
  }

  function teardownPlayer() {
    pendingPlay = null;
    lastSdkUri = "";
    sdkAnchor.at = 0;
    sdkAnchor.pos = 0;
    if (!player) return;
    var old = player;
    player = null;
    safeCall(old, "disconnect");
  }

  function failPlayer(message) {
    teardownPlayer();
    auth.sdk = "error";
    auth.deviceId = "";
    auth.notice = message;
    clearJustLoggedIn();
    onAuthOrSdkChange();
    showToast(message);
  }

  function pauseSdk() {
    if (player) safeCall(player, "pause");
  }

  function startPlayer() {
    if (player || !fullMode()) return;
    auth.sdk = "connecting";
    auth.deviceId = "";
    auth.notice = "";
    updateAuthUI();
    ensureSdkLoaded(function (ok) {
      if (player || !fullMode()) return;
      if (!ok || !window.Spotify || !window.Spotify.Player) {
        failPlayer("The Spotify player could not load. Check your connection or ad blocker.");
        return;
      }
      var created;
      try {
        created = new window.Spotify.Player({
          name: SPOTIFY_PLAYER_NAME,
          getOAuthToken: function (cb) {
            getAccessToken().then(function (token) {
              cb(token);
            }).catch(function () {});
          },
          volume: state.muted ? 0 : state.volume,
          enableMediaSession: true
        });
      } catch (e) {
        failPlayer("The Spotify player could not start in this browser.");
        return;
      }
      player = created;
      created.addListener("ready", function (info) {
        if (player !== created) return;
        auth.deviceId = info && info.device_id ? String(info.device_id) : "";
        auth.sdk = "ready";
        auth.notice = "";
        var fresh = consumeJustLoggedIn();
        onAuthOrSdkChange();
        if (fresh) {
          showToast("Logged in as " + (auth.profile && auth.profile.name ? auth.profile.name : "Spotify user") + ". Full songs are on.");
        }
        if (pendingPlay) {
          var queued = pendingPlay;
          pendingPlay = null;
          playOnSpotify(queued.queue, queued.index);
        }
      });
      created.addListener("not_ready", function () {
        if (player !== created) return;
        auth.deviceId = "";
        if (auth.sdk === "ready") {
          auth.sdk = "connecting";
          onAuthOrSdkChange();
        }
      });
      created.addListener("player_state_changed", function (sdkState) {
        if (player !== created) return;
        onPlayerState(sdkState);
      });
      created.addListener("initialization_error", function (e) {
        if (player !== created) return;
        var extra = e && e.message ? " (" + e.message + ")" : "";
        failPlayer("This browser cannot play Spotify songs" + extra + ". 30-second previews still work.");
      });
      created.addListener("authentication_error", function () {
        if (player !== created) return;
        failPlayer("Spotify could not verify your login. Log out and log in again.");
      });
      created.addListener("account_error", function () {
        if (player !== created) return;
        auth.premium = false;
        auth.productKnown = true;
        failPlayer("Full songs need Spotify Premium. The 30-second previews still work.");
      });
      created.addListener("playback_error", function (e) {
        if (player !== created) return;
        showToast("Spotify could not play that song." + (e && e.message ? " " + e.message : ""));
      });
      created.addListener("autoplay_failed", function () {
        if (player !== created) return;
        showToast("Press play to start the song.");
      });
      try {
        var connected = created.connect();
        if (connected && typeof connected.then === "function") {
          connected.then(function (success) {
            if (player !== created) return;
            if (!success) failPlayer("Could not connect to Spotify. Check your connection.");
          }).catch(function () {});
        }
      } catch (e) {
        failPlayer("Could not connect to Spotify.");
      }
    });
  }

  function previewPlaying() {
    return !!(state.current && !isSpotifyTrack(state.current) && isPreviewable(state.current));
  }

  function onPlayerState(sdkState) {
    if (!player || !fullMode()) return;
    if (previewPlaying()) {
      if (sdkState && !sdkState.paused) pauseSdk();
      return;
    }
    var track = sdkState && sdkState.track_window ? sdkState.track_window.current_track : null;
    if (!track) {
      if (state.playing) {
        state.playing = false;
        renderPlayer();
        refreshRowStates();
      }
      return;
    }
    var durationMs = Number(sdkState.duration) > 0 ? Number(sdkState.duration) : 0;
    var positionMs = Number(sdkState.position) > 0 ? Number(sdkState.position) : 0;
    sdkAnchor.at = Date.now();
    sdkAnchor.pos = positionMs;
    state.currentTime = positionMs / 1000;
    if (durationMs > 0) state.duration = durationMs / 1000;
    state.playing = !sdkState.paused;
    state.shuffle = !!sdkState.shuffle;
    state.repeat = sdkState.repeat_mode === 2 ? "one" : sdkState.repeat_mode === 1 ? "all" : "off";

    var uri = typeof track.uri === "string" ? track.uri : "";
    var trackChanged = uri !== lastSdkUri;
    lastSdkUri = uri;
    var matchIndex = -1;
    for (var i = 0; i < state.queue.length; i++) {
      if (state.queue[i] && state.queue[i].uri === uri) {
        matchIndex = i;
        break;
      }
    }
    if (matchIndex >= 0) {
      state.index = matchIndex;
      state.current = state.queue[matchIndex];
      if (durationMs > 0) state.current.durationMs = durationMs;
    } else {
      state.current = trackFromSdk(track, durationMs);
      state.queue = [state.current];
      state.index = 0;
      trackChanged = true;
    }
    if (trackChanged) {
      pushRecent(state.current);
      if (state.context === "") state.context = "Spotify";
      renderAll();
    } else {
      renderPlayer();
      refreshRowStates();
    }
  }

  function sdkProgressTick() {
    if (!fullMode() || auth.sdk !== "ready" || !state.current || !isSpotifyTrack(state.current)) return;
    if (!state.playing || !sdkAnchor.at) return;
    var cur = sdkAnchor.pos / 1000 + (Date.now() - sdkAnchor.at) / 1000;
    if (state.duration > 0) cur = Math.min(cur, state.duration);
    state.currentTime = cur;
    updateProgressUI();
  }

  function onPageHide() {
    // The app window closed, or the page is going away. Stop the music now.
    resumeAfterShow = fullMode() && !!player;
    stopPreviewAudio();
    state.playing = false;
    if (player) safeCall(player, "pause");
    teardownPlayer();
    if (auth.sdk !== "error") auth.sdk = "off";
    auth.deviceId = "";
  }

  function onPageShow(event) {
    if (!event || !event.persisted) return;
    // The page came back from the browser cache with the player shut down.
    // Clear the old song, then start the player again if full songs were on.
    var wasFull = resumeAfterShow;
    resumeAfterShow = false;
    stopPreviewAudio();
    state.queue = [];
    state.index = -1;
    state.current = null;
    state.currentTime = 0;
    state.duration = 0;
    state.playing = false;
    state.context = "";
    updateAuthUI();
    renderAll();
    if (wasFull && loggedIn()) startSession();
  }

  function syncSpotifyOptions() {
    if (!fullMode() || !player) return;
    spotifyApi("/me/player/shuffle?state=" + (state.shuffle ? "true" : "false"), { method: "PUT" }).catch(function () {});
    var repeat = state.repeat === "one" ? "track" : state.repeat === "all" ? "context" : "off";
    spotifyApi("/me/player/repeat?state=" + repeat, { method: "PUT" }).catch(function () {});
  }

  async function playOnSpotify(queue, index) {
    if (!fullMode()) return;
    if (player) safeCall(player, "activateElement");
    if (auth.sdk !== "ready" || !auth.deviceId || !player) {
      pendingPlay = { queue: (queue || []).slice(), index: index };
      if (!player && auth.sdk !== "connecting") startPlayer();
      showToast("Connecting to Spotify...");
      return;
    }
    var target = queue && queue[index] ? queue[index] : null;
    var items = [];
    for (var i = 0; i < queue.length && items.length < MAX_QUEUE_URIS; i++) {
      if (isSpotifyTrack(queue[i])) items.push(queue[i]);
    }
    if (target && isSpotifyTrack(target) && items.indexOf(target) < 0) items.push(target);
    if (!items.length) return;
    var offset = items.indexOf(target);
    if (offset < 0) offset = 0;
    var uris = items.map(function (t) { return t.uri; });
    try {
      await spotifyApi("/me/player/play?device_id=" + encodeURIComponent(auth.deviceId), {
        method: "PUT",
        body: { uris: uris, offset: { position: offset } }
      });
      state.playing = true;
      renderPlayer();
      refreshRowStates();
      syncSpotifyOptions();
    } catch (e) {
      if (handleAuthError(e)) return;
      if (e && e.status === 404) {
        teardownPlayer();
        auth.sdk = "connecting";
        pendingPlay = { queue: queue.slice(), index: index };
        updateAuthUI();
        startPlayer();
        return;
      }
      state.playing = false;
      renderPlayer();
      refreshRowStates();
      showToast("Spotify could not play this song. " + (e && e.message ? e.message : "Try again."));
    }
  }

  /* ---------- Tracks from Apple Music (30-second previews) and Spotify ---------- */

  function normalizeTrack(item) {
    if (!item || !isHttpsUrl(item.previewUrl) || !isHttpsUrl(item.artworkUrl100)) return null;
    var id = item.trackId != null ? String(item.trackId) : item.previewUrl;
    var artwork = item.artworkUrl100.replace("100x100bb", "400x400bb");
    if (!isHttpsUrl(artwork)) artwork = item.artworkUrl100;
    return {
      id: id,
      title: String(item.trackName || "Unknown title"),
      artist: String(item.artistName || "Unknown artist"),
      album: String(item.collectionName || ""),
      artwork: artwork,
      preview: item.previewUrl,
      durationMs: Number(item.trackTimeMillis) > 0 ? Number(item.trackTimeMillis) : 30000
    };
  }

  function dedupeTracks(tracks) {
    var seen = new Set();
    var out = [];
    (tracks || []).forEach(function (track) {
      if (track && track.id != null && !seen.has(track.id)) {
        seen.add(track.id);
        out.push(track);
      }
    });
    return out;
  }

  function normalizeResults(items) {
    if (!Array.isArray(items)) return [];
    return dedupeTracks(items.map(normalizeTrack).filter(Boolean));
  }

  function loadSaved() {
    var saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") || {};
    } catch (e) {
      saved = {};
    }
    if (Array.isArray(saved.liked)) {
      state.liked = dedupeTracks(saved.liked.filter(isValidTrack));
    }
    if (Array.isArray(saved.recent)) {
      state.recent = dedupeTracks(saved.recent.filter(isValidTrack)).slice(0, MAX_RECENT);
    }
    if (typeof saved.volume === "number" && isFinite(saved.volume)) {
      state.volume = Math.min(1, Math.max(0, saved.volume));
    }
    state.muted = !!saved.muted;
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        liked: state.liked,
        recent: state.recent,
        volume: state.volume,
        muted: state.muted
      }));
    } catch (e) {}
  }

  function cacheKey(term, limit) {
    return currentCatalogMode() + "|" + String(term || "").trim().toLowerCase() + "|" + limit;
  }

  function getCached(term, limit) {
    return searchCache.get(cacheKey(term, limit));
  }

  async function fetchSongs(term, limit, externalSignal) {
    var key = cacheKey(term, limit);
    if (searchCache.has(key)) return searchCache.get(key);
    var controller = new AbortController();
    var onAbort = null;
    if (externalSignal) {
      if (externalSignal.aborted) controller.abort();
      else {
        onAbort = function () { controller.abort(); };
        externalSignal.addEventListener("abort", onAbort, { once: true });
      }
    }
    var timer = setTimeout(function () { controller.abort(); }, 12000);
    try {
      var results;
      var query = String(term || "").trim();
      if (fullMode()) {
        var data = await spotifyApi("/search?type=track&limit=" + limit + "&q=" + encodeURIComponent(query), { signal: controller.signal });
        var items = data && data.tracks && Array.isArray(data.tracks.items) ? data.tracks.items : [];
        results = dedupeTracks(items.map(normalizeSpotifyTrack).filter(Boolean));
      } else {
        var url = API_URL + "?term=" + encodeURIComponent(query) + "&media=music&entity=song&limit=" + limit + "&country=US";
        var response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error("Music catalog returned " + response.status);
        var payload = await response.json();
        results = normalizeResults(payload && payload.results);
      }
      searchCache.set(key, results);
      if (searchCache.size > 80) {
        var oldest = searchCache.keys().next().value;
        searchCache.delete(oldest);
      }
      return results;
    } finally {
      clearTimeout(timer);
      if (externalSignal && onAbort) externalSignal.removeEventListener("abort", onAbort);
    }
  }

  /* ---------- Spotify account state and UI ---------- */

  function catalogName() {
    return fullMode() ? "Spotify" : "Apple Music";
  }

  function updateAuthUI() {
    if (!el.modePill) return;
    var logged = loggedIn();
    var text;
    var title;
    var cls = "";
    if (!logged) {
      text = "30s previews";
      title = "Apple Music previews are 30 seconds long. Log in with Spotify to play full songs.";
    } else if (fullMode() && auth.sdk === "ready") {
      text = "Full songs";
      title = "Full songs play through your Spotify account" + (auth.profile && auth.profile.name ? " (" + auth.profile.name + ")" : "") + ".";
      cls = "ok";
    } else if (fullMode() || checkingSession()) {
      text = "Connecting...";
      title = "Starting the Spotify player...";
      cls = "busy";
    } else if (auth.productKnown && !auth.premium) {
      text = "Premium needed";
      title = "Full songs need Spotify Premium. 30-second previews are on.";
      cls = "warn";
    } else {
      text = "Previews only";
      title = auth.notice || "Full songs are not available right now. 30-second previews still work.";
      cls = "warn";
    }
    el.modePill.textContent = text;
    el.modePill.title = title;
    el.modePill.className = "preview-pill" + (cls ? " " + cls : "");
    if (el.btnLogin) el.btnLogin.hidden = logged;
    if (el.spUser) el.spUser.hidden = !logged;
    if (el.btnLogout) el.btnLogout.hidden = !logged;
    var name = auth.profile && auth.profile.name ? auth.profile.name : "Spotify";
    if (el.spUserName) el.spUserName.textContent = name;
    if (el.spUser) {
      el.spUser.title = logged ? (auth.profile && auth.profile.name ? "Connected to Spotify as " + auth.profile.name : "Connected to Spotify") : "";
      el.spUser.classList.toggle("pending", logged && (checkingSession() || !(fullMode() && auth.sdk === "ready")));
    }
  }

  function calloutHTML() {
    if (checkingSession()) return "";
    if (!loggedIn()) {
      return '<section class="sp-callout"><div class="sp-callout-text"><strong>Full songs with Spotify</strong><span>Log in with your Spotify account to play whole songs. Full songs need Spotify Premium.</span></div><button class="sp-btn" type="button" data-action="login">Log in with Spotify</button></section>';
    }
    if (!fullMode()) {
      var message = auth.notice || "Full songs are not available right now. 30-second previews still work.";
      return '<section class="sp-callout warn"><div class="sp-callout-text"><strong>Previews only</strong><span>' + esc(message) + '</span></div></section>';
    }
    return "";
  }

  function homeBlurb() {
    if (fullMode()) return "Pick a mix, or search for any song or artist. Songs play in full from Spotify.";
    return "Pick a mix, or search for any song or artist. Songs play as 30-second previews from Apple Music.";
  }

  function searchIdleBlurb() {
    if (fullMode()) return "Find a song or artist in the Spotify catalog. Songs play in full with your Spotify account.";
    return "Find a song or artist in the Apple Music catalog. Every result plays a 30-second preview.";
  }

  function resetHomeSections() {
    homeRequested = false;
    state.home.forEach(function (section) {
      section.tracks = [];
      section.status = "loading";
      section.error = "";
    });
  }

  function loadAllHomeSections() {
    if (homeRequested) return;
    homeRequested = true;
    state.home.forEach(function (section) { loadSection(section); });
  }

  function onAuthOrSdkChange() {
    var mode = currentCatalogMode();
    if (mode !== loadedMode) {
      loadedMode = mode;
      searchCache.clear();
      stopPreviewAudio();
      state.queue = [];
      state.index = -1;
      state.current = null;
      state.currentTime = 0;
      state.duration = 0;
      state.playing = false;
      state.context = "";
      sdkAnchor.at = 0;
      sdkAnchor.pos = 0;
      pendingPlay = null;
      lastSdkUri = "";
      if (state.view === "playlist" && state.playlist && state.playlist.kind === "section") {
        state.view = "home";
        state.playlist = null;
      }
      resetHomeSections();
      updateAuthUI();
      if (state.view === "search" && state.query) {
        renderSidebar();
        setQueryAndSearch(state.query);
      } else {
        renderAll();
      }
      loadAllHomeSections();
      return;
    }
    updateAuthUI();
    renderMain();
  }

  async function startSession() {
    if (!loggedIn()) return;
    var seq = ++sessionSeq;
    auth.productKnown = false;
    auth.notice = "";
    if (!player) auth.sdk = "connecting";
    updateAuthUI();
    var profile;
    try {
      profile = await withTimeout(spotifyApi("/me"), 8000);
    } catch (e) {
      if (seq !== sessionSeq) return;
      if (handleAuthError(e)) return;
      auth.sdk = "error";
      auth.notice = "Could not reach Spotify. Check your connection, then log in again.";
      clearJustLoggedIn();
      onAuthOrSdkChange();
      return;
    }
    if (seq !== sessionSeq || !loggedIn()) return;
    auth.profile = {
      name: String(profile && (profile.display_name || profile.id) ? (profile.display_name || profile.id) : "Spotify user"),
      id: profile && profile.id ? String(profile.id) : "",
      product: profile && profile.product ? String(profile.product) : ""
    };
    auth.productKnown = true;
    saveAuth();
    if (!profile || profile.product !== "premium") {
      auth.premium = false;
      auth.sdk = "off";
      auth.notice = "Full songs need Spotify Premium. You are logged in as " + auth.profile.name + ". The 30-second previews still work.";
      var freshFree = consumeJustLoggedIn();
      onAuthOrSdkChange();
      if (freshFree) showToast("Logged in as " + auth.profile.name + ". Full songs need Spotify Premium.");
      return;
    }
    auth.premium = true;
    auth.notice = "";
    startPlayer();
    onAuthOrSdkChange();
  }

  function signOut(silent) {
    sessionSeq++;
    teardownPlayer();
    auth.tokens = null;
    auth.profile = null;
    auth.premium = false;
    auth.productKnown = false;
    auth.sdk = "off";
    auth.deviceId = "";
    auth.notice = "";
    clearJustLoggedIn();
    try { localStorage.removeItem(AUTH_KEY); } catch (e) {}
    onAuthOrSdkChange();
    if (!silent) showToast("Logged out of Spotify. 30-second previews are back.");
  }

  function adoptStoredAuth(stored, fresh) {
    sessionSeq++;
    teardownPlayer();
    auth.tokens = stored.tokens;
    auth.profile = stored.profile || null;
    auth.premium = false;
    auth.productKnown = false;
    auth.sdk = "connecting";
    auth.deviceId = "";
    auth.notice = "";
    if (fresh) {
      auth.justLoggedIn = true;
      try { localStorage.removeItem(JUST_LOGIN_KEY); } catch (e) {}
    }
    onAuthOrSdkChange();
    startSession();
  }

  function onStorage(e) {
    try {
      if (e.key === AUTH_KEY) {
        if (e.newValue) {
          var stored = readStoredAuth();
          if (!stored) return;
          if (loggedIn() && auth.tokens.refresh_token === stored.tokens.refresh_token) return;
          adoptStoredAuth(stored, true);
        } else if (loggedIn()) {
          signOut(true);
        }
      } else if (e.key === AUTH_ERROR_KEY && e.newValue) {
        try { localStorage.removeItem(AUTH_ERROR_KEY); } catch (err) {}
        showToast(e.newValue);
      }
    } catch (err) {}
  }

  function onWindowFocus() {
    if (!loggedIn()) {
      var stored = readStoredAuth();
      if (stored) onStorage({ key: AUTH_KEY, newValue: "1" });
    }
    if (peekAuthError()) drainAuthError();
  }

  /* ---------- Player UI ---------- */

  function showToast(message) {
    if (!el.toast) return;
    el.toast.textContent = message;
    el.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.toast.classList.remove("show");
    }, 3200);
  }

  function isLiked(id) {
    return state.liked.some(function (track) { return track.id === id; });
  }

  function pushRecent(track) {
    state.recent = [track].concat(state.recent.filter(function (t) { return t.id !== track.id; })).slice(0, MAX_RECENT);
    persist();
  }

  function getPlaylistTracks() {
    if (!state.playlist) return [];
    if (state.playlist.kind === "liked") return state.liked.slice();
    var section = homeById.get(state.playlist.sectionId);
    return section && section.tracks ? section.tracks : [];
  }

  function findTrackById(id) {
    var groups = [];
    if (state.current) groups.push([state.current]);
    groups.push(state.queue, state.searchResults, state.liked, state.recent, getPlaylistTracks());
    state.home.forEach(function (section) { groups.push(section.tracks || []); });
    for (var g = 0; g < groups.length; g++) {
      var list = groups[g];
      for (var i = 0; i < list.length; i++) {
        if (list[i] && list[i].id === id) return list[i];
      }
    }
    return null;
  }

  function contextForList(key) {
    if (!key) return "Spotify";
    if (key === "search") return "Search results";
    if (key === "playlist") return state.playlist ? state.playlist.title : "Playlist";
    if (key === "recent") return "Recently played";
    if (key.indexOf("home:") === 0) {
      var section = homeById.get(key.slice(5));
      return section ? section.title : "Spotify";
    }
    return "Spotify";
  }

  function applyVolume() {
    if (audio) audio.volume = state.muted ? 0 : state.volume;
    if (player) safeCall(player, "setVolume", state.muted ? 0 : state.volume);
  }

  function updateMediaMetadata() {
    if (!("mediaSession" in navigator) || !state.current) return;
    try {
      if (typeof MediaMetadata !== "undefined") {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: state.current.title,
          artist: state.current.artist,
          album: state.current.album || "Spotify",
          artwork: [{ src: state.current.artwork, sizes: "400x400", type: "image/jpeg" }]
        });
      }
      if (navigator.mediaSession.setActionHandler) {
        navigator.mediaSession.setActionHandler("play", function () { startAudio(); });
        navigator.mediaSession.setActionHandler("pause", function () {
          playToken++;
          audio.pause();
        });
        navigator.mediaSession.setActionHandler("previoustrack", function () { prevTrack(); });
        navigator.mediaSession.setActionHandler("nexttrack", function () { nextTrack(false); });
      }
    } catch (e) {}
  }

  function stopPreviewAudio() {
    playToken++;
    if (!audio) return;
    try { audio.pause(); } catch (e) {}
    if (audio.getAttribute("src")) {
      audio.removeAttribute("src");
      try { audio.load(); } catch (e) {}
    }
  }

  function startAudio() {
    if (!state.current) return;
    var token = ++playToken;
    var promise;
    try {
      promise = audio.play();
    } catch (e) {
      state.playing = false;
      renderPlayer();
      showToast("This preview could not play. Try another song.");
      return;
    }
    if (!promise || !promise.then) return;
    promise.then(function () {
      if (token !== playToken) return;
      state.playing = true;
      renderPlayer();
      refreshRowStates();
    }).catch(function (err) {
      if (token !== playToken) return;
      state.playing = false;
      renderPlayer();
      refreshRowStates();
      if (err && err.name === "NotAllowedError") showToast("Press Play to start the song.");
      else if (err && err.name !== "AbortError") showToast("This preview could not play. Try another song.");
    });
  }

  function startTrack(track, list, index, contextLabel) {
    if (!isValidTrack(track)) return;
    var playable = (list || []).filter(isValidTrack);
    if (!playable.length) playable = [track];
    var idx = parseInt(index, 10);
    if (!(idx >= 0)) idx = 0;
    idx = Math.min(idx, playable.length - 1);
    if (playable[idx].id !== track.id) {
      idx = playable.findIndex(function (t) { return t.id === track.id; });
      if (idx < 0) { playable = [track]; idx = 0; }
    }
    state.queue = playable.slice();
    state.index = idx;
    state.current = playable[idx];
    state.context = contextLabel || "";
    state.currentTime = 0;
    state.duration = isSpotifyTrack(state.current) && fullMode()
      ? (Number(state.current.durationMs) > 0 ? Number(state.current.durationMs) / 1000 : 0)
      : 0;
    state.playing = false;
    seekDragging = false;
    pushRecent(state.current);
    if (fullMode() && isSpotifyTrack(state.current)) {
      stopPreviewAudio();
      sdkAnchor.at = 0;
      sdkAnchor.pos = 0;
      lastSdkUri = "";
      renderAll();
      playOnSpotify(state.queue, idx);
      return;
    }
    if (!isPreviewable(state.current)) {
      stopPreviewAudio();
      pauseSdk();
      renderAll();
      if (loggedIn() && auth.premium) showToast("Spotify is not ready yet. Wait a moment, then press play again.");
      else if (loggedIn()) showToast("This song is a Spotify track. Full songs need Spotify Premium.");
      else showToast("Log in with Spotify to play this song in full.");
      return;
    }
    pauseSdk();
    audio.pause();
    audio.src = state.current.preview;
    audio.volume = state.muted ? 0 : state.volume;
    try { audio.load(); } catch (e) {}
    updateMediaMetadata();
    renderAll();
    startAudio();
  }

  function nextTrack(auto) {
    if (!state.queue.length || !state.current) return;
    if (fullMode() && player && isSpotifyTrack(state.current)) {
      safeCall(player, "nextTrack");
      return;
    }
    if (auto && state.repeat === "one") {
      try { audio.currentTime = 0; } catch (e) {}
      startAudio();
      return;
    }
    var nextIndex = -1;
    if (state.shuffle && state.queue.length > 1) {
      do {
        nextIndex = Math.floor(Math.random() * state.queue.length);
      } while (nextIndex === state.index);
    } else if (state.index + 1 < state.queue.length) {
      nextIndex = state.index + 1;
    } else if (state.repeat === "all") {
      nextIndex = 0;
    } else if (auto) {
      state.playing = false;
      state.currentTime = state.duration;
      renderPlayer();
      refreshRowStates();
      return;
    } else {
      nextIndex = 0;
    }
    startTrack(state.queue[nextIndex], state.queue, nextIndex, state.context);
  }

  function prevTrack() {
    if (!state.queue.length || !state.current) return;
    if (fullMode() && player && isSpotifyTrack(state.current)) {
      safeCall(player, "previousTrack");
      return;
    }
    if (audio.currentTime > 3) {
      try { audio.currentTime = 0; } catch (e) {}
      state.currentTime = 0;
      updateProgressUI();
      return;
    }
    var prevIndex = state.index > 0 ? state.index - 1 : state.queue.length - 1;
    startTrack(state.queue[prevIndex], state.queue, prevIndex, state.context);
  }

  function toggleLike(id) {
    if (!id) return;
    if (isLiked(id)) {
      state.liked = state.liked.filter(function (track) { return track.id !== id; });
      showToast("Removed from Liked Songs");
    } else {
      var track = findTrackById(id);
      if (!track) return;
      state.liked = [track].concat(state.liked);
      showToast("Saved to Liked Songs");
    }
    persist();
    renderSidebar();
    renderPlayer();
    if (state.view === "playlist" && state.playlist && state.playlist.kind === "liked") renderMain();
    else refreshLikeButtons();
  }

  function refreshLikeButtons() {
    el.view.querySelectorAll(".track-like[data-id]").forEach(function (btn) {
      var liked = isLiked(btn.getAttribute("data-id"));
      btn.classList.toggle("liked", liked);
      btn.setAttribute("aria-pressed", liked ? "true" : "false");
      var label = liked ? "Remove from Liked Songs" : "Save to Liked Songs";
      btn.setAttribute("aria-label", label);
      btn.title = label;
      btn.innerHTML = icon(liked ? "heartFilled" : "heart", 18);
    });
  }

  function refreshRowStates() {
    el.view.querySelectorAll(".track-row.current").forEach(function (row) {
      var eq = row.querySelector(".eq");
      if (eq) eq.classList.toggle("paused", !state.playing);
    });
  }

  function updateProgressUI() {
    var dur = state.duration > 0 ? state.duration : 0;
    var cur = state.currentTime > 0 ? state.currentTime : 0;
    if (dur > 0) cur = Math.min(cur, dur);
    var ratio = dur > 0 ? Math.max(0, Math.min(1, cur / dur)) : 0;
    var seekRatio = seekDragging ? Number(el.seek.value) / 1000 : ratio;
    if (!seekDragging) el.seek.value = String(Math.round(ratio * 1000));
    el.seek.style.setProperty("--fill", (seekRatio * 100).toFixed(2) + "%");
    el.seek.disabled = !state.current || !(dur > 0);
    var shown = seekDragging && dur > 0 ? seekRatio * dur : cur;
    el.timeCur.textContent = formatTime(shown);
    el.timeDur.textContent = formatTime(dur);
  }

  function renderPlayer() {
    var track = state.current;
    el.npTitle.textContent = track ? track.title : "Nothing playing";
    el.npArtist.textContent = track ? track.artist : "Pick a song to start";
    if (track && track.artwork) {
      if (el.npArt.getAttribute("data-art") !== track.artwork) {
        el.npArt.innerHTML = '<img src="' + esc(track.artwork) + '" alt="">';
        el.npArt.setAttribute("data-art", track.artwork);
      }
    } else if (el.npArt.getAttribute("data-art")) {
      el.npArt.removeAttribute("data-art");
      el.npArt.innerHTML = icon("music", 22);
    }
    var liked = !!(track && isLiked(track.id));
    el.npLike.disabled = !track;
    el.npLike.classList.toggle("liked", liked);
    setBtnIcon(el.npLike, liked ? "heartFilled" : "heart", 18);
    var likeLabel = liked ? "Remove from Liked Songs" : "Save to Liked Songs";
    el.npLike.setAttribute("aria-label", likeLabel);
    el.npLike.title = likeLabel;

    setBtnIcon(el.btnToggle, state.playing ? "pause" : "play", 20);
    var toggleLabel = state.playing ? "Pause" : "Play";
    el.btnToggle.setAttribute("aria-label", toggleLabel);
    el.btnToggle.title = toggleLabel;
    el.btnPrev.disabled = !state.queue.length;
    el.btnNext.disabled = !state.queue.length;
    el.btnShuffle.classList.toggle("active", state.shuffle);
    el.btnShuffle.setAttribute("aria-pressed", state.shuffle ? "true" : "false");
    el.btnRepeat.classList.toggle("active", state.repeat !== "off");
    setBtnIcon(el.btnRepeat, state.repeat === "one" ? "repeatOne" : "repeat", 18);
    var repeatLabel = state.repeat === "off" ? "Repeat off" : state.repeat === "all" ? "Repeat all" : "Repeat one";
    el.btnRepeat.setAttribute("aria-label", repeatLabel);
    el.btnRepeat.title = repeatLabel;

    var silent = state.muted || state.volume === 0;
    setBtnIcon(el.btnMute, silent ? "mute" : "volume", 18);
    var muteLabel = silent ? "Unmute" : "Mute";
    el.btnMute.setAttribute("aria-label", muteLabel);
    el.btnMute.title = muteLabel;
    el.btnMute.setAttribute("aria-pressed", state.muted ? "true" : "false");
    var volPct = Math.round((state.muted ? 0 : state.volume) * 100);
    if (document.activeElement !== el.volume) el.volume.value = String(volPct);
    el.volume.style.setProperty("--fill", volPct + "%");
    updateProgressUI();
  }

  function renderSidebar() {
    if (!el.library) return;
    var likedView = state.view === "playlist" && state.playlist && state.playlist.kind === "liked";
    var html = '<button class="lib-item' + (likedView ? " active" : "") + '" type="button" data-action="open-liked" title="Liked Songs">' +
      '<span class="lib-art liked">' + icon("heartFilled", 20) + "</span>" +
      '<span class="lib-text"><span class="lib-name">Liked Songs</span><span class="lib-sub">' + state.liked.length + " song" + (state.liked.length === 1 ? "" : "s") + "</span></span></button>";
    if (state.recent.length) {
      html += '<div class="lib-label">Recent</div>';
      state.recent.slice(0, 8).forEach(function (track) {
        var active = state.current && state.current.id === track.id;
        html += '<button class="lib-item' + (active ? " active" : "") + '" type="button" data-action="play-recent" data-id="' + esc(track.id) + '" title="' + esc(track.title + " - " + track.artist) + '">' +
          '<img class="lib-art" src="' + esc(track.artwork) + '" alt="" loading="lazy">' +
          '<span class="lib-text"><span class="lib-name">' + esc(track.title) + '</span><span class="lib-sub">' + esc(track.artist) + "</span></span></button>";
      });
    } else {
      html += '<p class="lib-empty">Search for a song and press play. It will show up here.</p>';
    }
    el.library.innerHTML = html;

    document.querySelectorAll(".nav-btn").forEach(function (btn) {
      var active = btn.getAttribute("data-nav") === (state.view === "search" ? "search" : "home");
      btn.classList.toggle("active", active);
    });
  }

  function browseGridHTML() {
    return '<div class="browse-grid">' + BROWSE.map(function (item) {
      return '<button class="browse-tile" type="button" data-action="search-term" data-term="' + esc(item.term) + '" style="background:' + item.color + '"><span>' + esc(item.label) + "</span></button>";
    }).join("") + "</div>";
  }

  function trackCardHTML(track, listKey, index) {
    var label = "Play " + track.title;
    return '<div class="card" role="button" tabindex="0" data-action="play-list" data-list="' + esc(listKey) + '" data-index="' + index + '" aria-label="' + esc(label) + ' by ' + esc(track.artist) + '">' +
      '<div class="card-art-wrap"><img class="card-art" src="' + esc(track.artwork) + '" alt="" loading="lazy">' +
      '<button class="card-play" type="button" data-action="play-list" data-list="' + esc(listKey) + '" data-index="' + index + '" aria-label="' + esc(label) + '">' + icon("play", 18) + "</button></div>" +
      '<h3 class="card-title">' + esc(track.title) + '</h3><p class="card-sub">' + esc(track.artist) + "</p></div>";
  }

  function trackListHTML(tracks, listKey) {
    var html = '<div class="track-list" role="list">';
    tracks.forEach(function (track, index) {
      var isCurrent = !!(state.current && state.current.id === track.id);
      var liked = isLiked(track.id);
      var likeLabel = liked ? "Remove from Liked Songs" : "Save to Liked Songs";
      var num = isCurrent
        ? '<span class="eq' + (state.playing ? "" : " paused") + '" aria-hidden="true"><i></i><i></i><i></i></span>'
        : String(index + 1);
      html += '<div class="track-row' + (isCurrent ? " current" : "") + '" role="listitem" tabindex="0" data-action="play-list" data-list="' + esc(listKey) + '" data-index="' + index + '" aria-label="Play ' + esc(track.title) + " by " + esc(track.artist) + '">' +
        '<span class="track-num">' + num + "</span>" +
        '<img class="track-art" src="' + esc(track.artwork) + '" alt="" loading="lazy">' +
        '<div class="track-main"><span class="track-title">' + esc(track.title) + '</span><span class="track-artist">' + esc(track.artist) + "</span></div>" +
        '<span class="track-album">' + esc(track.album || "") + "</span>" +
        '<button class="track-like' + (liked ? " liked" : "") + '" type="button" data-action="like" data-id="' + esc(track.id) + '" aria-label="' + likeLabel + '" title="' + likeLabel + '" aria-pressed="' + (liked ? "true" : "false") + '">' + icon(liked ? "heartFilled" : "heart", 18) + "</button>" +
        '<span class="track-dur">' + formatTime(track.durationMs / 1000) + "</span>" +
        "</div>";
    });
    return html + "</div>";
  }

  function renderHome() {
    lists.clear();
    var hour = new Date().getHours();
    var greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
    var html = '<section class="home-head"><h1>' + greeting + '</h1><p>' + esc(homeBlurb()) + '</p></section>' + calloutHTML();

    if (state.recent.length) {
      lists.set("recent", state.recent.slice());
      html += '<section><div class="section-head"><div><h2>Recently played</h2><p>Jump back in</p></div></div><div class="card-grid">';
      state.recent.slice(0, 5).forEach(function (track, index) {
        html += trackCardHTML(track, "recent", index);
      });
      html += "</div></section>";
    }

    html += '<section><div class="section-head"><div><h2>Made for you</h2><p>Artist mixes ready to play</p></div></div><div class="card-grid">';
    state.home.forEach(function (section) {
      if (section.status === "done" && section.tracks.length) {
        lists.set("home:" + section.id, section.tracks);
        html += '<div class="card" role="button" tabindex="0" data-action="open-playlist" data-section="' + esc(section.id) + '" aria-label="Open ' + esc(section.title) + '">' +
          '<div class="card-art-wrap"><img class="card-art" src="' + esc(section.tracks[0].artwork) + '" alt="" loading="lazy">' +
          '<button class="card-play" type="button" data-action="play-list" data-list="home:' + esc(section.id) + '" data-index="0" aria-label="Play ' + esc(section.title) + '">' + icon("play", 18) + "</button></div>" +
          '<h3 class="card-title">' + esc(section.title) + '</h3><p class="card-sub">' + esc(section.blurb) + "</p></div>";
      } else if (section.status === "error" || section.status === "empty") {
        html += '<div class="card mix-error"><p class="card-sub">' + esc(section.error || "No songs found in this mix.") + '</p><button class="retry-btn" type="button" data-action="retry-section" data-section="' + esc(section.id) + '">Try again</button></div>';
      } else {
        html += '<div class="card skeleton-card-wrap" aria-hidden="true"><div class="skeleton card-art"></div><div class="skeleton sk-line"></div><div class="skeleton sk-line short"></div></div>';
      }
    });
    html += '</div></section><section><div class="section-head"><div><h2>Browse all</h2></div></div>' + browseGridHTML() + "</section>";
    el.view.innerHTML = html;
  }

  function renderSearchView() {
    lists.clear();
    var query = state.query;
    if (!query && state.searchStatus === "idle") {
      el.view.innerHTML = '<section class="search-head"><h1>Search</h1><p>' + esc(searchIdleBlurb()) + '</p></section>' +
        '<div class="chips">' + CHIPS.map(function (term) {
          return '<button class="chip" type="button" data-action="search-term" data-term="' + esc(term) + '">' + esc(term) + "</button>";
        }).join("") + "</div>" +
        '<section><div class="section-head"><div><h2>Browse all</h2></div></div>' + browseGridHTML() + "</section>";
      return;
    }

    var catalog = catalogName();
    var titlePrefix = state.searchStatus === "loading" ? "Searching for " : state.searchStatus === "error" ? "Search failed for " : "Search results for ";
    var html = '<section class="search-head"><h1>' + titlePrefix + "&quot;" + esc(query) + "&quot;</h1>";
    if (state.searchStatus === "loading") {
      html += "<p>Looking in the " + catalog + " catalog...</p>";
    } else if (state.searchStatus === "done") {
      html += "<p>" + state.searchResults.length + " song" + (state.searchResults.length === 1 ? "" : "s") + " found. " +
        (fullMode() ? "Click a song to play it in full." : "Click a song to play its 30-second preview.") + "</p>";
    }
    html += "</section>";

    if (state.searchStatus === "loading") {
      html += '<div class="spinner-row"><span class="spinner" aria-hidden="true"></span><span>Loading results...</span></div>';
    } else if (state.searchStatus === "error") {
      html += '<div class="state-box error-box"><span>' + esc(state.searchError || "Search failed.") + '</span><button class="retry-btn" type="button" data-action="retry-search">Try again</button></div>';
    } else if (!state.searchResults.length) {
      html += '<div class="state-box"><span>No songs found for "' + esc(query) + '". Check the spelling or try another artist or song name.</span><button class="retry-btn" type="button" data-action="go-search">Browse categories</button></div>';
    } else {
      lists.set("search", state.searchResults);
      html += trackListHTML(state.searchResults, "search");
    }
    el.view.innerHTML = html;
  }

  function renderPlaylistView() {
    var playlist = state.playlist;
    if (!playlist) {
      state.view = "home";
      renderHome();
      return;
    }
    lists.clear();
    var tracks = getPlaylistTracks();
    lists.set("playlist", tracks);
    var isLikedView = playlist.kind === "liked";
    var cover = isLikedView
      ? '<div class="playlist-cover liked-cover">' + icon("heartFilled", 64) + "</div>"
      : tracks[0]
        ? '<img class="playlist-cover" src="' + esc(tracks[0].artwork) + '" alt="">'
        : '<div class="playlist-cover"></div>';
    var countText = tracks.length + (tracks.length === 1 ? " song" : " songs");
    var desc = isLikedView ? countText + " saved on this device" : countText + " · " + playlist.blurb;
    var html = '<section class="playlist-hero">' + cover +
      '<div class="playlist-info"><span class="playlist-kind">Playlist</span><h1 class="playlist-title">' + esc(playlist.title) + '</h1><p class="playlist-desc">' + esc(desc) + "</p></div></section>";

    if (tracks.length) {
      html += '<div class="playlist-actions"><button class="big-play" type="button" data-action="play-list" data-list="playlist" data-index="0">' + icon("play", 18) + ' Play</button>' +
        '<button class="btn-ghost" type="button" data-action="shuffle-list" data-list="playlist">' + icon("shuffle", 16) + " Shuffle play</button></div>";
      html += trackListHTML(tracks, "playlist");
    } else {
      html += '<div class="state-box"><span>Songs you like will show up here. Tap the heart on any song to save it.</span><button class="retry-btn" type="button" data-action="go-search">Find songs</button></div>';
    }
    el.view.innerHTML = html;
  }

  function renderMain() {
    if (state.view === "search") renderSearchView();
    else if (state.view === "playlist") renderPlaylistView();
    else renderHome();
    paintIcons(el.view);
  }

  function renderAll() {
    renderSidebar();
    renderMain();
    renderPlayer();
  }

  function openSection(id) {
    var section = homeById.get(id);
    if (!section || section.status !== "done" || !section.tracks.length) return;
    state.playlist = {
      kind: "section",
      sectionId: section.id,
      title: section.title,
      blurb: section.blurb
    };
    state.view = "playlist";
    renderSidebar();
    renderMain();
    el.main.scrollTop = 0;
  }

  function openLiked() {
    state.playlist = {
      kind: "liked",
      title: "Liked Songs",
      blurb: "Songs you saved on this device."
    };
    state.view = "playlist";
    renderSidebar();
    renderMain();
    el.main.scrollTop = 0;
  }

  async function loadSection(section) {
    section.req = (section.req || 0) + 1;
    var req = section.req;
    section.status = "loading";
    section.error = "";
    try {
      var tracks = await fetchSongs(section.query, HOME_LIMIT);
      if (section.req !== req) return;
      section.tracks = tracks;
      section.status = tracks.length ? "done" : "empty";
    } catch (e) {
      if (section.req !== req) return;
      if (handleAuthError(e)) return;
      section.status = "error";
      section.error = "Could not load this mix. Check your connection.";
    }
    if (state.view === "home") renderMain();
  }

  function retrySection(id) {
    var section = homeById.get(id);
    if (!section) return;
    if (state.view === "home") renderMain();
    loadSection(section);
  }

  function setQueryAndSearch(term) {
    term = String(term == null ? "" : term).trim();
    if (searchDebounce) {
      clearTimeout(searchDebounce);
      searchDebounce = null;
    }
    if (searchAbort) {
      searchAbort.abort();
      searchAbort = null;
    }
    searchSeq++;
    if (el.searchInput.value !== term) el.searchInput.value = term;
    updateClearButton();
    state.query = term;
    state.view = "search";
    state.searchError = "";
    el.main.scrollTop = 0;

    if (!term) {
      state.searchStatus = "idle";
      state.searchResults = [];
      renderSidebar();
      renderMain();
      return;
    }

    var cached = getCached(term, SEARCH_LIMIT);
    if (cached) {
      state.searchResults = cached;
      state.searchStatus = "done";
      renderSidebar();
      renderMain();
      return;
    }

    state.searchStatus = "loading";
    state.searchResults = [];
    renderSidebar();
    renderMain();

    var seq = ++searchSeq;
    var controller = new AbortController();
    searchAbort = controller;
    var catalog = catalogName();
    fetchSongs(term, SEARCH_LIMIT, controller.signal).then(function (tracks) {
      if (seq !== searchSeq) return;
      state.searchResults = tracks;
      state.searchStatus = "done";
      renderMain();
    }).catch(function (err) {
      if (seq !== searchSeq) return;
      if (handleAuthError(err)) return;
      state.searchStatus = "error";
      state.searchError = "Could not reach the " + catalog + " catalog. Check your connection and try again.";
      renderMain();
    }).finally(function () {
      if (searchAbort === controller) searchAbort = null;
    });
  }

  function updateClearButton() {
    if (el.searchClear) el.searchClear.hidden = !el.searchInput.value;
  }

  function onSearchInput() {
    var value = el.searchInput.value;
    updateClearButton();
    if (searchDebounce) {
      clearTimeout(searchDebounce);
      searchDebounce = null;
    }
    if (searchAbort) {
      searchAbort.abort();
      searchAbort = null;
    }
    searchSeq++;
    if (!value.trim()) {
      setQueryAndSearch("");
      return;
    }
    state.view = "search";
    state.query = value.trim();
    state.searchStatus = "loading";
    state.searchError = "";
    state.searchResults = [];
    el.main.scrollTop = 0;
    renderSidebar();
    renderMain();
    searchDebounce = setTimeout(function () {
      searchDebounce = null;
      setQueryAndSearch(el.searchInput.value);
    }, 420);
  }

  function shuffleList(key) {
    var list = lists.get(key);
    if (!list || !list.length) return;
    state.shuffle = true;
    var index = list.length > 1 ? Math.floor(Math.random() * list.length) : 0;
    startTrack(list[index], list, index, contextForList(key));
  }

  function firstAvailableTrack() {
    if (state.searchResults.length) return state.searchResults[0];
    if (state.recent.length) return state.recent[0];
    if (state.liked.length) return state.liked[0];
    for (var i = 0; i < state.home.length; i++) {
      if (state.home[i].tracks && state.home[i].tracks.length) return state.home[i].tracks[0];
    }
    return null;
  }

  function bindAudioEvents() {
    audio.addEventListener("play", function () {
      state.playing = true;
      renderPlayer();
      refreshRowStates();
    });
    audio.addEventListener("pause", function () {
      if (state.current && isSpotifyTrack(state.current) && fullMode()) return;
      state.playing = false;
      renderPlayer();
      refreshRowStates();
    });
    audio.addEventListener("playing", function () {
      state.playing = true;
      errorSkip = 0;
      renderPlayer();
      refreshRowStates();
    });
    function syncDuration() {
      if (isFinite(audio.duration) && audio.duration > 0) {
        state.duration = audio.duration;
        updateProgressUI();
      }
    }
    audio.addEventListener("loadedmetadata", syncDuration);
    audio.addEventListener("durationchange", syncDuration);
    audio.addEventListener("timeupdate", function () {
      if (seekDragging) return;
      if (state.current && isSpotifyTrack(state.current) && fullMode()) return;
      state.currentTime = audio.currentTime || 0;
      if (isFinite(audio.duration) && audio.duration > 0) state.duration = audio.duration;
      updateProgressUI();
    });
    audio.addEventListener("ended", function () {
      nextTrack(true);
    });
    audio.addEventListener("error", function () {
      if (!state.current || !audio.getAttribute("src")) return;
      if (fullMode() && isSpotifyTrack(state.current)) return;
      errorSkip++;
      state.playing = false;
      renderPlayer();
      refreshRowStates();
      if (errorSkip <= 3 && state.queue.length > 1) {
        var failedId = state.current.id;
        showToast('Could not play "' + state.current.title + '". Trying the next song.');
        setTimeout(function () {
          if (state.current && state.current.id === failedId && !state.playing) nextTrack(true);
        }, 650);
      } else {
        showToast("Could not play this preview. Check your connection and try again.");
      }
    });
  }

  function bindEvents() {
    el.searchInput.addEventListener("input", onSearchInput);
    el.searchInput.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && el.searchInput.value) {
        el.searchInput.value = "";
        updateClearButton();
        setQueryAndSearch("");
      }
    });
    el.searchForm.addEventListener("submit", function (e) {
      e.preventDefault();
      setQueryAndSearch(el.searchInput.value);
    });
    el.searchClear.addEventListener("click", function () {
      el.searchInput.value = "";
      updateClearButton();
      setQueryAndSearch("");
      el.searchInput.focus();
    });

    el.btnLogin.addEventListener("click", requestLogin);
    el.btnLogout.addEventListener("click", function () {
      if (loggedIn()) signOut(false);
      else updateAuthUI();
    });
    el.btnSetup.addEventListener("click", openSetup);
    el.setupClose.addEventListener("click", closeSetup);
    el.setupCancel.addEventListener("click", closeSetup);
    el.setupSave.addEventListener("click", saveSetup);
    el.setupModal.addEventListener("click", function (e) {
      if (e.target === el.setupModal) closeSetup();
    });
    el.clientIdInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        saveSetup();
      }
    });
    el.setupModal.addEventListener("keydown", function (e) {
      if (e.key !== "Tab") return;
      var focusable = el.setupModal.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])');
      if (!focusable.length) return;
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
    el.copyRedirect.addEventListener("click", function () {
      copyText(el.redirectUri.value).then(function (ok) {
        showToast(ok ? "Redirect URI copied." : "Could not copy. Select the link and copy it.");
      });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && el.setupModal && !el.setupModal.hidden) closeSetup();
    });

    el.sidebar.addEventListener("click", function (e) {
      if (e.target.closest("#brand-home")) {
        e.preventDefault();
        state.view = "home";
        renderAll();
        el.main.scrollTop = 0;
        return;
      }
      var nav = e.target.closest("[data-nav]");
      if (nav) {
        var target = nav.getAttribute("data-nav");
        if (target === "home") {
          state.view = "home";
          renderAll();
          el.main.scrollTop = 0;
        } else {
          state.view = "search";
          renderAll();
          el.main.scrollTop = 0;
          el.searchInput.focus();
        }
        return;
      }
      var likedBtn = e.target.closest('[data-action="open-liked"]');
      if (likedBtn) {
        openLiked();
        return;
      }
      var recentBtn = e.target.closest('[data-action="play-recent"]');
      if (recentBtn) {
        var id = recentBtn.getAttribute("data-id");
        var index = state.recent.findIndex(function (track) { return track.id === id; });
        if (index >= 0) startTrack(state.recent[index], state.recent.slice(), index, "Recently played");
      }
    });

    el.view.addEventListener("click", function (e) {
      var node = e.target.closest("[data-action]");
      if (!node || !el.view.contains(node)) return;
      var action = node.getAttribute("data-action");
      if (action === "like") {
        toggleLike(node.getAttribute("data-id"));
      } else if (action === "login") {
        requestLogin();
      } else if (action === "play-list") {
        var key = node.getAttribute("data-list");
        var list = lists.get(key);
        if (!list || !list.length) return;
        var index = parseInt(node.getAttribute("data-index"), 10) || 0;
        startTrack(list[index], list, index, contextForList(key));
      } else if (action === "open-playlist") {
        openSection(node.getAttribute("data-section"));
      } else if (action === "retry-section") {
        retrySection(node.getAttribute("data-section"));
      } else if (action === "retry-search") {
        setQueryAndSearch(state.query || el.searchInput.value);
      } else if (action === "search-term") {
        setQueryAndSearch(node.getAttribute("data-term"));
      } else if (action === "shuffle-list") {
        shuffleList(node.getAttribute("data-list"));
      } else if (action === "go-search") {
        el.searchInput.value = "";
        updateClearButton();
        setQueryAndSearch("");
        el.searchInput.focus();
      }
    });

    el.view.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      var target = e.target;
      if (!target || !target.matches || !target.matches('.track-row, .card[role="button"]')) return;
      e.preventDefault();
      target.click();
    });

    el.btnToggle.addEventListener("click", function () {
      if (fullMode() && player && state.current && isSpotifyTrack(state.current)) {
        safeCall(player, "activateElement");
        if (state.playing) safeCall(player, "pause");
        else safeCall(player, "resume");
        return;
      }
      if (!state.current) {
        var first = firstAvailableTrack();
        if (first) startTrack(first, [first], 0, "Spotify");
        return;
      }
      if (!isPreviewable(state.current)) {
        if (loggedIn() && !auth.premium) showToast("This song is a Spotify track. Full songs need Spotify Premium.");
        else if (loggedIn()) showToast("Spotify is not ready yet. Wait a moment, then press play again.");
        else showToast("Log in with Spotify to play this song in full.");
        return;
      }
      if (audio.paused) {
        if (audio.ended || (state.duration > 0 && audio.currentTime >= state.duration - 0.05)) {
          try { audio.currentTime = 0; } catch (e) {}
        }
        startAudio();
      } else {
        playToken++;
        audio.pause();
        state.playing = false;
        renderPlayer();
        refreshRowStates();
      }
    });
    el.btnNext.addEventListener("click", function () { nextTrack(false); });
    el.btnPrev.addEventListener("click", prevTrack);
    el.btnShuffle.addEventListener("click", function () {
      state.shuffle = !state.shuffle;
      syncSpotifyOptions();
      renderPlayer();
    });
    el.btnRepeat.addEventListener("click", function () {
      state.repeat = state.repeat === "off" ? "all" : state.repeat === "all" ? "one" : "off";
      syncSpotifyOptions();
      renderPlayer();
    });
    el.npLike.addEventListener("click", function () {
      if (state.current) toggleLike(state.current.id);
    });

    el.btnMute.addEventListener("click", function () {
      if (state.muted) {
        state.muted = false;
        if (state.volume === 0) state.volume = 0.6;
      } else {
        state.muted = true;
      }
      applyVolume();
      persist();
      renderPlayer();
    });
    el.volume.addEventListener("input", function () {
      var value = Number(el.volume.value) / 100;
      if (!isFinite(value)) value = 0;
      state.volume = Math.max(0, Math.min(1, value));
      state.muted = state.volume === 0;
      applyVolume();
      persist();
      renderPlayer();
    });

    el.seek.addEventListener("input", function () {
      if (!state.current || !(state.duration > 0)) return;
      seekDragging = true;
      var ratio = Math.max(0, Math.min(1, Number(el.seek.value) / 1000));
      el.seek.style.setProperty("--fill", (ratio * 100).toFixed(2) + "%");
      el.timeCur.textContent = formatTime(ratio * state.duration);
    });
    el.seek.addEventListener("change", function () {
      if (state.current && state.duration > 0) {
        var ratio = Math.max(0, Math.min(1, Number(el.seek.value) / 1000));
        var target = ratio * state.duration;
        if (fullMode() && player && isSpotifyTrack(state.current)) {
          sdkAnchor.at = Date.now();
          sdkAnchor.pos = target * 1000;
          state.currentTime = target;
          safeCall(player, "seek", Math.round(target * 1000));
        } else {
          try { audio.currentTime = target; } catch (e) {}
          state.currentTime = target;
        }
      }
      seekDragging = false;
      updateProgressUI();
    });
  }

  function init() {
    [
      "sidebar", "main", "view", "library", "search-form", "search-input", "search-clear",
      "np-art", "np-title", "np-artist", "np-like", "btn-shuffle", "btn-prev", "btn-toggle",
      "btn-next", "btn-repeat", "seek", "time-cur", "time-dur", "btn-mute", "volume", "toast", "audio",
      "mode-pill", "btn-login", "btn-logout", "btn-setup", "sp-user", "sp-user-name",
      "setup-modal", "setup-close", "setup-cancel", "setup-save", "setup-error",
      "redirect-uri", "copy-redirect", "client-id-input"
    ].forEach(function (id) {
      var key = id.replace(/-([a-z])/g, function (m, c) { return c.toUpperCase(); });
      el[key] = $(id);
    });
    audio = el.audio;
    loadSaved();
    paintIcons(document);
    if (handleAuthCallback()) return;

    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", onWindowFocus);
    auth.clientId = resolveClientId();
    state.home = HOME_SECTIONS.map(function (def) {
      var section = {
        id: def.id,
        title: def.title,
        blurb: def.blurb,
        query: def.query,
        tracks: [],
        status: "loading",
        error: "",
        req: 0
      };
      homeById.set(section.id, section);
      return section;
    });
    bindEvents();
    bindAudioEvents();
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    applyVolume();
    state.view = "home";

    var stored = readStoredAuth();
    if (stored) {
      auth.tokens = stored.tokens;
      auth.profile = stored.profile || null;
      auth.premium = false;
      auth.productKnown = false;
      auth.sdk = "connecting";
      auth.justLoggedIn = false;
      try {
        if (localStorage.getItem(JUST_LOGIN_KEY) === "1") {
          auth.justLoggedIn = true;
          localStorage.removeItem(JUST_LOGIN_KEY);
        }
      } catch (e) {}
    }
    renderAll();
    updateAuthUI();
    setInterval(sdkProgressTick, 500);
    if (stored) {
      startSession().then(function () {
        if (!homeRequested) loadAllHomeSections();
      });
    } else {
      loadAllHomeSections();
    }
    updateMediaMetadata();
    drainAuthError();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
