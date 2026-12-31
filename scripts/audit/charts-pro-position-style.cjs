'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const { pulse } = require('./pro-ui.cjs');
const {chromium}=require('playwright');
const html=fs.readFileSync('out/charts-pro.html','utf8'), origin='https://position-style.fixture.invalid';
const start=Date.UTC(2026,2,1)/1000;
const candles=Array.from({length:360},(_,i)=>{const close=100+Math.sin(i/8)*4+i/30;return {time:start+i*3600,open:close-.1,high:close+.5,low:close-.5,close,volume:20};});
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined});
 try{
  const p=await browser.newPage({viewport:{width:1440,height:900},serviceWorkers:'block'});
  const errors=[],writes=[];p.setDefaultTimeout(10000);p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
   const text=CanvasRenderingContext2D.prototype.fillText;
   CanvasRenderingContext2D.prototype.fillText=function(label,x,y,...args){
    if(this.canvas.classList.contains('ms-dr-cv')) {
      const rows=window.__positionPaint||(window.__positionPaint=[]);
      rows.push({label,x,y,ink:this.fillStyle}); if(rows.length>300)rows.shift();
    }
    return text.call(this,label,x,y,...args);
   };
   if(!localStorage.getItem('cp-state'))localStorage.setItem('cp-state',JSON.stringify({n:1,sync:false,theme:'dark',cells:[{k:'xau',tf:'1h'}]}));
  });
  await p.route('**/*',r=>{
   const {origin:o,pathname:n}=new URL(r.request().url());if(o!==origin)return r.abort();
   if(r.request().method()!=='GET'&&!pulse(n))writes.push(n);
   if(n==='/pro')return r.fulfill({body:html,contentType:'text/html',headers:{'Content-Security-Policy':scriptPolicy('charts-pro.html',html)}});
   if(n==='/api/me')return r.fulfill({json:{account:{u:'owner',name:'Owner',role:'owner'}}});
   if(n==='/api/tester')return r.fulfill({json:{strategies:[],pine:[]}});
   if(n==='/md/bars')return r.fulfill({json:{bars:candles}});
   if(n.startsWith('/md/')||n.startsWith('/api/'))return r.fulfill({json:{}});
   if(/^\/(assets|fonts)\/[\w./-]+$/.test(n)&&fs.existsSync('out'+n))return r.fulfill({path:'out'+n});
   return r.fulfill({status:204});
  });
  const q=s=>p.locator(s), read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]'));
  await p.goto(origin+'/pro');await p.getByRole('region',{name:/1h chart, last price/}).waitFor();
  const plot=await q('.cp-host').first().boundingBox();
  async function place(type,x){
   await q('#cp-rail [data-draw-family="ranges"]').click();
   await q('#cp-pop [data-draw-pick="'+type+'"]').click();
   await p.mouse.click(plot.x+plot.width*x,plot.y+plot.height*.46);
   await p.waitForFunction(t=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').some(d=>d.type===t),type);
  }
  await place('lp',.43);
  await p.waitForFunction(()=>window.__positionPaint?.some(r=>r.label.startsWith('Long ·')));
  const [long]=await read();assert.ok(long.p2>long.p1&&long.sl<long.p1);
  await q('#ms-dsel').getByRole('button',{name:'Settings',exact:true}).click();
  await q('#ms-dset').getByRole('tab',{name:'Style',exact:true}).click();
  await q('[data-posstyle="textColor"]').fill('#ffee77');
  await q('[data-posstyle="targetColor"]').fill('#00ff83');
  await q('[data-posstyle="lineColor"]').fill('#4477aa');
  await q('[data-posstyle="compact"]').check();
  await q('[data-posstyle="priceLabels"]').selectOption('always');
  await q('[data-posstyle="stats"]').selectOption('active');
  const verifyAxis=()=>p.waitForFunction(minX=>window.__positionPaint?.some(r=>r.ink==='#ffee77'&&r.x>minX&&/^[0-9.,]+$/.test(r.label)),plot.width-100);
  await verifyAxis();
  await p.waitForFunction(()=>window.__positionPaint?.some(r=>r.label.startsWith('TP ')&&r.ink==='#ffee77'));
  await p.evaluate(()=>{window.__positionPaint.length=0;});
  await q('[data-posstyle="info:targetPercent"]').uncheck();
  await p.waitForFunction(()=>window.__positionPaint?.some(r=>r.label.startsWith('TP ')&&!r.label.includes('%')));
  assert.equal(await p.evaluate(()=>window.__positionPaint?.some(r=>r.label.startsWith('TP ')&&!r.label.includes('%'))),true);
  const opacity=q('[data-posstyle="targetOpacity"]');await opacity.fill('37');await opacity.press('Tab');
  await q('#ms-dset [data-pos-ok]').click();
  await p.evaluate(()=>{window.__positionPaint.length=0;});
  await p.mouse.click(plot.x+plot.width*.18,plot.y+plot.height*.20);
  await verifyAxis();
  assert.equal(await p.evaluate(()=>window.__positionPaint?.some(r=>r.label.startsWith('TP '))),false,'selected-only stats disappear after deselection; axis labels stay');
  await p.mouse.click(plot.x+plot.width*.44,plot.y+plot.height*.46);
  await q('#ms-dsel').getByRole('button',{name:'Settings',exact:true}).click();
  await q('#ms-dset').getByRole('tab',{name:'Visibility',exact:true}).click();
  await q('#ms-dset [data-pos-vis="hours"]').uncheck();
  await q('#ms-dset [data-pos-ok]').click();
  await p.evaluate(()=>{window.__positionPaint.length=0;});
  await p.mouse.click(plot.x+plot.width*.45,plot.y+plot.height*.45);
  assert.equal(await q('#ms-dsel').isVisible(),false,'hidden positions cannot be hit on this timeframe');
  await place('sp',.32);
  const state=await read(),s=state.find(d=>d.type==='sp'),l=state.find(d=>d.type==='lp');
  assert.ok(s.p2<s.p1&&s.sl>s.p1);
  assert.equal(s.posStyle,undefined,'short styles remain independent');
  await p.reload();await p.getByRole('region',{name:/1h chart, last price/}).waitFor();
  const actual=(await read()).find(d=>d.type==='lp').posStyle;
  assert.deepEqual(actual,{textColor:'#ffee77',targetColor:'#00ff83',lineColor:'#4477aa',info:{targetPercent:false},compact:true,priceLabels:'always',stats:'active',targetOpacity:37,visibility:['seconds','minutes','days','weeks','months']});
  // Both entry prices are deliberately outside the highs/lows of every selected
  // candle. The tag must show the right-edge close, not the newest loaded close.
  const range=candles.slice(324,339), edge=range.at(-1);
  const longEntry=Math.max(...range.map(b=>b.high))+.2, shortEntry=Math.min(...range.map(b=>b.low))-.2;
  const seeded=[{type:'lp',t1:range[0].time,t2:edge.time,p1:longEntry,p2:longEntry+1,sl:longEntry-1},
    {type:'sp',t1:range[0].time,t2:edge.time,p1:shortEntry,p2:shortEntry-1,sl:shortEntry+1}];
  await p.evaluate(drawings=>localStorage.setItem('ms-dr-xau',JSON.stringify(drawings)),seeded);
  await p.reload();await p.getByRole('region',{name:/1h chart, last price/}).waitFor();
  const CP=require('../../assets/cp-core.js');
  const expected=[['Long',edge.close-longEntry],['Short',shortEntry-edge.close]].map(([name,offset])=>[name,CP.fmtPx(offset,CP.BY.xau.dec)]);
  await p.waitForFunction(labels=>labels.every(([name,offset])=>window.__positionPaint?.some(r=>r.label.startsWith(name+' ·')&&r.label.includes('Price reference: '+offset+' (no simulated fill)'))),expected).catch(async e=>{console.error(expected,await p.evaluate(()=>window.__positionPaint?.slice(-28)));throw e;});
  assert.deepEqual(await read(),seeded,'display reference must not modify the drawings');
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
  console.log('X Charts built /pro: Long and Short placed on correct sides, position-specific canvas styles and right-axis price markers verified, selected-only stats, hidden hours non-interactive, reload persistence, Long/Short no-fill reference from the drawn right-edge close, zero app writes/errors.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
