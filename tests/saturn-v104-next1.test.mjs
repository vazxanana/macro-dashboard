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
const both='If date is on or after 2028-02-29 and time is before 09:30 UTC, then close gate.';
const clock='If time is before 09:30 UTC, close gate.';
const date='If date is on or before 2028-02-29, close gate.';
function start(line=both){const f=one(line);turn(f,'Walk me through this rule');return f;}
function turn(f,q){f.ask(q);assert.deepEqual(f.sent,[]);return answer(f);}
test('date and time prompts retain exact citations and calendar/clock domains',()=>{
 const f=start();assert.ok(answer(f).includes('Verified rule text • characters 15–'+(14+both.length)+both));
 assert.match(answer(f),/calendar date as YYYY-MM-DD/);assert.match(turn(f,'2028-02-29'),/24-hour time as HH:MM UTC/);
 assert.match(turn(f,'09:29 UTC'),/Your example meets/);
});
test('strict clock equality fails while an inclusive boundary passes',()=>{
 assert.match(turn(start(clock),'09:30 UTC'),/equals 09:30 UTC.*excludes equality. Not met/);
 assert.match(turn(start(clock.replace('before','on or before')),'09:30 UTC'),/includes equality. Met/);
});
test('UTC confirmation completes a pending bare time without losing the date',()=>{
 const f=start();turn(f,'2028-03-01');assert.match(turn(f,'09:00'),/Is 09:00 UTC/);
 assert.match(turn(f,'UTC'),/2028-03-01.*09:00 UTC.*Your example meets/);
});
test('12 hour, offset and timezone abbreviations do not trigger conversion',()=>{
 const f=start(clock);for(const x of ['9:05 AM','09:05 PST','09:05+02:00','24:00 UTC','09:60 UTC']){
  const out=turn(f,x);assert.match(out,/HH:MM UTC/);assert.doesNotMatch(out,/Your example meets/);
 }
 assert.match(turn(f,'09:05 UTC'),/Your example meets/);
});
test('midnight and final minute compare within a UTC day',()=>{
 const f=start('When time is after 00:00 UTC, notify staff.');
 assert.match(turn(f,'00:00 UTC'),/Not met/);assert.match(turn(f,'change time to 23:59 UTC'),/is after 00:00 UTC.*Met/);
});
test('leap century validation rejects calendar rollover without losing answers',()=>{
 const f=start(date);for(const x of ['1900-02-29','2027-02-29','2028-04-31','2028-13-01'])assert.match(turn(f,x),/valid calendar date/);
 assert.match(turn(f,'2000-02-29'),/is before 2028-02-29.*Met/);
});
test('relative dates and locale-dependent day/month order ask privately for ISO input',()=>{
 const f=start(date);for(const x of ['today','tomorrow','03/04/2028','March 4, 2028','next Friday'])assert.match(turn(f,x),/YYYY-MM-DD/);
 assert.match(turn(f,'2028-03-04'),/Not met/);
});
test('date conjunction with a numeric count accepts reverse order and corrections',()=>{
 const f=one('If date is after 2027-12-31 and count is at least 3, do not open gate.');
 assert.match(turn(f,'Does this rule apply if count is 3 and date is 2028-01-01?'),/Your example meets.*do not open gate/);
 assert.match(turn(f,'change date to 2027-12-31'),/Not met.*count • 3/);assert.match(turn(f,'undo'),/Your example meets/);
});
test('exact-on and exact-at rules reject nearby examples',()=>{
 const f=start('If date is on 2028-02-29 and time is at 09:00 UTC, open gate.');
 turn(f,'2028-02-28');turn(f,'09:01 UTC');assert.match(turn(f,'which clauses failed?'),/1 \(date\), 2 \(time\)/);
});
test('invalid source dates, unzoned clocks and compound exceptions are withheld',()=>{
 for(const line of [date.replace('2028','2027'),clock.replace(' UTC',''),clock.replace('UTC','EST'),clock.replace('gate.','gate unless dark.')]){
  const f=start(line);assert.match(answer(f),/Uncertain/);assert.equal(f.ctx.reading.followup.hasRule(),false);
 }
});
test('restarting or expiring a walkthrough discards pending zone confirmation',()=>{
 const f=start(clock);turn(f,'08:00');turn(f,'restart');assert.doesNotMatch(turn(f,'UTC'),/Your example meets/);
 turn(f,'08:00');f.expire();assert.match(f.ask('UTC'),/fresh/);assert.deepEqual(f.sent,[]);
});
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const chrome=[process.env.CHROME_BIN,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium'].find(p=>p&&existsSync(p));
test('browser checks a leap day and UTC clock then opens the cited quote',{skip:!chrome},()=>{
 const dir=mkdtempSync(join(tmpdir(),'saturn-rule-'));
 try{
 const page=join(dir,'rule.html');
 writeFileSync(page,'<!doctype html><meta charset=utf-8><script>window.onerror=m=>document.title=m;</script><body><script>'+
 "const element=(tag,cls='',value='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=value;return e};"+
 "const reading=element('section'),form=element('form'),input=element('textarea'),status=element('span'),localOnly={checked:false},panel={hidden:false},identityReady=true,disposed=false,reader=null,pet={},close={},busy=false,live=null,ask=()=>{throw Error('forwarded')};form.append(input);document.body.append(form,reading);"+
 submit+'\nconst paint=function '+code+';\npaint('+JSON.stringify({status:'Results',rows:[source('Guide.pdf',both,10)],controls:[{label:'Reading help'}]})+');'+
 "input.value='Walk me through this rule';form.requestSubmit();input.value='2028-02-29';form.requestSubmit();input.value='09:00 UTC';form.requestSubmit();const cite=[...reading.querySelectorAll('button')].find(b=>b.textContent==='Go to cited quote');cite.click();if(reading.textContent.includes('Your example meets')&&document.activeElement.tagName==='MARK'&&!input.value)document.title='passed';</script>");
 const html=execFileSync(chrome,['--headless','--no-sandbox','--disable-gpu','--no-first-run','--disable-background-networking','--user-data-dir='+join(dir,'profile'),'--dump-dom',pathToFileURL(page).href],{encoding:'utf8',windowsHide:true,timeout:30000,stdio:['ignore','pipe','pipe']});
 assert.ok(html.includes('<title>passed</title>'),html.slice(0,250));
 }finally{rmSync(dir,{recursive:true,force:true,maxRetries:4});}
});
