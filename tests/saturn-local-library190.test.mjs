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
 const env={window:{},document:{createElement:()=>new Element()},setTimeout:(fn,n)=>{clock.set(n,fn);return n;},clearTimeout:n=>clock.delete(n)};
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
 return {reader:list.children[4],vault,status,scope,term,compare,calls,evidence,clock,submit:()=>form.events.submit({preventDefault(){}})};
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
test('two quoted requirements stay intact inside a larger topic',async()=>{
 const f=await find('Show me passages about "risk of loss" and “daily cap”',[
  hit('Daily cap for risk of loss. Daily loss risk cap. Risk of loss and a daily rolling cap.')]);
 assert.match(f.shown(),/match 1 of 1.*Daily cap for risk of loss/);
 assert.match(f.ask('show matched words'),/“risk of loss” · indexed characters 25–36.*“Daily cap” · indexed characters 11–19/s);
 assert.match(f.ask('explain search coverage'),/1 complete, 1 partial, 0 excluded/);
 assert.equal(f.calls.length,1);
});
test('malformed quotations do not replace the active result or refinement',async()=>{
 const f=await find('risk',[hit('Risk daily. Risk weekly.')]);
 f.ask('exclude weekly');
 for(const q of ['find "risk daily','“risk daily"','find risk ""','“” daily']){
  assert.match(f.ask(q),/matching quotation marks/);
  assert.match(f.ask('this passage'),/match 1 of 1.*Risk daily/);
 }
 assert.match(f.ask('undo refinement'),/match 1 of 2/);
});
test('separate requirements across passages and files do not combine as evidence',async()=>{
 const left=hit('Risk cap. London only.'),right=hit('Risk cap during Tokyo.','second.pdf');
 const f=await find('risk cap London',[left,left,right],true);
 assert.match(f.shown(),/No passage/);
 const report=f.ask('why no matches?');
 assert.match(report,/first.pdf.*0 complete, 2 partial.*separate passages.*second.pdf.*0 complete, 1 partial.*london/s);
 assert.match(f.ask('show partial matches'),/Partial matches • 3.*missing london.*missing london.*missing risk \+ cap/s);
 assert.match(f.ask('show partial match 2'),/second.pdf.*Matched • risk \+ cap.*Risk cap during Tokyo/s);
 assert.match(f.ask('show partial match 4'),/Choose a partial match from 1 to 3/);
 assert.match(f.ask('show matched phrases'),/no complete match/);
 assert.equal(f.calls.length,1);
});
test('alternative terms and exclusions apply to both results and near misses',async()=>{
 const f=await find('risk daily',[hit('Exposure daily. Risk weekly. Private risk daily. Private daily.')]);
 f.ask('use exposure as a synonym for risk');
 f.ask('exclude private');
 assert.match(f.ask('show search coverage'),/1 complete, 1 partial, 2 excluded/);
 assert.match(f.ask('show matched words'),/Exposure daily.*“Exposure” · indexed characters 11–18/s);
 const near=f.ask('show near miss 1');
 assert.match(near,/missing daily.*Risk weekly/s);
 assert.doesNotMatch(near,/Private risk daily/);
 assert.match(f.ask('this passage'),/match 1 of 1.*Exposure daily/);
 assert.equal(f.calls.length,1);
});
test('cite original separators and repeated phrases while preserving numeric token boundaries',async()=>{
 const f=await find('"risk cap" 1.25',[hit('Risk-cap 1.25% and risk cap 1.25%. Risk cap 11.25%.')]);
 assert.match(f.shown(),/match 1 of 1/);
 assert.match(f.ask('show search term locations'),/“Risk-cap” · indexed characters 11–18 · first of 2 occurrences.*“1.25” · indexed characters 20–23 · first of 2 occurrences/s);
});
test('a disposed reader cannot disclose partial excerpts or character locations',async()=>{
 const f=await find('risk london',[hit('Risk secret. Risk London.')]);
 const form=f.reader.children[2],result=f.reader.children[3];
 f.vault.dispose();
 const prior=text(result);
 for(const q of ['show partial match 1','show matched words','show search coverage']){
  form.children[0].value=q;
  form.events.submit({preventDefault(){}});
  assert.equal(text(result),prior);
 }
 assert.equal(f.calls.length,1);
});
