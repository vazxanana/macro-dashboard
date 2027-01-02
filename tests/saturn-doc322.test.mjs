import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const parse=vm.runInNewContext('(()=>{'+source.slice(source.indexOf(' function matchingSetupRequest('),source.indexOf(' function uniqueSetupMatch('))+';return scanAndDrawRequest})()');
test('explicit combined drawing requests distinguish current file and exact file names',()=>{
 for(const q of ['Scan Rules.xlsx and draw the matching setup','Check all setups in Rules.xlsx, then apply the one that matches','Can you draw the matching setup from Rules.xlsx?','Read Rules.xlsx and then plot the matching one on the chart.'])
  assert.equal(parse(q)?.query,'Rules.xlsx',q);
 for(const q of ['Check all and draw the matching one','Scan this file then apply the only match','Draw the matching setup from this document'])
  assert.equal(parse(q)?.current,true,q);
});
test('scan-only, negated, other commands and trailing orders are never combined drawing requests',()=>{
 for(const q of ['Which setups in Rules.xlsx match now?','Scan Rules.xlsx','Do not scan Rules.xlsx and draw the matching one','Scan Rules.xlsx and draw all setups','Scan Rules.xlsx and draw the matching one then buy','Check Rules.xlsx and place a trade','Draw the matching setup from Rules.xlsx and sell','Scan rules and draw the matching one','Read bad.exe and draw the matching setup'])
  assert.equal(parse(q),null,q);
});
