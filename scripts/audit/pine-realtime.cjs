'use strict';
// Run after scripts/build.sh; uses the built browser asset and synthetic ticks only.
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');

(async()=>{
 const options=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{};
 const browser=await chromium.launch(options);
 try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addScriptTag({path:path.resolve(__dirname,'../../out/assets/ms-script.js')});
  const result=await page.evaluate(()=>{
   const values=[100,101,102,103,104,104,107];
   const bars=values.map((p,i)=>({time:i*60,open:p,high:p,low:p,close:p}));
   bars[5]={time:300,open:105,high:109,low:104,close:104};
   bars[6]={time:360,open:104,high:108,low:104,close:107};
   const options={baseSec:60,realtimeBars:[
    [{open:105,high:105,low:105,close:105,confirmed:false},
     {open:105,high:109,low:105,close:109,confirmed:false},
     {open:105,high:109,low:104,close:104,confirmed:true}],
    [{open:104,high:104,low:104,close:104,confirmed:false},
     {open:104,high:108,low:104,close:107,confirmed:true}],
   ]};
   const source='//@version=6\nindicator("Replay browser audit")\nvar a = array.new_float(0)\nvarip int updates = 0\nif barstate.isnew\n    updates := 0\nupdates += 1\na.push(close)\nplot(a.size())\nplot(updates)\nplot(ta.ema(close, 3))';
   const engine=window.MS_SCRIPT;
   const trace=engine.run('pine',source,bars,options).realtimeTrace.map(t=>[t.bar,t.confirmed,t.values]);
   const collections=[
    '//@version=6',
    'indicator("Collection rollback")',
    'var map<int, float> m = map.new<int, float>()',
    'var matrix<float> grid = matrix.new<float>(1, 2, 0.0)',
    'if barstate.isfirst',
    '    m.put(0, 100.0)',
    'if barstate.isrealtime',
    '    if close > 104',
    '        m.clear()',
    '        grid.fill(close)',
    '    else',
    '        m.put(1, close)',
    '        grid.set(0, 0, close)',
    'points = m.values()',
    'plot(points.sum())',
    'plot(grid.get(0, 1))',
   ].join('\n');
   const alertSource='//@version=6\nindicator("Alert audit")\nalert(str.tostring(close), alert.freq_once_per_bar_close)\nplot(close)';
   const replayAlerts=engine.run('pine',alertSource,bars,options).replayAlertEvents.map(a=>[a.bar,a.update,a.message]);
   const collectionTrace=engine.run('pine',collections,bars,options).realtimeTrace.map(t=>t.values);
   const counts=[
    '//@version=6','indicator("Object rollback")','type Count',
    '    int barsSeen = 0','    varip int ticksSeen = 0',
    'var Count counter = Count.new()','counter.barsSeen += 1','counter.ticksSeen += 1',
    'plot(counter.barsSeen)','plot(counter.ticksSeen)',
   ].join('\n');
   const objectTrace=engine.run('pine',counts,bars,options).realtimeTrace.map(t=>t.values);
   let strategyError='';try{engine.run('pine','//@version=6\nstrategy("Not supported here")',bars,options);}catch(e){strategyError=e.message;}
   return {trace,collectionTrace,objectTrace,replayAlerts,strategyError};
  });
  assert.deepEqual(result.trace,[
   [5,false,[6,1,104.03125]],[5,false,[6,2,106.03125]],[5,true,[6,3,103.53125]],
   [6,false,[7,1,103.765625]],[6,true,[7,2,105.265625]],
  ]);
  assert.deepEqual(result.collectionTrace,[[null,105],[null,109],[204,0],[204,0],[null,107]]);
  assert.deepEqual(result.objectTrace,[[6,6],[6,7],[6,8],[7,9],[7,10]]);
  assert.deepEqual(result.replayAlerts,[[5,2,"104"],[6,1,"107"]]);
  assert.match(result.strategyError,/does not yet support/);
  assert.deepEqual(errors,[]);
  console.log('PASS built Pine browser engine: provisional rollback, closing commits, varip fields, scalar collections and unsupported strategy guard');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
