import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

async function fixture({offset=0,count=100,different=false,neutral=false}={}){
 const boundary=1800000000,ref=boundary+7200,steps={'1d':86400,'4h':14400,'1h':3600,'15m':900};
 let panel=1,calls=0;
 const bars=f=>{
  calls++;
  const n=f==='1h'?count:100,end=f==='1h'?ref-offset:boundary;
  return Array.from({length:n},(_,i)=>({time:end-(n-i)*steps[f],open:101,high:104,low:97,
   close:different&&f==='1h'?103:102}));
 };
 const snapshots=[];
 const env={now:()=>ref*1000,chartState:()=>({activeChart:panel,ready:true}),
  drawingChart:()=>({market:()=>'xau',interval:()=>'1h',bars:()=>bars('1h'),fmt:String}),
  candles:(_,f)=>bars(f),engine:b=>{
   const step=b[1].time-b[0].time,end=b.at(-1).time+step;
   snapshots.push({step,end});
   if(neutral&&step===3600&&end===boundary)return {last:null};
   const up=end<=boundary;
   return {last:{breakIdx:b.length-1,level:up?100:103},trend:up?1:-1,
    prot:{p:up?95:106,i:30},ext:{p:up?104:97,i:55}};
  }};
 const ask=q=>M.turn(q,env).run();
 assert.equal((await ask('analyse gold')).ok,true);
 calls=0;snapshots.length=0;
 return {ask,env,snapshots,calls:()=>calls,move:()=>panel++};
}
const compare='compare H4 and H1 at their last shared close';
test('reconstructs directions without later candles or a fresh read',async()=>{
 const p=await fixture();
 const r=await p.ask(compare);
 assert.match(r.text,/H1 closed at 102.*2 later candles excluded.*At shared close • aligned.*Latest saved • opposed.*Direction changed since that close • H1.*split appeared after/s);
 assert.deepEqual(p.snapshots,[{step:3600,end:1800000000}]);
 assert.match((await p.ask('previous shared close')).text,/Shared close 2 of/);
 assert.match((await p.ask('next common close')).text,/Shared close 1 of/);
 assert.equal((await p.ask('later shared close')).ok,false);
 assert.match((await p.ask('same shared close')).text,/Shared close 1 of/);
 assert.equal(p.calls(),0);
});
test('separates missing candles from mismatched timestamps and insufficient history at cutoff',async()=>{
 for(const [options,reason] of [[{count:0},/60 more usable/],[{offset:60},/No identical candle/],[{count:61},/H1 • 59/]]){
  const p=await fixture(options);
  const r=await p.ask(compare);
  assert.equal(r.ok,false);
  assert.match(r.text,reason);
  assert.equal(p.calls(),0);
 }
});
test('warn about different prices and unknown directions and reject superseded reads',async()=>{
 const p=await fixture({different:true,neutral:true});
 await p.ask('did H4 and H1 disagree');
 const r=await p.ask('was the split just a timing issue?');
 assert.match(r.text,/At shared close • unconfirmed.*Close prices differ.*full comparison is unavailable/s);
 const queued=M.turn('previous shared close',p.env);
 p.move();
 assert.match((await queued.run()).text,/chart changed/);
});
