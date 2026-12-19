(function(root){
 'use strict';
 let serial=0;
 function abortError(){const error=Error('Pine run cancelled.');error.name='AbortError';return error;}
 function run(request,{url,signal,timeoutMs=30000,createWorker=u=>new Worker(u)}={}){
  if(signal?.aborted)return Promise.reject(abortError());
  const id=++serial;
  return new Promise((resolve,reject)=>{
   let worker,timer,settled=false;
   const abort=()=>finish(abortError());
   function finish(error,result){
    if(settled)return;
    settled=true;
    clearTimeout(timer);
    signal?.removeEventListener('abort',abort);
    if(worker){worker.onmessage=null;worker.onerror=null;worker.onmessageerror=null;worker.terminate();}
    if(error)reject(error);else resolve(result);
   }
   try{
    worker=createWorker(url);
    worker.onmessage=({data})=>{
     if(data?.id!==id)return;
     if(data.ok===true){finish(null,data.result);return;}
     const error=Error(typeof data.error?.message==='string'?data.error.message:'Pine execution returned an invalid response.');
     if(Number.isSafeInteger(data.error?.line))error.pineEditorLine=data.error.line;
     finish(error);
    };
    worker.onerror=()=>finish(Error('Pine worker could not run. Try again.'));
    worker.onmessageerror=()=>finish(Error('Pine worker response could not be read.'));
    signal?.addEventListener('abort',abort,{once:true});
    if(signal?.aborted){abort();return;}
    timer=setTimeout(()=>finish(Error('Pine execution timed out. Your editor text is unchanged.')),timeoutMs);
    worker.postMessage({id,request});
   }catch(e){finish(e);}
  });
 }
 if(typeof module==='object'&&module.exports)module.exports={run};
 else root.AstraeaPineRun={run};
})(globalThis);
