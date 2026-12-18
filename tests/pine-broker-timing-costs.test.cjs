'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const fixture=require('./fixtures/pine/broker-timing-costs.json');
const {compare}=require('../scripts/pine-conformance.cjs');

test('offline CLI matches hand-calculated immediate and delayed closes with slippage and costs',()=>{
 const run=spawnSync(process.execPath,[path.join(__dirname,'../scripts/pine-conformance.cjs'),
  path.join(__dirname,'fixtures/pine/broker-timing-costs.json')],{encoding:'utf8'});
 assert.equal(run.status,0,run.stderr);
 const report=JSON.parse(run.stdout);
 assert.equal(report.referenceParityVerified,false);
 assert.equal(report.passed,1);
 assert.equal(report.results[0].checks,21);
});
test('removing the immediate flag exposes divergent exit timing, price and net P/L',()=>{
 const result=compare({...fixture,source:fixture.source.replace('immediately=true','immediately=false')});
 assert.equal(result.passed,false);
 assert.equal(result.firstMismatch.bar,2);
 for(const field of ['j','t1','exit','pnl'])assert.ok(result.diffs.some(d=>d.path==='trade 0 '+field));
});
