// What the companion says unasked (assets/saturn-proactive.js): its sources, its limits and its off switch. Made-up data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const P=require('../assets/saturn-proactive.js'),Desk=require('../assets/pet-desk.js');
const NOW=Date.parse('2026-12-28T10:00:00Z'),DAY=864e5;
const desk={key:v=>Desk.marketIn(String(v||'').toLowerCase()),name:k=>Desk.called(k)};
const store=(seed={'ms-acct':JSON.stringify({u:'alice'})})=>{const m=new Map(Object.entries(seed));return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),m};};
// Synthetic owned rows arrive after opening unless old. Timing alone does not prove ownership.
function rig({alerts=[],lines=[],price=2645,events=[],journal=[],disk=store(),u='alice',age=60,old=false}={}){
 const t={now:NOW};let made=old;
 const world={alerts:()=>made?alerts.map(a=>({u,...a})):[],lines:()=>made?lines.map(p=>({u,k:'xau',p})):[],events:async()=>events,journal:async()=>journal,
  candles:async(k,tf)=>tf==='1m'?[{time:t.now/1000-age,close:price}]:Array.from({length:15},()=>({high:2660,low:2630,close:2645}))};
 const c=P.create({u,store:()=>disk,desk,world,now:()=>t.now});made=true;
 return {c,t,disk};
}
const ev=(mins,key='USD|CPI m/m')=>[{at:new Date(NOW+mins*6e4).toISOString(),key}];
const entry=(o={})=>({id:'e'+Math.random(),symbol:'XAUUSD',closedAt:new Date(NOW-DAY).toISOString(),...o});

