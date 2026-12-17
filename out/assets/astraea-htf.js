(function(root){'use strict';
function prepare(source,bars,parser,baseSec){
      // This adapter only runs in Edge Lab, whose input bars have no volume.
      // Reserve a missing-value marker because the interpreter maps null volume to zero.
      var mask=source.replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\/\/[^\n]*/g,function(x){return ' '.repeat(x.length);});
      if(/\b(?:volume|vwma|vwap|obv|pvt|mfi|accdist|nvi|pvi|iii|wad|wvad|vwapband)\b/i.test(mask))throw Error('Volume data is unavailable in Edge Lab.');
      if(/\bastraea_htf_[0-7]\b/.test(mask))throw Error('Reserved internal higher timeframe identifier.');
      if(!/\b(?:security|request)\b/.test(mask))return {source:source,bars:bars};
      var calls=[],series=Object.create(null),cache=new Map();
      var names=/\b(?:request|security)\b/g,match;
      var supported=/^request\.security\s*\(\s*syminfo\.tickerid\s*,\s*(["'])([1-9]\d{0,3}|D|1D)\1\s*,\s*((?:open|high|low|close|hl2|hlc3|ohlc4)|ta\.(?:ema|sma|rsi)\(\s*(?:open|high|low|close|hl2|hlc3|ohlc4)\s*,\s*[1-9]\d{0,2}\s*\)|ta\.atr\(\s*[1-9]\d{0,2}\s*\))\s*(?:,\s*lookahead\s*=\s*barmerge\.lookahead_off\s*)?\)/;
      while((match=names.exec(mask))){
        var hit=supported.exec(source.slice(match.index));
        if(!hit)throw Error('Use request.security(syminfo.tickerid, "60", close) without lookahead or other symbols.');
        var frame=/D$/.test(hit[2])?86400:Number(hit[2])*60,formula=hit[3].replace(/\s+/g,'');
        var key=frame+':'+formula;
        if(!cache.has(key)){if(cache.size>=8)throw Error('At most eight distinct higher timeframe series per script.');cache.set(key,{name:'astraea_htf_'+cache.size,sec:frame,expr:formula});}
        names.lastIndex=match.index+hit[0].length;
        calls.push([match.index,names.lastIndex,cache.get(key).name]);
      }
      if(!baseSec)baseSec=bars.reduce(function(a,b,i){return i?Math.min(a,b.time-bars[i-1].time):a;},Infinity);
      for(var spec of cache.values()){
      var sec=spec.sec,expr=spec.expr;
      if(!(baseSec>0)||sec<=baseSec||sec%baseSec||86400%sec)throw Error('Choose a higher UTC timeframe dividing one day and divisible by the test interval.');
      var higher=[],ends=[],head=null,count=0;
      bars.forEach(function(b,i){
        if(!Number.isSafeInteger(b.time)||b.time%baseSec||(i&&b.time<=bars[i-1].time))throw Error('Unaligned candle times.');
        if(b.time%sec===0){
          head={time:b.time,open:b.open,high:b.high,low:b.low,close:b.close};count=1;
        }else if(head&&b.time-bars[i-1].time===baseSec){
          head.high=Math.max(head.high,b.high);head.low=Math.min(head.low,b.low);head.close=b.close;count++;
        }else head=null;
        if(head&&count===sec/baseSec){higher.push(head);ends.push(i);head=null;}
      });
      if(higher.length<5)throw Error('Need at least five complete higher timeframe candles.');
      var values=parser.run('pine','indicator("Closed higher timeframe")\nplot('+expr+')',higher).plots[0].v;
      if(!values.some(Number.isFinite))throw Error('Not enough higher timeframe data for this expression.');
      var index=-1;
      series[spec.name]=bars.map(function(b,i){
        if(ends[index+1]===i)index++;
        var v=values[index];return Number.isFinite(v)?v:null;
      });
      }
      calls.reverse().forEach(function(pair){source=source.slice(0,pair[0])+pair[2]+source.slice(pair[1]);});
      return {source:source,bars:bars,externalSeries:series};
    }
var api={prepare};if(typeof module==='object'&&module.exports)module.exports=api;else root.AstraeaHTF=api;
})(typeof globalThis!=='undefined'?globalThis:this);
