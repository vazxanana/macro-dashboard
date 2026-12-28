const test=require('node:test'),assert=require('node:assert/strict');
const {inspect,history,trigger}=require('../assets/cp-smart.js');
const {drawNorm}=require('../assets/backtest-engine.js');
const bars=()=>Array.from({length:24},(_,time)=>({time,high:103,low:101,close:102,volume:10}));
const h={type:'h',price:100};
test('line sweep, role change, held retest and invalidation',()=>{
 const b=bars();
 assert.equal(inspect(h,b).state,'Untested');
 b.push({time:24,high:102,low:99,close:101,volume:16});
 assert.equal(inspect(h,b).state,'Sweep');
 assert.ok(trigger('volume',inspect(h,b),b));
 assert.ok(trigger('twin',inspect(h,b),b,1));
 b.push({time:25,high:101,low:98,close:99});
 assert.equal(inspect(h,b).state,'Breakout');
 b.push({time:26,high:100,low:98,close:99});
 assert.equal(inspect(h,b).state,'Retest held');
 assert.equal(inspect(h,b).side,-1);
 b.push({time:27,high:103,low:99,close:102});
 assert.ok(inspect(h,b).dead);
 assert.equal(inspect({...h,smart:{since:28}},b).state,'Untested');
});
test('zone depth and acceptance, then invalidation',()=>{
 const b=bars(),d={type:'r',p1:98,p2:100,t1:20,t2:23};
 b.push({time:24,high:102,low:99,close:99});
 assert.equal(inspect(d,b).depth,.5);
 b.push({time:25,high:100,low:98,close:99});
 assert.equal(inspect(d,b).state,'Accepted');
 b.push({time:26,high:100,low:95,close:96});
 assert.ok(inspect(d,b).dead);
});
test('no future outcomes and stop first on ambiguous candles',()=>{
 const b=bars();b[16].low=100;b[21].low=100;
 b[22]={time:22,high:120,low:80,close:102};
 const s=inspect({type:'lp',p1:100},b);
 assert.equal(history(b,s,1).n,0);
 const result=history(b.concat(bars()),s,1);
 assert.equal(result.n,1);assert.equal(result.ties,1);assert.deepEqual(result.hits,[0,0,0]);
});
test('normal drawings stay ordinary, options survive reload and untrusted fields are dropped',()=>{
 const smart={tf:'1h',alert:'sweep',near:true,since:12};
 const list=drawNorm([h,{...h,smart:{...smart,unknown:1}}]);
 assert.equal(list[0].smart,undefined);assert.deepEqual(list[1].smart,smart);
});
