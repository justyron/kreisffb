'use strict';
window.FFB = (() => {
    const types = {
        landratsamt: ['#596B46', 'Державна адміністрація', 'Landratsamt', 'District administration', 'M3 9 12 4l9 5M3 10h18M6 11v7m4-7v7m4-7v7m4-7v7M3 20h18'],
        regierung: ['#596B46', 'Regierung', 'Regierung', 'Regional government', 'M4 21V7l8-4 8 4v14M2 21h20M8 9v2m8-2v2m-8 3v2m8-2v2M10 21v-3h4v3'],
        rathaus: ['#596B46', 'Ратуша', 'Rathaus', 'Town hall', 'M3 21V10h5V5l4-3 4 3v5h5v11H3M10 21v-5h4v5M12 6v3m-6 4v3m12-3v3'],
        security: ['#243B64', 'Охорона', 'Security', 'Security', 'M12 3 21 7v5c0 5-4 8-9 10-5-2-9-5-9-10V7l9-4Z'],
        police: ['#243B64', 'Поліція', 'Polizei', 'Police', 'M12 3 21 7v5c0 5-4 8-9 10-5-2-9-5-9-10V7l9-4ZM8 12l3 3 5-6'],
        sozialamt: ['#298447', 'Sozialamt', 'Sozialamt', 'Social welfare office', 'M19 7H5a2 2 0 0 0-2 2v10h18V9h-5m5 3h-5a2 2 0 0 0 0 4h5M4 7l12-4 2 4'],
        jobcenter: ['#298447', 'Jobcenter', 'Jobcenter', 'Jobcenter', 'M3 8h18v13H3zM8 8V4h8v4M3 12c6 4 12 4 18 0M10 14h4'],
        caritas: ['#BA3039', 'Caritas', 'Caritas', 'Caritas', 'M12 3v18M3 12h18M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3'],
        malteser: ['#BA3039', 'Malteser', 'Malteser', 'Malteser', 'M4 3l8 5 8-5-4 8 5 9-9-5-9 5 5-9Z'],
        sozialkaufhaus: ['#BA3039', 'Соціальний магазин', 'Sozialkaufhaus', 'Social shop', 'M8 3 3 6l-2 5 5 2 1-3v11h10V10l1 3 5-2-2-5-5-3c0 5-8 5-8 0Z'],
        doctor: ['#008B8B', 'Лікар', 'Arzt', 'Doctor', 'M4 3v7a5 5 0 0 0 10 0V3M2 3h4m6 0h4M9 15v2a5 5 0 0 0 10 0v-3m-2-3a2 2 0 1 0 4 0 2 2 0 1 0-4 0'],
        grocery: ['#C47D21', 'Продуктові магазини', 'Lebensmittel', 'Groceries', 'M2 3h3l3 12h11l3-9H6M9 19a1.5 1.5 0 1 0 0 3 1.5 1.5 0 1 0 0-3m9 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 1 0 0-3'],
        gym: ['#8055A5', 'Спортзал', 'Fitnessstudio', 'Gym', 'M7 12h10M4 8v8m3-10v12m10-12v12m3-10v8M2 12h2m16 0h2'],
        canteen: ['#C47D21', 'Їдальня', 'Kantine', 'Canteen', 'M3 3v6a4 4 0 0 0 8 0V3M7 3v18m13 0V3c-4 2-5 5-5 10h5'],
        shop: ['#C47D21', 'Інші магазини', 'Geschäfte', 'Other shops', 'M4 7h16l1 14H3L4 7ZM8 7V5a4 4 0 0 1 8 0v2'],
        train: ['#546E7A', 'Залізниця / S-Bahn', 'Bahnhof / S-Bahn', 'Railway / S-Bahn', 'M5 4c0-3 14-3 14 0v12a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V4ZM5 11h14M9 15h.1m6 0h.1M8 19l-3 3m11-3 3 3'],
        block: ['#505963', 'Блок', 'Block', 'Block', '']
    };
    const langs = ['uk', 'de', 'en'];
    const version = '0.16', brand = 'di4italSi4';
    const $ = s => document.querySelector(s);
    function label(type, lang = 'uk') { return (types[type] || types.landratsamt)[1 + Math.max(0, langs.indexOf(lang))]; }
    function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
    function plaque(type, block = '') { const d = types[type] || types.landratsamt; return `<span class="plaque" style="--poi:${d[0]}">${type === 'block' ? `<b style="font-size:${String(block || 'J').length > 4 ? 9 : String(block || 'J').length > 2 ? 12 : 17}px">${esc(block || 'J')}</b>` : `<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d[4]}"/></svg>`}</span>`; }
    function markerIcon(p) { return L.divIcon({ className: 'poi-marker', html: plaque(p.type, p.block), iconSize: [34, 34], iconAnchor: [17, 17], tooltipAnchor: [0, -18] }); }
    function coordinate(v) { if (typeof v !== 'number' && typeof v !== 'string')
        return null; if (typeof v === 'string' && !v.trim())
        return null; const n = Number(v); return Number.isFinite(n) ? n : null; }
    function normalize(p) { p = p || {}; const type = p.type || p.icon || 'landratsamt'; return { id: String(p.id || ''), type: Object.hasOwn(types, type) ? type : 'landratsamt', name: String(p.name || ''), block: String(p.block || ''), lat: coordinate(p.lat), lon: coordinate(p.lon), address: String(p.address || ''), website: String(p.website || ''), phone: String(p.phone || ''), hours: Object.fromEntries(langs.map(l => [l, String(p.hours?.[l] || '')])), article: Object.fromEntries(langs.map(l => [l, String(p.article?.[l] || '')])) }; }
    function valid(p) { return p.id && p.name && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180; }
    function safeUrl(s) { try {
        const u = new URL(s);
        return ['https:', 'http:'].includes(u.protocol) ? u.href : '';
    }
    catch {
        return '';
    } }
    function el(tag, txt, cls) { const n = document.createElement(tag); if (txt != null)
        n.textContent = txt; if (cls)
        n.className = cls; return n; }
    function link(txt, url) { const a = el('a', txt); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; }
    const bounds = [[48.08, 11.02], [48.31, 11.45]];
    function bindBoundary(map, boundary) { const b = $('#boundary'); b.onclick = () => { const on = map.hasLayer(boundary); if (on)
        map.removeLayer(boundary);
    else
        boundary.addTo(map); b.setAttribute('aria-pressed', String(!on)); }; }
    function download(name, text, mime) { const url = URL.createObjectURL(new Blob([text], { type: mime })); const a = el('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000); }
    function applyBrand() { document.querySelectorAll('[data-version]').forEach(n => n.textContent = 'v' + version); document.querySelectorAll('[data-brand]').forEach(n => n.textContent = brand); document.title = document.title.replace(/\s+v?[0-9]+(?:\.[0-9]+)+$/, '') + ' ' + version; }
    function makeMap() { const map = L.map('map', { zoomControl: true }).fitBounds(bounds); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>' }).addTo(map); const boundary = L.tileLayer.wms('https://geoservices.bayern.de/od/wms/alkis/v1/verwaltungsgrenzen?', { layers: 'by_alkis_kreis_grenze', format: 'image/png', transparent: true, version: '1.1.1', opacity: .8, maxZoom: 19, attribution: '<a href="https://geodatenonline.bayern.de/geodatenonline/seiten/wms_verw">Bayerische Vermessungsverwaltung</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>' }); boundary.addTo(map); return { map, boundary }; }
    // Safe Markdown subset: headings, paragraphs, lists, bold, emphasis, links. Never inject raw article HTML.
    function inline(parent, s) { const re = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g; let at = 0; for (const m of s.matchAll(re)) {
        parent.append(document.createTextNode(s.slice(at, m.index)));
        const v = m[0];
        if (v.startsWith('**'))
            parent.append(el('strong', v.slice(2, -2)));
        else if (v.startsWith('*'))
            parent.append(el('em', v.slice(1, -1)));
        else {
            const i = v.lastIndexOf('](');
            const u = safeUrl(v.slice(i + 2, -1));
            parent.append(u ? link(v.slice(1, i), u) : document.createTextNode(v));
        }
        at = m.index + v.length;
    } parent.append(document.createTextNode(s.slice(at))); }
    function markdown(parent, text) { let list = null; for (const raw of text.replace(/\r/g, '').split('\n')) {
        const s = raw.trim();
        if (!s) {
            list = null;
            continue;
        }
        if (/^---+$/.test(s)) {
            parent.append(el('hr'));
            list = null;
            continue;
        }
        const h = s.match(/^(#{1,6})\s+(.+)$/);
        const li = s.match(/^([-*]|\d+\.)\s+(.+)$/);
        if (h) {
            const n = el('h' + Math.min(4, h[1].length + 1));
            inline(n, h[2]);
            parent.append(n);
            list = null;
        }
        else if (li) {
            const tag = /\d/.test(li[1]) ? 'ol' : 'ul';
            if (!list || list.tagName !== tag.toUpperCase()) {
                list = el(tag);
                parent.append(list);
            }
            const n = el('li');
            inline(n, li[2]);
            list.append(n);
        }
        else {
            list = null;
            const n = el('p');
            inline(n, s);
            parent.append(n);
        }
    } }
    return { version, brand, types, langs, $, coordinate, bindBoundary, download, applyBrand, label, esc, plaque, markerIcon, normalize, valid, safeUrl, el, link, bounds, makeMap, markdown };
})();
window.FFB.applyBrand();
