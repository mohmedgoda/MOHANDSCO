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
 *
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
 *   owner record + "storage" event as fallback. A tab claims
 *   ownership only when it starts playing; other tabs pause. A
 *   heartbeat refreshes the claim while playing, and a claim older
 *   than 5 seconds is treated as stale (tab closed or crashed), so
 *   a dead tab can never block sound forever.
 * - AUDIO-04: browser reopen / session restore. sessionStorage is
 *   NOT used as proof of a new browser opening, because browsers
 *   restore sessionStorage with the session. Instead the navigation
 *   type is used: a fresh navigation ("navigate") attempts playback
 *   again (that is also what a restored session normally looks
 *   like), a "reload" does not auto-replay (to avoid needless
 *   repeats), and a back/forward-cache restore ("pageshow" with
 *   persisted=true) never restarts the audio. Manual Replay is
 *   always available as a permanent fallback. Autoplay limits are
 *   respected; nothing here tries to bypass them.
 * - AUDIO-05: error handling. An MP3 failure (network, 404, decode
 *   error) only puts the button in an error state — the button stays
 *   visible and a click retries. A refused autoplay ("blocked"
 *   state) waits for the first allowed user interaction and then
 *   retries once. Before playing, any other <audio>/<video> on the
 *   page is paused so no sound effect can overlap the recitation.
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
 *
 * PS4 browser support limits (documented, not assumed):
 * - The PS4 browser is an old WebKit. BroadcastChannel is almost
 *   certainly NOT supported there, so on PS4 the multi-tab rule
 *   relies on localStorage + the "storage" event + the heartbeat /
 *   stale-owner rule above. If localStorage is unavailable, the
 *   multi-tab rule degrades to per-tab behaviour (still safe: each
 *   tab can be paused manually) and this is recorded in the
 *   diagnostics object, not hidden.
 * - performance.getEntriesByType("navigation") may be missing on
 *   the PS4 browser; the old performance.navigation.type is used
 *   as a fallback. If neither exists, the load is treated as a
 *   fresh navigation.
 * - play() may return no Promise on the PS4 browser; the code
 *   therefore also watches the "playing" / "pause" / "error"
 *   media events instead of relying on the Promise alone.
 * - A restored session cannot be distinguished with certainty
 *   from a fresh opening in every browser (see AUDIO-04 above);
 *   the limit is documented here instead of claiming unproven
 *   success.
 */
