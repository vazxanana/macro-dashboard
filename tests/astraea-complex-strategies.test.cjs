'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../assets/ms-script'),H=require('../assets/astraea-htf'),ST=require('../assets/cp-strategy');
const bars=Array.from({length:4800},(_,i)=>{const close=100+Math.sin(i/17)*3+Math.sin(i/131)*5+i*.001;return {time:1700006400+i*60,open:close-.1,high:close+.25,low:close-.25,close};});
function run(source,B=bars){const p=H.prepare(source,B,P,60);return P.run('pine',p.source,p.bars,{externalSeries:p.externalSeries,atrN:14,stopK:1.5});}
const code='indicator("Multi-frame trend")\na = request.security(syminfo.tickerid, "5", ta.ema(close, 9))\nb = request.security(syminfo.tickerid, "15", ta.rsi(close, 14))\nc = request.security(syminfo.tickerid, "60", close)\nplot(a,"5m EMA")\nplot(b,"15m RSI")\nplot(c,"1h close")\nplot(c[1],"Prior 1h close")';
test('complex three-timeframe indicator produces four valid series and exact closed hourly values',()=>{const r=run(code);assert.equal(r.plots.length,4);assert.ok(r.plots.every(p=>p.v.some(Number.isFinite)));const h=r.plots[2].v;let value=null;bars.forEach((b,i)=>{if((b.time+60)%3600===0&&i>=59)value=b.close;assert.equal(h[i],value);});});
test('prefix invariance across truncated unseen data, including history offsets',()=>{const full=run(code);for(const n of [1200,2347,3999]){const prefix=run(code,bars.slice(0,n));prefix.plots.forEach((p,i)=>assert.deepEqual(p.v,full.plots[i].v.slice(0,n)));}});
test('missing candle invalidates the higher timeframe bucket rather than leaking a partial close',()=>{const B=bars.filter((_,i)=>i!==72);const out=run('indicator("Gap")\nplot(request.security(syminfo.tickerid,"60",close))',B).plots[0].v;const i=B.findIndex(b=>b.time===bars[119].time);assert.equal(out[i],bars[59].close);});
test('HTF accepts 40 unique series and non-day-dividing aligned frames, but rejects future leak and absent DXY data',()=>{assert.throws(()=>run('indicator("Invalid")\nplot(request.security(syminfo.tickerid,"60",close,lookahead=barmerge.lookahead_on))'));assert.throws(()=>run('indicator("DXY")\nplot(request.security("TVC:DXY","60",close))'),/Load comparison candles/);const seven=run('indicator("7 minute")\nplot(request.security(syminfo.tickerid,"7",close))');assert.ok(seven.plots[0].v.some(Number.isFinite));const code=n=>Array.from({length:n},(_,i)=>'v'+i+' = request.security(syminfo.tickerid,"5",ta.ema(close,'+(i+2)+'))').join('\n');assert.ok(run('indicator("40")\n'+code(40)+'\nplot(v39)').plots[0].v.some(Number.isFinite));assert.throws(()=>run('indicator("Too many")\n'+code(41)+'\nplot(v0)'),/40/);});
test('multi-timeframe momentum and breakout strategy with bracket exits preserves levels',()=>{const code='strategy("Complex bracket")\ntrend = request.security(syminfo.tickerid,"15",ta.ema(close,9))\nslow = request.security(syminfo.tickerid,"60",close)\nr = ta.rsi(close,14)\nh = ta.highest(high,12)\nif close > trend and close > slow and r > 50 and close > h[1] and strategy.position_size == 0\n    strategy.entry("L",strategy.long)\n    strategy.exit("XL","L",stop=close-1,limit=close+2)\nplot(trend)';const fixture=bars.map((b,i)=>{const jump=i%97===96?2.5:0,follow=i>0&&i%97===0?2.5:0;return {...b,open:b.open+follow,low:b.low+follow,close:b.close+jump+follow,high:b.high+jump+follow};});const r=run(code,fixture);assert.ok(r.strategy.trades.length>0,'Breakout fixture must actually produce a trade');assert.ok(r.strategy.trades.some(t=>Number.isFinite(t.target)));r.strategy.trades.forEach(t=>{assert.ok(t.j>=t.i);assert.ok(Number.isFinite(t.stop));assert.ok(Number.isFinite(t.finalStop));});const result=ST.fromScript(fixture,ST.cleanSpec({rule:'signals',p:{}}),r);assert.ok(!result.error);assert.ok(result.trades.some(t=>Number.isFinite(t.target)));});
test('negative history index is rejected, rather than reading future candles',()=>assert.throws(()=>run('indicator("Future")\nplot(close[-1])'),/history index/));

