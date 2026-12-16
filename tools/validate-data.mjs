import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createContext, runInContext } from 'node:vm';

// Execute the exact browser/editor validators, not a second approximate schema.
export async function validateData(root, publicFiles) {
  const read = path => readFile(join(root,path),'utf8');
  const json = async path => JSON.parse(await read(path));
  const categories=await json('data/categories.json'), symbols=await json('data/symbols.json');
  if (!categories.other || !categories.block || !symbols.other ||
      !Object.values(categories).every(v=>Array.isArray(v)&&v.length===4&&/^#[a-f0-9]{6}$/i.test(v[0])&&v.every(x=>typeof x==='string')) ||
      !Object.values(symbols).every(v=>Array.isArray(v)&&v.length===2&&v.every(x=>typeof x==='string'))) throw Error('Invalid marker library');
  const context = createContext({ URL, document:{querySelectorAll:()=>[],title:'FFB'}, FFBCategories:categories, FFBSymbols:symbols, FFBPublishedPresets:await json('data/presets.json') });
  context.window=context;
  for (const path of ['core/config.js','core/marker-renderer.js','core/common.js','core/data-utils.js','core/zones-common.js','editors/preset-library.js','core/content-schema.js','core/design-data.js']) {
    runInContext(await read(path),context,{filename:path,timeout:5000});
  }
  const places=context.FFBData.parsePlaces(await read('data/places.js'));
  const zones=context.FFBZones.validate(await json('data/zones.geojson'));
  for (const path of Object.values(context.FFBConfig.territoryArtwork || {})) {
    if (!publicFiles.includes(path)) throw Error('Territory artwork missing from public manifest: '+path);
    const bytes=await readFile(join(root,path));
    if(bytes.length<16 || bytes.toString('ascii',0,4)!=='RIFF' || bytes.toString('ascii',8,12)!=='WEBP') throw Error('Invalid territory WebP: '+path);
  }
  const presets=context.FFBMarkers.validatePresets(context.FFBPublishedPresets);
  const portal=context.FFBContentSchema.validate(context.FFBPortalData,publicFiles);
  return {places,zones,presets,portal};
}
