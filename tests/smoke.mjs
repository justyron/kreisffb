import { readFile } from 'node:fs/promises';
import { testInfrastructure } from './infrastructure.mjs';
import { testSprint } from './sprint.mjs';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const read = path => readFile(join(root,path),'utf8');

function testPortal(config, runtime, data, app) {
  const check=(v,m)=>{if(!v)throw Error(m)};
  let count=0;
  for(const [mode,standalone,ios,telegram] of [["browser",false,false,false],["PWA",true,false,false],["iOS",false,true,false],["Telegram",false,false,true]])
  for(const language of ["uk","en","de"])
  for(const page of ["home","guide","camp","district","documents","integration","heroes","communities","more"]){
    const nodes={};const node=s=>nodes[s]??(nodes[s]={innerHTML:"",textContent:"",dataset:{},setAttribute(){},classList:{toggle(){}}});
    const document={querySelector:node,querySelectorAll:()=>[],documentElement:{dataset:{}},body:{dataset:{page:["heroes","communities","more"].includes(page)?"home":page},classList:{toggle(){}}},addEventListener(){}};
    const window={matchMedia:()=>({matches:standalone,addEventListener(){}}),addEventListener(){},scrollTo(){},FFBPlatformReady:Promise.resolve(),FFBPlatform:{telegram,language:()=>language}};
    const location={hash:["heroes","communities","more"].includes(page)?"#"+page:"",protocol:"https:"};
    new Function("window","document","navigator","location","localStorage","innerWidth","FFBConfig",runtime+"\n"+data+"\n"+app)(window,document,{standalone:ios},location,{getItem:()=>language},390,config);
    const html=node("#content").innerHTML;
    check(html&&!html.includes("undefined")&&document.documentElement.lang===language,"render "+[mode,language,page]);
    check(document.documentElement.dataset.ffbStandalone===String(standalone||ios),"standalone "+mode);
    check(!["home","more"].includes(page)||html.includes('data-action="install"')===(mode==="browser"),"installation "+[mode,language,page]);
    check(page!=="home"||html.includes("hero.webp?v="+config.artworkVersion)&&html.includes('href="map.html"'),"home");
    if(["home","guide","camp","district","documents","integration"].includes(page))check(html.includes("sprint/index.html?theme="),"sprint entry "+page);
    if(page==="home") {
      const products=[...html.matchAll(/<article class="product (map|guide)">([\s\S]*?)<\/article>/g)];
      check(products.length===2,"two product cards");
      for(const [,kind,body] of products) {
        const portrait=kind==="map"?"mandryk":"tip";
        check(body.includes('class="product-copy"><h2>')&&body.includes(portrait+".webp?v="+config.artworkVersion)&&body.includes('class="product-copy"')&&body.includes('class="cta"'),"integrated mascot card "+kind);
      }
    }
    check(page!=="more"||html.includes("privacy.html")&&html.includes("about.html")&&html.includes("#heroes"),"more");
    count++;
  }
  return count;
}

