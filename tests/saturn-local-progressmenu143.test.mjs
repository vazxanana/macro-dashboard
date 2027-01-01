import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import Talk from '../assets/saturn-talk.js';
import Coach from '../assets/saturn-coach.js';

function fixture(){
 let t=0,last='';
 const entries={plan:{token:{},remainingMs:80000},controls:{token:{},remainingMs:90000},
   quiz:{token:{},remainingMs:60000},feedback:{token:{},remainingMs:100000}};
 const reads=[];
 const menu=Talk.reviewMenu(id=>entries[id],()=>t,(id,token)=>{
   assert.equal(token,entries[id].token);reads.push(id);
   if(id==='plan')throw Error('sensitive failure');
   return id==='quiz'?'Question 2 of 5.':id==='controls'?'Blocked at step 3.':'Page 2 of 3.';
 });
 const ask=q=>{const r=menu.resolve(q,last);last=r?.text||'';return r;};
 return {entries,reads,ask,tick:ms=>t+=ms};
}
test('inventory is cheap and a recap is silent, isolated and non-consuming',()=>{
 const {ask,reads,entries}=fixture();
 ask('where were we?');
 assert.deepEqual(reads,[]);
 const summary=ask('show progress');
 assert.equal(summary.silent,true);
 assert.doesNotMatch(summary.text,/sensitive failure/);
 assert.match(summary.text,/unavailable.*Blocked at step 3.*Question 2.*Page 2/s);
 assert.equal(ask('resume the third one').token,entries.quiz.token);
});
test('progress respects a filtered ordering and supports a targeted restart',()=>{
 const {ask,reads,entries}=fixture();
 ask('what can I resume?');
 ask('show private reviews');
 assert.match(ask('show progress for the first one').text,/Question 2/);
 assert.deepEqual(reads,['quiz']);
 const pick=ask('resume at the next unanswered question');
 assert.equal(pick.token,entries.quiz.token);
 assert.equal(pick.variant,'next unanswered question');
});
test('a stale focus cannot switch to a newly paused task',()=>{
 const {ask,entries}=fixture();
 ask('show paused review progress');
 ask('show progress for controls');
 entries.controls.token={};
 assert.match(ask('resume at the blocker').text,/changed or expired/);
});
test('a recap does not renew the menu deadline',()=>{
 const {ask,tick}=fixture();
 ask('show paused review progress');
 tick(119000);
 ask('show progress for strategy quiz');
 tick(1000);
 assert.match(ask('resume with missed questions').text,/list expired/);
});
test('a mismatched target never becomes an ordinary resume',()=>{
 const {ask}=fixture();
 ask('show paused review progress');
 ask('show progress for feedback');
 assert.equal(ask('resume with missed questions').id,undefined);
});
test('a replaced handle cannot expose its earlier summary',()=>{
 let token={};
 const menu=Talk.reviewMenu(id=>id==='quiz'?{token,remainingMs:1000}:null,()=>0,()=>{
   token={};return 'old counts';
 });
 const answer=menu.resolve('show paused review progress','');
 assert.doesNotMatch(answer.text,/old counts/);
 assert.match(answer.text,/changed/);
});
test('menu dispatch accepts only supported variations from the right owner',async()=>{
 const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const block=src.slice(src.indexOf('function pausedSource('),src.indexOf('let strategyEpoch='));
 const token={},calls=[],paused=()=>({token,remainingMs:9000});
 const turn=q=>({run:()=>{calls.push(q);return {text:q};}});
 const ctx={identityReady:true,disposed:false,chartPage:true,petWorld:{},vault:{},localOnly:{checked:false},
   runChartTask:task=>task.run(),libraryApi:()=>{},window:{AureumSaturnTalk:Talk,
    AureumSaturnStrategy:{turn,pausedQuiz:paused},AureumSaturnControl:{turn,pausedReview:paused}}};
 runInNewContext(block,ctx);
 for(const [id,variant] of [['quiz','missed questions'],['quiz','next unanswered question'],['controls','blocker'],['controls','pending question']])
  await ctx.resumeSelectedReview({id,token,variant});
 assert.equal(await ctx.resumeSelectedReview({id:'controls',token,variant:'apply all'}),null);
 assert.equal(await ctx.resumeSelectedReview({id:'quiz',token,variant:'blocker'}),null);
 assert.deepEqual(calls,['resume strategy quiz with missed questions','resume strategy quiz at the next unanswered question','resume controls review at the blocker','resume controls review at the pending question']);
});
function reflection(start=new Date(2026,11,18,12).getTime()){
 let now=start,reads=0,writes=0,broken=false;
 const day=Date.UTC(2026,11,18)/86400000;
 const record={items:[{kind:'mistake',id:8,text:'chasing entries',at:day-12,days:[day],kept:[day-1],works:'review the checklist'}]};
 const c=Coach.create({u:'practice',now:()=>now,store:()=>({
  getItem(){reads++;if(broken)throw Error('storage unavailable');return JSON.stringify(record);},
  setItem(){writes++;},removeItem(){writes++;}
 })});
 const ask=q=>{c.heard(q);return (c.practiceFollowup(q)||c.turn(q))?.text;};
 function pause(){
  ask('practice plan for mistake 1');
  ask('walk me through it');
  ask('next question');
  ask('pause reflection');
 }
 return {record,c,ask,pause,reads:()=>reads,writes:()=>writes,tick:ms=>now+=ms,breakStore:()=>broken=true};
}
test('a reflection discloses only the question position to the same paused handle',()=>{
 const f=reflection();
 f.pause();
 const {token}=f.c.pausedReview();
 assert.equal(f.c.pausedProgress({}),null);
 const text=f.c.pausedProgress(token);
 assert.match(text,/Question 2 of 3/);
 assert.doesNotMatch(text,/chasing|checklist/);
 assert.equal(f.c.pausedReview().token,token);
 f.tick(120000);
 assert.equal(f.c.pausedProgress(token),null);
 assert.equal(f.writes(),0);
});
