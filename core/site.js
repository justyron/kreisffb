'use strict';
// Text used by the information pages and public map navigation.
const siteWords = {
  "uk": {
    "about_author": "Автор і розробник",
    "about_credits": "Джерела карти",
    "about_disclaimer": "Це не офіційний державний сервіс. Графіки роботи, правила й вимоги можуть змінюватися. Перевіряйте інформацію безпосередньо в установах.",
    "about_intro": "Українці FFB — незалежний локальний довідник для українців у Landkreis Fürstenfeldbruck. Його основа — інтерактивна карта FFBMap та практичні матеріали.",
    "about_privacy": "Карта запитує геопозицію лише після натискання відповідної кнопки та дозволу користувача. Картографічні сервіси й зовнішні посилання працюють через сторонніх постачальників.",
    "backGuide": "До гайда",
    "contact": "Зв’язок з автором у Telegram ↗",
    "home_app": "Українці FFB у твоєму смартфоні",
    "home_free": "Безкоштовно. Без магазину застосунків.",
    "home_install": "Встановити застосунок",
    "nav_privacy": "Конфіденційність",
    "notice": "Незалежний інформаційний проєкт",
    "install_unavailable": "Застосунок уже встановлено або відкрито в Telegram."
  },
  "en": {
    "about_author": "Author and developer",
    "about_credits": "Map sources",
    "about_disclaimer": "This is not an official government service. Opening hours, rules and requirements may change. Verify details with the relevant organisations.",
    "about_intro": "Українці FFB is an independent local guide for Ukrainians in Landkreis Fürstenfeldbruck, built around the interactive FFBMap and practical resources.",
    "about_privacy": "The map requests location only after you select the location button and grant permission. Map services and external links use third-party providers.",
    "backGuide": "Back to guide",
    "contact": "Contact the author on Telegram ↗",
    "home_app": "Українці FFB on your smartphone",
    "home_free": "Free. No app store required.",
    "home_install": "Install app",
    "nav_privacy": "Privacy policy",
    "notice": "Independent information project",
    "install_unavailable": "The app is already installed or open in Telegram."
  },
  "de": {
    "about_author": "Autor und Entwickler",
    "about_credits": "Kartengrundlagen",
    "about_disclaimer": "Dies ist kein offizieller Behördendienst. Öffnungszeiten, Regeln und Anforderungen können sich ändern. Bitte prüfe Angaben direkt bei den zuständigen Stellen.",
    "about_intro": "Українці FFB ist ein unabhängiger lokaler Wegweiser für Ukrainer im Landkreis Fürstenfeldbruck. Grundlage sind die interaktive FFBMap und praktische Materialien.",
    "about_privacy": "Die Karte fragt den Standort nur nach Betätigung der Standorttaste und mit deiner Zustimmung ab. Kartendienste und externe Links werden von Drittanbietern bereitgestellt.",
    "backGuide": "Zum Wegweiser",
    "contact": "Autor auf Telegram kontaktieren ↗",
    "home_app": "Українці FFB auf deinem Smartphone",
    "home_free": "Kostenlos. Ohne App-Store.",
    "home_install": "App installieren",
    "nav_privacy": "Datenschutz",
    "notice": "Unabhängiges Informationsprojekt",
    "install_unavailable": "Die App ist bereits installiert oder in Telegram geöffnet."
  }
};
const navKeys = {"nav_home":"home","nav_map":"map","map_nav_guide":"guide","home_groups":"communities","map_nav_more":"more","nav_about":"about","map_tagline":"tagline"};
for (const [lang, words] of Object.entries(siteWords)) {
    for (const [key, name] of Object.entries(navKeys)) words[key] = FFBConfig.navigation.labels[lang][name];
    Object.freeze(words);
}
window.FFBSiteWords = Object.freeze(siteWords);
// The portal shell translates its own pages; only the map uses this adapter.
if (document.body.classList.contains('map-page')) (async () => {
    await Promise.resolve(window.FFBPlatformReady).catch(() => {});
    const words = window.FFBSiteWords;
    const root = document.documentElement;
    const runtime = window.FFBRuntime;
    const nav = FFBConfig.navigation;
    // Map and portal consume the same routes, order, labels and icon paths.
    const keyByPage = Object.fromEntries(Object.entries(navKeys).map(([key,page])=>[page,key]));
    function navLink(page, display) {
        return `<a href="${nav.routes[page]}"${page==='map'?' aria-current="page"':''}${display?' data-display-link="'+display+'"':''}><span class="map-nav-icon">${runtime.navIcon(page)}</span><span data-site-t="${keyByPage[page]}"></span></a>`;
    }
    const top=document.querySelector('.map-topnav'), bottom=document.querySelector('.map-bottomnav');
    if(top) top.innerHTML=nav.primary.map(page=>navLink(page)).join('')+navLink(nav.browserTail,'browser')+navLink(nav.appTail,'app');
    if(bottom) bottom.innerHTML=runtime.navigation(true).map(page=>navLink(page)).join('');
    function render(l) {
        const w = words[l] || words.uk;
        document.querySelectorAll('[data-site-t]').forEach(n => { n.textContent = w[n.dataset.siteT] || words.uk[n.dataset.siteT]; });
        document.querySelectorAll('[data-lang]').forEach(b => { const active = b.dataset.lang === l; b.classList.toggle('active',active); b.setAttribute('aria-pressed',String(active)); });
        document.title = 'Українці FFB · FFBMap';
    }
    render(root.lang);
    new MutationObserver(() => render(root.lang)).observe(root,{attributes:true,attributeFilter:['lang']});
})();
