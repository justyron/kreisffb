'use strict';
const F = window.FFB, $ = F.$, words = { uk: ['Каталог', 'Моя геопозиція', 'Округ FFB', 'Межі', 'Встановити застосунок', 'Про карту', 'Геолокація працює лише після дозволу браузера.', 'Незалежний довідник. Інформацію перевіряйте в організаціях.', 'iPhone: Поділитися → На початковий екран.\nAndroid: меню → Встановити.', 'Пошук…', 'Усі', 'Тут буде текст.', 'Маршрут', 'Сайт', 'Зупинити GPS', 'Визначення місцеположення…', 'Не вдалося визначити місцеположення.', 'Точність', 'Нічого не знайдено', 'Закрити'], de: ['Verzeichnis', 'Mein Standort', 'Landkreis FFB', 'Grenzen', 'App installieren', 'Über die Karte', 'Standort nur nach Browserfreigabe.', 'Unabhängiges Verzeichnis. Angaben bei der Einrichtung prüfen.', 'iPhone: Teilen → Zum Home-Bildschirm.\nAndroid: Menü → Installieren.', 'Suchen…', 'Alle', 'Hier wird der Text stehen.', 'Route', 'Website', 'GPS stoppen', 'Standort wird ermittelt…', 'Standort nicht verfügbar.', 'Genauigkeit', 'Keine Ergebnisse', 'Schließen'], en: ['Directory', 'My location', 'District FFB', 'Boundaries', 'Install app', 'About', 'Location requires browser permission.', 'Independent directory. Verify information with each organisation.', 'iPhone: Share → Add to Home Screen.\nAndroid: menu → Install.', 'Search…', 'All', 'The text will appear here.', 'Directions', 'Website', 'Stop GPS', 'Finding your location…', 'Location unavailable.', 'Accuracy', 'No results', 'Close'] };
const keys = ['catalog', 'locate', 'reset', 'boundary', 'install', 'about', 'privacy', 'disclaimer', 'installHelp', 'search', 'all', 'placeholder', 'route', 'site', 'stop', 'waiting', 'error', 'accuracy', 'empty', 'close'];
let lang = 'uk';
try {
    const l = localStorage.getItem('ffb-language');
    if (words[l])
        lang = l;
}
catch { }
const t = k => words[lang][keys.indexOf(k)] || k;
const places = (window.PLACES || []).map(F.normalize).filter(F.valid);
let lastDistanceSort = 0;
let selected = null, filter = 'all', position = null, tracking = false, firstFix = false, dot, circle, status = '', accuracy = 0;
const { map, boundary } = F.makeMap(), layer = L.layerGroup().addTo(map), markers = new Map();
const Z = window.FFBZones, zoneLayer = L.layerGroup(), zoomWords = { uk: ['Регіональний рівень', 'Локальний рівень', 'Території ще не додано — наблизь карту для перегляду точок.', 'Не вдалося завантажити території — наблизь карту для перегляду точок.'], de: ['Regionale Ansicht', 'Lokale Ansicht', 'Noch keine Gebiete — zum Anzeigen der Orte hineinzoomen.', 'Gebiete konnten nicht geladen werden — bitte hineinzoomen.'], en: ['Regional view', 'Local view', 'No areas yet — zoom in to see places.', 'Areas could not be loaded — please zoom in.'] };
let zones = Z.empty(), zoneError = false;
// Public map: prevent zooming out beyond the regional overview.
map.setMinZoom(10);
Z.openView(map);
const refreshLabels = Z.declutter(map, zoneLayer);
function syncLevel() { const local = map.getZoom() >= Z.threshold; const add = local ? layer : zoneLayer, remove = local ? zoneLayer : layer; if (map.hasLayer(remove))
    map.removeLayer(remove); if (!map.hasLayer(add))
    add.addTo(map); if (!local && selected)
    closeArticle(); $('#zoomLevel').textContent = zoomWords[lang][local ? 1 : 0] + (!local && (zoneError || !zones.features.length) ? ' · ' + zoomWords[lang][zoneError ? 3 : 2] : ''); refreshLabels(); }
function renderZones() { zoneLayer.clearLayers(); for (const f of zones.features) {
    const p = L.polygon(Z.latlngs(f), Z.style(f)).addTo(zoneLayer);
    p.bindTooltip(Z.label(f, lang), { permanent: true, direction: 'center', className: 'zone-label', opacity: 1 });
    p.on('click', () => { closeArticle(); const bounds = p.getBounds(); map.flyTo(bounds.getCenter(), Math.max(Z.threshold, Math.min(19, map.getBoundsZoom(bounds, false, L.point(40, 40))))); });
} syncLevel(); }
map.on('zoomend', syncLevel);
Z.load().then(data => { zones = data; renderZones(); }).catch(() => { zoneError = true; syncLevel(); });
function resize() { requestAnimationFrame(() => map.invalidateSize({ pan: false })); }
function statusText(k) { status = k; $('#status').textContent = k ? (k === 'accuracy' ? `${t(k)}: ±${Math.round(accuracy)} m` : t(k)) : ''; }
function closeArticle() { selected = null; $('#articlePanel').hidden = true; for (const m of markers.values())
    m.getElement()?.classList.remove('selected'); resize(); }
