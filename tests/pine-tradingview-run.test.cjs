'use strict';
// Scripts pasted from TradingView run (22 Dec 2026): every line of the fixture lists is a small script of its own (¶ = a new line),
// and three long ones use what published scripts use together. How the editors run them: runScript in assets/astraea-htf.js.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const M=require('../assets/ms-script.js'),H=require('../assets/astraea-htf.js'),D=require('../assets/cp-pine-draw.js');
const dir=path.join(__dirname,'fixtures/pine-tradingview'),read=f=>fs.readFileSync(path.join(dir,f),'utf8'),rows=f=>read(f).split('\n').filter(Boolean);
function make(n,sec,t0){let s=7;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;let p=3500;return Array.from({length:n},(_,i)=>{const o=p,c=p+Math.sin(i/40)*2+(rnd()-.5)*12;p=c;return {time:t0+i*sec,open:+o.toFixed(2),high:+(Math.max(o,c)+rnd()*4).toFixed(2),low:+(Math.min(o,c)-rnd()*4).toFixed(2),close:+c.toFixed(2),volume:100+Math.floor(rnd()*900)};});}
const T0=Date.UTC(2024,0,1)/1000,B=make(700,3600,T0),five=make(700*12,300,T0);
const run=(code,opts={},given)=>{const o={scriptFirst:true,executionModel:'tradingview-ohlc',preserveOpenPositions:true,market:'btcusd',...opts},ext=given||{};
  if(!given)for(const q of H.openRequirements(code,B,M,3600,o))if(q.sec===300&&q.symbol==='self')ext['self:300']=five;
  return H.runScript(code,B,M,3600,ext,o);};
