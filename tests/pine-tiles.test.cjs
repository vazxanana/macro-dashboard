// Pine tiles (tile.table, tile.chart), history of Pine's own names and requests inside an if (24 Dec 2026)
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../assets/ms-script.js'),H=require('../assets/astraea-htf.js'),T=require('../assets/cp-tiles.js');
const B=Array.from({length:480},(_,i)=>{const o=100+10*Math.sin(i/15),c=100+10*Math.sin((i+1)/15);return {time:1704067200+i*3600,open:o,high:Math.max(o,c)+1,low:Math.min(o,c)-1,close:c,volume:10};});
const run=(body,kind='indicator')=>H.runScript('//@version=6\n'+kind+'("t",overlay=true)\n'+body,B,M,3600,{},{openScripts:true,scriptFirst:true,executionModel:'tradingview-ohlc',preserveOpenPositions:true,market:'xau'});
const cell=(t,x,y)=>t.cells.find(q=>q.x===x&&q.y===y)?.v;
test('a tile table keeps values, tidies text and clears by range',()=>{
  const t=run('h=tile.table.header_cell("A",tile.format.volume,sortable=true)\ng=tile.table.header_cell("B",display=display.none)\nt=tile.table("Name","Under it",headers=[h,g])\nif barstate.islast\n    t.cell(0,0,bar_index)\n    t.cell(1,0," two\\n  words ",tooltip="tip")\n    t.cell(0,1,5)\n    t.cell(1,1,6)\n    t.cell(0,2,7)\n    t.clear(na,1)\n    t.clear(0,2)').tiles[0];
  assert.deepEqual([t.title,t.description,t.headers],['Name','Under it',[{title:'A',format:'volume',sortable:true,hidden:false},{title:'B',format:'price',sortable:false,hidden:true}]]);
  assert.equal(t.cells.length,2);assert.equal(cell(t,0,0),479);assert.equal(cell(t,1,0),'two words');
});
test('a tile chart keeps its plots in step with its x axis and drops the oldest 200 past 2,000',()=>{
  const t=run('c=tile.chart("C",x_format=tile.format.date)\nvar tile.chart.plot p=c.plot("P",color.red)\nfor i=0 to 4\n    c.push_x(bar_index*5+i)\n    p.set_y(c.length()-1,bar_index*5+i,i==0?color.green:na)\nplot(c.length())');
  const c=t.tiles[0];assert.equal(t.plots[0].v.at(-1),2400);assert.equal(c.x.at(-1),2399);assert.equal(c.x[0],400);assert.equal(c.plots[0].y.length,c.x.length);assert.equal(c.plots[0].y[0],400);
  const again=run('c=tile.chart("C")\np=c.plot("P",plot_id="one")\nc.push_x(bar_index)\np.set_y(c.length()-1,close)\nif bar_index==470\n    c.clear()').tiles[0];assert.equal(again.x.length,9);assert.equal(again.plots.length,1);
});
test('what the manual refuses is refused',()=>{
  for(const [code,why] of [['if close>open\n    tile.table("a")',/global scope/],['tile.chart("a")\ntile.chart("b")\ntile.table("c")\ntile.table("d")',/up to three/],['c=tile.chart("a")\nc.plot("x")',/up to 10 plots/],['c=tile.chart("a")\nc.push_x(1)',/greater than/],['t=tile.table("a")\nt.cell(0,50,1)',/row must be/],
    ['h=tile.table.header_cell("A")\nt=tile.table("a",headers=[h])\nt.cell(1,0,1)',/column must be/],['c=tile.chart("a")\nvar p=c.plot("x")\np.set_y(0,1)',/not on the tile chart/]])assert.throws(()=>run(code),why,code);
});
test('a name called tile stays the script’s own',()=>assert.equal(run('tile=array.from(3,4)\nplot(tile.get(1))').plots[0].v[5],4));
test('a name of Pine’s own keeps its past when it is read inside an if',()=>{
  const s='if ta.crossover(close,ta.sma(close,20))\n    strategy.entry("L",strategy.long)\nif ta.crossunder(close,ta.sma(close,20))\n    strategy.close("L")\n';
  const r=run(s+'var seen=0\nif strategy.closedtrades>strategy.closedtrades[1]\n    for i=strategy.closedtrades[1] to strategy.closedtrades-1\n        seen+=1\nvar opened=0\nif strategy.position_size>0 and strategy.position_size[1]==0\n    opened+=1\nplot(seen)\nplot(opened)','strategy');
  assert.ok(r.strategy.trades.length>2);assert.equal(r.plots[0].v.at(-1),r.strategy.trades.length);assert.equal(r.plots[1].v.at(-1),r.strategy.trades.length+r.strategy.terminal.openTrades.length);
});
test('a request inside an if is worked out on every candle of its timeframe, and only closed ones are read',()=>{
  const f='days()=>\n    var a=array.new<float>()\n    if barstate.isconfirmed\n        a.push(close)\n    a\n';
  assert.equal(run(f+'n=0\nif barstate.islast\n    n:=request.security(syminfo.tickerid,"1D",days()).size()\nplot(n)').plots[0].v.at(-1),20);
  const g=run(f+`x=request.security(syminfo.tickerid,"1D",days())\nplot(na(x)?na:x.size())\nplot(request.security(syminfo.tickerid,"1D",bar_index+1))`).plots;assert.deepEqual(g[0].v,g[1].v,"a list shows only what had closed by then");
  const a=run('x=request.security(syminfo.tickerid,"1D",ta.sma(close,3))\nplot(bar_index>400?x:na)').plots[0].v,b=run('float x=na\nif bar_index>400\n    x:=request.security(syminfo.tickerid,"1D",ta.sma(close,3))\nplot(x)').plots[0].v;assert.deepEqual(b,a);assert.ok(a.at(-1)>0);
  // the block's own variable is not mistaken for a global of the same name
  assert.equal(run('k=1.0\nfloat x=na\nif barstate.islast\n    k=2.0\n    x:=request.security(syminfo.tickerid,"1D",close*0+k)\nplot(x)').plots[0].v.at(-1)===1,false);
});
test('numbers and times on a tile, and its sort',()=>{
  assert.deepEqual([T.format(1234567,'volume'),T.format(-5.2,'percent'),T.format(1234.5,'price',3),T.format(null,'price'),T.format(1704067200000,'datetime'),T.format(1704067200000,'time',undefined,3600)],['1.23M','\u22125.20%','1,234.500','\u2205','1 Jan 2024, 00:00','01:00']);
  const t={headers:null,cells:[{x:0,y:0,v:10},{x:0,y:1,v:null},{x:0,y:2,v:9}]};assert.deepEqual(T.grid(t,{x:0,dir:1}).rows.map(r=>r[0].v),[9,10,null]);assert.deepEqual(T.grid(t,{x:0,dir:-1}).rows.map(r=>r[0].v),[10,9,null]);
  assert.deepEqual(T.ticks(0,10,5),[0,2,4,6,8,10]);
});
test('a pattern with a repeat inside a repeat gives the usual answer and never hangs',()=>{
  const q=s=>JSON.stringify(s),match=(t,re)=>{let got=null;const r=run('var string m=str.match('+q(t)+','+q(re)+')\nif barstate.islast\n    label.new(bar_index,close,"<"+m+">")');got=r.drawings.find(d=>d.text!==undefined&&String(d.text).startsWith('<')).text;return got.slice(1,-1);};
  for(const [t,re] of [['NASDAQ:AAPL, NYSE:BRK.A,ES1!','^(?:(?:\\w+:)?\\w+(?:\\.\\w+){0,2}!?(?:,\\s*)?)+$'],['x aab aaab','(a+b\\s?)+'],['foo.bar.baz!','(\\w+\\.)*?\\w+!'],['ab12cd','([a-z]+|\\d+)+'],['a,b,,c','([^,]*,)+'],['on one','\\b(o\\w+\\s?){2}\\b'],['zzz','(a*b)+'],['aXbX','((a|b)+X)+$'],['[x] (y)','(\\[[^\\]]+\\]\\s*)+']]){
    const m=new RegExp(re).exec(t);assert.equal(match(t,re),m?m[0]:'',re);}
  const t=Date.now();assert.equal(match('a'.repeat(40)+'!','^(a+)+$'),'');assert.ok(Date.now()-t<3000);
});
test('who is buying or selling reads empty, and says so',()=>{const r=run('plot(aggressor_side==aggressor.buy?1:0)');assert.equal(r.plots[0].v[9],0);assert.ok(r.notes.some(n=>/aggressor_side/.test(n)));});
