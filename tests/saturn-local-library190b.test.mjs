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
test('rank useful single relaxations and compare partial evidence without combining it',async()=>{
 const f=await find('risk cap daily',[hit('Risk cap. Weekly risk cap. Daily risk. Private daily cap.')]);
 f.ask('exclude private');
 assert.match(f.ask('show search blockers'),/2\. cap • 1 additional.*3\. daily • 2 additional.*preview drop requirement 3/s);
 assert.match(f.ask('compare partial matches 1 and 3'),/Both match • risk.*Only 1 • cap.*Only 3 • daily.*do not make one complete/s);
 assert.match(f.ask('compare partial matches 1 and 1'),/two different/);
 assert.match(f.ask('show filters'),/No matches/);
 assert.equal(f.calls.length,1);
});
test('drop previews respect exclusions and source identity, edits undo and redo',async()=>{
 const f=await find('risk daily',[hit('Risk weekly. Risk private.'),hit('Risk monthly. Risk daily.','second.pdf')],true);
 f.ask('exclude private');
 assert.match(f.ask('what if I drop requirement 2?'),/2 gained, 0 lost.*first.pdf • 0 → 1.*second.pdf • 1 → 2/s);
 assert.match(f.ask('drop requirement 2?'),/Preview only/);
 assert.match(f.ask('this passage'),/match 1 of 1.*Risk daily/);
 assert.match(f.ask('drop requirement 2'),/of 3.*Excluding • private/s);
 assert.match(f.ask('drop requirement 1'),/Keep at least one/);
 assert.match(f.ask('undo refinement'),/of 1.*Risk daily/);
 assert.match(f.ask('redo refinement'),/of 3/);
 assert.match(f.ask('reset filters'),/Required • risk \+ daily/);
});
test('inspect exact wording and preview a split without discarding stop words',async()=>{
 const f=await find('"risk of loss" weekly',[hit('Weekly risk of loss. Loss of weekly risk. Risk loss weekly.')]);
 assert.match(f.ask('show phrase gaps'),/1 consecutive, 1 with the words apart.*preview split requirement 1/s);
 assert.match(f.ask('preview split requirement 1'),/1 gained, 0 lost/);
 assert.match(f.ask('show filters'),/Required • risk of loss \+ weekly/);
 assert.match(f.ask('split requirement 1'),/of 2.*risk \+ of \+ loss \+ weekly/s);
 assert.match(f.ask('undo refinement'),/of 1/);
 assert.equal(f.calls.length,1);
});
test('protect repeated words, grouped alternatives and excluded terms',async()=>{
 const f=await find('"risk risk" daily',[hit('Risk daily. Risk daily risk. Daily risk risk.')]);
 assert.match(f.ask('show exact phrases'),/1 consecutive, 1 with the words apart/);
 assert.match(f.ask('split requirement 1'),/repeated word/);
 f.ask('use exposure as an alternative for risk risk');
 assert.match(f.ask('split requirement 1'),/without alternatives/);
 assert.match(f.ask('drop requirement 9'),/from 1 to 2/);
 assert.match(f.ask('preview exclude daily'),/required term/);
 assert.match(f.ask('preview stop excluding weekly'),/not excluded/);
});
test('preview narrowing or restoring an exclusion, leaving the selected passage and pins intact',async()=>{
 const f=await find('risk',[hit('Daily risk. Weekly risk. Private risk.')]);
 f.ask('exclude private');
 f.ask('next');
 assert.match(f.ask('preview require daily'),/0 gained, 1 lost.*First possible loss • first.pdf/s);
 assert.match(f.ask('preview exclude weekly'),/0 gained, 1 lost/);
 assert.match(f.ask('what if we stop excluding private?'),/1 gained, 0 lost/);
 assert.match(f.ask('this passage'),/match 2 of 2.*Weekly risk/);
 assert.equal(f.calls.length,1);
});
