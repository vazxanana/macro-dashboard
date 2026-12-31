import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');

const group='draw a box around the last 12 candles then draw Fibonacci extensions over 12 candles then create a 5-candle range midpoint indicator';
const remaining='preview remaining drawings';
function chart(){
  const bars=[1,1,5,1,1,7,1,1,4,1,1,9].map((width,i)=>({
    time:1700000000+i*3600,open:20,close:20,high:20+width,low:20-width
  }));
  const layers=[],ops=[],context={};
  for(const method of ['save','beginPath','moveTo','lineTo','rect','fillRect','stroke','restore','fillText'])
    context[method]=(...args)=>ops.push([method,...args]);
  const cx={
    market:()=>'xau',interval:()=>'1h',TZ:0,replay:()=>false,bars:()=>bars,
    chart:{timeScale:()=>({timeToCoordinate:time=>(time-1700000000)/3600})},
    series:{
      attachPrimitive:layer=>layers.push(layer),
      detachPrimitive:layer=>{const i=layers.indexOf(layer);if(i>=0)layers.splice(i,1);},
      priceToCoordinate:price=>100-price
    }
  };
  const env={drawingChart:()=>cx,chartState:()=>({market:'xau',frame:'1h',ready:true,activeChart:1,layout:1}),now:()=>1000};
  const ask=text=>tasks.run(tasks.planContext(text,env)||tasks.plan(text),env);
  const paint=()=>{
    for(const layer of layers)for(const pane of layer.paneViews())
      pane.renderer()?.draw({useMediaCoordinateSpace:draw=>draw({context,mediaSize:{width:500}})});
    return ops;
  };
  return {ask,bars,layers,paint};
}
async function expectBlocked(page,command){
  const result=await page.ask(command);
  assert.equal(result.ok,false,result.text);
  assert.equal(page.layers.length,0);
  return result.text;
}
test('Remaining drawings retain the original box and midpoint even after Fibonacci becomes valid',async()=>{
  const p=chart();
  assert.match(await expectBlocked(p,group),/Drawing 2.*Fibonacci.*2 available/i);
  p.bars[11].low=18;
  assert.ok(tasks.fibonacciExtensions(p.bars,12));
  const preview=await p.ask(remaining);
  assert.equal(preview.ok,true,preview.text);
  assert.equal(p.layers.length,0);
  const approved=await p.ask('approve drawing');
  assert.equal(approved.ok,true,approved.text);
  assert.equal(p.layers.length,1);
  const ops=p.paint();
  assert.deepEqual(ops.filter(([op])=>op==='rect'),[['rect',0,71,11,16]]);
  assert.deepEqual(ops.filter(([op])=>op==='lineTo').at(-1),['lineTo',11,77.5]);
  assert.equal(ops.some(([op])=>op==='fillText'),false);
});
test('A newly unavailable box cannot silently reduce the recovery preview to the midpoint',async()=>{
  const p=chart();
  assert.match(await expectBlocked(p,group),/Drawing 2.*Fibonacci.*2 available/i);
  p.bars.shift();
  assert.match(await expectBlocked(p,remaining),/box.*Nothing applied/i);
  await expectBlocked(p,'approve drawing');
});
test('A wholly unavailable group leaves no remaining subset even after more candles load',async()=>{
  const p=chart();
  const history=p.bars.splice(0,8);
  assert.match(await expectBlocked(p,group),/Drawing 1.*Drawing 2.*Drawing 3.*Nothing applied/i);
  p.bars.unshift(...history);
  assert.match(await expectBlocked(p,remaining),/No drawings were ready/i);
  await expectBlocked(p,'approve drawing');
});
