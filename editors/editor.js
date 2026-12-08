'use strict';
const F = window.FFB, $ = F.$, D = FFBData, published = D.validatePlaces(window.PLACES), store = FFBStorage.editor('places', D.validatePlaces);
let chosenAppearance = null, chosenPreset = null;
let points = structuredClone(store.open(published)), chosen = null, selected = null, formDirty = false, storageFailed = false;
const { map, boundary } = F.makeMap(), layer = L.layerGroup().addTo(map);
function status(s) { $('#status').textContent = s; }
function save() {
    try {
        store.save(points);
        storageFailed = false;
        return true;
    }
    catch (error) {
        storageFailed = true;
        status(error.message || 'Не вдалося зберегти в браузері. Експортуй базу зараз.');
        return false;
    }
}
function point() { return points.find(p => p.id === selected); }
function setChosen(type, appearance = null, preset = null) { chosen = type; chosenAppearance = appearance; chosenPreset = preset; $('#maparea').classList.toggle('placing', !!type); document.querySelectorAll('.type-button').forEach(b => b.classList.toggle('active', b.dataset.type === type)); status(type ? 'Натисни на карту: ' + F.label(type) : ''); }
const designer = FFBMarkerControls($('#appearanceControls'), a => { formDirty = true; appearanceChanged = true; if ($('#pointType').value === 'block' && a.kind === 'text')
    $('#block').value = a.text; });
let appearanceChanged = false;
let customPresets = [];
try {
    customPresets = FFBMarkers.draft().presets;
}
catch {
    customPresets = FFBMarkers.published().presets;
}
for (const p of customPresets) {
    const o = F.el('option', p.name);
    o.value = p.id;
    $('#customPreset').append(o);
}
$('#placePreset').onclick = () => { const p = customPresets.find(x => x.id === $('#customPreset').value); if (!p || !commit())
    return; selected = null; $('#form').hidden = true; setChosen(p.category, p.appearance, p.id); draw(); };
