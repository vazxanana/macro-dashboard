import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {revisionSummary}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const base={targets:[{market:'xau',frame:'1h'},{market:'xag',frame:null}],reference:{families:{ema:[9,20,50],sma:[20],wma:[],hma:[]}},limit:4};
test('Revision summary names changed destinations without repeating unchanged ones',()=>{
 const next={...base,targets:[base.targets[0],{market:'xag',frame:'30m'},{market:'wtico',frame:'4h'}]};
 const text=revisionSummary(base,next);
 assert.match(text,/removed Silver .*interval pending.*added Silver 30m, WTI oil 4h/i);
 assert.doesNotMatch(text,/null|gold|limit|EMA/i);
});
test('Revision summary distinguishes excluded and restored periods across families and zero budgets',()=>{
 const next={...base,limit:0,reference:{families:{ema:[20],sma:[20,50],hma:[9],wma:[]}}};
 const before=structuredClone(base),after=structuredClone(next);
 const text=revisionSummary(base,next);
 assert.match(text,/excluded EMA 9, 50.*restored SMA 50, HMA 9.*addition limit changed from 4 to 0/i);
 assert.doesNotMatch(text,/20|gold|silver/i);
 assert.deepEqual(base,before);assert.deepEqual(next,after);
});
test('Revision summary omits instructions for identical plans',()=>{
 assert.equal(revisionSummary(base,structuredClone(base)),'No changes to destinations, periods or budget.');
});
