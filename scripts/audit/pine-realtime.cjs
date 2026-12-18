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
   let strategyError='';try{engine.run('pine','//@version=6\nstrategy("Not supported here")',bars,options);}catch(e){strategyError=e.message;}
   return {trace,strategyError};
  });
  assert.deepEqual(result.trace,[
   [5,false,[6,1,104.03125]],[5,false,[6,2,106.03125]],[5,true,[6,3,103.53125]],
   [6,false,[7,1,103.765625]],[6,true,[7,2,105.265625]],
  ]);
  assert.match(result.strategyError,/does not yet support/);
  assert.deepEqual(errors,[]);
  console.log('PASS built Pine browser engine: provisional rollback, closing commits, varip, arrays and unsupported strategy guard');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
