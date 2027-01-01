import {test} from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

function fixture(){
  const now=1800000000,rows={'1h':3600,'4h':14400,'1d':86400,'15m':900};
  const feeds=Object.fromEntries(Object.entries(rows).map(([f,n])=>[f,Array.from({length:80},
    (_,i)=>({time:Math.floor(now/n)*n-(80-i)*n,open:100,high:105,low:95,close:101}))]));
  const reads=[];
  let panel=1;
  const env={now:()=>now*1000,chartState:()=>({activeChart:panel,ready:true}),
    drawingChart:()=>({market:()=>'xau',interval:()=>'1h',bars:()=>feeds['1h'],fmt:String}),
    candles:(_,f)=>{reads.push(f);return feeds[f];},engine:()=>({last:null})};
  return {env,feeds,reads,move:()=>panel++,ask:q=>M.turn(q,env).run(),
    read:(...frames)=>M.read(env,{markets:['xau'],frames})};
}

test('one hung feed leaves other frames readable and cannot provide confirmation',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const p=fixture();
  p.feeds['15m']=new Promise(()=>{});
  const result=p.read('1h','15m');
  t.mock.timers.tick(6000);
  const out=await result;
  assert.equal(out.ok,true);
  assert.match(out.text,/M15: not read, the feed timed out/);
  assert.equal(out.data.combined.unavailableLower,'15m');
  assert.deepEqual(M.spec(out.data).items.map(x=>x.frame),['1h']);
});
test('desk timeout or malformed candles can recover from a second source',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const p=fixture();
  p.env.deskCan=()=>true;
  p.env.desk=({tf})=>tf==='4h'?new Promise(()=>{}):[null,{...p.feeds['15m'][0],low:200}];
  const result=p.read('4h','15m');
  t.mock.timers.tick(2000);
  assert.equal((await result).data.combined.count,2);
  assert.deepEqual(p.reads.sort(),['15m','4h']);
});
test('release interrupts even if the desk never settles and suppresses fallback',async()=>{
  const p=fixture();
  p.env.deskCan=()=>true;
  p.env.desk=()=>new Promise(()=>{});
  const run=p.ask('analyse gold');
  M.release(p.env);
  assert.match((await run).text,/interrupted/);
  assert.deepEqual(p.reads,[]);
});
test('duplicate timestamps cannot create history and corrected closes win over invalid quotes',async()=>{
  const p=fixture(),last=p.feeds['1h'].at(-1);
  p.feeds['4h']=Array(100).fill(p.feeds['4h'][0]);
  p.feeds['1h'].push({...last,close:104},{...last,close:200},null);
  const out=await p.read('4h','1h');
  assert.equal(out.data.price,104);
  assert.equal(out.data.reads[0].r.short,1);
  assert.equal(out.data.reads[1].closed.length,80);
});
test('full outage distinguishes empty feed, failure and short history',async()=>{
  const p=fixture();
  p.feeds['1h'].length=3;
  p.env.candles=(_,f)=>{if(f==='4h')throw Error('private');return [];};
  const out=await p.read('4h','1h','15m');
  assert.equal(out.ok,false);
  assert.match(out.text,/H4: not read, the feed was unavailable/);
  assert.match(out.text,/H1: not read, only 3 closed candles/);
  assert.match(out.text,/M15: not read, the feed returned no usable/);
  assert.doesNotMatch(out.text,/private/);
});
test('feed status is read-only and retry refreshes the original comparison',async()=>{
  const p=fixture(),saved=p.feeds['4h'];
  p.feeds['4h']=[];
  await p.ask('analyse gold');
  p.reads.length=0;
  assert.match((await p.ask('which timeframes are missing?')).text,/H4: not read/);
  assert.deepEqual(p.reads,[]);
  p.feeds['4h']=saved;
  assert.ok((await p.ask('retry missing feeds')).ok);
  assert.deepEqual(p.reads.sort(),['15m','1d','4h']);
  assert.match((await p.ask('show feed status')).text,/All requested timeframes/);
});
test('changed panel invalidates pending retry before any new reads',async()=>{
  const p=fixture();
  p.feeds['4h']=[];
  await p.ask('analyse gold');
  const retry=M.turn('refresh unavailable feeds',p.env);
  p.reads.length=0;
  p.move();
  assert.equal((await retry.run()).ok,false);
  assert.deepEqual(p.reads,[]);
});

test('interrupt releases the current comparison without requiring the feed to settle',async()=>{
 const p=fixture();
 p.env.candles=()=>new Promise(()=>{});
 const reading=p.ask('analyse gold');
 assert.equal(M.interrupt(p.env),true);
 assert.equal(M.interrupt(p.env),false);
 assert.match((await reading).text,/interrupted/);
});
