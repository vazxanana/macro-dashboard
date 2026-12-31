import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function inset(){
 const p=historyPage();
 p.bars.splice(12);
 for(const b of p.bars.slice(2))b.time+=3600;
 const r=await p.ask('preview SMA 2 minus SMA 3 on close with SMA 2 signal');
 assert.match(r.text,/9 completed bars since the latest time gap/);
 assert.ok((await p.ask('plot spread last 4 bars')).ok);
 assert.ok((await p.ask('approve drawing')).ok);
 const draw=()=>{
  const ops=[];
  const context=new Proxy({},{get:(_,key)=>(...args)=>ops.push([key,...args])});
  p.layers[0].paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:540,height:400}})});
  return ops.filter(a=>a[0]==='fillRect');
 };
 assert.ok(draw().length);
 return {...p,draw};
}
test('a discarded pre-gap candle revision cannot erase a post-gap snapshot',async()=>{
 const p=await inset(),before=p.draw();
 p.bars[1].high++;
 assert.deepEqual(p.draw(),before);
 p.bars[2].high++;
 assert.equal(p.draw().length,0);
});
test('rolling away discarded bars retains the inset until the first input rolls off',async()=>{
 const p=await inset(),before=p.draw();
 p.bars.splice(0,2);
 assert.deepEqual(p.draw(),before);
 p.bars.shift();
 assert.equal(p.draw().length,0);
});
test('an approved line that spans the viewport stays visible when zoomed between samples',async()=>{
 const p=await inset();
 const mid=(p.bars[8].time+p.bars[9].time)/2;
 p.cx.chart.timeScale=()=>({timeToCoordinate:t=>270+(t-mid)/6});
 assert.ok(p.draw().length);
 p.cx.chart.timeScale=()=>({timeToCoordinate:t=>t===p.bars[8].time?null:270+(t-mid)/6});
 assert.equal(p.draw().length,0);
});

test('refresh and subsequent styling retain only post-gap input candles',async()=>{
 const p=await inset();
 for(const q of ['refresh spread plot over last 3 bars','approve drawing','set spread plot to lines only','approve drawing'])
  assert.ok((await p.ask(q)).ok,q);
 const before=p.draw();
 assert.ok(before.length);
 p.bars[1].high++;
 assert.deepEqual(p.draw(),before);
 p.bars[2].high++;
 assert.equal(p.draw().length,0);
});
