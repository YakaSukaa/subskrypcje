/*
 * Service worker: aplikacja działa offline i da się ją „zainstalować” na telefonie.
 * Strategia „najpierw sieć” — po każdej aktualizacji w repo od razu widać nową wersję.
 * cache: 'no-cache' omija pamięć podręczną przeglądarki (GitHub Pages: max-age=600),
 * żeby nie mieszać nowego CSS ze starym JS. Przy każdym wydaniu podbij CACHE
 * i parametr ?v= w index.html.
 * Zapytania do GitHuba i NBP nie są przechwytywane.
 */
const CACHE = 'subskrypcje-v7';
const ASSETS = [
  './', './index.html', './css/style.css', './js/core.js', './js/sync.js', './js/app.js',
  './icon.svg', './manifest.webmanifest', './icons/icon-192.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request.url, { cache: 'no-cache' })
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true })
        .then((r) => r || (e.request.mode === 'navigate' ? caches.match('./index.html') : null))
        .then((r) => r || Response.error())),
  );
});
