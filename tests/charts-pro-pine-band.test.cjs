'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../assets/cp-core.js'), M=require('../assets/ms-script.js'), H=require('../assets/astraea-htf.js');
const {paintBands}=require('../assets/cp-pine-draw.js');
const B=Array.from({length:8},(_,i)=>({time:1700000100+i*900,open:100+i,high:102+i,low:99+i,close:101+i}));
const run=s=>C.runChartStrategy(M,H,{lang:'pine',code:s},B,900);
const pre='//@version=6\nstrategy("Test band",overlay=true)\na=plot(high,"Upper",display=display.none)\nb=plot(low,"Lower")\n';
test('Pine plot fill preserves per-bar colors, hidden endpoints and strategy output',()=>{
 const orders='if bar_index==2\n    strategy.entry("L",strategy.long)\nif bar_index==5\n    strategy.close("L")';
 const s=pre+'fill(plot1=a,plot2=b,color=bar_index==1 ? na : color.new(bar_index%2==0 ? #123456 : #789abc,85),fillgaps=false)\n'+orders;
 const a=run(s), b=run(pre+orders);
 assert.deepEqual(a.strategy,b.strategy);assert.equal(a.strategy.trades.length,1);
 assert.deepEqual(a.plots,b.plots);assert.equal(a.plots[0].hidden,true);
 assert.equal(a.bands.length,1);
 assert.deepEqual(a.bands[0],{p1:0,p2:1,title:'',fillgaps:false,colors:[
  'rgba(18,52,86,0.15)',null,'rgba(18,52,86,0.15)','rgba(120,154,188,0.15)','rgba(18,52,86,0.15)','rgba(120,154,188,0.15)','rgba(18,52,86,0.15)','rgba(120,154,188,0.15)'
 ]});
 assert.throws(()=>run(pre+'fill(a,42,color.red)'),e=>e.line===5&&/two IDs/.test(e.message));
 assert.throws(()=>run(pre+'fill(a,b,color.red,show_last=5)'),e=>e.line===5&&/named fillgaps/.test(e.message));
 assert.throws(()=>M.run('pine',pre+'fill(a,b,color.red)',B,{strictChartSyntax:true}),/fill is not supported/);
});
test('canvas batches colors, never shades a color-na gap, and obeys fillgaps',()=>{
 const points=[],polys=[],colors=[];
 const ctx={save(){},restore(){},beginPath(){points.length=0;},rect(){},clip(){},closePath(){},moveTo(x,y){points.push([x,y]);},lineTo(x,y){points.push([x,y]);},fill(){polys.push(points.slice());colors.push(this.fillStyle);}};
 const axis={logicalToCoordinate:i=>i*10,getVisibleLogicalRange:()=>({from:0,to:5})},series={priceToCoordinate:v=>100-v};
 const band={upper:[10,11,null,13,14,15],lower:[2,3,null,5,6,7],colors:['#abc','#abc','#abc','#abc',null,'#abc'],fillgaps:false};
 paintBands(ctx,60,100,[band],axis,series);
 assert.deepEqual(polys,[[[0,90],[10,89],[10,97],[0,98]]]);
 polys.length=0;colors.length=0;
 paintBands(ctx,60,100,[{...band,fillgaps:true}],axis,series);
 assert.equal(polys.length,1);
 assert.deepEqual(polys[0].slice(-4),[[10,89],[30,87],[30,95],[10,97]]);
 assert.deepEqual(colors,['#abc']);
});
