// The owner's Obsidian switch opens X or Y. Offline fixtures for X and the packaged replay for Y.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),O=require('../api/_obscut.js');
const OUT=path.join(__dirname,'../out'),T={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',svg:'image/svg+xml',woff2:'font/woff2',png:'image/png'};
const cutM=['usdchf','spx500','eurusd','gbpusd','usdcad','audusd'],keep=['xau','nas100','btcusd'],records=[];
for(let i=0;i<360;i++){const t=Date.UTC(2025,0,2,12)/1000+i*2*86400,off=i%4===3;records.push({id:'x-'+i,market:off?cutM[(i>>2)%6]:keep[i%2],rule:off?'Cut rule':'Kept rule',side:1,t,endT:t+3600,entry:2000,exit:2010,initialStop:1990,net:off?-5:i%5?0.4:-0.5,weight:.5,overlay:false});}
const trade={id:'o1',kind:'g1',market:'xau',side:1,t:Date.UTC(2026,11,15,12)/1000,entry:2000,stop:1990,r0:10,target:2020,exit:2020,status:'tp',R:2,endT:Date.UTC(2026,11,15,13)/1000,src:'replay',marks:[],log:[]};
const pick={rule:'Secret pick',market:'xau',t:Date.UTC(2026,11,24,12)/1000,side:1,entry:2000,weight:100,id:'true-xau-1-Secret',sourceTrue:true,status:'open',exit:null,endT:null,net:null,floatPct:.1};
// order flow: buyers in every hour but those of a third of the days, so both sides exist; every trade here is a buy
const asked=[],fs0=Date.UTC(2025,0,1)/1000,fn=760*288,fb=Buffer.alloc(Math.ceil(fn/4));for(let i=0;i<fn;i++)fb[i>>2]|=(Math.floor(i/288)%3?1:2)<<(2*(i&3));const flow={v:1,start:fs0,n:fn,codes:fb.toString('base64')};
const server=role=>http.createServer((q,r)=>{const u=new URL(q.url,'http://x'),p=u.pathname,send=(b,t='application/json',c=200)=>{r.writeHead(c,{'content-type':t,'cache-control':'no-store'});r.end(typeof b==='string'||Buffer.isBuffer(b)?b:JSON.stringify(b));},at=new Date().toISOString();
  if(role==='owner' && (p==='/y'||p.startsWith('/y/'))){
    const file=f=>fs.readFileSync(path.join(__dirname,'../cloudflare/src/obsidian-y',f));
    if(p==='/y/replay.js')return send(file('replay.txt'),'text/javascript; charset=utf-8');
    if(p==='/y/book.json')return send(zlib.gunzipSync(file('book.bin')));
    return send(file('page.txt'),'text/plain; charset=utf-8');
  }
  if(p==='/api/me')return send({signedIn:true,user:role==='owner'?'owner':'m',account:role==='owner'?{u:'owner',name:'Owner',role:'owner'}:{u:'m',name:'M',role:'viewer',perms:{desks:true,charts:true,obsidian:true,...(role==='memberx'?{obsidianX:true}:{})}}});
  if(p==='/api/evolve'&&role==='owner'){const k=u.searchParams.get('portfolio');if(u.searchParams.get('chart'))return send({candles:zlib.gzipSync(JSON.stringify(Array.from({length:90},(_,i)=>[i,2000,2004,1996,2001]))).toString('base64')});return send(k==='true-picks'?{at,records:[]}:k?{intradayDD:9,records:k==='x'?records:records.slice(0,20)}:{settings:{on:true},canWrite:false});}
  // a member with the X switch gets what the server really sends them: the cut files, no rule in them
  if(role==='memberx'){const cut=f=>send(O.cut(Buffer.from(JSON.stringify(f)),'k')),q1=u.searchParams.get('portfolio');
    if(p==='/api/evolve'&&['x','true-picks'].includes(q1)){if(u.searchParams.get('chart'))return send({candles:zlib.gzipSync(JSON.stringify(Array.from({length:90},(_,i)=>[i,2000,2004,1996,2001]))).toString('base64')});return send({at,trades:true,records:q1==='x'?O.xTrades(records,'k',true):O.xTrades([pick],'k')});}
    if(p==='/cdata/obsidian/v3-new.json')return cut({v:3,at,records:[{...trade,id:'v1',kind:'obsidian-g1',label:'Secret rule'}]});if(/^\/cdata\/obsidian\/desk(-new)?\.json$/.test(p))return cut({at,records:[{...trade,kind:'obsidian-g1',label:'Secret rule'}]});}
  if(p==='/cdata/obsidian/flow.json'){asked.push(role);return role==='owner'?send(flow):send({error:'not found'},undefined,404);}
  if(/^\/cdata\/obsidian\/v3(-new)?\.json$/.test(p))return send({v:3,at,records:[{...trade,id:'v1'}]});if(p==='/cdata/obsidian/desk-new.json')return send({at,records:[trade]});if(p==='/cdata/obsidian/desk.json')return send({at,records:[trade]});
  if(p==='/md/bars'){const S=({'5m':300,'15m':900})[u.searchParams.get('tf')]||3600,to=+u.searchParams.get('to')||Date.UTC(2026,11,15,18)/1000,n=300;return send({bars:Array.from({length:n},(_,i)=>({time:Math.floor(to/S)*S-(n-1-i)*S,open:2000,high:2004,low:1996,close:2001}))});}
  if(/^\/(api|cdata|md)\//.test(p))return send({error:'off'},undefined,404);
  let f=path.join(OUT,p==='/'?'market-structure.html':p);if(!fs.existsSync(f))f+='.html';if(!fs.existsSync(f)||fs.statSync(f).isDirectory())return send('','text/plain',404);send(fs.readFileSync(f),T[f.split('.').pop()]||'application/octet-stream');});
// a trade's chart opens in a window one can see, with candles in it, and the live chart has taken the place kept for it (25 Dec 2026: both were hidden by
// the Mosha desk's own styles, copied for this page)
const chartOpens=async(p,view)=>{const dot=p.locator(view+' .dl-card .dl-dot:not(.off)');await dot.waitFor();assert.ok(await p.locator(view+' .dl-chart canvas').first().evaluate(c=>c.clientWidth>200&&c.clientHeight>200),'live chart');
  assert.doesNotMatch(await p.evaluate(v=>getComputedStyle(document.querySelector(v+' .mo-grid')||document.querySelector(v),'::before').content,view),/Loading/);
  await p.locator(view+' [data-dk="trades"] button[data-dk-chart]').first().evaluate(e=>e.click());const c=p.locator('dialog.mo-rp-dlg[open] canvas').first();await c.waitFor();
  await p.waitForFunction(()=>{const q=document.querySelector('dialog.mo-rp-dlg[open] canvas');return q&&q.clientWidth>200&&q.clientHeight>200;});await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));};
