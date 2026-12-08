'use strict';
window.FFBZones = (() => {
    const threshold = FFBConfig.localZoom, langs = window.FFB.langs, empty = () => ({ type: 'FeatureCollection', features: [] });
    const start = { center: FFBConfig.regionalCenter, zoom: FFBConfig.regionalZoom };
    function openView(map) { const size = map.getSize(); const zoom = (size.x < 650 || size.y < 440) ? FFBConfig.compactZoom : start.zoom; map.setView(start.center, zoom); }
    function splitName(value) { const [title, ...rest] = String(value || '').trim().split(/\s+\/\s+/); return [title.replace(/^FFB\s*[—–-]\s*/i, 'FFB ').trim(), rest.join(' / ').trim()]; }
    function validate(data) {
        if (data?.type !== 'FeatureCollection' || !Array.isArray(data.features))
            throw Error('FeatureCollection');
        const ids = new Set();
        return { type: 'FeatureCollection', features: data.features.map(f => {
                const p = f?.properties, r = f?.geometry?.coordinates?.[0];
                if (f?.type !== 'Feature' || f.geometry?.type !== 'Polygon' || f.geometry.coordinates.length !== 1 || !Array.isArray(r) || r.length < 4 || !p || typeof p.id !== 'string' || !p.id || ids.has(p.id))
                    throw Error('Invalid polygon');
                ids.add(p.id);
                if (!r.every(FFBData.coordsOK) || r[0][0] !== r.at(-1)[0] || r[0][1] !== r.at(-1)[1] || new Set(r.slice(0, -1).map(c => c.join(','))).size < 3)
                    throw Error('Invalid coordinates');
                const area = r.slice(0, -1).reduce((s, c, i) => s + c[0] * r[i + 1][1] - r[i + 1][0] * c[1], 0);
                if (Math.abs(area) < 1e-12)
                    throw Error('Zero area');
                const name = {}, subtitle = {};
                for (const l of langs) {
                    const [title, sub] = splitName(p.name?.[l]);
                    name[l] = title;
                    subtitle[l] = String(p.subtitle?.[l] ?? sub).trim();
                    if (l === 'uk' && /^табір(?:\s|$)/iu.test(subtitle[l]))
                        subtitle[l] = 'Т' + subtitle[l].slice(1);
                }
                if (!name.uk && !name.de && !name.en)
                    throw Error('Missing name');
                return { type: 'Feature', properties: { id: p.id, name, subtitle, color: FFBData.colorOK(p.color) ? p.color : '#315B91', opacity: Number.isFinite(p.opacity) ? Math.max(.05, Math.min(.6, p.opacity)) : .23 }, geometry: { type: 'Polygon', coordinates: [r.map(c => [...c])] } };
            }) };
    }
    async function load() { return validate(await FFBData.getJSON('./data/zones.geojson')); }
    function name(f, l = 'uk') { return f.properties.name[l] || f.properties.name.uk || f.properties.name.de || f.properties.name.en; }
    function subtitle(f, l = 'uk') { return f.properties.subtitle?.[l] || ''; }
    function label(f, l = 'uk') {
        const box = document.createElement('span');
        box.className = 'zone-label-content';
        const title = document.createElement('span');
        title.className = 'zone-title';
        title.textContent = name(f, l);
        box.append(title);
        const sub = subtitle(f, l);
        if (sub) {
            const el = document.createElement('span');
            el.className = 'zone-subtitle';
            el.textContent = sub;
            box.append(el);
        }
        return box;
    }
    function latlngs(f) { return f.geometry.coordinates[0].slice(0, -1).map(([lon, lat]) => [lat, lon]); }
    function style(f) { return { color: f.properties.color, weight: 2, fillColor: f.properties.color, fillOpacity: f.properties.opacity, bubblingMouseEvents: false }; }
    // Leave all polygons visible; suppress only labels that collide or do not fit at far zoom.
    function declutter(map, group) {
        let frame = 0;
        const run = () => {
            frame = 0;
            const occupied = [];
            const layers = [];
            group.eachLayer(p => {
                const e = p.getTooltip?.()?.getElement();
                if (e) {
                    e.style.visibility = 'hidden';
                    layers.push([p, e]);
                }
            });
            layers.sort((a, b) => { const size = p => { const bounds = p.getBounds(); const ne = map.latLngToContainerPoint(bounds.getNorthEast()), sw = map.latLngToContainerPoint(bounds.getSouthWest()); return Math.abs((ne.x - sw.x) * (ne.y - sw.y)); }; return size(b[0]) - size(a[0]); });
            const viewport = map.getContainer().getBoundingClientRect();
            for (const [p, e] of layers) {
                const r = e.getBoundingClientRect();
                const b = p.getBounds(), ne = map.latLngToContainerPoint(b.getNorthEast()), sw = map.latLngToContainerPoint(b.getSouthWest());
                if (map.getZoom() < 13 && (r.width > Math.abs(ne.x - sw.x) + 8 || r.height > Math.abs(ne.y - sw.y) + 8))
                    continue;
                if (r.right < viewport.left || r.left > viewport.right || r.bottom < viewport.top || r.top > viewport.bottom)
                    continue;
                if (occupied.some(q => r.left < q.right + 4 && r.right + 4 > q.left && r.top < q.bottom + 4 && r.bottom + 4 > q.top))
                    continue;
                e.style.visibility = 'visible';
                occupied.push(r);
            }
        };
        const refresh = () => {
            if (frame)
                cancelAnimationFrame(frame);
            frame = requestAnimationFrame(run);
        };
        map.on('zoomend moveend resize layeradd', refresh);
        group.on('layeradd layerremove', refresh);
        refresh();
        return refresh;
    }
    return { threshold, langs, empty, validate, load, name, subtitle, label, latlngs, style, openView, declutter };
})();
