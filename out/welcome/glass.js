'use strict';
(()=>{
 const root=document.documentElement, media=matchMedia('(prefers-reduced-motion: reduce)'),motion=$('motion'),header=document.querySelector('header');
 let paused=false,visible=true,raf=0,lastTime=0,elapsed=0,frame=0;
 const animations=new Set();
 const still=()=>paused||media.matches;
 const play=(el,frames,options)=>{
   if(!el||still())return;
   const a=el.animate(frames,options);animations.add(a);
   a.onfinish=a.oncancel=()=>animations.delete(a)
 };
 const orbits=[[-.43,1.43,.42,.27,11],[-.51,1.32,.69,2.28,18],[.46,1.36,.34,1.48,15]];
 const lights=orbits.map(()=>{let i=document.createElement('i');$('orbitLights').append(i);return i});
 let w,h,r;
 function measure(){w=earth.clientWidth;h=earth.clientHeight;r=Math.min(w*.31,h*.361)}
 measure();new ResizeObserver(measure).observe(earth);
 function animateOrbit(now){
   raf=0;if(still()||!visible||document.hidden)return;
   if(lastTime)elapsed+=Math.min(60,now-lastTime);lastTime=now;
   orbits.forEach(([angle,a,b,start,seconds],i)=>{
    const t=start+elapsed*.002*Math.PI/seconds;
    const x=Math.cos(t)*r*a,y=Math.sin(t)*r*b;
    const opacity=Math.sin(t)<0?Math.min(1,Math.max(0,(Math.hypot(x,y)/r-.99)*13)):1;
    lights[i].style.transform='translate3d('+(w*.503+x*Math.cos(angle)-y*Math.sin(angle))+'px,'+(h*.5+x*Math.sin(angle)+y*Math.cos(angle))+'px,0) scale('+(i===1?.62:.87)+')';
    lights[i].style.opacity=opacity;
   });
   raf=requestAnimationFrame(animateOrbit)
 }
 function state(){
   root.classList.toggle('still',still());
   motion.hidden=media.matches;
   motion.style.display=media.matches?'none':'grid';
   motion.textContent=paused?'▶':'Ⅱ';
   motion.title=paused?'Resume decorative motion':'Pause decorative motion';
   motion.setAttribute('aria-label',motion.title);
   $('orbitLights').hidden=still();
   if(still())animations.forEach(a=>a.cancel());
   cancelAnimationFrame(raf);lastTime=0;
   if(visible&&!document.hidden&&!still())raf=requestAnimationFrame(animateOrbit);
   document.querySelector('.stream').style.animationPlayState=visible&&!document.hidden?'running':'paused'
 }
 new IntersectionObserver(([e])=>{visible=e.isIntersecting;state()}).observe(earth);
 document.addEventListener('visibilitychange',state);media.addEventListener('change',state);
 motion.onclick=e=>{e.stopPropagation();paused=!paused;state()};state();
 const scroll=()=>header.classList.toggle('scrolled',scrollY>40);
 scroll();addEventListener('scroll',scroll,{passive:true});
 const observer=new IntersectionObserver(entries=>{
   for(const e of entries)if(e.isIntersecting){
    observer.unobserve(e.target);
    const idx=Array.from(e.target.parentElement.children).indexOf(e.target);
    play(e.target,[{opacity:0,transform:'translateY(18px)'},{opacity:1,transform:'translateY(0)'}],{duration:610,delay:Math.min(2,idx)*55,easing:'cubic-bezier(.2,.8,.22,1)',fill:'backwards'})
   }
 },{rootMargin:'0px 0px 35px 0px'});
 els('main section .panel, #modules .tile, #legal .riskCard').forEach(el=>observer.observe(el));
 let current=null;
 function reset(){if(current)current.classList.remove('glassFocus');current=null}
 document.addEventListener('pointermove',e=>{
   if(e.pointerType!=='mouse'||still())return;
   const target=e.target.closest('.panel,.tile,.tape,.outline,header,.tabs');
   if(target!==current){reset();current=target;target?.classList.add('glassFocus')}
   cancelAnimationFrame(frame);
   if(target)frame=requestAnimationFrame(()=>{
    if(current!==target)return;const rect=target.getBoundingClientRect();
    target.style.setProperty('--gx',(e.clientX-rect.x)+'px');
    target.style.setProperty('--gy',(e.clientY-rect.y)+'px')
   })
 },{passive:true});
 document.documentElement.addEventListener('pointerleave',reset);
 document.addEventListener('click',e=>{
   const b=e.target.closest('.tabs button');if(!b)return;
   play(b,[{transform:'scale(.95)'},{transform:'scale(1.025)'},{transform:'scale(1)'}],{duration:300,easing:'ease-out'});
   const target={ranges:'line',heatTabs:'heat'}[b.parentElement.id];
   if(target)play($(target),[{opacity:.55,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:310,easing:'ease-out'})
 });
})();

