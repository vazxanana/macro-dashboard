import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

function fixture(plans){
 let time=new Date(2026,5,4,11).getTime(),reads=0,fail=false;
 const disk=new Map([['ms-acct','{"u":"alice"}']]);
 const row=(i,plan)=>({id:i,symbol:'gold',plan,closedAt:new Date(time-i*60000).toISOString()});
 const entries=plans.map((plan,i)=>row(i+1,plan));
 const store=()=>({getItem:k=>disk.get(k),setItem:(k,v)=>{if(fail)throw Error();disk.set(k,v);}});
 const world={alerts:()=>[],events:()=>[],lines:()=>[],journal(){reads++;return entries;}};
 const create=()=>P.create({u:'alice',now:()=>time,store,desk:{key:k=>k,name:k=>k},world});
 return {entries,create,c:create(),row,disk,reads:()=>reads,week(){time+=8*86400000;},fail(){fail=true;}};
}
const suggest=(c,market='gold')=>c.suggest({market});
const missed=['no','no','no','no','no'];
test('progress changes the question and compares the two most recent groups without another read',async()=>{
 const f=fixture(['yes','yes',...missed,...missed]);
 assert.match(await suggest(f.c),/two most recent.*followed the plan/);
 assert.match(f.c.heard('what should I review?').text,/differently/);
 assert.match(f.c.heard('am I improving?').text,/5 of the previous five.*3 of the latest five.*less frequent/);
 assert.equal(f.reads(),1);
});
test('an ongoing mood pattern can displace an older plan pattern',async()=>{
 const f=fixture(['yes','yes',...missed]);
 for(const row of f.entries.slice(0,3))row.mood='rushed';
 assert.match(await suggest(f.c),/marked “rushed”/);
 assert.match(f.c.heard('is it getting worse?').text,/need two groups/);
});
for(const mode of ['missing','same close','unknown'])test('avoid a false progress claim with '+mode,async()=>{
 const f=fixture(['yes','yes',...missed,...missed]);
 if(mode==='same close')f.entries[1].closedAt=f.entries[2].closedAt;
 else f.entries[0].plan=mode==='missing'?null:'partial';
 assert.match(await suggest(f.c),/plan not followed/);
 assert.match(f.c.heard('what should I review?').text,/original plan/);
 if(mode!=='same close')assert.match(f.c.heard('am I improving?').text,/complete marks/);
});
test('no trend when ties straddle groups or a mark is missing in the older group',async()=>{
 for(const mode of ['tie','missing']){
  const f=fixture([...missed,...missed]);
  if(mode==='tie')f.entries[5].closedAt=f.entries[4].closedAt;
  else f.entries[7].plan=null;
  await suggest(f.c);
  assert.match(f.c.heard('how has that changed?').text,/clear time boundary/);
 }
});
test('a correction survives reopening and permits a new pattern only after fresh trades',async()=>{
 const f=fixture(missed);
 await suggest(f.c);
 assert.match(f.c.heard('that habit no longer applies').text,/new trades/);
 assert.equal(f.c.heard('why that?'),null);
 f.week();
 assert.equal(await suggest(f.create()),'');
 f.entries.push(f.row(6,'no'),f.row(7,'no'));
 assert.equal(await suggest(f.create()),'');
 f.entries.push(f.row(8,'no'));
 assert.match(await suggest(f.create()),/3 of your last 3/);
});
test('corrections do not suppress different markets or separate mood marks',async()=>{
 const f=fixture(missed);
 for(const e of f.entries)e.mood='tired';
 await suggest(f.c);
 f.c.heard('reset that pattern');
 f.week();
 assert.match(await suggest(f.create()),/marked “tired”/);
 f.week();
 f.entries.forEach(e=>{e.symbol='silver';});
 assert.match(await suggest(f.create(),'silver'),/plan not followed/);
});
test('failed storage leaves the earlier explanation available and the reset unapplied',async()=>{
 const f=fixture(missed);
 await suggest(f.c);
 f.fail();
 assert.match(f.c.heard('reset this pattern').text,/couldn’t save/);
 assert.match(f.c.heard('which trades?').text,/Matching close times/);
});
