import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

async function fixture(options={}){
 const ref=1800000000,steps={'1d':86400,'4h':14400,'1h':3600,'15m':900};
 let panel=1,calls=0;
 const bars=f=>{
  calls++;
  const n=options.short&&f==='4h'?12:100;
  return Array.from({length:n},(_,i)=>({time:ref-(n-i)*steps[f],open:101,high:104,low:97,
   close:f==='4h'&&i===98&&options.failed?99:f==='1h'&&options.edit===i?103:102}))
   .filter((_,i)=>!(options.gap&&f==='4h'&&i===98));
 };
 const env={now:()=>ref*1000,chartState:()=>({activeChart:panel,ready:true}),
  drawingChart:()=>({market:()=>'xau',interval:()=>'1h',bars:()=>bars('1h'),fmt:String}),
  candles:(_,f)=>bars(f),engine:b=>{
   calls++;
   const step=b[1].time-b[0].time,age=step===14400?options.gap?1:2:step===3600?1:0;
   return {last:{breakIdx:b.length-1-age,level:options.unconfirmed&&step===3600?103:100},
    trend:1,prot:{p:95,i:30},ext:{p:104,i:55}};
  }};
 const ask=q=>{const turn=M.turn(q,env);assert.ok(turn,q);return turn.run();};
 const choose=()=>ask('explain direction evidence for H4 and H1');
 assert.ok((await ask('analyse gold')).ok);
 await choose();
 calls=0;
 return {ask,choose,env,calls:()=>calls,move:()=>panel++};
}

test('selected pair uses close timestamps, distinguishes candle count from age, never refreshes',async()=>{
 const p=await fixture();
 assert.equal(M.ownsReadingChange('which one confirmed first?',p.env),true);
 assert.match((await p.ask('which one confirmed first?')).text,/H4 first, H1 420 minutes later/);
 assert.match((await p.ask('how many candles since each break?')).text,/480 minutes since the break close · 2 later recorded candles.*60 minutes since the break close · 1 later recorded candle/s);
 assert.match((await p.ask('compare the latest close times')).text,/Both recorded times coincide/);
 assert.match((await p.ask('show the break candle on H1')).text,/H1 · Opened .*open 101, high 104, low 97, close 102/);
 assert.match((await p.ask('did both breaks hold?')).text,/All 2 subsequent closes stayed beyond.*The subsequent close stayed beyond/s);
 assert.equal(p.calls(),0);
});
test('reference price and own closes are distinguished, other frames do not replace selection',async()=>{
 const p=await fixture();
 assert.match((await p.ask('which protected levels are challenged?')).text,/Reference · M15.*Own close 102.*Reference not beyond protection/s);
 assert.equal((await p.ask('did M15 hold its break?')).ok,false);
 assert.match((await p.ask('what would invalidate H1 in this pair?')).text,/H1 · Own close.*below 95/s);
 assert.equal((await p.ask('were the old closes revised?')).ok,false);
 assert.equal(M.ownsReadingChange('show the break candle on H1 and open an order',p.env),false);
 const late=M.turn('did both breaks hold?',p.env);p.move();
 assert.equal((await late.run()).ok,false);
 assert.equal(p.calls(),0);
});
test('a gap interrupts continuity and a failed hold is not evidence of a reversal',async()=>{
 const p=await fixture({gap:true});
 assert.match((await p.ask('check the pair for gaps')).text,/First spacing gap.*Regular spacing/s);
 assert.match((await p.ask('did H4 hold its break?')).text,/continuous hold is unknown/);
 assert.match((await p.ask('what should I check next for this pair?')).text,/verify session boundaries/);
 const f=await fixture({failed:true});
 assert.match((await f.ask('what happened after each break?')).text,/First close back.*99.*does not establish a reversal/s);
});
test('an unconfirmed break cannot be ordered against another',async()=>{
 const p=await fixture({unconfirmed:true});
 assert.match((await p.ask('how reliable is this pair?')).text,/close does not confirm.*verify the recorded break/s);
 assert.match((await p.ask('compare break times')).text,/Not enough evidence/);
});
for(const edit of [98,99])test('revision of '+(edit===98?'break':'latest')+' close blocks change claims',async()=>{
 const options={short:true},p=await fixture(options);
 options.short=false;options.edit=edit;
 assert.ok((await p.ask('retry missing feeds')).ok);
 await p.choose();
 const calls=p.calls();
 const revision=edit===98?/Earlier break close revised/:/previous candle revised/;
 assert.match((await p.ask('were the old closes revised?')).text,revision);
 assert.match((await p.ask('what changed on H1 in this pair?')).text,revision);
 assert.match((await p.ask('what changed in this direction pair?')).text,/No verified direction transition.*Direction changes cannot be verified/s);
 assert.equal(p.calls(),calls);
});
