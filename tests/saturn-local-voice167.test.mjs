import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import controls from '../assets/saturn-control.js';

test('correct layout and target independently, then preview one group per panel',async()=>{
 const q=voice.fix('Hey Saturn, what if we show two charts, sorry three panels then on panel won zoom in a little then do the same on pannel too, actually panel three and show me the final panel?');
 assert.equal(q,'preview controls: show 3 charts then select panel 1 then zoom in a little then select panel 3 then zoom in a little then final panel');
 const fail=()=>assert.fail('preview must not execute controls');
 const screen={k:'xau',tf:'1h',n:1,act:0,bars:220,fromTime:100,toTime:200,syn:{cross:false},vol:true,replay:null,type:'candles',log:false,pct:false};
 const env={previewScope:{},page:{hands:{state:()=>screen,layout:fail,zoom:fail,scroll:fail},pet:{do:fail}},go:fail};
 const t=controls.turn(q,env);
 assert.deepEqual(t.actions,[]);
 assert.match((await t.run()).text,/Arrange 3 panels.*Zoom in.*Select panel 3.*panel 3 of 3/s);
});
test('change only a scroll distance or direction and retain the rest of the request',()=>{
 const q=voice.fix('Preview the screen changes, scroll back by one hundred and twenty five candles on panel three, actually forward then same on panel two, I meant fifty bars');
 assert.equal(q,'preview controls: select panel 3 then scroll forward 125 bars then select panel 2 then scroll forward 50 bars');
});
test('avoid redundant panel selection while changing zoom and visibility',()=>{
 const q=voice.fix('What happens if I select panel two then zoom out on panel two, actually in, sorry a lot then hide volume, I meant show it and explain what might fail?');
 assert.equal(q,'preview controls: select panel 2 then zoom in a lot then show volume then what might fail');
});
test('reject ambiguous edits, mismatched units, partial expansions and embedded approvals',()=>{
 for(const q of ['What if we zoom in on panel one, actually three','What if we scroll back ten bars, sorry two charts',
  'Preview controls: same on panel two','What if we zoom in on panel two then approve drawing',
  'What if we zoom in on panel two then sell','What if we zoom in on panel two, sorry panel five',
  'What if we zoom in on panel one then same on panel two then same on panel three then same on panel four']){
  assert.equal(voice.fix(q),q);
 }
});
