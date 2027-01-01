import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import tasks from '../assets/pet-tasks.js';
import C from '../assets/cp-core.js';

const source=readFileSync(new URL('../assets/charts-pro.js',import.meta.url),'utf8');
const code=source.slice(source.indexOf('  function petDriver(){'),source.indexOf('  // what assets/saturn-control.js reads'));
const targets=[{market:'xau',frame:'1h'},{market:'btc',frame:'4h'},{market:'eth',frame:'15m'},{market:'xau',frame:'4h'}];
const bb={t:'bb',n:18,k:3},macd={t:'macd',f:9,s:25,g:7},vwap={t:'vwap',a:1},ema={t:'ema',n:20};
const hidden={t:'ema',p:{n:20},w:3,off:true};

async function grid(count=2,initial=[]){
 const S=C.normState({});S.n=1;S.act=0;S.lay='1x1';S.cells[0]={k:'nq',tf:'1h'};S.ind=C.cleanInd(initial);
 const CELLS=[],renders=[],focus=[];
 function inds(c){
  renders.push(c.i);
  let panes=0;
  c.rows=S.ind.filter(x=>!x.off&&(C.IND[x.t].on!=='osc'||++panes<=4)).map(x=>({
   x,vals:C.IND[x.t].out(c.bars,x.p,x).map((line,i)=>({...line,hid:!C.lineOn(x,i,line)}))
  }));
 }
 function load(i){
  const c=CELLS[i]??={i,token:0},slot=S.cells[i];
  c.token++;c.key=slot.k+'|'+slot.tf;c.studyKey=c.key;c.fresh=true;c.stale=false;
  c.bars=Array.from({length:165},(_,j)=>{
   const close=3000+i*100+Math.sin(j/6)*8+j*.04;
   return {time:1700000000+j*3600,open:close-.5,high:close+1+j%3,low:close-1-j%5,close,volume:80+j%17};
  });
  inds(c);
 }
 load(0);
 const ctx={C,S,CELLS,window:{},document:{hidden:false},WIDE:{matches:true},ACCT_U:'member',GUEST:false,VT:false,VIEW:false,POP:false,
  lookLayoutRevision:0,allowed:true,act:()=>CELLS[S.act],bar(){},wl(){},save(){},sessSoon(){},legend(){},setTimeout,inds,
  layout(n){S.n=n;S.lay=C.layFor(n);ctx.lookLayoutRevision++;for(let i=0;i<n;i++)load(i);},
  market1(i,k){S.cells[i].k=k;load(i);},tf1(i,tf){S.cells[i].tf=tf;load(i);},
  setAct(i){focus.push(i);S.act=i;}
 };
 const driver=runInNewContext(code+';petDriver()',ctx);
 const view=await driver.chartBatchPanels(targets.slice(0,count),()=>ctx.allowed);
 assert.ok(view.ok,view.text);
 renders.length=0;
 return {ctx,driver,S,CELLS,renders,focus,view,settings:()=>JSON.parse(JSON.stringify(S.ind))};
}

for(const count of [2,3,4])test('one shared group has independent values on '+count+' panels without focus changes',async()=>{
 const {driver,S,CELLS,renders,focus,view,settings}=await grid(count);
 const result=view.studies([ema,bb,macd,vwap]);
 assert.ok(result.ok,result.text);
 assert.match(result.text,/EMA 20/);
 assert.match(result.text,/MACD 9\/25\/7/);
 assert.match(result.text,new RegExp(count+' panels'));
 assert.deepEqual(renders,CELLS.map(c=>c.i));
 assert.equal(S.act,0);assert.deepEqual(focus,[]);
 assert.equal(driver.can('studies'),false);
 assert.equal(driver.studies,undefined);
 assert.equal(settings().length,4);
 for(const c of CELLS){
  assert.equal(c.rows.length,4);
  for(const row of c.rows){
   const ref=C.IND[row.x.t].out(c.bars,row.x.p,row.x);
   for(const [i,line] of row.vals.entries())if(!line.hid){
    assert.ok(Number.isFinite(line.v.at(-1)));
    assert.equal(line.v.at(-1),ref[i].v.at(-1));
   }
  }
 }
 assert.equal(new Set(CELLS.map(c=>c.rows[0].vals[0].v.at(-1))).size,count);
 assert.ok(view.select(count-1));assert.ok(view.current(count-1));
});

test('matching hidden defaults revive once without overwriting distinct studies',async()=>{
 const {settings,view,renders}=await grid(2,[hidden,{t:'bb',p:{n:18,k:2}},{t:'vwap',p:{a:1,k:3},w:2,off:true}]);
 assert.ok(view.studies([ema,vwap,bb]).ok);
 const after=settings();
 assert.deepEqual(after,[{t:'ema',p:{n:20},w:3},{t:'bb',p:{n:18,k:2}},{t:'vwap',p:{a:1,k:3},w:2},{t:'bb',p:{n:18,k:3}}]);
 assert.ok(view.select(1));
 assert.ok(view.studies([ema,bb,vwap]).ok);
 assert.deepEqual(settings(),after);
 assert.deepEqual(renders,[0,1]);
});

test('missing or invalid output on the second panel restores all panels and settings',async()=>{
 for(const fail of [c=>c.rows.pop(),c=>c.rows[1].bad=true,c=>c.rows[1].vals[2].hid=true,
   c=>c.rows[1].vals[1].v.fill(null),c=>c.stale=true,c=>c.token++]){
  const {ctx,settings,view,CELLS}=await grid(3,[hidden]),before=settings(),render=ctx.inds;
  ctx.inds=c=>{render(c);if(c.i===1&&c.rows.length)fail(c);};
  assert.equal(view.studies([ema,bb]).ok,false,String(fail));
  assert.deepEqual(settings(),before);
  assert.ok(CELLS.every(c=>c.rows.length===0));
 }
});

test('unavailable data in just one panel fails the entire indicator group',async()=>{
 for(const fail of [c=>c.bars.forEach(b=>b.volume=0),c=>c.bars.length=6]){
  const {CELLS,view,settings}=await grid(4);fail(CELLS.at(-1));
  assert.equal(view.studies([vwap,bb]).ok,false);
  assert.deepEqual(settings(),[]);
  assert.ok(CELLS.every(c=>!c.rows.length));
 }
});

test('stale panel, wrong account and expired request cannot start a shared study update',async()=>{
 for(const change of [c=>c.allowed=false,c=>c.ACCT_U='different',c=>c.document.hidden=true,c=>c.S.act=1,
   c=>c.CELLS[1].replay=true,c=>c.CELLS[1].studyKey='other',c=>c.CELLS[1].stale=true,c=>c.S.cells[1].tf='1h']){
  const {ctx,view,renders,settings}=await grid();change(ctx);
  assert.equal(view.studies([ema]).ok,false,String(change));
  assert.deepEqual(renders,[]);assert.deepEqual(settings(),[]);
 }
});

test('foreign keys, overflow and missing oscillator space cannot leak a partial study',async()=>{
 const full=await grid(2,[hidden,...Array.from({length:6},(_,i)=>({t:'wma',p:{n:i+10}}))]),before=full.settings();
 for(const batch of [null,[],[ema,{...macd,account:'other'}],[ema,{...vwap,panel:1}],[ema,bb,macd]]){
  assert.equal(full.view.studies(batch).ok,false);
  assert.deepEqual(full.settings(),before);
 }
 const panes=await grid(2,['rsi','adx','atr','cci'].map(t=>({t,p:{n:14}}))),start=panes.settings();
 assert.equal(panes.view.studies([bb,macd]).ok,false);
 assert.deepEqual(panes.settings(),start);
 assert.ok(panes.CELLS.every(c=>c.rows.length===4));
});

test('already configured indicators are still checked on inactive charts',async()=>{
 const {CELLS,view,settings,renders}=await grid(3,[{t:'bb',p:{n:18,k:3}}]),before=settings();
 CELLS[2].rows[0].vals[1].hid=true;
 assert.equal(view.studies([bb]).ok,false);
 assert.deepEqual(settings(),before);
 assert.deepEqual(renders,[]);
});

