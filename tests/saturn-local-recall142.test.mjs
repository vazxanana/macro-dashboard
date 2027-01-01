import test from 'node:test';
import assert from 'node:assert/strict';
import strategy from '../assets/saturn-strategy.js';

const body='Gold, 1h.\n- Buy when the candle closes bullish.\n- Buy when the close is above the previous candle high.\n- Exit longs when price closes below the 20 EMA.';
async function fixture(source=body){
 let now=Date.UTC(2026,11,30,12),text=source,stored={},writes=0,charts=0;
 const api=async q=>q.action==='companionList'?{files:[{id:'a',name:'plan.md',indexed:true}]}:{id:'a',text};
 const env={now:()=>now,load:()=>structuredClone(stored),save:v=>{stored=structuredClone(v);writes++;},
   candles:()=>{charts++;throw Error('no market check in study mode');},desk:()=>{charts++;throw Error('no chart operation');}};
 const queue=q=>strategy.turn(q,env,api),ask=q=>queue(q)?.run();
 await ask('read my strategy');
 return {env,ask,queue,count:()=>[writes,charts],edit:()=>text+='\nNew wording.',tick:ms=>now+=ms};
}
async function rate(ask,right=false){
 await ask('reveal answer');
 return ask(right?'I got it':'I missed it');
}
test('the missed list is in original order and explanations are grounded in source cards',async()=>{
 const {ask,env,count}=await fixture();
 await ask('approve the rules');strategy.release(env);
 await ask('quiz me on my saved strategy');
 await rate(ask);
 await ask('next quiz question');await rate(ask,true);
 await ask('next quiz question');await rate(ask);
 const list=await ask('what did I miss?');
 assert.match(list.text,/Miss 1 .*entry rule 1.*line 2.*Miss 2 .*exit rule 3.*line 4/s);
 assert.doesNotMatch(list.text,/bullish|20 EMA/);
 assert.equal(strategy.hasFollowup('explain my second miss',env),true);
 const explanation=await ask('explain my second miss');
 assert.match(explanation.text,/does not require them to have switched sides/);
 assert.match(explanation.view.rows[0].quote,/Exit longs/);
 assert.doesNotMatch(explanation.text,/Exit longs/);
 assert.equal((await ask('I got it')).ok,false);
 assert.match((await ask('retry this question')).text,/rule 3/);
 await rate(ask,true);
 assert.match((await ask('what have I corrected?')).text,/Recovered on retry .*rule 3 condition 1/);
 assert.deepEqual(count(),[1,0]);
});
test('same-card corrections replace a rating and cannot invent a repeated miss',async()=>{
 const {ask}=await fixture();
 await ask('quiz me on my strategy');
 await rate(ask);await ask('I missed it');
 assert.equal((await ask('review repeated misses')).ok,false);
 await ask('I got it');
 assert.equal((await ask('review recovered questions')).ok,false);
 await ask('I missed it');
 assert.match((await ask('what do I keep missing?')).text,/1 of 1 rated attempts/);
 await ask('retry this question');await rate(ask);
 assert.match((await ask('review repeated misses')).text,/Question 1 of 1.*rule 1/);
 assert.match((await ask('show missed questions')).text,/2 of 2 rated attempts/);
});
test('targeted subsets preserve the global score and can restore all original questions',async()=>{
 const {ask}=await fixture();
 await ask('quiz me on my strategy');
 await rate(ask);await ask('next question');await ask('next question');await rate(ask);
 assert.match((await ask('review missed entries')).text,/Question 1 of 1.*rule 1/);
 assert.match((await ask('review missed exits')).text,/Question 1 of 1.*rule 3/);
 assert.match((await ask('review missed rule 1')).text,/Question 1 of 1.*rule 1/);
 assert.match((await ask('review unrated questions')).text,/Question 1 of 1.*rule 2/);
 assert.match((await ask('review all questions')).text,/Question 1 of 3/);
 assert.match((await ask('show quiz score')).text,/0 correct, 2 missed, 1 unrated/);
});
test('explanations reject invalid positions and cannot cross document revisions',async()=>{
 const {ask,queue,edit,count}=await fixture();
 await ask('quiz me on my strategy');await rate(ask);
 assert.equal((await ask('explain miss 2')).ok,false);
 const stale=queue('explain miss 1');await ask('show missed questions');
 assert.equal((await stale.run()).ok,false);
 edit();
 const result=await ask('explain that miss');
 assert.match(result.text,/document changed/);
 assert.equal(result.view?.rows,undefined);
 assert.deepEqual(count(),[0,0]);
});
test('section summaries do not extend session life and new quizzes have no prior attempts',async()=>{
 const {ask,env,tick}=await fixture();
 await ask('quiz me on my strategy');await rate(ask);
 tick(899000);
 assert.match((await ask('how am I doing by section?')).text,/entry .*1 missed, 1 unrated/);
 tick(1000);
 assert.equal(strategy.hasFollowup('show missed questions',env),false);
 await ask('quiz me on my strategy');
 assert.match((await ask('show missed questions')).text,/No current misses/);
});
