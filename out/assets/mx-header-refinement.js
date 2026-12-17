/* Main destinations in the header; related pages inside their own workspace. */
(function(){
'use strict';
const wide=matchMedia('(min-width:1180px)');
let nav,observer;
const visible=(a)=>!!a&&!a.hidden&&getComputedStyle(a).display!=='none'&&!!a.getClientRects().length;
function local(id,host,items,label){
 let bar=document.getElementById(id);
 if(!host||!items.length){if(bar)bar.hidden=true;return;}
 if(!bar){bar=document.createElement('nav');bar.id=id;bar.className='mx-context-nav';bar.setAttribute('aria-label',label);host.prepend(bar);}
 if(bar.parentNode!==host)host.prepend(bar);
 bar.hidden=false;
 const key=JSON.stringify(items.map(x=>[x.href,x.label,x.current]));
 if(bar.dataset.key===key)return;
 bar.dataset.key=key;
 bar.replaceChildren(...items.map(x=>{const a=document.createElement('a');a.href=x.href;a.textContent=x.label;if(x.current)a.setAttribute('aria-current','page');return a;}));
}
function sync(){
 const header=document.querySelector('header.top nav.hdr-sw');if(!header)return;
 if(header!==nav){observer?.disconnect();nav=header;observer=new MutationObserver(sync);observer.observe(nav,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','href','aria-current']});}
 // Remove only our own visibility marker before reading the application's existing permissions.
 nav.querySelectorAll('.mx-context-child').forEach(a=>a.classList.remove('mx-context-child'));
 const obs=nav.querySelector('[data-hz="obsidian"]'),desks=nav.querySelector('[data-hz="desks"]');
 const view=document.documentElement.dataset.view;
 const isDesk=/^(ict|mosha|eg|msnr)$/.test(view||'');
 const canGroup=wide.matches&&visible(obs)&&visible(desks);
 const obsHost=document.getElementById('v-obsidian');
 local('mx-obsidian-context',obsHost,canGroup?[{href:obs.href,label:'Obsidian',current:view==='obsidian'},{href:desks.href,label:'Desks',current:false}]:[],'Obsidian workspace');
 const deskHost=isDesk?document.getElementById('v-'+view):null;
 local('mx-desks-context',deskHost,canGroup&&deskHost?[{href:obs.href,label:'Obsidian',current:false},{href:desks.href,label:'Desks',current:true}]:[],'Obsidian workspace');
 if(canGroup){desks.classList.add('mx-context-child');obs.classList.toggle('mx-context-parent-current',isDesk);}
 else obs?.classList.remove('mx-context-parent-current');
 // On the Markets workspace both destinations are real links; elsewhere leave permissions and mobile fallbacks intact.
 const markets=nav.querySelector('a.hdr-mk'),macro=nav.querySelector('a[href="/macro-desk"]');
 const p=location.pathname.replace(/\/$/,'');
 const onMarkets=p==='/markets'||p==='/markets.html',onMacro=p==='/macro-desk'||p==='/macro-desk.html';
 const canMacro=wide.matches&&visible(markets)&&visible(macro);
 const host=onMarkets?document.querySelector('main#main'):onMacro?document.querySelector('main.wrap'):null;
 local('mx-markets-context',host,canMacro&&host?[{href:markets.href,label:'Markets',current:onMarkets},{href:macro.href,label:'Macro desk',current:onMacro}]:[],'Markets workspace');
 if(canMacro){macro.classList.add('mx-context-child');markets.classList.toggle('mx-context-parent-current',onMacro);}
 else markets?.classList.remove('mx-context-parent-current');
}
function start(){sync();setTimeout(sync,500);setTimeout(sync,1500);new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['data-view','data-role','data-mode','data-deny','data-ict','data-mosha']});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
wide.addEventListener('change',sync);window.addEventListener('hashchange',sync);
})();
