import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import Talk from '../assets/saturn-talk.js';

const ids=['plan','indicator','reflection','journal','timeframe','controls','price','goal','quiz','feedback'];
function fixture(){
 let t=1000,last='';
 const entries=Object.fromEntries(ids.map((id,i)=>[id,{token:{},remainingMs:(10-i)*30000,private:'secret passage'}]));
 const menu=Talk.reviewMenu(id=>entries[id],()=>t);
 function ask(text){
  const reply=menu.resolve(text,last);
  last=reply?.text||'closed';
  return reply;
 }
 const list=ask('what can I resume?');
 return {list,entries,ask,tick:ms=>t+=ms};
}
test('all ten owners remain selectable by original number, name and ordinal',()=>{
 for(const [choice,id] of [['eighth','goal'],['ninth','quiz'],['tenth','feedback'],['number ten','feedback'],['10','feedback'],['goal check','goal'],['strategy quiz','quiz'],['feedback review','feedback']]){
  const {list,ask,entries}=fixture();
  assert.doesNotMatch(list.text+list.speech,/secret passage/);
  assert.equal(ask('resume the '+choice).token,entries[id].token,choice);
 }
});
test('sorting respects displayed order and stable original numbers',()=>{
 for(const [choice,id] of [['first one','feedback'],['second one','quiz'],['number one','plan']]){
  const {ask}=fixture();
  const sorted=ask('sort them by time left');
  assert.match(sorted.text,/10\. Feedback review.*9\. Strategy quiz.*1\. Plan review/s);
  assert.equal(ask('resume the '+choice).id,id);
 }
});
test('a spoken walkthrough retains the time window and cannot wander outside it',()=>{
 const {ask}=fixture();
 const list=ask('what expires within the next minute?');
 assert.match(list.text,/Feedback review.*Strategy quiz/s);
 assert.doesNotMatch(list.speech,/Goal check/);
 assert.match(ask('one at a time').text,/Feedback review/);
 assert.match(ask('next option').text,/Strategy quiz/);
 assert.match(ask('next option').text,/kept your place/);
 assert.equal(ask('resume that one').id,'quiz');
});
test('private scope excludes screen commands and cannot expose stored contents',()=>{
 const {ask}=fixture();
 const selected=ask('show my private reviews');
 assert.match(selected.text,/Guided reflection.*Journal review.*Goal check.*Strategy quiz.*Feedback review/s);
 assert.doesNotMatch(selected.text+selected.speech,/Plan review|secret passage|Controls review/);
 assert.equal(ask('resume the third one').id,'goal');
});
test('expired or replaced choices cannot resume a different exercise',()=>{
 const {ask,entries}=fixture();
 ask('sort them soonest first');
 entries.feedback.token={};
 assert.match(ask('resume the first one').text,/changed or expired/);
 const b=fixture();
 b.tick(119000);b.ask('list them by expiry');b.tick(1000);
 assert.match(b.ask('resume the first one').text,/list expired/);
});
test('dispatch uses the quiz library API, checks page privacy and rejects replacement tokens',async()=>{
 const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const block=source.slice(source.indexOf('function pausedSource('),source.indexOf('let strategyEpoch='));
 const token={},held=()=>({token,remainingMs:5000}),calls=[],libraryApi=()=>{},petWorld={};
 const turn=(q,env,api)=>({run:async()=>{calls.push([q,env,api]);return {text:q};}});
 const ctx={petWorld,libraryApi,identityReady:true,disposed:false,chartPage:true,vault:{},localOnly:{checked:false},
  runChartTask:task=>task.run(),proactive:{pausedFeedback:held,heard:q=>({text:q})},
  window:{AureumSaturnTalk:Talk,AureumSaturnStrategy:{pausedQuiz:held,turn},AureumSaturnPlanner:{pausedGoalCheck:held,turn}}};
 runInNewContext(block,ctx);
 const resume=id=>ctx.resumeSelectedReview({id,token});
 assert.equal((await resume('goal')).text,'resume goal check');
 assert.equal((await resume('feedback')).text,'resume feedback review');
 assert.equal((await resume('quiz')).text,'resume strategy quiz');
 assert.deepEqual(calls[1],['resume strategy quiz',petWorld,libraryApi]);
 ctx.localOnly.checked=true;
 assert.equal(await resume('quiz'),null);
 ctx.chartPage=false;
 assert.equal(await resume('goal'),null);
 assert.equal(await ctx.resumeSelectedReview({id:'feedback',token:{}}),null);
 assert.equal(calls.length,2);
});
test('a filtered list cannot silently select an omitted review or its earlier expiry',()=>{
 const a=fixture();
 a.ask('show private reviews');
 assert.match(a.ask('resume number one').text,/outside the filtered list/);
 const b=fixture();
 b.entries.plan.remainingMs=100;
 b.ask('show private reviews');
 assert.doesNotMatch(b.ask('how much time is left?').speech,/Plan review/);
 assert.equal(b.ask('resume the one expiring first').id,'feedback');
});
