import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const functions=['suggestGroupContext','learnedGroupPriority'].map(name=>source.match(new RegExp('function '+name+'\\([^)]*\\)\\{[\\s\\S]*?\\n  \\}'))[0]);
const suggest=runInNewContext(functions.join('\n')+'\nsuggestGroupContext');
const now=2000000;
const votes=(size,limit,count,priority='edits',market='gold',frame='1h',at=now)=>Array.from({length:count},()=>({context:JSON.stringify([market,frame,size,limit]),priority,at}));
const read=(events,available=4)=>structuredClone(suggest(events,{market:'gold',frame:'1h'},available,now));
test('Group suggestions rank by votes first, then proportion',()=>{
  const events=[...votes(2,1,2),...votes(3,4,3,'goals'),...votes(3,4,2)];
  assert.deepEqual(read(events),{size:3,limit:4,priority:'goals',count:3,total:5});
  assert.deepEqual(read([...events,...votes(4,8,3)]),{size:4,limit:8,priority:'edits',count:3,total:3});
});
test('Tied contexts suppress suggestions unless a stronger available choice wins',()=>{
  const events=[...votes(2,2,2),...votes(2,3,2),...votes(3,1,3)];
  assert.equal(read(events,2),null);
  assert.deepEqual(read(events,3),{size:3,limit:1,priority:'edits',count:3,total:3});
});
test('Only recent compatible source, size and limit combinations qualify',()=>{
  assert.equal(read([...votes(5,1,3),...votes(1,2,3),...votes(3,9,3),...votes(3,0,3),
    ...votes(2,3,2,'goals','silver'),...votes(2,3,2,'goals','gold','30m'),
    ...votes(2,3,2,'goals','gold','1h',0),...votes(2,3,1)]),null);
});
