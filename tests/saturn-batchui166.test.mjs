import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import tasks from '../assets/pet-tasks.js';
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const q='open charts on gold, set timeframe to 1h, add EMA 20 and RSI 14, draw key levels then plot Fibonacci';
function fixture(){
 const store=new Map(),calls=[],messages=[],go=[],drawn=[],noop=()=>{};
 const state={market:'nq',frame:'1h',layout:1,activeChart:1};
 const cx={market:()=>state.market,visible:()=>true,replay:()=>false,interval:()=>state.frame,bars:()=>Array(100)};
 const driver={chartBatchStudies(list){drawn.push(list);return {ok:true,text:'EMA 20, RSI 14'};}};
 const undo=[];
 const api={...tasks,run:async plan=>{drawn.push(plan[0].kind);return {ok:true,text:'done'};},drawingUndo:()=>()=>{}};

 const env={window:{AureumPetTasks:api},context:noop,log:{lastElementChild:{}},showDrawingUndo:(r,result,name)=>undo.push(name),document:{hidden:false,querySelector:()=>null},
  localOnly:{checked:false},chartPage:false,identityReady:true,busy:false,disposed:false,
  input:{value:''},status:{},location:{href:'https://example.test/'},onDesk:()=>driver,
  sessionStorage:{getItem:k=>store.get(k)??null,removeItem:k=>store.delete(k)},carryKey:'key',
  message:(...m)=>messages.push(m),clearRecovery:noop,clearPageRun:noop,working:b=>env.busy=b,
  queueDeparture:(...a)=>go.push(a),carriedRequest:null,setTimeout,clearTimeout,
  interruptibleRead:async promise=>({value:await promise}),doSteps:steps=>drawn.push(steps),
  petWorld:{now:Date.now,chartState:()=>state,drawingChart:()=>cx,chart:async(m,f)=>{
   calls.push([m,f]);state.market=m;state.frame=f||state.frame;
  },carry:(steps,_,target)=>{
   env.carriedRequest=JSON.stringify({steps,target,at:Date.now()});store.set('key',env.carriedRequest);return true;
  }}};
 runInNewContext(cut(' let handoffGeneration=','  if(!fresh()||!Array.isArray(left?.steps)')+'}',env);
 return {store,calls,messages,go,drawn,state,cx,env,driver,api,undo,
  start:()=>env.chartMarkupTurn(q,tasks.chartBatchIntent(q)),
  arrive:()=>{env.chartPage=true;return env.carryOn();}};
}

test('handoff keeps indicator and drawing order with a separate undo for each overlay',async()=>{
 const p=fixture();await p.start();await p.arrive();
 assert.deepEqual(p.calls,[['xau','1h']]);
 assert.deepEqual(p.drawn,[[{t:'ema',n:20},{t:'rsi',n:14}],'keyMap','fib']);
 assert.deepEqual(p.undo,['Undo key levels','Undo fibonacci']);
 assert.match(p.messages.at(-1)[1],/3 of 3 steps complete/);
 assert.equal(p.env.busy,false);
});
test('failed indicator verification stops all later drawings',async()=>{
 const p=fixture();p.driver.chartBatchStudies=()=>({ok:false,text:'Missing candles.'});
 await p.start();await p.arrive();
 assert.equal(p.drawn.length,0);
 assert.match(p.messages.at(-1)[1],/0 of 3.*Missing candles/s);
});
test('panel changes stop a batch between steps without claiming later successes',async()=>{
 const p=fixture();
 p.driver.chartBatchStudies=()=>{p.state.frame='4h';return {ok:true,text:'Showing EMA and RSI.'};};
 await p.start();await p.arrive();
 assert.equal(p.drawn.length,0);
 assert.match(p.messages.at(-1)[1],/1 of 3.*active chart changed/s);
 assert.equal(p.undo.length,0);
});
test('a text-only answer without a drawing receipt is never counted',async()=>{
 const p=fixture();p.api.drawingUndo=()=>undefined;await p.start();await p.arrive();
 assert.equal(p.drawn.length,2);
 assert.match(p.messages.at(-1)[1],/1 of 3.*Stopped at/s);
 assert.equal(p.undo.length,0);
});
test('same-chart requests retain the selected market',async()=>{
 const p=fixture();p.env.chartPage=true;
 const text='draw key levels then add EMA 20 then plot fibonacci';
 await p.env.chartMarkupTurn(text,tasks.chartBatchIntent(text));
 assert.deepEqual(p.calls,[['nq',null]]);
 assert.deepEqual(p.drawn,['keyMap',[{t:'ema',n:20}],'fib']);
});

