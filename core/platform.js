'use strict';
// Public map adapter. The editor and the data model do not depend on Telegram.
(() => {
function createPlatform() {
    const api = window.Telegram?.WebApp;
    // The SDK also exists on ordinary web pages. Its presence alone is not a launch signal.
    const telegram = Boolean(api && (api.initData || (api.platform && api.platform !== 'unknown')));
    const sdk = telegram ? api : null;
    const supports = version => Boolean(sdk && typeof sdk.isVersionAtLeast === 'function' && sdk.isVersionAtLeast(version));
    const nativeLocation = Boolean(supports('8.0') && sdk.LocationManager?.init && sdk.LocationManager?.getLocation);
    const attempt = fn => { try { return fn(); } catch (error) { console.warn('Telegram adapter:', error.message); } };
    function language() {
        const code = String(sdk?.initDataUnsafe?.user?.language_code || '').toLowerCase().split(/[-_]/)[0];
        return ['uk', 'de', 'en'].includes(code) ? code : 'uk';
    }
    function viewport() {
        if (!telegram) return;
        const root = document.documentElement;
        const height = Number(sdk.viewportStableHeight);
        if (height > 0) root.style.setProperty('--ffb-tg-height', `${height}px`);
        for (const edge of ['top', 'right', 'bottom', 'left']) {
            const system = Math.max(0, Number(sdk.safeAreaInset?.[edge]) || 0);
            const content = Math.max(0, Number(sdk.contentSafeAreaInset?.[edge]) || 0);
            root.style.setProperty(`--ffb-tg-${edge}`, `${system + content}px`);
        }
    }
    if (telegram) {
        document.documentElement.dataset.platform = 'telegram';
        viewport();
        attempt(() => sdk.expand());
        attempt(() => sdk.setHeaderColor('#183b63'));
        attempt(() => sdk.setBackgroundColor('#f7f9fb'));
        // Do not request fullscreen: keep Telegram's usual close/minimize controls.
    }
    function requestLocation(result, unavailable) {
        if (!nativeLocation) { unavailable(); return; }
        const manager = sdk.LocationManager;
        let settled = false;
        const finish = (fn, value) => { if (!settled) { settled = true; fn(value); } };
        const ready = () => {
            if (manager.isLocationAvailable === false) { finish(unavailable); return; }
            try {
                manager.getLocation(p => {
                    const lat = p?.latitude, lng = p?.longitude;
                    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) { finish(result, null); return; }
                    const accuracy = p.horizontal_accuracy;
                    finish(result, { lat, lng, accuracy: Number.isFinite(accuracy) && accuracy >= 0 ? accuracy : null });
                });
            } catch { finish(result, null); }
        };
        try { if (manager.isInited) ready(); else manager.init(ready); }
        catch { finish(unavailable); }
    }
    function attach({ map, canGoBack, goBack }) {
        if (!telegram) return;
        const resize = () => { viewport(); requestAnimationFrame(() => map.invalidateSize({ pan: false })); };
        const syncBack = () => attempt(() => { if (canGoBack()) sdk.BackButton?.show(); else sdk.BackButton?.hide(); });
        if (supports('6.1') && sdk.BackButton) {
            attempt(() => sdk.BackButton.onClick(() => { goBack(); syncBack(); }));
            const observer = new MutationObserver(syncBack);
            for (const id of ['catalog', 'articlePanel']) {
                const panel = document.getElementById(id);
                if (panel) observer.observe(panel, { attributes: true, attributeFilter: ['hidden'] });
            }
            map.on('zoomend', syncBack);
            syncBack();
        }
        attempt(() => sdk.onEvent('viewportChanged', e => { if (e?.isStateStable !== false) resize(); }));
        if (supports('8.0')) {
            for (const event of ['safeAreaChanged', 'contentSafeAreaChanged', 'activated']) attempt(() => sdk.onEvent(event, resize));
        }
        // Only deliberate external article/route clicks are handed to Telegram.
        document.addEventListener('click', event => {
            const a = event.target.closest?.('#articleBody a[href]');
            if (!a || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !/^https?:$/.test(a.protocol)) return;
            try { sdk.openLink(a.href); event.preventDefault(); } catch { /* ordinary link remains usable */ }
        });
        resize();
        attempt(() => sdk.ready());
    }
    return Object.freeze({ telegram, nativeLocation, language, requestLocation, attach });
}
    // Only Mini App launches need the external SDK. Keep a session flag for internal navigation.
    const launch = /(?:^|[#?&])tgWebApp(?:Data|Version|Platform|ThemeParams)=/.test(location.hash + '&' + location.search);
    const stored = () => { try { return sessionStorage.getItem('ffb-telegram-session') === '1'; } catch { return false; } };
    function finish() {
        const platform = window.FFBPlatform = createPlatform();
        if (platform.telegram) { try { sessionStorage.setItem('ffb-telegram-session', '1'); } catch {} }
        return platform;
    }
    if (window.Telegram?.WebApp || !(launch || stored() || window.TelegramWebviewProxy)) {
        window.FFBPlatformReady = Promise.resolve(finish());
        return;
    }
    window.FFBPlatformReady = new Promise(resolve => {
        const script = document.createElement('script');
        script.src = 'https://telegram.org/js/telegram-web-app.js';
        let done = false;
        const complete = () => { if (done) return; done = true; clearTimeout(timer); resolve(finish()); };
        const timer = setTimeout(() => { script.remove(); complete(); }, 5000);
        script.onload = complete;
        script.onerror = complete;
        document.head.append(script);
    });
})();
