import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const BT=createRequire(import.meta.url)('../assets/backtest-engine.js');
const host=fs.readFileSync(new URL('../assets/charts-pro.js',import.meta.url),'utf8');
const DRAW=fs.readFileSync(new URL('../assets/ms-draw.js',import.meta.url),'utf8');
const familyBlock=host.slice(host.indexOf('  const DRAW_FAMILIES = ['));
const codes=[...familyBlock.slice(0,familyBlock.indexOf('];')).matchAll(/tools: \[([^\]]+)\]/g)].flatMap(m=>[...m[1].matchAll(/'([^']+)'/g)].map(t=>t[1]));
test('eight drawing families expose 61 engine types and eight smart zone tools exactly once',()=>{
  assert.equal(codes.length,69);
  assert.equal(new Set(codes).size,69);
  assert.deepEqual([...codes].sort(),[...BT.DRAW_TYPES,'ob','fvg','liq','session','prev','opening','breaker','sd'].sort());
  // Pick and star delegate to the same drawing and favourite state.
  assert.match(host,/buzz\(\); closePop\(\); src\.click\(\)/);
  assert.match(host,/window\.MSDraw\.toggleFavourite\(id\)/);
  assert.match(DRAW,/api\.toggleFavourite=.*toggleFav\(k\)/);
});

const geom=(d)=>BT.drawGeom(d,t=>t,p=>200-p,300,180);
const seed={t1:100,t2:150,p1:70,p2:80};
test('ray hits only from first anchor towards the second, extended line hits both ways',()=>{
  const ray=geom({type:'ray',...seed}),extended=geom({type:'extended',...seed});
  assert.deepEqual(ray.pts,[['a',100,130],['b',150,120]]);
  assert.deepEqual([ray.xe,ray.ye],[300,90]);
  assert.equal(BT.drawHit(ray,50,140),null);
  assert.equal(BT.drawHit(ray,220,106),'body');
  assert.deepEqual([extended.xs,extended.ys,extended.xe,extended.ye],[0,150,300,90]);
  assert.equal(BT.drawHit(extended,50,140),'body');
  assert.equal(BT.drawHit(extended,220,106),'body');
  const vertical=geom({type:'extended',...seed,t2:100});
  assert.deepEqual([vertical.xs,vertical.ys,vertical.xe,vertical.ye],[100,180,100,0]);
  assert.equal(BT.drawHit(vertical,101,20),'body');
  const left=geom({type:'ray',...seed,t1:150,t2:100});
  assert.equal(left.xe,0);assert.equal(BT.drawHit(left,220,144),null);
});
test('price and date measurements have distinct anchors, readouts and persistence',()=>{
  const date={type:'dr',...seed},price={type:'pr',...seed};
  const geo=geom(date);
  assert.deepEqual(geo.pts,[['a',100,130],['b',150,130]]);
  assert.deepEqual(BT.drawResize(date,'b',170,500),{...date,t2:170},'date end moves in time only');
  assert.deepEqual(BT.drawInfo({...date,t1:0,t2:3601},2,null),'2 bars · 1h 1s');
  assert.deepEqual(BT.drawInfo(price,99,null),'+10.00 (+14.29%)');
  assert.deepEqual(BT.drawResize(price,'b',170,100),{...price,t2:170,p2:100});
  assert.deepEqual(BT.drawNorm([date,price,{type:'pr',t1:1,p1:2}]),[date,price]);
});

test('Info Line reports true loaded bar spacing, calendar duration and separate opt-out metrics',()=>{
  const day=86400, first=Date.parse('2024-04-12T10:00Z')/1000;
  const bars=[0,60,3*day,3*day+60].map(t=>({time:first+t}));
  const d={type:'info',t1:first,t2:first+3*day+60,p1:125,p2:120};
  assert.deepEqual(BT.infoLine(d,bars,bars.length,60,d.t1,d.t2,-18.234),['Δ −5.00 · −4.00%','3 bars · 3d 1m','-18.2° on screen']);
  assert.deepEqual(BT.infoLine({...d,infoHidePrice:true,infoHideTime:true,infoHideAngle:true},bars,bars.length,60,d.t1,d.t2,-18.234),['−4.00%','3 bars']);
  assert.deepEqual(BT.infoLine({...d,p1:0},bars,bars.length,60,d.t1,d.t2+day,null),['Δ +120.00','Bars unavailable · 3d 1m']);
  assert.deepEqual(BT.drawNorm([{...d,infoHidePrice:true,infoHidePercent:'not a Boolean'}]),[{...d,infoHidePrice:true}]);
  const g=geom({type:'info',...seed});
  assert.equal(BT.drawHit(g,125,125),'body');
  assert.deepEqual(BT.drawResize({type:'info',...seed},'b',170,85),{type:'info',...seed,t2:170,p2:85});
});

const three={...seed,t3:125,p3:50};
test('flat and disjoint channels use distinct third anchors and independently extend both edges',()=>{
 const g=geom({type:'flat',...three,shapeStyle:{extend:'both'}});
 assert.deepEqual(g.edges,[[[0,150],[300,90]],[[0,150],[300,150]]]);
 assert.deepEqual(BT.drawResize({type:'flat',...three},'c',258,51),{type:'flat',...three,p3:51});
 const d=geom({type:'disjoint',...three});
 assert.deepEqual(d.edges,[[[100,130],[150,120]],[[125,150],[175,140]]]);
 assert.equal(BT.drawHit(d,145,136),'body');
 assert.equal(BT.drawHit(d,210,168),null);
});
test('circle remains circular and rotated rectangle uses the perpendicular component of anchor 3',()=>{
 const circle=geom({type:'circle',t1:100,p1:100,t2:130,p2:60});
 assert.deepEqual(circle.circle,{x:100,y:100,radius:50});
 assert.equal(BT.drawHit(circle,100,144),'body');
 assert.equal(BT.drawHit(circle,145,144),null);
 const rect=geom({type:'rotbox',t1:100,p1:100,t2:140,p2:70,t3:180,p3:40});
 assert.ok(Math.abs(rect.pts[2][1]-140)<1e-10,'zero orthogonal width for a collinear anchor');
 const tilted=geom({type:'rotbox',t1:100,p1:100,t2:140,p2:70,t3:110,p3:30});
 const [a,b,c]=tilted.polygon;
 assert.ok(Math.abs((b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1]))<1e-9);
 assert.equal(tilted.polygon.length,4);
 assert.equal(BT.drawResize({type:'rotbox',...three},'c',210,62).t3,210);
});
test('pitchfork variants have distinct medians and configurable parallel level pairs',()=>{
 const anchors={t1:50,p1:140,t2:150,p2:75,t3:200,p3:110};
 const configure={forkExtend:false,levels:[{on:true,ratio:.618,color:'#B31220',width:3,line:'dot'},{on:false,ratio:1}]};
 const out=['pfi','pfs','pfm'].map(type=>geom({...anchors,type,shapeStyle:configure}));
 assert.deepEqual(out.map(g=>g.median),[
  [[100,92.5],[200,90]],[[50,92.5],[175,107.5]],[[100,92.5],[175,107.5]]
 ]);
 for(const g of out){assert.equal(g.levelRays.length,2);assert.equal(g.levelRays[0].level.color,'#b31220');assert.equal(g.levelRays[0].level.ratio,.618);}
});
test('catalog settings round-trip only bounded values and leave viewport masks per drawing',()=>{
 const shapeStyle={fill:false,text:'  Plan <test> ',width:4,line:'dot',opacity:87,fillOpacity:12,extend:'left',markerEnd:true,showPrices:true,priceFont:13,priceColor:'#ABCDEF',priceBg:'url(no)',textFont:99};
 const d={type:'disjoint',...three,shapeStyle,hideOnIntervals:['1h']};
 const [record]=BT.drawNorm([d]);
 assert.deepEqual(record.shapeStyle,{markerEnd:true,fill:false,showPrices:true,priceColor:'#abcdef',opacity:87,width:4,fillOpacity:12,priceFont:13,line:'dot',extend:'left',text:'Plan <test>'});
 assert.deepEqual(record.hideOnIntervals,['1h']);
 assert.equal(BT.drawNorm([{...d,t3:null}]).length,0);
 assert.equal(BT.drawMove(record,t=>t+60,p=>p+3).p3,53);
});

