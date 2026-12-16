import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
export async function testInfrastructure(root,config,files) {
    const read=p=>readFile(join(root,p),'utf8'), check=(v,m)=>{if(!v)throw Error(m);};
    const context={URL};context.window=context;
    runInNewContext(await read('core/content-schema.js'),context);runInNewContext(await read('core/design-data.js'),context);
    const schema=context.FFBContentSchema, original=schema.validate(context.FFBPortalData,files);
    const changed=JSON.parse(JSON.stringify(original));changed.CONTENT.district.push([['Тест','Test','Test'],['Опис','Description','Beschreibung'],'https://example.test/']);
    const source=schema.source(changed,files), reloaded={};reloaded.window=reloaded;runInNewContext(source,reloaded);
    check(JSON.stringify(schema.validate(reloaded.FFBPortalData,files))===JSON.stringify(changed),'content export round-trip');
    for(const bad of ['javascript:alert(1)','//example.test','editor.html','https://user:pass@example.test']){
        changed.CONTENT.district.at(-1)[2]=bad;let rejected=false;try{schema.validate(changed,files);}catch{rejected=true;}check(rejected,'reject unsafe content URL '+bad);
    }
    const unequal=JSON.parse(JSON.stringify(original));unequal.I18N.en.tips.pop();let rejected=false;try{schema.validate(unequal,files);}catch{rejected=true;}check(rejected,'align tip translations');
    const store=new Map(), storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
    const win={addEventListener(){}};
    new Function('window','FFBConfig','localStorage','alert','confirm','BroadcastChannel',await read('core/storage.js'))(win,config,storage,()=>{},()=>false,undefined);
    const drafts=win.FFBStorage, validate=v=>schema.validate(v,files);
    const first=drafts.editor('content',validate), second=drafts.editor('content',validate);
    first.open(original);second.open(original);
    const next=JSON.parse(JSON.stringify(original));next.I18N.uk.tips[0]+='!';
    first.save(next);check(drafts.inspect('content',original,validate).state==='current','save content draft');
    rejected=false;try{second.save(original);}catch{rejected=true;}check(rejected,'conflicting content draft rejected');
    const saved=storage.getItem(config.contentDraft);
    drafts.restoreAll({places:[],zones:{},arrows:{},presets:{}});
    check(storage.getItem(config.contentDraft)===saved,'old map backup cannot overwrite content draft');
    check(!('arrows' in config.drafts) && !store.has('ffb-arrows-draft-v1'),'legacy arrow backup ignored');
    check(!files.some(p=>/ffb-arrows|arrows\.geojson/.test(p)),'arrow assets excluded');
    for (const p of ['map.html','editor.html','admin.html','core/navigation.js','editors/studio.js','core/data-utils.js']) check(!/ffb-arrows|arrow-editor|ffbArrowPanel|validateArrows|arrows\.geojson|d\.arrows/.test(await read(p)),'no live arrow references in '+p);
    const handlers={}, changes=[], doc={documentElement:{dataset:{}}};
    const browser={matchMedia:()=>({matches:false,addEventListener(){}}),addEventListener(k,f){handlers[k]=f;},FFBPlatform:{language:()=>'uk',telegram:false}};
    new Function('window','document','navigator','localStorage','FFBConfig',await read('core/runtime.js'))(browser,doc,{userAgent:'Mozilla iPhone',standalone:false},{getItem:()=>null},config);
    const runtime=browser.FFBRuntime;runtime.onInstallChange(reason=>changes.push(reason));
    let help=0,prompted=0,prevented=0;
    await runtime.requestInstall(()=>help++);check(help===1&&runtime.device()==='ios','manual install fallback');
    handlers.beforeinstallprompt({preventDefault(){prevented++;},prompt(){prompted++;},userChoice:Promise.resolve({outcome:'accepted'})});
    await runtime.requestInstall(()=>help++);check(prompted===1&&prevented===1,'native prompt shared');
    handlers.appinstalled();await runtime.requestInstall(()=>help++);check(!runtime.canInstall()&&help===1&&changes.includes('installed'),'hide install after confirmation');
    check(runtime.navigation(false).join(',')==='home,map,guide,communities,about'&&runtime.navigation(true).join(',')==='home,map,guide,communities,more','shared navigation order');
    console.log('Infrastructure: content schema, safe links, separate drafts, shared install state and navigation OK.');
}