test('indicator undo remains available after a refused attempt and never reruns after success',async()=>{
 const p=fixture(),e=p.env,buttons=[];
 Object.assign(e,{nearLatest:()=>true,panel:{hidden:false},element:(tag,cls,textContent)=>{
  const el={textContent,append(){}};
  if(tag==='button')buttons.push(el);
  return el;
 }});
 e.log.lastElementChild={isConnected:true,append(){}};
 let count=0;
 p.driver.chartBatchStudies=()=>({ok:true,text:'EMA and RSI',undo:()=>++count===2});
 await p.start();await p.arrive();
 const [btn]=buttons;
 assert.equal(btn.textContent,'Undo indicators');
 e.localOnly.checked=true;btn.onclick();e.localOnly.checked=false;
 e.busy=true;btn.onclick();e.busy=false;
 e.log.lastElementChild.isConnected=false;btn.onclick();e.log.lastElementChild.isConnected=true;
 assert.equal(count,0);
 btn.onclick();assert.match(e.status.textContent,/newer indicator/);
 btn.onclick();assert.equal(btn.disabled,true);
 btn.onclick();assert.equal(count,2);
 assert.deepEqual(p.undo,['Undo key levels','Undo fibonacci']);
});

test('advanced indicator progress and stop messages retain every parameter before the drawing',async()=>{
 for(const [studies,label] of [
  ['Supertrend 10 3 and Keltner channel 20 2','SuperTrend 10/3 + Keltner channel 20/2'],
  ['Ichimoku cloud 9 26 52 and stochastic 14 3','Ichimoku 9/26/52 + Stochastic 14/3'],
  ['VWMA 20 and ROC 9 and momentum 10 and OBV','VWMA 20 + ROC 9 + Momentum 10 + OBV']
 ]){
  const p=fixture(),text='add '+studies+' then draw Fibonacci';
  p.env.chartPage=true;
  let status;
  p.driver.chartBatchStudies=()=>{status=p.env.status.textContent;return {ok:false,text:'Missing candles.'};};
  const intent=tasks.chartBatchIntent(text);
  assert.ok(intent,text);
  await p.env.chartMarkupTurn(text,intent);
  assert.equal(status,'Step 1 of 2 \u00b7 '+label);
  const reply=p.messages.at(-1)[1];
  assert.ok(reply.includes(label),reply);
  assert.match(reply,/0 of 2.*Missing candles/s);
  assert.deepEqual(p.drawn,[]);
 }
});

test('the chart driver names exact grouped settings in progress and failure replies',async()=>{
 const p=fixture(),text='add envelope 22 1.5% and daily pivot points then draw Fibonacci';
 p.env.chartPage=true;
 const label='Envelope 22/1.5% + Pivot points day';
 let status;
 p.driver.chartBatchCaption=list=>list.length===2?label:'';
 p.driver.chartBatchStudies=()=>{status=p.env.status.textContent;return {ok:false,text:'Missing candles.'};};
 const intent=tasks.chartBatchIntent(text);
 assert.ok(intent,text);
 await p.env.chartMarkupTurn(text,intent);
 assert.ok(status.includes(label),status);
 assert.ok(p.messages.at(-1)[1].includes(label));
 assert.deepEqual(p.drawn,[]);
});

async function savedChat(two=false,settings="",choices=false){
 const p=fixture(),e=p.env,calls=[],buttons=[];
 Object.assign(e,{chartPage:true,AbortController,nearLatest:()=>false,panel:{hidden:false},element:(tag,cls,textContent)=>{
  const el={textContent,append(){}};
  if(tag==='button')buttons.push(el);
  return el;
 }});
 e.message=(role,text)=>{
  p.messages.push([role,text]);
  e.log.lastElementChild={isConnected:true,append(){}};
 };
 const response=()=>({ok:true,text:'London Lines',undo:()=>true,adjustSaved(inputs,signal,active){
  assert.ok(active()&&!signal.aborted);
  calls.push(inputs[0].value);
  return inputs[0].value>50?{ok:false,text:'Maximum 50.'}:response();
 }});
 const selections=[];
 const multiple=()=>({ok:true,text:'London Lines + Pulse',undo:()=>true,
  savedChoices:['London Lines','Pulse'].map(name=>({name,adjustSaved(inputs){
   selections.push([name,inputs[0].value]);
   return {...multiple(),adjustSaved:this.adjustSaved};
  }}))});
 p.driver.chartBatchStudies=choices?multiple:response;
 const text='add saved indicator London Lines'+settings+' and '+(two?'saved indicator Pulse':'EMA 20')+' then draw Fibonacci';
 await e.chartMarkupTurn(text,tasks.chartBatchIntent(text));
 const edit=async text=>{
  const next=e.savedStudyFollowup(text,p.api);
  if(next)await e.chartMarkupTurn(text,next);
  return next;
 };
 e.ask=edit;
 return {...p,edits:calls,buttons,edit,selections};
}
test('input corrections reuse only the last saved study without replaying navigation or a drawing',async()=>{
 const p=await savedChat();
 await p.edit('change the length to 20');
 await p.edit('change the length to 65');
 assert.equal(p.messages.at(-1)[1],'Maximum 50.');
 await p.edit('change the length to 16');
 assert.deepEqual(p.edits,[20,65,16]);
 assert.deepEqual(p.drawn,['fib']);
 assert.equal(p.calls.length,1);
 p.buttons.at(-1).onclick();
 assert.equal(await p.edit('change the length to 8'),null);
});
test('a stale, detached or ambiguous conversation cannot silently change an indicator',async()=>{
 for(const mode of ['multiple','expired','detached','other','driver','local']){
  const p=await savedChat(mode==='multiple'),e=p.env;
  if(mode==='expired')e.chartMarkupTurn.saved.expires=0;
  if(mode==='detached')e.log.lastElementChild.isConnected=false;
  if(mode==='other')await p.edit('what is the time?');
  if(mode==='driver')e.onDesk=()=>({});
  if(mode==='local')e.localOnly.checked=true;
  const reply=await p.edit('change the length to 20');
  if(mode==='multiple'||mode==='expired'||mode==='driver')assert.ok(reply.panelError);
  assert.deepEqual(p.edits,[],mode);
 }
});

