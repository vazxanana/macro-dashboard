// node --test tests/saturn-v130-drawing.test.mjs: Saturn works on one drawn piece at a time (list, why, rank, check, change, remove), takes
// drawing tools by name, and draws boxes, rays and notes at prices the reader gives. Made-up candles.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const P=createRequire(import.meta.url)('../assets/saturn-planner.js');
const H=3600,NOW=Date.UTC(2026,1,11,15,30)/1000;
function walk(sec=H,from=Date.UTC(2025,11,1)/1000,to=NOW+2*sec,seed=7){const out=[];let p=2000,s=seed;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  for(let t=from;t<=to;t+=sec){const d=new Date(t*1000).getUTCDay();if(d===0||d===6)continue;const o=p,c=o+(r()-0.5)*8+Math.sin(t/200000)*1.2,h=Math.max(o,c)+r()*3,l=Math.min(o,c)-r()*3;out.push({time:t,open:o,high:h,low:l,close:c});p=c;}return out;}
function page(){
  const st={market:'xau',frame:'1h',ready:true,activeChart:1,layout:1},all=walk(),mem={},drawn=[],inds=[],log=[];
  const cx={market:()=>st.market,interval:()=>st.frame,TZ:0,sec:()=>H,replay:()=>false,fmt:v=>v.toFixed(2),bars:()=>all.filter(b=>b.time<=NOW)};
  const env={now:()=>NOW*1000,load:()=>JSON.parse(JSON.stringify(mem.x||{})),save:m=>{mem.x=JSON.parse(JSON.stringify(m));},events:async()=>[],candles:async()=>all,
    chartState:()=>({...st}),drawingChart:()=>cx,deskCan:w=>w!=='rows',
    async desk(a){log.push(a);if(a.do==='saved')return drawn.slice();
      if(a.do==='shapes'){const added=a.add.map(d=>JSON.stringify(d));let kept=0;for(const s of a.drop){const i=drawn.indexOf(s);if(i>=0)drawn.splice(i,1);else kept++;}drawn.push(...added);return {added,kept};}
      if(a.do==='ind'){inds.push(a.list[0].t);return 'added';}if(a.do==='unind'){inds.length=0;return 'Removed';}
      if(a.do==='tool'||a.do==='hide')return 'ok';throw Error('unknown '+a.do);}};
  const say=async q=>{const t=P.turn(q,env);return t?t.run():null;};
  return {env,say,ok:async q=>{const r=await say(q);assert.ok(r?.ok,q+' → '+r?.text);return r.text;},all,st,drawn,log,inds,shapes:()=>drawn.map(JSON.parse)};
}
const plan='last 2 demand zones and a supply zone, support and resistance, fib of the last swing, a trend line and yesterday high low';
const ready=async()=>{const p=page();await p.ok(plan);await p.ok('approve');return p;};
const number=(text,re)=>+text.split('\n').find(l=>re.test(l)).split('.')[0];

