import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function pending(t,study){
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with '+study);
 return p;
}

for(const [spoken,detail] of [
 ['are ess eye',/relative strength index/i],['ay tee are',/average true range/i],
 ['double u em ay',/weighted moving average/i],['aitch em ay',/hull moving average/i],
 ['ess em ay',/simple moving average/i],['Emma',/exponential moving average/i]
])test('explain '+spoken+' while preserving the original period question',async t=>{
 const p=await pending(t,'RSI');
 const reply=await p.voice('What does the '+spoken+' stand for?');
 assert.match(reply,detail);
 assert.match(reply,/period.*R S I/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('fourteen');
 await p.voice('preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add rsi 14']);
});
test('compare spoken initials while a study name is undecided without choosing it',async t=>{
 const p=await pending(t,'moving average 20');
 assert.match(await p.voice('Compare Emma versus ess em ay'),/exponential.*equal weight.*did you mean/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('WMA');
 await p.voice('preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add wma 20']);
});
test('compare two indicators and leave the linked source choices intact',async t=>{
 const p=await pending(t,'EMA and RSI');
 await p.voice('EMA half RSI');
 await p.voice('Fifteen');
 assert.match(await p.voice('What is the difference between ee em ay and are ess eye?'),/exponential.*gains and losses.*14 or 16/i);
 await p.voice('The second one');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 8 then add rsi 16']);
});
test('a help question does not teach an alias or bypass setup confirmation',async t=>{
 const p=await pending(t,'EMA');
 assert.match(await p.voice('Explain Emma'),/exponential/i);
 assert.match(await p.voice('Compare that with ess em ay'),/exponential.*equal weight/i);
 await p.voice('twenty');
 await p.voice('Discard voice setup');
 assert.match(await p.voice('Set up gold one hour with Emma 20'),/did you mean/i);
 assert.deepEqual(p.asked,[]);
});