test('short corrections keep only the last requested input even after a rejected value',async()=>{
 const p=await savedChat(false,' with length 12');
 for(const [q,field,value] of [
  ['make that twenty','length',20],['turn its labels off','labels',false],
  ['actually on','labels',true],['change the length to 65','length',65],['actually 16','length',16]
 ]){
  const next=await p.edit(q);
  assert.equal(next.adjustment.inputs[0].field,field);
  assert.equal(next.adjustment.inputs[0].value,value);
 }
 assert.deepEqual(p.edits,[20,false,true,65,16]);
 assert.equal(p.calls.length,1);
 assert.deepEqual(p.drawn,['fib']);
});
test('ambiguous correction asks for an input and preserves the named follow-up',async()=>{
 const p=await savedChat(false,' with length 12 and multiplier 2');
 await p.edit('make it 20');
 assert.match(p.messages.at(-1)[1],/Which input/);
 assert.deepEqual(p.edits,[]);
 await p.edit('change length to 16');
 assert.deepEqual(p.edits,[16]);
});
test('conversational undo affects a single correction once and never the original group',async()=>{
 const p=await savedChat(false,' with length 12');
 await p.edit('make that 20');
 await p.edit('undo that setting');
 assert.equal(p.buttons[1].disabled,true);
 assert.ok(!p.buttons[0].disabled);
 assert.match(p.messages.at(-1)[1],/Restored/);
 assert.equal(await p.edit('undo that setting'),null);
 const original=await savedChat(false,' with length 12');
 await original.edit('undo that setting');
 assert.ok(!original.buttons[0].disabled);
 assert.match(original.messages.at(-1)[1],/separate setting/);
});

test('a saved indicator question carries the input through selection, named switch and correction',async()=>{
 const p=await savedChat(true,'',true);
 await p.edit('change length to 20');
 assert.equal(p.selections.length,0);
 assert.match(p.messages.at(-1)[1],/Which saved indicator/);
 assert.deepEqual(p.buttons.slice(1).map(b=>b.textContent),['1. London Lines','2. Pulse','Cancel']);
 await p.edit('the second one');
 assert.ok(p.buttons.slice(1,4).every(b=>b.disabled));
 await p.edit('change the length to 16 on London Lines');
 await p.edit('make that 18');
 assert.deepEqual(p.selections,[['Pulse',20],['London Lines',16],['London Lines',18]]);
 assert.equal(p.calls.length,1);
 assert.deepEqual(p.drawn,['fib']);
});
test('cancel, new topics, expired prompts and stale buttons cannot execute a pending setting',async()=>{
 for(const mode of ['cancel','expired','new topic','detached','draft']){
  const p=await savedChat(true,'',true);
  await p.edit('change the length to 20');
  if(mode==='cancel')await p.edit('never mind');
  if(mode==='expired')p.env.chartMarkupTurn.saved.expires=0;
  if(mode==='new topic')await p.edit('what is the time?');
  if(mode==='detached')p.env.log.lastElementChild.isConnected=false;
  if(mode==='draft')p.env.input.value='unfinished';
  p.buttons[2].onclick();
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(p.selections,[],mode);
 }
});

