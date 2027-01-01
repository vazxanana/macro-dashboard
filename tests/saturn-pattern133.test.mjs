import test from 'node:test';
import assert from 'node:assert/strict';
import map from '../assets/saturn-market.js';
import {historyPage} from './helpers/setupHistory55.mjs';
function inspect(values,rails=[]){
 const notes=[],lines=[];
 const closed=values.map((v,i)=>({time:1704067200+i*3600,open:v+.1,high:v+.5,low:v-.5,close:v}));
 const extra=map.enrich({closed,lines,rails,bands:[],notes,kind:'keyMap',market:'btc'});
 return {extra,lines,notes:notes.join(' ')};
}
test('both directions of a five-swing pattern reference confirmed pivots and their neckline',()=>{
 const v=[10,11,14,12,11,10,12,14,18,15,12,10,12,13,14,12,11];
 for(const [rows,label] of [[v,'Head and shoulders'],[v.map(x=>30-x),'Inverse head and shoulders']]){
  const {extra,notes}=inspect(rows);
  assert.ok(notes.includes(label));
  assert.equal(extra.paths.find(p=>p.label.startsWith(label)).points.length,5);
  assert.ok(extra.paths.some(p=>p.label.startsWith('Neckline')));
 }
 assert.doesNotMatch(inspect(v.slice(0,-1)).notes,/head and shoulders/i);
});
test('close beyond confirmed swing, displacement and invalidation',()=>{
 const {notes,extra}=inspect([10,11,13,11,10,11,15,16,17,18]);
 assert.match(notes,/Bullish BOS.*Demand OB candidate/);
 assert.ok(extra.boxes.some(b=>b.label==='Bullish FVG'));
 assert.ok(!inspect([10,11,13,11,10,11,15,16,17,18,9]).extra.boxes.some(b=>b.label==='Demand OB candidate'));
});
test('bracket only an interior close and require complete UTC references',()=>{
 const v=Array.from({length:28},(_,i)=>10+(i%3));
 const r=inspect(v,[{end:15},{end:6}]);
 assert.match(r.notes,/symmetrical triangle.*PDH.*PDL.*conditional/);
 assert.equal(r.extra.scenarios.length,2);
 assert.doesNotMatch(inspect(v.slice(0,18)).notes,/PDH|PDL/);
});
test('one approval paints chart context with one undo, no order or automatic feed',async t=>{
 globalThis.AureumSaturnMap=map;t.after(()=>delete globalThis.AureumSaturnMap);
 const p=historyPage();
 assert.match((await p.ask('mark key levels')).text,/conditional levels/);
 assert.equal(p.layers.length,0);assert.ok((await p.ask('approve drawing')).ok);
 p.paint();assert.ok(p.ops.some(x=>x[0]==='lineTo'));
 assert.ok((await p.ask('undo Saturn drawing')).ok);assert.equal(p.layers.length,0);
});
