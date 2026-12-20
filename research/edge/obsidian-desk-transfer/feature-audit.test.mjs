import {test} from 'node:test';
import assert from 'node:assert/strict';
import {audit} from './feature-audit.mjs';
const time=Date.UTC(2025,0,1)/1000;
const row=(id,extra={})=>({id,market:'XAUUSD',entryTime:time,exitTime:time+60,grossR:2,costR:.25,features:{ict:{value:true,availableAt:time}},...extra});
test('costs and missing features remain separate',()=>{
 const r=audit([row('a'),row('b',{grossR:-1,features:{}})]);
 assert.equal(r['XAUUSD/2025/control'].normal.netR,.5);
 assert.equal(r['XAUUSD/2025/control'].doubleCost.netR,0);
 assert.equal(r['XAUUSD/2025/ict/true'].n,1);
 assert.equal(r['XAUUSD/2025/ict/missing'].n,1);
 assert.equal(r['XAUUSD/2025/control'].normal.closedDrawdownR,1.25);
});
test('reject future features',()=>assert.throws(()=>audit([row('a',{features:{ict:{value:true,availableAt:time+1}}})]),/future/));
test('reject duplicates',()=>assert.throws(()=>audit([row('a'),row('a')]),/duplicate/));
test('separate markets and false values',()=>{
 const r=audit([row('a'),row('b',{market:'NAS100',features:{ict:{value:false,availableAt:time-1}}})]);
 assert.equal(r['NAS100/2025/ict/false'].n,1);
 assert.equal(r['XAUUSD/2025/control'].n,1);
});