test('three-point arcs pass through the third point; curve bend controls are distinct',()=>{
 const d={type:'arc',t1:10,p1:100,t2:110,p2:100,t3:60,p3:150};
 const a=geom(d);assert.deepEqual(a.curvedPath[0],[10,100]);assert.deepEqual(a.curvedPath.at(-1),[110,100]);
 assert.ok(Math.abs(a.curvedPath[32][1]-50)<.001);assert.equal(BT.drawHit(a,60,50,2,1),'c');
 assert.equal(geom({...d,p3:100}).curvedPath,undefined);
 const c=geom({...d,type:'curve',shapeStyle:{fill:false,extend:'both'}});
 assert.deepEqual(c.curvedPath[32],[60,75]);assert.equal(BT.drawHit(c,60,75,2,1),'body');
 assert.equal(BT.drawHit(c,60,95,2,1),null);assert.equal(c.extensions.length,2);
 assert.equal(BT.drawNorm([{...d,type:'curve',shapeStyle:{fill:false,extend:'both'}}])[0].shapeStyle.extend,'both');
});

test('Path remains open; Polyline can close its ring; anchors are bounded and individually editable',()=>{
 const path={type:'path',vertices:[[20,100],[120,100],[120,150]],closed:true};
 const [d]=BT.drawNorm([path]);assert.equal(d.closed,undefined);assert.equal(geom(d).edges.length,2);
 const [p]=BT.drawNorm([{...path,type:'polyline'}]);assert.equal(geom(p).edges.length,3);assert.equal(BT.drawHit(geom(p),100,85),'body');
 assert.deepEqual(BT.drawResize(p,'vertex1',121,99).vertices[1],[121,99]);
 assert.deepEqual(p.vertices[1],[120,100]);
 assert.deepEqual(BT.drawMove(p,t=>t+1,p=>p+2).vertices[2],[121,152]);
 assert.deepEqual(BT.drawNorm([{...path,vertices:Array.from({length:65},(_,i)=>[i,i])}]),[]);
});

