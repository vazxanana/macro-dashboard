import {test} from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

function fixture(){
  let panel=1;
  const now=1800000000,sec={'1d':86400,'4h':14400,'1h':3600,'15m':900};
  const bars=Object.fromEntries(Object.entries(sec).map(([f,n])=>[f,
    Array.from({length:101},(_,i)=>({time:Math.floor(now/n)*n-(100-i)*n,open:100,low:95,high:105,close:101}))]));
  const computed=[],reads=[];
  const env={now:()=>now*1000,chartState:()=>({activeChart:panel,ready:true}),
    drawingChart:()=>({market:()=>'xau',interval:()=>'1h',fmt:String,bars:()=>{reads.push('1h');return bars['1h'];}}),
    candles:async(_,f)=>{reads.push(f);return bars[f];},
    engine:W=>{computed.push(W[1].time-W[0].time);return {last:null};}};
  return {env,bars,reads,computed,switchPanel:()=>panel++,ask:q=>M.turn(q,env).run()};
}
test('refresh reloads each requested feed, reusing only unchanged closed candle calculations',async()=>{
  const p=fixture();
  assert.ok((await p.ask('analyse gold')).ok);
  assert.equal(p.computed.length,4);
  p.bars['4h'].at(-1).close=102; // still forming
  assert.ok((await p.ask('do the timeframes agree?')).ok);
  assert.equal(p.reads.length,8);
  assert.equal(p.computed.length,4);
  p.bars['1h'][20].high=109; // a provider correction before the latest candle
  await p.ask('what would invalidate it?');
  assert.deepEqual(p.computed.slice(4),[3600]);
  p.bars['15m'].at(-2).close=104;
  assert.match((await p.ask('analyse gold')).text,/Last close 104/);
  assert.deepEqual(p.computed.slice(5),[900]);
});
test('do not reuse frame analyses across panels, engine replacements or releases',async()=>{
  const p=fixture();
  await p.ask('analyse gold');
  p.switchPanel();
  await p.ask('analyse gold');
  assert.equal(p.computed.length,8);
  const original=p.env.engine;
  p.env.engine=W=>original(W);
  await p.ask('analyse gold');
  assert.equal(p.computed.length,12);
  M.release(p.env);
  await p.ask('analyse gold');
  assert.equal(p.computed.length,16);
});
test('duplicate frame requests use one source and omit unrelated visible candles',async()=>{
  const p=fixture();
  const r=await M.read(p.env,{markets:['xau'],frames:['4h','4h','15m']});
  assert.ok(r.ok);
  assert.deepEqual(p.reads,['4h','15m']);
  assert.deepEqual(r.data.reads.map(x=>x.f),['4h','15m']);
});
test('an interrupted desk lookup starts no fallback and does no redundant structure calculation',async()=>{
  const p=fixture();
  let finish;
  const pending=new Promise(resolve=>finish=resolve);
  p.env.deskCan=()=>true;
  p.env.desk=()=>pending;
  const result=p.ask('analyse gold');
  M.release(p.env);
  finish([]);
  assert.equal((await result).ok,false);
  assert.deepEqual(p.reads,['1h']);
  assert.deepEqual(p.computed,[]);
});
