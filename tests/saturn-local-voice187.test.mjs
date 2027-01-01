import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';

test('route spoken delay questions to the measured interval they ask about',()=>{
 for(const [q,want] of [
  ['How long did your last text response take to appear?','show chat timing'],
  ['Hey Saturn, how long did your last voice reply take to start?','show spoken reply timing'],
  ['How long did audio take to start?','show playback delay'],
  ['Could you show me the last play back delay?','show playback delay'],
  ['Show the voice start up latency','show playback delay'],
  ['Check my last audio reply delay','show spoken reply timing'],
  ['Explain the last chat timing, sorry I meant playback timing','show playback delay'],
  ['Show spoken re ply timing','show spoken reply timing']
 ])assert.equal(voice.fix(q),want,q);
});
test('compare, explain and summarise timed replies without changing settings',()=>{
 for(const [q,want] of [
  ['Compare your last two voice replies','compare spoken replies'],
  ['Compare the last two audio delays','compare playback timings'],
  ['Compare the previous two text response times','compare chat timings'],
  ['What was your typical spoken response latency?','show recent spoken replies'],
  ['Show me my recent chat delays','show recent chat timings'],
  ['Show recent speech timings','show recent playback timings'],
  ['Which spoken reply took the longest?','show slowest spoken reply'],
  ['Which voice response was fastest?','show fastest spoken reply'],
  ['How many recent spoken replies did you time?','how many replies were timed'],
  ['Why was that spoken answer so slow?','what slowed the spoken reply down'],
  ['Which reply stage took the longest?','what slowed the spoken reply down'],
  ['Compare chat and playback delays','compare reply stages'],
  ['Break down the last two response stages','compare reply stages']
 ])assert.equal(voice.fix(q),want,q);
});
test('protect manual samples, settings, privacy and ambiguous timing questions',()=>{
 for(const q of ['Show voice timings','Compare my voice timings','Clear spoken reply timings?',
  'Please forget the last chat timing','Delete my playback timings','Read my last spoken answer',
  'Change your speech speed','Make audio faster','Show chat timing then delete it',
  'Show audio delays or chat delays','Compare three spoken replies','Show chat timing, sorry voice timing',
  'Show chat timing, sorry audio timing, actually spoken reply timing','Never show recent chat times',
  'Transcript 1 second answer 2 seconds audio 3 seconds','"Show my last playback delay"',
  'Show recent voice replies\nand clear playback timings'])assert.equal(voice.fix(q),q,q);
});

test('plain replies, complete commands and private instructions preserve the original text',()=>{
 for(const q of [' Hey Saturn, thanks! ','OK','Hello','Yes?','good morning','Why?','Continue',
  'first','same','Next','Stop','Hey Saturn, Zoom in','Show volume','Hide Volume','Draw supply',
  'Open gold','Add EMA 20','Show RSI','Remember my supply level and a trade opportunity',
  'Could you please save this setup and my strategy rules','Never draw a sup ply zone',
  'Please forget my scan data','Teach me how to show a trade opportunity','Do not open silwer chart']){
  assert.equal(voice.fix(q),q,q);
 }
});
test('additional words still reach corrections and readbacks instead of a matching prefix',()=>{
 for(const [spoken,want] of [
  ['Draw a sup ply zone, sorry, I meant de mand','draw demand zone'],
  ['Add EMA twenty, sorry fifty','add ema 50'],
  ['Which panel did I ask for?','repeat the scan request'],
  ['Mark the nearest sup ply zone','mark the nearest supply zone'],
  ['Show a trade oppurtunity','show me an opportunity on this chart'],
  ['Scan gold one hour for a trade set up, actually thirty mins and explain why','show me an opportunity on gold 30m and explain why'],
  ['Show strategy evidence bounds for long entries, actually short entries','show strategy evidence bounds for short entries']
 ])assert.equal(voice.fix(spoken),want,spoken);
});
test('the final spelling pass still handles a bare timeframe, a direct verb or an accented verb',()=>{
 for(const [spoken,want] of [
  ['gold h four','gold 4 hour'],['silver em fifteen','silver 15 minute'],
  ['opun bitcoin','open bitcoin'],['sho me gold chart','show me gold chart'],
  ['swich to nasdaq','switch to nasdaq'],['zoom owt','zoom out'],
  ['show me de one ower chart','show me the one hour chart'],
  ['open gold aitch four','open gold 4 hour']
 ])assert.equal(voice.fix(spoken),want,spoken);
});
test('each speech call starts with fresh guard, correction and scan state',()=>{
 const raw='Show a trade oppurtunity';
 for(const protectedText of ['Never '+raw,'Remember '+raw,'Save '+raw,raw+' and approve',raw+' then sell']){
  assert.equal(voice.fix(raw),'show me an opportunity on this chart');
  assert.equal(voice.fix(protectedText),protectedText);
  assert.equal(voice.fix('Add EMA twenty, sorry fifty'),'add ema 50');
  assert.equal(voice.fix('Add EMA twenty, sorry fifty and approve'),'Add EMA twenty, sorry fifty and approve');
  assert.equal(voice.fix('hello'),'hello');
 }
});
