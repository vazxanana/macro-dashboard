import test from 'node:test';
import assert from 'node:assert/strict';
import api from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const closest='Which is closest?',broken='Which levels have broken?';
const intact='Which levels are still intact?',retested='Which levels were retested?';
async function marked(){
 const p=historyPage();
 for(const bar of p.bars)Object.assign(bar,{open:100,close:100,high:101,low:99});
 p.bars[140].high=116;
 p.bars[150].low=84;
 p.bars[160].high=110;
 p.bars[170].low=90;
 const receipt=await api.run(api.directDrawing('mark A and V levels',p.env),p.env);
 assert.ok(receipt.ok,receipt.text);
 const ask=q=>api.swingReadback(q,receipt,p.env);
 const close=(high,low,price)=>{
  const current=p.bars.at(-1);
  Object.assign(current,{high,low,close:price});
  p.bars.push({time:current.time+3600,open:100,close:100,high:101,low:99});
 };
 return {p,receipt,ask,close};
}
function levels(text,yes,no=[]){
 assert.equal(typeof text,'string');
 for(const value of yes)assert.match(text,new RegExp('\\b'+value+'\\b'),text);
 for(const value of no)assert.doesNotMatch(text,new RegExp('\\b'+value+'\\b'),text);
}

test('closest preserves an A and V tie at the last completed close, ignoring live movement',async()=>{
 const {p,ask,close}=await marked();
 const tie=ask(closest);
 levels(tie,['A',110,'V',90],[116,84]);
 Object.assign(p.bars.at(-1),{high:125,low:70,close:108});
 assert.equal(ask(closest),tie);
 close(109,99,108);
 levels(ask(closest),['A',110],[90,116,84]);
});

test('only strict closes break confirmed A and V levels, not wicks or equal closes',async()=>{
 const {p,ask,close}=await marked();
 close(117,83,110);
 close(117,83,90);
 levels(ask(intact),['A',110,116,'V',90,84]);
 assert.match(ask(broken),/no confirmed breaks/i);
 close(113,99,111);
 close(101,87,89);
 levels(ask(broken),['A',110,'V',90],[116,84]);
 levels(ask(intact),['A',116,'V',84],[110,90]);
 Object.assign(p.bars.at(-1),{high:120,low:70,close:119});
 levels(ask(broken),[110,90],[116,84]);
});

test('a retest needs a later completed candle touching the level after a break',async()=>{
 const {p,ask,close}=await marked();
 close(110,90,100);
 close(112,99,111);
 close(101,88,89);
 levels(ask(retested),[],[110,90,116,84]);
 Object.assign(p.bars.at(-1),{high:110,low:90});
 levels(ask(retested),[],[110,90]);
 close(110,99,100);
 levels(ask(retested),['A',110],[90,116,84]);
 close(101,90,100);
 levels(ask(retested),['A',110,'V',90],[116,84]);
});

test('reviews require the original user, chart and active drawing receipt',async()=>{
 const {p,receipt,ask}=await marked();
 for(const q of [closest,broken,intact,retested]){
  assert.equal(api.swingReadback(q,{...receipt},p.env),null);
  p.env.alertUserReady=()=>false;
  assert.equal(ask(q),null);
  p.env.alertUserReady=()=>true;
  p.state.activeChart=2;
  assert.equal(ask(q),null);
  p.state.activeChart=1;
 }
 assert.equal(p.layers.length,1);
 assert.ok(api.drawingUndo(receipt,p.env)().ok);
 for(const q of [closest,broken,intact,retested])assert.equal(ask(q),null);
});

test('nearest above and below use actual price order and exclude equal prices',async()=>{
 const {ask,close}=await marked();
 assert.match(ask('Which level is nearest above?'),/A 110 is closest above/);
 assert.match(ask('what is the closest level below the last close?'),/V 90 is closest below/);
 close(112,99,110);
 assert.match(ask('nearest above'),/A 116 is closest above/);
 close(120,99,118);
 assert.match(ask('nearest above'),/No marked level is above/);
 assert.match(ask('nearest below'),/A 116 is closest below/);
});

test('wick sweeps require a return inside and do not count a subsequent touch after a break',async()=>{
 const {ask,close}=await marked();
 close(111,89,110);
 assert.match(ask('which levels were swept?'),/V 90/);
 assert.doesNotMatch(ask('which levels were swept?'),/A 110/);
 close(112,99,111);
 close(112,99,100);
 assert.doesNotMatch(ask('which levels were swept?'),/A 110/);
 assert.match(ask(retested),/A 110/);
});

test('missing history and invalid completed candles never turn into claims of intact marks',async()=>{
 for(const alter of [bars=>bars.splice(170,1),bars=>bars[140].high=100,bars=>bars[194].close=NaN,
 bars=>bars[192].time=bars[191].time,bars=>bars.pop()]){
  const {p,ask}=await marked();
  alter(p.bars);
  const answer=ask(intact);
  assert.ok(answer===null||answer.includes('verify the completed candles'),answer);
 }
});
test('review questions cannot absorb trading instructions',async()=>{
 const {ask,p}=await marked();
 for(const q of ['which is closest then buy gold','sell if broken','which levels are intact and place a stop','nearest above then delete all'])
  assert.equal(ask(q),null);
 assert.equal(p.layers.length,1);
});
