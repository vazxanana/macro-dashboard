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
 const show=(a='Same A',b='Same B')=>paint({status:'Results',rows:[excerpt('A',a),excerpt('B',b,101),excerpt('C','Other C',201)],controls:[{label:'Reading help'}]});
 const start=()=>{panel().open=true;get('Compare passages').onclick();};
 const selects=()=>nodes(panel()).filter(n=>n.tag==='select');
 const marks=()=>nodes(panel()).filter(n=>n.tag==='mark');
 return {ctx,document,show,start,panel,get,selects,marks};
}
test('signed percentages keep their source signs and distinguish positive and negative figures',()=>{
 const f=page();
 f.show('Down -1.25% and −2.5%','Up +1.25% and 2.5%');
 f.start();
 assert.deepEqual(f.marks().map(n=>n.textContent),['and','and']);
 f.get('Highlight only A').onclick();
 assert.deepEqual(f.marks().map(n=>n.textContent),['Down','-1.25%','−2.5%']);
 assert.equal(f.marks()[1].title,'Characters 11–16');
 f.get('Highlight only B').onclick();
 assert.deepEqual(f.marks().map(n=>n.textContent),['Up','+1.25%','2.5%']);
});
test('a leading decimal point stays attached to fractional percentages',()=>{
 const f=page();f.show('-.25% +.50% .125%','25% 50% 125%');
 f.start();
 assert.equal(f.marks().length,0);
 f.get('Highlight only A').onclick();
 assert.deepEqual(f.marks().map(n=>n.textContent),['-.25%','+.50%','.125%']);
});
test('a stale filter cannot recreate highlights or focus a detached view after source replacement',()=>{
 const f=page();f.show();f.start();
 const [,right,old]=f.selects();
 right.value='2';right.onchange();
 old.value='Same';old.onchange();
 assert.equal(f.document.activeElement,null);
 assert.equal(f.marks().length,0);
});
test('only the current comparison can handle Escape',()=>{
 const f=page();f.show();f.start();
 const stale=f.panel();f.show();f.start();
 stale.onkeydown({key:'Escape',preventDefault(){},stopPropagation(){}});
 assert.equal(f.document.activeElement,null);
 assert.equal(f.marks().length,2);
});
for(const key of ['disposed','identityReady','localOnly','hidden'])test('comparison keyboard events respect '+key,()=>{
 const f=page();f.show();f.start();
 if(key==='hidden')f.document.hidden=true;
 else if(key==='localOnly')f.ctx.localOnly.checked=true;
 else f.ctx[key]=key==='disposed';
 let blocked=false;
 f.panel().onkeydown({key:'Escape',preventDefault(){blocked=true;},stopPropagation(){}});
 assert.equal(f.document.activeElement,null);
 assert.equal(blocked,false);
});
test('quote highlighting preserves combining marks and punctuation offsets without normalization',()=>{
 const f=page();f.show('café cafe\u0301 high-low','cafe\u0301 high-low');
 f.start();
 assert.deepEqual(f.marks().map(n=>n.textContent),['cafe\u0301','high-low','cafe\u0301','high-low']);
 assert.equal(f.marks()[0].title,'Characters 11–15');
 assert.equal(f.marks()[2].title,'Characters 106–110');
});
