import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

test('A conversational lead-in waits for the next audio segment and submits one thought',async()=>{
 const p=await talk35();
 await p.voice('Um, I was wondering');
 assert.deepEqual(p.asked,[]);
 assert.ok(p.scheduled.has(2300));
 await p.voice('why does this level matter?');
 assert.equal(p.asked.length,1);
 assert.match(p.asked[0],/wondering why does this level matter/i);
 p.live.dispose();
});
test('A thinking pause times out without sending a fragment or swallowing the next question',async()=>{
 const p=await talk35();
 await p.voice('let me think');
 p.scheduled.get(2300)();
 await p.voice('What does that mean?');
 assert.deepEqual(p.asked,['What does that mean?']);
 p.live.dispose();
});
test('Hesitation and repeated words in a slow replay request do not rerun the task',async()=>{
 const heard=[],pace=[];
 const player={quiet(){},aloud(t,done){heard.push(t);done(true);return true},pace:n=>pace.push(n)};
 const p=await talk35(false,{player,ask:()=> 'The range is still open.'});
 await p.voice('Can you explain the range?');
 heard.length=0;
 await p.voice('Sorry, could you you say that a little more slow?');
 assert.deepEqual(pace,[-1]);
 assert.match(heard.join(' '),/range is still open/);
 assert.equal(p.asked.length,1);
 p.live.dispose();
});
const supportAnswer='Support held at the first test. Volume then increased. The next support is lower.';
test('Topic replay steps through only matching sentences without another assistant request',async t=>{
 const p=await talk35(false,{ask:()=>supportAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('How does this chart look?');
 const first=await p.voice('what did you say about support?');
 assert.match(first,/support held at the first test/i);
 assert.doesNotMatch(first,/volume|next support/i);
 const next=await p.voice('next mention');
 assert.match(next,/next support is lower/i);
 assert.doesNotMatch(next,/volume|first test/i);
 const previous=await p.voice('previous mention');
 assert.match(previous,/support held at the first test/i);
 assert.doesNotMatch(previous,/volume|next support/i);
 assert.equal(p.asked.length,1);
});
test('Topic replay handles missing topics locally and resets mention selection for a new answer',async t=>{
 const p=await talk35(false,{ask:question=>/momentum/i.test(question)?'Momentum is steady.':supportAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('How does this chart look?');
 const missing=await p.voice('what did you say about liquidity?');
 assert.ok(missing.trim());
 assert.doesNotMatch(missing,/support held|volume then|next support/i);
 assert.equal(p.asked.length,1);
 await p.voice('what did you say about support?');
 const fresh=await p.voice('How is momentum looking?');
 assert.match(fresh,/momentum is steady/i);
 const reset=await p.voice('next mention');
 assert.doesNotMatch(reset,/support held|next support/i);
 assert.equal(p.asked.length,2);
});
const averageAnswer='Resistance held. The EMA is rising. The SMA is flat.';
test('Voice topic clarification confirms a misheard resistance before replaying one sentence',async t=>{
 const p=await talk35(false,{ask:()=>averageAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('How does this chart look?');
 const question=await p.voice('what did you say about resist ants?');
 assert.match(question,/resistance/i);
 assert.doesNotMatch(question,/resistance held|EMA is rising|SMA is flat/i);
 const replay=await p.voice('yes');
 assert.match(replay,/resistance held/i);
 assert.doesNotMatch(replay,/EMA|SMA/i);
 assert.equal(p.asked.length,1);
});
test('Voice topic clarification offers both moving averages and replays the selected second mention locally',async t=>{
 const p=await talk35(false,{ask:()=>averageAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('How does this chart look?');
 const question=await p.voice('what did you say about moving average?');
 assert.match(question,/EMA.*SMA/i);
 assert.doesNotMatch(question,/is rising|is flat/i);
 const replay=await p.voice('the second one');
 assert.match(replay,/SMA is flat/i);
 assert.doesNotMatch(replay,/resistance held|EMA is rising/i);
 assert.equal(p.asked.length,1);
});
test('Voice topic clarification dismisses both choices without replaying or asking again',async t=>{
 const p=await talk35(false,{ask:()=>averageAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('How does this chart look?');
 const question=await p.voice('what did you say about moving average?');
 assert.match(question,/EMA.*SMA/i);
 const dismissed=await p.voice('neither');
 assert.doesNotMatch(dismissed,/resistance held|is rising|is flat/i);
 assert.equal(p.asked.length,1);
});
test('A vague yes cannot pick between indicators and spaced speech can resolve the choice',async t=>{
 const p=await talk35(false,{ask:()=>averageAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('Can we review this chart?');
 await p.voice('What did you say about moving average?');
 assert.match(await p.voice('yes please'),/EMA.*SMA/);
 assert.match(await p.voice('S M A'),/SMA is flat/);
 assert.equal(p.asked.length,1);
});
test('Late clarification cannot replay a previously offered topic',async t=>{
 let time=100;
 const p=await talk35(false,{ask:()=>averageAnswer,setup:w=>{w.Date=class extends Date{static now(){return time}}}});
 t.after(()=>p.live.dispose());
 await p.voice('Can we review this chart?');
 await p.voice('What did you say about resist ants?');
 time+=30000;
 assert.doesNotMatch(await p.voice('yes'),/resistance held/i);
 assert.equal(p.asked.length,1);
});
test('Spoken context follows a selected mention and stops at answer boundaries',async t=>{
 const p=await talk35(false,{ask:()=> 'Volume faded. Support held. Price paused. Support returned.'});
 t.after(()=>p.live.dispose());
 await p.voice('What changed?');
 assert.match(await p.voice('What did you say about support?'),/Support held/);
 assert.match(await p.voice('What did you say just before that?'),/Volume faded/);
 assert.match(await p.voice('What came before that?'),/started/);
 assert.match(await p.voice('What came after that?'),/Support held/);
 assert.match(await p.voice('Repeat the sentence after that'),/Price paused/);
 assert.match(await p.voice('next mention'),/Support returned/);
 assert.match(await p.voice('What came right after that?'),/end of my answer/);
 assert.equal(p.asked.length,1);
});
test('Context never crosses into a previous answer',async t=>{
 const p=await talk35(false,{ask:q=>q.includes('second')?'A new answer.':'First line. Support held.'});
 t.after(()=>p.live.dispose());
 await p.voice('First question?');
 await p.voice('What did you say about support?');
 await p.voice('A second question?');
 assert.doesNotMatch(await p.voice('What came before that?'),/First line|Support held/);
 assert.equal(p.asked.length,2);
});
const correctionAnswer='Resistance held. Support broke. The EMA was flat.';
test('Spoken topic correction replays only the corrected mention locally',async t=>{
 const p=await talk35(false,{ask:()=>correctionAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('Can we review this chart?');
 assert.match(await p.voice('what did you say about support?'),/support broke/i);
 const corrected=await p.voice('no, I meant resistance');
 assert.match(corrected,/resistance held/i);
 assert.doesNotMatch(corrected,/support broke|EMA was flat/i);
 assert.equal(p.asked.length,1);
});
test('Spelled topic corrections select the EMA sentence or report a local miss',async t=>{
 const p=await talk35(false,{ask:()=>correctionAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('Can we review this chart?');
 await p.voice('what did you say about liquidity?');
 const replay=await p.voice('I spell it E M A');
 assert.match(replay,/EMA was flat/i);
 assert.doesNotMatch(replay,/resistance held|support broke/i);
 await p.voice('what did you say about liquidity?');
 const missing=await p.voice('I spell it B O X');
 assert.ok(missing.trim());
 assert.doesNotMatch(missing,/resistance held|support broke|EMA was flat/i);
 assert.equal(p.asked.length,1);
});
test('Spoken topic corrections cannot replay an old answer after thirty seconds',async t=>{
 let time=100000;
 const p=await talk35(false,{ask:q=>/review this chart/i.test(q)?correctionAnswer:'New request received.',
  setup:w=>{w.Date=class extends Date{static now(){return time;}};}});
 t.after(()=>p.live.dispose());
 await p.voice('Can we review this chart?');
 assert.match(await p.voice('what did you say about support?'),/support broke/i);
 time+=30000;
 assert.doesNotMatch(await p.voice('I meant resistance'),/resistance held/i);
});
test('Ordinary corrections after unrelated conversation go to the assistant',async t=>{
 const p=await talk35(false,{ask:q=>/review this chart/i.test(q)?correctionAnswer:'New request received.'});
 t.after(()=>p.live.dispose());
 await p.voice('Can we review this chart?');
 await p.voice('what did you say about support?');
 await p.voice('Tell me about the weekly outlook.');
 await p.voice('I meant resistance');
 assert.equal(p.asked.length,3);
 assert.equal(p.asked.at(-1),'I meant resistance');
});
test('After Saturn asks for spelling, bare dictated letters complete the lookup',async t=>{
 const p=await talk35(false,{ask:()=>correctionAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('Can we review this chart?');
 assert.match(await p.voice('What did you say about liquidity?'),/spell/i);
 assert.match(await p.voice('E M A.'),/EMA was flat/i);
 assert.equal(p.asked.length,1);
});
test('After a missed topic, phonetic words, mixed initials and examples recover only the intended sentence',async t=>{
 const p=await talk35(false,{ask:()=>correctionAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('Can we review this chart?');
 for(const phrase of ['Echo, Mike, Alpha.', 'E as in Edward, M as in Mary, A as in apple.', 'E Mike Alfa']){
  assert.match(await p.voice('What did you say about liquidity?'),/spell/i);
  assert.match(await p.voice(phrase),/EMA was flat/i);
 }
 assert.equal(p.asked.length,1);
});
test('Conflicting or mixed spelling stays local until repaired, then normal conversation resumes',async t=>{
 const p=await talk35(false,{ask:()=>correctionAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('Can we review this chart?');
 await p.voice('What did you say about liquidity?');
 for(const phrase of ['E as in apple M A','Echo Mike Alpha then draw a box','Echo Mike unknown']){
  assert.match(await p.voice(phrase),/letters again/i);
 }
 assert.match(await p.voice('Echo Mike Alpha'),/EMA was flat/i);
 assert.equal(p.asked.length,1);
 await p.voice('What did you say about liquidity?');
 await p.voice('I want to understand alpha risk');
 assert.equal(p.asked.at(-1),'I want to understand alpha risk');
});
test('Spelling can span microphone pauses without submitting partial initials',async t=>{
 const p=await talk35(false,{ask:()=>correctionAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('Can we review this chart?');
 await p.voice('What did you say about liquidity?');
 await p.voice('Echo.');
 assert.ok(p.scheduled.has(1800));
 await p.voice('Mike.');
 assert.ok(p.scheduled.has(1800));
 assert.match(await p.voice('A.'),/EMA was flat/i);
 assert.equal(p.asked.length,1);
});
test('Silent spelling fragments reset only the letters and preserve the local retry',async t=>{
 const p=await talk35(false,{ask:()=>correctionAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('Can we review this chart?');
 await p.voice('What did you say about liquidity?');
 await p.voice('E M');
 assert.match(await p.voice(''),/whole word/i);
 assert.match(await p.voice('E M A'),/EMA was flat/i);
 assert.equal(p.asked.length,1);
});
test('Timeout and unrelated actions cannot execute partially dictated spelling',async t=>{
 const p=await talk35(false,{ask:()=>correctionAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('Can we review this chart?');
 await p.voice('What did you say about liquidity?');
 await p.voice('E');
 p.scheduled.get(1800)();
 await p.voice('E');
 assert.match(await p.voice('draw a box'),/whole word/i);
 assert.equal(p.asked.length,1);
});
test('Spelling teaches an unfamiliar pronunciation for repeated lookups within one answer',async t=>{
 const p=await talk35(false,{ask:()=> 'The EMA was flat. Support held. The EMA rose later.'});
 t.after(()=>p.live.dispose());
 await p.voice('Can we review the chart?');
 const lookup='What did you say about Emma?';
 assert.match(await p.voice(lookup),/spell/i);
 assert.match(await p.voice('Echo Mike Alpha'),/EMA was flat/i);
 await p.voice('What did you say about support?');
 assert.match(await p.voice(lookup),/EMA was flat/i);
 assert.match(await p.voice('Next mention'),/EMA rose later/i);
 assert.equal(p.asked.length,1);
 await p.voice('How does the next chart look?');
 assert.match(await p.voice(lookup),/spell/i);
 assert.equal(p.asked.length,2);
});
test('A conversational topic change never teaches a new pronunciation or rewrites a request',async t=>{
 const p=await talk35(false,{ask:()=>correctionAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('Can we review this chart?');
 const query='What did you say about Emma?';
 await p.voice(query);
 assert.match(await p.voice('I meant EMA'),/EMA was flat/i);
 assert.match(await p.voice(query),/spell/i);
 await p.voice('E M A');
 await p.voice('Can Emma see my chart?');
 assert.deepEqual(p.asked,['Can we review this chart?','Can Emma see my chart?']);
});
test('Symbol replay distinguishes markets with identical spoken names and retains chart studies',async t=>{
 const p=await talk35(false,{ask:()=> 'NQ rose. NAS100 paused. VWAP held. Average range was narrow. ATR 14 increased. NQ fell.'});
 t.after(()=>p.live.dispose());
 await p.voice('Can we review this chart?');
 assert.match(await p.voice('What did you say about NQ?'),/Nasdaq rose/i);
 assert.match(await p.voice('Next mention'),/Nasdaq fell/i);
 assert.match(await p.voice('What did you say about NAS100?'),/Nasdaq paused/i);
 assert.match(await p.voice('What did you say about VWAP?'),/vee wap held/i);
 assert.match(await p.voice('What did you say about ATR 14?'),/average range 14 increased/i);
 assert.match(await p.voice('What did you say about ATR?'),/average range 14 increased/i);
 assert.equal(p.asked.length,1);
});
test('Replay indexes sanitized currency symbols without exposing code, URLs or a previous answer',async t=>{
 let answer='EUR/USD rose. XAUUSD fell. https://example.com/DXY ' + '```VWAP hidden```';
 const p=await talk35(false,{ask:()=>answer});
 t.after(()=>p.live.dispose());
 await p.voice('What changed?');
 assert.match(await p.voice('What did you say about EURUSD?'),/euro dollar rose/i);
 assert.match(await p.voice('What did you say about XAU\/USD?'),/gold fell/i);
 for(const term of ['DXY','VWAP'])assert.match(await p.voice('What did you say about '+term+'?'),/spell/i);
 answer='Gold stayed flat.';
 await p.voice('What changed now?');
 assert.match(await p.voice('What did you say about XAUUSD?'),/spell/i);
 assert.equal(p.asked.length,2);
});
test('An installed neural pack takes priority over studio and switches named voices locally',async t=>{
 const storage=new Map([['aureum.pet.voice.natural.v1.pet','bm_george']]);
 const played=[];let selected=null;
 const player={quiet(){},wake(){},aloud(text,done){played.push([selected,text]);done(true);return true;},
  natural:{choose(id){selected=id;return true;},state:()=>({ready:true,selected}),load(){assert.fail('unexpected download')}}};
 const p=await talk35(false,{manual:true,player,setup:w=>w.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}});
 t.after(()=>p.live.dispose());
 p.live.offer({hear:true,say:true});
 await p.start();
 assert.equal(selected,'bm_george');
 const button=p.elements.find(e=>e.dataset?.action==='neuralPack');
 assert.equal(button.hidden,false);
 await p.voice('use Michael’s voice');
 assert.equal(played.at(-1)[0],'am_michael');
 await p.voice('switch to Heart voice');
 assert.equal(played.at(-1)[0],'af_heart');
 assert.equal(storage.get('aureum.pet.voice.natural.v1.pet'),'af_heart');
 assert.equal(p.asked.length,0);
 assert.equal(p.requests.length,2);
});
test('A stalled neural sentence switches the remaining reply once and the next turn retries the selected voice',async t=>{
 const native=[],neural=[];
 let stall=false,late;
 const player={quiet(){},wake(){},aloud(text,done,start){
  neural.push(text);
  if(stall){late=done;return true;}
  start?.();done(true);return true;
 },natural:{choose:()=>true,state:()=>({ready:true,selected:'bm_george'})}};
 const p=await talk35(false,{player,ask:()=>supportAnswer,setup(w){
  w.localStorage={getItem:k=>k==='aureum.pet.voice.natural.v1.pet'?'bm_george':null,setItem(){}};
  w.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
  w.speechSynthesis={getVoices:()=>[{localService:true,lang:'en-US',voiceURI:'fast'}],
   speak(u){native.push(u.text);u.onstart();u.onend();},cancel(){}};
 }});
 t.after(()=>p.live.dispose());
 await p.voice('Adapt voice startup');
 stall=true;neural.length=native.length=0;
 await p.voice('How does the chart look?');
 assert.equal(p.scheduled.has(2000),true);
 p.scheduled.get(2000)();
 late(true);
 assert.equal(neural.length,1);
 assert.equal(native.join(' '),supportAnswer);
 assert.equal(p.scheduled.has(2000),false);
 stall=false;
 await p.voice('Can you check again?');
 assert.equal(neural.slice(1).join(' '),supportAnswer);
 assert.equal(native.length,3);
 assert.equal(p.asked.length,2);
});
test('Missing transcript spans stop whole actions, including joined segments',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 for(const text of ['Draw [inaudible] on gold','Approve (unintelligible) drawing','Remove <unk> indicators','Mark [noise] demand']){
  assert.match(await p.voice(text),/whole request/i);
 }
 await p.voice('Can you');
 assert.match(await p.voice('add EMA [unclear] then draw a box'),/whole request/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Why is this moving?');
 assert.deepEqual(p.asked,['Why is this moving?']);
});
test('A missing replay topic needs only the missing word and cannot complete a chart command',async t=>{
 const p=await talk35(false,{ask:()=>supportAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('How does this chart look?');
 assert.match(await p.voice('What did you say about [inaudible]?'),/Which topic/i);
 assert.match(await p.voice('Support'),/Support held/i);
 assert.match(await p.voice('Next mention'),/next support/i);
 assert.match(await p.voice('Repeat the part about [unclear] then buy'),/whole request/i);
 assert.equal(p.asked.length,1);
});
test('A new answer clears an outstanding missing-topic prompt',async t=>{
 const p=await talk35(false,{ask:()=>supportAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('How does this chart look?');
 await p.voice('What did you say about [inaudible]?');
 p.live.reply('Support moved.');
 await p.voice('Support');
 assert.equal(p.asked.at(-1),'Support');
});
test('Withdrawing an unfinished chart request never submits the original or a replacement action',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Draw a box around the highs — scratch that.');
 await p.voice('Can you');
 assert.match(await p.voice('add EMA 20, scratch that, approve drawing'),/dropped/i);
 await p.voice('Show support, no wait, cancel that.');
 assert.deepEqual(p.asked,[]);
 await p.voice('What does scratch that mean?');
 assert.deepEqual(p.asked,['What does scratch that mean?']);
});
test('A withdrawn question can end with a local replay without submitting either part',async t=>{
 const p=await talk35(false,{ask:()=>supportAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('How does the chart look?');
 const replay=await p.voice('Draw a trend line, scratch that, what did you say about support?');
 assert.match(replay,/Support held/i);
 assert.match(await p.voice('Next mention'),/next support/i);
 assert.equal(p.asked.length,1);
});
test('A spoken retraction arriving before the previous transcript cancels it immediately',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 p.scheduled.get(260)?.();
 p.speak();p.speak();
 assert.equal(p.requests.length,2);
 p.requests[1].finish('Scratch that.');
 await p.flush();
 assert.equal(p.requests[0].signal.aborted,true);
 p.requests[0].finish('Draw a trend line');
 await p.flush();
 assert.deepEqual(p.asked,[]);
 await p.voice('Which chart is open?');
 assert.deepEqual(p.asked,['Which chart is open?']);
});
test('Did you say compares exact study periods without borrowing unrelated numbers',async t=>{
 const p=await talk35(false,{ask:()=> 'EMA 200 was flat. RSI 20 was lower. EMA 200 rose later.'});
 t.after(()=>p.live.dispose());
 await p.voice('What changed?');
 const result=await p.voice('Did you say EMA 20 or 200?');
 assert.match(result,/second one.*EMA 200 was flat/i);
 assert.doesNotMatch(result,/RSI/);
 assert.match(await p.voice('Next mention'),/EMA 200 rose later/i);
 assert.match(await p.voice('Did you say EMA 12 or 26?'),/either term/i);
 assert.equal(p.asked.length,1);
});
test('Competing terms replay both source sentences in order, with the cursor at the last one',async t=>{
 const p=await talk35(false,{ask:()=> 'Support held. Volume rose. Resistance broke. Support moved.'});
 t.after(()=>p.live.dispose());
 await p.voice('What changed?');
 const reply=await p.voice('Did you say resistance or support?');
 assert.match(reply,/both.*Support held.*Resistance broke/i);
 assert.doesNotMatch(reply,/Volume/);
 assert.match(await p.voice('Next mention'),/Support moved/i);
 assert.match(await p.voice('Did you say support or approve drawing?'),/two terms/i);
 assert.equal(p.asked.length,1);
});
test('Spoken indicator periods bind to their study across lookup, comparison and correction',async t=>{
 const p=await talk35(false,{ask:()=> 'EMA 150 rose. RSI 20 fell. EMA 21 held. ATR 14 changed.'});
 t.after(()=>p.live.dispose());
 await p.voice('What changed?');
 assert.match(await p.voice('What did you say about E M A one hundred and fifty?'),/EMA 150 rose/i);
 assert.match(await p.voice('No I meant EMA twenty-one'),/EMA 21 held/i);
 const compare=await p.voice('Did you say E M A twenty or one hundred and fifty?');
 assert.match(compare,/second one.*EMA 150 rose/i);
 assert.doesNotMatch(compare,/RSI/);
 assert.match(await p.voice('Did you say A T R fourteen or R S I twenty?'),/both.*RSI 20 fell.*average range 14/i);
 assert.match(await p.voice('Did you say EMA twenty or one fifty?'),/unsure/i);
 assert.equal(p.asked.length,1);
});
test('Period clarification retains only the known study and checks the corrected number locally',async t=>{
 const p=await talk35(false,{ask:()=> 'EMA 150 rose. RSI 20 fell. EMA 150 held later.'});
 t.after(()=>p.live.dispose());
 await p.voice('What changed?');
 assert.match(await p.voice('Did you say E M A twenty or one fifty?'),/second period/i);
 assert.match(await p.voice('one five zero'),/second period/i);
 assert.match(await p.voice('150 then approve drawing'),/second period/i);
 const check=await p.voice('I meant one hundred and fifty.');
 assert.match(check,/second one.*EMA 150 rose/i);
 assert.doesNotMatch(check,/RSI/);
 assert.match(await p.voice('Next mention'),/held later/i);
 assert.equal(p.asked.length,1);
});
test('Retrying an unclear period cannot extend the original deadline or swallow unrelated questions',async t=>{
 let time=5000;
 const p=await talk35(false,{ask:()=> 'EMA 150 rose.',setup:w=>{w.Date=class extends Date{static now(){return time;}};}});
 t.after(()=>p.live.dispose());
 await p.voice('What changed?');
 const query='Did you say EMA 20 or one fifty?';
 await p.voice(query);
 time+=25000;
 await p.voice('one five zero');
 time+=5000;
 assert.match(await p.voice('150'),/full comparison/i);
 await p.voice(query);
 await p.voice('Why does volume matter?');
 assert.deepEqual(p.asked,['What changed?','Why does volume matter?']);
});
async function interruptedExplanation(t,aside='What did you say about support?',canChange=true,answer=supportAnswer){
 const heard=[];
 const steps=[];
 let finish;
 const player={quiet(){},pace(step){steps.push(step);return canChange;},aloud(text,done){
  heard.push(text);
  if(!finish&&text==='Volume then increased.')finish=done;
  else done(true);
  return true;
 }};
 const p=await talk35(false,{player,ask:()=>answer});
 t.after(()=>p.live.dispose());
 heard.length=0;
 await p.voice('How does this chart look?');
 assert.equal(heard.length,2);
 heard.length=0;
 await p.voice(aside);
 if(aside==='What did you say about support?')assert.deepEqual(heard,['Support held at the first test.']);
 const delivered=heard.slice();
 finish(true);
 assert.deepEqual(heard,delivered);
 return {p,heard,steps};
}
test('Continuing after a detour restores the interrupted chunk before the unread tail',async t=>{
 const long=supportAnswer+' Momentum cooled. Resistance held. The close was higher.';
 const {p,heard}=await interruptedExplanation(t,'What did you say about support?',true,long);
 heard.length=0;
 await p.voice('Continue');
 assert.deepEqual(heard.slice(0,3),['Volume then increased.','The next support is lower.','Momentum cooled.']);
 assert.doesNotMatch(heard.join(' '),/Resistance/);
 heard.length=0;
 await p.voice('Go on');
 assert.deepEqual(heard,['Resistance held.','The close was higher.']);
 assert.equal(p.asked.length,1);
});
test('A temporary sentence selection cannot erase unread lines from a paused reply',async t=>{
 const long=supportAnswer+' Momentum cooled. Resistance held. The close was higher.';
 const {p,heard}=await interruptedExplanation(t,'Pause your answer',true,long);
 await p.voice('Read sentences one through two');
 assert.match(heard.join(' '),/Support held/);
 heard.length=0;
 await p.voice('Continue where you left off');
 assert.match(heard.join(' '),/^Volume then increased/);
 heard.length=0;
 await p.voice('Go on');
 assert.deepEqual(heard,['Resistance held.','The close was higher.']);
 assert.equal(p.asked.length,1);
});
test('An interrupted explanation can pause hands-free and then resume at the same sentence',async t=>{
 const {p,heard}=await interruptedExplanation(t,'Pause your answer');
 assert.deepEqual(heard,[]);
 assert.equal(p.elements.find(e=>e.dataset?.action==='continue').hidden,false);
 await p.voice('Continue where you left off');
 assert.deepEqual(heard,['Volume then increased.','The next support is lower.']);
 assert.equal(p.asked.length,1);
});
test('Mid-sentence speed changes keep the interrupted words and queued sentences even at a voice limit',async t=>{
 for(const [aside,step,can] of [['Slower',-1,true],['Speak faster',1,true],['Say that more slowly',-1,false]]){
  const {p,heard,steps}=await interruptedExplanation(t,aside,can);
  assert.deepEqual(steps,[step]);
  assert.equal(heard.length,can?2:3);
  assert.deepEqual(heard.slice(-2),['Volume then increased.','The next support is lower.']);
  assert.equal(p.asked.length,1);
 }
});
test('A spoken aside and a follow-up preserve the interrupted sentence and remainder exactly once',async t=>{
 const {p,heard}=await interruptedExplanation(t);
 await p.voice('Next mention');
 assert.match(heard.at(-1),/next support/i);
 heard.length=0;
 await p.voice('Continue where you left off');
 assert.deepEqual(heard,['Volume then increased.','The next support is lower.']);
 await p.voice('Back to your answer');
 assert.match(heard.at(-1),/no paused/i);
 assert.equal(p.asked.length,1);
});
test('Clearing replay history discards the original answer during a detour',async t=>{
 const {p,heard}=await interruptedExplanation(t);
 p.scheduled.get(260)?.();
 p.elements.find(e=>e.dataset?.action==='erase').onclick();
 heard.length=0;
 await p.voice('Resume your explanation');
 assert.match(heard.join(' '),/no paused/i);
 assert.doesNotMatch(heard.join(' '),/volume|support/i);
});
async function quietInterruption(t,waiting){
 const heard=[];
 let pending,stopped=0;
 const player={quiet(){if(pending)stopped++;},aloud(text,done){
  if(text===supportAnswer.split('.')[0]+'.'&&!pending){pending=done;return true;}
  heard.push(text);done(true);return true;
 },natural:{state:()=>({ready:true,selected:'bm_george'}),silentWait:()=>waiting}};
 const p=await talk35(false,{player,ask:()=>supportAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('How does this chart look?');
 assert.ok(pending);
 heard.length=0;
 for(let i=0;i<30;i++)p.feed(.001,30);
 for(let i=0;i<40;i++)p.feed([.006,.008,.007,.009][i%4],i%2?220:-240);
 for(let i=0;i<35;i++)p.feed(.001,30);
 return {p,heard,pending,stopped};
}
test('Soft speech can interrupt a silent neural wait and cancel late playback',async t=>{
 const {p,heard,pending,stopped}=await quietInterruption(t,true);
 assert.equal(p.requests.length,2);
 assert.ok(stopped>0);
 p.requests[1].finish('What did you say about volume?');
 await p.flush();
 pending(true);
 assert.deepEqual(heard,['Volume then increased.']);
 assert.equal(p.asked.length,1);
});
test('The same low microphone levels cannot interrupt scheduled playback',async t=>{
 const {p,heard,pending,stopped}=await quietInterruption(t,false);
 assert.equal(stopped,0);
 assert.equal(p.requests.length,1);
 pending(true);
 assert.deepEqual(heard,['Volume then increased.','The next support is lower.']);
});
test('Talk discards neural replay audio when replacing the answer, clearing history and leaving',async()=>{
 let cleared=0;
 const player={quiet(){},aloud(text,done){done(true);return true;},
  natural:{state:()=>({ready:true}),clearAudio(){cleared++;}}};
 const p=await talk35(false,{player,ask:()=>supportAnswer});
 const before=cleared;
 await p.voice('How does this chart look?');
 assert.equal(cleared,before+1);
 await p.voice('What did you say about support?');
 assert.equal(cleared,before+1);
 p.scheduled.get(260)?.();
 p.elements.find(e=>e.dataset?.action==='erase').onclick();
 assert.equal(cleared,before+2);
 p.live.dispose();
 assert.ok(cleared>before+2);
});
test('A contextual indicator explanation resolves spoken labels and keeps topic navigation intact',async t=>{
 const p=await talk35(false,{ask:()=> 'ATR 14 rose. The EMA was flat. ATR 14 fell later.'});
 t.after(()=>p.live.dispose());
 await p.voice('What changed?');
 await p.voice('What did you say about ATR?');
 assert.match(await p.voice('What does that stand for?'),/average true range/i);
 assert.match(await p.voice('Next mention'),/fell later/i);
 assert.equal(p.asked.length,1);
});
test('Two indicators prompt a choice instead of guessing the abbreviation',async t=>{
 const p=await talk35(false,{ask:()=> 'The EMA crossed VWAP.'});
 t.after(()=>p.live.dispose());
 await p.voice('What changed?');
 assert.match(await p.voice('What does that stand for?'),/EMA or VWAP/i);
 assert.match(await p.voice('The second one'),/volume weighted average price/i);
 await p.voice('What does that stand for?');
 assert.match(await p.voice('E M A'),/exponential moving average/i);
 assert.equal(p.asked.length,1);
});
test('An unknown reference asks for the abbreviation and ignores hidden code',async t=>{
 const p=await talk35(false,{ask:()=> 'Support held. ```EMA hidden```'});
 t.after(()=>p.live.dispose());
 await p.voice('What changed?');
 assert.match(await p.voice('What does that stand for?'),/which chart indicator/i);
 assert.match(await p.voice('R S I'),/relative strength index/i);
 assert.equal(p.asked.length,1);
});
test('Full study names and dictated periods form a reviewable voice draft with grouped undo',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 assert.match(await p.voice('Start voice setup for gold one hour then add exponential moving averages twenty and fifty then add R S I fourteen'),/3 additions queued/i);
 assert.match(await p.voice('Add simple moving averages one hundred and fifty, and two hundred'),/queued 2/i);
 assert.match(await p.voice('Read voice setup'),/ema 20.*ema 50.*rsi 14.*sma 150.*sma 200/i);
 await p.voice('Undo voice edit');
 const after=await p.voice('Read voice setup');
 assert.doesNotMatch(after,/sma/i);
 assert.match(after,/ema 20.*ema 50.*rsi 14/i);
 assert.deepEqual(p.asked,[]);
});
test('Ambiguous, duplicate and action-mixed spoken study groups leave no partial draft',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 for(const periods of ['twenty and fifty then approve drawing','twenty and one fifty','twenty and 20','ten and zero']){
  assert.match(await p.voice('Start voice setup for gold one hour then add exponential moving averages '+periods),/no draft started/i);
 }
 assert.deepEqual(p.asked,[]);
});
test('A missing period in the middle of a spoken setup preserves both surrounding studies',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 const q='Start voice setup for gold one hour then add exponential moving averages twenty and fifty then add R S I then add ATR 10';
 assert.match(await p.voice(q),/which period.*R S I/i);
 assert.match(await p.voice('one four'),/whole period/i);
 assert.match(await p.voice('fourteen'),/draft started.*ema 20.*ema 50.*rsi 14.*atr 10/i);
 assert.match(await p.voice('Read voice setup'),/ema 20.*ema 50.*rsi 14.*atr 10/i);
 assert.deepEqual(p.asked,[]);
});
test('A changed chart, duplicate, stale number or approval cannot finish a period clarification',async t=>{
 let frame='1h',time=4000;
 const p=await talk35(false,{chartState:()=>({ready:true,market:'gold',frame,indicators:[]}),setup:w=>{w.Date=class extends Date{static now(){return time;}};}});
 t.after(()=>p.live.dispose());
 const q='Start voice setup for current chart then add EMA 20 then add EMA';
 for(const reply of ['20','approve drawing','30','40']){
  assert.match(await p.voice(q),/which period/i);
  if(reply==='30')frame='4h';
  if(reply==='40')time+=30000;
  assert.match(await p.voice(reply),/no draft started/i);
 }
 assert.deepEqual(p.asked,[]);
});
test('Several missing study periods can be supplied out of order and reviewed as one edit',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 const q='Start voice setup for gold one hour then add EMA then add simple moving averages ten and fifty then add RSI then add ATR';
 assert.match(await p.voice(q),/which periods/i);
 assert.match(await p.voice('R S I fourteen'),/which periods.*E M A.*A T R/i);
 const result=await p.voice('ATR ten and EMA one hundred and fifty');
 assert.match(result,/draft started.*ema 150.*sma 10.*sma 50.*rsi 14.*atr 10/i);
 await p.voice('Undo voice edit');
 assert.doesNotMatch(await p.voice('Read voice setup'),/ema|rsi|atr|sma/i);
 assert.deepEqual(p.asked,[]);
});
test('Sequential missing periods retain the first deadline and reject unrelated or duplicate assignments',async t=>{
 let now=1000;
 const p=await talk35(false,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 t.after(()=>p.live.dispose());
 const q='Start voice setup for gold one hour then add EMA then add RSI';
 for(const invalid of ['RSI fourteen and RSI ten','EMA 20 and ATR 10','20, 14','EMA 20 then approve drawing']){
  assert.match(await p.voice(q),/which periods/i);
  assert.match(await p.voice(invalid),/no draft started/i);
 }
 await p.voice(q);now+=25000;
 assert.match(await p.voice('twenty'),/which period.*R S I/i);
 now+=5000;
 assert.match(await p.voice('fourteen'),/expired/i);
 assert.deepEqual(p.asked,[]);
});
test('An unfinished setup can be reviewed and compared with fresh chart data without guessing periods',async t=>{
 let studies=['EMA 20','RSI 14','ATR 10'];
 const p=await talk35(false,{chartState:()=>({ready:true,market:'gold',frame:'1h',indicators:studies})});
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for current chart then add EMA 20 then add RSI then add SMA');
 await p.voice('SMA fifty');
 assert.match(await p.voice('What do you have so far?'),/ema 20.*R S I needs a period.*sma 50/i);
 const visible=await p.voice('Which ones are already on screen?');
 assert.match(visible,/already on the chart.*ema 20.*missing periods.*rsi 14/i);
 assert.doesNotMatch(visible,/atr 10/i);
 studies=['RSI 21'];
 const changed=await p.voice('Which studies are already visible?');
 assert.match(changed,/no exact matches.*rsi 21/i);
 assert.doesNotMatch(changed,/rsi 14/i);
 assert.match(await p.voice('Seven'),/draft started.*ema 20.*rsi 7.*sma 50/i);
 assert.deepEqual(p.asked,[]);
});
test('Unavailable chart studies stay private and a side question does not extend the draft deadline',async t=>{
 let now=1000;
 const p=await talk35(false,{chartState:()=>({ready:true,market:'gold',frame:'1h',indicators:['private text']}),
  setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for current chart then add RSI');
 now+=26000;
 const reply=await p.voice('Which studies are already visible?');
 assert.match(reply,/can’t verify/i);
 assert.doesNotMatch(reply,/private text/i);
 now+=4000;
 assert.match(await p.voice('14'),/expired/i);
 assert.deepEqual(p.asked,[]);
});
test('Visible periods require a fresh inspection and unambiguous one-to-one matches',async t=>{
 let indicators=['RSI 14','ATR 10'];
 const p=await talk35(false,{chartState:()=>({ready:true,market:'gold',frame:'1h',indicators})});
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for current chart then add RSI then add EMA 20 then add ATR');
 assert.match(await p.voice('Use the visible periods'),/check the chart/i);
 await p.voice('Which studies are already visible?');
 indicators=['RSI 14','RSI 21','ATR 10'];
 assert.match(await p.voice('Use the visible periods'),/check the chart/i);
 await p.voice('Which studies are already visible?');
 assert.match(await p.voice('Use the visible periods'),/uniquely/i);
 indicators=['RSI 21','ATR 10'];
 await p.voice('Which studies are already visible?');
 assert.match(await p.voice('Use the visible periods'),/draft started.*rsi 21.*ema 20.*atr 10/i);
 assert.deepEqual(p.asked,[]);
});
test('Skipping exact overlaps retains the original order of missing studies and levels',async t=>{
 const p=await talk35(false,{chartState:()=>({ready:true,market:'gold',frame:'1h',indicators:['EMA 20','ATR 10','RSI 21']})});
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for current chart then add EMA 20 then add RSI then mark level 2500 then add ATR 10 then add SMA');
 await p.voice('Which studies are already visible?');
 assert.match(await p.voice('Skip visible studies'),/Skipped 2.*R S I.*S M A/i);
 await p.voice('Which studies are already visible?');
 assert.match(await p.voice('Use visible periods'),/copied rsi 21.*period.*S M A/i);
 const summary=await p.voice('Fifty');
 assert.match(summary,/draft started.*rsi 21.*level 2500.*sma 50/i);
 assert.doesNotMatch(summary,/ema 20|atr 10/i);
 assert.deepEqual(p.asked,[]);
});
test('Identical chart labels on another panel cannot reuse a check, and skipped periods stay excluded',async t=>{
 const state={ready:true,market:'gold',frame:'1h',indicators:['EMA 20','RSI 14'],layout:2,activeChart:1};
 const p=await talk35(false,{chartState:()=>state});
 t.after(()=>p.live.dispose());
 const initial='Start voice setup for current chart then add EMA 20 then add EMA then add RSI';
 await p.voice(initial);
 await p.voice('Which studies are already visible?');
 state.activeChart=2;
 assert.match(await p.voice('Skip visible studies'),/context changed/i);
 await p.voice(initial);
 await p.voice('Which studies are already visible?');
 assert.match(await p.voice('Skip visible studies'),/Skipped 1 matching study /i);
 assert.doesNotMatch(await p.voice('Which studies are already visible?'),/ema 20/i);
 state.layout=3;
 assert.match(await p.voice('Use visible periods'),/context changed/i);
 await p.voice(initial);
 await p.voice('Which studies are already visible?');
 await p.voice('Skip visible studies');
 await p.voice('Which studies are already visible?');
 assert.match(await p.voice('Use visible periods'),/copied rsi 14/i);
 const result=await p.voice('Fifty');
 assert.match(result,/draft started.*ema 50.*rsi 14/i);
 assert.doesNotMatch(result,/ema 20/i);
 assert.deepEqual(p.asked,[]);
});
test('A spoken correction changes a filled study without losing later missing periods',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for gold one hour then add EMA 20 then add RSI then add ATR');
 await p.voice('RSI fourteen');
 assert.match(await p.voice('No, I meant R S I twenty-one'),/changed rsi 14 to 21.*A T R/i);
 const result=await p.voice('Ten');
 assert.match(result,/draft started.*ema 20.*rsi 21.*atr 10/i);
 assert.doesNotMatch(result,/rsi 14/i);
 assert.deepEqual(p.asked,[]);
});
test('An ambiguous correction needs the original period and cannot duplicate a study or submit actions',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for gold one hour then add EMA 20 then add EMA 50 then add RSI');
 assert.match(await p.voice('I meant EMA thirty'),/which period/i);
 assert.match(await p.voice('Change EMA twenty to fifty'),/already in the setup/i);
 assert.match(await p.voice('Change EMA twenty to 30 then approve drawing'),/nothing changed/i);
 assert.match(await p.voice('Change EMA twenty to thirty'),/changed ema 20 to 30/i);
 assert.match(await p.voice('Fourteen'),/ema 30.*ema 50.*rsi 14/i);
 assert.deepEqual(p.asked,[]);
});
test('Skipping a visible study is revoked if that study disappears before completion',async t=>{
 const state={ready:true,market:'gold',frame:'1h',indicators:['EMA 20'],layout:1,activeChart:1};
 const p=await talk35(false,{chartState:()=>state});
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for current chart then add EMA 20 then add RSI');
 await p.voice('Which studies are already visible?');
 await p.voice('Skip visible studies');
 state.indicators=[];
 assert.match(await p.voice('14'),/no longer verified.*no draft started/i);
 assert.deepEqual(p.asked,[]);
});
test('Explicit and verified visible NAS100 requests reach preview with the correct target and studies',async t=>{
 for(const target of ['Nasdaq one hundred one hour','current chart']){
  const p=await talk35(false,{chartState:()=>({ready:true,market:'nas100',frame:'1h',indicators:[]})});
  t.after(()=>p.live.dispose());
  assert.match(await p.voice('Start voice setup for '+target+' then add EMA 20 then add RSI'),/which period/i);
  assert.match(await p.voice('14'),/draft started/i);
  await p.voice('Preview voice setup');
  assert.deepEqual(p.asked,['preview chart setup: show nas100 1h then add ema 20 then add rsi 14']);
 }
});
test('Tapping interrupt during the clarification discards the pending period',async t=>{
 const player={quiet(){},aloud(text,done){if(!/which period/i.test(text))done(true);return true;}};
 const p=await talk35(false,{player});
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for gold one hour then add RSI');
 await p.elements.find(e=>e.className==='ac-live-face').onclick();
 await p.voice('Fourteen');
 await p.voice('Preview voice setup');
 assert.equal(p.asked.some(q=>q.startsWith('preview chart setup:')),false);
 assert.equal(p.asked[0],'Fourteen');
});
test('Pack download requires a tap even when studio is offered',async t=>{
 let downloads=0;
 const player={quiet(){},aloud(v,done){done(true);return true;},natural:{
  state:()=>({ready:false,busy:false}),load:()=>downloads++}};
 const p=await talk35(false,{player});
 t.after(()=>p.live.dispose());
 p.live.offer({hear:true,say:true});
 const button=p.elements.find(e=>e.dataset?.action==='neuralPack');
 assert.equal(downloads,0);
 assert.equal(button.hidden,false);
 button.onclick();
 assert.equal(downloads,1);
});
test('Fan noise cannot turn a short sound into a request or swallow the next soft question',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 p.scheduled.get(260)?.();
 const feed=(levels,n)=>{for(let i=0;i<n;i++)p.feed(levels[i%levels.length],180);};
 feed([.001],30);
 feed([.006,.008,.007,.009],8);
 feed([.006],70);
 assert.equal(p.requests.length,0);
 feed([.001],30);
 feed([.006,.008,.007,.009],40);
 feed([.006],80);
 assert.equal(p.requests.length,1);
 p.requests[0].finish('Where is support?');
 await p.flush();
 assert.deepEqual(p.asked,['Where is support?']);
});
test('A quiet spoken phrase reaches transcription, while silence stays local',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 p.scheduled.get(260)?.();
 for(let i=0;i<40;i++)p.feed(.001,30);
 assert.equal(p.requests.length,0);
 for(let i=0;i<40;i++)p.feed([.006,.008,.007,.009][i%4],i%2?220:-240);
 for(let i=0;i<30;i++)p.feed(.001,30);
 assert.equal(p.requests.length,1);
 const bytes=Buffer.from(p.requests[0].audio,'base64');
 const pcm=new Int16Array(bytes.buffer,bytes.byteOffset+44,(bytes.length-44)/2);
 assert.equal(Math.min(...pcm),-960);
 assert.equal(Math.max(...pcm),880);
 p.requests[0].finish('Can you hear me?');
 await p.flush();
 assert.deepEqual(p.asked,['Can you hear me?']);
});
test('A stressed first word followed by softer syllables survives as one complete request',async t=>{
 for(const peak of [3000,20000]){
  const p=await talk35();
  t.after(()=>p.live.dispose());
  p.scheduled.get(260)?.();
  for(let i=0;i<40;i++)p.feed(.001,30);
  for(let i=0;i<5;i++)p.feed(.014,i===1?-peak:460);
  for(let i=0;i<50;i++)p.feed([.006,.008,.007,.005][i%4],200);
  assert.equal(p.requests.length,0);
  for(let i=0;i<34;i++)p.feed(.001,30);
  assert.equal(p.requests.length,1);
  const bytes=Buffer.from(p.requests[0].audio,'base64');
  const pcm=new Int16Array(bytes.buffer,bytes.byteOffset+44,(bytes.length-44)/2);
  assert.equal(Math.min(...pcm),peak===3000?-8192:-peak);
  assert.equal(pcm.filter(x=>x===(peak===3000?546:200)).length,50*340);
  p.requests[0].finish('Could you explain this chart?');
  await p.flush();
  assert.deepEqual(p.asked,['Could you explain this chart?']);
 }
});
test('X Charts can resolve a spoken current panel without an explicit ready flag',async t=>{
 const state={page:'X Charts',market:'nas100',frame:'1h',layout:2,activeChart:2,indicators:['ema','wma']};
 let loaded=true;
 const p=await talk35(false,{chartState:()=>({...state}),setup:w=>{
  w.AureumPageCompanion={study:()=>loaded?{key:'chart',get text(){throw Error('report must stay private')}}:null};
 }});
 t.after(()=>p.live.dispose());
 const start='Start voice setup for current chart then add EMA 20 then add RSI';
 assert.match(await p.voice(start),/which period/i);
 loaded=false;
 assert.match(await p.voice('14'),/no draft started/i);
 loaded=true;
 assert.match(await p.voice(start),/which period/i);
 assert.match(await p.voice('14'),/draft started/i);
 await p.voice('Preview voice setup');
 assert.deepEqual(p.asked,['preview chart setup: show nas100 1h then add ema 20 then add rsi 14']);
});
test('X Charts rejects unavailable, inconsistent or unverified panel evidence',async t=>{
 const state={page:'X Charts',market:'nas100',frame:'1h',layout:2,activeChart:1,indicators:[]};
 let calls=0,mode;
 const p=await talk35(false,{chartState:()=>state,setup:w=>{
  w.AureumPageCompanion={study(){
   calls++;
   if(mode==='switch')state.activeChart=2;
   if(mode==='error')throw Error('private contents');
   return mode==='unknown'?{key:'other'}:{key:'chart'};
  }};
 }});
 t.after(()=>p.live.dispose());
 const check=async()=>assert.doesNotMatch(await p.voice('Start voice setup for current chart then add RSI'),/which period|draft started|private contents/i);
 state.ready=false;await check();delete state.ready;
 state.activeChart=3;await check();state.activeChart=1;
 state.page='Markets';await check();state.page='X Charts';
 assert.equal(calls,0);
 for(mode of ['unknown','error','switch'])await check();
 assert.ok(calls>=3);
 assert.deepEqual(p.asked,[]);
});
async function legend35(){
 const state={page:'X Charts',market:'nas100',frame:'1h',layout:2,activeChart:2,indicators:['ema','rsi','rsi']};
 const rect=()=>[{}];
 const rows=['EMA 20','RSI 14','RSI 21'].map((text,i)=>({
  dataset:{ind:String(i)},off:i===2,text,
  classList:{contains:k=>k==='off'&&rows[i].off},
  querySelector:s=>s===':scope > span'?{textContent:rows[i].text,getClientRects:rect}:null
 }));
 const p=await talk35(false,{chartState:()=>state,setup:w=>{
  w.AureumPageCompanion={study:()=>({key:'chart'})};
  w.document.querySelector=s=>s==='#cp-grid:not([data-nolg]) > .cp-cell[data-i="1"]'?
   {getClientRects:rect,querySelectorAll:q=>q==='.cp-il > div[data-ind], .cp-ol > div[data-ind]'?[rows[0],rows[2],rows[1]]:[]}:null;
 }});
 return {p,state,rows};
}
test('Read only the active X Charts legend, skip a visible average and copy the visible oscillator period',async t=>{
 const {p}=await legend35();
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for current chart then add EMA 20 then add RSI then add ATR 10');
 const seen=await p.voice('Which studies are already visible?');
 assert.match(seen,/ema 20.*rsi 14/i);
 assert.doesNotMatch(seen,/21/);
 assert.match(await p.voice('Skip visible studies'),/Skipped 1/i);
 await p.voice('Which studies are already visible?');
 assert.match(await p.voice('Use visible periods'),/draft started/i);
 await p.voice('Preview voice setup');
 assert.deepEqual(p.asked,['preview chart setup: show nas100 1h then add rsi 14 then add atr 10']);
});
test('X Charts refuses changed, disguised, missing or duplicate legend evidence',async t=>{
 const {p,state,rows}=await legend35();
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for current chart then add EMA 20 then add RSI');
 const inspect=()=>p.voice('Which studies are already visible?');
 await inspect();
 rows[1].text='RSI 30';
 assert.match(await p.voice('Use visible periods'),/check the chart again/i);
 for(const text of ['RSI','EMA 20','RSI 14 private']){
  rows[1].text=text;
  assert.match(await inspect(),/can’t verify/i);
 }
 rows[1].text='RSI 14';
 state.indicators[1]='mine';
 assert.match(await inspect(),/can’t verify/i);
 state.indicators[1]='rsi';rows[2].dataset.ind='1';
 assert.match(await inspect(),/can’t verify/i);
 assert.deepEqual(p.asked,[]);
});
test('A malformed named period keeps the intended slot even out of order',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for gold one hour then add EMA then add ATR 10 then add RSI');
 for(const bad of ['RSI one four','R S I zero','RSI 1000','RSI 14.5','digits zero one','digits 1 4 0 0']){
  assert.match(await p.voice(bad),/whole period.*R S I/i,bad);
 }
 assert.match(await p.voice('digits one 4'),/which period.*E M A/i);
 assert.match(await p.voice('E M A digits two oh zero'),/draft started.*ema 200.*atr 10.*rsi 14/i);
 await p.voice('Preview voice setup');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 200 then add atr 10 then add rsi 14']);
});
test('Digit retries respect the initial deadline and reject embedded actions',async t=>{
 let time=100;
 const p=await talk35(false,{setup:w=>{w.Date=class extends Date{static now(){return time;}};}});
 t.after(()=>p.live.dispose());
 const start='Start voice setup for gold one hour then add EMA 20 then add RSI';
 await p.voice(start);
 time+=29000;
 assert.match(await p.voice('RSI one four'),/whole period/i);
 time+=1000;
 assert.match(await p.voice('digits one four'),/no draft started/i);
 await p.voice(start);
 assert.match(await p.voice('RSI digits one four then approve drawing'),/no draft started/i);
 assert.deepEqual(p.asked,[]);
});
test('A setup definition follows the pending period instead of an older answer and retains the timeframe',async t=>{
 const p=await talk35(false,{ask:()=> 'ATR measures volatility.'});
 t.after(()=>p.live.dispose());
 await p.voice('Explain volatility');
 await p.voice('Start voice setup for gold 15m then add EMA 20 then add RSI');
 assert.match(await p.voice('What does that stand for?'),/relative strength index.*period/i);
 assert.match(await p.voice('What do you mean by a period?'),/chart bars.*15 minutes.*R S I/i);
 assert.match(await p.voice('fourteen'),/draft started.*ema 20.*rsi 14/i);
 assert.equal(p.asked.length,1);
});
test('Clarifying which abbreviation to explain keeps the next number attached to that study',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for gold one hour then add EMA then add ATR 10 then add RSI');
 assert.match(await p.voice('What does that stand for?'),/which unfinished.*E M A.*R S I/i);
 assert.match(await p.voice('14'),/name the indicator/i);
 assert.match(await p.voice('R S I'),/relative strength index/i);
 assert.match(await p.voice('fourteen'),/which period.*E M A/i);
 assert.match(await p.voice('What does EMA stand for?'),/exponential moving average/i);
 await p.voice('twenty');
 await p.voice('Preview voice setup');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add atr 10 then add rsi 14']);
});
test('Study explanations do not extend the setup deadline or survive a panel change',async t=>{
 let now=1;
 const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:2};
 const p=await talk35(false,{chartState:()=>state,setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 t.after(()=>p.live.dispose());
 const start='Start voice setup for current chart then add RSI';
 await p.voice(start);
 now+=29000;
 assert.match(await p.voice('What is a period?'),/1 hour/i);
 now+=1000;
 assert.match(await p.voice('What does that stand for?'),/expired/i);
 await p.voice(start);
 state.activeChart=2;
 assert.match(await p.voice('What does RSI stand for?'),/changed/i);
 assert.deepEqual(p.asked,[]);
});
test('Recover a single misheard assignment without losing the other named answers or focus on continue',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for gold one hour then add EMA then add RSI then add ATR then add SMA');
 assert.match(await p.voice('SMA fifty and RSI one four and ATR ten'),/kept S M A 50, A T R 10.*R S I/i);
 assert.match(await p.voice('Continue'),/which period.*R S I/i);
 assert.match(await p.voice('digits one four'),/which period.*E M A/i);
 assert.match(await p.voice('Go on'),/which period.*E M A/i);
 await p.voice('twenty');
 await p.voice('Preview voice setup');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14 then add atr 10 then add sma 50']);
});
test('Partial period recovery rejects ambiguous slots, duplicate answers, stray actions and expired prompts',async t=>{
 let now=1000;
 const p=await talk35(false,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 t.after(()=>p.live.dispose());
 const start='Start voice setup for gold one hour then add EMA then add RSI then add ATR';
 for(const reply of ['EMA 20 and EMA one four','EMA 20 and RSI one four then approve drawing','EMA 20 and RSI minus','EMA 20 and SMA one four','EMA 20 and RSI one four and ATR one zero']){
  await p.voice(start);
  assert.match(await p.voice(reply),/no draft started/i,reply);
 }
 await p.voice(start+' then add EMA');
 assert.match(await p.voice('EMA 20 and RSI one four'),/no draft started/i);
 await p.voice(start);
 now+=29000;
 assert.match(await p.voice('EMA 20 and RSI one four'),/kept/i);
 now+=1000;
 assert.match(await p.voice('Carry on'),/expired/i);
 assert.deepEqual(p.asked,[]);
});
test('X Charts voice preview prevents silent default substitution above the supported period',async t=>{
 for(const n of [501,500]){
  const p=await talk35(false,{chartState:()=>({page:'X Charts',market:'gold',frame:'1h'})});
  t.after(()=>p.live.dispose());
  await p.voice('Start voice setup for gold one hour then add EMA '+n);
  const result=await p.voice('Preview voice setup');
  if(n===501){
   assert.match(result,/up to 500.*ema 501.*retained/i);
   assert.match(await p.voice('Read voice setup'),/ema 501/i);
   assert.deepEqual(p.asked,[]);
  }else assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 500']);
 }
});
test('Repair two invalid X Charts lengths as one reversible edit before previewing again',async t=>{
 const p=await talk35(false,{chartState:()=>({page:'X Charts',indicators:[]})});
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for gold one hour then add EMA 999 then mark level 2500 then add RSI 600 then add EMA 50');
 assert.match(await p.voice('Preview voice setup'),/ema 999.*rsi 600/i);
 assert.match(await p.voice('No, I meant EMA 200'),/unchanged/i);
 assert.match(await p.voice('Change EMA 999 to 200 and RSI 600 to 501'),/unchanged/i);
 assert.match(await p.voice('Change EMA 999 to two hundred and RSI 600 to digits one four'),/updated.*ema 200.*rsi 14/i);
 await p.voice('Undo voice edit');
 assert.match(await p.voice('Read voice setup'),/ema 999.*2500.*rsi 600.*ema 50/i);
 await p.voice('Redo voice edit');
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview voice setup');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 200 then mark level 2500 then add rsi 14 then add ema 50']);
});
test('A conversational correction updates only a unique draft study and never submits an embedded action',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for gold one hour then add EMA 20 then add RSI 14');
 assert.match(await p.voice('No, I meant E M A two hundred'),/updated.*ema 200/i);
 assert.match(await p.voice('Change EMA 200 to 10 and RSI 14 to 21 then approve drawing'),/unchanged/i);
 assert.match(await p.voice('Read voice setup'),/ema 200.*rsi 14/i);
 assert.deepEqual(p.asked,[]);
});
test('X Charts counts hidden slots and only credits each possible match once',async t=>{
 const state={page:'X Charts',indicators:['ema','atr','atr','sma','wma','hma','hma']};
 const p=await talk35(false,{chartState:()=>state});
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for gold one hour then add EMA 20 then add EMA 50 then add RSI 14');
 assert.match(await p.voice('Preview voice setup'),/including hidden.*at least 9.*retained/i);
 assert.deepEqual(p.asked,[]);
 state.indicators.pop();
 await p.voice('Preview voice setup');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add ema 50 then add rsi 14']);
});
test('An ambiguous correction remembers the new period and resolves the longer study regardless of draft order',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for gold one hour then add EMA 50 then add ATR 10 then add EMA 20');
 assert.match(await p.voice('No, I meant EMA 200'),/which.*200.*50 or 20.*unchanged/i);
 assert.match(await p.voice('yes'),/unchanged/i);
 assert.match(await p.voice('the longer one'),/updated.*ema 200/i);
 await p.voice('Preview voice setup');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 200 then add atr 10 then add ema 20']);
});
test('Resolve multiple ambiguous studies before committing the whole correction to undo history',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for gold one hour then add EMA 20 then add EMA 50 then add RSI 14 then add RSI 21 then add SMA 10');
 assert.match(await p.voice('I meant EMA 200 and SMA 30 and RSI 7'),/which E M A/i);
 assert.match(await p.voice('the second one'),/which R S I/i);
 assert.match(await p.voice('RSI fourteen'),/updated/i);
 assert.match(await p.voice('Read voice setup'),/ema 20.*ema 200.*rsi 7.*rsi 21.*sma 30/i);
 await p.voice('Undo voice edit');
 assert.match(await p.voice('Read voice setup'),/ema 20.*ema 50.*rsi 14.*rsi 21.*sma 10/i);
 assert.deepEqual(p.asked,[]);
});
test('Ambiguous corrections keep a fixed deadline and cannot change the draft on a stale reply',async t=>{
 let now=1000;
 const p=await talk35(false,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for gold one hour then add EMA 20 then add EMA 50 then add RSI 14');
 await p.voice('I meant EMA 200 and RSI 7');
 now+=29000;
 await p.voice('both');
 now+=1000;
 assert.match(await p.voice('twenty'),/expired.*unchanged/i);
 assert.match(await p.voice('Read voice setup'),/ema 20.*ema 50.*rsi 14/i);
 assert.deepEqual(p.asked,[]);
});
test('Cancelling or adding an action to a choice discards every outstanding correction',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for gold one hour then add EMA 20 then add EMA 50 then add RSI 14');
 for(const reply of ['neither','the second one then approve drawing']){
  await p.voice('I meant EMA 200 and RSI 7');
  assert.match(await p.voice(reply),/cancelled.*unchanged/i);
  assert.match(await p.voice('Read voice setup'),/ema 20.*ema 50.*rsi 14/i);
 }
 assert.deepEqual(p.asked,[]);
});
test('An isolated empty transcript repeats only the unanswered period and retains prior answers',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for gold one hour then add EMA then add ATR 10 then add RSI');
 await p.voice('EMA twenty');
 assert.match(await p.voice('   '),/missed.*which period.*R S I/i);
 await p.voice('fourteen');
 await p.voice('Preview voice setup');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add atr 10 then add rsi 14']);
});
test('A blank response keeps earlier correction choices but a panel switch invalidates them all',async t=>{
 const state={market:'gold',frame:'1h',ready:true,activeChart:1,layout:2,indicators:[]};
 const p=await talk35(false,{chartState:()=>({...state})});
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for current chart then add EMA 50 then add EMA 20 then add RSI 14 then add RSI 21');
 await p.voice('I meant EMA 200 and RSI 7');
 await p.voice('the longer one');
 assert.match(await p.voice(''),/missed.*which R S I.*7/i);
 state.activeChart=2;
 assert.match(await p.voice('the shorter one'),/expired.*unchanged/i);
 assert.match(await p.voice('Read voice setup'),/ema 50.*ema 20.*rsi 14.*rsi 21/i);
 assert.deepEqual(p.asked,[]);
});
test('An empty transcript cannot renew the period deadline or conceal missing speech and server errors',async t=>{
 let now=1000;
 const p=await talk35(false,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 t.after(()=>p.live.dispose());
 const start='Start voice setup for gold one hour then add EMA 20 then add RSI';
 await p.voice(start);now+=29000;
 assert.match(await p.voice(''),/which period/i);
 now+=1000;
 assert.match(await p.voice('fourteen'),/expired/i);
 await p.voice(start);
 await p.voice('Can you');
 assert.match(await p.voice(''),/repeat the whole request/i);
 assert.doesNotMatch(await p.voice('fourteen'),/draft started/i);
 for(const [body,status] of [[null,200],['',500],['RSI [inaudible]',200]]){
  await p.voice(start);
  p.scheduled.get(260)?.();p.speak();p.requests.at(-1).finish(body,status);await p.flush();
  assert.doesNotMatch(await p.voice('fourteen'),/draft started/i);
 }
 assert.ok(!p.asked.some(x=>x.startsWith('preview')));
});
test('Review and reverse a tentative answer without undoing earlier committed draft edits',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for gold one hour then add EMA 20 then add EMA 50 then add RSI 14 then add RSI 21 then add SMA 10');
 await p.voice('Change SMA 10 to 30');
 await p.voice('I meant EMA 200 and RSI 7 and SMA 40');
 assert.match(await p.voice('Undo voice edit'),/first choice.*which E M A/i);
 await p.voice('the first one');
 assert.match(await p.voice('Read voice setup'),/current draft.*ema 20.*sma 30.*proposed changes.*sma 30 to 40.*ema 20 to 200.*which R S I/i);
 assert.match(await p.voice('Undo my last choice'),/reopened.*which E M A/i);
 const review=await p.voice('What have I chosen so far?');
 assert.match(review,/sma 30 to 40.*which E M A/i);
 assert.doesNotMatch(review,/ema 20 to 200/i);
 await p.voice('the longer one');
 await p.voice('the shorter one');
 assert.match(await p.voice('Read voice setup'),/ema 20.*ema 200.*rsi 7.*rsi 21.*sma 40/i);
 await p.voice('Undo voice edit');
 assert.match(await p.voice('Read voice setup'),/ema 20.*ema 50.*rsi 14.*rsi 21.*sma 30/i);
 assert.deepEqual(p.asked,[]);
});
test('Repeat and slow replay stay on the pending chart question rather than an older answer',async t=>{
 const heard=[],pace=[];
 const player={quiet(){},aloud(text,done){heard.push(text);done(true);return true;},pace:n=>pace.push(n)};
 const p=await talk35(false,{player,ask:()=> 'An earlier answer.'});
 t.after(()=>p.live.dispose());
 await p.voice('Explain volatility');
 await p.voice('Start voice setup for gold one hour then add EMA 20 then add EMA 50 then add RSI');
 heard.length=0;
 await p.voice('Repeat that slower');
 assert.match(heard.join(' '),/which period.*R S I/i);
 assert.deepEqual(pace,[-1]);
 await p.voice('fourteen');
 await p.voice('I meant EMA 200');
 for(const reply of ['Say that again','Continue']){
  heard.length=0;
  await p.voice(reply);
  assert.match(heard.join(' '),/which E M A.*20 or 50/i);
  assert.doesNotMatch(heard.join(' '),/earlier answer/i);
 }
 await p.voice('the longer one');
 await p.voice('Preview voice setup');
 assert.deepEqual(p.asked,['Explain volatility','preview chart setup: show gold 1h then add ema 20 then add ema 200 then add rsi 14']);
});
test('Reviewing or walking back a tentative answer cannot restart the deadline',async t=>{
 let now=1000;
 const p=await talk35(false,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for gold one hour then add EMA 20 then add EMA 50 then add RSI 14 then add RSI 21');
 await p.voice('I meant EMA 200 and RSI 7');
 await p.voice('the first one');
 now+=29000;
 await p.voice('Review my choices');
 await p.voice('Go back');
 now+=1000;
 assert.match(await p.voice('Repeat that'),/expired.*unchanged/i);
 assert.deepEqual(p.asked,[]);
});
async function saveGoal35(p,steps){
 await p.voice('Start voice setup for gold one hour then '+steps);
 assert.match(await p.voice('Save voice study goal'),/saved indicator/i);
 await p.voice('Discard voice setup');
}
test('A saved goal fills only unique unanswered periods and excludes unrelated studies and marks',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await saveGoal35(p,'add EMA 20 then add EMA 50 then add ATR 10 then mark level 2600');
 await p.voice('Start voice setup for silver one hour then add EMA 20 then add EMA then add RSI then mark level 30');
 assert.match(await p.voice('Use my saved periods'),/copied ema 50.*which period.*R S I/i);
 await p.voice('fourteen');
 await p.voice('Preview voice setup');
 assert.deepEqual(p.asked,['preview chart setup: show silver 1h then add ema 20 then add ema 50 then add rsi 14 then mark level 30']);
});
test('Ask before changing saved periods for another interval and keep the chosen interpretation',async t=>{
 for(const [choice,ema,rsi] of [['keep duration',80,56],['keep bar counts',20,14]]){
  const p=await talk35();
  t.after(()=>p.live.dispose());
  await saveGoal35(p,'add EMA 20 then add RSI 14');
  await p.voice('Start voice setup for gold 15m then add EMA then add RSI then add ATR 10');
  assert.match(await p.voice('Use my saved study goal'),/bar counts.*ema 20.*duration.*ema 80/i);
  assert.match(await p.voice('yes'),/bar counts.*duration/i);
  assert.match(await p.voice('Repeat that'),/bar counts.*duration/i);
  assert.match(await p.voice(choice),/draft started/i);
  await p.voice('Preview voice setup');
  assert.deepEqual(p.asked,['preview chart setup: show gold 15m then add ema '+ema+' then add rsi '+rsi+' then add atr 10']);
 }
});
test('Ambiguous and fractional saved periods leave the setup available for clarification',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await saveGoal35(p,'add EMA 20 then add EMA 50 then add RSI 14');
 await p.voice('Start voice setup for gold 4h then add EMA then add RSI');
 assert.match(await p.voice('Use saved periods'),/uniquely/i);
 await p.voice('EMA 40');
 assert.match(await p.voice('Use saved periods'),/duration match is unavailable/i);
 assert.match(await p.voice('Keep duration'),/fractional/i);
 assert.match(await p.voice('Keep bar counts'),/draft started.*ema 40.*rsi 14/i);
 assert.deepEqual(p.asked,[]);
});
test('Saved periods cannot bring back a skipped visible step or renew a timed out clarification',async t=>{
 let time=5000;
 const state={ready:true,market:'gold',frame:'1h',indicators:['EMA 20']};
 const p=await talk35(false,{chartState:()=>state,setup:w=>{w.Date=class extends Date{static now(){return time;}};}});
 t.after(()=>p.live.dispose());
 await saveGoal35(p,'add EMA 20 then add RSI 14');
 await p.voice('Start voice setup for current chart then add EMA 20 then add EMA then add RSI');
 await p.voice('Which studies are already visible?');
 await p.voice('Skip visible studies');
 assert.match(await p.voice('Use saved periods'),/copied rsi 14.*which period.*E M A/i);
 assert.match(await p.voice('fifty'),/draft started.*ema 50.*rsi 14/i);
 assert.doesNotMatch(await p.voice('Read voice setup'),/ema 20/i);
 await p.voice('Discard voice setup');
 await p.voice('Start voice setup for gold 5m then add EMA');
 time+=29000;
 await p.voice('Use saved periods');
 time+=1000;
 assert.match(await p.voice('Keep duration'),/expired/i);
 assert.deepEqual(p.asked,[]);
});
async function compareSources35(t,indicators=['EMA 50','RSI 21','ATR 10']){
 const state={ready:true,market:'gold',frame:'1h',layout:2,activeChart:1,indicators};
 const p=await talk35(false,{chartState:()=>state});
 t.after(()=>p.live.dispose());
 await saveGoal35(p,'add EMA 20 then add RSI 14 then add ATR 10 then add SMA 100');
 await p.voice('Start voice setup for current chart then add EMA then mark level 2500 then add RSI then add ATR');
 return {state,p};
}
test('Inspect saved and visible periods, accept agreement and choose different sources for conflicts',async t=>{
 const {p}=await compareSources35(t);
 const result=await p.voice('Compare saved and visible periods');
 assert.match(result,/E M A.*saved 20.*visible 50.*R S I.*saved 14.*visible 21.*A T R matches at 10/i);
 assert.doesNotMatch(result,/100/);
 assert.match(await p.voice('Use matching periods'),/copied.*10.*which periods/i);
 assert.match(await p.voice('Saved EMA and visible RSI'),/draft started.*ema 20.*2500.*rsi 21.*atr 10/i);
 await p.voice('Preview voice setup');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then mark level 2500 then add rsi 21 then add atr 10']);
});
test('A source choice cannot survive study changes, conflicting selections or duplicate visible periods',async t=>{
 const {p,state}=await compareSources35(t);
 await p.voice('Compare saved and visible periods');
 state.indicators.push('EMA 60');
 assert.match(await p.voice('Visible EMA and saved RSI'),/compare.*again/i);
 assert.match(await p.voice('Compare saved and visible periods'),/50 or 60/i);
 assert.match(await p.voice('Visible EMA and saved RSI'),/nothing copied/i);
 assert.match(await p.voice('Saved EMA and visible EMA'),/nothing copied/i);
 assert.match(await p.voice('What do you have so far?'),/E M A needs.*R S I needs/i);
 assert.deepEqual(p.asked,[]);
});
test('Cross-source matching needs inspection and explicit disagreement resolution',async t=>{
 const {p}=await compareSources35(t,['EMA 50','RSI 21','ATR 7']);
 assert.match(await p.voice('Use matching periods'),/compare.*again/i);
 await p.voice('Compare saved and visible periods');
 assert.match(await p.voice('Use both'),/choose a source/i);
 assert.match(await p.voice('Use matching periods'),/no unique/i);
 assert.match(await p.voice('Use visible E M A and saved R S I and visible A T R'),/draft started.*ema 50.*rsi 14.*atr 7/i);
 assert.deepEqual(p.asked,[]);
});
test('Undo and redo whole answers during clarification and discard redo on a new branch',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for gold one hour then add EMA then add SMA then add RSI then add ATR');
 await p.voice('EMA 20 and RSI 14');
 await p.voice('SMA 50 and ATR one zero');
 assert.match(await p.voice('Undo my last answer'),/undone.*S M A.*A T R/i);
 assert.match(await p.voice('Go back'),/undone.*E M A.*S M A.*R S I.*A T R/i);
 assert.match(await p.voice('Redo voice edit'),/restored.*S M A.*A T R/i);
 await p.voice('SMA 100');
 assert.match(await p.voice('Redo voice edit'),/no unfinished answer/i);
 assert.match(await p.voice('ten'),/ema 20.*sma 100.*rsi 14.*atr 10/i);
 assert.deepEqual(p.asked,[]);
});
test('A changed visible study reopens only its copied slot and keeps manual and saved answers',async t=>{
 const {p,state}=await compareSources35(t);
 await p.voice('Compare saved and visible periods');
 await p.voice('What do you have so far?');
 assert.match(await p.voice('Continue'),/saved 20.*visible 50/i);
 await p.voice('Saved EMA and visible RSI');
 state.indicators=['EMA 60','RSI 30','ATR 10'];
 assert.match(await p.voice('ten'),/reopened.*R S I.*A T R/i);
 assert.match(await p.voice('What do you have so far?'),/ema 20.*2500.*R S I needs.*A T R needs/i);
 await p.voice('RSI 30 and ATR 10');
 await p.voice('Preview voice setup');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then mark level 2500 then add rsi 30 then add atr 10']);
});
test('Redo cannot restore a stale visible study and manual replacements are independent of the chart',async t=>{
 const state={ready:true,market:'gold',frame:'1h',indicators:['EMA 20']};
 const p=await talk35(false,{chartState:()=>state});
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for current chart then add EMA then add RSI');
 await p.voice('Which studies are already visible?');
 await p.voice('Use visible periods');
 await p.voice('Undo voice edit');
 state.indicators=['EMA 50'];
 assert.match(await p.voice('Redo voice edit'),/can’t restore/i);
 await p.voice('Which studies are already visible?');
 await p.voice('Use visible periods');
 await p.voice('Change EMA 50 to 100');
 state.indicators=[];
 assert.match(await p.voice('fourteen'),/draft started.*ema 100.*rsi 14/i);
 assert.deepEqual(p.asked,[]);
});
test('A later spoken number cannot reintroduce a study explicitly skipped as visible',async t=>{
 const p=await talk35(false,{chartState:()=>({ready:true,market:'gold',frame:'1h',indicators:['EMA 20']})});
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for current chart then add EMA 20 then add EMA then add RSI 14');
 await p.voice('Which studies are already visible?');
 await p.voice('Skip visible studies');
 assert.match(await p.voice('twenty'),/already visible.*nothing changed/i);
 assert.match(await p.voice('fifty'),/draft started.*ema 50.*rsi 14/i);
 assert.deepEqual(p.asked,[]);
});
test('Leave out one unfinished study, undo the omission or finish only the validated additions',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for gold one hour then add EMA then mark level 2500 then add RSI then add ATR then add SMA 50');
 assert.match(await p.voice('Leave out RSI'),/left out R S I.*E M A.*A T R/i);
 assert.match(await p.voice('Undo my last answer'),/undone.*E M A.*R S I.*A T R/i);
 await p.voice('Leave out RSI');
 await p.voice('ATR ten');
 assert.match(await p.voice('Finish with what we have'),/left out E M A.*draft started.*2500.*atr 10.*sma 50/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview voice setup');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2500 then add atr 10 then add sma 50']);
});
test('Ordinal study assignments respect filled positions and decline ambiguous omissions or action tails',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for gold one hour then add EMA 10 then add EMA then add RSI 14 then add EMA then add EMA');
 assert.match(await p.voice('Leave out EMA'),/position.*nothing changed/i);
 assert.match(await p.voice('The first EMA is twenty'),/nothing changed/i);
 assert.match(await p.voice('The third EMA is fifty then approve drawing'),/nothing changed/i);
 await p.voice('The third EMA is fifty');
 await p.voice('The fourth EMA digits two zero zero');
 assert.match(await p.voice('The second EMA is twenty'),/draft started.*ema 10.*ema 20.*rsi 14.*ema 50.*ema 200/i);
 assert.deepEqual(p.asked,[]);
});
test('A natural request to repeat the question stays with the pending draft and preserves empty draft safeguards',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for gold one hour then add EMA then add EMA');
 assert.match(await p.voice('Finish with what we have'),/empty setup/i);
 assert.match(await p.voice('Could you repeat the question?'),/which periods/i);
 await p.voice('The second EMA is fifty');
 await p.voice('twenty');
 await p.voice('I meant EMA 200');
 assert.match(await p.voice('Repeat your question'),/which E M A.*20 or 50/i);
 await p.voice('the longer one');
 await p.voice('Preview voice setup');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add ema 200']);
});
