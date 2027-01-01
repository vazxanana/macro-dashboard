import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

async function fixture(options={}){
  const ref=1800000000,steps={'1d':86400,'4h':14400,'1h':3600,'15m':900};
  let calls=0,panel=1;
  const bars=f=>{
    calls++;
    return Array.from({length:100},(_,i)=>{
      const age=100-i;
      const touch=f==='4h'?[4,3,2].includes(age):f==='1h'&&(options.hits||[8,6,5,1]).includes(age);
      return {time:ref-age*steps[f],open:101,high:104,low:touch?98:101,close:options.loss&&f==='1h'&&age===5?99:102};
    }).filter((_,i)=>!(f==='4h'&&options.gap&&i===98));
  };
  const env={now:()=>ref*1000,chartState:()=>({activeChart:panel,ready:true}),
    drawingChart:()=>({market:()=>'xau',interval:()=>'1h',bars:()=>bars('1h'),fmt:String}),
    candles:(_,f)=>bars(f),engine:b=>{
      calls++;
      const sec=b[1].time-b[0].time;
      const age=sec===14400?5:sec===3600?(options.latest?1:11):2;
      return {trend:1,last:{breakIdx:b.findIndex(x=>x.time===ref-age*sec),level:sec===3600&&options.invalid?103:100},
        prot:{p:95,i:30},ext:{p:104,i:55}};
    }};
  const ask=q=>{const task=M.turn(q,env);assert.ok(task,q);return task.run();};
  assert.ok((await ask('analyse gold')).ok);
  await ask('compare direction evidence for H4 and H1');
  calls=0;
  return {env,ask,calls:()=>calls,move:()=>panel++};
}
test('pair coverage excludes pre-confirmation tests and straddling candles without a refresh',async()=>{
  const f=await fixture();
  assert.ok(M.ownsReadingChange('did their retests overlap?',f.env));
  assert.match((await f.ask('check retest coverage')).text,/H4 · touching candles ending by the second confirmation 1, spanning it 1, wholly within shared history 1.*H4 · 2 full candles.*H1 · 10 full candles/s);
  assert.match((await f.ask('did both retests overlap?')).text,/2 overlapping retest windows · 180 minutes combined.*exact times.*unknown/s);
  assert.equal(f.calls(),0);
});
test('separate same-close matches from duration and do not confuse a loss with a hold',async()=>{
  const f=await fixture({loss:true});
  assert.match((await f.ask('did both retests close together?')).text,/2 matching close times.*own levels on 1.*break side on 0/);
  assert.match((await f.ask('what happened after both breaks confirmed?')).text,/H1 · 10 full candles.*4 touched, 3 closed beyond.*1 closed at or back/);
  assert.equal(f.calls(),0);
});
test('shared cursor retains the chosen window after failed navigation and shows subsequent full closes',async()=>{
  const f=await fixture();
  assert.match((await f.ask('shortest shared retest')).text,/Window 1 of 2.*60 minutes.*after the overlap ended/s);
  assert.match((await f.ask('next shared retest')).text,/Window 2 of 2.*120 minutes/s);
  assert.equal((await f.ask('next shared retest')).ok,false);
  assert.match((await f.ask('what happened after that shared retest?')).text,/Window 2 of 2.*H4 · Next full candle.*H1 · Next full candle/s);
  assert.match((await f.ask('previous retest overlap')).text,/Window 1 of 2/);
  assert.match((await f.ask('longest shared retest')).text,/Window 2 of 2/);
});
test('adjacent windows give no overlap, tied durations use earliest and unchanged evidence stays local',async()=>{
  const adjacent=await fixture({hits:[9,4]});
  assert.match((await adjacent.ask('compare retest windows')).text,/0 overlapping.*Adjacent windows do not count/s);
  const tied=await fixture({hits:[8,5]});
  assert.match((await tied.ask('longest shared retest')).text,/Durations tie.*Window 1 of 2/s);
  assert.equal(tied.calls(),0);
});
test('reject invalid baseline, absent post-break evidence, gaps and queued panel changes',async()=>{
  const bad=await fixture({invalid:true});
  assert.match((await bad.ask('compare retest windows')).text,/No retest inferred.*Two verified break closes/s);
  const latest=await fixture({latest:true});
  assert.match((await latest.ask('check retest coverage')).text,/No common closed history/);
  const gap=await fixture({gap:true});
  assert.match((await gap.ask('compare retest windows')).text,/Stopped before.*whole candle/s);
  const queued=M.turn('first shared retest',gap.env);
  gap.move();
  assert.equal((await queued.run()).ok,false);
});
