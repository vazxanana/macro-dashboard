import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function review(){
 const p=historyPage();
 p.say=async(q,re)=>assert.match((await p.ask(q)).text,re,q);
 p.append=(values={},spacing=3600)=>{
   const b=p.bars.at(-1);
   Object.assign(b,{open:9,low:9,high:11,close:10},values);
   p.bars.push({time:b.time+spacing,open:10,low:9,high:11,close:10});
 };
 await p.ask('show a trade opportunity');
 p.append();
 await p.say('show near miss recoveries for demand within two candles since the scan',/1 incomplete/);
 await p.say('first incomplete near miss',/candle 1/);
 return p;
}
test('preview new evidence separately, retain selection and count shared retests once',async()=>{
 const p=await review();
 p.append();p.append({low:7});
 await p.say('any new recoveries?',/2 new closed candles.*1 new near miss.*incomplete → recovered at starts 1.*new starts 2.*2 newly recovered misses across 1 distinct retest candle.*Preview only/s);
 await p.say('current incomplete near miss',/incomplete with no following close.*Later candles/s);
 await p.say('refresh the recovery review?',/Preview only/);
 await p.say('refresh the recovery review',/Selected demand miss 1.*recovered/s);
 await p.say('first updated miss',/candle 1.*Previously incomplete/s);
 await p.say('next new recovery',/candle 2.*New start/s);
 await p.say('select the recovery candle',/Selected candle 3/);
 await p.say('repeat the recovery update',/1 previously incomplete/);
 await p.say('box the recovery path',/Preview.*candles 2, 3/s);
 await p.say('refresh the recovery review',/cancel the drawing preview/);
 assert.equal(p.layers.length,0);
});
test('undo and redo retain the frozen evidence and original expiry',async()=>{
 const p=await review();
 p.append({low:7});
 await p.ask('update the near miss review');
 await p.say('undo recovery update?',/Would restore 1 closed candle.*No selection changed/);
 await p.say('undo recovery update',/Restored 1 closed candle.*selected miss 1/);
 p.append();
 await p.say('redo recovery refresh',/Restored 2 closed candles/);
 await p.say('current recovery',/recovered at candle 2.*Later candles/s);
 await p.say('refresh the recovery review',/new starts 3/);
 await p.say('first new near miss',/candle 3/);
 p.setNow(121001);
 await p.say('undo recovery update',/expired/);
});
test('a recorded gap is unknown and a full horizon without a retest is unresolved',async()=>{
 const p=await review();
 p.bars.at(-1).time+=3600;
 p.append({low:7});
 await p.say('refresh the recovery review',/incomplete → interrupted/);
 await p.say('first new gap',/interrupted at candle 2/);
 await p.say('first newly resolved miss',/No matching/);
 const f=await review();
 f.append();f.append();
 await f.say('refresh the recovery review',/incomplete → unresolved/);
 await f.say('first newly resolved miss',/unresolved at candle 3/);
});
test('only current requests may consume the selected comparison and redo rejects revised candles',async()=>{
 const p=await review();
 const stale=tasks.planContext('refresh the recovery review',p.env);
 p.append({low:4,close:4});
 await p.say('update the recovery review',/incomplete → invalidated/);
 assert.equal((await tasks.run(stale,p.env)).ok,false);
 await p.say('first new invalidation',/invalidated at candle 2/);
 await p.say('undo recovery update',/Restored 1/);
 p.bars.at(-2).high++;
 await p.say('redo recovery update',/saved candles changed/);
 await p.say('current incomplete near miss',/no following close/);
});
