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
  assert.equal(said('str.format("{0} {1}",array.from(1.23456,2),"z")'),'[1.235, 2] z');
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
