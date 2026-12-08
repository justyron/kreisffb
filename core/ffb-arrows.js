/* FFBMap navigation arrows — Powered by di4italSi4. */
(() => {
    'use strict';
    const context = window.FFBMapContext;
    if (!context || typeof L === 'undefined') {
        console.error('FFBMap arrows: load after app.js or editor.js');
        return;
    }
    const editor = context.editor, m = context.map, F = window.FFB, $ = id => document.getElementById(id);
    const langs = F.langs;
    const palette = ['#315B91', '#596B46', '#505963', '#BA3039', '#298447', '#C47D21'];
    const empty = () => ({ type: 'FeatureCollection', features: [] });
    const validate = window.FFBData.validateArrows, draftStore = FFBStorage.editor('arrows', validate);
    const el = F.el;
    const ll = c => L.latLng(c[1], c[0]);
    const coord = p => [+p.lng.toFixed(7), +p.lat.toFixed(7)];
    const currentLang = () => context.getLang();
    const label = f => f.properties.name[currentLang()] || f.properties.name.uk || f.properties.name.de || f.properties.name.en;
    const threshold = () => FFBConfig.localZoom;
    let data = empty(), selected = null, start = null, drawing = false, mode = false, ready = false, dirty = false, loadFailed = false;
    const pane = m.createPane('ffbArrows');
    pane.style.zIndex = '610';
    const arrowLayer = L.layerGroup(), handles = L.layerGroup();
    const svgNS = 'http://www.w3.org/2000/svg';
    function graphic(f) {
        const [a, b] = f.geometry.coordinates.map(ll), v = m.project(b).subtract(m.project(a));
        const magnitude = Math.hypot(v.x, v.y);
        if (!magnitude)
            return null;
        // Geographical direction, limited screen length to keep local signs compact.
        const len = Math.max(30, Math.min(96, magnitude)), dx = v.x / magnitude, dy = v.y / magnitude;
        const tip = [dx * len, dy * len], base = [dx * (len - 10), dy * (len - 10)], n = [-dy, dx];
        const body = el('div', null, 'ffb-arrow-body'), svg = document.createElementNS(svgNS, 'svg');
        svg.setAttribute('class', 'ffb-arrow-svg');
        svg.setAttribute('width', '1');
        svg.setAttribute('height', '1');
        svg.setAttribute('aria-hidden', 'true');
        const color = f.properties.color;
        const d = `M0 0 L${base[0]} ${base[1]}`;
        for (const [stroke, width] of [['#fff', 8], [color, 4]]) {
            const path = document.createElementNS(svgNS, 'path');
            path.setAttribute('d', d);
            path.setAttribute('stroke', stroke);
            path.setAttribute('stroke-width', width);
            path.setAttribute('stroke-linecap', 'round');
            svg.append(path);
        }
        const head = document.createElementNS(svgNS, 'polygon');
        head.setAttribute('points', `${tip[0]},${tip[1]} ${base[0] + n[0] * 6},${base[1] + n[1] * 6} ${base[0] - n[0] * 6},${base[1] - n[1] * 6}`);
        head.setAttribute('fill', color);
        head.setAttribute('stroke', '#fff');
        head.setAttribute('stroke-width', '1.2');
        head.setAttribute('stroke-linejoin', 'round');
        svg.append(head);
        body.append(svg);
        const caption = el('span', label(f), 'ffb-arrow-label');
        caption.style.color = color;
        // Text stays horizontal and away from the shaft; never rotate letters.
        const side = dy === 0 ? 1 : Math.sign(-dy);
        const nx = -dy * side;
        if (Math.abs(dy) > .72) {
            caption.style.left = `${tip[0] / 2 + Math.sign(nx || 1) * 13}px`;
            caption.style.top = `${tip[1] / 2 - 9}px`;
            caption.style.transform = nx >= 0 ? 'none' : 'translateX(-100%)';
        }
        else {
            caption.style.left = `${tip[0] / 2}px`;
            caption.style.top = `${Math.max(0, tip[1]) + 7}px`;
        }
        body.append(caption);
        return body;
    }
    function draw() {
        arrowLayer.clearLayers();
        handles.clearLayers();
        const visible = editor || m.getZoom() >= threshold();
        if (visible) {
            if (!m.hasLayer(arrowLayer))
                arrowLayer.addTo(m);
        }
        else {
            if (m.hasLayer(arrowLayer))
                m.removeLayer(arrowLayer);
            return;
        }
        for (const f of data.features) {
            const html = graphic(f);
            if (!html)
                continue;
            const mark = L.marker(ll(f.geometry.coordinates[0]), { pane: 'ffbArrows', icon: L.divIcon({ className: 'ffb-arrow-marker' + (selected === f.properties.id ? ' ffb-arrow-selected' : ''), html, iconSize: [1, 1], iconAnchor: [0, 0] }), interactive: editor, keyboard: false, bubblingMouseEvents: false, zIndexOffset: 100 }).addTo(arrowLayer);
            if (editor)
                mark.on('click', () => select(f.properties.id));
        }
        if (editor) {
            if (!m.hasLayer(handles))
                handles.addTo(m);
            const f = data.features.find(x => x.properties.id === selected);
            if (mode && f) {
                const ends = f.geometry.coordinates.map(ll);
                L.polyline(ends, { color: f.properties.color, dashArray: '4 5', weight: 2, interactive: false }).addTo(handles);
                ends.forEach((p, i) => {
                    const h = L.marker(p, { pane: 'ffbArrows', icon: L.divIcon({ className: 'ffb-arrow-handle', iconSize: [14, 14], iconAnchor: [7, 7] }), draggable: true, zIndexOffset: 1000, keyboard: false }).addTo(handles);
                    h.bindTooltip(i ? 'Кінець' : 'Початок');
                    h.on('dragend', () => {
                        const c = coord(h.getLatLng()), other = f.geometry.coordinates[1 - i];
                        if (c[0] === other[0] && c[1] === other[1]) {
                            say('Початок і кінець мають відрізнятися.');
                            draw();
                            return;
                        }
                        f.geometry.coordinates[i] = c;
                        persist();
                        draw();
                        say('Напрямок оновлено.');
                    });
                });
            }
            if (mode && drawing && start)
                L.circleMarker(start, { radius: 6, color: '#183b63', fillColor: '#fff', fillOpacity: 1, weight: 2, interactive: false }).addTo(handles);
        }
    }
    async function loadPublished() { return validate(await FFBData.getJSON('./data/arrows.geojson')); }
    m.on('zoomend', draw);
    if (!editor) {
        new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
        loadPublished().then(d => { data = d; draw(); }).catch(e => console.warn('FFBMap arrows:', e));
        return;
    }
    // Editor add-on: separate draft, independent of the existing point editor.
    const panel = el('section', null, '');
    panel.id = 'ffbArrowPanel';
    const toggle = el('button', '↗ Вказівники');
    toggle.type = 'button';
    toggle.setAttribute('aria-expanded', 'false');
    const controls = el('div');
    controls.hidden = true;
    panel.append(toggle, controls);
    $('types').after(panel);
    const heading = el('h3', 'Короткі стрілки з підписами');
    controls.append(heading);
    const bar = el('div', null, 'toolbar');
    controls.append(bar);
    function btn(parent, text, fn, cls) { const b = el('button', text, cls); b.type = 'button'; b.onclick = fn; parent.append(b); return b; }
    const newBtn = btn(bar, '+ Нова стрілка', newArrow, 'primary'), cancelBtn = btn(bar, 'Скасувати', () => { drawing = false; start = null; draw(); say('Розмітку скасовано.'); });
    const expBtn = btn(bar, 'Експорт arrows.geojson', exportData), importBtn = btn(bar, 'Імпорт стрілок', () => file.click());
    const reloadBtn = btn(bar, 'Опублікована база', async () => {
        if (!confirm('Замінити чернетку стрілок опублікованою базою?'))
            return;
        try {
            const published = await loadPublished();
            draftStore.reset(published);
            data = published;
            selected = null;
            start = null;
            drawing = false;
            loadFailed = false;
            ready = true;
            newBtn.disabled = expBtn.disabled = false;
            dirty = false;
            fill();
            draw();
            say('Опубліковану базу завантажено.');
        }
        catch {
            say('Не вдалося завантажити базу. Чернетка не змінена.');
        }
    });
    const file = el('input');
    file.type = 'file';
    file.accept = '.geojson,.json';
    file.hidden = true;
    controls.append(file);
    const info = el('p', 'Задай початок і напрямок двома кліками. Для переміщення кінців вибери стрілку.');
    info.id = 'ffbArrowStatus';
    controls.append(info);
    const form = el('form');
    form.hidden = true;
    controls.append(form);
    const inputs = {};
    for (const l of langs) {
        const lab = el('label', ({ uk: 'Підпис українською', de: 'Deutsch', en: 'English' })[l]);
        const input = el('input');
        input.id = 'ffb-arrow-' + l;
        input.maxLength = 100;
        input.placeholder = l === 'uk' ? 'До Lidl' : '';
        lab.htmlFor = input.id;
        form.append(lab, input);
        inputs[l] = input;
    }
    const cl = el('label', 'Колір');
    cl.htmlFor = 'ffb-arrow-color';
    const ci = el('input');
    ci.id = 'ffb-arrow-color';
    ci.type = 'color';
    ci.value = palette[0];
    form.append(cl, ci);
    const colors = el('div', null, 'toolbar');
    form.append(colors);
    for (const c of palette) {
        const b = btn(colors, '', () => { ci.value = c; apply(); });
        b.style.cssText = `background:${c};width:28px;height:28px;padding:0`;
        b.title = c;
        b.setAttribute('aria-label', `Колір ${c}`);
    }
    const actions = el('div', null, 'toolbar');
    form.append(actions);
    const saveBtn = el('button', 'Зберегти стрілку', 'primary');
    saveBtn.type = 'submit';
    actions.append(saveBtn);
    btn(actions, 'Видалити', () => {
        if (!selected || !confirm('Видалити цей вказівник?'))
            return;
        data.features = data.features.filter(f => f.properties.id !== selected);
        selected = null;
        persist();
        fill();
        draw();
        say('Вказівник видалено.');
    }, 'danger');
    const list = el('div');
    list.id = 'ffbArrowList';
    controls.append(list);
    function say(s) { info.textContent = s; }
    function persist() {
        try {
            draftStore.save(data);
            dirty = false;
            return true;
        }
        catch (error) {
            dirty = true;
            say(error.message || 'Не вдалося зберегти чернетку. Експортуй файл перед виходом.');
            return false;
        }
    }
    function refreshList() {
        list.replaceChildren();
        for (const f of data.features) {
            const b = btn(list, '↗ ' + label(f), () => {
                if (select(f.properties.id))
                    m.setView(ll(f.geometry.coordinates[0]), Math.max(m.getZoom(), 16));
            }, selected === f.properties.id ? 'active' : '');
            b.style.borderLeft = `4px solid ${f.properties.color}`;
        }
    }
    function fill() {
        const f = data.features.find(x => x.properties.id === selected);
        form.hidden = !f;
        if (f) {
            for (const l of langs)
                inputs[l].value = f.properties.name[l];
            ci.value = f.properties.color;
        }
        refreshList();
    }
    function apply(redraw = true) {
        const f = data.features.find(x => x.properties.id === selected);
        if (!f)
            return true;
        const n = Object.fromEntries(langs.map(l => [l, inputs[l].value.trim()]));
        if (!langs.some(l => n[l])) {
            say('Введи хоча б один підпис.');
            return false;
        }
        f.properties.name = n;
        f.properties.color = ci.value;
        persist();
        refreshList();
        if (redraw)
            draw();
        return true;
    }
    form.onsubmit = e => {
        e.preventDefault();
        if (apply() && !dirty)
            say('Стрілку збережено в чернетці.');
    };
    for (const l of langs)
        inputs[l].addEventListener('change', () => apply());
    ci.addEventListener('change', () => apply());
    function enableMode() {
        if (mode)
            return true;
        if (!context.prepareArrows()) {
            say('Спочатку перевір поля поточної точки.');
            return false;
        }
        mode = true;
        controls.hidden = false;
        toggle.setAttribute('aria-expanded', 'true');
        toggle.textContent = '↗ Вказівники ▾';
        $('maparea').classList.add('ffb-arrow-mode');
        draw();
        return true;
    }
    function disableMode() {
        if (!apply())
            return false;
        mode = false;
        drawing = false;
        start = null;
        selected = null;
        controls.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
        toggle.textContent = '↗ Вказівники';
        $('maparea').classList.remove('ffb-arrow-mode', 'ffb-arrow-placing');
        context.restorePoints();
        fill();
        draw();
        return true;
    }
    toggle.onclick = () => mode ? disableMode() : enableMode();
    if (location.hash === '#ffbArrowPanel') {
        requestAnimationFrame(() => { panel.scrollIntoView({ block: 'start' }); if (!mode)
            enableMode(); });
    }
    // When the user returns to the point palette, leave arrow mode before the original handler.
    $('types').addEventListener('click', e => {
        if (mode && !disableMode()) {
            e.preventDefault();
            e.stopImmediatePropagation();
        }
    }, true);
    $('placePreset').addEventListener('click', e => { if (mode && !disableMode()) {
        e.preventDefault();
        e.stopImmediatePropagation();
    } }, true);
    $('list').addEventListener('click', e => {
        if (mode && !disableMode()) {
            e.preventDefault();
            e.stopImmediatePropagation();
        }
    }, true);
    function select(id) {
        if (!enableMode() || !apply())
            return false;
        selected = id;
        drawing = false;
        start = null;
        $('maparea').classList.remove('ffb-arrow-placing');
        fill();
        draw();
        say('Можна змінити підпис, колір або перетягнути кінці стрілки.');
        return true;
    }
    function newArrow() {
        if (!ready) {
            say('База ще не готова.');
            return;
        }
        if (loadFailed && !confirm('Опубліковану базу не вдалося прочитати. Створити локальну чернетку? Перед публікацією перевір старий файл.'))
            return;
        if (!enableMode() || !apply())
            return;
        selected = null;
        start = null;
        drawing = true;
        fill();
        $('maparea').classList.add('ffb-arrow-placing');
        draw();
        say('Крок 1: натисни на початок стрілки.');
    }
    cancelBtn.addEventListener('click', () => $('maparea').classList.remove('ffb-arrow-placing'));
    m.on('click', e => {
        if (!mode || !drawing)
            return;
        if (!start) {
            start = e.latlng;
            draw();
            say('Крок 2: натисни в напрямку, куди має вказувати стрілка.');
            return;
        }
        const a = coord(start), b = coord(e.latlng);
        if (a[0] === b[0] && a[1] === b[1]) {
            say('Вибери іншу кінцеву точку.');
            return;
        }
        const id = globalThis.crypto?.randomUUID?.() || `a-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        data.features.push({ type: 'Feature', properties: { id, name: { uk: 'Вказівник', de: '', en: '' }, color: palette[0] }, geometry: { type: 'LineString', coordinates: [a, b] } });
        selected = id;
        start = null;
        drawing = false;
        $('maparea').classList.remove('ffb-arrow-placing');
        persist();
        fill();
        draw();
        inputs.uk.focus();
        inputs.uk.select();
        say('Впиши короткий підпис та збережи.');
    });
    function exportData() {
        if (!ready || !apply())
            return;
        if (loadFailed && !confirm('Не вдалося перевірити опубліковану базу. Експортувати локальну чернетку?'))
            return;
        const payload = JSON.stringify(validate(data), null, 2) + '\n';
        F.download('arrows.geojson', payload, 'application/geo+json;charset=utf-8');
        dirty = false;
        say('Експортовано arrows.geojson. Завантаж файл у папку data на GitHub.');
    }
    file.onchange = async () => {
        try {
            const f = file.files[0];
            if (!f)
                return;
            const d = validate(JSON.parse(await f.text()));
            if (!confirm('Замінити локальну чернетку імпортованими стрілками?'))
                return;
            data = d;
            ready = true;
            newBtn.disabled = expBtn.disabled = false;
            loadFailed = false;
            selected = null;
            start = null;
            drawing = false;
            persist();
            fill();
            draw();
            say('Базу імпортовано.');
        }
        catch {
            say('Помилка: потрібен коректний файл arrows.geojson.');
        }
        finally {
            file.value = '';
            $('maparea').classList.remove('ffb-arrow-placing');
        }
    };
    FFBStorage.guard('Вказівники', () => dirty || drawing || !!(selected && (ci.value !== data.features.find(f => f.properties.id === selected)?.properties.color || langs.some(l => inputs[l].value.trim() !== data.features.find(f => f.properties.id === selected)?.properties.name[l]))));
    // Resolve local/public differences before enabling editing. Never treat a missing file as an empty publication.
    newBtn.disabled = expBtn.disabled = importBtn.disabled = reloadBtn.disabled = true;
    (async () => {
        let published = null;
        try {
            published = await loadPublished();
        }
        catch {
            loadFailed = true;
        }
        try {
            const opened = draftStore.open(published);
            if (opened) {
                data = opened;
                ready = true;
            }
        }
        catch (error) {
            say(error.message);
        }
        fill();
        draw();
        say(ready ? (loadFailed ? 'Опублікована база недоступна. Перевір чернетку перед публікацією.' : 'Готово: натисни «Нова стрілка».') : 'Базу не завантажено. Імпортуй резервну копію.');
        newBtn.disabled = expBtn.disabled = !ready;
        importBtn.disabled = reloadBtn.disabled = false;
    })();
})();
