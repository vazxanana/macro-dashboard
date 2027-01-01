import {test} from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-strategy.js';

const now=Date.UTC(2026,1,11,15);
const bar=(ago,close=10)=>({time:now/1000-ago*3600,open:10,high:close,low:10,close});
const cross='Buy when price crosses above the 2 SMA.';
async function run(bars,market='btc',frame='1h',rule=cross,time=now){
  const study=S.study(frame+'.\n'+rule);
  const result=await S.check(study,{now:()=>time,candles:async()=>bars},{market});
  const [row]=result.rows;
  return {row,text:S.report(result)};
}

test('missing 13:00 and null timestamp leave one verified close, two short of warmup',async()=>{
  for(const extra of [[],[{...bar(2,11),time:null}]]){
    const {row,text}=await run([bar(1,12),bar(3),bar(4),...extra,bar(1,12),bar(0)]);
    assert.equal(row.status,'unknown');
    assert.equal(row.parts[0].met,null);
    assert.match(text,/need 3 closed candles, have 1 after 1 missing 1h bar\b/);
    assert.match(text,/Warmup needs 2 more closed candles/);
    assert.doesNotMatch(text,/stale/);
  }
});

test('only the last ETH gap and the usable suffix count',async()=>{
  const {text}=await run([bar(4),bar(1.25),bar(.5),bar(.25)],'eth','15m');
  assert.match(text,/have 2 after 2 missing 15m bars/);
  assert.match(text,/Warmup needs 1 more closed candle\b/);
});

test('irregular spacing and rejected bars do not invent missing counts',async()=>{
  for(const [middle,reason] of [[bar(2.5),/irregular gap/],[bar(1.5),/overlapping candle/],
    [{...bar(2),low:-1},/invalid or conflicting/]]){
    const {text,row}=await run([bar(4),middle,bar(1)]);
    assert.equal(row.status,'unknown');
    assert.match(text,reason);
    assert.doesNotMatch(text,/missing|stale/);
  }
});

test('short session history reports warmup alone and a weekend does not invalidate a cross',async()=>{
  const {text}=await run([bar(66),bar(1,12)],'xau');
  assert.match(text,/need 3 closed candles, have 2. Warmup needs 1 more closed candle\b/);
  assert.doesNotMatch(text,/missing|gap|stale/);
  assert.equal((await run([bar(66),bar(2),bar(1,12)],'xau')).row.status,'met');
});

test('staleness takes priority over gaps and warmup only beyond three intervals from close',async()=>{
  const bars=[bar(9),bar(4,12)];
  const fresh=await run(bars);
  assert.equal(fresh.row.stale,false);
  assert.match(fresh.text,/4 missing 1h bars/);
  const {row,text}=await run(bars,'btc','1h',cross,now+61000);
  assert.equal(row.stale,true);
  assert.equal(row.status,'unknown');
  assert.match(text,/stale feed data.*181 full minutes since close/);
  assert.doesNotMatch(text,/missing|Warmup/);
});

test('recovered history and independent clock rules omit gap warnings',async()=>{
  for(const [close,status] of [[10,'met'],[11,'not met']]){
    const {row,text}=await run([bar(6),bar(3),bar(2,close),bar(1,12)]);
    assert.equal(row.status,status);
    assert.doesNotMatch(text,/missing|Warmup|stale/);
  }
  const {row,text}=await run([],'btc','1h','Only trade between 15:00 and 16:00 UTC.');
  assert.equal(row.status,'met');
  assert.doesNotMatch(text,/missing|Warmup|stale/);
});
