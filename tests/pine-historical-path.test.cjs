'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),MS=require('../assets/ms-script.js');
const bars=(open)=>Array.from({length:6},(_,i)=>i===2?{time:i*60,open,high:115,low:85,close:100}:{time:i*60,open:100,high:101,low:99,close:100});
const run=(side,open,model)=>MS.run('pine','//@version=6\nstrategy("Path")\nif bar_index == 0\n    strategy.entry("E",strategy.'+side+',qty=1)\n    strategy.exit("X","E",stop='+ (side==='long'?90:110)+',limit='+(side==='long'?110:90)+')',bars(open),{baseSec:60,scriptFirst:true,pointValue:1,executionModel:model}).strategy.trades[0];
test('documented high-first and low-first paths resolve established long and short brackets',()=>{
 assert.equal(run('long',109,'tradingview-ohlc').exit,110);
 assert.equal(run('long',91,'tradingview-ohlc').exit,90);
 assert.equal(run('short',91,'tradingview-ohlc').exit,90);
 assert.equal(run('short',109,'tradingview-ohlc').exit,110);
 assert.equal(run('long',109,undefined).exit,90);
});
test('opening gaps are filled before an inferred path',()=>{
 assert.equal(run('long',112,'tradingview-ohlc').exit,112);
 assert.equal(run('short',88,'tradingview-ohlc').exit,88);
});

