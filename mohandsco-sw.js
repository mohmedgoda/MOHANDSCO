/* MOHANDSCO — Phase B: Offline Service Worker (UI + audio only)
 * نطاق العمل: واجهة Mohandsco والصوت فقط. لا يمس ملفات المحركات
 * (cache.manifest) ولا يتدخل في آلياتها إطلاقًا.
 * إصدار الكاش مرتبط بإصدار الموقع: عند أي تحديث للواجهة غيّر
 * CACHE_NAME إلى إصدار جديد، وسيحتفظ النظام بالنسخة القديمة
 * الجيدة إذا فشل تثبيت النسخة الجديدة.
 */
'use strict';
var VERSION = 'v9.4';
var CACHE_NAME = 'mohandsco-ui-v9.4';
var CACHE_PREFIX = 'mohandsco-ui-';
/* قائمة موارد الواجهة والصوت — تم التحقق منها مقابل الكود عند 1a6ec41.
 * './' هو طلب التنقل إلى جذر الموقع، و'./index.html' هو الملف نفسه؛
 * الاثنان يُخزَّنان لأن المتصفح يطلبهما بعنوانين مختلفين. */
var UI_URLS = [
  './',
  './index.html',
  './source-menu.html',
  './mohandsco/style.css',
  './mohandsco/landing.css',
  './mohandsco/theme.css',
  './mohandsco/device.js',
  './mohandsco/landing.js',
  './mohandsco/quran-intro.js',
  './mohandsco/identity.js',
  './mohandsco/offline.js',
    './mohandsco/perf.js',
  './style.css',
  './mohandsco/assets/brand.png',
  './mohandsco/assets/gamer.png',
  './mohandsco/assets/console.png',
  './mohandsco/assets/atmosphere.jpg',
  './mohandsco/assets/Cairo-400.woff',
  './mohandsco/assets/Cairo-700.woff',
  './mohandsco/audio/ayah-33-56-alafasy.mp3',
  './mohandsco/audio/ayah-33-56-alafasy-reference.mp3',
  './btc.jpg',
  './eth.jpg'
];
/* الملفات الأساسية: بدونها لا تكون الصفحة صالحة دون اتصال. */
var CORE_URLS = [
  './index.html',
  './mohandsco/style.css',
  './mohandsco/landing.css',
  './mohandsco/theme.css',
  './mohandsco/device.js',
  './mohandsco/landing.js',
  './mohandsco/quran-intro.js',
  './mohandsco/identity.js',
  './mohandsco/offline.js'
];
function scopeUrl(u) { return new URL(u, self.registration.scope); }
function cachedPaths() {
  var s = {};
  UI_URLS.forEach(function (u) { s[scopeUrl(u).pathname] = u; });
  return s;
}
function broadcast(status) {
  return self.clients.matchAll({ includeUncontrolled: true }).then(function (cs) {
    cs.forEach(function (c) { try { c.postMessage({ type: 'MOHANDSCO_OFFLINE_STATUS', status: status }); } catch (e) {} });
  });
}
async function checkCache() {
  var cache = await caches.open(CACHE_NAME);
  var cached = [], missing = [];
  for (var i = 0; i < UI_URLS.length; i++) {
    var m = await cache.match(scopeUrl(UI_URLS[i]), { ignoreSearch: true });
    if (m) { cached.push(UI_URLS[i]); } else { missing.push(UI_URLS[i]); }
  }
  return { version: VERSION, cacheName: CACHE_NAME, total: UI_URLS.length, cached: cached, missing: missing, ready: missing.length === 0 };
}
/* التثبيت: ملفًا ملفًا. فشل ملف واحد لا يوقف التثبيت ولا يكسر الموقع.
 * إذا لم يُخزَّن أي ملف أساسي، يُلغى التثبيت (برمي خطأ) فتبقى
 * النسخة القديمة الجيدة هي المسيطرة. التخزين الممتلئ يُسجَّل
 * كملف فاشل (QuotaExceededError) ولا يوقف باقي الملفات. */