async function testWorker(source,cfg,files,URL,Request,Response){
  const check=(v,m)=>{if(!v)throw Error(m)};
  const origin="https://example.test/";
  const handlers={}; const requests=[];const stores=new Map();
  let offline=false,claimed=false,skipped=false;
  const keyOf=k=>typeof k==="string"?k:k.url;
  async function network(req){
    const key=keyOf(req);requests.push(key);
    if(offline)throw Error("offline");
    return new Response("network:"+key,{status:200});
  }
  const caches={
    async keys(){return [...stores.keys()]},
    async delete(name){return stores.delete(name)},
    async open(name){
      if(!stores.has(name))stores.set(name,new Map());
      const store=stores.get(name);
      return {
        async match(key){return store.get(keyOf(key))?.clone()},
        async put(key,value){store.set(keyOf(key),value.clone())},
        async addAll(items){for(const item of items){const value=await network(item);if(!value.ok)throw Error("network");store.set(keyOf(item),value.clone())}}
      };
    }
  };
  const old=await caches.open("ffbmap-shell-old");
  const hero=origin+"assets/design/hero.webp?v="+cfg.artworkVersion;
  await old.put(hero,new Response("reused artwork"));
  await caches.open("unrelated");
  const self={registration:{scope:origin},clients:{async claim(){claimed=true}},async skipWaiting(){skipped=true},addEventListener(k,f){handlers[k]=f}};
  new Function("self","caches","fetch","URL","Request","Response","importScripts","FFBConfig","FFBPublicFiles",source)(self,caches,network,URL,Request,Response,()=>{},cfg,files);
  async function lifecycle(name){
    let work;handlers[name]({waitUntil(p){work=p}});await work;
  }
  async function request(url,mode="cors"){
    const pending=[];let result;
    handlers.fetch({request:{url,method:"GET",mode},waitUntil(p){pending.push(p)},respondWith(p){result=p}});
    if(!result)return undefined;
    const value=await result;await Promise.all(pending);return value;
  }
  await lifecycle("install");check(!skipped,"worker must wait for open clients");
  check(!requests.includes(hero),"unchanged hero must be reused");
  await lifecycle("activate");check(!claimed&&!stores.has("ffbmap-shell-old")&&stores.has("unrelated"),"activation cleanup without claiming old pages");
  let count=requests.length;
  check(await (await request(hero)).text()==="reused artwork"&&requests.length===count,"artwork cache first");
  check(await request(origin+"assets/design/hero.webp?v=wrong")===undefined,"wrong artwork version must bypass");
  check(await request("https://external.test/tile.png")===undefined,"external tile request must bypass");
  const page=origin+"guide.html";
  check((await request(page,"navigate")).ok&&requests.length===count,"navigation pinned to release");
  offline=true;
  check((await request(page,"navigate")).ok,"offline navigation fallback");
  check((await request(origin+"guide","navigate")).ok,"offline clean URL fallback");
  for(const path of ["sprint","sprint/","sprint/index.html?theme=documents","sprint/game.js","sprint/words.js","sprint/style.css"])check((await request(origin+path,"navigate")).ok,"sprint offline "+path);
  return 14;
}

function testLanguage(config,source){
  const window={matchMedia:()=>({matches:false,addEventListener(){}}),FFBPlatform:{language:()=>"de"}};
  const document={documentElement:{dataset:{}}},navigator={};
  const localStorage={getItem(){throw Error("blocked")},setItem(){throw Error("blocked")}};
  new Function("window","document","navigator","localStorage","FFBConfig",source)(window,document,navigator,localStorage,config);
  const runtime=window.FFBRuntime;
  if(runtime.language()!=="de"||!runtime.saveLanguage("en")||runtime.language()!=="en"||runtime.saveLanguage("xx")||runtime.language()!=="en")throw Error("language selection with blocked storage");
  return 4;
}

function testInitialView(config,common,zones){
  let count=0;
  for(const [width,height,compact] of [[390,720,true],[1200,400,true],[1200,800,false]]){
    const events=[];
    const map={getSize:()=>({x:width,y:height}),setView(center,zoom){events.push(["view",center,zoom]);return this},fitBounds(bounds){events.push(["bounds",bounds]);return this}};
    const tileLayer=(url,options)=>({addTo(target){if(target!==map)throw Error("wrong map");events.push(["tiles",url]);return this}});
    tileLayer.wms=tileLayer;
    const L={map:()=>map,tileLayer};
    const window={FFBCategories:{}};
    const document={querySelectorAll:()=>[],title:"FFBMap"};
    new Function("window","document","FFBConfig","L",common+"\n"+zones)(window,document,config,L);
    window.FFB.makeMap({compactAttribution:true,initialView:window.FFBZones.openView});
    if(events.length!==3||events[0][0]!=="view"||events[0][2]!== (compact?config.compactZoom:config.regionalZoom)||events.slice(1).some(e=>e[0]!=="tiles"))throw Error("extra initial map view "+JSON.stringify(events));
    events.length=0;
    window.FFB.makeMap();
    if(events.length!==3||events[0][0]!=="bounds"||events.slice(1).some(e=>e[0]!=="tiles"))throw Error("editor initial view regression");
    count+=2;
  }
  return count;
}

