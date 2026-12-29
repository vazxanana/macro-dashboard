/* Pine editor presentation only. The original textarea is the only editable source. */
(function(root){
 'use strict';
 const words=new Set(['if','else','for','to','by','while','in','switch','break','continue','var','varip','type','method','import','export','as','enum','const','simple','series','int','float','bool','string','color','array','matrix','map']);
 const literals=new Set(['true','false','na','open','high','low','close','volume','time','bar_index','hl2','hlc3','ohlc4']);
 const token=/\/\*[\s\S]*?(?:\*\/|$)|"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|\/\/[^\r\n]*|"(?:\\[^\r\n]|\r?\n(?=[ \t])|[^"\\\r\n])*"?|'(?:\\[^\r\n]|\r?\n(?=[ \t])|[^'\\\r\n])*'?|#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?\b|(?:\b\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|\b[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*|[ \t\r\n]+|[\s\S]/g;
 function scan(source){
   const out=[],open=[];
   for(const {0:value,index} of source.matchAll(token)){
     let kind='plain';
     if(value.startsWith('//'))kind=value.startsWith('//@')?'directive':'comment';
     else if(value.startsWith('/*'))kind='comment';
     else if(value[0]==='"'||value[0]==="'")kind='string';
     else if(/^(?:\d|\.\d|#[a-fA-F0-9])/.test(value))kind='number';
     else if(words.has(value))kind='keyword';
     else if(literals.has(value))kind='variable';
     else if(/^[A-Za-z_]/.test(value)&&/^\s*\(/.test(source.slice(index+value.length)))kind='call';
     else if(/^(?:strategy|barstate|color|plot|location|display|timeframe|syminfo|barmerge)\./.test(value))kind='constant';
     if(value==='('||value==='[')open.push(out.length);
     else if(value===')'||value===']'){
       const left=out[open.pop()];
       if(!left||left.value!==(value===')'?'(': '[')){
         if(left)left.kind='invalid';
         kind='invalid';
       }
     }
     out.push({kind,value});
   }
   for(const i of open)out[i].kind='invalid';
   return out;
 }
 const mirrors=new WeakMap();
 // place: the mirror stands on the textarea's own box (Astraea, where line numbers share the row)
 function sync(textarea,enabled,place){
   if(!textarea)return;
   let m=mirrors.get(textarea);
   const area=textarea.parentElement;
   enabled=enabled&&textarea.value.length<=20000&&textarea.value.length>0;
   // Astraea's looks colour every field with !important: only an inline !important lets the mirror through
   if(place){const see=enabled&&!matchMedia('(forced-colors:active)').matches;for(const [k,v] of [['color','transparent'],['-webkit-text-fill-color','transparent'],['background','transparent'],['caret-color','#f1f5ff']])if(see)textarea.style.setProperty(k,v,'important');else textarea.style.removeProperty(k);}
   if(!enabled){area.classList.remove('pine-syntax');return;}
   if(!m){
     const pre=document.createElement('pre'),text=document.createElement('code');
     pre.className='pine-syntax-mirror';pre.setAttribute('aria-hidden','true');pre.append(text);area.insertBefore(pre,textarea);
     if(place){pre.style.setProperty('background','#101217','important');pre.style.setProperty('color','#dde5fa','important');}
     m={pre,text,value:null,layout:''};mirrors.set(textarea,m);
   }
   const css=getComputedStyle(textarea);
   const fields=['fontFamily','fontSize','lineHeight','letterSpacing','fontWeight','fontVariantLigatures','tabSize','paddingTop','paddingRight','paddingBottom','paddingLeft'];
   const layout=fields.map(k=>css[k]).join('|');
   if(m.layout!==layout){m.layout=layout;for(const k of fields)m.pre.style[k]=css[k];}
   if(m.value!==textarea.value){
     m.value=textarea.value;const f=document.createDocumentFragment();
     for(const {kind,value} of scan(m.value)){
       if(kind==='plain')f.append(document.createTextNode(value));
       else{const s=document.createElement('span');s.className='tok-'+kind;s.textContent=value;f.append(s);}
     }
     if(m.value.endsWith('\n'))f.append(document.createTextNode(' '));
     m.text.replaceChildren(f);
   }
   if(place){const b=[textarea.offsetLeft,textarea.offsetTop,textarea.clientWidth,textarea.clientHeight].join('|');if(m.box!==b){m.box=b;const q=m.pre.style;q.left=textarea.offsetLeft+'px';q.top=textarea.offsetTop+'px';q.width=textarea.clientWidth+'px';q.height=textarea.clientHeight+'px';}}
   m.text.style.transform='translate('+(-textarea.scrollLeft)+'px,'+(-textarea.scrollTop)+'px)';
   area.classList.add('pine-syntax');
 }
 const API={scan,sync};
 if(typeof module!=='undefined'&&module.exports)module.exports=API;
 if(root)root.CPPineSyntax=API;
})(typeof window!=='undefined'?window:null);
