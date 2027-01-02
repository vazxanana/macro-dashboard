/* Explicit, local text-layer extraction. No PDF bytes leave this browser through the parser. */
(function(){
'use strict';
const asset='/assets/vendor/saturn-pdf-worker-6.5.438.gz.bin?v=4dbc210741';
const sandbox='/assets/saturn-pdf-sandbox.html?v=16f75d89e3';
const MAX=4*1024*1024,MAX_TEXT=160000,MAX_WORKER=2200000;
const digest='4dbc2107412519f1b45388a1aa7e288b17f69f6c67a45bf0b13cbc6ec9cf12c4';
const states=new Set(['image','ready','empty','password','pages','invalid','size','timeout','unavailable']);
let cached;
async function workerBytes(){
 if(cached)return cached;
 const response=await fetch(asset,{credentials:'omit',cache:'force-cache',mode:'same-origin',redirect:'error',signal:AbortSignal.timeout(6000)});
 if(!response.ok||response.redirected)throw Error('Local parser unavailable');
 const bytes=await response.arrayBuffer();
 if(bytes.byteLength>640000)throw Error('Local parser unavailable');
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
 if(Array.from(hash,n=>n.toString(16).padStart(2,'0')).join('')!==digest)throw Error('Local parser unavailable');
 const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
 const chunks=[];let size=0;
 try{
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_WORKER){await reader.cancel();throw Error('Local parser unavailable');}chunks.push(value);}
 }finally{reader.releaseLock();}
 cached=await new Blob(chunks).arrayBuffer();return cached;
}
async function extract(data,{signal,page}={}){
 if(!window.crypto?.randomUUID||!window.MessageChannel||!window.DecompressionStream)return {state:'unavailable'};
 if(!(data instanceof ArrayBuffer)||data.byteLength<5||data.byteLength>MAX)return {state:'size'};
 if(signal?.aborted)return {state:'aborted'};
 let source;try{source=(await workerBytes()).slice(0);}catch{return {state:'unavailable'};}
 if(signal?.aborted)return {state:'aborted'};
 return new Promise(resolve=>{
  const frame=document.createElement('iframe'),channel=new MessageChannel(),token=crypto.randomUUID();
  frame.hidden=true;frame.title='Isolated Saturn PDF parser';frame.setAttribute('sandbox','allow-scripts');
  frame.setAttribute('credentialless','');frame.referrerPolicy='no-referrer';
  let ended=false;
  function finish(result){
   if(ended)return;
   ended=true;clearTimeout(timer);signal?.removeEventListener('abort',cancel);
   frame.remove();channel.port1.close();channel.port2.close();resolve(result);
  }
  const cancel=()=>finish({state:'aborted'}),timer=setTimeout(()=>finish({state:'timeout'}),8500);
  signal?.addEventListener('abort',cancel,{once:true});
  channel.port1.onmessage=event=>{
   const m=event.data,r=m?.result;
   if(m?.token!==token||!states.has(r?.state))return;
   if(r.state==='image'){
    if(!Number.isInteger(page)||page<1||!Number.isInteger(r.pages)||r.pages<page||r.pages>50||!(r.image instanceof ArrayBuffer)||r.image.byteLength>21000000){finish({state:'invalid'});return;}
    finish({state:'image',image:r.image,pages:r.pages});
   }else if(r.state==='empty'&&Number.isInteger(r.pages)&&r.pages>=1&&r.pages<=50){
    finish({state:'empty',pages:r.pages,pageTexts:Array(r.pages).fill('')});
   }else if(r.state==='ready'){
    if(typeof r.text!=='string'||!r.text.trim()||r.text.length>MAX_TEXT||!Number.isInteger(r.pages)||r.pages<1||r.pages>50){finish({state:'invalid'});return;}
    const pageTexts=r.truncated?null:r.pageTexts;
    if(!r.truncated&&(!Array.isArray(pageTexts)||pageTexts.length!==r.pages||
     pageTexts.some(t=>typeof t!=='string'||t.length>MAX_TEXT)||pageTexts.filter(Boolean).join('\n\n')!==r.text)){
     finish({state:'invalid'});return;
    }
    finish({state:'ready',text:r.text,pages:r.pages,truncated:r.truncated===true,pageTexts});
   }else finish({state:r.state});
  };
  frame.onload=()=>{try{frame.contentWindow.postMessage({type:'parse',token,source,data,page},'*',[channel.port2,source,data]);}catch{finish({state:'unavailable'});}};
  frame.src=sandbox;document.body.append(frame);
 });
}
window.AureumSaturnPDF=Object.freeze({extract});
})();
