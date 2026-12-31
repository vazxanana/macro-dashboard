const test=require('node:test'),assert=require('node:assert/strict');
const {inspect,history,trigger}=require('../assets/cp-smart.js');
const {drawNorm}=require('../assets/backtest-engine.js');
const bars=()=>Array.from({length:24},(_,time)=>({time,high:103,low:101,close:102,volume:10}));
const h={type:'h',price:100};
test('line sweep, role change, held retest and invalidation',()=>{
 const b=bars();
 assert.equal(inspect(h,b).state,'Untested');
 b.push({time:24,high:102,low:99,close:101,volume:16});
 assert.equal(inspect(h,b).state,'Sweep');
 assert.ok(trigger('volume',inspect(h,b),b));
 assert.ok(trigger('twin',inspect(h,b),b,1));
 b.push({time:25,high:101,low:98,close:99});
 assert.equal(inspect(h,b).state,'Breakout');
 b.push({time:26,high:100,low:98,close:99});
 assert.equal(inspect(h,b).state,'Retest held');
 assert.equal(inspect(h,b).side,-1);
 b.push({time:27,high:103,low:99,close:102});
 assert.ok(inspect(h,b).dead);
 assert.equal(inspect({...h,smart:{since:28}},b).state,'Untested');
});
test('zone depth and acceptance, then invalidation',()=>{
 const b=bars(),d={type:'r',p1:98,p2:100,t1:20,t2:23};
 b.push({time:24,high:102,low:99,close:99});
 assert.equal(inspect(d,b).depth,.5);
 b.push({time:25,high:100,low:98,close:99});
 assert.equal(inspect(d,b).state,'Accepted');
 b.push({time:26,high:100,low:95,close:96});
 assert.ok(inspect(d,b).dead);
});
test('no future outcomes and stop first on ambiguous candles',()=>{
 const b=bars();b[16].low=100;b[21].low=100;
 b[22]={time:22,high:120,low:80,close:102};
 const s=inspect({type:'lp',p1:100},b);
 assert.equal(history(b,s,1).n,0);
 const result=history(b.concat(bars()),s,1);
 assert.equal(result.n,1);assert.equal(result.ties,1);assert.deepEqual(result.hits,[0,0,0]);
});
test('normal drawings stay ordinary, options survive reload and untrusted fields are dropped',()=>{
 const smart={tf:'1h',alert:'sweep',near:true,since:12};
 const list=drawNorm([h,{...h,smart:{...smart,unknown:1}}]);
 assert.equal(list[0].smart,undefined);assert.deepEqual(list[1].smart,smart);
});
test('one dot per visit at the deepest wick, limited to the zone and replay horizon',()=>{
 const b=bars(),d={type:'r',p1:98,p2:100,t1:20,t2:23};
 assert.deepEqual(inspect(d,b).touches,[]);
 b.push({time:24,high:102,low:99.5,close:101});
 assert.deepEqual(inspect(d,b).touches,[{time:24,price:99.5}]);
 b.push({time:25,high:102,low:99,close:101},{time:26,high:103,low:101,close:102},{time:27,high:102,low:97,close:101});
 const result=inspect(d,b);
 assert.equal(result.count,2);
 assert.deepEqual(result.touches,[{time:25,price:99},{time:27,price:98}]);
 assert.deepEqual(inspect(h,b).touches,[{time:24,price:100},{time:27,price:100}]);
 const mirrored=b.map(c=>({...c,high:200-c.low,low:200-c.high,close:200-c.close}));
 assert.deepEqual(inspect({...d,p1:102},mirrored).touches,[{time:25,price:101},{time:27,price:102}]);
});
test('rate uses all past tests, suppresses thin samples and replaces penetration',()=>{
 const {rate,label}=require('../assets/cp-smart.js');
 assert.doesNotMatch(rate({n:19,reject:19}),/%/);
 assert.equal(rate({n:20,reject:0}),'Past rejection 0% (0/20)');
 const s={state:'Rejected',count:2,lo:1,hi:2,depth:.67,sample:{n:64,reject:44,breaks:16}};
 assert.equal(label(s),'Rejected · 2 tests · Past rejection 69% (44/64)');
 assert.doesNotMatch(label({...s,group:2}),/%/);
});
test('immediate failures and unresolved windows stay in the rejection denominator',()=>{
 const b=bars().concat(bars().slice(0,8));
 b[16].low=100;b[21]={high:101,low:98,close:99};
 const s={lo:100,hi:100,unit:2,side:1};
 const failure=history(b,s);
 assert.deepEqual([failure.n,failure.breaks,failure.instant,failure.held,failure.reject],[1,1,1,0,0]);
 b[21].close=102;
 const flat=history(b,s);
 assert.deepEqual([flat.n,flat.breaks,flat.reject,flat.held],[1,0,0,1]);
 b[22]={high:106,low:98,close:99};
 const tie=history(b,s);
 assert.equal(tie.breaks,1);assert.equal(tie.reject,0);
 b[22].close=104;
 assert.equal(history(b,s).reject,1);
 assert.equal(history(b.slice(0,-1),s).n,0);
});
const {makeZone,choices,pattern}=require('../assets/cp-smart.js');
test('trendline and parallel channels project in bars and exclude the two anchors',()=>{
 const b=bars().map((c,i)=>({...c,open:102+i,high:103+i,low:101+i,close:102+i}));
 const d={type:'t',t1:10,t2:18,p1:110,p2:118,smart:{tf:'1h'}};
 b[20].low=119;
 const s=inspect(d,b,1);
 assert.equal(s.lo,123);assert.deepEqual(s.touches,[{time:20,price:120}]);
 assert.equal(inspect(d,b.slice(0,18),1),null);
 assert.equal(inspect({...d,t2:10},b,1),null);
 const channel={...d,type:'c',off:4,smart:{level:1,tf:'1h'}};
 assert.equal(inspect(channel,b,1).lo,127);
 assert.equal(inspect(drawNorm([channel])[0],b,1).lo,127);
});
test('retracements use enabled rows, selected level and reverse setting',()=>{
 const b=bars(),d={type:'f',p1:90,p2:110,t1:3,t2:15,smart:{level:.5,tf:'1h'}};
 assert.equal(inspect(d,b,1).lo,100);
 d.smart.level=.618;
 assert.ok(Math.abs(inspect(d,b,1).lo-97.64)<1e-8);
 assert.ok(Math.abs(inspect({...d,fibReverse:true},b,1).lo-102.36)<1e-8);
 assert.equal(choices({...d,fib:[{r:.5,on:false},{r:.382,on:true}]}).length,1);
 assert.equal(drawNorm([d])[0].smart.level,.618);
});
test('gap must be confirmed, retains direction, and starts counting after formation',()=>{
 const b=bars();
 b[23]={time:23,open:106,close:107,low:105,high:108};
 const d=makeZone('fvg',b,23,'1h',1);
 assert.deepEqual([d.p1,d.p2,d.zone.side],[103,105,1]);
 assert.equal(inspect(d,b,1).count,0);
 assert.equal(inspect(d,b.slice(0,-1),1),null);
 assert.equal(makeZone('fvg',b.slice(0,-1),21,'1h',1),null);
 b.push({time:24,low:103,high:107,close:106});
 assert.equal(inspect(d,b,1).state,'Filled');
 assert.deepEqual(drawNorm([d])[0].zone,d.zone);
});
test('order block requires a prior opposite candle and a full ATR impulse past the range',()=>{
 const b=bars();
 b[22]={time:22,open:103,close:101,low:101,high:103};
 b[23]={time:23,open:102,close:105,low:102,high:106};
 const d=makeZone('ob',b,22,'1h',1);
 assert.deepEqual([d.p1,d.p2,d.zone.formed],[101,103,23]);
 assert.equal(inspect(d,b,1).count,0);
 assert.equal(makeZone('ob',b.slice(0,-1),22,'1h',1),null);
 b[23].open=104;
 assert.equal(pattern('ob',b,23),null);
 b[22].open=100;b[23]={time:23,open:102,close:99,low:98,high:102};
 assert.equal(pattern('ob',b,23).side,-1);
});
const {formations,asDrawing,contacts,combine,extensions}=require('../assets/cp-smart.js');
const sequence=(n,start=0,sec=3600)=>Array.from({length:n},(_,i)=>({open:101,close:102,high:103,low:100,time:start+i*sec,volume:20+i}));
test('opening hours use local time through DST, and partial ranges are excluded',()=>{
 for(const [date,hour] of [['2026-03-06',14],['2026-03-10',13]]){
  const b=sequence(96,Date.parse(date+'T00:00Z')/1000,900);
  const ny=x=>formations(x,900,'opening').filter(q=>q.key==='New York');
  assert.equal(ny(b)[0].start,4*hour+2);
  assert.equal(ny(b.slice(0,4*hour+5)).length,0);
  assert.equal(ny(b.filter((_,k)=>k!==4*hour+4)).length,0);
  assert.equal(formations(b,900,'session').length,6);
 }
});
test('previous range excludes the partial first period and the still-open period',()=>{
 const b=sequence(64);
 const day=formations(b,3600,'prev').filter(z=>z.key==='Day');
 assert.deepEqual(day.map(q=>q.i),[47,47]);
 assert.equal(drawNorm([asDrawing(day[0],b,3600,'1h')])[0].zone.title,'Prev day high');
});
test('equal highs need confirmation on the right, and breaker needs a close',()=>{
 const b=sequence(32);b[17].high=105;b[25].high=105.1;
 assert.equal(formations(b.slice(0,27),3600,'liq').length,0);
 assert.equal(formations(b,3600,'liq')[0].i,27);
 b[27]={...b[27],open:103,close:100};
 b[28]={...b[28],open:101,close:108,high:109};
 b[29].low=98;
 assert.equal(formations(b,3600,'breaker').length,0);
 b[30].low=98;b[30].close=99;
 assert.equal(formations(b,3600,'breaker')[0].side,-1);
});
test('supply and demand require a base and a closed displacement',()=>{
 const b=sequence(32);assert.equal(formations(b,3600,'sd').length,0);
 b[31]={...b[31],close:106,high:106};
 assert.equal(formations(b,3600,'sd')[0].side,1);
});
test('anchored VWAP and profiles respect actual volume, unavailable feeds and saved settings',()=>{
 const b=sequence(80);
 for(const type of ['w','frvp','avp']){
  const d={type,p1:101,t1:b[20].time,t2:b[42].time,smart:{tf:'1h',level:1}};
  assert.ok(inspect(d,b));
  assert.equal(inspect(d,b.map(v=>({...v,volume:0}))),null);
  assert.equal(drawNorm([d])[0].smart.tf,'1h');
 }
});
test('regression and extension are unavailable before anchors. Extension targets cannot use hidden candles',()=>{
 const b=sequence(90);
 for(const type of ['reg','fe']){
  const d={type,t1:b[12].time,t2:b[36].time,p1:100,p2:105,smart:{level:1}};
  if(type==='fe')Object.assign(d,{p3:102,t3:b[45].time});
  assert.equal(inspect(d,b.slice(0,32)),null);
  assert.ok(inspect(d,b));
  assert.equal(drawNorm([d])[0].smart.level,1);
  if(type==='fe')assert.ok(extensions(b,d).every(t=>!t.n));
 }
});
test('confluence needs separate families, same direction, simultaneous first touches and a common overlap',()=>{
 const b=sequence(80),make=(family,price=100,j=30)=>({family,side:1,unit:2,lo:price,hi:price,cases:[{i:26,j,level:price,unit:2,width:0,step:0,centre:null}]});
 const a=make('a'),other=make('b',100.1),opposite={...make('c'),side:-1},duplicate=make('a'),far=make('d',101);
 combine(b,[a,other,opposite,duplicate,far]);
 assert.deepEqual(a.mix.names,['a','b']);
 assert.equal(a.mix.sample.n,1);
 assert.ok(other.secondary);assert.ok(!opposite.mix&&!duplicate.mix&&!far.mix);
 const x=make('a'),y=make('b',100,32);combine(b,[x,y]);
 assert.equal(x.mix.sample.n,0);
});