async function nativeChat(text='add EMA 20 and RSI 14',fields={}){
 const p=fixture(),e=p.env,edits=[],buttons=[];
 Object.assign(e,{chartPage:true,nearLatest:()=>false,panel:{hidden:false},element:(tag,cls,textContent)=>{
  const el={textContent,append(){}};
  if(tag==='button')buttons.push(el);
  return el;
 }});
 e.message=(role,value)=>{
  p.messages.push([role,value]);
  e.log.lastElementChild={isConnected:true,append(){}};
 };
 const group=items=>({ok:true,text:'Indicators updated',undo:()=>true,
  adjustNativeGroup(changes,signal,active){
   assert.ok(active());
   const next=items.slice();
   const values=[];
   for(const {index,inputs} of changes){
    const {t}=items[index];
    values.push([t,...inputs.map(x=>x.field+'='+x.value)]);
    if(inputs[0].value===499)return {ok:false,text:'Rejected group'};
    if(inputs[0].field==='length')next[index]={t,n:inputs[0].value};
   }
   edits.push(values);
   return group(next);
  },nativeChoices:items.map(({t,n},i)=>({
  t,fields:fields[t],name:t.toUpperCase()+(n?' '+n:''),adjust(inputs,signal,active){
   assert.ok(active());
   const value=inputs[0].value;
   edits.push(fields[t]?[t,...inputs.map(x=>x.field+"="+x.value)]:[t,n,value]);
   if(value>500)return {ok:false,text:'Invalid length'};
   return group(items.map((x,j)=>j===i?{t,n:value}:x));
  }
 }))});
 p.driver.chartBatchStudies=group;
 await e.chartMarkupTurn(text,tasks.chartBatchIntent(text,{nativeEdits:true}));
 e.ask=async q=>{
  const intent=e.savedStudyFollowup(q,p.api);
  if(intent)await e.chartMarkupTurn(q,intent);
  return intent;
 };
 return {p,edits,buttons,ask:e.ask};
}
test('plain desktop EMA and RSI requests retain the chosen series through corrections and undo',async()=>{
 const {p,edits,buttons,ask}=await nativeChat();
 await ask('change the length to 30');
 assert.match(p.messages.at(-1)[1],/Which indicator/);
 assert.deepEqual(buttons.slice(1).map(x=>x.textContent),['1. EMA 20','2. RSI 14','Cancel']);
 assert.deepEqual(edits,[]);
 await ask('the first one');
 await ask('set RSI to 21');
 await ask('make that 12');
 assert.deepEqual(edits,[['ema',20,30],['rsi',14,21],['rsi',21,12]]);
 await ask('undo that setting');
 assert.equal(buttons.at(-1).disabled,true);
 assert.equal(p.calls.length,1);
 assert.deepEqual(p.drawn,[]);
});
test('a single native correction can recover from an invalid length without touching a drawing',async()=>{
 const {p,edits,ask}=await nativeChat('add EMA 20 then draw Fibonacci');
 await ask('make that 501');
 await ask('actually 12');
 assert.deepEqual(edits,[['ema',20,501],['ema',20,12]]);
 assert.deepEqual(p.drawn,['fib']);
});
test('non-period switches and trading instructions do not become native edits',async()=>{
 for(const text of ['turn its labels off','change the multiplier to 3','sell 20','cancel my order','set RSI to 21 then buy Gold']){
  const {edits,ask}=await nativeChat();
  assert.equal(await ask(text),null,text);
  assert.deepEqual(edits,[]);
 }
});

test('a compound change stays together and a correction follows the last individual field',async()=>{
 const {ask,edits}=await nativeChat('add MACD and Bollinger Bands',{macd:['fast','slow','signal'],bb:['length','width']});
 await ask('set MACD fast to 8 and slow to 21');
 await ask('make that 6');
 assert.deepEqual(edits,[['macd','fast=8','slow=21']]);
 await ask('set the signal to 5');
 await ask('make that 6');
 await ask('set the width to 2.5');
 assert.deepEqual(edits,[['macd','fast=8','slow=21'],['macd','signal=5'],['macd','signal=6'],['bb','width=2.5']]);
});
test('a filtered picker maps the displayed ordinal back to the original study',async()=>{
 const fields=['fast','slow','signal'];
 const {ask,edits,buttons}=await nativeChat('add EMA 20 and MACD and PPO',{macd:fields,ppo:fields});
 await ask('set the signal to 5');
 assert.deepEqual(buttons.slice(1).map(b=>b.textContent),['1. MACD','2. PPO','Cancel']);
 await buttons[2].onclick();
 await ask('make that 6');
 assert.deepEqual(edits,[['ppo','signal=5'],['ppo','signal=6']]);
});

test('a correction after two settings asks for the field and keeps the study selected',async()=>{
 for(const mode of ['button','name','ordinal','cancel','trade','expired']){
  const fields=['fast','slow','signal'];
  const {ask,edits,buttons,p}=await nativeChat('add MACD and PPO',{macd:fields,ppo:fields});
  await ask('set PPO fast to 8 and slow to 21');
  await ask('make that 19');
  assert.match(p.messages.at(-1)[1],/Which setting.*19/);
  assert.deepEqual(buttons.slice(-3).map(b=>b.textContent),['1. fast','2. slow','Cancel']);
  const control=buttons.at(-2);
  if(mode==='expired'){
   p.env.chartMarkupTurn.saved.expires=0;
   assert.match((await ask('slow')).panelError,/expired/);
  }else if(mode==='button')await control.onclick();
  else if(mode==='trade')assert.equal(await ask('sell 19'),null);
  else await ask(mode==='ordinal'?'the second one':mode==='name'?'slow':'cancel');
  const changed=['button','name','ordinal'].includes(mode);
  assert.equal(control.disabled,true);
  await control.onclick();
  assert.deepEqual(edits,[['ppo','fast=8','slow=21'],...(changed?[['ppo','slow=19']]:[])],mode);
 }
});

test('an anchor correction uses calendar words and keeps the same indicator',async()=>{
 const {ask,edits}=await nativeChat('add VWAP and pivot points',{vwap:['anchor','multiplier'],piv:['anchor']});
 await ask('set VWAP to weekly');
 await ask('make that monthly');
 await ask('make that 1');
 assert.deepEqual(edits,[['vwap','anchor=1'],['vwap','anchor=2']]);
});

