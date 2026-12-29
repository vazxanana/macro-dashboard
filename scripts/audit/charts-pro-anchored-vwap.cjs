'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const { pulse } = require('./pro-ui.cjs');
const {chromium}=require('playwright');
const html=fs.readFileSync('out/charts-pro.html','utf8'), origin='https://anchored-vwap.fixture.invalid';
const start=Date.UTC(2026,2,1)/1000;
const candles=Array.from({length:360},(_,i)=>{const close=100+Math.sin(i/8)*4+i/30;return {time:start+i*3600,open:close-.1,high:close+.5,low:close-.5,close,volume:i%9===0?null:i%5===0?0:i+1};});
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined});
 try{
  for(const omitAll of [false,true]){
   const p=await browser.newPage({viewport:{width:1440,height:900},serviceWorkers:'block'});
   const errors=[],writes=[];p.setDefaultTimeout(10000);p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(()=>{
    const fill=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(label,...args){
     if(this.canvas.classList.contains('ms-dr-cv')&&/^(AVWAP|\d+ bars? skipped)/.test(String(label))){
       const seen=window.__vwSeen||(window.__vwSeen=[]);seen.push(label);if(seen.length>100)seen.shift();
     }
     return fill.call(this,label,...args);
    };
    localStorage.setItem('cp-state',JSON.stringify({n:1,sync:false,theme:'dark',cells:[{k:'xau',tf:'1h'}]}));
   });
   await p.route('**/*',r=>{
    const {origin:o,pathname:n}=new URL(r.request().url());if(o!==origin)return r.abort();
    if(r.request().method()!=='GET'&&!pulse(n))writes.push(n);
    if(n==='/pro')return r.fulfill({body:html,contentType:'text/html',headers:{'Content-Security-Policy':scriptPolicy('charts-pro.html',html)}});
    if(n==='/api/me')return r.fulfill({json:{account:{u:'owner',name:'Owner',role:'owner'}}});
    if(n==='/api/tester')return r.fulfill({json:{strategies:[],pine:[]}});
    if(n==='/md/bars')return r.fulfill({json:{src:'OANDA',bars:omitAll?candles.map(({volume,...b})=>b):candles}});
    if(n.startsWith('/md/')||n.startsWith('/api/'))return r.fulfill({json:{}});
    if(/^\/(assets|fonts)\/[\w./-]+$/.test(n)&&fs.existsSync('out'+n))return r.fulfill({path:'out'+n});
    return r.fulfill({status:204});
   });
   const q=s=>p.locator(s), read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]'));
   await p.goto(origin+'/pro');await p.getByRole('region',{name:/1h chart, last price/}).waitFor();
   const plot=await q('.cp-host').first().boundingBox();
   await q('#cp-rail [data-draw-family="forecast"]').click();
   await q('#cp-pop [data-draw-pick="w"]').click();
   await p.mouse.click(plot.x+plot.width*.48,plot.y+plot.height*.46);
   await p.waitForFunction(()=>window.__vwSeen?.length>0);
   const [d]=await read();assert.equal(d.type,'w');
   const seen=await p.evaluate(()=>window.__vwSeen);
   if(omitAll){
    assert.equal(seen.includes('AVWAP unavailable: no positive volume'),true);
    assert.equal(seen.some(s=>/^AVWAP [0-9]/.test(s)),false);
   }else{
    const input=candles.filter(b=>b.time>=d.t1), valid=input.filter(b=>b.volume>0);
    const vol=valid.reduce((sum,b)=>sum+b.volume,0);
    const expected=valid.reduce((sum,b)=>sum+(b.high+b.low+b.close)/3*b.volume,0)/vol;
    const label=seen.find(s=>s.includes('OANDA tick volume'));
    assert.ok(label&&Math.abs(Number(label.split(' ')[1].replace(/,/g,''))-expected)<.006,JSON.stringify({expected,seen}));
    assert.ok(seen.some(s=>s.startsWith((input.length-valid.length)+' bars skipped')));
   }
   assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);await p.close();
  }
  console.log('X Charts /pro Anchored VWAP: real drawing shows independently calculated positive-volume weighted result, OANDA tick-volume label and exact skipped count; feed without volume shows unavailable, no numeric result; zero errors or writes.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
