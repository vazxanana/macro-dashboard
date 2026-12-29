import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const cmd="On NAS100 one hour, mark yesterday’s high and low, draw the latest demand zone, add EMA 20/50 and highlight crosses only when RSI 14 is above 50";
const approve='approve drawing';
function page(){
 const prices=Array.from({length:120},(_,i)=>100+Math.round(9*Math.sin(i/6)));
 const bars=[...prices,999].map((close,i)=>({time:Date.UTC(2026,1,1)/1000+i*3600,open:close,close,high:close+1,low:close-1}));
 bars[109].low=78;bars[115].high=125;
 bars[110].close=108;bars[110].high=109;
 bars[116].close=89;bars[116].low=88;
 const layers=[],state={market:'nas100',frame:'1h',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 chart:{timeScale:()=>({timeToCoordinate:t=>(t-bars[0].time)/3600})},
 series:{priceToCoordinate:p=>200-p,attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>{const steps=plan(q);assert.ok(steps,q);return tasks.run(steps,env)};
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text};
 return {bars,layers,state,cx,env,plan,ask,ok};
}
function paint(p){
 const ops=[],c={};for(const name of ['save','restore','beginPath','moveTo','lineTo','stroke','fillRect','fillText'])c[name]=(...a)=>ops.push([name,...a]);
 p.layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context:c,mediaSize:{width:400,height:300}})});
 return ops;
}

const session=cmd.replace('one hour','30m').replace('yesterday’s','the previous Nasdaq regular session');
function data(day='2026-03-10',offset=0){
 const p=page();p.state.frame='30m';p.cx.TZ=offset;
 const live=Date.parse(day+'T21:00:00Z')/1000+offset;
 p.bars.forEach((b,i)=>b.time=live-(120-i)*1800);
 for(let i=121;i<300;i++)p.bars.unshift({time:live-i*1800,open:100,close:100,high:101,low:99});
 return p;
}
for(const [day,date,start,end,skip] of [
 ['2026-03-10','2026-03-09','13:30','20:00',0],
 ['2026-03-09','2026-03-06','14:30','21:00',2],
 ['2026-11-02','2026-10-30','13:30','20:00',2],
 ['2026-11-03','2026-11-02','14:30','21:00',0],
 ['2026-11-30','2026-11-27','14:30','18:00',2],
 ['2026-11-27','2026-11-25','14:30','21:00',1],
 ['2026-12-28','2026-12-24','14:30','18:00',3],
 ['2027-01-04','2026-12-31','14:30','21:00',3],
 ['2027-04-02','2027-04-01','13:30','20:00',0],
 ['2027-07-06','2027-07-02','13:30','20:00',3],
 ['2027-11-29','2027-11-26','14:30','18:00',2],
 ['2027-12-27','2027-12-23','14:30','21:00',3],
])test('previous Nasdaq reference session for '+day,async()=>{
 const p=data(day,19800),at=t=>p.bars.findIndex(b=>b.time===Date.parse(date+'T'+t+':00Z')/1000+19800);
 const i=at(start),j=at(end);
 p.bars[i].high=140;p.bars[j-1].low=60;
 p.bars[i-1].high=155;p.bars[j].low=45;
 const text=await p.ok(session);
 assert.ok(text.includes('Nasdaq regular session '+date));assert.ok(text.includes(start+'–'+end+' UTC'));
 assert.ok(text.includes('Session high 140 at '+date+' '+start));assert.match(text,/low 60 at/);
 assert.equal(text.includes('early close'),end==='18:00');
 if(skip)assert.ok(text.includes('skipped '+skip+' closed'));
 assert.equal(p.layers.length,0);
});
test('session drawing has correct labels, review and undo',async()=>{
 const p=data();await p.ok(session);await p.ok(approve);
 assert.equal(p.layers.length,1);const labels=paint(p).filter(a=>a[0]==='fillText').map(a=>a[1]);
 assert.ok(labels.some(x=>x.startsWith('Nasdaq session high')));
 assert.ok(labels.some(x=>x.startsWith('Nasdaq session low')));
 assert.match(await p.ok('review approved composite rule'),/Nasdaq regular session 2026-03-09/);
 await p.ok('undo Saturn drawing');assert.equal(p.layers.length,0);
});
test('switch a preview to UTC and undo the edit',async()=>{
 const p=data();await p.ok(session);
 assert.match(await p.ok('use the previous UTC day instead'),/Previous UTC day high/);
 assert.match(await p.ok('undo composite edit'),/Nasdaq regular session/);
 assert.equal(p.layers.length,0);
});
test('unverified calendar cannot produce a preview',async()=>{
 const p=data('2028-03-10');assert.match((await p.ask(session)).text,/2026 and 2027 only/);
});
test('do not mix aligned and misaligned prices',async()=>{
 const p=data();p.bars.forEach(b=>b.time+=60);
 assert.match((await p.ask(session)).text,/complete Nasdaq session/);
});
test('one missing bar prevents partial levels',async()=>{
 const p=data();p.bars.splice(-62,1);assert.match((await p.ask(session)).text,/complete Nasdaq session/);
});
test('hourly mixed candles cannot substitute for the cash open',async()=>{
 const p=data();assert.match((await p.ask(session.replace('30m','1h'))).text,/Use 5m/);
});
test('wrong instrument cannot use the Nasdaq clock by accident',async()=>{
 const p=data();p.state.market='xau';assert.match((await p.ask(session.replace('NAS100','XAU'))).text,/require NAS100/);
});