test('near alert: names its source, says no buy or sell, once a day, not again for the level for a week',async()=>{
 const {c,t}=rig({alerts:[{k:'xau',p:2650}]});
 const s=await c.suggest({market:'XAUUSD'});
 assert.match(s,/2,650\.0/);assert.match(s,/From: your price alert/);assert.doesNotMatch(s,/\b(?:buy|sell)\b/i);
 assert.equal(await c.suggest({market:'xau'}),'');
 t.now+=DAY;assert.equal(await c.suggest({market:'xau'}),'');
});
test('a far alert, a shut market, another market or no chart say nothing',async()=>{
 assert.equal(await rig({alerts:[{k:'xau',p:2700}]}).c.suggest({market:'xau'}),'');
 assert.equal(await rig({alerts:[{k:'xau',p:2650}],age:3600}).c.suggest({market:'xau'}),'');
 assert.equal(await rig({alerts:[{k:'xau',p:2650}]}).c.suggest({market:'eurusd'}),'');
 assert.equal(await rig({alerts:[{k:'xau',p:2650}]}).c.suggest({}),'');
});
test('a line alert on the chart counts',async()=>{
 assert.match(await rig({lines:[2650]}).c.suggest({market:'xau'}),/chart line/);
});
test('release later today: tied to an alert or the open chart; the half-hour one is left to the older heads-up',async()=>{
 assert.match(await rig({events:ev(120),alerts:[{k:'xau',p:2900}]}).c.suggest({}),/USD CPI m\/m is due .*in 2h.*price alert on gold/si);
 assert.match(await rig({events:ev(120)}).c.suggest({market:'xau'}),/gold chart open/i);
 for(const events of [ev(20),ev(600),ev(120,'JPY|BoJ rate')])assert.equal(await rig({events}).c.suggest({market:'xau'}),'');
 assert.equal(await rig({events:ev(120)}).c.suggest({}),'');
});
test('journal: a repeated mark, else their own lesson; never a call to trade; other markets ignored',async()=>{
 const no=[entry({plan:'no'}),entry({plan:'no'}),entry({plan:'no'}),entry({plan:'yes'})];
 assert.match(await rig({journal:no}).c.suggest({market:'xau'}),/3 of your last 4 gold trades are marked “plan not followed”/i);
 assert.match(await rig({journal:[entry({lesson:'Wait for the retest.'})]}).c.suggest({market:'xau'}),/“Wait for the retest\.”/);
 assert.equal(await rig({journal:[entry({lesson:'Buy the dip next time'})]}).c.suggest({market:'xau'}),'');
 assert.equal(await rig({journal:[entry({symbol:'EURUSD',lesson:'Wait.'})]}).c.suggest({market:'xau'}),'');
 assert.equal(await rig({journal:[entry({lesson:'Old.',closedAt:new Date(NOW-40*DAY).toISOString()})]}).c.suggest({market:'xau'}),'');
});
test('quiet on the coach’s day, and while the moment passed',async()=>{
 const {c}=rig({alerts:[{k:'xau',p:2650}]});
 const today=Math.round(Date.UTC(2026,11,28)/DAY);
 assert.equal(await c.suggest({market:'xau',coachDay:today}),'');
 assert.equal(await c.suggest({market:'xau',free:()=>false}),'');
 assert.notEqual(await c.suggest({market:'xau'}),'');
});
test('off by words, stays off across visits, and on again only by words',async()=>{
 const disk=store(),args={alerts:[{k:'xau',p:2650}],disk};
 for(const words of ['stop volunteering','Please stop proactive remarks.','don’t speak unless I ask','no more suggestions','stop speaking up']){
  const a=rig({...args,disk:store()});assert.ok(a.c.heard(words),words);assert.equal(await a.c.suggest({market:'xau'}),'',words);
 }
 rig(args).c.heard('stop volunteering');assert.equal(await rig(args).c.suggest({market:'xau'}),'');
 assert.ok(rig(args).c.heard('turn remarks on'));assert.notEqual(await rig(args).c.suggest({market:'xau'}),'');
});
test('the general stop-reminding words silence this too and are left for their owners',async()=>{
 const a=rig({alerts:[{k:'xau',p:2650}]});
 assert.equal(a.c.heard('stop reminders'),null);assert.equal(await a.c.suggest({market:'xau'}),'');
});
test('ordinary sentences are not taken',()=>{
 const {c}=rig();
 for(const q of ['stop','not helpful','why that','stop the alert on gold','turn the alerts on','stop','turn off the ema','mute the chart sounds','stop the replay','remove the suggestions from my chart','what is gold doing'])assert.equal(c.heard(q),null,q);
});
test('dismiss drops that kind only, for good; why repeats the source',async()=>{
 const disk=store(),args={alerts:[{k:'xau',p:2650}],journal:[entry({lesson:'Wait.'})],disk};
 const a=rig(args);assert.match(await a.c.suggest({market:'xau'}),/price alert/);
 assert.match(a.c.heard('why did you say that').text,/price alert/);
 await a.c.suggest({});assert.match(a.c.heard('not helpful')?.text||'',/price alert remarks/);
 const b=rig(args);b.t.now+=8*DAY;
 assert.doesNotMatch(await b.c.suggest({market:'xau'}),/price alert at/);
});
test('alerts an unknown or another account left on the device are not this account’s',async()=>{
 const args={alerts:[{k:'xau',p:2650,id:'1'}],lines:[2651]};
 assert.equal(await rig({...args,old:true}).c.suggest({market:'xau'}),'');
 const disk=store();rig({...args,disk}).c.claim();
 disk.setItem('ms-acct',JSON.stringify({u:'bob'}));
 assert.equal(await rig({...args,disk,u:'bob',old:true}).c.suggest({market:'xau'}),'');
 disk.setItem('ms-acct',JSON.stringify({u:'alice'}));
 assert.match(await rig({...args,disk,old:true}).c.suggest({market:'xau'}),/your price alert|chart line/);
 assert.equal(await rig({...args,disk:store({'ms-acct':'{"u":"bob"}'})}).c.suggest({market:'xau'}),'');
});
test('every clear way of saying stop silences it',async()=>{
 const words=['shut up','stop talking','turn the remarks off','remarks off','turn off proactive','stop being proactive','stop giving me tips','stop messaging me','stop bothering me','stop commenting',
  'stop mentioning my journal','stop telling me about news','stop telling me about releases','can you stop the tips please','no more comments','turn your suggestions off','be quiet','leave me alone',
  'don’t mention my journal','do not bother me','stop sending me suggestions','mute','stop reminders','Saturn, shut up!','stop it with the tips','turn off the remarks','shut up please'];
 for(const w of words){const a=rig({alerts:[{k:'xau',p:2650}],journal:[entry({lesson:'Wait.'})],events:ev(120)});a.c.heard(w);assert.equal(await a.c.suggest({market:'xau'}),'',w);}
});
test('a device that cannot remember says nothing',async()=>{
 const disk={getItem:()=>null,setItem(){throw Error('full');}};
 assert.equal(await rig({alerts:[{k:'xau',p:2650}],disk}).c.suggest({market:'xau'}),'');
});
test('sends nothing, and is loaded like the other companion modules',()=>{
 const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
 assert.doesNotMatch(read('assets/saturn-proactive.js'),/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket/);
 assert.match(read('assets/global-companion.js'),/const expected=\[[^\]]*'saturn-proactive'/);
 assert.match(read('scripts/pwa.mjs'),/assets\/saturn-proactive\.js/);
 assert.match(read('scripts/pwa.mjs'),/[(|]saturn-proactive[)|]/);
});
