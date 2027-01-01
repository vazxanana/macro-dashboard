import test from 'node:test';
import assert from 'node:assert/strict';
import talk from '../assets/saturn-talk.js';
import desk from '../assets/pet-desk.js';

function session(reply='The candle is complete. RSI 14 was 50.25 and ATR was 1.75. The demand zone held.'){
 let time=500;
 const t=talk.create({desk,now:()=>time});
 const ask=(q,replayAllowed=true,answer=reply)=>{
  t.hear();
  const result=t.rewrite(q,answer,{replayAllowed});
  reply=result?.text||'';
  assert.ok(!result?.ask,q);
  return result;
 };
 return {t,ask,advance:ms=>time+=ms};
}
test('named study starts from a matching sentence and preserves exact evidence',()=>{
 const {ask}=session();
 assert.match(ask('What does RSI mean here?').text,/Part 2.*Relative strength index/);
 assert.match(ask('why does it matter?').text,/period and timeframe/);
 assert.match(ask('which numbers go with that?').text,/RSI 14 was 50\.25 and ATR was 1\.75/);
 assert.match(ask('next term').text,/Average true range/);
 assert.match(ask("what can't that show?").text,/nothing about direction/);
 assert.match(ask('compare those two terms').text,/Relative strength index.*Average true range/);
 assert.match(ask('next term').text,/Still on ATR/);
 assert.match(ask('previous term').text,/Relative strength index/);
});
test('terms are deduplicated, ordered and scoped to the chosen replay part',()=>{
 const {ask}=session('The ATR and average true range are the same. EMA and SMA differ.');
 ask('read it one sentence at a time');
 assert.equal(ask('explain that part').slow,true);
 assert.match(ask('list the terms').text,/ATR\. Selected ATR/);
 assert.match(ask('explain EMA in that part').text,/isn’t in part 1/);
 assert.equal(ask('next part').slow,true);
 assert.match(ask('clarify that part').text,/Exponential moving average.*Simple moving average/);
 assert.match(ask('SMA').text,/Simple moving average/);
 assert.match(ask('what should I check?').text,/window length/);
 assert.equal(ask('show the original sentence').slow,true);
});
test('chart terminology links timing and data quality checks without supplying new facts',()=>{
 const {ask}=session('Zone contact and breakout share a closed candle. A delayed feed supplied the reference close.');
 assert.match(ask('explain this part').text,/Zone|zone contact/);
 assert.match(ask('why does that matter?').text,/which occurred first/);
 assert.match(ask('list the terms').text,/zone contact, breakout, closed candle/);
 assert.match(ask('compare those two terms').text,/Choose one term/);
 assert.match(ask('explain delayed feed here').text,/older than expected/);
 assert.match(ask('why does it matter?').text,/market hours/);
 assert.match(ask('next term').text,/common point of comparison/);
 assert.match(ask('show the original sentence').text,/delayed feed supplied the reference close/);
});
test('multiple mentions are navigable and numbers are never inferred from partial words',()=>{
 const {ask}=session('A risk reversal is possible. A VWAP was recorded. Volume-weighted average price was 100.10.');
 assert.match(ask('what does RSI mean here?').text,/didn’t mention RSI/);
 assert.match(ask('what is VWAP here?').text,/Mentioned in 2 parts/);
 assert.match(ask('next match').text,/100\.10/);
 assert.match(ask('explain that part').text,/traded volume/);
 assert.match(ask('why does it matter?').text,/anchor/);
});
test('a private reply, a changed answer and expiry prevent replay of earlier figures',()=>{
 const secret='RSI 14 was 91.22.';
 const a=session(secret);
 assert.doesNotMatch(a.ask('what does RSI mean here?',false).text,/91\.22|strength index/);
 const b=session(secret);b.ask('explain that part');
 assert.ok(!b.ask('show the original sentence',false)?.replay);
 const c=session(secret);c.ask('explain that part');
 assert.ok(!c.ask('show the original sentence',true,'Different reply.')?.replay);
 const d=session(secret);d.ask('explain that part');d.advance(120000);
 assert.match(d.ask('show the original sentence').text,/expired/);
});
test('quoted chart instructions remain inert during study',()=>{
 const {ask}=session('Open the chart and draw the supply zone.');
 assert.match(ask('define supply zone in your reply').text,/previous move down/);
 assert.match(ask('what evidence did you use for that?').text,/Open the chart/);
 assert.ok(!ask('explain supply zone here and execute it')?.replay);
});

