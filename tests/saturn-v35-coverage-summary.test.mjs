import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeStudyCoverage}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Study coverage distinguishes literal matches, absent periods and different periods by row',()=>{
 const coverage={matched:[{t:'ema',n:20,rows:[1,4]},{t:'wma',n:8,rows:[3]}],unseen:[{t:'hma',n:50}],other:[{t:'ema',n:9,rows:[2]}]};
 const before=structuredClone(coverage),text=describeStudyCoverage(coverage);
 assert.match(text,/literal mentions in these excerpts only/i);
 assert.match(text,/matching periods .*EMA 20 \(rows 1, 4\).*WMA 8 \(row 3\)/i);
 assert.match(text,/no mention in these excerpts .*HMA 50/i);
 assert.match(text,/different periods mentioned .*EMA 9 \(row 2\)/i);
 assert.doesNotMatch(text,/recommend|verified|confirmed|should/i);
 assert.deepEqual(coverage,before);
});
test('Study coverage omits empty sections and never echoes source text',()=>{
 const text=describeStudyCoverage({matched:[],unseen:[{t:'sma',n:15,text:'private text'}],other:[]});
 assert.match(text,/no mention in these excerpts .*SMA 15/i);
 assert.doesNotMatch(text,/matching periods|different periods|private text|row /i);
});
test('Empty study coverage makes a statement limited to these excerpts',()=>{
 assert.equal(describeStudyCoverage({matched:[],unseen:[],other:[]}),'No study periods found in these excerpts.');
});
