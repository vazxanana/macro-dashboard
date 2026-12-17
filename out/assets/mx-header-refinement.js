/* Group existing navigation destinations without changing permissions or routes. */
(function(){
'use strict';
const wide=matchMedia('(min-width:1180px)');
let menu,active;
function close(){if(menu)menu.hidden=true;if(active)active.setAttribute('aria-expanded','false');active=null;}
function group(nav,parent,child,label){
 if(!parent||!child||parent.dataset.mxGrouped)return;
 // Honour all existing visibility conditions; never surface a hidden destination.
 if(child.hidden||getComputedStyle(child).display==='none'||parent.hidden||getComputedStyle(parent).display==='none')return;
 parent.dataset.mxGrouped='1';child.classList.add('mx-nested-item');
 const button=document.createElement('button');button.className='mx-group-toggle';button.type='button';button.textContent='⌄';button.setAttribute('aria-label',label+' options');button.setAttribute('aria-expanded','false');
 parent.after(button);
 button.addEventListener('click',()=>{
  if(active===button){close();return;}close();
  if(!menu){menu=document.createElement('div');menu.className='mx-header-pop';menu.hidden=true;document.body.append(menu);}
  menu.replaceChildren();
  for(const original of [parent,child]){
   if(original.hidden)continue;
   const a=document.createElement('a');a.href=original.href;a.textContent=original.textContent.trim();a.addEventListener('click',close);menu.append(a);
  }
  menu.hidden=false;active=button;button.setAttribute('aria-expanded','true');const rect=button.getBoundingClientRect();menu.style.top=(rect.bottom+8)+'px';menu.style.left=Math.max(8,Math.min(rect.left-100,innerWidth-menu.offsetWidth-8))+'px';menu.querySelector('a')?.focus();
 });
}
function sync(){
 const nav=document.querySelector('header.top nav.hdr-sw.hz-on');if(!nav)return;
 if(!wide.matches){close();nav.removeAttribute('data-mx-grouped');return;}
 nav.dataset.mxGrouped='1';
 group(nav,nav.querySelector('[data-hz="obsidian"]'),nav.querySelector('[data-hz="desks"]'),'Obsidian');
 group(nav,nav.querySelector('a.hdr-mk'),nav.querySelector('#ms-macro-btn'),'Markets');
}
function start(){sync();setTimeout(sync,500);setTimeout(sync,1500);}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
 wide.addEventListener('change',sync);
 document.addEventListener('pointerdown',e=>{if(active&&!active.contains(e.target)&&!menu.contains(e.target))close();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&active){const b=active;close();b.focus();}});
 window.addEventListener('resize',close);
})();
