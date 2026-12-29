'use strict';
// Built /pro with a signed-in fixture. Every write remains in this Chromium
// context; all candles are deterministic, and requests off the fixture are blocked.
const fs=require('node:fs'),assert=require('node:assert/strict');
const { pulse } = require('./pro-ui.cjs');
const {chromium}=require('playwright');
const html=fs.readFileSync('out/charts-pro.html','utf8'), origin='https://drawing-matrix.fixture.invalid';
const start=Date.UTC(2026,2,1)/1000;
const rows=Array.from({length:360},(_,i)=>{
  const close=100+Math.sin(i/8)*4+i/30;
  return {time:start+i*3600,open:close-.1,high:close+.5,low:close-.5,close,volume:20};
});
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined});
 async function setup(width,hasTouch=false){
   const p=await browser.newPage({viewport:{width,height:900},hasTouch,serviceWorkers:'block',reducedMotion:'reduce'});
   const errors=[],writes=[];p.setDefaultTimeout(6500);p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(()=>{
     if (!localStorage.getItem('cp-state')) localStorage.setItem('cp-state',JSON.stringify({n:1,sync:false,theme:'dark',cells:[{k:'xau',tf:'1h'}]}));
     if (!localStorage.getItem('ms-dr-fav')) localStorage.setItem('ms-dr-fav','["h","f"]');
     if (!localStorage.getItem('ms-tpl')) localStorage.setItem('ms-tpl',JSON.stringify([{n:'Fibonacci proof',ty:'fe',s:{fib:[{r:.31,on:true,color:'#008866',label:'Desk level'}],fibReverse:true,fibFont:16}}]));
   });
   await p.route('**/*',r=>{
     const {origin:o,pathname:n}=new URL(r.request().url());
     if(o!==origin)return r.abort();
     if(r.request().method()!=='GET'&&!pulse(n))writes.push(n);
     if(n==='/pro')return r.fulfill({body:html,contentType:'text/html',headers:{'Content-Security-Policy':scriptPolicy('charts-pro.html',html)}});
     if(n==='/api/me')return r.fulfill({json:{account:{u:'owner',name:'Owner',role:'owner'}}});
     if(n==='/api/tester')return r.fulfill({json:{strategies:[],pine:[]}});
     if(n==='/md/bars')return r.fulfill({json:{bars:rows}});
     if(n.startsWith('/md/')||n.startsWith('/api/'))return r.fulfill({json:{}});
     if(/^\/(assets|fonts)\/[\w./-]+$/.test(n)&&fs.existsSync('out'+n))return r.fulfill({path:'out'+n});
     return r.fulfill({status:204});
   });
   await p.goto(origin+'/pro');
   await p.getByRole('region',{name:/1h chart, last price/}).waitFor();
   return {p,errors,writes};
 }
 const matrix={
  lines:['t','ray','extended','angle','info','h','hr','v','cl','c','reg','flat','disjoint'],
  fib:['f','fe','fibchannel','ft','fbt','gannfan','gannbox','pitchfan','pf','pfi','pfs','pfm'],
  forecast:['p','w','avp','frvp','b','cyc'],
  ranges:['m','pr','dr','lp','sp'],
  shapes:['r','rotbox','o','circle','tri','arc','curve','doublecurve','path','polyline','brush','highlighter','a','arrowmarker','arrowup','arrowdown'],
  waves:['xabcd','abcd','ell5','ellabc','elltri'],
  notes:['x','call','pl','img'],
 };
 const singles=new Set(['avp','h','hr','v','cl','w','b','lp','sp','arrowup','arrowdown','x','pl','img']);
 const pivots={xabcd:5,abcd:4,ell5:6,ellabc:4,elltri:6};
 const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64');
 const triples=new Set(['pitchfan','fibchannel','fbt','flat','disjoint','fe','pf','pfi','pfs','pfm','rotbox','tri','arc','curve','path','polyline']);
 function controlInventory(dialog){
  return dialog.locator('input,select,textarea,button').evaluateAll(items=>items.map(el=>{
   const names=Object.entries(el.dataset).map(([a,b])=>a+'='+b).join(',');
   const label=el.getAttribute('aria-label')||el.closest('label')?.textContent?.trim()||el.title||el.textContent?.trim()||names;
   const tab=el.closest('[data-catalog-panel]')?.dataset.catalogPanel||'main';
   return {tag:el.tagName.toLowerCase(),type:el.getAttribute('type'),label:label?.replace(/\s+/g,' ').slice(0,110)||'',selector:names,tab,disabled:el.disabled};
  }));
 }
 async function runFamily(family,tools){
  const {p,errors,writes}=await setup(1440),q=s=>p.locator(s),dlg=q('#ms-dset');
  const rail=q('#cp-rail [data-draw-family="'+family+'"]');
  const plots=()=>q('.cp-host').first().boundingBox();
  const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]'));
  const rows=[];
  await rail.click();const inventory=await q('#cp-pop [data-draw-pick]').evaluateAll(n=>n.map(b=>b.dataset.drawPick));
  await p.keyboard.press('Escape');
  for(const type of tools){
   const result={type,placed:false,settings:false,tabs:[],controlCount:0,edits:[],gaps:[]};
   rows.push(result);
   try{
    assert.ok(inventory.includes(type),'registered under correct family');
    if(await dlg.isVisible()) await dlg.locator('[data-x]').click();
    await rail.click();
    const file=type==='img'?p.waitForEvent('filechooser'):null;await q('#cp-pop [data-draw-pick="'+type+'"]').click();
    if(file){await (await file).setFiles({name:'fixture.png',mimeType:'image/png',buffer:PNG});await q('#ms-dhint').getByText('where its top left corner goes').waitFor();}
    const plot=await plots(),xy=(rx,ry)=>[Math.round(plot.x+plot.width*rx),Math.round(plot.y+plot.height*ry)];
    const prior=await read();
    if(type==='brush'||type==='highlighter'){
     await p.mouse.move(...xy(.34,.41));await p.mouse.down();
     await p.mouse.move(...xy(.48,.52),{steps:10});await p.mouse.move(...xy(.58,.42),{steps:9});await p.mouse.up();
    }else{
     const pts=pivots[type]?[[.24,.40],[.36,.57],[.48,.35],[.60,.56],[.72,.38],[.80,.55]].slice(0,pivots[type]):type==='doublecurve'?[[.30,.63],[.68,.46],[.45,.35],[.57,.66]]:type==='circle'?[[.42,.45],[.49,.53]]:
       singles.has(type)?[[.42,.45]]:triples.has(type)?[[.41,.63],[.53,.39],[.57,.56]]:[[.35,.33],[.60,.50]];
     for(const [x,y] of pts){
      if((await read()).length>prior.length)break;
      await p.mouse.click(...xy(x,y));
     }
     if(type==='path')await q('#ms-dhint [data-finish-path]').click();
     if(type==='polyline')await p.mouse.click(...xy(...pts[0]));
     if(type==='x'||type==='call'){const ask=q('dialog.msd[open]');await ask.locator('input[name=v]').fill('Drawing audit fixture');await ask.getByRole('button',{name:'Add',exact:true}).click();}
    }
    await p.waitForFunction(([id,length])=>{const a=JSON.parse(localStorage.getItem('ms-dr-xau')||'[]');return a.length===length+1&&a.at(-1).type===id;},[type,prior.length],{timeout:3500});
    result.placed=true;
    await q('#ms-dsel').getByRole('button',{name:'Settings',exact:true}).click();
    await dlg.waitFor();result.settings=true;
    const tabs=dlg.getByRole('tab'), names=await tabs.allTextContents();
    result.tabs=names.length?names:['Shared settings (inline)'];
    for(const name of names){await tabs.getByText(name,{exact:true}).click();await dlg.getByRole('tabpanel',{name,exact:true}).waitFor();}
    const controls=await controlInventory(dlg);
    result.controlCount=controls.length;result.controls=controls;
    const returnStyle=async()=>{if(names.includes('Style'))await dlg.getByRole('tab',{name:'Style',exact:true}).click();};
    const pos=type==='lp'||type==='sp',fib=type==='f'||type==='fbt',staged=pos||fib,color='#1359a7';
    const original=(await read()).find(d=>d.type===type);
    await returnStyle();
    if(type==='fbt'){
     assert.deepEqual(names,['Style','Coordinates','Visibility']);
     const ratio=dlg.getByRole('spinbutton',{name:'Ratio 3',exact:true});
     await ratio.fill('0.4');await ratio.press('Tab');
     assert.deepEqual((await read()).find(d=>d.type===type),original,'preview must not persist');
     await dlg.getByRole('button',{name:'Cancel',exact:true}).click();
     assert.deepEqual((await read()).find(d=>d.type===type),original,'Cancel must discard time-level edits');
     await q('#ms-dsel').getByRole('button',{name:'Settings',exact:true}).click();
     assert.equal(await ratio.inputValue(),'0.382');
     await ratio.fill('0.4');await ratio.press('Tab');result.edits.push('time level ratio');
     await dlg.getByRole('checkbox',{name:'Reverse',exact:true}).check();
     result.edits.push('time level reversal');
    }
    const sf=dlg.locator(pos?'[data-posstyle=textColor]':['avp','frvp'].includes(type)?'[data-avp=areaUp]':type==='fibchannel'?'[data-frow=color]':fib?'[data-fib-line="Trendline:color"]':'[data-catalog=lineColor],[data-ss=cc]').first();
    if(await sf.count()){await sf.fill(color);result.edits.push('style colour');}
    else result.gaps.push('no standard colour field');
    if(names.includes('Visibility'))await dlg.getByRole('tab',{name:'Visibility',exact:true}).click();
    if(pos){
     const check=dlg.locator('[data-pos-vis="days"]');await check.uncheck();
     result.edits.push('position visibility group');
    }else{
     const vis=dlg.locator('.draw-visibility'),tf=vis.locator('[data-draw-interval="2h"]');
     if(!await tf.count())result.gaps.push('no 2h visibility option');
     else{
      if(!(await vis.evaluate(el=>el.open)))await vis.locator('summary').click();
      await tf.uncheck();result.edits.push('exact 2h visibility');
     }
    }
    if(names.includes('Coordinates'))await dlg.getByRole('tab',{name:'Coordinates',exact:true}).click();
    if(pos)await dlg.getByRole('tab',{name:'Inputs',exact:true}).click();
    const field=dlg.locator(pos?'[data-pos-input=p1]:visible':'[data-sf=p]:visible').first();
    if(await field.count()){
     const old=await field.inputValue(),v=String(+(+old+0.035).toFixed(3));
     await field.fill(v);await field.press('Tab');result.edits.push('price coordinate');
    }else{
     const time=dlg.locator('[data-sf=t]:visible').first();
     if(await time.count()){
      const value=new Date(Date.UTC(2026,2,13,8)).toISOString().slice(0,19).replace('T',' ');
      await time.fill(value);await time.press('Tab');result.edits.push('UTC coordinate');
     }
    }
    if(staged){
     assert.deepEqual((await read()).find(d=>d.type===type),original,'changes must remain private to the draft');
     await dlg.getByRole('button',{name:'OK',exact:true}).click();
    }else await dlg.locator('[data-x]').click();
    const saved=(await read()).find(d=>d.type===type);
    if(result.edits.includes('style colour'))assert.equal(pos?saved.posStyle?.textColor:['avp','frvp'].includes(type)?saved.avpSettings?.areaUp:type==='fibchannel'?saved.fib?.[0]?.color:fib?saved.fibTrend?.color:saved.shapeStyle?.lineColor||saved.cc,color,'colour persisted through actual input');
    if(type==='fbt'){assert.ok(saved.fib.some(row=>row.r===.4&&row.on));assert.equal(saved.fibReverse,true);}
    if(result.edits.includes('position visibility group'))assert.ok(!saved.posStyle.visibility.includes('days'));
    if(result.edits.includes('exact 2h visibility'))assert.deepEqual(saved.hideOnIntervals,['2h']);
    if(result.edits.includes('price coordinate'))assert.ok(Object.keys(saved).some(k=>/^(p[1-4]?|price|sl)$/.test(k)&&saved[k]!==original[k])||JSON.stringify(saved.vertices)!==JSON.stringify(original.vertices),'price coordinate persisted');
    if(result.edits.includes('UTC coordinate'))assert.ok(Object.keys(saved).some(k=>/^t[1-4]?$/.test(k)&&saved[k]!==original[k])||JSON.stringify(saved.vertices)!==JSON.stringify(original.vertices),'UTC coordinate persisted');
    result.pass=true;
   }catch(e){
    result.error=String(e.message).split('\n').slice(0,5).join(' ');
    await p.keyboard.press('Escape').catch(()=>{});
    if(await dlg.isVisible())await dlg.locator('[data-x]').click({timeout:1000}).catch(()=>{});
   }
   console.log(JSON.stringify({family,type,placed:result.placed,settings:result.settings,tabs:result.tabs,controls:result.controlCount,edits:result.edits,pass:!!result.pass,error:result.error}));
  }
  const before=await read();
  await p.reload();await p.getByRole('region',{name:/1h chart, last price/}).waitFor();
  assert.deepEqual(await read(),before,'every shape retained upon a page reload');
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
  await p.close();
  return {family,inventory,rows,reloaded:true};
 }
 try{
  const filter=process.env.FAMILY?.split(','); const families=Object.entries(matrix).filter(([id])=>!filter||filter.includes(id));
  const results=await Promise.all(families.map(args=>runFamily(...args)));
  const all=results.flatMap(x=>x.rows);
  const summary={listed:all.length,placed:all.filter(x=>x.placed).length,settings:all.filter(x=>x.settings).length,pass:all.filter(x=>x.pass).length,controlCount:all.reduce((n,x)=>n+x.controlCount,0),edits:all.reduce((n,x)=>n+x.edits.length,0),families:results};
  if(process.env.QA_OUT)fs.writeFileSync(process.env.QA_OUT,JSON.stringify(summary,null,2)+'\n');
  const {families:_,...headline}=summary;
  console.log(JSON.stringify(headline));
  if(summary.pass!==summary.listed)process.exitCode=1;
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
