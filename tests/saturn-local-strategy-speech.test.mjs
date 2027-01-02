import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import strategy from '../assets/saturn-strategy.js';
import voice from '../assets/saturn-voice.js';

const source=name=>readFileSync(new URL('../assets/'+name+'.js',import.meta.url),'utf8');
const host=source('global-companion'),live=source('companion-live');
// Execute the transcript fix, the live host handoff, and the actual strategy
// route in ask(). No microphones, network, accounts or browser state.
const fix=live.split('\n').find(line=>line.includes('read.text=root.AureumSaturnVoice.fix'));
const start=host.indexOf('async function ask(q,voiceCheck=');
const end=host.indexOf('window.AureumSaturnStrategy?.release?.(petWorld);',start);
const from=host.indexOf('ask:(q,check,routineVoice)=>{',host.indexOf('live=window.AureumCompanionLive?.mount'));
const until=host.indexOf(',stop:stopActive',from);
assert.ok(from>=0&&until>from);
const handoff=host.slice(from+4,until);
const check=live.slice(live.indexOf('const check=guard||submitting?'),live.indexOf('  measuring=timing?',live.indexOf('const check=guard||submitting?')));
assert.ok(fix&&start>=0&&end>start&&check.trimEnd().endsWith(';'));

async function saved(){
 const raw='Gold, 1h.\n- Buy when the close is above the previous candle high.';
 const libraryApi=async req=>req.action==='companionList'?{files:[{id:'a',name:'guide.md',indexed:true}]}:{id:'a',text:raw};
 const now=Date.UTC(2026,1,11,15,30);
 let data={},reads=0;
 const petWorld={
   load:()=>structuredClone(data),save:x=>{data=structuredClone(x);},now:()=>now,
   chartState:()=>({market:'xau',frame:'1h',activeChart:1,ready:true}),
   drawingChart:()=>({replay:()=>false}),
   candles:async()=>{
     const last=++reads===1?2005:2020;
     const end=Math.floor(now/3600000)*3600;
     return Array.from({length:45},(_,i)=>({time:end-(45-i)*3600,open:2000,low:1995,high:i===44?2025:2010,close:i===44?last:2000}));
   }
 };
 const direct=q=>strategy.turn(q,petWorld,libraryApi).run();
 await direct('read my strategy');
 assert.match((await direct('approve the rules')).text,/Approved: 1 rule/);
 assert.match((await direct('check my strategy')).text,/NOT MET/);
 const replies=[],noop=()=>{};
 const context={root:{AureumSaturnVoice:voice},window:{AureumSaturnStrategy:strategy},petWorld,libraryApi,
  guard:null,submitting:null,vault:{showChat:noop},localOnly:{checked:false},identityReady:true,disposed:false,
  busy:false,live:null,moods:null,brain:null,careMute:false,clearBacktest:noop,pendingDeparture:noop,
  strategyEpoch:1,handoffGeneration:0,clearPageRun:noop,clearRecovery:noop,reader:null,input:{},working:noop,
  message:(role,msg)=>{if(role==='assistant')replies.push(msg);},log:{},status:{}};
 const runner=host.slice(host.indexOf(' async function stoppable('),host.indexOf(' const retryPage=element('));
 const say=runInNewContext('let activeStop;'+runner+host.slice(start,end)+'}\nconst H={ask:'+handoff+'};\n(async text=>{const read={text};'+fix+'\n'+check+'\nawait H.ask(read.text,check);})',context);
 return {async ask(text){replies.length=0;await say(text);return replies[0];},reads:()=>reads,context};
}

test('spoken numbers resolve against existing checked rules only',async()=>{
 const p=await saved();
 assert.match(await p.ask('why rule one'),/Rule 1 NOT MET.*2005.*2010/i);
 assert.match(await p.ask('explain rule number two'),/No rule 2/i);
 assert.equal(p.reads(),1);
});
test('spoken rerun refreshes data once and comparison reuses both readings',async()=>{
 const p=await saved();
 assert.match(await p.ask('check it again'),/Rule 1 .*MET.*2020/is);
 assert.equal(p.reads(),2);
 const answer=await p.ask('what changed since the last check');
 assert.match(answer,/NOT MET.*→ MET/);
 assert.match(answer,/Before:.*2005.*Now:.*2020/is);
 assert.equal(p.reads(),2);
});
test('page-only mode prevents voice followups from using private strategy data',async()=>{
 const p=await saved();
 p.context.localOnly.checked=true;
 for(const q of ['why rule one','explain rule number two','check it again','what changed since the last check']){
   assert.equal(await p.ask(q),undefined);
 }
 assert.equal(p.reads(),1);
});

test('microphone punctuation normalizes direct drawings without modifying guarded speech or questions',()=>{
 const calls=[],context={disposed:false,identityReady:true,busy:false,vault:{showChat(){}},ask:(...args)=>calls.push(args)};
 const send=runInNewContext('('+handoff+')',context);
 const checked={intent:'review'};
 send('Mark liquidity?');
 send('Draw supply and demand？');
 send('What is demand?');
 send('Mark liquidity?',checked);
 send('Do not mark supply?');
 const voice={preview:{}};
 send('Mark liquidity?',undefined,voice);
 assert.deepEqual(calls,[
  ['Mark liquidity',undefined,null,undefined],['Draw supply and demand',undefined,null,undefined],
  ['What is demand?',undefined,null,undefined],['Mark liquidity?',checked,null,undefined],
  ['Do not mark supply?',undefined,null,undefined],['Mark liquidity',undefined,null,voice]
 ]);
});