test('Arrow Marker has a distinct two-anchor arrowhead; directional marks are fixed, one-anchor and editable',()=>{
 const marker={type:'arrowmarker',t1:30,p1:100,t2:100,p2:100,shapeStyle:{text:'Breakout',lineColor:'#112233'},hideOnIntervals:['1h']};
 const [saved]=BT.drawNorm([marker]);assert.deepEqual(saved,marker);
 const g=geom(saved);
 assert.equal(g.pts.length,2);assert.equal(g.edges.length,3);
 assert.deepEqual(g.edges[0],[[30,100],[100,100]]);
 assert.equal(BT.drawHit(g,65,100),'body');
 assert.equal(BT.drawingVisible(saved,'1h'),false);
 assert.equal(BT.drawingVisible(saved,'15m'),true);
 for(const [type,y] of [['arrowup',120],['arrowdown',80]]){
   const [mark]=BT.drawNorm([{type,t1:80,p1:100}]);
   assert.deepEqual(mark,{type,t1:80,p1:100});
   const a=geom(mark);assert.equal(a.pts.length,1);
   assert.equal(BT.drawHit(a,80,y,2,2),'body');
   assert.equal(BT.drawHit(a,80,200,2,2),null);
 }
});

test('Double Curve joins two bends, with independent controls and persisted fourth anchor',()=>{
 const d={type:'doublecurve',t1:10,p1:100,t2:110,p2:100,t3:33,p3:55,t4:87,p4:145,shapeStyle:{extend:'both'}};
 const g=BT.drawGeom(d,t=>t,p=>p,400,300);
 assert.equal(g.curvedPath.length,65);assert.deepEqual(g.curvedPath[0],[10,100]);
 assert.deepEqual(g.curvedPath[32],[60,100]);assert.deepEqual(g.curvedPath.at(-1),[110,100]);
 assert.ok(g.curvedPath[16][1]<100);assert.ok(g.curvedPath[48][1]>100);
 assert.equal(g.extensions.length,2);
 assert.equal(BT.drawHit(g,87,145,2,1),'d');
 assert.equal(BT.drawHit(g,...g.curvedPath[16],2,1),'body');
 assert.equal(BT.drawNorm([{...d,t4:null}]).length,0);
 assert.deepEqual(BT.drawResize(d,'d',91,131),{...d,t4:91,p4:131});
 assert.equal(BT.drawMove(d,t=>t+60,p=>2*p).p4,290);
});

test('Fib Channel projects parallel ratios and the 1 line intersects independent width anchor C',()=>{
 const d={type:'fibchannel',t1:20,p1:100,t2:90,p2:80,t3:50,p3:130};
 const [n]=BT.drawNorm([d]);assert.deepEqual(n,d);
 const g=geom(n);assert.equal(g.pts.length,3);
 const zero=g.fibChannel.find(v=>v.row.r===0),one=g.fibChannel.find(v=>v.row.r===1);
 assert.deepEqual(zero.a,[20,100]);assert.deepEqual(zero.b,[90,120]);
 assert.ok(Math.abs(one.a[1]+(50-one.a[0])*(one.b[1]-one.a[1])/(one.b[0]-one.a[0])-70)<1e-10);
 assert.equal(BT.drawHit(g,50,70,1,1),'c');
 assert.equal(geom({...d,t2:20}).fibChannel,undefined);
});