self.addEventListener('install', function (event) {
  event.waitUntil((async function () {
    var cache = await caches.open(CACHE_NAME);
    var failed = [], cachedCount = 0, coreCached = 0;
    for (var i = 0; i < UI_URLS.length; i++) {
      var u = UI_URLS[i];
      try {
        var res = await fetch(scopeUrl(u), { cache: 'reload' });
        if (!res || !res.ok) { failed.push(u + ' (HTTP ' + (res ? res.status : 'no-response') + ')'); continue; }
        try { await cache.put(scopeUrl(u), res); cachedCount++; if (CORE_URLS.indexOf(u) !== -1) { coreCached++; } }
        catch (e) { failed.push(u + ' (put: ' + (e && e.name ? e.name : e) + ')'); }
      } catch (e) { failed.push(u + ' (' + (e && e.name ? e.name : e) + ')'); }
    }
    if (coreCached === 0) {
      await caches.delete(CACHE_NAME);
      throw new Error('Mohandsco offline install aborted: no core UI file could be cached; previous version kept. Failed: ' + failed.join('; '));
    }
    var status = await checkCache();
    status.failed = failed;
    await broadcast(status);
    /* التفعيل الفوري فقط عندما تكون الملفات الأساسية كلها مخزنة،
     * حتى لا تستبدل نسخة جزئية نسخة قديمة كاملة دون داعٍ. */
    if (coreCached === CORE_URLS.length) { await self.skipWaiting(); }
  })());
});
/* التفعيل: احذف فقط كاشات Mohandsco UI القديمة (نفس البادئة).
 * لا تحذف أبدًا كاشات مشاريع أخرى على نفس الأصل. */
self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    var keys = await caches.keys();
    for (var i = 0; i < keys.length; i++) {
      if (keys[i].indexOf(CACHE_PREFIX) === 0 && keys[i] !== CACHE_NAME) {
        try { await caches.delete(keys[i]); } catch (e) {}
      }
    }
    await self.clients.claim();
    await broadcast(await checkCache());
  })());
});
/* الرد على طلبات المدى (Range) للصوت، لأن مشغل الصوت يطلب أجزاءً.
 * بدون هذا يفشل التشغيل من الكاش في بعض المتصفحات. */
async function rangeResponse(cached, rangeHeader) {
  var buf = await cached.arrayBuffer();
  var m = /bytes=(\d*)-(\d*)/.exec(rangeHeader || '');
  if (!m) { return cached; }
  var start = m[1] === '' ? 0 : parseInt(m[1], 10);
  var end = m[2] === '' ? buf.byteLength - 1 : parseInt(m[2], 10);
  if (isNaN(start) || isNaN(end) || start > end || end >= buf.byteLength) {
    return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + buf.byteLength } });
  }
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': cached.headers.get('Content-Type') || 'audio/mpeg',
      'Content-Range': 'bytes ' + start + '-' + end + '/' + buf.byteLength,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes'
    }
  });
}
self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') { return; }
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) { return; }
  var paths = cachedPaths();
  var rel = paths[url.pathname];
  if (!rel) {
    /* ليس من موارد الواجهة: لا نعترضه إطلاقًا (محركات/حمولات
     * وملفات أخرى تعمل كما كانت دون أي تدخل). */
    return;
  }
  if (req.mode === 'navigate') {
    event.respondWith((async function () {
      try {
        var net = await fetch(req);
        if (net && net.ok) {
          var c = await caches.open(CACHE_NAME);
          try { await c.put(scopeUrl(rel), net.clone()); } catch (e) {}
        }
        return net;
      } catch (e) {
        var hit = await caches.match(scopeUrl(rel), { ignoreSearch: true });
        if (hit) { return hit; }
        var index = await caches.match(scopeUrl('./index.html'), { ignoreSearch: true });
        return index || new Response('Mohandsco is offline and this page is not cached yet.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }
    })());
    return;
  }
  event.respondWith((async function () {
    var cache = await caches.open(CACHE_NAME);
    var hit = await cache.match(scopeUrl(rel), { ignoreSearch: true });
    if (hit) {
      if (req.headers.get('Range')) { return rangeResponse(hit, req.headers.get('Range')); }
      return hit;
    }
    try {
      var net2 = await fetch(req);
      if (net2 && net2.ok) { try { await cache.put(scopeUrl(rel), net2.clone()); } catch (e) {} }
      return net2;
    } catch (e) {
      return new Response('', { status: 504, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  })());
});
self.addEventListener('message', function (event) {
  var data = event.data || {};
  if (data.type === 'MOHANDSCO_CHECK_CACHE') {
    var port = event.ports && event.ports[0];
    checkCache().then(function (s) { if (port) { port.postMessage(s); } });
  } else if (data.type === 'MOHANDSCO_SKIP_WAITING') {
    self.skipWaiting();
  }
});
