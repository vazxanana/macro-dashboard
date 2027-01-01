import test from 'node:test';
import assert from 'node:assert/strict';
import I from '../assets/saturn-indicators.js';

async function draft(t,formula='ema 9 and ema 21'){
 const chart={market:'xau',frame:'1h',activeChart:1,ready:true},writes=[];
 let now=1000;
 const env={now:()=>now,chartState:()=>chart,desk:async a=>writes.push(a)};
 t.after(()=>assert.deepEqual(writes,[]));
 const ask=async q=>{
  const turn=I.turn(q,env);assert.ok(turn,q);
  return (await turn.run()).text;
 };
 assert.match(await ask('make an indicator of '+formula),/Script/);
 return {ask,env,chart,advance:ms=>{now+=ms;}};
}
test('adjust lengths by role and retain original plot order with a single undo',async t=>{
 const {ask,env}=await draft(t,'ema 21 and ema 9');
 const edit='Increase both periods by three bars';
 assert.equal(I.ownsComparison(edit,env),true);
 assert.match(await ask(edit),/Fast period 9 → 12, slow period 21 → 24/);
 assert.match(await ask('list plots'),/1\. EMA 24\n2\. EMA 12/);
 await ask('undo');
 assert.match(await ask('list plots'),/1\. EMA 21\n2\. EMA 9/);
});
test('scale existing lines or derive one from the other, without rounding',async t=>{
 const {ask}=await draft(t);
 assert.match(await ask('make the fast line two bars shorter'),/Fast period 9 → 7/);
 assert.match(await ask('make the slow period twice the fast period'),/slow period 21 → 14/);
 assert.match(await ask('double both periods'),/Fast period 7 → 14, slow period 14 → 28/);
 assert.match(await ask('halve both periods'),/Fast period 14 → 7, slow period 28 → 14/);
 assert.match(await ask('halve both periods'),/whole periods.*unchanged/);
 assert.match(await ask('approve'),/unresolved/i);
});
test('keep the known side and ask again for a mislabeled answer',async t=>{
 const {ask,env}=await draft(t);
 const prompt=await ask('Set the fast period to twelve and the slow period to');
 assert.match(prompt,/slow period above 12/);
 assert.equal(I.ownsPeriodReply('the fast line is 30',env,prompt),true);
 assert.equal(await ask('the fast line is 30'),prompt);
 assert.equal(I.ownsPeriodReply('twice that',env,prompt),true);
 assert.match(await ask('twice that'),/Fast period 9 → 12, slow period 21 → 24/);
});
test('handle a missing first period, explicit role replies and relative offsets',async t=>{
 const {ask}=await draft(t);
 assert.match(await ask('use fast unknown and slow thirty'),/fast period below 30/);
 assert.match(await ask('ten bars shorter'),/Fast period 9 → 20, slow period 21 → 30/);
 assert.match(await ask('set slow to forty and fast to'),/fast period below 40/);
 assert.match(await ask('twelve for the fast line'),/Fast period 20 → 12, slow period 30 → 40/);
});
test('never silently swap explicit labels or accept a combined approval',async t=>{
 const {ask}=await draft(t);
 assert.match(await ask('use fast 30 and slow 12'),/fast period must be shorter/i);
 assert.match(await ask('use fast 10 and slow 20 and approve'),/approve separately/);
 assert.match(await ask('set fast to 1000 and slow to'),/no valid slow period/);
 assert.match(await ask('keep current periods'),/Nothing applied/);
 assert.match(await ask('list plots'),/1\. EMA 9\n2\. EMA 21/);
});
test('relative answers expire and cannot migrate to another chart',async t=>{
 const {ask,env,chart,advance}=await draft(t);
 let prompt=await ask('set fast to 14 and slow to');
 advance(120000);
 assert.equal(I.ownsPeriodReply('twice that',env,prompt),false);
 prompt=await ask('set fast to 14 and slow to');
 chart.market='nas100';
 assert.equal(I.ownsPeriodReply('twice that',env,prompt),false);
});
test('explain actual plot positions, period separation and full calculation windows',async t=>{
 const {ask,env}=await draft(t,'ema 21 and ema 9');
 assert.equal(I.ownsComparison('which line is faster?',env),true);
 assert.match(await ask('which line is faster?'),/fast 9 \(plot 2\), slow 21 \(plot 1\).*Period gap 12/);
 await ask('use 12 and 30');
 const explanation=await ask('how did the warmup change?');
 assert.match(explanation,/Version 1.*21 complete candles.*Version 2.*30 complete candles/s);
 assert.match(explanation,/fast period grew by 3.*Period gap widened by 6.*window increased by 9/s);
 assert.match(explanation,/restore the fast period from version 1.*Nothing applied/s);
});
test('restore one length or the spacing with the other length fixed and undo once',async t=>{
 const {ask}=await draft(t);
 await ask('use 12 and 30');
 assert.match(await ask('restore the fast period from version one'),/Fast period 12 → 9, slow period 30 → 30/);
 assert.match(await ask('restore the period gap from version 1 keeping the slow period fixed'),/Fast period 9 → 18, slow period 30 → 30/);
 await ask('undo');
 assert.match(await ask('what are my current periods?'),/fast 9 .*slow 30/);
 assert.match(await ask('restore the period gap from version 1 keeping the fast period fixed'),/Fast period 9 → 9, slow period 30 → 21/);
});
test('failed restorations leave the preview intact',async t=>{
 const {ask,chart}=await draft(t);
 assert.match(await ask('compare periods'),/different available version/);
 await ask('use 24 and 48');
 assert.match(await ask('restore the slow period from the previous version'),/24 and 21.*unchanged/);
 assert.match(await ask('restore the fast period from version 1?'),/directly.*unchanged/);
 assert.match(await ask('compare periods with version 99'),/different available version/);
 assert.match(await ask('explain the period gap'),/fast 24 .*slow 48/);
 chart.frame='4h';
 assert.match(await ask('restore the fast period from version 1'),/original chart/);
});
test('reviewing lengths cannot resolve a pending correction or override an approval block',async t=>{
 const {ask}=await draft(t);
 await ask('use 12 and 24');
 await ask('set fast to 10 and slow to');
 assert.match(await ask('compare periods'),/fast 12 .*slow 24/);
 assert.match(await ask('restore the fast period from version 1'),/outstanding correction/);
 assert.match(await ask('approve'),/unresolved/i);
});
