import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import P from '../assets/saturn-planner.js';

const fixture=readFileSync(new URL('./saturn-v131-conversation.test.mjs',import.meta.url),'utf8');
const page=Function('P','assert',fixture.slice(fixture.indexOf('const H='),fixture.indexOf('const full='))+'\nreturn page;')(P,assert);
const box='draw a box from 2010 to 2000';
test('an unspecified edge holds approval until a single edge is selected',async()=>{
  const p=page();
  await p.ok(box);
  assert.match((await p.say('move it to 2005')).text,/Which edge.*2005/);
  assert.match((await p.say('approve')).text,/paused/);
  assert.equal(P.ownsReview('preview option two',p.env),true);
  assert.match(await p.ok('preview option two'),/Bottom 2000 → 2005/);
  await p.say('approve');
  assert.deepEqual(p.log,[]);
  await p.ok('the lower edge');
  await p.ok('approve');
  const {p1,p2}=JSON.parse(p.drawn.xau[0]);
  assert.deepEqual([p1,p2],[2010,2005]);
});

test('conflicting edits name alternatives and preserve undo on a repeated choice',async()=>{
  const p=page();
  await p.ok(box);
  await p.ok('set top to 2020');
  assert.match((await p.say('set top to 2020 and upper to 2030')).text,/two prices/);
  assert.equal((await p.say('top')).ok,false);
  assert.match(await p.ok('option one'),/Already/);
  await p.ok('undo');
  await p.ok('approve');
  assert.equal(JSON.parse(p.drawn.xau[0]).p1,2010);
});

test('both bounds move together, including beyond the previous range',async()=>{
  const p=page();
  await p.ok('draw lines at 2000 and 2010');
  assert.match(await p.ok('what if I set bottom to 2020 and top to 2030?'),/Line spacing stays at 10/);
  await p.ok('set bottom to 2020 and top to 2030');
  assert.match(await p.ok('what would undo restore?'),/Top 2030 → 2010.*Bottom 2020 → 2000/);
  await p.ok('approve');
  assert.deepEqual(p.drawn.xau.map(x=>JSON.parse(x).price),[2020,2030]);
});

test('crossed edges require an explicit swap and stale choices do not apply',async()=>{
  const p=page();
  await p.ok(box);
  assert.match((await p.say('change top to 1995 and bottom to 2015')).text,/swap/);
  await p.say('approve');
  assert.match(await p.ok('swap prices?'),/Preview unchanged/);
  p.panels[1].frame='15m';
  assert.equal((await p.say('swap prices')).ok,false);
  assert.deepEqual(p.log,[]);
});

test('duplicate lines, hypothetical alternatives and discarding an edit',async()=>{
  const p=page();
  assert.match((await p.say('draw lines at 2005 and 2005')).text,/one line/);
  await p.ok(box);
  assert.match(await p.ok('set the top to 2020 or 2030?'),/No selection started/);
  await p.say('set the top to 2020 or 2030');
  await p.ok('keep current prices');
  await p.ok('approve');
  assert.equal(JSON.parse(p.drawn.xau[0]).p1,2010);
});
