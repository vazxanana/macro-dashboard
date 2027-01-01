// node --test tests/saturn-v127-planner.test.mjs: Saturn's chart planner (assets/saturn-planner.js, 29 Dec 2026): several chart parts in one
// message, worked out from closed candles, previewed, approved, drawn step by step, changed and taken back
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const P=createRequire(import.meta.url)('../assets/saturn-planner.js');
const H=3600,NOW=Date.UTC(2026,1,11,15,30)/1000;   // a Wednesday
// a repeatable walk of hourly candles, no weekends
function walk(sec=H,from=Date.UTC(2025,11,1)/1000,to=NOW+2*sec,seed=7){const out=[];let p=2000,s=seed;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  for(let t=from;t<=to;t+=sec){const d=new Date(t*1000).getUTCDay();if(d===0||d===6)continue;const o=p,c=o+(r()-0.5)*8+Math.sin(t/200000)*1.2,h=Math.max(o,c)+r()*3,l=Math.min(o,c)-r()*3;out.push({time:t,open:o,high:h,low:l,close:c});p=c;}return out;}
function page(o={}){
  const st={market:'xau',frame:'1h',ready:true,activeChart:1,layout:2,...o.state},panels={1:{market:'xau',frame:'1h'},2:{market:'eurusd',frame:'15m'}};
  const all=o.bars||walk(),mem={},drawn={},scripts=new Map(),inds=[],log=[];let replayAt=null,failOn=null,now=NOW,n=0;
  const cx=i=>({market:()=>panels[i].market,interval:()=>panels[i].frame,TZ:o.TZ||0,sec:()=>H,replay:()=>replayAt!=null,fmt:v=>v.toFixed(2),bars:()=>all.filter(b=>b.time<=(replayAt??now)).map(b=>({...b,time:b.time+(o.TZ||0)}))});
  const env={now:()=>now*1000,load:()=>JSON.parse(JSON.stringify(mem.x||{})),save:m=>{mem.x=JSON.parse(JSON.stringify(m));},events:async()=>o.events||[],
    candles:async(k,tf,c)=>walk({'15m':900,'1h':H,'4h':4*H,'1d':86400}[tf],Date.UTC(2025,tf==='1d'?0:11,1)/1000,now).slice(-c),
    chartState:()=>{Object.assign(st,panels[st.activeChart]);return {...st};},drawingChart:s=>cx(s.activeChart),deskCan:w=>w!=='rows'||!!o.rows,
    async desk(a){log.push(a);if(failOn&&failOn(a)){const e=Error('the page was busy');e.plain=true;throw e;}
      const L=drawn[a.k]??=[];
      if(a.do==='shapes'){const added=a.add.map(d=>JSON.stringify(d));let kept=0;for(const s of a.drop){const i=L.indexOf(s);if(i>=0)L.splice(i,1);else kept++;}L.push(...added);return {added,kept};}
      if(a.do==='ind'){const x=a.list[0],key=x.t+(x.n||'');if(inds.includes(key))return key+' was already on';inds.push(key);return 'added '+key;}
      if(a.do==='unind'){for(const x of a.list){const i=inds.indexOf(x.t+(x.n||''));if(i>=0)inds.splice(i,1);}return 'Removed';}
      if(a.do==='script'){const id='s'+(++n);scripts.set(id,a.code);return {id,own:true,shown:true};}
      if(a.do==='unscript'){scripts.delete(a.id.id);return 'Removed';}
      if(a.do==='panel'){st.activeChart=a.n;return 'ok';}
      if(a.do==='charts'){Object.assign(panels[st.activeChart],{market:a.list[0].k,frame:a.list[0].tf});return 'ok';}
      throw Error('unknown '+a.do);}};
  const say=async q=>{const t=P.turn(q,env);return t?t.run():null;};
  return {env,say,ok:async q=>{const r=await say(q);assert.ok(r?.ok,q+' → '+r?.text);return r.text;},all,st,panels,mem,drawn,inds,scripts,log,replay:t=>{replayAt=t;},fail:f=>{failOn=f;},tick:s=>{now+=s;}};
}
const full='mark yesterday high and low, draw the latest demand zone, add EMA 20/50 and highlight crosses only when RSI 14 is above 50';

