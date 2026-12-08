'use strict';
window.FFBZones=(()=>{
 const threshold=15,langs=['uk','de','en'],empty=()=>({type:'FeatureCollection',features:[]});
 const names={uk:'Території',de:'Gebiete',en:'Areas'};
 function validate(data){if(data?.type!=='FeatureCollection'||!Array.isArray(data.features))throw Error('FeatureCollection');const ids=new Set();return {type:'FeatureCollection',features:data.features.map(f=>{const p=f?.properties,r=f?.geometry?.coordinates?.[0];if(f?.type!=='Feature'||f.geometry?.type!=='Polygon'||f.geometry.coordinates.length!==1||!Array.isArray(r)||r.length<4||!p||typeof p.id!=='string'||!p.id||ids.has(p.id))throw Error('Invalid polygon');ids.add(p.id);if(!r.every(c=>Array.isArray(c)&&c.length===2&&Number.isFinite(c[0])&&Number.isFinite(c[1])&&Math.abs(c[0])<=180&&Math.abs(c[1])<=90)||r[0][0]!==r.at(-1)[0]||r[0][1]!==r.at(-1)[1]||new Set(r.slice(0,-1).map(c=>c.join(','))).size<3)throw Error('Invalid coordinates');const area=r.slice(0,-1).reduce((s,c,i)=>s+c[0]*r[i+1][1]-r[i+1][0]*c[1],0);if(Math.abs(area)<1e-12)throw Error('Zero area');const name=Object.fromEntries(langs.map(l=>[l,String(p.name?.[l]||'').trim()]));if(!name.uk&&!name.de&&!name.en)throw Error('Missing name');return {type:'Feature',properties:{id:p.id,name,color:/^#[0-9a-f]{6}$/i.test(p.color||'')?p.color:'#315B91',opacity:Number.isFinite(p.opacity)?Math.max(.05,Math.min(.6,p.opacity)):.23},geometry:{type:'Polygon',coordinates:[r.map(c=>[...c])]}}})}}
 async function load(){const res=await fetch('./zones.geojson',{cache:'no-cache'});if(!res.ok)throw Error('HTTP '+res.status);return validate(await res.json())}
 function name(f,l='uk'){return f.properties.name[l]||f.properties.name.uk||f.properties.name.de||f.properties.name.en}
 function latlngs(f){return f.geometry.coordinates[0].slice(0,-1).map(([lon,lat])=>[lat,lon])}
 function style(f){return {color:f.properties.color,weight:2,fillColor:f.properties.color,fillOpacity:f.properties.opacity,bubblingMouseEvents:false}}
 return {threshold,langs,empty,validate,load,name,latlngs,style,names};
})();
