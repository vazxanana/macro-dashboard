import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const {compileStrategyDocument}=window.AureumCompanionLibrary;
const parse=q=>compileStrategyDocument('Timeframe: H4\n'+q,tools);
const {checkStrategyConditions,strategyGapSnapshot}=window.AureumCompanionLibrary;
const rule=parse('When price first retests a bullish FVG within three candles, mark it.');
const bar=(low=9,high=11)=>({low,high,open:low,close:high});
const data=(...tail)=>[bar(),bar(),bar(),bar(),bar(10,16),bar(14,16),...tail,bar(12,16)].map((b,i)=>({...b,time:60*(i+1)}));
const check=(bars,r=rule)=>checkStrategyConditions(r.conditions,bars)?.pass;
test('the first partial return selects the unfilled part of the originating gap',()=>{
 assert.equal(rule.triggerGap,true);
 assert.deepEqual(parse('Mark the first retest of a bullish FVG within 3 bars.'),rule);
 for(let i=0;i<4;i++){
  const bars=data(...Array(i).fill(bar(14,17)),bar(12,16));
  assert.equal(check(bars),i<3);
  const snapshot=strategyGapSnapshot(rule.conditions,bars);
  if(i===3){assert.equal(snapshot,null);continue;}
  assert.equal(snapshot.length,i+4);
  const gaps=tools.openGaps(bars,snapshot.length,'retest');
  assert.deepEqual(gaps,[{from:360,to:bars.at(-2).time,side:'up',partial:true,low:11,high:12}]);
 }
});
test('edge touches, full fills, prior penetrations and live-only returns do not count',()=>{
 for(const bars of [data(bar(14,16)),data(bar(11,16)),data(bar(10,16)),data(bar(13,16),bar(12,16)),data(bar(15,16))])
  assert.equal(check(bars),false);
 assert.equal(check(data(bar(12,16)).slice(-5)),undefined);
 assert.equal(check(data({...bar(12,16),close:17})),undefined);
});
test('bearish retests mirror bullish ones and reject the wrong direction',()=>{
 const bearish=parse('If price returns to a bearish fair value gap within 3 bars, highlight that gap.');
 const bars=data(bar(12,16)).map(({low,high,time})=>({...bar(30-high,30-low),time}));
 assert.equal(check(bars,bearish),true);
 assert.equal(check(bars),false);
 assert.equal(tools.openGaps(bars,4,'retest')[0].side,'down');
});
test('overlapping first returns do not guess a target',()=>{
 const bars=data(bar(17,19),bar(12,16));
 bars[4]={...bar(),time:300};
 assert.equal(check(bars),false);
 assert.match(checkStrategyConditions(rule.conditions,bars).reason,/Two or more gaps/);
 assert.equal(strategyGapSnapshot(rule.conditions,bars),null);
 for(const q of ['When price retests a bullish FVG within 51 bars, mark it','If price first retests a gap, buy','If a bullish FVG forms, mark it\nCondition: bearish FVG'])
  assert.equal(parse(q).command,null);
});
