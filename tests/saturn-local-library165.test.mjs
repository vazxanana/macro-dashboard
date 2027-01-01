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
test('rank signed decimals without merging small differences or mixing bases',async()=>{
 const f=await grouped('Risk −1.25% per trade, 100% daily and 0.000000000000000001% per trade.','Risk 0.000000000000000002% per trade and -1.250% per trade.');
 f.ask('review pinned figures');
 const ranks=f.ask('rank these figures');
 assert.match(ranks,/3 distinct values.*Rank 1 · Pin 1.*Rank 1 · Pin 2.*Rank 2 · Pin 1 · figure 3.*Rank 3 · Pin 2 · figure 1/s);
 assert.match(f.ask('what is the spread?'),/1.250000000000000002 percentage points/);
 assert.match(f.ask('show the lowest value'),/across 2 citations/);
 assert.match(f.ask('highest figure'),/0.000000000000000002% per trade across 1 citation/);
 assert.match(f.ask('next figure group'),/group 2 · % per day/);
 assert.match(f.ask('compare extremes'),/Only one distinct citation/);
 assert.equal(f.calls.length,2);
});
test('answer threshold questions with ties, local citations and exceptions',async()=>{
 const f=await grouped('Risk 1% daily unless approved.','Risk 3% per day and 4% daily.');
 f.ask('review pinned figures');
 assert.match(f.ask('which figures are closest to 2% per day?'),/2 of 3.*1 percentage point below.*first.pdf.*exception.*1 percentage point above.*second.pdf/s);
 assert.match(f.ask('figures at most 1% daily'),/1 of 3/);
 assert.match(f.ask('ones below 1% daily'),/0 of 3/);
 assert.match(f.ask('values at least 3% daily'),/2 of 3/);
 assert.match(f.ask('figures above 3% daily'),/1 of 3/);
 assert.match(f.ask('values equal to 3.0 percent daily'),/1 of 3.*exact match/s);
 assert.equal(f.calls.length,2);
});
test('refuse incompatible comparisons and preserve the selected group',async()=>{
 const f=await grouped();
 f.ask('show different periods');
 assert.match(f.ask('values above 1% per week'),/unit or basis differs/);
 assert.match(f.ask('values below 1'),/one complete value/);
 assert.match(f.ask('values below 10 bps per trade'),/unit or basis differs/);
 assert.match(f.ask('current figure group'),/group 2 · % per trade/);
 f.ask('remove pin 1');
 assert.match(f.ask('rank figures'),/choose a figure group first/);
});
test('calculate exact signed gaps only for matching figures',async()=>{
 const f=await grouped('Risk 1.1% per trade.','Risk −1.2% per trade and 3% daily.');
 assert.match(f.ask('compare pin 1 figure 1 with pin 2 figure 1'),/2.3 percentage points lower/);
 assert.match(f.ask('compare pin 2 figure 1 with pin 1 figure 1'),/2.3 percentage points higher/);
 assert.doesNotMatch(f.ask('compare pin 1 figure 1 with pin 2 figure 2'),/higher|lower/);
});