(async()=>{const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});try{for(const [w,role] of [[390,'owner'],[1280,'owner'],[1280,'member'],[390,'memberx'],[1280,'memberx']]){
  const s=server(role);await new Promise(k=>s.listen(0,k));const o='http://127.0.0.1:'+s.address().port,p=await b.newPage({viewport:{width:w,height:860},hasTouch:w<700}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(20000);
  await p.route(u=>u.origin!==o,r=>r.abort());await p.addInitScript(()=>{try{localStorage.setItem('ms-welcome','1');}catch{}});await p.goto(o+'/#obsidian');
  const hash=()=>p.evaluate(()=>location.hash),shown=id=>p.locator(id).isVisible();
  if(role==='member'){await p.locator('#ov-tabs').waitFor();assert.deepEqual(await p.locator('#ov-tabs button').allInnerTexts(),['Original','Obsidian V3']);assert.equal(await p.locator('#v-obsidianx,#ov-back,[data-x-log]').count(),0);await chartOpens(p,'#ov-desk');}
  else if(role==='memberx'){   // Obsidian X beside the other two, open first, trades only
    const x=p.locator('#v-obsidianx');await x.locator('.mo-sop-tiles').waitFor();assert.deepEqual(await p.locator('#ov-tabs button').allInnerTexts(),['Original','Obsidian V3','X']);assert.equal(await p.locator('#ov-x').getAttribute('aria-selected'),'true');assert.equal(await shown('#ov-tabs'),true);
    await x.locator('[data-dk="open"] li button').waitFor();assert.equal(await x.locator('.ov-flow').count(),0);assert.ok(!asked.includes('memberx'));assert.equal(await x.locator('.desk-sw a[href="#obsidian"] + a[href="#obsidian/y"]').isVisible(),false);
    await chartOpens(p,'#v-obsidianx');
    assert.equal(await p.locator('#v-obsidianx [data-dk-kind-sel],#v-obsidianx [data-x-log],#v-obsidianx [data-dk-log],#ov-back,#ov-v5,#ov-evolve').count(),0);
    assert.doesNotMatch(await x.innerText(),/(Kept|Cut|Secret) rule|Secret|Original gold|Original ·|counted once|True|ORB|overlay|undefined|NaN/);assert.match(await x.locator('[data-dk-mk="all"]').innerText(),/\(270\)/);
    await x.locator('[data-dk="open"] li button').click();const d=p.locator('#v-obsidianx dialog[open]').last();await d.waitFor();assert.doesNotMatch(await d.innerText(),/Secret|True|undefined|NaN/);await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(q=>q.close()));
    if(process.env.SHOTS){await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:process.env.SHOTS+'/member-'+w+'.png'});}
    await p.locator('#ov-original').click();await p.locator('#ov-desk [data-dk="trades"] .mo-sop-tiles').waitFor();assert.equal(await x.isVisible(),false);await p.locator('#ov-x').click();await x.locator('.mo-sop-tiles').waitFor();
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no sideways scroll');}
  else{
    const x=p.locator('#v-obsidianx');await x.locator('.mo-sop-tiles').waitFor();assert.equal(await x.locator('.desk-sw a[href="#obsidian"] + a[href="#obsidian/y"]').isVisible(),true);await chartOpens(p,'#v-obsidianx');
    assert.equal(await shown('#ov-tabs'),false);assert.equal(await shown('#ov-desk'),false);assert.equal(await shown('#ov-back'),false);assert.equal(await hash(),'#obsidian');
    await x.locator('a[href="#obsidian/y"]').click();
    const y=p.locator('#v-obsidiany');
    await y.locator('.mo-cal-d.up').first().waitFor();
    await y.locator('[data-dl="obsidiany"] canvas').first().waitFor();
    assert.equal(await y.locator('#y-risk').inputValue(),'0.55%');
    assert.match(await y.locator('#y-stats').innerText(),/724\.87%/);
    assert.equal(await x.isVisible(),false);
    // Y looks like X (owner, 25 Dec 2026): the same cards in the same order, the same calendar, labels and trade window
    await chartOpens(p,'#v-obsidiany');
    const look=v=>p.evaluate(v=>{const q=s=>document.querySelector(v+' '+s),css=(s,...k)=>{const c=getComputedStyle(q(s));return k.map(n=>c[n]);},seen=e=>e.getClientRects().length>0;return {
      cards:[...q('.mo-grid').children].filter(e=>seen(e)&&e.childElementCount).map(e=>e.className),day:css('.mo-cal-d.up','borderTopColor','borderRadius','borderTopWidth','padding'),empty:css('.mo-cal-d:not(.up,.dn,.today)','borderTopColor','backgroundColor'),tile:css('.mo-sop-tile','backgroundColor','borderRadius'),
      chip:css('.mo-t .chip','borderRadius','padding','fontSize'),head:q('[data-dk="open"] .ms-k span').textContent,sum:css('[data-hist] summary','fontSize','fontWeight'),order:['.mo-sop-f','.mo-sop-tiles','.mo-streak','.mo-cal','[data-hist]','.mo-sop-more'].map(s=>q('[data-dk="trades"] '+s).getBoundingClientRect().top)};},v);
    const Y=await look('#v-obsidiany');assert.deepEqual(Y.order,Y.order.slice().sort((a,b2)=>a-b2),'X\'s order');await y.locator('[data-dk="open"] .oc-b').first().waitFor();
    assert.match(await y.locator('.mo-t tbody tr').first().innerText(),/\d Dec, \d\d:\d\d UTC[\s\S]*(buy|sell)[\s\S]*%[\s\S]*ended/);assert.equal(await y.locator('.mo-t tbody tr').count(),30);await y.locator('#y-more').click();assert.equal(await y.locator('.mo-t tbody tr').count(),130);
    const totals=await y.locator('#y-stats').innerText();await y.locator('.mo-cal-d.up').first().click();assert.match(await y.locator('#y-scope').innerText(),/Closed on 2026-12-/);assert.ok(await y.locator('.mo-t tbody tr').count()<30);assert.equal(await y.locator('#y-stats').innerText(),totals);await y.locator('#y-year').click();assert.equal(await y.locator('.mo-t tbody tr').count(),30);
    await y.locator('#y-settings summary').click();await y.locator('#y-cost').selectOption('2');assert.notEqual(await y.locator('#y-stats').innerText(),totals);await y.locator('#y-reset').click();assert.equal(await y.locator('#y-stats').innerText(),totals);
    assert.doesNotMatch(await y.innerText(),/undefined|NaN/);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no sideways scroll');
    if(process.env.SHOTS)await y.screenshot({path:process.env.SHOTS+'/y-'+w+'.png'});
    await y.locator('a[href="#obsidian"]').click();
    await x.locator('.mo-sop-tiles').waitFor();const X=await look('#v-obsidianx');for(const k of ['cards','day','empty','tile','chip','head','sum'])assert.deepEqual(Y[k],X[k],'Y matches X: '+k);
    const chips=(await x.locator('[data-dk-mk]').allInnerTexts()).join(' | ');assert.doesNotMatch(chips,/USD\/CHF|S&P|EUR\/USD|GBP\/USD|USD\/CAD|AUD\/USD/);assert.match(chips,/All markets \(270\)/);
    assert.doesNotMatch(await x.locator('[data-dk-kind-sel]').innerText(),/Cut rule/);
    const days=new Map();for(const r of records)if(!cutM.includes(r.market)){const d=new Date(r.endT*1000).toISOString().slice(0,10);days.set(d,(days.get(d)||0)+r.net);}
    let e=1,top=1,dd=0;for(const d of [...days.keys()].sort()){e*=1+days.get(d)/100;top=Math.max(top,e);dd=Math.max(dd,1-e/top);}
    const tiles=await x.locator('.mo-sop-tiles').innerText();assert.ok(tiles.includes('+'+((e-1)*100).toFixed(2)+'%'),tiles);assert.ok(tiles.includes((dd*100).toFixed(2)+'%'),tiles);
    const gold=records.filter(r=>r.market==='xau'),wf=gold.filter(r=>Math.floor((r.t-fs0)/86400)%3).length,fb2=k=>x.locator('[data-x-flow="'+k+'"]');
    await fb2('with').waitFor();assert.match(await fb2('with').innerText(),new RegExp('\\('+wf+'\\)'));assert.match(await fb2('against').innerText(),new RegExp('\\('+(gold.length-wf)+'\\)'));
    await fb2('with').click();assert.equal(await fb2('with').getAttribute('aria-pressed'),'true');assert.ok((await x.locator('.mo-sop-tiles').innerText()).replace(/\s+/g,' ').includes(String(wf)));assert.doesNotMatch(await x.locator('[data-dk="trades"] tbody').last().innerText().catch(()=>''),/against the flow/);
    if(process.env.SHOTS)await x.locator('.ov-flow').screenshot({path:process.env.SHOTS+'/flow-'+w+'.png'});if(w<700)assert.ok((await fb2('all').boundingBox()).height>=44,'tap size');assert.ok(await x.locator('.ov-flow .ct-tw').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'the whole table shows');
    await fb2('all').click();assert.equal(await x.locator('.mo-sop-tiles').innerText(),tiles,'every trade again: the same figures');
    const log=x.locator('[data-x-log]');await log.locator('summary').click();const text=await log.innerText();for(const n of ['Obsidian X','Original','Obsidian V3','True Obsidian (V5)','Evolution','Obsidian V4','Obsidian V2','USD/CHF','S&P 500','EUR/USD','GBP/USD','USD/CAD','AUD/USD'])assert.ok(text.includes(n),n);
    assert.match(text,/15 · 0 in profit/);if(process.env.SHOTS)await log.screenshot({path:process.env.SHOTS+'/log-'+w+'.png'});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no sideways scroll');
    // V3 and the Original are back in the menu (31 Dec 2026): on each of the four, the same four links, the current one marked, its trades and its chart
    const names=['X','Y','V3','Original'];for(const [n,to,id] of [['V3','/v3','#v-obsidian3'],['Original','/original','#ov-desk'],['Y','/y','#v-obsidiany'],['V3','/v3','#v-obsidian3'],['X','','#v-obsidianx']]){
      await p.locator('#v-obsidian .desk-sw:visible a',{hasText:new RegExp('^'+n+'$')}).click();await p.locator(id).waitFor();assert.equal(await hash(),'#obsidian'+to);
      const m=p.locator('#v-obsidian .desk-sw:visible');assert.equal(await m.count(),1,n+': one menu');assert.deepEqual(await m.locator('a').allInnerTexts(),names);assert.equal(await m.locator('[aria-current="page"]').innerText(),n);assert.equal(await shown('#ov-back'),false);
      if(n==='V3'||n==='Original'){assert.match(await p.locator('#v-obsidian h1:visible').first().innerText(),new RegExp('^Obsidian '+n));await p.locator(id+' .mo-sop-tiles').first().waitFor();assert.doesNotMatch(await p.locator(id).innerText(),/undefined|NaN/);await chartOpens(p,id);if(process.env.SHOTS){await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:process.env.SHOTS+'/'+n+'-'+w+'.png'});}}
      if(w<700)for(const a of await m.locator('a').all())assert.ok((await a.boundingBox()).height>=44,'tap size');
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no sideways scroll: '+n);}
    for(const to of ['original','v3']){await log.locator('a[href="#obsidian/'+to+'"]').click();await p.locator(to==='v3'?'#v-obsidian3':'#ov-desk').waitFor();await p.locator('#v-obsidian .desk-sw:visible a',{hasText:/^X$/}).click();await x.waitFor();assert.equal(await log.evaluate(n=>n.open),true);}
    for(const [to,id] of [['v5','#v-obsidian5'],['evolve','#v-obsidian-evolve']]){
      await log.locator('a[href="#obsidian/'+to+'"]').click();await p.locator(id).waitFor();assert.equal(await hash(),'#obsidian/'+to);assert.equal(await shown('#v-obsidianx'),false);
      if(w<700)assert.ok((await p.locator('#ov-back a').boundingBox()).height>=44);
      await p.locator('#ov-back a').click();await x.waitFor();assert.equal(await shown(id),false);assert.equal(await hash(),'#obsidian');assert.equal(await log.evaluate(n=>n.open),true);}
    if(process.env.SHOTS){await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:process.env.SHOTS+'/x-'+w+'.png'});}
    await p.goto(o+'/#obsidian/x');await p.reload();await x.locator('.mo-sop-tiles').waitFor();
  }
  // Obsidian X took the council's place (25 Dec 2026): no Council in any menu, its old links open Obsidian; the owner keeps the week and the record
  const view=v=>p.waitForFunction(q=>document.documentElement.dataset.view===q,v),x=role!=='member';
  assert.equal(await p.locator('[data-go="council"],[data-hs="council"]').count(),0);
  for(const l of ['#council','#council/calendar']){await p.evaluate(q=>{location.hash=q;},l);await p.waitForFunction(()=>location.hash.startsWith('#obsidian'));await view('obsidian');}
  await p.evaluate(()=>{location.hash='#council/week';});if(role==='owner'){await view('council');assert.match(await p.locator('#v-council h1').first().innerText(),/old council/);await p.waitForTimeout(400);if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/week-'+w+'.png'});await p.evaluate(()=>{location.hash='#council/systems';});await p.waitForTimeout(200);await view('council');}else{await p.waitForTimeout(200);await view('obsidian');}
  await p.evaluate(()=>{location.hash='#home';});await view('home');await p.waitForTimeout(600);assert.match(await p.locator('[data-go="obsidian"]').first().evaluate(e=>[...e.childNodes].filter(n=>n.nodeType===3||getComputedStyle(n).display!=='none').map(n=>n.textContent).join('').trim()),/^Obsidian$/);
  assert.equal(await p.locator('header a[href="#obsidian/y"],#hs-go a[href="#obsidian/y"],[data-go="y"],[data-hz="y"]').count(),0);
  if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/home-'+role+'-'+w+'.png'});
  assert.deepEqual(errors,[]);console.log('Obsidian navigation passed:',role,w);await p.close();s.closeAllConnections();s.close();}}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});