test('natural session requests preserve ambiguity until the number is resolved',async()=>{
 const p=data(),ask=session.replace('the previous Nasdaq regular session','last trading session')+' or 55';
 assert.match((await p.ask(ask)).text,/Which RSI threshold/);
 assert.match(await p.ok('what did you keep?'),/Nasdaq session/);
 assert.match(await p.ok('55'),/RSI 14 above 55.*Nasdaq regular session/s);
 assert.match(await p.ok('use supply instead'),/Nasdaq regular session.*Latest supply/s);
 assert.equal(p.layers.length,0);
});
test('a session correction on the far side of a market break invalidates approval',async()=>{
 const p=data('2026-11-30');
 const i=p.bars.findIndex(b=>b.time===Date.parse('2026-11-27T15:00:00Z')/1000);
 p.bars.splice(i+7,12);await p.ok(session);
 p.bars[i].high+=5;assert.equal((await p.ask(approve)).ok,false);
 assert.equal(p.layers.length,0);
});
test('a session correction on the far side of a market break invalidates approved review',async()=>{
 const p=data('2026-11-30');
 const i=p.bars.findIndex(b=>b.time===Date.parse('2026-11-27T15:00:00Z')/1000);
 p.bars.splice(i+7,12);await p.ok(session);await p.ok(approve);
 assert.match(await p.ok('review approved composite rule'),/early close/);
 p.bars[i].high+=5;assert.equal((await p.ask('review approved composite rule')).ok,false);
});
test('a session edit after a UTC preview recalculates the date and prices',async()=>{
 const p=data('2026-11-30');
 assert.match(await p.ok(cmd.replace('one hour','30m')),/Previous UTC day/);
 assert.match(await p.ok('use the previous Nasdaq regular session instead'),/2026-11-27.*early close/);
});
test('New York calendar date wins before local midnight',async()=>{
 const p=data('2026-03-10');
 for(const b of p.bars)b.time-=19*3600;
 assert.match(await p.ok(session),/Nasdaq regular session 2026-03-06/);
});

for(const [date,hour,expect] of [
 ['2026-03-10',19.5,'2026-03-09'],['2026-03-10',20,'2026-03-10'],
 ['2026-11-27',17.5,'2026-11-25'],['2026-11-27',18,'2026-11-27']
])test('latest completed session on '+date+' at UTC hour '+hour,async()=>{
 const p=data(date);
 for(const b of p.bars)b.time-=(21-hour)*3600;
 const text=await p.ok(session.replace('previous','latest completed'));
 assert.ok(text.includes('Nasdaq regular session '+expect));assert.match(text,/latest completed Nasdaq session extremes/);
});

const none=session.replace('above 50','above 100'),fallback='preview without markers';
test('zero matches still permit a separate preview and approval for the rest',async()=>{
 const p=data();assert.match(await p.ok(none),/preview without markers/);
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
 assert.match(await p.ok(fallback),/0 matches.*No signal markers/s);assert.equal(p.layers.length,0);
 await p.ok(approve);assert.equal(p.layers.length,1);
 const ops=paint(p),labels=ops.filter(a=>a[0]==='fillText').map(a=>a[1]);
 assert.ok(labels.includes('demand'));assert.ok(labels.some(x=>x.startsWith('Nasdaq session low')));
 assert.ok(!labels.some(x=>x.includes('RSI')));assert.ok(ops.filter(a=>a[0]==='lineTo').length>50);
 await p.ok('undo Saturn drawing');assert.equal(p.layers.length,0);
});
test('existing signals cannot quietly disappear',async()=>{
 const p=data();await p.ok(session);assert.equal((await p.ask(fallback)).ok,false);
 await p.ok(approve);assert.ok(paint(p).some(a=>a[0]==='fillText'&&a[1].includes('RSI')));
});
test('changing a pending markerless plan requires review again',async()=>{
 const p=data();await p.ok(none);await p.ok(fallback);const previous=p.plan(approve);
 await p.ok('use supply instead');assert.equal((await tasks.run(previous,p.env)).ok,false);
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
});
test('markerless review does not renew expiry',async()=>{
 const p=data();await p.ok(none);p.env.now=()=>30000;await p.ok(fallback);
 p.env.now=()=>31000;assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
});
test('markerless review never bypasses a failed settings edit',async()=>{
 const p=data();await p.ok(none);assert.equal((await p.ask('just change the slow one to 20')).ok,false);
 assert.equal((await p.ask(fallback)).ok,false);assert.equal(p.layers.length,0);
});
