/* FFBMap navigation arrows add-on — thx2ron. No changes to places.js or zones.geojson. */
(() => {
  'use strict';
  const editor = !!document.getElementById('editPanel');
  if (typeof map === 'undefined' || typeof L === 'undefined') {
    console.error('FFBMap arrows: load after app.js or editor.js'); return;
  }
  const m = map, $ = id => document.getElementById(id);
  const langs = ['uk','de','en'], key = 'ffb-arrows-draft-v1';
  const palette = ['#315B91','#596B46','#505963','#BA3039','#298447','#C47D21'];
  const empty = () => ({type:'FeatureCollection',features:[]});
  const colorOK = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  const coordsOK = c => Array.isArray(c) && c.length === 2 && c.every(Number.isFinite) && Math.abs(c[0]) <= 180 && Math.abs(c[1]) <= 90;
  function validate(data) {
    if(data?.type !== 'FeatureCollection' || !Array.isArray(data.features)) throw Error('FeatureCollection');
    const ids = new Set();
    return {type:'FeatureCollection',features:data.features.map(f=>{
      const p=f?.properties, c=f?.geometry?.coordinates;
      if(f?.type!=='Feature'||f.geometry?.type!=='LineString'||!Array.isArray(c)||c.length!==2||!c.every(coordsOK)|| (c[0][0]===c[1][0]&&c[0][1]===c[1][1]) || typeof p?.id!=='string'||!p.id||ids.has(p.id))throw Error('Invalid arrow');
      ids.add(p.id);
      const name=Object.fromEntries(langs.map(l=>[l, String(p.name?.[l]??'').trim().slice(0,100)]));
      if(!langs.some(l=>name[l]))throw Error('Missing label');
      return {type:'Feature',properties:{id:p.id,name,color:colorOK(p.color)?p.color:palette[0]},geometry:{type:'LineString',coordinates:c.map(a=>[...a])}};
    })};
  }
  const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e};
  const ll=c=>L.latLng(c[1],c[0]);
  const coord=p=>[+p.lng.toFixed(7),+p.lat.toFixed(7)];
  const currentLang=()=> {if(editor)return 'uk'; try {if(typeof lang!=='undefined'&&langs.includes(lang))return lang; return langs.includes(document.documentElement.lang)?document.documentElement.lang:'uk'}catch{return 'uk'}};
  const label=f=>f.properties.name[currentLang()]||f.properties.name.uk||f.properties.name.de||f.properties.name.en;
  const threshold=()=>window.FFBZones?.threshold??15;
  const style=el('style'); style.textContent=`
.ffb-arrow-marker{background:none!important;border:0!important;overflow:visible!important;pointer-events:none!important}
.ffb-arrow-body{position:absolute;width:0;height:0;overflow:visible;pointer-events:none}
.ffb-arrow-svg{position:absolute;left:0;top:0;overflow:visible;pointer-events:none;filter:drop-shadow(0 1px 1px #0005)}
.ffb-arrow-label{position:absolute;white-space:nowrap;max-width:180px;overflow:hidden;text-overflow:ellipsis;border:1px solid currentColor;background:#fffffff5;border-radius:4px;padding:2px 6px;font:600 11px/1.35 system-ui,sans-serif;box-shadow:0 1px 3px #0002;transform:translate(-50%,0);pointer-events:none}
.editor .ffb-arrow-label{pointer-events:auto;cursor:pointer}.editor .ffb-arrow-svg{pointer-events:auto;cursor:pointer}.ffb-arrow-selected .ffb-arrow-label{outline:2px solid #e6b83a;outline-offset:1px}
.ffb-arrow-handle{background:#fff;border:2px solid #183b63;border-radius:50%;box-shadow:0 1px 4px #0004}
#ffbArrowPanel{margin:12px 0;padding:10px;border:1px solid #cad6e0;border-radius:8px;background:#f7f9fb}
#ffbArrowPanel h3{margin:0 0 8px}#ffbArrowPanel .toolbar{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}#ffbArrowPanel .toolbar button{font-size:12px;padding:7px}#ffbArrowPanel input[type=color]{height:38px;padding:4px}#ffbArrowStatus{font-size:12px;color:#526478;margin:8px 0;white-space:pre-line}#ffbArrowList{max-height:210px;overflow:auto}#ffbArrowList button{width:100%;text-align:left;margin:3px 0;font-size:12px}#ffbArrowList button.active{outline:2px solid #315b91}#ffbArrowPanel [hidden]{display:none!important}#maparea.ffb-arrow-placing .leaflet-container{cursor:crosshair}#maparea.ffb-arrow-mode .poi-marker{pointer-events:none!important}#maparea.ffb-arrow-mode .poi-marker *{pointer-events:none!important}
`;document.head.append(style);
  let data=empty(), selected=null, start=null, drawing=false, mode=false, ready=false, dirty=false, loadFailed=false;
  const pane=m.createPane('ffbArrows');pane.style.zIndex='610';
  const arrowLayer=L.layerGroup(), handles=L.layerGroup();
  const svgNS='http://www.w3.org/2000/svg';
  function graphic(f){
    const [a,b]=f.geometry.coordinates.map(ll), v=m.project(b).subtract(m.project(a));
    const magnitude=Math.hypot(v.x,v.y); if(!magnitude)return null;
    // Geographical direction, limited screen length to keep local signs compact.
    const len=Math.max(30,Math.min(96,magnitude)), dx=v.x/magnitude,dy=v.y/magnitude;
    const tip=[dx*len,dy*len], base=[dx*(len-10),dy*(len-10)], n=[-dy,dx];
    const body=el('div',null,'ffb-arrow-body'), svg=document.createElementNS(svgNS,'svg');
    svg.setAttribute('class','ffb-arrow-svg');svg.setAttribute('width','1');svg.setAttribute('height','1');svg.setAttribute('aria-hidden','true');
    const color=f.properties.color;
    const d=`M0 0 L${base[0]} ${base[1]}`;
    for(const [stroke,width] of [['#fff',8],[color,4]]){const path=document.createElementNS(svgNS,'path');path.setAttribute('d',d);path.setAttribute('stroke',stroke);path.setAttribute('stroke-width',width);path.setAttribute('stroke-linecap','round');svg.append(path)}
    const head=document.createElementNS(svgNS,'polygon');head.setAttribute('points',`${tip[0]},${tip[1]} ${base[0]+n[0]*6},${base[1]+n[1]*6} ${base[0]-n[0]*6},${base[1]-n[1]*6}`);head.setAttribute('fill',color);head.setAttribute('stroke','#fff');head.setAttribute('stroke-width','1.2');head.setAttribute('stroke-linejoin','round');svg.append(head);body.append(svg);
    const caption=el('span',label(f),'ffb-arrow-label');caption.style.color=color;
    // Text stays horizontal and away from the shaft; never rotate letters.
    const side=dy===0?1:Math.sign(-dy);const nx=-dy*side, ny=dx*side;
    if(Math.abs(dy)>.72){caption.style.left=`${tip[0]/2+Math.sign(nx||1)*13}px`;caption.style.top=`${tip[1]/2-9}px`;caption.style.transform=nx>=0?'none':'translateX(-100%)'}else{caption.style.left=`${tip[0]/2}px`;caption.style.top=`${Math.max(0,tip[1])+7}px`}
    body.append(caption);return body;
  }
  function draw(){
    arrowLayer.clearLayers(); handles.clearLayers();
    const visible=editor||m.getZoom()>=threshold();
    if(visible){if(!m.hasLayer(arrowLayer))arrowLayer.addTo(m)}else{if(m.hasLayer(arrowLayer))m.removeLayer(arrowLayer);return}
    for(const f of data.features){const html=graphic(f);if(!html)continue;const mark=L.marker(ll(f.geometry.coordinates[0]),{pane:'ffbArrows',icon:L.divIcon({className:'ffb-arrow-marker'+(selected===f.properties.id?' ffb-arrow-selected':''),html,iconSize:[1,1],iconAnchor:[0,0]}),interactive:editor,keyboard:false,bubblingMouseEvents:false,zIndexOffset:100}).addTo(arrowLayer);
      if(editor)mark.on('click',()=>select(f.properties.id));}
    if(editor){if(!m.hasLayer(handles))handles.addTo(m); const f=data.features.find(x=>x.properties.id===selected);
      if(mode&&f){const ends=f.geometry.coordinates.map(ll);L.polyline(ends,{color:f.properties.color,dashArray:'4 5',weight:2,interactive:false}).addTo(handles);
        ends.forEach((p,i)=>{const h=L.marker(p,{pane:'ffbArrows',icon:L.divIcon({className:'ffb-arrow-handle',iconSize:[14,14],iconAnchor:[7,7]}),draggable:true,zIndexOffset:1000,keyboard:false}).addTo(handles);h.bindTooltip(i?'Кінець':'Початок');h.on('dragend',()=>{const c=coord(h.getLatLng()),other=f.geometry.coordinates[1-i];if(c[0]===other[0]&&c[1]===other[1]){say('Початок і кінець мають відрізнятися.');draw();return}f.geometry.coordinates[i]=c;persist();draw();say('Напрямок оновлено.');})});}
      if(mode&&drawing&&start)L.circleMarker(start,{radius:6,color:'#183b63',fillColor:'#fff',fillOpacity:1,weight:2,interactive:false}).addTo(handles);
    }
  }
  async function loadPublished(){const r=await fetch('./arrows.geojson',{cache:'no-cache'});if(r.status===404)return empty();if(!r.ok)throw Error('HTTP '+r.status);return validate(await r.json());}
  m.on('zoomend',draw);
  if(!editor){
    document.querySelectorAll('[data-lang]').forEach(b=>b.addEventListener('click',()=>setTimeout(draw,0)));
    new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    loadPublished().then(d=>{data=d;draw()}).catch(e=>console.warn('FFBMap arrows:',e));return;
  }
  // Editor add-on: separate draft, independent of the existing point editor.
  const panel=el('section',null,'');panel.id='ffbArrowPanel';
  const toggle=el('button','↗ Вказівники');toggle.type='button';toggle.setAttribute('aria-expanded','false');
  const controls=el('div');controls.hidden=true;
  panel.append(toggle,controls);$('types').after(panel);
  const heading=el('h3','Короткі стрілки з підписами');controls.append(heading);
  const bar=el('div',null,'toolbar');controls.append(bar);
  function btn(parent,text,fn,cls){const b=el('button',text,cls);b.type='button';b.onclick=fn;parent.append(b);return b}
  const newBtn=btn(bar,'+ Нова стрілка',newArrow,'primary'), cancelBtn=btn(bar,'Скасувати',()=>{drawing=false;start=null;draw();say('Розмітку скасовано.');});
  const expBtn=btn(bar,'Експорт arrows.geojson',exportData), importBtn=btn(bar,'Імпорт стрілок',()=>file.click());
  const reloadBtn=btn(bar,'Опублікована база',async()=>{if(!confirm('Замінити чернетку стрілок опублікованою базою?'))return;try{data=await loadPublished();selected=null;start=null;drawing=false;loadFailed=false;ready=true;persist();fill();draw();say('Опубліковану базу завантажено.')}catch{say('Не вдалося завантажити базу. Чернетка не змінена.')}});
  const file=el('input');file.type='file';file.accept='.geojson,.json';file.hidden=true;controls.append(file);
  const info=el('p','Задай початок і напрямок двома кліками. Для переміщення кінців вибери стрілку.');info.id='ffbArrowStatus';controls.append(info);
  const form=el('form');form.hidden=true;controls.append(form);
  const inputs={};for(const l of langs){const lab=el('label',({uk:'Підпис українською',de:'Deutsch',en:'English'})[l]);const input=el('input');input.id='ffb-arrow-'+l;input.maxLength=100;input.placeholder=l==='uk'?'До Lidl':'';lab.htmlFor=input.id;form.append(lab,input);inputs[l]=input;}
  const cl=el('label','Колір');cl.htmlFor='ffb-arrow-color';const ci=el('input');ci.id='ffb-arrow-color';ci.type='color';ci.value=palette[0];form.append(cl,ci);
  const colors=el('div',null,'toolbar');form.append(colors);for(const c of palette){const b=btn(colors,'',()=>{ci.value=c;apply()});b.style.cssText=`background:${c};width:28px;height:28px;padding:0`;b.title=c;b.setAttribute('aria-label',`Колір ${c}`)}
  const actions=el('div',null,'toolbar');form.append(actions);const saveBtn=el('button','Зберегти стрілку','primary');saveBtn.type='submit';actions.append(saveBtn);
  btn(actions,'Видалити',()=>{if(!selected||!confirm('Видалити цей вказівник?'))return;data.features=data.features.filter(f=>f.properties.id!==selected);selected=null;persist();fill();draw();say('Вказівник видалено.');},'danger');
  const list=el('div');list.id='ffbArrowList';controls.append(list);
  function say(s){info.textContent=s}
  function persist(){try{localStorage.setItem(key,JSON.stringify(data));dirty=false;return true}catch{dirty=true;say('Не вдалося зберегти чернетку. Експортуй файл перед виходом.');return false}}
  function refreshList(){list.replaceChildren();for(const f of data.features){const b=btn(list,'↗ '+label(f),()=>{if(select(f.properties.id))m.setView(ll(f.geometry.coordinates[0]),Math.max(m.getZoom(),16))},selected===f.properties.id?'active':'');b.style.borderLeft=`4px solid ${f.properties.color}`;}}
  function fill(){const f=data.features.find(x=>x.properties.id===selected);form.hidden=!f;if(f){for(const l of langs)inputs[l].value=f.properties.name[l];ci.value=f.properties.color}refreshList();}
  function apply(redraw=true){const f=data.features.find(x=>x.properties.id===selected);if(!f)return true;const n=Object.fromEntries(langs.map(l=>[l,inputs[l].value.trim()]));if(!langs.some(l=>n[l])){say('Введи хоча б один підпис.');return false}f.properties.name=n;f.properties.color=ci.value;persist();refreshList();if(redraw)draw();return true;}
  form.onsubmit=e=>{e.preventDefault();if(apply()&&!dirty)say('Стрілку збережено в чернетці.');};
  for(const l of langs)inputs[l].addEventListener('change',()=>apply());ci.addEventListener('change',()=>apply());
  function enableMode(){
    if(mode)return true;
    // These functions are supplied by the existing v0.11–v0.13 point editor.
    if(typeof commit==='function'&&!commit()){say('Спочатку перевір поля поточної точки.');return false;}
    if(typeof setChosen==='function')setChosen(null);
    // Close the point form via its existing controls without changing its data.
    const existingForm=$('form'); if(existingForm)existingForm.hidden=true;
    mode=true;controls.hidden=false;toggle.setAttribute('aria-expanded','true');toggle.textContent='↗ Вказівники ▾';$('maparea').classList.add('ffb-arrow-mode');draw();return true;
  }
  function disableMode(){if(!apply())return false;mode=false;drawing=false;start=null;selected=null;controls.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.textContent='↗ Вказівники';$('maparea').classList.remove('ffb-arrow-mode','ffb-arrow-placing');const existingForm=$('form');if(existingForm&&typeof point==='function')existingForm.hidden=!point();fill();draw();return true;}
  toggle.onclick=()=>mode?disableMode():enableMode();
  // When the user returns to the point palette, leave arrow mode before the original handler.
  $('types').addEventListener('click',e=>{if(mode&&!disableMode()){e.preventDefault();e.stopImmediatePropagation()}},true);
  $('list').addEventListener('click',e=>{if(mode&&!disableMode()){e.preventDefault();e.stopImmediatePropagation()}},true);
  function select(id){if(!enableMode()||!apply())return false;selected=id;drawing=false;start=null;$('maparea').classList.remove('ffb-arrow-placing');fill();draw();say('Можна змінити підпис, колір або перетягнути кінці стрілки.');return true;}
  function newArrow(){if(!ready){say('База ще не готова.');return}if(loadFailed&&!confirm('Опубліковану базу не вдалося прочитати. Створити локальну чернетку? Перед публікацією перевір старий файл.'))return;if(!enableMode()||!apply())return;selected=null;start=null;drawing=true;fill();$('maparea').classList.add('ffb-arrow-placing');draw();say('Крок 1: натисни на початок стрілки.');}
  cancelBtn.addEventListener('click',()=>$('maparea').classList.remove('ffb-arrow-placing'));
  m.on('click',e=>{if(!mode||!drawing)return;if(!start){start=e.latlng;draw();say('Крок 2: натисни в напрямку, куди має вказувати стрілка.');return}const a=coord(start),b=coord(e.latlng);if(a[0]===b[0]&&a[1]===b[1]){say('Вибери іншу кінцеву точку.');return}const id=globalThis.crypto?.randomUUID?.()||`a-${Date.now()}-${Math.random().toString(36).slice(2)}`;data.features.push({type:'Feature',properties:{id,name:{uk:'Вказівник',de:'',en:''},color:palette[0]},geometry:{type:'LineString',coordinates:[a,b]}});selected=id;start=null;drawing=false;$('maparea').classList.remove('ffb-arrow-placing');persist();fill();draw();inputs.uk.focus();inputs.uk.select();say('Впиши короткий підпис та збережи.');});
  function exportData(){if(!ready||!apply())return;if(loadFailed&&!confirm('Не вдалося перевірити опубліковану базу. Експортувати локальну чернетку?'))return;const payload=JSON.stringify(validate(data),null,2)+'\n';const url=URL.createObjectURL(new Blob([payload],{type:'application/geo+json;charset=utf-8'}));const a=el('a');a.href=url;a.download='arrows.geojson';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);say('Експортовано arrows.geojson. Завантаж файл у корінь GitHub.');}
  file.onchange=async()=>{try{const f=file.files[0];if(!f)return;const d=validate(JSON.parse(await f.text()));if(!confirm('Замінити локальну чернетку імпортованими стрілками?'))return;data=d;ready=true;loadFailed=false;selected=null;start=null;drawing=false;persist();fill();draw();say('Базу імпортовано.')}catch{say('Помилка: потрібен коректний файл arrows.geojson.')}finally{file.value='';$('maparea').classList.remove('ffb-arrow-placing')}};
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
  // Keep the existing point editor usable while arrow data loads.
  newBtn.disabled=expBtn.disabled=true;
  try{const raw=localStorage.getItem(key);if(raw){data=validate(JSON.parse(raw));ready=true;}}catch{say('Локальну чернетку не вдалося прочитати.');}
  if(ready){newBtn.disabled=expBtn.disabled=false;fill();draw();}
  else loadPublished().then(d=>{if(!ready){data=d;ready=true;fill();draw();say('Готово: натисни «Нова стрілка».')}}).catch(()=>{if(!ready){ready=true;loadFailed=true;say('Не вдалося прочитати arrows.geojson. Можна імпортувати резервну копію.')}}).finally(()=>{newBtn.disabled=expBtn.disabled=false;});
})();
