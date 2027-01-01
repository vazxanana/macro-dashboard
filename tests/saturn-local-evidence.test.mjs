import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
async function fixture(){
 let allowed=true,now=2000,view,calls=0;
 const reader=tasks.sourceReader({clock:()=>now,allowed:()=>allowed,paint:v=>view=v,storage:()=>({getItem:()=>null}),lookup:async()=>{
  calls++;return {references:[
   {file:'Gold.pdf',offset:8,excerpt:'Wait for a pullback before entry on gold.'},
   {file:'Risk.pdf',offset:18,excerpt:'Reduce risk after a loss of -2% on gold.'}
  ]};
 }});
 reader.handle('search my uploads for gold');await new Promise(r=>setImmediate(r));
 assert.equal(view.rows.length,2);
 return {ask(q){assert.equal(reader.handle(q),true,q);assert.equal(calls,1);return view},reader,expire(){now+=300001},deny(){allowed=false}};
}
test('question about selected evidence cites a matching sentence and retains the original source',async()=>{
 const f=await fixture(),v=f.ask('What do these passages say about a pullback?');
 assert.equal(v.rows.length,1);assert.equal(v.rows[0].file,'Gold.pdf');
 assert.match(v.status,/Wait for a pullback before entry/);
 assert.match(f.ask('Which file is that from?').status,/Gold.pdf/);
 assert.match(f.ask('What does this passage say about risk?').status,/no direct match/i);
 assert.equal(f.ask('show all passages').rows.length,2);
});
test('requires a selection for singular references and never matches a partial word',async()=>{
 const f=await fixture();
 assert.match(f.ask('What does this excerpt say about risk?').status,/choose/i);
 assert.match(f.ask('Which passages mention loss?').status,/Reduce risk after a loss/);
 assert.match(f.ask('Which passages mention los?').status,/no direct match/i);
});
test('signed percentages stay distinct and undo restores both excerpts',async()=>{
 const f=await fixture();
 assert.match(f.ask('Which passages mention +2%?').status,/no direct match/i);
 assert.equal(f.ask('Which passages mention -2%?').rows.length,1);
 assert.equal(f.ask('undo passage filter').rows.length,2);
});
test('expired or disabled sessions cannot expose evidence',async()=>{
 const f=await fixture();f.expire();
 assert.match(f.ask('What do these passages say about gold?').status,/expired/i);
 const g=await fixture();g.deny();assert.equal(g.reader.handle('What does this passage say about risk?'),false);
});
