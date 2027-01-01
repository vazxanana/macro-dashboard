import test from 'node:test';
import assert from 'node:assert/strict';
import map from '../assets/saturn-market.js';
const base=[30,31,34,32,31,30,32,34,38,35,32,30,32,33,34,32,31];
function chart(values){
 const notes=[],lines=[],rails=[],bands=[];
 const closed=values.map((v,i)=>({time:1704067200+i*3600,open:v+.1,high:v+.5,low:v-.5,close:v}));
 const extra=map.enrich({closed,lines,rails,bands,notes,kind:'keyMap',market:'xau'});
 return {g:{extra,lines,rails,bands,to:closed.at(-1).time},notes:notes.join(' '),closed,move:extra.paths.find(p=>p.label.startsWith('Measured move'))};
}
for(const inverse of [false,true])test('conditional height from confirmed shoulders '+(inverse?'inverse':'regular'),()=>{
 const values=inverse?base.map(v=>60-v):base;
 const {move,notes,closed}=chart(values);
 const level=inverse?39.5:20.5;
 assert.deepEqual(move.points,[[closed[14].time,level],[closed[16].time,level],[closed[16].time,inverse?30.5:29.5]]);
 assert.ok(move.dashed);
 assert.match(notes,inverse?/conditional.*close breaks above 30.5/:/conditional.*close breaks below 29.5/);
 assert.equal(chart(values.slice(0,-1)).move,undefined);
});
test('slope uses head time for height and first break for projection, not later neckline',()=>{
 const values=[...base];values[11]=31.2;values[16]=31.9;
 const {move,notes,closed}=chart([...values,30,29]);
 assert.match(notes,/Measured move 23.5 .*projection.*height 8.4.*break at 31.9/);
 assert.deepEqual(move.points.at(-1),[closed[17].time,31.9]);
 assert.match(chart([...values,30,23]).move.label,/reached on close/);
 assert.equal(chart([...values,30,33]).move,undefined);
});
test('no projection below zero or through invalidated pattern',()=>{
 assert.equal(chart(base.map(x=>x-21)).move,undefined);
 assert.equal(chart([...base,39]).move,undefined);
});
test('paint and save preserve dashed projection and conditional label',()=>{
 const {g,move}=chart(base);
 const ops=[],c={};
 for(const k of ['save','restore','fillRect','fillText','setLineDash','beginPath','moveTo','lineTo','stroke'])c[k]=(...args)=>ops.push([k,...args]);
 map.paint(c,g,t=>(t-1704067200)/3600,v=>100-v,{width:210,height:100},{});
 assert.ok(ops.some(([k,text])=>k==='fillText'&&text===move.label));
 assert.ok(ops.some(([k,d])=>k==='setLineDash'&&d[0]===5));
 const saved=map.nativeShapes(g,0);
 assert.ok(saved.some(s=>s.type==='x'&&s.text===move.label));
 assert.deepEqual(saved.find(s=>s.type==='polyline'&&s.ls==='dash').vertices,move.points);
});