test('cross-market close and EMA align without leaking the next candle; a missing candle keeps the last confirmed price, or none with gaps on',()=>{
 const external=bars.map((b,i)=>({...b,open:b.open+20,high:b.high+20,low:b.low+20,close:b.close+20})).filter((_,i)=>i!==120);
 const source='indicator("Cross market")\na = request.security("eurusd","1",close)\nb = request.security("eurusd","1",ta.ema(close,9))\nplot(a)\nplot(b)';
 assert.deepEqual(H.requirements(source),[{symbol:'eurusd',sec:60}]);
 const p=H.prepare(source,bars,P,60,{'eurusd:60':external});
 const r=P.run('pine',p.source,p.bars,{externalSeries:p.externalSeries});
 assert.equal(r.plots[0].v[119],bars[119].close+20);
 assert.equal(r.plots[0].v[120],bars[119].close+20);
 const G=H.prepare('indicator("Gaps on")\nplot(request.security("eurusd","1",close,gaps=barmerge.gaps_on))',bars,P,60,{'eurusd:60':external}),g=P.run('pine',G.source,G.bars,{externalSeries:G.externalSeries}).plots[0].v;
 assert.deepEqual(g.slice(119,122),[bars[119].close+20,null,bars[121].close+20]);
 assert.equal(r.plots[0].v[121],bars[121].close+20);
 const n=500,cut=H.prepare(source,bars.slice(0,n),P,60,{'eurusd:60':external});
 const short=P.run('pine',cut.source,cut.bars,{externalSeries:cut.externalSeries});
 short.plots.forEach((p,i)=>assert.deepEqual(p.v,r.plots[i].v.slice(0,n)));
 assert.throws(()=>H.prepare(source,bars,P,60),/Load comparison candles/);
});

test('DMI/ADX has correct directional values for monotonic prices and is prefix invariant',()=>{
 const B=bars.map((b,i)=>({...b,open:100+i,close:100+i+.1,high:100+i+.3,low:100+i-.3}));
 const source='indicator("DMI")\n[p,m,a] = ta.dmi(14,14)\nplot(p)\nplot(m)\nplot(a)';
 const x=run(source,B),q=run(source,B.slice(0,500));
 assert.ok(x.plots[0].v[400]>0);assert.equal(x.plots[1].v[400],0);assert.ok(Math.abs(x.plots[2].v[400]-100)<1e-10);
 q.plots.forEach((p,i)=>assert.deepEqual(p.v,x.plots[i].v.slice(0,500)));
});
test('rising checks current value against the whole lookback, not monotonic staircase',()=>{
 const B=bars.slice(0,80).map((b,i)=>({...b,open:[1,4,2,5][i%4],close:[1,4,2,5][i%4],high:6,low:0}));
 const x=run('indicator("Rising")\nplot(ta.rising(close,3) ? 1 : 0)',B);
 assert.equal(x.plots[0].v[3],1);assert.equal(x.plots[0].v[2],0);
});
test('malformed or oversized lengths produce explicit errors instead of NaN or runaway workloads',()=>{
 for(const length of [0,-1,1.5,1000000])assert.throws(()=>run('indicator("Invalid period")\nplot(ta.sma(close,'+length+'))'),/integer from 1 to 5000/);
 assert.throws(()=>run('indicator("Expensive")\nplot(ta.highest(close,5000))'),/too long/);
});

