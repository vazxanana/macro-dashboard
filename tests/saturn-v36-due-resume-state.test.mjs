import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function dueResumeState\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const state=runInNewContext(body+'\ndueResumeState');
const last={panel:'[1,1]',key:'gold'};
const target={market:'xag',frame:'30m'};
const ticket={at:1000,signature:'goals',last,target};
const arrived={...target,panel:last.panel,key:'silver'};

test('Due resume expires on changed goals, missing ticket, rollback or 30 seconds',()=>{
  assert.equal(state(null,last,'goals',1000),'expired');
  assert.equal(state(ticket,arrived,'new',1000),'expired');
  for(const time of [999,31000,NaN])assert.equal(state(ticket,last,'goals',time),'expired');
  assert.equal(state(ticket,last,'goals',30999),'retry');
});
test('Due resume recognizes late arrival only on the original panel',()=>{
  assert.equal(state(ticket,arrived,'goals',1500),'arrived');
  for(const view of [null,{...arrived,panel:'other'},{...last,panel:'other'},{...arrived,frame:'1h'},{...arrived,market:'xau'}])
    assert.equal(state(ticket,view,'goals',1500),'blocked');
});
