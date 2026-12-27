import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeRouteLessons}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Route lessons distinguish past budget and tolerance requirements from current guidance',()=>{
 const lessons=[{issue:'budget',count:2,value:1},{issue:'tolerance',count:3,value:7.5}];
 const before=structuredClone(lessons),reply=describeRouteLessons(lessons);
 assert.match(reply,/budget fell short 2 times.*highest observed requirement was 1 addition\..*survey the route/i);
 assert.match(reply,/tolerance was too narrow 3 times.*highest observed requirement was 7\.5 percent.*check the current spacing/i);
 assert.deepEqual(lessons,before);
});
test('Route lessons recommend checking changed and incomplete charts without blame or raw data',()=>{
 const reply=describeRouteLessons([{issue:'drift',count:4,value:'private'},{issue:'partial',count:2,value:'private'}]);
 assert.match(reply,/settings changed.*4 times.*survey again/i);
 assert.match(reply,/only some additions appeared 2 times.*visible before retrying missing ones/i);
 assert.doesNotMatch(reply,/private|you changed|your mistake/i);
});
test('Route lessons do not call a single incident a repeated issue',()=>{
 assert.equal(describeRouteLessons([]),'No repeated route issues recorded.');
 assert.equal(describeRouteLessons([{issue:'budget',count:1,value:2}]),describeRouteLessons([]));
});
