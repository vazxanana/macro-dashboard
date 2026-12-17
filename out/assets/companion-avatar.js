/* Shared animated black-hole avatar. No image downloads, canvas or GPU-heavy effects. */
(function(){
'use strict';
if(window.AureumCompanionAvatar)return;
let uid=0;
function make(saturn){
 const id='acv'+(++uid),a=saturn?'#e0eaff':'#e7c6ff',b=saturn?'#6d8dcb':'#a457ef',c=saturn?'#4b6191':'#6430a1';
 let trails='',stars='';
 // Logarithmic spirals end at the event horizon; dash motion conveys inward flow.
 for(let arm=0;arm<6;arm++){
  let d='';
  for(let i=0;i<=100;i++){const t=i/100,r=47*Math.exp(-1.44*t),ang=arm*Math.PI/3+t*5.35;d+=(i?'L':'M')+(50+r*Math.cos(ang)).toFixed(2)+' '+(50+r*Math.sin(ang)).toFixed(2)+' ';}
  trails+='<path d="'+d+'" fill="none" stroke="'+b+'" stroke-width="1.6" opacity=".32"/><path class="ac-stream" d="'+d+'" fill="none" stroke="'+a+'" stroke-width=".95" stroke-linecap="round" stroke-dasharray="2 8" pathLength="100" style="animation-delay:-'+(arm*.31)+'s"/>';
 }
 for(let i=0;i<18;i++){
  const angle=i*137.508*Math.PI/180,r=35+(i%5)*2.7,x=50+r*Math.cos(angle),y=50+r*Math.sin(angle);
  stars+='<circle class="ac-infall" cx="'+x.toFixed(2)+'" cy="'+y.toFixed(2)+'" r="'+(.45+(i%3)*.22)+'" fill="'+(i%3===0?a:b)+'" style="animation-delay:-'+(i*.23).toFixed(2)+'s"/>';
 }
 return '<svg class="ac-vortex" viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="'+id+'a"><stop offset=".2" stop-color="#050308" stop-opacity=".2"/><stop offset=".44" stop-color="'+c+'" stop-opacity=".42"/><stop offset=".73" stop-color="'+b+'" stop-opacity=".16"/><stop offset="1" stop-color="'+b+'" stop-opacity="0"/></radialGradient><radialGradient id="'+id+'h"><stop offset=".64" stop-color="#020204"/><stop offset=".88" stop-color="#050208"/><stop offset="1" stop-color="'+a+'" stop-opacity=".95"/></radialGradient><linearGradient id="'+id+'d" x1="0" y1="0" x2="1" y2="1"><stop stop-color="'+a+'"/><stop offset=".4" stop-color="'+b+'"/><stop offset=".72" stop-color="'+c+'"/><stop offset="1" stop-color="'+a+'"/></linearGradient></defs><circle cx="50" cy="50" r="49" fill="url(#'+id+'a)"/><g class="ac-swirl">'+trails+stars+'</g><ellipse cx="50" cy="50" rx="33" ry="15" transform="rotate(-24 50 50)" fill="none" stroke="url(#'+id+'d)" opacity=".28" stroke-width="6"/><ellipse cx="50" cy="50" rx="30" ry="12" transform="rotate(-24 50 50)" fill="none" stroke="url(#'+id+'d)" stroke-width="1.1"/><circle cx="50" cy="50" r="12.8" fill="url(#'+id+'h)" stroke="'+b+'" stroke-width=".45"/><path d="M38.4 54.5A12.5 12.5 0 0 0 61.7 45.6" stroke="'+a+'" stroke-width="1.15" fill="none" opacity=".86"/><circle cx="50" cy="50" r="9.8" fill="#020204"/></svg>';
}
window.AureumCompanionAvatar=Object.freeze({make});
})();
