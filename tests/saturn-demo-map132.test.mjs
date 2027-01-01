import test from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';
import tasks from '../assets/pet-tasks.js';
test('combined key levels are labelled, reversible and require approval',async()=>{
 const p=historyPage();
 const result=await p.ask('mark the key levels');
 assert.match(result.text,/Resistance · BSL 13.*Support · SSL 5.*supply 12–15.*demand 5–8.*approve drawing/s);
 assert.equal(p.layers.length,0);
 assert.ok((await p.ask('approve drawing')).ok);
 assert.equal(p.layers.length,1);
 p.paint();
 assert.ok(p.ops.some(x=>x[0]==='fillRect'));
 assert.ok(p.ops.some(x=>x[0]==='fillText'&&x[1].includes('SSL')));
 assert.ok((await p.ask('undo last drawing')).ok);
 assert.equal(p.layers.length,0);
});
test('liquidity is a candle proxy and ignores forming spikes',async()=>{
 const p=historyPage();
 p.bars.at(-1).high=5500;
 const r=await p.ask('mark the liquidity');
 assert.match(r.text,/BSL 13.*SSL 5.*No order book/);
 assert.doesNotMatch(r.text,/5500|supply|demand/);
 p.bars.at(-2).high=20;
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('preserve explicit previous day requests and reject approval after a panel switch',async()=>{
 const p=historyPage();
 assert.equal(tasks.plan('mark previous day levels')[0].what,'day');
 await p.ask('draw key levels');
 p.state.activeChart=2;
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('technical analysis is bound to the requested symbol and timeframe',async()=>{
 const p=historyPage();
 assert.match((await p.ask('do TA on BTC')).text,/Select btc/);
 p.state.market='btc';
 assert.match((await p.ask('do TA on BTC')).text,/BSL 13/);
 assert.match((await p.ask('run technical analysis on bitcoin 4h')).text,/Select btc 4h/);
 assert.equal(p.layers.length,0);
});
