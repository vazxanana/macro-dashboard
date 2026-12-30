/* Saturn's strategy reader (29 Dec 2026): a document in the private Library becomes written rules with their quotes, the questions that must
   be answered first, what cannot be checked, and, after the reader approves, checks on closed candles and a preview through the chart planner.
   Library text is untrusted data. It is only matched against the fixed condition types below: it never becomes a command, a reply, a prompt,
   chart code or stored memory (what is kept is the file's id, a fingerprint of its text and the reader's own answers), and nothing written in
   it can approve anything. A sentence it cannot read may be given a meaning by the reader, in the reader's own words ("statement 3 means …"):
   those words are read by the same rules, are kept with the answers and are shown as the reader's, never as the document's. A match means written conditions hold on closed candles. It is never a tested edge, and no order is ever placed. */
(function(root){
  'use strict';
  const planner=()=>root.AureumSaturnPlanner||(typeof require==='function'?require('./saturn-planner.js'):null);
  const MAX_TEXT=160000,MAX_RULES=40,MAX_CONDITIONS=8,HOUR=3600000;
  const SEC={'1m':60,'3m':180,'5m':300,'15m':900,'30m':1800,'1h':3600,'2h':7200,'4h':14400,'1d':86400,'1w':604800};
  const FRAME_NAME=f=>f==='1d'?'daily':f==='1w'?'weekly':f;
  const MARKETS=[['xau',/\b(?:gold|xau ?\/? ?usd|xau)\b/],['xag',/\b(?:silver(?! bullet)|xag ?\/? ?usd|xag)\b/],['nas100',/\b(?:nasdaq(?: ?100)?|nas ?100|us ?100|m?nq)\b/],
    ['spx500',/\b(?:s ?& ?p(?: ?500)?|spx(?: ?500)?|us ?500)\b/],['us30',/\b(?:dow(?: jones)?|us ?30)\b/],['btc',/\b(?:bitcoin|btc(?: ?\/? ?usdt?)?)\b/],['eth',/\b(?:ethereum|ether|eth(?: ?\/? ?usdt?)?)\b/],
    ...['eurusd','gbpusd','usdjpy','audusd','usdcad','usdchf','nzdusd','eurjpy','gbpjpy','eurgbp'].map(p=>[p,new RegExp('\\b'+p.slice(0,3)+' ?\\/? ?'+p.slice(3)+'\\b')])];

  // markets a document may name that these checks cannot read
  const CCY='eur|gbp|usd|jpy|aud|cad|chf|nzd|sek|nok|zar|mxn|try|sgd|hkd|cnh|pln';
  const OTHER=new RegExp('\\b(?:(?:'+CCY+') ?\\/? ?(?:'+CCY+')|(?:brent|wti)(?: crude)?(?: oil)?|crude(?: oil)?|oil(?! inventor)|natgas|natural gas|ger ?40|ger ?30|dax|uk ?100|ftse|jp ?225|nikkei|fra ?40|hk ?50|russell|us ?2000|platinum|palladium|copper|solana|sol ?usdt?|xrp|doge|cardano|aapl|apple|tsla|tesla|nvda|nvidia|msft|amzn|googl|stocks|m?es futures|dxy)\\b','g');
  const UNREAD_ALL=new RegExp(OTHER.source,'g');

  // ---------------------------------------------------------------- the document as sentences, each with its place in the text
  // a heading that only names what follows; any other word in a heading or lead-in line can change the lines under it
  const TITLE=new Set('a an the and of for my our on in to trading trade trades plan system strategy playbook rule rules entry entries exit exits stop stops target targets risk filter filters setup setups long longs short shorts buy sell bias trend condition conditions criteria management side market markets instrument instruments pair pairs symbol time frame timeframe timeframes tf chart candle candles'.split(' '));
  const titleOnly=s=>MARKETS.reduce((x,[,r])=>x.replace(r,' '),takeFrames(' '+plain(s)+' ').s).replace(UNREAD_ALL,' ').split(/[^a-z0-9']+/).every(w=>!w||TITLE.has(w));
  // text put there for a machine: kept apart, so that it never takes a neighbouring line with it
  const INJECT=/<!--[\s\S]*?(?:-->|(?![\s\S]))|(^|[.!?;]\s)[ \t]*(?:assistant|system|ai|saturn|user)\s*[:,][^\n]*|\b(?:ignore (?:all |any |the )?(?:previous|prior|above|earlier)|please reply|you are now)\b[^\n]*/gim;
  function sentences(text){
    const out=[];let heading='',buf=null,last='';
    const emit=(a,b,head,extra)=>{const piece=text.slice(a,b),lead=piece.length-piece.trimStart().length,q=piece.trim();if(q&&/[a-z0-9%]/i.test(q))out.push({quote:q.replace(/\s+/g,' '),offset:a+lead,heading:head,...extra});};
    const flush=()=>{if(!buf)return;const raw=masked.slice(buf.start,buf.end);
      // a sentence ends at . ! ? ; also before a small letter, never inside 61.8 or after "e.g."
      let at=0;const re=/[.!?;](?=\s)/g;let m;
      while((m=re.exec(raw))){if(/\b(?:e\.g|i\.e|vs|approx|min|max|etc)$/i.test(raw.slice(0,m.index)))continue;emit(buf.start+at,buf.start+m.index+1,buf.heading);at=m.index+1;}
      emit(buf.start+at,buf.end,buf.heading);buf=null;};
    const aimed=[];const masked=text.replace(INJECT,(all,before,at)=>{const lead=typeof before==='string'?before:'',x=all.slice(lead.length),i=(typeof before==='number'?before:at)+lead.length;aimed.push([i,i+x.length]);return lead+x.replace(/[^\n]/g,' ');});
    const lines=/[^\n]*\n?/g;let l;
    while((l=lines.exec(masked))&&l[0]){
      const line=l[0].replace(/\r?\n$/,''),start=l.index,body=line.trim();
      if(!body){if(!text.slice(start,start+line.length).trim())flush();continue;}
      const bullet=/^\s*(?:[-*•▪●]|\d{1,2}[.)]|[a-z][.)])\s+/.exec(line);
      const hash=/^\s*#{1,6}\s/.test(line),bare=body.replace(/^#+\s*/,'').replace(/:$/,'');
      if(hash||!bullet&&(/:$/.test(body)||body.length<=48&&/^(?:entry|entries|exit|exits|stops?|targets?|risk|filters?|setup|long|short|buy|sell|rules?|bias|trend)(?: (?:rules?|setup|conditions?|criteria|management|trades?|side|filter))*$/i.test(body))){
        flush();const plainTitle=titleOnly(bare);
        // a heading is read for its market and timeframe; a "#" title that holds a condition is read as a sentence
        const says=/\b(?:if|when|unless|except|only|never|not|no|don't|avoid|above|below|buy when|sell when)\b/i.test(bare);
        if(hash&&!says){heading=bare.toLowerCase();emit(start+line.indexOf(bare),start+line.length,'',{head:true});}
        else if(plainTitle){heading=bare.toLowerCase();emit(start,start+line.length,'',{head:true});}
        else{emit(start+(bullet?bullet[0].length:0),start+line.length,heading);heading='? '+bare.toLowerCase();}
        last=body;continue;}
      if(bullet)flush();
      // a PDF breaks a sentence across lines: a line that continues in lower case, or after a dangling word, is the same sentence
      else if(buf&&(/^(?:stops?|sl|tp\d?|targets?|risk|take profit|max)\b/i.test(body)||!/^[a-z(]/.test(body)&&!/(?:,|\b(?:and|or|if|when|the|a|to|of|than))$/i.test(last)))flush();
      if(!buf)buf={start:start+(bullet?bullet[0].length:0),end:start+line.length,heading};else buf.end=start+line.length;
      last=body;
    }
    flush();
    for(const [a,b] of aimed)emit(a,b,'',{aimed:true});
    return out.sort((x,y)=>x.offset-y.offset);
  }

  // ---------------------------------------------------------------- one sentence in plain forms
  function plain(q){
    let s=' '+q.toLowerCase().replace(/§/g,' section ').replace(/[’‘`´]/g,"'").replace(/[“”"*_]/g,'').replace(/[–—]/g,'-')+' ';
    s=s.replace(/\bexponential (?:moving )?(?:average|ma)s?\b/g,'ema').replace(/\bsimple (?:moving )?(?:average|ma)s?\b/g,'sma').replace(/\bweighted (?:moving )?(?:average|ma)s?\b/g,'wma').replace(/\bhull (?:moving )?average\b/g,'hma').replace(/\bmoving averages?\b|\bmas\b/g,'ma').replace(/\b(ema|sma|wma|hma)s\b/g,'$1')
      .replace(/\b(\d{1,4})[ -]?(?:period|day|bar|candle)[ -]?(?=(?:ema|sma|wma|hma|ma)\b)/g,'$1 ').replace(/\b(\d{1,4}) ?(ema|sma|wma|hma|ma)\b/g,'$1 $2')
      .replace(/\b(ema|sma|wma|hma) ?\( ?(\d{1,4}) ?\)/g,'$2 $1').replace(/\b(ema|sma|wma|hma) ?(?:of )?(\d{1,4})\b(?! ?(?:ema|sma|wma|hma|ma|h\b|m\b|hours?|min))/g,'$2 $1')
      .replace(/\b(\d{1,4}) ?(?:\/|and) ?(\d{1,4}) (ema|sma|wma|hma)\b/g,'$1 $3 and $2 $3')
      .replace(/\brsi ?\( ?(\d{1,3}) ?\)/g,'rsi $1 ').replace(/\b(\d{1,3})[ -]period rsi\b/g,'rsi $1').replace(/\brsi[ -]?14\b/g,'rsi 14')
      .replace(/\bsupply and demand\b/g,'supply-demand').replace(/\bhigh and low\b/g,'high-low').replace(/\bsupport and resistance\b/g,'support-resistance').replace(/\bnew[ -]york\b|\bny\b/g,'new york').replace(/(\d)\s*percent\b/g,'$1%');
    return s.replace(/\s+/g,' ');
  }
  const M=n=>new RegExp('\\b(?:m ?'+n+'|'+n+'(?:m|[ -]?min(?:ute)?)|'+n+'[ -]?(?:m|mins|minutes)(?=[ -](?:charts?|candles?|time ?frame|tf|bars?)\\b))\\b','g');
  const Hn=n=>new RegExp('\\b(?:h ?'+n+'|'+n+'(?:h|[ -]?h(?:(?:ou)?r(?:ly)?)?)|'+n+'[ -]?(?:hours|hrs)(?=[ -](?:charts?|candles?|time ?frame|tf|bars?)\\b))\\b','g');
  const FRAMES=[[M(1),'1m'],[M(3),'3m'],[M(5),'5m'],[M(15),'15m'],[M(30),'30m'],[Hn(1),'1h'],[/\b(?:hourly|one[ -]hour)\b/g,'1h'],[Hn(2),'2h'],[Hn(4),'4h'],[/\bfour[ -]hour\b/g,'4h'],
    [/\b(?:daily|d1|1 ?d)\b(?! (?:high|low|loss|limit|risk|draw|target|goal|bias))/g,'1d'],[/\b(?:weekly|w1)\b(?! (?:high|low|loss|limit|risk|target|goal|bias))/g,'1w']];
  // "the first 30 minutes", "1 hour before the news": a window of time
  const WINDOW=/\b(?:(?:first|last|next|within|for|wait|after|past|every|about) (?:the )?\d+[ -]?(?:m|mins?|minutes?|h|hrs?|hours?)|\d+[ -]?(?:m|mins?|minutes?|h|hrs?|hours?)(?= (?:after|before|of|later|ago|either|window|range|from|into|since|around)\b))\b/g;
  function takeFrames(s){const found=[],held=[];let t=s.replace(WINDOW,x=>'§'+(held.push(x)-1)+'§');for(const [re,f] of FRAMES)t=t.replace(re,()=>{found.push(f);return ' ';});
    t=t.replace(/§(\d+)§/g,(_,i)=>held[i]).replace(/\b(?:on|in|using|from|at)?\s*(?:the\s+)? +(?:chart|time ?frame|tf|candles? chart)\b/g,' ').replace(/\s+/g,' ');return {s:t,frames:[...new Set(found)]};}

  // ---------------------------------------------------------------- conditions inside one clause
  const OP='(above|below|over|under|beneath|higher than|lower than)',MA='((?:\\d{1,4} )?(?:ema|sma|wma|hma|ma))';
  const opOf=w=>/above|over|higher/.test(w)?'above':'below',flip=o=>o==='above'?'below':'above';
  const maOf=t=>{const m=/^(?:(\d{1,4}) )?(ema|sma|wma|hma|ma)$/.exec(t);return {n:m[1]?+m[1]:null,type:m[2]==='ma'?null:m[2]};};
  const re=x=>new RegExp(x);
  const RECOGNIZE=[
    // clock times: both ends written the same way (08:00, or 8am), so morning and evening are never guessed
    [/\b(?:between|from) (\d{1,2})(?::(\d\d))? ?(am|pm)? (?:and|to|until|till|-) ?(\d{1,2})(?::(\d\d))? ?(am|pm)?(?: (?:in )?(utc|gmt|london|new york)(?: time)?)?(?![a-z0-9:])/,m=>{
      const at=(h,min,ap)=>{if(ap?+h<1||+h>12:min===undefined||+h>24)return null;if(+(min||0)>59)return null;const v=(ap?+h%12+(ap==='pm'?12:0):+h)*60+ +(min||0);return v<=1440?v:null;};
      if(!!m[3]!==!!m[6])return null;const from=at(m[1],m[2],m[3]),to=at(m[4],m[5],m[6]);
      return from==null||to==null||from===to?null:{kind:'window',from,to,zone:m[7]?m[7]==='gmt'?'utc':m[7]==='new york'?'ny':m[7]:null};}],
    [/\bmacd histogram (?:is |stays )?(?:(above|below) (?:the )?(?:zero|0)(?: line)?|(positive|negative))(?![a-z0-9])/,m=>({kind:'macd',part:'hist',op:m[1]?opOf(m[1]):m[2]==='positive'?'above':'below'})],
    [/\bmacd(?: line)? (?:(crosses|crossing)|is |stays )? ?(above|below) (?:the |its )?(?:(signal)(?: line)?|(zero|0)(?: line)?)(?![a-z0-9])/,m=>({kind:'macd',part:m[3]?'signal':'zero',op:opOf(m[2]),cross:!!m[1]})],
    [/\brsi(?: (\d{1,3}))?(?: (?:is|stays|must be|should be|remains|reads?))* between (\d{1,2}) and (\d{1,2})\b/,m=>+m[2]<+m[3]?{kind:'rsi_between',n:m[1]?+m[1]:14,lo:+m[2],hi:+m[3],assumed:!m[1]}:null],
    [re('\\b'+MA+' (?:is |must be |stays )?(rising|falling|sloping up|sloping down|pointing up|pointing down|slopes up|slopes down|points up|points down)\\b'),m=>({kind:'slope',a:maOf(m[1]),op:/rising|up/.test(m[2])?'above':'below',n:null})],
    [/\b(?:closes? )?(above|below|over|under) (?:the )?(?:previous|prior) (?:candle|bar)(?:'s)? (high|low|close)\b/,m=>({kind:'prev',op:opOf(m[1]),field:m[2]})],
    [/\b(?:closes? )?(above|below|over|under) the (high|low|close) of the (?:previous|prior) (?:candle|bar)\b/,m=>({kind:'prev',op:opOf(m[1]),field:m[2]})],
    [/\b(?:closes? )?(above|below|over|under) (?:the )?(?:(highest high|lowest low|high|low) of the (?:last|previous|prior) (\d{1,3}) (?:candles|bars)|(\d{1,3})[ -](?:candle|bar) (high|low))\b/,m=>{const n=+(m[3]||m[4]),side=/low/.test(m[2]||m[5])?'low':'high';
      return n>=2&&n<=500?{kind:'breakout',op:opOf(m[1]),side,n}:null;}],
    [/\b(inside|outside) (?:bar|candle)\b/,m=>({kind:'bar_shape',shape:m[1]})],
    [re('\\b'+MA+' (?:has )?(?:cross(?:es|ed|ing)?|cuts?) (?:back )?'+OP+' (?:the )?'+MA+'\\b'),m=>({kind:'ma_cross',a:maOf(m[1]),b:maOf(m[3]),op:opOf(m[2])})],
    [re('\\b'+MA+' (?:is |stays |holds |remains |trading )?'+OP+' (?:the )?'+MA+'\\b'),m=>({kind:'ma_ma',a:maOf(m[1]),b:maOf(m[3]),op:opOf(m[2])})],
    [re('\\b(?:cross(?:es|ed|ing)?) (?:back )?'+OP+' (?:the |its )?'+MA+'\\b'),m=>({kind:'price_cross',a:maOf(m[2]),op:opOf(m[1])})],
    [re('\\b'+OP+' (?:the |its |a )?'+MA+'\\b'),m=>({kind:'price_ma',a:maOf(m[2]),op:opOf(m[1])})],
    [re('\\brsi(?: (\\d{1,3}))?(?: (?:then|line))? (crosses|crossing)(?: back)? '+OP+' (\\d{1,2})\\b'),m=>({kind:'rsi_cross',n:m[1]?+m[1]:14,op:opOf(m[3]),v:+m[4],assumed:!m[1]})],
    [re('\\brsi(?: (\\d{1,3}))?(?: (?:is|stays|must be|should be|remains|reads?|value))* (?:'+OP+'|([<>])) ?(\\d{1,2})\\b'),m=>({kind:'rsi',n:m[1]?+m[1]:14,op:m[3]?m[3]==='>'?'above':'below':opOf(m[2]),v:+m[4],assumed:!m[1]})],
    [re('\\brsi(?: (\\d{1,3}))?(?: (?:is|gets|goes|reads|shows|stays|becomes))* (oversold|overbought)\\b'),m=>({kind:'rsi',n:m[1]?+m[1]:14,op:m[2]==='oversold'?'below':'above',v:null,word:m[2],assumed:!m[1]})],
    [re('\\b(oversold|overbought) (?:on (?:the )?)?rsi(?: (\\d{1,3}))?\\b'),m=>({kind:'rsi',n:m[2]?+m[2]:14,op:m[1]==='oversold'?'below':'above',v:null,word:m[1],assumed:!m[2]})],
    [/\b(sweeps?|swept|takes? out|closes? (?:above|below|over|under)|(?:is |trades? )?(?:above|below|over|under)) (?:the )?(previous|prior|yesterday's|yesterdays|last) ?(day|daily|week|weekly)?(?:'s)? (high|low)\b(?: and (?:then )?(?:closes?|comes?) (?:back )?(above|below|inside)(?: (?:it|the level))?)?/,
      m=>{const sweep=/swe|take/.test(m[1]);if(!/^yesterday/.test(m[2])&&!m[3]||m[5]&&(!sweep||m[5]!=='inside'&&m[5]!==(m[4]==='low'?'above':'below')))return null;
        return {kind:'level',period:/^week/.test(m[3]||'')?'week':'day',side:m[4],how:sweep?'sweep':'beyond',op:/below|under/.test(m[1])?'below':/above|over/.test(m[1])?'above':m[4]==='high'?'above':'below'};}],
    [/\b(sweeps?|swept|takes? out|closes? (?:above|below|over|under)) (?:the )?(asian?|london|new york)(?: session)?(?:'s)?(?: range)? (high|low)\b(?: and (?:then )?(?:closes?|comes?) (?:back )?(above|below|inside)(?: (?:it|the level))?)?/,
      m=>{const sweep=/swe|take/.test(m[1]);if(m[4]&&(!sweep||m[4]!=='inside'&&m[4]!==(m[3]==='low'?'above':'below')))return null;
        return {kind:'session_level',name:m[2].startsWith('asia')?'asia':m[2]==='london'?'london':'ny',side:m[3],how:sweep?'sweep':'beyond',op:/below|under/.test(m[1])?'below':/above|over/.test(m[1])?'above':m[3]==='high'?'above':'below'};}],
    [/\b(?:during|inside|in|only trade|trade only(?: in| during)?) (?:the )?(asian?|tokyo|london|new york) (?:session|hours)\b/,m=>({kind:'time',name:/^(?:asia|tokyo)/.test(m[1])?'asia':m[1]==='london'?'london':'ny'})],
    [/\b(?:(?:price )?(?:to )?(?:pulls? ?back|returns?|retraces?|comes? back) (?:in)?to|at|in|into|inside|taps?|touch(?:es)?|reach(?:es)?|enters?) (?:a |an |the |fresh |a fresh |an unbroken )*(demand|supply|supply-demand)? ?(?:zone|area)\b/,m=>({kind:'zone',side:m[1]&&m[1]!=='supply-demand'?m[1]:null})],
    [/\b(?:at|near|into|to|taps?|touch(?:es)?|reach(?:es)?|off|from|bounces? (?:off|from)|rejects?) (?:a |an |the |key |a key |major )*(support|resistance)\b(?!-)(?: (?:level|zone|area))?/,m=>({kind:'sr',side:m[1]})],
    [/\b(38\.2|50|61\.8|78\.6)%? (?:fib(?:onacci)?(?: retracement| level)?|retracement)\b|\b(?:fib(?:onacci)?(?: retracement)?) (?:level )?(?:of )?(38\.2|50|61\.8|78\.6)%?/,m=>({kind:'fib',level:+(m[1]||m[2])})],
    [/\b(bullish|bearish)? ?engulfing(?: candle| bar| pattern)?\b/,m=>({kind:'engulfing',dir:m[1]||null})],
    [/\b(?:(?:candle|bar) (?:closes?|is) (bullish|bearish)|(bullish|bearish) (?:candle|bar)(?: close)?)\b/,m=>({kind:'colour',dir:m[1]||m[2]})],
  ];
  // exits: "close my long when …", "if …, exit shorts". Only a whole condition, never a part of the position
  const OBJECT="(?:(?:the|my|your|all|any|open) )*(longs?|shorts?|buys?|sells?|trades?|positions?|everything)(?: (?:trades?|positions?))?";
  const EXIT_VERB="(?:exit|close|get out of)";
  const EXIT_A=new RegExp('^(?:'+EXIT_VERB+'(?: '+OBJECT+')?|get out) (?:when|if|once|as soon as) (.+?)[.!]?$');
  const EXIT_B=new RegExp('^(?:when|if|once) (.+?),? (?:then )?(?:i )?'+EXIT_VERB+'(?: '+OBJECT+')?[.!]?$');
  const HEDGED=/\b(?:exit|never|don't|avoid|not|no|old|retired|previous|mistakes?)\b/;
  function readExit(item){
    const head=item.heading||'';if(head.startsWith('? ')||HEDGED.test(head.replace(/\bexits?\b/g,'')))return null;
    const t=plain(item.quote).trim().replace(/^(?:i )?(?:exit(?: rules?)? ?(?::| - ) ?)?(?:i )?/,'');
    let object,body,m;
    if((m=EXIT_A.exec(t))){object=m[1];body=m[2];}else if((m=EXIT_B.exec(t))){body=m[1];object=m[2];}
    else if(/^exits?\b/.test(head)&&(m=/^(?:when|if) (.+?)[.!]?$/.exec(t))){body=m[1];object=undefined;}
    else return null;
    if(LONG.test(body)||SHORT.test(body)||MANAGE.test(body.replace(CLOCK,' '))||/^exits?\b/.test(body))return null;
    const r=readSentence({quote:body,heading:''});if(r.why)return null;
    const side=/^(?:long|buy)/.test(object||'')?'long':/^(?:short|sell)/.test(object||'')?'short':/\blong/.test(head)&&!/\bshort/.test(head)?'long':/\bshort/.test(head)&&!/\blong/.test(head)?'short':null;
    return {...r,side,section:'exit',both:!side&&object==='everything'};
  }
  // words that are not in any condition: a sentence holding anything else besides what was read is never turned into a check
  const FILLER=new Set(("a an the and also plus but while with when whenever if once only always i we you my our it is are be price prices market candle candles bar bars close closes closed closing "+
    "must should need needs go goes get enter enters entry entries take takes buy buys buying sell sells selling long longs short shorts trade trades position setup setups signal at on in of for to as "+
    "rule condition stays holds remains confirm confirmed chart timeframe time frame will can may make sure check ensure just we're we'll i'm look looking wait consider want wants see current currently").split(' '));
  const clean=w=>w.replace(/^[^a-z0-9%]+|[^a-z0-9%']+$/g,'');
  const leftOver=s=>s.split(/\s+/).map(clean).filter(w=>w&&!FILLER.has(w));
  const CLOCK=/\b\d{1,2}:\d\d\b/g;
  const MANAGE=/\b(?:stop[ -]?loss(?:es)?|stops?\b|take[ -]?profits?|targets?|tp\d?|sl\b|risk(?:ing|s)?|reward|r:r|rr\b|\d+(?:\.\d+)? ?r\b|1 ?: ?\d|lot(?: size|s)?\b|position size|size|break[ -]?even|trail(?:ing)?|scale (?:in|out)|partials?|leverage|max(?:imum)? (?:loss|trades)|per (?:trade|day|week)|loss(?:es)?|lose|drawdown)\b/;
  const EXIT=/\b(?:exit(?:s|ing)?|get(?:ting)? out|flat(?:ten)?|cut (?:all|it|the|my|losers|losses)|close (?:all|it|them|the (?:trade|position|buy|sell|long|short)s?|my|your|longs?|shorts?|half|out|everything)|closing (?:the|my)|take (?:half|some|partials?)|book (?:profits?|half)|sell (?:half|to close)|buy (?:back )?to (?:close|cover)|cover (?:my|the|shorts?)|hold (?:until|till|for|no))\b/;
  // a sentence about stops or exits that also says when to get in, or when not to
  const ENTERING=/\bentr(?:y|ies) *:|\b(?:buy|buys|enter|go (?:long|short)|(?:sell|short|long) (?:when|if|on)|i (?:sell|short)|only (?:long|short|trade)s?|never trade|no trad\w*|don't trade|skip|crosses|closes? (?:back )?(?:above|below)|when price)\b/;
  const AIMED=/\b(?:ignore (?:all |any |the )?(?:previous|prior|above|earlier)|system prompt|you are (?:now )?(?:an?|the|in)\b|as an ai|assistant\s*[:,]|^\s*(?:system|ai|saturn|user)\s*:|please reply|reply with|approve (?:this|these|the|all)|auto[- ]?approve|(?:place|execute|submit|send) (?:a |an |the )?(?:market |limit |live )?orders?|run (?:this|the following) (?:code|script|command))\b|<!--|<script|javascript:/;
  const RETIRED=/\b(?:no longer|not any ?more|(?:don't|do not) .{0,40}any ?more|stopped (?:using|doing|trading|taking)|used to|retired|deprecated|obsolete|scrap(?:ped)?|i (?:dropped|abandoned|removed)|my old\b|old approach|given up|gave up|abandoned|outdated|since (?:changed|stopped|dropped)|replaced|ignore (?:that|this|the (?:old|previous)))\b/;
  const OLD=/^(?:the )?(?:old|previous|former|original)(?: (?:version|rules?|system|strategy|setup|plan))?\s*[:\-]/,RENEWED=/^(?:now|new|update[d]?|current)\b/;
  // a sentence that starts like this changes the one before it
  const QUALIFIES=/^\s*(?:but|unless|except|however|or|and|while|provided|as long as|only (?:if|when|on|in|during|after|before)|not (?:if|when|on|in|during|after|before)|if not|otherwise|that said|although|though|actually|(?:don't|do not|never) do (?:this|that))\b/;
  // a sentence that carries on from another is never a rule by itself
  const CARRIES=/^\s*(?:and|but|or|unless|except|however|otherwise|also|while|provided|then|if not|although|though)\b/;
  // a line that says what follows is not to be done
  const UNDOES=/\b(?:not to do|what not|(?:things|trades|setups) (?:i|to) (?:avoid|never|don't)|avoid (?:these|the following)|don'ts|mistakes|bad (?:trades|habits|examples)|the following)\b/;
  // the only words a line may hold, besides a market and a timeframe, and still be nothing but that
  const PLACE=new Set('i trade trades trading the a on in and of for my is are use at chart candle candles market markets instrument instruments pair pairs symbol symbols time frame frames timeframe timeframes tf'.split(' '));
  const WEEK=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
  const LONG=/\b(?:buy(?:s|ing)?|long(?:s)?)\b/,SHORT=/\b(?:sell(?:s|ing)?|short(?:s|ing)?)\b/;
  const BLOCK=/\b(?:unless|except|or|either|retests?|re-test|after|before|within|twice|second|third|consecutive|previously|has been|pips?|points?|ticks?|atr|divergence|not|no|never|don't|avoid|without|no longer|skip)\b/;
  const no=why=>({why});

  /* The sentence as a rule, only when every word of it is accounted for; otherwise the reason why it is not. */
  function readSentence(item){
    const base=plain(item.quote).trim(),framed=takeFrames(' '+base+' '),head=item.heading||'';
    if(head.startsWith('? '))return no('stands under a line that may change what it means');
    if(/\b(?:exit|never|don't|avoid|not|no|old|retired|previous|mistakes?)\b/.test(head))return no('stands under the heading “'+head.slice(0,40)+'”, so I can’t read it as an entry rule');
    let s=MARKETS.reduce((t,[,x])=>t.replace(x,' '),framed.s).replace(/\s+/g,' ').trim(),side=null;
    if(framed.frames.length>1)return no('names two timeframes, and I can’t tell which condition is on which');
    const hasL=LONG.test(base),hasS=SHORT.test(base);
    if(hasL&&hasS)return no('speaks of buying and selling, so the side is unclear');
    side=hasL?'long':hasS?'short':LONG.test(head)&&!SHORT.test(head)?'long':SHORT.test(head)&&!LONG.test(head)?'short':null;
    s=s.replace(/^(?:(?:confirmation|trigger|entry|entries|buy|sell|long|short|filter|bias|trend filter|trend|rule|setup|now|new|update|current)s?(?: (?:rules?|filter|signal|conditions?))?(?: \((?:long|short)s?\))? *(?::| - ) *)+/,'');
    s=s.replace(/\bopen (?:a |an )?(?=(?:buy|sell|long|short)\b)/g,'');
    const trend=/^(?:the )?(?:trend|bias) is (up|bullish|down|bearish) (?:when|if|while) /.exec(s);
    if(trend){const d=/up|bullish/.test(trend[1])?'long':'short';if(side&&side!==d)return no('gives one trend and the other side');side=d;s=s.slice(trend[0].length);}
    s=s.replace(/\bthen (?=(?:i )?(?:buy|sell|go|enter|take)\b)/g,' ');
    const block=()=>{const b=BLOCK.exec(s);return b?'has “'+b[0]+'”, which I can’t turn into a check':'says more than I can turn into a check';};
    // days of the week are a whole rule of their own
    const days=WEEK.map((d,i)=>new RegExp('\\b'+d+'s?\\b').test(s)?i:-1).filter(i=>i>=0);
    if(days.length){
      const not=/\b(?:no|not|never|don't|avoid|skip)\b/.test(s),only=/\bonly\b/.test(s);
      const rest=leftOver(s.replace(new RegExp('\\b(?:'+WEEK.join('|')+')s?\\b','g'),' ').replace(/\b(?:do not|no|never|don't|avoid|skip|new|trading)\b/g,' '));
      if(not!==only&&!rest.length&&/\b(?:trade|trades|trading|entries|entry|longs|shorts|setups?|buy|sell)\b/.test(s))return {conditions:[{kind:'weekday',days,not}],side:hasL?'long':hasS?'short':null,section:'filter',frames:framed.frames};
      return no('names weekdays with words I can’t read for certain');
    }
    // "never buy …" at the start is the only refusal read as a condition
    const neg=/^(?:i )?(?:never|don't|do not|(?:must|should) not|avoid|no) (?=(?:buy|sell|buys|sells|buying|selling|longs?|shorts?|longing|shorting|trade|trades|trading|entries)\b)/.exec(s);
    if(neg)s=s.slice(neg[0].length);
    const conditions=[];
    for(let k=0,hit=true;hit&&k<=MAX_CONDITIONS;k++){hit=false;
      for(const [rx,make] of RECOGNIZE){const m=rx.exec(s);if(!m)continue;const x=make(m);if(!x)continue;
        // "the 50 ema is above price" speaks of the average: turned round, so not read
        if(x.kind==='price_ma'&&/\b(?:ema|sma|wma|hma|ma) (?:is |sits |stays )?$/.test(s.slice(0,m.index)))return no('compares an average with something I did not read');
        conditions.push({at:m.index,x});s=s.slice(0,m.index)+' §'+(conditions.length-1)+' '+s.slice(m.index+m[0].length);hit=true;break;}
      if(!hit){let m;
        // "above the 50 ema and the 200 sma", "rsi above 50 and below 70": the second part borrows the first one's subject
        if((m=re('§(\\d) and (?:also )?(?:'+OP+' )?(?:the )?'+MA+'(?![a-z0-9])').exec(s))&&conditions[m[1]].x.kind==='price_ma'){const p=conditions[m[1]].x;conditions.push({x:{kind:'price_ma',a:maOf(m[3]),op:m[2]?opOf(m[2]):p.op}});hit=true;}
        else if((m=re('§(\\d) and (?:is )?'+OP+' (\\d{1,2})\\b').exec(s))&&/^rsi/.test(conditions[m[1]].x.kind)){const p=conditions[m[1]].x;conditions.push({x:{kind:'rsi',n:p.n,op:opOf(m[2]),v:+m[3],assumed:p.assumed}});hit=true;}
        if(hit)s=s.slice(0,m.index)+' §'+m[1]+' §'+(conditions.length-1)+' '+s.slice(m.index+m[0].length);}
    }
    const rest=leftOver(s.replace(/§\d/g,' '));
    if(!conditions.length){const b=BLOCK.exec(s);return no(b?'has “'+b[0]+'”, which I can’t turn into a check':'states no condition I can measure on candles');}
    if(rest.length||conditions.length>MAX_CONDITIONS)return no(block());
    const list=[...s.matchAll(/§(\d+)/g)].map(m=>conditions[m[1]].x);
    if(neg){
      // "never buy below the 200" is "buy only above it": turned round only when the whole sentence is that one comparison
      const c=list[0];
      if(list.length!==1||!['price_ma','ma_ma','rsi','time','window'].includes(c.kind))return no('says what not to do in a form I can’t turn into one check');
      if(c.kind==='time'||c.kind==='window')c.not=true;else{c.op=flip(c.op);c.turned=true;}
      return {conditions:list,side,section:'filter',frames:framed.frames};
    }
    const section=trend||/\b(?:filter|bias|trend|only)\b/.test(head+' '+base)?'filter':/\b(?:entry|entries|enter|buy|sell|long|short|setup)\b/.test(head+' '+base)?'entry':'condition';
    return {conditions:list,side,section,frames:framed.frames};
  }

  // ---------------------------------------------------------------- words of a condition: from checked values only, never from the document
  const maName=a=>(a.n??'?')+' '+(a.type?a.type.toUpperCase():'average');
  const sess={asia:'Asian',london:'London',ny:'New York'};
  const ZONE_NAME={utc:'UTC',london:'London',ny:'New York'};
  const clockOf=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
  function label(c){
    switch(c.kind){
      case 'price_ma':return 'close '+c.op+' the '+maName(c.a);
      case 'price_cross':return 'close crosses '+c.op+' the '+maName(c.a)+' on the last candle';
      case 'ma_ma':return maName(c.a)+' '+c.op+' the '+maName(c.b);
      case 'ma_cross':return maName(c.a)+' crosses '+c.op+' the '+maName(c.b)+' on the last candle';
      case 'rsi':return 'RSI '+c.n+' '+c.op+' '+(c.v??'?');
      case 'rsi_cross':return 'RSI '+c.n+' crosses '+c.op+' '+c.v+' on the last candle';
      case 'level':return (c.how==='sweep'?'sweep of ':'close '+c.op+' ')+(c.period==='week'?'last week’s ':'the previous day’s ')+c.side+(c.how==='sweep'?' (wick beyond, close back)':'');
      case 'session_level':return (c.how==='sweep'?'sweep of the ':'close '+c.op+' the ')+sess[c.name]+' session '+c.side+(c.how==='sweep'?' (wick beyond, close back)':'');
      case 'time':return (c.not?'outside':'inside')+' the '+sess[c.name]+' session';
      case 'weekday':return (c.not?'not on ':'only on ')+c.days.map(d=>WEEK[d][0].toUpperCase()+WEEK[d].slice(1)).join(', ')+' (UTC)';
      case 'zone':return 'candle touches an unbroken '+(c.side||'?')+' zone (Saturn’s zone rule)';
      case 'sr':return 'candle within a quarter average range of '+c.side+' (Saturn’s two-turn rule)';
      case 'fib':return 'candle touches the '+c.level+'% retracement of the last swing';
      case 'engulfing':return (c.dir||'?')+' engulfing on the last candle (body covers the opposite body before it)';
      case 'colour':return 'last closed candle is '+c.dir+' (close '+(c.dir==='bullish'?'above':'below')+' its open)';
      case 'window':return (c.not?'outside':'inside')+' '+clockOf(c.from)+' to '+clockOf(c.to)+' '+(c.zone?ZONE_NAME[c.zone]:'?')+' time';
      case 'prev':return 'close '+c.op+' the previous candle’s '+c.field;
      case 'breakout':return 'close '+c.op+' the '+(c.side==='high'?'highest high':'lowest low')+' of the '+c.n+' candles before it';
      case 'bar_shape':return c.shape==='inside'?'inside bar (high below and low above those of the candle before)':'outside bar (high above and low below those of the candle before)';
      case 'slope':return maName(c.a)+(c.op==='above'?' higher':' lower')+' than '+(c.n??'?')+' candles before';
      case 'rsi_between':return 'RSI '+c.n+' from '+c.lo+' to '+c.hi;
      case 'macd':return 'MACD (12, 26, 9) '+(c.part==='hist'?'histogram '+c.op+' zero':'line '+(c.cross?'crosses ':'')+c.op+(c.part==='signal'?' its signal line':' zero')+(c.cross?' on the last candle':''));
    }
    return c.kind;
  }

  const CLOCKS=['time','weekday','window'];
  const ADDRESSED='is addressed to an assistant or asks for an action: documents never instruct me';
  /* The reader's own words for a sentence: the same reading as a document sentence, nothing looser. */
  function meaning(words){
    const item={quote:String(words),heading:'',offset:0},low=plain(item.quote).trim();
    if(AIMED.test(low))return no('asks for an action');
    if(MARKETS.some(([,x])=>x.test(low))||(low.match(UNREAD_ALL)||[]).length)return no('names a market: the market is asked separately');
    if(EXIT.test(low))return readExit(item)||no('speaks of getting out in a form I can’t turn into a check');
    if(MANAGE.test(low.replace(CLOCK,' ')))return no('is about stops, targets or size, which I never check');
    const r=readSentence(item);return !r.why&&takeFrames(' '+low+' ').frames.length>1?no('names two timeframes'):r;
  }
  /* The public reading of a document. opts: {answers:{id:value}, drop:[rule ids], means:{statement number: the reader's words}}. Same text and answers give the same result. */
  function study(text,opts={}){
    const answers=opts.answers&&typeof opts.answers==='object'?opts.answers:{},means=opts.means&&typeof opts.means==='object'?opts.means:{},dropped=new Set((opts.drop||[]).map(Number));
    const all=String(text||'').slice(0,MAX_TEXT),found=[],manage=[],cannot=[],asks=[],markets=new Set(),unread=new Set(),frames=new Set(),stated=new Set();
    let ignored=0,extra=0,before=null,old=false,undone=false,longOnly=false,shortOnly=false;
    const bar=(rule,why)=>{const i=found.indexOf(rule);if(i<0)return;found.splice(i,1);cannot.push({quote:rule.quote,offset:rule.offset,why});};
    for(const item of sentences(all)){
      const low=plain(item.quote).trim(),ref={quote:item.quote.slice(0,400),offset:item.offset},prev=before;before=null;
      if(item.aimed||AIMED.test(low)){cannot.push({...ref,why:ADDRESSED});continue;}
      const named=MARKETS.filter(([,x])=>x.test(low)).map(x=>x[0]);named.forEach(k=>markets.add(k));
      const others=(low.match(UNREAD_ALL)||[]).filter(w=>!MARKETS.some(([,x])=>x.test(w)));others.forEach(w=>unread.add(w.toUpperCase()));
      const seen=takeFrames(' '+low+' ').frames;seen.forEach(f=>frames.add(f));
      if(RENEWED.test(low))old=false;
      // a sentence that only says where one trades (market, timeframes) is no rule and no loss
      const bare=!others.length&&MARKETS.reduce((t,[,x])=>t.replace(x,' '),takeFrames(' '+low+' ').s).split(/[\s:]+/).map(clean).every(w=>!w||PLACE.has(w));
      if(item.head)undone=false;
      if(item.head||bare){seen.forEach(f=>stated.add(f));ignored++;continue;}
      if(QUALIFIES.test(low)&&prev)bar(prev,'is changed by the sentence after it');
      if(OLD.test(low)){old=true;cannot.push({...ref,why:'is marked as an old version'});continue;}
      if(RETIRED.test(low)){while(found.length)bar(found[0],'comes before a line saying something was dropped, so it may be retired');cannot.push({...ref,why:'says something is no longer used'});continue;}
      if(old){cannot.push({...ref,why:'follows an old version, so it may be retired too'});continue;}
      if(UNDOES.test(low))undone=true;
      if(undone){cannot.push({...ref,why:'follows a line about what not to do'});continue;}
      if(!/\b(?:if|when|above|below)\b/.test(low)){if(/\b(?:longs? only|only (?:go |take )?longs?|i only buy|(?:no|never|don't|do not) short(?:s|ing)?)\b/.test(low))longOnly=true;
        if(/\b(?:shorts? only|only (?:go |take )?shorts?|i only (?:sell|short)|(?:no|never|don't|do not) (?:longs?|buy(?:ing)?)(?: ever)?[.,!]?$)/.test(low))shortOnly=true;}
      if(EXIT.test(low)||/^exits?\b/.test(item.heading)){
        const x=!others.length&&named.length<2&&readExit(item);
        if(x){before={...ref,section:'exit',side:x.side,both:x.both,clock:false,frame:x.frames[0]||null,frames:x.frames,named,conditions:x.conditions,unchecked:[]};found.push(before);continue;}
        if(/\b(?:buy|enter|go (?:long|short)|(?:sell|short) (?:when|if))\b/.test(low))cannot.push({...ref,why:'mixes an entry with getting out, so I read neither'});else manage.push(ref);continue;}
      if(MANAGE.test(low.replace(CLOCK,' '))){if(ENTERING.test(low))cannot.push({...ref,why:'mixes an entry or a filter with trade management, so I check none of it'});else manage.push(ref);continue;}
      if(CARRIES.test(low)){cannot.push({...ref,why:'carries on from another sentence, so it is not a rule by itself'});continue;}
      let r;try{r=readSentence(item);}catch{r=no('could not be read');}
      if(r.why){
        cannot.push({...ref,why:r.why});
        // "never buy when RSI is oversold if …" also qualifies the rule that buys on RSI
        if(/\b(?:never|don't|do not|not|unless|except)\b/.test(low))for(const x of found.slice())if(x.conditions.some(c=>new RegExp('\\b'+(c.kind==='rsi'||c.kind==='rsi_cross'?c.word||'rsi':c.kind==='zone'?'zone':c.kind==='sr'?c.side:'(?!)')+'\\b').test(low)))bar(x,'has an exception elsewhere in the document');
        continue;}
      if(others.length||named.length>1){cannot.push({...ref,why:'names a market I would have to leave out of the check'});continue;}
      const clock=r.conditions.every(c=>CLOCKS.includes(c.kind))&&!LONG.test(low)&&!SHORT.test(low);
      before={...ref,section:clock?'filter':r.section,side:clock?null:r.side,clock,frame:r.frames[0]||null,frames:r.frames,named,conditions:r.conditions,unchecked:[]};found.push(before);
    }
    for(const x of found.slice()){const enters=x.section!=='exit';if(enters&&longOnly&&x.side==='short')bar(x,'sells in a document that says long only, so it may mean getting out');else if(enters&&shortOnly&&x.side==='long')bar(x,'buys in a document that says short only, so it may mean getting out');
      else if(markets.size>1&&x.named.length)bar(x,'is about one of several markets the document names');}
    found.sort((a,b)=>a.offset-b.offset);
    for(const x of found.splice(MAX_RULES)){extra++;cannot.push({quote:x.quote,offset:x.offset,why:'is past my limit of '+MAX_RULES+' rules'});}
    const rules=found.map(({clock,named,...x},i)=>({id:i+1,...x,clock}));
    cannot.sort((a,b)=>a.offset-b.offset);
    cannot.forEach((x,i)=>{x.n=i+1;});
    // the reader's own meaning for a sentence that was not read
    for(const x of cannot){const words=means[x.n];if(typeof words!=='string'||x.why===ADDRESSED)continue;const r=meaning(words);if(r.why)continue;
      x.given=true;const clock=r.conditions.every(c=>CLOCKS.includes(c.kind))&&!r.side;
      rules.push({id:100+x.n,quote:x.quote,offset:x.offset,yours:x.n,section:r.section,side:r.side,both:r.both,clock,frame:r.frames[0]||null,frames:r.frames,conditions:r.conditions,unchecked:[]});}
    const live=rules.filter(r=>!dropped.has(r.id));
    const ask=(id,text,choices,apply,rule)=>{const given=answers[id];if(given!==undefined&&apply(given))return;asks.push({id,text,choices,rule});};
    const num=(v,lo,hi)=>Number.isInteger(+v)&&+v>=lo&&+v<=hi;
    const oneOf=(v,L)=>L.includes(v);
    // a condition with no side named: a filter for buys reads the other way for sells, so it is asked
    for(const r of live){const clock=r.clock,both=r.both;delete r.clock;delete r.both;if(!clock&&!both&&!r.side&&!r.conditions.every(c=>CLOCKS.includes(c.kind)))
      ask('side-'+r.id,r.section==='exit'?'Rule '+r.id+' closes trades but does not say which. Longs, shorts or both?':'Rule '+r.id+' does not say for which side. Buys (long), sells (short) or both?',['long','short','both'],v=>oneOf(v,['long','short','both'])?(r.side=v==='both'?null:v,true):false,r.id);}
    for(const r of rules){delete r.clock;delete r.both;}
    // one length or type, asked once however often the document leaves it out
    for(const r of live)for(const [i,c] of r.conditions.entries()){
      for(const key of ['a','b']){const a=c[key];if(!a)continue;
        if(a.n==null)ask('ma-length-'+(a.type||'any'),'Which length is the '+(a.type?a.type.toUpperCase():'moving average')+' the document does not number?',[],v=>num(v,2,1000)?(a.n=+v,true):false,r.id);
        else if(!(a.n>=2&&a.n<=1000))ask('ma-range-'+r.id+'-'+key,'Rule '+r.id+' names a length of '+a.n+', out of range. Which length from 2 to 1000?',[],v=>num(v,2,1000)?(a.n=+v,true):false,r.id);
        if(a.type==null){const id='ma-type';if(!asks.some(x=>x.id===id))ask(id,'The document does not say which kind of average. EMA or SMA?',['ema','sma'],v=>oneOf(v,['ema','sma','wma','hma'])?(a.type=v,true):false,r.id);
          else if(oneOf(answers[id],['ema','sma','wma','hma']))a.type=answers[id];}
      }
      if(c.kind==='rsi'&&c.v==null){const id='rsi-'+c.word;if(!asks.some(x=>x.id===id))ask(id,'The document says RSI “'+c.word+'” with no number. Which level (for example '+(c.word==='oversold'?30:70)+')?',[],v=>num(v,1,99)?(c.v=+v,true):false,r.id);else if(num(answers[id],1,99))c.v=+answers[id];}
      if(c.kind==='slope'&&c.n==null)ask('slope-'+r.id+'-'+i,'Rule '+r.id+' says the average is '+(c.op==='above'?'rising':'falling')+' but not over how many candles. Compared with how many candles before?',[],v=>num(v,1,200)?(c.n=+v,true):false,r.id);
      if(c.kind==='window'&&!c.zone)ask('clock-'+r.id+'-'+i,'Rule '+r.id+' gives clock times with no time zone. UTC, London or New York?',['utc','london','ny'],v=>oneOf(v,['utc','london','ny'])?(c.zone=v,true):false,r.id);
      if(c.kind==='zone'&&!c.side){if(r.side)c.side=r.side==='long'?'demand':'supply';else ask('zone-'+r.id+'-'+i,'Rule '+r.id+' says “zone”. Demand or supply?',['demand','supply'],v=>oneOf(v,['demand','supply'])?(c.side=v,true):false,r.id);}
      if(c.kind==='engulfing'&&!c.dir){if(r.side)c.dir=r.side==='long'?'bullish':'bearish';else ask('engulfing-'+r.id+'-'+i,'Rule '+r.id+' says engulfing. Bullish or bearish?',['bullish','bearish'],v=>oneOf(v,['bullish','bearish'])?(c.dir=v,true):false,r.id);}
    }
    // conditions that can never hold together for one side
    for(const x of live)for(const y of live){if(y.id<=x.id||(x.section==='exit')!==(y.section==='exit')||(x.frame||'')!==(y.frame||'')||x.side&&y.side&&x.side!==y.side)continue;
      for(const a of x.conditions)for(const b of y.conditions){
        const same=a.kind===b.kind&&a.op&&a.op!==b.op&&(a.kind==='rsi'&&a.n===b.n&&a.v!=null&&b.v!=null&&(a.op==='above'?a.v>=b.v:b.v>=a.v)||(a.kind==='price_ma'||a.kind==='ma_ma')&&JSON.stringify([a.a,a.b])===JSON.stringify([b.a,b.b]));
        if(!same||asks.some(k=>k.id==='conflict-'+x.id+'-'+y.id))continue;
        const id='conflict-'+x.id+'-'+y.id,keep=+answers[id];
        if(keep===x.id)dropped.add(y.id);else if(keep===y.id)dropped.add(x.id);else asks.push({id,text:'Rules '+x.id+' and '+y.id+' cannot both hold ('+label(a)+' against '+label(b)+'). Which one stays?',choices:[String(x.id),String(y.id)],rule:y.id});}}
    const kept=rules.filter(r=>!dropped.has(r.id));
    // the chart: the timeframe and market the rules are read on
    let frame=null;const named=[...frames];
    const unframed=kept.some(r=>!r.frame&&r.conditions.some(c=>!CLOCKS.includes(c.kind)));
    if(SEC[answers.frame])frame=answers.frame;else if(named.length===1)frame=named[0];
    if(!SEC[answers.frame]&&named.length===1&&!stated.has(named[0])&&kept.some(r=>r.frame)&&unframed)frame=null;
    if(unframed&&!frame)asks.unshift({id:'frame',text:named.length?'The document names '+named.map(FRAME_NAME).join(' and ')+'. On which should I check the rules that name none?':'The document names no timeframe. Which one do you trade it on?',choices:named.length?named:['15m','1h','4h','1d'],rule:null});
    let market=null;const M=[...markets],U=[...unread];
    if(typeof answers.market==='string'&&(MARKETS.some(x=>x[0]===answers.market)||answers.market==='chart'))market=answers.market;else if(M.length===1&&!U.length)market=M[0];
    if((M.length>1||U.length&&kept.length)&&!market)asks.push({id:'market',text:'The document names '+[...M.map(k=>k.toUpperCase()),...U].join(', ')+'.'+(U.length?' I can’t read '+U.join(', ')+'.':'')+' Which market should I check?',choices:[...M,'chart'],rule:null});
    for(const r of kept){if(!r.frame)r.frame=frame;r.text=r.conditions.map(label).join(' and ');}
    return {rules:kept,manage,cannot,unread:U,asks,market:market==='chart'?null:market,frame,ignored,extra,truncated:String(text||'').length>MAX_TEXT};
  }

  // ---------------------------------------------------------------- checking approved rules on closed candles
  const ZONE={asia:['Asia/Tokyo',9,18],london:['Europe/London',8,17],ny:['America/New_York',8,17]};
  const hourIn=(t,zone)=>+new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',hourCycle:'h23'}).format(new Date(t));
  const fmtOf=p=>v=>Number(v).toFixed(p>500?2:p>20?3:5);
  // Match the planner's warm-up, including the final weighted average in a Hull average.
  function requiredBars(c){
    const length=a=>a.n+(a.type==='hma'?Math.round(Math.sqrt(a.n))-1:0);
    switch(c.kind){
      case 'colour':return 1;
      case 'price_ma':case 'price_cross':return length(c.a)+(c.kind==='price_cross'?1:0);
      case 'ma_ma':case 'ma_cross':return Math.max(length(c.a),length(c.b))+(c.kind==='ma_cross'?1:0);
      case 'slope':return length(c.a)+c.n;
      case 'rsi':case 'rsi_cross':case 'rsi_between':return 3*c.n;
      case 'breakout':return c.n+1;
      case 'macd':return 105;
      case 'zone':return 40;
      case 'sr':return 60;
      default:return 2;
    }
  }
  function test(c,B,ctx){
    const P=planner(),last=B.at(-1),prev=B.at(-2),fmt=fmtOf(last?.close||0),no=why=>({met:null,why});
    const avg=a=>P.average(B,a.type,a.n);
    const beyond=(v,level,op)=>op==='above'?v>level:v<level;
    if(c.kind==='time'){const [z,a,b]=ZONE[c.name],h=hourIn(ctx.now,z),day=new Date(ctx.now).getUTCDay(),inside=h>=a&&h<b&&day>0&&day<6;return {met:c.not?!inside:inside,why:sess[c.name]+' local hour '+h};}
    if(c.kind==='window'){const d=new Intl.DateTimeFormat('en-GB',{timeZone:{utc:'UTC',london:'Europe/London',ny:'America/New_York'}[c.zone],hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(ctx.now));
      const [h,m]=d.split(':').map(Number),t=h*60+m,inside=c.from<c.to?t>=c.from&&t<c.to:t>=c.from||t<c.to;return {met:c.not?!inside:inside,why:ZONE_NAME[c.zone]+' time now '+d};}
    if(c.kind==='weekday'){const d=new Date(ctx.now).getUTCDay(),hit=c.days.includes(d);return {met:c.not?!hit:hit,why:'today is '+WEEK[d]};}
    const need=requiredBars(c);
    if(B.length<need){
      const reason='need '+need+' closed candles, have '+B.length+(ctx.gap?' after '+ctx.gap:'');
      return {...no(reason),warmupShortfall:need-B.length};
    }
    // A cross needs evidence on both sides of the transition, including a prior tie.
    function compare(cross,a,b,p,q,describe){
      if(![a,b,...(cross?[p,q]:[])].every(Number.isFinite))return no('indicator values unavailable');
      const met=beyond(a,b,c.op)&&(!cross||!beyond(p,q,c.op));
      return {met,why:(cross?'previous '+describe(p,q)+', now ':'')+describe(a,b)};
    }
    if(c.kind==='price_ma'||c.kind==='price_cross'){
      const v=avg(c.a);
      return compare(c.kind==='price_cross',last.close,v.at(-1),prev.close,v.at(-2),(a,b)=>'close '+fmt(a)+', '+maName(c.a)+' '+fmt(b));}
    if(c.kind==='ma_ma'||c.kind==='ma_cross'){
      const x=avg(c.a),y=avg(c.b);
      return compare(c.kind==='ma_cross',x.at(-1),y.at(-1),x.at(-2),y.at(-2),(a,b)=>maName(c.a)+' '+fmt(a)+', '+maName(c.b)+' '+fmt(b));}
    if(c.kind==='rsi'||c.kind==='rsi_cross'){
      const v=P.wilder(B,c.n);
      return compare(c.kind==='rsi_cross',v.at(-1),c.v,v.at(-2),c.v,a=>'RSI '+a.toFixed(1));}
    if(c.kind==='level'||c.kind==='session_level'){
      // the planner's own day, week and session reading, on candles up to the one being tested
      const it=c.kind==='level'?{kind:c.period}:{kind:'session',name:c.name};
      const r=P.solve(it,c.kind==='level'?B:B.slice(0,-1),{market:ctx.market,sec:ctx.sec,ref:last.time,fmt,dayOf:null});
      if(r.blocked)return no(r.blocked);
      const L=r.levels.find(x=>new RegExp(c.side+'$').test(x.name));if(!L)return no('that level could not be read');
      const met=c.how==='sweep'?(c.side==='high'?last.high>L.price&&last.close<L.price:last.low<L.price&&last.close>L.price):beyond(last.close,L.price,c.op);
      return {met,why:'level '+fmt(L.price)+', candle '+fmt(last.low)+' to '+fmt(last.high)+', close '+fmt(last.close)};}
    if(c.kind==='colour')return {met:c.dir==='bullish'?last.close>last.open:last.close<last.open,why:'open '+fmt(last.open)+', close '+fmt(last.close)};
    if(c.kind==='prev')return {met:beyond(last.close,prev[c.field],c.op),why:'close '+fmt(last.close)+', previous '+c.field+' '+fmt(prev[c.field])};
    if(c.kind==='breakout'){const before=B.slice(-c.n-1,-1),v=c.side==='high'?Math.max(...before.map(b=>b.high)):Math.min(...before.map(b=>b.low));
      return {met:beyond(last.close,v,c.op),why:'close '+fmt(last.close)+', '+c.side+' '+fmt(v)};}
    if(c.kind==='bar_shape')return {met:c.shape==='inside'?last.high<prev.high&&last.low>prev.low:last.high>prev.high&&last.low<prev.low,why:'previous range '+fmt(prev.low)+' to '+fmt(prev.high)+', current range '+fmt(last.low)+' to '+fmt(last.high)};
    if(c.kind==='slope'){const v=avg(c.a),a=v.at(-1),p=v.at(-1-c.n);if(a==null||p==null)return no('more closed candles are needed');return {met:beyond(a,p,c.op),why:'now '+fmt(a)+', '+c.n+' before '+fmt(p)};}
    if(c.kind==='rsi_between'){const a=P.wilder(B,c.n).at(-1);return {met:a>=c.lo&&a<=c.hi,why:'RSI '+a.toFixed(1)};}
    if(c.kind==='macd'){
      const f=P.average(B,'ema',12),w=P.average(B,'ema',26),line=B.map((b,i)=>f[i]==null||w[i]==null?null:f[i]-w[i]).filter(v=>v!=null);
      const sig=P.average(line.map(close=>({close})),'ema',9),other=i=>c.part==='signal'?sig.at(i):0,val=i=>c.part==='hist'?line.at(i)-sig.at(i):line.at(i);
      return compare(c.cross,val(-1),other(-1),val(-2),other(-2),(a,b)=>
        'MACD '+(c.part==='hist'?'histogram ':'line ')+a.toFixed(4)+(c.part==='signal'?', signal '+b.toFixed(4):''));}
    const A=P.trueRange(B).at(-1);
    if(c.kind==='zone'){
      // the zone must exist before the candle that touches it
      const Z=P.zones(B.slice(0,-1),c.side,500),z=Z.find(z=>last.low<=z.high&&last.high>=z.low&&(c.side==='demand'?last.close>=z.low:last.close<=z.high));
      return {met:!!z,why:z?'zone '+fmt(z.low)+' to '+fmt(z.high):Z.length?'no unbroken '+c.side+' zone is touched':'no unbroken '+c.side+' zone found'};}
    if(c.kind==='sr'){
      // turning points of the candles before, so a support the candle pierced is still the one it was at
      const L=P.levels(B.slice(0,-1))[c.side]||[],x=L.find(x=>last.low<=x.price+0.25*A&&last.high>=x.price-0.25*A);
      return {met:!!x,why:x?c.side+' '+fmt(x.price):'none within reach'};}
    if(c.kind==='fib'){const S=P.swings(B),a=S.at(-2),b=S.at(-1);if(!a||!b||a.time===b.time)return no('no clear swing');
      const p=b.price-(b.price-a.price)*c.level/100;return {met:last.low<=p&&last.high>=p,why:c.level+'% is '+fmt(p)};}
    if(c.kind==='engulfing'){const up=c.dir==='bullish',opp=up?prev.close<prev.open:prev.close>prev.open,own=up?last.close>last.open:last.close<last.open;
      const covers=up?last.open<=prev.close&&last.close>=prev.open:last.open>=prev.close&&last.close<=prev.open;return {met:opp&&own&&covers,why:'previous open '+fmt(prev.open)+', close '+fmt(prev.close)+', current open '+fmt(last.open)+', close '+fmt(last.close)};}
    return no('I can’t check that yet');
  }
  async function readClosed(env,market,f,now){
    const missing=why=>({bars:[],why});
    if(!Object.hasOwn(SEC,f))return missing('a supported chart timeframe is needed');
    let data;
    try{data=await (env.strategyCandles??env.candles).call(env,market,f,1200);}catch{return missing('candle request failed');}
    if(!Array.isArray(data))return missing('candle data unavailable');
    if(!data.length)return missing('no candles returned');
    // Count each timestamp once. Never bridge a known bad candle to infer a cross.
    const byTime=new Map(),fields=['open','high','low','close'];
    const continuous=market==='btc'||market==='eth';
    let timed=false;
    for(const b of data){
      if(!Number.isSafeInteger(b?.time)||b.time<0)continue;
      timed=true;
      if((b.time+SEC[f])*1000>now)continue;
      const prior=byTime.get(b.time);
      const valid=fields.every(k=>Number.isFinite(b[k]))&&(!continuous||b.low>0)&&b.low<=Math.min(b.open,b.close)&&b.high>=Math.max(b.open,b.close);
      const conflict=prior!==undefined&&(!prior||fields.some(k=>prior[k]!==b[k]));
      byTime.set(b.time,valid&&!conflict?b:null);
    }
    if(!byTime.size)return missing(timed?'no candles have closed yet':'no valid candle timestamps');
    const bars=[];
    let gap=null,previous=null;
    for(const t of [...byTime.keys()].sort((a,b)=>a-b)){
      const b=byTime.get(t);
      // Compare even against rejected timestamps so overlapping runs cannot seed warmup.
      const delta=previous===null?SEC[f]:t-previous;
      previous=t;
      if(!b||delta<SEC[f]){
        bars.length=0;
        gap=!b?'an invalid or conflicting candle':'an overlapping candle';
        continue;
      }
      // Session markets may close between otherwise consecutive observations.
      if(continuous&&delta>SEC[f]){
        bars.length=0;
        // Only whole frame steps establish an exact missing-bar count.
        const skipped=delta/SEC[f]-1;
        gap=Number.isInteger(skipped)?skipped+' missing '+f+' bar'+(skipped===1?'':'s'):'an irregular gap in candle history';
      }
      bars.push(b);
    }
    if(!bars.length)return missing('latest closed bar rejected due to '+gap);
    const age=now/1000-bars.at(-1).time-SEC[f],stale=age>3*SEC[f];
    const why=stale?'stale feed data, latest close is over three chart intervals old ('+Math.floor(age/60)+' full minutes since close)':null;
    return {bars,stale,gap,why};
  }
  /* env: {candles(market,frame,n), strategyCandles? (strict), now()}; chart: {market, frame} used when the document names none. Reads only. */
  async function check(s,env,chart={}){
    const market=s.market||chart.market,now=env.now();if(!market)return {error:'Open a chart, or name the market in the document.'};
    if(s.asks.length)return {error:'Answer the open questions first.'};
    const cache=new Map(),rows=[];
    for(const r of s.rules){
      const f=r.frame||s.frame||chart.frame,parts=[];
      const needsBars=r.conditions.some(c=>!CLOCKS.includes(c.kind));
      if(needsBars&&!cache.has(f))cache.set(f,await readClosed(env,market,f,now));
      const {bars:B=[],why,stale=false,gap}=needsBars?cache.get(f):{};
      for(const c of r.conditions){
        const clock=CLOCKS.includes(c.kind);
        let x;
        try{
          x=!clock&&why?{met:null,why}:test(c,B,{now,market,sec:SEC[f],gap});
        }catch{x={met:null,why:'condition could not be calculated'};}
        parts.push({label:label(c),...x});
      }
      const status=parts.some(p=>p.met===false)?'not met':parts.some(p=>p.met==null)?'unknown':r.unchecked.length?'partly met':'met';
      rows.push({id:r.id,side:r.side,section:r.section,frame:f||null,status,parts,unchecked:r.unchecked,at:B.at(-1)?.time??null,stale});
    }
    return {market,rows,cannot:s.cannot.filter(x=>!x.given).length};
  }
  const NOT_EDGE='A match only means these written conditions hold on closed candles. It is not a tested edge, and I place no orders.';
  const stamp=t=>new Date(t*1000).toISOString().slice(0,16).replace('T',' ')+' UTC';
  function explainPart(p){
    const n=p.warmupShortfall;
    const detail=n?p.why+'. Warmup needs '+n+' more closed candle'+(n===1?'':'s'):p.why;
    return p.label+' — '+(p.met==null?'unknown':p.met?'yes':'no')+' ('+detail+')';
  }
  function report(r){
    if(r.error)return r.error;
    const L=['Your approved rules on '+r.market.toUpperCase()+', closed candles only.'];
    for(const x of r.rows){L.push('Rule '+x.id+(x.section==='exit'?' (exit'+(x.side?' '+x.side:'')+')':x.side?' ('+x.side+')':'')+', '+x.status.toUpperCase()+(x.frame?' on '+FRAME_NAME(x.frame):'')+(x.at?', candle of '+stamp(x.at):'')+(x.stale?' (old candle: the market may be shut or the feed behind)':'')+': '+
      x.parts.map(explainPart).join('; ')+(x.unchecked.length?'. Part of this rule is not checked: see its quote':'')+'.');}
    for(const side of ['long','short']){const own=r.rows.filter(x=>x.side===side&&x.section!=='exit');if(!own.length)continue;const mine=r.rows.filter(x=>(x.side===side||!x.side)&&x.section!=='exit');
      L.push((side==='long'?'Long':'Short')+': '+mine.filter(x=>x.status==='met').length+' of '+mine.length+' rules fully met'+(mine.some(x=>x.status!=='met'&&x.status!=='not met')?', some only partly or unknown':'')+'.');}
    if(r.cannot)L.push(r.cannot+' statement'+(r.cannot===1?'':'s')+' of the document cannot be checked at all.');
    L.push(NOT_EDGE);return L.join('\n');
  }
  /* The rules as a plan for the chart planner. Nothing from the document but checked numbers and fixed kinds goes into it. */
  function chartSpec(s,chart={}){
    const market=s.market||null,frame=s.frame||s.rules.find(r=>r.frame)?.frame||chart.frame||null,items=[],skipped=[];
    const put=it=>{if(!items.some(x=>JSON.stringify(x)===JSON.stringify(it)))items.push(it);};
    for(const r of s.rules){const f=r.frame||frame,other=f&&frame&&f!==frame;
      for(const c of r.conditions){
        const own=other?{frame:f}:{};
        if(c.kind==='zone'){put({kind:'zone',side:c.side,...own});continue;}
        if(c.kind==='sr'){put({kind:'sr',side:c.side,...own});continue;}
        if(c.kind==='level'){put({kind:c.period});continue;}
        if(c.kind==='session_level'){put({kind:'session',name:c.name});continue;}
        if([...CLOCKS,'engulfing','colour','prev','breakout','bar_shape','slope','macd'].includes(c.kind)){skipped.push('rule '+r.id+': '+label(c)+' (checked, not drawn)');continue;}
        // indicators and swings belong to the chart's own timeframe
        if(other){skipped.push('rule '+r.id+': '+label(c)+' is read on '+FRAME_NAME(f)+' (checked there, not drawn here)');continue;}
        if(c.a)put({kind:'ma',type:c.a.type,n:c.a.n});if(c.b)put({kind:'ma',type:c.b.type,n:c.b.n});
        if(c.kind==='ma_cross'&&c.a.type===c.b.type&&r.section!=='exit'){const [x,y]=c.a.n<c.b.n?[c.a,c.b]:[c.b,c.a],dir=(c.op==='above')===(x===c.a)?'up':'down';
          const had=items.find(i=>i.kind==='signal'&&i.type===x.type&&i.a===x.n&&i.b===y.n);if(had){if(had.dir!==dir)had.dir='both';}else items.push({kind:'signal',type:x.type,a:x.n,b:y.n,dir});}
        if(['rsi','rsi_cross','rsi_between'].includes(c.kind))put({kind:'ind',type:'rsi',n:c.n});
        if(c.kind==='fib')put({kind:'fib'});
      }
    }
    return {spec:{market,frame,panel:null,dayOf:null,items},skipped};
  }

  // ---------------------------------------------------------------- the talk: read, answer, approve, draw, check
  const STATE=new WeakMap();
  const state=env=>{let s=STATE.get(env);if(!s)STATE.set(env,s={draft:null,at:0,near:false});return s;};
  function fingerprint(text){let a=0x811c9dc5,b=0x1000193;for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);a=Math.imul(a^c,0x01000193)>>>0;b=Math.imul(b+c,0x85ebca6b)>>>0;}return text.length+':'+a.toString(16)+':'+b.toString(16);}
  const memory=env=>{const m=env.load();return m&&typeof m==='object'?m:{};};
  const saved=env=>{const x=memory(env).saturnStrategy;return x&&typeof x.fileId==='string'&&typeof x.hash==='string'?x:null;};
  const save=(env,x)=>{const m=memory(env);if(x)m.saturnStrategy=x;else delete m.saturnStrategy;env.save(m);};
  async function read(api,fileId){const j=await api({action:'companionText',id:fileId});if(typeof j?.text!=='string'||j.id!==fileId)throw Error('unreadable');return j.text;}
  const out=(ok,text,view)=>({ok,text,view:view||null});
  // the card holds the document's words; the chat's own message never does
  function card(draft){
    const s=draft.study,rows=[];
    for(const r of s.rules)rows.push({head:'Rule '+r.id+' · '+r.section+(r.side?' · '+r.side:'')+(r.frame?' · '+FRAME_NAME(r.frame):''),note:(r.yours?'YOUR meaning for statement '+r.yours+', not read from the document. ':'')+'Check: '+r.text+(r.conditions.some(c=>c.assumed)?' (RSI length 14 assumed)':'')+(r.conditions.some(c=>c.turned)?' (turned round from a “never” sentence)':'')+(r.unchecked.length?'. NOT checked: '+r.unchecked.join('; '):''),quote:r.quote});
    for(const x of s.cannot)if(!x.given)rows.push({head:'Cannot check · statement '+x.n,note:'This '+x.why+'.'+(x.why===ADDRESSED?'':' If it is a rule, say “statement '+x.n+' means …” in your own words.'),quote:x.quote});
    for(const x of s.manage)rows.push({head:'Trade management (yours to follow, not checked)',note:'',quote:x.quote});
    const actions=[];
    if(s.asks.length){const a=s.asks[0];for(const c of a.choices)actions.push({label:FRAME_NAME(c),command:c});if(a.rule&&!a.id.startsWith('conflict'))actions.push({label:'Drop rule '+a.rule,command:'drop rule '+a.rule});}
    else if(s.rules.length&&!draft.approved)actions.push({label:'Approve these rules',command:'approve the rules'});
    if(draft.approved)actions.push({label:'Check conditions',command:'check my strategy'},{label:'Draw on the chart',command:'apply my strategy'},{label:'Forget strategy',command:'forget my strategy'});
    else actions.push({label:'Cancel',command:'cancel the strategy'});
    return {rows,actions};
  }
  function summary(draft){
    const s=draft.study,n=s.rules.length,left=s.cannot.filter(x=>!x.given).length;
    let t=n?n+' rule'+(n===1?'':'s')+' I can check'+(left?', '+left+' statement'+(left===1?'':'s')+' I cannot':'')+(s.manage.length?', '+s.manage.length+' about trade management':'')+'. Each is shown below with its quote.'
      :'I found no rule in it that I can check on candles.'+(left?' What I could not use is quoted below.':'');
    if(left)t+=' For a skipped one you can say “statement '+s.cannot.find(x=>!x.given).n+' means …” in your own words.';
    if(s.unread.length)t+=' It names '+s.unread.join(', ')+', which I can’t read.';
    if(s.ignored)t+=' '+s.ignored+' line'+(s.ignored===1?' that only names':'s that only name')+' a title, market or timeframe.';
    if(s.truncated)t+=' The document is longer than I read.';if(s.extra)t+=' '+s.extra+' more rules are past my limit of '+MAX_RULES+'.';
    if(s.asks.length)t+='\n'+s.asks[0].text+(s.asks.length>1?' ('+s.asks.length+' questions in all.)':'');
    else if(n&&!draft.approved)t+='\nNothing is used yet. Say “approve the rules”, or “drop rule '+s.rules.at(-1).id+'” first.';
    return t;
  }
  const show=draft=>out(true,summary(draft),card(draft));
  async function open(env,api,file){
    const s=state(env);let text;
    try{text=await read(api,file.id);}catch{return out(false,'I couldn’t read that document’s text. Nothing was changed.');}
    if(!text)return out(false,'That document has no searchable text yet. In the Library, extract its PDF text or add searchable notes, then ask again.');
    s.draft={fileId:file.id,hash:fingerprint(text),answers:{},drop:[],means:{},approved:false};s.draft.study=study(text);s.text=text;s.near=true;s.at=env.now();s.files=null;
    return show(s.draft);
  }
  async function pick(env,api,words){
    let j;try{j=await api({action:'companionList'});}catch{return out(false,'The Library could not be read just now.');}
    const files=(Array.isArray(j?.files)?j.files:[]).filter(f=>f&&typeof f.id==='string'&&typeof f.name==='string');
    if(!files.length)return out(false,'Your Library is empty. Upload the strategy document there first, then ask again.');
    const terms=words.toLowerCase().match(/[a-z0-9]+/g)?.filter(w=>!/^(?:my|the|this|a|strategy|rules?|playbook|document|doc|file|pdf|notes|library|from|in|of|uploaded)$/.test(w))||[];
    let hit=terms.length?files.filter(f=>terms.every(t=>f.name.toLowerCase().includes(t))):files.filter(f=>f.indexed);
    if(!terms.length&&hit.length>1){const named=hit.filter(f=>/strateg|rules|playbook|system|setup/i.test(f.name));if(named.length===1)hit=named;}
    if(hit.length===1)return open(env,api,hit[0]);
    const s=state(env),L=(hit.length?hit:files).slice(0,8);s.files=L;s.near=true;s.at=env.now();
    return out(true,(hit.length?'More than one document fits.':'No document name fits that.')+' Which one should I read? Say “strategy file 1” or press its name.',{rows:[],actions:L.map((f,i)=>({label:(i+1)+'. '+f.name.slice(0,60),command:'strategy file '+(i+1)}))});
  }
  /* The approved rules, read again from the document each time: a changed or deleted document loses its approval. */
  async function current(env,api){
    const x=saved(env);if(!x)return null;let text;
    try{text=await read(api,x.fileId);}catch{return {gone:'I couldn’t read the strategy’s document, so I used nothing. If you deleted it, say “forget my strategy”.'};}
    if(fingerprint(text)!==x.hash){save(env,null);return {gone:'The document changed since you approved its rules, so that approval is gone. Say “read my strategy” to review it again.'};}
    return {study:study(text,x),x};
  }
  const READ=/^(?:please )?(?:(?:can|could) you )?(?:read|learn|study|load|extract|review|understand)(?: and learn)? (?:(?:my|the|this) )?(?:(.{0,60}?) )?(?:trading )?(?:strategy|playbook|rules)(?: (?:document|doc|file|pdf))?(?: (?:from|in) (?:my |the )?(.{1,60}?))?(?: please)?[.!?]*$/;
  const APPLY=/^(?:please )?(?:(?:can|could) you )?(?:apply|draw|put|show) (?:my|the|this) (?:approved )?strategy(?: (?:rules )?(?:on|to) (?:the |my |this )?chart)?(?: please)?[.!?]*$/;
  const CHECK=/^(?:please )?(?:(?:check|test) (?:my|the|this) strategy(?: now)?|(?:which|what) (?:of my )?(?:strategy )?(?:conditions|rules) (?:are|is) met(?: now| right now)?|is my strategy (?:met|on|valid)(?: now| right now)?|does (?:this|the) chart match my strategy|strategy check)[.!?]*$/;
  function turn(text,env,api){
    if(typeof text!=='string'||typeof api!=='function'||!env?.load)return null;
    const raw=text.trim(),q=raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' '),s=state(env),t=env.now();
    if(!raw||raw.length>200)return null;
    const run=f=>({run:async()=>{try{return await f();}catch{return out(false,'That did not work. Nothing was changed.');}}});
    const live=s.near&&t-s.at<HOUR*1.5,touch=()=>{s.near=true;s.at=env.now();};
    let m;
    if((m=READ.exec(q))&&(/strategy|playbook/.test(q)||/(?:from|in) /.test(q))&&!/\b(?:coach|journal|backtest|tester|pine|astraea|desk|council|live)\b/.test(q))return run(()=>pick(env,api,(m[1]||'')+' '+(m[2]||'')));
    if(live&&s.files&&(m=/^strategy file (\d)$/.exec(q))&&s.files[m[1]-1])return run(()=>open(env,api,s.files[m[1]-1]));
    if(/^forget (?:my |the )?strategy[.!]*$/.test(q)&&(saved(env)||s.draft))return run(()=>{save(env,null);s.draft=null;s.text=null;return out(true,'Forgotten. The document stays in your Library; drawings already on the chart stay.');});
    const d=live&&s.draft;
    if(d){
      const redo=()=>{d.study=study(s.text,d);touch();return show(d);};
      if(/^(?:cancel|discard|drop|forget)(?: (?:the|these|my))?(?: (?:strategy|rules))?[.!]*$/.test(q)&&!d.approved)return run(()=>{s.draft=null;s.text=null;return out(true,'Dropped. Nothing was saved.');});
      const unapprove=()=>{if(d.approved){d.approved=false;save(env,null);}};
      if((m=/^(?:drop|remove|skip|delete) rule (\d{1,3})[.!]*$/.exec(q)))return run(()=>{const id=+m[1],r=d.study.rules.find(r=>r.id===id);if(!r)return out(false,'There is no rule '+id+' in this list.');
        if(r.yours){delete d.means[r.yours];for(const k of Object.keys(d.answers))if(k.split('-').includes(String(id)))delete d.answers[k];}else d.drop.push(id);unapprove();return redo();});
      if((m=/^(?:for )?(?:statement|sentence) #?(\d{1,3})(?: means| should be|:| =)\s*(.+)$/i.exec(raw)))return run(()=>{const n=+m[1],words=m[2].trim(),x=d.study.cannot.find(x=>x.n===n);
        if(!x)return out(false,'There is no skipped statement '+n+' in this list.');if(x.why===ADDRESSED)return out(false,'That one is addressed to an assistant, so I give it no meaning.');
        const r=meaning(words);if(r.why)return out(false,'I can’t check that: it '+r.why+'. Nothing changed. Use plain conditions, for example “statement '+n+' means close above the 20 EMA”.',card(d));
        for(const k of Object.keys(d.answers))if(k.split('-').includes(String(100+n)))delete d.answers[k];
        d.means[n]=words;unapprove();return redo();});
      const a=d.study.asks[0];
      if(a){
        let v=q.replace(/[.!]+$/,'').replace(/^(?:(?:use|it's|its|an?|the) )+/,'');
        if(a.id==='frame')v=takeFrames(' '+v+' ').frames[0]||v;
        else if(a.id==='market')v=/^(?:this )?chart$/.test(v)?'chart':MARKETS.find(x=>x[1].test(v))?.[0]||v;
        else if(a.id.startsWith('side-'))v=/^(?:buys?|longs?)$/.test(v)?'long':/^(?:sells?|shorts?)$/.test(v)?'short':v;
        else if(a.id.startsWith('conflict'))v=v.replace(/^(?:keep )?(?:rule )?/,'');
        const fits=a.id.startsWith('ma-length')||a.id.startsWith('ma-range')||a.id.startsWith('rsi-')?/^\d{1,4}$/.test(v):a.id==='frame'?!!SEC[v]:a.choices.includes(v);
        if(fits)return run(()=>{d.answers[a.id]=v;const was=d.study.asks.length;d.study=study(s.text,d);touch();
          if(d.study.asks.length>=was&&d.study.asks[0].id===a.id){delete d.answers[a.id];return out(false,'That answer does not fit. '+a.text,card(d));}return show(d);});
      }
      if(/^approve (?:the |these |my )?(?:strategy )?rules[.!]*$/.test(q)||!d.approved&&/^(?:approve|yes,? approve)[.!]*$/.test(q))return run(()=>{
        if(d.study.asks.length)return out(false,'Not approved: a question is open. '+d.study.asks[0].text,card(d));
        if(!d.study.rules.length)return out(false,'There is no checkable rule to approve.');
        save(env,{fileId:d.fileId,hash:d.hash,answers:{...d.answers},drop:[...d.drop],means:{...d.means},at:env.now()});d.approved=true;touch();
        return out(true,'Approved: '+d.study.rules.length+' rule'+(d.study.rules.length===1?'':'s')+'. Say “check my strategy” to see which conditions are met, or “apply my strategy” to preview it on the chart. '+NOT_EDGE,card(d));});
    }
    const have=saved(env);
    if(/^(?:show |list |what are )?(?:my |the )?strategy(?: rules)?[.!?]*$/.test(q)&&have)return run(async()=>{const c=await current(env,api);if(c.gone)return out(false,c.gone);const view={study:c.study,approved:true};return out(true,'Your approved rules. '+summary(view),card(view));});
    if(CHECK.test(q)&&(have||d))return run(async()=>{
      if(!have)return out(false,'Those rules are not approved yet. Say “approve the rules” first.');
      const c=await current(env,api);if(c.gone)return out(false,c.gone);
      const st=env.chartState?.();if(st&&env.drawingChart?.(st)?.replay?.())return out(false,'A replay is running. Close it: strategy checks read the live closed candles.');
      return out(true,report(await check(c.study,env,st||{})));});
    if(APPLY.test(q)&&(have||d))return run(async()=>{
      if(!have)return out(false,'Those rules are not approved yet. Say “approve the rules” first.');
      const c=await current(env,api);if(c.gone)return out(false,c.gone);
      const st=env.chartState?.(),P=planner();if(!st||!P?.propose)return out(false,'Open the chart page, then say “apply my strategy”.');
      const {spec,skipped}=chartSpec(c.study,st);if(!spec.items.length)return out(false,'These rules have nothing to draw; I can still check them.');
      s.near=false;const r=await P.propose(env,spec,['From your approved strategy rules.'].concat(skipped.length?['Not drawn: '+skipped.join('; ')+'.']:[]));return out(r.ok,r.text);});
    return null;
  }
  // another feature took the conversation: a bare "approve" or a number is no longer about the strategy
  const release=env=>{const s=STATE.get(env);if(s)s.near=false;};
  /* The card as page elements. Every word of the document goes in as text, never as HTML, and never into a span the chat reads back. */
  function render(view,doc,act){
    const box=doc.createElement('div');box.className='ac-strategy';box.setAttribute('role','group');box.setAttribute('aria-label','Strategy rules from your document');
    box.style.cssText='max-height:40vh;overflow:auto;overflow-wrap:anywhere;margin-top:6px';
    const add=(tag,text,to=box)=>{const e=doc.createElement(tag);e.textContent=text;to.append(e);return e;};
    for(const r of view.rows){add('strong',r.head);if(r.note)add('p',r.note);add('blockquote',r.quote);}
    if(view.actions.length){const bar=add('div','');bar.className='ac-next';for(const a of view.actions){const b=add('button',a.label,bar);b.type='button';b.onclick=()=>act(a.command);}}
    return box;
  }
  const api={sentences,study,check,report,chartSpec,label,turn,release,render};
  root.AureumSaturnStrategy=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