test('the parts are read in any order, and what is missing is asked',()=>{
  for(const q of [full,'EMA 20/50, flag their crosses if the RSI(14) is over 50, latest demand zone and PDH/PDL please',"on here i'd like demand, the previous day's extremes, plus e m a twenty and fifty and mark crosses when r s i fourteen is above fifty"]){
    const r=P.parse(q),K=r.spec.items.map(P.title).sort();
    assert.deepEqual(K,['EMA 20','EMA 20/50 crosses with RSI 14 above 50','EMA 50','demand zone','previous day’s high and low'].sort(),q);
    if(r.asks.length)assert.ok(r.asks.every(a=>a.kind==='heard'),q);
  }
  assert.equal(P.parse('What is a demand zone and an EMA?'),null);
  assert.equal(P.parse('I drew a fib and added EMAs but lost'),null);
  assert.match(P.parse('add ema 20 and 50, mark demand and buy gold').asks[0].text,/never place/);
  assert.match(P.parse('draw demand, yesterday high low and an order block').asks[0].text,/order block/);
});
test('a slow average named first is still the same crossing',()=>{
  const f=q=>P.parse(q).spec.items.find(x=>x.kind==='signal');
  assert.deepEqual(f('ema 50 crosses below ema 20 and vwap'),{kind:'signal',type:'ema',a:20,b:50,dir:'up'});
  assert.deepEqual(f('mark bearish 50/20 ema crosses and vwap'),{kind:'signal',type:'ema',a:20,b:50,dir:'down'});
});
test('yesterday is the last closed UTC day that traded, with the exact candles',async()=>{
  const p=page(),t=await p.ok('yesterday high low, vwap and a fib'),d0=Date.UTC(2026,1,10)/1000,D=p.all.filter(b=>b.time>=d0&&b.time<d0+86400);
  const hi=Math.max(...D.map(b=>b.high)),lo=Math.min(...D.map(b=>b.low));assert.ok(t.includes(hi.toFixed(2))&&t.includes(lo.toFixed(2)),t);assert.match(t,/Tuesday/);
  await p.ok('approve');const S=p.drawn.xau.map(JSON.parse).filter(x=>x.type==='hr');
  assert.deepEqual(S.map(x=>[x.p1,x.t1]),[[hi,D.find(b=>b.high===hi).time],[lo,D.find(b=>b.low===lo).time]]);
  const m=page();m.tick(-2*86400);assert.match(await m.ok('yesterday high low, vwap and a fib'),/Friday.*weekend/s);
});
test('the chart’s own time zone never moves the evidence',async()=>{
  const a=page(),b=page({TZ:-5*H});assert.equal(await a.ok('yesterday high low, demand zone, trend line'),await b.ok('yesterday high low, demand zone, trend line'));
});
test('a zone, a trend line and a level obey their stated rules on every candle after',()=>{
  for(let seed=1;seed<40;seed++){const B=walk(H,undefined,undefined,seed*97),A=P.trueRange(B);
    for(const side of ['demand','supply'])for(const z of P.zones(B,side)){const i=B.findIndex(b=>b.time===z.time),j=B.findIndex(b=>b.time===z.confirmed);
      assert.ok(side==='demand'?B[i].close<=B[i].open:B[i].close>=B[i].open);assert.ok(Math.abs(B[j].close-(side==='demand'?B[i].low:B[i].high))>=1.5*A[i]-1e-9);
      assert.ok(B.slice(j+1).every(b=>side==='demand'?b.close>=z.low:b.close<=z.high),'unbroken');}
    for(const t of P.trends(B)){const W=B.slice(-250),a=A.at(-1),i=W.findIndex(b=>b.time===t.t1),j=W.findIndex(b=>b.time===t.t2),m=(t.p2-t.p1)/(j-i);
      assert.ok(W.slice(i).every((b,k)=>t.side==='up'?b.close>=t.p1+m*k-0.11*a:b.close<=t.p1+m*k+0.11*a));}
    const S=P.swings(B);for(let k=1;k<S.length;k++){assert.notEqual(S[k].kind,S[k-1].kind);assert.ok(S[k].time>S[k-1].time);assert.ok(S[k].kind==='high'?S[k].price>S[k-1].price:S[k].price<S[k-1].price);}
    for(const x of Object.values(P.levels(B)).flat())assert.ok(x.touches>=2&&x.last>x.first);
  }
});
test('crosses use closed candles and the RSI of the same candle',()=>{
  const B=walk(),r=P.crossings(B,{type:'ema',a:20,b:50,dir:'both',rsi:{n:14,op:'above',v:50}}),x=P.average(B,'ema',20),y=P.average(B,'ema',50),q=P.wilder(B,14);
  assert.ok(r.hits.length&&r.skipped);
  for(const h of r.hits){const i=B.findIndex(b=>b.time===h.time);assert.ok((x[i]-y[i])*(x[i-1]-y[i-1])<=0&&q[i]>50);}
  // the script draws the same rule; only checked numbers enter it
  const s=P.script({type:'ema',a:20,b:50,dir:'up',rsi:{n:14,op:'above',v:50}});assert.match(s.code,/crossover\(a, b\) and ok and barstate\.isconfirmed/);assert.doesNotMatch(s.code,/crossunder/);
  assert.throws(()=>P.script({type:'ema',a:'20);evil(',b:50}));
});
test('nothing is drawn before approval, and a question is no approval',async()=>{
  const p=page();await p.ok(full);assert.equal(p.log.length,0);
  assert.match((await p.say('approve?')).text,/without a question/);assert.equal(p.log.length,0);
  const t=await p.ok('yes do it');assert.match(t,/checked each one/);assert.deepEqual(p.inds,['ema20','ema50']);assert.equal(p.scripts.size,1);assert.equal(p.drawn.xau.length,6);
});
test('a drawn plan is changed in words: only the difference is touched, and undo takes back only that',async()=>{
  const p=page();await p.ok(full);await p.ok('approve');const before=p.drawn.xau.slice(),n=p.log.length;p.drawn.xau.push('{"type":"h","price":1}');
  assert.match(await p.ok('just change the slow one to 55'),/EMA 55/);assert.equal(p.log.length,n);
  await p.ok('approve');assert.deepEqual(p.inds.sort(),['ema20','ema55']);assert.match([...p.scripts.values()][0],/close, 55/);assert.equal(p.scripts.size,1);
  await p.ok('undo only your last change');assert.deepEqual(p.inds.sort(),['ema20','ema50']);assert.match([...p.scripts.values()][0],/close, 50/);
  assert.deepEqual(p.drawn.xau.slice().sort(),[...before,'{"type":"h","price":1}'].sort());
  await p.ok('undo');assert.deepEqual(p.inds,[]);assert.deepEqual(p.drawn.xau,['{"type":"h","price":1}']);
});
test('several changes at once are all understood or none is made',async()=>{
  const p=page();await p.ok(full);const t=await p.ok('drop the zone, add a fib and make the rsi limit 60');assert.doesNotMatch(t,/^\d\. demand/m);assert.match(t,/Fibonacci/);assert.match(t,/RSI/);
  assert.match(t,/RSI limit|above 60/);const r=await p.say('add vwap and wobble the thing');assert.equal(r.ok,false);assert.match(r.text,/unchanged/);
  assert.match(await p.ok('undo'),/demand/i);
});
test('an edit names what is unclear in place of a guess',()=>{
  const s=P.parse('ema 20/50 crosses when rsi 14 is above 50, vwap').spec,f=q=>P.revise(q,s);
  assert.match(f('change 50 to 55').ask,/both|which/i);assert.equal(f('change rsi limit to 55').spec.items.find(x=>x.kind==='signal').rsi.v,55);
  assert.match(f('change 33 to 40').ask,/no 33/);assert.match(f('set the slow one to 20').ask,/Both averages/);assert.match(f('rsi 60').ask,/length or its limit/);
  assert.equal(f('only bullish crosses').spec.items.find(x=>x.kind==='signal').dir,'up');assert.equal(f('make them sma').spec.items[0].type,'sma');
  assert.equal(f('no rsi filter').spec.items.find(x=>x.kind==='signal').rsi,undefined);assert.equal(f('what a day'),null);
});
test('one question at a time, answered in a word',async()=>{
  const p=page(),r=await p.say('highlight ema crosses, mark demand and the london range');assert.equal(r.ok,false);assert.match(r.text,/Which two averages/);
  assert.match(await p.ok('9 and 21'),/9\/21/);
  const q=page(),a=await q.say('ema twenty and fifty crosses when r s i forty is above fifty, plus demand');assert.match(a.text,/14 or 40/);assert.match(await q.ok('fourteen'),/RSI/);
  const o=page();assert.match((await o.say('mark demand and yesterday high low then buy gold')).text,/never place/);assert.match(await o.ok('ok without it'),/Plan ready/);
});
test('a failed step keeps the rest; continue, skip and undo all work',async()=>{
  for(const [answer,left] of [['continue',true],['skip that step',false],['undo',null]]){
    const p=page();await p.ok('yesterday high low, ema 20, demand zone and vwap');p.fail(a=>a.do==='ind'&&a.list[0].t==='ema');
    const r=await p.say('approve');assert.equal(r.ok,false);assert.match(r.text,/Done so far: .*Still waiting/s);const done=p.drawn.xau.length;assert.ok(done);
    p.fail(null);const t=await p.ok(answer);
    if(left===null){assert.equal(p.drawn.xau.length,0);assert.deepEqual(p.inds,[]);}
    else{assert.equal(p.inds.includes('ema20'),left,t);assert.ok(p.inds.includes('vwap'));assert.equal(new Set(p.drawn.xau).size,p.drawn.xau.length);await p.ok('undo');assert.equal(p.drawn.xau.length,0);}
  }
});
test('a half-made step is cleaned up, and a chart changed in between stops the run',async()=>{
  const p=page();await p.ok('yesterday high low, demand and vwap');p.st.activeChart=2;const r=await p.say('approve');assert.equal(r.ok,false);assert.match(r.text,/chart changed/);assert.equal(p.log.length,0);
  const q=page();await q.ok('yesterday high low, demand and vwap');let once=0;q.fail(a=>{if(a.do==='shapes'&&a.add.length&&++once===1)q.panels[1].market='xag';return false;});
  const t=await q.say('approve');assert.equal(t.ok,false);assert.match(t.text,/XAG/);
});
test('new candles that change the evidence show the plan again',async()=>{
  const p=page();await p.ok('box the last 20 candles and add vwap');p.tick(H);const r=await p.say('approve');assert.equal(r.ok,false);assert.match(r.text,/New candles changed box/);assert.equal(p.log.length,0);await p.ok('approve');
});
test('another market, timeframe or panel is switched first and checked',async()=>{
  const p=page();const t=await p.ok('on panel 2, gold 1h: demand zone and vwap');assert.match(t,/panel 2/);await p.ok('approve');assert.deepEqual(p.log.slice(0,2).map(x=>x.do),['panel','charts']);assert.equal(p.panels[2].market,'xau');
});
test('a replay sees no later candle',async()=>{
  const p=page(),at=Date.UTC(2026,0,14,12)/1000;p.replay(at);const t=await p.ok('yesterday high low, demand zone and trend line');assert.match(t,/in the replay/);assert.match(t,/Tuesday 13 January/);
  await p.ok('approve');for(const s of p.drawn.xau.map(JSON.parse))assert.ok(s.t1<=at&&(s.t2??0)<=at);
  assert.match((await p.say('nasdaq 15m demand and vwap')).text,/replay is running/);
});
test('the last change can still be taken back after a reload',async()=>{
  const p=page();await p.ok(full);await p.ok('approve');const again={...p.env};
  const r=await P.turn('undo your last change',again).run();assert.ok(r.ok,r.text);assert.equal(p.drawn.xau.length,0);assert.deepEqual(p.inds,[]);assert.equal(p.scripts.size,0);
});
test('a drawing the reader changed is kept and said',async()=>{
  const p=page();await p.ok('yesterday high low, demand and vwap');await p.ok('approve');p.drawn.xau[0]=p.drawn.xau[0].replace('"w":2','"w":3');assert.match(await p.ok('undo'),/Left in place: 1 drawing/);assert.equal(p.drawn.xau.length,1);
});
test('plans are saved by name and used on another chart',async()=>{
  const p=page();await p.ok(full);assert.match(await p.ok('save this plan as London open'),/Saved/);await p.ok('cancel');
  assert.match(await p.ok('use my london open plan on gold 4h'),/XAU 4h/);assert.match(await p.ok('my plans'),/london open/);await p.ok('delete my london open plan');assert.equal(P.turn('my plans',p.env),null);
});
test('a usual pair is learned from two different days, and forgotten on request',async()=>{
  const p=page(),day=async()=>{await p.ok('ema 9/21 crosses and vwap');await p.ok('approve');await p.ok('undo');};
  await day();await day();assert.match((await p.say('mark crosses of my usual emas and add vwap')).text,/Which two/);await p.say('cancel');
  p.tick(86400);await day();assert.match(await p.ok('mark crosses of my usual emas and add vwap'),/9\/21.*approved on 2 days/s);
  await p.say('cancel');assert.equal(P.turn('forget all learning',p.env),null);assert.match((await p.say('mark crosses of my usual emas and add vwap')).text,/Which two/);
});
test('an alert at a drawn level has its own approval',async()=>{
  const p=page();await p.ok('demand zone and yesterday high low');await p.ok('approve');const n=p.drawn.xau.length;
  assert.match(await p.ok('alert me at the demand zone'),/not on yet/);assert.equal(p.drawn.xau.length,n);assert.match((await p.say('yes')).text,/approve alert/);
  await p.ok('approve alert');assert.equal(JSON.parse(p.drawn.xau.at(-1)).alert,true);await p.ok('undo');assert.equal(p.drawn.xau.length,n);
});
test('the evidence is explained, and other timeframes are read without a promise',async()=>{
  const p=page();await p.ok('demand zone, trend line and vwap');assert.match(await p.ok('why that zone?'),/1\.5 average ranges/);assert.match(await p.ok('do the timeframes line up?'),/not a tested edge/);await p.ok('approve');
});
test('no words of an order ever reach the page',async()=>{
  const p=page();for(const q of ['buy gold at the demand zone and mark yesterday high low','ema 20/50 crosses then sell 1 lot','place a buy limit at demand, add vwap and a fib']){const r=await p.say(q);assert.match(r.text,/never place or change orders/,q);await p.say('cancel');}
  assert.equal(p.log.length,0);
});
test('a message is read in a few milliseconds, also a hostile one',()=>{
  for(const q of [full,'ema '.repeat(170),'last '.repeat(140),'~'.repeat(690),'supply and '.repeat(60),'9'.repeat(690)]){const t=performance.now();P.parse(q);assert.ok(performance.now()-t<150,q.slice(0,20));}
});
test('an older command that understands the whole message keeps it',()=>{
  const T=createRequire(import.meta.url)('../assets/pet-tasks.js'),p=page(),read=q=>P.turn(q,p.env,{context:()=>T.setupReviewTurn(q,p.env)||T.setupTurn(q,p.env)||T.planContext(q,p.env),plan:()=>T.plan(q)});
  for(const q of ['draw a trend line from high 4 candles ago to high 1 candle ago','mark supply and demand zones over the last 20 candles','Set up gold one hour with EMA and RSI 14','show gold 15m then mark level 2500 then add sma 20 then add ema 20','draw 2 support levels and 2 resistance levels over 20 bars','add rsi, mark yesterday, alert me when gold drops below 3550','add ema 20'])assert.equal(read(q),null,q);
  for(const q of [full,'yesterday high low, demand and vwap','fib of the last swing, a trend line and the asian range'])assert.ok(read(q),q);
  assert.equal(p.log.length,0);
});
test('overlaps, the nearest zone, another timeframe and a paused memory',async()=>{
  const p=page(),t=await p.ok('support and resistance, yesterday high low, the fib and show me where they overlap');assert.match(t,/Nothing is drawn/);assert.match(t,/overlap|within/i);assert.equal(p.log.length,0);
  const q=page();assert.match(await q.ok('nearest demand zone, vwap and last week high low'),/demand/i);
  const h=page();assert.match(await h.ok('4h demand zone, vwap and ema 20'),/4h/);
  const l=page();assert.equal(await l.say('pause learning'),null,'the older memory answers');for(const x of ['demand zone, vwap and ema 9/21 crosses','approve'])await l.ok(x);l.tick(86400);for(const x of ['yesterday high low, vwap and ema 9/21 crosses','approve'])await l.ok(x);
  assert.match((await l.say('ema crosses and vwap')).text,/Which two averages/,'nothing was learned while paused');
});

