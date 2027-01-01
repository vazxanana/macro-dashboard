import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import proactive from '../assets/saturn-proactive.js';

const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const look=src.slice(src.indexOf(' async function lookAhead(){'),src.indexOf(' const headsEvery='));
function fixture(){
 const now=Date.UTC(2026,4,5,12),messages=[];
 const disk=new Map([['ms-acct','{"u":"alice"}']]);
 const storage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)};
 const panel={market:'xau',frame:'1h',activeChart:1};
 const state={replay:false,loaded:true,reads:0};
 const cx={market:()=>panel.market,interval:()=>panel.frame,replay:()=>state.replay,smartBars:()=>state.loaded?[{}]:[]};
 const ctx={localStorage:storage,who:{u:'alice'},identityReady:true,disposed:false,document:{hidden:false},
  coach:null,brain:null,talk:null,live:null,session:null,busy:false,heads:{hidden:true},input:{value:''},
  window:{AureumPetDesk:{soon:async()=>null}},chartPage:true,context:()=>panel,
  petWorld:{drawingChart:()=>cx,shown:()=>panel.market},speakUp:text=>messages.push(text)};
 const world={alerts:()=>[],lines:()=>[],events:()=>[],journal:()=>[],
  accountAlerts:()=>({u:'alice',alerts:[{id:'one',u:'alice',k:'xau',p:105,d:'a',active:true,muted:false}]}),
  async candles(k,tf){
   state.reads++;await Promise.resolve();state.change?.();
   return tf==='1m'?[{time:now/1000-30,close:100}]:Array(10).fill({high:120,low:80});
  }};
 ctx.proactive=proactive.create({u:'alice',world,store:()=>storage,now:()=>now,desk:{key:k=>k,name:()=> 'Gold'}});
 return {ctx,state,panel,disk,messages,run:runInNewContext(look+';lookAhead',ctx)};
}
test('a stable ready panel delivers one remark and observes its daily cooldown',async()=>{
 const p=fixture();await p.run();await p.run();
 assert.equal(p.messages.length,1);assert.match(p.messages[0],/Gold is at/);
});
for(const [reason,change] of Object.entries({
 market:p=>p.panel.market='eurusd',frame:p=>p.panel.frame='15m',panel:p=>p.panel.activeChart=2,
 loading:p=>p.panel.ready=false,replay:p=>p.state.replay=true,empty:p=>p.state.loaded=false,
 identity:p=>p.ctx.who.u='bob',storage:p=>p.disk.set('ms-acct','{"u":"bob"}'),logout:p=>p.disk.delete('ms-acct'),
 missing:p=>p.ctx.petWorld.drawingChart=()=>null
})){
 test(reason+' during a quote read suppresses the alert without consuming the day',async()=>{
  const p=fixture();p.state.change=()=>change(p);await p.run();
  assert.ok(p.state.reads>0);assert.deepEqual(p.messages,[]);
  assert.ok(!JSON.parse(p.disk.get('aureum.saturn.proactive.v1:alice')||'{}').day);
 });
}
test('already loading or replaying charts do not start a quote read',async()=>{
 for(const change of [p=>p.panel.ready=false,p=>p.state.replay=true,p=>p.state.loaded=false]){
  const p=fixture();change(p);await p.run();assert.equal(p.state.reads,0);
 }
});
test('the final display check catches a panel switch after the suggestion resolves',async()=>{
 const p=fixture();
 p.ctx.proactive={suggest:async({free})=>{assert.equal(free(),true);p.panel.activeChart=2;return 'stale';}};
 await p.run();assert.deepEqual(p.messages,[]);
});
test('nonchart market changes also cancel a pending delivery',async()=>{
 const p=fixture();p.ctx.chartPage=false;p.state.change=()=>p.panel.market='nas100';await p.run();
 assert.ok(p.state.reads>0);assert.deepEqual(p.messages,[]);
});
test('an immediate price explanation belongs to its original panel only',async()=>{
 const p=fixture();await p.run();
 assert.match(p.ctx.proactive.heard('why this alert?').text,/Gold/);
 p.panel.activeChart=2;
 assert.equal(p.ctx.proactive.heard('why this alert?'),null);
 p.panel.activeChart=1;
 assert.equal(p.ctx.proactive.heard('why this alert?'),null);
});
