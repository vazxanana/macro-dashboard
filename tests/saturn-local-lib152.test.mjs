import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8');
const settle=()=>new Promise(resolve=>setImmediate(resolve));
class Element{
 constructor(){this.children=[];this.events={};this.value='';this.dataset={};this.textContent='';}
 append(...xs){this.children.push(...xs);}
 prepend(x){this.children.unshift(x);}
 replaceChildren(...xs){this.children=xs;}
 setAttribute(n,v){this[n]=v;}
 addEventListener(n,fn){this.events[n]=fn;}
 querySelector(){return null;}
 focus(){}
 set innerHTML(_){assert.fail('Use plain text');}
}
async function setup(read){
 const panel=new Element(),calls=[],clock=new Map();
 const env={window:{},document:{createElement:()=>new Element()},setTimeout:(fn,n)=>{clock.set(n,fn);return n;},clearTimeout:n=>clock.delete(n)};
 vm.runInNewContext(source,env);
 const files=['first','second'].map(id=>({id,name:id+'.pdf',indexed:true,size:50}));
 const api=async x=>{
  if(x.action==='companionList')return {files};
  calls.push(x);
  return read(x.fileId);
 };
 const vault=env.window.AureumCompanionLibrary.mount({panel,name:'Saturn',filesOnly:true,api});
 await vault.ensure();
 const [status,list]=panel.children[0].children;
 const [, ,form,evidence]=list.children;
 const [scope,term,,compare]=form.children;
 scope.value='first';scope.events.change();
 term.value='risk';compare.value='second';compare.events.change();
 return {reader:list.children[4],vault,status,scope,term,compare,calls,evidence,clock,submit:()=>form.events.submit({preventDefault(){}})};
}
async function library(){
 const f=await setup(id=>({references:[{file:id+'.pdf',offset:10,excerpt:id==='first'?
  'Daily risk cap. Exposure cap weekly. Risky trades.':'Risk cap weekly. Risk cap per day. Open loss weekly.'}]}));
 f.submit();await settle();
 const [,,form,result,,comparison]=f.reader.children;
 const ask=q=>{form.children[0].value=q;form.events.submit({preventDefault(){}});};
 const text=node=>[node.textContent,...node.children.map(text)].join(' ').trim();
 return {...f,ask,shown:()=>text(result),cards:()=>comparison.children[1].children.map(text)};
}
test('a requested alternative broadens only the named term, with a cited explanation',async()=>{
 const f=await library();
 f.ask('risk cap');f.ask('use exposure as a synonym for risk');
 assert.match(f.shown(),/match 1 of 4/);
 f.ask('require weekly');f.ask('why did this match?');
 assert.match(f.shown(),/first.pdf.*characters 27–46.*Exposure cap weekly.*Matched • exposure \+ cap \+ weekly/);
 f.ask('exclude exposure');assert.match(f.shown(),/match 1 of 1.*Risk cap weekly/);
 f.ask('stop excluding exposure');assert.match(f.shown(),/match 1 of 2/);
 assert.equal(f.calls.length,2);
});
test('phrase alternatives use consecutive whole tokens and restore the selected passage',async()=>{
 const f=await library();
 f.ask('next passage');f.ask('use open loss as an alternative for risk');
 assert.match(f.shown(),/match 2 of 4.*Risk cap weekly/);
 f.ask('exclude weekly');assert.match(f.shown(),/match 1 of 2.*Daily risk cap/);
 f.ask('undo refinement');assert.match(f.shown(),/match 2 of 4.*Risk cap weekly/);
 f.ask('redo filter');assert.match(f.shown(),/match 1 of 2/);
 f.ask('clear filters');assert.match(f.shown(),/match 1 of 3/);
 f.ask('use open weekly as a synonym for risk');assert.match(f.shown(),/match 1 of 3/);
});
test('empty refinements are recoverable and paired documents retain independent match positions',async()=>{
 const f=await library();
 f.ask('compare risk');f.ask('next in document two');
 f.ask('require missing');assert.match(f.shown(),/No passage contains/);
 assert.ok(f.cards().every(x=>x.includes('No matching passage')));
 f.ask('undo refinement');assert.match(f.cards()[1],/match 2 of 2.*Risk cap per day/);
 f.ask('exclude risk');assert.match(f.shown(),/exclude a required term/);
 f.ask('require cap');f.ask('redo refinement');assert.match(f.shown(),/No refinement to redo/);
 assert.equal(f.calls.length,2);
});
test('new topic, literal search and detached form cannot bring old refinements back',async()=>{
 const f=await library();
 f.ask('exclude weekly');f.ask('weekly');f.ask('undo refinement');assert.match(f.shown(),/No refinement to undo/);
 f.ask('check "daily risk"');f.ask('show filters');assert.match(f.shown(),/Search for a topic first/);
 const before=f.shown();f.term.value='other';f.term.events.input();
 f.ask('undo refinement');assert.equal(f.shown(),before);
 assert.equal(f.calls.length,2);
});