test('only an approved live plan checks upcoming events and reports the nearest one',async()=>{
  const p=page();let requests=0;
  const event=(key,seconds)=>({key,at:new Date((NOW+seconds)*1000).toISOString()});
  p.env.events=async()=>{requests++;return [event('USD|Later',200),event('USD|Past',-20),
    event('AUD|Other',2),event('ALL|Soon',12),event('USD|',1)];};
  await p.ok(full);assert.equal(requests,0);
  const result=await p.ok('approve');
  assert.match(result,/Soon in less than a minute/);
  assert.doesNotMatch(result,/Later|Past|Other/);
  await p.ok('just change the slow one to 55');
  p.tick(15);
  const next=await p.ok('approve');
  assert.equal(requests,1);
  assert.match(next,/Later in 4 minutes/);
  assert.doesNotMatch(next,/Soon/);
});
test('an unresponsive calendar cannot block completion or undo', {timeout:3000},async()=>{
  const p=page();p.env.events=()=>new Promise(()=>{});
  await p.ok(full);
  const text=await p.ok('approve');
  assert.match(text,/checked each one/);
  assert.doesNotMatch(text,/Heads-up/);
  await p.ok('undo only your last change');
  assert.deepEqual(p.inds,[]);
});
test('a failed event lookup can be retried on the next approval',async()=>{
  const p=page();let calls=0;
  p.env.events=async()=>{
    if(++calls===1)throw Error('offline');
    return [{key:'USD|Report',at:new Date((NOW+60)*1000).toISOString()}];
  };
  await p.ok(full);assert.doesNotMatch(await p.ok('approve'),/Heads-up/);
  await p.ok('just change the slow one to 55');
  assert.match(await p.ok('approve'),/Report in 1 minute\./);
  assert.equal(calls,2);
});
test('historical plans never fetch a live calendar',async()=>{
  const p=page();let calls=0;
  p.env.events=async()=>{calls++;return [];};
  p.replay(NOW-24*H);await p.ok('yesterday high low, demand and vwap');
  await p.ok('approve');assert.equal(calls,0);
});

