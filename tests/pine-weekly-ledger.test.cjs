'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test');
const H=require('../assets/astraea-htf'),P=require('../assets/ms-script');
const cents=n=>Math.round(n*100);
const ticks=({open,high,low,close})=>[open,high,low,close].map(cents);

// Independent integer-tick calculation for the two fixture strategies only.
// Signals are evaluated at the close. Each market order fills at the next open.
function reference(bars,weeks,bracket,confirmed){
  const trades=[],prices=bars.map(ticks);
  let lot=null,order=null;
  function close(j,exit,reason){
    const {dir,i,entry,qty}=lot;
    trades.push([dir===1?'L':'S',i,j,qty,entry,exit,qty*((exit-entry)*dir-50),reason]);
    lot=null;
  }
  for(let j=0;j<bars.length;j++){
    const [o,h,l,c]=prices[j];
    if(order){
      if(lot)close(j,o-lot.dir,order.dir?'reverse':'script');
      if(order.dir)lot={...order,i:j,entry:o+order.dir,qty:order.dir===1?3:2};
      order=null;
    }
    if(lot&&bracket){
      const {dir,entry,dist}=lot;
      const extremes=h-o<o-l?[h,l]:[l,h];
      for(const px of [o,...extremes]){
        const move=(px-entry)*dir;
        if(move<=-dist){close(j,(px===o?o:entry-dir*dist)-dir,'stop');break;}
        if(move>=2*dist){close(j,px===o?o:entry+dir*2*dist,'target');break;}
      }
    }
    const time=bars[j].time;
    if(time<Date.UTC(2026,10,1)/1000||time>=Date.UTC(2026,11,22)/1000){
      if(lot)order={dir:0};
      continue;
    }
    if(bracket&&lot)continue;
    const week=weeks.filter(w=>confirmed?w.time+5*86400-3600<=time+86400:w.time<time-5*86400).at(-1);
    const [,wh,wl,wc]=ticks(week);
    const abovePivot=3*c-(wh+wl+wc),aboveMean=2*c-prices[j-1][3]-prices[j-2][3];
    const dir=abovePivot>0&&aboveMean>0?1:abovePivot<0&&aboveMean<0?-1:0;
    if(dir&&dir!==lot?.dir)order={dir,dist:Math.round((wh-wl)/5)};
  }
  assert.equal(lot,null);
  return trades;
}
function compare(bars,weeks,name){
  const bracket=name.startsWith('bracket'),confirmed=name.endsWith('confirmed');
  let src=fs.readFileSync(path.join(__dirname,'fixtures/pine-weekly',bracket?'bracket.pine':'trend.pine'),'utf8');
  if(confirmed)src=src.replaceAll('[1]','').replace('lookahead_on','lookahead_off');
  if(name.includes('map'))src=src.replace('mid=ta.sma(close,3)',[
    'var prices=map.new<int,float>()',
    'twoBack=prices.put(bar_index%2,close)',
    'oneBack=prices.get((bar_index+1)%2)',
    'mid=(oneBack+twoBack+close)/3'
  ].join('\n'));
  const r=H.runScript(src,bars,P,86400,{'self:604800':weeks},{market:'xau',scriptFirst:true,executionModel:'tradingview-ohlc',pointValue:1,quantityStep:.1,mintick:.01,preserveOpenPositions:true});
  const actual=r.strategy.trades.map(t=>[t.id,t.i,t.j,t.qty,cents(t.entry),cents(t.exit),cents(t.pnl),t.why]);
  const expected=reference(bars,weeks,bracket,confirmed);
  assert.deepEqual(actual,expected);
  assert.equal(r.strategy.terminal.openTrades.length,0);
  return actual;
}
const names=['trend','bracket','bracket-confirmed','trend-map','bracket-map','bracket-map-confirmed'];
function data(row,i){
  const day=new Date(Date.UTC(2026,9,26+Math.floor(i/5)*7+i%5));
  const time=day.getTime()/1000-(day.getUTCMonth()===9?7200:3600);
  const [open,high,low,close]=row;
  return {time,open,high,low,close,volume:0};
}
function weekly(bars){
  return bars.filter((_,i)=>i%5===0).map((b,i)=>{
    const group=bars.slice(i*5,i*5+5);
    return {...b,high:Math.max(...group.map(x=>x.high)),low:Math.min(...group.map(x=>x.low)),close:group.at(-1).close};
  });
}
test('weekly signals, reversals, brackets and fees agree with integer-tick accounting',()=>{
  let seed=137;
  const rand=n=>Math.floor(((seed=seed*16807%2147483647)/2147483647)*n);
  const runs=process.env.PINE_WEEKLY_STRESS ? 500 : 20;
  for(let k=0;k<runs;k++){
    let c=380000;
    const bars=Array.from({length:44},(_,i)=>{
      const o=c+rand(6001)-3000;
      c=o+rand(10001)-5000;
      return data([o,Math.max(o,c)+rand(4900),Math.min(o,c)-rand(4800),c].map(x=>x/100),i);
    });
    for(const name of names){
      try{compare(bars,weekly(bars),name);}
      catch(e){e.message=name+" history "+k+": "+e.message;throw e;}
    }
  }
});
if(process.env.PINE_WEEKLY_WINDOW)test('Fusion Markets daily and weekly chart sample reconciles trade by trade',()=>{
  function read(file){
    return fs.readFileSync(path.join(process.env.PINE_WEEKLY_WINDOW,file+'.txt'),'utf8').trim().split(/\r?\n/).reverse().map(s=>{
      const [d,m,...p]=s.split(' '),[open,high,low,close]=p.map(Number);
      return {time:Date.parse(d+' '+m+' 2026 UTC')/1000-(m==='Oct'?7200:3600),open,high,low,close,volume:0};
    });
  }
  const bars=read('daily'),weeks=read('weekly');
  assert.equal(bars.length,44);
  assert.deepEqual(weekly(bars),weeks.slice(1));
  for(const name of names){
    const rows=compare(bars,weeks,name);
    console.log(name,rows.length,rows.reduce((s,t)=>s+t[6],0)/100);
  }
});
