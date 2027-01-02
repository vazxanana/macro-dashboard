import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
test('only unguarded chart speech gets the spoken command normalization',()=>{
 const start=source.indexOf('ask:(q,check,routineVoice)=>{',source.indexOf('live=window.AureumCompanionLive?.mount'));
 const handoff=source.slice(start+4,source.indexOf(',stop:stopActive',start));
 const ctx={disposed:false,identityReady:true,busy:false,vault:{showChat(){}},window:{AureumPetTasks:tasks},chartPage:true,ask:q=>q};
 const call=runInNewContext('('+handoff+')',ctx);
 assert.equal(call('Mark liquid city?'),'mark liquidity');
 assert.equal(call('Do not mark liquid city?'),'Do not mark liquid city?');
 assert.equal(call('Draw a box around five candles?'),'draw a rectangle over the last 5 candles');
 assert.equal(call('Mark liquid city?',()=>true),'Mark liquid city?');
 ctx.chartPage=false;
 assert.equal(call('Mark liquid city'),'Mark liquid city');
});
test('verified sketch confirmations stay short and preserve the full receipt',async()=>{
 for(const [q,lead] of [['circle the last candle','I circled the last closed candle.'],['trace the last 20 closes','I traced the last 20 closes.']]){
  const p=historyPage(),result=await tasks.run(tasks.directDrawing(q,p.env),p.env);
  assert.ok(result.ok,result.text);
  assert.match(result.text,/undo Saturn drawing/);
  assert.equal(tasks.dueSpeechLead(result,result.text),lead);
  assert.equal(tasks.dueSpeechLead({...result},result.text),null);
  assert.equal(tasks.dueSpeechLead(result,'unrelated'),null);
 }
});
test('live local small talk skips planning without changing typed chat routing',async()=>{
 const code=source.slice(source.indexOf("  let small='';",source.indexOf(' async function ask(q,')),source.indexOf('  const plain=()=>{message('));
 assert.ok(code.includes('skills.small'));
 const calls=[],ctx={deskAsk:{},skills:{small:()=>true,answer:async()=> 'Okay.'},localOnly:{checked:false},who:{u:'owner'},
  live:{on:()=>true},disposed:false,identityReady:true,stale:()=>false,clearRecovery(){},heard(){},input:{},status:{},message:(role,text)=>calls.push(text)};
 const run=runInNewContext('(async()=>{'+code+'return small;})',ctx);
 assert.equal(await run(),undefined);assert.deepEqual(calls,['Okay.']);
 ctx.live.on=()=>false;
 assert.equal(await run(),'Okay.');assert.equal(calls.length,1);
});
