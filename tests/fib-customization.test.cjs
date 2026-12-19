const test=require('node:test'),assert=require('node:assert/strict'),BT=require('../assets/backtest-engine.js'),fs=require('node:fs');
const shape={type:'f',t1:1,t2:2,p1:200,p2:100};
test('custom levels persist, reject invalid and duplicate ratios, preserve disabled rows and colours',()=>{const d=BT.drawNorm([{...shape,fib:[{r:.705,color:'#ABCDEF'},{r:-2,on:false},{r:.705},{r:Infinity},{r:1001},{r:2.618}],fibReverse:true,fibLog:true,fibOpacity:.35,fibLeft:true}])[0];assert.deepEqual(d.fib,[{r:-2,on:false},{r:.705,on:true,color:'#abcdef'},{r:2.618,on:true}]);assert.equal(d.fibReverse,true);assert.equal(d.fibOpacity,.35);assert.equal(BT.drawNorm([d])[0].fib[1].color,'#abcdef');});
test('custom levels affect actual geometry and reverse/log projection',()=>{const d={...shape,fib:[{r:.705,color:'#123456'},{r:2,on:false},{r:-.5}],fibLeft:true,ext:true};const g=BT.drawGeom(d,t=>10*t,p=>p,100,300);assert.deepEqual(g.lv,[[-.5,50],[.705,170.5,'#123456']]);assert.equal(g.fx1,0);assert.equal(g.fx2,100);assert.equal(BT.fibPrice({...shape,fibReverse:true},0),200);assert.ok(Math.abs(BT.fibPrice({...shape,fibLog:true},.5)-Math.sqrt(20000))<1e-8);});
test('old drawings retain familiar levels; intentional empty custom list is preserved',()=>{assert.deepEqual(BT.fibRows(shape).map(x=>x.r),BT.FIB_LEVELS);assert.deepEqual(BT.fibRows(BT.drawNorm([{...shape,fib:[]}])[0]),[]);});
test('settings editor is connected to rendering and persistence',()=>{const s=fs.readFileSync('assets/ms-draw.js','utf8');for(const term of ['data-fadd','data-fremove','data-fremember','data-frow','fibPanel(d,locked)','BT().fibPrice','d.fib=rows','save(mk)'])assert.ok(s.includes(term),term);});
test('advanced Fibonacci styles round-trip on the existing array without altering default targets',()=>{
 const d=BT.drawNorm([{...shape,fx:true,fib:[{r:-.272,label:'First\n target',width:4,style:'dot',color:'#AABBCC'},{r:.5,label:'Unique',width:0,style:'invalid'},{r:2,label:'',width:5,style:'solid'}],fibAlign:'center',fibFont:16}])[0];
 assert.deepEqual(d.fib,[{r:-.272,on:true,color:'#aabbcc',label:'First target',width:4,style:'dot'},{r:.5,on:true,label:'Unique'},{r:2,on:true,width:5,style:'solid'}]);
 assert.deepEqual(BT.drawNorm(JSON.parse(JSON.stringify([d]))),[d]);
 const g=BT.drawGeom(d,t=>10*t,p=>p,100,300);
 assert.deepEqual(g.lv.map(([r,y,c,meta])=>[r,y,c,meta?.width,meta?.style]),[[-.272,72.8,'#aabbcc',4,'dot'],[.5,150,undefined,undefined,undefined],[2,300,undefined,5,'solid']]);
 assert.equal(d.fibAlign,'center');assert.equal(d.fibFont,16);
 assert.deepEqual(BT.fibRows({...shape,fx:true}).map(x=>x.r),[-1,-.618,-.272,...BT.FIB_LEVELS]);
 const invalid=BT.drawNorm([{...shape,fib:[{r:0,label:'x'.repeat(100)}],fibAlign:'outside',fibFont:300}])[0];
 assert.equal(invalid.fibAlign,undefined);assert.equal(invalid.fibFont,24);assert.equal(invalid.fib[0].label.length,60);
});

test('retracement preserves custom ratio precision and stores separate safe opacity and line styles',()=>{
 const [d]=BT.drawNorm([{type:'f',t1:1,t2:2,p1:10,p2:20,fib:[{r:.123456789123,on:true,color:'#ee0000',opacity:37}],fibTrend:{width:3,opacity:54,style:'dot'},fibLevels:{width:2,opacity:80,style:'solid'},fibMono:'#995566'}]);
 assert.equal(d.fib[0].r,.123456789123);
 assert.equal(d.fib[0].opacity,37);
 assert.deepEqual(d.fibTrend,{width:3,opacity:54,style:'dot'});
 assert.deepEqual(d.fibLevels,{width:2,opacity:80,style:'solid'});
 assert.deepEqual(BT.fibLineStyle({width:99,color:['#ff33ff'],opacity:-1}),{});
 assert.equal(d.fibMono,'#995566');
 const g=BT.drawGeom(d,x=>x,y=>y,800,400);
 assert.equal(g.lv[0][3].opacity,37);
});
test('retracement keeps independent label and line-text alignment while rejecting unknown alignments',()=>{
  const drawing={type:'f',t1:1,p1:100,t2:2,p2:80,fibAlign:'center',fibLabelV:'bottom',fibTextH:'right',fibTextV:'top',fibNoText:true};
  const [normal]=BT.drawNorm([drawing]);
  for(const key of ['fibAlign','fibLabelV','fibTextH','fibTextV','fibNoText'])assert.equal(normal[key],drawing[key]);
  const [bad]=BT.drawNorm([{...drawing,fibLabelV:'unknown',fibTextH:'invalid',fibTextV:'invalid',fibNoText:'yes'}]);
  assert.equal(bad.fibLabelV,undefined);assert.equal(bad.fibTextH,undefined);assert.equal(bad.fibTextV,undefined);assert.equal(bad.fibNoText,undefined);
});
