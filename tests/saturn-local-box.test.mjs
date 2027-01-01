import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import planner from '../assets/saturn-planner.js';

// Reuse the synthetic chart, clock and desk without registering the v131 tests again.
const fixture=readFileSync(new URL('./saturn-v131-conversation.test.mjs',import.meta.url),'utf8');
const page=Function('P','assert',fixture.slice(fixture.indexOf('const H='),fixture.indexOf('const full='))+'\nreturn page;')(planner,assert);
const request='draw a box from 2000 to 2010';

for(const [edge,value,top,bottom] of [['top',2020,2020,2000],['bottom',1990,2010,1990]]){
 test('change the '+edge+' updates only the requested edge before approval',async()=>{
  const p=page();await p.ok(request);
  const preview=await p.ok('change the '+edge+' to '+value);
  assert.ok(preview.includes(String(value)));
  assert.equal(p.log.length,0);
  await p.ok('approve');
  assert.equal(p.drawn.xau.length,1);
  const shape=JSON.parse(p.drawn.xau[0]);
  assert.deepEqual([shape.type,shape.p1,shape.p2],['r',top,bottom]);
 });
}
for(const edit of ['change the top to 1990','change the bottom to 2020']){
 test(edit+' invalidates approval of the original box',async()=>{
  const p=page();await p.ok(request);
  const reply=await p.say(edit);
  assert.ok(reply?.text);
  await p.say('approve');
  assert.equal(p.log.length,0);
  assert.deepEqual(p.drawn,{});
 });
}
test('a price provenance question explains the user-supplied levels without drawing',async()=>{
 const p=page();await p.ok(request);
 const answer=await p.ok('where did those prices come from?');
 assert.match(answer,/\byour (?:own )?(?:prices|levels|numbers|request|message|box)|\byou (?:gave|provided|specified|supplied|chose|asked|entered|typed|named|set|told)|\bfrom you\b/i);
 assert.equal(p.log.length,0);
});
test('a chart change prevents reusing the box or its approval',async()=>{
 const p=page();await p.ok(request);
 p.panels[1].frame='15m';
 await p.say('change the top to 2020');
 await p.say('approve');
 assert.equal(p.log.length,0);
});
test('chained edits keep both revised bounds and require separate approval',async()=>{
 const p=page();await p.ok('draw a box from 2010 to 2000');
 await p.ok('change the top to $2,020.50');
 await p.ok('move the lower edge to 1990');
 assert.equal(p.log.length,0);
 await p.ok('approve');
 const shape=JSON.parse(p.drawn.xau[0]);
 assert.deepEqual([shape.p1,shape.p2],[2020.5,1990]);
});
