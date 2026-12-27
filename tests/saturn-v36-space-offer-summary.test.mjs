import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeSpaceOffer}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const offer={minGoals:1,minPeriods:1,reserve:1,limit:1};
test('Chart goal offer includes both minimums, per-chart reserve, total budget and a timed preview or skip',()=>{
  const text=describeSpaceOffer({...offer,title:'private'});
  assert.match(text,/at least 1 shared duration across at least 1 due goal, keeping 1 free slot per chart with up to 1 addition./);
  assert.match(text,/“preview suggested chart goal” within 30 seconds or “skip suggested chart goal”/);
  assert.doesNotMatch(text,/private/);
});
test('Chart goal offer supports zero reserve and all upper bounds',()=>{
  assert.match(describeSpaceOffer({...offer,reserve:0}),/0 free slots per chart/);
  assert.match(describeSpaceOffer({minGoals:10,minPeriods:11,reserve:10,limit:8}),/11 shared durations.*10 due goals.*10 free slots.*8 additions/);
});
test('Invalid requirements suppress the offer',()=>{
  for(const bad of [null,{},undefined])assert.equal(describeSpaceOffer(bad),'');
  for(const [key,low,high] of [['minGoals',1,10],['minPeriods',1,11],['reserve',0,10],['limit',1,8]]){
    for(const value of [low-1,high+1,1.5,'1',null])assert.equal(describeSpaceOffer({...offer,[key]:value}),'');
  }
});
test('Spoken offer leaves both user decisions distinct from speaker echo',()=>{
 const {spoken,echo}=createRequire(import.meta.url)('../assets/companion-live.js');
 const audio=spoken(describeSpaceOffer(offer)).join(' ');
 assert.equal(echo('preview suggested chart goal',audio),false);
 assert.equal(echo('skip suggested chart goal',audio),false);
 assert.equal(echo(audio,audio),true);
});
