'use strict';
// Private editor and build use the same schema; public runtime reads validated content.
// Navigation labels and routes live in config.js, not in this editable file.
globalThis.FFBContentSchema = (() => {
    const locales = ['uk','en','de'];
    const sections = ['camp','district','documents','integration'];
    const strings = ['brand','heroes','mapDesc','guideDesc','openMap','openGuide','daily','next','install','installDesc','privacy','close','back','guideIntro','pending','open','read','ukArticle','project','installIntro','installLive'];
    const arrays = {cat:4,long:4,desc:4,tips:null,groups:3,groupDesc:3,names:7,roles:7,installSteps:null};
    const fail = field => { throw Error('Invalid portal content: '+field); };
    const exactKeys = (object, keys) => object && typeof object === 'object' && !Array.isArray(object) && Object.keys(object).length === keys.length && keys.every(k=>Object.hasOwn(object,k));
    function plain(value, field) {
        if (typeof value !== 'string' || !value.trim() || value.length > 20000) fail(field);
        return value;
    }
    function list(value, length, field) {
        if (!Array.isArray(value) || (length === null ? value.length < 1 || value.length > 365 : value.length !== length)) fail(field);
        return value.map((text,i)=>plain(text,field+'.'+i));
    }
    function link(value, allowed, field) {
        if (typeof value !== 'string' || !value.trim() || value.length > 2048) fail(field);
        if (/^https?:\/\//i.test(value)) {
            try { const url = new URL(value); if (['https:','http:'].includes(url.protocol) && !url.username && !url.password) return value; } catch {}
        } else if (allowed.includes(value.split(/[?#]/)[0].replace(/^\.\//,''))) return value;
        fail(field);
    }
    function validate(value, allowed = []) {
        if (!exactKeys(value,['SECTIONS','CONTENT','I18N']) || !Array.isArray(value.SECTIONS) || value.SECTIONS.join('|') !== sections.join('|')) fail('sections');
        if (!exactKeys(value.CONTENT,sections) || !exactKeys(value.I18N,locales)) fail('languages or sections');
        const result = {SECTIONS:[...sections],CONTENT:{},I18N:{}};
        for (const section of sections) {
            const rows = value.CONTENT[section];
            if (!Array.isArray(rows) || rows.length > 1000) fail(section);
            result.CONTENT[section] = rows.map((row,i)=>{
                const field=section+'.'+i;
                if (!Array.isArray(row) || row.length !== 3) fail(field);
                return [list(row[0],3,field+'.title'),list(row[1],3,field+'.description'),link(row[2],allowed,field+'.url')];
            });
        }
        for (const locale of locales) {
            const words = value.I18N[locale], keys=[...strings,...Object.keys(arrays)];
            if (!exactKeys(words,keys)) fail(locale+' keys');
            const clean={};
            for (const key of strings) clean[key]=plain(words[key],locale+'.'+key);
            for (const [key,size] of Object.entries(arrays)) clean[key]=list(words[key],size,locale+'.'+key);
            result.I18N[locale]=clean;
        }
        if (!locales.every(locale=>result.I18N[locale].tips.length===result.I18N.uk.tips.length)) fail('daily tip translations must have equal lengths');
        return result;
    }
    const source = (value,allowed) => "'use strict';\n// Editable portal content. Translation arrays use uk, en, de; navigation is in config.js.\nwindow.FFBPortalData = Object.freeze("+JSON.stringify(validate(value,allowed),null,2)+");\n";
    return Object.freeze({validate,source,locales:Object.freeze(locales),sections:Object.freeze(sections),strings:Object.freeze(strings),arrays:Object.freeze(arrays)});
})();
