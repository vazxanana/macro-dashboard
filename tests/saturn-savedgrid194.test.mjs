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
   const output=x.sid?P.calc(c.bars,x.sid,x.in,C.TF[S.cells[c.i].tf].sec,{market:S.cells[c.i].k}):C.IND[x.t].out(c.bars,x.p,x);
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

function nativePine(g){
 const w=g.ctx.window;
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
 return w.CPS;
}
test('the signed-in native Pine library plots separate values on both requested markets',async()=>{
 const g=await grid(),w=g.ctx.window;
 nativePine(g);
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

const turn=()=>new Promise(resolve=>setImmediate(resolve));
async function pythonGrid(initial=[]){
 const g=await grid(initial);
 Object.assign(g.list[0],{lang:'python',code:'def indicator(bars):\n    return {"plots": [{"values": [b["close"] for b in bars]}]}',at:123});
 const calls=[],timers=new Map();
 const timeouts={setTimeout(fn,ms){timers.set(fn,ms);return fn;},clearTimeout(fn){timers.delete(fn);}};
 Object.assign(g.ctx,{scriptBars:(c,B)=>({B,s:0}),srcBars:B=>B,AbortController,...timeouts});
 Object.assign(g.ctx.window,{CPPY:{run(){}},document:g.ctx.document,...timeouts});
 g.P.preparePython=(B,id,over)=>new Promise((resolve,reject)=>{
  calls.push({first:B[0].close,id,over,resolve,reject});
 });
 const active=(signal)=>g.driver.chartBatchStudies([saved,ema],{activeChart:1,layout:2,market:'xau',frame:'1h'},signal);
 return {...g,calls,timers,active};
}
test('Python keeps both panels untouched until all results arrive and preserves input settings on undo',async()=>{
 const g=await pythonGrid([prior]),pending=g.view.studies([saved,ema,osc]);
 await turn();
 assert.equal(g.calls.length,2);
 assert.deepEqual(g.calls.map(c=>c.first).sort(),[3000,3100]);
 assert.ok(g.calls.every(c=>c.id==='test123'&&c.over.length===12));
 g.calls[1].resolve({osc:false});
 await turn();
 assert.deepEqual(g.settings(),[prior]);
 assert.deepEqual(g.renders,[]);
 g.calls[0].resolve({osc:false});
 const result=await pending;
 assert.ok(result.ok,result.text);
 assert.match(result.text,/London Lines/);
 assert.equal(g.timers.size,0);
 const {off,...visible}=prior;
 assert.deepEqual(g.settings(),[visible,{t:'ema',p:{n:20}},{t:'customosc',p:{},sid:'test456'}]);
 for(const c of g.CELLS)assert.equal(c.rows[0].vals[0].v.at(-1),c.bars.at(-1).close);
 assert.equal(result.undo(),true);
 assert.deepEqual(g.settings(),[prior]);
 assert.equal(result.undo(),false);
});
test('an active-chart request honors the Python result pane on the entire grid',async()=>{
 const g=await pythonGrid(),pending=g.active();
 await turn();
 assert.equal(g.calls.length,2);
 for(const c of g.calls)c.resolve({osc:true});
 const result=await pending;
 assert.ok(result.ok,result.text);
 assert.equal(g.settings()[0].t,'customosc');
 g.list[0].at++;
 assert.equal(result.undo(),false);
 assert.equal(g.settings().length,2);
});
test('Python groups refuse an unavailable worker, failed calculation, inconsistent panes or missing output',async()=>{
 for(const fail of ['worker','prepare','reject','mismatch','empty','hidden']){
  const g=await pythonGrid();
  if(fail==='worker')delete g.ctx.window.CPPY;
  if(fail==='prepare')delete g.P.preparePython;
  if(fail==='hidden')g.P.calc=()=>[];
  const pending=g.view.studies([saved,ema]);
  await turn();
  if(fail==='worker'||fail==='prepare')assert.equal(g.calls.length,0,fail);
  else{
   assert.equal(g.calls.length,2,fail);
   g.calls[0].resolve({osc:false});
   if(fail==='reject')g.calls[1].reject(Error('private code and stack trace'));
   else g.calls[1].resolve(fail==='empty'?{}:{osc:fail==='mismatch'});
  }
  const result=await pending;
  assert.equal(result.ok,false,fail);
  assert.doesNotMatch(result.text,/private code|def indicator|test123/);
  assert.deepEqual(g.settings(),[],fail);
  assert.equal(g.timers.size,0);
 }
});
test('Python results cannot overwrite a different library, account, chart or manual edit',async()=>{
 for(const change of [g=>g.list[0].at++,g=>g.list[0].code+='\n# changed',g=>g.list.shift(),
  g=>g.ctx.ACCT_U='other',g=>g.ctx.window.localStorage.getItem=()=>'{"u":"other"}',
  g=>g.CELLS[1].token++,g=>g.CELLS[0].stale=true,g=>g.ctx.allowed=false,
  g=>g.S.ind.push({t:'rsi',p:{n:18}})]){
  const g=await pythonGrid(),pending=g.view.studies([ema,saved]);
  await turn();
  assert.equal(g.calls.length,2);
  change(g);
  const expected=g.settings();
  for(const c of g.calls)c.resolve({osc:false});
  assert.equal((await pending).ok,false,String(change));
  assert.deepEqual(g.settings(),expected,String(change));
 }
});
test('stopping or timing out Python releases the request even if the worker replies later',async()=>{
 for(const route of ['active','panels'])for(const action of ['abort','timeout']){
  const g=await pythonGrid(),controller=new AbortController();
  const pending=route==='active'?g.active(controller.signal):g.view.studies([ema,saved],controller.signal);
  await turn();
  assert.equal(g.calls.length,2);
  if(action==='abort')controller.abort();
  else{
   assert.ok(g.timers.size>0);
   for(const [fn,ms] of [...g.timers]){
    assert.equal(ms,20000);
    g.timers.delete(fn);fn();
   }
  }
  assert.equal((await pending).ok,false);
  assert.equal(g.timers.size,0);
  for(const c of g.calls)c.resolve({osc:false});
  await turn();
  assert.deepEqual(g.settings(),[]);
  assert.deepEqual(g.renders,[]);
 }
});

test('the native Python adapter keeps two markets with identical timestamps distinct and reuses each prepared plot',async()=>{
 const g=await pythonGrid(),w=g.ctx.window;
 const source=readFileSync(new URL('../assets/cp-scripts.js',import.meta.url),'utf8');
 const localStorage={getItem:key=>key==='ms-scripts-member'?JSON.stringify(g.list):null};
 const jobs=[];
 Object.assign(w,{localStorage,addEventListener(){},CPPY:{run:(code,bars,mode)=>{
  jobs.push({mode,close:bars[0].close});
  return Promise.resolve({overlay:true,plots:[{title:'London Lines',values:bars.map(b=>b.close)}]});
 }}});
 runInNewContext(source,{window:w,localStorage,document:{addEventListener(){}}});
 w.CPS.setWho('member');
 w.CPS.setAccount('member','member');
 Object.assign(g.P,w.CPS);
 for(const [j,b] of g.CELLS[1].bars.entries())b.time=g.CELLS[0].bars[j].time;
 const result=await g.view.studies([saved,ema]);
 assert.ok(result.ok,result.text);
 assert.deepEqual(jobs,[{mode:'indicator',close:3000},{mode:'indicator',close:3100}]);
 for(const c of g.CELLS)assert.deepEqual(Array.from(c.rows[0].vals[0].v),c.bars.map(b=>b.close));
 assert.equal(result.undo(),true);
 assert.deepEqual(g.settings(),[]);
});

test('a detached chat cannot apply Python after navigation',async()=>{
 const g=await pythonGrid();
 let alive=true;
 const result=g.driver.chartBatchStudies([saved,ema],{activeChart:1,layout:2,market:'xau',frame:'1h'},null,()=>alive);
 await turn();
 alive=false;
 for(const call of g.calls)call.resolve({osc:false});
 assert.equal((await result).ok,false);
 assert.deepEqual(g.settings(),[]);
 assert.deepEqual(g.renders,[]);
});

const configured=(...inputs)=>({...saved,inputs:inputs.map(([field,value])=>({field,value}))});
const lengthField={k:'period',label:'Length',kind:'int',def:8,min:2,max:30,step:2};
const fields=[lengthField,{k:'Scale',label:'Multiplier',kind:'float',def:1,min:0.5,max:5,step:0.25},
 {k:'Visible',label:'Show line',kind:'bool',def:true}];
test('saved indicator inputs resolve labels and keys on each panel, retaining unrelated inputs and style',async()=>{
 const hidden={...prior,in:{period:8,notes:'unchanged',Visible:true}};
 const g=await grid([hidden]),seen=new Set(),checked=[];
 g.P.inputs=(bars,id,sec,context,over)=>{
  seen.add([bars[0].close,id,sec,context.market].join('/'));
  return fields;
 };
 g.P.error=(B,id,over)=>{checked.push({...over});return null;};
 const edited={period:12,notes:'unchanged',Visible:false,Scale:2.5};
 const result=await g.view.studies([configured(['length',12],['scale',2.5],['show line',false]),ema]);
 assert.ok(result.ok,result.text);
 assert.deepEqual(seen,new Set(['3000/test123/3600/xau','3100/test123/14400/btc']));
 assert.deepEqual(checked,[edited,edited]);
 const {off,...visible}=hidden;
 assert.deepEqual(g.settings(),[{...visible,in:edited},{t:'ema',p:{n:20}}]);
 assert.equal(result.undo(),true);
 assert.deepEqual(g.settings(),[hidden]);
});
test('grouped edits refuse unknown, duplicate, out-of-range, off-step and mistyped fields without an EMA',async()=>{
 const g=await grid([prior]);
 g.P.inputs=()=>fields;
 for(const request of [
  configured(),configured(['unknown',3]),configured(['length',0]),configured(['period',32]),
  configured(['length',3]),configured(['scale',1.1]),configured(['visible',1]),configured(['length',false]),
  configured(['scale',Infinity]),configured(['period','12']),configured(['length',12],['period',14]),
  configured(['period',12],['period',12]),{...saved,inputs:[{field:'length',value:12,code:'ignored'}]}
 ]){
  const result=await g.view.studies([ema,request]);
  assert.equal(result.ok,false,JSON.stringify(request));
  assert.deepEqual(g.settings(),[prior]);
 }
 assert.deepEqual(g.renders,[]);
});
test('saved input definitions must resolve to the same editable control in every panel',async()=>{
 for(const other of [[],[lengthField,{...lengthField,k:'also'}],
  [{...lengthField,k:'period2'}],[{...lengthField,k:'__proto__'}],[{...lengthField,active:false}],
  [{...lengthField,max:10}],[{...lengthField,kind:'bool'}]]){
  const g=await grid();
  g.P.inputs=B=>B===g.CELLS[1].bars?other:fields;
  const result=await g.view.studies([ema,configured(['length',12])]);
  assert.equal(result.ok,false,JSON.stringify(other));
  assert.deepEqual(g.settings(),[]);
  assert.deepEqual(g.renders,[]);
 }
});
test('Python receives the new input overrides before either chart is changed',async()=>{
 const g=await pythonGrid([prior]);
 g.P.inputs=()=>[{k:'length',kind:'int',def:12},{k:'Enabled',kind:'bool',def:true}];
 const pending=g.view.studies([configured(['length',18],['enabled',false]),ema]);
 await turn();
 assert.equal(g.calls.length,2);
 for(const call of g.calls){
  assert.deepEqual({...call.over},{length:18,Enabled:false});
  call.resolve({osc:false});
 }
 assert.deepEqual(g.settings(),[prior]);
 const result=await pending;
 assert.ok(result.ok,result.text);
 assert.deepEqual(g.settings()[0].in,{length:18,Enabled:false});
 assert.equal(result.undo(),true);
 assert.deepEqual(g.settings(),[prior]);
});
test('Pine evaluates the requested numeric and boolean settings on each market and leaves the library unchanged',async()=>{
 const g=await grid();
 g.list[0].code='indicator("London Lines", overlay=true)\nn = input.int(3, "Length", minval=1, maxval=20)\nactive = input.bool(false, "Enabled")\nplot(active ? close * n : close)';
 const P=nativePine(g),original=P.get('test123').code;
 const result=await g.view.studies([configured(['length',12],['enabled',true]),ema]);
 assert.ok(result.ok,result.text);
 assert.deepEqual(g.settings()[0].in,{Length:12,Enabled:true});
 for(const c of g.CELLS)assert.deepEqual(Array.from(c.rows[0].vals[0].v),c.bars.map(b=>b.close*12));
 assert.equal(result.undo(),true);
 assert.deepEqual(g.settings(),[]);
 assert.equal(P.get('test123').code,original);
});

test('failed input messages name the requested field and give the applicable constraint',async()=>{
 const g=await grid();
 g.P.inputs=()=>fields;
 for(const [field,value,hint] of [['length',0,/whole number from 2 to .*steps of/],['horizon',3,/find/],['visible',1,/on or off/]]){
  const result=g.view.studies([configured([field,value])]);
  assert.equal(result.ok,false);
  assert.match(result.text,hint);
  assert.ok(result.text.includes(field));
 }
 assert.deepEqual(g.renders,[]);
});
test('matching values cannot disguise different native input keys on two panels',async()=>{
 const g=await grid([{...prior,in:{period:12,period2:12}}]);
 g.P.inputs=B=>B===g.CELLS[1].bars?[{...lengthField,k:'period2'}]:fields;
 assert.equal(g.view.studies([configured(['length',12])]).ok,false);
 assert.deepEqual(g.renders,[]);
});

const adjustLength=value=>[{field:'length',value}];
test('a named group permits chained settings edits after panel refocus without rerunning the group',async()=>{
 const g=await grid();
 g.P.inputs=()=>fields;
 const first=g.view.studies([ema,configured(['length',12],['show line',false])]);
 assert.equal(typeof first.adjustSaved,'function');
 assert.ok(g.view.refocus(1));
 const before=g.settings();
 const second=first.adjustSaved(adjustLength(20));
 assert.ok(second.ok,second.text);
 assert.match(second.text,/London Lines.*length 20.*2 panels/);
 assert.deepEqual(g.settings(),[before[0],{...before[1],in:{period:20,Visible:false}}]);
 assert.equal(g.S.act,1);
 assert.equal(first.adjustSaved(adjustLength(18)).ok,false);
 assert.equal(first.undo(),false);
 const third=second.adjustSaved([{field:'show line',value:true}]);
 assert.ok(third.ok,third.text);
 assert.deepEqual(g.settings()[1].in,{period:20,Visible:true});
 assert.ok(g.view.refocus(0));
 assert.equal(third.undo(),true);
 assert.equal(second.undo(),true);
 assert.deepEqual(g.settings(),before);
 assert.equal(first.undo(),true);
 assert.deepEqual(g.settings(),[]);
 assert.equal(first.adjustSaved(adjustLength(14)).ok,false);
 assert.ok(g.view.studies([ema,configured(['length',12],['show line',false])]).ok);
 assert.equal(first.adjustSaved(adjustLength(14)).ok,false);
});
test('a no-op receipt keeps edit context but ambiguous groups cannot infer the target',async()=>{
 const g=await grid();
 g.P.inputs=()=>fields;
 const apply=()=>g.driver.chartBatchStudies([saved],{activeChart:1,layout:2,market:'xau',frame:'1h'});
 const first=apply(),same=apply();
 assert.ok(first.ok&&same.ok);
 assert.equal(same.undo,undefined);
 const changed=same.adjustSaved(adjustLength(16));
 assert.ok(changed.ok,changed.text);
 assert.deepEqual(g.settings()[0].in,{period:16});
 assert.equal(g.view.studies([saved,osc]).adjustSaved,undefined);
 assert.equal(g.view.studies([ema]).adjustSaved,undefined);
});
test('follow-up refuses stale or detached context and invalid inputs without changing the current grid',async()=>{
 for(const change of [
  g=>g.P.get('test123').at=999,g=>g.list.push({...g.list[0],id:'duplicate'}),
  g=>g.ctx.ACCT_U='other',g=>g.ctx.window.localStorage.getItem=()=>'{"u":"other"}',
  g=>g.ctx.allowed=false,g=>g.CELLS[1].token++,g=>g.CELLS[0].replay=true,g=>g.CELLS[1].stale=true,
  g=>g.ctx.lookLayoutRevision++,g=>g.S.cells[1].tf='1h',g=>g.S.ind[0].w=3,g=>g.S.ind.pop()
 ]){
  const g=await grid();
  g.P.inputs=()=>fields;
  const r=g.view.studies([saved,ema]);
  change(g);
  const before=g.settings();
  g.renders.length=0;
  assert.equal(r.adjustSaved(adjustLength(14)).ok,false,String(change));
  assert.deepEqual(g.settings(),before);
  assert.deepEqual(g.renders,[]);
 }
 const g=await grid();
 g.P.inputs=()=>fields;
 const r=g.view.studies([saved]);
 g.renders.length=0;
 assert.equal(r.adjustSaved(adjustLength(14),null,()=>false).ok,false);
 assert.equal(r.adjustSaved(adjustLength(14),AbortSignal.abort()).ok,false);
 assert.equal(r.adjustSaved([]).ok,false);
 assert.match(r.adjustSaved(adjustLength(55)).text,/2 to 30/);
 assert.deepEqual(g.renders,[]);
 assert.equal(r.adjustSaved(adjustLength(14)).ok,true);
});
test('Python adjustments honour stop and late changes, then preserve independent undo',async()=>{
 const g=await pythonGrid();
 g.P.inputs=()=>fields;
 const resolve=()=>{for(const c of g.calls.splice(0))c.resolve({osc:false});};
 const pending=g.view.studies([ema,saved]);
 resolve();
 const first=await pending,before=g.settings();
 const controller=new AbortController();
 const aborted=first.adjustSaved(adjustLength(12),controller.signal);
 assert.equal(g.calls.length,2);
 controller.abort();
 assert.equal((await aborted).ok,false);
 resolve();
 await turn();
 assert.deepEqual(g.settings(),before);
 let active=true;
 const detached=first.adjustSaved(adjustLength(16),null,()=>active);
 active=false;
 resolve();
 assert.equal((await detached).ok,false);
 assert.deepEqual(g.settings(),before);
 const edit=first.adjustSaved(adjustLength(20));
 assert.deepEqual(g.settings(),before);
 assert.equal(g.calls.length,2);
 assert.ok(g.calls.every(call=>call.over.period===20));
 resolve();
 const updated=await edit;
 assert.ok(updated.ok,updated.text);
 assert.equal(g.settings()[1].in.period,20);
 assert.equal(updated.undo(),true);
 assert.deepEqual(g.settings(),before);
});

const toggleLabels=(value,field='labels')=>[{field,value}];
test('label follow-ups match one saved boolean by native key or caption and undo without disturbing EMA',async()=>{
 for(const k of ['Labels','Show labels','Display labels','showLabels','DisplayLabels','SHOW_LABELS','display_labels']){
  const g=await grid();
  g.P.inputs=()=>[{k,kind:'bool',def:true}];
  const initial=g.view.studies([saved,ema]),before=g.settings();
  const result=initial.adjustSaved(toggleLabels(false));
  assert.ok(result.ok,k+' '+result.text);
  assert.deepEqual(g.settings(),[{...before[0],in:{[k]:false}},before[1]]);
  const restored=result.adjustSaved(toggleLabels(true));
  assert.deepEqual(g.settings()[0].in,{[k]:true});
  assert.equal(result.undo(),false);
  assert.ok(restored.undo());
  assert.ok(result.undo());
  assert.deepEqual(g.settings(),before);
  g.list[0].at=987;
  assert.equal(initial.adjustSaved(toggleLabels(false)).ok,false);
  assert.deepEqual(g.settings(),before);
 }
});
test('ambiguous, uneditable or inconsistent script label switches never change chart settings',async()=>{
 const label={k:'showLabels',kind:'bool',def:true};
 for(const list of [[],[{...label,kind:'int',def:1}],[{...label,active:false}],[{...label,k:'showTradeLabels'}],
   [label,{...label,k:'labels'}],[label,{...label,k:'display_labels'}]]){
  const g=await grid();
  g.P.inputs=()=>list;
  const initial=g.view.studies([saved]),before=JSON.stringify(g.S);
  g.renders.length=0;
  assert.equal(initial.adjustSaved(toggleLabels(false)).ok,false);
  assert.equal(JSON.stringify(g.S),before);
  assert.deepEqual(g.renders,[]);
 }
 const g=await grid();
 g.P.inputs=B=>B===g.CELLS[0].bars?[label]:[{...label,k:'display_labels'}];
 const first=g.view.studies([saved]),before=g.settings();
 assert.equal(first.adjustSaved(toggleLabels(false)).ok,false);
 assert.deepEqual(g.settings(),before);
});
test('explicit show labels disambiguates distinct saved toggles and rejects repeated aliases',async()=>{
 const g=await grid();
 g.P.inputs=()=>[{k:'show_labels',kind:'bool',def:true},{k:'displayLabels',kind:'bool',def:true}];
 const first=g.view.studies([saved]);
 assert.equal(first.adjustSaved(toggleLabels(false)).ok,false);
 const changed=first.adjustSaved(toggleLabels(false,'show labels'));
 assert.ok(changed.ok,changed.text);
 assert.deepEqual(g.settings()[0].in,{show_labels:false});
 g.P.inputs=()=>[{k:'show_labels',kind:'bool',def:true}];
 assert.equal(changed.adjustSaved([...toggleLabels(true),...toggleLabels(false,'show labels')]).ok,false);
 assert.deepEqual(g.settings()[0].in,{show_labels:false});
});
test('native Pine label follow-up recalculates both panels using the exact saved field title',async()=>{
 const g=await grid();
 g.list[0].code='indicator("London Lines", overlay=true)\nflag = input.bool(true, "Show labels")\nplot(flag ? close : open)';
 const P=nativePine(g),original=P.get('test123').code;
 const first=g.view.studies([saved,ema]);
 assert.ok(first.ok,first.text);
 const result=first.adjustSaved(toggleLabels(false));
 assert.ok(result.ok,result.text);
 assert.deepEqual(g.settings()[0].in,{'Show labels':false});
 for(const c of g.CELLS)assert.deepEqual(Array.from(c.rows[0].vals[0].v),c.bars.map(b=>b.open));
 assert.ok(result.undo());
 for(const c of g.CELLS)assert.deepEqual(Array.from(c.rows[0].vals[0].v),c.bars.map(b=>b.close));
 assert.equal(P.get('test123').code,original);
});
test('Python label override stays pending until both prepared results are ready',async()=>{
 const g=await pythonGrid();
 g.P.inputs=()=>[{k:'enabled',label:'Display labels',kind:'bool',def:true}];
 const first=g.view.studies([saved,ema]);
 for(const call of g.calls.splice(0))call.resolve({osc:false});
 const initial=await first,before=g.settings();
 const pending=initial.adjustSaved(toggleLabels(false));
 assert.equal(g.calls.length,2);
 for(const call of g.calls)assert.deepEqual({...call.over},{enabled:false});
 g.calls[0].resolve({osc:false});
 await turn();
 assert.deepEqual(g.settings(),before);
 g.calls[1].resolve({osc:false});
 const result=await pending;
 assert.ok(result.ok,result.text);
 assert.deepEqual(g.settings()[0].in,{enabled:false});
 assert.equal(result.undo(),true);
 assert.deepEqual(g.settings(),before);
});

test('a real Pine label disappears and returns on both markets without erasing the line',async()=>{
 const g=await grid();
 g.list[0].code='indicator("London Lines", overlay=true)\nflag = input.bool(true, "Show labels")\nplot(close)\nif flag and barstate.islast\n    label.new(bar_index,close,"Test marker")';
 const P=nativePine(g);
 const check=expected=>{
  for(const c of g.CELLS){
   const x=g.S.ind[0];
   const series=P.calc(c.bars,x.sid,x.in,g.ctx.tfOf(c).sec,g.ctx.chartPineContext(c));
   assert.deepEqual(Array.from(series[0].v),c.bars.map(b=>b.close));
   const marks=(series.drawings||[]).filter(d=>d.drawing==='label'&&!d.deleted);
   assert.equal(marks.length,expected);
   if(expected){
    assert.equal(marks[0].text,'Test marker');
    assert.equal(marks[0].y,c.bars.at(-1).close);
   }
  }
 };
 const first=g.view.studies([saved,ema]);
 check(1);
 const changed=first.adjustSaved(tasks.chartSavedFollowup('turn its labels off'));
 assert.ok(changed.ok,changed.text);
 check(0);
 assert.ok(changed.undo());
 check(1);
});

test('two saved indicators offer ordered titles, switch focus without replaying and undo separately',async()=>{
 const g=await grid();
 g.P.inputs=()=>fields;
 const first=g.view.studies([osc,ema,saved]);
 assert.equal(first.adjustSaved,undefined);
 const titles=result=>JSON.parse(JSON.stringify(result.savedChoices));
 const labels=[{name:'Pulse'},{name:'London Lines'}];
 assert.deepEqual(titles(first),labels);
 assert.ok(g.view.refocus(1));
 const before=g.settings();
 const second=first.savedChoices[1].adjustSaved(adjustLength(16));
 assert.ok(second.ok,second.text);
 assert.match(second.text,/London Lines.*16/);
 assert.deepEqual(titles(second),labels);
 assert.deepEqual(g.settings(),[before[0],before[1],{...before[2],in:{period:16}}]);
 assert.equal(first.savedChoices[0].adjustSaved(adjustLength(20)).ok,false);
 const third=second.savedChoices[0].adjustSaved(adjustLength(20));
 assert.ok(third.ok,third.text);
 assert.match(third.text,/Pulse.*20/);
 assert.deepEqual(titles(third),labels);
 const fourth=third.adjustSaved(adjustLength(18));
 assert.ok(fourth.ok,fourth.text);
 assert.deepEqual(g.settings(),[{...before[0],in:{period:18}},before[1],{...before[2],in:{period:16}}]);
 assert.equal(second.undo(),false);
 assert.equal(fourth.undo(),true);
 assert.equal(third.undo(),true);
 assert.equal(second.undo(),true);
 assert.deepEqual(g.settings(),before);
 assert.equal(first.undo(),true);
 assert.deepEqual(g.settings(),[]);
 assert.ok(g.view.refocus(0));
 assert.ok(g.view.studies([osc,ema,saved]).ok);
 assert.equal(first.savedChoices[0].adjustSaved(adjustLength(18)).ok,false);
});
test('choices stay bound to every original script, account and chart after switching between edits',async()=>{
 for(const change of [
  g=>g.list[1].code+='\nplot(high)',g=>g.list[1].name='Different',g=>g.list[0].at=999,
  g=>g.ctx.ACCT_U='another',g=>g.ctx.allowed=false,g=>g.CELLS[1].token++,g=>g.S.ind[1].w=3
 ]){
  const g=await grid();
  g.P.inputs=()=>fields;
  const first=g.view.studies([saved,osc]);
  const second=first.savedChoices[0].adjustSaved(adjustLength(20));
  assert.ok(second.ok,second.text);
  change(g);
  const before=g.settings();
  for(const choice of second.savedChoices)assert.equal(choice.adjustSaved(adjustLength(18)).ok,false,String(change));
  assert.equal(second.adjustSaved(adjustLength(18)).ok,false);
  assert.equal(second.undo(),false);
  assert.deepEqual(g.settings(),before);
 }
});
test('editing a different study does not rerun Python and a stale sibling cancels a pending Python result',async()=>{
 const g=await pythonGrid();
 g.P.inputs=()=>fields;
 const resolve=()=>{for(const c of g.calls.splice(0))c.resolve({osc:false});};
 const pending=g.view.studies([saved,osc]);
 resolve();
 const first=await pending;
 assert.ok(first.ok,first.text);
 const second=first.savedChoices[1].adjustSaved(adjustLength(20));
 assert.ok(second.ok,second.text);
 assert.equal(g.calls.length,0);
 const before=g.settings();
 const edit=second.savedChoices[0].adjustSaved(adjustLength(16));
 assert.equal(g.calls.length,2);
 g.list[1].at=456;
 resolve();
 assert.equal((await edit).ok,false);
 assert.deepEqual(g.settings(),before);
});
