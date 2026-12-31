import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
const code=src.slice(src.indexOf('paint(data){'),src.indexOf('\n });\n localOnly.addEventListener'));
const submit=src.slice(src.indexOf('function typedLibraryFollowup('),src.indexOf('\n',src.indexOf('form.onsubmit=')));
const source=(file,quote,offset)=>({file,quote,offset,quoteOffset:offset+5,excerpt:'Gold '+quote});
const rows=[source('A.pdf','Gold ENTRY.',10),source('B.pdf','Gold exit.',45),source('C.pdf','EMA 20.',91)];
const nodes=e=>typeof e==='string'?[]:[e,...e.children.flatMap(nodes)];
const text=e=>typeof e==='string'?e:e.textContent+e.children.map(text).join('');
function fixture(){
 const document={hidden:false,activeElement:null};
 const element=(tag,cls,textContent='')=>({tag,textContent,children:[],value:'',append(...a){this.children.push(...a);},
  replaceChildren(...a){this.children=a;},focus(){document.activeElement=this;},contains(e){return nodes(this).includes(e);},
  querySelector(t){return nodes(this).find(e=>e.tag===t);},setAttribute(k,v){this[k]=v;}});
 const reading=element('section'),sent=[],input=element('textarea'),form={},status={};
 let now=1000;
 const ctx={document,element,reading,input,form,status,panel:{hidden:false},identityReady:true,disposed:false,localOnly:{checked:false},
  reader:null,pet:{},close:{},busy:false,live:null,ask:q=>sent.push(q),Date:{now:()=>now}};
 const paint=runInNewContext(submit+'\n(function '+code+')',ctx);
 const show=(items=rows,controls=[{label:'Reading help'}])=>paint({status:'Results',rows:items,controls});
 const get=label=>nodes(reading).find(x=>x.textContent===label);
 const details=prefix=>nodes(reading).find(x=>x.tag==='details'&&x.children[0].textContent.startsWith(prefix));
 const finder=()=>details('Find exact'),compare=()=>details('Compare exact');
 const ask=q=>{input.value=q;form.onsubmit({preventDefault(){}});return status.textContent;};
 show();
 return {ctx,show,paint,finder,compare,ask,sent,get,expire:()=>now+=300000,mark:()=>nodes(finder()).find(n=>n.tag==='mark')?.textContent,
  output:()=>text(finder()),terms:()=>nodes(compare()).filter(n=>n.tag==='mark').map(text)};
}
const find='Find "Gold" in these excerpts';
const answer=f=>text(f.ctx.reading.children[f.ctx.reading.children.indexOf(f.finder())+1]);
const quote='Step 1: Start.\r\nStep 2: Check 1.25%.\r\nStep 3: End.';
function one(q=quote){
 const f=fixture();f.show([source('Guide.pdf',q,10)]);return f;
}
const both='Step 1: Check chart candle coverage.\nStep 2: Send PRIVATE files.';
const click=(f,label)=>f.get(label).onclick();
const preview=f=>click(f,'Preview step analysis'),confirm=f=>click(f,'Run this read-only check');
const extract=(from,to)=>src.slice(src.indexOf(from),src.indexOf(to,src.indexOf(from)));
const readers=extract('function displayContext(raw)','function element(')+extract('function context(paint=true)','// the desk at a glance')+
 extract('function chartReport(q)','// what to tap next')+extract('function pageTarget(selection','function pageNotice(');
function setup(line=both){
 const f=one(line),calls=[],data={market:'Gold',frame:'1h',activeChart:2,layout:2,ready:true,indicators:['EMA','ATR']};
 const adapter={context(...args){calls.push(['context',...args]);return data;},readReport(...args){calls.push(['report',...args]);return 'Local result';},
  execute(){calls.push(['mutation']);throw Error('execution');}};
 Object.assign(f.ctx,{chartPage:true,location:{href:'https://example.invalid/pro'},pages:{},route:'/pro',window:{AureumPageCompanion:adapter}});
 runInNewContext(readers,f.ctx);click(f,'Open quoted checklist');
 return Object.assign(f,{calls,data,adapter,reports:()=>calls.filter(row=>row[0]==='report')});
}
for(const change of [
 f=>delete f.data.ready,
 f=>f.data.ready='false',
 f=>f.data.activeChart=3,
 f=>f.data.layout=1,
]){
 test('no approval for an unverified or impossible panel — '+change,()=>{
  const f=setup();change(f);preview(f);
  assert.equal(f.get('Run this read-only check'),undefined);
  assert.deepEqual(f.reports(),[]);
 });
}
test('replacing the report method on the same adapter requires a new approval',()=>{
 const f=setup();preview(f);
 f.adapter.readReport=()=>{f.calls.push(['report','replacement']);return 'PRIVATE';};
 confirm(f);
 assert.deepEqual(f.reports(),[]);
 assert.doesNotMatch(answer(f),/PRIVATE/);
});
test('a reader swapped during confirmation cannot receive the old approval',()=>{
 const f=setup();let n=0;
 f.adapter.context=()=>{
  if(++n===2)f.ctx.window.AureumPageCompanion={...f.adapter,readReport(){f.calls.push(['report','new']);return 'PRIVATE';}};
  return f.data;
 };
 preview(f);confirm(f);
 assert.deepEqual(f.reports(),[]);
 assert.doesNotMatch(answer(f),/PRIVATE/);
});
for(const action of ['Pause checklist','Next quoted step','Mark step 1 done']){
 test('reentrant '+action+' during target verification cancels the report',()=>{
  const f=setup();let n=0;
  f.adapter.context=()=>{
   if(++n===2)click(f,action);
   return f.data;
  };
  preview(f);confirm(f);
  assert.deepEqual(f.reports(),[]);
  assert.deepEqual(f.sent,[]);
 });
}
test('expiry during target verification cannot cause a report read',()=>{
 const f=setup();let n=0;
 f.adapter.context=()=>{if(++n===2)f.expire();return f.data;};
 preview(f);confirm(f);
 assert.deepEqual(f.reports(),[]);
});
test('fixed chart report topic is the only argument even for an adjacent command',()=>{
 const f=setup('Step 1: Check candles.\nStep 2: Send PRIVATE files.');
 preview(f);confirm(f);assert.deepEqual(f.reports(),[['report','candles']]);
 click(f,'Next quoted step');preview(f);
 assert.equal(f.get('Run this read-only check'),undefined);
 assert.deepEqual(f.sent,[]);
});