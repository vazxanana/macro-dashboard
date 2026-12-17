/* Local mission control: mirrors real activity; never creates or invents jobs. */
(function(){
 'use strict';
 const $=id=>document.getElementById(id), app=$('app');
 if(!app)return;
 const root=document.createElement('details');root.id='astraeaMissionControl';
 root.innerHTML='<summary><span class="mc-beacon" aria-hidden="true"></span><span>Mission control</span><strong id="mcActivity">Idle</strong></summary><div class="mc-body"><div class="mc-head"><div><small>EXECUTION MONITOR</small><strong id="mcWorkspace">Workspace</strong></div><span id="mcElapsed">00:00</span></div><div class="mc-grid" id="mcLanes"></div><p class="mc-note">Observed browser activity only. No background workers or synthetic progress.</p><ol id="mcEvents" aria-label="Recent activity"></ol></div>';
 const sidebar=$('athosTabs');if(!sidebar)return;sidebar.append(root);
 const lanes=$('mcLanes'), events=$('mcEvents'), activity=$('mcActivity'), elapsed=$('mcElapsed'), workspace=$('mcWorkspace');
 let current='',since=0,timer=null,pet=null;
 const rows=[['Companion','hyperionStatus'],['Backtest','sbState'],['Research','researchStatus'],['Optimisation','optMsg'],['Code lab','aiCodeStatus']];
 const cells=rows.map(([name,id])=>{
  const card=document.createElement('div');card.className='mc-lane';
  const title=document.createElement('b');title.textContent=name;
  const value=document.createElement('span');value.textContent='No activity';
  card.append(title,value);lanes.append(card);return {id,value};
 });
 function time(){const sec=Math.max(0,Math.floor((Date.now()-since)/1000));elapsed.textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');}
 function record(text){const li=document.createElement('li'),stamp=document.createElement('time'),msg=document.createElement('span');stamp.textContent=new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'});msg.textContent=text;li.append(stamp,msg);events.prepend(li);while(events.children.length>8)events.lastChild.remove();}
 function refresh(){
  const panel=$('hyperionPanel');
  const running=$('kpis')?.getAttribute('aria-busy')==='true';
  const companion=panel?.dataset.working==='true';
  const opt=$('optRun'),optimising=!!opt?.disabled&&/reading|testing|running|optimising/i.test(opt.textContent)&&!running;
  const next=[companion&&'Companion',running&&'Backtest',optimising&&'Optimisation'].filter(Boolean).join(' + ');
  workspace.textContent=$('workspaceView')?.textContent||'Workspace';
  cells.forEach(({id,value})=>{const s=$(id)?.textContent?.trim();value.textContent=s||'No activity';});
  root.dataset.active=String(!!next);activity.textContent=next||'Idle';
  if(next!==current){
   if(next){if(!current){since=Date.now();time();timer=setInterval(time,1000);}record(next+' active');}
   else{record(current+' ended');clearInterval(timer);timer=null;}
   current=next;
  }
 }
 const observer=new MutationObserver(refresh);
 function attach(el,options){if(el)observer.observe(el,options);}
 for(const id of ['workspaceView','sbState','researchStatus','optMsg','aiCodeStatus','optRun'])attach($(id),{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['disabled']});
 attach($('kpis'),{attributes:true,attributeFilter:['aria-busy']});
 const mountObserver=new MutationObserver(()=>{const panel=$('hyperionPanel');if(panel&&panel!==pet){pet=panel;attach(panel,{attributes:true,attributeFilter:['data-working']});attach($('hyperionStatus'),{childList:true,characterData:true,subtree:true});refresh();mountObserver.disconnect();}});
 mountObserver.observe(document.body,{childList:true});
 const existing=$('hyperionPanel');if(existing){pet=existing;attach(existing,{attributes:true,attributeFilter:['data-working']});attach($('hyperionStatus'),{childList:true,characterData:true,subtree:true});mountObserver.disconnect();}
 refresh();
})();
