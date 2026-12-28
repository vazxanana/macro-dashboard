import {test} from 'node:test';
import assert from 'node:assert/strict';
import {marked,review} from './helpers/markedZones.mjs';
test('approval candle cannot claim a pre-existing high or low as a later visit',async()=>{
 const p=await marked(false,{high:13,low:7});
 p.add(10,13,7);
 const a=await p.ask(review);
 assert.match(a.text,/supply.*visits 0.*\ndemand.*visits 0/);
 assert.match((await p.ask('which zone was touched first')).text,/No completed touch/);
 p.add(10,13,7);
 assert.match((await p.ask('refresh zone review')).text,/supply.*visits 1.*\ndemand.*visits 1/);
});
test('a later extension of the approval candle into one zone counts only that side',async()=>{
 const p=await marked(false,{high:13,low:7});
 p.add(10,14,7);
 await p.ask(review);
 assert.match((await p.ask('which zone was touched first')).text,/supply first/);
});
test('an approval candle close inside a zone is observable even if its extreme was already reached',async()=>{
 const p=await marked(false,{high:13,low:7});
 p.add(8,13,7);
 await p.ask(review);
 assert.match((await p.ask('which zone was touched first')).text,/demand first/);
});
test('a closing break remains reportable without treating a pre-existing wick as a new contact',async()=>{
 const p=await marked(false,{high:13,low:7});
 p.add(16,17,7);
 await p.ask(review);
 assert.match((await p.ask('which zone broke first')).text,/supply first/);
 assert.match((await p.ask('and demand')).text,/visits 0/);
});
