import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {deviationPath}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const bars=values=>values.map((close,i)=>({time:1700000000+i*60,close}));
test('Deviation bands use population variance and slide by one close',()=>{
  const data=bars([1,2,3,4,5,6]),width=1.5*Math.sqrt(2);
  assert.deepEqual(deviationPath(data,5,1.5),[[data[4].time,3,3+width,3-width],[data[5].time,4,4+width,4-width]]);
  assert.deepEqual(deviationPath(bars(Array(6).fill(42)),5,4)[0].slice(1),[42,42,42]);
  assert.deepEqual(deviationPath(bars([1e12,42,42,42,42,42]),5,4)[1].slice(1),[42,42,42]);
});
test('Large price offsets preserve small fluctuations throughout the last 600 windows',()=>{
  const base=1e10,values=Array.from({length:1030},(_,i)=>base+(i*7%13)/128),data=bars(values);
  const path=deviationPath(data,300,0.5);
  assert.equal(path.length,600);
  for(const [i,[time,mean,upper,lower]] of path.entries()){
    const end=values.length-path.length+i;
    const sample=values.slice(end-299,end+1).map(v=>v-base);
    const avg=sample.reduce((s,x)=>s+x,0)/sample.length;
    const width=Math.sqrt(sample.reduce((s,x)=>s+(x-avg)**2,0)/sample.length)*0.5;
    assert.equal(time,data[end].time);
    assert.equal(mean,base+avg);
    assert.ok(Math.abs(upper-(mean+width))<0.000002);
    assert.ok(Math.abs(lower-(mean-width))<0.000002);
  }
});
test('Invalid periods, multipliers, price history or insufficient data produce no bands',()=>{
  const data=bars(Array(605).fill(30));
  for(const count of [4,301,5.5,'5'])assert.equal(deviationPath(data,count,2),null);
  for(const m of [0,0.25,1.2,4.5,'2',NaN])assert.equal(deviationPath(data,5,m),null);
  for(const patch of [{close:0},{close:Infinity},{time:data[1].time},{time:1.5},{time:0}]){
    assert.equal(deviationPath([{...data[0],...patch},...data.slice(1)],5,2),null);
  }
  assert.equal(deviationPath(data.slice(0,5),5,2),null);
  assert.equal(deviationPath(null,5,2),null);
});
