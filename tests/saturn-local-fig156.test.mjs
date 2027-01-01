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
async function grouped(left='Risk 25 bps, 1.00% per trade and 1% daily.',right='Risk 1 percent per trade and 2% per day.'){
 const f=await review(left,right);
 f.ask('compare risk');f.ask('pin document one');f.ask('pin document two');
 return f;
}
test('keep original figure numbers across unit and period filters',async()=>{
 const f=await grouped();
 assert.match(f.ask('review pinned figures'),/Figure group 1 · bps.*25 bps.*characters 16–21/s);
 assert.match(f.ask('next figure group'),/group 2 · % per trade.*Repeated numeric value.*Pin 1 · figure 2.*Pin 2 · figure 1/s);
 assert.match(f.ask('which pinned figures differ?'),/group 3 · % per day.*Different numeric values.*1% daily.*2% per day/s);
 assert.match(f.ask('previous figure group'),/No group there/);
 assert.match(f.ask('current figure group'),/group 3/);
 assert.match(f.ask('show different periods'),/group 2.*different or missing basis in groups 3/s);
 assert.match(f.ask('show figures without a basis'),/group 1 · bps/);
 assert.equal(f.calls.length,2);
});
test('resolve numbered comparisons without assuming that the first figures correspond',async()=>{
 const f=await grouped();
 assert.match(f.ask('show pin one figure two'),/Selected pin 1 figure 2.*group 2/s);
 assert.match(f.ask('compare pin one figure two with pin two figure one'),/Matching numeric text and unit.*Same stated basis/s);
 assert.match(f.ask('compare pin 1 figure 2 with pin 1 figure 3'),/Different stated periods.*same source/s);
 assert.match(f.ask('check pin 1 figure 1 against pin 2 figure 1'),/Different units/);
 assert.match(f.ask('check pin 1 figure 99 against pin 2 figure 1'),/Choose two distinct/);
 assert.match(f.ask('current figure group'),/group 2/);
});
test('do not count one source twice or infer missing units',async()=>{
 const f=await grouped('Risk +01.00% per trade and 1% per trade.','Risk 1,000 USD in 2025.');
 assert.match(f.ask('show repeated values'),/Repeated numeric value.*1 source.*No recognized figure with a unit in pins 2/s);
 assert.match(f.ask('show figures across sources'),/No figure groups match/);
 assert.match(f.ask('current figure group'),/group 1/);
 assert.equal(f.calls.length,2);
});
test('removal invalidates group navigation and detached comparison controls',async()=>{
 const f=await grouped();
 f.ask('show figures across sources');
 const old=f.pins.children[1].children.find(b=>b.textContent==='Compare first two');
 f.ask('remove pin two');
 const before=f.read();old.events.click();assert.equal(f.read(),before);
 assert.match(f.ask('current figure group'),/review pinned figures/);
 f.ask('restore pins');
 assert.match(f.ask('show figures across sources'),/2 sources/);
 const unchanged=f.read();f.term.events.input();f.ask('show different periods');
 assert.equal(f.read(),unchanged);
});
