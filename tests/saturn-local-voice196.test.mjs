import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import {marked} from './helpers/markedZones.mjs';

const cases=rows=>{for(const [phrase,canonical] of rows)assert.equal(voice.fix(phrase),canonical,phrase);};
test('preserve a named drawing through side and number repairs',()=>{
  cases([
    ['Show me the first touch of my marked sup ply zone from drawing number five','show marked supply zone first touch on drawing 5'],
    ['Inspect the dee mand zone history on drawing six, sorry I meant drawing two, actually supply','show marked supply zone history on drawing 2'],
    ['Explain the exits and re entries for the approved de mand zone','show marked demand zone exits and reentries'],
    ['Read the deepest penetration of the marked demand zone on drawing twenty','show marked demand zone deepest penetration on drawing 20'],
    ['Review my marked supply and demand zones from drawing number three','review marked both zones on drawing 3'],
    ['Walk me through the approved supply zone re tests','show marked supply zone retests']
  ]);
});
test('spoken event selection inspects the approved zones without moving or redrawing them',async()=>{
  const p=await marked();
  p.add(10,12);p.add(16,17);p.add(17,18,16,17);p.add(15.5,16);p.add(10,11,8);
  const read=async raw=>(await p.ask(voice.fix(raw))).text;
  assert.match(await read('Could you inspect my marked sup ply zone?'),/5 completed candles.*supply 12 to 15\.5/s);
  assert.match(await read('Show me the first supply zone visit'),/2 consecutive touching candles/);
  assert.match(await read('When was the second suh ply zone touch?'),/High 17, low 9, close 16/);
  assert.match(await read('Read the latest supply zone return'),/close 15\.5/);
  assert.equal(p.layers.length,1);
});
test('zone comparisons preserve both drawing references and their evidence window',()=>{
  cases([
    ['Compare both marked zones from drawing number two','compare both zones on drawing 2'],
    ['Compare the supply zone on drawing four with the demand zone from drawing two over the last thirty bars','compare supply on drawing 4 with demand on drawing 2 over the last 30 candles'],
    ['Compare first re tests of the marked de mand zone from drawing three versus the supply zone on drawing seven','compare first retests of demand on drawing 3 with supply on drawing 7'],
    ['Compare the latest twenty one shared zone candles','compare last 21 shared candles'],
    ['Read the third zone re test','show 3 zone retest'],
    ['Inspect re test number seven of the second zone','show 7 retest of the second zone']
  ]);
});
test('a direct draft edit can repair the window and side independently',()=>{
  cases([
    ['Please change my zone pre view to only sup ply over the last thirty bars, sorry twenty, actually demand','change zone preview to demand over 20 candles'],
    ['Adjust the zone draft to both zones using forty five bars','change zone preview to both over 45 candles'],
    ['Revise my zone preview to ten fewer candles','change zone preview to 10 fewer candles'],
    ['Change the zone draft to the last fifty candles','change zone preview to 50 candles'],
    ['Show me the zone draft','review zone preview'],
    ['What changed in my zone preview?','compare zone preview edits'],
    ['List the fresh dee mand zone candidates sorted by width','show fresh demand zone options by width']
  ]);
});
test('do not resolve a mixed instruction, uncertain scope, hypothetical edit or approval',()=>{
  for(const raw of [
    'Inspect the supply zone history on drawing twenty one',
    'Show the demand zone history on drawing one or two',
    'Review the marked supply zone on drawing three and sell',
    'Change my zone draft to both over ten bars?',
    'Could you adjust the zone draft to supply over thirty bars',
    'Adjust the zone draft to supply and approve',
    'Revise the zone draft to forty candles, sorry supply',
    'Change the zone draft to twenty bars, sorry thirty, actually forty',
    'Compare the supply zone on drawing two with the supply zone on drawing two',
    'Read the zone draft\nthen confirm'
  ])assert.equal(voice.fix(raw),raw,raw);
});
