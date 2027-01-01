import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import AstraeaHTF from '../assets/astraea-htf.js';
import MS_SCRIPT from '../assets/ms-script.js';
import tasks from '../assets/pet-tasks.js';
import C from '../assets/cp-core.js';

const source=readFileSync(new URL('../assets/charts-pro.js',import.meta.url),'utf8');
const code=source.slice(source.indexOf('  function petDriver(){'),source.indexOf('  // what assets/saturn-control.js reads'));
const targets=[{market:'xau',frame:'1h'},{market:'btc',frame:'4h'}];
const saved={t:'saved',name:'london lines'},osc={t:'saved',name:'pulse'},ema={t:'ema',n:20};
const prior={t:'custom',sid:'test123',p:{},w:3,c:['#bb6600'],in:{length:12},off:true};

async function grid(initial=[]){
 const S=C.normState({});S.n=1;S.act=0;S.lay='1x1';S.cells[0]={k:'nq',tf:'1h'};S.ind=C.cleanInd(initial);
 const list=[
  {id:'test123',name:'London Lines',lang:'pine',code:'indicator("London Lines", overlay=true)\nplot(close)'},
  {id:'test456',name:'Pulse',lang:'pine',code:'indicator("Pulse")\nplot(volume)',osc:true}
 ];
 const P={list:()=>list,get:id=>list.find(q=>q.id===id),drawn:id=>P.get(id),error:()=>null,
  paneOf:(B,id)=>!!P.get(id).osc,isOpen:()=>false,
  calc:(B,id)=>[{t:P.get(id).name,v:B.map(b=>P.get(id).osc?b.volume:b.close)}]};
 const CELLS=[],renders=[],focus=[];
 function inds(c){
  renders.push(c.i);
  let panes=0;
  c.rows=S.ind.filter(x=>!x.off&&(C.IND[x.t].on!=='osc'||++panes<=4)).map(x=>{
   const output=x.sid?P.calc(c.bars,x.sid):C.IND[x.t].out(c.bars,x.p,x);
   return {x,vals:output.map((line,i)=>({...line,hid:!C.lineOn(x,i,line)}))};
  });
 }
 function load(i){
  const c=CELLS[i]??={i,token:0},slot=S.cells[i];
  c.token++;c.key=slot.k+'|'+slot.tf;c.studyKey=c.key;c.fresh=true;c.stale=false;
  c.bars=Array.from({length:80},(_,j)=>{
   const close=3000+i*100+j*.04;
   return {time:1700000000+j*C.TF[slot.tf].sec,open:close-.5,high:close+1,low:close-1,close,volume:80+j+i};
  });
  inds(c);
 }
 load(0);
 const ctx={C,S,CELLS,window:{CPS:P,MS_SCRIPT:{},localStorage:{getItem:()=>null}},
  document:{hidden:false},WIDE:{matches:true},ACCT_U:'member',GUEST:false,VT:false,VIEW:false,POP:false,
  shown:c=>c.bars,tfOf:c=>C.TF[S.cells[c.i].tf],chartPineContext:c=>({market:S.cells[c.i].k}),
  lookLayoutRevision:0,allowed:true,act:()=>CELLS[S.act],bar(){},wl(){},save(){},sessSoon(){},legend(){},setTimeout,inds,
  layout(n){S.n=n;S.lay=C.layFor(n);ctx.lookLayoutRevision++;for(let i=0;i<n;i++)load(i);},
  market1(i,k){S.cells[i].k=k;load(i);},tf1(i,tf){S.cells[i].tf=tf;load(i);},
  setAct(i){focus.push(i);S.act=i;}
 };
 const driver=runInNewContext(code+';petDriver()',ctx);
 const view=await driver.chartBatchPanels(targets,()=>ctx.allowed);
 assert.ok(view.ok,view.text);
 renders.length=0;
 return {ctx,driver,S,CELLS,renders,focus,view,list,P,settings:()=>JSON.parse(JSON.stringify(S.ind))};
}

