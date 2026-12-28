import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function review(last){
 const bars=Array.from({length:60},(_,i)=>({time:1700000000+i*3600,open:10,close:10,high:11,low:9,
  ...({52:{open:12,close:11,high:15,low:10},54:{close:9},55:{open:8,close:9,high:10,low:5},57:{close:11},58:last,59:{high:999,low:1,close:998}})[i]}));
 const cx={series:{attachPrimitive(){assert.fail()},detachPrimitive(){assert.fail()}},market:()=>'xau',interval:()=>'1h',TZ:0,replay:()=>false,bars:()=>bars};
 const env={drawingChart:()=>cx,chartState:()=>({market:'xau',frame:'1h',ready:true,activeChart:1,layout:1}),now:()=>1000};
 const ask=q=>tasks.run(tasks.setupReviewTurn(q,env),env);
 assert.equal(tasks.setupReviewTurn('How deep was the touch?',env),null);
 const scan=await ask('Show a trade opportunity');assert.ok(scan.ok,scan.text);
 return {ask,env,bars};
}
test('Demand depth and clearance use the near edge of the reviewed zone',async()=>{
 const {ask}=await review({open:9,low:7,high:12,close:10});
 assert.match((await ask('How deep was the touch?')).text,/Touch depth 1 price unit from 8, or 33.3%/);
 assert.match((await ask('How far did price close beyond the zone?')).text,/Clearance 2 price units above 8/);
 assert.match((await ask('What was the candle body and range?')).text,/Body 1, range 5 price units.*20%/);
 assert.match((await ask('How long were the wicks?')).text,/Upper wick 2, lower wick 2/);
});
test('Supply uses high and close below the lower boundary',async()=>{
 const {ask}=await review({open:11,low:9,high:13.5,close:10.5});
 assert.match((await ask('How deep was the supply touch?')).text,/Touch depth 1.5 .*50%/);
 assert.match((await ask('Clearance beyond supply')).text,/Clearance 1.5 price units below 12/);
 assert.match((await ask('What were the wick sizes?')).text,/Upper wick 2.5, lower wick 1.5/);
 assert.match((await ask('How deep was the demand touch?')).text,/missed the zone by 1/);
});
test('No touch credited through the far edge, no clearance at equality',async()=>{
 const {ask}=await review({low:4,close:8});
 assert.match((await ask('How deep was the demand touch?')).text,/past the far edge/);
 assert.match((await ask('How much clearance was there?')).text,/No clearance.*on the edge/);
});
test('Flat candles, unsafe continuations and stale evidence',async()=>{
 const {ask,env,bars}=await review({low:10,high:10,open:10,close:10});
 assert.match((await ask('How big was the body?')).text,/Body 0, range 0.*flat/);
 for(const q of ['how deep was the touch and buy','wick sizes then mark it','clearance beyond demand and supply'])
  assert.equal(tasks.setupReviewTurn(q,env),null);
 bars[58].high=11;
 assert.equal((await ask('How long was the upper wick?')).ok,false);
});
