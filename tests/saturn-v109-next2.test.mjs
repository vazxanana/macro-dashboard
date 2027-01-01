import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {historyPage} from './helpers/setupHistory55.mjs';
import {talk35} from './helpers/talk.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const start='show a trade opportunity';
async function session(t){
 const p=historyPage(),heard=[],routes=[];
 let now=1000,freeze=false,late;
 const s=await talk35(false,{speechChart:()=>p.state,chartState:()=>p.state,frameSize:320,
 setup(w){w.Date=class extends Date{static now(){return now;}};},
 receipt:async q=>{
  const plan=tasks.setupReviewTurn(q,p.env)||tasks.planContext(q,p.env)||tasks.plan(q);
  const kind=plan?.[0]?.kind;routes.push(kind);
  return plan?.length===1&&['setup','setupAnswer','markSetup'].includes(kind)?tasks.run(plan,p.env):{ok:false,text:'Wrong route.'};
 },player:{quiet(){},aloud(text,done){heard.push(text);if(freeze){late=done;freeze=false;}else done(true);return true;}}});
 t.after(()=>{s.live.dispose();assert.deepEqual(p.layers,[]);for(const k of routes)assert.ok(['setup','setupAnswer','markSetup'].includes(k),k);});
 return {...p,...s,heard,routes,late:()=>late(true),expire(){now+=30000;p.setNow(now);},async say(q,hold=false){
  heard.length=0;freeze=hold;await s.voice(q);return heard.join(' ');
 }};
}
async function scan(t,bar={}){
 const p=await session(t);Object.assign(p.bars.at(-2),bar);await p.say(start);return p;
}
test('short lead with tie and an optional preview',async t=>{
 const p=await scan(t);assert.deepEqual(p.heard,['Possible demand retest. Last close 10. Both zones are equally close. Say mark that setup for a preview.']);
});
for(const q of ['show me a tray opportunity','is there a trading opportune tea','walk me through a possible trade set up'])test(q,async t=>{
 const p=await session(t);await p.say(q);assert.deepEqual(p.asked,[start]);assert.deepEqual(p.routes,['setup']);
});
for(const [q,pattern] of [
 ['compare those zones',/2 price units above demand.*2 price units below supply/],
 ["which one's closer",/equally close.*choose supply or demand/i],
 ['did we get any closer',/demand distance 2 to 2.*supply distance 2 to 2/i],
 ['where did both zones form',/Demand.*formed.*UTC.*Supply.*formed.*UTC/],
 ['what would break both',/close below 5.*close above 15.*wick alone/i],
 ['what checks failed',/low 7 touched.*high 11 missed/i],
 ['what candles were used',/49 completed.*forming candle excluded/i],
 ['walk me through both zones',/bullish candle.*needed a bearish/i]
])test(q,async t=>{
 const p=await scan(t);assert.match(await p.say(q),pattern);assert.deepEqual(p.routes,['setup','setupAnswer']);
});
test('closer side switches to other zone',async t=>{
 const p=await scan(t,{close:9});assert.match(await p.say("which one's closer"),/^Demand 5/);
 assert.match(await p.say('now the other one'),/^Supply 12/);
});
test('misheard side clarification retains walkthrough',async t=>{
 const p=await scan(t);assert.match(await p.say('some ply'),/which zone/i);assert.equal(p.asked.length,1);
 assert.match(await p.say('no I meant supply'),/^Supply 12/);
});
test('short side clip',async t=>{
 const p=await scan(t);p.scheduled.get(260)?.();p.heard.length=0;
 for(let i=0;i<30;i++)p.feed(.001,33);
 for(const x of [540,810,1090,970,720,810,690,520])p.feed(x/32768,x);
 for(let i=0;i<23;i++)p.feed(.001,33);
 assert.equal(p.requests.length,2);p.requests.at(-1).finish('demand');await p.flush();assert.match(p.heard[0],/^Demand 5/);
});
test('interrupt to revise side without old tail',async t=>{
 const p=await scan(t);await p.say('demand',true);assert.match(await p.say('wait I meant supply'),/^Supply 12/);
 const log=p.heard.slice();p.late();assert.deepEqual(p.heard,log);
});
test('invalidated demand never earns a distance comparison',async t=>{
 const p=await scan(t,{low:3,close:4});assert.match(p.heard[0],/invalidated.*below 5.*need two intact/i);
});
test('changed candles require a new review',async t=>{
 const p=await scan(t);p.bars.at(-2).high++;
 assert.match(await p.say('compare those zones'),/changed/i);
 assert.match(await p.say('demand'),/fresh/i);
});
for(const event of ['panel','expiry'])test(event+' invalidates voice follow-up',async t=>{
 const p=await scan(t);if(event==='panel')p.state.activeChart++;else p.expire();
 assert.match(await p.say('supply'),/fresh/i);assert.equal(p.asked.length,1);
});
for(const q of ['buy it','approve drawing','mark that setup?','supply then draw','demand [noise]','show a trade opportunity and sell'])test('no dispatch '+q,async t=>{
 const p=await scan(t);await p.say(q);assert.equal(p.asked.length,1);
});
test('engine-recognized transcript keeps original phrasing',async t=>{
 const p=await session(t),q='Can you show me a trading opportunity on this chart?';
 await p.say(q);assert.deepEqual(p.asked,[q]);assert.match(p.heard.join(' '),/mark that setup for a preview/i);
});
test('non-chart target is not substituted',async t=>{
 const p=await session(t),request='show a trade opportunity on EURUSD';
 let reads=0;p.cx.bars=()=>{reads++;return p.bars;};
 const response=await p.say(request);
 assert.deepEqual(p.asked,[request]);
 assert.match(response,/Select the requested chart/);
 assert.equal(reads,0);
 assert.equal(p.state.market,'xau');
});
test('changed panel cannot expose a generic approval',async t=>{
 const p=await scan(t);p.state.activeChart++;await p.say('supply');await p.say('approve drawing');assert.equal(p.asked.length,1);
});

test('the exact setup invitation can preview but never attach or trade',async t=>{
 const p=await scan(t);await p.say('mark that setup');
 assert.deepEqual(p.routes,['setup','markSetup']);assert.equal(p.layers.length,0);
});
test('no invitation when the retest is absent',async t=>{
 const p=await session(t);p.bars.at(-2).close=9;
 assert.doesNotMatch(await p.say(start),/mark that setup/i);
 await p.say('mark that setup');assert.deepEqual(p.routes,['setup']);
});
