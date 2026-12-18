'use strict';
importScripts('./core/config.js', './core/public-files.js');
// Production build embeds its own configuration, manifest and exact file digests.
const BUILD = '__FFB_BUILD_HASH__';
const EXPECTED = null; // replaced only in dist/sw.js
const CACHE = 'ffbmap-shell-' + (BUILD.startsWith('__') ? 'local-' + FFBConfig.version : BUILD);
const scope = new URL(self.registration.scope);
const files = FFBPublicFiles.filter(path=>path !== 'sw.js');
const allowed = new Map(files.map(path=>[new URL(path,scope).pathname,path]));
const isDesign = path => path.startsWith('assets/design/');
function keyFor(path) {
    const url = new URL(path,scope);
    if (isDesign(path)) url.searchParams.set('v',FFBConfig.artworkVersion || FFBConfig.version);
    return url.href;
}
async function verified(response,path) {
    if (!response?.ok) return false;
    if (!EXPECTED) return true; // local source preview, not production
    const bytes=await response.clone().arrayBuffer();
    const digest=await self.crypto.subtle.digest('SHA-256',bytes);
    const hex=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
    return hex===EXPECTED[path];
}
async function download(path) {
    const response=await fetch(new Request(keyFor(path),{cache:isDesign(path)?'default':'reload'}));
    if (!await verified(response,path)) throw Error('Release resource mismatch: '+path);
    return response;
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    try {
        const previous=(await caches.keys()).filter(name=>name.startsWith('ffbmap-shell-')&&name!==CACHE);
        // Keep a bounded queue. Unchanged illustrations are reused only after verification.
        for(let i=0;i<files.length;i+=6) {
            await Promise.all(files.slice(i,i+6).map(async path=>{
                const key=keyFor(path);
                const existing=await cache.match(key);
                if (await verified(existing,path)) return;
                if(isDesign(path)) for(const name of previous) {
                    const hit=await (await caches.open(name)).match(key);
                    if(await verified(hit,path)) {await cache.put(key,hit);return;}
                }
                await cache.put(key,await download(path));
            }));
        }
    } catch(error) {
        await caches.delete(CACHE);
        throw error;
    }
    // Intentionally do not skipWaiting: an open page keeps its complete previous release.
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
    for(const name of await caches.keys()) if(name.startsWith('ffbmap-shell-')&&name!==CACHE) await caches.delete(name);
    // Do not claim uncontrolled pages half-way through their first load.
})()));
self.addEventListener('fetch',event=>{
    const request=event.request,url=new URL(request.url);
    if(request.method!=='GET'||url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
    let pathname=url.pathname;
    if(pathname===scope.pathname)pathname=new URL('index.html',scope).pathname;
    if(!allowed.has(pathname)&&pathname.endsWith('/'))pathname=pathname.slice(0,-1);
    if(!allowed.has(pathname)&&allowed.has(pathname+'/index.html'))pathname+='/index.html';
    if(!allowed.has(pathname)&&allowed.has(pathname+'.html'))pathname+='.html';
    const path=allowed.get(pathname);
    if(!path)return;
    if(isDesign(path)&&url.searchParams.has('v')&&url.searchParams.get('v')!==(FFBConfig.artworkVersion||FFBConfig.version))return;
    event.respondWith((async()=>{
        const cache=await caches.open(CACHE);
        let response=await cache.match(keyFor(path));
        if(!response) {
            // Recover an evicted entry only if it still belongs to this release.
            try {response=await download(path);await cache.put(keyFor(path),response.clone());}
            catch {return Response.error();}
        }
        if(response.redirected&&request.mode==='navigate')
            return new Response(response.body,{status:response.status,statusText:response.statusText,headers:response.headers});
        return response;
    })());
});
