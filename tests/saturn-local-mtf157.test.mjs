import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

function example(){
 const ref=1800000000;
 const candle=(offset,open,high,low,close)=>({time:ref+offset*900,open,high,low,close});
 const smaller=[candle(-5,104,105,103,104),candle(-4,104,105,101,102),
  candle(-3,104,106,103,105),candle(-2,104,105,99,101),candle(-1,101,103,97,99),
  candle(0,99,199,0,100)];
 const d={market:'xau',price:104,ref,fmt:String,reads:[
  {f:'1h',r:{relevant:{demand:{low:100,high:104}}},closed:[candle(-4,104,106,97,99)]},
  {f:'15m',r:{relevant:{demand:{low:99,high:102}}},closed:smaller}
 ]};
 let prior={position:0,side:'demand'};
 const ask=op=>{
  const r=M.overlapVisits(d,prior,op);
  if(r.ok)prior={...prior,visits:r.visits};
  return r;
 };
 ask({frame:'1h',move:'first'});
 return {ask,smaller,d};
}
test('reconstruct one larger visit from bounded smaller contacts and pivot to the full saved visit',()=>{
 const {ask}=example();
 assert.match(ask({drill:'15m'}).text,/4 of 4 slots, 2 nested contacts, 3 touching candles, 2 closed inside.*All parent candles reconcile/s);
 assert.match(ask({contact:'first'}).text,/Contact 1 of 2.*M15 visit 1.*Full saved visit .*returned/s);
 assert.match(ask({contact:'next'}).text,/Range 97 to 105/);
 assert.equal(ask({contact:'next'}).ok,false);
 assert.match(ask({contact:'open'}).text,/M15 .*Visit 2 .*2 touching/s);
 assert.match(ask({trace:true}).text,/Candle 2 .*close 99 below/);
});
test('disclose gaps and distinguish smaller-feed differences from missing candles',()=>{
 const {ask,smaller}=example();
 smaller[2].high=107;
 ask({drill:'all'});
 assert.match(ask({contact:'audit'}).text,/Parent candle 1 .*high 107 versus 106/);
 smaller.splice(2,1);
 assert.match(ask({contact:'audit'}).text,/3 of 4 slots.*1 missing of 4/s);
 assert.match(ask({contact:'first'}).text,/incomplete/);
});
test('label clipped contacts and ignore a forming candle',()=>{
 const {ask,smaller}=example();
 smaller[0].low=100;
 ask({drill:'15m'});
 assert.match(ask({contact:'first'}).text,/Only the part inside/);
 assert.match(ask({contact:'open'}).text,/2 touching/);
 assert.equal(ask({drill:'1h'}).ok,false);
});
test('preserve the parent when smaller candles are unavailable or misaligned',()=>{
 const {ask,smaller,d}=example();
 smaller[1].time++;
 assert.equal(ask({drill:'15m'}).ok,false);
 d.reads[1].r.delayed=true;
 assert.equal(ask({drill:'all'}).ok,false);
 assert.match(ask({move:'this'}).text,/H1 .*Visit 1/s);
});