for(const count of [2,3,4])test('shared undo restores all '+count+' charts without moving panel focus',async()=>{
 const {ctx,S,CELLS,view,settings,focus,renders}=await grid(count,[hidden,{t:'bb',p:{n:18,k:2}}]);
 const before=settings(),values=CELLS.map(c=>c.rows[0].vals[0].v.at(-1));
 assert.ok(view.select(count-1));
 const result=view.studies([ema,bb,vwap]);
 assert.ok(result.ok,result.text);
 const duplicate=view.studies([ema,bb,vwap]);
 assert.ok(duplicate.ok,duplicate.text);
 assert.equal(duplicate.undo,undefined);
 if(count===2)assert.ok(view.select(0));
 else ctx.setAct(1);
 const active=S.act,previousFocus=focus.slice();
 renders.length=0;
 assert.equal(result.undo(),true);
 assert.deepEqual(settings(),before);
 assert.deepEqual(renders,CELLS.map(c=>c.i));
 assert.ok(CELLS.every(c=>c.rows.length===1));
 assert.deepEqual(CELLS.map(c=>c.rows[0].vals[0].v.at(-1)),values);
 assert.equal(S.act,active);assert.deepEqual(focus,previousFocus);
 assert.equal(result.undo(),false);
 assert.deepEqual(renders,CELLS.map(c=>c.i));
});

test('shared undo refuses changed settings, inactive panel staleness and expired permissions',async()=>{
 for(const change of [c=>c.allowed=false,c=>c.ACCT_U='different',c=>c.document.hidden=true,c=>c.lookLayoutRevision++,
   c=>c.CELLS[1].token++,c=>c.CELLS[1].replay=true,c=>c.CELLS[1].studyKey='other',c=>c.CELLS[1].stale=true,
   c=>c.S.cells[1].tf='1h',c=>c.S.ind[0].w=2,c=>c.S.ind[1].p.k=4,c=>c.S.act=2]){
  const {ctx,view,renders,settings}=await grid(2,[hidden]);
  const result=view.studies([ema,bb]);
  assert.ok(result.ok,result.text);
  change(ctx);
  const before=settings();renders.length=0;
  assert.equal(result.undo(),false,String(change));
  assert.deepEqual(settings(),before);
  assert.deepEqual(renders,[]);
 }
});

test('a stale inactive panel mid-undo rolls back to the full shared group',async()=>{
 const {ctx,CELLS,view,settings}=await grid(3,[hidden]);
 const result=view.studies([ema,bb]),after=settings(),render=ctx.inds;
 ctx.inds=c=>{render(c);if(c.i===2&&!c.rows.length)c.stale=true;};
 assert.equal(result.undo(),false);
 assert.deepEqual(settings(),after);
 assert.ok(CELLS.every(c=>c.rows.length===2));
});

test('drawing refocus follows manual panel changes only on the original fresh layout',async()=>{
 const {ctx,view,S}=await grid(2);
 ctx.setAct(1);
 assert.equal(view.refocus(0),true);
 assert.equal(S.act,0);
 ctx.CELLS[0].stale=true;
 assert.equal(view.refocus(1),false);
 assert.equal(S.act,0);
 ctx.CELLS[0].stale=false;
 ctx.CELLS[1].token++;
 assert.equal(view.refocus(1),false);
 assert.equal(S.act,0);
});

test('all eight advanced studies fit the grid together and undo as one group',async()=>{
 const command='open Gold 1h and Bitcoin 4h side by side, add Supertrend and Keltner and Ichimoku and stochastic and VWMA and ROC and momentum and OBV on both';
 const intent=tasks.chartPanelsIntent(command);
 const {view,CELLS,settings}=await grid(2);
 const result=view.studies(intent.panelSteps[0].indicators);
 assert.ok(result.ok,result.text);
 assert.equal(settings().length,8);
 for(const cell of CELLS){
  const lines=cell.rows.flatMap(row=>row.vals.filter(x=>!x.hid));
  assert.equal(lines.length,14);
  assert.ok(lines.every(line=>Number.isFinite(line.v.at(-1))));
 }
 assert.equal(result.undo(),true);
 assert.deepEqual(settings(),[]);
 assert.ok(CELLS.every(cell=>cell.rows.length===0));
});

for(const [phrase,types] of [
 ['LSMA 22, ALMA 12, envelope 22 1.5%, Alligator 14 9 6 and daily pivot points','lsma alma env gator piv'],
 ['PPO 9 21 6, TRIX 14, TSI 23 12 7 and ultimate oscillator 6 13 24','ppo trix tsi uo'],
 ['CMO 12, Connors RSI 4 3 80, Coppock curve 15 10 9 and KST 8','cmo crsi copp kst'],
 ['RVGI 12, Elder ray 15, Vortex 17 and Bollinger %B 21 2.2','rvgi elder vortex bbp'],
 ['Bollinger width 21 2.3, standard deviation 18, mass index 21 and accumulation distribution','bbw sd mass ad'],
 ['Chaikin oscillator 4 12, price volume trend, force index 11 and ease of movement 12','cho pvt force eom']
])test('grouped settings render across the grid with independent undo for '+types,async()=>{
 const intent=tasks.chartPanelsIntent('open Gold 1h and Bitcoin 4h side by side, add '+phrase+' on both then draw Fibonacci on Gold');
 assert.ok(intent,phrase);
 const list=intent.panelSteps[0].indicators;
 assert.equal(list.map(x=>x.t).join(' '),types);
 assert.deepEqual(intent.panelSteps[1],{index:0,drawing:'draw fibonacci'});
 const {driver,view,CELLS,settings}=await grid(2);
 const caption=driver.chartBatchCaption(list);
 assert.equal(caption.split(' + ').length,list.length);
 assert.doesNotMatch(caption,/undefined|NaN/);
 const result=view.studies(list);
 assert.ok(result.ok,result.text);
 for(const label of caption.split(' + '))assert.ok(result.text.includes(label),result.text);
 for(const cell of CELLS){
  assert.equal(cell.rows.length,list.length);
  for(const row of cell.rows){
   const ref=C.IND[row.x.t].out(cell.bars,row.x.p);
   assert.equal(row.vals.length,ref.length);
   for(const [i,line] of row.vals.entries()){
    assert.ok(!line.hid&&Number.isFinite(line.v.at(-1)),row.x.t);
    assert.equal(line.v.at(-1),ref[i].v.at(-1));
   }
  }
 }
 assert.equal(result.undo(),true);
 assert.deepEqual(settings(),[]);
});

const profile={t:'vprof',rows:48,va:68};
function profileCharts({ctx,CELLS}){
 const calls=[];
 ctx.window.msCharts={list:CELLS.map(c=>({id:'cp'+c.i,chart:c.chart={}}))};
 ctx.window.msVprofVerify=(cx,rows,va)=>{
  calls.push([cx.id,rows,va]);
  return true;
 };
 return calls;
}
test('profile updates the visible slot on both charts without losing colours or hidden profiles',async()=>{
 const g=await grid(2,[{t:'vprof',off:true,p:{rows:48,va:68}},{t:'vprof',p:{rows:76,va:80},c:['#ffaa00']}]);
 const calls=profileCharts(g),before=g.settings();
 const result=g.view.studies([profile,ema]);
 assert.ok(result.ok,result.text);
 assert.match(result.text,/Volume profile 48 rows, 68% value area/);
 assert.deepEqual(calls,[['cp0',48,68],['cp1',48,68]]);
 assert.deepEqual(g.settings(),[before[0],{...before[1],p:{rows:48,va:68}},{t:'ema',p:{n:20}}]);
 assert.equal(result.undo(),true);
 assert.deepEqual(g.settings(),before);
});
test('a missing, stale or failed profile on a second chart rolls back the whole group',async()=>{
 for(const failure of ['missing','stale','partial','throws']){
  const g=await grid(2,[hidden]),before=g.settings();
  profileCharts(g);
  const w=g.ctx.window;
  if(failure==='missing')delete w.msVprofVerify;
  if(failure==='stale')w.msCharts.list[1].chart={};
  if(failure==='partial')w.msVprofVerify=cx=>cx.id==='cp0';
  if(failure==='throws')w.msVprofVerify=()=>{throw Error('no canvas');};
  assert.equal(g.view.studies([ema,profile]).ok,false,failure);
  assert.deepEqual(g.settings(),before);
  assert.ok(g.CELLS.every(c=>c.rows.length===0));
 }
});
test('exact validation rejects two profiles or unsafe settings before painting',async()=>{
 const g=await grid(),calls=profileCharts(g);
 for(const list of [[profile,{...profile,rows:22}],...[{rows:9},{rows:201},{rows:20.1},{va:9},{va:100},{va:'68'},{va:10.1},{foo:1}].map(x=>[{...profile,...x}])]){
  assert.equal(g.view.studies(list).ok,false);
  assert.deepEqual(g.settings(),[]);
 }
 assert.deepEqual(calls,[]);
});
test('a full chart can restore a hidden profile and undo without deleting a newer edit',async()=>{
 const g=await grid(2,[{t:'vprof',off:true},...Array.from({length:7},(_,i)=>({t:'ema',p:{n:20+i}}))]);
 profileCharts(g);
 const result=g.view.studies([profile]);
 assert.ok(result.ok,result.text);
 assert.equal(g.settings().length,8);
 assert.deepEqual(g.settings()[0],{t:'vprof',p:{rows:48,va:68}});
 g.S.ind[0].p.va=82;
 assert.equal(result.undo(),false);
 assert.equal(g.settings()[0].p.va,82);
});


