import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const avatar=readFileSync(new URL('../assets/companion-avatar.js',import.meta.url),'utf8');
test('Spoken chart repairs read back every indicator and wait for a separate preview request',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 const draft=await p.voice('Set up Gold One Hour with EM, a 20 in RSI 14.');
 assert.match(draft,/Draft started.*E M A 20.*R S I 14/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14']);
});
function setup(window){
 window.window=window;
 runInNewContext(avatar,{window});
}
test('A spoken recap preserves a proposed range through approval or undo',async t=>{
 for(const undo of [true,false]){
  const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
  await p.voice('Set up gold one hour with level and EMA twenty and level and level');
  await p.voice('2500 or 2520');
  await p.voice('Space the levels evenly');
  await p.voice('Set spacing to five');
  assert.match(await p.voice('What do you have so far'),/gold.*E M A 20.*approval.*2505.*2510.*2515.*spacing 5/i);
  if(undo)assert.match(await p.voice('Undo spacing change'),/2500.*2510.*2520/);
  assert.match(await p.voice('Accept this spacing'),/draft started/i);
  assert.deepEqual(p.asked,[]);await p.voice('Preview it');
  assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level '+(undo?2500:2505)+' then add ema 20 then mark level 2510 then mark level '+(undo?2520:2515)]);
 }
});

async function proposal(t){
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with a level and EMA twenty and a level and RSI and a level');
 await p.voice('2500 or 2520');
 await p.voice('Space the levels evenly');
 await p.voice('Set spacing to five');
 return p;
}
test('Explain the revised spacing while keeping the unanswered RSI period',async t=>{
 const p=await proposal(t);
 assert.match(await p.voice('How did you get those numbers'),/2505 to 2515.*2 equal gaps gives 5 per gap/);
 assert.match(await p.voice('Use those levels'),/R S I/);
 await p.voice('Fourteen');assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2505 then add ema 20 then mark level 2510 then add rsi 14 then mark level 2515']);
});
test('Distance questions use adjacent draft levels instead of obsolete boundaries',async t=>{
 const p=await proposal(t);
 assert.match(await p.voice('How far apart are they?'),/5 per gap/);
 assert.match(await p.voice('Undo spacing change'),/2500.*2510.*2520/);
 assert.match(await p.voice('How far apart are they?'),/10 per gap/);
 assert.deepEqual(p.asked,[]);
});
test('Compare changes by actual step, omit unchanged prices and keep the original through reversal',async t=>{
 const p=await proposal(t);
 const reply=await p.voice("What's changed?");
 assert.match(reply,/step 1 moved up 5 to 2505.*step 5 moved down 5 to 2515/);
 assert.doesNotMatch(reply,/step 3/);
 await p.voice('Reverse it');
 assert.match(await p.voice('What changed?'),/step 1 moved up 15.*step 5 moved down 15/);
 assert.deepEqual(p.asked,[]);
});
test('Restore the original range and direction together without losing undo',async t=>{
 const p=await proposal(t);
 await p.voice('Reverse it');await p.voice('What changed?');
 assert.match(await p.voice('Restore the original levels'),/2500.*2510.*2520/);
 assert.match(await p.voice('What changed?'),/matches its original step/);
 assert.match(await p.voice('Undo spacing change'),/2515.*2510.*2505/);
 assert.deepEqual(p.asked,[]);
});

