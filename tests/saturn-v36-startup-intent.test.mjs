import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {startupIntent}=createRequire(import.meta.url)('../assets/companion-live.js');
test('Voice startup commands distinguish adaptation, fixed behavior and explanation',()=>{
 assert.equal(startupIntent('adapt voice startup'),'adaptStartup');
 assert.equal(startupIntent('stop adapting voice startup'),'fixedStartup');
 assert.equal(startupIntent('explain voice startup'),'explainStartup');
});
test('Voice startup commands normalize speech punctuation and casing',()=>{
 assert.equal(startupIntent('  Adapt  voice startup. '),'adaptStartup');
 assert.equal(startupIntent('STOP ADAPTING VOICE STARTUP!'),'fixedStartup');
 assert.equal(startupIntent('Explain voice startup?'),'explainStartup');
});
test('Voice startup requests reject unrelated, negated and mixed commands',()=>{
 for(const text of [null,{},123,'','adapt voice','stop adapting','explain voice startup and adapt voice startup',
  'adapt voice startup now','do not adapt voice startup','stop adapting voice startup and exit'])
  assert.equal(startupIntent(text),null);
});
