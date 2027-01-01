'use strict';
// Run separately with Playwright on NODE_PATH and Chromium installed:
// node --test tests/saturn-speech-qa-v132.browser.cjs
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {existsSync}=require('node:fs');
const {resolve}=require('node:path');

let browser;
before(async()=>{
 const executablePath=process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
 browser=await chromium.launch({executablePath,args:['--disable-background-networking','--disable-component-update']});
});
after(async()=>browser?.close());

// Synthetic local engines. Capture dispatch separately from the first audible
// sample. Leave completion under test control to exercise long-running replies.
function installAudio(pack){
 const log=window.audioLog={starts:[],heard:[],stops:[]};
 let playing;
 function play(text,end){
  const entry={text,at:performance.now()};
  log.starts.push(entry);
  const onset=setTimeout(()=>log.heard.push({text,at:performance.now()}),25);
  playing={text,end,onset};
 }
 function cancel(){
  if(!playing)return;
  log.stops.push(playing.text);
  clearTimeout(playing.onset);
  playing=null;
 }
 window.finish=()=>{const prev=playing;playing=null;clearTimeout(prev.onset);prev.end();};
 const synth=Object.assign(new EventTarget(),{
  getVoices:()=>[{voiceURI:'fixture',name:'Local English',lang:'en-GB',localService:true}],
  speak:u=>play(u.text,()=>u.onend()),cancel
 });
 Object.defineProperty(synth,'speaking',{get:()=>!!playing});
 Object.defineProperty(window,'speechSynthesis',{value:synth});
 window.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
 if(pack)window.AureumNeural={create:()=>({
  styles:[['mock','Local pack','en-GB']],ready:()=>true,
  say:(text,id,pace,end)=>play(text,end),stop:cancel,dispose:cancel
 })};
}

async function mount(t,pack=false,real=false){
 const context=await browser.newContext({offline:true,serviceWorkers:'block'});
 const failures=[];
 await context.route('**/*',route=>{failures.push(route.request().url());return route.abort();});
 const page=await context.newPage();
 t.after(async()=>{await context.close();assert.deepEqual(failures,[]);});
 page.on('pageerror',e=>failures.push(e.message));
 page.setDefaultTimeout(4000);
 if(!real){
  const start=new Date('2026-01-01T00:00:00Z');
  await page.clock.install({time:start});
  await page.clock.pauseAt(new Date(+start+1000));
 }
 await page.setContent('<main data-companion="saturn"><button id="pet"></button><section><header></header><div class="pet-body"></div></section></main>');
 await page.evaluate(installAudio,pack);
 await page.evaluate(()=>{window.AureumMolecule=()=>null;});
 await page.addScriptTag({path:resolve(__dirname,'../assets/companion-avatar.js')});
 await page.evaluate(()=>{
  const root=document.querySelector('main');
  window.ui=AureumCompanionAvatar.attach(root,root.querySelector('#pet'),root.querySelector('section'));
  window.voice=ui.voice;
 });
 const button=name=>page.getByRole('button',{name,exact:true});
 await page.locator('.ac-voice summary').click();
 assert.equal(await button('Speak replies').isDisabled(),true);
 await button('Preview').click();
 await page.evaluate(()=>{
  finish();
  audioLog.starts.length=0;
  audioLog.heard.length=0;
 });
 await button('Speak replies').click();
 assert.equal(await button('Speak replies').getAttribute('aria-pressed'),'true');
 return {page,button,log:()=>page.evaluate(()=>audioLog),tick:ms=>page.clock.runFor(ms),
  reply:text=>page.evaluate(value=>voice.reply(value),text)};
}

test('real Chromium Greet dispatches on the next paint frame, once',async t=>{
 const {page,log}=await mount(t,false,true);
 const timing=await page.evaluate(async()=>{
  const start=performance.now();
  document.querySelector('.ac-mood-greet').click();
  const sync=audioLog.starts.length;
  await new Promise(resolve=>requestAnimationFrame(resolve));
  return {start,sync,firstFrame:audioLog.starts.length};
 });
 assert.equal(timing.sync,0);
 assert.equal(timing.firstFrame,1);
 await page.waitForTimeout(350);
 const {starts,heard}=await log();
 assert.equal(starts.length,1);
 assert.equal(heard.length,1);
 t.diagnostic('Real frame dispatch '+(starts[0].at-timing.start).toFixed(1)+' ms, simulated audio onset '+(heard[0].at-timing.start).toFixed(1)+' ms');
});

