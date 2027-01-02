import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {talk35} from './helpers/talk.mjs';

const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const body=src.slice(src.indexOf(' const routinePreviews=new WeakMap'),src.indexOf(' async function buildDocumentRoutine('));
function setup(){
 const input={value:''},card={},calls=[],context={key:'A',cx:{},series:{}};
 const preview={chart:{...context},active:()=>true,run:valid=>{if(valid())calls.push('run');return {routineNotice:'Ran the preview.'};},
  history:valid=>{if(valid())calls.push('history');return {routineNotice:'Two matches.'};}};
 const request=new Function('input','card','preview','context',body+
  'const log={lastElementChild:card},status={},routineContext=()=>context;routinePreviews.set(card,preview);return requestRoutineAction;')(input,card,preview,context);
 return {input,preview,context,calls,request};
}
for(const [q,kind] of [['Run this routine on the chart','run'],['Could you apply the previewed routine to my chart?','run'],['Check the last fifty closed candles','history'],['Review this routine against the last 50 bars','history']]){
 test(q,async()=>{
  const d=setup();
  const p=await talk35(false,{routinePreview:()=>d.preview,routineTurn:d.request});
  try{
   const response=await p.voice(q);
   assert.deepEqual(d.calls,[kind]);
   assert.match(response,kind==='run'?/ran the preview/i:/two matches/i);
  }finally{p.live.dispose();}
 });
}
test('an earlier utterance cannot target a newly rendered draft',async()=>{
 const d=setup();
 let token=d.preview;
 const p=await talk35(false,{routinePreview:()=>token,routineTurn:d.request});
 try{
  token={};
  p.speak();
  token=d.preview;
  p.requests.at(-1).finish('Run this routine');
  await p.flush();
  assert.deepEqual(d.calls,[]);
  assert.match(p.spoken.join(' '),/preview again/i);
 }finally{p.live.dispose();}
});
test('unrelated and compound speech never dispatches a preview',()=>{
 const d=setup();
 for(const q of ['yes','run it','run this routine and place an order','never apply this routine','run this routine tomorrow','how do I apply this routine?']){
  assert.equal(d.request(q),null);
 }
 assert.deepEqual(d.calls,[]);
});
test('unavailable, changed or interrupted contexts cannot run the preview',()=>{
 for(const change of [d=>d.input.value='unsent',d=>d.context.key='B',d=>d.context.cx={},d=>d.context.series={},d=>d.preview.active=()=>false,d=>d.preview.run=null,d=>d.voice.current=()=>false]){
  const d=setup();
  d.voice={preview:d.preview,current:()=>true};
  change(d);
  assert.ok(d.request('Run this routine',d.voice).routineNotice);
  assert.deepEqual(d.calls,[]);
 }
});
