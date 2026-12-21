'use strict';
// Built entry point, synthetic private account/documents. No network outside fixture.
const fs=require('node:fs'), assert=require('node:assert/strict');
const {chromium}=require('playwright');
const html=fs.readFileSync('out/charts-pro.html','utf8'),origin='https://saturn-popup.fixture.invalid';
const filename='2026-12-19_'+'astonishingly-long-candle-research-appendix_'.repeat(3)+'final.pdf';
const files=Array.from({length:18},(_,i)=>({id:'f-'+i,name:i===0?filename:'Workspace research '+i+'.pdf',size:317440,type:'application/pdf',indexed:true}));
const chats=Array.from({length:20},(_,i)=>({id:'c-'+i,title:'Saved research '+i,count:1}));
const bars=Array.from({length:320},(_,i)=>{const close=100+Math.sin(i/8);return {time:1700006400+i*3600,open:close,high:close+.1,low:close-.1,close,volume:20};});
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined});
 try{
 for(const [width,height,theme] of [[1440,900,'dark'],[1280,650,'light'],[390,710,'dark'],[390,500,'light']].filter(([,h])=>!process.env.COMPANION_VIEWPORT||h===Number(process.env.COMPANION_VIEWPORT))){
  const p=await browser.newPage({viewport:{width,height},hasTouch:width<500,serviceWorkers:'block',reducedMotion:'reduce'});p.setDefaultTimeout(8500);
  const errors=[],actions=[];let planAttempts=0,revision=1;
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(theme=>{
   const state={n:1,sync:false,theme,cells:[{k:'xau',tf:'1h'}]};
   localStorage.setItem('cp-state',JSON.stringify(state));
  },theme);
  await p.route('**/*',async r=>{
   const url=new URL(r.request().url()),path=url.pathname;
   if(url.origin!==origin)return r.abort();
   if(path==='/pro')return r.fulfill({body:html,contentType:'text/html',headers:{'Content-Security-Policy':scriptPolicy('charts-pro.html',html)}});
   if(path==='/api/me')return r.fulfill({json:{account:{u:'owner',name:'Owner',role:'owner'}}});
   if(path==='/api/tester'){
    const body=JSON.parse(r.request().postData()||'{}');if(body.action)actions.push(body);
    if(body.action==='companionList')return r.fulfill({json:{files,chats}});
    if(body.action==='companionChatRead')return r.fulfill({json:{chat:{id:body.id,revision:1,title:'Saved research 0',messages:[{role:'assistant',text:'Previously saved fixture reply.'}]}}});
    if(body.action==='companionChatAppend')return r.fulfill({json:{chat:{id:body.id,revision:++revision,title:'Saved research 0',messages:body.messages}}});
    if(body.action==='hyperionPlan'){
     if(++planAttempts===1)return r.fulfill({status:503,json:{error:'Planner temporarily unavailable.'}});
     return r.fulfill({json:{reply:'Fixture resumed successfully.',actions:[]}});
    }
    if(body.action==='companionMemoryRead')return r.fulfill({json:{memory:{revision:1,runs:[],goal:'',focus:'balanced'}}});
    if(body.action==='companionEvidence')return r.fulfill({json:{references:[{file:filename,excerpt:'Fixture research excerpt with no hosted AI.',offset:0}]}});
    return r.fulfill({json:{strategies:[],pine:[]}});
   }
   if(path==='/md/bars')return r.fulfill({json:{bars}});
   if(path.startsWith('/md/')||path.startsWith('/api/'))return r.fulfill({json:{}});
   if(/^\/(assets|fonts)\/[\w./-]+$/.test(path)&&fs.existsSync('out'+path))return r.fulfill({path:'out'+path});
   return r.fulfill({status:204});
  });
  await p.goto(origin+'/pro');
  await p.waitForFunction(theme=>document.documentElement.dataset.theme===theme,theme);
  const pet=p.getByRole('button',{name:'Open Saturn assistant'});
  assert.equal((await pet.boundingBox()).width,width<641?127.75:171.5);
  assert.equal(await pet.locator('.ac-disk').count(),1,'original tilted rings remain');
  assert.equal(await pet.locator('.ac-swirl,.ac-eddies').count(),0,'closed Saturn has no vortex');
  await pet.click();
  assert.equal((await p.getByRole('button',{name:'Minimise Saturn assistant'}).boundingBox()).width,44);
  const panel=p.locator('#ac-console'), input=panel.getByRole('textbox',{name:'Ask Saturn'}), form=panel.locator('#ac-chat-view > form'), log=panel.getByRole('log');
  const tab=name=>panel.getByRole('button',{name,exact:true});
  await input.waitFor();
  const initial=await form.boundingBox();
  if(process.env.DEBUG_COMPACT_CHAT){
   console.log(await panel.evaluate(el=>[el,...el.querySelectorAll('header,.ac-vault,.ac-vault-title,.ac-vault-status,.ac-context-bar,.ac-chat-feedback,.ac-transcript-wrap,form.ac-redesign-composer,.ac-composer-main,.ac-composer-footer, .ac-redesign-welcome')].map(e=>[e.id||e.className,Math.round(e.getBoundingClientRect().height),Math.round(e.getBoundingClientRect().y),getComputedStyle(e).display])));
   await p.screenshot({path:process.env.DEBUG_COMPACT_CHAT});
  }
  assert.ok(await log.evaluate(el=>el.parentElement.clientHeight>=120),'welcome or transcript has usable space');
  assert.equal(await panel.getByRole('button',{name:'Copy latest reply'}).isVisible(),false,'utility out of the composer');
  assert.equal(await tab('Chat').getAttribute('aria-pressed'),'true');
  const compactTools=panel.getByText('Tools & settings',{exact:true});
  const voice=panel.getByText('Voice',{exact:true}), research=panel.getByText('Research & memory',{exact:true});
  assert.equal(await voice.isVisible(),false);assert.equal(await research.isVisible(),false);
  await compactTools.click();
  assert.equal(await voice.isVisible(),true);assert.equal(await research.isVisible(),true);
  assert.equal(await tab('Ideas on').isVisible(),true);
  await voice.click();
  assert.equal(await panel.getByLabel('On-device English voice').isVisible(),true);
  await voice.click();
  if(height>500)await compactTools.click();
  const shortcutToggle=panel.getByRole('button',{name:'Shortcuts',exact:true});
  await shortcutToggle.click();
  for(let i=0;i<9;i++){await panel.locator('#ac-workspace-shortcuts').getByRole('button',{name:'Chart layout',exact:true}).click();await p.waitForFunction(n=>document.querySelectorAll('#ac-console .ac-message[data-role=assistant]').length===n,i+1);}
  await shortcutToggle.click();
  if(height<=500)await compactTools.click();
  assert.ok(await log.evaluate(el=>el.clientHeight>=120&&el.scrollHeight>el.clientHeight),'transcript scrolls independently');
  const after=await form.boundingBox();assert.ok(Math.abs(initial.y-after.y)<6,'composer stays pinned when transcript grows');
  await input.fill('Unsent draft stays here');
  await compactTools.click();await research.click();
  await panel.getByText('Set a goal or save a completed run.',{exact:true}).waitFor();
  await tab('Library').click();
  assert.equal(await panel.locator('.ac-research').getAttribute('open'),null,'Account research closes outside Chat and stops its local microphone session');
  assert.equal(actions.filter(a=>a.action==='companionMemoryRead').length,1);
  assert.equal(await input.isVisible(),false);
  assert.equal(await voice.isVisible(),false);assert.equal(await research.isVisible(),false);
  assert.equal(await log.isVisible(),false);
  // aria-label on a generic drawer need not expose a region role in all browsers.
  const filesView=panel.locator('.ac-vault-drawer:not([hidden])');
  await panel.locator('.ac-file-identity strong').first().waitFor();
  assert.equal(await tab('Library').getAttribute('aria-pressed'),'true');
  const line=await panel.locator('.ac-file-identity strong').first().evaluate(el=>({title:el.title,ws:getComputedStyle(el).whiteSpace,overflow:el.scrollWidth>el.clientWidth}));
  assert.deepEqual(line,{title:filename,ws:'nowrap',overflow:true});
  assert.equal(await filesView.evaluate(el=>el.scrollHeight>el.clientHeight&&el.scrollWidth<=el.clientWidth+1),true);
  assert.equal(await panel.getByRole('button',{name:'Add searchable notes'}).first().isVisible(),false);
  await panel.getByLabel('File actions for '+filename,{exact:true}).click();
  assert.equal(await panel.getByRole('button',{name:'Add searchable notes'}).first().isVisible(),true);
  await panel.getByText('Search document text',{exact:true}).click();
  await panel.getByRole('combobox',{name:'Document to review'}).selectOption('f-0');
  await panel.getByRole('button',{name:'Review indexed text'}).click();
  await panel.getByText('Fixture research excerpt with no hosted AI.').waitFor();
  assert.equal(await input.isVisible(),false);
  if(process.env.SATURN_SCREENSHOTS)await p.screenshot({path:process.env.SATURN_SCREENSHOTS+'-'+width+'-library.png'});
  await panel.getByRole('searchbox',{name:'Search private workspace'}).focus();
  await p.keyboard.press('Escape');
  await input.waitFor();
  assert.equal(await input.inputValue(),'Unsent draft stays here');
  assert.equal(await panel.getByText(/Opening excerpt only/).isVisible(),false,'Library status does not leak into Chat');
  await tab('Chats').click();
  assert.equal(await panel.getByText(/Opening excerpt only/).isVisible(),false,'Library status does not leak into Chats');
  assert.equal(await input.isVisible(),false);
  assert.equal(await panel.getByRole('button',{name:'+ New chat',exact:true}).count(),1);
  await panel.getByRole('button',{name:'Saved research 0',exact:true}).click();
  await panel.getByText('Previously saved fixture reply.').waitFor();
  assert.equal(await tab('Chat').getAttribute('aria-pressed'),'true');
  assert.equal(await input.evaluate(el=>el===document.activeElement),true);
  assert.equal(await input.inputValue(),'Unsent draft stays here');
  assert.match(await panel.locator('.ac-chat-feedback .ac-status').textContent(),/Unsent text was kept/);
  if(process.env.SATURN_SCREENSHOTS)await p.screenshot({path:process.env.SATURN_SCREENSHOTS+'-'+width+'-chat.png'});
  const box=await panel.boundingBox();assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=width&&box.y+box.height<=height);
  assert.deepEqual(errors,[]);
  assert.equal(actions.filter(a=>a.action==='companionEvidence').length,1);
  assert.equal(actions.some(a=>/hyperionPlan|aiCode|companionChatNew|companionChatAppend/.test(a.action)),false);
  await input.fill('Try a contextual analysis of this workflow');
  await tab('Send ↑').click();
  await panel.getByText(/Request failed: Planner temporarily unavailable/).waitFor();
  assert.equal(planAttempts,1);
  await tab('Restore prompt').click();
  assert.equal(await input.inputValue(),'Try a contextual analysis of this workflow');
  assert.equal(planAttempts,1,'restoring is not a paid retry');
  const savedReply=p.waitForRequest(r=>r.method()==='POST'&&r.url().endsWith('/api/tester')&&r.postDataJSON()?.messages?.some(m=>m.text==='Fixture resumed successfully.'));
  await tab('Send ↑').click();
  await panel.getByText('Fixture resumed successfully.').waitFor();
  await savedReply;
  await p.waitForFunction(()=>document.querySelector('#ac-console button[type=submit]:not([disabled])'));
  assert.equal(planAttempts,2,'exactly one explicit manual retry');
  const writes=actions.filter(a=>a.action==='companionChatAppend').flatMap(a=>a.messages);
  assert.equal(writes.filter(m=>m.role==='user'&&m.text==='Try a contextual analysis of this workflow').length,1,'unchanged retry never duplicates saved user turn');
  assert.equal(writes.some(m=>/Planner temporarily/.test(m.text)),false,'transient failure not saved as an answer');
  assert.equal(await panel.locator('.ac-message[data-role=user]').getByText('Try a contextual analysis of this workflow',{exact:true}).count(),1);
  if(width===1280){
   await p.setViewportSize({width,height:525});
   await p.waitForFunction(()=>document.querySelector('#ac-console .ac-redesign-composer .ac-shortcuts[hidden]'));
   const readHeight=await log.evaluate(el=>el.clientHeight);assert.ok(readHeight>=120,'short desktop retains transcript: '+readHeight+'px');
   const small=await panel.boundingBox();assert.ok(small.y>=0&&small.y+small.height<=525,'short desktop panel stays within viewport');
   await tab('Library').click();assert.equal(await input.isVisible(),false);
   assert.ok(await filesView.evaluate(el=>el.clientHeight>=160&&el.scrollHeight>el.clientHeight));
   await tab('Chat').click();await input.waitFor();const returned=await log.evaluate(el=>el.clientHeight);assert.ok(returned>=120,'short-window Chat after Library: '+returned+'px');
   if(process.env.SATURN_SCREENSHOTS)await p.screenshot({path:process.env.SATURN_SCREENSHOTS+'-1280x525-light-chat.png'});
  }
  await panel.getByRole('button',{name:'Minimise',exact:true}).click();
  assert.equal(await panel.isHidden(),true);
  assert.equal(await pet.evaluate(el=>el===document.activeElement),true);
  assert.equal((await pet.boundingBox()).width,width<641?127.75:171.5);
  console.log('PASS built Charts Pro / Saturn '+width+'px '+theme+': exclusive views, fixed composer, compact filenames, private search, history, focus, manual retry without duplicate writes.');
  await p.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
