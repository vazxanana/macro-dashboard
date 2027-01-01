import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function read(){
 const p=historyPage();
 await p.ask('how close are we to a supply retest on gold?');
 return p;
}
test('correct the side and restore the original brief without drawing',async()=>{
 const p=await read();
 assert.match((await p.ask('sorry I meant the other side')).text,/Demand 5 to 8/);
 assert.match((await p.ask('give me both sides again')).text,/Demand 5.*Supply 12/s);
 assert.match((await p.ask('why did you pick that side')).text,/4 checks versus 2/);
 const back=await p.ask('go back to the first quick read');
 assert.match(back.text,/Supply 12/);
 assert.doesNotMatch(back.text,/Demand 5/);
 assert.deepEqual(p.layers,[]);
});
test('step through evidence and retain position at the end',async()=>{
 const p=await read();
 assert.match((await p.ask('first missed check')).text,/Miss 1 of 2.*touch failed.*12 and 15/);
 assert.match((await p.ask('next missed check')).text,/body failed.*below the open/);
 assert.equal((await p.ask('next missed check')).ok,false);
 assert.match((await p.ask('previous missed check')).text,/touch failed/);
 assert.match((await p.ask('why did it fail the return check')).text,/return passed.*below 12/);
});
test('ignore an out-of-order turn and reject revised candles',async()=>{
 const p=await read();
 const stale=tasks.planContext('last missed check',p.env);
 await p.ask('first missed check');
 assert.equal((await tasks.run(stale,p.env)).ok,false);
 p.bars.at(-2).high++;
 assert.equal((await p.ask('next missed check')).ok,false);
 assert.deepEqual(p.layers,[]);
});
