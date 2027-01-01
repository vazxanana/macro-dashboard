import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const Coach=createRequire(import.meta.url)('../assets/saturn-coach.js');
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const look=src.slice(src.indexOf(' async function lookAhead(){'),src.indexOf(' const headsEvery='));
function setup(){
 const m=new Map(),calls=[];
 const localStorage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
 const make=u=>Coach.create({u,store:()=>localStorage});
 const coach=make('owner'),who={u:'owner'};
 const ctx={localStorage,coach,who,document:{hidden:false},disposed:false,identityReady:true,
  busy:false,heads:{hidden:true},headsItem:null,told:new Set(),input:{value:''},session:null,talk:null,
  live:{on:()=>false,tell:text=>calls.push(text)},panel:{hidden:true},headsTimer:null,clearTimeout(){},setTimeout(){},
  chartPage:true,context:()=>({market:'nas100'}),window:{AureumPetDesk:{soon:async()=>null}},
  brain:{nudge(){calls.push('nudge');}},speakUp:text=>calls.push(text),coachContext:()=>({}),
  proactive:{suggest:async()=>{calls.push('proactive');return 'journal';}}};
 return {ctx,m,calls,make,run:runInNewContext(look+';lookAhead',ctx)};
}
test('a pause in another tab suppresses voluntary learning and proactive reads until resumed',async()=>{
 const {ctx,calls,make,run}=setup();
 const other=make('owner');other.turn('pause memory');
 assert.equal(ctx.coach.isPaused(),true);assert.equal(make('second').isPaused(),false);
 await run();assert.deepEqual(calls,[]);
 other.turn('resume memory');await run();assert.deepEqual(calls,['nudge','proactive','journal']);
});
test('pause during a pending journal request suppresses its delivery',async()=>{
 const {ctx,calls,make,run}=setup();
 ctx.proactive.suggest=async({free})=>{
  assert.equal(free(),true);make('owner').turn('pause memory');assert.equal(free(),false);return 'private';
 };
 await run();assert.deepEqual(calls,['nudge']);
});
test('explicit event heads-up remains enabled when learning is paused',async()=>{
 const {ctx,calls,run}=setup();ctx.coach.turn('pause memory');
 ctx.window.AureumPetDesk.soon=async()=>({id:1,text:'event'});
 await run();assert.deepEqual(calls,['event']);
});
test('unreadable memory cannot activate a proactive reminder',async()=>{
 const {ctx,m,calls,run}=setup();
 m.set('aureum.saturn.coach.v1:owner','{');await run();
 ctx.localStorage.getItem=()=>{throw Error('private mode')};await run();assert.deepEqual(calls,[]);
});
test('pausing keeps the coach records and separate quiet preference intact',()=>{
 const {ctx,m}=setup(),turn=q=>{ctx.coach.heard(q);ctx.coach.turn(q)};
 turn('remember that I chase entries');turn('stop reminders');turn('pause memory');turn('resume memory');
 const saved=JSON.parse(m.get('aureum.saturn.coach.v1:owner'));
 assert.equal(saved.items.length,1);assert.equal(saved.quiet,true);assert.equal(ctx.coach.isPaused(),false);
});
test('automatic chart learning, limits and re-entry check the current account pause',()=>{
 const {ctx,calls}=setup();
 ctx.brain.observe=()=>calls.push('observed');ctx.brain.overLimit=()=>calls.push('limit');ctx.brain.checkIn=()=>calls.push('check-in');
 const hint=src.split('const chartHint=')[1].split(';')[0];
 const reentry=src.split('onReentry:brain?')[1].split(':undefined,')[0];
 const over=src.split('onOverLimit:(n,cap)=>')[1].split(',change:')[0];
 const trigger=runInNewContext('()=>{const steps=[],done={ok:true};'+hint+';('+reentry+')();((n,cap)=>'+over+')(2,1)}',ctx);
 ctx.coach.turn('pause memory');trigger();assert.deepEqual(calls,[]);
 ctx.coach.turn('resume memory');trigger();assert.deepEqual(calls,['observed','check-in','limit']);
});
