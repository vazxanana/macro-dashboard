import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import voice from '../assets/saturn-voice.js';
import planner from '../assets/saturn-planner.js';
const fixture=readFileSync(new URL('./saturn-v131-conversation.test.mjs',import.meta.url),'utf8');
const page=Function('P','assert',fixture.slice(fixture.indexOf('const H='),fixture.indexOf('const full='))+'\nreturn page;')(planner,assert);

for(const [request,edit] of [['draw a ray at 2005','move the ray to two thousand twenty five'],['draw a box from 2000 to 2010','change the top to twenty twenty five']]){
 test(edit+' revises a pending preview, requiring separate approval',async()=>{
   const p=page();await p.ok(request);
   const preview=await p.ok(voice.fix(edit));
   assert.match(preview,/2025/);assert.equal(p.log.length,0);
   await p.ok('approve');
   assert.equal(p.drawn.xau.length,1);
   assert.equal(JSON.parse(p.drawn.xau[0]).p1,2025);
 });
}
test('explicit decimal digits and complete cardinal groups',()=>{
 for(const [heard,value] of [['two thousand and twenty-five','2025'],['one thousand nine hundred and ninety','1990'],['twenty hundred and five','2005'],['two thousand point five zero','2000.50'],['zero point zero five','0.05']]){
   const lead='Please adjust the lower edge to ';
   assert.equal(voice.fix(lead+heard+'.'),lead+value+'.');
 }
});
test('ambiguous numbers, refusals and extra actions stay untouched',()=>{
 for(const s of ['two thousand or twenty','minus two thousand','twenty five point fifty','twenty twenty five and approve','two thousand cancel','two thousand and','twenty five 20','one two three','zero','two thousand then draw a box','twenty one thousand thousand','two point zero point one','twenty five?']){
  const q='move the ray to '+s;
  assert.equal(voice.fix(q),q);
 }
 for(const q of ['do not move the ray to twenty twenty five','alert me at two thousand','change the text to twenty twenty five','buy gold at two thousand'])assert.equal(voice.fix(q),q);
});
