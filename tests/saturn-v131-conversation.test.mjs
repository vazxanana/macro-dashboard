// node --test tests/saturn-v131-conversation.test.mjs: end-to-end conversation faults: “make it red” after drawing, undo of a colour
// change, a waiting preview kept through other talk, a replaced removal, and “mark the structure on each”
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const require=createRequire(import.meta.url);
const P=require('../assets/saturn-planner.js'),tasks=require('../assets/pet-tasks.js');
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

test('a waiting preview survives other talk: its own word draws it, a bare yes is asked about',async()=>{
  const p=page();await p.ok(full);P.release(p.env);
  assert.match((await p.say('yes')).text,/still waiting/);assert.equal(p.log.length,0);
  P.release(p.env);await p.ok('approve');assert.equal(p.drawn.xau.length,6);
});
test('a new conversation drops the waiting preview',async()=>{
  const p=page();await p.ok(full);P.drop(p.env);assert.equal(P.turn('approve',p.env),null);
});
test('a second removal says that it replaces the one that was waiting',async()=>{
  const p=page();p.env.deskCan=()=>false;await p.ok(full);await p.ok('approve');
  assert.doesNotMatch(await p.ok('remove the demand zone'),/replaces/);
  assert.match(await p.ok('remove number 1'),/replaces the change that was waiting .*that one was not made/);
});

