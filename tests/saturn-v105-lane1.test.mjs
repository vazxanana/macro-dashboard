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
const find='Find "Gold" in these excerpts';
const answer=f=>text(f.ctx.reading.children[f.ctx.reading.children.indexOf(f.finder())+1]);
const quote='Step 1: Start.\r\nStep 2: Check 1.25%.\r\nStep 3: End.';
function one(q=quote){
 const f=fixture();f.show([source('Guide.pdf',q,10)]);return f;
}
const both='Step 2: Review files.\r\nStep 4: Send report.\r\nStep 7: Close window.';
const click=(f,label)=>f.get(label).onclick();
const open=()=>{const f=one(both);click(f,'Open quoted checklist');return f;};
const pick=f=>nodes(f.ctx.reading).find(n=>n.tag==='select'&&text(n).includes('Step 2 •'));
test('article opens only the selected quote with exact offsets and inert wording',()=>{
 const f=fixture();f.show([source('First',quote,1),source('Second',both,100)]);
 nodes(f.ctx.reading).filter(n=>n.textContent==='Open quoted checklist')[1].onclick();
 const line=both.split('\r\n')[0];assert.ok(answer(f).includes('Step 2 • characters 105–'+(104+line.length)+line));
 assert.match(answer(f),/Second • displayed result 2/);assert.doesNotMatch(answer(f),/Send report|Start\./);
});
test('typed build stays inside quote after wider excerpt inspection',()=>{
 const f=fixture(),prefix='Step 1: SECRET.\n';f.show([{...source('G',both,1),excerpt:prefix+both,quoteOffset:1+prefix.length}]);
 f.ask('list steps in this excerpt');f.ask('build a checklist from this quote');
 assert.match(answer(f),/entry 1 of 3/);assert.doesNotMatch(answer(f),/SECRET/);assert.deepEqual(f.sent,[]);
});
test('next and previous traverse only printed numbers without filling gaps',()=>{
 const f=open();assert.equal(f.get('Previous quoted step'),undefined);click(f,'Next quoted step');
 assert.match(answer(f),/Numbering has gaps.*Step 4 • characters.*Send report/);click(f,'Previous quoted step');assert.equal(pick(f).value,'2');
});
test('jump selects the numbered item and reports its position',()=>{
 const f=open(),p=pick(f);p.value='7';p.onchange();assert.match(answer(f),/entry 3 of 3.*Close window/);assert.equal(f.get('Next quoted step'),undefined);
});
test('manual completion advances without running quoted actions',()=>{
 const f=open();f.ctx.reader={handle(){throw Error('execution')}};click(f,'Mark step 2 done');click(f,'Mark step 4 done');
 assert.match(answer(f),/2 marked done.*entry 3 of 3/);assert.deepEqual(f.sent,[]);
});
test('next unfinished wraps around past marks and skips',()=>{
 const f=open();click(f,'Next quoted step');click(f,'Skip step 4');assert.equal(pick(f).value,'7');click(f,'Next unfinished');assert.equal(pick(f).value,'2');
 assert.match(answer(f),/0 marked done • 1 skipped • 2 unfinished/);
});
test('undo refocuses the changed step and reopens its controls',()=>{
 const f=open();click(f,'Mark step 2 done');click(f,'Skip step 4');click(f,'Undo last mark');
 assert.match(answer(f),/Undid your last visible mark on step 4.*1 marked done • 0 skipped/);assert.ok(f.get('Mark step 4 done'));
});
test('typed and button marks use the same history in both directions',()=>{
 const f=open();f.ask('mark step 4 done');assert.ok(f.get('Reopen step 4'));click(f,'Undo last mark');
 click(f,'Mark step 4 done');f.ask('undo checklist change');assert.ok(f.get('Mark step 4 done'));assert.deepEqual(f.sent,[]);
});
test('pause retains the exact position and typed resume restores it',()=>{
 const f=open();click(f,'Next quoted step');click(f,'Pause checklist');assert.match(answer(f),/Paused at step 4/);assert.doesNotMatch(answer(f),/Send report/);
 f.ask('resume my checklist');assert.equal(pick(f).value,'4');assert.match(answer(f),/Send report/);
});
test('separate source bookmarks survive switching within the same result set',()=>{
 const f=fixture();f.show([source('X',both,20),source('Y',both,50)]);
 const buttons=nodes(f.ctx.reading).filter(n=>n.textContent==='Open quoted checklist');
 buttons[0].onclick();click(f,'Mark step 2 done');buttons[1].onclick();assert.match(answer(f),/0 marked done.*entry 1 of 3/);
 buttons[0].onclick();assert.match(answer(f),/1 marked done.*entry 2 of 3/);
});
test('skipped work remains distinct from a fully completed quote',()=>{
 const f=open();click(f,'Mark step 2 done');click(f,'Mark step 4 done');click(f,'Skip step 7');
 assert.match(answer(f),/Skipped entries remain/);click(f,'Reopen step 7');click(f,'Mark step 7 done');
 assert.match(answer(f),/All visible steps marked done/);assert.equal(f.get('Next unfinished'),undefined);
});
test('repeated or incomplete steps and hidden qualifiers do not create controls',()=>{
 for(const row of [source('G','1. Start.\n1. Again.',10),source('G','Step 1: \nStep 2: End.',10),
 {...source('G',both.slice(0,-1),10),excerpt:'Gold '+both.slice(0,-1)+' with PRIVATE context.'},{...source('G',both,10),clipped:true},{...source('G',both,10),excerpt:'Gold '+both+' Unless PRIVATE.'}]){
  const f=fixture();f.show([row]);f.ask('open checklist');assert.equal(f.get('Pause checklist'),undefined);assert.doesNotMatch(answer(f),/PRIVATE/);
 }
});
test('detached, expired and non-reading surfaces cannot change progress',()=>{
 const f=open(),old=f.get('Mark step 2 done');click(f,'Next quoted step');old.onclick();assert.match(answer(f),/0 marked done/);
 f.expire();click(f,'Mark step 4 done');assert.match(answer(f),/Open fresh/);f.show([source('G',both,1)],[]);assert.equal(f.get('Open quoted checklist'),undefined);
});
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const chrome=[process.env.CHROME_BIN,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium'].find(p=>p&&existsSync(p));
test('browser marks, pauses, resumes and opens the cited quote',{skip:!chrome},()=>{
 const dir=mkdtempSync(join(tmpdir(),'saturn-rule-'));
 try{
 const page=join(dir,'rule.html');
 writeFileSync(page,'<!doctype html><meta charset=utf-8><script>window.onerror=m=>document.title=m;</script><body><script>'+
 "const element=(tag,cls='',value='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=value;return e};"+
 "const reading=element('section'),form=element('form'),input=element('textarea'),status=element('span'),localOnly={checked:false},panel={hidden:false},identityReady=true,disposed=false,reader=null,pet={},close={},busy=false,live=null,ask=()=>{throw Error('forwarded')};form.append(input);document.body.append(form,reading);"+
 submit+'\nconst paint=function '+code+';\npaint('+JSON.stringify({status:'Results',rows:[source('Guide.pdf',both,10)],controls:[{label:'Reading help'}]})+');'+
 "const click=label=>[...reading.querySelectorAll('button')].find(b=>b.textContent===label).click();click('Open quoted checklist');click('Mark step 2 done');click('Pause checklist');click('Resume checklist');click('Go to cited quote');if(reading.textContent.includes('1 marked done')&&reading.textContent.includes('entry 2 of 3')&&document.activeElement.tagName==='MARK')document.title='passed';</script>");
 const html=execFileSync(chrome,['--headless','--no-sandbox','--disable-gpu','--no-first-run','--disable-background-networking','--user-data-dir='+join(dir,'profile'),'--dump-dom',pathToFileURL(page).href],{encoding:'utf8',windowsHide:true,timeout:30000,stdio:['ignore','pipe','pipe']});
 assert.ok(html.includes('<title>passed</title>'),html.slice(0,250));
 }finally{rmSync(dir,{recursive:true,force:true,maxRetries:4});}
});
