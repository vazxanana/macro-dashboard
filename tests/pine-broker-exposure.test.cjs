'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),P=require('../assets/ms-script.js');
const bars=Array.from({length:16},(_,i)=>({time:1700006400+i*60,open:100,high:101,low:99,close:100}));
function run(source,candles=bars,opts={}){
 return P.run('pine',source,candles,{pointValue:1,scriptFirst:true,...opts});
}

test('peak holdings follow filled quantity across pyramids, reduction and reversal',()=>{
 const source=`//@version=6
strategy("Exposure",pyramiding=2)
if bar_index == 1
    strategy.entry("L",strategy.long,qty=2)
if bar_index == 3
    strategy.entry("L2",strategy.long,qty=3)
if bar_index == 4
    strategy.entry("Unfilled",strategy.long,qty=70,limit=90)
if bar_index == 5
    strategy.order("reduce",strategy.short,qty=1)
if bar_index == 7
    strategy.entry("S",strategy.short,qty=4)
if bar_index == 9
    strategy.entry("S2",strategy.short,qty=2)
if bar_index == 11
    strategy.close_all()
plot(strategy.position_size)
plot(strategy.max_contracts_held_long)
plot(strategy.max_contracts_held_short)
plot(strategy.max_contracts_held_all)`;
 const v=run(source).plots.map(x=>x.v);
 assert.deepEqual(v[0].slice(0,13),[0,0,2,2,5,5,4,4,-4,-4,-6,-6,0]);
 assert.deepEqual(v[1].slice(0,7),[0,0,2,2,5,5,5]);
 assert.deepEqual(v[1].slice(7),Array(9).fill(5));
 assert.deepEqual(v[2].slice(7,11),[0,4,4,6]);
 assert.equal(v[3][8],5);
 assert.equal(v[3][10],6);
 assert.equal(v[3][12],6);
 run(source,bars.slice(0,8)).plots.forEach((p,i)=>assert.deepEqual(p.v,v[i].slice(0,8)));
});

test('an intrabar fill closed by the same candle still counts toward peak contracts',()=>{
 const source=`//@version=6
strategy("Invisible close")
if bar_index == 1
    strategy.entry("L",strategy.long,qty=3,limit=99)
    strategy.exit("Stop","L",stop=98)
plot(strategy.position_size)
plot(strategy.max_contracts_held_all)`;
 const candles=bars.map((b,i)=>({...b,...(i===2?{low:97}:null)}));
 const x=run(source,candles);
 assert.equal(x.strategy.trades[0].i,2);
 assert.equal(x.strategy.trades[0].j,2);
 assert.equal(x.strategy.trades[0].why,'stop');
 assert.equal(x.plots[0].v[2],0);
 assert.equal(x.plots[1].v[2],3);
});

test('legacy named when protects pending entries and exits from conditional cancellations',()=>{
 for(const call of ['strategy.cancel("L",when=go)','strategy.cancel_all(when=go)']){
  const source=`//@version=5
strategy("Conditional cancellation")
bool go = bar_index == 5
if bar_index == 0
    strategy.entry("L",strategy.long,qty=2,limit=99)
${call}
plot(strategy.position_size)`;
  const before=bars.map((b,i)=>({...b,low:i===4?98:99.5}));
  const after=bars.map((b,i)=>({...b,low:i===6?98:99.5}));
  assert.equal(run(source,before).plots[0].v[4],2);
  assert.ok(run(source,after).plots[0].v.every(n=>n===0));
  assert.equal(run(source.replace('bar_index == 5','na'),after).plots[0].v[6],2);
 }
 const source=`//@version=5
strategy("Keep bracket")
if bar_index == 0
    strategy.entry("L",strategy.long)
    strategy.exit("X","L",stop=98)
strategy.cancel_all(when=bar_index > 5)`;
 const candles=bars.map((b,i)=>({...b,low:i===3?97:99}));
 assert.equal(run(source,candles).strategy.trades[0].why,'stop');
 assert.equal(run(source,candles).strategy.trades[0].j,3);
});
test('legacy positional cancellation conditions preserve a pending entry until true',()=>{
 const candles=bars.map((b,i)=>({...b,low:i===4?98:99.5}));
 for(const call of ['strategy.cancel("L",go)','strategy.cancel_all(go)']){
  const src='//@version=5\nstrategy("Wait")\nbool go=bar_index>=5\nif bar_index==0\n    strategy.entry("L",strategy.long,qty=2,limit=99)\n'+call+'\nplot(strategy.position_size)';
  assert.equal(run(src,candles).plots[0].v[4],2);
  assert.equal(run(src.replace('>=5','>=2'),candles).plots[0].v[4],0);
  assert.throws(()=>run(src.replace('version=5','version=6'),candles),/when.*v6.*line 6/i);
 }
});
test('cancellation signatures reject missing IDs, unknown arguments and invalid conditions',()=>{
 for(const [v,call,pattern] of [[6,'strategy.cancel()',/requires.*id/i],[6,'strategy.cancel_all(id="A")',/argument.*id/i],
  [6,'strategy.cancel(12)',/id.*string/i],[6,'strategy.close_all("","",false,true,1)',/too many/i],
  [5,'strategy.cancel("L",when="false")',/when.*bool/i],[5,'strategy.cancel_all(true,false)',/too many/i]]){
  const src='//@version='+v+'\nstrategy("Invalid")\n'+call+'\nplot(close)';
  assert.throws(()=>run(src,bars),pattern,call);
 }
});
test('v6 close_all positional text, alert and immediate slots validate independently',()=>{
 const src='//@version=6\nstrategy("Slots")\nif bar_index==0\n    strategy.entry("L",strategy.long)\nif bar_index==2\n    strategy.close_all("Flat","notice",true,false)\nplot(close)';
 const t=run(src,bars).strategy.trades[0];
 assert.deepEqual([t.j,t.exitComment],[2,'Flat']);
 for(const [args,pattern] of [['"Flat",true',/alert_message.*string/i],['"Flat","notice",1',/immediately.*bool/i],['"Flat","notice",true,2',/disable_alert.*bool/i],['"Flat",comment="Again"',/duplicate argument comment/i]])
  assert.throws(()=>run(src.replace('"Flat","notice",true,false',args),bars),pattern,args);
});
