'use strict';
// Browser contract for the two real entry points: six identities/viewports,
// on-device proposal interaction, guarded private picker, saved history and no external I/O.
const fs=require('node:fs'), assert=require('node:assert/strict'), {chromium}=require('playwright');
const origin='https://companion-reference.fixture.invalid';
const saturnRings=new Map();
const profiles=[['owner','Saturn'],['macro','Hyperion'],['fred','Atassa']];
const initState=(theme)=>{
 localStorage.setItem('cp-state',JSON.stringify({n:1,sync:false,theme,cells:[{k:'xau',tf:'1h'}]}));
 localStorage.setItem('msPrefs',JSON.stringify({theme}));
};
const file={id:'demo-file',name:'Local notes.txt',size:4,type:'text/plain',indexed:false};
const existing={id:'existing-chat',title:'Saved fixture chat',revision:2,count:1};
const historyText='Verified private fixture message.';
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||process.env.CHROMIUM_PATH});
 try {
  for(const [account,name] of profiles)for(const [path,width,height,theme] of [
     ['/pro',1440,900,'light'],['/pro',390,690,'dark'],['/tester',1280,740,'dark'],['/tester',390,660,'light']]){
   const global=path==='/pro',namePath=global?'charts-pro.html':'tester.html';
   const source=fs.readFileSync('out/'+namePath,'utf8'), actions=[], errors=[];
   const p=await browser.newPage({viewport:{width,height},hasTouch:width<500,colorScheme:theme,serviceWorkers:'block',reducedMotion:'reduce'});
   p.setDefaultTimeout(6500);
   p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(initState,theme);
   await p.route('**/*',async r=>{
    const u=new URL(r.request().url()),x=u.pathname;
    if(u.origin!==origin)return r.abort();
    if(x===path)return r.fulfill({body:source,contentType:'text/html',headers:{'Content-Security-Policy':scriptPolicy(namePath,source)}});
    if(x==='/api/me')return r.fulfill({json:{ok:true,account:{u:account,name,role:account},owner:account==='owner'}});
    if(x==='/api/tester'){
     const body=r.request().postDataJSON()??{};
     if(body.action)actions.push(body);
     if(body.action==='companionList')return r.fulfill({json:{files:[],chats:[existing]}});
     if(body.action==='companionChatRead'){
      assert.equal(body.id,existing.id);
      return r.fulfill({json:{chat:{...existing,messages:[{role:'assistant',text:historyText}]}}});
     }
     if(body.action==='companionUpload'){assert.equal(body.index,false);assert.equal(body.name,file.name);
        return r.fulfill({json:{file,files:[file],chats:[existing]}});}
     return r.fulfill({json:{ok:true,actions:[],revision:0,history:[],strategies:[],pine:[],opts:[]}});
    }
    if(x.startsWith('/api/')||x.startsWith('/md/'))return r.fulfill({json:{bars:[],files:[],trades:[]}});
    if(/^\/(assets|fonts)\/[\w./-]+$/.test(x)&&fs.existsSync('out'+x))return r.fulfill({path:'out'+x});
    return r.fulfill({status:204});
   });
   await p.goto(origin+path);
   const launcher=p.getByRole('button',{name:'Open '+name+' assistant'});
   await launcher.waitFor();
   assert.equal(await launcher.locator('.ac-aureum-planet').count(),name==='Saturn'?1:0,'only Saturn uses the Aureum logo');
   assert.equal(await launcher.locator('.ac-eyes').count(),name==='Saturn'?0:1,'the other avatars retain their eyes');
   const orbit=launcher.locator('.ac-sky > g[transform="rotate(-24 50 50)"]');
   assert.equal(await orbit.count(),1,'each companion has one tilted ring');
   assert.equal(await orbit.locator('.ac-rail').getAttribute('d'),'M5 50A45 16 0 1 1 95 50A45 16 0 1 1 5 50');
   assert.equal(await orbit.locator('.ac-glint').getAttribute('d'),'M7 54Q26 75 78 62');
   assert.equal(await orbit.locator('.ac-satellite').count(),2,'both orbit highlights are present');
   const ring=await launcher.evaluate(el=>{
    const disk=el.querySelector('.ac-disk'), sky=el.querySelector('.ac-sky > g[transform="rotate(-24 50 50)"]');
    const strip=html=>html.replace(/acv[0-9]+/g,'acv');
    return [strip(disk.outerHTML),strip(el.querySelector('.ac-vortex defs linearGradient').outerHTML),
      strip(el.querySelector('.ac-front-lens').outerHTML),strip(el.querySelector('.ac-flare').outerHTML),sky.innerHTML,
      getComputedStyle(sky.querySelector('.ac-rail')).stroke,getComputedStyle(disk).visibility];
   });
   const key=path+width;
   if(name==='Saturn')saturnRings.set(key,ring);
   if(name==='Hyperion'){
    assert.deepEqual(ring,saturnRings.get(key),'same ring geometry, colours, effects and idle visibility as Saturn');
    assert.equal(await launcher.locator('.ac-swirl').count(),1,'Hyperion retains its vortex');
    assert.equal(await launcher.locator('.ac-well .ac-gravity-line').count(),3,'Hyperion retains its thinking effect');
    assert.equal(await launcher.locator('.ac-sky .ac-rim').count(),1,'Hyperion retains its original rim');
   }
   if(name==='Saturn'){
    assert.equal(await launcher.locator('.ac-disk ellipse').count(),3,'Saturn keeps its original ring system');
    assert.equal(await launcher.locator('.ac-swirl').count(),0,'Saturn has no vortex');
    assert.equal(await launcher.locator('.ac-aureum-planet path').count(),2,'Aureum planet and crescent rim both render');
   }
   await launcher.click();
   const panel=p.locator(global?'#ac-console':'#hyperionConsole');
   const welcome=panel.locator('.ac-redesign-welcome'), input=panel.getByRole('textbox',{name:'Ask '+name});
   await welcome.getByRole('heading',{name:'Welcome back! How can I help?'}).waitFor();
   const chips=welcome.locator('.ac-redesign-chips button');assert.equal(await chips.count(),6);
   const before=actions.filter(a=>/hyperionPlan|companionChatNew|companionChatAppend/.test(a.action)).length;
   await chips.first().click();assert.ok((await input.inputValue()).length>0,'welcome chip prepares a draft without executing');
   assert.equal(await input.evaluate(el=>el===document.activeElement),true);
   await input.fill('Keep this draft');
   await chips.nth(1).click();assert.equal(await input.inputValue(),'Keep this draft');
   assert.equal(actions.filter(a=>/hyperionPlan|companionChatNew|companionChatAppend/.test(a.action)).length,before);
   const bounds=await panel.boundingBox();
   assert.ok(bounds&&bounds.y>=0&&bounds.x>=0&&bounds.width+bounds.x<=width+1&&bounds.height+bounds.y<=height+1,JSON.stringify(bounds));
   assert.ok(bounds.width<=440,'drawer retains narrow reference proportions');
   const composer=panel.locator('form.ac-redesign-composer');assert.equal(await composer.count(),1);
   const attach=composer.getByRole('button',{name:/private library/i});
   const [chooser]=await Promise.all([p.waitForEvent('filechooser'),attach.click()]);
   if(global){await chooser.setFiles({name:file.name,mimeType:'text/plain',buffer:Buffer.from('test')});
    await p.waitForFunction(()=>document.querySelector('#ac-console')?.textContent.includes('Saved Local notes.txt'));
   }
   await panel.getByRole('button',{name:'Chats',exact:true}).click();
   await panel.getByRole('button',{name:existing.title,exact:true}).click();
   await panel.getByText(historyText,{exact:true}).waitFor();
   assert.equal(await welcome.isVisible(),false);
   assert.equal(await input.inputValue(),'Keep this draft');
   assert.ok(await panel.locator('.ac-message-tools').count()>=1,'message actions stay on the message card');
   assert.equal(await panel.locator('.ac-message-tools').getByRole('button',{name:'Read reply aloud'}).count(),1);
   assert.equal(await panel.locator('.ac-message-tools').getByRole('button',{name:/Copy/}).count(),1);

   assert.equal(actions.some(a=>/hyperionPlan|aiCode/.test(a.action)),false);
   assert.deepEqual(errors,[]);
   if(process.env.COMPANION_REFERENCE_SCREENSHOTS)await p.screenshot({path:process.env.COMPANION_REFERENCE_SCREENSHOTS+'-'+account+'-'+path.slice(1)+'-'+width+'.png'});
   console.log(name,path,width,theme,'reference controls verified');
   await p.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
