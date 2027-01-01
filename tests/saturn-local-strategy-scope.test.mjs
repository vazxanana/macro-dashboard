import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-strategy.js';

async function pair(){
 let doc='Gold.\n- Buy when the 1h close is above the previous candle high.\n- Buy when the 4h close is above the previous candle high.';
 let now=Date.UTC(2026,1,11,15,30),saved={},reads=0,close=2005,offline=false;
 const api=async b=>b.action==='companionList'?{files:[{id:'a',name:'plan.md',indexed:true}]}:{id:'a',text:doc};
 const env={now:()=>now,load:()=>structuredClone(saved),save:v=>{saved=structuredClone(v);},
  chartState:()=>({market:'xau',frame:'1h',ready:true,activeChart:1}),
  candles:async(k,f)=>{
   reads++;
   if(offline&&f==='1h')return [];
   const step=f==='4h'?14400:3600,end=Math.floor(now/1000/step)*step;
   return Array.from({length:50},(_,i)=>({time:end-(50-i)*step,open:2000,low:1990,
    high:i===49?Math.max(2010,close+1):2010,close:i===49&&f==='1h'?close:2005}));
  }};
 const ask=q=>S.turn(q,env,api)?.run();
 await ask('read my strategy');
 assert.equal((await ask('approve the rules')).ok,true);
 assert.match((await ask('check my strategy')).text,/Rule 2/);
 now+=60000;close=2020;await ask('check again');
 return {ask,env,reads:()=>reads,offline:()=>{offline=true;},edit:()=>{doc+='\nChanged.';},advance:()=>{now+=240000;}};
}

test('scoped comparisons use previous observations and avoid unrelated rule evidence',async()=>{
 const p=await pair(),n=p.reads();
 const answer=await p.ask('what changed for rule one on H1?');
 assert.match(answer.text,/Rule 1.*NOT MET → MET.*2005.*2020/);
 assert.doesNotMatch(answer.text,/Rule 2|Buy when/);
 assert.match(answer.text,/Same candle time/);
 assert.equal(p.reads(),n);
 assert.equal((await p.ask('compare rule 1 on H4')).ok,false);
});
test('timeframe and status filters distinguish stable results from changed evidence',async()=>{
 const p=await pair();
 const reply=(await p.ask('which rules stayed the same on H4?')).text;
 assert.match(reply,/Rule 2.*unchanged/);
 assert.doesNotMatch(reply,/Rule 1/);
 assert.match((await p.ask('which rules are newly met?')).text,/Rule 1/);
 assert.match((await p.ask('compare the last two checks on H4')).text,/Rule 2/);
});
test('lost evidence is unknown instead of an observed failure',async()=>{
 const p=await pair();p.offline();await p.ask('check again');
 assert.match((await p.ask('which rules became unknown?')).text,/Rule 1.*MET → UNKNOWN/);
 assert.match((await p.ask('which rules stopped being met?')).text,/No rules matched/);
});
test('scope cannot add actions, bypass approval or disclose an expired first check',async()=>{
 const p=await pair();
 for(const q of ['compare rule two and draw','do not compare rule one','what changed on H1 and buy'])
  assert.equal(S.hasFollowup(q,p.env),false);
 p.advance();
 assert.match((await p.ask('compare rule one')).text,/check again/i);
 p.edit();
 const r=await p.ask('compare rule one');
 assert.equal(r.ok,false);
 assert.doesNotMatch(r.text,/2005|2020/);
});