const last=(code,i=0)=>run(code).plots[i].v.at(-1),head='//@version=5\nindicator("x")\n';
function all(list,wrap){const failed=[];for(const row of list){const code=wrap(row.replace(/¶/g,'\n'));try{run(code);}catch(e){failed.push(row.slice(0,90)+' :: '+e.message);}}assert.deepEqual(failed,[]);}
// The shared list includes a v5 numeric pivot condition. CE10101 requires a bool in v6.
const pivotCondition='if ta.pivothigh(5,5)';
test('the original pivot drawing probe fails at its condition in v6',()=>{
  const probe=rows('probes.txt').find(row=>row.startsWith(pivotCondition));
  assert.ok(probe);
  assert.throws(()=>run('//@version=6\nindicator("Pivot")\n'+probe.replace(/¶/g,'\n')),/bool condition.*line 3/);
});
for(const v of [5,6])test('built-ins, drawings, requests and collections run in Pine v'+v,()=>all(rows('probes.txt'),c=>`//@version=${v}\n${/\bstrategy\(|\bindicator\(/.test(c)?'':'indicator("x", overlay=true)\n'}${v===6?c.replace(pivotCondition,'if not na(ta.pivothigh(5,5))'):c}`));
for(const v of [5,6])test('strategy functions run in Pine v'+v,()=>all(rows('strategies.txt').map(q=>q.replace(/^v\d /,'')),c=>`//@version=${v}\n${/\bstrategy\(/.test(c)?'':'strategy("x", overlay=true)\n'}${c}`));
test('scripts of Pine v1 to v4 run',()=>{const failed=[];for(const row of rows('legacy.txt')){const at=row.indexOf('|'),v=row.slice(0,at),code=(v==='1'?'':`//@version=${v}\n`)+row.slice(at+1).replace(/¶/g,'\n');try{run(code);}catch(e){failed.push(row.slice(0,90)+' :: '+e.message);}}assert.deepEqual(failed,[]);});
test('three long scripts: a dashboard with sessions, a strategy with a table, a volume profile',()=>{
  const dash=run(read('dash.pine'));assert.equal(dash.tables.length,1);assert.equal(dash.tables[0].cells['0,1'].text,'1H');assert.ok(dash.backgrounds.length&&dash.drawings.length);
  const vp=run(read('vp.pine'));assert.equal(vp.polylines.length,1);assert.ok(vp.drawings.filter(d=>d.drawing==='box').length>=20);
  const st=run(read('strat.pine'));assert.ok(st.strategy);assert.ok(st.notes.some(n=>/point value 1/.test(n)),'the assumed contract is said');
});
test('request.security reads closed higher candles only, for any expression',()=>{
  const r=run(head+'f() => [ta.ema(close, 5), ta.highest(high, 3)]\n[e, h] = request.security(syminfo.tickerid, "240", f())\nplot(e)\nplot(h)\nplot(request.security(syminfo.tickerid, "240", close))');
  const H4=[];for(let i=0;i<B.length;i+=4)H4.push({close:B[Math.min(i+3,B.length-1)].close,high:Math.max(...B.slice(i,i+4).map(b=>b.high))});
  let e=null;const emas=H4.map((b,i)=>{e=i<4?null:i===4?H4.slice(0,5).reduce((s,q)=>s+q.close,0)/5:e+(b.close-e)/3;return e;});
  for(const i of [100,333,698]){const done=Math.floor((i+1)/4)-1;assert.equal(r.plots[2].v[i],H4[done].close);if(i>300)assert.ok(Math.abs(r.plots[0].v[i]-emas[done])<1e-6);assert.equal(r.plots[1].v[i],Math.max(...H4.slice(done-2,done+1).map(b=>b.high)));}
  // the future of the series never changes a value already shown
  const cut=H.runScript(head+'plot(request.security(syminfo.tickerid,"D",ta.rsi(close,3)))',B.slice(0,500),M,3600,{},{market:'btcusd'}),full=run(head+'plot(request.security(syminfo.tickerid,"D",ta.rsi(close,3)))',{},{});
  assert.deepEqual(cut.plots[0].v.slice(0,490),full.plots[0].v.slice(0,490));
});
test('lookahead_on is kept when it is safe and refused, with a note, when it would show the future',()=>{
  const safe=run(head+'plot(request.security(syminfo.tickerid,"240",close[1],lookahead=barmerge.lookahead_on))'),unsafe=run(head+'plot(request.security(syminfo.tickerid,"240",close,lookahead=barmerge.lookahead_on))');
  assert.equal(safe.plots[0].v[100],B[99].close);assert.ok(!safe.notes.some(n=>/lookahead/.test(n)));
  assert.equal(unsafe.plots[0].v[101],B[99].close);assert.ok(unsafe.notes.some(n=>/lookahead_on/.test(n)));
});
test('a market or a figure with no feed reads na and is named; the same pair elsewhere uses this feed; the script still runs',()=>{
  const r=run(head+'plot(request.security("NASDAQ:AAPL","D",close))\nplot(request.financial(syminfo.tickerid,"TOTAL_REVENUE","FQ"))\nplot(close)');
  assert.ok(r.plots[0].v.every(v=>v===null));assert.ok(r.plots[1].v.every(v=>v===null));assert.equal(r.plots[2].v.at(-1),B.at(-1).close);
  assert.ok(r.notes.some(n=>/NASDAQ:AAPL/.test(n))&&r.notes.some(n=>/request\.financial/.test(n)));
  assert.equal(H.marketOf('FX:EURUSD'),'eurusd');assert.equal(H.marketOf('OANDA:XAUUSD'),'xau');assert.equal(H.marketOf('SP:SPX'),null);assert.equal(H.marketOf('NASDAQ:EURUSD'),null);
});
test('new built-ins give the published numbers',()=>{
  assert.equal(last(head+'plot(array.from(1,2,3,4).percentile_linear_interpolation(50))'),2.5);
  assert.equal(last(head+'m=matrix.new<float>(2,2,0)\nm.set(0,0,4)\nm.set(0,1,7)\nm.set(1,0,2)\nm.set(1,1,6)\nplot(m.det())\nplot(m.inv().get(0,0))'),10);
  assert.ok(Math.abs(last(head+'m=matrix.new<float>(2,2,0)\nm.set(0,0,4)\nm.set(0,1,7)\nm.set(1,0,2)\nm.set(1,1,6)\nplot(m.det())\nplot(m.inv().get(0,0))',1)-.6)<1e-12);
  let obv=0;B.forEach((b,i)=>{if(i)obv+=Math.sign(b.close-B[i-1].close)*b.volume;});assert.equal(last(head+'plot(ta.obv)'),obv);
  const text=run(head+'plot(close)\nif barstate.islast\n    alert(str.format("{0,number,#.##}|{1,date,yyyy-MM-dd}|{0,number,integer}",1234.567,timestamp("UTC",2024,1,2,0,0)))');assert.equal(text.historicalAlerts[0].message,'1234.57|2024-01-02|1,235');
  const st=run(head+'import TradingView/ta/7 as t\n[a,b]=t.supertrend2(3,10)\n[c,d]=ta.supertrend(3,10)\nplot(a-c)\nplot(t.ema2(close,20)-ta.ema(close,20))');for(const p of st.plots)assert.ok(p.v.slice(400).every(v=>Math.abs(v)<1e-6));assert.ok(st.notes.some(n=>/own version/.test(n)));
});
test('what the script shows besides its lines becomes one list for the charts to paint',()=>{
  const r=run('//@version=5\nindicator("x",overlay=true)\na=plot(high)\nb=plot(low)\nfill(a,b,color.new(color.red,80))\nbgcolor(close>open?color.new(color.green,90):na)\nbarcolor(color.blue)\nplotcandle(open,high,low,close)\nif barstate.islast\n    t=table.new(position.top_right,1,1)\n    t.cell(0,0,"hi")\n    l=line.new(bar_index-5,high,bar_index,high)\n    m=line.new(bar_index-5,low,bar_index,low)\n    linefill.new(l,m,color.red)');
  const buy=run(head+'plotshape(close>open,text="Buy",location=location.belowbar,color=color.green)\nplot(close,display=display.data_window)');assert.deepEqual([buy.plots[0].text,buy.plots[0].below,buy.plots[1].hidden],['Buy',true,true]);{const row=D.rowsOf(buy,B)[0];assert.deepEqual([row.drawing,row.k,row.shape,row.loc,row.text],['plot','shape','xcross','belowbar','Buy']);}
  const rows=D.rowsOf(r,B);assert.deepEqual(rows.map(x=>x.drawing),['background','fill','candles','candles','linefill','line','line','table']);
  assert.equal(rows[1].a.at(-1),B.at(-1).high);const calls=[];const ctx=new Proxy({},{get:(t,k)=>k in t?t[k]:k==='measureText'?s=>({width:s.length*6}):(...a)=>{calls.push(k);},set:(t,k,v)=>{t[k]=v;return true;}});
  D.paint(ctx,700,300,rows,B,{logicalToCoordinate:j=>j},{priceToCoordinate:v=>v-3000},undefined);assert.ok(calls.includes('fillText')&&calls.includes('fillRect'));
});
test('exact timeframes come from a stored one that divides them, and one failed load does not stop the script',async()=>{
  const asked=[],frames={'5m':300,'15m':900,'1h':3600,'1d':86400};
  const got=await H.loadRequests([{symbol:'self',sec:2700},{symbol:'self',sec:86400},{symbol:'eurusd',sec:3600},{symbol:'self',sec:7}],B,3600,frames,async(s,id,sec,from,to)=>{asked.push(s+id);if(s==='eurusd')throw Error('down');return make(50,sec,to-50*sec);});
  assert.deepEqual(asked.sort(),['eurusd1h','self15m','self1d']);assert.deepEqual(Object.keys(got).sort(),['self:2700','self:86400']);assert.equal(got['self:2700'][1].time-got['self:2700'][0].time,2700);
});
test('gold, FX and index days change at the New York close, and Sunday evening belongs to Monday',()=>{
  // Fri 5 Jan 2024 20:00 UTC on, no candles from Friday 22:00 to Sunday 23:00 UTC (18:00 in New York, winter)
  const G=[];let p=2000;for(let t=Date.UTC(2024,0,4,0)/1000;t<Date.UTC(2024,0,10)/1000;t+=3600){const d=new Date(t*1000),w=d.getUTCDay(),h=d.getUTCHours();if(w===6||w===5&&h>=22||w===0&&h<23||h===22)continue;p+=(h%5)-2;G.push({time:t,open:p,high:p+1+h/10,low:p-1-h/10,close:p+.5,volume:1});}
  const at=(d,h)=>G.findIndex(b=>b.time===Date.UTC(2024,0,d,h)/1000),r=H.runScript(head+'plot(request.security(syminfo.tickerid,"D",high))\nplot(timeframe.change("D")?1:0)\nplot(time("D"))',G,M,3600,{},{market:'xau'});
  const thu=G.filter(b=>b.time>=Date.UTC(2024,0,4,23)/1000&&b.time<Date.UTC(2024,0,5,23)/1000),mon=G.filter(b=>b.time>=Date.UTC(2024,0,7,23)/1000&&b.time<Date.UTC(2024,0,8,23)/1000),top=L=>Math.max(...L.map(b=>b.high));
  assert.equal(r.plots[0].v[at(8,12)],top(thu),'Monday noon still reads Friday, not a Sunday stub');assert.equal(r.plots[0].v[at(9,3)],top(mon));
  assert.equal(r.plots[1].v[at(7,23)],1);assert.equal(r.plots[1].v[at(8,0)],0);assert.equal(r.plots[2].v[at(8,12)],Date.UTC(2024,0,7,23));
});
test('a script that names its own timeframe runs on those candles, and shows a value only after its candle closed',()=>{
  const own=run('//@version=5\nindicator("p",timeframe="240",timeframe_gaps=false)\nx=ta.sma(close,5)\nplot(x)\nbgcolor(close>open?color.red:na)\nif close>open\n    label.new(bar_index,high,"a")'),asked=run('//@version=5\nindicator("p")\nplot(request.security(syminfo.tickerid,"240",ta.sma(close,5)))');
  assert.deepEqual(own.plots[0].v,asked.plots[0].v);assert.equal(own.plots[0].v.length,B.length);assert.equal(own.drawings.length,0);assert.ok(own.notes.some(n=>/runs on 240 candles/.test(n)));
  assert.equal(Object.values(own.backgrounds)[0].length,B.length);assert.deepEqual(run('//@version=5\nindicator("p",timeframe="")\nplot(close)').plots[0].v,B.map(b=>b.close));
});
