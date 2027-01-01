import {test} from 'node:test';
import assert from 'node:assert/strict';
import strategy from '../assets/saturn-strategy.js';

const now=Date.UTC(2026,11,30,12);
const text='Gold, 1h.\n- Buy when the candle closes bullish.';
const bars=[{time:now/1000-3600,open:10,close:9,low:8,high:11}];
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(){
 let memory={},writes=0;
 const replies={companionList:()=>({files:[{id:'f',name:'plan.md',indexed:true}]}),companionText:()=>({id:'f',text})};
 const env={now:()=>now,load:()=>structuredClone(memory),save:m=>{memory=structuredClone(m);writes++;},
  chartState:()=>({market:'xau',frame:'1h',ready:true}),candles:()=>bars};
 const ask=q=>strategy.turn(q,env,r=>replies[r.action]())?.run();
 return {env,ask,replies,writes:()=>writes};
}
test('stop a stalled approval recheck before late edited text can remove approval',async()=>{
 const {env,ask,replies,writes}=fixture();
 await ask('read my strategy');await ask('approve the rules');
 const before=writes();
 let finish;
 replies.companionText=()=>new Promise(resolve=>{finish=resolve;});
 const pending=ask('check my strategy');
 assert.equal(strategy.interrupt(env),true);
 assert.equal(strategy.interrupt(env),false);
 assert.match((await pending).text,/Stopped the strategy review/);
 finish({id:'f',text:'edited'});await flush();
 assert.equal(writes(),before);
 assert.ok(env.load().saturnStrategy);
});
test('an interrupted candle refresh preserves the last actual check',async()=>{
 const {env,ask}=fixture();
 await ask('read my strategy');await ask('approve the rules');
 assert.match((await ask('check my strategy')).text,/NOT MET/);
 let finish;
 env.candles=()=>new Promise(resolve=>{finish=resolve;});
 const waiting=ask('check again');await flush();
 assert.equal(strategy.interrupt(env),true);
 assert.match((await waiting).text,/Stopped/);
 finish([{...bars[0],close:11}]);await flush();
 assert.match((await ask('why rule one')).text,/NOT MET/);
 assert.equal(strategy.interrupt(env),false);
});
test('an interrupted file search retains the previous unapproved draft',async()=>{
 const {env,ask,replies}=fixture();
 await ask('read my strategy');
 replies.companionList=()=>new Promise(()=>{});
 const pending=ask('read my strategy');
 assert.equal(strategy.interrupt(env),true);
 assert.match((await pending).text,/earlier draft/);
 assert.ok((await ask('resume strategy review')).ok);
 assert.equal(env.load().saturnStrategy,undefined);
});
test('stop releases all active reads and never launches another frame',async()=>{
 const frames=[];
 const env={now:()=>now,candles:(_,f)=>{frames.push(f);return new Promise(()=>{});}};
 const doc={market:'xau',asks:[],cannot:[],rules:['1h','5m','15m','4h','1d'].map((frame,id)=>({
  id,frame,unchecked:[],conditions:[{kind:'colour',dir:'bullish'}]
 }))};
 const pending=strategy.check(doc,env);
 assert.equal(strategy.interrupt({}),false);
 assert.equal(strategy.interrupt(env),true);
 assert.match((await pending).error,/interrupted/);
 assert.deepEqual(frames,['1h','5m','15m']);
});
test('release retires the old request without restoring private content',async()=>{
 const {env,ask,replies}=fixture();
 await ask('read my strategy');await ask('approve the rules');await ask('check my strategy');
 replies.companionText=()=>new Promise(()=>{});
 const waiting=ask('why rule one');
 strategy.release(env);
 assert.equal((await waiting).ok,false);
 assert.equal(strategy.interrupt(env),false);
 assert.equal(ask('why rule one'),undefined);
});
