import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';
const group='draft a box over twelve candles then a midpoint over five candles';
const five=group+' then demand over twenty candles then supply over thirty candles then a channel over fifty candles';
async function setup(t,start=group){
 let now=100;
 const p=await talk35(false,{speechChart:()=>({market:'xau',frame:'1h',activeChart:1,layout:1,ready:true}),setup:w=>{w.performance={now:()=>now+=10};}});
 t.after(()=>p.live.dispose());
 if(start)await p.voice(start);
 return p;
}
test('short voice edit preserves the same five drawing preview',async t=>{
 const full=await setup(t,five),fast=await setup(t,five);
 await fast.voice('short drawing replies');
 const a=await full.voice('double the box'),b=await fast.voice('double the box');
 assert.match(a,/midpoint.*supply.*channel/);assert.match(b,/box, 24/);
 assert.ok(b.split(' ').length<a.split(' ').length/2);
 console.log('Full and short spoken word counts',a.split(' ').length,b.split(' ').length);
 assert.match(await fast.voice('review drawings'),/box, 24.*midpoint.*supply.*channel/);
 for(const p of [full,fast])await p.voice('preview drawings');
 assert.equal(full.asked.length,1);assert.deepEqual(fast.asked,full.asked);
});
for(const [edit,pattern] of [
 ['double the box',/Drawing 1, range box, 24/],
 ['drop the box',/Removed range box, 12/],
 ['replace the midpoint with demand over twenty candles',/Replaced range midpoint with demand, 20/],
 ['move the box last',/range midpoint, then range box/],
 ['use ten candles for both',/Both drawings now use 10/],
 ['add supply over twenty candles',/Drawing 3, supply, 20/],
 ['halve the midpoint',/half a candle/],
 ['double the box then move it last',/Updated the draft in 2 steps/],
 ['double the box then halve the midpoint',/Step 2 failed/],
 ['add demand',/Drawing 3.*How many candles/],
 ['how many drawings',/2 of 5/],
 ['read drawing two',/Drawing 2, range midpoint, 5/],
 ['how many candles for the box',/Drawing 1, range box, 12/],
 ['what changed',/No edits/],
 ['what is missing',/All counts are set/]
])test('short mode '+edit,async t=>{
 const p=await setup(t);await p.voice('short drawing replies');
 const reply=await p.voice(edit);assert.match(reply,pattern);assert.doesNotMatch(reply,/preview drawings/i);
 assert.deepEqual(p.asked,[]);
});
test('short mode can review incomplete entries',async t=>{
 const p=await setup(t,'draft a box then demand then a midpoint over five candles');
 await p.voice('short drawing replies');
 assert.match(await p.voice('what is missing'),/1, range box.*2, demand/);
 assert.match(await p.voice('review demand'),/count missing/);
 assert.match(await p.voice('twelve'),/Drawing 2/);
 assert.match(await p.voice('twenty'),/Ready.*preview drawings/);
});
test('review and speed requests keep focus and history intact',async t=>{
 const p=await setup(t);await p.voice('short drawing replies');await p.voice('double the box');
 assert.match(await p.voice('what changed'),/box, 24/);
 assert.match(await p.voice('check drawing speed'),/transcription.*reply preparation/);
 assert.match(await p.voice('halve it'),/box, 12/);
 assert.match(await p.voice('undo'),/box, 24/);
 await p.voice('normal drawing replies');assert.match(await p.voice('redo'),/box, 12.*midpoint, 5/);
});
test('honor call preference and reset temporary override between drafts',async t=>{
 const p=await setup(t,null);await p.voice('keep spoken replies short');await p.voice(group);
 assert.doesNotMatch(await p.voice('double the box'),/midpoint/);
 await p.voice('normal drawing replies');assert.match(await p.voice('halve it'),/midpoint/);
 await p.voice('cancel');await p.voice(group);assert.doesNotMatch(await p.voice('double the box'),/midpoint/);
});
test('timing available outside drawing mode and cleared with call metrics',async t=>{
 const p=await setup(t);await p.voice('cancel');
 assert.match(await p.voice('check drawing speed'),/transcription.*reply preparation/);
 assert.match(await p.voice('check setup speed'),/No completed/);
 await p.voice('reset talk timing');assert.match(await p.voice('check drawing speed'),/No completed/);
 assert.deepEqual(p.asked,[]);
});
test('same-kind reordering reads the counts to distinguish drawings',async t=>{
 const p=await setup(t,'draft a box over twelve candles then a box over ten candles');
 await p.voice('short drawing replies');
 assert.match(await p.voice('move the first last'),/box, 10.*box, 12/);
 assert.match(await p.voice('read the box'),/Which one/);
});
test('combined removal and resize gives the final list on request',async t=>{
 const p=await setup(t,group+' then supply over twenty candles');
 await p.voice('drop the box then double the midpoint');
 assert.match(await p.voice('what changed'),/Now range midpoint, 10.*supply, 20/);
});
