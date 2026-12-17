/* Shared cinematic black-hole avatar: procedural SVG, no external imagery or runtime animation loop. */
(function(){
'use strict';
if(window.AureumCompanionAvatar)return;
let uid=0;
function moon(){
 const id='acv'+(++uid),dots=Array.from({length:12},(_,i)=>{const t=i*2.399963,r=37+(i%3)*4;return '<circle cx="'+(50+r*Math.cos(t)).toFixed(2)+'" cy="'+(50+r*Math.sin(t)).toFixed(2)+'" r="'+(.45+i%3*.2)+'" fill="#d4f5ff" opacity=".7"/>';}).join('');
 return '<svg class="ac-vortex ac-moon" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><defs><radialGradient id="'+id+'gl"><stop stop-color="#92dfff" stop-opacity=".4"/><stop offset="1" stop-color="#6dbaff" stop-opacity="0"/></radialGradient><linearGradient id="'+id+'lit" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fffdf2"/><stop offset=".52" stop-color="#c8ecff"/><stop offset="1" stop-color="#649bd2"/></linearGradient><clipPath id="'+id+'clip"><path d="M50 18 A32 32 0 0 1 50 82 L50 18Z"/></clipPath></defs><g class="ac-moon-orbit"><circle cx="50" cy="50" r="45" fill="url(#'+id+'gl)"/><ellipse cx="50" cy="50" rx="43" ry="24" transform="rotate(-28 50 50)" fill="none" stroke="#a7ddff" stroke-width=".65" stroke-dasharray="2 7" opacity=".6"/>'+dots+'</g><circle cx="50" cy="50" r="32" fill="#101b30" stroke="#506c91" stroke-width=".6"/><path d="M50 18 A32 32 0 0 1 50 82 L50 18Z" fill="url(#'+id+'lit)" stroke="#d7f4ff" stroke-width=".6"/><g clip-path="url(#'+id+'clip)" fill="#729bc5" opacity=".33"><circle cx="65" cy="30" r="6"/><circle cx="76" cy="57" r="8"/><circle cx="57" cy="70" r="4"/><circle cx="61" cy="46" r="3"/></g><g class="ac-eyes"><g class="ac-eye-left"><path d="M35 48 Q40 43 45 48 Q40 53 35 48Z" fill="#b9edff"/></g><g class="ac-eye-right"><path d="M55 48 Q60 43 65 48 Q60 53 55 48Z" fill="#162c4c"/></g><path d="M47 58 Q50 61 53 58" fill="none" stroke="#98c7ec" stroke-linecap="round"/></g></svg>';
}
function make(saturn){
 if(saturn==='atassa')return moon();
 const id='acv'+(++uid),a=saturn?'#edf5ff':'#f4dcff',b=saturn?'#82adff':'#b36cff',c=saturn?'#4868bb':'#702bce',hot=saturn?'#b9f4ff':'#ff9df3';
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
window.AureumCompanionAvatar=Object.freeze({make});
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
