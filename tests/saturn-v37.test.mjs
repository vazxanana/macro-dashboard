import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const approve='Approve route';
function page37(){
 const sets={'xau1h':['EMA 10'],'xag30m':['EMA 20'],'wtico1h':[],'xag1h':['EMA 15'],'xau30m':[],'wtico30m':['EMA 15'],'xau15m':[]};
 const state={ready:true},calls=[],opened=[];
 let now=1000;
 const chart=(market,frame)=>{opened.push(market+frame);Object.assign(state,{market,frame,indicators:sets[market+frame]??=[]});return 'OK'};
 chart('xau','1h');
 const env={now:()=>now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>1,chartState:()=>state,chart,
  desk:s=>{calls.push(s.list);for(const item of s.list)state.indicators.push(item.t+' '+item.n);return 'OK'}};
 const ask=q=>tasks.run(tasks.planContext(q,env)||tasks.plan(q),env);
 return {env,opened,calls,ask,state,sets,chart,time:n=>now=n};
}
function goalVisit37(tie=false){
 const p=page37(),today=Date.UTC(2026,11,27)/86400000;
 const goals=tie?['Private A','Private B']:['Private A'];
 let journal={on:true,goals,personal:{profile:{goalTips:true,recap:true},goals:goals.map((text,i)=>({text,days:[],due:today,chart:{market:i?'xag':'wtico',frame:'1h'}}))}};
 const disk=()=>({getItem:k=>k.endsWith(':owner')?JSON.stringify(journal):null,setItem:(k,s)=>{if(k.endsWith(':owner'))journal=JSON.parse(s)}});
 const brain=tasks.brain('owner',disk,disk,()=>new Date(2026,11,27,12).getTime());
 p.env.chartGoals=brain.chartGoals;
 p.env.goalPreference=brain.goalPreference;
 p.env.updateGoalPreference=brain.updateGoalPreference;
 p.env.goalPattern=brain.goalPattern;
 p.env.goalAccess=brain.goalAccess;
 p.env.nextCharts=brain.nextCharts;
 return {...p,brain,journal:()=>journal};
}
function durationPage37(){
 const p=goalVisit37(true);
 p.journal().personal.goals[0].chart.frame='4h';
 p.journal().personal.goals[1].chart.frame='30m';
 p.state.indicators.push('EMA 12','SMA 20');
 p.sets.wtico4h=['SMA 5'];
 p.sets.xag30m=['SMA 40','EMA 12'];
 return p;
}
function scopePage37(){
 const p=durationPage37(),j=p.journal();
 for(const market of ['eurusd','gbpusd','usdjpy','wtico']){
  const text='Private '+market;
  j.goals.push(text);
  j.personal.goals.push({...j.personal.goals[0],text,chart:{market,frame:market==='wtico'?'4h':'1h'}});
 }
 return p;
}
function groupPage37(){
 const p=scopePage37();
 p.sets.eurusd1h=['EMA 10','EMA 12'];
 p.sets.gbpusd1h=['EMA 10','SMA 20'];
 return p;
}
const solve37='match at least three durations across three due goals',avoid37=' without opening silver and oil';
const verify37='approve route and verify my chart goal';
test('Excluded markets are never visited across survey, budget change, approval and verification',async()=>{
 const p=groupPage37();
 const r=await p.ask(solve37+' with up to four additions'+avoid37);
 assert.equal(r.ok,false);assert.match(r.text,/Excluded from visits, Silver/);
 assert.equal(p.calls.length,0);
 const preview=await p.ask('raise the limit to five additions');
 assert.match(preview.text,/5 additions total/);
 const done=await p.ask(verify37);
 assert.match(done.text,/Both minimums are met/);
 assert.equal(p.calls.flat().length,5);
 assert.equal(p.opened.some(s=>/^(xag|wtico)/.test(s)),false);
});
test('Exclusions survive a navigation interruption and a new capacity constraint',async()=>{
 const p=groupPage37();
 p.env.chart=(m,f)=>{if(m==='gbpusd'){p.env.chart=p.chart;throw Error()}return p.chart(m,f)};
 await p.ask(solve37+' leaving eight slots free'+avoid37);
 const resumed=await p.ask('resume due comparison');
 assert.match(resumed.text,/5 additions total/);
 assert.match((await p.ask(verify37)).text,/Verified at least 8 free/);
 assert.equal(p.opened.some(s=>/^(xag|wtico)/.test(s)),false);
});
test('Excluding the source or leaving too few linked goals fails before navigation',async()=>{
 const p=groupPage37();
 for(const suffix of [' without opening gold',avoid37+' and EURUSD']){
  assert.equal((await p.ask(solve37+suffix)).ok,false);
  assert.equal(p.opened.length,1);
 }
});
test('Required markets survive a budget revision even when another group is cheaper',async()=>{
 const p=groupPage37();
 const r=await p.ask(solve37+' with up to four additions including USDJPY without opening oil');
 assert.equal(r.ok,false);
 assert.match(r.text,/Required destinations include USD\/JPY.*at least 5 additions/);
 assert.equal(p.calls.length,0);
 assert.match((await p.ask('raise the limit to five additions')).text,/5 additions total/);
 assert.match((await p.ask(verify37)).text,/Both minimums are met/);
 assert.equal(p.sets.usdjpy1h.length,3);
 assert.equal(p.opened.some(s=>s.startsWith('wtico')),false);
});
test('Space optimization cannot substitute a different chart for required silver',async()=>{
 const p=groupPage37();
 const result=await p.ask(solve37+' leaving as many slots free as possible including silver and EURUSD without opening oil');
 assert.match(result.text,/Maximum free slots per destination within budget, 7/);
 assert.match((await p.ask(verify37)).text,/Verified at least 7 free/);
 assert.equal(p.sets.xag30m.length,4);
 assert.equal(p.sets.eurusd1h.length,3);
});
test('Market contradictions and missing goal destinations stop before visiting any chart',async()=>{
 const p=groupPage37();
 assert.match((await p.ask(solve37+' including silver without opening silver')).text,/Both required and excluded, Silver/);
 assert.match((await p.ask(solve37+' including gold')).text,/No eligible due chart for Gold/);
 assert.equal(p.opened.length,1);
 assert.equal(p.calls.length,0);
});
const conflict37=solve37+' leaving seven slots free including silver and EURUSD without opening silver and oil';
test('One missing market decision preserves all other constraints and still requires approval',async()=>{
 const p=groupPage37();
 const r=await p.ask(conflict37);
 assert.match(r.text,/include silver after all/);
 assert.match(tasks.dueSpeechLead(r,r.text),/include or exclude Silver/);
 assert.equal(p.opened.length,1);
 const preview=await p.ask('include silver after all');
 assert.match(preview.text,/Required destinations include Silver, EUR\/USD.*Keeping 7 indicator slots/);
 assert.equal(p.calls.length,0);
 assert.match((await p.ask(verify37)).text,/Both minimums are met/);
 assert.ok(!p.opened.includes('wtico4h'));
});
test('Several unresolved markets require separate choices before the first visit',async()=>{
 const p=groupPage37();
 await p.ask(solve37+' including silver and oil without opening silver and oil');
 assert.match((await p.ask('keep silver excluded')).text,/keep oil excluded/);
 assert.equal(p.opened.length,1);
 assert.match((await p.ask('keep oil excluded')).text,/5 additions total/);
 assert.match((await p.ask(verify37)).text,/Both minimums are met/);
 assert.ok(!p.opened.some(s=>/^(xag|wtico)/.test(s)));
});
test('A market clarification cannot be replayed on another setup or after expiry',async()=>{
 for(const change of [p=>p.time(31000),p=>p.state.indicators.push('EMA 40'),p=>p.journal().on=false]){
  const p=groupPage37();await p.ask(conflict37);change(p);
  assert.equal((await p.ask('include silver after all')).ok,false);
  assert.equal(p.opened.length,1);
 }
});
test('Global learning controls clear page-level space learning and disable further offers',async()=>{
 for(const q of ['forget all learning','forget habits','pause learning','stop learning']){
  const p=groupPage37();await p.ask('learn my chart space choices');
  assert.equal((await p.ask('suggest my usual chart goals')).ok,true);
  tasks.planContext(q,p.env);
  assert.equal((await p.ask('suggest my usual chart goals')).ok,false);
 }
});
const unavailable37=solve37+' leaving seven slots free including gold and EURUSD without opening oil';
test('Missing market replacement keeps the remaining requirements and checks live charts only after selection',async()=>{
 const p=groupPage37(),r=await p.ask(unavailable37);
 assert.match(r.text,/Possible replacements for Gold.*Silver 30m/);
 assert.doesNotMatch(r.text,/WTI oil|EUR\/USD|Private/);
 assert.equal(p.opened.length,1);
 const preview=await p.ask('replace gold with silver');
 assert.match(preview.text,/Required destinations include Silver, EUR\/USD.*Keeping 7 indicator slots/);
 assert.equal(p.calls.length,0);
 assert.match((await p.ask(verify37)).text,/Both minimums are met/);
 assert.equal(p.opened.some(s=>s.startsWith('wtico')),false);
});
test('Unlisted, expired and unauthorized replacements never navigate',async()=>{
 for(const change of [p=>p.time(32000),p=>p.journal().on=false,p=>p.state.indicators.push('EMA 45'),()=>null]){
  const p=groupPage37();await p.ask(unavailable37);
  const invalid=change(p)===null?'oil':'silver';
  assert.equal((await p.ask('replace gold with '+invalid)).ok,false);
  assert.equal(p.opened.length,1);
 }
});
const compare37='compare replacement charts';
test('Compare actual alternatives and reuse the observations to preview the selected destination',async()=>{
 const p=groupPage37();
 await p.ask(unavailable37);
 const menu=await p.ask(compare37);
 assert.match(menu.text,/Silver, 4 additions/);
 assert.match(menu.text,/USD\/JPY, 5 additions/);
 const n=p.opened.length;
 const preview=await p.ask('preview replacement three');
 assert.match(preview.text,/Required destinations include USD\/JPY, EUR\/USD/);
 assert.equal(p.opened.length,n);assert.equal(p.calls.length,0);
 assert.match((await p.ask(verify37)).text,/Verified at least 7 free/);
 assert.equal(p.calls.flat().length,5);
 assert.equal(p.opened.some(s=>s.startsWith('wtico')),false);
});
test('Comparison filters an overfull candidate and expires before selection',async()=>{
 const p=groupPage37();
 p.sets.xag30m.push('EMA 101','EMA 102','EMA 103');
 await p.ask(unavailable37);
 const menu=await p.ask(compare37);
 assert.doesNotMatch(menu.text,/Silver/);
 assert.match(menu.text,/USD\/JPY/);
 p.time(32000);
 assert.equal((await p.ask('preview replacement one')).ok,false);
 assert.equal(p.calls.length,0);
});
const joint37=solve37+' with up to four additions leaving seven slots free including gold, AUDUSD and EURUSD without opening oil';
test('Joint substitutions meet one shared edit budget and retain the other required market',async()=>{
 const p=groupPage37();
 await p.ask(joint37);
 const report=await p.ask(compare37);
 assert.match(report.text,/Joint replacements.*4 additions/);
 assert.doesNotMatch(report.text,/Option 2|USD\/JPY/);
 const visits=p.opened.length;
 const preview=await p.ask('preview replacement one');
 assert.match(preview.text,/4 additions total/);
 assert.equal(p.opened.length,visits);
 assert.equal(p.calls.length,0);
 assert.match((await p.ask(verify37)).text,/Verified at least 7 free/);
 assert.equal(p.calls.flat().length,4);
 assert.equal(p.sets.eurusd1h.length,3);
 assert.equal(p.opened.includes('wtico4h'),false);
});
test('No pair is offered when individual candidates would together exceed the budget',async()=>{
 const p=groupPage37();await p.ask(joint37.replace('four','three'));
 assert.match((await p.ask(compare37)).text,/No feasible replacement set/);
 assert.equal((await p.ask('preview replacement one')).ok,false);
 assert.equal(p.calls.length,0);
});
test('A fifth substitute can win after live capacity rules out the first four',async()=>{
 const p=groupPage37(),j=p.journal();
 for(const market of ['nas100','uk100']){
  const text='Private '+market;
  j.goals.push(text);
  j.personal.goals.push({...j.personal.goals[0],text,chart:{market,frame:'1h'}});
 }
 for(const m of ['gbpusd','usdjpy','nas100','uk100'])p.sets[m+'1h']=['EMA 31','EMA 32','EMA 33','EMA 34','EMA 35'];
 const before=await p.ask(unavailable37.replace('three due','two due'));
 assert.doesNotMatch(before.text,/Silver/);
 const menu=await p.ask(compare37);
 assert.match(menu.text,/Option 1. Silver, 3 additions/);
 assert.equal(p.calls.length,0);
});
const minimum37='compare with the minimum replacement budget';
test('A blocked joint comparison identifies the least budget increase without silently approving it',async()=>{
 const p=groupPage37();await p.ask(joint37.replace('four','two'));
 const blocked=await p.ask(compare37);
 assert.match(blocked.text,/minimum replacement budget is 4 additions, 2 more/);
 assert.match(tasks.dueSpeechLead(blocked,blocked.text),/4 additions/);
 const n=p.opened.length;
 assert.equal((await p.ask('preview replacement one')).ok,false);
 assert.match((await p.ask(minimum37)).text,/Option 1.*4 additions/);
 assert.equal((await p.ask(approve)).ok,false);
 assert.match((await p.ask('preview replacement one')).text,/4 additions total/);
 assert.equal(p.opened.length,n);
 assert.equal(p.calls.length,0);
 assert.match((await p.ask(verify37)).text,/Verified at least 7 free/);
});
test('Lowering the comparison budget removes unaffordable options and preserves expiry',async()=>{
 const p=groupPage37();await p.ask(unavailable37);
 assert.match((await p.ask(compare37)).text,/USD\/JPY/);
 const n=p.opened.length;
 p.time(30000);
 assert.doesNotMatch((await p.ask('compare replacements with up to four additions')).text,/USD\/JPY/);
 assert.equal((await p.ask('preview replacement three')).ok,false);
 p.time(31000);
 assert.equal((await p.ask('compare replacements with up to five additions')).ok,false);
 assert.equal((await p.ask('preview replacement one')).ok,false);
 assert.equal(p.opened.length,n);assert.equal(p.calls.length,0);
});
const skip37='replan without the unreachable market';
function failVisit37(market){
 const p=groupPage37(),failed=[];
 p.env.chart=(m,f)=>{if(m===market){failed.push(m);throw Error('unreachable')}return p.chart(m,f)};
 return {...p,failed};
}
test('Replanning around an inaccessible destination retains observations and every other constraint',async()=>{
 const p=failVisit37('gbpusd');
 const paused=await p.ask(solve37+' with up to six additions leaving seven slots free including silver without opening oil');
 assert.match(paused.text,/replan without the unreachable market/);
 const preview=await p.ask(skip37);
 assert.match(preview.text,/6 additions total/);
 assert.equal(p.opened.filter(x=>x==='xag30m').length,1);
 assert.equal(p.calls.length,0);
 const done=await p.ask(verify37);
 assert.match(done.text,/Verified at least 7 free/);
 assert.deepEqual(p.failed,['gbpusd']);
 assert.ok(!p.opened.includes('wtico4h'));
});
test('A required destination cannot be skipped and retry remains available',async()=>{
 const p=failVisit37('gbpusd');
 assert.doesNotMatch((await p.ask(solve37+' including GBPUSD')).text,/replan without/);
 assert.equal((await p.ask(skip37)).ok,false);
 p.env.chart=p.chart;
 assert.match((await p.ask('resume due comparison')).text,/4 additions total/);
});
test('Expired pauses and changed charts cannot authorize a new survey',async()=>{
 for(const change of [p=>p.time(31000),p=>p.state.indicators.push('EMA 40'),p=>p.journal().on=false]){
  const p=failVisit37('gbpusd');await p.ask(solve37);change(p);
  const n=p.opened.length;
  assert.equal((await p.ask(skip37)).ok,false);
  assert.equal(p.opened.length,n);
 }
});
const adaptive37=solve37+' with up to six additions leaving seven slots free including silver without opening oil skipping up to one unreachable market';
test('Authorized automatic replanning handles one unavailable market and waits for approval',async()=>{
 const p=failVisit37('gbpusd');
 const preview=await p.ask(adaptive37);
 assert.match(preview.text,/Skipped GBP\/USD.*Used 1 of 1.*6 additions total/);
 assert.equal(p.calls.length,0);
 assert.match((await p.ask(verify37)).text,/Verified at least 7 free/);
 assert.deepEqual(p.failed,['gbpusd']);
 assert.equal(p.opened.includes('wtico4h'),false);
});
test('A required failure or a second failure above the allowance pauses instead of skipping',async()=>{
 const p=failVisit37('xag');
 assert.match((await p.ask(adaptive37)).text,/Due comparison interrupted/);
 assert.equal(p.calls.length,0);
 const q=groupPage37();
 q.env.chart=(m,f)=>{if(['wtico','gbpusd'].includes(m))throw Error();return q.chart(m,f)};
 const paused=await q.ask(solve37+' skipping up to one unreachable market');
 assert.match(paused.text,/Used 1 of 1.*Due comparison interrupted/);
 assert.equal(q.calls.length,0);
 q.env.chart=q.chart;
 assert.match((await q.ask('resume due comparison')).text,/4 additions total/);
});
test('Two authorized skips stay within the initial visit window and preserve prior observations',async()=>{
 const p=groupPage37();
 p.env.chart=(m,f)=>{if(['wtico','gbpusd'].includes(m))throw Error();return p.chart(m,f)};
 assert.match((await p.ask(solve37+' skipping up to two unreachable markets')).text,/Used 2 of 2.*6 additions total/);
 assert.equal(p.opened.filter(x=>x==='xag30m').length,1);
 assert.equal(p.calls.length,0);
 assert.match((await p.ask(verify37)).text,/Both minimums are met/);
});
const first37='stop at the first fit and '+solve37+' with up to four additions leaving seven slots free including silver, EURUSD and GBPUSD';
test('First fit prioritizes mandatory markets and returns without inspecting unnecessary destinations',async()=>{
 const p=groupPage37();
 const plan=await p.ask(first37);
 assert.match(plan.text,/visited 3 of 5 charts.*cheaper plan/);
 assert.deepEqual(p.opened,['xau1h','xag30m','eurusd1h','gbpusd1h','xau1h']);
 assert.equal(p.calls.length,0);
 assert.match((await p.ask(verify37)).text,/Verified at least 7 free/);
 assert.equal(p.calls.flat().length,4);
 assert.ok(!p.opened.some(s=>/^(wtico|usdjpy)/.test(s)));
});
test('First fit resumes a failed source return without expanding the scope',async()=>{
 const p=failVisit37('xau');
 assert.match((await p.ask(first37)).text,/Could not return/);
 p.env.chart=p.chart;
 assert.match((await p.ask('resume due comparison')).text,/visited 3 of 5 charts/);
 assert.equal(p.opened.includes('usdjpy1h'),false);
 assert.match((await p.ask(verify37)).text,/Both minimums are met/);
});
test('A tight budget requires the entire survey when no early group fits',async()=>{
 const p=groupPage37();
 const result=await p.ask(first37.replace('four','two'));
 assert.equal(result.ok,false);
 assert.equal(p.opened.includes('usdjpy1h'),true);
 assert.doesNotMatch(result.text,/unchecked chart/);
 assert.equal(p.calls.length,0);
});
const expand37='check the remaining charts for a cheaper plan';
const quick37='stop at the first fit and '+solve37+' including silver and EURUSD without opening oil';
test('Expand a first fit without repeating observations, then apply only the cheaper plan',async()=>{
 const p=groupPage37();
 p.sets.usdjpy1h=['EMA 10','EMA 12','SMA 20'];
 const initial=await p.ask(quick37);
 assert.match(initial.text,/4 additions total/);
 const n=p.opened.length;
 const r=await p.ask(expand37);
 assert.match(r.text,/minimum fell from 4 to 3/);
 assert.deepEqual(p.opened.slice(n),['usdjpy1h','xau1h']);
 assert.equal(p.calls.length,0);
 assert.match((await p.ask(verify37)).text,/Both minimums are met/);
 assert.equal(p.calls.flat().length,3);
 assert.equal(p.opened.includes('wtico4h'),false);
});
test('Expansion respects the original clock and cannot reuse superseded approval after interruption',async()=>{
 const p=groupPage37();await p.ask(first37);
 p.time(31000);
 assert.equal((await p.ask(expand37)).ok,false);
 assert.equal(p.calls.length,0);
 const q=failVisit37('usdjpy');await q.ask(first37);
 assert.match((await q.ask(expand37)).text,/interrupted/);
 assert.equal((await q.ask(approve)).ok,false);
 q.env.chart=q.chart;
 assert.match((await q.ask('resume due comparison')).text,/minimum remains 4 additions/);
 assert.equal(q.calls.length,0);
});
