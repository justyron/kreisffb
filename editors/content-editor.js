'use strict';
(() => {
    const schema=FFBContentSchema, allowed=FFBPublicFiles, $=id=>document.getElementById(id);
    const validate=value=>schema.validate(value,allowed);
    const published=validate(window.FFBPortalData);
    const draft=FFBStorage.editor('content',validate);
    const languages={uk:'Українська',en:'English',de:'Deutsch'};
    const sectionNames={camp:'Життя в таборі',district:'Інформація про округ',documents:'Документи та правові питання',integration:'Інтеграція в Німеччині'};
    const copy=value=>JSON.parse(JSON.stringify(value));
    let data, dirty=false;
    const status=text=>{$('contentStatus').textContent=text;};
    const mark=()=>{dirty=true;status('Є незбережені зміни.');};
    const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
    function option(select,value,text){const n=el('option',text);n.value=value;select.append(n);}
    function field(parent,label,value,onChange,multiline=true){
        const wrap=el('label',label), input=el(multiline?'textarea':'input');
        input.value=value; input.addEventListener('input',()=>{onChange(input.value);mark();});
        wrap.append(input);parent.append(wrap);return input;
    }
    function button(parent,title,action){const n=el('button',title);n.type='button';n.onclick=action;parent.append(n);}
    function move(items,index,delta){const target=index+delta;if(target<0||target>=items.length)return;[items[index],items[target]]=[items[target],items[index]];mark();}
    function renderArticles(){
        const section=$('contentSection').value, list=data.CONTENT[section], root=$('articleRows');root.replaceChildren();
        list.forEach((row,index)=>{
            const box=el('fieldset');box.append(el('legend','Стаття '+(index+1)));
            field(box,'Посилання',row[2],v=>row[2]=v,false);
            const grid=el('div',null,'locale-grid');
            schema.locales.forEach((locale,i)=>{const col=el('div');col.append(el('strong',languages[locale]));field(col,'Назва',row[0][i],v=>row[0][i]=v,false);field(col,'Опис',row[1][i],v=>row[1][i]=v);grid.append(col);});
            box.append(grid);
            const bar=el('div',null,'toolbar');
            button(bar,'↑',()=>{move(list,index,-1);renderArticles();});
            button(bar,'↓',()=>{move(list,index,1);renderArticles();});
            button(bar,'Видалити',()=>{if(confirm('Видалити статтю з чернетки?')){list.splice(index,1);mark();renderArticles();}});
            box.append(bar);root.append(box);
        });
    }
    function renderTips(){
        const root=$('tipRows');root.replaceChildren();
        data.I18N.uk.tips.forEach((_,index)=>{
            const box=el('fieldset');box.append(el('legend','Порада '+(index+1)));
            const grid=el('div',null,'locale-grid');
            schema.locales.forEach(locale=>field(grid,languages[locale],data.I18N[locale].tips[index],v=>data.I18N[locale].tips[index]=v));
            box.append(grid);
            const bar=el('div',null,'toolbar');
            for(const [title,delta] of [['↑',-1],['↓',1]])button(bar,title,()=>{for(const locale of schema.locales)move(data.I18N[locale].tips,index,delta);renderTips();});
            button(bar,'Видалити',()=>{if(data.I18N.uk.tips.length===1){status('Залиши хоча б одну пораду.');return;}if(confirm('Видалити пораду всіма мовами?')){for(const locale of schema.locales)data.I18N[locale].tips.splice(index,1);mark();renderTips();}});
            box.append(bar);root.append(box);
        });
    }
    function renderTranslations(){
        const locale=$('contentLanguage').value, words=data.I18N[locale], root=$('translationRows');root.replaceChildren();
        for(const [key,value] of Object.entries(words)){
            if(key==='tips')continue;
            const group=el('div',null,'translation-group');
            if(Array.isArray(value)){
                group.append(el('strong',key));
                value.forEach((text,i)=>field(group,String(i+1),text,v=>value[i]=v));
                if(key==='installSteps'){
                    button(group,'＋ Крок',()=>{value.push('');mark();renderTranslations();});
                    button(group,'Видалити останній крок',()=>{if(value.length>1){value.pop();mark();renderTranslations();}});
                }
            }else field(group,key,value,v=>words[key]=v);
            root.append(group);
        }
    }
    function render(){renderArticles();renderTips();renderTranslations();}
    function save(){
        try{const clean=validate(data);draft.save(clean);data=clean;dirty=false;status('Чернетку збережено.');render();return true;}
        catch(error){status(error.message);return false;}
    }
    function download(name,text,type){
        const url=URL.createObjectURL(new Blob([text],{type})), a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
    }
    function exportData(asJSON){
        if(!save())return;
        download(asJSON?'FFB-portal-content.json':'design-data.js',asJSON?JSON.stringify(data,null,2)+'\n':schema.source(data,allowed),asJSON?'application/json':'text/javascript');
        status(asJSON?'Копію контенту створено.':'Файл design-data.js створено. Публікація — через GitHub.');
    }
    try{data=copy(draft.open(published));}
    catch(error){status('Локальне сховище недоступне: '+error.message);for(const n of document.querySelectorAll('main button,main input,main select'))n.disabled=true;return;}
    for(const section of schema.sections)option($('contentSection'),section,sectionNames[section]);
    for(const locale of schema.locales)option($('contentLanguage'),locale,languages[locale]);
    $('contentSection').onchange=renderArticles;$('contentLanguage').onchange=renderTranslations;
    $('addArticle').onclick=()=>{data.CONTENT[$('contentSection').value].push([['','',''],['','',''],'']);mark();renderArticles();};
    $('addTip').onclick=()=>{for(const locale of schema.locales)data.I18N[locale].tips.push('');mark();renderTips();};
    $('saveContent').onclick=save;$('exportContent').onclick=()=>exportData(false);$('backupContent').onclick=()=>exportData(true);
    $('importContent').onclick=()=>$('contentFile').click();
    $('contentFile').onchange=async e=>{
        try{const file=e.target.files[0];if(!file)return;if(file.size>2*1024*1024)throw Error('Файл перевищує 2 МБ.');
            const next=validate(JSON.parse(await file.text()));if(!confirm('Замінити поточний вміст редактора? Чернетка на диску не зміниться до збереження.'))return;
            data=next;mark();render();
        }catch(error){status(error.message);}finally{e.target.value='';}
    };
    $('resetContent').onclick=()=>{if(!confirm('Замінити локальну чернетку опублікованим контентом?'))return;
        try{draft.reset(published);data=copy(published);dirty=false;render();status('Відновлено опублікований контент.');}catch(error){status(error.message);}
    };
    FFBStorage.guard('content',()=>dirty);render();status('Редактор готовий.');
})();
