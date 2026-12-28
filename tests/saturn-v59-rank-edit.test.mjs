import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

for(const supplyFirst of [false,true]){
 test('editing and replaying a strongest pair keeps marker two as '+(supplyFirst?'demand':'supply'),async()=>{
  const p=historyPage();
  // A larger move after candle 142 reverses the chronological order.
  if(supplyFirst)p.bars[144].low=1;
  const before=structuredClone(p.bars);
  const demand={side:'demand',index:179};
  const supply={side:'supply',index:supplyFirst?142:182};
  const pair=supplyFirst?[supply,demand]:[demand,supply];
  const ask=async q=>{
   const answer=await p.ask(q);
   assert.ok(answer.ok,q+' — '+answer.text);
   return answer.text;
  };
  const check=(text,rows)=>{
   const sides=Array.from(text.matchAll(/Historical (supply|demand)/gi),m=>m[1].toLowerCase());
   assert.deepEqual(sides,rows.map(r=>r.side),text);
   for(const {index} of rows){
    const stamp=new Date(before[index].time*1000).toISOString().slice(0,19).replace('T',' ');
    assert.ok(text.includes(stamp),text);
   }
  };
  await ask('which side had stronger retests');
  for(const [command,expected] of [
   ['mark the strongest retest on each side',pair],
   ['keep only demand',[demand]],
   ['show both again',pair],
   ['keep only marker two',[pair[1]]],
   ['undo that edit',pair],
   ['redo that edit',[pair[1]]]
  ]){
   const text=await ask(command);
   assert.match(text,/approve drawing/i);
   check(text,expected);
   assert.equal(p.layers.length,0,command);
  }
  check(await ask('approve drawing'),[pair[1]]);
  assert.equal(p.layers.length,1);
  p.paint();
  const zone=supplyFirst?[165,92,14,3]:[162,85,20,3];
  for(const kind of ['rect','fillRect']){
   assert.deepEqual(p.ops.filter(x=>x[0]===kind),[[kind,...zone]]);
  }
  const lines=p.ops.filter(x=>x[0]==='lineTo').map(x=>x.slice(1));
  assert.deepEqual(lines,supplyFirst?[[179,96],[184,102],[184,90]]:[[182,82],[187,76],[187,89]]);
  const labels=p.ops.filter(x=>x[0]==='fillText'&&/^Retest/.test(x[1]));
  assert.deepEqual(labels.map(x=>x.slice(2)),[supplyFirst?[187,109]:[190,77]]);
  await ask('undo Saturn drawing');
  assert.equal(p.layers.length,0);
  assert.deepEqual(p.bars,before);
 });
}
