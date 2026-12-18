import { webcrypto } from 'node:crypto';

// Execute the generated production worker against the actual in-memory build bytes.
// No external requests or service-worker browser installation are required for these checks.
export async function verifyRelease(source, resources, config, fingerprint) {
    const assert=(condition,message)=>{if(!condition)throw Error('Release test: '+message);};
    const origin='https://release.example/', cacheName='ffbmap-shell-'+fingerprint;
    const stores=new Map(), requests=[];
    let corrupted=false;
    const keyOf=k=>typeof k==='string'?k:k.url;
    const caches={
        async keys(){return [...stores.keys()];},
        async delete(name){return stores.delete(name);},
        async open(name){
            if(!stores.has(name))stores.set(name,new Map());
            const store=stores.get(name);
            return {
                async match(key){return store.get(keyOf(key))?.clone();},
                async put(key,value){store.set(keyOf(key),value.clone());}
            };
        }
    };
    async function network(request){
        const url=new URL(keyOf(request)), path=url.pathname.slice(1);
        requests.push(path);
        if(corrupted)return new Response('different deployment',{status:200});
        return resources.has(path)?new Response(resources.get(path),{status:200}):new Response('missing',{status:404});
    }
    function worker(code){
        const handlers={};
        const self={registration:{scope:origin},crypto:webcrypto,clients:{claim(){throw Error('unexpected claim');}},skipWaiting(){throw Error('unexpected skipWaiting');},addEventListener(k,f){handlers[k]=f;}};
        new Function('self','caches','fetch','URL','Request','Response','importScripts',code)(self,caches,network,URL,Request,Response,()=>{throw Error('production worker must be self-contained');});
        return {
            async event(name){let promise;handlers[name]({waitUntil(p){promise=p;}});return promise;},
            async get(path,mode='cors'){let result;handlers.fetch({request:{url:new URL(path,origin).href,method:'GET',mode},respondWith(p){result=p;}});return result;}
        };
    }
    const hero='assets/design/hero.webp';
    const heroKey=origin+hero+'?v='+config.artworkVersion;
    const old=await caches.open('ffbmap-shell-older');
    await old.put(heroKey,new Response(resources.get(hero)));
    await caches.open('unrelated');
    const active=worker(source);
    await active.event('install');
    assert(stores.get(cacheName).size===resources.size-4,'complete snapshot (excluding worker and three deployment metadata files)');
    assert(!requests.includes(hero),'reuse verified artwork');
    await active.event('activate');
    assert(!stores.has('ffbmap-shell-older')&&stores.has('unrelated'),'activation cleanup');
    corrupted=true;
    const count=requests.length;
    for(const path of ['./','guide','guide.html','sprint','sprint/','sprint/index.html?theme=documents','sprint/game.js','core/config.js',hero+'?v='+config.artworkVersion]){
        const response=await active.get(path,path.startsWith('core/')||path.startsWith('assets/')?'cors':'navigate');
        assert(response?.ok,'snapshot response '+path);
    }
    assert(requests.length===count,'no mixed release network fetches for cached files');
    assert(await active.get('https://outside.example/tile.png')===undefined,'external request bypass');
    const configKey=origin+'core/config.js';
    stores.get(cacheName).delete(configKey);
    const failed=await active.get('core/config.js');
    assert(failed.type==='error'&&!stores.get(cacheName).has(configKey),'reject mismatched replacement after eviction');
    corrupted=false;
    assert((await active.get('core/config.js')).ok&&stores.get(cacheName).has(configKey),'recover exact bytes after eviction');
    corrupted=true;
    const next=worker(source.replace("const BUILD = '"+fingerprint+"'","const BUILD = 'test-mismatch'"));
    let rejected=false;try{await next.event('install');}catch{rejected=true;}
    assert(rejected&&stores.has(cacheName)&&!stores.has('ffbmap-shell-test-mismatch'),'failed update leaves active release intact');
    console.log('Release worker: complete verified snapshot, artwork reuse, isolated navigation, exact recovery and failed update retention OK.');
}
