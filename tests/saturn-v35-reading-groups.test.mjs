import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {studyReadingGroups}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const setting=(t,n,...rows)=>({t,n,rows});
test('Reading groups intersect every matched setting and distinguish alternatives within the same family',()=>{
 const matched=[setting('ema',20,11,2,3),setting('sma',50,2,11,5),setting('hma',8,11,2)];
 const other=[setting('ema',40,11,5),setting('sma',30,2,3),setting('wma',12,3)];
 assert.deepEqual(studyReadingGroups({matched,other}),{together:[2,11],mixed:[2,11],exclusive:[]});
});
test('Reading groups keep unique settings distinct from duplicated mentions and sort rows numerically',()=>{
 const matched=[setting('ema',20,10,10),setting('ema',20,10),setting('sma',50,3),setting('hma',10,3)];
 assert.deepEqual(studyReadingGroups({matched,other:[]}),{together:[],mixed:[],exclusive:[3,10]});
});
test('Reading groups suppress single-setting intersections and ignore invalid indices',()=>{
 const matched=[setting('ema',20,4,0,-1,1.5,'1'),setting('ema',20,4)];
 const other=[setting('ema',20,4),setting('sma',25,4)];
 assert.deepEqual(studyReadingGroups({matched,other}),{together:[],mixed:[],exclusive:[4]});
 assert.deepEqual(studyReadingGroups({matched:[],other}),{together:[],mixed:[],exclusive:[]});
});
