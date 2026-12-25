// This site's own versions of PineCoders/Time, TradingView/RelativeValue and TradingView/ValueAtTime (24 Dec 2026)
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../assets/ms-script.js'),H=require('../assets/astraea-htf.js');
const B=Array.from({length:480},(_,i)=>{const o=100+10*Math.sin(i/15),c=100+10*Math.sin((i+1)/15);return {time:1704067200+i*3600,open:o,high:Math.max(o,c)+1,low:Math.min(o,c)-1,close:c,volume:10+i%7};});
const run=b=>H.runScript('//@version=6\nindicator("t",overlay=true)\n'+b,B,M,3600,{},{openScripts:true,scriptFirst:true,executionModel:'tradingview-ohlc',market:'btc'});
const last=b=>run(b).plots.map(p=>p.v.at(-1)),text=b=>run(b).drawings.at(-1).text,near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' '+b);
test('Time: offsets and periods in words',()=>{
  assert.deepEqual(last('import PineCoders/Time/4 as t\nplot(t.timeFrom("bar",-2,"days")-time)\nplot(t.timeFrom("close",2,"chart")-time)\nplot(t.timeFrom("bar",-1,"months")-timestamp("UTC",2023,12,20,23,0,0))'),[-172800000,10800000,0]);
  assert.equal(text('import PineCoders/Time/4 as t\nif barstate.islast\n    label.new(bar_index,high,t.formattedNoOfPeriods(60000,"minutes")+"|"+t.formattedNoOfPeriods(7200000,"hours")+"|"+t.formattedNoOfPeriods(1000,"seconds")+"|"+t.formattedNoOfPeriods(172800000))'),'1 minute|2 hours|1 second|2 days');
});
test('ValueAtTime: the stored value nearest a time, method and function of one name',()=>{
  const v=last('import TradingView/ValueAtTime/2 as v\nv.Data d=v.collectData(close)\n[a,b]=d.valueAtTimeOffset(86400000)\n[x,y,z]=v.valueAtPeriodOffset(close,"1W")\n[m,n,o,p]=v.getDataAtPeriodOffsets(array.from("1D","YTD"),close)\nplot(a)\nplot(x)\nplot(y)\nplot(z)\nplot(m.get(0))\nplot(n.get(1))');
  assert.deepEqual(v,[B[455].close,B[311].close,B[311].time*1000,B[479].close,B[455].close,B[0].time*1000]);
  assert.equal(last('import TradingView/ValueAtTime/2 as v\nd=v.collectData(close,timeframeLimit="1D")\nplot(d.times.size())')[0],25);
});
test('RelativeValue and ta.relativeVolume average the same hour of past days',()=>{
  const day=i=>Math.floor(i/24),at=479%24,past=[1,2,3].map(k=>(day(479)-k)*24+at),one=past.reduce((s,i)=>s+B[i].volume,0)/3,sum=past.reduce((s,i)=>{let q=0;for(let j=day(i)*24;j<=i;j++)q+=B[j].volume;return s+q;},0)/3;
  const v=last('import TradingView/RelativeValue/4 as rv\nimport TradingView/ta/10 as t\nbool a=timeframe.change("1D")\nplot(rv.averageAtTime(volume,3,a))\nplot(rv.averageAtTime(volume,3,a,false))\nplot(rv.averageAtTime(volume,3,"1D"))\n[now,was,ratio]=t.relativeVolume(3,"1D",true)\nplot(was)\nplot(now/was-ratio)\nplot(rv.calcCumulativeSeries(volume,a)-now)');
  near(v[0],sum);near(v[1],one);near(v[2],sum);near(v[3],sum);near(v[4],0);near(v[5],0);
});
test('text and numbers can be added to by an if or a switch',()=>{
  assert.equal(text('var string s="a"\ns+=if barstate.islast\n    "b"\nelse\n    ""\nif barstate.islast\n    label.new(bar_index,high,s)'),'ab');
  assert.deepEqual(last('n=1\nn+=switch\n    close>0 => 2\n    => 3\nf()=>\n    k=10\n    k-=if close>0\n        4\n    k\nplot(n)\nplot(f())'),[3,6]);
});
