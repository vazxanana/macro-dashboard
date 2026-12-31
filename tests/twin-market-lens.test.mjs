import test from 'node:test';
import assert from 'node:assert/strict';
import {outcomeShares,summaryCaution,activityTrend,marketLens,entryGrid,auditWindows,lossReview,personalSplit} from '../assets/aureum-twin.mjs';
const t=1800000000;
const bars=Array.from({length:60},(_,i)=>({time:t+i*60,open:100,close:100,high:i===10||i===30?102:101,low:99}));
const path=[{open:0,hi:1.1,lo:-.2,close:1}];
const a={h:5,at:t,unit:1,band:.25,baseline:[.3,.4,.3],counts:[30,0,0],matches:Array.from({length:30},(_,i)=>({i,last:1,path}))};
test('pivot clusters need independent touches and a later break removes them',()=>{
 const lens=marketLens(bars,a);
 assert.equal(lens.levels.find(l=>l.above).count,2);
 assert.equal(lens.paths[1][0].open,0);
 assert.equal(marketLens(bars.with(-1,{...bars.at(-1),high:105}),a).levels.some(l=>l.above),false);
 assert.equal(marketLens(bars.slice(1),a),null);
});
test('later price paths cannot change the earlier level selection',()=>{
 const grid=entryGrid(a,100,.05,1,.05);
 assert.equal(grid.candidates.length,9);
 const reverse={...a,matches:a.matches.map(x=>x.i<grid.cut?x:{...x,last:-2,path:[{hi:.1,lo:-2,close:-2}]})};
 const again=entryGrid(reverse,100,.05,1,.05);
 assert.deepEqual(grid.best,again.best);
 assert.ok(again.check[0].mean<grid.check[0].mean);
 assert.equal(entryGrid({...a,matches:a.matches.slice(1)},100,0,1,0),null);
});
test('freeze the first quote, skip overlapping estimates and exclude gaps',()=>{
 const log=[];
 auditWindows(log,'xau',a,100,t,bars);
 auditWindows(log,'xau',{...a,at:t+60},90,t+60,bars);
 assert.equal(log.length,1);
 assert.equal(log[0].mid,100);
 assert.equal(log[0].status,'pending');
 const scored=auditWindows(log,'xau',null,99,t+300,bars.with(4,{...bars[4],close:101}));
 assert.equal(scored[0].score,0);
 const missing=[];
 auditWindows(missing,'xau',a,100,t,[]);
 assert.equal(auditWindows(missing,'xau',null,100,t+360,bars.filter((_,i)=>i!==3))[0].gaps,1);
});
test('sparse journal and unavailable replays do not imply an edge',()=>{
 assert.equal(personalSplit([],0),null);
 const trade={key:'xau',at:t,end:t+60,r:-1,side:1,entry:100,risk:1,stop:99};
 assert.deepEqual(lossReview([trade],new Map(),0),[]);
 assert.deepEqual(lossReview([trade],new Map([[trade,bars]]),0)[0].tests,[-1,-1,-1]);
});

test('signed activity can disagree with price and never bridges missing volume',()=>{
 const rows=bars.map((x,i)=>({...x,volume:i===58?100:1,close:i===58?99:101}));
 const now=t+60*60;
 const trend=activityTrend(rows,now);
 assert.equal(trend.opposed,true);
 assert.ok(Math.abs(trend.path.at(-1)-trend.net)<1e-8);
 assert.equal(activityTrend(rows.with(58,bars[58]),now),null);
});

test('summary outcomes allocate exactly 100% without inflating the leading result',()=>{
 assert.deepEqual(outcomeShares([11,9,20]),['27.5%','22.5%','50%']);
 for(let n=20;n<=40;n++)for(let i=0;i<=n;i++){
   const shares=outcomeShares([i,Math.floor((n-i)/2),Math.ceil((n-i)/2)]);
   assert.equal(shares.reduce((a,b)=>a+Math.round(parseFloat(b)*10),0),1000);
 }
});
test('summary surfaces exhausted risk and shocks ahead of less urgent context',()=>{
 assert.match(summaryCaution({risk:0,shock:4}),/budget/);
 assert.match(summaryCaution({shock:4,checking:true}),/range/);
 assert.match(summaryCaution({tested:15,better:false}),/base rates/);
});
