import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

test('sample, metric and overlap corrections restore spoken and displayed answers',async()=>{
 const p=historyPage();
 const state=async q=>{
  const r=await p.ask(q);
  assert.equal(r.ok,true,r.text);
  return [r.text,tasks.dueSpeechLead(r,r.text)];
 };
 const replies=[];
 for(const q of ['compare both retests','how often did price close lower','exclude overlaps','just supply','I meant the last fifty bars','no, I meant after one candle']){
  replies.push(await state(q));
 }
 assert.match(replies.at(-1)[1],/Supply.*lower.*Overlaps excluded/);
 assert.match((await p.ask('what are we comparing')).text,/50 completed.*supply.*1 candle\. Overlaps excluded/);
 for(let i=replies.length-2;i>=0;i--)assert.deepEqual(await state('undo that change'),replies[i]);
 for(let i=1;i<replies.length;i++)assert.deepEqual(await state('redo that change'),replies[i]);
 assert.deepEqual(p.layers,[]);
});
test('same sample keeps redo, a different correction replaces it',async()=>{
 const p=historyPage();
 await p.ask('compare both retests');
 await p.ask('use the last twenty bars');
 await p.ask('and after one bar');
 await p.ask('undo that change');
 await p.ask('use the last 20 candles');
 assert.match((await p.ask('redo that change')).text,/After 1 candle/);
 await p.ask('undo that change');
 await p.ask('and after two candles');
 assert.equal((await p.ask('redo that change')).ok,false);
});
test('selected historical candle survives resizing and rejects a range that excludes it',async()=>{
 const p=historyPage();
 await p.ask('count retests');
 const older=await p.ask('older retest');
 assert.match(older.text,/5 completed candles ago/);
 assert.ok((await p.ask('I meant the last twenty bars')).text.startsWith(older.text));
 assert.equal((await p.ask('use the last three bars')).ok,false);
 assert.match((await p.ask('why did it qualify')).text,/Supply/);
 await p.ask('what happened next');
 assert.match((await p.ask('use the last fifty bars')).text,/supply retest close/);
});
test('keep eight edits and clear them when starting a new question',async()=>{
 const p=historyPage();
 await p.ask('compare both retests');
 for(let i=10;i<20;i++)await p.ask('use the last '+i+' bars');
 for(let i=18;i>=11;i--)assert.match((await p.ask('undo that change')).text,new RegExp('Checked '+i+' '));
 assert.equal((await p.ask('undo that change')).ok,false);
 await p.ask('count demand retests');
 assert.equal((await p.ask('redo that change')).ok,false);
});