test('saved overlays and oscillators resolve by name and render independently alongside EMA',async()=>{
 const g=await grid(),result=g.view.studies([saved,ema,osc]);
 assert.ok(result.ok,result.text);
 assert.match(result.text,/london lines/i);
 assert.doesNotMatch(JSON.stringify(result),/test123|test456|plot\(/);
 assert.deepEqual(g.settings(),[{t:'custom',sid:'test123',p:{}},{t:'ema',p:{n:20}},{t:'customosc',sid:'test456',p:{}}]);
 for(const c of g.CELLS){
  assert.equal(c.rows[0].vals[0].v.at(-1),c.bars.at(-1).close);
  assert.equal(c.rows[2].vals[0].v.at(-1),c.bars.at(-1).volume);
 }
 assert.deepEqual(g.focus,[]);
 assert.equal(result.undo(),true);
 assert.deepEqual(g.settings(),[]);
 assert.equal(result.undo(),false);
});
test('reviving a saved study preserves user inputs and style and restores its hidden state on undo',async()=>{
 const g=await grid([prior]);
 const result=g.view.studies([ema,saved]);
 assert.ok(result.ok,result.text);
 const {off,...visible}=prior;
 assert.deepEqual(g.settings(),[visible,{t:'ema',p:{n:20}}]);
 assert.equal(result.undo(),true);
 assert.deepEqual(g.settings(),[prior]);
});
test('ambiguous, missing, unsafe and unready scripts cannot leave an EMA behind',async()=>{
 for(const change of [
  g=>g.list.shift(),g=>g.list[1].name=' LONDON  Lines ',g=>g.list[1].id='test123',
  g=>g.list[0].code='strategy("Demo")\nstrategy.entry("A", strategy.long)',
  g=>g.list[0].ran='previous version',g=>g.P.drawn=()=>null,g=>g.P.paneOf=B=>B[0].close>3050,
  g=>g.list[0].code='library("Private")',g=>g.list[0].code='void OnTick() {}',
  g=>g.list[0].lang='python',g=>g.ctx.window.MS_SCRIPT=null,g=>g.ctx.window.CPS=null,
  g=>g.P.error=()=> 'private runtime failure',g=>g.P.error=B=>B[0].close>3050?'private runtime failure':null,
  g=>g.ctx.ACCT_U='other',g=>g.ctx.window.localStorage.getItem=()=>'{"u":"other"}',
  g=>g.ctx.GUEST=true,g=>g.ctx.allowed=false,g=>g.CELLS[1].stale=true
 ]){
  const g=await grid();change(g);
  const result=g.view.studies([ema,saved]);
  assert.equal(result.ok,false,String(change));
  assert.doesNotMatch(result.text,/private runtime failure|strategy\.entry|plot\(/);
  assert.deepEqual(g.settings(),[]);
 }
});
test('duplicate chart copies, duplicate requests, script IDs or code in requests are refused',async()=>{
 const g=await grid([prior,prior]),before=g.settings();
 assert.equal(g.view.studies([saved,ema]).ok,false);
 assert.deepEqual(g.settings(),before);
 const h=await grid();
 for(const list of [[saved,saved],[saved,{...saved,name:'London Lines'}],[{...saved,sid:'test123'}],
  [{...saved,code:'plot(close)'}],[{t:'custom',sid:'test123'}],[{t:'saved',name:'London'}]]){
  assert.equal(h.view.studies([ema,...list]).ok,false,JSON.stringify(list));
  assert.deepEqual(h.settings(),[]);
 }
});
test('stale, missing or unverified saved script on panel two rolls back both panels',async()=>{
 for(const fail of [c=>c.rows.pop(),(c,row)=>row.bad='error',(c,row)=>row.vals[0].hid=true,
  (c,row)=>row.vals[0].v.fill(null),c=>c.token++,(c,row,g)=>g.list[0].code+='\nplot(high)']){
  const g=await grid(),render=g.ctx.inds;
  g.ctx.inds=c=>{render(c);const row=c.rows.find(r=>r.x.sid==='test123');if(c.i===1&&row)fail(c,row,g);};
  assert.equal(g.view.studies([ema,saved]).ok,false,String(fail));
  assert.deepEqual(g.settings(),[]);
  assert.ok(g.CELLS.every(c=>!c.rows.length));
 }
});
test('four occupied oscillators prevent a hidden fifth script pane',async()=>{
 const g=await grid(['rsi','adx','atr','cci'].map(t=>({t,p:{n:14}}))),before=g.settings();
 assert.equal(g.view.studies([ema,osc]).ok,false);
 assert.deepEqual(g.settings(),before);
});
test('saved study undo refuses script revisions, account switches and newer edits',async()=>{
 for(const change of [g=>g.list[0].at=42,g=>g.list[0].code+='\nplot(high)',g=>g.ctx.ACCT_U='other',g=>g.S.ind[0].w=2]){
  const g=await grid(),result=g.view.studies([saved,ema]);
  assert.ok(result.ok,result.text);
  change(g);const before=g.settings();
  assert.equal(result.undo(),false,String(change));
  assert.deepEqual(g.settings(),before);
 }
});

test('active-chart commands verify all affected panels, including a stale or failing neighbour',async()=>{
 const g=await grid();
 const apply=()=>g.driver.chartBatchStudies([ema,saved],{activeChart:1,layout:2,market:'xau',frame:'1h'});
 g.CELLS[1].stale=true;
 assert.equal(apply().ok,false);
 assert.deepEqual(g.settings(),[]);
 g.CELLS[1].stale=false;
 const calc=g.P.calc;
 g.P.calc=(bars,id)=>bars===g.CELLS[1].bars?[]:calc(bars,id);
 assert.equal(apply().ok,false);
 assert.deepEqual(g.settings(),[]);
 g.P.calc=calc;
 const result=apply();
 assert.ok(result.ok,result.text);
 assert.equal(result.undo(),true);
 assert.deepEqual(g.settings(),[]);
});

test('the signed-in native Pine library plots separate values on both requested markets',async()=>{
 const g=await grid(),w=g.ctx.window;
 const scripts=readFileSync(new URL('../assets/cp-scripts.js',import.meta.url),'utf8');
 const records=g.list.map(q=>({...q,code:'//@version=5\n'+q.code}));
 const localStorage={getItem:key=>key==='ms-scripts-member'?JSON.stringify(records):null};
 Object.assign(w,{MS_SCRIPT,AstraeaHTF,CPC:C,addEventListener(){},localStorage});
 runInNewContext(scripts,{window:w,localStorage,document:{addEventListener(){}}});
 w.CPS.setWho('member');
 w.CPS.setAccount('member','member');
 // The test chart's rendering hook reads P.calc for each cell.
 Object.assign(g.P,w.CPS);
 for(const q of records)assert.equal(w.CPS.error(g.CELLS[0].bars,q.id,undefined,3600,{market:'xau'}),'');
 const plan=tasks.chartPanelsIntent('open Gold 1h and Bitcoin 4h side by side, add saved indicator London Lines and saved indicator Pulse and EMA 20 on both then draw Fibonacci on Gold');
 assert.deepEqual(plan.panelSteps[1],{index:0,drawing:'draw fibonacci'});
 const result=g.view.studies(plan.panelSteps[0].indicators);
 assert.ok(result.ok,result.text);
 for(const c of g.CELLS){
  assert.deepEqual(Array.from(c.rows[0].vals[0].v),c.bars.map(b=>b.close));
  assert.deepEqual(Array.from(c.rows[1].vals[0].v),c.bars.map(b=>b.volume));
 }
 assert.equal(result.undo(),true);
 assert.deepEqual(g.settings(),[]);
 assert.equal(w.CPS.list().length,2);
});
