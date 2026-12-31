import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {coverageSpeechLead}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('largest gap uses a one-based option and never speaks labels',()=>{
  const lead=coverageSpeechLead({total:3,shared:['private'],rows:[{missing:[]},{missing:['private','private']},{missing:['private']}]});
  assert.match(lead,/Option 2 .*missing 2 of 3/);
  assert.ok(lead.length<115&&!lead.includes('private'));
});
test('ties and complete matches have distinct spoken summaries',()=>{
  assert.match(coverageSpeechLead({total:2,shared:[],rows:[{missing:['A']},{missing:['B']},{missing:[]}]}),/2 options tie .*missing 1 of 2/);
  assert.match(coverageSpeechLead({total:2,shared:['A','B'],rows:[{missing:[]}]}),/matches all 2/);
});
test('malformed reports and inconsistent counts fail closed',()=>{
  const report={total:2,shared:['A'],rows:[{missing:['B']}]};
  for(const bad of [null,{},...[{total:0},{total:2.1},{rows:[]},{shared:null},{rows:[null]},{rows:[{missing:[]}]},{rows:[{missing:['A','B']}]}].map(item=>({...report,...item}))])
    assert.equal(coverageSpeechLead(bad),null);
});
