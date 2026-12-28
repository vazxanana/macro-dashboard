import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

const select='show the previous supply retest';
const preview='highlight the selected historical retest';
const approve='approve drawing';
async function selected(){
 const p=historyPage();
 assert.match((await p.ask(select)).text,/supply retest 5 completed/i);
 return p;
}
async function stage(p){
 const result=await p.ask(preview);
 assert.equal(result.ok,true,result.text);
 assert.match(result.text,/approve drawing/i);
 assert.equal(p.layers.length,0);
}
for(const [event,change] of [
 ['timeout',p=>p.setNow(31000)],
 ['backward clock',p=>p.setNow(999)],
 ['selected wick correction',p=>p.bars[194].high++],
 ['earlier candle revision',p=>p.bars[81].high++],
 ['latest close revision',p=>p.bars[199].high++],
 ['new close',p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600})],
 ['panel switch',p=>p.state.activeChart++],
 ['market switch',p=>p.state.market='xag'],
 ['frame switch',p=>p.state.frame='4h'],
 ['layout switch',p=>p.state.layout=2],
 ['replacement chart',p=>p.env.drawingChart=()=>({...p.cx})],
 ['unready chart',p=>p.state.ready=false],
 ['replay',p=>p.cx.replay=()=>true],
 ['older retest',async p=>assert.match((await p.ask('older retest')).text,/17 completed/)],
 ['another selection',async p=>assert.match((await p.ask('show the previous demand retest')).text,/14 completed/)],
 ['leaving history',async p=>assert.equal((await p.ask('back to current setup')).ok,true)]
])test('historical overlay approval rejects '+event,async()=>{
 const p=await selected();
 await stage(p);
 await change(p);
 const result=await p.ask(approve);
 assert.equal(result.ok,false,result.text);
 assert.equal(p.layers.length,0);
});
test('ambiguous marking and direct approval do not draw from history',async()=>{
 const p=await selected();
 assert.equal((await p.ask('mark it')).ok,false);
 assert.equal((await p.ask(approve)).ok,false);
 assert.equal(p.layers.length,0);
});
test('a live tick leaves the historical candle unchanged and approval is single use',async()=>{
 const p=await selected();
 await stage(p);
 p.bars.at(-1).high=50;
 p.setNow(30999);
 const result=await p.ask(approve);
 assert.equal(result.ok,true,result.text);
 assert.equal(p.layers.length,1);
 assert.equal((await p.ask(approve)).ok,false);
 assert.equal(p.layers.length,1);
});
