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
const scalarRequest=/^request\.security\s*\(\s*(syminfo\.tickerid|"[A-Za-z0-9:._-]{2,30}"|'[A-Za-z0-9:._-]{2,30}')\s*,\s*(["'])([1-9]\d{0,3}|D|1D)\2\s*,/;
const fields='(?:open|high|low|close|hl2|hlc3|ohlc4|time)';
const baseProjection=fields+'|ta\\.(?:ema|sma|rsi)\\(\\s*'+fields+'\\s*,\\s*[1-9]\\d{0,2}\\s*\\)|ta\\.atr\\(\\s*[1-9]\\d{0,2}\\s*\\)';
const projection=new RegExp(baseProjection,'y');
const lowerProjection=new RegExp(baseProjection+'|ta\\.change\\(\\s*'+fields+'\\s*(?:,\\s*[1-9]\\d{0,2}\\s*)?\\)','y');
function parseProjection(text,start,lower=false,valueOnly=false){
  var pattern=lower?lowerProjection:projection,at=start,parts=[];
  function space(){while(at<text.length&&/\s/.test(text[at]))at++;}
  space();
  var tuple=text[at]==='[';
  if(tuple)at++;
  for(;;){
    space();pattern.lastIndex=at;
    var field=pattern.exec(text);
    if(!field)return null;
    at=pattern.lastIndex;space();
    var offset=/^\[\s*1\s*\]/.exec(text.slice(at));
    var previous=!!offset;
    if(previous){at+=offset[0].length;space();}
    parts.push({expr:field[0].replace(/\s+/g,''),previous:previous});
    if(parts.length>MAX_SERIES)throw Error('At most 40 higher timeframe tuple fields per request.');
    if(!tuple)break;
    if(text[at]===']'){at++;break;}
    if(text[at++]!==',')return null;
  }
  if(valueOnly)return {parts,tuple,end:at};
  var opts=mergeOptions(text.slice(at));
  return opts?{parts,tuple,opts,end:at+opts.length}:null;
}
// Bind only known request parameters. Named arguments can be reordered;
// positional ones must stay before them. No option is silently discarded.
function fixedSecurity(text){
  var prefix=/^request\.security\s*\(/.exec(text);
  if(!prefix)return null;
  var at=prefix[0].length,keys=['symbol','timeframe','expression','gaps','lookahead'];
  var args=Object.create(null),named=false;
  function space(){while(at<text.length&&/\s/.test(text[at]))at++;}
  for(var i=0;i<keys.length;i++){
    space();
    var label=/^([A-Za-z_]\w*)\s*=/.exec(text.slice(at)),key=keys[i];
    if(label){key=label[1];named=true;at+=label[0].length;space();}
    else if(named)return null;
    if(!keys.includes(key)||Object.hasOwn(args,key))return null;
    if(key==='expression'){
      var value=parseProjection(text,at,false,true);
      if(!value)return null;
      args[key]=value;at=value.end;
    }else{
      var rhs=text.slice(at),tok;
      if(key==='symbol'){
        tok=/^(syminfo\.tickerid|["'][A-Za-z0-9:._-]{2,30}["'])/.exec(rhs);
        if(!tok||tok[0]!=='syminfo.tickerid'&&tok[0][0]!==tok[0].at(-1))return null;
        args[key]=tok[0];
      }else if(key==='timeframe'){
        tok=/^(["'])([1-9]\d{0,3}|D|1D)\1/.exec(rhs);
        if(!tok)return null;
        args[key]=tok[2];
      }else{
        tok=/^barmerge\.(gaps|lookahead)_(on|off)/.exec(rhs);
        if(!tok||tok[1]!==key)return null;
        args[key]=tok[2]==='on';
      }
      at+=tok[0].length;
    }
    space();
    if(text[at]===')'){
      if(!args.symbol||!args.timeframe||!args.expression)return null;
      return {...args.expression,end:at+1,frame:args.timeframe,symbol:args.symbol,
        opts:{gaps:args.gaps===true,lookahead:args.lookahead===true}};
    }
    if(text[at++]!==',')return null;
  }
  return null;
}
function inspect(source){
      var mask=source.replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\/\/[^\n]*/g,function(x){return ' '.repeat(x.length);});
      if(/\b(?:obv|pvt|mfi|accdist|nvi|pvi|iii|wad|wvad|vwapband)\b/i.test(mask))throw Error('Volume data is unavailable in Edge Lab.');
      if(/\bastraea_htf_(?:\d+|array)\b/.test(mask))throw Error('Reserved internal higher timeframe identifier.');

      var calls=[],cache=new Map();
      function reserve(frame,symbol,expr,array,previous,gaps,closedTuple){
        var key=(symbol||'self')+':'+frame+':'+expr+(array?':array':'')+(previous?':previous':'')+(gaps?':gaps':'')+(closedTuple?':closedTuple':'');
        if(!cache.has(key)){
          if(cache.size>=MAX_SERIES)throw Error('At most 40 distinct higher timeframe series per script.');
          cache.set(key,{name:'astraea_htf_'+cache.size,sec:frame,expr,symbol,array,previous,gaps,closedTuple});
        }
        return cache.get(key).name;
      }
      var names=/\b(?:request|security)\b/g,match;
      while((match=names.exec(mask))){
        var text=source.slice(match.index),req;
        if(/^request\.security(?=\s*\()/.test(text)){
          var input=fixedSecurity(text);
          if(!input)throw Error('Use request.security(syminfo.tickerid, "60", close), a supported market ID without lookahead, or a supported candle tuple.');
          var {parts,tuple,opts,end}=input;
          // Ordinary expressions align at the chart close that confirms the source
          // bar. Offset expressions align from the next chart open; both paths
          // use closed source candles only, including across requested markets.
          if(parts.some(p=>p.previous!==opts.lookahead))throw Error('Lookahead requires an explicit [1] on every requested expression; without lookahead use unshifted fields.');
          var frame=/D$/.test(input.frame)?86400:Number(input.frame)*60;
          var symbol=input.symbol==='syminfo.tickerid'?null:resolveMarket(input.symbol.slice(1,-1));
          var ids=parts.map(p=>reserve(frame,symbol,p.expr,false,p.previous,opts.gaps,false));
          names.lastIndex=match.index+end;
          calls.push([match.index,names.lastIndex,tuple?'['+ids.join(',')+']':ids[0]]);continue;
        }
        // A lower tuple evaluates each member in the same feed context, then
        // returns parallel arrays of the closed observations for the chart bar.
        var lowerPrefix=/^request\.security_lower_tf(?=\s*\()/.exec(text);
        req=lowerPrefix&&scalarRequest.exec(text.replace(/^request\.security_lower_tf/,'request.security'));
        if(!req)throw Error('Use request.security(syminfo.tickerid, "60", close) or a supported market ID without lookahead.');
        input=parseProjection(text,req[0].length+9,true);
        if(!input||(input.tuple&&input.parts.length<2))throw Error('Use a single supported lower timeframe expression or a tuple of at least two lower timeframe expressions.');
        if(input.opts.hasOptions||input.parts.some(p=>p.previous))throw Error('gaps and lookahead are not security_lower_tf arguments.');
        frame=/D$/.test(req[3])?86400:Number(req[3])*60;
        symbol=req[1]==='syminfo.tickerid'?null:resolveMarket(req[1].slice(1,-1));
        var ids=input.parts.map(p=>'astraea_htf_array('+reserve(frame,symbol,p.expr,true,false,false,input.tuple)+')');
        names.lastIndex=match.index+input.end;
        calls.push([match.index,names.lastIndex,input.tuple?'['+ids.join(',')+']':ids[0]]);
      }

return {calls,cache,needsVolume:/\b(?:volume|vwma|vwap)\b/i.test(mask)};}
function requirements(source,baseSec){return Array.from(inspect(source).cache.values()).filter(x=>x.array||x.symbol||(baseSec>0&&(x.sec<baseSec||x.sec%baseSec!==0))).map(x=>({symbol:x.symbol||'self',sec:x.sec})).filter((x,i,a)=>a.findIndex(y=>y.symbol===x.symbol&&y.sec===x.sec)===i);}
function fieldValue(b,expr){
  return expr==='time'?b.time*1000:expr==='hl2'?(b.high+b.low)/2:expr==='hlc3'?(b.high+b.low+b.close)/3:
    expr==='ohlc4'?(b.open+b.high+b.low+b.close)/4:b[expr];
}
function prepare(source,bars,parser,baseSec,external){
var {calls,cache,needsVolume}=inspect(source),series=Object.create(null);
if(needsVolume&&(!bars.length||bars.some(b=>!Number.isFinite(b.volume)||b.volume<0)||!bars.some(b=>b.volume>0))){
  throw Error('Volume data is unavailable or incomplete for this series. Select candles with reported volume.');
}
if(!calls.length)return {source,bars};
if(!bars.length)throw Error('Load historical chart candles before requesting comparison data.');
      if(!baseSec)baseSec=bars.reduce(function(a,b,i){return i?Math.min(a,b.time-bars[i-1].time):a;},Infinity);
      var contexts=new Map();
      for(var spec of cache.values()){
      var sec=spec.sec,expr=spec.expr;
      if(!(baseSec>0))throw Error('Invalid chart timeframe.');var lower=sec<baseSec;if(lower&&spec.previous)throw Error('Lower-timeframe lookahead tuples are not supported.');
      if(spec.array&&sec>baseSec)throw Error('security_lower_tf requires a timeframe no higher than the chart.');
      if(spec.closedTuple){
        if(!Number.isSafeInteger(baseSec)||baseSec%sec!==0)throw Error('Closed lower timeframe tuples require a timeframe that divides the chart timeframe.');
        if(bars.some((b,i)=>!Number.isSafeInteger(b.time)||b.time%sec||(i&&b.time<bars[i-1].time+baseSec)))throw Error('Closed lower timeframe tuples require aligned, non-overlapping chart candles.');
      }
      var independent=spec.array||lower||!!spec.symbol||sec%baseSec!==0,market=spec.symbol||'self';
      var contextKey=market+':'+sec+':'+independent,context=contexts.get(contextKey);
      if(!context){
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
      context={higher,ends};contexts.set(contextKey,context);
      }
      var {higher,ends}=context;
      var change=spec.array&&/^ta\.change\((open|high|low|close|hl2|hlc3|ohlc4|time)(?:,([1-9]\d{0,2}))?\)$/.exec(expr);
      if(/^(open|high|low|close|hl2|hlc3|ohlc4|time)$/.test(expr)){var values=higher.map(b=>fieldValue(b,expr));}
      else if(change){
        // Change refers to prior lower-context observations, even when the
        // previous available candle belongs to a different chart window.
        var lag=Number(change[2]||1),values=higher.map((b,i)=>i<lag?null:fieldValue(b,change[1])-fieldValue(higher[i-lag],change[1]));
      }else if(spec.array){
        // There is no expression to evaluate for an empty feed. For a short
        // feed, use the same Pine indicator state and seeds as a longer feed.
        var values=higher.length?parser.run('pine','indicator("Closed lower timeframe")\nplot('+expr+')',higher,{baseSec:sec,allowShortProjection:true}).plots[0].v:[];
      }else{
        if(higher.length<5)throw Error('Need at least five complete higher timeframe candles.');
        var values=parser.run('pine','indicator("Closed higher timeframe")\nplot('+expr+')',higher,{baseSec:sec}).plots[0].v;
        if(!values.some(Number.isFinite))throw Error('Not enough higher timeframe data for this expression.');
      }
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