const periodEdit=(value,field='length')=>[{field,value}];
const labels=result=>Array.from(result.nativeChoices,x=>x.name);
test('native corrections retain request order, exact style and independent undo after refocus',async()=>{
 const prior=[{t:'bb',p:{n:18,k:3},w:3,c:['#123456'],fill:{c:'#aaaaaa',a:.2}},hidden];
 const g=await grid(3,prior),first=g.view.studies([ema,macd,bb,{t:'rsi',n:14}]);
 assert.deepEqual(labels(first),['EMA 20','MACD 9/25/7','Bollinger Bands 18/3','RSI 14']);
 assert.equal(first.savedChoices,undefined);
 assert.equal(first.adjustSaved,undefined);
 const before=g.settings();
 assert.ok(g.view.select(1));
 const a=first.nativeChoices[2].adjust(periodEdit(24,'period'));
 assert.ok(a.ok,a.text);
 assert.deepEqual(labels(a),['EMA 20','MACD 9/25/7','Bollinger Bands 24/3','RSI 14']);
 const after=g.settings();
 assert.deepEqual(after,[{...before[0],p:{n:24,k:3}},...before.slice(1)]);
 const b=a.nativeChoices[0].adjust(periodEdit(50));
 assert.ok(b.ok,b.text);
 assert.equal(g.S.act,1);
 assert.deepEqual(g.settings()[1],{...before[1],p:{n:50}});
 for(const c of g.CELLS){
  for(const row of c.rows.slice(0,2)){
   const lines=C.IND[row.x.t].out(c.bars,row.x.p);
   assert.deepEqual(row.vals.map(v=>v.v.at(-1)),lines.map(v=>v.v.at(-1)));
  }
 }
 assert.equal(a.undo(),false);
 assert.equal(b.undo(),true);
 assert.deepEqual(g.settings(),after);
 assert.equal(a.undo(),true);
 assert.deepEqual(g.settings(),before);
 assert.equal(first.undo(),true);
 assert.deepEqual(g.settings(),prior);
 assert.equal(first.nativeChoices[0].adjust(periodEdit(30)).ok,false);
});

test('active-chart native edits verify all cells and roll back when a second panel fails',async()=>{
 const g=await grid(),state={market:'xau',frame:'1h',layout:2,activeChart:1};
 const first=g.driver.chartBatchStudies([ema,bb],state),before=g.settings(),render=g.ctx.inds;
 assert.ok(first.ok,first.text);
 g.ctx.inds=c=>{render(c);if(c.i===1&&c.rows[1].x.p.n===40)c.rows[1].vals[2].hid=true;};
 assert.equal(first.nativeChoices[1].adjust(periodEdit(40)).ok,false);
 assert.deepEqual(g.settings(),before);
 assert.ok(g.CELLS.every(c=>c.rows[1].x.p.n===18&&!c.rows[1].vals[2].hid));
 const changed=first.nativeChoices[1].adjust(periodEdit(32));
 assert.ok(changed.ok,changed.text);
 assert.ok(g.CELLS.every(c=>c.rows[1].x.p.n===32));
 assert.equal(changed.undo(),true);
 assert.deepEqual(g.settings(),before);
});

test('native correction rejects another slot, invalid arguments and cancelled requests without rendering',async()=>{
 const g=await grid(2,[{t:'ema',p:{n:50},off:true}]);
 const initial=g.view.studies([ema,{t:'ema',n:30}]),before=g.settings(),count=g.renders.length;
 const {adjust}=initial.nativeChoices[0];
 for(const bad of [null,[],periodEdit(30),periodEdit(50),periodEdit(0),periodEdit(501),periodEdit(3.5),
  periodEdit('20'),periodEdit(true),periodEdit(10,'multiplier'),[...periodEdit(12),...periodEdit(13,'period')],
  [{field:'length',value:20,slot:2}]]){
  assert.equal(adjust(bad).ok,false,JSON.stringify(bad));
 }
 assert.equal(adjust(periodEdit(14),{aborted:true}).ok,false);
 assert.equal(adjust(periodEdit(14),null,()=>false).ok,false);
 assert.equal(g.renders.length,count);
 assert.deepEqual(g.settings(),before);
 const noop=adjust(periodEdit(20));
 assert.equal(noop.ok,true);
 assert.equal(noop.undo,undefined);
 assert.deepEqual(labels(noop),['EMA 20','EMA 30']);
});

test('manual edits, changed grid or account and lost permission revoke native adjustments',async()=>{
 for(const change of [g=>g.S.ind[0].w=3,g=>g.ctx.allowed=false,g=>g.ctx.ACCT_U='different',
  g=>g.ctx.window.localStorage={getItem:()=>'{"u":"other"}'},g=>g.ctx.document.hidden=true,
  g=>g.ctx.lookLayoutRevision++,g=>g.CELLS[1].token++,g=>g.CELLS[0].stale=true,g=>g.CELLS[1].replay=true]){
  const g=await grid(),first=g.view.studies([ema]);
  change(g);
  const before=g.settings();
  assert.equal(first.nativeChoices[0].adjust(periodEdit(25)).ok,false,String(change));
  assert.deepEqual(g.settings(),before);
 }
});

test('every built-in batch study with an n parameter preserves its other native settings',async()=>{
 for(const [t,d] of Object.entries(C.IND)){
  if(!d.p.some(([k])=>k==='n'))continue;
  const g=await grid(),p=Object.fromEntries(d.p.map(([key,,v])=>[key,v]));
  const first=g.view.studies([{t,...p}]);
  assert.ok(first.ok,t+' '+first.text);
  const n=p.n===12?13:12;
  const result=first.nativeChoices[0].adjust(periodEdit(n));
  assert.ok(result.ok,t+' '+result.text);
  assert.deepEqual(g.settings(),[{t,p:{...p,n}}],t);
  assert.ok(result.undo(),t);
  assert.deepEqual(g.settings(),[{t,p}],t);
 }
});

test('MACD changes all three periods in one render per panel with exact independent undo',async()=>{
 const g=await grid(4,[{t:'macd',p:{f:9,s:25,g:7},w:3,c:['#123456']}]);
 const first=g.view.studies([bb,macd]),before=g.settings(),count=g.renders.length;
 assert.deepEqual(Array.from(first.nativeChoices[1].fields),['fast','slow','signal']);
 const edit=first.nativeChoices[1].adjust([{field:'fast',value:27},{field:'slow',value:39},{field:'signal',value:10}]);
 assert.ok(edit.ok,edit.text);
 assert.deepEqual(labels(edit),['Bollinger Bands 18/3','MACD 27/39/10']);
 assert.equal(g.renders.length,count+4);
 const p={f:27,s:39,g:10};
 assert.deepEqual(g.settings(),[{...before[0],p},before[1]]);
 for(const cell of g.CELLS){
  assert.deepEqual(cell.rows[0].vals.map(l=>l.v.at(-1)),C.IND.macd.out(cell.bars,p).map(l=>l.v.at(-1)));
 }
 const follow=edit.nativeChoices[1].adjust(periodEdit(8,'signal'));
 assert.ok(follow.ok,follow.text);
 assert.deepEqual(g.settings()[0].p,{...p,g:8});
 assert.ok(follow.undo());assert.ok(edit.undo());
 assert.deepEqual(g.settings(),before);
});

