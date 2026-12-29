'use strict';
// Built /pro with a signed-in fixture. Every write remains in this Chromium
// context; all candles are deterministic, and requests off the fixture are blocked.
const fs=require('node:fs'),assert=require('node:assert/strict');
const { frame, pulse } = require('./pro-ui.cjs');
const {chromium}=require('playwright');
const html=fs.readFileSync('out/charts-pro.html','utf8'), origin='https://position-visibility.fixture.invalid';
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
   const errors=[],writes=[];p.setDefaultTimeout(9000);p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(()=>{
     if (!localStorage.getItem('cp-state')) localStorage.setItem('cp-state',JSON.stringify({n:1,sync:false,theme:'dark',cells:[{k:'xau',tf:'1h'}]}));
     if (!localStorage.getItem('ms-dr-fav')) localStorage.setItem('ms-dr-fav','["h","f"]');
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
 try{
   const {p,errors,writes}=await setup(1440),q=s=>p.locator(s),dlg=q('#ms-dset');
   const stored=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]'));
   const place=async(type,rx,ry)=>{
    await q('#cp-rail [data-draw-family=ranges]').click();await q('#cp-pop [data-draw-pick="'+type+'"]').click();
    const plot=await q('.cp-host').first().boundingBox();await p.mouse.click(plot.x+plot.width*rx,plot.y+plot.height*ry);
    await p.waitForFunction(t=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').some(d=>d.type===t),type);
   };
   const settings=()=>q('#ms-dsel').getByRole('button',{name:'Settings',exact:true}).click();
   const visibility=()=>dlg.getByRole('tab',{name:'Visibility',exact:true}).click();
   const bound=(group,edge)=>dlg.getByRole('spinbutton',{name:group+' '+edge,exact:true});
   const fill=async(loc,value)=>{await loc.fill(String(value));await loc.press('Tab');};
   await place('lp',.39,.48);await settings();await visibility();
   assert.equal(await dlg.locator('[data-pos-vis-bound]').count(),12);
   for(const [group,cap] of [['Seconds',59],['Minutes',59],['Hours',24],['Days',366],['Weeks',52],['Months',12]]){
    assert.equal(await bound(group,'minimum').inputValue(),'1');
    assert.equal(await bound(group,'maximum').getAttribute('max'),String(cap));
   }
   assert.equal(await dlg.getByRole('checkbox',{name:'Ticks',exact:true}).isChecked(),true);
   assert.equal(await dlg.getByRole('checkbox',{name:'Ranges',exact:true}).isChecked(),true);
   await fill(bound('Hours','maximum'),4);await fill(bound('Hours','minimum'),2);
   await fill(bound('Hours','minimum'),5);assert.equal(await bound('Hours','minimum').inputValue(),'2');
   await dlg.getByRole('checkbox',{name:'Ticks',exact:true}).uncheck();
   assert.equal((await stored())[0].posStyle,undefined,'draft not saved');
   await dlg.getByRole('button',{name:'Cancel',exact:true}).click();
   assert.equal((await stored())[0].posStyle,undefined,'cancel discards all changes');
   await settings();await visibility();
   await fill(bound('Hours','maximum'),4);await fill(bound('Hours','minimum'),2);
   await dlg.getByRole('checkbox',{name:'Ticks',exact:true}).uncheck();
   if(process.env.VISIBILITY_SCREENSHOT)await dlg.screenshot({path:process.env.VISIBILITY_SCREENSHOT});
   await dlg.getByRole('button',{name:'OK',exact:true}).click();
   assert.deepEqual((await stored())[0].posStyle,{visibilityBounds:{hours:[2,4]},visibilitySpecial:['ranges']});
   await p.reload();await p.getByRole('region',{name:/1h chart, last price/}).waitFor();
   await p.keyboard.press('Alt+l');
   const list=q('#ms-dlist'), hidden=list.getByRole('button',{name:/Long position.*Hidden on this timeframe/i});
   await hidden.click();await visibility();
   assert.equal(await bound('Hours','minimum').inputValue(),'2');
   assert.equal(await dlg.getByRole('checkbox',{name:'Ticks',exact:true}).isChecked(),false);
   await dlg.getByRole('button',{name:'Cancel',exact:true}).click();
   await frame(p, '2h');
   await p.getByRole('region',{name:/2h chart, last price/}).waitFor();
   await p.keyboard.press('Alt+l');
   assert.doesNotMatch(await list.getByRole('button',{name:/Long position/i}).first().innerText(),/Hidden on/);
   await list.getByRole('button',{name:'Close',exact:true}).click();
   await place('sp',.58,.43);await settings();await visibility();
   await dlg.getByRole('checkbox',{name:'Minutes',exact:true}).uncheck();assert.equal(await bound('Minutes','maximum').isDisabled(),true);
   await dlg.getByRole('checkbox',{name:'Ranges',exact:true}).uncheck();
   await dlg.getByRole('button',{name:'OK',exact:true}).click();
   const both=await stored();
   assert.deepEqual(both[1].posStyle,{visibility:['seconds','hours','days','weeks','months'],visibilitySpecial:['ticks']});
   await p.reload();await p.getByRole('region',{name:/2h chart, last price/}).waitFor();
   assert.deepEqual(await stored(),both);assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
   console.log('Position Visibility /pro: both Long and Short; six native bounds; invalid range rejection; independent Ticks/Ranges; Cancel/OK; 1h hidden and 2h visible; options survive reload; zero writes/errors.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
