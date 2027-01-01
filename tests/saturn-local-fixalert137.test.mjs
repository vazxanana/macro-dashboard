import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function fixture(){
  let now=Date.UTC(2026,1,11,15,30);
  const bars=Array.from({length:100},(_,i)=>({
    time:now/1000-1800-(100-i)*3600,
    ...(i<80?{open:100,high:101,low:99,close:100}:
       i===80?{open:100,high:101,low:98,close:99}:
       i===81?{open:99,high:107,low:99,close:106}:
       {open:106,high:107,low:105,close:106})
  }));
  const chart={market:'xau',frame:'1h',activeChart:1,ready:true,layout:1},writes=[];
  const env={now:()=>now,chartState:()=>({...chart}),deskCan:()=>false,
    drawingChart:()=>({market:()=>chart.market,interval:()=>chart.frame,bars:()=>bars,fmt:n=>n.toFixed(2)}),
    desk:async action=>{writes.push(action);return {added:action.add.map(x=>JSON.stringify(x))};},
    candles:async()=>bars};
  const queue=q=>P.turn(q,env),ask=q=>queue(q).run();
  await P.propose(env,{items:[{kind:'zone',side:'demand'}]});
  assert.match((await ask('alert me at the demand zone')).text,/at 100,/);
  return {queue,ask,bars,writes,tick:n=>now+=n};
}

test('switch zone boundaries and midpoint before an explicit approval',async()=>{
  const {ask,writes}=await fixture();
  assert.match((await ask('use the bottom edge')).text,/to 98/);
  assert.match((await ask('actually, I meant the midpoint')).text,/to 99/);
  for(const q of ['yes','approve','approve alert?'])assert.equal((await ask(q)).ok,false);
  assert.deepEqual(writes,[]);
  assert.equal((await ask('approve alert')).ok,true);
  assert.deepEqual(writes[0].add,[{type:'h',price:99,alert:true}]);
});
test('undo retains the source boundary and a manual price can be reset',async()=>{
  const {ask,writes}=await fixture();
  await ask('move the alert to 102.75');
  assert.match((await ask('why that price?')).text,/Original price 100.*102\.75.*specified/);
  await ask('use the lower edge');
  assert.match((await ask('undo alert edit')).text,/at 102\.75/);
  assert.match((await ask('use the original price')).text,/at 100/);
  assert.deepEqual(writes,[]);
});
test('an invalid, bundled or hypothetical edit leaves the original pending',async()=>{
  const {ask,writes}=await fixture();
  for(const value of ['0','9000','101.3 and approve','102?','-1','100 or 102']){
    assert.equal((await ask('change the alert to '+value)).ok,false);
  }
  assert.match((await ask('show the pending alert')).text,/at 100/);
  assert.deepEqual(writes,[]);
});
test('an older approval cannot apply an edited price or survive cancellation',async()=>{
  const {queue,ask,writes}=await fixture();
  const old=queue('approve alert');
  await ask('make it 101');
  assert.equal((await old.run()).ok,false);
  const later=queue('approve alert');
  await ask('cancel the alert');
  assert.equal((await later.run()).ok,false);
  assert.deepEqual(writes,[]);
});
test('edits do not extend consent or cross a candle correction',async()=>{
  for(const mode of ['expiry','changed bar']){
    const {ask,bars,tick,writes}=await fixture();
    tick(119000);
    await ask('move the alert to 101');
    if(mode==='expiry')tick(1000);else bars.at(-1).high++;
    assert.equal((await ask('approve alert')).ok,false);
    assert.deepEqual(writes,[]);
  }
});
