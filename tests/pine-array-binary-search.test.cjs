'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const ENG=require('../assets/ms-script');
const start=1704067200;
const bars=Array.from({length:16},(_,i)=>({time:start+i*60,open:100+i,high:101+i,low:99+i,close:100+i,volume:1}));
function run(body,engine=ENG,options={}){
 return engine.run('pine','//@version=6\nindicator("Sorted price levels")\n'+body,bars,{baseSec:60,...options});
}
test('exact, leftmost and rightmost searches preserve duplicates, gaps and edge indices',()=>{
 // Official semantics: rightmost returns size, not size - 1, above the range.
 // https://www.tradingview.com/pine-script-reference/v6/#fun_array.binary_search_rightmost
 const src=`a = array.from(1.0,3.0,3.0,3.0,6.0,8.0)
need = bar_index % 5 == 0 ? 3.0 : bar_index % 5 == 1 ? 4.0 : bar_index % 5 == 2 ? 0.0 : bar_index % 5 == 3 ? 9.0 : 6.0
plot(array.binary_search(id=a,val=need))
plot(a.binary_search_leftmost(need))
plot(a.binary_search_rightmost(val=need))
plot(a.size())
plot(a.get(1))`;
 assert.deepEqual(run(src).plots.map(p=>p.v.slice(0,5)),[
  [2,-1,-1,-1,4],[1,3,0,5,4],[3,4,0,6,4],[6,6,6,6,6],[3,3,3,3,3],
 ]);
});

test('UDT searches use the numeric sort field and revalidate after direct field changes',()=>{
 const setup='type Quote\n    float price\na = Quote.new(1.0)\nb = Quote.new(3.0)\nc = Quote.new(3.0)\narray<Quote> levels = array.from(a,b,c)\n';
 const checks='plot(levels.binary_search_leftmost(3.0,"price"))\nplot(array.binary_search_rightmost(levels,3.0,sort_field="price"))';
 assert.deepEqual(run(setup+checks).plots.map(x=>x.v[0]),[1,2]);
 assert.throws(()=>run(setup+'plot(array.binary_search(levels,3.0,"missing"))'),/Unknown binary search object field/);
 assert.throws(()=>run(setup+checks+'\na.price := 4.0\nplot(levels.binary_search(3.0,"price"))'),/ascending finite numeric values/);
});

test('validation is invalidated on writes and replay rollback restores the original storage',()=>{
 const off='var values = array.from(1.0,3.0,5.0)\nprior = values.binary_search_leftmost(2.0)\nvalues.set(0,9.0)\nplot(values.binary_search_leftmost(2.0))';
 assert.throws(()=>run(off),/ascending finite numeric values/);
 const worker={};worker.window=worker;
 vm.runInNewContext(fs.readFileSync(require.resolve('../assets/ms-script.js'),'utf8'),worker);
 const terminal=bars.at(-1),updates=[
  {...terminal,high:terminal.open,low:terminal.open,confirmed:false},
  {...terminal,confirmed:true},
 ];
 const trace=run(`var levels = array.from(1.0,3.0,5.0)
if barstate.isrealtime and not barstate.isconfirmed
    levels.set(1,2.0)
plot(levels.binary_search(2.0))
plot(levels.binary_search_rightmost(2.0))`,worker.MS_SCRIPT,{realtimeTicks:updates}).realtimeTrace;
 assert.deepEqual(JSON.parse(JSON.stringify(trace.map(t=>t.values))),[[1,1],[-1,1]]);
});
test('empty arrays have sentinel indices; invalid target and ambiguous missing levels are rejected',()=>{
 const r=run('x = array.new_float()\nplot(x.binary_search(2))\nplot(x.binary_search_leftmost(2))\nplot(x.binary_search_rightmost(2))');
 assert.deepEqual(r.plots.map(p=>p.v[0]),[-1,0,0]);
 assert.throws(()=>run('plot(array.binary_search(array.from(1.0,float(na)),1.0))'),/ascending finite numeric values/);
 assert.throws(()=>run('plot(array.binary_search(array.from(1.0),"bad"))'),/numeric target/);
});
test('repeated searches reuse verified numeric storage instead of scanning every candle',()=>{
 const r=run(`var levels = array.new_float(10000,4.0)
var total = 0
total := 0
for i = 0 to 255
    total += levels.binary_search_rightmost(4.0)
plot(total)`);
 assert.equal(r.plots[0].v.at(-1),9999*256);
});
