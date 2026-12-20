'use strict';
function simulate(data,engine){
  if(!Number.isSafeInteger(data?.id)||data.id<1||data.sec!==60||typeof data.code!=='string'||!data.code||data.code.length>65536||
     !Array.isArray(data.bars)||data.bars.length>160||!Array.isArray(data.updates)||!data.updates.length||data.updates.length>32||
     data.bars.length-data.updates.length<5||data.bars.length-data.updates.length>128||
     data.updates.reduce((n,a)=>n+(Array.isArray(a)?a.length:513),0)>512)
    throw Error('Invalid bounded quote-paper run');
  const result=engine.run('pine',data.code,data.bars,{scriptFirst:true,executionModel:'tradingview-ohlc',realtimeStrategy:true,
    sampledQuotePaper:true,realtimeBars:data.updates,preserveOpenPositions:true,requireVerifiedStrategyCash:true,strictChartSyntax:true,baseSec:data.sec,
    mintick:data.mintick,pointValue:data.pointValue});
  const {trades,terminal}=result.strategy;
  return {trades,terminal,times:data.bars.map(b=>b.time)};
}
if(typeof module!=='undefined'&&module.exports)module.exports={simulate};
else self.onmessage=({data})=>{
  try{self.postMessage({id:data?.id,result:simulate(data,self.MS_SCRIPT)});}
  catch(e){self.postMessage({id:data?.id,error:String(e?.message||e).slice(0,500)});}
};
