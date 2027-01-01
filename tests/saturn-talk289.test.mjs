import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {talk35} from './helpers/talk.mjs';

const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const body=src.slice(src.indexOf('function documentRoutineRequest('),src.indexOf('async function buildDocumentRoutine('));
const files=[{id:'a',name:'London_Breakout.txt'},{id:'b',name:'London-Breakout.pdf'}];
function fixture(valid=true,age=0){
 const card={isConnected:true,remove(){this.isConnected=false;}};
 return new Function('card','files','valid','age',body+
  "const log={lastElementChild:card},input={value:''},status={},buildDocumentRoutine=f=>f;"+
  "routineChoice={card,files,valid:()=>valid,at:Date.now()-age,query:'London Breakout'};"+
  "return {choose:chooseRoutineFile,select:routineSelection,answer:routineFileAnswer,card};")(card,files,valid,age);
}
for(const [q,index] of [['the PDF',1],['the text file please',0],['the first file',0],['P D F',1],['the second file',1]]){
 test('spoken follow-up resolves only one preview '+q,async()=>{
  const p=await talk35(false,{routineNotice:'Which file do you mean, text or PDF?'});
  try{
   await p.voice('Open my routine for London Breakout');
   await p.voice(q);
   const f=fixture();
   assert.equal(p.asked.length,2);
   assert.equal(f.choose(p.asked[1]).selected,files[index]);
   assert.equal(f.choose(q),null);
  }finally{p.live.dispose();}
 });
}
test('a renamed, removed or replaced file cannot substitute for the selected file',()=>{
 const {select}=fixture();
 for(const list of [[],[{...files[1],id:'new'}],[{...files[1],name:'Other.pdf'}]])
  assert.deepEqual(select(list,files[1]),[]);
 assert.deepEqual(select([...files].reverse(),files[1]),[files[1]]);
});
test('choices expire on account change, timeout, clock reversal or removal',()=>{
 const gone=fixture();gone.card.remove();
 for(const f of [gone,fixture(false),fixture(true,31000),fixture(true,-1000)])
  assert.equal(f.choose('the PDF'),null);
});
test('a different topic retires the prompt, and extra commands are never file selections',()=>{
 for(const q of ['the PDF and place a trade','what about gold?','yes','2']){
  const f=fixture();
  assert.equal(f.choose(q),null);
  assert.equal(f.choose('the PDF'),null);
 }
});
test('duplicates, missing types and out of range ordinals cannot pick a file',()=>{
 const f=fixture();
 assert.equal(f.answer('the PDF',[files[1],files[1]]),-2);
 assert.match(f.choose('the sixth file').routineNotice,/number/);
 assert.match(f.choose('the Markdown one').routineNotice,/number/);
 assert.match(f.choose('cancel the file choice').routineNotice,/cancelled/);
 assert.equal(f.choose('the PDF'),null);
});
