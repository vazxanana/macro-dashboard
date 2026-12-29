import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
const code=src.slice(src.indexOf('paint(data){'),src.indexOf('\n });\n localOnly.addEventListener'));
const submit=src.slice(src.indexOf('function typedLibraryFollowup('),src.indexOf('\n',src.indexOf('form.onsubmit=')));
const text=n=>typeof n==='string'?n:n.textContent+n.children.map(text).join('');
function page(quote,prefix=''){
 const document={hidden:false,activeElement:null};
 const nodes=n=>typeof n==='string'?[]:[n,...n.children.flatMap(nodes)];
 const element=(tag,cls,textContent='')=>({tag,textContent,children:[],value:'',
  append(...args){this.children.push(...args);},replaceChildren(...args){this.children=args;},
  contains(item){return nodes(this).includes(item);},querySelector(t){return nodes(this).find(n=>n.tag===t);},
  focus(){document.activeElement=this;},setAttribute(k,v){this[k]=v;}});
 const reading=element('section'),input=element('textarea'),form={},status={},sent=[];
 const ctx={document,reading,element,input,form,status,panel:{hidden:false},identityReady:true,disposed:false,localOnly:{checked:false},reader:null,pet:{},close:{},busy:false,live:null,ask:q=>sent.push(q)};
 const paint=runInNewContext(submit+'\n(function '+code+')',ctx);
 const show=(quote,prefix='',tail='')=>paint({status:'Results',rows:[{file:'Guide',offset:1,quoteOffset:prefix.length+1,quote,excerpt:prefix+quote+tail}],controls:[{label:'Reading help'}]});
 show(quote,prefix);
 const answer=()=>{
  const finder=reading.children.findIndex(n=>n.tag==='details'&&text(n.children[0]).startsWith('Find exact'));
  return text(reading.children[finder+1]);
 };
 const ask=q=>{input.value=q;form.onsubmit({preventDefault(){}});assert.deepEqual(sent,[]);return answer();};
 return {ask,show,ctx,get:t=>nodes(reading).find(n=>n.textContent===t)};
}

for(const line of ['Inspect (2 minutes) and verify (3 minutes).','Review 5 minutes (2 minutes).','Finish within the deadline (5 minutes).','Limit (5 minutes).','Repeat 3 times (2 minutes).','Wait 3 min. Repeat twice.','Wait 2 minutes. Then rest 8m.','Setup 1h. Wait 2 minutes.','Wait 5 min. Plus 10s.','Wait 5 min. Wait 3 minutes.']){
 test('ambiguous duration cannot supply a winning route — '+line,()=>{
  const f=page('1. '+line+'\n2. Wait 10 minutes.');
  const result=f.ask('compare routes to steps 1 and 2');
  assert.match(result,/No shortest route/);
  assert.doesNotMatch(result,/Shortest sequential route/);
  assert.doesNotMatch(f.ask('plan step 1 in 10 minutes'),/Fits the stated|Sequential total/);
 });
}
for(const tail of [' 30 minutes.',' per file.',' each.',' twice.',' to 3 hours.',' plus 45 minutes.',' at minimum.',' every day.']){
 test('quote ending partway through a time claim — '+tail,()=>{
  const f=page('');
  f.show('1. Wait 2 hours.\n2. Wait 1 hour ','',tail.trimStart()+' PRIVATE');
  const result=f.ask('compare routes to steps 1 and 2 in this quote');
  assert.match(result,/No shortest route/);
  assert.doesNotMatch(result,/PRIVATE|Shortest sequential route/);
  const a=f.ask('plan step 2 in 1 hour in this quote');
  assert.doesNotMatch(a,/Fits the stated|PRIVATE/);
 });
}
test('a range after an abbreviated unit still invalidates the partial quote',()=>{
 const f=page('');
 f.show('Step 1: Wait 5 min.','',' to 10 min.');
 const a=f.ask('plan step 1 in 8 minutes in this quote');
 assert.match(a,/Missing or ambiguous/);
 assert.doesNotMatch(a,/10 min|Fits the stated/);
});
test('visible excerpt resolves a split hour and minute duration',()=>{
 const f=page('');
 f.show('1. Wait 75 minutes.\n2. Wait 1 hour','',' 30 minutes.');
 assert.match(f.ask('compare routes to steps 1 and 2 in this quote'),/No shortest route/);
 const result=f.ask('compare routes to steps 1 and 2 in this excerpt');
 assert.match(result,/Shortest sequential route • 1 • 1h 15m/);
 assert.match(result,/Target 2 .*total 1h 30m/);
});
test('a range hidden by a quote can be timed with a labeled personal estimate',()=>{
 const f=page('');
 f.show('Step 1: Wait 5 minutes ','','to 10 minutes.');
 f.ask('plan step 1 in 8 minutes in this quote');
 const a=f.ask('step 1 takes 7 minutes');
 assert.match(a,/7m from your estimate/);
 assert.doesNotMatch(a,/10 minutes|5m from the cited/);
});
test('simple exact timings still support compact units and parenthesized durations',()=>{
 const f=page('1. Read (2m).\n2. Requires step 1. Wait 1m and 30s.');
 const a=f.ask('plan step 2 in 4 minutes');
 assert.match(a,/Sequential total • 3m 30s/);
 assert.match(a,/30s remaining/);
});
