'use strict';
(() => {
    const F = FFB, M = FFBMarkers, $ = F.$, C = FFBConfig, keys = C.drafts;
    let published = null;
    const status = s => $('#backupStatus').textContent = s;
    const validatePlaces = FFBData.validatePlaces;
    function validate(d) { if (d?.schema !== 1)
        throw Error('Невідома версія резервної копії'); validatePlaces(d.places); FFBZones.validate(d.zones); FFBData.validateArrows(d.arrows); M.validatePresets(d.presets); return d; }
    const validators = { places: validatePlaces, zones: FFBZones.validate, arrows: FFBData.validateArrows, presets: M.validatePresets };
    const source = document.createElement('div');
    source.id = 'backupSources';
    $('#dataSummary').before(source);
    const choice = {};
    function snapshot() { if (!published)
        throw Error('Опублікована база ще не завантажена'); const obj = { schema: 1, version: C.version, createdAt: new Date().toISOString() }; for (const k of Object.keys(keys)) {
        const state = FFBStorage.inspect(k, published[k], validators[k]);
        if (choice[k] === 'draft') {
            if (state.state === 'invalid' || state.state === 'none')
                throw Error('Чернетка ' + k + ' недоступна');
            obj[k] = state.value;
        }
        else
            obj[k] = published[k];
    } return validate(obj); }
    function renderSources() { source.replaceChildren(); for (const k of Object.keys(keys)) {
        const state = FFBStorage.inspect(k, published[k], validators[k]);
        const label = F.el('label', k + ' — ');
        const select = F.el('select');
        for (const [v, t] of [['published', 'Опублікована база'], ['draft', 'Локальна чернетка']]) {
            const opt = F.el('option', t);
            opt.value = v;
            opt.disabled = v === 'draft' && ['none', 'invalid'].includes(state.state);
            select.append(opt);
        }
        if (!choice[k] || select.options[1].disabled)
            choice[k] = state.state === 'current' ? 'draft' : 'published';
        select.value = choice[k];
        select.onchange = () => { choice[k] = select.value; refresh(); };
        label.append(select);
        if (state.state === 'conflict')
            label.append(F.el('small', ' Увага: чернетка відрізняється; вибери джерело вручну.'));
        if (state.state === 'invalid')
            label.append(F.el('small', ' Чернетка пошкоджена; її не видалено.'));
        source.append(label);
    } }
    async function confirmExport() { const pending = await FFBStorage.queryPending(); if (pending.length) {
        status('Спочатку збережи або скасуй зміни: ' + pending.join(', ') + '.');
        return false;
    } return confirm('Перевір вибрані джерела. Експорт включає лише збережені чернетки; спочатку збережи незавершені форми в інших редакторах. Продовжити?'); }
    function refresh() { try {
        if (!published)
            return;
        renderSources();
        const d = snapshot();
        const s = $('#dataSummary');
        s.replaceChildren();
        for (const [n, v] of [['Точки', d.places.length], ['Території', d.zones.features.length], ['Стрілки', d.arrows.features.length], ['Власні пресети', d.presets.presets.length]]) {
            const el = F.el('div');
            el.append(F.el('strong', v), F.el('span', n));
            s.append(el);
        }
        $('#exportBackup').disabled = $('#exportZip').disabled = false;
    }
    catch (e) {
        $('#dataSummary').textContent = 'Копія недоступна: ' + e.message;
        $('#exportBackup').disabled = $('#exportZip').disabled = true;
    } }
    const get = FFBData.getJSON;
    (async () => { try {
        if (!Array.isArray(window.PLACES) || window.FFBPresetLoadError)
            throw Error('Дані не завантажено');
        const [zones, arrows] = await Promise.all([get('data/zones.geojson'), get('data/arrows.geojson')]);
        published = validate({ schema: 1, places: window.PLACES, zones, arrows, presets: M.published() });
        refresh();
    }
    catch (e) {
        status('Не вдалося завантажити всі бази: ' + e.message);
        $('#dataSummary').textContent = 'Експорт заблоковано, щоб не втратити дані.';
    } })();
    $('#exportBackup').onclick = async () => { try {
        if (!await confirmExport())
            return;
        F.download('FFBMap-backup.json', JSON.stringify(snapshot(), null, 2) + '\n', 'application/json');
        status('Резервну копію створено.');
    }
    catch (e) {
        status(e.message);
    } };
    // ZIP store format (UTF-8, no compression), four data files; no third-party dependency.
    function zip(files) { const enc = new TextEncoder(), chunks = [], central = []; let offset = 0, centralSize = 0; const crc = b => { let c = 0xffffffff; for (const x of b) {
        c ^= x;
        for (let i = 0; i < 8; i++)
            c = (c >>> 1) ^ ((c & 1) ? 0xedb88320 : 0);
    } return (c ^ 0xffffffff) >>> 0; }; const header = (n, fn) => { const a = new Uint8Array(n), v = new DataView(a.buffer); fn((i, x) => v.setUint16(i, x, true), (i, x) => v.setUint32(i, x, true)); return a; }; for (const [name, text] of Object.entries(files)) {
        const n = enc.encode(name), b = enc.encode(text), c = crc(b);
        const l = header(30, (w, d) => { d(0, 0x04034b50); w(4, 20); w(6, 0x800); d(14, c); d(18, b.length); d(22, b.length); w(26, n.length); });
        const h = header(46, (w, d) => { d(0, 0x02014b50); w(4, 20); w(6, 20); w(8, 0x800); d(16, c); d(20, b.length); d(24, b.length); w(28, n.length); d(42, offset); });
        chunks.push(l, n, b);
        central.push(h, n);
        offset += l.length + n.length + b.length;
        centralSize += h.length + n.length;
    } const end = header(22, (w, d) => { d(0, 0x06054b50); w(8, Object.keys(files).length); w(10, Object.keys(files).length); d(12, centralSize); d(16, offset); }); return new Blob([...chunks, ...central, end], { type: 'application/zip' }); }
    $('#exportZip').onclick = async () => { try {
        if (!await confirmExport())
            return;
        const d = snapshot(), json = x => JSON.stringify(x, null, 2) + '\n';
        const b = zip({ 'data/places.js': FFBData.placesFile(d.places), 'data/zones.geojson': json(d.zones), 'data/arrows.geojson': json(d.arrows), 'data/presets.json': json(d.presets) });
        const a = F.el('a'), u = URL.createObjectURL(b);
        a.href = u;
        a.download = 'FFBMap-data.zip';
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(u), 2000);
        status('ZIP для публікації створено.');
    }
    catch (e) {
        status(e.message);
    } };
    $('#importBackup').onclick = () => $('#backupFile').click();
    $('#backupFile').onchange = async (e) => { try {
        const file = e.target.files[0];
        if (!file)
            return;
        const d = validate(JSON.parse(await file.text()));
        const pending = await FFBStorage.queryPending();
        if (pending.length) {
            status('Спочатку збережи або скасуй зміни: ' + pending.join(', '));
            return;
        }
        if (!confirm('Замінити всі чотири локальні чернетки? Перед цим закрий інші редактори.'))
            return;
        FFBStorage.restoreAll(d);
        for (const k of Object.keys(keys))
            choice[k] = 'draft';
        refresh();
        status('Чернетки відновлено. Відкрий редактори заново.');
    }
    catch (err) {
        status('Помилка: ' + err.message);
    }
    finally {
        e.target.value = '';
    } };
    const settings = $('#settingsSummary');
    for (const [k, v] of [['Версія', C.version], ['Мови', 'UA / DE / EN'], ['Регіональний масштаб', C.regionalZoom], ['Рівні територій', C.territoryZooms.join(' / ') + ' (місто / район / зона / точки)'], ['Маркер за замовчуванням', C.markerSize + ' px']])
        settings.append(F.el('p', k + ': ' + v));
    window.addEventListener('storage', () => { for (const k of Object.keys(keys))
        delete choice[k]; refresh(); });
})();
