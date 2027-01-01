import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
const voice=r=>tasks.dueSpeechLead(r,r.text);
async function chart(){
  const p=historyPage();
  p.bars[190].low=7;
  await p.ask('show a trade opportunity');
  return p;
}
test('short and full answers share one recording and keep the visit selection',async()=>{
  const p=await chart(),r=await p.ask('explain demand visit 1');
  assert.match(voice(r),/Demand visit 1.*first-contact.*no closing break/i);
  assert.ok(voice(r).length<r.text.length);
  assert.equal((await p.ask('short version')).text,voice(r));
  const full=await p.ask('show the full breakdown');
  assert.equal(full.text,r.text);
  assert.equal(voice(full),voice(r));
  const read=await p.ask('read the full explanation');
  assert.equal(voice(read),r.text);
  assert.match((await p.ask('next visit')).text,/Demand visit 2/);
  assert.deepEqual(p.layers,[]);
});
test('spoken results keep incomplete windows, reasons and breaks distinct',async()=>{
  const p=await chart();
  assert.match(voice(await p.ask('explain the last demand visit')),/0 of 3.*incomplete/);
  await p.ask('previous visit');
  assert.match(voice(await p.ask('why did that visit fail')),/needed a bullish body/);
  Object.assign(p.bars[199],{low:3,close:4});
  await p.ask('show a trade opportunity');
  assert.match(voice(await p.ask('explain the last demand visit')),/broke on a close at 4/);
});
test('comparison questions lead with the requested distinction',async()=>{
  const p=await chart();
  assert.match(voice(await p.ask('which zone was visited last')),/^Demand had the most recent return/);
  assert.match(voice(await p.ask('which zone was tested more')),/^Demand had more recorded returns/);
  assert.match(voice(await p.ask('what invalidates each side')),/below 5.*above 15.*wick alone/);
  assert.match(voice(await p.ask('which candles did you use')),/49 closed candles.*excluded the forming candle/);
});
test('speech is bound to the exact result and recaps reject a replaced answer',async()=>{
  const p=await chart(),r=await p.ask('compare return visits');
  assert.equal(voice({...r}),null);
  assert.equal(tasks.dueSpeechLead(r,r.text+' change'),null);
  const queued=tasks.setupReviewTurn('short version',p.env);
  await p.ask('which candles did you use');
  assert.equal((await tasks.run(queued,p.env)).ok,false);
  p.bars[199].high++;
  assert.equal((await p.ask('short version')).ok,false);
  assert.deepEqual(p.layers,[]);
});