function executionFixture(changes={}){return Array.from({length:80},(_,i)=>({time:1700006400+i*60,open:100,high:100.2,low:99.8,close:100,...changes[i]}));}
function execute(source,B){return P.run('pine','strategy("Execution stress")\n'+source,B,{atrN:14,stopK:1.5}).strategy;}
function bracket(dir,stop,target,extra=''){return 'if bar_index == 20\n    strategy.entry("L",strategy.'+dir+extra+')\n    strategy.exit("X","L",stop='+stop+',limit='+target+')';}
test('long and short gap-open target precedes an opposing intrabar stop',()=>{
 for(const dir of ['long','short']){
  const long=dir==='long',stop=long?98:102,target=long?102:98,open=long?103:97;
  const r=execute(bracket(dir,stop,target),executionFixture({22:{open,high:104,low:96,close:100}}));
  assert.equal(r.trades.length,1);assert.equal(r.trades[0].why,'target');assert.equal(r.trades[0].exit,open);
 }
});
test('same-candle ambiguous bracket respects stop first, while gapped stops fill at open',()=>{
 for(const dir of ['long','short']){
  const long=dir==='long',stop=long?98:102,target=long?102:98;
  let r=execute(bracket(dir,stop,target),executionFixture({21:{high:104,low:96}}));assert.equal(r.trades[0].why,'stop');assert.equal(r.trades[0].exit,stop);
  const open=long?97:103;r=execute(bracket(dir,stop,target),executionFixture({22:{open,high:104,low:96}}));assert.equal(r.trades[0].why,'stop');assert.equal(r.trades[0].exit,open);
 }
});
test('invalid or crossed initial bracket cannot create a fictitious profitable stop',()=>{
 for(const [dir,stop,target] of [['long',101,103],['short',99,97],['long',98,99],['short',102,101]]){
  const r=execute(bracket(dir,stop,target),executionFixture());assert.equal(r.trades.length,0);assert.equal(r.skipped,1);
 }
});
test('limit order cannot claim a same-bar TP that may have occurred before its entry',()=>{
 const B=executionFixture({21:{open:100,high:104,low:98.5,close:100},22:{open:100,high:104,low:99.5,close:100}});
 const r=execute(bracket('long',98,102,',limit=99'),B);assert.equal(r.trades.length,1);assert.equal(r.trades[0].entry,99);assert.equal(r.trades[0].j,22);
});
test('stop-limit activation waits for a later candle; a trailing offset with no start level leaves only the fixed stop',()=>{
 const B=executionFixture();
 assert.equal(execute(bracket('long',98,102,',limit=99,stop=101'),B).trades.length,0);
 const activated=execute(bracket('long',98,102,',limit=99,stop=101'),executionFixture({21:{high:101.5,low:98.5},22:{low:98.5},23:{high:103}}));assert.equal(activated.trades[0].i,22);assert.equal(activated.trades[0].entry,99);
 const exit=more=>execute('if bar_index == 20\n    strategy.entry("L",strategy.long)\n    strategy.exit("X","L",stop=98'+more+')',executionFixture({22:{high:103,close:102},23:{open:102,low:97}})).trades.map(t=>[t.j,t.exit]);
 assert.deepEqual(exit(''),[[23,98]]);assert.deepEqual(exit(',trail_offset=10'),exit(''));
});
test('partial bracket reservations fill half at target and remaining half at stop',()=>{
 const source='if bar_index == 20\n    strategy.entry("L",strategy.long,qty=4)\n    strategy.exit("Half","L",qty_percent=50,stop=98,limit=102)\n    strategy.exit("Run","L",stop=98)\nif strategy.position_size > 0\n    strategy.exit("Half","L",qty_percent=50,stop=98,limit=102)\n    strategy.exit("Run","L",stop=98)';
 const B=executionFixture({22:{high:103,close:102},23:{high:103},24:{low:97}}),result=execute(source,B);
 assert.deepEqual(result.trades.map(t=>[t.exitId,t.qty,t.exit,t.j]),[['Half',2,102,22],['Run',2,98,24]]);
 assert.equal(result.trades.reduce((s,t)=>s+t.qty,0),4);
 const stats=ST.fromScript(B,{rule:'signals',costPct:0,slipPct:0},{strategy:result});
 assert.equal(stats.stats.total,0);
});
test('trailing stop ratchets only from completed candles and does not use future extremes',()=>{
 const source='if bar_index == 20\n    strategy.entry("L",strategy.long,qty=2)\n    strategy.exit("Trail","L",stop=98,trail_points=100,trail_offset=50)';
 const B=executionFixture({22:{high:103,low:99,close:102.8},23:{open:102.8,high:104,low:102.6,close:103.9},24:{open:103.9,low:103,high:104}});
 const x=execute(source,B).trades[0];assert.equal(x.j,24);assert.equal(x.exit,103.5);assert.equal(x.qty,2);
});
test('invalid reversal preserves original position',()=>{
 const r=execute(bracket('long',98,102)+'\nif bar_index == 22\n    strategy.entry("S",strategy.short)\n    strategy.exit("XS","S",stop=98,limit=97)',executionFixture({25:{high:103}}));
 assert.equal(r.trades.length,1);assert.equal(r.trades[0].dir,1);assert.equal(r.trades[0].why,'target');
});

