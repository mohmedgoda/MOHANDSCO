/* MOHANDSCO — Phase B: تسجيل الـ Service Worker وعرض الحالة الحقيقية
 * لا يعرض «جاهز» أبدًا إلا بعد تحقق فعلي من الكاش عبر الـ Service Worker.
 * إذا كان المتصفح لا يدعم الـ Service Worker (مثل متصفح PS4 القديم)
 * يعرض الحالة الحقيقية «غير مدعوم» ويستمر الموقع أونلاين دون أي كسر. */
(function () {
  'use strict';
  var VERSION = 'v9.1';
  function makePill() {
    var el = document.getElementById('mohandsco-offline-status');
    if (el) { return el; }
    el = document.createElement('div');
    el.id = 'mohandsco-offline-status';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.title = 'حالة التخزين دون اتصال — Mohandsco UI v' + VERSION + ' — اضغط لإعادة الفحص';
    el.style.position = 'fixed';
    el.style.bottom = '12px';
    el.style.right = '12px';
    el.style.zIndex = '9999';
    el.style.fontFamily = "'Cairo', sans-serif";
    el.style.fontSize = '12px';
    el.style.lineHeight = '1.4';
    el.style.padding = '6px 10px';
    el.style.borderRadius = '999px';
    el.style.background = '#0b1e3a';
    el.style.color = '#f2c14e';
    el.style.border = '1px solid rgba(242, 193, 78, 0.55)';
    el.style.boxShadow = '0 4px 16px rgba(0, 0, 0, 0.45)';
    el.style.direction = 'rtl';
    el.style.cursor = 'pointer';
    el.style.userSelect = 'none';
    el.addEventListener('click', function () { setText('أوفلاين: جارٍ الفحص…'); checkCache(); });
    document.body.appendChild(el);
    return el;
  }
  function setText(t) { var el = makePill(); el.textContent = t; return el; }
  function showStatus(s) {
    var done = s.total - s.missing.length;
    var prefix = navigator.onLine ? 'أوفلاين: ' : 'دون اتصال: ';
    if (s.ready) {
      setText(prefix + 'جاهز — ' + done + '/' + s.total);
    } else if (s.missing.length) {
      var el = setText(prefix + 'غير مكتمل — ' + done + '/' + s.total + ' (ناقص ' + s.missing.length + ')');
      el.title = 'ملفات ناقصة: ' + s.missing.join(', ');
    } else {
      setText(prefix + 'جارٍ التخزين…');
    }
  }
  function checkCache() {
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) { return Promise.resolve(null); }
    return new Promise(function (resolve) {
      var done = false;
      var finish = function (s) { if (!done) { done = true; resolve(s || null); } };
      try {
        var ch = new MessageChannel();
        ch.port1.onmessage = function (e) { finish(e.data); };
        navigator.serviceWorker.controller.postMessage({ type: 'MOHANDSCO_CHECK_CACHE' }, [ch.port2]);
        setTimeout(function () { finish(null); }, 5000);
      } catch (e) { finish(null); }
    }).then(function (s) { if (s) { showStatus(s); } return s; });
  }
  function start() {
    makePill();
    if (!('serviceWorker' in navigator)) {
      setText('أوفلاين: غير مدعوم في هذا المتصفح');
      return;
    }
    setText('أوفلاين: جارٍ التخزين…');
    navigator.serviceWorker.register('mohandsco-sw.js', { scope: './' }).then(function (reg) {
      var updateCheck = function () { checkCache(); };
      if (reg.active) { updateCheck(); }
      if (reg.installing) { reg.installing.addEventListener('statechange', updateCheck); }
      if (reg.waiting) { reg.waiting.addEventListener('statechange', updateCheck); }
      return navigator.serviceWorker.ready.then(updateCheck);
    }).catch(function (err) {
      var el = setText('أوفلاين: تعذّر التسجيل');
      el.title = 'تعذّر تسجيل الـ Service Worker: ' + (err && err.name ? err.name : err);
    });
    navigator.serviceWorker.addEventListener('controllerchange', function () { checkCache(); });
    navigator.serviceWorker.addEventListener('message', function (e) {
      if (e.data && e.data.type === 'MOHANDSCO_OFFLINE_STATUS' && e.data.status) { showStatus(e.data.status); }
    });
    window.addEventListener('online', function () { checkCache(); });
    window.addEventListener('offline', function () { checkCache(); });
  }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', start); } else { start(); }
})();
