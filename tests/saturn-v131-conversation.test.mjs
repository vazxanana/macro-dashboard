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
