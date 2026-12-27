import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {readingGapSummary}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const item={t:'ema',n:20,text:'private note'},coverage={matched:[item,{t:'sma',n:30}],unseen:[item],other:[]};
const groups={together:[4],mixed:[4,7],exclusive:[8]};
test('Reading gaps distinguish co-occurrence among mentioned settings from complete coverage',()=>{
 const text=readingGapSummary(coverage,groups);
 assert.match(text,/both mentioned chart periods appear together in 1 passage/i);
 assert.match(text,/1 compared moving average remains unmentioned.*2 mixed passages and 1 exclusive passage/i);
 assert.doesNotMatch(text,/private|\bema\b|\bsma\b|20|30|recommend|should|every compared/i);
});
test('Reading gaps distinguish coverage spread across passages from one joint passage',()=>{
 const text=readingGapSummary({...coverage,unseen:[]},{together:[],mixed:[],exclusive:[1,2]});
 assert.match(text,/spread across passages.*no passage contains them all.*every compared moving average is mentioned/i);
 assert.match(text,/0 mixed passages and 2 exclusive passages/i);
});
test('Reading gaps avoid implying co-occurrence for one or zero matches',()=>{
 const one=readingGapSummary({...coverage,matched:[item]},groups);
 assert.match(one,/one chart period appears/i);assert.doesNotMatch(one,/together|spread/i);
 const none=readingGapSummary({...coverage,matched:[]},{together:[],mixed:[],exclusive:[]});
 assert.match(none,/no chart periods appear.*1 compared moving average remains unmentioned/i);
 assert.doesNotMatch(none,/together|spread|every compared/i);
});
