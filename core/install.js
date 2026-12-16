'use strict';
(async () => {
    if (window.FFBPlatformReady) await window.FFBPlatformReady;
    const button = document.getElementById('install');
    if (!button) return;
    const card = document.getElementById('installCard');
    if (window.FFBPlatform?.telegram) { (card || button).hidden = true; return; }
    const dialog = document.getElementById('installDialog');
    const close = document.getElementById('installClose');
    const runtime = window.FFBRuntime;
    function updateButton() { (card || button).hidden = !runtime.canInstall(); button.disabled = runtime.installBusy(); }
    function closeDialog() {
        if (typeof dialog.close === 'function') dialog.close();
        else dialog.removeAttribute('open');
    }
    function help() {
        const messages = FFBI18n[document.documentElement.lang] || FFBI18n.uk;
        const tr = messages.installation;
        document.getElementById('installIntro').textContent = tr.intro;
        document.getElementById('installNote').textContent = tr.note;
        const list = document.getElementById('installSteps');
        list.replaceChildren(...tr[runtime.device()].map(step => {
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
    close.addEventListener('click', closeDialog);
    runtime.onInstallChange(reason => {
        updateButton();
        if (reason === 'installed' && dialog.open) closeDialog();
    });
    button.addEventListener('click', () => runtime.requestInstall(help));
    updateButton();
})();