test('the drawings are listed, explained, ranked and checked against the candles',async()=>{
  const p=await ready(),n=p.log.filter(a=>a.do!=='saved').length,list=await p.ok('what did you draw?');
  assert.match(list,/1\. Previous day high/);assert.match(list,/demand \d/);assert.match(list,/trend line/);assert.match(list,/Fibonacci/);
  const why=await p.ok('why is that supply zone there?');assert.match(why,/against the move/);assert.match(why,/push of [\d.]+ average ranges/);assert.match(why,/not a tested edge/);
  assert.match(await p.ok('what is the nearest level?'),/turns within half an average candle/);
  const rank=await p.ok('rank the levels by evidence');assert.match(rank,/more turns first/);
  const turns=[...rank.matchAll(/(\d+) turns? within/g)].map(m=>+m[1]);assert.deepEqual(turns,[...turns].sort((a,b)=>b-a));assert.match(rank,/not a chance of holding/);
  const check=await p.ok('check the drawings');assert.doesNotMatch(check,/NO LONGER HOLDS|not checked/);
  assert.equal(p.log.filter(a=>a.do!=='saved').length,n,'reading changes nothing');
  // every drawn coordinate is a candle's own
  for(const d of p.shapes().filter(x=>x.type==='hr')){const b=p.all.find(x=>x.time===d.t1);assert.ok(b,'a level starts on a candle');}
});
test('one drawing is removed by words after approval, and undo brings it back',async()=>{
  const p=await ready(),before=p.drawn.slice().sort(),zones=()=>p.shapes().filter(x=>x.type==='x'&&x.text==='demand').length;
  assert.equal(zones(),2);
  const ask=(await p.say('remove the demand zone')).text;assert.match(ask,/Which one\?/);assert.equal(p.drawn.length,before.length);
  assert.match(await p.ok('2'),/Nothing is changed yet/);assert.equal(p.drawn.length,before.length);
  await p.ok('approve');assert.equal(zones(),1);assert.equal(p.drawn.length,before.length-2);
  await p.ok('undo');assert.deepEqual(p.drawn.slice().sort(),before);
});
test('a later change to the plan does not draw a removed piece again',async()=>{
  const p=await ready();await p.ok('remove the second demand zone');await p.ok('approve');const n=p.drawn.length;
  await p.ok('add ema 20');await p.ok('approve');assert.equal(p.drawn.length,n);assert.deepEqual(p.inds,['ema']);
});
test('colour, dashes and a moved line: previewed, one piece only, and a moved level is called the reader’s own',async()=>{
  const p=await ready(),before=p.drawn.slice().sort();
  await p.ok('make the fib red');await p.ok('approve');assert.equal(p.shapes().find(x=>x.type==='f').cc,'#ef5350');assert.equal(p.shapes().filter(x=>x.cc).length,1);
  await p.ok('make the trend line dashed');await p.ok('approve');assert.equal(p.shapes().find(x=>x.type==='t').ls,'dash');
  const L=await p.ok('list my drawings'),n=number(L,/^\d+\. support /);
  const t=await p.ok('move number '+n+' to 1990');assert.match(t,/would be your level, not one the candles gave/);assert.match(t,/outside every candle/);await p.ok('approve');
  assert.match(await p.ok('check the drawings'),/1990\.00: NO LONGER HOLDS/);
  await p.ok('undo');await p.ok('undo');await p.ok('undo');assert.deepEqual(p.drawn.slice().sort(),before);
});
test('a drawing the member changed is left alone',async()=>{
  const p=await ready(),i=p.drawn.findIndex(s=>JSON.parse(s).type==='f');p.drawn[i]=JSON.stringify({...JSON.parse(p.drawn[i]),cc:'#000000'});
  assert.match((await p.say('remove the fib')).text,/I leave it as it is/);
  assert.match(await p.ok('check the drawings'),/you changed or removed it/);
});
test('one side of support and resistance goes, not both',async()=>{
  const p=page();await p.ok(plan);const t=await p.ok('delete the support');assert.match(t,/only the resistance is left/);await p.ok('approve');
  const names=p.shapes().filter(x=>x.type==='x').map(x=>x.text);assert.ok(names.includes('resistance'));assert.ok(!names.includes('support'));
});
test('a single reading asked in a plain sentence is previewed first',async()=>{
  for(const q of ['draw a trend line','draw the fib','show support and resistance','please mark demand zones']){const p=page(),t=await p.ok(q);assert.match(t,/Nothing is drawn yet/,q);assert.equal(p.drawn.length,0);}
  assert.equal(P.turn('what is a trend line?',page().env),null);assert.equal(P.turn('draw support and resistance on eurusd when it breaks',page().env),null);
});
test('boxes, notes and lines at given prices, previewed and undone',async()=>{
  const p=page();
  const t=await p.ok('draw a rectangle from 1990 to 2010');assert.match(t,/your prices, not a reading/);assert.equal(p.drawn.length,0);
  await p.ok('approve');const r=p.shapes()[0];assert.deepEqual([r.type,r.p1,r.p2],['r',2010,1990]);assert.ok(p.all.some(b=>b.time===r.t1&&b.time<NOW)&&r.t2+H<=NOW,'closed candles only');
  await p.ok('add a note saying watch here at 2000');await p.ok('approve');assert.match(await p.ok('list my drawings'),/note “watch here”/);
  await p.ok('undo');assert.equal(p.drawn.length,1);await p.ok('undo');assert.equal(p.drawn.length,0);
  assert.match((await p.say('draw a ray at 20')).text,/far from/);
});
test('drawing tools are taken by name and draw nothing',async()=>{
  const p=page();
  for(const [q,id] of [['select the rectangle tool','r'],['give me the fib tool','f'],['draw a parallel channel','c'],['draw a vertical line','v'],['use the pitchfork tool','pf'],['select the cursor','']]){await p.ok(q);assert.deepEqual(p.log.at(-1),{do:'tool',id},q);}
  await p.ok('hide all drawings');assert.deepEqual(p.log.at(-1),{do:'hide',on:true});
  assert.equal(P.toolAsk('buy a long position'),null);assert.equal(P.toolAsk('give me the box'),null);assert.equal(p.drawn.length,0);
});
test('words that are not fully understood take nothing off and never reach the plan reader',async()=>{
  for(const q of ['remove all but the fib','remove everything except the trend line','remove every zone but the supply one','not the fib','keep the trend line','remove the third demand zone','remove the second trend line','remove the zone at 5000',
    'remove the levels below 1990','remove one of the lines','remove the trend line and the fib','remove the eurusd fib','remove the line I drew','delete the stop loss line','remove the old fib from tuesday']){
    const p=await ready(),before=p.drawn.slice(),r=await p.say(q);
    assert.ok(!r||!/Nothing is (changed|drawn) yet/.test(r.text),q+' → '+r?.text);await p.say('approve');assert.deepEqual(p.drawn,before,q);
    if(/I drew|stop loss/.test(q))assert.doesNotMatch(r.text,/\d\. |Which one/,q);
  }
  const p=await ready();assert.equal(P.turn('why is the level of inflation so high',p.env),null);
});
test('“no, don’t” and “not that one” cancel a preview and a pending choice',async()=>{
  for(const no of ["no don't",'not that one',"don't",'no, not that one','wrong one']){
    const p=await ready(),before=p.drawn.slice();await p.ok('remove the fib');assert.match((await p.say(no)).text,/Dropped|Nothing was changed/,no);await p.say('approve');assert.deepEqual(p.drawn,before,no);
    await p.say('remove the demand zone');await p.say(no);await p.say('2');await p.say('approve');assert.deepEqual(p.drawn,before,no);
  }
});
test('before approval a removal by position is not guessed either',async()=>{
  for(const q of ['remove the third demand zone','remove the second trend line','remove the zone at 5000','remove all but the fib','remove the line I drew']){
    const p=page();await p.ok(plan);const r=await p.say(q);assert.doesNotMatch(r?.text||'',/^Change ready/,q);assert.equal(p.drawn.length,0);}
});

