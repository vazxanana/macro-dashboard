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
async function lookup(){
 const f=await setup(id=>({references:[{file:id+'.pdf',offset:10,excerpt:id==='first'?
  'Wait. Risk limits are 1.5%. <script>cancel</script> Risk comes first.':'No risk limits here. ES is short.'}]}));
 f.submit();await settle();
 const [,,form,result,actions]=f.reader.children;
 const ask=q=>{form.children[0].value=q;form.events.submit({preventDefault(){}});};
 const shown=()=>result.children.map(c=>c.textContent).join(' ');
 return {...f,ask,shown,actions};
}
test('exact phrase stays grounded in a cited source with decimal values',async()=>{
 const f=await lookup();
 f.ask('What do they say about risk limits?');
 assert.match(f.shown(),/first.pdf.*characters 17–37.*Risk limits are 1\.5%\./);
 f.ask('what came before that?');assert.match(f.shown(),/Wait\./);
 f.ask('what came after that?');assert.match(f.shown(),/<script>cancel<\/script>/);
 f.ask('this passage');assert.match(f.shown(),/Risk limits are 1\.5%\./);
 assert.equal(f.calls.length,2);
});
test('switch between matching documents without searching again or blending text',async()=>{
 const f=await lookup();
 f.ask('risk limits');f.ask('what about the other document?');
 assert.match(f.shown(),/second\.pdf.*No risk limits here/);
 f.ask('previous passage');assert.match(f.shown(),/first.pdf/);
 f.ask('next passage');assert.match(f.shown(),/second.pdf/);
 f.ask('before');assert.match(f.shown(),/outside this excerpt/);
 assert.equal(f.calls.length,2);
});
test('whole tokens only, never manufacture missing evidence',async()=>{
 const f=await lookup();
 f.ask('ES');assert.match(f.shown(),/match 1 of 1.*ES is short/);
 f.ask('risk short');assert.match(f.shown(),/No passage/);
 f.ask('next');assert.match(f.shown(),/topic first/);
});
test('changing search invalidates detached navigation and clears local evidence',async()=>{
 const f=await lookup(),previous=f.shown();
 f.term.events.input();assert.equal(f.reader.hidden,true);
 assert.equal(f.reader.children.length,0);
 f.ask('next');f.actions.children[1].events.click();
 assert.equal(f.shown(),previous);
});
