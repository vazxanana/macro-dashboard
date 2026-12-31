import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
async function talk33(fail=false,options={}){
 const elements=[];const el=()=>({dataset:{},style:{setProperty(){}},append(...a){this.children=a},prepend(){},setAttribute(){},toggleAttribute(){},remove(){}});
 let port;const asked=[],requests=[];const spoken=[],scheduled=new Map(),track={addEventListener(){},stop(){}};
 const w={AureumPetTasks:Tasks33,document:{createElement(){const e=el();elements.push(e);return e}},navigator:{mediaDevices:{getUserMedia:async()=>({getAudioTracks:()=>[track],getTracks:()=>[track]})}},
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
 const speak=()=>{for(let i=0;i<80;i++)port.onmessage({data:{rms:i<25?.09:0,pcm:new Int16Array(330)}});};
 if(!options.manual)await start();
 const voice=async text=>{scheduled.get(260)?.();spoken.length=0;speak();requests.at(-1).finish(text);await flush();return spoken.join(' ');};
 return {live,asked,requests,spoken,flush,start,speak,voice,track,scheduled,elements,tap:()=>form.children[0].onclick(),mute:()=>elements.find(e=>e.className==="ac-live-mute").onclick(),feed:(r,x)=>port.onmessage({data:{rms:r,pcm:new Int16Array(330).fill(x)}})};
}
import {createRequire} from 'node:module';
const Tasks33=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function grid33(commands=[],opts={}){
 const calls=[],env={now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),chart:(market,frame)=>{calls.push({do:'chart',market,frame});return 'OK'},desk:s=>{calls.push(s);return 'OK'}};
 const f=await talk33(false,{ask:async (q,check)=>{const steps=Tasks33.plan(q),r=await (check?Tasks33.runVoicePreview(steps,env,check):Tasks33.run(steps,env));assert.ok(r.ok,r.text);return r.text},...opts});
 for(const q of ['Start voice setup for gold one hour','Add EMA 20',...commands])await f.voice(q);
 const apply=async(expected,tail='')=>{
  assert.deepEqual(f.asked,[]);await f.voice('Preview voice comparison'+tail);assert.equal(f.asked.length,1);
  assert.deepEqual(calls,[]);await f.voice('Apply chart setup');
  assert.deepEqual(calls.filter(s=>s.do==='ind').map(s=>[s.market,s.frame,s.list[0].n]),expected);f.live.dispose();
 };
 return {...f,calls,apply};
}
async function trio33(tie=false,third=false,budget="",wide=false,four=false){
 const common=scale=>wide?[1,2,3,4,5,6].map(i=>"SMA "+i*scale):[];
 let now=0;
 const state={ready:true,market:'gold',frame:'1h',indicators:['EMA 20','ATR 5','RSI 14']};
 if(third==='sparse')state.indicators.pop();else if(third)state.indicators.push('WMA 8');
 const f=await grid33(['Save voice study goal','Discard voice setup','Sample current chart'],{chartState:()=>state,setup:w=>{w.Date=class extends Date{static now(){return now}}}});
 const set=i=>Object.assign(state,[
  {market:'gold',frame:'1h',indicators:['EMA 20','ATR 5',...(third==='sparse'?[]:['RSI 14']),...(third===true?['WMA 8']:[])]},
  {market:'silver',frame:'30m',indicators:['EMA 40','ATR 10','RSI 28',...common(2)]},
  {market:'oil',frame:'1h',indicators:['EMA 20',...(tie?['ATR 5','RSI 14']:['WMA 8']),...common(1)]},
  {market:'eurusd',frame:'1h',indicators:['EMA 20','ATR 5','RSI 14',...(four==='equal'?[]:['WMA 8'])]}
 ][i]);
 for(const i of [1,2]){set(i);await f.voice('Sample current chart')}
 if(four){set(3);await f.voice('Sample current chart');set(2)}
 await f.voice('Plan market review'+budget);await f.voice('Choose market review 1');
 for(const i of (four?[2,0,1,3]:[2,0,1])){now+=1000;set(i);await f.voice('Verify market review')}
 if(four)set(1);
 return {...f,state,set,time:t=>now=t};
}
test('Select the largest feasible subset across mixed chart intervals and price a larger group',async()=>{
 const f=await trio33(false,false,'',false,true);
 assert.match(await f.voice('Find largest aligned group with 2 additions'),/samples 1, 2, 4.*needed, 2/i);
 assert.match(await f.voice('Explain aligned group'),/sample 1, add wma 8.*sample 2, add wma 16.*larger group needs 2 more/i);
 await f.voice('Preview aligned group');await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Honor a required market and the stricter review budget',async()=>{
 const f=await trio33(false,false,' with 2 additions',false,true);
 assert.match(await f.voice('Find largest aligned group with 9 additions including sample 3'),/samples 3, 4.*needed, 2/i);
 assert.match(await f.voice('Find largest aligned group with 1 addition including sample 3'),/minimum additions needed, 2/i);f.live.dispose();
});
test('Approve only the matched subset without applying any study edits',async()=>{
 const f=await trio33(false,false,'',false,true);await f.voice('Find largest aligned group with 0 additions');
 await f.voice('Preview aligned group');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list,[{k:'xau',tf:'1h'},{k:'xag',tf:'30m'}]);f.live.dispose();
});
test('Discard the saved selection and revoke its pending comparison',async()=>{
 const f=await trio33(false,false,'',false,true);await f.voice('Find largest aligned group with 0 additions');
 await f.voice('Preview aligned group');await f.voice('Discard aligned group');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
async function group33(){
 const f=await trio33(false,false,' with 2 additions',false,true);
 await f.voice('Find largest aligned group with 2 additions');return f;
}
test('Finish a budgeted three-panel subset with separate approvals and exact mixed interval conversion',async()=>{
 const f=await group33();await f.voice('Prepare aligned group');assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');assert.equal(f.calls.at(-1).list[0].n,16);f.state.indicators.push('WMA 16');
 assert.match(await f.voice('Verify aligned group'),/next sample 1.*remaining additions, 1/i);
 await f.voice('Open next aligned group');assert.equal(f.calls.at(-1).market,'xau');f.set(0);
 await f.voice('Prepare aligned group');await f.voice('Apply chart setup');f.state.indicators.push('WMA 8');
 assert.match(await f.voice('Verify aligned group'),/group verified/i);await f.voice('Preview aligned group');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['xau','xag','eurusd']);
 assert.deepEqual(f.calls.filter(c=>c.do==='ind').map(c=>c.list[0].n),[16,8]);f.live.dispose();
});
test('Return to a pending group preview instead of silently switching targets',async()=>{
 const f=await group33();await f.voice('Prepare aligned group');f.set(0);
 assert.match(await f.voice('Resume aligned group'),/next sample 2.*verify the pending/i);
 await f.voice('Open next aligned group');assert.equal(f.calls.at(-1).market,'xag');f.set(1);
 await f.voice('Apply chart setup');assert.equal(f.calls.length,1);f.live.dispose();
});
test('Reject manual drift before approval and unexpected settings at verification',async()=>{
 const f=await group33();await f.voice('Prepare aligned group');f.state.indicators.push('WMA 99');
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);assert.match(await f.voice('Verify aligned group'),/no additions recorded/i);
 f.state.indicators.pop();f.state.indicators.push('WMA 16');assert.match(await f.voice('Verify aligned group'),/remaining additions, 1/i);
 await f.voice('Verify aligned group');assert.match(await f.voice('Resume aligned group'),/remaining additions, 1/i);f.live.dispose();
});
async function tied33(){
 const f=await trio33();assert.match(await f.voice('Find largest aligned group with 3 additions including sample 3'),/equal groups/i);return f;
}
test('Compare shared and distinguishing members before resolving tied market groups',async()=>{
 const f=await tied33();
 assert.match(await f.voice('Compare tied aligned group'),/shared samples, 3.*option 1 adds samples 1.*option 2 adds samples 2.*start here/i);
 assert.match(await f.voice('Choose aligned group 3'),/option 1 through 2/i);
 assert.match(await f.voice('Choose aligned group 1'),/selected samples 1, 3/i);
 await f.voice('Open next aligned group');assert.equal(f.calls.at(-1).market,'xau');f.live.dispose();
});
test('Resolve a tie by chart focus without guessing if all groups contain the current market',async()=>{
 const f=await tied33();f.set(2);assert.match(await f.voice('Prefer focused aligned group'),/still tied/i);
 f.set(1);assert.match(await f.voice('Prefer focused aligned group'),/selected samples 2, 3/i);
 await f.voice('Prepare aligned group');await f.voice('Apply chart setup');assert.equal(f.calls.at(-1).list[0].n,16);
 f.state.indicators.push('WMA 16');await f.voice('Verify aligned group');
 assert.match(await f.voice('Undo choice for aligned group'),/progress recorded/i);f.live.dispose();
});
test('Withdraw an unexecuted tie choice and drop its approval',async()=>{
 const f=await tied33();await f.voice('Choose aligned group 2');await f.voice('Prepare aligned group');
 assert.match(await f.voice('Undo choice for aligned group'),/choice withdrawn/i);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls,[]);assert.match(await f.voice('Resume aligned group'),/resolve the group tie/i);f.live.dispose();
});
test('Prefer the newest weakest check only when it distinguishes the tied options',async()=>{
 const f=await tied33();assert.match(await f.voice('Prefer freshest aligned group'),/still tied/i);
 f.set(2);f.time(4500);await f.voice('Recheck verified charts');await f.voice('Find largest aligned group with 3 additions including sample 3');
 assert.match(await f.voice('Prefer freshest aligned group'),/selected samples 2, 3/i);f.live.dispose();
});
async function interrupted33(){
 const f=await tied33();await f.voice('Choose aligned group 1');f.set(2);await f.voice('Prepare aligned group');await f.voice('Apply chart setup');
 assert.equal(f.calls.filter(c=>c.do==='ind').length,2);f.state.indicators.push('RSI 14');return f;
}
test('Audit out-of-order progress and retry only the missing indicator after returning',async()=>{
 const f=await interrupted33();assert.match(await f.voice('Audit aligned group'),/visible, rsi 14.*missing, atr 5/i);
 f.set(0);await f.voice('Open next aligned group');assert.equal(f.calls.at(-1).market,'wtico');f.set(2);f.state.indicators.push('RSI 14');
 const n=f.calls.length;await f.voice('Retry aligned group');assert.equal(f.calls.length,n);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.slice(n).filter(c=>c.do==='ind').map(c=>c.list[0].t),['atr']);f.state.indicators.push('ATR 5');
 assert.match(await f.voice('Verify aligned group'),/remaining additions, 1/i);f.live.dispose();
});
test('Save the actual subset and charge only observed progress against the group budget',async()=>{
 const f=await interrupted33();assert.match(await f.voice('Save partial aligned group'),/next sample 3.*remaining additions, 2/i);
 const n=f.calls.length;await f.voice('Prepare aligned group');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.slice(n).filter(c=>c.do==='ind').map(c=>c.list[0].t),['atr']);f.state.indicators.push('ATR 5');
 assert.match(await f.voice('Verify aligned group'),/next sample 1.*remaining additions, 1/i);f.live.dispose();
});
test('Reject duplicated indicators, lost originals and stale retry approvals',async()=>{
 const f=await interrupted33();const n=f.calls.length;f.state.indicators.splice(0,1,'WMA 8');
 assert.match(await f.voice('Audit aligned group'),/lost originals, ema 20.*unexpected copies, wma 8/i);
 assert.match(await f.voice('Save partial aligned group'),/no additions recorded/i);
 f.state.indicators[0]='EMA 20';await f.voice('Retry aligned group');f.state.indicators.push('ATR 5');
 await f.voice('Apply chart setup');assert.equal(f.calls.length,n);f.live.dispose();
});
test('Price every feasible group size and separate the review ceiling from the group budget',async()=>{
 const f=await group33();assert.match(await f.voice('Compare budgets for aligned group'),/2 markets need 0 total.*3 markets need 2 total.*4 markets need 4 total, exceeds review limit by 2/i);
 assert.match(await f.voice('Resize aligned group to 4 total additions'),/review limit allows 2/i);
 assert.match(await f.voice('Resume aligned group'),/remaining additions, 2/i);f.live.dispose();
});
test('Expand and undo after spending one addition without refunding or repeating it',async()=>{
 const f=await trio33(false,false,'',false,true);await f.voice('Find largest aligned group with 2 additions');
 await f.voice('Prepare aligned group');await f.voice('Apply chart setup');f.state.indicators.push('WMA 16');await f.voice('Verify aligned group');
 const n=f.calls.length;assert.match(await f.voice('Resize aligned group to 4 total additions'),/samples 1, 2, 3, 4.*already counted, 1.*remaining work, 3/i);
 assert.match(await f.voice('Undo resize for aligned group'),/samples 1, 2, 4.*already counted, 1.*remaining work, 1/i);
 assert.equal(f.calls.length,n);assert.match(await f.voice('Resize aligned group to 0 total additions'),/already verified 1/i);f.live.dispose();
});
test('Lower a budget and revoke a ready subset preview on undo',async()=>{
 const f=await group33();assert.match(await f.voice('Resize aligned group to 0 total additions'),/samples 1, 2.*remaining work, 0/i);
 await f.voice('Preview aligned group');await f.voice('Undo resize for aligned group');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Retain required membership and reject resizing with an outstanding stage',async()=>{
 const f=await tied33();await f.voice('Choose aligned group 2');assert.match(await f.voice('Resize aligned group to 2 total additions'),/no group fits/i);
 await f.voice('Prepare aligned group');assert.match(await f.voice('Resize aligned group to 4 total additions'),/pending chart/i);f.live.dispose();
});
test('Protect a market from edits across a later budget expansion',async()=>{
 const f=await trio33(false,false,'',false,true);await f.voice('Find largest aligned group with 2 additions');
 assert.match(await f.voice('Protect sample 2 in aligned group'),/samples 1, 2.*remaining additions, 0/i);
 assert.match(await f.voice('Resize aligned group to 4 total additions'),/samples 1, 3, 4/i);
 assert.match(await f.voice('Review restrictions for aligned group'),/sample 2 read only/i);
 await f.voice('Open next aligned group');assert.equal(f.calls.at(-1).market,'xau');f.live.dispose();
});
test('Require a second market to resolve a tie without losing the original requirement',async()=>{
 const f=await tied33();assert.match(await f.voice('Require sample 1 in aligned group'),/samples 1, 3/i);
 assert.match(await f.voice('Exclude sample 3 in aligned group'),/required by the original request/i);
 assert.match(await f.voice('Review restrictions for aligned group'),/sample 3 required.*sample 1 required/i);f.live.dispose();
});
test('Exclude a market and restore the prior rules without applying a stale layout',async()=>{
 const f=await group33();assert.match(await f.voice('Exclude sample 4 in aligned group'),/samples 1, 2.*remaining additions, 0/i);
 await f.voice('Preview aligned group');assert.match(await f.voice('Undo restriction for aligned group'),/samples 1, 2, 4/i);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Retain the previous subset when combining incompatible protection and membership',async()=>{
 const f=await tied33();await f.voice('Require sample 1 in aligned group');
 assert.match(await f.voice('Protect sample 3 in aligned group'),/no compatible group.*previous rules retained/i);
 assert.match(await f.voice('Explain aligned group'),/sample 1, add wma 8/i);f.live.dispose();
});
test('Price the extra work on existing charts as well as the incoming market',async()=>{
 const f=await trio33();await f.voice('Find largest aligned group with 0 additions');
 assert.match(await f.voice('Price adding sample 3 in aligned group'),/sample 3 needs 2 additions.*existing charts need 2 extra.*total remaining, 4.*group budget short by 4/i);
 await f.voice('Preview aligned group');await f.voice('Apply chart setup');assert.equal(f.calls.at(-1).list.length,2);f.live.dispose();
});
test('Compare one-for-one substitutions while honoring required membership',async()=>{
 const f=await tied33();await f.voice('Choose aligned group 1');
 const reply=await f.voice('Find swaps for sample 2 in aligned group');
 assert.match(reply,/replace sample 1, 3 additions.*fits/i);assert.doesNotMatch(reply,/replace sample 3/i);
 assert.match(await f.voice('Explain aligned group'),/sample 1, add wma 8/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Identify every protected market affected by an incoming study without weakening its rules',async()=>{
 const f=await trio33();await f.voice('Find largest aligned group with 0 additions');
 await f.voice('Protect sample 1 in aligned group');await f.voice('Protect sample 2 in aligned group');
 const reply=await f.voice('Explain conflicts for sample 3 in aligned group');
 assert.match(reply,/sample 1 read only/i);assert.match(reply,/sample 2 read only/i);
 assert.match(await f.voice('Review restrictions for aligned group'),/sample 1 read only.*sample 2 read only/i);f.live.dispose();
});
test('Compare a specific swap without disturbing the ready layout when the budget is too low',async()=>{
 const f=await trio33();await f.voice('Find largest aligned group with 0 additions');
 assert.match(await f.voice('Compare replacing sample 1 with sample 3 in aligned group'),/from 0 to 3.*sample 2, 1 more.*sample 3, 2 more.*short by 3/i);
 assert.match(await f.voice('Replace sample 1 with sample 3 in aligned group'),/replacement short by 3/i);
 await f.voice('Preview aligned group');await f.voice('Apply chart setup');assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['xau','xag']);f.live.dispose();
});
test('Swap one market then restore the original group after a shared chart was edited',async()=>{
 const f=await tied33();await f.voice('Choose aligned group 1');
 assert.match(await f.voice('Replace sample 1 with sample 2 in aligned group'),/selected samples 2, 3/i);
 f.set(2);await f.voice('Prepare aligned group');await f.voice('Apply chart setup');f.state.indicators.push('ATR 5','RSI 14');
 await f.voice('Verify aligned group');const n=f.calls.length;
 assert.match(await f.voice('Undo swap for aligned group'),/restored samples 1, 3.*remaining additions, 1/i);
 assert.equal(f.calls.length,n);await f.voice('Open next aligned group');assert.equal(f.calls.at(-1).market,'xau');f.live.dispose();
});
test('Do not drop a required sample or spend beyond the remaining budget on undo',async()=>{
 const f=await tied33();await f.voice('Choose aligned group 1');
 assert.match(await f.voice('Replace sample 3 with sample 2 in aligned group'),/conflicts/i);
 await f.voice('Replace sample 1 with sample 2 in aligned group');await f.voice('Prepare aligned group');await f.voice('Apply chart setup');
 f.state.indicators.push('WMA 16');await f.voice('Verify aligned group');
 assert.match(await f.voice('Undo swap for aligned group'),/short by 1/i);assert.match(await f.voice('Resume aligned group'),/next sample 3/i);f.live.dispose();
});
const fit33=n=>'Fit aligned group within '+n+' seconds at 1 second per approval plus 1 second per addition and 1 second per switch';
test('Fit group membership to a deadline including the final layout approval',async()=>{
 const f=await group33();assert.match(await f.voice(fit33(5)),/suggested samples 1, 2.*estimated 1 second/i);
 assert.match(await f.voice('Explain timed aligned group'),/approvals including layout, 1.*larger group short by 1/i);
 assert.match(await f.voice('Resume aligned group'),/remaining additions, 2/i);
 assert.match(await f.voice('Use timed aligned group'),/ready for layout preview/i);
 await f.voice('Preview aligned group');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.at(-1).list.map(c=>c.k),['xau','xag']);f.live.dispose();
});
test('Decline a changed winner after a delay without spending the group budget',async()=>{
 const f=await group33();assert.match(await f.voice(fit33(6)),/suggested samples 1, 2, 4.*estimated 6/i);
 assert.match(await f.voice('Explain timed aligned group'),/switches, 1.*edit order, 2 then 1/i);f.time(5100);
 assert.match(await f.voice('Use timed aligned group'),/recommendation changed/i);
 assert.match(await f.voice('Resume aligned group'),/remaining additions, 2/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Preserve required markets when no group can meet the requested time',async()=>{
 const f=await tied33();assert.match(await f.voice(fit33(2)),/no group fits.*short by 5/i);
 assert.match(await f.voice('Use timed aligned group'),/time budget first/i);f.live.dispose();
});
test('Surface a timing tie when current focus cannot distinguish two plans',async()=>{
 const f=await tied33();f.set(2);assert.match(await f.voice(fit33(10)),/timing tie/i);
 await f.voice('Require sample 1 in aligned group');assert.match(await f.voice(fit33(10)),/suggested samples 1, 3/i);f.live.dispose();
});
async function late33(){
 const f=await group33();await f.voice(fit33(6));await f.voice('Use timed aligned group');
 await f.voice('Prepare aligned group');await f.voice('Apply chart setup');f.state.indicators.push('WMA 16');f.time(8500);
 const warning=await f.voice('Verify aligned group');return {...f,warning};
}
test('Warn at verification and estimate the remaining route against the original deadline',async()=>{
 const f=await late33();assert.match(f.warning,/shortfall, 2.5 seconds/i);
 assert.match(await f.voice('Check timed aligned group'),/remaining, 4 seconds.*approvals, 2.*switches, 1.*short by 2.5/i);
 f.set(0);assert.match(await f.voice('Check timed aligned group'),/remaining, 3 seconds.*switches, 0/i);f.live.dispose();
});
test('Refit without restarting the clock and reuse the newly matched panel',async()=>{
 const f=await late33();const n=f.calls.length;
 assert.match(await f.voice('Refit timed aligned group'),/suggested samples 2, 4.*margin 0.5/i);
 assert.match(await f.voice('Resume aligned group'),/remaining additions, 1/i);
 await f.voice('Use timed aligned group');await f.voice('Preview aligned group');assert.equal(f.calls.length,n);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.at(-1).list.map(c=>c.k),['xag','eurusd']);f.live.dispose();
});
test('Clear timing and a proposed fallback while retaining the chosen markets and edits',async()=>{
 const f=await late33();await f.voice('Refit timed aligned group');await f.voice('Clear timing for aligned group');
 assert.match(await f.voice('Use timed aligned group'),/time budget first/i);
 assert.match(await f.voice('Resume aligned group'),/remaining additions, 1/i);f.live.dispose();
});
test('Decline a delayed refit instead of extending the finish target',async()=>{
 const f=await late33();f.time(9900);assert.match(await f.voice('Refit timed aligned group'),/no group fits/i);f.live.dispose();
});
async function measuredSwitch33(enabled=true){
 const f=await group33();await f.voice(fit33(20));await f.voice('Use timed aligned group');
 if(enabled)await f.voice('Learn switches for aligned group');
 f.set(2);await f.voice('Open next aligned group');assert.equal(f.calls.at(-1).market,'xau');f.set(0);f.time(8000);
 await f.voice('Prepare aligned group');await f.voice('Apply chart setup');f.state.indicators.push('WMA 8');await f.voice('Verify aligned group');return f;
}
test('Learn switch time through preparation and account for it in the next approval route',async()=>{
 const f=await measuredSwitch33();assert.match(await f.voice('Inspect switches for aligned group'),/median switch time, 4 seconds/i);
 assert.match(await f.voice('Check timed aligned group'),/remaining, 7 seconds/i);
 await f.voice('Refit timed aligned group');assert.match(await f.voice('Explain timed aligned group'),/using measured travel/i);f.live.dispose();
});
test('Switch measurement requires opt-in and forgetting restores manual estimates',async()=>{
 for(const enabled of [false,true]){
  const f=await measuredSwitch33(enabled);if(enabled)await f.voice('Forget switches for aligned group');
  assert.match(await f.voice('Inspect switches for aligned group'),/no completed switches/i);
  assert.match(await f.voice('Check timed aligned group'),/remaining, 4 seconds/i);f.live.dispose();
 }
});
test('Withdraw a misleading switch and invalidate any timing proposal derived from it',async()=>{
 const f=await measuredSwitch33();await f.voice('Refit timed aligned group');await f.voice('Undo last switch for aligned group');
 assert.match(await f.voice('Use timed aligned group'),/time budget first/i);
 assert.match(await f.voice('Check timed aligned group'),/remaining, 4 seconds/i);f.live.dispose();
});
test('Do not charge an interrupted visit as a measured switch',async()=>{
 const f=await group33();await f.voice('Learn switches for aligned group');f.set(2);await f.voice('Open next aligned group');
 f.set(0);await f.voice('Resume aligned group');f.time(12000);await f.voice('Prepare aligned group');
 assert.match(await f.voice('Inspect switches for aligned group'),/no completed switches/i);f.live.dispose();
});
async function variable33(){
 const f=await trio33(false,false,'',false,true);
 await f.voice('Find largest aligned group with 4 additions');await f.voice(fit33(13));await f.voice('Use timed aligned group');
 await f.voice('Learn switches for aligned group');f.set(3);
 for(const [index,time,bars] of [[0,6000,8],[1,10000,16]]){
  await f.voice('Open next aligned group');f.set(index);f.time(time);
  await f.voice('Prepare aligned group');await f.voice('Apply chart setup');f.state.indicators.push('WMA '+bars);
  await f.voice('Verify aligned group');
 }
 return f;
}
test('Replay individual travel observations without treating them as probabilities',async()=>{
 const f=await variable33();assert.match(await f.voice('Test switch risk for aligned group'),/1 of 2 fit.*median plan, 7 seconds.*slowest observed plan, 8 seconds.*short by 1 second/i);
 assert.match(await f.voice('Check timed aligned group'),/remaining, 7 seconds/i);f.live.dispose();
});
test('Recommend a smaller matched group when the slowest measured switch misses the deadline',async()=>{
 const f=await variable33();const n=f.calls.length;
 assert.match(await f.voice('Refit for slow switches in aligned group'),/suggested samples 1, 2, 4/i);
 assert.match(await f.voice('Use timed aligned group'),/ready for layout preview/i);assert.equal(f.calls.length,n);
 await f.voice('Preview aligned group');await f.voice('Apply chart setup');assert.equal(f.calls.at(-1).list.length,3);f.live.dispose();
});
test('Forget travel measurements after discarding the selection or observing drift',async()=>{
 for(const discard of [true,false]){
  const f=await measuredSwitch33();if(discard)await f.voice('Discard aligned group');else f.state.indicators.push('SMA 8');
  assert.match(await f.voice('Forget switches for aligned group'),/history cleared/i);
  if(discard){await f.voice('Find largest aligned group with 1 addition');assert.match(await f.voice('Inspect switches for aligned group'),/no completed switches/i);}
  f.live.dispose();
 }
});
test('Prioritize a desired market over raw panel count and explain the feasible alternative',async()=>{
 const f=await group33();await f.voice('Give sample 3 priority 5 in aligned group');
 assert.match(await f.voice(fit33(10)),/samples 3, 4.*priority score 5.*costs 1 panel/i);
 assert.match(await f.voice('Explain timed aligned group'),/larger feasible group, samples 1, 2, 4.*priority score 0/i);
 await f.voice('Use timed aligned group');await f.voice('Open next aligned group');assert.equal(f.calls.at(-1).market,'wtico');f.live.dispose();
});
test('Combine soft priorities and undo the latest one while revoking the old recommendation',async()=>{
 const f=await group33();await f.voice('Give sample 3 priority 5 in aligned group');await f.voice('Give sample 1 priority 3 in aligned group');
 await f.voice('Give sample 2 priority 3 in aligned group');assert.match(await f.voice(fit33(10)),/samples 1, 2, 4.*score 6/i);
 await f.voice('Undo priority for aligned group');assert.match(await f.voice('Use timed aligned group'),/time budget first/i);
 assert.match(await f.voice(fit33(10)),/samples 3, 4.*score 5/i);f.live.dispose();
});
test('Let deadlines and exclusions override desired markets and restore the normal ranking',async()=>{
 const f=await group33();await f.voice('Give sample 3 priority 9 in aligned group');assert.match(await f.voice(fit33(2)),/samples 1, 2.*score 0/i);
 await f.voice('Exclude sample 3 in aligned group');assert.match(await f.voice('Show priorities for aligned group'),/sample 3.*excluded/i);
 assert.match(await f.voice(fit33(10)),/samples 1, 2, 4/i);await f.voice('Clear priorities for aligned group');
 await f.voice('Undo restriction for aligned group');assert.match(await f.voice(fit33(10)),/samples 1, 2, 4/i);f.live.dispose();
});
test('Explain a feasible omitted market and find the minimum decisive integer weight',async()=>{
 const f=await group33();await f.voice('Give sample 1 priority 2 in aligned group');await f.voice(fit33(10));
 assert.match(await f.voice('Explain omission of sample 3 in timed group'),/samples 3, 4.*deciding factor, priority score/i);
 assert.match(await f.voice('Find minimum priority for sample 3 in timed group'),/top groups, 3/i);
 assert.match(await f.voice('Use timed aligned group'),/samples 1, 2, 4/i);f.live.dispose();
});
test('Identify deadline and budget blockers before recommending any priority change',async()=>{
 const f=await group33();await f.voice(fit33(2));assert.match(await f.voice('Explain omission of sample 3 in timed group'),/deadline by at least 3 seconds/i);
 await f.voice('Resize aligned group to 0 total additions');await f.voice(fit33(10));
 assert.match(await f.voice('Find minimum priority for sample 3 in timed group'),/needs 2 more additions/i);f.live.dispose();
});
test('Compare a size-first alternative without losing the weighted proposal',async()=>{
 const f=await group33();await f.voice('Give sample 3 priority 5 in aligned group');await f.voice(fit33(10));
 assert.match(await f.voice('Ignore priorities when testing aligned group'),/without priorities, samples 1, 2, 4/i);
 assert.match(await f.voice('Use timed aligned group'),/samples 3, 4/i);f.live.dispose();
});
test('Simulate delays against the saved deadline without applying the fallback',async()=>{
 const f=await group33();await f.voice(fit33(6));
 assert.match(await f.voice('Test timed group delay 2 seconds'),/after delay, samples 1, 2.*margin 3 seconds/i);
 assert.match(await f.voice('Test timed group delay 7 seconds'),/short by 2 seconds/i);
 assert.match(await f.voice('Use timed aligned group'),/samples 1, 2, 4/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
async function timedTie33(){
 const f=await tied33();f.set(2);assert.match(await f.voice(fit33(10)),/timing tie.*option 1, samples 1, 3.*option 2, samples 2, 3/i);return f;
}
test('Inspect exact tied settings and choose one without changing membership restrictions',async()=>{
 const f=await timedTie33();assert.match(await f.voice('Inspect timed group option 2'),/sample 2, add wma 16.*margin 3 seconds/i);
 assert.match(await f.voice('Choose timed group option 3'),/1 through 2/i);
 assert.match(await f.voice('Choose timed group option 2'),/proposed samples 2, 3/i);
 assert.match(await f.voice('Use timed aligned group'),/timed selection, samples 2, 3/i);assert.deepEqual(f.calls,[]);
 assert.doesNotMatch(await f.voice('Review restrictions for aligned group'),/sample 2 required/i);f.live.dispose();
});
test('Ask about a distinguishing chart and do not silently pick a tied group',async()=>{
 const f=await timedTie33();assert.match(await f.voice('Clarify timed aligned group'),/sample 1.*with it, options 1.*without it, options 2/i);
 assert.match(await f.voice('Use timed aligned group'),/choose a timed group option/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Reject stale option numbers when changing focus breaks the timing tie',async()=>{
 const f=await timedTie33();await f.voice('Choose timed group option 1');f.set(1);
 assert.match(await f.voice('Use timed aligned group'),/options changed/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
async function multiTie33(){
 const f=await trio33(false,false,'',false,'equal');f.set(2);await f.voice('Find largest aligned group with 3 additions including sample 3');
 assert.match(await f.voice(fit33(30)),/timing tie.*option 3/i);await f.voice('Clarify timed aligned group');return f;
}
test('Resolve a three-way tie with consecutive contextual answers and preserve original option numbers',async()=>{
 const f=await multiTie33();assert.match(await f.voice('Exclude that market'),/sample 2.*options 2.*options 3/i);
 assert.match(await f.voice('Choose timed group option 1'),/ruled out/i);
 assert.match(await f.voice('Include that market'),/proposed samples 2, 3/i);assert.deepEqual(f.calls,[]);
 assert.match(await f.voice('Use timed aligned group'),/timed selection, samples 2, 3/i);f.live.dispose();
});
test('Undo a tie answer one decision at a time and revoke a proposed choice',async()=>{
 const f=await multiTie33();await f.voice('Exclude that market');await f.voice('Include that market');
 assert.match(await f.voice('Undo timed group answer'),/restored options 2, 3/i);
 assert.match(await f.voice('Use timed aligned group'),/choose a timed group option/i);
 assert.match(await f.voice('Undo timed group answer'),/restored options 1, 2, 3/i);f.live.dispose();
});
test('Expire ambiguous follow-ups after a pause or a move to another chart',async()=>{
 for(const move of [false,true]){
  const f=await multiTie33();if(move)f.set(3);else f.time(20000);
  assert.match(await f.voice('Include that market'),/fresh group question|options changed/i);assert.deepEqual(f.calls,[]);f.live.dispose();
 }
});
async function vote33(f,n){
 await f.voice(fit33(10));await f.voice('Choose timed group option '+n);assert.match(await f.voice('Use timed aligned group'),/timed selection/i);
}
test('Learn only confirmed timed choices and suggest a repeated preference without automatic selection',async()=>{
 const f=await timedTie33();await vote33(f,1);await f.voice('Learn choices for aligned group');
 await f.voice(fit33(10));await f.voice('Choose timed group option 1');
 assert.match(await f.voice('Inspect choices for aligned group'),/no confirmed/i);
 await vote33(f,2);await vote33(f,2);assert.match(await f.voice('Inspect choices for aligned group'),/chosen 2 of 2/i);
 assert.match(await f.voice(fit33(10)),/past choices favor option 2/i);
 assert.match(await f.voice('Use timed aligned group'),/choose a timed group option/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Remove one vote or all history and avoid transferring a preference to a different priority context',async()=>{
 const f=await timedTie33();await f.voice('Learn choices for aligned group');await vote33(f,1);await vote33(f,1);
 await f.voice('Give sample 3 priority 1 in aligned group');assert.doesNotMatch(await f.voice(fit33(10)),/past choices/i);
 await f.voice('Clear priorities for aligned group');await f.voice('Undo learned choice for aligned group');assert.doesNotMatch(await f.voice(fit33(10)),/past choices/i);
 await f.voice('Forget choices for aligned group');await vote33(f,2);assert.match(await f.voice('Inspect choices for aligned group'),/no confirmed/i);f.live.dispose();
});
test('Avoid treating a question about another option as the earlier clarification target',async()=>{
 const f=await multiTie33();await f.voice('Inspect timed group option 2');
 assert.match(await f.voice('Include that market'),/fresh group question/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Detect a copied bar count on a shorter interval and explain how to preserve duration',async()=>{
 const f=await group33();await f.voice('Prepare aligned group');f.state.indicators.push('WMA 8');
 const result=await f.voice('Verify aligned group');
 assert.match(result,/wma 8 spans 240 minutes.*wma 16 on 30 minutes for 480 minutes.*matches sample 4/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Trace missing periods to the selected group and exclude unrelated charts',async()=>{
 const f=await group33();await f.voice('Prepare aligned group');
 assert.match(await f.voice('Trace periods for aligned group'),/wma 16.*verified on samples 4\./i);
 f.state.indicators.push('WMA 8','WMA 10');
 assert.match(await f.voice('Trace periods for aligned group'),/ambiguous wma periods/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Distinguish correction from verification and retry only if the chart still needs an addition',async()=>{
 const f=await group33();await f.voice('Prepare aligned group');f.state.indicators.push('WMA 8');
 assert.match(await f.voice('Check correction for aligned group'),/still unresolved/i);f.state.indicators.pop();
 assert.match(await f.voice('Check correction for aligned group'),/retry only wma 16/i);
 f.state.indicators.push('WMA 16');assert.match(await f.voice('Check correction for aligned group'),/exact layout restored/i);
 assert.match(await f.voice('Verify aligned group'),/remaining additions, 1/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
async function corrected33(learn=true){
 const f=await group33();if(learn)await f.voice('Learn corrections for aligned group');
 await f.voice('Prepare aligned group');f.state.indicators.push('WMA 8');await f.voice('Verify aligned group');await f.voice('Verify aligned group');
 assert.match(await f.voice('Inspect corrections for aligned group'),/no verified/i);
 f.state.indicators.pop();f.state.indicators.push('WMA 16');await f.voice('Verify aligned group');return f;
}
test('Count a repeated mismatch once and only after a clean correction was verified',async()=>{
 const f=await corrected33();assert.match(await f.voice('Inspect corrections for aligned group'),/wma.*from 8 to 16 bars.*480 minutes.*corrections, 1/i);
 assert.match(await f.voice('Resume aligned group'),/earlier correction.*here use wma 8.*480 minutes/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Keep learning opt-in and withdraw a reminder without changing verified progress',async()=>{
 for(const enabled of [true,false]){
  const f=await corrected33(enabled);if(enabled)await f.voice('Undo correction for aligned group');
  const status=await f.voice('Resume aligned group');assert.doesNotMatch(status,/earlier correction/i);
  assert.match(status,/remaining additions, 1/i);f.live.dispose();
 }
});
test('Forgetting during a mismatch clears pending evidence even if learning restarts',async()=>{
 const f=await group33();await f.voice('Learn corrections for aligned group');await f.voice('Prepare aligned group');
 f.state.indicators.push('WMA 8');await f.voice('Verify aligned group');await f.voice('Forget corrections for aligned group');
 await f.voice('Learn corrections for aligned group');f.state.indicators.pop();f.state.indicators.push('WMA 16');await f.voice('Verify aligned group');
 assert.match(await f.voice('Inspect corrections for aligned group'),/no verified/i);f.live.dispose();
});
test('Latest group start includes layout approval and rounds waiting time down',async()=>{
 const f=await group33();await f.voice(fit33(10));await f.voice('Use timed aligned group');
 f.time(4250);assert.match(await f.voice('Find start for aligned group'),/start within 3 seconds.*layout approval, 6 seconds.*requested finish/i);
 f.time(7500);assert.match(await f.voice('Find start for aligned group'),/start now/i);
 f.time(9000);assert.match(await f.voice('Find start for aligned group'),/short by 1 second.*refit/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Latest group start honors review expiry when the supplied finish would be later',async()=>{
 const f=await group33();f.time(100000);await f.voice(fit33(60));await f.voice('Use timed aligned group');
 assert.match(await f.voice('Find start for aligned group'),/start within 13 seconds.*review expiry/i);
 await f.voice('Prepare aligned group');assert.match(await f.voice('Find start for aligned group'),/verify or save progress/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Dismiss group preparation without spending the budget or leaving a usable approval',async()=>{
 const f=await group33();await f.voice('Prepare aligned group');
 assert.match(await f.voice('Dismiss preparation for aligned group'),/preparation dismissed/i);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);
 assert.match(await f.voice('Resume aligned group'),/remaining additions, 2.*prepare the next chart/i);
 assert.match(await f.voice('Resize aligned group to 0 total additions'),/samples 1, 2.*remaining work, 0/i);f.live.dispose();
});
test('Dismiss group preparation only on the original market with every baseline copy intact',async()=>{
 const f=await group33();await f.voice('Prepare aligned group');f.set(0);
 assert.match(await f.voice('Dismiss preparation for aligned group'),/return to sample 2/i);
 f.set(1);f.state.indicators.push('EMA 40');
 assert.match(await f.voice('Dismiss preparation for aligned group'),/preparation retained/i);
 f.state.indicators.pop();assert.match(await f.voice('Dismiss preparation for aligned group'),/preparation dismissed/i);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Dismiss group preparation refuses an applied addition and preserves the verification path',async()=>{
 const f=await group33();await f.voice('Prepare aligned group');await f.voice('Apply chart setup');f.state.indicators.push('WMA 16');
 assert.match(await f.voice('Dismiss preparation for aligned group'),/preparation retained/i);
 assert.match(await f.voice('Verify aligned group'),/next sample 1.*remaining additions, 1/i);f.live.dispose();
});
test('Group lead revokes the earlier preview and requires approval for the requested panel order',async()=>{
 const f=await trio33(false,false,'',false,true);await f.voice('Find largest aligned group with 0 additions');
 await f.voice('Preview aligned group');assert.match(await f.voice('Lead aligned group with sample 2'),/sample 2 will open first/i);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);
 await f.voice('Preview aligned group');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list,[{k:'xag',tf:'30m'},{k:'xau',tf:'1h'}]);f.live.dispose();
});
test('Group lead rejects a nonmember and resets when the selected group changes',async()=>{
 const f=await trio33(false,false,'',false,true);await f.voice('Find largest aligned group with 0 additions');
 assert.match(await f.voice('Lead aligned group with sample 3'),/order unchanged/i);
 await f.voice('Lead aligned group with sample 2');await f.voice('Find largest aligned group with 0 additions');
 await f.voice('Preview aligned group');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list.map(x=>x.k),['xau','xag']);f.live.dispose();
});
test('Group lead cannot override unfinished edits or reorder a pending chart approval',async()=>{
 const f=await group33();assert.match(await f.voice('Lead aligned group with sample 1'),/finish and verify/i);
 await f.voice('Prepare aligned group');assert.match(await f.voice('Lead aligned group with sample 4'),/finish and verify/i);
 await f.voice('Apply chart setup');assert.equal(f.calls.at(-1).list[0].n,16);f.live.dispose();
});
test('Group delay limits count layout approval and independently round down switch and approval headroom',async()=>{
 const f=await group33();await f.voice(fit33(14));await f.voice('Use timed aligned group');
 f.time(4500);assert.match(await f.voice('Find limits for aligned group'),/approval including layout, 2 seconds.*per switch, 7 seconds.*separately/i);
 f.set(2);assert.match(await f.voice('Find limits for aligned group'),/approval including layout, 2 seconds.*per switch, 3 seconds/i);
 f.time(12000);assert.match(await f.voice('Find limits for aligned group'),/already short by 1 second.*no extra delay/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('A ready group counts the final layout and no switch time in delay limits',async()=>{
 const f=await group33();await f.voice(fit33(5));await f.voice('Use timed aligned group');
 assert.match(await f.voice('Find limits for aligned group'),/approval including layout, 4 seconds.*no switches remain/i);
 f.time(8000);assert.match(await f.voice('Find limits for aligned group'),/approval including layout, 0 seconds.*no switches remain/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Panel order readback gives every sample, market and interval and matches approved output',async()=>{
 const f=await trio33(true);await f.voice('Find largest aligned group with 0 additions');await f.voice('Lead aligned group with sample 2');
 const order=await f.voice('Read panel order for aligned group');
 assert.match(order,/panel 1, sample 2, silver 30 minutes.*panel 2, sample 1, gold (1|one) hour.*panel 3, sample 3, oil (1|one) hour/i);
 assert.deepEqual(f.calls,[]);await f.voice('Preview aligned group');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list,[{k:'xag',tf:'30m'},{k:'xau',tf:'1h'},{k:'wtico',tf:'1h'}]);f.live.dispose();
});
test('Panel order undo restores the prior custom lead and revokes the superseded approval',async()=>{
 const f=await trio33(true);await f.voice('Find largest aligned group with 0 additions');
 await f.voice('Lead aligned group with sample 2');await f.voice('Lead aligned group with sample 3');await f.voice('Preview aligned group');
 assert.match(await f.voice('Undo panel order for aligned group'),/restored sample 2 first/i);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);
 await f.voice('Preview aligned group');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list.map(x=>x.k),['xag','xau','wtico']);f.live.dispose();
});
test('Panel order undo cannot restore a lead from an old selection',async()=>{
 const f=await trio33(true);await f.voice('Find largest aligned group with 0 additions');await f.voice('Lead aligned group with sample 2');
 await f.voice('Find largest aligned group with 0 additions');assert.match(await f.voice('Undo panel order for aligned group'),/no earlier panel order/i);
 assert.match(await f.voice('Read panel order for aligned group'),/panel 1, sample 1, gold/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Targeted group retry previews one approved study and leaves the rest pending',async()=>{
 const f=await interrupted33();f.state.indicators.pop();const n=f.calls.length;
 await f.voice('Retry only ATR 5 in aligned group');assert.equal(f.calls.length,n);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.slice(n).filter(c=>c.do==='ind').map(c=>[c.list[0].t,c.list[0].n]),[['atr',5]]);
 f.state.indicators.push('ATR 5');assert.match(await f.voice('Audit aligned group'),/visible, atr 5.*missing, rsi 14/i);
 assert.match(await f.voice('Save partial aligned group'),/remaining additions, 2/i);f.live.dispose();
});
test('Targeted group retry rejects visible and unplanned settings and invalidates the earlier preview',async()=>{
 const f=await interrupted33();const n=f.calls.length;
 await f.voice('Retry only ATR 5 in aligned group');
 assert.match(await f.voice('Retry only RSI 14 in aligned group'),/already visible/i);
 await f.voice('Apply chart setup');assert.equal(f.calls.length,n);
 assert.match(await f.voice('Retry only ATR 6 in aligned group'),/outside the current preparation.*missing, atr 5/i);
 await f.voice('Apply chart setup');assert.equal(f.calls.length,n);f.live.dispose();
});
test('Targeted group retry checks the chart again before approval',async()=>{
 const f=await interrupted33();const n=f.calls.length;await f.voice('Retry only ATR 5 in aligned group');
 f.state.indicators.push('ATR 5');await f.voice('Apply chart setup');assert.equal(f.calls.length,n);
 assert.match(await f.voice('Verify aligned group'),/remaining additions, 1/i);f.live.dispose();
});
test('Finish a timed group through a targeted retry and approve a reordered layout only after verification',async()=>{
 const f=await group33();await f.voice(fit33(20));await f.voice('Use timed aligned group');
 await f.voice('Prepare aligned group');await f.voice('Apply chart setup');f.state.indicators.push('WMA 16');await f.voice('Verify aligned group');
 await f.voice('Open next aligned group');f.set(0);await f.voice('Prepare aligned group');
 await f.voice('Retry only WMA 8 in aligned group');await f.voice('Apply chart setup');f.state.indicators.push('WMA 8');
 assert.match(await f.voice('Verify aligned group'),/group verified/i);
 assert.match(await f.voice('Find limits for aligned group'),/no switches remain/i);
 await f.voice('Lead aligned group with sample 4');await f.voice('Preview aligned group');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.at(-1).list.map(c=>c.k),['eurusd','xau','xag']);
 assert.deepEqual(f.calls.filter(c=>c.do==='ind').map(c=>c.list[0].n),[16,8]);f.live.dispose();
});
test('Combined group delays show a missed deadline when each delay alone fits',async()=>{
 const f=await group33();await f.voice(fit33(12));await f.voice('Use timed aligned group');
 const result=await f.voice('Test group delays 2 seconds per approval and 1 second per switch');
 assert.match(result,/approval delays alone including layout, margin 0 seconds.*switch delays alone, margin 5 seconds.*together, 13 seconds, short by 1 second/i);
 assert.match(await f.voice('Check timed aligned group'),/remaining, 6 seconds.*margin 6 seconds/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Combined group delays preserve measured travel and report independent approval risk',async()=>{
 const f=await measuredSwitch33();const n=f.calls.length;
 const result=await f.voice('Test group delays 5 seconds per approval and 1 second per switch');
 assert.match(result,/approval delays alone including layout, short by 1 second.*switch delays alone, margin 8 seconds.*together, 18 seconds, short by 2 seconds/i);
 assert.equal(f.calls.length,n);f.live.dispose();
});
test('Combined group delays skip switch penalties when only layout approval remains',async()=>{
 const f=await group33();await f.voice(fit33(5));await f.voice('Use timed aligned group');
 const result=await f.voice('Test group delays 2 seconds per approval and 9 seconds per switch');
 assert.match(result,/no switches remain.*together, 3 seconds, margin 2 seconds/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Open group panel targets the requested position after reordering and revokes the layout preview',async()=>{
 const f=await trio33(true);await f.voice('Find largest aligned group with 0 additions');await f.voice('Lead aligned group with sample 2');
 await f.voice('Preview aligned group');await f.voice('Open aligned group panel 2');
 assert.deepEqual(f.calls,[{do:'chart',market:'xau',frame:'1h'}]);await f.voice('Apply chart setup');assert.equal(f.calls.length,1);
 f.set(0);assert.match(await f.voice('Open aligned group panel 2'),/already on panel 2, sample 1/i);assert.equal(f.calls.length,1);f.live.dispose();
});
test('Open group panel refuses missing positions, changed charts and expired evidence',async()=>{
 const f=await trio33(true);await f.voice('Find largest aligned group with 0 additions');
 assert.match(await f.voice('Open aligned group panel 4'),/panel from 1 through 3/i);
 f.state.indicators.push('WMA 99');await f.voice('Open aligned group panel 1');assert.deepEqual(f.calls,[]);
 f.state.indicators.pop();f.time(125000);await f.voice('Open aligned group panel 1');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Open group panel does not interrupt an unfinished chart setup',async()=>{
 const f=await group33();await f.voice('Prepare aligned group');assert.match(await f.voice('Open aligned group panel 1'),/finish and verify/i);
 assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');assert.equal(f.calls.at(-1).list[0].n,16);f.live.dispose();
});
test('Trace group duplicates separates excess originals from prepared copies and missing steps',async()=>{
 const f=await interrupted33(),n=f.calls.length;
 f.state.indicators.push('EMA 20','RSI 14','RSI 14');
 assert.match(await f.voice('Trace duplicates for aligned group'),/excess originals, ema 20, 1 copy.*excess prepared additions, rsi 14, 2 copies.*missing additions, atr 5/i);
 assert.equal(f.calls.length,n);f.live.dispose();
});
test('Trace group duplicates separates lost originals from unrelated repeated indicators',async()=>{
 const f=await group33();await f.voice('Prepare aligned group');
 f.state.indicators.splice(0,1,'SMA 18','SMA 18');
 assert.match(await f.voice('Trace duplicates for aligned group'),/excess originals, none.*lost originals, ema 40, 1 copy.*missing additions, wma 16.*unplanned settings, sma 18, 2 copies/i);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Trace group duplicates keeps an exact prepared result available for verification',async()=>{
 const f=await group33();await f.voice('Prepare aligned group');f.state.indicators.push('WMA 16');
 assert.match(await f.voice('Trace duplicates for aligned group'),/excess originals, none.*excess prepared additions, none.*missing additions, none/i);
 assert.match(await f.voice('Verify aligned group'),/remaining additions, 1/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('An unrelated chart question invalidates an ambiguous reply but preserves earlier tie answers',async()=>{
 const f=await multiTie33();await f.voice('Exclude that market');await f.voice('Review restrictions for aligned group');
 assert.match(await f.voice('Include that market'),/fresh group question/i);
 assert.match(await f.voice('Clarify timed aligned group'),/sample 2.*options 2.*options 3/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Group panel comparison previews just the selected positions in spoken order, preserving the full group',async()=>{
 const f=await trio33(true);await f.voice('Find largest aligned group with 0 additions');await f.voice('Lead aligned group with sample 2');
 await f.voice('Compare aligned group panels 3 and 1');assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');assert.equal(f.calls.length,1);assert.equal(f.calls[0].do,'charts');
 assert.deepEqual(f.calls[0].list,[{k:'wtico',tf:'1h'},{k:'xag',tf:'30m'}]);
 await f.voice('Preview aligned group');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['xag','xau','wtico']);f.live.dispose();
});
test('Group panel comparison rejects identical or absent positions and revokes older previews',async()=>{
 for(const pair of ['1 and 1','1 and 4']){
  const f=await trio33(true);await f.voice('Find largest aligned group with 0 additions');await f.voice('Preview aligned group');
  assert.match(await f.voice('Compare aligned group panels '+pair),/two different panels/i);
  await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
 }
});
test('Group panel comparison rejects approval after reordering, source drift or expiry',async()=>{
 for(const change of ['reorder','drift','expire']){
  const f=await trio33(true);await f.voice('Find largest aligned group with 0 additions');await f.voice('Compare aligned group panels 1 and 3');
  if(change==='reorder')await f.voice('Lead aligned group with sample 3');else if(change==='drift')f.state.indicators.push('EMA 10');else f.time(125000);
  await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
 }
});
test('Group timeline places focused work first and identifies when only layout approval misses the deadline',async()=>{
 const f=await group33();await f.voice(fit33(6));await f.voice('Use timed aligned group');
 assert.match(await f.voice('Timeline for aligned group'),/sample 2 at 2 seconds.*sample 1 at 5 seconds.*layout approval at 6 seconds.*all stages fit/i);
 f.time(5000);assert.match(await f.voice('Timeline for aligned group'),/first late stage, layout approval, by 1 second/i);
 f.set(0);assert.match(await f.voice('Timeline for aligned group'),/sample 1 at 2 seconds.*sample 2 at 5 seconds/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Group timeline uses measured travel for remaining work and reports the first late chart',async()=>{
 const f=await measuredSwitch33();f.time(20000);const n=f.calls.length;
 assert.match(await f.voice('Timeline for aligned group'),/sample 2 at 6 seconds.*layout approval at 7 seconds.*first late stage, sample 2, by 2 seconds/i);
 assert.equal(f.calls.length,n);f.live.dispose();
});
test('Group timeline reports layout alone for an already matched subset',async()=>{
 const f=await group33();await f.voice(fit33(5));await f.voice('Use timed aligned group');
 assert.match(await f.voice('Timeline for aligned group'),/from now, layout approval at 1 second.*all stages fit/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Trace group originals quantifies plausible period substitutions on the actual chart interval',async()=>{
 const f=await group33();await f.voice('Prepare aligned group');
 f.state.indicators.splice(0,2,'EMA 42','ATR 7');
 const reply=await f.voice('Trace originals for aligned group');
 assert.match(reply,/ema 40.*possible replacement, ema 42.*1200 to 1260 minutes, 60 minutes longer/i);
 assert.match(reply,/atr 10.*possible replacement, atr 7.*300 to 210 minutes, 90 minutes shorter/i);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Trace group originals distinguishes absence from a different study and excludes prepared additions',async()=>{
 const f=await group33();await f.voice('Prepare aligned group');f.state.indicators.splice(0,1,'SMA 40','WMA 16');
 const reply=await f.voice('Trace originals for aligned group');
 assert.match(reply,/missing originals, ema 40.*no unexpected ema period/i);assert.doesNotMatch(reply,/possible replacement/i);
 f.state.indicators.splice(0,1,'EMA 40');assert.match(await f.voice('Trace originals for aligned group'),/all original indicator copies are present/i);
 assert.match(await f.voice('Verify aligned group'),/remaining additions, 1/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Trace group originals refuses to infer a substitution from multiple candidate periods',async()=>{
 const f=await group33();await f.voice('Prepare aligned group');f.state.indicators.splice(0,1,'EMA 39','EMA 42');
 const reply=await f.voice('Trace originals for aligned group');
 assert.match(reply,/ambiguous replacement, ema 39, ema 42/i);assert.doesNotMatch(reply,/possible replacement|longer|shorter/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('An impossible new search preserves the prior group and restrictions but revokes pending approval',async()=>{
 const f=await group33();await f.voice('Protect sample 2 in aligned group');await f.voice('Preview aligned group');
 assert.match(await f.voice('Find largest aligned group with 0 additions including sample 3'),/previous plan retained/i);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);
 assert.match(await f.voice('Review restrictions for aligned group'),/sample 2 read only/i);
 await f.voice('Preview aligned group');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.at(-1).list.map(c=>c.k),['xau','xag']);f.live.dispose();
});
test('Group break plan identifies the last verified stage and subtracts unused time before the break',async()=>{
 const f=await group33();await f.voice(fit33(10));await f.voice('Use timed aligned group');
 assert.match(await f.voice('Plan aligned group break in 4 seconds'),/finish through sample 2.*2 seconds.*resume at sample 1.*maximum estimated break, 2 seconds/i);
 assert.match(await f.voice('Plan aligned group break in 5 seconds'),/finish through sample 1.*5 seconds.*resume at layout approval.*4 seconds/i);
 assert.match(await f.voice('Plan aligned group break in 6 seconds'),/all stages through layout approval fit/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Group break plan declines a partial stage and respects the original finish',async()=>{
 const f=await group33();await f.voice(fit33(6));await f.voice('Use timed aligned group');
 assert.match(await f.voice('Plan aligned group break in 1 second'),/no complete stage.*resume at sample 2.*short by 1 second/i);
 f.time(6000);assert.match(await f.voice('Plan aligned group break in 9 seconds'),/finish through sample 2.*resume at sample 1.*at or after the deadline/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Group break plan caps the checkpoint at review expiry when the finish target is later',async()=>{
 const f=await group33();f.time(100000);await f.voice(fit33(60));await f.voice('Use timed aligned group');
 f.time(115000);assert.match(await f.voice('Plan aligned group break in 10 seconds'),/finish through sample 2.*resume at sample 1.*at or after the deadline/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Explain group panel separates saved goal spans from optional local periods',async()=>{
 const f=await trio33(true);await f.voice('Find largest aligned group with 0 additions');
 const reply=await f.voice('Explain aligned group panel 2');
 assert.match(reply,/panel 2, silver 30 minutes.*goal, ema 1200 minutes uses 40 bars here.*panel 1 uses 20 bars.*panel 3 uses 20 bars.*optional local settings, atr 10, rsi 28/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Explain group panel respects custom positions and excludes charts outside the subset',async()=>{
 const f=await trio33(false,false,'',false,true);await f.voice('Find largest aligned group with 0 additions');
 await f.voice('Lead aligned group with sample 2');const reply=await f.voice('Explain aligned group panel 2');
 assert.match(reply,/panel 2, gold.*uses 20 bars here.*panel 1 uses 40 bars.*optional local settings, atr 5, rsi 14/i);
 assert.doesNotMatch(reply,/panel 3|panel 4|wma/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Explain group panel rejects missing positions and unverified settings',async()=>{
 const f=await group33();assert.match(await f.voice('Explain aligned group panel 2'),/finish and verify/i);
 await f.voice('Resize aligned group to 0 total additions');assert.match(await f.voice('Explain aligned group panel 3'),/panel from 1 through 2/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Plan group recovery prioritizes conflicting copies and lost originals before spending',async()=>{
 const f=await interrupted33();const n=f.calls.length;
 f.state.indicators.splice(0,1,'WMA 8','SMA 5');
 assert.match(await f.voice('Plan recovery for aligned group'),/check excess copies of wma 8.*unexpected settings, sma 5.*missing originals, ema 20.*exceed the group budget by 1.*confirm the baseline/i);
 assert.equal(f.calls.length,n);f.live.dispose();
});
test('Plan group recovery estimates a partial checkpoint without taking it',async()=>{
 const f=await interrupted33();const n=f.calls.length;
 assert.match(await f.voice('Plan recovery for aligned group'),/save partial progress first, rsi 14.*still missing here, atr 5.*budget after saving, 2/i);
 assert.match(await f.voice('Save partial aligned group'),/remaining additions, 2/i);
 assert.equal(f.calls.length,n);f.live.dispose();
});
test('Plan group recovery preserves a pending approval and verifies a finished stage only on request',async()=>{
 const f=await group33();await f.voice('Prepare aligned group');
 assert.match(await f.voice('Plan recovery for aligned group'),/original settings intact.*wma 16/i);
 assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');assert.equal(f.calls.at(-1).list[0].n,16);
 f.state.indicators.push('WMA 16');const n=f.calls.length;
 assert.match(await f.voice('Plan recovery for aligned group'),/exact result.*without retrying.*after verification, 1/i);
 assert.match(await f.voice('Verify aligned group'),/remaining additions, 1/i);
 assert.equal(f.calls.length,n);f.live.dispose();
});
test('Full layout preview cannot displace a pending pair setup in the same market review',async()=>{
 const f=await trio33();await f.voice('Find largest aligned group with 0 additions');
 await f.voice('Read verified pair 2 and 3');await f.voice('Plan pair alignment');await f.voice('Preview pair alignment');
 assert.match(await f.voice('Preview aligned group'),/resolve pending chart work/i);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);
 await f.voice('Preview pair alignment');await f.voice('Apply chart setup');assert.equal(f.calls.at(-1).list[0].n,16);f.live.dispose();
});
test('Omit group panel by position for one approved comparison while preserving the original order',async()=>{
 const f=await trio33(true,false,'',false,'equal');await f.voice('Find largest aligned group with 0 additions');
 await f.voice('Lead aligned group with sample 3');await f.voice('Preview aligned group without panel 2');
 assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list.map(c=>c.k),['wtico','xag','eurusd']);
 await f.voice('Preview aligned group');await f.voice('Apply chart setup');assert.deepEqual(f.calls[1].list.map(c=>c.k),['wtico','xau','xag','eurusd']);f.live.dispose();
});
test('Omit group panel cannot remove a required sample after reordering or via pair comparison',async()=>{
 const f=await trio33(true);await f.voice('Find largest aligned group with 0 additions including sample 2');
 await f.voice('Require sample 1 in aligned group');await f.voice('Lead aligned group with sample 2');
 assert.match(await f.voice('Preview aligned group without panel 1'),/sample 2 is required/i);
 assert.match(await f.voice('Preview aligned group without panel 2'),/sample 1 is required/i);
 assert.match(await f.voice('Compare aligned group panels 1 and 3'),/sample 1 is required/i);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Omit group panel refuses single-panel results, unavailable positions or a stale order',async()=>{
 const f=await trio33();await f.voice('Find largest aligned group with 0 additions');
 assert.match(await f.voice('Preview aligned group without panel 2'),/at least two panels/i);f.live.dispose();
 const g=await trio33(true);await g.voice('Find largest aligned group with 0 additions');
 assert.match(await g.voice('Preview aligned group without panel 4'),/1 through 3/i);
 await g.voice('Preview aligned group without panel 2');await g.voice('Lead aligned group with sample 3');await g.voice('Apply chart setup');assert.deepEqual(g.calls,[]);g.live.dispose();
});
test('Group start comparison shows the extra trip and lost deadline if work begins away from focus',async()=>{
 const f=await group33();await f.voice(fit33(6));await f.voice('Use timed aligned group');
 assert.match(await f.voice('Compare aligned group start charts'),/focused chart first saves 1 second.*sample 2 first, 6 seconds, margin 0 seconds.*sample 1 first, 7 seconds, short by 1 second/i);
 f.set(2);assert.match(await f.voice('Compare aligned group start charts'),/same travel.*sample 1 first, 7 seconds.*sample 2 first, 7 seconds/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Group start comparison uses measured travel when only one chart is left',async()=>{
 const f=await measuredSwitch33();const n=f.calls.length;
 assert.match(await f.voice('Compare aligned group start charts'),/only one starting chart.*sample 2 first, 7 seconds, margin 9 seconds/i);
 assert.equal(f.calls.length,n);f.live.dispose();
});
test('Group start comparison excludes chart visits when only layout remains',async()=>{
 const f=await group33();await f.voice(fit33(5));await f.voice('Use timed aligned group');
 assert.match(await f.voice('Compare aligned group start charts'),/layout approval only, 1 second, margin 4 seconds/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
async function repairOriginal33(){
 const f=await trio33();f.set(2);await f.voice('Find largest aligned group with 5 additions');
 await f.voice('Prepare aligned group');f.state.indicators.shift();return f;
}
test('Original group repair isolates lost baseline indicators and charges one repair after repeated previews',async()=>{
 const f=await repairOriginal33();await f.voice('Preview original repair for aligned group');await f.voice('Preview original repair for aligned group');
 assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(c=>c.do==='ind').map(c=>[c.list[0].t,c.list[0].n]),[['ema',20]]);
 f.state.indicators.push('EMA 20');assert.match(await f.voice('Verify aligned group'),/repairs counted, 1.*still pending/i);
 await f.voice('Verify aligned group');const n=f.calls.length;await f.voice('Retry aligned group');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.slice(n).filter(c=>c.do==='ind').map(c=>c.list[0].t).sort(),['atr','rsi']);
 f.state.indicators.push('ATR 5','RSI 14');await f.voice('Verify aligned group');
 assert.match(await f.voice('Compare budgets for aligned group'),/already counted, 3/i);f.live.dispose();
});
test('Original group repair reserves all outstanding edits and rejects competing settings',async()=>{
 const f=await group33();await f.voice('Prepare aligned group');f.state.indicators.shift();
 assert.match(await f.voice('Preview original repair for aligned group'),/short by 1.*reserving/i);
 f.state.indicators.push('EMA 39');assert.match(await f.voice('Preview original repair for aligned group'),/unexpected copies or substitutions/i);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Original group repair invalidates approval on drift and counts a repaired partial result once',async()=>{
 const f=await repairOriginal33();await f.voice('Preview original repair for aligned group');f.state.indicators.push('RSI 14');
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);
 await f.voice('Preview original repair for aligned group');await f.voice('Apply chart setup');f.state.indicators.push('EMA 20');
 assert.match(await f.voice('Save partial aligned group'),/remaining additions, 3.*repairs counted, 1/i);
 assert.match(await f.voice('Compare budgets for aligned group'),/already counted, 2/i);f.live.dispose();
});
test('Original group repair refuses to add a duplicate when one baseline copy remains',async()=>{
 const state={ready:true,market:'gold',frame:'1h',indicators:['EMA 20','ATR 5','ATR 5']};
 const f=await grid33(['Save voice study goal','Discard voice setup','Sample current chart'],{chartState:()=>state});
 Object.assign(state,{market:'silver',indicators:['EMA 20','WMA 8']});
 await f.voice('Sample current chart');await f.voice('Plan market review');await f.voice('Choose market review 1');await f.voice('Verify market review');
 Object.assign(state,{market:'gold',indicators:['EMA 20','ATR 5','ATR 5']});await f.voice('Verify market review');
 await f.voice('Find largest aligned group with 4 additions');await f.voice('Prepare aligned group');state.indicators.pop();
 assert.match(await f.voice('Preview original repair for aligned group'),/ambiguous duplicate originals/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Group pause estimate adds a return to the focused chart without mutating the schedule',async()=>{
 const f=await group33();await f.voice(fit33(10));await f.voice('Use timed aligned group');
 assert.match(await f.voice('Check aligned group after a 5 second pause'),/return to sample 2 adds 1 second.*short by 2 seconds.*maximum estimated time away, 3 seconds/i);
 assert.match(await f.voice('Check timed aligned group'),/remaining, 6 seconds.*margin 4 seconds/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Group pause estimate counts measured travel once and recognizes a missed return deadline',async()=>{
 const f=await measuredSwitch33();const n=f.calls.length;
 assert.match(await f.voice('Check aligned group after a 5 second pause'),/return switch already counted.*margin 4 seconds.*time away, 9 seconds/i);
 f.set(1);assert.match(await f.voice('Check aligned group after a 5 second pause'),/sample 2 adds 4 seconds.*margin 4 seconds.*time away, 9 seconds/i);
 f.time(18000);assert.match(await f.voice('Check aligned group after a 5 second pause'),/short by 6 seconds.*immediate return misses/i);
 assert.equal(f.calls.length,n);f.live.dispose();
});
test('Group pause estimate keeps final layout approval and no study switches',async()=>{
 const f=await group33();await f.voice(fit33(5));await f.voice('Use timed aligned group');
 assert.match(await f.voice('Check aligned group after a 4 second pause'),/layout approval only.*margin 0 seconds.*time away, 4 seconds/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Trace group study translates local bar counts in the configured panel order',async()=>{
 const f=await trio33(true);await f.voice('Find largest aligned group with 0 additions');await f.voice('Lead aligned group with sample 2');
 const reply=await f.voice('Trace aligned group study ATR 10 from panel 1');
 assert.match(reply,/300 minutes.*panel 1.*atr 10, visible.*panel 2.*atr 5, visible.*panel 3.*atr 5, visible/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Trace group study distinguishes planned additions, absent settings and impossible conversions',async()=>{
 const f=await group33();assert.match(await f.voice('Trace aligned group study WMA 8 from panel 3'),/480 minutes.*wma 8, pending.*wma 16, pending.*wma 8, visible/i);
 assert.match(await f.voice('Trace aligned group study ATR 9 from panel 2'),/270 minutes.*no exact whole bar period.*atr 9, absent/i);
 assert.match(await f.voice('Trace aligned group study ATR 600 from panel 1'),/outside the 999 bar limit/i);
 assert.match(await f.voice('Trace aligned group study ATR 5 from panel 4'),/source panel from 1 through 3/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Trace group study reports duplicate copies instead of claiming a unique match',async()=>{
 const state={ready:true,market:'gold',frame:'1h',indicators:['EMA 20','ATR 5','ATR 5']};
 const f=await grid33(['Save voice study goal','Discard voice setup','Sample current chart'],{chartState:()=>state});
 Object.assign(state,{market:'silver',indicators:['EMA 20','ATR 5']});
 for(const q of ['Sample current chart','Plan market review','Choose market review 1','Verify market review'])await f.voice(q);
 Object.assign(state,{market:'gold',indicators:['EMA 20','ATR 5','ATR 5']});await f.voice('Verify market review');
 await f.voice('Find largest aligned group with 0 additions');
 assert.match(await f.voice('Trace aligned group study ATR 5 from panel 1'),/panel 1.*atr 5, ambiguous, 2 copies.*panel 2.*atr 5, visible/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Cancel original repair releases an unused reservation and blocks stale approval',async()=>{
 const f=await repairOriginal33();await f.voice('Preview original repair for aligned group');
 assert.match(await f.voice('Cancel original repair for aligned group'),/reservation released/i);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);
 f.state.indicators.push('EMA 20','ATR 5','RSI 14');await f.voice('Verify aligned group');
 assert.match(await f.voice('Compare budgets for aligned group'),/already counted, 2/i);f.live.dispose();
});
test('Cancel original repair retains a partial restoration and identifies the unfinished original',async()=>{
 const f=await trio33();f.set(2);await f.voice('Find largest aligned group with 6 additions');
 await f.voice('Prepare aligned group');f.state.indicators=[];await f.voice('Preview original repair for aligned group');
 f.state.indicators.push('WMA 8');
 assert.match(await f.voice('Cancel original repair for aligned group'),/restored, wma 8.*reservation retained.*still missing, ema 20/i);
 await f.voice('Preview original repair for aligned group');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(c=>c.do==='ind').map(c=>c.list[0].t),['ema']);
 f.state.indicators.push('EMA 20');assert.match(await f.voice('Verify aligned group'),/repairs counted, 2/i);f.live.dispose();
});
test('Cancel original repair revokes the approval away from the pending chart without releasing its budget',async()=>{
 const f=await repairOriginal33();await f.voice('Preview original repair for aligned group');f.set(0);
 assert.match(await f.voice('Cancel original repair for aligned group'),/approval revoked.*return to sample 3/i);
 f.set(2);f.state.indicators.shift();await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);
 f.state.indicators.push('EMA 20');assert.match(await f.voice('Cancel original repair for aligned group'),/reservation retained.*verify the restored originals/i);
 assert.match(await f.voice('Verify aligned group'),/repairs counted, 1/i);f.live.dispose();
});
test('Same interval preview uses focus, preserves the custom lead and keeps the full layout available',async()=>{
 const f=await trio33(true);await f.voice('Find largest aligned group with 0 additions');await f.voice('Lead aligned group with sample 3');
 f.set(0);await f.voice('Preview same interval for aligned group');assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls[0].list,[{k:'wtico',tf:'1h'},{k:'xau',tf:'1h'}]);
 await f.voice('Preview aligned group');await f.voice('Apply chart setup');assert.deepEqual(f.calls[1].list.map(c=>c.k),['wtico','xau','xag']);f.live.dispose();
});
test('Same interval preview rejects singletons, nonmembers and exclusion of a mandatory market',async()=>{
 const f=await trio33(true);await f.voice('Find largest aligned group with 0 additions including sample 2');
 assert.match(await f.voice('Preview same interval for aligned group'),/no other panel/i);
 f.set(0);assert.match(await f.voice('Preview same interval for aligned group'),/sample 2 is required/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
 const g=await trio33();await g.voice('Find largest aligned group with 0 additions');g.set(2);
 assert.match(await g.voice('Preview same interval for aligned group'),/focus a verified chart/i);assert.deepEqual(g.calls,[]);g.live.dispose();
});
test('Same interval preview rechecks market focus even when the newly focused interval matches',async()=>{
 const f=await trio33(true);await f.voice('Find largest aligned group with 0 additions');f.set(0);
 await f.voice('Preview same interval for aligned group');f.set(2);await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Group bottleneck separates study work, measured switches and final layout approval',async()=>{
 const f=await measuredSwitch33();f.time(20000);const n=f.calls.length;
 assert.match(await f.voice('Find bottleneck for aligned group'),/study approvals 2 seconds.*switches 4 seconds.*layout approval 1 second.*longest, switches.*saving 3 seconds.*close the gap/i);
 f.time(23000);assert.match(await f.voice('Find bottleneck for aligned group'),/saving 4 seconds.*shortfall of 2 seconds/i);
 assert.equal(f.calls.length,n);f.live.dispose();
});
test('Group bottleneck identifies equal study and travel times without summing tied savings',async()=>{
 const f=await group33();await f.voice(fit33(12).replace('1 second per switch','4 seconds per switch'));await f.voice('Use timed aligned group');
 f.time(12000);assert.match(await f.voice('Find bottleneck for aligned group'),/tied for longest, study approvals and switches.*saving 4 seconds.*shortfall of 1 second/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Group bottleneck counts only final approval when a comparison is ready',async()=>{
 const f=await group33();await f.voice(fit33(5));await f.voice('Use timed aligned group');
 assert.match(await f.voice('Find bottleneck for aligned group'),/study approvals 0 seconds.*switches 0 seconds.*longest, layout approval.*all stages fit/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Combined group recovery previews originals first and skips completed additions',async()=>{
 const f=await repairOriginal33();f.state.indicators.push('RSI 14');
 await f.voice('Preview combined recovery for aligned group');assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(c=>c.do==='ind').map(c=>[c.list[0].t,c.list[0].n]),[['ema',20],['atr',5]]);
 f.state.indicators.push('EMA 20','ATR 5');assert.match(await f.voice('Verify aligned group'),/remaining additions, 2.*repairs counted, 1/i);
 assert.match(await f.voice('Compare budgets for aligned group'),/already counted, 3/i);f.live.dispose();
});
test('Combined group recovery invalidates the plan on drift and requires both kinds of work',async()=>{
 const f=await repairOriginal33();await f.voice('Preview combined recovery for aligned group');
 f.state.indicators.push('RSI 14','ATR 5');await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);
 assert.match(await f.voice('Preview combined recovery for aligned group'),/all prepared additions are visible/i);
 f.state.indicators.push('EMA 20');assert.match(await f.voice('Preview combined recovery for aligned group'),/no repair needed/i);f.live.dispose();
});
test('Combined group recovery rejects extra copies and insufficient repair room',async()=>{
 const f=await group33();await f.voice('Prepare aligned group');f.state.indicators.shift();
 assert.match(await f.voice('Preview combined recovery for aligned group'),/short by 1/i);
 f.state.indicators.push('ATR 10');assert.match(await f.voice('Preview combined recovery for aligned group'),/unexpected copies/i);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Combined group recovery blocks eight edits and offers separate baseline restoration',async()=>{
 const f=await trio33(false,false,'',true);f.set(0);await f.voice('Find largest aligned group with 11 additions');
 await f.voice('Prepare aligned group');f.state.indicators.shift();
 assert.match(await f.voice('Preview combined recovery for aligned group'),/exceeds seven additions.*separately/i);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Group comparability flags identical labels with different spans in custom panel order',async()=>{
 const state={ready:true,market:'gold',frame:'1h',indicators:['EMA 20','ATR 5','ATR 10']};
 const f=await grid33(['Save voice study goal','Discard voice setup','Sample current chart'],{chartState:()=>state});
 Object.assign(state,{market:'silver',frame:'30m',indicators:['EMA 40','ATR 10','ATR 20']});
 for(const q of ['Sample current chart','Plan market review','Choose market review 1','Verify market review'])await f.voice(q);
 Object.assign(state,{market:'gold',frame:'1h',indicators:['EMA 20','ATR 5','ATR 10']});await f.voice('Verify market review');
 await f.voice('Find largest aligned group with 0 additions');await f.voice('Lead aligned group with sample 2');
 const reply=await f.voice('Audit comparability for aligned group');
 assert.match(reply,/atr 10 spans 300 minutes on panel 1, 600 minutes on panel 2/i);assert.doesNotMatch(reply,/ema/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Group comparability ignores repeated labels on equal intervals and correctly converted periods',async()=>{
 const f=await trio33(true);await f.voice('Find largest aligned group with 0 additions');
 assert.match(await f.voice('Audit comparability for aligned group'),/no identical study labels/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Group comparability requires verified panels and rejects changed evidence',async()=>{
 const f=await group33();assert.match(await f.voice('Audit comparability for aligned group'),/finish and verify/i);
 await f.voice('Resize aligned group to 0 total additions');f.state.indicators.push('ATR 5');
 assert.match(await f.voice('Audit comparability for aligned group'),/recheck changed charts/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Group checkpoints reserve later switches and layout approval before setting each deadline',async()=>{
 const f=await group33();await f.voice(fit33(10));await f.voice('Use timed aligned group');
 assert.match(await f.voice('Plan checkpoints for aligned group'),/sample 2 within 6 seconds.*sample 1 within 9 seconds.*layout approval within 10 seconds/i);
 f.time(10000);assert.match(await f.voice('Plan checkpoints for aligned group'),/sample 2 due now.*sample 1 within 3 seconds.*layout approval within 4 seconds.*short by 2 seconds/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Group checkpoints retain overdue stages alongside upcoming deadlines and past finish targets',async()=>{
 const f=await group33();await f.voice(fit33(6));await f.voice('Use timed aligned group');
 f.time(7000);assert.match(await f.voice('Plan checkpoints for aligned group'),/sample 2 overdue by 1 second.*sample 1 within 2 seconds.*layout approval within 3 seconds/i);
 f.time(11000);assert.match(await f.voice('Plan checkpoints for aligned group'),/sample 2 overdue by 5 seconds.*sample 1 overdue by 2 seconds.*layout approval overdue by 1 second/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Group checkpoints remove verified stages and keep the original layout deadline',async()=>{
 const f=await measuredSwitch33();const n=f.calls.length;
 const result=await f.voice('Plan checkpoints for aligned group');
 assert.match(result,/sample 2 within 15 seconds.*layout approval within 16 seconds/i);assert.doesNotMatch(result,/sample 1/i);
 assert.equal(f.calls.length,n);f.live.dispose();
});
test('Recovery capacity recommends combined work and preserves the existing approval',async()=>{
 const f=await repairOriginal33();await f.voice('Preview combined recovery for aligned group');
 assert.match(await f.voice('Check recovery capacity for aligned group'),/originals, 1.*prepared additions, 2.*approvals.*each, 1.*slots needed, 1.*preview combined recovery/i);
 assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');assert.equal(f.calls.filter(c=>c.do==='ind').length,3);f.live.dispose();
});
test('Recovery capacity separates eight changes across two approvals',async()=>{
 const f=await trio33(false,false,'',true);f.set(0);await f.voice('Find largest aligned group with 11 additions');
 await f.voice('Prepare aligned group');f.state.indicators.shift();
 assert.match(await f.voice('Check recovery capacity for aligned group'),/originals, 1.*prepared additions, 7.*each, 2.*original repair separately.*retry/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Recovery capacity surfaces both budget and excess copy blockers',async()=>{
 const f=await group33();await f.voice('Prepare aligned group');f.state.indicators.shift();f.state.indicators.push('ATR 10');
 assert.match(await f.voice('Check recovery capacity for aligned group'),/manual review.*unexpected copies.*ATR 10.*budget short by 1/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Recovery capacity tracks live progress until no approvals remain',async()=>{
 const f=await repairOriginal33();const check=()=>f.voice('Check recovery capacity for aligned group');
 f.state.indicators.push('ATR 5','RSI 14');assert.match(await check(),/each, 1.*preview original repair/i);
 f.state.indicators.push('EMA 20');assert.match(await check(),/each, 0.*verify aligned group/i);
 f.state.indicators.splice(1,1);assert.match(await check(),/each, 1.*retry aligned group/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Recovery capacity sends ambiguous original copies for manual review',async()=>{
 const state={ready:true,market:'gold',frame:'1h',indicators:['EMA 20','ATR 5','ATR 5']};
 const f=await grid33(['Save voice study goal','Discard voice setup','Sample current chart'],{chartState:()=>state});
 Object.assign(state,{market:'silver',indicators:['EMA 20','WMA 8']});
 await f.voice('Sample current chart');await f.voice('Plan market review');await f.voice('Choose market review 1');await f.voice('Verify market review');
 Object.assign(state,{market:'gold',indicators:['EMA 20','ATR 5','ATR 5']});await f.voice('Verify market review');
 await f.voice('Find largest aligned group with 4 additions');await f.voice('Prepare aligned group');state.indicators.pop();
 assert.match(await f.voice('Check recovery capacity for aligned group'),/manual review.*ambiguous duplicate originals, ATR 5/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Joint priority review catches a budget conflict and preserves the timed proposal',async()=>{
 const f=await group33();await f.voice('Give sample 3 priority 5 in aligned group');await f.voice('Give sample 1 priority 3 in aligned group');
 assert.match(await f.voice('Review priorities for aligned group'),/at least 3 additions.*short by 1/i);
 await f.voice('Undo priority for aligned group');await f.voice(fit33(2));
 assert.match(await f.voice('Review priorities for aligned group'),/at least 2 additions.*short by .*second/i);
 assert.match(await f.voice('Use timed aligned group'),/samples 1, 2/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Exclusion comparison relaxes one rule hypothetically and keeps the active restriction',async()=>{
 const f=await group33();await f.voice('Exclude sample 4 in aligned group');
 assert.match(await f.voice('Explain exclusions for aligned group'),/current maximum, 2 markets.*sample 4.*maximum including it, 3 markets/i);
 assert.match(await f.voice('Review restrictions for aligned group'),/sample 4 excluded/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
