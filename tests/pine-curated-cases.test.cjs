'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../assets/ms-script.js');
const bars=xs=>xs.map((close,i)=>({time:1704067200+i*900,open:close,high:close+.25,low:close-.25,close,volume:20}));
const run=(s,x,opt)=>P.run('pine','//@version=6\nindicator("Curated fixture")\n'+s,bars(x),opt);
const plots=r=>r.plots.map(p=>p.v);
const near=(p,n)=>assert.ok(Math.abs(p-n)<1e-9);

test('RCI matches independently calculated ascending, descending, tie and flat ranks',()=>{
 const source='plot(ta.rci(source=close, length=4))';
 const up=plots(run(source,[1,2,3,4,5,6,7,8]))[0];
 assert.deepEqual(up,[null,null,null,100,100,100,100,100]);
 assert.equal(plots(run(source,[8,7,6,5,4,3,2,1]))[0][3],-100);
 near(plots(run(source,[10,12,15,12,15,12,10,8]))[0][3],100*3/Math.sqrt(5*4.5));
 assert.ok(plots(run(source,Array(8).fill(10)))[0].every(x=>x===null));
});

test('RCI retains history when a dynamic length shrinks and expands; na stays unavailable',()=>{
 const data=[1,3,2,4,5,5,8,9,10,11,12,13,14];
 const pre='value=bar_index==7 ? na : close\n';
 const d=plots(run(pre+'plot(ta.rci(value, bar_index==4 ? 2 : 5))',data))[0];
 const f=plots(run(pre+'plot(ta.rci(value,5))',data))[0];
 assert.equal(d[4],100);
 assert.equal(d[5],f[5]);assert.ok(d[5]!==null);
 assert.deepEqual(d.slice(7,12),Array(5).fill(null));
 assert.equal(d[12],f[12]);assert.ok(Number.isFinite(d[12]));
});

test('market-structure pivots select the rightmost equal extreme after confirmation',()=>{
 const src='plot(ta.pivothigh(close, 2, 1))\nplot(ta.pivotlow(close, leftbars=2, rightbars=1))';
 const data=[1,2,5,5,3,1,1,2,2,1,3,4,3,2];
 const [high,low]=plots(run(src,data));
 assert.deepEqual(high.slice(0,5),[null,null,null,null,5]);
 assert.equal(low[6],null);assert.equal(low[7],1);
 const earlier=plots(run(src,data.slice(0,9)));
 earlier.forEach((series,i)=>assert.deepEqual(series,[high,low][i].slice(0,9)));
});

test('session-filtered pivots, based on the killzone example, are usable in a strategy',()=>{
 const values=[5,6,8,8,7,5,5,6,7,7,5,4,4,5,8,9,9,8,7,8,9,10,9,8];
 const src=`//@version=6
strategy("Session structure fixture", process_orders_on_close=true)
pivot=ta.pivothigh(close, 2, 1)
inSession=not na(time("15","0000-0430:2","UTC"))
osc=ta.rci(close, 4)
if inSession and not na(pivot) and osc > 0
    strategy.entry("L", strategy.long)
if strategy.position_size > 0 and not inSession
    strategy.close("L")
plot(inSession ? pivot : na)
`;
 const result=P.run('pine',src,bars(values),{scriptFirst:true,baseSec:900,pointValue:1});
 assert.ok(result.plots[0].v.some(Number.isFinite));assert.ok(result.strategy.trades.length>=1);
});
