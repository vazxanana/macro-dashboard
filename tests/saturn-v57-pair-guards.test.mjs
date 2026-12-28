import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

const pair='highlight the previous two supply retests',approve='approve drawing';
async function preview(p){
 const result=await p.ask(pair);
 assert.equal(result.ok,true,result.text);
 assert.match(result.text,/approve drawing/i);
 assert.equal(p.layers.length,0);
}
for(const [event,change] of [
 ['expiry',p=>p.setNow(31000)],
 ['revision to only the older retest',p=>p.bars[182].high++],
 ['revision to only the newer retest',p=>p.bars[194].high++],
 ['revision to the older window before the newer one begins',p=>p.bars[140].low--],
 ['panel switch',p=>p.state.activeChart++],
 ['replay',p=>p.cx.replay=()=>true]
])test('no partial historical pair after '+event,async()=>{
 const p=historyPage();
 await preview(p);
 change(p);
 const result=await p.ask(approve);
 assert.equal(result.ok,false,result.text);
 assert.equal(p.layers.length,0);
 assert.equal((await p.ask(approve)).ok,false);
 assert.equal(p.layers.length,0);
});
for(const size of [55,56])test('a pair cannot be approved with '+(size-55)+' earlier supply retests',async()=>{
 const p=historyPage();
 p.bars.splice(0,p.bars.length-size);
 const matches=(await p.expected()).filter(x=>x.side==='supply');
 assert.equal(matches.length,size-55);
 const result=await p.ask(pair);
 assert.equal(result.ok,false,result.text);
 assert.equal((await p.ask(approve)).ok,false);
 assert.equal(p.layers.length,0);
});
test('a duplicate historical pair never adds a second overlay',async()=>{
 const p=historyPage();
 await preview(p);
 assert.equal((await p.ask(approve)).ok,true);
 assert.equal(p.layers.length,1);
 const first=p.layers[0];
 const repeat=await p.ask(pair);
 const result=await p.ask(approve);
 assert.equal(result.ok,false,repeat.text+' '+result.text);
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],first);
 assert.equal((await p.ask('undo Saturn drawing')).ok,true);
 assert.equal(p.layers.length,0);
});
