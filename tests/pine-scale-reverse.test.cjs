'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const H=require('../assets/astraea-htf'),P=require('../assets/ms-script');
const source=fs.readFileSync(path.join(__dirname,'fixtures/pine-weekly/scale-reverse.pine'),'utf8');
const run=(code,bars,step=1)=>H.runScript(code,bars,P,60,{},{market:'xau',scriptFirst:true,executionModel:'tradingview-ohlc',pointValue:1,quantityStep:step,mintick:.01,preserveOpenPositions:true});
const bar=(i,o=10000,h=o,l=o,c=o)=>({time:i*60,open:o/100,high:h/100,low:l/100,close:c/100,volume:1});
const flat=()=>Array.from({length:14},(_,i)=>bar(i));
const cents=x=>Math.round(100*x);

test('one net order pays one fixed fee across two old lots and the new position',()=>{
  for(const size of [7,8,10]){
    const r=run(source.replace('qty=10)','qty='+size+')'),flat()),trades=r.strategy.trades;
    assert.equal(r.plots[1].v[11],size-8);
    assert.equal(cents(trades.reduce((s,t)=>s+t.fees,0)),size===8?600:800);
  }
});

test('partial price and market exits respect contract increments',()=>{
  for(const step of [1,.1])for(const command of ['strategy.exit("T","A",qty_percent=50,profit=5)','strategy.close("A",qty_percent=50)']){
    const bars=flat();bars[2]=bar(2,10000,10006);
    const r=run('//@version=6\nstrategy("Scale")\nif bar_index==0\n    strategy.entry("A",strategy.long,qty=5)\nif bar_index==1\n    '+command+'\nplot(strategy.position_size)',bars,step);
    assert.equal(r.strategy.trades[0].qty,step===1?2:2.5);
  }
});

test('trailing activation at a decimal tick boundary survives representation error',()=>{
  const bars=flat().map((_,i)=>bar(i,10001));bars[2]=bar(2,10001,10021,10000,10001);
  const r=run('//@version=6\nstrategy("Touch")\nif bar_index==0\n    strategy.entry("A",strategy.long,qty=1)\n    strategy.exit("T","A",trail_points=20,trail_offset=5)\nplot(strategy.position_size)',bars);
  assert.deepEqual(r.strategy.trades.map(t=>[t.j,cents(t.exit)]),[[2,10016]]);
});

// Independent cents-only replay. A and B enter on consecutive opens. Walk
// every tick of the four protected candles, then net ten units and flatten.
function walk(bars,d,activation=8){
  const fills=[],prices=bars.map(b=>[b.open,b.high,b.low,b.close].map(cents));
  let a=5,b=3,best=null,trim=true;
  const first=prices[5][0],second=prices[6][0];
  function fill(id,i,j,q,entry,exit,fee){
    fills.push([id,i,j,q,entry,exit,fee,d*(exit-entry)*q-fee]);
  }
  function visit(px,j){
    const gain=(px-first)*d,other=(px-second)*d;
    if(trim&&(gain>=6||gain<=-7)){
      fill('A',5,j,2,first,px,280);
      a-=2;trim=false;
    }
    if(gain>=activation)best=Math.max(best??activation,gain);
    if(a&&best!==null&&gain<=best-4){
      fill('A',5,j,a,first,px,320);a=0;
    }
    if(b&&(other>=12||other<=-10)){
      fill('B',6,j,b,second,px,400);b=0;
    }
  }
  for(let j=7;j<=10;j++){
    const [o,h,l,c]=prices[j];
    let here=o;visit(here,j);
    for(const end of h-o<o-l?[h,l,c]:[l,h,c]){
      while(here!==end){here+=Math.sign(end-here);visit(here,j);}
    }
  }
  const flip=prices[11][0],exit=prices[12][0],remaining=10-a-b;
  if(a)fill('A',5,11,a,first,flip,60*a);
  if(b)fill('B',6,11,b,second,flip,260);
  const fee=200+20*remaining;
  fills.push(['flip',11,12,remaining,flip,exit,fee,-d*(exit-flip)*remaining-fee]);
  return fills;
}
const typed=source.replace('var int bias=0',[
  'enum Bias','    up','    down',
  'method signOf(Bias self) => self==Bias.up?1:-1',
  'var Bias bias=Bias.down'
].join('\n')).replace('c>o?1:-1','c>o?Bias.up:Bias.down')
  .replaceAll('bias>0','bias.signOf()>0')
  .replace('trail_points=8','trail_price=strategy.opentrades.entry_price(0)+bias.signOf()*12*syminfo.mintick,trail_points=8');
