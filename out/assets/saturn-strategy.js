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
        conditions.push({at:m.index,x});s=s.slice(0,m.index)+' §'+(conditions.length-1)+' '+s.slice(m.index+m[0].length);s=s.replace(/ +/g,' ');hit=true;break;}
      if(!hit){let m;
        // "above the 50 ema and the 200 sma", "rsi above 50 and below 70": the second part borrows the first one's subject
        if((m=re('§(\\d) and (?:also )?(?:'+OP+' )?(?:the )?'+MA+'(?![a-z0-9])').exec(s))&&conditions[m[1]].x.kind==='price_ma'){const p=conditions[m[1]].x;conditions.push({x:{kind:'price_ma',a:maOf(m[3]),op:m[2]?opOf(m[2]):p.op}});hit=true;}
        else if((m=re('§(\\d) and (?:is )?'+OP+' (\\d{1,2})\\b').exec(s))&&/^rsi/.test(conditions[m[1]].x.kind)){const p=conditions[m[1]].x;conditions.push({x:{kind:'rsi',n:p.n,op:opOf(m[2]),v:+m[3],assumed:p.assumed}});hit=true;}
        if(hit)s=(s.slice(0,m.index)+' §'+m[1]+' §'+(conditions.length-1)+' '+s.slice(m.index+m[0].length)).replace(/ +/g,' ');}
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
  // A calculation belongs to one closed sample in one check. Do not carry values
  // into the next check, even when the last candle timestamp is unchanged.
  function reuse(map,key,compute){
    if(!map.has(key))map.set(key,compute());
    return map.get(key);
  }
  function test(c,B,ctx){
    const P=planner(),last=B.at(-1),prev=B.at(-2),fmt=fmtOf(last?.close||0),no=why=>({met:null,why});
    const shared=(key,fn)=>reuse(ctx.series,key,fn);
    const avg=a=>shared('ma:'+a.type+':'+a.n,()=>P.average(B,a.type,a.n));
    const rsi=n=>shared('rsi:'+n,()=>P.wilder(B,n));
    const beforeLast=()=>shared('prior',()=>B.slice(0,-1));
    const beyond=(v,level,op)=>op==='above'?v>level:v<level;
    if(c.kind==='time'){const [z,a,b]=ZONE[c.name],h=reuse(ctx.clock,'hour:'+z,()=>hourIn(ctx.now,z)),day=new Date(ctx.now).getUTCDay(),inside=h>=a&&h<b&&day>0&&day<6;return {met:c.not?!inside:inside,why:sess[c.name]+' local hour '+h};}
    if(c.kind==='window'){const d=reuse(ctx.clock,'time:'+c.zone,()=>new Intl.DateTimeFormat('en-GB',{timeZone:{utc:'UTC',london:'Europe/London',ny:'America/New_York'}[c.zone],hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(ctx.now)));
      const [h,m]=d.split(':').map(Number),t=h*60+m,inside=c.from<c.to?t>=c.from&&t<c.to:t>=c.from||t<c.to;return {met:c.not?!inside:inside,why:ZONE_NAME[c.zone]+' time now '+d};}
    if(c.kind==='weekday'){const d=new Date(ctx.now).getUTCDay(),hit=c.days.includes(d);return {met:c.not?!hit:hit,why:'today is '+WEEK[d]};}
    const need=requiredBars(c);
    if(B.length<need){
      const reason='need '+need+' closed candles, have '+B.length+(ctx.gap?' after '+ctx.gap:'');
      return {...no(reason),warmupShortfall:need-B.length};
    }
    // A cross needs evidence on both sides of the transition, including a prior tie.
    function observed(a,b,cross=false,p,q){
      if(!['above','below'].includes(c.op)||![a,b,a-b].every(Number.isFinite))return {};
      return {measurement:{a,b,op:c.op,unit:c.kind.startsWith('rsi')?'RSI points':c.kind==='macd'?'MACD units':'price units',
        ...(cross?{cross:true,p,q}:{})}};
    }
    function compare(cross,a,b,p,q,describe){
      if(![a,b,...(cross?[p,q]:[])].every(Number.isFinite))return no('indicator values unavailable');
      const met=beyond(a,b,c.op)&&(!cross||!beyond(p,q,c.op));
      return {met,...observed(a,b,cross,p,q),why:(cross?'previous '+describe(p,q)+', now ':'')+describe(a,b)};
    }
    if(c.kind==='price_ma'||c.kind==='price_cross'){
      const v=avg(c.a);
      return compare(c.kind==='price_cross',last.close,v.at(-1),prev?.close,v.at(-2),(a,b)=>'close '+fmt(a)+', '+maName(c.a)+' '+fmt(b));}
    if(c.kind==='ma_ma'||c.kind==='ma_cross'){
      const x=avg(c.a),y=avg(c.b);
      return compare(c.kind==='ma_cross',x.at(-1),y.at(-1),x.at(-2),y.at(-2),(a,b)=>maName(c.a)+' '+fmt(a)+', '+maName(c.b)+' '+fmt(b));}
    if(c.kind==='rsi'||c.kind==='rsi_cross'){
      const v=rsi(c.n);
      return compare(c.kind==='rsi_cross',v.at(-1),c.v,v.at(-2),c.v,a=>'RSI '+a.toFixed(1));}
    if(c.kind==='level'||c.kind==='session_level'){
      // the planner's own day, week and session reading, on candles up to the one being tested
      const it=c.kind==='level'?{kind:c.period}:{kind:'session',name:c.name};
      const r=shared('level:'+it.kind+':'+(it.name||''),()=>P.solve(it,c.kind==='level'?B:beforeLast(),{market:ctx.market,sec:ctx.sec,ref:last.time,fmt,dayOf:null}));
      if(r.blocked)return no(r.blocked);
      const L=r.levels.find(x=>new RegExp(c.side+'$').test(x.name));if(!L)return no('that level could not be read');
      const met=c.how==='sweep'?(c.side==='high'?last.high>L.price&&last.close<L.price:last.low<L.price&&last.close>L.price):beyond(last.close,L.price,c.op);
      return {met,...(c.how==='sweep'?{}:observed(last.close,L.price)),why:'level '+fmt(L.price)+', candle '+fmt(last.low)+' to '+fmt(last.high)+', close '+fmt(last.close)};}
    if(c.kind==='colour')return {met:c.dir==='bullish'?last.close>last.open:last.close<last.open,why:'open '+fmt(last.open)+', close '+fmt(last.close)};
    if(c.kind==='prev')return {met:beyond(last.close,prev[c.field],c.op),...observed(last.close,prev[c.field]),why:'close '+fmt(last.close)+', previous '+c.field+' '+fmt(prev[c.field])};
    if(c.kind==='breakout'){const before=B.slice(-c.n-1,-1),v=c.side==='high'?Math.max(...before.map(b=>b.high)):Math.min(...before.map(b=>b.low));
      return {met:beyond(last.close,v,c.op),...observed(last.close,v),why:'close '+fmt(last.close)+', '+c.side+' '+fmt(v)};}
    if(c.kind==='bar_shape')return {met:c.shape==='inside'?last.high<prev.high&&last.low>prev.low:last.high>prev.high&&last.low<prev.low,why:'previous range '+fmt(prev.low)+' to '+fmt(prev.high)+', current range '+fmt(last.low)+' to '+fmt(last.high)};
    if(c.kind==='slope'){const v=avg(c.a),a=v.at(-1),p=v.at(-1-c.n);if(a==null||p==null)return no('more closed candles are needed');return {met:beyond(a,p,c.op),why:'now '+fmt(a)+', '+c.n+' before '+fmt(p)};}
    if(c.kind==='rsi_between'){
      const a=rsi(c.n).at(-1);
      if(!Number.isFinite(a))return no('RSI reading unavailable');
      return {met:a>=c.lo&&a<=c.hi,interval:{a,lo:c.lo,hi:c.hi},why:'RSI '+a.toFixed(1)};
    }
    if(c.kind==='macd'){
      const line=shared('macd',()=>{
        const f=avg({type:'ema',n:12}),w=avg({type:'ema',n:26});
        return B.map((b,i)=>f[i]==null||w[i]==null?null:f[i]-w[i]).filter(v=>v!=null);
      });
      const sig=['hist','signal'].includes(c.part)?shared('macd:signal',()=>P.average(line.map(close=>({close})),'ema',9)):null;
      const other=i=>c.part==='signal'?sig.at(i):0,val=i=>c.part==='hist'?line.at(i)-sig.at(i):line.at(i);
      return compare(c.cross,val(-1),other(-1),val(-2),other(-2),(a,b)=>
        'MACD '+(c.part==='hist'?'histogram ':'line ')+a.toFixed(4)+(c.part==='signal'?', signal '+b.toFixed(4):''));}
    if(c.kind==='zone'){
      // the zone must exist before the candle that touches it
      const Z=shared('zones:'+c.side,()=>P.zones(beforeLast(),c.side,500)),z=Z.find(z=>last.low<=z.high&&last.high>=z.low&&(c.side==='demand'?last.close>=z.low:last.close<=z.high));
      return {met:!!z,why:z?'zone '+fmt(z.low)+' to '+fmt(z.high):Z.length?'no unbroken '+c.side+' zone is touched':'no unbroken '+c.side+' zone found'};}
    if(c.kind==='sr'){
      // turning points of the candles before, so a support the candle pierced is still the one it was at
      const A=shared('atr',()=>P.trueRange(B).at(-1));
      const L=shared('levels',()=>P.levels(beforeLast()))[c.side]||[],x=L.find(x=>last.low<=x.price+0.25*A&&last.high>=x.price-0.25*A);
      return {met:!!x,why:x?c.side+' '+fmt(x.price):'none within reach'};}
    if(c.kind==='fib'){const S=shared('swings',()=>P.swings(B)),a=S.at(-2),b=S.at(-1);if(!a||!b||a.time===b.time)return no('no clear swing');
      const p=b.price-(b.price-a.price)*c.level/100;return {met:last.low<=p&&last.high>=p,why:c.level+'% is '+fmt(p)};}
    if(c.kind==='engulfing'){const up=c.dir==='bullish',opp=up?prev.close<prev.open:prev.close>prev.open,own=up?last.close>last.open:last.close<last.open;
      const covers=up?last.open<=prev.close&&last.close>=prev.open:last.open>=prev.close&&last.close<=prev.open;return {met:opp&&own&&covers,why:'previous open '+fmt(prev.open)+', close '+fmt(prev.close)+', current open '+fmt(last.open)+', close '+fmt(last.close)};}
    return no('I can’t check that yet');
  }
  async function readClosed(env,market,f,now,current){
    const missing=why=>({bars:[],why});
    if(!Object.hasOwn(SEC,f))return missing('a supported chart timeframe is needed');
    const read=env.strategyCandles??env.candles;
    if(typeof read!=='function')return missing('no candle feed connected');
    let data;
    try{data=await read.call(env,market,f,1200);}catch{return missing('candle request failed');}
    if(!current())return missing('candle request retired');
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
  async function check(s,env,chart={},active=()=>true,request=null){
    const market=s.market||chart.market,now=env.now();if(!market)return {error:'Open a chart, or name the market in the document.'};
    if(s.asks.length)return {error:'Answer the open questions first.'};
    const cache=new Map(),rows=[],clockValues=new Map(),samples=new WeakMap();
    const rules=s.rules.map(r=>{
      const f=r.frame||s.frame||chart.frame;
      const needsBars=r.conditions.some(c=>!CLOCKS.includes(c.kind));
      if(needsBars)cache.set(f,null);
      return {r,f,needsBars};
    });
    // Share a queue of unique timeframes, then evaluate in document order.
    const pending=cache.keys(),started=new Set();
    let interrupted=false,expired=false,timer,stop;
    // One time budget across all workers. A stuck feed must not hold completed
    // readings or clock-only conditions hostage. Late responses are discarded.
    const timeout={bars:[],why:'candle request timed out'};
    const deadline=cache.size&&new Promise(resolve=>{
      stop=reason=>{
        interrupted=true;
        if(request){
          request.stopped=reason==='user';
          if(request.stopped)request.stopInfo={stage:'candles',
            returned:[...started].filter(f=>cache.get(f)!=null),
            pending:[...started].filter(f=>cache.get(f)==null),
            queued:[...cache.keys()].filter(f=>!started.has(f))};
        }
        resolve({bars:[],why:'check interrupted'});
      };
      registerRead(env,stop);
      timer=setTimeout(()=>{expired=true;resolve(timeout);},8000);
    });
    async function load(){
      for(const f of pending){
        if(interrupted||!active()){interrupted=true;return;}
        if(expired){cache.set(f,{bars:[],why:'time ran out before this timeframe could be requested'});continue;}
        started.add(f);
        try{cache.set(f,await Promise.race([readClosed(env,market,f,now,()=>!interrupted&&!expired&&active()),deadline]));}
        catch{cache.set(f,{bars:[],why:'candle data unavailable'});}
      }
    }
    if(cache.size){
      try{await Promise.all(Array.from({length:Math.min(3,cache.size)},load));}
      finally{clearTimeout(timer);endRead(env,stop);}
    }
    if(interrupted||!active())return {error:'The strategy check was interrupted.'};
    for(const {r,f,needsBars} of rules){
      const parts=[];
      const {bars:B=[],why,stale=false,gap}=needsBars?cache.get(f):{};
      const context={now,market,sec:SEC[f],gap,clock:clockValues,series:reuse(samples,B,()=>new Map())};
      for(const c of r.conditions){
        const clock=CLOCKS.includes(c.kind);
        let x;
        try{
          x=!clock&&why?{met:null,why}:test(c,B,context);
        }catch{x={met:null,why:'condition could not be calculated'};}
        parts.push({label:label(c),...x});
      }
      const status=ruleStatus(parts,r.unchecked);
      rows.push({id:r.id,side:r.side,section:r.section,frame:f||null,status,parts,unchecked:r.unchecked,at:B.at(-1)?.time??null,stale});
    }
    return {market,rows,cannot:s.cannot.filter(x=>!x.given).length};
  }
  const NOT_EDGE='A match only means these written conditions hold on closed candles. It is not a tested edge, and I place no orders.';
  const ruleStatus=(parts,unchecked)=>parts.some(p=>p.met===false)?'not met':parts.some(p=>p.met==null)?'unknown':unchecked.length?'partly met':'met';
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
    if(r.rows.some(row=>row.parts.some(p=>p.met==null)))L.push('Ask “which timeframes need more data?” for details, or say “check again” to retry.');
    if(r.rows.some(row=>row.status!=='met'))L.push('Ask “what should I recheck first?” for a condition-by-condition review.');
    if(r.rows.some(row=>row.stale||row.unchecked.length||row.parts.some(p=>p.met==null)))L.push('Ask “how many rules could still pass?” to separate open questions from known failures.');
    if(r.rows.length>1)L.push('Try “what if rule '+r.rows[0].id+' passed?” to explore the checklist without changing it.');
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
  // Only stop read operations. Once a preview is handed to the chart
  // planner, the planner owns interruption and any cleanup.
  const waiting=new WeakMap();
  function stopRead(env,reason){
    const stop=waiting.get(env);
    if(!stop)return false;
    waiting.delete(env);
    stop(reason);
    return true;
  }
  function registerRead(env,stop){
    stopRead(env,'superseded');
    waiting.set(env,stop);
  }
  function endRead(env,stop){if(waiting.get(env)===stop)waiting.delete(env);}
  const interrupt=env=>stopRead(env,'user');
  async function libraryRead(env,request,api,query){
    if(!request.chart){
      request.chart=chartKey(env.chartState?.());
      request.approval=JSON.stringify(saved(env));
    }
    let stop;
    const cancel=new Promise((_,reject)=>{
      stop=reason=>{
        request.stopped=reason==='user';
        if(request.stopped)request.stopInfo={stage:query.action==='companionList'?'search':'document'};
        reject(Error('Strategy read interrupted'));
      };
    });
    registerRead(env,stop);
    try{
      const response=await Promise.race([api(query),cancel]);
      if(request.stopped||waiting.get(env)!==stop)throw Error('Strategy read retired');
      return response;
    }finally{endRead(env,stop);}
  }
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
    if(n&&s.rules.some(r=>r.conditions.length>1||n>1))t+='\nSay “check rule compatibility” to find conditions that cannot pass together.';
    if(s.asks.length)t+='\n'+s.asks[0].text+(s.asks.length>1?' ('+s.asks.length+' questions in all.)':'');
    else if(n&&!draft.approved)t+='\nNothing is used yet. Say “approve the rules”, or “drop rule '+s.rules.at(-1).id+'” first.';
    return t;
  }
  const show=draft=>out(true,summary(draft),card(draft));
  const retired=()=>out(false,'That request is no longer active. Ask again.');
  async function open(env,api,file){
    const s=state(env),request=s.request;let text;
    try{text=await read(api,file.id);}catch{return out(false,'I couldn’t read that document’s text. Nothing was changed.');}
    if(request!==s.request)return retired();
    if(!text)return out(false,'That document has no searchable text yet. In the Library, extract its PDF text or add searchable notes, then ask again.');
    s.draft={fileId:file.id,hash:fingerprint(text),answers:{},drop:[],means:{},approved:false};s.draft.study=study(text);s.text=text;s.near=true;s.at=env.now();s.files=null;
    return show(s.draft);
  }
  async function pick(env,api,words){
    const session=state(env),request=session.request;
    session.files=session.draft=session.text=null;
    let j;try{j=await api({action:'companionList'});}catch{return out(false,'The Library could not be read just now.');}
    if(request!==session.request)return retired();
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
    const session=state(env),request=session.request,x=saved(env);if(!x)return {gone:'No approved strategy.'};let text;
    try{text=await read(api,x.fileId);}catch{return {gone:'I couldn’t read the strategy’s document, so I used nothing. If you deleted it, say “forget my strategy”.'};}
    if(request!==session.request||JSON.stringify(saved(env))!==JSON.stringify(x))return {gone:'The approved strategy changed. Check it again.'};
    if(fingerprint(text)!==x.hash){save(env,null);return {gone:'The document changed since you approved its rules, so that approval is gone. Say “read my strategy” to review it again.'};}
    // Always validate the current private document, but a question about an
    // existing numerical result need not parse its rules a second time.
    let parsed;
    let locate;
    return {get study(){return parsed??=study(text,x);},x,lineOf:r=>(locate??=sourceLocator(text))(r)};
  }
  const READ=/^(?:please )?(?:(?:can|could) you )?(?:read|learn|study|load|extract|review|understand)(?: and learn)? (?:(?:my|the|this) )?(?:(.{0,60}?) )?(?:trading )?(?:strategy|playbook|rules)(?: (?:document|doc|file|pdf))?(?: (?:from|in) (?:my |the )?(.{1,60}?))?(?: please)?[.!?]*$/;
  const APPLY=/^(?:please )?(?:(?:can|could) you )?(?:apply|draw|put|show) (?:my|the|this) (?:approved )?strategy(?: (?:rules )?(?:on|to) (?:the |my |this )?chart)?(?: please)?[.!?]*$/;
  const CHECK=/^(?:please )?(?:(?:check|test) (?:my|the|this) strategy(?: now)?|(?:which|what) (?:of my )?(?:strategy )?(?:conditions|rules) (?:are|is) met(?: now| right now)?|is my strategy (?:met|on|valid)(?: now| right now)?|does (?:this|the) chart match my strategy|strategy check)[.!?]*$/;
  function chartKey(st){
    return JSON.stringify([st?.market,st?.frame,st?.activeChart,st?.ready!==false]);
  }
  function explainCheck(result,id){
    const rows=result.rows.filter(row=>id?row.id===id:row.status!=='met');
    if(id&&!rows.length)return out(false,'No rule '+id+' in that check. Use a rule number from the report.');
    const lines=['Last check on '+result.market.toUpperCase()+'.'];
    for(const row of rows){
      const parts=row.parts.filter(p=>id||p.met!==true).map(explainPart);
      if(row.unchecked.length)parts.push('Some wording still needs manual review');
      lines.push('Rule '+row.id+' '+row.status.toUpperCase()+(row.frame?' on '+FRAME_NAME(row.frame):'')+
        (row.at?', candle of '+stamp(row.at):'')+'. '+parts.join('; '));
    }
    if(!rows.length)lines.push('All checkable conditions were met.');
    if(!id&&result.cannot)lines.push(result.cannot+' document statement(s) could not be checked.');
    lines.push('Say “check again” for a fresh reading.');
    return out(true,lines.join('\n'));
  }
  const ruleNumbers='one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
  // Compare operands at their recorded precision. Never infer a numerical
  // threshold from a rounded explanation or rank unlike units together.
  function ruleDistance(last,now,id,delta){
    const row=last.result.rows.find(r=>r.id===id);
    if(!row)return out(false,'Choose a rule from the last report.');
    const prior=last.previous,old=prior?.result.rows.find(r=>r.id===id&&r.frame===row.frame);
    if(delta&&(!old||now<prior.at||now-prior.at>=300000||old.parts.length!==row.parts.length||
       old.parts.some((p,i)=>p.label!==row.parts[i].label)))
      return out(false,'I need two recent matching checks. Say “check again”.');
    if(delta&&old.at!=null&&row.at!=null&&row.at<old.at)return out(false,'The candles moved backwards. Run a new check first.');
    const lines=['Rule '+id+' on '+last.result.market.toUpperCase()+(row.frame?' · '+FRAME_NAME(row.frame):'')+
      (row.at!=null?' · '+stamp(row.at):'')+' · '+row.status.toUpperCase()+'.'];
    if(row.stale||delta&&old.stale)lines.push('An old candle was flagged. These are recorded readings only.');
    if(delta&&row.at!=null&&row.at===old.at)lines.push('Same candle time. A revised reading does not establish a new candle.');
    const fmt=v=>String(Number(v.toPrecision(9)));
    const describe=m=>{
      const d=m.a-m.b;
      return d===0?'exactly at the boundary':fmt(Math.abs(d))+' '+m.unit+' '+(d>0?'above':'below')+' the boundary';
    };
    for(const [i,p] of row.parts.entries()){
      const m=p.measurement,before=delta&&old.parts[i].measurement;
      if(!m){lines.push(explainPart(p)+'. No numeric gap established.');continue;}
      lines.push(p.label+' — '+m.a+' against '+m.b+', '+describe(m)+'.');
      if(m.cross){
        const started=m.op==='above'?m.p<=m.q:m.p>=m.q;
        lines.push('Previous values '+m.p+' against '+m.q+'. '+(!started?'Already on the requested side before this candle.':
          p.met?'The transition crossed the boundary.':'The close needed to finish strictly '+m.op+' the boundary.')+' Distance alone cannot confirm a crossing.');
      }else if(!p.met)lines.push('The recorded condition requires strictly '+m.op+' '+m.b+'. Equality does not count.');
      if(!delta)continue;
      if(!before||before.unit!==m.unit||before.op!==m.op){lines.push('No comparable earlier measurement.');continue;}
      const change=Math.abs(m.a-m.b)-Math.abs(before.a-before.b);
      lines.push('Previously '+describe(before)+'. '+(change===0?'Absolute distance unchanged.':
        'Absolute distance '+(change<0?'narrowed':'widened')+' by '+fmt(Math.abs(change))+' '+m.unit+'.'));
      if(before.b!==m.b)lines.push('The boundary itself moved from '+before.b+' to '+m.b+'.');
      if(before.a!==m.a)lines.push('The measured value moved from '+before.a+' to '+m.a+'.');
    }
    if(row.unchecked.length)lines.push('Some wording still needs manual review.');
    return out(true,lines.join('\n'));
  }
  function comparisonScope(q){
    const text=q.replace(/[?.!]+$/,'').replace(/ since (?:the )?(?:last|previous) check$/,'');
    const brief=/^(?:(?:briefly |in short,? )?what (?:has )?changed since (?:last time|my last strategy check)|(?:briefly |in short,? )what (?:has )?changed|(?:summari[sz]e|recap) (?:the |my )?(?:last two strategy checks|strategy changes|changes between checks)|(?:show|give) (?:me )?(?:the )?strategy change summary)(?: on (.+))?$/.exec(text);
    const evidence=/^which (?:strategy )?rules (used a new candle|changed on the same candle|changed evidence only|lost data|regained data|became stale|are fresh again|changed conditions)(?: on (.+))?$/.exec(text);
    if(brief||evidence){
      const target=brief?brief[1]:evidence[2],scope={brief:!!brief,group:evidence?.[1]};
      if(!target)return scope;
      const parsed=takeFrames(target);
      if(parsed.frames.length!==1||parsed.s.trim()||/[^\w -]/.test(target))return null;
      return {...scope,frame:parsed.frames[0]};
    }
    const focus=/^(?:what (?:has )?changed (?:for|in|on)|compare (?:the )?(?:last )?two checks (?:for|on)|compare|show (?:me )?(?:the )?changes (?:to|for|in)) (?:strategy )?rule (?:number |#)?([1-9]\d{0,2}|[a-z]+)(?: on (.+))?$/.exec(text);
    const did=/^(?:did|has|why did) (?:strategy )?rule (?:number |#)?([1-9]\d{0,2}|[a-z]+) change(?:d)?$/.exec(text);
    const frame=/^(?:what (?:has )?changed (?:on|for|in)|which (?:strategy )?rules changed on|compare (?:the )?(?:last )?two checks (?:on|for)) (?:the )?(.+?)(?: strategy rules| rules| timeframe)?$/.exec(text);
    const group=/^which (?:strategy )?rules (changed status|became unknown|became checkable|are newly met|stopped being met|stayed the same)(?: on (.+))?$/.exec(text);
    if(!focus&&!did&&!frame&&!group)return null;
    const token=(focus||did)?.[1],id=token&&(+token||ruleNumbers.indexOf(token)+1);
    if(token&&!id)return null;
    const target=focus?focus[2]:did?null:group?group[2]:frame[1];
    if(!target)return {id,group:group?.[1]};
    const parsed=takeFrames(target);
    if(parsed.frames.length!==1||parsed.s.trim()||/[^\w -]/.test(target))return null;
    return {id,frame:parsed.frames[0],group:group?.[1]||(/^which (?:strategy )?rules changed on /.test(text)?'changed evidence':null)};
  }
  function compareChecks(last,now,scope={}){
    const before=last.previous,after=last.result;
    if(!before||now<before.at||now-before.at>=300000)
      return out(false,'I need two recent checks of the same strategy and chart. Say “check again”, then ask “what changed?”');
    const rows=after.rows.filter(r=>(!scope.id||scope.id===r.id)&&(!scope.frame||scope.frame===r.frame));
    if(!rows.length)return out(false,'No matching rule in those checks. Use the rule number and timeframe shown in the report.');
    const changes=[],reported=[],prior=new Map(before.result.rows.map(r=>[r.id,r]));
    const summary={status:[],evidence:[],stable:[],backwards:[],stale:[],unknown:[],newBar:[]};
    for(const row of rows){
      const old=prior.get(row.id);
      if(!old||old.frame!==row.frame||old.parts.length!==row.parts.length||old.parts.some((p,i)=>p.label!==row.parts[i].label))
        return out(false,'The rules no longer line up. Check the strategy again.');
      const name='Rule '+row.id+(row.frame?' on '+FRAME_NAME(row.frame):'');
      if(old.at!=null&&row.at!=null&&row.at<old.at){
        summary.backwards.push(row.id);
        changes.push(name+' — candle history moved backwards. I can’t compare those readings.');
        continue;
      }
      const parts=[],diff=[];
      let lost=false,regained=false,changedCondition=false;
      row.parts.forEach((p,i)=>{
        const a=old.parts[i];
        if(a.met!=null&&p.met==null)lost=true;
        if(a.met==null&&p.met!=null)regained=true;
        if(a.met!==p.met)changedCondition=true;
        // A small movement may disappear in the formatted observation.
        const moved=['a','b','p','q'].some(k=>a.measurement?.[k]!==p.measurement?.[k]);
        if(a.met!==p.met||a.why!==p.why||a.warmupShortfall!==p.warmupShortfall||moved)
          diff.push({i,a,p,rounded:moved&&a.why===p.why});
      });
      const unchanged=!diff.length&&old.status===row.status&&old.stale===row.stale;
      const both=old.at!=null&&row.at!=null,newBar=both&&row.at>old.at;
      if(scope.brief){
        reported.push(row);
        if(old.status!==row.status)summary.status.push(row.id+' ('+old.status+' → '+row.status+')');
        else summary[unchanged?'stable':'evidence'].push(row.id);
        if(newBar)summary.newBar.push(row.id);
        if(row.stale)summary.stale.push(row.id);
        if(row.parts.some(p=>p.met==null))summary.unknown.push(row.id);
        continue;
      }
      const groups={
        'used a new candle':newBar,
        'changed on the same candle':both&&!newBar&&!unchanged,
        'changed evidence only':old.status===row.status&&!unchanged,
        'lost data':lost,
        'regained data':regained,
        'became stale':both&&!old.stale&&row.stale,
        'are fresh again':both&&old.stale&&!row.stale,
        'changed conditions':changedCondition,
        'changed evidence':!unchanged,
        'changed status':old.status!==row.status,
        'became unknown':old.status!=='unknown'&&row.status==='unknown',
        'became checkable':old.status==='unknown'&&row.status!=='unknown'&&row.parts.every(p=>p.met!=null),
        'are newly met':old.status==='not met'&&row.status==='met',
        'stopped being met':old.status==='met'&&row.status==='not met',
        'stayed the same':unchanged
      };
      if(scope.group&&!groups[scope.group])continue;
      reported.push(row);
      if(unchanged&&!scope.id&&!scope.frame&&!scope.group)continue;
      for(const {i,a,p,rounded} of diff){
        if(scope.group==='lost data'&&(a.met==null||p.met!=null)||
           scope.group==='regained data'&&(a.met!=null||p.met==null)||
           scope.group==='changed conditions'&&a.met===p.met)continue;
        parts.push((row.parts.length>1?'Condition '+(i+1)+'. ':'')+'Before: '+explainPart(a)+'. Now: '+explainPart(p)+'.'+
          (rounded?' The underlying values changed within the displayed precision.':''));
      }
      const status=old.status===row.status?'still '+row.status.toUpperCase():old.status.toUpperCase()+' → '+row.status.toUpperCase();
      if(old.at!=null&&row.at!=null)parts.push(old.at===row.at?'Same candle time — '+stamp(row.at)+'.':'Candle time moved from '+stamp(old.at)+' to '+stamp(row.at)+'.');
      if(old.stale||row.stale)parts.push(row.stale?'The latest candle was old.':'The earlier candle was old.');
      if(unchanged)parts.push('The reported evidence was unchanged.');
      if(scope.id&&unchanged)parts.push(...row.parts.map(explainPart));
      changes.push(name+', '+status+'. '+parts.join(' '));
    }
    const lines=['Last two checks on '+after.market.toUpperCase()+'.'];
    if(last.scenario?.length)lines.push('Only measured results are compared. Scenario assumptions are excluded.');
    if(scope.brief){
      const time=t=>new Date(t).toISOString().slice(0,19).replace('T',' ')+' UTC';
      lines.push(time(before.at)+' → '+time(last.at)+(scope.frame?' • '+FRAME_NAME(scope.frame):'')+'.');
      for(const [key,label] of [['status','Changed status'],['evidence','Evidence changed, same status'],['stable','Same evidence and status'],
        ['newBar','New candle'],['stale','Latest candle old'],['unknown','Still missing a reading'],['backwards','History moved backwards, comparison withheld']]){
        if(summary[key].length)lines.push(label+' • '+(summary[key].length===1?'rule ':'rules ')+summary[key].join(', ')+'.');
      }
      if(reported.length)lines.push('Ask “what changed for rule '+(reported.find(r=>r.status!==prior.get(r.id).status)?.id??summary.evidence[0]??reported[0].id)+'?” for details.');
    }else if(changes.length)lines.push(...changes);
    else lines.push(scope.group?'No rules matched that comparison.':'No change in the rule results or the evidence reported.');
    if(reported.some(x=>x.parts.some(p=>p.met==null)))lines.push('Unknown means I could not verify the condition.');
    if((!scope.id&&!scope.frame&&!scope.group&&after.cannot)||reported.some(x=>x.unchecked.length))lines.push('Some wording still needs manual review.');
    return out(true,lines.join('\n'));
  }
  // Rebuild source cards from the revalidated document, never from a saved
  // quotation. These follow-ups cannot approve a draft or draw on a chart.
  function reviewCheck(last,current,mode,id){
    const {study:s,x}=current,{result}=last;
    const lines=mode==='source'?[]:['Last check on '+result.market.toUpperCase()+'.'];
    const view={rows:[],actions:[]};
    if(mode==='history'){
      // A shared sample can satisfy several rules. Count its largest shortfall
      // once and keep non-numeric gaps separate, even on the same timeframe.
      const frames=new Map();
      for(const row of result.rows)for(const part of row.parts){
        if(part.met!=null)continue;
        const frame=row.frame?FRAME_NAME(row.frame):'Unspecified timeframe';
        if(!frames.has(frame))frames.set(frame,{ids:new Set(),need:0,reasons:new Set()});
        const g=frames.get(frame);
        g.ids.add(row.id);
        if(part.warmupShortfall)g.need=Math.max(g.need,part.warmupShortfall);
        else g.reasons.add(part.why);
      }
      for(const [frame,{ids,need,reasons}] of frames){
        const details=[...reasons];
        if(need)details.unshift('warmup needs '+need+' more closed candle'+(need===1?'':'s'));
        lines.push(frame+' (rule'+(ids.size===1?'':'s')+' '+[...ids].join(', ')+') — '+details.join('. ')+'.');
      }
      lines.push(frames.size?'Say “check again” to refresh all rules.':'All calculated conditions had enough data at that check.');
    }else if(mode==='source'){
      const rule=s.rules.find(r=>r.id===id),row=result.rows.find(r=>r.id===id);
      if(!rule||!row)return out(false,'No rule '+id+' in that check. Use a rule number from the report.');
      const source=card({study:{...s,rules:[rule],manage:[],cannot:[]},approved:true}).rows[0];
      view.rows.push(source);
      lines.push(rule.yours?'Rule '+id+' uses your interpretation of statement '+rule.yours+'. The original words are on the card.':
        'Rule '+id+' comes from the passage on the card.');
      lines.push(explainCheck(result,id).text);
      if(row.stale)lines.push('That candle was old when checked.');
    }else if(mode==='assumptions'){
      lines.push(s.market?(x.answers?.market?'You selected the market.':'The market came from the document.'):'I used the market on the open chart.');
      for(const r of s.rules){
        const notes=[];
        if(r.yours)notes.push('your interpretation of statement '+r.yours);
        if(r.conditions.some(c=>c.assumed))notes.push('RSI length 14 assumed');
        if(r.conditions.some(c=>c.turned))notes.push('a negative condition was reversed');
        if(!r.frames.length&&r.frame&&!r.conditions.every(c=>CLOCKS.includes(c.kind)))
          notes.push(FRAME_NAME(r.frame)+(x.answers?.frame?' from your timeframe answer':' inherited from the document'));
        if(notes.length)lines.push('Rule '+r.id+' — '+notes.join(', ')+'.');
      }
      lines.push('This lists source choices and flagged assumptions. Ask “show the source for rule '+s.rules[0].id+'” to inspect a rule.');
    }else if(mode==='manual'){
      const manual=s.rules.filter(r=>r.unchecked.length);
      const skipped=s.cannot.filter(x=>!x.given);
      const omitted=skipped.length+s.manage.length+manual.length;
      if(omitted){
        const subset={...s,rules:manual,cannot:skipped,manage:s.manage};
        view.rows=card({study:subset,approved:true}).rows;
        lines.push('Skipped statements — '+skipped.length+'. Manual management items — '+s.manage.length+'. Partially checked rules — '+manual.length+'.');
      }else lines.push('No manual items were flagged in the reviewed text.');
      if(s.truncated)lines.push('The document extends beyond what I read.');
      if(x.drop?.length)lines.push('You also removed '+x.drop.length+' rule(s) from the review.');
      lines.push('Missing candle evidence is separate. Ask “which conditions are unknown?”');
    }else{
      let unknown=0,stale=0;
      for(const row of result.rows){
        const parts=row.parts.filter(p=>p.met==null);
        if(!parts.length&&!row.stale)continue;
        unknown+=parts.length;
        if(row.stale)stale++;
        const details=parts.map(explainPart);
        if(row.stale)details.push('Old candle'+(row.at?' from '+stamp(row.at):'')+'. The market may be shut or the feed delayed.');
        lines.push('Rule '+row.id+(row.frame?' on '+FRAME_NAME(row.frame):'')+' — '+details.join(' '));
      }
      if(!unknown&&!stale)lines.push('No unknown conditions or old candles were flagged in the checked rules.');
      else lines.push('Unknown conditions — '+unknown+'. Rules using old candles — '+stale+'. Say “check again” for a fresh reading.');
      if(result.cannot||s.manage.length||s.rules.some(r=>r.unchecked.length))lines.push('Ask “what needs manual review?” for skipped wording.');
    }
    return out(true,lines.join('\n'),view.rows.length?view:null);
  }
  // Inspect the source before approving a reading. Keep references in the
  // current draft only, and never turn document wording into a spoken reply.
  function reviewProgress(s,request){
    const d=s.draft,history=d.answerHistory||[];
    const questions=[...new Map(d.study.asks.map(a=>[a.id,a])).values()];
    const fail=text=>out(false,text,card(d));
    if(request.review==='undo'){
      if(!history.length)return fail('There is no earlier answer in this review to undo.');
      const previous=history.pop();
      delete d.answers[previous.id];
      d.study=study(s.text,d);
      delete d.sourceId;
      const position=d.study.asks.findIndex(a=>a.id===previous.id);
      if(position>0)d.study.asks.unshift(...d.study.asks.splice(position,1));
      return out(true,'I reopened the last question. '+summary(d),card(d));
    }
    if(request.review==='focus'){
      const n=request.number;
      if(!questions[n-1])return fail(questions.length?'Choose a question from 1 to '+questions.length+'.':'No questions are open.');
      const position=d.study.asks.findIndex(a=>a.id===questions[n-1].id);
      d.study.asks.unshift(...d.study.asks.splice(position,1));
      delete d.sourceId;
      return out(true,'Answer this one first. '+d.study.asks[0].text,card(d));
    }
    const lines=['Draft only. '+Object.keys(d.answers).length+' answered, '+questions.length+' open.'];
    for(const entry of history)lines.push(entry.text+' — '+entry.value);
    if(d.drop.length)lines.push('Excluded rules · '+d.drop.join(', ')+'.');
    if(Object.keys(d.means).length)lines.push('Your own interpretations · statement '+Object.keys(d.means).join(', ')+'.');
    questions.forEach((a,i)=>lines.push('Question '+(i+1)+' · '+a.text));
    if(questions.length)lines.push('Answer question 1 now'+(questions.length>1?' or say “ask me question 2”':'')+'.');
    else lines.push(d.study.rules.length?'Review the rules before saying “approve the rules”.':'There are no checkable rules to approve.');
    if(history.length)lines.push('Say “undo my last strategy answer” to correct it.');
    return out(true,lines.join('\n'),card(d));
  }
  // Only the reviewed scope and option numbers survive a turn. Recheck the
  // document and compute the alternatives again before quoting any source.
  const omissionFocus=new WeakMap();
  function omissionFollow(d,q,id,now){
    const f=omissionFocus.get(d);
    if(!f||f.study!==d.study||now<f.at||now-f.at>=300000||f.approved!==d.approved)return null;
    const base={joint:true,minimize:true,side:f.side,exit:f.exit,keep:f.keep,option:null,follow:f};
    let m;
    if(/^(?:show (?:me )?(?:the )?(?:minimum |smallest )?omission options|back to (?:the )?(?:omission )?options|what are my options here)$/.test(q))return base;
    if((m=/^(?:(?:show|explain|open|inspect|read) (?:me )?)?(?:the )?(?:omission )?option (?:number )?#?(\w+)$/.exec(q)))
      return {...base,option:id(m[1])};
    if((m=/^(?:(?:show|explain|open) (?:me )?)?(?:the )?(first|last|next|previous) (?:omission )?option$/.exec(q)))
      return {...base,move:m[1]};
    if((m=/^(?:compare|contrast) (?:omission )?options? #?(\w+) (?:with|and|vs|to) (?:option )?#?(\w+)$/.exec(q)))
      return {...base,pair:[id(m[1]),id(m[2])]};
    if(f.option&&(m=/^compare (?:this|that|it|this option|that option) (?:with|to) (?:omission )?option #?(\w+)$/.exec(q)))
      return {...base,pair:[f.option,id(m[1])]};
    if(f.pair){
      if(/^(?:compare (?:them|those) again|back to (?:the )?option comparison)$/.test(q))return {...base,pair:f.pair};
      if((m=/^(?:show|explain|open) (?:the )?(first|second) one$/.exec(q)))
        return {...base,option:f.pair[m[1]==='first'?0:1]};
    }
    if((m=/^which (?:omission )?options? (?:would )?(keep|omit|set aside|preserve) rule #?(\w+)$/.exec(q)))
      return {...base,filter:id(m[2]),retain:/^(keep|preserve)$/.test(m[1])};
    if((m=/^what if (?:i|we) (?:also )?(?:keep|protect|preserve) rule #?(\w+)$/.exec(q)))
      return {...base,keep:[...new Set([...f.keep,id(m[1])])],trialKeep:true};
    if(f.option&&(m=/^(?:why (?:omit|set aside)|what if (?:i|we) (?:restore|put back)) rule #?(\w+)$/.exec(q)))
      return {...base,option:f.option,restore:id(m[1])};
    if(f.option&&/^(?:which rules (?:remain|are left)|show (?:the )?remaining rules|what stays in this option)$/.test(q))
      return {...base,option:f.option,remaining:true};
    return null;
  }
  const conflictPreview=new WeakMap();
  function conflictQuestion(q,d,id){
    const direct=/^(?:show|trace|review|explain) (?:the )?(?:source evidence|evidence|reasoning|disagreement) (?:for|behind|in) (?:strategy |rule )?conflict (?:number )?([a-z]+|[1-9]\d{0,3})$/.exec(q);
    if(direct&&id(direct[1]))return {conflicts:'all',branch:'basis',basis:'reason',pair:id(direct[1])};
    const start=/^(?:compare|preview|explore|show) (?:the )?(?:choices|options|outcomes|both sides) (?:for|of) (?:strategy |rule )?conflict ([a-z]+|[1-9]\d{0,3})$/.exec(q);
    if(start&&id(start[1]))return {conflicts:'all',branch:'compare',pair:id(start[1])};
    const prior=conflictPreview.get(d);
    if(!prior)return null;
    const basisRequest={conflicts:'all',branch:'basis',prior,pair:prior.pair};
    const pick=/^(?:(?:explain|show|inspect) (?:the )?)?(?:(first|last|next|previous|same) (?:clause )?disagreement|(?:clause )?disagreement (?:number )?([a-z]+|[1-9]\d?))$/.exec(q);
    if(pick&&(pick[1]||id(pick[2])))return {...basisRequest,basis:'detail',select:pick[1]||id(pick[2])};
    if(/^(?:show (?:the )?(?:clause map|disagreement map)|list (?:the )?(?:clause )?disagreements)$/.test(q))return {...basisRequest,basis:'map'};
    if(/^(?:show (?:the )?uncontested checks|which checks (?:are not involved|do not clash))$/.test(q))return {...basisRequest,basis:'uncontested'};
    const without=/^(?:what if (?:i|we) (?:ignored|omitted|set aside)|preview without|show the impact of omitting) (?:the )?(?:(left|right) check|check ([a-z]+|[1-9]\d?) (?:from|in|of) rule ([a-z]+|[1-9]\d?))$/.exec(q);
    if(without&&(without[1]||id(without[2])&&id(without[3])))return {...basisRequest,basis:'omit',which:without[1],check:id(without[2]),rule:id(without[3])};
    if(/^(?:compare (?:both|the two) omissions|what if i omitted the other check)$/.test(q))return {...basisRequest,basis:'bothOmissions'};
    if(/^(?:which check (?:affects|blocks) the most|which conditions conflict most often)$/.test(q))return {...basisRequest,basis:'frequency'};
    const impact=/^(?:what (?:would (?:still )?be (?:missing|unresolved)|gaps would remain) if i (?:kept|chose)|preview (?:the )?remaining gaps (?:for|after keeping)) (?:the )?(?:rule ([a-z]+|[1-9]\d{0,2})|(first|second) rule)$/.exec(q);
    if(impact&&(impact[2]||id(impact[1])))return {...basisRequest,basis:'impact',choice:impact[2]||id(impact[1])};
    if(/^(?:compare (?:the )?(?:remaining gaps|unanswered questions) for both choices|which choice leaves fewer questions)$/.test(q))
      return {...basisRequest,basis:'impact'};
    const linked=/^(?:preview|simulate) keeping rule ([a-z]+|[1-9]\d{0,2}) (?:across|for) all (?:its )?linked conflicts$/.exec(q);
    if(linked&&id(linked[1]))return {...basisRequest,basis:'impact',choice:id(linked[1]),linked:true};
    const source=/^(?:show|quote|trace|read) (?:me )?(?:the )?(first|left|second|right|both) (?:source|sources|passage|passages|rule text|source lines?)$/.exec(q);
    const guides={
      reason:/^(?:why (?:do|can['’]t) (?:they|these rules|those rules) (?:conflict|disagree|both pass)|which (?:conditions|checks) (?:conflict|disagree|clash)|show the conflicting checks)$/,
      scope:/^(?:are (?:these|they) (?:on|for) the same timeframe|do they apply to the same candle|compare (?:their|the) scopes)$/,
      assumptions:/^(?:which (?:parts|values|settings) (?:were assumed|did you assume)|what did you assume (?:here|in this conflict)|show (?:the )?conflict assumptions)$/,
      gaps:/^(?:what (?:is|was) missing (?:from|in) (?:these rules|this conflict)|which details need clarification|show (?:the )?conflict gaps)$/,
      shared:/^(?:what do (?:these rules|they) agree on|what checks do they share|show (?:the )?shared checks)$/,
      resolve:/^(?:what should i ask (?:the author|about this conflict)|how (?:could|can) i clarify (?:this|that) disagreement|what would resolve this conflict)$/,
      chart:/^(?:can (?:the )?(?:chart|candles|more data) (?:settle|resolve) (?:this|that)(?: conflict)?|would more candles help)$/,
      boundary:/^(?:what (?:if|happens if) (?:they are|the values are) equal|does equality count|show (?:the )?boundary cases)$/,
      actual:/^(?:which (?:choice|decision) is real|what did i actually choose|did (?:that|the preview) change my rules)$/
    };
    const value=/^what if (?:the )?rsi (?:were|was|is) (?:exactly )?(\d{1,3}(?:\.\d{1,4})?)( for (?:this|that|the selected) disagreement)?$/.exec(q);
    const basis=source?'quote':value?'value':Object.keys(guides).find(k=>guides[k].test(q));
    if(basis)return {conflicts:'all',branch:'basis',basis,prior,pair:prior.pair,side:source?.[1],value:value&&Number(value[1]),scoped:!!value?.[2]};
    const pin=/^(pin|replace|drop|unpin|restore|swap|review|show) (?:the |this |my )?(?:pinned )?conflict (?:preview|simulation)$/.exec(q)||
      /^(swap) (?:both |the )?conflict (?:previews|simulations)$/.exec(q);
    const between=/^(?:compare (?:this |it |the current preview )?(?:with|against|to) (?:the )?pinned (?:conflict )?(?:preview|simulation)|compare (?:both |the two )?conflict (?:previews|simulations)|compare both previews|what changed (?:since|from) (?:the )?pinned preview)$/.test(q);
    const filter=/^(?:show|list|quote) (?:the )?rules (?:retained |kept )?(in both previews|only in (?:the )?(?:pinned|current) preview|excluded from both previews)$/.exec(q);
    if(filter)return {conflicts:'all',branch:'pin',prior,pair:prior.pair,operation:'filter',filter:filter[1]};
    const explain=/^(?:trace|explain|compare) (?:the )?(?:status of )?rule ([a-z]+|[1-9]\d{0,2}) (?:across|in|between) (?:both |the two )?(?:conflict )?(?:previews|simulations)$/.exec(q);
    if(pin||between||explain&&id(explain[1]))return {conflicts:'all',branch:'pin',prior,pair:prior.pair,
      operation:pin?.[1]||(explain?'trace':'compare'),rule:explain?id(explain[1]):null};
    const page=/^(next|previous) (linked|remaining) conflicts$/.exec(q);
    if(page)return {conflicts:'all',branch:page[2]==='linked'?'related':'remaining',prior,pair:prior.pair,movePage:page[1]==='next'?1:-1};
    const choice=/^(?:what (?:if|happens if) i (?:keep|kept|choose|chose)|preview keeping|simulate keeping) (?:the )?(?:rule ([1-9]\d{0,2}|[a-z]+)|(first|second|other) (?:one|rule|choice))$/.exec(q);
    const jump=/^(?:go to|preview|open|try) (?:the )?(?:(next|previous) (?:linked )?conflict|conflict ([1-9]\d{0,3}|[a-z]+))$/.exec(q);
    const modes={'compare both choices':'compare','show both outcomes':'compare','what else conflicts with these rules':'related',
      'show linked conflicts':'related','show related conflicts':'related','what is still unresolved':'remaining',
      'show remaining conflicts':'remaining','what would change':'delta','show my simulated choices':'delta',
      'which rules would stay':'active','which rules would be excluded':'excluded','undo simulated choice':'undo',
      'reset conflict preview':'reset','close conflict preview':'close','discard simulated choices':'close'};
    if(choice?.[1]&&!id(choice[1])||jump?.[2]&&!id(jump[2]))return null;
    const branch=choice?'choose':jump?'move':Object.hasOwn(modes,q)?modes[q]:null;
    if(branch)return {conflicts:'all',branch,prior,pair:jump?.[2]?id(jump[2]):prior.pair,
      direction:jump?.[1],keep:choice?.[1]?id(choice[1]):choice?.[2]};
    return null;
  }
  const comparedRules=new WeakMap();
  function comparisonIntent(q,d){
    const prior=comparedRules.get(d);
    if(!prior)return null;
    const ask=mode=>({coverage:mode,prior,ids:prior.ids});
    const results=(mode,extra={})=>({...ask('observed'),observed:mode,...extra});
    if(/^(?:which (?:of these )?rules? (?:passed|actually passed|matched|was met)|compare (?:their|both) (?:actual |recorded )?(?:results|readings|outcomes)|did (?:either|both) rules? pass|how did (?:these|those) rules (?:do|perform) on the chart)$/.test(q))return results('summary');
    if(/^(?:which (?:checks|conditions) passed (?:in|for) both rules|show their shared passes)$/.test(q))return results('shared',{only:'passed'});
    if(/^(?:which (?:checks|conditions) failed (?:in|for) both rules|show their shared failures|did the same check block both rules)$/.test(q))return results('shared',{only:'failed'});
    if(/^(?:which (?:checks|conditions) passed (?:in|for) these rules|show (?:their|both) passing checks)$/.test(q))return results('pass');
    if(/^(?:which (?:checks|conditions) failed (?:in|for) these rules|show (?:their|both) failed checks|what blocked (?:these|those) rules)$/.test(q))return results('fail');
    if(/^(?:which checks (?:couldn['’]?t you verify|were unknown)|what (?:is|was) missing (?:from|for) (?:these|those) rules|show their unverified checks)$/.test(q))return results('missing');
    if(/^(?:what should i verify first (?:for|in) (?:this|that) pair|which of (?:these|those) rules could still pass|could either rule still pass)$/.test(q))return results('verify');
    if(/^(?:what changed (?:for|in) (?:these|both) rules|compare their (?:last two checks|previous readings))$/.test(q))return results('changes');
    if(/^(?:compare their (?:close times|candle times|timestamps)|did (?:these|both) rules use the same (?:candle|close))$/.test(q))return results('time');
    if(/^(?:compare their (?:measured )?(?:distances|thresholds|boundaries)|how close (?:were|are) (?:these|both) rules)$/.test(q))return results('measure');
    if(/^(?:which readings were shared|show their shared readings)$/.test(q))return results('shared');
    const detail=/^(?:what (failed|passed|was missing) (?:in|for) (?:the )?(first|second) rule|why did (?:the )?(first|second) rule (?:pass|fail))$/.exec(q);
    if(detail)return results(({passed:'pass',failed:'fail','was missing':'missing'})[detail[1]]||'summary',{position:(detail[2]||detail[3])==='first'?0:1});
    if(/^(?:which (?:of these )?(?:one|rule) is (?:stricter|more restrictive)|does (?:either|one) rule (?:cover|imply) the other|are (?:these|those) rules (?:equivalent|duplicates)|compare (?:their|both) rule requirements)$/.test(q))return ask('strength');
    if(/^(?:what does (?:the )?first rule (?:add|require)|what is extra in (?:the )?first rule|does the second rule imply the first)$/.test(q))return ask('first');
    if(/^(?:what does (?:the )?second rule (?:add|require)|what is extra in (?:the )?second rule|does the first rule imply the second)$/.test(q))return ask('second');
    if(/^(?:show (?:the )?(?:rule coverage|shared requirements|condition mapping)|which checks are (?:shared|already covered))$/.test(q))return ask('mapping');
    if(/^(?:which checks (?:still need evidence|are unique)|show (?:the )?(?:uncovered checks|extra requirements))$/.test(q))return ask('gaps');
    if(/^(?:compare (?:their|both) (?:candle requirements|history needs)|how many candles do (?:these|both) rules need)$/.test(q))return ask('history');
    if(/^(?:where did (?:their|those) timeframes come from|do (?:these|both) rules use the same timeframe|compare (?:their|both) rule scopes)$/.test(q))return ask('scope');
    if(/^(?:what did you assume for (?:these|those) rules|which checks (?:were assumed|are assumptions)|show (?:the )?assumptions for (?:these|both) rules)$/.test(q))return ask('assumptions');
    if(/^(?:can (?:these|those) rules (?:both )?(?:pass|hold)(?: together)?|do these rules contradict each other)$/.test(q))return ask('compatibility');
    if(/^(?:quote (?:both|these) rules|show both rule sources|back to (?:the )?rule comparison)$/.test(q))return ask('quotes');
    if(/^(?:swap|reverse) (?:the )?rule comparison$/.test(q))return {...ask('strength'),ids:prior.ids.slice().reverse()};
    return null;
  }
  function sourceRequest(text,env){
    const s=STATE.get(env),d=s?.draft;
    if(!d||!s.near||typeof text!=='string'||text.length>200||env.now()<s.at||env.now()-s.at>=1.5*HOUR)return null;
    const q=text.trim().toLowerCase().replace(/\s+/g,' ').replace(/^(?:please |can you |could you )/,'').replace(/[?.!]+$/,'');
    const id=n=>Number(n)||ruleNumbers.indexOf(n)+1;
    const measured=/^compare (?:the )?(?:recorded |actual )?(?:readings|results|outcomes) (?:of|for) rules? (\w+) (?:and|with|vs) (?:rule )?(\w+)$/.exec(q);
    if(measured&&id(measured[1])&&id(measured[2]))return {observed:'summary',ids:measured.slice(1).map(id)};
    const coverage=comparisonIntent(q,d);
    if(coverage)return coverage;
    const conflict=conflictQuestion(q,d,id);
    if(conflict)return conflict;
    const omission=omissionFollow(d,q,id,env.now());
    if(omission)return omission;
    let m;
    if((m=/^(?:(?:find|show|compare|explain) (?:the )?(?:smallest (?:rule )?omissions|minimum (?:rule )?omissions|omission option (?:number )?(\w+))|which rules? (?:would|could|can) (?:i|we) (?:omit|set aside) to (?:clear|resolve) (?:the )?conflicts) for (long entries|short entries|long exits|short exits)(?: (?:while )?keeping rules? (.+))?$/.exec(q))){
      const keep=m[3]?m[3].split(/, (?:and )?| and /).map(t=>t.replace(/^rule /,'')):[];
      if(!keep.every(t=>/^(?:[a-z]+|[1-9]\d{0,2})$/.test(t)))return null;
      return {joint:true,minimize:true,side:m[2].split(' ')[0],exit:m[2].endsWith('exits'),
        keep:keep.map(id),option:m[1]?id(m[1]):null};
    }
    if((m=/^(?:check|show|explain|find) (?:the )?(?:joint (?:compatibility|conditions|conflicts)|multi-way conflicts|combined rule conflicts) (?:for )?(long entries|short entries|long exits|short exits)(?: without rule ([a-z]+|[1-9]\d{0,2}))?$/.exec(q)))
      return {joint:true,side:m[1].split(' ')[0],exit:m[1].endsWith('exits'),omit:m[2]?id(m[2]):null};
    if((m=/^(?:can|could) (?:all )?rules? (.+?) (?:all )?(?:pass|hold) (?:at once|together|simultaneously)$/.exec(q))){
      const tokens=m[1].split(/, (?:and )?| and /).map(t=>t.replace(/^rule /,''));
      if(tokens.length>=3&&tokens.every(t=>/^(?:[a-z]+|[1-9]\d{0,2})$/.test(t)))return {joint:true,ids:tokens.map(id)};
    }
    const trial=compatibilityTrial(q,id);
    if(trial)return {compatibility:true,trial};
    if((m=/^(?:(?:find|look for) (.+?) in (?:my |the )?(?:strategy|playbook)(?: text)?|search (?:my |the )?(?:strategy|playbook)(?: text)? for (.+))$/.exec(q)))
      return {passage:'find',phrase:m[1]||m[2]};
    if((m=/^(?:show |read |explain )?(?:the )?context (?:for|around) (rule|statement) #?([a-z]+|[1-9]\d{0,2})$/.exec(q)))
      return {passage:'anchor',type:m[1],number:id(m[2])};
    if(d.passage){
      if(/^(?:which (?:repeated|shared) (?:condition|check) (?:matters most|would change the most (?:matches|results))|rank (?:the )?(?:shared|repeated) checks by impact)$/.test(q))
        return {passage:'recurring',mode:'sensitivity',rank:true};
      if((m=/^(?:what if|suppose) (?:the )?repeated check (?:number )?([a-z]+|[1-9]\d{0,2}) (passed|failed)(?: everywhere| in all matches)?$/.exec(q)))
        return {passage:'recurring',mode:'sensitivity',number:id(m[1]),assume:m[2]};
      if(/^(?:which (?:checks|conditions) (?:repeat|are repeated|are shared) (?:in|across) (?:the |these |my )?(?:source |strategy )?(?:matches|passages)|(?:list|show|find) (?:the )?repeated (?:source |strategy )?(?:checks|conditions))$/.test(q))
        return {passage:'recurring',mode:'list'};
      if(/^(?:which (?:check|condition) (?:failed|blocked) (?:the )?most (?:source )?(?:matches|passages)|show (?:the )?shared (?:failures|blockers))$/.test(q))
        return {passage:'recurring',mode:'blocked'};
      if((m=/^(?:(?:show|inspect|explain) (?:the )?)?(first|next|previous|last|current) repeated (?:source )?(?:check|condition)$/.exec(q)))
        return {passage:'recurring',mode:'select',move:m[1]};
      if((m=/^(?:show|inspect|explain) (?:the )?repeated (?:source )?(?:check|condition) (?:number )?([a-z]+|[1-9]\d{0,2})$/.exec(q)))
        return {passage:'recurring',mode:'select',number:id(m[1])};
      if(d.passage.repeated){
        if((m=/^(?:what if|suppose) (?:this|that|the) (?:repeated |shared )?(?:check|condition) (passed|failed)(?: everywhere| in all matches)?$/.exec(q)))
          return {passage:'recurring',mode:'sensitivity',assume:m[1]};
        if(/^(?:compare (?:passing and failing|both outcomes for) (?:this|that|the) (?:repeated |shared )?check|does (?:that|this) (?:shared|repeated) check matter)$/.test(q))
          return {passage:'recurring',mode:'sensitivity',assume:'both'};
        if(d.passage.repeated.sensitivity){
          if((m=/^(?:(?:show|explain|inspect|open) (?:the )?)?(first|last|next|previous|current) (sensitive|blocked|uncertain|affected|unaffected) (?:passage|match)$/.exec(q)))
            return {passage:'recurring',mode:'sensitivity',move:m[1],subset:m[2]};
          if(/^(?:why (?:is|was) (?:that|this) (?:passage|match) (?:sensitive|blocked|uncertain|affected|unaffected)|explain that (?:sensitivity|impact))$/.test(q))
            return {passage:'recurring',mode:'sensitivity',move:'current'};
        }
        if(/^(?:how did (?:that|the) repeated check do|did (?:that|the) repeated check pass|which (?:matches|passages) did (?:it|that check) block|what else failed (?:with it|in those matches))$/.test(q))
          return {passage:'recurring',mode:'impact'};
        if(/^(?:where (?:else )?(?:is|was) (?:that|this) check used|show (?:all )?(?:its|the repeated check's) (?:sources|matches))$/.test(q))
          return {passage:'recurring',mode:'select',move:'current'};
        if((m=/^(?:(?:open|show|explain) (?:the )?)?(first|last|next|previous|current) (?:occurrence|use) of (?:that|this|the repeated) check(?: in context)?$/.exec(q)))
          return {passage:'recurring',mode:'context',move:m[1]};
      }
      if((m=/^(?:compare|contrast) (?:the )?(?:source|strategy|playbook) (?:matches|hits|match|hit) ([a-z]+|[1-9]\d{0,5}) (?:and|with|against|versus|vs) (?:(?:source |strategy |playbook )?(?:hit|match) )?([a-z]+|[1-9]\d{0,5})$/.exec(q)))
        return {passage:'pair',numbers:[id(m[1]),id(m[2])]};
      if((m=/^(?:compare|contrast) (?:this|that|the current) (?:passage|match|hit) (?:with|against|to) (?:the )?(?:source |strategy |playbook )?(?:match |hit )?([a-z]+|[1-9]\d{0,5})(?: (?:match|hit|one|passage))?$/.exec(q)))
        return {passage:'pair',relative:m[1]};
      if(d.passage.pair){
        if(/^(?:what do (?:they|these two|those two) (?:share|have in common)|show (?:the )?shared (?:conditions|checks))$/.test(q))return {passage:'pair',mode:'shared'};
        if(/^(?:how (?:are they different|do they differ)|show (?:the )?(?:differences|unique conditions))$/.test(q))return {passage:'pair',mode:'different'};
        if(/^(?:can (?:they|those two|these two) (?:both )?(?:pass|hold) together|do (?:those two|they|these two) conflict)$/.test(q))return {passage:'pair',mode:'conflicts'};
        if(/^(?:how did (?:they|those two|these two) (?:do|compare) (?:on|in|against) (?:the |my )?last check|did (?:they|those two) both pass|compare (?:their|both) (?:actual |last )?(?:readings|results))$/.test(q))return {passage:'pair',mode:'actual'};
        if(/^(?:swap (?:them|the matches|the passages)|reverse the comparison)$/.test(q))return {passage:'pair',mode:'swap'};
        if(/^(?:repeat|show) (?:the |that )?(?:passage|source|match) comparison$/.test(q))return {passage:'pair'};
        if((m=/^keep (?:the )?(first|second|left|right) (?:one|match|passage) and (?:try|compare|use) (?:the )?(?:source )?(?:match )?([a-z]+|[1-9]\d{0,5})$/.exec(q)))
          return {passage:'pair',keep:m[1],replace:id(m[2])};
        if((m=/^(?:open|read|show) (?:the )?(left|right|first|second) (?:passage|match) (?:in context|with context)$/.exec(q)))
          return {passage:'pair',context:m[1]};
      }
      if(/^(?:what did (?:the |my )?last check say about (?:this|that) (?:passage|match|rule)|did (?:this|that) (?:passage|match|rule) (?:pass|hold)|explain (?:this|that) (?:passage|match) against (?:the |my )?(?:last )?check)$/.test(q))return {passage:'evidence'};
      if(/^(?:how (?:did|do) (?:these|those|the) (?:source |strategy |playbook )?matches (?:do|compare|perform)(?: (?:in|against) (?:the |my )?last check)?|(?:summari[sz]e|break down) (?:the |my )?(?:strategy |source )?matches by (?:status|result)|which (?:of these |of those )?(?:strategy |source )?matches (?:passed|failed|changed))$/.test(q))
        return {passage:'distribution',changes:q.endsWith(' changed')};
      if((m=/^(?:(?:show|keep|find) (?:me )?)?(?:only |the )?(?:(first|last|next|previous) )?(passed|failed|unknown|partial|unchecked|stale|changed|unchanged|newly passing|newly failing) (?:source|strategy|playbook) (?:match|matches|hit|hits)$/.exec(q)))
        return {passage:'result',outcome:m[2],move:m[1]};
      if(/^(?:what changed (?:for|in) (?:this|that) (?:match|passage|rule)|compare (?:this|that) (?:passage|match) (?:across|between) (?:the |my )?(?:last )?two checks)$/.test(q))return {passage:'delta'};
      if((m=/^(?:show |read |explain )?(?:the )?(first|next|previous|last|current) (?:strategy|playbook|source) (?:match|hit)$/.exec(q)))return {passage:m[1]};
      if((m=/^(?:show |read )?(?:the )?(?:strategy|playbook|source) (?:match|hit) (?:number )?([a-z]+|[1-9]\d{0,5})$/.exec(q)))return {passage:'pick',number:id(m[1])};
      if((m=/^(?:show |keep )?(?:only )?(active|skipped|interpreted|management|excluded|all) (?:strategy|source) (?:hits|matches)$/.exec(q)))return {passage:'filter',filter:m[1]};
      if(/^(?:show (?:the )?(?:surrounding (?:text|sentences)|source context)|what (?:comes|came) (?:before|after) (?:that|this) (?:passage|match))$/.test(q))return {passage:'context'};
      if(/^(?:how (?:can|do) i correct (?:this|that) (?:passage|match)|why (?:was|is) (?:this|that) (?:passage|match) (?:skipped|unchecked)|explain (?:this|that) source match)$/.test(q))return {passage:'explain'};
    }
    if((m=/^(?:check (?:my )?(?:strategy|rule) compatibility|which (?:rules|conditions) (?:cannot|can't) (?:pass|hold) together|show (?:the )?incompatible conditions)(?: from ([1-9]\d{0,5}))?$/.exec(q)))return {compatibility:true,start:+m[1]||1};
    if((m=/^(?:can|could) rules? ([1-9]\d{0,2}|[a-z]+) and (?:rule )?([1-9]\d{0,2}|[a-z]+) (?:both )?(?:pass|hold)(?: together| at once)?$/.exec(q))&&id(m[1])&&id(m[2]))return {compatibility:true,ids:[id(m[1]),id(m[2])]};
    if((m=/^(?:check (?:the )?conditions (?:in|of)|check compatibility (?:inside|within)|can all (?:the )?conditions in) rule ([1-9]\d{0,2}|[a-z]+)(?: pass together)?$/.exec(q))&&id(m[1]))return {compatibility:true,ids:[id(m[1])]};
    if(/^(?:(?:show|list|read)(?: me)? (?:the )?)?(?:strategy source map|rule source map|rule locations|source lines for (?:my |the )?rules)$/.test(q))return {map:true};
    if((m=/^(?:show|quote|explain|which rules? (?:start|starts|are|is) on)(?: me)? (?:source |text )?line (?:number |#)?([1-9]\d{0,5}|[a-z]+)$/.exec(q))&&id(m[1]))return {line:id(m[1])};
    if((m=/^(?:(?:show|list|review|explain)(?: me)? (?:the )?(?:(open|resolved) )?(?:rule |strategy )?conflicts|which rules (?:disagree|conflict|contradict each other))$/.exec(q)))return {conflicts:m[1]||'all'};
    if((m=/^(?:show|explain|quote)(?: me)? (?:the )?(?:rule )?conflict (?:number |#)?([1-9]\d{0,2}|[a-z]+)$/.exec(q))&&id(m[1]))return {conflicts:'all',pair:id(m[1])};
    if((m=/^show (?:(open|resolved) )?conflicts from ([1-9]\d{0,4})$/.exec(q)))return {conflicts:m[1]||'all',from:+m[2]};
    if((m=/^(?:why (?:was|is) rule (?:number |#)?([1-9]\d{0,2}|[a-z]+) (?:excluded|removed|dropped|left out)|what happened to rule (?:number |#)?([1-9]\d{0,2}|[a-z]+))$/.exec(q))&&id(m[1]||m[2]))return {trace:id(m[1]||m[2])};
    if(!d.approved){
      if(/^(?:(?:resume|continue|recap|show) (?:my |the )?(?:strategy|rule) review|where (?:were we|did we (?:stop|leave off))|what (?:have i answered|questions are left|is left to answer)|show (?:my |the )?(?:open questions|strategy answers))$/.test(q))return {review:'summary'};
      if(!text.includes('?')&&/^(?:undo|take back|reopen) (?:my |the )?last (?:strategy )?answer$/.test(q))return {review:'undo'};
      if((m=/^(?:ask me|go to|focus on|let me answer) (?:strategy )?question (?:number |#)?([a-z]+|[1-9]\d?)$/.exec(q))&&id(m[1]))return {review:'focus',number:id(m[1])};
    }
    if(!d.approved&&d.study.asks.length&&/^(?:why are you asking(?: me)?(?: that)?|which rules? need(?:s)? (?:this|that) answer|show (?:me )?the source for (?:this|that) question)$/.test(q))
      return {question:true};
    if((m=/^(?:why did you skip|why (?:was|is) (?:the )?|show (?:me )?|explain |quote ) *(?:skipped )?(?:statement|sentence) #?([a-z]+|[1-9]\d{0,2})(?: skipped)?$/.exec(q))&&id(m[1]))
      return {statement:id(m[1])};
    if((m=/^(?:compare|contrast|show) (?:the )?rules? #?([a-z]+|[1-9]\d{0,2}) (?:and|with|against|versus|vs) (?:rule )?#?([a-z]+|[1-9]\d{0,2})$/.exec(q))&&id(m[1])&&id(m[2]))
      return {ids:[id(m[1]),id(m[2])]};
    if((m=/^(?:show (?:me )?(?:the )?(?:source|quote|passage|evidence) for|quote|explain|where did|what about) (?:strategy )?rule (?:number |#)?([a-z]+|[1-9]\d{0,2})(?: come from)?$/.exec(q))&&id(m[1]))
      return {ids:[id(m[1])]};
    if(d.sourceId&&(m=/^(?:(?:show|read|explain|quote) (?:me )?)?(?:the )?(next|previous|preceding) (?:rule|passage)$/.exec(q)))
      return {step:m[1]==='next'?1:-1};
    return null;
  }
  // Recover both original passages even when choosing a rule has already
  // removed its counterpart from the live checklist. Replay in memory only.
  // Explain the pair as parsed, independently of any hypothetical exclusions.
  // Quoted material belongs only in the private source cards.
  function explainDisagreement(request,pair,byId,full,d,line,result){
    const rules=pair.ids.map(n=>byId.get(n)),[left,right]=rules;
    const lines=[],links=[];
    const position=(r,i)=>'Rule '+r.id+', check '+(i+1);
    const name=r=>'Rule '+r.id+' • text line '+(line(r)??'unknown');
    const frame=r=>r.frame||full.frame;
    for(const [i,a] of left.conditions.entries())for(const [j,b] of right.conditions.entries()){
      if(frame(left)!==frame(right)&&!(CLOCKS.includes(a.kind)&&CLOCKS.includes(b.kind)))continue;
      const reason=incompatible(a,b);
      if(reason)links.push({a,b,i,j,reason});
    }
    const kind=request.basis;
    const focus=request.prior?.clause??0;
    const detail=(link,k)=>'Disagreement '+(k+1)+' of '+links.length+' • '+position(left,link.i)+' • '+label(link.a)+
      ' versus '+position(right,link.j)+' • '+label(link.b)+'. '+link.reason;
    const checks=rules.flatMap((r,side)=>r.conditions.map((condition,index)=>({
      r,index,condition,hits:links.flatMap((v,k)=>v[side?'j':'i']===index?[k+1]:[])
    })));
    if(['map','detail','omit','bothOmissions','frequency','uncontested'].includes(kind)){
      if(!links.length)return {error:'No fully specified conflicting checks. Ask “show conflict gaps”.'};
      const move=request.select;
      const at=typeof move==='number'?move-1:({next:focus+1,previous:focus-1,first:0,last:links.length-1})[move]??focus;
      const link=links[at];
      if(!link)return {error:'Choose a disagreement from 1 to '+links.length+'. Still on '+(focus+1)+'.'};
      if(kind==='map'){
        const first=Math.floor(at/5)*5;
        links.slice(first,first+5).forEach((v,k)=>lines.push(detail(v,k+first)));
        if(first+5<links.length)lines.push('Say “disagreement '+(first+6)+'” to inspect the next group.');
      }else if(kind==='detail'){
        lines.push(detail(link,at),'Source lines • '+line(left)+' and '+line(right)+'.',
          'Say “compare both omissions” to check whether the other conditions still clash.');
      }else if(kind==='frequency'||kind==='uncontested'){
        const peak=Math.max(...checks.map(c=>c.hits.length));
        const chosen=checks.filter(c=>c.hits.length===(kind==='frequency'?peak:0));
        lines.push(kind==='frequency'?'Most involved • '+peak+' of '+links.length+' disagreements per check.':'Checks outside the detected disagreements • '+chosen.length+'.');
        for(const c of chosen)lines.push(position(c.r,c.index)+' • '+label(c.condition)+(c.hits.length?' • disagreements '+c.hits.join(', '):'')+'.');
        lines.push('This counts supported comparisons between these two rules. It cannot establish which instruction is correct.');
      }else{
        const targets=kind==='bothOmissions'?['left','right']:[request.which];
        for(const target of targets){
          const id=target==='left'?left.id:target==='right'?right.id:request.rule;
          const index=target==='left'?link.i:target==='right'?link.j:request.check-1;
          const c=checks.find(x=>x.r.id===id&&x.index===index);
          if(!c)return {error:'Choose a check from rule '+pair.ids.join(' or ')+'.'};
          const remaining=links.flatMap((_,k)=>c.hits.includes(k+1)?[]:[k+1]);
          lines.push('Without '+position(c.r,index)+' • '+label(c.condition)+' • '+c.hits.length+' removed, '+remaining.length+' remaining.');
          if(remaining.length)lines.push('Still in conflict • '+remaining.slice(0,8).join(', ')+(remaining.length>8?' and more':'')+'. '+detail(links[remaining[0]-1],remaining[0]-1));
          if(c.r.conditions.length===1)lines.push('That would leave rule '+id+' with no testable condition.');
        }
        lines.push('Each omission is separate and hypothetical. Clearing a conflict does not prove a rule passes.');
      }
      return {lines,clause:at};
    }
    if(kind==='quote'){
      for(const [index,r] of rules.entries()){
        if(request.side!=='both'&&index!==(['first','left'].includes(request.side)?0:1))continue;
        lines.push(name(r)+(r.yours?' • your interpretation of statement '+r.yours+'.':' • original passage.')+' Read the quotation on the source card.');
      }
    }else if(kind==='scope'){
      for(const r of rules)lines.push(name(r)+' • '+r.section+' • '+(r.side||'no side specified')+' • '+
        (frame(r)?FRAME_NAME(frame(r))+(r.frame?' in the rule':d.answers.frame?' from your answer':' from the document'):'timeframe unresolved')+'.');
      lines.push('This conflict check compares conditions on the same candle. Separate setups or different times need explicit wording.');
    }else if(kind==='assumptions'||kind==='gaps'){
      for(const r of rules){
        const notes=[];
        if(r.yours)notes.push('your interpretation of statement '+r.yours);
        if(!r.frame&&d.answers.frame)notes.push('timeframe from your answer');
        if(d.answers['side-'+r.id])notes.push('side from your answer');
        r.conditions.forEach((c,i)=>{
          if(c.assumed)notes.push('check '+(i+1)+' assumes RSI length '+c.n);
          if(c.turned)notes.push('check '+(i+1)+' converted from negative wording');
          if(c.word&&d.answers['rsi-'+c.word]!=null)notes.push('check '+(i+1)+' uses your RSI threshold');
        });
        if(kind==='gaps'){
          if(!frame(r))notes.push('timeframe missing');
          if(r.unchecked.length)notes.push(r.unchecked.length+' unchecked fragment(s)');
          if(r.conditions.some(c=>label(c).includes('?')))notes.push('unresolved condition setting');
        }
        lines.push(name(r)+' • '+(notes.join(', ')||'no flagged '+(kind==='gaps'?'gaps':'assumptions')+' in these checks')+'.');
      }
      if(kind==='gaps'){
        const open=full.asks.filter(a=>!a.id.startsWith('conflict-')&&(!a.rule||pair.ids.includes(a.rule)));
        lines.push(open.length?'Open source questions • '+open.slice(0,3).map(a=>a.text).join(' '):'No separate source question flagged for this pair.');
        lines.push('Missing details do not establish that a rule failed.');
      }
    }else if(kind==='shared'){
      const conditions=rules.map(r=>[...new Set(r.conditions.map(label))]);
      const shared=conditions[0].filter(x=>conditions[1].includes(x));
      lines.push('Identical check labels • '+(shared.join(' and ')||'none')+'.');
      rules.forEach((r,i)=>lines.push('Only rule '+r.id+' • '+(conditions[i].filter(x=>!shared.includes(x)).join(' and ')||'none')+'.'));
    }else if(kind==='actual'){
      const simulated=Number(result.answers[pair.key]);
      lines.push('Actual review • '+(pair.winner?'chose rule '+pair.winner:'unanswered')+'.',
        'Current preview • '+(simulated?'rule '+simulated+(result.kept.has(simulated)?' retained':' excluded by another choice'):'unanswered')+'.',
        'The preview is temporary and does not answer the document question.');
    }else if(kind==='resolve'){
      lines.push('Ask the author about lines '+rules.map(line).join(' and ')+'. Are these alternatives, separate timeframes, or conditions that must hold together?',
        'If both are required, ask which comparison or threshold needs correcting. If they are alternatives, ask what selects each one. I cannot choose from these passages alone.');
    }else if(kind==='chart'){
      lines.push('Candles can show which condition held at a given close. They cannot establish which instruction the author intended.',
        'Clarify the rule wording before treating either side as the intended setup. No chart was read.');
    }else if(kind==='value'||kind==='boundary'){
      const rsi=links.filter((x,i)=>(!request.scoped||i===focus)&&x.a.kind==='rsi'&&x.b.kind==='rsi'&&x.a.n===x.b.n);
      if(kind==='value'&&rsi.length>1)return {error:'Several RSI comparisons disagree. Select a disagreement, then ask “what if RSI were 50 for this disagreement?”.'};
      if(kind==='value'&&(!(request.value>=0&&request.value<=100)||rsi.length!==1))
        return {error:'Use one RSI disagreement and a value from 0 to 100. No scenario was applied.'};
      if(!rsi.length)lines.push('A strict “above” or “below” comparison fails at equality. This does not test other conditions.');
      for(const {a,b,i,j} of rsi.slice(0,4)){
        const values=kind==='value'?[request.value]:[...new Set([a.v,b.v])].sort((x,y)=>x-y);
        const outcome=(c,v)=>(c.op==='above'?v>c.v:v<c.v)?'passes':'fails';
        for(const v of values)lines.push('Hypothetical RSI '+a.n+' at '+v+' • '+position(left,i)+' '+outcome(a,v)+', '+position(right,j)+' '+outcome(b,v)+'.');
      }
      lines.push('Only the named comparisons are evaluated. No observed value or rule choice changed.');
    }else{
      for(const {a,b,i,j,reason} of links.slice(0,5))lines.push(position(left,i)+' • '+label(a)+' versus '+position(right,j)+' • '+label(b)+'. '+reason);
      if(!links.length)lines.push('I could not isolate a fully specified pair of checks. Ask “show conflict gaps”.');
      if(links.length>5)lines.push('Showing five of '+links.length+' disagreements.');
      lines.push('Say “show both sources”, “show conflict assumptions” or “what should I ask the author?”.');
      if(links.length>1)lines.push('Say “show the clause map” to inspect each disagreement or “compare both omissions” to preview one change at a time.');
    }
    return {lines};
  }
  function conflictSources(s,request,line,reminder,env){
    const d=s.draft,answers=Object.fromEntries(Object.entries(d.answers||{}).filter(([key])=>!key.startsWith('conflict-')));
    const full=study(s.text,{answers,means:d.means,drop:request.trace?[]:d.drop});
    const active=new Set(d.study.rules.map(r=>r.id)),byId=new Map(full.rules.map(r=>[r.id,r]));
    const pairs=full.asks.filter(a=>a.id.startsWith('conflict-')).map((a,i)=>{
      const ids=a.choices.map(Number),winner=Number(d.answers?.[a.id]);
      return {n:i+1,key:a.id,ids,winner:ids.includes(winner)?winner:null,reason:a.text.replace(/ Which one stays\?$/,'')};
    });
    const view={rows:[],actions:[]},seen=new Set();
    const attach=id=>{
      const r=byId.get(id);
      if(!r||seen.has(id))return;
      seen.add(id);
      view.rows.push({head:'Rule '+id+' · text line '+line(r)+' · '+(active.has(id)?'active':'excluded'),
        note:r.yours?'Your interpretation of statement '+r.yours+'.':'Original document passage.',quote:r.quote});
    };
    if(request.branch){
      const prior=request.prior,mode=request.branch,now=env.now();
      const failure=message=>out(false,message+' No rule or approval changed.'+reminder);
      if(prior&&(prior!==conflictPreview.get(d)||prior.study!==d.study||prior.approved!==d.approved||
         !(now>=prior.at&&now-prior.at<120000))){
        if(conflictPreview.get(d)===prior)conflictPreview.delete(d);
        return failure('That preview changed or expired. Compare choices for a specific conflict again.');
      }
      if(mode==='close'){
        conflictPreview.delete(d);
        return out(true,'Simulated choices discarded. Your actual checklist is unchanged.'+reminder,view);
      }
      if(!prior)conflictPreview.delete(d);
      let pair=pairs[request.pair-1],edits=prior?.edits.slice()||[],pinned=prior?.pinned;
      if(!pair)return failure('No such conflict in the current document.');
      const related=pairs.filter(p=>p!==pair&&p.ids.some(n=>pair.ids.includes(n)));
      if(request.direction){
        const move=request.direction==='next'?related.find(p=>p.n>pair.n):related.filter(p=>p.n<pair.n).at(-1);
        if(!move)return failure('No linked conflict in that direction. Still on conflict '+pair.n+'.');
        pair=move;
      }
      const resultOf=changes=>{
        const answers={...d.answers};
        for(const [n,winner] of changes)answers[pairs[n-1].key]=String(winner);
        const result=study(s.text,{answers,means:d.means,drop:d.drop});
        const kept=new Set(result.rules.map(r=>r.id));
        const open=pairs.filter(p=>!answers[p.key]);
        const questions=result.asks.filter(a=>!a.id.startsWith('conflict-'));
        return {kept,open,answers,other:questions.length,questions};
      };
      const ids=values=>values.length?values.join(', '):'none';
      const describe=(p,r)=>'Conflict '+p.n+' • rules '+p.ids.join(' and ')+(r.answers[p.key]?' • keeping '+r.answers[p.key]:
        p.ids.every(n=>r.kept.has(n))?' • open':' • unanswered with an excluded rule');
      const lines=['Conflict '+pair.n+' • preview only. '+pair.reason];
      if(mode==='choose'){
        const current=Number(edits.filter(([n])=>n===pair.n).at(-1)?.[1]||pair.winner);
        const keep=request.keep==='other'?current&&pair.ids.find(id=>id!==current):
          request.keep==='first'?pair.ids[0]:request.keep==='second'?pair.ids[1]:request.keep;
        if(!pair.ids.includes(keep))return failure('Choose rule '+pair.ids.join(' or ')+'.');
        if(keep===current)return failure('That choice is already selected.');
        if(edits.length>=20)return failure('The preview holds 20 edits. Undo one or reset the conflict preview.');
        edits.push([pair.n,keep]);
        lines.push('Simulated keeping rule '+keep+'.');
      }
      if(mode==='undo'){
        if(!edits.length)return failure('No simulated choice to undo.');
        const [n]=edits.pop();pair=pairs[n-1];lines[0]='Undid the last simulated choice. Conflict '+n+' • '+pair.reason;
      }
      if(mode==='reset'){edits=[];lines.push('Reset to the actual review choices.');}
      if(mode==='pin'){
        const op=request.operation;
        if(op==='pin'&&pinned)return failure('A preview is already pinned. Say “replace pinned conflict preview” to overwrite that comparison point.');
        if(op!=='pin'&&!pinned)return failure('Pin a conflict preview first. The pin lasts only for this preview session.');
        if(op==='pin'||op==='replace'){
          pinned={pair:pair.n,edits:edits.slice()};
          lines.push('Pinned this simulation until the preview expires. Try another choice, then say “compare both previews” or “compare conflict previews”.');
        }else if(op==='drop'||op==='unpin'){
          pinned=null;
          lines.push('Removed the temporary pin. Current simulated choices retained.');
        }else if(op==='restore'||op==='swap'){
          const previous={pair:pair.n,edits};
          edits=pinned.edits.slice();pair=pairs[pinned.pair-1];
          if(op==='swap')pinned=previous;
          lines[0]=(op==='swap'?'Swapped current and pinned simulations.':'Restored the pinned simulation.')+' Conflict '+pair.n+' • '+pair.reason;
        }
      }
      if(mode==='basis'&&request.side&&request.side!=='both')attach(pair.ids[['first','left'].includes(request.side)?0:1]);
      else if(request.operation!=='filter')pair.ids.forEach(attach);
      const result=resultOf(edits);
      if(mode==='basis'){
        if(request.basis==='impact'){
          const choice=request.choice==='first'?pair.ids[0]:request.choice==='second'?pair.ids[1]:request.choice;
          if(choice&&!pair.ids.includes(choice))return failure('Choose rule '+pair.ids.join(' or ')+'.');
          for(const id of choice?[choice]:pair.ids){
            const affecting=pairs.filter(p=>p.ids.includes(id));
            const decisions=request.linked?affecting:[pair];
            const trial=resultOf([...edits,...decisions.map(p=>[p.n,id])]);
            const activeOpen=trial.open.filter(p=>p.ids.every(n=>trial.kept.has(n)));
            const blockers=affecting.filter(p=>trial.answers[p.key]&&Number(trial.answers[p.key])!==id);
            const changed=decisions.filter(p=>result.answers[p.key]&&Number(result.answers[p.key])!==id);
            lines.push('Trial • keep rule '+id+' in conflicts '+ids(decisions.map(p=>p.n))+'. '+(trial.kept.has(id)?'Retained.':'Still excluded by conflicts '+ids(blockers.map(p=>p.n))+'.'));
            if(changed.length)lines.push('Would override earlier choices in conflicts '+ids(changed.map(p=>p.n))+'.');
            lines.push('Unanswered with both rules retained • '+activeOpen.length+'. Unanswered involving an excluded rule • '+(trial.open.length-activeOpen.length)+'.');
            for(const p of activeOpen.slice(0,3))lines.push(describe(p,trial)+'.');
            lines.push('Other unanswered questions • '+trial.other+'.');
            for(const q of trial.questions.slice(0,3))lines.push(q.text);
            for(const p of [...blockers,...decisions,...activeOpen].slice(0,4))p.ids.forEach(attach);
          }
          lines.push('Separate trials only. Fewer questions do not establish the author’s intent. No simulated choices, rules or approvals changed.');
          return out(true,lines.join('\n')+reminder,view);
        }
        const explanation=explainDisagreement(request,pair,byId,full,d,line,result);
        if(explanation.error)return failure(explanation.error);
        if(!prior)conflictPreview.set(d,{at:now,pair:pair.n,study:d.study,approved:d.approved,edits,mode,page:0,pinned});
        else if(explanation.clause!=null)conflictPreview.set(d,{...prior,clause:explanation.clause});
        return out(true,[...lines,...explanation.lines,'No rule or approval changed.'].join('\n')+reminder,view);
      }
      let page=0;
      const summarize=r=>{
        const lost=[...active].filter(n=>!r.kept.has(n)),restored=[...r.kept].filter(n=>!active.has(n));
        return 'Newly excluded • '+ids(lost)+'. Restored • '+ids(restored)+'. '+r.open.length+' unanswered conflict'+(r.open.length===1?'':'s')+' and '+r.other+' other question'+(r.other===1?'':'s')+'.';
      };
      if(mode==='pin'&&['compare','trace','show','review','filter'].includes(request.operation)){
        const base=resultOf(pinned.edits),changed=pairs.filter(p=>Number(base.answers[p.key]||0)!==Number(result.answers[p.key]||0));
        const label=(p,r)=>r.answers[p.key]?'rule '+r.answers[p.key]:'unanswered';
        const changes=(from,to)=>[...from.kept].filter(id=>!to.kept.has(id));
        const citePair=p=>p.ids.forEach(attach);
        lines.push('Pinned at conflict '+pinned.pair+' • '+summarize(base));
        if(request.operation==='filter'){
          const group=request.filter;
          const selected=[...byId.keys()].filter(id=>{
            const before=base.kept.has(id),after=result.kept.has(id);
            return group.startsWith('excluded')?!before&&!after:group.startsWith('in both')?before&&after:
              group.includes('pinned')?before&&!after:!before&&after;
          });
          lines.push('Rules '+group+' • '+ids(selected)+'.');
          selected.slice(0,8).forEach(attach);
          if(selected.length>8)lines.push('The first eight matching sources are included. Trace any listed rule by number.');
        }else if(request.operation==='trace'){
          const id=request.rule;
          if(!byId.has(id))return failure('Choose a rule from this document reading.');
          attach(id);
          const involved=pairs.filter(p=>p.ids.includes(id));
          for(const [name,r] of [['Pinned',base],['Current',result]]){
            const lost=involved.filter(p=>r.answers[p.key]&&Number(r.answers[p.key])!==id);
            const open=involved.filter(p=>!r.answers[p.key]);
            lines.push(name+' • rule '+id+(r.kept.has(id)?' retained':' excluded')+'. Blocking conflicts • '+ids(lost.map(p=>p.n))+
              '. Unanswered conflicts involving it • '+ids(open.map(p=>p.n))+'.');
            for(const p of lost.slice(0,5)){
              lines.push('Conflict '+p.n+' keeps '+label(p,r)+' instead.');citePair(p);
            }
          }
        }else if(request.operation==='compare'){
          const added=changes(result,base),lost=changes(base,result);
          lines.push('Retained in both • '+ids([...base.kept].filter(id=>result.kept.has(id)))+'. Only pinned • '+ids(lost)+'. Only current • '+ids(added)+'.');
          lines.push('Unanswered conflicts • '+base.open.length+' pinned, '+result.open.length+' current.');
          if(!changed.length)lines.push('Both previews make the same choices.');
          else if(!added.length&&!lost.length)lines.push('The choices differ but the active rule numbers are identical.');
          for(const p of changed.slice(0,10)){
            lines.push('Conflict '+p.n+' • pinned '+label(p,base)+' → current '+label(p,result)+'.');citePair(p);
          }
          if(changed.length>10)lines.push('Other changed conflicts • '+ids(changed.slice(10).map(p=>p.n))+'.');
          lines.push('Say “trace rule '+pair.ids[0]+' across both previews” to see why it stayed or disappeared.');
        }else{
          const choices=new Map(pinned.edits);
          if(!choices.size)lines.push('The pin uses the actual choices without simulated changes.');
          for(const [n,winner] of choices){
            lines.push('Pinned conflict '+n+' → rule '+winner+(base.kept.has(winner)?' retained.':' excluded by another decision.'));
            citePair(pairs[n-1]);
          }
        }
      }else if(mode==='compare'||mode==='move'){
        for(const n of pair.ids){
          const trial=resultOf([...edits,[pair.n,n]]);
          lines.push('Keep rule '+n+' • '+summarize(trial)+(trial.kept.has(n)?'':' Another decision still excludes this rule.'));
        }
        lines.push('Say “what if I kept the first rule?” to explore that outcome.'+(pinned?' Compare it with “compare conflict previews”.':' Say “pin this conflict preview” to keep a temporary comparison point.'));
      }else if(mode==='related'||mode==='remaining'){
        const items=mode==='related'?related:result.open;
        if(request.movePage){
          if(prior.mode!==mode)return failure('Show '+(mode==='related'?'linked':'remaining')+' conflicts first.');
          page=prior.page+request.movePage;
          if(page<0||page*8>=items.length)return failure('No more conflicts in that direction. Your page is unchanged.');
        }
        lines.push((mode==='related'?'Directly linked':'Unanswered')+' conflicts • '+items.length+'.');
        for(const p of items.slice(page*8,page*8+8)){lines.push(describe(p,result));p.ids.forEach(attach);}
        if(items.length>8)lines.push('Page '+(page+1)+' of '+Math.ceil(items.length/8)+'. Say “'+
          (page*8+8<items.length?'next':'previous')+(mode==='related'?' linked':' remaining')+' conflicts”.');
      }else{
        lines.push(summarize(result));
        const pending=new Map(edits);
        for(const [n,winner] of pending){
          const blockers=pairs.filter(p=>p.ids.includes(winner)&&result.answers[p.key]&&Number(result.answers[p.key])!==winner);
          lines.push('Conflict '+n+' → rule '+winner+(blockers.length?' still excluded by conflicts '+ids(blockers.map(p=>p.n)):'')+'.');
        }
        if(mode==='active'||mode==='excluded'){
          const selected=[...byId.keys()].filter(n=>result.kept.has(n)===(mode==='active'));
          lines.push('Simulated '+mode+' rules • '+ids(selected)+'.');
          selected.slice(0,8).forEach(attach);
        }
      }
      conflictPreview.set(d,{at:prior?.at??now,pair:pair.n,study:d.study,approved:d.approved,edits,mode,page,pinned,
        clause:prior?.pair===pair.n?prior.clause:0});
      lines.push('No rule or approval changed. Source labels refer to the actual review.');
      return out(true,lines.join('\n')+reminder,view);
    }
    if(request.trace){
      const id=request.trace;
      if(!byId.has(id))return out(false,'No rule '+id+' in this document reading.'+reminder);
      attach(id);
      const reasons=['Rule '+id+' · text line '+line(byId.get(id))+(active.has(id)?' is still in the checklist.':' is excluded.')];
      if(d.drop?.includes(id))reasons.push('You explicitly dropped this rule.');
      for(const p of pairs.filter(p=>p.winner&&p.ids.includes(id)&&p.winner!==id)){
        attach(p.winner);
        reasons.push(p.reason+' You chose rule '+p.winner+(active.has(p.winner)?'.':', which is also excluded now.'));
      }
      return out(true,reasons.join('\n')+reminder,view);
    }
    const selected=pairs.filter(p=>(!request.pair||p.n===request.pair)&&(!request.from||p.n>=request.from)&&
      (request.conflicts==='all'||request.conflicts===(p.winner?'resolved':'open')));
    if(!selected.length)return out(!request.pair,request.pair?'No conflict '+request.pair+' in this review.'+reminder:
      'No matching conflicts detected by the supported rule checks.'+reminder,view);
    const lines=selected.slice(0,5).map(p=>{
      p.ids.forEach(attach);
      return 'Conflict '+p.n+' · lines '+p.ids.map(id=>line(byId.get(id))).join(' and ')+'. '+p.reason+
        (p.winner?' You chose rule '+p.winner+'.':' Still open.');
    });
    if(selected.length>5)lines.push('Showing 5 of '+selected.length+'. Say “show '+(request.conflicts==='all'?'':request.conflicts+' ')+'conflicts from '+selected[5].n+'” for the next group.');
    lines.push('Say “compare choices for conflict '+selected[0].n+'” to preview both outcomes.');
    return out(true,lines.join('\n')+reminder,view);
  }
  function sourceLocator(text){
    const starts=[0];
    for(const m of text.slice(0,MAX_TEXT).matchAll(/\r\n?|\n/g))starts.push(m.index+m[0].length);
    return r=>{
      if(!Number.isInteger(r.offset)||r.offset<0||r.offset>=text.length)return null;
      let lo=0,hi=starts.length;
      while(lo<hi){const mid=(lo+hi)>>1;if(starts[mid]<=r.offset)lo=mid+1;else hi=mid;}
      return lo;
    };
  }
  // A simultaneous requirement is a narrower question than whether the author
  // intended alternatives. Never drop rules or rewrite approval from this audit.
  // Rank only levels whose ordering follows from the same closed candles.
  // A longer rolling high cannot be lower, and a longer low cannot be higher.
  function candleBound(c){
    if(c.kind==='prev')return {source:'bars',rank:c.field==='close'?0:c.field==='high'?1:-1,op:c.op};
    if(c.kind==='breakout')return {source:'bars',rank:c.side==='high'?c.n:-c.n,op:c.op};
    if(c.kind==='level'||c.kind==='session_level'){
      const high=c.side==='high';
      return {source:c.kind+':'+(c.name||c.period),rank:high?1:-1,
        op:c.how==='sweep'?(high?'below':'above'):c.op};
    }
    return null;
  }
  function candleConflict(pattern,bound){
    if(bound?.source!=='bars')return null;
    const above=bound.op==='above';
    if(pattern.kind==='bar_shape'&&pattern.shape==='inside'&&(above?bound.rank>0:bound.rank<0))
      return 'An inside candle cannot close beyond the previous range or a wider range containing it.';
    if(pattern.kind==='engulfing'&&pattern.dir&&
        (pattern.dir==='bullish'?!above&&bound.rank<=0:above&&bound.rank>=0))
      return 'The engulfing close must clear the previous close in the opposite direction.';
    return null;
  }
  function incompatible(a,b){
    const rsi=c=>c.kind==='rsi_between'?[c.lo,c.hi,false]:
      ['rsi','rsi_cross'].includes(c.kind)&&Number.isFinite(c.v)?
        (c.op==='above'?[c.v,Infinity,true]:[-Infinity,c.v,true]):null;
    if(a.n===b.n){
      const x=rsi(a),y=rsi(b);
      if(x&&y){
        const lo=Math.max(x[0],y[0]),hi=Math.min(x[1],y[1]);
        if(lo>hi||lo===hi&&(x[2]||y[2]))return 'No RSI value meets both bounds. Above and below exclude equality.';
        if(a.kind==='rsi_cross'&&b.kind==='rsi_cross'&&a.op!==b.op)
          return 'The same RSI cannot cross upward and downward on one candle. The previous reading would need to be at or below the lower threshold and at or above the higher one.';
      }
    }
    const x=strictOrder(a),y=strictOrder(b);
    if(x&&y&&x[0]===y[1]&&x[1]===y[0])return 'The same two values must finish in opposite orders.';
    const first=candleBound(a),second=candleBound(b);
    if(first&&second&&first.source===second.source&&first.op!==second.op){
      const [lower,upper]=first.op==='above'?[first,second]:[second,first];
      if(lower.rank>=upper.rank)return 'The close must exceed a level at least as high as the level it must finish below.';
    }
    const clash=candleConflict(a,second)||candleConflict(b,first);
    if(clash)return clash;
    const direction=c=>['colour','engulfing'].includes(c.kind)&&c.dir;
    if(direction(a)&&direction(b)&&a.dir!==b.dir)return 'The same candle cannot close both above and below its open.';
    if(a.kind==='bar_shape'&&b.kind===a.kind&&a.shape!==b.shape)return 'A single candle cannot be both inside and outside the previous range.';
    if(a.kind==='time'&&b.kind===a.kind&&a.name===b.name&&!!a.not!==!!b.not)return 'The same session must be both active and inactive.';
    if(a.kind==='weekday'&&b.kind===a.kind&&!WEEK.some((_,i)=>[a,b].every(c=>c.days.includes(i)!==!!c.not)))return 'The allowed UTC weekdays do not overlap.';
    if(a.kind==='window'&&b.kind===a.kind&&a.zone&&a.zone===b.zone){
      if(!jointIntervals([a,b]).length)return 'The allowed times do not overlap in '+ZONE_NAME[a.zone]+' time. End times are excluded.';
    }
    return null;
  }
  function strictOrder(c){
      const avg=x=>x.type+' '+x.n;
      if([c.a,c.b].some(m=>m&&(!m.type||!Number.isInteger(m.n))))return null;
      let left='close',right;
      if(c.kind==='ma_ma'||c.kind==='ma_cross'){left=avg(c.a);right=avg(c.b);}
      else if(c.kind==='price_ma'||c.kind==='price_cross')right=avg(c.a);
      else if(c.kind==='slope'&&c.n){left=avg(c.a);right=left+' offset '+c.n;}
      else if(c.kind==='macd'){left='MACD';right=c.part==='zero'?'zero':'signal';}
      else if(c.kind==='prev')right='previous '+c.field;
      else if(c.kind==='level'||c.kind==='session_level')right=c.kind+' '+(c.name||c.period)+' '+c.side;
      else return null;
      const op=c.how==='sweep'?(c.side==='high'?'below':'above'):c.op;
      return op==='above'?[left,right]:op==='below'?[right,left]:null;
  }
  function jointIntervals(windows){
    const cuts=[...new Set([0,1440,...windows.flatMap(c=>[c.from,c.to])])].sort((a,b)=>a-b);
    const spans=[];
    for(let i=1;i<cuts.length;i++){
      const t=cuts[i-1];
      if(!windows.every(c=>(c.from<c.to?t>=c.from&&t<c.to:t>=c.from||t<c.to)!==!!c.not))continue;
      if(spans.at(-1)?.[1]===t)spans.at(-1)[1]=cuts[i];
      else spans.push([t,cuts[i]]);
    }
    return spans;
  }
  // Follow strict inequalities back to their origin. Keep an actual path
  // so the explanation can cite only conditions needed for the contradiction.
  function orderCycle(items){
    const outgoing=new Map();
    for(const item of items){
      const [from,to]=strictOrder(item.c)||[];
      if(!from)continue;
      if(!outgoing.has(from))outgoing.set(from,[]);
      outgoing.get(from).push({from,to,item});
    }
    const done=new Set(),path=[],active=new Map();
    function walk(node){
      if(active.has(node))return path.slice(active.get(node));
      if(done.has(node))return null;
      active.set(node,path.length);
      for(const e of outgoing.get(node)||[]){
        path.push(e);
        const loop=walk(e.to);
        if(loop)return loop;
        path.pop();
      }
      active.delete(node);done.add(node);
      return null;
    }
    for(const from of outgoing.keys()){
      const loop=walk(from);
      if(loop)return loop;
    }
    return null;
  }
  function jointReview(study,request,line,reminder){
    const {ids,omit,side,exit}=request;
    const group=study.rules.filter(r=>ids?ids.includes(r.id):(!r.side||r.side===side)&&(r.section==='exit')===exit);
    if(ids&&group.length!==ids.length||omit!=null&&!group.some(r=>r.id===omit))
      return out(false,'Choose distinct active rule numbers in this selection.'+reminder);
    if(new Set(group.map(r=>r.side).filter(Boolean)).size>1||new Set(group.map(r=>r.section==='exit')).size>1)
      return out(false,'Choose one direction and stage. Entries and exits can intentionally require different conditions.'+reminder);
    const rules=group.filter(r=>r.id!==omit);
    if(!rules.length)return out(false,'No active rules in this selection.'+reminder);
    if(request.minimize)return omissionReview(study,rules,request,line,reminder);
    const {notes,rows}=jointFindings(study,rules,line,omit);
    return out(true,notes.join('\n')+reminder,{rows,actions:[]});
  }
  function jointFindings(study,rules,line,omit){
    const entries=rules.flatMap(r=>r.conditions.map((c,i)=>({r,c,n:i+1})));
    const notes=['Simultaneous review of rules '+rules.map(r=>r.id).join(', ')+'.'+(omit?' Setting aside rule '+omit+' for this review only.':'')];
    const rows=[],ref=a=>'rule '+a.r.id+' condition '+a.n;
    const cores=[];
    function conflict(reason,core){
      cores.push({reason,ids:[...new Set(core.map(a=>a.r.id))],refs:core.map(ref)});
      notes.push(reason+' See '+core.map(ref).join(', ')+'.');
      for(const {r} of core)if(!rows.some(x=>x.id===r.id))rows.push({id:r.id,head:'Rule '+r.id+' · text line '+line(r),quote:r.quote,
        note:r.yours?'Your interpretation.':'Original document passage.'});
    }
    const groups=new Map(),windows=new Map(),days=[],missing=[];
    for(const a of entries){
      const {r,c}=a;
      if(c.kind==='window'&&!c.zone){missing.push(ref(a)+' needs a time zone');continue;}
      if([c.a,c.b].some(m=>m&&(!m.type||!Number.isInteger(m.n)||m.n<2||m.n>1000))){missing.push(ref(a)+' needs an average type or valid length');continue;}
      if(c.kind==='slope'&&!c.n){missing.push(ref(a)+' needs a lookback');continue;}
      if(c.kind==='rsi'&&c.v==null){missing.push(ref(a)+' needs an RSI threshold');continue;}
      if(c.kind==='window'){
        if(!windows.has(c.zone))windows.set(c.zone,[]);
        windows.get(c.zone).push(a);
      }else if(c.kind==='weekday')days.push(a);
      else{
        const key=CLOCKS.includes(c.kind)?'clock':r.frame||'';
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(a);
      }
    }
    for(const [frame,items] of groups){
      const where=frame==='clock'?'Session':frame?FRAME_NAME(frame):'Same chart interval';
      const loop=orderCycle(items);
      if(loop)conflict(where+' • '+[loop[0].from,...loop.map(e=>e.to)].join(' > ')+'. A value cannot be greater than itself.',loop.map(e=>e.item));
      else{
        outer:for(let i=0;i<items.length;i++)for(let j=0;j<i;j++){
          const reason=incompatible(items[i].c,items[j].c);
          if(reason){conflict(where+' • '+reason,[items[j],items[i]]);break outer;}
        }
      }
    }
    // Reduce an empty intersection to an irreducible set. One deletion
    // pass suffices because removing constraints can only widen the result.
    function intersection(items,allowed,title){
      const common=allowed(items);
      if(common.length){notes.push(title+' in common • '+common.join(', ')+'.');return;}
      let core=items;
      for(const item of items){
        const smaller=core.filter(a=>a!==item);
        if(!allowed(smaller).length)core=smaller;
      }
      conflict('No '+title+' in common.',core);
    }
    if(days.length)intersection(days,items=>WEEK.filter((_,i)=>items.every(({c})=>c.days.includes(i)!==!!c.not)),'UTC weekdays');
    for(const [zone,items] of windows)intersection(items,list=>jointIntervals(list.map(a=>a.c)).map(([a,b])=>clockOf(a)+'–'+clockOf(b)),ZONE_NAME[zone]+' times');
    if(windows.size)notes.push('End times excluded. Different time zones are reviewed separately.');
    if(missing.length)notes.push('Unresolved • '+missing.join('. ')+'.');
    if(study.cannot.length||rules.some(r=>r.unchecked.length))notes.push('Some wording still needs manual review.');
    notes.push(cores.length?'These rules may describe alternatives. Showing one example per conflicting group.':'No supported contradiction found. This does not prove compatibility.');
    notes.push('No rules changed.');
    return {notes,rows,cores};
  }
  function omissionReview(study,rules,request,line,reminder){
    const {keep,pair,move,follow}=request,unchanged='Hypothetical only. No rule or approval changed.';
    let {option}=request;
    const view={rows:[],actions:[]};
    const reply=(ok,parts)=>out(ok,[...parts,unchanged].join('\n')+reminder,view);
    const locked=new Set(keep),all=rules.map(r=>r.id);
    if(locked.size!==keep.length||keep.some(n=>!all.includes(n)))
      return reply(false,['Choose distinct rules to keep from '+all.join(', ')+'.']);
    const include=ids=>{
      view.rows=rules.filter(r=>ids.includes(r.id)).map(r=>({id:r.id,head:'Rule '+r.id+' · text line '+line(r),
        quote:r.quote,note:(locked.has(r.id)?'Kept in every option. ':'')+(r.yours?'Your interpretation.':'Original document passage.')}));
    };
    const title=request.side+(request.exit?' exits':' entries');
    const notes=['Checking '+title+' • rules '+all.join(', ')+'.'+(keep.length?' Keep '+keep.join(', ')+'.':'')];
    const check=skip=>jointFindings(study,rules.filter(r=>!skip.includes(r.id)),line);
    const initial=check([]);
    if(!initial.cores.length)return reply(true,[...notes,'No omission needed for the supported checks.',...initial.notes.slice(1,-1)]);
    if(keep.length){
      const protectedReview=check(all.filter(id=>!locked.has(id)));
      if(protectedReview.cores.length){
        view.rows=protectedReview.rows;
        return reply(false,[...notes,'The rules you want to keep conflict on their own.',...protectedReview.notes.slice(1,-1)]);
      }
    }
    // Every valid omission must intersect each conflict witness. Explore
    // these branches by depth so the first solutions use the fewest rules.
    const queue=[[]],seen=new Set(['']),solutions=[];
    let truncated=false;
    for(let i=0;i<queue.length;i++){
      const skip=queue[i];
      if(solutions.length&&skip.length>solutions[0].length)break;
      const report=i?check(skip):initial;
      if(!report.cores.length){solutions.push(skip);continue;}
      if(solutions.length)continue;
      const choices=report.cores.map(c=>c.ids.filter(id=>!locked.has(id))).sort((a,b)=>a.length-b.length)[0];
      for(const id of choices){
        if(skip.length+1>=rules.length)continue;
        const next=[...skip,id].sort((a,b)=>a-b),key=next.join(',');
        if(seen.has(key))continue;
        if(queue.length>=384){truncated=true;break;}
        queue.push(next);seen.add(key);
      }
      if(truncated)break;
    }
    if(truncated||!solutions.length){
      view.rows=initial.rows;
      return reply(false,[...notes,truncated?'Search limit reached. No minimum established. Try keeping specific rules.':
        'Every nonempty selection still has a supported conflict.',...initial.notes.slice(1,-1)]);
    }
    if(move){
      const current=follow.option;
      option=move==='first'?1:move==='last'?solutions.length:move==='next'?(current??0)+1:(current??solutions.length+1)-1;
    }
    if(option!=null&&!(option>=1&&option<=solutions.length))return reply(false,['Choose an omission option from 1 to '+solutions.length+'.']);
    request.focus={option,pair:pair||follow?.pair};
    const common=solutions[0].filter(n=>solutions.every(s=>s.includes(n)));
    notes.push('Minimum rules set aside • '+solutions[0].length+'. Options • '+solutions.length+'.',
      'Set aside in every minimum option • '+(common.join(', ')||'none')+'.');
    if(pair){
      if(pair[0]===pair[1]||pair.some(n=>!solutions[n-1]))
        return reply(false,['Choose two different options from 1 to '+solutions.length+'.']);
      const [a,b]=pair.map(n=>solutions[n-1]),list=ids=>ids.join(', ')||'none';
      notes.push('Both set aside • '+list(a.filter(n=>b.includes(n)))+'.',
        'Both retain • '+list(all.filter(n=>!a.includes(n)&&!b.includes(n)))+'.');
      for(const [i,skip] of [a,b].entries()){
        const other=i?a:b;
        notes.push('Only option '+pair[i]+' sets aside • '+list(skip.filter(n=>!other.includes(n)))+'.');
        const detail=check(skip).notes.slice(1,-2);
        if(detail.length)notes.push('Option '+pair[i]+' • '+detail.join(' '));
      }
      include([...new Set([...a,...b])]);
      notes.push('Say “explain the first one” or “explain the second one” to inspect a choice.');
    }else if(request.filter!=null){
      const n=request.filter;
      if(!all.includes(n))return reply(false,['Choose an active rule from '+all.join(', ')+'.']);
      const matches=solutions.flatMap((s,i)=>s.includes(n)!==request.retain?[i+1]:[]);
      include([n]);
      notes.push('Options that '+(request.retain?'keep':'set aside')+' rule '+n+' • '+(matches.join(', ')||'none')+'.');
    }else if(option==null){
      const examples=solutions.slice(0,8);
      examples.forEach((s,i)=>notes.push('Option '+(i+1)+' • set aside '+s.join(', ')+'.'));
      include([...new Set(examples.flat())]);
      if(solutions.length>8)notes.push('Showing the first eight. Ask for any option by number.');
      notes.push('Try “explain omission option one for '+title+(keep.length?' keeping rules '+keep.join(', '):'')+'”.',
        'Only supported contradictions were checked. Other wording and missing settings may still prevent a match.');
    }else{
      const skip=solutions[option-1],remaining=check(skip),sources=new Set(skip);
      notes.push('Option '+option+' • set aside '+skip.join(', ')+'.',...remaining.notes.slice(0,-1));
      if(request.remaining){
        const retained=all.filter(n=>!skip.includes(n));
        notes.push('Retained rules • '+retained.join(', ')+'.');
        include(retained);
        return reply(true,notes);
      }
      if(request.restore!=null){
        if(!skip.includes(request.restore))return reply(false,['Option '+option+' only sets aside '+skip.join(', ')+'.']);
        sources.clear();
      }
      for(const id of skip){
        if(request.restore!=null&&request.restore!==id)continue;
        const witness=check(skip.filter(n=>n!==id)).cores[0];
        if(!witness)continue;
        notes.push('Restoring rule '+id+' • '+witness.reason+' See '+witness.refs.join(', ')+'.');
        witness.ids.forEach(n=>sources.add(n));
      }
      include([...sources]);
    }
    return reply(true,notes);
  }
  // Hypotheses never touch the approved rule list, its condition numbers or
  // the chart. Count the original pairs once and partition them by scope.
  function compatibilityTrial(q,id){
    const rank=/^which (rule|condition) (?:is involved in|appears in|has) (?:the )?most (?:rule )?(?:conflicts|incompatibilities)$/.exec(q);
    if(rank)return {rank:rank[1]};
    const m=/^(check (?:rule )?compatibility|show (?:remaining|affected) (?:rule )?conflicts|what (?:changes|happens) if (?:we|i) (?:ignore|skip|set aside)|what if (?:we|i) (?:ignore|skip|set aside)) (without |for |only for )?(?:condition ([1-9]\d?|[a-z]+) (?:of|in) )?rules? (.+?)(?: from ([1-9]\d{0,5}))?$/.exec(q);
    if(!m)return null;
    if(m[1].startsWith('what')?!!m[2]:!m[2])return null;
    const only=m[2]?.includes('for');
    if(only&&(m[3]||m[1].startsWith('show')))return null;
    const tokens=m[4].split(/, (?:and )?| and /).map(v=>v.replace(/^rule /,''));
    if(tokens.some(t=>!/^(?:[1-9]\d{0,2}|[a-z]+)$/.test(t)))return null;
    const ids=tokens.map(id),part=m[3]?id(m[3]):null;
    if(ids.some(n=>!n)||part===0||part&&ids.length!==1||new Set(ids).size!==ids.length)return {invalid:true};
    const label=part?'condition '+part+' in rule '+ids[0]:(ids.length===1?'rule ':'rules ')+ids.join(', ');
    return {ids,part,only,affected:m[1].startsWith('show affected'),label,start:Number(m[5])||1};
  }
  function compatibilityReview(rules,request,line,reminder){
    const ids=request.ids,chosen=ids?rules.filter(r=>ids.includes(r.id)):rules;
    if(ids&&chosen.length!==ids.length)return out(false,'Choose distinct active rule numbers.'+reminder);
    const trial=request.trial;
    if(trial&&(trial.invalid||trial.ids?.some(n=>!rules.some(r=>r.id===n&&(!trial.part||r.conditions[trial.part-1])))))
      return out(false,'Choose distinct active rule numbers or one condition in one rule. Nothing changed.'+reminder);
    const rows=[],notes=[],start=trial?.start||request.start||1;
    const counts=new Map();
    let baseline=0,scoped=0;
    const included=(r,i)=>trial.ids.includes(r.id)&&(!trial.part||trial.part===i+1);
    const cite=r=>{
      if(!rows.some(row=>row.id===r.id))rows.push({id:r.id,head:'Rule '+r.id+' · text line '+line(r),quote:r.quote,note:r.yours?'Your interpretation.':'Original document passage.'});
    };
    let total=0,examined=0;
    for(const x of chosen)for(const y of chosen){
      if(y.id<x.id||ids?.length===2&&x===y||(x.section==='exit')!==(y.section==='exit')||x.side&&y.side&&x.side!==y.side)continue;
      x.conditions.forEach((a,i)=>y.conditions.forEach((b,j)=>{
        if(x===y&&j<=i)return;
        const clocks=CLOCKS.includes(a.kind)&&CLOCKS.includes(b.kind);
        if(!clocks&&x.frame!==y.frame)return;
        examined++;
        const reason=incompatible(a,b);
        if(trial){
          if(reason)baseline++;
          if(trial.rank){
            if(!reason)return;
            const endpoints=x===y&&trial.rank==='rule'?[[x,i]]:[[x,i],[y,j]];
            for(const [r,n] of endpoints){
              const key='Rule '+r.id+(trial.rank==='condition'?' condition '+(n+1):'');
              counts.set(key,{r,count:(counts.get(key)?.count||0)+1});
            }
            return;
          }
          const touches=included(x,i)||included(y,j);
          if(trial.only?!(included(x,i)&&included(y,j)):trial.affected?!touches:touches)return;
          scoped++;
        }
        if(!reason||++total<start||notes.length>=4)return;
        const where=clocks?'clock':x.frame?FRAME_NAME(x.frame):'same chart interval';
        notes.push(total+'. Rule '+x.id+' condition '+(i+1)+' and rule '+y.id+' condition '+(j+1)+' · '+where+' — '+label(a)+' against '+label(b)+'. '+reason);
        cite(x);cite(y);
      }));
    }
    if(!examined)return out(false,'No comparable pair. Use conditions for the same direction, stage and timeframe.'+reminder);
    if(trial?.rank){
      if(!baseline)return out(true,'No supported contradictions to rank. This does not prove compatibility.');
      const peak=Math.max(...Array.from(counts.values(),v=>v.count));
      const leaders=[...counts].filter(([,v])=>v.count===peak);
      for(const [,v] of leaders.slice(0,6))cite(v.r);
      const names=leaders.slice(0,6).map(([k])=>k).join(', ')+(leaders.length>6?' and '+(leaders.length-6)+' more tied':'');
      return out(true,names+' — each occurs in '+peak+' of '+baseline+' incompatible pairs. Each pair counts once per '+trial.rank+
        '. This measures involvement, not which requirement is wrong. No rules changed.\nTry “check compatibility without rule '+leaders[0][1].r.id+'”.',{rows,actions:[]});
    }
    if(trial){
      if(start>Math.max(1,total))return out(false,'Only '+total+' conflicts in this selection. Start at 1.');
      const title=trial.only?'Only '+trial.label:trial.affected?'Affected by setting aside '+trial.label:'Without '+trial.label;
      const lines=['Hypothetical review. No rules changed.',title+' — '+total+' of '+baseline+' incompatible pairs.'];
      if(!trial.only)lines.push((trial.affected?baseline-total:total)+' would remain. '+(trial.affected?total:baseline-total)+' involve the omitted requirements.');
      if(!scoped)lines.push('No comparable pair in this selection.');
      lines.push(...notes,'Only supported simultaneous checks are compared. Alternatives may be intentional. A clear list does not prove compatibility.');
      const command=(trial.affected?'show affected conflicts without ':trial.only?'check compatibility for ':'check compatibility without ')+trial.label;
      if(start+notes.length<=total)lines.push('Say “'+command+' from '+(start+notes.length)+'” for more.');
      if(!trial.only&&!trial.affected&&baseline>total)lines.push('Say “show affected conflicts without '+trial.label+'” to inspect the omitted pairs.');
      return out(true,lines.join('\n'),{rows,actions:[]});
    }
    if(!total)return out(true,'No contradiction found by the supported pair checks. This does not establish that all conditions can pass together. Try “check joint compatibility for long entries” for chains and shared times.'+reminder);
    if(!notes.length)return out(false,'There are '+total+' incompatible pairs. Choose a starting number from 1 to '+total+'.'+reminder);
    const more=start+notes.length;
    return out(true,['These requirements cannot hold at once. They may be deliberate alternatives. No rules changed.',...notes,
      ...(more<=total?['Say “show incompatible conditions from '+more+'” for more.']:[])].join('\n')+reminder,{rows,actions:[]});
  }
  const passageIndexes=new WeakMap();
  function passageIndex(d,text){
    if(passageIndexes.has(d.study))return passageIndexes.get(d.study);
    const rules=new Map(d.study.rules.map(r=>[r.offset,r])),skipped=new Map(d.study.cannot.map(r=>[r.offset,r])),manual=new Set(d.study.manage.map(r=>r.offset));
    const omitted=new Map();
    if(d.drop.length||Object.keys(d.answers).some(k=>k.startsWith('conflict-'))){
      const answers=Object.fromEntries(Object.entries(d.answers).filter(([k])=>!k.startsWith('conflict-')));
      for(const r of study(text,{answers,means:d.means}).rules)if(!rules.has(r.offset))omitted.set(r.offset,r);
    }
    const entries=sentences(text.slice(0,MAX_TEXT)).map((item,i)=>{
      const rule=rules.get(item.offset),statement=skipped.get(item.offset),excluded=omitted.get(item.offset);
      const kind=rule?rule.yours?'interpreted':'active':excluded?'excluded':statement?'skipped':manual.has(item.offset)?'management':'other';
      return {item,i,rule,statement,kind,excluded};
    });
    passageIndexes.set(d.study,entries);
    return entries;
  }
  function passageReview(s,request,line,reminder,env){
    const d=s.draft,study=d.study,previous=d.passage;
    const fail=text=>out(false,text+reminder);
    if(request.passage!=='find'&&request.passage!=='anchor'&&study!==previous?.study)
      return fail('The rule list changed. Search the strategy again.');
    const fold=v=>v.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
    const phrase=request.passage==='find'?fold(request.phrase).replace(/^["“](.+)["”]$/,'$1'):request.passage==='anchor'?'':previous.phrase;
    if(request.passage==='find'&&(!/[\p{L}\p{N}]/u.test(phrase)||phrase.length>100))return fail('Give a short word or phrase to find in the strategy.');
    const entries=passageIndex(d,s.text);
    const hits=entries.filter(x=>!phrase||fold(x.item.quote).includes(phrase));
    if(!hits.length)return fail('No matching passage in the reviewed strategy text.'+(study.truncated?' Only the first '+MAX_TEXT+' characters were reviewed.':'')+' The previous selection is unchanged.');
    const filter=request.filter||(['find','anchor'].includes(request.passage)?'all':previous.filter);
    const outcome=request.outcome||(['find','anchor','filter','pair','recurring'].includes(request.passage)?null:previous?.outcome);
    const measured=outcome||['evidence','distribution','delta'].includes(request.passage)||['actual','impact','blocked','sensitivity'].includes(request.mode);
    const check=s.lastCheck,now=env.now();
    if(measured&&(!d.approved||!usableCheck(env,check,now)))
      return fail('I need a recent check of this approved strategy on the same chart. Say “check my strategy” after approval. Say “all source matches” to browse the text alone.');
    const priorCheck=measured&&check.previous;
    const comparing=request.passage==='distribution'?request.changes:
      ['changed','unchanged','newly passing','newly failing'].includes(outcome)||request.passage==='delta';
    if(comparing&&(!priorCheck||now<priorCheck.at||now-priorCheck.at>=300000))
      return fail('I need two checks of this strategy on the same chart within five minutes. Say “check again”.');
    const index=report=>new Map(report?.result.rows.map(row=>[row.id,row]));
    const latest=index(measured?check:null),earlier=index(comparing?priorCheck:null);
    const status=row=>!row?'unchecked':({'met':'passed','not met':'failed','partly met':'partial','unknown':'unknown'})[row.status];
    const rowFor=(x,table=latest)=>x.rule&&table.get(x.rule.id);
    const fits=x=>{
      if(!outcome)return true;
      const row=rowFor(x),before=rowFor(x,earlier);
      if(outcome==='stale')return !!row?.stale;
      if(!comparing)return status(row)===outcome;
      if(!row||!before)return false;
      if(outcome==='newly passing')return row.status==='met'&&before.status!=='met';
      if(outcome==='newly failing')return row.status==='not met'&&before.status!=='not met';
      return outcome==='changed'?row.status!==before.status:row.status===before.status;
    };
    if(request.passage==='distribution'){
      const counts={passed:0,failed:0,unknown:0,partial:0,unchecked:0};
      for(const x of hits)counts[status(rowFor(x))]++;
      const notes=['Last check on '+check.result.market.toUpperCase()+' · all '+hits.length+' matching passages in the reviewed text.',
        Object.entries(counts).map(([key,n])=>n+' '+key).join(', ')+'.'];
      if(request.changes){
        const changes=hits.flatMap((x,i)=>{
          const a=rowFor(x,earlier),b=rowFor(x);
          return a&&b&&a.status!==b.status?['Match '+(i+1)+' · '+a.status+' → '+b.status]:[];
        });
        notes.push(changes.length+' changed rule statuses.',...changes.slice(0,12));
        if(changes.length>12)notes.push('Say “first changed source match” to walk through every change.');
      }
      for(const key of ['passed','failed','partial','unknown','unchecked']){
        const ids=hits.flatMap((x,i)=>status(rowFor(x))===key?[i+1]:[]);
        if(ids.length)notes.push(key+' · source matches '+ids.slice(0,12).join(', ')+(ids.length>12?' and '+(ids.length-12)+' more':'')+'.');
      }
      const stale=hits.filter(x=>rowFor(x)?.stale).length;
      if(stale)notes.push(stale+' based on old candles. Check the feed before relying on them.');
      if(counts.unchecked)notes.push('Unchecked passages have no active result. They are separate from rules with missing data.');
      if(study.truncated)notes.push('Only the first '+MAX_TEXT+' characters were reviewed.');
      return out(true,notes.join('\n')+'\nYour selection is unchanged. Try “first failed source match”.'+reminder);
    }
    const rows=[];
    if(request.passage==='recurring'){
      // Count a requirement once per matched passage, even when the same
      // sentence repeats it. Keep separate sides, exits and frame scopes.
      const grouped=new Map();
      hits.forEach((x,i)=>{
        const r=x.rule;
        if(!r)return;
        r.conditions.forEach((c,j)=>{
          const name=label(c);
          if(name.includes('?'))return;
          const frame=CLOCKS.includes(c.kind)?'clock':r.frame?FRAME_NAME(r.frame):'chart interval';
          const scope=[r.section==='exit'?'exit':'entry',r.side||'unspecified side',frame].join(' · ');
          const key=JSON.stringify([scope,c.kind,name]);
          if(!grouped.has(key))grouped.set(key,{name,scope,uses:[]});
          const group=grouped.get(key);
          if(group.uses.at(-1)?.x===x)group.uses.at(-1).parts.push(j);
          else group.uses.push({x,match:i+1,parts:[j]});
        });
      });
      const groups=[...grouped.values()].filter(g=>g.uses.length>1).sort((a,b)=>b.uses.length-a.uses.length);
      if(!groups.length)return fail('No resolved check label repeats across active matching passages with the same side, decision and interval.');
      const held=previous.repeated,mode=request.mode;
      const move=(v,n,i)=>v==='first'?0:v==='last'?n-1:v==='next'?(i??-1)+1:v==='previous'?(i??n)-1:i;
      let pos=mode==='list'?0:mode==='select'?(request.number!==undefined?request.number-1:move(request.move,groups.length,held?.pos)):held?.pos;
      const failed=u=>u.parts.some(j=>rowFor(u.x)?.parts[j]?.met===false);
      const notes=['Across all '+hits.length+' source matches · '+groups.length+' repeated check label'+(groups.length===1?'':'s')+'.'];
      if(mode==='sensitivity'){
        // Isolate a single requirement across the matching passages. No
        // hypothetical value is written back into the actual scenario.
        const prior=held?.sensitivity;
        if(request.move&&prior?.check!==check)return fail('The checked evidence changed. Compare the repeated check again.');
        const assume=request.assume||(request.move?prior.assume:'both');
        const evaluate=u=>{
          const row=rowFor(u.x),parts=row?.parts||[],selected=new Set(u.parts);
          const missing=u.parts.some(j=>parts[j]?.met==null);
          const fixed=parts.filter((_,i)=>!selected.has(i));
          const blocked=fixed.filter(p=>p.met===false),unknown=fixed.filter(p=>p.met==null);
          const unavailable=!row||missing||row.stale;
          const force=met=>unavailable?null:ruleStatus(parts.map((p,j)=>selected.has(j)?{...p,met}:p),row.unchecked);
          const pass=force(true),lose=force(false);
          const uncertain=unavailable||!!unknown.length||!!row.unchecked.length;
          const sensitive=!uncertain&&pass!==lose;
          const affected=sensitive&&(assume==='both'||row.status!==(assume==='passed'?pass:lose));
          return {u,row,pass,lose,blocked,unknown,missing,uncertain,sensitive,affected};
        };
        if(request.rank){
          const counts=groups.map(group=>group.uses.map(evaluate).filter(e=>e.sensitive).length),best=Math.max(...counts);
          if(!best)return fail('No repeated check alone changes a complete rule result here. Other failures or incomplete evidence may remain.');
          pos=counts.indexOf(best);
          const tied=counts.flatMap((v,i)=>v===best?[i+1]:[]);
          notes.push('Largest effect · '+best+' comparable passages. Repeated checks '+tied.join(', ')+(tied.length>1?' tie. Showing the first.':'.'));
        }else if(request.number!==undefined)pos=request.number-1;
        const group=groups[pos];
        if(!group)return fail('Choose a repeated check from 1 to '+groups.length+'. Your selection is unchanged.');
        const cases=group.uses.map(evaluate);
        const ids=xs=>xs.map(e=>e.u.match).join(', ')||'none';
        notes.push('Repeated check '+(pos+1)+' · '+group.scope+' · '+group.name+'.',
          'Hypothetical on '+check.result.market.toUpperCase()+' · '+(assume==='both'?'pass versus fail':'assume it '+assume)+' in matching passages only. Other conditions use the recorded check.');
        const filters={sensitive:e=>e.sensitive,blocked:e=>!!e.blocked.length,uncertain:e=>e.uncertain,
          affected:e=>e.affected,unaffected:e=>!e.uncertain&&!e.affected};
        const affected=cases.filter(filters.affected);
        notes.push(affected.length+' of '+cases.length+' would change with complete evidence · matches '+ids(affected)+'.',
          'Other failed checks · '+ids(cases.filter(filters.blocked))+'. Missing, manual or old evidence · '+ids(cases.filter(filters.uncertain))+'. These lists can overlap.');
        const subset=request.move?request.subset||prior.subset:affected.length?'affected':cases[0].uncertain?'uncertain':'unaffected';
        const candidates=cases.filter(filters[subset]);
        const selected=request.move==='first'?candidates[0]:request.move==='last'?candidates.at(-1):
          request.move==='next'?candidates.find(e=>e.u.match>(prior.match??0)):
          request.move==='previous'?candidates.slice().reverse().find(e=>e.u.match<(prior.match??Infinity)):
          request.move?candidates.find(e=>e.u.match===prior.match):affected[0]||cases[0];
        if(!selected)return fail('No '+subset+' match there. Your selection is unchanged.');
        const {u,row,pass,lose,blocked,unknown,missing}=selected;
        notes.push('Match '+u.match+' · rule '+u.x.rule.id+' · recorded '+(row?.status||'unchecked')+'.');
        if(pass!==null)notes.push('If passed → '+pass+'. If failed → '+lose+'.');
        else notes.push('No substitution for '+(!row?'an unchecked passage':row.stale?'an old candle':'a missing reading')+'.');
        if(row){
          if(!missing)notes.push(...u.parts.map(i=>explainPart(row.parts[i])));
          if(blocked.length)notes.push('Still blocked by '+blocked.map(p=>p.label).join(', ')+'.');
          if(unknown.length)notes.push('Missing readings · '+unknown.map(p=>p.label).join(', ')+'.');
          if(row.unchecked.length)notes.push('Manual wording still needs review.');
        }
        add(u.x,'Match '+u.match);
        if(study.truncated)notes.push('Only the first '+MAX_TEXT+' characters were reviewed.');
        notes.push('Matches can share the same candle. No changes to the strategy, actual check or working scenario. Try “first affected match” or “first uncertain match”.');
        d.passage={...previous,repeated:{pos,occurrence:group.uses.indexOf(u),sensitivity:{check,assume,subset,match:u.match}}};
        return out(true,notes.join('\n')+reminder,{rows,actions:[]});
      }
      if(mode==='blocked'){
        const counts=groups.map(g=>g.uses.filter(failed).length),most=Math.max(...counts);
        if(!most)return fail('No repeated check recorded a failure. Missing readings do not count as passes.');
        pos=counts.indexOf(most);
        const tied=counts.flatMap((n,i)=>n===most?[i+1]:[]);
        notes.push('Most affected passages · '+most+'. Repeated check'+(tied.length===1?' ':'s ')+tied.join(', ')+'.');
      }
      const g=groups[pos];
      if(!g)return fail('Choose a repeated check from 1 to '+groups.length+'. Your selection is unchanged.');
      const describe=(group,i)=>'Repeated check '+(i+1)+' · '+group.scope+' · '+group.name+' · matches '+group.uses.map(u=>u.match).join(', ')+'.';
      const occurrence=mode==='context'?move(request.move,g.uses.length,held?.occurrence):mode==='impact'?held?.occurrence:undefined;
      if(mode==='list'){
        notes.push(...groups.slice(0,8).map(describe));
        if(groups.length>8)notes.push('Showing the first eight. Ask for any repeated check by number.');
      }else notes.push(describe(g,pos));
      if(mode==='context'){
        const use=g.uses[occurrence];
        if(!use)return fail('No occurrence there. Your selection is unchanged.');
        notes.push('Occurrence '+(occurrence+1)+' of '+g.uses.length+' · source match '+use.match+' · rule '+use.x.rule.id+'.');
        add(entries[use.x.i-1],'Before');add(use.x,'Selected');add(entries[use.x.i+1],'After');
      }else if(measured){
        notes.push('Actual check on '+check.result.market.toUpperCase()+' · hypothetical changes excluded.');
        let alone=0,combined=0,unknown=0;
        for(const u of g.uses){
          const row=rowFor(u.x),part=row?.parts[u.parts[0]],other=row?.parts.filter((p,i)=>!u.parts.includes(i))||[];
          const more=other.filter(p=>p.met===false).map(p=>p.label);
          const caveat=!row||row.stale||row.unchecked.length||other.some(p=>p.met==null);
          if(part?.met==null)unknown++;
          if(failed(u)){if(more.length)combined++;else if(!caveat)alone++;}
          notes.push('Match '+u.match+' · '+(part?explainPart(part):'unchecked')+
            (more.length?' · also failed '+more.join(', '):'')+(row?.stale?' · old candle':'')+
            (row?.unchecked.length?' · manual wording remains':'')+(other.some(p=>p.met==null)?' · other data missing':'')+'.');
        }
        notes.push(alone+' sole failures with complete evidence, '+combined+' alongside other failures, '+unknown+' missing readings for this check. Counts can share the same candle.');
      }else{
        for(const use of g.uses.slice(0,4))add(use.x,'Match '+use.match);
        if(g.uses.length>4)notes.push('First four sources shown. Walk through the occurrences to read the rest.');
      }
      if(study.truncated)notes.push('Only the first '+MAX_TEXT+' characters were reviewed.');
      notes.push('Try “next repeated check”, “first occurrence of that check” or “what if that repeated check passed?”.');
      d.passage={...previous,repeated:{pos,occurrence}};
      return out(true,notes.join('\n')+reminder,{rows,actions:[]});
    }
    if(request.passage==='pair'){
      // Number matches against the complete search, even after a status filter.
      // Keep the original selection separate so an ordinary "next" still works.
      let pair=request.numbers||previous.pair?.slice();
      if(request.relative){
        const left=hits.findIndex(x=>x.i===previous.i)+1;
        const right=({next:left+1,previous:left-1,first:1,last:hits.length})[request.relative]??ruleNumbers.indexOf(request.relative)+1;
        pair=[left,Number(request.relative)||right];
      }
      const slot=v=>['first','left'].includes(v)?0:1;
      if(request.keep&&pair)pair[1-slot(request.keep)]=request.replace;
      if(request.mode==='swap'&&pair)pair.reverse();
      if(!pair||pair[0]===pair[1]||pair.some(n=>!Number.isInteger(n)||!hits[n-1]))
        return fail(hits.length<2?'This search has only one match. Try a broader phrase.':'Choose two different source matches from 1 to '+hits.length+'. Your selection is unchanged.');
      const [left,right]=pair.map(n=>hits[n-1]),a=left.rule,b=right.rule;
      const notes=['Source matches '+pair.join(' and ')+' of '+hits.length+' · '+(d.approved?'approved rules':'draft rules')+'.'];
      const tag=i=>(i?'Right':'Left')+' · match '+pair[i];
      if(request.context){
        const i=slot(request.context),x=i?right:left;
        add(entries[x.i-1],'Before');add(x,tag(i));add(entries[x.i+1],'After');
        notes.push(tag(i)+' · context at extracted line '+line(x.item)+'.');
      }else{
        [left,right].forEach((x,i)=>{
          add(x,tag(i));
          const r=x.rule;
          if(!r){notes.push(tag(i)+' · '+x.kind+' · no active check.');return;}
          notes.push(tag(i)+' · rule '+r.id+' · '+r.section+' · '+(r.side||'no single side')+' · '+(r.frame?FRAME_NAME(r.frame):'no fixed interval')+
            (r.yours?' · your interpretation':'')+(r.unchecked.length?' · manual review still needed':'')+'.');
        });
        if(request.mode==='actual'){
          notes.push('Last actual check on '+check.result.market.toUpperCase()+' · hypothetical changes excluded.');
          [left,right].forEach((x,i)=>{
            const row=rowFor(x);
            notes.push(tag(i)+' · '+(row?row.status.toUpperCase()+(row.at?' · candle of '+stamp(row.at):'')+(row.stale?' · old candle':''):'unchecked')+'.');
            if(row)notes.push(...row.parts.map(explainPart));
          });
        }else if(a&&b){
          const sameScope=(a.section==='exit')===(b.section==='exit')&&(!a.side||!b.side||a.side===b.side);
          const aligned=(x,y)=>a.frame===b.frame||CLOCKS.includes(x.kind)&&CLOCKS.includes(y.kind);
          const used=new Set(),common=[],different=[],conflicts=[];
          for(const [i,x] of a.conditions.entries()){
            const j=b.conditions.findIndex((y,n)=>!used.has(n)&&aligned(x,y)&&x.kind===y.kind&&label(x)===label(y)&&!label(x).includes('?'));
            if(j>=0){used.add(j);common.push('Left '+(i+1)+' = right '+(j+1)+' · '+label(x));}
            else different.push('Left only · '+(i+1)+' · '+label(x));
            if(sameScope&&d.approved)b.conditions.forEach((y,n)=>{
              if(!aligned(x,y))return;
              const reason=incompatible(x,y);
              if(reason)conflicts.push('Left '+(i+1)+' and right '+(n+1)+' · '+reason);
            });
          }
          b.conditions.forEach((y,i)=>{if(!used.has(i))different.push('Right only · '+(i+1)+' · '+label(y));});
          if(a.frame!==b.frame)notes.push('Different intervals. Matching candle labels on different intervals are counted separately.');
          if(!sameScope)notes.push('These apply to different sides or entry and exit decisions. They are not simultaneous requirements.');
          if(!['different','conflicts'].includes(request.mode))notes.push(common.length+' shared check label'+(common.length===1?'':'s')+'.',...common);
          if(!['shared','conflicts'].includes(request.mode))notes.push(different.length+' unmatched check label'+(different.length===1?'':'s')+'.',...different);
          if(!['different','shared'].includes(request.mode)&&sameScope){
            if(!d.approved)notes.push('Resolve and approve the draft before checking for contradictions.');
            else if(conflicts.length)notes.push(conflicts.length+' incompatible condition pair'+(conflicts.length===1?'':'s')+'.',...conflicts.slice(0,8),
              ...(conflicts.length>8?['Say “can rules '+a.id+' and '+b.id+' both pass together?” for the full review.']:[]));
            else notes.push('No supported contradiction found. This does not prove the rules can pass together.');
          }
        }else notes.push('Both passages need active rules to compare their conditions.');
      }
      if(study.truncated)notes.push('Only the first '+MAX_TEXT+' characters were reviewed.');
      notes.push('Try “show the differences”, “open the right passage in context” or “compare their actual results”.');
      d.passage={...previous,pair};
      return out(true,notes.join('\n')+reminder,{rows,actions:[]});
    }
    const filtered=hits.filter(x=>(request.outcome||filter==='all'||filter===x.kind)&&fits(x));
    if(!filtered.length)return fail('No matches in that category. I kept the previous selection.');
    const prior=filtered.findIndex(x=>x.i===previous?.i);
    let pos=prior;
    switch(request.passage){
      case 'result':
        pos=request.move==='last'?filtered.length-1:
          request.move==='next'?filtered.findIndex(x=>x.i>previous.i):
          request.move==='previous'?filtered.findLastIndex(x=>x.i<previous.i):0;
        break;
      case 'find':case 'first':pos=0;break;
      case 'filter':pos=prior<0?0:prior;break;
      case 'last':pos=filtered.length-1;break;
      case 'previous':pos=filtered.findLastIndex(x=>x.i<previous.i);break;
      case 'next':pos=filtered.findIndex(x=>x.i>previous.i);break;
      case 'pick':pos=filtered.indexOf(hits[request.number-1]);break;
      case 'anchor':pos=filtered.findIndex(x=>request.type==='rule'?(x.rule||x.excluded)?.id===request.number:x.statement?.n===request.number);break;
    }
    const selected=filtered[pos];
    if(!selected)return fail('No passage there in this selection. I kept your place.');
    const {rule,statement,kind,i}=selected;
    function add(x,tag){
      if(!x)return;
      const {item,rule:r,statement:t}=x;
      const target=tag==='Selected'||/^(?:Left|Right) · match /.test(tag)?fold(item.quote).indexOf(phrase):0;
      const start=Math.max(0,target-110),excerpt=item.quote.slice(start,start+400);
      const quote=(start?'…':'')+excerpt+(start+400<item.quote.length?'…':'');
      const origin=r?'rule '+r.id+(r.yours?' · your interpretation of statement '+r.yours:''):x.excluded?'excluded rule '+x.excluded.id:t?'statement '+t.n:x.kind==='management'?'manual management':'other source text';
      const note=r?'Interpreted check · '+r.text+(r.unchecked.length?' · Unchecked wording remains.':''):
        x.excluded?'Excluded from the current checklist.':t?.why===ADDRESSED?'Addressed to an assistant. Excluded from checks.':t?'Skipped because it '+t.why+'.':'Context only.';
      rows.push({head:tag+' · extracted line '+line(item)+' · '+origin,note,quote});
    }
    const context=['context','anchor'].includes(request.passage);
    if(context)add(entries[i-1],'Before');
    add(selected,'Selected');
    if(context)add(entries[i+1],'After');
    const scope=outcome||filter;
    const title='Source match '+(hits.indexOf(selected)+1)+' of '+hits.length+' · extracted line '+line(selected.item)+
      (scope==='all'?'':' · '+scope+' '+(pos+1)+' of '+filtered.length)+'.';
    const notes=[title];
    if(measured){
      const row=rowFor(selected),before=rowFor(selected,earlier);
      if(!row)notes.push('Unchecked passage. There is no active rule result here.');
      else{
        notes.push('Last actual check on '+check.result.market.toUpperCase()+' · '+row.status.toUpperCase()+
          (row.frame?' on '+FRAME_NAME(row.frame):'')+(row.at?' · candle of '+stamp(row.at):'')+(row.stale?' · old candle':'')+'.');
        if(comparing&&before)notes.push('Previous → latest · '+before.status+' → '+row.status+'.');
        row.parts.forEach((part,n)=>{
          const prior=before?.parts[n],changed=prior&&prior.label===part.label&&prior.met!==part.met;
          notes.push(explainPart(part)+(changed?' Previously '+(prior.met==null?'unknown':prior.met?'yes':'no')+'.':''));
        });
        if(row.unchecked.length)notes.push('Some wording still needs manual review.');
      }
    }
    if(rule)notes.push('Rule '+rule.id+' · '+(rule.yours?'your interpretation of statement '+rule.yours:'document rule')+' · '+(d.approved?'approved':'draft')+'.');
    if(selected.excluded)notes.push('Rule '+selected.excluded.id+' is excluded. Ask “what happened to rule '+selected.excluded.id+'?” for the reason.');
    else if(statement&&statement.why!==ADDRESSED)notes.push('To '+(rule?'revise':'supply')+' your interpretation, say “statement '+statement.n+' means” followed by your condition.'+(d.approved?' Editing requires fresh approval.':''));
    else if(statement)notes.push('That passage addresses an assistant. It cannot become a strategy rule.');
    else if(kind==='management')notes.push('Trade management stays manual.');
    else if(!rule)notes.push('No active check starts here.');
    else if(request.passage==='explain')notes.push('To change a document rule, edit the source and reopen the strategy. To exclude it, say “drop rule '+rule.id+'”.');
    if(study.truncated)notes.push('Only the first '+MAX_TEXT+' characters were reviewed.');
    if(!context)notes.push('Try “show surrounding text” or “next source match”.');
    d.passage={study,phrase,filter:outcome?'all':filter,i,outcome};
    if(rule)d.sourceId=rule.id;else delete d.sourceId;
    return out(true,notes.join('\n')+reminder,{rows,actions:[]});
  }
  // Coverage only describes predicates on the same available evidence.
  // No inference from coincident chart values or unparsed source language.
  function entailsCheck(x,y){
    if(label(x)===label(y)&&x.kind===y.kind)return 'matching check';
    if(x.kind==='weekday'&&y.kind==='weekday'&&WEEK.every((_,i)=>x.days.includes(i)===!!x.not||y.days.includes(i)!==!!y.not))
      return 'allowed UTC weekdays are a subset';
    if(x.kind==='engulfing'&&y.kind==='colour'&&x.dir===y.dir)return 'engulfing includes this candle direction';
    if(x.kind==='breakout'&&['breakout','prev'].includes(y.kind)&&x.op===y.op&&x.side===(y.side||y.field)&&
        (y.kind==='prev'||x.n>=y.n)&&((x.side==='high')===(x.op==='above')))return 'the longer extreme includes the shorter lookback';
    if(x.kind==='rsi_between'&&x.n===y.n){
      if(y.kind==='rsi_between'&&x.lo>=y.lo&&x.hi<=y.hi)return 'the inclusive range fits inside the other range';
      if(y.kind==='rsi'&&(y.op==='above'?x.lo>y.v:x.hi<y.v))return 'the full range clears the strict threshold';
    }
    if(['rsi','rsi_cross'].includes(x.kind)&&y.kind==='rsi'&&x.op===y.op&&x.n===y.n&&(x.op==='above'?x.v>=y.v:x.v<=y.v))
      return x.kind==='rsi_cross'?'the cross requires this final reading too':'same RSI length and a tighter threshold';
    if(x.op===y.op&&((x.kind==='price_cross'&&y.kind==='price_ma')||(x.kind==='ma_cross'&&y.kind==='ma_ma')||
        (x.kind==='macd'&&x.cross&&!y.cross&&y.kind==='macd'&&x.part===y.part))&&label({...x,kind:y.kind,cross:false})===label(y))
      return 'the cross also requires this final ordering';
    return null;
  }
  function coverageNotes(d,chosen,mode,line){
    const [a,b]=chosen,study=d.study,notes=[];
    const timed=r=>r.conditions.some(c=>!CLOCKS.includes(c.kind));
    const frame=r=>!timed(r)?'clock only':r.frame?FRAME_NAME(r.frame):'interval unresolved';
    const waiting=study.asks.filter(q=>!q.id.startsWith('conflict-')&&(!q.rule||chosen.some(r=>q.rule===r.id)||q.id==='ma-type'||q.id.startsWith('rsi-')));
    if(mode==='scope'||mode==='assumptions'){
      notes.push('Market • '+(study.asks.some(q=>q.id==='market')?'unresolved':study.market?.toUpperCase()||'current chart'));
      for(const r of chosen){
        const origin=!timed(r)||!r.frame?'':r.frames?.length?' specified in the rule':d.answers?.frame?' from your answer':' inherited from document context';
        notes.push('Rule '+r.id+' • text line '+line(r)+' • '+r.section+' • '+(r.side||'no side restriction resolved')+' • '+frame(r)+origin+'.');
        if(r.yours)notes.push('Your interpretation of statement '+r.yours+'.');
        r.conditions.forEach((c,i)=>{
          const facts=[c.assumed?'assumed RSI length 14':'',c.turned?'inverted a negative condition':'',
            c.kind==='zone'||c.kind==='sr'?'uses Saturn’s own detection rule':'',CLOCKS.includes(c.kind)?'uses the check time, not the candle time':''].filter(Boolean);
          if(facts.length)notes.push('Check '+(i+1)+' • '+facts.join(', ')+'.');
        });
      }
      if(waiting.length)notes.push('Unresolved • '+waiting.map(q=>q.text).join(' '));
      return notes;
    }
    if(mode==='history'){
      const feeds=new Map();
      for(const r of chosen){
        const needed=r.conditions.map(c=>CLOCKS.includes(c.kind)?0:requiredBars(c));
        if(needed.some(n=>!Number.isInteger(n)||n<0)||r.conditions.some(c=>[c.a,c.b].some(m=>m&&(!m.type||!Number.isInteger(m.n)||m.n<2||m.n>1000))||c.kind==='slope'&&!c.n)){
          notes.push('Rule '+r.id+' • settle the missing settings before sizing the history.');continue;
        }
        const max=Math.max(0,...needed);
        notes.push('Rule '+r.id+' • '+frame(r)+' • '+(max?max+' closed candles minimum (check '+(needed.indexOf(max)+1)+')':'no candle request')+'.');
        if(r.frame&&max)feeds.set(r.frame,Math.max(feeds.get(r.frame)||0,max));
      }
      for(const [f,n] of feeds)notes.push('Shared '+FRAME_NAME(f)+' history • at least '+n+' closed candles.');
      notes.push('These are minimum checks. Gaps, unavailable levels and unconfirmed patterns can still prevent a result.');
      return notes;
    }
    if(a.side!==b.side||a.section!==b.section)return ['Different directions or rule roles. A condition in one scope does not replace a requirement in the other.'];
    if(waiting.length||chosen.some(r=>r.unchecked.length||timed(r)&&!r.frame))return ['Some settings or conditions are unresolved. A complete rule comparison is not established. Ask “what did you assume for these rules?”'];
    if(mode==='compatibility')return jointFindings(study,chosen,line).notes;
    if(timed(a)&&timed(b)&&a.frame!==b.frame)return ['Different timeframes • '+frame(a)+' and '+frame(b)+'. Identical wording does not establish the same candle evidence.'];
    const joint=jointFindings(study,chosen,line);
    if(joint.cores.length)return ['These checks conflict. Do not treat one rule as a replacement.',...joint.notes];
    const rows=chosen.map((target,i)=>{
      const source=chosen[1-i];
      return target.conditions.map((condition,j)=>{
        const reasons=source.conditions.map(c=>entailsCheck(c,condition)),k=reasons.findIndex(Boolean);
        const head='Rule '+target.id+', check '+(j+1)+' • '+label(condition);
        return {covered:k>=0,text:head+(k>=0?' ← rule '+source.id+', check '+(k+1)+' • '+reasons[k]+'.':' • no covering check established.')};
      });
    });
    const [aMet,bMet]=rows.map(group=>group.every(x=>x.covered));
    notes.push(aMet&&bMet?'Equivalent supported checks in this scope.':aMet||bMet?'Rule '+(aMet?b:a).id+' covers every supported check in rule '+(aMet?a:b).id+'. The reverse is not established.':
      'Neither direction of coverage is established by individual checks.');
    const list=mode==='first'?rows[0]:mode==='second'?rows[1]:rows.flat();
    for(const row of list)if(mode!=='gaps'||!row.covered)notes.push(row.text);
    notes.push('Assumes the same available evidence. Unchecked wording and combinations of multiple checks can change the interpretation.');
    return notes;
  }
  function comparedReadings(s,request,env,rules,view){
    const last=s.lastCheck,now=env.now(),mode=request.observed;
    if(!s.draft.approved)return out(false,'Approve the rules and run “check my strategy” before comparing recorded outcomes.');
    if(!usableCheck(env,last,now)||env.chartState?.()?.ready===false){
      s.lastCheck=null;
      return out(false,'I need a recent check on this chart. Say “check my strategy”, then compare the results again.');
    }
    const rows=rules.map(rule=>last.result.rows.find(row=>row.id===rule.id));
    const matches=(row,rule)=>row&&row.side===rule.side&&row.section===rule.section&&(!rule.frame||row.frame===rule.frame)&&
      row.parts.length===rule.conditions.length&&row.parts.every((p,i)=>p.label===label(rule.conditions[i]));
    if(rows.some((row,i)=>!matches(row,rules[i])))return out(false,'The saved readings do not match this rule comparison. Check the strategy again.');
    const previous=last.previous;
    if(mode==='changes'&&(!previous||now<previous.at||now-previous.at>=300000))
      return out(false,'I need two recent checks of these rules on the same chart. Say “check again”.');
    const lines=['Recorded check • '+last.result.market.toUpperCase()+' • '+stamp(last.at/1000)+'. No refresh.'];
    const details=[],shortfalls=new Map(),times=[];
    const state=p=>p.met===true?'passed':p.met===false?'failed':'unverified';
    const close=row=>row.at!=null&&SEC[row.frame]?row.at+SEC[row.frame]:null;
    for(const [index,row] of rows.entries()){
      if(request.position!=null&&request.position!==index)continue;
      const rule=rules[index],evidence=evidenceState(row,rule);
      const active=evidence.key==='met'?'passed':evidence.key==='failed'?'failed':evidence.key==='stale'?'old candle, unverified':'incomplete';
      const counts={passed:0,failed:0,unverified:0};
      const entries=row.parts.map((p,i)=>{
        const c=rule.conditions[i],clock=CLOCKS.includes(c.kind);
        const status=!clock&&row.stale?'unverified':state(p);
        counts[status]++;
        if(p.warmupShortfall>0)shortfalls.set(row.frame,Math.max(shortfalls.get(row.frame)||0,p.warmupShortfall));
        return {p,i,c,clock,status,name:'Rule '+row.id+', check '+(i+1)};
      });
      details.push(entries);
      lines.push('Rule '+row.id+' • '+active+' • '+counts.passed+' passed, '+counts.failed+' failed, '+counts.unverified+' unverified.'+
        (rule.unchecked.length?' Manual wording still needs review.':''));
      if(mode==='time'){
        if(entries.some(x=>x.clock))lines.push('Clock checks use the check time.');
        if(entries.some(x=>!x.clock)){
          const t=close(row);
          lines.push(t==null?'No closed candle timestamp.':FRAME_NAME(row.frame)+' • opened '+stamp(row.at)+' • closed '+stamp(t)+(row.stale?' • stale.':'.'));
          if(t!=null&&!row.stale)times.push(t);
        }
      }else if(mode==='verify'){
        if(evidence.failed.length)lines.push('Known failed checks '+evidence.failed.join(', ')+'. Filling gaps alone cannot make this rule pass.');
        else if(evidence.key==='met')lines.push('All supported conditions passed at check time.');
        else lines.push('No confirmed failure. The missing evidence could still change the result.');
      }else if(mode==='changes'){
        const old=previous.result.rows.find(r=>r.id===row.id&&r.frame===row.frame);
        if(!matches(old,rule)||old.at!=null&&row.at!=null&&row.at<old.at){lines.push('Earlier evidence is not comparable.');continue;}
        if(row.at!=null&&old.at===row.at)lines.push('Same candle time. Revised readings do not establish a new candle.');
        else if(row.at!=null&&old.at!=null)lines.push('Close time • '+stamp(close(old))+' → '+stamp(close(row))+'.');
        let changes=0;
        for(const x of entries){
          const prior=old.parts[x.i],before=old.stale&&!x.clock?'unverified':state(prior);
          if(before===x.status)continue;
          changes++;
          lines.push(x.name+' • '+x.p.label+' • '+before+' → '+x.status+
            (before==='unverified'||x.status==='unverified'?'. Evidence availability changed.':'.'));
        }
        if(!changes)lines.push('No recorded condition changed status.');
      }
      for(const x of entries){
        const {p,status,name}=x;
        if(mode==='measure'){
          if(p.interval&&status!=='unverified'){
            const {a,lo,hi}=p.interval;
            const where=a===lo||a===hi?'exactly at an inclusive endpoint':a<lo?'below the range':a>hi?'above the range':'inside the range';
            lines.push(name+' • '+p.label+' • '+status+' • '+where+'. Both endpoints count. Nearest endpoint distance '+Number(Math.min(Math.abs(a-lo),Math.abs(a-hi)).toPrecision(7))+' RSI points.');
            continue;
          }
          const m=p.measurement;
          if(!m||status==='unverified'){lines.push(name+' • no verified numeric boundary.');continue;}
          const diff=m.a-m.b;
          lines.push(name+' • '+p.label+' • '+status+' • '+(diff===0?'exactly at the boundary'+(m.op==='above'||m.op==='below'?', equality does not pass this strict check':''):
            Number(Math.abs(diff).toPrecision(7))+' '+m.unit+' '+(diff>0?'above':'below')+' the boundary')+'.'+
            (m.cross?' Previous values '+m.p+' against '+m.q+'. A crossing requires both observations.':''));
        }else if(mode==='summary'||mode==='pass'&&status==='passed'||mode==='fail'&&status==='failed'||['missing','verify'].includes(mode)&&status==='unverified')
          lines.push(name+' • '+status+' • '+explainPart(p)+(x.clock?' • clock at check time.':'.'));
      }
    }
    if(mode==='time')lines.push(times.length!==2?'No pair of fresh candle times to compare.':times[0]!==times[1]?
      'Recorded closes are '+Math.abs(times[0]-times[1])/60+' minutes apart.':rows[0].frame===rows[1].frame?'Same recorded candle.':'Same close time, different candle intervals.');
    if(mode==='shared'){
      let matches=0;
      for(const a of details[0])for(const b of details[1]){
        if(a.c.kind!==b.c.kind||a.p.label!==b.p.label||!a.clock&&(rows[0].frame!==rows[1].frame||rows[0].at!==rows[1].at))continue;
        if(request.only&&(a.status!==request.only||b.status!==request.only))continue;
        matches++;
        lines.push(a.name+' and '+b.name+' • '+a.p.label+' • '+(a.status===b.status?a.status:'inconsistent outcomes')+
          (a.status==='unverified'?'. No shared result confirmed.':'.'));
      }
      if(!matches)lines.push(request.only?'No shared check '+request.only+' in both rules.':'No identical check on matching evidence. Similar labels alone are insufficient.');
    }
    if(['verify','missing','summary'].includes(mode))for(const [frame,n] of shortfalls)
      lines.push('Shared '+FRAME_NAME(frame)+' history needs at least '+n+' more closed candles. Shortfalls on one feed are not additive.');
    if(last.result.cannot)lines.push(last.result.cannot+' unsupported statements remain outside this comparison.');
    lines.push('This describes the recorded conditions only. No rule or chart changes.');
    return out(true,lines.join('\n'),view);
  }
  function sourceReview(s,request,env){
    const d=s.draft,study=d.study,rules=study.rules,line=sourceLocator(s.text);
    const view={rows:[],actions:[]};
    const pending=study.asks[0],reminder=!d.approved&&pending?'\nStill open — '+pending.text:'';
    const prior=request.prior;
    if(request.coverage&&(comparedRules.get(d)!==prior||study!==prior.study||prior.approved!==d.approved||env.now()<prior.at||env.now()-prior.at>=300000))
      return out(false,'Compare the two rule numbers again. That source comparison has expired.');
    if(!request.coverage)comparedRules.delete(d);
    if(request.passage)return passageReview(s,request,line,reminder,env);
    if(request.trial&&!d.approved)return out(false,'Approve the rules first to explore hypothetical changes.'+reminder);
    if(request.joint){
      const f=request.follow,now=env.now();
      if(f&&(omissionFocus.get(d)!==f||study!==f.study||d.approved!==f.approved||now<f.at||now-f.at>=300000))
        return out(false,'The option review changed. Ask for the minimum omissions again.');
      const result=jointReview(study,request,line,reminder);
      if(result.ok&&!request.trialKeep&&request.filter==null){
        if(request.minimize||request.side&&!request.omit)omissionFocus.set(d,{study,at:f?.at??now,approved:d.approved,
          side:request.side,exit:request.exit,keep:request.keep||[],...request.focus});
        else omissionFocus.delete(d);
      }
      return result;
    }
    if(request.compatibility)return compatibilityReview(rules,request,line,reminder);
    if(request.conflicts||request.trace)return conflictSources(s,request,line,reminder,env);
    if(request.map){
      const locations=rules.slice().sort((a,b)=>a.offset-b.offset).map(r=>'Line '+line(r)+' · rule '+r.id+' · '+r.section+(r.yours?' · your interpretation':''));
      if(!locations.length)return out(false,'There are no active rules to locate.'+reminder);
      return out(true,['Active rules by starting line in the extracted text',...locations,'Say “show line '+line(rules[0])+'” to read the rule passages.'].join('\n')+reminder,view);
    }
    if(request.statement){
      const x=study.cannot.find(x=>x.n===request.statement);
      if(!x)return out(false,'No statement '+request.statement+' in this review.');
      const note=x.given?'Your interpretation is listed as rule '+(100+x.n)+'.':x.why===ADDRESSED?'I exclude instructions addressed to an assistant.':'I skipped it because it '+x.why+'.';
      view.rows.push({head:'Statement '+x.n+' · text line '+line(x),note,quote:x.quote});
      delete d.sourceId;
      return out(true,note+reminder,view);
    }
    let ids=request.ids;
    if(request.line){
      ids=rules.filter(r=>line(r)===request.line).map(r=>r.id);
      if(!ids.length)return out(false,'No active rule starts on text line '+request.line+'. Say “show rule locations”.'+reminder);
    }
    if(request.step){
      const ordered=rules.slice().sort((a,b)=>a.offset-b.offset),at=ordered.findIndex(r=>r.id===d.sourceId);
      const next=at>=0&&ordered[at+request.step];
      if(!next)return out(false,'There is no '+(request.step>0?'later':'earlier')+' rule in this document review.');
      ids=[next.id];
    }
    if(request.question){
      ids=pending.id.startsWith('conflict-')?pending.choices.map(Number):
        pending.id==='frame'?rules.filter(r=>!r.frame&&!r.conditions.every(c=>CLOCKS.includes(c.kind))).map(r=>r.id):
        pending.rule?[...new Set(study.asks.filter(a=>a.id===pending.id).map(a=>a.rule))]:rules.map(r=>r.id);
    }
    if(new Set(ids).size!==ids.length)return out(false,'Choose two different rules to compare.');
    const chosen=ids.map(id=>rules.find(r=>r.id===id));
    if(chosen.some(r=>!r))return out(false,'Use a rule number shown in this review.');
    const rows=card({study:{...study,rules:chosen,cannot:[],manage:[]},approved:d.approved}).rows;
    const notes=chosen.map((r,i)=>{
      const where='text line '+line(r);
      rows[i].head+=' · '+where;
      view.rows.push(rows[i]);
      return 'Rule '+r.id+' · '+where+' · '+r.section+(r.side?' · '+r.side:'')+(r.frame?' · '+FRAME_NAME(r.frame):'')+
        (r.yours?' · your interpretation of statement '+r.yours:'')+(r.unchecked.length?' · partly unchecked':'')+'.';
    });
    if(chosen.length===1)d.sourceId=chosen[0].id;else delete d.sourceId;
    if(!request.line&&!request.question&&chosen.length===2){
      comparedRules.set(d,{ids:ids.slice(),study,approved:d.approved,at:request.coverage?prior.at:env.now()});
      if(request.observed)return comparedReadings(s,request,env,chosen,view);
      if(request.coverage&&request.coverage!=='quotes'){
        notes.push(...coverageNotes(d,chosen,request.coverage,line),'No rules changed. No live check.');
        return out(true,notes.join('\n')+reminder,view);
      }
      const [a,b]=chosen.map(r=>r.conditions.map(label));
      const shared=[...new Set(a.filter((t,i)=>b.includes(t)&&(CLOCKS.includes(chosen[0].conditions[i].kind)||chosen[0].frame&&chosen[0].frame===chosen[1].frame)))];
      notes.push(shared.length?'Shared conditions — '+shared.join(' and ')+'.':'No identical checks on a verified shared interval.');
      for(const [i,labels] of [a,b].entries()){
        const unique=labels.filter(t=>!shared.includes(t)&&![a,b][1-i].includes(t));
        if(unique.length)notes.push('Only in rule '+ids[i]+' — '+unique.join(' and ')+'.');
      }
      const separate=a.filter(t=>b.includes(t)&&!shared.includes(t));
      if(separate.length)notes.push('Matching wording, different or unresolved intervals • '+separate.join(' and ')+'.');
      notes.push('Ask “which rule is stricter?” or “compare their candle requirements”.');
    }
    return out(true,notes.join('\n')+reminder,view);
  }
  // These are overrides of observed booleans, never synthetic price forecasts.
  // They belong to one checked snapshot and cannot enter the saved document.
  const scenarioNumber=v=>+v||ruleNumbers.indexOf(v)+1;
  function scenarioClause(text){
    const m=/^(?:condition (?:number |#)?([1-9]\d?|[a-z]+) (?:in|of|for) )?rule (?:number |#)?([1-9]\d{0,2}|[a-z]+) (passed|passes|were met|was met|is met|failed|fails|were not met|was not met|is not met)$/.exec(text);
    return m&&{id:scenarioNumber(m[2]),part:m[1]?scenarioNumber(m[1]):null,met:/^(?:pass|(?:were|was|is) met)/.test(m[3])};
  }
  function scenarioRequest(q,last){
    q=q.replace(/？/g,'?');
    const text=q.replace(/[?.!]+$/,'');
    if(last.scenario?.length){
      const compact=/^(?:simplify (?:the |my |this )?(?:strategy )?scenario|(?:show|preview|find) (?:the )?(?:smallest|shortest|minimum) (?:set of )?(?:scenario )?assumptions|which assumptions can (?:i|we) (?:drop|remove) together)(?: for rule (?:number |#)?([1-9]\d{0,2}|[a-z]+))?$/.exec(text);
      if(compact)return {action:'compact',id:compact[1]?scenarioNumber(compact[1]):null};
      const adoption=/^(use|keep|review|explain|discard|cancel) (?:the |that )?(?:simplified|shorter|shortest) scenario$/.exec(text);
      if(adoption)return {action:'compact',op:q.includes('?')?'review':adoption[1]};
      const explain=/^why (?:keep|drop|remove) assumption (?:number |#)?([1-9]\d?|[a-z]+)(?: in (?:the )?simplified scenario)?$/.exec(text);
      if(explain&&last.compact)return {action:'compact',op:'reason',index:scenarioNumber(explain[1])-1};
    }
    if(last.scenario?.length||last.scenarioPin){
      const merge=op=>({action:'merge',op,question:q.includes('?')});
      if(/^(?:combine|merge|blend) (?:the |my |both )?(?:strategy )?scenarios$/.test(text))return merge('preview');
      if(/^(?:show|review|repeat|explain) (?:the )?(?:combined scenario|scenario merge|scenario conflicts)$/.test(text))return merge('show');
      if(/^(?:use|adopt|apply) (?:the )?combined scenario$/.test(text))return merge('adopt');
      if(/^(?:cancel|discard) (?:the )?(?:combined scenario|scenario merge)$/.test(text))return merge('discard');
      if(/^undo (?:the |last )?(?:conflict choice|scenario resolution)$/.test(text))return merge('undo');
      const resolve=/^(?:use|keep|choose) (?:the )?(pinned|working|observed|actual) (?:value |result |check |scenario )?for (?:scenario )?conflict (?:number |#)?([1-9]\d?|[a-z]+)$/.exec(text);
      if(resolve)return {...merge('resolve'),choice:resolve[1]==='actual'?'observed':resolve[1],n:scenarioNumber(resolve[2])};
      const why=/^(?:explain|trace|inspect|show) (?:scenario )?conflict (?:number |#)?([1-9]\d?|[a-z]+)$/.exec(text);
      if(why)return {...merge('trace'),n:scenarioNumber(why[1])};
      const pin=/^(pin|replace|restore|unpin|forget|list|show|read) (?:my |the |this |that |current )?(?:pinned )?(?:strategy )?scenario(?: pin)?$/.exec(text);
      if(pin&&(!/^(?:list|show|read)$/.test(pin[1])||text.includes('pinned'))){
        if(q.includes('?')&&!/^(?:list|show|read)$/.test(pin[1]))return {action:'pin',op:'help'};
        return {action:'pin',op:pin[1]};
      }
      if(/^(?:compare (?:my |the |both )?(?:strategy )?scenarios|compare (?:this|that|the current scenario) (?:with|to) (?:my |the )?(?:pinned scenario|scenario pin)|what changed (?:from|since) (?:my |the )?pinned scenario)$/.test(text))
        return {action:'pin',op:'compare'};
      const inspect=/^(?:compare|explain|trace) (?:the )?rule (?:number |#)?([1-9]\d{0,2}|[a-z]+) (?:between scenarios|across scenarios|against (?:the )?(?:pin|pinned scenario))$/.exec(text);
      if(inspect)return {action:'pin',op:'inspect',id:scenarioNumber(inspect[1])};
      const nav=/^(?:show |explain |trace )?(?:the )?(first|last|next|previous|current) (?:changed |different )?scenario rule$/.exec(text);
      if(nav)return {action:'pin',op:'move',move:nav[1]};
      if(/^(?:compare|show) (?:the )?(?:pinned scenario (?:to|with|against) (?:the )?(?:actual|observed) (?:check|results)|actual results against (?:the )?pinned scenario)$/.test(text))
        return {action:'pin',op:'actual'};
    }
    const history=/^(undo|redo) (?:the |my )?(?:last )?scenario (?:change|edit|correction)$/.exec(text);
    if(history&&(last.scenario||last.scenarioHistory))return {action:history[1]==='undo'?'back':'forward'};
    if((last.scenarioHistory||last.scenarioChoice)&&/^clear (?:the )?(?:scenario|what if)$/.test(text))return {action:'reset'};
    if(last.scenarioChoice){
      const selected=/^(?:i meant |use )?condition (?:number |#)?([1-9]\d?|[a-z]+)$/.exec(text);
      if(selected&&!q.includes('?'))return {action:'choose',part:scenarioNumber(selected[1])};
      if(/^(?:which conditions? again|show (?:the )?condition choices)$/.test(text))return {action:'options'};
      if(/^(?:cancel|drop) (?:that |the )?scenario (?:change|edit|correction)$/.test(text))return {action:'cancel'};
    }
    if(last.scenario?.length){
      if(/^(?:which assumptions (?:matter|change (?:a |the )?rule|make a difference)|(?:show|review|explain) (?:the )?(?:scenario sensitivity|assumption impacts?))$/.test(text))
        return {action:'impact'};
      if(/^(?:which assumptions (?:are overridden|were overridden|are hidden)|show (?:the )?overridden assumptions)$/.test(text))
        return {action:'impact',hidden:true};
      const omit=/^(?:what (?:if (?:i |we )?(?:removed?|drop(?:ped)?|left out)|changes? without)|(?:show|preview) (?:the )?scenario without|(?:explain|show the impact of)) assumptions? (?:number |#)?([1-9]\d?|[a-z]+)(?: and (?:assumption )?(?:number |#)?([1-9]\d?|[a-z]+))?$/.exec(text);
      if(omit)return {action:'impact',indices:omit.slice(1).filter(Boolean).map(v=>scenarioNumber(v)-1)};
      if(/^(?:show|review) (?:the |my )?(?:what if|scenario|assumptions for this scenario)$/.test(text))return {action:'show'};
      if(/^(?:undo|remove) (?:the )?last assumption$/.test(text))return {action:'undo'};
      if(/^(?:clear (?:the )?(?:scenario|what if)|(?:back to|show) (?:the )?actual (?:check|results))$/.test(text))return {action:'reset'};
      if(/^(?:list|show|read) (?:the |my )?scenario assumptions$/.test(text))return {action:'list'};
      const remove=/^(?:remove|drop|delete) assumption (?:number |#)?([1-9]\d?|[a-z]+)$/.exec(text);
      if(remove&&!q.includes('?'))return {action:'remove',index:scenarioNumber(remove[1])-1};
      const named=/^(?:change|replace|make) assumption (?:number |#)?([1-9]\d?|[a-z]+) (?:to |with )?(.+)$/.exec(text);
      if(named&&!q.includes('?')){
        const index=scenarioNumber(named[1])-1;
        const input=/^(?:pass|passed|fail|failed)$/.test(named[2])&&last.scenario[index]?
          {...last.scenario[index],met:named[2].startsWith('pass')}:scenarioClause(named[2]);
        return input?{action:'edit',index,inputs:[input]}:null;
      }
    }
    const match=/^(what if|and if|and what if|(?:actually,? |no,? |sorry,? )?i meant) (.+?)( too| as well| instead)?$/.exec(text);
    if(!match)return null;
    const correcting=match[1].endsWith('i meant');
    if(correcting&&(!last.scenario?.length||q.includes('?')))return null;
    const pair=/^rules? (\w+) and (?:rule )?(\w+) (?:both )?(passed|failed)$/.exec(match[2]);
    const clauses=pair?pair.slice(1,3).map(n=>'rule '+n+' '+pair[3]):match[2].split(/, (?:and )?| and (?:if )?/);
    const inputs=clauses.map(scenarioClause);
    if(inputs.some(x=>!x))return null;
    return {action:correcting?'correct':'assume',inputs,
      append:match[1]!=='what if'||[' too',' as well'].includes(match[3]),replace:match[3]===' instead'};
  }
  const assumptionList=changes=>changes.map((x,i)=>(i+1)+'. Rule '+x.id+(x.part?', condition '+x.part:'')+' — '+(x.met?'pass':'fail')+'.').join('\n');
  // Original numbering is retained even when multiple assumptions are omitted.
  function assumedParts(row,changes,omit=[]){
    return row.parts.map((p,i)=>{
      for(let k=changes.length-1;k>=0;k--){
        const x=changes[k];
        if(!omit.includes(k)&&x.id===row.id&&(x.part===null||x.part===i+1))return {...p,met:x.met,owner:k};
      }
      return p;
    });
  }
  function scenarioImpact(last,request){
    const changes=last.scenario,{rows,cannot}=last.result;
    const ids=request.indices||changes.map((_,i)=>i);
    if(ids.some(i=>!changes[i])||new Set(ids).size!==ids.length)
      return out(false,'Choose different numbers from this list. The scenario is unchanged.\n'+assumptionList(changes));
    const state=rows.map(row=>{
      const parts=assumedParts(row,changes);
      return {row,parts,status:ruleStatus(parts,row.unchecked)};
    });
    const lines=['Hypothetical review of '+last.result.market.toUpperCase()+' at '+stamp(Math.floor(last.at/1000))+'. No assumptions removed.'];
    const label=p=>p.met==null?'unknown':p.met?'pass':'fail';
    const source=p=>p.owner==null?'observed check':'assumption '+(p.owner+1);
    const blockers=(row,parts)=>[
      ...parts.flatMap((p,i)=>p.met===true?[]:['condition '+(i+1)+' '+label(p)]),
      ...(row.unchecked.length?['manual review required']:[]),...(row.stale?['old candle']:[])
    ];
    const hidden=[];
    for(const i of ids){
      const x=changes[i],{row,parts,status}=state.find(s=>s.row.id===x.id);
      const covered=parts.flatMap((p,j)=>x.part===null||x.part===j+1?[j]:[]);
      const masked=covered.filter(j=>parts[j].owner!==i);
      if(masked.length)hidden.push('Assumption '+(i+1)+' is '+(masked.length===covered.length?'fully':'partly')+' overridden on rule '+row.id+' by '+
        masked.map(j=>source(parts[j])+' for condition '+(j+1)).join(', ')+'.');
      if(request.hidden||request.indices)continue;
      const without=assumedParts(row,changes,[i]);
      const after=ruleStatus(without,row.unchecked);
      const effect=after!==status?status+' → '+after:
        without.some((p,j)=>p.met!==parts[j].met)?'condition changed, rule still '+status:
        masked.length===covered.length?'fully overridden':'same condition results';
      lines.push((i+1)+'. Rule '+row.id+' without this assumption alone — '+effect+'.');
    }
    if(request.hidden)lines.push(...(hidden.length?hidden:['No assumption is overridden.']));
    else if(request.indices){
      lines.push('Leaving out '+ids.map(i=>'assumption '+(i+1)).join(' and ')+(ids.length>1?' together.':'.'));
      for(const {row,parts,status} of state){
        const affected=ids.filter(i=>changes[i].id===row.id);
        if(!affected.length)continue;
        const without=assumedParts(row,changes,ids),after=ruleStatus(without,row.unchecked);
        lines.push('Rule '+row.id+(row.section==='exit'?' (exit)':row.side?' ('+row.side+')':'')+' — '+status+' → '+after+'.');
        if(affected.length>1&&after!==status&&affected.every(i=>ruleStatus(assumedParts(row,changes,[i]),row.unchecked)===status))
          lines.push('Only removing both changes this rule. Removing either one alone leaves it '+status+'.');
        for(const [j,p] of parts.entries()){
          if(!affected.some(i=>changes[i].part===null||changes[i].part===j+1))continue;
          const next=without[j];
          lines.push('Condition '+(j+1)+' — '+label(p)+' from '+source(p)+' → '+label(next)+' from '+source(next)+'. Recorded evidence — '+explainPart(row.parts[j])+'.');
        }
        const remaining=blockers(row,without);
        if(remaining.length)lines.push('Still relevant — '+remaining.join(', ')+'.');
      }
      lines.push(...hidden);
    }else lines.push('Each removal was considered separately. Ask “what changes without assumptions one and two?” to check their combined effect.');
    if(cannot)lines.push(cannot+' statement(s) remain outside this check.');
    lines.push('The recorded check and scenario are unchanged. This compares rule logic only.');
    return out(true,lines.join('\n'));
  }
  // A pin belongs to this checked snapshot only. Never put hypothetical values in the saved strategy.
  function scenarioPinReview(last,request,current){
    const pin=last.scenarioPin,working=last.scenario||[],op=request.op;
    const title='Check at '+stamp(Math.floor(last.at/1000))+' · '+last.result.market.toUpperCase()+'. ';
    if(op==='help')return out(true,'A scenario pin lasts only for this check. Say “pin this scenario”, “restore the pinned scenario” or “unpin the scenario”. Nothing changed.');
    if(op==='pin'||op==='replace'){
      if(!working.length)return out(false,'Make a hypothetical change first. The observed check is already available.');
      if(pin&&op==='pin')return out(false,'There is already a pinned scenario. Say “replace the pinned scenario” to use the current assumptions instead.');
      if(last.scenarioChoice)return out(false,'Finish or cancel the pending scenario edit first.');
      last.scenarioPin=working.map(x=>({...x}));
      delete last.merge;
      delete last.pinRule;
      return out(true,title+'Scenario pinned for this check only.\n'+assumptionList(working)+'\nTry another what-if, then say “compare scenarios”.');
    }
    if(!pin)return out(false,'Say “pin this scenario” first. Pins expire with their check.');
    if(op==='unpin'||op==='forget'){
      delete last.merge;
      delete last.scenarioPin;delete last.pinRule;
      return out(true,'Scenario pin removed. The working assumptions and your saved rules are unchanged.');
    }
    if(op==='list'||op==='show'||op==='read')return out(true,title+'Pinned assumptions in order.\n'+assumptionList(pin));
    if(op==='restore'){
      if(last.scenarioChoice)return out(false,'Finish or cancel the pending scenario edit first.');
      return scenarioReview(last,{action:'usePin'},current);
    }
    const target=op==='actual'?[]:working;
    const records=last.result.rows.map(row=>{
      const left=assumedParts(row,pin),right=assumedParts(row,target);
      const from=ruleStatus(left,row.unchecked),to=ruleStatus(right,row.unchecked);
      const different=left.some((p,k)=>p.met!==right[k].met);
      const changedSource=left.some((p,k)=> (p.owner==null)!==(right[k].owner==null));
      return {row,left,right,from,to,different,changedSource};
    });
    const changed=records.filter(r=>r.different||r.changedSource);
    const lines=[title+'Pinned scenario → '+(target.length?'working scenario.':'observed check.')];
    const describe=x=>'Rule '+x.row.id+' · '+x.row.section+(x.row.side?' '+x.row.side:'')+' · '+x.from+' → '+x.to+
      (x.from!==x.to?'':x.different?' (condition changed)':x.changedSource?' (same values, different evidence)':' (same results)')+
      (x.row.unchecked.length?' · manual review required':'')+(x.row.stale?' · old candle':'')+'.';
    if(op==='compare'||op==='actual'){
      const flips=changed.filter(x=>x.from!==x.to).length;
      lines.push('Rule status changes — '+flips+' of '+records.length+'.',...changed.map(describe));
      if(!changed.length)lines.push('The checked conditions have the same values and evidence types. Assumption wording or order may differ.');
      if(changed.length&&op==='compare')lines.push('Say “first changed scenario rule” to inspect the original evidence.');
    }else{
      let selected=records.find(r=>r.row.id===request.id);
      if(op==='move'){
        const prior=changed.findIndex(x=>x.row.id===last.pinRule);
        const i=request.move==='first'?0:request.move==='last'?changed.length-1:request.move==='current'?prior:
          request.move==='next'?prior+1:(prior<0?changed.length:prior)-1;
        selected=changed[i];
      }
      if(!selected)return out(false,'No matching scenario rule there. I kept your selection.');
      const {row,left,right}=selected,rule=current.study.rules.find(r=>r.id===row.id);
      if(!rule||row.parts.length!==rule.conditions.length||row.parts.some((p,i)=>p.label!==label(rule.conditions[i])))
        return out(false,'The checked conditions no longer match the source. Check the strategy again.');
      const item=(p,side)=>(p.met==null?'unknown':p.met?'pass':'fail')+' from '+(p.owner==null?'observed check':side+' assumption '+(p.owner+1));
      const line=current.lineOf(rule);
      lines.push(describe(selected),'Saved strategy'+(line?' · extracted line '+line:'')+' · “'+rule.quote+'”.');
      if(rule.yours)lines.push('Checked using your interpretation of statement '+rule.yours+'.');
      row.parts.forEach((p,i)=>lines.push('Condition '+(i+1)+' · '+p.label+' · '+item(left[i],'pinned')+' → '+item(right[i],'working')+'. Recorded evidence — '+explainPart(p)+'.'));
      last.pinRule=row.id;
    }
    if(last.result.cannot)lines.push(last.result.cannot+' statement(s) remain outside this check.');
    lines.push('Hypothetical comparison only. No candles refreshed or rules edited.');
    return out(true,lines.join('\n'));
  }
  // Merge effective assumptions at condition granularity. No source gets
  // implicit priority, and an observed fallback may still be unknown.
  function mergeScenario(last,request,current){
    const {op,question,n,choice}=request,working=last.scenario||[],pin=last.scenarioPin;
    if(!pin||!working.length)return out(false,'Pin one scenario and create a second what-if first.');
    const key=JSON.stringify([pin,working]);
    let draft=last.merge;
    if(!draft||draft.key!==key){
      if(op!=='preview')return out(false,'Say “combine scenarios” to review the current assumptions first.');
      draft={key,choices:{},history:[]};
    }
    const fields=[],conflicts=[];
    const value=p=>p.met==null?'unknown':p.met?'pass':'fail';
    for(const row of last.result.rows){
      const a=assumedParts(row,pin),b=assumedParts(row,working);
      row.parts.forEach((p,i)=>{
        if(a[i].owner==null&&b[i].owner==null)return;
        const field={row,i,observed:p,pinned:a[i],working:b[i]};
        if(a[i].owner!=null&&b[i].owner!=null&&a[i].met!==b[i].met)field.conflict=conflicts.push(field);
        fields.push(field);
      });
    }
    const title=f=>'Rule '+f.row.id+', condition '+(f.i+1)+' · '+f.observed.label;
    const describe=f=>['pinned','working'].filter(side=>f[side].owner!=null)
      .map(side=>side+' assumption '+(f[side].owner+1)+' '+value(f[side])).join(' / ');
    if(op==='trace'||op==='resolve'){
      const f=conflicts[n-1];
      if(!f)return out(false,'Choose an existing conflict from the combined scenario. No choices changed.');
      if(op==='trace'){
        const rule=current.study.rules.find(r=>r.id===f.row.id);
        if(!rule||!rule.conditions[f.i]||label(rule.conditions[f.i])!==f.observed.label)
          return out(false,'The source conditions changed. Check the strategy again.');
        const line=current.lineOf(rule);
        return out(true,['Conflict '+n+' · '+title(f)+'. '+describe(f)+'.',
          'Recorded evidence — '+explainPart(f.observed)+'.',
          'Saved strategy'+(line?' · extracted line '+line:'')+' · “'+rule.quote+'”.',
          rule.yours?'Checked using your interpretation of statement '+rule.yours+'.':'',
          'Current choice — '+(draft.choices[n]||'unresolved')+'. No changes made.'].filter(Boolean).join('\n'));
      }
      if(choice!==draft.choices[n])draft={...draft,history:[...draft.history,draft.choices].slice(-40),choices:{...draft.choices,[n]:choice}};
    }
    if(op==='discard'){
      if(!question)delete last.merge;
      return out(true,question?'This would discard the combined preview only. Nothing changed.':'Combined preview discarded. Both scenarios are unchanged.');
    }
    if(op==='undo'){
      if(!draft.history.length)return out(false,'No conflict choice to undo.');
      draft={...draft,choices:draft.history.at(-1),history:draft.history.slice(0,-1)};
    }
    const unresolved=conflicts.filter(f=>!draft.choices[f.conflict]);
    const changes=[],lines=['Combined scenario preview · '+stamp(Math.floor(last.at/1000))+' · '+last.result.market.toUpperCase()+'.',
      conflicts.length+' conflict'+(conflicts.length===1?'':'s')+', '+unresolved.length+' unresolved. Later assumptions inside each scenario take precedence.'];
    for(const f of fields){
      const source=f.conflict?draft.choices[f.conflict]:f.working.owner!=null?'working':'pinned';
      lines.push((f.conflict?'Conflict '+f.conflict+' · ':'')+title(f)+' — '+describe(f)+
        (f.conflict?' → '+(source?source+' '+value(f[source]):'unresolved'):'')+'.');
      if(source&&source!=='observed')changes.push({id:f.row.id,part:f.i+1,met:f[source].met});
    }
    for(const row of last.result.rows){
      if(!fields.some(f=>f.row===row))continue;
      const blocked=unresolved.some(f=>f.row===row);
      const status=list=>ruleStatus(assumedParts(row,list),row.unchecked);
      lines.push('Rule '+row.id+' · working '+status(working)+' → combined '+(blocked?'pending':status(changes))+
        (row.unchecked.length?' · manual review required':'')+(row.stale?' · old candle':'')+'.');
    }
    if(last.result.cannot)lines.push(last.result.cannot+' statement(s) remain outside this check.');
    const problem=unresolved.length?'Resolve every conflict first. Try “explain conflict '+unresolved[0].conflict+'” or “use observed for conflict '+unresolved[0].conflict+'”.':
      changes.length>20?'The combination exceeds 20 condition assumptions. Simplify either scenario.':
      last.scenarioChoice?'Finish or cancel the pending scenario edit before adopting this preview.':'';
    if(op==='adopt'&&!question&&!problem)return scenarioReview(last,{action:'useMerge',changes},current);
    if(!question)last.merge=draft;
    lines.push(problem||(!question||op!=='preview'?'Say “adopt the combined scenario” to replace the working assumptions only.':'Say “combine scenarios” to keep this preview.'),
      question?'Question only. Nothing changed.':'Hypothetical only. No saved rule, pin or chart changed.');
    return out(op!=='adopt'||!problem,lines.join('\n'));
  }
  // Per rule a surviving whole-rule assignment supersedes all earlier
  // assignments. Try each possible last one and the unmodified observations,
  // then retain only the latest necessary per-condition overrides after it.
  function compactScenario(last,request,current){
    const input=last.scenario,rows=last.result.rows;
    const fail=text=>out(false,text+' No scenario changes.');
    if(last.scenarioChoice)return fail('Finish or cancel the pending condition choice first.');
    const saved=last.compact;
    if(request.op&&(!saved||saved.input!==input))return fail('Preview “simplify my scenario” again.');
    if(['cancel','discard'].includes(request.op)){
      delete last.compact;
      return out(true,'Discarded the shorter preview. Working assumptions and pinned scenario unchanged.');
    }
    const scope=request.op?saved.scope:request.id;
    if(scope!==null&&!input.some(x=>x.id===scope))return fail('Choose a rule with working assumptions.');
    const selected=new Set(),notes=[];
    for(const row of rows){
      const indices=input.flatMap((x,i)=>x.id===row.id?[i]:[]);
      if(!indices.length)continue;
      if(scope!==null&&row.id!==scope){indices.forEach(i=>selected.add(i));continue;}
      const parts=assumedParts(row,input);
      let best=null;
      for(const base of [-1,...indices.filter(i=>input[i].part===null).reverse()]){
        const keep=base<0?[]:[base];
        let possible=true;
        for(const [j,p] of parts.entries()){
          if(p.met===(base<0?row.parts[j].met:input[base].met))continue;
          const found=indices.findLast(i=>i>base&&input[i].part===j+1&&input[i].met===p.met);
          if(found===undefined){possible=false;break;}
          keep.push(found);
        }
        if(possible&&(!best||keep.length<best.length))best=keep;
      }
      if(!best)return fail('I couldn’t preserve every outcome on rule '+row.id+'.');
      best.forEach(i=>selected.add(i));
      const affected=parts.flatMap((p,i)=>p.met!==row.parts[i].met?[i+1]:[]);
      notes.push('Rule '+row.id+' • '+indices.length+' → '+best.length+' assumptions. '+(affected.length?
        'Different from observation • conditions '+affected.join(', ')+'.':'All conditions return to their recorded values.')+
        (row.unchecked.length?' Manual review still needed.':'')+(row.stale?' Old candle.':''));
    }
    const retained=input.filter((_,i)=>selected.has(i));
    for(const row of rows){
      const target=assumedParts(row,input);
      if(assumedParts(row,retained).some((p,i)=>p.met!==target[i].met))return fail('A condition changed during the comparison.');
    }
    const dropped=input.flatMap((_,i)=>selected.has(i)?[]:[i+1]);
    if(request.op==='reason'){
      const i=request.index,x=input[i];
      if(!x)return fail('Choose a number from the original assumption list.');
      const row=rows.find(r=>r.id===x.id);
      const revised=selected.has(i)?input.filter((_,j)=>selected.has(j)&&j!==i):input.filter((_,j)=>j!==i);
      const target=assumedParts(row,input);
      const changed=assumedParts(row,revised).flatMap((p,j)=>p.met===target[j].met?[]:[(j+1)+' • '+p.label]);
      return out(true,'Assumption '+(i+1)+' • rule '+x.id+'. '+(selected.has(i)?
        'Kept. Removing it from the shorter scenario changes '+changed.join(', ')+'.':
        changed.length?'Dropped together with other edits. Removing it alone from the original changes '+changed.join(', ')+'.':
        'Dropped. Removing it alone leaves the condition results unchanged.')+' Preview only.');
    }
    if(request.op==='use'||request.op==='keep'){
      if(!dropped.length)return fail('The current scenario is already minimal.');
      return scenarioReview(last,{action:'useCompact',changes:retained},current);
    }
    last.compact={input,scope};
    return out(true,['Hypothetical preview • '+input.length+' → '+retained.length+' assumptions. All condition outcomes preserved.',
      'Keep original numbers • '+(input.flatMap((_,i)=>selected.has(i)?[i+1]:[]).join(', ')||'none')+'.',
      'Remove together • '+(dropped.join(', ')||'none')+'.',...notes,
      retained.length?'New numbering if accepted\n'+assumptionList(retained):'Accepting returns to the actual check.',
      dropped.length?'Say “use the simplified scenario” or “why drop assumption '+dropped[0]+'?”.':'Already minimal.',
      'Working assumptions, pinned scenario and source unchanged.'].join('\n'));
  }
  function scenarioReview(last,request,current){
    const {result}=last;
    const before=last.scenario||[],pending=last.scenarioChoice;
    const history=last.scenarioHistory||{past:[],future:[]};
    let changes=before.slice();
    if(request.action==='compact')return compactScenario(last,request,current);
    if(request.action==='useCompact')changes=request.changes;
    if(request.action==='pin')return scenarioPinReview(last,request,current);
    if(request.action==='merge')return mergeScenario(last,request,current);
    if(request.action==='useMerge'){changes=request.changes;delete last.merge;}
    if(request.action==='usePin')changes=last.scenarioPin.map(x=>({...x}));
    if(request.action==='impact')return scenarioImpact(last,request);
    if(request.action==='options')return out(true,pending.prompt);
    if(request.action==='choose'){
      if(request.part<1||request.part>pending.count)return out(false,pending.prompt);
      request={...pending.request,inputs:pending.request.inputs.map((x,i)=>i===pending.index?{...x,part:request.part}:x)};
    }
    delete last.scenarioChoice;
    if(request.action==='cancel')return out(true,'Scenario edit cancelled. The prior check is unchanged.');
    if(request.action==='list')return out(true,'Scenario assumptions in order. Later entries override earlier ones for the same condition.\n'+assumptionList(before));
    const navigate=request.action==='back'||request.action==='forward';
    if(navigate){
      const back=request.action==='back',from=back?history.past:history.future,to=back?history.future:history.past;
      if(!from.length)return out(false,'There is no scenario edit to '+(back?'undo':'redo')+'.');
      to.push(before);
      changes=from.pop();
    }
    if(request.action==='reset')changes=[];
    if(request.action==='undo')changes.pop();
    if(request.index!==undefined&&!before[request.index])return out(false,'Choose a numbered assumption.\n'+assumptionList(before));
    if(request.action==='remove')changes.splice(request.index,1);
    if(request.action==='assume'){
      if(request.replace)changes.pop();
      else if(!request.append)changes=[];
    }
    const seen=new Set();
    for(const [i,input] of (request.inputs||[]).entries()){
      const row=result.rows.find(r=>r.id===input.id);
      if(!row)return out(false,'Choose a rule number from the last check.');
      const options=row.parts.map((p,j)=>(j+1)+'. '+p.label).join(' ');
      if(!row.parts.length||input.part!==null&&!row.parts[input.part-1])return out(false,'Rule '+row.id+' has '+row.parts.length+' checked condition(s). '+options);
      if(input.part===null&&!input.met&&row.parts.length>1){
        const prompt='Which condition would fail? Rule '+row.id+': '+options+' Say “condition 1” or “cancel scenario edit”. No changes yet.';
        last.scenarioChoice={request,index:i,count:row.parts.length,prompt};
        return out(false,prompt);
      }
      for(let j=1;j<=row.parts.length;j++)if(input.part===null||input.part===j){
        const key=row.id+':'+j;
        if(seen.has(key))return out(false,'Rule '+row.id+', condition '+j+' appears twice. Give one outcome per condition. The scenario is unchanged.');
        seen.add(key);
      }
      if(request.action==='edit')changes[request.index]=input;
      else if(request.action==='correct'){
        const matches=before.flatMap((x,k)=>x.id===input.id&&(x.part===input.part||row.parts.length===1)?[k]:[]);
        if(matches.length!==1)return out(false,'Choose the exact assumption to change. Try “change assumption 1 to failed”.\n'+assumptionList(before));
        changes[matches[0]]=input;
      }else changes.push(input);
    }
    if(changes.length>20)return out(false,'Keep up to 20 assumptions. No scenario changes were applied.');
    if(navigate||request.action==='reset'||JSON.stringify(before)!==JSON.stringify(changes)){
      delete last.pinRule;delete last.merge;delete last.compact;
    }
    if(request.action==='reset')delete last.scenarioHistory;
    else if(!navigate&&JSON.stringify(before)!==JSON.stringify(changes)){
      last.scenarioHistory={past:[...history.past,before].slice(-20),future:[]};
    }
    if(!changes.length){
      delete last.scenario;
      return out(true,'Back to the actual check from '+stamp(Math.floor(last.at/1000))+'.\n'+report(result));
    }
    const lines=['Hypothetical checklist on '+result.market.toUpperCase()+' using the check at '+stamp(Math.floor(last.at/1000))+'.'];
    const rows=result.rows.map(row=>{
      const parts=assumedParts(row,changes);
      parts.forEach(({owner,met:assumed},i)=>{
        if(owner==null)return;
        const p=row.parts[i];
        lines.push('Rule '+row.id+', condition '+(i+1)+' · '+p.label+' — observed '+(p.met==null?'unknown':p.met?'yes':'no')+', assumed '+(assumed?'yes':'no')+'.');
      });
      return {...row,status:ruleStatus(parts,row.unchecked),parts};
    });
    for(const row of rows){
      const details=row.parts.flatMap((p,i)=>p.met===true?[]:[(i+1)+'. '+p.label+(p.met==null?' (unknown)':' (no)')]);
      if(row.unchecked.length)details.push('manual review required');
      if(row.stale)details.push('old candle');
      lines.push('Rule '+row.id+(row.section==='exit'?' (exit)':row.side?' ('+row.side+')':'')+' — '+row.status.toUpperCase()+
        (details.length?' · '+details.join(', '):'')+'.');
    }
    for(const side of ['long','short']){
      const group=rows.filter(r=>r.section!=='exit'&&(!r.side||r.side===side));
      if(group.some(r=>r.side===side))lines.push(side+' · '+group.filter(r=>r.status==='met').length+' of '+group.length+' entry and filter rules fully met.');
    }
    if(result.cannot)lines.push(result.cannot+' statement(s) remain outside this check.');
    lines.push('Each condition is assumed independently. No price simulation or changes to your rules. Say “which assumptions matter?”, “list scenario assumptions”, “undo last assumption”, “undo scenario edit” or “show actual results”.',
      last.scenarioPin?'Say “compare scenarios” to review the pinned version.':'Say “pin this scenario” to compare it with another version in this check.');
    last.scenario=changes;
    return out(true,lines.join('\n'));
  }
  // Select individual conditions independently of the overall rule status.
  // A failed test can otherwise conceal a second, unmeasurable test.
  function recheckRequest(q,last){
    const cmd=q.replace(/[?.!]+$/,'');
    const number=word=>Number(word)||ruleNumbers.indexOf(word)+1;
    const direct=/^(?:trace|inspect|show) condition ([1-9]\d?|[a-z]+) (?:of|in|from) rule ([1-9]\d{0,2}|[a-z]+)$/.exec(cmd);
    if(direct&&number(direct[1])&&number(direct[2]))return {link:'open',direct:true,id:number(direct[2]),item:number(direct[1])};
    const line=/^trace (?:the )?(?:extracted |source )?line ([1-9]\d{0,5}|[a-z]+)(?: (?:for |in )?rule ([1-9]\d{0,2}|[a-z]+))?$/.exec(cmd);
    if(line&&number(line[1])&&(!line[2]||number(line[2])))return {link:'line',line:number(line[1]),id:line[2]?number(line[2]):null};
    const trace=/^(?:trace|show (?:me )?(?:the )?(?:chart evidence|source and evidence) for|connect) (?:strategy )?rule (?:number |#)?([1-9]\d{0,2}|[a-z]+)(?: to (?:the |my )?chart)?$/.exec(cmd);
    if(trace&&number(trace[1]))return {link:'open',id:number(trace[1]),item:1};
    if(last.recheck?.selected&&/^(?:where did (?:this|that) issue come from|trace (?:this|that) issue|(?:go )?back to (?:the |my )?(?:selected |original )?issue)$/.test(cmd))
      return {link:'open',...last.recheck.selected};
    if(last.trace){
      if(/^(?:which (?:other )?(?:rules|passages) (?:repeat|share|use) (?:this|that|the same) wording|is (?:this|that) passage repeated|show repeated wording)$/.test(cmd))return {link:'wording'};
      if(/^(?:is (?:this|that) (?:evidence|condition|check) repeated|which (?:other )?(?:rules|conditions) repeat (?:this|that) check|show repeated checks)$/.test(cmd))return {link:'repeated'};
      const nav=/^(?:(?:show|read|open) (?:the )?)?(first|previous|next|last) (checked passage|checked rule|condition|linked condition)$/.exec(cmd);
      if(nav)return {link:nav[2].startsWith('checked')?'rule':'part',move:nav[1]};
      if(/^(?:which (?:other )?(?:rules|passages|conditions) (?:used|use|share) (?:the same|this|that) candle|what else used this candle)$/.test(cmd))return {link:'candle'};
      if(/^(?:which (?:other )?(?:rules|passages) (?:used|use|share) (?:the same|this|that) condition|where else (?:is|was) this condition used)$/.test(cmd))return {link:'same'};
      if(/^(?:repeat (?:the |this )?trace|show (?:me )?(?:the )?linked passage)$/.test(cmd))return {link:'open',...last.trace};
    }
    const delta=cmd.replace(/ since (?:the |my )?(?:last|previous) check$/,'');
    const shift=/^which (?:strategy |rule )?conditions (changed|recovered|started passing|stopped passing|lost evidence|regained evidence|still failed|are still failing|are still unknown)(?: (?:in|for) rule (?:number |#)?([1-9]\d{0,2}|[a-z]+))?$/.exec(delta);
    if(shift&&(!shift[2]||number(shift[2])))return {shift:shift[1],id:shift[2]&&number(shift[2])};
    const pair=/^(?:compare|what (?:has )?changed (?:in|for)) condition (?:number |#)?([1-9]\d{0,2}|[a-z]+) (?:in|of|for) (?:strategy )?rule (?:number |#)?([1-9]\d{0,2}|[a-z]+)$/.exec(delta);
    if(pair&&number(pair[1])&&number(pair[2]))return {shift:'detail',item:number(pair[1]),id:number(pair[2])};
    if(last.recheck?.selected&&/^(?:compare|what (?:has )?changed for) (?:that|this) (?:issue|condition)$/.test(delta))
      return {shift:'detail',...last.recheck.selected};
    const detail=/^(?:explain|why|show(?: me)?|what about) (?:the )?condition (?:number |#)?(\d{1,3}|[a-z]+) (?:in|of|for) (?:strategy )?rule (?:number |#)?(\d{1,3}|[a-z]+)$/.exec(cmd);
    if(detail&&number(detail[1])&&number(detail[2]))return {item:number(detail[1]),id:number(detail[2])};
    const list=/^(what (?:should|do) (?:i|we) (?:need to )?recheck(?: first)?|show (?:me )?(?:the )?(?:strategy )?recheck list|which (?:rule )?conditions (?:lack evidence|need (?:more )?evidence|failed(?: or lack evidence)?)|show (?:me )?(?:the )?(?:failed|unknown) conditions|what failed)(?: (?:in|for|on) (?:the )?(?:rule (?:number |#)?([1-9]\d{0,2}|[a-z]+)|(entries|exits|filters|entry rules|exit rules|long entries|short entries)))?$/.exec(cmd);
    if(list){
      if(list[2]&&!number(list[2])||cmd==='what failed'||cmd==='which conditions failed')return null;
      const mode=/failed or/.test(list[1])?'all':/failed/.test(list[1])?'failed':/evidence|unknown/.test(list[1])?'unknown':'all';
      return {mode,id:list[2]&&number(list[2]),scope:list[3]};
    }
    if(!last.recheck)return null;
    const verify=/^(?:how (?:do|can|should) (?:i|we) (?:verify|resolve|check)|what (?:evidence|data) (?:do|would) (?:i|we|you) need for) (?:issue (?:number |#)?([1-9]\d{0,2}|[a-z]+)|(?:that|this) (?:issue|condition))$/.exec(cmd);
    if(verify&&verify[1]&&number(verify[1]))return {...last.recheck,move:number(verify[1]),guide:'verify'};
    if(last.recheck.selected){
      if(verify&&!verify[1])return {...last.recheck,guide:'verify'};
      if(/^(?:which (?:other )?(?:rules|conditions) (?:share|have) (?:the same|this|that) (?:gap|problem|missing data)|what else needs (?:that|this|the same) data)$/.test(cmd))return {...last.recheck,guide:'shared'};
      if(/^(?:what else (?:is |was )?(?:blocking|holding back) (?:that|this) rule|what (?:else )?would (?:still )?be missing if (?:this|that|it) passed)$/.test(cmd))return {...last.recheck,guide:'remaining'};
    }
    const move=/^(?:(?:show|explain|open|read)(?: me)? (?:the )?)?(first|next|previous|last|second|third) (?:issue|recheck item)$/.exec(cmd);
    const chosen=/^(?:show|explain|open|read)(?: me)? (?:issue|recheck item) (?:number |#)?(\d{1,3}|[a-z]+)$/.exec(cmd);
    if(move||chosen&&number(chosen[1]))return {...last.recheck,move:move?.[1]||number(chosen[1])};
    if(/^(?:repeat|show|go back to|back to) (?:the |that )?(?:list of issues|recheck list again|recheck summary)$/.test(cmd))return {...last.recheck,index:null};
    if(/^(?:only|just|show only) (?:the )?(?:failed|unknown) (?:ones|conditions)$/.test(cmd))return {...last.recheck,mode:cmd.includes('failed')?'failed':'unknown',index:null};
    return null;
  }
  function conditionChanges(last,current,{shift,item,id},now){
    const prior=last.previous;
    if(!prior||prior.at>last.at||now-prior.at>=300000)
      return out(false,'I need two recent matching checks. Say “check again”.');
    const rows=last.result.rows.filter(row=>!id||row.id===id);
    if(!rows.length)return out(false,'That rule was not in the last check.');
    const lines=[last.result.market.toUpperCase()+' · Previous check '+stamp(prior.at/1000)+' · Latest check '+stamp(last.at/1000)+'. No candles refreshed.'];
    const status=p=>p.met==null?'unknown':p.met?'passed':'failed';
    let count=0,source;
    for(const row of rows){
      const old=prior.result.rows.find(r=>r.id===row.id&&r.frame===row.frame);
      const rule=current.study.rules.find(r=>r.id===row.id);
      if(!old||rule?.conditions.length!==row.parts.length||old.parts.length!==row.parts.length||
         old.parts.some((p,i)=>p.label!==row.parts[i].label))
        return out(false,'The conditions no longer line up. Check the strategy again.');
      if(item>row.parts.length)return out(false,'That condition number is outside rule '+id+'.');
      for(const [i,p] of row.parts.entries()){
        if(item&&item!==i+1)continue;
        const a=old.parts[i],clock=CLOCKS.includes(rule.conditions[i].kind);
        if(!clock&&old.at!=null&&row.at!=null&&row.at<old.at)
          return out(false,'Candle history moved backwards for rule '+row.id+'. Run a new check first.');
        const match={
          detail:true,changed:status(a)!==status(p),
          recovered:a.met===false&&p.met===true,
          'started passing':a.met===false&&p.met===true,
          'stopped passing':a.met===true&&p.met===false,
          'lost evidence':a.met!=null&&p.met==null,
          'regained evidence':a.met==null&&p.met!=null,
          'still failed':a.met===false&&p.met===false,
          'are still failing':a.met===false&&p.met===false,
          'are still unknown':a.met==null&&p.met==null
        }[shift];
        if(!match||++count>8)continue;
        const time=r=>clock||r.at==null?'':' · candle opened '+stamp(r.at)+(r.stale?' (stale)':'');
        lines.push('Rule '+row.id+', condition '+(i+1)+(clock||!row.frame?'':' on '+FRAME_NAME(row.frame))+' — '+status(a)+' → '+status(p)+'.',
          'Before'+time(old)+': '+explainPart(a)+'.','Now'+time(row)+': '+explainPart(p)+'.');
        if(!clock&&old.at!=null&&old.at===row.at)lines.push('Same candle time. This does not establish a new candle.');
        if(a.met==null||p.met==null)lines.push('Unknown means missing evidence. It does not establish a failure.');
        if(row.unchecked.length)lines.push('This rule also has wording for manual review.');
        if(item)source=card({study:{...current.study,rules:[rule],manage:[],cannot:[]},approved:true}).rows[0];
      }
    }
    if(!count)lines.push('No matching condition transitions in these checks.');
    if(count>8)lines.push('Showing 8 of '+count+'. Narrow by rule or ask “compare condition one of rule two”.');
    return out(true,lines.join('\n'),source?{rows:[source],actions:[]}:null);
  }
  // Keep the saved reading intact. A shared feed problem can explain several
  // unknowns, but two failed comparisons need not have the same cause.
  function evidenceGuide(x,mode,result,s){
    const {p,row,c,n,rule}=x,lines=[];
    const clock=CLOCKS.includes(c.kind);
    const frame=row.frame?FRAME_NAME(row.frame):'the required timeframe';
    const input=result.market.toUpperCase()+' '+frame;
    const feed=/^(?:candle (?:data unavailable|request)|no (?:candles|candle feed|valid candle timestamps)|latest closed bar rejected|stale feed data|time ran out)/;
    if(mode==='remaining'){
      lines.push('Assume only condition '+n+' changes to passed.');
      const remaining=row.parts.flatMap((part,i)=>i===n-1||part.met===true?[]:['Condition '+(i+1)+' · '+explainPart(part)+'.']);
      lines.push(...remaining);
      if(!remaining.length)lines.push('No other calculated condition in this rule was unresolved.');
      if(rule.unchecked.length)lines.push('Manual wording would still need review on the source card.');
      lines.push('This only covers rule '+row.id+'. The saved result has not changed.');
    }else if(mode==='shared'){
      if(p.met!=null)return ['This condition had a reading. It cannot establish a shared data gap.'];
      if(clock||!row.frame||(!p.warmupShortfall&&!feed.test(p.why)))return ['I can’t trace this issue to a shared candle feed or history shortfall.'];
      let need=p.warmupShortfall||0,others=0;
      for(const r of result.rows){
        if(r.frame!==row.frame)continue;
        const source=s.rules.find(rule=>rule.id===r.id);
        if(!source||source.conditions.length!==r.parts.length)continue;
        r.parts.forEach((part,i)=>{
          if(part.met!=null||CLOCKS.includes(source.conditions[i].kind)||(r===row&&i===n-1))return;
          if(p.warmupShortfall?!part.warmupShortfall:part.why!==p.why)return;
          need=Math.max(need,part.warmupShortfall||0);
          others++;
          if(others<=10)lines.push('Rule '+r.id+', condition '+(i+1)+' · '+part.label+'.');
        });
      }
      lines.unshift(others?input+' · '+others+' other affected condition'+(others===1?'':'s')+'.':'No other condition shared this gap on '+input+'.');
      if(others>10)lines.push('Showing the first ten. Ask “show the unknown conditions” for the full list.');
      if(need)lines.push('The largest shared shortfall was '+need+' closed candle'+(need===1?'':'s')+'. A single continuous history serves all these checks.');
    }else{
      if(rule.yours)lines.push('Check your interpretation of statement '+rule.yours+' against the quoted original.');
      if(c.assumed)lines.push('Confirm the assumed RSI length of 14 against your source.');
      if(c.turned)lines.push('The comparison was reversed from a negative instruction. Check its direction against the quoted wording.');
      if(p.met==null){
        const reason=p.why;
        if(clock)lines.push('Verify the clock and time reference in this passage. More candles cannot supply this reading.');
        else if(p.warmupShortfall)lines.push('Load at least '+requiredBars(c)+' valid closed candles on '+input+'.'+(/ after /.test(reason)?' The usable history restarts after the reported interruption.':''));
        else if(row.stale)lines.push('Check whether the market was closed and whether the '+input+' feed has caught up before retrying.');
        else if(/no candles have closed/.test(reason))lines.push('Wait for a completed '+frame+' candle. The forming price cannot replace its close.');
        else if(/timestamp|rejected/.test(reason))lines.push('Check the timestamps and candle values on '+input+' for conflicts or invalid bars. Reload a clean history before retrying.');
        else if(/supported chart timeframe/.test(reason))lines.push('Confirm the interval in the approved passage and select a supported chart timeframe.');
        else if(feed.test(reason))lines.push('Check that the '+input+' candle feed is connected and returns closed bars before retrying.');
        else if(reason==='no clear swing')lines.push('Identify two distinct confirmed swing points before checking that retracement.');
        else lines.push('Compare the calculation inputs with the passage manually. The saved evidence cannot identify a feed problem.');
        lines.push('An unknown reading is neither a pass nor a failure.');
      }
      lines.push(reviewCue(c),'Say “check again” for a fresh strategy reading or “what else is blocking this rule?”');
    }
    return lines;
  }
  // Follow approved passages in source order, independently of the list
  // of issues (which is sorted by missing evidence first).
  function traceEvidence(last,current,request){
    const {result}=last,s=current.study;
    const rules=s.rules.slice().sort((a,b)=>a.offset-b.offset);
    const byId=new Map(result.rows.map(row=>[row.id,row]));
    const move=(i,size)=>request.move==='first'?0:request.move==='last'?size-1:i+(request.move==='next'?1:-1);
    let target=request.link==='open'?request:last.trace;
    if(request.link==='line'){
      const candidates=rules.filter(r=>current.lineOf(r)===request.line&&(!request.id||r.id===request.id));
      if(!candidates.length)return out(false,'No checked '+(request.id?'rule '+request.id:'rule')+' starts on extracted line '+request.line+'. I kept your place.');
      if(candidates.length>1)return out(false,'Multiple checked rules start on extracted line '+request.line+'. Choose rule '+candidates.map(r=>r.id).join(' or ')+'. Try “trace line '+request.line+' rule '+candidates[0].id+'”.');
      target={id:candidates[0].id,item:1};
    }
    if(!target)return out(false,'Choose a rule to trace first.');
    let pos=rules.findIndex(r=>r.id===target.id),item=target.item;
    if(pos<0)return out(false,'That rule was absent from this check. I kept your place.');
    if(request.link==='rule'){pos=move(pos,rules.length);item=1;}
    const rule=rules[pos];
    if(!rule)return out(false,'No checked passage in that direction. I kept your place.');
    if(request.link==='part')item=move(item-1,rule.conditions.length)+1;
    const row=byId.get(rule.id),c=rule.conditions[item-1],p=row?.parts[item-1];
    if(!c||!p||p.label!==label(c))return out(false,'No matching condition in this passage. I kept your place.');
    const source=r=>{
      const cardRow=card({study:{...s,rules:[r],manage:[],cannot:[]},approved:true}).rows[0];
      const line=current.lineOf(r);
      if(line)cardRow.head+=' · extracted line '+line;
      return cardRow;
    };
    const view={rows:[source(rule)],actions:[]};
    const lines=['Saved check · '+result.market.toUpperCase()+' · '+stamp(last.at/1000)+'. No candles refreshed.',
      'Rule '+rule.id+' · condition '+item+' of '+rule.conditions.length+' · '+row.status+' overall.',explainPart(p)+'.'];
    const clock=CLOCKS.includes(c.kind);
    lines.push(clock?'This condition uses the check time.':row.at==null?'No candle was available.':
      FRAME_NAME(row.frame)+' candle opened '+stamp(row.at)+'.'+(row.stale?' The feed was stale.':''));
    if(rule.yours)lines.push('You supplied the interpretation of statement '+rule.yours+'.');
    if(rule.unchecked.length)lines.push('Some wording still needs manual review.');
    if(request.link==='wording'){
      // Quotes are capped at 400 characters. Equal excerpts do not establish
      // that two full sentences (or their user interpretations) are equal.
      const matches=rules.filter(r=>r.id!==rule.id&&r.quote===rule.quote);
      lines.push(matches.length+' other checked passage'+(matches.length===1?'':'s')+' with the same '+(rule.quote.length>=400?'saved excerpt':'wording')+'.');
      for(const r of matches){
        const line=current.lineOf(r);
        const same=r.conditions.map(label).includes(p.label);
        lines.push('Rule '+r.id+(line?' · extracted line '+line:'')+' · '+(same?'includes this check':'different interpreted checks')+'.');
        if(view.rows.length<9)view.rows.push(source(r));
      }
      if(matches.length)lines.push('Repeated wording alone does not establish independent evidence.');
    }else if(request.link==='repeated'||request.link==='candle'||request.link==='same'){
      const candle=request.link==='candle';
      const repeated=request.link==='repeated';
      if((candle||repeated&&!clock)&&(clock||row.at==null))return out(false,lines.join('\n')+'\nThere is no candle to cross-reference here.',view);
      const links=[];
      for(const r of rules){
        const other=byId.get(r.id);
        if(!other||!repeated&&r.id===rule.id)continue;
        for(const [index,cond] of r.conditions.entries()){
          if(r.id===rule.id&&index===item-1)continue;
          const part=other.parts[index];
          if(!part||part.label!==label(cond))continue;
          if(candle?CLOCKS.includes(cond.kind)||other.at!==row.at||other.frame!==row.frame:part.label!==p.label)continue;
          if(repeated&&(cond.kind!==c.kind||!clock&&(other.at!==row.at||other.frame!==row.frame)))continue;
          links.push({r,other,part,index});
        }
      }
      lines.push(links.length+' other condition'+(links.length===1?'':'s')+' with '+(repeated?'the same interpreted check and '+(clock?'check time.':'candle.'):candle?'the same timeframe and opening time.':'the same interpreted check across timeframes.'));
      if(repeated&&links.length)lines.push('These references share an input. Count them as repeated checks, even when the overall rules have different outcomes.');
      const shown=new Set([rule.id]);
      for(const {r,other,part,index} of links.slice(0,8)){
        lines.push('Rule '+r.id+', condition '+(index+1)+(candle||clock||!other.frame?'':' on '+FRAME_NAME(other.frame))+' — '+explainPart(part)+'.');
        if(!shown.has(r.id)){shown.add(r.id);view.rows.push(source(r));}
      }
      if(links.length>8)lines.push('Showing the first eight matches in document order.');
      if(links.length)lines.push('Say “trace condition '+(links[0].index+1)+' of rule '+links[0].r.id+'” to inspect that exact reference.');
    }else lines.push('Try “which other rules used this candle?” or “next checked passage”.');
    last.trace={id:rule.id,item};
    return out(true,lines.join('\n'),view);
  }
  function recheckReview(last,current,request,now){
    if(request.link){
      const reply=traceEvidence(last,current,request);
      if(reply.ok&&request.direct)delete last.recheck;
      return reply;
    }
    if(request.shift){
      if(last.recheck&&(request.id!==last.recheck.selected?.id||request.item!==last.recheck.selected?.item))
        delete last.recheck.selected;
      return conditionChanges(last,current,request,now);
    }
    const {result}=last,s=current.study,{id,scope,mode,item,move}=request;
    const rows=result.rows.filter(r=>id?r.id===id:!scope||(
      scope==='filters'?r.section==='filter':scope.startsWith('exit')?r.section==='exit':
      r.section==='entry'&&(!/^(long|short) /.test(scope)||r.side===scope.split(' ')[0])));
    if(!rows.length)return out(false,'No such rule or section was in the last check. Use a rule number from that report.');
    const issues=[];
    let manual=0;
    for(const row of rows){
      const rule=s.rules.find(r=>r.id===row.id);
      if(!rule||row.parts.length!==rule.conditions.length)return out(false,'The checked conditions and document no longer line up. Check the strategy again.');
      if(row.unchecked.length)manual++;
      row.parts.forEach((p,i)=>{
        if(item?i+1!==item:mode==='unknown'?p.met!=null:mode==='failed'?p.met!==false:p.met===true)return;
        issues.push({row,rule,p,c:rule.conditions[i],n:i+1});
      });
    }
    if(item&&!issues.length)return out(false,'That condition number is outside rule '+id+'. It had '+rows[0].parts.length+' checked conditions.');
    issues.sort((a,b)=>Number(a.p.met!=null)-Number(b.p.met!=null));
    const header='Saved check · '+result.market.toUpperCase()+' · '+stamp(last.at/1000)+'. No candles refreshed.';
    const name=x=>'Rule '+x.row.id+', condition '+x.n+(x.row.frame&&!CLOCKS.includes(x.c.kind)?' on '+FRAME_NAME(x.row.frame):'');
    let index=item?0:request.guide?request.index:null;
    if(move)index=move==='last'?issues.length-1:move==='next'?(request.index??-1)+1:
      move==='previous'?(request.index??0)-1:typeof move==='number'?move-1:['first','second','third'].indexOf(move);
    if(index!=null&&!issues[index])return out(false,'No issue at that position. There are '+issues.length+' in this list. I kept your place.');
    if(!item)last.recheck={mode,id,scope,index};
    else delete last.recheck;
    if(index!=null){
      const x=issues[index],{row,p,c,rule}=x;
      if(!item)last.recheck.selected={id:row.id,item:x.n};
      const lines=[header,(item?'':'Issue '+(index+1)+' of '+issues.length+'. ')+name(x)+'.',explainPart(p)+'.'];
      if(!CLOCKS.includes(c.kind)&&row.at!=null)lines.push('Candle opened '+stamp(row.at)+'.'+(row.stale?' The feed was stale.':''));
      if(request.guide)lines.push(...evidenceGuide(x,request.guide,result,s));
      else if(p.met==null)lines.push('Unverified. Missing evidence cannot establish a failed condition. Recheck the data before interpreting this rule.');
      else{
        const m=p.measurement;
        if(m?.cross&&p.met===false){
          const beyond=(a,b)=>m.op==='above'?a>b:a<b;
          if(beyond(m.a,m.b)&&beyond(m.p,m.q))lines.push('Both completed candles already had the required relationship. No fresh crossing occurred.');
          else if(!beyond(m.a,m.b))lines.push('The latest value did not finish strictly '+m.op+' the reference.');
        }
        lines.push(reviewCue(c));
      }
      if(rule.unchecked.length&&request.guide!=='remaining')lines.push('This rule also includes wording for manual review.');
      if(c.assumed&&request.guide!=='verify')lines.push('RSI length 14 was assumed.');
      if(!item&&!request.guide)lines.push('Ask “how do I verify this issue?”'+(p.met==null?' or “which other rules share this gap?”':'')+' Or say “trace this issue”.');
      if(!item&&index+1<issues.length)lines.push('Say “next issue” to continue.');
      const source=card({study:{...s,rules:[rule],manage:[],cannot:[]},approved:true}).rows[0];
      return out(true,lines.join('\n'),{rows:[source],actions:[]});
    }
    const unknown=issues.filter(x=>x.p.met==null).length;
    const lines=[header,'Selected conditions — '+unknown+' unknown, '+(issues.length-unknown)+' failed.'];
    if(unknown)lines.push('Missing evidence comes first. Conditions within each group follow document order.');
    for(const [i,x] of issues.slice(0,10).entries())lines.push((i+1)+'. '+name(x)+' — '+explainPart(x.p)+'.');
    if(issues.length>10)lines.push('Showing the first 10. Say “show issue 11” for the next one.');
    if(manual)lines.push(manual+(manual===1?' rule also has':' rules also have')+' unchecked wording. Ask “what needs manual review?”');
    if(issues.length)lines.push('Say “explain the first issue” for its evidence and original passage.');
    else lines.push('No matching conditions in this selection.');
    return out(true,lines.join('\n'));
  }
  // Bound individual checklist counts, never infer that all open rules can
  // pass together. A fresh failure is decisive even beside a missing input.
  function evidenceState(row,rule){
    const failed=[],missing=[];
    row.parts.forEach((p,i)=>{
      if(p.met===false)failed.push(i+1);
      if(p.met==null)missing.push(i+1);
    });
    const manual=!!rule.unchecked.length;
    const failedClock=failed.some(n=>CLOCKS.includes(rule.conditions[n-1].kind));
    const key=row.stale&&!failedClock?'stale':failed.length?'failed':missing.length?(manual?'both':'data'):manual?'manual':'met';
    return {key,failed,missing,manual};
  }
  function boundChanges(last,current,request,now){
    const previous=last.previous;
    if(!previous||!(now>=previous.at&&now-previous.at<300000))
      return out(false,'I need two recent checks on the same chart. Say “check again” first.');
    const {study,lineOf}=current;
    const names={met:'met',failed:'failed',manual:'unchecked wording',data:'missing data',both:'missing data and wording',stale:'old reading'};
    const scope=request.scope;
    const rows=last.result.rows.filter(r=>scope==='all'||(scope==='exits'?r.section==='exit':
      r.section!=='exit'&&(scope==='entries'||!r.side||r.side===scope)));
    if(!rows.length||(['long','short'].includes(scope)&&!rows.some(r=>r.side===scope)))return out(false,'No matching approved rules in these checks.');
    const before=[],after=[],notes=[],view={rows:[],actions:[]};
    for(const row of rows){
      const old=previous.result.rows.find(r=>r.id===row.id),rule=study.rules.find(r=>r.id===row.id);
      if(!rule||!old||row.frame!==old.frame||row.parts.length!==rule.conditions.length||old.parts.length!==row.parts.length||
        old.parts.some((p,i)=>p.label!==row.parts[i].label))return out(false,'The two readings no longer match the approved rules.');
      if(old.at!=null&&row.at!=null&&old.at>row.at)return out(false,'Candle history moved backwards for rule '+row.id+'. Check again before comparing.');
      const a=evidenceState(old,rule),b=evidenceState(row,rule);
      before.push(a.key);after.push(b.key);
      const gained=a.missing.filter(n=>!b.missing.includes(n)),lost=b.missing.filter(n=>!a.missing.includes(n));
      const changed=a.key!==b.key||gained.length||lost.length;
      if(request.filter==='changed'&&!changed||request.filter==='gained'&&!gained.length||
         request.filter==='lost'&&!lost.length||request.filter==='blocked'&&!(a.key==='failed'&&b.key==='failed'))continue;
      const source=lineOf(rule);
      const details=[names[a.key]+' → '+names[b.key]];
      if(gained.length||lost.length){
        const status=k=>k==='failed'?'NOT MET':k==='met'?'MET':'UNKNOWN';
        details.push(status(a.key)+' → '+status(b.key));
      }
      if(gained.length)details.push('newly measurable conditions '+gained.join(', '));
      if(lost.length)details.push('lost readings for conditions '+lost.join(', '));
      if(b.failed.length)details.push((row.stale?'previously failed ':'failed ')+'conditions '+b.failed.join(', '));
      if(row.stale)details.push('refresh the old candle before relying on it');
      if(b.manual)details.push('source wording still needs manual review');
      if(old.at!=null&&row.at!=null)details.push(old.at===row.at?'same candle':'newer candle');
      notes.push('Rule '+row.id+(source?' · line '+source:'')+' — '+details.join('. ')+'.');
      view.rows.push(card({study:{rules:[rule],manage:[],cannot:[],asks:[]},approved:true}).rows[0]);
    }
    const count=(keys,k)=>keys.filter(v=>v===k).length;
    const lines=['Two recorded checks • '+last.result.market.toUpperCase()+' • '+scope+' • '+rows.length+' rules.',
      'Fully met — '+count(before,'met')+' → '+count(after,'met')+'. Possible maximum — '+
      (rows.length-count(before,'failed'))+' → '+(rows.length-count(after,'failed'))+'.',
      'The maximum counts individual rules if all unresolved checks cleared. They may conflict. Hypothetical edits are excluded.',
      ...(notes.length?notes:['No rules match that comparison filter.']),NOT_EDGE];
    last.boundScope=scope;
    return out(true,lines.join('\n'),view);
  }
  function evidenceBounds(last,current,scope){
    const {study:s,lineOf}=current;
    const rows=last.result.rows.filter(r=>scope==='all'||(scope==='exits'?r.section==='exit':
      r.section!=='exit'&&(scope==='entries'||!r.side||r.side===scope)));
    if(!rows.length||(['long','short'].includes(scope)&&!rows.some(r=>r.side===scope)))
      return out(false,'No matching approved rules for '+scope+' in this check.');
    const buckets={met:[],failed:[],data:[],manual:[],both:[],stale:[]};
    const view={rows:[],actions:[]},notes=[];
    for(const row of rows){
      const rule=s.rules.find(x=>x.id===row.id);
      if(!rule||!row.parts.length||rule.conditions.length!==row.parts.length)
        return out(false,'I cannot match this check to the approved source. Check the strategy again.');
      const {key,failed,missing,manual}=evidenceState(row,rule);
      buckets[key].push(row.id);
      const source=lineOf(rule);
      const why=[];
      if(row.stale)why.push('old candle, recheck before relying on the reading');
      if(failed.length)why.push((row.stale?'previously failed ':'failed ')+'condition '+failed.join(', '));
      if(missing.length)why.push('missing '+missing.map(n=>'condition '+n+' ('+row.parts[n-1].why+')').join(', '));
      if(manual)why.push('unchecked wording on source card');
      if(key==='failed'&&(missing.length||manual))why.push('filling the gaps alone cannot clear this failure');
      if(rule.yours)why.push('your interpretation of statement '+rule.yours);
      if(rule.conditions.some(c=>c.assumed))why.push('assumed RSI length 14');
      notes.push('Rule '+row.id+(source?' · line '+source:'')+' — '+(why.join('. ')||'all checked conditions passed')+'.');
      view.rows.push(card({study:{rules:[rule],manage:[],cannot:[],asks:[]},approved:true}).rows[0]);
    }
    const {met,failed,data,manual,both,stale}=buckets;
    const lines=['Last approved check • '+last.result.market.toUpperCase()+' • '+scope+'.',
      'Fully met with current evidence — '+met.length+' of '+rows.length+'. At most '+(rows.length-failed.length)+' if every unresolved rule cleared.',
      'This is an upper bound on individual rules. They may not all be compatible.'];
    for(const [label,ids] of [['Already failed',failed],['Data alone could settle',data],['Manual review only',manual],
      ['Data and wording both unresolved',both],['Refresh old readings',stale]])
      if(ids.length)lines.push(label+' • '+ids.join(', ')+'.');
    if(data.length||both.length||stale.length)lines.push('Say “check again” to refresh readings.');
    if(manual.length||both.length)lines.push('Say “show unchecked wording” to review manual items.');
    const skipped=s.cannot.filter(x=>!x.given&&x.why!==ADDRESSED).length;
    if(skipped||s.manage.length)lines.push('Outside these counts across the document • '+skipped+' unparsed statements and '+s.manage.length+' management notes.');
    lines.push(...notes,'Only the saved check is counted. Hypothetical changes are excluded.',NOT_EDGE);
    return out(true,lines.join('\n'),view);
  }
  // A longer sample can close several evidence gaps at once. Each timeframe
  // has a small set of useful depths, one per distinct rule requirement.
  function historyPlan(last,current,{scope,budget,details}){
    const groups=new Map(),blocked=[],eligible=[],view={rows:[],actions:[]};
    const rows=last.result.rows.filter(r=>scope==='all'||(scope==='exits'?r.section==='exit':
      r.section!=='exit'&&(scope==='entries'||!r.side||r.side===scope)));
    if(!rows.length||(['long','short'].includes(scope)&&!rows.some(r=>r.side===scope)))return out(false,'No matching approved rules for that selection.');
    for(const row of rows){
      const rule=current.study.rules.find(r=>r.id===row.id);
      if(!rule||!row.parts.length||rule.conditions.length!==row.parts.length)return out(false,'Check the strategy again to match its source.');
      const state=evidenceState(row,rule),line=current.lineOf(rule);
      const label='Rule '+row.id+(line?' · line '+line:'');
      if(state.key==='met')continue;
      const gaps=state.missing.map(n=>row.parts[n-1].warmupShortfall);
      const reason=({failed:'already failed',stale:'refresh old prices first',manual:'review unchecked wording',both:'needs both data and manual review'})[state.key];
      if(reason||!row.frame||!gaps.length||gaps.some(n=>!Number.isInteger(n)||n<=0)){
        blocked.push({rule,label,reason:reason||'another input is missing or the sample size is unknown'});
        continue;
      }
      const item={rule,label,need:Math.max(...gaps),frame:row.frame,conditions:state.missing};
      if(!groups.has(row.frame))groups.set(row.frame,[]);
      groups.get(row.frame).push(item);
      eligible.push(item);
    }
    // Keep the cheapest way to cover each possible count. Never allocate an
    // array by user-specified budget. Stable ties follow the recorded order.
    let best=new Map([[0,{cost:0,items:[],steps:[]}]]);
    for(const [frame,items] of groups){
      const next=new Map(best);
      for(const depth of new Set(items.map(x=>x.need))){
        const hits=items.filter(x=>x.need<=depth);
        for(const [count,prev] of best){
          const cost=prev.cost+depth,n=count+hits.length;
          if(cost>budget||next.has(n)&&next.get(n).cost<=cost)continue;
          next.set(n,{cost,items:prev.items.concat(hits),steps:prev.steps.concat({frame,depth,hits})});
        }
      }
      best=next;
    }
    const chosen=best.get(Math.max(...best.keys()));
    const pending=eligible.filter(x=>!chosen.items.includes(x));
    const lines=['History plan • '+last.result.market.toUpperCase()+' • '+scope+'.',
      'Extra closed candles needed across timeframes • '+chosen.cost+(Number.isFinite(budget)?' of '+budget:'')+'. Could make '+chosen.items.length+' of '+eligible.length+' history-only gaps measurable.'];
    chosen.steps.sort((a,b)=>b.hits.length*a.depth-a.hits.length*b.depth||a.depth-b.depth);
    for(const [i,step] of chosen.steps.entries()){
      lines.push((i+1)+'. '+FRAME_NAME(step.frame)+' • '+step.depth+' more valid closed candles for rules '+step.hits.map(x=>x.rule.id).join(', ')+'.');
    }
    if(pending.length)lines.push('Outside this budget • rules '+pending.map(x=>x.rule.id).join(', ')+'.');
    if(blocked.length)lines.push('History alone cannot settle • rules '+blocked.map(x=>x.rule.id).join(', ')+'.');
    for(const item of [...chosen.items,...pending,...blocked]){
      const {rule,label}=item;
      if(details==='blocked'&&!item.reason||details==='selected'&&!chosen.items.includes(item))continue;
      lines.push(label+' — '+(item.reason||FRAME_NAME(item.frame)+' needs '+item.need+' more for conditions '+item.conditions.join(', '))+'.');
      view.rows.push(card({study:{rules:[rule],manage:[],cannot:[],asks:[]},approved:true}).rows[0]);
    }
    lines.push('This maximizes measurable rules, then minimizes extra candles. Shared history counts once per timeframe. Steps start with the most rules per candle.',
      'Only the recorded check is used. Extra history must be continuous and valid. A measurable rule can still fail. No prices were refreshed.',NOT_EDGE);
    last.historyPlan={scope,budget};
    return out(true,lines.join('\n'),view);
  }
  function followup(text,env){
    const last=STATE.get(env)?.lastCheck;
    if(!last||typeof text!=='string'||text.length>200)return null;
    const q=text.trim().toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').replace(/^(?:please |can you |could you )/,'');
    const rule=/^(?:why|explain|what about) rule (?:number |#)?([1-9]\d{0,2}|[a-z]+)[?.!]*$/.exec(q);
    const source=/^(?:show (?:me )?(?:the )?(?:source|quote|passage|evidence) for rule|quote rule|where did rule) (?:number |#)?([1-9]\d{0,2}|[a-z]+)(?: come from)?[?.!]*$/.exec(q);
    const distance=/^(how (?:far off|close) (?:is|was)|what (?:is|was) the (?:gap|margin) for|did) (?:strategy )?rule (?:number |#)?([1-9]\d{0,2}|[a-z]+)( get (?:closer|further away|farther away)(?: since (?:the )?last check)?)?[?.!]*$/.exec(q);
    const measured=distance&&(distance[1]==='did')===!!distance[3];
    const ref=rule||source||(measured&&[null,distance[2]]);
    const id=ref&&(+ref[1]||ruleNumbers.indexOf(ref[1])+1);
    const mode=measured&&id?(distance[3]?'progress':'distance'):source&&id?'source':
      /^(?:how many more (?:closed )?(?:candles|bars) (?:do (?:you|we|i) need|are needed)|which time ?frames (?:need more data|are missing data)|show (?:the )?warmup gaps)[?.!]*$/.test(q)?'history':
      /^(?:what did you assume|what assumptions did you make|(?:show|list) (?:the |your )?(?:strategy )?assumptions)[?.!]*$/.test(q)?'assumptions':
      /^(?:what (?:still )?needs manual review|what did you skip|show (?:the )?(?:skipped statements|unchecked wording|manual items))[?.!]*$/.test(q)?'manual':
      /^(?:which (?:rules|conditions) (?:are|were) (?:still )?unknown|what (?:is|was) (?:still )?unknown|what data (?:is|was) missing|which candles (?:are|were) (?:old|stale)|show (?:the )?evidence gaps)[?.!]*$/.test(q)?'gaps':null;
    const compare=/^(?:what (?:has )?changed(?: since (?:the )?(?:last|previous) check)?|which rules changed|compare (?:the |my )?(?:last )?two checks)[?.!]*$/.test(q)?{}:comparisonScope(q);
    const missing=/^(?:what(?:'s| is) (?:still )?missing|what failed|which (?:rules|conditions) (?:failed|are not met|aren't met)|what's holding it back)[?.!]*$/.test(q);
    const repeat=/^(?:check (?:it )?again|recheck|run (?:it|the check) again)[?.!]*$/.test(q);
    const scenario=scenarioRequest(q,last);
    const recheck=recheckRequest(q,last);
    const bounds=/^(?:how many (?:strategy )?rules (?:could still pass|could still be met|are still possible)|which rules (?:could more data settle|are blocked anyway)|show (?:the )?(?:strategy |rule )?evidence bounds|could (?:the )?missing data change (?:this|the result))(?: for (?:the )?(long|short|entries|exits|long entries|short entries))?[?.!？]*$/.exec(q);
    const delta=/^(?:compare (?:the )?(?:strategy |rule )?evidence bounds|how (?:did|have) (?:the )?evidence bounds change(?:d)?|which rules (gained data|lost data|stayed blocked|changed evidence status))(?: for (?:the )?(long|short|entries|exits|long entries|short entries))?[?.!？]*$/.exec(q);
    const short=last.boundScope&&/^(?:show |which )?(?:only )?(?:(?:the )?(?:ones|rules) (?:that )?)?(gained data|lost data|stayed blocked|changed evidence status|all compared rules)[?.!？]*$/.exec(q);
    const change=(delta||short)&&{scope:delta?(delta[2]||'all').split(' ')[0]:last.boundScope,
      filter:({'gained data':'gained','lost data':'lost','stayed blocked':'blocked','changed evidence status':'changed'})[(delta||short)[1]]||'all'};
    const plan=/^(?:which (?:strategy )?history should (?:i|we) (?:load|check) first|(?:show|plan) (?:the |my )?(?:strategy )?(?:history plan|warmup priorities)|prioritize strategy history)(?: for (?:the )?(long|short|entries|exits|long entries|short entries))?(?: with (?:up to )?(\d{1,5}) (?:more |extra )?(?:closed )?(?:candles?|bars?))?[?.!？]*$/.exec(q);
    const revise=last.historyPlan&&/^(?:what if (?:i|we) (?:only )?(?:have|load)|try|use up to) (\d{1,5}) (?:more |extra )?(?:closed )?(?:candles?|bars?)(?: instead)?[?.!？]*$/.exec(q);
    const select=last.historyPlan&&/^(?:show (?:the )?(selected rules|blocked rules|full history plan)|remove the history limit)[?.!？]*$/.exec(q);
    const history=plan?{scope:(plan[1]||'all').split(' ')[0],budget:plan[2]?Number(plan[2]):Infinity}:
      revise?{scope:last.historyPlan.scope,budget:Number(revise[1])}:select?{...last.historyPlan,
        budget:select[1]?last.historyPlan.budget:Infinity,details:select[1]?.split(' ')[0]}:null;
    if(!history&&!change&&!bounds&&!mode&&!id&&!missing&&!repeat&&!compare&&!scenario&&!recheck)return null;
    const age=env.now()-last.at,st=env.chartState?.();
    if(age<0||age>=300000||last.chart!==chartKey(st)||last.approval!==JSON.stringify(saved(env))||st&&env.drawingChart?.(st)?.replay?.())return null;
    return {repeat,id,compare,mode,scenario,recheck,change,history,bounds:bounds&&(bounds[1]||'all').split(' ')[0]};
  }
  function stopQuestion(text){
    if(typeof text!=='string'||text.length>200)return null;
    const q=text.toLowerCase().trim().replace(/\s+/g,' ').replace(/[?!.]+$/,'').replace(/^(?:please |can you |could you )/,'');
    if(/^(?:where did (?:we|you) stop (?:in|on|with) (?:the |my )?strategy(?: check| review)?|what happened to (?:the |my )?strategy (?:check|review)|why did (?:the |my )?strategy (?:check|review) stop|(?:show|explain) (?:the |my )?(?:stopped|interrupted) strategy (?:check|review)|which timeframes were left in (?:the |my )?strategy check)$/.test(q))return 'status';
    if(/^(?:show|repeat|return to|go back to) (?:me )?(?:the |my )?(?:last|previous) (?:completed |finished )?strategy (?:check|results?|report)$/.test(q))return 'result';
    return null;
  }
  function usableCheck(env,last,now){
    if(!last||!(now>=last.at&&now-last.at<300000))return false;
    const st=env.chartState?.();
    return last.chart===chartKey(st)&&!(st&&env.drawingChart?.(st)?.replay?.())&&last.approval===JSON.stringify(saved(env));
  }
  // Summarize only the measured snapshot. A stale or changed source must
  // never cause a cached passage to be read back in response to a stop.
  function stoppedSummary(env,s,mode){
    const now=env.now(),note=s.stopNote,last=s.lastCheck;
    const fresh=usableCheck(env,last,now);
    if(!fresh)s.lastCheck=null;
    if(mode==='result'){
      if(!fresh)return out(false,'No recent completed check is available for this chart and approval. Say “check my strategy” to read it again.');
      const lines=['Last completed strategy check on '+last.result.market.toUpperCase()+' at '+stamp(last.at/1000)+'. Recorded results only. I haven’t rechecked the document or candles.'];
      for(const row of last.result.rows)lines.push('Rule '+row.id+' • '+row.status.toUpperCase()+(row.frame?' on '+FRAME_NAME(row.frame):'')+
        (row.at?', candle of '+stamp(row.at):'')+(row.stale?' (old candle)':'')+(row.unchecked.length?' • manual review needed':'')+'.');
      if(last.result.cannot)lines.push(last.result.cannot+' document statement(s) were outside the check.');
      if(last.scenario?.length)lines.push('Hypothetical changes are excluded from these results.');
      lines.push('Ask “why rule one” for detail or “check my strategy” for a new reading.');
      return out(true,lines.join('\n'));
    }
    if(!note||!(now>=note.at&&now-note.at<300000)||note.chart!==chartKey(env.chartState?.())||note.approval!==JSON.stringify(saved(env))){
      s.stopNote=null;
      return out(false,'No recent strategy interruption is available here.');
    }
    const lines=[note.stage==='search'?'I stopped while searching your Library for the strategy.':
      note.stage==='document'?'I stopped while reading the strategy document.':'I stopped while waiting for strategy candles.'];
    if(note.stage==='candles'){
      for(const [key,label] of [['returned','Finished requests, including any gaps'],['pending','Still waiting when stopped'],['queued','Never requested']])
        if(note[key].length)lines.push(label+' — '+note[key].map(f=>FRAME_NAME(f)).join(', ')+'.');
    }
    lines.push('No new result was recorded. Nothing restarted.');
    if(fresh)lines.push('The last completed check is from '+stamp(last.at/1000)+'. Say “show my last strategy check”.');
    if(s.draft&&!s.draft.approved)lines.push('Say “resume strategy review” to reopen the earlier draft.');
    else lines.push(note.approval==='null'?'Say “read my strategy” to start again.':'Say “check my strategy” for a fresh check.');
    return out(true,lines.join('\n'));
  }
  // A study session is private to this conversation. Only the reader can
  // mark recall, and a self-rating never changes an answer or approval.
  const QUIZ_WINDOW=15*60000;
  const quizKey=ref=>JSON.stringify(ref&&[ref.fileId,ref.hash,ref.answers,ref.drop,ref.means,ref.at]);
  // A parked session keeps the user's choices and ratings, never the extracted
  // passages. The original file must still be readable before any card returns.
  function pausedQuiz(env){
    const s=STATE.get(env),p=s?.parkedQuiz;
    if(!p)return null;
    try{
      const t=env.now();
      if(t>=p.at&&t<p.until&&JSON.stringify(saved(env))===p.approval&&
        (!p.draft||!s.draft||quizKey(s.draft)===p.key))
        return {remainingMs:p.until-t,token:p.token};
    }catch{}
    s.parkedQuiz=null;
    return null;
  }
  // Only position and self-ratings belong in the paused menu. Nothing here
  // reads the source or claims that the document is still available.
  function pausedQuizProgress(env,token){
    if(!token||pausedQuiz(env)?.token!==token)return null;
    const p=STATE.get(env).parkedQuiz;
    let missed=0,repeated=0,recovered=0;
    for(const [id,rating] of p.ratings){
      const misses=p.attempts.get(id)?.misses||0;
      if(rating==='missed'){missed++;if(misses>1)repeated++;}
      else if(misses)recovered++;
    }
    return 'Question '+(p.index+1)+' of '+p.order.length+' in this set. Whole quiz · '+
      (p.ratings.size-missed)+' correct, '+missed+' missed, '+(p.count-p.ratings.size)+' unanswered.'+
      (repeated?' Missed more than once · '+repeated+'.':'')+(recovered?' Corrected on retry · '+recovered+'.':'');
  }
  function resumeSelection(p,mode){
    if(mode==='next'){
      // Stay in the current exercise. Wrap once, so a skipped earlier
      // question remains reachable without silently changing subsets.
      for(let offset=1;offset<=p.order.length;offset++){
        const index=(p.index+offset)%p.order.length;
        if(!p.ratings.has(p.order[index]))return {order:p.order,index};
      }
      return null;
    }
    const order=Array.from({length:p.count},(_,i)=>i).filter(id=>
      mode==='missed'?p.ratings.get(id)==='missed':!p.ratings.has(id));
    return order.length?{order,index:0}:null;
  }
  function drillRequest(text,env){
    if(typeof text!=='string'||text.length>160)return null;
    const q=text.trim().toLowerCase().replace(/\s+/g,' ').replace(/^(?:please |can you |could you )/,'').replace(/[?.!]+$/,'');
    if(/^(?:(?:show|read) (?:me )?(?:the |my )?paused (?:strategy |playbook )?quiz (?:score|progress)|where did i (?:stop|leave off) in (?:my |the )?(?:paused )?(?:strategy|playbook) quiz|how many (?:missed|unanswered) questions (?:are there )?in (?:my |the )?paused (?:strategy |playbook )?quiz)$/.test(q))return {pausedProgress:true};
    const targeted=/^(?:resume|continue) (?:my |the )?(?:paused )?(?:strategy |playbook )?quiz (?:(?:with|on) (?:only )?(?:the |my )?(missed|unanswered|unrated) (?:questions|ones)(?: only)?|(?:at|from) (?:the )?next (?:unanswered|unrated) question)$/.exec(q);
    if(targeted&&!/[?？]/.test(text)&&(/strategy|playbook/.test(q)||STATE.get(env)?.parkedQuiz))
      return {resume:true,selection:targeted[1]||'next'};
    const park=/^(pause|resume|continue|discard|forget|cancel|stop|end) (?:my |the )?(?:paused )?(?:strategy |playbook )?quiz$/.exec(q);
    if(park&&(!text.includes('?')||/^(?:can you|could you) /i.test(text.trim()))&&
       (/strategy|playbook/.test(q)||STATE.get(env)?.drill||STATE.get(env)?.parkedQuiz)){
      if(park[1]==='pause')return {pause:true};
      if(['resume','continue'].includes(park[1]))return {resume:true};
      return {end:true};
    }
    const start=/^(?:quiz me on|test me on|make (?:me )?(?:a )?quiz (?:from|on)) (?:my |the |this )?(saved |approved )?(strategy|playbook)(?: (entries|exits|filters|rules|rule (?:[1-9]\d{0,2}|[a-z]+)))?$/.exec(q);
    if(start)return {start:true,approved:!!start[1],scope:start[3]||'rules'};
    if(/^(?:what (?:does|did) (?:my|the|this) (?:strategy|playbook) leave (?:out|unspecified)|what(?:'s| is) missing from (?:my|the|this) (?:strategy|playbook)|show (?:my |the )?strategy gaps)$/.test(q))return {gaps:true};
    const active=STATE.get(env)?.drill;
    if(!active||env.now()<active.at||env.now()>=active.until)return null;
    if(/^(?:reveal|show|tell me|give me) (?:the |this )?(?:quiz |strategy )?answer$/.test(q))return {reveal:true};
    if(/^(?:hint|give me a hint|show (?:a |the )?hint)$/.test(q))return {hint:true};
    if(/^(?:repeat|show) (?:the |this )?(?:quiz |strategy )?question$/.test(q))return {repeat:true};
    if(/^(?:retry|practi[cs]e) (?:this|that|the current) (?:quiz )?question$/.test(q))return {retry:true};
    if(/^(?:how am i doing|show (?:my |the )?quiz (?:score|progress))$/.test(q))return {progress:true};
    if(/^(?:review|repeat|quiz me on) (?:the |my )?missed (?:ones|questions|rules)$/.test(q))return {missed:true};
    if(/^(?:what (?:do i keep missing|did i miss|have i missed)|show (?:my |the )?(?:quiz mistakes|missed questions|missed rules)|which (?:questions|rules) did i miss)$/.test(q))return {recap:true};
    if(/^(?:what (?:have i (?:improved|corrected)|did i correct)|show (?:my )?(?:quiz corrections|recovered questions)|how am i doing by section)$/.test(q))return {sections:true};
    const retry=/^(?:review|repeat|quiz me on|practi[cs]e) (?:the |my )?(?:missed (entries|exits|filters|rule [1-9]\d{0,2})|(repeated misses|recovered questions|unrated questions|all questions))$/.exec(q);
    if(retry)return {subset:retry[1]||retry[2]};
    const explain=/^(?:explain|walk me through) (?:my |the )?(?:(first|second|third|last) (?:miss|missed (?:rule|question))|miss (?:number )?([1-9]\d{0,2})|(?:this|that) miss)$/.exec(q);
    if(explain)return {miss:explain[1]||explain[2]||'current'};
    if(text.includes('?'))return null;
    if(/^(?:i got (?:it|that one)(?: right)?|mark (?:it|that) correct)$/.test(q))return {rating:'correct'};
    if(/^(?:i missed (?:it|that one)|mark (?:it|that) missed)$/.test(q))return {rating:'missed'};
    const move=/^(next|previous|skip) (?:quiz |strategy )?question$/.exec(q);
    return move?{move:move[1]==='previous'?-1:1}:null;
  }
  const hintByKind={
    price_ma:'Compare the close with the moving average.',price_cross:'Compare two consecutive closes with the moving average.',
    ma_ma:'Compare the two moving averages.',ma_cross:'Check the order of the averages on two candles.',
    rsi:'Check the RSI period, direction and threshold.',rsi_cross:'Look for a change of side at the RSI threshold.',
    rsi_between:'Recall both ends of the RSI range.',fib:'Which retracement of the last swing matters?',
    sr:'Recall the level and allowed distance.',zone:'Which type of zone must the candle touch?',
    engulfing:'Compare the bodies of the last two candles.',colour:'Compare the open and close.',
    breakout:'Which extreme matters, and over how many earlier candles?',prev:'Which part of the previous candle matters?',
    slope:'Recall the average and how far back to compare it.',level:'Recall the prior period and whether a wick or close matters.',
    session_level:'Recall the session, extreme and required price action.',macd:'Which MACD component and reference matter?'
  };
  function gapSummary(parsed){
    const lines=['Coverage of the rules I could read. No chart check ran.'];
    const missing=['entry','filter','exit'].filter(key=>!parsed.rules.some(r=>r.section===key));
    if(missing.length)lines.push('No active, checkable rule for '+missing.join(' or ')+'. A passage may still describe it.');
    if(!parsed.market&&!parsed.asks.some(x=>x.id==='market'))lines.push('No fixed market in the active review. The chart supplies it.');
    for(const q of [...new Map(parsed.asks.map(a=>[a.id,a])).values()].slice(0,5))lines.push('Unresolved — '+q.text);
    const assumed=parsed.rules.filter(r=>r.conditions.some(c=>c.assumed));
    if(assumed.length)lines.push('RSI length 14 is assumed for rules '+assumed.map(r=>r.id).join(', ')+'.');
    const yours=parsed.rules.filter(r=>r.yours);
    if(yours.length)lines.push('Your interpretations — '+yours.map(r=>'statement '+r.yours+' as rule '+r.id).join(', ')+'.');
    const partial=parsed.rules.filter(r=>r.unchecked.length);
    if(partial.length)lines.push('Partly unchecked rules — '+partial.map(r=>r.id).join(', ')+'.');
    const skipped=parsed.cannot.filter(c=>!c.given&&c.why!==ADDRESSED);
    if(skipped.length)lines.push(skipped.length+' statements need manual review. First is statement '+skipped[0].n+' because it '+skipped[0].why+'.');
    if(parsed.manage.length)lines.push('Management passages left for manual review — '+parsed.manage.length+'.');
    if(parsed.truncated||parsed.extra)lines.push('Only part of this material could be processed.');
    if(lines.length===1)lines.push('No unresolved settings found among the active rules. This does not establish that the document is complete.');
    return out(true,lines.join('\n'));
  }
  function reviewCue(c){
    if(['ma_cross','price_cross','rsi_cross'].includes(c.kind)||c.kind==='macd'&&c.cross)
      return 'Name the relationship on the previous candle and the new side on the last one. Being on that side alone cannot establish a crossing.';
    if(['price_ma','ma_ma','rsi'].includes(c.kind))
      return 'Recall the two values and their order. This comparison does not require them to have switched sides.';
    if(c.kind==='colour')return 'Use the open and close of the same completed candle. An equal open and close satisfies neither direction.';
    if(c.kind==='prev')return 'Name the reference field on the preceding candle, then compare the new close. A wick alone cannot establish this condition.';
    if(c.kind==='breakout')return 'Leave the test candle out of the lookback window. Compare its close with the earlier extreme.';
    if(c.kind==='level'||c.kind==='session_level')return c.how==='sweep'?
      'Recall both the excursion beyond the reference and the close back across it.':
      'Identify the previous reference first. This check needs the close beyond it, not just a wick.';
    if(CLOCKS.includes(c.kind))return 'Identify the time reference and whether the restriction includes or excludes that period.';
    return hintByKind[c.kind]||'Read this condition alongside its source passage and identify the exact comparison.';
  }
  function recallSummary(session,sections){
    const {cards,ratings,attempts}=session;
    const lines=['Self-ratings in this quiz only.'];
    if(sections){
      for(const section of ['entry','filter','exit']){
        const ids=cards.map((_,i)=>i).filter(i=>cards[i].rule.section===section);
        if(!ids.length)continue;
        const correct=ids.filter(i=>ratings.get(i)==='correct'),missed=ids.filter(i=>ratings.get(i)==='missed');
        const recovered=correct.filter(i=>attempts.get(i).misses);
        lines.push(section+' · '+correct.length+' correct, '+missed.length+' missed, '+(ids.length-missed.length-correct.length)+' unrated.'+
          (recovered.length?' Recovered on retry — '+recovered.map(i=>'rule '+cards[i].rule.id+' condition '+(cards[i].index+1)).join(', ')+'.':''));
      }
      lines.push('Say “review recovered questions” or “review unrated questions”.');
    }else{
      const missed=cards.map((_,i)=>i).filter(i=>ratings.get(i)==='missed');
      if(!missed.length)return out(true,'No current misses in this quiz. Say “how am I doing by section?” to check unrated material.');
      for(const [n,i] of missed.slice(0,10).entries()){
        const {rule,index,line}=cards[i],a=attempts.get(i);
        lines.push('Miss '+(n+1)+' · '+rule.section+' rule '+rule.id+', condition '+(index+1)+', line '+line+' · missed on '+a.misses+' of '+a.total+' rated attempts.');
      }
      if(missed.length>10)lines.push('Showing the first 10 of '+missed.length+' misses in source order.');
      lines.push('Say “explain miss 1” for the original passage or “review repeated misses” for questions missed at least twice.');
    }
    return out(true,lines.join('\n'));
  }
  function drillCard(session,cmd){
    const {cards,ratings}=session,score=()=>{
      const missed=[...ratings.values()].filter(v=>v==='missed').length;
      return 'Self-review · '+(ratings.size-missed)+' correct, '+missed+' missed, '+(cards.length-ratings.size)+' unrated.';
    };
    if(cmd.end)return out(true,'Quiz ended. '+score());
    if(cmd.progress)return out(true,score());
    if(cmd.recap||cmd.sections)return recallSummary(session,cmd.sections);
    if(cmd.retry)session.rated=false;
    if(cmd.missed||cmd.subset||cmd.miss){
      const subset=cmd.subset,section={entries:'entry',exits:'exit',filters:'filter'}[subset];
      const retry=cards.map((_,i)=>i).filter(i=>{
        const status=ratings.get(i),misses=session.attempts.get(i)?.misses||0;
        if(subset==='all questions')return true;
        if(subset==='unrated questions')return !status;
        if(subset==='recovered questions')return status==='correct'&&misses>0;
        if(status!=='missed')return false;
        if(subset==='repeated misses')return misses>=2;
        if(section)return cards[i].rule.section===section;
        return !subset||cards[i].rule.id===Number(subset.slice(5));
      });
      if(!retry.length)return out(false,(subset?'No matching questions in this quiz.':'No questions marked missed.')+' '+score());
      const n=cmd.miss==='current'?retry.indexOf(session.order[session.index]):cmd.miss==='last'?retry.length-1:
        cmd.miss?({first:0,second:1,third:2}[cmd.miss]??Number(cmd.miss)-1):0;
      if(!Number.isInteger(n)||n<0||n>=retry.length)return out(false,'That miss is not on the current list. Say “show missed questions”.');
      session.order=retry;session.index=n;session.revealed=false;session.rated=!!cmd.miss;
    }
    const order=session.order;
    if(cmd.rating){
      if(!session.revealed)return out(false,'Reveal the answer first, then mark your recall.');
      const id=order[session.index],attempt=session.attempts.get(id)||{total:0,misses:0};
      // A correction before leaving the card replaces its rating. A return
      // to the question after navigation is a separate recall attempt.
      if(!session.rated)attempt.total++;
      else if(ratings.get(id)==='missed')attempt.misses--;
      if(cmd.rating==='missed')attempt.misses++;
      session.attempts.set(id,attempt);session.rated=true;
      ratings.set(id,cmd.rating);
      return out(true,score()+' Say “next quiz question” or “review missed questions”.');
    }
    if(cmd.move){
      const next=session.index+cmd.move;
      if(next<0||next>=order.length)return out(false,(next<0?'Already at the first question.':'End of this set.')+' '+score()+' Say “review missed questions” or “end quiz”.');
      session.index=next;session.revealed=false;session.rated=false;
    }
    const item=cards[order[session.index]],{rule:r,c,index,line}=item;
    const title=(session.draft&&!session.draft.approved?'Draft · ':'')+'Question '+(session.index+1)+' of '+order.length+' · rule '+r.id+' · '+r.section+(r.side?' · '+r.side:'')+(r.frame?' · '+FRAME_NAME(r.frame):'')+' · text line '+line;
    if(cmd.reveal||cmd.miss){
      session.revealed=!cmd.miss;
      const detail=[label(c)+'.',cmd.miss?reviewCue(c):'',r.yours?'Your interpretation of statement '+r.yours+'.':'',
        c.assumed?'RSI length 14 was assumed.':'',c.turned?'Converted from a negative rule.':'',
        r.unchecked.length?'Other parts of this rule remain unchecked.':'',
        session.answers?'This review includes your answers to missing settings. Compare with the original wording.':''].filter(Boolean).join(' ');
      const row={head:'Original passage · line '+line,note:detail,quote:r.quote};
      if(cmd.miss)return out(true,title+'\n'+detail+'\nYour rating stays unchanged. Say “retry this question” for a new attempt.',{rows:[row],actions:[
        {label:'Retry',command:'retry this question'},{label:'Missed questions',command:'show missed questions'}]});
      return out(true,title+'\n'+detail+'\nSay “I got it” or “I missed it”.',{rows:[row],actions:[
        {label:'Got it',command:'I got it'},{label:'Missed it',command:'I missed it'}]});
    }
    session.revealed=false;
    const prompt='What must you verify for condition '+(index+1)+' of '+r.conditions.length+'?';
    const hint=hintByKind[c.kind]||(CLOCKS.includes(c.kind)?'Recall the session or calendar restriction.':'Recall the required candle pattern.');
    return out(true,title+'\n'+prompt+(cmd.hint?'\n'+hint:'')+'\nSay “reveal answer” to compare with the passage.',{rows:[],actions:[
      {label:'Hint',command:'give me a hint'},{label:'Reveal',command:'reveal answer'},{label:'Next',command:'next quiz question'}]});
  }
  async function studyDrill(cmd,env,api,s,request){
    const at=env.now(),prior=s.drill;
    const live=d=>d&&s.near&&d===s.draft&&env.now()>=s.at&&env.now()-s.at<1.5*HOUR;
    const parked=pausedQuiz(env)&&s.parkedQuiz;
    if(cmd.pausedProgress){
      const progress=pausedQuizProgress(env,parked?.token);
      if(!progress)return out(false,'No paused strategy quiz is available.');
      const choices=['“resume strategy quiz”'];
      if([...parked.ratings.values()].includes('missed'))choices.push('“resume quiz with missed questions”');
      if(parked.ratings.size<parked.count)choices.push('“resume quiz with unanswered questions”');
      return out(true,progress+' Your quiz is still paused. The source will be checked when you resume. Say '+choices.join(' or ')+'.');
    }
    if(cmd.end){
      s.drill=s.parkedQuiz=null;
      if(parked)return out(true,'Discarded the paused strategy quiz. Your strategy is unchanged.');
      if(!prior||at<prior.at||at>=prior.until)return out(false,'There is no current strategy quiz.');
      return drillCard(prior,cmd);
    }
    if(cmd.pause){
      if(parked)return out(true,'The strategy quiz is already paused. Say “resume strategy quiz” or “discard strategy quiz”.');
      if(!prior||at<prior.at||at>=prior.until||prior.approval!==JSON.stringify(saved(env))||
         prior.draft&&(!prior.detached&&!live(prior.draft)||quizKey(prior.draft)!==prior.key))
        return out(false,'There is no current quiz to pause. Start a fresh strategy quiz.');
      const {cards,draft,...progress}=prior;
      const source=draft?{fileId:draft.fileId,hash:draft.hash,answers:{...draft.answers},drop:[...draft.drop],
        means:{...draft.means},at:draft.at,approved:draft.approved}:null;
      s.parkedQuiz={...progress,draft:source,token:Object.freeze({}),count:cards.length,revealed:false};
      s.drill=null;s.near=false;
      return out(true,'Strategy quiz paused at question '+(prior.index+1)+' of '+prior.order.length+
        '. Say “resume strategy quiz” within '+Math.floor((prior.until-at)/1000)+' seconds or “discard strategy quiz”.');
    }
    if(cmd.resume&&!parked)return out(false,'There is no valid paused strategy quiz. Start a new quiz if needed.');
    const resume=cmd.resume?parked:null;
    const selection=cmd.selection&&resumeSelection(resume,cmd.selection);
    if(cmd.selection&&!selection)return out(false,(cmd.selection==='next'?'No unanswered questions remain in this set.':
      cmd.selection==='missed'?'No questions are currently marked missed.':'Every question has a rating.')+' Your quiz is still paused.');
    const fresh=cmd.start||cmd.gaps;
    if(cmd.start)s.drill=s.parkedQuiz=null;
    const d=resume?resume.draft:fresh?(!cmd.approved&&live(s.draft)?s.draft:null):prior.draft;
    const ref=d||saved(env),key=quizKey(ref);
    const stored=saved(env),approval=JSON.stringify(stored),original=d?.study;
    const sameApproval=()=>d&&!d.approved||JSON.stringify(saved(env))===approval&&
      (!d||stored?.fileId===d.fileId&&stored.hash===d.hash)&&(fresh||prior.approval===approval);
    const valid=()=>{
      if(s.request!==request)return false;
      if(resume)return pausedQuiz(env)?.token===resume.token&&resume.key===key;
      if(!sameApproval())return false;
      if(!fresh&&prior.detached){
        if(prior.approval!==JSON.stringify(saved(env)))return false;
      }else if(d&&(!live(d)||d.study!==original))return false;
      return fresh||s.drill===prior&&prior.key===key&&env.now()>=prior.at&&env.now()<prior.until;
    };
    if(!ref||!valid())return out(false,'Start a new strategy quiz after opening your document.');
    const text=await read(api,ref.fileId);
    if(!valid())return retired();
    if(fingerprint(text)!==ref.hash){s.drill=s.parkedQuiz=null;return out(false,'The document changed. Read the strategy again before studying it.');}
    if(!fresh&&!resume)return drillCard(prior,cmd);
    const parsed=original||study(text,ref);
    if(cmd.gaps)return gapSummary(parsed);
    if(parsed.asks.length)return out(false,'Resolve the open strategy settings before starting a quiz. '+parsed.asks[0].text);
    const scope=resume?.scope||cmd.scope;
    const section={entries:'entry',exits:'exit',filters:'filter'}[scope];
    const word=scope.split(' ')[1],id=word&&(Number(word)||ruleNumbers.indexOf(word)+1);
    const cards=[];
    for(const rule of parsed.rules.slice().sort((a,b)=>a.offset-b.offset)){
      if(section&&rule.section!==section||word&&rule.id!==id)continue;
      const line=text.slice(0,rule.offset).split(/\r\n?|\n/).length;
      rule.conditions.forEach((c,index)=>cards.push({rule,c,index,line}));
    }
    if(!cards.length)return out(false,'No matching conditions in the active rules. Ask “show strategy gaps”.');
    if(resume){
      if(cards.length!==resume.count||!valid())return retired();
      s.parkedQuiz=null;
      s.drill={...resume,cards,detached:true,revealed:false,...(selection?{...selection,rated:false}:{})};
      const reply=drillCard(s.drill,{repeat:true});
      reply.text='Strategy quiz resumed. '+reply.text;
      return reply;
    }
    const until=Math.min(at+QUIZ_WINDOW,d?s.at+1.5*HOUR:Infinity);
    if(env.now()<at||env.now()>=until)return retired();
    s.drill={cards,draft:d,key,scope,at,until,approval,answers:Object.keys(ref.answers||{}).length>0,index:0,order:cards.map((_,i)=>i),ratings:new Map(),attempts:new Map()};
    return drillCard(s.drill,cmd);
  }
  function turn(text,env,api){
    if(typeof text!=='string'||typeof api!=='function'||!env?.load)return null;
    const raw=text.trim(),q=raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' '),s=state(env),t=env.now();
    if(!raw||raw.length>200)return null;
    if(comparedRules.has(s.draft)&&!CHECK.test(q)&&!/^check again[.!?]*$/.test(q)&&!comparisonIntent(q.replace(/^(?:please |can you |could you )/,'').replace(/[?.!]+$/,''),s.draft))comparedRules.delete(s.draft);
    stopRead(env,'superseded');
    const request=s.request={},provider=api,last=s.lastCheck;
    api=query=>libraryRead(env,request,provider,query);
    const stopped=()=>{
      if(s.request!==request)return retired();
      const at=env.now();
      s.lastCheck=usableCheck(env,last,at)?last:null;
      s.stopNote={...request.stopInfo,at,chart:request.chart,approval:request.approval};
      return out(false,'Stopped the strategy review. No new reading was recorded. Say “where did we stop in my strategy?” for details.'+
        (s.lastCheck?' Say “show my last strategy check” for the earlier result.':'')+
        (s.draft&&!s.draft.approved?' Your earlier draft remains. Say “resume strategy review” to see it again.':
         saved(env)?' Say “check my strategy” for a fresh check.':' Say “read my strategy” to start again.'));
    };
    const run=f=>({run:async()=>{try{
      if(s.request!==request||request.stopped)return retired();
      const result=await f();
      if(request.stopped)return stopped();
      return s.request===request?result:retired();
    }catch{return request.stopped?stopped():out(false,'That did not work. Nothing was changed.');}}});
    const drill=drillRequest(raw,env);
    if(drill)return run(()=>studyDrill(drill,env,api,s,request));
    s.drill=null;
    const stopMode=stopQuestion(raw);
    if(stopMode)return run(()=>stoppedSummary(env,s,stopMode));
    s.stopNote=null;
    const follow=followup(raw,env),repeat=follow?.repeat;
    if(last&&!follow?.history)delete last.historyPlan;
    if(last&&!follow?.change)delete last.boundScope;
    if(last&&!follow?.recheck?.link)delete last.trace;
    if(last&&!follow?.recheck)delete last.recheck;
    if(last&&!follow?.scenario)delete last.scenarioChoice;
    if(follow&&!repeat)return run(async()=>{
      const c=await current(env,api),st=env.chartState?.();
      if(s.request!==request)return retired();
      if(!c||c.gone||s.lastCheck!==last||last.approval!==JSON.stringify(saved(env))||last.chart!==chartKey(st)||st&&env.drawingChart?.(st)?.replay?.()||
         env.now()<last.at||env.now()-last.at>=300000){
        if(s.lastCheck===last)s.lastCheck=null;
        return out(false,c?.gone||'Check the strategy again on the current chart.');
      }
      if(follow.history)return historyPlan(last,c,follow.history);
      if(follow.change)return boundChanges(last,c,follow.change,env.now());
      if(follow.bounds)return evidenceBounds(last,c,follow.bounds);
      if(follow.recheck)return recheckReview(last,c,follow.recheck,env.now());
      if(follow.scenario)return scenarioReview(last,follow.scenario,c);
      if(follow.mode){
        if(follow.mode==='distance'||follow.mode==='progress')return ruleDistance(last,env.now(),follow.id,follow.mode==='progress');
        const response=reviewCheck(last,c,follow.mode,follow.id);
        if(follow.mode==='source'&&response.ok&&s.draft?.approved&&s.draft.fileId===c.x.fileId&&s.draft.hash===c.x.hash)
          s.draft.sourceId=follow.id;
        return response;
      }
      return follow.compare?compareChecks(last,env.now(),follow.compare):explainCheck(last.result,follow.id);
    });
    const source=sourceRequest(raw,env);
    if(source)return run(async()=>{
      const draft=s.draft,text=await read(api,draft.fileId);
      if(s.request!==request||s.draft!==draft||!s.near||env.now()<s.at||env.now()-s.at>=1.5*HOUR)return retired();
      if((source.trial||source.passage||source.joint||source.branch||source.coverage||source.observed)&&draft.approved){
        const approved=saved(env);
        if(!approved||approved.fileId!==draft.fileId||approved.hash!==draft.hash||
           ['answers','drop','means'].some(k=>JSON.stringify(approved[k])!==JSON.stringify(draft[k])))
          return out(false,'The saved approval changed. Reopen your strategy before '+(source.passage?'reviewing passages.':'comparing conditions.'));
      }
      if(fingerprint(text)!==draft.hash){
        const stored=saved(env);
        if(!source.trial&&!source.joint&&!source.branch&&stored?.fileId===draft.fileId&&stored.hash===draft.hash)save(env,null);
        s.lastCheck=s.draft=s.text=null;
        return out(false,'The document changed. Say “read my strategy” to review the new text.');
      }
      return source.review?reviewProgress(s,source):sourceReview(s,source,env);
    });
    s.lastCheck=null;
    const live=s.near&&t>=s.at&&t-s.at<HOUR*1.5,touch=()=>{s.near=true;s.at=env.now();};
    let m;
    if((m=READ.exec(q))&&(/strategy|playbook/.test(q)||/(?:from|in) /.test(q))&&!/\b(?:coach|journal|backtest|tester|pine|astraea|desk|council|live)\b/.test(q))return run(async()=>{
      const {draft,text,files}=s;
      const result=await pick(env,api,(m[1]||'')+' '+(m[2]||''));
      if(request.stopped&&s.request===request&&live&&env.now()>=s.at&&env.now()-s.at<1.5*HOUR)
        Object.assign(s,{draft,text,files});
      return result;
    });
    if(live&&s.files&&(m=/^strategy file (\d)$/.exec(q))&&s.files[m[1]-1])return run(()=>open(env,api,s.files[m[1]-1]));
    if(/^forget (?:my |the )?strategy[.!]*$/.test(q)&&(saved(env)||s.draft||s.parkedQuiz))return run(()=>{s.parkedQuiz=null;save(env,null);s.draft=null;s.text=null;return out(true,'Forgotten. The document stays in your Library; drawings already on the chart stay.');});
    const d=live&&s.draft;
    if(d){
      const redo=()=>{delete d.sourceId;delete d.answerHistory;d.study=study(s.text,d);touch();return show(d);};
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
        if(a.id==='frame'){
          const parsed=takeFrames(' '+v+' ');
          if(parsed.frames.length===1&&!parsed.s.trim())v=parsed.frames[0];
          else if(parsed.frames.length)return run(()=>out(false,'Please give just one timeframe. '+a.text,card(d)));
        }
        else if(a.id==='market'){
          const matches=MARKETS.filter(x=>x[1].test(v));
          if(matches.length&&(matches.length>1||v.replace(matches[0][1],'').trim()))return run(()=>out(false,'Please give just one market. '+a.text,card(d)));
          v=/^(?:this )?chart$/.test(v)?'chart':matches[0]?.[0]||v;
        }
        else if(a.id.startsWith('clock-'))v=v==='new york'?'ny':v;
        else if(a.id.startsWith('slope-'))v=v.replace(/ (?:closed )?(?:bars?|candles?)$/,'');
        else if(a.id.startsWith('side-'))v=/^(?:buys?|longs?)$/.test(v)?'long':/^(?:sells?|shorts?)$/.test(v)?'short':v;
        else if(a.id.startsWith('conflict'))v=v.replace(/^(?:keep )?(?:rule )?/,'');
        const fits=/^(?:ma-length|ma-range|rsi-|slope-)/.test(a.id)?/^\d{1,4}$/.test(v):a.id==='frame'?Object.hasOwn(SEC,v):a.choices.includes(v);
        if(fits)return run(()=>{
          if(!s.near||s.draft!==d||env.now()<s.at||env.now()-s.at>=HOUR*1.5)return retired();
          const answers={...d.answers,[a.id]:v},next=study(s.text,{...d,answers});
          if(next.asks.some(x=>x.id===a.id))return out(false,'That answer does not fit. '+a.text,card(d));
          (d.answerHistory??=[]).push({id:a.id,text:a.text,value:v});
          d.answers=answers;d.study=next;touch();return show(d);});
      }
      if(/^approve (?:the |these |my )?(?:strategy )?rules[.!]*$/.test(q)||!d.approved&&/^(?:approve|yes,? approve)[.!]*$/.test(q))return run(()=>{
        if(d.study.asks.length)return out(false,'Not approved: a question is open. '+d.study.asks[0].text,card(d));
        if(!d.study.rules.length)return out(false,'There is no checkable rule to approve.');
        save(env,{fileId:d.fileId,hash:d.hash,answers:{...d.answers},drop:[...d.drop],means:{...d.means},at:env.now()});d.approved=true;touch();
        return out(true,'Approved: '+d.study.rules.length+' rule'+(d.study.rules.length===1?'':'s')+'. Say “check my strategy” to see which conditions are met, or “apply my strategy” to preview it on the chart. '+NOT_EDGE,card(d));});
    }
    const have=saved(env);
    if(/^(?:show |list |what are )?(?:my |the )?strategy(?: rules)?[.!?]*$/.test(q)&&have)return run(async()=>{const c=await current(env,api);if(c.gone)return out(false,c.gone);const view={study:c.study,approved:true};return out(true,'Your approved rules. '+summary(view),card(view));});
    if((repeat||CHECK.test(q))&&(have||d))return run(async()=>{
      if(!have)return out(false,'Those rules are not approved yet. Say “approve the rules” first.');
      const token=s.checkToken={},chart=chartKey(env.chartState?.()),approval=JSON.stringify(have);
      const c=await current(env,api);if(!c||c.gone)return out(false,c?.gone||'Check your approved strategy again.');
      const st=env.chartState?.();if(st&&env.drawingChart?.(st)?.replay?.())return out(false,'A replay is running. Close it: strategy checks read the live closed candles.');
      const changed=()=>out(false,'The chart or strategy changed. Ask for a new check.');
      if(s.checkToken!==token||chart!==chartKey(st)||st?.ready===false||approval!==JSON.stringify(c.x))return changed();
      const active=()=>s.request===request&&s.checkToken===token&&chart===chartKey(env.chartState?.());
      const result=await check(c.study,env,st||{},active,request),end=env.chartState?.();
      if(s.request!==request||s.checkToken!==token||chart!==chartKey(end)||approval!==JSON.stringify(saved(env))||end&&env.drawingChart?.(end)?.replay?.())return changed();
      if(!result.error){
        const at=env.now();
        // Retain one prior result, never a linked history of private checks.
        const previous=last&&last.chart===chart&&last.approval===approval&&last.result.market===result.market&&
          at>=last.at&&at-last.at<300000?{at:last.at,result:last.result}:null;
        s.lastCheck={at,chart,approval,result,previous};
      }
      return out(!result.error,report(result));});
    if(APPLY.test(q)&&(have||d))return run(async()=>{
      if(!have)return out(false,'Those rules are not approved yet. Say “approve the rules” first.');
      const chart=chartKey(env.chartState?.());
      const c=await current(env,api);if(c.gone)return out(false,c.gone);
      const st=env.chartState?.(),P=planner();if(!st||!P?.propose)return out(false,'Open the chart page, then say “apply my strategy”.');
      if(s.request!==request||chart!==chartKey(st)||st.ready===false||JSON.stringify(have)!==JSON.stringify(c.x))return retired();
      const {spec,skipped}=chartSpec(c.study,st);if(!spec.items.length)return out(false,'These rules have nothing to draw; I can still check them.');
      s.near=false;const r=await P.propose(env,spec,['From your approved strategy rules.'].concat(skipped.length?['Not drawn: '+skipped.join('; ')+'.']:[]));return out(r.ok,r.text);});
    return null;
  }
  // another feature took the conversation: a bare "approve" or a number is no longer about the strategy
  const release=env=>{stopRead(env,'release');const s=STATE.get(env);if(s){if(s.parkedQuiz)pausedQuiz(env);s.near=false;s.drill=s.stopNote=s.lastCheck=s.checkToken=s.request=s.draft=s.text=s.files=null;}};
  const drop=env=>{release(env);STATE.delete(env);};
  /* The card as page elements. Every word of the document goes in as text, never as HTML, and never into a span the chat reads back. */
  function render(view,doc,act){
    const box=doc.createElement('div');box.className='ac-strategy';box.setAttribute('role','group');box.setAttribute('aria-label','Strategy rules from your document');
    box.style.cssText='max-height:40vh;overflow:auto;overflow-wrap:anywhere;margin-top:6px';
    const add=(tag,text,to=box)=>{const e=doc.createElement(tag);e.textContent=text;to.append(e);return e;};
    for(const r of view.rows){add('strong',r.head);if(r.note)add('p',r.note);add('blockquote',r.quote);}
    if(view.actions.length){const bar=add('div','');bar.className='ac-next';for(const a of view.actions){const b=add('button',a.label,bar);b.type='button';b.onclick=()=>act(a.command);}}
    return box;
  }
  const api={sentences,study,check,report,chartSpec,label,turn,interrupt,release,drop,pausedQuiz,pausedQuizProgress,render,hasFollowup:(text,env)=>!!(drillRequest(text,env)||stopQuestion(text)||followup(text,env)||sourceRequest(text,env))};
  root.AureumSaturnStrategy=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
