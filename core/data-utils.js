'use strict';
window.FFBData = (() => {
    const colorOK = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
    const coordsOK = c => Array.isArray(c) && c.length === 2 && c.every(Number.isFinite) && Math.abs(c[0]) <= 180 && Math.abs(c[1]) <= 90;
    function validatePlaces(raw) {
        if (!Array.isArray(raw))
            throw Error('places: expected array');
        const ids = new Set();
        return raw.map((item, i) => { if (!item || typeof item !== 'object' || Array.isArray(item))
            throw Error('Некоректна точка, запис ' + (i + 1)); const p = FFB.normalize(item); if (!FFB.valid(p) || ids.has(p.id))
            throw Error('Некоректна точка / повтор ID, запис ' + (i + 1)); ids.add(p.id); return p; });
    }
    function parsePlaces(text) { return validatePlaces(JSON.parse(text.trim().replace(/^\uFEFF/, '').replace(/^(?:\s*\/\/[^\n]*\n)*/, '').replace(/^window\.PLACES\s*=\s*/, '').replace(/;\s*$/, ''))); }
    const placesFile = data => '// FFBMap places database\nwindow.PLACES = ' + JSON.stringify(validatePlaces(data), null, 2) + ';\n';
    async function getJSON(path) { const target = location.pathname.startsWith('/studio/') && /^\.?\/?data\//.test(path) && !path.endsWith('/presets.json') ? '/' + path.replace(/^\.\//, '') : path; const r = await fetch(target, { cache: 'no-cache' }); if (!r.ok)
        throw Error(path + ' HTTP ' + r.status); return r.json(); }
    return { validatePlaces, parsePlaces, placesFile, getJSON, coordsOK, colorOK };
})();
