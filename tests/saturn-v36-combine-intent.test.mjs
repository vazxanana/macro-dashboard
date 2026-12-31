import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {combineIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const base='combine routines with up to ';
test('Combining routines accepts bounded addition limits and optional distinct required slots',()=>{
 for(let limit=0;limit<=8;limit++)assert.deepEqual(combineIntent(base+limit+(limit===1?' addition':' additions')),{limit,required:[]});
 assert.deepEqual(combineIntent(base+'2 additions keeping routine 1'),{limit:2,required:[1]});
 assert.deepEqual(combineIntent('Combine routines with up to 8 additions keeping routines 4 and 2.'),{limit:8,required:[4,2]});
});
test('Combination previews keep the displayed one-based choice',()=>{
 for(let choice=1;choice<=6;choice++)assert.deepEqual(combineIntent('preview combination '+choice),{choice});
 for(const value of ['0','7','02','1.5','2 then apply'])assert.equal(combineIntent('preview combination '+value),null);
});
test('Combination commands reject duplicate and invalid slots, chained instructions and malformed budgets',()=>{
 for(const tail of ['routine 0','routine 5','routine 1 and 2','routines 2 and 2','routines 1 and 5','routines 1 and 2 and 3','routine 1 then apply'])
  assert.equal(combineIntent(base+'2 additions keeping '+tail),null);
 for(const value of ['9','-1','1.5','02'])assert.equal(combineIntent(base+value+' additions'),null);
 for(const text of [null,{},'combine routines','please preview combination 1',base+'2 additions and run'])assert.equal(combineIntent(text),null);
});
