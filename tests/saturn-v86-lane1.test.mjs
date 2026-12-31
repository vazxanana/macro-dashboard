import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
const code=src.slice(src.indexOf('paint(data){'),src.indexOf('\n });\n localOnly.addEventListener'));
const source=(file,quote,offset)=>({file,quote,offset,quoteOffset:offset+5,excerpt:'Gold '+quote});
const rows=[source('A','Gold 1.25.',10),source('B','Gold 2.50.',45),source('C','Gold 3.75.',91)];
const nodes=e=>typeof e==='string'?[]:[e,...e.children.flatMap(nodes)];
const text=e=>typeof e==='string'?e:e.textContent+e.children.map(text).join('');
function fixture(){
 const document={hidden:false,activeElement:null};
 const element=(tag,cls,textContent='')=>({tag,textContent,children:[],value:'',append(...a){this.children.push(...a);},
  replaceChildren(...a){this.children=a;},focus(){document.activeElement=this;},contains(e){return nodes(this).includes(e);},
  querySelector(t){return nodes(this).find(e=>e.tag===t);},setAttribute(k,v){this[k]=v;}});
 const reading=element('section'),counts={scans:0,tokenized:0,linear:0};
 const ctx={document,element,reading,input:element('textarea'),panel:{hidden:false},identityReady:true,disposed:false,localOnly:{checked:false},counts};
 // Count the renderer's native operations in an isolated realm, without changing production code.
 const paint=runInNewContext([
  'const index=String.prototype.indexOf, all=String.prototype.matchAll, find=Array.prototype.findIndex;',
  'String.prototype.indexOf=function(...args){counts.scans++;return index.apply(this,args)};',
  'String.prototype.matchAll=function(...args){counts.tokenized++;return all.apply(this,args)};',
  'Array.prototype.findIndex=function(...args){counts.linear++;return find.apply(this,args)};',
  '(function '+code+')'
 ].join('\n'),ctx);
 const show=(items=rows)=>paint({status:'Results',rows:items,controls:[{label:'Reading help'}]});
 const get=label=>nodes(reading).find(x=>x.textContent===label);
 const details=prefix=>nodes(reading).find(x=>x.tag==='details'&&x.children[0].textContent.startsWith(prefix));
 const finder=()=>details('Find exact'),compare=()=>details('Compare exact');
 const term=()=>nodes(reading).find(x=>x.tag==='input');
 const click=label=>get(label).onclick();
 const search=value=>{finder().open=true;term().value=value;term().oninput();click('Find wording');};
 const key=(name,shiftKey=false)=>term().onkeydown({key:name,shiftKey,preventDefault(){},stopPropagation(){}});
 show();
 return {counts,ctx,show,paint,finder,compare,search,click,key,term,get,output:()=>text(finder())};
}
test('20 repeated hits require zero further excerpt scans and restore the active location',()=>{
 const f=fixture();f.search('Gold');assert.equal(f.counts.scans,9);
 f.click('Next match');f.search('1.25');const before=f.counts.scans;
 for(let i=0;i<20;i++){f.search('Gold');assert.match(f.output(),/Match 2 of 6/);}
 assert.equal(f.counts.scans,before);
});
test('misses are cached exactly and distinct capitalization remains distinct',()=>{
 const f=fixture();f.search('gold');assert.equal(f.counts.scans,3);
 for(let i=0;i<20;i++)f.search('gold');
 assert.equal(f.counts.scans,3);assert.match(f.output(),/No exact match/);
 f.search('Gold');assert.match(f.output(),/Match 1 of 6/);
});
test('six-entry limit evicts least recently used phrasing',()=>{
 const f=fixture();for(const t of ['a','b','c','d','e','f','a','g'])f.search(t);
 const before=f.counts.scans;
 f.search('a');assert.equal(f.counts.scans,before);
 f.search('b');assert.equal(f.counts.scans,before+3);
});
test('quote-only filter preserves separate positions and avoids rescanning',()=>{
 const f=fixture();f.search('Gold');f.click('Next file');f.click('Quoted matches only');
 assert.match(f.output(),/Match 1 of 3.*Inside the quoted passage/);
 f.click('Previous file');assert.match(f.output(),/C • result 3/);
 f.click('All matches');assert.match(f.output(),/Match 3 of 6.*B • result 2/);
 f.click('Quoted matches only');assert.match(f.output(),/C • result 3/);
 assert.equal(f.counts.scans,9);
});
test('context-only phrases can return from an empty quote filter',()=>{
 const f=fixture();f.search('Gold Gold');f.click('Quoted matches only');
 assert.match(f.output(),/No matches entirely inside/);
 f.click('All matches');assert.match(f.output(),/Match 1 of 3/);
});
test('forward and reverse file jumps avoid linear hit searches',()=>{
 const f=fixture();f.search('Gold');
 for(let i=0;i<40;i++){f.click('Previous file');f.click('Next file');}
 assert.equal(f.counts.linear,0);assert.equal(f.counts.scans,9);
 assert.match(f.output(),/A • result 1/);
});
test('Enter and Shift+Enter cycle without a new search and Escape resets private state',()=>{
 const f=fixture();f.search('Gold');
 f.key('Enter',true);assert.match(f.output(),/Match 6 of 6/);
 f.key('Enter');assert.match(f.output(),/Match 1 of 6/);
 assert.equal(f.counts.scans,9);
 f.key('Escape');assert.equal(f.term().value,'');f.search('Gold');assert.equal(f.counts.scans,18);
});
test('clear, collapse and repaint invalidate cached phrasing and old navigation',()=>{
 const f=fixture();f.search('Gold');const stale=f.get('Next match');
 f.click('Clear searches');assert.equal(f.term().value,'');
 f.search('Gold');assert.equal(f.counts.scans,18);
 f.finder().open=false;f.finder().ontoggle();f.search('Gold');assert.equal(f.counts.scans,27);
 f.show([source('New','Gold 5.',300)]);f.search('Gold');stale.onclick();
 assert.match(f.output(),/Match 1 of 2.*New • result 1/);assert.equal(f.counts.scans,30);
 f.paint(null);stale.onclick();assert.equal(f.finder(),undefined);
});
test('comparison indexes only newly selected quotes until cleared or closed',()=>{
 const f=fixture();f.compare().open=true;assert.equal(f.counts.tokenized,0);
 for(let i=0;i<20;i++)f.click('Compare passages');
 assert.equal(f.counts.tokenized,2);
 const second=nodes(f.compare()).filter(x=>x.tag==='select')[1];second.value='2';second.onchange();
 f.click('Compare passages');assert.equal(f.counts.tokenized,3);
 assert.match(text(f.compare()),/3\.75/);
 f.click('Clear comparison');f.click('Compare passages');assert.equal(f.counts.tokenized,5);
 f.compare().open=false;f.compare().ontoggle();f.compare().open=true;f.click('Compare passages');assert.equal(f.counts.tokenized,7);
});
test('repeat comparison retains the chosen group without rebuilding the rendered controls',()=>{
 const f=fixture();f.compare().open=true;f.click('Compare passages');f.click('Highlight only A');
 const control=f.get('Next occurrence in A');
 assert.ok(control);
 for(let i=0;i<20;i++)f.click('Compare passages');
 assert.equal(f.get('Next occurrence in A'),control);
 assert.equal(f.get('Next occurrence in B'),undefined);
});
