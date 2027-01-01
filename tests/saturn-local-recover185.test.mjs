import test from 'node:test';
import assert from 'node:assert/strict';
import R from '../assets/saturn-recover.js';
import desk from '../assets/pet-desk.js';

function fixture(request='show a trade opportunity',reason){
 let time=1000;
 const talk=R.create({desk,now:()=>time});
 talk.hear();
 let first;
 if(reason){
  talk.did(request,'do');
  talk.outcome(false,reason);
 }else first=talk.unsupported(request,false,true);
 const ask=q=>{
  talk.hear();
  const response=talk.rewrite(q,'');
  assert.equal(response?.ask,undefined,q);
  return response?.text||'';
 };
 return {first,ask,talk,advance:ms=>time+=ms};
}
test('a rejected analysis request is not a negative setup verdict',()=>{
 const {ask,first}=fixture('analyse this chart');
 assert.match(first,/On X Charts.*scan this chart/);
 assert.match(ask('does that mean no setup?'),/didn’t confirm a chart scan/);
 assert.match(ask('it said not executed: note'),/can’t confirm a note was saved/);
 assert.match(ask('how can I ask for a fresh scan?'),/check for a trade setup.*haven’t run/);
 assert.match(ask('retry'),/haven’t repeated anything/);
});
test('separate missing replies, completed findings and missing drawings',()=>{
 const {ask}=fixture();
 assert.match(ask('no scan result'),/missing reply/);
 assert.match(ask('no clear setup?'),/unchanged/);
 assert.match(ask('what did I report?'),/You reported no scan result/);
 assert.match(ask('it said no clear setup'),/You reported no clear setup.*completed candle/);
 assert.match(ask('only text'),/drawing visibility/);
 assert.match(ask('undo my scan report?'),/Nothing changed/);
 assert.match(ask('what now?'),/analysis without drawings/);
 assert.match(ask('undo my scan report'),/You reported no clear setup/);
});
test('explain only the broad cause present in a failed scan report',()=>{
 for(const [reason,expected] of [
  ['No chart was switched or scanned.',/no chart was switched or scanned/],
  ['The selected chart changed or is unavailable.',/selected chart changed/],
  ['The chart is hidden.',/visible chart/],
  ['The chart clock cannot be verified.',/candle history/],
  ['Unexpected failure',/enough evidence/]
 ]){
  const {ask}=fixture('scan this chart',reason+' private details');
  const result=ask('did the scan run?');
  assert.match(result,expected);
  assert.doesNotMatch(result,/private details/);
  assert.match(ask('wrong timeframe'),/verify its market/);
  assert.match(ask('no candles'),/forming candle/);
 }
});
test('reports have the original two-minute limit and lose context on interruption',()=>{
 for(const reason of [undefined,'The chart is hidden.']){
  const f=fixture('chart analysis',reason);
  f.advance(119999);
  assert.match(f.ask('only text'),/drawing visibility/);
  f.advance(1);
  assert.match(f.ask('undo scan report'),/expired/);
  f.advance(-10);
  assert.match(f.ask('review my scan report'),/expired/);
  f.talk.reset();
  assert.doesNotMatch(f.ask('only text'),/drawing visibility/);
 }
});
test('order requests and private notes never create scan reports',()=>{
 for(const q of ['save a note about a trade opportunity','analyse this chart and place a trade']){
  const {first,ask}=fixture(q);
  assert.doesNotMatch(first,/scan this chart/);
  assert.doesNotMatch(ask('only text'),/drawing visibility/);
 }
});
test('guided comparison keeps the original report apart from user observations',()=>{
 const {ask}=fixture('scan this chart','The selected chart changed or is unavailable.');
 assert.match(ask('it said no clear setup'),/help me check this scan/);
 assert.match(ask('I see a setup'),/Original report.*selected chart changed.*You reported no clear setup.*symbol/s);
 assert.match(ask('same'),/market — same.*panel number/s);
 assert.match(ask('same panel'),/interval printed/);
 assert.match(ask('different'),/timeframe — different.*First difference.*replay cursor/s);
 assert.match(ask('not shown'),/replay position — unknown.*timestamp/s);
 assert.match(ask('same'),/Still unknown.*replay position/);
 assert.match(ask('actually the interval is correct'),/timeframe — same.*replay position — unknown/s);
 assert.match(ask('replay position is the same'),/All five match by your account.*cannot confirm a setup/);
});
test('questions leave evidence intact and undo affects only the last correction',()=>{
 const {ask}=fixture();
 ask('the scan does not match my chart');
 ask('wrong panel');
 ask('same market');
 assert.match(ask('the panel is correct?'),/Nothing changed/);
 assert.match(ask('show scan comparison'),/market — same.*panel — different/);
 ask('actually, correct panel');
 assert.match(ask('undo my scan correction?'),/Nothing changed/);
 assert.match(ask('show my scan evidence'),/panel — same/);
 assert.match(ask('undo scan comparison'),/market — same.*panel — different/);
 assert.match(ask('clear scan comparison'),/Cleared/);
 assert.doesNotMatch(ask('show scan comparison'),/panel — different/);
});
test('missing replies stay unknown and comparison cannot extend the deadline',()=>{
 const {ask,advance}=fixture();
 ask('no scan result');
 assert.match(ask('help me check this scan'),/instead of guessing/);
 advance(119999);
 assert.match(ask('unknown'),/market — unknown/);
 advance(1);
 assert.match(ask('same'),/expired/);
 advance(-20);
 assert.match(ask('show scan comparison'),/expired/);
});
test('the chart task owns explicit scan retries while a comparison is open',()=>{
 for(const retry of ['retry the original scan','retry the setup scan']){
  const {ask}=fixture();
  ask('help me check this scan');
  assert.equal(ask(retry),'');
 }
});
