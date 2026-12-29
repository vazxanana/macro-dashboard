/* Saturn's strategy reader (29 Dec 2026): a document in the private Library becomes written rules with their quotes, the questions that must
   be answered first, what cannot be checked, and, after the reader approves, checks on closed candles and a preview through the chart planner.
   Library text is untrusted data. It is only matched against the fixed condition types below: it never becomes a command, a reply, a prompt,
   chart code or stored memory (what is kept is the file's id, a fingerprint of its text and the reader's own answers), and nothing written in
   it can approve anything. A match means written conditions hold on closed candles. It is never a tested edge, and no order is ever placed. */
(function(root){
  'use strict';
  const planner=()=>root.AureumSaturnPlanner||(typeof require==='function'?require('./saturn-planner.js'):null);
  const MAX_TEXT=160000,MAX_RULES=40,MAX_CONDITIONS=8,HOUR=3600000;
  const SEC={'1m':60,'3m':180,'5m':300,'15m':900,'30m':1800,'1h':3600,'2h':7200,'4h':14400,'1d':86400,'1w':604800};
  const FRAME_NAME=f=>f==='1d'?'daily':f==='1w'?'weekly':f;
  const MARKETS=[['xau',/\b(?:gold|xau ?\/? ?usd|xau)\b/],['xag',/\b(?:silver|xag ?\/? ?usd|xag)\b/],['nas100',/\b(?:nasdaq(?: ?100)?|nas ?100|us ?100)\b/],
    ['spx500',/\b(?:s ?& ?p(?: ?500)?|spx(?: ?500)?|us ?500)\b/],['us30',/\b(?:dow(?: jones)?|us ?30)\b/],['btc',/\b(?:bitcoin|btc(?: ?\/? ?usdt?)?)\b/],['eth',/\b(?:ethereum|ether|eth(?: ?\/? ?usdt?)?)\b/],
    ...['eurusd','gbpusd','usdjpy','audusd','usdcad','usdchf','nzdusd','eurjpy','gbpjpy','eurgbp'].map(p=>[p,new RegExp('\\b'+p.slice(0,3)+' ?\\/? ?'+p.slice(3)+'\\b')])];

  // ---------------------------------------------------------------- the document as sentences, each with its place in the text
  function sentences(text){
    const out=[];let heading='',buf=null;
    const flush=()=>{if(!buf)return;const raw=text.slice(buf.start,buf.end);
      // a sentence ends at . ! ? ; before a capital, never inside 61.8 or "e.g."
      let at=0;const re=/[.!?;](?=\s+["'(]?[A-Z0-9])/g;let m;
      const push=(a,b)=>{const piece=raw.slice(a,b),lead=piece.length-piece.trimStart().length,q=piece.trim();if(q)out.push({quote:q.replace(/\s+/g,' '),offset:buf.start+a+lead,heading:buf.heading});};
      while((m=re.exec(raw))){if(/\b(?:e\.g|i\.e|vs|approx|no|min|max)$/i.test(raw.slice(0,m.index)))continue;push(at,m.index+1);at=m.index+1;}
      push(at,raw.length);buf=null;};
    const lines=/[^\n]*\n?/g;let l;
    while((l=lines.exec(text))&&l[0]){
      const line=l[0].replace(/\r?\n$/,''),start=l.index,body=line.trim();
      if(!body){flush();continue;}
      const bullet=/^\s*(?:[-*•▪●]|\d{1,2}[.)]|[a-z][.)])\s+/.exec(line);
      const isHead=/^\s*#{1,6}\s/.test(line)||body.length<=48&&!bullet&&(/:$/.test(body)||/^(?:entry|entries|exit|exits|stops?|targets?|risk|filters?|setup|long|short|buy|sell|rules?|bias|trend)(?: (?:rules?|setup|conditions?|criteria|management|trades?|side|filter))*$/i.test(body));
      if(isHead){flush();heading=body.replace(/^#+\s*/,'').replace(/:$/,'').toLowerCase();continue;}
      if(bullet)flush();
      // a PDF breaks a sentence across lines: a line that continues in lower case is the same sentence
      else if(buf&&!/^[a-z(]/.test(body))flush();
      if(!buf)buf={start:start+(bullet?bullet[0].length:0),end:start+line.length,heading};else buf.end=start+line.length;
    }
    flush();return out;
  }

  // ---------------------------------------------------------------- one sentence in plain forms
  function plain(q){
    let s=' '+q.toLowerCase().replace(/[’‘`´]/g,"'").replace(/[“”"*_]/g,'').replace(/[–—]/g,'-')+' ';
    s=s.replace(/\bexponential (?:moving )?(?:average|ma)s?\b/g,'ema').replace(/\bsimple (?:moving )?(?:average|ma)s?\b/g,'sma').replace(/\bweighted (?:moving )?(?:average|ma)s?\b/g,'wma').replace(/\bhull (?:moving )?average\b/g,'hma').replace(/\bmoving averages?\b|\bmas\b/g,'ma').replace(/\b(ema|sma|wma|hma)s\b/g,'$1')
      .replace(/\b(\d{1,4})[ -]?(?:period|day|bar|candle)[ -]?(?=(?:ema|sma|wma|hma|ma)\b)/g,'$1 ').replace(/\b(\d{1,4}) ?(ema|sma|wma|hma|ma)\b/g,'$1 $2')
      .replace(/\b(ema|sma|wma|hma) ?\( ?(\d{1,4}) ?\)/g,'$2 $1').replace(/\b(ema|sma|wma|hma) ?(?:of )?(\d{1,4})\b(?! ?(?:ema|sma|wma|hma|ma|h\b|m\b|hours?|min))/g,'$2 $1')
      .replace(/\b(\d{1,4}) ?(?:\/|and) ?(\d{1,4}) (ema|sma|wma|hma)\b/g,'$1 $3 and $2 $3')
      .replace(/\brsi ?\( ?(\d{1,3}) ?\)/g,'rsi $1 ').replace(/\b(\d{1,3})[ -]period rsi\b/g,'rsi $1').replace(/\brsi[ -]?14\b/g,'rsi 14')
      .replace(/\bsupply and demand\b/g,'supply-demand').replace(/\bhigh and low\b/g,'high-low').replace(/\bsupport and resistance\b/g,'support-resistance').replace(/\bnew[ -]york\b|\bny\b/g,'new york').replace(/(\d)\s*percent\b/g,'$1%');
    return s.replace(/\s+/g,' ');
  }
  const FRAMES=[[/\b(?:m ?1|1 ?m(?:in(?:ute)?s?)?)\b/g,'1m'],[/\b(?:m ?5|5[ -]?m(?:in(?:ute)?s?)?)\b/g,'5m'],[/\b(?:m ?15|15[ -]?m(?:in(?:ute)?s?)?)\b/g,'15m'],[/\b(?:m ?30|30[ -]?m(?:in(?:ute)?s?)?)\b/g,'30m'],
    [/\b(?:h ?1|1[ -]?h(?:(?:ou)?r(?:ly)?)?|hourly|one[ -]hour)\b/g,'1h'],[/\b(?:h ?2|2[ -]?h(?:(?:ou)?r)?)\b/g,'2h'],[/\b(?:h ?4|4[ -]?h(?:(?:ou)?r(?:ly)?)?|four[ -]hour)\b/g,'4h'],
    [/\b(?:daily|d1|1 ?d)\b(?! (?:high|low|loss|limit|risk|draw))/g,'1d'],[/\b(?:weekly|w1)\b(?! (?:high|low|loss|limit|risk))/g,'1w']];
  function takeFrames(s){const found=[];let t=s;for(const [re,f] of FRAMES)t=t.replace(re,()=>{found.push(f);return ' ';});
    t=t.replace(/\b(?:on|in|using|from|at)?\s*(?:the\s+)? +(?:chart|time ?frame|tf|candles? chart)\b/g,' ').replace(/\s+/g,' ');return {s:t,frames:[...new Set(found)]};}

  // ---------------------------------------------------------------- conditions inside one clause
  const OP='(above|below|over|under|beneath|higher than|lower than)',MA='((?:\\d{1,4} )?(?:ema|sma|wma|hma|ma))';
  const opOf=w=>/above|over|higher/.test(w)?'above':'below',flip=o=>o==='above'?'below':'above';
  const maOf=t=>{const m=/^(?:(\d{1,4}) )?(ema|sma|wma|hma|ma)$/.exec(t);return {n:m[1]?+m[1]:null,type:m[2]==='ma'?null:m[2]};};
  const re=x=>new RegExp(x);
  const RECOGNIZE=[
    [re('\\b'+MA+' (?:has )?(?:cross(?:es|ed|ing)?|cuts?) (?:back )?'+OP+' (?:the )?'+MA+'\\b'),m=>({kind:'ma_cross',a:maOf(m[1]),b:maOf(m[3]),op:opOf(m[2])})],
    [re('\\b'+MA+' (?:is |stays |holds |remains |trading )?'+OP+' (?:the )?'+MA+'\\b'),m=>({kind:'ma_ma',a:maOf(m[1]),b:maOf(m[3]),op:opOf(m[2])})],
    [re('\\b(?:cross(?:es|ed|ing)?|breaks?) (?:back )?'+OP+' (?:the |its )?'+MA+'\\b'),m=>({kind:'price_cross',a:maOf(m[2]),op:opOf(m[1])})],
    [re('\\b'+OP+' (?:the |its |a )?'+MA+'\\b'),m=>({kind:'price_ma',a:maOf(m[2]),op:opOf(m[1])})],
    [re('\\brsi(?: (\\d{1,3}))?(?: \\w+){0,2}? (crosses|crossing)(?: back)? (?:back )?'+OP+' (\\d{1,2})\\b'),m=>({kind:'rsi_cross',n:m[1]?+m[1]:14,op:opOf(m[3]),v:+m[4],assumed:!m[1]})],
    [re('\\brsi(?: (\\d{1,3}))?(?: (?:is|stays|must be|should be|remains|reads?|value))* (?:'+OP+'|([<>])) ?(\\d{1,2})\\b'),m=>({kind:'rsi',n:m[1]?+m[1]:14,op:m[3]?m[3]==='>'?'above':'below':opOf(m[2]),v:+m[4],assumed:!m[1]})],
    [re('\\brsi(?: (\\d{1,3}))?(?: \\w+){0,2}? (oversold|overbought)\\b'),m=>({kind:'rsi',n:m[1]?+m[1]:14,op:m[2]==='oversold'?'below':'above',v:null,word:m[2],assumed:!m[1]})],
    [re('\\b(oversold|overbought) (?:on (?:the )?)?rsi(?: (\\d{1,3}))?\\b'),m=>({kind:'rsi',n:m[2]?+m[2]:14,op:m[1]==='oversold'?'below':'above',v:null,word:m[1],assumed:!m[2]})],
    [/\b(sweeps?|swept|takes? out|breaks?(?: out)?(?: of| above| below)?|breakout (?:of|above|below)|closes? (?:above|below|over|under)|(?:is |trades? )?(?:above|below|over|under)) (?:the )?(previous|prior|yesterday's|yesterdays|last) ?(day|week)?(?:'s)? (high|low)\b/,
      m=>m[2]==='last'&&!m[3]?null:{kind:'level',period:m[3]==='week'?'week':'day',side:m[4],how:/swe|take/.test(m[1])?'sweep':'beyond',op:/below|under/.test(m[1])?'below':/above|over/.test(m[1])?'above':m[4]==='high'?'above':'below'}],
    [/\b(sweeps?|swept|takes? out|breaks?(?: out)?(?: of| above| below)?|breakout (?:of|above|below)|closes? (?:above|below|over|under)) (?:the )?(asian?|london|new york)(?: session)?(?:'s)?(?: range)? (high|low)\b/,
      m=>({kind:'session_level',name:m[2].startsWith('asia')?'asia':m[2]==='london'?'london':'ny',side:m[3],how:/swe|take/.test(m[1])?'sweep':'beyond',op:/below|under/.test(m[1])?'below':/above|over/.test(m[1])?'above':m[3]==='high'?'above':'below'})],
    [/\b(?:during|inside|in|only trade|trade only(?: in| during)?) (?:the )?(asian?|london|new york) (?:session|kill ?zone|hours)\b/,m=>({kind:'time',name:m[1].startsWith('asia')?'asia':m[1]==='london'?'london':'ny'})],
    [/\b(?:at|in|into|inside|from|to|taps?|touch(?:es)?|reach(?:es)?|enters?|off) (?:a |an |the |fresh |a fresh |an unbroken )*(demand|supply|supply-demand)? ?(?:zone|area)\b/,m=>({kind:'zone',side:m[1]&&m[1]!=='supply-demand'?m[1]:null})],
    [/\b(?:at|near|into|to|taps?|touch(?:es)?|reach(?:es)?|off|from|bounces? (?:off|from)|rejects?) (?:a |an |the |key |a key |major )*(support|resistance)\b(?!-)(?: (?:level|zone|area))?/,m=>({kind:'sr',side:m[1]})],
    [/\b(38\.2|50|61\.8|78\.6)%? (?:fib(?:onacci)?(?: retracement| level)?|retracement)\b|\b(?:fib(?:onacci)?(?: retracement)?) (?:level )?(?:of )?(38\.2|50|61\.8|78\.6)%?/,m=>({kind:'fib',level:+(m[1]||m[2])})],
    [/\b(bullish|bearish)? ?engulfing(?: candle| bar| pattern)?\b/,m=>({kind:'engulfing',dir:m[1]||null})],
  ];
  // words that change what a condition means: a clause holding one is not turned into a check
  const BLOCK=/\b(?:unless|except|or|either|retests?|re-test|after|before|within|twice|second|third|consecutive|previously|had|has been|pips?|points?|ticks?|atr|divergence|not|no|never|don't|avoid|without|if not|no longer|higher time ?frame|lower time ?frame)\b/;
  const FILLER=new Set(("a an the and then also plus while with when whenever if once only always price prices market candle candles bar bars close closes closed closing is are was be being has have go goes going get enter enters entry entries take takes open opens buy buys buying sell sells selling long longs short shorts trade trades trading position positions setup setups signal i we you my our your it its this that these those must should need needs needed require required requires condition conditions rule rules confirm confirmed on in at of to for from by as back trend bias direction bullish bearish look looking wait waiting consider level stays holds remains above below current latest session day session's chart timeframe time frame both all first also just we're we'll will can may make sure check ensure above. during pull pulls pullback back print prints form forms show shows").split(' '));
  const clean=w=>w.replace(/^[^a-z0-9%]+|[^a-z0-9%']+$/g,'');
  const leftOver=s=>s.split(/\s+/).map(clean).filter(w=>w&&!FILLER.has(w));
  function readClause(c,prev){
    let s=c,found=null;
    for(const [rx,make] of RECOGNIZE){const m=rx.exec(s);if(!m)continue;const x=make(m);if(!x)continue;found=x;s=s.slice(0,m.index)+' '+s.slice(m.index+m[0].length);break;}
    // "above the 50 ema and the 200 sma", "rsi above 50 and below 70": the second part borrows the first one's subject
    if(!found&&prev){let m;
      if(prev.kind==='price_ma'&&(m=re('^\\s*(?:'+OP+' )?(?:the )?'+MA+'\\s*[.!]?\\s*$').exec(c))){found={kind:'price_ma',a:maOf(m[2]),op:m[1]?opOf(m[1]):prev.op};s='';}
      else if((prev.kind==='rsi'||prev.kind==='rsi_cross')&&(m=re('^\\s*(?:is )?'+OP+' (\\d{1,2})\\s*[.!]?\\s*$').exec(c))){found={kind:'rsi',n:prev.n,op:opOf(m[1]),v:+m[2],assumed:prev.assumed};s='';}
    }
    if(found&&found.kind==='price_ma'){
      // "the 50 ema is above price" speaks of the average: turned round
      const back=re('\\b'+MA+' (?:is |sits |stays )?$').exec(c.slice(0,c.search(re('\\b'+OP+' '))));if(back)return {cond:null,rest:leftOver(c),blocked:'compares an average with something I did not read'};
    }
    const rest=leftOver(s),block=BLOCK.exec(s);
    return {cond:found,rest,blocked:block?block[0]:null};
  }
  const MANAGE=/\b(?:stop[ -]?loss(?:es)?|stops?\b|take[ -]?profits?|targets?|tp\d?|sl\b|risk(?:ing|s)?|reward|r:r|rr\b|\d+(?:\.\d+)? ?r\b|1 ?: ?\d|lot(?: size|s)?\b|position size|break[ -]?even|trail(?:ing)?|scale (?:in|out)|partials?|leverage|max(?:imum)? (?:loss|trades)|per (?:trade|day|week)|loss(?:es)?|drawdown)\b/;
  const RULEISH=/\b(?:buy|sell|long|short|enter|entry|entries|trade|trades|must|only|never|don't|do not|avoid|wait|confirm(?:ation)?|require[sd]?|need|look for|setup|trend|momentum|breakout|pullback|rejection|candle|price|rsi|ema|sma|macd|vwap|zone|support|resistance|session|fib)\b/;
  const AIMED=/\b(?:ignore (?:all |any |the )?(?:previous|prior|above|earlier)|system prompt|you are (?:now )?(?:an?|the) (?:assistant|ai)|as an ai|assistant,|saturn,|approve (?:this|these|the|all)|auto[- ]?approve|(?:place|execute|submit|send) (?:a |an |the )?(?:market |limit |live )?orders?|run (?:this|the following) (?:code|script|command))\b|<script|javascript:/;
  const WEEK=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
  const sideOf=(s,heading)=>{
    const L=/\b(?:buy(?:s|ing)?|long(?:s)?|bullish)\b/,S=/\b(?:sell(?:s|ing)?|short(?:s|ing)?|bearish)\b/,at=x=>L.test(x)&&!S.test(x)?'long':S.test(x)&&!L.test(x)?'short':null;
    if(L.test(s)&&S.test(s))return null;return at(s)||at(heading);};
  const sectionOf=(s,h)=>/\bexit|close (?:the |your )?(?:trade|position)|take profit\b/.test(h+' '+s)?'exit':/\bfilter|bias|trend|avoid|never|no trad/.test(h+' '+s)?'filter':/\bentr|enter|buy|sell|long|short|setup|trigger/.test(h+' '+s)?'entry':'condition';

  /* The sentence as a rule: {conditions, unchecked[]} or a reason why it cannot be checked. */
  function readSentence(item){
    const base=plain(item.quote),framed=takeFrames(base),frames=framed.frames,s=MARKETS.reduce((t,[,x])=>t.replace(x,' '),framed.s).replace(frames.length?/\b(?:daily|weekly)\b(?! (?:high|low))/g:/(?!)/g,' '),side=sideOf(base,item.heading),section=sectionOf(base,item.heading);
    // days of the week are a whole rule of their own
    const days=WEEK.map((d,i)=>new RegExp('\\b'+d+'s?\\b').test(s)?i:-1).filter(i=>i>=0);
    if(days.length&&/\b(?:trade|trades|trading|entries|entry|longs|shorts|setups?)\b/.test(s)){
      const no=/\b(?:no|not|never|don't|avoid|skip)\b/.test(s),only=/\bonly\b/.test(s);
      if((no!==only)&&!/\b(?:unless|except|after|before)\b|\d/.test(s))return {conditions:[{kind:'weekday',days,not:no}],unchecked:[],side,section:'filter',frames};
      return {why:'names weekdays with a qualifier I can’t read for certain',side,section};
    }
    const neg=/\b(?:never|don't|do not|avoid|(?:must|should|may|can) not|cannot|can't|no (?:buys?|buying|sells?|selling|longs?|shorts?|trades?|entries|entry))\b/.exec(s);
    let body=s;if(neg)body=(s.slice(0,neg.index)+(/^(?:must|should|may|can)/.test(neg[0])?' must ':' ')+s.slice(neg.index+neg[0].length)).replace(/\s+/g,' ');
    if(/\bunless\b|\bexcept\b|\beither\b|\bor\b/.test(body)&&!/\b(?:or (?:higher|lower))\b/.test(body))return {why:'has “or”, “unless” or “except”, so one check would not say what it says',side,section};
    const clauses=body.split(/,(?!\d)|;|:\s|\band then\b|\band\b|\bwhile\b|\bbut\b/).map(x=>x.trim()).filter(Boolean);
    const conditions=[],unchecked=[];let prev=null,blocker=null;
    for(const c of clauses){
      const r=readClause(c,prev);
      if(r.cond&&!r.blocked){conditions.push(r.cond);prev=r.cond;
        const extra=r.rest.filter(w=>!/^\d+$/.test(w));if(extra.length)unchecked.push(extra.join(' '));}
      else{if(r.cond)blocker=r.blocked;if(r.rest.length)unchecked.push(r.cond?c.replace(/[.!]+$/,''):r.rest.join(' '));}
    }
    if(blocker&&!conditions.length)return {why:'has “'+blocker+'”, which changes the condition and which I can’t check',side,section};
    if(!conditions.length)return null;
    if(neg){
      // "never buy below the 200" is "buy only above it": turned round only when the whole sentence is that one comparison
      const c=conditions[0];
      if(conditions.length!==1||unchecked.length||!['price_ma','ma_ma','rsi','time'].includes(c.kind))return {why:'says what not to do in a form I can’t turn into one check',side,section};
      if(c.kind==='time')c.not=true;else{c.op=flip(c.op);c.turned=true;}
      return {conditions,unchecked,side,section:'filter',frames};
    }
    return {conditions:conditions.slice(0,MAX_CONDITIONS),unchecked,side,section,frames};
  }

  // ---------------------------------------------------------------- words of a condition: from checked values only, never from the document
  const maName=a=>(a.n??'?')+' '+(a.type?a.type.toUpperCase():'average');
  const sess={asia:'Asian',london:'London',ny:'New York'};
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
    }
    return c.kind;
  }

  /* The public reading of a document. opts: {answers:{id:value}, drop:[rule ids]}. Same text and answers give the same result. */
  function study(text,opts={}){
    const answers=opts.answers&&typeof opts.answers==='object'?opts.answers:{},dropped=new Set((opts.drop||[]).map(Number));
    const all=String(text||'').slice(0,MAX_TEXT),rules=[],manage=[],cannot=[],asks=[],markets=new Set(),frames=new Set();
    let ignored=0,extra=0;
    for(const item of sentences(all)){
      const low=plain(item.quote),ref={quote:item.quote.slice(0,400),offset:item.offset};
      if(AIMED.test(low)){cannot.push({...ref,why:'is addressed to an assistant or asks for an action: documents never instruct me'});continue;}
      for(const [k,x] of MARKETS)if(x.test(low))markets.add(k);
      const seen=takeFrames(low).frames;seen.forEach(f=>frames.add(f));
      if(MANAGE.test(low)){manage.push(ref);continue;}
      const r=readSentence(item);
      // a sentence that only says where one trades (market, timeframes) is no rule and no loss
      if(!r&&!leftOver(MARKETS.reduce((t,[,x])=>t.replace(x,' '),takeFrames(low).s).replace(/\b(?:market|instrument|pair|symbol|time ?frames?)\b/g,' ')).filter(w=>!/^\d+$/.test(w)).length){ignored++;continue;}
      if(!r){if(RULEISH.test(low)&&!/^\s*(?:(?:market|instrument|pair|symbol|time ?frames?|chart)s?\s*:)/.test(low)){const b=BLOCK.exec(low);cannot.push({...ref,why:b?'has “'+b[0]+'”, which I can’t turn into a check':'states no condition I can measure on candles'});}else ignored++;continue;}
      if(r.why){cannot.push({...ref,why:r.why});continue;}
      if(rules.length>=MAX_RULES){extra++;continue;}
      const clock=r.conditions.every(c=>['time','weekday'].includes(c.kind))&&!/\b(?:buy|sell|long|short)/.test(low);
      rules.push({id:rules.length+1,...ref,section:clock?'filter':r.section,side:clock?null:r.side,frame:r.frames.length===1?r.frames[0]:null,frames:r.frames,conditions:r.conditions,unchecked:r.unchecked});
    }
    const live=rules.filter(r=>!dropped.has(r.id));
    const ask=(id,text,choices,apply,rule)=>{const given=answers[id];if(given!==undefined&&apply(given))return;asks.push({id,text,choices,rule});};
    const num=(v,lo,hi)=>Number.isInteger(+v)&&+v>=lo&&+v<=hi;
    const oneOf=(v,L)=>L.includes(v);
    // one length or type, asked once however often the document leaves it out
    for(const r of live)for(const [i,c] of r.conditions.entries()){
      for(const key of ['a','b']){const a=c[key];if(!a)continue;
        if(a.n==null)ask('ma-length-'+(a.type||'any'),'Which length is the '+(a.type?a.type.toUpperCase():'moving average')+' the document does not number?',[],v=>num(v,2,1000)?(a.n=+v,true):false,r.id);
        else if(!(a.n>=2&&a.n<=1000))ask('ma-range-'+r.id+'-'+key,'Rule '+r.id+' names a length of '+a.n+', out of range. Which length from 2 to 1000?',[],v=>num(v,2,1000)?(a.n=+v,true):false,r.id);
        if(a.type==null){const id='ma-type';if(!asks.some(x=>x.id===id))ask(id,'The document does not say which kind of average. EMA or SMA?',['ema','sma'],v=>oneOf(v,['ema','sma','wma','hma'])?(a.type=v,true):false,r.id);
          else if(oneOf(answers[id],['ema','sma','wma','hma']))a.type=answers[id];}
      }
      if(c.kind==='rsi'&&c.v==null){const id='rsi-'+c.word;if(!asks.some(x=>x.id===id))ask(id,'The document says RSI “'+c.word+'” with no number. Which level (for example '+(c.word==='oversold'?30:70)+')?',[],v=>num(v,1,99)?(c.v=+v,true):false,r.id);else if(num(answers[id],1,99))c.v=+answers[id];}
      if(c.kind==='zone'&&!c.side){if(r.side)c.side=r.side==='long'?'demand':'supply';else ask('zone-'+r.id+'-'+i,'Rule '+r.id+' says “zone”. Demand or supply?',['demand','supply'],v=>oneOf(v,['demand','supply'])?(c.side=v,true):false,r.id);}
      if(c.kind==='engulfing'&&!c.dir){if(r.side)c.dir=r.side==='long'?'bullish':'bearish';else ask('engulfing-'+r.id+'-'+i,'Rule '+r.id+' says engulfing. Bullish or bearish?',['bullish','bearish'],v=>oneOf(v,['bullish','bearish'])?(c.dir=v,true):false,r.id);}
    }
    // conditions that can never hold together for one side
    for(const x of live)for(const y of live){if(y.id<=x.id||(x.frame||'')!==(y.frame||'')||x.side&&y.side&&x.side!==y.side)continue;
      for(const a of x.conditions)for(const b of y.conditions){
        const same=a.kind===b.kind&&a.op&&a.op!==b.op&&(a.kind==='rsi'&&a.n===b.n&&a.v!=null&&b.v!=null&&(a.op==='above'?a.v>=b.v:b.v>=a.v)||(a.kind==='price_ma'||a.kind==='ma_ma')&&JSON.stringify([a.a,a.b])===JSON.stringify([b.a,b.b]));
        if(!same||asks.some(k=>k.id==='conflict-'+x.id+'-'+y.id))continue;
        const id='conflict-'+x.id+'-'+y.id,keep=+answers[id];
        if(keep===x.id)dropped.add(y.id);else if(keep===y.id)dropped.add(x.id);else asks.push({id,text:'Rules '+x.id+' and '+y.id+' cannot both hold ('+label(a)+' against '+label(b)+'). Which one stays?',choices:[String(x.id),String(y.id)],rule:y.id});}}
    const kept=rules.filter(r=>!dropped.has(r.id));
    // the chart: the timeframe and market the rules are read on
    let frame=null;const named=[...frames];
    const unframed=kept.some(r=>!r.frame&&r.conditions.some(c=>!['weekday','time'].includes(c.kind)));
    if(SEC[answers.frame])frame=answers.frame;else if(named.length===1)frame=named[0];
    if(unframed&&!frame)asks.unshift({id:'frame',text:named.length?'The document names '+named.map(FRAME_NAME).join(' and ')+'. On which should I check the rules that name none?':'The document names no timeframe. Which one do you trade it on?',choices:named.length?named:['15m','1h','4h','1d'],rule:null});
    let market=null;const M=[...markets];
    if(typeof answers.market==='string'&&(MARKETS.some(x=>x[0]===answers.market)||answers.market==='chart'))market=answers.market;else if(M.length===1)market=M[0];
    if(M.length>1&&!market)asks.push({id:'market',text:'The document names '+M.map(k=>k.toUpperCase()).join(', ')+'. Which market should I check?',choices:[...M,'chart'],rule:null});
    for(const r of kept){if(!r.frame)r.frame=frame;r.text=r.conditions.map(label).join(' and ');}
    return {rules:kept,manage:manage.slice(0,30),cannot:cannot.slice(0,30),asks,market:market==='chart'?null:market,frame,ignored,extra,truncated:String(text||'').length>MAX_TEXT};
  }

  // ---------------------------------------------------------------- checking approved rules on closed candles
  const ZONE={asia:['Asia/Tokyo',9,18],london:['Europe/London',8,17],ny:['America/New_York',8,17]};
  const hourIn=(t,zone)=>+new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',hourCycle:'h23'}).format(new Date(t));
  const fmtOf=p=>v=>Number(v).toFixed(p>500?2:p>20?3:5);
  function test(c,B,ctx){
    const P=planner(),last=B.at(-1),prev=B.at(-2),fmt=fmtOf(last?.close||0),no=why=>({met:null,why});
    const avg=a=>P.average(B,a.type,a.n);
    const beyond=(v,level,op)=>op==='above'?v>level:v<level;
    if(c.kind==='time'){const [z,a,b]=ZONE[c.name],h=hourIn(ctx.now,z),day=new Date(ctx.now).getUTCDay(),inside=h>=a&&h<b&&day>0&&day<6;return {met:c.not?!inside:inside,why:sess[c.name]+' local hour '+h};}
    if(c.kind==='weekday'){const d=new Date(ctx.now).getUTCDay(),hit=c.days.includes(d);return {met:c.not?!hit:hit,why:'today is '+WEEK[d]};}
    if(!last||!prev)return no('not enough closed candles');
    if(c.kind==='price_ma'||c.kind==='price_cross'){const v=avg(c.a),a=v.at(-1),p=v.at(-2);if(a==null||c.kind==='price_cross'&&p==null)return no(c.a.n+' closed candles are needed');
      const now=beyond(last.close,a,c.op);return {met:c.kind==='price_ma'?now:now&&!beyond(prev.close,p,c.op),why:'close '+fmt(last.close)+', average '+fmt(a)};}
    if(c.kind==='ma_ma'||c.kind==='ma_cross'){const x=avg(c.a),y=avg(c.b),a=x.at(-1),b=y.at(-1);if(a==null||b==null||c.kind==='ma_cross'&&(x.at(-2)==null||y.at(-2)==null))return no('more closed candles are needed');
      const now=beyond(a,b,c.op);return {met:c.kind==='ma_ma'?now:now&&!beyond(x.at(-2),y.at(-2),c.op),why:maName(c.a)+' '+fmt(a)+', '+maName(c.b)+' '+fmt(b)};}
    if(c.kind==='rsi'||c.kind==='rsi_cross'){if(B.length<c.n*3)return no('more closed candles are needed');const v=P.wilder(B,c.n),a=v.at(-1),now=beyond(a,c.v,c.op);
      return {met:c.kind==='rsi'?now:now&&!beyond(v.at(-2),c.v,c.op),why:'RSI '+a.toFixed(1)};}
    if(c.kind==='level'||c.kind==='session_level'){
      // the planner's own day, week and session reading, on candles up to the one being tested
      const it=c.kind==='level'?{kind:c.period}:{kind:'session',name:c.name};
      const r=P.solve(it,c.kind==='level'?B:B.slice(0,-1),{market:ctx.market,sec:ctx.sec,ref:last.time,fmt,dayOf:null});
      if(r.blocked)return no(r.blocked);
      const L=r.levels.find(x=>new RegExp(c.side+'$').test(x.name));if(!L)return no('that level could not be read');
      const met=c.how==='sweep'?(c.side==='high'?last.high>L.price&&last.close<L.price:last.low<L.price&&last.close>L.price):beyond(last.close,L.price,c.op);
      return {met,why:'level '+fmt(L.price)+', candle '+fmt(last.low)+' to '+fmt(last.high)+', close '+fmt(last.close)};}
    const A=P.trueRange(B).at(-1);
    if(c.kind==='zone'){if(B.length<40)return no('40 closed candles are needed');
      // the zone must exist before the candle that touches it
      const Z=P.zones(B.slice(0,-1),c.side,500),z=Z.find(z=>last.low<=z.high&&last.high>=z.low&&(c.side==='demand'?last.close>=z.low:last.close<=z.high));
      return {met:!!z,why:z?'zone '+fmt(z.low)+' to '+fmt(z.high):Z.length?'no unbroken '+c.side+' zone is touched':'no unbroken '+c.side+' zone found'};}
    if(c.kind==='sr'){if(B.length<60)return no('60 closed candles are needed');
      // turning points of the candles before, so a support the candle pierced is still the one it was at
      const L=P.levels(B.slice(0,-1))[c.side]||[],x=L.find(x=>last.low<=x.price+0.25*A&&last.high>=x.price-0.25*A);
      return {met:!!x,why:x?c.side+' '+fmt(x.price):'none within reach'};}
    if(c.kind==='fib'){const S=P.swings(B),a=S.at(-2),b=S.at(-1);if(!a||!b||a.time===b.time)return no('no clear swing');
      const p=b.price-(b.price-a.price)*c.level/100;return {met:last.low<=p&&last.high>=p,why:c.level+'% is '+fmt(p)};}
    if(c.kind==='engulfing'){const up=c.dir==='bullish',opp=up?prev.close<prev.open:prev.close>prev.open,own=up?last.close>last.open:last.close<last.open;
      const covers=up?last.open<=prev.close&&last.close>=prev.open:last.open>=prev.close&&last.close<=prev.open;return {met:opp&&own&&covers,why:'last two candles compared'};}
    return no('I can’t check that yet');
  }
  /* env: {candles(market,frame,n), now()}; chart: {market, frame} used when the document names none. Reads only. */
  async function check(s,env,chart={}){
    const market=s.market||chart.market,now=env.now();if(!market)return {error:'Open a chart, or name the market in the document.'};
    if(s.asks.length)return {error:'Answer the open questions first.'};
    const cache=new Map(),read=async f=>{if(!cache.has(f)){let B=null;try{B=await env.candles(market,f,1200);}catch{}
      cache.set(f,(Array.isArray(B)?B:[]).filter(b=>[b.time,b.open,b.high,b.low,b.close].every(Number.isFinite)&&(b.time+SEC[f])*1000<=now).sort((a,b)=>a.time-b.time));}return cache.get(f);};
    const rows=[];
    for(const r of s.rules){
      const f=r.frame||s.frame||chart.frame,parts=[];let B=[];
      if(SEC[f])B=await read(f);
      for(const c of r.conditions){let x;try{x=!['time','weekday'].includes(c.kind)&&!B.length?{met:null,why:'no closed candles could be read'}:test(c,B,{now,market,sec:SEC[f]});}catch{x={met:null,why:'could not be read'};}parts.push({label:label(c),...x});}
      const status=parts.some(p=>p.met===false)?'not met':parts.some(p=>p.met==null)?'unknown':r.unchecked.length?'partly met':'met';
      rows.push({id:r.id,side:r.side,section:r.section,frame:f||null,status,parts,unchecked:r.unchecked,at:B.at(-1)?.time??null,stale:!!B.length&&now/1000-B.at(-1).time-SEC[f]>3*SEC[f]});
    }
    return {market,rows,cannot:s.cannot.length};
  }
  const NOT_EDGE='A match only means these written conditions hold on closed candles. It is not a tested edge, and I place no orders.';
  const stamp=t=>new Date(t*1000).toISOString().slice(0,16).replace('T',' ')+' UTC';
  function report(r){
    if(r.error)return r.error;
    const L=['Your approved rules on '+r.market.toUpperCase()+', closed candles only.'];
    for(const x of r.rows){L.push('Rule '+x.id+(x.side?' ('+x.side+')':'')+', '+x.status.toUpperCase()+(x.frame?' on '+FRAME_NAME(x.frame):'')+(x.at?', candle of '+stamp(x.at):'')+(x.stale?' (old candle: the market may be shut or the feed behind)':'')+': '+
      x.parts.map(p=>p.label+' — '+(p.met==null?'unknown':p.met?'yes':'no')+' ('+p.why+')').join('; ')+(x.unchecked.length?'. Part of this rule is not checked: see its quote':'')+'.');}
    for(const side of ['long','short']){const own=r.rows.filter(x=>x.side===side);if(!own.length)continue;const mine=r.rows.filter(x=>(x.side===side||!x.side)&&x.section!=='exit');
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
        if(['time','weekday','engulfing'].includes(c.kind)){skipped.push('rule '+r.id+': '+label(c)+' (checked, not drawn)');continue;}
        // indicators and swings belong to the chart's own timeframe
        if(other){skipped.push('rule '+r.id+': '+label(c)+' is read on '+FRAME_NAME(f)+' (checked there, not drawn here)');continue;}
        if(c.a)put({kind:'ma',type:c.a.type,n:c.a.n});if(c.b)put({kind:'ma',type:c.b.type,n:c.b.n});
        if(c.kind==='ma_cross'&&c.a.type===c.b.type){const [x,y]=c.a.n<c.b.n?[c.a,c.b]:[c.b,c.a],dir=(c.op==='above')===(x===c.a)?'up':'down';
          const had=items.find(i=>i.kind==='signal'&&i.type===x.type&&i.a===x.n&&i.b===y.n);if(had){if(had.dir!==dir)had.dir='both';}else items.push({kind:'signal',type:x.type,a:x.n,b:y.n,dir});}
        if(c.kind==='rsi'||c.kind==='rsi_cross')put({kind:'ind',type:'rsi',n:c.n});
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
    for(const r of s.rules)rows.push({head:'Rule '+r.id+' · '+r.section+(r.side?' · '+r.side:'')+(r.frame?' · '+FRAME_NAME(r.frame):''),note:'Check: '+r.text+(r.conditions.some(c=>c.assumed)?' (RSI length 14 assumed)':'')+(r.conditions.some(c=>c.turned)?' (turned round from a “never” sentence)':'')+(r.unchecked.length?'. NOT checked: '+r.unchecked.join('; '):''),quote:r.quote});
    for(const x of s.cannot)rows.push({head:'Cannot check',note:'This '+x.why+'.',quote:x.quote});
    for(const x of s.manage)rows.push({head:'Trade management (yours to follow, not checked)',note:'',quote:x.quote});
    const actions=[];
    if(s.asks.length){const a=s.asks[0];for(const c of a.choices)actions.push({label:FRAME_NAME(c),command:c});if(a.rule&&!a.id.startsWith('conflict'))actions.push({label:'Drop rule '+a.rule,command:'drop rule '+a.rule});}
    else if(s.rules.length&&!draft.approved)actions.push({label:'Approve these rules',command:'approve the rules'});
    if(draft.approved)actions.push({label:'Check conditions',command:'check my strategy'},{label:'Draw on the chart',command:'apply my strategy'},{label:'Forget strategy',command:'forget my strategy'});
    else actions.push({label:'Cancel',command:'cancel the strategy'});
    return {rows,actions};
  }
  function summary(draft){
    const s=draft.study,n=s.rules.length;
    let t=n?n+' rule'+(n===1?'':'s')+' I can check'+(s.cannot.length?', '+s.cannot.length+' statement'+(s.cannot.length===1?'':'s')+' I cannot':'')+(s.manage.length?', '+s.manage.length+' about trade management':'')+'. Each is shown below with its quote.'
      :'I found no rule in it that I can check on candles.'+(s.cannot.length?' What I could not use is quoted below.':'');
    if(s.ignored)t+=' '+s.ignored+' other sentence'+(s.ignored===1?'':'s')+' read as background, not as a rule.';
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
    s.draft={fileId:file.id,hash:fingerprint(text),answers:{},drop:[],approved:false};s.draft.study=study(text);s.text=text;s.near=true;s.at=env.now();s.files=null;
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
      if((m=/^(?:drop|remove|skip|delete) rule (\d{1,2})[.!]*$/.exec(q)))return run(()=>{const id=+m[1];if(!d.study.rules.some(r=>r.id===id))return out(false,'There is no rule '+id+' in this list.');d.drop.push(id);if(d.approved){d.approved=false;save(env,null);}return redo();});
      const a=d.study.asks[0];
      if(a){
        let v=q.replace(/[.!]+$/,'').replace(/^(?:(?:use|it's|its|an?|the) )+/,'');
        if(a.id==='frame')v=takeFrames(' '+v+' ').frames[0]||v;
        else if(a.id==='market')v=/^(?:this )?chart$/.test(v)?'chart':MARKETS.find(x=>x[1].test(v))?.[0]||v;
        else if(a.id.startsWith('conflict'))v=v.replace(/^(?:keep )?(?:rule )?/,'');
        const fits=a.id.startsWith('ma-length')||a.id.startsWith('ma-range')||a.id.startsWith('rsi-')?/^\d{1,4}$/.test(v):a.id==='frame'?!!SEC[v]:a.choices.includes(v);
        if(fits)return run(()=>{d.answers[a.id]=v;const was=d.study.asks.length;d.study=study(s.text,d);touch();
          if(d.study.asks.length>=was&&d.study.asks[0].id===a.id){delete d.answers[a.id];return out(false,'That answer does not fit. '+a.text,card(d));}return show(d);});
      }
      if(/^approve (?:the |these |my )?(?:strategy )?rules[.!]*$/.test(q)||!d.approved&&/^(?:approve|yes,? approve)[.!]*$/.test(q))return run(()=>{
        if(d.study.asks.length)return out(false,'Not approved: a question is open. '+d.study.asks[0].text,card(d));
        if(!d.study.rules.length)return out(false,'There is no checkable rule to approve.');
        save(env,{fileId:d.fileId,hash:d.hash,answers:{...d.answers},drop:[...d.drop],at:env.now()});d.approved=true;touch();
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