function testSupport(config,runtime,data,site,app,pages,i18n) {
 const check=(v,m)=>{if(!v)throw Error(m)};
 let count=0;
 for(const [mode,standalone,ios,telegram] of [["browser",false,false,false],["PWA",true,false,false],["iOS",false,true,false],["Telegram",false,false,true]])
 for(const lang of ["uk","en","de"])
 for(const [page,html] of Object.entries(pages)){
  const translated=[...html.matchAll(/data-site-t="([^"]+)"/g)].map(m=>({dataset:{siteT:m[1]},textContent:"fallback"}));
  const privacy=[...html.matchAll(/data-privacy-lang="([^"]+)"/g)].map(m=>({dataset:{privacyLang:m[1]},hidden:false}));
  const install=[...html.matchAll(/\bdata-install-only\b/g)].map(()=>({hidden:false}));
  const unavailable=[...html.matchAll(/\bdata-install-unavailable\b/g)].map(()=>({hidden:true}));
  const nodes={};const node=s=>nodes[s]??(nodes[s]={innerHTML:"",textContent:"",dataset:{},setAttribute(){},classList:{toggle(){}}});
  node("#content").innerHTML=html.match(/<main id="content"[^>]*>([\s\S]*?)<\/main>/)[1];
  const initial=node("#content").innerHTML;
  let click;let saved=lang;
  const document={querySelector:node,querySelectorAll:s=>s==="[data-site-t]"?translated:s==="[data-privacy-lang]"?privacy:s==="[data-install-only]"?install:s==="[data-install-unavailable]"?unavailable:[],documentElement:{dataset:{}},body:{dataset:{page},classList:{toggle(){},contains(){return false}}},addEventListener(k,f){if(k==="click")click=f;}};
  const window={matchMedia:()=>({matches:standalone,addEventListener(){}}),addEventListener(){},scrollTo(){throw Error("support page must not reset anchor")},FFBPlatformReady:Promise.resolve(),FFBPlatform:{telegram,language:()=>lang}};
  new Function("window","document","navigator","location","localStorage","innerWidth","FFBConfig",runtime+"\n"+data+"\n"+site+"\n"+i18n+"\n"+app)(window,document,{standalone:ios},{hash:page==="about"?"#map-sources":"",protocol:"https:"},{getItem:()=>saved,setItem:(k,v)=>{saved=v}},390,config);
  check(node("#content").innerHTML===initial,"support content replaced "+page);
  check(node("#header").innerHTML.includes('class="mast"')&&node("#header").innerHTML.includes("logo.webp?v="+config.artworkVersion)&&node("#header").innerHTML.includes('class="topnav"'),"common shell "+page);
  check(node("#bottom").innerHTML.includes('href="./#more" aria-current="page"'),"active more "+page);
  check(document.documentElement.lang===lang,"language "+page);
  check(translated.every(n=>n.textContent!=="fallback"&&typeof n.textContent==="string"),"translation "+page);
  check(privacy.every(n=>n.hidden===(n.dataset.privacyLang!==lang)),"privacy visibility");
  check(install.every(n=>n.hidden===(mode!=="browser"))&&unavailable.every(n=>n.hidden===(mode==="browser")),"installation visibility");
  const next=lang==="uk"?"en":"uk";click({target:{closest:()=>({dataset:{lang:next}})}});
  check(document.documentElement.lang===next&&saved===next&&node("#content").innerHTML===initial,"language change");
  check(privacy.every(n=>n.hidden===(n.dataset.privacyLang!==next)),"privacy language switch");
  count++;
 }
 return count;
}