test('cross-study edits retain the new settings and resolve an ambiguous length by original request order',async()=>{
 for(const mode of ['button','ordinal','cancel','undo']){
  const {ask,edits,buttons,p}=await nativeChat();
  await ask('set RSI to 21 and EMA to 30');
  assert.deepEqual(edits,[[['rsi','length=21'],['ema','length=30']]]);
  await ask('make that 19');
  assert.deepEqual(buttons.slice(-3).map(b=>b.textContent),['1. RSI 21 length','2. EMA 30 length','Cancel']);
  const control=buttons.at(-2);
  if(mode==='button')await control.onclick();
  if(mode==='ordinal')await ask('the second one');
  if(mode==='cancel')await ask('never mind');
  if(mode==='undo'){
   await ask('undo that setting');
   assert.match(p.messages.at(-1)[1],/Restored/);
  }
  assert.ok(control.disabled);
  if(mode==='button'||mode==='ordinal')assert.deepEqual(edits.at(-1),['ema',30,19]);
  else assert.equal(edits.length,1);
 }
});
test('a rejected batch can be corrected without replaying chart navigation or the previous edits',async()=>{
 const {ask,edits,p}=await nativeChat();
 await ask('set EMA to 30 and RSI to 499');
 assert.deepEqual(edits,[]);
 assert.match(p.messages.at(-1)[1],/Rejected group/);
 await ask('set EMA to 30 and RSI to 21');
 await ask('set RSI to 12');
 assert.deepEqual(edits,[[['ema','length=30'],['rsi','length=21']],['rsi',21,12]]);
 assert.equal(p.calls.length,1);
});
test('a group expires without touching any chart setting',async()=>{
 const {ask,edits,p}=await nativeChat();
 p.env.chartMarkupTurn.saved.expires=0;
 assert.match((await ask('set EMA to 30 and RSI to 21')).panelError,/expired/);
 assert.deepEqual(edits,[]);
});

async function existingChat(text){
 const chat=await nativeChat(text),{p}=chat,e=p.env;
 const receipt=e.chartMarkupTurn.saved.receipt;
 e.chartMarkupTurn.saved=null;
 e.log.isConnected=true;
 p.driver.chartExistingStudies=(state,active)=>{
  assert.equal(state.activeChart,1);
  assert.ok(active());
  return receipt;
 };
 e.ask=async q=>{
  const intent=e.savedStudyFollowup(q,p.api)||e.existingStudyRequest(q,p.api);
  if(intent)await e.chartMarkupTurn(q,intent);
  return intent;
 };
 return {...chat,ask:e.ask};
}
test('named edits discover active indicators without a recent assistant reply',async()=>{
 const {ask,edits,p}=await existingChat('add EMA 20 and RSI 14');
 await ask('set EMA to 30 and RSI to 21');
 await ask('set RSI to 12');
 await ask('make that 10');
 assert.deepEqual(edits,[[['ema','length=30'],['rsi','length=21']],['rsi',21,12],['rsi',12,10]]);
 assert.equal(p.calls.length,1);
});
test('an ambiguous current study prompts only for matching copies, then respects selection',async()=>{
 const {ask,edits,buttons}=await existingChat('add EMA 20 and RSI 14 and EMA 50');
 await ask('change EMA to 30');
 assert.deepEqual(edits,[]);
 assert.deepEqual(buttons.slice(-3).map(x=>x.textContent),['1. EMA 20','2. EMA 50','Cancel']);
 await buttons.at(-2).onclick();
 assert.deepEqual(edits,[['ema',50,30]]);
});
test('current chart discovery ignores guesses and requires the active page',async()=>{
 for(const text of ['make that 10','change the length to 21','set the second one to 30','set EMA to 30 then sell','add EMA 50']){
  const {ask,edits}=await existingChat();
  assert.equal(await ask(text),null,text);
  assert.deepEqual(edits,[]);
 }
 for(const mode of ['hidden','dialog','local','desk','detached']){
  const {ask,edits,p}=await existingChat(),e=p.env;
  if(mode==='hidden')e.document.hidden=true;
  if(mode==='dialog')e.document.querySelector=()=>({});
  if(mode==='local')e.localOnly.checked=true;
  if(mode==='desk')e.chartPage=false;
  if(mode==='detached')e.log.isConnected=false;
  await ask('set EMA to 30');
  assert.deepEqual(edits,[],mode);
 }
});