for(const pack of [false,true]){
 const engine=pack?'neural':'device';
 test(engine+': mute before dispatch, then stop during startup and hide during playback',async t=>{
  const {page,button,reply,tick,log}=await mount(t,pack);
  await reply('Muted.');
  await button('Speak replies').click();
  await tick(500);
  assert.deepEqual((await log()).starts,[]);
  await button('Speak replies').click();
  await reply('Cancelled.');
  await tick(16);
  await button('Stop voice').click();
  await tick(500);
  assert.deepEqual((await log()).heard,[]);
  await reply('Audible.');
  await tick(50);
  await page.evaluate(()=>{document.querySelector('section').hidden=true;});
  await tick(500);
  assert.deepEqual((await log()).heard.map(x=>x.text),['Audible.']);
  assert.deepEqual((await log()).stops,['Cancelled.','Audible.']);
  assert.equal(await page.evaluate(()=>voice.busy()),false);
 });

 test(engine+': one dispatch per burst, normal replacement waits 280 ms',async t=>{
  const {page,reply,tick,log}=await mount(t,pack);
  await reply('First.');await reply('Second.');
  await tick(50);
  await reply('Second.');await tick(300);
  assert.deepEqual((await log()).starts.map(x=>x.text),['Second.']);
  const start=await page.evaluate(()=>performance.now());
  await reply('Third.');await tick(279);
  assert.equal((await log()).starts.length,1);
  await tick(1);
  assert.equal((await log()).starts[1].at-start,280);
  await tick(25);
  assert.deepEqual((await log()).heard.map(x=>x.text),['Second.','Third.']);
 });

 test(engine+': a natural finish releases the latest replacement on the next frame',async t=>{
  const {page,reply,tick,log}=await mount(t,pack);
  await reply('First.');await tick(50);
  await reply('Discarded.');await reply('Next.');await tick(40);
  const end=await page.evaluate(()=>{finish();return performance.now();});
  await tick(500);
  const {starts,heard,stops}=await log();
  assert.deepEqual(starts.map(x=>x.text),['First.','Next.']);
  assert.deepEqual(stops,[]);
  t.diagnostic('Dispatch after natural end '+(starts[1].at-end)+' ms; simulated onset '+(heard[1].at-end)+' ms');
  assert.ok(starts[1].at-end<=16);
 });

 test(engine+': stopping after a natural finish cancels the replacement frame and timer',async t=>{
  const {page,reply,tick,log}=await mount(t,pack);
  await reply('First.');await tick(50);
  await reply('Pending.');await page.evaluate(()=>{finish();voice.stop();});await tick(500);
  assert.deepEqual((await log()).starts.map(x=>x.text),['First.']);
 });

 test(engine+': returning to the currently playing reply cancels the pending replacement without repeating',async t=>{
  const {reply,tick,log}=await mount(t,pack);
  await reply('Current.');await tick(50);
  await reply('Provisional.');await reply('Current.');await tick(500);
  assert.deepEqual((await log()).heard.map(x=>x.text),['Current.']);
  assert.deepEqual((await log()).stops,[]);
 });
}

test('stalled animation frame falls back once, and pagehide clears the next reply',async t=>{
 const {page,tick,reply,log}=await mount(t);
 await page.evaluate(()=>{window.requestAnimationFrame=fn=>{window.lateFrame=fn;return 999;};});
 const start=await page.evaluate(()=>performance.now());
 await reply('Fallback.');
 await tick(279);
 assert.equal((await log()).starts.length,0);
 await tick(1);
 assert.equal((await log()).starts[0].at-start,280);
 await page.evaluate(()=>lateFrame(performance.now()));
 await tick(25);
 assert.equal((await log()).heard.length,1);
 await page.evaluate(()=>{finish();voice.reply('Pending.');window.dispatchEvent(new PageTransitionEvent('pagehide'));lateFrame(performance.now());});
 await tick(500);
 assert.deepEqual((await log()).starts.map(x=>x.text),['Fallback.']);
});

test('manual Read latest after coalescing replays the selected reply, then mute cancels it',async t=>{
 const {button,reply,tick,log}=await mount(t);
 await reply('Current.');await tick(50);
 await reply('Provisional.');await reply('Current.');
 await button('Read latest').click();await tick(50);
 await button('Speak replies').click();await tick(500);
 assert.deepEqual((await log()).heard.map(x=>x.text),['Current.','Current.']);
 assert.deepEqual((await log()).stops,['Current.','Current.']);
});

test('Greet cannot start a second local neural utterance over live Talk',async t=>{
 const {page,button,tick,log}=await mount(t,true);
 await page.evaluate(()=>voice.aloud('Live sentence.',()=>{}));
 await button('Greet').click();
 await tick(500);
 assert.deepEqual((await log()).starts.map(x=>x.text),['Live sentence.']);
 await page.evaluate(()=>finish());
 await button('Greet').click();
 await tick(50);
 assert.equal((await log()).heard.length,2);
});
for(const pack of [false,true])test((pack?'neural':'device')+': a close/reopen in one turn cannot leak speech, reset and disposal invalidate replies',async t=>{
 const {page,reply,tick,log,button}=await mount(t,pack);
 const reopen=()=>page.evaluate(()=>{const panel=document.querySelector('section');panel.hidden=true;panel.hidden=false;});
 await reply('Discard this.');await reopen();await tick(500);
 assert.deepEqual((await log()).starts,[]);
 await reply('Playing.');await tick(50);await reopen();await tick(500);
 assert.deepEqual((await log()).stops,['Playing.']);
 await reply('Previous chat.');await page.evaluate(()=>voice.reset());await tick(500);
 assert.equal(await button('Read latest').isDisabled(),true);
 await page.evaluate(()=>{const root=document.querySelector('main');root.hidden=true;root.hidden=false;voice.reply('New chat.');});
 await tick(50);await reply('Pending replacement.');
 await page.evaluate(()=>ui.dispose());await tick(500);
 assert.deepEqual((await log()).starts.map(x=>x.text),['Playing.','New chat.']);
 assert.deepEqual((await log()).stops,['Playing.','New chat.']);
});
