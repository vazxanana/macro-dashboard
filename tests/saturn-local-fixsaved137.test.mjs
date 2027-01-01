import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import P from '../assets/saturn-planner.js';

function fixture(){
  let now=36e7;
  const chart={market:'xau',frame:'1h',activeChart:1,layout:2,ready:true};
  const plans={london:{items:[20,50].map(n=>({kind:'ma',type:'ema',n}))}};
  const bars=Array.from({length:100},(_,i)=>({time:i*3600,open:100,high:110,low:90,close:100}));
  const env={now:()=>now,load:()=>({planner:{plans}}),chartState:()=>({...chart}),deskCan:()=>false,
    drawingChart:()=>({market:()=>chart.market,interval:()=>chart.frame,bars:()=>bars}),
    desk:()=>assert.fail('unexpected chart write'),candles:async()=>bars};
  const queue=q=>P.turn(q,env);
  return {ask:q=>queue(q).run(),env,queue,plans,chart,tick:ms=>now+=ms};
}
const request='use my london plan on silver 4h or gold 1h';
test('the visible choice takes priority over competing chart and indicator readers',async()=>{
  const {ask,env}=fixture();
  const latestReply=(await ask(request)).text;
  const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
  const pick=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
  const fail=()=>assert.fail('another reader claimed a destination');
  const window={AureumSaturnPlanner:P,AureumSaturnIndicators:{turn:fail,ownsComparison:fail},
    AureumSaturnMtf:{turn:fail},AureumPetTasks:{chartRequest:fail,ownsRequest:fail},
    AureumSaturnControl:{turn:fail},AureumSaturnStrategy:{turn:fail}};
  const route=pick('const choosingChart=','const recordedDesk=')+
    pick('const strategy=!choosingChart','if(ruled){')+
    pick('const comparison=!choosingChart','if(ruledView){')+
    pick('const planner=!kept','if(made){')+
    pick('let earlySetup,earlyContext;','if(planned){')+'planned';
  const selected=runInNewContext(route,{chartPage:true,latestReply,window,voiceCheck:null,trendToken:null,
    q:'gold',petWorld:env,vault:true,localOnly:{checked:false}});
  assert.match((await selected.run()).text,/XAU 1h/);
});
test('a different visible answer retires the pending chart choice',async()=>{
  const {ask,env}=fixture();
  const prompt=(await ask(request)).text;
  assert.equal(P.ownsDestination('option two',env,prompt),true);
  assert.equal(P.routeDestination('option two',env,'Another conversation'),false);
  assert.equal(P.ownsDestination('option two',env,prompt),false);
});
test('show effective settings and compare switches before choosing by voice',async()=>{
  const {ask,plans,env}=fixture();
  plans.london.frame='1h';
  assert.match((await ask('use my london plan on silver or gold')).text,/XAG 1h.*XAU 1h/);
  const report=await ask('what would change?');
  assert.match(report.text,/Would switch market.*No market or interval switch/s);
  assert.equal(P.ownsDestination('option two',env,report.text),true);
  assert.match((await ask('option two')).text,/XAU 1h/);
});
test('a tentative number repeats the question without choosing',async()=>{
  const {ask}=fixture();
  await ask(request);
  assert.match((await ask('second?')).text,/Which chart/);
  assert.match((await ask('number two')).text,/XAU 1h/);
});
test('choose a complete pair by ordinal and leave the saved settings alone',async()=>{
  const {ask,plans}=fixture(),before=JSON.stringify(plans);
  assert.match((await ask(request)).text,/1\. XAG 4h or 2\. XAU 1h/);
  assert.match((await ask('the second one')).text,/XAU 1h/);
  assert.equal(JSON.stringify(plans),before);
});
test('shared field persists across a clarification and approval cannot choose',async()=>{
  const {ask}=fixture();
  await ask('use my london plan on silver or gold 1h');
  assert.match((await ask('approve')).text,/XAG 1h or 2\. XAU 1h/);
  assert.match((await ask('gold')).text,/XAU 1h/);
});
test('disambiguate by interval without crossing pairs',async()=>{
  const {ask}=fixture();
  await ask(request);
  assert.match((await ask('gold 4h')).text,/Which chart/);
  assert.match((await ask('1h')).text,/XAU 1h/);
});
test('inline correction replaces one field while preserving the other',async()=>{
  const {ask}=fixture();
  assert.match((await ask('use my london plan on silver 1h, sorry gold')).text,/XAU 1h/);
});
test('partial targets and bundled actions are refused',async()=>{
  for(const tail of ['gold 1h or silver 4h or 15m','gold then approve','gold not silver','gold 1h 4h']){
    assert.equal((await fixture().ask('use my london plan on '+tail)).ok,false);
  }
});
test('asking again does not extend expiry',async()=>{
  const {ask,tick}=fixture();
  await ask(request);
  tick(119999);
  assert.match((await ask('repeat choices')).text,/Which chart/);
  tick(1);
  assert.equal((await ask('the second one')).ok,false);
});
test('panel change, superseding answer or edited template retires queued work',async()=>{
  for(const cause of ['panel','replacement','plan']){
    const {ask,queue,chart,plans}=fixture();
    await ask(request);
    const delayed=queue('the second one');
    if(cause==='panel')chart.activeChart=2;
    if(cause==='replacement')queue('what time is it');
    if(cause==='plan')plans.london.items[0].n=40;
    assert.equal((await delayed.run()).ok,false);
  }
});
test('approval rechecks the saved source after a numbered edit',async()=>{
  const {ask,plans}=fixture();
  await ask(request);
  await ask('second');
  assert.equal((await ask('change step one to ema 30')).ok,true);
  plans.london.items[0].n=40;
  assert.match((await ask('approve')).text,/saved plan or chart changed/i);
});
test('whole-plan corrections preserve explicit drawing intervals and reject the wrong source',()=>{
  const spec={market:'xau',frame:'1h',items:[{kind:'zone',side:'demand',frame:'4h'}]};
  const x=P.revise('move the whole plan from gold 1h to silver 15m',spec);
  assert.equal(x.spec.market,'xag');
  assert.equal(x.spec.frame,'15m');
  assert.equal(x.spec.items[0].frame,'4h');
  assert.equal(spec.market,'xau');
  assert.match(P.revise('switch the plan from silver to gold',spec).ask,/source/);
  assert.match(P.revise('change the plan to silver or gold',spec).ask,/one destination/);
});
