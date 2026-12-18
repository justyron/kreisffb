"use strict";
const $=id=>document.getElementById(id);
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const storageKey='ukrffb-sprint-v1';
let data={records:{},mistakes:{},rounds:0,pairs:0};
try {const saved=JSON.parse(localStorage.getItem(storageKey));if(saved&&typeof saved==='object') data={...data,...saved}}catch{}
const save=()=>{try{localStorage.setItem(storageKey,JSON.stringify(data))}catch{}};
const requestedTheme=new URLSearchParams(location.search).get('theme');
let topic=requestedTheme==='all'||themes.some(t=>t.id===requestedTheme)?requestedTheme:'all',level='all',mode='timed',running=false,score=0,errors=0,seconds=90,deadline=0,timer=null,feedbackTimer=null,version=0,selection={left:null,right:null},locked=false,queue=[],left=[],right=[],missed=new Set(),pending=0;
const allTheme={id:'all',name:'Усі теми',icon:'✦',words};
const currentTheme=()=>[allTheme,...themes].find(t=>t.id===topic);
const pool=()=>currentTheme().words.filter(w=>level==='all'||w.level===level);
const key=()=>topic+'-'+level;
function orderedPool(){
  let list=shuffle(pool());
  // Review words missed in past rounds first, while preserving random order within each group.
  return list.sort((a,b)=>Math.min(data.mistakes[b.id]||0,3)-Math.min(data.mistakes[a.id]||0,3));
}
function updateSettings(){
  $('themes').replaceChildren(...[allTheme,...themes].map(t=>{
    const b=document.createElement('button');b.className='theme'+(topic===t.id?' active':'');b.type='button';b.setAttribute('aria-pressed',String(topic===t.id));
    const s=document.createElement('span');s.textContent=t.icon;b.append(s,document.createTextNode(t.name));b.onclick=()=>change('topic',t.id);return b;
  }));
  $('levels').replaceChildren(...['all','A1','A2','B1','B2'].map(l=>{
    const b=document.createElement('button');b.type='button';b.className=level===l?'active':'';b.textContent=l==='all'?'Усі':l;b.setAttribute('aria-pressed',String(level===l));b.onclick=()=>change('level',l);return b;
  }));
  document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',mode===b.dataset.mode);b.setAttribute('aria-pressed',String(mode===b.dataset.mode))});
  $('topicIcon').textContent=currentTheme().icon;$('topicName').textContent=currentTheme().name;$('topicLevel').textContent=(level==='all'?'A1–B2':level)+' · '+pool().length+' слів';
}
function change(type,value){
  if((type==='topic'&&topic===value)||(type==='level'&&level===value)||(type==='mode'&&mode===value)) return;
  if(running&&!confirm('Завершити поточний раунд і змінити налаштування?'))return;
  if(running)finish(false);
  if(type==='topic')topic=value;else if(type==='level')level=value;else mode=value;
  reset();
}
function draw(){
  for(const [side,list] of [['left',left],['right',right]]){
    const cards=$(side);cards.replaceChildren();
    for(let i=0;i<5;i++){
      const w=list[i],b=document.createElement('button');b.type='button';b.className='word';b.dataset.side=side;b.dataset.slot=i;
      if(!w){b.classList.add('empty');b.disabled=true;b.setAttribute('aria-hidden','true')}else{
        b.textContent=side==='left'?w.uk:w.de;b.lang=side==='left'?'uk':'de';b.dataset.id=w.id;b.disabled=!running;b.setAttribute('aria-pressed',String(selection[side]===i));if(selection[side]===i)b.classList.add('selected');b.onclick=()=>pick(side,i);
      }
      cards.append(b);
    }
  }
}
function nextWords(n){
  const active=new Set([...left,...right].filter(Boolean).map(w=>w.id));const fresh=[];
  while(fresh.length<n&&queue.length){const w=queue.shift();if(!active.has(w.id)&&!fresh.some(x=>x.id===w.id))fresh.push(w)}
  return fresh;
}
function fill(){
  const holes=left.map((w,i)=>w?null:i).filter(i=>i!==null),rholes=right.map((w,i)=>w?null:i).filter(i=>i!==null);
  const batch=nextWords(Math.min(holes.length,rholes.length));
  shuffle(batch).forEach((w,i)=>left[holes[i]]=w);
  shuffle(batch).forEach((w,i)=>right[rholes[i]]=w);
  pending=0;
}
function prepare(){
  queue=orderedPool();left=Array(5).fill(null);right=Array(5).fill(null);fill();selection={left:null,right:null};draw();
}
function updateCounters(){
  $('score').textContent=score;$('errors').textContent=errors;$('target').textContent=pool().length;$('record').textContent=data.records[key()]||0;
  $('clock').textContent=mode==='free'?'∞':Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  $('timerLabel').textContent=mode==='free'?'БЕЗ ЧАСУ':'ЧАС';
  $('bar').style.width=mode==='free'?(100*score/pool().length)+'%':(100*seconds/90)+'%';
  $('clock').parentElement.classList.toggle('urgent',mode==='timed'&&seconds<=10);
}
function feedback(message,cls=''){const p=$('feedback');p.textContent=message;p.className=cls}
function reset(){
  version++;clearInterval(timer);clearTimeout(feedbackTimer);running=false;score=0;errors=0;seconds=90;missed=new Set();locked=false;pending=0;
  updateSettings();prepare();updateCounters();
  $('start').hidden=false;$('start').textContent='Почати гру';$('end').hidden=true;feedback('Обери слово та його переклад.');
}
function start(){
  reset();running=true;deadline=Date.now()+90000;draw();$('start').hidden=true;$('end').hidden=false;document.querySelector('.settings').classList.remove('open');feedback('Знайди відповідні пари.');
  if(mode==='timed')timer=setInterval(tick,100);
}
function tick(){if(!running)return;seconds=Math.max(0,Math.ceil((deadline-Date.now())/1000));updateCounters();if(seconds===0)finish(true,'Час вийшов!')}
function pick(side,i){
  if(!running||locked)return;
  if(mode==='timed'&&Date.now()>=deadline){tick();return}
  if(!(side==='left'?left:right)[i])return;
  selection[side]=selection[side]===i?null:i;
  draw();
  const a=selection.left,b=selection.right;
  if(a===null||b===null)return;
  locked=true;const u=left[a],d=right[b],good=u.id===d.id;
  const nodes=[$('left').children[a],$('right').children[b]];
  nodes.forEach(n=>{n.classList.remove('selected');n.classList.add(good?'correct':'incorrect')});
  if(good){score++;if(!missed.has(u.id)&&data.mistakes[u.id]){data.mistakes[u.id]--;if(!data.mistakes[u.id])delete data.mistakes[u.id]}feedback('Правильно! ✦','good')}
  else{errors++;[u,d].forEach(w=>{missed.add(w.id);data.mistakes[w.id]=(data.mistakes[w.id]||0)+1});feedback('Не та пара. Спробуй ще раз.','bad')}
  save();updateCounters();
  const v=version;
  feedbackTimer=setTimeout(()=>{
    if(v!==version||!running)return;
    selection={left:null,right:null};
    if(good){left[a]=null;right[b]=null;pending++;
      // Refill in small groups so the new pair is not immediately obvious.
      if(pending>=2||!left.some(Boolean))fill();
    }
    locked=false;draw();
    if(good&&score===pool().length)finish(true,'Усі слова знайдено!');
  },good?230:420);
}
function finish(show=true,title='Раунд завершено'){
  if(!running)return;
  version++;running=false;locked=false;clearInterval(timer);clearTimeout(feedbackTimer);selection={left:null,right:null};
  const old=data.records[key()]||0,newRecord=mode==='timed'&&score>old;
  if(newRecord)data.records[key()]=score;
  data.rounds++;data.pairs+=score;save();draw();updateCounters();
  $('start').hidden=false;$('start').textContent='Грати ще';$('end').hidden=true;feedback(title);
  if(show)result(title,newRecord);
}
function el(tag,txt,cls){const node=document.createElement(tag);if(txt!==undefined)node.textContent=txt;if(cls)node.className=cls;return node}
function numbers(items){const box=el('div',undefined,'result-numbers');items.forEach(([label,value])=>{const cell=el('div');cell.append(el('strong',value),el('small',label));box.append(cell)});return box}
function review(ids){const list=el('ul',undefined,'review');ids.forEach(id=>{const w=words.find(w=>w.id===id);if(!w)return;const li=el('li');li.append(el('span',w.uk),el('b',w.de));list.append(li)});return list}
function modalButton(text,fn,cls='quiet'){const b=el('button',text,cls);b.onclick=fn;return b}
function result(title,newRecord){
  const box=$('dialogContent');box.replaceChildren(el('h2',title),el('p',newRecord?'Новий особистий рекорд!':'Кожна пара — ще один крок у вивченні німецької.'),numbers([['Пари',score],['Помилки',errors],['Точність',score+errors?Math.round(100*score/(score+errors))+'%':'—']]));
  if(missed.size){box.append(el('h3','Слова для повторення'),review([...missed]))}
  box.append(modalButton('Грати ще',()=>{$('dialog').close();start()},'primary'),modalButton('Закрити',()=>$('dialog').close()));$('dialog').showModal();
}
function stats(){
  const box=$('dialogContent');box.replaceChildren(el('h2','Мій прогрес'),el('p','Результати зберігаються лише в цьому браузері.'),numbers([['Раунди',data.rounds],['Пари',data.pairs],['Рекорд теми',data.records[key()]||0]]));
  const ids=Object.keys(data.mistakes).filter(id=>data.mistakes[id]>0).sort((a,b)=>data.mistakes[b]-data.mistakes[a]);
  box.append(el('h3','Слова для повторення'),ids.length?review(ids):el('p','Ще немає слів для повторення.'),modalButton('Закрити',()=>$('dialog').close(),'primary'));$('dialog').showModal();
}
$('start').onclick=start;$('end').onclick=()=>finish(true);$('statsBtn').onclick=stats;
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>change('mode',b.dataset.mode));
$('openSettings').onclick=()=>$('settings').classList.add('open');$('closeSettings').onclick=()=>$('settings').classList.remove('open');
document.addEventListener('visibilitychange',()=>{if(mode==='timed'&&running)tick()});
reset();

// Direct entry registers the same portal-wide worker; existing registrations are reused.
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const register=()=>navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).catch(error=>console.warn('FFB PWA:',error));
  const ready=()=>('requestIdleCallback' in window?window.requestIdleCallback(register,{timeout:2000}):setTimeout(register,250));
  if(document.readyState==='complete')ready();else window.addEventListener('load',ready,{once:true});
}
