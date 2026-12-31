import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {dueDialogueIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const start='Make my due charts consistent';
test('Due chart dialogue accepts optional basis and budget in that order',()=>{
 for(const basis of [null,'duration','period']){
  const q=start+(basis?' by '+basis:'');
  assert.deepEqual(dueDialogueIntent(q+'?'),{mode:'dialogue',basis,limit:null});
  assert.deepEqual(dueDialogueIntent(q+' with up to three additions.'),{mode:'dialogue',basis,limit:3});
 }
});
test('Due chart follow-ups accept a basis, an explicit budget or both in one reply',()=>{
 const numbers=['one','two','three','four','five','six','seven','eight'];
 for(const basis of [null,'duration','period']){
  const lead=basis?'Use '+basis+'s':'';
  if(basis)assert.deepEqual(dueDialogueIntent(lead),{mode:'dialogueAnswer',basis,limit:null});
  for(let limit=1;limit<=8;limit++)for(const n of [numbers[limit-1],limit]){
   const text=(lead?lead+' with ':'')+'up to '+n+(limit===1?' addition':' additions');
   assert.deepEqual(dueDialogueIntent(text),{mode:'dialogueAnswer',basis,limit});
  }
 }
});
test('Due chart dialogue rejects incorrect order, invalid budgets and chained instructions',()=>{
 for(const text of [null,{},42,'',start+' by price',start+' with up to 3 additions by duration','use duration',
  'with up to 4 additions','use periods and apply','do not '+start,'use durations with up to five additions then run'])
  assert.equal(dueDialogueIntent(text),null);
 for(const invalid of ['zero','nine','0','9','02','-1','1.5'])assert.equal(dueDialogueIntent('up to '+invalid+' additions'),null);
});
