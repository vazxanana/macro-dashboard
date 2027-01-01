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
test('send only the requested topic to private evidence and keep the question visible',async()=>{
 const q='Could you tell me what my uploaded notes say about daily risk?';
 const f=await find(q,[hit('Daily risk stays below 1%. Weekly risk is separate.')]);
 assert.equal(f.calls.length,1);
 assert.equal(f.calls[0].prompt,'daily risk');
 assert.equal(f.calls[0].fileId,'first');
 assert.equal(f.term.value,q);
 assert.match(f.shown(),/first.pdf.*indexed characters 11–36.*Daily risk stays below 1%/s);
 assert.match(f.ask('Show me passages mentioning weekly risk'),/Weekly risk is separate/);
 assert.match(f.ask('Why did this match?'),/Matched • weekly \+ risk/);
 assert.equal(f.calls.length,1);
});
test('quoted words must appear consecutively, including common words and repetitions',async()=>{
 const f=await find('Search my library for “risk of risk”',[hit('Risk can arise. Risk of risk is unusual.')]);
 assert.match(f.shown(),/match 1 of 1.*Risk of risk is unusual/s);
 assert.match(f.ask('Tell me about "risk risk"'),/No passage/);
 assert.equal(f.calls.length,1);
});
test('reject unfamiliar sources, mismatched ids and overflowing citation ranges',async()=>{
 const f=await find('risk',[hit('Risk unknown','unknown.pdf'),{...hit('Risk wrong'),fileId:'second'},
  hit('Risk overflow','first.pdf',Number.MAX_SAFE_INTEGER-2),hit('Risk visible','second.pdf')],true);
 assert.doesNotMatch(text(f.evidence),/unknown|wrong|overflow/);
 assert.match(f.shown(),/second.pdf.*Risk visible/s);
});
test('changing document scope drops both pending results without replaying the query',async()=>{
 const resolvers=[];
 const f=await setup(()=>new Promise(resolve=>resolvers.push(resolve)));
 f.term.value='What do my notes say about not trading?';f.submit();
 assert.deepEqual(f.calls.map(x=>x.prompt),['not trading','not trading']);
 f.scope.value='second';f.scope.events.change();
 resolvers.forEach(resolve=>resolve({references:[hit('Private content')]}));
 await settle();
 assert.equal(f.reader.hidden,true);assert.equal(f.evidence.hidden,true);
 assert.doesNotMatch(text(f.evidence),/Private content/);
});

test('same filenames retain separate source numbers, including matching passages',async()=>{
 const {default:library}=await import('../api/_companion-library.js');
 const files=['first','second'].map(id=>({id,name:'shared.pdf',text:'Risk review.'}));
 const refs=library.selectEvidence(files,'risk');
 assert.deepEqual(refs.map(r=>r.fileId),['first','second']);
 const f=await setup(()=>({references:[...refs,hit('Unattributed','shared.pdf')]}),true);
 f.scope.value='';f.scope.events.change();f.compare.value='';f.term.value='risk';f.submit();await settle();
 assert.match(text(f.evidence),/Document 1.*Risk review.*Document 2.*Risk review.*Select one document/s);
 assert.doesNotMatch(text(f.evidence),/Unattributed/);
});
test('local match comparison quotes both rules and nearby exceptions without moving the cursor',async()=>{
 const f=await find('risk',[hit('You must review risk. Unless excused. You must not review risk.')]);
 const initial=f.shown();
 const report=f.ask('Compare this with the next match');
 assert.match(report,/Two passages from one document.*Passage 1.*first.pdf.*indexed characters.*must review risk.*After · nearby exception.*Unless excused/s);
 assert.match(report,/Passage 2.*must not review risk.*Possible tension between requirement and restriction/s);
 assert.match(report,/cannot establish agreement or precedence/);
 assert.equal(f.ask('this passage'),initial);
 assert.match(f.ask('compare passages 2 and 2'),/Two different passages/);
 assert.match(f.ask('compare matches 1 and 99'),/Two different passages/);
 assert.equal(f.calls.length,1);
});
test('other source comparison skips intervening matches and preserves stated periods',async()=>{
 const f=await find('risk',[hit('Risk cap 1% per day. Risk warning.'),hit('Risk cap 2% per week.','second.pdf')],true);
 assert.match(f.ask('Compare this with the other source'),/two documents.*first.pdf.*second.pdf.*Different stated periods/s);
 assert.match(f.ask('compare matches 3 and 1'),/second.pdf.*first.pdf/s);
 assert.equal(f.calls.length,1);
});
test('comparison follows current columns, clears stale evidence and keeps same-name citations distinct',async()=>{
 const f=await setup(id=>({references:[{...hit(id==='first'?'Risk cap 1% per day.':'Risk cap 2% per day. Risk cap 5% per week.','shared.pdf'),fileId:id}]}),true);
 f.submit();await settle();
 const [,,form,,,comparison]=f.reader.children;
 const ask=q=>{form.children[0].value=q;form.events.submit({preventDefault(){}});return text(comparison.children[3]);};
 assert.match(ask('How do they differ?'),/Document 1 · shared.pdf.*Document 2 · shared.pdf.*second figure is .*higher/s);
 assert.equal(ask('next in document two'),'');
 assert.match(ask('Explain the differences'),/Risk cap 5% per week.*Different stated periods/s);
 f.term.events.input();
 form.events.submit({preventDefault(){}});
 assert.equal(f.reader.hidden,true);
 assert.equal(f.calls.length,2);
});
