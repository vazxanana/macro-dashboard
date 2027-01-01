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

async function evidence(left,right){
 const f=await setup(id=>({references:[{file:id+'.pdf',offset:10,excerpt:id==='first'?left:right}]}));
 f.submit();await settle();
 const [,,form,,,comparison]=f.reader.children;
 const ask=q=>{form.children[0].value=q;form.events.submit({preventDefault(){}});};
 const text=node=>[node.textContent,...node.children.map(text)].join(' ').trim();
 return {...f,ask,comparison,note:()=>text(comparison.children[3]),cards:()=>comparison.children[1].children.map(text)};
}
test('same printed figure with distinct bases is not described as equivalent',async()=>{
 const p=await evidence('Risk 1.5% per day.','Risk 1.5% per week.');
 p.ask('check figures');
 assert.match(p.note(),/first\.pdf · 1\.5% per day · indexed characters 16–27/);
 assert.match(p.note(),/second\.pdf · 1\.5% per week.*Different stated periods/);
 assert.equal(p.calls.length,2);
});
test('ambiguous numbers require explicit independent selection and unit checks',async()=>{
 const p=await evidence('Risk 25 bps or 1.00% per trade.','Risk 1 percent per trade and 5 pips.');
 p.ask('check units');
 assert.match(p.note(),/Choose a figure.*1\) 25 bps.*2\) 1\.00% per trade/);
 p.ask('check figure 2 against figure 1');
 assert.match(p.note(),/Matching numeric text and unit.*Same stated basis.*cannot verify a claim/);
 p.ask('check figure 1 against figure 2');
 assert.match(p.note(),/Different units/);
 p.ask('check figure 0 against figure 3');
 assert.doesNotMatch(p.note(),/Matching numeric|Different units/);
});
test('context navigation invalidates stale citations, including detached buttons',async()=>{
 const p=await evidence('Risk 2% daily. Next 3%.','Risk 1%.');
 p.ask('check figures');
 assert.match(p.note(),/Only one figure has a recognized basis/);
 const old=p.comparison.children[2].children[1];
 p.ask('after document one');assert.equal(p.note(),'');
 p.ask('check numbers');
 assert.match(p.note(),/3%.*Different numeric text.*No period/);
 p.ask('compare passages');old.events.click();assert.equal(p.note(),'');
 p.term.events.input();old.events.click();assert.equal(p.reader.children.length,0);
 assert.equal(p.calls.length,2);
});
test('case-insensitive wording checks retain attribution and reject digit fragments',async()=>{
 const p=await evidence('Risk per trade 11%.','RISK PER TRADE 1%.');
 p.ask('check "risk per trade"');
 assert.match(p.cards()[0],/Risk per trade 11%/);
 assert.match(p.cards()[1],/RISK PER TRADE 1%/);
 p.ask('cross-check “1%”');
 assert.match(p.cards()[0],/No matching passage/);
 assert.match(p.cards()[1],/RISK PER TRADE 1%/);
 p.ask('check figures');assert.match(p.note(),/No passage selected/);
 assert.doesNotMatch(p.note(),/Matching numeric text/);
});
test('years, grouped decimals and unlabelled numbers do not acquire invented units',async()=>{
 const p=await evidence('Risk for 2025 was 1,000 USD.','Risk figures 1.5 and 2.');
 p.ask('check figures');
 assert.equal(p.note().match(/No recognized figure/g).length,2);
 assert.equal(p.calls.length,2);
});
