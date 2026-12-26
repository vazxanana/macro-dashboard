import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const T=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function simulate18(q){
 const steps=T.plan(q),calls=[];
 assert.ok(steps,q);
 const result=await T.run(steps,{now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}});
 return {steps,calls,result};
}
async function grid18(q,expected){
 const {calls,result}=await simulate18(q);
 assert.equal(result.ok,true,q);assert.equal(calls.length,1);assert.equal(calls[0].do,'charts');
 assert.deepEqual(calls[0].list.map(p=>p.k+' '+p.tf),expected);
}
async function refuse18(q){
 const {steps,calls}=await simulate18(q);assert.equal(steps[0].do,'gridIssue',q);assert.deepEqual(calls,[]);
}
test('inherit the immediately preceding explicit interval without guessing when none exists',async()=>{
 await grid18('compare gold 15m vs silver 1h vs oil same interval',['xau 15m','xag 1h','wtico 1h']);
 await refuse18('compare gold vs silver same interval');
});
test('mirror two timeframes across a named second market and enforce panel capacity',async()=>{
 await grid18('compare gold 15m and 1h vs silver on the same intervals',['xau 15m','xau 1h','xag 15m','xag 1h']);
 await refuse18('compare gold 15m and 1h and 4h vs silver on the same intervals');
 await refuse18('compare gold 15m and 1h vs gold on the same intervals');
});
test('apply an explicit exception only to an included market and preserve order',async()=>{
 await grid18('compare gold and silver and oil on 1h except silver on 4h',['xau 1h','xag 4h','wtico 1h']);
 await refuse18('compare gold and silver on 1h except oil on 4h');
});
test('step up or down the supported interval ladder and refuse requests beyond its edges',async()=>{
 await grid18('compare gold 1h vs silver one interval lower',['xau 1h','xag 30m']);
 await grid18('compare gold 4h vs oil one interval higher',['xau 4h','wtico 1d']);
 await refuse18('compare gold 1m vs silver one interval lower');
 await refuse18('compare gold weekly vs silver one interval higher');
});
test('exclude selected intermediate intervals before enforcing grid capacity',async()=>{
 await grid18('compare gold across intervals from 15m to daily except 30m',['xau 15m','xau 1h','xau 4h','xau 1d']);
 await grid18('compare gold and silver across intervals from 1h to 15m except 30m',['xau 1h','xau 15m','xag 1h','xag 15m']);
 await refuse18('compare gold across intervals from 15m to 1h except 4h');
 await refuse18('compare gold across intervals from 15m to 1h except 15m and 30m');
});
test('sample alternate supported intervals only when both requested endpoints are reachable',async()=>{
 await grid18('compare gold across every other interval from 15m to daily',['xau 15m','xau 1h','xau 1d']);
 await grid18('compare silver across every other interval from 4h to 5m',['xag 4h','xag 30m','xag 5m']);
 await refuse18('compare gold across every other interval from 15m to 4h');
});
test('center a three-panel view on an explicit interval without inventing an edge neighbor',async()=>{
 await grid18('compare gold 1h with adjacent intervals',['xau 30m','xau 1h','xau 4h']);
 await refuse18('compare gold 1m with adjacent intervals');
 await refuse18('compare gold weekly with adjacent intervals');
});
test('expand a named chart by a count of higher or lower intervals and enforce the four-panel limit',async()=>{
 await grid18('compare gold 15m and next two higher intervals',['xau 15m','xau 30m','xau 1h']);
 await grid18('compare silver 1h and the next 3 lower intervals',['xag 1h','xag 30m','xag 15m','xag 5m']);
 await refuse18('compare gold 1h and next 4 lower intervals');
 await refuse18('compare gold daily and next two higher intervals');
});
async function sequence18(tail,base='compare gold 15m vs silver 1h vs oil 4h'){
 const calls=[],steps=T.plan(base+' then '+tail);
 const result=await T.run(steps,{now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'fixed',
  desk:s=>{calls.push(s);return 'OK'},ask:s=>{calls.push(s);return 'Reading available'}});
 return {calls,result,steps};
}
test('resolve market readings against a numbered panel instead of the first market',async()=>{
 const f=await sequence18('show trend for panel 2 then show levels for panel 3');
 assert.equal(f.result.ok,true);assert.deepEqual(f.calls.slice(1),[{market:'xag',intent:'trend'},{market:'wtico',intent:'levels'}]);
 const g=await sequence18('show trend for panel 4');assert.equal(g.result.ok,false);assert.deepEqual(g.calls,[]);
});
test('read every market once even when each spans multiple timeframes',async()=>{
 const over=await sequence18('show price for each market then '.repeat(5)+'save layout test');
 assert.deepEqual(over.calls,[]);assert.match(over.result.text,/16 actions/);
 const f=await sequence18('show price for each market','compare gold 15m and 1h vs silver on the same intervals');
 assert.equal(f.result.ok,true);assert.deepEqual(f.calls.slice(1).map(x=>x.market),['xau','xag']);
});
test('read selected panels in user order and reject repeated panel numbers',async()=>{
 const f=await sequence18('show news for panels 3 and 1');
 assert.equal(f.result.ok,true);assert.deepEqual(f.calls.slice(1).map(x=>[x.market,x.period]),[['wtico','today'],['xau','today']]);
 const g=await sequence18('show price for panels 1 and 1');assert.deepEqual(g.calls,[]);
});
test('isolate an explicit comparison panel as a single chart and invalidate old panel numbers',async()=>{
 const f=await sequence18('isolate panel 2');assert.equal(f.result.ok,true);
 assert.deepEqual(f.calls[1].list,[{k:'xag',tf:'1h'}]);
 const g=await sequence18('isolate panel 2 then show price for panel 3');assert.deepEqual(g.calls,[]);
});
test('rank comparisons by explicit duration and stop before acting when shortest is tied',async()=>{
 const f=await sequence18('show trend for the longest panel then isolate the shortest panel');
 assert.equal(f.result.ok,true);assert.equal(f.calls[1].market,'wtico');assert.deepEqual(f.calls[2].list,[{k:'xau',tf:'15m'}]);
 const g=await sequence18('isolate the shortest panel','compare gold 15m vs silver 15m vs oil 4h');
 assert.match(g.result.text,/panel 1 or 2/);assert.deepEqual(g.calls,[]);
});
test('resolve descriptive panel references and disambiguate a repeated instrument by interval',async()=>{
 const base='compare gold 15m and 1h vs silver on the same intervals';
 const f=await sequence18('isolate the silver 1h panel',base);
 assert.deepEqual(f.calls[1].list,[{k:'xag',tf:'1h'}]);
 const g=await sequence18('show trend for the silver panel',base);
 assert.match(g.result.text,/panel 3 or 4/);assert.deepEqual(g.calls,[]);
 const h=await sequence18('show trend for the 1h panel');assert.equal(h.calls[1].market,'xag');
});
test('exclude numbered panels before deduplicating requested market readings',async()=>{
 const f=await sequence18('show price for all panels except panel 2');
 assert.deepEqual(f.calls.slice(1).map(x=>x.market),['xau','wtico']);
 const g=await sequence18('show trend for all panels except panels 1 and 2 and 3');assert.deepEqual(g.calls,[]);
});
test('reduce comparison in requested order then rebase later numbers to the new layout',async()=>{
 const f=await sequence18('keep panels 3 and 1 then show price for panel 2');
 assert.equal(f.result.ok,true);assert.deepEqual(f.calls[1].list,[{k:'wtico',tf:'4h'},{k:'xau',tf:'15m'}]);
 assert.equal(f.calls[2].market,'xau');
 const g=await sequence18('keep panels 3 and 1 then show price for panel 3');assert.deepEqual(g.calls,[]);
});
test('request multiple reading types for each market in a single comparison follow-up',async()=>{
 const f=await sequence18('show price and trend for each market');
 assert.equal(f.result.ok,true);assert.deepEqual(f.calls.slice(1).map(x=>x.market+' '+x.intent),['xau price','xau trend','xag price','xag trend','wtico price','wtico trend']);
 const g=await sequence18('show price and unknown for each market');assert.deepEqual(g.calls,[]);
});
test('apply explicit news horizons without silently falling back to today',async()=>{
 const f=await sequence18('show news tomorrow and news this week for panel 2');
 assert.equal(f.result.ok,true);assert.deepEqual(f.calls.slice(1).map(x=>[x.market,x.period]),[['xag','tomorrow'],['xag','week']]);
 const g=await sequence18('show news next year for panel 2');assert.deepEqual(g.calls,[]);
});
test('pair individual readings to the specified panel order and reject uneven mappings',async()=>{
 const f=await sequence18('show trend and levels for panels 3 and 2 respectively');
 assert.deepEqual(f.calls.slice(1),[{market:'wtico',intent:'trend'},{market:'xag',intent:'levels'}]);
 const g=await sequence18('show trend and levels for panels 1 and 2 and 3 respectively');assert.deepEqual(g.calls,[]);
});
test('isolate one comparison chart with validated indicators and reject bad periods before any selection',async()=>{
 const f=await sequence18('isolate panel 2 with RSI 14 and EMA 20');
 assert.equal(f.result.ok,true);assert.deepEqual(f.calls[1].list,[{k:'xag',tf:'1h'}]);
 assert.deepEqual(f.calls[2],{do:'ind',list:[{t:'ema',n:20},{t:'rsi',n:14}]});
 const g=await sequence18('isolate panel 2 with RSI 0');assert.deepEqual(g.calls,[]);
});
test('same panels references the previous reading selection in its requested order',async()=>{
 const f=await sequence18('show price for panels 3 and 1 then show trend for the same panels');
 assert.equal(f.result.ok,true);assert.deepEqual(f.calls.slice(1).map(x=>x.market),['wtico','xau','wtico','xau']);
 const g=await sequence18('show price for the same panels');assert.deepEqual(g.calls,[]);
});
test('other markets excludes all intervals for a previously covered instrument',async()=>{
 const f=await sequence18('show price for panel 2 then show levels for the other markets','compare gold 15m and 1h vs silver on the same intervals');
 assert.equal(f.result.ok,true);assert.deepEqual(f.calls.slice(1),[{intent:'price',market:'xau'},{intent:'levels',market:'xag'}]);
 const g=await sequence18('show trend for each market then show price for other markets');assert.deepEqual(g.calls,[]);
});
test('return to original grid restores the requested pairs after a one-chart study and reopens numbered reads',async()=>{
 const f=await sequence18('isolate panel 2 with RSI 14 then return to the original grid then show trend for panel 3');
 assert.equal(f.result.ok,true);assert.deepEqual(f.calls[3].list,f.calls[0].list);assert.equal(f.calls[4].market,'wtico');
 const g=await sequence18('load layout private then return to original grid');assert.deepEqual(g.calls,[]);
});
test('original numbering stays distinct from renumbered subsets and resets on a new comparison',async()=>{
 const f=await sequence18('keep panels 3 and 1 then show price for original panel 2 then show levels for panel 2');
 assert.equal(f.result.ok,true);assert.deepEqual(f.calls.slice(2).map(x=>x.market),['xag','xau']);
 const g=await sequence18('compare silver 1h vs gold 4h then show price for original panel 3');assert.deepEqual(g.calls,[]);
});
const cross18='compare gold 15m and 1h vs silver on the same intervals';
test('select contiguous panel positions including reverse order, rejecting a missing endpoint',async()=>{
 const f=await sequence18('keep panels 3 through 2 then show price for panel 1');
 assert.equal(f.result.ok,true);assert.deepEqual(f.calls[1].list,[{k:'wtico',tf:'4h'},{k:'xag',tf:'1h'}]);assert.equal(f.calls[2].market,'wtico');
 const g=await sequence18('keep panels 2 through 4');assert.deepEqual(g.calls,[]);
});
test('derive the panel group from a reference market across multiple intervals',async()=>{
 const f=await sequence18('keep panels with the same market as panel 4',cross18);
 assert.equal(f.result.ok,true);assert.deepEqual(f.calls[1].list,[{k:'xag',tf:'15m'},{k:'xag',tf:'1h'}]);
 const g=await sequence18('keep panels with the same market as panel 5',cross18);assert.deepEqual(g.calls,[]);
});
test('match a reference interval across markets and preserve the displayed market order',async()=>{
 const f=await sequence18('keep panels with the same interval as panel 2',cross18);
 assert.equal(f.result.ok,true);assert.deepEqual(f.calls[1].list,[{k:'xau',tf:'1h'},{k:'xag',tf:'1h'}]);
 const g=await sequence18('show trend for panels with the same interval as panel 3',cross18);
 assert.deepEqual(g.calls.slice(1).map(x=>x.market),['xau','xag']);
});
test('filter comparison by strict duration threshold or inclusive interval band without reordering',async()=>{
 const f=await sequence18('show levels for panels shorter than 4h');
 assert.deepEqual(f.calls.slice(1).map(x=>x.market),['xau','xag']);
 const g=await sequence18('keep panels between 4h and 1h');assert.deepEqual(g.calls[1].list,[{k:'xag',tf:'1h'},{k:'wtico',tf:'4h'}]);
 for(const q of ['keep panels longer than 4h','keep panels shorter than 45m','keep panels between 45m and 4h']){
  const h=await sequence18(q);assert.deepEqual(h.calls,[]);
 }
});
async function studies18(body){
 const calls=[],env={now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 const preview=await run('preview comparison studies: '+body);assert.deepEqual(calls,[]);
 return {calls,run,preview};
}
test('preview matching studies across explicit chart pairs and advance one selection at a time',async()=>{
 const f=await studies18('gold 15m vs silver 1h using RSI 14 and EMA 20');
 assert.ok(f.preview.ok,f.preview.text);await f.run('apply next chart step');
 assert.deepEqual(f.calls.map(x=>x.do),['charts','ind']);assert.equal(f.calls[0].list[0].k,'xau');
 await f.run('apply next chart step');assert.equal(f.calls[2].list[0].k,'xag');assert.deepEqual(f.calls[1].list,f.calls[3].list);
});
test('distribute studies by market across mirrored intervals and reject missing market assignments',async()=>{
 const base='gold 15m and 1h vs silver on the same intervals using ';
 const f=await studies18(base+'EMA 20 for gold plus RSI 14 for silver');assert.ok(f.preview.ok,f.preview.text);
 await f.run('apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].t),['ema','ema','rsi','rsi']);
 assert.equal((await studies18(base+'EMA 20 for gold')).preview.ok,false);
});
test('distribute indicators by timeframe, refusing unmatched interval rules',async()=>{
 const base='gold 15m and 1h vs silver on the same intervals using ';
 const f=await studies18(base+'ATR 14 for 15m plus SMA 50 for 1h');assert.ok(f.preview.ok,f.preview.text);
 await f.run('apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].t),['atr','sma','atr','sma']);
 assert.equal((await studies18(base+'ATR 14 for 15m plus SMA 50 for 4h')).preview.ok,false);
});
test('queue a return to the explicit grid after sequential study assignments',async()=>{
 const f=await studies18('gold 15m vs silver 1h using EMA 20 and return');
 assert.ok(f.preview.ok,f.preview.text);await f.run('apply chart setup');
 assert.deepEqual(f.calls.map(x=>x.do),['charts','ind','charts','ind','charts']);
 assert.deepEqual(f.calls.at(-1).list,[{k:'xau',tf:'15m'},{k:'xag',tf:'1h'}]);
});
const sharedGrid18='gold 15m and 1h vs silver on the same intervals using ';
async function appliedStudies18(rules,grid=sharedGrid18){
 const f=await studies18(grid+rules);assert.ok(f.preview.ok,f.preview.text);
 const r=await f.run('apply chart setup');assert.ok(r.ok,r.text);
 return f.calls.filter(x=>x.do==='ind').map(x=>x.list.map(i=>i.t+i.n));
}
test('layer a common baseline with market-specific extras without silently doubling indicators',async()=>{
 assert.deepEqual(await appliedStudies18('EMA 20 for all plus RSI 14 for silver'),[['ema20'],['ema20'],['ema20','rsi14'],['ema20','rsi14']]);
 assert.equal((await studies18(sharedGrid18+'EMA 20 for all plus EMA 20 for gold')).preview.ok,false);
});
test('match both market and timeframe when applying a single extra study',async()=>{
 assert.deepEqual(await appliedStudies18('SMA 50 for all plus ATR 14 for gold 1h'),[['sma50'],['sma50','atr14'],['sma50'],['sma50']]);
 assert.equal((await studies18(sharedGrid18+'SMA 50 for all plus ATR 14 for gold 4h')).preview.ok,false);
});
test('apply a fallback only to otherwise uncovered chart pairs regardless of rule order',async()=>{
 assert.deepEqual(await appliedStudies18('RSI 14 for remaining charts plus EMA 9 for 15m'),[['ema9'],['rsi14'],['ema9'],['rsi14']]);
 assert.equal((await studies18(sharedGrid18+'RSI 14 for all plus SMA 20 for remaining charts')).preview.ok,false);
});
test('zip periods to ordered charts including repeated lengths and reject mismatched counts',async()=>{
 assert.deepEqual(await appliedStudies18('EMA 9, 20, 9 and 50 respectively'),[['ema9'],['ema20'],['ema9'],['ema50']]);
 for(const rule of ['EMA 9 and 20 respectively','RSI 14/0/14/21 respectively','EMA 10/20/30/40/50 respectively']){
  assert.equal((await studies18(sharedGrid18+rule)).preview.ok,false);
 }
});
test('assign a study to a noncontiguous panel selection with explicit bounds',async()=>{
 assert.deepEqual(await appliedStudies18('EMA 20 for panels 1 and 4 plus RSI 14 for remaining charts'),[['ema20'],['rsi14'],['rsi14'],['ema20']]);
 for(const ids of ['1 and 5','0','1 and 1'])assert.equal((await studies18(sharedGrid18+'EMA 20 for panels '+ids+' plus RSI 14 for remaining charts')).preview.ok,false);
});
test('exclude a market or specific pair from a shared study without silently ignoring invalid exclusions',async()=>{
 assert.deepEqual(await appliedStudies18('EMA 20 for all except silver 1h plus ATR 14 for silver'),[['ema20'],['ema20'],['ema20','atr14'],['atr14']]);
 assert.equal((await studies18(sharedGrid18+'EMA 20 for all except oil')).preview.ok,false);
});
test('spread periods evenly across the comparison without rounding or exceeding bounds',async()=>{
 assert.deepEqual(await appliedStudies18('EMA from 50 to 20 across charts'),[['ema50'],['ema40'],['ema30'],['ema20']]);
 for(const rule of ['EMA from 10 to 20 across charts','ATR from 0 to 30 across charts'])assert.equal((await studies18(sharedGrid18+rule)).preview.ok,false);
});
test('missing coverage identifies exact unassigned charts and clears stale previews before correction',async()=>{
 const f=await studies18(sharedGrid18+'EMA 20');
 const missing=await f.run('preview comparison studies: '+sharedGrid18+'EMA 20 for gold');
 assert.equal(missing.ok,false);assert.match(missing.text,/Silver 15m, Silver 1h/);assert.match(missing.text,/remaining charts/);
 assert.equal((await f.run('apply chart setup')).ok,false);assert.deepEqual(f.calls,[]);
});
async function verify18(q,state){
 const calls=[],env={now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),chartState:()=>state,
 desk:s=>{calls.push(s.do);return 'OK'},chart:()=>{calls.push('chart');return 'OK'},ask:()=>{calls.push('ask');return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 let r=await run(q);
 if(q.startsWith('preview')){assert.ok(r.ok,r.text);r=await run('apply chart setup');}
 return {calls,r};
}
test('direct comparison checks panel count before fetching dependent readings',async()=>{
 const f=await verify18('compare gold 15m vs silver 1h then show trend for panel 2',{layout:1,activeChart:1,market:'gold',frame:'15m'});
 assert.equal(f.r.ok,false);assert.match(f.r.text,/panel count/);assert.deepEqual(f.calls,['charts']);
});
test('direct comparison checks the actual focused panel against its assigned pair before saving',async()=>{
 const q='compare gold 15m vs silver 1h then save layout private';
 for(const market of ['gold','silver']){
  const f=await verify18(q,{layout:2,activeChart:2,market,frame:'1h'});
  assert.equal(f.r.ok,market==='silver');assert.deepEqual(f.calls,market==='silver'?['charts','layout']:['charts']);
 }
});
test('explicit study preview refuses to write when isolation leaves a grid on screen',async()=>{
 const f=await verify18('preview comparison studies: gold 15m vs silver 1h using EMA 20',{layout:2,activeChart:1,market:'gold',frame:'15m'});
 assert.equal(f.r.ok,false);assert.match(f.r.text,/still in a grid/);assert.deepEqual(f.calls,['charts']);
});
test('a direct market switch cannot report success after loss of the active page or while loading',async()=>{
 for(const state of [null,{ready:false,market:'gold',frame:'15m'}]){
  const f=await verify18('open gold 15m',state);assert.equal(f.r.ok,false);assert.deepEqual(f.calls,['chart']);assert.match(f.r.text,/unavailable|loading/);
 }
});
async function active18(q,state,change){
 const calls=[];
 const control=async s=>{calls.push(s);change?.(s,state);return 'OK'};
 const r=await T.run(T.plan(q),{now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'same',chartState:()=>state,
  shown:()=> 'silver',desk:control,chart:(market,frame)=>control({do:'chart',market,frame}),ask:async s=>{await control({do:'ask',...s});return 'late price'}});
 return {r,calls};
}
test('direct timeframe comparison resolves one current market for every panel',async()=>{
 const f=await active18('show 15m and 1h',{market:'Gold',frame:'15m',activeChart:1,layout:2});
 assert.equal(f.r.ok,true);assert.deepEqual(f.calls[0].list,[{k:'xau',tf:'15m'},{k:'xau',tf:'1h'}]);
 const g=await active18('show 15m and 1h',{market:'unknown'});assert.deepEqual(g.calls,[]);assert.equal(g.r.ok,false);
});
test('interval-only chart commands verify the resulting instrument and timeframe before claiming success',async()=>{
 const f=await active18('open 4h',{market:'gold',frame:'1h'});
 assert.equal(f.calls[0].market,'xau');assert.equal(f.r.ok,false);assert.match(f.r.text,/differs/);
 const g=await active18('open 4h',{market:'gold',frame:'1h'},(s,state)=>state.frame=s.frame);assert.equal(g.r.ok,true);
});
test('interval-only indicator does not write if the chart switches to a different market',async()=>{
 const f=await active18('add RSI 14 on 1h',{market:'gold',frame:'15m'},(_,s)=>Object.assign(s,{market:'silver',frame:'1h'}));
 assert.equal(f.r.ok,false);assert.deepEqual(f.calls.map(x=>x.do),['charts']);assert.equal(f.calls[0].list[0].k,'xau');
});
test('a focus switch to another valid panel during a direct reading discards the response and blocks a save',async()=>{
 const f=await active18('compare gold 15m vs silver 1h then show trend for panel 2 then save layout test',
  {market:'gold',frame:'15m',layout:2,activeChart:1},(x,s)=>{if(x.do==='ask')Object.assign(s,{market:'silver',frame:'1h',activeChart:2})});
 assert.equal(f.r.ok,false);assert.doesNotMatch(f.r.text,/late price/);assert.match(f.r.text,/panel changed/);
 assert.deepEqual(f.calls.map(x=>x.do),['charts','ask']);
});
test('ordinary follow-up price answer is suppressed when the selected chart changes while waiting',async()=>{
 const f=await active18('open gold 1h then what is silver price',{market:'gold',frame:'1h'},(x,s)=>{if(x.do==='ask')s.frame='4h'});
 assert.equal(f.r.ok,false);assert.match(f.r.text,/Reading discarded/);assert.doesNotMatch(f.r.text,/late price/);
 const g=await active18('open gold 1h then what is silver price',{market:'gold',frame:'1h'});
 assert.equal(g.r.ok,true);assert.match(g.r.text,/late price/);
});
test('a target change during the last indicator write warns that it may have applied without retrying',async()=>{
 const f=await active18('open gold 1h then add RSI 14',{market:'gold',frame:'1h'},(x,s)=>{if(x.do==='ind')s.market='silver'});
 assert.equal(f.r.ok,false);assert.match(f.r.text,/last action may have run/);assert.deepEqual(f.calls.map(x=>x.do),['chart','ind']);
});
function session18(){
 const calls=[],state={at:1000,snap:'stable',chart:{market:'gold',frame:'15m',activeChart:1,layout:2}};
 const env={now:()=>state.at,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>state.snap,
  desk:s=>{calls.push(s);return 'OK'},ask:async s=>{calls.push(s);return 'Synthetic answer'}};
 return {env,state,calls,run:q=>T.run(T.plan(q),env)};
}
test('restored comparison remains addressable after an isolated study without remembering intermediate settings',async()=>{
 const f=session18();await f.run('compare gold 15m vs silver 1h then isolate panel 2 with RSI 14 then return to original grid');
 const r=await f.run('show comparison panels');assert.equal(r.ok,true);assert.match(r.text,/1. Gold 15m\n2. Silver 1h/);
});
test('current market comparison remembers actual resolved symbols for later panel references',async()=>{
 const f=session18();f.env.chartState=()=>f.state.chart;
 assert.ok((await f.run('show 15m and 1h')).ok);const r=await f.run('show comparison panels');
 assert.match(r.text,/1. Gold 15m\n2. Gold 1h/);
});
test('preview studies against an unchanged recent comparison without retyping markets',async()=>{
 const f=session18();await f.run('compare gold 15m vs silver 1h');
 const q='preview studies for current comparison using RSI 14 for gold plus ATR 14 for silver';
 const r=await f.run(q);assert.ok(r.ok,r.text);assert.match(r.text,/RSI 14 on Gold 15m/);assert.match(r.text,/ATR 14 on Silver 1h/);assert.equal(f.calls.length,1);
 f.state.snap='changed';assert.equal((await f.run(q)).ok,false);assert.equal((await f.run('apply chart setup')).ok,false);
});
test('read by description across turns and retain last successful selection only for the current grid',async()=>{
 const f=session18();await f.run('compare gold 15m vs silver 1h');
 for(const q of ['read price for the longest panel','read trend for the same panels','read levels for other markets'])assert.ok((await f.run(q)).ok,q);
 assert.deepEqual(f.calls.slice(1).map(x=>x.market),['xag','xag','xau']);
 await f.run('read price for panel 2');await f.run('read trend for same panels');assert.equal(f.calls.at(-1).market,'xag');
 f.state.at+=600000;assert.equal((await f.run('read price for the same panels')).ok,false);assert.equal(f.calls.length,6);
});
async function remembered18(){
 const f=session18();await f.run('compare gold 15m vs silver 1h vs oil 4h');
 const r=await f.run('read price and news tomorrow for panels 3 and 1');assert.ok(r.ok,r.text);
 return f;
}
test('inspect last reading targets in request order without refetching or storing answer text in the summary',async()=>{
 const f=await remembered18(),n=f.calls.length;const r=await f.run('show last panel selection');
 assert.match(r.text,/Panel 3 • WTI oil 4h\nPanel 1 • Gold 15m/);assert.match(r.text,/price, news tomorrow/);
 assert.doesNotMatch(r.text,/Synthetic/);assert.equal(f.calls.length,n);
});
test('apply previously requested reading types to another market using fresh lookups and preserving horizons',async()=>{
 const f=await remembered18(),n=f.calls.length;const r=await f.run('same readings for other markets');
 assert.ok(r.ok,r.text);assert.deepEqual(f.calls.slice(n).map(x=>[x.market,x.intent,x.period]),[['xag','price',undefined],['xag','news','tomorrow']]);
 await f.run('read price and trend for panels 1 and 2 respectively');assert.equal((await f.run('same readings for panel 3')).ok,false);
});
test('preview a chart subset from a prior reading selection, applying only on request',async()=>{
 const f=await remembered18(),n=f.calls.length;const r=await f.run('preview last panel selection');assert.ok(r.ok,r.text);assert.equal(f.calls.length,n);
 await f.run('apply chart setup');assert.deepEqual(f.calls.at(-1).list,[{k:'wtico',tf:'4h'},{k:'xau',tf:'15m'}]);
});
test('forget the reading reference without discarding the chart or allowing a pending answer to restore it',async()=>{
 const f=await remembered18();let finish;
 f.env.ask=()=>new Promise(resolve=>{finish=resolve});
 const pending=f.run('read price for panel 2');
 assert.ok((await f.run('forget last panel selection')).ok);finish('Synthetic delayed answer');await pending;
 assert.equal((await f.run('show last panel selection')).ok,false);assert.equal((await f.run('same readings for panel 1')).ok,false);
 assert.ok((await f.run('show comparison panels')).ok);
});
test('forget chart briefing also invalidates selection shortcuts while retaining the actual grid',async()=>{
 const f=await remembered18();assert.ok((await f.run('forget chart briefing')).ok);
 assert.equal((await f.run('show last panel selection')).ok,false);assert.equal((await f.run('same readings for panel 2')).ok,false);
 assert.ok((await f.run('show comparison panels')).ok);
});
test('selective briefing removal drops forgotten targets and avoids repeating deleted topics',async()=>{
 const f=await remembered18();assert.ok((await f.run('forget chart briefing for gold')).ok);
 const r=await f.run('show last panel selection');assert.match(r.text,/WTI oil/);assert.doesNotMatch(r.text,/Gold/);
 assert.ok((await f.run('forget chart briefing news for oil')).ok);
 const n=f.calls.length;assert.ok((await f.run('same readings for panel 2')).ok);
 assert.deepEqual(f.calls.slice(n).map(s=>s.intent),['price']);
});
test('comparison expiry during retrieval discards the late result and its refresh shortcut',async()=>{
 const f=session18();await f.run('compare gold 15m vs silver 1h');f.state.at+=599999;
 f.env.ask=async()=>{f.state.at+=2;return 'private late reading'};
 const r=await f.run('read price for panel 1');assert.equal(r.ok,false);assert.match(r.text,/expired/);assert.doesNotMatch(r.text,/private/);
 assert.equal((await f.run('inspect chart briefing')).ok,false);
});
test('ambiguous follow-up shows only matching numbered chart pairs without fetching',async()=>{
 const f=session18();await f.run(cross18);const n=f.calls.length;
 const r=await f.run('read trend for the silver panel');assert.equal(r.ok,false);
 assert.match(r.text,/3. Silver 15m.*4. Silver 1h/);assert.doesNotMatch(r.text,/Gold/);assert.equal(f.calls.length,n);
});
test('numbered clarification allows retry only within offered positions and expires after use',async()=>{
 const f=session18();await f.run(cross18);await f.run('read price and news tomorrow for the silver panel');
 assert.equal((await f.run('choose panel 1')).ok,false);assert.equal(f.calls.length,1);
 const r=await f.run('choose panel 4');assert.ok(r.ok,r.text);
 assert.deepEqual(f.calls.slice(1).map(x=>[x.market,x.intent]),[['xag','price'],['xag','news']]);
 assert.equal(f.calls.at(-1).period,'tomorrow');assert.equal((await f.run('choose panel 3')).ok,false);
});
test('descriptive clarification narrows within the original candidates',async()=>{
 const f=session18();await f.run(cross18);await f.run('read trend for the silver panel');
 for(const x of ['silver','gold'])assert.equal((await f.run('choose the '+x+' panel')).ok,false);
 assert.ok((await f.run('choose the 1h panel')).ok);assert.match((await f.run('show last panel selection')).text,/Panel 4/);
});
test('matching panels fetch once per distinct candidate market',async()=>{
 const f=session18();await f.run(cross18);await f.run('read price for the shortest panel');
 assert.ok((await f.run('choose matching panels')).ok);assert.deepEqual(f.calls.slice(1).map(x=>x.market),['xau','xag']);
 await f.run('read price for the silver panel');assert.ok((await f.run('choose matching panels')).ok);assert.equal(f.calls.length,4);
});
test('cancel, expiry, changed grid and invalid topics prevent pending reads',async()=>{
 const f=session18();await f.run(cross18);const ask=()=>f.run('read trend for the silver panel'),pick=()=>f.run('choose panel 3');
 await ask();assert.ok((await f.run('cancel panel choice')).ok);assert.equal((await pick()).ok,false);
 await ask();f.state.at+=60000;assert.equal((await pick()).ok,false);
 await f.run('read trend and unsupported for the silver panel');assert.equal((await pick()).ok,false);
 await ask();f.state.snap='changed';assert.equal((await pick()).ok,false);assert.equal(f.calls.length,1);
});
test('panel complement keeps other intervals of a selected market and rejects empty complements',async()=>{
 const f=session18();await f.run(cross18);await f.run('read price for panel 1');
 const r=await f.run('read trend for panels outside my selection');assert.ok(r.ok,r.text);
 const view=await f.run('show last panel selection');assert.doesNotMatch(view.text,/Panel 1/);assert.match(view.text,/Panel 2.*Gold/);
 assert.deepEqual(f.calls.slice(2).map(x=>x.market),['xau','xag']);
 await f.run('read trend for each market');const n=f.calls.length;
 assert.equal((await f.run('read price for panels outside my selection')).ok,false);assert.equal(f.calls.length,n);
});
test('matched interval peers exclude other timeframes and the original market',async()=>{
 const f=session18();await f.run(cross18);await f.run('read price for panel 2');
 const r=await f.run('same readings for panels at my selected intervals on other markets');assert.ok(r.ok,r.text);
 const view=await f.run('show last panel selection');assert.match(view.text,/Panel 4/);assert.doesNotMatch(view.text,/Panel [123]/);
 assert.equal(f.calls.at(-1).market,'xag');
});
test('shift selected markets to closest displayed intervals in request order or refuse entire shift',async()=>{
 const f=session18();await f.run(cross18);await f.run('read price for panels 3 and 1');
 const shift=dir=>f.run('read trend for panels at the next '+dir+' displayed interval');
 assert.ok((await shift('higher')).ok);assert.match((await f.run('show last panel selection')).text,/Panel 4[\s\S]*Panel 2/);
 assert.ok((await shift('lower')).ok);assert.match((await f.run('show last panel selection')).text,/Panel 3[\s\S]*Panel 1/);
 await f.run('read price for panels 1 and 4');const n=f.calls.length;
 assert.equal((await shift('higher')).ok,false);assert.equal(f.calls.length,n);
});
test('per-interval length sequence follows duration, independent of display order',async()=>{
 const grid='gold 1h and 15m vs silver on the same intervals using ';
 assert.deepEqual(await appliedStudies18('EMA 9/21 by ascending interval',grid),[['ema21'],['ema9'],['ema21'],['ema9']]);
 assert.equal((await studies18(grid+'EMA 9/21/50 by ascending interval')).preview.ok,false);
});
test('per-market edge studies use each instruments own range on uneven grids',async()=>{
 const grid='gold 1h vs silver 4h vs gold 15m vs silver 1h using ';
 assert.deepEqual(await appliedStudies18('EMA 9 for shortest chart per market plus RSI 14 for longest chart per market',grid),[['rsi14'],['rsi14'],['ema9'],['ema9']]);
 assert.equal((await studies18(grid+'EMA 9 for shortest chart per market')).preview.ok,false);
});
test('current grid studies follow exact panel reading selection and require a valid reference',async()=>{
 const f=session18();await f.run(cross18);
 const q='preview studies for current comparison using RSI 14 for last panel selection plus EMA 20 for remaining charts';
 assert.equal((await f.run(q)).ok,false);
 await f.run('read trend for panels 4 and 1');const n=f.calls.length;
 const r=await f.run(q);assert.ok(r.ok,r.text);assert.equal(f.calls.length,n);
 await f.run('apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].t),['rsi','ema','ema','rsi']);
});
test('study rules can expand previous reading targets across all intervals of those markets',async()=>{
 const f=session18();await f.run(cross18);await f.run('read price for panel 2');
 const q='preview studies for current comparison using ATR 14 for all except last selected markets plus EMA 20 for remaining charts';
 const r=await f.run(q);assert.ok(r.ok,r.text);await f.run('apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].t),['ema','ema','atr','atr']);
 assert.equal((await studies18(sharedGrid18+'ATR 14 for last selected markets')).preview.ok,false);
});
async function mixed18(){
 const f=session18();await f.run('compare gold 15m vs silver 1h vs oil 4h');
 const r=await f.run('read news tomorrow and trend for panels 3 and 1 respectively');assert.ok(r.ok,r.text);return f;
}
test('mixed reading summary shows market assignments without answers or requests',async()=>{
 const f=await mixed18(),n=f.calls.length;const r=await f.run('show last panel selection');
 assert.match(r.text,/WTI oil • news tomorrow/);assert.match(r.text,/Gold • trend/);assert.doesNotMatch(r.text,/Synthetic/);assert.equal(f.calls.length,n);
});
test('refresh asymmetric reading assignments with periods and honor selective forgetting',async()=>{
 const f=await mixed18();const q='refresh last panel readings';
 const r=await f.run(q);assert.ok(r.ok,r.text);assert.deepEqual(f.calls.slice(-2),f.calls.slice(1,3));
 await f.run('forget chart briefing news for oil');const n=f.calls.length;
 assert.ok((await f.run(q)).ok);assert.deepEqual(f.calls.slice(n).map(x=>x.market),['xau']);
});
test('reuse one source market topic set only from an explicitly selected panel',async()=>{
 const f=await mixed18();assert.equal((await f.run('copy readings from panel 2 to panel 1')).ok,false);
 const r=await f.run('copy readings from panel 3 to panels 1 and 2');assert.ok(r.ok,r.text);
 assert.deepEqual(f.calls.slice(-2).map(x=>[x.market,x.period]),[['xau','tomorrow'],['xag','tomorrow']]);
});
test('transfer distinct market assignments by order without accidental merges or partial requests',async()=>{
 const f=await mixed18(),n=f.calls.length;
 for(const ids of ['1 and 1','1 and 4','1 and 2 and 3'])assert.equal((await f.run('transfer reading assignments to panels '+ids)).ok,false);
 assert.equal(f.calls.length,n);const r=await f.run('transfer reading assignments to panels 2 and 3');assert.ok(r.ok,r.text);
 assert.deepEqual(f.calls.slice(n).map(x=>[x.market,x.intent]),[['xag','news'],['wtico','trend']]);
 f.state.snap='changed';assert.equal((await f.run('refresh last panel readings')).ok,false);
});
async function reshape18(edit,grid='compare gold 15m vs silver 1h',invalid=false){
 const f=session18();await f.run(grid);
 const r=await f.run('preview current comparison with '+edit);assert.equal(r.ok,!invalid,r.text);assert.equal(f.calls.length,1);
 const result=await f.run('apply chart setup');assert.equal(result.ok,!invalid,result.text);
 if(invalid)assert.equal(f.calls.length,1);
 return f.calls.slice(1).map(x=>x.list.map(p=>p.k+' '+p.tf));
}
test('swap only intervals of two displayed charts and optionally restore the source grid',async()=>{
 const q='intervals swapped between panels 1 and 2';
 assert.deepEqual(await reshape18(q+' and return'),[['xau 1h','xag 15m'],['xau 15m','xag 1h']]);
 await reshape18('intervals swapped between panels 1 and 4',cross18,true);
});
test('replace one displayed instrument across its intervals without coalescing existing markets',async()=>{
 assert.deepEqual(await reshape18('gold replaced by oil',cross18),[['wtico 15m','wtico 1h','xag 15m','xag 1h']]);
 await reshape18('gold replaced by silver',cross18,true);
});
test('append missing market rows for a new interval without duplicates or overflow',async()=>{
 assert.deepEqual(await reshape18('1h added for each market'),[['xau 15m','xag 1h','xau 1h']]);
 await reshape18('4h added for each market',cross18,true);
});
test('shift every chart interval by one supported step and refuse boundary overflow',async()=>{
 assert.deepEqual(await reshape18('all intervals one step higher'),[['xau 30m','xag 4h']]);
 await reshape18('all intervals one step lower','compare gold 1m vs silver 1h',true);
});
async function focused18(){
 const f=session18();await f.run(cross18);
 f.state.chart={market:'silver',frame:'1h',activeChart:4,layout:4};
 f.env.chartState=()=>f.state.chart;return f;
}
test('read the actual focused panel without guessing when state is unavailable',async()=>{
 const f=await focused18(),q='read price and news tomorrow for the focused panel';
 const r=await f.run(q);assert.ok(r.ok,r.text);assert.equal(f.calls.at(-1).market,'xag');assert.equal(f.calls.at(-1).period,'tomorrow');
 delete f.env.chartState;assert.equal((await f.run(q)).ok,false);
});
test('find peer markets sharing the focused interval without including the focused instrument',async()=>{
 const f=await focused18();const r=await f.run('read trend for other markets at the focused interval');
 assert.ok(r.ok,r.text);assert.equal(f.calls.at(-1).market,'xau');assert.match((await f.run('show last panel selection')).text,/Panel 2/);
});
test('find alternate displayed intervals of the focused instrument only',async()=>{
 const f=await focused18();const r=await f.run('read levels for other intervals of the focused market');
 assert.ok(r.ok,r.text);const view=await f.run('show last panel selection');assert.match(view.text,/Panel 3/);assert.doesNotMatch(view.text,/Panel 4/);
});
test('cross-turn reads reject mismatched focus and suppress delayed answers after a valid focus change',async()=>{
 const f=await focused18();f.state.chart.market='gold';const q='read trend for panel 1';
 assert.equal((await f.run(q)).ok,false);assert.equal(f.calls.length,1);
 f.state.chart.market='silver';f.env.ask=async()=>{f.state.chart.activeChart=3;f.state.chart.frame='15m';return 'late answer'};
 const r=await f.run(q);assert.equal(r.ok,false);assert.match(r.text,/focused chart changed/);assert.doesNotMatch(r.text,/late answer/);
 assert.equal((await f.run('inspect chart briefing')).ok,false);
});
test('focused audit identifies missing peers and other same-market panels without touching the grid',async()=>{
 const f=session18();await f.run('compare gold 15m vs silver 1h vs gold 4h');
 f.env.chartState=()=>({market:'gold',frame:'4h',activeChart:3,layout:3});
 const r=await f.run('check focused panel');assert.match(r.text,/Focused panel 3.*Gold 4h/);assert.match(r.text,/1 \(15m\)/);assert.match(r.text,/missing 4h.*Silver/);assert.equal(f.calls.length,1);
});
function moving18(f){
 f.env.desk=s=>{f.calls.push(s);if(s.do==='charts'){const p=s.list[0];f.state.chart={market:p.k==='xag'?'silver':'gold',frame:p.tf,activeChart:1,layout:s.list.length}}return 'OK'};
}
test('preview studies on verified focused chart, then isolate and return on explicit apply',async()=>{
 const f=await focused18();moving18(f);
 const q='preview focused panel with RSI 14 and EMA 20 and return';
 const r=await f.run(q);assert.ok(r.ok,r.text);assert.equal(f.calls.length,1);
 const a=await f.run('apply chart setup');assert.ok(a.ok,a.text);
 assert.deepEqual(f.calls[1].list,[{k:'xag',tf:'1h'}]);assert.equal(f.calls[2].list.length,2);assert.deepEqual(f.calls[3].list,f.calls[0].list);
});
test('focused review walks previous selection order without comparing a panel to itself',async()=>{
 const f=await focused18();moving18(f);const q='preview focused panel against last selection';
 assert.equal((await f.run(q)).ok,false);await f.run('read trend for panels 3 and 4 and 1');
 const n=f.calls.length;assert.ok((await f.run(q)).ok);const a=await f.run('apply chart setup');assert.ok(a.ok,a.text);
 assert.deepEqual(f.calls.slice(n).map(x=>x.list.map(p=>p.k+p.tf)),[['xag1h','xag15m'],['xag1h','xau15m']]);
});
test('build paired grids around focused instrument and interval for each peer',async()=>{
 const f=session18();await f.run('compare gold 15m vs silver 1h vs oil 15m');
 f.state.chart={market:'silver',frame:'1h',activeChart:2,layout:3};f.env.chartState=()=>f.state.chart;moving18(f);
 const q='preview focused panel against each market across displayed intervals';
 const r=await f.run(q);assert.ok(r.ok,r.text);const a=await f.run('apply chart setup');assert.ok(a.ok,a.text);
 assert.deepEqual(f.calls.slice(1).map(x=>x.list.map(p=>p.k+p.tf)),[['xag1h','xau1h','xag15m','xau15m'],['xag1h','wtico1h','xag15m','wtico15m']]);
});
async function incomplete18(){
 const f=session18();await f.run(cross18);
 const r=await f.run('preview studies for current comparison using EMA 20 for panel 2 and return');
 assert.equal(r.ok,false);assert.match(r.text,/Missing studies/);assert.equal(f.calls.length,1);return f;
}
test('inspect incomplete assignments and return intent without queuing any changes',async()=>{
 const f=await incomplete18(),r=await f.run('show incomplete studies');
 assert.match(r.text,/1. Gold 15m.*unassigned\n2. Gold 1h.*EMA 20/);assert.match(r.text,/Return to comparison/);
 assert.equal((await f.run('apply chart setup')).ok,false);assert.equal(f.calls.length,1);
});
test('complete missing assignments with a new study set and preserve return and covered panels',async()=>{
 const f=await incomplete18();const r=await f.run('fill missing studies with RSI 14 and ATR 10');assert.ok(r.ok,r.text);assert.equal(f.calls.length,1);
 assert.ok((await f.run('apply chart setup')).ok);assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list.map(y=>y.t)),[['rsi','atr'],['ema'],['rsi','atr'],['rsi','atr']]);
 assert.deepEqual(f.calls.at(-1).list,f.calls[0].list);
});
test('copy a populated assignment into unassigned charts only after resolving the source',async()=>{
 const f=await incomplete18(),copy=i=>f.run('copy studies from panel '+i+' to missing charts');
 assert.equal((await copy(1)).ok,false);assert.ok((await copy(2)).ok);assert.ok((await f.run('apply chart setup')).ok);
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[20,20,20,20]);
});
test('discard incomplete assignments, time out after two minutes and invalidate on grid changes',async()=>{
 for(const condition of ['discard','expire','change']){
  const f=await incomplete18();
  if(condition==='discard')assert.ok((await f.run('discard incomplete studies')).ok);
  if(condition==='expire')f.state.at+=120000;
  if(condition==='change')f.state.snap='new';
  assert.equal((await f.run('fill missing studies with RSI 14')).ok,false);assert.equal(f.calls.length,1);
 }
});
test('fill a subset of missing assignments and preview automatically only when complete',async()=>{
 const f=await incomplete18();
 assert.equal((await f.run('assign draft studies for panels 1 and 2 with SMA 30')).ok,false);
 const r=await f.run('assign draft studies for panels 1 and 4 with ATR 14');assert.ok(r.ok,r.text);assert.match(r.text,/3. Silver 15m.*unassigned/);
 assert.ok((await f.run('assign draft studies for panel 3 with RSI 9')).ok);assert.equal(f.calls.length,1);
 assert.ok((await f.run('apply chart setup')).ok);assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(s=>s.list[0].t),['atr','ema','rsi','atr']);
});
test('replace covered draft studies only, rejecting mixed covered and empty targets atomically',async()=>{
 const f=await incomplete18();assert.equal((await f.run('replace draft studies for panels 2 and 4 with EMA 10')).ok,false);
 assert.match((await f.run('show incomplete studies')).text,/EMA 20/);
 const r=await f.run('replace draft studies for panel 2 with SMA 50 and RSI 14');assert.ok(r.ok,r.text);assert.match(r.text,/SMA 50, RSI 14/);assert.doesNotMatch(r.text,/EMA/);assert.equal(f.calls.length,1);
});
test('undo incomplete study edits in reverse order without extending their deadline',async()=>{
 const f=await incomplete18(),q='undo incomplete study edit';
 await f.run('replace draft studies for panel 2 with EMA 50');await f.run('assign draft studies for panel 3 with SMA 20');
 const r=await f.run(q);assert.match(r.text,/EMA 50/);assert.doesNotMatch(r.text,/SMA/);
 f.state.at+=119999;assert.match((await f.run(q)).text,/EMA 20/);f.state.at++;
 assert.equal((await f.run('show incomplete studies')).ok,false);assert.equal(f.calls.length,1);
});
test('preview assigned studies only skips empty charts but keeps requested return',async()=>{
 const f=await incomplete18();const r=await f.run('preview assigned studies only');assert.ok(r.ok,r.text);
 assert.equal(f.calls.length,1);assert.ok((await f.run('apply chart setup')).ok);
 assert.deepEqual(f.calls.slice(1).map(x=>x.do),['charts','ind','charts']);assert.deepEqual(f.calls[1].list,[{k:'xau',tf:'1h'}]);assert.deepEqual(f.calls.at(-1).list,f.calls[0].list);
});
test('redo undone draft assignments and clear redo on divergent changes',async()=>{
 const f=await incomplete18(),undo='undo incomplete study edit',redo='redo incomplete study edit';
 await f.run('assign draft studies for panel 1 with ATR 14');await f.run(undo);
 assert.match((await f.run(redo)).text,/ATR 14/);await f.run(undo);
 await f.run('assign draft studies for panel 3 with SMA 50');assert.equal((await f.run(redo)).ok,false);
 assert.equal(f.calls.length,1);
});
test('swap draft assignments without moving instruments or disturbing the return step',async()=>{
 const f=await incomplete18(),swap='swap draft studies between panels 2 and ';
 assert.equal((await f.run(swap+'5')).ok,false);
 const r=await f.run(swap+'3');assert.match(r.text,/2. Gold 1h.*unassigned\n3. Silver 15m.*EMA 20/);assert.match(r.text,/Return to comparison/);
 assert.match((await f.run('undo incomplete study edit')).text,/2. Gold 1h.*EMA 20/);assert.equal(f.calls.length,1);
});
test('mirror complete interval-specific assignments only when every missing chart has a consistent source',async()=>{
 const f=await incomplete18(),q='mirror missing studies by interval';
 assert.equal((await f.run(q)).ok,false);await f.run('assign draft studies for panel 1 with RSI 14');
 const r=await f.run(q);assert.ok(r.ok,r.text);assert.equal(f.calls.length,1);
 assert.ok((await f.run('apply chart setup')).ok);assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].t),['rsi','ema','rsi','ema']);
 const g=session18();await g.run('compare gold 1h vs silver 1h vs oil 1h');
 await g.run('preview studies for current comparison using RSI 14 for gold plus EMA 20 for silver');
 assert.equal((await g.run(q)).ok,false);assert.match((await g.run('show incomplete studies')).text,/unassigned/);assert.equal(g.calls.length,1);
});
