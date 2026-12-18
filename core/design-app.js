'use strict';
(() => {
const { SECTIONS, CONTENT, I18N } = window.FFBPortalData;
const runtime = window.FFBRuntime;
const $ = selector => document.querySelector(selector);
const A = 'assets/design/';
const LIVE = './';
let lang = runtime.language();
let page = 'home';
const supportPage = ['about','privacy','install'].includes(document.body.dataset.page);
let tipOffset = 0;
let tipHidden = false;
const rawText = key => I18N[lang][key] ?? FFBConfig.navigation.labels[lang][key];
// Text from the local content editor is plain text, never trusted markup.
const t = key => { const value = rawText(key); return Array.isArray(value) ? value.map(esc) : value == null ? value : esc(value); };
const idx = () => ['uk','en','de'].indexOf(lang);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const glyph = {
  "heroes": "<path d=\"m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z\"/>",
  "tip": "<path d=\"M9 18h6m-5 4h4M8 15a7 7 0 1 1 8 0l-1 1H9z\"/>"
};
const icon = k=>runtime.navIcon(k,glyph[k]);
const img = (n,alt='',cls='',lazy=false)=>`<img src="${A+n}.webp?v=${FFBConfig.artworkVersion || FFBConfig.version}" alt="${alt}"${cls?` class="${cls}"`:''}${n==='hero'?' width="921" height="611" fetchpriority="high" decoding="auto"':lazy||n==='install'?' loading="lazy" fetchpriority="low" decoding="async"':' decoding="async"'}>`;
const url = p=>FFBConfig.navigation.routes[p] || p+".html";
const active = p=>page===p||(p==='guide'&&SECTIONS.includes(page))||(p==='more'&&['about','privacy','install','heroes'].includes(page));
const navlink = (p,bottom=false)=>`<a href="${url(p)}"${active(p)?' aria-current="page"':''} class="${bottom?'':'navlink'}"><span>${icon(p)}</span><span>${t(p)}</span></a>`;
const cta = (p,text)=>`<a class="cta" href="${url(p)}">${text} <span aria-hidden="true">›</span></a>`;
const isStandalone = runtime.standalone;
const canInstall = runtime.canInstall;
function layout() {
    runtime.syncDisplayMode();
    document.body.classList.toggle('compact',innerWidth <= 800);
}

function chrome(){
    document.documentElement.lang = lang;
    const sectionIndex = SECTIONS.indexOf(page);
    document.title = `${rawText('brand')} — ${sectionIndex >= 0 ? rawText('long')[sectionIndex] : rawText(page)||rawText('guide')}`;
    $('.skip').textContent = ['Перейти до вмісту','Skip to content','Zum Inhalt'][idx()];
    const languages = [['uk','UA'],['en','EN'],['de','DE']]
        .map(([l,s]) => `<button data-lang="${l}" lang="${l}" aria-pressed="${lang===l}">${s}</button>`).join('');
    const top = runtime.navigation(isStandalone());
    $('#header').innerHTML = `<div class="mast"><a class="brand" href="./">${img('logo')}<strong>${t('brand')}</strong></a>` +
        `<span class="tagline">${t('tagline')}</span><div class="lang" aria-label="Language">${languages}</div></div>` +
        `<nav class="topnav" aria-label="Navigation">${top.map(p=>navlink(p)).join('')}</nav>`;
    $('#bottom').innerHTML = runtime.navigation(true).map(p=>navlink(p,true)).join('');
    $('#footer').innerHTML = `<div class="footer"><a href="about.html">${t('about')}</a><a href="privacy.html">${t('privacy')}</a><span>© 2026 Українці FFB</span></div>`;
}

function tipText() {
    const now = new Date();
    const day = Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000);
    const tips = rawText('tips');
    return tips[(day+tipOffset)%tips.length];
}

function tip() {
    if (tipHidden) return `<button class="paper extra tip tip-restore" data-action="showtip">${icon('tip')}<span>${t('daily')}</span></button>`;
    return `<section class="paper extra tip">${img('tip',t('names')[6])}<div class="copy">` +
        `<span class="icon-chip">${icon('tip')}</span><h2>${t('daily')}</h2><p id="daily-tip">${esc(tipText())}</p>` +
        `<button class="subtle" data-action="nexttip">${t('next')} ›</button></div>` +
        `<button class="close-tip" data-action="hidetip" aria-label="${t('close')}">×</button></section>`;
}

function installCard() {
    if (!canInstall()) return '';
    return `<section class="paper extra install">${img('install')}<div class="copy">` +
        `<h2>${t('install')}</h2><p>${t('installDesc')}</p>` +
        `<button class="cta" data-action="install">${t('install')} ›</button></div></section>`;
}

function cats(long=false) {
    const cards = SECTIONS.map((p,i) =>
        `<a class="paper category" href="${url(p)}">${img('category-'+i)}<div>` +
        `<h2>${t(long?'long':'cat')[i]}</h2>${long?`<p>${t('desc')[i]}</p>`:''}</div>` +
        `<span class="chevron" aria-hidden="true">›</span></a>`);
    return `<div class="categories">${cards.join('')}</div>`;
}

function products() {
    const products = [
        ['map','FFBMap','mandryk','mapDesc','openMap'],
        ['guide','FFBGuide','tip','guideDesc','openGuide']
    ];
    return `<div class="product-grid">${products.map(([p,n,art,desc,open]) =>
        `<article class="product ${p}">${img(art,t('names')[p==='map'?5:6],'product-image')}` +
        `<div class="product-copy"><h2>${n}</h2><p>${t(desc)}</p></div>${cta(p,t(open))}</article>`
    ).join('')}</div>`;
}

// Sprint is a self-contained learning module, not a fifth guide category.
function sprintCard(theme='all') {
    const title=['Словесний спринт','Word sprint','Wort-Sprint'][idx()];
    const desc=['90 секунд німецької · A1–B2','90 seconds of German · Ukrainian–German','90 Sekunden Deutsch · Ukrainisch–Deutsch'][idx()];
    const play=['Грати','Play','Spielen'][idx()];
    return `<a class="paper sprint-card" href="sprint/index.html?theme=${theme}">${img('studik',t('names')[4])}<div class="sprint-copy"><h2>${title}</h2><p>${desc}</p></div><span class="cta">${play}</span></a>`;
}

function home() {
    return `<div class="home"><div class="leftcol"><div class="hero">${img('hero',t('brand')+' — '+t('heroes'))}</div>` +
        `<div class="extras">${tip()}${installCard()}</div></div><div class="rightcol">${products()}${sprintCard()}${cats()}` +
        `<div class="quick"><a class="paper" href="./#communities">${icon('communities')}${t('communities')}</a>` +
        `<a class="paper" href="./#heroes">${icon('heroes')}${t('heroes')}</a></div></div></div>`;
}

function heading(title,desc,back=false) {
    return `<div class="paper page-heading">${back?`<a class="back" href="guide.html">← ${t('back')}</a>`:''}` +
        `<div class="eyebrow">${t('brand')}</div><h1>${title}</h1><p>${desc}</p></div>`;
}

function wrap(s) { return `<div class="page">${s}</div>`; }

function guide() {
    return wrap(heading('FFBGuide',t('guideIntro'))+cats(true)+sprintCard()+
        `<div class="paper guide-tip">${img('tip',t('names')[6])}<div><h2>${t('daily')}</h2><p>${esc(tipText())}</p>` +
        `<button class="subtle" data-action="nexttip">${t('next')} ›</button></div></div>`);
}

function card(title,desc,href,action=t('open'),note='') {
    return `<a class="paper linkcard" href="${esc(href)}" ${href.startsWith('http')?'target="_blank" rel="noopener noreferrer"':''}>` +
        `<h2>${title}</h2><p>${desc}</p>${note?`<small>${note}</small>`:''}<span class="action">${action} ›</span></a>`;
}

function section() {
    const n = SECTIONS.indexOf(page);
    const list = CONTENT[page];
    const cards = list.map(([name,desc,href]) => {
        const isArticle = href.includes('telegra.ph');
        return card(esc(name[idx()]),esc(desc[idx()]),href,isArticle?t('read'):t('open'),isArticle?t('ukArticle'):'');
    });
    const sprintTheme = {camp:'daily',district:'transport',documents:'documents',integration:'education'}[page];
    return wrap(heading(t('long')[n],t('desc')[n],true) +
        sprintCard(sprintTheme) + (cards.length?`<div class="cards">${cards.join('')}</div>`:`<div class="paper linkcard"><p>${t('pending')}</p></div>`));
}

function communities() {
    const links = ['camp','city','sich'].map(key=>FFBConfig.communityUrls[key]);
    const cards = links.map((href,i) => href
        ? card(t('groups')[i],t('groupDesc')[i],href)
        : `<div class="paper linkcard"><h2>${t('groups')[i]}</h2><p>${t('groupDesc')[i]}</p></div>`);
    return wrap(heading(t('communities'),t('project'))+`<div class="cards">${cards.join('')}</div>`);
}

function heroes() {
    const files = ['olezhyk','svitlana','kroha','hendi','studik','mandryk-portrait','domovyk-portrait'];
    return wrap(heading(t('heroes'),t('project'))+`<div class="hero-grid">${files.map((f,i)=>
        `<article class="paper person">${img(f,t('names')[i],'',true)}<div><h2>${t('names')[i]}</h2><p>${t('roles')[i]}</p>` +
        `${i===5?cta('map','FFBMap'):i===6?cta('guide','FFBGuide'):''}</div></article>`).join('')}</div>`);
}

function more() {
    const install = !canInstall()?'':`<div class="paper linkcard"><h2>${t('install')}</h2><p>${t('installDesc')}</p>` +
        `<button class="cta" data-action="install">${t('install')}</button></div>`;
    return wrap(heading(t(page),t('project'))+`<div class="cards">${card(t('heroes'),t('project'),'./#heroes')}` +
        `${card(t('about'),t('project'),LIVE+'about.html')}${card(t('privacy'),'',LIVE+'privacy.html')}${install}</div>` +
        `<p class="more-app-credits">© 2026 Українці FFB · v${esc(FFBConfig.version)}</p>`);
}

function renderSupport() {
    const words = window.FFBSiteWords[lang] || window.FFBSiteWords.uk;
    document.querySelectorAll('[data-site-t]').forEach(node => { node.textContent = words[node.dataset.siteT] ?? window.FFBSiteWords.uk[node.dataset.siteT] ?? node.textContent; });
    document.querySelectorAll('[data-privacy-lang]').forEach(node => { node.hidden = node.dataset.privacyLang !== lang; });
    document.querySelectorAll('[data-install-only]').forEach(node => { node.hidden = !canInstall(); });
    document.querySelectorAll('[data-install-unavailable]').forEach(node => { node.hidden = canInstall(); });
}

function render() {
    layout();
    chrome();
    // Keep the original legal HTML, IDs and anchors; update translations in place.
    if (supportPage) { renderSupport(); return; }
    const views = {home,guide,communities,heroes,more};
    $('#content').innerHTML = SECTIONS.includes(page)?section():(views[page]||home)();
}

function syncRoute() {
    const hash = location.hash.slice(1);
    if (hash==='content' && document.querySelector('.mast')) return;
    const initial = document.body.dataset.page || 'home';
    if (supportPage) { page = initial; render(); return; }
    page = ['communities','heroes','more'].includes(hash) ? hash :
        ['home','guide',...SECTIONS].includes(initial) ? initial : 'home';
    render();
    window.scrollTo(0,0);
}

function modalInstall() {
    const dialog = $('#modal');
    const detail = window.FFBI18n?.[lang]?.installation;
    const steps = detail?.[runtime.device()] || t('installSteps');
    dialog.innerHTML = `<h2>${t('install')}</h2><p>${detail?.intro || t('installIntro')}</p><ol>${steps.map(s=>`<li>${s}</li>`).join('')}</ol>` +
        (detail ? `<p>${detail.note}</p>` : `<p><a class="action" href="install.html">${t('installLive')} ›</a></p>`) +
        `<button class="cta" data-action="closemodal">${t('close')}</button>`;
    if (!dialog.open) { if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open',''); }
}

// Event handlers: update only the affected element where possible.
window.addEventListener('hashchange',syncRoute);
window.addEventListener('resize',layout);
runtime.onInstallChange(reason => {
    if (reason === 'installed' || reason === 'mode') {
        const dialog = $('#modal');
        if (dialog?.open) { if (typeof dialog.close === 'function') dialog.close(); else dialog.removeAttribute('open'); }
        render();
    }
});
document.addEventListener('click',async event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.lang) {
        if (button.dataset.lang !== lang && runtime.saveLanguage(button.dataset.lang)) {
            lang = button.dataset.lang;
            render();
        }
        return;
    }
    switch (button.dataset.action) {
        case 'nexttip': {
            tipOffset++;
            const line = $('#daily-tip') || $('.guide-tip p');
            if (line) line.textContent = tipText();
            break;
        }
        case 'hidetip': tipHidden = true; render(); break;
        case 'showtip': tipHidden = false; render(); break;
        case 'install': {
            await runtime.requestInstall(modalInstall);
            break;
        }
        case 'closemodal': { const dialog = $('#modal'); if (typeof dialog.close === 'function') dialog.close(); else dialog.removeAttribute('open'); break; }
    }
});
syncRoute();
// Render immediately; Telegram language detection must not delay artwork.
Promise.resolve(window.FFBPlatformReady).catch(() => {}).then(() => {
    const nextLanguage = runtime.language();
    if (lang !== nextLanguage || window.FFBPlatform?.telegram) {
        lang = nextLanguage;
        render();
    }
    runtime.registerServiceWorker();
});
})();
