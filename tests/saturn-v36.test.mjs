import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const initial='Match these studies on silver 30m and oil 1h with up to 1 addition';
const approve='Approve route',save='Save route as routine 1',compare='Compare routine 1 here',preview='Preview routine 1 here';
function page36(){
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
async function routine36(){
 const p=page36();
 for(const q of [initial,approve,save])assert.equal((await p.ask(q)).ok,true,q);
 return p;
}
test('Saved route requires verification and cannot overwrite a slot or cross environments',async()=>{
 const p=page36();await p.ask(initial);assert.equal((await p.ask(save)).ok,false);
 const a=await routine36();assert.equal((await a.ask(save)).ok,false);
 assert.match((await a.ask('Review route routines')).text,/Routine 1.*Silver 30m/);
 assert.equal((await p.ask(preview)).ok,false);a.time(1801000);assert.equal((await a.ask(preview)).ok,false);
});
test('Comparison explains the source swap and derived periods without navigating or editing',async()=>{
 const p=await routine36();p.chart('xag','30m');const n=p.opened.length;
 assert.match((await p.ask(compare)).text,/Adapted route from Silver 30m.*Gold 15m, EMA 40/);
 p.chart('xag','4h');p.state.indicators.push('EMA 10');assert.match((await p.ask(compare)).text,/No compatible/);assert.equal(p.opened.length,n+1);assert.equal(p.calls.length,1);
});
test('Replaying from a new market and interval prices live studies and verifies edits after approval',async()=>{
 const p=await routine36();p.chart('xag','30m');p.state.indicators.splice(0,1,'EMA 15');
 assert.match((await p.ask(preview)).text,/Gold 15m, add EMA 30/);assert.equal(p.calls.length,1);
 assert.match((await p.ask(approve)).text,/Route complete/);assert.deepEqual(p.calls[1],[{t:'ema',n:30}]);
});
test('Forgetting a routine invalidates its pending preview',async()=>{
 const p=await routine36();p.chart('xau','1h');await p.ask(preview);await p.ask('Forget route routine 1');
 assert.equal((await p.ask(approve)).ok,false);assert.equal((await p.ask(preview)).ok,false);
});
const enable='Suggest routines automatically',rank='Which routine fits here?',suggest='Preview suggested routine',home='Open gold one hour';
test('Opted-in chart navigation offers a preview once, with a fresh survey and separate approval',async()=>{
 const p=await routine36();await p.ask(enable);
 assert.match((await p.ask(home)).text,/Routine 1 leads/);assert.doesNotMatch((await p.ask(home)).text,/Routine 1/);
 assert.match((await p.ask(suggest)).text,/Route preview/);assert.equal(p.calls.length,1);
 assert.match((await p.ask(approve)).text,/Route complete/);p.chart('xau','1h');
 assert.match((await p.ask(rank)).text,/0 verified uses/);
});
test('Ranking breaks a tie only after verified manual use, and disabling clears the observation',async()=>{
 const p=await routine36();await p.ask('Save route as routine 2');await p.ask(enable);p.chart('xau','1h');
 assert.match((await p.ask(rank)).text,/tie/);assert.equal((await p.ask(suggest)).ok,false);
 await p.ask('Preview routine 2 here');await p.ask(approve);p.chart('xau','1h');
 assert.match((await p.ask(rank)).text,/Routine 2 leads.*1 verified use/);
 await p.ask('Stop suggesting routines');assert.match((await p.ask(rank)).text,/tie/);
});
test('A skipped proactive suggestion stays quiet on the same chart even after the cooldown',async()=>{
 const p=await routine36();await p.ask(enable);await p.ask(home);assert.equal((await p.ask('Skip this suggestion')).ok,true);
 p.time(302000);assert.doesNotMatch((await p.ask(home)).text,/Routine 1/);assert.match((await p.ask(rank)).text,/Routine 1 leads/);
});
test('Suggestion cannot move the page after chart drift, expiry or changed choices',async()=>{
 const p=await routine36();await p.ask(home);await p.ask(rank);const n=p.opened.length;p.state.indicators.push('EMA 30');
 assert.equal((await p.ask(suggest)).ok,false);await p.ask(rank);p.time(31000);assert.equal((await p.ask(suggest)).ok,false);
 await p.ask(rank);await p.ask('Save route as routine 2');assert.equal((await p.ask(suggest)).ok,false);assert.equal(p.opened.length,n);
});
test('Talk does not mistake the spoken preview request for its own suggestion',async()=>{
 const p=await routine36();await p.ask(enable);
 const live=createRequire(import.meta.url)('../assets/companion-live.js');
 assert.equal(live.echo(suggest,(await p.ask(home)).text),false);
});
const price='Compare live routines',best='Preview best match',second='Preview priced routine 2';
async function priced36(){
 const p=await routine36();p.chart('xau','1h');
 for(const q of ['Match these studies on silver 30m and eurusd 1h with up to 2 additions',approve,'Save route as routine 2'])assert.equal((await p.ask(q)).ok,true,q);
 p.chart('xau','1h');p.sets.xag30m.pop();p.sets.eurusd1h.pop();p.opened.length=0;return p;
}
test('Compare overlapping live routines once per destination and return to the source before preview',async()=>{
 const p=await priced36();assert.match((await p.ask(price)).text,/Routine 1. 1 addition.*Routine 2. 2 additions/);
 assert.deepEqual(p.opened,['wtico1h','eurusd1h','xag30m','xau1h']);
 assert.match((await p.ask(best)).text,/Routine 1.*EMA 20/);assert.equal(p.opened.length,4);assert.equal(p.calls.length,2);
 assert.match((await p.ask(approve)).text,/Route complete/);assert.deepEqual(p.calls[2],[{t:'ema',n:20}]);
});
test('A tie requires explicit selection and execution checks for intervening changes',async()=>{
 const p=await priced36();p.sets.eurusd1h.push('EMA 10');await p.ask(price);
 assert.match((await p.ask(best)).text,/tie/);assert.match((await p.ask(second)).text,/Routine 2/);
 p.sets.xag30m.push('RSI 14');assert.equal((await p.ask(approve)).ok,false);assert.equal(p.calls.length,2);
});
test('Discard prices when a destination or the returned source cannot be verified',async()=>{
 const p=await priced36();p.env.chart=(m,f)=>p.chart(m==='eurusd'?'xag':m,f);
 assert.equal((await p.ask(price)).ok,false);assert.equal((await p.ask(second)).ok,false);
 p.chart('xau','1h');p.env.chart=(m,f)=>{if(m==='xau')p.sets.xau1h.push('EMA 30');return p.chart(m,f)};
 assert.equal((await p.ask(price)).ok,false);assert.equal((await p.ask(best)).ok,false);
});
test('Comparison expires and a separate request cancels a scan still in flight',async()=>{
 const p=await priced36();await p.ask(price);p.time(31000);assert.equal((await p.ask(second)).ok,false);
 p.env.chart=async(m,f)=>{p.chart(m,f);await p.ask('Review route routines')};
 assert.equal((await p.ask(price)).ok,false);assert.equal((await p.ask(best)).ok,false);
});
const merge36='combine routines with up to 2 additions';
async function three36(){
 const p=await priced36();p.sets.xag30m.push('EMA 20');
 for(const q of ['Match these studies on silver 30m and gbpusd 1h with up to 2 additions',approve,'Save route as routine 3'])assert.equal((await p.ask(q)).ok,true,q);
 p.chart('xau','1h');p.sets.xag30m.pop();p.sets.gbpusd1h.pop();p.opened.length=0;return p;
}
test('One goal surveys two routines, previews shared work once and verifies the union',async()=>{
 const p=await priced36();const r=await p.ask('Survey and '+merge36);
 assert.match(r.text,/3 distinct charts.*avoids 1 duplicate addition.*2 additions total/);assert.equal(p.calls.length,2);
 assert.match((await p.ask(approve)).text,/Verified 3 of 3/);assert.equal(p.calls.length,4);
 assert.deepEqual(p.sets.xag30m,['ema 20']);assert.deepEqual(p.sets.eurusd1h,['ema 10']);
});
test('Tied unions require a fresh numbered selection and reuse the live comparison',async()=>{
 const p=await three36();await p.ask(price);const n=p.opened.length;
 assert.match((await p.ask(merge36)).text,/Equal coverage.*Combination 2/);
 assert.equal((await p.ask('Preview combination 3')).ok,false);
 assert.match((await p.ask('Preview combination 2')).text,/Route preview/);assert.equal(p.opened.length,n);
 assert.match((await p.ask(approve)).text,/Verified 3 of 3/);
});
test('Required routines constrain the optimizer without weakening independent limits',async()=>{
 const p=await three36();await p.ask(price);
 assert.equal((await p.ask(merge36+' keeping routines 2 and 3')).ok,false);
 assert.match((await p.ask(merge36+' keeping routine 3')).text,/Routines 1 and 3/);
 assert.equal((await p.ask(approve)).ok,true);assert.deepEqual(p.sets.eurusd1h,[]);
 const q=await priced36();q.sets.wtico1h.pop();assert.equal((await q.ask('Survey and combine routines with up to 4 additions')).ok,false);
 assert.equal((await q.ask(approve)).ok,false);
});
test('An expired comparison cannot promote even a previously listed combination',async()=>{
 const p=await three36();await p.ask('Survey and '+merge36);p.time(31000);
 assert.equal((await p.ask('Preview combination 1')).ok,false);assert.equal((await p.ask(approve)).ok,false);
});
const budgets36='Compare combination budgets',minimum36='Preview minimum for 3 routines';
test('A live budget comparison reports only meaningful gains and never spends or navigates',async()=>{
 const p=await three36();await p.ask(price);const n=p.opened.length;
 const r=await p.ask(budgets36);assert.match(r.text,/Minimum budget, 2 additions.*2 choices tie.*At 3 additions.*3 routines across 4 charts.*through 8/);
 assert.equal(p.opened.length,n);assert.equal(p.calls.length,3);assert.equal((await p.ask(approve)).ok,false);
});
test('Plan backward from required coverage and verify the minimum shared edits on all charts',async()=>{
 const p=await three36();await p.ask(price);await p.ask(budgets36);
 assert.match((await p.ask(minimum36)).text,/3 of 3 needed.*Route preview/);
 assert.equal(p.calls.length,3);assert.match((await p.ask(approve)).text,/Verified 4 of 4.*3 of 3/);assert.equal(p.calls.length,6);
});
test('Minimum budget selection respects required destinations, ties, expiry and zero-cost reuse',async()=>{
 const p=await three36();await p.ask(price);
 assert.match((await p.ask('Preview minimum for 2 routines')).text,/Equal coverage/);
 assert.match((await p.ask('Preview minimum for 4 routines')).text,/Cannot cover 4/);
 assert.equal((await p.ask('Preview combination 1')).ok,false);
 assert.match((await p.ask('Preview minimum for 2 routines keeping routine 3')).text,/Routines 1 and 3/);
 p.time(31000);assert.equal((await p.ask(approve)).ok,false);
 const q=await priced36();q.sets.xag30m.push('EMA 20');q.sets.eurusd1h.push('EMA 10');await q.ask(price);
 assert.match((await q.ask('Preview minimum for 2 routines')).text,/0 of 0 needed/);assert.equal((await q.ask(approve)).ok,true);
 assert.equal(q.calls.length,2);
});
const retry36='Retry routine comparison',skip36='Skip unavailable routines',return36='Return to comparison source';
async function interrupted36(){
 const p=await priced36();let failed=false;
 p.env.chart=(m,f)=>{if(!failed&&m==='eurusd'){failed=true;throw Error('offline')}return p.chart(m,f)};
 return p;
}
test('Retry preserves the combined goal, verifies remaining charts and never repeats a completed visit',async()=>{
 const p=await interrupted36();assert.match((await p.ask('Survey and '+merge36)).text,/Verified 1 of 3.*Routine 2 is affected/);
 assert.match((await p.ask(retry36)).text,/Route preview/);assert.deepEqual(p.opened,['wtico1h','eurusd1h','xag30m','xau1h']);
 assert.match((await p.ask(approve)).text,/Verified 3 of 3/);
});
test('Skipping a failed chart excludes every affected routine and prices unaffected ones',async()=>{
 const p=await interrupted36();await p.ask(price);const r=await p.ask(skip36);
 assert.match(r.text,/Routine 1/);assert.doesNotMatch(r.text,/Routine 2/);
 assert.equal((await p.ask(second)).ok,false);await p.ask(best);assert.equal((await p.ask(approve)).ok,true);
 assert.equal(p.opened.includes('eurusd1h'),false);
});
test('Return-only recovery never restarts a comparison even if returning initially fails',async()=>{
 const p=await interrupted36();await p.ask(price);p.env.chart=()=>{};
 assert.equal((await p.ask(return36)).ok,false);p.env.chart=p.chart;
 assert.match((await p.ask(retry36)).text,/discarded/);assert.deepEqual(p.opened,['wtico1h','xau1h']);
 assert.equal((await p.ask(best)).ok,false);
});
test('A changed panel, expired scan or unrelated request disallows recovery',async()=>{
 for(const change of [p=>p.state.indicators.push('RSI 14'),p=>p.time(31000),p=>p.ask('Review route routines')]){
  const p=await interrupted36();await p.ask(price);await change(p);assert.equal((await p.ask(retry36)).ok,false);
  assert.deepEqual(p.opened,['wtico1h']);
 }
});
const lessons36='Review route lessons',clean36='Compare unaffected routines';
async function outages36(){
 const p=await priced36();await p.ask('Learn from route failures');
 p.env.chart=(m,f)=>{if(m==='eurusd')throw Error('offline');return p.chart(m,f)};
 for(let i=0;i<2;i++){await p.ask(price);await p.ask(retry36);await p.ask(return36)}
 p.opened.length=0;return p;
}
test('Distinct failed surveys teach dependencies without inflating counts on retries',async()=>{
 const p=await outages36();
 assert.match((await p.ask(lessons36)).text,/2 failed visits.*Dependent routines, 2.*avoiding all these charts, 1/);
 assert.deepEqual(p.opened,[]);p.time(601000);assert.doesNotMatch((await p.ask(lessons36)).text,/failed visits/);
});
test('Probe repeatedly failing stops first, then restore ordinary visit order once recovered',async()=>{
 const p=await outages36();assert.match((await p.ask(price)).text,/Verified 0 of 3/);
 assert.deepEqual(p.opened,[]);p.env.chart=p.chart;await p.ask(retry36);
 assert.equal(p.opened[0],'eurusd1h');assert.doesNotMatch((await p.ask(lessons36)).text,/failed visits/);
 p.opened.length=0;await p.ask(price);assert.equal(p.opened[0],'wtico1h');
});
test('Avoid observed failures in opt-in hints and compare unaffected choices without touching the failed chart',async()=>{
 const p=await outages36();await p.ask(enable);
 assert.match((await p.ask(home)).text,/Routine 1 leads/);
 p.env.chart=p.chart;assert.doesNotMatch((await p.ask(clean36)).text,/Routine 2/);
 assert.equal(p.opened.includes('eurusd1h'),false);await p.ask(best);
 assert.match((await p.ask(approve)).text,/Verified 2 of 2/);
});
test('Forgetting route lessons clears navigation history and turns off avoidance',async()=>{
 const p=await outages36();await p.ask('Forget route lessons');
 assert.equal((await p.ask(clean36)).ok,false);await p.ask('Learn from route failures');
 assert.doesNotMatch((await p.ask(lessons36)).text,/failed visits/);assert.match((await p.ask(price)).text,/Verified 1 of 3/);
});
test('Voice prioritizes the approval window and final result only for confirmed local task output',async()=>{
 const live=createRequire(import.meta.url)('../assets/companion-live.js');
 const p=await priced36(),r=await p.ask('Survey and '+merge36);
 assert.equal(live.routeSpeech(r.text,null),null);assert.equal(live.routeSpeech(r.text,false),null);
 assert.match(live.routeSpeech(r.text,r.ok),/Review 2 additions.*30 seconds/);
 const result=await p.ask(approve);assert.match(live.routeSpeech(result.text,result.ok),/Verified all 3 stops using 2 additions/);
});
test('Voice reports interruption options first without marking failed actions complete',async()=>{
 const live=createRequire(import.meta.url)('../assets/companion-live.js');
 const p=await interrupted36(),r=await p.ask(price);
 assert.match(live.routeSpeech(r.text,r.ok),/1 of 3 charts.*retry or skip/);assert.equal(live.routeSpeech(r.text,true),null);
});
const goals36='Compare routines for my goals',bestGoal36='Preview best goal routine';
async function goalPage36(user='owner'){
 const p=await priced36(),date=new Date(2026,11,27,12),today=Date.UTC(2026,11,27)/86400000;
 const goals=['Private target A','Private target B'];
 const journal={on:true,goals,personal:{goals:goals.map((text,i)=>({text,days:[],due:today+1-i,chart:{market:i?'eurusd':'wtico',frame:'1h'}}))}};
 const disk=()=>({getItem:k=>k.endsWith(':'+user)?JSON.stringify(journal):null});
 const brain=tasks.brain(user,disk,disk,()=>date.getTime());
 p.env.chartGoals=brain.chartGoals;
 return {...p,journal,today};
}
test('Due goals take priority over cheaper saved routines without exposing names or completing goals',async()=>{
 const p=await goalPage36(),r=await p.ask(goals36);
 assert.match(r.text,/Routine 2 matches 1 goal, 1 due.*Routine 1/);assert.doesNotMatch(r.text,/Private target/);
 assert.match((await p.ask(bestGoal36)).text,/Routine 2.*Route preview/);assert.equal(p.calls.length,2);
 assert.match((await p.ask(approve)).text,/Verified 2 of 2/);assert.deepEqual(p.sets.eurusd1h,['ema 10']);
 assert.deepEqual(p.journal.personal.goals[1].days,[]);
});
test('Already checked and excluded targets are filtered before navigation',async()=>{
 const p=await goalPage36();p.journal.personal.goals[1].days.push(p.today);
 await p.ask(goals36);assert.equal(p.opened.includes('eurusd1h'),false);
 p.journal.excluded=['wtico'];assert.equal((await p.ask(bestGoal36)).ok,false);
});
test('Changed goals invalidate approval and private modes block goal comparison',async()=>{
 const p=await goalPage36();await p.ask(goals36);await p.ask(bestGoal36);
 p.journal.goals.pop();assert.equal((await p.ask(approve)).ok,false);assert.equal(p.calls.length,2);
 p.journal.personal.profile={discreet:true};assert.equal((await p.ask(goals36)).ok,false);
 const q=await goalPage36('other');assert.equal((await q.ask(goals36)).ok,false);assert.deepEqual(q.opened,[]);
});
test('Goal ties need a decision and recheck permission before editing a destination',async()=>{
 const p=await goalPage36();p.journal.personal.goals[0].due=p.today;p.sets.eurusd1h.push('EMA 10');
 await p.ask(goals36);assert.match((await p.ask(bestGoal36)).text,/tie/);
 assert.match((await p.ask('Preview goal routine 2')).text,/Route preview/);
 p.env.chart=(m,f)=>{p.journal.on=false;return p.chart(m,f)};
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.calls.length,2);
});
const directGoals36='Match these studies on my goal charts with up to 2 additions',due36='Match these studies on my due goal charts with up to 1 addition';
function linked36(){
 const p=page36(),goals=[{market:'wtico',frame:'1h',urgent:false},{market:'xag',frame:'30m',urgent:true},
  {market:'xau',frame:'1h',urgent:true},{market:'xag',frame:'30m',urgent:true}];
 p.env.chartGoals=()=>structuredClone(goals);p.opened.length=0;
 return {...p,goals};
}
test('One request builds a route from goal links without a saved routine and verifies shared destinations once',async()=>{
 const p=linked36();const r=await p.ask(directGoals36);assert.match(r.text,/2 distinct charts.*Silver 30m, 2 linked goals, 2 due.*Route preview/);
 assert.deepEqual(p.opened,['xag30m','wtico1h','xau1h']);assert.equal(p.calls.length,0);
 assert.match((await p.ask(approve)).text,/Verified 2 of 2/);assert.deepEqual(p.calls,[[{t:'ema',n:10}]]);
});
test('Due-only goal routing respects journal exclusions and skips upcoming goals',async()=>{
 const p=await goalPage36();assert.match((await p.ask(due36)).text,/1 distinct chart.*Route preview/);
 assert.deepEqual(p.opened,['eurusd1h','xau1h']);p.journal.excluded=['eurusd'];
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.calls.length,2);
});
function manyGoals36(){
 const p=linked36();for(const market of ['eurusd','gbpusd','xag'])p.goals.push({market,frame:'1h',urgent:false});
 return p;
}
test('Large goal lists ask for one bounded decision and preserve the original budget and order',async()=>{
 const p=manyGoals36();assert.match((await p.ask(directGoals36)).text,/5 distinct charts/);assert.deepEqual(p.opened,[]);
 assert.equal((await p.ask('Use goal charts 8')).ok,false);
 assert.match((await p.ask('Use goal charts 4 and 1')).text,/Route preview/);assert.deepEqual(p.opened,['gbpusd1h','xag30m','xau1h']);
 assert.equal((await p.ask(approve)).ok,true);
});
test('Expired, reordered, changed or cancelled choices never navigate',async()=>{
 for(const change of [p=>p.time(31000),p=>p.goals.reverse(),p=>p.state.indicators.push('EMA 30'),p=>p.ask('Cancel route')]){
  const p=manyGoals36();await p.ask(directGoals36);await change(p);
  assert.equal((await p.ask('Use goal charts 1 and 2')).ok,false);assert.deepEqual(p.opened,[]);
 }
});
const optimize36='Prioritize my goal charts with up to 2 additions';
test('Resolve tied coverage in stages without another survey or widening the edit budget',async()=>{
 const p=manyGoals36();p.sets.xag1h=[];
 assert.match((await p.ask(optimize36)).text,/Equal coverage.*Chart 2.*Chart 5/);
 const n=p.opened.length;
 assert.match((await p.ask('Prioritize goal chart 3')).text,/Equal coverage/);
 assert.match((await p.ask('Prioritize goal chart 5')).text,/Covers 4 of 6.*2 of 2 due.*Route preview/);
 assert.equal(p.opened.length,n);assert.deepEqual(p.calls,[]);
 assert.match((await p.ask(approve)).text,/Verified 3 of 3/);assert.deepEqual(p.opened.slice(n),['xag30m','eurusd1h','xag1h']);
});
test('An urgent chart outranks cheaper future coverage and duplicate links cost once',async()=>{
 const p=manyGoals36();p.sets.xag30m.pop();p.sets.xag1h=[];
 const r=await p.ask('Prioritize my goal charts with up to 1 addition');
 assert.match(r.text,/Covers 2 of 6.*2 of 2 due.*Silver 30m, add EMA 20/);
 assert.equal((await p.ask(approve)).ok,true);assert.equal(p.calls.length,1);
});
test('A changed goal set invalidates a priority menu before any edits',async()=>{
 const p=manyGoals36();p.sets.xag1h=[];await p.ask(optimize36);p.goals.pop();
 assert.equal((await p.ask('Prioritize goal chart 2')).ok,false);
 assert.equal((await p.ask(approve)).ok,false);assert.deepEqual(p.calls,[]);
});
test('Retried goal optimization continues after a temporary chart outage and requires fresh approval',async()=>{
 const p=linked36();p.env.chart=(m,f)=>{if(m==='wtico')throw Error('offline');return p.chart(m,f)};
 assert.match((await p.ask(optimize36)).text,/interrupted/);p.env.chart=p.chart;
 assert.match((await p.ask(retry36)).text,/Covers 3 of 3.*Route preview/);
 assert.deepEqual(p.opened,['xag30m','wtico1h','xau1h']);assert.equal(p.calls.length,0);
 assert.equal((await p.ask(approve)).ok,true);
});
const review36='Review goal chart coverage',remaining36='Continue remaining goal charts with up to 2 additions';
async function half36(){
 const p=manyGoals36();p.sets.xag1h=[];
 for(const q of [optimize36,'Prioritize goal chart 3','Prioritize goal chart 5',approve])assert.equal((await p.ask(q)).ok,true,q);
 p.opened.length=0;return p;
}
test('Verified coverage accumulates across approved visits and the remaining survey checks the original source',async()=>{
 const p=await half36();assert.match((await p.ask(review36)).text,/covered 4 of 6.*2 of 2 due.*oil.*GBP/i);
 assert.deepEqual(p.opened,[]);const r=await p.ask(remaining36);
 assert.match(r.text,/Route preview.*2 additions total/);
 assert.deepEqual(p.opened,['xau1h','wtico1h','gbpusd1h','xag1h']);assert.equal(p.calls.length,2);
 assert.match((await p.ask(review36)).text,/covered 4 of 6/);assert.equal((await p.ask(approve)).ok,true);
 assert.match((await p.ask(review36)).text,/covered 6 of 6.*Remaining charts, none/);
 assert.equal(p.calls.length,4);
});
test('Manual fixes reduce remaining cost, and failure to verify the original source prevents further edits',async()=>{
 const p=await half36();p.sets.wtico1h.push('EMA 10');
 assert.match((await p.ask(remaining36)).text,/1 addition total/);
 const q=await half36();q.sets.xau1h.push('SMA 20');
 assert.equal((await q.ask(remaining36)).ok,false);assert.equal((await q.ask(approve)).ok,false);assert.equal(q.calls.length,2);
});
test('A changed goal list or expired history cannot start another survey',async()=>{
 for(const change of [p=>p.time(601000),p=>p.goals.pop()]){
  const p=await half36();change(p);assert.equal((await p.ask(remaining36)).ok,false);assert.deepEqual(p.opened,[]);
 }
});
const auditVisits36='Audit goal chart visits',repairVisits36='Repair goal chart visits with up to 1 addition';
async function drift36(){
 const p=await half36();await p.ask(remaining36);await p.ask(approve);p.opened.length=0;
 p.sets.xag30m.pop();p.sets.wtico1h.pop();return p;
}
test('Recheck earlier and later stages together, return to origin and report missing studies without editing',async()=>{
 const p=await drift36();const result=await p.ask(auditVisits36);
 assert.match(result.text,/Exact matches, 3 of 5.*Silver 30m, missing EMA 20.*oil 1h, missing EMA 10/);
 assert.equal(p.state.market,'gbpusd');assert.equal(p.calls.length,4);assert.equal((await p.ask(approve)).ok,false);
});
test('Repair only the highest priority drift, leave unaddressed work for a new approval and verify full recovery',async()=>{
 const p=await drift36();const r=await p.ask(repairVisits36);
 assert.match(r.text,/Route preview.*Silver 30m, add EMA 20/);assert.equal(p.calls.length,4);
 assert.equal((await p.ask(approve)).ok,true);assert.deepEqual(p.sets.wtico1h,[]);
 assert.match((await p.ask(review36)).text,/covered 5 of 6.*oil/);
 await p.ask(remaining36);await p.ask(approve);assert.match((await p.ask(auditVisits36)).text,/Exact matches, 5 of 5/);
 assert.equal(p.calls.length,6);
});
test('A zero limit and a changed goal block edits during recovery',async()=>{
 const p=await drift36();assert.equal((await p.ask('Repair goal chart visits with up to 0 additions')).ok,false);
 await p.ask(repairVisits36);p.goals.pop();assert.equal((await p.ask(approve)).ok,false);assert.equal(p.calls.length,4);
});
const readiness36='Review goal chart readiness',action36='Plan my actionable goal charts with up to 1 addition';
async function actionable36(){
 const p=await goalPage36();p.sets.wtico1h.pop();
 const [oil,euro]=p.journal.personal.goals;
 oil.milestones=[{text:'Private blocker',block:'waiting',due:p.today-1},{text:'Private due step',due:p.today}];
 euro.milestones=[{text:'Private hold',block:'pending',due:p.today}];
 p.journal.goals.push('Secret silver');
 p.journal.personal.goals.push({text:'Secret silver',chart:{market:'xag',frame:'30m'},days:[],milestones:[{text:'Secret step',completed:p.today}]});
 return p;
}
test('Review readiness privately and plan only charts with open unblocked work',async()=>{
 const p=await actionable36();const r=await p.ask(readiness36);
 assert.match(r.text,/Ready goals, 1.*Blocked, 1.*Finished milestone lists, 1.*including 1/);
 assert.doesNotMatch(r.text,/Secret|Private|waiting|pending/);assert.deepEqual(p.opened,[]);
 const result=await p.ask(action36);assert.match(result.text,/Route preview.*oil 1h/i);
 assert.deepEqual(p.opened,['wtico1h','xau1h']);assert.equal((await p.ask(approve)).ok,true);
 assert.equal(p.journal.personal.goals[0].milestones[1].completed,undefined);
});
test('A newly blocked step invalidates approval and no-action plans never navigate',async()=>{
 const p=await actionable36();await p.ask(action36);
 p.journal.personal.goals[0].milestones[1].block='waiting';
 assert.equal((await p.ask(approve)).ok,false);p.opened.length=0;
 assert.match((await p.ask(action36)).text,/Ready goals, 0.*Blocked, 2/);assert.deepEqual(p.opened,[]);
});
test('Ready milestone deadline beats a later goal deadline even when both charts need one edit',async()=>{
 const p=await actionable36(),euro=p.journal.personal.goals[1];euro.due=p.today+1;euro.milestones=[];
 const result=await p.ask(action36);assert.match(result.text,/1 of 1 due.*Route preview.*oil 1h/i);
 assert.equal((await p.ask(approve)).ok,true);assert.equal(p.state.market,'wtico');assert.deepEqual(p.sets.eurusd1h,[]);
});
function goalVisit36(tie=false){
 const p=page36(),today=Date.UTC(2026,11,27)/86400000;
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
test('Due chart visits suggest the next stop once and never count as goal completion',async()=>{
 const p=goalVisit36(),q='open next goal chart';
 const hint=p.brain.observe(tasks.plan('Open gold one hour'),{ok:true});
 assert.match(hint,/which goal chart is next/);
 assert.doesNotMatch(hint,/Private/);
 const r=await p.ask(q);
 assert.equal(r.ok,true,r.text);
 assert.equal(p.state.market,'wtico');
 assert.match(p.brain.observe(tasks.plan(q),r),/check-in/);
 p.chart('xau','1h');
 assert.equal((await p.ask(q)).ok,false);
 assert.deepEqual(p.journal().personal.goals[0].days,[]);
});
test('Tied next charts wait for an explicit, fresh contextual choice',async()=>{
 const p=goalVisit36(true),q='open next goal chart',choose='open goal option 2';
 assert.match((await p.ask(q)).text,/tie for highest/);
 p.time(31000);
 assert.equal((await p.ask(choose)).ok,false);
 await p.ask(q);p.state.indicators.push('EMA 20');
 assert.equal((await p.ask(choose)).ok,false);
 assert.equal(p.opened.length,1);
 const menu=await p.ask('which goal chart is next');
 assert.doesNotMatch(menu.text,/Private/);
 assert.equal((await p.ask(choose)).ok,true);
 assert.equal(p.opened.length,2);
});
test('Next chart verification rejects silent navigation failure and loss of permission',async()=>{
 const p=goalVisit36(),q='open next goal chart';
 p.env.chart=()=>true;
 assert.equal((await p.ask(q)).ok,false);
 p.env.chart=(m,f)=>{p.chart(m,f);p.journal().on=false};
 assert.equal((await p.ask(q)).ok,false);
 assert.equal(p.journal().charts?.length||0,0);
});
const goBack36='return from goal chart',locate36='where did my goal visit start?',confirm36='confirm goal return';
test('Follow a chain of due visits home one verified chart at a time',async()=>{
 const p=goalVisit36(true);
 for(const q of ['open next goal chart','open goal option 1','open next goal chart']){
  const result=await p.ask(q);
  assert.ok(result.ok,result.text);
  p.brain.observe(tasks.plan(q),result);
 }
 assert.deepEqual(p.opened,['xau1h','wtico1h','xag1h']);
 assert.match((await p.ask(locate36)).text,/Starting chart/);
 assert.match((await p.ask(goBack36)).text,/Returned/);
 p.sets.xau1h.push('EMA 22');
 assert.match((await p.ask(goBack36)).text,/starting studies changed/);
 assert.deepEqual(p.opened.slice(-2),['wtico1h','xau1h']);
 assert.equal((await p.ask(goBack36)).ok,false);
 assert.deepEqual(p.calls,[]);
});
test('A changed goal chart needs a fresh confirmation bound to the current studies',async()=>{
 const p=goalVisit36();
 await p.ask('open next goal chart');
 p.state.indicators.push('EMA 55');
 assert.match((await p.ask(goBack36)).text,/confirm goal return/);
 p.time(31000);
 assert.equal((await p.ask(confirm36)).ok,false);
 await p.ask(goBack36);
 p.state.indicators.push('EMA 77');
 assert.equal((await p.ask(confirm36)).ok,false);
 assert.equal(p.opened.length,2);
 await p.ask(goBack36);
 assert.match((await p.ask(confirm36)).text,/original studies match/);
 assert.deepEqual(p.sets.wtico1h,['EMA 55','EMA 77']);
});
test('A detour never authorizes navigation and failed returns can be retried',async()=>{
 const p=goalVisit36();
 await p.ask('open next goal chart');
 p.chart('xag','1h');
 assert.match((await p.ask(goBack36)).text,/Revisit/);
 assert.equal(p.opened.length,3);
 p.chart('wtico','1h');
 p.env.chart=()=>null;
 assert.match((await p.ask(goBack36)).text,/could not verify/);
 p.env.chart=p.chart;
 assert.equal((await p.ask(goBack36)).ok,true);
});
test('Goal chart return history expires or clears with revoked permission',async()=>{
 for(const invalidate of [p=>p.time(601000),p=>p.journal().on=false]){
  const p=goalVisit36();
  await p.ask('open next goal chart');
  invalidate(p);
  assert.equal((await p.ask(locate36)).ok,false);
  p.journal().on=true;
  assert.equal((await p.ask(goBack36)).ok,false);
  assert.equal(p.opened.length,2);
 }
});
function habitPage36(){
 const p=goalVisit36(true),today=Date.UTC(2026,11,27)/86400000;
 p.journal().charts=Array.from({length:28},(_,i)=>['xau',i%3?'xag':'wtico','eurusd','usdjpy'].map(market=>({market,day:today-i-1,frame:'1h'}))).flat();
 return p;
}
const usual36='open my usual goal chart',pattern36='which goal chart fits my routine';
test('Goal tie explains a personal majority but waits for explicit navigation',async()=>{
 const p=habitPage36();
 assert.match((await p.ask(pattern36)).text,/option 2 followed this chart on 18 of 28/);
 await p.ask('open next goal chart');
 assert.equal(p.opened.length,1);
 const r=await p.ask(usual36);
 assert.equal(r.ok,true,r.text);
 assert.equal(p.state.market,'xag');
 p.brain.observe(tasks.plan(usual36),r);
 assert.equal(p.journal().charts.at(-1).guided,true);
 assert.equal((await p.ask(goBack36)).ok,true);
});
test('Guided days and hidden markets never force a routine choice',async()=>{
 const p=habitPage36();
 for(const c of p.journal().charts)if(c.market==='xag')c.guided=true;
 assert.equal((await p.ask(usual36)).ok,true);
 assert.equal(p.state.market,'wtico');
 const b=habitPage36();
 b.journal().excluded=['xau'];
 assert.equal((await b.ask(usual36)).ok,false);
 assert.equal(b.opened.length,1);
});
test('Uncertain or revoked routine evidence never yields a verified visit',async()=>{
 const p=goalVisit36(true);
 assert.equal((await p.ask(usual36)).ok,false);
 assert.equal(p.opened.length,1);
 const b=habitPage36();
 b.env.chart=(m,f)=>{b.chart(m,f);b.journal().charts=[]};
 assert.equal((await b.ask(usual36)).ok,false);
 assert.equal((await b.ask(goBack36)).ok,false);
});
const teach36='prefer goal option 1 from here',reviewPref36='review goal preference here',forgetPref36='forget goal preference here';
test('A correction takes priority immediately and follows chart identity across reordered goals',async()=>{
 const p=habitPage36();
 await p.ask(pattern36);
 assert.match((await p.ask(teach36)).text,/Saved for 30 days/);
 p.journal().personal.goals.reverse();
 assert.match((await p.ask(reviewPref36)).text,/option 2/);
 assert.equal(p.opened.length,1);
 assert.equal((await p.ask(usual36)).ok,true);
 assert.equal(p.state.market,'wtico');
 assert.equal((await p.ask(reviewPref36)).ok,false);
 await p.ask(goBack36);
 assert.equal((await p.ask(forgetPref36)).ok,true);
 assert.equal((await p.ask(usual36)).ok,true);
 assert.equal(p.state.market,'xag');
});
test('Preference writes require fresh ties and never override changed eligibility',async()=>{
 const p=habitPage36();
 assert.equal((await p.ask(teach36)).ok,false);
 await p.ask(pattern36);
 p.time(31000);
 assert.equal((await p.ask(teach36)).ok,false);
 await p.ask(pattern36);
 assert.equal((await p.ask(teach36)).ok,true);
 p.journal().personal.goals[0].due+=5;
 assert.match((await p.ask(reviewPref36)).text,/ineligible/);
 assert.equal((await p.ask(usual36)).ok,false);
 assert.equal(p.opened.length,1);
 p.journal().goalPrefs[0].day-=30;
 assert.equal((await p.ask(reviewPref36)).ok,false);
});
test('Preference memory respects private settings and forgetting habits',async()=>{
 const p=habitPage36();
 await p.ask(pattern36);
 await p.ask(teach36);
 p.journal().personal.profile.hide=true;
 assert.equal((await p.ask(reviewPref36)).ok,false);
 p.journal().personal.profile.hide=false;
 p.brain.respond('forget habits');
 assert.equal((await p.ask(reviewPref36)).ok,false);
});
const retryVisit36='retry goal visit',checkVisit36='check failed goal visit',altVisit36='show alternative goal charts';
test('Delayed goal navigation is verified without replay and can return home',async()=>{
 const p=goalVisit36();
 p.env.chart=()=>null;
 assert.match((await p.ask('open next goal chart')).text,/retry goal visit/);
 p.chart('wtico','1h');
 p.env.chart=p.chart;
 const r=await p.ask(retryVisit36);
 assert.match(r.text,/Verified/);
 assert.equal(p.opened.length,2);
 assert.match(p.brain.observe(tasks.plan(retryVisit36),r),/check-in/);
 assert.equal((await p.ask(checkVisit36)).ok,false);
 assert.equal((await p.ask(goBack36)).ok,true);
});
test('Retry checks origin and exact failed target even after a tie',async()=>{
 const p=goalVisit36(true);
 p.env.chart=()=>{throw Error()};
 await p.ask('open next goal chart');
 await p.ask('open goal option 2');
 p.env.chart=p.chart;
 p.state.indicators.push('EMA 22');
 assert.equal((await p.ask(retryVisit36)).ok,false);
 p.state.indicators.pop();
 assert.equal((await p.ask(retryVisit36)).ok,true);
 assert.deepEqual(p.opened,['xau1h','xag1h']);
});
function fallbackVisit36(){
 const p=goalVisit36(true);
 p.journal().goals.push('Private C');
 p.journal().personal.goals.push({...p.journal().personal.goals[0],text:'Private C'});
 p.env.chart=()=>null;
 return p;
}
test('Failed high priority chart can be bypassed with a freshly ranked lower priority choice',async()=>{
 const p=fallbackVisit36();
 await p.ask('open next goal chart');
 const r=await p.ask(altVisit36);
 assert.match(r.text,/Skipping failed/);
 assert.doesNotMatch(r.text,/Private/);
 p.env.chart=p.chart;
 assert.equal((await p.ask('open goal option 1')).ok,true);
 assert.deepEqual(p.opened,['xau1h','xag1h']);
 assert.equal((await p.ask(retryVisit36)).ok,false);
});
test('Failed requests expire and respect changed goals or permission',async()=>{
 for(const invalidate of [p=>p.time(121000),p=>p.journal().on=false,p=>p.journal().personal.goals[0].due+=10]){
  const p=fallbackVisit36();
  await p.ask('open next goal chart');
  invalidate(p);
  p.env.chart=p.chart;
  assert.equal((await p.ask(altVisit36)).ok,false);
  assert.equal((await p.ask(retryVisit36)).ok,false);
  assert.equal(p.opened.length,1);
 }
});
test('Spoken recovery guidance avoids swallowing the next user request as microphone echo',()=>{
 const {echo,spoken}=createRequire(import.meta.url)('../assets/companion-live.js');
 for(const [state,q] of [['unchanged',retryVisit36],['unchanged',altVisit36],['interval',checkVisit36]]){
  const message=tasks.describeGoalFailure(state);
  assert.equal(echo(q,message),true);
  assert.equal(echo(q,spoken(message)),false);
  assert.equal(echo(spoken(message),spoken(message)),true);
 }
});
const coverage36='compare my due charts with this setup',gap36='open the biggest study gap';
function gapPage36(){
 const p=goalVisit36(true);
 p.state.indicators.push('SMA 55','EMA 30','RSI 14');
 p.sets.xag1h.push('EMA 10','SMA 55');
 p.sets.wtico1h.push('SMA 55');
 return p;
}
test('Live due chart comparison finds shared averages, verifies return, then opens the greatest gap',async()=>{
 const p=gapPage36(),r=await p.ask(coverage36);
 assert.match(r.text,/Shared, SMA 55/);
 assert.match(r.text,/Extra, EMA 15/);
 assert.doesNotMatch(r.text,/Private|RSI/);
 assert.deepEqual(p.opened,['xau1h','wtico1h','xag1h','xau1h']);
 assert.equal((await p.ask(gap36)).ok,true);
 assert.equal(p.state.market,'wtico');
 assert.equal((await p.ask(goBack36)).ok,true);
 assert.deepEqual(p.calls,[]);
});
test('Equal gaps require a choice and a changed destination stops verification',async()=>{
 const p=gapPage36();
 p.sets.xag1h.splice(1,1);
 await p.ask(coverage36);
 assert.match((await p.ask(gap36)).text,/Equal gaps/);
 assert.equal(p.state.market,'xau');
 p.sets.xag1h.push('EMA 30');
 assert.equal((await p.ask('open study gap 2')).ok,false);
 assert.equal((await p.ask(goBack36)).ok,false);
});
test('Comparison stops on a panel switch or loss of access without moving again',async()=>{
 for(const change of [p=>p.state.activeChart=3,p=>p.journal().on=false]){
  const p=gapPage36();
  p.env.chart=(m,f)=>{p.chart(m,f);change(p)};
  assert.equal((await p.ask(coverage36)).ok,false);
  assert.equal(p.opened.length,2);
 }
});
test('A stale gap report cannot trigger a new visit',async()=>{
 for(const change of [p=>p.state.indicators.pop(),p=>p.time(31000),p=>p.journal().personal.goals[0].due++]){
  const p=gapPage36();
  await p.ask(coverage36);
  change(p);
  assert.equal((await p.ask(gap36)).ok,false);
  assert.equal(p.opened.length,4);
 }
});
const shared36='maximize shared averages with up to 2 additions',pickShared36='choose shared plan 2';
test('Maximizing common averages prefers the cheaper period and preserves unrelated studies',async()=>{
 const p=gapPage36(),r=await p.ask(shared36);
 assert.match(r.text,/EMA 10/);
 assert.deepEqual(p.calls,[]);
 const done=await p.ask(approve);
 assert.match(done.text,/Route complete/);
 assert.deepEqual(p.calls,[[{t:'ema',n:10}]]);
 assert.deepEqual(p.sets.xag1h,['EMA 15','EMA 10','SMA 55']);
});
test('Equally useful common studies wait for a choice and approval before two verified edits',async()=>{
 const p=gapPage36();
 p.sets.xag1h.splice(1,1);
 assert.match((await p.ask(shared36)).text,/plans tie/);
 assert.match((await p.ask(pickShared36)).text,/EMA 30/);
 assert.deepEqual(p.calls,[]);
 const done=await p.ask(approve);
 assert.match(done.text,/Route complete/);
 assert.deepEqual(p.calls,[[{t:'ema',n:30}],[{t:'ema',n:30}]]);
});
test('Shared study plans stop on changed readiness, stale ties or unexpected chart edits',async()=>{
 for(const change of [p=>p.journal().on=false,p=>p.sets.wtico1h.push('EMA 40')]){
  const p=gapPage36();
  await p.ask(shared36);
  change(p);
  assert.equal((await p.ask(approve)).ok,false);
  assert.deepEqual(p.calls,[]);
 }
 const p=gapPage36();
 p.sets.xag1h.splice(1,1);
 await p.ask(shared36);
 p.time(31000);
 assert.equal((await p.ask(pickShared36)).ok,false);
});
test('Mixed intervals and unsupported shared budgets stop before navigation',async()=>{
 const p=gapPage36();
 assert.equal((await p.ask(shared36.replace('2','9'))).ok,false);
 p.journal().personal.goals[0].chart.frame='30m';
 assert.equal((await p.ask(shared36)).ok,false);
 assert.equal(p.opened.length,1);
});
const duration36='match study durations across due charts with up to 2 additions',durationReview36='compare due chart durations';
function durationPage36(){
 const p=goalVisit36(true);
 p.journal().personal.goals[0].chart.frame='4h';
 p.journal().personal.goals[1].chart.frame='30m';
 p.state.indicators.push('EMA 12','SMA 20');
 p.sets.wtico4h=['SMA 5'];
 p.sets.xag30m=['SMA 40','EMA 12'];
 return p;
}
test('Nominal duration comparison distinguishes common periods, impossible conversions and gaps',async()=>{
 const p=durationPage36(),r=await p.ask(durationReview36);
 assert.match(r.text,/Common durations, SMA 20/);
 assert.match(r.text,/Excluded, EMA 10/);
 assert.match(r.text,/missing source durations, EMA 12/);
 assert.doesNotMatch(r.text,/Private/);
 assert.deepEqual(p.opened,['xau1h','wtico4h','xag30m','xau1h']);
 assert.deepEqual(p.calls,[]);
});
test('Approved duration plan converts the same source into two exact periods while preserving extras',async()=>{
 const p=durationPage36(),r=await p.ask(duration36);
 assert.match(r.text,/EMA 3\b/i);
 assert.match(r.text,/EMA 24\b/i);
 assert.deepEqual(p.calls,[]);
 const done=await p.ask(approve);
 assert.match(done.text,/Route complete/);
 assert.deepEqual(p.calls,[[{t:'ema',n:3}],[{t:'ema',n:24}]]);
 assert.deepEqual(p.sets.xag30m.map(x=>x.toUpperCase()),['SMA 40','EMA 12','EMA 24']);
});
test('Duration ties keep conversion semantics through choice and approval',async()=>{
 const p=durationPage36();
 p.sets.wtico4h=[];p.sets.xag30m=[];
 assert.match((await p.ask(duration36)).text,/plans tie/);
 assert.match((await p.ask(pickShared36)).text,/SMA 40/i);
 assert.match((await p.ask(approve)).text,/Route complete/);
 assert.deepEqual(p.calls,[[{t:'sma',n:5}],[{t:'sma',n:40}]]);
});
test('No rounding or edits when the exact duration plan cannot fit',async()=>{
 const p=durationPage36();
 assert.equal((await p.ask(duration36.replace('2 additions','1 addition'))).ok,false);
 assert.equal((await p.ask(approve)).ok,false);
 assert.deepEqual(p.calls,[]);
});
const durationBudgets36='compare study duration budgets',pickBudget36='preview duration budget 3',durationMinimum36='share at least 2 more durations';
function durationBudgetPage36(){
 const p=durationPage36();
 p.sets.xag30m.splice(0,1);
 return p;
}
test('Budget comparison shows only gains and reuses the survey through approval',async()=>{
 const p=durationBudgetPage36(),r=await p.ask(durationBudgets36);
 assert.match(r.text,/1 addition gives 1 new/);
 assert.match(r.text,/3 additions give 2 new/);
 assert.doesNotMatch(r.text,/2 additions give/);
 assert.match((await p.ask(pickBudget36)).text,/3 additions total/);
 assert.equal(p.opened.length,4);
 assert.deepEqual(p.calls,[]);
 assert.match((await p.ask(approve)).text,/Route complete/);
 assert.deepEqual(p.calls,[[{t:'ema',n:3}],[{t:'ema',n:24},{t:'sma',n:40}]]);
});
test('Minimum requested gain chooses the cheapest feasible route',async()=>{
 const p=durationBudgetPage36();
 assert.match((await p.ask(durationMinimum36)).text,/Minimum additions for 2 more common durations, 3/);
 assert.equal(p.calls.length,0);
 assert.match((await p.ask(approve)).text,/Route complete/);
 assert.equal(p.calls.flat().length,3);
});
test('Unreachable coverage explains achievable choices without reducing the request automatically',async()=>{
 const p=durationBudgetPage36();
 assert.match((await p.ask('share at least 3 more durations')).text,/out of reach/);
 assert.equal((await p.ask(approve)).ok,false);
 assert.deepEqual(p.calls,[]);
 assert.equal((await p.ask('preview duration budget 1')).ok,true);
 assert.match((await p.ask(approve)).text,/Route complete/);
 assert.deepEqual(p.calls,[[{t:'sma',n:40}]]);
});
test('Budget previews need a fresh report with unchanged source and goals',async()=>{
 for(const change of [p=>p.time(31000),p=>p.state.indicators.pop(),p=>p.journal().personal.goals[0].due++]){
  const p=durationBudgetPage36();
  await p.ask(durationBudgets36);
  change(p);
  assert.equal((await p.ask(pickBudget36)).ok,false);
  assert.equal(p.opened.length,4);
 }
});
const requiredDuration36='match due charts including EMA 12 with up to 2 additions',whyMissing36='why is EMA 10 missing?';
test('Mandatory duration wins over a cheaper optional study and remains exact on approval',async()=>{
 const p=durationBudgetPage36();
 const r=await p.ask(requiredDuration36);
 assert.match(r.text,/Required source study, EMA 12/);
 assert.deepEqual(p.calls,[]);
 assert.match((await p.ask(approve)).text,/Route complete/);
 assert.deepEqual(p.calls,[[{t:'ema',n:3}],[{t:'ema',n:24}]]);
});
test('Missing study explanation uses only fresh observed charts and never navigates',async()=>{
 const p=durationPage36();
 assert.equal((await p.ask(whyMissing36)).ok,false);
 assert.equal(p.opened.length,1);
 await p.ask(durationReview36);
 assert.match((await p.ask(whyMissing36)).text,/fractional/);
 assert.match((await p.ask('why is SMA 20 missing')).text,/already present/);
 assert.match((await p.ask('why is EMA 12 missing')).text,/Additions needed, 2/);
 p.time(31000);
 assert.equal((await p.ask(whyMissing36)).ok,false);
 assert.equal(p.opened.length,4);
});
test('Unrepresentable or over-budget required studies never silently yield to another period',async()=>{
 for(const q of [requiredDuration36.replace('12','10'),requiredDuration36.replace('2 additions','1 addition')]){
  const p=durationBudgetPage36();
  const r=await p.ask(q);
  assert.equal(r.ok,false);
  assert.match(r.text,/No plan satisfies/);
  assert.equal((await p.ask(approve)).ok,false);
  assert.deepEqual(p.calls,[]);
 }
});
test('Required duration persists through an optional study tie',async()=>{
 const p=durationBudgetPage36();
 p.state.indicators.push('HMA 16');
 p.sets.wtico4h.push('HMA 4');
 assert.match((await p.ask(requiredDuration36.replace('2 additions','3 additions'))).text,/plans tie/);
 assert.match((await p.ask(pickShared36)).text,/Required source study, EMA 12/);
 assert.match((await p.ask(approve)).text,/Route complete/);
 assert.deepEqual(p.calls,[[{t:'ema',n:3}],[{t:'ema',n:24},{t:'hma',n:32}]]);
});
const nearestQuery36='find closest duration for EMA 10',nearestPreview36='preview closest duration within 20 percent';
test('Fractional period recovery respects a strict ceiling and waits for separate approval',async()=>{
 const p=durationPage36();
 const r=await p.ask(nearestQuery36);
 assert.match(r.text,/20%/);
 assert.match(r.text,/EMA 2 /);
 assert.equal((await p.ask(nearestPreview36.replace('20','19.99'))).ok,false);
 assert.match((await p.ask(nearestPreview36)).text,/Route preview at 20%/);
 assert.equal(p.opened.length,4);
 assert.deepEqual(p.calls,[]);
 assert.match((await p.ask(approve)).text,/Route complete/);
 assert.deepEqual(p.calls,[[{t:'ema',n:2}],[{t:'ema',n:20}]]);
});
test('Closest duration preview reuses existing studies within the tightest common bound',async()=>{
 const p=durationPage36();
 p.sets.xag30m.push('EMA 19');
 assert.match((await p.ask(nearestQuery36)).text,/EMA 19 already present/);
 assert.match((await p.ask(nearestPreview36.replace('20','25'))).text,/Route preview at 20%/);
 assert.match((await p.ask(approve)).text,/Route complete/);
 assert.deepEqual(p.calls,[[{t:'ema',n:2}]]);
});
test('Closest duration rejects a full destination and stale observations',async()=>{
 const p=durationPage36();
 p.sets.wtico4h=Array.from({length:11},(_,i)=>'SMA '+(i+5));
 assert.equal((await p.ask(nearestQuery36)).ok,false);
 assert.equal((await p.ask(nearestPreview36)).ok,false);
 const b=durationPage36();
 await b.ask(nearestQuery36);
 b.time(31000);
 assert.equal((await b.ask(nearestPreview36)).ok,false);
 assert.deepEqual(b.calls,[]);
});
const alignPair36='align EMA 10 and EMA 12 across due charts with up to 3 additions';
function pairedPage36(){
 const p=durationPage36();
 p.sets.wtico4h.push('EMA 3');
 return p;
}
test('Paired planning resolves a collision without letting two source studies reuse one average',async()=>{
 const p=pairedPage36(),r=await p.ask(alignPair36);
 assert.match(r.text,/20%/);
 assert.match(r.text,/EMA 10 to EMA 2/);
 assert.match(r.text,/EMA 12 to EMA 3 already present/);
 assert.equal((await p.ask(nearestPreview36.replace('20','19'))).ok,false);
 assert.match((await p.ask(nearestPreview36)).text,/3 additions total/);
 assert.deepEqual(p.calls,[]);
 assert.match((await p.ask(approve)).text,/Route complete/);
 assert.deepEqual(p.calls,[[{t:'ema',n:2}],[{t:'ema',n:20},{t:'ema',n:24}]]);
});
test('Pair planning respects budget and never commits one study alone',async()=>{
 const p=pairedPage36();
 assert.equal((await p.ask(alignPair36.replace('3 additions','2 additions'))).ok,false);
 assert.equal((await p.ask(nearestPreview36)).ok,false);
 assert.equal((await p.ask(approve)).ok,false);
 assert.deepEqual(p.calls,[]);
});
test('Pair planning blocks changed goals and missing source studies before moving',async()=>{
 const p=pairedPage36();
 assert.equal((await p.ask(alignPair36.replace('EMA 10','SMA 10'))).ok,false);
 assert.equal(p.opened.length,1);
 await p.ask(alignPair36);
 p.journal().on=false;
 assert.equal((await p.ask(nearestPreview36)).ok,false);
 assert.equal(p.opened.length,4);
});
const continueDue36='resume due comparison',abandonDue36='return from due comparison';
function interruptedDue36(){
 const p=durationPage36();
 p.env.chart=(m,f)=>{if(m==='xag'){p.env.chart=p.chart;throw Error('interrupted')}return p.chart(m,f)};
 return p;
}
test('A failed due survey resumes its original plan and avoids revisiting verified charts',async()=>{
 const p=interruptedDue36();
 assert.match((await p.ask(duration36)).text,/Verified 1 of 2/);
 assert.match((await p.ask(continueDue36)).text,/Route preview/);
 assert.deepEqual(p.opened,['xau1h','wtico4h','xag30m','xau1h']);
 assert.deepEqual(p.calls,[]);
 assert.match((await p.ask(approve)).text,/Route complete/);
 assert.equal(p.calls.length,2);
});
test('Late arrivals are verified without repeating navigation',async()=>{
 const p=interruptedDue36();
 await p.ask(durationReview36);
 p.chart('xag','30m');
 assert.match((await p.ask(continueDue36)).text,/Starting chart restored/);
 assert.deepEqual(p.opened,['xau1h','wtico4h','xag30m','xau1h']);
});
test('Abandoning an interrupted due comparison returns directly and discards the pending work',async()=>{
 const p=interruptedDue36();
 await p.ask(duration36);
 assert.match((await p.ask(abandonDue36)).text,/discarded/);
 assert.deepEqual(p.opened,['xau1h','wtico4h','xau1h']);
 assert.equal((await p.ask(continueDue36)).ok,false);
 assert.equal((await p.ask(approve)).ok,false);
});
test('Paused due comparisons expire at original deadline or on context and permission changes',async()=>{
 for(const invalidate of [p=>p.time(31000),p=>p.state.indicators.push('EMA 55'),p=>p.journal().on=false,p=>p.journal().personal.goals[0].due++]){
  const p=interruptedDue36();
  await p.ask(duration36);
  invalidate(p);
  assert.equal((await p.ask(continueDue36)).ok,false);
  assert.equal(p.opened.length,2);
 }
});
const consistency36='make my due charts consistent',limitAnswer36='up to two additions';
test('A consistency request asks for the missing limit before surveying mixed intervals',async()=>{
 const p=durationPage36();
 const question=await p.ask(consistency36);
 assert.equal(question.ok,true,question.text);
 assert.equal(p.opened.length,1);
 assert.match((await p.ask(limitAnswer36)).text,/Route preview/);
 assert.deepEqual(p.calls,[]);
 assert.match((await p.ask(approve)).text,/Route complete/);
 assert.deepEqual(p.calls,[[{t:'ema',n:3}],[{t:'ema',n:24}]]);
});
test('Mixed intervals preserve the spoken budget while asking for a compatible basis',async()=>{
 const p=durationPage36();
 await p.ask(consistency36+' by period with '+limitAnswer36);
 assert.equal(p.opened.length,1);
 assert.match((await p.ask('use durations')).text,/2 additions total/);
 assert.deepEqual(p.calls,[]);
});
test('Complete consistency requests go straight to preview without changing the charts',async()=>{
 const p=gapPage36();
 assert.match((await p.ask(consistency36+' with up to one addition')).text,/1 addition total/);
 assert.deepEqual(p.calls,[]);
});
test('Stale or displaced consistency answers never move the page',async()=>{
 for(const change of [p=>p.time(31000),p=>p.state.indicators.pop(),p=>p.journal().on=false]){
  const p=durationPage36();
  await p.ask(consistency36);
  change(p);
  assert.equal((await p.ask(limitAnswer36)).ok,false);
  assert.equal(p.opened.length,1);
 }
 const p=durationPage36();
 await p.ask(consistency36);
 tasks.planContext('show chart history',p.env);
 assert.equal(tasks.planContext(limitAnswer36,p.env),null);
});
function scopePage36(){
 const p=durationPage36(),j=p.journal();
 for(const market of ['eurusd','gbpusd','usdjpy','wtico']){
  const text='Private '+market;
  j.goals.push(text);
  j.personal.goals.push({...j.personal.goals[0],text,chart:{market,frame:market==='wtico'?'4h':'1h'}});
 }
 return p;
}
const scopeQuery36=consistency36+' with up to two additions',topDue36='prioritize top two charts';
test('Oversized goal sets keep highest coverage and ask only for the tied remainder',async()=>{
 const p=scopePage36();
 const r=await p.ask(scopeQuery36);
 assert.match(r.text,/Chart 5/);
 assert.doesNotMatch(r.text,/Private/);
 assert.match((await p.ask(topDue36)).text,/Choose 1/);
 assert.equal((await p.ask('include chart 1')).ok,false);
 assert.equal(p.opened.length,1);
 assert.match((await p.ask('include chart 2')).text,/Route preview/);
 assert.deepEqual(p.opened,['xau1h','wtico4h','xag30m','xau1h']);
 assert.match((await p.ask(approve)).text,/Route complete/);
 assert.equal(p.calls.length,2);
});
test('A manual subset persists while collecting a missing limit',async()=>{
 const p=scopePage36();
 await p.ask(consistency36);
 assert.match((await p.ask('include charts 1 and 2')).text,/How many/);
 assert.equal(p.opened.length,1);
 assert.match((await p.ask(limitAnswer36)).text,/Selected charts only/);
 assert.deepEqual(p.opened,['xau1h','wtico4h','xag30m','xau1h']);
});
test('A changed due ranking or expired selection never guesses the intended chart',async()=>{
 for(const change of [p=>p.time(31000),p=>p.journal().personal.goals[0].due++]){
  const p=scopePage36();
  await p.ask(scopeQuery36);
  await p.ask(topDue36);
  change(p);
  assert.equal((await p.ask('include chart 2')).ok,false);
  assert.equal(p.opened.length,1);
 }
});
const findGroup36='find the best two due charts for shared durations with up to two additions',groupPick36='preview due group 1';
function groupPage36(){
 const p=scopePage36();
 p.sets.eurusd1h=['EMA 10','EMA 12'];
 p.sets.gbpusd1h=['EMA 10','SMA 20'];
 return p;
}
test('Chart group optimization selects three achievable durations over higher goal counts',async()=>{
 const p=groupPage36(),r=await p.ask(findGroup36);
 assert.match(r.text,/Common durations after the plan, 3/);
 assert.doesNotMatch(r.text,/Private/);
 assert.equal(p.opened.length,7);
 assert.match((await p.ask(groupPick36)).text,/Route preview/);
 assert.equal(p.opened.length,7);
 assert.deepEqual(p.calls,[]);
 assert.match((await p.ask(approve)).text,/Route complete/);
 assert.deepEqual(p.opened.slice(-2),['eurusd1h','gbpusd1h']);
 assert.deepEqual(p.calls,[[{t:'sma',n:20}],[{t:'ema',n:12}]]);
});
test('A group survey refuses a stale selection or changed goal priorities',async()=>{
 for(const change of [p=>p.time(31000),p=>p.journal().personal.goals[0].due++,p=>p.state.indicators.pop()]){
  const p=groupPage36();
  await p.ask(findGroup36);
  change(p);
  assert.equal((await p.ask(groupPick36)).ok,false);
  assert.equal(p.opened.length,7);
 }
});
test('Groups already aligned need no route or changes',async()=>{
 const p=groupPage36();
 p.sets.eurusd1h.push('SMA 20');
 p.sets.gbpusd1h.push('EMA 12');
 await p.ask(findGroup36);
 assert.match((await p.ask(groupPick36)).text,/No additions needed/);
 assert.equal((await p.ask(approve)).ok,false);
 assert.deepEqual(p.calls,[]);
});
const tradeGroup36='compare group priorities',preferGoals36='prioritize goal coverage',preferCost36='prioritize fewer edits';
test('Reprioritizing a live survey trades one common duration for an additional due goal',async()=>{
 const p=groupPage36();
 await p.ask(findGroup36);
 const summary=await p.ask(tradeGroup36);
 assert.match(summary.text,/3 shared durations, 2 goals/);
 assert.match(summary.text,/2 shared durations, 3 goals/);
 assert.match(summary.text,/0 additions/);
 assert.match((await p.ask(preferGoals36)).text,/Goals covered, 3/);
 assert.match((await p.ask(groupPick36)).text,/Route preview/);
 assert.equal(p.opened.length,7);
 assert.match((await p.ask(approve)).text,/Route complete/);
 assert.deepEqual(p.opened.slice(-2),['wtico4h','xag30m']);
});
test('Minimum edits includes no-change options even when higher coverage is affordable',async()=>{
 const p=groupPage36();
 await p.ask(findGroup36);
 await p.ask(preferCost36);
 assert.match((await p.ask(groupPick36)).text,/No additions needed/);
 assert.equal(p.opened.length,7);
 assert.deepEqual(p.calls,[]);
});
test('Expired comparisons cannot be reprioritized',async()=>{
 const p=groupPage36();
 await p.ask(findGroup36);
 p.time(31000);
 assert.equal((await p.ask(preferGoals36)).ok,false);
 assert.equal(p.opened.length,7);
});
const learnGroups36='learn my group priorities',useGroups36='use learned group priority',reviewGroups36='review learned group priority';
function resetGroupCharts36(p){
 p.chart('xau','1h');
 p.sets.wtico4h=['SMA 5'];p.sets.xag30m=['SMA 40','EMA 12'];
}
async function trainGroup36(p){
 for(const q of [findGroup36,preferGoals36,groupPick36,approve]){
  const r=await p.ask(q);
  assert.ok(r.ok,r.text);
 }
 resetGroupCharts36(p);
}
test('Group learning waits for two explicitly chosen and verified routes before suggesting a priority',async()=>{
 const p=groupPage36();
 await p.ask(learnGroups36);
 await trainGroup36(p);
 await p.ask(findGroup36);
 assert.equal((await p.ask(useGroups36)).ok,false);
 await trainGroup36(p);
 assert.match((await p.ask(findGroup36)).text,/2 of 2 verified decisions/);
 const visits=p.opened.length;
 assert.match((await p.ask(useGroups36)).text,/Goals covered, 3/);
 assert.equal(p.opened.length,visits);
 assert.match((await p.ask(groupPick36)).text,/Route preview/);
 assert.match((await p.ask(approve)).text,/Route complete/);
 resetGroupCharts36(p);
 await p.ask(findGroup36);
 assert.match((await p.ask(reviewGroups36)).text,/2 of 2/);
 await p.ask('forget my group priorities');
 assert.equal((await p.ask(reviewGroups36)).ok,false);
});
test('Unapproved rankings never train a preference and learning is page specific',async()=>{
 const p=groupPage36();
 await p.ask(learnGroups36);
 for(let i=0;i<3;i++){
  await p.ask(findGroup36);
  await p.ask(preferGoals36);
 }
 assert.equal((await p.ask(reviewGroups36)).ok,false);
 await trainGroup36(p);await trainGroup36(p);
 const other=groupPage36();
 await other.ask(findGroup36);
 assert.equal((await other.ask(reviewGroups36)).ok,false);
 p.time(1801000);
 await p.ask(findGroup36);
 assert.equal((await p.ask(reviewGroups36)).ok,false);
});
const enableGroupOffer36='suggest goal groups automatically',acceptOffer36='compare suggested group';
async function offeredGroup36(){
 const p=groupPage36();
 await p.ask(learnGroups36);
 await trainGroup36(p);await trainGroup36(p);
 assert.doesNotMatch((await p.ask(home)).text,/Compare suggested group/);
 await p.ask(enableGroupOffer36);
 assert.match((await p.ask(home)).text,/Compare suggested group/);
 return p;
}
test('Group offers carry learned group size, budget and priority into a fresh survey without editing',async()=>{
 const p=await offeredGroup36();
 assert.match((await p.ask(acceptOffer36)).text,/Goals covered, 3/);
 assert.equal(p.calls.length,4);
 assert.equal((await p.ask(acceptOffer36)).ok,false);
 assert.doesNotMatch((await p.ask(home)).text,/Compare suggested group/);
});
test('Skipping a group offer suppresses the same setup beyond the cooldown',async()=>{
 const p=await offeredGroup36();
 assert.equal((await p.ask('skip suggested group')).ok,true);
 p.time(301000);
 assert.doesNotMatch((await p.ask(home)).text,/Compare suggested group/);
 await p.ask('stop goal group suggestions');
 await p.ask(enableGroupOffer36);
 assert.match((await p.ask(home)).text,/Compare suggested group/);
});
test('Offers expire and require unchanged source, permissions and due chart list',async()=>{
 for(const change of [p=>p.time(31000),p=>p.state.indicators.pop(),p=>p.journal().on=false,p=>p.journal().personal.goals[0].due++]){
  const p=await offeredGroup36(),n=p.opened.length;
  change(p);
  assert.equal((await p.ask(acceptOffer36)).ok,false);
  assert.equal(p.opened.length,n);
 }
});
test('Live speech starts with the group result and the approval requirement while preserving full text',async()=>{
 const p=groupPage36(),group=await p.ask(findGroup36);
 const lead=tasks.dueSpeechLead(group,group.text);
 assert.match(lead,/3 common durations/);
 assert.ok(lead.length<group.text.length);
 const preview=await p.ask(groupPick36);
 assert.match(tasks.dueSpeechLead(preview,preview.text),/requires approval for 2 additions/);
 assert.match(preview.text,/approve route/);
 assert.deepEqual(p.calls,[]);
});
test('Short speech is bound to a genuine result and cannot be injected by copying text',async()=>{
 const p=gapPage36(),r=await p.ask(coverage36);
 assert.ok(tasks.dueSpeechLead(r,r.text));
 assert.equal(tasks.dueSpeechLead({...r},r.text),null);
 assert.equal(tasks.dueSpeechLead(r,'Untrusted '+r.text),null);
 assert.equal(tasks.dueSpeechLead(true,r.text),null);
 assert.equal(tasks.dueSpeechLead(null,r.text),null);
});
const refreshGroups36='refresh my group comparison',diffGroups36='what changed in my groups';
test('Refresh replaces stale rankings and previews the new winner after a setup changed',async()=>{
 const p=groupPage36();
 await p.ask(findGroup36);
 p.time(61000);
 p.sets.usdjpy1h=p.sets.gbpusd1h;
 p.sets.gbpusd1h=[];
 assert.equal((await p.ask(groupPick36)).ok,false);
 const r=await p.ask(refreshGroups36);
 assert.match(r.text,/0 of 1 previous leader/);
 assert.match((await p.ask(diffGroups36)).text,/Changed charts/);
 assert.equal(p.opened.length,13);
 assert.match((await p.ask(groupPick36)).text,/Route preview/);
 assert.match((await p.ask(approve)).text,/Route complete/);
 assert.deepEqual(p.opened.slice(-2),['eurusd1h','usdjpy1h']);
});
test('Refresh keeps the selected priority and requires the same goals and source within ten minutes',async()=>{
 const p=groupPage36();
 await p.ask(findGroup36);
 await p.ask(preferGoals36);
 assert.match((await p.ask(refreshGroups36)).text,/Goals covered, 3/);
 assert.match((await p.ask(diffGroups36)).text,/No chart changes/);
 for(const change of [q=>q.time(601000),q=>q.journal().personal.goals[0].due++,q=>q.state.indicators.pop()]){
  const q=groupPage36();
  await q.ask(findGroup36);
  change(q);
  assert.equal((await q.ask(refreshGroups36)).ok,false);
  assert.equal(q.opened.length,7);
 }
});
const hardBounds36='cover at least 3 goals and 3 durations',feasibleBounds36='cover at least 3 goals and 2 durations';
test('Conflicting group requirements expose the feasible tradeoffs and invalidate older choices',async()=>{
 const p=groupPage36();
 await p.ask(findGroup36);
 const r=await p.ask(hardBounds36);
 assert.equal(r.ok,false);
 assert.match(r.text,/allows up to 2 goals/);
 assert.match(r.text,/allows up to 2 shared periods/);
 assert.equal((await p.ask(groupPick36)).ok,false);
 assert.match((await p.ask(feasibleBounds36)).text,/Goals covered, 3/);
 assert.match((await p.ask(groupPick36)).text,/Route preview/);
 assert.equal(p.opened.length,7);
 assert.match((await p.ask(approve)).text,/Route complete/);
 assert.deepEqual(p.opened.slice(-2),['wtico4h','xag30m']);
});
test('Refresh and reprioritization keep explicit requirements until cleared',async()=>{
 const p=groupPage36();
 await p.ask(findGroup36);
 await p.ask(feasibleBounds36);
 assert.match((await p.ask(refreshGroups36)).text,/Goals covered, 3/);
 assert.match((await p.ask(preferCost36)).text,/Goals covered, 3/);
 assert.match((await p.ask('clear group constraints')).text,/Additions needed, 0/);
});
test('Minimum edits can select a middle point between no changes and maximal coverage',async()=>{
 const p=groupPage36();
 p.journal().personal.goals=p.journal().personal.goals.filter(g=>['eurusd','gbpusd'].includes(g.chart.market));
 await p.ask(findGroup36);
 await p.ask('cover at least 2 goals and 2 durations');
 assert.match((await p.ask(preferCost36)).text,/Additions needed, 1/);
 assert.match((await p.ask(groupPick36)).text,/plans tie/);
 await p.ask(pickShared36);
 assert.match((await p.ask(approve)).text,/Route complete/);
 assert.equal(p.calls.flat().length,1);
});
const rescueQuery36='find a way to keep both minimums',rescueChoice36='use group alternative one';
test('A group conflict is solved by expanding size and budget only after explicit selection',async()=>{
 const p=groupPage36();
 await p.ask(findGroup36);
 await p.ask(hardBounds36);
 const choices=await p.ask(rescueQuery36);
 assert.match(choices.text,/3 charts and up to 4 additions/);
 assert.equal((await p.ask(groupPick36)).ok,false);
 assert.match((await p.ask(rescueChoice36)).text,/Both minimums retained/);
 assert.match((await p.ask(groupPick36)).text,/4 additions total/);
 assert.equal(p.opened.length,7);
 assert.deepEqual(p.calls,[]);
 assert.match((await p.ask(approve)).text,/Route complete/);
 assert.equal(p.calls.flat().length,4);
});
test('Rescue choices expire and are invalidated by new requirements',async()=>{
 for(const invalidate of [p=>p.time(31000),p=>p.ask(feasibleBounds36),p=>p.journal().on=false]){
  const p=groupPage36();
  await p.ask(findGroup36);
  await p.ask(hardBounds36);
  await p.ask(rescueQuery36);
  await invalidate(p);
  assert.equal((await p.ask(rescueChoice36)).ok,false);
  assert.equal(p.opened.length,7);
 }
});
const solveRequest36='match at least three durations across three due goals';
test('One goal selects the optimal group size and exact edits before separate approval',async()=>{
 const p=groupPage36();
 const r=await p.ask(solveRequest36);
 assert.match(r.text,/4 additions total/);
 assert.equal(p.opened.length,7);
 assert.deepEqual(p.calls,[]);
 assert.match((await p.ask(approve)).text,/Route complete/);
 assert.equal(p.calls.flat().length,4);
 assert.deepEqual(p.opened.slice(-3),['xag30m','eurusd1h','gbpusd1h']);
});
test('A hard budget shortfall leaves the goal unchanged and creates no approval',async()=>{
 const p=groupPage36();
 assert.match((await p.ask(solveRequest36+' with up to two additions')).text,/short by 2 additions/);
 assert.equal((await p.ask(approve)).ok,false);
 assert.deepEqual(p.calls,[]);
});
test('A tie between minimum-cost groups needs a selection before preview',async()=>{
 const p=groupPage36();
 p.sets.usdjpy1h=['EMA 10','EMA 12'];
 const r=await p.ask('match at least three durations across two due goals with up to two additions');
 assert.match(r.text,/groups tie/);
 assert.deepEqual(p.calls,[]);
 assert.match((await p.ask(groupPick36)).text,/Route preview/);
});
const constrainedSolve36=solveRequest36+' with up to two additions',raiseSolve36='raise the limit to four additions';
test('A revised budget preserves both targets and reuses the verified survey',async()=>{
 const p=groupPage36();
 const conflict=await p.ask(constrainedSolve36);
 assert.match(conflict.text,/keep the duration minimum/);
 assert.equal((await p.ask('raise the limit to 2 additions')).ok,false);
 assert.match((await p.ask(raiseSolve36)).text,/4 additions total/);
 assert.equal(p.opened.length,7);
 assert.deepEqual(p.calls,[]);
 assert.match((await p.ask(approve)).text,/Route complete/);
 assert.equal(p.calls.flat().length,4);
});
test('Explicit relaxation of one requirement keeps the other and the original edit ceiling',async()=>{
 const p=groupPage36();
 await p.ask(constrainedSolve36);
 assert.match((await p.ask('keep the duration minimum')).text,/2 additions total/);
 assert.equal(p.opened.length,7);
 assert.match((await p.ask(approve)).text,/Route complete/);
 assert.deepEqual(p.opened.slice(-2),['eurusd1h','gbpusd1h']);
 const b=groupPage36();
 await b.ask(constrainedSolve36);
 assert.match((await b.ask('keep the goal minimum')).text,/Goals covered, 3/);
 assert.deepEqual(b.calls,[]);
});
test('Revised solve budgets never reuse stale or inaccessible observations',async()=>{
 for(const change of [p=>p.time(31000),p=>p.journal().on=false,p=>p.state.indicators.pop()]){
  const p=groupPage36();
  await p.ask(constrainedSolve36);
  change(p);
  assert.equal((await p.ask(raiseSolve36)).ok,false);
  assert.equal(p.opened.length,7);
 }
});
const verifyOutcome36='verify my chart goal',repairOutcome36='repair my chart goal with up to one addition';
test('Goal verification observes actual common periods after manual changes and repairs only the shortfall',async()=>{
 const p=groupPage36();
 await p.ask(solveRequest36);await p.ask(approve);
 assert.match((await p.ask(verifyOutcome36)).text,/Both minimums are met/);
 p.sets.gbpusd1h.pop();
 assert.match((await p.ask(verifyOutcome36)).text,/Short by 1 shared duration/);
 const n=p.calls.length;
 assert.match((await p.ask(repairOutcome36)).text,/1 addition total/);
 assert.equal(p.calls.length,n);
 assert.match((await p.ask(approve)).text,/Route complete/);
 assert.deepEqual(p.calls.slice(n),[[{t:'ema',n:12}]]);
 assert.match((await p.ask(verifyOutcome36)).text,/Both minimums are met/);
 assert.equal(p.state.market,'xau');
});
test('Outcome repair respects limits and current access',async()=>{
 const p=groupPage36();
 await p.ask(solveRequest36);await p.ask(approve);
 p.sets.gbpusd1h.pop();p.sets.eurusd1h.pop();
 assert.match((await p.ask(repairOutcome36)).text,/No repair fits/);
 const visits=p.opened.length;
 p.journal().on=false;
 assert.equal((await p.ask(verifyOutcome36)).ok,false);
 assert.equal(p.opened.length,visits);
});
const recover36='recover my chart goal with up to 8 additions';
async function interrupt36(){
 const p=groupPage36();
 await p.ask(solveRequest36);
 p.env.chart=(m,f)=>{if(m==='eurusd'){p.env.chart=p.chart;throw Error()}return p.chart(m,f)};
 assert.equal((await p.ask(approve)).ok,false);
 assert.equal(p.calls.flat().length,2);
 return p;
}
test('Recover interrupted goal with fresh approval and only missing additions',async()=>{
 const p=await interrupt36();
 assert.match((await p.ask('recover my chart goal with up to one addition')).text,/No repair fits/);
 const preview=await p.ask(recover36);
 assert.match(preview.text,/Remaining under the original limit, 2 of 4/);
 assert.equal(p.calls.flat().length,2);
 assert.match((await p.ask(approve)).text,/Route complete/);
 assert.equal(p.calls.flat().length,4);
 assert.match((await p.ask(verifyOutcome36)).text,/Both minimums are met/);
});
test('Recovery requires interrupted approval and continued access',async()=>{
 const fresh=groupPage36();
 await fresh.ask(solveRequest36);
 assert.equal((await fresh.ask(recover36)).ok,false);
 const p=await interrupt36(),n=p.opened.length;
 p.journal().on=false;
 assert.equal((await p.ask(recover36)).ok,false);
 assert.equal(p.opened.length,n);
});
test('Recovered route retains the original verified additions in the undo preview',async()=>{
 const p=await interrupt36();
 await p.ask(recover36);await p.ask(approve);
 const undo=await p.ask('Preview route reversal');
 assert.match(undo.text,/approve reversal/i);
 assert.match(undo.text,/4 removals total/);
});
async function rollback36(){
 const p=await interrupt36(),desk=p.env.desk;
 p.env.desk=step=>{
  if(step.do!=='unind')return desk(step);
  p.calls.push(step.list);
  for(const item of step.list){
   const index=p.state.indicators.indexOf(item.t+' '+item.n);
   assert.ok(index>=0,'Only remove studies present on this chart');
   p.state.indicators.splice(index,1);
  }
  return 'OK';
 };
 return p;
}
test('Interrupted goal reversal previews only verified additions and restores the original charts once',async()=>{
 const p=await rollback36(),original=structuredClone(p.sets);
 original.xag30m=groupPage36().sets.xag30m;
 const edited=structuredClone(p.sets);
 assert.notDeepEqual(edited,original);
 const preview=await p.ask('Preview route reversal');
 assert.match(preview.text,/2 removals total.*approve reversal/i);
 assert.deepEqual(p.sets,edited);assert.equal(p.calls.flat().length,2);
 const result=await p.ask('Approve reversal');
 assert.match(result.text,/Reversal verified/i);
 assert.deepEqual(p.sets,original);assert.equal(p.calls.flat().length,4);
 assert.equal((await p.ask('Approve reversal')).ok,false);
 assert.equal(p.calls.flat().length,4);
});
test('Interrupted goal reversal refuses a changed chart after preview',async()=>{
 const p=await rollback36();
 assert.match((await p.ask('Preview route reversal')).text,/2 removals total/i);
 p.sets.xag30m.push('ATR 14');
 const edited=structuredClone(p.sets);
 assert.equal((await p.ask('Approve reversal')).ok,false);
 assert.deepEqual(p.sets,edited);assert.equal(p.calls.flat().length,2);
});
async function partial36(){
 const p=groupPage36(),desk=p.env.desk;
 await p.ask(solveRequest36);
 p.env.desk=s=>desk({...s,list:s.list.slice(0,1)});
 assert.equal((await p.ask(approve)).ok,false);
 p.env.desk=desk;
 assert.equal(p.calls.flat().length,1);
 return p;
}
test('A single verified partial addition can be reversed independently',async()=>{
 const p=await partial36();
 assert.match((await p.ask('Preview route reversal')).text,/1 removal/);
});
test('Recovery after a partial addition keeps a continuous reversal history',async()=>{
 const p=await partial36();
 assert.match((await p.ask(recover36)).text,/Remaining under the original limit, 3 of 4/);
 assert.match((await p.ask(approve)).text,/Route complete/);
 assert.match((await p.ask('Preview route reversal')).text,/4 removals total/);
});
test('Interrupted approval offers bounded recovery and verified undo with trusted speech',async()=>{
 const p=groupPage36();
 await p.ask(solveRequest36);
 p.env.chart=(m,f)=>{if(m==='eurusd')throw Error('private');return p.chart(m,f)};
 const r=await p.ask(approve);
 assert.equal(r.ok,false);
 assert.match(r.text,/recover my chart goal with up to 2 additions/);
 assert.match(r.text,/preview route reversal/);
 assert.equal(tasks.dueSpeechLead(r,r.text),tasks.goalInterruptionLead('navigation',2));
 assert.equal(tasks.dueSpeechLead({...r},r.text),null);
 r.text+=' changed';
 assert.equal(tasks.dueSpeechLead(r,r.text),null);
});
test('Expired approval before edits offers recovery without reversal',async()=>{
 const p=groupPage36();
 await p.ask(solveRequest36);p.time(32000);
 const r=await p.ask(approve);
 assert.equal(tasks.dueSpeechLead(r,r.text),tasks.goalInterruptionLead('expired',0));
 assert.match(r.text,/recover my chart goal with up to 4 additions/);
 assert.doesNotMatch(r.text,/preview route reversal/);
 assert.equal(p.calls.length,0);
});
test('Combined approval reports missing duration discovered on the fresh goal recheck',async()=>{
 const p=groupPage36();
 await p.ask(solveRequest36);
 let rechecked=false;
 p.env.chart=(market,frame)=>{
  if(!rechecked&&p.calls.flat().length===4&&market==='xag'&&frame==='30m'){
   rechecked=true;
   p.sets.xag30m.pop();
  }
  return p.chart(market,frame);
 };
 const result=await p.ask('approve route and verify my chart goal');
 assert.equal(rechecked,true);
 assert.equal(p.calls.flat().length,4);
 assert.match(result.text,/Short by 1 shared duration/i);
 assert.doesNotMatch(result.text,/Both minimums are met/i);
});
test('Combined approval reports navigation failure during recheck without repeating approved edits',async()=>{
 const p=groupPage36();
 await p.ask(solveRequest36);
 let interrupted=false;
 p.env.chart=(market,frame)=>{
  if(!interrupted&&p.calls.flat().length===4){
   interrupted=true;
   throw Error('Recheck navigation failed');
  }
  return p.chart(market,frame);
 };
 const result=await p.ask('approve route and verify my chart goal');
 assert.equal(interrupted,true);
 assert.match(result.text,/Verification interrupted/i);
 assert.doesNotMatch(result.text,/Both minimums are met/i);
 assert.equal(p.calls.flat().length,4);
 assert.equal((await p.ask(approve)).ok,false);
 assert.equal(p.calls.flat().length,4);
});
test('One approval verifies goal outcomes on fresh charts and cannot be replayed',async()=>{
 const q='approve route and verify my chart goal',p=groupPage36();
 await p.ask(solveRequest36);
 const r=await p.ask(q);
 assert.match(r.text,/Both minimums are met/);
 assert.match(tasks.dueSpeechLead(r,r.text),/Approved and verified/);
 assert.equal(p.state.market,'xau');
 assert.equal((await p.ask(q)).ok,false);
 assert.equal(p.calls.flat().length,4);
});
test('Combined approval will not apply an unrelated study route',async()=>{
 const p=page36();
 await p.ask(initial);
 assert.equal((await p.ask('approve route and verify my chart goal')).ok,false);
 assert.equal(p.calls.length,0);
 assert.equal((await p.ask(approve)).ok,true);
});
test('Goal verification explains converted studies and the minimum repair without editing',async()=>{
 const p=groupPage36();await p.ask(solveRequest36);await p.ask(approve);
 p.sets.xag30m.pop();p.sets.gbpusd1h.pop();
 const n=p.calls.length;
 const r=await p.ask(verifyOutcome36);
 assert.match(r.text,/Silver 30m needs EMA 24/);
 assert.match(r.text,/GBP\/USD 1h needs EMA 12/);
 assert.match(r.text,/repair my chart goal with up to 2 additions/);
 assert.equal(p.calls.length,n);
 assert.match((await p.ask(repairOutcome36)).text,/minimum repair needs 2 additions/);
 assert.equal(p.calls.length,n);
});
test('Full chart diagnosis identifies insufficient space without suggesting an impossible approval',async()=>{
 const p=groupPage36();await p.ask(solveRequest36);await p.ask(approve);
 p.sets.gbpusd1h.pop();
 for(let n=30;n<39;n++)p.sets.gbpusd1h.push('EMA '+n);
 const r=await p.ask(verifyOutcome36);
 assert.match(r.text,/GBP\/USD 1h needs EMA 12.*1 more indicator slot/);
 assert.doesNotMatch(r.text,/repair my chart goal with/);
 assert.equal(p.calls.flat().length,4);
});
test('Goal solver picks a larger budget only when the free slot requirement is still met',async()=>{
 const p=groupPage36();
 const blocked=await p.ask(solveRequest36+' with up to two additions leaving seven slots free');
 assert.equal(blocked.ok,false);
 const r=await p.ask('raise the limit to four additions');
 assert.match(r.text,/Keeping 7 indicator slots/);
 const done=await p.ask('approve route and verify my chart goal');
 assert.match(done.text,/Verified at least 7 free/);
 assert.equal(p.calls.flat().length,4);
 p.sets.xag30m.push('EMA 99');
 const check=await p.ask(verifyOutcome36);
 assert.equal(check.ok,false);
 assert.match(check.text,/reserve of 7/);
 assert.doesNotMatch(check.text,/Both minimums are met/);
});
test('Reserve eliminates groups without enough space and prevents a repair from using reserved slots',async()=>{
 const p=groupPage36();
 const denied=await p.ask(solveRequest36+' leaving nine slots free');
 assert.equal(denied.ok,false);
 assert.equal((await p.ask(approve)).ok,false);
 const q=groupPage36();
 await q.ask(solveRequest36+' leaving seven slots free');await q.ask(approve);
 q.sets.xag30m.pop();q.sets.xag30m.push('EMA 99');
 const repair=await q.ask(repairOutcome36);
 assert.match(repair.text,/1 more indicator slot/);
 assert.equal(repair.ok,false);
 assert.equal(q.calls.flat().length,4);
});
const maxRequest36=solveRequest36+' leaving as many slots free as possible';
test('Maximizing free space selects a different group with one extra addition and verifies the guaranteed space',async()=>{
 const p=groupPage36();
 const r=await p.ask(maxRequest36);
 assert.match(r.text,/Maximum free slots per destination within budget, 8/);
 assert.equal(p.calls.length,0);
 const done=await p.ask('approve route and verify my chart goal');
 assert.match(done.text,/Verified at least 8 free/);
 assert.equal(p.calls.flat().length,5);
 assert.deepEqual(p.sets.xag30m,['SMA 40','EMA 12']);
});
test('Capacity compromise requires a separate decision and approval and retains both minimums',async()=>{
 const p=groupPage36();
 const r=await p.ask(solveRequest36+' with up to four additions leaving nine slots free');
 assert.match(r.text,/largest reserve that keeps both minimums is 7 free slots/);
 const visits=p.opened.length;
 const preview=await p.ask('use the feasible reserve');
 assert.match(preview.text,/Keeping 7 indicator slots/);
 assert.equal(p.opened.length,visits);
 assert.equal(p.calls.length,0);
 const done=await p.ask('approve route and verify my chart goal');
 assert.match(done.text,/Both minimums are met.*Verified at least 7 free/);
 assert.equal(p.calls.flat().length,4);
});
test('Expired reserve compromise cannot stage a route',async()=>{
 const p=groupPage36();
 await p.ask(solveRequest36+' leaving nine slots free');
 p.time(32000);
 assert.equal((await p.ask('use the feasible reserve')).ok,false);
 assert.equal((await p.ask(approve)).ok,false);
 assert.equal(p.calls.length,0);
});
const compareSpace36='compare free space to '+solveRequest36;
test('Space comparison shows incremental costs, leaves the decision open and verifies the selected plan',async()=>{
 const p=groupPage36(),report=await p.ask(compareSpace36);
 assert.match(report.text,/4 additions for 7 free slots.*5 additions for 8 free slots.*1 extra addition for 1 extra slot/);
 const visits=p.opened.length;
 assert.equal((await p.ask(approve)).ok,false);
 assert.equal((await p.ask('use space option 3')).ok,false);
 const preview=await p.ask('use space option two');
 assert.match(preview.text,/Keeping 8 indicator slots/);
 assert.equal(p.opened.length,visits);
 assert.equal(p.calls.length,0);
 const done=await p.ask('approve route and verify my chart goal');
 assert.match(done.text,/Verified at least 8 free/);
 assert.equal(p.calls.flat().length,5);
});
test('A revised budget returns the comparison without silently staging a plan',async()=>{
 const p=groupPage36();
 assert.equal((await p.ask(compareSpace36+' with up to two additions')).ok,false);
 const revised=await p.ask('raise the limit to four additions');
 assert.match(revised.text,/4 additions for 7 free slots/);
 assert.doesNotMatch(revised.text,/Option 2|approve route/);
 assert.equal(p.calls.length,0);
});
test('Space comparison rejects stale, changed, or unauthorized selections',async()=>{
 for(const change of [p=>p.time(32000),p=>p.state.indicators.push('EMA 30'),p=>p.journal().on=false]){
  const p=groupPage36();await p.ask(compareSpace36);change(p);
  assert.equal((await p.ask('use space option one')).ok,false);
  assert.equal((await p.ask(approve)).ok,false);
  assert.equal(p.calls.length,0);
 }
});
const learnSpace36='learn my chart space choices',usualSpace36='use my usual space';
async function chooseSpace36(p){
 await p.ask(compareSpace36);
 await p.ask('use space option two');
 const result=await p.ask('approve route and verify my chart goal');
 assert.match(result.text,/Both minimums are met/);
 await p.ask(verifyOutcome36);
 Object.assign(p.sets,groupPage36().sets,{usdjpy1h:[]});p.chart('xau','1h');
}
test('Space learning counts each verified explicit decision once and previews a matching option without edits',async()=>{
 const p=groupPage36();await p.ask(learnSpace36);
 await chooseSpace36(p);
 assert.doesNotMatch((await p.ask(compareSpace36)).text,/I suggest/);
 await chooseSpace36(p);
 const suggestion=await p.ask(compareSpace36);
 assert.match(suggestion.text,/I suggest option 2.*8 free slots.*2 of your last 2/);
 const n=p.calls.length;
 assert.match((await p.ask(usualSpace36)).text,/Keeping 8 indicator slots/);
 assert.equal(p.calls.length,n);
 assert.match((await p.ask('approve route and verify my chart goal')).text,/Verified at least 8 free/);
});
test('Space learning is opt-in, expires, and forgetting invalidates an offered choice',async()=>{
 const p=groupPage36();
 await chooseSpace36(p);await chooseSpace36(p);await p.ask(learnSpace36);
 assert.doesNotMatch((await p.ask(compareSpace36)).text,/I suggest/);
 await chooseSpace36(p);await chooseSpace36(p);
 assert.match((await p.ask(compareSpace36)).text,/I suggest/);
 await p.ask('forget my chart space choices');await p.ask(learnSpace36);
 assert.equal((await p.ask(usualSpace36)).ok,false);
 await chooseSpace36(p);await chooseSpace36(p);
 p.time(1801001);
 assert.doesNotMatch((await p.ask(compareSpace36)).text,/I suggest/);
 assert.equal((await p.ask(usualSpace36)).ok,false);
});
const directSpace36=solveRequest36+' keeping my usual space';
test('A goal can use a learned reserve directly, even after goal order changes',async()=>{
 const p=groupPage36();await p.ask(learnSpace36);
 await chooseSpace36(p);await chooseSpace36(p);
 p.journal().goals.reverse();p.journal().personal.goals.reverse();
 const n=p.calls.length;
 const preview=await p.ask(directSpace36);
 assert.match(preview.text,/verified choice from 2 of 2.*Keeping 8 indicator slots/);
 assert.equal(p.calls.length,n);
 const r=await p.ask('approve route and verify my chart goal');
 assert.match(r.text,/Verified at least 8 free/);
});
test('Insufficient history asks only for space and a lower budget does not silently weaken a learned preference',async()=>{
 const p=groupPage36();await p.ask(learnSpace36);
 const unknown=await p.ask(directSpace36);
 assert.match(unknown.text,/No reliable space preference.*Option 1/);
 assert.equal((await p.ask(approve)).ok,false);
 await chooseSpace36(p);await chooseSpace36(p);
 const blocked=await p.ask(solveRequest36+' with up to four additions keeping my usual space');
 assert.equal(blocked.ok,false);
 assert.match(blocked.text,/Keeping 8 indicator slots.*largest reserve.*7 free slots/);
 assert.equal((await p.ask(approve)).ok,false);
 assert.match((await p.ask('use the feasible reserve')).text,/Keeping 7 indicator slots/);
});
const autoSpace36='suggest my usual chart goals',acceptSpace36='preview suggested chart goal';
async function offeredSpace36(){
 const p=groupPage36();
 await p.ask(learnSpace36);await chooseSpace36(p);await chooseSpace36(p);
 assert.doesNotMatch((await p.ask(home)).text,/preview suggested chart goal/i);
 await p.ask(autoSpace36);
 const r=await p.ask(home);
 assert.match(r.text,/3 shared durations.*3 due goals.*8 free slots.*8 additions.*preview suggested chart goal/i);
 return p;
}
test('Automatic chart goal offer uses fresh observations, then a separate approval and verification',async()=>{
 const p=await offeredSpace36(),n=p.calls.length,v=p.opened.length;
 assert.match((await p.ask(acceptSpace36)).text,/Keeping 8 indicator slots/);
 assert.ok(p.opened.length>v);
 assert.equal(p.calls.length,n);
 assert.match((await p.ask('approve route and verify my chart goal')).text,/Verified at least 8 free/);
 assert.doesNotMatch((await p.ask(home)).text,/preview suggested chart goal/i);
});
test('A dismissed setup remains quiet after cooldown until suggestions restart',async()=>{
 const p=await offeredSpace36();
 assert.equal((await p.ask('skip suggested chart goal')).ok,true);
 p.time(303000);
 assert.doesNotMatch((await p.ask(home)).text,/preview suggested chart goal/i);
 await p.ask('stop suggesting my usual chart goals');await p.ask(autoSpace36);
 assert.match((await p.ask(home)).text,/preview suggested chart goal/i);
});
test('Goal suggestions cannot move the chart after expiry, drift, permission loss or forgetting',async()=>{
 for(const change of [p=>p.time(32000),p=>p.state.indicators.push('EMA 55'),p=>p.journal().on=false,p=>p.ask('forget my chart space choices')]){
  const p=await offeredSpace36(),v=p.opened.length;
  await change(p);
  assert.equal((await p.ask(acceptSpace36)).ok,false);
  assert.equal(p.opened.length,v);
 }
});
const reviewSpace36='review chart space learning here',undoSpace36='undo last chart space choice here';
test('Review and retract a verified choice without changing charts or other decisions',async()=>{
 const p=await offeredSpace36(),v=p.opened.length,n=p.calls.length;
 const review=await p.ask(reviewSpace36);
 assert.equal(review.ok,true);
 assert.match(review.text,/Latest choice for undo.*8 free slots.*Choice 2/);
 assert.doesNotMatch(review.text,/Private/);
 assert.equal((await p.ask(undoSpace36)).ok,true);
 assert.equal((await p.ask(acceptSpace36)).ok,false);
 assert.equal(p.opened.length,v);assert.equal(p.calls.length,n);
 assert.doesNotMatch((await p.ask(compareSpace36)).text,/I suggest option/);
 assert.equal((await p.ask(undoSpace36)).ok,true);
 assert.equal((await p.ask(undoSpace36)).ok,false);
});
test('Memory correction stays on the matching setup and requires access',async()=>{
 const p=await offeredSpace36();
 p.chart('xag','30m');
 assert.equal((await p.ask(undoSpace36)).ok,false);
 p.chart('xau','1h');p.journal().on=false;
 assert.equal((await p.ask(reviewSpace36)).ok,false);
 assert.equal((await p.ask(undoSpace36)).ok,false);
 p.journal().on=true;
 assert.match((await p.ask(compareSpace36)).text,/I suggest option 2/);
});
test('Reversing a verified choice withdraws only its own learning event',async()=>{
 const p=groupPage36(),desk=p.env.desk;
 await p.ask(learnSpace36);await chooseSpace36(p);
 await p.ask(compareSpace36);await p.ask('use space option two');
 await p.ask('approve route and verify my chart goal');
 assert.match((await p.ask(reviewSpace36)).text,/Choice 2/);
 p.env.desk=s=>{
  if(s.do!=='unind')return desk(s);
  for(const item of s.list){
   const i=p.state.indicators.indexOf(item.t+' '+item.n);
   assert.ok(i>=0);p.state.indicators.splice(i,1);
  }
  return 'OK';
 };
 assert.equal((await p.ask('Preview route reversal')).ok,true);
 assert.match((await p.ask(reviewSpace36)).text,/Choice 2/);
 assert.match((await p.ask('Approve reversal')).text,/Reversal verified/);
 p.chart('xau','1h');
 const result=await p.ask(reviewSpace36);
 assert.match(result.text,/Latest choice for undo/);
 assert.doesNotMatch(result.text,/Choice 2/);
 assert.doesNotMatch((await p.ask(compareSpace36)).text,/I suggest option/);
});
