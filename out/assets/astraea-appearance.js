/* Astraea appearance preferences: isolated from strategy and account state. */
(function(){
 'use strict';
 const key='astraea.appearance.v1';
 const defaults={mode:'precision',effects:'standard',width:330};
 const modes=['precision','obsidian','eclipse','quantum'],effects=['standard','cinematic','minimal'];
 function normalize(value){
  value=value&&typeof value==='object'?value:{};
  const width=Number(value.width);
  return {mode:modes.includes(value.mode)?value.mode:defaults.mode,effects:effects.includes(value.effects)?value.effects:defaults.effects,width:Number.isFinite(width)?Math.max(280,Math.min(420,Math.round(width/10)*10)):defaults.width};
 }
 let saved;
 try{saved=JSON.parse(localStorage.getItem(key)||'null');}catch(e){}
 let prefs=normalize(saved);
 const mode=document.getElementById('astraeaVisualMode'),fx=document.getElementById('astraeaEffects'),width=document.getElementById('astraeaInspectorWidth'),label=document.getElementById('astraeaInspectorWidthLabel'),reset=document.getElementById('astraeaAppearanceReset');
 if(!mode||!fx||!width||!label||!reset)return;
 function apply(){
  document.body.dataset.astraeaMode=prefs.mode;
  document.body.dataset.astraeaEffects=prefs.effects;
  document.body.style.setProperty('--astraea-inspector-width',prefs.width+'px');
  mode.value=prefs.mode;fx.value=prefs.effects;width.value=String(prefs.width);label.value=prefs.width+' px';
 }
 function save(){try{localStorage.setItem(key,JSON.stringify(prefs));}catch(e){}}
 mode.addEventListener('change',()=>{prefs=normalize({...prefs,mode:mode.value});apply();save();});
 fx.addEventListener('change',()=>{prefs=normalize({...prefs,effects:fx.value});apply();save();});
 width.addEventListener('input',()=>{prefs=normalize({...prefs,width:width.value});apply();});
 width.addEventListener('change',save);
 reset.addEventListener('click',()=>{prefs={...defaults};apply();save();});
 const panel=document.getElementById('astraeaAppearance');
 document.addEventListener('pointerdown',e=>{if(panel.open&&!panel.contains(e.target))panel.open=false;});
 panel.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel.open){panel.open=false;panel.querySelector('summary').focus();}});
 apply();
})();
