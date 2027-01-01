import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function session(){
 const p=historyPage();
 p.bars[159].open=10;
 p.bars[179].high=12;
 p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;};
 await p.ok('show a trade oppurtunity');
 assert.match(await p.ok('have we seen this setup before?'),/actual demand.*historical matches/);
 return p;
}
async function pair(){
 const p=await session();
 await p.ok('compare examples 1 and 2');
 return p;
}
async function preview(){
 const p=await pair();
 await p.ok('preview example pair with labels');
 return p;
}
test('apply several edits in one undoable preview',async()=>{
 const p=await preview();
 assert.match(await p.ok('replace A with example three and use a channel'),/a channel.*A • example 3/s);
 assert.match(await p.ok('undo example edit'),/labels.*A • example 1/s);
 assert.match(await p.ok('redo example edit'),/a channel.*A • example 3/s);
 assert.match(await p.ok('swap a and b then change earlier to example 1'),/A • example 2.*B • example 1/s);
 assert.deepEqual(p.layers,[]);
});
test('repair an intermediate error and preserve subsequent edits',async()=>{
 const p=await preview(),queued=tasks.planContext('approve drawing',p.env);
 assert.match((await p.ask('replace A with example 3 and B with 3 then use a low line')).text,/Edit 2.*same candle.*Approval paused/s);
 assert.match(await p.ok('list example edits'),/2.*example 3.*3.*low line/s);
 assert.match(await p.ok('inspect example A'),/A • example 1/);
 assert.equal((await p.ask('retry example edits')).ok,false);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.match(await p.ok('replace example edit 2 with B to 1'),/low line.*A • example 3.*B • example 1/s);
 assert.equal((await tasks.run(queued,p.env)).ok,false);
 assert.equal((await p.ask('list example edits')).ok,false);
 assert.deepEqual(p.layers,[]);
});
test('hypotheticals and mixed commands cannot apply a partial change',async()=>{
 const p=await preview();
 assert.match(await p.ok('what if we swap a and b and use zones'),/Illustration only.*A • example 2/s);
 assert.match(await p.ok('inspect example A'),/A • example 1/);
 assert.equal((await p.ask('swap a and b then approve drawing')).ok,false);
 assert.match(await p.ok('list example edits'),/Unrecognised edit/);
 assert.match(await p.ok('drop example edit 2'),/A • example 2/);
 assert.deepEqual(p.layers,[]);
});
test('repairs expire with the original scan',async()=>{
 const p=await preview();
 await p.ask('use zones then replace B with example 999');
 p.setNow(31001);
 assert.equal((await p.ask('drop example edit 2')).ok,false);
 assert.deepEqual(p.layers,[]);
});
