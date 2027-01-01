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
async function setup(read,duplicate=false){
 const panel=new Element(),calls=[],clock=new Map();
 const env={window:{AureumSaturnVoice:voice},document:{createElement:()=>new Element()},setTimeout:(fn,n)=>{clock.set(n,fn);return n;},clearTimeout:n=>clock.delete(n)};
 vm.runInNewContext(source,env);
 const files=['first','second'].map(id=>({id,name:duplicate?'shared.pdf':id+'.pdf',indexed:true,size:50}));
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
 return {list,reader:list.children[4],vault,status,scope,term,compare,calls,evidence,clock,submit:()=>form.events.submit({preventDefault(){}})};
}
const text=n=>[n.textContent,...n.children.map(text)].join(' ').trim();
const hit=(excerpt,file='first.pdf',offset=10)=>({file,offset,excerpt});
async function find(query,references,all=false){
 const f=await setup(()=>({references}));
 if(all){f.scope.value='';f.scope.events.change();}
 f.compare.value='';f.term.value=query;f.submit();await settle();
 return {...f,shown:()=>text(f.reader.children[3]),ask(value){
  const form=f.reader.children[2];form.children[0].value=value;
  form.events.submit({preventDefault(){}});
  return text(f.reader.children[3]);
 }};
}
import voice from '../assets/saturn-voice.js';
async function checks(){
 const f=await find('risk',[
  hit('Exception for training. Risk must remain below 2% per day if using live accounts. For example use 1% per day.'),
  hit('Risk must not exceed 3% per week in demo accounts.','second.pdf'),
  hit('Risk may vary.','first.pdf',500)
 ],true);
 for(let i=0;i<3;i++){if(i)f.ask('next passage');f.ask('pin this passage');}
 const shown=()=>text(f.reader.children.at(-1));
 const review=q=>{f.ask(q);return shown();};
 review('show pin checklist');
 return {...f,shown,review};
}
test('show the original text, nearby wording and the limits of a source',async()=>{
 const {review,calls}=await checks();
 assert.match(review('why does check 1 matter?'),/possible requirement.*Check whether the exception.*Identify the trigger.*Separate the illustration.*live accounts/s);
 assert.match(review('show evidence for check 1'),/1 of 3.*first.pdf.*Figure • 2% per day/s);
 assert.match(review('next evidence'),/2 of 3.*Immediately before.*Exception for training/s);
 assert.match(review('last evidence'),/3 of 3.*Immediately after.*For example/s);
 assert.match(review('next evidence'),/3 of 3.*selection is unchanged/s);
 assert.match(review('previous evidence'),/2 of 3/);
 assert.match(review('show examples for this check'),/1 of 1.*Immediately after/s);
 assert.match(review('show exceptions for check 2'),/rest of the file was not searched/);
 assert.equal(calls.length,1);
});
test('retain the source of quantities and conditions without merging excerpts',async()=>{
 const {review}=await checks();
 assert.match(review('show figures for check 1'),/1 of 2.*Figure • 2% per day • indexed characters/s);
 assert.match(review('next evidence'),/Figure • 1% per day/);
 assert.match(review('show conditions for this check'),/1 of 1.*Wording clues • condition/s);
 assert.match(review('show scope for check 1'),/account • live accounts/);
 assert.match(review('show related pins for check 1'),/Pin 2 • different document.*Shared topic words • risk.*Possible tension.*Different stated periods or bases/s);
 assert.match(review('next evidence'),/Pin 3 • same document/);
 assert.match(review('show pin checklist for live accounts'),/1 pending/);
 assert.match(review('show related pins for check 1'),/No other pin/);
 assert.match(review('show evidence for check 2'),/current checklist/);
});
test('return to the filtered checklist and invalidate old navigation when the view changes',async()=>{
 const {review}=await checks();
 review('mark pin check 2 unclear');
 review('show unclear pin checks');
 review('show evidence for check 2');
 const list=review('back to checklist');
 assert.match(list,/Pin 2 • unclear/);
 assert.doesNotMatch(list,/Pin 1 • pending/);
 assert.match(review('next evidence'),/Open evidence for a numbered check first/);
 review('show evidence for check 2');
 review('remove pin 1');
 assert.match(review('next evidence'),/Show the pin checklist first/);
});
test('spoken evidence moves the reader cursor only and cannot update marks',async()=>{
 const {vault,list,reader,shown,review}=await checks();
 list.hidden=false;reader.open=true;
 for(const [request,expected] of [
  ['next pending check',/Pin 1 • pending/],
  ['next pending check',/Pin 2 • pending/],
  ['show evidence for check one',/1 of 3/],
  ['next checklist evidence',/Immediately before/],
  ['back to checklist',/3 pending/]
 ]){
  assert.equal(vault.spokenReview(request),true,request);
  assert.match(shown(),expected,request);
 }
 assert.equal(vault.spokenReview('mark pin check one reviewed'),false);
 assert.match(review('show checklist progress'),/3 pending/);
});
test('find unpinned topic matches without broadening the source or silently saving them',async()=>{
 const f=await find('exposure',[
  hit('Exposure limit must remain below 1% per trade. Exposure detail.'),
  hit('Exposure limit may vary. Exposure definition.','second.pdf')
 ],true);
 const ask=q=>{f.ask(q);return text(f.reader.children.at(-1));};
 ask('pin this passage');ask('show pin checklist for exposure');
 assert.match(ask('show other documents for check 1'),/1 of 2.*Unpinned passage • different document.*Exposure limit may vary/s);
 assert.match(ask('next evidence'),/2 of 2.*Exposure definition/s);
 assert.match(ask('show other passages for check 1'),/1 of 3/);
 assert.match(ask('back to checklist'),/1 pending/);
 assert.equal(f.calls.length,1);
});
