/* Saturn's ear for accents (29 Dec 2026): trading words as speech-to-text commonly writes them when they are said with an accent, put
   right before a live-talk sentence is acted on (assets/companion-live.js). A heard span is matched by sound and
   spelling against a closed trading vocabulary, only inside a request to the chart whose every word is then known, so ordinary talk
   stays as it was heard. A sentence that could approve, delete or order anything is never touched, and no rule can write such a word.
   Also: a few complete switch-it-on sentences that need no wait for more words. Pure, runs on the device, sends nothing. */
(function(root){
  'use strict';
  // left exactly as heard: approvals, removals, trading actions, anything that sets something up or sends it, refusals,
  // and sentences that teach or spell a word
  const GUARD=/\b(?:approve[ds]?|approval|confirm(?:ed)?|proceed|apply|do that|sounds good|go on then|submit|no|nope|yes|yeah|yep|ok|okay|sure|do it|go ahead|cancel|abort|changed my mind|hold off|ignore (?:it|that|this)|never ?mind|scratch (?:it|that)|wait|hold on|delete|remove|clear|reset|erase|wipe|forget|undo|buy|sell|order|trade|execute|send|place|close (?:my|the|all|it|position|this|that)|set|set ?up|alert(?:s|ed)?|alarm|remind(?:er)?|save|share|pay|not|never|don['’]?t|remember|teach|spell|say|said|heard)\b/i;
  // a request to the chart starts with one of these; the verb decides which kind of word may be repaired after it
  const OPEN=/^\s*(?:(?:hey )?saturn[,!]? )?(?:(?:can|could|would|will) you )?(?:please )?(show|open|load|switch|go|change|pull|bring|add|plot|put|use|draw|mark|hide|zoom|scroll|take|turn|start|what(?:'s| is)?|how(?:'s| is)?|when(?: is)?|price|chart)\b/i;
  const LOOK='show open load switch go change pull bring what how when price chart',READ='add plot show put load use hide what draw',PEN='draw add mark put hide';
  // the closed vocabulary. A heard span is only ever turned into one of these words.
  const TERMS=[
    [LOOK,['gold','silver','bitcoin','ethereum','litecoin','Nasdaq','dow jones','crude oil','euro dollar','pound dollar','pound yen','euro yen','dollar yen','aussie dollar','cable','london','new york']],
    [READ,['EMA','MACD','VWAP','RSI','ATR','Bollinger bands','fibonacci','stochastic','supertrend','ichimoku','volume profile','moving average']],
    [PEN+' zoom',['trend line','horizontal line','vertical line','rectangle','support','resistance','supply','demand','zone','level','drawing']],
    ['',['chart','candle','candlestick','line chart','minute','hour','daily','weekly','monthly','timeframe','retracement','fair value gap','heikin ashi','dark theme','screenshot','economic calendar','strategy tester','replay','session','little','left','right','zoom','price','trend','news','payroll']],
  ];
  const words=(s)=>s.split(' ');
  // everyday words a chart request is made of. "my" is left out on purpose: "show my goal" is about the person's own goal.
  const FILL=words('a an the this that these those me us it to on at in of for from with and or here there now again please can could would will you hey saturn show open load switch go change pull up bring down add plot put use draw mark hide zoom out scroll take turn start off what is are how when about price chart indicator retracement box cloud bar bars candles low high open close new york non farm cpi week month day time frame heikin ashi one two three four five six seven eight nine ten twelve fifteen twenty thirty forty fifty hundred thousand half s p es and sp500 oil crude dollar euro pound yen aussie cable line bit more back in by around tester strategy value fair gap volume profile theme dark economic calendar');
  const KNOWN=new Set([...FILL,'h','m','aitch','em']);
  for(const [,list] of TERMS)for(const term of list)for(const w of words(term.toLowerCase())){KNOWN.add(w);KNOWN.add(w+'s');}
  // currency pairs and indicator codes that may be spelled out letter by letter
  const CUR=['usd','eur','gbp','jpy','chf','aud','nzd','cad'];
  const CODES=new Set(['rsi','ema','sma','wma','atr','macd','vwap','cpi','nfp','xauusd','xagusd','btcusd']);
  for(const a of CUR)for(const b of CUR)if(a!==b)CODES.add(a+b);
  for(const a of CUR)CODES.add(a);
  for(const c of CODES){KNOWN.add(c);}
  // everyday nouns that sound like a study or a period: said alone they stay the thing they name ("put on a mac")
  const THINGS=new Set(['mac','macs','mack','maid','maids','mint','mints','dal','daisy']);
  // the ways a letter's name is written down
  const LETTER={ay:'a',bee:'b',be:'b',see:'c',sea:'c',cee:'c',dee:'d',ee:'e',ef:'f',eff:'f',gee:'g',jee:'g',aitch:'h',eye:'i',aye:'i',jay:'j',kay:'k',el:'l',ell:'l',em:'m',en:'n',oh:'o',pee:'p',cue:'q',queue:'q',are:'r',ar:'r',our:'r',es:'s',ess:'s',tee:'t',tea:'t',you:'u',vee:'v',ex:'x',why:'y',wye:'y',zed:'z',zee:'z'};
  const letter=(w)=>w.length===1&&/[a-z]/.test(w)?w:LETTER[w]||'';
  // how a word sounds, roughly: consonants only, with the pairs that accents swap folded together (the first sound is kept strict)
  function sound(s){
    s=s.replace(/^eu/,'yu').replace(/cc(?=i)/g,'x').replace(/^wr/,'r').replace(/ph/g,'f').replace(/ck/g,'k').replace(/c(?=[eiy])/g,'s').replace(/[cq]/g,'k').replace(/x/g,'ks').replace(/sh|ch/g,'x').replace(/th/g,'t').replace(/gh/g,'');
    const head=/^[aeiou]/.test(s)?'a':s[0]||'';
    const tail=s.slice(1).replace(/[aeiouywh]/g,'').replace(/[dt]/g,'t').replace(/[bp]/g,'p').replace(/[gjk]/g,'k').replace(/[vf]/g,'f').replace(/z/g,'s');
    return (head+tail).replace(/(.)\1+/g,'$1');
  }
  // edit distance, a swap of two neighbours counting once
  function distance(a,b){
    const d=[];for(let i=0;i<=a.length;i++){d[i]=[i];for(let j=1;j<=b.length;j++){
      if(!i){d[i][j]=j;continue;}
      d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
      if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
    }}
    return d[a.length][b.length];
  }
  const LEX=[];for(const [verbs,list] of TERMS)for(const term of list.flatMap((t)=>/^(?:minute|hour|drawing|level|zone|candle)$/.test(t)?[t,t+'s']:[t])){const flat=term.toLowerCase().replace(/ /g,'');LEX.push({term,flat,key:sound(flat),verbs,count:words(term).length});}
  // how well a heard span fits a term (lower is better), or null
  function fit(heard,e,parts){
    const L=Math.max(heard.length,e.flat.length),d=distance(heard,e.flat);
    if(d>L/2)return null;
    const key=sound(heard),k=distance(key,e.key);
    if(k>1||key[0]!==e.key[0])return null;
    if(e.flat.length<=3)return !k&&d<=1&&parts>1&&heard[0]===e.flat[0]?d/L:null;
    if(!k){if(d>Math.floor(L*(e.key.length>=4?0.5:0.45)))return null;}
    else if(heard[0]!==e.flat[0]||d>(L<8?1:Math.floor(L/4)))return null;
    return d/L+k/10;
  }
  const EDGE=/^(?:a|an|the|to|on|at|in|of|and|or|me|please|for)$/;
  const NEXT=/^(?:chart|price|candles?|bars?|on|at|daily|weekly|monthly|[mh]\d{1,2}|one|two|three|four|five|fifteen|thirty|\d+)$/i;
  const NUMBER=/^(?:\d{1,3}|one|two|three|four|five|fifteen|thirty|forty five)$/;
  const code=(c)=>c.toUpperCase();
  // repair one command sentence word by word; null when any word is still unknown (the page's own question takes it from there)
  function repair(text,verb){
    const tok=[];for(const m of text.matchAll(/[A-Za-z0-9]+(?:'[a-z]+)?/g))tok.push({w:m[0].toLowerCase(),from:m.index,to:m.index+m[0].length});
    if(tok.length>30)return null;
    const joined=(i,j)=>{for(let n=i+1;n<j;n++)if(!/^[ -]+$/.test(text.slice(tok[n-1].to,tok[n].from)))return false;return true;};
    const used=new Set(),edits=[];
    const take=(i,j,to)=>{for(let n=i;n<j;n++)used.add(n);edits.push({from:tok[i].from,to:tok[j-1].to,text:to});};
    const free=(i,j)=>{for(let n=i;n<j;n++)if(used.has(n))return false;return joined(i,j);};
    // 1. spelled codes: three or more letter names in a row that make exactly one known code, or two codes (a pair)
    for(let i=1;i<tok.length;i++)for(let j=Math.min(tok.length,i+8);j>=i+3;j--){
      if(!free(i,j))continue;
      const flat=tok.slice(i,j).map((t)=>letter(t.w)).join('');
      if(flat.length===j-i&&CODES.has(flat)){take(i,j,code(flat));break;}
    }
    // 2. sound-alikes of the closed vocabulary, best fit first; a tie between two terms is left alone
    const found=[];
    for(let i=1;i<tok.length;i++)for(let j=i+1;j<=Math.min(tok.length,i+4);j++){
      if(!free(i,j))continue;
      const span=tok.slice(i,j).map((t)=>t.w);
      // words that are all right already are joined only when three or more of them sound exactly like one term ("you are a dollar")
      const known=span.every((w)=>KNOWN.has(w));
      if(known&&span.length<3&&!LEX.some((e)=>e.count<span.length&&e.flat===span.join('')))continue;
      if(span.length===1&&THINGS.has(span[0]))continue;
      // A fuzzy match must not eat the number or unit from a spoken code.
      if(span.some((w,k)=>NUMBER.test(w)||/^(?:m|em|h|aitch)$/.test(w)&&NUMBER.test(tok[i+k+1]?.w)))continue;
      if(EDGE.test(span[0])||EDGE.test(span[span.length-1])||span.some((w)=>/\d/.test(w)))continue;
      const hits=[];
      for(const e of LEX){
        if(e.verbs&&!words(e.verbs).includes(verb))continue;
        const score=fit(span.join(''),e,span.length);if(score===null||(known&&sound(span.join(''))!==e.key))continue;
        // a word of the sentence that is already right must not be swallowed
        if(span.length>1&&span.includes(e.flat))continue;
        if(span.some((w)=>KNOWN.has(w)&&e.term.toLowerCase()!==w&&(span.length>e.count+2||w===e.flat)))continue;
        // a session is named by its place, so a "season" elsewhere is left alone
        if(e.term==='session'&&!/^(?:london|york|asian?|tokyo|sydney)$/.test(tok[i-1].w))continue;
        // short names sound like everyday words: repaired only where a chart word or timeframe follows
        if(e.flat.length<=5&&e.flat.length>3&&e.verbs===LOOK&&!(tok[j]&&NEXT.test(tok[j].w)))continue;
        hits.push({score,e});
      }
      hits.sort((a,b)=>a.score-b.score);
      if(hits[0]&&!(hits[1]&&hits[1].score-hits[0].score<0.03))found.push({i,j,score:hits[0].score,term:hits[0].e.term});
    }
    // the same term found on a part of a longer match ("mack" inside "mack dee") gives way to the whole
    const whole=found.filter((f)=>!found.some((g)=>g!==f&&g.term===f.term&&g.i<=f.i&&g.j>=f.j));
    whole.sort((a,b)=>a.score-b.score||(a.j-a.i)-(b.j-b.i));
    for(const f of whole)if(free(f.i,f.j))take(f.i,f.j,f.term);
    // 3. the article as an accent says it, and "our" for "hour" right after a number
    for(let i=1;i<tok.length;i++){
      if(used.has(i))continue;
      if(/^(?:de|ze)$/.test(tok[i].w))take(i,i+1,'the');
      else if(/^(?:our|ower|hower)$/.test(tok[i].w)&&NUMBER.test(tok[i-1].w))take(i,i+1,'hour');
      else if(tok[i].w==='owt'&&tok[i-1].w==='zoom')take(i,i+1,'out');
    }
    let out=text;
    for(const e of edits.sort((a,b)=>b.from-a.from))out=out.slice(0,e.from)+e.text+out.slice(e.to);
    const left=out.toLowerCase().match(/[a-z0-9]+(?:'[a-z]+)?/g)||[];
    return left.every((w)=>KNOWN.has(w)||/^(?:\d+|[mhd]\d{1,2}|what's|how's)$/.test(w))?out:null;
  }
  // timeframe codes said as letters ("M fifteen", "H four") after a market, and a period heard as "to hundred".
  // A damaged number ("for hour", "fife minutes") is never repaired: live talk asks instead of choosing for the speaker.
  const MARKET='(?:gold|silver|euro dollar|pound dollar|dollar yen|pound yen|euro yen|aussie dollar|nasdaq|nas ?100|bitcoin|oil)';
  const SHORT_FRAME=new RegExp('^'+MARKET+'(?: (?:on|to))?(?: the)? (?:1|4|5|15|30) (?:hour|minute)(?: chart)?[.?!]?$','i');
  const AFTER_MARKET='(\\b'+MARKET+'(?: (?:on|to))?(?: the)? )';
  const TAIL='(?=$|[.?!,]|\\s+(?:chart|candles?|bars?|time ?frame|please|and|then)\\b)';
  const NUM={one:1,four:4,five:5,fifteen:15,thirty:30};
  const CODED=[
    [new RegExp(AFTER_MARKET+'(?:m|em) (one|five|fifteen|thirty|1|5|15|30)'+TAIL,'gi'),(all,lead,n)=>lead+(NUM[n.toLowerCase()]||n)+' minute'],
    [new RegExp(AFTER_MARKET+'(?:h|aitch) (one|four|1|4)'+TAIL,'gi'),(all,lead,n)=>lead+(NUM[n.toLowerCase()]||n)+' hour'],
    [/\b(EMA|SMA|WMA|HMA) (?:to|too) hundred(?=(?: please)?[.!?]?$)/gi,'$1 200'],
  ];
  // the opening verb as an accent says it. Kept only when a market, study or drawing of the closed vocabulary follows and every other
  // word of the sentence is known; otherwise the sentence stays exactly as heard.
  const VERB=/^(\s*(?:(?:hey )?saturn[,!]? )?(?:(?:can|could|would|will) you )?(?:please )?)(sho|shaw|sow|opun|opin|swich|suitch|ad|drew)\b/i;
  const VERBS={sho:'show',shaw:'show',sow:'show',opun:'open',opin:'open',swich:'switch',suitch:'switch',ad:'add',drew:'draw'};
  const named=(list)=>list.map((t)=>t.toLowerCase()).join('|');
  const OBJECT={show:named(TERMS[0][1]),open:named(TERMS[0][1]),switch:named(TERMS[0][1]),add:named(TERMS[1][1].concat('sma','wma')),draw:named(TERMS[2][1])};
  const TARGET=new RegExp('\\b(?:'+OBJECT.show+'|'+OBJECT.add+'|'+OBJECT.draw+')\\b','i');
  function verbFix(text){
    const m=VERB.exec(text);if(!m)return null;
    const verb=VERBS[m[2].toLowerCase()];
    const out=repair(m[1]+verb+text.slice(m[0].length),verb);
    if(out===null)return null;
    const after=out.slice((m[1]+verb).length);
    return new RegExp('^(?: (?:me|us|to|the|a|an))* (?:'+OBJECT[verb]+')\\b','i').test(after)?out:null;
  }
  function fix(text){
    if(typeof text!=='string'||!text||text.length>500||GUARD.test(text))return text;
    const coded=(s)=>CODED.reduce((t,[from,to])=>t.replace(from,to),s);
    // Never commit a partial code expansion if the rest of the utterance
    // isn't a chart request. In particular, don't rewrite quoted commands.
    if(/\b(?:maybe|perhaps|roughly|about|around|or|instead|actually|sorry|i meant)\b/i.test(text))return text;
    if(/\d(?:\s+|[.,])\d|\b(?:for|fore|fife|won) (?:minutes?|hours?)\b|\b(?:to|too) hundred (?!please\b)/i.test(text))return text;
    // The task parser accepts the direct verb for these conversational lead-ins.
    const request=text.replace(/^(\s*(?:(?:hey )?saturn[,!]? )?)(?:(?:can|could) we|let['’]s) /i,'$1');
    const candidate=coded(request);
    const outVerb=verbFix(candidate)??candidate;
    const opening=OPEN.exec(outVerb);
    if(!opening)return request===text&&SHORT_FRAME.test(candidate)?candidate:text;
    const repaired=repair(outVerb,opening[1].toLowerCase().replace(/(?:'s| is)$/,''));
    if(!repaired)return text;
    const out=coded(repaired);
    if(request!==text&&out===request&&!TARGET.test(out))return text;
    return GUARD.test(out)?text:out;
  }
  // complete as said, although the last word usually promises more ("on", "in")
  const COMPLETE=/^(?:(?:hey )?saturn,? )?(?:(?:can|could|would) you )?(?:please )?(?:(?:turn|switch) (?:(?:the )?(?:markup|grid|crosshair|volume|sound|alerts|news|levels|sessions|bid ask lines)|it|that|them) (?:back )?on|(?:turn|switch) (?:back )?on (?:the )?(?:markup|grid|crosshair|volume|sound|alerts|news|levels|sessions)|zoom (?:back |right )?in(?: (?:a bit|more|again))?|what am i looking at|where are we at|what can you help me with|is (?:the )?(?:markup|grid|crosshair|volume|sound) on|are (?:the )?(?:alerts|news|levels|sessions) on)[.!?]?$/i;
  const complete=(text)=>typeof text==='string'&&COMPLETE.test(text.trim());
  const api=Object.freeze({fix,complete});
  if(typeof module==='object'&&module.exports)module.exports=api;else root.AureumSaturnVoice=api;
})(typeof window==='undefined'?globalThis:window);
