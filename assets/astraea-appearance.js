/* Astraea appearance preferences: isolated from strategy and account state. */
(function(){
 'use strict';
 const key='astraea.appearance.v1';
 const defaults={mode:'glass',effects:'standard',width:330};
 const modes=['glass','hydrogen','precision','obsidian','eclipse','quantum'],effects=['standard','cinematic','minimal'];
 function normalize(value){
  value=value&&typeof value==='object'?value:{};
  const width=Number(value.width);
  return {mode:modes.includes(value.mode)?value.mode:defaults.mode,effects:effects.includes(value.effects)?value.effects:defaults.effects,width:Number.isFinite(width)?Math.max(280,Math.min(420,Math.round(width/10)*10)):defaults.width};
 }
 let saved;
 try{saved=JSON.parse(localStorage.getItem(key)||'null');}catch(e){}
 // a look saved before Hydrogen glass existed moves to it once; a choice made since is kept
 if(saved&&saved.v!==2&&saved.v!==3&&saved.mode==='precision')saved.mode=defaults.mode;
 // the same for Smoked glass, the main look since the owner's word of 22 Dec 2026: Hydrogen glass was only the default before it
 if(saved&&saved.v!==3&&saved.mode==='hydrogen')saved.mode=defaults.mode;
 let prefs=normalize(saved);
 const root=document.documentElement,was={theme:root.dataset.theme,look:root.dataset.look};
 const put=(k,v)=>{if(v===undefined)delete root.dataset[k];else root.dataset[k]=v;};
 const mode=document.getElementById('astraeaVisualMode'),fx=document.getElementById('astraeaEffects'),width=document.getElementById('astraeaInspectorWidth'),label=document.getElementById('astraeaInspectorWidthLabel'),reset=document.getElementById('astraeaAppearanceReset');
 if(!mode||!fx||!width||!label||!reset)return;
 // the glass look's typeface (self-hosted), fetched only when that look is on
 let face=false;
 function font(){if(face||!window.FontFace||!document.fonts)return;face=true;
  document.fonts.add(new FontFace('Urbanist','url(/assets/fonts/urbanist-latin-7981ef90.woff2)',{weight:'200 700',display:'swap',unicodeRange:'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD'}));}
 // Liquid, the site theme: the two glass looks follow it, on the page's own light or dark side; the four older looks stay a choice
 const liquid=was.look==='liquid',glass=()=>prefs.mode==='glass'||prefs.mode==='hydrogen';
 if(liquid)for(const o of mode.options){if(o.value==='glass')o.textContent='Liquid · the site theme';if(o.value==='hydrogen')o.hidden=o.disabled=true;}
 function apply(){
  if(window.mxLook){
   font();
   document.body.dataset.astraeaMode=root.dataset.theme==='light'?'hydrogen':'glass';
   if(!mode.disabled){
    mode.add(new Option('Managed in Profile','profile'));
    mode.disabled=true;
   }
  }else{
  if(liquid&&glass())document.body.dataset.astraeaMode=was.theme==='light'?'hydrogen':'glass';else document.body.dataset.astraeaMode=prefs.mode;
  // the light glass needs the light theme and no site-wide dark look, Smoked glass the dark one; the other looks get back what the page had
  const light=prefs.mode==='hydrogen'&&!liquid,smoke=prefs.mode==='glass'&&!liquid;if(light||smoke)font();
  if(light)put('look',undefined);put('theme',light?'light':smoke?'dark':was.theme);put('look',smoke?'deep':light?undefined:was.look);
  }
  document.body.dataset.astraeaEffects=prefs.effects;
  document.body.style.setProperty('--astraea-inspector-width',prefs.width+'px');
  mode.value=window.mxLook?'profile':liquid&&glass()?'glass':prefs.mode;fx.value=prefs.effects;width.value=String(prefs.width);label.value=prefs.width+' px';
 }
 function save(){try{localStorage.setItem(key,JSON.stringify({...prefs,v:3}));}catch(e){}}
 mode.addEventListener('change',()=>{prefs=normalize({...prefs,mode:mode.value});apply();save();});
 fx.addEventListener('change',()=>{prefs=normalize({...prefs,effects:fx.value});apply();save();});
 width.addEventListener('input',()=>{prefs=normalize({...prefs,width:width.value});apply();});
 width.addEventListener('change',save);
 reset.addEventListener('click',()=>{prefs={...defaults};apply();save();});
 const panel=document.getElementById('astraeaAppearance');
 document.addEventListener('pointerdown',e=>{if(panel.open&&!panel.contains(e.target))panel.open=false;});
 panel.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel.open){panel.open=false;panel.querySelector('summary').focus();}});
 if(window.mxLookReady)window.mxLookReady.then(apply);else apply();
})();
