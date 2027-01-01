import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import Talk from '../assets/saturn-talk.js';
import P from '../assets/saturn-planner.js';
function fixture(){
 let now=1000,latest='',reads=0;
 const rows={plan:{remainingMs:52000,token:{}},reflection:{remainingMs:63000,token:{}},journal:{remainingMs:290000,token:{}}};
 const menu=Talk.reviewMenu(id=>{reads++;return rows[id];},()=>now);
 const ask=q=>{
  const out=menu.resolve(q,latest);
  latest=out?.text||'another response';
  return out;
 };
 return {rows,menu,ask,tick:ms=>now+=ms,reads:()=>reads};
}
test('unrelated chat skips readers and open context falls through when none are paused',()=>{
 const {rows,ask,reads}=fixture();
 assert.equal(ask('what was the closing price?'),null);
 assert.equal(reads(),0);
 for(const id in rows)delete rows[id];
 assert.equal(ask('where were we?'),null);
 assert.match(ask('what can I resume?').text,/No paused reviews/);
});
test('original numbers survive another review disappearing',()=>{
 const {rows,ask}=fixture();
 assert.match(ask('where were we?').text,/1\. Plan review.*2\. Guided reflection.*3\. Journal review/s);
 delete rows.plan;
 assert.equal(ask('resume the second one').token,rows.reflection.token);
 assert.equal(ask('the second one'),null);
});
test('replacement of the same kind requires a new choice',()=>{
 const {rows,ask}=fixture();
 ask('show my paused reviews');
 rows.reflection={token:{},remainingMs:100000};
 assert.match(ask('number two').text,/changed or expired/);
 assert.equal(ask('reflection').token,rows.reflection.token);
});
test('refresh and tentative answers cannot silently renew or select a review',()=>{
 const {ask,tick}=fixture();
 ask('list paused reviews');
 tick(119000);
 assert.match(ask('the second one?').text,/Choose one/);
 assert.match(ask('which one expires first?').text,/Plan review expires first/);
 tick(1000);
 assert.match(ask('two').text,/list expired/);
});
test('vague consent, grouped actions and a closed menu do not resume anything',()=>{
 const {ask}=fixture();
 ask('resume my review');
 for(const q of ['yes','approve','both','resume everything','delete the second one'])assert.match(ask(q).text,/Nothing was applied/);
 assert.match(ask('close the menu').text,/still paused/);
 assert.equal(ask('option two'),null);
});
test('a changed visible answer supersedes the old numbered list',()=>{
 const {menu,ask}=fixture();
 const listed=ask('what is paused?');
 assert.equal(menu.owns('one',listed.text),true);
 assert.equal(menu.resolve('one','new answer'),null);
 assert.equal(menu.owns('one',listed.text),false);
});
test('earliest deadline ties prompt instead of guessing and a unique deadline is actionable',()=>{
 const {rows,ask}=fixture();
 rows.reflection.remainingMs=52000;
 ask('list my paused reviews');
 assert.match(ask('resume the one expiring first').text,/same time/);
 rows.reflection.remainingMs=99000;
 assert.equal(ask('resume the one expiring first').id,'plan');
});
test('one explicitly resumable item can be opened directly, and a reader failure is isolated',()=>{
 const token={};
 const menu=Talk.reviewMenu(id=>{
  if(id==='journal')throw Error('unavailable');
  if(id==='indicator')return {token,remainingMs:1000,secret:'private note'};
 });
 assert.doesNotMatch(menu.resolve('where were we?','').text,/private note/);
 assert.equal(menu.resolve('resume my review','').token,token);
});
test('dispatch rechecks the owner token before routing an exact resume command',async()=>{
 const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const block=src.slice(src.indexOf('function pausedSource('),src.indexOf('let strategyEpoch='));
 let token={};
 const calls=[];
 const ctx={identityReady:true,disposed:false,chartPage:true,petWorld:{},window:{AureumSaturnTalk:Talk},
  coach:{pausedReview:()=>({token,remainingMs:3000}),heard:q=>calls.push(q),practiceFollowup:q=>({text:q})},
  proactive:null};
 runInNewContext(block,ctx);
 const selected={id:'reflection',token};
 assert.equal((await ctx.resumeSelectedReview(selected)).text,'resume reflection');
 token={};
 assert.equal(await ctx.resumeSelectedReview(selected),null);
 assert.deepEqual(calls,['resume reflection']);
});
test('plan discovery exposes only a stable opaque identity and remaining time; stale panels disappear',async()=>{
 let now=36e7;
 const st={market:'xau',frame:'1h',activeChart:1,layout:2,ready:true};
 const bars=Array.from({length:100},(_,i)=>({time:i*3600,open:100,high:110,low:90,close:100}));
 const env={now:()=>now,chartState:()=>({...st}),deskCan:()=>false,
  drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,bars:()=>bars}),
  load:()=>({}),save:()=>assert.fail(),desk:async()=>assert.fail(),candles:async()=>[]};
 await P.propose(env,{items:[20,50].map(n=>({kind:'ma',type:'ema',n}))});
 const ask=q=>P.turn(q,env).run();
 await ask('change step one to EMA 25');
 await ask('change step one to EMA 30');
 await ask('show me');
 assert.equal(P.pausedReview(env),null);
 await ask('pause plan review');
 const first=P.pausedReview(env);
 assert.deepEqual(Object.keys(first.token),[]);
 now+=1000;
 assert.equal(P.pausedReview(env).token,first.token);
 assert.equal(P.pausedReview(env).remainingMs,119000);
 await ask('resume plan review');
 await ask('pause plan review');
 assert.notEqual(P.pausedReview(env).token,first.token);
 st.activeChart=2;
 assert.equal(P.pausedReview(env),null);
});
