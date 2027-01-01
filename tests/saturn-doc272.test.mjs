import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const {compileStrategyDocument}=window.AureumCompanionLibrary;
const parse=q=>compileStrategyDocument('Timeframe: H4\n'+q,tools);
const example='After a bullish sweep, mark fair value gaps if one forms within three candles.';
test('plain English binds one drawing to the gap completing a sequence',()=>{
 for(const q of [example,'After a bullish sweep, if a bullish FVG forms within 3 bars, mark it.',
  'When a bearish FVG forms within two candles of a high sweep, mark it.']){
  const plan=parse(q);
  assert.equal(plan.triggerGap,true,q);
  assert.ok(plan.conditions[0].prior);
  assert.equal(plan.conditions[0].pattern.kind,'gap');
  assert.ok(plan.lines.includes('Mark only the triggering gap'));
 }
});
test('unresolved, unsafe or ambiguous references block the routine',()=>{
 for(const q of ['Mark it','If a bullish sweep forms, mark it','If D1 bullish FVG forms, mark it',
  example+'\nBuy 1 lot',example+'\nMark fair value gaps',example.replace('three','zero')])
  assert.equal(parse(q).command,null,q);
 assert.ok(!parse('If a bullish FVG forms, mark fair value gaps').triggerGap);
 assert.ok(parse('If a bullish FVG forms, mark it').triggerGap);
});
test('older open gaps stay outside the trigger window',()=>{
 const bars=Array.from({length:55},(_,i)=>{const low=i<20?4:i<53?9:14;return {time:60*(i+1),low,high:low+2,open:low,close:low+1}});
 assert.ok(tools.openGaps(bars,50).length>1);
 assert.equal(tools.openGaps(bars,3),null);
 assert.equal(tools.openGaps(bars,3,true).length,1);
 assert.equal(tools.openGaps(bars,50,true),null);
});
