import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
async function talk25(fail=false,options={}){
 const elements=[];const el=()=>({dataset:{},style:{setProperty(){}},append(...a){this.children=a},prepend(){},setAttribute(){},toggleAttribute(){},remove(){}});
 let port;const asked=[],requests=[];const spoken=[],scheduled=new Map(),track={addEventListener(){},stop(){}};
 const w={AureumPetTasks:Tasks25,document:{createElement(){const e=el();elements.push(e);return e}},navigator:{mediaDevices:{getUserMedia:async()=>({getAudioTracks:()=>[track],getTracks:()=>[track]})}},
  MutationObserver:class{observe(){}},addEventListener(){},removeEventListener(){},clearInterval(){},
  setTimeout(fn,ms){scheduled.set(ms,fn);return ms},clearTimeout(ms){scheduled.delete(ms)},btoa,AbortSignal,AbortController,
  fetch:(_,o)=>new Promise(resolve=>requests.push({audio:JSON.parse(o.body).audio,signal:o.signal,finish:(text,status=200,delay)=>resolve({ok:status===200,status,headers:{get:()=>delay},json:async()=>({text})})})),
  AudioContext:class{state='running';audioWorklet={addModule:async()=>{}};async resume(){}async close(){}createGain(){return {gain:{},connect(){}}}createMediaStreamSource(){return {connect(){}}}},
  AudioWorkletNode:class{constructor(){this.port=port={}}connect(n){return n}disconnect(){}}
 };
 options.setup?.(w,track);w.window=w;runInNewContext(readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8'),w);
 const form=el(),v=options.player||{quiet(){},aloud(t,done){spoken.push(t);done(true);return true}};
 const live=w.AureumCompanionLive.mount({chartState:options.chartState,onChart:options.onChart||(()=>true),root:el(),panel:el(),chat:el(),hello:el(),form,face:()=>'',voice:()=>v,alive:options.alive||(()=>true),busy:options.busy||(()=>false),stop:options.stop,status(){},ask:async q=>{asked.push(q);if(fail)throw Error('private details');live.reply(options.ask?await options.ask(q):'Done.')}});
 const flush=()=>new Promise(r=>setImmediate(r));
 const start=async()=>{form.children[0].onclick();await flush();scheduled.get(260)?.();spoken.length=0;};
 const speak=()=>{for(let i=0;i<80;i++)port.onmessage({data:{rms:i<25?.09:0,pcm:new Int16Array(320)}});};
 if(!options.manual)await start();
 const voice=async text=>{scheduled.get(260)?.();spoken.length=0;speak();requests.at(-1).finish(text);await flush();return spoken.join(' ');};
 return {live,asked,requests,spoken,flush,start,speak,voice,track,scheduled,elements,tap:()=>form.children[0].onclick(),mute:()=>elements.find(e=>e.className==="ac-live-mute").onclick(),feed:(r,x)=>port.onmessage({data:{rms:r,pcm:new Int16Array(320).fill(x)}})};
}
const lines25='Gold is visible. The interval is one hour. No changes were made.';
test('Remember local playback, voice selection and short replies across calls on the same page',async()=>{
 const audio=[],f=await talk25(false,{setup:w=>{
  w.SpeechSynthesisUtterance=class{constructor(t){this.text=t}};
  w.speechSynthesis={getVoices:()=>['a','b'].map(voiceURI=>({voiceURI,localService:true,lang:'en-US'})),cancel(){},speak:u=>{audio.push([u.voice.voiceURI,u.text]);u.onend()}};
 }});
 await f.voice('Try another local voice');await f.voice('Keep spoken replies short');await f.voice('Remember my Talk settings');
 f.live.end();await f.start();audio.length=0;f.live.reply(lines25);
 assert.deepEqual(audio,[['b','Gold is visible.']]);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Forget resets future Talk calls without changing the current answer length',async()=>{
 const f=await talk25();await f.voice('Keep spoken replies short');await f.voice('Remember my Talk settings');await f.voice('Forget my Talk settings');
 f.spoken.length=0;f.live.reply(lines25);assert.equal(f.spoken.length,1);f.live.end();await f.start();f.live.reply(lines25);assert.equal(f.spoken.length,3);f.live.dispose();
});
test('Saved Talk settings review excludes conversation contents and is isolated per page',async()=>{
 const f=await talk25();await f.voice('Keep spoken replies short');await f.voice('Remember my Talk settings');f.live.reply('Sensitive example.');
 assert.equal(await f.voice('Check saved Talk settings'),'Usual playback, short replies, normal pauses.');
 const g=await talk25();assert.match(await g.voice('Check saved Talk settings'),/No Talk settings/);f.live.dispose();g.live.dispose();
});
test('Restore temporary changes without losing the previous answer or resubmitting it',async()=>{
 const f=await talk25();await f.voice('Keep spoken replies short');await f.voice('Remember my Talk settings');await f.voice('Normal spoken replies');
 f.live.reply(lines25);await f.voice('Restore my Talk settings');assert.equal(await f.voice('Restart the answer'),'Gold is visible.');assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Skip just the next manual greeting and listen immediately',async()=>{
 const f=await talk25();await f.voice('Skip the next greeting');f.live.end();f.spoken.length=0;f.tap();await f.flush();assert.deepEqual(f.spoken,[]);
 await f.voice('Show gold');assert.deepEqual(f.asked,['Show gold']);f.live.end();f.spoken.length=0;f.tap();await f.flush();assert.ok(f.spoken.length);f.live.dispose();
});
test('Long pause mode keeps a chart request together across a 700 ms hesitation',async()=>{
 const f=await talk25();await f.voice('Give me longer pauses');f.scheduled.get(260)?.();
 for(const n of [24,35,25,50])for(let i=0;i<n;i++)f.feed(n<30?.09:0,1);
 assert.equal(f.requests.length,2);f.requests.at(-1).finish('Show silver one hour');await f.flush();assert.deepEqual(f.asked,['Show silver one hour']);
 await f.voice('Use normal pauses');f.scheduled.get(260)?.();for(let i=0;i<48;i++)f.feed(i<25?.09:0,1);
 assert.equal(f.requests.length,4);f.live.dispose();
});
import {createRequire} from 'node:module';
const Tasks25=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function setup25(options={}){
 const calls=[],env={now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'},chart:(market,frame)=>{calls.push({do:'chart',market,frame});return 'OK'}};
 const ask=async q=>{const r=await Tasks25.run(Tasks25.plan(q),env);assert.ok(r.ok,r.text);return r.text};
 const f=await talk25(false,{ask,...options});await f.voice('Start voice setup for gold one hour');
 const apply=async()=>{assert.deepEqual(f.asked,[]);await f.voice('Preview voice setup');assert.deepEqual(calls,[]);await f.voice('Apply chart setup');assert.equal(calls[0]?.market,'xau');assert.equal(calls[0].frame,'1h');};
 return {...f,calls,apply};
}
test('Build multiple indicator steps over separate spoken turns before approval',async()=>{
 const f=await setup25();await f.voice('Add EMA 20');await f.voice('Add RSI 14');await f.apply();
 assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n),[20,14]);f.live.dispose();
});
test('Remember exact prices and reject duplicate levels across spoken turns',async()=>{
 const f=await setup25();await f.voice('Mark level 2050.50');assert.match(await f.voice('Mark level 2050.5'),/Already/);await f.apply();
 assert.equal(f.calls.filter(s=>s.do==='level').length,1);assert.equal(f.calls.find(s=>s.do==='level').price,2050.5);f.live.dispose();
});
test('Compose previous day and week reference marks without applying early',async()=>{
 const f=await setup25();await f.voice('Mark previous day high and low');await f.voice('Mark previous week high and low');await f.apply();
 assert.deepEqual(f.calls.filter(s=>s.do==='mark').map(s=>s.what),['day','week']);f.live.dispose();
});
test('Read only normalized voice draft steps without routing unknown commands',async()=>{
 const f=await setup25();await f.voice('Add EMA 20');await f.voice('buy gold');await f.voice('read my documents');
 const r=await f.voice('Read voice setup');assert.match(r,/gold 1 hour.*ema 20/i);assert.doesNotMatch(r,/buy|documents/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Undo only the last spoken addition before preview',async()=>{
 const f=await setup25();await f.voice('Add RSI 14');await f.voice('Mark level 2222');await f.voice('Undo voice step');await f.apply();
 assert.ok(f.calls.some(s=>s.do==='ind'));assert.ok(!f.calls.some(s=>s.do==='level'));f.live.dispose();
});
test('Discard a voice draft and reject approval before preview',async()=>{
 const f=await setup25();await f.voice('Add RSI 14');await f.voice('Apply chart setup');assert.deepEqual(f.asked,[]);
 await f.voice('Discard voice setup');assert.match(await f.voice('Read voice setup'),/start voice setup/);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Voice composition is page bound and ends on hangup',async()=>{
 const f=await setup25();f.live.end();await f.start();assert.match(await f.voice('Read voice setup'),/start voice setup/);f.live.dispose();
 const g=await setup25({onChart:()=>false});assert.match(g.spoken.join(' '),/Open the chart page/);assert.deepEqual(g.asked,[]);g.live.dispose();
});
async function edited25(...commands){
 const f=await setup25();
 for(const q of ['Add EMA 20','Mark level 2030','Add RSI 14',...commands])await f.voice(q);
 assert.deepEqual(f.calls,[]);assert.deepEqual(f.asked,[]);return f;
}
test('Read a single draft position without submitting it',async()=>{
 const f=await edited25();assert.match(await f.voice('Read voice step two'),/mark level 2030/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Remove a middle addition while retaining both surrounding studies',async()=>{
 const f=await edited25('Remove voice step two');await f.apply();
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[20,14]);assert.ok(!f.calls.some(x=>x.do==='level'));f.live.dispose();
});
test('Replace a spoken draft level in place and reject invalid replacement',async()=>{
 const f=await edited25('Replace voice step two with mark level 2080.5','Replace voice step two with buy gold');await f.apply();
 assert.equal(f.calls.find(x=>x.do==='level').price,2080.5);f.live.dispose();
});
test('Move a later draft step to the first position',async()=>{
 const f=await edited25('Move voice step three to position one');await f.apply();
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[14,20]);f.live.dispose();
});
test('Clear only one category without losing the other chart work',async()=>{
 const f=await edited25('Clear voice draft studies');await f.apply();assert.ok(!f.calls.some(x=>x.do==='ind'));assert.ok(f.calls.some(x=>x.do==='level'));f.live.dispose();
});
test('Change the draft interval without changing study periods',async()=>{
 const f=await edited25('Change voice draft interval to 4h');await f.voice('Preview voice setup');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.equal(f.calls[0].frame,'4h');assert.equal(f.calls.find(x=>x.do==='ind').list[0].n,20);f.live.dispose();
});
test('Undo a multi-step category edit and protect history from duplicate replacements',async()=>{
 const f=await edited25('Clear voice draft studies','Undo voice edit','Replace voice step two with add RSI 14');await f.apply();
 assert.ok(f.calls.some(x=>x.do==='level'));assert.equal(f.calls.filter(x=>x.do==='ind').length,2);f.live.dispose();
});
test('Redo draft edits and invalidate redo after a new branch',async()=>{
 const f=await edited25('Remove voice step two','Undo voice edit','Redo voice edit');assert.doesNotMatch(await f.voice('Read voice setup'),/2030/);
 await f.voice('Undo voice edit');await f.voice('Add ATR 10');assert.match(await f.voice('Redo voice edit'),/No edit/);f.live.dispose();
});
async function prices25(q,expected){
 const f=await setup25();await f.voice(q);await f.apply();assert.deepEqual(f.calls.filter(s=>s.do==='level').map(x=>x.price),expected);f.live.dispose();
}
test('Support sub-unit levels and preserve eight-place precision',()=>prices25('Mark level 0.87010001',[0.87010001]));
test('Queue multiple exact levels in one voice turn',()=>prices25('Mark levels 2020, 2010 and 2040',[2020,2010,2040]));
test('Build exact descending levels from a spoken step size',()=>prices25('Mark levels from 2010 to 2000 every 2.5',[2010,2007.5,2005,2002.5,2000]));
test('Divide a voice draft level range into equal intervals',()=>prices25('Mark levels from 1.01 to 1.05 in 2 equal intervals',[1.01,1.03,1.05]));
test('Calculate symmetric percentage offsets on the supplied reference',()=>prices25('Mark levels 1 percent around 2000',[1980,2020]));
test('Mark proportional distances between two supplied anchors',()=>prices25('Mark levels 25 percent and 75 percent of 2000 to 2100',[2025,2075]));
test('Sort level slots while retaining the position of studies',async()=>{
 const f=await setup25();for(const q of ['Mark level 2050','Add EMA 20','Mark level 2000','Sort voice levels low to high'])await f.voice(q);
 await f.apply();assert.deepEqual(f.calls.filter(s=>['level','ind'].includes(s.do)).map(s=>s.price||s.list[0].t),[2000,'ema',2050]);f.live.dispose();
});
test('Reject oversized, duplicate, invalid and retargeted voice level groups without partial edits',async()=>{
 const f=await setup25();await f.voice('Mark level 2010');
 for(const q of ['Mark levels 2020 and 2010','Mark levels 2020 and 2020','Mark levels from 2000 to 2010 every 1','Mark levels from 2000 to 2010 every 3','Mark levels 10 around 2050 on silver','Mark level 0.0'])await f.voice(q);
 await f.apply();assert.deepEqual(f.calls.filter(s=>s.do==='level').map(x=>x.price),[2010]);f.live.dispose();
});
async function group25(q,expected){
 const f=await setup25();await f.voice(q);await f.apply();
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].t+x.list[0].n),expected);f.live.dispose();
}
test('Queue multiple spoken study families with independent periods',()=>group25('Add RSI fourteen and ATR nine',['rsi14','atr9']));
test('Build a spoken indicator ladder in a single turn',()=>group25('Add EMA from ten to forty every ten',['ema10','ema20','ema30','ema40']));
test('Cross indicator families with shared draft periods',()=>group25('Add EMA and SMA at twenty and fifty each',['ema20','ema50','sma20','sma50']));
test('Distribute paired draft periods to their corresponding study families',()=>group25('Add EMA and SMA at twenty and fifty respectively',['ema20','sma50']));
test('Review remaining capacity, time and composition without starting preview',async()=>{
 const f=await edited25();assert.match(await f.voice('Check voice draft'),/Studies 2, prices 1, reference ranges 0.*Free slots 4.*seconds left/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Transfer exact studies but refuse market-specific prices without explicit omission',async()=>{
 const f=await edited25();assert.match(await f.voice('Transfer voice draft to silver'),/market-specific/);
 await f.voice('Transfer voice draft to silver dropping prices');await f.voice('Preview voice setup');await f.voice('Apply chart setup');
 assert.equal(f.calls[0].market,'xag');assert.ok(!f.calls.some(x=>x.do==='level'));assert.equal(f.calls.filter(x=>x.do==='ind').length,2);f.live.dispose();
});
test('Rescale a voice draft only when all nominal study spans convert exactly',async()=>{
 const f=await edited25();assert.match(await f.voice('Scale voice draft to 4h'),/convert exactly/);await f.voice('Scale voice draft to 15m');
 await f.voice('Preview voice setup');await f.voice('Apply chart setup');assert.equal(f.calls[0].frame,'15m');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[80,56]);assert.equal(f.calls.find(x=>x.do==='level').price,2030);f.live.dispose();
});
test('Grouped studies do not bypass target restrictions or capacity and undo together',async()=>{
 const f=await setup25();for(const q of ['Mark level 2025','Add EMA 20 to silver 4h','Add RSI 14 then clear marks','Add EMA from 10 to 80 every 10','Add EMA twenty and fifty','Undo voice edit'])await f.voice(q);
 await f.apply();assert.equal(f.calls.filter(x=>x.do==='ind').length,0);f.live.dispose();
});
test('An empty draft stays open for a missing addition instead of submitting an invalid preview',async()=>{
 const f=await setup25();assert.match(await f.voice('Preview voice setup'),/still open/);
 await f.voice('Add EMA 20');await f.apply();assert.ok(f.calls.some(s=>s.do==='ind'));f.live.dispose();
});
async function baseline25(...cmds){return edited25('Save voice draft baseline',...cmds)}
test('Protect the initial baseline from an accidental save and allow explicit replacement',async()=>{
 const f=await baseline25('Remove voice step two');assert.match(await f.voice('Save voice draft baseline'),/already exists/);
 assert.match(await f.voice('Compare voice draft'),/Removed level 2030/);await f.voice('Replace voice draft baseline');
 assert.match(await f.voice('Compare voice draft'),/matches/);f.live.dispose();
});
test('Compare draft target, added or removed steps and changes in relative order',async()=>{
 const f=await baseline25('Move voice step three to position one','Remove voice step three','Add ATR 9','Change voice draft interval to 4h');
 const result=await f.voice('Compare voice draft');for(const re of [/Target changed/,/Added atr 9/i,/Removed level 2030/,/reordered/])assert.match(result,re);
 assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Restore the original market and prices as one undoable operation',async()=>{
 const f=await baseline25('Transfer voice draft to silver dropping prices','Restore voice draft baseline');
 await f.voice('Undo voice edit');assert.match(await f.voice('Read voice setup'),/silver/);
 await f.voice('Redo voice edit');await f.apply();assert.equal(f.calls.find(x=>x.do==='level').price,2030);f.live.dispose();
});
test('Merge missing studies only when the interval matches',async()=>{
 const f=await baseline25('Clear voice draft studies','Add SMA 30','Change voice draft interval to 4h');
 assert.match(await f.voice('Merge voice draft studies'),/baseline interval/);
 await f.voice('Change voice draft interval to 1h');await f.voice('Merge voice draft studies');await f.apply();
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[30,20,14]);f.live.dispose();
});
test('Only merge baseline price levels into the same market',async()=>{
 const f=await baseline25('Transfer voice draft to silver dropping prices');assert.match(await f.voice('Merge voice draft levels'),/baseline market/);
 await f.voice('Transfer voice draft to gold');await f.voice('Mark level 2200');await f.voice('Merge voice draft levels');await f.apply();
 assert.deepEqual(f.calls.filter(x=>x.do==='level').map(x=>x.price),[2200,2030]);f.live.dispose();
});
test('Keep only additions introduced after the baseline',async()=>{
 const f=await baseline25('Add ATR 9','Keep new voice additions');await f.apply();
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[9]);assert.ok(!f.calls.some(x=>x.do==='level'));f.live.dispose();
});
test('Conditional preview checks target and still needs approval',async()=>{
 const f=await baseline25('Change voice draft interval to 4h');assert.match(await f.voice('Preview voice setup if target unchanged'),/interval changed/);assert.deepEqual(f.asked,[]);
 await f.voice('Undo voice edit');await f.voice('Preview voice setup if target unchanged');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');assert.equal(f.calls[0].frame,'1h');f.live.dispose();
});
test('Forget the baseline independently of the current voice draft',async()=>{
 const f=await baseline25('Clear voice draft baseline');assert.match(await f.voice('Compare voice draft'),/baseline first/);await f.apply();assert.ok(f.calls.some(x=>x.do==='level'));f.live.dispose();
});
async function active25(){
 const state={market:'gold',frame:'1h',ready:true,indicators:['EMA 20','RSI 14']};
 const f=await setup25({chartState:()=>state});return {...f,state};
}
test('Start from the active chart and retain its target when focus changes',async()=>{
 const f=await active25();await f.voice('Discard voice setup');f.state.market='silver';f.state.frame='15m';
 await f.voice('Start voice setup for current chart');f.state.market='gold';await f.voice('Add RSI 14');await f.voice('Preview voice setup');await f.voice('Apply chart setup');
 assert.equal(f.calls[0].market,'xag');assert.equal(f.calls[0].frame,'15m');f.live.dispose();
});
test('Verify target from the latest chart state without reading page text',async()=>{
 const f=await active25();assert.match(await f.voice('Check voice target'),/matches/);
 f.state.frame='4h';assert.match(await f.voice('Check voice target'),/gold 4 hours.*gold 1 hour/);f.live.dispose();
});
test('Compare studies by exact period rather than family',async()=>{
 const f=await active25();await f.voice('Add EMA 20 and 50');
 assert.match(await f.voice('Compare voice studies'),/Already visible, ema 20.*New studies, ema 50/);f.live.dispose();
});
test('Skip only visible additions, leaving levels intact',async()=>{
 const f=await active25();await f.voice('Add EMA 20 and 50');await f.voice('Mark level 2000');await f.voice('Skip visible voice studies');await f.apply();
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[50]);assert.ok(f.calls.some(x=>x.do==='level'));f.live.dispose();
});
test('Copy supported indicator settings from a different visible chart',async()=>{
 const f=await active25();f.state.market='silver';await f.voice('Add EMA 20');await f.voice('Copy visible voice studies');await f.apply();
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[20,14]);f.live.dispose();
});
test('Conditional voice preview rejects stale focus and missing readiness',async()=>{
 const f=await active25();await f.voice('Add EMA 50');f.state.ready=false;await f.voice('Preview voice setup if active');f.state.ready=true;f.state.market='silver';
 await f.voice('Preview voice setup if active');assert.deepEqual(f.asked,[]);f.state.market='gold';await f.voice('Preview voice setup if active');assert.deepEqual(f.calls,[]);assert.equal(f.asked.length,1);f.live.dispose();
});
test('Unsupported draft targets cannot replace a working market',async()=>{
 const f=await active25();assert.match(await f.voice('Transfer voice draft to bitcoin'),/Unsupported/);await f.voice('Add ATR 9');await f.apply();f.live.dispose();
});
test('Malformed and potentially truncated indicator lists cannot be copied or spoken',async()=>{
 const f=await active25();for(const list of [['EMA 20','private document text'],Array(12).fill('RSI 14')]){
 f.state.indicators=list;const result=await f.voice('Copy visible voice studies');assert.match(result,/cannot verify/);assert.doesNotMatch(result,/private/);}
 assert.deepEqual(f.asked,[]);f.live.dispose();
});
async function quick25(f,n,quiet){
 f.scheduled.get(260)?.();const before=f.requests.length;
 for(let i=0;i<n+quiet-1;i++)f.feed(i<n?.09:0,1);
 assert.equal(f.requests.length,before);f.feed(0,1);assert.equal(f.requests.length,before+1);
 f.requests.at(-1).finish('Show gold');await f.flush();
}
test('Quick pauses shorten endpoint detection for short commands and longer speech',async()=>{
 const f=await talk25();await f.voice('Use quick pauses');await quick25(f,25,15);await quick25(f,75,24);
 await f.voice('Use normal pauses');await quick25(f,25,23);f.live.dispose();
});
test('Quick settings survive call restart and temporary long pause overrides',async()=>{
 const f=await talk25();await f.voice('Use quick pauses');await f.voice('Remember my Talk settings');f.live.end();await f.start();
 assert.match(await f.voice('Check saved Talk settings'),/quick pauses/);await quick25(f,25,15);
 await f.voice('Give me longer pauses');await f.voice('Restore my Talk settings');await quick25(f,25,15);f.live.dispose();
});
test('Speed up Talk routes short replies through a listed local voice and reduces silence',async()=>{
 const heard=[],f=await talk25(false,{setup:w=>{
 w.SpeechSynthesisUtterance=class{constructor(t){this.text=t}};
 w.speechSynthesis={getVoices:()=>[{voiceURI:'a',localService:true,lang:'en-US'}],cancel(){},speak:u=>{heard.push(u.text);u.onend()}};
 }});
 await f.voice('Speed up Talk');await quick25(f,25,15);heard.length=0;f.live.reply(lines25);
 assert.deepEqual(heard,['Gold is visible.']);f.live.dispose();
});
test('Explicit playback reset recovers from unavailable local voice',async()=>{
 const f=await talk25();await f.voice('Use fast local voice');await f.voice('Switch back to usual playback');f.spoken.length=0;f.live.reply(lines25);
 assert.equal(f.spoken.length,3);assert.match(await f.voice('Speed up Talk'),/No local voice/);
 f.spoken.length=0;f.live.reply(lines25);assert.deepEqual(f.spoken,['Gold is visible.']);f.live.dispose();
});
test('Stalled studio without a listed local voice falls back to configured playback',async()=>{
 const f=await talk25();f.live.offer({hear:true,say:true});f.live.reply('First. Second.');
 f.scheduled.get(3500)();assert.equal(f.requests[0].signal.aborted,true);
 assert.deepEqual(f.spoken,['First.','Second.']);f.live.dispose();
});
test('Stalled configured player releases the reply and supports explicit missed audio recovery',async()=>{
 let stuck=false,late;const heard=[],player={quiet(){late?.(true)},aloud(t,done){if(stuck)late=done;else{heard.push(t);done(true)}return true}};
 const f=await talk25(false,{player});heard.length=0;stuck=true;f.live.reply('First. Second.');
 f.scheduled.get(5720)();stuck=false;late(true);assert.deepEqual(heard,[]);
 await f.voice('Resume missed audio');assert.deepEqual(heard,['First.','Second.']);f.live.dispose();
});
test('Third installed voice can rescue two immediate pre-speech failures',async()=>{
 const tried=[],f=await talk25(false,{setup:w=>{
 w.SpeechSynthesisUtterance=class{};
 w.speechSynthesis={getVoices:()=>['a','b','c','d'].map(voiceURI=>({voiceURI,localService:true,lang:'en-US'})),cancel(){},speak:u=>{tried.push(u.voice.voiceURI);if(u.voice.voiceURI==='c')u.onend();else u.onerror()}};
 }});
 await f.voice('Use fast local voice');assert.deepEqual(tried,['a','b','c']);f.live.reply('Next.');assert.equal(tried.at(-1),'c');f.live.dispose();
});
test('Returning to usual playback clears sticky local voice selection',async()=>{
 const f=await talk25(false,{setup:w=>{
 w.SpeechSynthesisUtterance=class{};
 w.speechSynthesis={getVoices:()=>[{voiceURI:'a',localService:true,lang:'en-US'}],cancel(){},speak:u=>u.onend()};
 }});
 await f.voice('Use fast local voice');await f.voice('Switch back to usual playback');f.spoken.length=0;f.live.reply('Welcome back.');
 assert.deepEqual(f.spoken,['Welcome back.']);f.live.dispose();
});
async function grid25(commands,expected){
 const f=await setup25();await f.voice('Add RSI 14');await f.voice('Mark levels 12, 10 and 16');
 for(const q of commands)await f.voice(q);
 await f.apply();assert.equal(f.calls.find(s=>s.do==='ind').list[0].n,14);
 assert.deepEqual(f.calls.filter(s=>s.do==='level').map(x=>x.price),expected);f.live.dispose();
}
test('Shift fixed prices exactly while preserving study slots',()=>grid25(['Shift voice levels down by 0.00000001'],[11.99999999,9.99999999,15.99999999]));
test('Reflect an asymmetric price layout around a supplied anchor',()=>grid25(['Mirror voice levels around 13'],[14,16,10]));
test('Trim to inclusive boundaries without removing other additions',()=>grid25(['Trim voice levels to 10 through 12'],[12,10]));
test('Translate the full range to a new center without changing gaps',()=>grid25(['Center voice levels on 20.5'],[19.5,17.5,23.5]));
test('Bisect sorted adjacent prices without reordering existing additions',()=>grid25(['Bisect voice levels'],[12,10,16,11,14]));
test('Report widest gap from an unsorted draft without touching the chart',async()=>{
 const f=await setup25();await f.voice('Mark levels 12, 10 and 16');assert.match(await f.voice('Inspect voice levels'),/Span 6.*Largest gap 4 between 12 and 16/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Invalid transformations and undo preserve the original set',()=>grid25(['Mirror voice levels around 8','Shift voice levels down by 12','Trim voice levels to 13 through 14','Shift voice levels up by 2','Undo voice edit'],[12,10,16]));
test('Neither centering nor bisection silently rounds half a price unit',async()=>{
 const f=await setup25();await f.voice('Mark levels 1 and 1.00000001');
 for(const q of ['Center voice levels on 2','Bisect voice levels'])assert.match(await f.voice(q),/unchanged/);
 await f.apply();assert.deepEqual(f.calls.filter(s=>s.do==='level').map(x=>x.price),[1,1.00000001]);f.live.dispose();
});
async function family25(commands,expected){
 const f=await setup25();
 for(const q of ['Add EMA 50','Mark level 2010','Add RSI 14','Add EMA 20','Add SMA 20',...commands])await f.voice(q);
 await f.apply();
 assert.deepEqual(f.calls.filter(x=>['ind','level'].includes(x.do)).map(x=>x.price||x.list[0].t+x.list[0].n),expected);
 f.live.dispose();
}
test('Replace a study family without moving marks or unrelated studies',()=>family25(['Replace voice studies EMA with WMA'],['wma50',2010,'rsi14','wma20','sma20']));
test('Pair only the periods missing from another family',()=>family25(['Pair voice studies EMA with SMA'],['ema50',2010,'rsi14','ema20','sma20','sma50']));
test('Remove one family across nonadjacent slots',()=>family25(['Remove voice studies EMA'],[2010,'rsi14','sma20']));
test('Scale one family by an exact ratio without changing interval',()=>family25(['Scale voice studies EMA by 3 over 2'],['ema75',2010,'rsi14','ema30','sma20']));
test('Sort periods without moving intervening marks or indicators',()=>family25(['Sort voice studies EMA shortest first'],['ema20',2010,'rsi14','ema50','sma20']));
test('Filter periods to a closed range within a single family',()=>family25(['Trim voice studies EMA to 10 through 20'],[2010,'rsi14','ema20','sma20']));
test('Compute nominal duration from current draft interval',async()=>{
 const f=await setup25();await f.voice('Add EMA 20 and 50');await f.voice('Change voice draft interval to 15m');
 assert.match(await f.voice('Inspect voice studies EMA'),/300 minutes.*750 minutes/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Collisions, fractional periods, overflow and invalid trailing commands preserve history',()=>family25(['Replace voice studies EMA with SMA','Scale voice studies EMA by 1 over 4','Scale voice studies EMA by 20','Remove voice studies EMA then apply','Trim voice studies EMA to 51 through 99','Remove voice studies RSI','Undo voice edit'],['ema50',2010,'rsi14','ema20','sma20']));
async function panels25(q,expected,prep=async()=>{}){
 const f=await active25();await f.voice('Add EMA 20');await f.voice('Add RSI 14');await prep(f);
 const response=await f.voice('Preview voice comparison with '+q);assert.equal(f.asked.length,1,response);assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>[x.market,x.frame,...x.list.map(v=>v.n)]),expected);
 if(q.endsWith('and return'))assert.equal(f.calls.at(-1).do,'charts');f.live.dispose();
}
const original25=['xau','1h',20,14];
test('Preview a multi-market draft comparison, requiring approval',()=>panels25('silver 15m versus gold 4h',[original25,['xag','15m',20,14],['xau','4h',20,14]]));
test('Resolve current chart as a second study target at preview time',()=>panels25('active chart',[original25,['xag','1h',20,14]],async f=>{f.state.market='silver'}));
test('Compare to saved target after changing draft interval',()=>panels25('baseline',[['xau','5m',20,14],original25],async f=>{await f.voice('Save voice draft baseline');await f.voice('Change voice draft interval to 5m')}));
test('Scale every draft study across comparison intervals',()=>panels25('silver 15m matching spans',[original25,['xag','15m',80,56]]));
test('Restore the comparison layout after approved study actions',()=>panels25('silver 15m and return',[original25,['xag','15m',20,14]]));
test('Read computed comparison periods without creating a pending preview',async()=>{
 const f=await active25();await f.voice('Add EMA 20');assert.match(await f.voice('Read voice comparison with silver 15m matching spans'),/gold.*ema 20.*silver.*ema 80/i);
 assert.deepEqual(f.asked,[]);await f.apply();f.live.dispose();
});
test('Reject ambiguous or lossy comparison drafts and retain the original',async()=>{
 const f=await active25();await f.voice('Add RSI 14');
 for(const q of ['active chart','baseline','silver 4h matching spans','silver 15m then apply','oil 1h versus oil 1h'])await f.voice('Preview voice comparison with '+q);
 await f.voice('Mark level 2070');await f.voice('Preview voice comparison with silver 1h');await f.apply();assert.equal(f.calls.at(-1).price,2070);f.live.dispose();
});
test('Check exact chart plan without creating a preview',async()=>{
 const f=await edited25();assert.match(await f.voice('Validate voice setup'),/Verified target and 3 additions/);assert.deepEqual(f.asked,[]);await f.apply();f.live.dispose();
});
test('Refuse silent price changes introduced by the chart planner',async()=>{
 let corrupt=true;
 const f=await setup25({setup:w=>{w.AureumPetTasks={...Tasks25,plan(q,...a){
  const plan=Tasks25.plan(q,...a);if(corrupt&&q.startsWith('preview chart setup:'))plan[0].steps[1].price=2031;return plan;
 }}}});
 await f.voice('Mark level 2030');
 assert.match(await f.voice('Preview voice setup'),/Cannot verify/);assert.deepEqual(f.asked,[]);corrupt=false;
 await f.apply();f.live.dispose();
});
test('Review both adjacent edit states without changing the draft',async()=>{
 const f=await edited25('Undo voice edit');assert.match(await f.voice('Review voice edits'),/Undo available 2.*Redo available 1.*Undo would restore.*Redo would restore.*rsi 14/i);
 await f.apply();assert.equal(f.calls.at(-1).price,2030);f.live.dispose();
});
test('Move back several edits atomically and replay across a target change',async()=>{
 const f=await edited25('Change voice draft interval to 4h','Undo voice edits 3','Redo voice edits 2','Undo voice edits 8');
 await f.apply();assert.equal(f.calls.at(-1).list[0].n,14);f.live.dispose();
});
test('Rejected preview retains draft and history without auto-retrying or leaking errors',async()=>{
 const f=await setup25({ask:async()=>{throw Error('private text')}});
 await f.voice('Add EMA 20');await f.voice('Mark level 2030');
 assert.match(await f.voice('Preview voice setup'),/Draft restored/);await f.voice('Undo voice edit');assert.match(await f.voice('Read voice setup'),/ema 20/i);
 assert.equal(f.asked.length,1);f.live.dispose();
});
test('Compare visible study additions and removals against the pinned live set',async()=>{
 const f=await active25();await f.voice('Pin visible voice studies');f.state.indicators=['EMA 50','RSI 14'];
 assert.match(await f.voice('Review visible voice studies'),/Appeared, ema 50.*Disappeared, ema 20/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Require pinned periods for conditional preview but ignore display order',async()=>{
 const f=await active25();await f.voice('Add ATR 9');await f.voice('Pin visible voice studies');
 f.state.indicators=['RSI 14'];await f.voice('Preview voice setup if studies unchanged');assert.deepEqual(f.asked,[]);
 f.state.indicators.push('EMA 20');await f.voice('Preview voice setup if studies unchanged');assert.equal(f.asked.length,1);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Skip visible studies at preview time without dropping prices',async()=>{
 const f=await active25();await f.voice('Add EMA 20');await f.voice('Preview voice setup skipping visible studies');assert.deepEqual(f.asked,[]);
 await f.voice('Mark level 2030');await f.voice('Preview voice setup skipping visible studies');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.map(s=>s.do),['chart','level']);f.live.dispose();
});
test('Scale visible studies from a different chart with exact duration checks',async()=>{
 const f=await active25();f.state.frame='15m';await f.voice('Scale visible voice studies');f.state.frame='4h';await f.voice('Scale visible voice studies');await f.apply();
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[80,56]);f.live.dispose();
});
test('Distinguish overlapping families from exact duplicates and unrelated studies',async()=>{
 const f=await active25();await f.voice('Add EMA 20 and 50');await f.voice('Add ATR 14');
 assert.match(await f.voice('Check voice overlaps'),/^ema 50, visible periods 20\.$/i);f.live.dispose();
});
test('Recheck chart focus immediately before handing off an active preview',async()=>{
 let reads=0;const f=await setup25({chartState:()=>({market:++reads===1?'gold':'silver',frame:'1h',ready:true,indicators:[]})});
 await f.voice('Add EMA 20');await f.voice('Preview voice setup if active');assert.deepEqual(f.asked,[]);await f.apply();f.live.dispose();
});
const action25=(f,id)=>f.elements.find(x=>x.dataset.action===id);
test('Finish a voiced phrase without waiting through the silence window',async()=>{
 const f=await talk25();for(let i=0;i<25;i++)f.feed(.09,1);
 const send=action25(f,'send');assert.equal(send.hidden,false);send.onclick();send.onclick();assert.equal(f.requests.length,1);
 f.requests[0].finish('Show gold');await f.flush();assert.deepEqual(f.asked,['Show gold']);f.live.dispose();
});
test('Cancel transcription before a late page command arrives',async()=>{
 const f=await talk25();f.speak();action25(f,'cancel').onclick();assert.equal(f.requests[0].signal.aborted,true);
 f.requests[0].finish('Show silver');await f.flush();assert.deepEqual(f.asked,[]);await f.voice('Show gold');assert.deepEqual(f.asked,['Show gold']);f.live.dispose();
});
test('Activate quicker turns from the call controls without transcription',async()=>{
 const f=await talk25();action25(f,'quick').onclick();await f.flush();assert.equal(f.requests.length,0);await quick25(f,25,15);
 f.spoken.length=0;f.live.reply(lines25);assert.deepEqual(f.spoken,['Gold is visible.']);f.live.dispose();
});
async function failed25(){
 let works=true;const heard=[],player={quiet(){},aloud(t,done){if(works)heard.push(t);done(works);return true}};
 const f=await talk25(false,{player});heard.length=0;works=false;f.live.reply('First. Second.');works=true;
 return {...f,heard};
}
test('Retry a missed reply by tap without resending the question',async()=>{
 const f=await failed25();const retry=action25(f,'retry');assert.equal(retry.hidden,false);retry.onclick();retry.onclick();
 assert.deepEqual(f.heard,['First.','Second.']);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('A fresh call cannot replay missed speech from a prior call',async()=>{
 const f=await failed25();f.live.end();await f.start();f.heard.length=0;await f.voice('Resume missed audio');
 assert.deepEqual(f.heard,[]);assert.equal(action25(f,'retry').hidden,true);f.live.dispose();
});
test('Recover missed speech directly on device while keeping the microphone muted',async()=>{
 let broken=false;const heard=[],f=await talk25(false,{player:{quiet(){},aloud(t,done){done(!broken);return true}},setup:w=>{
 w.SpeechSynthesisUtterance=class{constructor(t){this.text=t}};
 w.speechSynthesis={getVoices:()=>[{voiceURI:'a',localService:true,lang:'en-US'}],cancel(){},speak:u=>{if(broken)u.onerror();else{heard.push(u.text);u.onend()}}};
 }});
 broken=true;f.live.reply('First. Second.');broken=false;f.mute();action25(f,'rescue').onclick();
 assert.deepEqual(heard,['First.','Second.']);assert.equal(f.track.enabled,false);assert.equal(f.requests.length,0);f.live.dispose();
});
test('Discard recording suppresses trailing speech until silence without sending it',async()=>{
 const f=await talk25();for(let i=0;i<25;i++)f.feed(.09,1);action25(f,'discard').onclick();f.speak();
 assert.equal(f.requests.length,0);await f.voice('Show silver');assert.deepEqual(f.asked,['Show silver']);f.live.dispose();
});
test('Drop an unfinished phrase without merging the next instruction',async()=>{
 const f=await talk25();await f.voice('Show gold and');action25(f,'drop').onclick();await f.voice('Show silver');
 assert.deepEqual(f.asked,['Show silver']);f.live.dispose();
});
test('Extra time keeps a partial comparison until its second target arrives',async()=>{
 const f=await talk25();await f.voice('Compare gold and');action25(f,'extend').onclick();assert.ok(f.scheduled.has(5000));await f.voice('silver');
 assert.deepEqual(f.asked,['Compare gold and silver']);f.live.dispose();
});
test('Expired earlier phrase timer cannot process a different partial request',async()=>{
 const f=await talk25();await f.voice('Show gold and');const stale=f.scheduled.get(1300);action25(f,'drop').onclick();
 await f.voice('Compare gold and');stale();await f.voice('silver');assert.deepEqual(f.asked,['Compare gold and silver']);f.live.dispose();
});
test('Erase missed and regular speech replay without ending a call',async()=>{
 const f=await failed25();action25(f,'erase').onclick();assert.equal(action25(f,'retry').hidden,true);
 await f.voice('Resume missed audio');await f.voice('Say that again');assert.deepEqual(f.heard,[]);f.live.dispose();
});
test('Quick control restores previous long pause timing and full answers',async()=>{
 const f=await talk25();await f.voice('Give me longer pauses');f.scheduled.get(260)?.();const speed=action25(f,'quick');speed.onclick();f.scheduled.get(260)?.();speed.onclick();
 await quick25(f,25,50);f.spoken.length=0;f.live.reply(lines25);assert.equal(f.spoken.length,3);f.live.dispose();
});
