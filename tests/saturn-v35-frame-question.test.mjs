import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {frameQuestion}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const gold={market:'xau',frame:'15m'},silver={market:'xag',frame:null},oil={market:'wtico',frame:null};
test('Frame question offers the source interval or an explicit interval only for the missing destination',()=>{
 const reply=frameQuestion([gold,silver],'1h');
 assert.match(reply,/Silver.*same timeframe.*1h.*specify an interval\?$/i);
 assert.doesNotMatch(reply,/Gold|15m/i);
});
test('Frame question preserves destination order and offers individual intervals',()=>{
 const targets=[oil,gold,silver],before=structuredClone(targets);
 const reply=frameQuestion(targets,'30m');
 assert.match(reply,/WTI oil and Silver.*same timeframe.*30m.*interval for each\?$/i);
 assert.doesNotMatch(reply,/Gold|15m/i);assert.deepEqual(targets,before);
});
test('Frame question is silent when every interval is known',()=>{
 assert.equal(frameQuestion([gold],'1h'),'');assert.equal(frameQuestion([],'4h'),'');
});
