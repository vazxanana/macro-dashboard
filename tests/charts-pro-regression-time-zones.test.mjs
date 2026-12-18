import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const BT=createRequire(import.meta.url)('../assets/backtest-engine.js');

test('Fibonacci Time Zones use unique Fibonacci bar intervals and permit either direction',()=>{
 assert.deepEqual(BT.fibTimeIndices(5,8).slice(0,7),[[0,5],[1,8],[2,11],[3,14],[5,20],[8,29],[13,44]]);
 assert.deepEqual(BT.fibTimeIndices(5,2).slice(0,5),[[0,5],[1,2],[2,-1],[3,-4],[5,-10]]);
 assert.deepEqual(BT.fibTimeIndices(1,1),[]);
 assert.deepEqual(BT.fibTimeIndices(NaN,1),[]);
});
test('zone chart geometry uses logical candle spacing across a closed weekend',()=>{
 // Fri, Mon, Tue: first two anchors are adjacent in chart time despite 3 calendar days.
 const bars=[0,3,4].map(d=>({time:d*86400,open:1,high:2,low:0,close:1}));
 const d={type:'ft',t1:0,p1:1000,t2:3*86400,p2:2000};
 const s={bars,toIndex:t=>BT.tfLogical(bars,bars.length,86400,t),toX:i=>20+i*10};
 const g=BT.drawGeom(d,()=>null,()=>null,100,120,s);
 assert.deepEqual(g.timeLevels,[[0,20],[1,30],[2,40],[3,50],[5,70],[8,100]]);
 assert.equal(BT.drawHit(g,30,40,1),'body');
 assert.equal(BT.drawHit(g,35,40,1),null);
 assert.deepEqual(BT.drawResize(d,'b',4*86400,999),{...d,t2:4*86400});
});
test('Regression Trend fits selected candles only, with residual population sigma and chosen source',()=>{
 const B=[1,4,3,500].map((close,i)=>({time:i,open:5+2*i,high:6+2*i,low:4+2*i,close}));
 const fit=BT.regressionTrend(B,2,0,'close');
 assert.deepEqual([fit.first,fit.last,fit.n,fit.slope],[0,2,3,1]);
 assert.ok(Math.abs(fit.at(0)-5/3)<1e-12);
 assert.ok(Math.abs(fit.deviation-Math.sqrt(8/9))<1e-12);
 assert.equal(fit.slope,BT.regressionTrend(B.slice(0,3),0,2).slope);
 const open=BT.regressionTrend(B,0,2,'open');
 assert.deepEqual([open.at(0),open.at(2),open.slope,open.deviation],[5,9,2,0]);
 assert.equal(BT.regressionTrend(B,0,1),null);
 assert.equal(BT.regressionTrend(B,0,5),null);
 assert.equal(BT.regressionTrend(B,0,2,'unknown'),null);
});
test('regression geometry hides selected bands, extends within the visible area and persists safe settings',()=>{
 const bars=[10,15,11,17].map((close,i)=>({time:i,close}));
 const s={bars,toIndex:t=>t,toX:i=>20+i*30,visibleFirst:-1,visibleLast:5};
 const d={type:'reg',t1:0,p1:999,t2:3,p2:999,regUp:3,regDn:1,regHideDn:true,regRight:true};
 const g=BT.drawGeom(d,()=>null,p=>100-p,200,100,s);
 assert.equal(g.regN,4);assert.equal(g.regPath[0][0],20);assert.equal(g.regPath.at(-1)[0],170);
 assert.equal(g.regPath[0][3],null);
 assert.ok(g.regPath[0][2]<g.regPath[0][1]);
 assert.equal(BT.drawHit(g,80,g.regPath[2][1],.5,1),'body');
 const [saved]=BT.drawNorm([{...d,regSource:'bad',regLeft:true,regDn:99}]);
 assert.deepEqual(saved,{type:'reg',t1:0,p1:999,t2:3,p2:999,regUp:3,regHideDn:true,regLeft:true,regRight:true});
 assert.deepEqual(BT.drawResize(d,'b',5,-30),{...d,t2:5});
});
