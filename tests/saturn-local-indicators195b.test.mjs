import test from 'node:test';
import assert from 'node:assert/strict';
import I from '../assets/saturn-indicators.js';
import MS from '../assets/ms-script.js';

const notes='review my indicator notes: SMA 2; SMA 4; SMA 3';
async function fixture(t,request=notes){
  const prior=globalThis.MS_SCRIPT;
  globalThis.MS_SCRIPT=MS;
  const chart={market:'xau',frame:'1m',ready:true,activeChart:1};
  const rows=[1,2,3,4,5,4,3,2,1,2,3,4,5,4,3,2,1,2,3,4,9999].map((v,i)=>({
    time:1704067200+i*60,open:v,high:v+1,low:v-1,close:v,volume:10
  }));
  let now=rows.at(-1).time*1000;
  const writes=[],env={now:()=>now,chartState:()=>chart,deskCan:()=>true,desk:async a=>writes.push(a),
    drawingChart:()=>({market:()=>chart.market,interval:()=>chart.frame,sec:()=>60,raw:()=>rows,replay:()=>false})};
  t.after(()=>{globalThis.MS_SCRIPT=prior;assert.deepEqual(writes,[]);});
  const ask=async q=>{const turn=I.turn(q,env);assert.ok(turn,q);return (await turn.run()).text;};
  await ask(request);
  return {ask,env,chart,rows,advance:ms=>now+=ms};
}
test('study pairs use actual row numbering and only closed candles',async t=>{
  const {ask,env}=await fixture(t);
  await ask('compare rows 3 and 1');
  const cmd='compare their values over 10 candles';
  assert.equal(I.ownsComparison(cmd,env),true);
  const result=await ask(cmd);
  assert.match(result,/Row 3 \(SMA 3\) minus Row 1 \(SMA 2\).*10 paired closes.*00:19:00 UTC/s);
  assert.doesNotMatch(result,/9999|00:20:00|preview that spread/);
  assert.match(await ask('widest gap'),/Widest gap.*Ranked by absolute distance/);
  assert.match(await ask('reverse the row comparison'),/Row 1 \(SMA 2\) minus Row 3 \(SMA 3\)/);
  assert.match(await ask('approve'),/notes only/);
});
test('inspect crosses and missing intervals using a single closed candle sequence',async t=>{
  const {ask,rows}=await fixture(t);
  const sample='compare rows one and two over the last 15 closed candles';
  assert.match(await ask(sample),/15 paired closes/);
  assert.match(await ask('last row cross'),/Before.*After/s);
  assert.match(await ask('which crosses held for 2 candles?'),/held.*failed.*incomplete/);
  rows[12].time+=10;
  assert.match(await ask('latest gap'),/sample changed.*refresh row comparison/);
  assert.match(await ask('refresh row comparison'),/2 time gaps/);
});
test('show exact warm-up shortfall and let the user shorten their comparison',async t=>{
  const {ask}=await fixture(t);
  assert.match(await ask('compare rows 1 and 2 over 20 candles'),/need 23.*3 for warm-up.*20 loaded.*17 candles/s);
  assert.match(await ask('what evidence is missing?'),/Load 3 more closed/);
  assert.match(await ask('compare their values over 17 candles'),/17 paired closes/);
  assert.match(await ask('check the row inputs'),/source fields and history are available/);
});
test('review correction impact against original on identical timestamps and reset it on undo',async t=>{
  const {ask}=await fixture(t);
  await ask('replace row 2 with SMA 5');
  assert.match(await ask('what changed in row two over 10 candles?'),/Original row 2 \(SMA 4\) minus Corrected row 2 \(SMA 5\).*10 paired closes/s);
  assert.match(await ask('latest gap'),/Original row 2.*Latest gap/s);
  await ask('undo row edit');
  assert.match(await ask('what changed in row two?'),/No retained correction/);
});
test('do not compare incompatible scales, unfinished rows or corrupt candles',async t=>{
  const {ask,rows}=await fixture(t,'review indicator notes: SMA 2; RSI 5; ignored private text; EMA 9');
  assert.match(await ask('compare rows 1 and 2 over 5 candles'),/different scales/);
  assert.match(await ask('compare rows 1 and 3 over 5 candles'),/invalid row/);
  assert.match(await ask('compare rows 1 and 4 over 5 candles'),/5 paired closes/);
  rows[10].low=100;
  assert.match(await ask('check row inputs'),/inconsistent prices/);
  assert.match(await ask('preview indicator notes'),/Resolve every row/);
});
test('short-lived readings expire without discarding the notes review',async t=>{
  const {ask,advance}=await fixture(t);
  await ask('compare rows 1 and 2 over 8 candles');
  advance(120000);
  assert.match(await ask('widest gap'),/two minutes/);
  assert.match(await ask('refresh row comparison'),/8 paired closes/);
  advance(180000);
  assert.match(await ask('refresh row comparison'),/expired/);
});
