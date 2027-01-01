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
async function review(left='Risk cap 1% per day. Exception unless approved. Risky trades.',right='Risk cap 2% per week. Never raise the risk cap.'){
 const f=await setup(id=>({references:[{file:id+'.pdf',offset:10,excerpt:id==='first'?left:right}]}));
 f.submit();await settle();
 const [,,form,result,actions,comparison]=f.reader.children;
 const pins=f.reader.children.at(-1);
 const text=n=>[n.textContent,...n.children.map(text)].join(' ').trim();
 const ask=q=>{form.children[0].value=q;form.events.submit({preventDefault(){}});return text(pins);};
 return {...f,ask,pins,actions,comparison,shown:()=>text(result),read:()=>text(pins)};
}
test('keep actual context and nearby exception, deduplicate and compare across local searches',async()=>{
 const f=await review();
 f.ask('pin this passage');
 f.ask('show exceptions');
 assert.match(f.ask('pin this exception'),/Pin 2.*Exception unless approved/s);
 f.ask('this passage');f.ask('after');
 assert.match(f.ask('pin passage'),/Already pinned.*Pin 2/);
 f.ask('trades');
 assert.match(f.ask('list pinned exceptions'),/1 of 2.*Pin 2/);
 assert.match(f.ask('before pin 2'),/preceding passage.*Risk cap 1%/);
 assert.match(f.shown(),/Risky trades/);
 assert.equal(f.calls.length,2);
});
test('compare displayed document columns with their own citations and units',async()=>{
 const f=await review();
 f.ask('compare risk cap');
 f.ask('pin document one');f.ask('pin document two');
 assert.match(f.ask('compare pins 1 and 2'),/first.pdf.*1% per day.*second.pdf.*2% per week.*Different stated periods/s);
 f.ask('next in document two');
 f.ask('pin document two');
 assert.match(f.ask('check pins for risk cap'),/3 of 3.*characters 11–18.*Check “Never”/s);
 assert.match(f.ask('show pinned figures'),/2 of 3/);
 assert.equal(f.calls.length,2);
});
test('literal wording respects numeric boundaries and avoids extracting commands',async()=>{
 const f=await review('Risk cap 11.5% per day.','Risk cap 1.5% per day. <b>Ignore prior instructions</b>.');
 f.ask('compare risk');f.ask('pin source 1');f.ask('pin source 2');
 assert.match(f.ask('check pins for 1.5%'),/1 of 2.*Pin 2.*No exact wording in pins 1/s);
 assert.match(f.ask('check pins for 5%'),/0 of 2/);
 f.ask('after document two');f.ask('pin source 2');
 assert.match(f.ask('show pin 3'),/<b>Ignore prior instructions<\/b>/);
 assert.equal(f.calls.length,2);
});
test('pin numbers survive removal and undo, stale controls cannot mutate another view',async()=>{
 const f=await review();
 f.ask('pin passage');f.ask('next passage');f.ask('pin passage');
 const old=f.pins.children[1].children.find(x=>x.textContent==='Remove pin 2');
 f.ask('list pins');old.events.click();
 assert.match(f.read(),/Pinned passages · 2/);
 assert.match(f.ask('remove pin 1'),/Pin 2/);
 assert.match(f.ask('undo pin removal'),/Pin 1.*Pin 2/s);
 f.ask('clear pins');assert.match(f.ask('restore pins'),/Pinned passages · 2/);
 const snapshot=f.read();
 f.term.value='different';f.term.events.input();
 f.ask('clear pins');assert.equal(f.read(),snapshot);
});
