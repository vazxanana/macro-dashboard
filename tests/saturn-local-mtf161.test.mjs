import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

function fixture(){
 const ref=1800000000;
 const row=(offset,touch=false)=>({time:ref+offset*900,open:104,close:touch?101:104,high:105,low:touch?100:103});
 const source=(f,closed,high)=>({f,closed,r:{relevant:{demand:{time:ref-86400,low:100,high}}}});
 const before={market:'xau',context:'test',ref,price:104,fmt:String,reads:[
   source('1h',[row(-8),row(-4,true)],104),source('15m',[row(-6,true),row(-5),row(-4),row(-3),row(-2),row(-1,true)],102)
 ]};
 const prior={side:'demand',position:0,visits:{frame:'15m',n:2}};
 const d={...before,ref:ref+3600,reads:structuredClone(before.reads)};
 d.reads[0].closed.push(row(0,true));
 d.reads[1].closed.push(row(0,true),row(1),row(2,true),row(3));
 return {d,before,prior,ask:(mode='visit')=>M.rebindVisit(before,d,prior,mode)};
}
test('follow the same start after a rolling history changes the visit number',()=>{
 const {ask,d}=fixture();
 d.reads[1].closed.splice(0,2);
 const result=ask();
 assert.match(result.text,/H1 \+1, M15 \+4.*visit 2 → 1 .*incomplete → returned.*1 additional touching.*1 new M15 visit/s);
 assert.deepEqual(result.overlap.update.fresh,[2]);
 assert.equal(result.overlap.visits.n,1);
 assert.equal(M.overlapQuestion('show first new overlap visit',result.overlap).move,'first');
 assert.equal(M.overlapQuestion('repeat the overlap update',result.overlap).recheck,'repeat');
});
test('a refresh keeps the requested horizon and does not merge a visit across a gap',()=>{
 const {ask,d,prior}=fixture();
 prior.visits.returns={frame:'15m',count:2};
 assert.match(ask('returns').text,/2 of 2 requested M15.*First range back/s);
 d.reads[1].closed.splice(6,1);
 assert.match(ask().text,/gap in new closes.*0 additional touching/s);
 assert.equal(M.overlapQuestion('refresh the overlap returns',prior).recheck,'returns');
});
test('compare zone identity even if the resulting prices are unchanged',()=>{
 const {ask,d}=fixture();
 const z=d.reads[0].r.relevant.demand;
 z.time++;
 assert.match(ask().text,/underlying zones changed/);
 z.high=101;
 assert.match(ask().text,/shared range moved/);
 z.high=99;
 assert.match(ask().text,/no longer forms/);
});
test('reject revised history, stale quotes and changed panel without changing the selected visit',()=>{
 const {ask,d,prior}=fixture();
 d.reads[1].closed[5].low--;
 assert.match(ask().text,/history changed/);
 d.reads[1].r.delayed=true;
 assert.equal(ask().ok,false);
 d.context='other';
 assert.match(ask().text,/chart changed/);
 assert.equal(prior.visits.n,2);
});
