import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
function device(){
 const store=new Map();
 const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 return ()=>{
  const p=historyPage();
  const brain=tasks.brain('owner',()=>storage,()=>storage,()=>1700000000000);
  p.env.retestPrefs=brain.retestPrefs;
  return p;
 };
}
test('owner can keep a temporary page comparison alongside a device comparison',async()=>{
 const reload=device(),first=reload();
 const initial=await first.ask('compare both retests over the last twenty bars after one candle');
 assert.equal((await first.ask('remember this comparison on this device')).ok,true);
 tasks.clearDrawings(first.env);
 const p=reload();
 const page=await p.ask('count supply retests');
 await p.ask('remember this comparison');
 assert.equal((await p.ask('run my saved comparison')).text,page.text);
 assert.match((await p.ask('show my device comparison settings')).text,/device.*20 completed.*1 candle/);
 assert.equal((await p.ask('run my device comparison')).text,initial.text);
 await p.ask('forget my page comparison');
 assert.equal((await p.ask('run my saved comparison')).text,initial.text);
 assert.match((await p.ask('compare with my saved settings')).text,/matches/);
});
test('device deletion is visible in other tabs and preserves an independent page save',async()=>{
 const reload=device(),p=reload(),other=reload();
 await p.ask('compare both retests');
 await p.ask('save this comparison on this device');
 assert.equal((await other.ask('run my saved comparison')).ok,true);
 const page=await p.ask('count demand retests');
 await p.ask('save this comparison');
 assert.equal((await p.ask('forget my device comparison')).ok,true);
 assert.equal((await other.ask('run my saved comparison')).ok,false);
 assert.equal((await p.ask('run my saved comparison')).text,page.text);
});
test('avoid reading the learning journal on the first two comparisons',async()=>{
 const p=historyPage();
 let reads=0;
 p.env.retestPrefs=()=>{reads++;return null;};
 for(const n of [1000,11000,21000]){
  p.setNow(n);
  await p.ask('compare both retests');
  assert.equal(reads,n===21000?1:0);
 }
});
