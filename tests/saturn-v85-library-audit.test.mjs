import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
const code=src.slice(src.indexOf('paint(data){'),src.indexOf('\n });\n localOnly.addEventListener'));
const nodes=e=>typeof e==='string'?[]:[e,...e.children.flatMap(nodes)];
const text=e=>typeof e==='string'?e:e.textContent+e.children.map(text).join('');
const row=(file,offset=1)=>({file,offset,quoteOffset:offset,excerpt:'Gold price.',quote:'Gold'});
function fixture(){
  const document={hidden:false,activeElement:null};
  const element=(tag,cls,textContent='')=>({tag,textContent,children:[],append(...items){this.children.push(...items);},
    replaceChildren(...items){this.children=items;},contains(n){return nodes(this).includes(n);},
    focus(){document.activeElement=this;},setAttribute(k,v){this[k]=v;}});
  const reading=element('section'),ctx={document,element,reading,panel:{hidden:false},localOnly:{checked:false},identityReady:true,disposed:false};
  const paint=runInNewContext('(function '+code+')',ctx);
  const show=(rows,controls=[])=>paint({status:'Results',rows,controls:[{label:'Reading help'},...controls]});
  const get=label=>nodes(reading).find(x=>x.textContent===label);
  const articles=()=>nodes(reading).filter(x=>x.tag==='article');
  const finder=()=>nodes(reading).find(e=>e.tag==='details'&&e.children[0]?.textContent==='Find exact wording in these excerpts');
  const term=()=>nodes(reading).find(e=>e.tag==='input');
  function search(){
    finder().open=true;term().value='Gold';term().oninput();get('Find wording').onclick();
  }
  const key=(key,target)=>({key,target,preventDefault(){},stopPropagation(){}});
  return {ctx,reading,show,get,articles,term,search,key,output:()=>text(finder())};
}
test('next file visits each file once even when distinct excerpts are interleaved',()=>{
  const f=fixture();f.show([row('A'),row('B'),row('A',51),row('C')]);f.search();
  for(const name of ['B','C','A']){
    f.get('Next file').onclick();
    assert.ok(f.output().includes(name+' • result'),f.output());
  }
});
test('same file and absolute hit prefers its actual quote over an overlapping context',()=>{
  const f=fixture();f.show([{...row('A'),excerpt:'Note Gold price.',quote:'Note'},row('A',6)]);f.search();
  assert.match(f.output(),/Match 1 of 1.*result 2.*6–9Inside/);
  f.get('Open matching excerpt').onclick();
  assert.equal(f.ctx.document.activeElement,f.articles()[1].children[2].children[0]);
});
test('query changed without input notification cannot locate the previous source',()=>{
  const f=fixture();f.show([row('A'),row('B')]);f.search();
  f.term().value='other';f.get('Open matching excerpt').onclick();
  assert.equal(f.ctx.document.activeElement,null);
});
for(const lock of ['localOnly','hidden','identity','disposed','panel']){
  test('private navigation is disabled across all controls during '+lock,()=>{
    const f=fixture();f.show([row('A'),row('B')]);f.search();
    const {ctx}=f;
    if(lock==='localOnly')ctx.localOnly.checked=true;
    if(lock==='hidden')ctx.document.hidden=true;
    if(lock==='identity')ctx.identityReady=false;
    if(lock==='disposed')ctx.disposed=true;
    if(lock==='panel')ctx.panel.hidden=true;
    f.get('Open matching excerpt').onclick();
    f.get('Locate passage').onclick();
    f.get('Expand all contexts').onclick();
    f.reading.onkeydown(f.key('PageDown',f.articles()[0]));
    assert.equal(ctx.document.activeElement,null);
    assert.ok(f.articles().every(a=>!a.children[2].open));
  });
}
test('stale keyboard handler cannot advance a replaced private reading',()=>{
  const f=fixture();let calls=0;
  f.show([row('A')],[{label:'Next passage',run:()=>calls++}]);
  const previous=f.reading.onkeydown,article=f.articles()[0];
  f.show([row('B')]);
  previous(f.key('PageDown',article));
  assert.equal(calls,0);
});