async function visibilityChat(){
 const chat=await existingChat(),{p}=chat,changes=[];
 p.driver.chartStudyVisibility=(state,active)=>({
  choices:[{t:'ema',name:'EMA 20'},{t:'rsi',name:'RSI 14'}],
  apply(group){
   assert.ok(active());
   changes.push(group);
   return {ok:true,text:'Updated indicators',undo(){if(!active())return false;changes.push('undo');return true;}};
  }
 });
 return {...chat,changes};
}
test('visibility actions run together and support one undo by button or conversation',async()=>{
 for(const mode of ['button','undo that','undo indicators','undo last indicator change']){
  const {ask,changes,buttons,p}=await visibilityChat();
  await ask('hide EMA and remove RSI');
  const button=buttons.at(-1);
  assert.equal(button.textContent,'Undo indicators');
  if(mode==='button')button.onclick();
  else await ask(mode);
  assert.equal(button.disabled,true);
  button.onclick();
  assert.deepEqual(changes,[[{index:0,action:'hide'},{index:1,action:'remove'}],'undo']);
  assert.deepEqual(p.drawn,[]);
 }
});
test('stale visibility prompts, unrelated corrections and mixed commands never dispatch a change',async()=>{
 for(const q of ['show EMA and sell','hide EMA and close my order','remove all indicators','make that 12']){
  const {ask,changes}=await visibilityChat();
  assert.equal(await ask(q),null,q);
  assert.deepEqual(changes,[]);
 }
 const {p,changes,ask}=await visibilityChat();
 const intent=p.env.existingStudyRequest('show RSI and hide EMA',p.api);
 p.env.onDesk=()=>null;
 await p.env.chartMarkupTurn('show RSI and hide EMA',intent);
 assert.deepEqual(changes,[]);
});
test('a failed visibility operation has no undo and a retry starts from fresh chart state',async()=>{
 const {ask,changes,p,buttons}=await visibilityChat();
 const driver=p.driver.chartStudyVisibility;
 p.driver.chartStudyVisibility=(...args)=>({...driver(...args),apply:()=>({ok:false,text:'Panel changed'})});
 const count=buttons.length;
 await ask('hide EMA and RSI');
 assert.match(p.messages.at(-1)[1],/Panel changed/);
 assert.equal(buttons.length,count);
 p.driver.chartStudyVisibility=driver;
 await ask('hide EMA and RSI');
 assert.equal(changes.length,1);
 p.env.chartMarkupTurn.saved.expires=0;
 assert.match((await ask('undo indicators')).panelError,/expired/);
 assert.equal(changes.length,1);
});

test('a mixed request binds a correction to the new slot after removing an earlier study',async()=>{
 const {ask,p,changes,buttons}=await visibilityChat();
 const info={ok:true,text:'Updated EMA 30',undo:()=>true,editedIndices:[0],nativeChoices:[
  {t:'ema',name:'EMA 30',fields:['length'],adjust(inputs){changes.push(inputs[0].value);return {ok:true,text:'Updated EMA 35',undo:()=>true};}}
 ]};
 p.driver.chartStudyVisibility=()=>({
  choices:[{t:'wma',name:'WMA 30'},{t:'ema',name:'EMA 20'},{t:'rsi',name:'RSI 14'}],
  apply(group){changes.push(group);return info;}
 });
 const count=buttons.length;
 await ask('change EMA to 30, hide RSI and remove WMA');
 assert.equal(buttons.length,count+1);
 await ask('make that 35');
 assert.deepEqual(changes,[[{index:1,action:'edit',inputs:[{field:'length',value:30}]},{index:2,action:'hide'},{index:0,action:'remove'}],35]);
 assert.deepEqual(p.drawn,[]);
});
test('mixed study changes undo as one unit and do not guess when the edited study is hidden',async()=>{
 for(const command of ['show RSI and change EMA to 50','change EMA to 30 and hide RSI']){
  const {ask,changes,buttons}=await visibilityChat();
  await ask(command);
  assert.equal(changes.length,1);
  assert.equal(await ask('make that 35'),null);
  buttons.at(-1).onclick();
  assert.deepEqual(changes.slice(1),['undo']);
 }
 const {ask,changes}=await visibilityChat();
 await ask('hide RSI then change EMA to 50');
 await ask('undo indicators');
 assert.deepEqual(changes.slice(1),['undo']);
});
test('mixed edits neither dispatch partial requests nor pick one of two actions on the same study',async()=>{
 for(const q of ['change EMA to 20 and hide RSI then sell','hide RSI and set EMA to 10 and remove EMA','change EMA to 20 and hide RSI and remove unknown']){
  const {ask,changes}=await visibilityChat();
  assert.equal(await ask(q),null,q);
  assert.deepEqual(changes,[]);
 }
});