test('invalid native combinations and collisions are rejected before drawing',async()=>{
 const g=await grid(2,[{t:'macd',p:{f:9,s:25,g:5},off:true}]);
 const first=g.view.studies([macd,bb]),before=g.settings(),count=g.renders.length;
 const [m,b]=first.nativeChoices;
 for(const input of [periodEdit(25,'fast'),periodEdit(8,'slow'),periodEdit(5,'signal'),periodEdit(4.2,'signal'),
  periodEdit(20),periodEdit(2,'width'),[...periodEdit(11,'fast'),...periodEdit(7,'slow')]]){
  assert.equal(m.adjust(input).ok,false,JSON.stringify(input));
 }
 for(const v of [true,'2',0,11,2.12]){
  assert.equal(b.adjust([...periodEdit(24),...periodEdit(v,'width')]).ok,false);
 }
 assert.equal(g.renders.length,count);
 assert.deepEqual(g.settings(),before);
});

test('fractional bands and multipliers change without losing length or other slots',async()=>{
 for(const t of ['bb','bbp','bbw','kc','st']){
  const g=await grid(),field=t==='kc'||t==='st'?'multiplier':'width';
  const first=g.view.studies([{t,n:18,k:2},ema]);
  assert.deepEqual(Array.from(first.nativeChoices[0].fields),['length',field]);
  const a=first.nativeChoices[0].adjust(periodEdit(2.5,field));
  assert.ok(a.ok,t+' '+a.text);
  assert.deepEqual(g.settings()[0].p,{n:18,k:2.5});
  const b=a.nativeChoices[0].adjust([...periodEdit(22),...periodEdit(3.7,field)]);
  assert.ok(b.ok,t+' '+b.text);
  assert.deepEqual(g.settings(),[{t,p:{n:22,k:3.7}},{t:'ema',p:{n:20}}]);
  assert.ok(b.undo());assert.ok(a.undo());
 }
});

test('related oscillators expose only their own supported periods',async()=>{
 for(const t of ['ppo','cho']){
  const g=await grid(),first=g.view.studies([{t,f:9,s:25,...(t==='ppo'?{g:7}:{})}]);
  const choice=first.nativeChoices[0];
  assert.deepEqual(Array.from(choice.fields),t==='ppo'?['fast','slow','signal']:['fast','slow']);
  if(t==='cho')assert.equal(choice.adjust(periodEdit(5,'signal')).ok,false);
  const a=choice.adjust(periodEdit(8,'fast'));
  assert.ok(a.ok,t+' '+a.text);
  assert.equal(g.settings()[0].p.f,8);
  assert.ok(a.undo());
 }
});

const settingsPatch=patch=>Object.entries(patch).map(([field,value])=>({field,value}));
test('extended native settings update in place across panels with atomic validation and undo',async()=>{
 for(const [t,patch,expected,bad] of [
  ['ichi',{conversion:10,base:22,'span b':44},{a:10,b:22,c:44},{conversion:30,base:22}],
  ['gator',{jaw:17,teeth:10,lips:7},{a:17,b:10,c:7},{teeth:5,lips:8}],
  ['stoch',{length:16,smoothing:5},{n:16,d:5},{length:12,smoothing:1}],
  ['env',{percent:1.7},{n:20,k:1.7},{length:18,percent:50.1}],
  ['tsi',{long:22,short:10,signal:6},{a:22,b:10,g:6},{long:10,short:11}],
  ['uo',{short:6,middle:12,long:24},{a:6,b:12,c:24},{middle:5,short:8}],
  ['crsi',{'rsi length':5,'streak length':3,'rank length':30},{a:5,b:3,c:30},{'rank length':501}],
  ['copp',{'long roc':19,'short roc':10,length:12},{a:19,b:10,n:12},{'long roc':9,'short roc':10}],
  ['piv',{anchor:1},{a:1},{anchor:3}]
 ]){
  const g=await grid(3),p=Object.fromEntries(C.IND[t].p.map(([k,,v])=>[k,v]));
  const first=g.view.studies([{t,...p},ema]);
  assert.ok(first.ok,t+' '+first.text);
  const before=g.settings(),count=g.renders.length,choice=first.nativeChoices[0];
  assert.equal(choice.adjust(settingsPatch(bad)).ok,false,t);
  assert.deepEqual(g.settings(),before,t);
  assert.equal(g.renders.length,count,t);
  const result=choice.adjust(settingsPatch(patch));
  assert.ok(result.ok,t+' '+result.text);
  assert.deepEqual(g.settings(),[{t,p:expected},before[1]],t);
  assert.equal(g.renders.length,count+3,t);
  assert.ok(result.undo(),t);
  assert.deepEqual(g.settings(),before,t);
 }
});

test('VWAP preserves optional bands on anchor changes and reveals both on multiplier edits',async()=>{
 const g=await grid(2,[{t:'vwap',p:{a:1,k:3},w:2,on:[true,false,false],dp:3}]);
 const first=g.view.studies([vwap]),before=g.settings();
 const choice=first.nativeChoices[0];
 for(const multiplier of [0,10.1,2.25,true])assert.equal(choice.adjust(settingsPatch({multiplier})).ok,false);
 const day=choice.adjust(settingsPatch({anchor:0}));
 assert.ok(day.ok,day.text);
 assert.deepEqual(g.settings(),[{...before[0],p:{a:0,k:3}}]);
 const bands=day.nativeChoices[0].adjust(settingsPatch({anchor:2,multiplier:0.5}));
 assert.ok(bands.ok,bands.text);
 assert.deepEqual(g.settings(),[{...before[0],p:{a:2,k:.5},on:[true,true,true]}]);
 for(const c of g.CELLS)assert.ok(c.rows[0].vals.every(l=>!l.hid&&Number.isFinite(l.v.at(-1))));
 assert.ok(bands.undo());assert.ok(day.undo());
 assert.deepEqual(g.settings(),before);
});

test('volume profile edits verify each painted panel and restore state when any paint fails',async()=>{
 const g=await grid(2),seen=[];
 g.ctx.window.msCharts={list:g.CELLS.map(c=>({id:'cp'+c.i,chart:c.chart={}}))};
 g.ctx.window.msVprofVerify=(cx,rows,va)=>{
  seen.push([cx.id,rows,va]);
  return cx.id!=='cp1'||rows!==101;
 };
 const first=g.view.studies([{t:'vprof',rows:60,va:70}]),before=g.settings();
 assert.ok(first.ok,first.text);
 const choice=first.nativeChoices[0];
 for(const patch of [{rows:9},{rows:201},{'value area':100},{rows:40.5},{'value area':9},{rows:101}]){
  assert.equal(choice.adjust(settingsPatch(patch)).ok,false);
  assert.deepEqual(g.settings(),before);
 }
 const result=choice.adjust(settingsPatch({rows:90,'value area':75}));
 assert.ok(result.ok,result.text);
 assert.deepEqual(seen.slice(-2),[['cp0',90,75],['cp1',90,75]]);
 assert.deepEqual(g.settings(),[{t:'vprof',p:{rows:90,va:75}}]);
 assert.ok(result.undo());assert.deepEqual(g.settings(),before);
});

