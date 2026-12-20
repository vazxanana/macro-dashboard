'use strict';
// This test uses a synthetic fixture by default. Optional private inputs are never committed.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
const output=path.resolve(__dirname,'..','out'),host='https://band.fixture.invalid',exact=process.env.PINE_BAND_SOURCE;
const code=exact?fs.readFileSync(exact,'utf8'):`//@version=6
strategy("Band fixture",overlay=true)
p=plot(high)
q=plot(low)
fill(p,q,color.new(color.green,85))
if bar_index==20
    strategy.entry("L",strategy.long)
if bar_index==25
    strategy.close("L")`;
const source=process.env.PINE_BAND_CANDLES?JSON.parse(fs.readFileSync(process.env.PINE_BAND_CANDLES,'utf8')):
{src:'OANDA',inst:'NAS100_USD',bars:Array.from({length:240},(_,i)=>({time:1700000100+i*900,open:100+i*.01,high:101+i*.01,low:99+i*.01,close:100+i*.01,volume:12}))};
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const p=await b.newPage({viewport:{width:1440,height:920},serviceWorkers:'block'}),errors=[],writes=[];
  p.setDefaultTimeout(14000);p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
   localStorage.setItem('cp-state',JSON.stringify({n:1,cells:[{k:'nas100',tf:'15m'}]}));
   window.bandProof=0;
   const f=CanvasRenderingContext2D.prototype.fill;
   CanvasRenderingContext2D.prototype.fill=function(...args){
     if(/^rgba\((?:8, 153, 129|242, 54, 69|120, 123, 134), 0\.15\)$/.test(this.fillStyle))bandProof++;
     return f.apply(this,args);
   };
  });
  await p.route('**/*',r=>{
   const req=r.request(),u=new URL(req.url()),f=u.pathname;
   if(u.origin!==host)return r.abort();
   if(req.method()!=='GET'){writes.push(f);return r.abort();}
   if(f==='/pro')return r.fulfill({path:path.join(output,'charts-pro.html')});
   if(f==='/api/me')return r.fulfill({json:{account:{u:'owner',role:'owner',name:'Fixture author'}}});
   if(f==='/api/tester')return r.fulfill({json:{pine:[],strategies:[]}});
   if(f==='/md/bars')return r.fulfill({json:source});
   if(f.startsWith('/assets/')&&fs.existsSync(output+f))return r.fulfill({path:output+f});
   return r.fulfill({status:204});
  });
  await p.goto(host+'/pro');
  await p.locator('#cp-grid canvas').first().waitFor();
  await p.locator('#cp-b-pine').click();await p.locator('#cp-sc-name').fill('Private band verification');await p.locator('#cp-sc-code').fill(code);
  await p.locator('[data-sc="source"]').click();
  await p.locator('#cp-sc-msg').filter({hasText:/Saved/}).waitFor();
  await p.locator('.sc-docked [data-sc="x"]').click();
  await p.locator('#cp-b-shot').click();await p.locator('[data-t=strat]').click();
  await p.getByRole('radio',{name:'My strategy',exact:true}).click();
  await p.getByRole('combobox',{name:'Which of your strategies to test'}).selectOption({label:'Private band verification'});
  const point=p.locator('[data-pine-point]'),tick=p.locator('[data-pine-tick]');
  await point.fill('2');await point.dispatchEvent('change');await tick.fill('0.25');await tick.dispatchEvent('change');
  await p.getByRole('button',{name:'Run the test',exact:true}).click();
  await p.getByText(exact?'All 7 closed trades':'All 1 closed trades',{exact:false}).waitFor();
  await p.locator('#cp-b-pine').click();
  await p.locator('#cp-sc-code').fill(code);
  await p.locator('.sc-top-actions [data-sc=add]').click();
  await p.locator('#cp-sc-msg').filter({hasText:/Saved and added/}).waitFor();
  await p.waitForFunction(()=>window.bandProof>0);
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
  console.log('Pine editor → strategy tester → Add to chart rendered shaded band; no network writes.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
