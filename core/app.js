'use strict';
const F = window.FFB, $ = F.$, words = FFBI18n;
const platform = window.FFBPlatform;
const runtime = window.FFBRuntime;
let lang = runtime.language();
const t = k => words[lang][k] || k;
const stopLabel = () => browserTracking ? 'stop' : 'clearLocation';
const places = FFBData.validatePlaces(window.PLACES);
const searchIndex = new Map(FFBConfig.langs.map(l => [l, new Map(places.map(p => [p.id, [F.pointName(p), p.name, p.address, F.label(p.type, l), p.article[l]].join(' ').toLowerCase()]))]));
const plaqueCache = new Map();
function pointPlaque(p) { if (!plaqueCache.has(p.id)) plaqueCache.set(p.id, F.plaque(p.type, p.block, p.appearance)); return plaqueCache.get(p.id); }
let lastDistanceSort = 0, filtersLang = null, filtersSelection = null, locationRequest = 0, browserTracking = false;
let catalogSignature = null;
let selected = null, filter = 'all', position = null, tracking = false, firstFix = false, dot, circle, status = '', accuracy = 0;
const Z = window.FFBZones;
// Establish the final regional viewport before either tile layer is attached.
const { map } = F.makeMap({ compactAttribution: true, initialView: Z.openView }), layer = L.layerGroup().addTo(map), markers = new Map();
// Leaflet's optional branding is omitted; all layer attribution remains visible.
map.attributionControl?.setPrefix(false);
const zoneLayer = L.layerGroup().addTo(map);
let zones = Z.empty(), zoneError = false, hierarchy = Z.hierarchy(zones,places), filteredIds = new Set();
const zoneViews = new Map();
Z.updateCityArtScale(map);
const refreshLabels = Z.declutter(map, zoneLayer);
let displayedLevel = null, pendingZoomLevel = null;
function levelEntries(level) {
    const entries=[];
    for (const f of zones.features) {
        const view=zoneViews.get(f.properties.id);
        if(view) entries.push([zoneLayer,view,hierarchy.zoneVisible(f,level)]);
    }
    for (const [id,m] of markers) entries.push([layer,m,filteredIds.has(id)&&hierarchy.pointVisible(id,level)]);
    return entries;
}
function syncLevel() {
    const level = Z.levelAtZoom(map.getZoom());
    // During a CSS zoom animation, do not re-add outgoing layers, even if a
    // search/filter/language update happens before the destination is reached.
    if(pendingZoomLevel!==null && pendingZoomLevel!==level) {
        Z.removeHiddenLayers(levelEntries(pendingZoomLevel));
        return;
    }
    Z.syncVisibleLayers(levelEntries(level));
    displayedLevel=level;
    if(selected&&!hierarchy.pointVisible(selected,level)) closeArticle();
    $('#zoomLevel').textContent=words[lang].zoom[level-1]+(zoneError?' · '+words[lang].zoom[4]:'');
    refreshLabels();
}
function renderZones() {
    for(const f of zones.features) {
        const id=f.properties.id;
        let view=zoneViews.get(id);
        const bounds=L.latLngBounds(Z.latlngs(f));
        const activate=()=>{
            closeArticle();
            const target=Z.zooms[f.properties.level];
            const fit=map.getBoundsZoom(bounds,false,L.point(40,40));
            map.flyTo(bounds.getCenter(),Math.min(FFBConfig.maxZoom,Math.max(target,Math.min(fit,(Z.zooms[f.properties.level+1]||FFBConfig.maxZoom+1)-1))));
        };
        if(!view) {
            if(f.properties.level===1) {
                // A real point marker, positioned by Leaflet without geographic
                // image scaling; the geometry is used only for hierarchy/bounds.
                view=L.marker(bounds.getCenter(),{icon:Z.cityIcon(f,lang,activate),interactive:false,keyboard:false});
            } else {
                view=L.polygon(Z.latlngs(f),Z.style(f));
                view.bindTooltip(Z.label(f,lang),{permanent:true,direction:'center',className:'zone-label',opacity:1});
                view.on('click',activate);
            }
            zoneViews.set(id,view);
        } else if(f.properties.level===1) {
            view.setIcon(Z.cityIcon(f,lang,activate));
        } else {
            view.setTooltipContent(Z.label(f,lang));
        }
    }
    syncLevel();
}
// Wheel/button animation reports its destination before the actual zoom changes.
// Remove incompatible layers before the transition starts. Pinch/fly zooms report
// fractional zoom levels continuously; update only when a level boundary is crossed.
map.on('zoomanim',e=>{
    Z.updateCityArtScale(map,e.zoom);
    pendingZoomLevel=Z.levelAtZoom(e.zoom);
    if(pendingZoomLevel!==displayedLevel) Z.removeHiddenLayers(levelEntries(pendingZoomLevel));
});
map.on('zoom',()=>{
    Z.updateCityArtScale(map);
    if(Z.levelAtZoom(map.getZoom())!==displayedLevel) syncLevel();
});
map.on('zoomend',()=>{Z.updateCityArtScale(map);pendingZoomLevel=null;syncLevel();});
Z.load().then(data=>{zones=data;hierarchy=Z.hierarchy(zones,places);render(true);}).catch(()=>{zoneError=true;syncLevel();});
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
    const visible = places.filter(p => (filter === 'all' || p.type === filter) && searchIndex.get(lang).get(p.id).includes(q));
    if (position)
        {
        const distances = new Map(visible.map(p => [p.id, map.distance(position, [p.lat, p.lon])]));
        visible.sort((a, b) => distances.get(a.id) - distances.get(b.id));
    }
    filteredIds = new Set(visible.map(p => p.id));
    // Only rebuild the catalog when its language, contents or order changes.
    const signature = JSON.stringify([lang,visible.map(p => p.id)]);
    const rebuildCatalog = signature !== catalogSignature;
    const results = rebuildCatalog ? document.createDocumentFragment() : null;
    for (const p of visible) {
        let m = markers.get(p.id);
        if (!m) {
            m = L.marker([p.lat, p.lon], { icon: F.markerIcon(p), title: F.pointName(p), alt: F.pointName(p), riseOnHover: true });
            m.bindTooltip(F.el('span', F.pointName(p)));
            // Restore point tooltips when reopened after an atomic level change.
            m.on('tooltipopen', e=>{const el=e.tooltip.getElement();if(el) el.style.visibility='visible';});
            m.on('click', () => showArticle(p));
            markers.set(p.id, m);
        }

        if (rebuildCatalog) {
            const b = F.el('button', null, 'result');
            b.innerHTML = pointPlaque(p);
            b.append(F.el('span', F.pointName(p)));
            b.onclick = () => { map.setView([p.lat, p.lon], Math.max(16, hierarchy.pointZoom(p), map.getZoom())); showArticle(p); };
            results.append(b);
        }
    }
    if (rebuildCatalog) {
        if (!visible.length) results.append(F.el('p', t('empty'), 'muted'));
        $('#results').replaceChildren(results);
        catalogSignature = signature;
    }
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
// A desktop catalog and place panel may both be open before a rotation or resize.
// Retain the selected place, but never let both panels consume the narrow map.
window.addEventListener('resize', () => {
    if (innerWidth <= 720 && !$('#articlePanel').hidden && !$('#catalog').hidden) {
        $('#catalog').hidden = true;
        resize();
    }
});
let searchFrame = 0;
$('#search').oninput = () => { if (!searchFrame) searchFrame = requestAnimationFrame(() => { searchFrame = 0; render(); }); };
$('#reset').onclick = () => { closeArticle(); Z.openView(map); };
document.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => {
    if (lang === b.dataset.lang || !runtime.saveLanguage(b.dataset.lang)) return;
    lang = b.dataset.lang;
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
        map.setView(position, Math.max(map.getZoom(), Z.zooms[2]));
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
runtime.registerServiceWorker();
render(true);
window.FFBMapContext = { map, editor: false, getLang: () => lang };

platform?.attach({ map, canGoBack: () => !$('#articlePanel').hidden || !$('#catalog').hidden || map.getZoom() >= Z.zooms[2], goBack: () => { if (!$('#articlePanel').hidden) closeArticle(); else if (!$('#catalog').hidden) $('#closeCatalog').click(); else Z.openView(map); } });
