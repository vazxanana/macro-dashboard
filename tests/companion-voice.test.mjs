import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src=fs.readFileSync('assets/companion-avatar.js','utf8');
const ctx={window:{}};
vm.runInNewContext(src.replace('Object.freeze({make,attach,','Object.freeze({spokenBrief,make,attach,'),ctx);
const {spokenBrief,nextIdea,asksForIdea}=ctx.window.AureumCompanionAvatar;
test('brief preserves percentages and skips code, links and long tails',()=>{
 const line=spokenBrief('XAUUSD M15 · -1.25%. [Details](https://secret.invalid). '+String.fromCharCode(96).repeat(3)+'pine\nstrategy.entry("secret")');
 assert.match(line,/gold against the dollar 15 minutes, -1\.25 percent/);
 assert.doesNotMatch(line,/secret/);
 assert.ok(spokenBrief('word '.repeat(400)).length<400);
});
test('ideas use the current run state before old metrics',()=>{
 assert.match(nextIdea({running:true,stale:true}),/finish/);
 assert.match(nextIdea({stale:true,count:0}),/changed/);
 assert.match(nextIdea({count:0}),/no closed/);
 assert.match(nextIdea({count:3}),/3 closed/);
 assert.match(nextIdea({page:'X Charts',indicators:['EMA']}),/EMA/);
 assert.equal(asksForIdea('What should we do next?'),true);
 assert.equal(asksForIdea('run backtest'),false);
});

test('only a successful local preview unlocks speech and hidden chat cancels it',()=>{
 const events=new EventTarget(),calls=[];
 class Element extends EventTarget{
  constructor(){super();this.children=[];this.dataset={};this.isConnected=true;}
  append(...els){this.children.push(...els);}
  prepend(el){this.children.unshift(el);}
  setAttribute(k,v){this[k]=v;}
  querySelector(){return null;}
  replaceChildren(...els){this.children=els;this.value=els[0]?.value||'';this.selectedOptions=els;}
  add(el){this.append(el);}
 }
 const synth=new EventTarget();
 synth.getVoices=()=>[{voiceURI:'net',name:'Remote',localService:false,lang:'en-GB'},{voiceURI:'device',localService:true,name:'Natural',lang:'en-GB'}];
 synth.speak=u=>calls.push(u);
 synth.cancel=()=>calls.push('stop');
 let observe;
 const doc=new Element(),root=new Element(),panel=new Element(),badge=new Element();
 doc.createElement=()=>new Element();
 const scope={window:events,document:doc,SpeechSynthesisUtterance:class{constructor(text){this.text=text;}},
  Option:class{constructor(name,value){this.textContent=name;this.value=value;}},
  MutationObserver:class{constructor(fn){observe=fn;}observe(){}disconnect(){}},
  setTimeout,clearTimeout};
 events.speechSynthesis=synth;events.SpeechSynthesisUtterance=scope.SpeechSynthesisUtterance;
 vm.runInNewContext(src.replace('Object.freeze({make,attach,','Object.freeze({mountVoice,make,attach,'),scope);
 const voice=events.AureumCompanionAvatar.mountVoice(root,panel,badge);
 try{
  const box=badge.children[1];box.open=true;box.ontoggle();
  const [select,,preview,auto,replay]=box.children[1].children;
  assert.equal(select.children.length,1);
  assert.equal(auto.disabled,true);
  voice.reply('No autoplay.');assert.equal(calls.length,0);
  preview.onclick();assert.equal(calls[0].voice.voiceURI,'device');
  calls[0].onend();assert.equal(auto.disabled,false);
  replay.onclick();assert.equal(calls[1].text,'No autoplay.');
  panel.hidden=true;observe();assert.equal(calls.at(-1),'stop');
  voice.reset();assert.equal(replay.disabled,true);
 }finally{voice.dispose();}
});

