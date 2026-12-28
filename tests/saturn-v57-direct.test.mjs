import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';
for(const side of ['supply','demand'])test('direct '+side+' selection and inspection after approval',async()=>{
 const p=historyPage();
 const preview=await p.ask('highlight the previous '+side+' retest');
 assert.match(preview.text,new RegExp('Historical '+side+'.*approve drawing'));
 assert.equal(p.layers.length,0);
 assert.equal((await p.ask('approve drawing')).ok,true);
 assert.match((await p.ask('why did it qualify')).text,new RegExp(side,'i'));
 assert.equal(p.layers.length,1);
});
test('no match cannot fall back to the current setup',async()=>{
 const p=historyPage();p.bars.splice(0,149);
 assert.equal((await p.ask('mark the previous supply retest')).ok,false);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('preview retains the original deadline',async()=>{
 const p=historyPage();await p.ask('show the previous supply retest');p.setNow(29000);
 assert.match((await p.ask('highlight the selected historical retest')).text,/within 2 seconds/);
 p.setNow(31000);
 assert.equal((await p.ask('approve drawing')).ok,false);
});
