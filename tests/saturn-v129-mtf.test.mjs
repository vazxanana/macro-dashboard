// node --test tests/saturn-v129-mtf.test.mjs: Saturn's reading across timeframes (assets/saturn-mtf.js): closed candles only, the site's own
// structure engine, agreement and clashes, invalidation, setups from evidence only, and drawing only through the planner's approval
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const P=require('../assets/saturn-planner.js'),M=require('../assets/saturn-mtf.js');
// Sparse release checkouts keep the same marked engine in the published desk script.
const source=new URL('../market-structure.html',import.meta.url);
const desk=fs.readFileSync(fs.existsSync(source)?source:new URL('../out/assets/desk/desk-part-1.js',import.meta.url),'utf8');
const start=desk.indexOf('// @ms-engine:start'),end=desk.indexOf('// @ms-engine:end');
assert.ok(start>=0&&end>start,'Expected the marked market-structure engine in the desk source or release script');
const msAnalyze=new Function(desk.slice(start,end)+'\nreturn msAnalyze;')();
globalThis.msAnalyze=msAnalyze;
const SEC={'15m':900,'1h':3600,'4h':14400,'1d':86400,'1w':604800},NOW=Date.UTC(2026,1,11,15,37)/1000;
// made-up candles that end with the one still forming at `to`
function walk(sec,seed=7,to=NOW,n=900,drift=0){const out=[];let p=2000,s=seed;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  for(let i=n-1;i>=0;i--){const t=Math.floor(to/sec)*sec-i*sec,o=p,c=o+(r()-0.5)*8+drift+Math.sin(i/37)*1.5,h=Math.max(o,c)+r()*3,l=Math.min(o,c)-r()*3;out.push({time:t,open:o,high:h,low:l,close:c});p=c;}return out;}
function page(o={}){
  const data=o.data||Object.fromEntries(Object.keys(SEC).map((f,i)=>[f,walk(SEC[f],101+i*13)]));let now=NOW,replay=false;const drawn=[],log=[];
  const st={market:'xau',frame:'1h',ready:true,activeChart:1,layout:1};
  const env={now:()=>now*1000,load:()=>({}),save:()=>{},events:async()=>[],candles:async(k,tf)=>data[tf],chartState:()=>({...st}),
    drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,TZ:0,sec:()=>SEC[st.frame],replay:()=>replay,fmt:v=>v.toFixed(2),bars:()=>data[st.frame]}),deskCan:w=>w!=='rows',
    async desk(a){log.push(a);if(a.do==='shapes'){const added=a.add.map(d=>JSON.stringify(d));drawn.push(...added);for(const x of a.drop){const i=drawn.indexOf(x);if(i>=0)drawn.splice(i,1);}return {added,kept:0};}return 'ok';}};
  const say=async q=>{const t=M.turn(q,env)||P.turn(q,env);return t?t.run():null;};
  return {env,say,data,drawn,log,tick:s=>{now+=s;},replay:v=>{replay=v;}};
}
const ask={markets:['xau'],frames:['1d','4h','1h','15m']};

test('the request is understood in several wordings, and everything else is left alone',()=>{
  for(const q of ['analyse gold','Analyse gold across timeframes','do a top down on EUR/USD','multi-timeframe analysis please','read the structure','is there a setup on gold?','any setups on nasdaq','analyze this chart','analyse gold on h4, h1 and m15'])assert.ok(M.intent(q),q);
  for(const q of ['what is the trend on gold','analyse my journal','show market structure','show structure','what is market structure','Is there a setup on this chart?','analyse gold and add ema 50','mark demand on gold','look for a setup in my notes','analyse tesla','what is a setup','read gold 1h','approve','draw it'])assert.equal(M.intent(q),null,q);
  assert.deepEqual(M.intent('top-down on eurusd weekly, daily and four hour').frames,['1w','1d','4h']);
  assert.deepEqual(M.intent('analyse gold h1 m15').frames,['1h','15m']);
  assert.equal(M.intent('should I buy gold? analyse it').order,true);
});

test('each timeframe reads as the engine reads it, with a protected level on the right side',()=>{
  for(let seed=1;seed<60;seed++){
    const B=walk(3600,seed*71),closed=B.slice(0,-1),r=M.frameRead(closed,msAnalyze),A=msAnalyze(closed.slice(-600),6);
    assert.equal(r.way,A.trend);
    if(r.way){assert.equal(r.prot,A.prot.p);assert.ok(r.way>0?r.price>=r.prot:r.price<=r.prot,'seed '+seed);assert.ok(r.depth>=0&&r.depth<=1);}
    for(const [side,z] of Object.entries(r.zones))assert.ok(closed.slice(closed.findIndex(b=>b.time===z.confirmed)+1).every(b=>side==='demand'?b.close>=z.low:b.close<=z.high),'unbroken');
  }
  assert.equal(M.frameRead(walk(3600,3,NOW,40),msAnalyze).short,40);
});

