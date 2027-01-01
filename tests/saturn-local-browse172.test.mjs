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
const spoken=r=>tasks.dueSpeechLead(r,r.text);
test('read alternatives aloud, keep selection separate from the request and compare by position',async()=>{
 const {p,two,three,say}=grid();
 await say(request,/Select the requested chart/);
 const first=await say('walk me through my scan options one at a time',/Option 1 is panel 2.*ties/);
 assert.match(spoken(first),/1-hour.*unchanged/);
 assert.equal(tasks.dueSpeechLead(first,first.text+'!'),null);
 const second=await say('next scan option',/Option 2 is panel 3/);
 assert.match(spoken(second),/matches everything/);
 await say('why is this scan option ranked here?',/Panel number breaks the tie/);
 const pair=await say('compare this scan option with the previous one',/Panel • 3 vs 2/);
 assert.match(spoken(pair),/Option 2.*Option 1.*Name the option number/);
 await say('use this scan option',/numbered scan option first/);
 await say('read scan option two aloud',/Option 2 is panel 3/);
 await say('use that scan option?',/Would use panel 3/);
 await say('use this scan option',/Requested panel 3.*all checks/);
 assert.equal(p.reads+two.reads+three.reads,0);
});
test('preview changes spoken focus and invalidates queued choices without extending the scan',async()=>{
 const {p,say}=grid();
 await say(request,/Select the requested chart/);
 assert.match(spoken(await say('show scan alternatives',/closest options tie/)),/tie for closest/);
 await say('read the first scan option',/Option 1 is panel 2/);
 const stale=tasks.chartRequest('use this scan option',p.env).review();
 assert.match(spoken(await say('preview scan option three',/Would use panel 1/)),/Preview only.*changes the market/);
 assert.equal((await tasks.run(stale,p.env)).ok,false);
 await say('next scan option',/selection is unchanged/);
 await say('repeat the current scan option',/Option 3 is panel 1/);
 p.setNow(121000);
 await say('use this scan option',/expired/);
});
test('a hidden panel cannot be chosen by reference',async()=>{
 const {two,say}=grid();
 await say(request,/Select the requested chart/);
 await say('read my scan options',/Option 1 is panel 2/);
 two.cx.visible=()=>false;
 await say('use the current scan option',/check the current panels/);
});
