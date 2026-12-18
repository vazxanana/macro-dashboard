/* A public chart context only. No account data, strategy, or run is transferred. */
(function(host,make){
  const api=make();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else host.AstraeaChartContext=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const markets=new Set('xau xag nas100 spx500 us30 de40 uk100 wtico eurusd gbpusd usdjpy audusd usdcad usdchf nzdusd eurjpy gbpjpy'.split(' '));
  const frames=new Set('1m 5m 15m 1h 4h 1d'.split(' '));
  function toAstraea(market,frame){
    return markets.has(market)&&frames.has(frame)?'/tester#chart-context='+market+'.'+frame:null;
  }
  function read(hash){
    const match=typeof hash==='string'&&hash.match(/^#chart-context=([a-z0-9]+)\.([a-z0-9]+)$/);
    if(!match||!toAstraea(match[1],match[2]))return null;
    return Object.freeze({market:match[1],frame:match[2]});
  }
  return Object.freeze({toAstraea,read});
});
