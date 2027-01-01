import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

async function setup(neutral=false){
  const t=1800000000,steps={'1d':86400,'4h':14400,'1h':3600,'15m':900};
  let panel=1,calls=0;
  const bars=f=>{
    calls++;
    return Array.from({length:80},(_,i)=>({time:t-(80-i)*steps[f],open:101,high:104,low:97,close:102}));
  };
  const env={now:()=>t*1000,chartState:()=>({activeChart:panel,ready:true}),
    drawingChart:()=>({market:()=>'xau',interval:()=>'1h',bars:()=>bars('1h'),fmt:String}),
    candles:(_,f)=>bars(f),
    engine:b=>{
      const step=b[1].time-b[0].time;
      if(neutral&&step===14400)return {last:null};
      const up=step!==14400;
      return {last:{breakIdx:step===3600?78:79,level:up?100:103},trend:up?1:-1,
        prot:{p:up?95:106,i:30},ext:{p:up?104:97,i:75}};
    }};
  const ask=q=>M.turn(q,env).run();
  assert.equal((await ask('analyse gold')).ok,true);
  calls=0;
  return {ask,env,calls:()=>calls,move:()=>panel++};
}
test('navigate adjacent splits and then inspect an aligned pair on one snapshot',async()=>{
  const p=await setup();
  assert.match((await p.ask('where does alignment break down?')).text,/1 aligned, 2 opposed, 0 unconfirmed/);
  assert.match((await p.ask('explain the first split')).text,/Daily and H4 disagreed/);
  assert.match((await p.ask('next split')).text,/H4 and H1 disagreed/);
  assert.equal((await p.ask('next split')).ok,false);
  assert.match((await p.ask('which one confirmed first?')).text,/H1 confirmed .*H4 confirmed 60 minutes later/);
  assert.match((await p.ask('first aligned pair')).text,/H1 and M15 agreed/);
  assert.equal(p.calls(),0);
});
test('a directionless middle interval cannot be skipped to imply agreement',async()=>{
  const p=await setup(true);
  assert.match((await p.ask('show the alignment map')).text,/H4 excluded.*no confirmed direction.*1 aligned, 0 opposed, 2 unconfirmed/s);
  assert.equal((await p.ask('first split')).ok,false);
});
test('order by confirmation close, group ties, reject superseded or moved readings',async()=>{
  const p=await setup();
  assert.match((await p.ask('which timeframe confirmed last?')).text,/H1 up.*Daily up.*H4 down.*M15 up.*same close/s);
  const old=M.turn('show the alignment map',p.env);
  await p.ask('which timeframes were aligned?');
  assert.equal((await old.run()).ok,false);
  const queued=M.turn('explain the first split',p.env);
  p.move();
  assert.equal((await queued.run()).ok,false);
  assert.equal(p.calls(),0);
});
