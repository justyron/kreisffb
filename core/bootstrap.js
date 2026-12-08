'use strict';
(async () => {
    const scripts = document.currentScript.dataset.scripts.split(',').filter(Boolean);
    const load = src => new Promise((resolve, reject) => { const s = document.createElement('script'); s.src = src; s.onload = resolve; s.onerror = () => reject(Error(src)); document.head.append(s); });
    try {
        const get = async (path) => { const r = await fetch('./data/' + path, { cache: 'no-cache' }); if (!r.ok)
            throw Error(path + ' ' + r.status); return r.json(); };
        const [categories, symbols] = await Promise.all([get('categories.json'), get('symbols.json')]);
        if (!categories.other || !categories.block || !symbols.other || !Object.values(categories).every(v => Array.isArray(v) && v.length === 4 && /^#[a-f0-9]{6}$/i.test(v[0]) && v.every(x => typeof x === 'string')) || !Object.values(symbols).every(v => Array.isArray(v) && v.length === 2 && v.every(x => typeof x === 'string')))
            throw Error('Invalid marker library');
        window.FFBCategories = Object.freeze(categories);
        window.FFBSymbols = Object.freeze(symbols);
        let presets = { schema: 1, presets: [] };
        try {
            const r = await fetch('./data/presets.json', { cache: 'no-cache' });
            if (!r.ok)
                throw Error(r.status);
            presets = await r.json();
        }
        catch (e) {
            window.FFBPresetLoadError = true;
            console.warn('Preset library unavailable', e);
        }
        window.FFBPublishedPresets = presets;
        await load('core/marker-renderer.js');
        // Shared validator uses the configuration, not Leaflet.
        await load('core/data-utils.js');
        await load('core/storage.js');
        await load('core/navigation.js');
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