test('no lookahead: the forming candle and anything later never change a word',async()=>{
  const a=page(),t=(await a.say('analyse gold')).text;
  const data=Object.fromEntries(Object.entries(a.data).map(([f,B])=>{const last=B.at(-1),wild={...last,high:9999,low:1,close:9000};
    return [f,[...B.slice(0,-1),wild,...[1,2,3].map(i=>({time:last.time+i*SEC[f],open:9000,high:9999,low:1,close:i%2?5:9500}))]];}));
  assert.equal((await page({data}).say('analyse gold')).text,t);
  // and a reading taken in the past from a long history equals the reading of the history as it stood then
  const past=NOW-40*3600,cut=Object.fromEntries(Object.entries(a.data).map(([f,B])=>[f,B.filter(b=>b.time+SEC[f]<=past)]));
  const then=page({data:cut});then.tick(past-NOW);const later=page({data:a.data});later.tick(past-NOW);
  assert.equal((await then.say('analyse gold')).text,(await later.say('analyse gold')).text);
});

test('the reply carries per timeframe evidence, invalidation, agreement and no promise',async()=>{
  const t=(await page().say('analyse gold')).text;
  for(const n of ['Daily','H4','H1','M15'])assert.match(t,new RegExp('• '+n+': (up|down|no direction)'));
  assert.match(t,/Invalid on an? (Daily|H4|H1|M15) close (above|below) [\d,.]+/);assert.match(t,/Shown by: a close/);assert.match(t,/Agreement: /);assert.match(t,/Setup:\n/);
  assert.match(t,/not a tested edge and not a trade instruction/);assert.doesNotMatch(t,/probab|win rate|likely|you should|take profit/i);
  assert.match((await page().say('should I buy gold? analyse it')).text,/^I don’t tell you to buy or sell/);
});

test('a clash names the level that keeps the higher reading; a setup needs both pieces',()=>{
  const z=(away,low,high)=>({low,high,away,time:0,push:2,visits:0});
  const r=(way,extra={})=>({way,prot:way>0?90:110,zones:{},brokeAt:500,...extra});
  const bars=[{time:100,low:200,high:210},{time:400,low:99,high:101},{time:700,low:99,high:102}];
  const reads=(low,zz)=>[{f:'4h',r:r(1,{zones:{demand:zz}}),closed:[]},{f:'15m',r:low,closed:bars}];
  let c=M.combine(reads(r(-1),z(0,98,100)));
  assert.equal(c.clash.length,1);assert.equal(c.setups[0].broke,false);assert.equal(c.setups[0].fresh,false);
  c=M.combine(reads(r(1,{brokeAt:500}),z(0,98,100)));assert.deepEqual([c.clash.length,c.setups[0].broke,c.setups[0].fresh],[0,true,true]);
  c=M.combine(reads(r(1,{brokeAt:200}),z(0,98,100)));assert.equal(c.setups[0].fresh,false,'a break from before this visit does not count');
  c=M.combine(reads(r(1),z(3,50,60)));assert.equal(c.setups.length,0);assert.equal(c.near[0].frame,'4h');
});

test('nothing is drawn until approve; the preview comes through the planner and can be taken back',async()=>{
  const p=page();await p.say('analyse gold');assert.equal(p.log.length,0);
  const preview=await p.say('draw it');assert.match(preview.text,/Nothing is drawn yet/);assert.match(preview.text,/H4: /);assert.equal(p.log.length,0);
  const done=await p.say('approve');assert.match(done.text,/checked each one/);assert.ok(p.drawn.length>=4,done.text);
  assert.ok(p.drawn.every(s=>['hr','x','r'].includes(JSON.parse(s).type)));
  await p.say('undo');assert.equal(p.drawn.length,0);
  const q=page();assert.match((await q.say('analyse gold and draw it')).text,/Agreement:.*Nothing is drawn yet/s);assert.equal(q.log.length,0);
  q.tick(60);assert.match((await q.say('approve')).text,/checked each one/,'a new minute with no new closed candle keeps the preview');
});