function desk(){
  const d={lines:[],colour:null,tint:'sage',mem:{},calls:[]};
  const env={now:()=>1e12,load:()=>structuredClone(d.mem),save:m=>{d.mem=structuredClone(m);},alerts:()=>[],saveAlerts(){},onDesk:()=>true,shown:()=>'xau',
    tint:v=>{d.tint=v;},theme(){},view(){},look(){},looks:()=>({tint:d.tint,theme:'light',view:'simple',look:'standard'}),
    snap:()=>({s:'{}',lines:d.lines.map(x=>x.slice()),x:''}),async undesk(b){d.lines=b.lines.map(x=>x.slice());},
    async desk(a){d.calls.push(a.do);if(a.do==='mark'){d.lines=[['xau',2],['xau',1]];return 'Marked: two lines.';}
      if(a.do==='recolour'){d.lines=d.lines.map(x=>[x[0],x[1],a.colour]);return 'Made the 2 lines I drew '+a.said+'.';}return 'ok';}};
  return {d,say:q=>tasks.run(tasks.plan(q),env)};
}
test('“make it red” right after drawing colours the drawing, and each undo takes back the last change',async()=>{
  const p=desk();await p.say('mark yesterday high and low');
  await p.say('make it red');assert.equal(p.d.tint,'sage');assert.equal(p.d.lines[0][2],'#ef5350');
  await p.say('make it blue');assert.equal(p.d.tint,'sage');assert.equal(p.d.lines[0][2],'#2962ff');
  await p.say('undo');assert.equal(p.d.lines.length,2);assert.equal(p.d.lines[0][2],'#ef5350');
});
test('a site colour change is undone as itself, and the lines stay',async()=>{
  const p=desk();await p.say('mark yesterday high and low');await p.say('make the site red');assert.equal(p.d.tint,'red');
  await p.say('make it blue');assert.equal(p.d.tint,'blue');
  assert.match((await p.say('undo')).text,/colour is back to red/);assert.equal(p.d.tint,'red');assert.equal(p.d.lines.length,2);
});
test('“make the line red” is about the drawn lines',async()=>{
  const p=desk();await p.say('mark yesterday high and low');await p.say('make the line red');
  assert.equal(p.d.lines[0][2],'#ef5350');assert.equal(p.d.tint,'sage');
});
test('“mark the structure on each” turns the one markup switch on',()=>{
  for(const q of ['mark the structure on each','mark structure on each chart','mark structure on all charts','mark the structure on both charts'])
    assert.deepEqual(tasks.plan(q),[{do:'sight',k:'markup',on:true,market:null}],q);
});
test('a message the saved chats could not take still gets a reply',()=>{
  const s=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8'),i=s.indexOf('Could not open private chat');
  assert.match(s.slice(i,i+700),/message\('assistant','I didn’t catch that one[^']*',false\);offerHelp\(true,q\)/);
});
test('“mark the structure on each” is not read as a change to the drawn plan',async()=>{
  const p=page();await p.ok(full);await p.ok('approve');assert.equal(P.turn('mark the structure on each',p.env),null);
});

const changes={
  panel:p=>{p.panels[2]={...p.panels[1]};p.st.activeChart=2;},
  frame:p=>{p.panels[1].frame='4h';},
  loading:p=>{p.st.ready=false;},
  replay:p=>p.replay(NOW-100*H),
  close:p=>p.tick(H),
  correction:p=>{p.all.find(b=>b.time===Math.floor(NOW/H)*H-H).high++;},
  empty:p=>{p.all.length=0;}
};
for(const request of ['draw a box from 2000 to 2010','draw a ray at 2005','draw a note saying watch at 2000']){
  test(request+' requires unchanged preview context and fresh consent after refusal',async()=>{
    for(const [reason,change] of Object.entries(changes)){
      const p=page();
      await p.ok(request);
      const approval=P.turn('approve',p.env);
      change(p);
      assert.equal((await approval.run()).ok,false,reason);
      p.st.activeChart=1;p.panels[1].frame='1h';p.st.ready=true;p.replay(null);
      await p.say('approve');
      assert.deepEqual(p.log,[],reason);
    }
    const p=page({TZ:2*H});
    p.replay(NOW-100*H);await p.ok(request);
    p.replay(NOW-150*H);await p.say('approve');
    assert.deepEqual(p.log,[]);
    await p.ok(request);await p.ok('approve');
    const shape=p.log[0].add[0];
    assert.ok(shape.t1<=NOW-150*H&&(shape.t2??0)<=NOW-150*H);
  });
}
test('a forming candle is excluded from preview and replay cannot date drawings in the future',async()=>{
  const p=page();
  await p.ok('draw a note saying watch at 2000');
  p.all.find(b=>b.time===Math.floor(NOW/H)*H).close++;
  await p.ok('approve');
  assert.equal(p.log[0].add[0].t1,Math.floor(NOW/H)*H-H);
  p.replay(NOW+2*H);
  await p.say('draw a box from 2000 to 2010');await p.say('approve');
  for(const a of p.log)for(const d of a.add)assert.ok((d.t2??d.t1)+H<=NOW);
});

test('demand zone alert approval cannot reuse a changed chart or rewound level',async()=>{
  for(const [reason,change] of Object.entries(changes)){
    const p=page();
    await p.ok('draw the latest demand zone');await p.ok('approve');
    await p.ok('alert me at the demand zone');
    const count=p.log.length;
    change(p);
    assert.equal((await p.say('approve alert')).ok,false,reason);
    p.st.activeChart=1;p.panels[1].frame='1h';p.st.ready=true;p.replay(null);
    await p.say('approve alert');
    assert.equal(p.log.length,count,reason);
    assert.ok(p.drawn.xau.every(row=>!JSON.parse(row).alert));
  }
});

test('an existing script teaches an EMA pair only when newly shown',async()=>{
  for(const shown of [false,true]){
    const p=page(),desk=p.env.desk;
    p.env.desk=a=>a.do==='script'?{id:'existing',own:false,shown}:desk(a);
    await p.ok('ema 9/21 crosses and vwap');await p.ok('approve');
    assert.deepEqual((p.mem.x.planner.pairs||[]).map(x=>[x.a,x.b]),shown?[[9,21]]:[]);
  }
});

test('incomplete rollback survives drop without claiming unrelated chat',async()=>{
  const p=page();
  await p.ok('draw a ray at 2005 then add EMA 20');
  p.fail(a=>a.do==='ind');
  assert.equal((await p.say('approve')).ok,false);
  assert.equal(p.drawn.xau.length,1);
  changes.panel(p);
  assert.equal((await p.say('undo')).ok,false);
  P.drop(p.env);
  for(const q of ['hello','how are you?','show me a joke','cancel my reminder','yes','no'])assert.equal(P.turn(q,p.env),null,q);
  for(const q of ['continue','skip that step','draw a ray at 2006','approve'])assert.equal((await p.say(q)).ok,false,q);
  assert.equal(p.drawn.xau.length,1);
  p.st.activeChart=1;
  await p.ok('undo');
  assert.deepEqual(p.drawn.xau,[]);
});

test('an alert must start from a live level on the same panel and closed candle',async()=>{
  for(const mode of ['replay','panel','close','live']){
    const p=page();
    if(mode==='replay')p.replay(NOW-100*H);
    await p.ok('draw the latest demand zone');await p.ok('approve');
    if(mode==='replay')p.replay(null);
    if(mode==='panel'||mode==='close')changes[mode](p);
    const n=p.log.length;
    const preview=await p.say('alert me at the demand zone');
    assert.equal(preview.ok,mode==='live',mode);
    await p.say('approve alert');
    assert.equal(p.log.length,n+Number(mode==='live'),mode);
    if(mode==='live')assert.equal(p.log.at(-1).add[0].alert,true);
  }
});
