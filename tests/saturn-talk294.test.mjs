import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {talk35} from './helpers/talk.mjs';

const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const body=source.slice(source.indexOf(' const routinePreviews=new WeakMap'),source.indexOf(' async function buildDocumentRoutine('));
const {parse,explain}=new Function(body+'return {parse:routineHistoryQuestion,explain:routineHistoryAnswer}')();
const rows=[
 ['unknown','Not enough verified closed candles.'],
 ['match','Matched close above 10 (12 vs 10).'],
 ['conflict','More than one setup matched: A, B.'],
 ['match','Matched close above 10 (11 vs 10).'],
 ['miss','Bullish · close above 10 (9 vs 10)\nBearish · close below 8 (9 vs 8)']
].map(([status,reason],i)=>({time:Date.UTC(2026,0,1,10,i*5)/1000,status,reason}));
const answer=(q,current)=>explain(rows,current,parse(q));
test('failed branches share one observed close at the decision boundary',()=>{
 const {text,index}=answer('Can you tell me why it didn’t match?');
 assert.equal(index,4);
 assert.match(text,/10:20 UTC. It closed at 9. Bullish needed a close above 10. Bearish needed a close below 8./);
});
test('a selected match, missing data and a conflict are not described as failed rules',()=>{
 assert.match(answer("Why didn't it match?",1).text,/Matched.*12 versus 10/);
 assert.match(answer('Which rule failed?',0).text,/Unverified/);
 assert.match(answer('Why was there a conflict?',2).text,/More than one setup/);
});
test('browse the actual history without wrapping or manufacturing a result',()=>{
 assert.equal(answer('When was the last match?').index,3);
 assert.equal(answer('Previous match',3).index,1);
 assert.equal(answer('Show me the next match',1).index,3);
 assert.equal(answer('What about the previous one?',3).index,2);
 assert.equal(answer('latest unverified candle').index,0);
 assert.match(answer('Next candle',4).text,/No later candle/);
 assert.match(answer('previous miss',1).text,/No earlier miss/);
});
test('unrelated commands do not become candle questions',()=>{
 for(const q of ['next','run it','last match and buy','show the next candle and place an order','delete the last match'])
  assert.equal(parse(q),null);
});
function context(){
 const chart={key:'test',series:{},cx:{}},card={},calls=[];
 const preview={chart,active:()=>true,explain:query=>{
  calls.push(query);
  return {routineNotice:explain(rows,4,query).text};
 }};
 const request=new Function('card','preview','chart',body+
  "const log={lastElementChild:card},input={value:''},status={},routineContext=()=>chart;routinePreviews.set(card,preview);return requestRoutineAction;")(card,preview,chart);
 return {preview,request,calls};
}
test('spoken follow-up reads the checked candle from the visible report',async()=>{
 const d=context();
 const p=await talk35(false,{routinePreview:()=>d.preview,routineTurn:d.request});
 try{
  const reply=await p.voice("Why didn't it match?");
  assert.equal(d.calls.length,1);
  assert.match(reply,/closed at (?:9|nine)/);
 }finally{p.live.dispose();}
});
test('late transcripts cannot explain a replacement report',async()=>{
 const d=context();
 const p=await talk35(false,{routinePreview:()=>d.preview,routineTurn:d.request});
 try{
  p.speak();
  d.preview.explain=()=>{throw Error('unexpected dispatch');};
  p.requests.at(-1).finish('Which condition failed?');await p.flush();
  assert.match(p.spoken.join(' '),/candle check changed/i);
  assert.equal(d.calls.length,0);
 }finally{p.live.dispose();}
});