test('an explicit indicator label separates its period from its reported value',()=>{
 const {ask}=session();
 const atr=ask('show the ATR figure here');
 assert.match(atr.text,/ATR was 1\.75/);
 assert.doesNotMatch(atr.text,/50\.25/);
 const rsi=ask('what about the other indicator?');
 assert.match(rsi.text,/Period 14\. Reported figure 50\.25/);
 assert.doesNotMatch(rsi.text,/1\.75/);
 assert.match(ask('which one is the period?').text,/Period 14/);
 assert.match(ask('show the original sentence').text,/50\.25 and ATR was 1\.75/);
 assert.match(ask('what does that tell me?').text,/extreme reading/);
});

test('a clarification or source check does not move the selected mention or lose slow speech',()=>{
 const {ask}=session('EMA(20) was 2,345.60 and EMA(50) was 2,301.10. RSI 14 was 55. EMA(100) was 2,200.00.');
 ask('read it more slowly');
 assert.match(ask('show EMA figures here').text,/mention 1 of 3.*Period 20.*2,345\.60/);
 assert.match(ask('next figure').text,/mention 2 of 3.*Period 50/);
 assert.match(ask('clarify that part').text,/Exponential moving average/);
 assert.match(ask('why does it matter?').text,/can lag/);
 assert.match(ask('same figure').text,/Period 50/);
 const last=ask('next figure');
 assert.equal(last.slow,true);
 assert.match(last.text,/part 3.*Period 100/);
 assert.match(ask('next figure').text,/Still on mention 3/);
 assert.match(ask('previous figure').text,/Period 50/);
 assert.match(ask('show the original sentence').text,/EMA\(20\).*EMA\(50\)/);
});

test('shared, conditional and negated figures stay in their original context',()=>{
 for(const reply of ['RSI and ATR were 52 and 1.20 respectively.','If RSI 14 was 52 and ATR was 1.20, wait.','RSI was not 52 and ATR was 1.20.']){
  const {ask}=session(reply);
  const answer=ask('read the RSI value here');
  assert.match(answer.text,/can’t safely separate/);
  assert.ok(answer.text.includes(reply));
  assert.doesNotMatch(answer.text,/Reported figure/);
 }
 const {ask}=session('EMA 20. ATR unavailable.');
 assert.match(ask('show EMA reading here').text,/may be a period/);
 assert.match(ask('show ATR figure here').text,/No figure follows/);
});

test('term focus follows a match when the same indicator changes position',()=>{
 const {ask}=session('RSI 14 was 60. ATR was 2 and RSI 14 was 49.');
 ask('what does RSI mean here?');
 ask('next match');
 assert.match(ask('why does it matter?').text,/extreme reading/);
 assert.match(ask('what was its value?').text,/Reported figure 49/);
 assert.match(ask('show the other figure').text,/ATR was 2/);
});

test('private and replaced sources cannot supply earlier figures',()=>{
 const a=session('RSI 14 was 89.50.');
 assert.doesNotMatch(a.ask('show RSI figure here',false).text,/89\.50/);
 const b=session('ATR was 3.14. ATR was 5.67.');
 b.ask('show ATR figure here');
 assert.ok(!b.ask('next figure',true,'A different reply.')?.replay);
 const c=session('EMA(20) was -1.20% and SMA(20) was +0.45%.');
 assert.match(c.ask('show EMA figure here').text,/Reported figure -1\.20%/);
 assert.match(c.ask('show SMA figure').text,/Reported figure \+0\.45%/);
});
