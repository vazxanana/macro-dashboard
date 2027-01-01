import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import Talk from '../assets/saturn-talk.js';

const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const source=src.slice(src.indexOf('function pausedSource('),src.indexOf('let strategyEpoch='));
function fixture(){
 const calls=[],adapter={},controls={},quiz={},attempt={};
 const held=token=>({token,remainingMs:30000});
 const turn=q=>({run:()=>{calls.push(q);return {text:q};}});
 const ctx={disposed:false,identityReady:true,chartPage:true,petWorld:{},vault:{},localOnly:{checked:false},
  coach:null,proactive:null,deskReview:null,Date:{now:()=>2000},location:{href:'chart'},retryPage:{hidden:false},
  pageTarget:()=>42,pageActionName:a=>a.type,runChartTask:t=>t.run(),libraryApi:()=>{},
  pageRun:{attempt,paused:1000,index:1,url:'chart',target:42,adapter,reason:'error',
   actions:[{type:'layout'},{type:'note',text:'hidden content'}]},
  window:{AureumPageCompanion:adapter,AureumSaturnTalk:Talk,
   AureumSaturnControl:{pausedReview:()=>held(controls),pausedControlProgress:()=> 'Blocked at step 3.',turn},
   AureumSaturnStrategy:{pausedQuiz:()=>held(quiz),pausedQuizProgress:()=> 'Question 2 of 5.',turn}}};
 const menu=runInNewContext(source+'\npausedMenu',ctx);
 let latest='';
 function ask(q){const answer=menu.resolve(q,latest);latest=answer?.text||'';return answer;}
 ask('what can I resume?');
 return {ask,ctx,calls};
}
test('application progress reader and dispatch agree about controls and quiz variants',async()=>{
 const {ask,ctx,calls}=fixture();
 const result=ask('compare progress for controls and strategy quiz');
 assert.equal(result.silent,true);
 assert.match(result.text,/Blocked at step 3.*Question 2 of 5/s);
 await ctx.resumeSelectedReview(ask('resume controls at the blocker'));
 ask('what can I resume?');
 await ctx.resumeSelectedReview(ask('resume strategy quiz with unanswered questions'));
 assert.deepEqual(calls,['resume controls review at the blocker','resume strategy quiz with unanswered questions']);
});
test('page checkpoint remains read only and disappears if the target changes',async()=>{
 const {ask,ctx,calls}=fixture();
 assert.match(ask('show progress for page plan').text,/1 of 2.*unconfirmed/);
 const selected=ask('resume that one');
 const result=await ctx.resumeSelectedReview(selected);
 assert.match(result.text,/2\. note.*Nothing ran/s);
 assert.doesNotMatch(result.text,/hidden content/);
 assert.deepEqual(calls,[]);
 ctx.pageRun.target=43;
 assert.equal(await ctx.resumeSelectedReview(selected),null);
});
test('questions stay in the list, the other option respects the compared pair',()=>{
 const {ask}=fixture();
 ask('compare progress for controls and strategy quiz');
 assert.equal(ask('resume the first one？').id,undefined);
 assert.match(ask('show the other one').text,/Strategy quiz/);
 assert.equal(ask('resume the other one').id,'controls');
});
test('sorting a filtered list never brings excluded options back',()=>{
 const {ask}=fixture();
 assert.doesNotMatch(ask('show chart reviews').text,/Strategy quiz|Page plan/);
 assert.doesNotMatch(ask('sort them by time left').text,/Strategy quiz|Page plan/);
 assert.equal(ask('resume number two').id,undefined);
 assert.doesNotMatch(ask('show spoken reviews').speech,/Strategy quiz|Page plan/);
});
test('a later reader retiring an earlier token invalidates the full recap',()=>{
 const rows={plan:{token:{},remainingMs:8000},goal:{token:{},remainingMs:9000}};
 const menu=Talk.reviewMenu(id=>rows[id],()=>1000,id=>{
  if(id==='goal')rows.plan.token={};
  return 'prior counts';
 });
 const r=menu.resolve('show paused review progress','');
 assert.match(r.text,/changed/);
 assert.doesNotMatch(r.text,/prior counts/);
});