function showArticle(p, pan = true) { selected = p.id; $('#articlePanel').hidden = false; if (innerWidth <= 720)
    $('#catalog').hidden = true; $('#articleTitle').innerHTML = F.plaque(p.type, p.block); $('#articleTitle').append(F.el('h2', p.name)); const body = $('#articleBody'); body.replaceChildren(); if (p.address)
    body.append(F.el('p', p.address, 'meta')); if (p.hours[lang])
    body.append(F.el('p', p.hours[lang], 'meta')); if (p.phone)
    body.append(F.el('p', p.phone, 'meta')); const links = F.el('div', null, 'links'); links.append(F.link(t('route'), 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(`${p.lat},${p.lon}`))); if (F.safeUrl(p.website))
    links.append(F.link(t('site'), F.safeUrl(p.website))); body.append(links); if (p.article[lang].trim())
    F.markdown(body, p.article[lang]);
else
    body.append(F.el('p', t('placeholder'), 'placeholder')); body.scrollTop = 0; $('#articlePanel').scrollTop = 0; for (const [id, m] of markers)
    m.getElement()?.classList.toggle('selected', id === p.id); resize(); if (pan)
    requestAnimationFrame(() => map.panTo([p.lat, p.lon])); }
function render(updateZones = false) { if (document.documentElement.lang !== lang) document.documentElement.lang = lang; document.querySelectorAll('[data-t]').forEach(n => n.textContent = t(n.dataset.t)); document.querySelectorAll('[data-lang]').forEach(b => { b.classList.toggle('active', b.dataset.lang === lang); b.setAttribute('aria-pressed', String(b.dataset.lang === lang)); }); $('#search').placeholder = t('search'); $('#locate').textContent = t(tracking ? 'stop' : 'locate'); $('#closeArticle').ariaLabel = $('#closeCatalog').ariaLabel = t('close'); const filters = $('#filters'); filters.replaceChildren(); for (const type of ['all', ...Object.keys(F.types)]) {
    const b = F.el('button', null, 'chip' + (type === filter ? ' active' : ''));
    if (type !== 'all')
        b.innerHTML = F.plaque(type);
    b.append(document.createTextNode(type === 'all' ? t('all') : F.label(type, lang)));
    b.onclick = () => { filter = type; render(); };
    filters.append(b);
} const q = $('#search').value.toLowerCase().trim(); const visible = places.filter(p => (filter === 'all' || p.type === filter) && [p.name, p.address, F.label(p.type, lang), p.article[lang]].join(' ').toLowerCase().includes(q)); if (position)
    visible.sort((a, b) => map.distance(position, [a.lat, a.lon]) - map.distance(position, [b.lat, b.lon])); const ids = new Set(visible.map(p => p.id)); for (const [id, m] of markers)
    if (!ids.has(id))
        layer.removeLayer(m); $('#results').replaceChildren(); for (const p of visible) {
    let m = markers.get(p.id);
    if (!m) {
        m = L.marker([p.lat, p.lon], { icon: F.markerIcon(p), title: p.name, alt: p.name, riseOnHover: true });
        m.bindTooltip(F.el('span', p.name));
        m.on('click', () => showArticle(p));
        markers.set(p.id, m);
    }
    if (!layer.hasLayer(m))
        m.addTo(layer);
    const b = F.el('button', null, 'result');
    b.innerHTML = F.plaque(p.type, p.block);
    b.append(F.el('span', p.name));
    b.onclick = () => { map.setView([p.lat, p.lon], Math.max(16, map.getZoom())); showArticle(p); };
    $('#results').append(b);
} if (!visible.length)
    $('#results').append(F.el('p', t('empty'), 'muted')); if (selected) {
    const p = visible.find(p => p.id === selected);
    if (!p) closeArticle();
    else if (updateZones) showArticle(p, false);
} statusText(status); if (updateZones)
    renderZones();
else
    syncLevel(); }
$('#toggleCatalog').onclick = () => { $('#catalog').hidden = !$('#catalog').hidden; if (!$('#catalog').hidden && innerWidth <= 720)
    closeArticle(); resize(); };
$('#closeCatalog').onclick = () => { $('#catalog').hidden = true; resize(); };
$('#closeArticle').onclick = closeArticle;
$('#search').oninput = () => render();
$('#reset').onclick = () => { closeArticle(); Z.openView(map); };
F.bindBoundary(map, boundary);
document.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { lang = b.dataset.lang; try {
    localStorage.setItem('ffb-language', lang);
}
catch { } render(true); });
function stop() { tracking = false; map.stopLocate(); if (dot)
    map.removeLayer(dot); if (circle)
    map.removeLayer(circle); dot = circle = null; position = null; lastDistanceSort = 0; statusText(''); render(); }
$('#locate').onclick = () => { if (tracking) {
    stop();
    return;
} tracking = true; firstFix = true; statusText('waiting'); $('#locate').textContent = t('stop'); map.locate({ watch: true, setView: false, enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 }); };
map.on('locationfound', e => { if (!tracking)
    return; position = e.latlng; accuracy = e.accuracy; if (!dot) {
    dot = L.circleMarker(position, { radius: 8, color: 'white', weight: 3, fillColor: '#147af3', fillOpacity: 1, interactive: false }).addTo(map);
    circle = L.circle(position, { radius: accuracy, color: '#147af3', fillOpacity: .12, weight: 1, interactive: false }).addTo(map);
}
else {
    dot.setLatLng(position);
    circle.setLatLng(position).setRadius(accuracy);
} if (firstFix) {
    map.setView(position, Math.max(map.getZoom(), Z.threshold));
    firstFix = false;
} statusText('accuracy'); if (!lastDistanceSort || Date.now() - lastDistanceSort > 3000) {
    lastDistanceSort = Date.now();
    render();
} });
map.on('locationerror', () => { if (tracking) {
    stop();
    statusText('error');
} });
if ('serviceWorker' in navigator && location.protocol !== 'file:')
    navigator.serviceWorker.register('./sw.js').catch(() => { });
render(true);
window.FFBMapContext = { map, editor: false, getLang: () => lang };
