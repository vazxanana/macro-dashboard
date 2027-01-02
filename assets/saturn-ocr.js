(function(){
'use strict';
async function unpack(name,digest,size,signal){
 const r=await fetch('/assets/vendor/'+name+'.gz.bin',{credentials:'omit',mode:'same-origin',redirect:'error',cache:'force-cache',signal});
 if(!r.ok)throw Error('download');
 const bytes=await r.arrayBuffer();
 const hash=await crypto.subtle.digest('SHA-256',bytes);
 if(Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')!==digest)throw Error('integrity');
 const raw=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 if(raw.byteLength!==size)throw Error('size');
 return raw;
}
async function extract(data,{type,signal,progress,pageTexts,selected}={}){
 const pdf=type==='application/pdf';
 if(!pdf&&!['image/png','image/jpeg','image/webp'].includes(type))return {state:'invalid'};
 if(!(data instanceof ArrayBuffer)||!data.byteLength||data.byteLength>4194304)return {state:'size'};
 let worker;
 const ask=message=>new Promise((resolve,reject)=>{
  signal?.throwIfAborted();
  function done(result){
   clearTimeout(timer);signal?.removeEventListener('abort',cancel);resolve(result);
  }
  const cancel=()=>done({state:'aborted'}),timer=setTimeout(()=>done({state:'timeout'}),30000);
  signal?.addEventListener('abort',cancel,{once:true});
  worker.onmessage=e=>done(e.data);
  worker.onerror=()=>done({state:'unavailable'});
  try{worker.postMessage(message,Object.values(message));}catch{done({state:'invalid'});}
 });
 try{
  signal?.throwIfAborted();
  const chunks=[],empty=[],parts=[];
  // Keep typed pages unless the reader explicitly asks to rescan them.
  if(pageTexts&&(!pdf||!Array.isArray(pageTexts)||!pageTexts.length||pageTexts.length>50||
   pageTexts.some(t=>typeof t!=='string')))return {state:'invalid'};
  if(selected&&(!pageTexts||!Array.isArray(selected)||!selected.length||
   selected.some(i=>!Number.isInteger(i)||i<1||i>pageTexts.length)))return {state:'invalid'};
  const targets=selected?new Set(selected):null;
  const retained=[],skipped=[];
  let pages=pageTexts?.length||1,count=0;
  for(let page=1;page<=pages;page++){
   const native=pageTexts?.[page-1];
   if(targets?!targets.has(page):native){
    if(!native){parts.push('');skipped.push(page);continue;}
    count+=native.length+(chunks.length?2:0);
    if(count>160000)return {state:'length'};
    parts.push(native);chunks.push(native);continue;
   }
   let image=data;
   if(pdf){
    const r=await window.AureumSaturnPDF.extract(data.slice(0),{signal,page});
    if(r.state!=='image')return {state:r.state==='ready'?'unavailable':r.state};
    if(pageTexts&&r.pages!==pages)return {state:'invalid'};
    if(r.pages>50)return {state:'pages'};
    pages=r.pages;image=r.image;
   }
   if(!worker){
    const limit=AbortSignal.timeout(45000),stop=signal?AbortSignal.any([signal,limit]):limit;
    const [core,english]=await Promise.all([
     unpack('tesseract-lstm-6.1.2','0bb85d0e5b5f4cd83f34750c68131f4e132e8153f5c9e62e0ca24c89f7f662db',3954181,stop),
     unpack('eng-fast-1.0.0','ec409991ed72b607c554910bd03ef76b2fcd14675f7922295da75fbe6605a313',5199098,stop)
    ]);
    signal?.throwIfAborted();
    worker=new Worker('/assets/saturn-ocr-worker.js?v=a62b9a4ee8');
    const init=await ask({core,english});
    if(init.state!=='loaded')return init;
   }
   progress?.(page,pages);
   const r=await ask({image});
   if(r.state!=='ready')return r;
   const text=r.text||native||'';
   if(!r.text&&native)retained.push(page);
   parts.push(text);
   if(!text)empty.push(page);
   else{
    count+=text.length+(chunks.length?2:0);
    if(count>160000)return {state:'length'};
    chunks.push(text);
   }
  }
  return chunks.length?{state:'ready',text:chunks.join('\n\n'),pages,empty,parts,retained,skipped}:{state:'empty'};
 }catch{return {state:signal?.aborted?'aborted':'unavailable'};}
 finally{worker?.terminate();}
}
window.AureumSaturnOCR=Object.freeze({extract});
})();
