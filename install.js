'use strict';
(() => {
    const button = document.getElementById('install');
    const dialog = document.getElementById('installDialog');
    const close = document.getElementById('installClose');
    const mode = window.matchMedia('(display-mode: standalone)');
    let deferredPrompt = null, installedThisSession = false, busy = false;
    const text = {
        uk: {
            intro: 'Додай карту на головний екран.', close: 'Закрити',
            ios: ['Відкрий цю сторінку в Safari (якщо зараз ти в іншому застосунку).', 'Натисни «Поділитися» (квадрат зі стрілкою вгору).', 'Обери «На початковий екран».', 'Якщо є опція «Відкрити як вебпрограму», увімкни її та натисни «Додати».'],
            android: ['Відкрий цю сторінку в Chrome.', 'Відкрий меню ⋮ та обери «Встановити застосунок» або «Додати на головний екран».', 'Підтвердь встановлення.'],
            mac: ['У Safari вибери «Файл» → «Додати до Dock» (macOS Sonoma або новіша).', 'Або відкрий сайт у Chrome / Edge і скористайся пунктом встановлення застосунку.'],
            other: ['Відкрий карту в Chrome або Edge.', 'Знайди пункт встановлення застосунку в адресному рядку чи меню браузера.', 'Підтвердь встановлення.'],
            note: 'Застосунок безкоштовний. Назви пунктів меню можуть відрізнятися залежно від версії системи та браузера.'
        },
        de: {
            intro: 'Füge die Karte zum Startbildschirm hinzu.', close: 'Schließen',
            ios: ['Öffne diese Seite in Safari, falls du sie gerade in einer anderen App ansiehst.', 'Tippe auf „Teilen“ (Quadrat mit Pfeil nach oben).', 'Wähle „Zum Home-Bildschirm“.', 'Aktiviere ggf. „Als Web-App öffnen“ und tippe auf „Hinzufügen“.'],
            android: ['Öffne diese Seite in Chrome.', 'Öffne das Menü ⋮ und wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“.', 'Bestätige die Installation.'],
            mac: ['Wähle in Safari „Ablage“ → „Zum Dock hinzufügen“ (macOS Sonoma oder neuer).', 'Oder öffne die Website in Chrome / Edge und nutze die Installationsoption.'],
            other: ['Öffne die Karte in Chrome oder Edge.', 'Suche die Installationsoption in der Adressleiste oder im Browsermenü.', 'Bestätige die Installation.'],
            note: 'Die App ist kostenlos. Menüpunkte können je nach Betriebssystem und Browser abweichen.'
        },
        en: {
            intro: 'Add the map to your home screen.', close: 'Close',
            ios: ['Open this page in Safari if you are currently viewing it in another app.', 'Tap Share (the square with an upward arrow).', 'Choose Add to Home Screen.', 'Enable Open as Web App if offered, then tap Add.'],
            android: ['Open this page in Chrome.', 'Open the ⋮ menu and select Install app or Add to Home screen.', 'Confirm installation.'],
            mac: ['In Safari, choose File → Add to Dock (macOS Sonoma or newer).', 'Alternatively, open the site in Chrome / Edge and choose the app installation option.'],
            other: ['Open the map in Chrome or Edge.', 'Look for the install option in the address bar or browser menu.', 'Confirm installation.'],
            note: 'The app is free. Menu labels may vary by operating system and browser version.'
        }
    };
    const isStandalone = () => mode.matches || navigator.standalone === true || installedThisSession;
    function updateButton() { button.hidden = isStandalone(); button.disabled = busy; }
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
        const tr = text[document.documentElement.lang] || text.uk;
        document.getElementById('installIntro').textContent = tr.intro;
        document.getElementById('installNote').textContent = tr.note;
        const list = document.getElementById('installSteps');
        list.replaceChildren(...tr[platform()].map(step => {
            const li = document.createElement('li');
            li.textContent = step;
            return li;
        }));
        close.textContent = tr.close;
        if (typeof dialog.showModal === 'function') {
            if (!dialog.open)
                dialog.showModal();
        }
        else
            dialog.setAttribute('open', '');
    }
    close.addEventListener('click', () => { if (typeof dialog.close === 'function')
        dialog.close();
    else
        dialog.removeAttribute('open'); });
    window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); deferredPrompt = event; updateButton(); });
    window.addEventListener('appinstalled', () => { installedThisSession = true; deferredPrompt = null; updateButton(); if (dialog.open)
        dialog.close(); });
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
            if (choice?.outcome === 'accepted')
                installedThisSession = true;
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
