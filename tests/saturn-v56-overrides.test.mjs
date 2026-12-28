import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
async function session(){
 const p=historyPage();
 await p.ask('compare both retests over the last twenty bars after one candle');
 assert.equal((await p.ask('remember this comparison')).ok,true);
 return p;
}
test('try a different side and time window once, compare, save and undo the replacement',async()=>{
 const p=await session();
 const r=await p.ask('run my saved comparison for supply over the last fifty candles after ten bars without overlaps');
 assert.match(r.text,/After 10 candles.*supply.*Excluded/);
 assert.match((await p.ask('compare with my saved settings')).text,/50 completed.*supply.*10 candles.*excluded.*20 completed.*1 candle/);
 await p.ask('remember this comparison');
 assert.match((await p.ask('remember this comparison')).text,/already saved/);
 assert.match((await p.ask('compare with my saved settings')).text,/matches/);
 assert.match((await p.ask('undo saved comparison change')).text,/Restored.*20 completed/);
 assert.match((await p.ask('run my saved comparison')).text,/After 1 candle.*Checked 20 completed/);
});
test('invalid overrides leave the saved settings intact, page disposal clears both versions',async()=>{
 const p=await session();
 for(const suffix of [' after 51 candles',' over the last 201 bars']){
  assert.equal((await p.ask('run my saved comparison'+suffix)).ok,false);
 }
 assert.match((await p.ask('show my saved comparison settings')).text,/20 completed.*1 candle/);
 await p.ask('just supply');
 await p.ask('remember this comparison');
 tasks.clearDrawings(p.env);
 assert.equal((await p.ask('run my saved comparison')).ok,false);
 assert.equal((await p.ask('undo saved comparison change')).ok,false);
});
test('counts only and temporary split comparison',async()=>{
 const p=historyPage();
 const first=await p.ask('count supply retests over the last twenty bars');
 await p.ask('save this comparison');
 assert.match((await p.ask('run my saved comparison for both sides after two candles with overlaps')).text,/After 2 candles.*Demand.*Supply.*may overlap/);
 assert.equal((await p.ask('repeat my saved comparison')).text,first.text);
});