test('follow-ups answer from the same reading and stop after another subject',async()=>{
  const p=page();await p.say('analyse gold');
  assert.match((await p.say('what would invalidate it?')).text,/^XAU, read again now[\s\S]*candle close of that timeframe/);
  assert.match((await p.say('do the timeframes agree?')).text,/^XAU, read again now[^\n]*\n/);
  assert.match((await p.say('why h4?')).text,/^XAU[^\n]*\n• H4: /);
  assert.equal(M.turn('open the journal',p.env),null);
  assert.equal(M.turn('draw it',p.env),null);assert.equal(M.turn('why h4?',p.env),null);
  const q=page();await q.say('analyse gold');q.tick(31*60);assert.equal(M.turn('draw it',q.env),null,'an old reading is not drawn');
});

test('missing candles are said, never filled; replay stands at the replayed candle',async()=>{
  const data=Object.fromEntries(Object.keys(SEC).map((f,i)=>[f,walk(SEC[f],5+i,NOW,f==='1d'?20:900)]));
  assert.match((await page({data}).say('analyse gold')).text,/Daily: not read, only 19 closed candles/);
  assert.match((await page({data:{}}).say('analyse gold')).text,/Nothing is guessed/);
  const p=page();p.replay(true);assert.match((await p.say('analyse silver')).text,/replay is running/);
});

test('every timeframe is judged against the lowest timeframe’s last close, and a crossed invalidation is said',async()=>{
  let inside=0,crossed=0;
  for(let s=1;s<=60;s++){
    const base=walk(900,s*97,NOW,30000),agg=sec=>{const o=[];for(const b of base){const t=Math.floor(b.time/sec)*sec,l=o.at(-1);if(l&&l.time===t){l.high=Math.max(l.high,b.high);l.low=Math.min(l.low,b.low);l.close=b.close;}else o.push({...b,time:t});}return o.slice(-900);};
    const t=(await page({data:{'15m':base.slice(-900),'1h':agg(3600),'4h':agg(14400),'1d':agg(86400)}}).say('analyse gold')).text,num=x=>+x.replace(/,/g,''),px=num(t.match(/Last close ([\d,.]+)/)[1]);
    for(const blk of t.split('Agreement:')[0].split('\n• ')){
      for(const m of blk.matchAll(/(?:Demand|Supply) ([\d,.]+) to ([\d,.]+):[^\n]*price is in it/g)){inside++;assert.ok(px>=num(m[1])-0.01&&px<=num(m[2])+0.01,s+' '+m[0]);}
      const m=blk.match(/Invalid on an? \S+ close (above|below) ([\d,.]+)/);if(!m)continue;
      const beyond=m[1]==='below'?px<num(m[2]):px>num(m[2]);if(beyond)crossed++;assert.equal(/Already crossed/.test(blk),beyond,s+' '+blk);
    }
  }
  assert.ok(inside&&crossed,inside+' '+crossed);
});

test('wider wordings are understood; lessons and ordinary messages are not taken',()=>{
  for(const q of ['mtf gold','multi time frame analisis xauusd','checj gold mutli timframe','top dwn analysis glod','do the timeframes agree on gold','gold all tfs','btcusd multi tf','htf vs ltf on eurusd','what invalidates the gold setup','got any setups for me','weekly to m15 breakdown for gold','whats gold doing on all timeframes'])assert.ok(M.intent(q),q);
  for(const q of ['what is a multi timeframe analysis','what is multi timeframe analysis','how do i do top down analysis','teach me about timeframes','sync the timeframes on my charts','set up two charts','write a pine script for a multi timeframe ema','do you agree','whats the trend on gold','preview chart setup: show gold 1h','compare gold 15m and silver 1h','compare gold 15m and gold 1h','gold on 5m, 15m and 1h','same setup on silver 15m and EURUSD 4h','change the timeframe to m15','i had a great setup yesterday and missed it','what would invalidate it'])assert.equal(M.intent(q),null,q);
});

test('follow-ups: another market, another timeframe, why, and again',async()=>{
  const after=async q=>{const p=page();await p.say('analyse gold');return (await p.say(q))?.text??null;};
  assert.match(await after('and eurusd?'),/^EURUSD/);assert.match(await after('now do silver'),/^XAG/);
  assert.match(await after('and on h4?'),/^XAU[^\n]*\n• H4: /);assert.match(await after('why'),/^XAU, read again/);
  assert.match(await after('at what level is that dead'),/candle close of that timeframe/);
  assert.match(await after('what changed on the timeframes'),/^XAU since .*no direction changed/);
  for(const q of ['and then buy gold','do you agree','thanks mate','what time is it','open the journal','undo'])assert.equal(await after(q),null,q);
});

