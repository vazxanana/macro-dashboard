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
const result=f=>text(f.compare());
function pair(a,b,question='Do sources 1 and 2 agree?'){
 const f=fixture();
 f.show([source('A.pdf',a,10),source('B.pdf',b,100),source('C.pdf','Private 999%',200)]);
 f.ask(question);return f;
}
const compare=(a,b,q='What do sources 1 and 2 require?')=>pair(a,b,q);
test('shared instructions keep exact wording and coordinates on both sides',()=>{
 const f=compare('Enable alerts.','Turn on alerts.');
 assert.match(result(f),/Shared requirements • 1/);
 assert.match(result(f),/A.pdf • result 1 • characters 15–28Enable alerts\./);
 assert.match(result(f),/B.pdf • result 2 • characters 105–119Turn on alerts\./);
 assert.deepEqual(f.sent,[]);
});
test('unique view distinguishes the actors and a single side can be isolated',()=>{
 const f=compare('Ann must enable alerts.','Ben must enable alerts.');
 f.ask('show unique requirements');assert.match(result(f),/Found only in quote A • 1.*Ann must.*Found only in quote B • 1.*Ben must/);
 f.ask('show requirements only in quote B');assert.doesNotMatch(result(f),/Ann must/);assert.match(result(f),/Ben must/);
});
test('a common instruction opposed elsewhere in the same quote needs resolution',()=>{
 const f=compare('Open gate. Close gate.','Open gate.');
 assert.match(result(f),/Shared requirements • 0/);assert.match(result(f),/Opposing directions to resolve • 2/);
 assert.match(result(f),/Check whether the same actor/);assert.match(result(f),/Close gate/);
});
test('mandatory labels match and prohibitions are compared separately',()=>{
 const f=compare('Badge is required. Camera is prohibited.','Badge is mandatory. Camera is required.');
 assert.match(result(f),/Shared requirements • 1.*Badge is required\..*Badge is mandatory\./);
 assert.match(result(f),/Opposing directions to resolve • 2.*Camera is prohibited\..*Camera is required\./);
});
test('qualified lines and recommendations stay separate from definite rules',()=>{
 const f=compare('Enable alerts unless offline. Staff should check alerts.','Enable alerts.');f.ask('which requirements are unclear?');
 assert.match(result(f),/Unclear or qualified lines • 2/);assert.match(result(f),/unless offline/);assert.match(result(f),/Staff should/);
 assert.doesNotMatch(result(f),/B.pdf • result 2 • characters/);
});
test('topic persists through filters and can be replaced or reset',()=>{
 const f=compare('Open gate. Enable alerts.','Open gate. Enable alerts.','what do sources one and two require for alerts?');
 f.ask('show shared requirements');assert.match(result(f),/Enable alerts\./);assert.doesNotMatch(result(f),/Open gate\./);
 f.ask('compare requirements for gate');assert.match(result(f),/Open gate\./);assert.doesNotMatch(result(f),/Enable alerts\./);
 f.ask('show all requirements');assert.match(result(f),/Shared requirements • 2/);
});
test('repeated lines count once but preserve evidence at all offsets',()=>{
 const f=compare('Open gate. Open gate.','Open gate.');
 assert.match(result(f),/Shared requirements • 1.*Supporting lines • 3/);
 assert.match(result(f),/characters 15–24.*characters 26–35.*characters 105–114/);
});
test('absence in B and descriptive text provide no permission',()=>{
 const f=compare('Gate is blue.','Door is red.','what do quotes 1 and 2 require for gate?');
 assert.match(result(f),/No matching text in quote B/);assert.match(result(f),/No explicit requirements recognized/);
 assert.doesNotMatch(result(f),/Door is red/);
});
test('partial hidden negation never contributes private context to evidence',()=>{
 const f=fixture();f.show([{...source('A','Open gate.',10),excerpt:'PRIVATE Do not Open gate.',quoteOffset:25},source('B','Open gate.',90)]);
 f.ask('what do sources 1 and 2 require?');assert.match(result(f),/Shared requirements • 0/);
 assert.match(result(f),/Unclear or qualified lines • 1/);assert.doesNotMatch(result(f),/PRIVATE|Do not Open/);
});
test('switching selected pair clears topic and keeps source navigation',()=>{
 const f=compare('Open gate.','Close gate.','what do sources 1 and 2 require for gate?');
 f.ask('what do sources 3 and 1 require?');assert.match(result(f),/all quoted topics/);
 assert.match(result(f),/B • A.pdf/);assert.doesNotMatch(result(f),/Close gate\./);assert.match(f.ask('open source b'),/opened/);
});
test('button is read only and expiry, clearing and closing prevent stale comparisons',()=>{
 const f=pair('Delete files.','Do not delete files.');f.ctx.reader={handle(){throw Error('unexpected execution')}};
 f.get('Compare requirements').onclick();assert.match(result(f),/Opposing directions to resolve • 2/);
 f.get('Clear comparison').onclick();assert.match(f.ask('show shared requirements'),/Compare two/);
 assert.match(f.ask('compare requirements for private topic'),/Compare two/);
 f.expire();assert.match(f.ask('what do sources 1 and 2 require?'),/fresh/);
 f.paint(null);assert.match(f.ask('what do both sources require for private topic?'),/Open private/);assert.deepEqual(f.sent,[]);
});
