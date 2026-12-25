// Run from repo root with Playwright and Chrome. All requests use local fixtures.
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const api=require('../api/tester.js');
const LLM=require('../api/_academy-llm.js');
const draftStore=require('../api/_academy-store.js').memoryStore();
const values=new Map(),store={get:async k=>values.get(k),put:async(k,v)=>values.set(k,v)};
const privateValues=new Map();let privateRevision=0;
const companionStore={async get(k){return privateValues.has(k)?structuredClone(privateValues.get(k)):null;},async put(k,v,prior){assert.equal(privateValues.get(k)?.etag,prior?.etag);privateValues.set(k,{value:structuredClone(v),etag:'"'+(++privateRevision)+'"'});},async del(k){privateValues.delete(k);}};
const legacySpec={rule:'cross',p:{fast:9,slow:21}};
values.set('owner',{strategies:[{id:'legacy',name:'Legacy strategy',spec:legacySpec,at:'2026-12-01T12:00:00Z'}],opts:[]});
const env={TESTER_GEMINI_API_KEY:'fixture-only',TESTER_GEMINI_MODEL:'fixture-model',TESTER_GEMINI_PAID_MODEL:'fixture-model',TESTER_GEMINI_USD_PER_MTOK_IN:'0.01',TESTER_GEMINI_USD_PER_MTOK_OUT:'0.01',ACADEMY_LLM_URL:'https://fixture.invalid',ACADEMY_LLM_MODEL:'test',ACADEMY_LLM_KEY:'test',TESTER_AI:'on',TESTER_AI_DAILY_USD:'0.1',TESTER_AI_MONTHLY_USD:'1',TESTER_AI_MAX_CALLS_DAY:'5'};
function goldCandles(){
 const changes=[[14,100,101,97,98],[15,97,98,96,98],[16,100,110,99,100],[29,102,104,101,103],[30,103,104,99,100],[34,100,101,98,99],[35,98,100,97,99],[39,103,105,102,104],[40,102,105,101,104],[41,105,106,100,101],[42,103,108,102,107],[43,107,110.2,106.9,110]];
 const bars=Array.from({length:180},(_,i)=>({time:1609459200+60*i,open:100,high:100.5,low:99.5,close:100}));
 for(const [i,open,high,low,close] of changes) Object.assign(bars[i],{open,high,low,close});
 return bars;
}
const idea={rule:'cross',p:{fast:9,slow:21},side:'long',stopK:1.5,targetR:3,riskPct:.25,maxBars:50};
async function main(){
const root=process.env.TEST_BUILT==='1'?'out/':'';
const html=fs.readFileSync(root+'tester.html','utf8');
const {scriptPolicy}=await import('../cloudflare/build-page-scripts.mjs');
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {}),headless:true});
try {
for(const width of [1366,390]){
 const page=await browser.newPage({viewport:{width,height:860},serviceWorkers:'block'});page.setDefaultTimeout(15000);
 let viewer='owner', privateRequests=0, keyVaultPosts=0, readinessPosts=0;
 const accountKeys=new Map();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url()),p=url.pathname;
  if(p==='/api/me')return route.fulfill({headers:{'Cache-Control':'no-store'},json:{account:viewer ? {u:viewer} : null}});
  if(p==='/api/tester'){
    if(viewer==='macro'&&request.method()==='POST'&&JSON.parse(request.postData()||'{}').action==='hyperionPlan')await new Promise(resolve=>setTimeout(resolve,1000));
    privateRequests++;
    const body=JSON.parse(request.postData()||'{}');
    if(body.action==='aiProviderReadiness'){
      assert.equal(viewer,'owner');assert.equal(request.method(),'POST');
      assert.deepEqual(Object.keys(body),['action']);readinessPosts++;
      if(readinessPosts>1)return route.fulfill({status:429,json:{error:'SERVER_COOLDOWN_FIXTURE'}});
      return route.fulfill({json:{checks:[{credential:'accepted',providerCap:'present'},{credential:'rejected',providerCap:'unchecked'}],raw:'DO_NOT_DISPLAY'}});
    }
    if(['aiKeysList','aiKeySave','aiKeyDelete'].includes(body.action)){
      assert.equal(request.method(),'POST');keyVaultPosts++;
      const keys=accountKeys.get(viewer)||[];
      if(body.action==='aiKeysList')return route.fulfill({json:{keys,limit:5}});
      if(body.action==='aiKeySave'){
        assert.deepEqual(body,{action:'aiKeySave',slot:3,provider:'openrouter',key:'fixture-personal-key-do-not-echo'});
        const entry={slot:body.slot,provider:body.provider,updatedAt:'2026-12-19T00:00:00Z',revision:'a4c00692-3fcc-4a57-8d24-062f790b19ea',draft:{mode:'zero-price',model:'fixture/zero:free'}};
        accountKeys.set(viewer,keys.filter(k=>k.slot!==entry.slot).concat(entry));
        return route.fulfill({json:{entry}});
      }
      assert.deepEqual(body,{action:'aiKeyDelete',slot:3});
      accountKeys.set(viewer,keys.filter(k=>k.slot!==body.slot));
      return route.fulfill({json:{deleted:true}});
    }
    if(body.action==='aiCode'&&Object.hasOwn(body,'keySlot')){
      assert.equal(viewer,'owner');assert.deepEqual(Object.keys(body).sort(),['action','keyMode','keyModel','keyRevision','keySlot','kind','language','operation','prompt','usePersonalKey']);
      assert.equal(body.keyMode,'zero-price');assert.equal(body.keyModel,'fixture/zero:free');assert.equal(body.keySlot,3);assert.equal(body.keyRevision,'a4c00692-3fcc-4a57-8d24-062f790b19ea');assert.equal(body.usePersonalKey,true);
      assert.equal(accountKeys.get(viewer)?.[0]?.provider,'openrouter');
      return route.fulfill({json:{code:'def signals(bars): return [0]*len(bars)',explanation:'One personal draft',language:body.language,kind:body.kind,operation:body.operation,provider:'OpenRouter',requiresReview:true,personalCredential:true}});
    }
    if(viewer==='fred'&&body.action==='atassaTools')return route.fulfill({json:{tools:[{name:'ict_status',title:'ICT tracker status',inputSchema:{type:'object',properties:{},required:[]},requiresConfirmation:false}],apply:true}});
    if(viewer==='fred'&&body.action==='atassaTool')return route.fulfill({json:{tool:body.tool,result:{verdict:'Fixture ICT research'}}});
    const out={setHeader(){},status(n){this.code=n;return this},json(data){this.body=data;return this}};
    await api.handle({method:request.method(),headers:{origin:url.origin,host:url.host},body:request.postData()},out,
       {env,store,draftStore,companionStore,deps:{},account:viewer ? {u:viewer} : null,complete:async(q)=>{
 const ai=q.system.includes('offline backtesting code assistant');let result=idea;
 if(ai){const req=JSON.parse(q.prompt);
 if(req.language==='pine'&&req.operation==='generate'&&/break of structure/i.test(req.prompt))result={code:'//@version=6\nindicator("Confirmed break of structure", overlay=true)\nplot(ta.highest(high,5)[1])',explanation:'Paid provider fixture for the structure indicator'};
 else result={code:req.language==='pine'?(req.operation==='debug'?'//@version=5\nindicator("Fixture")\nplot(close)':'//@version=5\nindicator("Broken")\nplot(not_defined)'):'def signals(bars): return [0]*len(bars)',explanation:'Fixture draft'};}
 return {text:JSON.stringify(result)};
}});
    return route.fulfill({status:out.code,headers:{'Cache-Control':'no-store'},json:out.body});
  }
  if(p==='/md/bars'){
    const step={'1m':60,'5m':300,'15m':900,'1h':3600}[url.searchParams.get('tf')]||3600;
    if(step===60 && url.searchParams.get('sym')==='xau')return route.fulfill({json:{bars:goldCandles()}});
    const bars=Array.from({length:5000},(_,i)=>{const c=100+Math.sin(i/12)*8;return {time:1609459200+i*step,open:c-.1,close:c,high:c+.2,low:c-.2}});
    return route.fulfill({json:{bars}});
  }
  if(p==='/tester')return route.fulfill({body:html,headers:{'Content-Security-Policy':scriptPolicy('tester.html',html),'Cache-Control':'no-store'},contentType:'text/html; charset=utf-8'});
  if(/^\/assets\/[\w.-]+$/.test(p)&&fs.existsSync(root+'.'+p))return route.fulfill({path:root+'.'+p});
  return route.fulfill({status:204});
 });
 await page.goto('https://tester.fixture.invalid/tester');
 const q=s=>page.locator(s);
 const tool=async n=>{await q('#tab-tools').click();await q('#toolsGrid [data-open="'+n+'"]').click();assert.equal(await q('#toolWorkArea > [data-tool-pane]:visible').count(),1);};
 const T=n=>q('#tab-'+n).click(), V=n=>width!==390&&n==='setup'?q('#contextSetup').click():q('#sub-test [data-sub="'+n+'"]').click(), TS=async()=>{await T('test');await V('setup')};
 await q('#run').waitFor();
 assert.equal(await q('body').evaluate(e=>getComputedStyle(e).getPropertyValue('--au-bg').trim()),'#161e29','smoked glass is the default look');
 assert.equal(await q(width===390?'#terminalRun':'#workflowRun').isVisible(),true);
 assert.ok(await q('.terminal-heading h1').evaluate(e=>parseFloat(getComputedStyle(e).fontSize))<=28,'Observatory title remains compact');
 assert.equal(await q('#studio').evaluate(e=>getComputedStyle(e,'::after').content),'none','no decorative panel rim');


 await q('#astraeaAppearance > summary').click();
 await q('#astraeaVisualMode').selectOption('eclipse');
 assert.equal(await q('body').getAttribute('data-astraea-mode'),'eclipse');
 assert.equal(await q('#app').evaluate(e=>getComputedStyle(e).getPropertyValue('--au-accent').trim()),'#c6b3ff');
 await q('#astraeaEffects').selectOption('minimal');
 assert.equal(await q('body').getAttribute('data-astraea-effects'),'minimal');
 await q('#astraeaInspectorWidth').evaluate(e=>{e.value='380';e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));});
 assert.equal(await q('#astraeaInspectorWidthLabel').textContent(),'380 px');
 assert.equal(await q('body').evaluate(e=>e.style.getPropertyValue('--astraea-inspector-width')),'380px');
 await page.reload();await q('#run').waitFor();
 assert.equal(await q('body').getAttribute('data-astraea-mode'),'eclipse');
 assert.equal(await q('body').getAttribute('data-astraea-effects'),'minimal');
 assert.equal(await q('#astraeaInspectorWidth').inputValue(),'380');
 await q('#astraeaAppearance > summary').click();
 await q('#astraeaAppearanceReset').click();
 assert.equal(await q('body').getAttribute('data-astraea-mode'),'glass');
 assert.equal(await q('body').getAttribute('data-astraea-effects'),'standard');
 await q('#astraeaAppearance > summary').press('Escape');
 assert.equal(await q('#astraeaAppearance').getAttribute('open'),null);
 await q('#astraeaMissionControl summary').waitFor();
 await q('#astraeaMissionControl summary').click();
 assert.equal(await q('#mcActivity').textContent(),'Idle');
 assert.equal(await q('#mcLanes .mc-lane').count(),5);
 await q('#astraeaMissionControl summary').click();
 await q('#hyperionPet').waitFor();
 const petStyle=await q('#hyperionPet').evaluate(el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect(),p=getComputedStyle(el.parentElement);return {background:s.backgroundColor,border:s.borderTopWidth,shadow:s.boxShadow,left:r.left,bottom:innerHeight-r.bottom,position:p.position};});
 assert.equal(Math.round((await q('#hyperionPet').boundingBox()).width),width===390?73:98);assert.equal(petStyle.background,'rgba(0, 0, 0, 0)');assert.equal(petStyle.border,'0px');assert.equal(petStyle.shadow,'none');assert.equal(petStyle.position,'fixed');assert.ok(petStyle.left>=0&&petStyle.left<30&&petStyle.bottom>=0&&petStyle.bottom<30);
 assert.equal(await q('#hyperionPet .pet-copy').isVisible(),false);
 assert.equal(await q('#hyperionPet .ac-vortex').count(),1);assert.equal(await q('#hyperionPet .ac-stream').count(),6);assert.equal(await q('#hyperionPet .ac-infall').count(),18);
 assert.equal(await q('#hyperionPet .ac-dust').count(),36);assert.equal(await q('#hyperionPet .ac-filament').count(),6);assert.equal(await q('#hyperionPet .ac-photon').count(),1);
 assert.equal(await q('#hyperionPet .ac-eye-left').count(),1);assert.equal(await q('#hyperionPet .ac-eye-right').count(),1);assert.equal(await q('#hyperionPet .ac-eyes').evaluate(el=>getComputedStyle(el).animationName),'acEyeBlink');assert.equal(await q('#hyperionPet .ac-ripple').count(),2);
 assert.equal(await q('#hyperionPet .ac-dust').first().evaluate(el=>getComputedStyle(el).animationName),'acDust');
 await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await q('#hyperionPet .ac-dust').first().evaluate(el=>getComputedStyle(el).animationName),'none');await page.emulateMedia({reducedMotion:'no-preference'});
