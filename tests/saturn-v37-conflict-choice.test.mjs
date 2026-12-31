import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
const D=createRequire(import.meta.url)('../assets/pet-desk.js');
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const functions=['resolveMarketConflict','requiredMarketCheck'].map(name=>source.match(new RegExp('function '+name+'\\([^)]*\\)\\{[\\s\\S]*?\\n  \\}'))[0]);
const resolve=runInNewContext(functions.join('\n')+'\nresolveMarketConflict',{D});
const request=Object.freeze({limit:3,requiredMarkets:Object.freeze(['xag','xau']),excluded:Object.freeze(['xau','xag'])});
test('Each decision resolves only the named conflict without mutating the request',()=>{
  const next=resolve(request,'xau',true);
  assert.deepEqual(structuredClone(next),{limit:3,requiredMarkets:['xag','xau'],excluded:['xag']});
  assert.notEqual(next.requiredMarkets,request.requiredMarkets);
  assert.deepEqual(structuredClone(resolve(request,'xag',false)),{limit:3,requiredMarkets:['xau'],excluded:['xau','xag']});
});
test('The last removal drops the empty field',()=>{
  const one={excluded:['xag'],requiredMarkets:['xag']};
  assert.deepEqual(structuredClone(resolve(one,'xag',true)),{requiredMarkets:['xag']});
  assert.deepEqual(structuredClone(resolve(one,'xag',false)),{excluded:['xag']});
});
test('Malformed decisions and nonconflicts cannot change a request',()=>{
  for(const args of [[null,'xag',false],[request,'xag',1],[request,'eurusd',false],[{...request,excluded:['xau']},'xag',true],
    [{...request,excluded:['xag','xag']},'xag',false],[{excluded:['gold'],requiredMarkets:['gold']},'gold',true]])
    assert.equal(resolve(...args),null);
});
