import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {historyPage} from './helpers/setupHistory55.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const scan='show a trade opportunity';

test('one representable step above the midpoint selects supply with exact decimal distances',async()=>{
 const p=historyPage();
 p.bars.at(-2).close=10.000000000000002;
 const {text}=await p.ask(scan);
 assert.match(text,/2\.000000000000002 price units above demand.*1\.999999999999998 price units below supply.*Supply is closer by 0\.000000000000004/);
 assert.match((await p.ask('explain the closer zone')).text,/Supply 12 to 15 formed/);
});
test('one step below midpoint preserves signed distance changes and demand focus',async()=>{
 const p=historyPage();
 p.bars.at(-2).close=9.999999999999998;
 await p.ask(scan);
 assert.match((await p.ask('did price move closer')).text,/2 → 1\.999999999999998 price units, 0\.000000000000002 closer.*2 → 2\.000000000000002 price units, 0\.000000000000002 farther/);
 assert.match((await p.ask('explain the closer zone')).text,/Demand 5 to 8 formed/);
});
test('gap between the last completed candle and forming bar is disclosed separately',async()=>{
 const p=historyPage();
 p.bars.at(-1).time+=7200;
 assert.match((await p.ask(scan)).text,/irregular interval before the forming candle/i);
 assert.match((await p.ask('what data is missing')).text,/irregular interval before the forming candle/i);
});
test('queued nearest-side explanation cannot silently reuse a replacement review',async()=>{
 const p=historyPage();
 p.bars.at(-2).close=9;
 await p.ask(scan);
 const old=tasks.planContext('explain the closer zone',p.env);
 p.bars.at(-2).close=11;
 await p.ask(scan);
 assert.equal((await tasks.run(old,p.env)).ok,false);
 assert.match((await p.ask('explain the closer zone')).text,/Supply 12 to 15 formed/);
});
