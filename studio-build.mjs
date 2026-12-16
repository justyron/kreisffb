import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { Script } from 'node:vm';

// Studio is generated from existing source files, without duplicating source or adding a second Worker.
// Never enable it in the production build until Cloudflare Access protects /studio and /studio/*.
export async function buildStudio({root, dest, publicFiles}) {
  const pages = ['admin.html','editor.html','zones-editor.html','presets-editor.html','content-editor.html'];
  const privateFiles = [
    ...pages, 'core/storage.js', 'core/navigation.js', 'core/content-schema.js', 'data/presets.json',
    'editors/editor.css', 'editors/content-editor.css', 'editors/arrow-editor.js', 'editors/editor.js',
    'editors/marker-controls.js', 'editors/preset-library.js',
    'editors/presets-editor.js', 'editors/studio.js', 'editors/zones-editor.js', 'editors/content-editor.js'
  ];
  const privateSet = new Set(privateFiles), publicSet = new Set(publicFiles);
  for (const name of privateFiles) {
    if (publicSet.has(name)) throw Error('Studio source must not appear at the public root: '+name);
    const target = join(dest,'studio',name);
    await mkdir(dirname(target), {recursive:true});
    const bytes = await readFile(join(root,name));
    if (!bytes.length) throw Error('Empty Studio file: '+name);
    if (name.endsWith('.js')) new Script(bytes.toString('utf8'), {filename:name});
    if (name.endsWith('.json')) JSON.parse(bytes.toString('utf8'));
    if (!name.endsWith('.html')) { await copyFile(join(root,name),target); continue; }
    const html = bytes.toString('utf8').replace(/(src|href)="([^"]+)"/g, (all,attr,url) => {
      if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url)) return all;
      const path = url.split(/[?#]/)[0].replace(/^\.\//,'');
      if (privateSet.has(path)) return all;
      if (path === 'map.html') return attr+'="/map"';
      if (publicSet.has(path)) return attr+'="/'+url+'"';
      if (/^docs\/[A-Z-]+\.md$/.test(path)) return attr+'="https://github.com/justyron/ukrffb/blob/main/'+url+'"';
      throw Error(name+' has unresolved Studio reference '+url);
    }).replace('</head>', '<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"></head>');
    await writeFile(target,html);
  }
  console.log('Protected Studio output: '+privateFiles.length+' files under /studio/ only.');
}
