import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-strategy.js';

const original='Gold, 1h.\n- Buy when the candle closes bullish.\n- Buy when the close is above the previous candle high.\n- Exit longs when price closes below the 20 EMA.';
async function session(approved=false){
 let at=Date.UTC(2026,11,30,12),stored={},source=original,reads=0,writes=0;
 let hook;
 const env={now:()=>at,load:()=>structuredClone(stored),save:data=>{writes++;stored=structuredClone(data);},
   candles:()=>assert.fail('no candles'),desk:()=>assert.fail('no execution')};
 const api=async q=>{
   if(q.action==='companionList')return {files:[{id:'a',name:'plan.md',indexed:true}]};
   reads++;
   if(hook)await hook();
   return {id:'a',text:source};
 };
 const queue=q=>S.turn(q,env,api),ask=q=>queue(q)?.run(),menu=()=>S.pausedQuiz(env);
 await ask('read my strategy');
 if(approved){await ask('approve the rules');S.release(env);}
 return {env,ask,queue,menu,counts:()=>[reads,writes],tick:n=>at+=n,edit:()=>source+='\nChanged.',
   unapprove:()=>{stored={};},onRead:f=>hook=f};
}
test('pausing hides draft content and preserves a targeted retry after topic release',async()=>{
 const {env,ask,queue,menu,tick,counts}=await session();
 await ask('quiz me on my strategy entries');
 await ask('next quiz question');await ask('reveal answer');await ask('I missed it');
 await ask('review missed entries');await ask('reveal answer');
 const before=counts();
 assert.match((await ask('pause strategy quiz')).text,/question 1 of 1/);
 const p=menu();
 assert.deepEqual(Object.keys(p).sort(),['remainingMs','token']);
 assert.deepEqual(p.token,{});
 assert.equal(queue('next quiz question'),null);
 S.release(env);tick(60000);
 assert.equal(menu().token,p.token);
 assert.equal(menu().remainingMs,p.remainingMs-60000);
 assert.deepEqual(counts(),before);
 const r=await ask('resume strategy quiz');
 assert.match(r.text,/Draft.*Question 1 of 1.*rule 2/);
 assert.deepEqual(r.view.rows,[]);
 assert.equal(menu(),null);
 assert.equal((await ask('I got it')).ok,false);
 assert.match((await ask('show quiz score')).text,/1 missed, 1 unrated/);
 assert.match((await ask('reveal answer')).view.rows[0].quote,/previous candle high/);
 assert.equal(counts()[1],0);
});
test('a corrected rating after resume is still one attempt',async()=>{
 const {env,ask}=await session(true);
 await ask('quiz me on my saved strategy');
 await ask('reveal answer');await ask('I missed it');await ask('pause quiz');
 S.release(env);await ask('resume quiz');await ask('reveal answer');await ask('I missed it');
 assert.match((await ask('what did I miss?')).text,/1 of 1 rated attempts/);
 assert.equal((await ask('review repeated misses')).ok,false);
});
test('resume never renews the fifteen minute window',async()=>{
 const {ask,tick,menu}=await session();
 await ask('quiz me on my strategy');tick(899000);await ask('pause strategy quiz');
 assert.equal(menu().remainingMs,1000);
 await ask('resume strategy quiz');await ask('pause strategy quiz');
 tick(1000);
 assert.equal(menu(),null);
 assert.equal((await ask('resume strategy quiz')).ok,false);
});
test('a changed file or approval retires the saved position without showing a card',async()=>{
 for(const change of ['edit','unapprove']){
   const s=await session(true);
   await s.ask('quiz me on my saved strategy');await s.ask('pause quiz');S.release(s.env);
   s[change]();
   const result=await s.ask('resume strategy quiz');
   assert.equal(result.ok,false);assert.equal(result.view,null);assert.equal(s.menu(),null);
 }
});
test('discard and account cleanup cannot be undone by a stale queued resume',async()=>{
 for(const action of ['discard','drop']){
   const s=await session();
   await s.ask('quiz me on my strategy');await s.ask('pause quiz');
   const resume=s.queue('resume strategy quiz'),before=s.counts();
   if(action==='discard')await s.ask('discard strategy quiz');else S.drop(s.env);
   assert.equal((await resume.run()).ok,false);
   assert.deepEqual(s.counts(),before);assert.equal(s.menu(),null);
 }
});
test('an interruption during source validation retires that reply but permits a retry',async()=>{
 const {env,ask,menu,onRead}=await session();
 await ask('quiz me on my strategy');await ask('pause quiz');
 const token=menu().token;
 onRead(()=>S.release(env));
 assert.equal((await ask('resume strategy quiz')).ok,false);
 assert.equal(menu().token,token);
 onRead(null);
 assert.equal((await ask('resume strategy quiz')).ok,true);
});
test('the original draft lifetime also bounds the pause',async()=>{
 const {ask,tick,menu}=await session();
 tick(90*60000-5000);
 await ask('quiz me on my strategy');await ask('pause strategy quiz');
 assert.equal(menu().remainingMs,5000);
 tick(5000);assert.equal(menu(),null);
});
