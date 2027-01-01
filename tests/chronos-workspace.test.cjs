const {test}=require('node:test');
const assert=require('node:assert/strict');
const {tests,review}=require('../assets/ct-workspace.js');
test('touches never read the next replay candle or double-count a continuing visit',()=>{
 const bars=[1,3,3,1,3].map((close,time)=>({time,close,low:close-.2,high:close+.2}));
 assert.deepEqual(tests(bars,4,0,3,3,0,10),[[1,3]]);
 assert.deepEqual(tests(bars,5,2,3,3,0,10),[[4,3]]);
 assert.deepEqual(tests(bars,5,0,3,3,2,3),[[2,3]]);
 Object.defineProperty(bars,4,{get(){throw Error('future read')}});
 assert.deepEqual(tests(bars,4,0,3,3,0,10),[[1,3]]);
});
test('stress uses net results once, ignores open partials and keeps the original order',()=>{
 const a=[4,3,2,1,-1,-2].map((net,closedAt)=>({closedAt,net,mfe:1})).reverse();
 a.push({closedAt:8,partial:true,net:400});
 assert.deepEqual(review(a,1),{n:6,total:1,first:6,last:-5,trimmed:-5,removed:3,losses:2});
 assert.equal(a[0].net,-2);
 assert.equal(review([],0).n,0);
});
