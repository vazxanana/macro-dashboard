/* Companion portraits are inline SVG. Each instance owns its paint servers. */
(function(){
'use strict';
if(window.AureumCompanionAvatar)return;
let uid=0;
function moon(){
 // Atassa is a miniature quasar: a tilted accretion disk around a
 // brilliant core, perpendicular relativistic jets and drifting plasma.
 const id='acv'+(++uid);
 const url=n=>'url(#'+id+n+')';
 const num=n=>n.toFixed(2);
 const rnd=i=>{const v=Math.sin((i+1)*127.1)*43758.5453;return v-Math.floor(v);};
 let rings='',streams='',particles='',flares='';
 for(let i=0;i<31;i++){
  const r=8+i*1.22,ry=r*.35,a=i*.71,span=3.7+rnd(i)*1.8;
  let d='';
  for(let j=0;j<=40;j++){
   const t=a+span*j/40,rr=r+(j/40-.5)*1.4;
   d+=(j?'L':'M')+num(50+rr*Math.cos(t))+' '+num(50+ry*Math.sin(t))+' ';
  }
  const color=i<9?'#f5fbff':i<19?'#8fc9ff':i<26?'#c389a7':'#a96472';
  rings+='<path d="'+d+'" stroke="'+color+'" stroke-width="'+num(.24+rnd(i+31)*.52)+'" opacity="'+num(.18+rnd(i+62)*.52)+'" fill="none" stroke-linecap="round"/>';
  if(i%3===0)streams+='<path class="aq-current" d="'+d+'" stroke="'+(i<19?'#e4faff':'#e2a1ab')+'" stroke-width=".75" stroke-dasharray="3 8 1 14" pathLength="100" opacity=".85" fill="none" style="animation-delay:-'+num(rnd(i+90)*4)+'s"/>';
 }
 for(let i=0;i<34;i++){
  const t=i*2.399963,r=11+rnd(i+140)*32;
  particles+='<circle class="aq-dust" cx="'+num(50+r*Math.cos(t))+'" cy="'+num(50+r*.35*Math.sin(t))+'" r="'+num(.24+rnd(i+180)*.47)+'" fill="'+(i%4===0?'#efa6ad':'#d2ebff')+'" style="animation-delay:-'+num(rnd(i+220)*4)+'s"/>';
 }
 for(let i=0;i<8;i++){
  const x=43+i*2;
  flares+='<path d="M50 50 Q'+x+' 33 '+(50+(i-3.5)*1.4)+' 45" fill="none" stroke="#e2f8ff" stroke-width=".25" opacity=".55"/>';
 }
 return '<svg class="ac-vortex ac-moon ac-quasar" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><defs>'+
 '<radialGradient id="'+id+'neb"><stop stop-color="#81b6ff" stop-opacity=".23"/><stop offset=".42" stop-color="#8faeff" stop-opacity=".12"/><stop offset=".75" stop-color="#b47584" stop-opacity=".07"/><stop offset="1" stop-color="#b47584" stop-opacity="0"/></radialGradient>'+
 '<radialGradient id="'+id+'disk"><stop offset="0" stop-color="#fff6dc" stop-opacity=".98"/><stop offset=".2" stop-color="#f2f9ff" stop-opacity=".9"/><stop offset=".43" stop-color="#a9d8ff" stop-opacity=".72"/><stop offset=".65" stop-color="#6c8bc9" stop-opacity=".32"/><stop offset=".82" stop-color="#a86582" stop-opacity=".37"/><stop offset="1" stop-color="#b66e80" stop-opacity="0"/></radialGradient>'+
 '<radialGradient id="'+id+'core"><stop stop-color="#fffef4"/><stop offset=".19" stop-color="#fff5cf" stop-opacity=".99"/><stop offset=".42" stop-color="#d8efff" stop-opacity=".74"/><stop offset="1" stop-color="#5baaff" stop-opacity="0"/></radialGradient>'+
 '<linearGradient id="'+id+'jet" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#459dff" stop-opacity="0"/><stop offset=".37" stop-color="#78caff" stop-opacity=".64"/><stop offset=".5" stop-color="#f4fbff"/><stop offset=".63" stop-color="#78caff" stop-opacity=".64"/><stop offset="1" stop-color="#459dff" stop-opacity="0"/></linearGradient>'+
 '<linearGradient id="'+id+'fade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="white" stop-opacity="0"/><stop offset=".17" stop-color="white" stop-opacity=".75"/><stop offset=".5" stop-color="white"/><stop offset=".83" stop-color="white" stop-opacity=".75"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient>'+
 '<mask id="'+id+'mask"><rect width="100" height="100" fill="'+url('fade')+'"/></mask>'+
 '</defs>'+
 '<circle class="aq-nebula" cx="50" cy="50" r="48" fill="'+url('neb')+'"/>'+
 '<g class="aq-jets" mask="'+url('mask')+'">'+
 '<path d="M49 49 Q47 29 44 1 L56 1 Q53 29 51 49 M49 51 Q47 71 44 99 L56 99 Q53 71 51 51" fill="'+url('jet')+'" opacity=".27"/>'+
 '<path d="M49.7 50 Q48.2 19 48 0 L52 0 Q51.8 19 50.3 50 Q51.8 81 52 100 L48 100 Q48.2 81 49.7 50Z" fill="'+url('jet')+'"/>'+
 '<path d="M50 1L50 99" stroke="#f2fcff" stroke-width=".68" opacity=".95"/>'+
 '<path class="aq-jet-travel" d="M50 50L50 0M50 50L50 100" fill="none" stroke="#fff" stroke-width="1.1" stroke-dasharray="1.7 9.5" pathLength="100"/>'+
 '<path class="aq-jet-twist" d="M50 50 C56 39 44 31 50 20S56 10 50 0 M50 50 C44 61 56 69 50 80S44 90 50 100" fill="none" stroke="#a2ddff" stroke-width=".34" opacity=".76"/>'+
 '</g>'+
 '<g transform="rotate(-17 50 50)">'+
 '<ellipse cx="50" cy="50" rx="47" ry="18.7" fill="'+url('disk')+'"/>'+
 '<ellipse cx="50" cy="50" rx="45" ry="16.8" fill="none" stroke="#ad7188" stroke-width="1.9" opacity=".23"/>'+
 '<g class="aq-disk-spin">'+rings+streams+particles+'</g>'+
 '<ellipse class="aq-inner-ring" cx="50" cy="50" rx="17" ry="6.2" fill="none" stroke="#d8f3ff" stroke-width="1.5" opacity=".82"/>'+
 '<path d="M7 50 A43 15 0 0 0 93 50" fill="none" stroke="#ce8d9e" stroke-width=".7" opacity=".54"/>'+
 '</g>'+
 '<g class="aq-core"><circle cx="50" cy="50" r="14" fill="'+url('core')+'"/><g>'+flares+'</g>'+
 '<circle cx="50" cy="50" r="3.3" fill="#fffae3"/><circle cx="50" cy="50" r="1.65" fill="#fff"/>'+
 '<path d="M50 40L50 60M42 50L58 50" stroke="#ecf9ff" stroke-width=".35" opacity=".78"/></g>'+
 '<g class="ac-eyes aq-eyes" fill="#112f50"><ellipse class="ac-eye-left" cx="48.6" cy="49.6" rx=".57" ry=".82"/><ellipse class="ac-eye-right" cx="51.4" cy="49.6" rx=".57" ry=".82"/></g>'+
 '</svg>';
}
function ringedSaturn(){
 const id='acs'+(++uid);
 // Draw the back and front halves separately so the planet occludes the rear arcs.
 function rings(front){
  const sweep=front?0:1;
  return '<g class="ac-disk" transform="rotate(-24 50 50)" fill="none" stroke="url(#'+id+'ring)">'+
   '<path d="M10 50A40 14 0 0 '+sweep+' 90 50" stroke-width="4.8"/>'+
   '<path d="M14 50A36 11 0 0 '+sweep+' 86 50" stroke-width="1.4" opacity=".8"/>'+
   '<path d="M5 50A45 16 0 0 '+sweep+' 95 50" stroke-width=".9"/></g>';
 }
 return '<svg class="ac-saturn-rings" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><defs>'+
  '<linearGradient id="'+id+'ring" gradientUnits="userSpaceOnUse" x1="5" x2="95">'+
  '<stop stop-color="#94652e"/><stop offset=".21" stop-color="#ffedbc"/><stop offset=".52" stop-color="#c68e45"/>'+
  '<stop offset=".81" stop-color="#ffe5a3"/><stop offset="1" stop-color="#9f713d"/></linearGradient>'+
  '<radialGradient id="'+id+'body" cx=".32" cy=".2" r=".84">'+
  '<stop stop-color="#6a7484"/><stop offset=".36" stop-color="#242935"/><stop offset=".82" stop-color="#080910"/><stop offset="1" stop-color="#393440"/></radialGradient>'+
  '</defs>'+rings(false)+
  '<g class="ac-core"><circle cx="50" cy="50" r="27" fill="url(#'+id+'body)" stroke="#080910" stroke-width="1"/>'+
  '<g class="ac-eyes" fill="#fcfdff">'+
  '<g class="ac-eye-left"><path class="ac-eye-light" d="M32 43Q43 44 47 51Q36 53 32 43Z"/></g>'+
  '<g class="ac-eye-right"><path class="ac-eye-light" d="M68 43Q57 44 53 51Q64 53 68 43Z"/></g>'+
  '</g></g>'+rings(true)+'</svg>';
}
function make(saturn){
 if(saturn==='atassa')return moon();
 if(saturn)return ringedSaturn();
 const id='acv'+(++uid),a='#f4dcff',b='#b36cff',c='#702bce',hot='#ff9df3';
 let trails='',stars='',dust='',filaments='',eddies='';
 const pt=(r,t)=>[(50+r*Math.cos(t)).toFixed(2),(50+r*Math.sin(t)).toFixed(2)].join(' ');
 function spiral(offset,start,end,turns,stretch=1){
  let d='';for(let i=0;i<=84;i++){const t=i/84,r=start*Math.pow(end/start,t),ang=offset+t*turns;d+=(i?'L':'M')+(50+r*Math.cos(ang)).toFixed(2)+' '+(50+stretch*r*Math.sin(ang)).toFixed(2)+' ';}return d;
 }
 // Core six plasma streams: curved wakes, glowing edges and fast inward knots.
 for(let arm=0;arm<6;arm++){
  const d=spiral(arm*Math.PI/3,47,10.8,5.8);
  trails+='<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="4.8" opacity=".19"/><path d="'+d+'" fill="none" stroke="'+b+'" stroke-width="1.6" opacity=".62"/><path class="ac-stream" d="'+d+'" fill="none" stroke="'+a+'" stroke-width=".95" stroke-linecap="round" stroke-dasharray="1.2 3.8 3.5 11.5" pathLength="100" style="animation-delay:-'+(arm*.31)+'s"/>';
  const w=spiral(arm*Math.PI/3+.19,44,12.2,5.8);
  filaments+='<path class="ac-filament" d="'+w+'" fill="none" stroke="'+hot+'" stroke-width=".4" stroke-dasharray="2 5 12 9" pathLength="100" style="animation-delay:-'+(arm*.47)+'s"/>';
  // A second, more tightly curled stream layer gives the disk visible depth.
  eddies+='<path d="'+spiral(arm*Math.PI/3+.54,32,11.7,7.4,.74)+'" fill="none" stroke="'+b+'" stroke-width=".75" stroke-dasharray="1 2" opacity=".57"/>';
 }
 for(let i=0;i<18;i++){
  const angle=i*137.508*Math.PI/180,r=35+(i%5)*2.7;
  const xy=pt(r,angle).split(' '),tail=pt(r+2.4,angle-.085);
  stars+='<g class="ac-infall" style="animation-delay:-'+(i*.23).toFixed(2)+'s"><path d="M'+tail+' L'+xy.join(' ')+'" stroke="'+b+'" stroke-width=".55" stroke-linecap="round" opacity=".7"/><circle cx="'+xy[0]+'" cy="'+xy[1]+'" r="'+(.45+(i%3)*.22)+'" fill="'+(i%3===0?hot:a)+'"/></g>';
 }
 // A bounded cloud of fine dust, independently collapsing into the event horizon.
 for(let i=0;i<36;i++){
  const ang=i*2.39996323,r=25+(i*17%23),xy=pt(r,ang).split(' ');
  dust+='<circle class="ac-dust" cx="'+xy[0]+'" cy="'+xy[1]+'" r="'+(.18+(i%5)*.085)+'" fill="'+(i%4===0?hot:b)+'" style="animation-delay:-'+(i*.137).toFixed(2)+'s"/>';
 }
 return '<svg class="ac-vortex" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><defs>'+
 '<radialGradient id="'+id+'a"><stop offset="0" stop-color="#020204" stop-opacity="0"/><stop offset=".3" stop-color="'+c+'" stop-opacity=".22"/><stop offset=".43" stop-color="'+b+'" stop-opacity=".32"/><stop offset=".66" stop-color="'+c+'" stop-opacity=".19"/><stop offset="1" stop-color="'+b+'" stop-opacity="0"/></radialGradient>'+
 '<radialGradient id="'+id+'h"><stop offset=".64" stop-color="#010103"/><stop offset=".88" stop-color="#020105"/><stop offset="1" stop-color="'+a+'" stop-opacity=".98"/></radialGradient>'+
 '<radialGradient id="'+id+'r"><stop offset=".3" stop-color="'+hot+'" stop-opacity="0"/><stop offset=".57" stop-color="'+b+'" stop-opacity=".72"/><stop offset=".72" stop-color="'+c+'" stop-opacity=".18"/><stop offset="1" stop-color="'+c+'" stop-opacity="0"/></radialGradient>'+
 '<linearGradient id="'+id+'d" x1="0%" y1="10%" x2="100%" y2="90%"><stop stop-color="'+hot+'"/><stop offset=".23" stop-color="'+a+'"/><stop offset=".5" stop-color="'+c+'" stop-opacity=".38"/><stop offset=".74" stop-color="'+b+'"/><stop offset="1" stop-color="'+a+'"/></linearGradient>'+
 '</defs>'+
 '<g class="ac-vortex-field">'+
 '<circle class="ac-corona" cx="50" cy="50" r="49" fill="url(#'+id+'a)"/>'+
 '<g class="ac-tides" fill="none" stroke="'+b+'"><ellipse cx="50" cy="50" rx="46" ry="24" transform="rotate(-28 50 50)" stroke-width=".32" stroke-dasharray="1 5" opacity=".5"/><ellipse cx="50" cy="50" rx="41" ry="33" transform="rotate(34 50 50)" stroke-width=".25" opacity=".38"/></g>'+
 '<g class="ac-ripple-field" fill="none" stroke="'+a+'" stroke-width=".45"><circle class="ac-ripple" cx="50" cy="50" r="46"/><circle class="ac-ripple ac-ripple-late" cx="50" cy="50" r="46"/></g>'+
 '<g class="ac-swirl">'+trails+'<g class="ac-filament-field">'+filaments+'</g>'+stars+'</g>'+
 '<g class="ac-dust-field">'+dust+'</g>'+
 '<g class="ac-eddies">'+eddies+'</g>'+
 // Distinct rear and foreground disk arcs curve around the silhouette, simulating gravitational lensing.
 '<circle class="ac-inner-halo" cx="50" cy="50" r="25" fill="url(#'+id+'r)"/>'+
 '<g class="ac-disk" transform="rotate(-24 50 50)" fill="none" stroke="url(#'+id+'d)"><ellipse cx="50" cy="50" rx="37" ry="14" opacity=".2" stroke-width="6"/><ellipse cx="50" cy="50" rx="34" ry="12.8" opacity=".68" stroke-width="2.8"/><ellipse cx="50" cy="50" rx="34" ry="12.8" opacity=".95" stroke-width=".68"/><path class="ac-disk-current" d="M16 50A34 12.8 0 1 1 84 50A34 12.8 0 1 1 16 50" stroke-width="1.5" stroke-dasharray="3 16 5 10" pathLength="100"/></g>'+
 '<path class="ac-lens" d="M23 47Q28 22 50 26Q72 23 77 47" stroke="'+b+'" stroke-width="1.5" opacity=".48" fill="none"/><path d="M29 42Q50 23 71 42" stroke="'+a+'" stroke-width=".6" opacity=".8" fill="none"/>'+
 '</g><g class="ac-core">'+
 '<circle cx="50" cy="50" r="13.8" fill="url(#'+id+'h)" stroke="'+b+'" stroke-width=".62"/>'+
 '<circle class="ac-photon" cx="50" cy="50" r="13.9" fill="none" stroke="'+a+'" stroke-width="1.4" stroke-dasharray="20 67.34" transform="rotate(-22 50 50)"/>'+
 '<circle cx="50" cy="50" r="11.4" fill="#010103"/>'+
 // The eyes remain upright while the accretion disk rotates around them.
 '<g class="ac-eyes" stroke-linecap="round" stroke-linejoin="round"><g class="ac-eye-left"><path d="M41.6 46.5Q45.2 44.7 47.8 47.6L47.2 51Q44.7 53.8 42.3 51Z" fill="'+b+'" opacity=".22" stroke="'+b+'" stroke-width="2.5"/><path class="ac-eye-light" d="M41.9 46.6Q45.1 45.3 47.6 47.6L47 50.8Q44.7 53 42.5 50.7Z" fill="'+a+'"/><path d="M44.7 47.6L44.9 50.4" stroke="'+c+'" stroke-width=".95"/></g><g class="ac-eye-right"><path d="M52.2 47.6Q54.8 44.7 58.4 46.5L57.7 51Q55.3 53.8 52.8 51Z" fill="'+b+'" opacity=".22" stroke="'+b+'" stroke-width="2.5"/><path class="ac-eye-light" d="M52.4 47.6Q54.9 45.3 58.1 46.6L57.5 50.7Q55.3 53 53 50.8Z" fill="'+a+'"/><path d="M55.1 47.6L55.3 50.4" stroke="'+c+'" stroke-width=".95"/></g></g>'+

 '</g><g class="ac-vortex-foreground">'+
 '<path class="ac-front-lens" d="M19 63Q50 70 81 37" fill="none" stroke="'+b+'" stroke-width="1.6" opacity=".37"/>'+
 '<path d="M24 62Q31 62 36 60M64 42Q73 38 78 34" fill="none" stroke="'+hot+'" stroke-width=".8" stroke-linecap="round" opacity=".8"/>'+
 '<g class="ac-flare" stroke="'+a+'" fill="none" stroke-linecap="round"><path d="M10 69L38 56M62 44L90 31" stroke-width=".65" opacity=".68"/><path d="M15 67L38 56M62 44L85 33" stroke-width=".23"/></g>'+
 '<g class="ac-sparks" stroke="'+hot+'" stroke-width=".5" stroke-linecap="round"><path d="M33 27l-1.3 -2.4 1.5 .6 -1.2 -2.8M74 57l3.3 .8 -1 .8 3.1 .7M39 77l-.4 3.7 -1.3 -1.1 -.6 3.4"/></g></g></svg>';
}
// A shared, local-only mood controller. Cosmetic reactions never execute a workspace command.
const personalities={
 hyperion:{idle:'Watching the void',curious:'Tracking you',happy:'Gravity ripple',thinking:'Accreting information',success:'Gravity surge',error:'Unstable field',sleeping:'Dormant singularity',greeting:'The void awakens',greet:'Hyperion online. Ready to explore the unknown.'},
 saturn:{idle:'Stable orbit',curious:'Adjusting orbit',happy:'Celestial harmony',thinking:'Mapping the orbital field',success:'Constellation aligned',error:'Orbit disrupted',sleeping:'Resting in orbit',greeting:'Rings illuminated',greet:'Saturn online. Let us bring order to your research.'},
 atassa:{idle:'Steady plasma',curious:'Tracking your signal',happy:'Plasma flare',thinking:'Energising the jets',success:'Quasar burst',error:'Energy fluctuation',sleeping:'Low-energy pulse',greeting:'Quasar awakening',greet:'Atassa online. Ready to explore the ICT desk.'}
};
// SVG coordinates follow the 100-unit avatar. Keep the centre clear for the eyes.
function sky(svg,kind){
 const draw=(parent,tag,attrs)=>{
  const n=document.createElementNS(svg.namespaceURI,tag);
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
  parent.append(n);return n;
 };
 const layer=draw(svg,'g',{class:'ac-sky','aria-hidden':'true',fill:'none',stroke:'currentColor','stroke-linecap':'round'});
 const arc=(parent,d,cls,width=1)=>draw(parent,'path',{d,class:cls,'stroke-width':width,pathLength:100});
 if(kind==='saturn'){
  // Two moons track a tilted ellipse. The rear arc passes behind the luminous core.
  const orbit=draw(layer,'g',{transform:'rotate(-24 50 50)'});
  const track='M5 50A45 16 0 1 1 95 50A45 16 0 1 1 5 50';
  arc(orbit,track,'ac-rail',.55);
  for(const offset of [0,57]){
   const moon=draw(orbit,'g',{class:'ac-satellite',style:'--phase:'+offset});
   arc(moon,track,'ac-tail',1.65);
   arc(moon,track,'ac-pearl',offset?2.7:4);
  }
  arc(orbit,'M7 54Q26 75 78 62','ac-glint',1.25);
 }else if(kind==='atassa'){
  // Paired magnetic arcs return to the axis above and below the quasar.
  for(const angle of [0,180]){
   const pole=draw(layer,'g',{transform:'rotate('+angle+' 50 50)'});
   for(const side of [-1,1]){
    const d='M50 7Q'+(50+side*2)+' 21 '+(50+side*14)+' 25T'+(50+side*26)+' 43';
    arc(pole,d,'ac-rail',.6);
    arc(pole,d,'ac-plasma-arc',1.25);
   }
   arc(pole,'M50 39L50 5','ac-outflow',2.2);
  }
 }else{
  const well=draw(layer,'g',{class:'ac-well'});
  for(let i=0;i<3;i++){
   const arm=draw(well,'g',{transform:'rotate('+(i*120)+' 50 50)'});
   const d='M3 47C5 12 54 1 72 26S65 74 47 67';
   arc(arm,d,'ac-rail',.6);arc(arm,d,'ac-gravity-line',1.5);
  }
  arc(layer,'M15 50A35 35 0 1 1 85 50A35 35 0 1 1 15 50','ac-rim',1.05);
 }
 const burst=draw(layer,'g',{class:'ac-sky-stars'});
 for(const [x,y,size] of [[17,28,1],[77,20,.75],[87,65,1],[28,82,.65]]){
  draw(burst,'path',{transform:'translate('+x+' '+y+') scale('+size+')',d:'M0 -6Q.6 -.6 4 0Q.6 .6 0 6Q-.6 .6 -4 0Q-.6 -.6 0 -6',fill:'currentColor',stroke:'none'});
 }
 draw(layer,'circle',{class:'ac-wave',cx:50,cy:50,r:41,'stroke-width':1.4});
}
// The Astraea desk keeps the existing scrolling body as the transcript owner.
// Moving, rather than cloning, the controls preserves their listeners, drafts and private vault.
function mountSaturnDesk(root,pet,panel,mood){
 if(root.id!=='hyperionPanel'||root.dataset.companion!=='saturn')return ()=>{};
 const body=panel.querySelector('.pet-body'),form=panel.querySelector('#hyperionForm'),footer=panel.querySelector('.pet-footer');
 const context=panel.querySelector('#hyperionContext'),actions=panel.querySelector('.pet-actions'),status=panel.querySelector('#hyperionStatus');
 if(!body||!form||!footer||!context||!actions||!status)return ()=>{};
 const desktop=window.matchMedia('(min-width:961px) and (min-height:620px)');
 const make=(tag,cls)=>Object.assign(document.createElement(tag),{className:cls});
 const tools=make('div','saturn-desk-tools'),line=make('div','saturn-desk-line'),composer=make('div','saturn-desk-composer');
 const more=make('details','saturn-desk-more'),summary=make('summary','saturn-desk-summary'),options=make('div','saturn-desk-options');
 const extra=make('div','saturn-desk-extra');
 const core=new Set(['petDiagnoseRun','petRunReviewedPine']);
 const secondary=[...actions.children].filter(b=>!core.has(b.id)&&b.dataset.prompt!=='Review Pine locally'&&b.dataset.prompt!=='What should we do next?');
 const repair=panel.querySelector('#petDebugOpen');if(repair)secondary.push(repair);
 summary.textContent='Tools & pet';more.append(summary,options);line.append(more);tools.append(line);options.append(extra);
 const destinations=[[context,line],[actions,tools],[status,tools],[form,composer],[footer,composer],[mood,options],...secondary.map(b=>[b,extra])];
 const slots=destinations.map(([node,to])=>{const home=document.createComment('Saturn mobile layout');node.before(home);return {node,to,home};});
 let active=false;
 function apply(){
  if(active===desktop.matches)return;
  const focused=document.activeElement,wasTail=body.scrollHeight-body.scrollTop-body.clientHeight<=24;
  active=desktop.matches;
  if(active){
   body.before(tools);body.after(composer);
   slots.forEach(({node,to})=>{if(node===context)to.prepend(node);else to.append(node);});
   body.setAttribute('tabindex','0');body.setAttribute('role','region');body.setAttribute('aria-label','Conversation and response details');
   panel.dataset.saturnDesk='true';
  }else{
   more.open=false;
   slots.forEach(({node,home})=>home.after(node));tools.remove();composer.remove();
   body.removeAttribute('tabindex');body.removeAttribute('role');body.removeAttribute('aria-label');delete panel.dataset.saturnDesk;
  }
  if(focused?.isConnected&&panel.contains(focused)&&focused.offsetParent)focused.focus({preventScroll:true});
  if(wasTail&&!panel.hidden)requestAnimationFrame(()=>{body.scrollTop=body.scrollHeight;});
 }
 function closeFocus(){requestAnimationFrame(()=>{if(active&&panel.hidden&&document.activeElement===document.body)pet.focus({preventScroll:true});});}
 function escape(e){
  if(!active||e.key!=='Escape'||e.defaultPrevented)return;
  const expanded=panel.querySelector('.ac-vault-bar [aria-expanded=true]');
  if(more.open){more.open=false;summary.focus({preventScroll:true});}
  else if(expanded&&!expanded.disabled){expanded.click();expanded.focus({preventScroll:true});}
  else{pet.click();pet.focus({preventScroll:true});}
  e.preventDefault();e.stopPropagation();
 }
 extra.addEventListener('click',e=>{
  const button=e.target.closest('button:not(:disabled)');if(!active||!button)return;
  more.open=false;
  if(!panel.hidden)panel.querySelector(button===repair?'#petRepairTarget':'#hyperionPrompt')?.focus({preventScroll:true});
 });
 const close=panel.querySelector('#hyperionClose');close?.addEventListener('click',closeFocus);
 panel.addEventListener('keydown',escape);desktop.addEventListener('change',apply);apply();
 return ()=>{close?.removeEventListener('click',closeFocus);panel.removeEventListener('keydown',escape);desktop.removeEventListener('change',apply);};
}
/* Explicit audition before speech. No microphone, remote synthesis or saved transcripts. */
function pronounceMarkets(value){
 return value?.replace(/(?:(?:eur|gbp|xag|xau)\/?usd|nas100|spx500|dxy|nq)(?![\w/]|\.\w)/gi,(raw,index,text)=>index && /[\w/@.]/.test(text[index-1]) ? raw : ({
  EURUSD:'euro dollar',GBPUSD:'pound dollar',XAUUSD:'gold against the dollar',XAGUSD:'silver against the dollar',
  NAS100:'Nasdaq 100',SPX500:'S and P 500',DXY:'the dollar index',NQ:'N Q'
 })[raw.toUpperCase().replace('/','')]);
}
function pronounceStudies(value){
 return value?.replace(/(ema|sma|wma|hma|atr|rsi) ([1-9]\d{0,2}(?:\/[1-9]\d{0,2}){1,7})(?![\w/]|\.\d)/gi,(all,type,periods,index,text)=>{
  if(index && /[\w./@]/.test(text[index-1]))return all;
  const list=periods.split('/'),last=list.pop();
  return type+' '+list.join(', ')+' and '+last;
 }).replace(/\b(ema|sma|wma|hma|rsi|atr|vwap)(s?)\b/gi,(_,raw,plural)=>{
  const name=raw.toUpperCase();
  if(name==='ATR')return 'average true range'+plural.toLowerCase();
  if(name==='VWAP')return 'vee wap'+plural.toLowerCase();
  return name.split('').join(' ')+(plural?'s':'');
 });
}
function spokenFrames(value){
 // Read the endpoints of quoted chart ranges together, leaving minus signs alone.
 value=value.replace(/\b(support|resistance|range|zone|demand|supply|levels?)((?: at| is| from| zone)?[: ]+\$?[\d,]+(?:\.\d+)?)\s*–\s*(?=\$?\d)/gi,'$1$2 to ');
 // Read chart ladders as a list. Uppercase M after a number can mean millions.
 const frame='(?:[MH][1-9]\\d{0,2}|[DW]1|[1-9]\\d{0,2}[mhH]|1[dDwW])';
 return value.replace(new RegExp(frame+'(?:/'+frame+')*(?![\\w/])','g'),(group,index,text)=>{
  if(index && /[\w.$@/]/.test(text[index-1]))return group;
  const parts=group.split('/');
  if(parts.length===1&&/^[DW]1$/.test(group)&&!/\b(?:chart|timeframe|interval|candle|trend|bias|structure|pullback|moving|cycle|levels?)s?\b/i.test(text))return group;
  const modifier=/^[- ](?:chart|candle|timeframe|interval|bar)\b/i.test(text.slice(index+group.length));
  return parts.map(part=>{
   const n=Number(part.replace(/\D/g,''));
   const unit=({m:'minute',h:'hour',d:'day',w:'week'})[part.replace(/\d/g,'').toLowerCase()];
   return n+' '+unit+(n===1||modifier?'':'s');
  }).join(' and ');
 });
}
function briefLine(line){
 const text=line.trim();
 const clean=text.replace(/^(?:[-•*]|\d{1,2}[.)])\s+/,'');
 if(!clean||/(?:[{}]|^(?:\/\/|@|import |const |def |var |strategy\.|plot\())/.test(clean))return '';
 if(text.includes(';')){
  // Only read semicolon-separated rows when every field is a chart quote.
  const fields=clean.split(';').map(s=>s.trim().replace(/\.$/,''));
  const quote=/^(?:gold|silver|oil|bitcoin|nas100|xau\/?usd|eur\/?usd|gbp\/?usd|price|support|resistance|(?:previous |session )?(?:high|low)|open|close|level)(?: at | is |: ?| )\$?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/i;
  if(!fields.every(field=>quote.test(field)))return '';
  return fields.join('. ')+'.';
 }
 return clean!==text&&!/[.!?]$/.test(clean)?clean+'.':clean;
}
function spokenBrief(value){
 const words=String(value||'').slice(0,5000)
  .replace(/```[\s\S]*?(?:```|$)/g,' The code is in the chat. ')
  .replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/https?:\/\/\S+/gi,'the link in chat')
  .split('\n').map(briefLine).filter(Boolean).join(' ')
  .replace(/[*_#`]/g,'').replace(/\s*[·|]\s*/g,', ')
  .replace(/^.*$/,pronounceMarkets).replace(/^.*$/,pronounceStudies)
  .replace(/^.*$/,spokenFrames)
  .replace(/(-?\d+(?:\.\d+)?)%/g,'$1 percent').replace(/\s+/g,' ').trim();
 const parts=words.match(/.+?(?:[.!?](?=\s|$)|$)/g)||[];
 const more=' There’s more in the chat.';
 let brief='';
 for(const part of parts.slice(0,3)){
  const length=brief.length+part.length;
  if(length>330||brief&&length<words.length&&length+more.length>330)break;
  brief+=part;
 }
 if(!brief)return 'I’ve left the details in the chat for you.';
 return brief+(brief.length<words.length&&brief.length+more.length<=330?more:'');
}
function mountVoice(root,panel,badge){
 const synth=window.speechSynthesis;
 const make=(tag,caption)=>{const el=document.createElement(tag);el.textContent=caption||'';return el;};
 const button=(caption,handler)=>{const b=make('button',caption);b.type='button';b.onclick=handler;return b;};
 const box=make('details'),summary=make('summary','Voice'),controls=make('div'),note=make('small');
 box.className='ac-voice';note.setAttribute('role','status');box.append(summary,controls,note);badge.append(box);
 const neural=window.AureumNeural?.create();
 const native=!!(synth&&window.SpeechSynthesisUtterance);
 if(!native&&!neural){note.textContent='This browser has no voice support. Chat is still available.';return;}
 let voices=[],auditioned='',active=null,timer,enabled=false,latest='',scheduled,automaticText=null;
 const select=make('select'),pace=make('select');
 select.setAttribute('aria-label','On-device English voice');pace.setAttribute('aria-label','Speaking speed');
 for(const [label,speed] of [['Relaxed','0.9'],['Natural','1'],['Brisk','1.1']])pace.add(new Option(label,speed));
 pace.value='1';
 const preview=button('Preview',()=>speak('Hey, it’s '+({saturn:'Saturn',hyperion:'Hyperion',atassa:'Atassa'}[root.dataset.companion]||'me')+'. Let’s take a look together. What would you like to work on first?',true));
 const auto=button('Speak replies',()=>{enabled=!enabled;if(!enabled)stop();sync();});
 let latestSlow=false,automaticSlow=false;
 const replay=button('Read latest',()=>speak(latest,false,latestSlow));
 const interrupt=button('Stop voice',()=>{stop();sync();});
 (panel.querySelector("header")||badge).prepend(interrupt);interrupt.className="ac-voice-stop";controls.append(select,pace,preview,auto,replay);
 let packBusy=false,packGeneration=0,pack,removePack,packInfo,importVoice,restorePack,packLoad;
 const neuralId=()=>select.value.startsWith('kokoro:')?select.value.slice(7):null;
 if(neural){
  function loadPack(file=null,cachedOnly=false){
   if(cachedOnly&&packBusy)return packLoad;
   const pending=preparePack(file,cachedOnly);
   packLoad=pending;
   const clear=()=>{if(packLoad===pending)packLoad=null;};
   pending.then(clear,clear);
   return pending;
  }
  async function preparePack(file,cachedOnly){
   if(cachedOnly&&(packBusy||neural.ready()||!neural.installCached))return;
   if(packBusy){packGeneration++;packBusy=false;neural.dispose();pack.textContent='Load neural voices · 120 MB';sync('Loading stopped.');return;}
   const generation=++packGeneration;
   change();packBusy=true;pack.textContent='Cancel download';sync();
   try{
    const install=cachedOnly?neural.installCached:neural.install;
    await install(bytes=>{
     if(generation===packGeneration)note.textContent=bytes===null?'Starting local speech…':'Preparing voice pack · '+Math.floor(bytes/1000000)+' of 120 MB';
    },file);
    if(generation!==packGeneration)return;
    packBusy=false;refresh();select.value='kokoro:bm_george';change();
    if(file)try{localStorage.setItem('aureum.pet.voice.natural.v1.'+(root.dataset.companion||'pet'),'bm_george');}catch{}
    sync(neural.cached()?'George is ready. Preview his voice before enabling replies.':'Voice ready for this page. Storage unavailable for offline reuse.');
   }catch(e){
    if(generation!==packGeneration)return;
    packBusy=false;pack.textContent='Retry neural voices · 120 MB';sync(file?'Couldn’t verify or open the local Saturn voice pack.':'Couldn’t load the voice pack. Check your connection and available memory.');
   }
  }
  restorePack=()=>loadPack(null,true);
  pack=button('Load neural voices · 120 MB',()=>loadPack());
  importVoice=button('Open downloaded voice pack',()=>{
   if(packBusy||neural.ready())return;
   const input=document.createElement('input');
   input.type='file';input.accept='.saturnvoice';
   input.onchange=()=>{
    const file=input.files?.[0];
    if(!file||packBusy||neural.ready()||!root.isConnected)return;
    neural.wake();loadPack(file);
   };
   input.click();
  });
  removePack=button('Remove voice pack',async()=>{
   packGeneration++;packBusy=false;change();
   try{localStorage.removeItem('aureum.pet.voice.natural.v1.'+(root.dataset.companion||'pet'));localStorage.removeItem('aureum.pet.voice.natural.v1');}catch{}
   try{await neural.remove();refresh();sync('Local pack removed.');}
   catch{refresh();sync('Voice stopped. Browser storage could not be cleared.');}
  });
  packInfo=make('small','Optional Kokoro voices · English. Downloads public files from Hugging Face and jsDelivr. Speech stays on this device.');
  pack.className='ac-neural-load';removePack.hidden=true;controls.append(pack,importVoice,removePack,packInfo);
 }
 function sync(info){
  if(neural){pack.hidden=neural.ready();importVoice.hidden=packBusy||neural.ready();removePack.hidden=packBusy;if(!packBusy)pack.textContent='Load neural voices · 120 MB';}
  const ready=!!auditioned&&auditioned===select.value;
  summary.textContent=enabled?'Voice on':'Voice';
  preview.disabled=packBusy||!select.value;select.disabled=pace.disabled=packBusy;auto.disabled=!ready;replay.disabled=!ready||!latest;
  auto.setAttribute('aria-pressed',String(enabled));interrupt.hidden=!active;
  root.dataset.speaking=String(!!active);
  if(packBusy&&!info)return;
  note.textContent=info||(!select.value&&neural?'Load the neural voice pack to preview George, Michael or Heart.':!select.value?'No local English voice found. Install a natural voice on your device, then reopen Voice.':!ready?(/natural|premium|enhanced|neural|studio/i.test(select.selectedOptions[0]?.textContent||'')?'Preview this enhanced voice before enabling.':'Standard local voice. Preview first. For more natural speech, install a neural voice.'):enabled?'New replies will be spoken while chat is open.':'Choose Speak replies to enable voice for this page.');
 }
 function cancelReply(){
  const pending=scheduled;
  scheduled=null;
  if(!pending)return;
  pending.link=null;
  clearTimeout(pending.timer);
  if(pending.frame!=null)window.cancelAnimationFrame?.(pending.frame);
 }
 function stop(){
  automaticText=null;startupLink=null;cancelReply();clearTimeout(timer);
  if(active){const local=active.neural;active=null;if(local)neural.stop();else synth.cancel();}
  sync();
 }
 // Keep only recent numeric onset samples in memory. An engine start event
 // measures playback startup, not microphone capture or sound at the speaker.
 let samples=[],sampleEpoch=0,startupLink=null,notifyClear=null;
 const privateStarts=new WeakSet();
 const clock=()=>window.performance?.now?.()??Date.now();
 function forgetTimings(notify=true){
  const clear=notifyClear;
  samples=[];sampleEpoch++;startupLink=notifyClear=null;
  if(scheduled)scheduled.link=null;
  if(notify&&clear)try{clear();}catch{}
 }
 function recent(at){return samples.filter(s=>at>=s.at&&at-s.at<600000);}
 function trackStart(queued,engine,token,link){
  if(queued==null)return;
  const submitted=clock(),epoch=sampleEpoch;
  startupLink=link;
  let recorded=false;
  return ()=>{
   if(recorded||epoch!==sampleEpoch||active!==token)return;
   recorded=true;
   const at=clock();
   const changes=observer.takeRecords?.();if(changes?.length)observeVisibility(changes);
   if(active!==token||epoch!==sampleEpoch)return;
   const observerLink=startupLink;startupLink=null;
   if(!enabled||panel.hidden||root.hidden||document.hidden||!root.isConnected||privateStarts.has(token))return;
   if(!(queued<=submitted&&submitted<=at&&at-queued<=120000))return;
   samples=recent(at).slice(-9);
   const wait=Math.round(submitted-queued),total=Math.round(at-queued);
   samples.push({at,engine,wait,total});
   // Synchronous numeric handoff only. Neither the utterance nor an
   // external callback is retained with a sample.
   if(observerLink?.onClear)notifyClear=observerLink.onClear;
   if(observerLink?.onStart)try{observerLink.onStart({engine,wait,total});}catch{}
  };
 }
 function timing(raw){
  if(root.dataset.companion!=='saturn'||typeof raw!=='string'||raw.length>100)return null;
  let q=raw.toLowerCase().trim().replace(/^(?:please |can you |could you )/,'').replace(/[.!?]+$/,'').replace(/ please$/,'');
  // Reserve unqualified voice timings for the troubleshooting conversation,
  // where observations are reported by the user and include listening time.
  if(!/\b(?:playback|local|speech|last voice delay|voice latency)\b/.test(q))return null;
  if(/^(?:clear|forget|delete) (?:my |the )?(?:local )?(?:voice|speech|playback) timings$/.test(q)){
   if(/[?？]\s*$/.test(raw)||/^(?:can|could) you /i.test(raw.trim()))return 'This would clear recent local playback timings. Nothing changed.';
   forgetTimings();return 'I cleared the local playback timings.';
  }
  q=q.replace(/\blocal /,'');
  const compare=/^compare (?:my |the )?(?:last two |recent )?(?:voice|speech|playback) (?:timings|delays)$/.test(q);
  const summary=/^(?:show |what is |what was )?(?:my |the )?(?:average|typical|recent) (?:voice|speech|playback) (?:delay|timings|latency)$/.test(q);
  if(!compare&&!summary&&!/^(?:(?:show|show me|check) (?:my |the )?(?:last )?(?:voice|speech|playback) (?:timings|delay|latency)|how long did (?:your |the )?(?:last )?(?:voice|speech|playback) take to start)$/.test(q))return null;
  samples=recent(clock());
  const n=samples.length,last=samples[n-1],prev=samples[n-2];
  if(!last)return 'No recent chat playback start was recorded. Enable Speak replies and wait for a spoken chat answer. This excludes Live Talk.';
  const scope=' From chat reply to playback start, excluding listening and answer generation.';
  if(compare){
   if(!prev)return 'I have one recent chat playback start. I need two to compare delays.';
   const d=last.total-prev.total;
   return 'Previous '+prev.engine+' '+prev.total+' ms, latest '+last.engine+' '+last.total+' ms. '+(d?Math.abs(d)+' ms '+(d>0?'slower':'faster')+'.':'Same delay.')+scope;
  }
  if(summary){
   const sorted=samples.map(s=>s.total).sort((a,b)=>a-b),mid=Math.floor(n/2);
   const median=n%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
   const mean=pick=>Math.round(samples.reduce((sum,s)=>sum+pick(s),0)/n);
   return n+' recent chat playback '+(n===1?'start':'starts')+'. Average '+mean(s=>s.total)+' ms, median '+median+' ms, range '+sorted[0]+'–'+sorted[n-1]+' ms. Average wait '+mean(s=>s.wait)+' ms, engine startup '+mean(s=>s.total-s.wait)+' ms.'+scope;
  }
  return 'Last '+last.engine+' chat reply took '+last.total+' ms to start playback. '+last.wait+' ms before voice processing and '+(last.total-last.wait)+' ms for startup.'+scope;
 }
 function reset(){latest='';latestSlow=false;forgetTimings();stop();}
 function change(){enabled=false;auditioned='';stop();}
 function refresh(){
  const old=select.value;
  const rank=v=>/neural|natural|premium|enhanced|studio/i.test(v.name)?0:/^(?:Daniel|Samantha|Kate|Serena|Karen|Moira|Arthur|Martha|Alex)\b|Siri|Microsoft|English/i.test(v.name)?1:/^(?:Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Eddy|Flo|Fred|Good News|Grand|Jester|Junior|Kathy|Organ|Ralph|Reed|Rocko|Sandy|Shelley|Superstar|Trinoids|Whisper|Wobble|Zarvox)/i.test(v.name)?3:2;
  voices=(native?synth.getVoices():[]).filter(v=>v.localService===true&&v.voiceURI&&/^en(?:-|_|$)/i.test(v.lang))
   .sort((a,b)=>rank(a)-rank(b)||Number(b.lang==='en-GB')-Number(a.lang==='en-GB'));
  if(neural?.ready())voices.unshift(...neural.styles.map(([id,name,lang])=>({name:name+' · Neural',lang,voiceURI:'kokoro:'+id})));
  select.replaceChildren(...voices.map(v=>new Option(v.name+' · '+v.lang,v.voiceURI)));
  if(old&&voices.some(v=>v.voiceURI===old))select.value=old;
  if(old!==select.value)change();else sync();
 }
 const replyRate=slow=>slow?Math.max(.75,Math.round(Number(pace.value)*85)/100):Number(pace.value);
 function speak(value,testing=false,slow=false,prepared=null,queued=null,link=null){
  stop();
  if(panel.hidden||document.hidden||root.hidden||!root.isConnected||!value)return;
  const id=neuralId();
  if(id&&neural?.ready()){
   if(!testing&&auditioned!==select.value)return;
   const token={neural:true};active=token;sync('Generating speech locally…');
   const fail=()=>{if(active!==token)return;enabled=false;auditioned='';stop();refresh();sync('Voice stopped. Reopen Voice or try a different voice.');};
   timer=setTimeout(fail,120000);
   const start=trackStart(queued,'neural',token,link);
   neural.say(prepared??spokenBrief(value),id,replyRate(slow),()=>{
    if(active!==token)return;
    active=null;startupLink=null;clearTimeout(timer);if(testing)auditioned='kokoro:'+id;sync();scheduleIdleReply();
   },fail,start);
   return;
  }
  if(!native){change();return;}
  const voice=synth.getVoices().find(v=>v.voiceURI===select.value&&v.localService===true&&/^en(?:-|_|$)/i.test(v.lang));
  if(!voice||(!testing&&auditioned!==select.value)){change();return;}
  if(synth.speaking||synth.pending){sync('Audio is busy. Try again in a moment.');return;}
  const u=new SpeechSynthesisUtterance(prepared??spokenBrief(value));
  u.voice=voice;u.lang=voice.lang;u.rate=replyRate(slow);
  active=u;sync('Speaking…');
  if(queued!=null){
   u.onstart=trackStart(queued,'device',u,link);
  }
  function failed(){
   if(active!==u)return;
   enabled=false;stop();sync('Playback unavailable. Preview another local voice.');
  }
  u.onerror=failed;
  u.onend=()=>{
   if(active!==u)return;
   active=null;startupLink=null;clearTimeout(timer);
   if(testing)auditioned=voice.voiceURI;
   sync();scheduleIdleReply();
  };
  timer=setTimeout(failed,60000);
  try{synth.speak(u);}catch{failed();}
 }
 // Queue at most one preparation per synchronous burst. Read the current
 // survivor here so cancelled jobs never retain a transcript in this task.
 let preparing=false;
 function prepareIdle(){
  if(preparing||typeof queueMicrotask!=='function')return;
  preparing=true;
  queueMicrotask(()=>{
   preparing=false;
   const p=scheduled;
   if(!p||p.private||p.brief!=null||!p.text||!enabled||active||loud||packBusy||
      panel.hidden||document.hidden||root.hidden||!root.isConnected||auditioned!==select.value)return;
   const id=neuralId();
   if(id&&!neural?.ready())return;
   if(!id&&(!native||synth.speaking||synth.pending))return;
   // Resume an already auditioned local context while waiting for paint.
   // Device voice availability is still checked at the instant of playback.
   if(id)try{neural.wake?.();}catch{}
   if(scheduled!==p)return;
   p.brief=spokenBrief(p.text);
   if(id)try{neural.prime?.(p.brief,id,replyRate(p.slow));}catch{}
  });
 }
 // Once speech finishes naturally, the replacement no longer interrupts it.
 // Leave the original timer as a fallback if animation frames stall.
 function scheduleIdleReply(){
  const pending=scheduled;
  if(pending&&pending.frame==null&&root.dataset.companion==='saturn'&&!active&&!loud){
   if(typeof window.requestAnimationFrame==='function')pending.frame=window.requestAnimationFrame(pending.start);
   else{clearTimeout(pending.timer);pending.timer=setTimeout(pending.start,0);}
   if(!pending.private)prepareIdle();
  }
 }
 function reply(value,playback=null){
  // Clear stale playback before scheduling a fresh post-reopen reply.
  const changes=observer.takeRecords?.();if(changes?.length)observeVisibility(changes);
  const text=String(value||'');
  const saturn=root.dataset.companion==='saturn',slow=saturn&&playback?.slow===true;
  const privateReply=!!playback?.private;
  latest=text;latestSlow=slow;
  // A message changes only the replay control. Leave the engine status
  // intact while speaking or waiting for a new voice preview.
  if(saturn)replay.disabled=!text||!auditioned||auditioned!==select.value;
  else sync();
  // The latest notification can revert to what is still playing while
  // a different reply waits for the interruption delay.
  if(saturn&&active&&text===automaticText&&automaticSlow===slow&&!playback?.replay){
   startupLink=null;
   if(privateReply)privateStarts.add(active);
   cancelReply();return;
  }
  if(!enabled||panel.hidden||document.hidden||root.hidden)return;
  // A repeated notification must not postpone the pending frame or reset
  // the interruption delay. A private duplicate can only tighten privacy.
  if(saturn&&scheduled&&scheduled.text===text&&scheduled.slow===slow&&!playback?.replay){
   scheduled.link=null;
   if(privateReply){scheduled.private=true;scheduled.brief=null;}
   return;
  }
  cancelReply();
  const queued=saturn&&!privateReply&&!playback?.replay&&text.trim()?clock():null;
  const link=queued!=null&&playback?{
   onStart:typeof playback.onStart==='function'?playback.onStart:null,
   onClear:typeof playback.onClear==='function'?playback.onClear:null
  }:null;
  const pending=scheduled={text,slow,private:privateReply,epoch:sampleEpoch,link};
  pending.start=()=>{
   if(scheduled!==pending)return;
   const handoff=pending.link;
   cancelReply();
   // Live Talk may still own the local engine when the fallback fires.
   if(!enabled||(root.dataset.companion==='saturn'&&loud))return;
   speak(text,false,slow,pending.brief,pending.private||pending.epoch!==sampleEpoch?null:queued,handoff);
   automaticText=active?text:null;automaticSlow=slow;
  };
  // Coalesce same-frame replies. Keep the original delay when interrupting
  // speech and as a fallback if the browser stalls animation frames.
  pending.timer=setTimeout(pending.start,280);
  scheduleIdleReply();
 }
 function visibility(){if(document.hidden||panel.hidden||root.hidden)stop();}
 // A synchronous close and reopen can leave both elements visible by the
 // time the observer runs. A second mutation with an old hidden value
 // proves that the same element was hidden during this batch.
 function observeVisibility(records=[]){
  const changed=new Set();
  for(const record of records){
   if(record.oldValue!==null&&changed.has(record.target)){stop();return;}
   changed.add(record.target);
  }
  visibility();
 }
 const observer=new MutationObserver(observeVisibility);
 for(const el of [root,panel])observer.observe(el,{attributes:true,attributeFilter:['hidden'],attributeOldValue:true});
 select.onchange=()=>{
  change();
  if(!neural)return;
  const key='aureum.pet.voice.natural.v1.'+(root.dataset.companion||'pet');
  try{
   const id=neuralId();
   if(id)localStorage.setItem(key,id);else localStorage.removeItem(key);
  }catch{}
 };
 pace.onchange=change;box.ontoggle=()=>{if(box.open)refresh();};
 summary.addEventListener('click',()=>{if(!box.open)refresh();});
 synth?.addEventListener?.('voiceschanged',refresh);
 document.addEventListener('visibilitychange',visibility);
 window.addEventListener('pagehide',reset);sync();
 let suggestion;
 // the live talk (assets/companion-live.js) speaks sentence by sentence with the chosen or best voice of this device, chat open or not. done(false) = no sound came
 let loud=null,loudTimer;
 function quiet(handoff){
  clearTimeout(loudTimer);const was=loud;loud=null;
  if(!was)return;
  if(!was.neural)synth.cancel();
  else if(typeof handoff==='string'&&handoff)neural.stop(handoff,neuralId(),Number(pace.value));
  else neural.stop();
 }
 function aloud(value,done,started,nextSentence){
  stop();quiet();if(!value)return false;if(!select.value)refresh();
  const id=neuralId(),token=loud={neural:!!(id&&neural?.ready())},end=ok=>{
   if(loud!==token)return;
   loud=null;clearTimeout(loudTimer);done(ok);
   if(ok)scheduleIdleReply();
  };
  if(token.neural){
   token.waitingSince=performance.now();
   loudTimer=setTimeout(()=>{neural.stop();end(false);},120000);
   neural.say(value,id,Number(pace.value),()=>end(true),()=>{refresh();end(false);},()=>{
    if(loud!==token)return;
    token.waitingSince=null;started?.();
   },nextSentence);
   return true;
  }
  const all=native?synth.getVoices():[],voice=all.find(v=>v.voiceURI===select.value&&v.localService===true)||null;
  // Let Talk wait for voiceschanged instead of speaking through an unknown default.
  if(!voice){loud=null;return false;}
  const u=token.u=new SpeechSynthesisUtterance(value);u.voice=voice;u.lang=voice.lang||'en-GB';u.rate=Number(pace.value);u.onend=()=>end(true);u.onerror=()=>end(false);
  loudTimer=setTimeout(()=>{synth.cancel();end(false);},4000+value.length*110);
  try{synth.speak(u);}catch{loud=null;clearTimeout(loudTimer);return false;}return true;
 }
 function wake(){if(neural?.ready())neural.wake();else if(native)try{const u=new SpeechSynthesisUtterance(' ');u.volume=0;synth.speak(u);}catch{}}
 const natural=neural&&{
  holdLine:()=>loud?.neural?neural.holdLine?.():null,
  reclaimLine:token=>neural.reclaimLine?.(token,neuralId(),Number(pace.value)),
  prime:text=>neural.prime?.(text,neuralId(),Number(pace.value)),
  canStart:text=>neural.canStart?.(text,neuralId(),Number(pace.value)),
  pendingTail:text=>neural.pendingTail?.(text,neuralId(),Number(pace.value)),
  clearAudio:()=>neural.forget?.(),
  // Keep playback echo protection during the previous sentence's tail.
  silentWait:()=>!!loud?.neural&&(loud.waitingSince!=null?
   performance.now()-loud.waitingSince>=260:!!neural.waitingForAudio?.()),
  state:()=>({ready:neural.ready(),busy:packBusy,text:note.textContent,selected:neural.ready()?neuralId():null}),
  saved:()=>neural.saved(),
  restore:restorePack,
  whenLoaded:()=>packBusy?packLoad:null,
  load(){neural.wake();pack.click();},
  choose(id){
   if(!neural.ready()||!neural.styles.some(([key])=>key===id))return false;
   if(neuralId()!==id){quiet();refresh();select.value='kokoro:'+id;change();}
   return neuralId()===id;
  }
 };
 const step=d=>{const i=pace.selectedIndex+d;if(i<0||i>=pace.options.length)return false;pace.selectedIndex=i;return true;};
 return {aloud,quiet,wake,natural,timing,clearTimings:()=>forgetTimings(false),pace:step,rate:()=>Number(pace.value),reply,stop,reset,ready:()=>enabled&&!!auditioned&&select.value===auditioned,busy:()=>!!active||!!scheduled,say:value=>{if(enabled)speak(value);},suggest(value){if(enabled&&!active&&!scheduled){speak(value);suggestion=active;}},stopSuggestion(){if(active&&active===suggestion)stop();suggestion=null;},dispose(){
  quiet();packGeneration++;neural?.dispose();reset();observer.disconnect();synth?.removeEventListener?.('voiceschanged',refresh);
  document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',reset);
 }};
}
function nextIdea(c){
 const subject=c.market&&c.frame?c.market+', '+c.frame:c.market||c.frame||'this setup';
 if(c.running)return 'Let’s let this run finish. While we wait, decide what result would make you drop the idea. That keeps the test honest.';
 if(c.stale)return 'You’ve changed the setup since the last test. I’d run it again before comparing results, so we’re looking at the same rules.';
 if(c.failed)return 'I’d start with the first script error. Open the diagnostic, then check the suggested change against your original before applying it.';
 if(Number.isInteger(c.count)){
  if(!c.count)return 'There were no closed executions. I’d check the date range and session filter first, then trace one entry condition on the chart.';
  if(c.count<20)return 'We’ve only got '+c.count+' closed '+(c.count===1?'execution':'executions')+'. I’d keep the rules fixed and test a longer period before tuning anything.';
  return 'Let’s check how much the best trade contributed. Then run the same rules on a period you haven’t used for tuning.';
 }
 if(c.page==='Astraea')return 'For '+subject+', I’d save a baseline first. Then change just one thing, like the session, and compare the drawdown and trade count.';
 if(c.page==='X Charts'){
  if(c.ready===false)return 'Let’s wait for the chart to load. Then we can check the symbol and timeframe before testing.';
  if(c.layout>1)return 'You’ve got '+c.layout+' charts open. I’d use one for market structure and another for entries. Check that both show the same session.';
  if(c.indicators?.length)return 'I’d check whether '+c.indicators[0]+' helps on '+subject+'. Try the same dates with and without it, keeping costs fixed.';
  return 'On '+subject+', I’d mark the last swing high and low first. Then we can review the historical backtest setup together.';
 }
 if(c.page==='Markets'||c.page==='Live')return 'Before comparing '+(c.market||'these markets')+', check when each quote updated. A delayed price can make two markets look out of sync.';
 if(c.page==='Equinox'||c.page==='Macro Desk')return 'I’d pick one driver for '+(c.section||'this view')+', then look for evidence against it. For gold, try comparing the dollar and yields over the same window.';
 return 'Let’s write down the entry rule and what would invalidate it. Then we can replay a session and check whether the rule was clear enough to follow.';
}
function asksForIdea(q){return /^(?:please )?(?:what(?:’s|'s| is) next|what (?:should|can) (?:we|i) do next|(?:give me |suggest )?(?:an idea|a next step)|any ideas|what am i missing|think outside the box|what should i test next|find a weakness|what stands out|suggest a next move)[?!. ]*$/i.test(q.trim());}
// Advice is derived locally from completed results or the page's public display adapter.
function runInsight(r,previous){
 const n=r.executionCount??r.trades?.length??r.stats?.n;
 if(!Number.isInteger(n)||n<0)return null;
 const label=[r.market,r.frame].filter(Boolean).join(' ')||'this run';
 const stats=r.stats||{},count=n+' closed '+(n===1?'execution':'executions');
 const info={key:'run',title:'About your test',detail:label+' · '+count};
 if(!n)return {...info,text:'No trades closed on '+label+'. I’d check whether the session filter leaves any eligible candles before loosening the entry rule.',detail:info.detail+' · '+r.n+' candles. Check the first signal against the session and exit rules.'};
 if(r.unratedTrades?.length)return {...info,text:'On '+label+', '+r.unratedTrades.length+' of '+n+' executions have no defined initial risk. Let’s check those before trusting the R figures.',detail:info.detail+'. The R statistics leave those executions out.'};
 const rated=(r.trades||[]).filter(t=>t.why!=='end'&&Number.isFinite(t.R));
 if(rated.length===n&&n>1){
  let sum=0,best=-Infinity;
  for(const t of rated){sum+=t.R;best=Math.max(best,t.R);}
  if(sum>0&&best>=sum)return {...info,text:'One trade made the difference on '+label+'. Without the best winner, the run wouldn’t have been profitable. I’d inspect that entry first.',detail:info.detail+'. Total '+sum.toFixed(2)+' R. Best trade '+best.toFixed(2)+' R. Without it, '+(sum-best).toFixed(2)+' R.'};
 }
 if(n<20)return {...info,text:'We’ve got '+(n===1?'one closed trade':n+' closed trades')+' on '+label+'. I’d extend the date range before changing the rules.',detail:info.detail+' over '+r.n+' candles. Keep costs and session hours the same for the longer test.'};
 const old=previous?.stats;
 if(old&&r.market===previous.market&&r.frame===previous.frame&&r.n===previous.n&&
    Number.isFinite(r.t0)&&Number.isFinite(r.t1)&&r.t0===previous.t0&&r.t1===previous.t1&&
    r.companionRun?.feed===previous.companionRun?.feed&&r.companionRun?.engine===previous.companionRun?.engine&&
    !previous.unratedTrades?.length&&[old.mean,stats.mean,old.maxDD,stats.maxDD].every(Number.isFinite)&&
    stats.mean>old.mean&&Math.abs(stats.maxDD)>Math.abs(old.maxDD)){
  return {...info,text:'The average trade improved on '+label+', but the drawdown got deeper. Want to compare the two runs before keeping the change?',detail:'Same date range. Average trade went from '+old.mean.toFixed(3)+' to '+stats.mean.toFixed(3)+' R. Maximum drawdown went from '+Math.abs(old.maxDD).toFixed(2)+' to '+Math.abs(stats.maxDD).toFixed(2)+' R.'};
 }
 if(Number.isFinite(stats.mean)&&stats.mean<0&&stats.winRate>=0.5)return {...info,text:'At least half the trades won on '+label+', but the average trade still lost money in risk units. I’d compare the winners with the losses.',detail:info.detail+'. Win rate '+(100*stats.winRate).toFixed(1)+'%. Average trade '+stats.mean.toFixed(3)+' R.'};
 return {...info,text:'That’s '+count+' on '+label+'. I’d keep the rules fixed and try a fresh date range. Does the result hold up?',detail:info.detail+' over '+r.n+' candles. Use dates outside the tuning period and compare drawdown as well as returns.'};
}
function viewInsight(before,now){
 if(!before||now.ready===false||before.ready===false||before.page!==now.page)return null;
 const label=[now.market,now.frame].filter(Boolean).join(' ');
 const item={key:'view',title:'A thought',detail:nextIdea(now)};
 if(now.page==='X Charts'){
  if(before.market&&now.market&&before.market!==now.market)return {...item,text:'You’ve switched from '+before.market+' to '+now.market+'. I’d check the tick size and session hours before reusing the same setup.'};
  if(before.frame&&now.frame&&before.frame!==now.frame)return {...item,text:'You moved from '+before.frame+' to '+now.frame+' on '+(now.market||'this chart')+'. Does the swing you were watching still stand out?',detail:'Mark the swing on the original timeframe, then check the same timestamp here. Compare closed candles only.'};
  const added=now.indicators?.find(x=>!before.indicators?.includes(x));
  if(added)return {...item,text:'You added '+added+' to '+(label||'the chart')+'. What would it have filtered out on your last few entries?',detail:'Replay the same session with and without '+added+'. Count missed winners as well as avoided losses.'};
  if(now.layout>1&&now.layout!==before.layout)return {...item,text:nextIdea(now),detail:'Align the timestamps first. Then compare the last completed candle in each panel.'};
 }
 if(now.page==='Markets'&&now.market&&before.market&&now.market!==before.market)return {...item,text:'Looking at '+now.market+' now? I’d line up its last update with '+before.market+' before comparing the moves.'};
 if(['Equinox','Macro Desk'].includes(now.page)&&now.section&&before.section&&now.section!==before.section)return {...item,text:'Now that you’re looking at '+now.section+', what would change your view from '+before.section+'?',detail:'Compare the same time window in both sections. Check for a release between the two observations.'};
 return null;
}
// Exploratory comparisons. Pre-entry features only. Never optimise orders or change the run.
function splitCheck(trades,bars,cutTime){
 if(trades.length<40||trades.length>50000||trades.some(t=>t.partial||(t.entryQty>0&&t.qty!==t.entryQty)||!Number.isFinite(t.t0)||!Number.isFinite(t.t1)||t.t1<t.t0))return null;
 const ordered=trades.slice().sort((a,b)=>a.t0-b.t0);
 const configured=Number.isFinite(cutTime);
 const cut=configured?cutTime:ordered[Math.floor(ordered.length*0.6)].t0;
 const early=ordered.filter(t=>t.t1<cut),late=ordered.filter(t=>t.t0>=cut);
 const features=[
  ['longs','shorts',t=>Math.abs(t.dir)===1?t.dir===1:null],
  ['entries from 12 to 18 UTC','other hours',t=>{const hour=Math.floor(t.t0/3600)%24;return hour>=12&&hour<18;}],
  ['entries with the prior move','entries against it',t=>{
    if(!Number.isInteger(t.i)||t.i<13||!bars?.[t.i]||bars[t.i].time>t.t0||Math.abs(t.dir)!==1)return null;
    const delta=bars[t.i-1]?.close-bars[t.i-13]?.close;
    return Number.isFinite(delta)&&delta!==0?delta*t.dir>0:null;
  }]
 ];
 function measure(rows,feature,min){
  const bins=[{n:0,sum:0},{n:0,sum:0}];
  for(const t of rows){
   const side=feature[2](t);if(side===null)continue;
   const b=bins[side?0:1];b.n++;b.sum+=t.R;
  }
  if(bins.some(b=>b.n<min))return null;
  return bins.map(b=>({n:b.n,avg:b.sum/b.n}));
 }
 let pick=null;
 for(const feature of features){
  const fit=measure(early,feature,8);if(!fit)continue;
  const gap=fit[0].avg-fit[1].avg;
  if(Math.abs(gap)>=0.15&&(!pick||Math.abs(gap)>Math.abs(pick.gap)))pick={feature,fit,gap};
 }
 if(!pick)return null;
 const {feature,fit,gap}=pick,lead=gap>0?0:1,other=1-lead;
 const later=measure(late,feature,5);
 const describe=pair=>[lead,other].map(i=>feature[i]+' '+pair[i].avg.toFixed(2)+' R ('+pair[i].n+')').join(' vs ');
 const delta=later?later[lead].avg-later[other].avg:null;
 const verdict=!later?'There weren’t enough later examples to check it.':delta<=0?'That advantage disappeared in the later trades.':delta<Math.abs(gap)/2?'The gap shrank by more than half later.':'The same group led in the later trades too.';
 return {topic:'split',text:'I tested whether the early advantage for '+feature[lead]+' lasted. '+verdict,
  detail:'Mean R per execution, counts in brackets. Early sample, '+describe(fit)+'. '+(later?'Later sample, '+describe(later)+'. ':'Later comparison needs five per group. ')+
  'I selected the largest early gap across direction, UTC window and alignment with the prior 12 bars. The split is '+(configured?'the run’s configured cutoff':'at 60% of entries')+'. Trades open across it are excluded. This is exploratory.',
  challenge:'A few busy days could drive both groups. Freeze this comparison, then repeat it on untouched dates with equal weight per day. If the gap changes sign, drop the filter.'};
}
function researchAngles(r){
 const rows=r.trades||[],n=rows.length;
 if(n<2||n>50000||r.unratedTrades?.length||(r.executionCount??n)!==n||rows.some(t=>!Number.isFinite(t.R)||t.why==='end'))return [];
 const total=rows.reduce((s,t)=>s+t.R,0),angles=[];
 if(!Number.isFinite(total))return [];
 const train=r.inSample,test=r.outSample;
 if(train?.n>=10&&test?.n>=5&&Number.isFinite(train.mean)&&Number.isFinite(test.mean)&&train.mean>0&&test.mean<=0){
  angles.push({topic:'holdout',text:'The average trade turned from positive to flat or negative after your cutoff. I’d investigate when it changed before retuning the entry.',
   detail:'Training, '+train.mean.toFixed(3)+' R across '+train.n+' trades. Later period, '+test.mean.toFixed(3)+' R across '+test.n+' trades. Trades spanning the cutoff are excluded. '+(test.n<20?'The later sample is small.':'Reusing the later dates for tuning weakens this check.'),
   challenge:'A shift in the mix of market conditions can look like a broken strategy. Compare the two periods within the same session and volatility band. If the gap persists inside each group, the mix alone cannot explain it.'});
 }
 const days=new Map();
 let costs=0,known=true,largest=-Infinity;
 for(const t of rows){
  if(!Number.isFinite(t.costR)||t.costR<0)known=false;else costs+=t.costR;
  if(Number.isFinite(t.t0)&&t.t0>0&&t.t0<1e11){
   const day=Math.floor(t.t0/86400);
   days.set(day,(days.get(day)||0)+t.R);
  }
  largest=Math.max(largest,t.R);
 }
 if(total>0&&days.size>=4&&rows.every(t=>t.t0>0&&t.t0<1e11&&Number.isFinite(t.t0))){
  let top=-Infinity,when;
  for(const [day,sum] of days)if(sum>top){top=sum;when=day;}
  if(top>=total*0.5)angles.push({topic:'day',text:'One UTC entry day accounts for '+Math.round(100*top/total)+'% of the net gain. '+(top>=total?'Remove it and the profit disappears.':'I’d check whether this is really a recurring pattern.'),
   detail:'Entries on '+new Date(when*86400000).toISOString().slice(0,10)+' contributed '+top.toFixed(2)+' R. The other '+(days.size-1)+' entry days combined returned '+(total-top).toFixed(2)+' R. This is a subtraction, not a rerun.',
   challenge:'A trend strategy can depend on rare days by design. Compare several independent months and remove each month’s strongest day in turn. Does the remainder repeatedly lose money?'});
 }
 if(n>=20&&total<=0){
  let wins=0,up=0,down=0,losses=0;
  for(const t of rows){if(t.R>0){wins++;up+=t.R;}if(t.R<0){losses++;down-=t.R;}}
  if(wins&&losses){
   const win=up/wins,loss=down/losses,rate=loss/(loss+win);
   angles.push({topic:'payoff',text:'With these average wins and losses, you’d need '+(100*rate).toFixed(1)+'% winners among non-flat exits to break even. You had '+(100*wins/(wins+losses)).toFixed(1)+'%.',
    detail:'Average winner '+win.toFixed(2)+' R, average loss '+loss.toFixed(2)+' R. Break-even is average loss divided by the sum of both magnitudes. Flat exits excluded.',
    challenge:'Moving the target changes both the hit rate and payoff. Replay the same entries with a single alternative exit on separate dates, and compare net R per original signal.'});
  }
 }
 const split=splitCheck(rows,r.bars,r.cutTime);if(split)angles.push(split);
 if(n>=10&&total>0&&known&&costs>0){
  const stressed=total-costs*0.5;
  angles.push({topic:'cost',text:'If the recorded costs were 50% higher, the same fills would have returned '+stressed.toFixed(2)+' R instead of '+total.toFixed(2)+' R.',
   detail:'Recorded costs sum to '+costs.toFixed(2)+' R. Another '+(total/n).toFixed(3)+' R per execution on average would erase the profit. This holds entries, exits and sizing fixed.',
   challenge:'Slippage may be worst exactly when the signal fires. Rerun with higher costs in fast sessions and compare how many fills disappear. A flat surcharge misses that effect.'});
 }
 if(n>=10&&total>1e-9&&largest<total){
  const sorted=rows.map(t=>t.R).filter(x=>x>0).sort((a,b)=>b-a);
  let remainder=total,k=0;while(remainder>1e-9&&k<sorted.length)remainder-=sorted[k++];
  if(k)angles.push({topic:'tail',text:'How many winners could we miss? Taking out the best '+k+' of '+n+' executions would wipe out the gain.',
   detail:'All executions returned '+total.toFixed(2)+' R together. Removing those winners leaves '+remainder.toFixed(2)+' R. This is a worst-case sensitivity check.',
   challenge:'Were those wins realistically fillable? Inspect their spreads and entry timing, then delay every signal by one candle on fresh dates. Compare the whole sample, including losers.'});
 }
 return angles;
}
function investigate(r,previous){
 const basic=runInsight(r,previous);if(!basic)return null;
 const angles=researchAngles(r);
 const priority=angles.find(a=>a.topic==='holdout')||angles.find(a=>a.topic==='day')||(basic.text.startsWith('One trade')?basic:null)||angles.find(a=>a.topic==='split')||angles[0];
 const ordered=priority?[priority,...angles.filter(a=>a!==priority),...(priority===basic?[]:[basic])]:[basic];
 return {...ordered[0],key:'run',title:'About your test',angles:ordered};
}
function questionKind(q){
 const s=q.toLowerCase().trim().replace(/[?!.]+$/,'');
 if(/^(why|how do you know|show me the numbers|show the evidence|explain that|show me why)$/.test(s))return 'detail';
 if(/^(challenge (it|that|this)|what would prove (you|it|that) wrong|what could go wrong|how (do|can) we test (it|that)|play devil.s advocate)$/.test(s))return 'challenge';
 if(/^(what else|another angle|another idea|give me another (idea|angle)|think deeper|go deeper)$/.test(s))return 'next';
 return '';
}
function answerIdea(item,kind){
 if(!item)return '';
 if(kind==='detail')return item.detail;
 if(kind==='challenge')return item.challenge||'Try to disprove it on separate dates. Keep the setup fixed and compare the same session with and without the change. If the difference vanishes, leave the rule out.';
 return item.text+' '+item.detail;
}
// Use only the replay prefix. Ignore the newest candle even in replay.
function sweepStudy(bars,label){
 const B=bars.slice(-2001,-1);
 if(B.length<60||B.some((b,i)=>![b.high,b.low,b.close,b.time].every(Number.isFinite)||Math.abs(b.time)>8.64e12||b.low>b.close||b.high<b.close||(i&&b.time<=B[i-1].time)))return null;
 function classify(i){
  let high=-Infinity,low=Infinity;
  for(let j=i-12;j<i;j++){high=Math.max(high,B[j].high);low=Math.min(low,B[j].low);}
  const b=B[i],up=b.high>high,down=b.low<low;
  if(up===down)return null;
  return {side:up?1:-1,back:up?b.close<high:b.close>low};
 }
 const latest=classify(B.length-1);
 const counts=[[0,0],[0,0]];
 for(let i=12;i+5<B.length-1;i++){
  const e=classify(i);if(!e||latest&&e.side!==latest.side)continue;
  const cell=counts[e.back?0:1];cell[0]++;
  if(e.side*(B[i+5].close-B[i].close)<0)cell[1]++;
  i+=5;
 }
 const [[a,h],[b,k]]=counts;
 const level=latest?(latest.side===1?'high':'low'):'high or low';
 const note=latest?'The last bar I checked broke the prior 12-bar '+level+' and '+(latest.back?'closed back inside.':'finished at or beyond it.'):'I compared breaks of the prior 12-bar high or low.';
 const detail='On '+B.length+' bars through '+new Date(B.at(-1).time*1000).toISOString().slice(0,16)+' UTC, I counted a reversal if the close five bars later moved against the break from the signal close. I skipped two-sided breaks and overlapping outcome windows. Newest candle excluded.';
 if(a<5||b<5)return {key:'chart',title:'Chart check',text:label+'. '+note+' Only '+a+' returns inside and '+b+' closes at or beyond the level. I’d load more history before comparing them.',detail,challenge:'Use the same timeframe and record both outcomes before adding a confirmation rule.'};
 const gap=Math.round(100*(h/a-k/b));
 return {key:'chart',title:'Sweep study',text:label+'. '+note+' Five bars later, '+h+' of '+a+' returns inside had reversed, versus '+k+' of '+b+' breaks that held.',
  detail:'Difference in reversal frequency, '+gap+' percentage points. '+detail,
  challenge:'A higher reversal count can hide much larger losses. Compare the size of moves after costs, then repeat on separate dates at the same session hours. These counts alone don’t establish an edge.'};
}
function mountCoach(root,pet,panel,badge,voice){
 const make=(tag,label)=>{const el=document.createElement(tag);el.textContent=label||'';if(tag==='button')el.type='button';return el;};
 const toggle=make('button'),card=make('aside'),line=make('div'),body=make('p'),detail=make('p');
 const mark=make('button','Mark levels'),challenge=make('button','Challenge it'),next=make('button','Another angle');
 let topic=null,index=0;
 function choose(item){topic=item;index=0;desk.research?.reflect();}
 function answer(q){
  const calculation=desk.scenario?.(q);if(calculation)return calculation;
  const kind=questionKind(q);
  if(!kind||!topic)return '';
  if(kind==='next'){
   if(!(topic.angles?.length>1))return answerIdea(topic,'challenge');
   index=(index+1)%topic.angles.length;
   if(current)renderTopic();desk.research?.reflect();
  }
  return answerIdea(topic.angles?.[index]||topic,kind);
 }
 function renderTopic(){
  const item=topic.angles?.[index]||topic;
  mark.hidden=item.key!=='chart';mark.textContent='Mark levels';body.textContent=item.text;detail.textContent=item.detail;detail.hidden=true;
  next.hidden=!(topic.angles?.length>1);challenge.hidden=!item.challenge;
  more.textContent='Show me';more.setAttribute('aria-expanded','false');
 }
 const more=make('button','Show me'),dismiss=make('button','Dismiss'),hint=make('button');
 const key='aureum.suggestions.v1.'+root.dataset.companion;
 let paused=false,pending=null,current=null,timer,expiry,lastShown=-Infinity,cleanup=()=>{};
 try{paused=sessionStorage.getItem(key)==='off';}catch{}
 function sync(){toggle.textContent=paused?'Ideas off':'Ideas on';toggle.setAttribute('aria-pressed',String(!paused));}
 sync();badge.append(toggle);
 card.className='ac-insight';card.hidden=hint.hidden=true;hint.className='ac-hint';
 card.setAttribute('aria-label','Workspace suggestion');body.setAttribute('role','status');
 mark.hidden=true;mark.onclick=()=>{mark.textContent=window.AureumPageCompanion?.markStudy?.()?'Marked for 15s':'Reload chart';};line.append(more,challenge,next,mark,dismiss);card.append(body,detail,line);panel.querySelector('header').after(card);root.append(hint);
 function clear(){
  voice?.stopSuggestion();clearTimeout(timer);clearTimeout(expiry);pending=current=null;choose(null);card.hidden=hint.hidden=true;body.textContent=detail.textContent='';
 }
 function update(){hint.hidden=!current||!panel.hidden;card.hidden=!current||panel.hidden;}
 function announce(){
  if(current&&!panel.hidden&&!card.closest('[hidden]:not(.ac-insight)')&&root.dataset.speaking!=='true'&&!panel.querySelector('textarea:focus')?.value)voice?.suggest(body.textContent);
 }
 function show(){
  if(pending&&root.dataset.working==='true'&&Date.now()-pending.at<30000){timer=setTimeout(show,1000);return;}
  if(!pending||paused||document.hidden||root.hidden||!root.isConnected||root.dataset.working==='true'){clear();return;}
  if(panel.querySelector('textarea:focus')?.value){clear();return;}
  current=pending;pending=null;lastShown=Date.now();
  choose(current);renderTopic();
  more.textContent='Show me';more.setAttribute('aria-expanded','false');hint.textContent=current.title;
  update();announce();expiry=setTimeout(clear,45000);
 }
 function offer(item,run){
  const recent=Date.now()-lastShown<30000;
  const same=current?.text===item?.text;
  if(same&&current)return;
  clear();
  if(!item||paused||document.hidden||root.hidden)return;
  item=desk.research?.observe(item,run)||item;pending={...item,at:Date.now()};
  timer=setTimeout(show,recent?Math.max(1200,30000-(Date.now()-lastShown)):1200);
 }
 toggle.onclick=()=>{paused=!paused;desk.clear();sync();try{sessionStorage.setItem(key,paused?'off':'on');}catch{}};
 hint.onclick=()=>{if(panel.hidden)pet.click();update();announce();};
 dismiss.onclick=()=>{desk.clear();pet.focus({preventScroll:true});};
 challenge.onclick=()=>{
  clearTimeout(expiry);detail.hidden=false;detail.textContent=answer('Challenge it');
  more.textContent='Show me';more.setAttribute('aria-expanded','false');voice?.stopSuggestion();voice?.suggest(detail.textContent);
 };
 next.onclick=()=>{clearTimeout(expiry);answer('Another angle');voice?.stopSuggestion();announce();};
 more.onclick=()=>{
  const evidence=answer('Show me the numbers');
  if(detail.textContent!==evidence){detail.hidden=true;detail.textContent=evidence;}
  detail.hidden=!detail.hidden;more.textContent=detail.hidden?'Show me':'Less';more.setAttribute('aria-expanded',String(!detail.hidden));
  if(!detail.hidden){clearTimeout(expiry);voice?.stopSuggestion();voice?.suggest(detail.textContent);}
 };
 const observer=new MutationObserver(update);observer.observe(panel,{attributes:true,attributeFilter:['hidden']});
 function visibility(){if(document.hidden)clear();}
 document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',clear);
 function watch(read){
  let before=read(),idle;
  function changed(e){
   if(root.contains(e.target)||paused||document.hidden||root.hidden)return;
   clearTimeout(idle);
   idle=setTimeout(()=>{
    if(document.hidden||root.hidden||paused)return;
    const now=read(),change=viewInsight(before,now);const item=change&&now.page==='X Charts'?(window.AureumPageCompanion?.study?.()||change):change;
    if(item)offer(item);
    else if(before.frame!==now.frame||before.market!==now.market||before.section!==now.section||before.layout!==now.layout||String(before.indicators)!==String(now.indicators))desk.clear();
    before=now;
   },700);
  }
  const events=['click','change','keyup'];
  for(const event of events)document.addEventListener(event,changed,true);
  cleanup=()=>{clearTimeout(idle);for(const event of events)document.removeEventListener(event,changed,true);};
 }
 const desk={offer,watch,selected:()=>topic?.angles?.[index]||topic,clear:()=>{clear();desk.research?.reset();},answer,discuss(item,run){
  clear();item=this.research?.observe(item,run)||item;choose(item);return answerIdea(item,'overview');
 },dispose(){clear();cleanup();observer.disconnect();document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',clear);}};return desk;
}
// The pets' body is moving ink and smoke with sharp eyes (24 Dec 2026, owner: "his skin, make like Moving ink and smoke with sharp eyes"); the "Skin"
// button goes on to the glass bubbles (the skin of 22 Dec) and to the drawn body. The drawn body stays underneath: it shows while the skin loads and
// where WebGL is missing. The choice is kept in this browser only.
let bubbles;
function loadBubbles(){
 return bubbles||=new Promise(done=>{if(window.AureumMolecule)return done(true);const s=document.createElement('script');s.src='/assets/glass-molecule.js';s.onload=()=>done(true);s.onerror=()=>{bubbles=null;done(false);};document.head.append(s);});
}
function mountSkin(root,pet,badge){
 const key='aureum.pet.skin.v2',SKINS=['ink','bubbles','original'],tint={saturn:[.27,.46,.75],hyperion:[.50,.34,.80],atassa:[.20,.58,.68]}[root.dataset.companion]||[.27,.46,.75];
 const button=document.createElement('button');button.type='button';button.className='ac-skin';badge.append(button);
 const saturn=root.dataset.companion==='saturn';
 let skin=saturn?'original':'ink',bodies=[],gone=false,turn=0;
 try{const kept=localStorage.getItem(key);if(SKINS.includes(kept))skin=kept;}catch{}
 const read=()=>({mood:root.dataset.mood,x:parseFloat(root.style.getPropertyValue('--ac-gaze-x'))||0,y:-(parseFloat(root.style.getPropertyValue('--ac-gaze-y'))||0),quiet:root.dataset.petMotion==='quiet'});
 const say=()=>{button.textContent='Skin: '+(saturn&&skin==='original'?'rings':skin);};
 function drop(){for(const b of bodies)b.stop();bodies=[];delete root.dataset.petSkin;}
 async function wear(){
  const mine=++turn;say();drop();
  if(skin==='original'||!await loadBubbles()||gone||mine!==turn||!pet.isConnected)return;
  // he stands twice: on the page, and in the greeting of his window
  for(const host of [pet,root.querySelector('.ac-self')]){
   if(!host)continue;const size=host===pet?Math.max(96,Math.min(150,Math.round(pet.getBoundingClientRect().width||96))):150;
   let b=null;try{b=window.AureumMolecule(host,{size,tint,read,ink:skin==='ink',lost(){if(mine===turn)drop();}});}catch{}
   if(b)bodies.push(b);else return drop();
  }
  root.dataset.petSkin=skin==='ink'?'ink':'glass';
 }
 button.onclick=()=>{skin=SKINS[(SKINS.indexOf(skin)+1)%SKINS.length];try{localStorage.setItem(key,skin);}catch{}wear();};
 say();
 // after the page has settled: the pet is never the reason a page waits
 const later=window.requestIdleCallback?requestIdleCallback(wear,{timeout:2500}):setTimeout(wear,900);
 return {look(){for(const b of bodies)b.look();},dispose(){gone=true;(window.cancelIdleCallback||clearTimeout)(later);drop();}};
}
function attach(root,pet,panel,api,user){
 if(!root||!pet||!panel||root.dataset.moodBound)return null;
 root.dataset.moodBound='true';
 const p=personalities[root.dataset.companion]||personalities.hyperion;
 let transient=0,sleep=0,raf=0,lastMove=null,current='idle',working=false,result='',sleeping=false,visible=!document.hidden;
 const badge=document.createElement('div');badge.className='ac-mood-controls';
 const label=document.createElement('span');label.className='ac-mood-label';label.setAttribute('role','status');
 const dot=document.createElement('i');dot.setAttribute('aria-hidden','true');
 const text=document.createElement('span');label.append(dot,text);
 const greet=document.createElement('button');greet.type='button';greet.className='ac-mood-greet';greet.textContent='Greet';
 const play=document.createElement('button');play.type='button';play.className='ac-mood-play';play.textContent='Play';
 const rest=document.createElement('button');rest.type='button';rest.className='ac-mood-rest';rest.textContent='Rest';
 const motion=document.createElement('button');motion.type='button';motion.className='ac-motion';
 const key='aureum.pet.motion.v1';
 function effectsMode(quiet){
  root.dataset.petMotion=quiet?'quiet':'full';
  motion.setAttribute('aria-pressed',String(quiet));motion.textContent='Quiet FX';
 }
 let quiet=false;try{quiet=localStorage.getItem(key)==='quiet';}catch{}
 effectsMode(quiet);
 motion.onclick=()=>{effectsMode(root.dataset.petMotion!=='quiet');try{localStorage.setItem(key,root.dataset.petMotion);}catch{}};
 const dock=document.createElement('button');dock.type='button';dock.className='ac-dock';
 const sideKey='aureum.pet.side.v1';
 function position(right){
  root.dataset.petSide=right?'right':'left';
  dock.textContent=right?'Move left':'Move right';
 }
 let right=false;try{right=localStorage.getItem(sideKey)==='right';}catch{}
 position(right);
 dock.onclick=()=>{position(root.dataset.petSide!=='right');try{localStorage.setItem(sideKey,root.dataset.petSide);}catch{}};
 badge.append(label,greet,play,rest,motion,dock);(panel.querySelector('.pet-body')||panel).prepend(badge);
 let voice;try{voice=mountVoice(root,panel,badge);}catch{}
 const coach=mountCoach(root,pet,panel,badge,voice);
 const research=api&&window.AureumResearch?.mount({panel,badge,voice,coach,api,user});coach.research=research;
 const disposeDesk=mountSaturnDesk(root,pet,panel,badge);
 const effects=pet.querySelector('svg');
 if(effects){
  const ns='http://www.w3.org/2000/svg',fx=document.createElementNS(ns,'g');fx.setAttribute('class','ac-reactive-fx');fx.setAttribute('fill','none');fx.setAttribute('aria-hidden','true');
  const add=(tag,attrs)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));fx.append(e);};
  if(root.dataset.companion==='hyperion'){
   for(let i=0;i<3;i++)add('circle',{class:'ac-react-ring',cx:50,cy:50,r:18+i*9,'stroke-width':.8+i*.15});
   for(let i=0;i<8;i++){const a=i*Math.PI/4;add('path',{class:'ac-react-ray',d:'M'+(50+17*Math.cos(a))+' '+(50+17*Math.sin(a))+'L'+(50+43*Math.cos(a))+' '+(50+43*Math.sin(a)),'stroke-width':.6});}
  }else if(root.dataset.companion==='saturn'){
   for(let i=0;i<3;i++)add('ellipse',{class:'ac-react-ring',cx:50,cy:50,rx:26+i*7,ry:9+i*4,transform:'rotate('+(-30+i*30)+' 50 50)','stroke-width':.9});
   for(let i=0;i<6;i++){const a=i*Math.PI/3;add('circle',{class:'ac-react-ray',cx:50+39*Math.cos(a),cy:50+39*Math.sin(a),r:1.5,fill:'currentColor',stroke:'none'});}
  }else{
   for(let i=0;i<3;i++)add('ellipse',{class:'ac-react-ring',cx:50,cy:50,rx:17+i*11,ry:6+i*4,transform:'rotate(-17 50 50)','stroke-width':.8});
   for(let i=0;i<6;i++)add('path',{class:'ac-react-ray',d:'M50 50 Q'+(38+i*4)+' 28 '+(47+i)+' 2 M50 50 Q'+(62-i*4)+' 72 '+(53-i)+' 98','stroke-width':.6});
  }
  sky(effects,root.dataset.companion);
  effects.append(fx);
 }
 const skin=mountSkin(root,pet,badge);
 function set(m){if(current===m&&root.dataset.mood===m)return;current=m;root.dataset.mood=m;skin.look();text.textContent=p[m];rest.textContent=m==='sleeping'?'Wake':'Rest';pet.title=(root.getAttribute('aria-label')||'Companion')+' · '+p[m];}
 function clear(){clearTimeout(transient);transient=0;}
 function arm(){clearTimeout(sleep);if(!working&&!sleeping&&visible&&panel.hidden)sleep=setTimeout(()=>{if(!working&&panel.hidden){sleeping=true;set('sleeping');}},90000);}
 function wake(){sleeping=false;clearTimeout(sleep);if(!working){set('idle');arm();}}
 function react(m,ms=1800){if(working)return;clear();sleeping=false;set(m);transient=setTimeout(()=>{set('idle');arm();},ms);}
 function start(){clear();clearTimeout(sleep);working=true;result='';sleeping=false;set('thinking');}
 function finish(outcome){if(!working)return;working=false;react(outcome||result||'idle',outcome==='error'||result==='error'?4200:2500);}
 function outcome(m){if(working){if(m==='error'||result!=='error')result=m;}else react(m,m==='error'?4200:2500);}
 function input(){if(sleeping)wake();else arm();}
 greet.onclick=()=>{if(working)return;react('greeting',2600);text.textContent=p.greet;voice?.reply(p.greet);};
 play.onclick=()=>react('happy',2200);
 rest.onclick=()=>{coach.clear();voice?.stop();if(working)return;clear();if(sleeping){wake();return;}sleeping=true;clearTimeout(sleep);set('sleeping');};
 pet.addEventListener('pointerenter',()=>{if(sleeping)wake();if(!working&&current==='idle')react('curious',1600);});
 pet.addEventListener('pointermove',e=>{if(working||root.dataset.petMotion==='quiet'||document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches)return;lastMove=e;if(raf)return;raf=requestAnimationFrame(()=>{raf=0;const b=pet.getBoundingClientRect();if(!b.width||!b.height||!lastMove)return;root.style.setProperty('--ac-gaze-x',Math.max(-1,Math.min(1,(lastMove.clientX-b.left)/b.width*2-1)).toFixed(2));root.style.setProperty('--ac-gaze-y',Math.max(-1,Math.min(1,(lastMove.clientY-b.top)/b.height*2-1)).toFixed(2));});},{passive:true});
 pet.addEventListener('pointerleave',()=>{if(raf)cancelAnimationFrame(raf);raf=0;root.style.setProperty('--ac-gaze-x','0');root.style.setProperty('--ac-gaze-y','0');});
 pet.addEventListener('click',()=>{if(!working){if(sleeping)wake();react('greeting',1600);}});
 panel.addEventListener('input',input,{passive:true});
 const observer=new MutationObserver(()=>{if(root.dataset.working==='true'&&!working)start();else if(root.dataset.working!=='true'&&working)finish();});
 observer.observe(root,{attributes:true,attributeFilter:['data-working']});
 const panelObserver=new MutationObserver(()=>{if(!panel.hidden&&!working&&sleeping)wake();arm();});panelObserver.observe(panel,{attributes:true,attributeFilter:['hidden']});
 function visibility(){visible=!document.hidden;root.dataset.petVisible=String(visible);if(!visible){clearTimeout(sleep);if(raf)cancelAnimationFrame(raf);raf=0;}else arm();}
 document.addEventListener('visibilitychange',visibility);visibility();set('idle');arm();
 return {start,finish,outcome,react,voice,coach,dispose(){skin.dispose();research?.dispose();coach.dispose();voice?.dispose();disposeDesk();clear();clearTimeout(sleep);if(raf)cancelAnimationFrame(raf);observer.disconnect();panelObserver.disconnect();document.removeEventListener('visibilitychange',visibility);}};
}
window.AureumCompanionAvatar=Object.freeze({make,attach,nextIdea,asksForIdea,runInsight,viewInsight,investigate,sweepStudy,questionKind,pronounceStudies,pronounceMarkets,spokenFrames});
})();

/* Atassa's ICT console shares the existing companion assets on every page. */
(function(){
'use strict';
if(window.AureumAtassaICT)return;
const state={output:null,status:null};
const make=(tag,value)=>{const e=document.createElement(tag);if(value!=null)e.textContent=value;return e;};
const stringify=x=>JSON.stringify(x,null,2);
function summary(tool,result){
 if(result&&typeof result==='object'){
  const take={};for(const k of ['verdict','note','pr','number','branch','applied','window','stats','live','proposed','delta','combined','markets','params','checks'])if(result[k]!==undefined)take[k]=result[k];
  if(Object.keys(take).length)return tool+' completed. '+JSON.stringify(take).slice(0,2200)+' Full result in ICT control panel.';
 }
 return tool+' completed. '+JSON.stringify(result).slice(0,2200)+' Full result in ICT control panel.';
}
async function execute(action,api){
 const x=await api({action:'atassaTool',tool:action.tool,args:action.args||{}});
 if(state.output){state.output.textContent=stringify(x.result);state.output.parentElement.open=true;}
 if(state.status)state.status.textContent='Completed: '+action.tool;
 return summary(action.tool,x.result);
}
function defaults(schema){const result={};for(const k of schema?.required||[]){const p=schema.properties?.[k]||{};result[k]=p.default??p.enum?.[0]??(p.type==='array'?[]:p.type==='object'?{}:p.type==='integer'||p.type==='number'?p.minimum??0:p.type==='boolean'?false:'');}return result;}
function mount(panel,api){
 const box=make('details');box.className='atassa-ict';box.append(make('summary','Atassa · ICT control'));
 const note=make('small','Research, compare, read strategy files, submit changes and revert through the guarded ICT workflow. Paper/demo only. No other accounts or live orders.');
 const select=make('select');select.setAttribute('aria-label','ICT operation');const description=make('small'),args=make('textarea','{}');args.setAttribute('aria-label','ICT operation JSON arguments');args.spellcheck=false;
 const run=make('button','Execute ICT operation'),load=make('button','Load available controls'),open=make('button','Open ICT desk');for(const b of [run,load,open])b.type='button';
 const status=make('small','Open the controls to load your current permissions.'),out=make('pre');out.setAttribute('role','status');
 const outputBox=make('details');outputBox.append(make('summary','Full tool result'),out);
 state.output=out;state.status=status;let tools=[],busy=false;run.disabled=true;
 function change(){const t=tools.find(t=>t.name===select.value);if(!t)return;description.textContent=t.description;args.value=stringify(defaults(t.inputSchema));run.disabled=false;}
 select.onchange=change;
 async function refresh(){if(busy)return;busy=true;run.disabled=load.disabled=true;try{const x=await api({action:'atassaTools'});tools=x.tools||[];select.replaceChildren(...tools.map(t=>{const opt=make('option',t.title||t.name);opt.value=t.name;return opt;}));status.textContent=x.apply?'ICT change controls available · guarded apply/revert':'ICT controls loaded · direct apply disabled';change();}catch(e){status.textContent=e.message;}finally{busy=false;load.disabled=false;run.disabled=!tools.length;}}
 load.onclick=refresh;box.addEventListener('toggle',()=>{if(box.open&&!tools.length)refresh();});open.onclick=()=>location.assign('/#ict');
 run.onclick=async()=>{if(busy)return;const t=tools.find(t=>t.name===select.value);if(!t)return;let a;try{a=JSON.parse(args.value);if(!a||typeof a!=='object'||Array.isArray(a))throw Error('Enter a JSON object.');}catch(e){status.textContent=e.message;return;}
  const confirmed=t.requiresConfirmation===true;if(confirmed&&!window.confirm('Submit '+t.name+' using the exact JSON arguments in the editor? Existing ICT permission checks, research evidence and guarded PR review still apply.'))return;
  busy=true;run.disabled=load.disabled=true;status.textContent='Running '+t.name+'…';try{const x=await api({action:'atassaTool',tool:t.name,args:a,...(confirmed?{confirmed:true}:{})});out.textContent=stringify(x.result);outputBox.open=true;status.textContent='Completed: '+t.name;}catch(e){status.textContent=e.message;}finally{busy=false;run.disabled=load.disabled=false;}
 };
 box.append(note,open,load,select,description,args,run,status,outputBox);panel.append(box);
}
window.AureumAtassaICT=Object.freeze({mount,execute});
})();
