import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const S=createRequire(import.meta.url)('../assets/cp-strategy.js');
function csv(direction=1,firstWin=true) {
  const rows=['time_ms,bid,ask'];
  for(let i=0;i<80;i++){
    const t=1609459200000+i*60000;
    const sign=firstWin?direction:-direction;
    const prices=i===42?[100,100+sign*5,100-sign*5]:[100,100.5,99.5,100];
    prices.forEach((v,j)=>rows.push([t+j*100,v,v+.1].join(',')));
  }
  return rows.join('\n');
}
for(const dir of [1,-1]) test('quote side and ordering '+dir,()=>{
  for(const win of [true,false]){
    const {bars,groups}=S.readQuotes(csv(dir,win),60);
    const sig=bars.map((_,i)=>i===40?dir:0);
    const spec={rule:'signals'};
    const r=S.run(bars,spec,sig,groups);
    assert.equal(r.trades[0].entry,dir===1?100.1:100);
    assert.equal(r.trades[0].why,win?'target':'stop');
    assert.equal(r.trades[0].t1,groups[41][1].time);
    assert.equal(S.run(bars,spec,sig).trades[0].why,'stop');
    assert.ok(S.run(bars,{...spec,spreadPts:1},sig,groups).error);
  }
});
test('bad quotes fail before execution',()=>{
  assert.throws(()=>S.readQuotes(csv().replace('100,100.1','100,99'),60));
  assert.throws(()=>S.readQuotes(csv().split('\n').filter((_,i)=>i<5||i>8).join('\n'),60));
  assert.throws(()=>S.readQuotes('time_ms,bid,ask\n1,100,101',60));
});