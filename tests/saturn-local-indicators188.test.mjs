import test from 'node:test';
import assert from 'node:assert/strict';
import I from '../assets/saturn-indicators.js';

async function draft(t){
 let now=1000;
 const chart={market:'xau',frame:'1h',activeChart:1,ready:true},writes=[];
 const env={now:()=>now,chartState:()=>chart,deskCan:()=>true,desk:async a=>writes.push(a)};
 t.after(()=>assert.deepEqual(writes,[]));
 const ask=async q=>{
  const turn=I.turn(q,env);assert.ok(turn,q);
  return (await turn.run()).text;
 };
 assert.match(await ask('make an indicator of ema 9 and ema 21'),/Script/);
 return {ask,env,chart,advance:ms=>now+=ms};
}
test('one verb can target multiple numbered plots and a missing setting can be supplied later',async t=>{
 const {ask,env}=await draft(t);
 const command='change plot one to 12, plot two to';
 assert.ok(I.ownsComparison(command,env));
 assert.match(await ask(command),/Step 2.*missing plot setting/);
 assert.match(await ask('show pending plot edits'),/Checked · change plot 1 to 12.*Blocked · change plot 2 to/s);
 assert.match(await ask('approve'),/unresolved/);
 assert.ok(I.ownsComparison('use sma thirty',env));
 assert.match(await ask('use sma thirty'),/1\. EMA 12\n2\. SMA 30.*One preview/s);
 await ask('undo');
 assert.match(await ask('list plots'),/1\. EMA 9\n2\. EMA 21/);
});
test('an incomplete first edit can retain the full suffix and collect several missing fields',async t=>{
 const {ask}=await draft(t);
 assert.match(await ask('copy plot 1 with length then set the source of the copy to then color it'),/Step 1.*missing period/);
 assert.match(await ask('what do you need?'),/Step 1 of 3.*2 still unchecked/s);
 assert.match(await ask('twenty one'),/Step 2.*missing source/);
 assert.match(await ask('use open'),/Step 3.*missing colour/);
 assert.match(await ask('use purple'),/3\. EMA 21 of open in purple.*Preview 2 of 2/s);
});
test('finish smoothing without dropping the colour or explanation',async t=>{
 const {ask}=await draft(t);
 await ask('copy plot 2 then smooth it with ema then make it orange and explain each plot');
 assert.match(await ask('show remaining steps'),/Blocked · smooth it with ema.*Unchecked · make it orange/s);
 assert.match(await ask('use period 1'),/2 to 1000/);
 assert.match(await ask('use period five?'),/Approval is separate/);
 assert.match(await ask('use period five'),/EMA 5 of EMA 21 in orange.*One preview.*Inputs/s);
});
test('a destination uses working plot numbers and the copy stays selected after moving',async t=>{
 const {ask}=await draft(t);
 assert.match(await ask('copy plot 2 with length 44 then move it before plot then make it blue'),/Step 2.*destination/);
 assert.match(await ask('use plot 9'),/plot 1 to 3/);
 assert.match(await ask('use plot one'),/1\. EMA 44 in blue\n2\. EMA 9\n3\. EMA 21/);
});
test('targeted period repairs keep independent edits, while expired or switched drafts cannot resume',async t=>{
 const {ask,advance,chart}=await draft(t);
 assert.match(await ask('make plot 1 red and change plot 2 to 1001'),/Step 2/);
 assert.match(await ask('use period 55'),/EMA 9 in red.*EMA 55/s);
 const broken='copy plot 1 then smooth it with ema';
 await ask(broken);advance(119999);
 assert.match(await ask('use period 1'),/2 to 1000/);
 advance(1);
 assert.match(await ask('use period 5'),/expired/);
 await ask(broken);chart.frame='4h';
 assert.match(await ask('use period 5'),/chart changed/);
});
