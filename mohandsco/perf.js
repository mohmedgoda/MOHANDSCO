/* MOHANDSCO — Phase C: performance helper (UI only, no timers).
 * What it does:
 * - When the page becomes hidden, it pauses decorative CSS animations
 *   (class mohandsco-paused on <html>; the rules live in
 *   mohandsco/style.css and mohandsco/theme.css). The animations
 *   themselves are unchanged — only their play state is paused — so
 *   identity, colours and layout are preserved. When the page is
 *   visible again the class is removed and animations resume.
 * - On a slow connection (Network Information API, when available)
 *   it pauses the same animations (class mohandsco-slow).
 * - It never touches audio: a playing recitation keeps playing when
 *   the tab is hidden, and the quran heartbeat keeps its ownership.
 * - It creates no timers and no duplicate listeners: one
 *   visibilitychange listener, one pagehide/pageshow pair, one
 *   optional connection change listener. Old browsers that lack
 *   document.hidden or navigator.connection simply skip those parts
 *   (everything is feature-checked and wrapped in try/catch).
 * Verified guards elsewhere (no change made to those files):
 * - mohandsco/landing.js render() clears its timer and watchdog
 *   before scheduling a new one, and clears them on pagehide.
 * - mohandsco/quran-intro.js startHeartbeat() calls stopHeartbeat()
 *   first, releaseOwnership() runs on pagehide/beforeunload, and
 *   autoplay/first-interaction are guarded by one-shot flags.
 */
(function () {
  'use strict';
  var root = document.documentElement;
  function setPaused(on) {
    try {
      if (on) { root.classList.add('mohandsco-paused'); }
      else { root.classList.remove('mohandsco-paused'); }
    } catch (e) {}
  }
  function applyHidden() {
    try { setPaused(document.hidden === true); } catch (e) {}
  }
  try {
    if (typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', applyHidden, false);
    }
    if (typeof window.addEventListener === 'function') {
      window.addEventListener('pagehide', function () { setPaused(true); }, false);
      window.addEventListener('pageshow', function () { applyHidden(); }, false);
    }
    applyHidden();
  } catch (e) {}
  try {
    var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn) {
      var isSlow = function () {
        try {
          return conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g' || conn.saveData === true;
        } catch (e) { return false; }
      };
      var applySlow = function () {
        try {
          if (isSlow()) { root.classList.add('mohandsco-slow'); }
          else { root.classList.remove('mohandsco-slow'); }
        } catch (e) {}
      };
      applySlow();
      if (typeof conn.addEventListener === 'function') {
        conn.addEventListener('change', applySlow, false);
      }
    }
  } catch (e) {}
})();
