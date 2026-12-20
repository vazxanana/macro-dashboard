'use strict';
// Build first; run in Chromium against built /pro with 1,000 deterministic candles.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..','out'),host='https://marker-perf.fixture.invalid';
const rows=Array.from({length:1000},(_,i)=>{const close=2000+Math.sin(i/8);return {time:Date.UTC(2026,2,1)/1000+i*3600,open:close-.1,high:close+2,low:close-2,close,volume:20};});
const pine=[
 '//@version=6','strategy("Marker perf", overlay=true, process_orders_on_close=true)',
 'if bar_index < 875 and bar_index % 5 == 0','    strategy.entry("L", strategy.long)',
 'if bar_index < 875 and bar_index % 5 == 2','    strategy.close("L")'
].join('\n');
const baseline=process.env.BASELINE_JS;
const source=fs.readFileSync(baseline||path.join(root,'assets/charts-pro.js'),'utf8');
const pre='const marks = () => { const c = act(); if (!c) return;';
assert.ok(source.includes(pre));
let end=source.indexOf('\n    // more history',source.indexOf(pre));
assert.ok(end>0);
const tail=source.slice(0,end).lastIndexOf('};');
const patched=source.slice(0,tail)+'__perf.end(c); '+source.slice(tail);
const instrumented=patched.replace(pre,pre+' __perf.start(c);');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
 const p=await browser.newPage({viewport:{width:1440,height:900},serviceWorkers:'block',reducedMotion:'reduce'});
 const errors=[], writes=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
 await p.addInitScript(()=>{
   localStorage.setItem('cp-state',JSON.stringify({n:1,sync:false,theme:'dark',cells:[{k:'xau',tf:'1h'}]}));
   const perf=window.__perf={marks:[],long:[],strokes:0};
   new PerformanceObserver(l=>{for(const x of l.getEntries())perf.long.push([x.startTime,x.duration]);}).observe({entryTypes:['longtask']});
   const sd=CanvasRenderingContext2D.prototype.setLineDash,stroke=CanvasRenderingContext2D.prototype.stroke;
   CanvasRenderingContext2D.prototype.setLineDash=function(d){this.__markerDash=d.length===2&&d[0]===2&&d[1]===2;return sd.call(this,d);};
   CanvasRenderingContext2D.prototype.stroke=function(...args){if(this.__markerDash)perf.strokes++;return stroke.apply(this,args);};
   perf.start=(c)=>{
     const m=perf.active={start:performance.now(),calls:{},durations:{},markerCount:null};
     const wrap=(obj,name,key=name)=>{
       if(!obj||typeof obj[name]!=='function'||obj[name].__bench)return;
       const f=obj[name];obj[name]=function(...a){
         const t=performance.now(),v=f.apply(this,a),r=perf.active;
         if(r){r.calls[key]=(r.calls[key]||0)+1;r.durations[key]=(r.durations[key]||0)+performance.now()-t;
           if(key==='addSeries')wrap(v,'setData','newSeriesSetData');
           if(key==='setMarkers')r.markerCount=a[0].length;}
         return v;
       };obj[name].__bench=true;
     };
     wrap(c.chart,'addSeries');wrap(c.chart,'removeSeries');wrap(c.series,'attachPrimitive');
     wrap(c.stMk,'setMarkers');
   };
   perf.end=(c)=>{
     const m=perf.active;m.duration=performance.now()-m.start;
     if(m.markerCount===null && c.stMk?.markers)m.markerCount=c.stMk.markers().length;
     m.lines=c.stTradeLayer?.rows?.length??c.stLn?.length??0;
     m.selected=c.stSel?.length||0;
     perf.marks.push(m);perf.active=null;
   };
 });
 await p.route('**/*',r=>{
   const a=r.request(),u=new URL(a.url()),name=u.pathname;
   if(u.origin!==host)return r.abort();
   if(a.method()!=='GET')writes.push(name);
   if(name==='/pro')return r.fulfill({path:path.join(root,'charts-pro.html')});
   if(name==='/assets/charts-pro.js')return r.fulfill({body:instrumented,contentType:'application/javascript'});
   if(name==='/api/me')return r.fulfill({json:{account:{u:'owner',role:'owner',name:'Fixture author'}}});
   if(name==='/api/tester')return r.fulfill({json:{pine:[{id:'p1',name:'Marker perf',revision:1,at:'2026-03-02T00:00:00Z',spec:{source:pine}}]}});
   if(name==='/md/bars')return r.fulfill({json:{bars:rows}});
   if(name.startsWith('/assets/')&&fs.existsSync(root+name))return r.fulfill({path:root+name});
   return r.fulfill({status:204});
 });
 await p.goto(host+'/pro');
 await p.getByRole('region',{name:/1h chart, last price/}).waitFor();
 await p.locator('#cp-b-shot').click();await p.locator('[data-t=strat]').click();
 await p.getByRole('radio',{name:'My strategy',exact:true}).click();
 await p.getByRole('combobox',{name:'Which of your strategies to test'}).selectOption({label:'Marker perf · Account v1'});
 let started=await p.evaluate(()=>performance.now());
 await p.getByRole('button',{name:'Run the test',exact:true}).click();
 await p.getByText('All 175 closed trades',{exact:false}).waitFor();
 assert.match(await p.locator('#cp-pop .st-card.flat > .meta').innerText(),/1000 candles/);
 const mark=p.getByRole('checkbox',{name:'Trades on the chart',exact:true});
 if(!await mark.isChecked())await mark.check();
 await p.waitForFunction(()=>__perf.marks.at(-1)?.lines===150);
 const wait=()=>p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(ok,50)))));
 await wait();
 const run=await p.evaluate(start=>({started:start,...__perf.marks.at(-1),long:__perf.long.filter(t=>t[0]>=start).map(t=>t[1])}),started);
 assert.equal(run.markerCount,300);
 const trials=[];
 for(let i=0;i<5;i++){
   await mark.uncheck();await wait();
   started=await p.evaluate(()=>performance.now());
   await mark.check();await wait();
   trials.push(await p.evaluate(s=>({...__perf.marks.at(-1),long:__perf.long.filter(t=>t[0]>=s).map(t=>t[1])}),started));
 }
 const selected=p.locator('[data-tr]').first();
 started=await p.evaluate(()=>performance.now());
 await selected.click();await wait();
 const sel=await p.evaluate(s=>({...__perf.marks.at(-1),long:__perf.long.filter(t=>t[0]>=s).map(t=>t[1])}),started);
 assert.equal(await selected.getAttribute('aria-pressed'),'true');
 assert.equal(sel.lines,150);
 assert.ok(sel.selected>=1);
 started=await p.evaluate(()=>performance.now());
 await mark.uncheck();await wait();
 const hidden=await p.evaluate(s=>({...__perf.marks.at(-1),long:__perf.long.filter(t=>t[0]>=s).map(t=>t[1])}),started);
 assert.equal(hidden.lines,0);
 assert.equal(hidden.markerCount,0);
 assert.equal(hidden.selected,0);
 assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
 if(!baseline){assert.equal(run.calls.addSeries||0,0);assert.equal(sel.calls.addSeries,sel.selected);assert.equal(sel.calls.setMarkers||0,0);assert.equal(trials.reduce((n,t)=>n+(t.calls.addSeries||0),0),0);assert.ok(await p.evaluate(()=>__perf.strokes>0),'batched dashed trade paths painted');}
 console.log(JSON.stringify({variant:baseline?'baseline':'batch',run,trials,sel,hidden},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
