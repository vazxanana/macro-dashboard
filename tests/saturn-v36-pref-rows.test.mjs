import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const D=createRequire(import.meta.url)('../assets/pet-desk.js');
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function goalPreferences\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const frames=source.match(/var TF_NAME = \{[^}]+\};/)[0];
const read=runInNewContext(frames+'\n'+body+'\ngoalPreferences',{D});
const prefs=(rows,today=100)=>structuredClone(read(rows,today));
const row={market:'xau',frame:'1h',target:'xag',interval:'30m',day:100};
test('Goal preferences retain the last valid choice per source, distinct intervals and only allowed fields',()=>{
  const first={...row,frame:'4h',day:71},latest={...row,target:'xau',interval:'4h'};
  const rows=[row,first,{...latest,note:'private',extra:1},{...row,target:'xau',interval:'1h'}];
  assert.deepEqual(prefs(rows),[first,latest]);
  assert.equal(rows[2].note,'private');
});
test('Goal preferences reject expired, future, malformed and noncanonical records',()=>{
  const changes=[{day:70},{day:101},{day:99.5},{day:'99'},{market:'constructor'},{target:'unknown'},
    {market:['xau']},{frame:'1 hour'},{interval:'3h'},{target:'xau',interval:'1h'}];
  assert.deepEqual(prefs([null,...changes.map(change=>({...row,...change}))]),[]);
  assert.deepEqual(prefs(null),[]);assert.deepEqual(prefs([row],NaN),[]);
});
test('Goal preferences cap the most recent ten valid unique sources after deduplication',()=>{
  const rows=['xau','wtico','eurusd'].flatMap(market=>['1h','4h','1d','1w'].map(frame=>({...row,market,frame})));
  assert.deepEqual(prefs([...rows,rows[11],null]),rows.slice(-10));
});
