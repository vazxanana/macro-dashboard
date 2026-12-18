/* Global private companion. Page adapters expose only reviewed display actions. */
(function(){
'use strict';
if(window.AureumGlobalCompanion)return;window.AureumGlobalCompanion=true;
const route=location.pathname.replace(/\/+$/,'')||'/';
if(/\/(?:tester(?:\.html)?|offline\.html|404\.html)$/.test(route)||!/^https?:$/.test(location.protocol)||/github\.io$/.test(location.hostname))return;
const pages={'/':'Equinox','/index.html':'Equinox','/equinox':'Equinox','/market-structure.html':'Equinox','/pro':'Charts Pro','/charts':'Charts Pro','/charts-pro.html':'Charts Pro','/macro':'Macro Desk','/macro-desk':'Macro Desk','/macro-desk.html':'Macro Desk','/markets':'Markets','/markets.html':'Markets','/live':'Live','/live.html':'Live','/edge-lab.html':'Edge Lab','/backtest':'Chronos','/backtest.html':'Chronos'};
const destinations=new Set(['/','/tester','/pro','/equinox','/macro-desk','/markets','/live','/edge-lab.html','/backtest']);
function element(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
async function api(body,signal){const r=await fetch('/api/tester',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal});const j=await r.json();if(!r.ok)throw Error(j.error||'Assistant unavailable.');return j;}
async function start(){
 if(document.getElementById('aureumCompanion')||document.getElementById('hyperionPanel'))return;
 let who;try{if(window.MX_ME)who=await window.MX_ME;else{const r=await fetch('/api/me',{credentials:'same-origin',cache:'no-store'});if(!r.ok)return;who=(await r.json()).account;}}catch{return;}
 if(!who||!['owner','macro','fred'].includes(who.u)||!window.AureumCompanionAvatar)return;
 const name=who.u==='fred'?'Atassa':who.u==='owner'?'Saturn':'Hyperion',root=element('aside');root.id='aureumCompanion';root.dataset.companion=name.toLowerCase();root.setAttribute('aria-label',name+' workspace companion');
 const pet=element('button','ac-pet');pet.type='button';pet.innerHTML=window.AureumCompanionAvatar.make(who.u==='fred'?'atassa':who.u==='owner');pet.setAttribute('aria-label','Open '+name+' assistant');pet.setAttribute('aria-expanded','false');
 const panel=element('section','ac-console');panel.id='ac-console';panel.hidden=true;pet.setAttribute('aria-controls',panel.id);
 const head=element('header','ac-head'),title=element('div'),close=element('button','','Minimise');close.type='button';title.append(element('strong','',name.toUpperCase()),element('small','','AUREUM / WORKSPACE INTELLIGENCE'));head.append(title,close);
 const ctx=element('div','ac-context'),log=element('div','ac-log');log.setAttribute('role','log');log.setAttribute('aria-label','Conversation');
 const status=element('div','ac-status','Ready');status.setAttribute('role','status');
 const shortcuts=element('div','ac-shortcuts'),form=element('form'),input=element('textarea'),submit=element('button','','Send ↑'),stop=element('button','','Stop planning');
 input.maxLength=2000;input.required=true;input.placeholder='Ask about this page or give a command…';input.setAttribute('aria-label','Ask '+name);submit.type='submit';stop.type='button';stop.hidden=true;form.append(input,submit,stop);
 let busy=false,history=[],lastTask='',moods=null,vault=null,planning=null;
 stop.onclick=()=>planning?.abort();
 async function getPlan(payload){
  const controller=new AbortController();planning=controller;stop.hidden=false;
  let timedOut=false;
  const timer=setTimeout(()=>{timedOut=true;controller.abort();},30000);
  try{
   const plan=await api(payload,controller.signal);
   if(controller.signal.aborted)throw Error('Planning stopped');
   return plan;
  }catch(error){
   if(!controller.signal.aborted)throw error;
   if(timedOut)throw Error('Planning timed out. No workspace actions were applied.');
   return null;
  }finally{clearTimeout(timer);planning=null;stop.hidden=true;}
 }
 // Per-tab, account-scoped continuity. No code or account records are stored here.
 const key='aureum-companion-dialog-v1:'+who.u;
 try{const stored=JSON.parse(sessionStorage.getItem(key)||'[]');if(Array.isArray(stored))history=stored.filter(x=>x&&['user','assistant'].includes(x.role)&&typeof x.text==='string').slice(-8).map(x=>({role:x.role,text:x.text.slice(0,600)}));}catch{}
 function message(role,value,remember=true,persist=true){const text=String(value||'').slice(0,5000),row=element('div','ac-message');row.dataset.role=role;row.append(element('small','',role==='user'?'You':name),element('span','',text));log.append(row);while(log.children.length>30)log.firstChild.remove();log.scrollTop=log.scrollHeight;
 if(remember){history.push({role,text:text.slice(0,600)});history=history.slice(-8);if(vault){if(persist)vault.record(role,text).catch(()=>{});}else try{sessionStorage.setItem(key,JSON.stringify(history));}catch{}}}
 history.forEach(x=>message(x.role,x.text,false));
 function visibleText(selector){
  const n=document.querySelector(selector);
  return n&&n.getClientRects().length&&!n.closest('[hidden]')?n.textContent.trim().slice(0,100):'';
 }
 function context(){let data={page:pages[route]||'Aureum workspace',route,capabilities:['page navigation','conversation']};try{const adapter=window.AureumPageCompanion;if(adapter)data={...data,...adapter.context(),route};}catch{}
  // Only collect approved display fields. Never read arbitrary page text, accounts or source.
  if(data.page==='Markets'){
   const market=visibleText('#m-name'),price=visibleText('#m-px');
   if(market&&!/loading/i.test(market))data.market=market;
   data.section=visibleText('#mk-grid [role=tab][aria-selected=true]');
   if(data.market&&/\d/.test(price))data.quote=['Displayed '+price,visibleText('#m-chg'),visibleText('#m-time')].filter(Boolean).join(' · ');
  }
  if(data.page==='Equinox')data.section=visibleText('header.top .hdr-sw [data-hz][aria-current=page]')||visibleText('.view:not([hidden]) > .desk-sw [aria-current=page]');
  if(data.page==='Macro Desk')data.section=visibleText('nav.toc [aria-current=true]');
  ctx.textContent=data.page+(data.market?' · '+data.market:'')+(data.frame?' · '+data.frame:'');return data;}
 function toggle(on){panel.hidden=!on;pet.setAttribute('aria-expanded',String(on));if(on){context();vault?.ensure().catch(e=>{status.textContent=e.message;});input.focus({preventScroll:true});}}
 function working(on){busy=on;if(on)moods?.start();else moods?.finish();root.dataset.working=String(on);submit.disabled=on;vault?.setBusy(on);shortcuts.querySelectorAll('button').forEach(b=>b.disabled=on);}
 for(const [label,cmd] of [['Astraea','open Astraea'],['Charts Pro','open Charts Pro'],['Macro Desk','open Macro Desk']]){const b=element('button','',label);b.type='button';b.onclick=()=>ask(cmd);shortcuts.append(b);}
 const clear=element('button','','New chat');clear.type='button';clear.onclick=()=>vault?vault.newChat():(history=[],log.replaceChildren(),lastTask='');shortcuts.append(clear);
 const chartPage=['/pro','/charts','/charts-pro.html'].includes(route);
 const reviewBox=element('section');reviewBox.hidden=true;reviewBox.setAttribute('aria-label','Review historical chart backtest');
 const reviewFacts=element('p','ac-status'),approveBacktest=element('button','','Run reviewed backtest'),cancelBacktest=element('button','','Cancel review');
 approveBacktest.type=cancelBacktest.type='button';const reviewControls=element('div','ac-shortcuts');reviewControls.append(approveBacktest,cancelBacktest);reviewBox.append(reviewFacts,reviewControls);
 let pendingBacktest=null;
 function clearBacktest(){pendingBacktest=null;reviewBox.hidden=true;}
 function stageBacktest(){
  clearBacktest();
  try{
   const adapter=window.AureumPageCompanion;
   if(!chartPage||!adapter?.prepareBacktest)throw Error('Open Charts Pro to prepare a historical chart backtest.');
   pendingBacktest=adapter.prepareBacktest();reviewFacts.textContent=pendingBacktest.summary;reviewBox.hidden=false;
   status.textContent='Review the setup, then choose Run reviewed backtest. Nothing has run.';
   approveBacktest.focus({preventScroll:true});
  }catch(e){message('assistant',e.message||'Chart backtest is unavailable.',false);status.textContent='No backtest started';}
 }
 approveBacktest.onclick=async()=>{
  if(busy||!pendingBacktest)return;
  const plan=pendingBacktest;clearBacktest();working(true);status.textContent='Running historical chart backtest…';
  try{lastTask=await plan.run();message('assistant',lastTask,false);status.textContent='Historical result ready';moods?.outcome('success');}
  catch(e){lastTask=e.message||'Chart backtest did not complete.';message('assistant',lastTask,false);status.textContent='Backtest not completed';moods?.outcome('error');}
  finally{working(false);input.focus({preventScroll:true});}
 };
 cancelBacktest.onclick=()=>{clearBacktest();status.textContent='Review cancelled. Nothing was run.';input.focus({preventScroll:true});};
 if(chartPage){const preview=element('button','','Review chart backtest');preview.type='button';preview.onclick=()=>ask('Review chart backtest setup');shortcuts.append(preview);}
 function chartReport(q){
  if(!chartPage)return null;
  const text=q.toLowerCase().replace(/[?!. ]+$/,'').replace(/\s+/g,' ');
  const topic=/^(?:please )?(?:show|summari[sz]e|review) (?:me )?(?:the )?(?:last|latest) chart backtest$/.test(text)?'backtest':
   /^(?:please )?(?:show|summari[sz]e|inspect) (?:me )?(?:the )?chart (?:candles|data coverage)$/.test(text)?'candles':null;
  if(!topic)return null;
  return window.AureumPageCompanion?.readReport?.(topic)||'Charts Pro is still loading. No report was run.';
 }
 async function ask(q){
  if(busy||!q.trim())return;q=q.trim();clearBacktest();
  if(chartPage&&/^(?:please )?(?:run (?:the |my )?(?:current |selected )?chart backtest|(?:review|prepare|preview) (?:the )?chart backtest(?: setup)?)[?!. ]*$/i.test(q)){
   message('user',q,false);input.value='';stageBacktest();return;
  }
  const current=context();
  const isStatus=/^(?:done|status|finished)[?!. ]*$/i.test(q);
  const local=isStatus?(lastTask||'No verified task has completed on this page.'):
   chartReport(q)||window.AureumCompanionLibrary?.quickAnswer?.(q,current);
  if(local){
   // A display-only answer must not wait for, create, or get appended to a saved chat.
   message('user',q,false);message('assistant',local,false);input.value='';status.textContent='Ready';moods?.outcome('success');return;
  }
  working(true);let firstSaved=false;
  try{firstSaved=await vault?.begin(q);}catch(e){status.textContent=e.message;working(false);return;}
  const recent=history.slice(-6);message('user',q,true,!firstSaved);input.value='';
  const nav=/^(?:please +)?(?:open|go to|switch to|take me to) (?:the )?(astraea|charts pro|charts|macro desk|macro|markets|chronostrade|home)[.!]?$/i.exec(q);
  const target=nav&&({'astraea':'/tester','charts pro':'/pro','charts':'/pro','macro desk':'/macro-desk','macro':'/macro-desk','markets':'/markets','chronostrade':'/backtest','home':'/'})[nav[1].toLowerCase()];
  const permitted=target&&Array.from(document.querySelectorAll('header.top nav.hdr-sw a[href],.mx-context-nav a[href]')).some(a=>{
   if(a.origin!==location.origin||a.pathname!==target||a.closest('[hidden]'))return false;
   if(a.getClientRects().length)return true;
   // A permitted link in the closed mobile Sections menu is still an
   // available local destination. Links hidden by access checks stay blocked.
   const nav=a.closest('nav.mx-sections'),toggle=nav?.previousElementSibling;
   return !!(toggle?.matches('button.mx-sections-toggle[aria-expanded="false"]')&&
    toggle.getAttribute('aria-controls')===nav.id&&toggle.getClientRects().length);
  });
  status.textContent='Planning…';
  try{
   const p=permitted?{actions:[{type:'page',route:target}]}:
    await getPlan({action:'hyperionPlan',prompt:q,context:JSON.stringify({activePage:current,lastTask:lastTask.slice(0,350),recent:recent.slice(-5).map(x=>({...x,text:x.text.slice(-400)}))}).slice(0,3500)});
   if(!p){lastTask='Stopped planning. No workspace actions were applied.';message('assistant',lastTask);status.textContent='Ready';return;}
   if(!Array.isArray(p.actions))throw Error('Invalid plan.');
   if(p.actions.some(a=>a?.type==='runChartBacktest')){
    // A proposed run is never a completed action, and a combined plan must not
    // change the chart or scope before asking for review.
    if(p.actions.length===1&&Object.keys(p.actions[0]).length===1)stageBacktest();
    else{message('assistant','Prepare the chart in separate steps, then request a backtest review. No workspace action was taken.',false);status.textContent='No backtest started';}
    return;
   }
   // Actual action outcomes, not the model's claimed results, are authoritative.
   // General plans do not retrieve private Library evidence. Ignore citation metadata from older responses.
   if(p.reply)message('assistant',p.reply);
   let unsupported=[];
   for(const a of p.actions){
    if(who.u==='fred'&&a.type==='ictDesk'){await vault?.flush();location.assign('/#ict');return;}
    if(who.u==='fred'&&a.type==='ictTool'){if(!window.AureumAtassaICT)throw Error('ICT workspace unavailable');lastTask=await window.AureumAtassaICT.execute(a,api);message('assistant',lastTask);continue;}
    if(a.type==='page'){
     if(!destinations.has(a.route))throw Error('Unsupported destination.');
     lastTask='Opening '+a.route+'.';message('assistant',lastTask);await vault?.flush();location.assign(a.route);return;
    }
    const adapter=window.AureumPageCompanion;
    const result=adapter?await adapter.execute(a):null;
    if(typeof result==='string'){lastTask=result;message('assistant',result);context();}
    else unsupported.push(a.type);
   }
   if(unsupported.length){lastTask='Not executed: '+unsupported.join(', ')+'. These controls are not connected on this page. Open Astraea for its full strategy and code tools.';message('assistant',lastTask);}
   if(!p.actions.length&&!p.reply)message('assistant','Ready for your next request.');
   status.textContent='Ready';moods?.outcome(unsupported.length?'error':'success');
  }catch(e){lastTask='Request failed: '+String(e.message||e);message('assistant',lastTask);status.textContent='Request failed';moods?.outcome('error');}
  finally{working(false);}
 }
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit();}});
 pet.onclick=()=>toggle(panel.hidden);close.onclick=()=>{toggle(false);pet.focus();};form.onsubmit=e=>{e.preventDefault();ask(input.value);};
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){toggle(false);pet.focus();}});
 panel.append(head,ctx,shortcuts,log,status,reviewBox,form);if(who.u==='fred'&&window.AureumAtassaICT)window.AureumAtassaICT.mount(panel,api);root.append(pet,panel);document.body.append(root);moods=window.AureumCompanionAvatar.attach(root,pet,panel);vault=window.AureumCompanionLibrary?.mount({panel,api,name,account:who.u,isBusy:()=>busy,onLoad:(rows,{restoring=false}={})=>{if(!restoring)clearBacktest();history=[];log.replaceChildren();lastTask='';for(const row of rows){message(row.role,row.text,false);history.push({role:row.role,text:row.text.slice(0,600)});}history=history.slice(-8);}});context();
 // Revalidate the identity if the page is restored from the back-forward cache.
 window.addEventListener('pageshow',async e=>{if(!e.persisted)return;try{const r=await fetch('/api/me',{credentials:'same-origin',cache:'no-store'});if(!r.ok||(await r.json()).account?.u!==who.u){moods?.dispose();root.remove();}}catch{moods?.dispose();root.remove();}});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
