import {test} from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-strategy.js';

async function session(text='Gold.\n- Buy when the 200 EMA is rising.'){
  let now=10000,store={};
  const env={now:()=>now,load:()=>structuredClone(store),save:m=>{store=structuredClone(m);}};
  const api=async b=>b.action==='companionList'?{files:[{id:'a',name:'plan.md',indexed:true}]}:{id:'a',text};
  const queue=q=>S.turn(q,env,api);
  const ask=q=>queue(q)?.run();
  await ask('read my strategy');
  return {ask,queue,env,change(){text+='\nRevised text.';},advance(ms){now+=ms;}};
}
test('answer a slope before its timeframe and return to the remaining question',async()=>{
  const f=await session();
  assert.match((await f.ask('where did we leave off?')).text,/2 open/);
  assert.match((await f.ask('ask me question two')).text,/how many candles/);
  assert.equal((await f.ask('201 bars')).ok,false);
  assert.match((await f.ask('3 closed candles')).text,/timeframe/);
  const review=await f.ask('resume my strategy review');
  assert.match(review.text,/1 answered, 1 open.*\n.*— 3/);
  assert.equal(f.env.load().saturnStrategy,undefined);
  await f.ask('1h');
  assert.match((await f.ask('show my strategy answers')).text,/2 answered, 0 open/);
  assert.equal((await f.ask('approve the rules')).ok,true);
  assert.equal(f.env.load().saturnStrategy.answers['slope-1-0'],'3');
});
test('undo reopens the last selected question and retains earlier answers',async()=>{
  const f=await session();
  await f.ask('4h');
  await f.ask('5');
  assert.match((await f.ask('undo my last strategy answer')).text,/how many candles/);
  assert.equal((await f.ask('approve')).ok,false);
  await f.ask('10 bars');
  await f.ask('approve');
  assert.deepEqual(f.env.load().saturnStrategy.answers,{frame:'4h','slope-1-0':'10'});
});
test('mixed and contradictory replies leave the frame question open',async()=>{
  const f=await session();
  for(const q of ['4h or 1h','4h and approve','4h and add RSI'])
    assert.match((await f.ask(q)).text,/just one timeframe/);
  assert.match((await f.ask('what questions are left?')).text,/0 answered, 2 open/);
  assert.equal(f.env.load().saturnStrategy,undefined);
});
test('resume revalidates the source and queued answers expire without restoring the draft',async()=>{
  const f=await session();
  await f.ask('1h');f.change();
  assert.match((await f.ask('continue the strategy review')).text,/document changed/);
  assert.equal(S.hasFollowup('show open questions',f.env),false);
  const g=await session(),pending=g.queue('1h');
  g.advance(5400000);
  assert.equal((await pending.run()).ok,false);
  const h=await session();S.release(h.env);
  assert.equal(h.queue('where were we?'),null);
});
test('the spoken time zone name is accepted as a single setting',async()=>{
  const f=await session('Gold, 1h.\n- Only trade from 7am to 10am.');
  await f.ask('new york');
  assert.equal((await f.ask('approve')).ok,true);
  assert.equal(f.env.load().saturnStrategy.answers['clock-1-0'],'ny');
});
