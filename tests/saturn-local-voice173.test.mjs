import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

function grid(){
 const p=historyPage(),two=historyPage(),three=historyPage();
 const pages=[p,two,three];
 p.state.layout=3;
 p.state.market='xag';
 p.env.drawingChart=state=>pages[state.activeChart-1].cx;
 for(const page of pages){
   page.reads=0;
   page.cx.bars=()=>{page.reads++;return page.bars;};
 }
 async function say(q,pattern){
   const req=tasks.chartRequest(q,p.env);
   assert.equal(req.owns(),true,q);
   const result=await tasks.run(req.review(),p.env);
   assert.match(result.text,pattern,q);
   assert.equal(p.state.activeChart,1);
   assert.ok(pages.every(a=>!a.layers.length));
   return result;
 }
 return {p,two,three,say};
}
const request='show a trade opportunity on gold one hour and explain why';
import voice from '../assets/saturn-voice.js';

test('conversational options keep rank separate from chart identity',async()=>{
 const {p,two,three,say}=grid();
 await say(request,/Select the requested chart/);
 const hear=(q,re)=>say(voice.fix(q),re);
 await hear('Hey Saturn, um, list my scan choices keeping the ticker and time frame',/1\. panel 2.*2\. panel 3/s);
 await hear('Talk me through my scan alternatives one by one',/Option 1 is panel 2/);
 await hear('Read me the next scan choice aloud',/Option 2 is panel 3/);
 await hear('What does that scan option change?',/Option 2 is panel 3/);
 await hear('Compare that scan choice against the previous one',/Panel • 3 vs 2/);
 await hear('Compare scan choices one versus option two',/Panel • 2 vs 3/);
 await hear('Could we pick scan option one, sorry two',/Would use panel 3/);
 await hear('Use this scan choice？',/Would use panel 3/);
 await hear('Go with pannel three from the scan choices, actually two',/Requested panel 2/);
 assert.equal(p.reads+two.reads+three.reads,0);
});

test('a question or tentative spoken repair can only preview',()=>{
 assert.equal(voice.fix('What if we use the second scan choice, actually the first option'),'preview scan option 1');
 assert.equal(voice.fix('Choose scan option one, make that three?'),'preview scan option 3');
 assert.equal(voice.fix('For my scan, go with option two, sorry, the third option'),'use scan option 3');
 assert.equal(voice.fix('Try the fourth scan alternative'),'preview scan option 4');
 assert.equal(voice.fix('Read me scan choice number two'),'read scan option 2');
 assert.equal(voice.fix('Go back to the prior scan choice'),'read the previous scan option');
});

test('crossed corrections, action tails, negation and unsupported choices remain untouched',()=>{
 for(const q of ['Use scan option two, actually panel one','Use scan option two and execute',
  'Use scan option five','Choose option two','Choose scan option one or two',
  'Do not choose scan option two','Choose scan option two, actually three and switch panels',
  'Pick scan option one, sorry two, sorry three, sorry four, sorry two']){
  assert.equal(voice.fix(q),q);
 }
});