// Hand-calculated examples based on TradingView's historical broker rules.
// https://www.tradingview.com/pine-script-docs/concepts/strategies/
const replay=(lines,first,opts={},second={},version=6,settings='')=>{
 const candles=Array.from({length:6},(_,i)=>({time:i*60,open:100,high:101,low:99,close:100,...(i===1?first:i===2?second:{})}));
 const code='//@version='+version+'\nstrategy("Replay"'+settings+')\nif bar_index == 0\n    '+lines.join('\n    ')+'\nplot(strategy.position_size)';
 return MS.run('pine',code,candles,{baseSec:60,scriptFirst:true,pointValue:1,mintick:1,executionModel:'tradingview-ohlc',...opts});
};
const go=(side='long',args='')=>'strategy.entry("E",strategy.'+side+',qty=1'+args+')';
const exit=args=>'strategy.exit("X","E",'+args+')';
const hi={open:100,high:106,low:90,close:100};
const lo={open:100,high:110,low:94,close:100};
const compact=r=>r.strategy.trades.map(t=>[t.i,t.entry,t.j,t.exit,t.why]);
test('a later breakout cannot be stopped by the earlier low or high',()=>{
 const long=replay([go('long',',stop=104'),exit('stop=96,limit=108')],lo);
 assert.deepEqual(compact(long),[[1,104,1,108,'target']]);
 const short=replay([go('short',',stop=96'),exit('stop=104,limit=92')],hi);
 assert.deepEqual(compact(short),[[1,96,1,92,'target']]);
});
test('a pending limit can only use prices reached after the fill, including the final leg',()=>{
 const src=[go('long',',limit=95'),exit('stop=85,limit=104')];
 assert.deepEqual(compact(replay(src,lo)),[[1,95,1,104,'target']]);
 assert.deepEqual(compact(replay(src,hi)),[[1,95,5,100,'end']]);
 assert.deepEqual(compact(replay(src,{...hi,close:105})),[[1,95,1,104,'target']]);
 assert.equal(replay(src,lo,{executionModel:'conservative'}).strategy.trades[0].why,'end');
});
test('stop-limit orders need a touch after activation and stay active across bars',()=>{
 const src=[go('long',',stop=104,limit=96'),exit('stop=88,limit=103')];
 assert.deepEqual(compact(replay(src,hi)),[[1,96,5,100,'end']]);
 assert.deepEqual(compact(replay(src,lo)),[]);
 assert.deepEqual(compact(replay(src,lo,{},hi)),[[2,96,5,100,'end']]);
 assert.deepEqual(compact(replay(src,lo,{}, {open:95,low:94,high:105,close:100})),[[2,95,2,103,'target']]);
 assert.deepEqual(compact(replay([go('short',',stop=96,limit=104')],lo)),[[1,104,5,100,'end']]);
});
test('the first price reached decides OCA cancellation regardless of source order',()=>{
 const src=['strategy.entry("Far",strategy.long,limit=92,oca_name="G",oca_type=strategy.oca.cancel)',
 'strategy.entry("Near",strategy.long,limit=98,oca_name="G",oca_type=strategy.oca.cancel)'];
 for(const lines of [src,src.slice().reverse()])assert.deepEqual(replay(lines,hi).strategy.trades.map(t=>t.id),['Near']);
});
test('marketable stops are triggered at creation before a gap away',()=>{
 assert.equal(replay([go('long',',stop=98')],{open:90,high:93,low:89,close:91}).strategy.trades[0].entry,90);
});
test('verified limit fill uses the requested price but cannot reuse a prior extreme',()=>{
 const src=[go('long',',limit=96'),exit('stop=89,limit=103')];
 const r=replay(src,hi,{},lo,6,',backtest_fill_limits_assumption=2');
 assert.deepEqual(compact(r),[[1,96,2,103,'target']]);
});
test('trailing stops ratchet only from prices reached since activation',()=>{
 assert.deepEqual(compact(replay([go(),exit('trail_points=4,trail_offset=2')],hi)),[[1,100,1,104,'stop']]);
 assert.deepEqual(compact(replay([go('short'),exit('trail_price=96,trail_offset=2')],lo)),[[1,100,1,96,'stop']]);
 const src=[go('long',',limit=95'),exit('trail_price=104,trail_offset=2')];
 assert.deepEqual(compact(replay(src,hi)),[[1,95,5,100,'end']]);
 assert.deepEqual(compact(replay(src,{...hi,close:105})),[[1,95,2,100,'stop']]);
});
test('partial reservations close in price order, leaving only the remainder at risk',()=>{
 const src=['strategy.entry("E",strategy.long,qty=4)','strategy.exit("Far","E",qty=1,limit=105)',
 'strategy.exit("Near","E",qty=1,limit=103)','strategy.exit("Runner","E",stop=95)'];
 assert.deepEqual(replay(src,hi).strategy.trades.map(t=>[t.exitId,t.qty,t.exit]),[['Near',1,103],['Far',1,105],['Runner',2,95]]);
});
test('a close while flat cannot close a future entry and cancellation removes queued market exits',()=>{
 for(const cmd of ['strategy.close("E")','strategy.close_all()']){
  assert.equal(replay([go(),cmd],hi).plots[0].v[1],1);
  const src=[go()+'\nif bar_index == 1\n    '+cmd+'\n    strategy.cancel_all()'];
  assert.equal(replay(src,hi).plots[0].v[2],1);
 }
});
test('Pine v6 picks the earlier paired exit while v5 keeps absolute prices',()=>{
 const check=(side,bracket,candle)=>[5,6].map(v=>replay([go(side),exit(bracket)],candle,{}, {},v).strategy.trades[0].exit);
 assert.deepEqual(check('long','profit=2,limit=105',hi),[105,102]);
 assert.deepEqual(check('short','profit=2,limit=95',lo),[95,98]);
 assert.deepEqual(check('long','loss=2,stop=95',lo),[95,98]);
 assert.deepEqual(check('short','loss=2,stop=105',hi),[105,102]);
 assert.deepEqual(check('long','profit=8,limit=105',hi),[105,105]);
 assert.deepEqual(check('long','trail_price=109,trail_points=4,trail_offset=2',hi),[100,104]);
 const immediate=replay([go(),exit('profit=0,limit=105,loss=0,stop=94')],hi).strategy.trades[0];
 assert.deepEqual([immediate.i,immediate.j,immediate.exit,immediate.risk],[1,1,100,null]);
});
test('Bar Magnifier walks each lower candle and records the real subbar timestamp',()=>{
 const magnifierBars=Array.from({length:12},(_,i)=>({time:i*30,open:100,high:101,low:99,close:100,...(i===3?lo:{})}));
 const [t]=replay([go('long',',stop=104'),exit('stop=96,limit=108')],lo,{magnifierSec:30,magnifierBars}).strategy.trades;
 assert.deepEqual([t.i,t.j,t.entry,t.exit,t.t0,t.t1],[1,1,104,108,90,90]);
});
test('reducing an OCA order before the farther fill preserves the requested total',()=>{
 const orders=['strategy.order("Far",strategy.long,qty=5,limit=92,oca_name="G",oca_type=strategy.oca.reduce)',
 'strategy.order("Near",strategy.long,qty=2,limit=98,oca_name="G",oca_type=strategy.oca.reduce)'];
 assert.deepEqual(replay(orders,hi).strategy.trades.map(t=>[t.id,t.qty]),[['Near',2],['Far',3]]);
});
test('a trailing stop activated on the final leg survives a gap without backfilling the previous low',()=>{
 const [t]=replay([go('long',',limit=95'),exit('trail_points=8,trail_offset=2')],{...hi,close:105},{},{open:99,low:98,high:104,close:102}).strategy.trades;
 assert.deepEqual([t.j,t.finalStop,t.exit],[2,103,99]);
});
test('close commands operate on existing lots only, even when a new entry shares the ID',()=>{
 const r=replay([go()+'\nif bar_index == 1\n    '+go()+'\n    strategy.close_all()'],hi,{}, {},6,',pyramiding=2');
 assert.deepEqual(r.plots[0].v,[0,1,1,1,1,1]);
 assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.why]),[[1,2,'script'],[2,5,'end']]);
});

