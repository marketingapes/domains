/* Which Club: keeps the picker working where the course has no signal.
   Network first, so a new version shows as soon as there is signal; the saved copy is only the fallback.
   Same-origin files only: tags and shop links are never stored. */
var CACHE = 'which-club-v1';
var FILES = ['/which-club/', '/which-club/engine.js', '/which-club/app.js', '/which-club/app.css', '/which-club/app.webmanifest', '/assets/v4.css',
  '/assets/ee-click.js?v=1', '/assets/fonts/archivo-latin.woff2', '/assets/fonts/archivo-italic-latin.woff2', '/images/brand/logo-v4-light.svg'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('which-club-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  var key = e.request.mode === 'navigate' ? '/which-club/' : e.request;
  e.respondWith(new Promise(function (resolve, reject) {
    var settled = false;
    function saved() { return caches.match(key); }
    // One bar of signal is worse than none: after 3 seconds use the saved copy if there is one.
    var t = setTimeout(function () { saved().then(function (r) { if (r && !settled) { settled = true; resolve(r); } }); }, 3000);
    fetch(e.request).then(function (r) {
      clearTimeout(t);
      if (r.ok && r.type === 'basic') { var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(key, copy); }); }
      if (!settled) { settled = true; resolve(r); }
    }).catch(function (err) {
      clearTimeout(t);
      saved().then(function (r) { if (settled) return; settled = true; if (r) resolve(r); else reject(err); });
    });
  }));
});
