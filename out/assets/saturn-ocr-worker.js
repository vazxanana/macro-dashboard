'use strict';
// A single document per worker. Only the verified engine and model enter here.
let api,tess;
self.onmessage=async ({data})=>{
 try{
  if(!api){
   const url=URL.createObjectURL(new Blob([data.core],{type:'text/javascript'}));
   try{importScripts(url);}finally{URL.revokeObjectURL(url);}
   tess=await self.TesseractCore({print(){},printErr(){}});
   tess.FS.writeFile('/eng.traineddata',new Uint8Array(data.english));
   api=new tess.TessBaseAPI();
   if(api.Init(null,'eng',1,'')!==0)throw Error('init');
   postMessage({state:'loaded'});return;
  }
  const bitmap=await createImageBitmap(new Blob([data.image]));
  let png;
  try{
   const {width,height}=bitmap;
   if(width*height>16000000||Math.max(width,height)>12000){postMessage({state:'pixels'});return;}
   const scale=Math.min(2,2200/Math.max(width,height));
   const canvas=new OffscreenCanvas(Math.ceil(width*scale),Math.ceil(height*scale));
   const ctx=canvas.getContext('2d');
   ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
   png=await (await canvas.convertToBlob({type:'image/png'})).arrayBuffer();
  }finally{bitmap.close();}
  tess.FS.writeFile('/input',new Uint8Array(png));
  if(api.SetImageFile(1,0)===1)throw Error('image');
  api.SetVariable('user_defined_dpi','300');
  if(api.Recognize(null)!==0)throw Error('recognition');
  const text=api.GetUTF8Text().trim();
  api.Clear();
  postMessage({state:'ready',text});
 }catch{postMessage({state:tess&&api?'invalid':'unavailable'});}
};
