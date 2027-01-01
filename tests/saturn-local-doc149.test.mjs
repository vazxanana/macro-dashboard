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

async function pair(second='Risk limits depend on timing. Risk limits are 2.5% per week.',term='risk'){
 const f=await setup(id=>({references:id==='second'&&!second?[]:[{file:id+'.pdf',offset:10,
  excerpt:id==='first'?'Wait. Risk limits are 1.5% per day. Pause. Risk limits vary.':second}]}));
 f.term.value=term;
 f.submit();await settle();
 const [,,form,,,comparison]=f.reader.children;
 const ask=q=>{form.children[0].value=q;form.events.submit({preventDefault(){}});};
 const text=node=>[node.textContent,...node.children.map(text)].join(' ').trim();
 const cards=()=>comparison.children[1].children;
 const show=()=>cards().map(text);
 return {...f,ask,show,cards,comparison};
}
test('two documents retain independent passage positions and exact source citations',async()=>{
 const f=await pair();
 f.ask('compare risk limits');
 const [a,b]=f.show();
 assert.match(a,/Document 1 · first.pdf.*characters 17–.*1\.5% per day/);
 assert.match(b,/Document 2 · second.pdf.*depend on timing/);
 f.ask('next in document two');
 assert.equal(f.show()[0],a);
 assert.match(f.show()[1],/match 2 of 2.*2\.5% per week/);
 f.ask('before document one');
 assert.match(f.show()[0],/Before match 1.*Wait/);
 assert.match(f.show()[1],/2\.5% per week/);
 f.ask('after 1');
 assert.match(f.show()[0],/After match 1.*Pause/);
 assert.equal(f.calls.length,2);
});
test('numeric comparison keeps source wording and independent bounds',async()=>{
 const f=await pair();
 f.ask('compare figures');
 assert.match(f.show()[0],/1\.5% per day/);
 assert.match(f.show()[1],/2\.5% per week/);
 f.ask('next in document two');
 assert.match(f.show()[1],/No more matches.*2\.5% per week/);
 f.ask('compare passages');
 assert.match(f.show()[1],/depend on timing/);
 assert.equal(f.calls.length,2);
});
test('one missing source is never filled from the other source',async()=>{
 const f=await pair('');
 f.ask('compare risk');
 assert.match(f.show()[1],/second\.pdf.*No excerpt available/);
 f.ask('compare pause');
 assert.doesNotMatch(f.show()[1],/Pause/);
 const g=await pair('Risk varies.');
 g.ask('compare figures');
 assert.match(g.show()[1],/No matching passage with digits/);
 g.ask('compare pause');
 assert.match(g.show()[1],/No matching passage in these excerpts/);
});
test('opening excerpts are local, inert and detached controls cannot resurrect a comparison',async()=>{
 const f=await pair('<script>upload</script> Risk. Another passage.','');
 assert.match(f.show()[1],/<script>upload<\/script>/);
 const old=f.cards()[1].children[2].children[1];
 f.ask('compare figures');
 const current=f.show();
 old.events.click();assert.deepEqual(f.show(),current);
 f.ask('close comparison');assert.equal(f.comparison.hidden,true);
 f.compare.events.change();f.ask('compare risk');old.events.click();
 assert.equal(f.reader.children.length,0);
 assert.equal(f.calls.length,2);
});