test('historical fills match an independent discrete walk across 720 paths',()=>{
  let count=0;const start=100;
  for(const d of [1,-1])for(const kind of ['stop','limit','both'])for(const high of [101,103,105,107,109])for(const low of [91,93,95,97,99])for(let close=low;close<=high;close+=2){
   if(high-start===start-low)continue;
   const stop=start+d*3,limit=start-d*3,entry=kind==='stop'?stop:limit,tp=entry+4*d,sl=entry-4*d;
   const src='//@version=6\nstrategy("test")\nif bar_index==0\n    strategy.entry("E",strategy.'+(d===1?'long':'short')+(kind==='limit'?'':',stop='+stop)+(kind==='stop'?'':',limit='+limit)+')\n    strategy.exit("X","E",limit='+tp+',stop='+sl+')\nplot(strategy.position_size)';
   const bars=Array.from({length:5},(_,i)=>({time:i*60,open:start,high:i===1?high:101,low:i===1?low:99,close:i===1?close:start}));
   const result=MS.run('pine',src,bars,{pointValue:1,mintick:1,scriptFirst:true,executionModel:'tradingview-ohlc'});
   let pos=0,active=false,filled=false,exit=null,x=start;
   for(const end of high-start<start-low?[high,low,close]:[low,high,close]){
    while(x!==end){
     x+=Math.sign(end-x);
     if(x===stop)active=true;
     if(!filled&&x===entry&&(active||kind!=='both')){filled=true;pos=d;}
     if(pos&&(x===tp||x===sl)){exit=x;pos=0;}
    }
   }
   const trade=result.strategy.trades.find(t=>t.i===1);
   assert.deepEqual([!!trade,result.plots[0].v[1],trade?.j===1?trade.exit:null],[filled,pos,exit],JSON.stringify({d,kind,high,low,close,trade}));
   count++;
  }
  assert.equal(count,720);
});

