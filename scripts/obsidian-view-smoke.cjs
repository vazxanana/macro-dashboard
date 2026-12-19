const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const cut=require('../api/_obscut');
assert.equal(cut.scope('obsidian/v2.json'),'desk');
assert.equal(cut.scope('obsidian/v2-private.json'),'owner');
assert.equal(cut.allowed({perms:{obsidian:false}}),false);
const limited=JSON.parse(cut.cut(JSON.stringify({v:2,records:[{id:'secret-rule',entry:5,log:[{}],marks:[{}]}]}),'test-key'));
assert.equal(limited.v,2);
assert.equal(limited.records[0].entry,5);
assert.ok(!limited.records[0].log&&!limited.records[0].marks&&!limited.records[0].id.includes('secret-rule'));
(async()=>{
 const browser=await chromium.launch();
 try{
 const html=fs.readFileSync('market-structure.html','utf8');
 const block=html.match(/<section [^>]*id="v-obsidian"[\s\S]*?<\/section>/)[0].replace(' hidden>','>');
 for(const width of [390,1280]){
  const p=await browser.newPage({viewport:{width,height:840}});
  const replay=html.split('<div class="card mo-wide" id="mo-replay">')[1].split('<section class="card mo-wide mo-guide"')[0];
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.setContent('<html data-role="owner" data-view="obsidian"><head>'+Array.from(html.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g),m=>m[0]).join('')+'</head><body>'+block+'<section id="v-mosha" hidden><div class="card mo-wide" id="mo-replay">'+replay+'</section></body></html>');
  p.setDefaultTimeout(4500);
  await p.evaluate(()=>{
    const t=Date.UTC(2026,11,15,12)/1000;
    const r={market:'xau',side:1,t,entry:2000,stop:1999,r0:1,target:2002,exit:2002,status:'tp',R:2,endT:t+900,src:'replay',marks:[],log:[{t,text:'Test fill'}]};
    window.msData={json:async f=>f==='obsidian/v2.json'?{v:2,records:[{...r,id:'v2-only',label:'V2',kind:'g1'},{...r,id:'older',t:t-32*86400,endT:t-32*86400+900,kind:'g1',label:'V2'}]}:{records:[{...r,id:'original',kind:'g1',label:'Original'}]}};
    window.fetch=async()=>({ok:true,json:async()=>({bars:Array.from({length:100},(_,i)=>({time:t+(i-80)*900,open:2000,high:2003,low:1999,close:2002}))})});
  });
  for(const name of ['lightweight-charts-4.1.3','mosha-sop','mosha-replay','desk-trades','desk-live'])await p.addScriptTag({path:'assets/'+name+'.js'});
  const desk=p.locator('#v-obsidian2');
  await p.locator('#ov-original').press('ArrowRight');
  assert.equal(await p.locator('#ov-desk').isVisible(),false);
  await desk.locator('[data-cal-day]').first().click();
  await desk.locator('[data-cal-m]:enabled').first().click();
  await desk.locator('[data-cal-m]:enabled').first().click();
  await desk.locator('details[data-hist] summary').click();
  await desk.locator('[data-dk-log="v2-only"]').click();
  assert.match(await desk.locator('.mo-sop-log').innerText(),/Test fill/);
  await desk.locator('table [data-dk-chart="v2-only"]').click();
  await desk.locator('#mo-rp-dlg[open]').waitFor();
  await p.waitForFunction(()=>Number(document.querySelector('#mo-rp-slider').max)>0);
  await p.locator('[data-rpd="before"]').click();
  await p.locator('#mo-rp-start').click();
  await p.locator('#mo-rp-fwd').click();
  await p.locator('[data-rpd="after"]').click();
  await p.locator('[data-rpd="close"]').click();
  assert.equal(await p.evaluate(()=>window.msMoshaReplayDialog({},document.querySelector('#v-mosha'))),false);
  await desk.locator('[data-dl-focus="v2-only"]').first().waitFor();
  assert.equal(await desk.locator('[data-dl-focus="original"]').count(),0);
  await desk.locator('[data-dk-costs]').click();
  assert.match(await desk.locator('.mo-sop-tiles').innerText(),/3\.60R/);
  await p.locator('#ov-original').click();
  assert.equal(await p.locator('#ov-desk [data-dk-log="original"]').count(),1);
  assert.equal(await p.locator('#ov-desk [data-dk-log="v2-only"]').count(),0);
  assert.equal(await p.locator('#ov-desk').isVisible(),true);
  await p.evaluate(()=>document.documentElement.dataset.deny='obsidian');
  assert.equal(await p.locator('#ov-tabs').isVisible(),false);
  assert.deepEqual(errors,[]);
  console.log('Obsidian V2 passed',width);
  await p.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
