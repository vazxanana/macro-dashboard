import {strategyGrid} from './saturn-pdf-table.mjs';
import {getDocument,PasswordResponses} from 'pdfjs-dist/build/pdf.min.mjs';
import {WorkerMessageHandler} from 'pdfjs-dist/build/pdf.worker.min.mjs';

// PDF.js runs its in-process message loop inside this isolated Web Worker.
// Render one bounded page only for a user-requested scan.
class Surfaces{
 getNoAlphaContext(canvas){return canvas.getContext('2d',{alpha:false});}
 create(width,height){
  const canvas=new OffscreenCanvas(width,height);
  return {canvas,context:canvas.getContext('2d')};
 }
 reset(o,width,height){o.canvas.width=width;o.canvas.height=height;}
 destroy(o){this.reset(o,0,0);o.canvas=o.context=null;}
}
globalThis.pdfjsWorker={WorkerMessageHandler};
const MAX_FILE=4*1024*1024,MAX_PAGES=50,MAX_TEXT=160000;
let used=false;
self.addEventListener('message',async event=>{
 if(used||event.data?.type!=='extract')return;
 used=true;
 const {data,page:requested}=event.data;
 const raster=Number.isInteger(requested)&&requested>=1&&requested<=MAX_PAGES;
 if(!(data instanceof ArrayBuffer)||data.byteLength<5||data.byteLength>MAX_FILE){postMessage({state:'size'});return;}
 const signature=new Uint8Array(data,0,5);
 if(String.fromCharCode(...signature)!=='%PDF-'){postMessage({state:'invalid'});return;}
 let task;
 try{
  task=getDocument({data:new Uint8Array(data),stopAtErrors:true,disableFontFace:true,useSystemFonts:false,
   disableRange:true,disableStream:true,disableAutoFetch:true,useWorkerFetch:false,useWasm:false,enableXfa:false,
   disableWorkerRendering:true,CanvasFactory:Surfaces,isOffscreenCanvasSupported:raster,isImageDecoderSupported:false,maxImageSize:raster?16000000:0,verbosity:0});
  const pdf=await task.promise;
  if(pdf.numPages>MAX_PAGES){postMessage({state:'pages',pages:pdf.numPages});return;}
  if(raster){
   const page=await pdf.getPage(requested);
   const size=page.getViewport({scale:1});
   const viewport=page.getViewport({scale:Math.min(4,2200/Math.max(size.width,size.height))});
   const canvas=new OffscreenCanvas(Math.ceil(viewport.width),Math.ceil(viewport.height));
   await page.render({canvas,viewport,annotationMode:0}).promise;
   const image=await (await canvas.convertToBlob({type:'image/png'})).arrayBuffer();
   postMessage({state:'image',image,pages:pdf.numPages},[image]);return;
  }
  const pages=[];let count=0,truncated=false;
  for(let i=1;i<=pdf.numPages;i++){
   const page=await pdf.getPage(i);
   const reader=page.streamTextContent().getReader();
   let text='',error,layout=[];
   try{
    while(true){
     const result=await reader.read();if(result.done)break;
     for(const item of result.value.items){
      if(typeof item.str!=='string')continue;
      if(layout&&item.str.trim()){if(layout.length<2000)layout.push(item);else layout=null;}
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
   if(!truncated){
    const grid=strategyGrid(layout);
    if(grid&&grid.length+count<=MAX_TEXT)text=grid;
   }
   pages.push(text.trim());
   if(text.trim())count+=text.trim().length+2;
   if(truncated)break;
  }
  const text=pages.filter(Boolean).join('\n\n').slice(0,MAX_TEXT);
  postMessage(text?{state:'ready',text,pages:pdf.numPages,truncated,pageTexts:truncated?null:pages}:{state:'empty',pages:pdf.numPages});
 }catch(e){
  const encrypted=e?.name==='PasswordException'||e?.code===PasswordResponses.NEED_PASSWORD||e?.code===PasswordResponses.INCORRECT_PASSWORD;
  postMessage({state:encrypted?'password':'invalid'});
 }finally{if(task)await task.destroy().catch(()=>{});}
});
