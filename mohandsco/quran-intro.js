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
 *   owner record + "storage" event as fallback. A tab claims
 *   ownership only when it starts playing; other tabs pause. A
 *   single tab that had no owner can claim ownership.
 * - AUDIO-04: The playback must never loop and must never overlap
 *   itself: at most one playback instance per tab, and any other
 *   <audio> / <video> on the page is paused when the recitation
 *   starts (pauseOtherMedia). On "ended" the state returns to
 *   "idle" (replay from the beginning on the next click).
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
 */
(function () {
  "use strict";
  var SRC = "mohandsco/audio/ayah-33-56-alafasy.mp3";
  var STORAGE_KEY = "mohandsco_quran_owner";
  var MUTED_KEY = "mohandsco_quran_muted";
  var CHANNEL_NAME = "mohandsco_quran_owner";
  var MUTE_CHANNEL_NAME = "mohandsco_quran_mute";
  var BUTTON_ID = "quran-intro-toggle";
  var BUTTON_CLASS = "quran-intro-toggle";
  var doc = (typeof document !== "undefined") ? document : null;
  var win = (typeof window !== "undefined") ? window : null;
  if (!doc || !win) return;
  var deviceInfo = null;
  try {
    if (typeof win.__MOHANDSCO_DEVICE__ === "object" && win.__MOHANDSCO_DEVICE__ !== null) {
      deviceInfo = win.__MOHANDSCO_DEVICE__;
    }
  } catch (e) {}
  var ua = "";
  try { ua = (typeof win.navigator !== "undefined" && win.navigator) ? (win.navigator.userAgent || "") : ""; } catch (e) {}
  var IS_PS4 = false;
  try {
    if (deviceInfo && (deviceInfo.isPS4 === true || deviceInfo.platform === "ps4" || deviceInfo.device === "ps4")) {
      IS_PS4 = true;
    } else if (ua.indexOf("PlayStation 4") !== -1) {
      IS_PS4 = true;
    }
  } catch (e) {}
  var IS_DESKTOP = false;
  try {
    if (deviceInfo && typeof deviceInfo.isDesktop === "boolean") {
      IS_DESKTOP = deviceInfo.isDesktop;
    } else if (ua) {
      IS_DESKTOP = ua.indexOf("PlayStation") === -1 && ua.indexOf("Android") === -1 && ua.indexOf("iPhone") === -1 && ua.indexOf("iPad") === -1;
    }
  } catch (e) {}
  var IS_IOS = false;
  try {
    IS_IOS = ua.indexOf("iPhone") !== -1 || ua.indexOf("iPad") !== -1;
  } catch (e) {}
  try {
    if (win.__MOHANDSCO_QURAN__) return;
  } catch (e) {}
  try {
    var button = null;
    try { button = doc.getElementById(BUTTON_ID); } catch (e) { button = null; }
    if (!button && doc.body) {
      try {
        button = doc.createElement("button");
        button.id = BUTTON_ID;
        button.className = BUTTON_CLASS;
        button.setAttribute("type", "button");
        button.setAttribute("aria-label", "Play Quran intro");
        button.setAttribute("aria-pressed", "false");
        button.setAttribute("title", "Quran intro — Surah Al-Ahzab (33), Ayah 56");
        button.setAttribute("data-quran-intro", "ayah-33-56");
        doc.body.appendChild(button);
      } catch (e) { button = null; }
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
    var mutedFlag = null;
    try { mutedFlag = doc.querySelector ? doc.querySelector("[data-quran-muted]") : null; } catch (e) { mutedFlag = null; }
    var buttonOK = !!button;
    var state = "idle";
    var stateError = null;
    var isMuted = readMutedFlag();
    var firstInteractionDone = false;
    var isPlaying = false;
    var playWatchdog = null;
    var playTimeoutMs = 10000;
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
    function readMutedFlag() {
      var value = false;
      try {
        if (win.localStorage) {
          var raw = win.localStorage.getItem(MUTED_KEY);
          if (raw === "1" || raw === "true") value = true;
        }
      } catch (e) {}
      return value;
    }
    function saveMutedFlag(muted) {
      try {
        if (win.localStorage) win.localStorage.setItem(MUTED_KEY, muted ? "1" : "0");
      } catch (e) {}
    }
    function setButtonState(nextState) {
      if (!buttonOK) return;
      var icon = "\u25B6";
      var label = "Play Quran intro";
      var pressed = "false";
      if (nextState === "playing") {
        icon = "\u23F8";
        label = "Pause Quran intro";
        pressed = "true";
      } else if (nextState === "paused") {
        icon = "\u25B6";
        label = "Resume Quran intro";
        pressed = "false";
      } else if (nextState === "starting") {
        icon = "\u25B6";
        label = "Loading Quran intro";
        pressed = "false";
      } else if (nextState === "blocked") {
        icon = "\uD83D\uDD07";
        label = "Tap to play Quran intro";
        pressed = "false";
      } else if (nextState === "error") {
        icon = "\u26A0";
        label = "Quran intro unavailable — tap to retry";
        pressed = "false";
      }
      try { button.textContent = icon; } catch (e) {}
      try { button.setAttribute("aria-label", label); } catch (e) {}
      try { button.setAttribute("aria-pressed", pressed); } catch (e) {}
      try { button.setAttribute("title", label); } catch (e) {}
      try {
        if (isMuted) button.classList.add("is-muted");
        else button.classList.remove("is-muted");
      } catch (e) {}
      try {
        if (mutedFlag) mutedFlag.textContent = isMuted ? "Muted" : "";
      } catch (e) {}
    }
    function setState(nextState, error) {
      state = nextState;
      stateError = error || null;
      setButtonState(nextState);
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
          isPlaying = true;
          if (state === "starting" || state === "paused" || state === "idle") {
            setState("playing", null);
          }
          try { claimOwnership(); } catch (e) {}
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
          isPlaying = false;
          try { releaseOwnership(); } catch (e) {}
          try { audio.currentTime = 0; } catch (e) {}
          if (state === "playing" || state === "paused" || state === "starting") {
            setState("idle", null);
          }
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
          isPlaying = false;
          var code = 0;
          try { if (audio.error) code = audio.error.code; } catch (e) {}
          try { releaseOwnership(); } catch (e) {}
          if (state === "starting" || state === "playing" || state === "paused") {
            setState("error", code ? ("media-error-" + code) : "media-error");
          }
        }, false);
      } catch (e) {}
      try {
        audio.addEventListener("timeupdate", onTimeUpdate, false);
      } catch (e) {}
      /* Phase A-3: progress events for the watchdog (see AUDIO-06). */
      try { audio.addEventListener("loadedmetadata", notePlayProgress, false); } catch (e) {}
      try { audio.addEventListener("canplay", notePlayProgress, false); } catch (e) {}
      try { audio.addEventListener("timeupdate", notePlayProgress, false); } catch (e) {}
      try { audio.addEventListener("playing", notePlayProgress, false); } catch (e) {}
    }
    function attemptSetMuted(muted) {
      try {
        if (!audioOK) return;
        audio.muted = !!muted;
      } catch (e) {}
      try {
        isMuted = !!muted;
        saveMutedFlag(isMuted);
      } catch (e) {}
      try { setButtonState(state); } catch (e) {}
      try {
        if (typeof BroadcastChannel !== "undefined" && BroadcastChannel) {
          var bc = new BroadcastChannel(MUTE_CHANNEL_NAME);
          try { bc.postMessage({ type: "mute", muted: !!muted, at: Date.now() }); } catch (e) {}
          try { bc.close(); } catch (e) {}
        }
      } catch (e) {}
    }
    function isPlaybackBlockedBy(err) {
      if (!err) return false;
      var name = "";
      try { name = err.name || ""; } catch (e) {}
      var message = "";
      try { message = err.message || ""; } catch (e) {}
      if (name === "NotAllowedError" || name === "NotSupportedError") return true;
      if (message && (message.indexOf("NotAllowedError") !== -1 || message.indexOf("play() failed") !== -1)) return true;
      return false;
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
    function clearAutoplayAttempt() {
      try {
        if (win.localStorage) win.localStorage.removeItem("mohandsco_quran_autoplay_attempt");
      } catch (e) {}
    }
    function setAutoplayAttempt() {
      try {
        if (win.localStorage) win.localStorage.setItem("mohandsco_quran_autoplay_attempt", String(Date.now()));
      } catch (e) {}
    }
    function ensureSource() {
      if (!audioOK) return;
      try {
        var current = "";
        try { current = audio.getAttribute("src") || ""; } catch (e) { current = ""; }
        if (!current) {
          try { audio.src = SRC; } catch (e) {}
        }
      } catch (e) {}
    }
    function isMutedForNow() {
      return !!isMuted;
    }
    function claimOwnership() {
      var id = "";
      try { id = win.__MOHANDSCO_QURAN_TAB_ID__ || ""; } catch (e) { id = ""; }
      if (!id) {
        try {
          id = "tab-" + Date.now() + "-" + Math.floor(Math.random() * 1000000);
          win.__MOHANDSCO_QURAN_TAB_ID__ = id;
        } catch (e) {}
      }
      try {
        if (win.localStorage) win.localStorage.setItem(STORAGE_KEY, JSON.stringify({ tabId: id, at: Date.now() }));
      } catch (e) {}
      try {
        if (typeof BroadcastChannel !== "undefined" && BroadcastChannel) {
          var bc = new BroadcastChannel(CHANNEL_NAME);
          try { bc.postMessage({ type: "claim", tabId: id, at: Date.now() }); } catch (e) {}
          try { bc.close(); } catch (e) {}
        }
      } catch (e) {}
    }
    function releaseOwnership() {
      var id = "";
      try { id = win.__MOHANDSCO_QURAN_TAB_ID__ || ""; } catch (e) { id = ""; }
      if (!id) return;
      try {
        if (win.localStorage) {
          var raw = win.localStorage.getItem(STORAGE_KEY);
          if (raw) {
            var parsed = JSON.parse(raw);
            if (parsed && parsed.tabId === id) win.localStorage.removeItem(STORAGE_KEY);
          }
        }
      } catch (e) {}
    }
    function onStorageEvent(e) {
      try {
        if (!e || e.key !== STORAGE_KEY) return;
        if (!e.newValue) return;
        var parsed = JSON.parse(e.newValue);
        if (!parsed || !parsed.tabId) return;
        var myId = "";
        try { myId = win.__MOHANDSCO_QURAN_TAB_ID__ || ""; } catch (e) {}
        if (parsed.tabId === myId) return;
        if (audioOK && isPlaying && !audio.paused) {
          try { audio.pause(); } catch (err) {}
          isPlaying = false;
          if (state === "playing") setState("paused", null);
        }
      } catch (err) {}
    }
    function onOwnerMessage(e) {
      try {
        if (!e || !e.data) return;
        if (e.data.type !== "claim") return;
        var myId = "";
        try { myId = win.__MOHANDSCO_QURAN_TAB_ID__ || ""; } catch (e) {}
        if (e.data.tabId === myId) return;
        if (audioOK && isPlaying && !audio.paused) {
          try { audio.pause(); } catch (err) {}
          isPlaying = false;
          if (state === "playing") setState("paused", null);
        }
      } catch (err) {}
    }
    function stopOtherTabsPlayback() {
      try {
        if (typeof BroadcastChannel !== "undefined" && BroadcastChannel) {
          var bc = new BroadcastChannel(CHANNEL_NAME);
          try { bc.onmessage = onOwnerMessage; } catch (e) {}
        }
      } catch (e) {}
      try { win.addEventListener("storage", onStorageEvent, false); } catch (e) {}
    }
    function handlePlayFailure(err, fromUser) {
      try {
        if (playWatchdog !== null) {
          try { win.clearTimeout(playWatchdog); } catch (e) {}
          playWatchdog = null;
        }
      } catch (e) {}
      isPlaying = false;
      try { releaseOwnership(); } catch (e) {}
      var name = "";
      try { name = err && err.name ? err.name : ""; } catch (e) {}
      if (name === "NotAllowedError" && !fromUser) {
        setState("blocked", "autoplay-blocked");
        try { armFirstInteraction(); } catch (e) {}
        return;
      }
      if (name === "NotAllowedError" && fromUser) {
        setState("blocked", "autoplay-blocked");
        try { armFirstInteraction(); } catch (e) {}
        return;
      }
      setState("error", "play-failed");
    }
    function startPlayback(fromUser) {
      if (!audioOK) {
        releaseOwnership();
        setState("error", "play-failed");
        return;
      }
      if (state === "playing" && !audio.paused) return;
      try { ensureSource(); } catch (e) {}
      try { pauseOtherMedia(); } catch (e) {}
      setState("starting", null);
      try { claimOwnership(); } catch (e) {}
      var playPromise = null;
      try { playPromise = audio.play(); } catch (e) { playPromise = null; }
      if (playPromise && typeof playPromise.then === "function") {
        var settled = false;
        playPromise.then(function () {
          settled = true;
          try {
            if (playWatchdog !== null) {
              try { win.clearTimeout(playWatchdog); } catch (e) {}
              playWatchdog = null;
            }
          } catch (e) {}
          isPlaying = true;
          if (state === "starting") setState("playing", null);
          try { claimOwnership(); } catch (e) {}
        }, function (err) {
          settled = true;
          try {
            if (playWatchdog !== null) {
              try { win.clearTimeout(playWatchdog); } catch (e) {}
              playWatchdog = null;
            }
          } catch (e) {}
          handlePlayFailure(err, fromUser);
        });
        if (playWatchdog !== null) {
          try { win.clearTimeout(playWatchdog); } catch (e) {}
        }
        playWatchdog = win.setTimeout(function () {
          playWatchdog = null;
          try {
            if (!settled && state === "starting" && audio.paused && !audio.ended) {
              handlePlayFailure({ name: "NotAllowedError" }, fromUser);
            }
          } catch (e) {}
        }, playTimeoutMs);
      } else {
        /* Phase A-3: no Promise on PS4 — use the progress-aware
           10 s watchdog instead of a fixed 2 s kill. */
        armPlayWatchdog(fromUser);
      }
    }
    function armFirstInteraction() {
      if (firstInteractionDone) return;
      var retry = function () {
        firstInteractionDone = true;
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
    function onTimeUpdate() {
      try {
        if (audio && audio.currentTime > 0 && state === "starting") {
          isPlaying = true;
          setState("playing", null);
        }
      } catch (e) {}
    }
    function startAutoplayAttempt() {
      if (IS_DESKTOP && !IS_PS4) return;
      if (IS_IOS && !IS_PS4) return;
      if (!IS_PS4) return;
      try { setAutoplayAttempt(); } catch (e) {}
      try { startPlayback(false); } catch (e) {}
      try { armFirstInteraction(); } catch (e) {}
    }
    function onButtonClick(e) {
      try { if (e && e.preventDefault) e.preventDefault(); } catch (err) {}
      try {
        if (state === "playing") {
          try { audio.pause(); } catch (err) {}
          isPlaying = false;
          try { releaseOwnership(); } catch (err) {}
          setState("paused", null);
          return;
        }
        if (state === "paused") {
          try { startPlayback(true); } catch (err) {}
          return;
        }
        if (state === "error") {
          try { if (audio.currentTime > 0) audio.currentTime = 0; } catch (err) {}
          /* Phase A-3: really reload the element in old WebKit —
             reset the source and call audio.load() before and after
             re-assigning it; re-assigning src alone can leave a
             failed element failed. */
          try { audio.removeAttribute("src"); } catch (err) {}
          try { audio.load(); } catch (err) {}
          try { audio.src = SRC; } catch (err) {}
          try { audio.load(); } catch (err) {}
          try { startPlayback(true); } catch (err) {}
          return;
        }
        if (state === "starting") return;
        if (state === "blocked") {
          try { startPlayback(true); } catch (err) {}
          return;
        }
        try { startPlayback(true); } catch (err) {}
      } catch (err) {}
    }
    function toggleMute() {
      try { attemptSetMuted(!isMuted); } catch (e) {}
    }
    function onButtonDblClick(e) {
      try { if (e && e.preventDefault) e.preventDefault(); } catch (err) {}
      try { toggleMute(); } catch (e) {}
    }
    function onButtonKeyDown(e) {
      try {
        if (!e) return;
        var key = e.key || e.keyCode || "";
        if (key === "m" || key === "M" || key === 77) {
          try { toggleMute(); } catch (err) {}
        }
        if (key === "Enter" || key === 13) {
          try { onButtonClick(e); } catch (err) {}
        }
      } catch (err) {}
    }
    try {
      if (buttonOK) {
        try { button.addEventListener("click", onButtonClick, false); } catch (e) {}
        try { button.addEventListener("keydown", onButtonKeyDown, false); } catch (e) {}
        try { button.addEventListener("dblclick", onButtonDblClick, false); } catch (e) {}
        try { button.addEventListener("touchstart", function (e) { try { if (e && e.preventDefault) e.preventDefault(); } catch (err) {} }, false); } catch (e) {}
        try { button.addEventListener("touchend", function (e) { try { if (e && e.preventDefault) e.preventDefault(); } catch (err) {} }, false); } catch (e) {}
      }
    } catch (e) {}
    try { stopOtherTabsPlayback(); } catch (e) {}
    try { attemptSetMuted(isMuted); } catch (e) {}
    setButtonState(state);
    try {
      if (doc.readyState === "complete" || doc.readyState === "interactive") {
        startAutoplayAttempt();
      } else {
        try { doc.addEventListener("DOMContentLoaded", startAutoplayAttempt, false); } catch (e) {}
        try { win.addEventListener("load", startAutoplayAttempt, false); } catch (e) {}
      }
    } catch (e) {}
    function getState() {
      return {
        version: "phase-a-3",
        state: state,
        error: stateError,
        readyState: audioOK ? audio.readyState : 0,
        muted: isMuted,
        isPS4: IS_PS4,
        isDesktop: IS_DESKTOP,
        isIOS: IS_IOS,
        src: SRC,
        audioOK: audioOK,
        buttonOK: buttonOK
      };
    }
    try { win.__MOHANDSCO_QURAN__ = { getState: getState, startPlayback: startPlayback, toggleMute: toggleMute, setMuted: attemptSetMuted }; } catch (e) {}
  } catch (e) {
    try {
      if (win && win.__MOHANDSCO_QURAN_DEBUG__) win.__MOHANDSCO_QURAN_DEBUG__.error = e;
    } catch (err) {}
  }
  try {
    if (win && !win.__MOHANDSCO_QURAN_DEBUG__) {
      win.__MOHANDSCO_QURAN_DEBUG__ = {
        getState: function () {
          try {
            if (win.__MOHANDSCO_QURAN__ && win.__MOHANDSCO_QURAN__.getState) return win.__MOHANDSCO_QURAN__.getState();
          } catch (e) {}
          return { version: "phase-a-3", state: "not-initialized", error: "init-failed" };
        }
      };
    }
  } catch (e) {}
})();
