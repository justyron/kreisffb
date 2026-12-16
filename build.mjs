import { mkdir, rm, readFile, readdir, writeFile, rename } from 'node:fs/promises';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script, runInNewContext } from 'node:vm';
import { createHash } from 'node:crypto';
import { validateData } from './tools/validate-data.mjs';
import { verifyRelease } from './tests/release.mjs';
// Every production build runs regression tests before touching dist/.
await import('./tests/smoke.mjs');
const root = dirname(fileURLToPath(import.meta.url));
const dest = join(root, 'dist');
// Keep production editors unpublished until the Access policy has been configured and tested.
const STUDIO_ENABLED = false;
const manifestContext = {};
runInNewContext(await readFile(join(root,'core/public-files.js'),'utf8'),manifestContext,{filename:'core/public-files.js'});
const files = manifestContext.FFBPublicFiles;
if (!Array.isArray(files) || !files.includes('core/public-files.js') || !files.includes('sw.js')) throw Error('Invalid public manifest');
const buildFiles = [...files, '_headers', 'robots.txt', 'sitemap.xml'];
const allowed = new Set(buildFiles);
const sources = new Map();
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
function checkReference(owner, reference) {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(reference)) return;
  const raw = reference.split(/[?#]/)[0];
  if (!raw || raw === './' || raw === '/') return;
  const path = raw.startsWith('/') ? raw.slice(1) : posix.normalize(posix.join(posix.dirname(owner),raw));
  if (!allowed.has(path)) throw Error(owner+' references missing public file: '+reference);
}
if (allowed.size !== buildFiles.length) throw Error('Duplicate public path');
const retiredStyles = ['assets/css/site.css','assets/css/portal.css'];
for (const path of retiredStyles) {
  if (allowed.has(path)) throw Error('Retired stylesheet: '+path);
}
for (const name of buildFiles) {
  if (!/^[\w./-]+$/.test(name) || name.includes('..') || /^(editors\/|docs\/|tests\/|tools\/|core\/content-schema\.js$|content-editor\.html$|core\/storage\.js$|core\/navigation\.js$|data\/presets\.json$|admin\.html$|editor\.html$|zones-editor\.html$|presets-editor\.html$)/.test(name)) throw Error('Unsafe public path: '+name);
  const bytes = await readFile(join(root,name));
  if (!bytes.length) throw Error('Empty file: '+name);
  sources.set(name,bytes);
  if (name.endsWith('.js')) new Script(bytes.toString('utf8'),{filename:name});
  if (/\.(json|geojson|webmanifest)$/.test(name)) JSON.parse(bytes.toString('utf8'));
  if (name.endsWith('.html')) {
    const html = bytes.toString('utf8');
    if (/class=["'][^"']*\b(?:site-header|site-top|site-brand|site-languages|site-nav|site-footer|portal-header|portal-brand|portal-footer|portal-page|info-page)\b/.test(html)) throw Error(name+' contains the retired public shell');
    for (const match of html.matchAll(/(?:src|href)=["']([^"']+)["']/g)) checkReference(name,match[1]);
    for (const match of html.matchAll(/data-scripts=["']([^"']+)["']/g)) {
      for (const path of match[1].split(',').filter(Boolean)) checkReference(name,path);
    }
  }
  if (name.endsWith('.css')) {
    const css = bytes.toString('utf8');
    for (const match of css.matchAll(/url\(\s*(?:"([^"]+)"|'([^']+)'|([^\s)]+))\s*\)/g)) {
      checkReference(name,match[1] || match[2] || match[3]);
    }
  }
}
const sw = sources.get('sw.js').toString('utf8');
const importLine = "importScripts('./core/config.js', './core/public-files.js');";
if (!sw.includes(importLine) || !sw.includes('__FFB_BUILD_HASH__') || !sw.includes('const EXPECTED = null;')) throw Error('Missing release worker placeholders');
const webManifest = JSON.parse(sources.get('manifest.webmanifest').toString('utf8'));
for (const icon of webManifest.icons || []) checkReference('manifest.webmanifest',icon.src);
const configContext = {};
runInNewContext(sources.get('core/config.js').toString('utf8'),configContext);
const config = configContext.FFBConfig;
const {places,zones,arrows,presets,portal} = await validateData(root,files);
// The illustration revision depends only on illustration filenames and bytes.
const artHash=createHash('sha256');
for(const name of [...files].filter(p=>p.startsWith('assets/design/')).sort()) artHash.update(name+'\0').update(sources.get(name)).update('\0');
const artworkVersion=artHash.digest('hex').slice(0,20);
const configSource=sources.get('core/config.js').toString('utf8').replace(/("artworkVersion"\s*:\s*")[^"]+(")/,(_,a,b)=>a+artworkVersion+b);
sources.set('core/config.js',Buffer.from(configSource));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uk=portal.I18N.uk, nav=config.navigation;
const mapTextKeys={home:'nav_home',map:'nav_map',guide:'map_nav_guide',communities:'home_groups',more:'map_nav_more',about:'nav_about'};
function mapLink(page,display) {
  const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+nav.icons[page]+'</svg>';
  return '<a href="'+esc(nav.routes[page])+'"'+(page==='map'?' aria-current="page"':'')+(display?' data-display-link="'+display+'"':'')+'><span class="map-nav-icon">'+icon+'</span><span data-site-t="'+mapTextKeys[page]+'">'+esc(nav.labels.uk[page])+'</span></a>';
}
function fallback(page) {
  const i=portal.SECTIONS.indexOf(page);
  if (page==='guide') return '<div class="fallback-content"><div class="fallback-intro"><p class="fallback-kicker">'+esc(uk.brand)+'</p><h1>FFBGuide</h1><p>'+esc(uk.guideIntro)+'</p></div><div class="fallback-cards">'+portal.SECTIONS.map((section,j)=>'<a class="fallback-card" href="'+section+'.html"><h2>'+esc(uk.long[j])+'</h2><p>'+esc(uk.desc[j])+'</p><span class="fallback-action">'+esc(uk.open)+' ↗</span></a>').join('')+'</div><a class="fallback-back" href="./">← '+esc(nav.labels.uk.home)+'</a></div>';
  if(i<0) return null;
  const cards=portal.CONTENT[page].map(([title,desc,href])=>{
    const article=href.includes('telegra.ph'), external=/^https?:\/\//i.test(href);
    return '<article class="fallback-card"><h2>'+esc(title[0])+'</h2><p>'+esc(desc[0])+'</p>'+(article?'<p class="fallback-meta">'+esc(uk.ukArticle)+'</p>':'')+'<a class="fallback-action" href="'+esc(href)+'"'+(external?' target="_blank" rel="noopener noreferrer"':'')+'>'+esc(article?uk.read:uk.open)+' ↗</a></article>';
  });
  return '<div class="fallback-content"><div class="fallback-intro"><p class="fallback-kicker">'+esc(uk.brand)+' / '+esc(uk.project)+'</p><h1>'+esc(uk.long[i])+'</h1><p>'+esc(uk.desc[i])+'</p></div>'+(cards.length?'<div class="fallback-cards">'+cards.join('')+'</div>':'<p>'+esc(uk.pending)+'</p>')+'<a class="fallback-back" href="guide.html">← '+esc(uk.back)+'</a></div>';
}
for(const name of files.filter(p=>/\.(html|css)$/.test(p))) {
  let text=sources.get(name).toString('utf8').replace(/(\.webp\?v=)[a-zA-Z0-9._-]+/g,(_,prefix)=>prefix+artworkVersion);
  if(name.endsWith('.html')) {
    const content=fallback(name.slice(0,-5));
    if(content!==null) {
      const pattern=/(<main id="content"[^>]*>)[\s\S]*?(<\/main>)/;
      if(!pattern.test(text)) throw Error('Missing fallback main: '+name);
      text=text.replace(pattern,(_,a,b)=>a+content+b);
    }
    if(name==='map.html') {
      text=text.replace(/(<nav class="map-topnav"[^>]*>)[\s\S]*?(<\/nav>)/,(_,a,b)=>a+nav.primary.map(page=>mapLink(page)).join('')+mapLink(nav.browserTail,'browser')+mapLink(nav.appTail,'app')+b);
      text=text.replace(/(<nav class="map-bottomnav"[^>]*>)[\s\S]*?(<\/nav>)/,(_,a,b)=>a+[...nav.primary,nav.appTail].map(page=>mapLink(page)).join('')+b);
    }
    // Validate the generated references as well as the original source.
    for(const m of text.matchAll(/(?:src|href)=["']([^"']+)["']/g)) checkReference(name,m[1].replace(/&amp;/g,'&'));
  }
  sources.set(name,Buffer.from(text));
}
// The worker is a self-contained snapshot, independent of concurrently deployed config scripts.
const hash=createHash('sha256');
for(const name of [...sources.keys()].sort()) hash.update(name+'\0').update(sources.get(name)).update('\0');
const fingerprint=hash.digest('hex').slice(0,20);
const expected=Object.fromEntries(files.filter(p=>p!=='sw.js').map(p=>[p,sha(sources.get(p))]));
const embedded='const FFBConfig = '+JSON.stringify({...config,artworkVersion})+';\nconst FFBPublicFiles = '+JSON.stringify(files)+';';
const published=sw.replace(importLine,embedded).replace('__FFB_BUILD_HASH__',fingerprint).replace('const EXPECTED = null;', 'const EXPECTED = '+JSON.stringify(expected)+';');
new Script(published,{filename:'sw.js'});
sources.set('sw.js',Buffer.from(published));
await verifyRelease(published,sources,{...config,artworkVersion},fingerprint);
const staging=join(root,'.dist-staging'), previous=join(root,'.dist-previous');
await rm(staging,{recursive:true,force:true});
await rm(previous,{recursive:true,force:true});
for(const name of buildFiles) {
  const target=join(staging,name);
  await mkdir(dirname(target),{recursive:true});
  await writeFile(target,sources.get(name));
}
async function walk(dir,prefix='') {
  const result=[];
  for(const entry of await readdir(dir,{withFileTypes:true})) {
    const name=prefix+entry.name;
    if(entry.isDirectory()) result.push(...await walk(join(dir,entry.name),name+'/'));
    else result.push(name);
  }
  return result;
}
const actual=await walk(staging);
if(actual.length!==buildFiles.length || actual.some(f=>!allowed.has(f))) throw Error('Unexpected public output');
if (STUDIO_ENABLED) {
  const { buildStudio } = await import('./studio-build.mjs');
  await buildStudio({root,dest:staging,publicFiles:files});
}
let hadPrevious=false;
try { await rename(dest,previous); hadPrevious=true; }
catch(error) { if(error.code!=='ENOENT')throw error; }
try { await rename(staging,dest); }
catch(error) { if(hadPrevious) await rename(previous,dest); throw error; }
await rm(previous,{recursive:true,force:true});
console.log('Build OK: '+files.length+' public files; release '+fingerprint+'; artwork '+artworkVersion+'; '+places.length+' points, '+zones.features.length+' territories, '+arrows.features.length+' arrows, '+presets.presets.length+' presets. Studio remains private.');
