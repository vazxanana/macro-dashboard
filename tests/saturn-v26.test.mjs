import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
async function talk26(fail=false,options={}){
 const elements=[];const el=()=>({dataset:{},style:{setProperty(){}},append(...a){this.children=a},prepend(){},setAttribute(){},toggleAttribute(){},remove(){}});
 let port;const asked=[],requests=[];const spoken=[],scheduled=new Map(),track={addEventListener(){},stop(){}};
 const w={AureumPetTasks:Tasks26,document:{createElement(){const e=el();elements.push(e);return e}},navigator:{mediaDevices:{getUserMedia:async()=>({getAudioTracks:()=>[track],getTracks:()=>[track]})}},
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
const Tasks26=createRequire(import.meta.url)('../assets/pet-tasks.js');
const action26=(f,id)=>f.elements.find(x=>x.dataset.action===id);
async function audio26(options={}){
 let pending=false;const heard=[],callbacks=[];
 const player={quiet(){},aloud(t,done){if(!pending)done(true);else{heard.push(t);callbacks.push(done)}return true}};
 const f=await talk26(false,{player,...options});pending=true;f.live.reply('First. Second. Third.');
 return {...f,heard,callbacks,click:id=>action26(f,id).onclick()};
}
test('Pause spoken reply and resume from interrupted sentence, retaining mute',async()=>{
 const f=await audio26();f.callbacks[0](true);f.click('pause');f.callbacks[1](true);f.mute();f.click('continue');f.callbacks[2](true);
 assert.deepEqual(f.heard,['First.','Second.','Second.','Third.']);assert.equal(f.track.enabled,false);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Skip current audio while ignoring its delayed completion',async()=>{
 const f=await audio26();f.click('skip');f.callbacks[0](true);assert.deepEqual(f.heard,['First.','Second.']);
 f.click('skip');f.click('skip');assert.deepEqual(f.heard,['First.','Second.','Third.']);f.live.dispose();
});
test('Restart only the current sentence and keep the rest queued',async()=>{
 const f=await audio26();f.callbacks[0](true);f.click('restart');f.callbacks[2](true);
 assert.deepEqual(f.heard,['First.','Second.','Second.','Third.']);assert.equal(f.requests.length,0);f.live.dispose();
});
test('Switch a stuck reply to local audio without resubmitting a page task',async()=>{
 const local=[],f=await audio26({setup:w=>{
 w.SpeechSynthesisUtterance=class{constructor(t){this.text=t}};
 w.speechSynthesis={getVoices:()=>[{voiceURI:'a',localService:true,lang:'en-US'}],cancel(){},speak:u=>{local.push(u.text);u.onend()}};
 }});
 f.callbacks[0](true);f.click('device');f.callbacks[1](true);assert.deepEqual(local,['Second.','Third.']);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('A replacement reply, erased history or call end invalidates paused speech',async()=>{
 for(const action of ['replace','erase','end']){
 const f=await audio26();f.click('pause');
 if(action==='replace')f.live.reply('New reply.');else if(action==='erase')f.click('erase');else f.live.end();
 f.click('continue');assert.deepEqual(f.heard,action==='replace'?['First.','New reply.']:['First.']);f.live.dispose();
 }
});
async function review26(){
 const f=await talk26();await f.voice('Keep spoken replies short');
 f.live.reply('Gold hourly. Silver daily. Oil weekly. Review the chart.');
 return f;
}
test('Count the complete answer independently of unread sentences',async()=>{
 const f=await review26();assert.equal(await f.voice('Count answer sentences'),'4 sentences in this answer.');
 assert.equal(await f.voice('Go on'),'Silver daily.');f.live.dispose();
});
test('Number each sentence across short reply continuations',async()=>{
 const f=await review26();assert.equal(await f.voice('Read numbered answer'),'Sentence 1. Gold hourly.');
 assert.equal(await f.voice('Go on'),'Sentence 2. Silver daily.');assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Limit playback and continuation to the specified closed range',async()=>{
 const f=await review26();assert.equal(await f.voice('Read sentences two through three'),'Silver daily.');
 assert.equal(await f.voice('Go on'),'Oil weekly.');assert.match(await f.voice('Go on'),/no more/i);f.live.dispose();
});
test('Seek to a sentence and continue through the end',async()=>{
 const f=await review26();assert.equal(await f.voice('Read from sentence 3'),'Oil weekly.');
 assert.equal(await f.voice('Go on'),'Review the chart.');f.live.dispose();
});
test('Juxtapose nonadjacent sentences in requested order without rerunning tasks',async()=>{
 const f=await review26();assert.equal(await f.voice('Compare sentences three and one'),'Sentence 3. Oil weekly.');
 assert.equal(await f.voice('Go on'),'Sentence 1. Gold hourly.');assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Replay the conclusion by length, preserving the full original answer',async()=>{
 const f=await review26();assert.equal(await f.voice('Read the last two sentences'),'Oil weekly.');
 assert.equal(await f.voice('Restart the answer'),'Gold hourly.');f.live.dispose();
});
test('Malformed range or appended action cannot escape playback control',async()=>{
 const f=await review26();for(const q of ['Read sentences 3 through 1','Read from sentence 5','Compare sentences 2 and 2','Read sentences 1 through 3 then apply chart setup'])assert.match(await f.voice(q),/Check the sentence/);
 assert.deepEqual(f.asked,[]);assert.equal(await f.voice('Go on'),'Silver daily.');f.live.dispose();
});
async function grid26(commands=[],opts={}){
 const calls=[],env={now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),chart:(market,frame)=>{calls.push({do:'chart',market,frame});return 'OK'},desk:s=>{calls.push(s);return 'OK'}};
 const f=await talk26(false,{ask:async q=>{const r=await Tasks26.run(Tasks26.plan(q),env);assert.ok(r.ok,r.text);return r.text},...opts});
 for(const q of ['Start voice setup for gold one hour','Add EMA 20',...commands])await f.voice(q);
 const apply=async(expected,tail='')=>{
  assert.deepEqual(f.asked,[]);await f.voice('Preview voice comparison'+tail);assert.equal(f.asked.length,1);
  assert.deepEqual(calls,[]);await f.voice('Apply chart setup');
  assert.deepEqual(calls.filter(s=>s.do==='ind').map(s=>[s.market,s.frame,s.list[0].n]),expected);f.live.dispose();
 };
 return {...f,calls,apply};
}
const gold26=['xau','1h',20],silver26=['xag','15m',20],other26=['xau','4h',20],pair26=['Add voice panel silver 15m','Add voice panel gold 4h'];
test('Build a comparison across separate turns, fixing active target at capture',async()=>{
 const state={market:'silver',frame:'15m',ready:true};
 const f=await grid26(['Add voice panel active chart'],{chartState:()=>state});state.market='gold';await f.apply([gold26,silver26]);
});
test('Replace a panel without losing remaining targets',async()=>{
 const f=await grid26([...pair26,'Replace voice panel 2 with silver 5m']);await f.apply([gold26,['xag','5m',20],other26]);
});
test('Remove a secondary target without deleting the main setup',async()=>{
 const f=await grid26([...pair26,'Remove voice panel 2']);await f.apply([gold26,other26]);
});
test('Change comparison order without changing the reference panel',async()=>{
 const f=await grid26([...pair26,'Move voice panel 3 to 2']);await f.apply([gold26,other26,silver26]);
});
test('Panel review flags a collision after changing the main draft interval',async()=>{
 const f=await grid26([...pair26,'Change voice draft interval to 4h']);
 assert.match(await f.voice('List voice panels'),/Panel 3.*duplicate target/);await f.voice('Preview voice comparison');assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Preview a staged comparison with matching spans and explicit approval',async()=>{
 const f=await grid26([...pair26,'Add voice panel gold 1h','Replace voice panel 3 with silver 15m','Move voice panel 4 to 2']);
 await f.apply([gold26,['xag','15m',80],['xau','4h',5]],' matching spans');
});
test('An inline active chart reference cannot race focus changes during submission',async()=>{
 let reads=0;const f=await grid26([],{chartState:()=>({market:'silver',frame:++reads===1?'15m':'1h',ready:true})});
 await f.voice('Preview voice comparison with active chart');assert.deepEqual(f.asked,[]);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Undo and redo panel changes independently from study edits',async()=>{
 const f=await grid26([...pair26,'Clear voice panels','Undo voice panel edit','Undo voice panel edit','Redo voice panel edit','Add RSI 14','Undo voice edit']);
 await f.apply([gold26,silver26,other26]);
});
test('Sort secondary panels by duration without changing the main interval',async()=>{
 const f=await grid26([...pair26,'Sort voice panels longest first']);await f.apply([gold26,other26,silver26]);
});
test('Complete one market across staged intervals without re-adding existing panels',async()=>{
 const f=await grid26([...pair26,'Add voice panels for gold']);await f.apply([gold26,silver26,other26,['xau','15m',20]]);
});
test('Complete a shared interval across markets with atomic overflow protection',async()=>{
 const f=await grid26([pair26[0],'Add voice panels for 5m','Add voice panels for 4h']);
 await f.apply([gold26,silver26,['xau','5m',20],['xag','5m',20]]);
});
test('Clear secondary panels while retaining the study draft',async()=>{
 const f=await grid26([...pair26,'Clear voice panels','Preview voice comparison','Add voice panel silver 15m']);await f.apply([gold26,silver26]);
});
test('Filter by relative duration and preserve a nonempty comparison',async()=>{
 const f=await grid26([...pair26,'Keep voice panels longer than draft','Keep voice panels shorter than draft']);await f.apply([gold26,other26]);
});
test('Diagnose precise panel and study for fractional periods and overflow before preview',async()=>{
 const f=await grid26([...pair26,'Add voice panel gold 1m','Add RSI 14']);
 const reply=await f.voice('Check voice panel spans');assert.match(reply,/Panel 3, rsi 14 needs fractional/i);assert.match(reply,/Panel 4, ema 20 exceeds/i);
 assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Rebranching panel edits clears redo, and invalid duplicate changes leave undo intact',async()=>{
 const f=await grid26([...pair26,'Add voice panel gold 4h','Undo voice panel edit','Add voice panel gold 5m','Redo voice panel edit']);
 await f.apply([gold26,silver26,['xau','5m',20]]);
});
test('Filter secondary panels by exact study duration and preserve original periods',async()=>{
 const f=await grid26([...pair26,'Add RSI 14','Keep compatible voice panels','Remove voice studies RSI']);
 await f.apply([gold26,['xag','15m',80]],' matching spans');
});
test('Filter incompatible periods while retaining levels for single-chart review',async()=>{
 const f=await grid26([...pair26,'Add RSI 14','Mark level 2010','Keep compatible voice studies']);
 const result=await f.voice('Read voice setup');assert.doesNotMatch(result,/rsi/i);assert.match(result,/2010/);await f.voice('Clear voice draft levels');
 await f.apply([gold26,['xag','15m',80],['xau','4h',5]],' matching spans');
});
test('Identify usable intervals before choosing a panel',async()=>{
 const f=await grid26(['Add RSI 14']);const s=await f.voice('List compatible voice intervals');
 assert.match(s,/5 minutes.*15 minutes.*30 minutes.*1 hour/);assert.doesNotMatch(s,/4 hours|1 minute\b/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Find all feasible draft periods combining divisibility and upper limits',async()=>{
 const f=await grid26(['Add voice panel silver 1m','Add voice panel gold 4h']);
 assert.match(await f.voice('List compatible voice periods'),/from 4 through 16, in steps of 4/);f.live.dispose();
});
test('Propose adjacent compatible periods while avoiding existing duplicates',async()=>{
 const f=await grid26([...pair26,'Add EMA 18']);assert.match(await f.voice('Suggest compatible voice periods'),/ema 18, 16 or 24/i);
 assert.match(await f.voice('Read voice setup'),/ema 18/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Explicitly fit a selected period only when all panels accept it',async()=>{
 const f=await grid26([...pair26,'Change voice study EMA 20 to 19 if compatible','Change voice study EMA 20 to 16 if compatible']);
 await f.apply([['xau','1h',16],['xag','15m',64],['xau','4h',4]],' matching spans');
});
test('Empty compatibility results retain both the studies and panels',async()=>{
 const f=await grid26(['Add voice panel silver 1m','Keep compatible voice panels','Keep compatible voice studies']);
 await f.apply([gold26,['xag','1m',20]]);
});
async function distribution26(commands,mode,expected){
 const f=await grid26(commands);const result=await f.voice('Read voice comparison '+mode);
 assert.deepEqual(f.asked,[]);assert.match(result,/gold/i);
 await f.voice('Preview voice comparison '+mode);assert.equal(f.asked.length,1);assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(s=>s.list.map(v=>v.t+v.n)),expected);f.live.dispose();
}
test('Assign separate studies in panel order',()=>distribution26([...pair26,'Add SMA 10','Add RSI 14'],'by panel',[['ema20'],['sma10'],['rsi14']]));
test('Reuse the same indicator across intervals of each market',()=>distribution26([...pair26,'Add ATR 9'],'by market',[['ema20'],['atr9'],['ema20']]));
test('Assign by increasing duration while retaining display order',()=>distribution26([...pair26,'Add SMA 10','Add RSI 14'],'by ascending interval',[['sma10'],['ema20'],['rsi14']]));
test('Deal multiple indicator rounds across targets',()=>distribution26([pair26[0],'Add SMA 10','Add RSI 14','Add ATR 9','Add EMA 50'],'round robin',[['ema20','rsi14','ema50'],['sma10','atr9']]));
test('Share one reference study and vary the companion study',()=>distribution26([pair26[0],'Add SMA 10','Add RSI 14'],'sharing first study',[['ema20','sma10'],['ema20','rsi14']]));
test('Compare saved original studies with revised secondary charts',()=>distribution26([...pair26,'Save voice draft baseline','Replace voice step one with add RSI 14'],'against baseline studies',[['ema20'],['rsi14'],['rsi14']]));
test('Reject uneven distributions and incompatible span options without changing the draft',async()=>{
 const f=await grid26(pair26);
 for(const mode of ['by panel','by market','round robin','sharing first study','matching spans by panel','against baseline studies'])await f.voice('Preview voice comparison '+mode);
 await f.apply([gold26,silver26,other26]);
});
async function mistakes26(f){
 await f.voice('Start voice setup for gold one hour');await f.voice('Add EMA 20');
 const result=await f.voice('Add EMA 20');await f.voice('Add EMA 20');await f.voice('Discard voice setup');return result;
}
test('Coaching counts distinct drafts and remains off until selected',async()=>{
 const f=await talk26();await mistakes26(f);await f.voice('Start voice coaching');await mistakes26(f);
 assert.match(await f.voice('Review voice coaching'),/No repeated/);assert.match(await mistakes26(f),/Seen in 2 drafts/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Rank recurring issues without storing or speaking market or price in the review',async()=>{
 const f=await talk26();await f.voice('Start voice coaching');for(let i=0;i<3;i++){
 await f.voice('Start voice setup for gold one hour');await f.voice('Mark level 2045.25');if(i<2)await f.voice('Mark level 2045.25');
 await f.voice('Transfer voice draft to silver');await f.voice('Discard voice setup');}
 const s=await f.voice('Review voice coaching');assert.match(s,/transfer, 3 drafts.*duplicate, 2 drafts/i);assert.doesNotMatch(s,/gold|silver|2045/i);f.live.dispose();
});
test('Pause freezes coaching and resume preserves prior counts',async()=>{
 const f=await talk26();await f.voice('Start voice coaching');await mistakes26(f);await f.voice('Pause voice coaching');await mistakes26(f);
 assert.match(await f.voice('Review voice coaching'),/Paused.*No repeated/);await f.voice('Resume voice coaching');assert.match(await mistakes26(f),/Seen in 2/);f.live.dispose();
});
test('Forget a single category without turning off coaching',async()=>{
 const f=await talk26();await f.voice('Start voice coaching');await mistakes26(f);await mistakes26(f);await f.voice('Forget voice coaching for duplicate');
 assert.match(await f.voice('Review voice coaching'),/Active.*No repeated/);f.live.dispose();
});
test('After three affected drafts the next draft proactively suggests a check',async()=>{
 const f=await talk26();await f.voice('Start voice coaching');for(let i=0;i<3;i++)await mistakes26(f);
 assert.match(await f.voice('Start voice setup for silver one hour'),/Repeated additions/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Coaching persists only on this page and explicit forget clears counts',async()=>{
 const f=await talk26();await f.voice('Start voice coaching');await mistakes26(f);f.live.end();await f.start();assert.match(await mistakes26(f),/Seen in 2/);
 const g=await talk26();assert.match(await g.voice('Review voice coaching'),/No draft coaching/);g.live.dispose();
 await f.voice('Forget voice coaching');assert.match(await f.voice('Review voice coaching'),/No draft coaching/);f.live.dispose();
});
async function goal26(options={}){
 const f=await grid26(['Add RSI 14','Mark level 2030','Save voice study goal','Discard voice setup'],options);return f;
}
test('Save only normalized goal studies and reject unintended overwrites',async()=>{
 const f=await goal26();await f.voice('Start voice setup for silver one hour');await f.voice('Add ATR 9');
 assert.match(await f.voice('Save voice study goal'),/exists/);const s=await f.voice('Review voice study goal');assert.match(s,/ema 20.*rsi 14/i);assert.doesNotMatch(s,/2030|gold|atr/i);f.live.dispose();
});
test('Review a saved goal across calls in one instance only',async()=>{
 const f=await goal26();f.live.end();await f.start();assert.match(await f.voice('Review voice study goal'),/1 hour.*ema 20/i);
 const g=await talk26();assert.match(await g.voice('Review voice study goal'),/No study/);g.live.dispose();f.live.dispose();
});
test('Identify exact missing goal periods even when family matches',async()=>{
 const f=await goal26();await f.voice('Start voice setup for gold one hour');await f.voice('Add EMA 50');await f.voice('Add RSI 14');
 assert.match(await f.voice('Check voice study goal'),/Draft missing ema 20\./i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Fill missing indicators once while retaining other draft steps and undo',async()=>{
 const f=await goal26();await f.voice('Start voice setup for silver one hour');await f.voice('Add RSI 14');await f.voice('Mark level 30');
 await f.voice('Fill voice study goal');assert.match(await f.voice('Check voice study goal'),/meets/);await f.voice('Undo voice edit');
 assert.match(await f.voice('Read voice setup'),/rsi 14.*30/i);assert.match(await f.voice('Check voice study goal'),/missing ema 20/i);f.live.dispose();
});
test('Scale a saved goal for a new interval without overwriting it',async()=>{
 const f=await goal26();await f.voice('Start voice setup for silver 15m');await f.voice('Scale voice study goal');
 assert.match(await f.voice('Read voice setup'),/ema 80.*rsi 56/i);assert.match(await f.voice('Review voice study goal'),/ema 20.*rsi 14/i);f.live.dispose();
});
test('Audit visible indicators independently of draft additions',async()=>{
 const f=await goal26({chartState:()=>({market:'gold',frame:'1h',ready:true,indicators:['EMA 20']})});
 await f.voice('Start voice setup for gold one hour');await f.voice('Fill voice study goal');assert.match(await f.voice('Audit voice study goal'),/Visible chart missing rsi 14/i);f.live.dispose();
});
test('Conditional preview blocks incomplete setups and requires approval after filling',async()=>{
 const f=await goal26();await f.voice('Start voice setup for gold one hour');await f.voice('Add RSI 14');await f.voice('Preview voice setup if goal met');assert.deepEqual(f.asked,[]);
 await f.voice('Fill voice study goal');await f.voice('Preview voice setup if goal met');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[14,20]);f.live.dispose();
});
test('Warn about mismatched intervals until the goal is explicitly forgotten',async()=>{
 const f=await goal26();assert.match(await f.voice('Start voice setup for gold 4h'),/Check the interval/);
 assert.match(await f.voice('Scale voice study goal'),/Cannot match/);await f.voice('Forget voice study goal');await f.voice('Discard voice setup');
 assert.doesNotMatch(await f.voice('Start voice setup for gold 4h'),/goal/i);f.live.dispose();
});
async function visible26(indicators=['EMA 20'],commands=[]){
 const state={market:'gold',frame:'1h',ready:true,indicators};
 const f=await goal26({chartState:()=>state});await f.voice('Start voice setup for gold one hour');
 for(const q of commands)await f.voice(q);return {...f,state};
}
test('Capture a verified active study set independently of draft additions',async()=>{
 const f=await visible26(['SMA 40','ATR 9'],['Forget voice study goal','Add RSI 14','Capture voice study goal']);
 const review=await f.voice('Review voice study goal');assert.match(review,/sma 40.*atr 9/i);assert.doesNotMatch(review,/rsi/i);f.live.dispose();
});
test('Show projected coverage with disjoint visible, planned and missing periods',async()=>{
 const f=await visible26(['EMA 20'],['Add EMA 20']);assert.match(await f.voice('Project voice study goal'),/Visible ema 20.*Queued none.*Still missing rsi 14/i);
 await f.voice('Add RSI 14');assert.match(await f.voice('Project voice study goal'),/Queued rsi 14.*Still missing none/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Reconcile draft and page in a single undoable change without dropping marks',async()=>{
 const f=await visible26(['EMA 20'],['Add EMA 20','Mark level 2020','Reconcile voice study goal']);
 const s=await f.voice('Read voice setup');assert.match(s,/2020.*rsi 14/i);assert.doesNotMatch(s,/ema/i);await f.voice('Undo voice edit');assert.match(await f.voice('Read voice setup'),/ema 20.*2020/i);f.live.dispose();
});
test('Preview only the currently absent goal periods and require approval',async()=>{
 const f=await visible26();await f.voice('Preview voice study goal gaps');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].t),['rsi']);f.live.dispose();
});
test('Report extra periods in goal families across display and draft without unrelated indicators',async()=>{
 const f=await visible26(['EMA 50','ATR 9'],['Add RSI 7']);const s=await f.voice('Inspect voice study goal conflicts');
 assert.match(s,/ema 50.*rsi 7/i);assert.doesNotMatch(s,/atr/i);f.live.dispose();
});
test('Filter only draft studies outside the goal and preserve price additions',async()=>{
 const f=await visible26([],['Add EMA 20 and 50','Mark level 2000','Trim voice study goal extras']);
 const s=await f.voice('Read voice setup');assert.match(s,/ema 20.*2000/i);assert.doesNotMatch(s,/ema 50/i);f.live.dispose();
});
test('Goal preview refuses unknown chart labels, unrelated steps and stale coverage',async()=>{
 let reads=0;const f=await goal26({chartState:()=>({ready:true,market:'gold',frame:'1h',indicators:++reads===1?['private text']:reads===2?[]:['EMA 20']})});
 await f.voice('Start voice setup for gold one hour');for(let i=0;i<2;i++)assert.doesNotMatch(await f.voice('Preview voice study goal gaps'),/private/);
 await f.voice('Mark level 2100');await f.voice('Preview voice study goal gaps');assert.deepEqual(f.asked,[]);f.live.dispose();
});
const mixed26='add EMA 20 then mark level 2010 then add RSI 14 then mark level 2020';
async function block26(commands,expected){
 const f=await grid26(['Discard voice setup','Start voice setup for gold one hour then '+mixed26,...commands]);
 assert.deepEqual(f.asked,[]);await f.voice('Preview voice setup');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.slice(1).map(x=>x.price||x.list[0].t+x.list[0].n),expected);f.live.dispose();
}
const initial26=['ema20',2010,'rsi14',2020];
test('Start and populate a draft in a single utterance, without immediate execution',()=>block26([],initial26));
test('Append a mixed sequence atomically',()=>block26(['Append voice steps add SMA 10 then mark level 2050'],[...initial26,'sma10',2050]));
test('Insert multiple additions ahead of a reference step',()=>block26(['Insert voice steps before 2 add SMA 10 then mark level 2050'],['ema20','sma10',2050,2010,'rsi14',2020]));
test('Replace a block with a differently sized group',()=>block26(['Replace voice steps 2 through 3 with add ATR 9'],['ema20','atr9',2020]));
test('Remove a contiguous range without changing other positions relative to each other',()=>block26(['Remove voice steps 2 through 3'],['ema20',2020]));
test('Move a contiguous block to its final index without reversing it',()=>block26(['Move voice steps 1 through 2 to position 3'],['rsi14',2020,'ema20',2010]));
test('Read only requested step numbers without submitting a task',async()=>{
 const f=await grid26(['Append voice steps mark level 2010 then add RSI 14 then mark level 2020']);
 const s=await f.voice('Read voice steps 2 through 3');assert.match(s,/Step 2.*2010.*Step 3.*rsi 14/i);assert.doesNotMatch(s,/ema|2020/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Reject partial and duplicate block edits and undo a valid group together',()=>block26(['Append voice steps add ATR 9 then apply chart setup','Replace voice steps 1 through 2 with add RSI 14','Remove voice steps 3 through 2','Move voice steps 1 through 3 to position 4','Append voice steps add ATR 9 then add SMA 30','Undo voice edit'],initial26));
test('Invalid initial command cannot submit an action or leave a partial draft',async()=>{
 const f=await talk26();assert.match(await f.voice('Start voice setup for gold one hour then add EMA 20 then apply chart setup'),/No draft started/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Recognize complete cardinal prices with thousands and hundreds',()=>block26(['Append voice steps mark level two thousand three hundred and forty-five'],[...initial26,2345]));
test('Explicit digit dictation avoids ambiguous sequences',()=>block26(['Append voice steps mark level digits two zero five one'],[...initial26,2051]));
test('Preserve leading zeros after the decimal point',()=>block26(['Append voice steps mark level zero point zero zero one two three four five six'],[...initial26,0.00123456]));
test('Use spoken compound periods inside mixed groups',()=>block26(['Append voice steps add EMA one hundred and twenty-eight then mark level twenty point zero five'],[...initial26,'ema128',20.05]));
test('Read back a draft price digit by digit without consulting a model',async()=>{
 const f=await grid26(['Mark level 0.08005']);assert.match(await f.voice('Read voice price digits at step 2'),/zero point zero eight zero zero five/);
 assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Cross-check a price by independent dictation without editing it',async()=>{
 const f=await grid26(['Mark level 2010.25']);assert.match(await f.voice('Verify voice price at step 2 is two thousand ten point two five'),/matches exactly/);
 assert.match(await f.voice('Verify voice price at step 2 is 2010.26'),/mismatch/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Malformed spoken numbers and unintended actions cannot change a draft',()=>block26(['Append voice steps mark level two zero five one','Append voice steps mark level thirty zero','Append voice steps mark level one point twenty','Append voice steps mark level one hundred and','Append voice steps mark level zero point one point two','Append voice steps add EMA one thousand','Append voice steps mark level digits one two then apply chart setup'],initial26));
test('Solve simultaneous overflow and divisibility while retaining two distinct secondary targets',async()=>{
 const f=await grid26(['Add voice panel gold 1m','Add voice panel gold 4h','Add RSI 14']);
 const s=await f.voice('Solve voice comparison');assert.match(s,/Panel 2.*5 minutes.*Panel 3.*30 minutes/);
 assert.deepEqual(f.asked,[]);await f.voice('Stage voice solution');await f.voice('Preview voice comparison matching spans');assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==="ind").map(x=>x.list.map(y=>y.n)),[[20,14],[240,168],[40,28]]);f.live.dispose();
});
test('Minimize changed panels before distance, preserving a working interval',async()=>{
 const f=await grid26(['Add voice panel gold 1m','Add voice panel gold 5m']);
 await f.voice('Solve voice comparison');await f.voice('Stage voice solution');
 await f.apply([gold26,['xau','15m',80],['xau','5m',240]],' matching spans');
});
test('Lock a focused panel and refuse stale staging after focus moves',async()=>{
 const state={ready:true,market:'silver',frame:'15m'};
 const f=await grid26([...pair26,'Add RSI 14'],{chartState:()=>state});
 assert.match(await f.voice('Solve voice comparison keeping active chart'),/Solution 1/);
 state.market='gold';state.frame='1h';assert.match(await f.voice('Stage voice solution'),/context changed/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('An incompatible active panel is never moved silently',async()=>{
 const f=await grid26([...pair26,'Add RSI 14'],{chartState:()=>({ready:true,market:'gold',frame:'4h'})});
 assert.match(await f.voice('Solve voice comparison keeping active chart'),/No exact layout/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Goal-aware solution explains missing studies and requires an explicit draft edit',async()=>{
 const f=await grid26(['Add RSI 14','Save voice study goal','Remove voice step 2',...pair26]);
 assert.match(await f.voice('Solve voice comparison using goal'),/Missing goal studies, rsi 14/i);
 assert.match(await f.voice('Stage voice solution'),/Fill the study goal/);await f.voice('Fill voice study goal');
 await f.voice('Solve voice comparison using goal');assert.match(await f.voice('Read voice solution'),/ema 80.*rsi 56.*ema 40.*rsi 28/i);
 await f.voice('Stage voice solution');await f.voice('Undo voice panel edit');assert.match(await f.voice('List voice panels'),/4 hours/);f.live.dispose();
});
test('Explain infeasibility instead of dropping an anchor study or merging targets',async()=>{
 const f=await grid26(['Add EMA 999','Add RSI 13','Add voice panel gold 4h']);
 assert.match(await f.voice('Solve voice comparison'),/No exact layout/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Ambiguous equal-cost layouts require an explicit selection',async()=>{
 const f=await grid26(['Add EMA 100','Add voice panel silver 1m','Add voice panel silver 5m']);
 assert.match(await f.voice('Solve voice comparison'),/Solution 1 of 2/);
 assert.match(await f.voice('Stage voice solution'),/numbered/);
 assert.match(await f.voice('Read voice solution 2'),/Solution 2 of 2/);
 assert.match(await f.voice('Stage voice solution 2'),/updated/);
 assert.deepEqual(f.asked,[]);f.live.dispose();
});
const tight26=['Add EMA 999','Add RSI 13','Add voice panel gold 4h','Add voice panel silver 15m'];
test('Explain per-market capacity shortfall and compute smallest panel omission',async()=>{
 const f=await grid26(tight26);assert.match(await f.voice('Solve voice comparison'),/gold needs 2 distinct intervals but only 1 fit.*Omit 1/i);
 const review=await f.voice('Read voice alternative 1');assert.match(review,/Omit gold 4 hours.*gold 1 hour.*silver 1 hour/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Stage a reduced all-market layout and apply with unchanged goal periods',async()=>{
 const f=await grid26([...tight26,'Save voice study goal','Solve voice comparison using goal','Stage voice alternative 1']);
 await f.voice('Preview voice comparison matching spans');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>[x.market,x.frame,...x.list.map(y=>y.n)]),[['xau','1h',20,999,13],['xag','1h',20,999,13]]);f.live.dispose();
});
test('Reduced panel staging is reversible as a single panel edit',async()=>{
 const f=await grid26([...tight26,'Solve voice comparison','Stage voice alternative 1','Undo voice panel edit']);
 assert.match(await f.voice('List voice panels'),/gold 4 hours.*silver 15 minutes/i);f.live.dispose();
});
test('Explain when unlocking would resolve a conflict and when it cannot',async()=>{
 const options={chartState:()=>({market:'gold',frame:'4h',ready:true})};
 const f=await grid26([...pair26,'Add RSI 14'],options);
 assert.match(await f.voice('Solve voice comparison keeping active chart'),/rsi 14 requires fractional bars.*would allow/i);
 await f.voice('Add EMA 999');assert.match(await f.voice('Solve voice comparison keeping active chart'),/alone cannot fit/i);
 assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Changed studies invalidate a previously reviewed panel omission',async()=>{
 const f=await grid26([...tight26,'Solve voice comparison','Add SMA 30']);
 assert.match(await f.voice('Stage voice alternative 1'),/context changed/i);
 assert.match(await f.voice('List voice panels'),/gold 4 hours/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Never drop the focused secondary panel during a reduction',async()=>{
 const state={market:'silver',frame:'1h',ready:true};
 const f=await grid26([...tight26,'Add voice panel silver 1h','Solve voice comparison keeping active chart'],{chartState:()=>state});
 assert.match(await f.voice('Read voice alternative 1'),/Omit gold 4 hours, silver 15 minutes/);state.frame='15m';
 assert.match(await f.voice('Stage voice alternative 1'),/context changed/);f.live.dispose();
});
const solved26=[...pair26,'Solve voice comparison','Stage voice solution'];
test('A staged solution keeps nominal durations even when the user omits the modifier',async()=>{
 const f=await grid26(solved26);await f.apply([gold26,['xag','15m',80],['xau','4h',5]]);
});
test('Explain stale studies, restore through undo and recheck readiness',async()=>{
 const f=await grid26([...solved26,'Add RSI 14','Preview voice comparison']);
 assert.match(await f.voice('Check staged solution'),/Study additions changed/);await f.voice('Undo voice edit');
 assert.match(await f.voice('Check staged solution'),/Ready to preview/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('A forgotten required goal invalidates a staged comparison before submission',async()=>{
 const f=await grid26([...pair26,'Save voice study goal','Solve voice comparison using goal','Stage voice solution','Forget voice study goal']);
 assert.match(await f.voice('Preview voice comparison'),/Saved goal changed/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Locked focus is checked again at preview handoff even after staging',async()=>{
 let reads=0;const f=await grid26([...pair26,'Solve voice comparison keeping active chart','Stage voice solution'],{chartState:()=>({ready:true,market:'gold',frame:++reads<=3?'1h':'4h'})});
 await f.voice('Preview voice comparison');assert.equal(reads,4);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Reject incompatible overrides until explicit release retains the panels',async()=>{
 const f=await grid26([...solved26,'Preview voice comparison with silver 5m','Preview voice comparison by panel','Release staged solution']);
 await f.apply([gold26,silver26,other26]);
});
test('Refuse a changed return layout even though individual studies match',async()=>{
 const f=await grid26(pair26,{setup:w=>{w.AureumPetTasks={...Tasks26,plan(q,...args){
 const p=Tasks26.plan(q,...args);if(q.startsWith('preview comparison studies')&&q.endsWith('and return'))p[0].steps.at(-1).list.reverse();return p;
 }}}});
 await f.voice('Preview voice comparison and return');assert.deepEqual(f.asked,[]);f.live.dispose();
});
async function guarded26(){
 const state={market:'gold',frame:'1h',ready:true,indicators:['EMA 20']},calls=[],results=[];
 const env={now:()=>1000,onDesk:()=>true,snap:()=>({stable:true}),alerts:()=>[],load:()=>({}),chart:()=>{calls.push('chart');return 'OK'},desk:s=>{calls.push(s.do);return 'OK'}};
 const run=async(q,check)=>{
  const steps=Tasks26.plan(q),r=await (check?Tasks26.runVoicePreview(steps,env,check):Tasks26.run(steps,env));
  results.push(r);return r.text;
 };
 const f=await talk26(false,{chartState:()=>state,ask:run});
 await f.voice('Start voice setup for gold one hour then add RSI 14');
 return {...f,state,calls,results,run,env};
}
test('Reject confirmed setup after focus changed outside the drawing snapshot',async()=>{
 const f=await guarded26();await f.voice('Preview voice setup if active');assert.ok(f.results[0].ok);
 f.state.market='silver';assert.match(await f.run('apply chart setup'),/conditions changed/);
 f.state.market='gold';assert.match(await f.run('apply chart setup'),/No chart setup pending/);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Recheck deduplication if visible indicators change after preview',async()=>{
 const f=await guarded26();await f.voice('Preview voice setup skipping visible studies');f.state.indicators.push('RSI 14');
 assert.match(await f.run('apply chart setup'),/conditions changed/);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Forgetting a saved goal invalidates goal-dependent approval',async()=>{
 const f=await guarded26();await f.voice('Save voice study goal');await f.voice('Preview voice setup if goal met');await f.voice('Forget voice study goal');
 assert.match(await f.run('apply chart setup'),/conditions changed/);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Guarded approvals expire with their call even after restarting Talk',async()=>{
 const f=await guarded26();await f.voice('Preview voice setup if active');f.live.end();await f.start();
 assert.match(await f.run('apply chart setup'),/call ended/);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Prevent partial execution from bypassing a verified setup and retain full approval',async()=>{
 const f=await guarded26();await f.voice('Preview voice setup if active');
 const result=await Tasks26.run([{do:'setupPreview',action:'stage',count:1}],f.env);assert.match(result.text,/full approval/);assert.deepEqual(f.calls,[]);
 assert.equal(result.ok,false);await f.run('apply chart setup');assert.deepEqual(f.calls,['chart','ind']);f.live.dispose();
});
test('Stop an approved chart and study sequence when the originating call closes during chart selection',async()=>{
 const f=await guarded26();await f.voice('Preview voice setup if active');
 f.env.chart=async()=>{f.calls.push('chart');f.live.end();return 'OK'};
 assert.match(await f.run('apply chart setup'),/Some actions may have run/);assert.deepEqual(f.calls,['chart']);f.live.dispose();
});
test('During multi-panel execution check call before adding a study after each switch',async()=>{
 const f=await guarded26();await f.voice('Add voice panel silver 15m');await f.voice('Solve voice comparison');await f.voice('Stage voice solution');await f.voice('Preview voice comparison');
 f.env.desk=async s=>{f.calls.push(s.do);if(f.calls.length===3)f.live.end();return 'OK'};
 assert.match(await f.run('apply chart setup'),/approval ended/i);assert.deepEqual(f.calls,['charts','ind','charts']);f.live.dispose();
});
test('Do not continue after original deadline passes during async chart opening',async()=>{
 const f=await guarded26();await f.voice('Preview voice setup if active');
 f.env.chart=async()=>{f.calls.push('chart');f.env.now=()=>121000;return 'OK'};
 assert.match(await f.run('apply chart setup'),/approval ended/i);assert.deepEqual(f.calls,['chart']);f.live.dispose();
});
test('A failed guarded indicator stops later actions and cannot become an unguarded retry',async()=>{
 const f=await guarded26();await f.voice('Add EMA 50');await f.voice('Preview voice setup if active');
 f.env.desk=async s=>{f.calls.push(s.do);throw Error('private detail')};
 const result=await f.run('apply chart setup');assert.match(result,/Voice setup incomplete/);assert.deepEqual(f.calls,['chart','ind']);
 await f.run('preview unfinished chart steps');assert.equal(f.results.at(-1).ok,false);f.live.dispose();
});
test('An interruption during the last chart action cannot be reported as success',async()=>{
 const f=await guarded26();await f.voice('Preview voice setup if active');
 f.env.desk=async s=>{f.calls.push(s.do);f.live.end();return 'OK'};
 const result=await f.run('apply chart setup');assert.equal(f.results.at(-1).ok,false);assert.match(result,/Check the chart/);assert.deepEqual(f.calls,['chart','ind']);f.live.dispose();
});
test('Guarded multi-chart run tolerates focus changes made by its own switches',async()=>{
 const f=await guarded26();await f.voice('Add voice panel silver 15m');await f.voice('Solve voice comparison keeping active chart');await f.voice('Stage voice solution');await f.voice('Preview voice comparison');
 f.env.desk=async s=>{if(s.do==='charts')f.state.market=s.list[0].k;f.calls.push(s.do);return 'OK'};
 await f.run('apply chart setup');assert.equal(f.results.at(-1).ok,true);assert.deepEqual(f.calls,['charts','ind','charts','ind']);f.live.dispose();
});
test('Park a comparison across a call interruption without losing the solved duration rule',async()=>{
 const f=await grid26([...solved26,'Park voice comparison']);f.live.end();await f.start();await f.voice('Resume parked comparison');
 await f.apply([gold26,['xag','15m',80],['xau','4h',5]]);
});
test('Review a parked comparison before consuming it and expire at the original deadline',async()=>{
 let time=100;const f=await grid26([...pair26,'Park voice comparison'],{setup:w=>{w.Date=class extends Date{static now(){return time}}}});
 time+=115000;assert.match(await f.voice('Review parked comparison'),/gold.*silver.*ema 20.*5 seconds/i);
 time+=5000;assert.match(await f.voice('Resume parked comparison'),/No unexpired/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Check for newly visible duplicate studies while the draft is parked',async()=>{
 const state={market:'gold',frame:'1h',ready:true,indicators:[]};
 const f=await grid26([...pair26,'Park voice comparison'],{chartState:()=>state});state.indicators=['EMA 20','private document'];
 assert.doesNotMatch(await f.voice('Check parked comparison'),/private|ema 20/i);state.indicators=['EMA 20'];
 assert.match(await f.voice('Check parked comparison'),/Already.*ema 20/i);f.live.dispose();
});
test('Locked comparison resumes only after recovering the original focus',async()=>{
 const state={market:'gold',frame:'1h',ready:true};
 const f=await grid26([...pair26,'Solve voice comparison keeping active chart','Stage voice solution','Park voice comparison'],{chartState:()=>state});
 state.market='silver';assert.match(await f.voice('Resume parked comparison'),/lost focus/);state.market='gold';await f.voice('Resume parked comparison');
 await f.apply([gold26,['xag','15m',80],['xau','4h',5]]);
});
test('Resuming on an existing secondary market swaps targets rather than duplicating them',async()=>{
 const state={market:'silver',frame:'15m',ready:true};
 const f=await grid26(['Add voice panel silver 1h','Park voice comparison'],{chartState:()=>state});
 assert.match(await f.voice('Resume parked comparison on current chart'),/same interval/);state.frame='1h';await f.voice('Resume parked comparison on current chart');
 await f.apply([['xag','1h',20],gold26]);
});
test('A second draft cannot overwrite parked work and forgetting does not discard active work',async()=>{
 const f=await grid26([...pair26,'Park voice comparison','Start voice setup for silver one hour then add RSI 14','Add voice panel gold 1h']);
 assert.match(await f.voice('Park voice comparison'),/already exists/);assert.match(await f.voice('Resume parked comparison'),/Finish/);await f.voice('Forget parked comparison');
 await f.apply([['xag','1h',14],['xau','1h',14]]);
});
test('Invalid mixed drafts cannot be parked with missing steps',async()=>{
 const f=await grid26([...pair26,'Mark level 2000']);assert.match(await f.voice('Park voice comparison'),/studies-only/);
 assert.match(await f.voice('Read voice setup'),/2000/);f.live.dispose();
});
