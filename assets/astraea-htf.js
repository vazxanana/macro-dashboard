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
// Recognize closed-context numeric arithmetic without evaluating arbitrary
// source or resolving chart variables, calls or history inside the expression.
// The existing Pine interpreter handles precedence and numeric evaluation.
const projectionNumber=/(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?/y;
function fixedProjectionArithmetic(text,start){
  var at=start,count=0,dependent=false,compound=false;
  function space(){while(at<text.length&&/\s/.test(text[at]))at++;}
  function operand(depth){
    if(depth>8||++count>64)return false;
    space();
    if(text[at]==='+'||text[at]==='-'){
      compound=true;at++;
      return operand(depth+1);
    }
    if(text[at]==='('){
      compound=true;at++;
      if(!level(depth+1)||text[at]!==')')return false;
      at++;
      return true;
    }
    projection.lastIndex=at;
    var field=projection.exec(text);
    if(field){dependent=true;at=projection.lastIndex;return true;}
    projectionNumber.lastIndex=at;
    var literal=projectionNumber.exec(text);
    if(!literal||!Number.isFinite(Number(literal[0])))return false;
    at=projectionNumber.lastIndex;
    return true;
  }
  function level(depth){
    if(!operand(depth))return 0;
    var terms=1;space();
    while(text[at]&&'+-*/%'.includes(text[at])){
      compound=true;at++;
      if(!operand(depth))return 0;
      terms++;space();
    }
    return terms;
  }
  var terms=level(0);
  if(!terms||!dependent)return null;
  var raw=text.slice(start,at).replace(/\s+/g,'');
  return {expr:raw,end:at,compound,offsetSafe:!compound||terms===1&&raw[0]==='('};
}
function parseProjection(text,start,lower=false,valueOnly=false){
  var pattern=lower?lowerProjection:projection,at=start,parts=[];
  function space(){while(at<text.length&&/\s/.test(text[at]))at++;}
  space();
  var tuple=text[at]==='[';
  if(tuple)at++;
  for(;;){
    space();
    var field=fixedProjectionArithmetic(text,at);
    // Standalone lower-context ta.change keeps its established sparse-feed
    // implementation. The shared arithmetic grammar only uses reviewed
    // OHLC and derived projections; it does not admit nested requests.
    if(lower&&!field){
      pattern.lastIndex=at;
      var raw=pattern.exec(text);
      if(raw)field={expr:raw[0].replace(/\s+/g,''),end:pattern.lastIndex,offsetSafe:true};
    }
    if(!field)return null;
    at=field.end;space();
    var offset=/^\[\s*1\s*\]/.exec(text.slice(at));
    var previous=!!offset;
    if(previous){
      if(!field.offsetSafe)throw Error('Parenthesize the entire request.security arithmetic expression before adding [1].');
      at+=offset[0].length;space();
    }
    parts.push({expr:field.expr,previous,compound:!!field.compound});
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
      var rhs=text.slice(at),tok=null;
      if(key==='symbol'||key==='timeframe'){
        // Keep aliases and simple compile-time string expressions as tokens;
        // inspect resolves them before selecting or fetching an approved feed.
        var expr=fixedString(rhs);
        if(expr){
          args[key]=expr;
          at+=expr.end;
        }else{
          tok=(key==='symbol'?/^syminfo\.tickerid\b/:/^timeframe\.period\b/).exec(rhs);
          if(!tok)return null;
          args[key]={alias:true};
        }
      }else{
        tok=/^barmerge\.(gaps|lookahead)_(on|off)/.exec(rhs);
        if(!tok||tok[1]!==key)return null;
        args[key]=tok[2]==='on';
      }
      if(tok)at+=tok[0].length;
    }
    space();
    if(text[at]===')'){
      if(!args.symbol||!Object.hasOwn(args,'timeframe')||!args.expression)return null;
      return {...args.expression,end:at+1,frame:args.timeframe,symbol:args.symbol,
        opts:{gaps:args.gaps===true,lookahead:args.lookahead===true}};
    }
    if(text[at++]!==',')return null;
  }
  return null;
}
const AVAILABLE_TIMEFRAME_INPUTS=['1','2','5','10','15','30','60','120','180','240','360','480','720','1D'];
const selectedTimeframe=/^(?:[1-9]\d{0,3}|D|1D)$/;
function maskSource(source){return source.replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\/\/[^\n]*/g,x=>' '.repeat(x.length));}
function literal(text){
  return /^(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')$/.test(text)?text.slice(1,-1).replace(/\\(['"\\])/g,'$1'):null;
}
// No runtime code is evaluated to determine a data request. Recognize only
// bounded literal concatenation and names, with full-token checking by callers.
function fixedString(text){
  var at=0,parts=[];
  do{
    var part=/^[ \t]*(?:"([^"\\\r\n]*)"|'([^'\\\r\n]*)'|([A-Za-z_]\w*))[ \t]*/.exec(text.slice(at));
    if(!part||parts.length>=16)return null;
    parts.push({value:part[1]??part[2],name:part[3]});
    at+=part[0].length;
    // Leave member expressions like timeframe.period for alias recognition.
    if(text[at]==='.')return null;
    if(text[at]!=='+'||text[at+1]==='=')return {parts,end:at};
    at++;
  }while(at<text.length);
  return null;
}
function fixedStringConstants(source,mask){
  var constants=new Map(),assign=/^const[ \t]+string[ \t]+([A-Za-z_]\w*)[ \t]*=/gm;
  var candidates=0;
  for(var match of mask.matchAll(assign)){
    if(++candidates>100)throw Error('At most 100 fixed Pine string constant declarations per script.');
    var name=match[1],start=match.index+match[0].length;
    var end=source.indexOf('\n',start);
    if(end<0)end=source.length;
    var expr=fixedString(source.slice(start,end));
    if(!expr||!/^[ \t\r]*(?:\/\/[^\n]*)?$/.test(source.slice(start+expr.end,end))||
       /^[ \t\r\n]*\+/.test(mask.slice(end)))continue;
    var writes=new RegExp('^[ \\t]*(?:(?:string|var|varip|simple|const|input|series)[ \\t]+)*'+name+'[ \\t]*[:+*/%-]?=(?!=)','gm');
    var count=0;while(writes.exec(mask)&&count<2)count++;
    if(count!==1)continue;
    var value=resolveFixedString(expr,constants,start);
    if(value!==undefined)constants.set(name,{value,end});
  }
  return constants;
}
function resolveFixedString(expr,constants,before){
  var value='';
  for(var part of expr.parts){
    if(part.name){
      var known=constants.get(part.name);
      if(!known||known.end>=before)return undefined;
      value+=known.value;
    }else value+=part.value;
    if(value.length>128)return undefined;
  }
  return value;
}
function segments(raw){
  var out=[],start=0,quote='',depth=0;
  for(var i=0;i<raw.length;i++){
    var c=raw[i];
    if(quote){if(c==='\\')i++;else if(c===quote)quote='';continue;}
    if(c==='"'||c==="'"){quote=c;continue;}
    if(c==='['){if(depth++)return null;}
    else if(c===']'){if(--depth<0)return null;}
    else if(c===','&&!depth){out.push(raw.slice(start,i).trim());start=i+1;}
  }
  if(quote||depth)return null;
  out.push(raw.slice(start).trim());return out;
}
function parseInputTimeframe(text){
  var fields=['defval','title','options'],args=Object.create(null),named=false;
  var parts=segments(text);
  if(!parts||parts.length>fields.length)return null;
  for(var i=0;i<parts.length;i++){
    var item=parts[i],label=/^([A-Za-z_]\w*)\s*=\s*/.exec(item),key=fields[i];
    if(label){key=label[1];item=item.slice(label[0].length);named=true;}
    else if(named)return null;
    if(!fields.includes(key)||Object.hasOwn(args,key))return null;
    if(key==='options'){
      if(!/^\[[\s\S]*\]$/.test(item))return null;
      var values=segments(item.slice(1,-1));
      if(!values||values.length>32)return null;
      args.options=values.map(literal);
      if(args.options.some(value=>!selectedTimeframe.test(value||''))||new Set(args.options).size!==args.options.length)return null;
    }else{
      args[key]=literal(item);
      if(args[key]===null)return null;
    }
  }
  if(!selectedTimeframe.test(args.defval||'')||(args.options&&!args.options.includes(args.defval)))return null;
  return {defaultValue:args.defval,title:(args.title||'').slice(0,100),
    options:args.options||Array.from(new Set([args.defval,...AVAILABLE_TIMEFRAME_INPUTS]))};
}
function timeframeDeclarations(source,mask){
  var declarations=new Map();
  var assign=/^(?:string[ \t]+)?([A-Za-z_]\w*)[ \t]*=[ \t]*(input\.timeframe[ \t]*\([^\r\n]*\))[ \t\r]*$/gm;
  for(var match of mask.matchAll(assign)){
    var name=match[1],code=match[2],start=match.index+match[0].indexOf(code),end=start+code.length;
    var values=parseInputTimeframe(source.slice(start+code.indexOf('(')+1,end-1));
    var writes=new RegExp('^[ \\t]*(?:(?:string|var|varip|simple|const|input|series)[ \\t]+)*'+name+'[ \\t]*[:+*/-]?=(?!=)','gm');
    var count=0;while(writes.exec(mask)&&count<2)count++;
    declarations.set(name,{name,start,end,values:count===1?values:null});
    if(declarations.size>40)throw Error('At most 40 timeframe input declarations per script.');
  }
  return declarations;
}
function inputTimeframes(source){
  return Array.from(timeframeDeclarations(source,maskSource(source)).values()).filter(d=>d.values).map(d=>({name:d.name,...d.values}));
}
function inspect(source,inputValues,baseSec){
      var mask=maskSource(source),decls=timeframeDeclarations(source,mask);
      var choices=inputValues??{};
      if(typeof choices!=='object'||Array.isArray(choices))throw Error('Invalid Pine timeframe selections.');
      var binding=new Map(),constants=null;
      for(var key of Object.keys(choices)){
        var d=decls.get(key);
        if(!d?.values||!d.values.options.includes(choices[key]))throw Error('Invalid or unavailable Pine timeframe selection: '+key+'.');
      }
      for(var d of decls.values())if(d.values)binding.set(d.name,Object.hasOwn(choices,d.name)?choices[d.name]:d.values.defaultValue);
      if(/\b(?:obv|pvt|mfi|accdist|nvi|pvi|iii|wad|wvad|vwapband)\b/i.test(mask))throw Error('Volume data is unavailable in Edge Lab.');
      if(/\bastraea_htf_(?:\d+|array)\b/.test(mask))throw Error('Reserved internal higher timeframe identifier.');

      var calls=[],cache=new Map();
      function reserve(frame,symbol,expr,array,previous,gaps,closedTuple,compound=false){
        var key=(symbol||'self')+':'+frame+':'+expr+(array?':array':'')+(previous?':previous':'')+(gaps?':gaps':'')+(closedTuple?':closedTuple':'');
        if(!cache.has(key)){
          if(cache.size>=MAX_SERIES)throw Error('At most 40 distinct higher timeframe series per script.');
          cache.set(key,{name:'astraea_htf_'+cache.size,sec:frame,expr,symbol,array,previous,gaps,closedTuple,compound});
        }
        return cache.get(key).name;
      }
      // Follow the current logical statement across wrapped lines; a
      // request inside a local function cannot bind a top-level input.
      var loc=0,statement=0,depth=0;
      function contextualPrefix(at){
        for(;loc<at;loc++){
          var char=mask[loc];
          if(char==='('||char==='[')depth++;
          else if(char===')'||char===']')depth--;
          else if(char==='\n'&&depth<=0){depth=0;statement=loc+1;}
        }
        return mask.slice(statement,at);
      }
      var names=/\b(?:request|security)\b/g,match;
      while((match=names.exec(mask))){
        var text=source.slice(match.index),req,requestAt=match.index;
        try{
        if(/^request\.security(?=\s*\()/.test(text)){
          var input=fixedSecurity(text);
          if(!input)throw Error('Use request.security(syminfo.tickerid, "60", close), a supported market ID without lookahead, or a supported candle tuple.');
          var {parts,tuple,opts,end}=input;
          // Ordinary expressions align at the chart close that confirms the source
          // bar. Offset expressions align from the next chart open; both paths
          // use closed source candles only, including across requested markets.
          if(parts.some(p=>p.previous!==opts.lookahead))throw Error('Lookahead requires an explicit [1] on every requested expression; without lookahead use unshifted fields.');
          var selected='',market='';
          function requestString(expr,role){
            if(expr.alias)return '';
            if(!expr.parts.some(p=>p.name))return resolveFixedString(expr,new Map(),match.index);
            var prefix=contextualPrefix(match.index),name=expr.parts.length===1?expr.parts[0].name:null;
            if(!/^[ \t]/.test(prefix)&&!prefix.includes('=>')){
              var declared=decls.get(name);
              if(role==='timeframe'&&declared?.values&&declared.end<=match.index)return binding.get(name);
              constants??=fixedStringConstants(source,mask);
              var fixed=resolveFixedString(expr,constants,match.index);
              if(fixed!==undefined)return fixed;
            }
            if(role==='timeframe')
              throw Error('Use an unmodified top-level input.timeframe with literal choices or an earlier const string for request.security timeframe: '+(name||'expression')+'.');
            throw Error('Use a supported market ID or an earlier unmodified top-level const string for request.security symbol.');
          }
          selected=requestString(input.frame,'timeframe');
          market=requestString(input.symbol,'symbol');
          if(selected!==''&&!selectedTimeframe.test(selected||''))
            throw Error('Use a supported numeric or daily interval for request.security timeframe.');
          if(market!==''&&!/^[A-Za-z0-9:._-]{2,30}$/.test(market||''))
            throw Error('Use a supported market ID for request.security symbol.');
          // The fixed projection's expression cannot contain another
          // request, so these aliases resolve against the chart context.
          var frame=selected===''?(Number.isSafeInteger(baseSec)&&baseSec>0?baseSec:null):
            /D$/.test(selected)?86400:Number(selected)*60;
          var symbol=market===''?null:resolveMarket(market);
          var ids=parts.map(p=>reserve(frame,symbol,p.expr,false,p.previous,opts.gaps,false,p.compound));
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
        }catch(e){
          if(e&&typeof e==='object'&&!e.line){e.line=source.slice(0,requestAt).split('\n').length;e.message+=' (line '+e.line+')';}
          throw e;
        }
      }

for(var d of decls.values())if(binding.has(d.name))calls.push([d.start,d.end,JSON.stringify(binding.get(d.name))]);
return {calls,cache,needsVolume:/\b(?:volume|vwma|vwap)\b/i.test(mask)};}
function requirements(source,baseSec,inputValues){return Array.from(inspect(source,inputValues,baseSec).cache.values()).filter(x=>x.array||x.symbol||(x.sec!==null&&baseSec>0&&(x.sec<baseSec||x.sec%baseSec!==0))).map(x=>({symbol:x.symbol||'self',sec:x.sec})).filter((x,i,a)=>a.findIndex(y=>y.symbol===x.symbol&&y.sec===x.sec)===i);}
function fieldValue(b,expr){
  return expr==='time'?b.time*1000:expr==='hl2'?(b.high+b.low)/2:expr==='hlc3'?(b.high+b.low+b.close)/3:
    expr==='ohlc4'?(b.open+b.high+b.low+b.close)/4:b[expr];
}
function confirmedEnd(bar,seconds){
  if(bar.end==null)return bar.time+seconds;
  if(!Number.isSafeInteger(bar.end)||bar.end<=bar.time||(seconds<86400&&bar.end>bar.time+seconds))
    throw Error('Invalid comparison candle closing time.');
  return bar.end;
}
function prepare(source,bars,parser,baseSec,external,inputValues,options){
if(!baseSec&&bars.length>1)baseSec=bars.reduce((minimum,b,i)=>i?Math.min(minimum,b.time-bars[i-1].time):minimum,Infinity);
var {calls,cache,needsVolume}=inspect(source,inputValues,baseSec),series=Object.create(null);
if(needsVolume&&(!bars.length||bars.some(b=>!Number.isFinite(b.volume)||b.volume<0)||!bars.some(b=>b.volume>0))){
  throw Error('Volume data is unavailable or incomplete for this series. Select candles with reported volume.');
}
if(!calls.length)return {source,bars};
if(!bars.length)throw Error('Load historical chart candles before requesting comparison data.');
      const chartInfo=options?.syminfo||syminfoOf(options?.market);
      const dayOpen=chartInfo.timezone==='America/New_York'?chartInfo.dayOpen:0;
      var contexts=new Map();
      for(var spec of cache.values()){
      var sec=spec.sec,expr=spec.expr;
      if(sec===null)throw Error('Use an exact chart interval for chart-context Pine requests.');
      if(!(baseSec>0))throw Error('Invalid chart timeframe.');var lower=sec<baseSec;if(lower&&spec.previous)throw Error('Lower-timeframe lookahead tuples are not supported.');
      if(spec.array&&sec>baseSec)throw Error('security_lower_tf requires a timeframe no higher than the chart.');
      if(spec.closedTuple){
        if(!Number.isSafeInteger(baseSec)||baseSec%sec!==0)throw Error('Closed lower timeframe tuples require a timeframe that divides the chart timeframe.');
        if(bars.some((b,i)=>!Number.isSafeInteger(b.time)||b.time%sec||(i&&b.time<bars[i-1].time+baseSec)))throw Error('Closed lower timeframe tuples require aligned, non-overlapping chart candles.');
      }
      var independent=spec.array||lower||!!spec.symbol||sec%baseSec!==0,market=spec.symbol||'self';
      var contextKey=market+':'+sec+':'+independent,context=contexts.get(contextKey);
      if(!context){
      var higher=[],ends=[],head=null,count=0,partialOpen=null;
      if(independent){
        var rows=external&&external[market+':'+sec];
        if(!Array.isArray(rows))throw Error('Load comparison candles for '+market+' at '+sec+' seconds first.');if(rows.length>100000)throw Error('Comparison candle limit exceeded (100,000 per series).');
        const finalBar=bars[bars.length-1],cutoff=confirmedEnd(finalBar,baseSec);
        higher=rows.filter(b=>b.time<cutoff&&confirmedEnd(b,sec)<=cutoff);
        // A still-open source candle can release the previous value. Keep
        // only its opening time, never its developing OHLC or volume.
        if(sec>=baseSec){
          const partial=rows.find(b=>b.time<=finalBar.time&&confirmedEnd(b,sec)>cutoff);
          if(partial){
            if(!Number.isSafeInteger(partial.time)||partial.time%sec)throw Error('Invalid comparison candle data.');
            partialOpen=partial.time;
          }
        }
        if(higher.some((b,i)=>!Number.isSafeInteger(b.time)||b.time%sec||[b.open,b.high,b.low,b.close].some(v=>!Number.isFinite(v))||b.high<Math.max(b.open,b.close)||b.low>Math.min(b.open,b.close)||(i&&b.time<=higher[i-1].time)))throw Error('Invalid comparison candle data.');
      }else{
      bars.forEach(function(b,i){
        const anchor=sec<86400&&dayOpen>0&&dayOpen<24?parser.sessionStart(b.time,dayOpen):0;
        if(!Number.isSafeInteger(b.time)||(b.time-anchor)%baseSec||(i&&b.time<=bars[i-1].time))throw Error('Unaligned candle times.');
        if((b.time-anchor)%sec===0){
          head={time:b.time,open:b.open,high:b.high,low:b.low,close:b.close};count=1;
        }else if(head&&b.time-bars[i-1].time===baseSec){
          head.high=Math.max(head.high,b.high);head.low=Math.min(head.low,b.low);head.close=b.close;count++;
        }else head=null;
        // A shorter final chart candle can close the intraday session.
        // A missing chart row alone is not evidence of a session boundary.
        if(head){
          const shortEnd=sec<86400&&b.end!=null&&confirmedEnd(b,baseSec)<b.time+baseSec&&
            (!bars[i+1]||bars[i+1].time>=head.time+sec);
          if(shortEnd)head.end=b.end;
          if(shortEnd||count===sec/baseSec){higher.push(head);ends.push(i);head=null;}
        }
      });
      }
      context={higher,ends,partialOpen};contexts.set(contextKey,context);
      }
      var {higher,ends,partialOpen}=context;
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
        if(!spec.compound&&higher.length<5)throw Error('Need at least five complete higher timeframe candles.');
        var version=spec.compound&&/^\s*\/\/@version\s*=\s*(\d+)\b/m.exec(source)?.[1];
        var prefix=version?'//@version='+version+'\n':'';
        var values=higher.length?parser.run('pine',prefix+'indicator("Closed higher timeframe")\nplot('+expr+')',higher,{baseSec:sec,allowShortProjection:spec.compound}).plots[0].v:[];
        if(!spec.compound&&!values.some(Number.isFinite))throw Error('Not enough higher timeframe data for this expression.');
      }
      if(spec.array){
        var cursor=0;
        series[spec.name]=bars.map(b=>{
          const cutoff=confirmedEnd(b,baseSec),arr=[];
          while(cursor<higher.length&&higher[cursor].time<b.time)cursor++;
          while(cursor<higher.length&&confirmedEnd(higher[cursor],sec)<=cutoff){
            const v=values[cursor++];
            arr.push(Number.isFinite(v)?v:null);
            if(arr.length>10000)throw Error('Intrabar array exceeds 10,000 values.');
          }
          return arr;
        });
        continue;
      }
      var index=-1;
      series[spec.name]=bars.map(function(b,i){
        var prior=index;
        if(independent&&sec>=baseSec){
          // A history offset counts actual source observations, not elapsed
          // intervals. Without an offset, carry the last confirmation across
          // missing source periods unless gaps_on requests a sparse series.
          const cutoff=spec.previous?b.time:confirmedEnd(b,baseSec);
          while(higher[index+1]){
            const release=spec.previous?(higher[index+2]?.time??partialOpen):confirmedEnd(higher[index+1],sec);
            if(release==null||release>cutoff)break;
            index++;
          }
        }else if(independent){
          const cutoff=confirmedEnd(b,baseSec);
          while(higher[index+1]&&confirmedEnd(higher[index+1],sec)<=cutoff)index++;
          if(index<0||higher[index].time<b.time)return null;
        }else if(spec.previous){while(ends[index+1]!==undefined&&ends[index+1]<i)index++;}else if(ends[index+1]===i)index++;
        if(spec.gaps&&index===prior)return null;
        var v=values[index];return Number.isFinite(v)?v:null;
      });
      }
      calls.sort((a,b)=>b[0]-a[0]).forEach(function(pair){source=source.slice(0,pair[0])+pair[2]+source.slice(pair[1]);});
      return {source:source,bars:bars,externalSeries:series};
    }
// ── open mode (22 Dec 2026): how the editors run a script. The engine evaluates request.security itself, for any expression; this only
// finds out which candles a script asks for (a short trial run on the first candles) and hands them over with the market's own facts.
const PAIR_FEEDS=/^(?:fx|fx_idc|forexcom|fxcm|oanda|capitalcom|pepperstone|icmarkets|eightcap|blackbull|saxo|tvc|fxopen|vantage|cmcmarkets):/i;
function marketOf(name){
  const q=String(name).trim().toLowerCase(),exact=marketMap.get(q);if(exact)return exact==='dxy'?null:exact;
  // the same pair or metal at another broker is read from this site's own feed; an index or a share is never swapped for a look-alike
  const bare=q.replace(PAIR_FEEDS,''),key=bare!==q&&/^[a-z]{6}$/.test(bare)?marketMap.get(bare):null;
  return key||({'tvc:gold':'xau','tvc:silver':'xag','tvc:platinum':'xpt','tvc:palladium':'xpd'})[q]||null;
}
function syminfoOf(market){
  const coin=/^(btc|eth|sol|xrp)(?:[_-]?usd)?$/i.exec(String(market||'')); // the site's crypto candles are Kraken's
  if(coin){const base=coin[1].toUpperCase(),ticker=base+'USD';return {ticker,tickerid:'KRAKEN:'+ticker,main_tickerid:'KRAKEN:'+ticker,prefix:'KRAKEN',root:ticker,currency:'USD',basecurrency:base,description:base+' / USD',type:'crypto',timezone:'Etc/UTC'};}
  const row=MARKETS.find(m=>m[0]===market),id=row?row[1]:String(market||'').toUpperCase();
  if(!row||id.includes('*'))return {ticker:id.replace(/\W/g,'')||'CHART',tickerid:id.replace(/\W/g,'')||'CHART',prefix:'',timezone:'Etc/UTC',type:row?'cfd':'crypto'};
  const [base,quote]=id.split('_'),ticker=base+quote,fx=/^[A-Z]{3}$/.test(base)&&!/^X[A-Z]{2}$/.test(base);
  return {ticker,tickerid:'OANDA:'+ticker,main_tickerid:'OANDA:'+ticker,prefix:'OANDA',root:ticker,currency:quote,basecurrency:/^[A-Z]{3}$/.test(base)?base:'',description:base+' / '+quote,type:fx?'forex':'cfd',timezone:'America/New_York',dayOpen:fx?17:18};
}
function contract(bars,options){
  // spot and CFD symbols: one contract is one unit of the price (a point value of 1); the tick is the price's own last decimal
  const o={...options},said=[];
  if(!(o.mintick>0)){let digits=0;for(const b of bars.slice(-400))for(const v of [b.open,b.high,b.low,b.close]){const t=String(+v.toFixed(6)),d=t.includes('.')?t.length-t.indexOf('.')-1:0;if(d>digits)digits=d;}o.mintick=Number('1e-'+Math.min(6,digits));said.push('tick '+o.mintick);}
  if(!(o.pointValue>0)){o.pointValue=1;said.push('point value 1');}
  if(!(o.quantityStep>0)){o.quantityStep=.0001;o.assumedQuantityStep=true;}
  o.assumed=said;return o;
}
// The indicator library most published scripts import (TradingView/ta), written here from its public description: the same names, the
// same order of values. A script's own pasted source always wins over it.
// The average of the values at the same time of the period, over the last periods (ta.relativeVolume and RelativeValue share it).
const SAME_TIME=`averageBySlot(float source, int length, bool anchor, int began, bool isCumulative) =>
    var array<int> offsets = array.new_int()
    var array<float> values = array.new_float()
    var array<int> starts = array.new_int()
    var array<int> reads = array.new_int()
    var float total = 0.0
    if anchor or array.size(starts) == 0
        array.push(starts, array.size(offsets))
        total := 0.0
        if array.size(starts) > length + 1
            array.shift(starts)
        array.clear(reads)
        for i = 0 to array.size(starts) - 1
            array.push(reads, array.get(starts, i))
    total := total + nz(source)
    int offset = time - began
    array.push(offsets, offset)
    array.push(values, isCumulative ? total : source)
    int periods = array.size(starts) - 1
    float sum = 0.0
    if periods >= length
        for i = 0 to periods - 1
            int last = array.get(starts, i + 1) - 1
            int at = array.get(reads, i)
            while at < last and array.get(offsets, math.min(at + 1, last)) <= offset
                at := at + 1
            array.set(reads, i, at)
            sum := sum + array.get(values, at)
    periods >= length ? sum / length : na
`;
const TA_LIBRARY=`//@version=5
library("ta")
export ao(float source = hl2, int shortLength = 5, int longLength = 34) => ta.sma(source, shortLength) - ta.sma(source, longLength)
export rma2(series float src, series float length) =>
    float a = 1.0 / length
    var float r = na
    r := na(r[1]) ? src : a * src + (1 - a) * nz(r[1])
    r
export ema2(series float src, series float length) =>
    float a = 2.0 / (length + 1)
    var float r = na
    r := na(r[1]) ? src : a * src + (1 - a) * nz(r[1])
    r
export atr2(series float length) => rma2(ta.tr(true), length)
export dema(float source, simple int length) =>
    float e = ta.ema(source, length)
    2 * e - ta.ema(e, length)
export dema2(series float src, series float length) =>
    float e = ema2(src, length)
    2 * e - ema2(e, length)
export tema(float source, simple int length) =>
    float e1 = ta.ema(source, length)
    float e2 = ta.ema(e1, length)
    3 * (e1 - e2) + ta.ema(e2, length)
export tema2(series float src, series float length) =>
    float e1 = ema2(src, length)
    float e2 = ema2(e1, length)
    3 * (e1 - e2) + ema2(e2, length)
export trima(float source, simple int length) => ta.sma(ta.sma(source, math.ceil(length / 2)), math.floor(length / 2) + 1)
export t3(float source, simple int length, simple float vf = 0.7) =>
    float e1 = ta.ema(source, length)
    float e2 = ta.ema(e1, length)
    float g1 = e1 * (1 + vf) - e2 * vf
    float e3 = ta.ema(g1, length)
    float e4 = ta.ema(e3, length)
    float g2 = e3 * (1 + vf) - e4 * vf
    float e5 = ta.ema(g2, length)
    float e6 = ta.ema(e5, length)
    e5 * (1 + vf) - e6 * vf
export trix(float source, simple int length, simple int signalLength = 9, simple bool exponential = true) =>
    float e = ta.ema(ta.ema(ta.ema(exponential ? math.log(source) : source, length), length), length)
    float t = exponential ? 10000 * ta.change(e) : 100 * ta.roc(e, 1)
    float s = ta.ema(t, signalLength)
    [t, s, t - s]
export aroon(simple int length) =>
    float up = 100 * (ta.highestbars(high, length + 1) + length) / length
    float dn = 100 * (ta.lowestbars(low, length + 1) + length) / length
    [up, dn]
export allTimeHigh(series float src = high) => ta.max(src)
export allTimeLow(series float src = low) => ta.min(src)
export changePercent(series float newValue, series float oldValue) => (newValue - oldValue) / math.abs(oldValue) * 100
export coppock(float source, simple int longLength, simple int shortLength, simple int smoothLength) => ta.wma(ta.roc(source, longLength) + ta.roc(source, shortLength), smoothLength)
export dm(simple int length) =>
    float up = ta.change(high)
    float dn = -ta.change(low)
    [ta.rma(na(up) ? na : up > dn and up > 0 ? up : 0, length), ta.rma(na(dn) ? na : dn > up and dn > 0 ? dn : 0, length)]
export donchian(int length) => [ta.highest(length), ta.lowest(length), math.avg(ta.highest(length), ta.lowest(length))]
export eom(simple int length, simple int div = 10000) => ta.sma(div * ta.change(hl2) * (high - low) / volume, length)
export highestSince(series bool cond, series float source = high) =>
    var float r = na
    r := cond or na(r) ? source : math.max(r, source)
    r
export lowestSince(series bool cond, series float source = low) =>
    var float r = na
    r := cond or na(r) ? source : math.min(r, source)
    r
export ichimoku(simple int conLength, simple int baseLength, simple int senkouLength) =>
    float con = math.avg(ta.lowest(conLength), ta.highest(conLength))
    float bas = math.avg(ta.lowest(baseLength), ta.highest(baseLength))
    float s2 = math.avg(ta.lowest(senkouLength), ta.highest(senkouLength))
    [con, bas, math.avg(con, bas), s2]
export ift(float source) => (math.exp(2 * source) - 1) / (math.exp(2 * source) + 1)
${SAME_TIME}export relativeVolume(simple int length = 10, simple string anchorTimeframe = "", simple bool isCumulative = false, simple bool adjustRealtime = false) =>
    bool fresh = timeframe.change(anchorTimeframe)
    var float sum = 0.0
    sum := fresh ? volume : nz(sum[1]) + volume
    float now = anchorTimeframe == "" or not isCumulative ? volume : sum
    float plain = ta.sma(volume, length)[1]
    float slot = averageBySlot(volume, length, fresh, nz(time(anchorTimeframe), time), isCumulative)
    float past = anchorTimeframe == "" ? plain : slot
    [now, past, now / past]
export rms(float source, int length) => math.sqrt(math.sum(math.pow(source, 2), length) / length)
export rwi(simple int length) =>
    float a = ta.atr(length) * math.sqrt(length)
    [(high - low[length]) / a, (high[length] - low) / a]
export stochFull(simple int periodK, simple int smoothK, simple int periodD) =>
    float k = ta.sma(ta.stoch(close, high, low, periodK), smoothK)
    [k, ta.sma(k, periodD)]
export stochRsi(simple int lengthRsi, simple int periodK, simple int smoothK, simple int periodD, float source = close) =>
    float v = ta.rsi(source, lengthRsi)
    float k = ta.sma(ta.stoch(v, v, v, periodK), smoothK)
    [k, ta.sma(k, periodD)]
export supertrend2(series float factor, series float atrLength, simple bool wicks = false) =>
    float a = atr2(atrLength)
    float hp = wicks ? high : close
    float lp = wicks ? low : close
    float up = hl2 + factor * a
    float dn = hl2 - factor * a
    dn := dn > nz(dn[1]) or lp[1] < nz(dn[1]) ? dn : nz(dn[1])
    up := up < nz(up[1]) or hp[1] > nz(up[1]) ? up : nz(up[1])
    var float st = na
    int dir = na
    float was = st[1]
    if na(a[1])
        dir := 1
    else if was == nz(up[1])
        dir := hp > up ? -1 : 1
    else
        dir := lp < dn ? 1 : -1
    st := dir == -1 ? dn : up
    [st, dir]
export supertrend(series float factor, simple int atrLength, simple bool wicks = false) =>
    [s, d] = supertrend2(factor, atrLength, wicks)
    [s, d]
export uo(simple int fastLen, simple int midLen, simple int slowLen) =>
    float h1 = math.max(high, close[1])
    float l1 = math.min(low, close[1])
    float bp = close - l1
    float tr1 = h1 - l1
    float a1 = math.sum(bp, fastLen) / math.sum(tr1, fastLen)
    float a2 = math.sum(bp, midLen) / math.sum(tr1, midLen)
    float a3 = math.sum(bp, slowLen) / math.sum(tr1, slowLen)
    100 * (4 * a1 + 2 * a2 + a3) / 7
export vhf(float source, simple int length) => (ta.highest(source, length) - ta.lowest(source, length)) / math.sum(math.abs(ta.change(source)), length)
export vi(simple int length) =>
    float s = math.sum(ta.atr(1), length)
    [math.sum(math.abs(high - low[1]), length) / s, math.sum(math.abs(low - high[1]), length) / s]
export vStop2(series float source, series float atrLength, series float atrFactor) =>
    float a = nz(atr2(atrLength) * atrFactor, ta.tr)
    var bool up = true
    var float mx = na
    var float mn = na
    var float stop = na
    float src = nz(source, close)
    mx := math.max(nz(mx, src), src)
    mn := math.min(nz(mn, src), src)
    stop := nz(up ? math.max(nz(stop, mx - a), mx - a) : math.min(nz(stop, mn + a), mn + a), src)
    bool now = src - stop >= 0.0
    bool flipped = now != up and bar_index > 0
    up := now
    if flipped
        mx := src
        mn := src
        stop := up ? mx - a : mn + a
    [stop, up]
export vStop(series float source, simple int atrLength, simple float atrFactor) =>
    [s, u] = vStop2(source, atrLength, atrFactor)
    [s, u]
export williamsFractal(series int period) =>
    bool hiOk = true
    bool loOk = true
    for i = 1 to period
        if high[period - i] >= high[period] or high[period + i] >= high[period]
            hiOk := false
        if low[period - i] <= low[period] or low[period + i] <= low[period]
            loOk := false
    [hiOk, loOk]
export requestUpAndDownVolume(simple string lowerTimeframe) =>
    [upV, dnV] = request.security_lower_tf(syminfo.tickerid, lowerTimeframe, [close >= open ? volume : 0.0, close < open ? volume : 0.0])
    float u = array.sum(upV)
    float d = array.sum(dnV)
    [nz(u), -nz(d), nz(u) - nz(d)]
export requestVolumeDelta(simple string lowerTimeframe, simple string cumulativePeriod = "D") =>
    [upV, dnV] = request.security_lower_tf(syminfo.tickerid, lowerTimeframe, [close >= open ? volume : 0.0, close < open ? volume : 0.0])
    float run = 0.0
    float top = 0.0
    float low1 = 0.0
    if array.size(upV) > 0
        for i = 0 to array.size(upV) - 1
            run += array.get(upV, i) - array.get(dnV, i)
            top := math.max(top, run)
            low1 := math.min(low1, run)
    var float opened = 0.0
    var float total = 0.0
    if timeframe.change(cumulativePeriod)
        total := 0.0
    opened := total
    total := total + run
    [opened, opened + top, opened + low1, total]
`;
// Four more libraries that published scripts import often, written here the same way: the public names and the public description, our code.
const ZIGZAG_LIBRARY=`//@version=6
library("ZigZag", overlay = true)
export type Settings
    float devThreshold = 5.0
    int depth = 10
    color lineColor = #2962FF
    bool extendLast = true
    bool displayReversalPrice = true
    bool displayCumulativeVolume = true
    bool displayReversalPriceChange = true
    string differencePriceMode = "Absolute"
    bool draw = true
    bool allowZigZagOnOneBar = true
export type Pivot
    line ln
    label lb
    bool isHigh
    float vol
    chart.point start
    chart.point end
export type ZigZag
    Settings settings
    array<Pivot> pivots
    float sumVol = 0
    Pivot extend = na
export newInstance(Settings settings = na) =>
    Settings used = na(settings) ? Settings.new() : settings
    ZigZag.new(used, array.new<Pivot>(), 0.0, na)
export method lastPivot(ZigZag this) =>
    this.pivots.size() == 0 ? na : this.pivots.last()
words(Settings s, Pivot p) =>
    string t = ""
    if s.displayReversalPrice
        t += str.tostring(p.end.price, format.mintick)
    if s.displayReversalPriceChange
        float gap = p.end.price - p.start.price
        string size = s.differencePriceMode == "Absolute" ? str.tostring(gap, format.mintick) : str.tostring(gap * 100.0 / p.start.price, format.percent)
        t += " (" + (gap > 0 ? "+" : "") + size + ")"
    if s.displayCumulativeVolume
        t += (t == "" ? "" : "\\n") + str.tostring(p.vol, format.volume)
    t
show(Settings s, Pivot p) =>
    if s.draw
        bool named = s.displayReversalPrice or s.displayReversalPriceChange or s.displayCumulativeVolume
        if na(p.ln)
            p.ln := line.new(p.start, p.end, xloc.bar_time, color = s.lineColor, width = 2)
        else
            line.set_first_point(p.ln, p.start)
            line.set_second_point(p.ln, p.end)
        if named
            if na(p.lb)
                p.lb := label.new(p.end, words(s, p), xloc.bar_time, color = color(na), style = p.isHigh ? label.style_label_down : label.style_label_up, textcolor = s.lineColor)
            else
                label.set_point(p.lb, p.end)
                label.set_text(p.lb, words(s, p))
    true
turn(series float source, simple bool isHigh, int length) =>
    float p = nz(source[length])
    bool found = bar_index >= length
    if found
        for i = 0 to length * 2
            float other = source[i]
            if i < length
                if isHigh ? other > p : other < p
                    found := false
                    break
            if i > length
                if isHigh ? other >= p : other <= p
                    found := false
                    break
    found ? chart.point.new(time[length], bar_index - length, p) : na
take(ZigZag this, chart.point at, bool isHigh) =>
    bool changed = false
    int count = this.pivots.size()
    if count == 0
        Pivot first = Pivot.new(na, na, isHigh, this.sumVol, at, at)
        this.pivots.push(first)
        this.sumVol := 0.0
        changed := true
    else
        Pivot last = this.pivots.last()
        if last.isHigh == isHigh
            if isHigh ? at.price > last.end.price : at.price < last.end.price
                if count == 1
                    last.start := at
                last.end := at
                last.vol += this.sumVol
                this.sumVol := 0.0
                show(this.settings, last)
                changed := true
        else
            float dev = 100.0 * (at.price - last.end.price) / math.abs(last.end.price)
            if (isHigh and dev >= this.settings.devThreshold) or (not isHigh and dev <= -this.settings.devThreshold)
                Pivot next = Pivot.new(na, na, isHigh, this.sumVol, last.end, at)
                this.sumVol := 0.0
                show(this.settings, next)
                this.pivots.push(next)
                changed := true
    changed
export method update(ZigZag this) =>
    int length = math.max(2, math.floor(this.settings.depth / 2))
    this.sumVol += nz(volume[length])
    chart.point top = turn(high, true, length)
    chart.point bottom = turn(low, false, length)
    bool changed = false
    if not na(top)
        changed := take(this, top, true)
    if not na(bottom) and (this.settings.allowZigZagOnOneBar or not changed)
        bool more = take(this, bottom, false)
        changed := changed or more
    if this.settings.extendLast and barstate.islast and this.pivots.size() > 0
        Pivot last = this.pivots.last()
        bool up = not last.isHigh
        float edge = up ? high : low
        chart.point to = chart.point.new(time, bar_index, edge)
        for i = 0 to length - 1
            float other = up ? high[i] : low[i]
            if up ? other > edge : other < edge
                edge := other
                to := chart.point.new(time[i], bar_index - i, edge)
        if na(this.extend)
            this.extend := Pivot.new(na, na, up, this.sumVol, last.end, to)
        this.extend.isHigh := up
        this.extend.start := last.end
        this.extend.end := to
        this.extend.vol := this.sumVol
        show(this.settings, this.extend)
        changed := true
    changed
`;
const VISIBLE_LIBRARY=`//@version=5
library("VisibleChart", overlay = true)
export barIsVisible() => time >= chart.left_visible_bar_time and time <= chart.right_visible_bar_time
export bars() =>
    var int count = 0
    if barIsVisible()
        count += 1
    count
export leftBarIndex() => ta.valuewhen(barIsVisible() and not nz(barIsVisible()[1]), bar_index, 0)
export rightBarIndex() => ta.valuewhen(barIsVisible(), bar_index, 0)
export highBarTime() =>
    var float top = na
    var int at = na
    if barIsVisible() and high >= nz(top, high)
        top := high
        at := time
    at
export lowBarTime() =>
    var float bottom = na
    var int at = na
    if barIsVisible() and low <= nz(bottom, low)
        bottom := low
        at := time
    at
export highBarIndex() =>
    var float top = na
    var int at = na
    if barIsVisible() and high >= nz(top, high)
        top := high
        at := bar_index
    at
export lowBarIndex() =>
    var float bottom = na
    var int at = na
    if barIsVisible() and low <= nz(bottom, low)
        bottom := low
        at := bar_index
    at
export high() =>
    var float top = na
    if barIsVisible() and high >= nz(top, high)
        top := high
    top
export low() =>
    var float bottom = na
    if barIsVisible() and low <= nz(bottom, low)
        bottom := low
    bottom
export open() =>
    var float first = na
    if time == chart.left_visible_bar_time
        first := open
    first
export close() =>
    var float last = na
    if barIsVisible()
        last := close
    last
export volume() =>
    var float total = 0.0
    if barIsVisible()
        total += nz(volume)
    total
export ohlcv() =>
    var float o = na
    var float h = na
    var float l = na
    var float c = na
    var float v = 0.0
    if barIsVisible()
        o := na(o) ? open : o
        h := math.max(nz(h, high), high)
        l := math.min(nz(l, low), low)
        c := close
        v += nz(volume)
    [o, h, l, c, v]
export chartXTimePct(series float pct) => chart.left_visible_bar_time + int((chart.right_visible_bar_time - chart.left_visible_bar_time) * pct / 100)
export chartYPct(series float pct) =>
    [o, h, l, c, v] = ohlcv()
    l + (h - l) * pct / 100
`;
const AVERAGES_LIBRARY=`//@version=5
library("ConditionalAverages")
export avgWhen(series float source, series bool condition) =>
    var float total = 0.0
    var int count = 0
    if condition and not na(source)
        total += source
        count += 1
    count > 0 ? total / count : na
export totalForTimeWhen(series float source, simple int ms, series bool condition = true, simple int minBars = 1) =>
    var array<float> kept = array.new_float()
    var array<int> times = array.new_int()
    var float total = 0.0
    if condition and not na(source)
        array.push(kept, source)
        array.push(times, time)
        total += source
    while array.size(kept) > minBars and array.size(kept) > 0 and time - array.get(times, 0) >= ms
        total -= array.shift(kept)
        array.shift(times)
    total
export avgWhenLast(series float source, series bool condition, simple int count) =>
    var array<float> kept = array.new_float()
    if condition
        array.push(kept, source)
        if array.size(kept) > count
            array.shift(kept)
    array.avg(kept)
export avgWhenInLast(series float source, series bool condition, simple int length) =>
    math.sum(condition ? nz(source) : 0.0, length) / math.sum(condition ? 1 : 0, length)
export avgSince(series float source, series bool condition) =>
    var float total = na
    var int count = 0
    if condition
        total := source
        count := 1
    else if not na(total)
        total += source
        count += 1
    count > 0 ? total / count : na
`;
const ALLTIME_LIBRARY=`//@version=5
library("AllTimeHighLow")
export hi(series float source = high) =>
    var float top = source
    top := math.max(nz(source, top), nz(top, source))
    top
export lo(series float source = low) =>
    var float bottom = source
    bottom := math.min(nz(source, bottom), nz(bottom, source))
    bottom
`;
const SERIES_LIBRARY=`//@version=5
library("getSeries")
export whenSince(series float src, series bool when, simple int length) =>
    var array<float> kept = array.new_float()
    if when
        array.push(kept, src)
        if array.size(kept) > length
            array.shift(kept)
    kept
export rollOnTimeWhen(series float src, simple int timeWindow, series bool cond = true, simple int minBars = 1) =>
    var array<float> kept = array.new_float()
    var array<int> times = array.new_int()
    if cond
        array.push(kept, src)
        array.push(times, time)
    while array.size(times) > minBars and time - array.first(times) >= timeWindow
        array.shift(times)
        array.shift(kept)
    kept
`;
const RATING_LIBRARY=`//@version=5
library("TechnicalRating")
side(series bool buy, series bool sell) => buy ? 1.0 : sell ? -1.0 : 0.0
against(series float ma) => na(ma) or na(close) ? na : ma == close ? 0.0 : ma < close ? 1.0 : -1.0
middle(int length) => math.avg(ta.lowest(length), ta.highest(length))
export calcRatingAll() =>
    array<float> m = array.new_float()
    float s10 = ta.sma(close, 10)
    float s20 = ta.sma(close, 20)
    float s30 = ta.sma(close, 30)
    float s50 = ta.sma(close, 50)
    float s100 = ta.sma(close, 100)
    float s200 = ta.sma(close, 200)
    float e10 = ta.ema(close, 10)
    float e20 = ta.ema(close, 20)
    float e30 = ta.ema(close, 30)
    float e50 = ta.ema(close, 50)
    float e100 = ta.ema(close, 100)
    float e200 = ta.ema(close, 200)
    float h9 = ta.hma(close, 9)
    float vw = ta.vwma(close, 20)
    float conversion = middle(9)
    float base = middle(26)
    float span1 = math.avg(conversion, base)[25]
    float span2 = middle(52)[25]
    array.push(m, against(s10))
    array.push(m, against(s20))
    array.push(m, against(s30))
    array.push(m, against(s50))
    array.push(m, against(s100))
    array.push(m, against(s200))
    array.push(m, against(e10))
    array.push(m, against(e20))
    array.push(m, against(e30))
    array.push(m, against(e50))
    array.push(m, against(e100))
    array.push(m, against(e200))
    array.push(m, against(h9))
    array.push(m, against(vw))
    bool cloudBuy = span1 > span2 and close > span1 and close > base and conversion > base
    bool cloudSell = span1 < span2 and close < span2 and close < base and conversion < base
    array.push(m, na(span1) or na(span2) ? na : side(cloudBuy, cloudSell))
    float mas = array.avg(m)
    array<float> o = array.new_float()
    float trend = ta.ema(close, 50)
    bool up = close > trend
    bool down = close < trend
    float rsi = ta.rsi(close, 14)
    float k = ta.sma(ta.stoch(close, high, low, 14), 3)
    float d = ta.sma(k, 3)
    float cci = ta.cci(close, 20)
    [plus, minus, adx] = ta.dmi(14, 14)
    float ao = ta.sma(hl2, 5) - ta.sma(hl2, 34)
    float mom = ta.mom(close, 10)
    [macdLine, signalLine, histLine] = ta.macd(close, 12, 26, 9)
    float rk = ta.sma(ta.stoch(rsi, rsi, rsi, 14), 3)
    float rd = ta.sma(rk, 3)
    float wr = ta.wpr(14)
    float power = ta.ema(close, 13)
    float bull = high - power
    float bear = low - power
    float bp = close - math.min(low, close[1])
    float tr1 = math.max(high, close[1]) - math.min(low, close[1])
    float uo = 100.0 * (4.0 * math.sum(bp, 7) / math.sum(tr1, 7) + 2.0 * math.sum(bp, 14) / math.sum(tr1, 14) + math.sum(bp, 28) / math.sum(tr1, 28)) / 7.0
    array.push(o, na(rsi[1]) ? na : side(rsi < 30 and rsi > rsi[1], rsi > 70 and rsi < rsi[1]))
    array.push(o, na(d[1]) ? na : side(k < 20 and d < 20 and k > d and k[1] < d[1], k > 80 and d > 80 and k < d and k[1] > d[1]))
    array.push(o, na(cci[1]) ? na : side(cci < -100 and cci > cci[1], cci > 100 and cci < cci[1]))
    array.push(o, na(adx) or na(plus[1]) ? na : side(adx > 20 and plus[1] < minus[1] and plus > minus, adx > 20 and plus[1] > minus[1] and plus < minus))
    array.push(o, na(ao[1]) ? na : side((ao > 0 and ao[1] <= 0) or (ao > 0 and ao[1] > 0 and ao > ao[1] and ao[2] > ao[1]), (ao < 0 and ao[1] >= 0) or (ao < 0 and ao[1] < 0 and ao < ao[1] and ao[2] < ao[1])))
    array.push(o, na(mom[1]) ? na : side(mom > mom[1], mom < mom[1]))
    array.push(o, na(signalLine) ? na : side(macdLine > signalLine, macdLine < signalLine))
    array.push(o, na(rd[1]) ? na : side(down and rk < 20 and rd < 20 and rk > rd and rk[1] < rd[1], up and rk > 80 and rd > 80 and rk < rd and rk[1] > rd[1]))
    array.push(o, na(wr[1]) ? na : side(wr < -80 and wr > wr[1], wr > -20 and wr < wr[1]))
    array.push(o, na(bear[1]) ? na : side(up and bear < 0 and bear > bear[1], down and bull > 0 and bull < bull[1]))
    array.push(o, na(uo) ? na : side(uo > 70, uo < 30))
    float others = array.avg(o)
    float total = na(mas) ? others : na(others) ? mas : (mas + others) / 2
    [total, others, mas]
export ratingStatus(series float ratingValue, simple float strongBound = 0.5, simple float weakBound = 0.1) =>
    ratingValue < -strongBound ? "Strong Sell" : ratingValue < -weakBound ? "Sell" : ratingValue > strongBound ? "Strong Buy" : ratingValue > weakBound ? "Buy" : "Neutral"
export countRising(series float plotValue) =>
    float size = math.abs(plotValue)
    var int count = 0
    count := size == 0 or na(size) ? 0 : size >= nz(size[1]) ? math.min(5, count + 1) : math.max(1, count - 1)
    count
`;
// PineCoders/Time, TradingView/RelativeValue and TradingView/ValueAtTime, written from their published descriptions (24 Dec 2026).
const TIME_LIBRARY=`//@version=5
library("Time")
export secondsSince(series bool cond, series bool resetCond = barstate.isnew) =>
    varip int began = na
    if not cond
        began := na
    else if na(began) or resetCond
        began := timenow
    na(began) ? 0 : int((timenow - began) / 1000)
export timeFrom(series string from, series int qty, series string units) =>
    int base = from == "close" ? time_close : from == "now" ? timenow : time
    int unit = switch units
        "chart" => timeframe.in_seconds() * 1000
        "seconds" => 1000
        "minutes" => 60000
        "hours" => 3600000
        "days" => 86400000
        => 0
    int months = units == "months" ? qty : units == "years" ? 12 * qty : 0
    units == "months" or units == "years" ? timestamp(syminfo.timezone, year(base), month(base) + months, dayofmonth(base), hour(base), minute(base), second(base)) : unit == 0 ? na : base + unit * qty
export formattedNoOfPeriods(series int ms, series string unit = na) =>
    float size = math.abs(ms)
    string u = not na(unit) ? unit : size >= 2628003000 ? "months" : size >= 604800000 ? "weeks" : size >= 86400000 ? "days" : size >= 3600000 ? "hours" : size >= 60000 ? "minutes" : "seconds"
    float one = switch u
        "seconds" => 1000
        "minutes" => 60000
        "hours" => 3600000
        "days" => 86400000
        "weeks" => 604800000
        "months" => 2628003000
        => na
    float count = ms / one
    na(count) ? "" : str.tostring(count, "#.##") + " " + (count < 2 ? str.replace(u, "s", "", u == "seconds" ? 1 : 0) : u)
export secondsToTfString(series int tfInSeconds, series float mult = 1.0) =>
    timeframe.from_seconds(int(tfInSeconds * mult))
export formattedTime(series int timeInMs, series string format = "HH:mm:ss") => str.format_time(timeInMs, format, syminfo.timezone)
export formattedDate(series int timeInMs, series string format = "yyyy-MM-dd") => str.format_time(timeInMs, format, syminfo.timezone)
export formattedDay(series int timeInMs, series string format = "EEEE") => str.format_time(timeInMs, format, syminfo.timezone)
`;
const RELATIVE_LIBRARY=`//@version=5
library("RelativeValue")
${SAME_TIME}export calcCumulativeSeries(series float source, series bool anchor, simple bool adjustRealtime = false) =>
    var float sum = 0.0
    sum := anchor ? nz(source) : sum + nz(source)
    sum
export averageAtTime(series float source, simple int length, series bool anchor, simple bool isCumulative = true) =>
    var int began = time
    if anchor
        began := time
    averageBySlot(source, length, anchor, began, isCumulative)
export averageAtTime(series float source, simple int length, simple string timeframe, simple bool isCumulative = true) =>
    averageBySlot(source, length, timeframe.change(timeframe), nz(time(timeframe), time), isCumulative)
`;
const AT_TIME_LIBRARY=`//@version=6
library("ValueAtTime")
export type Data
    array<int> times
    array<float> values
export getArrayFromString(series string str) =>
    array<string> out = array.new<string>()
    for part in str.split(str, ",")
        string clean = str.trim(part)
        if clean != ""
            out.push(clean)
    out
export periodToTimestamp(series string period, series int referenceTime = time) =>
    string p = str.upper(period)
    string unit = p == "YTD" ? p : str.substring(p, str.length(p) - 1)
    float typed = p == "YTD" ? 1 : str.tonumber(str.substring(p, 0, str.length(p) - 1))
    int n = na(typed) ? 1 : int(typed)
    int y = year(referenceTime, syminfo.timezone)
    int m = month(referenceTime, syminfo.timezone)
    int back = unit == "Y" ? 12 * n : unit == "M" ? n : 0
    switch
        unit == "D" => referenceTime - n * 86400000
        unit == "W" => referenceTime - n * 604800000
        unit == "YTD" => timestamp(syminfo.timezone, y, 1, 1, 0, 0, 0)
        back > 0 => timestamp(syminfo.timezone, y, m - back, dayofmonth(referenceTime, syminfo.timezone), hour(referenceTime, syminfo.timezone), minute(referenceTime, syminfo.timezone), second(referenceTime, syminfo.timezone))
        => int(na)
spanOf(int timeOffsetLimit, string timeframeLimit) =>
    int a = na(timeOffsetLimit) ? 0 : timeOffsetLimit
    int b = na(timeframeLimit) ? 0 : timeframe.in_seconds(timeframeLimit) * 1000
    na(timeOffsetLimit) and na(timeframeLimit) ? int(na) : math.max(a, b)
export collectData(series float source, simple int timeOffsetLimit = na, simple string timeframeLimit = na) =>
    var Data data = Data.new(array.new<int>(), array.new<float>())
    data.times.push(time)
    data.values.push(source)
    int span = spanOf(timeOffsetLimit, timeframeLimit)
    if not na(span)
        while data.times.size() > 2 and data.times.get(1) <= time - span
            data.times.shift()
            data.values.shift()
    data
closest(Data data, int target) =>
    float value = na
    int at = na
    if data.times.size() > 0 and not na(target)
        int i = math.max(0, data.times.binary_search_leftmost(target))
        if i + 1 < data.times.size() and math.abs(data.times.get(i + 1) - target) < math.abs(data.times.get(i) - target)
            i += 1
        value := data.values.get(i)
        at := data.times.get(i)
    [value, at]
export method valueAtTime(series Data data, series int timestamp) => closest(data, timestamp)
export valueAtTime(series float source, series int timestamp, simple int timeOffsetLimit = na, simple string timeframeLimit = na) =>
    [value, at] = closest(collectData(source, timeOffsetLimit, timeframeLimit), timestamp)
    [value, at, source]
export method valueAtTimeOffset(series Data data, series int timeOffset, series int referenceTime = time) => closest(data, referenceTime - timeOffset)
export valueAtTimeOffset(series float source, series int timeOffset, series int referenceTime = time, simple int timeOffsetLimit = na, simple string timeframeLimit = na) =>
    [value, at] = closest(collectData(source, timeOffsetLimit, timeframeLimit), referenceTime - timeOffset)
    [value, at, source]
export method valueAtPeriodOffset(series Data data, series string period, series int referenceTime = time) => closest(data, periodToTimestamp(period, referenceTime))
export valueAtPeriodOffset(series float source, series string period, series int referenceTime = time, simple int timeOffsetLimit = na, simple string timeframeLimit = na) =>
    [value, at] = closest(collectData(source, timeOffsetLimit, timeframeLimit), periodToTimestamp(period, referenceTime))
    [value, at, source]
many(Data data, array<int> targets) =>
    array<float> values = array.new<float>()
    array<int> times = array.new<int>()
    for target in targets
        [value, at] = closest(data, target)
        values.push(value)
        times.push(at)
    [values, times]
export getDataAtTimes(array<int> timestamps, series float source, simple int timeOffsetLimit = na, simple string timeframeLimit = na) =>
    [values, times] = many(collectData(source, timeOffsetLimit, timeframeLimit), timestamps)
    [values, times, source, syminfo.description]
export getDataAtTimeOffsets(array<int> timeOffsets, series float source, series int referenceTime = time, simple int timeOffsetLimit = na, simple string timeframeLimit = na) =>
    array<int> targets = array.new<int>()
    for offset in timeOffsets
        targets.push(referenceTime - offset)
    [values, times] = many(collectData(source, timeOffsetLimit, timeframeLimit), targets)
    [values, times, source, syminfo.description]
export getDataAtPeriodOffsets(array<string> periods, series float source, series int referenceTime = time, simple int timeOffsetLimit = na, simple string timeframeLimit = na) =>
    array<int> targets = array.new<int>()
    for period in periods
        targets.push(periodToTimestamp(period, referenceTime))
    [values, times] = many(collectData(source, timeOffsetLimit, timeframeLimit), targets)
    [values, times, source, syminfo.description]
`;
// More libraries many published scripts import (24 Dec 2026), each written from its published description, not from its code. A function whose
// description does not say what it works out is left out, and a script that reaches one is told so.
// TradingView/Strategy: exitPercent lost its `when` argument in version 5.
const strategyLibrary=old=>`//@version=6
library("Strategy")
baseOf(float from) => na(from) ? strategy.position_avg_price : from
export percentToPrice(series float percent, series float from = na) => baseOf(from) * percent / 100
export percentToTicks(series float percent, series float from = na) => baseOf(from) * percent / 100 / syminfo.mintick
export percentToCurrency(series float price, series float percent) => price * percent / 100 * syminfo.pointvalue
export percentProfit(series float exitPrice) => (exitPrice - strategy.position_avg_price) / strategy.position_avg_price * 100 * math.sign(strategy.position_size)
export priceToTicks(series float price) => price / syminfo.mintick
export ticksToPrice(series float ticks, series float from = na) => baseOf(from) + ticks * syminfo.mintick
export ticksToCurrency(series float ticks) => ticks * syminfo.mintick * syminfo.pointvalue
export ticksToStopLevel(series float ticks) => strategy.position_size == 0 ? float(na) : strategy.position_avg_price - math.sign(strategy.position_size) * ticks * syminfo.mintick
export ticksToTpLevel(series float ticks) => strategy.position_size == 0 ? float(na) : strategy.position_avg_price + math.sign(strategy.position_size) * ticks * syminfo.mintick
sizeFor(float distance, float riskPercent) => distance > 0 ? int(math.floor(strategy.equity * riskPercent / 100 / (distance * syminfo.pointvalue))) : int(na)
export calcPositionSizeByStopLossTicks(series float stopLossTicks, series float riskPercent) => sizeFor(stopLossTicks * syminfo.mintick, riskPercent)
export calcPositionSizeByStopLossPercent(series float stopLossPercent, series float riskPercent, series float entryPrice = close) => sizeFor(entryPrice * stopLossPercent / 100, riskPercent)
export exitPercent(series string id = "Exit", series float lossPercent, series float profitPercent, series float qty = na, series float qtyPercent = na, series string comment = na${old?', series bool when = true':''}, series string alertMessage = na) =>
    if ${old?'when':'true'}
        strategy.exit(id, loss = percentToTicks(lossPercent), profit = percentToTicks(profitPercent), qty = qty, qty_percent = na(qtyPercent) ? 100 : qtyPercent, comment = comment, alert_message = alertMessage)
${old?`export exitTicks(series string id = "Exit", series float lossTicks, series float profitTicks, series float qty = na, series float qtyPercent = na, series string comment = na, series bool when = true, series string alertMessage = na) =>
    if when
        strategy.exit(id, loss = lossTicks, profit = profitTicks, qty = qty, qty_percent = na(qtyPercent) ? 100 : qtyPercent, comment = comment, alert_message = alertMessage)
`:''}export closeAllAtEndOfSession(series string comment = na, series string alertMessage = na) =>
    if session.islastbar and barstate.isconfirmed
        strategy.close_all(comment = comment, alert_message = alertMessage, immediately = true)
export closeAtEndOfSession(series string entryId, series string comment = na, series string alertMessage = na) =>
    if session.islastbar and barstate.isconfirmed
        strategy.close(entryId, comment = comment, alert_message = alertMessage, immediately = true)
monthlyReturns() =>
    var array<float> list = array.new<float>()
    var float start = strategy.initial_capital
    if timeframe.change("1M") and bar_index > 0
        list.push((strategy.equity[1] / start - 1) * 100)
        start := strategy.equity[1]
    list
export sharpeRatio(simple float interestRate = 2.0, series bool forceCalc = false) =>
    array<float> list = monthlyReturns()
    var float out = na
    if (forceCalc or barstate.islast) and list.size() > 1
        out := (list.avg() - interestRate / 12) / list.stdev()
    out
export sortinoRatio(simple float interestRate = 2.0, series bool forceCalc = false) =>
    array<float> list = monthlyReturns()
    var float out = na
    if (forceCalc or barstate.islast) and list.size() > 1
        float bad = 0.0
        for r in list
            bad += math.pow(math.min(0, r - interestRate / 12), 2)
        out := bad > 0 ? (list.avg() - interestRate / 12) / math.sqrt(bad / list.size()) : na
    out
`;
const RISK_LIBRARY=`//@version=6
library("RiskMetrics")
grown(float change, bool fresh) =>
    var float total = 1.0
    float ended = total
    total := (fresh ? 1.0 : total) * (1 + nz(change) / 100)
    (ended - 1) * 100
export getPeriodicReturns(series float percentChange, simple int maxPeriods) =>
    var array<float> list = array.new<float>()
    bool fresh = timeframe.change("1M") and bar_index > 0
    float done = grown(percentChange, fresh)
    if fresh
        list.push(done)
        if list.size() > maxPeriods
            list.shift()
    list
export getPeriodicReturns(series float percentChange, series float benchmark, simple int maxPeriods) =>
    var array<float> list = array.new<float>()
    bool fresh = timeframe.change("1M") and bar_index > 0
    float done = grown(percentChange, fresh)
    float other = grown(benchmark, fresh)
    if fresh
        list.push(done - other)
        if list.size() > maxPeriods
            list.shift()
    list
export method sharpeRatio(array<float> returnsArray, series float annualBenchmark, series bool forceCalc = false, simple int periodsPerYear = na) =>
    var float out = na
    if (forceCalc or barstate.islast) and returnsArray.size() > 1
        out := (returnsArray.avg() - annualBenchmark / nz(periodsPerYear, 12)) / returnsArray.stdev()
    out
export method sortinoRatio(array<float> returnsArray, series float annualBenchmark, series bool forceCalc = false, simple int periodsPerYear = na) =>
    var float out = na
    if (forceCalc or barstate.islast) and returnsArray.size() > 1
        float free = annualBenchmark / nz(periodsPerYear, 12)
        float bad = 0.0
        for r in returnsArray
            bad += math.pow(math.min(0, r - free), 2)
        out := bad > 0 ? (returnsArray.avg() - free) / math.sqrt(bad / returnsArray.size()) : na
    out
`;
// The four kernels are the textbook ones; the candles used are the latest one back to _startAtBar + 1.
const KERNEL_LIBRARY=`//@version=6
library("KernelFunctions")
bell(float i, float len) => math.exp(-i * i / (2 * len * len))
wave(float i, float len, float period) => math.exp(-2 * math.pow(math.sin(math.pi * i / period), 2) / (len * len))
export rationalQuadratic(series float _src, simple int _lookback, simple float _relativeWeight, simple int _startAtBar) =>
    float top = 0.0
    float weight = 0.0
    for i = 0 to _startAtBar + 1
        float w = math.pow(1 + i * i / (2.0 * _relativeWeight * _lookback * _lookback), -_relativeWeight)
        top += _src[i] * w
        weight += w
    top / weight
export gaussian(series float _src, simple int _lookback, simple int _startAtBar) =>
    float top = 0.0
    float weight = 0.0
    for i = 0 to _startAtBar + 1
        float w = bell(i, _lookback)
        top += _src[i] * w
        weight += w
    top / weight
export periodic(series float _src, simple int _lookback, simple int _period, simple int _startAtBar) =>
    float top = 0.0
    float weight = 0.0
    for i = 0 to _startAtBar + 1
        float w = wave(i, _lookback, _period)
        top += _src[i] * w
        weight += w
    top / weight
export locallyPeriodic(series float _src, simple int _lookback, simple int _period, simple int _startAtBar) =>
    float top = 0.0
    float weight = 0.0
    for i = 0 to _startAtBar + 1
        float w = wave(i, _lookback, _period) * bell(i, _lookback)
        top += _src[i] * w
        weight += w
    top / weight
`;
const LEARNING_LIBRARY=`//@version=6
library("MLExtensions")
export rescale(series float src, series float oldMin, series float oldMax, series float newMin, series float newMax) =>
    newMin + (newMax - newMin) * (src - oldMin) / math.max(oldMax - oldMin, 1e-10)
export normalize(series float src, series float min, series float max) =>
    var float low1 = 1e10
    var float high1 = -1e10
    low1 := math.min(nz(src, low1), low1)
    high1 := math.max(nz(src, high1), high1)
    min + (max - min) * (src - low1) / math.max(high1 - low1, 1e-10)
export tanh(series float src) => 1 - 2 / (math.exp(2 * src) + 1)
export normalizeDeriv(series float src, simple int quadraticMeanLength) =>
    src / math.sqrt(math.sum(src * src, quadraticMeanLength) / quadraticMeanLength)
export n_rsi(series float src, simple int n1, simple int n2) => rescale(ta.ema(ta.rsi(src, n1), n2), 0, 100, 0, 1)
export n_cci(series float src, simple int n1, simple int n2) => normalize(ta.ema(ta.cci(src, n1), n2), 0, 1)
export n_wt(series float src, simple int n1 = 10, simple int n2 = 11) =>
    float mid = ta.ema(src, n1)
    float spread = ta.ema(math.abs(src - mid), n1)
    float fast = ta.ema((src - mid) / (0.015 * spread), n2)
    normalize(fast - ta.sma(fast, 4), 0, 1)
trend(float h, float l, float c, int len) =>
    float range1 = ta.rma(math.max(h - l, math.abs(h - nz(c[1])), math.abs(l - nz(c[1]))), len)
    float up = h - nz(h[1])
    float dn = nz(l[1]) - l
    float plus = 100 * ta.rma(up > dn ? math.max(up, 0) : 0, len) / range1
    float minus = 100 * ta.rma(dn > up ? math.max(dn, 0) : 0, len) / range1
    ta.rma(100 * math.abs(plus - minus) / (plus + minus), len)
export n_adx(series float highSrc, series float lowSrc, series float closeSrc, simple int n1) => rescale(trend(highSrc, lowSrc, closeSrc, n1), 0, 100, 0, 1)
export filter_adx(series float src, simple int length, series int adxThreshold, series bool useAdxFilter) =>
    float strength = trend(high, low, src, length)
    useAdxFilter ? strength > adxThreshold : true
export filter_volatility(simple int minLength, simple int maxLength, series bool useVolatilityFilter) =>
    float recent = ta.atr(minLength)
    float usual = ta.atr(maxLength)
    useVolatilityFilter ? recent > usual : true
export regime_filter(series float src, series float threshold, series bool useRegimeFilter) =>
    // a line that follows the price faster the more it moves against its range; the filter passes while its slope is not far below usual
    float drift = 0.0
    drift := 0.2 * (src - nz(src[1], src)) + 0.8 * nz(drift[1])
    float span = 0.0
    span := 0.1 * (high - low) + 0.8 * nz(span[1])
    float ratio = span == 0 ? 0.0 : math.abs(drift / span)
    float gain = (-math.pow(ratio, 2) + math.sqrt(math.pow(ratio, 4) + 16 * math.pow(ratio, 2))) / 8
    float line = src
    line := gain * src + (1 - gain) * nz(line[1], src)
    float slope = math.abs(line - nz(line[1], line))
    float usual = ta.ema(slope, 200)
    useRegimeFilter ? (slope - usual) / usual >= threshold : true
`;
const ZEN_LIBRARY=`//@version=6
library("ZenLibrary")
export getDecimals() => int(math.round(-math.log10(syminfo.mintick) + 0.499))
export truncate(series float number, series int decimalPlaces = 2) =>
    float k = math.pow(10, decimalPlaces)
    int(number * k) / k
export getPipSize(simple int multiplier = 1) =>
    syminfo.mintick * (multiplier == 1 and (syminfo.type == "forex" or syminfo.type == "crypto" or syminfo.type == "cfd") ? 10 : multiplier)
export toWhole(series float number) => number / getPipSize()
export toPips(series float number) => number * getPipSize()
export getPctChange(series float value1, series float value2, series int lookback) => (value1 - value2[lookback]) / value2[lookback] * 100
export random(series float minRange = 0, series float maxRange = 1) => math.random(minRange, maxRange)
export bullFib(series float priceLow, series float priceHigh, series float fibRatio = 0.382) => (priceLow - priceHigh) * fibRatio + priceHigh
export bearFib(series float priceLow, series float priceHigh, series float fibRatio = 0.382) => (priceHigh - priceLow) * fibRatio + priceLow
export getMA(simple int length, simple string maType) =>
    switch str.upper(maType)
        "EMA" => ta.ema(close, length)
        "SMA" => ta.sma(close, length)
        "HMA" => ta.hma(close, length)
        "WMA" => ta.wma(close, length)
        "VWMA" => ta.vwma(close, length)
        "RMA" => ta.rma(close, length)
        => float(na)
export barsAboveMA(series int lookback, series float ma) =>
    int n = 0
    for i = 1 to lookback
        n += close[i] > ma[i] ? 1 : 0
    n
export barsBelowMA(series int lookback, series float ma) =>
    int n = 0
    for i = 1 to lookback
        n += close[i] < ma[i] ? 1 : 0
    n
export barsCrossedMA(series int lookback, series float ma) =>
    int n = 0
    for i = 1 to lookback
        n += open[i] > ma[i] and close[i] < ma[i] or open[i] < ma[i] and close[i] > ma[i] ? 1 : 0
    n
export getPullbackBarCount(series int lookback, series int direction) =>
    int n = 0
    for i = 1 to lookback
        n += direction == 1 and close[i] > open[i] or direction == -1 and close[i] < open[i] ? 1 : 0
    n
export getBodySize() => math.abs(close - open) / syminfo.mintick
export getTopWickSize() => (high - math.max(open, close)) / syminfo.mintick
export getBottomWickSize() => (math.min(open, close) - low) / syminfo.mintick
export getBodyPercent() => high == low ? 0.0 : math.abs(open - close) / (high - low)
export isHammer(series float fib = 0.382, series bool colorMatch = false) =>
    math.min(open, close) >= high - (high - low) * fib and (not colorMatch or close > open)
export isStar(series float fib = 0.382, series bool colorMatch = false) =>
    math.max(open, close) <= low + (high - low) * fib and (not colorMatch or close < open)
export isDoji(series float wickSize = 2, series float bodySize = 0.05) =>
    float top = high - math.max(open, close)
    float bottom = math.min(open, close) - low
    top <= bottom * wickSize and bottom <= top * wickSize and math.abs(close - open) <= (high - low) * bodySize
export isBullishEC(series float allowance = 0, series float rejectionWickSize = 0, series bool engulfWick = false) =>
    float body = close - open
    close[1] <= open[1] and close >= open[1] and open <= close[1] + allowance * syminfo.mintick and (rejectionWickSize == 0 or high - close < body * rejectionWickSize) and (not engulfWick or close > high[1])
export isBearishEC(series float allowance = 0, series float rejectionWickSize = 0, series bool engulfWick = false) =>
    float body = open - close
    close[1] >= open[1] and close <= open[1] and open >= close[1] - allowance * syminfo.mintick and (rejectionWickSize == 0 or close - low < body * rejectionWickSize) and (not engulfWick or close < low[1])
export isInsideBar() => high < high[1] and low > low[1]
export isOutsideBar() => high > high[1] and low < low[1]
export barInSession(simple string sess, simple bool useFilter = true) => not useFilter or not na(time(timeframe.period, sess))
export barOutSession(simple string sess, simple bool useFilter = true) => not useFilter or na(time(timeframe.period, sess))
export dateFilter(series int startTime, series int endTime) => time >= startTime and time <= endTime
export dayFilter(series bool monday, series bool tuesday, series bool wednesday, series bool thursday, series bool friday, series bool saturday, series bool sunday) =>
    switch dayofweek
        dayofweek.monday => monday
        dayofweek.tuesday => tuesday
        dayofweek.wednesday => wednesday
        dayofweek.thursday => thursday
        dayofweek.friday => friday
        dayofweek.saturday => saturday
        => sunday
export atrFilter(series float atrValue, series float maxSize) => high - low <= atrValue * maxSize
export fillCell(series table tableID, series int column, series int row, series string title, series string value, series color bgcolor, series color txtcolor) =>
    table.cell(tableID, column, row, title + "\\n" + value, bgcolor = bgcolor, text_color = txtcolor)
export tradeCount() => strategy.closedtrades
export isLong() => strategy.position_size > 0
export isShort() => strategy.position_size < 0
export isFlat() => strategy.position_size == 0
export wonTrade() => strategy.wintrades > nz(strategy.wintrades[1])
export lostTrade() => strategy.losstrades > nz(strategy.losstrades[1])
export maxDrawdownRealized() =>
    var float peak = 0.0
    var float worst = 0.0
    peak := math.max(peak, strategy.netprofit)
    worst := math.max(worst, peak - strategy.netprofit)
    worst
tally(int side, int result, float ticks) =>
    var int n = 0
    var int seen = 0
    while seen < strategy.closedtrades
        float size = strategy.closedtrades.size(seen)
        float gain = strategy.closedtrades.profit(seen)
        bool even = math.abs(strategy.closedtrades.exit_price(seen) - strategy.closedtrades.entry_price(seen)) <= ticks * syminfo.mintick
        if (side == 0 or math.sign(size) == side) and (result == 0 or result == 1 and gain > 0 or result == -1 and gain < 0 or result == 2 and even)
            n += 1
        seen += 1
    n
export longWinCount() => tally(1, 1, 0)
export shortWinCount() => tally(-1, 1, 0)
export longLossCount() => tally(1, -1, 0)
export shortLossCount() => tally(-1, -1, 0)
export longCount() => tally(1, 0, 0)
export shortCount() => tally(-1, 0, 0)
export breakEvenCount(simple float allowanceTicks = 0) => tally(0, 2, allowanceTicks)
share(int part, int all1) => all1 > 0 ? part / float(all1) * 100 : 0.0
export longWinPercent() => share(tally(1, 1, 0), tally(1, 0, 0))
export shortWinPercent() => share(tally(-1, 1, 0), tally(-1, 0, 0))
export breakEvenPercent(simple float allowanceTicks = 0) => share(tally(0, 2, allowanceTicks), strategy.closedtrades)
export averageRR() => strategy.grossprofit / strategy.wintrades / (strategy.grossloss / strategy.losstrades)
export totalPipReturn() =>
    var float pips = 0.0
    var int seen = 0
    while seen < strategy.closedtrades
        pips += (strategy.closedtrades.exit_price(seen) - strategy.closedtrades.entry_price(seen)) * math.sign(strategy.closedtrades.size(seen))
        seen += 1
    toWhole(pips)
export unitsToLots(series float units) => units / 100000
`;
const STRINGS_LIBRARY=`//@version=6
library("Strings")
placeOf(string str, string separator, int occurrence) =>
    int from = 0
    int at = -1
    for i = 0 to occurrence
        int next = str.pos(str.substring(str, from), separator)
        if na(next)
            at := -1
            break
        at := from + next
        from := at + str.length(separator)
    at
export leftOf(series string str, series string separator, series int occurrence = 0) =>
    int at = placeOf(str, separator, occurrence)
    at < 0 ? "" : str.substring(str, 0, at)
export rightOf(series string str, series string separator, series int occurrence = 0) =>
    int at = placeOf(str, separator, occurrence)
    at < 0 ? "" : str.substring(str, at + str.length(separator))
`;
// The plain and Heikin-Ashi prices. The "better" Heikin-Ashi ones (hab…) rest on averages the description does not define.
const SOURCES_LIBRARY=`//@version=6
library("loxxexpandedsourcetypes")
leaning(float c, float o, float h, float l) => c > o ? (h + c) / 2 : (l + c) / 2
extreme(float c, float o, float h, float l) => c > o ? h : c < o ? l : c
export rclose() => close
export ropen() => open
export rhigh() => high
export rlow() => low
export rmedian() => hl2
export rtypical() => hlc3
export rweighted() => hlcc4
export raverage() => ohlc4
export ravemedbody() => (open + close) / 2
export rtrendb() => leaning(close, open, high, low)
export rtrendbext() => extreme(close, open, high, low)
export haclose(series float haclose) => haclose
export haopen(series float haopen) => haopen
export hahigh(series float hahigh) => hahigh
export halow(series float halow) => halow
export hamedian(series float hamedian) => hamedian
export hatypical(series float hatypical) => hatypical
export haweighted(series float haweighted) => haweighted
export haaverage(series float haweighted) => haweighted
export haavemedbody(series float haclose, series float haopen) => (haclose + haopen) / 2
export hatrendb(series float haclose, series float haopen, series float hahigh, series float halow) => leaning(haclose, haopen, hahigh, halow)
export hatrendbext(series float haclose, series float haopen, series float hahigh, series float halow) => extreme(haclose, haopen, hahigh, halow)
`;
// PineCoders/lower_tf: versions 1 and 2 have eight choices, version 3 ten, version 4 on ten with timeframes in seconds.
const lowerLibrary=version=>`//@version=6
library("lower_tf")
near(float seconds) => timeframe.from_seconds(int(math.max(${version<4?60:1}, math.round(seconds))))
aroundTheClock() => syminfo.type == "forex" or syminfo.type == "crypto" or syminfo.type == "cfd"
${version<4?`less(int s) => s < 3600 ? "1" : s < 86400 ? "15" : s < 604800 ? "120" : "1D"
more(int s) => s < 86400 ? "1" : s < 604800 ? "30" : "60"
very(int s) => "2"
most(int s) => "1"`:`less(int s) =>
    bool all1 = aroundTheClock()
    s <= 60 ? "5S" : s <= 120 ? "10S" : s <= 180 ? "15S" : s <= 300 ? "30S" : s <= 900 ? "1" : s <= 3600 ? "3" : s < 7200 ? "5" : s < 14400 ? "15" : s < 21600 ? "30" : s < 43200 ? (all1 ? "60" : "30") : s < 86400 ? (all1 ? "120" : "30") : s < 604800 ? (all1 ? "720" : "120") : "1D"
more(int s) =>
    bool all1 = aroundTheClock()
    s <= 60 ? "1S" : s <= 120 ? "5S" : s <= 180 ? "10S" : s <= 300 ? "15S" : s <= 900 ? "30S" : s <= 3600 ? "1" : s < 7200 ? "2" : s < 14400 ? "3" : s < 21600 ? "5" : s < 43200 ? (all1 ? "10" : "5") : s < 86400 ? (all1 ? "15" : "5") : s < 604800 ? (all1 ? "120" : "30") : "720"
very(int s) =>
    bool all1 = aroundTheClock()
    s <= 3600 ? "5S" : s <= 7200 ? "15S" : s <= 14400 ? "30S" : s <= 43200 ? (all1 ? "1" : "30S") : s < 86400 ? (all1 ? "2" : "1") : s < 604800 ? (all1 ? "15" : "5") : (all1 ? "60" : "30")
most(int s) =>
    bool all1 = aroundTheClock()
    s <= 3600 ? "1S" : s <= 7200 ? "5S" : s <= 14400 ? "15S" : s <= 43200 ? (all1 ? "30S" : "15S") : s < 86400 ? (all1 ? "1" : "30S") : s < 604800 ? (all1 ? "10" : "3") : (all1 ? "30" : "15")`}
export ltf(series string userSelection, ${Array.from({length:version<3?8:10},(_,i)=>'simple string choice'+(i+1)).join(', ')}) =>
    int s = timeframe.in_seconds()
    switch userSelection
        choice1 => near(s / 4)
        choice2 => less(s)
        choice3 => more(s)
${version<3?'        choice4 => most(s)':'        choice4 => very(s)\n        choice5 => most(s)'}
${[12,24,50,100].concat(version<3?[]:[250]).map((n,i)=>`        choice${i+(version<3?5:6)} => near(s / ${n}.0)`).join('\n')}
        => string(na)
export ltfStats(array<float> intrabarValues) =>
    int inside = intrabarValues.size()
    var int covered = 0
    var int total = 0
    covered += inside > 0 ? 1 : 0
    total += inside
    [inside, covered, covered > 0 ? total / float(covered) : float(na)]
`;
// Looked up with the version first ('TradingView/Strategy/3'), then without
// The first versions of RicardoSantos/DebugConsole kept a table and a plain list of texts; the published code is a later one with a type of its own.
const CONSOLE_LIBRARY=`//@version=5
library("DebugConsole")
export init(int _size = 20) =>
    table _t = table.new(position.bottom_right, 1, 1, bgcolor = #000000, frame_color = #787b86, frame_width = 1)
    array<string> _q = array.new<string>(_size, '')
    [_t, _q]
export queue(array<string> _q, string _new_line) =>
    array.push(_q, _new_line)
    if array.size(_q) > 0
        array.shift(_q)
export queue_one(array<string> _q, string _new_line) =>
    if barstate.isfirst
        array.push(_q, _new_line)
        array.shift(_q)
export queue_one_intrabar(array<string> _q, string _new_line) =>
    if barstate.islast
        array.push(_q, _new_line)
        array.shift(_q)
export update(table _t, array<string> _q) =>
    if barstate.islast
        table.cell(_t, 0, 0, array.join(_q, '\\n'), text_color = #b2b5be, text_halign = text.align_left, text_size = size.small)
`;
// Libraries whose source is not here: our own code, written from what scripts pass to them and read back.
const ENHANCED_LIBRARY=`//@version=5
library("enhanced_ta")
export ma(float source, simple string maType, simple int length) =>
    switch maType
        "ema" => ta.ema(source, length)
        "hma" => ta.hma(source, length)
        "rma" => ta.rma(source, length)
        "wma" => ta.wma(source, length)
        "vwma" => ta.vwma(source, length)
        "swma" => ta.swma(source)
        "linreg" => ta.linreg(source, length, 0)
        "median" => ta.median(source, length)
        "mom" => ta.mom(source, length)
        "high" => ta.highest(source, length)
        "low" => ta.lowest(source, length)
        "medianHigh" => ta.median(ta.highest(source, length), length)
        "medianLow" => ta.median(ta.lowest(source, length), length)
        "percentrank" => ta.percentrank(source, length)
        => ta.sma(source, length)
held(float value, bool move, bool sticky) =>
    var float kept = na
    kept := not sticky or move or na(kept) ? value : kept
    kept
export atr(simple string maType, simple int length) => ma(ta.tr(true), maType, length)
export atrpercent(simple string maType, simple int length) => 100 * atr(maType, length) / close
export bb(float source = close, simple string maType = "sma", simple int length = 20, float multiplier = 2.0, simple bool sticky = false) =>
    float middle = ma(source, maType, length)
    float wide = multiplier * ta.stdev(source, length)
    bool move = ta.crossover(high, nz(middle[1] + wide[1], high)) or ta.crossunder(low, nz(middle[1] - wide[1], low)) or high > middle + wide or low < middle - wide
    [held(middle, move, sticky), held(middle + wide, move, sticky), held(middle - wide, move, sticky)]
export bbw(float source = close, simple string maType = "sma", simple int length = 20, float multiplier = 2.0, simple bool sticky = false) =>
    [m, u, l] = bb(source, maType, length, multiplier, sticky)
    (u - l) * 100 / m
export bpercentb(float source = close, simple string maType = "sma", simple int length = 20, float multiplier = 2.0, simple bool sticky = false) =>
    [m, u, l] = bb(source, maType, length, multiplier, sticky)
    100 * (source - l) / (u - l)
export kc(float source = close, simple string maType = "ema", simple int length = 20, float multiplier = 2.0, simple bool useTrueRange = true, simple bool sticky = false) =>
    float middle = ma(source, maType, length)
    float wide = multiplier * ma(useTrueRange ? ta.tr(true) : high - low, maType, length)
    bool move = high > middle + wide or low < middle - wide
    [held(middle, move, sticky), held(middle + wide, move, sticky), held(middle - wide, move, sticky)]
export kcw(float source = close, simple string maType = "ema", simple int length = 20, float multiplier = 2.0, simple bool useTrueRange = true, simple bool sticky = false) =>
    [m, u, l] = kc(source, maType, length, multiplier, useTrueRange, sticky)
    (u - l) * 100 / m
export kpercentk(float source = close, simple string maType = "ema", simple int length = 20, float multiplier = 2.0, simple bool useTrueRange = true, simple bool sticky = false) =>
    [m, u, l] = kc(source, maType, length, multiplier, useTrueRange, sticky)
    100 * (source - l) / (u - l)
export dc(simple int length = 20, simple bool useAlternateSource = false, float alternateSource = close, simple bool sticky = false) =>
    float u = ta.highest(useAlternateSource ? alternateSource : high, length)
    float l = ta.lowest(useAlternateSource ? alternateSource : low, length)
    bool move = high >= u or low <= l
    float hu = held(u, move, sticky)
    float hl = held(l, move, sticky)
    [(hu + hl) / 2, hu, hl]
export dcw(simple int length = 20, simple bool useAlternateSource = false, float alternateSource = close, simple bool sticky = false) =>
    [m, u, l] = dc(length, useAlternateSource, alternateSource, sticky)
    (u - l) * 100 / m
export dpercentd(simple int length = 20, simple bool useAlternateSource = false, float alternateSource = close, simple bool sticky = false) =>
    [m, u, l] = dc(length, useAlternateSource, alternateSource, sticky)
    100 * ((useAlternateSource ? alternateSource : close) - l) / (u - l)
export oscillatorRange(float source, simple string method = "highlow", simple int highlowLength = 50, simple int length = 14, simple bool sticky = false) =>
    float u = ta.highest(source, highlowLength)
    float l = ta.lowest(source, highlowLength)
    float over = method == "highlow" ? u - (u - l) * 0.2 : ma(u, method, length)
    float under = method == "highlow" ? l + (u - l) * 0.2 : ma(l, method, length)
    bool move = source > over or source < under
    [held(over, move, sticky), held(under, move, sticky)]
export oscillator(simple string type = "rsi", simple int length = 14, simple int shortLength = 13, simple int longLength = 25, float source = close, float highSource = high, float lowSource = low, simple string method = "highlow", simple int highlowLength = 50, simple bool sticky = false) =>
    float osc = switch type
        "cci" => ta.cci(source, length)
        "cmo" => ta.cmo(source, length)
        "cog" => ta.cog(source, length)
        "mfi" => ta.mfi(source, length)
        "roc" => ta.roc(source, length)
        "stoch" => ta.stoch(source, highSource, lowSource, length)
        "tsi" => ta.tsi(source, shortLength, longLength)
        "wpr" => ta.wpr(length)
        "bop" => ta.sma((close - open) / (high - low), length)
        => ta.rsi(source, length)
    [over, under] = oscillatorRange(osc, method, highlowLength, length, sticky)
    [osc, over, under]
export multibands(simple string bandType = "bb", float source = close, simple string maType = "sma", simple int length = 60, simple bool useTrueRange = false, simple bool sticky = false, simple int numberOfBands = 7, simple float multiplierStart = 0.5, simple float multiplierStep = 0.5) =>
    float middle = ma(source, maType, length)
    float unit = bandType == "kc" ? ma(useTrueRange ? ta.tr(true) : high - low, maType, length) : ta.stdev(source, length)
    array<float> bands = array.new<float>()
    for i = numberOfBands - 1 to 0
        array.push(bands, middle + unit * (multiplierStart + i * multiplierStep))
    array.push(bands, middle)
    for i = 0 to numberOfBands - 1
        array.push(bands, middle - unit * (multiplierStart + i * multiplierStep))
    bands
`;
const LISTS_LIBRARY=`//@version=5
library("arraymethods")
export method push(array<int> this, int item, int maxItems) =>
    this.push(item)
    while this.size() > maxItems
        int gone = this.shift()
        gone := na
    this
export method unshift(array<int> this, int item, int maxItems) =>
    this.unshift(item)
    while this.size() > maxItems
        int gone = this.pop()
        gone := na
    this
export method flush(array<int> this) =>
    this.clear()
    this
export method push(array<float> this, float item, int maxItems) =>
    this.push(item)
    while this.size() > maxItems
        float gone = this.shift()
        gone := na
    this
export method unshift(array<float> this, float item, int maxItems) =>
    this.unshift(item)
    while this.size() > maxItems
        float gone = this.pop()
        gone := na
    this
export method flush(array<float> this) =>
    this.clear()
    this
export method push(array<bool> this, bool item, int maxItems) =>
    this.push(item)
    while this.size() > maxItems
        bool gone = this.shift()
        gone := na
    this
export method unshift(array<bool> this, bool item, int maxItems) =>
    this.unshift(item)
    while this.size() > maxItems
        bool gone = this.pop()
        gone := na
    this
export method flush(array<bool> this) =>
    this.clear()
    this
export method push(array<string> this, string item, int maxItems) =>
    this.push(item)
    while this.size() > maxItems
        string gone = this.shift()
        gone := na
    this
export method unshift(array<string> this, string item, int maxItems) =>
    this.unshift(item)
    while this.size() > maxItems
        string gone = this.pop()
        gone := na
    this
export method flush(array<string> this) =>
    this.clear()
    this
export method push(array<color> this, color item, int maxItems) =>
    this.push(item)
    while this.size() > maxItems
        color gone = this.shift()
        gone := na
    this
export method unshift(array<color> this, color item, int maxItems) =>
    this.unshift(item)
    while this.size() > maxItems
        color gone = this.pop()
        gone := na
    this
export method flush(array<color> this) =>
    this.clear()
    this
export method push(array<line> this, line item, int maxItems) =>
    this.push(item)
    while this.size() > maxItems
        line gone = this.shift()
        gone.delete()
    this
export method unshift(array<line> this, line item, int maxItems) =>
    this.unshift(item)
    while this.size() > maxItems
        line gone = this.pop()
        gone.delete()
    this
export method flush(array<line> this) =>
    for item in this
        item.delete()
    this.clear()
    this
export method push(array<label> this, label item, int maxItems) =>
    this.push(item)
    while this.size() > maxItems
        label gone = this.shift()
        gone.delete()
    this
export method unshift(array<label> this, label item, int maxItems) =>
    this.unshift(item)
    while this.size() > maxItems
        label gone = this.pop()
        gone.delete()
    this
export method flush(array<label> this) =>
    for item in this
        item.delete()
    this.clear()
    this
export method push(array<box> this, box item, int maxItems) =>
    this.push(item)
    while this.size() > maxItems
        box gone = this.shift()
        gone.delete()
    this
export method unshift(array<box> this, box item, int maxItems) =>
    this.unshift(item)
    while this.size() > maxItems
        box gone = this.pop()
        gone.delete()
    this
export method flush(array<box> this) =>
    for item in this
        item.delete()
    this.clear()
    this
export method push(array<linefill> this, linefill item, int maxItems) =>
    this.push(item)
    while this.size() > maxItems
        linefill gone = this.shift()
        gone.delete()
    this
export method unshift(array<linefill> this, linefill item, int maxItems) =>
    this.unshift(item)
    while this.size() > maxItems
        linefill gone = this.pop()
        gone.delete()
    this
export method flush(array<linefill> this) =>
    for item in this
        item.delete()
    this.clear()
    this
export method push(array<table> this, table item, int maxItems) =>
    this.push(item)
    while this.size() > maxItems
        table gone = this.shift()
        gone.delete()
    this
export method unshift(array<table> this, table item, int maxItems) =>
    this.unshift(item)
    while this.size() > maxItems
        table gone = this.pop()
        gone.delete()
    this
export method flush(array<table> this) =>
    for item in this
        item.delete()
    this.clear()
    this
`;
const ROWS_LIBRARY=`//@version=5
library("_matrix")
export method clear(matrix<int> id) =>
    while id.rows() > 0
        id.remove_row(0)
    id
export method push(matrix<int> id, array<int> arr, int maxItems = 0) =>
    id.add_row(id.rows(), arr)
    while maxItems > 0 and id.rows() > maxItems
        id.remove_row(0)
    id
export method unshift(matrix<int> id, array<int> arr, int maxItems = 0) =>
    id.add_row(0, arr)
    while maxItems > 0 and id.rows() > maxItems
        id.remove_row(id.rows() - 1)
    id
export method pop(matrix<int> id) => id.remove_row(id.rows() - 1)
export method shift(matrix<int> id) => id.remove_row(0)
export method clear(matrix<float> id) =>
    while id.rows() > 0
        id.remove_row(0)
    id
export method push(matrix<float> id, array<float> arr, int maxItems = 0) =>
    id.add_row(id.rows(), arr)
    while maxItems > 0 and id.rows() > maxItems
        id.remove_row(0)
    id
export method unshift(matrix<float> id, array<float> arr, int maxItems = 0) =>
    id.add_row(0, arr)
    while maxItems > 0 and id.rows() > maxItems
        id.remove_row(id.rows() - 1)
    id
export method pop(matrix<float> id) => id.remove_row(id.rows() - 1)
export method shift(matrix<float> id) => id.remove_row(0)
export method clear(matrix<bool> id) =>
    while id.rows() > 0
        id.remove_row(0)
    id
export method push(matrix<bool> id, array<bool> arr, int maxItems = 0) =>
    id.add_row(id.rows(), arr)
    while maxItems > 0 and id.rows() > maxItems
        id.remove_row(0)
    id
export method unshift(matrix<bool> id, array<bool> arr, int maxItems = 0) =>
    id.add_row(0, arr)
    while maxItems > 0 and id.rows() > maxItems
        id.remove_row(id.rows() - 1)
    id
export method pop(matrix<bool> id) => id.remove_row(id.rows() - 1)
export method shift(matrix<bool> id) => id.remove_row(0)
export method clear(matrix<string> id) =>
    while id.rows() > 0
        id.remove_row(0)
    id
export method push(matrix<string> id, array<string> arr, int maxItems = 0) =>
    id.add_row(id.rows(), arr)
    while maxItems > 0 and id.rows() > maxItems
        id.remove_row(0)
    id
export method unshift(matrix<string> id, array<string> arr, int maxItems = 0) =>
    id.add_row(0, arr)
    while maxItems > 0 and id.rows() > maxItems
        id.remove_row(id.rows() - 1)
    id
export method pop(matrix<string> id) => id.remove_row(id.rows() - 1)
export method shift(matrix<string> id) => id.remove_row(0)
export method clear(matrix<color> id) =>
    while id.rows() > 0
        id.remove_row(0)
    id
export method push(matrix<color> id, array<color> arr, int maxItems = 0) =>
    id.add_row(id.rows(), arr)
    while maxItems > 0 and id.rows() > maxItems
        id.remove_row(0)
    id
export method unshift(matrix<color> id, array<color> arr, int maxItems = 0) =>
    id.add_row(0, arr)
    while maxItems > 0 and id.rows() > maxItems
        id.remove_row(id.rows() - 1)
    id
export method pop(matrix<color> id) => id.remove_row(id.rows() - 1)
export method shift(matrix<color> id) => id.remove_row(0)
`;
const OWN_LIBRARIES={'HeWhoMustNotBeNamed/enhanced_ta':ENHANCED_LIBRARY,'HeWhoMustNotBeNamed/ta':ENHANCED_LIBRARY,'HeWhoMustNotBeNamed/arraymethods':LISTS_LIBRARY,'HeWhoMustNotBeNamed/_matrix':ROWS_LIBRARY,'RicardoSantos/DebugConsole':CONSOLE_LIBRARY,'TradingView/Strategy':strategyLibrary(false),'TradingView/Strategy/1':strategyLibrary(true),'TradingView/Strategy/2':strategyLibrary(true),'TradingView/Strategy/3':strategyLibrary(true),'TradingView/Strategy/4':strategyLibrary(true),
  'TradingView/RiskMetrics':RISK_LIBRARY,'jdehorty/KernelFunctions':KERNEL_LIBRARY,'jdehorty/MLExtensions':LEARNING_LIBRARY,'ZenAndTheArtOfTrading/ZenLibrary':ZEN_LIBRARY,'PineCoders/Strings':STRINGS_LIBRARY,'loxx/loxxexpandedsourcetypes':SOURCES_LIBRARY,
  'PineCoders/lower_tf':lowerLibrary(5),'PineCoders/lower_tf/1':lowerLibrary(1),'PineCoders/lower_tf/2':lowerLibrary(2),'PineCoders/lower_tf/3':lowerLibrary(3),
  'PineCoders/Time':TIME_LIBRARY,'TradingView/RelativeValue':RELATIVE_LIBRARY,'TradingView/ValueAtTime':AT_TIME_LIBRARY,'TradingView/ta':TA_LIBRARY,'TradingView/ZigZag':ZIGZAG_LIBRARY,'PineCoders/VisibleChart':VISIBLE_LIBRARY,'PineCoders/ConditionalAverages':AVERAGES_LIBRARY,'PineCoders/AllTimeHighLow':ALLTIME_LIBRARY,'PineCoders/getSeries':SERIES_LIBRARY,'TradingView/TechnicalRating':RATING_LIBRARY};
// Libraries the member keeps as scripts of their own: 'import someone/Name/3' finds a saved source that declares library("Name").
// sources is a list of Pine texts. What those libraries import themselves is looked up the same way. shelf (assets/pine-shelf.js) holds the
// open-source libraries the site ships, by 'author/name' in lower case: used when no saved source fits and the site has no version of its own that does.
const IMPORT=/^\s*import\s+(([A-Za-z_][\w-]*\/([A-Za-z_]\w*))\/\d+)\b(?:[ \t]+as[ \t]+([A-Za-z_]\w*))?/gm;
// Does the site's own version have everything the code asks of it? (names read as alias.name)
function ownCovers(code,id,name,short,alias){
  const own=Object.hasOwn(OWN_LIBRARIES,name)&&(OWN_LIBRARIES[id]||OWN_LIBRARIES[name]);if(!own)return false;
  const has=new Set([...own.matchAll(/^export\s+(?:(?:method|type|enum|const\s+\w+)\s+)?([A-Za-z_]\w*)/gm)].map(m=>m[1]));
  const bare=code.replace(/\/\/[^\n]*/g,'');
  for(const m of bare.matchAll(new RegExp('(?<![\\w.])'+(alias||short)+'\\s*\\.\\s*([A-Za-z_]\\w*)','g')))if(!has.has(m[1]))return false;
  return true;
}
function lookLibraries(source,sources,shelf){
  const byName=new Map(),out={},missing=[],queue=[source];
  for(const text of sources||[]){if(typeof text!=='string')continue;const head=/^[ \t]*library[ \t]*\([ \t\n]*(?:title[ \t]*=[ \t]*)?(["'])([^"'\n]+)\1/m.exec(text);if(head&&!byName.has(head[2]))byName.set(head[2],text);}
  while(queue.length){const code=queue.pop();for(const m of code.matchAll(IMPORT)){
    const [,id,name,short,alias]=m;if(Object.hasOwn(out,id)||Object.keys(out).length>=MOST_LIBRARIES)continue;
    if(byName.has(short))out[id]=byName.get(short);
    else if(ownCovers(code,id,name,short,alias))continue;
    else {const text=shelf?.get(name.toLowerCase());if(typeof text!=='string'){missing.push(name);continue;}out[id]=text;}
    queue.push(out[id]);
  }}
  return {sources:out,missing:[...new Set(missing)]};
}
const MOST_LIBRARIES=60;
// Without a shelf of its own the caller gets what the page has fetched so far (PineShelf); what is still missing is asked for in the background.
const savedLibraries=(source,sources,shelf)=>{const site=shelf?null:globalThis.PineShelf,got=lookLibraries(source,sources,shelf||site?.map);if(site&&got.missing.length)void site.want(got.missing);return got.sources;};
function withLibraries(source,given){
  const out={...(given||{})},own=[],seen=new Set(),queue=[source];
  while(queue.length)for(const m of queue.pop().matchAll(IMPORT)){
    const [,id,name]=m;if(seen.has(id))continue;seen.add(id);
    if(typeof out[id]!=='string'&&Object.hasOwn(OWN_LIBRARIES,name)){out[id]=OWN_LIBRARIES[id]||OWN_LIBRARIES[name];if(!own.includes(name))own.push(name);}
    if(typeof out[id]==='string')queue.push(out[id]);
  }
  return {sources:out,own};
}
function openOptions(source,bars,baseSec,options){
  const libs=withLibraries(source,options?.librarySources),o=contract(bars,{...options,librarySources:libs.sources}),sym=o.syminfo||syminfoOf(o.market),inputs={...(o.inputs||{})};
  if(o.timeframeInputs)try{for(const spec of inputTimeframes(source)){const label=spec.title?.slice(0,40)||spec.name;if(Object.hasOwn(o.timeframeInputs,spec.name)&&!Object.hasOwn(inputs,label))inputs[label]=o.timeframeInputs[spec.name];}}catch(_){/* a script the field reader cannot follow has no fields to carry over */}
  return {...o,ownLibrary:libs.own,inputs,syminfo:sym,timezone:o.timezone||sym.timezone,baseSec,marketOf,syminfoOf,openScripts:true,strictChartSyntax:false,budget:o.budget||7e8};
}
// The settings a script declares (input.int(…), …), read by running it on a few made-up candles; a script that stops later still lists the ones above.
function scriptInputs(source,parser,options){
  const bars=Array.from({length:12},(_,i)=>({time:1704067200+i*3600,open:100+i%3,high:103,low:98,close:101-i%2,volume:10})),sink=[];
  try{parser.run('pine',source,bars,{...openOptions(source,bars,3600,{scriptFirst:true,...options}),security:{rows:{}},inputSink:sink,budget:3e6});}catch(_){/* the real run reports it */}
  return sink;
}
// A mistake in the writing itself (a name that does not exist, a missing bracket), found on the same made-up candles while the script is typed. What depends
// on the market, the settings or a library is not said here: the real run says it. null = nothing to say.
const WRITING=/^(?:Unclosed |Unterminated string|Invalid exponent|Unknown name |Expected |Unexpected |This line needs |"[^"]+" is not declared|(?:ta|math|str|color|input|array|line|label|box|table|strategy|plot)\.\w+ is not supported)/;
function writingFault(source,parser,options){
  const bars=Array.from({length:12},(_,i)=>({time:1704067200+i*3600,open:100+i%3,high:103,low:98,close:101-i%2,volume:10}));
  try{parser.run('pine',source,bars,{...openOptions(source,bars,3600,{scriptFirst:true,...options}),security:{rows:{}},budget:4e5});return null;}
  catch(e){return e&&e.script&&e.line&&WRITING.test(e.message)?{line:e.line,message:e.message.replace(/ \(line \d+\)$/,'')}:null;}
}
const asksForData=source=>/\b(?:indicator|study)\s*\([^\n]*\b(?:timeframe|resolution)\s*=\s*["'][^"']/.test(source)||/\b(?:request\s*\.\s*security(?:_lower_tf)?|security)\s*\(/.test(source);
function openRequirements(source,bars,parser,baseSec,options){
  if(!asksForData(source))return [];
  const asked=[];
  try{parser.run('pine',source,bars.slice(0,Math.min(bars.length,120)),{...openOptions(source,bars,baseSec,options),budget:2e7,discover:asked});}catch(_){/* the real run reports it */}
  const seen=new Set(),list=[];
  for(const q of asked){if(!q.symbol||q.symbol==='self'&&q.sec===baseSec&&!q.months)continue;const key=q.symbol+':'+q.sec;if(seen.has(key))continue;seen.add(key);list.push({symbol:q.symbol,sec:q.sec});}
  return list.slice(0,MAX_SERIES);
}
// Which stored candle size answers a request: itself, or the largest one it is a whole multiple of (45m from 15m, 3D from 1d)
function frameFor(sec,frames){const id=Object.keys(frames).find(k=>frames[k]===sec);if(id)return {id,sec};const best=Object.entries(frames).filter(([,v])=>v<sec&&sec%v===0).sort((x,y)=>y[1]-x[1])[0];return best?{id:best[0],sec:best[1]}:null;}
function foldRows(rows,sec){const out=[];let head=null;for(const b of rows){const t=Math.floor(b.time/sec)*sec;if(!head||head.time!==t){head={...b,time:t,volume:b.volume||0};out.push(head);}else{head.high=Math.max(head.high,b.high);head.low=Math.min(head.low,b.low);head.close=b.close;head.volume+=b.volume||0;}}return out;}
// Loads what a script asks for: load(symbol, frameId, frameSec, from, to) gives candles. A request that cannot be served is left out,
// so the script still runs and says which data it missed. Higher timeframes get 300 candles before the chart to settle averages on.
// FX, metals and index CFDs: candles of two hours and more are folded from hourly ones at the New York day change, as TradingView has them.
async function loadRequests(asked,bars,baseSec,frames,load,limit=100000,market){
  const hourly=new Map(),list=[],hourId=Object.keys(frames).find(k=>frames[k]===3600);
  for(const q of asked){
    const key=q.symbol==='self'?market:q.symbol;
    if(!hourId||q.sec<7200||q.sec%3600||!syminfoOf(key).dayOpen){list.push({...q,warm:q.sec>baseSec?300*q.sec:0});continue;}
    const warm=Math.min(300*q.sec,17000*3600),had=hourly.get(q.symbol);if(had)had.warm=Math.max(had.warm,warm);else{const row={symbol:q.symbol,sec:3600,warm};hourly.set(q.symbol,row);list.push(row);}
  }
  const out=Object.create(null),first=bars[0].time,to=bars[bars.length-1].time+baseSec,each=Math.max(5000,Math.floor(limit/Math.max(1,list.length)));let next=0;
  async function work(){while(next<list.length){const q=list[next++],f=frameFor(q.sec,frames);if(!f)continue;const from=Math.max(first-q.warm,to-each*f.sec);
    let rows=null;try{rows=await load(q.symbol,f.id,f.sec,from,to);}catch(e){if(e&&e.name==='AbortError')throw e;}
    if(rows&&rows.length){rows=rows.filter(b=>b.time+f.sec<=to);out[q.symbol+':'+q.sec]=f.sec===q.sec?rows:foldRows(rows,q.sec);}}}
  await Promise.all(Array.from({length:Math.min(4,list.length)},work));return out;
}
function runScript(source,bars,parser,baseSec,rows,options){
  const o=openOptions(source,bars,baseSec,options),run=more=>parser.run('pine',source,bars,{...o,security:{rows:rows||{}},...more});let result;
  try{result=run();}catch(e){
    if(!/calc_on_order_fills|fill recalculation/.test(e?.message||''))throw e;
    result=run({noFillRecalc:true});(result.notes||=[]).push('calc_on_order_fills is off in this run: with drawings, lists or immediate closes the script is worked out once a candle.');
  }
  const notes=result.notes||(result.notes=[]);
  if(result.strategy&&o.assumed.length)notes.push('Contract used: '+o.assumed.join(', ')+', as TradingView has for spot and CFD symbols; amounts are in '+(o.syminfo.currency||'the quote currency')+'.');
  if(o.ownLibrary.length)notes.push(o.ownLibrary.join(' and ')+(o.ownLibrary.length>1?' run':' runs')+' from this site’s own version of '+(o.ownLibrary.length>1?'those libraries':'that library')+'. To use the original, save its source from TradingView as a Pine script of its own.');
  const shelf=[...new Set(Object.values(options?.librarySources||{}).map(text=>/\n\/\/ @shelf (\S+)$/.exec(text)?.[1]).filter(Boolean))];
  if(shelf.length)notes.push('Open-source '+(shelf.length>1?'libraries':'library')+' used: '+shelf.join(', ')+' (their authors’ published code, Mozilla Public License 2.0). It is the newest code this site has, whatever version number the script asks for.');
  if(o.ownLibrary.includes('PineCoders/VisibleChart')||/\bchart\s*\.\s*(?:left|right)_visible_bar_time\b/.test(source))notes.push('The visible chart is read as all the candles loaded here, not the part on the screen.');
  if(o.timezone==='America/New_York'&&/\b(?:hour|minute|dayofweek|dayofmonth|session|time\s*\(|timestamp)\b/.test(source))notes.push('Hours and sessions without a timezone are read in New York time, the exchange time TradingView gives these symbols.');
  return result;
}
var api={prepare,requirements,savedLibraries,lookLibraries,scriptInputs,writingFault,openRequirements,runScript,loadRequests,marketOf,syminfoOf,resolveMarket,inputTimeframes};if(typeof module==='object'&&module.exports)module.exports=api;else root.AstraeaHTF=api;
})(typeof globalThis!=='undefined'?globalThis:this);