test('every configurable built-in offers a spoken follow-up for every chart parameter',async()=>{
 for(const [t,d] of Object.entries(C.IND)){
  if(!d.p.length)continue;
  const g=await grid(),p=Object.fromEntries(d.p.map(([key,,v])=>[key,v]));
  if(t==='vwap')delete p.k;
  if(t==='vprof'){
   g.ctx.window.msCharts={list:g.CELLS.map(c=>({id:'cp'+c.i,chart:c.chart={}}))};
   g.ctx.window.msVprofVerify=()=>true;
  }
  const first=g.view.studies([{t,...p}]);
  assert.ok(first.ok,t+' '+first.text);
  const [choice]=first.nativeChoices;
  assert.equal(new Set(choice.fields).size,d.p.length,t);
  const before=g.settings(),defaults=before[0].p;
  const controls={length:'n',fast:'f',slow:'s',signal:'g',multiplier:'k',width:'k',anchor:'a',
   conversion:'a',base:'b','span b':'c',smoothing:'d',percent:'k',jaw:'a',teeth:'b',lips:'c',
   short:t==='uo'?'a':'b',middle:'b',long:t==='uo'?'c':'a','rsi length':'a','streak length':'b',
   'rank length':'c','long roc':'a','short roc':'b',rows:'rows','value area':'va'};
  for(const field of choice.fields){
   const key=controls[field],value=defaults[key]+1;
   const q='set '+field+' to '+(field==='anchor'?'weekly':value);
   const parsed=tasks.chartNativeFollowup(q);
   assert.deepEqual(parsed,[{field,value}],t+' '+q);
   const change=choice.adjust(parsed);
   assert.ok(change.ok,t+' '+q+' '+change.text);
   assert.deepEqual(g.settings()[0].p,{...defaults,[key]:value},t+' '+q);
   assert.ok(change.undo(),t+' '+q);
   assert.deepEqual(g.settings(),before,t+' '+q);
  }
 }
});

const nativeChange=(index,patch)=>({index,inputs:settingsPatch(patch)});
test('one redraw and one undo cover a mixed native group across four panels',async()=>{
 const g=await grid(4,[{t:'bb',p:{n:18,k:3},w:3,c:['#123456']},hidden]);
 const initial=g.view.studies([ema,macd,bb]),before=g.settings(),count=g.renders.length;
 const edits=[nativeChange(2,{width:2.5}),nativeChange(0,{length:22}),nativeChange(1,{fast:27,slow:42})];
 const result=initial.adjustNativeGroup(edits);
 assert.ok(result.ok,result.text);
 assert.equal(g.renders.length,count+4);
 assert.deepEqual(labels(result),['EMA 22','MACD 27/42/7','Bollinger Bands 18/2.5']);
 assert.match(result.text,/Bollinger Bands 18\/2\.5, EMA 22, MACD 27\/42\/7 on all 4 panels/);
 assert.deepEqual(g.settings(),[{...before[0],p:{n:18,k:2.5}},{...before[1],p:{n:22}},{...before[2],p:{f:27,s:42,g:7}}]);
 for(const cell of g.CELLS)for(const {x,vals} of cell.rows)
  assert.deepEqual(vals.map(l=>l.v.at(-1)),C.IND[x.t].out(cell.bars,x.p).map(l=>l.v.at(-1)));
 const after=g.settings();
 assert.equal(initial.adjustNativeGroup(edits).ok,false);
 const follow=result.adjustNativeGroup([nativeChange(1,{signal:11}),nativeChange(0,{length:32})]);
 assert.ok(follow.ok,follow.text);
 assert.equal(result.undo(),false);
 assert.ok(follow.undo());assert.deepEqual(g.settings(),after);
 assert.ok(result.undo());assert.deepEqual(g.settings(),before);
 assert.equal(result.undo(),false);
 assert.equal(result.adjustNativeGroup(edits).ok,false);
});

test('malformed, colliding and stale group requests cannot partially change a chart',async()=>{
 const g=await grid(2,[{t:'ema',p:{n:44},off:true}]);
 const initial=g.view.studies([ema,macd,bb]),before=g.settings(),count=g.renders.length;
 const a=nativeChange(0,{length:30}),b=nativeChange(1,{fast:11});
 let read=false;
 for(const bad of [null,[],[a],[a,a],[a,b,b],[a,{...b,index:3}],[a,{...b,index:'1'}],
  [a,{...b,extra:1}],[a,Object.create(b)],[a,{index:1,get inputs(){read=true;return b.inputs;}}],
  [a,,b],[a,nativeChange(1,{fast:30})],[a,nativeChange(1,{width:3})],[a,b,nativeChange(2,{width:12})],
  [nativeChange(0,{length:44}),b]]){
  assert.equal(initial.adjustNativeGroup(bad).ok,false);
  assert.deepEqual(g.settings(),before);
 }
 assert.equal(read,false);
 assert.equal(initial.adjustNativeGroup([a,b],{aborted:true}).ok,false);
 assert.equal(initial.adjustNativeGroup([a,b],null,()=>false).ok,false);
 g.CELLS[1].token++;
 assert.equal(initial.adjustNativeGroup([a,b]).ok,false);
 assert.equal(g.renders.length,count);
 assert.deepEqual(g.settings(),before);
});

test('swapping two settings preserves slot styles and rejects a duplicate final state',async()=>{
 const g=await grid(2,[{t:'ema',p:{n:20},w:3},{t:'ema',p:{n:30},w:2}]);
 const first=g.view.studies([ema,{t:'ema',n:30}]),before=g.settings();
 const pair=(a,b)=>[nativeChange(0,{length:a}),nativeChange(1,{length:b})];
 assert.equal(first.adjustNativeGroup(pair(24,24)).ok,false);
 assert.deepEqual(g.settings(),before);
 const swap=first.adjustNativeGroup(pair(30,20));
 assert.ok(swap.ok,swap.text);
 assert.deepEqual(g.settings(),[{...before[0],p:{n:30}},{...before[1],p:{n:20}}]);
 assert.ok(swap.undo());assert.deepEqual(g.settings(),before);
});

test('failure to paint a group on one panel restores every edited indicator',async()=>{
 const g=await grid(3),first=g.view.studies([ema,bb]),before=g.settings(),render=g.ctx.inds;
 g.ctx.inds=c=>{render(c);if(c.i===2&&c.rows[1].x.p.k===2)c.rows[1].bad=true;};
 const edit=first.adjustNativeGroup([nativeChange(0,{length:33}),nativeChange(1,{width:2})]);
 assert.equal(edit.ok,false);assert.deepEqual(g.settings(),before);
 for(const c of g.CELLS)assert.deepEqual(c.rows.map(r=>r.x.p),before.map(x=>x.p));
});

const existingState=g=>({activeChart:1,layout:g.S.n,market:'xau',frame:'1h',ready:true});
test('manual visible slots support grouped edits, follow-ups and exact undo without replaying adds',async()=>{
 const g=await grid(4,[hidden,{t:'wma',p:{n:30},w:3},{t:'vwap',p:{a:1,k:3},on:[true,false,false]},
  {t:'obv'},{t:'bb',p:{n:18,k:2},on:[true,false,true]},{t:'rsi',p:{n:14}}]);
 const before=g.settings(),read=g.driver.chartExistingStudies(existingState(g));
 assert.deepEqual(labels(read),['WMA 30','VWAP week','Bollinger Bands 18/2','RSI 14']);
 assert.deepEqual(g.settings(),before);
 assert.deepEqual(g.renders,[]);
 assert.equal(g.driver.can('chartExistingStudies'),false);
 const first=read.adjustNativeGroup([nativeChange(0,{length:24}),nativeChange(3,{length:16})]);
 assert.ok(first.ok,first.text);
 const expected=structuredClone(before);
 expected[1].p.n=24;expected[5].p.n=16;
 assert.deepEqual(g.settings(),expected);
 assert.deepEqual(g.renders,[0,1,2,3]);
 const anchor=first.nativeChoices[1].adjust(settingsPatch({anchor:2}));
 assert.ok(anchor.ok,anchor.text);
 assert.deepEqual(g.settings()[2],{...before[2],p:{a:2,k:3}});
 assert.ok(anchor.undo());assert.ok(first.undo());
 assert.deepEqual(g.settings(),before);
});
test('manual lookup ignores hidden and unrendered studies and fails closed beyond eight slots',async()=>{
 const g=await grid(2,[hidden,{t:'ema',p:{n:33}},{t:'rsi',p:{n:12}}]);
 g.CELLS[1].rows[1].bad=true;
 assert.deepEqual(labels(g.driver.chartExistingStudies(existingState(g))),['EMA 33']);
 g.CELLS[0].rows[0].vals[0].hid=true;
 assert.equal(g.driver.chartExistingStudies(existingState(g)),null);
 g.S.ind=Array.from({length:9},(_,i)=>({t:'ema',p:{n:10+i}}));
 for(const c of g.CELLS)g.ctx.inds(c);
 assert.equal(g.driver.chartExistingStudies(existingState(g)),null);
});
test('fresh indicator discovery and subsequent changes require the same permitted active grid',async()=>{
 for(const patch of [{market:'btc'},{frame:'5m'},{layout:4},{activeChart:2},{ready:false}]){
  const g=await grid(2,[{t:'ema',p:{n:30}}]);
  assert.equal(g.driver.chartExistingStudies({...existingState(g),...patch}),null);
 }
 for(const revoke of [g=>g.ctx.allowed=false,g=>g.ctx.ACCT_U='other',g=>g.CELLS[1].replay=true,
  g=>g.CELLS[0].token++,g=>g.S.act=1,g=>g.S.ind[0].w=3,g=>g.ctx.document.hidden=true]){
  const g=await grid(2,[{t:'ema',p:{n:30}}]);
  const read=g.driver.chartExistingStudies(existingState(g),()=>g.ctx.allowed);
  revoke(g);
  assert.equal(read.nativeChoices[0].adjust(periodEdit(12)).ok,false);
  assert.deepEqual(g.renders,[]);
 }
});

