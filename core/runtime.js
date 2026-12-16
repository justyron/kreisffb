'use strict';
// Browser-only helpers shared by portal, map and informational pages.
// Do not load this file in Studio or the service worker.
window.FFBRuntime = (() => {
    const languageKey = 'ffb-language';
    const mode = window.matchMedia('(display-mode: standalone)');
    const validLanguage = value => FFBConfig.langs.includes(value);
    // Keep an explicit selection for the current page even if storage is blocked.
    let sessionLanguage = null;
    function savedLanguage() {
        if (sessionLanguage) return sessionLanguage;
        try {
            const value = localStorage.getItem(languageKey);
            return validLanguage(value) ? value : null;
        } catch { return null; }
    }
    function language() {
        const value = window.FFBPlatform?.language();
        return savedLanguage() || (validLanguage(value) ? value : 'uk');
    }
    function saveLanguage(value) {
        if (!validLanguage(value)) return false;
        sessionLanguage = value;
        try { localStorage.setItem(languageKey,value); } catch {}
        return true;
    }
    const standalone = () => navigator.standalone === true || mode.matches;
    let installPrompt = null, installed = false, installing = false;
    const listeners = new Set();
    const notify = reason => listeners.forEach(fn => fn(reason));
    const canInstall = () => !standalone() && !window.FFBPlatform?.telegram && !installed;
    const onInstallChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };
    const navigation = app => [...FFBConfig.navigation.primary, app ? FFBConfig.navigation.appTail : FFBConfig.navigation.browserTail];
    const navIcon = (key,custom) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${custom || FFBConfig.navigation.icons[key] || FFBConfig.navigation.icons.about}</svg>`;
    function device() {
        const ua = navigator.userAgent || '';
        if (/iPad|iPhone|iPod/i.test(ua) || (/Mac/i.test(navigator.platform || '') && navigator.maxTouchPoints > 1)) return 'ios';
        if (/Android/i.test(ua)) return 'android';
        return /Mac/i.test(ua) ? 'mac' : 'other';
    }
    window.addEventListener?.('beforeinstallprompt', event => { if (!canInstall()) return; event.preventDefault(); installPrompt = event; notify('prompt'); });
    window.addEventListener?.('appinstalled', () => { installed = true; installPrompt = null; notify('installed'); });
    async function requestInstall(help) {
        if (!canInstall() || installing) return;
        if (!installPrompt) { help(); return; }
        const prompt = installPrompt; installPrompt = null; installing = true; notify('busy');
        try { await prompt.prompt(); await prompt.userChoice; }
        catch { if (canInstall()) help(); }
        finally { installing = false; notify('busy'); }
    }
    function syncDisplayMode() {
        document.documentElement.dataset.ffbStandalone = String(standalone());
    }
    syncDisplayMode();
    const modeChanged = () => { syncDisplayMode(); notify('mode'); };
    if (mode.addEventListener) mode.addEventListener('change',modeChanged);
    else if (mode.addListener) mode.addListener(modeChanged);

    let registrationScheduled = false;
    function registerServiceWorker() {
        if (registrationScheduled || !('serviceWorker' in navigator) || location.protocol === 'file:') return;
        registrationScheduled = true;
        Promise.resolve(window.FFBPlatformReady).catch(() => {}).then(() => {
            if (window.FFBPlatform?.telegram) return;
            const register = () => navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(error => console.warn('FFB PWA:',error));
            const idle = () => {
                if ('requestIdleCallback' in window) window.requestIdleCallback(register,{timeout:2000});
                else setTimeout(register,250);
            };
            if (document.readyState === 'complete') idle();
            else window.addEventListener('load',idle,{once:true});
        });
    }
    return Object.freeze({language,savedLanguage,saveLanguage,standalone,canInstall,device,navigation,navIcon,onInstallChange,requestInstall,installBusy:()=>installing,syncDisplayMode,registerServiceWorker});
})();