test('Gann Fan calibrates nine rays to logical candle spacing; respects direction, settings and positive prices',()=>{
 const d={type:'gannfan',t1:10,p1:100,t2:20,p2:120};
 const scale={toIndex:t=>t/10,toX:i=>10*i,visibleFirst:0,visibleLast:8};
 const g=BT.drawGeom(d,x=>x,p=>200-p,80,200,scale);
 assert.equal(g.gannStep,20);assert.equal(g.gannRays.length,9);
 assert.equal(g.gannRays[4].label,'1/1');
 assert.deepEqual(g.gannRays[4].points[0],[10,100]);
 assert.equal(BT.drawHit(g,30,60,1,1),'body');
 const levels=BT.catalogLevels(d);levels[4].on=false;
 const [saved]=BT.drawNorm([{...d,shapeStyle:{levels,gannHideLabels:true},hideOnIntervals:['1m']}]);
 assert.equal(saved.shapeStyle.gannHideLabels,true);assert.equal(BT.catalogLevels(saved)[4].on,false);
 assert.equal(BT.drawGeom(saved,x=>x,Math.log,80,200,scale).gannRays.length,8);
 assert.equal(BT.drawGeom({...d,t2:10},x=>x,p=>p,80,200,scale),null);
 const left=BT.drawGeom({...d,t1:60,t2:50,p2:70},x=>x,p=>p,80,200,scale);
 assert.ok(left.gannRays.flatMap(v=>v.points).every(([x,p])=>x<=60&&p>0));
});

test('Pitchfan connects origin, midpoint and each independently editable extreme with price/candle calibrated rays',()=>{
 const d={type:'pitchfan',t1:10,p1:100,t2:30,p2:140,t3:50,p3:110};
 const make=v=>BT.drawGeom(v,x=>x,p=>200-p,90,200,{toIndex:x=>x/10,toX:i=>i*10,visibleFirst:0,visibleLast:9});
 const g=make(d), rate=r=>g.fanRays.find(x=>x.row.ratio===r).rate;
 assert.equal(g.fanRays.length,9);assert.equal(g.pts.length,3);
 assert.equal(rate(-1),20);assert.equal(rate(0),25/3);assert.equal(rate(1),2.5);
 assert.equal(BT.drawHit(g,50,90,1,1),'c');
 assert.equal(BT.drawHit(g,60,100-5*rate(0),1,1),'body');
 assert.equal(make({...d,t3:0}),null);assert.equal(make({...d,p3:180}),null);
 const rows=BT.catalogLevels(d);rows[1].on=false;rows[7].color='#ff11aa';rows[7].width=3;
 const [saved]=BT.drawNorm([{...d,shapeStyle:{levels:rows,oneColor:true},hideOnIntervals:['2h']}]);
 assert.equal(make(saved).fanRays.length,8);
 assert.equal(BT.catalogLevels(saved)[7].color,'#ff11aa');
 assert.deepEqual(BT.drawResize(saved,'c',55,114),{...saved,t3:55,p3:114});
 assert.deepEqual(saved.hideOnIntervals,['2h']);
});

test('Gann Box has independent bounded price and logical candle divisions and resize handles',()=>{
 const d={type:'gannbox',t1:10,p1:100,t2:90,p2:180,shapeStyle:{gannBox:{price:[{ratio:.2,opacity:20}],time:[{ratio:.75,color:'#112233'}],reverse:true,angles:true}}};
 const [n]=BT.drawNorm([d]);const g=BT.drawGeom(n,t=>t,p=>300-p,300,300);
 assert.deepEqual(g.pts,[['a',10,200],['b',90,120]]);
 assert.equal(g.gannBox.price[0].y,136);assert.equal(g.gannBox.price[0].row.opacity,20);
 assert.equal(g.gannBox.time[0].x,30);assert.equal(g.gannBox.time[0].row.color,'#112233');
 assert.equal(BT.drawHit(g,60,160,2,2),'body');assert.equal(BT.drawHit(g,110,160,2,2),null);
 assert.equal(BT.drawResize(n,'b',120,190).t2,120);
 assert.equal(BT.drawGeom({...n,t2:10},t=>t,p=>p,300,300),null);
 assert.equal(BT.gannBoxStyle({price:[{ratio:9}],timeFill:101}).price[0].ratio,.125);
 assert.equal(BT.gannBoxStyle({timeFill:101}).timeFill,7);
});