const visibility=(g,active)=>g.driver.chartStudyVisibility(existingState(g),active);
const visibilityAction=(index,action)=>({index,action});
test('one visibility request changes all panels once and restores the full original list',async()=>{
 const g=await grid(4,[{t:'wma',p:{n:30},w:3},{t:'custom',sid:'abcd',off:true,in:{Length:13}},hidden,
   {t:'rsi',p:{n:14},ls:'dash'},{t:'obv'},{t:'bb',p:{n:20,k:2},on:[true,false,true]}]);
 const before=g.settings(),read=visibility(g);
 assert.deepEqual(Array.from(read.choices,c=>c.name),['WMA 30','EMA 20','RSI 14','OBV','Bollinger Bands 20/2']);
 assert.deepEqual(g.renders,[]);
 assert.equal(g.driver.can('chartStudyVisibility'),false);
 const result=read.apply([visibilityAction(0,'remove'),visibilityAction(1,'show'),visibilityAction(2,'hide')]);
 assert.ok(result.ok,result.text);
 assert.equal(result.text,'Hidden RSI 14. Shown EMA 20. Removed WMA 30.');
 assert.deepEqual(g.renders,[0,1,2,3]);
 assert.deepEqual(g.settings(),[before[1],{t:'ema',p:{n:20},w:3},{...before[3],off:true},before[4],before[5]]);
 for(const c of g.CELLS)assert.deepEqual(Array.from(c.rows,r=>r.x.t),['ema','obv','bb']);
 assert.equal(read.apply([visibilityAction(3,'hide')]).ok,false);
 assert.ok(result.undo());
 assert.deepEqual(g.settings(),before);
 assert.equal(result.undo(),false);
 assert.deepEqual(g.focus,[]);
});
test('multiple visibility turns restore individually in reverse order',async()=>{
 const g=await grid(2,[{t:'wma',p:{n:30},w:3},{t:'ema',p:{n:20}},{t:'rsi',p:{n:14}}]);
 const before=g.settings();
 const first=visibility(g).apply([visibilityAction(1,'hide'),visibilityAction(2,'hide')]);
 const bothHidden=g.settings();
 const second=visibility(g).apply([visibilityAction(2,'show'),visibilityAction(1,'remove')]);
 const moved=g.settings();
 const third=visibility(g).apply([visibilityAction(0,'hide')]);
 assert.ok(first.ok&&second.ok&&third.ok);
 assert.equal(first.undo(),false);
 assert.ok(third.undo());assert.deepEqual(g.settings(),moved);
 assert.ok(second.undo());assert.deepEqual(g.settings(),bothHidden);
 assert.ok(first.undo());assert.deepEqual(g.settings(),before);
});
test('visibility rejects invalid, duplicate, stale and no-op requests before redraw',async()=>{
 const g=await grid(2,[hidden,{t:'rsi',p:{n:14}}]),before=g.settings(),read=visibility(g);
 const hide=visibilityAction(1,'hide');
 for(const changes of [[],[hide,hide],[hide,{index:0,action:'buy'}],[hide,{index:0,action:'remove',side:'buy'}],
  [hide,visibilityAction(2,'remove')],[visibilityAction(0,'hide')],[visibilityAction(1,'show')]])assert.equal(read.apply(changes).ok,false);
 assert.deepEqual(g.settings(),before);
 assert.deepEqual(g.renders,[]);
 for(const revoke of [g=>g.ctx.allowed=false,g=>g.ctx.ACCT_U='other',g=>g.CELLS[1].replay=true,
  g=>g.CELLS[0].token++,g=>g.S.act=1,g=>g.S.ind[0].w=2,g=>g.ctx.document.hidden=true]){
  const g=await grid(2,[hidden,{t:'rsi',p:{n:14}}]);
  const read=visibility(g,()=>g.ctx.allowed);
  revoke(g);
  assert.equal(read.apply([hide]).ok,false);
  assert.deepEqual(g.renders,[]);
 }
});
test('a missing plot on one panel rolls back every visibility change',async()=>{
 const g=await grid(2,[hidden,{t:'rsi',p:{n:14}}]),before=g.settings(),render=g.ctx.inds;
 g.ctx.inds=c=>{render(c);if(c.i===1)c.rows=c.rows.filter(r=>r.x.t!=='ema');};
 const result=visibility(g).apply([visibilityAction(1,'remove'),visibilityAction(0,'show')]);
 assert.equal(result.ok,false);
 assert.deepEqual(g.renders,[0,1,0,1]);
 assert.deepEqual(g.settings(),before);
 for(const c of g.CELLS)assert.deepEqual(Array.from(c.rows,r=>r.x.t),['rsi']);
});
test('showing an oscillator cannot silently replace another visible pane',async()=>{
 const g=await grid(2,[{t:'rsi',p:{n:14},off:true},...['atr','mfi','cci','obv'].map(t=>({t}))]);
 const before=g.settings();
 assert.equal(visibility(g).apply([visibilityAction(0,'show')]).ok,false);
 assert.deepEqual(g.settings(),before);
});

