import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

async function review(plans=['no','yes','no','no','yes'],ties=false){
 const disk=new Map([['ms-acct','{"u":"alice"}']]);
 let now=new Date(2026,4,11,9).getTime(),reads=0,visible=true;
 const journal=plans.map((plan,id)=>({id,u:'alice',symbol:'xau',plan,mood:'rushed',
  closedAt:new Date(2026,4,11-(ties&&id===4?3:id),8).toISOString()}));
 const world={alerts:()=>[],lines:()=>[],events:()=>[],accountAlerts:()=>({u:'alice',alerts:[]}),
  journal:()=>{reads++;return journal;}};
 const c=P.create({u:'alice',now:()=>now,world,desk:{key:k=>k,name:()=> 'Gold'},
  store:()=>({getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)})});
 await c.suggest({market:'xau',sameChart:()=>visible});
 return {ask:q=>c.heard(q)?.text,reads:()=>reads,snapshot:()=>JSON.stringify([...disk]),leave:()=>visible=false};
}
test('personal review targets are local and trial questions keep the prior target',async()=>{
 const r=await review(),before=r.snapshot();
 assert.match(r.ask('compare plan adherence with 80%'),/2 of 5 followed.*Below target.*Needs 4 of 5/);
 assert.match(r.ask('what if my target were 40 percent?'),/Target met.*Comparison only/s);
 assert.match(r.ask('show my review target'),/80%/);
 assert.match(r.ask('make that 81%'),/Needs 5 of 5/);
 assert.match(r.ask('how many can I miss in the next five?'),/At most 0/);
 assert.match(r.ask('clear my review target'),/target cleared/);
 assert.equal(r.snapshot(),before);
 assert.equal(r.reads(),1);
});
test('rolling scenarios account for marks falling out of the window',async()=>{
 const r=await review();
 r.ask('set my review target to 80%');
 assert.match(r.ask('what if I follow my plan for the next two entries?'),/3 of 5 followed.*window • 4, 5/s);
 assert.match(r.ask('how many more followed marks do I need?'),/after 3 hypothetical followed marks.*4 of 5/s);
 assert.match(r.ask('what if I miss my plan for the next five entries?'),/0 of 5 followed/);
 assert.match(r.ask('show my review target'),/2 of 5 followed/);
});
test('uncertainty, temporary edits, local days and undo remain visible',async()=>{
 const r=await review(['no','yes','no','no',null]);
 assert.match(r.ask('set my review target to 40%'),/20% to 40%.*Undecided/);
 assert.match(r.ask('show target evidence'),/Unmarked • 5/);
 r.ask('mark entry five as followed');
 assert.match(r.ask('am I hitting my target?'),/Target met.*Temporary edits/s);
 assert.match(r.ask('check my target by day'),/1 of 1 followed.*separate check/s);
 r.ask('undo review change');
 assert.match(r.ask('show my review target'),/Undecided/);
 r.leave();
 assert.equal(r.ask('show target evidence'),undefined);
});
test('do not invent the order at a tied cutoff',async()=>{
 const r=await review(undefined,true);
 r.ask('set my review target to 80%');
 assert.match(r.ask('what if I follow my plan for the next entry?'),/Tied closes/);
 assert.match(r.ask('what if I follow my plan for the next two entries?'),/3 of 5 followed/);
});
