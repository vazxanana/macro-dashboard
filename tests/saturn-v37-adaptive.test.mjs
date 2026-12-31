import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {adaptivePath}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const bars=values=>values.map((close,i)=>({time:i+1,close}));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-12);
test('Adaptive average starts after the simple mean seed and uses squared smoothing',()=>{
  const path=adaptivePath(bars([10,12,14,12,13]),2,2,5);
  assert.deepEqual(path.map(([time,,er])=>[time,er]),[[3,1],[4,0],[5,1/3]]);
  const first=11+(14-11)*(2/3)**2;
  const second=first+(12-first)*(1/3)**2;
  near(path[0][1],first);
  near(path[1][1],second);
  near(path[2][1],second+(13-second)*(4/9)**2);
});
test('Flat windows have zero efficiency and history before the last 600 points still affects smoothing',()=>{
  assert.deepEqual(adaptivePath(bars([4,4,4,4]),2,2,300),[[3,4,0],[4,4,0]]);
  const data=bars([20,20,...Array(602).fill(10)]);
  const path=adaptivePath(data,2,2,300);
  assert.equal(path.length,600);
  assert.equal(path[0][0],5);
  assert.equal(path[0][2],0);
  assert.ok(path[0][1]>10);
  assert.equal(path.at(-1)[0],604);
});
test('Invalid settings, insufficient data and malformed history return null',()=>{
  const data=bars(Array(302).fill(10));
  assert.equal(adaptivePath(data,300,2,300).length,2);
  assert.equal(adaptivePath(data.slice(1),300,2,300),null);
  for(const args of [[1,2,3],[301,2,3],[2,1,10],[2,3,3],[2,5,4],[2,2,301],[2.5,2,3],[2,'2',3],[2,2,3.5]]){
    assert.equal(adaptivePath(data,...args),null);
  }
  for(const patch of [{time:1},{time:1.5},{close:0},{close:Infinity},{close:NaN}]){
    const bad=data.slice();
    bad[1]={...bad[1],...patch};
    assert.equal(adaptivePath(bad,2,2,3),null);
  }
});
