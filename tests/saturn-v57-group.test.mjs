import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
for(const size of [2,3,4,5])test('mixed historical group of '+size,async()=>{
 const p=historyPage();
 const hits=(await p.expected(101)).filter(r=>r.index<199).slice(-size);
 const preview=await p.ask('highlight the previous '+size+' retests');
 assert.equal(preview.ok,true,preview.text);
 assert.match(preview.text,new RegExp((hits.at(-1).index-hits[0].index)+' candles apart'));
 assert.equal(p.layers.length,0);
 const receipt=await p.ask('approve drawing');
 assert.match(tasks.dueSpeechLead(receipt,receipt.text),new RegExp(size+' historical retests'));
 assert.equal(p.layers.length,1);
 p.paint();
 assert.deepEqual(p.ops.filter(x=>x[0]==='rect').map(x=>[x[1]+x[3],x[2]]),hits.map(h=>[h.index,h.side==='supply'?85:92]));
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,0);
});
test('use current selection and next older within the filter',async()=>{
 const p=historyPage();
 await p.ask('show the previous supply retest');
 await p.ask('older retest');
 const preview=await p.ask('highlight the selected retest and the next older one');
 assert.equal(preview.ok,true,preview.text);
 await p.ask('approve drawing');
 p.paint();
 assert.deepEqual(p.ops.filter(x=>x[0]==='rect').map(x=>x[1]+x[3]),[174,182]);
});
test('reject excessive group without leaving a preview',async()=>{
 const p=historyPage();
 assert.equal((await p.ask('highlight the previous six supply retests')).ok,false);
 assert.equal((await p.ask('approve drawing')).ok,false);
});
