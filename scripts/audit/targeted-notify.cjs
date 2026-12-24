'use strict';
// Built desk through its actual notify handler with isolated fixture accounts and store.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const {handle}=require('../../api/notify.js');
const host='https://notice.fixture.invalid';
const users={'reviewer-a':{hash:'a'.repeat(64)},'reviewer-b':{hash:'b'.repeat(64)}};
const sent=[],errors=[];
let items=[];
const store={get:async()=>items,put:async v=>{items=v;}};
const html=fs.readFileSync('out/market-structure.html','utf8');
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const bin=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
 const browser=await chromium.launch(bin?{executablePath:bin}:{});
 try{
  async function account(u,hash){
   const page=await browser.newPage({viewport:{width:1440,height:960},serviceWorkers:'block',reducedMotion:'reduce'});
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(9000);
   await page.route('**/*',async r=>{
    const {origin,pathname}=new URL(r.request().url()), method=r.request().method();
    if(origin!==host)return r.abort();
    const acct={u,role:u==='owner'?'owner':'reviewer',name:u};
    if(pathname==='/market-structure.html')return r.fulfill({body:html,headers:{'Content-Security-Policy':scriptPolicy('market-structure.html',html)},contentType:'text/html'});
    if(pathname==='/api/me')return r.fulfill({json:{account:acct}});
    if(pathname==='/api/notify'){
     const body=r.request().postDataJSON();if(method==='POST')sent.push(body);
     let status=200,json;const res={setHeader(){},status(s){status=s;return this;},json(v){json=v;}};
     await handle({method,body},res,{env:{},store,who:async()=>acct,users,sameOrigin:()=>true});
     return r.fulfill({status,json});
    }
    if(/^\/assets\/(?:pages\/)?[\w.-]+$/.test(pathname)&&fs.existsSync('out'+pathname))return r.fulfill({path:'out'+pathname});
    if(pathname.startsWith('/api/'))return r.fulfill({json:{}});
    return r.fulfill({status:204});
   });
   const first=page.waitForResponse(r=>r.url()===host+'/api/notify');
   await page.goto(host+'/market-structure.html'+hash);
   await first;
   return page;
  }
  const owner=await account('owner','#profile');
  await owner.locator('#ms-pf-tab-adm').click();
  await owner.locator('#ms-nt-scope').selectOption('one');
  await owner.locator('#ms-nt-recipient').fill('reviewer-a');
  await owner.locator('#ms-nt-title').fill('Fixture review ready');
  await owner.locator('#ms-nt-body').fill('Private synthetic test only.');
  assert.equal(await owner.locator('#ms-nt-email').isDisabled(),true);
  await owner.getByRole('button',{name:'Send to one member',exact:true}).click();
  await owner.getByText('Sent to one member in-app.').waitFor();
  assert.deepEqual(sent,[{title:'Fixture review ready',body:'Private synthetic test only.',recipient:'reviewer-a'}]);
  const viewer=await account('reviewer-a','#home');
  const alert=viewer.getByRole('alertdialog',{name:'Notification from the desk'});
  await alert.getByText('Fixture review ready').waitFor();
  await alert.getByRole('button',{name:/got it|dismiss/i}).first().click();
  await alert.waitFor({state:'hidden'});
  const other=await account('reviewer-b','#home');
  assert.equal(await other.getByText('Fixture review ready',{exact:true}).count(),0);
  assert.equal(await owner.getByText('Fixture review ready',{exact:true}).count(),0);
  assert.deepEqual(errors,[]);
  console.log('Desktop: exact recipient receives and dismisses private alert; no leak to other member or sender.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