test('large pasted Pine source executes without old character cap',()=>{const x=run('indicator("Long source")\n'+'// '+ 'a'.repeat(60000)+'\nplot(close)');assert.equal(x.plots[0].v[100],bars[100].close);});
test('engulfing failure waits for confirmed opposite wick breach',()=>{const B=[{open:105,close:100,high:106,low:99},{open:99,close:106,high:107,low:98},{open:106,close:104,high:107,low:97},{open:104,close:97,high:105,low:96}];assert.deepEqual(ST.RULES.engulffail.sig(B,{expiry:5}),[0,0,0,-1]);assert.deepEqual(ST.RULES.engulffail.sig(B,{expiry:1}),[0,0,0,0]);});

test('Pine UDT constructors, persistent fields, named arguments and field mutation',()=>{
 const B=bars.slice(0,30),source='indicator("Objects")\ntype State\n    float value = 0.0\n    int count = 0\nvar State state = State.new(value=2.0)\nstate.value += close\nstate.count += 1\nplot(state.value)\nplot(state.count)';
 const q=run(source,B);let sum=2;
 assert.deepEqual(q.plots[0].v,B.map(b=>sum+=b.close));assert.deepEqual(q.plots[1].v,B.map((_,i)=>i+1));
 const shorter=run(source,B.slice(0,12));assert.deepEqual(shorter.plots[0].v,q.plots[0].v.slice(0,12));
});
test('Pine UDT object copies and array references',()=>{
 const source='indicator("Objects")\ntype State\n    float value = 1.0\nvar State original=State.new()\nvar array<State> objects=array.new<State>(0)\nif bar_index == 0\n    array.push(objects,original)\nState alias=array.get(objects,0)\nalias.value += 1\nState duplicate=alias.copy()\nduplicate.value += 10\nplot(original.value)\nplot(duplicate.value)';
 const q=run(source,bars.slice(0,30));assert.deepEqual(q.plots[0].v,Array.from({length:30},(_,i)=>i+2));assert.deepEqual(q.plots[1].v,q.plots[0].v.map(x=>x+10));
});

test('version-pinned Pine libraries expose only exported functions with isolated helper names',()=>{
 const B=bars.slice(0,30),source='indicator("Libraries")\nimport Owner/MathLib/2 as lib\nplot(lib.double(close))';
 const library='//@version=6\nlibrary("MathLib")\nhelper(float x) => x*2\nexport double(float x) => helper(x)';
 assert.throws(()=>P.run('pine',source,B),/requires its exact version source/);
 const opts={librarySources:{'Owner/MathLib/2':library}};
 const q=P.run('pine',source,B,opts);assert.deepEqual(q.plots[0].v,B.map(b=>b.close*2));
 assert.throws(()=>P.run('pine',source.replace('lib.double','lib.helper'),B,opts),/export not found/);
 assert.throws(()=>P.run('pine',source.replace('/2 as','/3 as'),B,opts),/requires its exact version source/);
});

