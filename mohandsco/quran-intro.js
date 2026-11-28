/*
 * Quran intro for MOHANDSCO — Surah Al-Ahzab (33), Ayah 56.
 * Recitation: Mishary Rashid Alafasy, local file only:
 *   mohandsco/audio/ayah-33-56-alafasy.mp3
 * Independent, defensive code: it never touches firmware detection or
 * the runtime engines, and any audio error is swallowed silently so
 * the landing page can never break because of this file.
 */
(function () {
  try {
    var FLAG = "mohandsco-quran-intro-played";
    var SRC = "mohandsco/audio/ayah-33-56-alafasy.mp3";

    var alreadyPlayed = false;
    try {
      alreadyPlayed = !!window.sessionStorage && window.sessionStorage.getItem(FLAG) === "1";
    } catch (e) { alreadyPlayed = false; }
    if (alreadyPlayed) { return; }

    var doc = document;
    var audio = null;
    try { audio = doc.createElement("audio"); } catch (e) { return; }
    if (!audio) { return; }
    try {
      audio.setAttribute("data-quran-intro", "ayah-33-56");
      audio.setAttribute("preload", "auto");
      audio.loop = false;
      audio.src = SRC;
    } catch (e) { return; }

    var ICON_ON = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path fill="currentColor" d="M3 9v6h4l5 5V4L7 9H3z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>';
    var ICON_OFF = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path fill="currentColor" d="M3 9v6h4l5 5V4L7 9H3z"/><line x1="16" y1="9" x2="22" y2="15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="22" y1="9" x2="16" y2="15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

    var btn = null;
    try {
      btn = doc.createElement("button");
      btn.type = "button";
      btn.id = "quran-intro-toggle";
      btn.className = "quran-intro-toggle";
      btn.setAttribute("aria-label", "كتم تلاوة آية الافتتاح");
      btn.setAttribute("aria-pressed", "false");
      btn.title = "كتم / تشغيل تلاوة آية الافتتاح";
    } catch (e) { btn = null; }

    function renderIcon() {
      if (!btn) { return; }
      try {
        var muted = false;
        try { muted = !!audio.muted; } catch (e) { muted = false; }
        btn.innerHTML = muted ? ICON_OFF : ICON_ON;
        btn.setAttribute("aria-pressed", muted ? "true" : "false");
        btn.className = muted ? "quran-intro-toggle is-muted" : "quran-intro-toggle";
      } catch (e) {}
    }

    function markPlayed() {
      try { if (window.sessionStorage) { window.sessionStorage.setItem(FLAG, "1"); } } catch (e) {}
    }

    function pauseOtherMedia() {
      try {
        var els = doc.querySelectorAll("audio, video");
        for (var i = 0; i < els.length; i++) {
          if (els[i] !== audio) { try { els[i].pause(); } catch (e) {} }
        }
      } catch (e) {}
    }

    var fallbackArmed = false;
    function armInteractionFallback() {
      if (fallbackArmed) { return; }
      fallbackArmed = true;
      function onFirstInteraction() {
        try {
          window.removeEventListener("pointerdown", onFirstInteraction, false);
          window.removeEventListener("keydown", onFirstInteraction, false);
        } catch (e) {}
        tryPlay();
      }
      try {
        window.addEventListener("pointerdown", onFirstInteraction, false);
        window.addEventListener("keydown", onFirstInteraction, false);
      } catch (e) {}
    }

    function tryPlay() {
      try {
        pauseOtherMedia();
        var p = null;
        try { p = audio.play(); } catch (e) { armInteractionFallback(); return; }
        if (p && p.then) {
          p.then(function () { markPlayed(); }, function () { armInteractionFallback(); });
        } else {
          markPlayed();
        }
      } catch (e) { armInteractionFallback(); }
    }

    try {
      audio.addEventListener("error", function () {
        try { if (btn && btn.parentNode) { btn.parentNode.removeChild(btn); } } catch (e) {}
      }, false);
    } catch (e) {}
    try {
      audio.addEventListener("ended", function () { markPlayed(); }, false);
    } catch (e) {}

    if (btn) {
      try {
        btn.addEventListener("click", function () {
          try { audio.muted = !audio.muted; } catch (e) {}
          renderIcon();
        }, false);
      } catch (e) {}
    }

    function mount() {
      try {
        if (doc.body) {
          doc.body.appendChild(audio);
          if (btn) { doc.body.appendChild(btn); }
        }
      } catch (e) {}
    }
    if (doc.body) { mount(); }
    else {
      try { doc.addEventListener("DOMContentLoaded", mount, false); } catch (e) {}
    }

    renderIcon();
    try { window.__mohandscoQuranIntro = { audio: audio, button: btn, flag: FLAG }; } catch (e) {}
    tryPlay();
  } catch (e) {
    /* Quran intro must never break the site. */
  }
})();
