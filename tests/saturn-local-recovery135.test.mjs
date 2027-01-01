import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const S=require('../assets/saturn-recover.js');
const desk=require('../assets/pet-desk.js');

function page(){
  let at=1000;
  const talk=S.create({desk,now:()=>at});
  return {
    talk,advance:ms=>at+=ms,
    unavailable(...args){talk.hear();return talk.unsupported(...args);},
    ask(q){talk.hear();const reply=talk.rewrite(q,'');assert.equal(reply?.ask,undefined);return reply?.text||'';}
  };
}
test('unsupported opportunity scan stays on X Charts and gives a separate read-only alternative',()=>{
  const p=page();
  const reply=p.unavailable('show a trade opportunity',false,true);
  assert.match(reply,/On X Charts.*scan this chart for a trade opportunity/);
  assert.doesNotMatch(reply,/Astraea|note/i);
  assert.match(p.ask('Do I need Astraea?'),/inspect this in X Charts/);
  assert.match(p.ask('any other options?'),/latest closed candles/);
  assert.match(p.ask('did you place the order?'),/broker/);
});
test('unknown completion status never replays prior commands or the attempted action',()=>{
  const p=page();
  p.talk.hear();p.talk.did('gold price','read',{intent:'price',market:'gold'});
  p.talk.outcome(false,'No quote');
  assert.match(p.unavailable('split chart and add RSI',true),/Other steps may already have run.*Open X Charts/);
  for(const q of ['what changed?','retry','try again','again','why did it fail?']){
    assert.match(p.ask(q),/Other steps may already have run.*show me chart indicators/);
  }
});
test('category-based recovery separates chart, alert, strategy and order guidance',()=>{
  for(const [q,hint] of [['draw a demand box',/existing marks/],['split chart',/show me chart layout/],
    ['add an alert',/existing alerts/],['backtest this strategy',/Astraea/],['place a trade',/broker/]]){
    const p=page();
    assert.match(p.unavailable(q),hint);
    assert.match(p.ask('what should I do next?'),hint);
  }
});
test('private wording is neither echoed nor used to select a chart action',()=>{
  const p=page();
  for(const result of [p.unavailable('remember my private EMA redstone strategy'),p.ask('what next?'),p.ask('retry')]){
    assert.match(result,/saved entries/);
    assert.doesNotMatch(result,/redstone|EMA|Astraea|X Charts/i);
  }
});
test('followups do not extend the original report and reset drops its topic',()=>{
  const p=page();
  p.unavailable('draw a box');
  p.advance(119999);assert.match(p.ask('why did it fail?'),/existing marks/);
  p.advance(1);assert.match(p.ask('retry'),/expired/);
  p.advance(-20);assert.match(p.ask('again'),/expired/);
  p.talk.reset();
  assert.doesNotMatch(p.ask('why did it fail?'),/existing marks|report has expired/);
});
