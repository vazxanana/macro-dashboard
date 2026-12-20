'use strict';
// Build first. Runs actual Pine Editor, Strategy tester, bundled Worker and canvas on one synthetic SSE tape.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const output=path.resolve(__dirname,'..','out'),host='https://quote-paper.fixture.invalid',t=1700000040;
const bars=Array.from({length:128},(_,i)=>({time:t+(i-128)*60,open:10,high:10,low:10,close:10,volume:2}));
const code=`//@version=6
strategy("Quote browser paper",calc_on_every_tick=true)
varip int quote_count=0
if barstate.isnew
    quote_count:=0
quote_count+=1
if barstate.ishistory
    strategy.entry("Never",strategy.long)
if barstate.isrealtime and quote_count==1
    strategy.entry("L",strategy.long)
if barstate.isrealtime and quote_count==3
    strategy.close("L")`;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
 const p=await b.newPage({viewport:{width:1440,height:950},serviceWorkers:'block'}), errors=[],unexpected=[],routeLog=[];
 p.setDefaultTimeout(14000);p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(t=>{
   localStorage.setItem('cp-state',JSON.stringify({n:1,cells:[{k:'nas100',tf:'1m'}]}));
   let clock=(t-4)*1000;
   Date.now=()=>clock;
   window.events=[];
   class Feed {
     static OPEN=1;constructor(url){this.url=url;this.readyState=1;window.events.push(this);}
     close(){this.readyState=2;}addEventListener(){}
   }
   window.EventSource=Feed;
   window.quoteProof={buy:0,exit:0};
   const fill=CanvasRenderingContext2D.prototype.fillText;
   CanvasRenderingContext2D.prototype.fillText=function(s,...args){if(s==='Quote sim buy')quoteProof.buy++;if(s==='Quote sim exit')quoteProof.exit++;return fill.call(this,s,...args);};
   window.fixtureQuote=(seq,at,mid)=>{
     clock=at*1000;
     const feed=events.find(x=>x.url.includes('sym=nas100')&&x.readyState===1);
     feed.onmessage({data:JSON.stringify({seq,snapshot:seq===1,ok:true,t:at,b:mid-.01,a:mid+.01,instrument:'NAS100_USD'})});
   };
 },t);
 await p.route('**/*',r=>{
   const req=r.request(),u=new URL(req.url()),f=u.pathname;
   if(u.origin!==host)return r.abort();
   routeLog.push([req.method(),f]);
   if(req.method()!=='GET'){unexpected.push(f);return r.abort();}
   if(f==='/pro')return r.fulfill({path:path.join(output,'charts-pro.html')});
   if(f==='/api/me')return r.fulfill({json:{account:{u:'owner',role:'owner',name:'Fixture author'}}});
   if(f==='/api/tester')return r.fulfill({json:{pine:[],strategies:[]}});
   if(f==='/md/bars')return r.fulfill({json:{src:'OANDA',inst:'NAS100_USD',bars}});
   if(f.startsWith('/assets/')&&fs.existsSync(output+f))return r.fulfill({path:output+f});
   return r.fulfill({status:204});
 });
 await p.goto(host+'/pro');
 await p.waitForFunction(()=>window.events.some(e=>e.url.includes('sym=nas100')));
 await p.locator('#cp-b-pine').click();
 await p.locator('#cp-sc-name').fill('Quote browser paper');
 await p.locator('#cp-sc-code').fill(code);
 await p.locator('.sc-top-actions [data-sc="save"]').click();
 await p.locator('#cp-sc-msg').filter({hasText:'Saved privately'}).waitFor();
 await p.locator('.sc-docked [data-sc="x"]').click();
 await p.locator('#cp-b-shot').click();await p.locator('[data-t=strat]').click();
 await p.getByRole('radio',{name:'My strategy',exact:true}).click();
 await p.getByRole('combobox',{name:'Which of your strategies to test'}).selectOption({label:'Quote browser paper'});
 await p.getByRole('button',{name:'Start quote simulation'}).click();
 await p.locator('[data-paper-quote-status]').filter({hasText:'Waiting for an observed'}).waitFor();
 await p.evaluate(([t])=>{fixtureQuote(1,t-4,900);fixtureQuote(2,t-2,100);fixtureQuote(3,t,10);fixtureQuote(4,t+1,12);fixtureQuote(5,t+2,13);fixtureQuote(6,t+3,14);},[t]);
 await p.locator('[data-paper-quote-result]').filter({hasText:'1 closed · Position 0'}).waitFor();
 await p.waitForFunction(()=>quoteProof.buy>0&&quoteProof.exit>0);
 await p.evaluate(t=>fixtureQuote(8,t+4,15),t);
 await p.locator('[data-paper-quote-status]').filter({hasText:'Paused: interrupted'}).waitFor();
 assert.ok(await p.getByRole('button',{name:'Start quote simulation'}).isEnabled());
 assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
 assert.ok(routeLog.some(([,p])=>p==='/assets/cp-pine-paper-worker.js'));
 console.log('Pine editor → strategy tester → existing quote stream → isolated worker → chart markers; 1 closed trade, gap paused, zero writes.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
