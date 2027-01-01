import test from 'node:test';
import assert from 'node:assert/strict';
import R from '../assets/saturn-recover.js';
import desk from '../assets/pet-desk.js';

function fixture(q='split the chart then add RSI and draw demand'){
 let time=1000;
 const talk=R.create({desk,now:()=>time});
 talk.hear();
 const initial=talk.unsupported(q,true,true);
 return {initial,advance:ms=>time+=ms,ask(q){
  talk.hear();
  const r=talk.rewrite(q,'');
  assert.ok(r?.text&&!r.ask,q);
  return r.text;
 }};
}
test('separate manual checks without implying that a partial action ran',()=>{
 const p=fixture();
 assert.match(p.initial,/may already have run.*show page checks/);
 assert.match(p.ask('show page checks'),/1\. Chart layout.*2\. Indicators.*3\. Chart drawings/s);
 assert.match(p.ask('show check one'),/show me chart layout/);
 assert.match(p.ask('I can see it'),/reported visible.*already there/);
 assert.match(p.ask('next check'),/show me chart indicators/);
 assert.match(p.ask("I can't see it"),/Indicators • unsure/);
 assert.match(p.ask("it's missing"),/Indicators • reported missing/);
 assert.match(p.ask('show missing checks'),/Indicators/);
 assert.match(p.ask('show unresolved checks'),/Chart drawings/);
 assert.match(p.ask('retry'),/haven’t repeated anything.*may already have run/);
});
test('correct the kind of guidance and preserve inspection on a hypothetical change',()=>{
 const p=fixture('check my strategy');
 assert.match(p.ask('No, I meant a trade opportunity, not a strategy'),/Setup review.*scan this chart/);
 assert.doesNotMatch(p.ask('show page checks'),/Strategy/);
 assert.match(p.ask('I meant the indicators?'),/Nothing changed/);
 assert.match(p.ask('what exactly should I say?'),/scan this chart/);
 assert.match(p.ask('do I need Astraea?'),/inspect this in X Charts/);
});
test('named updates and undo only affect manual reports and preserve uncertainty',()=>{
 const p=fixture();
 p.ask('the indicators are present');
 p.ask('the indicators are missing');
 assert.match(p.ask('undo my last page check?'),/Nothing changed/);
 assert.match(p.ask('the indicators are visible?'),/haven’t changed/);
 assert.match(p.ask('undo my last page check'),/reported visible/);
 assert.match(p.ask('show missing checks'),/haven’t reported/);
 assert.match(p.ask('undo check report'),/unchecked/);
 p.advance(120000);
 assert.match(p.ask('show page checks'),/expired/);
 p.advance(-100);
 assert.match(p.ask('I meant the drawings'),/expired/);
});
test('keep private and order requests out of chart checklists, and recover the original setup typo',()=>{
 for(const [q,re] of [['split chart then save a note about private RSI',/saved entries/],
   ['add an RSI then buy gold',/broker/]]){
  const p=fixture(q);
  assert.match(p.initial,re);
  assert.doesNotMatch(p.initial,/RSI|page checks|X Charts/);
 }
 assert.match(fixture('show a trade oppurtunity').initial,/scan this chart/);
});
