import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {parseLedger,compare}=createRequire(import.meta.url)('../research/edge/compare-ledgers.cjs');
const csv='entry_ms,exit_ms,side,entry,exit\n1700000000000,1700000060000,buy,100,103\n1700000120000,1700000180000,sell,100,98';
test('exact independent ledger matches',()=>{const a=parseLedger(csv);assert.equal(compare(a,a).passed,true);});
test('price, timestamp, direction and missing trades are detected',()=>{
 const a=parseLedger(csv),b=structuredClone(a);b[0].entry+=.02;b[0].exitMs+=1000;b[0].side='sell';b.pop();
 const r=compare(a,b);assert.equal(r.passed,false);assert.deepEqual(r.examples[0].fields,['side','exitMs','entry']);assert.deepEqual(r.examples[1].fields,['missing trade']);
});
test('tolerances are explicit and empty ledgers are not proof of parity',()=>{
 const a=parseLedger(csv),b=structuredClone(a);b[0].entry+=.01;b[0].exitMs+=500;
 assert.equal(compare(a,b,{priceTolerance:.011,timeToleranceMs:500}).passed,true);assert.equal(compare([],[]).passed,false);
});
test('invalid ledgers fail closed',()=>{assert.throws(()=>parseLedger('wrong'));assert.throws(()=>parseLedger(csv.replace('buy','unknown')));assert.throws(()=>parseLedger(csv.replace(',100,103',',NaN,103')));});
