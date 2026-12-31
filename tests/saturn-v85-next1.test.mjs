import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {runInNewContext} from 'node:vm';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
const code=src.slice(src.indexOf('paint(data){'),src.indexOf('\n });\n localOnly.addEventListener'));
const source=(file,quote,offset)=>({file,quote,offset,quoteOffset:offset+8,excerpt:'Outside '+quote+' Outside'});
const a=source('A.pdf','Gold Gold 1.25% café high-low.',11);
const b=source('B.pdf','Gold gold 1.25% café higher.',68);
const c=source('A.pdf','Oil falls.',102);
const nodes=e=>typeof e==='string'?[]:[e,...e.children.flatMap(nodes)];
const text=e=>typeof e==='string'?e:e.textContent+e.children.map(text).join('');
function fixture(){
 const document={hidden:false,activeElement:null};
 const element=(tag,cls,textContent='')=>({tag,textContent,children:[],value:'',append(...a){this.children.push(...a);},
  replaceChildren(...a){this.children=a;},focus(){document.activeElement=this;},contains(e){return nodes(this).includes(e);},
  querySelector(t){return nodes(this).find(e=>e.tag===t);},setAttribute(k,v){this[k]=v;}});
 const reading=element('section'),ctx={document,element,reading,input:element('textarea'),panel:{hidden:false},identityReady:true,disposed:false,localOnly:{checked:false}};
 const paint=runInNewContext('(function '+code+')',ctx);
 const show=(rows=[a,b,c],controls=[{label:'Reading help'}])=>paint({status:'Results',rows,controls});
 const get=label=>nodes(reading).find(x=>x.textContent===label);
 const compare=()=>nodes(reading).find(x=>x.tag==='details'&&x.children[0].textContent.startsWith('Compare exact'));
 const start=()=>{compare().open=true;get('Compare passages').onclick();};
 const select=(index,value)=>{const s=nodes(compare()).filter(e=>e.tag==='select')[index];s.value=String(value);s.onchange();};
 const marks=()=>nodes(compare()).filter(x=>x.tag==='mark').map(text);
 return {ctx,reading,show,get,compare,start,select,marks,paint,output:()=>text(compare())};
}
test('distinct counts use the selected quotes and highlights preserve all occurrences',()=>{
 const f=fixture();f.show();f.start();
 assert.match(f.output(),/Shared • 3 \| Only A • 1 \| Only B • 2/);
 assert.deepEqual(f.marks(),['Gold','Gold','1.25%','café','Gold','1.25%','café']);
 assert.doesNotMatch(f.output(),/Outside/);
 for(const quote of [a.quote,b.quote])assert.ok(nodes(f.compare()).some(x=>x.tag==='p'&&text(x)===quote));
});
test('case-sensitive unique terms keep hyphens and prevent substring matches',()=>{
 const f=fixture();f.show();f.start();
 f.get('Highlight only A').onclick();assert.deepEqual(f.marks(),['high-low']);
 f.get('Highlight only B').onclick();assert.deepEqual(f.marks(),['gold','higher']);
 f.get('Highlight shared').onclick();f.select(2,'1.25%');assert.deepEqual(f.marks(),['1.25%','1.25%']);
});
test('repeated matches navigate exact inclusive source ranges and wrap',()=>{
 const f=fixture();f.show();f.start();f.select(2,'Gold');
 const next=f.get('Next occurrence in A');
 for(const range of ['19–22','24–27','19–22']){
  next.onclick();assert.equal(f.ctx.document.activeElement.title,'Characters '+range);
 }
 f.get('Next occurrence in B').onclick();assert.equal(f.ctx.document.activeElement.title,'Characters 76–79');
});
test('choose a different result from the same file and navigate to its own quote',()=>{
 const f=fixture();f.show();f.start();f.select(1,2);assert.deepEqual(f.marks(),[]);
 f.start();assert.match(f.output(),/No terms in this group/);f.get('Open source B').onclick();
 assert.equal(f.ctx.document.activeElement.textContent,c.quote);
 const articles=nodes(f.reading).filter(el=>el.tag==='article');
 assert.deepEqual(articles.map(el=>el.children[2].open),[false,false,true]);
 f.select(1,0);f.start();assert.match(f.output(),/Choose two different/);
});
test('single, duplicate, mismatched and practice results cannot create a pair',()=>{
 const f=fixture();
 for(const rows of [[a],[a,a],[a,{...b,quoteOffset:0}],[a,{...b,excerpt:'missing'}]]){
  f.show(rows);assert.equal(f.compare(),undefined);
 }
 for(const controls of [[],[{label:'Reveal'}],[{label:'Stop quiz'}]]){
  f.show([a,b],controls);assert.equal(f.compare(),undefined);
 }
});
test('stale comparison and stale group buttons lose access',()=>{
 const f=fixture();f.show();f.start();const old=f.get('Open source B');
 f.get('Highlight only A').onclick();old.onclick();assert.equal(f.ctx.document.activeElement,null);
 const next=f.get('Next occurrence in A');f.show();next.onclick();assert.equal(f.ctx.document.activeElement,null);
 f.start();f.get('Clear comparison').onclick();assert.deepEqual(f.marks(),[]);
});
test('identity loss, hidden page, hidden panel and local-only mode block follow-ups',()=>{
 const f=fixture();f.show();f.start();
 for(const [obj,key,value] of [[f.ctx,'identityReady',false],[f.ctx.document,'hidden',true],[f.ctx.panel,'hidden',true],[f.ctx.localOnly,'checked',true],[f.ctx,'disposed',true]]){
  const before=obj[key];obj[key]=value;f.get('Open source A').onclick();assert.equal(f.ctx.document.activeElement,null);obj[key]=before;
 }
});
test('escape clears output and focuses the comparison summary',()=>{
 const f=fixture();f.show();f.start();
 f.compare().onkeydown({key:'Escape',preventDefault(){},stopPropagation(){}});
 assert.equal(f.compare().open,false);assert.equal(f.ctx.document.activeElement,f.compare().children[0]);assert.deepEqual(f.marks(),[]);
});
test('real reader comparison remains local and renders markup as literal text',async()=>{
 const f=fixture(),requests=[],writes=[];
 const reader=tasks.sourceReader({lookup:async req=>{requests.push(req);return {references:[
  {file:'One',offset:0,excerpt:'Gold <script> test.'},{file:'Two',offset:30,excerpt:'Gold stays here.'}]};},
  allowed:()=>true,storage:()=>({getItem:()=>null,setItem:(...args)=>writes.push(args)}),clock:()=>1000,paint:f.paint});
 assert.ok(reader.handle('search my notes for gold'));
 await new Promise(resolve=>setImmediate(resolve));f.start();
 assert.equal(nodes(f.compare()).some(el=>el.tag==='script'),false);assert.match(f.output(),/<script>/);
 assert.equal(requests.length,1);assert.deepEqual(writes,[]);
 reader.reset();assert.equal(f.reading.children.length,0);
});
