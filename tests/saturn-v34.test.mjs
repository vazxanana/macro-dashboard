import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
async function talk34(fail=false,options={}){
 const elements=[];const el=()=>({dataset:{},style:{setProperty(){}},append(...a){this.children=a},prepend(){},setAttribute(){},toggleAttribute(){},remove(){}});
 let port;const asked=[],requests=[];const spoken=[],scheduled=new Map(),track={addEventListener(){},stop(){}};
 const w={AureumPetTasks:Tasks34,document:{createElement(){const e=el();elements.push(e);return e}},navigator:{mediaDevices:{getUserMedia:async()=>({getAudioTracks:()=>[track],getTracks:()=>[track]})}},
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
 const speak=()=>{for(let i=0;i<80;i++)port.onmessage({data:{rms:i<25?.09:0,pcm:new Int16Array(340)}});};
 if(!options.manual)await start();
 const voice=async text=>{scheduled.get(260)?.();spoken.length=0;speak();requests.at(-1).finish(text);await flush();return spoken.join(' ');};
 return {live,asked,requests,spoken,flush,start,speak,voice,track,scheduled,elements,tap:()=>form.children[0].onclick(),mute:()=>elements.find(e=>e.className==="ac-live-mute").onclick(),feed:(r,x)=>port.onmessage({data:{rms:r,pcm:new Int16Array(340).fill(x)}})};
}
import {createRequire} from 'node:module';
const Tasks34=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function grid34(commands=[],opts={}){
 const calls=[],env={now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),chart:(market,frame)=>{calls.push({do:'chart',market,frame});return 'OK'},desk:s=>{calls.push(s);return 'OK'}};
 const f=await talk34(false,{ask:async (q,check)=>{const steps=Tasks34.plan(q),r=await (check?Tasks34.runVoicePreview(steps,env,check):Tasks34.run(steps,env));assert.ok(r.ok,r.text);return r.text},...opts});
 for(const q of ['Start voice setup for gold one hour','Add EMA 20',...commands])await f.voice(q);
 const apply=async(expected,tail='')=>{
  assert.deepEqual(f.asked,[]);await f.voice('Preview voice comparison'+tail);assert.equal(f.asked.length,1);
  assert.deepEqual(calls,[]);await f.voice('Apply chart setup');
  assert.deepEqual(calls.filter(s=>s.do==='ind').map(s=>[s.market,s.frame,s.list[0].n]),expected);f.live.dispose();
 };
 return {...f,calls,apply};
}
async function trio34(tie=false,third=false,budget="",wide=false,four=false){
 const common=scale=>wide?[1,2,3,4,5,6].map(i=>"SMA "+i*scale):[];
 let now=0;
 const state={ready:true,market:'gold',frame:'1h',indicators:['EMA 20','ATR 5','RSI 14']};
 if(third==='sparse')state.indicators.pop();else if(third)state.indicators.push('WMA 8');
 const f=await grid34(['Save voice study goal','Discard voice setup','Sample current chart'],{chartState:()=>state,setup:w=>{w.Date=class extends Date{static now(){return now}}}});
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
test('Named comparison resolves checked markets and opens only the approved gold and silver panels',async()=>{
 const f=await trio34();
 assert.match(await f.voice('Compare gold and silver with 0 additions'),/comparison ready, samples 1, 2/i);
 await f.voice('Preview aligned group');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.equal(f.calls.length,1);assert.deepEqual(f.calls[0].list,[{k:'xau',tf:'1h'},{k:'xag',tf:'30m'}]);f.live.dispose();
});
test('Named comparison resolves this chart by verified focus and requires a separate approval',async()=>{
 const f=await trio34();
 assert.match(await f.voice('Compare this chart and gold with 0 additions'),/comparison ready, samples 1, 2/i);
 await f.voice('Preview aligned group');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list.map(c=>c.k),['xag','xau']);f.live.dispose();
});
test('Named comparison rejects unavailable markets and unverified chart focus without changing charts',async()=>{
 const f=await trio34();
 assert.match(await f.voice('Compare gold and eurusd with 0 additions'),/no verified sample for eurusd/i);
 f.set(3);assert.match(await f.voice('Compare this chart and gold with 0 additions'),/focus a verified chart/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Named comparison expands gold and silver to the largest affordable subset without opening charts',async()=>{
 const f=await trio34(false,false,'',false,true);
 assert.match(await f.voice('Compare gold and silver with 2 additions and include others'),/comparison ready, samples 1, 2, 4\./i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Named comparison saves a switch only when the focused chart needs work and preserves exact ties',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const body=source.match(/function namedComparisonSwitches\([^)]*\)\{[\s\S]*?\n \}\s*function namedComparisonPreference\([^)]*\)\{[\s\S]*?\n \}/)[0];
 const prefer=runInNewContext(body+'\nnamedComparisonPreference');
 const gold={},silver={},oil={},euro={};
 const option=(third,edits,n)=>({
  rows:[gold,silver,third].map((x,i)=>({x,steps:Array(edits[i])})),
  visits:edits.filter(Boolean).length,cost:edits.reduce((a,b)=>a+b,0),targets:new Set(Array.from({length:n},(_,i)=>i))
 });
 const a=option(oil,[1,0,1],4),b=option(euro,[0,1,2],5),c=option(euro,[1,0,1],4);
 const fits=[a,b,c];
 assert.deepEqual([...prefer(fits,silver)],[b]);
 assert.deepEqual([...prefer(fits,gold)],[a,c]);
 assert.deepEqual([...prefer(fits,oil)],[a]);
 assert.deepEqual([...prefer([a,option(euro,[1,0,1],3)],null)],[a]);
 assert.deepEqual([...prefer([],null)],[]);
 assert.deepEqual(fits,[a,b,c]);
});
test('Named comparison gap quotes the smallest retry and preserves the earlier group',async()=>{
 const f=await trio34();await f.voice('Find largest aligned group with 0 additions');
 assert.match(await f.voice('Compare gold and oil with 1 addition'),/needs 2 additions more.*retry with 3 additions/i);
 assert.deepEqual(f.calls,[]);await f.voice('Preview aligned group');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['xau','xag']);f.live.dispose();
});
test('Named comparison gap distinguishes the review ceiling from a low request',async()=>{
 const f=await trio34(false,false,' with 2 additions');
 const reply=await f.voice('Compare gold and oil with 1 addition');
 assert.match(reply,/at least 3 additions.*2 additions left.*review budget is short by 1 addition/i);
 assert.doesNotMatch(reply,/retry with/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Named comparison gap flags incompatible periods without suggesting a larger budget',async()=>{
 const state={ready:true,market:'gold',frame:'1h',indicators:['EMA 20']};
 const f=await grid34(['Save voice study goal','Discard voice setup','Sample current chart'],{chartState:()=>state});
 Object.assign(state,{market:'oil',frame:'30m',indicators:['EMA 40','ATR 5']});
 await f.voice('Sample current chart');await f.voice('Plan market review');await f.voice('Choose market review 1');await f.voice('Verify market review');
 Object.assign(state,{market:'gold',frame:'1h',indicators:['EMA 20']});await f.voice('Verify market review');
 const reply=await f.voice('Compare gold and oil with 1 addition');
 assert.match(reply,/no compatible comparison.*intervals.*indicator space/i);assert.doesNotMatch(reply,/retry with/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Named comparisons preserve prepared work and prevent double selection of the same market',async()=>{
 const f=await trio34();assert.match(await f.voice('Compare this chart and silver with 0 additions'),/same chart/i);
 await f.voice('Compare gold and oil with 3 additions');f.set(0);await f.voice('Prepare aligned group');
 assert.match(await f.voice('Compare gold and silver with 0 additions'),/prepared chart/i);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Named comparison protection drops extra markets that would change silver',async()=>{
 const f=await trio34(false,false,'',false,true);
 assert.match(await f.voice('Compare gold and silver with 2 additions and include others without changing silver'),/samples 1, 2\./i);
 assert.deepEqual(f.calls,[]);await f.voice('Preview aligned group');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['xau','xag']);f.live.dispose();
});
test('Named comparison protection refuses a mandatory edit to gold and keeps the prior plan',async()=>{
 const f=await trio34();await f.voice('Compare gold and silver with 0 additions');
 assert.match(await f.voice('Compare gold and oil with 3 additions without changing gold'),/Cannot keep sample 1 unchanged\./i);
 assert.deepEqual(f.calls,[]);await f.voice('Preview aligned group');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['xau','xag']);f.live.dispose();
});
test('Named switch limit counts both required edits when neither chart is focused',async()=>{
 const f=await trio34();
 assert.match(await f.voice('Compare gold and oil with 3 additions and at most 1 switch'),/minimum chart switches, 2/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Named switch limit permits two edited markets when work can begin on the current chart',async()=>{
 const f=await trio34();f.set(0);
 assert.match(await f.voice('Compare gold and oil with 3 additions and at most 1 switch'),/comparison ready, samples 1, 3/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Named comparison timeframe filters both markets and rejects a missing interval',async()=>{
 const f=await trio34();
 assert.match(await f.voice('Compare gold at 30m and silver at 30m with 0 additions'),/no verified sample for gold at 30 minutes/i);
 assert.match(await f.voice('Compare gold at 1h and silver at 30m with 0 additions'),/comparison ready, samples 1, 2/i);
 await f.voice('Preview aligned group');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list,[{k:'xau',tf:'1h'},{k:'xag',tf:'30m'}]);f.live.dispose();
});
test('Named comparison timeframe resolves duplicate market samples by exact interval',async()=>{
 const charts=[{market:'gold',frame:'1h',indicators:['EMA 20']},{market:'gold',frame:'30m',indicators:['EMA 40']},{market:'silver',frame:'1h',indicators:['EMA 20']}];
 let i=0;const f=await grid34(['Save voice study goal','Discard voice setup','Sample current chart'],{chartState:()=>({ready:true,...charts[i]})});
 for(i of [1,2])await f.voice('Sample current chart');
 await f.voice('Plan market review');await f.voice('Choose market review 2');
 for(i of [2,1])await f.voice('Verify market review');
 assert.match(await f.voice('Compare gold at 1h and silver with 0 additions'),/no verified sample for gold at 1 hour/i);
 assert.match(await f.voice('Compare gold at 30m and silver with 0 additions'),/comparison ready, samples 2, 3/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('A zero switch plan respects explicit intervals and retains protected membership on resize',async()=>{
 const f=await trio34(false,false,'',false,true);
 assert.match(await f.voice('Compare gold at 1h and silver at 30m with 2 additions and include others without changing silver and at most 0 switches'),/samples 1, 2\..*switches from here, 0/i);
 await f.voice('Resize aligned group to 4 total additions');
 assert.match(await f.voice('Review restrictions for aligned group'),/sample 2 required by original request.*sample 2 read only/i);
 await f.voice('Preview aligned group');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['xau','xag']);f.live.dispose();
});
test('Named comparison timeframe requires an explicit interval for two verified samples of one market',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const resolve=runInNewContext(source.slice(source.indexOf('const sampleUnits='),source.indexOf('function sampleSpans('))+'\nnamedComparisonMarket');
 const checked=['1h','30m'].map((frame,i)=>({id:i+1,sample:{base:'chart gold '+frame}}));
 assert.match(resolve('gold',checked).error,/multiple samples for gold/i);
 assert.equal(resolve('gold at 30m',checked).id,2);
 assert.equal(resolve('gold at 1h',checked).id,1);
});
test('Named panel order follows the spoken pair on approval',async()=>{
 const f=await trio34();
 await f.voice('Compare silver and gold with 0 additions');
 await f.voice('Preview aligned group');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list,[{k:'xag',tf:'30m'},{k:'xau',tf:'1h'}]);f.live.dispose();
});
test('Named panel order keeps the pair together after a manual lead and restores it on undo',async()=>{
 const f=await trio34(false,false,'',false,'equal');
 await f.voice('Compare silver and gold with 0 additions and include others');
 await f.voice('Lead aligned group with sample 4');
 assert.match(await f.voice('Read panel order for aligned group'),/panel 1, sample 4.*panel 2, sample 2.*panel 3, sample 1/i);
 await f.voice('Undo panel order for aligned group');
 assert.match(await f.voice('Read panel order for aligned group'),/panel 1, sample 2.*panel 2, sample 1.*panel 3, sample 4/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Named protection advice identifies only the unavoidable addition on gold',async()=>{
 const f=await trio34();
 const reply=await f.voice('Compare gold and oil with 3 additions without changing gold');
 assert.match(reply,/Cannot keep sample 1 unchanged\. Every compatible comparison would add WMA 8\./i);
 assert.doesNotMatch(reply,/ATR|RSI/i);await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Named protection advice lists both required oil edits in the local interval',async()=>{
 const f=await trio34();
 const reply=await f.voice('Compare gold and oil with 3 additions without changing oil');
 assert.match(reply,/Cannot keep sample 3 unchanged\..*add average range 5 and RSI 14\./i);
 assert.doesNotMatch(reply,/WMA/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Named protection advice intersects alternatives and avoids guessing on empty input',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const body=source.match(/function namedComparisonProtectionAdvice\([^)]*\)\{[\s\S]*?\n \}/)[0];
 const advise=runInNewContext(body+'\nnamedComparisonProtectionAdvice');
 const option=(...steps)=>({rows:[{x:{id:2},steps:['add SMA 4']},{x:{id:1},steps}]});
 const a=option('add WMA 8','add EMA 20'),b=option('add ATR 5','add WMA 8');
 const reply=advise([a,b],1);assert.match(reply,/would add WMA 8\./i);assert.doesNotMatch(reply,/EMA|ATR|SMA/i);
 assert.match(advise([a,option('add RSI 14')],1),/no single edit/i);
 assert.equal(advise([],1),'Cannot keep sample 1 unchanged. No compatible comparison found.');
});
test('Travel advice identifies the two possible starting markets and refuses impossible switch caps',async()=>{
 const f=await trio34();
 assert.match(await f.voice('Compare gold and oil with 3 additions and at most 1 switch'),/minimum chart switches, 2.*start on sample 1 or 3/i);
 assert.match(await f.voice('Compare gold and oil with 3 additions and at most 0 switches'),/minimum chart switches, 2.*no starting chart/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Travel advice reports the cheapest additional budget from the current chart before suggesting relocation',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const advice=runInNewContext(source.slice(source.indexOf('function namedComparisonTravelAdvice('),source.indexOf('function namedComparisonPreference('))+'\nnamedComparisonTravelAdvice');
 const a={id:1},b={id:2},c={id:3};
 const option=(cost,...markets)=>({cost,visits:markets.length,rows:markets.map(x=>({x,steps:['edit']}))});
 const plans=[option(2,a,b),option(6,c),option(4,b,c),option(5,a)];
 assert.match(advice(plans,2,1,c),/minimum chart switches, 2.*from here needs 2 more additions/i);
 assert.match(advice(plans.slice(0,1),2,1,c),/start on sample 1 or 2/i);
 assert.match(advice([plans[0],plans[3]],2,0,c),/start on sample 1 with 3 more additions/i);
});
test('Continue a named comparison navigates, prepares and checks interrupted work without automatic edits',async()=>{
 const f=await trio34();await f.voice('Compare gold and oil with 3 additions');
 await f.voice('Continue this comparison');assert.equal(f.calls[0].do,'chart');f.set(0);
 await f.voice('Continue this comparison');assert.equal(f.calls.length,1);
 await f.voice('Continue this comparison');assert.equal(f.calls.length,1);
 await f.voice('Apply chart setup');assert.equal(f.calls.at(-1).do,'ind');f.live.dispose();
});
test('Continue a ready named comparison requests only a preview and ignores generic groups',async()=>{
 const f=await trio34();await f.voice('Find largest aligned group with 0 additions');
 assert.match(await f.voice('Continue this comparison'),/named market comparison/i);
 await f.voice('Compare silver and gold with 0 additions');await f.voice('Continue this comparison');
 assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list.map(c=>c.k),['xag','xau']);f.live.dispose();
});
test('Named indicator origins match verified indicators by span and leave the layout alone',async()=>{
 const f=await trio34();
 await f.voice('Compare silver and oil with 3 additions');
 const reply=await f.voice('Why these additions');
 assert.match(reply,/oil WMA 8 requires silver WMA 16 for 480 minutes/i);
 assert.match(reply,/silver average range 10 requires oil average range 5 for 300 minutes/i);
 assert.match(reply,/silver RSI 28 requires oil RSI 14 for 840 minutes/i);
 assert.doesNotMatch(reply,/gold|EMA/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Named indicator origins explain a zero addition comparison',async()=>{
 const f=await trio34();
 await f.voice('Compare silver and gold with 0 additions');
 assert.match(await f.voice('Why these additions'),/no additions needed/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Named indicator origins never use planned studies as verified evidence for a goal',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const explain=runInNewContext(source.slice(source.indexOf('const sampleUnits='),source.indexOf('function namedComparisonTravelAdvice('))+'\nnamedComparisonOrigins');
 const rows=['show gold 1h','show silver 30m'].map((base,i)=>({x:{id:i+1,sample:{base},observed:[]},steps:['add ema '+(20*(i+1))]}));
 const reply=explain({rows},[2,1]);
 assert.match(reply,/saved goal only, add silver EMA 40 for 1200 minutes.*saved goal only, add gold EMA 20 for 1200 minutes/i);
 assert.doesNotMatch(reply,/requires/i);
});
test('Extra comparison cost counts cross-chart additions and switch savings from current focus',async()=>{
 const f=await trio34(false,false,'',false,true);
 await f.voice('Compare gold and silver with 2 additions and include others');
 assert.match(await f.voice('What do the extra charts cost'),/2 additions and 1 chart switch.*0 on extra charts and 2 on the named pair/i);
 f.set(3);assert.match(await f.voice('What do the extra charts cost'),/2 additions and 2 chart switches/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Extra comparison cost distinguishes optional edits from work the named pair already needs',async()=>{
 const f=await trio34(false,false,'',false,true);
 await f.voice('Compare gold and oil with 4 additions and include others');
 assert.match(await f.voice('What do the extra charts cost'),/1 addition and 0 chart switches.*1 on extra charts and 0 on the named pair/i);
 await f.voice('Compare gold and silver with 4 additions and include others');
 assert.match(await f.voice('What do the extra charts cost'),/4 additions and 2 chart switches.*2 on extra charts and 2 on the named pair/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Extra comparison cost reports a pair-only selection without implying more work',async()=>{
 const f=await trio34();await f.voice('Compare gold and silver with 0 additions');
 assert.match(await f.voice('What do the extra charts cost'),/only the two named charts.*no extra work/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Named omission blockers count the cost of retaining every selected market',async()=>{
 const f=await trio34(false,false,'',false,true);
 await f.voice('Compare gold and silver with 2 additions and include others');
 const reply=await f.voice('Why leave those markets out');
 assert.match(reply,/sample 3, oil.*total additions needed, 4.*budget short by 2/i);
 assert.doesNotMatch(reply,/sample 4/i);assert.deepEqual(f.calls,[]);
 assert.match(await f.voice('Resume aligned group'),/remaining additions, 2/i);f.live.dispose();
});
test('Named omission blockers check each extra market against protected silver',async()=>{
 const f=await trio34(false,false,'',false,true);
 await f.voice('Compare gold and silver with 4 additions and include others without changing silver');
 const reply=await f.voice('Why leave those markets out');
 for(const id of [3,4])assert.match(reply,new RegExp('sample '+id+', [a-z]+[.] Cannot keep sample 2 unchanged[.] Every compatible comparison would add WMA 16','i'));
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Named omission blockers preserve the starting chart when checking the initial switch limit',async()=>{
 const f=await trio34();
 await f.voice('Compare gold and silver with 4 additions and include others and at most 0 switches');
 f.set(2);assert.match(await f.voice('Why leave those markets out'),/sample 3.*switches needed from the original start, 2.*initial limit, 0/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Named omission blockers report full inclusion without chart activity',async()=>{
 const f=await trio34();await f.voice('Compare gold and silver with 4 additions and include others');
 assert.match(await f.voice('Why leave those markets out'),/all verified markets are included/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Drop optional charts reprices the pair in spoken order and lets users undo the restriction',async()=>{
 const f=await trio34(false,false,'',false,true);await f.voice('Compare silver and gold with 2 additions and include others');
 assert.match(await f.voice('Drop the extra charts'),/kept samples 2, 1.*saved 2/i);
 await f.voice('Continue this comparison');assert.deepEqual(f.calls,[]);
 assert.match(await f.voice('Undo restriction for aligned group'),/samples 1, 2, 4/i);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Drop optional charts never removes a required market',async()=>{
 const f=await trio34(false,false,'',false,true);await f.voice('Compare gold and silver with 2 additions and include others');
 await f.voice('Require sample 4 in aligned group');assert.match(await f.voice('Drop the extra charts'),/sample 4 is required/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Comparison habit pattern follows market intervals across reversed and renumbered samples',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const pattern=runInNewContext(source.slice(source.indexOf('function namedComparisonPattern('),source.indexOf('function namedComparisonOrigins('))+'\nnamedComparisonPattern');
 const charts=[{id:1,sample:{base:'show gold 1h'}},{id:2,sample:{base:'show silver 30m'}}];
 const first=pattern([2,1],charts,1);
 assert.ok(first.key);assert.equal(first.lead,'silver');assert.equal(first.protectedMarket,'gold');
 charts[0].id=4;
 const reversed=pattern([4,2],charts,0);
 assert.equal(reversed.key,first.key);assert.equal(reversed.lead,'gold');assert.equal(reversed.protectedMarket,'');
 charts[0].sample.base='show gold 4h';assert.notEqual(pattern([4,2],charts,0).key,first.key);
});
test('Comparison habit pattern suggests the usual lead and preserves the explicitly requested order',async()=>{
 const f=await trio34();
 await f.voice('Learn my comparison habits');
 for(let i=0;i<2;i++)await f.voice('Compare silver and gold with 0 additions');
 assert.match(await f.voice('Compare gold and silver with 0 additions'),/usually lead with silver/i);
 await f.voice('Preview aligned group');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list,[{k:'xau',tf:'1h'},{k:'xag',tf:'30m'}]);f.live.dispose();
});
test('Comparison protection habit warns about edits to silver without changing the requested selection',async()=>{
 const f=await trio34(false,false,'',false,true);
 const compare='Compare gold and silver with 2 additions and include others';
 await f.voice('Learn my comparison habits');
 for(let i=0;i<2;i++)await f.voice(compare+' without changing silver');
 const reply=await f.voice(compare);
 assert.match(reply,/samples 1, 2, 4.*usually keep silver unchanged.*WMA 16/i);
 assert.doesNotMatch(reply,/WMA 8/i);assert.deepEqual(f.calls,[]);
 assert.match(await f.voice('Resume aligned group'),/remaining additions, 2/i);f.live.dispose();
});
test('Comparison protection habit requires a strict majority on the same pair and pending edits',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const body=source.match(/function namedComparisonProtectionHabit\([^)]*\)\{[\s\S]*?\n \}/)[0];
 const hint=runInNewContext(body+'\nnamedComparisonProtectionHabit');
 const pattern={key:'gold/silver',protectedMarket:''},keep={...pattern,protectedMarket:'silver'};
 const different={...keep,key:'oil/silver'};
 const best={rows:[{x:{sample:{base:'show silver 30m'}},steps:['add atr 10','add rsi 28']}]};
 assert.equal(hint([keep,different],pattern,best),'');
 assert.equal(hint([keep,keep,pattern,pattern],pattern,best),'');
 assert.match(hint([keep,keep,pattern,different],pattern,best),/usually keep silver unchanged.*ATR 10.*RSI 28/i);
 assert.equal(hint([keep,keep],keep,best),'');
 best.rows[0].steps=[];assert.equal(hint([keep,keep],pattern,best),'');
});
test('Comparison habit warnings flag omitted switches and higher additions after two identical requests',async()=>{
 const f=await trio34();
 await f.voice('Learn my comparison habits');
 for(let i=0;i<2;i++)assert.match(await f.voice('Compare gold and silver with 0 additions and at most 0 switches'),/Comparison ready/i);
 const reply=await f.voice('Compare gold and silver with 2 additions');
 assert.match(reply,/usual switch limit.*is 0/i);
 assert.match(reply,/usual addition budget.*is 0/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Comparison habit warnings require a strict majority for each limit within the same pair',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const warn=runInNewContext('('+source.slice(source.indexOf('function namedComparisonHabit('),source.indexOf('function namedComparisonCost('))+')');
 const a={key:'a',limit:2,cap:1},b={...a,key:'b'},c={...a,limit:3,cap:null};
 assert.equal(warn([a,b,b],a,4,null),'');
 assert.equal(warn([a,a,c,c],a,4,null),'');
 assert.equal(warn([a,a,c],a,1,1),'');
 assert.match(warn([a,a,c],a,2,2),/usual switch limit.*is 1/i);
 assert.doesNotMatch(warn([a,a,c],a,2,2),/usual addition budget/i);
 assert.match(warn([a,a,c],a,3,0),/usual addition budget.*is 2/i);
});
test('Habit history is opt-in, bounded and erasable without changing the comparison',async()=>{
 const f=await trio34(),q='Compare gold and silver with 0 additions';
 await f.voice(q);assert.match(await f.voice('Inspect my comparison habits'),/learning is off/i);
 await f.voice('Learn my comparison habits');
 await f.voice('Compare gold and oil with 0 additions');
 assert.match(await f.voice('Inspect my comparison habits'),/no comparisons learned/i);
 for(let i=0;i<13;i++)await f.voice(q);
 assert.match(await f.voice('Inspect my comparison habits'),/remembered requests, 12.*led with gold in 12/i);
 await f.voice('Undo last comparison habit');
 assert.match(await f.voice('Inspect my comparison habits'),/remembered requests, 11/i);
 await f.voice('Forget my comparison habits');
 assert.match(await f.voice('Inspect my comparison habits'),/learning is off/i);
 await f.voice('Continue this comparison');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['xau','xag']);f.live.dispose();
});
test('Undo withdraws a comparison reminder and fresh reviews do not inherit preferences',async()=>{
 const f=await trio34(),q='Compare silver and gold with 0 additions';
 await f.voice('Learn my comparison habits');await f.voice(q);await f.voice(q);
 await f.voice('Undo last comparison habit');
 assert.doesNotMatch(await f.voice('Compare gold and silver with 0 additions'),/usually lead/i);
 await f.voice('Cancel market review');await f.voice('Plan market review');await f.voice('Choose market review 1');
 assert.match(await f.voice('Inspect my comparison habits'),/learning is off/i);f.live.dispose();
});
test('Comparison recipe needs repeated joint agreement on every setting for this pair',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const choose=runInNewContext(source.slice(source.indexOf('function namedComparisonRecipe('),source.indexOf('function namedComparisonPattern('))+'\nnamedComparisonRecipe');
 const a={key:'pair',lead:'gold',protectedMarket:'silver',limit:1,cap:null,extras:false};
 assert.equal(choose([a],'pair').recipe,null);
 for(const field of [{lead:'silver'},{protectedMarket:''},{limit:0},{cap:0},{extras:true}]){
  const b={...a,...field},history=[a,b,{...a},{...b},{...a,key:'other'}];
  const split=choose(history,'pair');
  assert.equal(split.count,2);assert.equal(split.total,4);assert.equal(split.recipe,null);
  const majority=choose([...history,a],'pair');
  assert.equal(majority.recipe,a);assert.equal(majority.count,3);assert.equal(majority.total,5);
 }
});
test('Comparison recipe prepares a repeated routine without opening any chart',async()=>{
 const f=await trio34();
 await f.voice('Learn my comparison habits');
 for(let i=0;i<2;i++)await f.voice('Compare silver and gold with 0 additions');
 assert.match(await f.voice('Compare gold and silver as usual'),/usual comparison ready/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Comparison recipe refuses a split history even with a repeated lead',async()=>{
 const f=await trio34();
 await f.voice('Learn my comparison habits');
 for(const limit of [0,2,0,2])await f.voice('Compare silver and gold with '+limit+' additions');
 assert.match(await f.voice('Compare gold and silver as usual'),/no consistent routine/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Comparison recipe summary explains a majority with protected silver and optional charts',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 await f.voice('Compare gold and silver with 0 additions');
 for(let i=0;i<2;i++)await f.voice('Compare gold and silver with 2 additions and include others without changing silver and at most 0 switches');
 const reply=await f.voice('Explain my usual comparison for gold and silver');
 assert.match(reply,/2 of 3 requests.*led with gold.*up to 2 additions.*switch limit, 0.*keep silver unchanged.*include other charts if they fit/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Comparison recipe summary explains an uncapped pair in the learned order',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 for(let i=0;i<2;i++)await f.voice('Compare silver and gold with 1 addition');
 const reply=await f.voice('Explain my usual comparison for gold and silver');
 assert.match(reply,/2 of 2 requests.*led with silver.*up to 1 addition\..*no switch limit.*neither chart is protected.*only this pair/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Usual comparison conflict preserves the latest silver protection even in reverse order',async()=>{
 const f=await trio34(false,false,'',false,true),q='Compare gold and silver with 2 additions and include others';
 await f.voice('Learn my comparison habits');await f.voice(q);await f.voice(q);
 await f.voice('Compare silver and gold with 2 additions and include others without changing silver');
 assert.match(await f.voice('Compare gold and silver as usual'),/keep silver unchanged.*current plan retained/i);
 assert.match(await f.voice('Review restrictions for aligned group'),/sample 2 read only/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Usual comparison conflict preserves a zero switch cap',async()=>{
 const f=await trio34(),q='Compare gold and silver with 4 additions and include others';
 await f.voice('Learn my comparison habits');await f.voice(q);await f.voice(q);await f.voice(q+' and at most 0 switches');
 assert.match(await f.voice('Compare gold and silver as usual'),/switch limit of 0.*current plan retained/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Usual comparison conflict preserves a required optional market',async()=>{
 const f=await trio34(false,false,'',false,true),q='Compare gold and silver with 2 additions and include others';
 await f.voice('Learn my comparison habits');await f.voice(q);await f.voice(q);await f.voice('Require sample 4 in aligned group');
 assert.match(await f.voice('Compare gold and silver as usual'),/include required sample 4.*current plan retained/i);
 assert.match(await f.voice('Review restrictions for aligned group'),/sample 4 required/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Usual comparison conflict permits stricter matching preferences and unrelated pairs',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const body=source.match(/function namedComparisonRecipeConflict\([^)]*\)\{[\s\S]*?\n \}/)[0];
 const conflict=runInNewContext(body+'\nnamedComparisonRecipeConflict');
 const plan={namedIds:[2,1],namedSwitchCap:1,rules:{1:'require',2:'protect'}};
 const checked=[{id:2,sample:{base:'show silver 30m'}}];
 assert.equal(conflict(plan,[1,2],{protectedMarket:'silver',cap:0},checked),'');
 assert.equal(conflict(plan,[2,3],{protectedMarket:'',cap:null},checked),'');
});
test('Usual comparison replays learned lead and protection without learning its own suggestion',async()=>{
 const f=await trio34(false,false,'',false,true);
 const request='Compare silver and gold with 2 additions and include others without changing silver and at most 0 switches';
 await f.voice('Learn my comparison habits');await f.voice(request);await f.voice(request);
 assert.match(await f.voice('Compare gold and silver as usual'),/usual comparison ready, samples 1, 2\./i);
 assert.match(await f.voice('Inspect my comparison habits'),/remembered requests, 2/i);
 await f.voice('Continue this comparison');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['xag','xau']);f.live.dispose();
});
test('Usual comparison checks the live starting point and never loosens the learned travel cap',async()=>{
 const f=await trio34();f.set(0);
 const request='Compare gold and oil with 3 additions and at most 1 switch';
 await f.voice('Learn my comparison habits');await f.voice(request);await f.voice(request);f.set(1);
 assert.match(await f.voice('Compare oil and gold as usual'),/minimum chart switches, 2/i);
 await f.voice('Forget my comparison habits');
 assert.match(await f.voice('Compare oil and gold as usual'),/learning is off/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Replaying a routine cannot lift a new exclusion or increase the current budget',async()=>{
 const f=await trio34(false,false,'',false,true);
 await f.voice('Learn my comparison habits');
 for(let i=0;i<2;i++)await f.voice('Compare gold and silver with 2 additions and include others');
 await f.voice('Compare gold and silver with 0 additions');
 assert.match(await f.voice('Compare gold and silver as usual'),/exclude sample 4.*remaining addition budget of 0/i);
 await f.voice('Continue this comparison');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['xau','xag']);f.live.dispose();
});
test('Comparison alternatives list tied routines most recent first without applying them',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 for(const limit of [0,2,0,2])await f.voice('Compare silver and gold with '+limit+' additions');
 const reply=await f.voice('List comparison routines for gold and silver');
 assert.match(reply,/routine 1\. In 2 of 4 requests.*up to 2 additions.*routine 2\. In 2 of 4 requests.*up to 0 additions/i);
 assert.doesNotMatch(reply,/routine 3/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Comparison alternatives rank frequency above recency and count singletons only in the denominator',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const list=runInNewContext(source.slice(source.indexOf('function namedComparisonAlternatives('),source.indexOf('function namedComparisonRecipe('))+'\nnamedComparisonAlternatives');
 const a={key:'pair',lead:'gold',protectedMarket:'silver',limit:1,cap:null,extras:false};
 const history=[a,a,a,{...a,cap:0},{...a,cap:0},{...a,extras:true},{...a,key:'other'},{...a,key:'other'}];
 const groups=list(history,'pair');
 assert.deepEqual(Array.from(groups,g=>[g.recipe.cap,g.count,g.total]),[[null,3,6],[0,2,6]]);
 assert.equal(history[0],a);
});
test('Comparison routine differences show the recent tied routine first across all settings',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 for(let i=0;i<2;i++)await f.voice('Compare gold and silver with 0 additions');
 for(let i=0;i<2;i++)await f.voice('Compare silver and gold with 2 additions and include others without changing silver and at most 0 switches');
 const reply=await f.voice('Compare routines for gold and silver');
 assert.match(reply,/first chart, silver versus gold.*addition budget, 2 versus 0.*switch limit, 0 versus no limit.*protected chart, silver versus none.*extra charts, allowed versus excluded/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Comparison routine differences omit shared settings',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 for(const budget of [2,2,1,1])await f.voice('Compare gold and silver with '+budget+' additions');
 const reply=await f.voice('Compare routines for gold and silver');
 assert.match(reply,/addition budget, 1 versus 2/i);
 assert.doesNotMatch(reply,/first chart|switch limit|protected chart|extra charts/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Forget comparison routine removes the most recent tie and retains the active chart order',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 for(const pair of ['gold and silver','silver and gold'])for(let i=0;i<2;i++)await f.voice('Compare '+pair+' with 0 additions');
 assert.match(await f.voice('Forget comparison routine 1 for gold and silver'),/removed 2 requests.*current plan retained/i);
 assert.match(await f.voice('Inspect my comparison habits'),/remembered requests, 2.*led with gold in 2/i);
 await f.voice('Continue this comparison');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['xag','xau']);f.live.dispose();
});
test('Forget comparison routine prioritizes frequency over recency and keeps unrelated comparisons',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 for(let i=0;i<2;i++)await f.voice('Compare gold and oil with 3 additions');
 for(let i=0;i<3;i++)await f.voice('Compare gold and silver with 0 additions');
 for(let i=0;i<2;i++)await f.voice('Compare silver and gold with 0 additions');
 assert.match(await f.voice('Forget comparison routine 1 for gold and silver'),/removed 3 requests/i);
 assert.match(await f.voice('Inspect my comparison habits'),/remembered requests, 4.*led with silver in 2/i);
 assert.match(await f.voice('Compare gold and oil as usual'),/usual comparison ready/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Forget comparison routine matches every field and preserves history order',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const body=source.match(/function namedComparisonForgetRoutine\([^)]*\)\{[\s\S]*?\n \}/)[0];
 const forget=runInNewContext(body+'\nnamedComparisonForgetRoutine');
 const recipe={key:'pair',lead:'gold',protectedMarket:'silver',limit:2,cap:0,extras:true};
 const others=[{key:'other'},{lead:'silver'},{protectedMarket:''},{limit:1},{cap:null},{extras:false}].map(change=>({...recipe,...change}));
 const history=Object.freeze([recipe,...others,{...recipe}]);
 assert.deepEqual(forget(history,'pair',recipe),others);
});
test('Explicit routine choice resolves split history without strengthening it or applying changes',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 for(const pair of ['silver and gold','gold and silver'])for(let i=0;i<2;i++)await f.voice('Compare '+pair+' with 0 additions');
 assert.match(await f.voice('Use comparison routine 2 for gold and silver'),/routine 2 ready/i);
 assert.match(await f.voice('Inspect my comparison habits'),/remembered requests, 4/i);
 await f.voice('Continue this comparison');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list.map(x=>x.k),['xag','xau']);f.live.dispose();
});
test('Numbered routine selection rejects missing entries and respects the active protection',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 for(let i=0;i<2;i++)await f.voice('Compare gold and silver with 0 additions');
 await f.voice('Compare gold and silver with 0 additions without changing gold');
 assert.match(await f.voice('Use comparison routine 3 for gold and silver'),/1 through 1/i);
 assert.match(await f.voice('Use comparison routine 1 for silver and gold'),/keep gold unchanged/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Comparison trial checks the routine while preserving the active panel order and history',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 for(let i=0;i<2;i++)await f.voice('Compare silver and gold with 0 additions');
 await f.voice('Compare gold and silver with 1 addition');
 assert.match(await f.voice('Test comparison routine 1 for gold and silver'),/routine 1\. Samples 1, 2\./i);
 assert.match(await f.voice('List comparison routines for gold and silver'),/in 2 of 3 requests/i);
 assert.match(await f.voice('Read panel order for aligned group'),/panel 1, sample 1.*panel 2, sample 2/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Comparison trial recalculates the switch limit after moving away from both charts',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');f.set(2);
 for(let i=0;i<2;i++)assert.match(await f.voice('Compare gold and oil with 3 additions and at most 1 switch'),/comparison ready/i);
 f.set(1);
 assert.match(await f.voice('Test comparison routine 1 for gold and oil'),/routine 1\. Minimum chart switches, 2/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Easiest comparison routine prefers fewer switches to extra charts without reinforcing history',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 for(const setup of ['0 additions','4 additions and include others'])for(let i=0;i<2;i++)await f.voice('Compare gold and silver with '+setup);
 await f.voice('Discard aligned group');
 assert.match(await f.voice('Find easiest routine for gold and silver'),/easiest routine, 2.*chart switches, 0.*additions, 0.*coverage, 2 charts/i);
 assert.match(await f.voice('Inspect my comparison habits'),/remembered requests, 4/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Easiest comparison routine flags exact ties between learned routines',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 for(const limit of [1,1,2,2])await f.voice('Compare gold and silver with '+limit+' additions');
 await f.voice('Discard aligned group');
 assert.match(await f.voice('Find easiest routine for gold and silver'),/exact tie between routines 1 and 2/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Easiest comparison routine explains blocked choices, edits, study coverage and equivalent groups',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const fn=name=>source.match(new RegExp('function '+name+'[(][^)]*[)][{][\\s\\S]*?\\n [}]'))[0];
 const recommend=runInNewContext([fn('namedComparisonSwitches'),fn('namedComparisonRecommend'),'namedComparisonRecommend'].join('\n'));
 const blocked={number:1,error:'Budget too low.'};
 assert.match(recommend([blocked]),/no feasible routine.*routine 1.*budget too low/i);
 const plan=(number,cost,size)=>({number,best:{rows:[{x:1,steps:[1]},{x:2,steps:[]}],cost,visits:1,targets:{size}}});
 const trials=Object.freeze([blocked,plan(2,3,6),plan(3,2,4),{...plan(4,2,5),tied:true}]);
 assert.match(recommend(trials,1),/easiest routine, 4.*chart switches, 0.*additions, 2.*5 study periods.*multiple chart groups/i);
});
test('Comparison trial includes eligible optional charts and honors a protected pair member',async()=>{
 const f=await trio34(false,false,'',false,'equal');await f.voice('Learn my comparison habits');
 for(let i=0;i<2;i++)await f.voice('Compare gold and silver with 0 additions and include others without changing silver and at most 0 switches');
 assert.match(await f.voice('Test comparison routine 1 for gold and silver'),/routine 1\. Samples 1, 2, 4\./i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Routine conflict check consolidates shared protection blockers and leaves the current selection intact',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 for(const pair of ['gold and silver','silver and gold'])for(let i=0;i<2;i++)await f.voice('Compare '+pair+' with 0 additions');
 for(let i=0;i<2;i++)await f.voice('Compare gold and silver with 0 additions without changing silver');
 const reply=await f.voice('Check routine conflicts for gold and silver');
 assert.match(reply,/routine 1 is ready.*routines 2, 3 are blocked/i);
 assert.equal(reply.match(/keep silver unchanged/gi)?.length,1);
 assert.match(await f.voice('Inspect my comparison habits'),/remembered requests, 6/i);
 assert.match(await f.voice('Review restrictions for aligned group'),/sample 2 read only/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Routine conflict check separates ties from ready choices and groups exact errors only',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const body=source.match(/function namedComparisonRoutineRisks\([^)]*\)\{[\s\S]*?\n \}/)[0];
 const report=runInNewContext(body+'\nnamedComparisonRoutineRisks');
 const trials=[{number:1,best:{},tied:true},{number:2,error:'Short by 1.'},{number:3,best:{},tied:false},{number:4,error:'Short by 2.'},{number:5,error:'Short by 1.'}];
 const reply=report(trials);
 assert.match(reply,/routine 3 is ready.*routine 1 is tied.*routines 2, 5 are blocked\. Short by 1\. Routine 4 is blocked\. Short by 2\./i);
 assert.equal(reply.match(/Short by 1/g).length,1);assert.match(report([]),/no repeated routines/i);
});
test('Shared edits intersect chart-specific steps across feasible routines without applying them',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 for(const pair of ['gold and oil','oil and gold'])for(let i=0;i<2;i++)await f.voice('Compare '+pair+' with 3 additions');
 assert.match(await f.voice('Find shared edits for gold and oil'),/across 2 feasible routines.*gold.*wma 8.*oil.*atr 5.*rsi 14/i);
 assert.deepEqual(f.calls,[]);assert.match(await f.voice('Inspect my comparison habits'),/remembered requests, 4/i);f.live.dispose();
});
test('Shared edits require two feasible routines and distinguish layouts with no common changes',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 for(let i=0;i<2;i++)await f.voice('Compare gold and silver with 0 additions');
 assert.match(await f.voice('Find shared edits for gold and silver'),/at least two feasible/i);
 for(let i=0;i<2;i++)await f.voice('Compare silver and gold with 0 additions');
 assert.match(await f.voice('Find shared edits for gold and silver'),/no shared additions/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Routine filter finds only layouts leaving the requested chart unchanged',async()=>{
 const f=await trio34(false,false,'',false,true);await f.voice('Learn my comparison habits');
 for(const settings of ['0 additions','2 additions and include others'])for(let i=0;i<2;i++)await f.voice('Compare gold and silver with '+settings);
 await f.voice('Discard aligned group');
 assert.match(await f.voice('Find a routine for gold and silver without changing silver'),/matching routines, 2\./i);
 assert.match(await f.voice('Inspect my comparison habits'),/remembered requests, 4/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Routine filter explains the edits preventing protection',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 for(let i=0;i<2;i++)await f.voice('Compare gold and oil with 3 additions');
 await f.voice('Discard aligned group');
 assert.match(await f.voice('Find a routine for gold and oil without changing gold'),/no routine keeps sample 1 unchanged.*routine 1.*would add WMA 8/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Routine filter rejects tied, blocked and incomplete layouts',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const filter=runInNewContext(source.slice(source.indexOf('function namedComparisonRoutineFilter('),source.indexOf('function namedComparisonTrial('))+'\nnamedComparisonRoutineFilter');
 const trials=[{number:1,best:{rows:[{x:{id:1},steps:[]}]},tied:true},{number:2,error:'Over budget.'},{number:3,best:{rows:[]}}];
 assert.match(filter(trials,1).error,/routine 1.*layouts tied.*routine 2.*over budget.*routine 3.*chart missing/i);
});
test('Routine fallback suggests a matching protection without changing selection or history',async()=>{
 const f=await trio34(),q='Compare gold and silver with 0 additions';
 await f.voice('Learn my comparison habits');
 for(let i=0;i<3;i++)await f.voice(q);
 for(let i=0;i<2;i++)await f.voice(q+' without changing silver');
 assert.match(await f.voice('Find fallback for comparison routine 1 for gold and silver'),/routine 1 is blocked.*try routine 2.*keep silver unchanged.*no selection changed/i);
 assert.match(await f.voice('Find fallback for comparison routine 2 for gold and silver'),/already ready/i);
 assert.match(await f.voice('Inspect my comparison habits'),/remembered requests, 5/i);
 assert.match(await f.voice('Review restrictions for aligned group'),/sample 2 read only/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Routine fallback refuses to loosen any original restriction and picks the fewest changed settings',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const body=['namedComparisonSwitches','namedComparisonRoutineFallback'].map(name=>source.slice(source.indexOf('function '+name+'(')).split('\n }')[0]+'\n }').join('\n');
 const fallback=runInNewContext(body+'\nnamedComparisonRoutineFallback');
 const recipe={lead:'gold',protectedMarket:'silver',cap:0,limit:2,extras:false};
 const best={visits:0,rows:[],cost:0};
 const trials=[{number:1,best,recipe,tied:true},...[{limit:3},{cap:null},{cap:1},{extras:true},{protectedMarket:''},{protectedMarket:'gold'}].map((change,i)=>({number:i+2,best,recipe:{...recipe,...change}}))];
 trials.push({number:8,best,recipe,tied:true},{number:9,error:'Blocked.',recipe});
 assert.match(fallback(trials,1,null),/tied layouts.*no unambiguous fallback/i);
 trials.push({number:10,best,recipe:{...recipe,lead:'silver',limit:1}},{number:11,best,recipe:{...recipe,limit:0}});
 assert.match(fallback(trials,1,null),/try routine 11.*budget from 2 to 0/i);
});
test('Timed comparison routines maximize coverage within the available time and include layout',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 for(const setup of ['0 additions','4 additions and include others'])for(let i=0;i<2;i++)await f.voice('Compare gold and silver with '+setup);
 await f.voice('Fit aligned group within 20 seconds at 1 second per approval plus 1 second per addition and 1 second per switch');
 await f.voice('Use timed aligned group');
 assert.match(await f.voice('Fit routines for gold and silver in 10 seconds'),/routine 1 fits best.*3 charts.*10 seconds including layout/i);
 assert.match(await f.voice('Fit routines for gold and silver in 9 seconds'),/routine 2 fits best.*2 charts.*1 second including layout/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Timed comparison routines use measured stages of seven, fallback times, travel and ties',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const fn=name=>source.match(new RegExp('function '+name+'[(][^)]*[)][{][\\s\\S]*?\\n [}]'))[0];
 const fit=runInNewContext([fn('namedComparisonSwitches'),fn('namedComparisonDuration'),fn('namedComparisonRoutineTime'),'namedComparisonRoutineTime'].join('\n'));
 const model={approval:1000,addition:1000,travel:500,stage:n=>n===7?2500:null};
 const best={rows:[{x:1,steps:Array(8)},{x:2,steps:[]}],visits:1,targets:{size:9}};
 const trials=[{number:1,best},{number:2,best}];
 assert.match(fit(trials,2,5,model),/routines 1 and 2 each need 6 seconds, short by 1 second/i);
 assert.match(fit(trials,1,5.5,model),/exact tie between routines 1 and 2.*5.5 seconds/i);
});
test('A fresh routine estimate cannot extend an adopted deadline or use an expired one',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 for(let i=0;i<2;i++)await f.voice('Compare gold and silver with 0 additions');
 await f.voice('Fit aligned group within 5 seconds at 1 second per approval plus 1 second per addition and 1 second per switch');
 await f.voice('Use timed aligned group');f.time(7500);
 assert.match(await f.voice('Fit routines for gold and silver in 20 seconds'),/short by 0.5 seconds/i);
 f.time(8100);assert.match(await f.voice('Fit routines for gold and silver in 30 seconds'),/expired/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Comparison mistake hints recognize repeated switch shortfalls after opting in',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 const q='Compare gold and oil with 3 additions and at most 1 switch';
 assert.doesNotMatch(await f.voice(q),/repeated/i);
 assert.match(await f.voice(q),/repeated switch limit shortfall.*minimum chart switches, 2/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Comparison mistake hints track the latest matching gap and isolate protection by market',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const body=source.match(/function namedComparisonMistakeHint\([^)]*\)\{[\s\S]*?\n \}/)[0];
 const hint=runInNewContext(body+'\nnamedComparisonMistakeHint');
 const budget={key:'go',kind:'budget',needed:3,allowed:0},protect={key:'go',kind:'protection',market:'oil'};
 const history=[budget,{...budget,allowed:1},{...budget,key:'gs'},protect];
 assert.match(hint(history,{...budget,allowed:2}),/repeated addition budget shortfall.*narrowed from 2 to 1/i);
 assert.match(hint(history,budget),/widened from 2 to 3/i);
 assert.match(hint(history,protect),/repeated conflict.*oil/i);
 assert.equal(hint(history,{...protect,market:'gold'}),'');
 assert.equal(hint(history,{...budget,kind:'switches'}),'');
 assert.equal(hint(history,{...budget,key:'other'}),'');
});
test('Comparison mistake summary waits for a repeated budget gap and leaves charts untouched',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 await f.voice('Compare gold and oil with 1 addition');
 assert.match(await f.voice('Review my comparison mistakes'),/no repeated comparison mistakes/i);
 await f.voice('Compare gold and oil with 1 addition');
 const reply=await f.voice('Review my comparison mistakes');
 assert.match(reply,/gold 1 hour and oil 1 hour.*addition budget.*2 times.*needed 3 and allowed 1.*short by 2 additions/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Comparison mistake summary separates intervals, mistake types and protected markets and uses the latest gap',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const report=runInNewContext(source.slice(source.indexOf('function namedComparisonMistakeSummary('),source.indexOf('function namedComparisonRoutineFilter('))+'\nnamedComparisonMistakeSummary');
 const key='show gold 1h|show silver 30m';
 const event={key,kind:'switches',needed:3,allowed:0};
 const keep={key,kind:'protection',market:'silver'};
 const events=[event,{...event,key:'show gold 4h|show silver 30m'},{...event,kind:'budget'},keep,{...keep,market:'gold'}];
 assert.match(report(events),/no repeated/i);
 const result=report([...events,{...event,needed:2,allowed:1},keep]);
 assert.match(result,/switch limit.*2 times.*short by 1 switch\./i);
 assert.match(result,/keeping silver unchanged blocked 2 requests/i);
 assert.doesNotMatch(result,/4h|keeping gold|addition budget|short by 3/i);
});
test('Comparison mistake hints distinguish a smaller shortfall on a later request',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 await f.voice('Compare gold and oil with 3 additions and at most 0 switches');
 assert.match(await f.voice('Compare gold and oil with 3 additions and at most 1 switch'),/repeated switch limit shortfall.*gap narrowed from 2 to 1/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Resolved comparison notices when a better start satisfies a recurring switch limit once',async()=>{
 const f=await trio34(),q='Compare gold and oil with 3 additions and at most 1 switch';
 await f.voice('Learn my comparison habits');
 for(let i=0;i<2;i++)assert.match(await f.voice(q),/minimum chart switches, 2/i);
 const loose=await f.voice('Compare gold and oil with 3 additions');
 assert.doesNotMatch(loose,/blocked earlier attempts/i);
 f.set(0);assert.match(await f.voice(q),/now meets the switch limit of 1.*blocked earlier attempts/i);
 assert.doesNotMatch(await f.voice(q),/blocked earlier attempts/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Resolved comparison preserves unrelated issues and requires explicit unchanged protection',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const fn=name=>source.match(new RegExp('function '+name+'[(][^)]*[)][{][\\s\\S]*?\\n [}]'))[0];
 const resolve=runInNewContext([fn('namedComparisonSwitches'),fn('namedComparisonResolved'),'namedComparisonResolved'].join('\n'));
 const x={sample:{base:'show silver 30m'}},best={visits:1,cost:2,rows:[{x,steps:[]}]};
 const budget={key:'a',kind:'budget',allowed:2},strict={...budget,allowed:1},other={...budget,key:'b'};
 const keep={key:'a',kind:'protection',market:'silver'},switches={key:'a',kind:'switches',allowed:1};
 const events=Object.freeze([budget,keep,strict,budget,keep,other,switches]);
 const partial=resolve(events,'a',best,x,'');
 assert.deepEqual(partial.remaining,[keep,strict,keep,other]);assert.match(partial.notice,/addition budget of 2/i);
 assert.doesNotMatch(partial.notice,/switch limit|silver/i);
 best.rows[0].steps=['add ema 20'];assert.deepEqual(resolve(partial.remaining,'a',best,x,'silver').remaining,partial.remaining);
 best.rows[0].steps=[];const done=resolve(partial.remaining,'a',best,x,'silver');
 assert.deepEqual(done.remaining,[strict,other]);assert.match(done.notice,/keep silver unchanged/i);
 assert.equal(resolve([budget],'a',best,x,'').notice,'');
});
test('Comparison conflict memory is optional and can be cleared separately from successful preferences',async()=>{
 const f=await trio34(),q='Compare gold and oil with 3 additions without changing gold';
 await f.voice(q);assert.doesNotMatch(await f.voice(q),/repeated conflict/i);
 await f.voice('Learn my comparison habits');await f.voice('Compare gold and silver with 0 additions');
 await f.voice(q);assert.match(await f.voice(q),/repeated conflict.*gold unchanged/i);
 assert.match(await f.voice('Review my comparison mistakes'),/keeping gold unchanged blocked 2/i);
 assert.match(await f.voice('Forget my comparison mistakes'),/conflicts cleared/i);
 assert.match(await f.voice('Inspect my comparison habits'),/remembered requests, 1/i);
 assert.doesNotMatch(await f.voice(q),/repeated conflict/i);
 await f.voice(q);await f.voice('Forget my comparison habits');await f.voice('Learn my comparison habits');
 assert.match(await f.voice('Review my comparison mistakes'),/no repeated/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('A review ceiling is not recorded as a repeated user budget shortfall',async()=>{
 const f=await trio34(false,false,' with 2 additions');
 await f.voice('Learn my comparison habits');
 for(let i=0;i<2;i++)await f.voice('Compare gold and oil with 1 addition');
 assert.match(await f.voice('Review my comparison mistakes'),/no repeated/i);f.live.dispose();
});
test('Comparison substitutes keep gold within the failed budget and leave the prior plan in place',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 await f.voice('Compare silver and gold with 0 additions');
 await f.voice('Compare gold and oil with 1 addition');
 assert.match(await f.voice('Find a substitute keeping gold'),/option 1, samples 1, 2/i);
 assert.match(await f.voice('Read panel order for aligned group'),/panel 1, sample 2.*panel 2, sample 1/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Comparison substitutes respect protected markets, chart switches, remaining room and edit costs',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const functions=['namedComparisonSubstitutes','alignedGroups','sampleSpans','namedComparisonSwitches'].map(name=>source.match(new RegExp('function '+name+'\\([^)]*\\)\\{[\\s\\S]*?\\n \\}'))[0]);
 const find=runInNewContext(functions.join('\n')+'\nnamedComparisonSubstitutes',{sampleUnits:{'1h':60}});
 const charts=['gold','oil','silver','eurusd','gbpusd','gold'].map((market,i)=>({id:i+1,sample:{base:'show '+market+' 1h'},frame:'1h',observed:['add ema 20'],occupied:1}));
 charts[2].observed.push('add atr 5');charts[3].observed=[];charts[4].drift=true;
 const check=(changes={},room=1)=>Array.from(find({ids:[1,2],limit:1,...changes},1,charts,{goal:{frame:'1h',steps:['add ema 20']}},charts[3],room),o=>o.ids);
 assert.deepEqual(check(),['1, 4','1, 3']);
 assert.deepEqual(check({protectedId:2}),[]);
 assert.deepEqual(check({protectedId:1}),['1, 4']);
 assert.deepEqual(check({cap:0}),['1, 4']);
 assert.deepEqual(check({},0),[]);
 assert.deepEqual(check({limit:0}),[]);
 charts[2].observed.pop();assert.deepEqual(check(),['1, 3','1, 4']);
});
test('Comparison restart suggests both edited charts but excludes the unedited start',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 await f.voice('Compare gold and oil with 3 additions and at most 1 switch');
 const reply=await f.voice('Where should I start instead');
 assert.match(reply,/best coverage, 2 charts.*start on gold.*1 switch.*start on oil.*1 switch/i);
 assert.doesNotMatch(reply,/silver/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Comparison restart honors optional charts when assessing maximum coverage',async()=>{
 const f=await trio34(false,false,'',false,true);await f.voice('Learn my comparison habits');
 await f.voice('Compare gold and oil with 3 additions and include others and at most 1 switch');
 assert.match(await f.voice('Where should I start instead'),/best coverage, 3 charts.*start on gold.*start on oil/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Comparison restart explains a switch limit no starting chart can meet',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 await f.voice('Compare gold and oil with 3 additions and at most 0 switches');
 assert.match(await f.voice('Where should I start instead'),/no starting chart.*minimum chart switches, 1/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Comparison retry jointly prices both limits and recalculates after a focus change',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 await f.voice('Compare gold and silver with 0 additions');
 await f.voice('Compare gold and oil with 1 addition and at most 1 switch');
 const check=()=>f.voice('What would make that comparison work');
 assert.match(await check(),/2 more additions.*budget to 3.*1 more switch.*limit to 2.*no selection changed/i);
 f.set(0);const reply=await check();assert.match(reply,/2 more additions.*budget to 3/i);assert.doesNotMatch(reply,/more switch/i);
 assert.match(await f.voice('Inspect my comparison habits'),/remembered requests, 1/i);
 await f.voice('Continue this comparison');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['xau','xag']);f.live.dispose();
});
test('Comparison retry preserves the protected market and never proposes adjustments above the review ceiling',async()=>{
 const f=await trio34(false,false,' with 2 additions');await f.voice('Learn my comparison habits');
 const q='Compare gold and oil with 1 addition';
 await f.voice(q);const check=()=>f.voice('What would make that comparison work');
 assert.match(await check(),/review budget is short by 1 addition/i);
 await f.voice(q+' without changing gold');
 assert.match(await check(),/cannot keep sample 1 unchanged.*WMA 8/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Comparison retry recognizes when moving to a different chart resolved the only constraint',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 await f.voice('Compare gold and oil with 3 additions and at most 1 switch');f.set(2);
 assert.match(await f.voice('What would make that comparison work'),/original limits now work.*no selection changed/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('A substitute replaces only the rejected market in spoken order, then needs separate approval',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 await f.voice('Compare oil and gold with 1 addition without changing gold');
 await f.voice('Find a substitute keeping gold');
 assert.match(await f.voice('Use substitute 1'),/comparison ready, samples 1, 2/i);
 assert.match(await f.voice('Review restrictions for aligned group'),/sample 1 read only/i);
 await f.voice('Continue this comparison');assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['xag','xau']);f.live.dispose();
});
test('A substitute menu rejects changed focus and expires when conflict memory is cleared',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 await f.voice('Compare gold and oil with 1 addition');await f.voice('Find a substitute keeping gold');f.set(0);
 assert.match(await f.voice('Use substitute 1'),/request the substitute list again/i);
 await f.voice('Forget my comparison mistakes');
 assert.match(await f.voice('Use substitute 1'),/no recent failed/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Best starting chart asks before navigating between equally good markets',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 await f.voice('Compare gold and oil with 3 additions and at most 1 switch');
 assert.match(await f.voice('Open best starting chart'),/equal starting charts.*gold at 1 hour or oil at 1 hour/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Best starting chart favors the focused market after a manual switch',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 await f.voice('Compare gold and oil with 3 additions and at most 1 switch');
 f.set(2);
 assert.match(await f.voice('Open best starting chart'),/already on the best starting chart, sample 3/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Substitute explanation compares verified spans across intervals and leaves the charts unchanged',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 await f.voice('Compare gold and oil with 1 addition');
 await f.voice('Find a substitute keeping gold');
 const reply=await f.voice('Explain substitute 1');
 assert.match(reply,/replacing oil 1 hour with silver 30 minutes.*shared studies.*over 1200 minutes/i);
 assert.match(reply,/lost from the pair, WMA over 480 minutes.*gained on silver.*over 300 minutes.*RSI over 840 minutes/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Substitute explanation separates retained studies from lost spans and excludes unverified additions',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const functions=['namedComparisonSubstituteDifference','sampleSpans'].map(name=>source.match(new RegExp('function '+name+'\\([^)]*\\)\\{[\\s\\S]*?\\n \\}'))[0]);
 const explain=runInNewContext(functions.join('\n')+'\nnamedComparisonSubstituteDifference',{sampleUnits:{'1h':60,'30m':30}});
 const charts=['gold 1h','oil 1h','silver 30m'].map((name,i)=>({id:i+1,sample:{base:'show '+name},observed:[['add ema 20'],['add ema 20','add sma 10'],['add sma 10']][i]}));
 const choice={rows:[{x:charts[0]},{x:charts[2],steps:['add ema 40']}]};
 const reply=explain({ids:[2,1]},choice,charts);
 assert.match(reply,/shared studies, none.*lost from the pair, SMA over 600 minutes.*still on gold 1h, EMA over 1200 minutes.*gained on silver 30m, SMA over 300 minutes/i);
 charts[1].drift=true;assert.match(explain({ids:[2,1]},choice,charts),/verify the charts/i);
});
test('Substitute tradeoffs keep both cheaper and broader options without selecting one',async()=>{
 const f=await trio34(false,false,'',false,true);await f.voice('Learn my comparison habits');
 await f.voice('Compare gold and oil with 2 additions');await f.voice('Find a substitute keeping gold');
 const reply=await f.voice('Compare substitute tradeoffs');
 assert.match(reply,/option 1, additions 0, switches 0, shared durations 3.*option 2, additions 1, switches 1, shared durations 4/i);
 assert.match(await f.voice('Use substitute 2'),/comparison ready, samples 1, 4/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Substitute tradeoffs preserve exact ties and suppress dominated options without renumbering',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const fn=name=>source.match(new RegExp('function '+name+'[(][^)]*[)][{][\\s\\S]*?\\n [}]'))[0];
 const frontier=runInNewContext([fn('namedComparisonSwitches'),fn('namedComparisonSubstituteFrontier'),'namedComparisonSubstituteFrontier'].join('\n'));
 const focus={},option=(cost,visits,size,x={})=>({cost,visits,targets:{size},rows:[{x,steps:['add ema 20']}]});
 const choices=[option(1,1,3),option(1,1,3,focus),option(2,1,4),option(1,1,3,focus),option(2,1,3)];
 const reply=frontier(choices,focus);
 assert.match(reply,/options 2 and 4 tie, additions 1, switches 0, shared durations 3.*option 3, additions 2, switches 1, shared durations 4/i);
 assert.doesNotMatch(reply,/option [15],/i);
});
test('Open best starting chart and retry restore the original constraints without applying edits',async()=>{
 const f=await trio34(false,'sparse');await f.voice('Learn my comparison habits');
 await f.voice('Compare gold and silver with 1 addition without changing silver and at most 0 switches');
 await f.voice('Open best starting chart');assert.equal(f.calls.length,1);assert.equal(f.calls[0].do,'chart');
 f.set(0);assert.match(await f.voice('Retry that comparison'),/comparison ready.*estimated chart switches from here, 0/i);
 assert.match(await f.voice('Review restrictions for aligned group'),/sample 2 read only/i);
 await f.voice('Continue this comparison');assert.equal(f.calls.length,1);
 await f.voice('Apply chart setup');assert.equal(f.calls.at(-1).do,'ind');f.live.dispose();
});
test('Retry never inflates failure counts or relaxes limits when the start is unchanged',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 await f.voice('Compare gold and oil with 3 additions and at most 1 switch');
 assert.match(await f.voice('Retry that comparison'),/minimum chart switches, 2/i);
 assert.match(await f.voice('Review my comparison mistakes'),/no repeated/i);
 f.set(2);assert.match(await f.voice('Retry that comparison'),/comparison ready/i);
 assert.match(await f.voice('Retry that comparison'),/no recent failed/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Named comparison start resolves tied chart choices by navigating only to oil',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 await f.voice('Compare gold and oil with 3 additions and at most 1 switch');
 assert.match(await f.voice('Open best starting chart'),/equal starting charts/i);
 await f.voice('Start that comparison on oil');
 assert.deepEqual(f.calls,[{do:'chart',market:'wtico',frame:'1h'}]);f.live.dispose();
});
test('Named comparison start rejects silver when it requires an extra switch',async()=>{
 const f=await trio34();await f.voice('Learn my comparison habits');
 await f.voice('Compare gold and oil with 3 additions and at most 1 switch');
 assert.match(await f.voice('Start that comparison on silver'),/silver exceeds the switch limit.*gold.*oil/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Closest substitute keeps more verified durations even when the first option needs fewer edits',async()=>{
 const f=await trio34(false,false,'',false,true);await f.voice('Learn my comparison habits');
 await f.voice('Compare gold and oil with 2 additions');
 assert.match(await f.voice('Find a substitute keeping gold'),/option 1, samples 1, 2.*option 2, samples 1, 4/i);
 assert.match(await f.voice('Use closest substitute'),/comparison ready, samples 1, 4/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Closest substitute offers tied options instead of selecting based on proposed studies',async()=>{
 const f=await trio34(false,false,'',false,'equal');await f.voice('Learn my comparison habits');
 await f.voice('Compare gold and oil with 2 additions');await f.voice('Find a substitute keeping gold');
 assert.match(await f.voice('Use closest substitute'),/equally close substitutes.*option 1 or 2/i);
 assert.match(await f.voice('Use substitute 1'),/comparison ready, samples 1, 2/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Closest substitute breaks equal losses by fewest new durations and ignores planned studies',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const functions=['namedComparisonClosest','sampleSpans'].map(name=>source.match(new RegExp('function '+name+'\\([^)]*\\)\\{[\\s\\S]*?\\n \\}'))[0]);
 const closest=runInNewContext(functions.join('\n')+'\nnamedComparisonClosest',{sampleUnits:{'1h':60}});
 const charts=['gold','oil','silver','eurusd'].map((name,i)=>({id:i+1,sample:{base:'show '+name+' 1h'},observed:['add ema 20']}));
 charts[1].observed.push('add atr 5');charts[2].observed.push('add sma 8');
 const options=charts.slice(2).map((x,i)=>({rows:[{x:charts[0]},{x,steps:i?[]:['add atr 5']}]}));
 assert.equal(closest({ids:[1,2]},options,charts).index,1);
 charts[3].drift=true;assert.match(closest({ids:[1,2]},options,charts).error,/verify the charts/i);
});
test('Anchor substitute guard chooses silver over a broader comparison that would edit gold',async()=>{
 const f=await trio34(false,false,'',false,true);await f.voice('Learn my comparison habits');
 await f.voice('Compare gold and oil with 2 additions');await f.voice('Find a substitute keeping gold');
 assert.match(await f.voice('Use a substitute without editing the anchor'),/comparison ready, samples 1, 2\./i);
 assert.deepEqual(f.calls,[]);await f.voice('Continue this comparison');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list.map(x=>x.k),['xau','xag']);f.live.dispose();
});
test('Anchor substitute guard keeps an exact tie open for a numbered choice',async()=>{
 const f=await trio34(false,false,'',false,'equal');await f.voice('Learn my comparison habits');
 await f.voice('Compare gold and oil with 2 additions');await f.voice('Find a substitute keeping gold');
 assert.match(await f.voice('Use a substitute without editing the anchor'),/options 1 and 2 tie.*sample 1 unchanged/i);
 assert.match(await f.voice('Use substitute 2'),/comparison ready, samples 1, 4/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Anchor substitute guard prioritizes coverage then switches then edits and rejects absent anchors',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const fn=name=>source.match(new RegExp('function '+name+'[(][^)]*[)][{][\\s\\S]*?\\n [}]'))[0];
 const guard=runInNewContext([fn('namedComparisonSwitches'),fn('namedComparisonSubstituteGuard'),'namedComparisonSubstituteGuard'].join('\n'));
 const anchor={id:1},focus={id:2};
 const option=(size,cost,x)=>({targets:{size},cost,visits:1,rows:[{x:anchor,steps:[]},{x,steps:Array(cost).fill('add atr 5')}]});
 const choices=[option(3,1,focus),option(4,1,{id:3}),option(4,3,focus),option(4,2,focus)];
 assert.equal(guard(choices,1,focus).index,3);
 assert.match(guard(choices,2,focus).error,/no substitute keeps sample 2 unchanged/i);
});
test('Checkpoint readback names the saved order, focus, protection and switch limit',async()=>{
 const f=await trio34();
 await f.voice('Compare silver and gold with 2 additions without changing gold and at most 0 switches');
 await f.voice('Save comparison checkpoint');
 const reply=await f.voice('Read comparison checkpoint');
 assert.match(reply,/panel 1, silver 30 minutes.*panel 2, gold 1 hour, read only.*saved focus, silver 30 minutes/i);
 assert.match(reply,/addition budget remaining, 2.*additions needed, 0.*switch limit, 0/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Checkpoint readback honors a manual lead and reports focus outside the selected panels',async()=>{
 const f=await trio34();
 await f.voice('Compare gold and silver with 0 additions');
 await f.voice('Lead aligned group with sample 2');f.set(2);
 await f.voice('Save comparison checkpoint');
 const reply=await f.voice('Read comparison checkpoint');
 assert.match(reply,/panel 1, silver 30 minutes.*panel 2, gold 1 hour.*saved focus, oil 1 hour.*no switch limit/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Comparison checkpoint timing compares switch counts without assuming rates',async()=>{
 const f=await trio34();await f.voice('Compare gold and oil with 3 additions');
 await f.voice('Save comparison checkpoint');f.set(0);
 assert.match(await f.voice('Check checkpoint timing'),/checkpoint valid for .*chart switches now, 1.*when saved, 2.*no timing model/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Comparison checkpoint timing includes layout approval and tracks shrinking margins',async()=>{
 const f=await trio34();await f.voice('Compare gold and oil with 3 additions');
 await f.voice('Fit aligned group within 10 seconds at 1 second per approval plus 1 second per addition and 1 second per switch');
 await f.voice('Use timed aligned group');await f.voice('Save comparison checkpoint');
 assert.match(await f.voice('Check checkpoint timing'),/checkpoint valid for 10 seconds.*estimated finish in 8 seconds.*time to spare, 2 seconds/i);
 f.time(6000);
 assert.match(await f.voice('Check checkpoint timing'),/checkpoint valid for 7 seconds.*short by 1 second/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Checkpoint restores a manual lead and protection after a different plan without reusing approval',async()=>{
 const f=await trio34(true);
 await f.voice('Compare gold and silver with 0 additions without changing gold');
 await f.voice('Lead aligned group with sample 2');
 assert.match(await f.voice('Save comparison checkpoint'),/checkpoint saved/i);
 await f.voice('Compare gold and oil with 0 additions');
 await f.voice('Continue this comparison');
 assert.match(await f.voice('Restore comparison checkpoint'),/checkpoint restored/i);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);
 assert.match(await f.voice('Review restrictions for aligned group'),/sample 1 read only/i);
 await f.voice('Continue this comparison');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['xag','xau']);f.live.dispose();
});
test('Discarding a checkpoint prevents restore and preserves the newer plan',async()=>{
 const f=await trio34(true);await f.voice('Compare gold and silver with 0 additions');
 await f.voice('Save comparison checkpoint');await f.voice('Compare gold and oil with 0 additions');
 await f.voice('Discard comparison checkpoint');
 assert.match(await f.voice('Restore comparison checkpoint'),/no saved comparison/i);
 await f.voice('Continue this comparison');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['xau','wtico']);f.live.dispose();
});
test('Comparison checkpoint blocker leaves a pending preparation available for dismissal',async()=>{
 const f=await trio34();await f.voice('Compare gold and silver with 0 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 3 additions');f.set(0);await f.voice('Prepare aligned group');
 assert.match(await f.voice('Restore comparison checkpoint'),/pending chart work/i);
 assert.match(await f.voice('Dismiss preparation for aligned group'),/preparation dismissed/i);
 await f.voice('Restore comparison checkpoint');await f.voice('Continue this comparison');assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['xau','xag']);f.live.dispose();
});
test('Comparison checkpoint blocker refuses restoration at the first expired verification',async()=>{
 const f=await trio34();await f.voice('Compare gold and silver with 0 additions');await f.voice('Save comparison checkpoint');
 f.time(121000);assert.match(await f.voice('Restore comparison checkpoint'),/expired|finish verification|fresh market review/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Comparison checkpoint blocker verifies identity, drift, observations, overlaps, spending and timing',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const body=source.match(/function namedComparisonCheckpointBlocker\([^)]*\)\{[\s\S]*?\n \}/)[0];
 const reason=runInNewContext(body+'\nnamedComparisonCheckpointBlocker');
 const x={checkedAt:1,observed:['add ema 20']};
 const snapshot={at:2,end:5,spent:0,records:[{x,at:x.checkedAt,observed:x.observed}]};
 const check=(session={},checked=[x],now=4)=>reason(snapshot,session,checked,now);
 assert.equal(check(),'');assert.match(check({},[x],5),/expired/i);assert.match(check({},[x],1),/expired/i);
 assert.match(check({extended:1}),/spending changed/i);
 for(const job of [{group:{pending:{}}},{extension:{}},{pairJob:{}},{completedPair:{third:{}}},{gapRun:{batch:{}}}])assert.match(check(job),/pending/i);
 for(const items of [[],[{...x}],[x,{...x}]])assert.match(check({},items),/verification changed/i);
 x.drift=true;assert.match(check(),/verification changed/i);x.drift=false;
 x.checkedAt=2;assert.match(check(),/verification changed/i);x.checkedAt=1;
 x.observed=x.observed.slice();assert.match(check(),/verification changed/i);
});
test('Checkpoint race compares independent deadlines using current rates for both plans',async()=>{
 const f=await trio34();await f.voice('Compare gold and oil with 3 additions');
 await f.voice('Fit aligned group within 10 seconds at 1 second per approval plus 1 second per addition and 1 second per switch');
 await f.voice('Use timed aligned group');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and silver with 4 additions and include others');
 await f.voice('Fit aligned group within 18 seconds at 2 seconds per approval plus 1 second per addition and 1 second per switch');
 await f.voice('Use timed aligned group');
 const reply=await f.voice('Compare checkpoint times');
 assert.match(reply,/saved checkpoint, 2 charts.*estimated 11 seconds, short by 1 second/i);
 assert.match(reply,/current plan, 3 charts.*estimated 14 seconds, time to spare, 4 seconds/i);
 assert.match(reply,/saved checkpoint is faster by 3 seconds.*only the current plan fits/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Checkpoint race compares equal durations with a saved model and no current rates',async()=>{
 const f=await trio34();await f.voice('Compare gold and oil with 3 additions');
 await f.voice('Fit aligned group within 10 seconds at 1 second per approval plus 1 second per addition and 1 second per switch');
 await f.voice('Use timed aligned group');await f.voice('Save comparison checkpoint');
 await f.voice('Compare oil and gold with 3 additions');
 assert.match(await f.voice('Compare checkpoint times'),/saved checkpoint.*estimated 8 seconds.*current plan.*estimated 8 seconds.*both take the same time.*both fit/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Checkpoint layout delta distinguishes manual lead changes from coverage and edit changes',async()=>{
 const f=await trio34();
 await f.voice('Compare gold and silver with 0 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Lead aligned group with sample 2');
 const reply=await f.voice('Compare checkpoint layouts');
 assert.match(reply,/same panels.*saved order, gold 1 hour, silver 30 minutes.*current order, silver 30 minutes, gold 1 hour/i);
 assert.match(reply,/planned coverage unchanged.*planned additions unchanged/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Checkpoint layout delta reports membership, gained durations and optional study edits',async()=>{
 const f=await trio34();
 await f.voice('Compare gold and silver with 0 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 3 additions');
 const reply=await f.voice('Compare checkpoint layouts');
 assert.match(reply,/panels removed, silver 30 minutes.*panels added, oil 1 hour/i);
 assert.match(reply,/planned coverage gained, WMA over 480 minutes.*new planned additions, gold 1 hour WMA 8.*oil 1 hour average range 5.*oil 1 hour RSI 14/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Checkpoint layout delta separates a lost duration from edits the plan no longer needs',async()=>{
 const f=await trio34();
 await f.voice('Compare gold and oil with 3 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare silver and gold with 0 additions');
 const reply=await f.voice('Compare checkpoint layouts');
 assert.match(reply,/planned coverage lost, WMA over 480 minutes.*no longer planned, gold 1 hour WMA 8/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Swap comparison checkpoint exchanges both panel plans and clears outstanding approval each time',async()=>{
 const f=await trio34(true);await f.voice('Compare silver and gold with 0 additions');
 await f.voice('Save comparison checkpoint');await f.voice('Compare oil and gold with 0 additions');
 await f.voice('Continue this comparison');assert.match(await f.voice('Swap comparison checkpoint'),/plans exchanged/i);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);
 assert.match(await f.voice('Read comparison checkpoint'),/panel 1, oil/i);
 assert.match(await f.voice('Read panel order for aligned group'),/panel 1, sample 2/i);
 await f.voice('Swap comparison checkpoint');await f.voice('Continue this comparison');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['wtico','xau']);f.live.dispose();
});
test('Swap cannot overwrite an expired checkpoint with the current plan',async()=>{
 const f=await trio34(true);await f.voice('Compare silver and gold with 0 additions');
 await f.voice('Fit aligned group within 5 seconds at 1 second per approval plus 1 second per addition and 1 second per switch');
 await f.voice('Use timed aligned group');await f.voice('Save comparison checkpoint');
 await f.voice('Compare oil and gold with 0 additions');f.time(8500);
 assert.match(await f.voice('Swap comparison checkpoint'),/expired/i);
 assert.match(await f.voice('Read comparison checkpoint'),/expired/i);
 await f.voice('Continue this comparison');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['wtico','xau']);f.live.dispose();
});
test('Checkpoint risk check reports protection, exclusion and limit losses without restoring',async()=>{
 const f=await trio34();await f.voice('Compare gold and silver with 3 additions and include others');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and silver with 0 additions without changing silver and at most 0 switches');
 const reply=await f.voice('Check checkpoint risks');
 assert.match(reply,/remove protection for sample 2, silver/i);assert.match(reply,/exclusion of sample 3/i);
 assert.match(reply,/addition budget from 0 to 3.*remove the switch limit of 0/i);
 assert.match(await f.voice('Review restrictions for aligned group'),/sample 2 read only/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Checkpoint risk check flags lost required markets and permits strictly stronger saved limits',async()=>{
 const f=await trio34();await f.voice('Compare gold and silver with 0 additions and at most 0 switches');
 await f.voice('Save comparison checkpoint');await f.voice('Compare gold and oil with 3 additions');
 assert.match(await f.voice('Check checkpoint risks'),/stop requiring sample 3, oil/i);
 await f.voice('Compare gold and silver with 2 additions and include others');
 assert.match(await f.voice('Check checkpoint risks'),/no safeguards would be relaxed/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Checkpoint risk check compares available budgets and effective deadlines including separate required rules',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const body=source.match(/function namedComparisonCheckpointRisk\([^)]*\)\{[\s\S]*?\n \}/)[0];
 const risk=runInNewContext(body+'\nnamedComparisonCheckpointRisk');
 const snapshot=(start,cap,end,rules)=>({group:{rules,start,limit:5,namedIds:[1,2],namedSwitchCap:cap},best:{rows:[]},spent:3,end});
 const current=snapshot(1,1,3000,{3:'require'}),saved=snapshot(2,2,4000,{});
 assert.match(risk(saved,current),/stop requiring sample 3.*budget from 3 to 4.*switch limit from 1 to 2.*deadline by 1 second\./i);
 assert.match(risk(current,saved),/no safeguards would be relaxed/i);
});
test('Combined comparison keeps the current order and requires approval before opening charts',async()=>{
 const f=await trio34(true);
 await f.voice('Compare silver and gold with 0 additions and include others');
 await f.voice('Save comparison checkpoint');
 await f.voice('Compare oil and gold with 0 additions and include others');
 await f.voice('Plan combined comparison');await f.voice('Preview combined comparison');
 assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list.map(c=>c.tf),['1h','1h','30m']);
 assert.deepEqual(f.calls[0].list.slice(1).map(c=>c.k),['xau','xag']);f.live.dispose();
});
test('Combined comparison appends checkpoint-only panels in order and recomputes whole-group edits or rejects the full union',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const functions=['namedComparisonUnion','namedComparisonCheckpointRows','namedComparisonOrder','alignedGroups','sampleSpans'].map(name=>source.match(new RegExp('function '+name+'\\([^)]*\\)\\{[\\s\\S]*?\\n \\}'))[0]);
 const union=runInNewContext(functions.join('\n')+'\nnamedComparisonUnion',{sampleUnits:{'1h':60,'30m':30}});
 const charts=['gold','silver','oil','eurusd'].map((name,i)=>({id:i+1,sample:{base:'show '+name+' 1h'},frame:'1h',observed:['add ema 20'],occupied:1}));
 charts[2].observed.push('add atr 5');charts[2].occupied++;
 const snapshot=ids=>({group:{namedIds:ids},best:{rows:ids.map(id=>({x:charts[id-1],steps:[]}))}});
 const saved=snapshot([4,2,1]),current=snapshot([3,1]),session={goal:{frame:'1h',steps:['add ema 20']}};
 const result=union(saved,current,session);
 assert.deepEqual(Array.from(result.rows,r=>r.x.id),[3,1,4,2]);
 assert.equal(result.option.cost,3);
 assert.deepEqual(Array.from(result.rows,r=>r.steps.join()),['','add atr 5','add atr 5','add atr 5']);
 assert.equal(saved.best.rows[0].steps.length,0);
 charts[3].occupied=11;
 assert.match(union(saved,current,session).error,/cannot be combined/i);
});
test('Combined comparison timing uses the slowest model, earliest deadline and tighter cap',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const fn=name=>source.match(new RegExp('function '+name+'[(][^)]*[)][{][\\s\\S]*?\\n [}]'))[0];
 const forecast=runInNewContext([fn('namedComparisonSwitches'),fn('namedComparisonDuration'),fn('namedComparisonUnionTime'),'namedComparisonUnionTime'].join('\n'));
 const snapshot=(end,namedSwitchCap)=>({end,group:{namedSwitchCap}});
 const saved=snapshot(5000,0),current=snapshot(7000,1);
 const option={rows:[{x:1,steps:[1]},{x:2,steps:[]}],visits:1};
 const rates=[{approval:1000,addition:1000,travel:500},{approval:1000,addition:1000,travel:500,stage:()=>3000}];
 assert.match(forecast(saved,current,option,2,0,rates).error,/switch limit is 0/i);
 assert.match(forecast(saved,current,option,1,1000,rates).summary,/chart switches, 0.*switch limit, 0.*slowest estimate, 4 seconds.*time to spare, 0 seconds/i);
 assert.match(forecast(current,saved,option,1,1500,rates).error,/short by 0.5 seconds/i);
 assert.match(forecast(saved,current,option,1,5000,[]).error,/expired/i);
 assert.match(forecast(saved,current,option,1,0,[]).summary,/no timing model/i);
});
test('Combined comparison timing reports a feasible timed plan without editing charts',async()=>{
 const f=await trio34();await f.voice('Compare gold and oil with 3 additions');
 await f.voice('Fit aligned group within 10 seconds at 1 second per approval plus 1 second per addition and 1 second per switch');
 await f.voice('Use timed aligned group');await f.voice('Save comparison checkpoint');
 await f.voice('Compare oil and gold with 3 additions');
 assert.match(await f.voice('Plan combined comparison'),/chart switches, 2.*slowest estimate, 8 seconds.*time to spare, 2 seconds/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Combined comparison adds silver from a separate checkpoint pair after oil and gold',async()=>{
 const f=await trio34(true);
 await f.voice('Compare silver and gold with 0 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare oil and gold with 0 additions');
 assert.match(await f.voice('Plan combined comparison'),/combined samples 3, 1, 2/i);
 await f.voice('Preview combined comparison');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list.slice(1).map(c=>c.k),['xau','xag']);f.live.dispose();
});
test('Combined preview expires if the saved plan is discarded before approval',async()=>{
 const f=await trio34(true);await f.voice('Compare silver and gold with 0 additions');
 await f.voice('Save comparison checkpoint');await f.voice('Compare oil and gold with 0 additions');
 await f.voice('Preview combined comparison');assert.equal(f.asked.length,1);
 await f.voice('Discard comparison checkpoint');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Combined preview with cross-market additions reports work and cannot apply a partial layout',async()=>{
 const f=await trio34();await f.voice('Compare silver and gold with 4 additions');
 await f.voice('Save comparison checkpoint');await f.voice('Compare oil and gold with 4 additions');
 assert.match(await f.voice('Preview combined comparison'),/additions needed, 4.*oil.*atr 5.*gold.*wma 8.*silver.*wma 16/i);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Combined comparison blockers allow implicit pair exclusions while enforcing the tighter budget and protection',async()=>{
 const f=await trio34();
 await f.voice('Compare gold and silver with 2 additions without changing silver');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 4 additions');
 const reply=await f.voice('Plan combined comparison');
 assert.match(reply,/protected sample 2 would need WMA 16.*combined additions needed, 4.*tighter remaining budget, 2.*short by 2/i);
 assert.doesNotMatch(reply,/explicitly excluded/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Combined comparison blockers permit two compatible pair-only plans',async()=>{
 const f=await trio34();
 await f.voice('Compare gold and silver with 4 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 4 additions');
 assert.match(await f.voice('Plan combined comparison'),/combined samples 1, 3, 2.*additions needed, 4/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Combined comparison blockers preserve later exclusions and required membership under either snapshot',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const body=source.match(/function namedComparisonUnionBlocker\([^)]*\)\{[\s\S]*?\n \}/)[0];
 const blocker=runInNewContext(body+'\nnamedComparisonUnionBlocker');
 const original={1:'require',2:'require',3:'exclude'};
 const saved={group:{namedIds:[1,2],namedPairOnly:true,limit:6,start:0,history:[original],rules:{...original,4:'exclude'}},spent:3};
 const active={group:{namedIds:[1,3],limit:8,start:2,rules:{2:'require'}},spent:3};
 const option={rows:[1,3,4].map(id=>({x:{id},steps:[]})),cost:4};
 const reply=blocker(saved,active,option);
 assert.match(reply,/sample 4 was explicitly excluded.*required sample 2 is missing.*budget, 3.*short by 1/i);
 assert.doesNotMatch(reply,/sample 3 was explicitly excluded/i);
 assert.equal(reply.match(/required sample 2 is missing/gi).length,1);
});
test('Combined comparison schedule adopts slower rates while retaining earlier deadline',async()=>{
 const f=await trio34();await f.voice('Compare gold and oil with 3 additions');
 await f.voice('Fit aligned group within 14 seconds at 1 second per approval plus 1 second per addition and 1 second per switch');
 await f.voice('Use timed aligned group');await f.voice('Save comparison checkpoint');
 await f.voice('Compare oil and gold with 3 additions');
 await f.voice('Fit aligned group within 20 seconds at 2 seconds per approval plus 1 second per addition and 1 second per switch');
 await f.voice('Use timed aligned group');await f.voice('Use combined comparison');
 assert.match(await f.voice('Check timed aligned group'),/remaining, 11 seconds.*approvals, 3.*switches, 2.*margin 3 seconds/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Combined comparison schedule retains the saved model when current plan is untimed',async()=>{
 const f=await trio34();await f.voice('Compare gold and oil with 3 additions');
 await f.voice('Fit aligned group within 10 seconds at 1 second per approval plus 1 second per addition and 1 second per switch');
 await f.voice('Use timed aligned group');await f.voice('Save comparison checkpoint');
 await f.voice('Compare oil and gold with 3 additions');await f.voice('Use combined comparison');
 assert.match(await f.voice('Check timed aligned group'),/remaining, 8 seconds.*margin 2 seconds/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Combined protections include both protected markets in a merged comparison',async()=>{
 const f=await trio34(true);
 await f.voice('Compare gold and silver with 0 additions without changing silver');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 0 additions without changing oil');await f.voice('Use combined comparison');
 const reply=await f.voice('Review combined protections');
 assert.match(reply,/sample 2, silver/i);assert.match(reply,/sample 3, oil/i);assert.doesNotMatch(reply,/gold/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Combined protections mention a shared protected anchor exactly once',async()=>{
 const f=await trio34(true);
 await f.voice('Compare gold and silver with 0 additions without changing gold');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 0 additions without changing gold');await f.voice('Use combined comparison');
 const reply=await f.voice('Review combined protections');
 assert.equal(reply.match(/sample 1, gold/gi)?.length,1);assert.doesNotMatch(reply,/silver|oil/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Combined protections explicitly report when no charts are protected',async()=>{
 const f=await trio34(true);
 await f.voice('Compare gold and silver with 0 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 0 additions');await f.voice('Use combined comparison');
 assert.match(await f.voice('Review combined protections'),/no protected charts/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Combined plan preserves manual order when adopted and opens only after a fresh approval',async()=>{
 const f=await trio34(true);
 await f.voice('Compare silver and gold with 0 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 0 additions');await f.voice('Lead aligned group with sample 3');
 assert.match(await f.voice('Use combined comparison'),/combined plan ready/i);
 assert.match(await f.voice('Read panel order for aligned group'),/panel 1, sample 3.*panel 2, sample 1.*panel 3, sample 2/i);
 await f.voice('Preview aligned group');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list.slice(1).map(c=>c.k),['xau','xag']);f.live.dispose();
});
test('Combined plan requires exactly the selected members and inherits the tighter remaining limits',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const make=runInNewContext(source.slice(source.indexOf('function namedComparisonUnionPlan('),source.indexOf('function namedComparisonUnion('))+'\nnamedComparisonUnionPlan');
 const checked=[1,2,3,4].map(id=>({id,observed:[],checkedAt:id*100}));
 const saved={group:{namedIds:[1,2],namedSwitchCap:0,limit:6,start:1},spent:5};
 const current={group:{namedIds:[1,3],namedSwitchCap:2,limit:4,start:5},spent:5};
 const rows=[3,1,2].map(id=>({x:checked[id-1]})),option={rows};
 const result=make(saved,current,option,rows,checked,5,checked[1]);
 assert.deepEqual([...result.combinedIds],[3,1,2]);assert.deepEqual([...result.namedIds],[1,3]);
 assert.deepEqual({...result.rules},{1:'require',2:'require',3:'require',4:'exclude'});
 assert.equal(result.limit,2);assert.equal(result.namedSwitchCap,0);assert.equal(result.namedStart,2);
 assert.deepEqual([result.start,result.origin,result.spent,result.required],[5,5,5,0]);
 for(const list of [result.ties,result.fits,result.options])assert.deepEqual([...list],[option]);
 assert.equal(result.records[3].at,400);assert.equal(result.records[3].observed,checked[3].observed);
});
test('An adopted three-market plan completes all four additions with explicit approvals before final layout',async()=>{
 const f=await trio34();await f.voice('Compare silver and gold with 4 additions');
 await f.voice('Save comparison checkpoint');await f.voice('Compare oil and gold with 4 additions');
 assert.match(await f.voice('Use combined comparison'),/combined plan ready.*additions needed, 4/i);
 for(const [index,added] of [[1,['WMA 16']],[0,['WMA 8']],[2,['ATR 5','RSI 14']]]){
  f.set(index);const before=f.calls.length;
  await f.voice('Continue this comparison');assert.equal(f.calls.length,before);
  await f.voice('Apply chart setup');assert.deepEqual(f.calls.slice(before).filter(x=>x.do==='ind').map(x=>x.list[0].t.toUpperCase()+' '+x.list[0].n).sort(),added);
  f.state.indicators.push(...added);assert.match(await f.voice('Verify aligned group'),/verified/i);
 }
 await f.voice('Continue this comparison');assert.equal(f.calls.filter(x=>x.do==='ind').length,4);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['wtico','xau','xag']);f.live.dispose();
});
test('Checkpoint risk check reports a newly protected combined market once and retains checkpoint protection',async()=>{
 const f=await trio34(true);
 await f.voice('Compare gold and silver with 0 additions without changing gold');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 0 additions without changing oil');
 assert.match(await f.voice('Use combined comparison'),/combined plan ready/i);
 const reply=await f.voice('Check checkpoint risks');
 assert.match(reply,/remove protection for sample 3, oil/i);
 assert.equal(reply.match(/remove protection/gi)?.length,1);
 assert.doesNotMatch(reply,/remove protection for sample 1/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Checkpoint risk check recognizes saved combined protection when current protection is a direct rule',async()=>{
 const f=await trio34(true);
 await f.voice('Compare gold and silver with 0 additions without changing gold');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 0 additions without changing oil');
 assert.match(await f.voice('Use combined comparison'),/combined plan ready/i);
 await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 0 additions and include others without changing oil');
 assert.match(await f.voice('Check checkpoint risks'),/no safeguards would be relaxed/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Combined pace flags a change in the slower model when the user focuses an edited chart',async()=>{
 const f=await trio34();await f.voice('Compare gold and oil with 3 additions');
 await f.voice('Fit aligned group within 15 seconds at 1 second per approval plus 1 second per addition and 3 seconds per switch');
 await f.voice('Use timed aligned group');await f.voice('Save comparison checkpoint');
 await f.voice('Compare oil and gold with 3 additions');
 await f.voice('Fit aligned group within 20 seconds at 2 seconds per approval plus 1 second per addition and 1 second per switch');
 await f.voice('Use timed aligned group');await f.voice('Use combined comparison');
 assert.match(await f.voice('Recheck combined pace'),/model 1, 12 seconds.*model 2, 11 seconds.*slower model unchanged, 1.*time to spare, 3 seconds/i);
 f.set(0);f.time(9000);
 assert.match(await f.voice('Recheck combined pace'),/model 1, 9 seconds.*model 2, 10 seconds.*slower model changed to 2.*short by 1 second/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Combined pace recognizes tied estimates without claiming a change',async()=>{
 const f=await trio34();
 for(const pair of ['gold and oil','oil and gold']){
  await f.voice('Compare '+pair+' with 3 additions');
  await f.voice('Fit aligned group within 10 seconds at 1 second per approval plus 1 second per addition and 1 second per switch');
  await f.voice('Use timed aligned group');
  if(pair.startsWith('gold'))await f.voice('Save comparison checkpoint');
 }
 await f.voice('Use combined comparison');
 assert.match(await f.voice('Recheck combined pace'),/both models now agree.*time to spare, 2 seconds/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Completed charts stop adding travel time to checkpoint estimates',async()=>{
 const f=await trio34();await f.voice('Compare gold and oil with 3 additions');f.set(0);
 await f.voice('Continue this comparison');await f.voice('Apply chart setup');f.state.indicators.push('WMA 8');
 await f.voice('Verify aligned group');await f.voice('Save comparison checkpoint');
 assert.match(await f.voice('Check checkpoint timing'),/switches now, 1.*when saved, 1/i);
 f.set(2);assert.match(await f.voice('Check checkpoint timing'),/switches now, 0.*when saved, 1/i);f.live.dispose();
});
test('A numbered substitute cannot drop a required member of the active combined layout',async()=>{
 const f=await trio34(true,false,'',false,true);await f.voice('Learn my comparison habits');
 await f.voice('Compare silver and gold with 0 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 0 additions');await f.voice('Use combined comparison');
 await f.voice('Compare gold and eurusd with 0 additions');await f.voice('Find a substitute keeping gold');
 assert.match(await f.voice('Use substitute 1'),/substitute.*include required sample.*current plan retained/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Combined routine replay preserves both protected markets and other required samples from either original pair',async()=>{
 const f=await trio34(true);await f.voice('Learn my comparison habits');
 for(const pair of ['gold and silver','gold and oil'])for(let i=0;i<2;i++)await f.voice('Compare '+pair+' with 0 additions');
 await f.voice('Compare gold and silver with 0 additions without changing silver');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 0 additions without changing oil');await f.voice('Use combined comparison');
 for(const [pair,missing] of [['silver and gold',3],['gold and oil',2]]){
  const reply=await f.voice('Compare '+pair+' as usual');
  assert.match(reply,/keep silver unchanged/i);assert.match(reply,/keep oil unchanged/i);
  assert.match(reply,new RegExp('include required sample '+missing,'i'));
 }
 assert.match(await f.voice('Review combined protections'),/silver.*oil|oil.*silver/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Combined routine replay checks membership even without duplicated rules and skips outside pairs',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const body=source.match(/function namedComparisonRecipeConflict\([^)]*\)\{[\s\S]*?\n \}/)[0];
 const conflict=runInNewContext(body+'\nnamedComparisonRecipeConflict');
 const plan={namedIds:[1,3],combinedIds:[1,3,2],combinedProtected:[2],rules:{}};
 const checked=[{id:2,sample:{base:'show silver 30m'}}];
 assert.match(conflict(plan,[1,2],{extras:true,protectedMarket:'silver'},checked),/include required sample 3/i);
 assert.equal(conflict(plan,[2,4],{extras:true},checked),'');
 const pairOnly={...plan,combinedIds:[1,2],namedIds:[1,2]};
 assert.match(conflict(pairOnly,[1,2],{},checked),/keep silver unchanged/i);
 assert.equal(conflict(pairOnly,[1,2],{protectedMarket:'silver'},checked),'');
});
test('Shared panels preview follows active order with approval and leaves the extra panel in the plan',async()=>{
 const f=await trio34(true);
 await f.voice('Compare gold and silver with 0 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare silver and gold with 0 additions and include others');
 await f.voice('Preview shared panels');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list.map(x=>x.k),['xag','xau']);
 assert.match(await f.voice('Read panel order for aligned group'),/panel 3, sample 3/i);
 f.live.dispose();
});
test('Shared panels preview rejects missing required markets in either direction and too little overlap',async()=>{
 const f=await trio34(true);
 await f.voice('Compare gold and oil with 0 additions and include others');await f.voice('Save comparison checkpoint');
 await f.voice('Compare silver and gold with 0 additions');
 assert.match(await f.voice('Preview shared panels'),/required sample 3 is missing/i);
 await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 0 additions and include others');
 assert.match(await f.voice('Preview shared panels'),/required sample 3 is missing/i);
 await f.voice('Compare gold and oil with 0 additions');
 assert.match(await f.voice('Preview shared panels'),/at least two shared panels/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Shared panels preview rejects pending edits on shared rows of the checkpoint',async()=>{
 const f=await trio34(false,false,'',false,true);
 await f.voice('Compare gold and silver with 2 additions and include others');await f.voice('Save comparison checkpoint');
 await f.voice('Compare silver and gold with 0 additions');
 assert.match(await f.voice('Preview shared panels'),/shared sample 2 has pending additions/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Split timing selects the saved layout using the slower approval and both deadlines',async()=>{
 const f=await trio34(true);
 await f.voice('Compare gold and silver with 0 additions');
 await f.voice('Fit aligned group within 5 seconds at 1 second per approval plus 1 second per addition and 1 second per switch');
 await f.voice('Use timed aligned group');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 0 additions');
 await f.voice('Fit aligned group within 10 seconds at 3 seconds per approval plus 1 second per addition and 1 second per switch');
 await f.voice('Use timed aligned group');
 assert.match(await f.voice('Which layout should go first'),/approve the saved layout first.*two approvals take 6 seconds.*saved first, margin 2 seconds.*current first, short by 1 second/i);
 f.time(6000);
 assert.match(await f.voice('Which layout should go first'),/neither order meets both deadlines.*saved first, short by 1 second/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Split timing avoids guessing approval times and reports equal margins for equal deadlines',async()=>{
 const f=await trio34(true);
 await f.voice('Compare gold and silver with 0 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 0 additions');
 assert.match(await f.voice('Which layout should go first'),/no timing model/i);
 const fit='Fit aligned group within 10 seconds at 1 second per approval plus 1 second per addition and 1 second per switch';
 await f.voice(fit);await f.voice('Use timed aligned group');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and silver with 0 additions');await f.voice(fit);await f.voice('Use timed aligned group');
 assert.match(await f.voice('Which layout should go first'),/either layout can go first.*saved first, margin 8 seconds.*current first, margin 8 seconds/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Split comparison risks identify current work on a chart protected by the checkpoint',async()=>{
 const f=await trio34();await f.voice('Compare gold and silver with 0 additions without changing gold');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 3 additions');
 const reply=await f.voice('Check split comparison risks');
 assert.match(reply,/sample 1, gold.*current plan would add WMA 8.*protected by the saved plan/i);
 assert.doesNotMatch(reply,/sample 3/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Split comparison risks distinguish shared work and additions exclusive to the saved layout',async()=>{
 const f=await trio34();await f.voice('Compare gold and oil with 3 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare silver and oil with 3 additions');
 assert.match(await f.voice('Check split comparison risks'),/sample 3, oil.*both plans need .*5.*RSI 14/i);
 await f.voice('Compare gold and silver with 0 additions');
 assert.match(await f.voice('Check split comparison risks'),/saved plan would add WMA 8 outside the current plan/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Split comparison risks name each shared and exclusive edit once and honor inherited protections',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const body=source.match(/function namedComparisonSharedConflicts\([^)]*\)\{[\s\S]*?\n \}/)[0];
 const risks=runInNewContext(body+'\nnamedComparisonSharedConflicts');
 const snapshot=(id,steps)=>({group:{combinedProtected:[1]},best:{rows:[{x:{id,sample:{base:'show gold 1h'}},steps}]}});
 const saved=snapshot(1,['add ema 20','add atr 5']),current=snapshot(1,['add ema 20','add rsi 14']);
 const reply=risks(saved,current);
 assert.match(reply,/both plans need EMA 20.*ATR 5.*protected by the current plan.*RSI 14.*protected by the saved plan/i);
 assert.equal(reply.match(/EMA 20/g).length,1);
 assert.match(risks(saved,snapshot(2,['add atr 5'])),/no outstanding additions/i);
});
test('Checkpoint preview opens the saved layout once without replacing the active comparison',async()=>{
 const f=await trio34(true);await f.voice('Compare silver and gold with 0 additions');
 await f.voice('Save comparison checkpoint');await f.voice('Compare oil and gold with 0 additions');
 await f.voice('Preview checkpoint layout');assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['xag','xau']);
 await f.voice('Continue this comparison');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['wtico','xau']);f.live.dispose();
});
test('Checkpoint preview refuses unfinished saved work and revokes any earlier approval',async()=>{
 const f=await trio34();await f.voice('Compare oil and gold with 3 additions');
 await f.voice('Save comparison checkpoint');await f.voice('Compare silver and gold with 0 additions');
 await f.voice('Continue this comparison');
 assert.match(await f.voice('Preview checkpoint layout'),/finish and verify/i);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Split comparison pricing deduplicates matching additions across reversed pairs',async()=>{
 const f=await trio34();
 await f.voice('Compare gold and oil with 3 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare oil and gold with 3 additions');
 assert.match(await f.voice('Price split comparison'),/unique additions, 3\. Shared savings, 3\./i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Split comparison pricing keeps edits on different charts separate and shares only the common oil edits',async()=>{
 const f=await trio34();
 await f.voice('Compare gold and oil with 3 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare silver and oil with 3 additions');
 assert.match(await f.voice('Price split comparison'),/unique additions, 4\. Shared savings, 2\./i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Split comparison pricing preserves active panel order and avoids aligning unrelated charts',async()=>{
 const f=await trio34();
 await f.voice('Compare gold and oil with 3 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare silver and gold with 0 additions');
 assert.match(await f.voice('Price split comparison'),/unique additions, 3\. Shared savings, 0\./i);
 assert.match(await f.voice('Read panel order for aligned group'),/panel 1, sample 2.*panel 2, sample 1/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Split route prioritizes focus then larger edits and counts shared work once',async()=>{
 const f=await trio34();
 await f.voice('Compare gold and oil with 3 additions');
 await f.voice('Fit aligned group within 20 seconds at 1 second per approval plus 1 second per addition and 1 second per switch');
 await f.voice('Use timed aligned group');await f.voice('Save comparison checkpoint');
 await f.voice('Compare silver and oil with 3 additions');
 assert.match(await f.voice('Route split comparison'),/silver on sample 2.*oil on sample 3.*gold on sample 1.*chart switches, 2.*study approvals, 3.*two layout approvals.*slowest total estimate, 11 seconds/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Split route with no edits or model reports only the two layout approvals',async()=>{
 const f=await trio34(true);
 await f.voice('Compare gold and silver with 0 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 0 additions');
 assert.match(await f.voice('Route split comparison'),/no chart edits needed.*chart switches, 0.*study approvals, 0.*two layout approvals.*no timing model/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Split route uses stages of seven and the slowest complete estimate',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const fn=name=>source.match(new RegExp('function '+name+'[(][^)]*[)][{][\\s\\S]*?\\n [}]'))[0];
 const route=runInNewContext([fn('namedComparisonSwitches'),fn('namedComparisonDuration'),fn('namedComparisonSplitRoute'),'namedComparisonSplitRoute'].join('\n'));
 const rows=Object.freeze([{x:{id:1,sample:{base:'show gold 1h'}},steps:Array(8)}]);
 const rates=[{approval:1000,addition:1000,travel:1000},{approval:2000,addition:1000,travel:1000,stage:n=>n===7?1000:null}];
 assert.match(route(rows,null,rates),/study approvals, 2.*slowest total estimate, 13 seconds/i);
});
test('Split capacity counts shared work once and reports the joint review shortfall',async()=>{
 const f=await trio34(false,false,' with 3 additions');await f.voice('Compare gold and oil with 3 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare silver and oil with 3 additions');const reply=await f.voice('Check split capacity');
 assert.match(reply,/distinct additions, 4.*review budget remaining, 3.*review budget short by 1/i);
 assert.match(reply,/sample 3, oil.*additions, 2.*slots left after additions, 7/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Split capacity flags work on a protected chart from either layout',async()=>{
 const f=await trio34();await f.voice('Compare gold and silver with 0 additions without changing gold');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 3 additions');
 for(let i=0;i<2;i++){
  assert.match(await f.voice('Check split capacity'),/sample 1, gold.*protected chart.*blocked additions, WMA 8/i);
  await f.voice('Swap comparison checkpoint');
 }
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Split capacity reserves slots independently and flags inherited combined protections',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const body=source.match(/function namedComparisonSplitCapacity\([^)]*\)\{[\s\S]*?\n \}/)[0];
 const capacity=runInNewContext(body+'\nnamedComparisonSplitCapacity');
 const row=(id,occupied)=>({x:{id,occupied,sample:{base:'show gold 1h'}},steps:['add sma 25']});
 const reply=capacity([row(1,9),row(2,8)],{reserve:2},2,{group:{}},{group:{combinedProtected:[1]}});
 assert.match(reply,/sample 1.*slots short by 1.*protected chart.*SMA 25.*sample 2.*slots left after additions, 0.*reserved slots per chart, 2/i);
 assert.doesNotMatch(reply,/review budget short/i);
});
test('Cost comparison distinguishes extra study changes from saved layout approvals',async()=>{
 const f=await trio34();await f.voice('Compare gold and silver with 4 additions');
 await f.voice('Save comparison checkpoint');await f.voice('Compare gold and oil with 4 additions');
 assert.match(await f.voice('Compare split and combined costs'),/separate layouts, 3 additions and 4 approvals.*combined layout, 4 additions and 4 approvals.*adds 1 study/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Cost comparison marks an unaffordable combined option without changing either plan',async()=>{
 const f=await trio34();await f.voice('Compare gold and silver with 0 additions');
 await f.voice('Save comparison checkpoint');await f.voice('Compare gold and oil with 3 additions');
 assert.match(await f.voice('Compare split and combined costs'),/tighter remaining budget, 0.*short by 4/i);
 assert.match(await f.voice('Read comparison checkpoint'),/panel 2, silver/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Split sequence puts the comparison without extra shared-chart studies first',async()=>{
 for(const savedFirst of [true,false]){
  const f=await trio34(),clean='Compare gold and silver with 0 additions',extra='Compare gold and oil with 3 additions';
  await f.voice(savedFirst?clean:extra);await f.voice('Save comparison checkpoint');
  await f.voice(savedFirst?extra:clean);
  const reply=await f.voice('Check split sequence');
  assert.match(reply,savedFirst?/run the saved layout first.*current plan adds WMA 8 on gold/i:/run the current layout first.*saved plan adds WMA 8 on gold/i);
  assert.deepEqual(f.calls,[]);f.live.dispose();
 }
});
test('Split sequence ignores unique charts when shared oil edits match',async()=>{
 const f=await trio34();await f.voice('Compare gold and oil with 3 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare silver and oil with 3 additions');
 assert.match(await f.voice('Check split sequence'),/either layout can go first/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Split sequence names both conflicts when shared charts require opposing orders',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const check=runInNewContext(source.slice(source.indexOf('function namedComparisonSplitDependencies('),source.indexOf('function namedComparisonSplitWork('))+'\nnamedComparisonSplitDependencies');
 const plan=(gold,oil)=>({best:{rows:[{x:{id:1,sample:{base:'show gold 1h'}},steps:gold},{x:{id:2,sample:{base:'show oil 1h'}},steps:oil}]}});
 const result=check(plan(['add ema 20','add ema 10'],[]),plan(['add ema 20'],['add sma 10']));
 assert.equal(result.savedFirst,false);assert.equal(result.currentFirst,false);
 assert.match(result.summary,/neither order.*EMA 10 on gold.*SMA 10 on oil/i);assert.doesNotMatch(result.summary,/EMA 20/i);
});
test('Split estimate prices both orders while sharing oil edits and honoring distinct deadlines',async()=>{
 const f=await trio34();
 for(const [pair,deadline] of [['gold and oil',10],['silver and oil',15]]){
  await f.voice('Compare '+pair+' with 3 additions');
  await f.voice('Fit aligned group within '+deadline+' seconds at 1 second per approval plus 1 second per addition and 1 second per switch');
  await f.voice('Use timed aligned group');
  if(deadline===10)await f.voice('Save comparison checkpoint');
 }
 assert.match(await f.voice('Time saved layout first'),/chart switches, 3.*first layout in 8 seconds, margin 2 seconds.*both layouts in 12 seconds, margin 3 seconds/i);
 assert.match(await f.voice('Time current layout first'),/chart switches, 2.*first layout in 7 seconds, margin 8 seconds.*both layouts in 11 seconds, short by 1 second/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Split estimate finishes on a shared chart with additional edits and reports the tightest deadline',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const fn=name=>source.match(new RegExp('function '+name+'[(][^)]*[)][{][\\s\\S]*?\\n [}]'))[0];
 const estimate=runInNewContext([fn('namedComparisonSwitches'),fn('namedComparisonDuration'),fn('namedComparisonSplitEstimate'),'namedComparisonSplitEstimate'].join('\n'));
 const row=(id,...steps)=>({x:{id},steps});
 const first={best:{rows:[row(1,'a'),row(2,'a')]},end:9000},second={best:{rows:[row(2,'a','b')]},end:9600};
 const rates=[{approval:1000,addition:1000,travel:1000}];
 const result=estimate(first,second,null,rates,0);
 assert.match(result.summary,/finish first edits on sample 2.*chart switches, 2.*first layout in 7 seconds.*both layouts in 10 seconds/i);
 assert.equal(result.margin,-400);assert.equal(estimate(first,second,null,[],0).margin,null);
});
test('Split sequence gate refuses a combined review shortfall even though both layouts fit separately',async()=>{
 const f=await trio34(false,false,' with 3 additions');await f.voice('Compare gold and oil with 3 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare silver and oil with 3 additions');
 assert.match(await f.voice('Recommend split sequence'),/review budget short by 1/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Split sequence gate refuses protected edits from either plan',async()=>{
 const f=await trio34();await f.voice('Compare gold and silver with 0 additions without changing gold');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 3 additions');
 for(let i=0;i<2;i++){
  assert.match(await f.voice('Recommend split sequence'),/protected sample 1 would need changes/i);
  await f.voice('Swap comparison checkpoint');
 }
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Split sequence gate allows common and one-way work but blocks opposite dependencies and lost reserve',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const body=source.match(/function namedComparisonSplitGate\([^)]*\)\{[\s\S]*?\n \}/)[0];
 const gate=runInNewContext(body+'\nnamedComparisonSplitGate');
 const row=(id,...steps)=>({x:{id,occupied:8},steps}),a=row(1,'add atr 5'),b=row(2,'add ema 20');
 const snap=(...rows)=>({group:{},best:{rows}}),both=snap(a,b),left=snap(a,row(2)),right=snap(row(1),b);
 assert.equal(gate([a,b],{reserve:2},2,both,both),'');
 assert.equal(gate([a,b],{reserve:2},2,left,both),'');
 assert.match(gate([a,b],{reserve:2},2,left,right),/both orders would change shared charts/i);
 both.group.combinedProtected=[2];
 assert.match(gate([a,b],{reserve:3},2,left,both),/sample 1 is short by 1 slot.*protected sample 2/i);
});
test('Split sequence rechecks switch limits after a focus change and recommends the feasible order',async()=>{
 const f=await trio34();f.set(0);
 await f.voice('Compare gold and oil with 3 additions and at most 1 switch');
 await f.voice('Save comparison checkpoint');await f.voice('Compare oil and gold with 3 additions');
 f.set(1);
 assert.match(await f.voice('Recommend split sequence'),/current layout first/i);
 assert.match(await f.voice('Time saved layout first'),/first layout needs 2 switches, limit 1/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Split sequence avoids both orders if neither starting point fits the travel allowance',async()=>{
 const f=await trio34();f.set(0);
 await f.voice('Compare gold and oil with 3 additions and at most 1 switch');
 await f.voice('Save comparison checkpoint');await f.voice('Compare oil and gold with 3 additions and at most 1 switch');
 f.set(1);assert.match(await f.voice('Recommend split sequence'),/no compatible order meets the switch limits/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Split starting charts identify tied starts and reject routes when every deadline is missed',async()=>{
 const f=await trio34();
 for(const [pair,deadline] of [['gold and oil',10],['silver and oil',15]]){
  await f.voice('Compare '+pair+' with 3 additions');
  await f.voice('Fit aligned group within '+deadline+' seconds at 1 second per approval plus 1 second per addition and 1 second per switch');
  await f.voice('Use timed aligned group');
  if(deadline===10)await f.voice('Save comparison checkpoint');
 }
 const reply=await f.voice('Find split starting charts');
 assert.match(reply,/start on gold, sample 1, saved layout first.*start on oil, sample 3, saved layout first.*chart switches, 2.*deadline margin, 3 seconds/i);
 assert.doesNotMatch(reply,/start on silver/i);
 f.time(7000);assert.match(await f.voice('Find split starting charts'),/no starting chart meets both deadlines.*short by 1 second/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Split starting charts respect zero switches and edit dependencies without assumed rates',async()=>{
 const f=await trio34(false,false,'',false,true);
 f.set(0);await f.voice('Compare gold and eurusd with 1 addition and at most 0 switches');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and silver with 0 additions');
 const reply=await f.voice('Find split starting charts');
 assert.match(reply,/start on gold, sample 1, current layout first.*chart switches, 0.*no timing model/i);
 assert.doesNotMatch(reply,/start on (silver|oil|eurusd)/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Checkpoint refresh accepts verified work on an active-only chart and a shared panel',async()=>{
 const f=await trio34();await f.voice('Compare silver and oil with 3 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 3 additions');
 f.set(0);await f.voice('Prepare aligned group');f.state.indicators.push('WMA 8');await f.voice('Verify aligned group');
 f.set(2);await f.voice('Prepare aligned group');f.state.indicators.push('ATR 5','RSI 14');await f.voice('Verify aligned group');
 await f.voice('Refresh comparison checkpoint');
 assert.match(await f.voice('Read comparison checkpoint'),/saved comparison.*additions needed, 1/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Checkpoint refresh rejects unexpected additions and changes to a protected shared chart',async()=>{
 for(const protection of ['',' without changing gold']){
  const f=await trio34();await f.voice('Compare gold and silver with 0 additions'+protection);await f.voice('Save comparison checkpoint');
  await f.voice('Compare gold and oil with 3 additions');f.set(0);await f.voice('Prepare aligned group');
  f.state.indicators.push('WMA 8');await f.voice('Verify aligned group');
  assert.match(await f.voice('Refresh comparison checkpoint'),protection?/protected sample 1 changed/i:/unexpected addition on sample 1/i);
  assert.deepEqual(f.calls,[]);f.live.dispose();
 }
});
test('Checkpoint refresh recomputes remaining work after verified additions without spending twice',async()=>{
 const f=await trio34();
 await f.voice('Compare oil and gold with 3 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 3 additions');f.set(0);
 await f.voice('Continue this comparison');await f.voice('Apply chart setup');f.state.indicators.push('WMA 8');
 assert.match(await f.voice('Verify aligned group'),/verified/i);
 assert.match(await f.voice('Refresh comparison checkpoint'),/checkpoint refreshed\./i);
 assert.match(await f.voice('Read comparison checkpoint'),/panel 1, oil 1 hour.*panel 2, gold 1 hour.*additions needed, 2/i);
 assert.match(await f.voice('Restore comparison checkpoint'),/checkpoint restored/i);
 assert.equal(f.calls.filter(c=>c.do==='ind').length,1);f.live.dispose();
});
test('Checkpoint refresh rebuilds selected rows, preserves manual order and never extends a deadline',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const functions=['namedComparisonRebase','alignedGroups','sampleSpans'].map(name=>source.match(new RegExp('function '+name+'\\([^)]*\\)\\{[\\s\\S]*?\\n \\}'))[0]);
 const refresh=runInNewContext(functions.join('\n')+'\nnamedComparisonRebase',{sampleUnits:{'1h':60}});
 const checked=['gold','silver','oil'].map((market,i)=>({id:i+1,sample:{base:'show '+market+' 1h'},frame:'1h',checkedAt:2000,steps:[],observed:['add ema 20'],occupied:1}));
 const session={limit:4,goal:{frame:'1h',steps:['add ema 20']}};
 const old=checked.map(x=>({x:{...x},steps:[]}));
 const saved={at:1000,end:5000,spent:1,group:{namedIds:[1,2],limit:5,start:0},best:{rows:old.slice(0,2)},lead:{first:old[1],previous:old[0]},focused:old[0].x};
 const {snapshot}=refresh(saved,checked,session,2,3000);
 assert.equal(snapshot.group.limit,2);assert.equal(snapshot.end,5000);assert.equal(snapshot.best.ids,'1, 2');
 assert.equal(snapshot.lead.first.x,checked[1]);assert.equal(snapshot.lead.previous.x,checked[0]);
 assert.equal(snapshot.lead.best,snapshot.best);assert.equal(snapshot.focused,checked[0]);
 for(const list of [snapshot.group.options,snapshot.group.fits,snapshot.group.ties])assert.deepEqual([...list],[snapshot.best]);
 assert.match(refresh(saved,checked,session,2,5000).error,/expired/i);
});
test('Checkpoint refresh checks original copy counts, new duplicates, inherited protection, deadlines and spending',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const body=source.match(/function namedComparisonRefreshBlocker\([^)]*\)\{[\s\S]*?\n \}/)[0];
 const check=runInNewContext(body+'\nnamedComparisonRefreshBlocker');
 const x={id:1,checkedAt:2,observed:[]};
 const saved={group:{},best:{rows:[{x,steps:['add atr 5']}]},records:[{x,at:1,observed:['add ema 20','add ema 20']}],spent:0,at:1,end:5};
 const current={group:{},best:{rows:[]},spent:1};
 const validate=(now=2)=>check(saved,current,{extended:current.spent},[x],now);
 x.observed=['add ema 20','add atr 5'];assert.match(validate(),/original setting missing/i);
 x.observed.push('add ema 20');assert.equal(validate(),'');assert.match(validate(5),/expired/i);
 current.spent=2;assert.match(validate(),/spending/i);
 x.observed.push('add atr 5');assert.match(validate(),/unexpected addition/i);
 current.group.combinedProtected=[1];assert.match(validate(),/protected sample 1/i);
});
test('Refresh after working on the saved plan counts shared spending exactly once over multiple refreshes',async()=>{
 const f=await trio34();await f.voice('Compare gold and oil with 3 additions');f.set(0);
 await f.voice('Save comparison checkpoint');await f.voice('Continue this comparison');await f.voice('Apply chart setup');
 f.state.indicators.push('WMA 8');await f.voice('Verify aligned group');
 for(let i=0;i<2;i++){
  assert.match(await f.voice('Refresh comparison checkpoint'),/refreshed/i);
  assert.match(await f.voice('Read comparison checkpoint'),/budget remaining, 2.*additions needed, 2/i);
 }
 await f.voice('Restore comparison checkpoint');f.set(2);await f.voice('Continue this comparison');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].t).sort(),['atr','rsi','wma']);f.live.dispose();
});
test('Best split start asks on a tie and respects focus when the user resolves it',async()=>{
 const f=await trio34();await f.voice('Compare gold and oil with 3 additions');
 await f.voice('Save comparison checkpoint');await f.voice('Compare oil and gold with 3 additions');
 assert.match(await f.voice('Open best split start'),/equal split starts.*gold.*oil/i);
 f.set(2);assert.match(await f.voice('Open best split start'),/already/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Best split start navigates only to the unique feasible market',async()=>{
 const f=await trio34(false,false,'',false,true);
 f.set(0);await f.voice('Compare gold and eurusd with 1 addition and at most 0 switches');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and silver with 0 additions');f.set(1);
 await f.voice('Open best split start');
 assert.deepEqual(f.calls,[{do:'chart',market:'xau',frame:'1h'}]);f.live.dispose();
});
test('Split handoff prices both directions using only matching settings on the same verified chart',async()=>{
 const f=await trio34();
 await f.voice('Compare gold and oil with 3 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare silver and oil with 3 additions');
 const saved=await f.voice('Explain saved first handoff');
 assert.match(saved,/shared savings, 2.*remaining additions, 1.*silver 30 minutes, add WMA 16/i);
 const current=await f.voice('Explain current first handoff');
 assert.match(current,/shared savings, 2.*remaining additions, 1.*gold 1 hour, add WMA 8/i);
 assert.doesNotMatch(saved+current,/average range|RSI/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Split handoff flags incompatible extra studies and lists every remaining addition for the reverse order',async()=>{
 const f=await trio34();
 await f.voice('Compare gold and oil with 3 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and silver with 0 additions');
 assert.match(await f.voice('Explain saved first handoff'),/incompatible order.*WMA 8 on gold/i);
 assert.match(await f.voice('Explain current first handoff'),/remaining additions, 3.*gold 1 hour, add WMA 8.*oil 1 hour, add average range 5, RSI 14/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Split handoff reports no further edits when the first layout supplies every requested addition',async()=>{
 const f=await trio34();
 await f.voice('Compare gold and oil with 3 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare oil and gold with 3 additions');
 assert.match(await f.voice('Explain saved first handoff'),/shared savings, 3.*remaining additions, 0.*no further study edits/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Checkpoint progress audit separates saved additions from active-only work and leaves refresh available',async()=>{
 const f=await trio34();await f.voice('Compare silver and oil with 3 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 3 additions');
 f.set(0);await f.voice('Prepare aligned group');f.state.indicators.push('WMA 8');await f.voice('Verify aligned group');
 f.set(2);await f.voice('Prepare aligned group');f.state.indicators.push('ATR 5','RSI 14');await f.voice('Verify aligned group');
 const check=()=>f.voice('Audit checkpoint progress'),reply=await check();
 assert.match(reply,/verified additions since saving, 3.*count toward the checkpoint, 2.*active plan only, 1/i);
 assert.match(reply,/sample 1, gold.*active plan only, WMA 8/i);
 assert.match(reply,/sample 3, oil.*scheduled in the checkpoint, .*5, RSI 14/i);
 assert.equal(await check(),reply);
 assert.match(await f.voice('Refresh comparison checkpoint'),/remaining additions, 1/i);
 assert.match(await check(),/no verified additions since the checkpoint/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Checkpoint progress audit rejects changes to protected originals before crediting any additions',async()=>{
 const f=await trio34();await f.voice('Compare gold and silver with 0 additions without changing gold');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 3 additions');f.set(0);await f.voice('Prepare aligned group');
 f.state.indicators.push('WMA 8');await f.voice('Verify aligned group');
 assert.match(await f.voice('Audit checkpoint progress'),/protected sample 1 changed/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Use recommended split sequence activates the compatible saved pair and keeps the second layout',async()=>{
 const f=await trio34();await f.voice('Compare silver and gold with 0 additions');
 await f.voice('Save comparison checkpoint');await f.voice('Compare gold and oil with 3 additions');
 assert.match(await f.voice('Use recommended split sequence'),/saved layout now active/i);
 assert.match(await f.voice('Read comparison checkpoint'),/panel 1, gold.*panel 2, oil/i);
 await f.voice('Continue this comparison');assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['xag','xau']);f.live.dispose();
});
test('A split sequence tie leaves active and saved plans in their original slots',async()=>{
 const f=await trio34(true);await f.voice('Compare silver and gold with 0 additions');
 await f.voice('Save comparison checkpoint');await f.voice('Compare gold and oil with 0 additions');
 assert.match(await f.voice('Use recommended split sequence'),/either order/i);
 assert.match(await f.voice('Read comparison checkpoint'),/panel 1, silver/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Next layout timing reprices remaining work and suggests a feasible starting chart',async()=>{
 const f=await trio34();
 await f.voice('Compare gold and oil with 3 additions');
 await f.voice('Fit aligned group within 10 seconds at 1 second per approval plus 1 second per addition and 1 second per switch');
 await f.voice('Use timed aligned group');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and silver with 0 additions');
 assert.match(await f.voice('Check next layout timing'),/chart switches, 2.*estimated finish in 8 seconds.*time to spare, 2 seconds/i);
 f.time(6000);
 assert.match(await f.voice('Check next layout timing'),/short by 1 second.*start on gold.*oil/i);
 f.set(0);assert.match(await f.voice('Check next layout timing'),/chart switches, 1.*estimated finish in 7 seconds.*time to spare, 0 seconds/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Next layout timing enforces the switch limit without assuming rates',async()=>{
 const f=await trio34();f.set(0);
 await f.voice('Compare gold and oil with 3 additions and at most 1 switch');await f.voice('Save comparison checkpoint');
 f.set(1);await f.voice('Compare gold and silver with 0 additions');
 assert.match(await f.voice('Check next layout timing'),/switch limit exceeded by 1.*start on gold.*oil/i);
 f.set(2);assert.match(await f.voice('Check next layout timing'),/chart switches, 1.*no timing model/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Next layout review reprices shared edits and leaves the saved checkpoint untouched',async()=>{
 const f=await trio34();
 await f.voice('Compare silver and oil with 3 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 3 additions');
 f.set(0);await f.voice('Prepare aligned group');f.state.indicators.push('WMA 8');await f.voice('Verify aligned group');
 f.set(2);await f.voice('Prepare aligned group');f.state.indicators.push('ATR 5','RSI 14');await f.voice('Verify aligned group');
 const reply=await f.voice('Review next layout');
 assert.match(reply,/next layout, silver 30 minutes, oil 1 hour.*charts ready, 1 of 2.*remaining additions, 1.*study approvals remaining, 1.*open silver 30 minutes.*add WMA 16/i);
 assert.doesNotMatch(reply,/average range|RSI/i);
 assert.match(await f.voice('Read comparison checkpoint'),/spending changed|verification changed/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Next layout review identifies a ready layout with its manual lead and waits for approval',async()=>{
 const f=await trio34(true);
 await f.voice('Compare gold and silver with 0 additions');await f.voice('Lead aligned group with sample 2');
 await f.voice('Save comparison checkpoint');await f.voice('Compare gold and oil with 0 additions');
 assert.match(await f.voice('Review next layout'),/next layout, silver 30 minutes, gold 1 hour.*charts ready, 2 of 2.*remaining additions, 0.*preview.*approve/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Next layout review prioritizes the focused unfinished panel while preserving display order',async()=>{
 const f=await trio34();
 await f.voice('Compare gold and oil with 3 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and silver with 0 additions');f.set(2);
 assert.match(await f.voice('Review next layout'),/gold 1 hour, oil 1 hour.*study approvals remaining, 2.*stay on oil 1 hour.*add average range 5, RSI 14/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Second layout handoff requires completed edits and credits verified shared work',async()=>{
 const f=await trio34();await f.voice('Compare silver and oil with 3 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 3 additions');
 assert.match(await f.voice('Continue second layout'),/finish and verify the first layout/i);
 f.set(0);await f.voice('Prepare aligned group');f.state.indicators.push('WMA 8');await f.voice('Verify aligned group');
 f.set(2);await f.voice('Prepare aligned group');f.state.indicators.push('ATR 5','RSI 14');await f.voice('Verify aligned group');
 assert.match(await f.voice('Continue second layout'),/second layout active/i);
 assert.match(await f.voice('Resume aligned group'),/next sample 2.*remaining additions, 1/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Second layout handoff preserves the first plan when its protected chart would need edits',async()=>{
 const f=await trio34();await f.voice('Compare gold and oil with 3 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and silver with 0 additions without changing gold');
 assert.match(await f.voice('Continue second layout'),/protected sample 1.*second layout/i);
 assert.match(await f.voice('Review restrictions for aligned group'),/sample 1 read only/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Second layout handoff checks chart identity, mandatory members and inherited protections',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const body=source.match(/function namedComparisonHandoffGuard\([^)]*\)\{[\s\S]*?\n \}/)[0];
 const guard=runInNewContext(body+'\nnamedComparisonHandoffGuard');
 const a={id:1},b={id:2},first={group:{},best:{cost:0,rows:[]}};
 const next={group:{namedIds:[1,2]},best:{rows:[{x:a,steps:[]},{x:b,steps:['add ema 20']}]}};
 assert.equal(guard(first,next,[a,b]),'');
 assert.match(guard(first,next,[a,{...b}]),/membership changed/i);
 next.group.combinedIds=[1,2,3];assert.match(guard(first,next,[a,b]),/membership changed/i);
 next.group.combinedIds=[1,2];next.group.combinedProtected=[2];assert.match(guard(first,next,[a,b]),/protected sample 2/i);
 first.group.pending={};assert.match(guard(first,next,[a,b]),/finish and verify/i);
});
test('Second layout activation is idempotent and clears the previous preview while preserving a return path',async()=>{
 const f=await trio34(true);await f.voice('Compare silver and gold with 0 additions');
 await f.voice('Save comparison checkpoint');await f.voice('Compare oil and gold with 0 additions');
 await f.voice('Continue this comparison');
 assert.match(await f.voice('Continue second layout'),/second layout active/i);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);
 assert.match(await f.voice('Continue second layout'),/already active/i);
 assert.match(await f.voice('Read comparison checkpoint'),/panel 1, oil/i);
 await f.voice('Continue this comparison');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['xag','xau']);f.live.dispose();
});
test('Next layout preview credits verified shared edits and applies only the saved order after approval',async()=>{
 const f=await trio34();
 await f.voice('Compare oil and gold with 3 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 3 additions');
 for(const [i,added] of [[0,['WMA 8']],[2,['ATR 5','RSI 14']]]){
  f.set(i);await f.voice('Prepare aligned group');f.state.indicators.push(...added);await f.voice('Verify aligned group');
 }
 assert.match(await f.voice('Preview next layout'),/preview only/i);assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');assert.equal(f.calls.length,1);
 assert.equal(f.calls[0].list[1].k,'xau');
 assert.match(await f.voice('Read panel order for aligned group'),/panel 1, sample 1.*panel 2, sample 3/i);
 assert.match(await f.voice('Read comparison checkpoint'),/spending changed|verification changed/i);
 f.live.dispose();
});
test('Next layout preview reports the exact unfinished charts and study settings',async()=>{
 const f=await trio34();
 await f.voice('Compare oil and gold with 3 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and silver with 0 additions');
 assert.match(await f.voice('Preview next layout'),/finish and verify.*oil 1 hour, add average range 5, RSI 14.*gold 1 hour, add WMA 8/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Next layout preview follows a manually saved lead without replacing the active plan',async()=>{
 const f=await trio34(true);
 await f.voice('Compare gold and silver with 0 additions');await f.voice('Lead aligned group with sample 2');
 await f.voice('Save comparison checkpoint');await f.voice('Compare gold and oil with 0 additions');
 await f.voice('Preview next layout');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list.map(c=>c.k),['xag','xau']);
 assert.match(await f.voice('Read panel order for aligned group'),/panel 1, sample 1.*panel 2, sample 3/i);f.live.dispose();
});
test('Open next layout start resolves ties by focus and avoids unnecessary navigation',async()=>{
 const f=await trio34();
 await f.voice('Compare gold and oil with 3 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and silver with 0 additions');
 assert.match(await f.voice('Open next layout start'),/equal starts.*gold.*oil/i);
 f.set(2);assert.match(await f.voice('Open next layout start'),/already/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Open next layout start navigates to the unique chart that meets the switch limit',async()=>{
 const f=await trio34(false,false,'',false,true);f.set(0);
 await f.voice('Compare gold and eurusd with 1 addition and at most 0 switches');await f.voice('Save comparison checkpoint');
 f.set(1);await f.voice('Compare gold and silver with 0 additions');
 await f.voice('Open next layout start');assert.deepEqual(f.calls,[{do:'chart',market:'xau',frame:'1h'}]);f.live.dispose();
});
test('Open next layout start skips navigation if the next layout needs no edits',async()=>{
 const f=await trio34(true);
 await f.voice('Compare gold and oil with 0 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and silver with 0 additions');
 assert.match(await f.voice('Open next layout start'),/no chart edits remain/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Next layout budget credits shared additions once without triggering a handoff',async()=>{
 const f=await trio34(false,false,' with 6 additions');await f.voice('Compare silver and oil with 3 additions');await f.voice('Save comparison checkpoint');
 await f.voice('Compare gold and oil with 3 additions');
 f.set(0);await f.voice('Prepare aligned group');f.state.indicators.push('WMA 8');await f.voice('Verify aligned group');
 f.set(2);await f.voice('Prepare aligned group');f.state.indicators.push('ATR 5','RSI 14');await f.voice('Verify aligned group');
 const reply=await f.voice('Check next layout budget');
 assert.match(reply,/verified since saving, 3.*shared additions credited, 2.*first layout only, 1.*remaining additions, 1.*through completion, 4/i);
 assert.match(reply,/review budget left, 2.*checkpoint budget left, 0.*both limits, 0/i);
 assert.equal(await f.voice('Check next layout budget'),reply);
 assert.match(await f.voice('Continue second layout'),/second layout active/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Next layout budget accounts for prior spending and reserved review work separately',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const body=source.match(/function namedComparisonHandoffBudget\([^)]*\)\{[\s\S]*?\n \}/)[0];
 const budget=runInNewContext(body+'\nnamedComparisonHandoffBudget');
 const old={spent:3,group:{limit:8,start:1},best:{cost:3}};
 const report=budget({spent:5},{best:{cost:2}},old,{limit:10},[{steps:['add ema 20']},{steps:[]}]);
 assert.match(report,/verified since saving, 2.*shared additions credited, 1.*through completion, 4/i);
 assert.match(report,/review budget left, 2.*checkpoint budget left, 3.*both limits, 2/i);
});
test('Named second layout start breaks a tie but rejects markets outside the pending work',async()=>{
 const f=await trio34();await f.voice('Compare gold and oil with 3 additions');
 await f.voice('Save comparison checkpoint');await f.voice('Compare silver and gold with 0 additions');
 assert.match(await f.voice('Open next layout start'),/equal starts/i);
 assert.match(await f.voice('Start next layout on silver'),/unfinished chart/i);
 assert.deepEqual(f.calls,[]);await f.voice('Start next layout on oil');
 assert.equal(f.calls.length,1);assert.equal(f.calls[0].do,'chart');assert.equal(f.calls[0].market,'wtico');
 f.set(2);assert.match(await f.voice('Continue second layout'),/second layout active.*stay on oil/i);f.live.dispose();
});
const match34='Match this chart to the closest verified market';
test('One spoken goal ranks normalized study durations and previews the closest verified layout',async()=>{
 const f=await trio34(false,false,'',false,true);
 await f.voice(match34);assert.equal(f.asked.length,1);assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls[0].list.map(x=>x.k),['xag','xau']);f.live.dispose();
});
test('Closest goal stages only the missing study on the focused chart, with separate approval',async()=>{
 const f=await trio34(false,'sparse');f.set(0);
 await f.voice(match34);assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(c=>c.do==='ind').map(c=>c.list[0].t),['rsi']);f.live.dispose();
});
test('Closest goal can hold the focused settings fixed and redirect work to the other market',async()=>{
 const f=await trio34(false,'sparse');
 await f.voice(match34+' without changing this chart');
 assert.deepEqual(f.calls.map(c=>c.do),['chart']);assert.equal(f.calls[0].market,'xau');
 f.set(0);await f.voice('Continue this comparison');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(c=>c.do==='ind').map(c=>c.list[0].t),['rsi']);f.live.dispose();
});
test('Closest goal stops on ambiguity and accepts a tied market by name only in the same context',async()=>{
 const f=await trio34(true);
 assert.match(await f.voice(match34),/equal verified matches.*gold.*oil/i);
 assert.deepEqual(f.calls,[]);await f.voice('Choose oil as the match');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list.map(x=>x.k),['xag','wtico']);f.live.dispose();
});
test('Closest goal rejects stale follow-ups, unlisted markets and conflicting active limits',async()=>{
 const f=await trio34(true);await f.voice(match34);f.set(0);
 assert.match(await f.voice('Choose oil as the match'),/expired or changed/i);
 await f.voice(match34);assert.match(await f.voice('Choose gold as the match'),/not among/i);
 await f.voice(match34);f.time(34000);assert.match(await f.voice('Choose silver as the match'),/expired or changed/i);
 await f.voice('Compare oil and silver with 0 additions');
 assert.match(await f.voice(match34),/no verified pair/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Closest goal respects deadlines and refuses to change a protected focus',async()=>{
 const f=await trio34();await f.voice('Compare gold and silver with 0 additions');
 await f.voice('Fit aligned group within 5 seconds at 1 second per approval plus 1 second per addition and 1 second per switch');
 await f.voice('Use timed aligned group');f.time(7500);
 assert.match(await f.voice(match34),/no verified pair/i);assert.deepEqual(f.calls,[]);f.live.dispose();
 const g=await trio34(false,'sparse');g.set(0);
 assert.match(await g.voice(match34+' without changing this chart'),/no verified pair/i);assert.deepEqual(g.calls,[]);g.live.dispose();
});
