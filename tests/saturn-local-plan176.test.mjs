import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import P from '../assets/saturn-planner.js';

const fixture=readFileSync(new URL('./saturn-v131-conversation.test.mjs',import.meta.url),'utf8');
const page=Function('P','assert',fixture.slice(fixture.indexOf('const H='),fixture.indexOf('const full='))+'\nreturn page;')(P,assert);
const box='draw a box from 2010 to 2000';

test('box impact distinguishes last edit, original and hypothetical undo',async()=>{
  const p=page();
  await p.ok(box);
  await p.ok('change the top to 2020');
  await p.ok('change the bottom to 1990');
  assert.match(await p.ok('what changed in the box?'),/Top stays at 2020.*Bottom 2000 → 1990.*Height 20 → 30/);
  assert.match(await p.ok('compare this with the original'),/Top 2010 → 2020.*Height 10 → 30.*Midpoint stays at 2005/);
  assert.match(await p.ok('what would undo restore?'),/Bottom 1990 → 2000/);
  await p.ok('undo');
  assert.match(await p.ok('what changed?'),/Top 2010 → 2020/);
  assert.deepEqual(p.log,[]);
});

test('scenarios do not become the approved drawing',async()=>{
  const p=page();
  await p.ok(box);
  for(const q of ['what if I change the top to 2020.25?', 'move the top to 2020.25?']){
    assert.equal(P.ownsReview(q,p.env),true);
    assert.match(await p.ok(q),/up 10.25.*Midpoint 2005 → 2010.125/);
  }
  assert.match((await p.say('preview move the bottom to 2050')).text,/above the bottom.*unchanged/);
  assert.match((await p.say('what if I move the top to 99999')).text,/far from.*unchanged/);
  assert.match((await p.say('preview undo')).text,/no earlier edit/);
  await p.ok('approve');
  const {p1,p2}=JSON.parse(p.drawn.xau[0]);
  assert.deepEqual([p1,p2],[2010,2000]);
});

test('first price survives a bounded undo stack and a changed chart stops review',async()=>{
  const p=page();await p.ok('draw a ray at 2000');
  for(let i=1;i<=11;i++)await p.ok('move the ray to '+(2000+i));
  assert.match(await p.ok('what changed since the first preview?'),/Ray 2000 → 2011/);
  p.panels[1].frame='15m';
  assert.match((await p.say('what changed?')).text,/chart or its closed candles changed/);
  assert.deepEqual(p.log,[]);
});

test('line spacing and note text previews use the right units and letter case',async()=>{
  const p=page();await p.ok('draw lines at 2000 and 2005');
  assert.match(await p.ok('preview move the bottom to 1995'),/Line spacing 5 → 10/);
  await p.ok('cancel');
  await p.ok('draw a note watch at 2000');
  assert.match(await p.ok('what if I change the text to Review NY?'),/Note price stays at 2000.*Review NY/);
  assert.deepEqual(p.log,[]);
});

test('box step previews count partial and disjoint windows',async()=>{
  const p=page();
  await P.propose(p.env,{items:[{kind:'ma',type:'ema',n:10},{kind:'range',n:20}]});
  assert.match(await p.ok('preview shift the box in step two back by five candles'),/15 shared, 5 removed, 5 added/);
  assert.match(await p.ok('preview shift the box in step two back by 20 candles'),/no overlap, 20 removed, 20 added/);
  assert.deepEqual(p.log,[]);
});
