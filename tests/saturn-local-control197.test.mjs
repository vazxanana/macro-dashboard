import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';
import BT from '../assets/backtest-engine.js';

const time=i=>1704067200+3600*i,scan='check that trend line against the last 6 closed candles';
async function setup(shape={},options={}){
 const d={type:'t',t1:time(1),p1:11,t2:time(4),p2:14,...shape};
 const s={n:1,act:0,k:'xau',tf:'1h',type:'candles',log:false,...options};
 const bars=[9,12,11,13,16,14,99].map((close,i)=>({time:time(i)-18000,open:close,close,low:close-1,high:close+1}));
 const cx={visible:()=>true,market:()=>s.k,interval:()=>s.tf,TZ:-18000,bars:()=>bars,sec:()=>3600,dec:()=>2,
  series:{priceToCoordinate:p=>-Math.log(p),coordinateToPrice:y=>Math.exp(-y)}};
 const scope={chartState:()=>({market:s.k,frame:s.tf,activeChart:1,layout:1}),drawingChart:()=>cx,now:()=>time(6)*1000};
 const host={BT,MSDraw:{saved:()=>[d]},msDrawState:()=>({sel:{mk:s.k,i:0}})};
 const env={previewScope:scope,doc:{defaultView:host},page:{hands:{state:()=>s}}};
 const ask=q=>{const task=C.turn(q,env);assert.deepEqual(task?.actions,[],q);return task.run();};
 await ask('inspect selected drawing');
 return {ask,s,bars,cx,d};
}
test('a reversed segment covers the same candle centres, including both endpoints',async()=>{
 for(const shape of [{},{t1:time(4),t2:time(1),p1:14,p2:11}]){
  const {ask}=await setup(shape);
  assert.match((await ask(scan)).text,/4 candle centres covered.*11 → 14.*2 outside.*0 upward, 1 downward/s);
  assert.match((await ask('show first crossing')).text,/close 12. Line 11 • close above.*close 11. Line 12 • close below/s);
  assert.match((await ask('show close breakdown')).text,/1 below, 1 on the level, 2 above/);
  assert.match((await ask('compare it with the latest close')).text,/No closed candle centres/);
 }
});
test('rays follow anchor order and extended trend segments follow the same rule',async()=>{
 for(const shape of [{type:'ray'},{ext:true}]){
  const {ask}=await setup(shape);
  assert.match((await ask(scan)).text,/ray pointing right.*5 candle centres covered.*11 → 15/);
  await ask('first crossing');
  assert.match((await ask('did the latest candle touch it?')).text,/close 14. Line 15.*Distance to line 1.*overlaps/s);
  assert.match((await ask('next crossing')).text,/downward crossing 2 of 2/);
 }
 const p=await setup({type:'ray',t1:time(2),p1:12,t2:time(1),p2:11});
 assert.match((await p.ask(scan)).text,/ray pointing left.*3 candle centres covered.*10 → 12/);
});
test('both extensions include earlier and later bars and exclude the forming bar',async()=>{
 const {ask}=await setup({type:'extended'});
 const r=await ask('how often did price cross that extended line in the last 6 bars?');
 assert.match(r.text,/extended both ways.*6 candle centres covered.*10 → 15.*1 upward, 2 downward/s);
 assert.doesNotMatch(r.text,/99/);
});
test('fractional anchors use logical candle positions and exclude partial endpoints',async()=>{
 const {ask}=await setup({t1:time(.5),p1:10.5,t2:time(3.5),p2:13.5});
 assert.match((await ask(scan)).text,/3 chart intervals.*3 candle centres covered.*11 → 13/);
});
test('spacing gaps compress the horizontal axis but never create a crossover',async()=>{
 const {ask,bars}=await setup({t1:time(0),p1:10,t2:time(4),p2:13});
 bars.splice(1,1);
 assert.match((await ask(scan)).text,/3 chart intervals.*10 → 13.*1 spacing gap.*0 upward, 0 downward/s);
 const p=await setup();
 p.bars.splice(1,1);
 assert.match((await p.ask(scan)).text,/anchor in a spacing gap maps to the next candle/);
});
test('logarithmic interpolation uses the series inverse and avoids false crossings at ties',async()=>{
 const {ask,bars,cx}=await setup({t1:time(0),p1:1,t2:time(2),p2:100},{log:true});
 bars[1].close=10;bars[1].low=9;
 assert.match((await ask(scan)).text,/log scale.*0 upward, 0 downward/s);
 assert.match((await ask('show close breakdown')).text,/1 on the level/);
 cx.series.coordinateToPrice=()=>null;
 assert.equal((await ask(scan)).ok,false);
});
test('do not infer unknown anchors, vertical prices or generated bar evidence',async()=>{
 for(const [shape,options] of [[{t1:time(-1)}],[{t2:time(1)}],[{p1:NaN}],[{},{type:'renko'}]]){
  const {ask}=await setup(shape,options);
  assert.equal((await ask(scan)).ok,false);
 }
});
test('extension and chart scale changes invalidate event references',async()=>{
 for(const change of [p=>p.d.ext=true,p=>p.s.log=true]){
  const p=await setup();
  await p.ask(scan);change(p);
  assert.match((await p.ask('first crossing')).text,/changed/);
 }
});