test('Pine pyramiding retains separate fills, average price and partial close quantity',()=>{
 const B=executionFixture({22:{open:101,high:101.5,low:100.5,close:101}});
 const code='strategy("Pyramid",pyramiding=2)\nif bar_index == 20 or bar_index == 21 or bar_index == 22\n    strategy.entry("L",strategy.long,qty=2)\n    strategy.exit("X","L",stop=98)\nif bar_index == 23\n    strategy.close("L",qty=1)\nplot(strategy.position_size)\nplot(strategy.position_avg_price)';
 const q=P.run('pine',code,B,{scriptFirst:true,pointValue:1});assert.equal(q.plots[0].v[22],4);assert.equal(q.plots[1].v[22],100.5);assert.equal(q.plots[0].v[23],4);assert.equal(q.plots[0].v[24],3);assert.equal(q.strategy.trades.filter(t=>t.why==='script').reduce((n,t)=>n+t.qty,0),1);assert.equal(q.strategy.trades.reduce((n,t)=>n+t.qty,0),4);
});

test('nested exact-version libraries resolve shared dependencies and reject cycles',()=>{
 const source='indicator("Dependencies")\nimport Owner/Top/1 as top\nplot(top.value(close))',librarySources={'Owner/Top/1':'library("Top")\nimport Owner/Bottom/2 as bottom\nexport value(float x) => bottom.twice(x)+1','Owner/Bottom/2':'library("Bottom")\nexport twice(float x) => x*2'};
 const B=bars.slice(0,30),q=P.run('pine',source,B,{librarySources});assert.deepEqual(q.plots[0].v,B.map(b=>b.close*2+1));
 assert.throws(()=>P.run('pine',source,B,{librarySources:{...librarySources,'Owner/Bottom/2':'library("Bottom")\nimport Owner/Top/1 as top\nexport twice(float x)=>top.value(x)'}}),/Circular library dependency/);
});
test('strategy.order reduces existing lots by specified quantity rather than reversing the entire position',()=>{
 const B=executionFixture(),source='strategy("Net",pyramiding=1)\nif bar_index == 20\n    strategy.entry("L",strategy.long,qty=4)\n    strategy.exit("X","L",stop=98)\nif bar_index == 23\n    strategy.order("Reduce",strategy.short,qty=1)\nplot(strategy.position_size)';
 const q=P.run('pine',source,B,{scriptFirst:true,pointValue:1});assert.equal(q.plots[0].v[24],3);assert.equal(q.strategy.trades.find(t=>t.why==='order').qty,1);
});
test('deterministic math and string built-ins',()=>{
 const source='indicator("Builtins")\nplot(math.todegrees(math.pi))\nplot(str.tonumber(str.substring("AB123",2)))\nplot(str.length(str.replace_all("aba","a","xy")))\nplot(math.round_to_mintick(10.13))';
 const q=P.run('pine',source,bars.slice(0,30),{mintick:.25});assert.deepEqual(q.plots.map(p=>p.v[0]),[180,123,5,10.25]);
});

