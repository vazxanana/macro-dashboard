import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {topicAlternatives}=createRequire(import.meta.url)('../assets/companion-live.js');
test('Only controlled pronunciation confusions suggest known terms present in the reply',()=>{
 const lines=['Resistance near support.','R S I and E M A readings.'];
 for(const [topic,expected] of [['Resist ants?','resistance'],['sup port','support'],['ARE ESS EYE','RSI'],['e em ay','EMA']]){
  assert.deepEqual(topicAlternatives(lines,topic),[expected]);
  assert.deepEqual(topicAlternatives(['Nothing here'],topic),[]);
 }
});
test('An ambiguous moving average offers only distinct matching terms in a stable order',()=>{
 assert.deepEqual(topicAlternatives(['SMA and EMA','EMA'],'moving average'),['EMA','SMA']);
 assert.deepEqual(topicAlternatives(['EMA200','SMA'],'moving average'),['SMA']);
 assert.deepEqual(topicAlternatives(['EMAs and SMAs'],'moving average'),[]);
});
test('Numbers, commands, unsupported phrases and invalid inputs never generate alternatives',()=>{
 const lines=['EMA 20, SMA, RSI, support and resistance'];
 for(const topic of ['e em ay 20','20','open sup port','moving average then buy','sup port ２','sup port 開く','resistance','constructor','sup ports',null,{}]){
  assert.deepEqual(topicAlternatives(lines,topic),[]);
 }
 assert.deepEqual(topicAlternatives(null,'moving average'),[]);
});
