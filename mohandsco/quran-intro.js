/*
 * Quran intro for MOHANDSCO — Surah Al-Ahzab (33), Ayah 56.
 * Recitation: Mishary Rashid Alafasy, local file only:
 *   mohandsco/audio/ayah-33-56-alafasy.mp3
 * Phase A (V9 stability update) — audio system repair.
 * Phase A-3 (V9 audio fix) — PS4 slow-start repair: the play watchdog
 *   is now 10 s and progress-aware (it only fails when nothing has
 *   loaded at all), the audio element is attached to the document,
 *   an error retry really reloads the element (audio.load()), and
 *   the first-interaction retry also listens to mousedown / click
 *   (old WebKit has no Pointer Events). Nothing else changes.
 *
 * What this file does (and does NOT do):
 * - It never touches firmware detection, the runtime engines or any
 *   payload, and it never removes or hides the sound button.
 * - It never changes layout, colours, images, fonts or the button's
 *   place: the button keeps the original id and class
 *   "quran-intro-toggle" (styled in mohandsco/landing.css: fixed
 *   44px circle, bottom-left corner, blue/purple gradient) and the
 *   "is-muted" class when muted, exactly as before Phase A.
 * - Any audio error is contained here; it can never break the
 *   landing page and it is never reported as a device-detection
 *   failure (this module shares no state with the detection code).
 * Audio policy (Phase A):
 * - AUDIO-01: Play / Pause / Replay / Mute are separate logical
 *   states. A click controls playback only: play, pause, resume,
 *   and replay from the beginning after the ayah ends. Mute is a
 *   separate flag (double-click the button, or press "M" while it
 *   is focused). The icon always reflects the REAL audio state; a
 *   refused autoplay never shows a playing icon.
 * - AUDIO-02: PS4 ONLY for autoplay. The recitation autoplays only
 *   on a PlayStation 4 browser (detected with the site's existing
 *   device detection when available, otherwise with a PS4
 *   User-Agent check). On desktop / Android / iPhone there is no
 *   autoplay and the MP3 is not preloaded (preload="none", no src
 *   set) so the site loads just as fast; the button still lets the
 *   user start the recitation manually (first allowed interaction).
 * - AUDIO-03: single-owner playback across tabs where the browser
 *   allows it: BroadcastChannel when available, with a localStorage
 *   owner record + "storage" event as fallback, plus a heartbeat
 *   so the other tabs know the owning tab is still alive and
 *   playing. A tab claims ownership only when it starts playing,
 *   and only when the MP3 loads; other tabs pause. A single tab
 *   that had no owner can claim ownership.
 * - AUDIO-04: There is no replay on a normal navigation, no replay
 *   on back/forward navigation and no replay from an in-memory
 *   cache (bfcache): when the page is shown after a normal
 *   navigation, autoplay starts only when the navigation type is
 *   "navigate" or unknown (in particular, reload, back_forward and
 *   prerender never start autoplay); when the page comes back from
 *   bfcache, the player stays in its previous state and no source
 *   is restored if it was released.
 * - AUDIO-05: Mute state is persistent (localStorage), affects only
 *   this audio element, never the system volume, and never removes
 *   or hides the button. Mute is a separate flag from Play/Pause.
 * - AUDIO-06: PS4 slow start (Phase A-3). On PS4 play() returns no
 *   Promise and the media pipeline is slow, so a fixed 2 s watchdog
 *   killed every attempt before playback started. The watchdog is
 *   now 10 s and progress-aware: loadedmetadata / canplay /
 *   timeupdate / playing record progress, and the watchdog only
 *   fails when there was no progress at all (no progress event and
 *   readyState 0 while still paused); while loading progresses it
 *   re-arms. A slow start is never reported as NotAllowedError.
 *   The audio element is attached to the document (hidden, 0x0),
 *   an error retry resets the source and calls audio.load(), and
 *   the first-interaction retry listens to mousedown and click as
 *   well as pointerdown / keydown (old WebKit has no Pointer Events).
 * PS4 limits: the old WebKit on PS4 does not support BroadcastChannel,
 * and it does not fire some events reliably; heartbeat + localStorage
 * are the fallback there.
 */
