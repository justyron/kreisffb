'use strict';
window.FFBData = (() => {
    const langs = FFBConfig.langs;
    const defaultColor = '#315B91';
    const colorOK = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
    const coordsOK = c => Array.isArray(c) && c.length === 2 && c.every(Number.isFinite) && Math.abs(c[0]) <= 180 && Math.abs(c[1]) <= 90;
    function validateArrows(data) {
        if (data?.type !== 'FeatureCollection' || !Array.isArray(data.features))
            throw Error('FeatureCollection');
        const ids = new Set();
        return { type: 'FeatureCollection', features: data.features.map(f => {
                const p = f?.properties, c = f?.geometry?.coordinates;
                if (f?.type !== 'Feature' || f.geometry?.type !== 'LineString' || !Array.isArray(c) || c.length !== 2 || !c.every(coordsOK) || (c[0][0] === c[1][0] && c[0][1] === c[1][1]) || typeof p?.id !== 'string' || !p.id || ids.has(p.id))
                    throw Error('Invalid arrow');
                ids.add(p.id);
                const name = Object.fromEntries(langs.map(l => [l, String(p.name?.[l] ?? '').trim().slice(0, 100)]));
                if (!langs.some(l => name[l]))
                    throw Error('Missing label');
                return { type: 'Feature', properties: { id: p.id, name, color: colorOK(p.color) ? p.color : defaultColor }, geometry: { type: 'LineString', coordinates: c.map(a => [...a]) } };
            }) };
    }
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
    return { validateArrows, validatePlaces, parsePlaces, placesFile, getJSON, coordsOK, colorOK };
})();
