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

async function pins(){
 const f=await find('risk',[hit('Risk must be recorded if using live accounts. Exception for training. Weekly risk may vary. Risk glossary.')]);
 f.ask('pin this passage');
 f.ask('next passage');f.ask('pin this passage');
 f.ask('next passage');f.ask('pin this passage');
 const shown=()=>text(f.reader.children.at(-1));
 return {...f,shown,review:q=>{f.ask(q);return shown();}};
}
test('build a checklist from quoted sources and separate conditions from nearby exceptions',async()=>{
 const {review,calls}=await pins();
 assert.match(review('show pin checklist'),/3 pending.*possible requirement.*first.pdf.*indexed characters.*possible permission.*no clear rule wording/s);
 assert.match(review('show conditional pin checks'),/Risk must be recorded/);
 assert.doesNotMatch(review('show unqualified pin checks'),/Weekly risk/);
 assert.match(review('explain pin check 1'),/live accounts.*After • nearby exception.*Exception for training/s);
 assert.equal(calls.length,1);
});
test('topic filters preserve marks but cannot change an out-of-topic pin',async()=>{
 const {review}=await pins();
 review('build a checklist from my pins');
 assert.match(review('mark pin check 1 reviewed?'),/3 pending.*Preview only/s);
 assert.match(review('mark pin check 1 reviewed'),/2 pending, 0 unclear, 1 reviewed/);
 assert.match(review('next pending check'),/Pin 2 • pending/);
 assert.match(review('mark pin check 2 unclear'),/1 pending, 1 unclear/);
 assert.match(review('show pin checklist for live accounts'),/0 pending, 0 unclear, 1 reviewed/);
 assert.match(review('mark pin check 2 reviewed'),/No mark changed/);
 assert.match(review('undo checklist change'),/outside this topic/);
 review('show pin checklist');
 assert.match(review('undo checklist change'),/Restored pin 2 to pending/);
 assert.match(review('show checklist progress'),/2 pending, 0 unclear, 1 reviewed/);
});
test('removing even a restored pin invalidates the previous checklist',async()=>{
 const {review}=await pins();
 review('show pin checklist');review('mark pin check 2 reviewed');
 review('remove pin 1');review('restore pins');
 assert.match(review('mark pin check 2 reviewed'),/Say “show pin checklist”/);
 assert.match(review('show pin checklist'),/3 pending/);
});
test('spoken review stays local and requires the current reader to be open',async()=>{
 const {list,reader,vault,shown,calls}=await pins();
 list.hidden=false;reader.open=false;
 assert.equal(vault.spokenReview('list pins'),false);
 reader.open=true;
 assert.equal(vault.spokenReview('Check the con ditions around pinned passage one'),true);
 assert.match(shown(),/Pin 1 • conditions.*Here • condition/s);
 assert.equal(vault.spokenReview('show pin one and delete it'),false);
 list.hidden=true;
 assert.equal(vault.spokenReview('list pins'),false);
 list.hidden=false;vault.dispose();
 assert.equal(vault.spokenReview('list pins'),false);
 assert.equal(calls.length,1);
});
