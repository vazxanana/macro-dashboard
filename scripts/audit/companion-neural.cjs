// Manual neural runtime check. Uses only fixed public phrases, never a member account.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
 try{
 const page=await browser.newPage();page.on('pageerror',e=>console.error('Page error',e.message));page.on('console',m=>console.log(m.type(),m.text().slice(0,220)));
 const requests=[];page.on('request',r=>{if(r.url().startsWith('https:'))requests.push(new URL(r.url()).hostname);});
 await page.route('https://voice.test/**',route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/')return route.fulfill({contentType:'text/html',body:'<body>Speech check</body>'});
  if(path==='/assets/companion-neural-worker.js')return route.fulfill({contentType:'text/javascript',headers:{'Content-Security-Policy':"default-src 'none'; script-src blob: 'wasm-unsafe-eval'; connect-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'"},body:fs.readFileSync('.'+path,'utf8')});
  return route.abort();
 });
 await page.goto('https://voice.test/');await page.addScriptTag({path:'assets/companion-neural.js'});
 await page.evaluate(async()=>{
  window.engine=AureumNeural.create();window.audioFrames=[];
  const orig=AudioBuffer.prototype.copyToChannel;
  AudioBuffer.prototype.copyToChannel=function(samples,...args){
   audioFrames.push({n:samples.length,rms:Math.sqrt(samples.reduce((sum,x)=>sum+x*x,0)/samples.length)});
   return orig.call(this,samples,...args);
  };
  await engine.install(n=>{if(n===null)console.log('All data verified');});
  console.log('Voice engine ready, cache',engine.cached());
 });
 const initial=requests.length;await page.context().setOffline(true);
 for(const id of ['bm_george','am_michael','af_heart']){
 const result=await page.evaluate(async id=>{
  audioFrames.length=0;
  await new Promise((resolve,reject)=>{
   const t=setTimeout(()=>reject(Error('audio timeout')),90000);
   engine.say('Let’s check the baseline. Did the later results hold up?',id,1,()=>{clearTimeout(t);resolve();},()=>reject(Error('Synthesis failed')));
  });
  return audioFrames;
 },id);
 console.log('Offline audio',id,JSON.stringify(result));
 assert.equal(result.length,2);assert.ok(result.every(x=>x.n>2400&&x.rms>0.0001));
 }
 assert.equal(requests.length,initial);
 await page.evaluate(()=>engine.dispose());
 console.log('All three neural voices produced non-silent audio while offline.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