test('fixed pivot patterns compute ratios from price, omit zero denominator, and keep real handles',()=>{
 const raw=[{type:'xabcd',vertices:[[10,10],[20,20],[30,15],[40,18],[50,12]]},{type:'abcd',vertices:[[10,20],[20,20],[30,15],[40,20]]}];
 const [x,a]=BT.drawNorm(raw);
 assert.equal(geom(x).pts.length,5);
 assert.deepEqual(geom(x).patternRatios.map(v=>[v.key,v.value]),[['AB/XA',.5],['BC/AB',.6],['CD/BC',2]]);
 assert.deepEqual(geom(a).patternRatios.map(v=>[v.key,v.value]),[['CD/BC',1]]);
 assert.equal(BT.drawNorm([{type:'abcd',vertices:x.vertices}]).length,0);
 assert.deepEqual(BT.drawResize(x,'vertex4',55,11).vertices.at(-1),[55,11]);
 assert.equal(BT.drawHit(geom(x),50,188,1,1),'vertex4');
});


const fibFixtureBars=[0,3600,7200,183600,187200,190800,194400,198000,201600].map(time=>({time}));
const fibFixture={type:'fbt',t1:3600,t2:183600,t3:187200,p1:100,p2:120,p3:108,
  fib:[{r:0,on:true},{r:.618,on:true,color:'#123abc',opacity:65},{r:1,on:true},{r:1.618,on:false},{r:2,on:true}]};
const fibFixtureScale={toIndex:t=>BT.tfLogical(fibFixtureBars,fibFixtureBars.length,3600,t),toX:i=>i*20};
const fibGeom=(d,Y=p=>250-p)=>BT.drawGeom(d,t=>t,Y,200,170,fibFixtureScale);
const levelIndices=g=>Object.fromEntries(g.fibTimeLevels.map(({row,index})=>[row.r,+index.toFixed(5)]));

test('trend-based Fib Time counts displayed bars across a closure and preserves fractional levels',()=>{
  const g=fibGeom(fibFixture);
  assert.deepEqual(g.pts,[['a',20,150],['b',60,130],['c',80,142]]);
  assert.deepEqual(levelIndices(g),{0:4,.618:5.236,1:6,2:8});
  assert.equal(g.fibTimeLevels[1].row.color,'#123abc');
  assert.equal(g.fibTimeLevels[1].row.opacity,65);
  assert.equal(BT.drawHit(g,104.72,10),'body');
  assert.equal(BT.drawHit(g,40,140),'body','trend segment is selectable');
  assert.equal(BT.drawHit(g,80,142),'c','third handle takes priority over a level');
  assert.equal(BT.drawHit(g,104.72,190),null,'no hit outside the price pane');
  assert.deepEqual(levelIndices(fibGeom(fibFixture,p=>1000/Math.log(p))),levelIndices(g),'price scale does not move time levels');
});
test('trend-based Fib Time supports declining time, reversal, and zero-span recovery',()=>{
  assert.deepEqual(levelIndices(fibGeom({...fibFixture,t1:fibFixture.t2,t2:fibFixture.t1})),{0:4,.618:2.764,1:2,2:0});
  assert.deepEqual(levelIndices(fibGeom({...fibFixture,fibReverse:true})),{0:4,.618:2.764,1:2,2:0});
  const bad=fibGeom({...fibFixture,t2:fibFixture.t1});
  assert.equal(bad.fibTimeInvalid,true);
  assert.equal(bad.fibTimeLevels.length,0);
  assert.equal(bad.pts.length,3,'invalid settings still expose recovery handles');
  assert.equal(fibGeom({...fibFixture,t3:NaN}),null);
  const hidden=fibGeom({...fibFixture,fibNoTrend:true});
  assert.equal(BT.drawHit(hidden,40,140),null);
});
test('trend-based Fib Time independently edits anchors, sanitizes styles and preserves exact interval visibility',()=>{
  const moved=BT.drawResize(fibFixture,'c',190800,107);
  assert.deepEqual([moved.t1,moved.p1,moved.t2,moved.p2,moved.t3,moved.p3],[3600,100,183600,120,190800,107]);
  assert.equal(levelIndices(fibGeom(moved))['1'],7);
  const [clean]=BT.drawNorm([{...moved,hideOnIntervals:['2h','bogus'],fibLabelV:'bottom',
    fibTrend:{color:'#ABCDEF',width:3},fibLevels:{style:'dot',opacity:55},fibOpacity:.28,
    fib:[{r:1,on:true},{r:1,color:'#ffffff'},{r:Infinity,on:true},{r:.618,color:'#123abc',opacity:80}]}]);
  assert.deepEqual(clean.fib,[{r:.618,on:true,color:'#123abc',opacity:80},{r:1,on:true}]);
  assert.deepEqual(clean.fibTrend,{color:'#abcdef',width:3});
  assert.deepEqual(clean.fibLevels,{style:'dot',opacity:55});
  assert.equal(clean.fibLabelV,'bottom');assert.equal(clean.fibOpacity,.28);
  assert.equal(BT.drawingVisible(clean,'2h'),false);assert.equal(BT.drawingVisible(clean,'1h'),true);
  assert.deepEqual(BT.drawNorm(JSON.parse(JSON.stringify([clean]))),[clean]);
  assert.deepEqual(BT.drawNorm([{...clean,p3:undefined}]),[]);
});

