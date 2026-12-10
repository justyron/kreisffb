'use strict';
(() => {
 const words = {
  "uk": {
    "nav_map": "Карта",
    "nav_documents": "Документи",
    "nav_camp": "Життя в таборі",
    "nav_integration": "Інтеграція",
    "nav_about": "Про проєкт",
    "tagline": "Довідник українців · Landkreis Fürstenfeldbruck",
    "notice": "Незалежний інформаційний проєкт",
    "read": "Читати статтю ↗",
    "visit": "Відкрити сайт ↗",
    "articleLanguage": "Стаття українською",
    "backMap": "Відкрити карту",
    "contact": "Зв’язок з автором у Telegram ↗",
    "documents_intro": "Документи, соціальні виплати та юридична допомога. Тут зібрані матеріали й посилання, які вже є в нашому довіднику.",
    "camp_intro": "Практична інформація про повсякденне життя в таборі Fliegerhorst Fürstenfeldbruck.",
    "integration_intro": "Консультаційні центри та служби підтримки в окрузі Fürstenfeldbruck і Мюнхені.",
    "about_intro": "UKR FFB — незалежний локальний довідник для українців у Landkreis Fürstenfeldbruck. Його основа — інтерактивна карта FFBMap та практичні матеріали.",
    "about_disclaimer": "Це не офіційний державний сервіс. Графіки роботи, правила й вимоги можуть змінюватися. Перевіряйте інформацію безпосередньо в установах.",
    "about_privacy": "Карта запитує геопозицію лише після натискання відповідної кнопки та дозволу користувача. Картографічні сервіси й зовнішні посилання працюють через сторонніх постачальників.",
    "about_author": "Автор і розробник",
    "about_credits": "Джерела карти",
    "fiktion_title": "Fiktionsbescheinigung",
    "fiktion_desc": "Довідка про тимчасовий статус",
    "legal_title": "Юридична допомога",
    "legal_desc": "Допомога людям з невисоким доходом",
    "ab_title": "Ausländerbehörde",
    "ab_desc": "Міграційна служба округу",
    "jc_title": "Jobcenter",
    "jc_desc": "Офіційний сайт Jobcenter Fürstenfeldbruck",
    "admin_title": "Адміністрація табору",
    "admin_desc": "Організаційні питання",
    "caritas_title": "Caritas",
    "caritas_desc": "Консультації та підтримка",
    "medical_title": "Медицина",
    "medical_desc": "Медична допомога в таборі",
    "malteser_title": "Malteser",
    "malteser_desc": "Сервіси й підтримка",
    "canteen_title": "Їдальня",
    "canteen_desc": "Харчування в таборі",
    "zam_title": "Caritas – ZAM",
    "zam_desc": "Центр притулку та міграції",
    "kap_title": "Caritas – KAP",
    "kap_desc": "Консультації щодо бездомності",
    "bellevue_title": "Bellevue di Monaco",
    "bellevue_desc": "Консультації в Мюнхені",
    "ucc_title": "Український консультаційний центр",
    "ucc_desc": "ICMPD · Мюнхен"
  },
  "de": {
    "nav_map": "Karte",
    "nav_documents": "Dokumente",
    "nav_camp": "Leben in der Unterkunft",
    "nav_integration": "Integration",
    "nav_about": "Über das Projekt",
    "tagline": "Wegweiser für Ukrainer · Landkreis Fürstenfeldbruck",
    "notice": "Unabhängiges Informationsprojekt",
    "read": "Artikel lesen ↗",
    "visit": "Website öffnen ↗",
    "articleLanguage": "Artikel auf Ukrainisch",
    "backMap": "Karte öffnen",
    "contact": "Autor auf Telegram kontaktieren ↗",
    "documents_intro": "Dokumente, Sozialleistungen und rechtliche Hilfe. Hier findest du Materialien und Links aus unserem Wegweiser.",
    "camp_intro": "Praktische Informationen zum Alltag in der Unterkunft Fliegerhorst Fürstenfeldbruck.",
    "integration_intro": "Beratungsstellen und Unterstützungsangebote im Landkreis Fürstenfeldbruck und in München.",
    "about_intro": "UKR FFB ist ein unabhängiger lokaler Wegweiser für Ukrainer im Landkreis Fürstenfeldbruck. Grundlage sind die interaktive FFBMap und praktische Materialien.",
    "about_disclaimer": "Dies ist kein offizieller Behördendienst. Öffnungszeiten, Regeln und Anforderungen können sich ändern. Bitte prüfe Angaben direkt bei den zuständigen Stellen.",
    "about_privacy": "Die Karte fragt den Standort nur nach Betätigung der Standorttaste und mit deiner Zustimmung ab. Kartendienste und externe Links werden von Drittanbietern bereitgestellt.",
    "about_author": "Autor und Entwickler",
    "about_credits": "Kartengrundlagen",
    "fiktion_title": "Fiktionsbescheinigung",
    "fiktion_desc": "Bescheinigung über den vorläufigen Aufenthaltsstatus",
    "legal_title": "Rechtliche Hilfe",
    "legal_desc": "Hilfe für Menschen mit geringem Einkommen",
    "ab_title": "Ausländerbehörde",
    "ab_desc": "Ausländerbehörde des Landkreises",
    "jc_title": "Jobcenter",
    "jc_desc": "Offizielle Website des Jobcenters Fürstenfeldbruck",
    "admin_title": "Verwaltung der Unterkunft",
    "admin_desc": "Organisatorische Fragen",
    "caritas_title": "Caritas",
    "caritas_desc": "Beratung und Unterstützung",
    "medical_title": "Medizinische Versorgung",
    "medical_desc": "Medizinische Hilfe in der Unterkunft",
    "malteser_title": "Malteser",
    "malteser_desc": "Angebote und Unterstützung",
    "canteen_title": "Kantine",
    "canteen_desc": "Verpflegung in der Unterkunft",
    "zam_title": "Caritas – ZAM",
    "zam_desc": "Zentrum Asyl und Migration",
    "kap_title": "Caritas – KAP",
    "kap_desc": "Beratung bei Wohnungslosigkeit",
    "bellevue_title": "Bellevue di Monaco",
    "bellevue_desc": "Beratung in München",
    "ucc_title": "Ukrainian Consultation Centre",
    "ucc_desc": "ICMPD · München"
  },
  "en": {
    "nav_map": "Map",
    "nav_documents": "Documents",
    "nav_camp": "Camp guide",
    "nav_integration": "Integration",
    "nav_about": "About",
    "tagline": "Guide for Ukrainians · Landkreis Fürstenfeldbruck",
    "notice": "Independent information project",
    "read": "Read article ↗",
    "visit": "Visit website ↗",
    "articleLanguage": "Article in Ukrainian",
    "backMap": "Open map",
    "contact": "Contact the author on Telegram ↗",
    "documents_intro": "Documents, social benefits and legal assistance. Find resources and links from our existing guide.",
    "camp_intro": "Practical information about daily life at the Fliegerhorst Fürstenfeldbruck accommodation centre.",
    "integration_intro": "Advice and support services in Fürstenfeldbruck district and Munich.",
    "about_intro": "UKR FFB is an independent local guide for Ukrainians in Landkreis Fürstenfeldbruck, built around the interactive FFBMap and practical resources.",
    "about_disclaimer": "This is not an official government service. Opening hours, rules and requirements may change. Verify details with the relevant organisations.",
    "about_privacy": "The map requests location only after you select the location button and grant permission. Map services and external links use third-party providers.",
    "about_author": "Author and developer",
    "about_credits": "Map sources",
    "fiktion_title": "Fiktionsbescheinigung",
    "fiktion_desc": "Temporary residence status certificate",
    "legal_title": "Legal assistance",
    "legal_desc": "Help for people on low incomes",
    "ab_title": "Immigration office",
    "ab_desc": "District immigration office",
    "jc_title": "Jobcenter",
    "jc_desc": "Official Jobcenter Fürstenfeldbruck website",
    "admin_title": "Camp administration",
    "admin_desc": "Administrative matters",
    "caritas_title": "Caritas",
    "caritas_desc": "Advice and support",
    "medical_title": "Medical care",
    "medical_desc": "Medical assistance at the camp",
    "malteser_title": "Malteser",
    "malteser_desc": "Services and support",
    "canteen_title": "Canteen",
    "canteen_desc": "Meals at the camp",
    "zam_title": "Caritas – ZAM",
    "zam_desc": "Asylum and migration centre",
    "kap_title": "Caritas – KAP",
    "kap_desc": "Homelessness advice",
    "bellevue_title": "Bellevue di Monaco",
    "bellevue_desc": "Advice in Munich",
    "ucc_title": "Ukrainian Consultation Centre",
    "ucc_desc": "ICMPD · Munich"
  }
};
 const extra = {"uk": {"nav_home": "Головна", "nav_guide": "FFBGuide", "nav_install": "Встановлення", "home_hero": "Твій локальний гайд", "home_sub": "Інформаційний портал для українців у Landkreis Fürstenfeldbruck", "home_map": "Інтерактивна карта", "home_guide": "Інформаційний гайд", "home_app": "UKR FFB у твоєму смартфоні", "home_free": "Безкоштовно. Без магазину застосунків.", "home_install": "Встановити застосунок", "home_groups": "Спільноти", "group_camp": "Група мешканців табору", "group_city": "Міська спільнота", "group_sich": "Діджітал Січ", "group_pending": "Посилання згодом", "footer_contact": "Контакти", "footer_legal": "Правова інформація", "guide_intro": "Практична інформація для життя в окрузі.", "guide_open": "Відкрити розділ", "backGuide": "До гайда"}, "en": {"nav_home": "Home", "nav_guide": "FFBGuide", "nav_install": "Install", "home_hero": "Your local guide", "home_sub": "Information portal for Ukrainians in Landkreis Fürstenfeldbruck", "home_map": "Interactive map", "home_guide": "Information guide", "home_app": "UKR FFB on your smartphone", "home_free": "Free. No app store required.", "home_install": "Install app", "home_groups": "Communities", "group_camp": "Camp residents group", "group_city": "City community", "group_sich": "Digital Sich", "group_pending": "Link coming soon", "footer_contact": "Contact", "footer_legal": "Legal information", "guide_intro": "Practical information for life in the district.", "guide_open": "Open section", "backGuide": "Back to guide"}, "de": {"nav_home": "Startseite", "nav_guide": "FFBGuide", "nav_install": "Installation", "home_hero": "Dein lokaler Wegweiser", "home_sub": "Informationsportal für Ukrainer im Landkreis Fürstenfeldbruck", "home_map": "Interaktive Karte", "home_guide": "Informationsleitfaden", "home_app": "UKR FFB auf deinem Smartphone", "home_free": "Kostenlos. Ohne App-Store.", "home_install": "App installieren", "home_groups": "Communitys", "group_camp": "Gruppe der Unterkunft", "group_city": "Stadtgemeinschaft", "group_sich": "Digital Sich", "group_pending": "Link folgt", "footer_contact": "Kontakt", "footer_legal": "Rechtliche Informationen", "guide_intro": "Praktische Informationen für das Leben im Landkreis.", "guide_open": "Bereich öffnen", "backGuide": "Zum Wegweiser"}};
 for (const l in extra) Object.assign(words[l],extra[l]);
 const root = document.documentElement;
 const isMap = document.body.classList.contains('map-page');
 let lang = window.FFBPlatform?.language() || 'uk';
 try { const saved = localStorage.getItem('ffb-language'); if (words[saved]) lang = saved; } catch {}
 function render(l) {
   const w = words[l] || words.uk;
   if (root.lang !== l) root.lang = l;
   document.querySelectorAll('[data-site-t]').forEach(n => { n.textContent = w[n.dataset.siteT] || words.uk[n.dataset.siteT]; });
   document.querySelectorAll('[data-lang]').forEach(b => { const active = b.dataset.lang === l; b.classList.toggle('active',active); b.setAttribute('aria-pressed',String(active)); });
   document.querySelectorAll('[data-version]').forEach(n => n.textContent = 'v' + FFBConfig.version);
   document.title = 'UKR FFB · ' + (isMap ? 'FFBMap' : w['nav_'+document.body.dataset.page]);
 }
 render(lang);
 if (isMap) {
   // The existing map owns language selection; mirror its language without replacing handlers.
   new MutationObserver(() => render(root.lang)).observe(root,{attributes:true,attributeFilter:['lang']});
 } else {
   document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click',() => { lang = b.dataset.lang; try { localStorage.setItem('ffb-language',lang); } catch {} render(lang); }));
   if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});
 }
})();