test('follow-ups read the named market again, on current candles',async()=>{
  const p=page();await p.say('analyse gold');
  for(const [q,k] of [['where is my invalidation on cable','GBPUSD'],['what would invalidate it on silver','XAG'],['and on h4?','XAG']])assert.match((await p.say(q)).text,new RegExp('^'+k+','),q);
  const first=(await p.say('what would invalidate it')).text;
  for(const B of Object.values(p.data))for(let i=1;i<=3;i++){const last=B.at(-1);B.push({time:last.time+(last.time-B.at(-2).time),open:last.close,high:last.close+1,low:1,close:2});}
  p.tick(29*60+86400*3);assert.equal(M.turn('why',p.env),null,'older than half an hour');
  const q=page();await q.say('analyse gold');q.data['15m'].at(-2).close=q.data['15m'].at(-2).low=1;
  assert.match((await q.say('where is it wrong')).text,/price is already beyond it/);assert.ok(first);
});

test('a setup question is about setups; a range keeps the frames between; worth-it is no request; one unknown message keeps the thread',async()=>{
  const p=page();await p.say('analyse gold');
  assert.match((await p.say('any long setups lining up')).text,/^XAU[^\n]*\nOnly the long side\. Setup:/);
  assert.deepEqual(M.intent('gold from daily down to 5 min').frames,['1d','4h','1h','15m','5m']);
  assert.deepEqual(M.intent('weekly to m15 breakdown for gold').frames,['1w','1d','4h','1h','15m']);
  assert.equal(M.intent('is top down analysis worth it'),null);
  assert.equal(M.turn('thanks mate',p.env),null);assert.match((await p.say('and on h4?')).text,/H4/);
  assert.equal(M.turn('thanks mate',p.env),null);assert.equal(M.turn('draw it',p.env),null,'a bare command after another subject is not mine');
  assert.equal(M.turn('why h4?',p.env),null,'two other messages end it');
});

test('timeframes left out stay out, monthly and hourly ranges are whole, and the words match the figures',async()=>{
  const F=q=>M.intent(q).frames;
  assert.deepEqual(F('top down gold not the weekly'),['1d','4h','1h','15m']);
  assert.deepEqual(F('mtf gold without the 15 minute'),['1d','4h','1h']);
  assert.deepEqual(F('gold from weekly to m15 without the daily or h1'),['1w','4h','15m']);
  assert.deepEqual(F('mtf gold from monthly down to 15 min'),['1w','1d','4h','1h','15m']);
  assert.deepEqual(F('gold monthly to hourly'),['1w','1d','4h','1h']);
  const p=page();await p.say('analyse gold');assert.doesNotMatch((await p.say('without the 15 minute')).text,/• M15/);
  let deep=0;
  for(let s=1;s<=80;s++){
    const q=page({data:Object.fromEntries(Object.keys(SEC).map((f,i)=>[f,walk(SEC[f],s*31+i*13)]))}),out=await M.read(q.env,ask),t=out.text;
    for(const x of out.data.reads)if(x.r.way&&!x.r.paused&&x.r.depth>=0.5){deep++;const N={'1d':'Daily','4h':'H4','1h':'H1','15m':'M15'}[x.f];assert.match(t,new RegExp('• '+N+': \\w+, pulling back'));}
    assert.doesNotMatch(t,/not visited since, price is in it/);
  }
  assert.ok(deep,'a deep retrace with a fresh extreme was seen');
});

test('more ways to name a range or leave one out; an unclear one is asked about',async()=>{
  const F=q=>M.intent(q).frames;
  assert.deepEqual(F('mtf gold not on m15'),['1d','4h','1h']);
  assert.deepEqual(F('analyse gold between 15m and 4h'),['4h','1h','15m']);
  assert.deepEqual(F('gold daily through 5 minute'),['1d','4h','1h','15m','5m']);
  assert.deepEqual(F('mtf gold d1-m15'),['1d','4h','1h','15m']);
  const p=page();for(const q of ['mtf gold except the lower ones','top down gold without the ltf'])assert.match((await p.say(q)).text,/^Which timeframes do you mean/,q);
  await p.say('analyse gold');assert.match((await p.say('except the lower ones')).text,/^Which timeframes/);assert.doesNotMatch((await p.say('not on m15')).text,/• M15/);
});