test('24 Dec 2026: Elliott waves, time cycles, a callout and a picture are cleaned, placed, hit and hidden like the rest', () => {
  const v = (n) => Array.from({ length: n }, (_, i) => [10 + i * 20, 100 + (i % 2) * 20]);
  for (const [type, n, names] of [['ell5', 6, '012345'], ['ellabc', 4, '0ABC'], ['elltri', 6, '0ABCDE']]) {
    const d = { type, vertices: v(n) }; assert.deepEqual(BT.drawNorm([d]), [d]); assert.equal(BT.drawNorm([{ type, vertices: v(n - 1) }]).length, 0, type + ' needs every pivot');
    const g = geom(d); assert.equal(g.patternPivots, names); assert.deepEqual(g.patternRatios, []); assert.equal(BT.drawHit(g, 20, 90), 'body');
  }
  const cyc = { type: 'cyc', t1: 100, p1: 1, t2: 150, p2: 1 }, scale = { bars: [], toIndex: (t) => t / 10, toX: (i) => i * 10, visibleFirst: 0, visibleLast: 30 };
  assert.deepEqual(BT.drawGeom(cyc, (t) => t, (p) => p, 300, 180, scale).timeLevels, [[0, 100], [1, 150], [2, 200], [3, 250], [4, 300]]);
  assert.deepEqual(BT.drawGeom({ ...cyc, t2: 50 }, (t) => t, (p) => p, 300, 180, scale).timeLevels, [[0, 100], [1, 50], [2, 0]], 'backwards too');
  assert.deepEqual(BT.drawGeom({ ...cyc, t2: 100 }, (t) => t, (p) => p, 300, 180, scale).timeLevels, []);
  const call = { type: 'call', t1: 50, p1: 50, t2: 150, p2: 120 };
  assert.equal(BT.drawNorm([call]).length, 0, 'a callout needs words'); assert.equal(BT.drawNorm([{ ...call, text: ' hi\n you ' }])[0].text, 'hi you');
  const cg = geom({ ...call, text: 'hello' }); assert.equal(BT.drawHit(cg, 135, 80), 'body'); assert.equal(BT.drawHit(cg, 100, 115), 'body'); assert.equal(BT.drawHit(cg, 250, 20), null);
  const src = 'data:image/png;base64,iVBORw0KGgo=', img = { type: 'img', t1: 50, p1: 120, t2: 150, p2: 50, src };
  assert.deepEqual(BT.drawNorm([img]), [img]);
  for (const bad of ['', 'https://example.com/a.png', 'data:image/svg+xml;base64,AAAA', 'data:image/png;base64,"onerror=', 'data:image/png;base64,' + 'A'.repeat(BT.PIC_MAX)]) assert.equal(BT.drawNorm([{ ...img, src: bad }]).length, 0, bad.slice(0, 30));
  assert.equal(BT.drawHit(geom(img), 100, 115), 'body'); assert.equal(BT.drawResize(img, 'c22', 170, 40).t2, 170);
  assert.equal(BT.drawNorm([{ type: 'h', price: 5, hid: true }])[0].hid, true); assert.equal(BT.drawingVisible({ hid: true }, '1h'), false); assert.equal(BT.drawNorm([{ type: 'h', price: 5, hid: 'x' }])[0].hid, undefined);
});
