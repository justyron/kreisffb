'use strict';
(() => {
    const F = FFB, M = FFBMarkers, $ = F.$, draftStore = FFBStorage.editor('presets', M.validatePresets);
    let data, selected = null, dirty = false, storageFailed = false;
    try {
        const published = M.published();
        data = draftStore.open(window.FFBPresetLoadError ? null : published) || published;
        if (window.FFBPresetLoadError)
            $('#presetStatus').textContent = 'Опублікована бібліотека недоступна. Перед експортом перевір її, щоб не втратити пресети.';
    }
    catch (e) {
        data = M.published();
        $('#presetStatus').textContent = 'Локальна бібліотека пошкоджена. Показано опубліковану копію; старі дані не змінено.';
    }
    const designer = FFBMarkerControls($('#designer'), () => dirty = true);
    for (const t of Object.keys(F.types)) {
        const o = F.el('option', F.label(t));
        o.value = t;
        $('#presetCategory').append(o);
    }
    function canLeave() { return !dirty || confirm('Відкинути незбережені зміни пресета?'); }
    function status(s) { $('#presetStatus').textContent = s; }
    function persist() { try {
        draftStore.save(data);
        storageFailed = false;
        return true;
    }
    catch (error) {
        storageFailed = true;
        status(error.message || 'Браузер не зберіг чернетку. Експортуй бібліотеку зараз.');
        return false;
    } }
    function edit(p = null) { selected = p?.id || null; const type = p?.category || 'other'; $('#presetName').value = p?.name || ''; $('#presetCategory').value = type; designer.set(type, '', p?.appearance); $('#presetTitle').textContent = selected ? 'Редагування пресета' : 'Новий пресет'; $('#deletePreset').disabled = !selected; dirty = false; }
    function render() { const dest = $('#customList'); dest.replaceChildren(); if (!data.presets.length)
        dest.append(F.el('p', 'Власних пресетів поки немає.', 'muted')); for (const p of data.presets) {
        const b = F.el('button', null, 'studio-preset');
        b.type = 'button';
        b.innerHTML = M.render(p.category, '', p.appearance);
        b.append(F.el('span', p.name));
        b.onclick = () => { if (canLeave())
            edit(p); };
        dest.append(b);
    } }
    for (const t of Object.keys(F.types).filter(t => t !== 'other')) {
        const b = F.el('button', null, 'studio-preset');
        b.type = 'button';
        b.innerHTML = M.render(t, '');
        b.append(F.el('span', F.label(t)));
        b.onclick = () => { if (canLeave())
            edit({ name: F.label(t), category: t, appearance: M.base(t, '') }); };
        $('#builtin').append(b);
    }
    function save(copy = false) { const name = $('#presetName').value.trim(); if (!name) {
        status('Введи назву пресета.');
        return false;
    } const category = $('#presetCategory').value, id = !copy && selected ? selected : (crypto.randomUUID?.() || 'preset-' + Date.now() + '-' + Math.random().toString(36).slice(2)); const p = { id, name, category, appearance: designer.get() }; const next = data.presets.filter(x => x.id !== id); next.push(p); data = M.validatePresets({ schema: 1, presets: next }); edit(p); render(); if (persist())
        status('Пресет збережено в чернетці.'); return true; }
    $('#savePreset').onclick = () => save();
    $('#duplicatePreset').onclick = () => save(true);
    $('#newPreset').onclick = () => { if (canLeave())
        edit(); };
    $('#presetName').oninput = () => dirty = true;
    $('#presetCategory').onchange = () => { const a = designer.get(); designer.set($('#presetCategory').value, '', a); dirty = true; };
    $('#deletePreset').onclick = () => { if (selected && confirm('Видалити пресет? Наявні точки не зміняться.')) {
        data.presets = data.presets.filter(x => x.id !== selected);
        edit();
        render();
        if (persist())
            status('Пресет видалено.');
    } };
    $('#exportPresets').onclick = () => { if (dirty && !save())
        return; if (window.FFBPresetLoadError && !confirm('Опубліковану бібліотеку не перевірено. Експортувати локальну копію?'))
        return; F.download('presets.json', JSON.stringify(data, null, 2) + '\n', 'application/json'); storageFailed = false; status('Експортовано presets.json. Завантаж файл у data/.'); };
    $('#importPresets').onclick = () => $('#presetFile').click();
    $('#presetFile').onchange = async (e) => { try {
        const file = e.target.files[0];
        if (!file)
            return;
        const next = M.validatePresets(JSON.parse(await file.text()));
        if (confirm('Замінити локальну бібліотеку імпортованою?')) {
            data = next;
            edit();
            render();
            if (persist())
                status('Бібліотеку імпортовано.');
        }
    }
    catch (err) {
        status('Некоректний файл presets.json: ' + err.message);
    }
    finally {
        e.target.value = '';
    } };
    $('#reloadPresets').onclick = () => { if (window.FFBPresetLoadError) {
        status('Опублікована бібліотека недоступна. Чернетку не змінено.');
        return;
    } if (confirm('Замінити чернетку опублікованою бібліотекою?')) {
        try {
            draftStore.reset(M.published());
            data = M.published();
            storageFailed = false;
            edit();
            render();
            status('Бібліотеку відновлено.');
        }
        catch (error) {
            status(error.message);
        }
    } };
    FFBStorage.guard('Пресети', () => dirty || storageFailed);
    edit();
    render();
})();
