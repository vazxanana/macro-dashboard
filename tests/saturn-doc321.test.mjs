import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const fn=name=>vm.runInNewContext('('+source.match(new RegExp('^ function '+name+'\\([\\s\\S]*?^ \\}','m'))[0]+')');
const intent=fn('matchingSetupRequest'),pick=fn('uniqueSetupMatch'),same=fn('sameSetupSource');
test('draw requests do not include orders or trailing instructions',()=>{
 for(const q of ['Draw the matching setup','Can you run the one that matched?','Apply the only match on this chart.'])assert.ok(intent(q));
 for(const q of ['draw everything','match now','draw the matching setup and buy gold','place a trade','run the matching one then cancel'])assert.equal(intent(q),false);
});
test('exactly one matching row and all remaining checks verified',()=>{
 const choose=(...keys)=>pick(keys.map(status=>({status})));
 assert.equal(choose('match'),0);
 assert.equal(choose('miss','match','miss'),1);
 for(const list of [[],['miss'],['match','match'],['unknown','match'],['match','conflict'],['match','pending']])
  assert.equal(choose(...list),-1);
});
test('a document check is tied to its indexed text, page or row mapping, worksheet and revision',()=>{
 const doc={id:'one',text:'Setup A',revision:2,worksheet:'Rules',sheetRows:[2,9]};
 assert.equal(same(doc,structuredClone(doc)),true);
 for(const change of [{id:'two'},{text:'Setup B'},{revision:3},{worksheet:'Tokyo'},{sheetRows:[2,10]},{pageStarts:[[0,1]]}])
  assert.equal(same(doc,{...doc,...change}),false);
});
