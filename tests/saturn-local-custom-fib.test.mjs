import {test} from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

function bars(direction=1){
 return Array.from({length:100},(_,i)=>{
  const open=2000+direction*(i<50?i:100-i);
  return {time:i*3600,open,high:open+1,low:open-1,close:open};
 });
}
function fixture(){
 const log=[],env={now:()=>100*3600e3,chartState:()=>({ready:true,activeChart:1,layout:1,market:'xau',frame:'1h'}),
  drawingChart:()=>({bars,market:()=>'xau',interval:()=>'1h'}),desk:async a=>log.push(a)};
 return {log,ask:q=>P.turn(q,env).run()};
}
test('custom fib uses only the requested labelled rays on either swing direction',()=>{
 for(const direction of [-1,1]){
  const B=bars(direction),[a,b]=P.swings(B).slice(-2);
  const r=P.solve({kind:'fib',percents:[0,25,100]},B,{fmt:String});
  assert.deepEqual(r.shapes.map(s=>s.type),['hr','x','hr','x','hr','x']);
  assert.deepEqual(r.levels.map(l=>l.price),[b.price,b.price-(b.price-a.price)*0.25,a.price]);
 }
});
test('named changes and undo remain in preview',async()=>{
 const {ask,log}=fixture();
 assert.match((await ask('draw Fibonacci levels at 38.2%, 50% and 61.8%')).text,/Fib 61.8%/);
 assert.match((await ask('add fib level 78.6 percent')).text,/Fib 78.6%/);
 assert.doesNotMatch((await ask('remove fib level 50%')).text,/Fib 50%/);
 assert.match((await ask('undo')).text,/Fib 50%/);
 assert.match((await ask('reset fib levels')).text,/standard Fibonacci grid/);
 assert.deepEqual(log,[]);
});
test('reject ambiguous ratios, repeated percentages, invalid edits and mixed approvals',async()=>{
 const {ask,log}=fixture();
 await ask('draw fib at 50%');
 for(const q of ['set fib levels to 0.618','set fib levels to 50%, 50%','set fib levels to -1%','add fib level 108%','remove fib level 50%','set fib levels to 30% and approve'])
  assert.equal((await ask(q)).ok,false,q);
 assert.match((await ask('show the preview')).text,/Fib 50%/);
 assert.deepEqual(log,[]);
});
