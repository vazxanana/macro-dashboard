import test from 'node:test';
import assert from 'node:assert/strict';
import {eligible,simulate,screen} from './nasdaq.mjs';
import {OBS_LEADS,OBS_RULES,OBS_QM} from '../../../council/edge-desks-2.mjs';
import {replay} from './run.mjs';

const fill=(id,t,kind='l8',rr=6)=>({id,t,kind:'obsidian-'+kind,market:'nas100',entry:20000,
  stop:19990,target:20000+rr*10,side:1,status:'stopped',R:-1,endT:t+300});
test('UTC exclusions, cost and rule-specific hour',()=>{
 const rows=eligible([fill('a',21600,'f1',3),fill('b',21600),fill('c',72000),fill('d',32400)],0,86400);
 assert.deepEqual(rows.map(x=>x.id),['b','d']);
 assert.ok(Math.abs(rows[0].cost-0.108)<1e-12);
 assert.equal(replay(rows,'skip09').length,1);
});
test('independent eligibility and exit candle occupancy',()=>{
 const rows=eligible([fill('a',32400),fill('b',32700,'m1',4),fill('c',33000,'l9',2)],0,86400);
 assert.deepEqual(replay(rows,'control').map(x=>x.id),['a','c']);
 assert.deepEqual(replay(rows,'skip09').map(x=>x.id),['b']);
 assert.throws(()=>eligible([fill('bad',1000,'m1',6)],0,86400),/Invalid/);
});
test('the original desk targets are restored after any error',()=>{
 const rules=[...OBS_RULES,...OBS_LEADS,...OBS_QM].filter(x=>['f1','L8','L9','M1'].includes(x.id));
 const saved=rules.map(x=>x.g.rr);
 assert.equal(saved.length,4);
 assert.throws(()=>simulate([],0,1,3,()=>{assert.ok(rules.every(x=>x.g.rr===3));throw Error('fixture')}),/fixture/);
 assert.deepEqual(rules.map(x=>x.g.rr),saved);
});
test('one period with worse drawdown fails the screen',()=>{
 const base={net:2,double:1,dd:3},p=Object.fromEntries(['current','R2','R3','R4','R6','skip09','noF1','noL8','noL9','noM1'].map(k=>[k,base]));
 p.R4={net:3,double:2,dd:3};
 assert.deepEqual(screen([p,p,p]),['R4']);
 assert.deepEqual(screen([p,p,{...p,R4:{...p.R4,dd:4}}]),[]);
});