test('companion explains dependence on one winner and avoids misleading comparisons',()=>{
 const {runInsight}=ctx.window.AureumCompanionAvatar;
 const run={market:'Gold',frame:'M15',n:500,t0:100,t1:200,trades:[{R:4},{R:-2},{R:-1}]};
 assert.match(runInsight(run).detail,/Without it, -3.00 R/);
 assert.match(runInsight({...run,trades:[]}).text,/No trades closed/);
 assert.match(runInsight({...run,unratedTrades:[{}]}).text,/no defined initial risk/);
 const next={...run,executionCount:30,stats:{mean:0.4,maxDD:6}};
 const previous={...run,stats:{mean:0.2,maxDD:3}};
 assert.match(runInsight(next,previous).text,/drawdown got deeper/);
 assert.doesNotMatch(runInsight(next,{...previous,t0:99}).text,/drawdown got deeper/);
});
test('chart suggestions react to a change, not a price tick or an unloaded chart',()=>{
 const {viewInsight}=ctx.window.AureumCompanionAvatar;
 const before={page:'X Charts',market:'Gold',frame:'M15',indicators:[]};
 assert.equal(viewInsight(before,{...before,quote:'100'}),null);
 assert.equal(viewInsight(before,{...before,ready:false,frame:'M5'}),null);
 assert.match(viewInsight(before,{...before,frame:'M5'}).text,/M15 to M5/);
 assert.match(viewInsight(before,{...before,indicators:['EMA']}).text,/added EMA/);
});

test('early discovery is frozen before examining later trades, crossing trades excluded',()=>{
 const {investigate}=ctx.window.AureumCompanionAvatar;
 const trades=Array.from({length:60},(_,i)=>({dir:i%2?1:-1,t0:1000+i*2,t1:1001+i*2,R:i%2?1:-0.5}));
 const check=()=>investigate({trades}).angles.find(a=>a.topic==='split');
 assert.match(check().text,/same group led/);
 trades[1].t1=trades[36].t0;
 for(const t of trades.slice(36))t.R*=-1;
 const result=check();assert.match(result.text,/disappeared/);
 assert.match(result.detail,/longs 1.00 R \(17\)/);
 trades[2].partial=true;assert.equal(check(),undefined);
});
test('day dependence and higher costs use actual net R and avoid invented fees',()=>{
 const {investigate}=ctx.window.AureumCompanionAvatar;
 const trades=Array.from({length:20},(_,i)=>({R:i<4?2:-0.4,costR:0.2,t0:86400*(1+Math.floor(i/4))}));
 const angles=()=>investigate({trades}).angles;
 assert.match(angles().find(a=>a.topic==='day').detail,/-6.40 R/);
 assert.match(angles().find(a=>a.topic==='cost').text,/-0.40 R/);
 delete trades[0].costR;assert.ok(!angles().some(a=>a.topic==='cost'));
 assert.equal(investigate({trades,unratedTrades:[{}]}).angles.length,1);
});
test('sweep comparison excludes the forming bar and rejects invalid time series',()=>{
 const {sweepStudy,questionKind}=ctx.window.AureumCompanionAvatar;
 const bars=Array.from({length:320},(_,i)=>({time:100000+i*60,low:9,high:i%20===12?13:11,close:i%20===12?(i%40===12?10.5:12):10}));
 const a=sweepStudy(bars,'XAUUSD M5');
 assert.match(a.text,/8 of 8/);
 bars.at(-1).high=4000;
 assert.deepEqual(sweepStudy(bars,'XAUUSD M5'),a);
 bars[100].time=0;assert.equal(sweepStudy(bars,'XAUUSD M5'),null);
 assert.equal(questionKind('What would prove you wrong?'),'challenge');
 assert.equal(questionKind('show me the numbers'),'detail');
 assert.equal(questionKind('run backtest'),'');
});

test('uses configured cutoff rather than learning from the later period',()=>{
 const trades=Array.from({length:60},(_,i)=>({dir:i%2?1:-1,t0:1000+i*2,t1:1001+i*2,R:i%2?1:-0.5}));
 const report=ctx.window.AureumCompanionAvatar.investigate({trades,cutTime:1040,inSample:{mean:0.25,n:20},outSample:{mean:-0.3,n:40}});
 assert.equal(report.topic,'holdout');
 assert.match(report.angles.find(a=>a.topic==='split').detail,/longs 1.00 R \(10\)/);
 assert.match(report.angles.find(a=>a.topic==='split').detail,/configured cutoff/);
});

test('spoken labels preserve names inside paths and distinguish time from chart modifiers',()=>{
 const {pronounceMarkets,spokenFrames}=ctx.window.AureumCompanionAvatar;
 assert.equal(pronounceMarkets('XAUUSD, NQ, /NQ and @DXY'),'gold against the dollar, N Q, /NQ and @DXY');
 assert.equal(spokenFrames('M15 chart, 15m, @M15, H1/H4'),'15 minute chart, 15 minutes, @M15, 1 hour and 4 hours');
});
