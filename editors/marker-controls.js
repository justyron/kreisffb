'use strict';
window.FFBMarkerControls = (container, onChange = () => { }) => {
    const F = FFB, M = FFBMarkers, make = (tag, attrs = {}) => Object.assign(document.createElement(tag), attrs);
    let category = 'other', state = M.base(category, ''), loading = false;
    container.innerHTML = `<div class="marker-preview" aria-live="polite"></div><label>Тип графіки<select data-field="kind"><option value="graphic">Піктограма</option><option value="text">Текст</option><option value="image">Власна графіка</option></select></label><div data-mode="graphic"><label>Піктограма<select data-field="symbol"></select></label><div class="glyph-grid"></div></div><div data-mode="text"><label>Текст (до 6 символів)<input data-field="text" maxlength="6"></label></div><div data-mode="image"><label>PNG або SVG (перетворюється на PNG)<input type="file" accept="image/png,image/svg+xml,.png,.svg" data-upload></label><small data-image-status></small></div><div class="marker-options"><label>Фон<input data-field="bg" type="color"></label><label>Графіка<input data-field="fg" type="color"></label><label>Форма<select data-field="shape"><option value="rounded">Заокруглений квадрат</option><option value="square">Квадрат</option><option value="circle">Коло</option></select></label><label>Розмір <span data-size></span><input data-field="size" type="range" min="20" max="52" step="1"></label><label><input data-field="outline" type="checkbox"> Білий контур</label><label><input data-field="shadow" type="checkbox"> Тінь</label></div>`;
    const q = s => container.querySelector(s), fields = [...container.querySelectorAll('[data-field]')], lib = M.library();
    for (const [id, [label]] of Object.entries(lib)) {
        const o = make('option', { value: id, textContent: label });
        q('[data-field=symbol]').append(o);
        const b = make('button', { type: 'button', title: label, className: 'glyph-choice' });
        b.dataset.symbol = id;
        b.innerHTML = M.render('other', '', { kind: 'graphic', symbol: id, size: 26, bg: '#546E7A', outline: false, shadow: false });
        b.onclick = () => { state.symbol = id; update(); notify(); };
        q('.glyph-grid').append(b);
    }
    function update() { state = M.clean(state, category); loading = true; for (const f of fields) {
        const k = f.dataset.field;
        if (f.type === 'checkbox')
            f.checked = state[k];
        else
            f.value = state[k];
    } for (const n of container.querySelectorAll('[data-mode]'))
        n.hidden = n.dataset.mode !== state.kind; for (const b of container.querySelectorAll('[data-symbol]'))
        b.classList.toggle('active', b.dataset.symbol === state.symbol); q('.marker-preview').innerHTML = M.render(category, '', state); q('[data-size]').textContent = state.size + ' px'; q('[data-image-status]').textContent = state.image ? 'Графіку завантажено' : 'Вибери файл для власної графіки'; loading = false; }
    function notify() { onChange(structuredClone(state)); }
    for (const f of fields)
        f.addEventListener('input', () => { if (loading)
            return; const k = f.dataset.field; state[k] = f.type === 'checkbox' ? f.checked : f.type === 'range' ? Number(f.value) : f.value; if (k === 'kind' && f.value === 'image' && !state.image) {
            for (const n of container.querySelectorAll('[data-mode]'))
                n.hidden = n.dataset.mode !== 'image';
            return;
        } update(); notify(); });
    q('[data-upload]').onchange = async (e) => { const file = e.target.files[0]; if (!file)
        return; try {
        if (file.size > 500000 || !['image/png', 'image/svg+xml'].includes(file.type))
            throw Error('Файл має бути PNG або SVG до 500 КБ');
        if (file.type === 'image/svg+xml') {
            const raw = await file.text();
            const doc = new DOMParser().parseFromString(raw, 'image/svg+xml');
            if (doc.documentElement.localName !== 'svg' || doc.querySelector('parsererror,script,foreignObject,iframe,object,embed,style') || /<!DOCTYPE|<!ENTITY|\bon\w+\s*=|(?:href|src)\s*=|url\s*\(/i.test(raw))
                throw Error('SVG має містити лише самодостатню графіку');
        }
        const url = URL.createObjectURL(file);
        try {
            const img = new Image();
            await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
            if (!img.width || !img.height)
                throw Error('Некоректна графіка');
            const c = make('canvas', { width: 128, height: 128 }), ctx = c.getContext('2d'), scale = Math.min(128 / img.width, 128 / img.height), w = img.width * scale, h = img.height * scale;
            ctx.drawImage(img, (128 - w) / 2, (128 - h) / 2, w, h);
            state.image = c.toDataURL('image/png');
            state.kind = 'image';
            update();
            notify();
        }
        finally {
            URL.revokeObjectURL(url);
        }
    }
    catch (err) {
        q('[data-image-status]').textContent = err.message || 'Не вдалося прочитати файл';
    }
    finally {
        e.target.value = '';
    } };
    update();
    return { set(type, block, style) { category = type; state = M.clean(style, type, block); update(); }, get() { return M.clean(state, category); } };
};
