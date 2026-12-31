import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
function talk(){
 const p=historyPage();
 return async(q,re)=>{
  const result=await p.ask(q);
  assert.ok(result.ok,q);
  const voice=tasks.dueSpeechLead(result,result.text);
  assert.match(voice,re);
  assert.equal(tasks.dueSpeechLead(result,result.text+' '),null);
  return {voice,screen:result.text};
 };
}
test('brief speech keeps the exact breakdown and pending observations on screen',async()=>{
 const ask=talk();
 const {voice,screen}=await ask('compare both retests',/Demand had 5 up and 4 down. Supply had 10 flat. 1 still pending/);
 assert.ok(voice.length<screen.length/2);
 assert.match(screen,/Higher 5, lower 4, unchanged 0.*held on closes 9/);
 await ask('how often did price close lower',/Demand, price closed lower in 4 of 9.*Supply, price closed lower in 0 of 10/);
 await ask('what about after one candle',/lower in 0 of 9.*lower in 5 of 10/);
 await ask('how often did the zone hold',/Demand held on 9 of 9.*Supply held on 10 of 10/);
 await ask('how often did the zone break',/Demand broke on 0 of 9/);
 await ask('how often did price close unchanged',/unchanged in 4 of 9/);
});
test('mixed sample, exclusions, abbreviated and truncated counts',async()=>{
 const ask=talk();
 await ask('count retests',/20 retests in 100 completed candles. 10 demand and 10 supply/);
 await ask('compare outcomes',/5 up, 4 down and 10 flat/);
 await ask('how often did price close higher',/Price closed higher in 5 of 19/);
 await ask('exclude overlaps',/Overlaps excluded/);
 await ask('count demand retests over the last 200 candles',/15 demand retests.*Only 151 were available/);
 await ask('compare both retests in the last 1 candle',/Demand had no completed results. No supply matches. 1 still pending/);
});
test('brief answer states movement, ending price and zone status',async()=>{
 const ask=talk();
 const {screen}=await ask('what happened after the previous demand retest',/closed higher at 10. Demand held/);
 assert.match(screen,/High 11, low 9.*chart time/);
 await ask('older retest',/20 completed/);
 await ask('what happened next',/closed lower at 9/);
 await ask('what happened after the previous supply retest',/unchanged at 10/);
});