(function () {
  try {
    var SRC = "mohandsco/audio/ayah-33-56-alafasy.mp3"; /* Phase 3 B2: ?quran=ref loads the A/B reference recording; default loads the original. */ var SRC_REF = "mohandsco/audio/ayah-33-56-alafasy-reference.mp3"; try { if (/[?&]quran=ref(&|$)/.test((window.location && window.location.search) || "")) { SRC = SRC_REF; } } catch (e) {}
    var CHANNEL_NAME = "mohandsco-quran-audio-v1";
    var OWNER_KEY = "mohandsco:quran-audio-owner-v1";
    var HEARTBEAT_MS = 2000;
    var STALE_MS = 5000;

    var doc = document;
    var win = window;

    function safeParse(text) {
      try { return JSON.parse(text); } catch (e) { return null; }
    }

    function nowMs() { return (new Date()).getTime(); }

    /* PS4 detection: reuse the site's existing detection when it is
       available (device.js exposes window.MohandscoDevice), otherwise
       fall back to a PlayStation 4 User-Agent check. A PlayStation 5
       User-Agent must NOT match (the pattern requires a "4"). */
    function isPS4Device(ua) {
      var agent = ua || "";
      try {
        if (!agent) agent = (win.navigator && win.navigator.userAgent) || "";
      } catch (e) { agent = ""; }
      try {
        var dev = win.MohandscoDevice;
        if (dev) {
          if (typeof dev.isPS4 === "function") return !!dev.isPS4(agent);
          if (typeof dev.classify === "function") {
            var info = dev.classify(agent);
            if (info) {
              if (info.family === "ps4") return true;
              if (info.state && info.state.indexOf("ps4") === 0) return true;
              if (info.state) return false;
            }
          }
        }
      } catch (e) { /* fall through to the User-Agent check */ }
      return /PlayStation\s*4/i.test(agent);
    }

    /* Navigation type: distinguish a fresh opening from a reload or a
       back/forward navigation as far as the browser allows. This is
       deliberately NOT based on sessionStorage (see AUDIO-04). */
    function getNavigationType() {
      try {
        if (win.performance && win.performance.getEntriesByType) {
          var entries = win.performance.getEntriesByType("navigation");
          if (entries && entries.length > 0 && entries[0].type) return entries[0].type;
        }
      } catch (e) {}
      try {
        if (win.performance && win.performance.navigation) {
          var t = win.performance.navigation.type;
          if (t === 1) return "reload";
          if (t === 2) return "back_forward";
          return "navigate";
        }
      } catch (e) {}
      return "navigate";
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

    var isPS4 = isPS4Device();
    var navType = getNavigationType();

    /* States: idle | starting | playing | paused | ended | error |
       blocked (autoplay refused) | yielded (another tab is playing).
       "starting" is shown until the browser confirms playback with
       the "playing" event, so a refused autoplay never shows a
       playing icon. */
    var state = "idle";
    var stateReason = ""; var lastPlayRejection = ""; var lastAudioError = null;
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

    /* Original icons, unchanged (speaker on / speaker muted). The
       other states use small SVGs in the same 22px style. */
    var ICON_ON = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path fill="currentColor" d="M3 9v6h4l5 5V4L7 9H3z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>';
    var ICON_OFF = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path fill="currentColor" d="M3 9v6h4l5 5V4L7 9H3z"/><line x1="16" y1="9" x2="22" y2="15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="22" y1="9" x2="16" y2="15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
    var ICON_PLAY = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>';
    var ICON_PAUSE = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path fill="currentColor" d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>';
    var ICON_REPLAY = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M3 12a9 9 0 1 0 2.6-6.4"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M3 4v5h5"/></svg>';
    var ICON_WARN = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M12 3 2 20h20L12 3z"/><line x1="12" y1="10" x2="12" y2="14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="17" r="1.2" fill="currentColor"/></svg>';

    var btn = null;

    function iconFor() {
      if (!audioOK) return ICON_WARN;
      if (state === "error") return ICON_WARN;
      if (userMuted) return ICON_OFF;
      if (state === "playing") return ICON_ON;
      if (state === "paused") return ICON_PAUSE;
      if (state === "ended") return ICON_REPLAY;
      return ICON_PLAY;
    }

    function labelFor() {
      var label;
      if (!audioOK) label = "المتصفح لا يدعم تشغيل الصوت";
      else if (state === "playing") label = "جارٍ تشغيل تلاوة آية الافتتاح — اضغط للإيقاف المؤقت";
      else if (state === "starting") label = "جارٍ بدء تشغيل التلاوة…";
      else if (state === "paused") label = "التلاوة متوقفة مؤقتًا — اضغط للاستئناف";
      else if (state === "ended") label = "انتهت التلاوة — اضغط لإعادة التشغيل من البداية";
      else if (state === "error") label = "تعذّر تحميل التلاوة — اضغط لإعادة المحاولة";
      else if (state === "blocked") label = "التشغيل التلقائي مرفوض من المتصفح — اضغط لتشغيل التلاوة";
      else if (state === "yielded") label = "تبويب آخر يشغّل التلاوة الآن — اضغط لإعادة المحاولة";
      else label = "تشغيل تلاوة آية الافتتاح";
      if (userMuted && audioOK && state !== "error") label += " (الصوت مكتوم)";
      return label;
    }

    /* The button keeps the original id/class "quran-intro-toggle"
       (styled in mohandsco/landing.css) and the original "is-muted"
       class when muted, so its place and design never change. */
    function syncIcon() {
      if (!btn) return;
      try {
        btn.innerHTML = iconFor();
        btn.className = "quran-intro-toggle" + (userMuted ? " is-muted" : "");
        var label = labelFor();
        btn.setAttribute("aria-label", label);
        btn.title = label + (state === "error" ? errorDetail() : "") + " — نقرة مزدوجة لكتم الصوت";
        btn.setAttribute("data-quran-state", state);
        btn.setAttribute("data-quran-muted", userMuted ? "1" : "0");
        btn.setAttribute("data-quran-ps4", isPS4 ? "1" : "0");
      } catch (e) {}
    }

    function setState(next, reason) {
      state = next;
      if (reason !== undefined) stateReason = reason;
      syncIcon();
    }
    /* ---------- AUDIO-03: single-owner playback across tabs ---------- */
    var tabId = "quran-" + nowMs().toString(36) + "-" +
      Math.floor(Math.random() * 1679616).toString(36);

    var channel = null;
    var channelOK = false;
    try {
      if (typeof win.BroadcastChannel === "function") {
        channel = new win.BroadcastChannel(CHANNEL_NAME);
        channelOK = true;
      }
    } catch (e) { channel = null; channelOK = false; }

    var lsOK = false;
    try {
      if (win.localStorage) { win.localStorage.getItem(OWNER_KEY); lsOK = true; }
    } catch (e) { lsOK = false; }

    function readOwner() {
      if (!lsOK) return null;
      try {
        var raw = win.localStorage.getItem(OWNER_KEY);
        if (!raw) return null;
        var rec = safeParse(raw);
        if (!rec || typeof rec.tabId !== "string" || typeof rec.at !== "number") return null;
        return rec;
      } catch (e) { return null; }
    }

    function writeOwner() {
      if (!lsOK) return;
      try {
        win.localStorage.setItem(OWNER_KEY,
          JSON.stringify({ tabId: tabId, at: nowMs(), state: "playing" }));
      } catch (e) {}
    }

    function clearOwnerIfMine() {
      if (!lsOK) return;
      try {
        var rec = readOwner();
        if (rec && rec.tabId === tabId) win.localStorage.removeItem(OWNER_KEY);
      } catch (e) {}
    }

    function ownerIsLive() {
      var rec = readOwner();
      if (!rec) return false;
      if (rec.tabId === tabId) return true;
      return (nowMs() - rec.at) < STALE_MS;
    }

    var heartbeatTimer = null;
    function stopHeartbeat() {
      if (heartbeatTimer !== null) {
        try { win.clearInterval(heartbeatTimer); } catch (e) {}
        heartbeatTimer = null;
      }
    }
    function startHeartbeat() {
      stopHeartbeat();
      heartbeatTimer = win.setInterval(function () {
        if (state !== "playing") { stopHeartbeat(); return; }
        var rec = readOwner();
        if (rec && rec.tabId === tabId) writeOwner();
        else stopHeartbeat();
      }, HEARTBEAT_MS);
    }

    function broadcast(msg) {
      if (channelOK && channel) {
        try { channel.postMessage(msg); } catch (e) {}
      }
    }

    function pauseForOtherTab(reason) {
      stateReason = reason || "other-tab";
      if (audioOK) { try { audio.pause(); } catch (e) {} }
      setState("yielded");
    }

    function claimOwnership() {
      if (!lsOK && !channelOK) return true; /* no cross-tab channel: per-tab only */
      if (ownerIsLive()) {
        var rec = readOwner();
        if (rec && rec.tabId !== tabId) return false;
      }
      writeOwner();
      broadcast({ type: "claim", tabId: tabId, at: nowMs() });
      startHeartbeat();
      win.setTimeout(function () {
        if (state === "playing" || state === "starting") {
          var cur = readOwner();
          if (cur && cur.tabId !== tabId) pauseForOtherTab("race");
        }
      }, 300);
      return true;
    }

    function releaseOwnership() {
      stopHeartbeat();
      clearOwnerIfMine();
      broadcast({ type: "release", tabId: tabId, at: nowMs() });
    }

    function onOwnerMessage(msg) {
      if (!msg || msg.tabId === tabId) return;
      if (msg.type === "claim" && (state === "playing" || state === "starting")) {
        pauseForOtherTab("claim");
      }
    }

    try {
      if (channelOK && channel) {
        channel.onmessage = function (ev) { onOwnerMessage(ev && ev.data); };
      }
    } catch (e) {}
    try {
      if (lsOK) {
        win.addEventListener("storage", function (ev) {
          if (!ev || ev.key !== OWNER_KEY || !ev.newValue) return;
          var rec = safeParse(ev.newValue);
          if (rec && rec.tabId !== tabId &&
              (state === "playing" || state === "starting")) {
            pauseForOtherTab("storage");
          }
        }, false);
      }
    } catch (e) {}
    /* ---------- playback core ---------- */
    function ensureSource() {
      if (!audioOK) return false;
      try {
        if (!audio.getAttribute("src") && !audio.src) audio.src = SRC;
        if (audio.preload !== "auto") {
          try { audio.preload = "auto"; } catch (e) {}
        }
      } catch (e) { return false; }
      return true;
    }

    function pauseOtherMedia() {
      try {
        var nodes = doc.querySelectorAll("audio, video");
        for (var i = 0; i < nodes.length; i++) {
          var n = nodes[i];
          if (n !== audio && n && typeof n.pause === "function" && !n.paused) {
            try { n.pause(); } catch (e) {}
          }
        }
      } catch (e) {}
    }

    /* Step 12 (Phase 2): diagnostic exposure only. On any audio error, snapshot what the browser reported so support can see it. No behaviour change, no autoplay change, nothing hidden. audio.error.code: 1 aborted, 2 network, 3 decode, 4 source-not-supported. */ function mpegSupport() { try { return (audioOK && audio && audio.canPlayType) ? audio.canPlayType("audio/mpeg") : ""; } catch (e) { return ""; } } function recordAudioError(kind) { var snap = { kind: kind || "error", code: 0, networkState: -1, readyState: 0, duration: 0, canPlayType: "", src: "", playRejection: lastPlayRejection || "" }; try { if (audioOK && audio) { try { snap.code = (audio.error && audio.error.code) ? audio.error.code : 0; } catch (e) {} try { snap.networkState = audio.networkState; } catch (e) {} try { snap.readyState = audio.readyState; } catch (e) {} try { snap.duration = audio.duration || 0; } catch (e) {} snap.canPlayType = mpegSupport(); try { snap.src = audio.currentSrc || audio.src || ""; } catch (e) {} } } catch (e) {} lastAudioError = snap; return snap; } function errorDetail() { if (!lastAudioError) return ""; var parts = []; if (lastAudioError.code) parts.push("رمز الخطأ: " + lastAudioError.code); if (lastAudioError.playRejection) parts.push("الرفض: " + lastAudioError.playRejection); if (!parts.length) return ""; return " (" + parts.join("، ") + ")"; } function handlePlayFailure(err, fromUser) {
      releaseOwnership();
      var name = (err && err.name) || ""; lastPlayRejection = name || ""; recordAudioError("play-failed");
      if (name === "NotAllowedError") {
        setState("blocked", "autoplay-refused");
        armFirstInteraction();
      } else {
        setState("error", name || "play-failed");
      }
    }

    function armFirstInteraction() {
      if (firstInteractionArmed) return;
      firstInteractionArmed = true;
      function retry() {
        firstInteractionArmed = false;
        try { doc.removeEventListener("pointerdown", retry, false); } catch (e) {}
        try { doc.removeEventListener("mousedown", retry, false); } catch (e) {}
        try { doc.removeEventListener("click", retry, false); } catch (e) {}
        try { doc.removeEventListener("keydown", retry, false); } catch (e) {}
        if (state === "blocked") startPlayback(true);
      }
      try { doc.addEventListener("pointerdown", retry, false); } catch (e) {}
      try { doc.addEventListener("mousedown", retry, false); } catch (e) {}
      try { doc.addEventListener("click", retry, false); } catch (e) {}
      try { doc.addEventListener("keydown", retry, false); } catch (e) {}
    }

    function startPlayback(fromUser) {
      if (!audioOK) { setState("error", "no-audio"); return; }
      if (state === "playing" || state === "starting") return;
      if (!claimOwnership()) { setState("yielded", "owner-busy"); return; }
      ensureSource();
      pauseOtherMedia();
      try {
        if (audio.ended || endedOnce) {
          try { audio.currentTime = 0; } catch (e) {}
          endedOnce = false;
        }
      } catch (e) {}
      var result = null;
      try { result = audio.play(); } catch (e) { handlePlayFailure(e, fromUser); return; }
      setState("starting");
      if (result && typeof result.then === "function") {
        result.then(function () {
          if (state === "starting") setState("playing");
        }).catch(function (err) { handlePlayFailure(err, fromUser); });
      } else {
        /* Phase A-3: no Promise on PS4 — use the progress-aware
           10 s watchdog instead of a fixed 2 s kill. */
        armPlayWatchdog(fromUser);
      }
    }

    function pausePlayback() {
      if (!audioOK) return;
      try { audio.pause(); } catch (e) {}
      setState("paused");
      releaseOwnership();
    }

    function toggleMute() {
      userMuted = !userMuted;
      if (audioOK) { try { audio.muted = userMuted; } catch (e) {} }
      syncIcon();
    }

    function onButtonClick() {
      if (!audioOK) return;
      if (state === "error") {
        setState("idle", "retry");
        /* Phase A-3: really reload the element in old WebKit —
           reset the source and call audio.load() before and after
           re-assigning it; re-assigning src alone can leave a
           failed element failed. */
        try { audio.removeAttribute("src"); } catch (e) {}
        try { audio.load(); } catch (e) {}
        try { audio.src = SRC; } catch (e) {}
        try { audio.load(); } catch (e) {}
        startPlayback(true);
        return;
      }
      if (state === "playing" || state === "starting") { pausePlayback(); return; }
      if (state === "ended") { endedOnce = true; startPlayback(true); return; }
      startPlayback(true);
    }

    if (audioOK) {
      try {
        audio.addEventListener("playing", function () {
          if (playWatchdog !== null) {
            try { win.clearTimeout(playWatchdog); } catch (e) {}
            playWatchdog = null;
          }
          if (state !== "ended") {
            setState("playing");
            var rec = readOwner();
            if (rec && rec.tabId === tabId) startHeartbeat();
          }
        }, false);
        audio.addEventListener("pause", function () {
          if (state === "yielded" || state === "ended" || state === "error") return;
          try { if (!audio.ended) setState("paused"); } catch (e) {}
        }, false);
        audio.addEventListener("ended", function () {
          endedOnce = true;
          releaseOwnership();
          setState("ended");
        }, false);
        audio.addEventListener("error", function () {
          releaseOwnership();
          recordAudioError("media-error"); setState("error", "media-error");
        }, false);
      } catch (e) {}
      /* Phase A-3: progress events for the watchdog (see AUDIO-06). */
      try { audio.addEventListener("loadedmetadata", notePlayProgress, false); } catch (e) {}
      try { audio.addEventListener("canplay", notePlayProgress, false); } catch (e) {}
      try { audio.addEventListener("timeupdate", notePlayProgress, false); } catch (e) {}
      try { audio.addEventListener("playing", notePlayProgress, false); } catch (e) {}
    }
    /* ---------- sound button: same place, same class, same design ----------
       Original id/class "quran-intro-toggle" (styled in
       mohandsco/landing.css: fixed 44px circle, bottom-left corner,
       blue/purple gradient, "is-muted" variant when muted). */
    try {
      btn = doc.createElement("button");
      btn.type = "button";
      btn.id = "quran-intro-toggle";
      btn.className = "quran-intro-toggle";
      btn.setAttribute("aria-label", "تشغيل تلاوة آية الافتتاح");
      btn.title = "تلاوة آية الافتتاح — نقرة للتشغيل/الإيقاف المؤقت/إعادة التشغيل، ونقرة مزدوجة لكتم الصوت";
      btn.addEventListener("click", function () {
        try { onButtonClick(); } catch (e) {}
      }, false);
      btn.addEventListener("dblclick", function () {
        try { toggleMute(); } catch (e) {}
      }, false);
      btn.addEventListener("keydown", function (ev) {
        try {
          if (ev && (ev.key === "m" || ev.key === "M")) toggleMute();
        } catch (e) {}
      }, false);
      if (doc.body) doc.body.appendChild(btn);
    } catch (e) { btn = null; }

    syncIcon();
    if (!audioOK && btn) {
      try { btn.disabled = true; } catch (e) {}
    }

    /* ---------- AUDIO-02 + AUDIO-04: when to attempt autoplay ---------- */
    function maybeAutoplay() {
      if (autoplayAttempted) return;
      autoplayAttempted = true;
      if (!audioOK) return;
      if (!isPS4) return;
      if (navType === "reload") return;
      if (navType === "back_forward") return;
      ensureSource();
      startPlayback(false);
    }

    if (isPS4 && audioOK) {
      try { audio.preload = "auto"; } catch (e) {}
      ensureSource();
    }

    try {
      win.addEventListener("pageshow", function (ev) {
        if (ev && ev.persisted) {
          try {
            if (audioOK && !audio.paused && !audio.ended) setState("playing");
            else if (audioOK && audio.ended) setState("ended");
            else if (state === "playing" || state === "starting") setState("paused");
            else syncIcon();
          } catch (e) { syncIcon(); }
          return;
        }
        maybeAutoplay();
      }, false);
    } catch (e) {}

    function onPageHide() {
      if (state === "playing" || state === "starting") releaseOwnership();
    }
    try {
      win.addEventListener("pagehide", onPageHide, false);
      win.addEventListener("beforeunload", onPageHide, false);
    } catch (e) {}

    maybeAutoplay();

    /* Diagnostics for testing and support (read-only state, plus the
       manual controls). This exposes no credential and changes
       nothing on the page. */
    try {
      win.MohandscoQuranIntro = {
        version: "phase-a-3",
        getState: function () {
          return {
            state: state,
            reason: stateReason,
            muted: userMuted,
            isPS4: isPS4,
            navigationType: navType,
            tabId: tabId,
            hasSource: !!(audioOK && audio.src),
            preload: audioOK ? audio.preload : "",
            paused: audioOK ? !!audio.paused : true,
            ended: audioOK ? !!audio.ended : false,
            currentTime: audioOK ? audio.currentTime : 0,
            duration: audioOK ? (audio.duration || 0) : 0,
            readyState: audioOK ? audio.readyState : 0, networkState: audioOK ? audio.networkState : -1, audioErrorCode: lastAudioError ? lastAudioError.code : 0, canPlayType: mpegSupport(), src: audioOK ? (audio.currentSrc || audio.src || "") : "", lastPlayRejection: lastPlayRejection || "", lastAudioError: lastAudioError,
            channel: channelOK ? "broadcast" : (lsOK ? "localStorage" : "none"),
            owner: readOwner()
          };
        },
        isPS4: isPS4Device,
        getNavigationType: getNavigationType,
        play: function () { startPlayback(true); },
        pause: function () { pausePlayback(); },
        replay: function () { endedOnce = true; startPlayback(true); },
        setMuted: function (m) {
          userMuted = !!m;
          if (audioOK) { try { audio.muted = userMuted; } catch (e) {} }
          syncIcon();
        }
      };
    } catch (e) {}
  } catch (e) { /* Never let the intro audio break the landing page. */ }
})();