const visibilityEdit=(index,fields)=>({index,action:'edit',inputs:settingsPatch(fields)});
test('mixed edits use original slots, refresh surviving indices in request order and undo together',async()=>{
 const g=await grid(4,[{t:'wma',p:{n:30}},{t:'ema',p:{n:20},w:3},{t:'rsi',p:{n:14}},
  {t:'custom',sid:'abcd',off:true,in:{Length:13}},{t:'macd',p:{f:12,s:26,g:9}}]);
 const before=g.settings();
 const result=visibility(g).apply([visibilityAction(0,'remove'),visibilityEdit(3,{fast:8,slow:21}),
  visibilityAction(2,'hide'),visibilityEdit(1,{length:30})]);
 assert.ok(result.ok,result.text);
 assert.deepEqual(g.renders,[0,1,2,3]);
 assert.equal(result.text,'Updated MACD 8/21/9, EMA 30. Hidden RSI 14. Removed WMA 30.');
 assert.deepEqual(Array.from(result.editedIndices),[1,0]);
 assert.deepEqual(Array.from(result.nativeChoices,c=>c.name),['EMA 30','MACD 8/21/9']);
 const after=g.settings();
 assert.deepEqual(after,[{...before[1],p:{n:30}},{...before[2],off:true},before[3],{...before[4],p:{f:8,s:21,g:9}}]);
 const corrected=result.nativeChoices[result.editedIndices[1]].adjust(periodEdit(40));
 assert.ok(corrected.ok,corrected.text);
 assert.deepEqual(g.settings()[0].p,{n:40});
 assert.equal(result.undo(),false);
 assert.ok(corrected.undo());
 assert.deepEqual(g.settings(),after);
 assert.ok(result.undo());
 assert.deepEqual(g.settings(),before);
 assert.equal(result.nativeChoices[0].adjust(periodEdit(50)).ok,false);
});
test('hidden study edits preserve visibility, never bind a follow-up to an unrelated slot',async()=>{
 const g=await grid(2,[hidden,{t:'rsi',p:{n:14}},{t:'ema',p:{n:50}}]);
 const before=g.settings();
 const result=visibility(g).apply([visibilityEdit(0,{length:30}),visibilityAction(1,'hide')]);
 assert.ok(result.ok,result.text);
 assert.match(result.text,/EMA 30 \(hidden\)/);
 assert.equal(result.editedIndices,undefined);
 assert.equal(result.nativeChoices,undefined);
 assert.deepEqual(g.settings(),[{...before[0],p:{n:30}},{...before[1],off:true},before[2]]);
 for(const cell of g.CELLS)assert.deepEqual(Array.from(cell.rows,r=>r.x.p.n),[50]);
 assert.ok(result.undo());
 assert.deepEqual(g.settings(),before);
});
test('invalid mixed actions cannot delete or hide a chart study even temporarily',async()=>{
 const g=await grid(2,[hidden,{t:'rsi',p:{n:14}},{t:'ema',p:{n:50}}, {t:'obv'}]);
 const before=g.settings(),read=visibility(g);
 for(const bad of [visibilityEdit(0,{length:50}),visibilityEdit(2,{period:20}),visibilityEdit(2,{period:22,length:23}),
   visibilityEdit(2,{signal:8}),visibilityEdit(2,{length:501}),visibilityEdit(1,{length:21}),
   visibilityEdit(3,{length:2}),{...visibilityEdit(2,{length:4}),extra:true},{index:2,action:'edit'}]){
  assert.equal(read.apply([visibilityAction(1,'remove'),bad]).ok,false,JSON.stringify(bad));
 }
 assert.deepEqual(g.settings(),before);
 assert.deepEqual(g.renders,[]);
});
test('a failed secondary MACD plot rolls back the entire mixed change on all panels',async()=>{
 const g=await grid(2,[{t:'macd',p:{f:12,s:26,g:9}},hidden]);
 const before=g.settings(),render=g.ctx.inds;
 g.ctx.inds=c=>{render(c);if(c.i===1&&g.S.ind[0].p.g===6)c.rows[0].vals[2].v=[];};
 const result=visibility(g).apply([visibilityEdit(0,{signal:6}),visibilityAction(1,'remove')]);
 assert.equal(result.ok,false);
 assert.deepEqual(g.settings(),before);
 assert.deepEqual(g.renders,[0,1,0,1]);
});

const replaceStudy=(index,study)=>({index,action:'replace',study});
test('replacements keep their slots, use destination styles and undo with all related changes',async()=>{
 const g=await grid(4,[{t:'wma',p:{n:30}},{...hidden,c:['#112233']},{t:'custom',sid:'abcd',off:true},
  {t:'rsi',p:{n:14}},{t:'atr',p:{n:15}}]);
 g.S.indDef={sma:{t:'sma',w:2,p:{n:10},c:['#234567']}};
 const before=g.settings();
 const result=visibility(g).apply([visibilityEdit(2,{length:21}),visibilityAction(0,'remove'),
  replaceStudy(1,{t:'sma',n:50}),visibilityAction(3,'hide')]);
 assert.ok(result.ok,result.text);
 assert.match(result.text,/Replaced EMA 20 with SMA 50/);
 assert.deepEqual(g.renders,[0,1,2,3]);
 assert.deepEqual(g.settings(),[{t:'sma',p:{n:50},w:2,c:['#234567']},before[2],{t:'rsi',p:{n:21}},{...before[4],off:true}]);
 assert.deepEqual(Array.from(result.editedIndices),[1,0]);
 const correction=result.nativeChoices[result.editedIndices[1]].adjust(periodEdit(60));
 assert.ok(correction.ok,correction.text);
 assert.equal(g.S.ind[0].p.n,60);
 assert.equal(result.undo(),false);
 assert.ok(correction.undo());
 assert.ok(result.undo());
 assert.deepEqual(g.settings(),before);
 assert.equal(result.undo(),false);
});
test('two replacements can trade slots without adding duplicate studies or selecting a different panel',async()=>{
 const g=await grid(2,[{t:'ema',p:{n:20}},{t:'macd',p:{f:9,s:25,g:7}}]),before=g.settings();
 const result=visibility(g).apply([replaceStudy(1,ema),replaceStudy(0,macd)]);
 assert.ok(result.ok,result.text);
 assert.deepEqual(g.settings(),before.slice().reverse());
 assert.deepEqual(Array.from(result.editedIndices),[1,0]);
 assert.deepEqual(g.focus,[]);
 assert.ok(result.undo());
 assert.deepEqual(g.settings(),before);
});
test('replacement rejects scripts, malformed specs and duplicates before any partial redraw',async()=>{
 const g=await grid(2,[hidden,{t:'obv'},{t:'rsi',p:{n:14}}]),before=g.settings();
 const read=visibility(g);
 for(const study of [undefined,{t:'saved',name:'custom'},{t:'custom',sid:'abcd'},ema,{t:'obv'},
    {...macd,s:8},{t:'sma',n:501},{t:'sma',n:20,off:true},Object.create(macd)]){
  assert.equal(read.apply([visibilityAction(2,'remove'),replaceStudy(0,study)]).ok,false);
 }
 assert.equal(read.apply([replaceStudy(1,macd),replaceStudy(2,macd)]).ok,false);
 g.ctx.ACCT_U='other';
 assert.equal(read.apply([replaceStudy(1,macd)]).ok,false);
 assert.deepEqual(g.settings(),before);
 assert.deepEqual(g.renders,[]);
});
test('replacing a price overlay fails atomically if an oscillator has a missing plot on any panel',async()=>{
 const g=await grid(2,[{t:'ema',p:{n:20}},{t:'rsi',p:{n:14}}]);
 const before=g.settings(),render=g.ctx.inds;
 g.ctx.inds=c=>{render(c);if(c.i===1&&g.S.ind[0].t==='macd')c.rows[0].vals[2].v=[];};
 const result=visibility(g).apply([visibilityAction(1,'remove'),replaceStudy(0,macd)]);
 assert.equal(result.ok,false);
 assert.deepEqual(g.settings(),before);
 assert.deepEqual(g.renders,[0,1,0,1]);
});
test('a replacement with no parameters remains reversible and never guesses a follow-up slot',async()=>{
 const g=await grid(2,[{t:'ema',p:{n:20}},{t:'rsi',p:{n:14}}]),before=g.settings();
 const result=visibility(g).apply([replaceStudy(0,{t:'obv'})]);
 assert.ok(result.ok,result.text);
 assert.equal(result.editedIndices,undefined);
 assert.deepEqual(g.settings(),[{t:'obv',p:{}},before[1]]);
 assert.ok(result.undo());
 assert.deepEqual(g.settings(),before);
});

