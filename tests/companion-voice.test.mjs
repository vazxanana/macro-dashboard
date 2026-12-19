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
 assert.match(line,/gold against the dollar 15 minute, -1.25 percent/);
 assert.doesNotMatch(line,/secret/);
 assert.ok(spokenBrief('word '.repeat(400)).length<400);
});
test('ideas use the current run state before old metrics',()=>{
 assert.match(nextIdea({running:true,stale:true}),/finish/);
 assert.match(nextIdea({stale:true,count:0}),/changed/);
 assert.match(nextIdea({count:0}),/no closed/);
 assert.match(nextIdea({count:3}),/3 closed/);
 assert.match(nextIdea({page:'Charts Pro',indicators:['EMA']}),/EMA/);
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
 const before={page:'Charts Pro',market:'Gold',frame:'M15',indicators:[]};
 assert.equal(viewInsight(before,{...before,quote:'100'}),null);
 assert.equal(viewInsight(before,{...before,ready:false,frame:'M5'}),null);
 assert.match(viewInsight(before,{...before,frame:'M5'}).text,/M15 to M5/);
 assert.match(viewInsight(before,{...before,indicators:['EMA']}).text,/added EMA/);
});
