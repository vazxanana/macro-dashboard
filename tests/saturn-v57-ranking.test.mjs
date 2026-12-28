import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

for (const [description,query,indices,expected] of [
 ['supply pair','highlight the previous two supply retests',[182,194],182],
 ['mixed group','highlight the previous three retests',[182,185,194],185]
]) test(description+' ranks absolute five-candle changes and explains the winning candle',async()=>{
 const p=historyPage();
 // The original supply pair closes flat after five bars. Make the older result a one-unit fall.
 if(expected===182)p.bars[187].close=10;
 const hits=(await p.expected(25)).filter(r=>r.index<199&&(expected!==182||r.side==='supply')).slice(-indices.length);
 assert.deepEqual(hits.map(r=>r.index),indices);
 const moves=hits.map(({index})=>Math.abs(p.bars[index+5].close-p.bars[index].close));
 const winner=moves.indexOf(Math.max(...moves));
 assert.equal(hits[winner].index,expected);
 assert.equal(moves.filter(x=>x===moves[winner]).length,1);
 const preview=await p.ask(query);
 assert.equal(preview.ok,true,preview.text);
 assert.equal((await p.ask('approve drawing')).ok,true);
 const overlay=p.layers[0];
 const answer=await p.ask('which one had the biggest move after five candles');
 assert.equal(answer.ok,true,answer.text);
 assert.match(answer.text,new RegExp('Marker '+(winner+1)+'(?![0-9])','i'));
 const explanation=await p.ask('why did it qualify');
 assert.equal(explanation.ok,true,explanation.text);
 assert.match(explanation.text,expected===182?/supply.*high 15.*bearish.*11/i:/demand.*low 5.*bullish.*9/i);
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],overlay);
});
