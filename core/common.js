'use strict';
window.FFB = (() => {
    const types = window.FFBCategories;
    const langs = FFBConfig.langs;
    const { version, brand } = FFBConfig;
    const $ = s => document.querySelector(s);
    // English is the canonical default for marker and preset names; the public UI passes its selected locale explicitly.
    function label(type, lang = 'en') {
        const labels = types[type] || types.other;
        const index = langs.indexOf(lang);
        return labels[1 + (index < 0 ? langs.indexOf('en') : index)];
    }
    // Legacy generic names were generated from the Ukrainian category label. Only
    // exact matches are displayed in English; custom names and saved presets stay intact.
    function pointName(p) {
        const name = String(p?.name ?? '');
        const labels = types[p?.type];
        if (!p?.presetId && labels && name.trim() === labels[1])
            return label(p.type);
        return name;
    }
    function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
    function plaque(type, block = '', appearance = null) { return FFBMarkers.render(type, block, appearance); }
    function markerIcon(p) { const size = FFBMarkers.clean(p.appearance, p.type, p.block).size; return L.divIcon({ className: 'poi-marker', html: plaque(p.type, p.block, p.appearance), iconSize: [size, size], iconAnchor: [size / 2, size / 2], tooltipAnchor: [0, -size / 2] }); }
    function coordinate(v) {
        if (typeof v !== 'number' && typeof v !== 'string')
            return null;
        if (typeof v === 'string' && !v.trim())
            return null;
        const n = Number(v);
        return Number.isFinite(n) ? n : null;
    }
    function normalize(p) { p = p || {}; const type = Object.hasOwn(types, p.type || p.icon) ? (p.type || p.icon) : 'other'; const block = String(p.block || (type === 'block' && p.appearance?.kind === 'text' ? p.appearance.text || 'J' : '')); return { ...p, id: String(p.id || ''), type, name: String(p.name || ''), block, lat: coordinate(p.lat), lon: coordinate(p.lon), address: String(p.address || ''), website: String(p.website || ''), phone: String(p.phone || ''), hours: Object.fromEntries(langs.map(l => [l, String(p.hours?.[l] || '')])), article: Object.fromEntries(langs.map(l => [l, String(p.article?.[l] || '')])), ...(p.appearance ? { appearance: FFBMarkers.clean(p.appearance, type, block) } : {}), ...(p.presetId ? { presetId: String(p.presetId) } : {}) }; }
    function valid(p) { return !!(p.id?.trim() && p.name?.trim()) && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180; }
    function safeUrl(s) {
        try {
            const u = new URL(s);
            return ['https:', 'http:'].includes(u.protocol) ? u.href : '';
        }
        catch {
            return '';
        }
    }
    function el(tag, txt, cls) {
        const n = document.createElement(tag);
        if (txt != null)
            n.textContent = txt;
        if (cls)
            n.className = cls;
        return n;
    }
    function link(txt, url) { const a = el('a', txt); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; }
    const bounds = FFBConfig.bounds;
    function bindBoundary(map, boundary) {
        const b = $('#boundary');
        b.onclick = () => {
            const on = map.hasLayer(boundary);
            if (on)
                map.removeLayer(boundary);
            else
                boundary.addTo(map);
            b.setAttribute('aria-pressed', String(!on));
        };
    }
    function download(name, text, mime) { const url = URL.createObjectURL(new Blob([text], { type: mime })); const a = el('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000); }
    function applyBrand() { document.querySelectorAll('[data-version]').forEach(n => n.textContent = 'v' + version); document.querySelectorAll('[data-brand]').forEach(n => n.textContent = brand); document.title = document.title.replace(/\s+v?[0-9]+(?:\.[0-9]+)+$/, '') + ' ' + version; }
    function makeMap({ compactAttribution = false, initialView = null } = {}) { const map = L.map('map', { zoomControl: true, minZoom: FFBConfig.minZoom, maxZoom: FFBConfig.maxZoom }); if (initialView) initialView(map); else map.fitBounds(bounds); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: FFBConfig.maxZoom, referrerPolicy: 'strict-origin-when-cross-origin', attribution: compactAttribution ? '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>' }).addTo(map); const boundary = L.tileLayer.wms('https://geoservices.bayern.de/od/wms/alkis/v1/verwaltungsgrenzen?', { layers: 'by_alkis_kreis_grenze', format: 'image/png', transparent: true, version: '1.1.1', opacity: .8, maxZoom: FFBConfig.maxZoom, attribution: compactAttribution ? '<a href="about.html#map-sources" title="Bayerische Vermessungsverwaltung – CC BY 4.0">Bayern · CC BY 4.0</a>' : '<a href="https://geodatenonline.bayern.de/geodatenonline/seiten/wms_verw">Bayerische Vermessungsverwaltung</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>' }); boundary.addTo(map); return { map, boundary }; }
    // Safe Markdown subset: headings, paragraphs, lists, bold, emphasis, links. Never inject raw article HTML.
    function inline(parent, s) {
        const re = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
        let at = 0;
        for (const m of s.matchAll(re)) {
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
        }
        parent.append(document.createTextNode(s.slice(at)));
    }
    function markdown(parent, text) {
        let list = null;
        for (const raw of text.replace(/\r/g, '').split('\n')) {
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
        }
    }
    return { version, brand, types, langs, $, coordinate, bindBoundary, download, applyBrand, label, pointName, esc, plaque, markerIcon, normalize, valid, safeUrl, el, link, bounds, makeMap, markdown };
})();
window.FFB.applyBrand();
