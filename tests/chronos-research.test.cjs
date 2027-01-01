const test=require('node:test'),assert=require('node:assert/strict');
const R=require('../assets/ct-research.js'),BT=require('../assets/backtest-engine.js');
const b=(time,close=100)=>({time,open:100,high:102,low:98,close});
const trade={side:'buy',type:'market',openedAt:60,entry:100,units0:2,r0:1,gross:2,net:1,ctx:{at:120,tf:60}};
test('exclude forming bars, conservative exits and late records',()=>{
 const bars=[b(60),b(120)];
 assert.equal(R.alternative(trade,R.completed(bars,2,60,179),60,1,1).net,null);
 assert.equal(R.alternative(trade,bars,60,1,1).net,-3);
 assert.equal(R.alternative(trade,bars,300,1,1),null);
 assert.equal(R.score(trade).total,null);
 assert.equal(R.edges([trade,{...trade,partial:true}])[0].n,1);
});
test('split validation trains without future prices',()=>{
 const bars=Array.from({length:600},(_,i)=>({time:i,open:100+4*Math.sin(i/4),close:100+4*Math.sin(i/4),high:101+4*Math.sin(i/4),low:99+4*Math.sin(i/4)}));
 const f={spread:.1,slip:.1,delay:1,fee:.01,variable:true};
 const a=R.validate(bars,0,f),c=R.validate(bars.map((x,i)=>i<240?x:b(i)),0,f);
 assert.ok(a.folds[0].train.n>=5);assert.deepEqual(a.folds[0].train,c.folds[0].train);
 assert.ok(a.trades.length&&a.trades.every(t=>t.at>=242));assert.ok(c.flags.length);
});
test('daily block risk simulation and progress',()=>{
 const trades=Array.from({length:6},(_,i)=>({...trade,closedAt:86400*(i+1),net:-2}));
 const firm={dailyLoss:.02,maxLoss:.1,dd:'static',phases:[{target:.05}]};
 assert.equal(R.challenge(trades,firm,.025).daily,1000);
 assert.equal(R.rank({}, {acct:{closed:trades}},5*86400,x=>x).length,0);
 assert.equal(R.rank({}, {acct:{closed:trades}},6*86400,x=>x)[0].mean,-1);
});
test('DXY input rejects invalid prices and overlapping bars',()=>{
 const h='time,open,high,low,close\n';
 assert.throws(()=>R.importIndex(h+'10000,10,9,7,8',60));
 assert.throws(()=>R.importIndex(h+'10000,8,9,7,8\n10002,8,9,7,8',60));
});
test('touch outcomes withheld until resolved',()=>{
 const bars=[{...b(1),low:101,open:102,close:102},b(2),b(3,102)];
 assert.equal(R.reactions(bars,2,100,100,0,10).count,0);
 assert.equal(R.reactions(bars,3,100,100,0,10).rejected,1);
});
test('delayed execution caps risk and cancels through-target fills',()=>{
 const a=BT.newAccount(10000);
 a.execution={base:.1,slip:.1,variable:true,ratio:10,average:2,delay:2};
 const o={side:'buy',type:'market',price:100,stop:95,target:110,units:2};
 BT.place(a,o,0);assert.equal(BT.onBar(a,b(1)).length,0);
 const p=BT.onBar(a,{...b(2),open:101})[0].pos;
 assert.ok(p.entry>101&&p.units*p.r0<=10.81);
 BT.place(a,o,2);BT.onBar(a,b(3));
 assert.equal(BT.onBar(a,{...b(4),open:112,high:113})[0].kind,'cancel');
});

test('news at release time, future releases hidden again on rewind',()=>{
 const rows=R.releases('time,title,actual,forecast\n1700000000,CPI,1%,2%');
 assert.equal(R.knownNews(rows,0,1700000000).length,1);
 assert.equal(R.knownNews(rows,0,1699999999).length,0);
});