test('process_orders_on_close fills at signal close, never earlier intrabar extremes',()=>{
 const B=executionFixture({20:{open:100,high:105,low:97,close:101},21:{open:103,high:104,low:102,close:103}});
 const source='strategy("Close fills",process_orders_on_close=true)\nif bar_index == 20\n    strategy.entry("L",strategy.long,qty=2)\n    strategy.exit("X","L",stop=98,limit=104)\nplot(strategy.position_size)';
 const q=P.run('pine',source,B,{scriptFirst:true,pointValue:1});assert.equal(q.strategy.trades[0].i,20);assert.equal(q.strategy.trades[0].entry,101);assert.equal(q.strategy.trades[0].j,21);assert.equal(q.strategy.trades[0].exit,104);
});
test('immediate close fills current close, ordinary close fills next open',()=>{
 const B=executionFixture({23:{open:100,high:103,low:99,close:102},24:{open:103,high:104,low:102,close:103}});
 const source=flag=>'strategy("Immediate")\nif bar_index == 20\n    strategy.entry("L",strategy.long,qty=2)\n    strategy.exit("X","L",stop=98)\nif bar_index == 23\n    strategy.close("L",qty=1,immediately='+flag+')';
 for(const [flag,j,exit] of [['true',23,102],['false',24,103]]){const q=P.run('pine',source(flag),B,{scriptFirst:true,pointValue:1});const t=q.strategy.trades.find(t=>t.why==='script');assert.equal(t.j,j);assert.equal(t.exit,exit);assert.equal(t.qty,1);}
});

test('OCA cancel removes sibling pending entries only after an actual fill',()=>{
 const B=executionFixture({21:{open:100,high:101,low:98.5,close:99},22:{open:99,high:100,low:96.5,close:98}});
 const source='strategy("OCA cancel",pyramiding=2)\nif bar_index == 20\n    strategy.entry("A",strategy.long,qty=2,limit=99,oca_name="G",oca_type=strategy.oca.cancel)\n    strategy.entry("B",strategy.long,qty=5,limit=97,oca_name="G",oca_type=strategy.oca.cancel)\n    strategy.exit("X","A",stop=90)\n    strategy.exit("Y","B",stop=90)\nplot(strategy.position_size)';
 const q=P.run('pine',source,B,{scriptFirst:true,pointValue:1});assert.equal(q.plots[0].v[22],2);assert.deepEqual(q.strategy.trades.map(t=>[t.id,t.qty]),[['A',2]]);
});
test('OCA reduce decreases sibling quantity, including siblings carried into future bars',()=>{
 const B=executionFixture({21:{open:100,high:101,low:98.5,close:99},22:{open:99,high:100,low:96.5,close:98}});
 const source='strategy("OCA reduce",pyramiding=2)\nif bar_index == 20\n    strategy.order("B",strategy.long,qty=5,limit=97,oca_name="G",oca_type=strategy.oca.reduce)\n    strategy.order("A",strategy.long,qty=2,limit=99,oca_name="G",oca_type=strategy.oca.reduce)\n    strategy.exit("X","A",stop=90)\n    strategy.exit("Y","B",stop=90)\nplot(strategy.position_size)';
 const q=P.run('pine',source,B,{scriptFirst:true,pointValue:1});assert.equal(q.plots[0].v[22],5);assert.deepEqual(q.strategy.trades.map(t=>[t.id,t.qty]),[['A',2],['B',3]]);
});

test('cash and percent-of-equity default quantities respect verified point value and fill price',()=>{
 const B=executionFixture({21:{open:102,high:103,low:101,close:102}});
 const source=(type,value)=>'strategy("Sizing",initial_capital=10000,default_qty_type=strategy.'+type+',default_qty_value='+value+')\nif bar_index == 20\n    strategy.entry("L",strategy.long)\n    strategy.exit("X","L",stop=90)\nplot(strategy.position_size)';
 for(const [type,value,cash] of [['cash',2040,2040],['percent_of_equity',20.4,2040]]){const q=P.run('pine',source(type,value),B,{scriptFirst:true,pointValue:2});assert.ok(Math.abs(q.plots[0].v[21]-cash/(102*2))<1e-10);}
 assert.throws(()=>P.run('pine',source('cash',2040),B,{scriptFirst:true}),/verified contract point value/);
});
test('explicit entry quantity overrides the cash sizing default',()=>{
 const B=executionFixture(),source='strategy("Override",default_qty_type=strategy.cash,default_qty_value=5000)\nif bar_index == 20\n    strategy.entry("L",strategy.long,qty=3)\n    strategy.exit("X","L",stop=90)\nplot(strategy.position_size)';
 const q=P.run('pine',source,B,{scriptFirst:true,pointValue:2});assert.equal(q.plots[0].v[21],3);
});
