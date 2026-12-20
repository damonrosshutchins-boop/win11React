(function () {
  "use strict";

  var API_URL = "https://itunes.apple.com/search";
  var STORAGE_KEY = "win11-spotify-v1";
  var MAX_RECENT = 12;
  var SEARCH_LIMIT = 25;
  var HOME_LIMIT = 12;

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

  function isValidTrack(track) {
    return !!(track && track.id != null && typeof track.title === "string" && isHttpsUrl(track.preview) && isHttpsUrl(track.artwork));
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
    return String(term || "").trim().toLowerCase() + "|" + limit;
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
      var url = API_URL + "?term=" + encodeURIComponent(String(term).trim()) + "&media=music&entity=song&limit=" + limit + "&country=US";
      var response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error("Music catalog returned " + response.status);
      var data = await response.json();
      var results = normalizeResults(data && data.results);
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

  function updateClearButton() {
    if (el.searchClear) el.searchClear.hidden = !el.searchInput.value;
  }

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
    audio.volume = state.muted ? 0 : state.volume;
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
      if (idx < 0) {
        playable = [track];
        idx = 0;
      }
    }
    state.queue = playable.slice();
    state.index = idx;
    state.current = playable[idx];
    state.context = contextLabel || "";
    state.currentTime = 0;
    state.duration = 0;
    state.playing = false;
    seekDragging = false;
    pushRecent(state.current);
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
    var html = '<section class="home-head"><h1>' + greeting + '</h1><p>Pick a mix, or search for any song or artist. Songs play as 30-second previews from Apple Music.</p></section>';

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
      el.view.innerHTML = '<section class="search-head"><h1>Search</h1><p>Find a song or artist in the Apple Music catalog. Every result plays a 30-second preview.</p></section>' +
        '<div class="chips">' + CHIPS.map(function (term) {
          return '<button class="chip" type="button" data-action="search-term" data-term="' + esc(term) + '">' + esc(term) + "</button>";
        }).join("") + "</div>" +
        '<section><div class="section-head"><div><h2>Browse all</h2></div></div>' + browseGridHTML() + "</section>";
      return;
    }

    var titlePrefix = state.searchStatus === "loading" ? "Searching for " : state.searchStatus === "error" ? "Search failed for " : "Search results for ";
    var html = '<section class="search-head"><h1>' + titlePrefix + "&quot;" + esc(query) + "&quot;</h1>";
    if (state.searchStatus === "loading") {
      html += "<p>Looking in the Apple Music catalog...</p>";
    } else if (state.searchStatus === "done") {
      html += "<p>" + state.searchResults.length + " song" + (state.searchResults.length === 1 ? "" : "s") + " found. Click a song to play its 30-second preview.</p>";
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
    section.status = "loading";
    section.error = "";
    try {
      var tracks = await fetchSongs(section.query, HOME_LIMIT);
      section.tracks = tracks;
      section.status = tracks.length ? "done" : "empty";
    } catch (e) {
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
    fetchSongs(term, SEARCH_LIMIT, controller.signal).then(function (tracks) {
      if (seq !== searchSeq) return;
      state.searchResults = tracks;
      state.searchStatus = "done";
      renderMain();
    }).catch(function () {
      if (seq !== searchSeq) return;
      state.searchStatus = "error";
      state.searchError = "Could not reach the Apple Music catalog. Check your connection and try again.";
      renderMain();
    }).finally(function () {
      if (searchAbort === controller) searchAbort = null;
    });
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
      state.currentTime = audio.currentTime || 0;
      if (isFinite(audio.duration) && audio.duration > 0) state.duration = audio.duration;
      updateProgressUI();
    });
    audio.addEventListener("ended", function () {
      nextTrack(true);
    });
    audio.addEventListener("error", function () {
      if (!state.current || !audio.getAttribute("src")) return;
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
      if (!state.current) {
        var first = firstAvailableTrack();
        if (first) startTrack(first, [first], 0, "Spotify");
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
      renderPlayer();
    });
    el.btnRepeat.addEventListener("click", function () {
      state.repeat = state.repeat === "off" ? "all" : state.repeat === "all" ? "one" : "off";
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
        try {
          audio.currentTime = ratio * state.duration;
        } catch (e) {}
        state.currentTime = ratio * state.duration;
      }
      seekDragging = false;
      updateProgressUI();
    });
  }

  function init() {
    [
      "sidebar", "main", "view", "library", "search-form", "search-input", "search-clear",
      "np-art", "np-title", "np-artist", "np-like", "btn-shuffle", "btn-prev", "btn-toggle",
      "btn-next", "btn-repeat", "seek", "time-cur", "time-dur", "btn-mute", "volume", "toast", "audio"
    ].forEach(function (id) {
      var key = id.replace(/-([a-z])/g, function (m, c) { return c.toUpperCase(); });
      el[key] = $(id);
    });
    audio = el.audio;
    loadSaved();
    state.home = HOME_SECTIONS.map(function (def) {
      var section = {
        id: def.id,
        title: def.title,
        blurb: def.blurb,
        query: def.query,
        tracks: [],
        status: "loading",
        error: ""
      };
      homeById.set(section.id, section);
      return section;
    });
    paintIcons(document);
    bindEvents();
    bindAudioEvents();
    applyVolume();
    state.view = "home";
    renderAll();
    state.home.forEach(function (section) { loadSection(section); });
    updateMediaMetadata();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
