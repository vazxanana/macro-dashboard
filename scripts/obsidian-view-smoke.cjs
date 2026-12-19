const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch();
 try{
 const html=fs.readFileSync('market-structure.html','utf8');
 const block=html.match(/<section [^>]*id="v-obsidian"[\s\S]*?<\/section>/)[0].replace(' hidden>','>');
 for(const width of [390,1280]){
  const p=await browser.newPage({viewport:{width,height:840}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.setContent('<html data-role="owner" data-view="obsidian"><head>'+Array.from(html.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g),m=>m[0]).join('')+'</head><body>'+block+'</body></html>');
  await p.evaluate(()=>{window.MS_MOSHA_SOP={};window.msData={json:async()=>({records:[]})};});
  await p.addScriptTag({path:'assets/desk-trades.js'});
  await p.evaluate(()=>window.renderEdgeDesk('obsidian'));
  assert.equal(await p.locator('#ov-tabs').count(),1);
  assert.equal(await p.locator('#ov-paper').isVisible(),false);
  await p.locator('#ov-original').press('ArrowRight',{timeout:3000});
  assert.equal(await p.locator('#ov-desk').isVisible(),false);
  assert.equal(await p.locator('#ov-paper').isVisible(),true);
  const net=()=>p.locator('#ov-report b').first().textContent();
  assert.equal(await net(),'+207.30R');
  assert.equal(await p.locator('#ov-paper tbody tr').count(),6);
  assert.ok(await p.locator('#ov-paper').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await p.locator('#ov-stress').check({timeout:3000});
  assert.equal(await net(),'+37.51R');
  await p.locator('#ov-cap').uncheck({timeout:3000});
  assert.equal(await net(),'-4.54R');
  await p.locator('#ov-stress').uncheck({timeout:3000});
  assert.equal(await net(),'+277.97R');
  await p.locator('#ov-original').click({timeout:3000});
  assert.equal(await p.locator('#ov-desk').isVisible(),true);
  await p.evaluate(()=>document.documentElement.dataset.deny='obsidian');
  assert.equal(await p.locator('#ov-tabs').isVisible(),false);
  assert.deepEqual(errors,[]);
  console.log('Obsidian V2 passed',width);
  await p.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
