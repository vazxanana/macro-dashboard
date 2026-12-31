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

const compare='compare steps 1 and 2 in this quote';
for(const [a,b] of [['5 pips','5 points'],['5 candles','5 ticks'],['USD 50','EUR 50'],['20 grams','20 ounces'],['5 lots','5 shares'],['15 minutes','15 hours']]){
 test('different units stay distinct for '+a+' and '+b,()=>{
  const f=page('Step 1: Use '+a+'.\nStep 2: Use '+b+'.');
  const answer=f.ask(compare);
  assert.match(answer,/Shared written figures • none/);
  assert.ok(answer.includes('Only step 1 written figures • '+a),answer);
  assert.ok(answer.includes('Only step 2 written figures • '+b),answer);
 });
}
for(const [a,b] of [
 ['If ready,\nproceed.','If ready,\nstop.'],
 ['Do not proceed\nunless ready.','Proceed\nunless ready.'],
 ['Proceed only if price is above 4.5%.','Proceed only if price is below 4.5%.']
]){
 test('full conditional wording prevents misleading matches for '+a.replace(/\n/g,' '),()=>{
  const f=page('Step 1: '+a+'\nStep 2: '+b);
  const answer=f.ask(compare);
  assert.match(answer,/Shared clauses with condition words • none/);
  assert.ok(answer.includes('Only step 1 clauses with condition words • '+a),answer);
  assert.ok(answer.includes('Only step 2 clauses with condition words • '+b),answer);
 });
}
for(const unit of [' days',' pips',' shares']){
 test('quoted amount cut before'+unit+' cannot become a bare repeated figure',()=>{
  const f=page('');
  f.show('Step 1: Read 5.\nStep 2: Read 5','',unit+' PRIVATE');
  const answer=f.ask(compare);
  assert.match(answer,/Shared written figures • none/);
  assert.doesNotMatch(answer,/PRIVATE/);
 });
}
test('exact offsets include signs, internal newlines and the final character, excluding surrounding text',()=>{
 const first='Step 1: If ready,\r\nwait −2.50%.',second='Step 2: Unless ready, pause.';
 const prefix='Outside 123. ';
 const f=page(first+'\r\n'+second,prefix);
 const answer=f.ask(compare),start=prefix.length+1,secondStart=start+first.length+2;
 assert.ok(answer.includes('A • step 1 • characters '+start+'–'+(start+first.length-1)+first));
 assert.ok(answer.includes('B • step 2 • characters '+secondStart+'–'+(secondStart+second.length-1)+second));
 assert.doesNotMatch(answer,/Outside|123/);
});
