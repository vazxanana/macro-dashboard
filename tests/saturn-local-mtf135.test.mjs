import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';
import P from '../assets/saturn-planner.js';

async function setup(t,{contact=78,breakAt=79,missing=false,zone=100}={}){
 const start=1800000000;
 let panel=1,ms=start*1000;
 const feeds=Object.fromEntries(Object.entries({'1d':86400,'4h':14400,'1h':3600,'15m':900}).map(([frame,n])=>[
   frame,Array.from({length:80},(_,i)=>({time:start-(80-i)*n,open:102,high:104,low:i>=contact?99:101,close:101}))]));
 if(missing)feeds['15m']=[];
 const previous=globalThis.AureumSaturnPlanner;
 globalThis.AureumSaturnPlanner={...P,release(){},trueRange:()=>[4],levels:()=>({support:[],resistance:[]}),
  zones:(bars,side)=>side==='supply'?[]:[{low:zone-2,high:zone,time:bars[30].time,push:2,visits:1}]};
 t.after(()=>{if(previous)globalThis.AureumSaturnPlanner=previous;else delete globalThis.AureumSaturnPlanner;});
 const reads=[];
 const env={now:()=>ms,chartState:()=>({activeChart:panel,ready:true}),
  drawingChart:()=>({market:()=>'xau',interval:()=>'1h',bars:()=>feeds['1h'],fmt:String}),
  candles:(_,f)=>{reads.push(f);return feeds[f];},
  engine:()=>({last:{breakIdx:breakAt,level:100},trend:1,prot:{p:95,i:30},ext:{p:104,i:75}})};
 const ask=q=>M.turn(q,env).run();
 assert.equal((await ask('analyse gold')).ok,true);
 reads.length=0;
 return {env,reads,ask,move:()=>panel++,expire:()=>ms+=1800000};
}
test('review stays on the recorded higher frame through a timing question',async t=>{
 const f=await setup(t);
 assert.match((await f.ask('Explain the H4 setup')).text,/H4.*demand/);
 const detail=await f.ask('When did that zone visit start?');
 assert.match(detail.text,/M15 contact began.*UTC[\s\S]*break followed the first contact/);
 assert.doesNotMatch(detail.text,/Daily|H1/);
 assert.deepEqual(f.reads,[]);
});
for(const [opts,why] of [
 [{breakAt:77},/preceded this visit/],
 [{breakAt:78},/intrabar order is unknown/],
 [{contact:80},/Proximity alone/],
 [{missing:true},/M15 unavailable.*No substitute/],
 [{zone:90},/Outside the proximity check/]
])test('explain recorded uncertainty '+why,async t=>{
 const f=await setup(t,opts);
 assert.match((await f.ask("Why wasn't that setup confirmed?")).text,why);
 assert.deepEqual(f.reads,[]);
});
test('unread timeframes and the confirmation frame cannot stand in for a higher zone',async t=>{
 const f=await setup(t);
 assert.equal((await f.ask('explain the weekly setup')).ok,false);
 assert.match((await f.ask('explain the M15 setup')).text,/confirmation timeframe/);
 assert.deepEqual(f.reads,[]);
});
for(const move of ['move','expire'])test('reject a stale queued explanation after '+move,async t=>{
 const f=await setup(t);
 const turn=M.turn('break down that trade opportunity',f.env);
 f[move]();
 assert.equal((await turn.run()).ok,false);
 assert.deepEqual(f.reads,[]);
});
