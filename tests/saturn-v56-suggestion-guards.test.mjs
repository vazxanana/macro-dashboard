import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function suggested(){
 const p=historyPage();
 for(let i=0;i<3;i++){
  p.setNow(1000+i*10000);
  const result=await p.ask('compare both retests');
  assert.equal(result.ok,true,result.text);
  if(i<2)assert.doesNotMatch(result.text,/remember this comparison/i);
  else assert.match(result.text,/remember this comparison/i);
 }
 return p;
}
async function unsaved(p){
 const result=await p.ask('show my saved comparison settings');
 assert.equal(result.ok,false,result.text);
 assert.match(result.text,/no saved comparison/i);
 assert.equal(p.layers.length,0);
}
async function rejectAcceptance(p){
 const text='yes save it';
 const plan=tasks.planContext(text,p.env)||tasks.plan(text);
 if(plan){
  const result=await tasks.run(plan,p.env);
  assert.equal(result.ok,false,result.text);
 }
 await unsaved(p);
}
test('a repeated comparison only offers to save the settings',async()=>{
 await unsaved(await suggested());
});
test('explicit consent one millisecond before expiry saves the suggested settings',async()=>{
 const p=await suggested();
 p.setNow(50999);
 p.bars.at(-1).high++;
 const result=await p.ask('yes save it');
 assert.equal(result.ok,true,result.text);
 const saved=await p.ask('show my saved comparison settings');
 assert.equal(saved.ok,true,saved.text);
 assert.match(saved.text,/100 completed candles.*both sides separately.*after 5 candles/i);
 assert.equal(p.layers.length,0);
});
for(const [event,change] of [
 ['30 seconds',p=>p.setNow(51000)],
 ['clock reversal',p=>p.setNow(20999)],
 ['market switch',p=>p.state.market='xag'],
 ['frame switch',p=>p.state.frame='30m'],
 ['layout switch',p=>p.state.layout=2],
 ['panel switch',p=>p.state.activeChart++],
 ['replacement chart',p=>p.env.drawingChart=()=>({...p.cx})],
 ['replay',p=>p.cx.replay=()=>true],
 ['unready chart',p=>p.state.ready=false],
 ['older revision',p=>p.bars[81].high++],
 ['recent revision',p=>p.bars[194].high++],
 ['new close',p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600})],
 ['another setup review',p=>p.ask('show a trade opportunity')],
 ['unrelated task',p=>p.ask('list my drawings')],
 ['a different comparison',p=>p.ask('compare both retests over the last twenty candles')]
])test('yes save it cannot revive a suggestion after '+event,async()=>{
 const p=await suggested();
 await change(p);
 await rejectAcceptance(p);
});
