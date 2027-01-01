import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

async function fixture({counts={},delay={},directions={}}={}){
 const ref=1800000000,steps={'1d':86400,'4h':14400,'1h':3600,'15m':900},revised=new Set();
 let now=ref*1000,panel=1,reads=0,engines=0;
 const bars=f=>{
  reads++;
  const n=counts[f]??100;
  return Array.from({length:n},(_,i)=>({time:ref-(n-i+(delay[f]||0))*steps[f],open:101,high:104,low:97,
   close:revised.has(f)&&i===n-1?103:102}));
 };
 const env={now:()=>now,chartState:()=>({activeChart:panel,ready:true}),
  drawingChart:()=>({market:()=>'xau',interval:()=>'1h',bars:()=>bars('1h'),fmt:String}),
  candles:(_,f)=>bars(f),engine:b=>{
   engines++;
   const f=Object.keys(steps).find(k=>steps[k]===b[1].time-b[0].time),trend=directions[f]??1;
   return trend?{last:{breakIdx:b.length-1,level:trend>0?100:103},trend,prot:{p:trend>0?95:106,i:30},ext:{p:trend>0?104:97,i:55}}:{last:null};
  }};
 const ask=q=>{const turn=M.turn(q,env);assert.ok(turn,q);return turn.run();};
 assert.ok((await ask('analyse gold')).ok);
 reads=engines=0;
 return {ask,env,revised,calls:()=>[reads,engines],move:()=>panel++,expire:()=>now+=1800000};
}
test('all pairs include nonadjacent directions and separate a conflict from insufficient history',async()=>{
 const p=await fixture({counts:{'4h':18},directions:{'15m':-1}});
 const q='Is this a real conflict or just missing data?';
 assert.equal(M.ownsReadingChange(q,p.env),true);
 const result=await p.ask(q);
 assert.match(result.text,/2 opposed, 1 aligned, 3 unresolved.*Daily \/ M15 · opposed.*H4 · 18\/60.*short by 42/s);
 assert.match((await p.ask('could missing data resolve this?')).text,/cannot erase an observed conflict.*3 further pair comparisons/s);
 assert.match((await p.ask('which timeframes disagree with M15?')).text,/Daily \/ M15.*H1 \/ M15/s);
 assert.doesNotMatch((await p.ask('show only confirmed conflicts')).text,/H4 \/ M15/);
 assert.deepEqual(p.calls(),[0,0]);
});
test('independent unknowns never turn absence of a conflicting signal into alignment',async()=>{
 const p=await fixture({directions:{'1h':0},delay:{'4h':5}});
 assert.match((await p.ask('show direction gaps')).text,/1 aligned, 5 unresolved.*alignment remains unresolved.*older candles.*no confirmed direction/s);
 assert.match((await p.ask('which timeframe blocks most comparisons?')).text,/2 further pair comparisons.*need both/s);
 assert.match((await p.ask('could missing data change that?')).text,/could still agree or disagree/);
 assert.match((await p.ask('explain direction evidence for H4 and H1')).text,/unknown.*older candles.*no confirmed direction/s);
 assert.deepEqual(p.calls(),[0,0]);
});
test('inspect by position and return to all intervals after a hypothetical omission',async()=>{
 const p=await fixture({directions:{'1h':-1}});
 assert.match((await p.ask('would they agree without H1?')).text,/Hypothetical only.*0 opposed, 3 aligned.*agree/s);
 assert.match((await p.ask('back to the full direction matrix')).text,/3 opposed, 3 aligned/);
 await p.ask('show only confirmed conflicts');
 assert.match((await p.ask('inspect first direction pair')).text,/Daily \/ H1.*break confirmed.*protected/s);
 assert.match((await p.ask('inspect next timeframe pair')).text,/H4 \/ H1/);
 assert.equal((await p.ask('inspect 9 direction pair')).ok,false);
 assert.match((await p.ask('show same direction pair')).text,/H4 \/ H1/);
 assert.equal((await p.ask('explain direction evidence for H1 and H1')).ok,false);
 assert.equal((await p.ask('would they agree without weekly?')).ok,false);
 assert.deepEqual(p.calls(),[0,0]);
});
test('evidence becoming usable or disappearing cannot be described as a confirmed reversal',async()=>{
 const counts={'4h':10},p=await fixture({counts});
 assert.equal((await p.ask('compare direction matrices')).ok,false);
 counts['4h']=100;counts['1h']=15;
 assert.ok((await p.ask('retry missing feeds')).ok);
 const calls=p.calls();
 assert.match((await p.ask('what changed in the direction matrix?')).text,/Daily \/ H4 · unknown → aligned · gained.*Daily \/ H1 · aligned → unknown · lost/s);
 assert.match((await p.ask('which timeframe pairs lost evidence?')).text,/H1 \/ M15 · aligned → unknown/);
 assert.match((await p.ask('which pairs became comparable?')).text,/H4 \/ M15 · unknown → aligned/);
 assert.deepEqual(p.calls(),calls);
});
test('previously recorded closing candles are checked before reporting changes',async()=>{
 const p=await fixture({counts:{'4h':12}});
 p.revised.add('1h');
 await p.ask('retry missing feeds');
 assert.match((await p.ask('compare direction matrices')).text,/Daily \/ H1 · unverified · H1 previous candle revised/);
});
test('retired, stale and wrong-panel requests cannot publish evidence',async()=>{
 const p=await fixture();
 const old=M.turn('show direction matrix',p.env);
 await p.ask('show direction gaps');
 assert.equal((await old.run()).ok,false);
 const next=M.turn('show direction matrix',p.env);p.move();
 assert.equal((await next.run()).ok,false);
 const f=await fixture(),late=M.turn('show direction evidence',f.env);f.expire();
 assert.equal((await late.run()).ok,false);
 assert.deepEqual(p.calls(),[0,0]);
});
