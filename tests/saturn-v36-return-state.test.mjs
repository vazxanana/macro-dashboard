import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function goalReturnState\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const state=runInNewContext(body+'\ngoalReturnState');
const origin={market:'xau',frame:'1h',panel:'[1,1]',key:'home'};
const destination={market:'xag',frame:'30m',panel:'[1,1]',key:'silver'};
const ticket={origin,destination,at:1000};

test('Goal return expires on missing tickets, clock rollback or ten minutes exactly',()=>{
  assert.equal(state(null,destination,1000),'expired');
  for(const time of [999,601000,NaN])assert.equal(state(ticket,destination,time),'expired');
  assert.equal(state(ticket,destination,600999),'ready');
});
test('Goal return needs the same panel, market and interval',()=>{
  for(const view of [null,{...origin,panel:'[2,1]'},{...destination,panel:'[2,2]'},
    {...destination,frame:'1h'},{...destination,market:'wtico'}])assert.equal(state(ticket,view,1500),'away');
});
test('Goal return checks the destination fingerprint but recognizes home after chart edits',()=>{
  assert.equal(state(ticket,{...destination},1000),'ready');
  assert.equal(state(ticket,{...destination,key:'updated'},1500),'changed');
  assert.equal(state(ticket,{...origin,key:'new settings'},1500),'home');
});
