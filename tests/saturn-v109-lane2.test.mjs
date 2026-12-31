import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
function page(prices=[10,10,10,12,14,12,10,12,14]){
 const bars=[...prices,999].map((close,i)=>({time:1700000000+i*60,open:10,close,low:5,high:Math.max(20,close)}));
 const layers=[],state={market:'xau',frame:'1m',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 chart:{timeScale:()=>({timeToCoordinate:t=>(t-bars[0].time)/60})},
 series:{priceToCoordinate:p=>200-p,attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 return {bars,layers,state,env,plan};
}
import {talk35} from './helpers/talk.mjs';
const initial='preview a spread between s m a two and s m a three on close with s m a two signal';
async function session(t){
 const p=page([10,10,10,12,14,12,10,12,14,12,10,12,14,12,10,12,14]);let now=1000,hold=false,late;

 p.env.now=()=>now;
 const heard=[],routes=[],s=await talk35(false,{speechChart:()=>p.state,frameSize:320,
  setup(w){w.Date=class extends Date{static now(){return now;}};},
  receipt:async q=>{if(q==='how are you today')return {ok:true,text:'Good morning.'};const steps=p.plan(q);routes.push(steps?.[0]?.kind);return tasks.run(steps,p.env);},
  player:{quiet(){},aloud(text,done){heard.push(text);if(hold){hold=false;late=done;}else done(true);return true;}}});
 t.after(()=>{s.live.dispose();for(const route of routes)assert.equal(route,'spreadTurn');});
 return {...s,...p,heard,expire:()=>now+=30000,late:()=>late(true),async say(q,freeze=false){
  heard.length=0;hold=freeze;await s.voice(q);return heard.join(' ');
 }};
}
const first='annotate the first spread crossing';
async function base(t){
 const p=await session(t);await p.say(initial);return p;
}
async function ready(t){
 const p=await base(t);await p.say(first);await p.say('approve drawing');assert.equal(p.layers.length,1);return p;
}
test('preview rank, direction and target',async t=>{
 const p=await base(t);assert.match(await p.say(first),/preview.*1 of 6.*down.*close 12.*candle only/i);assert.equal(p.layers.length,0);
});
test('matching inset is explicit',async t=>{
 const p=await base(t);await p.say('preview spread oscillator over last fourteen bars');await p.say('approve drawing');
 assert.match(await p.say(first),/candle and oscillator/i);assert.equal(p.layers.length,1);
});
test('explain signed evidence locally then approve',async t=>{
 const p=await base(t);await p.say(first);assert.match(await p.say('why this crossing'),/closed below.*ties 0/i);
 assert.equal(p.asked.length,2);await p.say('approve drawing');assert.equal(p.layers.length,1);
});
test('inspect approved position and fixed sample',async t=>{
 const p=await ready(t);assert.match(await p.say('where is the spread cross hair'),/fixed through.*0 earlier and 5 later/i);
});
test('step forward and revise before approval',async t=>{
 const p=await ready(t);const old=p.layers[0];assert.match(await p.say('next crossing'),/2 of 6.*2 completed bars later/i);
 assert.match(await p.say('next opposite direction crossing'),/3 of 6/i);assert.equal(p.layers[0],old);
 await p.say('approve drawing');assert.notEqual(p.layers[0],old);
});
test('jump and backtrack by spoken count',async t=>{
 const p=await ready(t);assert.match(await p.say('go forward three crossings'),/4 of 6/i);
 assert.match(await p.say('back two crossings'),/2 of 6/i);
});
test('same direction skips opposite crossing',async t=>{
 const p=await ready(t);assert.match(await p.say('next same direction crossing'),/3 of 6/i);
});
test('ambiguous rank clarified',async t=>{
 const p=await ready(t);assert.match(await p.say('spread cursor crossing two or three'),/which crossing/i);
 assert.equal(p.asked.length,3);assert.match(await p.say('three'),/3 of 6/i);
});
test('correct first annotation by rank',async t=>{
 const p=await base(t);await p.say(first);assert.match(await p.say('no I meant crossing four'),/4 of 6/i);
});
test('back to original cancels pending move',async t=>{
 const p=await ready(t);await p.say('next crossing');assert.match(await p.say('previous crossing'),/no move pending/i);
});
test('cancel pending annotation',async t=>{
 const p=await base(t);await p.say(first);await p.say('discard annotation');assert.equal(p.asked.at(-1),'cancel spread annotation');
 assert.equal(p.layers.length,0);
});
test('interruption revokes readback and late callback',async t=>{
 const p=await base(t);await p.say(first,true);await p.say('approve drawing');p.late();await p.say('approve drawing');
 assert.equal(p.layers.length,0);await p.say('review preview');await p.say('approve drawing');assert.equal(p.layers.length,1);
});
test('rapid correction replaces interrupted readback',async t=>{
 const p=await base(t);await p.say(first,true);assert.match(await p.say('wait I meant crossing two'),/2 of 6/i);
 const log=p.heard.slice();p.late();assert.deepEqual(p.heard,log);
});
test('return to casual chat after approval',async t=>{
 const p=await ready(t);assert.match(await p.say('how are you today'),/good morning/i);
});
test('chat cannot silently reauthorize a pending edit',async t=>{
 const p=await base(t);await p.say(first);await p.say('how are you today');await p.say('approve drawing');assert.equal(p.layers.length,0);
});
for(const q of ['yes','please approve drawing','approve drawing [noise]','next then approve drawing'])test('block '+q,async t=>{
 const p=await base(t);await p.say(first);await p.say(q);assert.equal(p.asked.length,2);assert.equal(p.layers.length,0);
});
test('approved explanation uses confirmed evidence',async t=>{
 const p=await ready(t);assert.match(await p.say('what crossed'),/closed below/i);assert.equal(p.asked.length,3);
});
test('correction by bare number keeps preview mode',async t=>{
 const p=await base(t);await p.say(first);assert.match(await p.say('actually three'),/3 of 6/i);
});
test('clarification can return to ordinary chat',async t=>{
 const p=await ready(t);await p.say('spread cursor crossing two or three');assert.match(await p.say('how are you today'),/good morning/i);
});
test('a brief rank is only used while clarifying',async t=>{
 const p=await ready(t);await p.say('spread cursor crossing two or three');p.scheduled.get(260)?.();
 for(let i=0;i<30;i++)p.feed(.001,33);
 for(const x of [540,810,1090,970,720,810,690,520])p.feed(x/32768,x);
 for(let i=0;i<23;i++)p.feed(.001,33);
 p.requests.at(-1).finish('three');await p.flush();assert.equal(p.asked.at(-1),'spread cursor crossing 3');
});
for(const change of ['time','panel'])test('invalidate on '+change,async t=>{
 const p=await base(t);await p.say(first);if(change==='time')p.expire();else p.state.activeChart++;
 await p.say('approve drawing');assert.equal(p.layers.length,0);assert.equal(p.asked.length,2);
});

for(const prompt of [first,'preview spread oscillator over last fourteen bars'])test('spoken approval question leaves chart untouched for '+prompt,async t=>{
 const p=await base(t);await p.say(prompt);
 const before=p.asked.length;
 await p.say('approve drawing?');
 assert.equal(p.layers.length,0);
 assert.equal(p.asked.length,before);
});
test('approved annotation can recall precise close and date without opening another preview',async t=>{
 const p=await ready(t),n=p.asked.length;
 assert.match(await p.say('what price did you mark'),/12/);
 assert.match(await p.say('when was that crossing'),/20 seconds past 10 18 P M U T C/);
 assert.match(await p.say('how many crossings are there'),/6/);
 assert.match(await p.say('which way did it cross'),/down/i);
 assert.equal(p.asked.length,n);
 assert.equal(p.layers.length,1);
});

test('UTC speech handles seconds without shifting minutes into hours',async()=>{
 const {spoken}=createRequire(import.meta.url)('../assets/companion-live.js');
 for(const [clock,words] of [['00:00:01','1 second past midnight'],['12:00:00','noon'],['14:03:09','9 seconds past 2 oh 3 P M'],['21:04','9 oh 4 P M']])
  assert.equal(spoken(clock+' UTC').join(' '),words+' U T C.');
});
