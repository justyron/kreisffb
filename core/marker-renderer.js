'use strict';
window.FFBMarkers = (() => {
    const color = (x, d) => typeof x === 'string' && /^#[a-f0-9]{6}$/i.test(x) ? x : d;
    const isImage = x => typeof x === 'string' && x.length <= 300000 && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(x);
    function library() { return window.FFBSymbols; }
    function base(type, block) { const t = FFB.types[type] || FFB.types.other; return { kind: type === 'block' ? 'text' : 'graphic', symbol: Object.hasOwn(library(), type) ? type : 'other', text: type === 'block' ? (block || 'J') : '', image: '', bg: t[0], fg: '#FFFFFF', shape: FFBConfig.markerShape, size: FFBConfig.markerSize, outline: true, shadow: true }; }
    function clean(raw, type = 'other', block = '') { const d = base(type, block), a = raw || {}, kind = ['graphic', 'text', 'image'].includes(a.kind) ? a.kind : d.kind; return { kind: kind === 'image' && !isImage(a.image) ? 'graphic' : kind, symbol: Object.hasOwn(library(), a.symbol) ? a.symbol : (d.symbol || 'other'), text: String(type === 'block' && kind === 'text' && block ? block : a.text ?? d.text).slice(0, 6), image: kind === 'image' && isImage(a.image) ? a.image : '', bg: color(a.bg, d.bg), fg: color(a.fg, d.fg), shape: ['rounded', 'square', 'circle'].includes(a.shape) ? a.shape : d.shape, size: Math.round(Math.max(20, Math.min(52, Number(a.size) || d.size))), outline: typeof a.outline === 'boolean' ? a.outline : d.outline, shadow: typeof a.shadow === 'boolean' ? a.shadow : d.shadow }; }
    function render(type, block, a) { const s = clean(a, type, block), esc = FFB.esc; const text = s.text || block || 'J'; let graphic = s.kind === 'text' ? `<b style="font-size:${(text.length > 4 ? s.size * 9 / 34 : text.length > 2 ? s.size * 12 / 34 : s.size * 17 / 34)}px">${esc(text)}</b>` : s.kind === 'image' ? `<img alt="" src="${s.image}" style="width:75%;height:75%;object-fit:contain;pointer-events:none">` : `<svg viewBox="0 0 24 24" width="${Math.round(s.size * .68)}" height="${Math.round(s.size * .68)}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${esc((library()[s.symbol] || library().other)[1])}"/></svg>`; return `<span class="plaque" style="--poi:${s.bg};color:${s.fg};width:${s.size}px;height:${s.size}px;border-radius:${s.shape === 'circle' ? '50%' : s.shape === 'square' ? '0' : '7px'};border:${s.outline ? '2px solid #fff' : '0'};box-shadow:${s.shadow ? '0 1px 4px #0004' : 'none'}">${graphic}</span>`; }
    function validatePresets(d) { if (d?.schema !== 1 || !Array.isArray(d.presets))
        throw Error('Invalid presets'); const ids = new Set(); return { schema: 1, presets: d.presets.map(p => { if (!p || typeof p.id !== 'string' || !p.id || ids.has(p.id) || !String(p.name || '').trim() || !Object.hasOwn(FFB.types, p.category) || !p.appearance)
            throw Error('Invalid preset'); ids.add(p.id); return { id: p.id, name: String(p.name).trim().slice(0, 80), category: p.category, appearance: clean(p.appearance, p.category) }; }) }; }
    function published() { try {
        return validatePresets(window.FFBPublishedPresets);
    }
    catch (e) {
        window.FFBPresetLoadError = true;
        return { schema: 1, presets: [] };
    } }
    function draft() { const result = FFBStorage.inspect('presets', published(), validatePresets); return result.state === 'invalid' ? published() : result.state === 'conflict' && !confirm('Бібліотека пресетів відрізняється від опублікованої. Використати локальні пресети?') ? published() : result.value; }
    return { library, base, clean, render, validatePresets, published, draft };
})();
