import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

for(const [setup,fragment] of [
 ['EMA twenty and RSI','RSI [inaudible]'],
 ['EMA twenty and SMA and RSI','[inaudible]'],
 ['EMA twenty and SMA and RSI','EMA [inaudible]'],
 ['EMA twenty and SMA and RSI','RSI [inaudible] then approve']
]){
 test('check recovery and prevent silent dispatch for '+setup+' after '+fragment,async t=>{
  const p=await talk35(false,{speechChart:()=>({ready:true,market:'xau',frame:'1h'})});
  t.after(()=>p.live.dispose());
  assert.match(await p.voice('Set up gold one hour with '+setup),/which period/i);
  const reply=await p.voice(fragment);
  if(fragment==='[inaudible]'){
   assert.match(reply,/which periods.*S M A.*R S I/i);
   assert.deepEqual(p.asked,[]);
   assert.match(await p.voice('fourteen'),/R S I/);
   assert.match(await p.voice('fifty'),/draft started/i);
   assert.deepEqual(p.asked,[]);
   return;
  }
  for(const text of ['fourteen','fifty','preview it']){
   assert.doesNotMatch(await p.voice(text),/draft started/i);
  }
  assert.ok(!p.asked.some(x=>x.startsWith('preview chart setup')));
 });
}
