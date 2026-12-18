/* Pine-only synthetic preflight; executes the bounded interpreter, not JS/Python. */
(function(root){
 'use strict';
 function normalize(source){
  // Remove only serialization wrappers from the entire reply. Never guess a
  // Pine version, change operators/indentation, or search and replace literals.
  const text=source.replace(/^\uFEFF/,'');
  const fenced=/^[ \t\r\n]*```(?:pine(?:script)?|tradingview)?[ \t]*\r?\n([\s\S]*?)\r?\n[ \t]*```[ \t\r\n]*$/i.exec(text);
  return fenced?fenced[1].replace(/^\uFEFF/,''):text;
 }
 function fixture(sec,variant){
  const first=Math.floor(Date.UTC(2024,0,1)/1000/sec)*sec;
  let previous=100;
  return Array.from({length:1200},(_,i)=>{
   const trend=variant===0?i*.009:i<600?i*.014:(1200-i)*.014;
   const close=100+trend+Math.sin(i/(variant===0?9:17))*3;
   const open=previous+(variant===1&&i%29===0?1.5:0);
   previous=close;
   return {time:first+i*sec,open,high:Math.max(open,close)+.4,low:Math.min(open,close)-.4,close,volume:150+(i%17)*9};
  });
 }
 function missingData(message){const error=Error(message);error.missingData=true;throw error;}
 function check(request,parser,htf){
  if(!request||typeof request.code!=='string'||!request.code.trim()||request.code.length>20000||
   !['strategy','indicator'].includes(request.kind))throw Error('Use a Pine draft of up to 20,000 characters.');
  const source=normalize(request.code);
  const frameGuard=/timeframe\.period\s*!=\s*["'](\d+)["']/.exec(source);
  const sec=frameGuard?Number(frameGuard[1])*60:60;
  if(!Number.isSafeInteger(sec)||sec<60||sec>86400)throw Error('Choose a supported timeframe for the synthetic test.');
  if(htf.requirements(source,sec).length)missingData('This draft needs extra symbol or timeframe data. Review and test with those candles in the Pine editor.');
  if(/^\s*import\s/m.test(source))missingData('This draft needs library sources. Review and test with exact library versions in the Pine editor.');
  let fills=0,finitePlots=0,recorded=0;
  for(let variant=0;variant<2;variant++){
   const bars=fixture(sec,variant),prepared=htf.prepare(source,bars,parser,sec);
   const data=parser.run('pine',prepared.source,prepared.bars,{baseSec:sec,scriptFirst:true,preserveOpenPositions:true,versionedMarginDefaults:true,executionModel:'tradingview-ohlc',mintick:.01,pointValue:1,quantityStep:.001,externalSeries:prepared.externalSeries});
   if(!!data.strategy!==(request.kind==='strategy'))throw Error('The script declaration does not match the requested kind.');
   finitePlots+=(data.plots||[]).filter(p=>p.v.some(Number.isFinite)).length;
   if(data.strategy){
    for(const t of data.strategy.trades||[]){
     if(!Number.isSafeInteger(t.i)||!Number.isSafeInteger(t.j)||t.i<0||t.j<t.i||t.j>=bars.length||
      !Number.isFinite(t.entry)||!Number.isFinite(t.exit)||!Number.isFinite(t.qty)||t.qty<=0||
      (t.dir!==1&&t.dir!==-1))throw Error('The synthetic run produced an invalid closed execution.');
     if(t.why==='end')continue;
     fills++;if(Number.isFinite(t.risk)&&t.risk>0)recorded++;
    }
   }
  }
  return {code:source===request.code?null:source,fills,recorded,finitePlots,fixtures:2};
 }
 const api={normalize,check};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else{
  // ms-script exposes its API on window; this is a dedicated Worker, not a page.
  root.window=root;
  importScripts('./ms-script.js','./astraea-htf.js');
  delete root.window;
  root.onmessage=event=>{
   try{root.postMessage({ok:true,result:check(event.data,root.MS_SCRIPT,root.AstraeaHTF)});}
   catch(error){root.postMessage({ok:false,error:String(error.message||error).slice(0,400),missingData:error.missingData===true});}
  };
 }
})(globalThis);
