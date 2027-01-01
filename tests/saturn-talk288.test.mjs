import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {talk35} from './helpers/talk.mjs';

const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const {parse,match}=new Function(src.slice(src.indexOf('function documentRoutineRequest('),src.indexOf('async function buildDocumentRoutine('))+';return {parse:documentRoutineRequest,match:routineFiles}')();
const files=['London_Breakout.pdf','London-Breakout.txt','London_2.pdf','London_20.pdf'].map(name=>({name}));
for(const start of ['Open my saved routine','Can you open my saved routine for','Build a routine from','Hey Saturn, could ya preview my chart routine called']){
 test('one spoken file preview after '+start,async()=>{
  const p=await talk35(false,{routineNotice:'Your routine is ready to review. No chart changes yet.'});
  try{
   await p.voice(start);
   assert.deepEqual(p.asked,[]);
   const timer=p.scheduled.get(3200);
   assert.ok(timer);
   const reply=await p.voice('London Breakout P D F');
   timer();
   assert.equal(p.asked.length,1);
   assert.deepEqual(match(files,parse(p.asked[0])),[files[0]]);
   assert.match(reply,/ready to review/i);
  }finally{p.live.dispose();}
 });
}
test('ambiguous and exact names, digits and unsupported suffixes',()=>{
 assert.deepEqual(match(files,parse('Hey Saturn, open my saved routine for London Breakout.')),files.slice(0,2));
 assert.deepEqual(match(files,parse('Could you open my routine for London_2.pdf?')),[files[2]]);
 assert.deepEqual(match(files,'London 20 dot PDF'),[files[3]]);
 assert.deepEqual(match(files,'London Breakout PDF and run it'),[]);
 assert.equal(parse('run the routine for London Breakout'),null);
});
for(const response of ['cancel that','actually forget it',null]){
 test('dropped filename cannot swallow next turn '+response,async()=>{
  const p=await talk35();
  try{
   await p.voice('Open my saved routine');
   if(response)await p.voice(response);else p.scheduled.get(3200)();
   await p.voice('Why is gold moving?');
   assert.deepEqual(p.asked,['Why is gold moving?']);
  }finally{p.live.dispose();}
 });
}

test('spoken correction selects the replacement filename for preview',async()=>{
 const p=await talk35();
 try{
  await p.voice('Open the routine for');
  await p.voice('New York, sorry, I meant London Breakout PDF');
  assert.deepEqual(match(files,parse(p.asked[0])),[files[0]]);
 }finally{p.live.dispose();}
});
