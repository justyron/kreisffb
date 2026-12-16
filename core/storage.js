'use strict';
// Keep original draft keys. A separate baseline prevents old drafts from silently replacing a newer publication.
window.FFBStorage = (() => {
    const keys = FFBConfig.drafts;
    const keyFor = name => name === 'content' ? FFBConfig.contentDraft : keys[name];
    const metaKey = key => key + ':published-base';
    const canonical = value => JSON.stringify(value, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(key => [key, v[key]])) : v);
    function fingerprint(value) {
        const s = canonical(value);
        let a = 2166136261, b = 5381;
        for (let i = 0; i < s.length; i++) {
            a = Math.imul(a ^ s.charCodeAt(i), 16777619);
            b = Math.imul(b, 33) ^ s.charCodeAt(i);
        }
        return `${s.length}:${a >>> 0}:${b >>> 0}`;
    }
    function inspect(name, published, validate) {
        const key = keyFor(name), raw = localStorage.getItem(key);
        if (raw === null)
            return { state: 'none', value: published };
        try {
            const value = validate(JSON.parse(raw));
            if (published != null && canonical(value) === canonical(validate(published)))
                return { state: 'same', value };
            const base = localStorage.getItem(metaKey(key));
            return { state: published != null && base === fingerprint(validate(published)) ? 'current' : 'conflict', value };
        }
        catch (error) {
            return { state: 'invalid', error };
        }
    }
    function editor(name, validate) {
        const key = keyFor(name);
        let expected, base, protect = false, initialized = false;
        function open(published) {
            base = published == null ? null : fingerprint(validate(published));
            expected = localStorage.getItem(key);
            initialized = true;
            protect = false;
            const result = inspect(name, published, validate);
            if (result.state === 'invalid') {
                protect = true;
                alert('Чернетка «' + name + '» пошкоджена. Її не видалено. Показано опубліковану базу, якщо доступна.');
                return published == null ? null : validate(published);
            }
            if (result.state === 'conflict') {
                if (confirm('Чернетка «' + name + '» відрізняється від опублікованої бази або її походження невідоме. OK — відкрити чернетку; Cancel — опубліковану базу (чернетка збережеться).')) {
                    // Do not silently mark a stale draft as current.
                    base = localStorage.getItem(metaKey(key));
                    return result.value;
                }
                protect = true;
                return published == null ? null : validate(published);
            }
            return result.value == null ? null : validate(result.value);
        }
        function save(data, options = {}) {
            if (!initialized)
                throw Error('Чернетку ще не відкрито.');
            if (localStorage.getItem(key) !== expected)
                throw Error('Чернетка змінена в іншій вкладці. Експортуй свою копію та відкрий редактор заново.');
            if (protect && !options.replace && !confirm('Замінити попередню локальну чернетку? Спочатку експортуй її, якщо вона потрібна.'))
                throw Error('Попередню чернетку збережено.');
            const raw = JSON.stringify(validate(data));
            localStorage.setItem(key, raw);
            expected = raw;
            protect = false;
            // Metadata is optional; a failed write only causes a warning next time.
            try {
                if (base === null)
                    localStorage.removeItem(metaKey(key));
                else
                    localStorage.setItem(metaKey(key), base);
            }
            catch { }
        }
        function reset(published) { const previous = base; base = published == null ? null : fingerprint(validate(published)); try {
            save(published, { replace: true });
        }
        catch (error) {
            base = previous;
            throw error;
        } }
        return { open, save, reset };
    }
    function restoreAll(data) {
        const entries = Object.entries(keys), old = new Map();
        for (const [, key] of entries)
            for (const k of [key, metaKey(key)])
                old.set(k, localStorage.getItem(k));
        try {
            for (const [name, key] of entries) {
                localStorage.setItem(key, JSON.stringify(data[name]));
                localStorage.removeItem(metaKey(key));
            }
        }
        catch (error) {
            for (const [key, value] of old) {
                try {
                    if (value === null)
                        localStorage.removeItem(key);
                    else
                        localStorage.setItem(key, value);
                }
                catch { }
            }
            throw error;
        }
    }
    // Each editor owns its current form. Share the unload guard and optionally report unsaved work to Studio.
    const guards = new Map();
    const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('ffbmap-editor-state') : null;
    function pending() { return [...guards].filter(([, check]) => check()).map(([name]) => name); }
    window.addEventListener?.('beforeunload', event => { if (pending().length) {
        event.preventDefault();
        event.returnValue = '';
    } });
    channel?.addEventListener('message', event => { if (event.data?.kind === 'query') {
        const names = pending();
        if (names.length)
            channel.postMessage({ kind: 'reply', id: event.data.id, names });
    } });
    function guard(name, check) { guards.set(name, check); }
    function queryPending() {
        if (!channel)
            return Promise.resolve([]);
        return new Promise(resolve => { const id = globalThis.crypto?.randomUUID?.() || String(Math.random()), names = new Set(pending()); const receive = e => { if (e.data?.kind === 'reply' && e.data.id === id)
            for (const n of e.data.names || [])
                names.add(n); }; channel.addEventListener('message', receive); channel.postMessage({ kind: 'query', id }); setTimeout(() => { channel.removeEventListener('message', receive); resolve([...names]); }, 250); });
    }
    return { inspect, editor, restoreAll, fingerprint, guard, queryPending };
})();
