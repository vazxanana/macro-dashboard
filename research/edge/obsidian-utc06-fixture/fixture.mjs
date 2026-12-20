// Synthetic paper fixture only. No ledger, data downloads, workflow or live account.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import test from 'node:test';

const MODEL='c543f8e19799719d452a0a98b7f575444d03ef7e';
const model=resolve(process.env.OBSIDIAN_TEST_MODEL || '.model');
assert.equal(execFileSync('git',['-C',model,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),MODEL);
assert.equal(execFileSync('git',['-C',model,'status','--porcelain','--untracked-files=no'],{encoding:'utf8'}).trim(),'');
const {combine}=await import(pathToFileURL(join(model,'research/edge/obsidian-paper-v2/cross.mjs')).href);

const M5=300, DAY=86400, CUT=6*3600;
const t=(hour,min=0)=>Date.UTC(2030,0,2,hour,min)/1000;
const goldBefore=Object.freeze({id:'g-before',market:'gold',t:t(5,55),end:t(6),cost:.125,net:1.125});
const goldAt=Object.freeze({id:'g-cut',market:'gold',t:t(6),end:t(6,15),cost:.25,net:-1.25});
const nasAt=Object.freeze({id:'n-cut',market:'nasdaq',t:t(6),end:t(6,10),cost:.0625,net:1.9375});
const future=Object.freeze({id:'g-future',market:'gold',t:t(5,55)+DAY,end:t(6)+DAY,cost:.125,net:-1.125});
const tape=Object.freeze([nasAt,goldAt,goldBefore]); // allocator, not input order, resolves simultaneous entries

function eligible(row) {
  return row.market!=='gold' || row.t % DAY < CUT;
}

function observe(tape,through) {
  // Exits appear only when their M5 exit candle is confirmed; #1976 uses endT+300.
  return tape.filter(row=>row.t<through).map(row=>row.end<=through?row:{...row,end:Infinity,net:null});
}

function run(rows,filter=()=>true) {
  const included=rows.filter(filter); // Must happen BEFORE the production model's paper allocator.
  const admittedClosed=[];
  const metrics=combine([included],1,admittedClosed);
  return {eligible:included.map(row=>row.id).sort(),closed:admittedClosed.map(row=>row.id),metrics};
}

test('Gold is eligible before 06:00 UTC, not at the boundary; Nasdaq unchanged',()=>{
  assert.deepEqual([goldBefore,goldAt,nasAt].map(eligible),[true,false,true]);
  assert.equal(eligible({...goldAt,t:t(23,55)}),false);
  assert.equal(eligible({...goldBefore,t:t(0)+DAY}),true);
  assert.ok([goldBefore,goldAt,nasAt].every(row=>row.t%M5===0 && row.end%M5===0));
});

test('pre-admission exclusion frees the shared single-position slot for Nasdaq',()=>{
  const baseline=run(tape), shadow=run(tape,eligible);
  assert.deepEqual(baseline.closed,['g-before','g-cut']);
  assert.deepEqual(shadow.closed,['g-before','n-cut']);
  assert.equal(baseline.metrics.rejected,1);
  assert.equal(shadow.metrics.rejected,0);
  assert.equal(shadow.metrics.slots,1);
  assert.notDeepEqual(baseline.closed.filter(id=>id!=='g-cut'),shadow.closed,'after-the-fact removal cannot recover the displaced candidate');
});

test('1× versus 2× costs rescore the same admitted rows, without re-gating',()=>{
  const baseline=run(tape), shadow=run(tape,eligible);
  assert.deepEqual([baseline.metrics.ordinary.net,baseline.metrics.double.net],[-.125,-.5]);
  assert.deepEqual([shadow.metrics.ordinary.net,shadow.metrics.double.net],[3.0625,2.875]);
  assert.equal(baseline.metrics.n,baseline.closed.length);
  assert.equal(shadow.metrics.n,shadow.closed.length);
});

test('future candidates and outcomes do not rewrite observed eligibility, admissions or confirmed closes',()=>{
  const early=t(6,5), later=t(7);
  const known=[{...nasAt,end:Infinity,net:null},{...goldAt,end:Infinity,net:null},goldBefore];
  for(const filter of [()=>true,eligible]){
    const prefix=run(observe(known,early),filter);
    assert.deepEqual(run(observe([...tape,future],early),filter),prefix);
    assert.deepEqual(prefix.closed,['g-before']);
    assert.equal(prefix.metrics.open,1);
    const next=run(observe([...tape,future],later),filter);
    assert.deepEqual(next.closed.slice(0,prefix.closed.length),prefix.closed);
    assert.deepEqual(run(observe([...tape,future],early),filter),prefix);
  }
});
