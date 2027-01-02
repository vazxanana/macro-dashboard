import test from 'node:test';
import assert from 'node:assert/strict';
import api from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
async function mark(q){
 const p=historyPage();
 const receipt=await api.run(api.directDrawing(q,p.env),p.env);
 assert.equal(receipt.ok,true,receipt.text);
 return {p,receipt,ask:text=>api.swingReadback(text,receipt,p.env)};
}
test('readback reports installed prices newest first and ignores fresh live extremes',async()=>{
 const {p,ask,receipt}=await mark('mark A and V levels');
 const initial=ask('Which levels did you mark?');
 assert.equal(initial,'XAU 1h · A highs at 13, 15. V lows at 5, 7.');
 p.bars.at(-1).high=500;
 assert.equal(ask('Read out the prices'),initial);
 assert.equal(ask('where are the V levels?'),'XAU 1h · V lows at 5, 7.');
 assert.match(ask('Why those levels?'),/100 completed candles.*live candle/);
 assert.equal(p.layers.length,1);
 assert.equal(api.drawingUndo(receipt,p.env)().ok,true);
 assert.equal(ask('What prices?'),null);
});
test('only active A or V marks can answer and no commands are hidden inside a question',async()=>{
 const {p,ask}=await mark('mark A levels');
 assert.match(ask('where are the V levels?'),/didn’t mark any V/);
 for(const q of ['explain these and buy','list levels then clear the chart','what prices on bitcoin?','why gold'])assert.equal(ask(q),null);
 p.state.market='btc';
 assert.equal(ask('why these?'),null);
 const other=await mark('draw a box');
 assert.equal(other.ask('which prices?'),null);
});
