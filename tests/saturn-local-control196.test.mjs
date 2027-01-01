import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

const first=1704067200;
function fixture(shape={}){
 const d={type:'r',t1:first+7200,p1:108,t2:first,p2:100,text:'private label',lbl:'do not quote',...shape};
 let now=(first+10800)*1000;
 const list=[d],sel={mk:'xau',i:0},chart={ready:true,activeChart:1,layout:2,market:'xau',frame:'1h'};
 const bars=[0,1,2,3].map(i=>({time:first+3600+i*3600,open:101,high:i===3?206:109,low:98,close:i===3?200:106}));
 const fail=()=>assert.fail('selection reviews are read-only');
 const cx={TZ:3600,market:()=>chart.market,interval:()=>chart.frame,sec:()=>3600,visible:()=>true,
  replay:()=>chart.replay,bars:()=>bars,chart:{timeScale:()=>({getVisibleLogicalRange:()=>({from:0,to:3}),setVisibleLogicalRange:fail})}};
 const scope={chartState:()=>chart,now:()=>now,drawingChart:()=>cx};
 const env={previewScope:scope,doc:{defaultView:{msDrawState:()=>({sel}),MSDraw:{saved:()=>list,apply:fail},
  BT:{drawingVisible:s=>!s.hideOnIntervals?.includes(chart.frame)}}},
  page:{hands:{state:()=>({n:2,act:chart.activeChart-1,k:chart.market,tf:chart.frame,replay:chart.replay}),layout:fail},pet:{do:fail}}};
 const ask=q=>{const task=C.turn(q,env);assert.deepEqual(task?.actions,[],q);return task.run();};
 return {d,sel,list,chart,bars,cx,scope,env,ask,tick:ms=>now+=ms};
}
test('uses UTC drawing anchors and offsets chart times once, without disclosing labels',async()=>{
 const p=fixture(),r=await p.ask('inspect my selected box');
 assert.match(r.text,/Selected box.*panel 1.*2024-01-01 02:00:00 UTC.*height 8.*midpoint 104/s);
 assert.doesNotMatch(r.text,/private label|do not quote/);
 assert.ok(C.ownsStepReply('show its anchors',p.scope,r.text));
 assert.match((await p.ask('how many candles does it span?')).text,/120 elapsed minutes.*3 visible candle opens/);
 assert.match((await p.ask('are its anchors visible?')).text,/Time anchor 1 • within.*Time anchor 2 • within/s);
});
test('excludes a still-open candle and distinguishes a price-range overlap from a timed touch',async()=>{
 const p=fixture({t1:first+3600});
 await p.ask('what drawing is selected?');
 assert.match((await p.ask('which edge is closest?')).text,/03:00:00 UTC • 106.*inside.*upper edge 2/s);
 assert.match((await p.ask('did the latest closed candle touch it?')).text,/98 to 109 overlaps.*outside the original box times/s);
});
test('reversed trend anchors give a chronological slope with lock, filter and alert status',async()=>{
 const p=fixture({type:'t',hideOnIntervals:['1h'],lock:true,alert:true});
 await p.ask('inspect selected trend line');
 assert.match((await p.ask('what is its slope?')).text,/Rising • 4 price units per elapsed hour/);
 assert.match((await p.ask('is it locked?')).text,/Locked.*Filtered out.*alert enabled/s);
 assert.equal((await p.ask('compare it to the latest close')).ok,false);
});
test('Fibonacci reference levels follow the direction of the anchors',async()=>{
 const p=fixture({type:'f',p1:100,p2:200});
 await p.ask('inspect selected fib');
 assert.match((await p.ask('show its retracement levels')).text,/0% • 200.*50% • 150.*61.8% • 138.2.*100% • 100/s);
});
test('identity, geometry, market and panel changes retire the selection even at the same list index',async()=>{
 for(const change of [p=>p.list[0]={...p.d},p=>p.d.p1++,p=>p.chart.activeChart++,p=>p.sel.mk='btc',p=>p.chart.frame='5m',p=>p.tick(120000)]){
  const p=fixture();await p.ask('what drawing is selected?');change(p);
  assert.equal((await p.ask('show its anchors')).ok,false);
 }
});
test('a replay or conflicting bar times cannot produce a live close comparison',async()=>{
 for(const change of [p=>p.chart.replay={},p=>p.bars[1].time=p.bars[0].time,p=>p.bars[2].low=120]){
  const p=fixture();change(p);await p.ask('inspect my selected drawing');
  assert.equal((await p.ask('compare it with the last closed candle')).ok,false);
 }
});
test('new requests and reset interrupt stale drawing inspection and release pronouns',async()=>{
 const p=fixture();
 const task=C.turn('inspect selected drawing',p.env);
 await p.ask('what drawing is selected?');
 assert.equal((await task.run()).ok,false);
 const late=C.turn('show its anchors',p.env);
 C.drop(p.scope);
 assert.equal((await late.run()).ok,false);
 assert.equal(C.turn('show its anchors',p.env),null);
 assert.equal(C.turn('inspect selected drawing and delete it',p.env),null);
});
