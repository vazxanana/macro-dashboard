import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const M=createRequire(import.meta.url)('../assets/saturn-mtf.js');
const frame=(f,way,more={})=>({f,r:{way,asOf:10000,...more}});
const data=reads=>({market:'xau',ref:30000,panel:1,replay:false,fmt:v=>v.toFixed(2),reads});
const before=data([frame('4h',1),frame('1h',0),frame('15m',1)]);
const after=data([frame('4h',-1,{asOf:24400,broke:100,brokeAt:24400}),frame('1h',1),frame('15m',1)]);
const report=(mode,d=after)=>M.changesSince(before,d,{topic:'direction',mode});

test('a reversal differs from acquiring direction or retaining it',()=>{
  const flip=report('flip');
  assert.match(flip,/H4 — up → down.*new break.*below 100\.00/);
  assert.doesNotMatch(flip,/H1|M15/);
  assert.match(report('up'),/H1 — no direction → up/);
  assert.match(report('steady'),/M15 — unchanged/);
  assert.match(report('down'),/H4 — up → down/);
});
test('old breaks and delayed candles are not fresh evidence',()=>{
  const d=data([frame('4h',-1,{brokeAt:9800,broke:99}),frame('15m',-1,{delayed:true})]);
  assert.match(report('flip',d),/same last candle time.*existing break.*revised candle history/);
  assert.match(report('flip',d),/M15 — latest candles delayed/);
  assert.match(report('flip',data([frame('1h',-1,{asOf:50})])),/No comparable.*\nH1 — candle history moved backwards/);
});
test('follow-ups reuse the same comparison and reject a late panel switch',async()=>{
  const now=1800000000,sec={'1d':86400,'4h':14400,'1h':3600,'15m':900};
  const bars=f=>Array.from({length:100},(_,i)=>({time:now-(100-i)*sec[f],open:101,high:103,low:100,close:102}));
  let calls=0,panel=1;
  const env={now:()=>now*1000,chartState:()=>({activeChart:panel,ready:true}),
    drawingChart:()=>({interval:()=>'1h',market:()=>'xau',bars:()=>bars('1h'),fmt:n=>n.toFixed(2)}),
    engine:()=>({last:null}),candles:async(_,f)=>{calls++;return bars(f);}};
  const ask=q=>M.turn(q,env).run();
  assert.ok((await ask('analyse gold')).ok);
  assert.match((await ask('which timeframes flipped and why?')).text,/No matching readings/);
  const count=calls;
  assert.match((await ask('did H4 flip?')).text,/H4 — no, unchanged/);
  assert.match((await ask('which ones stayed the same?')).text,/same comparison/);
  assert.equal((await ask('why did M5 reverse?')).ok,false);
  const old=M.turn('why did H4 flip?',env);
  panel=2;
  assert.equal((await old.run()).ok,false);
  assert.equal(calls,count);
});