async function duplicateChat(){
 const chat=await visibilityChat(),{p}=chat;
 const view=p.driver.chartStudyVisibility;
 p.driver.chartStudyVisibility=(...args)=>({...view(...args),choices:[
  {t:'ema',name:'EMA 20'},{t:'rsi',name:'RSI 14'},{t:'ema',name:'EMA 100'}]});
 return chat;
}
test('replacement choices preserve original indices and accept a name, ordinal or button only once',async()=>{
 for(const mode of ['EMA 100','the second one','button','cancel','expired','other']){
  const {p,ask,changes,buttons}=await duplicateChat();
  await ask('replace EMA with SMA 50');
  assert.deepEqual(changes,[]);
  assert.deepEqual(buttons.slice(-3).map(b=>b.textContent),['1. EMA 20','2. EMA 100','Cancel']);
  const button=buttons.at(-2);
  if(mode==='button')await button.onclick();
  else if(mode==='expired'){
   p.env.chartMarkupTurn.saved.expires=0;
   assert.match((await ask('the second one')).panelError,/expired/);
  }else await ask(mode);
  assert.equal(button.disabled,true);
  await button.onclick();
  const applied=['EMA 100','the second one','button'].includes(mode);
  assert.deepEqual(structuredClone(changes),applied?[[{index:2,action:'replace',study:{t:'sma',n:50}}]]:[],mode);
 }
});
test('a replacement correction edits the newly visible study after a mixed change',async()=>{
 const {ask,p,changes}=await visibilityChat();
 const view=p.driver.chartStudyVisibility;
 p.driver.chartStudyVisibility=(...args)=>({...view(...args),apply(group){
  changes.push(group);
  return {ok:true,text:'Replaced EMA with SMA',undo:()=>true,editedIndices:[0],
   nativeChoices:[{t:'sma',name:'SMA 50',fields:['length'],adjust(inputs){
    changes.push(inputs[0].value);
    return {ok:true,text:'Updated SMA 35',undo:()=>true};
   }}]};
 }});
 await ask('replace EMA with SMA 50 and hide RSI');
 await ask('make that 35');
 assert.deepEqual(changes,[[{index:0,action:'replace',study:{t:'sma',n:50}},{index:1,action:'hide'}],35]);
});
test('ambiguity in a compound replacement cannot dispatch only the visibility change',async()=>{
 const {changes,ask,buttons}=await duplicateChat();
 const count=buttons.length;
 assert.equal(await ask('replace EMA with SMA 50 and hide RSI'),null);
 assert.deepEqual(changes,[]);
 assert.equal(buttons.length,count);
 await ask('remove EMA');
 await ask('EMA 20');
 assert.deepEqual(structuredClone(changes),[[{index:0,action:'remove'}]]);
});

test('mixed additions wait for duplicate selection and run once against the original slots',async()=>{
 for(const mode of ['button','name','cancel','expired']){
  const {p,ask,changes,buttons}=await duplicateChat();
  await ask('add SMA 50 and hide EMA');
  assert.deepEqual(changes,[]);
  assert.deepEqual(buttons.slice(-3).map(x=>x.textContent),['1. EMA 20','2. EMA 100','Cancel']);
  const second=buttons.at(-2);
  if(mode==='button')await second.onclick();
  if(mode==='name')await ask('EMA 100');
  if(mode==='cancel')await ask('never mind');
  if(mode==='expired'){
   p.env.chartMarkupTurn.saved.expires=0;
   assert.match((await ask('the second one')).panelError,/expired/);
  }
  assert.ok(second.disabled);
  await second.onclick();
  const expected=[[{action:'add',study:{t:'sma',n:50}},{action:'hide',index:2}]];
  assert.deepEqual(structuredClone(changes),['button','name'].includes(mode)?expected:[],mode);
 }
});
test('correction binds to the added study after earlier slots are removed',async()=>{
 const {ask,p,changes}=await visibilityChat();
 const view=p.driver.chartStudyVisibility;
 p.driver.chartStudyVisibility=(...args)=>({...view(...args),apply(group){
  changes.push(group);
  return {ok:true,text:'Added SMA 50',undo:()=>true,editedIndices:[1],nativeChoices:[
   {t:'rsi',name:'RSI 14',fields:['length'],adjust(){assert.fail('RSI must not change');}},
   {t:'sma',name:'SMA 50',fields:['length'],adjust(inputs){
    changes.push(inputs[0].value);
    return {ok:true,text:'Updated SMA 35',undo:()=>true};
   }}]};
 }});
 await ask('remove EMA and add SMA 50');
 await ask('make that 35');
 assert.deepEqual(changes,[[{index:0,action:'remove'},{action:'add',study:{t:'sma',n:50}}],35]);
});
test('pure additions and drawings stay with their own handlers and invalid mixed requests do not modify studies',async()=>{
 for(const q of ['add SMA 50','add EMA 100 then draw Fibonacci','add SMA 50 and hide RSI then sell','add SMA 50 and remove RSI and hide RSI','add SMA 50 and hide unknown']){
  const {ask,changes}=await visibilityChat();
  assert.equal(await ask(q),null,q);
  assert.deepEqual(changes,[]);
 }
});

