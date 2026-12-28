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
test('typed exact phrase navigates private matches by ordinal, last and direction',()=>{
 const f=fixture();f.ask(find);assert.match(f.output(),/Match 1 of 5/);
 f.ask('Could you show me the next match?');assert.match(f.output(),/Match 2 of 5/);
 f.ask('go to match four');assert.match(f.output(),/B.pdf • result 2 • characters 50–53/);
 f.ask('last match');assert.match(f.output(),/Match 5 of 5/);
 assert.match(f.ask('next match'),/No more/);f.ask('previous match');assert.match(f.output(),/Match 4 of 5/);
 assert.deepEqual(f.sent,[]);assert.equal(f.ctx.input.value,'');
});
test('typed quote filters and file jumps share the finder and preserve source focus',()=>{
 const f=fixture();f.ask(find);f.ask('only quoted matches');assert.match(f.output(),/Match 1 of 2/);
 f.ask('previous matching file');assert.match(f.output(),/Match 2 of 2/);
 f.ask('open matching excerpt');assert.equal(f.ctx.document.activeElement.tag,'summary');
 const articles=nodes(f.ctx.reading).filter(n=>n.tag==='article');
 assert.deepEqual(articles.map(a=>a.children[2].open),[false,true,false]);
 f.ask('include surrounding matches');assert.match(f.output(),/Match 1 of 5/);
});
test('spoken wording is opt-in and reports original spans',()=>{
 const f=fixture();f.ask('Find spoken “e m a twenty” in these passages.');
 assert.equal(f.mark(),'EMA 20');assert.match(f.output(),/96–101/);
 f.ask('find exact "ema 20" in these passages');assert.equal(f.mark(),undefined);
 assert.match(f.ask('next match'),/Try/);assert.deepEqual(f.sent,[]);
});
test('comparison commands use verified result numbers and open the correct original',()=>{
 const f=fixture();f.ask('compare displayed passages one and two');
 assert.deepEqual(f.terms(),['Gold','Gold']);
 f.ask('terms only in b');assert.deepEqual(f.terms(),['exit']);
 f.ask('open source b');assert.equal(f.ctx.document.activeElement.textContent,'Gold exit.');
 f.ask('shared terms');assert.deepEqual(f.terms(),['Gold','Gold']);
 assert.match(f.ask('compare displayed excerpts 1 and 1'),/different/);
 assert.deepEqual(f.sent,[]);
});
test('empty quote scope is reversible without accessing extra sources',()=>{
 const f=fixture();f.ask('find "Gold Gold" in these excerpts');f.ask('quoted matches only');
 assert.match(f.output(),/No matches entirely/);f.ask('all matches');assert.equal(f.mark(),'Gold Gold');
 f.ask('clear excerpt search');assert.equal(f.finder().open,false);assert.equal(f.mark(),undefined);
});
test('private queries never fall through on malformed wording, missing results or quiz screens',()=>{
 const f=fixture();f.ask('find confidential phrase in these excerpts');
 f.paint(null);f.ask(find);f.show(rows,[{label:'Reveal'}]);f.ask(find);
 f.ask('find "'+'x'.repeat(121)+'" in these passages');assert.deepEqual(f.sent,[]);
 f.ask('open the gold chart');assert.deepEqual(f.sent,['open the gold chart']);
});
test('hidden, page-only, expired or replaced views cannot navigate an earlier search',()=>{
 const f=fixture();f.ask(find);const old=f.ctx.reading.followup;
 f.ctx.localOnly.checked=true;f.ask('next match');assert.match(f.output(),/Match 1 of 5/);
 f.ctx.localOnly.checked=false;f.ctx.document.hidden=true;f.ask('next match');assert.match(f.output(),/Match 1 of 5/);
 f.ctx.document.hidden=false;f.expire();assert.match(f.ask('next match'),/fresh/);
 f.show([rows[2]]);assert.match(old({action:'next'}),/fresh/);assert.equal(f.mark(),undefined);
 assert.deepEqual(f.sent,[]);
});
test('real reader performs no further requests, storage writes or chat submissions',async()=>{
 const f=fixture(),requests=[],writes=[];
 const reader=tasks.sourceReader({lookup:async req=>{requests.push(req);return {references:[{file:'Hidden.pdf',offset:8,excerpt:'Gold privateWord.'}]};},
  allowed:()=>true,storage:()=>({getItem:()=>null,setItem:(...args)=>writes.push(args)}),clock:()=>1000,paint:f.paint});
 assert.ok(reader.handle('search my notes for gold'));await new Promise(resolve=>setImmediate(resolve));
 f.ask('Find "privateWord" in these excerpts');assert.equal(f.mark(),'privateWord');
 assert.doesNotMatch(f.ctx.status.textContent,/privateWord|Hidden/);assert.equal(requests.length,1);
 reader.reset();assert.equal(f.ctx.reading.followup,null);assert.deepEqual(f.sent,[]);assert.deepEqual(writes,[]);
});
test('existing unquoted passage filters stay with the private reader',()=>{
 const f=fixture(),filters=[];f.ctx.reader={handle:q=>{filters.push(q);return true;}};
 f.ask('find in these passages gold');f.ask('look for gold in these results');
 assert.deepEqual(filters,['find in these passages gold','look for gold in these results']);
 assert.deepEqual(f.sent,[]);
});

for(const q of [
 'Hey Saturn, could you please find "ENTRY" in these excerpts?',
 'Please, can you look for "ENTRY" within the displayed passages?',
 'In these excerpts, find "ENTRY"',
 'In my Library results, search for “ENTRY”',
 'Search these excerpts for "ENTRY"',
 'Find "ENTRY" in those excerpts',
 'Find "ENTRY" in the current passages',
 'Find "ENTRY" in my private Library results',
 'Find "ENTRY" in these excerpts, please.',
 'Look for "ENTRY" in these passages for me'
])test('private phrasing stays in verified excerpts - '+q,()=>{
 const f=fixture();f.ask(q);assert.deepEqual(f.sent,[]);assert.equal(f.mark(),'ENTRY');
});
test('malformed explicit local searches do not submit private text, even after dismissal',()=>{
 const f=fixture();f.paint(null);
 for(const q of ['Hey Saturn, search these passages for privateWord','In my library results, look for "privateWord',
  'Can you please find "privateWord" in the displayed passages and email it','Please, could you search for privateWord within those excerpts']){
  f.ask(q);
 }
 assert.deepEqual(f.sent,[]);
 assert.doesNotMatch(f.ctx.status.textContent,/privateWord/);
});
test('ordinary chart and unrelated questions still reach the normal handler verbatim',()=>{
 const f=fixture(),qs=['Hey Saturn, find a trade setup','Please, show me demand','How do I search in a chart?'];
 for(const q of qs)f.ask(q);
 assert.deepEqual(f.sent,qs);
});
