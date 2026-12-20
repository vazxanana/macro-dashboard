'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const MS=require('../assets/ms-script.js');
const ts=x=>Date.parse(x);
const candles=stamps=>stamps.map((s,i)=>({time:ts(s)/1000,open:100+i,high:102+i,low:98+i,close:101+i,volume:30+i}));
const cases=(B,expr,opts)=>MS.run('pine','//@version=6\nindicator("Time")\n'+expr.map(e=>'plot('+e+')').join('\n'),B,opts).plots.map(p=>p.v);
test('session buckets anchor at 09:30 local, truncate the last bar, and follow spring DST',()=>{
 const B=candles(['2024-03-08T14:00:00Z','2024-03-08T14:30:00Z','2024-03-08T15:00:00Z','2024-03-08T15:30:00Z','2024-03-08T16:15:00Z','2024-03-08T16:45:00Z','2024-03-08T17:00:00Z','2024-03-11T13:30:00Z']);
 const suffix='("45","0930-1200:23456","America/New_York")';
 const [opening,closure]=cases(B,['time'+suffix,'time_close'+suffix],{baseSec:900});
 assert.deepEqual(opening,[null,ts('2024-03-08T14:30:00Z'),ts('2024-03-08T14:30:00Z'),ts('2024-03-08T15:15:00Z'),ts('2024-03-08T16:00:00Z'),ts('2024-03-08T16:45:00Z'),null,ts('2024-03-11T13:30:00Z')]);
 assert.deepEqual(closure,[null,ts('2024-03-08T15:15:00Z'),ts('2024-03-08T15:15:00Z'),ts('2024-03-08T16:00:00Z'),ts('2024-03-08T16:45:00Z'),ts('2024-03-08T17:00:00Z'),null,ts('2024-03-11T14:15:00Z')]);
});
test('local daily boundaries are 23 hours apart across spring DST and ta.change has a safe warmup',()=>{
 const B=candles(['2024-03-10T04:59:00Z','2024-03-10T05:00:00Z','2024-03-10T07:00:00Z','2024-03-11T03:59:00Z','2024-03-11T04:00:00Z']);
 const zone={timezone:'America/New_York',baseSec:60};
 const [d,delta,h,m,past]=cases(B,['time("D")','ta.change(time("D"))','hour(time, "America/New_York")','minute(time, "America/New_York")','time[1]'],zone);
 const starts=['2024-03-09T05:00:00Z','2024-03-10T05:00:00Z','2024-03-10T05:00:00Z','2024-03-10T05:00:00Z','2024-03-11T04:00:00Z'].map(ts);
 assert.deepEqual(d,starts);assert.deepEqual(delta,[null,86400000,0,0,82800000]);
 assert.deepEqual(h,[23,0,3,23,0]);assert.deepEqual(m,[59,0,0,59,0]);
 assert.deepEqual(past,[null,...B.slice(0,-1).map(b=>b.time*1000)]);
});
test('session day masks treat midnight weekdays and Sunday evening correctly',()=>{
 const B=candles(['2024-03-10T20:59:00Z','2024-03-10T21:00:00Z','2024-03-11T03:59:00Z','2024-03-11T04:00:00Z','2024-03-11T20:59:00Z','2024-03-11T21:00:00Z']);
 const opts={baseSec:60,timezone:'America/New_York'};
 assert.deepEqual(cases(B,['not na(time("D","1700-1700:2"))','not na(time("D","0000-0000:2"))','not na(time("D","24x7"))'],opts),
 [[0,1,1,1,1,0],[0,0,0,1,1,1],[1,1,1,1,1,1]]);
 assert.throws(()=>cases(B,['time("60","0960-1800")'],opts),/Invalid Pine session clock.*line 3/);
});
test('persistent references, FIFO limits, and both method and namespace drawing updates',()=>{
 const B=candles(['2024-03-11T00:00:00Z','2024-03-11T01:00:00Z','2024-03-11T02:00:00Z','2024-03-11T03:00:00Z','2024-03-11T04:00:00Z']);
 const code=`//@version=6
indicator("Draw lifecycle", max_lines_count=2, max_labels_count=2)
line lineId = line.new(bar_index-1, low, bar_index, high)
lineId.set_xloc(nz(time[1], time), time, xloc.bar_time)
label labelId = label.new(bar_index, high, "range")
label.set_xloc(labelId, time, xloc.bar_time)
labelId.set_yloc(yloc.belowbar)
labelId.set_size(size.huge)
label.set_textalign(labelId, text.align_right)
if barstate.islast
    label.delete(labelId)`;
 const {drawings}=MS.run('pine',code,B,{baseSec:3600});
 const lines=drawings.filter(d=>d.drawing==='line'),labels=drawings.filter(d=>d.drawing==='label');
 assert.deepEqual(lines.map(d=>[d.x1,d.x2,d.xloc]),[[B[2].time*1000,B[3].time*1000,'xloc.bar_time'],[B[3].time*1000,B[4].time*1000,'xloc.bar_time']]);
 assert.deepEqual(labels.map(d=>[d.x,d.yloc,d.size,d.textalign]),[[B[3].time*1000,'yloc.belowbar','size.huge','text.align_right']]);
});
test('representative v6 opening-range source runs with normal chart history',()=>{
 const B=candles(Array.from({length:52},(_,i)=>new Date(ts('2024-03-10T00:00:00Z')+3600000*i).toISOString()));
 const code=fs.readFileSync(require.resolve('./fixtures/obs-opening-range-mechanics.pine'),'utf8');
 const {plots,drawings}=MS.run('pine',code,B,{baseSec:3600});
 assert.equal(plots[1].v.filter(v=>v===4).length,2);
 assert.equal(plots[0].v[0],B[0].open);
 assert.deepEqual(drawings.filter(d=>d.drawing==='line').map(d=>d.y1),[127,120,151,144]);
 assert.equal(drawings.filter(d=>d.drawing==='label').length,1);
});
test('v5 and v6 missing dynamic offsets return na; true invalid offsets remain errors',()=>{
 const B=candles(Array.from({length:6},(_,i)=>new Date(ts('2024-03-10T00:00:00Z')+3600000*i).toISOString()));
 for(const v of [5,6]){
  const src=`//@version=${v}
indicator("Early lookbacks")
n = ta.barssince(bar_index == 2)
plot(high[n])
plot(close[1])
plot(time[n])`;
  const {plots}=MS.run('pine',src,B,{baseSec:3600});
  assert.deepEqual(plots[0].v,[null,null,104,104,104,104]);
  assert.deepEqual(plots[1].v,[null,101,102,103,104,105]);
  assert.deepEqual(plots[2].v,[null,null,...Array(4).fill(B[2].time*1000)]);
  assert.throws(()=>MS.run('pine',src+'\nplot(high[-1])',B,{baseSec:3600}),/index must be 0 or more/);
 }
});
test('v5 and v6 preserve scoped local series, skipped lookups, and independent persistent call sites',()=>{
 const B=candles(Array.from({length:6},(_,i)=>new Date(ts('2024-03-10T00:00:00Z')+3600000*i).toISOString()));
 for(const v of [5,6]){
  const src=`//@version=${v}
indicator("Local history")
f(float high) =>
    float y = high * 2
    y := y + 1
    bar_index > 0 ? y[1] : na
total(float high) =>
    var float tally = 0
    tally := tally + high
    tally
plot(f(close), "Close call")
plot(f(open), "Open call")
plot(bar_index % 2 == 0 ? f(close) : na, "Sparse call")
plot(total(close), "Close total")
plot(total(open), "Open total")
plot(high, "Global high")`;
  const {plots}=MS.run('pine',src,B,{baseSec:3600});
  assert.deepEqual(plots.map(p=>p.v),[[null,203,205,207,209,211],[null,201,203,205,207,209],[null,null,203,null,207,null],[101,203,306,410,515,621],[100,201,303,406,510,615],[102,103,104,105,106,107]]);
 }
});
