import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

const streak='review setup over the last 21 candles';
const shape='find matches for candle 20 by shape';
async function say(p,q,pattern,ok=true){
  const r=await p.ask(q);
  assert.equal(r.ok,ok,q+' — '+r.text);
  assert.match(r.text,pattern,q+' — '+r.text);
  return r.text;
}
function ranked(text){
  return Array.from(text.matchAll(/^\d+\. Candle (\d+) /gm),m=>Number(m[1]));
}

test('opportunity, missing checks, delta and streak use completed candles only',async()=>{
  const p=historyPage();
  const review=await say(p,'show a trade opportunity',/Possible demand retest.*Last close 10.*No order placed/);
  await say(p,'what is still missing',/Demand 5 to 8. 4 of 4 checks passed/);
  await say(p,'compare the setup with three bars ago',/3 candles ago[\s\S]*Demand stayed at 5 to 8. Retest checks now pass/);
  const stats=await say(p,streak,/Supply 2, demand 3, no confirmation 16/);
  Object.assign(p.bars.at(-1),{close:10000,high:10000,low:0.01});
  assert.equal(await say(p,'show a trade opportunity',/demand retest/),review);
  assert.equal(await say(p,streak,/Last 21/),stats);
  assert.equal(p.layers.length,0);
});

test('compare both windows, resize and switch sides without losing the anchor',async()=>{
  const p=historyPage();
  await say(p,streak,/Last 21/);
  const t=await say(p,'compare 3 bars before and after candle ten',/Candle 10 of 21/);
  assert.match(t,/Before .*Candles 7 to 9.*net \+3/);
  assert.match(t,/After .*Candles 11 to 13/);
  await say(p,'use two bars instead',/2 completed candles on each side/);
  await say(p,'after',/Candle 10 of 21.*2 completed candles after/);
  await say(p,'before',/Candles 8 to 9 before candle 10/);
  await say(p,'mark that window',/Preview.*8, 9, 10/);
  assert.equal(p.layers.length,0);
  await say(p,'approve drawing',/Added a temporary overlay/);
  assert.equal(p.layers.length,1);
  await say(p,'undo Saturn drawing',/removed|undid/i);
  assert.equal(p.layers.length,0);
});

test('oversized window can recover at the boundary, without future data',async()=>{
  const p=historyPage();
  await say(p,streak,/Last 21/);
  await say(p,'compare five candles before and after candle twenty',/1 to 1 completed candles/,false);
  await say(p,'use the available window',/1 completed candle on each side/);
  await say(p,'what happened after candle 21',/0 later completed candles/,false);
  await say(p,'before',/completed candles before/);
});

test('matching remembers the selected rank after invalid navigation and preserves valid thresholds',async()=>{
  const p=historyPage();
  const t=await say(p,'find similar candles',/Candle 21 of 21/);
  assert.deepEqual(ranked(t),[1,7]);
  await say(p,'explain match two',/Earlier candle 7 and selected candle 21/);
  await say(p,'next match',/Choose a match from 1 to 2/,false);
  await say(p,'compare their wicks',/Lower wick was 3 on candle 7 and 2 on candle 21/);
  await say(p,'did both pass the demand check',/Candle 7.*Demand[\s\S]*Candle 21.*Demand/);
  await say(p,'require 100 percent',/1 separate match\./);
  await say(p,'require 70 percent',/previous filter is unchanged/,false);
  assert.deepEqual(ranked(await say(p,'list matches',/Overall score filter 100/)),[1]);
  assert.deepEqual(ranked(await say(p,'reset threshold',/2 separate matches/)),[1,7]);
});

test('outcomes and exclusions use distinct historical windows before the reference',async()=>{
  const p=historyPage();
  await say(p,streak,/Last 21/);
  const matches=ranked(await say(p,shape,/shape/));
  assert.deepEqual(matches,[18,15,13,11,8,5,3]);
  const bars=p.bars.slice(-22,-1);
  const moves=matches.map(i=>bars[i].close-bars[i-1].close);
  const counts=[1,-1,0].map(d=>moves.filter(x=>Math.sign(x)===d).length);
  const out=await say(p,'what happened next',/7 nonoverlapping historical matches/);
  assert.deepEqual(out.match(/(\d+) finished higher, (\d+) lower and (\d+) unchanged/).slice(1).map(Number),counts);
  await say(p,'show excluded matches',/overlaps the window/);
  await say(p,'compare matching methods',/All three methods shared 7 of 7/);
  await say(p,'mark shared matches',/Preview.*3, 5, 8, 11, 13, 15, 18/);
  assert.equal(p.layers.length,0);
});

test('horizons use identical matches at each step and preview only sign flips',async()=>{
  const p=historyPage();
  await say(p,streak,/Last 21/);
  await say(p,shape,/shape/);
  const text=await say(p,'compare horizons through five bars',/same 3 earlier matches across 5 later closes/);
  const bars=p.bars.slice(-22,-1);
  const ids=Array.from(text.matchAll(/^Candle (\d+) \(close/gm),m=>Number(m[1]));
  assert.equal(ids.length,3);
  assert.ok(ids.every(i=>i+5<20));
  assert.ok(ids.every((v,k)=>ids.slice(k+1).every(w=>Math.abs(v-w)>5)));
  const paths=ids.map(i=>bars.slice(i,i+5).map(b=>Math.sign(b.close-bars[i-1].close)));
  for(let k=0;k<5;k++){
    const [up,down,flat]=[1,-1,0].map(d=>paths.filter(path=>path[k]===d).length);
    const line=text.split('\n').find(row=>row.startsWith('After '+(k+1)+' '));
    assert.ok(line?.includes(up+' above, '+down+' below and '+flat+' level'),line);
  }
  assert.deepEqual(ids.filter((_,k)=>paths[k].includes(1)&&paths[k].includes(-1)),[2]);
  await say(p,'mark reversing matches',/Preview.*candles 2 of 21/);
});

test('influence and exclusion preserve the original list and guard unrelated previews',async()=>{
  const p=historyPage();
  await say(p,streak,/Last 21/);
  await say(p,shape,/shape/);
  await say(p,'compare horizons through three bars',/3 earlier matches/);
  await say(p,'check influence',/mean unchanged/);
  await say(p,'mark reversing matches',/Run the comparison again/,false);
  await say(p,'leave out match two',/Leaving out candle 11.*No replacement was added/);
  await say(p,'mark remaining matches',/Preview.*candles 5, 15 of 21/);
  assert.deepEqual(ranked(await say(p,'list matches',/3 separate matches/)),[15,11,5]);
  await say(p,'approve drawing',/expired|changed/i,false);
  assert.equal(p.layers.length,0);
});

test('direct analyses support empty groups and reject stale completed histories',async()=>{
  const p=historyPage();
  await say(p,'compare match horizons for the latest candle',/same 2 earlier matches across 3 later closes/);
  await say(p,'find matches for candle 3',/No qualifying combined match/);
  await say(p,'compare methods',/None of the three methods/);
  await say(p,'check influence',/No historical matches/);
  await say(p,'compare horizons',/at least one earlier match/);
  await say(p,'mark reversing matches',/no matching candles/,false);
  p.bars.at(-2).high++;
  await say(p,'list matches',/changed|fresh review/i,false);
});
