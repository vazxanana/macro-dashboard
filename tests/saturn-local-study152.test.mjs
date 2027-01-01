import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const I=require('../assets/saturn-indicators.js');
const MS=require('../assets/ms-script.js');
const signal='make an indicator that marks rsi above 30 and price below the 50 ema';

async function comparison(t,request=signal){
  const old=globalThis.MS_SCRIPT;
  t.after(()=>{globalThis.MS_SCRIPT=old;});
  globalThis.MS_SCRIPT=MS;
  const start=1700000000,writes=[],state={market:'xau',frame:'1m',activeChart:1};
  let now=(start+6000)*1000;
  const rows=Array.from({length:105},(_,i)=>({time:start+i*60,open:100+i,close:100+i,high:101+i,low:99+i,volume:500}));
  const env={now:()=>now,chartState:()=>state,deskCan:()=>true,desk:async a=>writes.push(a),
    drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,sec:()=>60,replay:()=>false,raw:()=>rows})};
  const ask=q=>I.turn(q,env).run();
  await ask(request);
  now+=180000;
  await ask('What changed since the indicator preview?');
  await ask("what if we ignored rule two?");
  return {ask,writes,env,state,rows,expire:()=>{now+=120000;}};
}
const compare='compare dropping rule one versus rule two';
test('replace the chosen scenario without editing its shortened list of rules',async t=>{
  const {ask,writes,env}=await comparison(t);
  await ask(compare);
  await ask('preview scenario A');
  assert.equal(I.ownsComparison('no, I meant scenario B',env),true);
  assert.match((await ask('no, I meant scenario B')).text,/Scenario A.*Scenario B.*Saved matches 0 → 3.*Added 3 on candles 1, 2, 3/s);
  assert.match((await ask('which scenario is selected?')).text,/Scenario B.*3 of 3/);
  assert.deepEqual(writes,[]);
  await ask('undo');
  assert.equal((await ask('approve')).ok,true);
  assert.match(writes[0].code,/ta.ema/);
  assert.doesNotMatch(writes[0].code,/ta.rsi/);
});
test('hypothetical switch retains current choice and explicit switch reports lost marks',async t=>{
  const {ask,writes}=await comparison(t);
  await ask(compare);
  await ask('preview scenario B');
  assert.match((await ask('use the other scenario?')).text,/Lost 3.*hypothetical/s);
  assert.match((await ask('what did I choose?')).text,/Scenario B/);
  assert.match((await ask('use the other scenario')).text,/Saved matches 3 → 0.*Lost 3/s);
  assert.deepEqual(writes,[]);
});
test('correct the original omission by its original number after choosing a single what-if',async t=>{
  const {ask,writes}=await comparison(t);
  await ask('preview that rule change');
  assert.match((await ask('I meant rule one')).text,/Without rule 2.*Without rule 1.*Saved matches 3 → 0/s);
  assert.match((await ask('drop rule two instead')).text,/Saved matches 0 → 3/);
  assert.deepEqual(writes,[]);
});
test('unclear or out-of-range changes prevent accidental approval',async t=>{
  const {ask,writes}=await comparison(t);
  await ask(compare);
  await ask('preview scenario B');
  assert.equal((await ask('use scenario A or B')).ok,false);
  assert.equal((await ask('drop rule five instead')).ok,false);
  assert.equal((await ask('approve')).ok,false);
  await ask('keep current scenario?');
  assert.equal((await ask('approve')).ok,false);
  await ask('keep current scenario');
  assert.equal((await ask('approve')).ok,true);
  assert.equal(writes.length,1);
});
test('corrections cannot bypass fresh evidence, request order or comparison expiry',async t=>{
  const {ask,writes,env,rows,expire}=await comparison(t);
  await ask(compare);
  await ask('preview scenario B');
  const queued=I.turn('use the other scenario',env);
  await ask('review my rule choice');
  assert.equal((await queued.run()).ok,false);
  rows[5].high++;
  assert.match((await ask('use scenario A')).text,/chart history or calculator changed/);
  assert.equal((await ask('approve')).ok,false);
  expire();
  assert.match((await ask('switch to the other scenario')).text,/expired/);
  assert.deepEqual(writes,[]);
});
