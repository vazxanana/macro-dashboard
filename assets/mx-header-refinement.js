/* Main destinations in the header; related pages inside their own workspace. */
(function(){
'use strict';
const wide=matchMedia('(min-width:1180px)');
let nav,observer;
const icons = {
 'Markets':'M3 17l6-7 4 4 8-10M15 4h6v6',
 'Macro desk':'M3 9h18L12 3 3 9ZM6 12v6m6-6v6m6-6v6M3 21h18',
 'Obsidian':'M12 2 3 10l9 12 9-12-9-8Zm0 0-3 8 3 12 3-12-3-8ZM3 10h18',
 'Desks':'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'
};
function link(item){
 const a=document.createElement('a');
 a.href=item.href;
 if(item.current)a.setAttribute('aria-current','page');
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 svg.setAttribute('aria-hidden','true');svg.setAttribute('viewBox','0 0 24 24');
 path.setAttribute('d',icons[item.label]);svg.append(path);a.append(svg,item.label);
 return a;
}
function step(e){
 if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
 const list=Array.from(e.currentTarget.querySelectorAll('a')).filter(visible);
 const i=list.indexOf(e.target.closest('a'));
 if(i<0)return;
 const dest={Home:0,End:list.length-1,ArrowRight:(i+1)%list.length,ArrowLeft:(i+list.length-1)%list.length}[e.key];
 if(dest===undefined)return;
 e.preventDefault();list[dest].focus({preventScroll:true});list[dest].scrollIntoView({block:'nearest',inline:'nearest'});
}
const visible=(a)=>!!a&&!a.hidden&&getComputedStyle(a).display!=='none'&&!!a.getClientRects().length;
function local(id,host,items,label){
 let bar=document.getElementById(id);
 if(!host||!items.length){if(bar)bar.hidden=true;return;}
 if(!bar){bar=document.createElement('nav');bar.id=id;bar.className='mx-context-nav';bar.addEventListener('keydown',step);bar.setAttribute('aria-label',label);host.prepend(bar);}
 if(bar.parentNode!==host)host.prepend(bar);
 bar.hidden=false;
 const key=JSON.stringify(items.map(x=>[x.href,x.label,x.current]));
 if(bar.dataset.key===key)return;
 bar.dataset.key=key;
 bar.replaceChildren(...items.map(link));
}
function sync(){
 const header=document.querySelector('header.top nav.hdr-sw');if(!header)return;
 if(header!==nav){observer?.disconnect();nav?.removeEventListener('keydown',step);nav=header;nav.addEventListener('keydown',step);observer=new MutationObserver(sync);observer.observe(nav,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','href','aria-current']});}
 // Remove only our own visibility marker before reading the application's existing permissions.
 nav.querySelectorAll('.mx-context-child').forEach(a=>a.classList.remove('mx-context-child'));
 const obs=nav.querySelector('[data-hz="obsidian"]'),desks=nav.querySelector('[data-hz="desks"]');
 const view=document.documentElement.dataset.view;
 const isDesk=/^(ict|mosha|eg|msnr)$/.test(view||'');
 const obsHost=document.getElementById('v-obsidian');
 const canGroup=wide.matches&&obsHost&&visible(obs)&&visible(desks);
 local('mx-obsidian-context',obsHost,canGroup?[{href:obs.href,label:'Obsidian',current:view==='obsidian'},{href:desks.href,label:'Desks',current:false}]:[],'Obsidian workspace');
 const deskHost=isDesk?document.getElementById('v-'+view):null;
 local('mx-desks-context',deskHost,canGroup&&deskHost?[{href:obs.href,label:'Obsidian',current:false},{href:desks.href,label:'Desks',current:true}]:[],'Obsidian workspace');
 if(canGroup&&deskHost)try{localStorage.setItem('mxCtxDesk','1');}catch(e){}
 if(canGroup){desks.classList.add('mx-context-child');obs.classList.toggle('mx-context-parent-current',isDesk);}
 else obs?.classList.remove('mx-context-parent-current');
 // On the Markets workspace both destinations are real links; elsewhere leave permissions and mobile fallbacks intact.
 const markets=nav.querySelector('a.hdr-mk'),macro=nav.querySelector('a[href="/macro-desk"]');
 const p=location.pathname.replace(/\/$/,'');
 const onMarkets=p==='/markets'||p==='/markets.html',onMacro=p==='/macro-desk'||p==='/macro-desk.html';
 const host=onMarkets?document.querySelector('main#main'):onMacro?document.querySelector('main.wrap'):null;
 const canMacro=wide.matches&&(!(onMacro||onMarkets)||host)&&visible(markets)&&visible(macro);
 local('mx-markets-context',host,canMacro&&host?[{href:markets.href,label:'Markets',current:onMarkets},{href:macro.href,label:'Macro desk',current:onMacro}]:[],'Markets workspace');
 if(canMacro&&host)try{localStorage.setItem('mxCtx','1');}catch(e){}   // the next visit keeps the bar's room from the first paint
 if(canMacro){macro.classList.add('mx-context-child');markets.classList.toggle('mx-context-parent-current',onMacro);}
 else markets?.classList.remove('mx-context-parent-current');
}
// a browser that had the bar and no longer may (signed out, another account) gives the kept room back
function noBar(){const bar=document.getElementById('mx-markets-context');if(!document.documentElement.dataset.mxctx||bar&&!bar.hidden||!wide.matches)return;delete document.documentElement.dataset.mxctx;try{localStorage.removeItem('mxCtx');}catch(e){}}
function noDeskBar(){const root=document.documentElement,bar=document.getElementById('mx-desks-context');if(!root.dataset.mxctxd||bar&&!bar.hidden||!wide.matches||!/^(ict|mosha|eg|msnr)$/.test(root.dataset.view||''))return;delete root.dataset.mxctxd;try{localStorage.removeItem('mxCtxDesk');}catch(e){}}
function start(){setTimeout(noBar,4000);setTimeout(noDeskBar,6000);sync();window.addEventListener("load",sync,{once:true});new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['data-view','data-role','data-mode','data-deny','data-ict','data-mosha','data-signed']});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
wide.addEventListener('change',sync);window.addEventListener('hashchange',sync);
})();
