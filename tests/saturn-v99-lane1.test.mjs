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
test('direct pair question cites each exact statement at its own coordinates',()=>{
 const f=pair('🚦 Go. Gate is open.','Gate is open.');
 assert.match(result(f),/Apparent agreement in wording • 1/);
 assert.match(result(f),/A.pdf • result 1 • characters 22–34Gate is open\./);
 assert.match(result(f),/B.pdf • result 2 • characters 105–117Gate is open\./);
 assert.doesNotMatch(result(f),/Private 999/);assert.deepEqual(f.sent,[]);
});
test('explicit negation stays distinct from agreement even within a mixed pair',()=>{
 const f=pair('Gate is open. Door is locked.','Gate is not open. Door is locked.');
 assert.match(result(f),/Potential disagreement .*? • 1/);assert.match(result(f),/Apparent agreement in wording • 1/);
 f.ask('where do they disagree?');assert.match(result(f),/Gate is not open/);assert.doesNotMatch(result(f),/Door is locked/);
 f.ask('where do they agree?');assert.match(result(f),/Door is locked/);assert.doesNotMatch(result(f),/Gate is not open/);
});
test('topic restricts supporting sentences to whole words and both quotes',()=>{
 const f=pair('Enable alerts. Open gates.','Disable alerts. Close gates.','Do sources one and two agree about "alerts"?');
 assert.match(result(f),/Potential disagreement .*? • 1/);assert.doesNotMatch(result(f),/gates/);
 f.ask('where do they disagree?');assert.match(result(f),/Disable alerts/);assert.doesNotMatch(result(f),/Close gates/);
 f.ask('What do both sources say about gates?');assert.match(result(f),/Close gates/);assert.doesNotMatch(result(f),/alerts\./);
 f.ask('what do both quotes say about gate?');assert.match(result(f),/No matching text in quote A.*No matching text in quote B/);
});
test('equivalent switch instructions match without executing them',()=>{
 const f=pair('Turn on alerts.','Enable alerts.');
 assert.match(result(f),/Apparent agreement in wording • 1/);assert.match(result(f),/No instructions were run/);
 assert.deepEqual(f.sent,[]);
});
test('different actors and objects remain unpaired even with opposite verbs',()=>{
 const f=pair('Ann must lock gate. Enable light.','Ben must unlock gate. Disable lights.');
 assert.match(result(f),/Potential disagreement .*? • 0/);assert.match(result(f),/Unpaired in A • 2/);assert.match(result(f),/Unpaired in B • 2/);
});
test('qualifiers and exceptions force review with both conditions intact',()=>{
 const f=pair('If cold, close gate.','Open gate unless dark.');
 assert.match(result(f),/Potential disagreement .*? • 0/);
 assert.match(result(f),/Review scope .*? • 1.*If cold, close gate\..*Open gate unless dark\./);
});
test('a missing topic on one side is not contradiction and numeric differences remain separate',()=>{
 const f=pair('Risk 5%. Open gate.','Risk 9%.','What do sources 1 and 2 say about gate?');
 assert.match(result(f),/No matching text in quote B/);assert.match(result(f),/Missing support is not disagreement/);
 f.ask('do these quotes agree?');assert.match(result(f),/Potential disagreement .*? • 0/);
 f.ask('which figures differ?');assert.match(result(f),/matching wording • 1/);
});
test('clipped and hidden negation disqualify fragments without leaking private context',()=>{
 const f=fixture();f.show([{...source('A','Open gate.',10),excerpt:'PRIVATE Do not Open gate.',quoteOffset:25},
 {...source('B','Close gate.',40),clipped:true}]);f.ask('do sources 1 and 2 agree?');
 assert.match(result(f),/Review scope .*? • 1/);assert.doesNotMatch(result(f),/PRIVATE|Do not Open/);
});
test('same file warns against counting two quotes as independent evidence',()=>{
 const f=fixture();f.show([source('Guide','Open gate.',1),source('Guide','Open gate.',90)]);
 f.ask('do passages 1 and 2 agree?');assert.match(result(f),/share a file name/);
});
test('reversed sources retain navigation and invalid selections clear previous evidence',()=>{
 const f=pair('Open gate.','Close gate.','do quotes 2 and 1 conflict?');assert.match(result(f),/A • B.pdf/);
 assert.match(f.ask('open source a'),/opened/);assert.match(f.ask('do quotes 1 and 1 agree?'),/different verified/);
 assert.doesNotMatch(result(f),/Close gate\./);
});
test('clear, expiry and closed results never forward a source question to chat',()=>{
 const f=pair('Open gate.','Close gate.');f.get('Clear comparison').onclick();
 assert.match(f.ask('do both sources agree?'),/Compare two/);f.expire();
 assert.match(f.ask('do sources one and two agree?'),/fresh/);f.paint(null);
 assert.match(f.ask('do both sources agree about private text?'),/Open private/);assert.deepEqual(f.sent,[]);
});
test('questions, vague claims and pronouns are not treated as established facts',()=>{
 const f=pair('It is safe. Open gate?','It is not safe. Close gate.');
 assert.match(result(f),/Potential disagreement .*? • 0/);
 const g=fixture();g.ask('do they agree?');assert.deepEqual(g.sent,['do they agree?']);
});
