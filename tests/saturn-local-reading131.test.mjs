import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

async function fixture(delayed=false){
  const ref=1800000000,sec={'1d':86400,'4h':14400,'1h':3600,'15m':900};
  let now=ref,panel=1,reads=0;
  const bars=f=>Array.from({length:100},(_,i)=>({
    time:ref-(100-i+(delayed&&f==='4h'?6:0))*sec[f],open:101,high:104,low:99,close:102
  }));
  const env={now:()=>now*1000,chartState:()=>({activeChart:panel,ready:true}),
    drawingChart:()=>({interval:()=>'1h',market:()=>'xau',bars:()=>bars('1h'),fmt:v=>v.toFixed(2)}),
    candles:async(_,f)=>{reads++;return bars(f);},
    engine:b=>{
      const interval=b[1].time-b[0].time;
      if(interval===900)return {last:null};
      const down=interval===14400;
      return {last:{breakIdx:95,level:down?103:101},trend:down?-1:1,prot:{i:89,p:down?104:99},ext:{i:97,p:down?99:104}};
    }};
  const ask=q=>M.turn(q,env).run();
  assert.ok((await ask('analyse gold')).ok);
  return {ask,env,reads:()=>reads,switchPanel:()=>panel++,expire:()=>now+=1800};
}
test('recorded split names both break levels and retains chronological frame order',async()=>{
  const f=await fixture(),n=f.reads();
  const r=await f.ask('Why did H1 and H4 disagree?');
  assert.match(r.text,/H4 and H1 disagreed.*\nH4 was down.*below 103.*above 104.*\nH1 was up.*above 101.*below 99/);
  assert.doesNotMatch((await f.ask('What about the higher one?')).text,/H1 was up/);
  assert.match((await f.ask('what invalidates the faster chart?')).text,/H1 was up/);
  assert.match((await f.ask('What would resolve that disagreement?')).text,/Agreement still needs both/);
  assert.equal(f.reads(),n);
});
test('an agreeing pair still identifies an opposing intervening interval',async()=>{
  const f=await fixture();
  assert.match((await f.ask('did daily and H1 disagree?')).text,/agreed on direction[\s\S]*Between them, H4 went the other way/);
  assert.match((await f.ask('which timeframes went against daily?')).text,/Same direction — H1.*Opposite direction — H4.*\nM15 excluded/);
});
test('neutral, stale, duplicate and absent references do not invent disagreement',async()=>{
  const f=await fixture(true),n=f.reads();
  assert.match((await f.ask('did H4 and M15 agree?')).text,/can’t establish agreement[\s\S]*older candles[\s\S]*no confirmed direction/);
  for(const q of ['why did H1 disagree with H1?', 'did M5 and H1 disagree?', 'which charts opposed H4?'])
    assert.equal((await f.ask(q)).ok,false,q);
  assert.equal(f.reads(),n);
});
test('a later question, panel change or expired recording invalidates a queued explanation',async()=>{
  for(const event of ['switchPanel','expire','ask']){
    const f=await fixture(),old=M.turn('did H4 and H1 agree?',f.env);
    if(event==='ask')await f.ask('did H1 and daily agree?');else f[event]();
    assert.equal((await old.run()).ok,false);
  }
});
