// Published Pine that used to stop the editor (24 Dec 2026, owner: "so he can run any code and run any indicator and strategy").
// Each line is a small script of our own and the value TradingView's documentation gives for it.
const test=require('node:test'),assert=require('node:assert/strict'),P=require('../assets/ms-script.js'),H=require('../assets/astraea-htf.js');
const T0=Date.UTC(2024,0,1)/1000,B=Array.from({length:300},(_,i)=>{const o=100+Math.sin(i/9)*10+i*.05,c=100+Math.sin((i+1)/9)*10+(i+1)*.05;return {time:T0+i*3600,open:o,high:Math.max(o,c)+.5,low:Math.min(o,c)-.5,close:c,volume:100+i};});
const run=(body,head='//@version=6\nindicator("t",overlay=true)\n')=>H.runScript(head+body.replace(/¶/g,'\n'),B,P,3600,{},{market:'xau',scriptFirst:true,executionModel:'tradingview-ohlc'});
const last=(body,head)=>run(body,head).plots.map(p=>p.v.at(-1)),said=expr=>run('label.new(bar_index,high,'+expr+')').drawings.at(-1).text;
const text=(code,expr)=>run(code+'¶label.new(bar_index,high,'+expr+')').drawings.at(-1).text;

test('text over several lines keeps its characters and the error still names the right line',()=>{
  assert.equal(text('s="""a "q"¶  b"""','s'),'a "q"\n  b');
  assert.equal(text("s=close>0 ? '''x''' : \"y\"",'s'),'x');
  assert.deepEqual(last('plot(input.int(3,tooltip="one¶     two"))'),[3]);
  assert.throws(()=>run('s="""a¶b¶c"""¶plot(zzz)'),/zzz.*line 6/);
});
test('several statements after an arrow are a block of their own',()=>{
  assert.deepEqual(last('a=0¶b=0¶switch¶    close>0 => a:=1, b:=2¶plot(a)¶plot(b)'),[1,2]);
  assert.deepEqual(last('f(x)=>m=x*2, n=m+1, m*n¶plot(f(2))'),[20]);
  assert.deepEqual(last('a=array.new<float>()¶switch¶    close>0 => a.push(1), a.push(2)¶plot(a.size())'),[2]);
});
test('arguments can be given by their published names',()=>{
  assert.deepEqual(last('plot(str.length(string="abc"))¶plot(str.pos(source="abc",str="c"))¶a=array.from(5,6)¶array.push(id=a,value=8)¶plot(array.get(id=a,index=2))¶plot(math.max(number0=1,number1=4))'),[3,2,8,4]);
});
test('text: joined with +=, filled with lists, numbers inside words',()=>{
  assert.equal(text('s="a"¶s+="b"','s'),'ab');
  assert.equal(text('string s=na¶s+="b"','s+", more"'),'b, more');
  assert.equal(said('str.format("{0} {1}",array.from(1.23456,2),"z")'),'[1.23456, 2] z');
  assert.equal(said('str.tostring(12.5,"$0.00")+"/"+str.tostring(3,"# bars")+"/"+str.tostring(-1.5,"#.0 pts")'),'$12.50/3 bars/-1.5 pts');
});
test('dates roll over, and a date without a zone is UTC on every computer',()=>{
  assert.deepEqual(last('plot(timestamp(2024,3,0,0,0))¶plot(timestamp(2024,13,1,0,0))¶plot(timestamp("UTC",2024,3,0,0,0))¶plot(timestamp("20 Feb 2020 15:30 GMT+0200"))¶plot(timestamp("Jan 01 2024 00:00"))').slice(2),[Date.UTC(2024,1,29),Date.UTC(2020,1,20,13,30),Date.UTC(2024,0,1)]);
  assert.deepEqual(last('plot(time("",2)-time[2])¶plot(time("",-3)-time)¶plot(timeframe.in_seconds("1M"))'),[0,10800000,2628003]);
});
test('lists: text and objects sort, a slice is a window on its list, a v6 list of conditions',()=>{
  assert.equal(text('a=array.from("b","a","c")¶a.sort()','a.join("")'),'abc');
  assert.equal(text('type P¶    int x¶    string s¶a=array.from(P.new(3,"c"),P.new(1,"a"))¶a.sort(sort_field="x")','a.first().s'),'a');
  assert.equal(text('a=array.from(1,2,3,4)¶b=a.slice(1,3)¶b.push(9)¶b.set(0,7)','str.tostring(a)+str.tostring(b)'),'[1, 7, 3, 9, 4][7, 3, 9]');
  assert.deepEqual(last('var array<bool> m=array.new<bool>(3,true)¶m.push(m.shift())¶plot(m.size())'),[3]);
});
test('a copy of an object, methods on a false value, overloads by int and float',()=>{
  assert.deepEqual(last('type P¶    int x¶p=P.new(3)¶q=P.copy(p)¶q.x:=5¶plot(p.x)¶plot(q.x)'),[3,5]);
  assert.deepEqual(last('method f(bool b)=>b?1:2¶x=false¶plot(x.f())'),[2]);
  assert.deepEqual(last('f(int x)=>1¶f(float x)=>2¶plot(f(close>100?1.0:1.5))¶plot(f(close))¶plot(f(3))').slice(1),[2,1]);
});
test('matrix questions and the eigenvalues of a symmetric matrix',()=>{
  const v=last('m=matrix.new<float>(2,2,2)¶m.set(0,1,1)¶m.set(1,0,1)¶e=m.eigenvalues()¶plot(e.get(0))¶plot(e.get(1))¶plot(m.is_binary()?1:0)¶plot(matrix.new<float>(2,2,0.5).is_stochastic()?1:0)');
  assert.ok(Math.abs(v[0]-1)<1e-9&&Math.abs(v[1]-3)<1e-9);assert.deepEqual(v.slice(2),[0,1]);
});
test('strategy settings TradingView accepts run, with a note where the data is missing',()=>{
  const r=run('if bar_index%20==0¶    strategy.entry("Z",strategy.long,qty=0)¶    strategy.entry("L",strategy.long)¶strategy.exit("X","L",loss=500,trail_points=10,trail_offset=0)¶plot(strategy.closedtrades)','//@version=6\nstrategy("s",pyramiding=500,use_bar_magnifier=true)\n');
  assert.ok(r.plots[0].v.at(-1)>0);assert.ok(!JSON.stringify(r.strategy).includes('"Z"'),'an order of zero is not placed');
  assert.ok(r.notes.some(n=>/Bar Magnifier/.test(n))&&r.notes.some(n=>/zero or less/.test(n)));
});
test('the libraries published scripts import most',()=>{
  const z=run('import TradingView/ZigZag/7 as z¶var zz=z.newInstance(z.Settings.new(1,10))¶zz.update()¶plot(zz.pivots.size())¶p=zz.lastPivot()¶plot(na(p)?na:p.end.price)');
  assert.ok(z.plots[0].v.at(-1)>=4&&z.drawings.length>=6);assert.ok(z.notes.some(n=>/own version/.test(n)));
  const at=z.plots[1].v.at(-1);assert.ok(B.some(b=>b.high===at||b.low===at),'a pivot stands on a real high or low');
  const hi=Math.max(...B.map(b=>b.high)),lo=Math.min(...B.map(b=>b.low));
  assert.deepEqual(last('import PineCoders/AllTimeHighLow/1 as t¶import PineCoders/VisibleChart/4 as v¶plot(t.hi())¶plot(v.low())¶plot(v.bars())'),[hi,lo,300]);
  assert.deepEqual(last('import PineCoders/ConditionalAverages/1 as c¶import PineCoders/getSeries/1 as g¶plot(c.avgWhen(bar_index,bar_index%2==0))¶plot(array.size(g.rollOnTimeWhen(close,86400000)))'),[149,24]);
  const r=last('import TradingView/TechnicalRating/3 as t¶[a,b,c]=t.calcRatingAll()¶plot(a)¶plot(b)¶plot(c)');
  assert.ok(r.every(x=>x>=-1&&x<=1)&&Math.abs(r[0]-(r[1]+r[2])/2)<1e-9);
  assert.throws(()=>run('import someone/Private/1 as p¶plot(p.f())'),/someone\/Private\/1.*Source code/);
});
test('a rate to no currency is no conversion',()=>{
  assert.deepEqual(last('plot(request.currency_rate(syminfo.currency,""))'),[1]);
});
test('what TradingView refuses stays refused, and the plain engine keeps its rules',()=>{
  assert.throws(()=>run('strategy.close("L",when=close>open)','//@version=6\nstrategy("s")\n'),/when/);
  assert.throws(()=>run('plot(nothere)'),/Unknown name/);
  assert.throws(()=>run('a=array.from(1)¶plot(a.get(3))'),/out of bounds/);
  assert.throws(()=>P.run('pine','//@version=6\nindicator("t")\nplot(timestamp(2024,13,1,0,0))',B,{}),/Invalid timestamp/);
});
test('code pasted from a chat or a web page: fences, odd spaces, curly quotes and long dashes',()=>{
  assert.deepEqual(H.runScript('```pine\n//@version=6\nindicator(\u201ct\u201d)\nx\u00a0= 5 \u2212 2\u200b\nplot(x)\n```',B,P,3600,{},{market:'xau',scriptFirst:true}).plots[0].v.at(-1),3);
  assert.equal(said('"a \u201cb\u201d \u2013 c"'),'a \u201cb\u201d \u2013 c');
});
test('text between curly quotes keeps its quotes and backslashes',()=>{
  assert.equal(said('\u201csay "hi"\u201d'),'say "hi"');
  assert.equal(said('\u201csay \\"hi\\"\u201d'),'say "hi"');
  assert.equal(said('\u201ca\\\\\u201d'),'a\\');
  assert.equal(said('\u201ca\\\u201d'),'a\\');
  assert.equal(said('\u201ca\\nb\u201d'),'a\nb');
});
test('na as a list index, an alert message or a corner of a box does not stop the script',()=>{
  assert.deepEqual(last('a=array.from(1.,2.)¶int i=na¶a.set(i,9)¶plot(a.get(i))¶plot(a.get(1))'),[null,2]);
  assert.deepEqual(last('string m=na¶alert(m)¶plot(1)'),[1]);
  assert.deepEqual(last('chart.point p=na¶box.new(p,p,color.red)¶line.new(p,p)¶plot(1)'),[1]);
});
test('a function whose body is a switch, an if or a loop on the arrow line',()=>{
  assert.deepEqual(last('f(x)=>switch x¶    1 => 10¶    => 20¶plot(f(1))¶plot(f(2))'),[10,20]);
  assert.deepEqual(last('f(x)=>for i=0 to 3¶    x+i¶plot(f(2))'),[5]);
});
test('averages: values worked out by hand',()=>{
  const near=(expr,want)=>{const got=run('n=bar_index+1.0¶s=bar_index==2?na:n*n¶plot('+expr+')').plots[0].v;want.forEach((x,i)=>x===null?assert.equal(got[i],null,expr+' '+i):assert.ok(Math.abs(got[i]-x)<1e-9,expr+' '+i+' '+got[i]));};
  near('ta.swma(n*n)',[null,null,null,(1+8+18+16)/6]);
  near('ta.ema(n*n,3)',[null,null,14/3,31/3,53/3]);
  near('ta.ema(s,2)',[null,2.5,null,2.5+(16-2.5)*2/3]);
  near('ta.wma(s,2)',[null,3,null,(4+32)/3,(16+50)/3]);
  near('ta.highest(s,2)',[null,4,4,16,25]);
  near('ta.highestbars(-n,3)',[null,null,-2,-2]);
  near('ta.percentile_linear_interpolation(n,4,25)',[null,null,null,1.5,2.5]);
});
test('crosses are measured from the last candle where both had a value',()=>{
  const at=expr=>run('a=bar_index==1?na:bar_index<2?1.:3.¶e=bar_index<3?2.:3.¶plot('+expr+'?1:0)').plots[0].v.slice(0,3);
  assert.deepEqual(at('ta.crossover(a,2)'),[0,0,1]);assert.deepEqual(at('ta.cross(a,2)'),[0,0,1]);
  const flat=expr=>run('a=bar_index<2?2.:3.¶plot('+expr+'?1:0)').plots[0].v.slice(0,4);
  assert.deepEqual(flat('ta.crossover(a,2)'),[0,0,1,0]);assert.deepEqual(flat('ta.cross(a,2)'),[0,0,0,0]);
});
test('rounding: half goes away from zero',()=>{
  assert.deepEqual(last('plot(math.round(-2.5))¶plot(math.round(2.5))¶plot(math.round(1.005,2))¶plot(math.round(-1.25,1))¶plot(math.round(3.999,2))¶plot(math.round(12.3456,3))'),[-3,3,1.01,-1.3,4,12.346]);
});
// Values a published engine measured on TradingView itself, or the user manual's own words.
test('numbers as text: masks, volume, percent, very large and very small',()=>{
  const each=(pairs)=>pairs.forEach(([expr,want])=>assert.equal(said(expr),want,expr));
  each([['str.tostring(2.675,"#.##")','2.68'],['str.tostring(0.5,"#.0")','.5'],['str.tostring(0.5,"#.#")','0.5'],['str.tostring(-0.001,"0.0")','0.0'],
    ['str.tostring(5,"+#;-#")','+5'],['str.tostring(-5,"+#;-#")','-5'],['str.tostring(1234567.891,"#,###.##")','1,234,567.89'],['str.tostring(0.256,"#.#%")','25.6%'],
    ['str.tostring(1234.5678,format.volume)','1.235K'],['str.tostring(999.5,format.volume)','1000'],['str.tostring(0.5,format.percent)','0.50%'],
    ['str.tostring(1e21)','1E21'],['str.tostring(1/3)','0.3333333333'],['str.tostring(matrix.new<int>(2,2,1))','[1, 1]\n[1, 1]']]);
});
test('str.format: grouping, quotes, styles and a placeholder with no value',()=>{
  assert.equal(said('str.format("{0} {0,number,integer} {1,number,percent} {2}",1234.5678,0.256)'),'1,234.568 1,235 26% {2}');
  assert.equal(said('str.format("{0,number,#.##} {1,number,+#.0;-#.0}",2.675,-1.25)'),'2.67 -1.2');
  assert.equal(said("str.format(\"it''s '{0}' {0}\",1)"),"it's {0} 1");
});
test('missing text is empty text, and replacing finds every place the words start',()=>{
  assert.equal(text('string z=na¶int k=na','str.tostring(str.length(z))+str.tostring(str.contains("abc",z))+str.replace("aaa","a","-",k)+str.replace("aaa","aa","-",1)'),'0true-aaa-');
  assert.deepEqual(last('plot(str.split("","").size())¶plot(str.tonumber(" 12.5 "))'),[1,12.5]);
});
test('dates as text: the zone name follows summer time, milliseconds, a missing time',()=>{
  assert.equal(said('str.format_time(timestamp("UTC",2024,7,1,15,5),"h:mm a z Z","America/New_York")'),'11:05 AM EDT -0400');
  assert.equal(said('str.format_time(timestamp("UTC",2024,1,1,15,5)+7,"HH:mm:ss.S SSS z","Europe/London")'),'15:05:00.7 007 GMT');
  assert.equal(text('int z=na','str.format_time(z,"yyyy-MM-dd","UTC")'),'1970-01-01');
});
test('lists: a missing position, an empty range and an empty list',()=>{
  const list=(code)=>text('a=array.from(10,20,30,40)¶int z=na¶'+code,'str.tostring(a)');
  assert.equal(list('a.fill(5,z,2)'),'[5, 5, 30, 40]');assert.equal(list('a.fill(5,1,z)'),'[10, 5, 5, 5]');assert.equal(list('a.fill(5,3,1)'),'[10, 20, 30, 40]');
  assert.equal(list('a.insert(z,77)'),'[10, 20, 30, 40, 77]');
  assert.equal(text('a=array.from(10,20,30)¶int z=na','str.tostring(a.slice(z,2))+str.tostring(a.slice(1,z))+str.tostring(a.percentrank(z))+str.tostring(array.new_bool(0).every())'),'[10, 20][20, 30]0false');
});
test('strategy statistics: run-up, percentages, capital held, worked out by hand',()=>{
  const flat=[100,100,100,102,106,98,103,104,104,104].map((c,i)=>({time:T0+i*3600,open:i?[100,100,100,102,106,98,103,104,104,104][i-1]:100,close:c,volume:1})).map(b=>({...b,high:Math.max(b.open,b.close),low:Math.min(b.open,b.close)}));
  const go=(body,opts='')=>H.runScript('//@version=6\nstrategy("t",overlay=true,initial_capital=1000'+opts+')\n'+body.replace(/¶/g,'\n'),flat,P,3600,{},{market:'xau',scriptFirst:true,executionModel:'tradingview-ohlc'}).plots.map(p=>p.v.at(-1));
  // In at the open of candle 2 (100), best 106, worst 98 after a realised peak of 1000, out at the open of candle 7 (103).
  const trade='if bar_index==1¶    strategy.entry("L",strategy.long)¶if bar_index==6¶    strategy.close("L")¶',near=(got,want)=>want.forEach((x,i)=>assert.ok(Math.abs(got[i]-x)<1e-9,i+': '+got[i]+' '+x));
  near(go(trade+'plot(strategy.max_runup)¶plot(strategy.max_runup_percent)¶plot(strategy.max_drawdown)¶plot(strategy.max_drawdown_percent)¶plot(strategy.avg_trade_percent)¶plot(strategy.avg_winning_trade_percent)¶plot(strategy.closedtrades.max_runup(0))¶plot(strategy.closedtrades.max_drawdown(0))'),[6,100*6/1006,2,.2,3,3,6,2]);
  // A fee of 1 an order: the entry fee is part of what the trade cost and of its worst moment. The candle after the exit does not count.
  near(go(trade+'plot(strategy.closedtrades.max_runup(0))¶plot(strategy.closedtrades.max_drawdown(0))¶plot(strategy.closedtrades.profit_percent(0))',',commission_type=strategy.commission.cash_per_order,commission_value=1'),[5,3,100/101]);
  near(go('if bar_index==1¶    strategy.entry("L",strategy.long,qty=2)¶plot(strategy.opentrades.capital_held)'),[200]);
});
test('names that do not exist: a strategy value stops the script, an option says what is used',()=>{
  assert.throws(()=>run('plot(strategy.max_drawdwn)','//@version=6\nstrategy("t")\n'),/Unknown name "strategy.max_drawdwn"/);
  assert.match(run('plot(close,style=plot.style_histgram)').notes.join(' '),/plot\.style_histgram is not a Pine name.*Did you mean plot\.style_histogram\?/);
  assert.doesNotMatch(run('plot(close,style=plot.style_histogram,linestyle=plot.linestyle_dashed)').notes.join(' '),/not a Pine name/);
});
test('a field of the object a call hands back can be changed',()=>{
  assert.deepEqual(last('type P¶    float a¶    string s="x"¶q=array.from(P.new(1),P.new(2))¶q.get(1).a:=9¶q.get(1).a+=1¶q.last().s+="y"¶plot(q.get(1).a)¶plot(q.get(0).a)¶plot(str.length(q.get(1).s))'),[10,1,2]);
});
