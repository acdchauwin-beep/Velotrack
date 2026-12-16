// VeloTrack — service worker
// Les fichiers de l'application sont toujours redemandés au serveur quand il y a du réseau :
// une mise à jour sur GitHub s'affiche donc sans rien changer ici.
const CACHE = 'velotrack-v3';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
const CDN_HOSTS = ['cdn.tailwindcss.com', 'unpkg.com', 'cdnjs.cloudflare.com', 'cdn.jsdelivr.net'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Cible de partage (« Partager vers VeloTrack ») : le fichier reçu est mis de côté dans le cache « velotrack-share »,
// puis la page s'ouvre avec ?shared=1 et le lit (voir consumeSharedFiles dans index.html).
async function handleShareTarget(req) {
  try {
    const form = await req.formData();
    const files = form.getAll('gpxfiles').filter((f) => f && typeof f !== 'string');
    const cache = await caches.open('velotrack-share');
    for (const k of await cache.keys()) await cache.delete(k);
    let i = 0;
    for (const f of files) {
      const key = new URL('./shared/' + (i++) + '/' + encodeURIComponent(f.name || 'fichier.gpx'), self.registration.scope).href;
      await cache.put(new Request(key), new Response(f, { headers: { 'Content-Type': f.type || 'application/octet-stream' } }));
    }
  } catch (e) { /* on ouvre quand même l'application */ }
  return Response.redirect(new URL('./?shared=1', self.registration.scope).href, 303);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method === 'POST' && url.origin === self.location.origin && url.pathname.endsWith('/share-target')) {
    event.respondWith(handleShareTarget(req));
    return;
  }
  if (req.method !== 'GET') return;

  // Pages et fichiers de l'application : réseau d'abord (mises à jour visibles), cache en secours hors ligne
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  // Bibliothèques externes (Leaflet, Tailwind, etc.) : cache d'abord, mise à jour en arrière-plan
  if (CDN_HOSTS.includes(url.hostname)) {
    event.respondWith(
      caches.match(req).then((hit) => {
        const network = fetch(req)
          .then((res) => {
            if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
            return res;
          })
          .catch(() => hit);
        return hit || network;
      })
    );
  }
  // Tout le reste (tuiles de carte, Valhalla, météo…) : géré normalement par le navigateur, jamais mis en cache ici
});
