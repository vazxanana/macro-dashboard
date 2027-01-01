import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const parse=tasks.chartListsIntent;

test('row commands address one visible market and specify the chart destination',()=>{
  for(const [q,action,from] of [
    ['inspect watchlist row 1','inspect',1],
    ['show watchlist row 1 note','inspect',1],
    ['open watchlist row 2 here','here',2],
    ['open my watch list row #40 on this chart','here',40],
    ['open watchlist row 3 beside this chart','beside',3],
    ['Saturn, please open watchlist row 2 side by side.','beside',2]
  ])assert.deepEqual(parse(q),{action,from},q);
});

test('all six native colors and explicit removal respect the row number',()=>{
  for(const [i,color] of ['red','orange','yellow','green','blue','purple'].entries()){
    assert.deepEqual(parse('flag watchlist row 2 '+color),{action:'flag',from:2,color:i+1});
  }
  assert.deepEqual(parse('Clear watchlist row 2 flag.'),{action:'flag',from:2,color:0});
});

test('private notes retain case, punctuation and quoted literal phrases',()=>{
  for(const [q,note] of [
    ['set watchlist row 1 note to Wait for London','Wait for London'],
    ['set watchlist row 1 note to NQ 20,000.','NQ 20,000.'],
    ['set watchlist row 1 note to “Check price then buy”','Check price then buy'],
    ['Hey Saturn, please set my watchlist row 1 note to '+'X'.repeat(140),'X'.repeat(140)],
    ['clear watchlist row 1 note','']
  ])assert.deepEqual(parse(q),{action:'note',from:1,note},q);
});

test('malformed private notes never fall through, truncate, or execute a chain',()=>{
  for(const q of [
    'set watchlist row 1 note to','set watchlist row 0 note to abc','set watchlist row 41 note to abc',
    'set watchlist row 1 note to ""','set watchlist row 1 note to abc\nsell',
    'set watchlist row 1 note to '+'a'.repeat(141),'set watchlist row 1 note to '+'a'.repeat(1000),
    'set watchlist row 1 note to Wait then buy','set watchlist row 1 note to Wait and sell',
    'set watchlist row 1 note to "NY" and buy','clear watchlist row 1 note and buy',
    'delete watchlist row 1 note?','set note for watchlist row one to Tokyo'
  ])assert.deepEqual(parse(q),{action:'invalidNote'},q);
});

test('row operations reject uncertain targets and do not swallow named lists or other tools',()=>{
  for(const q of [
    'open watchlist row 1','open watchlist row 01 here','open watchlist row 41 here',
    'flag watchlist row 3 gold','open watchlist row 2 here then sell','flag watchlist row 1 red and blue',
    'show my watchlist','clear my note','open watchlist row 1 beside another chart'
  ])assert.equal(parse(q),null,q);
  assert.deepEqual(parse('open watchlist "Row 2"'),{action:'switch',name:'Row 2'});
  assert.deepEqual(parse('open watchlist "Notes"'),{action:'switch',name:'Notes'});
  assert.deepEqual(parse('move watchlist row 2 to top'),{action:'move',from:2,to:'top'});
});
