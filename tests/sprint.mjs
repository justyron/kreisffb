import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createContext,runInContext} from 'node:vm';
import assert from 'node:assert/strict';

export async function testSprint(root){
 const source=(await readFile(join(root,'sprint/words.js'),'utf8'))+'\n'+(await readFile(join(root,'sprint/game.js'),'utf8'));
 class Element{
   constructor(){this.children=[];this.dataset={};this.classList={add(){},remove(){},toggle(){}};this.style={};this.parentElement={classList:this.classList};}
   setAttribute(){} append(...x){this.children.push(...x)} replaceChildren(...x){this.children=x} showModal(){this.open=true} close(){this.open=false}
 }
 let persisted=null;
 const setup=search=>{
   const fields={},modes=[new Element(),new Element()];
   modes[0].dataset.mode='timed';modes[1].dataset.mode='free';
   const document={getElementById(id){return fields[id]??=new Element()},createElement(){return new Element()},createTextNode(s){return s},querySelectorAll(){return modes},querySelector(){return new Element()},addEventListener(){}};
   const vm=createContext({document,location:{search,protocol:'https:'},URLSearchParams,navigator:{},Date,Math,localStorage:{getItem(){return persisted},setItem(k,v){persisted=v}},confirm:()=>true,setInterval(){return 1},clearInterval(){},setTimeout(fn){vm.callback=fn;return 1},clearTimeout(){}});
   runInContext(source,vm);
   return {vm,run:s=>runInContext(s,vm)};
 };
 const {run,vm}=setup('?theme=documents');
 assert.equal(run('topic'),'documents');
 assert.equal(setup('?theme=invalid').run('topic'),'all');
 assert.equal(setup('').run('topic'),'all');
 assert.equal(run('words.length'),225);
 assert.equal(run('new Set(words.map(w=>w.id)).size'),225);
 assert.equal(run('words.filter(w=>/^[A-ZÄÖÜ]/.test(w.de)).length'),0);
 let pairs=0,rounds=0;
 for(const topic of run("['all',...themes.map(t=>t.id)]"))for(const level of ['all','A1','A2','B1','B2']){
   run('topic='+JSON.stringify(topic)+';level='+JSON.stringify(level)+";mode='free';start()");
   const count=run('pool().length');assert(count>0);
   for(let i=0;i<count;i++){
     assert(run('running'));
     run("var a=left.findIndex(Boolean);var b=right.findIndex(w=>w&&w.id===left[a].id);if(a<0||b<0)throw Error('Missing matching pair');pick('left',a);pick('right',b)");vm.callback();pairs++;
   }
   assert.equal(run('score'),count);assert(!run('running'));rounds++;
 }
 run("topic='documents';level='all';mode='timed';start();pick('left',0);pick('right',right.findIndex(w=>w&&w.id!==left[0].id))");vm.callback();
 assert.equal(run('errors'),1);assert.equal(run('score'),0);assert(run('missed.size')>=2);
 run("pick('left',0);pick('right',right.findIndex(w=>w&&w.id===left[0].id))");vm.callback();
 run('deadline=Date.now()-1;tick()');assert(!run('running'));assert.equal(run('seconds'),0);assert.equal(run("data.records['documents-all']"),1);
 assert.equal(JSON.parse(persisted).rounds,rounds+1);
 console.log('Sprint: '+rounds+' topic/level combinations, '+pairs+' matched pairs, deep links, timer, error feedback and local storage OK.');
}
