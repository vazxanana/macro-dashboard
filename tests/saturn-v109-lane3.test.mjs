import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {historyPage} from './helpers/setupHistory55.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const scan='show a trade opportunity';
async function page(bar={}){
 const p=historyPage();Object.assign(p.bars.at(-2),bar);p.first=await p.ask(scan);assert.ok(p.first.ok,p.first.text);return p;
}
test('misspellings stay in chart planning with or without context',async()=>{
 for(const q of ['show a trade oppurtunity','show me a trade oppertunity','show a trade oportunity','show a trade opportunty','show a trade opportuntiy','show a trade opportuity','show a traed opportunity']){
 const p=historyPage();for(const route of [tasks.plan(q),tasks.planContext(q,p.env)]){
 assert.deepEqual(route,[{do:'chartDrawing',kind:'setup'}]);assert.match((await tasks.run(route,p.env)).text,/Both zones are equally close/);}
 }
});
test('natural voice requests need no drawing adapter and never create a note',async()=>{
 const p=historyPage();delete p.cx.series;
 for(const q of ['Hey Saturn, can you walk me through a possible trading opportunity on this chart right now?', 'is there an opportunity for a trade here?', 'What are the latest trading opportunities available?', 'I want to see a trade opportunity']){
 const r=await p.ask(q);assert.ok(r.ok,q+' '+r.text);assert.match(r.text,/Panel 1.*UTC.*close below 5.*close above 15/);assert.equal(r.go,null);}
 assert.deepEqual(p.layers,[]);
});
test('negated, compound and unrelated requests do not start opportunity scan',()=>{
 for(const q of ['do not show me a trade opportunity','show a trade opportunity and buy','show a trade opportunity then save a note','show job opportunities','show a trade opportunity on an unknown market']){
 assert.equal(tasks.setupReviewTurn(q,historyPage().env),null);}
});
test('an explicitly requested instrument never borrows the selected chart candles',async()=>{
 const p=historyPage();let reads=0;
 p.cx.bars=()=>{reads++;return p.bars;};
 const result=await tasks.run(tasks.setupReviewTurn('show a trade opportunity on EURUSD',p.env),p.env);
 assert.equal(result.ok,false);
 assert.match(result.text,/EUR\/USD.*Select the requested chart.*No chart was switched or scanned/);
 assert.equal(reads,0);
 assert.deepEqual(p.layers,[]);
});
test('tie and exact proximity distinguish threshold from confirmation',async()=>{
 const p=await page();assert.match(p.first.text,/Close is 2 price units above demand.*2 price units below supply.*equally close/);
 assert.match((await p.ask('explain the closer zone')).text,/Choose supply or demand/);
});
test('closer demand, side switching and legacy focus',async()=>{
 const p=await page({close:9});assert.match(p.first.text,/Demand is closer by 2/);
 assert.match((await p.ask('walk me through the nearer side')).text,/Demand 5 to 8 formed/);
 assert.match((await p.ask('explain the other side')).text,/Supply 12 to 15 formed/);
 assert.match((await p.ask('what would invalidate it')).text,/above 15/);
});
test('close inside supply has zero distance',async()=>{
 const p=await page({high:14,close:13});assert.match((await p.ask('compare the two distances')).text,/zero inside.*boundary of supply.*Supply is closer by 5/);
});
test('previous close comparison measures both distances on fixed boundaries',async()=>{
 const p=await page({close:11});assert.match((await p.ask('did price move closer')).text,/Demand distance 2 → 3.*1 farther.*Supply distance 2 → 1.*1 closer/);
});
test('closing break explicitly invalidates demand and prevents comparison',async()=>{
 const p=await page({low:3,close:4});assert.match(p.first.text,/Demand none found intact after the closing break.*Invalidated by a close at 4 below 5.*Need two intact/s);
 assert.match((await p.ask('what data is missing')).text,/Invalidated by a close/);
});
test('wick beyond demand and close exactly at supply edge remain distinct',async()=>{
 const p=await page({low:3,high:16,close:15});
 assert.match((await p.ask('what invalidates each side')).text,/wick passed it without a closing break.*close equals the edge/);
});
test('both dated pivots include respective departure closes',async()=>{
 const p=await page();assert.match((await p.ask('show both pivots')).text,/Pivot low 5, departure close 11 at .*UTC above 10.*Pivot high 15, departure close 9 at .*UTC below 10/);
});
test('walkthrough gives both checks and excludes forming values',async()=>{
 const p=await page();p.bars.at(-1).high=900;
 const r=await p.ask('walk me through it');assert.match(r.text,/Previous close 10.*low 7 touched.*high 11 missed/);assert.doesNotMatch(r.text,/900/);assert.deepEqual(p.layers,[]);
});
test('no pivots reports requirements instead of inventing distances',async()=>{
 const p=historyPage();for(const b of p.bars)Object.assign(b,{low:9,high:11,open:10,close:10});
 await p.ask(scan);assert.match((await p.ask('what data is missing')).text,/Demand .*No qualifying zone.*Supply .*No qualifying zone.*pivot wick/);
});
test('short, malformed and unavailable data explain blockers',async()=>{
 const p=historyPage();p.bars.splice(0,160);assert.match((await p.ask(scan)).text,/Found 40.*Missing 10/);
 const b=historyPage();b.bars.at(-4).low=NaN;assert.match((await b.ask(scan)).text,/invalid prices/);
 const c=historyPage();c.cx.visible=()=>false;assert.match((await c.ask(scan)).text,/visible chart/);
});
test('irregular time spacing disclosed without inventing reason',async()=>{
 const p=historyPage();p.bars.at(-5).time++;assert.match((await p.ask(scan)).text,/2 irregular intervals.*Session breaks or missing bars/);
});
test('queued walkthrough binds review, panel, candles and expiry',async()=>{
 for(const change of [p=>p.ask(scan),p=>p.state.activeChart=2,p=>p.bars.at(-1).time++,p=>p.bars.at(-2).high++,p=>p.setNow(31000),p=>p.cx.visible=()=>false]){
 const p=await page(),step=tasks.planContext('walk me through it',p.env);await change(p);assert.equal((await tasks.run(step,p.env)).ok,false);}
});
test('read-only comparison keeps explicit setup approval separate',async()=>{
 const p=await page();await p.ask('mark that setup');await p.ask('compare the two distances');assert.deepEqual(p.layers,[]);
 assert.ok((await p.ask('approve drawing')).ok);assert.equal(p.layers.length,1);
});
