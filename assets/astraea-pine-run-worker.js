(function(root){
 'use strict';
 function solve(request,parser,htf){
  if(typeof request?.source!=='string'||!request.source.trim())throw Error('Enter Pine source first.');
  if(request.source.length>1000000)throw Error('Local execution supports up to 1,000,000 characters. Your editor text is unchanged.');
  if(!Array.isArray(request.bars)||request.bars.length<60||request.bars.length>5000)throw Error('Use 60–5,000 candles.');
  const {source,bars,baseSec,external,timeframeInputs,options}=request;
  // open: the editor's own way in. The engine works request.security out itself, for any expression (see runScript in astraea-htf.js).
  if(request.open===true){
   try{return htf.runScript(source,bars,parser,baseSec,external,{...options,timeframeInputs});}
   catch(error){if(error.script&&Number.isSafeInteger(error.line)&&!/^\s*import\s/m.test(source))error.pineEditorLine=error.line;throw error;}
  }
  const prepared=htf.prepare(source,bars,parser,baseSec,external,timeframeInputs,options);
  try{
   return parser.run('pine',prepared.source,prepared.bars,{...options,baseSec,externalSeries:prepared.externalSeries});
  }catch(error){
   if(error.script&&Number.isSafeInteger(error.line)&&prepared.source===source&&!/^\s*import\s/m.test(source))error.pineEditorLine=error.line;
   throw error;
  }
 }
 if(typeof module==='object'&&module.exports)module.exports={solve};
 else root.onmessage=({data})=>{
  const id=data?.id;
  if(!Number.isSafeInteger(id)||id<1)return;
  try{root.postMessage({id,ok:true,result:solve(data.request,root.MS_SCRIPT,root.AstraeaHTF)});}
  catch(e){root.postMessage({id,ok:false,error:{message:String(e?.message||e).slice(0,1000),line:Number.isSafeInteger(e?.pineEditorLine)?e.pineEditorLine:null}});}
 };
})(globalThis);