// Recalculation on simulated fills
{
const ST=require('../assets/cp-strategy.js');
const bars=Array.from({length:6},(_,i)=>({time:i*60,open:100,high:106,low:90,close:100+i}));
function replay(body,options={},settings='',data=bars,enabled=true){
  const source='//@version=6\nstrategy("Fill",calc_on_order_fills='+enabled+settings+')\n'+body;
  return MS.run('pine',source,data,{baseSec:60,mintick:1,pointValue:1,executionModel:'tradingview-ohlc',scriptFirst:true,...options});
}
const enter='if bar_index == 0\n    strategy.entry("E",strategy.long)';
const bracket=enter+'\nif strategy.position_size > 0\n    strategy.exit("X","E",stop=strategy.position_avg_price-5,limit=strategy.position_avg_price+5)';
const count='\nvarip int calls = -1\ncalls += 1\nplot(calls)';
const flip='if strategy.position_size <= 0\n    strategy.entry("L",strategy.long)\nelse\n    strategy.entry("S",strategy.short)';
test('recalculation brackets the slipped entry immediately and records actual risk',()=>{
  const result=replay(bracket,{},',slippage=1');
  const t=result.strategy.trades[0];
  assert.deepEqual([t.entry,t.stop,t.target,t.exit,t.i,t.j,t.why],[101,96,106,106,1,1,'target']);
  assert.equal(ST.fromScript(bars,{rule:'signals'},result).trades[0].R,1);
  assert.match(result.notes.join(' '),/lookahead/);
  assert.equal(replay(bracket,{},'',bars,false).strategy.trades[0].j,2);
});
test('short bracket sees the remaining leg, never a pre-entry high',()=>{
  const src=enter.replace('long)','short,stop=98)')+'\nif strategy.position_size < 0\n    strategy.exit("X","E",stop=strategy.position_avg_price+4,limit=strategy.position_avg_price-6)';
  const t=replay(src).strategy.trades[0];
  assert.deepEqual([t.entry,t.stop,t.exit,t.j,t.why],[98,102,92,1,'target']);
});
test('market reversals wait until the next point and a close fill runs once',()=>{
  const r=replay(flip+count);
  assert.deepEqual(r.plots[0].v,[0,4,8,12,16,20]);
  assert.deepEqual(r.strategy.trades.slice(0,5).map(t=>t.entry),[100,106,90,101,100]);
});
test('market close generated mid-leg fills at the next point',()=>{
  const t=replay(enter.replace('long)','long,stop=102)')+'\nif strategy.position_size > 0\n    strategy.close("E")').strategy.trades[0];
  assert.deepEqual([t.entry,t.exit,t.why],[102,106,'script']);
});
test('varip persists across fills while var, moving windows and history commit once',()=>{
  const src=bracket+count+'\nvar int b = -1\nb += 1\nplot(b)\nplot(ta.sma(close,2))\nplot(ta.cum(close))\nplot(strategy.position_size[1])';
  const p=replay(src).plots;
  assert.deepEqual(p.map(x=>x.v),[[0,3,4,5,6,7],[0,1,2,3,4,5],[null,100.5,101.5,102.5,103.5,104.5],[100,201,303,406,510,615],[null,0,0,0,0,0]]);
});
test('simultaneous entries are visible together, no extra pass on rejected pyramiding',()=>{
  const src=enter+'\n    strategy.entry("B",strategy.long)'+count+'\nplot(strategy.position_size)';
  const r=replay(src,{},',pyramiding=2');
  assert.deepEqual([r.plots[0].v[1],r.plots[1].v[1]],[2,2]);
  assert.deepEqual(replay('strategy.entry("A",strategy.long)'+count).plots[0].v,[0,2,3,4,5,6]);
});
test('partial protection and stops set on a later bar do not create initial risk',()=>{
  assert.equal(replay(bracket.replace('stop=', 'qty_percent=50,stop=')).strategy.trades[0].risk,null);
  assert.equal(replay(bracket.replace('if strategy.position_size','if bar_index >= 2 and strategy.position_size')).strategy.trades[0].risk,null);
});
test('a fill can cancel an untouched sibling before the next price move',()=>{
  const r=replay(enter+'\n    strategy.entry("B",strategy.short,stop=94)\nif strategy.position_size > 0\n    strategy.cancel("B")');
  assert.deepEqual(r.strategy.trades.map(t=>t.id),['E']);
});
test('historical alerts distinguish every execution, once per bar and close',()=>{
  const r=replay(bracket+'\nalert("each",alert.freq_all)\nalert("one")\nalert("close",alert.freq_once_per_bar_close)');
  assert.deepEqual(r.historicalAlerts.filter(a=>a.bar===1).map(a=>a.message),['each','one','each','each','close']);
});
test('lower candles provide separate tick opportunities without duplicating history',()=>{
  const rows=bars.flatMap(b=>[{...b,high:102,low:99,close:100},{...b,time:b.time+30}]);
  const r=replay(flip+count,{magnifierSec:30,magnifierBars:rows});
  assert.deepEqual(r.plots[0].v,[0,8,16,24,32,40]);
  assert.equal(r.strategy.trades[4].t0,90);
});
test('unimplemented execution settings and reference rollback fail explicitly',()=>{
  for(const options of [{executionModel:'conservative'},{scriptFirst:false}])assert.throws(()=>replay(enter,options),/TradingView-style/);
  for(const setting of ['margin_long=50','calc_on_every_history_tick=true'])assert.throws(()=>replay(enter,{},','+setting),/unsupported|does not yet support/);
  assert.throws(()=>replay(enter+'\nstrategy.close_all(immediately=true)'),/Immediate closes/);
  assert.throws(()=>replay(enter+'\nvar a=array.new_float(0)\na.push(1)'),/roll back/);
});

test('a marketable limit submitted after a fill waits for another price point',()=>{
  const r=replay(enter+'\nif strategy.position_size == 1\n    strategy.entry("B",strategy.long,limit=110)',{},',pyramiding=2');
  assert.deepEqual(r.strategy.trades.map(t=>t.entry),[100,106]);
});
test('a stop-limit activation alone does not recalculate',()=>{
  const r=replay(enter.replace('long)','long,stop=105,limit=80)')+count);
  assert.deepEqual(r.plots[0].v,[0,1,2,3,4,5]);
});
}

