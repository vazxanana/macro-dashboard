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
const recap='show paused strategy quiz progress';
const misses='resume strategy quiz with missed questions';
const unanswered='resume strategy quiz with unanswered questions';
const next='resume strategy quiz at the next unanswered question';
async function prepared(){
 const s=await session(true);
 await s.ask('quiz me on my saved strategy');
 await s.ask('reveal answer');await s.ask('I missed it');
 await s.ask('next quiz question');await s.ask('reveal answer');await s.ask('I got it');
 await s.ask('pause strategy quiz');
 S.release(s.env);
 return s;
}
test('progress is bound to this token and account and hides all strategy content',async()=>{
 const s=await prepared(),other=await prepared(),p=s.menu(),before=s.counts();
 assert.equal(S.pausedQuizProgress(s.env,other.menu().token),null);
 assert.equal(S.pausedQuizProgress(s.env),null);
 const summary=S.pausedQuizProgress(s.env,p.token);
 assert.match(summary,/Question 2 of 3.*1 correct, 1 missed, 1 unanswered/);
 const r=await s.ask(recap);
 assert.equal(r.view,null);
 assert.ok(r.text.startsWith(summary));
 assert.doesNotMatch(r.text,/Gold|EMA|bullish|plan\.md|Buy when/);
 assert.deepEqual(s.counts(),before);
 assert.deepEqual(s.menu(),p);
});
test('missed only starts a fresh attempt, preserves prior global ratings and hides the answer',async()=>{
 const s=await prepared(),originalToken=s.menu().token;
 const r=await s.ask(misses);
 assert.match(r.text,/Question 1 of 1.*rule 1/);
 assert.deepEqual(r.view.rows,[]);
 assert.equal(S.pausedQuizProgress(s.env,originalToken),null);
 assert.equal((await s.ask('I got it')).ok,false);
 await s.ask('reveal answer');await s.ask('I got it');
 await s.ask('pause strategy quiz');
 const report=await s.ask(recap);
 assert.match(report.text,/2 correct, 0 missed, 1 unanswered.*Corrected on retry · 1/);
 assert.doesNotMatch(report.text,/with missed questions/);
});
test('empty subset does not consume the pause or read the document',async()=>{
 const s=await session();
 await s.ask('quiz me on my strategy entries');await s.ask('pause quiz');
 const p=s.menu(),before=s.counts();
 assert.equal((await s.ask(misses)).ok,false);
 assert.deepEqual(s.menu(),p);
 assert.deepEqual(s.counts(),before);
 assert.match((await s.ask(unanswered)).text,/Question 1 of 2/);
});
test('next unanswered wraps around a skipped card and stays within the current set',async()=>{
 const s=await session();
 await s.ask('quiz me on my strategy entries');await s.ask('next quiz question');
 await s.ask('reveal answer');await s.ask('I got it');await s.ask('pause quiz');
 assert.match((await s.ask(next)).text,/Question 1 of 2.*rule 1/);
});
test('an unanswered-only selection can reopen the whole quiz from a missed-only set',async()=>{
 const s=await prepared();
 await s.ask(misses);await s.ask('pause quiz');
 assert.equal((await s.ask(next)).ok,false);
 assert.match((await s.ask(unanswered)).text,/Question 1 of 1.*rule 3/);
 assert.match((await s.ask('show quiz score')).text,/1 correct, 1 missed, 1 unrated/);
});
test('recap and targeted restoration cannot bypass validation or renew the deadline',async()=>{
 const s=await prepared(),p=s.menu();
 s.tick(p.remainingMs-1);await s.ask(recap);s.tick(1);
 assert.equal(S.pausedQuizProgress(s.env,p.token),null);
 assert.equal((await s.ask(unanswered)).ok,false);
 const changed=await prepared();changed.edit();
 assert.match((await changed.ask(misses)).text,/document changed/);
 assert.equal(changed.menu(),null);
 const retired=await prepared(),token=retired.menu().token;retired.unapprove();
 assert.equal(S.pausedQuizProgress(retired.env,token),null);
});
test('a newer recap retires a queued selection without restarting the quiz',async()=>{
 const s=await prepared(),p=s.menu();
 const pending=s.queue(unanswered);
 await s.ask(recap);
 assert.equal((await pending.run()).ok,false);
 assert.equal(s.menu().token,p.token);
});
