import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

// Each hit is independently reconstructed by reviewing the chart as it stood
// at that close. The final, still-forming candle cannot finish a window.
async function selected(p,exclude,rank){
 const closed=p.bars.slice(0,-1);
 const sides={supply:[],demand:[]};
 let last=-1;
 for(const {index,side} of await p.expected(100)){
  if(index+5>=closed.length||exclude&&index<last)continue;
  last=index+5;
  const start=closed[index].close;
  const after=closed.slice(index+1,index+6);
  const move=Math.max(0,...after.map(b=>side==='supply'?start-b.low:b.high-start));
  sides[side].push({side,index,move});
 }
 return Object.values(sides).map(rows=>{
  assert.ok(rows.length);
  const values=rows.map(row=>row.move).sort((a,b)=>a-b);
  const median=(values[Math.floor((values.length-1)/2)]+values[Math.floor(values.length/2)])/2;
  const score=row=>rank==='strongest'?-row.move:rank==='weakest'?row.move:Math.abs(row.move-median);
  return rows.sort((a,b)=>score(a)-score(b)||b.index-a.index)[0];
 }).sort((a,b)=>a.index-b.index);
}

for(const rank of ['strongest','weakest','typical'])
for(const variant of ['latest tied winners','varied moves','exclude overlaps']){
 test('mark the '+rank+' completed retest on each side - '+variant,async()=>{
  const p=historyPage();
  if(variant==='varied moves'){
   p.bars[144].low=1;
   p.bars[127].high=20;
   p.bars[136].low=6;
   p.bars[167].high=13;
   p.bars[197].low=5;
   p.bars[187].high=12;
  }
  p.bars.at(-1).high=100000;
  const original=structuredClone(p.bars);
  const winners=await selected(p,variant==='exclude overlaps',rank);
  if(variant==='latest tied winners')assert.deepEqual(winners.map(r=>r.index),rank==='strongest'?[179,182]:[185,194]);
  if(variant==='varied moves')assert.deepEqual(winners.map(r=>r.index),{strongest:[125,142],weakest:[145,174],typical:[179,194]}[rank]);
  const ask=async q=>{
   const answer=await p.ask(q);
   assert.ok(answer.ok,q+' — '+answer.text);
   return answer.text;
  };
  await ask('which side had stronger retests');
  if(variant==='exclude overlaps')await ask('exclude overlaps');
  const preview=await ask('mark the '+rank+' retest on each side');
  assert.match(preview,/preview.*approve drawing/i);
  assert.match(preview,/historical demand/i);
  assert.match(preview,/historical supply/i);
  for(const {index} of winners){
   const stamp=new Date(original[index].time*1000).toISOString().slice(0,19).replace('T',' ');
   assert.ok(preview.includes(stamp),preview);
  }
  assert.equal(p.layers.length,0);
  await ask('approve drawing');
  assert.equal(p.layers.length,1);
  p.paint();
  const labels=p.ops.filter(op=>op[0]==='fillText'&&/^Retest /.test(op[1]));
  assert.equal(labels.length,2);
  assert.deepEqual(labels.map(op=>op[2]-8).sort((a,b)=>a-b),winners.map(r=>r.index));
  for(const {index,side} of winners){
   const bar=original[index];
   const tip=side==='supply'?100-bar.high-3:100-bar.low+3;
   assert.ok(p.ops.some(([op,x,y])=>op==='lineTo'&&x===index&&y===tip));
   assert.ok(p.ops.some(([op,x,y])=>op==='lineTo'&&x===index+5&&y===100-bar.close));
  }
  await ask('undo Saturn drawing');
  assert.equal(p.layers.length,0);
  assert.deepEqual(p.bars,original);
 });
}
