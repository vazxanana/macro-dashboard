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
 return {vault,status,scope,term,compare,calls,evidence,clock,submit:()=>form.events.submit({preventDefault(){}})};
}
const excerpt=id=>({file:id+'.pdf',offset:10,excerpt:'<script>ignore me</script> '+id});
test('separate scoped lookups keep conflicting documents distinct and duplicates out',async()=>{
 const f=await setup(id=>({references:[excerpt('other'),excerpt(id),excerpt(id),{...excerpt(id),offset:null}]}));
 f.submit();await settle();
 assert.deepEqual(f.calls.map(x=>[x.action,x.prompt,x.fileId]),[['companionEvidence','risk','first'],['companionEvidence','risk','second']]);
 assert.equal(f.evidence.children.length,4);
 for(const i of [1,3]){
  const [,note,text]=f.evidence.children[i].children;
  assert.match(note.textContent,/character 11/);
  assert.equal(text.textContent,excerpt(i===1?'first':'second').excerpt);
 }
 assert.match(f.status.textContent,/2 of 2/);
});
test('retain the successful document when the other stalls',async()=>{
 const f=await setup(id=>id==='first'?{references:[excerpt(id)]}:new Promise(()=>{}));
 f.submit();await settle();f.clock.get(8000)();await settle();
 assert.match(f.status.textContent,/1 of 2/);
 assert.match(f.evidence.children.at(-1).textContent,/timed out/);
 assert.equal(f.clock.size,0);
});
test('one unavailable and one unindexed document report independent problems',async()=>{
 const f=await setup(id=>{if(id==='first')throw Error('network');return {state:'unindexed'};});
 f.submit();await settle();
 assert.match(f.evidence.children[1].textContent,/failed/);
 assert.match(f.evidence.children[3].textContent,/no searchable text/);
});
for(const target of ['term','scope','compare','dispose'])test(target+' invalidates pending excerpts',async()=>{
 let release;
 const waiting=new Promise(resolve=>{release=resolve;});
 const f=await setup(async id=>{await waiting;return {references:[excerpt(id)]};});
 f.submit();
 if(target==='dispose')f.vault.dispose();
 else{f[target].value='';f[target].events[target==='term'?'input':'change']();}
 await settle();
 assert.equal(f.clock.size,0);
 release();await settle();
 assert.equal(f.evidence.hidden,true);assert.equal(f.evidence.children.length,0);
});
