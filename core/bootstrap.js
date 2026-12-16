'use strict';
(async () => {
    const scripts = document.currentScript.dataset.scripts.split(',').filter(Boolean);
    const editor = scripts.some(src => src.startsWith('editors/'));
    const hostedStudio = editor && location.pathname.startsWith('/studio/');
    const shared = path => hostedStudio ? '/' + path.replace(/^\.\//, '') : path;
    const modulePath = path => hostedStudio && !/^(?:editors\/|core\/(?:storage|navigation)\.js$)/.test(path) ? shared(path) : path;
    const load = src => new Promise((resolve, reject) => { const s = document.createElement('script'); s.src = modulePath(src); s.onload = resolve; s.onerror = () => reject(Error(src)); document.head.append(s); });
    try {
        const get = async (path) => { const r = await fetch(path === 'presets.json' ? './data/' + path : shared('./data/' + path), { cache: 'no-cache' }); if (!r.ok)
            throw Error(path + ' ' + r.status); return r.json(); };
        const libraries = Promise.all([get('categories.json'), get('symbols.json'), editor ? get('presets.json').then(value => ({ value }), error => ({ error })) : Promise.resolve({ value: null })]);
        const independent = Promise.all(['core/marker-renderer.js', 'core/data-utils.js', ...(editor ? ['core/storage.js', 'core/navigation.js'] : [])].map(load));
        const [[categories, symbols, presetsResult]] = await Promise.all([libraries, independent]);
        if (!categories.other || !categories.block || !symbols.other || !Object.values(categories).every(v => Array.isArray(v) && v.length === 4 && /^#[a-f0-9]{6}$/i.test(v[0]) && v.every(x => typeof x === 'string')) || !Object.values(symbols).every(v => Array.isArray(v) && v.length === 2 && v.every(x => typeof x === 'string')))
            throw Error('Invalid marker library');
        window.FFBCategories = Object.freeze(categories);
        window.FFBSymbols = Object.freeze(symbols);
        if (editor) {
            let presets = { schema: 1, presets: [] };
            if (presetsResult.error) {
                window.FFBPresetLoadError = true;
                console.warn('Preset library unavailable',presetsResult.error);
            } else {
                presets = presetsResult.value;
            }
            window.FFBPublishedPresets = presets;
        }
        // The independent modules and data downloads above overlap; ordered scripts still run below.
        if (editor) await load('editors/preset-library.js');
        if (window.FFBPlatformReady) await window.FFBPlatformReady;
        for (const src of scripts)
            await load(src);
        document.documentElement.dataset.ready = 'true';
    }
    catch (e) {
        console.error(e);
        const n = document.createElement('p');
        n.className = 'startup-error';
        n.textContent = 'FFBMap: не вдалося завантажити компонент / Component failed to load: ' + e.message;
        document.body.prepend(n);
    }
})();
