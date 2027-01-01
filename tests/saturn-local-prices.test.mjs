import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import planner from '../assets/saturn-planner.js';

const fixture=readFileSync(new URL('./saturn-v131-conversation.test.mjs',import.meta.url),'utf8');
const page=Function('P','assert',fixture.slice(fixture.indexOf('const H='),fixture.indexOf('const full='))+'\nreturn page;')(planner,assert);
const note='draw a note saying watch at 2000',pair='draw two lines at 2000 and 2010';
for(const [request,edit,expected] of [
 ['draw a ray at 2000','move the ray to 2025',[['hr',2025]]],
 ['draw a line at 2000','move the line to 2025',[['h',2025]]],
 [note,'move the note to 2025',[['x',2025,'watch']]],
 [note,'change the text to wait for confirmation',[['x',2000,'wait for confirmation']]],
 [pair,'change the upper line to 2025',[['h',2000],['h',2025]]],
 ['draw two lines at 2010 and 2000','change the upper line to 2025',[['h',2000],['h',2025]]]
]){
 test(request+' then '+edit+' writes only the approved revision',async()=>{
  const p=page();await p.ok(request);
  const preview=await p.ok(edit);
  assert.match(preview,edit.includes('text')?/wait for confirmation/:/2025/);
  assert.equal(p.log.length,0);
  await p.ok('approve');
  assert.equal(p.log.length,1);
  const shapes=p.drawn.xau.map(s=>JSON.parse(s)).map(d=>d.type==='x'?[d.type,d.p1,d.text]:[d.type,d.price??d.p1]);
  assert.deepEqual(shapes.sort((a,b)=>a[1]-b[1]),expected);
 });
}
for(const edit of ['change the upper line to 1990','change the upper line to 2000','change the lower line to 2025']){
 test(edit+' retires both the old preview and invalid revision',async()=>{
  const p=page();await p.ok(pair);assert.ok((await p.say(edit))?.text);
  await p.say('approve');assert.equal(p.log.length,0);
 });
}
for(const before of [true,false]){
 test('switching panels '+(before?'before':'after')+' a note revision invalidates approval',async()=>{
  const p=page();await p.ok(note);
  const switchPanel=()=>{p.panels[2]={...p.panels[1]};p.st.activeChart=2;};
  if(before)switchPanel();
  const r=await p.say('move the note to 2025');assert.ok(r?.text);
  if(!before){assert.equal(r.ok,true);switchPanel();}
  await p.say('approve');p.st.activeChart=1;await p.say('approve');
  assert.equal(p.log.length,0);
 });
}
test('undo restores earlier note revisions without drawing',async()=>{
 const p=page();await p.ok(note);
 await p.ok('move the note to 2025');
 await p.ok('change the text to Recheck after close');
 assert.match(await p.ok('undo last change'),/watch.*2025/);
 assert.match(await p.ok('undo'),/watch.*2000/);
 assert.equal(p.log.length,0);
 await p.ok('approve');
 const shape=JSON.parse(p.drawn.xau[0]);
 assert.deepEqual([shape.p1,shape.text],[2000,'watch']);
});
test('previous versions cannot migrate between charts',async()=>{
 const p=page();await p.ok(note);await p.ok('move the note to 2025');
 p.st.activeChart=2;await p.say('undo');p.st.activeChart=1;await p.say('approve');
 assert.equal(p.log.length,0);
});
