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
async function local(){
 const f=await setup(id=>({references:id==='first'?[
  {file:'first.pdf',offset:10,excerpt:'Risk means exposure. If it rises, stop. Unless approved, wait. For example, 0.5%.'},
  {file:'first.pdf',offset:200,excerpt:'Risk limits. However, always check. Example 2. Unless the market is closed.'}
 ]:[{file:'second.pdf',offset:300,excerpt:'Risk controls. Except Sundays. Unless paused. Risk review.'}]}));
 f.submit();await settle();
 const [,,form,result]=f.reader.children;
 const ask=q=>{form.children[0].value=q;form.events.submit({preventDefault(){}});};
 const shown=()=>result.children.map(c=>c.textContent).join(' ');
 return {...f,ask,shown};
}
test('nearby wording and original topic both carry exact indexed offsets',async()=>{
 const f=await local();
 f.ask('what does risk mean?');
 assert.match(f.shown(),/definition wording.*characters 11–30.*Risk means exposure/);
 f.ask('conditions near this passage');
 assert.match(f.shown(),/condition wording.*characters 32–49.*If it rises, stop.*characters 11–30/);
 f.ask('are there any exceptions?');
 assert.match(f.shown(),/2 passages after.*Unless approved, wait/);
 f.ask('back to topic');assert.match(f.shown(),/match 1 of 4.*Risk means exposure/);
 assert.equal(f.calls.length,2);
});
test('two passage radius excludes distant and other source examples',async()=>{
 const f=await local();
 f.ask('examples of risk');
 assert.match(f.shown(),/No example wording/);
 f.ask('show examples of risk limits');
 assert.match(f.shown(),/first.pdf.*Example 2/);
 f.ask('next example');assert.match(f.shown(),/No more nearby/);
 f.ask('this clue');assert.match(f.shown(),/Example 2/);
 assert.equal(f.calls.length,2);
});
test('paired documents use independent selections and drop stale nearby wording',async()=>{
 const f=await local();
 f.ask('compare risk');
 f.ask('exceptions in document two');
 assert.match(f.shown(),/Document 2.*second.pdf.*Except Sundays/);
 f.ask('next exception');assert.match(f.shown(),/Unless paused/);
 f.ask('next in document two');
 f.ask('this clue');assert.match(f.shown(),/Choose a nearby/);
 f.ask('show exceptions in document two');f.ask('back to topic');
 assert.match(f.shown(),/second.pdf.*Risk review/);
 assert.equal(f.calls.length,2);
});
test('a changed search prevents detached forms from showing another passage',async()=>{
 const f=await local();f.ask('exceptions');
 const old=f.shown();f.term.events.input();
 f.ask('show conditions');assert.equal(f.shown(),old);
 assert.equal(f.reader.children.length,0);
});
