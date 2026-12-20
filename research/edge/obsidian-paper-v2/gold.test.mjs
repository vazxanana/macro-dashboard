import test from 'node:test';
import assert from 'node:assert/strict';
import {validate,simulate,stats,screen} from './gold.mjs';
import {OBS_RR} from '../../../council/edge-desks-2.mjs';
import {replay} from './run.mjs';

test('reject bad price, duplicate time, missing coverage and live candles',()=>{
 const b={time:300,open:2,close:3,low:1,high:4};
 assert.equal(validate([b],0,600).count,1);
 for(const rows of [[b,b],[{...b,high:2}],[{...b,live:true}],[]]) assert.throws(()=>validate(rows,0,600));
 assert.throws(()=>validate([b],0,600000));
});
test('targets are process-local and restored on failure',()=>{
 const saved={...OBS_RR};
 assert.throws(()=>simulate([],0,900,6,()=>{assert.equal(OBS_RR.g1,6);throw Error('fixture')}),/fixture/);
 assert.deepEqual(OBS_RR,saved);
});
test('same candle cannot reuse a side, G2 keeps 2R and open outcomes do not count',()=>{
 const x={kind:'obsidian-g2',market:'xau',side:1,t:300,endT:600,entry:100,stop:99,target:102,status:'target',R:2};
 const rows=simulate([],0,1800,4,()=>[{...x,id:'a'},{...x,t:600,id:'b'},{...x,t:900,id:'c',status:'open',R:null,endT:null}]);
 const s=stats(replay(rows,'control'));
 assert.deepEqual([s.n,s.open,s.net,s.double],[1,1,1.8,1.6]);
});
test('one failed era vetoes the shortlist',()=>{
 const base={net:2,double:1,dd:3},p={R2:base,R3:{net:4,double:3,dd:3},R4:base,R6:base,noG2:base};
 assert.deepEqual(screen([p,p,p]),['R3']);
 assert.deepEqual(screen([p,p,{...p,R3:{...p.R3,dd:4}}]),[]);
});
