import test from 'node:test';
import assert from 'node:assert/strict';
import I from '../assets/saturn-indicators.js';
import MS from '../assets/ms-script.js';

async function fixture(t){
  const old=globalThis.MS_SCRIPT;
  globalThis.MS_SCRIPT=MS;
  const writes=[],chart={ready:true,market:'xau',activeChart:1,frame:'1m'};
  const rows=Array.from({length:51},(_,i)=>({time:1704067200+i*60,open:100+i,high:102+i,low:99+i,close:101+i,volume:50}));
  let now=rows.at(-1).time*1000;
  const env={now:()=>now,chartState:()=>chart,deskCan:()=>true,desk:async a=>writes.push(a),
    drawingChart:()=>({market:()=>chart.market,interval:()=>chart.frame,raw:()=>rows,sec:()=>60,replay:()=>false})};
  t.after(()=>{globalThis.MS_SCRIPT=old;assert.deepEqual(writes,[]);});
  async function ask(q){
    const task=I.turn(q,env);
    assert.ok(task,q);
    return (await task.run()).text;
  }
  await ask('make an indicator of ema 9 and ema 21');
  await ask('add plot for ema 21 of open');
  assert.match(await ask('make the ema plot green'),/Which plot should change/);
  return {ask,env,rows,chart,expire:()=>now+=120000};
}

test('inspect candidate values and inputs without discarding the original correction',async t=>{
  const {ask,env}=await fixture(t);
  assert.equal(I.ownsComparison('compare the plot choices',env),true);
  assert.match(await ask('compare the plot choices'),/00:49:00 UTC.*50 loaded.*Plot 1 — \d+.*Plot 2 — \d+.*Plot 3 — \d+.*Pending change — green/s);
  assert.match(await ask('explain plot three'),/Inputs — open.*Allow 21.*Pending change — green/s);
  assert.match(await ask('plot two?'),/Colour only — blue → green.*unchanged/s);
  assert.match(await ask('approve'),/Name the preview plot/);
  assert.match(await ask('i meant plot two, not plot three'),/Changed only/);
  assert.match(await ask('list plots'),/EMA 21 in green.*EMA 21 of open in purple/s);
});
test('exclusions and single filter undo preserve the earlier narrowed scope',async t=>{
  const {ask}=await fixture(t);
  await ask('the longer one');
  assert.match(await ask('exclude plot three?'),/would exclude.*Plot 3/s);
  assert.match(await ask('not plot three'),/Excluded plot 3.*Plot 2/s);
  assert.match(await ask('exclude plot two'),/leave no choices/);
  assert.match(await ask('plot one'),/outside the current choices/);
  const restored=await ask('undo the plot filter');
  assert.match(restored,/Plot 2.*Plot 3/s);
  assert.doesNotMatch(restored,/Plot 1/);
  assert.match(await ask('go back one filter'),/Plot 1.*Plot 3/s);
});
test('correct the pending setting and inspect numeric impact before selecting a target',async t=>{
  const {ask}=await fixture(t);
  assert.match(await ask('i meant blue instead of orange'),/not the pending/);
  assert.match(await ask('i meant blue instead of green?'),/would replace.*Pending change — green/s);
  assert.match(await ask('change the pending edit to 14'),/Pending change — 14/);
  assert.match(await ask('what would change on plot one?'),/EMA 9 → EMA 14.*Last closed candle.*Plot 1 — \d+.* → \d+/s);
  assert.match(await ask('choose plot one'),/Changed only/);
  assert.match(await ask('list plots'),/EMA 14.*EMA 21/s);
  await ask('undo');
  assert.match(await ask('list plots'),/EMA 9.*EMA 21/s);
});
test('reject contradictory references and unreliable candles without resolving ambiguity',async t=>{
  const {ask,rows}=await fixture(t);
  assert.match(await ask('i meant plot three not plot three'),/references conflict/);
  assert.match(await ask('plot one not plot nine'),/outside the original/);
  rows[8].high=0;
  assert.match(await ask('show candidate values'),/inconsistent prices.*Pending change — green/s);
  rows.splice(0,48);
  assert.match(await ask('what are their values?'),/need 21.*Pending change — green/s);
  assert.match(await ask('approve'),/Name the preview plot/);
});
test('inspecting a choice does not renew its lifetime and queued work checks the chart',async t=>{
  const a=await fixture(t);
  await a.ask('show matching values');
  a.expire();
  assert.match(await a.ask('preview plot two'),/expired/);
  const b=await fixture(t);
  const queued=I.turn('i meant plot one not plot two',b.env);
  b.chart.activeChart=2;
  assert.match((await queued.run()).text,/chart changed/);
});
