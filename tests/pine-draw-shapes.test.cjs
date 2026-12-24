'use strict';
// How a script's shapes, characters, plot styles, labels and tables reach the canvas (assets/ms-script.js -> assets/cp-pine-draw.js).
const {test}=require('node:test'),assert=require('node:assert/strict');
const {runScript}=require('../assets/astraea-htf.js'),D=require('../assets/cp-pine-draw.js');
const B=Array.from({length:40},(_,i)=>({time:1700000000+i*3600,open:100+i,high:102+i,low:98+i,close:101+i,volume:10}));
const run=(code)=>runScript('//@version=6\n'+code,B,require('../assets/ms-script.js'),3600,{},{scriptFirst:true,openScripts:true,market:'xau',mintick:.01});
function canvas(){const calls=[],t={},ctx=new Proxy(t,{get:(o,k)=>k in o?o[k]:k==='measureText'?s=>({width:s.length*6}):k==='createLinearGradient'?()=>({addColorStop:(...a)=>calls.push(['stop',...a])}):(...a)=>{calls.push([k,...a,o.fillStyle]);},set:(o,k,v)=>{o[k]=v;return true;}});return {ctx,calls};}
const axis={logicalToCoordinate:j=>10*j+5},series={priceToCoordinate:v=>300-v};
const paint=(rows)=>{const c=canvas();D.paint(c.ctx,400,300,rows,B,axis,series,undefined);return c.calls;};
const text=(calls)=>calls.filter(c=>c[0]==='fillText').map(c=>c[1]);

test('plotshape and plotchar keep their shape, place, size and text',()=>{
  const r=run('indicator("x",overlay=true)\nplotshape(bar_index==5,"a",shape.triangleup,location.belowbar,color.green,text="Buy",size=size.small)\nplotchar(bar_index==6,"b","★",location.top,color.orange)\nplotshape(bar_index==7)');
  const rows=D.rowsOf(r,B);assert.deepEqual(rows.map(x=>[x.k,x.shape||x.chr,x.loc,x.size]),[['shape','triangleup','belowbar','small'],['char','★','top','auto'],['shape','xcross','abovebar','auto']]);
  const calls=paint(rows);assert.deepEqual(text(calls),['Buy','★']);
  const star=calls.find(c=>c[0]==='fillText'&&c[1]==='★');assert.equal(star[2],65);assert.ok(star[3]<20,'at the top of the pane');
  assert.ok(!calls.some(c=>c[0]==='roundRect'),'no box behind a shape or a character');
});
test('plot styles the chart has no series for are painted, with their base and shift; plain ones stay with the chart',()=>{
  const r=run('indicator("x")\nplot(close)\nplot(close,style=plot.style_columns,histbase=90)\nplot(close,style=plot.style_area,histbase=95)\nplot(bar_index%4==0?na:close,style=plot.style_linebr)\nplot(close,style=plot.style_cross)\nplot(close,offset=3)');
  assert.equal(r.plots[1].look.base,90);assert.equal(r.plots[2].look.base,95);
  const rows=D.rowsOf(r,B);assert.deepEqual(rows.map(x=>[x.k,x.off]),[['area',0],['linebr',0],['cross',0],['line',3]]);
  const gaps=paint([rows[1]]).filter(c=>c[0]==='lineTo').length;assert.equal(gaps,20,'a gap stays a gap');
  assert.equal(paint([rows[3]]).find(c=>c[0]==='moveTo')[1],35,'three candles to the right');
  assert.equal(D.rowsOf(r,B,true).length,6,'a page with no series of its own gets every plot');
});
test('a gradient fill runs between its two values',()=>{
  const r=run('indicator("x",overlay=true)\na=plot(high)\nb=plot(low)\nfill(a,b,high,low,color.red,color.blue)');
  const stops=paint(D.rowsOf(r,B)).filter(c=>c[0]==='stop');assert.ok(stops.length>=78);assert.deepEqual(stops.slice(0,2).map(c=>c[1]),[0,1]);assert.notEqual(stops[0][2],stops[1][2]);
});
test('label shapes, tooltips, merged table cells and wrapped box text',()=>{
  const r=run('indicator("x",overlay=true)\nif barstate.islast\n    label.new(20,120,"T",style=label.style_triangleup,tooltip="Why")\n    label.new(10,110,"D",style=label.style_label_lower_left,text_formatting=text.format_bold)\n    box.new(2,200,12,150,text="one two three four five six",text_wrap=text.wrap_auto)\n    t=table.new(position.top_right,2,2)\n    t.cell(0,0,"Head")\n    t.cell(1,0,"hidden")\n    t.cell(0,1,"a")\n    t.cell(1,1,"b")\n    t.merge_cells(0,0,1,0)');
  const {ctx,calls}=canvas(),hits=[];D.paint(ctx,400,300,D.rowsOf(r,B),B,axis,series,'over',0,hits);
  const seen=text(calls);assert.ok(seen.includes('Head')&&!seen.includes('hidden'));assert.ok(seen.includes('one two three')&&seen.includes('four five six'));
  assert.equal(hits.length,1);assert.equal(hits[0][4],'Why');assert.equal(calls.filter(c=>c[0]==='roundRect').length,1,'only the tag has a box');
});
test('force_overlay and barcolor belong to the price chart, the rest to the pane',()=>{
  const r=run('indicator("x")\nplot(close,force_overlay=true)\nplotshape(true,style=shape.circle)\nbarcolor(color.blue)\nbgcolor(color.red,force_overlay=true)\nbgcolor(color.green)\nif barstate.islast\n    label.new(bar_index,high,"o",force_overlay=true)\n    label.new(bar_index,high,"p")');
  assert.equal(r.plots[0].look.over,true);
  const rows=D.rowsOf(r,B);assert.deepEqual(rows.map(x=>[x.drawing,!!x.over]),[['background',true],['background',false],['candles',true],['plot',false],['label',true],['label',false]]);
  assert.ok(D.rowsOf(r,B,true).every(x=>!x.over));
});
test('the strict engine records none of this',()=>{
  const r=require('../assets/ms-script.js').run('pine','//@version=5\nindicator("x")\nplot(close)',B);assert.equal(r.plots[0].look,undefined);
});
test('a time beyond the last candle keeps its distance',()=>{
  const calls=paint([{drawing:'line',xloc:'xloc.bar_time',x1:B[10].time*1000,x2:(B[39].time+5*3600)*1000,y1:100,y2:100,color:'#123456',width:1}]);assert.equal(calls.find(c=>c[0]==='lineTo')[1],445);
});
