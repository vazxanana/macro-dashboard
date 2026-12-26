import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const T=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function interrupted(tail,chart=false){
 const f={state:[],time:new Date(2026,11,26,12).getTime(),fail:2};
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(f.state),
 chart:(market,frame)=>env.desk({do:'chart',market,frame}),undesk:s=>{f.state=JSON.parse(s)},desk:s=>{if(chart?s.do==='chart'&&f.fail--===2:s.k==='zoom'&&!--f.fail)throw Error('failed');f.state.push(s);return 'OK'}};
 f.run=q=>T.run(T.plan(q),env);
 const result=await f.run((chart?'open gold 1h chart then ':'zoom in 4 times then ')+tail);assert.match(result.text,/unfinished chart action/);return f;
}
const preview='preview unfinished chart steps ';
test('recovery summary redacts layout names and retains expiry',async()=>{
 const f=await interrupted('save layout as Secret');f.time+=119000;
 const q='summarize unfinished chart steps',r=await f.run(q);
 assert.match(r.text,/view changes • 3\nlayout saves • 1\n1 second left/);assert.doesNotMatch(r.text,/Secret/);
 f.time+=1000;assert.equal((await f.run(q)).ok,false);
});
test('stop at the first save without executing later view actions',async()=>{
 const f=await interrupted('add RSI 14 then save layout as Secret then fit chart',true);
 assert.ok((await f.run(preview+'before saving')).ok);
 await f.run('apply chart setup');assert.deepEqual(f.state.map(s=>s.do),['chart','ind']);
});
test('stop before indicator changes',async()=>{
 const f=await interrupted('zoom in then add RSI 14',true);
 assert.ok((await f.run(preview+'before adding indicators')).ok);
 await f.run('apply chart setup');assert.deepEqual(f.state.map(s=>s.do),['chart','sight']);
});
test('skip pending view changes while retaining indicator and blocking changed saves',async()=>{
 const f=await interrupted('add RSI 14 then fit chart',true),q=preview+'without view changes';
 assert.ok((await f.run(q)).ok);await f.run('apply chart setup');assert.deepEqual(f.state.map(s=>s.do),['chart','ind']);
 const g=await interrupted('save layout as Secret');assert.equal((await g.run(q)).ok,false);
 assert.ok((await g.run('check chart recovery')).ok);
});
async function tour16(){
 const calls=[],env={now:Date.now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>'desk',desk:s=>{calls.push(s);return 'OK'},chart:(market,frame)=>{calls.push({market,frame});return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 await run('compare gold 15m and silver 4h and EURUSD 1h');calls.length=0;
 assert.ok((await run('preview matched markets across daily and 5m and return')).ok);
 return {calls,run,next:()=>run('apply next comparison')};
}
test('reorder a single pending panel row with undo and redo',async()=>{
 const f=await tour16(),q='order panels in comparison view 1 as ';
 assert.equal((await f.run(q+'2, 1 and 1')).ok,false);
 assert.ok((await f.run(q+'3, 1 and 2')).ok);
 assert.ok((await f.run('undo comparison edit')).ok);assert.ok((await f.run('redo comparison edit')).ok);
 assert.deepEqual(f.calls,[]);await f.next();assert.deepEqual(f.calls[0].list.map(p=>p.k),['eurusd','xau','xag']);
});
test('copy a reference panel without removing it or overflowing the destination',async()=>{
 const f=await tour16(),q='copy panel 2 from comparison view 1 to view ';
 assert.equal((await f.run(q+'3')).ok,false);assert.ok((await f.run(q+'2')).ok);
 assert.equal((await f.run(q+'2')).ok,false);await f.next();await f.next();
 assert.equal(f.calls[0].list.length,3);assert.deepEqual(f.calls[1].list[3],{k:'xag',tf:'1d'});
});
test('retime just one pending row, preserving original return',async()=>{
 const f=await tour16();assert.equal((await f.run('retime comparison view 3 to 4h')).ok,false);
 assert.ok((await f.run('retime comparison view 2 to 4h')).ok);
 await f.next();await f.next();await f.next();
 assert.deepEqual(f.calls.map(s=>s.list.map(p=>p.tf)),[['1d','1d','1d'],['4h','4h','4h'],['15m','4h','1h']]);
});
test('replace one market while preserving its interval and rejecting collisions',async()=>{
 const f=await tour16(),q='replace market in comparison view 1 panel 2 with ';
 for(const target of ['gold','unknown','silver and gold'])assert.equal((await f.run(q+target)).ok,false);
 assert.ok((await f.run(q+'GBPUSD')).ok);await f.next();
 assert.deepEqual(f.calls[0].list[1],{k:'gbpusd',tf:'1d'});
});
test('transpose by position despite mixed market order, preserving the return',async()=>{
 const f=await tour16();await f.run('order panels in comparison view 2 as 2, 1 and 3');
 assert.ok((await f.run('transpose comparison views')).ok);
 for(let i=0;i<4;i++)await f.next();
 assert.deepEqual(f.calls[0].list,[{k:'xau',tf:'1d'},{k:'xag',tf:'5m'}]);
 assert.deepEqual(f.calls[3].list.map(p=>p.tf),['15m','4h','1h']);
});
test('align all pending views against a chosen market order with original intervals',async()=>{
 const f=await tour16();await f.run('order panels in comparison view 2 as 2, 1 and 3');
 const q='match market order of comparison view ';
 assert.equal((await f.run(q+'3')).ok,false);assert.ok((await f.run(q+'2')).ok);
 await f.next();await f.next();
 for(const s of f.calls)assert.deepEqual(s.list.map(p=>p.k),['xag','xau','eurusd']);
 assert.deepEqual(f.calls.map(s=>s.list[0].tf),['1d','5m']);
});
test('column audit identifies missing positions and keeps uneven views intact',async()=>{
 const f=await tour16();await f.run('copy panel 2 from comparison view 1 to view 2');
 const r=await f.run('audit comparison columns');assert.match(r.text,/Column 4 .*missing in views 1$/);
 assert.match(r.text,/Column 1 .*2 intervals/);assert.deepEqual(f.calls,[]);
 assert.equal((await f.run('transpose comparison views')).ok,false);
 assert.equal((await f.run('queue comparison column 4')).ok,false);
 await f.next();assert.equal(f.calls[0].list.length,3);
});
test('queue a single column for review without replacing original views',async()=>{
 const f=await tour16();assert.ok((await f.run('queue comparison column 2')).ok);
 await f.next();await f.next();
 assert.deepEqual(f.calls[0].list,[{k:'xag',tf:'1d'},{k:'xag',tf:'5m'}]);
 assert.equal(f.calls[1].list.length,3);
});
test('side by side audit counts co-occurrence instead of simple market coverage',async()=>{
 const f=await tour16();await f.run('split comparison view 1 after panel 2');
 const q='audit side by side on daily';
 assert.match((await f.run(q)).text,/1d • 1 of 3 market pairs together/);
 assert.match((await f.run('audit side by side on 5m')).text,/3 of 3/);
 assert.equal((await f.run('audit side by side on 4h')).ok,false);
 assert.deepEqual(f.calls,[]);
});
test('complete missing pairs only for the chosen interval and retain return',async()=>{
 const f=await tour16();await f.run('split comparison view 1 after panel 2');await f.next();
 const q='append missing side by side on daily';assert.ok((await f.run(q)).ok);
 assert.equal((await f.run(q)).ok,false);assert.match((await f.run('audit side by side on daily')).text,/3 of 3/);
 for(let i=0;i<5;i++)await f.next();
 assert.deepEqual(f.calls.slice(3,5).map(s=>s.list.map(p=>p.k)),[['xau','eurusd'],['xag','eurusd']]);
 assert.deepEqual(f.calls[5].list.map(p=>p.tf),['15m','4h','1h']);
});
test('locate markets together across completed and pending views at equal intervals only',async()=>{
 const f=await tour16();const q='find gold and silver together';
 assert.match((await f.run(q)).text,/applied views none • pending views 1, 2$/);
 await f.next();assert.match((await f.run(q)).text,/applied views 1 • pending views 1$/);
 assert.equal((await f.run('find gold and gold together')).ok,false);
});
test('prioritize co-occurrence while skipping mixed intervals',async()=>{
 const f=await tour16();await f.run('swap panel 2 in comparison view 1 with panel 3 in view 2');
 const q='prioritize gold and silver together';
 assert.ok((await f.run(q)).ok);await f.next();
 assert.deepEqual(f.calls[0].list.map(p=>p.tf),['5m','5m','1d']);
 assert.equal((await f.run(q)).ok,false);
});
function history16(){
 const memory=new Map(),store=()=>({getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)});
 const f={time:new Date(2026,11,25,12).getTime(),calls:[]},b=T.brain('account',store,store,()=>f.time);
 f.record=(market,frame)=>b.observe([{do:'chart',market,frame}]);f.ask=q=>b.respond(q);f.ask('learn my habits');
 for(let i=0;i<3;i++){b.observe([{do:'chart',market:'xag',frame:'4h'}]);f.time+=86400000;}
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],
 onDesk:()=>true,snap:()=>JSON.stringify(f.calls),chart:(market,frame)=>{f.calls.push({market,frame});return 'OK'},desk:s=>{f.calls.push(s);f.onCall?.(s);return 'OK'}};
 f.run=q=>T.run(f.ask(q)?.steps||T.plan(q),env);return f;
}
async function replay16(command){
 const f=history16();assert.ok((await f.run('preview replays for chart records 1, 2 and 3')).ok);
 for(const edit of ['add to each replay RSI 14','add to replay 1 EMA 20/50','add to replay 2 EMA 20 and ATR 10',command]){
  const r=await f.run('edit chart setup: '+edit);assert.ok(r.ok,r.text);
 }
 assert.deepEqual(f.calls,[]);
 const rows=[];
 for(let i=0;i<3;i++){
  const start=f.calls.length,r=await f.run('apply next replay');assert.ok(r.ok,r.text);
  const calls=f.calls.slice(start);assert.equal(calls.filter(s=>s.do==='replay'&&!s.off).length,1);
  rows.push(calls.filter(s=>s.do==='ind').flatMap(s=>s.list.map(v=>v.t+v.n)));
 }
 return rows;
}
test('retain studies exclusive to one replay by exact period',async()=>{
 assert.deepEqual(await replay16('keep unique replay studies'),[['ema50'],['atr10'],[]]);
});
test('apply studies backed by a strict majority of pending replays',async()=>{
 assert.deepEqual(await replay16('use majority replay studies'),Array(3).fill(['rsi14','ema20']));
});
test('synchronize only one indicator family while leaving other additions alone',async()=>{
 assert.deepEqual(await replay16('match EMA periods to replay 1'),[['rsi14','ema20','ema50'],['rsi14','atr10','ema20','ema50'],['rsi14','ema20','ema50']]);
});
test('swap additions between selected replay starts without changing the third',async()=>{
 assert.deepEqual(await replay16('swap studies between replays 1 and 3'),[['rsi14'],['rsi14','ema20','atr10'],['rsi14','ema20','ema50']]);
});
test('a tied replay vote retains the pending setup and its deadline',async()=>{
 const f=history16();assert.ok((await f.run('preview replays for chart records 1 and 2')).ok);
 assert.ok((await f.run('edit chart setup: add to replay 1 EMA 20')).ok);
 f.time+=119000;
 assert.equal((await f.run('edit chart setup: use majority replay studies')).ok,false);
 assert.match((await f.run('compare replay studies')).text,/EMA 20/i);
 f.time+=1000;assert.equal((await f.run('apply next replay')).ok,false);
 assert.deepEqual(f.calls,[]);
});
async function calendar16(){
 const f=history16();f.record('xau','15m');
 const r=await f.run('preview replays for chart records 1, 2, 3 and 4');assert.ok(r.ok,r.text);
 f.edit=q=>f.run('edit chart setup: '+q);
 f.play=async n=>{
  assert.deepEqual(f.calls,[]);
  for(let i=0;i<n;i++){const result=await f.run('apply next replay');assert.ok(result.ok,result.text);}
  return f.calls.filter(s=>s.do==='replay'&&!s.off).map(s=>s.market+s.days);
 };
 return f;
}
test('alternate pending charts without losing studies on the moved start',async()=>{
 const f=await calendar16();await f.edit('add to replay 4 RSI 14');
 assert.ok((await f.edit('interleave replays by chart')).ok);
 assert.deepEqual(await f.play(2),['xag3','xau0']);assert.equal(f.calls.at(-1).list[0].t,'rsi');
});
test('retain earliest and latest dates for each chart including singletons',async()=>{
 const f=await calendar16();assert.ok((await f.edit('keep replay endpoints per chart')).ok);
 assert.deepEqual(await f.play(3),['xag3','xag1','xau0']);
});
test('calendar day selection ignores timezone and preserves preview on empty selection',async()=>{
 const f=await calendar16();assert.equal((await f.edit('keep replays on tuesday')).ok,false);
 assert.ok((await f.edit('keep replays on weekends')).ok);
 assert.deepEqual(await f.play(2),['xag2','xag1']);
});
test('thin each replay chart independently from the oldest date in original queue order',async()=>{
 const f=await calendar16();await f.edit('order replays 3, 4, 2 and 1');
 assert.equal((await f.edit('space replays at least 0 days apart')).ok,false);
 assert.ok((await f.edit('space replays at least 2 days apart')).ok);
 assert.deepEqual(await f.play(3),['xag1','xau0','xag3']);
});
async function levels16(values,cmd){
 const calls=[],env={now:Date.now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>'desk',desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 const initial=await run('preview chart setup: draw levels at '+values+' on gold 1h then save layout as Test');
 assert.ok(initial.ok,initial.text);
 const edit=await run('edit chart setup: '+cmd);assert.deepEqual(calls,[]);
 const apply=await run('apply chart setup');assert.equal(apply.ok,edit.ok,cmd);
 if(!edit.ok){assert.deepEqual(calls,[]);return null;}
 assert.deepEqual(calls[0].list,[{k:'xau',tf:'1h'}]);assert.equal(calls.at(-1).do,'layout');
 return calls.slice(1,-1).map(s=>s.price);
}
test('scale distances from an explicit pivot without rounding or crossing zero',async()=>{
 assert.deepEqual(await levels16('95, 100 and 108','scale levels around 100 by 1.5x'),[92.5,100,112]);
 assert.equal(await levels16('1 and 3','scale levels around 2 by 2x'),null);
});
test('map irregular descending anchors into a specified range exactly',async()=>{
 assert.deepEqual(await levels16('140, 110 and 100','fit levels between 1.1 and 1.2'),[1.2,1.125,1.1]);
 assert.equal(await levels16('1, 2 and 4','fit levels between 1 and 2'),null);
});
test('fill only aligned gaps and reject overlong price grids',async()=>{
 assert.deepEqual(await levels16('1.12, 1.11 and 1.08','fill level gaps every 0.01'),[1.12,1.11,1.1,1.09,1.08]);
 for(const step of ['0.00000001','0.03'])assert.equal(await levels16('1.12, 1.11 and 1.08','fill level gaps every '+step),null);
});
test('strict nearest bracket excludes pivot and requires levels on both sides',async()=>{
 assert.deepEqual(await levels16('90, 99, 100, 98 and 120','bracket levels around 100'),[99,120]);
 assert.equal(await levels16('99 and 100','bracket levels around 100'),null);
});
async function inspect16(values){
 const f={calls:[],time:Date.now()};
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>'desk',desk:s=>{f.calls.push(s);return 'OK'}};
 f.run=q=>T.run(T.plan(q),env);
 const r=await f.run('preview chart setup: draw levels at '+values+' on gold 1h');assert.ok(r.ok,r.text);
 return f;
}
test('compute adjacent gaps in price order while retaining drawing order',async()=>{
 const f=await inspect16('1.3, 1.05 and 1.1');
 assert.match((await f.run('show pending level gaps')).text,/1.05 → 1.1 • 0.05\n1.1 → 1.3 • 0.2/);
 assert.deepEqual(f.calls,[]);await f.run('apply chart setup');
 assert.deepEqual(f.calls.slice(1).map(s=>s.price),[1.3,1.05,1.1]);
});
test('report only misaligned levels at the supplied tick without changing the deadline',async()=>{
 const f=await inspect16('1.1, 1.125 and 1.2');f.time+=119000;
 assert.match((await f.run('check pending levels against tick 0.05')).text,/^Off tick • 1.125\n/);
 f.time+=1000;assert.equal((await f.run('apply chart setup')).ok,false);assert.deepEqual(f.calls,[]);
});
test('forecast rounding collisions and zero prices before changing the preview',async()=>{
 const f=await inspect16('0.1, 1.5 and 2.2');
 const r=await f.run('preview level snap to 1');
 assert.match(r.text,/1.5 → 2/);assert.match(r.text,/Collision/);assert.match(r.text,/Invalid price/);
 assert.equal((await f.run('preview level snap to 0')).ok,false);
 assert.ok((await f.run('apply chart setup')).ok);assert.deepEqual(f.calls.slice(1).map(s=>s.price),[0.1,1.5,2.2]);
});
test('measure signed distances to the supplied price at eight decimal precision',async()=>{
 const f=await inspect16('0.99999999, 1 and 1.00000001');
 assert.match((await f.run('measure pending levels from 1')).text,/• -0.00000001\n1 • 0\n1.00000001 • \+0.00000001/);
 assert.deepEqual(f.calls,[]);
});
async function studies16(command,studies='EMA 20/50 and SMA 50/100 and RSI 14'){
 const calls=[],env={now:Date.now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>'desk',desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 const initial=await run('preview chart setup: add '+studies+' to silver 1h');assert.ok(initial.ok,initial.text);
 const r=await run('edit chart setup: '+command);assert.deepEqual(calls,[]);
 const apply=await run('apply chart setup');assert.equal(apply.ok,r.ok,r.text);
 if(!r.ok){assert.deepEqual(calls,[]);return null;}
 assert.deepEqual(calls[0].list,[{k:'xag',tf:'1h'}]);
 return calls[1].list.map(v=>v.t+v.n);
}
test('compare two families at the union of their periods without duplicating shared periods',async()=>{
 const q='pair periods for EMA and SMA';
 assert.deepEqual(await studies16(q),['ema20','ema50','ema100','sma20','sma50','sma100','rsi14']);
 assert.equal(await studies16(q,'EMA 10/20/30 and SMA 40/50'),null);
});
test('isolate periods already present in both indicator families',async()=>{
 const q='keep shared periods for EMA and SMA';
 assert.deepEqual(await studies16(q),['ema50','sma50','rsi14']);
 assert.equal(await studies16(q,'EMA 10 and SMA 20'),null);
});
test('stable period ordering across families retains equal-period order',async()=>{
 assert.deepEqual(await studies16('sort studies by period ascending'),['rsi14','ema20','ema50','sma50','sma100']);
});
test('subdivide adjacent irregular study gaps without rounding or moving anchors',async()=>{
 const q='subdivide periods for EMA into 2 intervals';
 assert.deepEqual(await studies16(q,'EMA 10/20/50 and RSI 14'),['ema10','ema15','ema20','ema35','ema50','rsi14']);
 assert.equal(await studies16(q,'EMA 10/21/50'),null);
});
async function warning16(body){
 const calls=[],env={now:Date.now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>'desk',desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 const r=await run('preview chart setup: '+body);assert.ok(r.ok,r.text);
 const audit=await run('check chart setup');assert.ok(audit.ok,audit.text);assert.deepEqual(calls,[]);
 return r.text;
}
test('warn when a combined mark action overlaps an earlier period until a clear',async()=>{
 assert.match(await warning16('mark previous day then mark previous day and week'),/Step 2 repeats previous day marks from step 1/);
 assert.doesNotMatch(await warning16('mark previous day then remove marks then mark previous day'),/repeats previous/);
});
test('flag redundant switch settings without confusing a reversal with a repeat',async()=>{
 assert.match(await warning16('show structure then show structure'),/repeats the switch setting/);
 assert.doesNotMatch(await warning16('show structure then hide structure then show structure'),/repeats the switch setting/);
});
test('notice zoom direction changes but respect saved intermediate views',async()=>{
 assert.match(await warning16('zoom in twice then zoom out'),/Step 3 changes zoom direction after step 2/);
 assert.doesNotMatch(await warning16('zoom in then save layout as Close then zoom out'),/changes zoom direction/);
});
test('warn before a layout load following edits without a save',async()=>{
 assert.match(await warning16('add EMA 20 then load layout NY'),/loads a layout after chart edits beginning at step 1/);
 assert.doesNotMatch(await warning16('add EMA 20 then save layout as Original then load layout NY'),/loads a layout after/);
});
async function staged16(body){
 const calls=[],env={canGo:path=>path==='/#journal',now:Date.now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 const r=await run('preview chart setup: '+body);assert.ok(r.ok,r.text);
 const edit=async command=>{
  const result=await run('edit chart setup: '+command);assert.ok(result.ok,result.text);
  assert.deepEqual(calls,[]);const applied=await run('apply chart setup');assert.ok(applied.ok,applied.text);
 };
 return {run,edit,calls};
}
test('remove only overlapping day and week requests and retain redraws after a clear',async()=>{
 const f=await staged16('mark previous day then mark previous day and week then mark previous week then remove marks then mark previous week');
 await f.edit('deduplicate marks');
 assert.deepEqual(f.calls.map(s=>s.what||s.do),['day','week','unmark','week']);
});
test('drop repeated settings across studies while retaining intentional reversals and saved boundaries',async()=>{
 const f=await staged16('show structure then add RSI 14 then show structure then hide structure then save layout as NY then hide structure');
 await f.edit('remove repeated switch settings');
 assert.deepEqual(f.calls.map(s=>s.on??s.do),[true,'ind',false,'layout',false]);
});
test('cap consecutive zoom runs independently by direction and intervening steps',async()=>{
 const f=await staged16('zoom in 4 times then zoom out 3 times then fit chart then zoom out 3 times');
 await f.edit('limit zoom runs to 2');
 assert.deepEqual(f.calls.map(s=>s.k==='fit'?'fit':s.on),[true,true,false,false,'fit',false,false]);
});
test('pause before the first layout load while preserving remaining actions',async()=>{
 const f=await staged16('add EMA 20 then save layout as Test then load layout NY then fit chart');
 const q='apply chart setup before loading a layout';
 const r=await f.run(q);assert.ok(r.ok,r.text);
 assert.deepEqual(f.calls.map(s=>s.do),['ind','layout']);assert.equal(f.calls[1].save,true);
 assert.equal((await f.run(q)).ok,false);assert.equal(f.calls.length,2);
 assert.ok((await f.run('apply chart setup')).ok);assert.equal(f.calls[2].name,'NY');assert.equal(f.calls[3].k,'fit');
});
test('preview exactly the zoom group that the next action would apply',async()=>{
 const f=await staged16('zoom in 3 times then zoom out then fit chart');
 const r=await f.run('preview next chart group');
 assert.match(r.text,/3. Zoom in\n2 steps would remain/);assert.doesNotMatch(r.text,/Zoom out/);
 assert.deepEqual(f.calls,[]);await f.run('apply next chart group');assert.equal(f.calls.length,3);
});
test('recap completed steps only while a staged preview is still active',async()=>{
 const f=await staged16('zoom in twice then save layout as Secret then fit chart');
 await f.run('apply next chart group');await f.run('apply next chart step');
 const r=await f.run('show completed chart steps');
 assert.match(r.text,/3. Save layout\n3 completed • 1 pending/);assert.doesNotMatch(r.text,/Secret|Fit chart/);
 await f.run('apply chart setup');assert.equal(f.calls.length,4);
});
test('trace explicit targets through staged changes and avoid guessing a loaded layout',async()=>{
 const f=await staged16('add RSI 14 to gold 1h then zoom in then load layout Secret then fit chart');
 await f.run('apply next chart step');const r=await f.run('trace chart targets');
 assert.match(r.text,/Step 1 • Gold 1h/);assert.match(r.text,/Step 3 • loaded layout • target unknown/);
 assert.doesNotMatch(r.text,/Secret/);
});
test('trace pending saves and loads by anonymous layout identity',async()=>{
 const f=await staged16('save layout as Secret then save layout as Other then load layout Secret then save layout as Secret');
 const r=await f.run('audit layout sequence');
 assert.match(r.text,/Load layout 1 • follows save at step 1/);assert.match(r.text,/Save layout 1 • repeats save at step 1/);
 assert.doesNotMatch(r.text,/Secret|Other/);assert.deepEqual(f.calls,[]);
});
test('conditional application blocks the whole request for warnings and protected operations',async()=>{
 const q='apply chart setup if no warnings';
 for(const body of ['zoom in then fit chart','show structure then hide structure','add EMA 20 then remove marks','zoom in then save layout as Private','zoom in then open journal']){
  const f=await staged16(body),r=await f.run(q);
  assert.equal(r.ok,false,body);assert.equal(r.go,null);assert.deepEqual(f.calls,[]);
  assert.ok((await f.run('review chart setup')).ok);
 }
 const f=await staged16('zoom in twice then add RSI 14');
 assert.ok((await f.run(q)).ok);assert.equal(f.calls.length,3);
});
test('stop at earliest warning and still detect it across the applied boundary',async()=>{
 const f=await staged16('zoom in twice then fit chart then remove marks'),q='apply chart setup before first warning';
 assert.ok((await f.run(q)).ok);assert.equal(f.calls.length,2);
 assert.equal((await f.run(q)).ok,false);
 assert.equal((await f.run('apply chart setup if no warnings')).ok,false);
 assert.equal(f.calls.length,2);assert.ok((await f.run('review chart setup')).ok);
});
test('no matching boundary leaves clean drafts untouched',async()=>{
 const f=await staged16('add RSI 14 then zoom in');
 assert.equal((await f.run('apply chart setup before first warning')).ok,false);assert.deepEqual(f.calls,[]);
});
test('guard forecast identifies a protected step without exposing layout names or executing',async()=>{
 const f=await staged16('zoom in twice then save layout as Secret then fit chart');
 const r=await f.run('preview guarded chart setup');
 assert.match(r.text,/2 of 4\nStop at pending step 3/);assert.doesNotMatch(r.text,/Secret/);
 assert.deepEqual(f.calls,[]);await f.run('apply chart setup before first warning');assert.equal(f.calls.length,2);
});
test('staged audit carries prior indicator additions without repeating completed warnings',async()=>{
 const f=await staged16('zoom in then fit chart then add EMA 20 then add EMA 20');
 await f.run('apply chart setup through step 3');
 const r=await f.run('check chart setup');
 assert.match(r.text,/Pending step 1 .*adds the same studies again/);assert.doesNotMatch(r.text,/fits the chart/);
});
test('audit retains anonymous save relationships after applying a prefix',async()=>{
 const f=await staged16('save layout as Secret then load layout Secret then save layout as Secret');
 await f.run('apply next chart step');
 const r=await f.run('audit layout sequence');assert.match(r.text,/follows save at completed step 1/);
 assert.match((await f.run('check chart setup')).text,/same layout as completed step 1/);assert.doesNotMatch(r.text,/Secret/);
});
test('switch reversal remains visible after staging but resets on target change',async()=>{
 const f=await staged16('show structure then hide structure');
 await f.run('apply next chart step');assert.match((await f.run('check chart setup')).text,/reverses completed step 1/);
 const g=await staged16('show structure then hide structure on silver 1h');
 await g.run('apply next chart step');assert.doesNotMatch((await g.run('check chart setup')).text,/reverses/);
});
async function changes16(){
 const f={state:[],restores:0};
 const env={now:Date.now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(f.state),
 desk:s=>{f.state.push(s);return 'OK'},undesk:s=>{f.restores++;f.state=JSON.parse(s)}};
 f.run=q=>T.run(T.plan(q),env);
 for(const q of ['add RSI 14','mark yesterday','zoom in'])assert.ok((await f.run(q)).ok);
 return f;
}
test('find a category in both directions including mixed requests',async()=>{
 const f=await changes16();await f.run('add EMA 20 then mark yesterday');await f.run('undo chart change');
 const r=await f.run('find indicators in chart changes');
 assert.match(r.text,/Undo 3 • indicators\nRedo 1 • indicators \+ drawings/);
 assert.equal(f.restores,1);
});
test('preview the full path including collateral changes and draft loss',async()=>{
 const f=await changes16();await f.run('preview prep gold 1h');
 const r=await f.run('preview undo through indicators');
 assert.match(r.text,/1. views\n2. drawings\n3. indicators/);assert.match(r.text,/Would clear • preparation/);
 assert.equal((await f.run('undo through indicators')).ok,false);assert.equal(f.restores,0);
});
test('travel through a category in either direction with one restore per request',async()=>{
 const f=await changes16();assert.ok((await f.run('undo through drawings')).ok);assert.equal(f.state.length,1);
 assert.ok((await f.run('redo through views')).ok);assert.equal(f.state.length,3);assert.equal(f.restores,2);
 await f.run('add RSI 14 then mark yesterday');assert.equal((await f.run('undo through indicators')).ok,false);
 assert.equal(f.restores,2);
});
test('stop short of a matching category without consuming that change',async()=>{
 const f=await changes16();assert.ok((await f.run('undo until indicators')).ok);assert.equal(f.state.length,1);
 assert.equal((await f.run('undo until indicators')).ok,false);
 assert.ok((await f.run('redo until views')).ok);assert.equal(f.state.length,2);
 f.state.push('outside');assert.equal((await f.run('undo through drawings')).ok,false);assert.equal(f.restores,2);
});
test('preview clearing counts current, past and future without revealing names',async()=>{
 const f=await changes16();await f.run('save chart checkpoint Private');await f.run('undo chart change');
 const r=await f.run('preview clearing chart history');
 assert.match(r.text,/2 available to undo, 1 to redo/);assert.match(r.text,/including current • 3/);
 assert.doesNotMatch(r.text,/Private/);assert.equal(f.restores,1);assert.ok((await f.run('redo chart change')).ok);
});
test('archive every distinct history state and refuse collisions atomically',async()=>{
 const f=await changes16();await f.run('save chart checkpoint Test 2');await f.run('undo chart change');
 assert.equal((await f.run('archive chart history as Test')).ok,false);
 assert.doesNotMatch((await f.run('show chart checkpoints')).text,/Test 1/);
 assert.ok((await f.run('archive chart history as Full')).ok);
 assert.match((await f.run('preview clearing chart history')).text,/including current • 0/);
 assert.ok((await f.run('redo chart change')).ok);
});
test('protected clear requires every snapshot and preserves checkpoint restoration',async()=>{
 const f=await changes16(),q='clear chart history if protected';
 assert.equal((await f.run(q)).ok,false);await f.run('archive chart history as Reserve');
 assert.ok((await f.run(q)).ok);assert.equal((await f.run('undo chart change')).ok,false);
 assert.ok((await f.run('restore chart checkpoint Reserve 1')).ok);assert.deepEqual(f.state,[]);
});
test('clear only earlier changes while retaining redo metadata at the new origin',async()=>{
 const f=await changes16();await f.run('undo 2 chart changes');
 assert.ok((await f.run('clear chart undo only')).ok);assert.equal((await f.run('undo chart change')).ok,false);
 assert.match((await f.run('show chart change timeline')).text,/Redo 1 • drawings\nRedo 2 • views/);
 assert.ok((await f.run('redo through views')).ok);assert.equal(f.state.length,3);
});
function recurrence16(){
 const mem=new Map(),store=()=>({getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)});
 const f={time:new Date(2026,11,5,12).getTime(),calls:[]},b=T.brain('local',store,store,()=>f.time);
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(f.calls),desk:s=>{f.calls.push(s);return 'OK'}};
 f.ask=q=>b.respond(q);f.run=q=>T.run(f.ask(q)?.steps||T.plan(q),env);
 f.ask('learn my habits');
 for(let i=0;i<10;i++){
  if([0,2,3,5,7,9].includes(i))b.observe([{do:'chart',market:'xau',frame:'1h'}]);
  if([2,3,7].includes(i))f.ask('log mistake private lapse');
  f.time+=86400000;
 }
 f.starts=async n=>{
  for(let i=0;i<n;i++){const r=await f.run('apply next replay');assert.ok(r.ok,r.text);}
  assert.doesNotMatch(JSON.stringify(f.calls),/private/);
  return f.calls.filter(x=>x.do==='replay'&&!x.off).map(x=>x.days);
 };
 return f;
}
test('separate elapsed time from observed chart days between label recurrences',()=>{
 const f=recurrence16(),q='review recurrence gaps for mistake 2 on gold 1h',r=f.ask(q);
 assert.match(r.text,/calendar days apart 4 • intervening recorded chart days 1/);assert.doesNotMatch(r.text,/private/);
 f.ask('exclude gold from chart learning');assert.doesNotMatch(f.ask(q).text,/calendar days apart/);
});
test('count consecutive calendar days and split at missing dates',()=>{
 const f=recurrence16(),r=f.ask('review logged runs for mistake 2 on gold 1h');
 assert.match(r.text,/2026-12-07 → 2026-12-08 • 2\n2026-12-12 • 1/);assert.doesNotMatch(r.text,/private/);
});
test('preview first and last dates with both records omitting intermediate matches',async()=>{
 const f=recurrence16();assert.ok((await f.run('preview recurrence endpoints for mistake 2 on gold 1h')).ok);
 assert.deepEqual(await f.starts(2),[8,3]);
});
test('nearest contrasts skip other logged days and require matching records on both sides',async()=>{
 const f=recurrence16(),q='preview nearest contrasts for mistake 2 on gold 1h';
 assert.ok((await f.run(q)).ok);assert.deepEqual(await f.starts(3),[10,7,5]);
 const g=recurrence16();await g.run(q);g.ask('correct mistake 1 different');
 assert.equal((await g.run('apply next replay')).ok,false);assert.deepEqual(g.calls,[]);
 g.ask('pause learning');assert.equal(g.ask(q).steps,undefined);
 assert.equal(g.ask('preview paired replays for mistake 2 on gold 1h').steps,undefined);
});
function reminders16(){
 const mem=new Map(),store=()=>({getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)});
 const f={time:new Date(2026,11,5,12).getTime(),calls:[]},b=T.brain('member',store,store,()=>f.time);
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(f.calls),desk:s=>{f.calls.push(s);return 'OK'}};
 f.ask=q=>b.respond(q);f.run=q=>T.run(f.ask(q)?.steps||T.plan(q),env);
 f.open=()=>b.observe([{do:'chart',market:'xau',frame:'1h'}],{ok:true});
 f.ask('learn my habits');f.ask('enable chart mistake reminders');f.ask('when I rush, remind me to check my checklist');
 for(let i=0;i<10;i++){
  if([0,1,4,6,9].includes(i))f.open();
  if([1,6,9].includes(i))f.ask('log mistake rush');
  f.time+=86400000;
 }
 return f;
}
test('private reminder eligibility check does not consume a hint or open a chart',()=>{
 const f=reminders16(),q='check chart reminders for gold 1h',r=f.ask(q);
 assert.ok(r.private);assert.match(r.text,/eligible/);assert.doesNotMatch(r.text,/checklist|rush/);
 assert.match(f.ask('check chart reminders for gold 4h').text,/0 of 3/);
 assert.match(f.open(),/review chart reminder/);assert.match(f.ask(q).text,/Already recorded/);assert.deepEqual(f.calls,[]);
});
test('chart reminder pause list expires and honors discreet settings',()=>{
 const f=reminders16(),q='show paused chart reminders';f.open();f.ask('mute reminders for this chart');
 const r=f.ask(q);assert.ok(r.private);assert.match(r.text,/Gold 1h • paused through 2026-12-21/);
 f.ask('use planning only recaps');assert.doesNotMatch(f.ask(q).text,/Gold/);
 const g=reminders16();g.open();g.ask('mute reminders for this chart');g.time+=7*86400000;assert.doesNotMatch(g.ask(q).text,/Gold/);
});
test('compare full weeks excluding today without repeating the saved label',()=>{
 const f=reminders16();f.open();const r=f.ask('compare chart reminder weeks');
 assert.ok(r.private);assert.match(r.text,/2 of 3 chart days\nPrevious 7 full days • 1 of 2/);assert.doesNotMatch(r.text,/rush|checklist/);
});
test('replay only chart days without the reminder label and revalidate before continuing',async()=>{
 const f=reminders16();f.open();assert.ok((await f.run('preview chart reminder exceptions')).ok);
 await f.run('apply next replay');assert.equal(f.calls.find(s=>s.do==='replay').days,6);
 f.ask('pause response 1');assert.equal((await f.run('apply next replay')).ok,false);
 assert.doesNotMatch(JSON.stringify(f.calls),/rush|checklist/);
});
function joint16(){
 const mem=new Map(),store=()=>({getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)});
 const f={time:new Date(2026,11,5,12).getTime(),calls:[]},b=T.brain('account',store,store,()=>f.time);
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(f.calls),desk:s=>{f.calls.push(s);return 'OK'}};
 f.ask=q=>b.respond(q);f.run=q=>T.run(f.ask(q)?.steps||T.plan(q),env);
 f.ask('learn my habits');f.ask('add goal private objective');f.ask('link chart for goal 1 to gold 1h');
 for(let i=0;i<6;i++){
  b.observe([{do:'chart',market:'xau',frame:i===5?'4h':'1h'}]);
  if([0,2,4,5].includes(i))f.ask('worked on goal 1');
  if([1,2,4,5].includes(i))f.ask('log mistake private lapse');
  f.time+=86400000;
 }
 f.days=()=>f.calls.filter(s=>s.do==='replay'&&!s.off).map(s=>s.days);
 return f;
}
test('joint evidence uses exact linked chart only, with no private labels',()=>{
 const f=joint16(),q='review overlap for goal 1 and mistake 2',r=f.ask(q);
 assert.ok(r.private);assert.match(r.text,/Both logs • 2\nProgress only • 1\nMistake label only • 1\nNeither logged • 1/);
 assert.doesNotMatch(r.text,/private/);f.ask('exclude gold from chart learning');assert.doesNotMatch(f.ask(q).text,/Both logs/);
});
test('weekly comparison groups partial weeks by calendar Monday',()=>{
 const r=joint16().ask('review weeks for goal 1 and mistake 2');
 assert.match(r.text,/2026-12-07 • chart 3 • progress 2 • both 2\n2026-11-30 • chart 2 • progress 1 • both 0/);
});
test('joint replays select only shared dates and invalidate on goal relinking',async()=>{
 const f=joint16(),q='preview shared replays for goal 1 and mistake 2';
 assert.ok((await f.run(q)).ok);await f.run('apply next replay');await f.run('apply next replay');
 assert.deepEqual(f.days(),[2,4]);assert.doesNotMatch(JSON.stringify(f.calls),/private/);
 const g=joint16();await g.run(q);g.ask('unlink chart for goal 1');assert.equal((await g.run('apply next replay')).ok,false);
});
test('contrast requires earlier progress on the same chart and rechecks mistake corrections',async()=>{
 const f=joint16(),q='preview progress contrast for goal 1 and mistake 3';
 assert.ok((await f.run(q)).ok);await f.run('apply next replay');assert.deepEqual(f.days(),[6]);
 f.ask('correct mistake 3 other');assert.equal((await f.run('apply next replay')).ok,false);
 const g=joint16();assert.equal(g.ask('preview progress contrast for goal 1 and mistake 1').steps,undefined);
});
function notes16(){
 const data=new Map(),disk={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 const f={time:new Date(2026,11,5,12).getTime(),calls:[],allowed:true};
 const brain=T.brain('local',()=>disk,()=>disk,()=>f.time);
 f.say=q=>brain.respond(q);f.record=(market='xau',frame='1h')=>brain.observe([{do:'chart',market,frame}],{ok:true});
 f.say('learn my habits');
 const reader=T.sourceReader({clock:()=>f.time,storage:()=>disk,allowed:()=>f.allowed,resolve:q=>brain.referenceSubject(q),paint:view=>f.view=view,
 lookup:async req=>{f.calls.push(req.prompt);return {references:[{file:'Synthetic',excerpt:req.prompt+' example.',offset:0}]};}});
 f.change=async q=>{assert.ok(reader.handle(q+' in my notes search'));await new Promise(r=>setImmediate(r));return f.view};
 f.ask=async q=>{assert.ok(reader.handle('check my notes for '+q));await new Promise(r=>setImmediate(r));return f.view};
 return f;
}
test('a single chart on the selected mistake date can supply a private notes query, ambiguity blocks lookup',async()=>{
 const f=notes16(),q='levels on chart on mistake day 1';
 f.record();f.say('log mistake private lapse');await f.ask(q);
 f.record('xag');await f.ask(q);await f.ask('chart on mistake day 8');assert.deepEqual(f.calls,['gold 1h levels']);
});
test('match recurring chart by distinct logged days without sending the label or accepting ties',async()=>{
 const f=notes16(),q='recurring chart for mistake 1';
 for(let i=0;i<2;i++){f.record();f.record('xag');f.say('log mistake private lapse');f.time+=86400000;}
 await f.ask(q);assert.deepEqual(f.calls,[]);f.record('xag');f.say('log mistake private lapse');await f.ask(q);
 f.say('pause learning');await f.ask(q);assert.deepEqual(f.calls,['silver 1h']);
});
test('weekday notes use earlier matching weekdays only',async()=>{
 const f=notes16(),q='trend on my usual chart for this weekday';
 f.record();f.time+=7*86400000;f.record();await f.ask(q);assert.deepEqual(f.calls,[]);
 f.time+=7*86400000;await f.ask(q);f.say('exclude gold from chart learning');await f.ask(q);
 assert.deepEqual(f.calls,['gold 1h trend']);
});
test('chart reminder lookup sends only the eligible market and interval within two minutes',async()=>{
 const f=notes16(),q='my chart reminder';
 f.say('enable chart mistake reminders');f.say('when I rush, remind me to check my checklist');
 for(let i=0;i<3;i++){f.record();f.say('log mistake rush');f.time+=86400000;}
 assert.match(f.record(),/review chart reminder/);await f.ask(q);
 f.time+=120000;await f.ask(q);assert.deepEqual(f.calls,['gold 1h']);
});
test('inspect explicit chart pairings without another request or source content',async()=>{
 const f=notes16();await f.ask('London gold 1h and silver 4h trend');
 const view=await f.change('list charts');assert.match(JSON.stringify(view),/1\. gold 1h.*2\. silver 4h/);
 assert.doesNotMatch(JSON.stringify(view),/Synthetic|example/);assert.equal(f.calls.length,1);
});
test('keep one chart and shared session and analysis, rejecting a missing number',async()=>{
 const f=notes16();await f.ask('London gold 1h and silver 4h trend');
 await f.change('keep chart 3');await f.change('keep chart 2');
 assert.equal(f.calls.length,2);assert.equal(f.calls.at(-1),'london silver 4h trend');
});
test('swap two chart intervals without exchanging markets or changing the subject',async()=>{
 const f=notes16();await f.ask('gold 15m and silver daily levels');await f.change('swap chart intervals');
 assert.equal(f.calls.at(-1),'gold 1d and silver 15m levels');
});
test('retime every explicit pair together while rejecting collapsed charts and expired searches',async()=>{
 const f=notes16();await f.ask('gold 1h and gold 4h');await f.change('set all chart intervals to 15m');
 assert.equal(f.calls.length,1);await f.ask('gold 1h and silver 4h and EURUSD daily');
 await f.change('set all chart intervals to 30m');assert.equal(f.calls.at(-1),'gold 30m and silver 30m and eurusd 30m');
 f.time+=300001;await f.change('keep chart 2');assert.equal(f.calls.length,3);
});
async function evidence16(subject,wrong,right){
 const reader=T.sourceReader({clock:Date.now,storage:()=>({getItem:()=>null}),allowed:()=>true,paint:v=>view=v,
 lookup:async()=>({references:[{file:'Wrong',excerpt:wrong,offset:0},{file:'Right',excerpt:right,offset:0}]})});
 let view;assert.ok(reader.handle('check my notes for '+subject));await new Promise(r=>setImmediate(r));
 assert.equal(view.rows.length,1,JSON.stringify(view.rows));assert.match(JSON.stringify(view.rows),/Right/);
}
test('one common interval must actually belong to both explicit chart pairs',async()=>{
 await evidence16('gold 1h and silver 1h','Gold 1h and silver 4h.','Silver 1h and gold 1h.');
});
test('two explicit frames for one instrument cannot borrow another instrument’s timeframe',async()=>{
 await evidence16('gold 1h and gold 4h','Gold 1h and silver 4h.','Gold 4h and gold 1h.');
});
test('interval-first chart comparisons bind frames even when the evidence reverses notation',async()=>{
 await evidence16('1h gold and 4h silver','4h gold and 1h silver.','Gold on 1h and silver on 4h.');
});
test('prevent evidence borrowing a different market’s moving average period',async()=>{
 await evidence16('gold EMA 20 and silver EMA 50','Gold EMA 50 and silver EMA 20.','Silver EMA 50 and gold EMA 20.');
});
test('ignore accidental pairs spanning adjacent chart columns',async()=>{
 await evidence16('gold 1h and silver 1h','Gold 1h and EURUSD 1h silver 4h.','Gold 1h silver 1h.');
});
test('separate reading types across timeframes even for a single market',async()=>{
 await evidence16('gold 1h trend and 4h levels','Gold 1h levels and 4h trend.','Gold 1h trend and 4h levels.');
});
test('bind explicit periods to thresholds for two readings of a single study family',async()=>{
 await evidence16('RSI 14 above 60 and RSI 7 below 40','RSI 7 above 60 and RSI 14 below 40.','RSI 7 < 40 and RSI 14 > 60.');
});
test('distinguish session assignments across two markets',async()=>{
 await evidence16('gold during London and silver during New York','Gold during New York and silver during London.','Silver in the New York session and gold during London.');
});
test('tie written replay dates to their respective markets',async()=>{
 await evidence16('gold on 2026-12-01 and silver on 2026-12-02','Gold on 2026-12-02 and silver on 2026-12-01.','Silver on 2026-12-02 and gold on 2026-12-01.');
});
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
function depart16(){
 const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const code=source.slice(source.indexOf(' let pendingDeparture='),source.indexOf(' async function doSteps('));
 const f={time:100,buttons:[],timers:[],visits:[],raw:'mine',allowed:true};
 const ctx={disposed:false,identityReady:true,busy:false,carryKey:'account',status:{},input:{value:''},document:{hidden:false},
 Date:{now:()=>f.time},location:{href:'current',assign:t=>f.visits.push(t)},setTimeout:fn=>f.timers.push(fn),
 element:(tag,c,textContent)=>({textContent,remove(){this.removed=true}}),feedback:{append:b=>f.buttons.push(b)},
 sessionStorage:{getItem:()=>f.raw,removeItem:()=>{f.raw=null}},linkAllows:()=>f.allowed,petWorld:{canGo:()=>f.allowed}};
 const events=new Map();
 ctx.root={};ctx.document.addEventListener=(type,fn)=>events.set(type,fn);
 ctx.document.removeEventListener=(type,fn)=>{if(events.get(type)===fn)events.delete(type)};
 ctx.document.querySelector=q=>q==='dialog[open]'&&f.dialog;
 f.emit=(type,event={})=>events.get(type)?.(event);f.events=events;
 f.ctx=ctx;f.queue=runInNewContext(code+'\nqueueDeparture',ctx);f.queue('/pro','current','mine');return f;
}
test('Escape cancels a paused departure, preserving IME and removing event handlers',()=>{
 const f=depart16();f.buttons[0].onclick();
 f.emit('keydown',{key:'Escape',isComposing:true});assert.equal(f.raw,'mine');
 let prevented=false;
 f.emit('keydown',{key:'Escape',composedPath:()=>[f.ctx.root],preventDefault:()=>{prevented=true}});
 f.buttons[0].onclick();assert.equal(prevented,true);assert.deepEqual(f.visits,[]);assert.equal(f.events.size,0);
});
test('a real page edit during the navigation delay cancels it without reading the field',()=>{
 const f=depart16();f.emit('input',{isTrusted:false});assert.equal(f.raw,'mine');
 f.emit('input',{isTrusted:true,get target(){throw Error('do not inspect');}});
 f.timers[0]();assert.equal(f.raw,null);assert.deepEqual(f.visits,[]);assert.match(f.ctx.status.textContent,/edit/);
});
test('brief tab switch cancels navigation even if visible again before timer fires',()=>{
 const f=depart16();f.ctx.document.hidden=true;f.emit('visibilitychange');f.ctx.document.hidden=false;
 f.timers[0]();assert.deepEqual(f.visits,[]);assert.equal(f.events.size,0);
});
test('a native dialog blocks departure and leaves a newer handoff intact',()=>{
 const f=depart16();f.dialog=true;f.raw='newer';f.timers[0]();
 assert.deepEqual(f.visits,[]);assert.equal(f.raw,'newer');assert.match(f.ctx.status.textContent,/dialog/);
 const g=depart16();g.timers[0]();assert.equal(g.events.size,0);assert.deepEqual(g.visits,['/pro']);
});
function site16(){
 const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const code=src.slice(src.indexOf('const pages='),src.indexOf('function displayContext('))+src.slice(src.indexOf(' let pendingDeparture='),src.indexOf(' async function doSteps('));
 const f={buttons:[],visits:[],timers:[],links:[],status:{},input:{value:'open markets'}};
 f.link=(pathname,blocked='')=>f.links.push({origin:'local',pathname,closest:q=>blocked&&q.includes(blocked)?{}:null,getClientRects:()=>[{}]});
 f.link('/markets');f.link('/toolbox');
 const ctx={disposed:false,identityReady:true,busy:false,document:{querySelectorAll:()=>f.links,hidden:false},getComputedStyle:()=>({visibility:'visible'}),
 location:{origin:'local',href:'local/pro',pathname:'/pro',assign:t=>f.visits.push(t)},setTimeout:fn=>f.timers.push(fn),
 element:(tag,c,textContent)=>({textContent,remove(){}}),feedback:{append:b=>f.buttons.push(b)},clearRecovery:()=>{},input:f.input,status:f.status,petWorld:{canGo:path=>path!==f.denied}};
 f.choose=runInNewContext(code+'\nsiteChoices',ctx);return f;
}
test('list live site routes once per destination and respect access',()=>{
 const f=site16();f.link('/pro');f.link('/backtest','inert');f.link('/live');f.denied='/live';
 assert.ok(f.choose('show available site links'));assert.equal(f.status.textContent,'Available site links • markets, toolbox');
 assert.deepEqual(f.timers,[]);
});
test('check requested site links without scheduling navigation',()=>{
 const f=site16();assert.ok(f.choose('check site links for charts, calculator, toolbox and live'));
 assert.equal(f.status.textContent,'charts • current page\ncalculator • available\nlive • unavailable');assert.deepEqual(f.timers,[]);
});
test('ordered site fallback validates every choice and rechecks the selected link at departure',()=>{
 for(const changed of [true,false]){
  const f=site16(),q='open first available site link from ';
  f.choose(q+'markets and unknown');assert.deepEqual(f.timers,[]);
  f.denied='/markets';assert.ok(f.choose(q+'markets, toolbox and live'));assert.deepEqual(f.visits,[]);
  if(changed)f.denied='/toolbox';f.timers[0]();assert.deepEqual(f.visits,changed?[]:['/toolbox']);
 }
});
test('preview priority route without scheduling or committing to stale permissions',()=>{
 const f=site16();f.denied='/markets';
 assert.ok(f.choose('preview first available site link from markets and toolbox'));
 assert.match(f.status.textContent,/First available • toolbox/);assert.deepEqual(f.timers,[]);
 f.denied=null;f.choose('open first available site link from markets and toolbox');f.timers[0]();
 assert.deepEqual(f.visits,['/markets']);
});
test('require exactly one accessible destination including at departure, collapsing aliases',()=>{
 const q='open only available site link from markets, toolbox and calculator';
 const f=site16();f.choose(q);assert.match(f.status.textContent,/Several/);assert.deepEqual(f.timers,[]);
 for(const changed of [true,false]){
  const g=site16();g.denied='/markets';g.choose(q);if(changed)g.denied=null;g.timers[0]();
  assert.deepEqual(g.visits,changed?[]:['/toolbox']);
 }
});
test('require companion routes to stay available before starting a multi-page workflow',()=>{
 const q='open site link markets if available with toolbox and live';
 for(const changed of [true,false]){
  const f=site16();f.choose(q);assert.deepEqual(f.timers,[]);f.link('/live');f.choose(q);
  if(changed)f.links.pop();f.timers[0]();assert.deepEqual(f.visits,changed?[]:['/markets']);
 }
});
