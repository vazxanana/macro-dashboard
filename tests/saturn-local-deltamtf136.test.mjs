import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

async function fixture(){
 let now=1800000000,panel=1,calls=0;
 const sec={'1d':86400,'4h':14400,'1h':3600,'15m':900};
 const bars=f=>Array.from({length:100},(_,i)=>({time:now-(100-i)*sec[f],open:101,high:103,low:100,close:102}));
 const env={now:()=>now*1000,chartState:()=>({activeChart:panel,ready:true}),
  drawingChart:()=>({interval:()=>'1h',market:()=>'xau',bars:()=>bars('1h'),fmt:n=>n.toFixed(2)}),
  engine:()=>({last:null}),candles:async(_,f)=>{calls++;return bars(f);}};
 const turn=q=>M.turn(q,env),ask=q=>turn(q).run();
 assert.ok((await ask('analyse gold')).ok);
 return {turn,ask,calls:()=>calls,move:()=>panel++,advance:()=>now+=1800};
}
test('a single recorded read cannot fulfill a comparison without a refresh',async()=>{
 const f=await fixture(),reads=f.calls();
 const result=await f.ask('what changed on h4 without refreshing?');
 assert.equal(result.ok,false);assert.match(result.text,/only have one/);
 assert.equal(f.calls(),reads);
});
test('narrow by topic and frame, broaden and restore without any new reads',async()=>{
 const f=await fixture();
 await f.ask('what changed on h4?');
 const reads=f.calls();
 assert.match((await f.ask('what changed in supply on h1 in that comparison?')).text,/H1 .*supply/);
 const focus=await f.ask('and demand?');
 assert.match(focus.text,/H1 .*demand/);assert.doesNotMatch(focus.text,/H4 \(/);
 assert.match((await f.ask('what about H4?')).text,/H4 .*demand/);
 assert.match((await f.ask('show all timeframes')).text,/Daily .*demand[\s\S]*M15 .*demand/);
 const original=await f.ask('repeat the last comparison');
 assert.match(original.text,/H4 \(/);assert.doesNotMatch(original.text,/H1 \(/);
 assert.equal(f.calls(),reads);
 await f.ask('what changed?');
 assert.ok(f.calls()>reads);
});
test('a missing timeframe leaves the prior focus intact',async()=>{
 const f=await fixture();
 await f.ask('what changed?');
 const reads=f.calls();
 await f.ask('just H1');
 assert.equal((await f.ask('only M5')).ok,false);
 assert.match((await f.ask('repeat those changes')).text,/H1 \(/);
 assert.equal(f.calls(),reads);
});
for(const action of ['move','advance','supersede'])test('a queued comparison checks '+action,async()=>{
 const f=await fixture();
 await f.ask('what changed?');
 const reads=f.calls(),old=f.turn('show H1 demand from that comparison');
 if(action==='supersede')await f.ask('only H4');
 else f[action]();
 assert.equal((await old.run()).ok,false);
 assert.equal(f.calls(),reads);
});
test('declining counts are reported even if prices and zone edges have not moved',()=>{
 const view=n=>({market:'xau',ref:10000,price:103,panel:1,replay:false,fmt:String,reads:[
  {f:'1h',closed:[{time:5000}],r:{asOf:5000,way:0,levels:{support:{price:99,touches:n}},
   relevant:{demand:{time:100,low:98,high:99,visits:n}}}}]});
 const out=M.changesSince(view(5),view(2));
 assert.match(out,/fewer visible touches \(5 → 2\)/);
 assert.match(out,/fewer recorded return visits \(5 → 2\)/);
});
