import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

async function fixture(mood=false){
 let time=Date.UTC(2026,5,2,10),reads=0,here=true;
 const disk=new Map([['ms-acct','{"u":"alice"}']]);
 const entries=['no','yes','no','no',null].map((plan,i)=>({
  symbol:'gold',closedAt:new Date(time-60000*(i+1)).toISOString(),id:'private-id-'+i,
  lesson:'secret note',plan:mood?'yes':plan,mood:mood&&plan==='no'?'rushed':'calm'
 }));
 const store=()=>({getItem:k=>disk.get(k),setItem:(k,v)=>disk.set(k,v)});
 const world={journal(){reads++;return entries;},alerts:()=>[],events:()=>[],lines:()=>[]};
 const c=P.create({u:'alice',store,world,desk:{key:k=>k,name:k=>k},now:()=>time});
 const message=await c.suggest({market:'gold',sameChart:()=>here});
 assert.match(message,/show the marks/);
 return {ask:q=>c.heard(q)?.text,disk,entries,reads:()=>reads,tick:ms=>time+=ms,leave:()=>here=false};
}
test('show numbering before accepting an edit, then recalculate without persistence',async()=>{
 const {ask,entries,disk,reads}=await fixture();
 const snapshot=JSON.stringify([entries,[...disk]]);
 assert.match(ask('exclude entry 1'),/repeat the correction.*3 of 5/s);
 assert.match(ask('exclude entry one from this review'),/2 of 4.*below.*1\..*excluded/s);
 assert.match(ask('why that?'),/temporary review/);
 assert.match(ask('am I improving?'),/temporary changes/);
 assert.match(ask('which trades?'),/1 unmarked/);
 assert.match(ask('what should I review?'),/Compare entry 3.*entry 2/);
 assert.equal(reads(),1);
 assert.equal(JSON.stringify([entries,[...disk]]),snapshot);
});
test('temporary corrections can be undone, restored individually or cleared together',async()=>{
 const {ask}=await fixture();
 assert.doesNotMatch(ask('show the marks'),/private-id|secret note/);
 assert.match(ask('mark entry 1 as followed'),/2 of 5.*originally plan not followed/s);
 assert.match(ask('count entry 5 as missed'),/3 of 5/);
 assert.match(ask('restore entry 1'),/4 of 5/);
 assert.match(ask('undo review change'),/3 of 5/);
 assert.match(ask('restore original marks'),/3 of 5.*unmarked/s);
 assert.match(ask('which trades?'),/Matching close times/);
});
test('sensitivity reflects included marks and avoids treating missing data as a match',async()=>{
 const {ask}=await fixture();
 ask('show the marks');
 assert.match(ask('would one correction matter?'),/Changing 1 matching mark /);
 ask('exclude entry 3');
 assert.match(ask('how sensitive is that?'),/1 more matching mark /);
});
test('questions and wrong-dimension labels leave the review intact',async()=>{
 const {ask}=await fixture(true);
 ask('show the marks');
 assert.match(ask('mark entry 1 as followed'),/about “rushed”/);
 assert.match(ask('exclude entry 1?'),/Ask directly/);
 assert.match(ask('reset this pattern?'),/Nothing changed/);
 assert.match(ask('does it still count?'),/3 of 5/);
 assert.match(ask('mark entry 1 as not a match'),/2 of 5/);
});
for(const cause of ['clock','account','chart','topic'])test('retire temporary marks on '+cause,async()=>{
 const {ask,tick,disk,leave}=await fixture();
 ask('show the marks');
 ask('exclude entry 1');
 if(cause==='clock')tick(600000);
 if(cause==='account')disk.set('ms-acct','{"u":"bob"}');
 if(cause==='chart')leave();
 if(cause==='topic')ask('show silver');
 assert.equal(ask('show the marks'),undefined);
});
test('preview hints respect account and general pause settings',()=>{
 const disk=new Map([['ms-acct','{"u":"alice"}']]);
 const store=()=>({getItem:k=>disk.get(k),setItem:(k,v)=>disk.set(k,v)});
 const c=P.create({u:'alice',store,desk:{},world:{}});
 assert.equal(c.previewHintsAllowed(),true);
 c.heard('stop volunteering');
 assert.equal(c.previewHintsAllowed(),false);
 c.heard('turn remarks on');
 assert.equal(c.previewHintsAllowed(),true);
 disk.set('ms-acct','{"u":"bob"}');
 assert.equal(c.previewHintsAllowed(),false);
});
