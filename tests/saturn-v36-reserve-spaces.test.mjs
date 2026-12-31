import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function reservedSpaces\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const spaces=runInNewContext(body+'\nreservedSpaces');
const view=n=>({state:{indicators:Array(n).fill('rsi 14')}});
test('Reserves slots independently per chart and allows exact fits',()=>{
  const charts=[view(0),view(9),view(5)];
  assert.deepEqual([...spaces(charts)],[11,2,6]);
  assert.deepEqual([...spaces(charts,2)],[9,0,4]);
  assert.deepEqual([...spaces([view(0)],11)],[0]);
});
test('Rejects the entire selection if any chart cannot honor the reserve',()=>{
  assert.equal(spaces([view(0),view(10)],2),null);
  assert.equal(spaces([view(12)]),null);
});
test('Rejects invalid reserves and missing chart snapshots',()=>{
  for(const reserve of [null,-1,1.5,12,'2'])assert.equal(spaces([view(0)],reserve),null);
  for(const charts of [null,[],[null],[{}],[{state:{indicators:'text'}}]])assert.equal(spaces(charts),null);
});