function soundStore(raw='[]'){
 return value=>{if(value!==undefined)raw=value??'[]';return raw;};
}
test('Study sound memory requires separate consent and survives a new Talk instance',async t=>{
 const studyMemory=soundStore();
 const a=await talk35(false,{studyMemory});t.after(()=>a.live.dispose());
 await a.voice('Set up silver one hour with are ess eye fourteen');
 await a.voice('RSI and remember this pronunciation');
 assert.equal(studyMemory(),'[]');
 assert.match(await a.voice('Save study pronunciations for future calls'),/saved 1/i);
 assert.equal(studyMemory(),'["are ess eye"]');a.live.end();
 const p=await talk35(false,{studyMemory});t.after(()=>p.live.dispose());
 assert.match(await p.voice('Review saved study pronunciations'),/are ess eye means R S I/i);
 assert.match(await p.voice('Set up gold 15m with are ess eye twenty'),/draft started/i);
 assert.match(await p.voice('Forget saved study pronunciations'),/cleared/i);
 assert.equal(studyMemory(),'[]');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 15m then add rsi 20']);
 p.live.end();await p.start();
 assert.match(await p.voice('Set up gold 15m with are ess eye twenty'),/did you mean/i);
});
test('Saved pronunciation data rejects untrusted terms, ambiguous labels and invalid structures',async t=>{
 for(const raw of ['["emma","private material"]','["moving average"]','["__proto__"]','[null]','{}','[']){
  const studyMemory=soundStore(raw),p=await talk35(false,{studyMemory});t.after(()=>p.live.dispose());
  assert.match(await p.voice('Review saved study pronunciations'),/verify/i);
  assert.match(await p.voice('Set up gold 15m with Emma twenty'),/did you mean/i);
  assert.deepEqual(p.asked,[]);assert.equal(studyMemory(),raw);
 }
});
test('Storage refusal does not falsely confirm persistent learning or erase the call mapping',async t=>{
 const p=await talk35(false,{studyMemory:val=>{if(val!==undefined)throw Error('private');return '[]';}});t.after(()=>p.live.dispose());
 await p.voice('Set up silver one hour with are ess eye fourteen');
 await p.voice('RSI and remember this pronunciation');
 assert.match(await p.voice('Save study pronunciations for future calls'),/verify/i);
 assert.match(await p.voice('Forget saved study pronunciations'),/verify/i);
 assert.match(await p.voice('Review study pronunciations'),/are ess eye means R S I/i);
 assert.deepEqual(p.asked,[]);
});
test('The production sound store refuses inactive identities and non-owner access',()=>{
 const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const code=source.slice(source.indexOf('const pronunciationKey='),source.indexOf('const carryKey=',source.indexOf('const pronunciationKey=')));
 const db=new Map(),context={identityReady:true,disposed:false,who:{u:'owner'},localStorage:{getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)}};
 const store=runInNewContext(code+';studyMemory',context);
 assert.equal(store('["emma"]'),'["emma"]');
 for(const [u,ready,disposed] of [['member',true,false],['owner',false,false],['owner',true,true]]){
  context.who.u=u;context.identityReady=ready;context.disposed=disposed;
  assert.equal(store(),null);assert.equal(store(null),null);assert.equal(store('[]'),null);
 }
 assert.deepEqual([...db],[['aureum.pet.study-sounds.v1:owner','["emma"]']]);
});
test('Call-only forgetting and saved sound review have separate scopes',async t=>{
 const studyMemory=soundStore('["emma"]'),p=await talk35(false,{studyMemory});t.after(()=>p.live.dispose());
 await p.voice('Forget study pronunciations');
 assert.match(await p.voice('Review saved study pronunciations'),/emma means E M A/i);
 assert.match(await p.voice('Set up gold 15m with Emma twenty'),/did you mean/i);
 p.live.end();await p.start();
 assert.match(await p.voice('Set up gold 15m with Emma twenty'),/draft started/i);
 assert.deepEqual(p.asked,[]);
});

