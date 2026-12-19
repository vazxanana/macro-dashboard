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
  window.engine=AureumNeural.create();window.audioFrames=[];window.take=[];
  const orig=AudioBuffer.prototype.copyToChannel;
  AudioBuffer.prototype.copyToChannel=function(samples,...args){
   take.push(Array.from(samples));audioFrames.push({n:samples.length,rms:Math.sqrt(samples.reduce((sum,x)=>sum+x*x,0)/samples.length)});
   return orig.call(this,samples,...args);
  };
  await engine.install(n=>{if(n===null)console.log('All data verified');});
  console.log('Voice engine ready, cache',engine.cached());
 });
 const initial=requests.length;await page.context().setOffline(true);
 for(const id of ['bm_george','am_michael','af_heart']){
 const result=await page.evaluate(async id=>{
  audioFrames.length=take.length=0;
  await new Promise((resolve,reject)=>{
   const t=setTimeout(()=>reject(Error('audio timeout')),90000);
   engine.say('Hey, it’s Saturn. Before we change the strategy, let’s see how it holds up without the biggest winner.',id,1,()=>{clearTimeout(t);resolve();},()=>reject(Error('Synthesis failed')));
  });
  return audioFrames;
 },id);
 const samples=await page.evaluate(()=>take.flatMap((chunk,i)=>i?[...Array(2280).fill(0),...chunk]:chunk));
 const data=Buffer.alloc(44+samples.length*2);
 data.write('RIFF');data.writeUInt32LE(data.length-8,4);data.write('WAVEfmt ',8);data.writeUInt32LE(16,16);
 data.writeUInt16LE(1,20);data.writeUInt16LE(1,22);data.writeUInt32LE(24000,24);data.writeUInt32LE(48000,28);data.writeUInt16LE(2,32);data.writeUInt16LE(16,34);
 data.write('data',36);data.writeUInt32LE(data.length-44,40);
 samples.forEach((x,i)=>data.writeInt16LE(Math.round(32767*Math.min(1,Math.max(-1,x))),44+i*2));
 fs.writeFileSync(id+'.wav',data);
 console.log('Offline audio',id,JSON.stringify(result));
 assert.equal(result.length,2);assert.ok(result.every(x=>x.n>2400&&x.rms>0.0001));
 }
 assert.equal(requests.length,initial);
 await page.evaluate(()=>engine.dispose());
 console.log('All three neural voices produced non-silent audio while offline.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
