import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const T=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function studies22(edit,expected,body='EMA 10/20/50 and SMA 20/50 and ATR 14'){
 const calls=[],env={now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 assert.ok((await run('preview chart setup: add '+body)).ok);
 const r=await run('edit chart setup: '+edit);assert.equal(r.ok,!!expected,r.text);assert.deepEqual(calls,[]);
 const applied=await run('apply chart setup');assert.equal(applied.ok,!!expected,applied.text);
 if(!expected)return assert.deepEqual(calls,[]);
 assert.deepEqual(calls.at(-1).list.map(x=>x.t+x.n),expected);return calls;
}
test('Complete the study grid across three families while preserving original order',async()=>{
 await studies22('complete study period grid',['ema10','ema20','sma20','atr10','sma10','atr20'],'EMA 10/20 and SMA 20 and ATR 10');
 await studies22('complete study period grid');
});
test('Isolate periods specific to a single family',()=>studies22('keep exclusive study periods',['ema10','atr14']));
test('Count family coverage for each period',async()=>{
 await studies22('keep periods in at least 2 families',['ema20','ema50','sma20','sma50']);
 await studies22('keep periods in at least 3 families');
});
test('Retain complete families with a chosen reference period',()=>studies22('keep families containing period 20',['ema10','ema20','ema50','sma20','sma50']));
test('Nearest lookback for each family rejects ties',async()=>{
 await studies22('keep nearest period per family to 12',['ema10','sma20','atr14']);
 await studies22('keep nearest period per family to 15');
});
async function pending22(body='EMA 10/20/50 and SMA 20/50 and ATR 14 on gold 1h'){
 const f={calls:[],time:1000};
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(f.calls),desk:s=>{f.calls.push(s);return 'OK'}};
 f.run=q=>T.run(T.plan(q),env);
 const r=await f.run('preview chart setup: add '+body);assert.ok(r.ok,r.text);return f;
}
for(const [q,expected] of [
 ['show missing study periods',/EMA missing • 14\nSMA missing • 10, 14\nATR missing • 10, 20, 50\nComplete grid • 12 studies \(exceeds limit of 8\)/],
 ['show study period coverage',/10 • EMA\n14 • ATR\n20 • EMA, SMA\n50 • EMA, SMA/],
 ['show study period gaps',/EMA • 10 to 20 \(\+10\), 20 to 50 \(\+30\)\nSMA • 20 to 50 \(\+30\)\nATR • none/],
 ['compare pending EMA and SMA periods',/Shared • 20, 50\nEMA only • 10\nSMA only • none/],
 ['show study lookback times',/EMA 10 • 600 min[\s\S]+ATR 14 • 840 min/],
 ['find closest study periods',/10 and 14 • 4 bars apart/]
])test(q,async()=>{
 const f=await pending22();const r=await f.run(q);assert.ok(r.ok,r.text);assert.match(r.text,expected);assert.deepEqual(f.calls,[]);
 assert.ok((await f.run('apply chart setup')).ok);assert.deepEqual(f.calls.at(-1).list.map(x=>x.t+x.n),['ema10','ema20','ema50','sma20','sma50','atr14']);
});
test('Step-specific reads preserve ties and original approval window',async()=>{
 const f=await pending22('EMA 10/20 then add SMA 20/10/15');
 f.time+=119000;assert.equal((await f.run('show study period coverage')).ok,false);
 assert.equal((await f.run('show study lookback times in step 1')).ok,false);
 assert.match((await f.run('find closest study periods in step 2')).text,/10 and 15 • 5 bars apart\n15 and 20 • 5 bars apart/);
 f.time+=1000;assert.equal((await f.run('apply chart setup')).ok,false);assert.deepEqual(f.calls,[]);
});
async function transfer22(op,expected,body='EMA 10/20 and ATR 14 on gold 1h then add EMA 20 and SMA 50 on silver 15m'){
 const f=await pending22(body);
 const r=await f.run('edit chart setup: '+op+' from step 1 to step 2');
 assert.equal(r.ok,!!expected,r.text);assert.deepEqual(f.calls,[]);
 const applied=await f.run('apply chart setup');assert.ok(applied.ok,applied.text);
 const studies=f.calls.filter(s=>s.do==='ind');
 assert.deepEqual(studies.map(s=>s.list.map(v=>v.t+v.n)),[op==='swap studies'?['ema20','sma50']:['ema10','ema20','atr14'],expected||['ema20','sma50']]);
 assert.deepEqual(f.calls.filter(s=>s.do==='charts').map(s=>[s.list[0].k,s.list[0].tf]),[['xau','1h'],['xag','15m']]);
}
for(const [op,expected] of [
 ['copy studies',['ema10','ema20','atr14']],
 ['add missing studies',['ema20','sma50','ema10','atr14']],
 ['copy equivalent lookbacks',['ema40','ema80','atr56']],
 ['keep matching studies',['ema20']],
 ['exclude matching studies',['sma50']],
 ['swap studies',['ema10','ema20','atr14']]
])test(op+' across explicitly targeted steps',()=>transfer22(op,expected));
test('Fractional cross-chart lookbacks leave the original preview available',async()=>{
 const f=await pending22('EMA 7 on gold 15m then add SMA 20 on silver 1h');
 assert.equal((await f.run('edit chart setup: copy equivalent lookbacks from step 1 to step 2')).ok,false);
 assert.deepEqual(f.calls,[]);assert.ok((await f.run('apply chart setup')).ok);
 assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n),[7,20]);
});
const timed22='EMA 10/20 and ATR 14 on gold 1h then add EMA 40 and SMA 50 on silver 15m';
for(const [op,pattern] of [
 ['compare studies',/Shared • none\nMissing from step 2 • EMA 10, EMA 20, ATR 14\nOnly in step 2 • EMA 40, SMA 50/],
 ['compare nominal lookbacks',/Shared • EMA 40\nMissing from step 2 • EMA 80, ATR 56\nOnly in step 2 • SMA 50/],
 ['preview lookback conversion',/EMA 10 → EMA 40\nEMA 20 → EMA 80\nATR 14 → ATR 56/]
])test(op+' preserves both pending steps',async()=>{
 const f=await pending22(timed22);
 const r=await f.run(op+' from step 1 to step 2');assert.ok(r.ok,r.text);assert.match(r.text,pattern);assert.deepEqual(f.calls,[]);
 assert.ok((await f.run('apply chart setup')).ok);assert.deepEqual(f.calls.at(-1).list.map(v=>v.t+v.n),['ema40','sma50']);
});
for(const [op,expected] of [
 ['add missing equivalent lookbacks',['ema40','sma50','ema80','atr56']],
 ['keep equivalent lookbacks',['ema40']],
 ['exclude equivalent lookbacks',['sma50']]
])test(op,()=>transfer22(op,expected,timed22));
test('No partial conversions when one period is fractional',async()=>{
 const f=await pending22('EMA 7/8 on gold 15m then add EMA 2 on silver 1h');
 assert.match((await f.run('preview lookback conversion from step 1 to step 2')).text,/EMA 7 → fractional period\nEMA 8 → EMA 2/);
 assert.equal((await f.run('edit chart setup: add missing equivalent lookbacks from step 1 to step 2')).ok,false);
 assert.deepEqual(f.calls,[]);assert.ok((await f.run('apply chart setup')).ok);assert.equal(f.calls.at(-1).list.length,1);
});
const grid22='EMA 10/20 on gold 1h then add EMA 20 and ATR 14 on silver 15m then add EMA 20 and ATR 14 on oil 30m';
for(const [query,pattern] of [
 ['audit study coverage across charts',/EMA 10 • steps 1\nEMA 20 • steps 1, 2, 3\nATR 14 • steps 2, 3/],
 ['find study outliers across charts',/^Step 1 • missing ATR 14 • extra EMA 10$/]
])test(query,async()=>{
 const f=await pending22(grid22);const r=await f.run(query);assert.ok(r.ok,r.text);assert.match(r.text,pattern);assert.deepEqual(f.calls,[]);
 assert.ok((await f.run('apply chart setup')).ok);assert.equal(f.calls[1].list[0].n,10);
});
for(const [edit,expected] of [
 ['keep common studies across charts',['ema20','ema20','ema20']],
 ['use majority studies across charts',['ema20 atr14','ema20 atr14','ema20 atr14']],
 ['fill missing studies across charts',['ema10 ema20 atr14','ema20 atr14 ema10','ema20 atr14 ema10']],
 ['align all lookbacks to step 1',['ema10 ema20','ema40 ema80','ema20 ema40']]
])test(edit,async()=>{
 const f=await pending22(grid22);const r=await f.run('edit chart setup: '+edit);assert.ok(r.ok,r.text);assert.deepEqual(f.calls,[]);
 const applied=await f.run('apply chart setup');assert.ok(applied.ok,applied.text);
 assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list.map(v=>v.t+v.n).join(' ')),expected);
 assert.deepEqual(f.calls.filter(s=>s.do==='charts').map(s=>s.list[0].k),['xau','xag','wtico']);
});
test('Reject partial alignment and preserve earlier steps when conversion fails',async()=>{
 const f=await pending22(grid22.replace('gold 1h','gold 5m').replace('oil 30m','oil 1h'));const r=await f.run('edit chart setup: align all lookbacks to step 2');assert.equal(r.ok,false);assert.match(r.text,/Step 3/);assert.deepEqual(f.calls,[]);
 assert.ok((await f.run('apply chart setup')).ok);assert.deepEqual(f.calls[1].list.map(v=>v.n),[10,20]);
});
for(const [condition,body,edit] of [
 ['sets match',grid22,'use majority studies across charts'],
 ['nominal lookbacks match',grid22,'align all lookbacks to step 1'],
 ['every chart includes ATR 14',grid22,'fill missing studies across charts'],
 ['at most 5 additions total',grid22,'keep common studies across charts'],
 ['at most 1 per chart',grid22,'keep common studies across charts'],
 ['all charts use 1h',grid22,null]
])test('Guard the whole preview before drawing if '+condition,async()=>{
 let f=await pending22(body);
 const query='apply studies if '+condition;
 const refused=await f.run(query);assert.equal(refused.ok,false,refused.text);assert.match(refused.text,/Preview unchanged/);assert.deepEqual(f.calls,[]);
 if(edit)assert.ok((await f.run('edit chart setup: '+edit)).ok);
 else f=await pending22(body.replace('15m','1h').replace('30m','1h'));
 const result=await f.run(query);assert.ok(result.ok,result.text);
 assert.deepEqual(f.calls.filter(s=>s.do==='charts').map(s=>s.list[0].k),['xau','xag','wtico']);
 assert.equal(f.calls.filter(s=>s.do==='ind').length,3);
});
test('Reject mixed actions and repeated targets without renewing consent',async()=>{
 for(const body of [grid22+' then zoom in',grid22.replace('oil 30m','gold 1h')]){
  const f=await pending22(body);f.time+=119000;
  assert.equal((await f.run('apply studies if every chart includes EMA 20')).ok,false);
  f.time+=1000;assert.equal((await f.run('apply chart setup')).ok,false);assert.deepEqual(f.calls,[]);
 }
});
function checkin22(enable=true){
 const mem=new Map(),store=()=>({getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)});
 const f={now:new Date(2026,11,1,12).getTime(),calls:[]},b=T.brain('local',store,store,()=>f.now);
 const env={now:()=>f.now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(f.calls),desk:s=>{f.calls.push(s);return 'OK'}};
 f.ask=q=>b.respond(q);f.run=q=>T.run(f.ask(q)?.steps||T.plan(q),env);
 f.resolve=q=>b.referenceSubject(q);
 f.visit=(frame='1h')=>b.observe([{do:'chart',market:'xau',frame}],{ok:true});
 for(const q of ['learn my habits','add goal private target','link chart for goal 1 to gold 1h','add goal other target','link chart for goal 2 to gold 4h'])f.ask(q);
 f.visit();f.ask('worked on goal 1');f.now+=86400000;
 if(enable)f.ask('enable chart goal check-ins');return f;
}
function visits22(){
 const f=checkin22();
 for(let i=2;i<=8;i++){
  if(i===4)f.visit('4h');else f.visit();
  if([2,4,6,7].includes(i))f.ask('worked on goal 1');
  f.now+=86400000;
 }
 f.visit();return f;
}
for(const [kind,re] of [
 ['runs',/latest 0 • longest 2/],
 ['weekday coverage',/1 of 1 earlier visits/],
 ['progress gaps',/2026-12-02 to 2026-12-06 \(4\)/],
 ['off-chart logs',/2026-12-04/]
])test('Private check-in '+kind,()=>{
 const f=visits22(),q='review check-in '+kind+' for goal 1',r=f.ask(q);
 assert.ok(r.private);assert.match(r.text,re);assert.doesNotMatch(r.text,/private target|other target/);
 f.ask('dismiss chart check-in');assert.match(f.ask(q).text,/No current/);assert.deepEqual(f.calls,[]);
});
for(const [kind,days] of [['resumption',[4,3]],['longest break',[7,3]]])test('Replay check-in '+kind,async()=>{
 const q='preview check-in '+kind+' for goal 1',f=visits22();assert.ok((await f.run(q)).ok);assert.deepEqual(f.calls,[]);
 for(const _ of days)assert.ok((await f.run('apply next replay')).ok);
 assert.deepEqual(f.calls.filter(s=>s.do==='replay'&&!s.off).map(s=>s.days),days);
 const g=visits22();await g.run(q);g.ask('worked on goal 1');assert.equal((await g.run('apply next replay')).ok,false);assert.deepEqual(g.calls,[]);
});
function reminder22(){
 const mem=new Map(),store=()=>({getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)});
 const f={now:new Date(2026,10,1,12).getTime(),calls:[]},b=T.brain('local',store,store,()=>f.now);
 const env={now:()=>f.now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(f.calls),desk:s=>{f.calls.push(s);return 'OK'}};
 const open=()=>b.observe([{do:'chart',market:'xau',frame:'1h'}],{ok:true});
 f.ask=q=>b.respond(q);f.run=q=>T.run(f.ask(q)?.steps||T.plan(q),env);
 for(const q of ['learn my habits','enable chart mistake reminders','when I rush, remind me to check my checklist','add goal private target','link chart for goal 1 to gold 1h','add goal other','link chart for goal 2 to gold 4h'])f.ask(q);
 for(let i=1;i<=11;i++){
  if(i!==3){open();if([1,2,4,7,9,10].includes(i))f.ask('log mistake rush');}
  f.now+=86400000;
 }
 assert.match(open(),/review chart reminder/);return f;
}
for(const [kind,re] of [
 ['visit runs',/oldest first • 3, 1, 2/],
 ['return lengths',/without a matching log • 2, 1/],
 ['latest sequence',/2026-11-09 to 2026-11-10\nPrior visit • 2026-11-08\nNext visit • 2026-11-11/]
])test('Private reminder '+kind,()=>{
 const f=reminder22(),r=f.ask('review chart reminder '+kind);assert.ok(r.private);assert.match(r.text,re);assert.doesNotMatch(r.text,/rush|checklist|target/);assert.deepEqual(f.calls,[]);
});
for(const [kind,days] of [['latest sequence',[4,3,2,1]],['longest visit run',[11,8]],['most intervening visits',[8,7,6,5]]])test('Chart reminder replay '+kind,async()=>{
 const q='preview chart reminder '+kind,f=reminder22();assert.ok((await f.run(q)).ok);assert.deepEqual(f.calls,[]);
 for(const _ of days)assert.ok((await f.run('apply next replay')).ok);
 assert.deepEqual(f.calls.filter(s=>s.do==='replay'&&!s.off).map(s=>s.days),days);assert.doesNotMatch(JSON.stringify(f.calls),/rush|checklist|target/);
 const g=reminder22();await g.run(q);g.ask('dismiss chart reminder');assert.equal((await g.run('apply next replay')).ok,false);assert.deepEqual(g.calls,[]);
});
for(const [kind,days] of [['isolated match',[6,5,4]],['repeat starts',[11,10,3,2]],['follow-up contrast',[5,4,2,1]]])test('Replay context for '+kind,async()=>{
 const q='preview chart reminder '+kind,f=reminder22();assert.ok((await f.run(q)).ok);assert.deepEqual(f.calls,[]);
 for(const _ of days)assert.ok((await f.run('apply next replay')).ok);
 assert.deepEqual(f.calls.filter(s=>s.do==='replay'&&!s.off).map(s=>s.days),days);assert.doesNotMatch(JSON.stringify(f.calls),/rush|checklist|target/);
 const g=reminder22();await g.run(q);g.now+=120000;assert.equal((await g.run('apply next replay')).ok,false);assert.deepEqual(g.calls,[]);
});
async function library22(texts,q='gold risk'){
 const f={calls:0,now:1000,allowed:true,valid:true};
 const reader=T.sourceReader({clock:()=>f.now,storage:()=>({getItem:()=>null}),allowed:()=>f.allowed,paint:data=>f.view=data,
 resolve:subject=>subject==='chart record 1'?(f.valid?'gold risk':null):undefined,
 lookup:async()=>{f.calls++;return {references:texts.map((excerpt,i)=>({file:'Example'+i,excerpt,offset:31}))}}});
 f.control=label=>{const c=f.view?.controls?.find(c=>c.label===label);assert.ok(c,JSON.stringify(f.view)?.slice(0,600));return c.run;};
 f.run=label=>f.control(label)();f.reset=reader.reset;
 assert.ok(reader.handle('check my notes for '+q));await new Promise(r=>setImmediate(r));return f;
}
for(const [field,left,right] of [
 ['Indicator period','EMA 20','EMA 50'],
 ['Chart interval','15m chart','1h chart'],
 ['Price level','support at 2100.25','support at 2100.75'],
 ['Direction','bullish','bearish'],
 ['Bar count','10 candles','15 candles'],
 ['Clock time','10:15 UTC','12:30 UTC']
])test('Private Library comparison of '+field,async()=>{
 const f=await library22(['Gold risk '+left+'.','Gold risk example.','Gold risk '+right+'.']);
 f.run('Compare differences');assert.equal(f.view.rows.length,2);
 assert.ok(f.view.rows[1].comparison.startsWith(field),f.view.rows[1].comparison);
 assert.deepEqual(f.view.rows.map(r=>r.file),['Example0','Example2']);assert.equal(f.calls,1);
});
test('Reject mixed fields, changed units and ambiguous indicator pairs',async()=>{
 for(const [a,b] of [['EMA 20','SMA 50'],['EMA 20 and EMA 50','EMA 20 and EMA 55'],['10 bars','15 candles'],['bullish now','bearish later'],['support 100.0','support 100.00'],['10:00 UTC','12:00 GMT']]){
  const f=await library22(['Gold risk '+a+'.','Gold risk '+b+'.']);assert.ok(!f.view.rows.some(r=>r.comparison),a);
 }
});
async function passages22(){
 const f=await library22(['Gold risk 1%.','Gold risk example.','Gold risk 2%.']);
 f.run('Read one at a time');return f;
}
test('Review flags toggle without modifying sources',async()=>{
 const f=await passages22();f.run('Mark reviewed');assert.match(f.view.status,/Reviewed 1 of 3/);
 f.run('Mark unread');assert.doesNotMatch(f.view.status,/Reviewed/);assert.equal(f.calls,1);
});
test('Resume at first unread result, skipping reviewed rows',async()=>{
 const f=await passages22();f.run('Mark reviewed');f.run('All results');f.run('Next unread');assert.equal(f.view.rows[0].file,'Example2');
});
test('Reviewed selection follows ranking across navigation',async()=>{
 const f=await passages22();f.run('Mark reviewed');f.run('Next passage');f.run('Next passage');f.run('Mark reviewed');f.run('All results');f.run('Reviewed passages');
 assert.deepEqual(f.view.rows.map(r=>r.file),['Example0','Example1']);
});
test('Pin survives filters and can be removed',async()=>{
 const f=await passages22();f.run('Next passage');f.run('Next passage');f.run('Pin passage');f.run('All results');f.run('Compare differences');f.run('Go to pin');
 assert.equal(f.view.rows[0].file,'Example1');f.run('Unpin');assert.doesNotMatch(f.view.status,/Pinned/);
});
test('Compare an arbitrary pinned result without attributing another comparison to it',async()=>{
 const f=await passages22();f.run('Next passage');f.run('Next passage');f.run('Pin passage');f.run('Previous passage');f.run('Compare with pin');
 assert.deepEqual(f.view.rows.map(r=>r.file),['Example1','Example2']);assert.ok(!f.view.rows.some(r=>r.comparison));f.run('Back to passage');assert.equal(f.view.rows[0].file,'Example2');assert.equal(f.calls,1);
});
test('A standalone difference restores its actual reference on request',async()=>{
 const f=await passages22();f.run('Next passage');assert.ok(!f.view.rows[0].comparison);f.run('Show original comparison');
 assert.equal(f.view.rows[0].file,'Example0');assert.match(f.view.rows[1].comparison,/Percentage/);
});
test('Old pins cannot cross access or expiry boundaries',async()=>{
 for(const mode of ['expiry','access','reset']){
  const f=await passages22();f.run('Pin passage');f.run('Next passage');const compare=f.control('Compare with pin');
  if(mode==='expiry')f.now+=300000;else if(mode==='access')f.allowed=false;else f.reset();
  compare();assert.ok(!f.view?.rows?.length);assert.equal(f.calls,1);
 }
});
test('Unmarking a reviewed passage updates that selection immediately',async()=>{
 const f=await passages22();f.run('Mark reviewed');f.run('Next passage');f.run('Mark reviewed');f.run('All results');f.run('Reviewed passages');f.run('Read one at a time');f.run('Mark unread');
 assert.deepEqual(f.view.rows.map(r=>r.file),['Example2']);
});
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
function reading22(){
 const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
 const document={activeElement:null,hidden:false};
 const element=(tag,cls,textContent)=>({tag,textContent,children:[],append(...nodes){this.children.push(...nodes)},replaceChildren(){this.children=[]},focus(){document.activeElement=this},contains(el){return this===el||this.children.some(c=>c.contains?.(el))}});
 const reading=element('section'),input=element('textarea'),ctx={document,element,reading,input,panel:{hidden:false},identityReady:true,disposed:false};
 const paint=runInNewContext('(function '+src.slice(src.indexOf('paint(data){'),src.indexOf('\n });\n localOnly.addEventListener'))+')',ctx);
 ctx.reader={reset(){paint(null)}};
 const row={file:'A',quote:'<b>gold</b>',excerpt:'A <b>gold</b> B',offset:21,quoteOffset:23};
 const show=()=>paint({status:'Results',rows:[row,{...row,quoteOffset:90}]});show();
 const button=text=>reading.children.find(c=>c.textContent===text);
 const articles=()=>reading.children.filter(c=>c.tag==='article');
 const details=()=>articles().map(a=>a.children[2]);
 const key=(key,opts={})=>reading.onkeydown({key,target:document.activeElement,preventDefault(){},stopPropagation(){},...opts});
 return {paint,row,show,button,articles,details,reading,input,document,key};
}
const articleAction22=(f,i,label)=>f.articles()[i].children.find(c=>c.textContent===label);
test('Locate only a verified exact passage and restore keyboard focus on collapse',()=>{
 const f=reading22();articleAction22(f,0,'Locate passage').onclick();
 assert.ok(f.details()[0].open);assert.equal(f.document.activeElement.tag,'mark');assert.equal(f.document.activeElement.textContent,'<b>gold</b>');
 assert.equal(articleAction22(f,1,'Locate passage'),undefined);f.key('Escape');assert.equal(f.document.activeElement,f.articles()[0]);
});
test('Isolate context without removing other results',()=>{
 const f=reading22();f.button('Expand all contexts').onclick();articleAction22(f,1,'Only this context').onclick();
 assert.deepEqual(f.details().map(d=>!!d.open),[false,true]);assert.equal(f.document.activeElement,f.details()[1].children[0]);
});
test('Compare only the reference and flagged context, ignoring stale controls',()=>{
 const f=reading22();f.paint({status:'Results',rows:[f.row,f.row,{...f.row,comparison:'Difference'}]});
 const button=articleAction22(f,2,'Compare contexts');button.onclick();assert.deepEqual(f.details().map(d=>d.open),[true,false,true]);
 assert.equal(f.document.activeElement,f.articles()[0]);f.show();button.onclick();assert.ok(!f.details().some(d=>d.open));
});
test('Enter toggles a focused passage without overriding native controls or key repeats',()=>{
 const f=reading22();f.articles()[0].focus();f.key('Enter');assert.ok(f.details()[0].open);f.key('Enter',{repeat:true});assert.ok(f.details()[0].open);
 f.details()[0].children[0].focus();f.key('Enter');assert.ok(f.details()[0].open);f.articles()[0].focus();f.key('Enter');assert.ok(!f.details()[0].open);
});
test('Page keys traverse one-at-a-time results with focus following the current article',()=>{
 const f=reading22();let i=0;f.reading.querySelector=()=>f.articles()[0];
 const show=()=>f.paint({status:'Review',rows:[f.row],controls:[{label:'Next passage',run(){i++;show()}},{label:'Previous passage',run(){i--;show()}}]});
 show();f.articles()[0].focus();f.key('PageDown');assert.equal(i,1);assert.equal(f.document.activeElement,f.articles()[0]);f.key('PageDown',{repeat:true});assert.equal(i,1);f.key('PageUp');assert.equal(i,0);
});
async function picks22(){
 const f={time:Date.now(),allowed:['/#journal','/#profile','/#council/calendar','/challenge']};
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'grid',desk:()=> 'OK',canGo:k=>f.allowed.includes(k)};
 f.run=q=>T.run(T.plan(q),env);
 assert.ok((await f.run('number available pages from journal, profile, calendar and challenge')).ok);
 assert.ok((await f.run('preview first available page pick 1 and 2 and 3')).ok);return f;
}
test('Page group minimum applies even outside priority and at departure',async()=>{
 const f=await picks22();assert.match((await f.run('require 2 of page picks 2 and 3 and 4 before leaving')).text,/Need 2 of/);
 const removed=f.allowed.splice(2);assert.equal((await f.run('open previewed page pick')).go,null);
 f.allowed.push(removed[1]);const r=await f.run('open previewed page pick');assert.equal(r.go,'/#journal');f.allowed.pop();assert.equal(r.departureReady(),false);
});
test('Pinned destination survives access refresh and priority changes',async()=>{
 const f=await picks22();await f.run('pin page pick destination');await f.run('promote page pick 2 in preview');await f.run('refresh page pick preview');
 assert.match((await f.run('open previewed page pick')).text,/Pinned destination required/);
 await f.run('clear page pick requirements');assert.equal((await f.run('open previewed page pick')).go,'/#profile');
});
test('Selective unlock retains required routes',async()=>{
 const f=await picks22();await f.run('lock page pick availability');await f.run('require page pick 4 before leaving');f.allowed.splice(2);
 assert.match((await f.run('unlock page pick availability')).text,/Required page unavailable/);f.allowed.push('/challenge');assert.equal((await f.run('open previewed page pick')).go,'/#journal');
});
test('Simulate simultaneous outages without changing access',async()=>{
 const f=await picks22();assert.match((await f.run('simulate page picks 1 and 2 unavailable')).text,/calendar • refresh required/);
 assert.equal((await f.run('open previewed page pick')).go,'/#journal');
});
test('Audit all single route failures including non-priority prerequisites',async()=>{
 const f=await picks22();await f.run('require page pick 4 before leaving');const r=await f.run('audit page pick failures');assert.equal(r.go,null);
 assert.match(r.text,/Without journal • profile • refresh required/);assert.match(r.text,/Without challenge • journal • blocked/);
});
test('Move fallback relative to another pick and undo',async()=>{
 const f=await picks22();assert.match((await f.run('move page pick 3 before 2 in preview')).text,/1. journal, 3. calendar, 2. profile/);
 assert.match((await f.run('undo page pick edits')).text,/1. journal, 2. profile, 3. calendar/);
});
function departure22(hidden=false){
 const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const code=src.slice(src.indexOf(' let pendingDeparture='),src.indexOf(' async function doSteps('));
 const f={timers:[],buttons:[],visits:[],status:{},raw:'mine',modals:[]};
 const owner=()=>{const handlers=new Map();return {handlers,addEventListener:(k,v)=>handlers.set(k,v),removeEventListener:k=>handlers.delete(k)}};
 const win=owner(),doc={...owner(),hidden,defaultView:win,querySelectorAll:()=>f.modals};
 const ctx={disposed:false,identityReady:true,busy:false,carryKey:'account',status:f.status,document:doc,input:{value:'',focus:opts=>f.focused=opts.preventScroll},getComputedStyle:()=>({visibility:'visible'}),
 location:{href:'current',assign:t=>f.visits.push(t)},setTimeout:fn=>f.timers.push(fn),
 element:(tag,c,textContent)=>({textContent,remove(){}}),feedback:{append:b=>f.buttons.push(b)},
 sessionStorage:{getItem:()=>f.raw,removeItem:()=>{f.raw=null}},linkAllows:()=>true,petWorld:{canGo:()=>true}};
 runInNewContext(code+'\nqueueDeparture',ctx)('/pro','current','mine');
 f.doc=doc;f.emit=(type,event={})=>(['pagehide','hashchange','popstate','beforeprint'].includes(type)?win:doc).handlers.get(type)?.(event);
 f.finish=()=>{f.timers[0]();assert.equal(doc.handlers.size+win.handlers.size,0)};
 return f;
}
for(const [type,props] of [
 ['contextmenu',{}],
 ['wheel',{deltaY:5,target:{matches:s=>s==='canvas'}}],
 ['keydown',{key:'ArrowRight',composedPath:()=>[{matches:s=>s.includes('[role="slider"]')}]}]
])test(type+' interactions pause pending departure and never auto-resume',()=>{
 const f=departure22();const e={isTrusted:true,...props,preventDefault(){throw Error('interference')}};
 f.emit(type,e);f.emit(type,e);f.timers[0]();assert.deepEqual(f.visits,[]);assert.match(f.buttons[0].textContent,/Continue/);
 f.buttons[0].onclick();f.finish();assert.deepEqual(f.visits,['/pro']);
});
for(const type of ['dragstart','reset'])test(type+' cancels a held chart handoff without inspecting data',()=>{
 const f=departure22();f.buttons[0].onclick();f.emit(type,{isTrusted:true,get target(){throw Error('private')},get dataTransfer(){throw Error('private')}});
 f.buttons[0].onclick();f.finish();assert.deepEqual(f.visits,[]);assert.equal(f.raw,null);
});
test('A direct link through a shadow boundary overrides the delayed route',()=>{
 const f=departure22();const link={matches:s=>s==='a[href]',hasAttribute:()=>false,target:'_self'};
 f.emit('click',{button:0,isTrusted:true,target:{},composedPath:()=>[{},link]});f.finish();assert.deepEqual(f.visits,[]);assert.equal(f.raw,null);
});
test('Ordinary scrolling and synthetic actions leave the approved route intact',()=>{
 const f=departure22();f.emit('wheel',{isTrusted:true,deltaY:2,target:{matches:()=>false}});
 for(const type of ['contextmenu','reset','dragstart','keydown'])f.emit(type,{isTrusted:false});
 f.finish();assert.deepEqual(f.visits,['/pro']);
});
function site22(here='/pro'){
 const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const code=src.slice(src.indexOf('const pages='),src.indexOf('function displayContext('))+src.slice(src.indexOf(' let pendingDeparture='),src.indexOf(' async function doSteps('));
 const f={visits:[],timers:[],links:[],status:{}};
 f.link=(pathname,blocked='')=>f.links.push({origin:'local',pathname,closest:q=>blocked&&q.includes(blocked)?{}:null,getClientRects:()=>[{}]});
 f.link('/pro');f.link('/markets');f.link('/toolbox');
 const ctx={disposed:false,identityReady:true,busy:false,document:{querySelectorAll:()=>f.links,hidden:false},getComputedStyle:()=>({visibility:'visible'}),
 location:{origin:'local',href:'local'+here,pathname:here,assign:t=>f.visits.push(t)},setTimeout:fn=>f.timers.push(fn),
 element:(tag,c,textContent)=>({textContent,remove(){}}),feedback:{append(){}},clearRecovery:()=>{},input:{value:''},status:f.status,petWorld:{canGo:path=>path!==f.denied}};
 f.choose=runInNewContext(code+'\nsiteChoices',ctx);return f;
}
for(const [query,target,change] of [
 ['nearest available site link in toolbox, live, charts and markets','/markets',f=>f.link('/live')],
 ['immediate previous site link in toolbox, charts and markets','/toolbox',f=>f.denied='/toolbox'],
 ['available site link number 2 in live, markets and toolbox','/toolbox',f=>f.link('/live')],
 ['first available site link with 1 fallback in markets, live and toolbox','/markets',f=>f.denied='/toolbox'],
 ['site link markets if at least 2 of charts, live and toolbox are available','/markets',f=>f.denied='/toolbox'],
 ['site link markets if exactly 2 of charts, live and toolbox are available','/markets',f=>f.link('/live')]
])test('Recheck '+query+' before departure',()=>{
 const f=site22('/charts-pro.html');assert.ok(f.choose('preview '+query));assert.match(f.status.textContent,/Selected site link/);assert.equal(f.timers.length,0);
 assert.ok(f.choose('open '+query));f.timers[0]();assert.deepEqual(f.visits,[target]);
 const g=site22();g.choose('open '+query);change(g);g.timers[0]();assert.deepEqual(g.visits,[]);
});
test('Reject equidistant destinations, skipped immediate neighbors and duplicated routes',()=>{
 const f=site22();f.choose('open nearest available site link in toolbox, charts and markets');assert.match(f.status.textContent,/equally close/);
 for(const q of ['open immediate next site link in charts, live and markets','open available site link number 2 in charts, x charts and markets','open site link markets if exactly 2 of toolbox and calculators are available']){
  assert.ok(f.choose(q));assert.equal(f.timers.length,0);
 }
});
async function panels22(edit,expected,body='compare gold 15m vs silver 1h vs oil 4h'){
 const calls=[],env={now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 const p=await run('preview chart setup: '+body);assert.ok(p.ok,p.text);
 const r=await run('edit chart setup: '+edit);assert.equal(r.ok,!!expected,r.text);assert.deepEqual(calls,[]);
 const applied=await run('apply chart setup');assert.equal(applied.ok,!!expected,applied.text);
 if(!expected)return assert.deepEqual(calls,[]);
 assert.deepEqual(calls[0].list.map(x=>x.k+':'+x.tf),expected);
}
test('Assign all market positions while preserving intervals',async()=>{
 await panels22('assign panel markets silver, oil and gold respectively',['xag:15m','wtico:1h','xau:4h']);
 await panels22('assign panel markets silver and oil respectively',null);
});
test('Anchor intervals by an explicit panel and reject overflow',async()=>{
 await panels22('anchor intervals at panel 2 on 30m',['xau:5m','xag:30m','wtico:1h']);await panels22('anchor intervals at panel 2 on 1m',null);
});
test('Bound intervals and reject duplicate targets',async()=>{
 await panels22('bound panel intervals between 30m and 1h',['xau:30m','xag:1h','wtico:1h']);
 await panels22('bound panel intervals between 1h and 4h',null,'compare gold 15m vs gold 1h');
});
test('Fill missing intermediate intervals on one instrument',async()=>{
 await panels22('fill panel gaps for gold',['xau:15m','xau:1h','xag:4h','xau:30m'],'compare gold 15m vs gold 1h vs silver 4h');
 await panels22('fill panel gaps for gold',null,'compare gold 1m vs gold 4h');
});
test('Nearest panel per market rejects a tie',async()=>{
 const body='compare gold 15m vs gold 1h vs silver 4h';
 await panels22('keep nearest panel per market to 4h',['xau:1h','xag:4h'],body);await panels22('keep nearest panel per market to 30m',null,body);
});
test('Evenly distribute panel intervals only at exact supported steps',async()=>{
 await panels22('spread panel intervals from 1m to 1h',['xau:1m','xag:15m','wtico:1h']);
 await panels22('spread panel intervals from 1m to 4h',null);
 await panels22('spread panel intervals from 1m to 1h',null,'compare gold 15m vs silver 1h then add RSI 14');
});
async function comparison22(body='gold 15m vs gold 1h vs silver 4h'){
 const f={time:1000,calls:[]};
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(f.calls),desk:s=>{f.calls.push(s);return 'OK'}};
 f.run=q=>T.run(T.plan(q),env);const r=await f.run('preview chart setup: compare '+body);assert.ok(r.ok,r.text);return f;
}
for(const [op,pattern] of [
 ['shift limits',/2 lower or 2 higher/],
 ['interval gaps',/30m[\s\S]*Additional panels needed • 1/],
 ['bar ratios',/Panel 2 • 4:1\nPanel 3 • 16:1/]
])test('Inspect pending comparison '+op,async()=>{
 const f=await comparison22();const r=await f.run('show pending panel '+op);assert.ok(r.ok,r.text);assert.match(r.text,pattern);assert.deepEqual(f.calls,[]);
 assert.ok((await f.run('apply chart setup')).ok);assert.equal(f.calls.length,1);
});
for(const [gate,body,expected] of [
 ['count is 2','gold 15m vs silver 4h',['xau15m','xag4h']],
 ['markets are distinct','gold 15m vs oil 1h vs silver 4h',['xau15m','wtico1h','xag4h']],
 ['grid is complete','gold 15m vs gold 1h vs silver 15m vs silver 1h',['xau15m','xau1h','xag15m','xag1h']],
 ['panel 2 is silver 1h','gold 15m vs silver 1h',['xau15m','xag1h']],
 ['intervals between 15m and 1h','gold 15m vs silver 30m vs oil 1h',['xau15m','xag30m','wtico1h']]
])test('Comparison gate '+gate,async()=>{
 const q='apply panels if '+gate,f=await comparison22();const r=await f.run(q);assert.equal(r.ok,false,r.text);assert.deepEqual(f.calls,[]);
 const g=await comparison22(body);const applied=await g.run(q);assert.ok(applied.ok,applied.text);assert.equal(g.calls.length,1);
 assert.deepEqual(g.calls[0].list.map(p=>p.k+p.tf),expected);
});
test('Panel gates keep mixed setups inert and respect original expiry',async()=>{
 const f=await comparison22('gold 15m vs silver 1h then add RSI 14');assert.equal((await f.run('apply panels if count is 2')).ok,false);assert.deepEqual(f.calls,[]);
 const g=await comparison22();g.time+=119000;await g.run('show pending panel shift limits');g.time+=1000;
 assert.equal((await g.run('apply panels if count is 3')).ok,false);assert.deepEqual(g.calls,[]);
});
