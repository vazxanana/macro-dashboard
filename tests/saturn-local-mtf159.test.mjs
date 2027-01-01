import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

function example(){
 const ref=1800000000;
 const bar=(i,low=103,close=104)=>({time:ref+900*i,open:104,high:105,low,close});
 const parent=[bar(-12,101),bar(-8),bar(-4,100),bar(0,50)];
 const smaller=[bar(-8),bar(-7),bar(-6),bar(-5),bar(-4,100),bar(-3,101,101),bar(-2),bar(-1),bar(0,50)];
 const d={market:'xau',price:104,ref,fmt:String,reads:[
   {f:'1h',r:{relevant:{demand:{low:100,high:104}}},closed:parent},
   {f:'15m',r:{relevant:{demand:{low:99,high:102}}},closed:smaller}
 ]};
 let prior={position:0,side:'demand'};
 const ask=q=>{
   const command=typeof q==='string'?M.overlapQuestion(q,prior)?.visits:q;
   assert.ok(command,String(q));
   const result=M.overlapVisits(d,prior,command);
   if(result.ok)prior={...prior,visits:result.visits};
   return result;
 };
 ask({frame:'1h',move:'first'});
 return {ask,parent,smaller,d};
}

test('compare matching clocks, distinguish wick and close, then open the saved M15 visit',()=>{
 const {ask}=example();
 assert.match(ask('what happened after that visit within two candles?').text,/2 of 2 requested H1.*H1 .*No inside close.*M15 .*First close back inside.*45 minutes earlier/s);
 assert.match(ask('show the return path on m15').text,/close 104 above • first return.*close 101 inside/s);
 assert.match(ask('open that return visit').text,/M15 .*Visit 1 .*2 touching, 1 closed inside/s);
});
test('reject bad horizons and preserve the selection on a missing timeframe',()=>{
 const {ask}=example();
 assert.equal(ask('compare overlap returns over 13 bars').ok,false);
 assert.match(ask('did price return to the overlap within one bar?').text,/No return observed.*Neither recorded a return/s);
 assert.equal(ask('trace the return path on m5').ok,false);
 assert.match(ask('trace the return path').text,/1 of 1 requested H1/);
 assert.equal(ask('open that return visit').ok,false);
 assert.match(ask('compare overlap returns over four candles').text,/2 of 4 requested H1.*not closed yet/s);
});
test('disclose feed disagreement and avoid bridging a gap',()=>{
 const {ask,smaller}=example();
 smaller[4].low=99;
 ask('compare overlap returns');
 assert.match(ask('audit the overlap returns').text,/low 99 versus 100/);
 assert.match(ask('inspect the return path on m15').text,/feeds do not reconcile/);
 assert.equal(ask('open that return visit').ok,false);
 smaller.splice(2,1);
 assert.match(ask('audit the overlap returns').text,/M15 .*2 of 8 consecutive candles.*Stopped at missing slot.*1 missing of 4/s);
 assert.equal(ask('open that return visit').ok,false);
});
test('skipping the band is distinct from a touch and deleted parent slots limit attribution',()=>{
 const {ask,parent,smaller}=example();
 Object.assign(smaller[1],{open:98,high:99,low:97,close:98});
 assert.match(ask('compare overlap returns').text,/Skipped across the band without an observed touch/);
 parent.splice(1,1);
 assert.match(ask('audit the overlap returns').text,/missing slot.*Parent comparison unavailable/s);
});
