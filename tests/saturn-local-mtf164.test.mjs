import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

function fixture(){
  const ref=1800000000,at=i=>ref+(i-12)*900;
  const bar=(i,low=105,high=108,close=106)=>({time:at(i),open:close,low,high,close});
  const fast=[bar(0),bar(1,99,107,103),bar(2,96,99,98),bar(3,97,101,99),bar(4,96,99,98),
    bar(5,96,103,102),bar(6,98,102,101),bar(7,96,99,98),bar(8,96,105,105),bar(9)];
  const src=(f,closed,confirmed)=>({f,closed,r:{relevant:{demand:{low:100,high:104,time:at(0),confirmed:at(confirmed)}}}});
  const d={market:'xau',ref,price:106,fmt:String,reads:[src('1h',[bar(0),bar(4),bar(8)],4),src('15m',fast,1)]};
  const prior={side:'demand',position:0,visits:{frame:'15m',n:3,returns:{count:2}}};
  function ask(q){
    const parsed=M.overlapQuestion(q,prior);
    assert.ok(parsed?.visits,q);
    const r=M.overlapVisits(d,prior,parsed.visits);
    if(r.ok)prior.visits=r.visits;
    return r;
  }
  return {d,fast,prior,ask};
}

test('measures the range and closes independently and keeps the selected return window',()=>{
  const {ask,prior}=fixture();
  assert.match(ask('how far did it get into that zone?').text,/Visit 3 from below .*103 \(75%\).*close 102 \(50%\).*closed on it.*Far edge • not reached/s);
  assert.match(ask('was that deeper than the previous one?').text,/50 percentage points deeper.*close 99 \(-25%\)/s);
  assert.equal(prior.visits.returns.count,2);
});
test('ranks by approach side, handles tied extremes and respects confirmation time',()=>{
  const {ask,prior}=fixture();
  assert.match(ask('which was the deepest visit?').text,/Tied at 125% .*1, 4/);
  assert.equal(prior.visits.n,3);
  assert.match(ask('deepest overlap visit after confirmation').text,/Visit 4 from below .*Far edge • closed beyond/s);
  assert.equal(prior.visits.n,4);
  assert.equal(prior.visits.returns,undefined);
  assert.match(ask('shallowest visit').text,/Visit 2 from below/);
});
test('descending approach uses lows and distinguishes wick overshoot from closing through',()=>{
  const {ask,prior}=fixture();
  prior.visits.n=1;
  assert.match(ask('did price reach the far edge?').text,/from above .*99 \(125%\).*103 \(25%\).*range extended beyond without a close/s);
  assert.equal(ask('was it deeper than last?').ok,false);
});
test('gaps, unfinished visits and zero width do not produce invented rankings',()=>{
  const {ask,prior,fast,d}=fixture();
  fast.pop();
  assert.equal(ask('deepest visit after confirmation').ok,false);
  prior.visits.n=4;
  assert.match(ask('how deep was this visit?').text,/no confirmed exit/);
  fast.splice(7,1);
  assert.equal(ask('show visit depth').ok,false);
  d.reads[0].r.relevant.demand.high=100;
  assert.match(ask('show overlap depth').text,/no width/);
  assert.equal(M.overlapQuestion('draw a box',prior),null);
});