assert.equal(await q('#aureumCompanion').count(),0);
 assert.equal(await q('#hyperionPanel').getAttribute('data-companion'),'saturn');
 assert.equal(await q('#hyperionPanel').getAttribute('data-mood'),'idle');
 await q('#hyperionPet').click();
 if(width>960)await q('#hyperionConsole .saturn-desk-summary').click();
 await q('#hyperionConsole .ac-mood-play').click();
 assert.equal(await q('#hyperionPanel').getAttribute('data-mood'),'happy');
 assert.equal(await q('#hyperionPet .ac-react-ring').count(),3);
 assert.equal(await q('#hyperionPet .ac-react-ring').first().evaluate(el=>getComputedStyle(el).animationName),'acCelestial');
 await q('#hyperionConsole .ac-mood-rest').click();assert.equal(await q('#hyperionPanel').getAttribute('data-mood'),'sleeping');
 await q('#hyperionConsole .ac-mood-rest').click();assert.equal(await q('#hyperionPanel').getAttribute('data-mood'),'idle');
 assert.equal(await q('#hyperionPet .ac-satellite').count(),2);
 const quiet=q('#hyperionConsole .ac-motion'),dock=q('#hyperionConsole .ac-dock');
 await quiet.click();
 assert.equal(await q('#hyperionPet .ac-pearl').first().evaluate(n=>getComputedStyle(n).animationName),'none');
 await quiet.click();
 assert.equal(await q('#hyperionPet .ac-pearl').first().evaluate(n=>getComputedStyle(n).animationName),'acTransitHead');
 await dock.click();
 assert.ok(await q('#hyperionPet').evaluate(n=>innerWidth-n.getBoundingClientRect().right<35));
 await dock.click();
 if(width>960)await q('#hyperionConsole .saturn-desk-summary').click();
 await q('#hyperionClose').click();

 await q('#hyperionPet').click();await q('#hyperionConsole').waitFor();
 const starters=q('#hyperionConsole [data-prompt]');
 assert.deepEqual((await starters.evaluateAll(nodes=>nodes.map(el=>el.dataset.prompt))).sort(),
  ['Add a 200 EMA','Best hours','Improve it','Is it luck?','Review Pine locally','What can you do?','What should we do next?','Which rule is best','Which timeframe is best','Why did it lose?','analyse results','run backtest'].sort());
 assert.equal(await q('#hyperionConsole [data-prompt="Review Pine locally"]').isVisible(),true);
 await q('#hyperionPrompt').fill('how are you?');
 await q('#hyperionForm button[type=submit]').click();
 await q('#hyperionTranscript [data-role=assistant]').filter({hasText:'ready to help'}).waitFor();
 assert.equal(await q('#hyperionTranscript [data-role=user]').count(),1);
 await q('#hyperionClearChat').click();await q('.ac-vault-status').filter({hasText:'New conversation'}).waitFor();await q('#hyperionTranscript .pet-message').first().waitFor({state:'detached'});
 await q('#hyperionConsole .ac-vault-bar button').filter({hasText:'Chats'}).click();
 await q('#hyperionConsole .ac-vault-open').filter({hasText:'how are you?'}).first().click();
 await q('#hyperionTranscript [data-role=assistant]').filter({hasText:'ready to help'}).waitFor();
 await q('#hyperionConsole .ac-vault-bar button').filter({hasText:'Chats'}).click();
 await q('#hyperionClearChat').click();await q('#hyperionTranscript .pet-message').first().waitFor({state:'detached'});
 await q('#hyperionPrompt').fill('1 minute engulfing fail trade it and target 1:1');
 await q('#hyperionForm button[type=submit]').click();
 await q('#hyperionTranscript [data-role=assistant]').filter({hasText:'Backtest completed.'}).waitFor({timeout:30000});
 assert.equal(await q('#rule').inputValue(),'engulffail');assert.equal(await q('#tf').inputValue(),'1m');assert.equal(await q('#targetR').inputValue(),'1');
 await q('#hyperionPrompt').fill('done?');await q('#hyperionForm button[type=submit]').click();
 await q('#hyperionTranscript [data-role=assistant]').filter({hasText:'Backtest completed.'}).nth(1).waitFor();
 await q('#hyperionPrompt').fill('switch market to gold; set timeframe to 5m; set risk to 0.25%; set target to 1:3; run backtest');
 await q('#hyperionForm button[type=submit]').click();
 await q('#hyperionTranscript [data-role=assistant]').filter({hasText:'Backtest completed.'}).nth(2).waitFor({timeout:30000});
 assert.equal(await q('#mkt').inputValue(),'xau');assert.equal(await q('#tf').inputValue(),'5m');assert.equal(await q('#riskPct').inputValue(),'0.25');assert.equal(await q('#targetR').inputValue(),'3');
 await q('#hyperionPrompt').fill('make a indicator that mark up break of structure on pine');
 await q('#hyperionForm button[type=submit]').click();
 await q('#hyperionTranscript [data-role=assistant]').filter({hasText:'Review-only pine indicator draft is ready'}).waitFor({timeout:30000});
 assert.match(await q('#aiCodePreview').inputValue(),/Confirmed break of structure/);
 assert.equal(await q('#rule').inputValue(),'engulffail','generated source cannot change strategy without review');
 await q('#hyperionPrompt').fill('open setup');await q('#hyperionForm button[type=submit]').click();
 await q('#app[data-view=test]').waitFor();await q('#hyperionForm button[type=submit]:enabled').waitFor();

 await q('#hyperionClearChat').click();await q('#hyperionTranscript .pet-message').first().waitFor({state:'detached'});
 await page.evaluate(()=>{document.querySelector('#rule').value='cross';document.querySelector('#rule').dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('#tf').value='1h';document.querySelector('#tf').dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('#riskPct').value='1';document.querySelector('#targetR').value='2';});
 for(const id of ['pineSource','pyIndSource','pycode','plotSource','aiExisting'])assert.equal(await q('#'+id).getAttribute('maxlength'),null,'unrestricted source editor '+id);
 const large='// '+ 'x'.repeat(50000)+'\\nplot(close)';await q('#pineSource').evaluate((el,code)=>{el.value=code;el.dispatchEvent(new Event('input',{bubbles:true}));},large);assert.equal(await q('#pineSource').inputValue(),large);

 await q('#hyperionClose').click();assert.equal(await q('#hyperionConsole').isVisible(),false);
 await V('setup');
 assert.equal(await q('#aiAllowance').isVisible(),true);
 await q('#commandOpen').click();await q('#commandSearch').fill('Pine editor');assert.equal(await q('#commandResults button').count(),1);await q('#commandClose').click();
 assert.equal(await q('#commandDialog').isVisible(),false);

 if(width===1366){
   const chart=await q('#studio').boundingBox(),setup=await q('#setup').boundingBox(),nav=await q('#athosTabs').boundingBox();
   assert.ok(chart&&setup&&nav&&nav.x<chart.x&&chart.x<setup.x,'desktop chart-first layout with separate inspector');
   assert.ok(chart.width>=550,'chart gets meaningful laptop width');
   await q('#sidebarToggle').click();assert.equal(await q('#app').getAttribute('data-sidebar'),'collapsed');await q('#sidebarToggle').click();
   await q('#inspectorToggle').click();
   assert.equal(await q('#setup').isVisible(),false);
   const expanded=await q('#studio').boundingBox();
   assert.ok(expanded.width>chart.width+200,'focus mode frees inspector space');
   await q('#inspectorToggle').click();
   assert.equal(await q('#setup').isVisible(),true);
   const header=await q('.astraea-pagehead').boundingBox();
   assert.ok(header.height<85,'compact command bar');
   assert.equal(await q('#kpis').isVisible(),false,'no empty metrics beneath the setup');
 }
 if(process.env.ASTRAEA_SCREENSHOTS){fs.mkdirSync(process.env.ASTRAEA_SCREENSHOTS,{recursive:true});await page.screenshot({path:process.env.ASTRAEA_SCREENSHOTS+'/backtest-'+width+'.png',animations:'disabled'});}

 const riskGroup=q('#setup [data-section=risk]');if(!(await riskGroup.evaluate(el=>el.open)))await riskGroup.locator('summary').click();await riskGroup.locator('summary').click();assert.equal(await q('#riskPct').isVisible(),false);await riskGroup.locator('summary').click();assert.equal(await q('#riskPct').isVisible(),true);
 await q('#aiAllowanceLabel').filter({hasText:'100% left'}).waitFor();
 assert.match(await q('#aiAllowanceLabel').textContent(),/Energy/);assert.equal(await q('#aiEnergyFill').getAttribute('stroke-dasharray'),'100 0');assert.equal(await q('.ai-battery').count(),0);assert.match(await q('#aiResetLabel').textContent(),/Recharge in/);
 await q('#aiAllowance > summary').click();
 await q('#aiDayLeft').filter({hasText:'$0.100 / $0.100'}).waitFor();
 assert.match(await q('#aiDayReset').textContent(),/00:00 UTC/);
 assert.match(await q('#aiCallsLeft').textContent(),/5 \/ 5/);
 const now=new Date(),day=now.toISOString().slice(0,10),month=day.slice(0,7);
 const ledger=LLM.emptyLedger();ledger.days[day]={usd:0.06,requests:2};ledger.months[month]={usd:0.06,requests:2};ledger.total.usd=0.06;
 await draftStore.put(LLM.COST_KEY,ledger);
 await q('#aiUsageRefresh').click();
 await q('#aiAllowanceLabel').filter({hasText:'40% left'}).waitFor();
 assert.match(await q('#aiCallsLeft').textContent(),/3 \/ 5/);
 await draftStore.put(LLM.COST_KEY,LLM.emptyLedger());
 await q('#aiUsageRefresh').click();
 await q('#aiAllowanceLabel').filter({hasText:'100% left'}).waitFor();
 await q('#aiAllowance > summary').click();

 // Workspace navigation, grouped tools, and accessible live search preserve the form.
 const initialMarket=await q('#mkt').inputValue();
 await T('tools');
 assert.equal(await q('#workspaceView').textContent(),'Research and development');
 assert.equal(await q('#toolsGrid .tool-group').count(),4);
 assert.equal(await q('#toolsGrid .tt-tile:visible').count(),13);
 await q('#toolSearch').fill('pine editor');
 assert.equal(await q('#toolsGrid .tt-tile:visible').count(),1);
 assert.equal(await q('#toolsGrid .tool-group:visible').count(),1);
 assert.match(await q('#toolSearchStatus').textContent(),/1 tool available/);
 await q('#toolSearch').fill('unmatched tool xyz');
 assert.equal(await q('#toolsGrid .tt-tile:visible').count(),0);
 assert.match(await q('#toolSearchStatus').textContent(),/No matching tools/);
 await q('#toolSearch').fill('');
 assert.equal(await q('#toolsGrid .tt-tile:visible').count(),13);
 await q('#toggleCatalogue').click();
 assert.equal(await q('#toolsGrid').isVisible(),false);
 await q('#toggleCatalogue').click();
 assert.equal(await q('#toolsGrid .tt-tile:visible').count(),13);
 await q('#toolsGrid [data-open="aiCodePanel"]').click();
 assert.equal(await q('#aiCodePanel').evaluate(e=>e.open),true);
 assert.equal(await q('#toolWorkArea > [data-tool-pane]:visible').count(),1);
 assert.equal(await q('#ideaPanel').isVisible(),false);
 await q('#toolOverview').click();
 assert.equal(await q('#toolWelcome').isVisible(),true);
 assert.equal(await q('#toolWorkArea > [data-tool-pane]:visible').count(),0);
 await q('#contextSetup').click();
 assert.equal(await q('#workspaceView').textContent(),'Backtest workspace');
 if(width===390)assert.equal(await q('#whatif').isVisible(),false);
 await q('#riskPct').fill('0.25');
 assert.equal(await q('#contextRisk').textContent(),'Risk 0.25%');
 await tool('pineLab');
 const url=page.url();assert.ok(url.endsWith('#tool-pineLab'));
 await page.reload();
 await q('#pineSource').waitFor();
 const sourceBefore=await q('#pineSource').inputValue();
 await q('#pineSource').fill('first\nsecond\nthird');
 assert.equal(await q('#pineLineCount').textContent(),'3 lines');
 assert.equal(await q('#pineLineGutter').textContent(),'1\n2\n3');
 await q('#pineSource').fill(sourceBefore);
 await q('#researchFocus').click();
 assert.equal(await q('#researchDirectory').isVisible(),false);
 assert.equal(await q('#pineSource').isVisible(),true);
 await q('#researchFocus').click();
 assert.equal(await q('#researchDirectory').isVisible(),true);

 assert.equal(await q('#toolWorkArea > [data-tool-pane]:visible').count(),1);
 if(process.env.ASTRAEA_SCREENSHOTS)await page.screenshot({path:process.env.ASTRAEA_SCREENSHOTS+'/pine-'+width+'.png',animations:'disabled'});
 await q('#toolOverview').click();
 await TS();


 await TS();
 assert.equal(await q('#workspaceView').textContent(),'Backtest workspace');
 assert.equal(await q('#mkt').inputValue(),initialMarket);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);

 if(width===1366){
   await T('saved');
   assert.equal(await q('#workspaceView').textContent(),'Strategy library');
   await q('#saved').getByText('Legacy strategy',{exact:true}).waitFor();
   await q('#librarySearch').fill('no matching name xyz');
   assert.match(await q('#saved').textContent(),/No matching strategies/);
   assert.equal(await q('#saved [data-load]').count(),0);
   await q('#librarySearch').fill('legacy');
   assert.equal(await q('#saved [data-load]').count(),1);
   await q('#librarySort').selectOption('name');
   assert.equal(await q('#saved [data-history]').count(),1);
   await q('#librarySearch').fill('');
   await q('#librarySort').selectOption('recent');
   const legacy=q('#saved').getByText('Legacy strategy',{exact:true}).locator('../..');
   await legacy.getByRole('button',{name:'History'}).click();
   await q('#historyList').getByText('Version 1 · Legacy strategy',{exact:true}).waitFor();
   await q('#closeHistory').click();
   await T('test');
 }
