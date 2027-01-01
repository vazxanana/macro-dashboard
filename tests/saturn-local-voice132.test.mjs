import {test} from 'node:test';
import assert from 'node:assert/strict';
import V from '../assets/saturn-voice.js';

test('zone syllables and a spelled pair are only repaired in complete chart requests',()=>{
  for(const [heard,want] of [
    ['mark the nearest sup ply zone','mark the nearest supply zone'],
    ['draw the fresh dee mand area','draw the fresh demand area'],
    ['mark ess and dee zones','mark supply and demand zones'],
    ['draw a suh ply zone and a de mand zone','draw a supply zone and a demand zone']
  ])assert.equal(V.fix(heard),want,heard);
});
test('drawing sources remain attached to their own timeframes',()=>{
  for(const [heard,want] of [
    ['mark haitch four sup ply and em fifteen dee mand','mark 4h supply and 15m demand'],
    ['draw a four-hour up trend line and a thirty minute down trend line','draw a 4h uptrend line and a 30m downtrend line'],
    ['draw the tren d line from aitch one','draw the trend line from 1h'],
    ['plot a trend lyne and the fee bo na chi re trace ment on the last swing','plot a trend line and the fibonacci retracement on the last swing']
  ])assert.equal(V.fix(heard),want,heard);
});
test('spelled-out retracements use the same exact level parser as ordinary Fibonacci requests',()=>{
  assert.equal(V.fix('draw fib oh nachi levels at thirty eight point two percent and sixty one point eight percent'),
    'draw fib levels 38.2%, 61.8%');
  assert.equal(V.fix('mark fee bo nah chee retracement from haitch four'),'mark fibonacci retracement from 4h');
});
test('incomplete, ambiguous, sensitive and unrelated phrases stay unchanged',()=>{
  for(const q of ['draw a sup ply chain diagram','mark sup ply or demand','draw a tren d line and approve',
    'draw a dee mand zone from haitch for','draw a four hour sup ply zone from em fifteen',
    'draw the sup ply zone and erase my trend line','draw a fee bo na chi retracement at thirty point percent',
    'draw sup ply and then check the invoice','draw a dee mand zone?','explain my sup ply issue',
    'draw a down trend line and buy','draw a sup ply zone on the em fourteen time frame'])
    assert.equal(V.fix(q),q,q);
});
