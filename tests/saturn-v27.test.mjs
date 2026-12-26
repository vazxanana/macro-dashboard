import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
async function talk27(fail=false,options={}){
 const elements=[];const el=()=>({dataset:{},style:{setProperty(){}},append(...a){this.children=a},prepend(){},setAttribute(){},toggleAttribute(){},remove(){}});
 let port;const asked=[],requests=[];const spoken=[],scheduled=new Map(),track={addEventListener(){},stop(){}};
 const w={AureumPetTasks:Tasks27,document:{createElement(){const e=el();elements.push(e);return e}},navigator:{mediaDevices:{getUserMedia:async()=>({getAudioTracks:()=>[track],getTracks:()=>[track]})}},
  MutationObserver:class{observe(){}},addEventListener(){},removeEventListener(){},clearInterval(){},
  setTimeout(fn,ms){scheduled.set(ms,fn);return ms},clearTimeout(ms){scheduled.delete(ms)},btoa,AbortSignal,AbortController,
  fetch:(_,o)=>new Promise(resolve=>requests.push({audio:JSON.parse(o.body).audio,signal:o.signal,finish:(text,status=200,delay)=>resolve({ok:status===200,status,headers:{get:()=>delay},json:async()=>({text})})})),
  AudioContext:class{state='running';audioWorklet={addModule:async()=>{}};async resume(){}async close(){}createGain(){return {gain:{},connect(){}}}createMediaStreamSource(){return {connect(){}}}},
  AudioWorkletNode:class{constructor(){this.port=port={}}connect(n){return n}disconnect(){}}
 };
 options.setup?.(w,track);w.window=w;runInNewContext(readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8'),w);
 const form=el(),v=options.player||{quiet(){},aloud(t,done){spoken.push(t);done(true);return true}};
 const live=w.AureumCompanionLive.mount({chartState:options.chartState,onChart:options.onChart||(()=>true),root:el(),panel:el(),chat:el(),hello:el(),form,face:()=>'',voice:()=>v,alive:options.alive||(()=>true),busy:options.busy||(()=>false),stop:options.stop,status(){},ask:async (q,check)=>{asked.push(q);if(fail)throw Error('private details');live.reply(options.ask?await options.ask(q,check):'Done.')}});
 const flush=()=>new Promise(r=>setImmediate(r));
 const start=async()=>{form.children[0].onclick();await flush();scheduled.get(260)?.();spoken.length=0;};
 const speak=()=>{for(let i=0;i<80;i++)port.onmessage({data:{rms:i<25?.09:0,pcm:new Int16Array(320)}});};
 if(!options.manual)await start();
 const voice=async text=>{scheduled.get(260)?.();spoken.length=0;speak();requests.at(-1).finish(text);await flush();return spoken.join(' ');};
 return {live,asked,requests,spoken,flush,start,speak,voice,track,scheduled,elements,tap:()=>form.children[0].onclick(),mute:()=>elements.find(e=>e.className==="ac-live-mute").onclick(),feed:(r,x)=>port.onmessage({data:{rms:r,pcm:new Int16Array(320).fill(x)}})};
}
import {createRequire} from 'node:module';
const Tasks27=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function grid27(commands=[],opts={}){
 const calls=[],env={now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),chart:(market,frame)=>{calls.push({do:'chart',market,frame});return 'OK'},desk:s=>{calls.push(s);return 'OK'}};
 const f=await talk27(false,{ask:async (q,check)=>{const steps=Tasks27.plan(q),r=await (check?Tasks27.runVoicePreview(steps,env,check):Tasks27.run(steps,env));assert.ok(r.ok,r.text);return r.text},...opts});
 for(const q of ['Start voice setup for gold one hour','Add EMA 20',...commands])await f.voice(q);
 const apply=async(expected,tail='')=>{
  assert.deepEqual(f.asked,[]);await f.voice('Preview voice comparison'+tail);assert.equal(f.asked.length,1);
  assert.deepEqual(calls,[]);await f.voice('Apply chart setup');
  assert.deepEqual(calls.filter(s=>s.do==='ind').map(s=>[s.market,s.frame,s.list[0].n]),expected);f.live.dispose();
 };
 return {...f,calls,apply};
}
const setup27=['Add voice panel silver 4h','Add EMA 19','Add EMA 21'];
test('Jointly assign distinct periods preserving family order and original draft slots',async()=>{
 const f=await grid27(setup27);assert.match(await f.voice('Solve voice periods within 3 bars'),/ema 19 to 16.*ema 21 to 24/i);
 await f.voice('Stage voice periods');assert.deepEqual(f.asked,[]);await f.voice('Preview voice comparison');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list.map(y=>y.n)),[[20,16,24],[5,4,6]]);f.live.dispose();
});
test('Find the minimum tolerable deviation without widening the limit automatically',async()=>{
 const f=await grid27(setup27);assert.match(await f.voice('Solve voice periods within 1 bar'),/limit is 3 bars/);assert.match(await f.voice('Stage voice periods'),/Solve again/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Expose equal-cost alternatives and require selection before staging',async()=>{
 const f=await grid27(['Add voice panel gold 4h','Add RSI 14']);
 assert.match(await f.voice('Solve voice periods within 2 bars'),/rsi 14 to 12.*rsi 14 to 16/i);
 assert.match(await f.voice('Stage voice periods'),/Choose shorter/);await f.voice('Stage voice periods longer');
 assert.match(await f.voice('Read voice comparison'),/rsi 16.*rsi 4/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Goal requirements that cannot convert remain fixed regardless of budget',async()=>{
 const f=await grid27(['Add RSI 14','Save voice study goal','Add voice panel gold 4h']);
 assert.match(await f.voice('Solve voice periods within 99 bars protecting goal'),/No ordered fit/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Draft changes invalidate the prior proposal even when compatible',async()=>{
 const f=await grid27([...setup27,'Solve voice periods within 3 bars','Add RSI 16']);assert.match(await f.voice('Stage voice periods'),/Solve again/);f.live.dispose();
});
test('An entire period assignment can be undone without moving secondary panels',async()=>{
 const f=await grid27([...setup27,'Solve voice periods within 3 bars','Stage voice periods','Undo voice edit']);
 assert.match(await f.voice('Read voice setup'),/ema 19.*ema 21/i);assert.match(await f.voice('List voice panels'),/silver 4 hours/i);f.live.dispose();
});
const ratio27=['Add SMA 30','Add voice panel silver 4h'];
test('Preserve exact ratios across indicator families and chart intervals',async()=>{
 const f=await grid27([...ratio27,'Solve voice periods within 6 bars preserving ratios','Stage voice periods shorter']);
 await f.voice('Preview voice comparison');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(s=>s.list.map(y=>y.n)),[[16,24],[4,6]]);f.live.dispose();
});
test('Minimum budget accounts for coupled periods instead of rounding independently',async()=>{
 const f=await grid27(ratio27);assert.match(await f.voice('Solve voice periods within 2 bars preserving ratios'),/limit is 6 bars/);
 assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Protecting an anchor forbids changing the whole ratio set',async()=>{
 const f=await grid27(['Save voice study goal',...ratio27]);assert.match(await f.voice('Solve voice periods within 10 bars protecting goal preserving ratios'),/No exact proportional/);f.live.dispose();
});
test('Convert proposed changes into duration impact and flag lost goal requirements',async()=>{
 const f=await grid27([...ratio27,'Save voice study goal','Solve voice periods within 6 bars preserving ratios']);
 const s=await f.voice('Inspect voice periods longer');assert.match(s,/240 minutes longer.*360 minutes longer.*lose goal studies.*ema 20.*sma 30/i);
 assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Inspect individual panel output before selecting between tied solutions',async()=>{
 const f=await grid27([...ratio27,'Solve voice periods within 6 bars preserving ratios']);
 assert.match(await f.voice('Inspect voice periods longer on panel 2'),/silver 4 hours.*ema 6.*sma 9/i);
 assert.match(await f.voice('Inspect voice periods shorter on panel 2'),/ema 4.*sma 6/i);
 assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Compare fixed-chart adjustment cost against moving intervals',async()=>{
 const f=await grid27([...ratio27,'Solve voice periods within 6 bars preserving ratios']);
 assert.match(await f.voice('Compare voice periods'),/2 changes, maximum 6 bars, total 10 bars.*change 1 panel interval/);
 assert.deepEqual(f.asked,[]);f.live.dispose();
});
const mixed27=['Add RSI 14','Add voice panel silver 1m','Add voice panel gold 4h'];
test('Joint search moves only the overflow panel and adjusts another study within budget',async()=>{
 const f=await grid27(mixed27);
 assert.match(await f.voice('Balance voice tradeoffs within 2 bars'),/Options found, 2.*changed, 1.*adjustment, 2 bars/);
 assert.match(await f.voice('Read voice tradeoff 1'),/rsi 12.*silver 5 minutes.*rsi 144.*gold 4 hours.*rsi 3/i);
 assert.match(await f.voice('Read voice tradeoff 2'),/rsi 16.*rsi 192.*rsi 4/i);
 assert.deepEqual(f.asked,[]);await f.voice('Preview voice tradeoff 2');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list.map(y=>y.n)),[[20,16],[240,192],[5,4]]);f.live.dispose();
});
test('Protecting the original goal forces two panel changes rather than changing a required study',async()=>{
 const f=await grid27([...mixed27,'Save voice study goal']);
 assert.match(await f.voice('Balance voice tradeoffs within 2 bars protecting goal'),/changed, 2.*adjustment, 0 bars/);f.live.dispose();
});
test('A visible incompatible locked chart cannot be silently moved',async()=>{
 const f=await grid27(mixed27,{chartState:()=>({market:'silver',frame:'1m',ready:true})});
 assert.match(await f.voice('Balance voice tradeoffs within 2 bars keeping active chart'),/No combination fits/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Changing the draft after evaluating a combined plan blocks approval and preserves edits',async()=>{
 const f=await grid27([...mixed27,'Balance voice tradeoffs within 2 bars','Add SMA 50']);
 assert.match(await f.voice('Preview voice tradeoff 1'),/Recalculate/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('A combined solution warns about changed goal requirements',async()=>{
 const f=await grid27([...mixed27,'Save voice study goal','Balance voice tradeoffs within 2 bars']);
 assert.match(await f.voice('Read voice tradeoff 1'),/Lost goal studies, rsi 14/i);f.live.dispose();
});
const choices27=[...mixed27,'Balance voice tradeoffs within 2 bars'];
test('Expose efficient alternatives without a dominated higher-cost configuration',async()=>{
 const f=await grid27(choices27);
 assert.match(await f.voice('Compare voice tradeoffs'),/Options 1 through 2, panel changes 1, total bars 2.*Option 3, panel changes 2, total bars 0/);
 assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Apply simultaneous movement and total edit limits through approval',async()=>{
 const f=await grid27(choices27);await f.voice('Limit voice tradeoffs to 2 panel changes and 0 total bars');
 await f.voice('Preview voice tradeoff 1');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>[x.frame,...x.list.map(y=>y.n)]),[['1h',20,14],['5m',240,168],['30m',40,28]]);f.live.dispose();
});
test('Quantify an infeasible total budget without discarding options',async()=>{
 const f=await grid27(choices27);
 assert.match(await f.voice('Limit voice tradeoffs to 1 panel change and 1 total bar'),/Minimum total adjustment.*2 bars/);
 assert.match(await f.voice('Read voice tradeoff 2'),/rsi 16/i);
 assert.match(await f.voice('Limit voice tradeoffs to 0 panel changes and 2 total bars'),/At least 1 panel/);f.live.dispose();
});
test('Explain only the meaningful differences between competing options',async()=>{
 const f=await grid27([...choices27,'Compare voice tradeoffs']);const result=await f.voice('Explain voice tradeoff 1 versus 3');
 assert.match(result,/Panel 3.*rsi 12 versus rsi 14.*2 versus 0 bars/i);assert.doesNotMatch(result,/Panel 2|ema 20/i);f.live.dispose();
});
test('Reverse a filter without reconstructing the comparison',async()=>{
 const f=await grid27([...choices27,'Limit voice tradeoffs to 2 panel changes and 0 total bars','Restore voice tradeoffs']);
 assert.match(await f.voice('Read voice tradeoff 2'),/rsi 16/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
async function repeat27(f){
 for(const q of ['Discard voice setup','Start voice setup for gold one hour then add EMA 20',...choices27,'Compare voice tradeoffs'])await f.voice(q);
}
test('Learn one explicit comparison priority per draft and replace a corrected vote',async()=>{
 const f=await grid27([...choices27,'Compare voice tradeoffs','Learn voice tradeoff 3 over 1','Learn voice tradeoff 1 over 3']);
 assert.match(await f.voice('Review comparison preferences'),/chart changes, 1.*period changes, 0.*No clear/i);
 assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Reject tied or missing evidence without inferring a preference',async()=>{
 const f=await grid27([...choices27,'Learn voice tradeoff 1 over 2','Learn voice tradeoff 2 over 7']);
 assert.match(await f.voice('Review comparison preferences'),/chart changes, 0.*period changes, 0/i);f.live.dispose();
});
test('Recognize a repeated priority, surface a better alternative and avoid automatic execution',async()=>{
 const f=await grid27([...choices27,'Compare voice tradeoffs','Learn voice tradeoff 3 over 1']);
 await repeat27(f);await f.voice('Learn voice tradeoff 3 over 2');assert.match(await f.voice('Recommend voice tradeoff'),/option 3.*smaller period changes/i);
 assert.match(await f.voice('Balance voice tradeoffs within 2 bars'),/Another layout/);assert.deepEqual(f.asked,[]);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('No preference and same-cost alternatives produce clarification rather than an arbitrary selection',async()=>{
 const f=await grid27(choices27);assert.match(await f.voice('Recommend voice tradeoff'),/Equally suitable/);
 await f.voice('Compare voice tradeoffs');assert.match(await f.voice('Recommend voice tradeoff'),/No clear preference/);f.live.dispose();
});
test('Goal conflicts and visible chart restrictions take priority over recommendation',async()=>{
 const state={market:'gold',frame:'4h',ready:true};const f=await grid27([...mixed27,'Save voice study goal','Balance voice tradeoffs within 2 bars','Compare voice tradeoffs'],{chartState:()=>state});
 assert.match(await f.voice('Recommend voice tradeoff'),/No listed option/);state.frame='1h';assert.match(await f.voice('Recommend voice tradeoff'),/option 3/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Undo, forget and page isolation do not expose chart data',async()=>{
 const f=await grid27([...choices27,'Compare voice tradeoffs','Learn voice tradeoff 3 over 1']);await repeat27(f);await f.voice('Learn voice tradeoff 3 over 1');
 f.live.end();await f.start();const s=await f.voice('Undo comparison preference');assert.match(s,/period changes, 1/i);assert.doesNotMatch(s,/gold|silver|ema|rsi/i);
 const g=await talk27();assert.match(await g.voice('Review comparison preferences'),/period changes, 0/i);
 await f.voice('Forget comparison preferences');assert.match(await f.voice('Review comparison preferences'),/period changes, 0/i);g.live.dispose();f.live.dispose();
});
const clarify27=[...choices27,'Compare voice tradeoffs','Recommend voice tradeoff'];
test('Resolve an unclear preference in conversation without training the long-term ranking',async()=>{
 const f=await grid27(clarify27);assert.match(await f.voice('Prefer smaller period changes'),/option 3/i);
 assert.match(await f.voice('Review comparison preferences'),/chart changes, 0.*period changes, 0/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Resolve a second tie using a one-off preference for lower periods',async()=>{
 const f=await grid27(clarify27);assert.match(await f.voice('Prefer fewer chart changes'),/Equally suitable/);
 assert.match(await f.voice('Prefer shorter periods'),/option 1/i);assert.match(await f.voice('Read recommended comparison'),/rsi 12/i);f.live.dispose();
});
test('Explain the basis for a choice and preview by reference with separate approval',async()=>{
 const f=await grid27([...clarify27,'Prefer smaller period changes']);
 assert.match(await f.voice('Why that comparison'),/Eligible choices, 3 of 3/);
 await f.voice('Preview recommended comparison');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.frame),['1h','5m','30m']);f.live.dispose();
});
test('Changing focus invalidates a recommendation even without an explicit lock',async()=>{
 const state={ready:true,market:'gold',frame:'1h'};
 const f=await grid27([...clarify27,'Prefer smaller period changes'],{chartState:()=>state});state.frame='4h';
 assert.match(await f.voice('Preview recommended comparison'),/fresh recommendation/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Re-ranking choices invalidates the old reference instead of selecting a new option by index',async()=>{
 const f=await grid27([...clarify27,'Prefer smaller period changes','Restore voice tradeoffs']);
 assert.match(await f.voice('Preview recommended comparison'),/fresh recommendation/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('A goal missing from the original draft cannot be treated as satisfied',async()=>{
 const f=await grid27(['Add SMA 30','Save voice study goal','Remove voice step 2',...choices27]);
 assert.match(await f.voice('Recommend voice tradeoff'),/lacks required goal/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
const scaled27=['Add RSI 14','Save voice study goal','Discard voice setup','Start voice setup for gold 15m','Scale voice study goal','Add voice panel silver 4h'];
test('Explain the goal on another interval with the complete compatible set',async()=>{
 const f=await grid27(scaled27);const s=await f.voice('Explain voice goal conversion');
 assert.match(s,/ema 80 present.*rsi 56 present.*Exact intervals.*5 minutes.*1 hour/i);assert.doesNotMatch(s,/4 hours/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Protect the translated goal and verify exact nominal durations through approval',async()=>{
 const f=await grid27([...scaled27,'Balance voice tradeoffs within 8 bars protecting goal']);
 await f.voice('Preview voice tradeoff 1');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(x=>[x.frame,...x.list.map(y=>y.n)]),[['15m',80,56],['1h',20,14]]);f.live.dispose();
});
test('Reject a recommendation that would drop a converted goal study and explain the loss',async()=>{
 const f=await grid27([...scaled27,'Balance voice tradeoffs within 8 bars']);
 assert.match(await f.voice('Read voice tradeoff 1'),/Lost goal studies, rsi 56/i);
 assert.match(await f.voice('Recommend voice tradeoff'),/No listed option/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Identify fractional conversion rather than silently ignoring an incompatible goal',async()=>{
 const f=await grid27(['Add RSI 14','Save voice study goal','Change voice draft interval to 4h','Add voice panel silver 1h','Balance voice tradeoffs within 2 bars']);
 assert.match(await f.voice('Recommend voice tradeoff'),/rsi 14 needs fractional bars/i);
 assert.match(await f.voice('Read voice tradeoff 1'),/Unmatched goal/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Explain disjoint focus and goal choices with independent counts',async()=>{
 const f=await grid27([...mixed27,'Save voice study goal','Balance voice tradeoffs within 2 bars','Compare voice tradeoffs'],{chartState:()=>({market:'gold',frame:'4h',ready:true})});
 assert.match(await f.voice('Recommend voice tradeoff'),/Goal-compatible options, 1.*Focus-compatible options, 2.*Different options/);f.live.dispose();
});
const pinned27=frame=>({chartState:()=>({market:'silver',frame,ready:true,indicators:[]})});
test('Compute minimum joint budget for a locked fast panel without weakening the limit',async()=>{
 const f=await grid27(mixed27,pinned27('1m'));
 const s=await f.voice('Balance voice tradeoffs within 2 bars keeping active chart');
 assert.match(s,/Smallest feasible limit.*4 bars per study/);assert.match(s,/Releasing focus alone/);
 await f.voice('Preview voice tradeoff 1');assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Account for ordered periods competing for scarce slots when diagnosing a budget',async()=>{
 const f=await grid27(['Add EMA 19','Add EMA 21','Add voice panel silver 1m'],pinned27('1m'));
 assert.match(await f.voice('Balance voice tradeoffs within 4 bars keeping active chart'),/5 bars per study/);
 assert.match(await f.voice('Balance voice tradeoffs within 5 bars keeping active chart'),/Options found/);f.live.dispose();
});
test('Diagnose immovable goal periods and distinguish relaxing either constraint',async()=>{
 const f=await grid27(['Save voice study goal','Add voice panel silver 1m'],pinned27('1m'));
 const s=await f.voice('Balance voice tradeoffs within 4 bars protecting goal keeping active chart');
 assert.match(s,/limit alone cannot solve/);assert.match(s,/Releasing focus alone/);assert.match(s,/Allowing goal changes alone/);assert.match(s,/locked 1 minute.*ema 20/i);
 assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Never claim goal edits alone would solve an insufficient bar allowance',async()=>{
 const f=await grid27(['Save voice study goal','Add voice panel silver 1m'],pinned27('1m'));
 const s=await f.voice('Balance voice tradeoffs within 2 bars protecting goal keeping active chart');
 assert.doesNotMatch(s,/Allowing goal changes alone/);assert.match(s,/Releasing focus alone/);f.live.dispose();
});
test('Identify a protected study that forces incompatible intervals on repeated markets',async()=>{
 const f=await grid27(['Add EMA 999','Add RSI 13','Save voice study goal','Add voice panel gold 4h']);
 const s=await f.voice('Balance voice tradeoffs within 3 bars protecting goal');
 assert.match(s,/limit alone cannot solve/);assert.match(s,/Allowing goal changes alone/);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Identify when neither constraint alone can repair a joint failure',async()=>{
 const f=await grid27(['Add EMA 999','Add RSI 13','Save voice study goal','Add voice panel gold 4h','Add voice panel silver 1m'],pinned27('1m'));
 const s=await f.voice('Balance voice tradeoffs within 3 bars protecting goal keeping active chart');
 assert.match(s,/Both focus and goal constraints/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
const fail27=['Add voice panel silver 1m','Balance voice tradeoffs within 2 bars keeping active chart'];
test('Follow up on a failure at the exact minimum while retaining focus through approval',async()=>{
 const f=await grid27(fail27,pinned27('1m'));
 assert.match(await f.voice('Retry comparison constraints at minimum'),/Temporary search, 4 bars.*Options found/);
 assert.deepEqual(f.asked,[]);await f.voice('Preview voice tradeoff 1');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>[x.frame,x.list[0].n]),[['1h',16],['1m',960]]);f.live.dispose();
});
test('Releasing only focus keeps protected goal periods and original budget',async()=>{
 const f=await grid27(['Save voice study goal',fail27[0],'Balance voice tradeoffs within 2 bars protecting goal keeping active chart'],pinned27('1m'));
 assert.match(await f.voice('Retry comparison constraints without focus lock'),/2 bars.*Focus released/);
 assert.match(await f.voice('Read voice tradeoff 1'),/Focus released.*ema 20.*silver 5 minutes/i);
 assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Do not retry a change that cannot independently resolve the conflict',async()=>{
 const f=await grid27(['Save voice study goal',fail27[0],'Balance voice tradeoffs within 2 bars protecting goal keeping active chart'],pinned27('1m'));
 assert.match(await f.voice('Retry comparison constraints without goal protection'),/not verified/);
 assert.match(await f.voice('Review comparison constraints'),/Focus locked.*Goal protected/);f.live.dispose();
});
test('Temporary goal relaxation leaves stored requirements intact and is reversible',async()=>{
 const f=await grid27(['Save voice study goal',fail27[0],'Balance voice tradeoffs within 4 bars protecting goal keeping active chart'],pinned27('1m'));
 assert.match(await f.voice('Retry comparison constraints without goal protection'),/Goal changes allowed/);
 assert.match(await f.voice('Review voice study goal'),/ema 20/i);await f.voice('Restore comparison constraints');
 assert.match(await f.voice('Preview voice tradeoff 1'),/Recalculate/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Changed focus prevents stale minimum reuse even if the next target would fit',async()=>{
 const state={market:'silver',frame:'1m',ready:true};const f=await grid27(fail27,{chartState:()=>state});
 state.frame='5m';assert.match(await f.voice('Retry comparison constraints at minimum'),/Context changed/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Explicit dual relaxation only for simultaneous failures',async()=>{
 const f=await grid27(['Add EMA 999','Add RSI 13','Save voice study goal','Add voice panel gold 4h','Add voice panel silver 1m','Balance voice tradeoffs within 3 bars protecting goal keeping active chart'],pinned27('1m'));
 assert.match(await f.voice('Retry comparison constraints without both locks'),/Focus released.*Goal changes allowed.*Options found/);assert.deepEqual(f.calls,[]);f.live.dispose();
});
const natural27='Plan a comparison of gold one hour versus silver one minute versus same market four hours using EMA twenty and RSI fourteen within two bars';
test('Plan a multi-target comparison from natural speech and verify each panel through approval',async()=>{
 const f=await grid27(['Discard voice setup']);assert.match(await f.voice(natural27),/Draft ready.*Options found, 2/);
 assert.deepEqual(f.asked,[]);await f.voice('Preview voice tradeoff 2');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>[x.market,x.frame,...x.list.map(y=>y.n)]),[['xau','1h',20,16],['xag','5m',240,192],['xau','4h',5,4]]);f.live.dispose();
});
test('Use current context and a primary interval reference across multiple markets',async()=>{
 const f=await talk27(false,pinned27('15m'));
 assert.match(await f.voice('Plan a comparison of current chart versus gold same interval using EMA one hundred and twenty and RSI 14 within 3 bars keeping active chart'),/Draft ready/);
 assert.match(await f.voice('Read voice tradeoff 1'),/silver 15 minutes.*ema 120.*gold 15 minutes/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Convert a saved goal and protect it throughout one-shot planning',async()=>{
 const f=await grid27(['Add RSI 14','Save voice study goal','Discard voice setup']);
 assert.match(await f.voice('Plan a comparison of gold 15m versus silver 4h using my study goal within 8 bars'),/adjustment, 0 bars/);
 assert.match(await f.voice('Read voice tradeoff 1'),/ema 80.*rsi 56.*silver 1 hour.*ema 20.*rsi 14/i);f.live.dispose();
});
test('Keep a failed one-shot comparison available for precise follow-up recovery',async()=>{
 const f=await talk27(false,pinned27('1m'));
 assert.match(await f.voice('Plan a comparison of gold 1h versus current chart using EMA 20 within 2 bars keeping active chart'),/4 bars per study/);
 assert.match(await f.voice('Retry comparison constraints at minimum'),/Options found/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Reject appended actions, duplicate targets, missing antecedents and mixed invalid indicators atomically',async()=>{
 const f=await talk27();for(const q of [natural27+' then apply chart setup',natural27.replace('gold one hour','same market one hour'),natural27.replace('four hours','one hour'),natural27.replace('RSI fourteen','delete marks')])assert.doesNotMatch(await f.voice(q),/Draft ready/);
 assert.match(await f.voice(natural27),/Draft ready/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Do not overwrite an active draft or bind a target that changed during capture',async()=>{
 let reads=0;const f=await grid27([],{chartState:()=>({ready:true,market:++reads===1?'gold':'silver',frame:'1h'})});
 assert.match(await f.voice(natural27),/park/);await f.voice('Discard voice setup');
 assert.match(await f.voice('Plan a comparison of current chart versus gold 5m using EMA 20 within 1 bar'),/Focus changed/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Clarify two missing intervals and an omitted budget before solving',async()=>{
 const f=await talk27();assert.match(await f.voice('Plan a comparison of gold versus silver using EMA twenty'),/panel 1, gold/);
 assert.match(await f.voice('One hour'),/panel 2, silver/);assert.match(await f.voice('Fifteen minutes'),/maximum adjustment/);
 assert.match(await f.voice('Two bars'),/Options found/);assert.match(await f.voice('Read voice tradeoff 1'),/gold 1 hour.*silver 15 minutes.*ema 80/i);
 assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Reject a duplicate during clarification and accept a corrected interval',async()=>{
 const f=await talk27();await f.voice('Plan a comparison of gold 1h versus gold using RSI 14 within two bars');
 assert.match(await f.voice('One hour'),/Duplicate/);assert.match(await f.voice('Five minutes'),/Options found/);f.live.dispose();
});
test('Unsafe or irrelevant answers cannot escape a pending question',async()=>{
 const f=await talk27();await f.voice('Plan a comparison of gold 1h versus silver using EMA 20 within 3 bars');
 await f.voice('Apply chart setup');await f.voice('One hour then remove indicators');assert.deepEqual(f.asked,[]);
 assert.match(await f.voice('Same interval'),/Options found/);f.live.dispose();
});
test('A switch during clarification invalidates a previously captured chart',async()=>{
 const state={market:'gold',frame:'1h',ready:true},f=await talk27(false,{chartState:()=>state});
 await f.voice('Plan a comparison of current chart versus oil using EMA 20 within 2 bars');state.market='silver';
 assert.match(await f.voice('15m'),/Focus changed/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('The clarification time counts toward the original draft deadline',async()=>{
 let now=0;const f=await talk27(false,{setup:w=>{w.Date=class extends Date{static now(){return now}}}});
 await f.voice('Plan a comparison of gold 1h versus silver 15m using EMA 20');now=119000;await f.voice('2 bars');now=121000;
 assert.match(await f.voice('Read voice tradeoff 1'),/expired/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Explicit cancellation permits a normal next task',async()=>{
 const f=await talk27();await f.voice('Plan a comparison of gold versus oil using EMA 20');await f.voice('Discard comparison');
 await f.voice('Show gold');assert.deepEqual(f.asked,['Show gold']);f.live.dispose();
});
test('Urgent stop clears a pending question before a fresh chart request',async()=>{
 const f=await talk27();await f.voice('Plan a comparison of gold versus oil using EMA 20');await f.voice('Stop');
 await f.voice('Show silver');assert.deepEqual(f.asked,['Show silver']);f.live.dispose();
});
test('Capture missing study settings after targets and a budget have already been supplied',async()=>{
 const f=await talk27();assert.match(await f.voice('Plan a comparison of gold 1h versus silver 15m within 2 bars'),/Which indicators/);
 assert.match(await f.voice('EMA twenty and RSI fourteen'),/Draft ready/);assert.match(await f.voice('Read voice tradeoff 1'),/ema 80.*rsi 56/i);f.live.dispose();
});
test('Correct a prior panel without losing a pending question or previously provided periods',async()=>{
 const f=await talk27();await f.voice('Plan a comparison of gold 1h versus oil using EMA 20');
 assert.match(await f.voice('Change panel 1 to silver 15m'),/panel 2, oil/i);
 const s=await f.voice('Review comparison request');assert.match(s,/silver 15 minutes.*oil interval missing.*ema 20.*Limit missing/i);
 await f.voice('One hour');await f.voice('Two bars');assert.match(await f.voice('Read voice tradeoff 1'),/silver 15 minutes.*oil 1 hour.*ema 5/i);f.live.dispose();
});
test('Replace a study set before completing the limit without changing targets',async()=>{
 const f=await talk27();await f.voice('Plan a comparison of gold 1h versus silver 15m using EMA 20');
 await f.voice('Use RSI 14 instead');await f.voice('Use ATR 7 then apply instead');await f.voice('2 bars');
 const s=await f.voice('Read voice tradeoff 1');assert.match(s,/rsi 56/i);assert.doesNotMatch(s,/ema|atr/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Pick a saved goal after a multi-turn interval clarification',async()=>{
 const f=await grid27(['Save voice study goal','Discard voice setup','Plan a comparison of gold versus silver 1h within two bars','15m','My study goal']);
 assert.match(await f.voice('Read voice tradeoff 1'),/ema 80.*ema 20/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('A malformed study answer remains local and leaves the target list available',async()=>{
 const f=await talk27();await f.voice('Plan a comparison of gold 1h versus oil 15m');await f.voice('Add RSI and execute order');
 assert.match(await f.voice('Review comparison request'),/gold 1 hour.*oil 15 minutes.*studies missing/i);
 assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Resolve a dependent interval once its missing primary interval is known',async()=>{
 const f=await talk27();await f.voice('Plan a comparison of gold versus silver same interval using EMA 20 within 2 bars');
 assert.match(await f.voice('One hour'),/Draft ready/);assert.match(await f.voice('List voice panels'),/gold 1 hour.*silver 1 hour/i);f.live.dispose();
});
test('Propagate main target corrections to both kinds of dependent fields',async()=>{
 const f=await talk27();await f.voice('Plan a comparison of gold 1h versus same market 15m versus oil same interval');
 await f.voice('Change panel 1 to silver 4h');assert.match(await f.voice('Review comparison request'),/silver 4 hours.*silver 15 minutes.*oil 4 hours/i);
 await f.voice('Change panel 1 to oil 15m');assert.match(await f.voice('Review comparison request'),/silver 4 hours.*silver 15 minutes/i);f.live.dispose();
});
test('Resolve several missing intervals in one turn with atomic validation',async()=>{
 const f=await talk27();await f.voice('Plan a comparison of gold versus silver 1h versus oil using EMA 20 within 2 bars');
 await f.voice('Intervals 4h and delete');assert.match(await f.voice('Review comparison request'),/gold interval missing.*oil interval missing/);
 await f.voice('Intervals 15m and 4h');assert.match(await f.voice('List voice panels'),/gold 15 minutes.*silver 1 hour.*oil 4 hours/i);f.live.dispose();
});
test('Answer later panels and budget before an earlier pending interval',async()=>{
 const f=await grid27(['Discard voice setup','Plan a comparison of gold versus silver using EMA 20','Panel 2 15m','Limit to two bars','One hour']);
 assert.deepEqual(f.asked,[]);await f.voice('Preview voice tradeoff 1');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[20,80]);f.live.dispose();
});
test('Undo linked corrections and interval batches without losing unrelated details',async()=>{
 const f=await talk27();await f.voice('Plan a comparison of gold versus oil versus silver same interval using EMA 20');
 await f.voice('Intervals 15m and 1h');await f.voice('Change panel 1 to gold 4h');await f.voice('Undo comparison answer');
 assert.match(await f.voice('Review comparison request'),/gold 15 minutes.*oil 1 hour.*silver 15 minutes/i);
 await f.voice('Undo comparison answer');assert.match(await f.voice('Review comparison request'),/gold interval missing.*oil interval missing.*ema 20/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Keep pending choices through an invalid replacement plan',async()=>{
 const f=await talk27();await f.voice('Plan a comparison of gold versus silver 1h using EMA 20');
 assert.match(await f.voice('Plan a comparison of oil versus unknown'),/retained/);
 assert.match(await f.voice('Review comparison request'),/gold interval missing.*silver 1 hour.*ema 20/i);f.live.dispose();
});
const incompatible27='Plan a comparison of gold 4h versus silver 1h using my study goal within two bars';
test('Identify just the studies that break exact period scaling and retain the budget for correction',async()=>{
 const f=await grid27(['Add RSI 14','Save voice study goal','Discard voice setup']);
 const msg=await f.voice(incompatible27);assert.match(msg,/Cannot convert rsi 14 exactly/i);assert.doesNotMatch(msg,/ema/i);
 assert.match(await f.voice('Panel 1 15m'),/Draft ready/i);await f.voice('Preview voice tradeoff 1');assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list.map(y=>y.n)),[[80,56],[20,14]]);f.live.dispose();
});
test('Filter proposed main intervals by duplicated targets and period overflow',async()=>{
 const f=await grid27(['Add RSI 14','Save voice study goal','Discard voice setup']);
 const msg=await f.voice(incompatible27.replace('silver','gold'));
 assert.match(msg,/Compatible main intervals: 5 minutes, 15 minutes, 30 minutes\./i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Swap primary with an existing target without rewriting linked chart identities and undo in one turn',async()=>{
 const f=await talk27();await f.voice('Plan a comparison of gold 1h versus silver 15m versus same market 4h versus oil same interval');
 await f.voice('Make panel 2 primary');assert.match(await f.voice('Review comparison request'),/silver 15 minutes.*gold 1 hour.*gold 4 hours.*oil 1 hour/i);
 await f.voice('Undo comparison answer');assert.match(await f.voice('Review comparison request'),/gold 1 hour.*silver 15 minutes/i);f.live.dispose();
});
test('Resolve a conversion conflict with a spoken interval alone',async()=>{
 const f=await grid27(['Add RSI 14','Save voice study goal','Discard voice setup',incompatible27]);
 assert.match(await f.voice('Fifteen minutes'),/Draft ready/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Solve missing intervals jointly under a focus lock and saved duration',async()=>{
 const f=await grid27(['Save voice study goal','Discard voice setup','Plan a comparison of gold versus silver versus same market 4h using my study goal keeping active chart'],pinned27('15m'));
 assert.match(await f.voice('Find exact intervals'),/4 exact layouts.*panel 2 15 minutes/i);
 await f.voice('Fill forced intervals');assert.match(await f.voice('Review comparison request'),/gold interval missing.*silver 15 minutes/i);
 await f.voice('Undo comparison answer');assert.match(await f.voice('Review comparison request'),/silver interval missing/i);f.live.dispose();
});
test('Narrow exact options across locked and linked panels without changing the request',async()=>{
 const f=await grid27(['Save voice study goal','Discard voice setup','Plan a comparison of gold versus silver same interval versus same market 4h using my study goal keeping active chart'],pinned27('15m'));
 assert.match(await f.voice('Exact options for panel 1'),/layouts, 15 minutes\./i);
 assert.match(await f.voice('Review comparison request'),/gold interval missing/i);f.live.dispose();
});
test('Choose lowest and highest combined interval lengths without changing nominal durations',async()=>{
 for(const [mode,n] of [['fastest',240],['slowest',5]]){
  const f=await grid27(['Discard voice setup','Plan a comparison of gold 1h versus silver using EMA 20 within 2 bars','Choose '+mode+' exact layout']);
  await f.voice('Preview voice tradeoff 1');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
  assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n),[20,n]);f.live.dispose();
 }
});
test('Ask only about the first differing target when optimal completions tie',async()=>{
 const f=await talk27();await f.voice('Plan a comparison of gold 1h versus silver versus silver using EMA 20');
 assert.match(await f.voice('Choose fastest exact layout'),/2 layouts tie at 80 total minutes.*panel 2.*5 minutes.*15 minutes/i);
 assert.match(await f.voice('Review comparison request'),/silver interval missing.*silver interval missing/);f.live.dispose();
});
test('Explain which specified panel blocks exact completion',async()=>{
 const f=await talk27();await f.voice('Plan a comparison of gold 1h versus silver 4h versus oil using RSI 14');
 assert.match(await f.voice('Find exact intervals'),/Panel 2 cannot preserve.*1 hour/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
const branches27='Plan a comparison of gold 1h versus silver versus silver versus oil using EMA 20 keeping active chart';
test('Select the question with the smallest worst remaining branch under a focus lock',async()=>{
 const f=await grid27(['Discard voice setup',branches27],pinned27('1h'));
 assert.match(await f.voice('Best interval question'),/Decide panel 4, oil.*at most 8 of 40/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Simulate a choice and explain converted periods and forced panels without editing',async()=>{
 const f=await grid27(['Discard voice setup',branches27],pinned27('1h'));
 assert.match(await f.voice('What if panel 2 fifteen minutes'),/5 of 40 layouts.*ema 80.*panel 3 1 hour/i);
 assert.match(await f.voice('Review comparison request'),/silver interval missing.*silver interval missing/i);f.live.dispose();
});
test('Diagnose fractional and overflow conflicts for a candidate interval with viable alternatives',async()=>{
 const f=await talk27();await f.voice('Plan a comparison of gold 1h versus silver using EMA 20 and RSI 14');
 assert.match(await f.voice('What if panel 2 4h'),/rsi 14 requires fractional bars.*Feasible choices/i);
 assert.match(await f.voice('What if panel 2 1m'),/ema 20 exceeds 999 bars/i);f.live.dispose();
});
test('Handle collision and missing focus separately from conversion failures',async()=>{
 const f=await grid27(['Discard voice setup','Plan a comparison of gold 1h versus gold versus silver using EMA 20 keeping active chart'],pinned27('1h'));
 assert.match(await f.voice('What if panel 2 1h'),/Duplicates panel 1/);
 assert.match(await f.voice('Resolve with panel 3 15m'),/active chart lock/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Commit only the specified and implied answers, undo together, then complete with approval',async()=>{
 const f=await grid27(['Discard voice setup',branches27,'Resolve with panel 2 15m'],pinned27('1h'));
 assert.match(await f.voice('Review comparison request'),/silver 15 minutes.*silver 1 hour.*oil interval missing/i);
 await f.voice('Undo comparison answer');assert.match(await f.voice('Review comparison request'),/silver interval missing.*silver interval missing/i);
 await f.voice('Resolve with panel 2 15m');await f.voice('Four hours');await f.voice('Two bars');await f.voice('Preview voice tradeoff 1');assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n),[20,80,20,5]);f.live.dispose();
});
const pause27='Plan a comparison of gold versus silver using EMA 20 within 2 bars';
test('Interrupt planning with an unrelated request and continue through explicit preview and approval',async()=>{
 const f=await grid27(['Discard voice setup',pause27,'One hour','Pause comparison planning','Show oil 1h']);
 assert.equal(f.asked.length,1);assert.match(await f.voice('Resume paused comparison'),/gold 1 hour.*silver interval missing/i);
 await f.voice('15m');await f.voice('Preview voice tradeoff 1');assert.equal(f.calls.filter(x=>x.do==='ind').length,0);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(s=>s.list[0].n),[20,80]);f.live.dispose();
});
test('Report remaining independent answers and keep the original deadline while paused',async()=>{
 let now=0;const f=await talk27(false,{setup:w=>{w.Date=class extends Date{static now(){return now}}}});
 await f.voice('Plan a comparison of gold versus oil same interval');await f.voice('Pause comparison planning');now=75000;
 const review=await f.voice('Review paused comparison');assert.match(review,/45 seconds.*panel 1 gold, studies, bar limit/);assert.doesNotMatch(review,/panel 2/);
 now=120000;assert.match(await f.voice('Resume paused comparison'),/No unexpired/);f.live.dispose();
});
test('Keep both histories separate when swapping unfinished comparisons',async()=>{
 const f=await talk27();for(const q of [pause27,'One hour','Pause comparison planning','Plan a comparison of oil versus silver using RSI 14','15m'])await f.voice(q);
 assert.match(await f.voice('Resume paused comparison'),/active question/);assert.match(await f.voice('Swap comparison questions'),/gold 1 hour.*ema 20/i);
 await f.voice('Undo comparison answer');assert.match(await f.voice('Swap comparison questions'),/oil 15 minutes.*rsi 14/i);
 assert.match(await f.voice('Swap comparison questions'),/gold interval missing/i);f.live.dispose();
});
test('Recover a paused chart reference only after returning to the original target',async()=>{
 const state={market:'gold',frame:'1h',ready:true},f=await talk27(false,{chartState:()=>state});
 await f.voice('Plan a comparison of current chart versus oil using EMA 20');await f.voice('Pause comparison planning');state.market='silver';
 assert.match(await f.voice('Resume paused comparison'),/Restore gold 1 hour/);state.market='gold';
 assert.match(await f.voice('Resume paused comparison'),/gold 1 hour.*oil interval missing/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Clear paused questions on urgent stop or explicit discard and never overwrite a live draft',async()=>{
 for(const cancel of ['Stop','Discard paused comparison']){
  const f=await talk27();for(const q of [pause27,'Pause comparison planning','Start voice setup for gold one hour'])await f.voice(q);
  assert.match(await f.voice('Resume paused comparison'),/active task/);await f.voice(cancel);
  assert.match(await f.voice('Review paused comparison'),/No unexpired/);assert.deepEqual(f.asked,[]);f.live.dispose();
 }
});
const cross27=async(active,source='Plan a comparison of gold 1h versus silver 15m versus oil using EMA 20 within 2 bars',opts={})=>
 grid27(['Discard voice setup',source,'Pause comparison planning',active],opts);
test('Compare unfinished questions in common units and identify shared targets across panel order',async()=>{
 const f=await cross27('Plan a comparison of silver 15m versus gold 1h versus oil using EMA 80 within 3 bars');
 assert.match(await f.voice('Compare unfinished plans'),/silver 15 minutes.*gold 1 hour.*ema 1200 minutes.*active 45, paused 120/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Fill missing targets by market across reordered panels and undo the group',async()=>{
 const f=await cross27('Plan a comparison of silver versus gold versus oil same interval');
 await f.voice('Fill from paused intervals');assert.match(await f.voice('Review comparison request'),/silver 15 minutes.*gold 1 hour.*oil 15 minutes/i);
 await f.voice('Undo comparison answer');assert.match(await f.voice('Review comparison request'),/silver interval missing.*gold interval missing/);f.live.dispose();
});
test('Reject ambiguous transfer atomically even after finding a unique match',async()=>{
 const f=await cross27('Plan a comparison of silver versus gold','Plan a comparison of silver 1h versus gold 5m versus gold 15m');
 assert.match(await f.voice('Fill from paused intervals'),/Ambiguous gold/);assert.match(await f.voice('Review comparison request'),/silver interval missing/);f.live.dispose();
});
test('Transfer nominal periods to a different main frame and carry through approved execution',async()=>{
 const f=await cross27('Plan a comparison of oil 15m versus gold 1h within 2 bars');
 await f.voice('Use paused studies');await f.voice('Preview voice tradeoff 1');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[80,20]);f.live.dispose();
});
test('Match adjustment time exactly or retain the old budget and studies',async()=>{
 const f=await cross27('Plan a comparison of oil 15m versus gold using SMA 10');
 await f.voice('Match paused tolerance');assert.match(await f.voice('Review comparison request'),/8 bars/);
 await f.voice('Panel 1 4h');assert.match(await f.voice('Match paused tolerance'),/Cannot represent 120 minutes/);
 assert.match(await f.voice('Review comparison request'),/sma 10.*8 bars/i);f.live.dispose();
});
test('Refuse cross-plan reuse after a paused chart loses focus',async()=>{
 const state={market:'gold',frame:'1h',ready:true};
 const f=await cross27('Plan a comparison of silver 15m versus oil','Plan a comparison of current chart versus silver using EMA 20',{chartState:()=>state});
 state.market='oil';assert.match(await f.voice('Use paused studies'),/Restore gold/);assert.match(await f.voice('Review comparison request'),/studies missing/i);f.live.dispose();
});
const combineSource27='Plan a comparison of gold 1h versus oil using EMA 20 and RSI 14 within 2 bars';
test('Merge studies by nominal duration once and verify scaled periods after approval',async()=>{
 const f=await cross27('Plan a comparison of silver 15m versus gold 1h using EMA 80 and SMA 40',combineSource27);
 await f.voice('Merge study durations');assert.match(await f.voice('Review comparison request'),/ema 80, sma 40, rsi 56/i);
 await f.voice('Two bars');await f.voice('Preview voice tradeoff 1');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list.map(x=>x.n)),[[80,40,56],[20,10,14]]);f.live.dispose();
});
test('Keep the intersection by indicator family and duration, never by numeric period alone',async()=>{
 const f=await cross27('Plan a comparison of silver 15m versus gold using EMA 80 and EMA 20 and SMA 56',combineSource27);
 await f.voice('Keep shared durations');const review=await f.voice('Review comparison request');assert.match(review,/ema 80/i);assert.doesNotMatch(review,/ema 20|sma/i);f.live.dispose();
});
test('Compute common representation intervals even when the main chart cannot carry all studies',async()=>{
 const f=await cross27('Plan a comparison of gold 4h versus oil using EMA 5',combineSource27);
 assert.match(await f.voice('Find common study intervals'),/2 studies, 5 minutes, 15 minutes, 30 minutes, 1 hour/i);
 assert.match(await f.voice('Merge study durations'),/Cannot preserve every duration/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Choose stricter tolerance in time units instead of smaller raw bar count',async()=>{
 const f=await cross27('Plan a comparison of silver 15m versus gold using SMA 40 within 9 bars',combineSource27);
 await f.voice('Use stricter tolerance');assert.match(await f.voice('Review comparison request'),/sma 40.*8 bars/i);f.live.dispose();
});
test('Merge studies and tolerance as one reversible edit and roll back a fractional budget',async()=>{
 const f=await cross27('Plan a comparison of silver 15m versus gold using SMA 40 within 9 bars',combineSource27);
 await f.voice('Combine study constraints');assert.match(await f.voice('Review comparison request'),/sma 40, ema 80, rsi 56.*8 bars/i);
 await f.voice('Undo comparison answer');assert.match(await f.voice('Review comparison request'),/sma 40\. 9 bars/i);f.live.dispose();
 const g=await cross27('Plan a comparison of silver 1h versus gold using SMA 10 within 2 bars','Plan a comparison of gold 15m versus oil using EMA 80 within 3 bars');
 assert.match(await g.voice('Combine study constraints'),/45 minutes cannot/i);assert.match(await g.voice('Review comparison request'),/sma 10\. 2 bars/i);g.live.dispose();
});
const absent27='Plan a comparison of gold 1h versus oil 15m using EMA 20 within 2 bars keeping active chart';
test('Preserve complete answers after a missing focus target blocks planning',async()=>{
 const f=await grid27(['Discard voice setup'],pinned27('1h'));
 assert.match(await f.voice(absent27),/Missing locked chart.*silver 1 hour/i);
 assert.match(await f.voice('Review comparison request'),/gold 1 hour.*oil 15 minutes.*ema 20.*2 bars/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Append missing locked target and verify indicators only after approval',async()=>{
 const f=await grid27(['Discard voice setup',absent27,'Append locked chart'],pinned27('1h'));
 await f.voice('Preview voice tradeoff 1');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n),[20,80,20]);f.live.dispose();
});
test('Predict linked changes before replacing a panel and exclude duplicate outcomes',async()=>{
 const f=await grid27(['Discard voice setup','Plan a comparison of gold 1h versus same market 15m versus oil same interval keeping active chart'],pinned27('4h'));
 assert.match(await f.voice('Inspect chart lock'),/panel 1 also changes 2, 3/);
 await f.voice('Put locked chart on panel 1');assert.match(await f.voice('Review comparison request'),/silver 4 hours.*silver 15 minutes.*oil 4 hours/i);
 await f.voice('Undo comparison answer');assert.match(await f.voice('Review comparison request'),/gold 1 hour.*gold 15 minutes.*oil 1 hour/i);f.live.dispose();
});
test('Recover at capacity by replacing a chosen target without dropping other panels',async()=>{
 const f=await grid27(['Discard voice setup',absent27.replace(' using',' versus eurusd 1h versus gbpusd 1h using')],pinned27('1h'));
 assert.match(await f.voice('Append locked chart'),/Four panels full/);
 assert.match(await f.voice('Put locked chart on panel 3'),/Options found/);
 assert.match(await f.voice('List voice panels'),/gold.*oil.*silver.*gbpusd/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Release a lock explicitly while preserving independent current-chart references',async()=>{
 const state={market:'gold',frame:'1h',ready:true},f=await talk27(false,{chartState:()=>state});
 await f.voice('Plan a comparison of current chart versus oil keeping active chart');await f.voice('Release request lock');state.market='silver';
 assert.match(await f.voice('15m'),/Focus changed/);await f.voice(absent27);assert.match(await f.voice('Release request lock'),/Options found/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
