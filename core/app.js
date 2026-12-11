'use strict';
const F = window.FFB, $ = F.$, words = FFBI18n;
const platform = window.FFBPlatform;
let lang = platform?.language() || 'uk';
try {
    const l = localStorage.getItem('ffb-language');
    if (words[l])
        lang = l;
}
catch { }
const t = k => words[lang][k] || k;
const stopLabel = () => browserTracking ? 'stop' : 'clearLocation';
const places = FFBData.validatePlaces(window.PLACES);
let lastDistanceSort = 0, filtersLang = null, filtersSelection = null, locationRequest = 0, browserTracking = false;
let selected = null, filter = 'all', position = null, tracking = false, firstFix = false, dot, circle, status = '', accuracy = 0;
const { map, boundary } = F.makeMap(), layer = L.layerGroup().addTo(map), markers = new Map();
const Z = window.FFBZones, zoneLayer = L.layerGroup(), outsideLayer = L.layerGroup().addTo(map);
let zones = Z.empty(), zoneError = false, zonedIds = new Set();
// GeoJSON rings are [longitude, latitude]; points on an edge belong to the zone.
function containsPoint(ring, lon, lat) {
    let inside = false;
    for (let i = 0, j = ring.length - 2; i < ring.length - 1; j = i++) {
        const [ax, ay] = ring[j], [bx, by] = ring[i];
        const cross = (lon - ax) * (by - ay) - (lat - ay) * (bx - ax);
        if (Math.abs(cross) <= 1e-12 && lon >= Math.min(ax, bx) - 1e-9 && lon <= Math.max(ax, bx) + 1e-9 && lat >= Math.min(ay, by) - 1e-9 && lat <= Math.max(ay, by) + 1e-9)
            return true;
        if ((ay > lat) !== (by > lat) && lon < ax + (bx - ax) * (lat - ay) / (by - ay))
            inside = !inside;
    }
    return inside;
}
function classifyPlaces() {
    zonedIds = new Set(places.filter(p => zones.features.some(f => containsPoint(f.geometry.coordinates[0], p.lon, p.lat))).map(p => p.id));
}
const zonePolygons = new Map();
// Public map: prevent zooming out beyond the regional overview.
map.setMinZoom(FFBConfig.minZoom);
Z.openView(map);
const refreshLabels = Z.declutter(map, zoneLayer);
function syncLevel() {
    const local = map.getZoom() >= Z.threshold;
    const add = local ? layer : zoneLayer, remove = local ? zoneLayer : layer;
    if (map.hasLayer(remove))
        map.removeLayer(remove);
    if (!map.hasLayer(add))
        add.addTo(map);
    if (!local && selected && zonedIds.has(selected))
        closeArticle();
    $('#zoomLevel').textContent = words[lang].zoom[local ? 1 : 0] + (!local && (zoneError || !zones.features.length) ? ' · ' + words[lang].zoom[zoneError ? 3 : 2] : '');
    refreshLabels();
}
function renderZones() {
    for (const f of zones.features) {
        const existing = zonePolygons.get(f.properties.id);
        if (existing) {
            if (existing.setTooltipContent)
                existing.setTooltipContent(Z.label(f, lang));
            else
                existing.bindTooltip(Z.label(f, lang), { permanent: true, direction: 'center', className: 'zone-label', opacity: 1 });
            continue;
        }
        const p = L.polygon(Z.latlngs(f), Z.style(f)).addTo(zoneLayer);
        zonePolygons.set(f.properties.id, p);
        p.bindTooltip(Z.label(f, lang), { permanent: true, direction: 'center', className: 'zone-label', opacity: 1 });
        p.on('click', () => { closeArticle(); const bounds = p.getBounds(); map.flyTo(bounds.getCenter(), Math.max(Z.threshold, Math.min(FFBConfig.maxZoom, map.getBoundsZoom(bounds, false, L.point(40, 40))))); });
    }
    syncLevel();
}
map.on('zoomend', syncLevel);
Z.load().then(data => { zones = data; classifyPlaces(); render(true); }).catch(() => { zoneError = true; syncLevel(); });
function resize() { requestAnimationFrame(() => map.invalidateSize({ pan: false })); }
function statusText(k) { status = k; $('#status').textContent = k ? (k === 'accuracy' ? `${t(k)}: ±${Math.round(accuracy)} m` : t(k)) : ''; }
function closeArticle() {
    selected = null;
    $('#articlePanel').hidden = true;
    for (const m of markers.values())
        m.getElement()?.classList.remove('selected');
    resize();
}
// Each optional field is rendered as a complete section, or omitted entirely.
function renderArticleBody(body, p) {
    function section(key, value, markdown = false) {
        const text = String(value ?? '').trim();
        if (!text) return;
        const block = F.el('section', null, 'article-field');
        block.append(F.el('h3', t(key) + ':', 'article-field-title'));
        if (markdown) {
            const content = F.el('div', null, 'article-description');
            F.markdown(content, text);
            block.append(content);
        } else {
            block.append(F.el('p', text, 'article-field-value'));
        }
        body.append(block);
    }
    section('address', p.address);
    section('hours', p.hours?.[lang]);
    section('phone', p.phone);
    const links = F.el('div', null, 'links');
    links.append(F.link(t('route'), 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(`${p.lat},${p.lon}`)));
    const website = F.safeUrl(String(p.website ?? '').trim());
    if (website) links.append(F.link(t('site'), website));
    body.append(links);
    section('description', p.article?.[lang], true);
}
function showArticle(p, pan = true) {
    selected = p.id;
    $('#articlePanel').hidden = false;
    if (innerWidth <= 720)
        $('#catalog').hidden = true;
    $('#articleTitle').innerHTML = F.plaque(p.type, p.block, p.appearance);
    $('#articleTitle').append(F.el('h2', F.pointName(p)));
    const body = $('#articleBody');
    body.replaceChildren();
    renderArticleBody(body, p);
    body.scrollTop = 0;
    $('#articlePanel').scrollTop = 0;
    for (const [id, m] of markers)
        m.getElement()?.classList.toggle('selected', id === p.id);
    resize();
    if (pan)
        requestAnimationFrame(() => map.panTo([p.lat, p.lon]));
}
function render(updateZones = false) {
    if (document.documentElement.lang !== lang)
        document.documentElement.lang = lang;
    document.querySelectorAll('[data-t]').forEach(n => n.textContent = t(n.dataset.t));
    document.querySelectorAll('[data-lang]').forEach(b => { b.classList.toggle('active', b.dataset.lang === lang); b.setAttribute('aria-pressed', String(b.dataset.lang === lang)); });
    $('#search').placeholder = t('search');
    $('#locate').textContent = t(tracking ? stopLabel() : 'locate');
    $('#closeArticle').ariaLabel = $('#closeCatalog').ariaLabel = t('close');
    const filters = $('#filters');
    if (filtersLang !== lang || filtersSelection !== filter) {
        filtersLang = lang;
        filtersSelection = filter;
        filters.replaceChildren();
        for (const type of ['all', ...Object.keys(F.types)]) {
            const b = F.el('button', null, 'chip' + (type === filter ? ' active' : ''));
            if (type !== 'all')
                b.innerHTML = F.plaque(type);
            b.append(document.createTextNode(type === 'all' ? t('all') : F.label(type, lang)));
            b.onclick = () => { filter = type; render(); };
            filters.append(b);
        }
    }
    const q = $('#search').value.toLowerCase().trim();
    const visible = places.filter(p => (filter === 'all' || p.type === filter) && [F.pointName(p), p.name, p.address, F.label(p.type, lang), p.article[lang]].join(' ').toLowerCase().includes(q));
    if (position)
        visible.sort((a, b) => map.distance(position, [a.lat, a.lon]) - map.distance(position, [b.lat, b.lon]));
    const ids = new Set(visible.map(p => p.id));
    for (const [id, m] of markers)
        if (!ids.has(id)) {
            layer.removeLayer(m);
            outsideLayer.removeLayer(m);
        }
    $('#results').replaceChildren();
    for (const p of visible) {
        let m = markers.get(p.id);
        if (!m) {
            m = L.marker([p.lat, p.lon], { icon: F.markerIcon(p), title: F.pointName(p), alt: F.pointName(p), riseOnHover: true });
            m.bindTooltip(F.el('span', F.pointName(p)));
            m.on('click', () => showArticle(p));
            markers.set(p.id, m);
        }
        const target = zonedIds.has(p.id) ? layer : outsideLayer;
        const other = target === layer ? outsideLayer : layer;
        if (other.hasLayer(m))
            other.removeLayer(m);
        if (!target.hasLayer(m))
            m.addTo(target);
        const b = F.el('button', null, 'result');
        b.innerHTML = F.plaque(p.type, p.block, p.appearance);
        b.append(F.el('span', F.pointName(p)));
        b.onclick = () => { map.setView([p.lat, p.lon], Math.max(16, map.getZoom())); showArticle(p); };
        $('#results').append(b);
    }
    if (!visible.length)
        $('#results').append(F.el('p', t('empty'), 'muted'));
    if (selected) {
        const p = visible.find(p => p.id === selected);
        if (!p)
            closeArticle();
        else if (updateZones)
            showArticle(p, false);
    }
    statusText(status);
    if (updateZones)
        renderZones();
    else
        syncLevel();
}
$('#toggleCatalog').onclick = () => {
    $('#catalog').hidden = !$('#catalog').hidden;
    if (!$('#catalog').hidden && innerWidth <= 720)
        closeArticle();
    resize();
};
$('#closeCatalog').onclick = () => { $('#catalog').hidden = true; resize(); };
$('#closeArticle').onclick = closeArticle;
$('#search').oninput = () => render();
$('#reset').onclick = () => { closeArticle(); Z.openView(map); };
F.bindBoundary(map, boundary);
document.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => {
    lang = b.dataset.lang;
    try {
        localStorage.setItem('ffb-language', lang);
    }
    catch { }
    render(true);
});
function stop() {
    tracking = false;
    locationRequest++;
    if (browserTracking) map.stopLocate();
    browserTracking = false;
    if (dot)
        map.removeLayer(dot);
    if (circle)
        map.removeLayer(circle);
    dot = circle = null;
    position = null;
    lastDistanceSort = 0;
    statusText('');
    render();
}
$('#locate').onclick = () => {
    if (tracking) {
        stop();
        return;
    }
    tracking = true;
    firstFix = true;
    statusText('waiting');
    const request = ++locationRequest;
    const active = () => tracking && request === locationRequest;
    const browser = () => {
        if (!active()) return;
        browserTracking = true;
        $('#locate').textContent = t(stopLabel());
        map.locate({ watch: true, setView: false, enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 });
    };
    $('#locate').textContent = t(stopLabel());
    if (platform?.nativeLocation) {
        platform.requestLocation(p => {
            if (!active()) return;
            if (!p) { stop(); statusText('error'); return; }
            showLocation({ latlng: L.latLng(p.lat, p.lng), accuracy: p.accuracy });
        }, browser);
    } else browser();
};
function showLocation(e) {
    if (!tracking) return;
    position = e.latlng;
    accuracy = Number.isFinite(e.accuracy) && e.accuracy >= 0 ? e.accuracy : null;
    if (!dot) {
        dot = L.circleMarker(position, { radius: 8, color: 'white', weight: 3, fillColor: '#147af3', fillOpacity: 1, interactive: false }).addTo(map);
        circle = L.circle(position, { radius: accuracy ?? 0, color: '#147af3', fillOpacity: .12, weight: 1, interactive: false }).addTo(map);
    }
    else {
        dot.setLatLng(position);
        circle.setLatLng(position).setRadius(accuracy ?? 0);
    }
    if (firstFix) {
        map.setView(position, Math.max(map.getZoom(), Z.threshold));
        firstFix = false;
    }
    statusText(accuracy === null ? 'locationFound' : 'accuracy');
    if (!lastDistanceSort || Date.now() - lastDistanceSort > 3000) {
        lastDistanceSort = Date.now();
        render();
    }
}
map.on('locationfound', e => { if (browserTracking) showLocation(e); });
map.on('locationerror', () => {
    if (tracking && browserTracking) {
        stop();
        statusText('error');
    }
});
if (!platform?.telegram && 'serviceWorker' in navigator && location.protocol !== 'file:')
    navigator.serviceWorker.register('./sw.js').catch(() => { });
render(true);
window.FFBMapContext = { map, editor: false, getLang: () => lang };

platform?.attach({ map, canGoBack: () => !$('#articlePanel').hidden || !$('#catalog').hidden || map.getZoom() >= Z.threshold, goBack: () => { if (!$('#articlePanel').hidden) closeArticle(); else if (!$('#catalog').hidden) $('#closeCatalog').click(); else Z.openView(map); } });