$('#resetAppearance').onclick = () => { designer.set($('#pointType').value, $('#block').value, null); appearanceChanged = true; formDirty = true; };
for (const type of Object.keys(F.types)) {
    const option = F.el('option', F.label(type));
    option.value = type;
    $('#pointType').append(option);
    const b = F.el('button', null, 'type-button');
    b.dataset.type = type;
    b.innerHTML = F.plaque(type);
    b.append(F.el('span', F.label(type)));
    b.onclick = () => {
        if (!commit())
            return;
        selected = null;
        $('#form').hidden = true;
        setChosen(type);
        draw();
    };
    $('#types').append(b);
}
function fill() {
    formDirty = false;
    const p = point();
    $('#form').hidden = !p;
    if (!p)
        return;
    $('#editing').textContent = F.label(p.type);
    $('#pointType').value = p.type;
    $('#blockField').hidden = p.type !== 'block';
    for (const k of ['block', 'lat', 'lon', 'address', 'website', 'phone'])
        $('#' + k).value = p[k] ?? '';
    $('#name').value = F.pointName(p);
    designer.set(p.type, p.block, p.appearance);
    appearanceChanged = false;
    for (const l of F.langs) {
        $('#' + l).value = p.article[l] || '';
        $('#hours-' + l).value = p.hours[l] || '';
    }
}
function commit() {
    const p = point();
    if (!p || $('#form').hidden || !formDirty)
        return true;
    if (!$('#form').reportValidity())
        return false;
    const candidate = { ...p, type: $('#pointType').value };
    for (const k of ['name', 'block', 'address', 'website', 'phone'])
        candidate[k] = $('#' + k).value.trim();
    for (const k of ['lat', 'lon'])
        candidate[k] = F.coordinate($('#' + k).value);
    for (const l of F.langs) {
        candidate.article = { ...candidate.article, [l]: $('#' + l).value };
        candidate.hours = { ...candidate.hours, [l]: $('#hours-' + l).value };
    }
    if (appearanceChanged) {
        candidate.appearance = designer.get();
        if (candidate.type === 'block' && candidate.appearance.kind === 'text') {
            candidate.appearance.text = candidate.appearance.text || candidate.block || 'J';
            candidate.block = candidate.appearance.text;
        }
    }
    if (candidate.type !== 'block')
        candidate.block = '';
    if (!F.valid(candidate)) {
        status('Перевір назву та координати.');
        return false;
    }
    if (candidate.type !== p.type)
        delete candidate.presetId;
    points[points.indexOf(p)] = F.normalize(candidate);
    formDirty = false;
    appearanceChanged = false;
    save();
    return true;
}
function select(id) {
    if (!commit())
        return;
    selected = id;
    setChosen(null);
    fill();
    draw();
}
function draw() {
    layer.clearLayers();
    for (const p of points) {
        const m = L.marker([p.lat, p.lon], { icon: F.markerIcon(p), title: F.pointName(p), alt: F.pointName(p), draggable: p.id === selected }).addTo(layer);
        m.bindTooltip(F.el('span', F.pointName(p)));
        if (p.id === selected)
            m.getElement()?.classList.add('selected');
        m.on('click', () => { select(p.id); });
        m.on('dragend', () => { const a = m.getLatLng(); formDirty = true; $('#lat').value = a.lat.toFixed(7); $('#lon').value = a.lng.toFixed(7); commit(); draw(); });
    }
    drawList();
}
function drawList() {
    $('#list').replaceChildren();
    $('#count').textContent = points.length + ' точок';
    const q = $('#search').value.toLowerCase();
    for (const p of points) {
        if (![F.pointName(p), p.name, p.address, F.label(p.type)].join(' ').toLowerCase().includes(q))
            continue;
        const b = F.el('button', null, 'result' + (p.id === selected ? ' active' : ''));
        b.innerHTML = F.plaque(p.type, p.block, p.appearance);
        b.append(F.el('span', F.pointName(p)));
        b.onclick = () => {
            select(p.id);
            if (selected === p.id)
                map.setView([p.lat, p.lon], Math.max(16, map.getZoom()));
        };
        $('#list').append(b);
    }
}
map.on('click', e => {
    if (!chosen)
        return;
    const type = chosen;
    const p = F.normalize({ id: globalThis.crypto?.randomUUID?.() || `p-${Date.now()}-${Math.random().toString(36).slice(2)}`, type, name: chosenPreset ? (customPresets.find(x => x.id === chosenPreset)?.name || F.label(type)) : type === 'block' ? 'Block ' + (chosenAppearance?.text || 'J') : F.label(type), block: type === 'block' ? (chosenAppearance?.text || 'J') : '', ...(chosenAppearance ? { appearance: chosenAppearance, presetId: chosenPreset } : {}), lat: Number(e.latlng.lat.toFixed(7)), lon: Number(e.latlng.lng.toFixed(7)) });
    points.push(p);
    selected = p.id;
    setChosen(null);
    fill();
    save();
    draw();
    status('Точку додано. Можна перетягнути значок та доповнити опис.');
});
$('#cancel').onclick = () => setChosen(null);
$('#form').addEventListener('input', () => { formDirty = true; });
$('#pointType').onchange = () => { $('#blockField').hidden = $('#pointType').value !== 'block'; $('#editing').textContent = F.label($('#pointType').value); designer.set($('#pointType').value, $('#block').value, null); appearanceChanged = true; formDirty = true; };
$('#block').addEventListener('input', () => { if ($('#pointType').value === 'block') {
    const a = designer.get();
    if (a.kind === 'text') {
        a.text = $('#block').value;
        designer.set('block', a.text, a);
        appearanceChanged = true;
    }
} });
$('#form').onsubmit = e => {
    e.preventDefault();
    if (commit()) {
        fill();
        draw();
        if (!storageFailed)
            status('Точку збережено.');
    }
};
$('#delete').onclick = () => {
    if (!point() || !confirm('Видалити цю точку?'))
        return;
    points = points.filter(p => p.id !== selected);
    selected = null;
    save();
    fill();
    draw();
};
$('#search').oninput = drawList;
$('#reset').onclick = () => window.FFBZones.openView(map);
F.bindBoundary(map, boundary);
$('#export').onclick = () => {
    if (!commit())
        return;
    const text = D.placesFile(points);
    F.download('places.js', text, 'text/javascript;charset=utf-8');
    storageFailed = false;
    status('Файл експортовано. Завантаж його в папку data/ репозиторію GitHub.');
};
$('#import').onclick = () => $('#file').click();
$('#file').onchange = async () => {
    try {
        const file = $('#file').files[0];
        if (!file)
            return;
        const next = D.parsePlaces(await file.text());
        if (!confirm('Замінити чернетку імпортованою базою?'))
            return;
        points = next;
        selected = null;
        setChosen(null);
        save();
        fill();
        draw();
        status('Базу імпортовано.');
    }
    catch {
        status('Помилка імпорту: потрібен JSON або places.js, експортований редактором.');
    }
    finally {
        $('#file').value = '';
    }
};
$('#reload').onclick = () => {
    if (!confirm('Замінити локальну чернетку базою, завантаженою зі сторінкою?'))
        return;
    try {
        store.reset(published);
        points = structuredClone(published);
        storageFailed = false;
        selected = null;
        setChosen(null);
        fill();
        draw();
        status('Опубліковану базу відновлено.');
    }
    catch (error) {
        status(error.message);
    }
};
draw();
FFBStorage.guard('Точки інтересу', () => formDirty || storageFailed);
window.FFBMapContext = { map, editor: true, getLang: () => 'uk', prepareArrows() {
        if (!commit())
            return false;
        setChosen(null);
        selected = null;
        fill();
        draw();
        return true;
    }, restorePoints() { fill(); draw(); } };
