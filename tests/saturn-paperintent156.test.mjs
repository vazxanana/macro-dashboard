import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const parse=tasks.chartPaperIntent;

test('paper status, panel and history stay separate from simulator actions',()=>{
  for(const [action,examples] of Object.entries({
    status:['show paper account','paper trading status','check my paper balance','show my paper draft','list paper pending orders','show paper positions?'],
    open:['open paper trading','show the paper panel'],
    hide:['hide paper trading','hide the paper trading panel'],
    history:['paper trade history','show paper closed trades','review my paper history'],
    csv:['export paper trades as CSV','download my paper trade history to a CSV file']
  }))for(const q of examples)assert.deepEqual(parse(q),{action},q);
});

test('an explicit side always prepares a draft, including price and optional target',()=>{
  assert.deepEqual(parse('paper buy'),{action:'draft',side:'buy'});
  assert.deepEqual(parse('place a paper sell order'),{action:'draft',side:'sell'});
  assert.deepEqual(parse('Saturn, please paper buy at 99 stop 95 target 110.'),{action:'draft',side:'buy',at:99,stop:95,target:110});
  assert.deepEqual(parse('prepare paper sell entry 1.11 sl 1.112 tp 1.105'),{action:'draft',side:'sell',at:1.11,stop:1.112,target:1.105});
  assert.deepEqual(parse('paper sell target none stop loss at 250'),{action:'draft',side:'sell',target:null,stop:250});
});

test('only explicit placement of an existing paper draft returns place',()=>{
  for(const q of ['place paper order','confirm paper draft','submit my paper order'])assert.deepEqual(parse(q),{action:'place'});
  for(const q of ['cancel paper draft','discard the paper draft'])assert.deepEqual(parse(q),{action:'discard'});
});

test('pending order and position management require a positive explicit ticket',()=>{
  for(const [q,action] of [
    ['cancel paper order #1','cancel'],['cancel my paper pending order 1','cancel'],
    ['close paper position #1','close'],['close half of the paper trade 1','half'],
    ['move paper position #1 stop to break even','be'],['set paper trade 1 to breakeven','be']
  ])assert.deepEqual(parse(q),{action,id:1},q);
  assert.deepEqual(parse('set paper position #2 stop to 95'),{action:'stop',id:2,value:95});
  assert.deepEqual(parse('move paper trade #3 take profit to 100.25'),{action:'target',id:3,value:100.25});
  assert.deepEqual(parse('clear paper position #4 target'),{action:'target',id:4,value:null});
});

test('ambiguous, malformed, chained or cross-account paper actions never execute',()=>{
  for(const q of ['paper buy NQ','paper sell at 0','paper buy at at 10','paper buy stop 5 sl 10',
    'paper sell stop -1','paper buy 10 lots','paper buy target 1e3','paper buy at 2,000','paper buy at 1.5.6',
    'paper buy then submit','confirm paper draft?','place paper order and buy live','place paper order\nsell',
    'place paper order #3','place paper order '+ 'a'.repeat(200),'reset paper account','cancel paper order',
    'cancel all paper orders','close paper position #0','close paper position #1 or #2','close paper trade 2.1',
    'close last paper trade','clear paper position 7 stop','set paper trade 4 target to 0','set paper trade 1 stop to NaN',
    'cancel paper position 2','cancel paper order 9007199254740993','buy on paper account'])
    assert.deepEqual(parse(q),{action:'invalid'},q);
});

test('unrelated demo, study, workspace and research conversations pass through',()=>{
  for(const q of [null,42,'show demo account','cancel order 1','buy','place order','confirm draft',
    'what is paper trading?','how do I cancel a paper order?','open paper research','show the paper research',
    'open watchlist Paper','set watchlist row 1 note to paper buy','download candles as CSV'])
    assert.equal(parse(q),null,String(q));
});
