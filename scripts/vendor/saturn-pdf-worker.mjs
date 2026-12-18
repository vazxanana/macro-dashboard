import {getDocument,PasswordResponses} from 'pdfjs-dist/build/pdf.min.mjs';
import {WorkerMessageHandler} from 'pdfjs-dist/build/pdf.worker.min.mjs';

// PDF.js runs its in-process message loop inside this isolated Web Worker.
// Its rendering/viewer and document scripting entry points are never called.
globalThis.pdfjsWorker={WorkerMessageHandler};
const MAX_FILE=4*1024*1024,MAX_PAGES=50,MAX_TEXT=160000;
let used=false;
self.addEventListener('message',async event=>{
 if(used||event.data?.type!=='extract')return;
 used=true;
 const {data}=event.data;
 if(!(data instanceof ArrayBuffer)||data.byteLength<5||data.byteLength>MAX_FILE){postMessage({state:'size'});return;}
 const signature=new Uint8Array(data,0,5);
 if(String.fromCharCode(...signature)!=='%PDF-'){postMessage({state:'invalid'});return;}
 let task;
 try{
  task=getDocument({data:new Uint8Array(data),stopAtErrors:true,disableFontFace:true,useSystemFonts:false,
   disableRange:true,disableStream:true,disableAutoFetch:true,useWorkerFetch:false,useWasm:false,enableXfa:false,
   disableWorkerRendering:true,isOffscreenCanvasSupported:false,isImageDecoderSupported:false,maxImageSize:0,verbosity:0});
  const pdf=await task.promise;
  if(pdf.numPages>MAX_PAGES){postMessage({state:'pages',pages:pdf.numPages});return;}
  const pages=[];let count=0,truncated=false;
  for(let i=1;i<=pdf.numPages;i++){
   const page=await pdf.getPage(i);
   const reader=page.streamTextContent().getReader();
   let text='',error;
   try{
    while(true){
     const result=await reader.read();if(result.done)break;
     for(const item of result.value.items){
      if(typeof item.str!=='string')continue;
      const limit=MAX_TEXT-count-text.length,chunk=item.str.slice(0,Math.max(0,limit));
      text+=chunk;
      if(chunk.length<item.str.length||text.length+count>=MAX_TEXT){truncated=true;break;}
      text+=item.hasEOL?'\n':' ';
     }
     if(truncated){await reader.cancel(new Error('Text limit reached')).catch(()=>{});break;}
    }
   }catch(e){error=e;}
   finally{reader.releaseLock();page.cleanup();}
   if(error)throw error;
   if(text.trim()){pages.push(text.trim());count+=text.trim().length+2;}
   if(truncated)break;
  }
  const text=pages.join('\n\n').slice(0,MAX_TEXT);
  postMessage(text?{state:'ready',text,pages:pdf.numPages,truncated}:{state:'empty'});
 }catch(e){
  const encrypted=e?.name==='PasswordException'||e?.code===PasswordResponses.NEED_PASSWORD||e?.code===PasswordResponses.INCORRECT_PASSWORD;
  postMessage({state:encrypted?'password':'invalid'});
 }finally{if(task)await task.destroy().catch(()=>{});}
});
