'use strict';
// Exercise the published pages against the actual in-app API with isolated fixtures.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const {handle}=require('../../api/notify.js');
const host='https://private-review.fixture.invalid';
const accounts=Object.freeze({
 owner:{u:'owner',role:'owner',name:'Desk'},
 'reviewer-a':{u:'reviewer-a',role:'reviewer',name:'Reviewer A'},
 'reviewer-b':{u:'reviewer-b',role:'reviewer',name:'Reviewer B'}
});
const users={'reviewer-a':{hash:'a'.repeat(64)},'reviewer-b':{hash:'b'.repeat(64)}};
const sent=[],errors=[];
let items=[];
const store={get:async()=>items,put:async v=>{items=v;}};
const sources=Object.fromEntries(['tester.html','market-structure.html'].map(p=>[p,fs.readFileSync('out/'+p,'utf8')]));
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const bin=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
 const browser=await chromium.launch(bin?{executablePath:bin}:{});
 try{
  async function account(u,start){
   const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'});
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(11000);
   await page.route('**/*',async r=>{
    const url=new URL(r.request().url()), {origin,pathname}=url, method=r.request().method();
    if(origin!==host)return r.abort();
    const acct=accounts[u]||null;
    const source=pathname==='/tester'?'tester.html':pathname==='/market-structure.html'?'market-structure.html':null;
    if(source)return r.fulfill({body:sources[source],headers:{'Content-Security-Policy':scriptPolicy(source,sources[source])},contentType:'text/html'});
    if(pathname==='/api/me')return r.fulfill({json:{account:acct}});
    if(pathname==='/api/notify'){
     const body=r.request().postDataJSON();if(method==='POST')sent.push(body);
     let status=200,json;const res={setHeader(){},status(s){status=s;return this;},json(v){json=v;}};
     await handle({method,body,url:pathname+url.search,query:Object.fromEntries(url.searchParams)},res,{env:{},store,who:async()=>acct,users,sameOrigin:()=>true});
     return r.fulfill({status,json});
    }
    if(pathname==='/md/bars')return r.fulfill({json:{bars:Array.from({length:200},(_,i)=>({time:1609459200+i*3600,open:100+i*.1,high:101+i*.1,low:99+i*.1,close:100+i*.1}))}});
    if(/^\/assets\/(?:pages\/)?[\w.-]+$/.test(pathname)&&fs.existsSync('out'+pathname))return r.fulfill({path:'out'+pathname});
    if(pathname.startsWith('/api/'))return r.fulfill({json:{strategies:[],chats:[],files:[]}});
    return r.fulfill({status:204});
   });
   await page.goto(host+start);
   return page;
  }
  const owner=await account('owner','/tester'), q=s=>owner.locator(s);
  assert.equal(await owner.locator('#privateReviewPreview,#privateReviewFrame').count(),0, 'unopened reviews create no sandboxed browsing contexts');
  await q('#tab-tools').click();await q('#toolsGrid [data-open="pineLab"]').click();
  await q('#pineSource').fill('//@version=6\nstrategy("source-must-stay-local", initial_capital=27183)\nif bar_index==2\n    strategy.entry("E",strategy.long,qty=1)\nif bar_index==5\n    strategy.close("E")');
  await q('#pineRun').click();await q('#pineInfo').filter({hasText:'1 closed execution'}).waitFor().catch(async e=>{console.error(await q('#pineInfo').textContent(),await q('#out').textContent(),errors);throw e;});
  await q('#tab-test').click();await q('.run-workflow').getByRole('button',{name:'Results',exact:true}).click();
  await q('#sendPrivateReview').click();
  const writer=q('#privateReviewSend');
  await writer.getByText('1 closed simulated trade ready to preview. Nothing has been sent.').waitFor();
  const pv=owner.frameLocator('#privateReviewPreview');
  await pv.getByRole('img').first().waitFor();
  assert.equal(await q('#privateReviewPreview').getAttribute('sandbox'),'');
  assert.equal(sent.length,0);
  await writer.getByLabel('Member username').fill('reviewer-a');
  await writer.getByLabel('Notification title').fill('Fixture chart ready');
  await writer.getByRole('button',{name:'Send private review',exact:true}).click();
  await writer.getByText('Private review sent to reviewer-a. No email or broadcast was sent.').waitFor();
  assert.equal(sent.length,1);assert.equal(sent[0].recipient,'reviewer-a');
  assert.deepEqual(Object.keys(sent[0].replay).sort(),['candles','fills','market','timeframe']);
  assert.doesNotMatch(JSON.stringify(sent[0]),/source-must-stay-local|27183|initial_capital|balance|email/);
  const a=await account('reviewer-a','/market-structure.html#home');
  const alert=a.getByRole('alertdialog',{name:'Notification from the desk'});
  await alert.getByText('Fixture chart ready').waitFor();
  const reviewLink=alert.getByRole('link',{name:'Review the trade chart'});
  const href=await reviewLink.getAttribute('href');
  assert.match(href,/^\/tester\?replay=[\w-]+$/);
  await reviewLink.click();
  const view=a.locator('#privateReviewView');
  await view.getByText(/1 closed simulated trade/).waitFor();
  await a.frameLocator('#privateReviewFrame').getByRole('img').first().waitFor();
  assert.equal(await a.locator('#app').isVisible(),false,'shared chart never grants access to the full tester');
  await view.getByRole('button',{name:'Close',exact:true}).click();
  await view.waitFor({state:'hidden'});
  assert.equal(await a.locator('#privateReviewFrame').count(),0);
  const b=await account('reviewer-b',href);
  await b.getByText('This private chart is unavailable for this account, or it has expired.').waitFor();
  assert.equal(await b.locator('#privateReviewFrame').count(),0);
  const guest=await account('guest',href);
  await guest.getByText('This chart is unavailable. Sign in with the account it was sent to and reopen the notification.').waitFor();
  const admin=await account('owner','/market-structure.html#profile');
  // The account tab may render before the signed-in notice refresh exposes its card.
  // Wait for that real UI state, not for a sleep or a forced click.
  await admin.waitForFunction(()=>{
    const notifications=document.querySelector('#ms-pf-nt');
    return window.MS_WHO==='owner'&&!!notifications&&!notifications.hidden;
  });
  await admin.locator('#ms-pf-tab-adm').click();
  await admin.getByText('Manage private chart reviews',{exact:true}).click();
  await admin.locator('#ms-review-sent-list').getByText('Fixture chart ready').waitFor();
  await admin.getByRole('button',{name:'Revoke review for reviewer-a'}).click();
  await admin.getByRole('button',{name:'Revoke',exact:true}).click();
  await admin.getByText('No active private chart reviews.').waitFor();
  await a.goto(host+href);
  await a.getByText('This private chart is unavailable for this account, or it has expired.').waitFor();
  assert.deepEqual(errors,[]);
  console.log('Private review: real Astraea simulated run → owner preview → one member alert → sandboxed chart → denied to other account and signed-out visitor.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
