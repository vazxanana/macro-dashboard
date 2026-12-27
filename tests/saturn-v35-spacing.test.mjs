import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {bridgePeriods}=createRequire(import.meta.url)('../assets/pet-tasks.js');

test('Spacing preserves existing periods and returns only the missing geometric steps',()=>{
  const periods=Object.freeze([2,16,20,180]);
  assert.deepEqual(bridgePeriods(periods,3),[6,60]);
  assert.deepEqual(bridgePeriods([5,80],2),[10,20,40]);
  assert.deepEqual(bridgePeriods([2,8,32],4),[]);
  assert.deepEqual(bridgePeriods([500],1.1),[]);
  assert.deepEqual(bridgePeriods([],2),[]);
});

test('Spacing handles integer reachability and exact ratio boundaries',()=>{
  assert.equal(bridgePeriods([2,500],1.1),null);
  assert.equal(bridgePeriods([9,11],1.1),null);
  assert.deepEqual(bridgePeriods([10,12],1.1),[11]);
  assert.deepEqual(bridgePeriods([100,121],1.1),[110]);
  assert.deepEqual(bridgePeriods([10,39],2),[20]);
  assert.deepEqual(bridgePeriods([10,41],2),[16,26]);
});

test('Spacing rejects invalid periods or ratios',()=>{
  for(const periods of [[1,10],[2,501],[20,10],[10,10],[2.5,5],null])assert.equal(bridgePeriods(periods,2),null);
  for(const ratio of [NaN,Infinity,1,1.09,4.01,'2'])assert.equal(bridgePeriods([10,20],ratio),null);
});

test('Spacing matches exhaustive geometric optimization on small intervals',()=>{
  for(const ratio of [1.3,1.5,1.75,2,3])for(let end=5;end<=15;end++){
    const start=4;
    let edges=Infinity,score=Infinity;
    function visit(from,length,cost){
      if(from===end){
        if(length<edges||length===edges&&cost<score){edges=length;score=cost;}
        return;
      }
      if(length>=edges)return;
      for(let to=end;to>from;to--)if(to/from<=ratio)visit(to,length+1,cost+Math.log(to/from)**2);
    }
    visit(start,0,0);
    const all=[start,...bridgePeriods([start,end],ratio),end];
    assert.equal(all.length-1,edges);
    const actual=all.slice(1).reduce((sum,n,i)=>sum+Math.log(n/all[i])**2,0);
    assert.ok(Math.abs(actual-score)<1e-12);
  }
});

test('Spacing uses the minimum count and honors every gap across the full range',()=>{
  for(const [start,ratio] of [[10,1.1],[4,1.25],[2,1.5],[2,2],[2,4]]){
    const added=bridgePeriods([start,500],ratio);
    let far=start,edges=0;
    while(far<500){
      let next=far+1;
      while(next<500&&(next+1)/far<=ratio)next++;
      far=next;edges++;
    }
    assert.equal(added.length,edges-1);
    const all=[start,...added,500];
    for(let i=1;i<all.length;i++){
      assert.ok(Number.isInteger(all[i])&&all[i]>all[i-1]);
      assert.ok(all[i]/all[i-1]<=ratio);
    }
  }
});
