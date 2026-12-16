'use strict';
(() => {
    const { clean } = FFBMarkers;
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
    Object.assign(FFBMarkers, { validatePresets, published, draft });
})();
