const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const cut=require('../api/_obscut');
assert.equal(cut.scope('obsidian/v3.json'),'desk');
assert.equal(cut.scope('obsidian/v3-private.json'),'owner');
assert.equal(cut.scope('obsidian/v2.json'),'desk');
assert.equal(cut.scope('obsidian/v2-private.json'),'owner');
assert.equal(cut.allowed({perms:{obsidian:false}}),false);
const limited=JSON.parse(cut.cut(JSON.stringify({v:2,records:[{id:'secret-rule',entry:5,log:[{}],marks:[{}]}]}),'test-key'));
assert.equal(limited.v,2);
assert.equal(limited.records[0].entry,5);
assert.ok(!limited.records[0].log&&!limited.records[0].marks&&!limited.records[0].id.includes('secret-rule'));
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
 const html=fs.readFileSync('out/market-structure.html','utf8');
 const block=html.match(/<section [^>]*id="v-obsidian"[\s\S]*?<\/section>/)[0].replace(' hidden>','>');
 for(const [width,role] of [[390,'owner'],[1280,'owner'],[390,'member']]){
  const p=await browser.newPage({viewport:{width,height:840},locale:"en-GB"});
  const replay=html.split('<div class="card mo-wide" id="mo-replay">')[1].split('<section class="card mo-wide mo-guide"')[0];
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.setContent('<html data-role="'+role+'" data-view="obsidian"><head>'+Array.from(html.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g),m=>m[0]).join('')+'</head><body>'+block+'<section id="v-mosha" hidden><div class="card mo-wide" id="mo-replay">'+replay+'</section></body></html>');
  p.setDefaultTimeout(4500);
  await p.evaluate(({role})=>{
    const t=Date.UTC(2026,11,15,12)/1000;
    const r={market:'xau',side:1,t,entry:2000,stop:1999,r0:1,target:2002,exit:2002,status:'tp',R:2,endT:t+900,src:'replay',marks:[],log:[{t,text:'Test fill'}]};
    const aged = Date.UTC(2021,0,14,23,55)/1000;
    const records=[{...r,id:'v2-only',label:'V2',kind:'g1'},
      ...Array.from({length:35},(_,i)=>({...r,id:'recent-'+i,t:t-86400-(i+1)*900,R:0,endT:t-86400-i*900,kind:'g1'})),
      {...r,id:'older-cross',t:aged,endT:aged+900,R:3,kind:'g1',label:'V2'},
      {...r,id:'older-other',market:'nas100',t:aged-86400,endT:aged-86400+60,R:-1,kind:'g1',label:'V2'}];
    const visible=role==='member'?records.map(({log,marks,...row})=>row):records;
    window.msData={json:async f=>f==='obsidian/v3.json'?{v:3,trades:role==='member',records:[{...visible[0],id:'v3-only',label:'V3',R:1}]}:f==='obsidian/v2.json'?{v:2,trades:role==='member',records:visible}:{records:[{...r,id:'original',kind:'g1',label:'Original'}]}};
    window.fetch=async (url, opts={})=>{
      if(opts.method && opts.method!=='GET') throw new Error('Unexpected non-read call');
      const q=new URL(url,'https://fixture.invalid').searchParams;
      const from=Number(q.get('from'));
      const first=from>0?from:t-80*900;
      const to=Number(q.get('to'));
      const step=to>first?Math.max(300,Math.round((to-first)/100)):900;
      return {ok:true,json:async()=>({bars:Array.from({length:100},(_,i)=>({time:first+i*step,open:2000,high:2003,low:1999,close:2002}))})};
    };
  },{role});
  for(const name of ['lightweight-charts-4.1.3','mosha-sop','mosha-replay','desk-trades','desk-live'])await p.addScriptTag({path:'out/assets/'+name+'.js'});
  const desk=p.locator('#v-obsidian2');
  await p.locator('#ov-original').press('ArrowRight');
  assert.equal(await p.locator('#ov-desk').isVisible(),false);
  const history=desk.locator('details[data-hist]');
  const originalHistory=p.locator('#ov-desk details[data-hist]');
  const day=desk.getByRole('group',{name:'Paper trade history scope'});
  await history.locator('summary').waitFor({state:'visible'});
  assert.equal(await history.count(),1);
  assert.equal(await history.evaluate(x=>x.open),false);
  assert.equal(await originalHistory.evaluate(x=>x.open),false);
  assert.equal(await history.locator('tbody tr').count(),30);
  assert.equal(await history.locator('[data-dk-chart="older-cross"]').count(),0);
  // A native details toggle is delivered asynchronously. Change the month
  // in the same event-loop turn so the regression cannot pass by timing.
  await desk.evaluate(el=>{
    el.querySelector('details[data-hist] summary').click();
    const month=el.querySelector('[data-ov-month]');
    month.value='2021-01'; month.dispatchEvent(new Event('change',{bubbles:true}));
  });
  assert.equal(await desk.getByLabel('Jump to month').evaluate(x=>document.activeElement===x),true);
  assert.equal(await history.evaluate(x=>x.open),true);
  await history.locator('summary').click();
  assert.equal(await history.evaluate(x=>x.open),false);
  const old=desk.locator('[data-cal-day="2021-01-15"]');
  await old.click();
  assert.equal(await history.evaluate(x=>x.open),true);
  assert.match(await history.locator('summary').innerText(),/1 trade,/);
  assert.equal(await old.getAttribute('aria-pressed'),'true');
  assert.equal(await old.evaluate(x=>document.activeElement===x),true);
  assert.equal(await history.locator('tbody tr').count(),1);
  assert.match(await day.innerText(),/Closed on 2021-01-15 UTC · 1 trade · \+3\.00R/);
  assert.equal(await history.locator('[data-dk-chart="older-other"]').count(),0);
  if(role==='owner'){
    await history.locator('[data-dk-log="older-cross"]').click();
    assert.match(await history.locator('.mo-sop-log').innerText(),/Test fill/);
  } else {
    assert.equal(await history.locator('[data-dk-log]').count(),0);
  }
  await history.locator('[data-dk-chart="older-cross"]').click();
  await desk.locator('#mo-rp-dlg[open]').waitFor();
  await p.waitForFunction(()=>Number(document.querySelector('#mo-rp-slider').max)>0);
  await p.locator('[data-rpd="before"]').click();
  await p.locator('#mo-rp-start').click();
  await p.locator('#mo-rp-fwd').click();
  await p.locator('[data-rpd="after"]').click();
  await p.locator('[data-rpd="close"]').click();
  assert.equal(await p.evaluate(()=>window.msMoshaReplayDialog({},document.querySelector('#v-mosha'))),false);
  await desk.locator('[data-dk-costs]').click();
  assert.equal(await history.evaluate(x=>x.open),true);
  assert.match(await day.innerText(),/\+2\.80R after costs/);
  await desk.locator('[data-dk-mk="nas100"]').click();
  assert.match(await day.innerText(),/Closed on 2021-01-15 UTC · 0 trades/);
  assert.match(await history.innerText(),/No trade closed on this UTC date/);
  await desk.locator('[data-dk-mk="all"]').click();
  assert.equal(await history.locator('[data-dk-chart="older-cross"]').count(),1);
  await day.getByRole('button',{name:'Clear date'}).click();
  assert.match(await day.innerText(),/All dates/);
  assert.equal(await old.getAttribute('aria-pressed'),'false');
  assert.equal(await history.locator('tbody tr').count(),30);
  assert.equal(await old.evaluate(x=>document.activeElement===x),true);
  await desk.getByLabel('Jump to month').selectOption('2026-12');
  await desk.locator('[data-cal-day="2026-12-15"]').click();
  assert.equal(await history.locator('[data-dk-chart="v2-only"]').count(),1);
  await desk.locator('[data-dl-focus="v2-only"]').first().waitFor();
  assert.equal(await desk.locator('[data-dl-focus="original"]').count(),0);
  await p.locator('#ov-research').press('End');
  const v3=p.locator('#v-obsidian3');
  await v3.locator('[data-dl-focus="v3-only"]').first().waitFor();
  assert.equal(await desk.isVisible(),false);
  await v3.locator('[data-cal-day="2026-12-15"]').click();
  const ledger=v3.locator('details[data-hist]');
  assert.match(await v3.getByRole('group',{name:'Paper trade history scope'}).innerText(),/1 trade · \+0\.80R after costs/);
  assert.equal(await ledger.locator('[data-dk-chart="v2-only"]').count(),0);
  assert.equal(await ledger.locator('[data-dk-log]').count(),role==='owner'?1:0);
  await ledger.locator('[data-dk-chart="v3-only"]').click();
  await v3.locator('#mo-rp-dlg[open]').waitFor();
  await p.waitForFunction(()=>Number(document.querySelector('#mo-rp-slider').max)>0);
  await p.locator('[data-rpd="close"]').click();
  await p.locator('#ov-v3').press('ArrowLeft');
  assert.equal(await desk.locator('[data-cal-day="2026-12-15"]').getAttribute('aria-pressed'),'true');
  assert.equal(await history.locator('[data-dk-chart="v2-only"]').count(),1);
  await p.locator('#ov-original').click();
  assert.equal(await p.locator('#ov-desk [data-dk-log="original"]').count(),1);
  assert.equal(await p.locator('#ov-desk [data-dk-log="v2-only"]').count(),0);
  assert.equal(await p.locator('#ov-desk').isVisible(),true);
  assert.equal(await originalHistory.evaluate(x=>x.open),false);
  await p.evaluate(()=>document.documentElement.dataset.deny='obsidian');
  assert.equal(await p.locator('#ov-tabs').isVisible(),false);
  assert.deepEqual(errors,[]);
  console.log('Obsidian V2 built paper review passed:', role, width);
  await p.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