test('a scoped exit does not attach to entries created after its last call', () => {
  const B = Array.from({length:6}, (_, i) => ({
    time:i*60, open:100, high:101, low:i===3?94:99, close:100,
  }));
  function run(from, refresh = false) {
    const exit = 'strategy.exit("Guard"' + (from ? ', from_entry="E"' : '') + ', stop=95)';
    const source = [
      '//@version=6', 'strategy("Scoped fixture", pyramiding=2)',
      'if bar_index == 0', '    strategy.entry("E", strategy.long, qty=1)', '    ' + exit,
      'if bar_index == 2', '    strategy.entry("E", strategy.long, qty=1)',
      ...(refresh ? ['    ' + exit] : []),
    ].join('\n');
    return MS.run('pine', source, B, {
      baseSec:60, scriptFirst:true, pointValue:1, mintick:1, executionModel:'tradingview-ohlc',
    }).strategy.trades.map(t => [t.i,t.j,t.qty,t.exit,t.exitId]);
  }
  assert.deepEqual(run(true), [[1,3,1,95,'Guard'],[3,5,1,100,null]]);
  assert.deepEqual(run(false), [[1,3,1,95,'Guard'],[3,3,1,95,'Guard']]);
  assert.deepEqual(run(true,true), run(false));
});
// https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/
for(const version of [5,6])for(const dir of [1,-1]){
 const side=dir===1?'long':'short',first=dir===1?hi:lo;
 const entry='strategy.entry("E",strategy.'+side+',qty=3)';
 const paired=(percent='')=>[entry,
  'strategy.exit("Scale","E",qty=1'+percent+',profit=6,limit='+(100+dir*4.5)+')',
  'strategy.exit("Runner","E",loss=7,stop='+(100-dir*8)+')'];
 const details=r=>r.strategy.trades.map(t=>[t.exitId,t.qty,t.entry,t.exit,t.pnl]);
 const expected=[['Scale',1,100,100+dir*(version===6?3:4.5),version===6?3:4.5],
  ['Runner',2,100,100-dir*(version===6?3.5:8),version===6?-7:-16]];
 test('paired relative and absolute exits at tick size 0.5, '+side+' v'+version,()=>{
  assert.deepEqual(details(replay(paired(),first,{mintick:0.5},{},version)),expected);
 });
 test('explicit exit qty overrides dynamic zero percent, '+side+' v'+version,()=>{
  for(const openScripts of [true,false]){
   const r=replay(paired(',qty_percent=bar_index'),first,{mintick:0.5,openScripts},{},version);
   assert.deepEqual(details(r),expected);
  }
 });
 test('trailing activation uses the earlier price only in v6, '+side+' v'+version,()=>{
  const trail=exit('trail_price='+(100+dir*8)+',trail_points=7,trail_offset=3');
  const r=replay([entry,trail],first,{mintick:0.5,preserveOpenPositions:true},{},version);
  assert.deepEqual(details(r),version===6?[['X',3,100,100+dir*4.5,13.5]]:[]);
 });
}
test('without an explicit size a zero-percent exit cannot consume a reservation',()=>{
 const lines=[go(),exit('qty_percent=0,limit=104')];
 assert.throws(()=>replay(lines,hi),/Invalid exit quantity/);
 assert.deepEqual(compact(replay(lines,hi,{openScripts:true,preserveOpenPositions:true})),[]);
});
test('seeded partial brackets preserve paired fill prices and per-contract commissions',()=>{
 let seed=81421;
 const draw=n=>{seed=seed*16807%2147483647;return seed%n;};
 for(let k=0;k<128;k++){
  const version=5+(k%2),dir=k%4<2?1:-1,qty=2+draw(8),slice=1+draw(qty-1);
  const target=1+draw(23),profit=1+draw(23),stop=1+draw(36),loss=1+draw(36);
  const win=(version===6?Math.min(target,profit):target)/4;
  const risk=(version===6?Math.min(stop,loss):stop)/4;
  const lines=[
   'strategy.entry("E",strategy.'+(dir===1?'long':'short')+',qty='+qty+')',
   'strategy.exit("Scale","E",qty='+slice+',qty_percent=bar_index,limit='+(100+dir*target/4)+',profit='+profit+')',
   'strategy.exit("Runner","E",stop='+(100-dir*stop/4)+',loss='+loss+')'
  ];
  const result=replay(lines,dir===1?hi:lo,{mintick:0.25,quantityStep:1,openScripts:k%8<4},{},version,
   ',commission_type=strategy.commission.cash_per_contract,commission_value=0.125');
  const rest=qty-slice;
  assert.deepEqual(result.strategy.trades.map(t=>[t.exitId,t.i,t.j,t.entry,t.exit,t.qty,t.fees,t.pnl]),[
   ['Scale',1,1,100,100+dir*win,slice,slice/4,slice*(win-.25)],
   ['Runner',1,1,100,100-dir*risk,rest,rest/4,-rest*(risk+.25)]
  ],'seed 81421 case '+k);
 }
});
