import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

function sample(){
  const ref=1800000000;
  const candles=[
    [105,106,104,105],[104,106,101,104],[105,106,104,105],
    [103,104,100,101],[101,102,98,99],[98,99,97,98],
    [99,100,97,99],null,[101,103,99,102],[103,105,103,104],
    [100,102,99,101]
  ];
  const closed=candles.flatMap((r,i)=>r?[{time:ref+(i-10)*900,open:r[0],high:r[1],low:r[2],close:r[3]}]:[]);
  const d={market:'xau',price:104,ref,fmt:String,reads:[
    {f:'1h',r:{relevant:{demand:{low:100,high:104}}},closed:[{time:ref-3600,open:105,high:107,low:99,close:104}]},
    {f:'15m',r:{relevant:{demand:{low:99,high:102}}},closed}
  ]};
  let prior={position:0,side:'demand'};
  function ask(op){
    const result=M.overlapVisits(d,prior,op);
    if(result.ok)prior={...prior,visits:result.visits};
    return result;
  }
  return {ask,d};
}
test('count visits by contiguous ranges, excluding the forming candle and splitting gaps',()=>{
  const {ask}=sample();
  assert.match(ask({}).text,/M15 .*100 to 102.*9 saved closed candles.*4 visits .*1 returned, 1 crossed, 2 incomplete, 2 inside, 2 wick only.*retrospectively/s);
  assert.match(ask({move:'first',filter:'wick only'}).text,/Visit 1 .*above → above.*Previous close 105.*Following close 105/s);
  assert.match(ask({move:'next'}).text,/Visit 3 .*below → unknown/s);
  assert.equal(ask({move:'next'}).ok,false);
  assert.match(ask({trace:true}).text,/Visit 3 .*Candle 1 .*close 99 below/s);
});
test('rank bounded visits and compare without overwriting the selected visit',()=>{
  const {ask}=sample();
  assert.match(ask({move:'longest'}).text,/Visit 2 .*2 touching.*above → below/s);
  assert.match(ask({compare:[1,2]}).text,/Second minus first .*touching candle count 1, inside close count 1/);
  assert.match(ask({trace:true}).text,/Candle 1 .*close 101 inside.*Candle 2 .*close 99 below/s);
  assert.equal(ask({move:'shortest',filter:'incomplete'}).ok,false);
});
test('switch only to available frames and reset prior visit selection on a switch',()=>{
  const {ask,d}=sample();
  ask({move:'last'});
  assert.equal(ask({frame:'5m'}).ok,false);
  assert.match(ask({move:'this'}).text,/Visit 4 /);
  assert.match(ask({frame:'1h'}).text,/H1 .*1 incomplete/s);
  assert.equal(ask({trace:true}).ok,false);
  d.reference={delayed:true};
  assert.equal(ask({frame:'15m'}).ok,false);
});
test('a page change invalidates a queued visit request before it can access saved bars',async()=>{
  let panel=1;
  const bars=(_,f)=>Array.from({length:80},(_,i)=>({time:1800000000-(80-i)*(f==='15m'?900:3600),open:101,high:104,low:97,close:102}));
  const env={now:()=>1800000000000,chartState:()=>({activeChart:panel,ready:true,market:'xau',frame:'1h'}),
    drawingChart:()=>({market:()=>'xau',interval:()=>'1h',bars:()=>bars('xau','1h'),fmt:String,replay:()=>false}),
    candles:bars,engine:b=>({last:{breakIdx:b.length-1,level:100},trend:1,prot:{p:95,i:30},ext:{p:104,i:75}})};
  await M.turn('Do H1 and M15 agree? Where are support and demand and what invalidates it?',env).run();
  await M.turn('show demand overlaps',env).run();
  assert.match((await M.turn('show overlap visits on M15',env).run()).text,/Select a shared range/);
  const pending=M.turn('first overlap visit',env);
  panel++;
  assert.match((await pending.run()).text,/chart changed/);
});