test('multi-timeframe scaling, trailing and net reversal reconcile on randomized tick paths',()=>{
  let seed=421;
  const random=n=>Math.floor((seed=seed*16807%2147483647)*n/2147483647);
  for(let k=0;k<(process.env.PINE_SCALE_STRESS?1000:50);k++){
    const bars=flat(),d=k%2===0?1:-1;
    bars[4]=bar(4,10000,10001,9999,10000+d);
    for(let i=5;i<=12;i++){
      const o=9992+random(17),h=o+random(18),l=o-random(18);
      bars[i]=bar(i,o,h,l,l+random(h-l+1));
    }
    // Also exercise off-step entries and net orders with the same whole-contract oracle.
    for(const code of [source,source.replace(/qty=(5|3|10)\)/g,'qty=$1.75)'),typed,typed.replace('version=6','version=5')]){
      const expected=walk(bars,d,code.includes('version=5')?12:8);
      const r=run(code,bars);
      const actual=r.strategy.trades.map(t=>[t.id,t.i,t.j,t.qty,cents(t.entry),cents(t.exit),cents(t.fees),cents(t.pnl)]);
      assert.deepEqual(actual,expected,'history '+k+' '+code.slice(0,12)+' typed '+code.includes('enum Bias'));
      assert.equal(cents(r.plots[0].v.at(-1)),expected.reduce((s,t)=>s+t[7],0));
      assert.equal(r.plots[1].v.at(-1),0);
    }
  }
});

test('an unaffordable reversal remainder cannot absorb part of the fixed fee',()=>{
  const r=run(source.replace('initial_capital=100000','initial_capital=1000,margin_long=100,margin_short=100').replace('qty=10)','qty=100)'),flat());
  assert.equal(r.plots[1].v[11],0);
  assert.equal(cents(r.plots[0].v.at(-1)),-600);
});
test('equal distances in ticks keep the simulator low-first tie rule',()=>{
  const bars=flat();
  bars[5]=bar(5,9996);
  bars[7]=bar(7,9993,10010,9976,9981);
  const trim=run(source,bars).strategy.trades.find(t=>t.exitId==='trim');
  assert.equal(cents(trim.exit),9990);
});
for(const version of [5,6]){
  test('v'+version+' incomplete trailing exits fail even in inactive branches',()=>{
    const src='//@version='+version+'\nstrategy("Check")\nif bar_index==100\n    strategy.exit("X","A",';
    for(const args of ['qty=1','trail_points=4','trail_price=102','trail_offset=2','trail_price=102,trail_points=4'])
      assert.throws(()=>run(src+args+')',flat()),/strategy.exit.*trail_offset.*line 4/i,args);
    for(const args of ['profit=8','stop=95','trail_price=102,trail_offset=2','trail_points=4,trail_offset=2','1,100,8','stop=close>100?95:na'])
      assert.doesNotThrow(()=>run(src+args+')',flat()));
  });
}
test('v4 accepts legacy inactive exits without a price',()=>{
  assert.doesNotThrow(()=>run('//@version=4\nstrategy("Legacy")\nif bar_index==100\n    strategy.exit("X","A",qty=1)',flat()));
});
