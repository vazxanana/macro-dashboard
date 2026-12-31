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
test('typed source and location answers stay in private results',()=>{
 const f=fixture();f.ask(find);const status=f.ask('Hey Saturn, could you please tell me which file is this match from?');
 assert.match(answer(f),/A.pdf • displayed result 1/);
 assert.match(answer(f),/Quoted passage • characters 15–25. Displayed excerpt • 10–25/);
 assert.match(answer(f),/Exact match • characters 10–13GoldEntirely before/);
 assert.doesNotMatch(status,/Gold|A\.pdf/);
 f.ask('What page is this match on?');assert.match(answer(f),/Page numbers are unavailable/);
 assert.deepEqual(f.sent,[]);
});
test('a boundary-spanning phrase is separated into exact source segments',()=>{
 const f=fixture();f.ask('Find "Gold Gold" in these excerpts');f.ask('Is this match inside the quote?');
 assert.match(answer(f),/crosses a quote boundary/);
 assert.match(answer(f),/Match before quote • characters 10–14Gold /);
 assert.match(answer(f),/Match inside quote • characters 15–18Gold/);
 assert.match(answer(f),/Full verified quote • characters 15–25Gold ENTRY\./);
 assert.deepEqual(f.sent,[]);
});
test('typed context distinguishes match boundaries from quote boundaries',()=>{
 const f=fixture();f.ask(find);f.ask('next match');f.ask('what comes after this match?');
 assert.match(answer(f),/After selection • characters 19–25 ENTRY\./);
 f.ask('what comes after the quote?');assert.match(answer(f),/No later text in this displayed excerpt/);
 f.ask('show this match in context');assert.match(answer(f),/Before selection • characters 10–14Gold Selection • characters 15–18Gold/);
 assert.deepEqual(f.sent,[]);
});
test('clipped excerpts cannot imply missing text beyond the available context',()=>{
 const f=fixture();f.show([{...rows[0],excerpt:'Gold Gold ENTRY. End',clipped:true}]);
 f.ask('find "End" in these excerpts');f.ask('explain the quote boundaries');
 assert.match(answer(f),/Entirely after/);assert.match(answer(f),/Match after quote • characters 27–29End/);
 assert.match(answer(f),/excerpt is clipped/);
 f.ask('what comes before this quote');assert.match(answer(f),/Before selection • characters 10–14Gold /);
});
test('speech-friendly answers cite literal source wording and invalidate stale controls',()=>{
 const f=fixture();f.ask('find spoken "e m a twenty" in these excerpts');f.ask('where exactly is this match?');
 assert.match(answer(f),/Matched original wording • characters 96–101EMA 20/);
 const stale=f.get('Go to cited quote');f.ask(find);assert.equal(answer(f),'');stale.onclick();
 assert.equal(f.ctx.document.activeElement,null);
 f.ask('cite this match');f.get('Go to cited quote').onclick();assert.equal(f.ctx.document.activeElement.textContent,'Gold ENTRY.');
});
test('explicit passage focus and comparison sources take precedence over a prior match',()=>{
 const f=fixture();f.ask(find);f.get('Locate passage').onclick();f.ask('show the full quote');
 assert.match(answer(f),/Gold ENTRY\./);
 f.ask('compare displayed passages one and two');f.ask('open source b');f.ask('which file is this passage from?');
 assert.match(answer(f),/B.pdf/);assert.doesNotMatch(answer(f),/A.pdf/);
 f.ask('show the exact quote');assert.match(answer(f),/Gold exit\./);
});
test('multiple passages require a choice and a single verified result can be cited',()=>{
 const f=fixture();assert.match(f.ask('cite this passage'),/Choose a verified passage/);
 f.show([rows[1]]);f.ask('show the full quote');assert.match(answer(f),/Gold exit\./);
 f.show([{...rows[1],quoteOffset:900}]);f.ask('which file is this quote from?');
 assert.equal(f.get('Go to cited quote'),undefined);assert.deepEqual(f.sent,[]);
});
test('closed, hidden, page-only and expired evidence cannot be opened',()=>{
 const f=fixture();f.ask(find);f.ask('cite this match');const link=f.get('Go to cited quote');
 f.ctx.document.hidden=true;link.onclick();f.ctx.document.hidden=false;f.ctx.localOnly.checked=true;link.onclick();
 f.ctx.localOnly.checked=false;f.expire();link.onclick();assert.equal(f.ctx.document.activeElement,null);
 assert.match(f.ask('where exactly is this match'),/fresh/);
 f.paint(null);f.ask('what comes after this match');assert.deepEqual(f.sent,[]);
});
test('actual Library evidence needs no further network call or chat submission',async()=>{
 const f=fixture(),requests=[];
 const reader=tasks.sourceReader({lookup:async req=>{requests.push(req);return {references:[{file:'Private.pdf',offset:13,excerpt:'Gold privateWord.'}]};},
  allowed:()=>true,storage:()=>({getItem:()=>null}),clock:()=>1000,paint:f.paint});
 reader.handle('search my notes for gold');await new Promise(resolve=>setImmediate(resolve));
 f.ask('find "privateWord" in these excerpts');f.ask('where did this match come from?');f.ask('show the original quote');
 assert.match(answer(f),/Gold privateWord/);assert.equal(requests.length,1);assert.deepEqual(f.sent,[]);
 reader.reset();assert.equal(f.ctx.reading.children.length,0);
});
