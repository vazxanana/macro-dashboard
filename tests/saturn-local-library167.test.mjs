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
test('flag opposite cues and retain the two independent exception contexts',async()=>{
 const f=await grouped('You must review risk. Unless a waiver was issued.', 'You must not review risk. If requested, ask a supervisor.');
 const n=f.calls.length;
 assert.match(f.ask('check pinned rules for conflicts'),/Possible tension between requirement and restriction.*After pin 1.*exception wording.*second.pdf/s);
 const exceptions=f.ask('show exceptions for this conflict');
 assert.match(exceptions,/first.pdf · indexed characters.*Unless a waiver was issued/s);
 assert.doesNotMatch(exceptions,/ask a supervisor/);
 assert.match(f.ask('compare conditions for this pair'),/ask a supervisor/);
 assert.match(f.ask('which rule takes precedence?'),/cannot establish which rule/);
 assert.equal(f.calls.length,n);
});
test('numeric differences retain the original periods and do not imply agreement',async()=>{
 const f=await grouped('Risk cap 1% per day.', 'Risk cap 2% weekly.');
 assert.match(f.ask('show conflicts'),/does not establish agreement/);
 assert.match(f.ask('check pins one and two for conflicts'),/Different stated periods/);
 const g=await grouped('Risk cap 1% per day.', 'Risk cap 2% daily.');
 assert.match(g.ask('find conflicts about risk cap'),/Different figures.*1 percentage point/s);
 assert.match(g.ask('find conflicts about refunds'),/0 matching pins/);
});
test('explicit pair inspection handles optional obligations and examples',async()=>{
 const f=await grouped('Risk review required. For example use checklist A.', 'Risk review optional.');
 assert.match(f.ask('do my pins disagree?'),/requirement and optional/);
 assert.match(f.ask('check examples around this pair'),/checklist A/);
 assert.match(f.ask('next conflict'),/No further pair/);
 assert.match(f.ask('current conflict'),/Rule comparison 1 of 1/);
});
test('a modified pin set retires the earlier comparison',async()=>{
 const f=await grouped('Risk cap 2% daily.', 'Risk cap 6% daily.');
 f.ask('show possible conflicts');
 f.ask('remove pin 1');
 assert.match(f.ask('current conflict'),/check pinned rules for conflicts/);
 f.ask('restore pins');
 assert.match(f.ask('current conflict'),/check pinned rules for conflicts/);
 assert.match(f.ask('check pins 2 and 1 for conflicts'),/pins 2 and 1/);
});