const addStudy=study=>({action:'add',study});
test('a mixed request appends additions in order while correction references follow the spoken order',async()=>{
 const g=await grid(4,[{t:'wma',p:{n:30}},{t:'custom',sid:'abcd',off:true},{t:'ema',p:{n:20}},{t:'rsi',p:{n:14}}]);
 const before=g.settings();
 g.S.indDef={sma:{p:{n:20},w:3,c:['#234567']}};
 const result=visibility(g).apply([addStudy({t:'sma',n:50}),visibilityAction(0,'remove'),
  visibilityEdit(2,{length:21}),addStudy({t:'ema',n:100}),replaceStudy(1,{t:'wma',n:12})]);
 assert.ok(result.ok,result.text);
 assert.match(result.text,/Added SMA 50, EMA 100/);
 assert.deepEqual(g.renders,[0,1,2,3]);
 assert.deepEqual(g.settings(),[before[1],{t:'wma',p:{n:12}},{t:'rsi',p:{n:21}},
  {t:'sma',p:{n:50},w:3,c:['#234567']},{t:'ema',p:{n:100}}]);
 assert.deepEqual(Array.from(result.editedIndices),[2,1,3,0]);
 const change=result.nativeChoices[result.editedIndices[0]].adjust(periodEdit(35));
 assert.ok(change.ok,change.text);
 assert.equal(g.settings()[3].p.n,35);
 assert.equal(result.undo(),false);
 assert.ok(change.undo());assert.ok(result.undo());
 assert.deepEqual(g.settings(),before);
});
test('new studies use only the slots left after removals and count hidden slots towards the limit',async()=>{
 const g=await grid(2,Array.from({length:8},(_,i)=>({t:'ema',p:{n:20+i}})));
 const read=visibility(g),before=g.settings();
 assert.equal(read.apply([visibilityAction(1,'hide'),addStudy(macd)]).ok,false);
 assert.deepEqual(g.renders,[]);
 const result=read.apply([addStudy(macd),visibilityAction(2,'remove')]);
 assert.ok(result.ok,result.text);
 assert.equal(g.S.ind.length,8);
 assert.equal(g.S.ind[7].t,'macd');
 assert.equal(g.S.ind[2].p.n,23);
 assert.ok(result.undo());
 assert.deepEqual(g.settings(),before);
});
test('new oscillator panes can reuse hidden panes but cannot crowd out a visible oscillator',async()=>{
 const g=await grid(2,['rsi','atr','cci','mfi','sma'].map(t=>({t,p:{n:14}})));
 const before=g.settings(),read=visibility(g);
 assert.equal(read.apply([visibilityAction(4,'hide'),addStudy(macd)]).ok,false);
 assert.deepEqual(g.renders,[]);
 const result=read.apply([addStudy(macd),visibilityAction(0,'hide')]);
 assert.ok(result.ok,result.text);
 for(const c of g.CELLS)assert.deepEqual(c.rows.map(r=>r.x.t),['atr','cci','mfi','sma','macd']);
 assert.ok(result.undo());
 assert.deepEqual(g.settings(),before);
});
test('new duplicates, invalid studies and unbound add-only groups never alter existing studies',async()=>{
 const g=await grid(2,[hidden,{t:'rsi',p:{n:14}}]),before=g.settings();
 const read=visibility(g),hide=visibilityAction(1,'hide');
 for(const group of [[addStudy(macd)],[hide,addStudy(ema)],[hide,addStudy(macd),addStudy(macd)],
  [hide,addStudy({t:'saved',name:'custom'})],[hide,addStudy({t:'custom',sid:'abcd'})],
  [hide,addStudy({t:'ema',n:0})],[hide,{index:0,...addStudy(macd)}],[hide,addStudy({...macd,s:8})],
  [visibilityEdit(0,{length:30}),addStudy({t:'ema',n:30})],[hide,...Array.from({length:8},()=>addStudy(macd))]]){
  assert.equal(read.apply(group).ok,false,JSON.stringify(group));
 }
 g.ctx.ACCT_U='other';
 assert.equal(read.apply([hide,addStudy(macd)]).ok,false);
 assert.deepEqual(g.settings(),before);
 assert.deepEqual(g.renders,[]);
});
test('missing data on a new secondary line restores removed and hidden studies on every panel',async()=>{
 const g=await grid(2,[{t:'ema',p:{n:20}},{t:'rsi',p:{n:14}}]);
 const before=g.settings(),render=g.ctx.inds;
 g.ctx.inds=c=>{render(c);if(c.i===1&&c.rows[0].x.t==='macd')c.rows[0].vals[2].v=[];};
 const result=visibility(g).apply([visibilityAction(1,'remove'),addStudy(macd),visibilityAction(0,'hide')]);
 assert.equal(result.ok,false);
 assert.deepEqual(g.settings(),before);
 assert.deepEqual(g.renders,[0,1,0,1]);
});

test('ordered study blocks preserve original indices across removals, scripts and standalone additions',async()=>{
 const g=await grid(4,[{t:'wma',p:{n:30}},{t:'custom',sid:'abcd',off:true},{t:'ema',p:{n:20}},{t:'rsi',p:{n:14}}]);
 const before=g.settings(),view=visibility(g);
 const groups=[[visibilityAction(0,'remove')],[addStudy({t:'sma',n:50})],[visibilityAction(2,'hide')],[visibilityEdit(1,{length:35})]];
 const steps=view.prepareSequence(groups);
 assert.equal(steps.length,4);
 assert.deepEqual(g.settings(),before);
 assert.deepEqual(g.renders,[]);
 groups[3][0].inputs[0].value=100;
 const receipts=[];
 for(const [i,run] of steps.entries()){
  const result=run();
  assert.ok(result.ok,result.text);
  receipts.push(result);
  assert.equal(g.renders.length,(i+1)*4);
  assert.equal(run().ok,false);
 }
 assert.deepEqual(g.settings(),[before[1],{t:'ema',p:{n:35}},{...before[3],off:true},{t:'sma',p:{n:50}}]);
 assert.equal(receipts[0].undo(),false);
 const last=receipts.at(-1);
 const correction=last.nativeChoices[last.editedIndices[0]].adjust(periodEdit(40));
 assert.ok(correction.ok,correction.text);
 assert.equal(g.S.ind[1].p.n,40);
 assert.ok(correction.undo());
 for(const result of receipts.reverse())assert.ok(result.undo());
 assert.deepEqual(g.settings(),before);
 assert.equal(view.apply(groups[0]).ok,false);
});
test('sequence preflight rejects invalid later blocks without rendering earlier ones',async()=>{
 const g=await grid(2,[{t:'ema',p:{n:20}},{t:'rsi',p:{n:14}}]);
 const before=g.settings(),view=visibility(g),hide=visibilityAction(1,'hide');
 const extra=[hide];extra.key=true;
 const trap=[];let reads=0;
 Object.defineProperty(trap,0,{get(){reads++;return [hide];}});
 for(const groups of [null,[],[[]],trap,[extra],[[hide],[]],[[addStudy(macd)]],[[hide],[addStudy(ema)]],
  [[hide],[visibilityEdit(1,{length:12})]],[[hide],[visibilityEdit(0,{length:0})]],
  [[hide],[visibilityAction(5,'remove')]],[[hide],[addStudy(macd)],[addStudy(macd)]],
  [[hide],[addStudy({t:'saved',name:'X'})]],[[hide],...Array(8).fill([addStudy(ema)])]]){
  assert.equal(view.prepareSequence(groups),null);
 }
 assert.equal(reads,0);
 assert.deepEqual(g.settings(),before);
 assert.deepEqual(g.renders,[]);
});
test('ordered blocks reject stale charts, changed settings, competing plans and out-of-order calls',async()=>{
 for(const cause of ['chart','account','settings','cancelled']){
  const g=await grid(2,[{t:'ema',p:{n:20}},{t:'rsi',p:{n:14}}]);let active=true;
  const view=visibility(g,()=>active);
  const groups=[[visibilityAction(1,'hide')],[visibilityEdit(0,{length:30})]];
  const [first,second]=view.prepareSequence(groups),other=view.prepareSequence(groups);
  assert.equal(second().ok,false);
  assert.ok(first().ok);
  assert.equal(other[0]().ok,false);
  if(cause==='chart')g.CELLS[1].token++;
  if(cause==='account')g.ctx.ACCT_U='changed';
  if(cause==='settings')g.S.ind[0].p.n=17;
  if(cause==='cancelled')active=false;
  const before=g.settings();
  assert.equal(second().ok,false,cause);
  assert.deepEqual(g.settings(),before);
  assert.deepEqual(g.renders,[0,1]);
 }
});
test('a failed later render restores the preceding block and leaves its undo available',async()=>{
 const g=await grid(2,[{t:'ema',p:{n:20}},{t:'rsi',p:{n:14}}]),before=g.settings();
 const [first,second]=visibility(g).prepareSequence([[visibilityAction(1,'hide')],[replaceStudy(0,macd)]]);
 const result=first(),mid=g.settings(),render=g.ctx.inds;
 g.ctx.inds=c=>{render(c);if(c.i===1&&g.S.ind[0].t==='macd')c.rows[0].vals[2].v=[];};
 assert.equal(second().ok,false);
 assert.deepEqual(g.settings(),mid);
 assert.ok(result.undo());
 assert.deepEqual(g.settings(),before);
 assert.equal(second().ok,false);
});