test('Parked named setup continues across calls with no preview or approval until requested',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMA twenty and level 2500');
 assert.match(await p.voice('Park voice setup'),/setup parked/i);
 p.live.end();await p.start();
 assert.match(await p.voice('Review parked setup'),/gold.*20.*2500.*seconds remaining/i);
 assert.match(await p.voice('Resume parked setup'),/resumed for review/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then mark level 2500']);
});
test('Parked period question retains filled studies and resumes only the missing answer',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMA twenty and RSI');
 assert.match(await p.voice('Park voice setup'),/setup parked/i);
 p.live.end();await p.start();
 assert.match(await p.voice('Review parked setup'),/20.*R S I period missing/i);
 assert.match(await p.voice('Resume parked setup'),/Which period.*R S I/i);
 await p.voice('Fourteen');assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14']);
});
test('Parked setup rejects rollback, expiration and attempts to extend the original deadline',async t=>{
 for(const [suffix,dt] of [['',120000],['',-1],[' and RSI',30000]]){
  let now=500000;
  const p=await talk35(false,{setup:w=>{setup(w);w.Date=class extends Date{static now(){return now;}};}});t.after(()=>p.live.dispose());
  await p.voice('Set up gold one hour with EMA twenty'+suffix);
  now+=5000;await p.voice('Park voice setup');p.live.end();await p.start();
  now=500000+dt;
  assert.match(await p.voice('Resume parked setup'),/no unexpired/i);
  assert.deepEqual(p.asked,[]);
 }
});
test('Parking cannot overwrite a saved setup or replace an active chart draft',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMA twenty');await p.voice('Park voice setup');
 await p.voice('Set up silver 15m with RSI fourteen');
 assert.match(await p.voice('Park voice setup'),/already/i);
 assert.match(await p.voice('Resume parked setup'),/finish the current setup/i);
 assert.match(await p.voice('Forget parked setup'),/cleared/i);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add rsi 14']);
});
test('Resuming rechecks chart capacity and preserves a blocked draft for retry',async t=>{
 const state={page:'X Charts',indicators:[]};
 const p=await talk35(false,{setup,chartState:()=>state});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMA twenty');await p.voice('Park voice setup');
 state.indicators=Array(8).fill('rsi 14');
 assert.match(await p.voice('Resume parked setup'),/couldn.t verify/i);
 state.indicators=[];
 assert.match(await p.voice('Resume parked setup'),/resumed for review/i);
 assert.deepEqual(p.asked,[]);
});
import Tasks42 from '../assets/pet-tasks.js';
async function crowdedVoice(t,n=7,hidden=false){
 const ind=Array.from({length:n},(_,i)=>({t:'sma',p:{n:i+5}}));
 if(hidden)ind[0]={t:'ema',p:{n:20},off:true};
 const snap=()=>({s:JSON.stringify({ind}),lines:[]}),calls=[];
 const env={now:Date.now,onDesk:()=>true,load:()=>({}),alerts:()=>[],snap,
  chart:()=>calls.push('chart'),desk:s=>calls.push(s.do)};
 const p=await talk35(false,{setup,studyBudget:steps=>Tasks42.studyBudget(steps,snap()),
  ask:async(q,check)=>{
   const result=await Tasks42.runVoicePreview(Tasks42.plan(q),env,check);
   return result.text;
  }});
 t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMA twenty and EMA fifty and RSI fourteen and level 2500');
 const warning=await p.voice('Preview it');
 assert.match(warning,/free indicator slot/);assert.deepEqual(p.asked,[]);
 return {...p,ind,warning,calls,apply:()=>Tasks42.run(Tasks42.plan('apply chart setup'),env)};
}
test('Voice capacity correction asks for a period and blocks submission during clarification',async t=>{
 const p=await crowdedVoice(t);
 await p.voice('Keep the RSI');
 assert.match(await p.voice('Actually, use the EMA'),/Which period/);
 assert.match(await p.voice('Preview it'),/Resolve your indicator choice/);
 assert.match(await p.voice('the fifty one'),/Left out E M A 20, R S I 14/);
 assert.match(await p.voice('What did you leave out'),/Left out, E M A 20, R S I 14/);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 50 then mark level 2500']);
 p.tap();assert.equal((await p.apply()).ok,false);assert.deepEqual(p.calls,[]);
});
test('Voice keeps multiple studies in draft order even when named in reverse',async t=>{
 const p=await crowdedVoice(t,6);
 assert.match(await p.voice('Keep RSI fourteen and EMA twenty'),/Left out E M A 50/);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14 then mark level 2500']);
});
test('Voice reuses the hidden period and can switch between the two new choices',async t=>{
 const p=await crowdedVoice(t,7,true);
 assert.match(p.warning,/needs 2 new slots/);
 assert.match(await p.voice('Keep the RSI'),/hidden E M A 20/);
 await p.voice('Actually use the other one');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add ema 50 then mark level 2500']);
});
test('Full voice chart permits existing only and checks changed hidden status before submission',async t=>{
 const p=await crowdedVoice(t,8,true);
 assert.match(p.warning,/matching indicators/);
 await p.voice('keep existing only');p.ind[0].off=false;
 assert.match(await p.voice('Preview it'),/unavailable/);assert.deepEqual(p.asked,[]);
 p.ind[0].off=true;
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then mark level 2500']);
});
