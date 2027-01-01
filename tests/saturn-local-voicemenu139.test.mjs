import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import Talk from '../assets/saturn-talk.js';

function fixture(){
 let now=1000,latest='';
 const ids=['plan','indicator','reflection','journal','timeframe','controls','price'];
 const rows=Object.fromEntries(ids.map((id,i)=>[id,{token:{},remainingMs:(i+1)*61000,notes:'private contents'}]));
 const menu=Talk.reviewMenu(id=>rows[id],()=>now);
 const ask=q=>{
  const out=menu.resolve(q,latest);
  latest=out?.text||'closed';
  return out;
 };
 const list=ask('what can I resume?');
 return {ask,rows,list,tick:n=>now+=n};
}
test('describe all seven reviews without exposing entries or reading every countdown by default',()=>{
 const {list,ask}=fixture();
 assert.match(list.text,/5\. Timeframe review.*6\. Controls review.*7\. Price review/s);
 assert.doesNotMatch(list.speech,/private contents|seconds|minutes/);
 const {text}=ask('explain the options');
 assert.match(text,/coaching question.*journal stays unchanged.*without fetching fresh prices.*without operating the chart.*live quote/s);
 assert.doesNotMatch(text,/private contents/);
 assert.equal(ask('resume the seventh one').id,'price');
});
test('walk a spoken menu one at a time and return to the precise selected review',()=>{
 const {ask}=fixture();
 assert.match(ask('walk me through them').text,/Option 1 of 7/);
 assert.match(ask('previous option').text,/kept your place/);
 assert.match(ask('next option').speech,/Indicator comparison.*2 minutes 2 seconds/);
 assert.match(ask('repeat').text,/Option 2 of 7/);
 assert.equal(ask('resume that one').id,'indicator');
});
test('names, ordinals and explicit numbers stay distinct in a reordered comparison',()=>{
 for(const [reply,id] of [['resume the first one','controls'],['resume the second one','reflection'],['number two','indicator']]){
  const {ask}=fixture();
  assert.match(ask('compare the sixth and the third').text,/6\. Controls.*3\. Guided/s);
  assert.equal(ask(reply).id,id);
 }
});
test('explain a choice by name and return to the list without guessing which review to open',()=>{
 const {ask}=fixture();
 assert.match(ask('what does the timeframe review open?').text,/Option 5/);
 assert.match(ask('back to the list').text,/Paused reviews/);
 assert.match(ask('resume that one').text,/Choose one/);
 assert.equal(ask('review number six').id,'controls');
});
test('speak time remaining on request and refuse to substitute a changed item',()=>{
 const {ask,rows}=fixture();
 assert.match(ask('how much time is left?').speech,/Plan review, 1 minute 1 second left/);
 assert.match(ask('describe number four').text,/Journal review/);
 rows.journal.token={};
 assert.match(ask('resume that one').text,/changed or expired/);
});
test('guided inspection cannot extend the original selection deadline',()=>{
 const {ask,tick}=fixture();
 tick(119000);
 ask('explain the last option');
 tick(1000);
 assert.match(ask('resume that one').text,/list expired/);
});
test('route directly to the appropriate reader with the expected scope, without loose command parsing',async()=>{
 const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const part=src.slice(src.indexOf('function pausedSource('),src.indexOf('let strategyEpoch='));
 const page={},world={},token={},seen=[];
 const pausedReview=()=>({token,remainingMs:5000});
 const reader={pausedReview,turn:(q,env)=>({run:async()=>{seen.push({q,env});return {text:q};}})};
 const ctx={identityReady:true,disposed:false,chartPage:true,petWorld:world,
  deskReview:{pausedReview,follow:q=>q},window:{AureumSaturnTalk:Talk,AureumPageCompanion:page,
    AureumSaturnMtf:reader,AureumSaturnControl:reader}};
 runInNewContext(part,ctx);
 for(const id of ['timeframe','controls','price']){
  assert.equal((await ctx.resumeSelectedReview({id,token})).text,'resume '+id+' review');
 }
 assert.equal(seen[0].env,world);
 assert.equal(seen[1].env.previewScope,world);
 assert.equal(seen[1].env.page,page);
 ctx.window.AureumPageCompanion={};
 assert.equal(seen[1].env.cancelled(),true);
});