test('removed drawings stay out of rankings and explanations and count as unverified',async()=>{
  const p=await ready();
  p.drawn.length=0;
  const before=p.log.length;
  const report=await p.ok('check the drawings');
  assert.match(report,/0 matched, 0 invalidated, [1-9]\d* unverified/);
  const ranked=await p.ok('rank the levels by evidence');
  assert.match(ranked,/Not ranked: .*you changed or removed it/);
  assert.doesNotMatch(ranked,/more turns first/);
  const why=await p.ok('why is that supply zone there?');
  assert.match(why,/you changed or removed it/);
  assert.doesNotMatch(why,/push of [\d.]+ average ranges/);
  assert.ok(p.log.slice(before).every(a=>a.do==='saved'));
});
test('a changed panel invalidates a pending drawing report',async()=>{
  const p=await ready(),desk=p.env.desk;
  p.env.desk=async a=>{
    const r=await desk(a);
    if(a.do==='saved')p.st.activeChart=2;
    return r;
  };
  const reply=await p.say('check the drawings');
  assert.equal(reply.ok,false);
  assert.doesNotMatch(reply.text,/matches the closed candles/);
});

test('drawing review shortcuts use original numbers and leave the chart untouched',async()=>{
  const p=await ready(),before=p.log.length;
  const brief=await p.ok('how many drawings still hold?');
  assert.match(brief,/[1-9]\d* matched, 0 invalidated, 0 unverified/);
  assert.equal(brief.split('\n').length,1);
  assert.match(await p.ok('check drawings by timeframe'),/1h — [1-9]\d* matched/);
  assert.match(await p.ok('which drawings still hold?'),/1\. Previous day high/);
  assert.match(await p.ok('which drawings failed?'),/No longer hold \(0\)/);
  p.drawn.length=0;
  assert.match(await p.ok('show unverified drawings'),/1\. Previous day high 2142\.46 — you changed or removed it/);
  assert.match(await p.ok('which drawings are missing?'),/1\. Previous day high/);
  assert.ok(p.log.slice(before).every(a=>a.do==='saved'));
  p.env.deskCan=()=>false;
  assert.equal((await p.say('show missing drawings')).ok,false);
});
test('filtered checks distinguish a broken level from an unverified one',async()=>{
  const p=await ready(),n=number(await p.ok('list my drawings'),/^\d+\. support /);
  await p.ok('move number '+n+' to 1990');await p.ok('approve');
  assert.match(await p.ok('show only invalidated drawings'),/1990\.00/);
  assert.doesNotMatch(await p.ok('show valid drawings'),/1990\.00/);
  assert.doesNotMatch(await p.ok('show unverified drawings'),/1990\.00/);
});

