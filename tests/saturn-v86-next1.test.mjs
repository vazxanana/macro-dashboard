import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
const code=src.slice(src.indexOf('paint(data){'),src.indexOf('\n });\n localOnly.addEventListener'));
const source=(quote,prefix='',offset=101,file='A')=>({file,quote,offset,quoteOffset:offset+prefix.length,excerpt:prefix+quote});
const nodes=e=>typeof e==='string'?[]:[e,...e.children.flatMap(nodes)];
const text=e=>typeof e==='string'?e:e.textContent+e.children.map(text).join('');
function fixture(...rows){
 const document={hidden:false,activeElement:null};
 const element=(tag,cls,textContent='')=>({tag,textContent,children:[],value:'',append(...a){this.children.push(...a);},
  replaceChildren(...a){this.children=a;},focus(){document.activeElement=this;},contains(e){return nodes(this).includes(e);},
  querySelector(t){return nodes(this).find(e=>e.tag===t);},setAttribute(k,v){this[k]=v;}});
 const reading=element('section'),ctx={document,element,reading,input:element('textarea'),panel:{hidden:false},identityReady:true,disposed:false,localOnly:{checked:false}};
 const paint=runInNewContext('(function '+code+')',ctx);
 const show=items=>paint({status:'Results',rows:items,controls:[{label:'Reading help'}]});
 const get=label=>nodes(reading).find(x=>x.textContent===label);
 const finder=()=>nodes(reading).find(x=>x.tag==='details'&&x.children[0].textContent.startsWith('Find exact'));
 const term=()=>nodes(reading).find(x=>x.tag==='input');
 const click=label=>get(label).onclick();
 const search=value=>{finder().open=true;term().value=value;term().oninput();click('Find wording');};
 const enable=()=>{finder().open=true;click('Speech-friendly matching');};
 show(rows);
 return {ctx,show,paint,finder,search,click,get,enable,output:()=>text(finder()),mark:()=>nodes(finder()).find(x=>x.tag==='mark')?.textContent};
}
test('exact is the default and switching modes reruns the current phrase',()=>{
 const f=fixture(source('Gold,\n   TREND.'));
 f.search('gold trend');assert.match(f.output(),/No exact match/);
 f.enable();assert.equal(f.mark(),'Gold,\n   TREND');assert.match(f.output(),/characters 101–114/);
 f.click('Switch to exact matching');assert.match(f.output(),/No exact match/);
 f.search(',');assert.equal(f.mark(),',');
});
test('spoken study names and periods resolve to the original source length',()=>{
 const f=fixture(source('EMA 20 and R.S.I. 14.'));
 f.enable();f.search('e m a twenty');assert.equal(f.mark(),'EMA 20');assert.match(f.output(),/101–106/);
 f.search('rsi fourteen');assert.equal(f.mark(),'R.S.I. 14');assert.match(f.output(),/112–120/);
});
test('digit input highlights original spoken compound numbers and preserves punctuation',()=>{
 const f=fixture(source('SMA fifty-five — high/low.'));
 f.enable();f.search('s m a 55 high low');assert.equal(f.mark(),'SMA fifty-five — high/low');
});
test('signed decimals and percentages remain distinct and use source spans',()=>{
 const f=fixture(source('−1.25% +1.25% 1.25% 1.25 .25%'));
 f.enable();
 for(const [phrase,expected] of [['minus one point two five percent','−1.25%'],['plus 1.25 percent','+1.25%'],['1.25%','1.25%'],['1.25','1.25']]){
  f.search(phrase);assert.equal(f.mark(),expected);assert.match(f.output(),/Match 1 of 1/);
 }
 f.search('25 percent');assert.equal(f.mark(),undefined);
});
test('Unicode case, apostrophes and combining accents keep original UTF-16 offsets',()=>{
 const visible='Cafe\u0301’s — GOLD';
 const f=fixture(source(visible,'📈 ',50));f.enable();f.search("CAFÉ's gold");
 assert.equal(f.mark(),visible);assert.ok(f.output().includes('53–'+(52+visible.length)));
});
test('whole tokens and input order prevent substrings and punctuation-only matches',()=>{
 const f=fixture(source('Golden price trend'));f.enable();
 for(const phrase of ['gold','trend price','!!!','price gold']){f.search(phrase);assert.equal(f.mark(),undefined);}
 f.search('!!!');assert.match(f.output(),/word or number/);
});
test('quote-only filtering checks original endpoints, including a long punctuation gap',()=>{
 const f=fixture(source('trend. Gold-trend','Gold,   '));f.enable();f.search('gold trend');
 assert.match(f.output(),/Match 1 of 2.*Crosses the quote boundary/);
 f.click('Quoted matches only');assert.equal(f.mark(),'Gold-trend');assert.match(f.output(),/Match 1 of 1.*Inside the quoted/);
});
test('equivalent normalized queries share position while exact search stays independent',()=>{
 const f=fixture(source('GOLD-price'),source('Gold price','',201,'B'));
 f.enable();f.search('gold price');f.click('Next file');f.search('GOLD...PRICE');
 assert.match(f.output(),/Match 2 of 2.*B • result 2/);assert.equal(f.mark(),'Gold price');
 f.click('Switch to exact matching');f.search('gold price');assert.match(f.output(),/No exact match/);
});
test('replaced results, clear and page-only mode cannot reuse normalized matches',()=>{
 const f=fixture(source('GOLD'));f.enable();f.search('gold');
 const stale=f.get('Switch to exact matching');
 f.click('Clear searches');f.search('gold');assert.equal(f.mark(),undefined);
 f.ctx.localOnly.checked=true;f.enable();assert.equal(f.mark(),undefined);
 f.ctx.localOnly.checked=false;f.show([source('SILVER')]);stale.onclick();f.enable();f.search('gold');
 assert.equal(f.mark(),undefined);f.search('silver');assert.equal(f.mark(),'SILVER');
});
