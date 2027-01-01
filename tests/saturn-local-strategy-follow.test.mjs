import {test} from 'node:test';
import assert from 'node:assert/strict';
import strategy from '../assets/saturn-strategy.js';

async function checked(){
 const doc='Gold, 1h.\n- Buy when the close is above the previous candle high.';
 const api=async b=>b.action==='companionList'?{files:[{id:'f',name:'plan.md',indexed:true}]}:{id:'f',text:doc};
 const chart={market:'xau',frame:'1h',activeChart:1,ready:true};
 let now=Date.UTC(2026,1,11,15,30),saved={},reads=0,close=2005;
 const env={now:()=>now,load:()=>structuredClone(saved),save:v=>{saved=structuredClone(v);},
  chartState:()=>({...chart}),drawingChart:()=>({replay:()=>false}),
  candles:async()=>{
   reads++;
   const end=Math.floor(now/3600000)*3600;
   return Array.from({length:50},(_,i)=>({time:end-(50-i)*3600,open:2000,low:1990,
    high:i===49?Math.max(2010,close+1):2010,close:i===49?close:2005}));
  }};
 const say=async q=>strategy.turn(q,env,api)?.run();
 await say('read my strategy');
 assert.match((await say('approve the rules')).text,/Approved: 1 rule/);
 assert.match((await say('check my strategy')).text,/Rule 1 .*NOT MET/);
 assert.equal(reads,1);
 return {env,say,chart,reads:()=>reads,advance:ms=>now+=ms,setClose:value=>close=value};
}

for(const q of ['what is missing?','why rule 1?']){
 test(q+' explains the actual failed condition from the last check',async()=>{
  const p=await checked();p.setClose(2020);
  const r=await p.say(q);assert.ok(r?.text);
  assert.match(r.text,/previous (?:candle.{0,3} )?high/i);
  assert.match(r.text,/2005/);assert.match(r.text,/2010/);
  assert.equal(p.reads(),1);
 });
}
test('check again reads fresh candles and reports the new result',async()=>{
 const p=await checked();p.advance(60000);p.setClose(2020);
 const r=await p.say('check again');assert.ok(r?.text);
 assert.equal(p.reads(),2);assert.match(r.text,/Rule 1 .*MET/);assert.doesNotMatch(r.text,/NOT MET/);
 assert.match(r.text,/2020/);
});
for(const [reason,change] of Object.entries({
 release:p=>strategy.release(p.env),
 market:p=>p.chart.market='eurusd',
 frame:p=>p.chart.frame='15m',
 panel:p=>p.chart.activeChart=2,
 expiry:p=>p.advance(300001)
})){
 test(reason+' retires implicit evidence and repeat requests',async()=>{
  for(const q of ['why rule 1?','what is missing?','check again']){
   const p=await checked();change(p);
   const r=await p.say(q);
   assert.doesNotMatch(r?.text||'',/2005|2010|NOT MET|previous high/i,q);
   assert.equal(p.reads(),1,q);
  }
 });
}
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
test('chat form routes a recent rule question to strategy and preserves the page-only gate',async()=>{
 const p=await checked(),sent=[];
 const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const submit=src.slice(src.indexOf('function typedLibraryFollowup('),src.indexOf('\n',src.indexOf('form.onsubmit=')));
 const ctx={vault:true,window:{AureumSaturnStrategy:strategy},petWorld:p.env,localOnly:{checked:false},
  reading:{contains:()=>false},reviewSession:null,busy:false,disposed:false,identityReady:true,panel:{hidden:false},document:{hidden:false},
  input:{value:'why rule 1?'},live:null,form:{},status:{},pet:{},close:{},ask:q=>sent.push(q)};
 runInNewContext(submit,ctx);
 const send=()=>ctx.form.onsubmit({preventDefault(){}});
 send();assert.deepEqual(sent,['why rule 1?']);
 ctx.localOnly.checked=true;send();assert.equal(sent.length,1);
});
test('a chart switch during the fetch suppresses the result and retires evidence',async()=>{
 const p=await checked(),original=p.env.candles;
 p.env.candles=async()=>{p.chart.activeChart=2;return original()};
 const answer=await p.say('check again');
 assert.equal(answer.ok,false);assert.doesNotMatch(answer.text,/2005|2010/);
 p.chart.activeChart=1;
 assert.equal(strategy.hasFollowup('what is missing?',p.env),false);
});
