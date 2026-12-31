import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {runInNewContext} from 'node:vm';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
const code=src.slice(src.indexOf('paint(data){'),src.indexOf('\n });\n localOnly.addEventListener'));
const row={file:'A.pdf',offset:21,excerpt:'Gold. Gold trend 1.25. Gold fell.',quote:'Gold trend 1.25.',quoteOffset:27};
const other={file:'B.pdf',offset:80,excerpt:'Gold <script>.',quote:'Gold <script>.',quoteOffset:80,clipped:true};
const nodes=e=>typeof e==='string'?[]:[e,...e.children.flatMap(nodes)];
const text=e=>typeof e==='string'?e:e.textContent+e.children.map(text).join('');
function fixture(){
 const document={hidden:false,activeElement:null};
 const element=(tag,cls,textContent='')=>({tag,textContent,children:[],value:'',append(...a){this.children.push(...a);},
  replaceChildren(...a){this.children=a;},focus(){document.activeElement=this;},contains(e){return nodes(this).includes(e);},setAttribute(k,v){this[k]=v;}});
 const reading=element('section'),ctx={document,element,reading,input:element('textarea'),panel:{hidden:false},identityReady:true,disposed:false,localOnly:{checked:false}};
 const paint=runInNewContext('(function '+code+')',ctx);
 const show=(rows=[row,other],controls=[{label:'Reading help'}])=>paint({status:'Results',rows,controls});
 const get=label=>nodes(reading).find(x=>x.textContent===label);
 const finder=()=>nodes(reading).find(x=>x.tag==='details'&&x.children[0].textContent.startsWith('Find exact'));
 const term=()=>nodes(reading).find(x=>x.tag==='input');
 const find=value=>{finder().open=true;term().value=value;term().oninput();get('Find wording').onclick();};
 return {reading,ctx,paint,show,get,finder,term,find,output:()=>text(finder())};
}
test('real private lookup supports exact local follow-up without a second request or storing the phrase',async()=>{
 const f=fixture(),requests=[],writes=[];
 const reader=tasks.sourceReader({lookup:async req=>{requests.push(req);return {references:[{file:'Notes',offset:8,excerpt:'Intro. Gold trend at 1.25.'}]};},
  allowed:()=>true,storage:()=>({getItem:()=>null,setItem:(...args)=>writes.push(args)}),clock:()=>1000,paint:f.paint});
 assert.equal(reader.handle('search my notes for gold trend'),true);
 await new Promise(resolve=>setImmediate(resolve));
 f.find('1.25');
 assert.match(f.output(),/Notes • result 1 • characters 30–33/);
 assert.equal(requests.length,1);assert.deepEqual(writes,[]);
 reader.reset();assert.equal(f.reading.children.length,0);
});
test('exact offsets and region labels distinguish quotation from its context',()=>{
 const f=fixture();f.show();f.find('Gold');
 assert.match(f.output(),/Match 1 of 4 • 2 files/);assert.match(f.output(),/21–24Before/);
 assert.equal(f.get('Previous match').disabled,true);
 f.get('Next match').onclick();assert.match(f.output(),/27–30Inside/);
 f.get('Next match').onclick();assert.match(f.output(),/After the quoted/);
 f.get('Previous match').onclick();assert.match(f.output(),/27–30Inside/);
 f.find('. Gold trend');assert.match(f.output(),/Crosses the quote boundary/);
});
test('next file wraps, opens only the cited context and focuses its summary',()=>{
 const f=fixture();f.show();f.find('Gold');f.get('Next file').onclick();
 assert.match(f.output(),/B.pdf • result 2 • characters 80–83/);assert.match(f.output(),/excerpt clipped/);
 assert.equal(f.get('Next match').disabled,true);
 f.get('Open matching excerpt').onclick();
 const contexts=nodes(f.reading).filter(e=>e.tag==='article').map(a=>a.children[2]);
 assert.deepEqual(contexts.map(d=>d.open),[false,true]);assert.equal(f.ctx.document.activeElement,contexts[1].children[0]);
 f.get('Next file').onclick();assert.match(f.output(),/A.pdf/);
});
test('literal matching treats markup as text and avoids claims about unseen files',()=>{
 const f=fixture();f.show();f.find('<script>');
 assert.equal(nodes(f.finder()).find(x=>x.tag==='mark').textContent,'<script>');
 assert.equal(nodes(f.reading).some(x=>x.tag==='script'),false);
 f.find('gold');assert.match(f.output(),/No exact match.*Other parts of your files were not searched/);
});
test('duplicate offsets collapse and unverified excerpts stay outside the finder',()=>{
 const f=fixture();f.show([row,row,{...other,quoteOffset:900}]);f.find('Gold');
 assert.match(f.output(),/Match 1 of 3 • 1 file/);assert.equal(f.get('Next file'),undefined);
 f.show([{...row,offset:0}]);assert.equal(f.finder(),undefined);
});
test('no search controls on quiz or automatic cards',()=>{
 const f=fixture();for(const controls of [[],[{label:'Reveal'}],[{label:'Stop quiz'}]]){
  f.show([row],controls);assert.equal(f.finder(),undefined);
 }
});
test('stale controls, locked identity, hidden document and page-only mode cannot navigate',()=>{
 const f=fixture();f.show();f.find('Gold');
 const stale=f.get('Next match');f.show();f.find('Gold');stale.onclick();assert.match(f.output(),/Match 1/);
 for(const [object,key,value] of [[f.ctx,'identityReady',false],[f.ctx.document,'hidden',true],[f.ctx.localOnly,'checked',true],[f.ctx.panel,'hidden',true],[f.ctx,'disposed',true]]){
  const before=object[key];object[key]=value;f.get('Next match').onclick();assert.match(f.output(),/Match 1/);object[key]=before;
 }
});
test('keyboard search stays local and escape clears private input and results',()=>{
 const f=fixture();f.show();f.finder().open=true;const input=f.term();input.value='Gold';
 const key=key=>input.onkeydown({key,preventDefault(){},stopPropagation(){}});
 key('Enter');assert.match(f.output(),/Match 1/);key('Escape');
 assert.equal(input.value,'');assert.equal(f.finder().open,false);assert.doesNotMatch(f.output(),/Gold/);
});

test('a replaced query discards its navigation and closing the finder clears the text',()=>{
 const f=fixture();f.show();f.find('Gold');const old=f.get('Open matching excerpt');
 f.find('1.25');old.onclick();assert.equal(f.ctx.document.activeElement,null);
 f.finder().open=false;f.finder().ontoggle();assert.equal(f.term().value,'');
 assert.equal(f.get('Open matching excerpt'),undefined);assert.doesNotMatch(f.output(),/1\.25/);
});
