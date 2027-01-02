import test from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

test('paper entry correction survives a risk question without issuing chart commands', async () => {
  const call = await talk35(false, {ask: () => 'Fifty dollars.'});
  const setup = "Paper only. Explain a fifteen minute silver short below yesterday's low on a failed retest, expiring at London close.";
  await call.voice(setup);
  const correction = await call.voice('Actually, remember 5 minutes instead of 15 for that silver paper setup. No orders.');
  assert.match(correction, /5 minute silver short/);
  const risk = 'Quick risk question. What is half a percent of a ten thousand dollar account?';
  assert.match(await call.voice(risk), /Fifty dollars/);
  const recall = await call.voice('What was my setup? Repeat it exactly as we last discussed it.');
  assert.match(recall, /5 minute silver short below yesterday's low on a failed retest, expiring at London close/i);
  assert.deepEqual(call.asked, [risk]);
});

test('named setup recall and undo are isolated across markets', async () => {
  const call = await talk35();
  await call.voice('Paper only. Explain a fifteen minute silver short on a failed retest.');
  await call.voice('Paper only. Explain a thirty minute gold long on a breakout.');
  assert.match(await call.voice('Change the silver entry to five minutes.'), /five[- ]minute silver short/i);
  assert.match(await call.voice('What was my gold setup?'), /thirty minute gold long/i);
  assert.match(await call.voice('Undo my last entry correction for silver.'), /fifteen minute silver short/i);
  assert.match(await call.voice('What was my bitcoin setup?'), /don’t have a paper setup/i);
  assert.deepEqual(call.asked, []);
});

test('playbook snapshots keep outcomes attached to the reviewed version', async () => {
  const call = await talk35();
  await call.voice('Paper only. Explain a fifteen minute silver short on a failed retest.');
  assert.match(await call.voice('Save the silver setup to my playbook.'), /version 1/);
  assert.match(await call.voice('Save the silver setup to my playbook.'), /already/);
  await call.voice('Change the silver entry to five minutes.');
  assert.match(await call.voice('Save the silver setup to my playbook.'), /version 2/);
  assert.match(await call.voice('Mark silver playbook version 1 as skipped.'), /fifteen minute.*skipped/i);
  assert.match(await call.voice('Review silver playbook version 2.'), /five[- ]minute.*No outcome/i);
  assert.deepEqual(call.asked, []);
});

test('a fresh call recalls a corrected setup and the user-reported outcome', async () => {
  const rows = new Map();
  const paperMemory = (key, value) => {
    if (value) rows.set(key, JSON.stringify(value));
    return JSON.parse(rows.get(key) || 'null');
  };
  const first = await talk35(false, {paperMemory});
  await first.voice('Paper only. Explain a fifteen minute silver short on a failed retest.');
  await first.voice('Change the silver entry to five minutes.');
  await first.voice('Save the silver setup to my playbook.');
  await first.voice('Mark silver playbook version 1 as skipped.');
  const next = await talk35(false, {paperMemory});
  assert.match(await next.voice('Recall my silver setup.'), /five[- ]minute silver short/i);
  assert.match(await next.voice('What did you learn about silver?'), /1 skipped.*fifteen minute to five[- ]minute/i);
});

test('a split correction stays with silver through a risk detour', async () => {
  const call = await talk35();
  await call.voice('Paper only. Explain a fifteen minute silver short on a failed retest.');
  assert.match(await call.voice('Hey Saturn, change the silver entry.'), /which timeframe/i);
  assert.match(await call.voice('Five minutes.'), /five[- ]minute silver short/i);
  assert.match(await call.voice('What is half a percent of a $10,000 account?'), /\$50/);
  assert.match(await call.voice('Where were we?'), /five[- ]minute silver short/i);
  assert.match(await call.voice('What did I change?'), /fifteen minute to five[- ]minute/i);
  assert.deepEqual(call.asked, []);
});

test('canceling a clarification or changing topic leaves the setup intact', async () => {
  const call = await talk35();
  await call.voice('Paper only. Explain a fifteen minute silver short on a failed retest.');
  await call.voice('Change my entry.');
  assert.match(await call.voice('Leave it.'), /keeping the original/i);
  await call.voice('Change my entry.');
  assert.match(await call.voice('Calculate 1% of $200.'), /\$2/);
  assert.match(await call.voice('Back to the silver setup.'), /fifteen minute silver short/i);
  assert.deepEqual(call.asked, []);
});

test('paper debrief resumes the exact version in a fresh call after a detour', async () => {
  const records = new Map();
  const paperMemory = (key,value) => {
    if(value) records.set(key,structuredClone(value));
    return structuredClone(records.get(key));
  };
  const first=await talk35(false,{paperMemory});
  await first.voice('Paper only. Explain a fifteen minute silver short on a failed retest.');
  await first.voice('Save the silver setup to my playbook.');
  await first.voice('Change my entry to five minutes.');
  await first.voice('Save the silver setup to my playbook.');
  assert.match(await first.voice('Start silver debrief version 1.'), /how did it end/i);
  assert.match(await first.voice('Skipped.'), /repeat or change/i);
  await first.voice('Calculate 1% of $200.');
  const next=await talk35(false,{paperMemory});
  assert.match(await next.voice('Resume silver debrief version 1.'), /repeat or change/i);
  assert.match(await next.voice('My takeaway is wait for the close even if gold breaks first.'), /wait for the close/i);
  assert.match(await next.voice('What needs review?'), /1 unfinished.*silver version 2/i);
  assert.match(await next.voice('Compare silver versions 1 and 2.'), /fifteen minute.*skipped.*five[- ]minute.*unreviewed/i);
  assert.match(await next.voice('Find my takeaways about gold.'), /silver version 1.*gold breaks first/i);
  assert.deepEqual(next.asked,[]);
});

test('updating a labeled entry preserves the thesis timeframe through a fresh call', async () => {
  const rows=new Map();
  const paperMemory=(key,value)=>{
    if(value)rows.set(key,structuredClone(value));
    return structuredClone(rows.get(key));
  };
  const first=await talk35(false,{paperMemory});
  await first.voice('Paper only. Explain a sixty minute silver short thesis with a fifteen minute entry on a failed retest, expiring at London close.');
  assert.match(await first.voice('Change the silver entry from 15m to 5m.'), /sixty minute silver short thesis with a 5 minute entry/i);
  await first.voice('Save the silver setup to my playbook.');
  await first.voice('Mark silver playbook version 1 as skipped.');
  const second=await talk35(false,{paperMemory});
  assert.match(await second.voice('Recall my silver setup.'), /sixty minute silver short thesis with a 5 minute entry/i);
  assert.match(await second.voice('Review silver playbook version 1.'), /skipped/i);
  assert.deepEqual(first.asked,[]);
  assert.deepEqual(second.asked,[]);
});

test('ambiguous clocks require clarification and preserve the stored description',async()=>{
  const call=await talk35();
  await call.voice('Paper only. Explain a thirty minute silver short and a fifteen minute failed retest.');
  assert.match(await call.voice('Change the silver entry to five minutes.'),/label the entry timeframe/i);
  assert.match(await call.voice('Recall my silver setup.'),/thirty minute silver short and a fifteen minute failed retest/i);
});

test('spoken handoff keeps the draft distinct from a previously saved version',async()=>{
 const call=await talk35();
 await call.voice('Paper only. Explain a fifteen minute silver short on a failed retest.');
 await call.voice('Save the silver setup to my playbook.');
 await call.voice('Mark silver playbook version 1 as skipped.');
 assert.match(await call.voice('Catch me up on silver.'),/version 1/i);
 await call.voice('Change the silver entry to 5m.');
 assert.match(await call.voice('Give me a handoff on silver.'),/no saved version/i);
 assert.match(await call.voice('Check my voice connection.'),/microphone is enabled/i);
});

test('rehearsing an entry edit leaves the saved plan available and reminders are cancellable',async()=>{
 const call=await talk35();
 await call.voice('Paper only. Explain a fifteen minute silver short on a failed retest.');
 assert.match(await call.voice('Preview changing my entry to five minutes.'),/preview only.*five[- ]minute/i);
 assert.match(await call.voice('Recall my silver setup.'),/fifteen minute/i);
 assert.match(await call.voice('Remind me to review silver in 2 minutes.'),/call is still open/i);
 assert.ok(call.scheduled.has(120000));
 await call.voice('Cancel my review reminder.');
 assert.equal(call.scheduled.has(120000),false);
});
