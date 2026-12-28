import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
function drawingPage(){
 const state={market:'xau',frame:'1h',ready:true,activeChart:1,layout:1},layers=[],ops=[];
 const bars=[1,1,5,1,1,7,1,1,4,1,1,9].map((n,i)=>({time:1700000000+3600*i,open:20,close:20,high:20+n,low:20-n}));
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 chart:{timeScale:()=>({timeToCoordinate:t=>(t-1700000000)/3600})},
 series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1),priceToCoordinate:p=>100-p}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const ask=q=>tasks.run(tasks.planContext(q,env)||tasks.plan(q),env);
 const context={};for(const k of ['save','beginPath','moveTo','lineTo','rect','fillRect','stroke','restore','fillText'])context[k]=(...a)=>ops.push([k,...a]);
 const paint=()=>layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:500}})});
 return {ask,paint,ops,state,cx,bars,layers,env};
}
function zonePage(){
 const p=drawingPage();p.bars.splice(0,12,...Array.from({length:60},(_,i)=>({time:1700000000+i*3600,open:10,close:10,high:11,low:9,
 ...({52:{open:12,close:11,high:15,low:10},54:{close:9},55:{open:8,close:9,high:10,low:5},57:{close:11}})[i]})));return p;
}
import {talk35} from './helpers/talk.mjs';
async function quick(t,options={}){
 const a=await talk35(false,{frameSize:320,...options});t.after(()=>a.live.dispose());
 assert.match(await a.voice('Speed up Talk'),/Quick pauses/);
 assert.match(await a.voice('Enable early transcription'),/during a pause/);
 a.scheduled.get(260)?.();a.spoken.length=0;a.requests.length=0;
 return a;
}
const feed=(a,n,r=.08,x=600)=>{for(let i=0;i<n;i++)a.feed(r,x)};
const quiet=(a,n)=>feed(a,n,0,0);
for(const [length,tail] of [[10,15],[25,15],[60,15],[61,24],[100,24]])test('early recognition with '+length+' voiced frames waits for the original endpoint',async t=>{
 const a=await quick(t);feed(a,length);quiet(a,7);assert.equal(a.requests.length,0);
 quiet(a,1);assert.equal(a.requests.length,1);
 a.requests[0].finish('Why did alert one fire?');await a.flush();quiet(a,tail-9);await a.flush();
 assert.deepEqual(a.asked,[]);assert.deepEqual(a.spoken,[]);
 quiet(a,1);await a.flush();assert.deepEqual(a.asked,['Why did alert one fire?']);
 assert.equal(a.requests.length,1);
});
test('slow recognition reuses the early request and its complete recording',async t=>{
 const a=await quick(t);feed(a,25);quiet(a,23);
 assert.equal(a.requests.length,1);assert.deepEqual(a.asked,[]);
 const audio=Buffer.from(a.requests[0].audio,'base64');
 const start=audio.length-33*640;
 assert.ok(start>=44);assert.equal(audio.readInt16LE(start),600);
 assert.equal(audio.readInt16LE(audio.length-9*640),600);
 assert.equal(audio.readInt16LE(audio.length-8*640),0);
 a.requests[0].finish('Explain setup alert one');await a.flush();
 assert.deepEqual(a.asked,['Explain setup alert one']);
});
for(const ready of [true,false])test('continued speech invalidates even a '+(ready?'completed':'pending')+' partial command',async t=>{
 const a=await quick(t);feed(a,25);quiet(a,9);const early=a.requests[0];
 if(ready){early.finish('Approve drawing');await a.flush();}
 feed(a,10,.08,790);assert.ok(early.signal.aborted);quiet(a,9);
 assert.equal(a.requests.length,1);feed(a,12,.09,910);quiet(a,15);
 if(!ready)early.finish('Approve drawing');
 assert.equal(a.requests.length,2);assert.deepEqual(a.asked,[]);
 const audio=Buffer.from(a.requests[1].audio,'base64');assert.equal(audio.readInt16LE(audio.length-9*640),910);
 a.requests[1].finish('Explain setup alert two');await a.flush();assert.deepEqual(a.asked,['Explain setup alert two']);
});
for(const event of ['end','mute','dispose'])test(event+' drops uncommitted recognition',async t=>{
 const a=await quick(t);feed(a,20);quiet(a,8);const early=a.requests[0];
 if(event==='mute')a.mute();else a.live[event]();
 assert.equal(early.signal.aborted,true);early.finish('Approve drawing');await a.flush();assert.deepEqual(a.asked,[]);
});
test('short noises do not start speculative uploads',async t=>{
 const a=await quick(t);feed(a,9);quiet(a,18);assert.equal(a.requests.length,0);
});
test('normal pauses retain one upload at the original endpoint',async t=>{
 const a=await talk35();t.after(()=>a.live.dispose());feed(a,25);quiet(a,22);assert.equal(a.requests.length,0);
 quiet(a,1);assert.equal(a.requests.length,1);
});
test('early rate limits respect cooldown without a second attempt',async t=>{
 const a=await quick(t);feed(a,25);quiet(a,8);a.requests[0].finish('',429,60);await a.flush();quiet(a,7);await a.flush();
 feed(a,25);quiet(a,15);await a.flush();assert.equal(a.requests.length,1);assert.deepEqual(a.asked,[]);
});
test('exact comparison follow-ups keep the original selection in quick Talk',async t=>{
 const p=zonePage();await p.ask('watch for setups');
 for(const bar of [{low:7,open:9},{high:13,open:11},{},{},{},{},{}]){
  const live=p.bars.at(-1);Object.assign(live,bar);p.bars.push({time:live.time+3600,open:10,close:10,high:11,low:9});
 }
 tasks.pollZoneWatch(p.env);
 const a=await quick(t,{receipt:p.ask});
 assert.match(await a.voice('Compare my supply and demand setup alerts.'),/2 of 2 measured/);
 assert.match(await a.voice('What happened after five candles?'),/2 of 2 measured over 5/);
 assert.match(await a.voice('Exclude overlapping alerts.'),/1 of 2 measured/);
 assert.match(await a.voice('Show me the setups that held.'),/starting with alert one/);
 assert.match(await a.voice('Explain the first one.'),/Alert one fired/);
 assert.equal(p.layers.length,0);
});
test('disable restores endpoint uploads and call restart clears opt-in',async t=>{
 const a=await quick(t);assert.match(await a.voice('Early transcription status'),/on for this call/);
 assert.match(await a.voice('Disable early transcription'),/end of each phrase/);
 a.scheduled.get(260)?.();a.requests.length=0;feed(a,25);quiet(a,14);assert.equal(a.requests.length,0);
 quiet(a,1);a.requests[0].finish('Use early transcription');await a.flush();
 assert.match(a.spoken.at(-1),/on for this call/);a.live.end();await a.start();
 assert.match(await a.voice('Early transcription status'),/off/);
});
test('normal mode gains 300 milliseconds of overlap without reducing the pause',async t=>{
 const a=await talk35();t.after(()=>a.live.dispose());await a.voice('Start early transcription');
 a.scheduled.get(260)?.();a.requests.length=0;feed(a,25);quiet(a,8);assert.equal(a.requests.length,1);
 a.requests[0].finish('Show my setup alerts');quiet(a,14);await a.flush();assert.deepEqual(a.asked,[]);
 quiet(a,1);await a.flush();assert.deepEqual(a.asked,['Show my setup alerts']);
});
async function learnGap(a,n=10,length=25,transcript='Show my setup alerts'){
 const before=a.requests.length;
 feed(a,length);quiet(a,n);feed(a,12,.09,900);quiet(a,length>60?24:15);
 const requests=a.requests.slice(before);
 assert.ok(requests.length>0);
 requests.at(-1).finish(transcript);await a.flush();
 a.scheduled.get(260)?.();a.spoken.length=0;
 return requests;
}
test('a repeated pause needs only one complete upload after learning',async t=>{
 const a=await quick(t);
 const first=await learnGap(a);assert.equal(first.length,2);assert.ok(first[0].signal.aborted);
 const second=await learnGap(a);assert.equal(second.length,1);
 assert.equal(first[1].audio,second[0].audio);
 assert.deepEqual(a.asked,['Show my setup alerts','Show my setup alerts']);
});
test('short speech gets a 40 ms margin after the longest recent inner pause',async t=>{
 const a=await quick(t);await learnGap(a,10);const n=a.requests.length;
 feed(a,25);quiet(a,11);assert.equal(a.requests.length,n);
 quiet(a,1);assert.equal(a.requests.length,n+1);
 a.requests.at(-1).finish('Read my setup alerts');quiet(a,2);await a.flush();assert.equal(a.asked.length,1);
 quiet(a,1);await a.flush();assert.equal(a.asked.length,2);
});
test('a near-endpoint pause suppresses speculation without extending the endpoint',async t=>{
 const a=await quick(t);await learnGap(a,14);const n=a.requests.length;
 feed(a,25);quiet(a,14);assert.equal(a.requests.length,n);quiet(a,1);assert.equal(a.requests.length,n+1);
});
for(const [learned,other] of [[75,25],[25,75]])test('gap learned at '+learned+' voiced frames leaves the other phrase range fast',async t=>{
 const a=await quick(t);await learnGap(a,11,learned);
 const n=a.requests.length;feed(a,other);quiet(a,8);assert.equal(a.requests.length,n+1);
});
test('long-form speech learns a long inner pause without padding the recording',async t=>{
 const a=await quick(t);const first=await learnGap(a,19,75);const second=await learnGap(a,19,75);
 assert.equal(first.length,2);assert.equal(second.length,1);assert.equal(first[1].audio,second[0].audio);
});
test('discarded partial transcripts are never used as the final request',async t=>{
 const a=await quick(t);await learnGap(a,10);const n=a.requests.length;
 feed(a,25);quiet(a,12);a.requests.at(-1).finish('Approve drawing');await a.flush();
 feed(a,10);quiet(a,15);assert.equal(a.requests.length,n+2);
 a.requests.at(-1).finish('Review alert two');await a.flush();assert.deepEqual(a.asked,['Show my setup alerts','Review alert two']);
});
test('automatic speed recovery after five uninterrupted short phrases',async t=>{
 const a=await quick(t);await learnGap(a,10);
 for(let i=0;i<5;i++){
  const n=a.requests.length;feed(a,24);quiet(a,8);assert.equal(a.requests.length,n);
  quiet(a,7);a.requests.at(-1).finish('Review alert one');await a.flush();a.scheduled.get(260)?.();
 }
 const n=a.requests.length;feed(a,24);quiet(a,8);assert.equal(a.requests.length,n+1);
});
for(const reset of ['Reset Talk timing','Forget my speaking rhythm','Clear early transcription timing'])test(reset+' restores initial timing without disabling early recognition',async t=>{
 const a=await quick(t);await learnGap(a,10);assert.match(await a.voice(reset),/cleared/i);
 a.scheduled.get(260)?.();const n=a.requests.length;feed(a,24);quiet(a,8);assert.equal(a.requests.length,n+1);
});
test('timing review reports counters and the effective overlap in microphone time',async t=>{
 const a=await quick(t);await learnGap(a,10);await learnGap(a,10);
 assert.match(await a.voice('How is early transcription working?'),/started, 3.*resumed during 1.*60 milliseconds.*240 milliseconds.*160/);
});
test('noise and incomplete transcripts cannot teach a longer pause',async t=>{
 for(const text of ['', '[noise]', 'What [inaudible] alert']){
  const a=await quick(t);await learnGap(a,10,25,text);
  assert.match(await a.voice('Review early transcription'),/160 milliseconds for short/);
 }
});
async function repairCall(t,options={}){
 const p=zonePage();await p.ask('watch for setups');
 for(const bar of [{low:7,open:9},{high:13,open:11},{},{},{}]){
  const live=p.bars.at(-1);Object.assign(live,bar);
  p.bars.push({time:live.time+3600,open:10,close:10,high:11,low:9});
 }
 tasks.pollZoneWatch(p.env);
 const a=await talk35(false,{speechChart:()=>p.state,receipt:p.ask,...options});
 t.after(()=>a.live.dispose());return {p,a};
}
for(const [question,prompt,fragment,expected,result] of [
 ['Why did alert [inaudible] fire?',/Which setup alert number/,'Alert number two','why did alert two fire',/touched supply/],
 ['What happened after setup alert (unclear)?',/Which setup alert number/,'I meant one','what happened after setup alert one',/No closing break/],
 ['Compare setup alerts [noise] and two over two candles',/heard alert two.*first/,'One','compare setup alerts one and two over two candles',/2 of 2 measured over 2/],
 ['Compare setup alert one with alert <unk> over 3 bars',/heard alert one.*second/,'Actually, two','compare setup alert one with alert two over 3 bars',/2 of 2 measured over 3/],
 ['Compare setup alerts over [unclear] candles',/How many completed/,'two bars','compare setup alerts over two candles',/2 of 2 measured over 2/],
 ['Compare alert 1 versus alert 2 over the next [audio missing] bars',/How many completed/,'3 completed candles','compare alert 1 versus alert 2 over the next 3 bars',/2 of 2 measured over 3/]
])test('recover only the missing numeric slot in '+question,async t=>{
 const {a,p}=await repairCall(t);assert.match(await a.voice(question),prompt);
 assert.deepEqual(a.asked,[]);assert.match(await a.voice(fragment),result);
 assert.deepEqual(a.asked,[expected]);assert.equal(p.layers.length,0);
});
test('blank recognition and noise repeat the same question without replaying audio',async t=>{
 const {a}=await repairCall(t);await a.voice('Check alert [inaudible]');
 for(const answer of ['', '[noise]', 'one [noise]', 'too', 'one and two']){
  assert.match(await a.voice(answer),/missed the number.*Which setup alert number/i);
 }
 assert.equal(a.requests.length,6);assert.deepEqual(a.asked,[]);
 assert.match(await a.voice('number two'),/No closing break/);
});
test('duplicate pair, extra command and replacement window cannot silently change a comparison',async t=>{
 const {a}=await repairCall(t);await a.voice('Compare alerts 1 and [unclear]');
 for(const q of ['one','two and approve drawing','two over three candles','mark alert two','approve drawing']){
  assert.match(await a.voice(q),/second alert number/);
 }
 assert.deepEqual(a.asked,[]);await a.voice('two');assert.deepEqual(a.asked,['compare alerts 1 and two']);
});
test('reject invalid replacement horizons without changing the remembered pair',async t=>{
 const {a}=await repairCall(t);await a.voice('Compare alerts one and two over [unclear] bars');
 for(const q of ['zero','101','one or two','five and buy'])assert.match(await a.voice(q),/How many completed/);
 await a.voice('three');assert.deepEqual(a.asked,['compare alerts one and two over three bars']);
});
test('a complete replacement question can supersede a repair',async t=>{
 const {a}=await repairCall(t);await a.voice('Why did alert [noise] fire?');
 assert.match(await a.voice('Explain setup alert two'),/touched supply/);
 assert.deepEqual(a.asked,['explain setup alert two']);
});
for(const q of ['Mark setup alert [noise]','Approve [inaudible] drawing','Watch for [noise] setups','Compare alerts [noise] and [unclear]','Why did alert [noise] fire and buy?'])test('require the whole request for '+q,async t=>{
 const {a}=await repairCall(t);assert.match(await a.voice(q),/repeat the whole request/);assert.deepEqual(a.asked,[]);
});
for(const change of ['pane','frame','rollback','expiry'])test('revalidate '+change+' when missing number finishes transcription',async t=>{
 let now=10000;const {a,p}=await repairCall(t,{setup:w=>{w.Date=class extends Date{static now(){return now;}}}});
 await a.voice('Explain setup alert [inaudible]');a.scheduled.get(260)?.();a.spoken.length=0;a.speak();
 if(change==='pane')p.state.activeChart++;
 if(change==='frame')p.state.frame='15m';
 if(change==='rollback')now--;
 if(change==='expiry')now+=30000;
 a.requests.at(-1).finish('one');await a.flush();assert.deepEqual(a.asked,[]);
 assert.match(a.spoken.join(' '),/expired or the chart changed/);
});
test('brief variable-energy number answers a single alert question',async t=>{
 const {a}=await repairCall(t);await a.voice('Why did alert [noise] fire?');a.scheduled.get(260)?.();
 quiet(a,30);for(const x of [540,810,1090,970,720,810,690,520])a.feed(x/32768,x);quiet(a,30);
 assert.equal(a.requests.length,2);a.requests.at(-1).finish('One.');await a.flush();assert.deepEqual(a.asked,['why did alert one fire']);
});
test('stop clears alert repair and keeps the call usable',async t=>{
 const {a}=await repairCall(t);await a.voice('Compare alert one with alert [noise]');await a.voice('Never mind');
 assert.match(await a.voice('Show setup alerts'),/two setup alerts/);
 assert.deepEqual(a.asked,['Show setup alerts']);
});
test('an expired alert question cannot hold the next full request',async t=>{
 let now=10000;const {a}=await repairCall(t,{setup:w=>{w.Date=class extends Date{static now(){return now;}}}});
 await a.voice('Explain setup alert [noise]');now+=30000;
 assert.match(await a.voice('Show setup alerts'),/two setup alerts/);assert.deepEqual(a.asked,['Show setup alerts']);
});
test('switching off early transcription remains available during a number repair',async t=>{
 const {a}=await repairCall(t);await a.voice('Enable early transcription');await a.voice('Explain setup alert [noise]');
 assert.match(await a.voice('Disable early transcription'),/end of each phrase/);
 assert.deepEqual(a.asked,[]);
});
for(const [raw,id] of [['won',1],['too',2],['to',2],['tree',3],['fore',4],['for',4],['ate',8]])test('read back ambiguous alert sound '+raw+' before lookup',async t=>{
 const {a}=await repairCall(t);
 assert.match(await a.voice('Why did alert '+raw+' fire?'),new RegExp('explain setup alert '+({1:'one',2:'two',3:'three',4:'four',8:'eight'})[id]+'\\b'));
 assert.deepEqual(a.asked,[]);await a.voice('Yes.');assert.deepEqual(a.asked,['explain setup alert '+id]);
});
test('multiple uncertain numbers share one readback with targeted edits',async t=>{
 const {a,p}=await repairCall(t);
 assert.match(await a.voice('Compare alerts won and too over tree candles.'),/one and two over three/);
 assert.match(await a.voice('First alert is three.'),/three and two over three/);
 assert.match(await a.voice('Second one to one.'),/three and one over three/);
 assert.match(await a.voice('Two candles.'),/three and one over two/);
 assert.match(await a.voice('First alert is two.'),/two and one over two/);
 assert.deepEqual(a.asked,[]);assert.match(await a.voice('Correct.'),/2 of 2 measured over 2/);
 assert.deepEqual(a.asked,['compare alerts 2 and 1 over 2 candles']);assert.equal(p.layers.length,0);
});
test('a negative reply withdraws the guess until the user replaces it',async t=>{
 const {a}=await repairCall(t);await a.voice('Explain alert fore.');
 assert.match(await a.voice('No'),/Which alert/);assert.match(await a.voice('Yes'),/corrected number/);
 assert.match(await a.voice('I meant two'),/explain setup alert two/);
 assert.deepEqual(a.asked,[]);assert.match(await a.voice("That's right"),/touched supply/);
});
test('duplicate numbers cannot pass confirmation and can be repaired in place',async t=>{
 const {a}=await repairCall(t);
 assert.match(await a.voice('Compare alerts too and two over two candles'),/twice/);
 assert.match(await a.voice('yes'),/twice/);assert.deepEqual(a.asked,[]);
 await a.voice('first alert one');await a.voice('yes');assert.deepEqual(a.asked,['compare alerts 1 and 2 over 2 candles']);
});
test('keep a genuine preposition and disambiguate the following count',async t=>{
 const {a}=await repairCall(t);assert.match(await a.voice('Compare my demand setup alerts for too bars'),/demand setup alerts over two/);
 await a.voice('window five');await a.voice('yes');assert.deepEqual(a.asked,['compare demand setup alerts over 5 candles']);
});
test('unambiguous numbers bypass the confirmation turn',async t=>{
 const {a}=await repairCall(t);assert.match(await a.voice('Compare alerts one and two for three candles'),/2 of 2 measured/);
 assert.equal(a.asked.length,1);
});
test('side and question type survive a numeric correction',async t=>{
 const {a}=await repairCall(t);assert.match(await a.voice('Is supply setup alert won still valid?'),/check supply setup alert one/);
 await a.voice('No, I meant two');assert.match(await a.voice('yes'),/No closing break/);
 assert.deepEqual(a.asked,['check supply setup alert 2']);
});
test('answer to a missing number may be confirmed if recognition hears a homophone',async t=>{
 const {a}=await repairCall(t);await a.voice('Why did alert [unclear] fire?');
 assert.match(await a.voice('Too'),/Should I explain setup alert two/);
 assert.deepEqual(a.asked,[]);assert.match(await a.voice('yes'),/touched supply/);
});
test('a new number overrides the suggestion in an explicit gap',async t=>{
 const {a}=await repairCall(t);await a.voice('Explain setup alert [unclear]');await a.voice('Too');
 assert.match(await a.voice('Number one'),/touched demand/);assert.deepEqual(a.asked,['explain setup alert one']);
});
test('confirmation cannot include extra actions or choose a duplicate by accident',async t=>{
 const {a,p}=await repairCall(t);await a.voice('Compare alerts won and too');
 for(const q of ['Yes and approve drawing','Approve drawing','2','three or four','second 1 and buy','101 candles'])await a.voice(q);
 assert.deepEqual(a.asked,[]);assert.equal(p.layers.length,0);
 await a.voice('Yes');assert.deepEqual(a.asked,['compare alerts 1 and 2 over 5 candles']);
});
test('change of pane while confirming leaves no action to submit',async t=>{
 const {a,p}=await repairCall(t);await a.voice('Explain alert tree');
 a.scheduled.get(260)?.();a.spoken.length=0;a.speak();p.state.activeChart=2;a.requests.at(-1).finish('yes');await a.flush();
 assert.match(a.spoken.join(' '),/chart changed/);assert.deepEqual(a.asked,[]);
});
test('numeric edits never renew the original confirmation deadline',async t=>{
 let now=10;const {a}=await repairCall(t,{setup:w=>{w.Date=class extends Date{static now(){return now;}}}});
 await a.voice('Why did alert ate fire?');now+=29000;await a.voice('Alert two');
 a.scheduled.get(260)?.();a.spoken.length=0;a.speak();now+=1000;a.requests.at(-1).finish('Yes');await a.flush();
 assert.match(a.spoken.join(' '),/expired/);assert.deepEqual(a.asked,[]);
});
test('undo restores only the most recent correction and requires confirmation',async t=>{
 const {a}=await repairCall(t);await a.voice('Compare alerts won and too over tree candles');
 await a.voice('Two candles');await a.voice('Second alert four');
 assert.match(await a.voice('Undo that'),/one and two over two/);
 assert.match(await a.voice('Undo that'),/no earlier correction/);assert.deepEqual(a.asked,[]);
 await a.voice('yes');assert.deepEqual(a.asked,['compare alerts 1 and 2 over 2 candles']);
});
test('undo never revives a rejected proposal as eligible for yes',async t=>{
 const {a}=await repairCall(t);await a.voice('Explain alert fore');await a.voice('No');await a.voice('Two');
 assert.match(await a.voice('Undo my correction'),/Which alert number/);
 assert.match(await a.voice('Yes'),/corrected number/);assert.deepEqual(a.asked,[]);
});
const misheard='Compare alerts won and too over tree candles.';
async function teachNumber(a,question=misheard,edit='Actually, five candles.'){
 const prompt=await a.voice(question);
 await a.voice(edit);await a.voice('Yes.');
 return prompt;
}
test('only two explicit confirmed corrections change the next readback',async t=>{
 const {a}=await repairCall(t);
 assert.match(await teachNumber(a),/one and two over three/);
 assert.match(await a.voice('Review alert number corrections'),/5 candles confirmed once/);
 assert.match(await teachNumber(a),/one and two over three/);
 assert.match(await a.voice(misheard),/one and two over five.*earlier corrections/);
 assert.match(await a.voice('Why did you suggest that?'),/tree.*5 twice.*candle counts/);
 assert.equal(a.asked.length,2);await a.voice('yes');
 assert.equal(a.asked.at(-1),'compare alerts 1 and 2 over 5 candles');
});
test('an alert number and a candle count can have different corrections for the same word',async t=>{
 const {a}=await repairCall(t);
 for(let i=0;i<2;i++){
  await a.voice('Compare alerts tree and two over tree candles');await a.voice('First alert one');
  await a.voice('Five candles');await a.voice('yes');
 }
 assert.match(await a.voice('Compare alerts tree and two over tree candles'),/one and two over five/);
 await a.voice('Never mind');assert.match(await a.voice('Why did alert tree fire?'),/setup alert one/);
});
test('alert corrections can transfer from the second number to a standalone lookup on that chart',async t=>{
 const {a}=await repairCall(t);
 for(let i=0;i<2;i++)await teachNumber(a,'Compare alerts one and fore','second alert two');
 assert.match(await a.voice('Check alert fore'),/check setup alert two.*earlier corrections/);
 assert.match(await a.voice('Why?'),/fore.*2 twice.*alert numbers/);
 assert.equal(a.asked.length,2);
});
test('explicit clear numeric requests are never rewritten',async t=>{
 const {a}=await repairCall(t);await teachNumber(a);await teachNumber(a);
 assert.match(await a.voice('Compare setup alerts over three candles'),/2 of 2 measured over 3/);
 assert.equal(a.asked.at(-1),'Compare setup alerts over three candles');
});
test('new opposing evidence immediately retires the old suggestion',async t=>{
 const {a}=await repairCall(t);await teachNumber(a);await teachNumber(a);
 await teachNumber(a,misheard,'six candles');
 assert.match(await a.voice('Review alert number corrections'),/6 candles confirmed once/);
 assert.match(await teachNumber(a,misheard,'six candles'),/over three/);
 assert.match(await a.voice(misheard),/over six/);
});
test('return to original pronunciation removes a correction',async t=>{
 const {a}=await repairCall(t);await teachNumber(a);await teachNumber(a);
 await teachNumber(a,misheard,'three candles');
 assert.match(await a.voice('Review alert number corrections'),/No alert number corrections/);
});
test('reject, undo, ambiguous replacements and unchanged readbacks do not count as learning',async t=>{
 const {a}=await repairCall(t);
 await a.voice(misheard);await a.voice('Five candles');await a.voice('Never mind');
 await a.voice(misheard);await a.voice('Five candles');await a.voice('Undo that');await a.voice('Yes');
 await teachNumber(a,misheard,'fore candles');await a.voice(misheard);await a.voice('Yes');
 assert.match(await a.voice('Review alert number corrections'),/No alert number corrections/);
});
for(const field of ['frame','market','activeChart','layout'])test('correction scope follows '+field,async t=>{
 const {a,p}=await repairCall(t);await teachNumber(a);await teachNumber(a);
 const original=p.state[field];p.state[field]=field==='frame'?'4h':field==='market'?'xag':2;
 assert.match(await a.voice(misheard),/over three/);await a.voice('Never mind');p.state[field]=original;
 assert.match(await a.voice(misheard),/over five/);
});
test('forget clears the pending learned suggestion and leaves future learning available',async t=>{
 const {a}=await repairCall(t);await teachNumber(a);await teachNumber(a);await a.voice(misheard);
 assert.match(await a.voice('Forget alert number corrections'),/cleared/);
 assert.match(await teachNumber(a),/over three/);assert.match(await a.voice('Review alert number corrections'),/confirmed once/);
});
test('stop and restart learning within Talk',async t=>{
 const {a}=await repairCall(t);await teachNumber(a);
 assert.match(await a.voice('Stop learning alert numbers'),/stopped learning/);
 await teachNumber(a);await teachNumber(a);
 assert.match(await a.voice('Review alert number corrections'),/learning is off/);
 assert.match(await a.voice('Start learning alert numbers'),/during this call/);
 assert.match(await teachNumber(a),/over three/);assert.match(await a.voice('Review alert number corrections'),/confirmed once/);
});
test('ending the call discards number history',async t=>{
 const {a}=await repairCall(t);await teachNumber(a);await teachNumber(a);a.live.end();await a.start();
 assert.match(await a.voice('Review alert number corrections'),/No alert number corrections/);
 assert.match(await a.voice(misheard),/over three/);
});
test('a single word can be forgotten for candle counts without changing alert numbers',async t=>{
 const {a}=await repairCall(t);
 for(let i=0;i<2;i++){
  await teachNumber(a);await teachNumber(a,'Explain alert tree','two');
 }
 assert.match(await a.voice('Forget candle count correction for tree'),/cleared.*candle count/);
 assert.match(await a.voice(misheard),/over three/);await a.voice('Never mind');
 assert.match(await a.voice('Explain alert tree'),/setup alert two/);
 assert.match(await a.voice('Forget alert number correction for tree'),/cleared.*alert number/);
 assert.match(await a.voice('Explain alert tree'),/setup alert three/);
});
test('the same sound for two different alert IDs cannot establish a correction',async t=>{
 const {a}=await repairCall(t);
 for(let i=0;i<2;i++)await teachNumber(a,'Compare alerts too and too','first alert one');
 assert.match(await a.voice('Review alert number corrections'),/No alert number corrections/);
});
function alertStore(raw='[]'){
 let writes=0;
 const memory=value=>{
  if(value!==undefined){raw=value??'[]';writes++;}
  return raw;
 };
 memory.writes=()=>writes;return memory;
}
const saveCount='Save candle count correction for tree for future calls';
const reviewSaved='Review saved alert number corrections';
const forgetSaved='Forget saved candle count correction for tree';
const panelKey=JSON.stringify(['xau','1h',1,1]);
const savedRow=(at=Date.now())=>[panelKey,'tree',true,5,at];
test('explicit save requires two confirmed corrections and keeps only the selected mapping',async t=>{
 const mem=alertStore(),{a}=await repairCall(t,{alertMemory:mem});
 await teachNumber(a);assert.match(await a.voice(saveCount),/twice/);assert.equal(mem.writes(),0);
 await teachNumber(a);assert.equal(mem.writes(),0);
 assert.match(await a.voice(saveCount),/Saved.*5 candles.*30 days/);
 const stored=JSON.parse(mem());assert.equal(stored.length,1);assert.deepEqual(stored[0].slice(0,4),savedRow().slice(0,4));
 assert.equal(stored[0].length,5);
 assert.match(await a.voice(reviewSaved),/5 candles.*30 days/);
});
test('a fresh call uses the saved number only after readback and confirmation',async t=>{
 const mem=alertStore(),first=await repairCall(t,{alertMemory:mem});
 await teachNumber(first.a);await teachNumber(first.a);await first.a.voice(saveCount);first.a.live.end();
 const {a}=await repairCall(t,{alertMemory:mem});assert.match(await a.voice(misheard),/over five.*saved correction/);
 assert.match(await a.voice('Why?'),/saved.*5 for candle counts/);assert.deepEqual(a.asked,[]);
 await a.voice('Yes');assert.deepEqual(a.asked,['compare alerts 1 and 2 over 5 candles']);
 assert.equal(mem.writes(),1);
});
test('device role separation and selective deletion',async t=>{
 const mem=alertStore(),{a}=await repairCall(t,{alertMemory:mem});
 for(let i=0;i<2;i++){await teachNumber(a);await teachNumber(a,'Explain alert tree','two');}
 await a.voice(saveCount);assert.match(await a.voice('Save alert number correction for tree for future calls'),/Saved.*2 for alert numbers/);
 assert.match(await a.voice(forgetSaved),/removed/);assert.equal(JSON.parse(mem()).length,1);
 const other=await repairCall(t,{alertMemory:mem});assert.match(await other.a.voice(misheard),/over three/);
 await other.a.voice('Never mind');assert.match(await other.a.voice('Explain alert tree'),/alert two.*saved/);
});
for(const field of ['market','frame','layout','activeChart'])test('saved alerts stay isolated by '+field,async t=>{
 const mem=alertStore(JSON.stringify([savedRow()])),{a,p}=await repairCall(t,{alertMemory:mem});
 p.state[field]=field==='frame'?'4h':field==='market'?'xag':2;
 assert.match(await a.voice(reviewSaved),/No saved/);assert.match(await a.voice(misheard),/over three/);
 assert.equal(mem.writes(),0);
});
test('expired corrections are removed after 30 days even when they have been read',async t=>{
 let time=Date.now();const mem=alertStore(JSON.stringify([savedRow(time)]));
 const {a}=await repairCall(t,{alertMemory:mem,setup:w=>{w.Date=class extends Date{static now(){return time;}}}});
 time+=29*86400000;assert.match(await a.voice(reviewSaved),/1 day left/);assert.equal(mem.writes(),0);
 time+=86400000;assert.match(await a.voice(reviewSaved),/No saved/);assert.equal(mem(),'[]');
});
for(const mode of ['deleted','modified','unavailable','expired'])test('recheck a '+mode+' suggestion before answering',async t=>{
 let time=Date.now();const row=savedRow(time-30*86400000+10000),mem=alertStore(JSON.stringify([row]));
 const {a}=await repairCall(t,{alertMemory:mem,setup:w=>{w.Date=class extends Date{static now(){return time;}}}});
 assert.match(await a.voice(misheard),/saved correction/);
 if(mode==='deleted')mem(null);
 if(mode==='modified'){row[3]=6;mem(JSON.stringify([row]));}
 if(mode==='unavailable')mem('bad');
 if(mode==='expired')time+=10001;
 assert.match(await a.voice('yes'),/changed or expired/);assert.deepEqual(a.asked,[]);
});
test('a fresh correction overrides a saved suggestion for this call without rewriting the device',async t=>{
 const mem=alertStore(JSON.stringify([savedRow()])),{a}=await repairCall(t,{alertMemory:mem});
 await teachNumber(a,misheard,'seven candles');assert.match(await a.voice(misheard),/over three/);
 await a.voice('Never mind');await teachNumber(a,misheard,'seven candles');
 assert.match(await a.voice(misheard),/over seven/);assert.equal(mem.writes(),0);
 assert.match(await a.voice(saveCount),/7 candles/);assert.equal(JSON.parse(mem())[0][3],7);
});
test('stopping call learning leaves saved data untouched and suppresses suggestions',async t=>{
 const mem=alertStore(JSON.stringify([savedRow()])),{a}=await repairCall(t,{alertMemory:mem});
 await a.voice('Stop learning alert numbers');assert.match(await a.voice(misheard),/over three/);
 await a.voice('Never mind');await a.voice('Start learning alert numbers');assert.match(await a.voice(misheard),/over five/);
 assert.equal(mem.writes(),0);
});
test('corrupt, duplicate and unsupported stored rows are rejected without replacement',async t=>{
 const row=savedRow();
 for(const raw of ['broken',JSON.stringify([row,row]),JSON.stringify([[panelKey,'tree',true,101,Date.now()]]),
  JSON.stringify([savedRow(Date.now()+86400000)]),JSON.stringify([['{}','tree',true,5,Date.now()]])]){
  const mem=alertStore(raw),{a}=await repairCall(t,{alertMemory:mem});
  assert.match(await a.voice(reviewSaved),/verify/);assert.match(await a.voice(misheard),/over three/);
  assert.equal(mem(),raw);assert.match(await a.voice('Forget all saved alert number corrections'),/removed all/);
  assert.equal(mem(),'[]');
 }
});
test('save failure and concurrent changes never claim a verified write',async t=>{
 for(const scenario of ['denied','race','readonly']){
  let saving=false,reads=0,writes=0;
  const mem=v=>{if(!saving)return '[]';if(v!==undefined)writes++;
   if(scenario==='denied')throw Error('denied');
   return scenario==='race'&&++reads>1?JSON.stringify([savedRow()]):'[]';};
  const {a}=await repairCall(t,{alertMemory:mem});await teachNumber(a);await teachNumber(a);saving=true;
  assert.match(await a.voice(saveCount),/verify/);if(scenario!=='readonly')assert.equal(writes,0);
 }
});
test('a switch during the save transcript leaves storage untouched',async t=>{
 const mem=alertStore(),{a,p}=await repairCall(t,{alertMemory:mem});await teachNumber(a);await teachNumber(a);
 a.scheduled.get(260)?.();a.spoken.length=0;a.speak();p.state.frame='4h';a.requests.at(-1).finish(saveCount);await a.flush();
 assert.equal(mem.writes(),0);assert.match(a.spoken.join(' '),/same ready chart/);
});
test('a full device store never evicts another chart but permits replacement',async t=>{
 const rows=Array.from({length:32},(_,i)=>[JSON.stringify(['chart'+i,'1h',1,1]),'tree',true,6,Date.now()]);
 const mem=alertStore(JSON.stringify(rows)),{a}=await repairCall(t,{alertMemory:mem});await teachNumber(a);await teachNumber(a);
 assert.match(await a.voice(saveCount),/32 saved/);assert.equal(mem.writes(),0);
 rows[0]=[panelKey,'tree',true,7,Date.now()];mem(JSON.stringify(rows));
 assert.match(await a.voice(saveCount),/Saved.*5 candles/);
 const updated=JSON.parse(mem());assert.equal(updated.length,32);assert.equal(updated[0][3],5);assert.deepEqual(updated.slice(1),rows.slice(1));
});
async function readyOffer(t,options={}){
 const mem=alertStore(),{a,p}=await repairCall(t,{alertMemory:mem,...options});
 const teach=async()=>{
  await a.voice(misheard);await a.voice('Actually, five candles');return a.voice('Yes');
 };
 const first=await teach(),second=await teach();
 return {a,p,mem,first,second,teach};
}
test('offer follows the second confirmed answer, only once, with no automatic writes',async t=>{
 const {mem,first,second,teach}=await readyOffer(t);
 assert.doesNotMatch(first,/save/i);assert.match(second,/measured.*confirmed this twice.*tree.*5 candles.*30 days.*future calls/i);
 assert.doesNotMatch(await teach(),/confirmed this twice/);assert.equal(mem.writes(),0);
});
test('review and yes cannot substitute for a save request',async t=>{
 const {a,mem}=await readyOffer(t);
 for(const q of ['What would you save?','Yes.'])assert.match(await a.voice(q),/tree.*5 candles.*30 days.*save that/i);
 assert.equal(mem.writes(),0);assert.match(await a.voice('Save that for future calls'),/Saved.*tree.*5 candles/);
 assert.equal(mem.writes(),1);assert.equal(JSON.parse(mem())[0][3],5);
 assert.match(await a.voice('Save that for future calls'),/no current offer/);assert.equal(mem.writes(),1);
});
test('declining leaves the call correction available for a requested review',async t=>{
 const {a,mem}=await readyOffer(t);assert.match(await a.voice('Just this call'),/didn.t save/);
 assert.match(await a.voice('Save that for future calls'),/no current offer/);
 assert.match(await a.voice('Which alert corrections can I save?'),/tree.*5 candles/);
 assert.match(await a.voice('Remember that for future calls'),/Saved/);assert.equal(mem.writes(),1);
});
async function multipleOffer(t,three=false){
 const mem=alertStore(),{a}=await repairCall(t,{alertMemory:mem});
 let response;
 for(let i=0;i<2;i++){
  await a.voice('Compare alerts fore and ate over tree candles.');
  await a.voice('First alert one');await a.voice('Second alert two');
  if(three)await a.voice('five candles');
  response=await a.voice('Yes');
 }
 return {mem,a,response};
}
test('two corrections require a selection and support the second one',async t=>{
 const {mem,a,response}=await multipleOffer(t);assert.match(response,/fore.*1.*ate.*2.*save both/);
 assert.match(await a.voice('Save that for future calls'),/which one/);assert.equal(mem.writes(),0);
 assert.match(await a.voice('Save the second one for future calls'),/Saved.*ate/);
 assert.deepEqual(JSON.parse(mem()).map(row=>row.slice(1,4)),[['ate',false,2]]);
});
test('save both writes one verified snapshot and omits saved entries from review',async t=>{
 const {mem,a}=await multipleOffer(t);assert.match(await a.voice('Save both for future calls'),/Saved.*fore.*ate/);
 assert.equal(mem.writes(),1);assert.equal(JSON.parse(mem()).length,2);
 assert.match(await a.voice('Which alert corrections can I save?'),/no verified unsaved/);
});
test('three selected corrections can be stored together',async t=>{
 const {mem,a,response}=await multipleOffer(t,true);
 assert.match(response,/save all three/);assert.match(await a.voice('Save all three for future calls'),/Saved.*five candles/);
 assert.equal(mem.writes(),1);assert.equal(JSON.parse(mem()).length,3);
});
for(const event of ['pane','expiry','rollback','topic','device change'])test('offer rechecks '+event,async t=>{
 let now=100000;
 const {mem,a,p}=await readyOffer(t,{setup:w=>{w.Date=class extends Date{static now(){return now;}}}});
 if(event==='pane')p.state.activeChart++;
 if(event==='expiry')now+=30000;
 if(event==='rollback')now--;
 if(event==='topic')await a.voice('Show setup alerts');
 if(event==='device change')mem(JSON.stringify([savedRow(now)]));
 const before=mem.writes();assert.match(await a.voice('Save that for future calls'),/expired|changed|no current offer/);
 assert.equal(mem.writes(),before);
});
test('silent suggestions do not stop learning or explicit review',async t=>{
 const mem=alertStore(),{a}=await repairCall(t,{alertMemory:mem});
 await teachNumber(a);assert.match(await a.voice('Stop suggesting alert saves'),/won.t suggest/);
 await a.voice(misheard);await a.voice('five candles');assert.doesNotMatch(await a.voice('Yes'),/confirmed this twice/);
 assert.match(await a.voice('Which alert corrections can I save?'),/tree.*5 candles/);
 assert.match(await a.voice('Start suggesting alert saves'),/suggest saving/);
 assert.equal(mem.writes(),0);
});
test('saved replacement offer states the previous value and preserves it until requested',async t=>{
 const mem=alertStore(JSON.stringify([[panelKey,'tree',true,7,Date.now()]]));
 const {second,a}=await readyOffer(t,{alertMemory:mem});assert.match(second,/5 candles instead of 7/);
 assert.equal(JSON.parse(mem())[0][3],7);await a.voice('Save that for future calls');
 assert.equal(JSON.parse(mem())[0][3],5);
});
test('no automatic offer without storage or without a successful answer',async t=>{
 const offline=await readyOffer(t,{alertMemory:()=>null});
 assert.doesNotMatch(offline.second,/save that/);
 const failed=await readyOffer(t,{receipt:async()=>({ok:false,text:'Lost the chart.'})});
 assert.doesNotMatch(failed.second,/save that/);
});
test('an unclear new request retires the previous save offer',async t=>{
 const {a,mem}=await readyOffer(t);await a.voice('Mark alert [unclear]');
 assert.match(await a.voice('Save that for future calls'),/no current offer/);assert.equal(mem.writes(),0);
});
test('the offer fits the remaining device capacity',async t=>{
 const rows=Array.from({length:31},(_,i)=>[JSON.stringify(['chart'+i,'1h',1,1]),'tree',true,6,Date.now()]);
 const mem=alertStore(JSON.stringify(rows)),{a}=await repairCall(t,{alertMemory:mem});
 for(let i=0;i<2;i++){
  await a.voice('Compare alerts fore and ate over tree candles.');
  await a.voice('First alert one');await a.voice('Second alert two');
  const r=await a.voice('Yes');if(i===1){assert.match(r,/save that for future calls/);assert.doesNotMatch(r,/save both/);}
 }
 await a.voice('Save that for future calls');assert.equal(JSON.parse(mem()).length,32);
});