test('a restated timeframe stays with its own drawing',()=>{
  const r=P.parse('draw 4h demand, sorry 1h, and 15m supply and vwap');
  assert.deepEqual(r.spec.items.filter(x=>x.frame).map(x=>x.frame),['1h','15m']);
  assert.ok(r.notes.some(x=>x.includes('Correction heard')));
});
test('restating both moving averages removes the superseded pair',()=>{
  const r=P.parse('mark EMA 20/50, sorry EMA 9/21 crosses and vwap');
  const g=r.spec.items.find(x=>x.kind==='signal');
  assert.deepEqual([g.a,g.b],[9,21]);
  assert.ok(!r.spec.items.some(x=>x.kind==='ma'&&[20,50].includes(x.n)));
});
test('a spoken correction picks the final market without applying the drawing',async()=>{
  const p=page();
  assert.match((await p.say('draw demand and vwap on gold and silver')).text,/one market/i);
  assert.match(await p.ok('gold, no, I meant silver'),/XAG|silver/i);
  assert.deepEqual(p.log,[]);
});
test('an ambiguous or unfinished reply leaves the original choices available',async()=>{
  const p=page();
  await p.say('draw demand and vwap on gold and silver');
  for(const answer of ['gold or silver','gold, sorry...','gold, actually silver then approve']){
    assert.match((await p.say(answer)).text,/one clear answer/i);
  }
  assert.match(await p.ok('the second one'),/XAG|silver/i);
  assert.deepEqual(p.log,[]);
});
test('old replies and cancellations cannot replace a newer choice',async()=>{
  const p=page();
  await p.say('draw demand and vwap on gold and silver');
  const old=P.turn('gold',p.env),cancel=P.turn('cancel',p.env);
  assert.match(await p.ok('the last one'),/XAG|silver/i);
  assert.equal((await old.run()).ok,false);
  assert.equal((await cancel.run()).ok,false);
  assert.deepEqual(p.log,[]);
});

