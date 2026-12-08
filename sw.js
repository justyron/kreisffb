'use strict';
const CACHE = 'ffbmap-shell-v016';
const FILES = ['index.html', 'style.css', 'common.js', 'app.js', 'places.js', 'zones-common.js', 'zones.geojson', 'zones-editor.html', 'zones-editor.js', 'editor.html', 'editor.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'install.js', 'ffb-arrows.js', 'arrows.geojson'].map(f => './' + f);
FILES.unshift('./');
self.addEventListener('install', event => event.waitUntil((async () => { const cache = await caches.open(CACHE); await cache.addAll(FILES.map(f => new Request(new URL(f, self.registration.scope), { cache: 'reload' }))); await self.skipWaiting(); })()));
self.addEventListener('activate', event => event.waitUntil((async () => { for (const key of await caches.keys())
    if (key.startsWith('ffbmap-shell-') && key !== CACHE)
        await caches.delete(key); await self.clients.claim(); })()));
self.addEventListener('fetch', event => {
    const url = new URL(event.request.url), scope = new URL(self.registration.scope);
    if (event.request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname))
        return;
    event.respondWith((async () => { const cache = await caches.open(CACHE); try {
        const response = await fetch(event.request, { cache: 'no-cache' });
        if (response.ok) {
            try {
                await cache.put(event.request, response.clone());
            }
            catch { }
        }
        if (response.status >= 500) {
            const cached = await cache.match(event.request);
            if (cached)
                return cached;
        }
        return response;
    }
    catch {
        return (await cache.match(event.request)) || Response.error();
    } })());
});