async function failedLevel(){
  const p=await ready();
  const n=number(await p.ok('list my drawings'),/^\d+\. support /);
  await p.ok('move number '+n+' to 1990');await p.ok('approve');
  assert.match(await p.ok('check the drawings'),/1990\.00: NO LONGER HOLDS/);
  return p;
}
test('failed drawing cleanup is previewed, rechecked, and reversible without replacing siblings',async()=>{
  const p=await failedLevel(),before=p.drawn.slice(),start=p.log.length;
  const preview=await p.ok('remove the ones that failed');
  assert.match(preview,/1990\.00/);assert.doesNotMatch(preview,/resistance/);
  assert.match(await p.ok('repeat the removal preview'),/1990\.00/);
  assert.equal((await p.say('yes')).ok,false);
  assert.equal((await p.say('approve?')).ok,false);
  assert.deepEqual(p.drawn,before);
  assert.match(await p.ok('approve'),/Removed 1 failed drawing/);
  assert.equal(p.log.slice(start).filter(a=>a.do==='shapes').length,1);
  assert.ok(p.shapes().some(x=>x.text==='resistance'));
  const user=JSON.stringify({type:'h',price:2011});
  p.drawn.push(user);
  await p.ok('undo');
  assert.deepEqual(p.drawn.slice().sort(),[...before,user].sort());
  assert.deepEqual(p.log.filter(a=>a.do==='shapes').at(-1).drop,[]);
});
test('only a recent applicable drawing check can initiate a removal',async()=>{
  const p=await ready(),before=p.drawn.slice();
  assert.equal((await p.say('remove failed drawings')).ok,false);
  await p.ok('check drawings');
  assert.match((await p.say('remove failed drawings')).text,/No drawing/);
  await p.ok('show valid drawings');
  assert.equal((await p.say('remove the ones that failed')).ok,false);
  assert.deepEqual(p.drawn,before);
});
test('a changed panel, candle, saved drawing, expired request or reset invalidates consent',async()=>{
  for(const reason of ['panel','candle','saved','duplicate','expired','reset','cancel']){
    const p=await failedLevel();await p.ok('remove failed drawings');
    const approve=P.turn('approve',p.env);
    if(reason==='panel')p.st.activeChart=2;
    if(reason==='candle')p.all[0].high+=1;
    if(reason==='saved')p.drawn.length=0;
    if(reason==='duplicate')p.drawn.push(...p.drawn);
    if(reason==='expired')p.env.now=()=>(NOW+120)*1000;
    if(reason==='reset')P.drop(p.env);
    if(reason==='cancel')await p.ok('cancel');
    const before=p.drawn.slice();
    assert.equal((await approve.run()).ok,false,reason);
    assert.deepEqual(p.drawn,before,reason);
  }
});
test('approval is rejected if evidence goes missing during the last saved-shape read',async()=>{
  const p=await failedLevel();await p.ok('remove failed drawings');
  let reads=0;const desk=p.env.desk,before=p.drawn.slice();
  p.env.desk=async a=>{
    if(a.do==='saved'&&++reads===2)return [];
    return desk(a);
  };
  assert.equal((await p.say('approve')).ok,false);
  assert.deepEqual(p.drawn,before);
});

