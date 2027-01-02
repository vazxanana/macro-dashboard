import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const fn=name=>vm.runInNewContext('('+source.match(new RegExp('^ function '+name+'\\([\\s\\S]*?^ \\}','m'))[0]+')');
const request=fn('setupWatchRequest'),named=fn('namedSetupWatch'),changes=fn('setupWatchChanges');
test('setup watches use an explicit file or the displayed list and never accept trailing orders',()=>{
 assert.equal(request('Watch these setups'),'start');
 assert.equal(request('monitor all setups on every candle close'),'start');
 assert.equal(request('Stop watching these setups'),'stop');
 assert.equal(named('Could you monitor strategies in London 2.docx?'),'London 2.docx');
 assert.equal(named('Watch setups in Rules.xlsx on each candle close'),'Rules.xlsx');
 for(const q of ['Scan these setups','Watch setups in X.pdf then buy','watch these setups and draw','Watch setups in X.exe','watch setups in Gold']){
  assert.equal(request(q),null);
  assert.equal(named(q),null);
 }
});
test('changes separate new and ended matches from unverifiable data',()=>{
 const rows=(...keys)=>keys.map(status=>({status}));
 const before=rows('match','miss','match','match','miss','miss');
 assert.equal(changes(null,before),null);
 assert.equal(changes(before,[]),null);
 const moved=changes(before,rows('miss','match','match','unknown','conflict','miss'));
 assert.deepEqual([...moved.matches],[1]);
 assert.deepEqual([...moved.ended],[0]);
 assert.deepEqual([...moved.unknown],[3,4]);
 assert.equal(changes(before,before).matches.length,0);
});
