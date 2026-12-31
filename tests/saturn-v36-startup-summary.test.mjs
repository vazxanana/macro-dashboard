import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {startupExplanation}=createRequire(import.meta.url)('../assets/companion-live.js');
const policy={mode:'shorter',wait:400,studio:762.5,device:220};
test('Startup explanation reports a call-only shorter wait and measured medians',()=>{
 const summary=startupExplanation(policy,true,false);
 assert.match(summary,/on for this call only.*first sentence waits up to 400 milliseconds.*studio.*device voice/i);
 assert.match(summary,/median startup, studio 763 milliseconds, device 220 milliseconds/i);
});
test('Startup explanation respects local override and disabled settings',()=>{
 const device={...policy,mode:'device'};
 assert.match(startupExplanation(device,true,false),/first sentence.*starts with the device voice/i);
 assert.match(startupExplanation(device,false,false),/off for this call.*usual playback/i);
 for(const enabled of [true,false]){
  const summary=startupExplanation(policy,enabled,true);
  assert.match(summary,/local voice takes priority for every sentence/i);
  assert.doesNotMatch(summary,/waits up to|usual playback/i);
 }
});
test('Startup explanation omits missing medians while preserving zero startup times',()=>{
 const usual={mode:'usual',wait:1000,studio:null,device:null};
 assert.match(startupExplanation(usual,true,false),/usual playback.*no startup medians/i);
 const summary=startupExplanation({...usual,device:0},true,false);
 assert.match(summary,/median startup, device 0 milliseconds/i);
 assert.doesNotMatch(summary,/studio|null|undefined/i);
});
