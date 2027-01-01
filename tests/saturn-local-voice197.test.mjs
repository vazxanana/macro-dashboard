import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import control from '../assets/saturn-control.js';

function check(cases){
  for(const [raw,want] of cases)assert.equal(voice.fix(raw),want,raw);
}
test('preserve the kind of the selected drawing and keep follow-ups read-only',()=>{
  check([
    ['Hey Saturn, can you walk me through the currently selected trend lyne?','inspect selected trend line'],
    ['Please describe my select ed fee bo na chi','inspect selected fib'],
    ['What drawing have I got selected?','what drawing is selected'],
    ['Read me the end points of my selected draw ing','show its anchors'],
    ['Are the selected drawing’s anchor points on screen?','are its anchors visible'],
    ['How many bars does the selected drawing cover?','show its time span'],
    ['Is my selected drawing editable?','show its drawing settings'],
    ['Show me the mid point of my selected drawing','show its midpoint'],
    ['Explain the slope of the selected drawing','what is its slope'],
    ['Read the Fibonacci levels for the selected drawing','show its fib levels'],
    ['How far away is the selected drawing from the latest candle close?','how far is it from the last close'],
    ['Did the last completed bar cross my selected drawing?','did the last closed candle cross it']
  ]);
});
test('separate the historical window from the event number and timeframe',()=>{
  check([
    ['Check my selected drawing over the last one hundred and twenty completed bars','check that drawing against the last 120 closed candles'],
    ['How often did price enter the selected drawing in the past fifty candles, sorry thirty bars?','check that drawing against the last 30 closed candles'],
    ['Inspect the third visit in this drawing history','show visit 3'],
    ['Read the up ward crossing number three in the drawing history, actually number two','show upward crossing 2'],
    ['Show me the next down ward crossing for the selected drawing','show next downward crossing'],
    ['Explain wick only touch number two in the selected drawing history','show wick-only touch 2'],
    ['What happened immediately before this drawing crossing?','what happened before that crossing'],
    ['Return to the selected drawing history','show drawing history'],
    ['Recheck my selected drawing history','refresh the drawing history'],
    ['Show me the missing intervals in this drawing history','show drawing history gaps'],
    ['Read the edge touches for my selected drawing','show close breakdown']
  ]);
});
test('the control reader owns these commands and excludes the forming candle and private text',async()=>{
  const start=1704067200;
  const shape={type:'r',t1:start,p1:12,t2:start+7200,p2:10,text:'private note'};
  const chart={ready:true,activeChart:1,layout:1,market:'xau',frame:'1h'};
  const bars=[[7,9,6,8],[8,10,7,9],[9,12,9,11],[11,14,10,13],[13,15,13,14],[14,15,7,8],[8,9,7,9],[9,14,8,13],[13,14,11,12],[12,99,1,95]]
    .map(([open,high,low,close],i)=>({time:start+i*3600,open,high,low,close}));
  const fail=()=>assert.fail('inspection attempted a write or live fetch');
  const cx={TZ:0,market:()=>chart.market,interval:()=>chart.frame,sec:()=>3600,visible:()=>true,replay:()=>false,bars:()=>bars};
  const env={previewScope:{chartState:()=>chart,now:()=>(start+9*3600)*1000,drawingChart:()=>cx,candles:fail},
    doc:{defaultView:{msDrawState:()=>({sel:{mk:'xau',i:0}}),MSDraw:{saved:()=>[shape],apply:fail}}},
    page:{hands:{state:()=>({n:1,act:0,k:'xau',tf:'1h',replay:false})},pet:{do:fail}}};
  const ask=async raw=>{
    const task=control.turn(voice.fix(raw),env);
    assert.deepEqual(task?.actions,[],raw);
    const result=await task.run();
    assert.doesNotMatch(result.text,/private note|close 95/);
    return result.text;
  };
  await ask('Tell me about my selected box');
  assert.match(await ask('Review the selected drawing over the past nine bars'),/9 of 9.*3 visits/s);
  assert.match(await ask('Read the first wick only touch in the drawing history'),/wick-only touch 1 of 1/);
  assert.match(await ask('Inspect the second crossing in the drawing history'),/upward crossing 2 of 2/);
});
test('leave edits, mixed scopes, unsupported windows and incomplete repairs untouched',()=>{
  for(const raw of [
    'Move the selected drawing','Remove the selected drawing and approve',
    'Read the anchors of the selected drawing on panel two','Review the selected drawing over the last zero bars',
    'Scan the selected drawing over the last five hundred and one candles','Read the first crossing number two in the drawing history',
    'Read visit two in the drawing history, sorry the fourth candle',
    'What if you check the selected drawing over the last ten candles?',
    'Read the settings of the selected drawing\nthen save'
  ])assert.equal(voice.fix(raw),raw,raw);
});