function testTerritoryHierarchy(config,source,legacy) {
 const check=(v,m)=>{if(!v)throw Error('Territories: '+m);};
 const w={FFB:{langs:['uk','de','en']}};
 const node=tag=>({tag,children:[],style:{},append(...n){this.children.push(...n);},setAttribute(k,v){this[k]=v;},addEventListener(k,v){this[k]=v;}});
 new Function('window','FFBConfig','FFBData','document','L',source)(w,config,{coordsOK:p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),colorOK:s=>/^#[a-f0-9]{6}$/i.test(s)},{createElement:node},{divIcon:options=>options});
 const Z=w.FFBZones;
 const feature=(id,level,x,y,s)=>({type:'Feature',properties:{id,level,name:{uk:id}},geometry:{type:'Polygon',coordinates:[[[x,y],[x+s,y],[x+s,y+s],[x,y+s],[x,y]]]}});
 const collection=features=>Z.validate({type:'FeatureCollection',features});
 const city=feature('city',1,0,0,10),district=feature('district',2,1,1,6),local=feature('local',3,2,2,2),orphanDistrict=feature('orphanDistrict',2,20,20,6),orphanLocal=feature('orphanLocal',3,30,30,3),skipDistrict=feature('skipDistrict',3,8,8,1);
 const data=collection([city,district,local,orphanDistrict,orphanLocal,skipDistrict]);
 const pts=[{id:'inner',lon:3,lat:3},{id:'districtOnly',lon:6,lat:6},{id:'cityOnly',lon:.5,lat:.5},{id:'outside',lon:40,lat:40},{id:'orphanDistrictPoint',lon:21,lat:21},{id:'orphanLocalPoint',lon:31,lat:31},{id:'skipped',lon:8.5,lat:8.5},{id:'edge',lon:2,lat:3}];
 const H=Z.hierarchy(data,pts);
 const visible=(id,l)=>H.zoneVisible(data.features.find(f=>f.properties.id===id),l);
 const pattern=(id)=>[1,2,3,4].map(l=>+H.pointVisible(id,l)).join('');
 check([10,12,13,14,15,16,17,19].map(Z.levelAtZoom).join('')==='11223344','zoom boundaries');
 check(pattern('inner')==='0001'&&pattern('edge')==='0001','nested point and edge');
 check(pattern('districtOnly')==='0011'&&pattern('cityOnly')==='0111','skip absent child');
 check(pattern('outside')==='1111'&&pattern('orphanDistrictPoint')==='0011'&&pattern('orphanLocalPoint')==='0001','standalone points');
 check(pattern('skipped')==='0001','missing middle level');
 check(visible('city',1)&&!visible('city',2)&&!visible('district',1)&&visible('district',2)&&!visible('district',3),'city/district progression');
 check(!visible('local',2)&&visible('local',3)&&!visible('local',4),'local progression');
 check(visible('orphanDistrict',1)&&visible('orphanDistrict',2)&&visible('orphanLocal',1)&&visible('orphanLocal',2)&&visible('orphanLocal',3),'orphan zones');
 check(!visible('skipDistrict',1)&&visible('skipDistrict',2),'missing intermediate zone');
 check(H.pointZoom('inner')===17&&H.pointZoom('districtOnly')===15&&H.pointZoom('outside')===10,'catalog target');
 check(Z.hierarchy(Z.empty(),pts).pointVisible('inner',1),'empty dataset');
 const old=JSON.parse(legacy);for(const f of old.features)delete f.properties.level;
 check(Z.validate(old).features.every(f=>f.properties.level===2),'legacy migration');
 const bad=feature('bad',4,0,0,1);let rejected=false;try{collection([bad]);}catch{rejected=true;}check(rejected,'invalid level rejected');
 const concave=[[0,0],[4,0],[4,4],[3,4],[3,1],[1,1],[1,4],[0,4],[0,0]], bridging=[[.5,3],[3.5,3],[3.5,.5],[.5,.5],[.5,3]];
 check(!Z.containsRing(concave,bridging),'concave parent does not contain crossing child');
 const near=feature('near',2,9.04,2,1), exact=feature('exact',2,9.05,4,1), below=feature('below',2,9.06,6,1);
 const ring=f=>f.geometry.coordinates[0];
 check(Math.abs(Z.coverageRatio(ring(city),ring(near))-.96)<1e-10,'96% area');
 check(Math.abs(Z.coverageRatio(ring(city),ring(exact))-.95)<1e-10,'95% boundary');
 check(Math.abs(Z.coverageRatio(ring(city),ring(below))-.94)<1e-10,'94% area');
 const H2=Z.hierarchy(collection([city,near,exact,below]));
 check(!H2.zoneVisible(near,1)&&!H2.zoneVisible(exact,1)&&H2.zoneVisible(below,1),'coverage threshold visibility');
 check(H2.zoneVisible(near,2)&&H2.zoneVisible(exact,2),'children visible at own level');
 check(Z.coverageRatio(ring(city),ring(orphanDistrict))===0,'disjoint');
 check(Z.coverageRatio(ring(city),ring(feature('touch',2,10,2,1)))===0,'edge touch is not containment');
 check(Z.coverageRatio(concave,bridging)<.95,'concave overlap not bounding box');
 check(Math.abs(Z.coverageRatio(ring(city).slice().reverse(),ring(near).slice().reverse())-.96)<1e-10,'both winding directions');
 const diamond=[[5,-2],[12,5],[5,12],[-2,5],[5,-2]];
 check(Math.abs(Z.coverageRatio(ring(city),diamond)-82/98)<1e-10,'intersecting sloped edges');
 const actual=Z.validate(JSON.parse(legacy));
 const art=Object.entries(config.territoryArtwork);
 check(art.length===1&&art[0][0]==='f40215ac-9195-4652-acb3-e6da81a1524e','only FFB city artwork configured');
 for(const [id,path] of art){
   const f=actual.features.find(x=>x.properties.id===id);
   check(f&&f.properties.level===1&&Z.artworkFor(f)===path,'city artwork bound to stable id');
   for(const level of [2,3]) check(Z.artworkFor({...f,properties:{...f.properties,level}})==='','non-city never uses artwork even with matching id');
   for(const lang of config.langs){
     let clicks=0;
     const box=Z.label(f,lang,()=>clicks++);
     const [button]=box.children;
     check(box.children.length===1&&button.tag==='button'&&button.children[0].src==='./'+path,'city art URL');
     check(button['aria-label']===Z.name(f,lang)&&button.children[1].textContent==='Fürstenfeldbruck','official city name and localized accessible icon');
     button.click({preventDefault(){},stopPropagation(){}});
     check(clicks===1,'icon drills into territory');
   }
 }
 check(Z.label(orphanDistrict,'uk').children.length===1,'new unillustrated territory keeps text label');
 const realCity=actual.features.find(f=>f.properties.level===1);
 const icon=Z.cityIcon(realCity,'uk',()=>{});
 check([10,11,12].map(Z.cityArtScale).join(',')==='0.6,0.8,1','city artwork shrinks at wider zoom');
 check(Math.abs(Z.cityArtScale(10.5)-0.7)<1e-10&&Math.abs(Z.cityArtScale(11.5)-0.9)<1e-10,'fractional zoom interpolation');
 check(Z.cityArtScale(9)===0.6&&Z.cityArtScale(13)===1,'clamped scale outside city zoom range');
 const cssVars={};
 const scaleMap={getZoom:()=>11,getContainer:()=>({style:{setProperty:(k,v)=>cssVars[k]=v}})};
 Z.updateCityArtScale(scaleMap);
 check(cssVars['--city-art-scale']==='0.8','current zoom applied to map');
 Z.updateCityArtScale(scaleMap,12);
 check(cssVars['--city-art-scale']==='1','animation target zoom applied to map');
 check(icon.className==='zone-city-marker'&&icon.iconSize.join(',')==='180,86'&&icon.iconAnchor.join(',')==='90,43','city uses fixed-size point icon');
 check(Z.style(realCity).fillOpacity===realCity.properties.opacity&&Z.label(realCity,'uk').children[0].children[0].textContent===Z.name(realCity,'uk'),'city editor retains geometry and text');
 check(icon.html.children[0].children[1].textContent==='Fürstenfeldbruck','city marker retains official name');
 const noArt=Z.label(city,'uk',()=>{});
 check(noArt.children[0].children.length===1&&noArt.children[0].children[0].textContent==='city','unillustrated city has name only');
 for(const f of actual.features.filter(f=>f.properties.level!==1)) {
   check(Z.artworkFor(f)==='','district/local area has no artwork');
   check(Z.style(f).fillOpacity===f.properties.opacity,'district/local area styles unchanged');
   for(const lang of config.langs) {
     const box=Z.label(f,lang,()=>{});
     check(box.children.length===1&&box.children[0].children[0].textContent===Z.name(f,lang),'district/local area text only in '+lang);
   }
 }
 return 24+1+art.length*12+10+actual.features.filter(f=>f.properties.level!==1).length*5;
}


function testTerritoryLabelPriority(config,source) {
 const check=(v,m)=>{if(!v)throw Error('Territory labels: '+m);};
 const w={FFB:{langs:['uk','de','en']}};
 let next=null;
 new Function('window','FFBConfig','FFBData','requestAnimationFrame','cancelAnimationFrame',source)(w,config,{},fn=>{next=fn;return 1;},()=>{});
 const Z=w.FFBZones;
 const rect=(x,y,width,height)=>({left:x,top:y,right:x+width,bottom:y+height,width,height});
 function layer(x,y,tw,th,span,city=false) {
   const el={style:{visibility:city?'visible':''},classList:{contains:k=>city&&k==='zone-city-marker'},querySelector:()=>null,getBoundingClientRect:()=>rect(x,y,tw,th)};
   const tip={getElement:()=>el,update(){}};
   return {el,getElement:()=>city?el:null,getTooltip:()=>city?null:tip,getBounds:()=>({getNorthEast:()=>({x:span,y:span}),getSouthWest:()=>({x:0,y:0})})};
 }
 let zoom=10;
 const city=layer(20,100,150,90,20,true),camp=layer(200,100,170,24,80),small=layer(400,100,110,24,20),collision=layer(25,105,90,24,100);
 const map={on(){},getZoom:()=>zoom,latLngToContainerPoint:p=>p,getContainer:()=>({getBoundingClientRect:()=>rect(0,0,800,400)})};
 const group={on(){},eachLayer:fn=>[camp,small,collision,city].forEach(fn)};
 const refresh=Z.declutter(map,group);next();
 check(city.el.style.visibility==='visible','city visible despite small geographic bounds');
 check(collision.el.style.visibility==='hidden','city takes priority over overlapping regular label');
 check(small.el.style.visibility==='hidden','unillustrated tiny zone keeps original suppression');
 zoom=12;refresh();next();
 check(city.el.style.visibility==='visible','city stays visible throughout city zoom range');
 zoom=15;refresh();next();
 check(camp.el.style.visibility==='visible'&&small.el.style.visibility==='visible','ordinary labels restored on close zoom');
 const order=[];
 const old=layer(0,0,20,20,100),incoming=layer(0,0,20,20,100),oldPoint=layer(0,0,20,20,100),newPoint=layer(0,0,20,20,100),stay=layer(0,0,20,20,100);
 function groupOf(...layers) {
   const active=new Set(layers);
   return {hasLayer:p=>active.has(p),removeLayer(p){check(p.el.style.visibility==='hidden','tooltip hidden before removal');order.push('remove');active.delete(p);},addLayer(p){order.push('add');active.add(p);}};
 }
 const zones=groupOf(old,stay),points=groupOf(oldPoint);
 const entries=[[zones,incoming,true],[zones,old,false],[points,newPoint,true],[points,oldPoint,false],[zones,stay,true]];
 Z.removeHiddenLayers(entries);
 check(order.join(',')==='remove,remove'&&!zones.hasLayer(incoming)&&zones.hasLayer(stay),'zoom animation prunes incompatible layers only');
 Z.syncVisibleLayers(entries);
 check(order.join(',')==='remove,remove,add,add','both groups remove before any additions');
 check(zones.hasLayer(incoming)&&points.hasLayer(newPoint)&&!zones.hasLayer(old)&&!points.hasLayer(oldPoint),'only correct level remains');
 order.length=0;
 Z.syncVisibleLayers(entries);
 check(order.length===0,'repeated sync is idempotent');
 Z.syncVisibleLayers([[zones,incoming,false],[zones,old,true],[points,newPoint,false],[points,oldPoint,true],[zones,stay,true]]);
 check(order.join(',')==='remove,remove,add,add'&&zones.hasLayer(old)&&points.hasLayer(oldPoint),'reverse transition is atomic');
 return 12;
}

const cfgContext = {}, manifestContext = {};
runInNewContext(await read('core/config.js'),cfgContext);
runInNewContext(await read('core/public-files.js'),manifestContext);
const config = cfgContext.FFBConfig, files = manifestContext.FFBPublicFiles;
console.log('Territory hierarchy checks: '+testTerritoryHierarchy(config,await read('core/zones-common.js'),await read('data/zones.geojson')));
console.log('Territory label checks: '+testTerritoryLabelPriority(config,await read('core/zones-common.js')));
const screens = testPortal(config,await read('core/runtime.js'),await read('core/design-data.js'),await read('core/design-app.js'));
const workerChecks = await testWorker(await read('sw.js'),config,files,URL,Request,Response);
const supportChecks = testSupport(config,await read('core/runtime.js'),await read('core/design-data.js'),await read('core/site.js'),await read('core/design-app.js'),{about:await read('about.html'),privacy:await read('privacy.html'),install:await read('install.html')},await read('core/i18n.js'));
console.log('Shared information page checks: '+supportChecks);
const languageChecks = testLanguage(config,await read('core/runtime.js'));
const initialViewChecks = testInitialView(config,await read('core/common.js'),await read('core/zones-common.js'));
console.log('Runtime and initial viewport checks: '+(languageChecks+initialViewChecks));
await testInfrastructure(root,config,files);
await testSprint(root);
console.log('Smoke tests OK: '+screens+' portal screens; '+workerChecks+' service worker checks.');