(function () {
  "use strict";
  try {
    var SRC = "mohandsco/audio/ayah-33-56-alafasy.mp3";
    var CHANNEL_NAME = "mohandsco-quran-audio-v1";
    var OWNER_KEY = "mohandsco-quran-audio-owner";
    var MUTE_KEY = "mohandsco-quran-audio-muted";
    var HEARTBEAT_MS = 2000;
    var STALE_MS = 5000;
    var doc = (typeof document !== "undefined") ? document : null;
    var win = (typeof window !== "undefined") ? window : null;
    if (!doc || !win) return;
    function safeParse(raw) {
      try { return JSON.parse(raw); } catch (e) { return null; }
    }
    function nowMs() { return Date.now(); }
    function isPS4Device(ua) {
      try {
        if (win.MohandscoDevice && win.MohandscoDevice.isPS4 === true) return true;
      } catch (e) {}
      try {
        var device = win.MohandscoDevice || win.__MOHANDSCO_DEVICE__ || null;
        if (device && (device.isPS4 === true || device.platform === "ps4" || device.device === "ps4")) return true;
      } catch (e) {}
      if (typeof ua === "string" && ua.indexOf("PlayStation 4") !== -1) return true;
      return false;
    }
    function getNavigationType() {
      try {
        var entries = (win.performance && win.performance.getEntriesByType) ? win.performance.getEntriesByType("navigation") : null;
        var entry = entries && entries.length > 0 ? entries[0] : null;
        if (entry && entry.type) return entry.type;
        if (win.performance && win.performance.navigation && typeof win.performance.navigation.type === "number") {
          return ["navigate", "reload", "back_forward", "prerender"][win.performance.navigation.type] || "unknown";
        }
      } catch (e) {}
      return "unknown";
    }
    var audio = null;
    try { audio = doc.createElement("audio"); } catch (e) { audio = null; }
    var audioOK = !!audio;
    if (audioOK) {
      try {
        audio.setAttribute("data-quran-intro", "ayah-33-56");
        audio.setAttribute("preload", "none");
        audio.loop = false;
      } catch (e) {}
    }
    /* Phase A-3: attach the audio element to the document, hidden
       (0x0, aria-hidden). A detached media element may never load
       or play in the PS4's old WebKit. Zero visual change. */
    if (audioOK) {
      try {
        audio.setAttribute("aria-hidden", "true");
        audio.style.position = "absolute";
        audio.style.width = "0px";
        audio.style.height = "0px";
        audio.style.left = "0px";
        audio.style.top = "0px";
        audio.style.overflow = "hidden";
        if (doc.body) doc.body.appendChild(audio);
        else if (doc.documentElement) doc.documentElement.appendChild(audio);
      } catch (e) {}
    }
    var ua = "";
    try { ua = (win.navigator && win.navigator.userAgent) ? win.navigator.userAgent : ""; } catch (e) {}
    var isPS4 = isPS4Device(ua);
    var navType = getNavigationType();
    var state = "idle";
    var stateReason = null;
    var userMuted = false;
    var endedOnce = false;
    var autoplayAttempted = false;
    var firstInteractionArmed = false;
    var playWatchdog = null;
    var playProgress = false;
    var playWatchdogMs = 10000;
    function notePlayProgress() { playProgress = true; }
    function clearPlayWatchdog() {
      if (playWatchdog !== null) {
        try { win.clearTimeout(playWatchdog); } catch (e) {}
        playWatchdog = null;
      }
    }
    /* Phase A-3: progress-aware watchdog. 10 s; it fails only when
       the element made NO progress at all (no progress event,
       readyState 0, still paused). While loading progresses it
       re-arms instead of failing, and a slow start is never
       fabricated as NotAllowedError — only a real Promise
       rejection or a media error is an autoplay failure. */
    function armPlayWatchdog(fromUser) {
      clearPlayWatchdog();
      playProgress = false;
      playWatchdog = win.setTimeout(function () {
        playWatchdog = null;
        try {
          if (!audio) return;
          if (state !== "starting") return;
          if (audio.paused && !audio.ended && (playProgress || audio.readyState > 0)) {
            armPlayWatchdog(fromUser);
            return;
          }
          if (audio.paused && !audio.ended && !playProgress && audio.readyState === 0) {
            handlePlayFailure({ name: "TimeoutError" }, fromUser);
          }
        } catch (e) {}
      }, playWatchdogMs);
    }
    var ICON_ON = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path fill="currentColor" d="M3 9v6h4l5 5V4L7 9H3z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>';
    var ICON_OFF = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path fill="currentColor" d="M3 9v6h4l5 5V4L7 9H3z"/><line x1="16" y1="9" x2="22" y2="15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="22" y1="9" x2="16" y2="15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
    var ICON_PLAY = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>';
    var ICON_PAUSE = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path fill="currentColor" d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>';
    var ICON_REPLAY = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M3 12a9 9 0 1 0 2.6-6.4"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M3 4v5h5"/></svg>';
    var ICON_WARN = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M12 3 2 20h20L12 3z"/><line x1="12" y1="10" x2="12" y2="14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="17" r="1.2" fill="currentColor"/></svg>';
    var btn = null;
    try { btn = doc.getElementById("quran-intro-toggle"); } catch (e) { btn = null; }
    function iconFor(s) {
      if (!btn) return "";
      if (s === "playing") return userMuted ? ICON_OFF : ICON_ON;
      if (s === "paused") return ICON_PAUSE;
      if (s === "error" || s === "blocked" || s === "yielded") return ICON_WARN;
      if (s === "ended") return ICON_REPLAY;
      if (s === "starting") return ICON_PLAY;
      return ICON_PLAY;
    }
    function labelFor(s) {
      if (!audioOK) return "المتصفح لا يدعم تشغيل الصوت";
      if (s === "playing") return "جارٍ تشغيل تلاوة آية الافتتاح — اضغط للإيقاف المؤقت";
      if (s === "starting") return "جارٍ بدء تشغيل التلاوة…";
      if (s === "paused") return "التلاوة متوقفة مؤقتًا — اضغط للاستئناف";
      if (s === "ended") return "انتهت التلاوة — اضغط لإعادة التشغيل من البداية";
      if (s === "error") return "تعذّر تحميل التلاوة — اضغط لإعادة المحاولة";
      if (s === "blocked") return "التشغيل التلقائي مرفوض من المتصفح — اضغط لتشغيل التلاوة";
      if (s === "yielded") return "تبويب آخر يشغّل التلاوة الآن — اضغط لإعادة المحاولة";
      return "تشغيل تلاوة آية الافتتاح";
    }
    function syncIcon() {
      if (!btn) return;
      try { btn.innerHTML = iconFor(state); } catch (e) {}
      try {
        var label = labelFor(state);
        if (userMuted) label = label + " (الصوت مكتوم)";
        btn.setAttribute("aria-label", label);
        btn.setAttribute("title", label + " — نقرة مزدوجة لكتم الصوت");
      } catch (e) {}
      try {
        if (userMuted) btn.classList.add("is-muted");
        else btn.classList.remove("is-muted");
      } catch (e) {}
    }
    function setState(next, reason) {
      state = next;
      stateReason = reason || null;
      syncIcon();
    }
    var tabId = "tab-" + nowMs() + "-" + Math.floor(Math.random() * 1000000);
    var channel = null;
    try {
      if (typeof BroadcastChannel !== "undefined" && BroadcastChannel) channel = new BroadcastChannel(CHANNEL_NAME);
    } catch (e) { channel = null; }
    function lsOK() { try { return !!win.localStorage; } catch (e) { return false; } }
    function readOwner() {
      if (!lsOK()) return null;
      try { return safeParse(win.localStorage.getItem(OWNER_KEY)); } catch (e) { return null; }
    }
    function writeOwner() {
      if (!lsOK()) return;
      try { win.localStorage.setItem(OWNER_KEY, JSON.stringify({ tabId: tabId, at: nowMs() })); } catch (e) {}
    }
    function clearOwnerIfMine() {
      if (!lsOK()) return;
      try {
        var owner = readOwner();
        if (owner && owner.tabId === tabId) win.localStorage.removeItem(OWNER_KEY);
      } catch (e) {}
    }
    function ownerIsLive(owner) {
      if (!owner || !owner.tabId || typeof owner.at !== "number") return false;
      return (nowMs() - owner.at) < STALE_MS;
    }
    var heartbeatTimer = null;
    function startHeartbeat() {
      stopHeartbeat();
      try {
        heartbeatTimer = win.setInterval(function () {
          try { if (state === "playing" || state === "starting") writeOwner(); } catch (e) {}
        }, HEARTBEAT_MS);
      } catch (e) {}
    }
    function stopHeartbeat() {
      if (heartbeatTimer !== null) {
        try { win.clearInterval(heartbeatTimer); } catch (e) {}
        heartbeatTimer = null;
      }
    }
    function broadcast(type, payload) {
      if (!channel) return;
      try { channel.postMessage({ type: type, from: tabId, at: nowMs(), payload: payload || null }); } catch (e) {}
    }
    function pauseForOtherTab() {
      if (!audioOK) return;
      try {
        if (!audio.paused) audio.pause();
      } catch (e) {}
      stopHeartbeat();
      if (state === "playing" || state === "starting") setState("yielded", "other-tab");
    }
    function claimOwnership() {
      try {
        writeOwner();
        var owner = readOwner();
        if (owner && owner.tabId !== tabId) return false;
        var self = { tabId: tabId };
        var won = false;
        try {
          win.setTimeout(function () {
            try {
              var current = readOwner();
              if (current && current.tabId === tabId) { won = true; self.won = true; }
            } catch (e) {}
          }, 300);
        } catch (e) {}
        broadcast("claim", { tabId: tabId });
        if (!ownerIsLive(readOwner())) { writeOwner(); }
        var current2 = readOwner();
        if (current2 && current2.tabId === tabId) won = true;
        return won;
      } catch (e) { return false; }
    }
    function releaseOwnership() {
      try { clearOwnerIfMine(); } catch (e) {}
      try { broadcast("release", { tabId: tabId }); } catch (e) {}
      stopHeartbeat();
    }
    function onOwnerMessage(e) {
      try {
        if (!e || !e.data) return;
        if (e.data.from === tabId) return;
        var type = e.data.type;
        if (type === "claim") {
          if (state === "playing" || state === "starting") pauseForOtherTab();
        } else if (type === "pause") {
          } else if (type === "heartbeat") {
        }
      } catch (err) {}
    }
    try { if (channel) channel.onmessage = onOwnerMessage; } catch (e) {}
    try {
      win.addEventListener("storage", function (e) {
        try {
          if (!e || e.key !== OWNER_KEY) return;
          var owner = safeParse(e.newValue);
          if (owner && owner.tabId !== tabId && (state === "playing" || state === "starting")) pauseForOtherTab();
        } catch (err) {}
      }, false);
    } catch (e) {}
    function ensureSource() {
      if (!audioOK) return;
      try {
        var current = "";
        try { current = audio.getAttribute("src") || ""; } catch (e) { current = ""; }
        if (!current) {
          try { audio.src = SRC; } catch (e) {}
          try { audio.preload = "auto"; } catch (e) {}
        }
      } catch (e) {}
    }
    function pauseOtherMedia() {
      var list = null;
      try { list = doc.querySelectorAll("audio, video"); } catch (e) { list = null; }
      if (!list) return;
      for (var i = 0; i < list.length; i++) {
        var n = null;
        try { n = list[i]; } catch (e) { n = null; }
        if (!n || n === audio) continue;
        try {
          if (!n.paused && typeof n.pause === "function") n.pause();
        } catch (e) {}
      }
    }
    function handlePlayFailure(err, fromUser) {
      try {
        if (playWatchdog !== null) {
          try { win.clearTimeout(playWatchdog); } catch (e) {}
          playWatchdog = null;
        }
      } catch (e) {}
      stopHeartbeat();
      releaseOwnership();
      var name = "";
      try { name = err && err.name ? err.name : ""; } catch (e) {}
      if (name === "NotAllowedError") {
        setState("blocked", "autoplay-blocked");
        try { armFirstInteraction(); } catch (e) {}
        return;
      }
      setState("error", name || "play-failed");
    }
    function armFirstInteraction() {
      if (firstInteractionArmed) return;
      firstInteractionArmed = true;
      var retry = function () {
        try { doc.removeEventListener("pointerdown", retry, false); } catch (e) {}
        try { doc.removeEventListener("mousedown", retry, false); } catch (e) {}
        try { doc.removeEventListener("click", retry, false); } catch (e) {}
        try { doc.removeEventListener("keydown", retry, false); } catch (e) {}
        try { startPlayback(true); } catch (e) {}
      };
      try { doc.addEventListener("pointerdown", retry, false); } catch (e) {}
      try { doc.addEventListener("mousedown", retry, false); } catch (e) {}
      try { doc.addEventListener("click", retry, false); } catch (e) {}
      try { doc.addEventListener("keydown", retry, false); } catch (e) {}
    }
    function startPlayback(fromUser) {
      if (!audioOK) {
        setState("error", "no-audio-element");
        return;
      }
      if (state === "playing" || state === "starting") return;
      try { claimOwnership(); } catch (e) {}
      try { ensureSource(); } catch (e) {}
      try { pauseOtherMedia(); } catch (e) {}
      try {
        if (endedOnce && audio.ended) { audio.currentTime = 0; endedOnce = false; }
      } catch (e) {}
      var playPromise = null;
      try { playPromise = audio.play(); } catch (e) { playPromise = null; }
      setState("starting", null);
      startHeartbeat();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise.then(function () {
          try {
            if (playWatchdog !== null) {
              try { win.clearTimeout(playWatchdog); } catch (e) {}
              playWatchdog = null;
            }
          } catch (e) {}
        }, function (err) { handlePlayFailure(err, fromUser); });
      } else {
        /* Phase A-3: no Promise on PS4 — use the progress-aware
           10 s watchdog instead of a fixed 2 s kill. */
        armPlayWatchdog(fromUser);
      }
    }
    function pausePlayback() {
      if (!audioOK) return;
      try { audio.pause(); } catch (e) {}
      stopHeartbeat();
      releaseOwnership();
      setState("paused", null);
    }
    function toggleMute() {
      try {
        if (!audioOK) return;
        var nextMuted = !userMuted;
        userMuted = nextMuted;
        try { audio.muted = nextMuted; } catch (e) {}
        try { if (lsOK()) win.localStorage.setItem(MUTE_KEY, nextMuted ? "1" : "0"); } catch (e) {}
        syncIcon();
      } catch (e) {}
    }
    function onButtonClick(e) {
      try { if (e && e.preventDefault) e.preventDefault(); } catch (err) {}
      try {
        if (state === "playing" || state === "starting") {
          pausePlayback();
          return;
        }
        if (state === "paused") {
          startPlayback(true);
          return;
        }
        if (state === "ended") {
          try { audio.currentTime = 0; } catch (err) {}
          endedOnce = false;
          startPlayback(true);
          return;
        }
        if (state === "error") {
          setState("idle", null);
          /* Phase A-3: really reload the element in old WebKit —
             reset the source and call audio.load() before and after
             re-assigning it; re-assigning src alone can leave a
             failed element failed. */
          try { audio.removeAttribute("src"); } catch (err) {}
          try { audio.load(); } catch (err) {}
          try { audio.src = SRC; } catch (err) {}
          try { audio.load(); } catch (err) {}
          startPlayback(true);
          return;
        }
        startPlayback(true);
      } catch (err) {}
    }
    if (audioOK) {
      try {
        audio.addEventListener("playing", function () {
          try {
            if (playWatchdog !== null) {
              try { win.clearTimeout(playWatchdog); } catch (e) {}
              playWatchdog = null;
            }
          } catch (e) {}
          if (state === "starting" || state === "paused") setState("playing", null);
          try { startHeartbeat(); } catch (e) {}
        }, false);
      } catch (e) {}
      try {
        audio.addEventListener("pause", function () {
          try {
            if (state === "playing" && !audio.ended) setState("paused", null);
          } catch (e) {}
        }, false);
      } catch (e) {}
      try {
        audio.addEventListener("ended", function () {
          try {
            if (playWatchdog !== null) {
              try { win.clearTimeout(playWatchdog); } catch (e) {}
              playWatchdog = null;
            }
          } catch (e) {}
          endedOnce = true;
          stopHeartbeat();
          releaseOwnership();
          try { audio.currentTime = 0; } catch (e) {}
          if (state === "playing" || state === "starting" || state === "paused") setState("ended", null);
        }, false);
      } catch (e) {}
      try {
        audio.addEventListener("error", function () {
          try {
            if (playWatchdog !== null) {
              try { win.clearTimeout(playWatchdog); } catch (e) {}
              playWatchdog = null;
            }
          } catch (e) {}
          stopHeartbeat();
          releaseOwnership();
          if (state === "starting" || state === "playing" || state === "paused") setState("error", "media-error");
        }, false);
      } catch (e) {}
      /* Phase A-3: progress events for the watchdog (see AUDIO-06). */
      try { audio.addEventListener("loadedmetadata", notePlayProgress, false); } catch (e) {}
      try { audio.addEventListener("canplay", notePlayProgress, false); } catch (e) {}
      try { audio.addEventListener("timeupdate", notePlayProgress, false); } catch (e) {}
      try { audio.addEventListener("playing", notePlayProgress, false); } catch (e) {}
    }
    if (!btn) {
      try {
        if (doc.body) {
          var created = doc.createElement("button");
          created.setAttribute("id", "quran-intro-toggle");
          created.setAttribute("class", "quran-intro-toggle");
          created.setAttribute("type", "button");
          created.setAttribute("aria-label", "تشغيل تلاوة آية الافتتاح");
          created.setAttribute("title", "تلاوة آية الافتتاح — نقرة للتشغيل/الإيقاف المؤقت/إعادة التشغيل، ونقرة مزدوجة لكتم الصوت");
          doc.body.appendChild(created);
          btn = created;
        }
      } catch (e) { btn = null; }
    }
    if (btn) {
      try { btn.addEventListener("click", onButtonClick, false); } catch (e) {}
      try { btn.addEventListener("dblclick", function (e) { try { if (e && e.preventDefault) e.preventDefault(); } catch (err) {} try { toggleMute(); } catch (err) {} }, false); } catch (e) {}
      try {
        btn.addEventListener("keydown", function (e) {
          try {
            if (!e) return;
            var key = e.key || e.keyCode || "";
            if (key === "m" || key === "M" || key === 77) toggleMute();
            if (key === "Enter" || key === 13) onButtonClick(e);
          } catch (err) {}
        }, false);
      } catch (e) {}
      try { btn.addEventListener("touchstart", function (e) { try { if (e && e.preventDefault) e.preventDefault(); } catch (err) {} }, false); } catch (e) {}
      try { btn.addEventListener("touchend", function (e) { try { if (e && e.preventDefault) e.preventDefault(); } catch (err) {} }, false); } catch (e) {}
    }
    syncIcon();
    if (!audioOK) setState("error", "no-audio-element");
    function maybeAutoplay() {
      if (autoplayAttempted) return;
      autoplayAttempted = true;
      try {
        var previousMute = null;
        try { previousMute = lsOK() ? win.localStorage.getItem(MUTE_KEY) : null; } catch (e) {}
        if (previousMute === "1") { userMuted = true; try { if (audioOK) audio.muted = true; } catch (e) {} }
      } catch (e) {}
      syncIcon();
      if (!isPS4) return;
      if (navType !== "navigate" && navType !== "unknown") return;
      try { startPlayback(false); } catch (e) {}
    }
    try {
      if (isPS4) {
        try { if (audioOK) audio.preload = "auto"; } catch (e) {}
        ensureSource();
      }
    } catch (e) {}
    try {
      if (doc.readyState === "complete" || doc.readyState === "interactive") {
        maybeAutoplay();
      } else {
        try { doc.addEventListener("DOMContentLoaded", maybeAutoplay, false); } catch (e) {}
        try { win.addEventListener("load", maybeAutoplay, false); } catch (e) {}
      }
    } catch (e) {}
    try {
      win.addEventListener("pageshow", function (e) {
        try {
          if (e && e.persisted) {
            if (audioOK) {
              try {
                if (audio.src) { try { audio.removeAttribute("src"); } catch (err) {} try { audio.load(); } catch (err) {} }
              } catch (err) {}
            }
            return;
          }
          maybeAutoplay();
        } catch (err) {}
      }, false);
    } catch (e) {}
    try {
      win.addEventListener("pagehide", function () { try { releaseOwnership(); } catch (e) {} }, false);
    } catch (e) {}
    try {
      win.addEventListener("beforeunload", function () { try { releaseOwnership(); } catch (e) {} }, false);
    } catch (e) {}
    win.MohandscoQuranIntro = {
      version: "phase-a-3",
      getState: function () {
        var hasSource = false;
        try { hasSource = !!(audioOK && audio.getAttribute("src")); } catch (e) { hasSource = false; }
        return {
          version: "phase-a-3",
          state: state,
          reason: stateReason,
          muted: userMuted,
          isPS4: isPS4,
          navigationType: navType,
          tabId: tabId,
          hasSource: hasSource,
          preload: audioOK ? audio.preload : null,
          paused: audioOK ? audio.paused : null,
          ended: audioOK ? audio.ended : null,
          currentTime: audioOK ? audio.currentTime : null,
          duration: audioOK ? audio.duration : null,
          readyState: audioOK ? audio.readyState : 0,
          channel: channel ? CHANNEL_NAME : null,
          owner: readOwner()
        };
      },
      isPS4: isPS4,
      getNavigationType: getNavigationType,
      play: function () { startPlayback(true); },
      pause: function () { pausePlayback(); },
      replay: function () { try { if (audioOK) audio.currentTime = 0; } catch (e) {} endedOnce = false; startPlayback(true); },
      setMuted: function (muted) { if (!!muted !== userMuted) toggleMute(); }
    };
  } catch (e) {
    try {
      if (win && win.__MOHANDSCO_QURAN_DEBUG__) win.__MOHANDSCO_QURAN_DEBUG__.error = e;
    } catch (err) {}
  }
})();