async function stagedChart(){
  const p=page();
  await P.propose(p.env,{items:[9,21,34,55].map(n=>({kind:'ma',type:'ema',n}))});
  return p;
}
test('the execution list previews actual changes and stepping does not run ahead',async()=>{
  const p=await stagedChart();
  assert.match(await p.ok('show the execution order'),/1\. Next — EMA 9[\s\S]*4\. Waiting — EMA 55/);
  assert.deepEqual(p.log,[]);
  assert.match(await p.ok('approve step by step'),/Paused after action 1 of 4/);
  assert.deepEqual(p.inds,['ema9']);
  assert.match(await p.ok('what happens if I continue?'),/one action at a time/);
  assert.match(await p.ok('continue'),/Paused after action 2 of 4/);
  assert.deepEqual(p.inds,['ema9','ema21']);
  assert.match(await p.ok('which steps are left?'),/3\. Next — EMA 34/);
  await p.ok('continue all');
  assert.deepEqual(p.inds,['ema9','ema21','ema34','ema55']);
});
test('skip and pause keeps the next action waiting and out of the completed list',async()=>{
  const p=await stagedChart();
  p.fail(a=>a.do==='ind'&&a.list[0].n===21);
  assert.equal((await p.say('approve')).ok,false);
  await p.ok('skip that step and pause');
  assert.match(await p.ok('which steps did you skip?'),/2\. Skipped — EMA 21/);
  assert.doesNotMatch(await p.ok('list completed steps'),/EMA (?:21|34|55)/);
  assert.deepEqual(p.inds,['ema9']);
  await p.ok('next step');
  assert.deepEqual(p.inds,['ema9','ema34']);
  assert.match(await p.ok('continue all'),/Skipped — EMA 21/);
  assert.deepEqual(p.inds,['ema9','ema34','ema55']);
});
test('retrying only the stopped action does not repeat the completed drawing',async()=>{
  const p=await stagedChart();
  p.fail(a=>a.do==='ind'&&a.list[0].n===21);
  await p.say('approve');p.fail(null);
  await p.ok('retry just that step');
  assert.equal(p.log.filter(a=>a.do==='ind'&&a.list[0].n===9).length,1);
  assert.match(await p.ok('what would undo remove?'),/EMA 9, EMA 21/);
  assert.match(await p.ok('what happens if I cancel?'),/EMA 9, EMA 21/);
  assert.deepEqual(p.inds,['ema9','ema21']);
  await p.ok('undo');
  assert.deepEqual(p.inds,[]);
});
test('queued next-step requests expire after a detour or candle change',async()=>{
  const p=await stagedChart();
  await p.ok('approve the first step only');
  const queued=P.turn('next step',p.env);
  await p.ok('show plan progress');
  assert.equal((await queued.run()).ok,false);
  p.panels[1].frame='4h';
  assert.equal((await p.say('next step')).ok,false);
  assert.deepEqual(p.inds,['ema9']);
});
