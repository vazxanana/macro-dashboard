(function(root){'use strict';
const MAX_SERIES=40;
// Exact candle service instrument IDs, kept in sync by a registry coverage test.
const MARKETS=[["xau","XAU_USD"],["xag","XAG_USD"],["xpt","XPT_USD"],["xpd","XPD_USD"],["xcu","XCU_USD"],["xaueur","XAU_EUR"],["xaugbp","XAU_GBP"],["xauxag","XAU_XAG"],["xaucnh","XAU_USD*USD_CNH"],["nas100","NAS100_USD"],["spx500","SPX500_USD"],["us30","US30_USD"],["us2000","US2000_USD"],["de40","DE30_EUR"],["uk100","UK100_GBP"],["eu50","EU50_EUR"],["fr40","FR40_EUR"],["ch20","CH20_CHF"],["nl25","NL25_EUR"],["es35","ESPIX_EUR"],["jp225","JP225_USD"],["au200","AU200_AUD"],["hk33","HK33_HKD"],["cn50","CN50_USD"],["sg30","SG30_SGD"],["in50","IN50_USD"],["bco","BCO_USD"],["wtico","WTICO_USD"],["natgas","NATGAS_USD"],["usb02y","USB02Y_USD"],["usb05y","USB05Y_USD"],["usb10y","USB10Y_USD"],["usb30y","USB30Y_USD"],["de10yb","DE10YB_EUR"],["uk10yb","UK10YB_GBP"],["corn","CORN_USD"],["wheat","WHEAT_USD"],["soybn","SOYBN_USD"],["sugar","SUGAR_USD"],["eurusd","EUR_USD"],["gbpusd","GBP_USD"],["audusd","AUD_USD"],["nzdusd","NZD_USD"],["usdjpy","USD_JPY"],["usdcad","USD_CAD"],["usdchf","USD_CHF"],["eurgbp","EUR_GBP"],["eurjpy","EUR_JPY"],["eurchf","EUR_CHF"],["euraud","EUR_AUD"],["eurcad","EUR_CAD"],["eurnzd","EUR_NZD"],["gbpjpy","GBP_JPY"],["gbpchf","GBP_CHF"],["gbpaud","GBP_AUD"],["gbpcad","GBP_CAD"],["gbpnzd","GBP_NZD"],["audjpy","AUD_JPY"],["audnzd","AUD_NZD"],["audcad","AUD_CAD"],["audchf","AUD_CHF"],["nzdjpy","NZD_JPY"],["nzdcad","NZD_CAD"],["nzdchf","NZD_CHF"],["cadjpy","CAD_JPY"],["cadchf","CAD_CHF"],["chfjpy","CHF_JPY"],["usdmxn","USD_MXN"],["usdzar","USD_ZAR"],["usdsek","USD_SEK"],["usdnok","USD_NOK"],["usdsgd","USD_SGD"],["usdhkd","USD_HKD"],["usdcnh","USD_CNH"],["usdtry","USD_TRY"],["usdpln","USD_PLN"]];
const marketMap=new Map();for(const [key,inst] of MARKETS){marketMap.set(key,key);if(!inst.includes('*')){marketMap.set(inst.toLowerCase(),key);marketMap.set(inst.replace(/_/g,'').toLowerCase(),key);marketMap.set('oanda:'+inst.toLowerCase(),key);marketMap.set('oanda:'+inst.replace(/_/g,'').toLowerCase(),key);}}
for(const key of ['dxy','tvc:dxy','iceus:dxy'])marketMap.set(key,'dxy');
function resolveMarket(value){const key=marketMap.get(value.toLowerCase());if(!key)throw Error('No exact historical feed for '+value+'; choose an available instrument or supply licensed candles.');return key;}
// Historical merge options only. Never accept a positional lookahead in the
// gaps slot or silently ignore a request option that the adapter cannot honor.
function mergeOptions(tail){
  var slots=['gaps','lookahead'],result={gaps:false,lookahead:false},seen=new Set(),named=false;
  var at=0;
  function space(){while(at<tail.length&&/\s/.test(tail[at]))at++;}
  for(var i=0;;i++){
    space();
    if(tail[at]===')'){result.length=at+1;break;}
    if(i>=2||tail[at++]!==',')return null;
    space();
    var p=/^(?:(gaps|lookahead)\s*=\s*)?barmerge\.(gaps|lookahead)_(on|off)/.exec(tail.slice(at));
    if(!p||(!p[1]&&named)||p[2]!== (p[1]||slots[i])||seen.has(p[2]))return null;
    if(p[1])named=true;
    seen.add(p[2]);result[p[2]]=p[3]==='on';at+=p[0].length;
  }
  result.hasOptions=seen.size>0;
  return result;
}
function inspect(source){
      var mask=source.replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\/\/[^\n]*/g,function(x){return ' '.repeat(x.length);});
      if(/\b(?:obv|pvt|mfi|accdist|nvi|pvi|iii|wad|wvad|vwapband)\b/i.test(mask))throw Error('Volume data is unavailable in Edge Lab.');
      if(/\bastraea_htf_(?:\d+|array)\b/.test(mask))throw Error('Reserved internal higher timeframe identifier.');

      var calls=[],cache=new Map();
      function previousSeries(frame,part,gaps){
        var formula=part.replace(/\s+/g,'').replace(/\[1\]$/,'');
        var key='self:'+frame+':previous:'+formula+(gaps?':gaps':'');
        if(!cache.has(key)){if(cache.size>=MAX_SERIES)throw Error('At most 40 distinct higher timeframe series per script.');cache.set(key,{name:'astraea_htf_'+cache.size,sec:frame,expr:formula,symbol:null,previous:true,gaps:gaps});}
        return cache.get(key).name;
      }
      var names=/\b(?:request|security)\b/g,match;
      var supported=/^request\.security\s*\(\s*(syminfo\.tickerid|"[A-Za-z0-9:._-]{2,30}"|'[A-Za-z0-9:._-]{2,30}')\s*,\s*(["'])([1-9]\d{0,3}|D|1D)\2\s*,\s*((?:open|high|low|close|hl2|hlc3|ohlc4)|ta\.(?:ema|sma|rsi)\(\s*(?:open|high|low|close|hl2|hlc3|ohlc4)\s*,\s*[1-9]\d{0,2}\s*\)|ta\.atr\(\s*[1-9]\d{0,2}\s*\))/;
      while((match=names.exec(mask))){
        // TradingView's non-repainting tuple idiom: every expression is offset [1].
        // Compute the previous complete higher-timeframe candle, never the in-progress candle.
        var tuple=/^request\.security\s*\(\s*syminfo\.tickerid\s*,\s*["']([1-9]\d{0,3}|D|1D)["']\s*,\s*\[\s*((?:(?:open|high|low|close|hl2|hlc3|ohlc4)\s*\[1\]|ta\.(?:ema|sma|rsi)\(\s*(?:open|high|low|close|hl2|hlc3|ohlc4)\s*,\s*[1-9]\d{0,2}\s*\)\s*\[1\])(?:\s*,\s*(?:open|high|low|close|hl2|hlc3|ohlc4)\s*\[1\]|\s*,\s*ta\.(?:ema|sma|rsi)\(\s*(?:open|high|low|close|hl2|hlc3|ohlc4)\s*,\s*[1-9]\d{0,2}\s*\)\s*\[1\])*)\s*\]/.exec(source.slice(match.index));
        var opt=tuple&&mergeOptions(source.slice(match.index+tuple[0].length));
        if(opt&&opt.lookahead){
          var parts=tuple[2].match(/(?:ta\.(?:ema|sma|rsi)\([^)]*\)|(?:open|high|low|close|hl2|hlc3|ohlc4))\s*\[1\]/g)||[];
          var frame=/D$/.test(tuple[1])?86400:Number(tuple[1])*60;
          var ids=parts.map(function(part){return previousSeries(frame,part,opt.gaps);});
          names.lastIndex=match.index+tuple[0].length+opt.length;
          calls.push([match.index,names.lastIndex,'['+ids.join(',')+']']);continue;
        }
        // A single offset expression has the same closed-bar semantics as the tuple form.
        var scalar=/^request\.security\s*\(\s*syminfo\.tickerid\s*,\s*(["'])([1-9]\d{0,3}|D|1D)\1\s*,\s*((?:(?:open|high|low|close|hl2|hlc3|ohlc4)|ta\.(?:ema|sma|rsi)\(\s*(?:open|high|low|close|hl2|hlc3|ohlc4)\s*,\s*[1-9]\d{0,2}\s*\)|ta\.atr\(\s*[1-9]\d{0,2}\s*\))\s*\[1\])/.exec(source.slice(match.index));
        opt=scalar&&mergeOptions(source.slice(match.index+scalar[0].length));
        if(opt&&opt.lookahead){
          names.lastIndex=match.index+scalar[0].length+opt.length;
          calls.push([match.index,names.lastIndex,previousSeries(/D$/.test(scalar[2])?86400:Number(scalar[2])*60,scalar[3],opt.gaps)]);continue;
        }
        // A tuple returns parallel arrays from the same closed lower candles.
        var lowerTuple=/^request\.security_lower_tf\s*\(\s*(syminfo\.tickerid|"[A-Za-z0-9:._-]{2,30}"|'[A-Za-z0-9:._-]{2,30}')\s*,\s*(["'])([1-9]\d{0,3})\2\s*,\s*\[\s*((?:open|high|low|close|hl2|hlc3|ohlc4|time)(?:\s*,\s*(?:open|high|low|close|hl2|hlc3|ohlc4|time))+)\s*\]\s*\)/.exec(source.slice(match.index));
        if(lowerTuple){
          var symbol=lowerTuple[1]==='syminfo.tickerid'?null:resolveMarket(lowerTuple[1].slice(1,-1).toLowerCase()),frame=Number(lowerTuple[3])*60;
          var fields=lowerTuple[4].split(',').map(p=>p.trim());
          if(fields.length>40)throw Error('At most 40 lower timeframe tuple fields per request.');
          var ids=fields.map(function(formula){
            var key=(symbol||'self')+':'+frame+':'+formula+':closedTupleArray';
            if(!cache.has(key)){if(cache.size>=MAX_SERIES)throw Error('At most 40 distinct timeframe series per script.');cache.set(key,{name:'astraea_htf_'+cache.size,sec:frame,expr:formula,symbol:symbol,array:true,closedTuple:true});}
            return 'astraea_htf_array('+cache.get(key).name+')';
          });
          names.lastIndex=match.index+lowerTuple[0].length;
          calls.push([match.index,names.lastIndex,'['+ids.join(',')+']']);continue;
        }
        var arrayCall=/^request\.security_lower_tf\s*\(/.test(source.slice(match.index));
        var hit=arrayCall?supported.exec(source.slice(match.index).replace(/^request\.security_lower_tf/,'request.security')):supported.exec(source.slice(match.index));
        var headLength=hit?hit[0].length+(arrayCall?9:0):0;
        opt=hit&&mergeOptions(source.slice(match.index+headLength));
        if(!opt||opt.lookahead)throw Error('Use request.security(syminfo.tickerid, "60", close) or a supported market ID without lookahead.');
        if(arrayCall&&opt.hasOptions)throw Error('gaps and lookahead are not security_lower_tf arguments.');
        var symbol=hit[1]==='syminfo.tickerid'?null:hit[1].slice(1,-1).toLowerCase(),frame=/D$/.test(hit[3])?86400:Number(hit[3])*60,formula=hit[4].replace(/\s+/g,'');
        if(symbol)symbol=resolveMarket(symbol);
        var key=(symbol||'self')+':'+frame+':'+formula+(arrayCall?':array':'')+(opt.gaps?':gaps':'');
        if(!cache.has(key)){if(cache.size>=MAX_SERIES)throw Error('At most 40 distinct higher timeframe series per script.');cache.set(key,{name:'astraea_htf_'+cache.size,sec:frame,expr:formula,symbol:symbol,array:arrayCall,gaps:opt.gaps});}
        names.lastIndex=match.index+headLength+opt.length;
        calls.push([match.index,names.lastIndex,arrayCall?'astraea_htf_array('+cache.get(key).name+')':cache.get(key).name]);
      }

return {calls,cache,needsVolume:/\b(?:volume|vwma|vwap)\b/i.test(mask)};}
function requirements(source,baseSec){return Array.from(inspect(source).cache.values()).filter(x=>x.array||x.symbol||(baseSec>0&&(x.sec<baseSec||x.sec%baseSec!==0))).map(x=>({symbol:x.symbol||'self',sec:x.sec})).filter((x,i,a)=>a.findIndex(y=>y.symbol===x.symbol&&y.sec===x.sec)===i);}
function prepare(source,bars,parser,baseSec,external){
var {calls,cache,needsVolume}=inspect(source),series=Object.create(null);
if(needsVolume&&(!bars.length||bars.some(b=>!Number.isFinite(b.volume)||b.volume<0)||!bars.some(b=>b.volume>0))){
  throw Error('Volume data is unavailable or incomplete for this series. Select candles with reported volume.');
}
if(!calls.length)return {source,bars};
      if(!baseSec)baseSec=bars.reduce(function(a,b,i){return i?Math.min(a,b.time-bars[i-1].time):a;},Infinity);
      for(var spec of cache.values()){
      var sec=spec.sec,expr=spec.expr;
      if(!(baseSec>0))throw Error('Invalid chart timeframe.');var lower=sec<baseSec;if(lower&&spec.previous)throw Error('Lower-timeframe lookahead tuples are not supported.');
      if(spec.array&&sec>baseSec)throw Error('security_lower_tf requires a timeframe no higher than the chart.');
      if(spec.closedTuple){
        if(!Number.isSafeInteger(baseSec)||baseSec%sec!==0)throw Error('Closed lower timeframe tuples require a timeframe that divides the chart timeframe.');
        if(bars.some((b,i)=>!Number.isSafeInteger(b.time)||b.time%sec||(i&&b.time<bars[i-1].time+baseSec)))throw Error('Closed lower timeframe tuples require aligned, non-overlapping chart candles.');
      }
      var independent=spec.array||lower||!!spec.symbol||sec%baseSec!==0,market=spec.symbol||'self';
      var higher=[],ends=[],head=null,count=0;
      if(independent){
        var rows=external&&external[market+':'+sec];
        if(!Array.isArray(rows))throw Error('Load comparison candles for '+market+' at '+sec+' seconds first.');if(rows.length>100000)throw Error('Comparison candle limit exceeded (100,000 per series).');
        higher=rows.filter(b=>b.time+sec<=bars[bars.length-1].time+baseSec);
        if(higher.some((b,i)=>!Number.isSafeInteger(b.time)||b.time%sec||[b.open,b.high,b.low,b.close].some(v=>!Number.isFinite(v))||b.high<Math.max(b.open,b.close)||b.low>Math.min(b.open,b.close)||(i&&b.time<=higher[i-1].time)))throw Error('Invalid comparison candle data.');
      }else{
      bars.forEach(function(b,i){
        if(!Number.isSafeInteger(b.time)||b.time%baseSec||(i&&b.time<=bars[i-1].time))throw Error('Unaligned candle times.');
        if(b.time%sec===0){
          head={time:b.time,open:b.open,high:b.high,low:b.low,close:b.close};count=1;
        }else if(head&&b.time-bars[i-1].time===baseSec){
          head.high=Math.max(head.high,b.high);head.low=Math.min(head.low,b.low);head.close=b.close;count++;
        }else head=null;
        if(head&&count===sec/baseSec){higher.push(head);ends.push(i);head=null;}
      });
      }
      if(spec.closedTuple||spec.array&&higher.length<5&&/^(open|high|low|close|hl2|hlc3|ohlc4)$/.test(expr)){var values=higher.map(b=>expr==='time'?b.time*1000:expr==='hl2'?(b.high+b.low)/2:expr==='hlc3'?(b.high+b.low+b.close)/3:expr==='ohlc4'?(b.open+b.high+b.low+b.close)/4:b[expr]);}else{
      if(higher.length<5)throw Error('Need at least five complete higher timeframe candles.');
      var values=parser.run('pine','indicator("Closed higher timeframe")\nplot('+expr+')',higher).plots[0].v;
      if(!spec.array&&!values.some(Number.isFinite))throw Error('Not enough higher timeframe data for this expression.');}
      if(spec.array){var cursor=0;series[spec.name]=bars.map(b=>{var arr=[];while(cursor<higher.length&&higher[cursor].time<b.time)cursor++;while(cursor<higher.length&&higher[cursor].time+sec<=b.time+baseSec){var v=values[cursor++];arr.push(Number.isFinite(v)?v:null);if(arr.length>10000)throw Error('Intrabar array exceeds 10,000 values.');}return arr;});continue;}
      var index=-1;
      series[spec.name]=bars.map(function(b,i){
        var prior=index;
        if(independent){var cutoff=spec.previous?b.time:b.time+baseSec;while(higher[index+1]&&higher[index+1].time+sec<=cutoff)index++;if(index<0||(lower?higher[index].time<b.time:cutoff-higher[index].time-sec>=sec))return null;}else if(spec.previous){while(ends[index+1]!==undefined&&ends[index+1]<i)index++;}else if(ends[index+1]===i)index++;
        if(spec.gaps&&index===prior)return null;
        var v=values[index];return Number.isFinite(v)?v:null;
      });
      }
      calls.reverse().forEach(function(pair){source=source.slice(0,pair[0])+pair[2]+source.slice(pair[1]);});
      return {source:source,bars:bars,externalSeries:series};
    }
var api={prepare,requirements,resolveMarket};if(typeof module==='object'&&module.exports)module.exports=api;else root.AstraeaHTF=api;
})(typeof globalThis!=='undefined'?globalThis:this);
