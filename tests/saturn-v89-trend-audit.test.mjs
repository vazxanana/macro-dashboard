import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function page(start=10,end=10.01){
  const p=historyPage();
  for(let i=180;i<200;i++){
    const time=p.bars[i].time;
    p.bars[i]={...p.bars[i-28],time};
  }
  p.bars[198].close=start;
  p.bars[199].close=end;
  p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,r.text);return r.text;};
  await p.ok('draw a trend line from close 2 candles ago to close 1 candle ago');
  await p.ok('approve drawing');
  await p.ok('mark supply and demand zones over the last 20 candles');
  await p.ok('approve drawing');
  p.append=(n,price)=>{for(let i=0;i<n;i++){
    const b=p.bars.at(-1);
    Object.assign(b,{open:price,close:price,low:price,high:price});
    p.bars.push({...b,time:b.time+3600});
  }};
  return p;
}

for(const [zone,end,price,edge] of [['supply',10.01,12,'lower'],['demand',9.99,8,'upper']]){
  test('decimal projection lands exactly on '+zone+' edge after 200 one-cent steps',async()=>{
    const p=await page(10,end);
    p.append(199,price);
    const text=await p.ok('compare trend line 1 with '+zone+' zone 2');
    assert.match(text,/1\/199 completed.*1\/1 eligible intersections/);
    assert.match(await p.ok('inspect first line event'),new RegExp('projection '+price+' '+edge+' edge.*range reached projection.*on the projection'));
  });
}
test('a genuine sub-cent miss stays outside the zone',async()=>{
  const p=await page(10,10.00999999);
  p.append(199,12);
  assert.match(await p.ok('compare trend line 1 with supply zone 2'),/0\/199 completed/);
});
test('a new closest approach during zoom cannot become a confirmed selection',async()=>{
  const p=await page();
  p.append(10,11);
  await p.ok('compare trend line 1 with supply zone 2');
  await p.ok('show the closest approach');
  await p.ok('inspect first line event');
  p.cx.bars=()=>p.bars.slice();
  let view={from:1,to:30};
  const scale={getVisibleLogicalRange:()=>({...view}),setVisibleLogicalRange:r=>{view=r;p.append(1,11);}};
  p.cx.chart.timeScale=()=>scale;
  const r=await p.ask('zoom to that line event');
  assert.equal(r.ok,false,r.text);
});
