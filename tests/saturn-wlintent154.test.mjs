import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
const parse=tasks.chartListsIntent;
test('watchlist inventory and selected list management preserve literal names',()=>{
  for(const [q,want] of [
    ['list my watchlists',{action:'list'}],
    ['show my watchlist markets',{action:'list'}],
    ["What's in my current watch list?",{action:'list'}],
    ['Saturn, please create a new watchlist called London Open.',{action:'create',name:'London Open'}],
    ['create watchlist London Open',{action:'create',name:'London Open'}],
    ['new watch list São Paulo',{action:'create',name:'São Paulo'}],
    ['rename current watchlist to NY',{action:'rename',name:'NY'}],
    ['copy watchlist as Nasdaq',{action:'copy',name:'Nasdaq'}],
    ['duplicate this watchlist to “Gold & FX”',{action:'copy',name:'Gold & FX'}],
    ['switch to watchlist 2',{action:'switch',index:1}],
    ['select watchlist #10',{action:'switch',index:9}],
    ['open watchlist London Open',{action:'switch',name:'London Open'}],
    ['open watchlist named 2',{action:'switch',name:'2'}],
    ['open watchlist "2"',{action:'switch',name:'2'}],
    ['delete current watchlist',{action:'delete'}],
    ['delete this watch list',{action:'delete'}]
  ])assert.deepEqual(parse(q),want,q);
});
test('watchlist sorts match native directions and row numbers are one based',()=>{
  for(const [q,sort] of [
    ['sort watchlist A-Z','az'],['sort my watchlist alphabetically','az'],
    ['sort watchlist Z to A','za'],['sort watchlist by gainers','up'],
    ['sort watchlist by daily change descending','up'],['sort watchlist losers first','dn'],
    ['sort watchlist by change ascending','dn'],['reset watchlist sorting','manual']
  ])assert.deepEqual(parse(q),{action:'sort',sort},q);
  assert.deepEqual(parse('move watchlist row 2 to top'),{action:'move',from:2,to:'top'});
  assert.deepEqual(parse('move watchlist row 40 to the bottom'),{action:'move',from:40,to:'bottom'});
  assert.deepEqual(parse('move my watchlist row 4 to row 3'),{action:'move',from:4,to:3});
});
test('ambiguous changes, other controls and multi-step requests stay outside the list editor',()=>{
  for(const q of [null,{},'open watchlist','show my watchlist','hide watchlist','add Gold to watchlist',
    'remove NQ from watchlist','delete watchlist','delete my watchlist','delete watchlist 2',
    'delete current watchlist and buy','create watchlist NY then buy','create watchlist NY draw RSI',
    'rename watchlist to NYC; sell','open watchlist NY and open trade panel','new watchlist Test\ncancel',
    'create watchlist "NY" and buy','new watchlist named','create watchlist '+'a'.repeat(25),
    'switch to watchlist 0','select watchlist 11','open watchlist #0','open watchlist 01',
    'move watchlist row 0 to top','move watchlist row 41 to bottom','move watchlist row 2 to 50',
    'sort watchlist by price','sort watchlist by gainers then delete current watchlist'
  ])assert.equal(parse(q),null,String(q));
});