async function failedPair(){
  const p=await failedLevel();
  const other=number(await p.ok('list my drawings'),/^\d+\. resistance /);
  await p.ok('move number '+other+' to 2500');await p.ok('approve');
  await p.ok('check the drawings');
  const preview=await p.ok('remove failed drawings');
  const a=number(preview,/^\d+\. support .*1990\.00/),b=number(preview,/^\d+\. resistance .*2500\.00/);
  return {p,a,b,before:p.drawn.slice()};
}
test('keep uses original drawing numbers and invalidates old approvals',async()=>{
  const {p,a,b,before}=await failedPair();
  const old=P.turn('approve',p.env);
  const next=await p.ok('keep number '+a);
  assert.match(next,new RegExp('^'+b+'\\. resistance','m'));
  assert.doesNotMatch(next,/1990\.00/);
  assert.equal((await old.run()).ok,false);
  assert.match(await p.ok('which drawings will stay?'),/Would keep .*1990\.00/);
  assert.match(await p.ok('why remove number '+b+'?'),/Would remove .*2500\.00.*turns/);
  assert.deepEqual(p.drawn,before);
  await p.ok('approve removal');
  assert.ok(p.shapes().some(x=>x.text==='support'));
  assert.deepEqual(p.shapes().filter(x=>x.text==='resistance'),before.map(JSON.parse).filter(x=>x.text==='resistance'&&x.p1!==2500));
  assert.ok(!p.shapes().some(x=>x.type==='hr'&&x.p1===2500));
  await p.ok('undo');assert.deepEqual(p.drawn.slice().sort(),before.sort());
});
test('restore, add back and step back adjust only the removal preview',async()=>{
  const {p,a,b,before}=await failedPair();
  assert.doesNotMatch(await p.ok('only remove #'+a),/2500\.00/);
  assert.match(await p.ok('add back drawing '+b),/2500\.00/);
  assert.doesNotMatch(await p.ok('undo last selection'),/2500\.00/);
  assert.match(await p.ok('restore the original preview'),/2500\.00/);
  assert.match(await p.ok('keep numbers '+a+' and '+b),/cancelled/);
  assert.notEqual((await p.say('approve'))?.ok,true);
  assert.deepEqual(p.drawn,before);
});
test('unrecognized, repeated or unrelated drawing numbers cannot leave a wider removal pending',async()=>{
  for(const value of ['999','one hundred and two','one and 999','a couple']){
    const {p,before}=await failedPair();
    assert.equal((await p.say('only remove number '+value)).ok,false);
    assert.notEqual((await p.say('approve'))?.ok,true);
    assert.deepEqual(p.drawn,before);
  }
  const {p,a,before}=await failedPair();
  assert.equal((await p.say('keep '+a+' and '+a)).ok,false);
  assert.notEqual((await p.say('approve'))?.ok,true);
  assert.deepEqual(p.drawn,before);
});
test('changing a selection never extends its evidence window',async()=>{
  const {p,a,before}=await failedPair();
  p.env.now=()=>(NOW+65)*1000;
  await p.ok('remove only number '+a);
  p.env.now=()=>(NOW+121)*1000;
  assert.equal((await p.say('approve')).ok,false);
  assert.deepEqual(p.drawn,before);
});
test('a spoken type can narrow the failed list without selecting a healthy drawing',async()=>{
  const {p,before}=await failedPair();
  const text=await p.ok('only remove the resistance');
  assert.match(text,/2500\.00/);assert.doesNotMatch(text,/1990\.00/);
  assert.equal((await p.say('why keep number 999')).ok,false);
  assert.match(await p.ok('why the support?'),/Would keep .*1990\.00/);
  assert.equal((await p.say('include the Fibonacci')).ok,false);
  assert.notEqual((await p.say('approve'))?.ok,true);
  assert.deepEqual(p.drawn,before);
});
