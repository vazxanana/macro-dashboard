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
const both='Step 1: Obtain access.\nStep 2: Requires step 1. Review files.\nStep 3: Requires step 2. Send files.\nStep 4: Check notes.';
const click=(f,label)=>f.get(label).onclick();
const open=(line=both)=>{const f=one(line);click(f,'Open quoted checklist');return f;};
const stuck=()=>{const f=open();click(f,'I’m stuck on step 1');return f;};
test('blocking is distinct from skipping or completing',()=>{
 const f=stuck();assert.match(answer(f),/0 marked done • 0 skipped • 3 unfinished.*Marked blocked • 1/);
 assert.equal(f.get('Mark step 1 done'),undefined);assert.deepEqual(f.sent,[]);
});
test('explicit chains cite exact dependent lines with paths',()=>{
 const f=stuck(),line=both.split('\n')[2],start=15+both.indexOf(line);
 assert.match(answer(f),/depending on 1 • 2, 3.*Path 3 → 2 → 1/);
 assert.ok(answer(f).includes('characters '+start+'–'+(start+line.length-1)+line));
});
test('independent shortcut opens the cited ready entry without running instructions',()=>{
 const f=stuck();assert.match(answer(f),/Ready by visible requirements • 4.*Check notes/);
 click(f,'Go to ready step 4');assert.match(answer(f),/entry 4 of 4/);assert.deepEqual(f.sent,[]);
});
test('reason switches update guidance and undo restores the previous reason',()=>{
 const f=stuck();click(f,'Waiting for access');assert.match(answer(f),/Confirm access/);
 click(f,'Missing information');assert.match(answer(f),/Check the missing detail/);
 click(f,'Undo last mark');assert.match(answer(f),/Personal blocker • step 1 • Waiting for access/);
});
test('unblock leaves prerequisite unfinished and undo restores its reason',()=>{
 const f=stuck();click(f,'Waiting for someone');click(f,'Unblock step 1');assert.match(answer(f),/0 marked done • 0 skipped • 4 unfinished/);
 f.ask('why is step 2 blocked?');assert.match(answer(f),/Step 1 is unfinished/);
 f.ask('undo checklist change');assert.match(answer(f),/Personal blocker • step 1 • Waiting for someone/);
});
test('typed stuck statements and unblock share manual marks',()=>{
 const f=one(both);f.ask("I'm stuck on step one");assert.ok(f.get('Unblock step 1'));
 f.ask('unblock step 1');assert.ok(f.get('Mark step 1 done'));assert.deepEqual(f.sent,[]);
});
test('multiple personal blocks can be reviewed independently',()=>{
 const f=stuck();f.ask('mark step 4 blocked');assert.match(answer(f),/Marked blocked • 1, 4/);
 click(f,'Review blocker 1');assert.ok(f.get('Unblock step 1'));assert.match(answer(f),/No independent start/);
 click(f,'Unblock step 1');assert.match(answer(f),/Marked blocked • 4\./);
});
test('done work is protected from accidental blocker and unblock commands',()=>{
 const f=open();click(f,'Mark step 1 done');f.ask('block step 1');assert.match(answer(f),/is done.*1 marked done/);
 f.ask('unblock step 1');assert.match(answer(f),/no personal blocker.*1 marked done/);
});
test('step planning refuses a route through a personal blocker',()=>{
 const f=stuck();f.ask('suggest an order for step 3');
 assert.match(answer(f),/No complete order.*Path 3 → 2 → 1.*marked blocked/);
 f.ask('show plan handover');assert.match(answer(f),/Targets held by these marks • 3/);
});
test('readiness summary separates downstream blocks from manual ones',()=>{
 const f=stuck();f.ask('which steps are blocked?');
 assert.match(answer(f),/Ready • 4.*Blocked • 2, 3.*Marked blocked • 1/);assert.match(answer(f),/Step 1 is marked blocked/);
});
test('uncertainty, cycles and skipped prerequisites do not become independent work',()=>{
 const f=open('1. Get files.\n2. Requires step 8.\n3. Requires step 3.\n4. If authorized, send.\n5. Start.\n6. Requires step 5.');
 f.ask('mark step 5 skipped');f.ask('block step 1');
 assert.match(answer(f),/Ready by visible requirements • none.*Other unresolved paths • 2, 3, 4, 6/);
});
test('resume navigates to ready work and completing it returns to unresolved blocker',()=>{
 const f=stuck();f.ask('resume first unfinished step');assert.match(answer(f),/entry 4 of 4/);
 click(f,'Mark step 4 done');assert.ok(f.get('Unblock step 1'));assert.match(answer(f),/No independent start/);
});
test('source changes, pause and expiry preserve scope and revoke stale controls',()=>{
 const f=fixture();f.show([source('X',both,1),source('Y',both,100)]);
 const buttons=nodes(f.ctx.reading).filter(n=>n.textContent==='Open quoted checklist');
 buttons[0].onclick();click(f,'I’m stuck on step 1');click(f,'Missing information');click(f,'Pause checklist');click(f,'Resume checklist');
 assert.match(answer(f),/Personal blocker • step 1 • Missing information/);
 const old=f.get('Unblock step 1');buttons[1].onclick();old.onclick();assert.doesNotMatch(answer(f),/Personal blocker/);
 buttons[0].onclick();f.expire();click(f,'Unblock step 1');assert.match(answer(f),/Open fresh/);assert.deepEqual(f.sent,[]);
});
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const chrome=[process.env.CHROME_BIN,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium'].find(p=>p&&existsSync(p));
test('browser blocks a step, selects a reason and jumps to independent work',{skip:!chrome},()=>{
 const dir=mkdtempSync(join(tmpdir(),'saturn-rule-'));
 try{
 const page=join(dir,'rule.html');
 writeFileSync(page,'<!doctype html><meta charset=utf-8><script>window.onerror=m=>document.title=m;</script><body><script>'+
 "const element=(tag,cls='',value='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=value;return e};"+
 "const reading=element('section'),form=element('form'),input=element('textarea'),status=element('span'),localOnly={checked:false},panel={hidden:false},identityReady=true,disposed=false,reader=null,pet={},close={},busy=false,live=null,ask=()=>{throw Error('forwarded')};form.append(input);document.body.append(form,reading);"+
 submit+'\nconst paint=function '+code+';\npaint('+JSON.stringify({status:'Results',rows:[source('Guide.pdf',both,10)],controls:[{label:'Reading help'}]})+');'+
 "const click=label=>[...reading.querySelectorAll('button')].find(b=>b.textContent===label).click();click('Open quoted checklist');click('I’m stuck on step 1');click('Waiting for access');click('Go to ready step 4');click('Go to cited quote');if(reading.textContent.includes('Personal blocker • step 1 • Waiting for access')&&reading.textContent.includes('entry 4 of 4')&&document.activeElement.tagName==='MARK')document.title='passed';</script>");
 const html=execFileSync(chrome,['--headless','--no-sandbox','--disable-gpu','--no-first-run','--disable-background-networking','--user-data-dir='+join(dir,'profile'),'--dump-dom',pathToFileURL(page).href],{encoding:'utf8',windowsHide:true,timeout:30000,stdio:['ignore','pipe','pipe']});
 assert.ok(html.includes('<title>passed</title>'),html.slice(0,250));
 }finally{rmSync(dir,{recursive:true,force:true,maxRetries:4});}
});