await q('#tf').selectOption('15m');await q('#n').selectOption('5000');
 await tool('pineLab');
 await q('#pineMore').click();await q('#pineStrategy').click();
 const quickSource=await q('#pineSource').inputValue();
 page.once('dialog',d=>d.accept('Shared Pine '+width));
 await q('#pineQuickSave').click();
 await q('#pineQuickStatus').filter({hasText:'Saved Shared Pine '+width+' v1'}).waitFor();
 const accountScripts=await page.evaluate(async()=>{const call=body=>fetch('/api/tester',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(r=>r.json());return call({action:'pineList'});});
 const sharedPine=accountScripts.scripts.find(s=>s.name==='Shared Pine '+width);
 assert.equal(sharedPine.kind,'strategy');
 const savedPine=await page.evaluate(async id=>fetch('/api/tester',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'pineHistory',id})}).then(r=>r.json()),sharedPine.id);
 assert.equal(savedPine.revisions[0].spec.source,quickSource);
 assert.equal(await q('#pineSource').isVisible(),true);
 await q('#pineRun').click();
 await q('#pineInfo').filter({hasText:/closed executions?/}).waitFor();
 await q('#pineMore').click();await q('#pineRSI').click();await q('#pineRun').click();
 await q('#pineInfo').filter({hasText:'strategy results unchanged'}).waitFor();
 assert.match(await q('#pinePlots').innerText(),/RSI/);
 await tool('ideaPanel');await q('#idea').fill('make a indicator that mark up break of structure on pine');await q('#draft').click();
 await q('#aiCodePreview').waitFor();assert.equal(await q('#aiTarget').inputValue(),'pine:indicator');assert.match(await q('#aiCodePreview').inputValue(),/Confirmed break of structure/);await q('#aiPineCheckStatus').filter({hasText:'Synthetic Pine smoke test passed'}).waitFor();
 await tool('ideaPanel');await q('#idea').fill('EMA 9/21 long');await q('#draft').click();
 await q('#applyDraft').click();assert.equal(await q('#riskPct').inputValue(),'0.25');
 await tool('aiCodePanel');
 assert.equal(keyVaultPosts,0,'opening the code assistant does not read key settings');
 assert.equal(readinessPosts,0,'opening AI does not contact providers');
 await q('#aiProviderReadinessPanel > summary').click();
 await q('#aiCheckProviderReadiness').click();
 await q('#aiProviderReadinessStatus').filter({hasText:'Connection check complete'}).waitFor();
 assert.equal(await q('#aiRequestyConnection').textContent(),'Credential accepted; a key-level limit is set.');
 assert.equal(await q('#aiOpenRouterConnection').textContent(),'Credential rejected; key-level limit unverified.');
 assert.equal(readinessPosts,1);
 await q('#aiCheckProviderReadiness').click();
 await q('#aiProviderReadinessStatus').filter({hasText:'Try again in a minute'}).waitFor();
 assert.equal(await q('#aiProviderReadinessResults').isVisible(),false);
 assert.equal(await q('#aiProviderReadinessPanel').textContent().then(s=>s.includes('SERVER_COOLDOWN_FIXTURE')||s.includes('DO_NOT_DISPLAY')),false);
 assert.equal(readinessPosts,2);
 await q('#aiProviderReadinessPanel > summary').click();
 await q('#aiPersonalKeys > summary').click();
 await q('#aiPersonalKeyStatus').filter({hasText:'No personal API keys saved'}).waitFor();
 await q('#aiPersonalKeySlot').selectOption('3');
 await q('#aiPersonalKeyValue').fill('fixture-personal-key-do-not-echo');
 await q('#aiPersonalKeySave').click();
 await q('#aiPersonalKeyStatus').filter({hasText:'Key saved in slot 3'}).waitFor();
 assert.equal(await q('#aiPersonalKeyValue').inputValue(),'');
 assert.equal(await q('#aiPersonalKeyList').textContent(),'Slot 3 · OpenRouter · Zero price · fixture/zero:free');
 assert.equal(await q('#aiPersonalKeyUse').inputValue(),'');
 await q('#aiPersonalKeyUse').selectOption('3');
 await q('#aiInstructions').fill('Synthetic private draft');
 page.once('dialog', async d=>{assert.match(d.message(),/model is zero-price/);await d.accept();});
 await q('#aiGenerate').click();
 await q('#aiCodeStatus').filter({hasText:'One personal draft'}).waitFor();
 assert.equal(await q('#aiVerify').isVisible(),false);
 page.once('dialog', d=>d.accept());
 await q('#aiPersonalKeyDelete').click();
 await q('#aiPersonalKeyStatus').filter({hasText:'Slot 3 is empty'}).waitFor();
 assert.equal(await q('#aiPersonalKeyUseWrap').isVisible(),false);
 assert.equal(keyVaultPosts,3);
 await q('#aiDiscard').click();
 await q('#aiPersonalKeys > summary').click();
 await q('#aiTarget').selectOption('python:strategy');
 await q('#aiInstructions').fill('Generate a test strategy');
 await q('#aiGenerate').click();await q('#aiCodePreview').waitFor();
 assert.match(await q('#aiCodePreview').inputValue(),/def signals/);
 assert.equal(await q('#rule').inputValue(),'cross','preview cannot change strategy');
 page.once('dialog',d=>d.accept());await q('#aiApply').click();
 assert.equal(await q('#rule').inputValue(),'py');assert.equal(await q('#pyTrust').isChecked(),false);
 await q('#aiTarget').selectOption('pine:indicator');await q('#aiInstructions').fill('Draft an indicator');
 await q('#aiGenerate').click();
 await q('#aiPineCheckStatus').filter({hasText:'Synthetic test failed'}).waitFor();
 assert.equal(await q('#aiApply').isVisible(),false);
 page.once('dialog',d=>d.accept());await q('#aiPineRepair').click();
 await q('#aiPineCheckStatus').filter({hasText:'Synthetic Pine smoke test passed'}).waitFor();
 assert.match(await q('#aiCodePreview').inputValue(),/plot\(close\)/);
 assert.equal(await q('#rule').inputValue(),'py','repair must not change applied strategy');
 await q('#aiTarget').selectOption('python:strategy');
 await q('#aiOperation').selectOption('debug');await q('#aiReadPython').click();
 await q('#aiGenerate').click();assert.match(await q('#aiCodeStatus').textContent(),/confirm sharing/);
 // Companion repair: diagnose exact source, preview without mutation, apply only after consent.
 const brokenSource='//@version=5\nindicator("Broken")\nplot(not_defined)';
 await tool('pineLab');await q('#pineSource').fill(brokenSource);
 await q('#pineRun').click();await q('#pineInfo').filter({hasText:'not_defined'}).waitFor();
 await q('#hyperionPet').click();await q('#hyperionConsole').waitFor();
 await q('#hyperionRepair').waitFor();
 assert.match(await q('#petRepairStatus').textContent(),/Last execution error/);
 await q('#petInspect').click();assert.match(await q('#petRepairStatus').textContent(),/Synthetic Pine check failed/);
 page.once('dialog',d=>d.dismiss());await q('#petSuggest').click();assert.equal(await q('#petRepairOutput').isVisible(),false);
 await q('#hyperionPrompt').fill('Fix my Pine code');
 page.once('dialog',d=>d.accept());await q('#hyperionForm button[type=submit]').click();
 await q('#petRepairOutput').waitFor();assert.match(await q('#petRepairStatus').textContent(),/passed the synthetic Pine check and historical execution/);
 assert.equal(await q('#hyperionPanel').getAttribute('data-working'),'false');
 assert.equal(await q('#petApplyFix').isEnabled(),true);
 assert.equal(await q('#pineSource').inputValue(),brokenSource);assert.match(await q('#petRepairCode').inputValue(),/plot\(close\)/);
 page.once('dialog',d=>d.accept());await q('#petApplyFix').click();
 assert.match(await q('#pineSource').inputValue(),/plot\(close\)/);assert.match(await q('#petRepairStatus').textContent(),/Review the code before executing/);
 const unsupportedSource='//@version=6\nimport example/library/1 as lib\nindicator("External library")\nplot(close)';
 await q('#pineSource').fill(unsupportedSource);await q('#petRepairTarget').selectOption('pineSource');
 await q('#hyperionPrompt').fill('Fix my Pine strategy');await q('#hyperionForm button[type=submit]').click();
 await q('#petRepairStatus').filter({hasText:'compatibility blocker'}).waitFor();
 assert.equal(await q('#pineSource').inputValue(),unsupportedSource);
 assert.equal(await q('#petRepairOutput').isVisible(),false);
 await q('#petRepairClose').click();await q('#hyperionClose').click();

 await TS();
 assert.equal(await q('#executionEngine').inputValue(),'pine');
 assert.equal(await q('#setup [data-section=exits]').isVisible(),false);
 assert.equal(await q('#setup [data-section=risk]').isVisible(),false);
 await q('#executionEngine').selectOption('native');
 assert.equal(await q('#setup [data-section=exits]').isVisible(),true);
 await q('#rule').selectOption('cross');await tool('pythonIndicator');
 await q('#pyIndRun').click();assert.match(await q('#pyIndStatus').textContent(),/trust box/);
 await page.evaluate(()=>{window.CPPY.run=async(_code,B,mode)=>{if(mode!=='indicator')throw Error('wrong runtime mode');return {plots:[{title:'Fixture close',values:B.map(b=>b.close)}]};};});
 await q('#pyIndTrust').check();await q('#pyIndRun').click();
 await q('#pyIndStatus').filter({hasText:'strategy results unchanged'}).waitFor();
 assert.match(await q('#pyIndPlots').textContent(),/Fixture close/);
 await q('#pyIndSource').fill('changed');assert.equal(await q('#pyIndTrust').isChecked(),false);
 await TS();await q(width===390?'#terminalRun':'#workflowRun').click();await q('#dlCsv').waitFor({state:'attached'});
 assert.equal(await q('#validationResults .validation-stat').count(),2);
 // Indicator styling is display-only: the recorded trade result must not change.
 await V('chart');
 await q('#multiChartLayout').selectOption('4');
 assert.equal(await q('#comparisonCharts .comparison-pane').count(),3);
 await q('#comparisonCharts .comparison-pane svg').first().waitFor();
 const pane=q('#comparisonCharts .comparison-pane').first();await pane.locator('input[type=checkbox]').first().check();await pane.getByLabel('Moving average type').selectOption('sma');await pane.getByLabel('Moving average period').fill('12');await pane.getByLabel('Moving average period').press('Tab');await pane.getByLabel('Fibonacci').check();await pane.getByLabel('Visible candles').selectOption('40');assert.ok(await pane.locator('svg polyline').count()>0);assert.match(await pane.locator('.comparison-status').textContent(),/40 visible closed candles/);
 await q('#multiChartLayout').selectOption('3');assert.equal(await q('#comparisonCharts .comparison-pane').count(),2);
 await q('#multiChartLayout').selectOption('2');assert.equal(await q('#comparisonCharts .comparison-pane').count(),1);
 await q('#multiChartLayout').selectOption('1');assert.equal(await q('#comparisonCharts .comparison-pane').count(),0);
 const resultsBefore=await q('#out').textContent();
 await V('chart');
 await q('#chartSettings').click();
 await q('#ctMa').check();await q('#ctMaType').selectOption('sma');await q('#ctPeriod').fill('9');
 await q('#ctFib').check();await q('#ctLevels').fill('0, 0.5, 0.618, 1, 1.618');await q('#ctFibFill').check();
 await q('#chartToolForm button[type=submit]').click();
 assert.equal(await q('#priceDesk [data-fib-level]').count(),5);
 assert.equal(await q('#priceDesk [data-fib-label]').count(),5);
 assert.equal(await q('#priceDesk [data-fib-zone]').count(),4);
 assert.ok(await q('#priceDesk [data-ma-line]').count()>0);
 assert.match(await q('#activeChartTools').textContent(),/SMA 9/);
 await q('#chartSettings').click();await q('#ctLevels').fill('bad');await q('#chartToolForm button[type=submit]').click();
 assert.equal(await q('#chartSettingsError').isVisible(),true);
 await q('#ctFibClassic').click();await q('#ctFibMode').selectOption('manual');await q('#ctReverse').check();
 await q('#chartToolForm button[type=submit]').click();assert.equal(await q('#priceDesk [data-fib-level]').count(),0);
 await q('#fibDraw').click();const chartSvg=q('#priceDesk svg'),bb=await chartSvg.boundingBox();
 assert.ok(bb&&bb.width>200);await chartSvg.click({position:{x:bb.width*.25,y:bb.height*.35}});await chartSvg.click({position:{x:bb.width*.55,y:bb.height*.65}});
 assert.equal(await q('#priceDesk [data-fib-level]').count(),7);
 assert.equal(await q('#priceDesk [data-fib-anchor]').count(),2);
 assert.match(await q('#chartToolStatus').textContent(),/anchors placed/);
 if(process.env.ASTRAEA_SCREENSHOTS)await page.screenshot({path:process.env.ASTRAEA_SCREENSHOTS+'/chart-tools-'+width+'.png',animations:'disabled'});
 await q('#fibClear').click();assert.equal(await q('#priceDesk [data-fib-level]').count(),0);
 await q('#chartSettings').click();await q('#chartToolReset').click();await q('#chartToolForm button[type=submit]').click();
 assert.equal(await q('#priceDesk [data-ma-line]').count(),0);
 assert.equal(await q('#out').textContent(),resultsBefore);
 await V('results');

 await q('#out [data-go=trades]').click();assert.equal(await q('#trades').isVisible(),true);assert.equal(await q('#validationResults').isVisible(),false);await (width===390?q('#out [data-go=top]'):q('#sub-test [data-sub=results]')).click();assert.equal(await q('#validationResults').isVisible(),true);
 if(process.env.ASTRAEA_SCREENSHOTS)await page.screenshot({path:process.env.ASTRAEA_SCREENSHOTS+'/result-'+width+'.png',animations:'disabled'});

 await T('challenge');await q('#limits summary').click();await q('#challenge').click();assert.match(await q('#challengeStatus').textContent(),/active days/);
 await T('test');
 if(width!==390)await V('trades');
 await q('[data-replay]').first().click();await q('#exitBar').click();
 assert.match(await q('#replayStats').textContent(),/Exit/);
 if(width!==390)await V('results');
 await q('#improve').click();assert.match(await q('#idea').inputValue(),/training/);
 await tool('research');await q('#walk').click();await page.waitForFunction(()=>document.querySelector('#researchStatus').textContent.includes('Walk-forward'));
 await q('#prefixAudit').click();
 await q('#prefixStatus').filter({hasText:'No differences detected'}).waitFor();
 assert.match(await q('#prefixStatus').textContent(),/training candles.*comparisons/);
 await q('#searchRules').click();await page.waitForFunction(()=>!document.querySelector('#searchRules').disabled);
 console.log(width,await q('#researchStatus').textContent());
 assert.match(await q('#researchStatus').textContent(),/of \d+ setups made money in all three blocks/);
 await tool('openPython');
 const download=page.waitForEvent('download');
 await q('#downloadCSharp').click();
 assert.equal((await download).suggestedFilename(),'AureumCrossSignals.cs');
 page.once('dialog',d=>d.accept());await q('#openPython').click();assert.match(await q('#pycode').inputValue(),/def indicator/);
 await page.evaluate(()=>{
   window.CPPY.run=async (code,B)=>{
     window.fixtureLength=B.length;
     return B.map((b,i)=>i%30===0?1:0);
   };
 });
 await tool('optbox');await q('#optRun').click();assert.match(await q('#optMsg').textContent(),/trust box/);
 await TS();await q('#pyTrust').check();await tool('optbox');await q('#optRun').click();await q('#optOut [data-row]').first().waitFor();
 assert.equal(await page.evaluate(()=>window.fixtureLength),3500);
 await T('saved');await q('#name').fill('Example'+width);await q('#save').click();await q('#saved').getByText('Example'+width,{exact:false}).first().waitFor();
 await q('#saved').getByText('Example'+width,{exact:true}).locator('../..').getByRole('button',{name:'Load'}).click();
 assert.equal(await q('#rule').inputValue(),'py');
 assert.match(await q('#pycode').inputValue(),/def indicator/);
 assert.equal(await q('#pyTrust').isChecked(),false);
 await q('#rule').selectOption('sequence');assert.equal(await q('#tf').inputValue(),'1m');
 if(width!==390)await q('#setup [data-section=exits] summary').click();
 await q('#targetMode').selectOption('m15-extreme');await q('#mkt').selectOption('xau');await q('#n').selectOption('1000');
 assert.equal(await q('#targetR').isDisabled(),true);
 assert.equal(await q('#entryType').isDisabled(),true);
 assert.equal(await q('#axA option[value=targetR]').count(),0);
 await T('saved');await q('#name').fill('Gold sequence '+width);await q('#save').click();
 const gold=q('#saved').getByText('Gold sequence '+width,{exact:true}).locator('../..');
 await gold.getByRole('button',{name:'Load'}).click();
 assert.equal(await q('#targetMode').inputValue(),'m15-extreme');
 assert.equal(await q('#riskPct').inputValue(),'0.25');
 await q('#run').click();await page.waitForFunction(()=>!document.querySelector('#run').disabled);await V('results');
 assert.match(await q('#out').textContent(),/Target: original M15 engulfing high/);
 assert.equal(await q('[data-replay]').count(),1);
 assert.match(await q('[data-replay]').textContent(),/107 → 110/);
 if(width!==390)await V('trades');
 await q('[data-replay]').click();assert.match(await q('#replay').textContent(),/Entry fill107/);assert.match(await q('#replay').textContent(),/Take profit110/);assert.equal(await q('#candles [data-entry-candle]').count(),1);assert.equal(await q('#candles [data-trade-level=SL]').count(),1);assert.equal(await q('#candles [data-trade-level=TP]').count(),1);assert.equal(await q('#tradeOHLC .trade-field').count(),4);await q('#exitBar').click();assert.equal(await q('#candles [data-exit-candle]').count(),1);assert.match(await q('#replayStats').textContent(),/Exit recorded: 110/);
 await V('setup');if(!(await q('#riskPct').isVisible()))await q('#setup [data-section=risk] summary').click();await q('#riskPct').fill('0.5');await q('#n').selectOption('2000');
 await T('saved');await q('#saveRevision').click();
 await page.waitForFunction(()=>document.querySelector('#msg').textContent.includes('Saved version 2'));
 await gold.getByRole('button',{name:'History'}).click();
 await q('#historyList [data-version="2"]').waitFor();
 assert.match(await q('#historyList [data-version="2"]').textContent(),/0.5% risk/);
 assert.match(await q('#historyList [data-version="2"]').textContent(),/2000 candles/);
 await page.reload();await T('saved');
 try { await gold.getByRole('button',{name:'History'}).click(); }
 catch (error) { console.error('Tester fixture did not restore the saved list on reload:', {gate:await q('#gate').textContent(),status:await q('#msg').textContent(),requests:privateRequests,errors}); throw error; }
 await q('#historyList [data-version="2"]').waitFor();
 page.once('dialog',d=>d.accept());
 await q('#historyList').getByRole('button',{name:'Restore version 1'}).click();
 await q('#historyList [data-version="3"]').waitFor();
 assert.match(await q('#historyList [data-version="3"]').textContent(),/Restored from version 1/);
 assert.equal(await q('#riskPct').inputValue(),'0.25');
 assert.equal(await q('#n').inputValue(),'1000');
 assert.equal(await q('#targetMode').inputValue(),'m15-extreme');
 assert.equal(await q('#dlCsv').count(),0);
 await q('#closeHistory').click();
 await tool('advanced');
 await tool('openPython');
 await TS();await q('#rule').selectOption('cross');
 await tool('openPython');await q('#combine').evaluate(e=>e.closest('details').open=true);
 page.once('dialog', d=>d.accept()); await q('#combine').click();assert.match(await q('#pycode').inputValue(),/second_rule/);
 await TS();await q('#rule').selectOption('cross');
 await tool('quotePanel');
 await q('#runQuotes').click();await q('#quoteReplayStatus').filter({hasText:'Choose a CSV'}).waitFor();
 await q('#quotes').setInputFiles({name:'invalid.csv',mimeType:'text/csv',buffer:Buffer.from('date,price\n1,2')});
 await q('#runQuotes').click();await q('#quoteReplayStatus').filter({hasText:'Required CSV header'}).waitFor();
 const csv=['time_ms,bid,ask'];
 for(let i=0;i<500;i++){const bid=100+Math.sin(i/8)*6;csv.push([1609459200000+i*60000,bid,bid+.1].join(','))}
 await q('#quotes').setInputFiles({name:'test.csv',mimeType:'text/csv',buffer:Buffer.from(csv.join('\n'))});
 await q('#runQuotes').click();await q('#out').filter({hasText:'Local bid/ask CSV'}).waitFor({state:'visible'});
 console.log('overflow',await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),'errors',errors);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
 assert.deepEqual(errors,[]);
 if(width===390){
   env.TESTER_AI='off';
   await page.addInitScript(()=>{window.__browserModelCalls=0;Object.defineProperty(window,'LanguageModel',{configurable:true,value:{
     availability:async()=>{window.__browserModelCalls++;return 'available';},create:async()=>{window.__browserModelCalls++;throw Error('unapproved model');}
   }});});
   await page.reload();await q('#aiState').filter({hasText:'Native AI setup drafts are unavailable'}).waitFor({state:'attached'});
   await q('#aiCodePolicy').filter({hasText:'Code assistance is unavailable'}).waitFor({state:'attached'});
   assert.ok(await q('#aiGenerate').isDisabled());
   // without a hosted model the box drafts with the built-in reader, and never asks a model
   assert.equal(await q('#draftEngine').inputValue(),'local');assert.ok(await q('#draftEngine option[value=server]').evaluate(o=>o.disabled));
   await tool('ideaPanel');await q('#idea').fill('Long EMA 9/21 cross, 1.5 ATR stop, 3R target, risk 0.25%');await q('#draft').click();
   assert.match(await q('#preview').textContent(),/Fast average 9, Slow average 21/);await q('#applyDraft').click();
   assert.deepEqual([await q('#rule').inputValue(),await q('#side').inputValue(),await q('#targetR').inputValue(),await q('#riskPct').inputValue()],['cross','long','3','0.25']);
   assert.equal(await q('#draftEngine option[value=device]').count(),0);
   await TS();await q('#run').click();await q('#dlCsv').waitFor();
   assert.equal(await page.evaluate(()=>window.__browserModelCalls),0);
   assert.deepEqual(errors,[]);
   viewer='macro'; await page.reload();await T('saved');
   await q('#hyperionPanel[data-companion=hyperion]').waitFor();
   const field=q('#hyperionPet .ac-vortex-field');
   assert.equal(await field.evaluate(e=>getComputedStyle(e).visibility),'hidden');
   await q('#hyperionPet').click();await q('#hyperionConsole').waitFor();
   await q('#hyperionPrompt').fill('how are you?');
   await q('#hyperionForm button[type=submit]').click();
   await q('#hyperionPanel[data-working=true]').waitFor();
   await q('#hyperionPanel[data-mood=thinking]').waitFor();
   await q('#astraeaMissionControl[data-active=true]').waitFor({state:'attached'});
   assert.match(await q('#mcActivity').textContent(),/Companion/);
   await field.waitFor({state:'visible'});
   assert.equal(await q('#hyperionPet .ac-gravity-line').count(),3);
   await q('#hyperionPanel[data-working=false]').waitFor();
   await q('#hyperionPanel[data-mood=success]').waitFor();
   await q('#astraeaMissionControl[data-active=false]').waitFor({state:'attached'});
   assert.equal(await q('#mcActivity').textContent(),'Idle');
   await field.waitFor({state:'hidden'});
   await q('#hyperionClose').click();

   await q('#saved').getByText('Nothing saved yet.').waitFor();
   assert.equal(await q('#saved').getByText('Gold sequence '+width,{exact:true}).count(),0);
   viewer='fred';await page.reload();await q('#hyperionPanel[data-companion=atassa]').waitFor();
   assert.equal(await q('#aiProviderReadinessPanel').getAttribute('hidden'),'');
   assert.equal(await q('#hyperionPet .ac-quasar').count(),1);
   assert.equal(await q('#hyperionPet .ac-outflow').count(),2);
   assert.equal(await q('#hyperionPet .aq-jets').count(),1);
   assert.equal(await q('#hyperionPet .ac-react-ray').count(),6);
   assert.equal(await q('#hyperionPet .aq-current').count(),11);
   assert.equal(await q('#hyperionPet .aq-dust').count(),34);
   assert.equal(await q('#hyperionPet .aq-jet-travel').evaluate(el=>getComputedStyle(el).animationName),'acFlow');
   await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await q('#hyperionPet .aq-jet-travel').evaluate(el=>getComputedStyle(el).animationName),'none');await page.emulateMedia({reducedMotion:'no-preference'});await q('#hyperionPet').click();
   await q('#hyperionConsole .atassa-ict > summary').click();await q('#hyperionConsole .atassa-ict select option').waitFor({state:'attached'});
   await q('#hyperionConsole .atassa-ict').getByRole('button',{name:'Execute ICT operation'}).click();
   await q('#hyperionConsole .atassa-ict pre').filter({hasText:'Fixture ICT research'}).waitFor();
   await q('#hyperionPrompt').fill('ict status');await q('#hyperionForm button[type=submit]').click();
   await q('#hyperionTranscript [data-role=assistant]').filter({hasText:'Fixture ICT research'}).waitFor();
   await q('#hyperionClose').click();
   for (const identity of ['member',null]) {
     viewer=identity;
     const before=privateRequests;
     await page.reload();
     await page.waitForFunction(()=>document.querySelector('#gate').textContent.includes('the macro account and Fred'));
     assert.equal(await q('#app').isVisible(),false);
     assert.equal(privateRequests,before);
   }
 }
 await page.close();
}
}finally{await browser.close()}}
main().catch(e=>{console.error(e);process.exitCode=1})