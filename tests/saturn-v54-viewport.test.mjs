import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const cases={
 box:['Can you please draw a box around the candles on my screen?', 'Box what I can see','Put a rectangle over the visible price range','Box the visible candles'],
 range:['Mark the high and low on my screen','Plot visible screen highs and lows','Show me the lows and highs of the bars in view','Mark visible highs and lows'],
 fib:['Draw fib on the visible range','Please plot a Fibonacci retracement over what I can see','Draw Fibonacci on visible candles'],
 fibExtension:['Draw Fibonacci extensions on visible candles','Add fib extensions across my current view, please','Draw a fib extension using the visible bars']
};
for(const [kind,requests] of Object.entries(cases)){
 test('Explicit viewport '+kind+' requests keep the viewport guard',()=>{
  for(const q of requests)assert.deepEqual(tasks.chartDrawingIntent(q),{do:'chartDrawing',kind,viewport:true},q);
 });
}
test('No viewport inference from ambiguous targets, extra instructions or unsupported drawings',()=>{
 for(const q of ['Mark highs and lows','Draw fib over the visible bars and approve it','Box my screen then apply it','Box the visible candles except today','Draw a box around everything','Plot fib fans on my screen','Draw a fib on the visible chart in panel 2','Mark the visible high','Do not box the visible candles','Mark visible highs and lows on @'])
  assert.equal(tasks.chartDrawingIntent(q)?.viewport,undefined,q);
});
test('A voice viewport request stays pending until approval and detects a pan',async()=>{
 const bars=Array.from({length:20},(_,i)=>({time:1700000000+3600*i,open:20,high:21+i,low:19,close:20}));
 const layers=[],range={from:bars[2].time,to:bars[15].time};
 const cx={market:()=>'xau',interval:()=>'1h',TZ:0,replay:()=>false,bars:()=>bars,
  chart:{timeScale:()=>({getVisibleRange:()=>({...range}),timeToCoordinate:t=>t})},
  series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1),priceToCoordinate:p=>p}};
 const env={drawingChart:()=>cx,chartState:()=>({market:'xau',frame:'1h',ready:true,activeChart:1,layout:1}),now:()=>1000};
 const ask=q=>tasks.run(tasks.planContext(q,env)||tasks.plan(q),env);
 const q=cases.box[0];
 assert.equal((await ask(q)).ok,true);
 assert.equal(layers.length,0);
 range.from=bars[1].time;
 assert.equal((await ask('approve drawing')).ok,false);
 assert.equal(layers.length,0);
 assert.equal((await ask(q)).ok,true);
 assert.equal((await ask('approve drawing')).ok,true);
 assert.equal(layers.length,1);
});
