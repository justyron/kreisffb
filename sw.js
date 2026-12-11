'use strict';
importScripts('./core/config.js');
const CACHE = 'ffbmap-shell-v' + FFBConfig.version.replace(/\./g, '') + '-portal2';
const FILES = ["map.html", "guide.html", "install.html", "assets/css/portal.css", "core/communities.js", "documents.html", "camp.html", "district.html", "integration.html", "about.html", "assets/css/site.css", "core/site.js", "admin.html", "assets/css/style.css", "assets/pwa/apple-touch-icon.png", "assets/pwa/icon-192.png", "assets/pwa/icon-512.png", "assets/pwa/icon-maskable-512.png", "core/app.js", "core/bootstrap.js", "core/common.js", "core/config.js", "core/storage.js", "core/navigation.js", "core/data-utils.js", "core/ffb-arrows.js", "core/install.js", "core/platform.js", "core/i18n.js", "core/marker-renderer.js", "core/zones-common.js", "data/arrows.geojson", "data/categories.json", "data/symbols.json", "data/places.js", "data/presets.json", "data/zones.geojson", "editor.html", "editors/editor.js", "editors/marker-controls.js", "editors/presets-editor.js", "editors/studio.js", "editors/zones-editor.js", "index.html", "manifest.webmanifest", "presets-editor.html", "zones-editor.html"].map(f => './' + f);
FILES.unshift('./');
self.addEventListener('install', event => event.waitUntil((async () => { const cache = await caches.open(CACHE); await cache.addAll(FILES.map(f => new Request(new URL(f, self.registration.scope), { cache: 'reload' }))); await self.skipWaiting(); })()));
self.addEventListener('activate', event => event.waitUntil((async () => {
    for (const key of await caches.keys())
        if (key.startsWith('ffbmap-shell-') && key !== CACHE)
            await caches.delete(key);
    await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
    const url = new URL(event.request.url), scope = new URL(self.registration.scope);
    if (event.request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname))
        return;
    event.respondWith((async () => {
        const cache = await caches.open(CACHE);
        try {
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
        }
    })());
});
