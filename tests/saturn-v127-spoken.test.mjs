import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const cmd="On NAS100 one hour, mark yesterday’s high and low, draw the latest demand zone, add EMA 20/50 and highlight crosses only when RSI 14 is above 50";
const approve='approve drawing';
function page(){
 const prices=Array.from({length:120},(_,i)=>100+Math.round(9*Math.sin(i/6)));
 const bars=[...prices,999].map((close,i)=>({time:Date.UTC(2026,1,1)/1000+i*3600,open:close,close,high:close+1,low:close-1}));
 bars[109].low=78;bars[115].high=125;
 bars[110].close=108;bars[110].high=109;
 bars[116].close=89;bars[116].low=88;
 const layers=[],state={market:'nas100',frame:'1h',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 chart:{timeScale:()=>({timeToCoordinate:t=>(t-bars[0].time)/3600})},
 series:{priceToCoordinate:p=>200-p,attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>{const steps=plan(q);assert.ok(steps,q);return tasks.run(steps,env)};
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text};
 return {bars,layers,state,cx,env,plan,ask,ok};
}
function data(day='2026-03-10',offset=0){
 const p=page();p.state.frame='30m';p.cx.TZ=offset;
 const live=Date.parse(day+'T21:00:00Z')/1000+offset;
 p.bars.forEach((b,i)=>b.time=live-(120-i)*1800);
 for(let i=121;i<300;i++)p.bars.unshift({time:live-i*1800,open:100,close:100,high:101,low:99});
 return p;
}

const levels='mark the previous Nasdaq session high and low',box='draw a box around the previous regular session';

import {talk35} from './helpers/talk.mjs';
const request='On Nasdaq one hundred, thirty minutes, mark the previous session high and low';
const compound=request+', draw the latest demand zone, add E M A twenty and E M A fifty and highlight crosses only when R S I fourteen is above fifty';
const alt=compound.replace('fourteen','fourteen or forty');
const interval=request.replace('thirty minutes','fifteen or thirty minutes');
test('spoken Nasdaq and minutes target a standalone session preview',async()=>{
 const p=data();assert.match(await p.ok(request),/NAS100 30m.*Session high and low/);
});
test('spoken study periods and decimal preserve all numeric slots',async()=>{
 const p=data();assert.match(await p.ok(compound+' point zero five'),/EMA 20 .*EMA 50.*RSI 14 above 50.05.*Nasdaq regular session/s);
});
test('a disputed RSI period can be selected without losing the plan',async()=>{
 const p=data();assert.match((await p.ask(alt)).text,/Which RSI period, 14 or 40/);
 assert.match(await p.ok('what did you hear?'),/ema 20\/50.*rsi 14 or 40/);
 assert.match((await p.ask('fourteen?')).text,/Which RSI period/);
 assert.match((await p.ask('use sixteen')).text,/Which RSI period/);
 assert.match(await p.ok('use forty'),/RSI 40 above 50/);assert.equal(p.layers.length,0);
});
test('a spoken interval question retains the original drawing',async()=>{
 const p=data();assert.match((await p.ask(interval)).text,/Which interval, 15m or 30m/);
 assert.match(await p.ok('thirty minutes'),/NAS100 30m.*Session high and low/);
});
test('spoken threshold response preserves exact decimal',async()=>{
 const p=data();assert.match((await p.ask(compound+' or fifty point five')).text,/Which RSI threshold, 50 or 50.5/);
 assert.match(await p.ok('fifty point five'),/above 50.5/);
});
for(const [what,change] of Object.entries({
 timeout:p=>p.env.now=()=>31000,clock:p=>p.env.now=()=>0,correction:p=>p.bars.at(-60).high++,
 offset:p=>p.cx.TZ=3600,replay:p=>p.cx.replay=()=>true,hidden:p=>p.cx.visible=()=>false,
 panel:p=>p.state.activeChart=1,market:p=>p.state.market='xau',interval:p=>p.state.frame='15m'
}))test('no spoken choice after '+what,async()=>{
 const p=data();await p.ask(alt);const plan=p.plan('forty');assert.ok(plan);change(p);
 assert.equal((await tasks.run(plan,p.env)).ok,false);assert.equal(p.layers.length,0);
});
test('mixed approvals are never incorporated into spoken choices',async()=>{
 const p=data();assert.equal((await p.ask(alt+' then approve drawing')).ok,false);assert.equal(p.layers.length,0);
});
test('cancelled decision cannot be replayed',async()=>{
 const p=data();await p.ask(alt);const plan=p.plan('use the second one');await p.ok('cancel number choice');
 assert.equal((await tasks.run(plan,p.env)).ok,false);assert.equal(p.layers.length,0);
});
test('a choice cannot replace a newer decision',async()=>{
 const p=data();await p.ask(alt);const plan=p.plan('use forty');await p.ask(interval);
 assert.equal((await tasks.run(plan,p.env)).ok,false);assert.match(await p.ok('thirty minutes'),/NAS100 30m/);
});
test('Talk forwards an ambiguous request and offers the correct follow-up',async t=>{
 const p=data();const answers=[];
 const live=await talk35(false,{speechChart:()=>p.state,chartState:()=>p.state,ask:async q=>{
  const r=await p.ask(q);answers.push(r.text);return r.text;
 }});
 t.after(()=>live.live.dispose());
 const said=await live.voice(alt);assert.match(said,/14 or 40|fourteen or forty/i);
 await live.voice('use fourteen');assert.match(answers.at(-1),/RSI 14 above 50/);assert.equal(p.layers.length,0);
});

for(const [part,replace,label,answer,result] of [
 ['twenty','twenty or thirty','first EMA','use the second one',/EMA 30 .*EMA 50/],
 ['fifty and highlight','fifty or sixty and highlight','second EMA','sixty',/EMA 20 .*EMA 60/]
])test('resolve '+label+' independently',async()=>{
 const p=data();assert.ok((await p.ask(compound.replace(part,replace))).text.includes('Which '+label));
 assert.match(await p.ok(answer),result);
});
test('a different field cannot resolve a number choice',async()=>{
 const p=data();await p.ask(alt);assert.match((await p.ask('EMA forty')).text,/Which RSI period/);
 assert.match(await p.ok('use RSI fourteen'),/RSI 14/);
});
test('a corrected spoken period and threshold are read back explicitly',async()=>{
 const p=data();
 const corrected=compound.replace('fourteen','forty, sorry, fourteen').replace('above fifty','above forty, I meant fifty');
 assert.match(await p.ok(corrected),/RSI 14 above 50/);assert.equal(p.layers.length,0);
});
test('a question remains read only after the interval answer',async()=>{
 const p=data();await p.ask(interval+'?');assert.match(await p.ok('thirty minutes'),/No change made/);
 assert.equal((await p.ask(approve)).ok,false);
});
test('an RSI choice and a separate threshold can be resolved in sequence',async()=>{
 const p=data();assert.match((await p.ask(alt+' or sixty')).text,/Which RSI period/);
 assert.match((await p.ask('fourteen')).text,/Which RSI threshold, 50 or 60/);
 assert.match(await p.ok('use threshold sixty'),/RSI 14 above 60/);
});

test('Talk speaks the selected numbers and leaves lengthy timestamps in chat',async t=>{
 const p=data(),answers=[];
 const live=await talk35(false,{speechChart:()=>p.state,chartState:()=>p.state,receipt:async q=>{
  const result=await p.ask(q);answers.push(result);return result;
 }});
 t.after(()=>live.live.dispose());
 const preview=await live.voice(compound),r=answers.at(-1);
 assert.match(preview,/E M A 20 and 50, R S I 14 above 50/);
 assert.match(preview,/Waiting for approval/);
 assert.ok(preview.length<r.text.length/2);
 assert.match(r.text,/Nasdaq regular session/);
 assert.equal(tasks.dueSpeechLead({...r},r.text),null);
 assert.equal(tasks.dueSpeechLead(r,r.text+' changed'),null);
 assert.equal(p.layers.length,0);
 const spoken=await live.voice('approve drawing');
 assert.match(spoken,/I added the levels/);assert.equal(p.layers.length,1);
});
test('session speech reads exact decimal prices and gives a short, grounded follow-up',async()=>{
 const p=data();
 const b=p.bars.at(-60);b.high=132.125;b.low=76.25;
 const preview=await p.ask(request),short=tasks.dueSpeechLead(preview,preview.text);
 assert.match(short,/High 132.125, low 76.25.*Waiting for approval/);
 const report=await p.ask('what happened after the session?');
 assert.match(tasks.dueSpeechLead(report,report.text),/above the high.*below the low.*Last close/);
 const receipt=await p.ask(approve);assert.match(tasks.dueSpeechLead(receipt,receipt.text),/I drew the Nasdaq session high and low on panel 2/);
});
test('a no-match spoken preview offers recovery without claiming any marker',async()=>{
 const p=data();const r=await p.ask(compound.replace('above fifty','above one hundred'));
 assert.match(tasks.dueSpeechLead(r,r.text),/No matches.*preview without markers/);
 const next=await p.ask('preview without markers');assert.match(tasks.dueSpeechLead(next,next.text),/No signal markers.*Waiting for approval/);
 assert.equal(p.layers.length,0);
});

test('early-close voice readback identifies the whole session date and waits for approval',async()=>{
 const p=data('2026-11-30'),result=await p.ask(box);
 assert.match(tasks.dueSpeechLead(result,result.text),/November 27, 2026, early close.*Waiting for approval/);
 assert.equal(p.layers.length,0);
});
test('a calendar follow-up keeps the gap warning when spoken',async()=>{
 const p=data();p.bars.splice(-8,2);await p.ok(levels);
 const r=await p.ask('what happened after the session?');
 assert.match(tasks.dueSpeechLead(r,r.text),/There are gaps/);
});
test('uncertain interval cannot smuggle an unrelated action into a later answer',async()=>{
 const p=data();assert.equal((await p.ask(interval+' then buy')).ok,false);
 assert.equal(p.layers.length,0);
});
