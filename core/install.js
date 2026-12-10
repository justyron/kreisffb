'use strict';
(() => {
    const button = document.getElementById('install');
    if (!button) return;
    const card = document.getElementById('installCard');
    if (window.FFBPlatform?.telegram) { (card || button).hidden = true; return; }
    const dialog = document.getElementById('installDialog');
    const close = document.getElementById('installClose');
    const mode = window.matchMedia('(display-mode: standalone)');
    let deferredPrompt = null, installedThisSession = false, busy = false;
    const isStandalone = () => mode.matches || navigator.standalone === true || installedThisSession;
    function updateButton() { (card || button).hidden = isStandalone(); button.disabled = busy; }
    function platform() {
        const ua = navigator.userAgent;
        if (/iPad|iPhone|iPod/i.test(ua) || (/Mac/i.test(navigator.platform) && navigator.maxTouchPoints > 1))
            return 'ios';
        if (/Android/i.test(ua))
            return 'android';
        if (/Mac/i.test(ua))
            return 'mac';
        return 'other';
    }
    function help() {
        const messages = FFBI18n[document.documentElement.lang] || FFBI18n.uk;
        const tr = messages.installation;
        document.getElementById('installIntro').textContent = tr.intro;
        document.getElementById('installNote').textContent = tr.note;
        const list = document.getElementById('installSteps');
        list.replaceChildren(...tr[platform()].map(step => {
            const li = document.createElement('li');
            li.textContent = step;
            return li;
        }));
        close.textContent = messages.close;
        if (typeof dialog.showModal === 'function') {
            if (!dialog.open)
                dialog.showModal();
        }
        else
            dialog.setAttribute('open', '');
    }
    close.addEventListener('click', () => {
        if (typeof dialog.close === 'function')
            dialog.close();
        else
            dialog.removeAttribute('open');
    });
    window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); deferredPrompt = event; updateButton(); });
    window.addEventListener('appinstalled', () => {
        installedThisSession = true;
        deferredPrompt = null;
        updateButton();
        if (dialog.open)
            dialog.close();
    });
    if (mode.addEventListener)
        mode.addEventListener('change', updateButton);
    else if (mode.addListener)
        mode.addListener(updateButton);
    button.addEventListener('click', async () => {
        if (isStandalone() || busy)
            return;
        if (!deferredPrompt) {
            help();
            return;
        }
        const prompt = deferredPrompt;
        deferredPrompt = null;
        busy = true;
        updateButton();
        try {
            await prompt.prompt();
            const choice = await prompt.userChoice;
            // Hide after the browser confirms installation via appinstalled.
        }
        catch {
            help();
        }
        finally {
            busy = false;
            updateButton();
        }
    });
    updateButton();
})();