test('mixed drawings run on the active chart in order and provide separate undo buttons',async()=>{
 const {p,changes,ask,buttons}=await visibilityChat();
 const before=p.calls.length;
 await ask('hide RSI, change EMA to 30, then draw Fibonacci and mark support and resistance');
 assert.deepEqual(changes,[[{index:1,action:'hide'},{index:0,action:'edit',inputs:[{field:'length',value:30}]}]]);
 assert.equal(p.drawn.length,2);
 assert.deepEqual(p.undo,['Undo Fibonacci','Undo support and resistance']);
 assert.equal(buttons.at(-1).textContent,'Undo indicators');
 assert.equal(p.calls.length,before);
 assert.equal(p.env.busy,false);
});
test('failed drawing preflight and rejected indicators leave no partial actions',async()=>{
 for(const phase of ['invalid','reject','replay']){
  const {p,changes,ask}=await visibilityChat();
  if(phase==='invalid')p.api.directDrawing=()=>[{do:'other'}];
  if(phase==='replay')p.cx.replay=()=>true;
  if(phase==='reject'){
   const view=p.driver.chartStudyVisibility;
   p.driver.chartStudyVisibility=(...args)=>({...view(...args),apply:()=>({ok:false,text:'No room'})});
  }
  await ask('hide RSI then draw Fibonacci');
  assert.deepEqual(changes,[],phase);
  assert.deepEqual(p.drawn,[],phase);
  assert.equal(p.env.busy,false);
 }
});
test('a failed third drawing reverses only new layers in reverse order, then restores studies',async()=>{
 const {p,changes,ask}=await visibilityChat();
 let n=0;
 p.api.run=async()=>++n===3?{ok:false,text:'Missing swing'}:{ok:true,n};
 p.api.drawingUndo=r=>()=>{changes.push(r.n);return {ok:true};};
 await ask('hide RSI then draw Fibonacci then mark support and resistance then draw a box');
 assert.deepEqual(changes.slice(1),[2,1,'undo']);
 assert.match(p.messages.at(-1)[1],/Missing swing.*Previous indicators restored/);
 assert.deepEqual(p.undo,[]);
 assert.equal(p.env.busy,false);
});
test('an interrupted request keeps recovery buttons when the original chart is unavailable',async()=>{
 const {p,changes,ask,buttons}=await visibilityChat();
 p.api.run=async()=>{p.env.document.hidden=true;return {ok:true};};
 p.api.drawingUndo=()=>()=>({ok:false});
 await ask('hide RSI then draw Fibonacci');
 assert.equal(changes.length,1);
 assert.match(p.messages.at(-1)[1],/Check the original chart.*remaining drawings/);
 assert.deepEqual(p.undo,['Undo Fibonacci']);
 assert.equal(buttons.at(-1).textContent,'Undo indicators');
 assert.equal(p.env.busy,false);
});
test('choosing one copy retains the pending drawing and cancellation touches nothing',async()=>{
 for(const pick of ['cancel','the second one']){
  const {p,changes,ask}=await duplicateChat();
  await ask('hide EMA and draw Fibonacci');
  assert.deepEqual(changes,[]);
  assert.deepEqual(p.drawn,[]);
  await ask(pick);
  assert.deepEqual(structuredClone(changes),pick==='cancel'?[]:[[{index:2,action:'hide'}]]);
  assert.equal(p.drawn.length,pick==='cancel'?0:1);
 }
});

const orderedCommand='draw Fibonacci then hide RSI then draw a box then change EMA to 30';
async function orderedChat(mode){
 const chat=await visibilityChat(),{p}=chat,events=[];
 const view=p.driver.chartStudyVisibility;
 p.driver.chartStudyVisibility=(...args)=>({...view(...args),prepareSequence(groups){
  if(mode==='invalid')return null;
  return groups.map(([{action}],i)=>()=>{
   events.push(action);
   if(i===1&&mode==='reject')return {ok:false,text:'Changed grid.'};
   return {ok:true,text:action+'.',undo(){events.push('undo '+action);return true;}};
  });
 }});
 p.api.run=async plan=>{
  const kind=plan[0].kind;
  events.push(kind);
  if(mode==='switch')p.state.frame='4h';
  return {ok:true,kind};
 };
 p.api.drawingUndo=r=>()=>{events.push('undo '+r.kind);return {ok:true};};
 return {...chat,events};
}
test('ordered actions respect the chart state between drawings and undo the indicator steps as a group',async()=>{
 const {ask,p,events,buttons}=await orderedChat();
 await ask(orderedCommand);
 assert.deepEqual(events,['fib','hide','box','edit']);
 assert.deepEqual(p.undo,['Undo Fibonacci','Undo a box']);
 assert.match(p.messages.at(-1)[1],/Fibonacci.*hide.*box.*edit/);
 buttons.at(-1).onclick();
 assert.deepEqual(events.slice(4),['undo edit','undo hide']);
 assert.equal(buttons.at(-1).disabled,true);
 assert.equal(p.env.busy,false);
});
test('a later study failure restores both drawings and all earlier study changes',async()=>{
 const {ask,p,events}=await orderedChat('reject');
 await ask(orderedCommand);
 assert.deepEqual(events,['fib','hide','box','edit','undo box','undo fib','undo hide']);
 assert.match(p.messages.at(-1)[1],/Changed grid.*Previous indicators restored/);
 assert.deepEqual(p.undo,[]);
 assert.equal(p.env.busy,false);
});
test('invalid sequences and changes of panel cannot dispatch later actions',async()=>{
 for(const mode of ['invalid','switch']){
  const {ask,p,events}=await orderedChat(mode);
  await ask(orderedCommand);
  assert.deepEqual(events,mode==='switch'?['fib','undo fib']:[]);
  assert.equal(p.env.busy,false);
 }
});
