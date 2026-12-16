'use strict';
const F = window.FFB, Z = window.FFBZones, $ = F.$, draftStore = FFBStorage.editor('zones', Z.validate);
const { map, boundary } = F.makeMap(), savedLayer = L.layerGroup().addTo(map), editLayer = L.layerGroup().addTo(map);
Z.openView(map);
const refreshLabels = Z.declutter(map, savedLayer);
let data = Z.empty(), published = null, active = null, vertices = [], drawing = false, dirty = false, storageFailed = false, shape = null, ready = false;
const levelNames = {1:'Місто',2:'Район міста',3:'Зона району'};
const status = s => $('#status').textContent = s;
function store() {
    try {
        draftStore.save(data);
        storageFailed = false;
        return true;
    }
    catch (error) {
        storageFailed = true;
        status(error.message || 'Чернетка не збереглася у браузері. Експортуй GeoJSON.');
        return false;
    }
}
function confirmLeave() { return !dirty || confirm('Є незбережені зміни контуру або назви. Відкинути їх?'); }
function controls() { $('#new').disabled = !ready; $('#finish').disabled = !drawing || vertices.length < 3; $('#undo').disabled = !drawing || !vertices.length; $('#cancel').disabled = !active; $('#export').disabled = !ready; $('#import').disabled = false; $('#reload').disabled = false; $('#zoneFields').hidden = !active || drawing; $('#delete').disabled = !data.features.some(f => f.properties.id === active); $('#maparea').classList.toggle('placing', drawing); $('#count').textContent = data.features.length + ' зон'; }
let savedHierarchy = Z.hierarchy(data);
function drawSavedLayers() {
    savedLayer.clearLayers();
    const mode = $('#visibleLevel').value;
    const level = Z.levelAtZoom(map.getZoom());
    for (const f of data.features) {
        const id = f.properties.id;
        const show = mode === 'all' || (mode === 'auto' ? savedHierarchy.zoneVisible(f, level) : f.properties.level === Number(mode));
        if (id !== active && show) {
            const p = L.polygon(Z.latlngs(f), { ...Z.style(f), interactive: !drawing }).addTo(savedLayer);
            p.bindTooltip(Z.label(f), { permanent: true, direction: 'center', className: 'zone-label', opacity: 1 });
            p.on('click', () => select(f));
        }
    }
    refreshLabels();
}
function drawSaved() {
    savedHierarchy = Z.hierarchy(data);
    drawSavedLayers();
    $('#list').replaceChildren();
    for (const f of data.features) {
        const id = f.properties.id;
        const b = F.el('button', null, 'result' + (id === active ? ' active' : ''));
        const sw = F.el('span', null, 'zone-swatch');
        sw.style.background = f.properties.color;
        b.append(sw, F.el('span', [levelNames[f.properties.level], Z.name(f), Z.subtitle(f)].filter(Boolean).join(' / ')));
        b.onclick = () => select(f);
        $('#list').append(b);
    }
    controls();
}
$('#visibleLevel').onchange = drawSavedLayers;
map.on('zoomend', () => { if ($('#visibleLevel').value === 'auto') drawSavedLayers(); });
function refreshShape() {
    if (shape)
        editLayer.removeLayer(shape);
    shape = null;
    if (vertices.length >= 2) {
        const opt = { color: $('#color').value, weight: 2, fillOpacity: Number($('#opacity').value) / 100, interactive: false };
        shape = (drawing ? L.polyline(vertices, opt) : L.polygon(vertices, opt)).addTo(editLayer);
    }
}
function drawEdit() { editLayer.clearLayers(); shape = null; refreshShape(); vertices.forEach((v, i) => { const m = L.marker(v, { icon: L.divIcon({ className: 'zone-vertex', iconSize: [12, 12], iconAnchor: [6, 6] }), draggable: true, bubblingMouseEvents: false }).addTo(editLayer); m.on('drag', () => { vertices[i] = m.getLatLng(); dirty = true; refreshShape(); }); m.on('dragend', () => { vertices[i] = m.getLatLng(); dirty = true; refreshShape(); }); }); controls(); }
function resetFields() {
    $('#level').value = '2';
    for (const l of Z.langs) {
        $('#' + l).value = '';
        $('#sub-' + l).value = '';
    }
    $('#color').value = '#315b91';
    $('#opacity').value = '23';
    $('#opacityValue').textContent = '23%';
}
function cancel() { active = null; vertices = []; drawing = false; dirty = false; drawEdit(); drawSaved(); status(''); }
function select(f) {
    if (!confirmLeave())
        return;
    active = f.properties.id;
    vertices = Z.latlngs(f).map(v => L.latLng(v));
    drawing = false;
    dirty = false;
    for (const l of Z.langs) {
        $('#' + l).value = f.properties.name[l];
        $('#sub-' + l).value = Z.subtitle(f, l);
    }
    $('#level').value = String(f.properties.level);
    $('#color').value = f.properties.color;
    $('#opacity').value = Math.round(f.properties.opacity * 100);
    $('#opacityValue').textContent = $('#opacity').value + '%';
    drawEdit();
    drawSaved();
    map.fitBounds(L.latLngBounds(vertices), { padding: [35, 35], maxZoom: 19 });
    status('Перетягуй вершини або змінюй назву та колір.');
}
$('#new').onclick = () => {
    if (!confirmLeave())
        return;
    active = globalThis.crypto?.randomUUID?.() || 'z-' + Date.now();
    vertices = [];
    drawing = true;
    dirty = true;
    resetFields();
    drawEdit();
    drawSaved();
    status('Натискай на кути території. Щонайменше три вершини.');
};
map.on('click', e => {
    if (!drawing)
        return;
    vertices.push(e.latlng);
    dirty = true;
    drawEdit();
    status('Вершин: ' + vertices.length);
});
$('#finish').onclick = () => {
    if (vertices.length < 3)
        return;
    drawing = false;
    dirty = true;
    drawEdit();
    drawSavedLayers();
    status('Заповни назву й збережи територію.');
};
$('#undo').onclick = () => {
    if (drawing) {
        vertices.pop();
        drawEdit();
    }
};
$('#cancel').onclick = () => {
    if (confirmLeave())
        cancel();
};
$('#redraw').onclick = () => {
    if (!confirm('Перемалювати контур цієї території? Старий залишиться в базі до збереження.'))
        return;
    vertices = [];
    drawing = true;
    dirty = true;
    drawEdit();
    drawSaved();
    status('Малюй новий контур.');
};
for (const l of Z.langs) {
    $('#' + l).oninput = () => dirty = true;
    $('#sub-' + l).oninput = () => dirty = true;
}
$('#level').onchange = () => dirty = true;
$('#color').oninput = () => { dirty = true; refreshShape(); };
$('#opacity').oninput = () => { dirty = true; $('#opacityValue').textContent = $('#opacity').value + '%'; refreshShape(); };
$('#zoneFields').onsubmit = e => {
    e.preventDefault();
    try {
        const ring = vertices.map(v => [+v.lng.toFixed(7), +v.lat.toFixed(7)]);
        if (ring.length < 3)
            throw Error();
        ring.push([...ring[0]]);
        const f = { type: 'Feature', properties: { id: active, level: Number($('#level').value), name: Object.fromEntries(Z.langs.map(l => [l, $('#' + l).value.trim()])), subtitle: Object.fromEntries(Z.langs.map(l => [l, $('#sub-' + l).value.trim()])), color: $('#color').value, opacity: Number($('#opacity').value) / 100 }, geometry: { type: 'Polygon', coordinates: [ring] } };
        data = Z.validate({ type: 'FeatureCollection', features: [...data.features.filter(x => x.properties.id !== active), f] });
        dirty = false;
        const ok = store();
        cancel();
        status(ok ? 'Територію збережено в чернетці. Експортуй для публікації.' : 'Територію збережено лише в пам’яті. Експортуй зараз.');
    }
    catch {
        status('Перевір контур: щонайменше три різні вершини, ненульова площа та хоча б одна назва.');
    }
};
$('#delete').onclick = () => {
    if (!confirm('Видалити територію?'))
        return;
    data.features = data.features.filter(f => f.properties.id !== active);
    const ok = store();
    cancel();
    status(ok ? 'Територію видалено.' : 'Видалено в пам’яті. Експортуй зараз.');
};
$('#export').onclick = () => {
    if (dirty) {
        status('Спочатку збережи або скасуй поточні зміни.');
        return;
    }
    F.download('zones.geojson', JSON.stringify(data, null, 2) + '\n', 'application/geo+json');
    storageFailed = false;
    status('Завантаж zones.geojson у папку data на GitHub.');
};
$('#import').onclick = () => $('#file').click();
$('#file').onchange = async () => {
    try {
        const f = $('#file').files[0];
        if (!f)
            return;
        const next = Z.validate(JSON.parse(await f.text()));
        if (!confirm('Замінити чернетку територій імпортованою базою?'))
            return;
        data = next;
        ready = true;
        const ok = store();
        cancel();
        status(ok ? 'Імпортовано.' : 'Імпортовано в пам’яті. Експортуй зараз.');
    }
    catch {
        status('Помилка: потрібен коректний GeoJSON FeatureCollection з Polygon.');
    }
    finally {
        $('#file').value = '';
    }
};
$('#reload').onclick = async () => {
    if (!confirm('Замінити локальну чернетку опублікованими територіями?'))
        return;
    try {
        published = await Z.load();
        draftStore.reset(published);
        data = structuredClone(published);
        ready = true;
        storageFailed = false;
        const ok = true;
        cancel();
        status(ok ? 'Опубліковану базу завантажено.' : 'Базу завантажено в пам’ять. Експортуй зараз.');
    }
    catch {
        status('Не вдалося завантажити базу. Чернетка не змінена.');
    }
};
$('#reset').onclick = () => Z.openView(map);
F.bindBoundary(map, boundary);
FFBStorage.guard('Території', () => dirty || storageFailed);
(async () => {
    let error = false;
    try {
        published = await Z.load();
    }
    catch {
        error = true;
    }
    try {
        data = draftStore.open(published);
    }
    catch (e) {
        error = true;
        status(e.message);
    }
    ready = !!data;
    if (!data)
        data = Z.empty();
    drawSaved();
    status(error ? 'Не вдалося завантажити опубліковані зони. Перевір базу перед експортом.' : 'Готово. Створи територію або вибери наявну.');
})();
