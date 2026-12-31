import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
const code=src.slice(src.indexOf('paint(data){'),src.indexOf('\n });\n localOnly.addEventListener'));
function excerpt(file,quote,offset=1){
 return {file,quote,offset,quoteOffset:offset+5,excerpt:'lead '+quote+' tail'};
}
function page(){
 const document={hidden:false,activeElement:null};
 const nodes=n=>typeof n==='string'?[]:[n,...n.children.flatMap(nodes)];
 const element=(tag,cls,textContent='')=>({tag,textContent,children:[],value:'',
  append(...args){this.children.push(...args);},replaceChildren(...args){this.children=args;},
  contains(item){return nodes(this).includes(item);},querySelector(t){return nodes(this).find(n=>n.tag===t);},
  focus(){document.activeElement=this;},setAttribute(k,v){this[k]=v;}});
 const reading=element('section'),ctx={document,reading,element,input:element('textarea'),panel:{hidden:false},identityReady:true,disposed:false,localOnly:{checked:false}};
 const paint=runInNewContext('(function '+code+')',ctx);
 const panel=()=>nodes(reading).find(n=>n.tag==='details'&&n.children[0].textContent.startsWith('Compare exact'));
 const get=t=>nodes(reading).find(n=>n.textContent===t);
 const display=rows=>paint({status:'Results',rows,controls:[{label:'Reading help'}]});
 const show=(a='Same A',b='Same B')=>paint({status:'Results',rows:[excerpt('A',a),excerpt('B',b,101),excerpt('C','Other C',201)],controls:[{label:'Reading help'}]});
 const start=()=>{panel().open=true;get('Compare passages').onclick();};
 const selects=()=>nodes(panel()).filter(n=>n.tag==='select');
 const marks=()=>nodes(panel()).filter(n=>n.tag==='mark');
 return {display,ctx,document,show,start,panel,get,selects,marks};
}
function compare(a,b){
 const f=page();
 f.display([a,b]);
 f.start();
 f.get('Compare figures').onclick();
 return f;
}
const row=(quote,lead='lead ',tail=' tail')=>({file:'A',quote,offset:1,quoteOffset:lead.length+1,excerpt:lead+quote+tail});
const figures=(f,mode='repeat')=>{
 f.ctx.reading.followup({action:'figures',mode});
 return f.marks().map(n=>n.textContent);
};
for(const [q,lead,tail] of [
 ['25% drop','Loss −',''],['25% drop','Loss 1.',''],['25% drop','Loss 1,',''],
 [' 25% drop','Loss −',''],['Return 12','', '5% each'],['Price 12','','.5 USD'],
 ['Price 12.','','5 USD'],['Price 12 ','','bps'],['Price 12','','%'],['Count 12','','kg']
]){
 test('partial number cannot be paired across quote boundary '+lead+'['+q+']'+tail,()=>{
  const f=compare(row(q,lead,tail),excerpt('B',q));
  assert.deepEqual(figures(f),[]);
  assert.deepEqual(figures(f,'differ'),[]);
  assert.equal(figures(f,'other').length,2);
 });
}
for(const q of ['Rate +-12%','Count 1,2,3','Version 1.2.3','Rate −−12%','Price 1,23.45.6']){
 test('ambiguous number remains unpaired — '+q,()=>{
  const f=compare(row(q),excerpt('B',q));
  assert.deepEqual(figures(f),[]);
  assert.ok(figures(f,'other').length>=2);
 });
}
test('exact mixed separators and signed currencies preserve written precision',()=>{
 const q='Total +$1,234,567.80; Cost €−1.234,56; Return −.25%.';
 const f=compare(row(q),excerpt('B',q));
 assert.deepEqual(figures(f),['+$1,234,567.80','+$1,234,567.80','€−1.234,56','€−1.234,56','−.25%','−.25%']);
});
test('nonselected sources and context cannot contribute figures or private text',()=>{
 const f=page();f.show('Loss 22%','Loss 23%');f.start();
 f.get('Compare figures').onclick();
 const old=f.get('Compare figures');
 f.show('Other 2%','Other 2%');f.start();
 old.onclick();
 assert.deepEqual(figures(f),['2%','2%']);
});
test('withdrawn access blocks both direct and typed figure inspection',()=>{
 const f=page();f.show('Loss 22%','Loss 23%');f.start();
 const old=f.get('Compare figures');
 f.ctx.identityReady=false;
 old.onclick();
 assert.match(f.ctx.reading.followup({action:'figures',mode:'differ'}),/fresh/);
 assert.equal(f.marks().some(n=>n.textContent==='22%'),false);
});
