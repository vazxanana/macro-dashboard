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
  const CODE_PREFIX=new Set();
  for(const c of CODES)for(let n=1;n<c.length;n++)CODE_PREFIX.add(c.slice(0,n));
  // everyday nouns that sound like a study or a period: said alone they stay the thing they name ("put on a mac")
  const THINGS=new Set(['mac','macs','mack','maid','maids','mint','mints','dal','daisy']);
  // the ways a letter's name is written down
  const LETTER={ay:'a',bee:'b',be:'b',see:'c',sea:'c',cee:'c',dee:'d',ee:'e',ef:'f',eff:'f',gee:'g',jee:'g',aitch:'h',eye:'i',aye:'i',jay:'j',kay:'k',el:'l',ell:'l',em:'m',en:'n',oh:'o',pee:'p',cue:'q',queue:'q',are:'r',ar:'r',our:'r',es:'s',ess:'s',tee:'t',tea:'t',you:'u',vee:'v',ex:'x',why:'y',wye:'y',zed:'z',zee:'z'};
  const letter=(w)=>w.length===1&&/[a-z]/.test(w)?w:Object.hasOwn(LETTER,w)?LETTER[w]:'';
  // how a word sounds, roughly: consonants only, with the pairs that accents swap folded together (the first sound is kept strict)
  function sound(s){
    s=s.replace(/^eu/,'yu').replace(/cc(?=i)/g,'x').replace(/^wr/,'r').replace(/ph/g,'f').replace(/ck/g,'k').replace(/c(?=[eiy])/g,'s').replace(/[cq]/g,'k').replace(/x/g,'ks').replace(/sh|ch/g,'x').replace(/th/g,'t').replace(/gh/g,'');
    const head=/^[aeiou]/.test(s)?'a':s[0]||'';
    const tail=s.slice(1).replace(/[aeiouywh]/g,'').replace(/[dt]/g,'t').replace(/[bp]/g,'p').replace(/[gjk]/g,'k').replace(/[vf]/g,'f').replace(/z/g,'s');
    return (head+tail).replace(/(.)\1+/g,'$1');
  }
  // Only distances inside the existing acceptance threshold affect ranking.
  // An adjacent swap uses the row two back. Keep both band edges fenced
  // so a reused row cannot introduce a cheaper path outside the threshold.
  function distance(a,b,limit){
    if(a===b)return 0;
    const miss=limit+1;
    if(!limit||Math.abs(a.length-b.length)>limit)return miss;
    let older=[],prev=[],row=[];
    for(let j=0;j<=Math.min(b.length,limit);j++)prev[j]=j;
    prev[limit+1]=miss;
    for(let i=1;i<=a.length;i++){
      const lo=Math.max(1,i-limit),hi=Math.min(b.length,i+limit);
      row[lo-1]=lo===1?Math.min(i,miss):miss;
      row[hi+1]=miss;
      for(let j=lo;j<=hi;j++){
        let d=Math.min(prev[j]+1,row[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));
        if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d=Math.min(d,older[j-2]+1);
        row[j]=d;
      }
      const spare=older;older=prev;prev=row;row=spare;
    }
    return prev[b.length];
  }
  const LEX=[];for(const [verbs,list] of TERMS)for(const term of list.flatMap((t)=>/^(?:minute|hour|drawing|level|zone|candle)$/.test(t)?[t,t+'s']:[t])){const flat=term.toLowerCase().replace(/ /g,'');LEX.push({term,flat,key:sound(flat),verbs,count:words(term).length});}
  // A fit requires the same first sound. Index only the fixed vocabulary,
  // never the user's speech, and preserve the original order within each group.
  const bySound=new Map(),exactSound=new Map(),singleTerms=new Set();
  for(const e of LEX){
    if(e.count===1)singleTerms.add(e.flat);
    e.allowed=e.verbs?new Set(words(e.verbs)):null;
    if(!bySound.has(e.key[0]))bySound.set(e.key[0],[]);
    bySound.get(e.key[0]).push(e);
    if(!exactSound.has(e.key))exactSound.set(e.key,[]);
    exactSound.get(e.key).push(e);
  }
  // how well a heard span fits a term (lower is better), or null
  function fit(heard,key,e,parts){
    const L=Math.max(heard.length,e.flat.length);
    if(Math.abs(heard.length-e.flat.length)>L/2||Math.abs(key.length-e.key.length)>1)return null;
    const k=distance(key,e.key,1);
    if(k>1)return null;
    const short=e.flat.length<=3;
    if(short&&(k||parts===1)||(short||k)&&heard[0]!==e.flat[0])return null;
    const limit=short?Math.min(1,Math.floor(L/2)):k?(L<8?1:Math.floor(L/4)):Math.floor(L*(e.key.length>=4?0.5:0.45));
    const d=distance(heard,e.flat,limit);
    return d>limit?null:d/L+k/10;
  }
  const EDGE=/^(?:a|an|the|to|on|at|in|of|and|or|me|please|for)$/;
  const NEXT=/^(?:chart|price|candles?|bars?|on|at|daily|weekly|monthly|[mh]\d{1,2}|one|two|three|four|five|fifteen|thirty|\d+)$/i;
  const NUMBER=/^(?:\d{1,3}|one|two|three|four|five|fifteen|thirty|forty five)$/;
  const code=(c)=>c.toUpperCase();
  // repair one command sentence word by word; null when any word is still unknown (the page's own question takes it from there)
  function repair(text,verb){
    const tok=[];
    for(const m of text.matchAll(/[A-Za-z0-9]+(?:'[a-z]+)?/g)){
      if(tok.length===30)return null;
      const w=m[0].toLowerCase(),prev=tok.at(-1);
      const group=prev?prev.group+Number(!/^[ -]+$/.test(text.slice(prev.to,m.index))):0;
      tok.push({w,from:m.index,to:m.index+m[0].length,group,letter:letter(w)});
    }
    const used=new Set(),edits=[];
    const take=(i,j,to)=>{for(let n=i;n<j;n++)used.add(n);edits.push({from:tok[i].from,to:tok[j-1].to,text:to});};
    const free=(i,j)=>{if(tok[i].group!==tok[j-1].group)return false;for(let n=i;n<j;n++)if(used.has(n))return false;return true;};
    // 1. spelled codes: three or more letter names in a row that make exactly one known code, or two codes (a pair)
    for(let i=1;i<tok.length;i++){
      let flat='',best='';
      for(let j=i;j<tok.length&&tok[j].group===tok[i].group&&tok[j].letter;j++){
        flat+=tok[j].letter;
        if(CODES.has(flat))best=flat;
        if(!CODE_PREFIX.has(flat))break;
      }
      if(best){take(i,i+best.length,code(best));i+=best.length-1;}
    }
    // 2. sound-alikes of the closed vocabulary, best fit first; a tie between two terms is left alone
    const found=[];
    for(let i=1;i<tok.length;i++)for(let j=i+1;j<=Math.min(tok.length,i+4);j++){
      // A longer span cannot cross a used code, punctuation or a number.
      if(!free(i,j)||EDGE.test(tok[i].w))break;
      const end=tok[j-1].w;
      if(NUMBER.test(end)||/\d/.test(end)||/^(?:m|em|h|aitch)$/.test(end)&&NUMBER.test(tok[j]?.w))break;
      if(EDGE.test(end))continue;
      const span=tok.slice(i,j).map((t)=>t.w);
      // words that are all right already are joined only when three or more of them sound exactly like one term ("you are a dollar")
      const known=span.every((w)=>KNOWN.has(w));
      const heard=span.join('');
      if(known&&span.length<3&&(span.length===1||!singleTerms.has(heard)))continue;
      if(span.length===1&&THINGS.has(span[0]))continue;
      const key=sound(heard);
      let best=null,second=Infinity;
      for(const e of (known?exactSound.get(key):bySound.get(key[0]))||[]){
        if(e.allowed&&!e.allowed.has(verb))continue;
        // a word of the sentence that is already right must not be swallowed
        if(span.length>1&&span.includes(e.flat))continue;
        if(span.some((w)=>KNOWN.has(w)&&e.term.toLowerCase()!==w&&(span.length>e.count+2||w===e.flat)))continue;
        // a session is named by its place, so a "season" elsewhere is left alone
        if(e.term==='session'&&!/^(?:london|york|asian?|tokyo|sydney)$/.test(tok[i-1].w))continue;
        // short names sound like everyday words: repaired only where a chart word or timeframe follows
        if(e.flat.length<=5&&e.flat.length>3&&e.verbs===LOOK&&!(tok[j]&&NEXT.test(tok[j].w)))continue;
        const score=fit(heard,key,e,span.length);if(score===null)continue;
        if(!best||score<best.score){if(best)second=best.score;best={score,e};}
        else if(score<second)second=score;
      }
      if(best&&second-best.score>=0.03)found.push({i,j,score:best.score,term:best.e.term});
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
  const SHORT_MARKET=new RegExp('^'+MARKET+' ','i');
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
  const verbTargets=Object.fromEntries(Object.entries(OBJECT).map(([verb,object])=>
    [verb,new RegExp('^(?: (?:me|us|to|the|a|an))* (?:'+object+')\\b','i')]));
  const TARGET=new RegExp('\\b(?:'+OBJECT.show+'|'+OBJECT.add+'|'+OBJECT.draw+')\\b','i');
  const coded=s=>CODED.reduce((t,[from,to])=>t.replace(from,to),s);
  function verbFix(text,m){
    const verb=VERBS[m[2].toLowerCase()];
    const out=repair(m[1]+verb+text.slice(m[0].length),verb);
    if(out===null)return null;
    const after=out.slice((m[1]+verb).length);
    return verbTargets[verb].test(after)?out:null;
  }
  // Only a complete drawing edit can supply a spoken price. Keep alerts,
  // approvals, mixed numerals and unrelated speech outside this grammar.
  const SMALL=words('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen');
  const TENS=words('twenty thirty forty fifty sixty seventy eighty ninety');
  function spokenEdit(text){
    const m=/^((?:please |can you |could you )?(?:move|change|adjust|make) (?:the |that |this |its |the box )?(?:(?:horizontal )?(?:ray|line)|(?:top|bottom|upper|lower|high|low)(?: edge| boundary| price)?) (?:to|at) )([a-z]+(?:[ -][a-z]+)*?)( please)?([.!]?)$/i.exec(text);
    if(!m)return null;
    const price=spokenPriceLiteral(m[2]);
    return price?m[1]+price+(m[3]||'')+m[4]:null;
  }
  function spokenPriceLiteral(raw){
    const parts=raw.toLowerCase().split(' point ');
    if(parts.length>2)return null;
    const w=parts[0].split(/[ -]/);
    let i=0;
    function pair(){
      const n=SMALL.indexOf(w[i]);
      if(n>=0){i++;return n;}
      const t=TENS.indexOf(w[i]);
      if(t<0)return null;
      i++;
      const digit=SMALL.indexOf(w[i]);
      if(digit>0&&digit<10){i++;return (t+2)*10+digit;}
      return (t+2)*10;
    }
    const first=pair();
    if(first===null)return null;
    let value=first;
    if(first>0&&w[i]==='thousand'){
      value*=1000;i++;
      const digit=SMALL.indexOf(w[i]);
      if(digit>0&&digit<10&&w[i+1]==='hundred'){value+=digit*100;i+=2;}
    }else if(first>0&&w[i]==='hundred'){value*=100;i++;}
    else if(first>=10&&i<w.length){
      // Two complete two-digit groups, e.g. "twenty twenty five".
      const low=pair();
      if(low===null||low<10)return null;
      value=first*100+low;
    }
    if(i<w.length&&(w[i-1]==='hundred'||w[i-1]==='thousand')){
      if(w[i]==='and')i++;
      const low=pair();
      if(!low)return null;
      value+=low;
    }
    if(i!==w.length)return null;
    let price=String(value);
    if(parts.length===2){
      const digits=parts[1].split(' ').map(d=>SMALL.indexOf(d));
      if(digits.length>6||digits.some(d=>d<0||d>9))return null;
      price+='.'+digits.join('');
    }
    return Number(price)>0?price:null;
  }
  // Keep spoken percentages separate from drawing prices. Only accept a
  // complete list with explicit units and no inferred decimal positions.
  function spokenPercentage(raw){
    const m=/^(.+?)(?: ?%| per ?cent)$/.exec(raw);
    if(!m)return null;
    const [whole,fraction,...extra]=m[1].split(' point ');
    if(extra.length)return null;
    let literal;
    if(/^(?:0|[1-9]\d{0,2})(?:\.\d{1,3})?$/.test(whole))literal=whole;
    else if(whole==='one hundred')literal='100';
    else{
      const parts=whole.split(/[ -]/),small=SMALL.indexOf(whole),tens=TENS.indexOf(parts[0]);
      if(small>=0)literal=String(small);
      else if(tens>=0&&parts.length<=2){
        const units=parts.length===1?0:SMALL.indexOf(parts[1]);
        if(parts.length===2&&(units<1||units>9))return null;
        literal=String((tens+2)*10+units);
      }else return null;
    }
    if(fraction!==undefined){
      if(literal.includes('.'))return null;
      const digits=fraction.split(' ').map(w=>SMALL.indexOf(w));
      if(digits.length>3||digits.some(n=>n<0||n>9))return null;
      literal+='.'+digits.join('');
    }
    return Number(literal)<=100?literal+'%':null;
  }
  function spokenFib(text){
    const explain=/^(?:please )?(explain|why|how did you calculate|how did you derive|show me the math for) (?:the )?(?:fib(?:onacci)? (?:level )?(?:at )?)?(.+?)(?: (?:in|on|for) step (one|two|three|four|five|six|seven|eight|nine|ten|\d{1,2}))?[?.!]?$/i.exec(text);
    if(explain){
      if(!explain[3]&&!/\bfib(?:onacci)?\b/.test(text))return null;
      const value=spokenPercentage(explain[2]);
      if(!value)return null;
      const step=explain[3]&&(Number(explain[3])||SMALL.indexOf(explain[3]));
      if(explain[3]&&step<1)return null;
      return explain[1]+' '+value+(step?' on step '+step:'');
    }
    const m=/^(?:(?:hey )?saturn,? )?(?:(?:can|could) you )?(?:please )?(draw|plot|mark|preview|change|add|use) (?:the |a |my )?fib(?:onacci)?(?: retracement)?(?: levels?)? (?:to |at |with )?(.+?)(?: please)?[.!]?$/.exec(text);
    if(!m||!/\bper ?cent\b|\bpoint\b/.test(m[2]))return null;
    const parts=m[2].split(/\s*,\s*(?:and )?| and /);
    if(parts.length>8)return null;
    const labels=parts.map(spokenPercentage);
    if(labels.some(x=>!x)||new Set(labels.map(parseFloat)).size!==labels.length)return null;
    return m[1]+' fib levels '+labels.join(', ');
  }
  // Spoken interval codes are meaningful only in a complete read-only
  // comparison. Do not turn a homophone like "for" into a timeframe.
  function spokenComparison(text){
    const m=/^(?:(?:hey )?saturn,? )?(?:(?:can|could) you )?(?:please )?(compare|analyse|analyze|check|read|explain|what changed|what changed on) (?:(gold|silver|nasdaq|bitcoin|oil|support and resistance|supply and demand zones|supply and demand|demand zones|supply zones|demand|supply|support|resistance) )?(?:on |across |between )?(.+?)(?: please)?[?.!]?$/.exec(text);
    if(!m||!/\b(?:aitch|h|em|m|d|w) /.test(m[3]))return null;
    const codes=m[3].split(/\s*,\s*(?:and )?| (?:and|versus|vs) /);
    if(codes.length>6)return null;
    const frames=[];
    for(const part of codes){
      if(part==='weekly'||part==='daily'){frames.push(part==='weekly'?'w1':'d1');continue;}
      const pair=/^(aitch|h|em|m|d|w) ?(one|four|five|fifteen|thirty|1|4|5|15|30)$/.exec(part);
      if(!pair)return null;
      const code=(pair[1]==='aitch'?'h':pair[1]==='em'?'m':pair[1])+(NUM[pair[2]]||pair[2]);
      if(!['h1','h4','m5','m15','m30','d1','w1'].includes(code))return null;
      frames.push(code);
    }
    if(new Set(frames).size!==frames.length)return null;
    if(m[1].startsWith('what changed')){
      if(m[2])return null;
      return 'what changed on '+frames.join(' and ');
    }
    const subject=m[2]||'';
    const topic=/^(?:demand|supply|support|resistance)\b/.test(subject);
    if(topic&&!['compare','explain'].includes(m[1]))return null;
    if(!topic&&frames.length<2)return null;
    const verb=topic?m[1]:'analyse';
    return verb+(subject?' '+subject:'')+(topic?' on ':' ')+frames.join(' and ');
  }
  // Periods are whole counts. The chart-price parser also accepts pairs
  // of two-digit groups, which would be ambiguous in a numbered preview.
  function periodCount(raw){
    if(/^[1-9]\d{0,3}$/.test(raw))return +raw;
    if(raw==='one thousand')return 1000;
    const w=raw.split(/[ -]/);
    let total=0;
    if(w[1]==='hundred'){
      const h=SMALL.indexOf(w[0]);if(h<1||h>9)return null;
      total=h*100;w.splice(0,2);
      if(!w.length)return total;
      if(w[0]==='and')w.shift();
    }
    const n=SMALL.indexOf(w[0]),t=TENS.indexOf(w[0]);
    if(n>0&&w.length===1)return total+n;
    if(t<0||w.length>2)return null;
    const u=w.length===1?0:SMALL.indexOf(w[1]);
    if(u<0||u>9||!u&&w.length>1)return null;
    return total+(t+2)*10+u;
  }
  const ORDINAL=words('zero first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth');
  const stepNumber=word=>{
    const n=ORDINAL.includes(word)?ORDINAL.indexOf(word):SMALL.includes(word)?SMALL.indexOf(word):/^[1-9]\d?$/.test(word)?Number(word):0;
    return n>0&&n<=16?n:null;
  };
  const STUDY_NAMES=new Map([['exponential moving average','EMA'],['simple moving average','SMA'],
    ['weighted moving average','WMA'],['hull moving average','HMA'],['relative strength index','RSI']]);
  function previewStudy(raw){
    const name=STUDY_NAMES.get(raw)||raw.toUpperCase();
    if(/^(EMA|SMA|WMA|HMA|RSI)$/.test(name))return name;
    const parts=raw.replace(/^haitch /,'aitch ').split(/[ .-]/);
    if(parts.length!==3||parts.some(p=>!p||!letter(p)))return null;
    const code=parts.map(letter).join('').toUpperCase();
    return /^(EMA|SMA|WMA|HMA|RSI)$/.test(code)?code:null;
  }
  function previewReplacement(raw){
    const words=raw.replace(/^(?:an?|the) /,'').split(' ');
    for(let i=1;i<words.length;i++){
      const a=words.slice(0,i).join(' '),b=words.slice(i).join(' ');
      const first=previewStudy(a),name=first||previewStudy(b);
      if(!name)continue;
      const n=periodCount((first?b:a).replace(/^period /,'').replace(/[ -]period$/,''));
      if(n>=2&&n<=(name==='RSI'?200:1000))return name+' '+n;
    }
    return null;
  }
  function previewInterval(raw){
    const input=raw.replace(/^the /,'').replace(/ time ?frame$/,'');
    const code=/^(aitch|haitch|h|em|m) (.+)$/.exec(input);
    const duration=/^(.+?)[ -](hours?|minutes?)$/.exec(input);
    if(!code&&!duration)return null;
    const h=code?['h','aitch','haitch'].includes(code[1]):duration[2].startsWith('hour');
    const n=periodCount(code?code[2]:duration[1]);
    if(!(h?[1,2,3,4,6,8,12]:[1,2,3,5,10,15,30,60,240]).includes(n))return null;
    return n+(h?'h':'m');
  }
  // A paused job, a preview step and a calculation have separate numbering.
  // Recovery uses the original step numbers, including excluded steps.
  // Only emit a report, dependency path or dry repair, even for direct verbs.
  function spokenChartRecovery(text){
    if(text.length>320||/[\r\n]/.test(text)||!/\bchart (?:recovery|re covery)\b/i.test(text))return null;
    const q=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/[.!?？]+$/,'')
      .replace(/^(?:please )?(?:(?:can|could|would) (?:you|we) )?(?:please )?/,'').replace(/,? please$/,'')
      .replace(/\bchart re covery\b/g,'chart recovery').replace(/\b(?:the|my|this) chart recovery\b/g,'chart recovery')
      .replace(/\bpre view\b/g,'preview').replace(/\bpre[ -]requisites\b/g,'prerequisites');
    if(/^(?:show|read|review|summarize|summarise|walk me through)(?: me)? chart recovery (?:report|summary|status)$/.test(q))return 'show chart recovery report';
    if(/^(?:show|read|review|list|explain|map)(?: me)? chart recovery (?:prerequisites|dependencies|blockers)$/.test(q))return 'show chart recovery prerequisites';
    if(/^(?:what (?:can|could|should) (?:i|we) retry first in chart recovery|which chart recovery step (?:can|could) (?:i|we) (?:try|retry) first)$/.test(q))return 'what can i retry first in chart recovery';
    if(/^(?:read|show|review|list)(?: me)? chart recovery (?:repairs|corrections|repair history)$/.test(q))return 'show chart recovery corrections';
    if(/^(?:show|list|review|read)(?: me)? (?:the )?(?:skipped chart recovery steps|chart recovery (?:skipped|excluded) steps)$/.test(q))return 'show skipped chart recovery steps';
    if(/^(?:show|review|read)(?: me)? chart recovery (?:skip history|exclusion history)$/.test(q))return 'show chart recovery skip history';
    const id=raw=>{
      const word=raw.replace(/^(?:step )?(?:number |#)?/,'');
      const n=stepNumber(word)||periodCount(word);
      return n&&n<=99?n:null;
    };
    const [body,...edits]=q.split(repairCue);
    if(edits.length>1)return null;
    const why=/^(?:why (?:is|was) chart recovery step (.+?) (?:blocked|skipped|excluded)|what does chart recovery step (.+?) (?:need|require|depend on)|(?:read|explain|show)(?: me)? (?:the )?(?:dependencies|prerequisites) for chart recovery step (.+))$/.exec(body);
    if(why){
      const original=id(why[1]||why[2]||why[3]);
      const n=edits.length?id(edits[0].replace(/ instead$/,'')):original;
      return original&&n?'explain prerequisites for chart recovery step '+n:null;
    }
    const path=/^(?:preview|explain|review|show|read|trace|use|compare)(?: me)? chart recovery (?:paths?|routes?) (?:to|for) (?:original )?steps? (.+)$/.exec(body);
    const restore=/^(?:preview restoring|restore|what if (?:we|i) restored?) chart recovery steps? (.+?) (?:with|including) (?:their |its |the )?prerequisites$/.exec(body);
    if(path||restore){
      const words=(path||restore)[1];
      if(/\bhundred\b/.test(words))return null;
      const compare=path&&body.startsWith('compare ');
      const ids=words.split(compare?/, (?:and )?| and | versus | vs | with /:/, (?:and )?| and /).map(x=>id(x.replace(/^original step /,'step ')));
      if(!ids.length||ids.length>6||ids.some(n=>!n)||compare&&ids.length!==2)return null;
      if(edits.length){
        const fix=edits[0].replace(/ instead$/,'');
        const slot=/^(?:the )?(first|second|third|fourth|fifth|sixth)(?: one)? (?:is |should be )?(.+)$/.exec(fix);
        const pos=slot?stepNumber(slot[1])-1:ids.length===1?0:-1;
        const n=id(slot?slot[2]:fix);
        if(!n||pos<0||pos>=ids.length)return null;
        ids[pos]=n;
      }
      if(new Set(ids).size!==ids.length)return null;
      if(compare)return 'compare chart recovery paths to steps '+ids.join(' and ');
      return (path?'preview chart recovery path to ':'preview restoring chart recovery ')+'step'+(ids.length>1?'s ':' ')+ids.join(' and ')+(restore?' with prerequisites':'');
    }
    const repair=/^(?:preview (?:correcting|changing|repairing)|correct|what if (?:we|i) (?:changed|corrected)) chart recovery (steps?) (.+)$/.exec(body);
    if(!repair||edits.length)return null;
    const parts=repair[2].split(/(?:, (?:and )?| and )(?=(?:step )?(?:number )?[\w-]+ (?:to|with) )/);
    if(parts.length>6||repair[1]==='steps'&&parts.length<2)return null;
    const changes=new Map();
    for(const part of parts){
      const entry=/^(.+?) (?:to|with) (.+)$/.exec(part);
      if(!entry)return null;
      const n=id(entry[1]);
      if(!n||changes.has(n))return null;
      const raw=entry[2];
      let value=previewReplacement(raw.replace(/^add /,''));
      if(!value){
        const chart=/^(?:open|show) (.+)$/.exec(raw);
        const fields=chart&&scanFields(scanWording(chart[1]));
        if(fields?.market&&fields.frame&&!fields.panel)value='open '+fields.market+' '+fields.frame;
      }
      if(!value)return null;
      changes.set(n,value);
    }
    return 'preview correcting chart recovery step'+(changes.size>1?'s ':' ')+[...changes].map(([n,value])=>n+' to '+value).join(' and ');
  }
  // A chart sequence has its own dry-run cursor and named checkpoints.
  // Keep it distinct from an interrupted plan's execution receipt.
  function spokenSequence(text){
    if(text.length>190||/[\r\n]/.test(text)||!/\bchart plan\b/i.test(text))return null;
    const q=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/[.!?？]+$/,'')
      .replace(/^(?:please )?(?:(?:can|could|would) you )?(?:please )?/,'').replace(/,? please$/,'')
      .replace(/\bcheck point(s?)\b/g,'checkpoint$1').replace(/\bwalkthrough\b/g,'walk through')
      .replace(/\b(?:my|this|the) chart plan\b/g,'chart plan');
    if(/^(?:walk me through chart plan|start chart plan walk through|show me a dry run of chart plan|do a dry run of chart plan|simulate chart plan)$/.test(q))return 'dry run chart plan';
    const nav=/^(?:read|show|explain|go to|walk me through)(?: me)? (?:the )?(next|previous|current|same) chart plan (step|comparison step|conflict|difference)$/.exec(q);
    if(nav){
      const mode=/^(current|same)$/.test(nav[1])?'repeat':nav[1];
      if(nav[2]==='conflict'&&mode!=='next'||nav[2]==='difference'&&mode==='repeat')return null;
      return mode+' chart plan '+nav[2];
    }
    if(/^(?:what (?:would|will|does) chart plan (?:change|affect)|show (?:me )?(?:the )?(?:footprint|affected charts) (?:of|for) chart plan)$/.test(q))return 'show chart plan footprint';
    if(/^(?:which chart plan steps conflict|show me chart plan conflicts|where are the conflicts in chart plan)$/.test(q))return 'show chart plan conflicts';
    if(/^(?:map|read|explain|walk me through) chart plan dependencies$/.test(q))return 'show chart plan dependencies';
    if(/^(?:where are the bottlenecks in chart plan|which chart plan steps are bottlenecks|show me chart plan bottlenecks)$/.test(q))return 'show chart plan bottlenecks';
    if(/^(?:read|list|review|show me) chart plan edit history$/.test(q))return 'show chart plan edit history';
    if(/^(?:read|review|list|show)(?: me)? (?:all )?(?:saved )?chart plan checkpoints$/.test(q))return 'list chart plan checkpoints';
    if(/^(?:which chart plan checkpoints match|show (?:me )?(?:the )?matching chart plan checkpoints)$/.test(q))return 'find matching chart plan checkpoints';
    const [body,...edits]=q.split(repairCue);
    if(edits.length>1)return null;
    const ref=word=>{
      const s=word.replace(/^(?:the )?(?:step )?(?:number |#)?/,'').replace(/ instead$/,'');
      const n=stepNumber(s)||periodCount(s);
      return n&&n<=99?n:null;
    };
    const jump=/^(walk me through|dry run|simulate|show (?:me )?a dry run of|what depends on|what has to happen before|which steps depend on|show (?:me )?(?:the )?prerequisites for|where can (?:i|we) move|show (?:me )?safe positions for|simulate (?:a )?failure (?:at|of)|explain (?:the )?conflict (?:at|in)|preview (?:the )?fix (?:at|for)|show|read) chart plan (comparison )?step (.+)$/.exec(body);
    const ordinal=/^(?:walk me through|dry run|simulate) (?:the )?(\w+) (?:step of chart plan|chart plan step)$/.exec(body);
    const failure=/^what (?:if|would happen if) chart plan step (.+?) (?:fails|failed|breaks)$/.exec(body);
    if(jump||ordinal||failure){
      const n=ref(jump?.[3]||ordinal?.[1]||failure[1]);
      if(!n||edits.length&&/^(?:the )?group /.test(edits[0]))return null;
      const id=edits.length?ref(edits[0]):n;
      if(!id)return null;
      const verb=jump?.[1]||'';
      if(jump?.[2])return /^(?:show|read|walk me through)$/.test(verb)?'show chart plan comparison step '+id:null;
      if(failure||verb.includes('failure'))return 'simulate failure at chart plan step '+id;
      if(verb.includes('depend'))return 'what depends on chart plan step '+id;
      if(verb.includes('prerequisites')||verb.startsWith('what has'))return 'show prerequisites for chart plan step '+id;
      if(verb.includes('safe positions')||verb.startsWith('where can'))return 'show safe positions for chart plan step '+id;
      if(verb.includes('conflict'))return 'explain chart plan conflict at step '+id;
      if(verb.includes('fix'))return 'preview chart plan fix at step '+id;
      return 'dry run chart plan step '+id;
    }
    const move=/^(preview moving|what if (?:i|we) (?:move|moved)|can|could) chart plan (step|group) ((?:number )?\w+) (?:come |go )?(before|after) (?:chart plan )?(step|group) ((?:number )?\w+)$/.exec(body);
    if(move){
      if(move[2]!==move[5])return null;
      let a=ref(move[3]),b=ref(move[6]);
      if(!a||!b)return null;
      if(edits.length){
        const fix=/^(?:the )?(first|second) (?:one |reference )?(?:is |should be )?(?:(step|group) )?((?:number )?\w+)$/.exec(edits[0]);
        if(!fix||fix[2]&&fix[2]!==move[2]||!ref(fix[3]))return null;
        if(fix[1]==='first')a=ref(fix[3]);else b=ref(fix[3]);
      }
      if(a===b)return null;
      if(/^(?:can|could)$/.test(move[1]))return move[2]==='step'&&move[4]==='before'?'can chart plan step '+a+' come before step '+b:null;
      return 'preview moving chart plan '+move[2]+' '+a+' '+move[4]+' '+move[2]+' '+b;
    }
    if(edits.length)return null;
    // Preserve lookup labels literally. No command joins or write verbs.
    const label=s=>/^[a-z0-9][a-z0-9 -]{0,29}$/.test(s)&&exactRead(text).includes(s)&&!/\b(?:then|and|to|with|as|current|checkpoint|apply|confirm|cancel|approve|run|execute|revert|undo|delete|move|draw|open|edit|rename|restore|save|forget|replace|use|versus|against|or|instead|step|steps)\b/.test(s);
    const compare=/^(?:compare|contrast) chart plan checkpoints (.+?) (?:against|with|versus|and) (.+?)( step by step)?$/.exec(body);
    if(compare&&label(compare[1])&&label(compare[2])&&compare[1]!==compare[2])return 'compare chart plan checkpoints '+compare[1]+' and '+compare[2]+(compare[3]||'');
    const inspect=/^(?:read|show|review|inspect|walk me through)(?: me)? chart plan checkpoint (?:called |named )?(.+)$/.exec(body);
    return inspect&&label(inspect[1])?'inspect chart plan checkpoint '+inspect[1]:null;
  }
  // Only ask the planner for an inspection or an explicit what-if proposal.
  function spokenPlanReview(text){
    if(text.length>190||/[\r\n]/.test(text)||
      !/\b(?:plans?|check ?points?|steps?|actions?|calculations?|reconnect(?:ed)?|restored?|recovery|paused|interrupted)\b/i.test(text))return null;
    const q=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/[.!?？]+$/,'')
      .replace(/^(?:(?:can|could|would) you )?(?:please )?/,'').replace(/,? please$/,'')
      .replace(/\bcheck point\b/g,'checkpoint');
    if(/^(?:(?:show|read|review|explain|recap|walk me through)(?: me)? (?:the |my )?(?:(?:interrupted|paused) )?(?:chart )?plan (?:checkpoint|receipt)|where did (?:we|you) stop (?:in|on|with) (?:the |my |this )?(?:chart )?plan|what (?:ran|finished|was done) before (?:the plan (?:paused|stopped)|you stopped))$/.test(q))return 'show plan checkpoint';
    if(/^(?:show|read|review|explain|list)(?: me)? (?:my |the )?(?:paused |interrupted )?(?:chart )?plan recovery (?:options|choices)$/.test(q))return 'compare recovery options';
    if(/^(?:show|read|review|explain|list)(?: me)? (?:my |the )?(?:paused |interrupted )?(?:chart )?plan (?:blockers|dependencies|remaining blockers|remaining dependencies)$/.test(q))return 'show remaining dependencies';
    if(/^(?:show|read|review|explain)(?: me)? (?:my |the )?(?:paused |interrupted )?(?:chart )?plan (?:retry history|failed attempts|retries)$/.test(q))return 'show plan retry history';
    const status=/^(?:which|what) (?:plan )?(?:steps|actions) (?:are|were|have been) (?:still )?(verified|pending|unverified|uncertain|skipped|ready|blocked|unavailable)(?: (?:in|on) (?:the |this |my )?(?:chart )?plan)?$/.exec(q);
    if(status)return /^(?:ready|blocked|unavailable)$/.test(status[1])?'which steps are '+status[1]:'show '+status[1]+' steps';
    const move=/^(?:show|read|explain|walk me through)(?: me)? (?:the )?(first|last|next|previous|same) (?:remaining|pending) (?:plan )?(?:step|action)$/.exec(q);
    if(move)return 'show '+move[1]+' remaining step';
    const reconnect=/^(?:what (?:if|would happen if) (?:we|i)|how far (?:could|can) we get if (?:we|i)) (?:restored?|reconnected?) (?:the )?(indicators|drawing tools|drawings|signal scripts|panel selection|chart controls|all controls|original chart)$/.exec(q);
    if(reconnect)return 'what if we restore '+reconnect[1];
    if(/^(?:show|read|list|review|walk me through)(?: me)? (?:my |the )?(?:chart )?plan (?:history|versions|revision history)$/.test(q))return 'show plan history';
    if(/^compare (?:the |my )?(?:last|latest|previous) two (?:chart )?plan versions$/.test(q))return 'compare the last two versions';
    if(/^(?:what (?:am i|do i keep) (?:changing|editing) (?:most )?in (?:this |my |the )?(?:chart )?plan|(?:show|explain|review)(?: me)? (?:my |the )?repeated (?:chart )?plan edits)$/.test(q))return 'show repeated plan edits';
    if(/^(?:list|read|show|explain|walk me through)(?: me)? (?:my |the )?(?:chart )?plan calculations$/.test(q))return 'list calculations';
    if(/^(?:show|list|read|compare)(?: me)? (?:my |the )?(?:hypothetical |simulated )?(?:plan|calculation) (?:alternatives|options)$/.test(q))return 'show calculation alternatives';
    const parts=q.split(repairCue);
    if(parts.length>2||parts.some(x=>!x))return null;
    const [body,repair]=parts;
    const ref=s=>{
      const hit=/^(?:the )?(?:(?:plan )?(?:step|action) (?:number |#)?(\w+)|(\w+) (?:plan )?(?:step|action))$/.exec(s);
      return hit&&stepNumber(hit[1]||hit[2]);
    };
    const depends=/^(?:(?:what (?:does|did)|which controls (?:does|did)) (.+?) (?:need|depend on|require)|(?:show|read|explain|list)(?: me)? (?:the )?(?:dependencies|requirements|prerequisites) for (.+))$/.exec(body);
    const check=/^(?:verify|check|what (?:ran|was verified|was done) (?:on|for)) (.+?)(?: before (?:the pause|you stopped))?$/.exec(body);
    const retry=/^(?:what happened to|show (?:me )?(?:the )?failed attempts for|explain (?:the )?retries for) (.+)$/.exec(body);
    const through=/^what (?:do we need|is missing|do i need) (?:up to and including|through) (.+)$/.exec(body);
    const request=depends||check||retry||through;
    if(request){
      const initial=ref(request[1]||request[2]),fix=repair?.replace(/ instead$/,'');
      const n=fix?ref(fix)||stepNumber(fix):initial;
      if(!initial||!n)return null;
      return (depends?'show dependencies for step ':check?'verify step ':retry?'show failed attempts for step ':'what is missing through step ')+n;
    }
    if(repair)return null;
    const version=/^(?:read|show|review|explain)(?: me)? (?:the )?(?:(?:chart )?plan version (?:number )?(\w+)|(\w+) (?:chart )?plan version)$/.exec(q);
    if(version){const n=stepNumber(version[1]||version[2]);return n?'show plan version '+n:null;}
    const pair=/^compare (?:my |the )?(?:plan|calculation) (?:options|alternatives) (?:number )?(\w+) (?:and|with|versus|vs) (?:option |alternative )?(\w+)$/.exec(q);
    if(pair){
      const a=stepNumber(pair[1]),b=stepNumber(pair[2]);
      return a&&b&&a!==b&&a<=3&&b<=3?'compare calculation options '+a+' and '+b:null;
    }
    const trial=/^(?:what (?:if|would happen if|would change if) (?:we|i) (?:change|changed|replace|replaced)|simulate (?:changing|replacing)) (?:the )?(?:calculation (?:number )?(\w+)|(\w+) calculation) (?:to|with) (.+)$/.exec(q);
    if(trial){
      const n=stepNumber(trial[1]||trial[2]),study=previewReplacement(trial[3]);
      return n&&study?'what if we change calculation '+n+' to '+study+'?':null;
    }
    return null;
  }
  function spokenPreview(text){
    if(!/\bsteps?\b/.test(text))return null;
    const q=text.replace(/^(?:(?:hey )?saturn,? )?(?:(?:can|could|would) you )?(?:please )?/,'').replace(/(?: please)?[.!]?$/,'');
    // Do not turn a question, deletion, or a mixed plan into an edit.
    const edit=/^(replace|change|make) (?:the )?(?:step (?:number |#)?(\w+)|(\w+) step) (with|to|on|using) (.+)$/.exec(q);
    if(!edit)return null;
    const [,verb,post,pre,link,raw]=edit;
    const step=stepNumber(post||pre);
    if(!step||pre&&!ORDINAL.includes(pre)||raw.length>84)return null;
    if(link==='with'||link==='to'){
      const study=previewReplacement(raw);
      if(study)return 'replace step '+step+' with '+study;
    }
    if(verb!=='replace'&&link!=='with'){
      const frame=previewInterval(raw);
      if(frame)return 'change step '+step+' to '+frame;
    }
    return null;
  }
  // Split syllables are common in dictation. Accept a repair only when the
  // entire utterance is a list of drawings, keeping each interval on its noun.
  // A partial repair could move an average or a drawing to a different chart.
  function spokenDrawings(text,original){
    if(!/\b(?:sup ply|suh ply|dee? mand|ess and dee|tren d|trend lyne|trendline|(?:up|down) trend line|fee bo|fib o|fib oh|fibo na|re trace|haitch|aitch|em|hours?|minutes?)\b/.test(text))return null;
    const normalized=text
      .replace(/\b(?:fee bo (?:(?:na|nah) (?:chi|chee)|nachi|nacci)|fee bonacci|fib (?:oh|o) (?:nachi|nacci|nah chi)|fibo na chi)\b/g,'fibonacci')
      .replace(/\bre trace ment(s?)\b/g,'retracement$1');
    if(normalized!==text){
      const fib=spokenFib(normalized);
      if(fib)return fib;
    }
    const start=/^((?:(?:hey )?saturn,? )?(?:(?:can|could|would) you )?(?:please )?(?:draw|plot|mark|add|preview) )(.+?)((?: please)?[.!]?)$/.exec(normalized);
    if(!start)return normalized!==text?original:null;
    const body=start[2].replace(/\b(?:sup ply|suh ply)\b/g,'supply')
      .replace(/\bdee? mand\b/g,'demand')
      .replace(/\bess and dee (?=zones?\b)/g,'supply and demand ')
      .replace(/\btren d (lines?)\b/g,'trend $1')
      .replace(/\btrend lyne(s?)\b/g,'trend line$1')
      .replace(/\b(up|down) trend (lines?)\b/g,'$1trend $2');
    const parts=body.split(/(, *(?:and )?| and | plus | then )/);
    const fallback=body!==start[2]||normalized!==text?original:null;
    if(parts.length>11)return fallback;
    let changed=body!==start[2]||normalized!==text;
    for(let i=0;i<parts.length;i+=2){
      const part=/^((?:(?:draw|plot|mark|add) )?(?:a |an |the )?)(?:(.+?) )??((?:nearest |fresh |strongest |latest |closest )?(?:demand|supply)(?: zones?| areas?)?|(?:up|down)?trend ?lines?|(?:ascending|descending|rising|falling) lines?|fib(?:onacci)?(?: retracement)?(?: (?:from|on) the (?:last|latest) swing)?|support|resistance)(?: from (.+))?$/.exec(parts[i]);
      if(!part||part[2]&&part[4])return fallback;
      const interval=part[2]||part[4];
      if(!interval)continue;
      const frame=/^(?:(?:1|2|3|4|6|8|12)h|(?:1|2|3|5|10|15|30)m)$/.test(interval)?interval:previewInterval(interval);
      if(!frame)return original;
      parts[i]=part[1]+(part[2]?frame+' '+part[3]:part[3]+' from '+frame);
      changed=true;
    }
    return changed?start[1]+parts.join('')+start[3]:null;
  }
  // Only produce read-only questions understood by the recorded chart readers.
  // A count belongs to a visit, a window, or an interval, never several at once.
  function spokenHistory(exact,original){
    if(exact.length>170||!/\b(?:bars?|candles?|closes?|closed|completed|re[ -]?tests?|visits?|returns?|touches|touch|signals?|marks?)\b/.test(exact))return null;
    const q=exact.replace(/^(?:(?:hey )?saturn,? )?(?:(?:can|could|would) you )?(?:please )?/,'')
      .replace(/(?:,? please)?[?.!]?$/,'').replace(/\b(?:sup ply|suh ply)\b/g,'supply')
      .replace(/\bdee? mand\b/g,'demand').replace(/\bre[ -]test(s?)\b/g,'retest$1');
    const code=raw=>{
      const id=previewInterval(raw)||raw;
      return ({__proto__:null,'1h':'h1','4h':'h4','5m':'m5','15m':'m15','30m':'m30','dee one':'d1','d one':'d1','double you one':'w1','w one':'w1',daily:'d1',weekly:'w1',h1:'h1',h4:'h4',m5:'m5',m15:'m15',m30:'m30',d1:'d1',w1:'w1'})[id];
    };
    const count=/^how many (?:new )?(.{1,25}) (?:bars|candles) (?:have )?(?:closed|completed|finished)(?: since (?:then|last time|the last reading))?$/.exec(q)||
      /^how many (?:new )?(?:bars|candles) (?:have )?(?:closed|completed|finished) on (?:the )?(.{1,25}?)(?: since (?:then|last time|the last reading))?$/.exec(q);
    if(count){const id=code(count[1]);return id?'how many new '+id+' candles closed':original;}
    const closed=/^(?:did|has) (?:the )?(.{1,25}?) (?:bar |candle )?(?:close|closed|complete|completed|finish|finished)(?: yet)?$/.exec(q);
    if(closed){const id=code(closed[1]);if(id)return 'did '+id+' close';}
    const gaps=/^(?:show|check|explain)(?: me)? (?:the )?(closed candles|completed candles|candle gaps|gaps between candles|candle history) (?:on|for) (?:the )?(.{1,25})$/.exec(q);
    if(gaps){const id=code(gaps[2]);if(id)return 'show '+id+' '+(gaps[1].includes('gaps')?'candle gaps':gaps[1].replace('completed','closed'));}
    const window=/ (?:over|in|for|after) (?:the )?(?:next )?([a-z0-9-]+(?: [a-z]+)??) (?:completed |closed )?(?:bars?|candles?)$/.exec(q);
    const stem=window?q.slice(0,window.index):q,n=window?periodCount(window[1]):null;
    const signals=/^(?:what happened after|what followed|show (?:me )?(?:the )?outcomes (?:for|after)) (?:the )?(added|new|shared|lost|removed|changed) (signals|marks)$/.exec(stem);
    if(signals&&window)return n&&n<=100?'what happened after '+signals[1]+' '+signals[2]+' over '+n+' candles':original;
    const visit=/^(?:what happened (?:after|on)|show(?: me)?|inspect|explain|walk me through) (?:the )?(?:(first|second|third|fourth|fifth|last|latest|most recent) )?(supply|demand)(?: zone)? (?:visit|touch|return|retest)(?: (?:number )?([a-z0-9-]+))?$/.exec(stem);
    if(visit){
      if(visit[1]&&visit[3]||window&&(!n||n>20))return original;
      const k=visit[3]?periodCount(visit[3]):stepNumber(visit[1]||'');
      if(visit[3]&&(!k||k>50))return original;
      return 'explain '+(k?'':'last ')+visit[2]+' visit'+(k?' '+k:'')+(window?' over '+n+' closed candles':'');
    }
    const compare=/^compare (?:the )?first (?:and|with|versus) (?:the )?(?:last|latest|most recent) (supply|demand)(?: zone)? (?:visits?|touches|retests?|returns?)$/.exec(stem);
    if(compare)return window&&(!n||n>20)?original:'compare first and last '+compare[1]+' visits'+(window?' after '+n+' bars':'');
    const after=/^(?:show|review)(?: me)? (?:the )?next ([a-z0-9-]+) (?:closed |completed )?(?:bars?|candles?) after (?:that|this) (?:touch|return|visit|retest)$/.exec(q);
    if(after){
      const length=periodCount(after[1]);
      return length&&length<=20?'review the next '+length+' candles after that visit':original;
    }
    return null;
  }
  // Only the noun in a complete reading request can be a "trade set up".
  // Never repair an imperative, a price, or an arbitrary market by sound.
  const scanMarket=new RegExp('^(nas(?:daq| deck| dak| dac) (?:one hundred|100)|nas one hundred|'+MARKET+'|nas deck|nas dak|nas dac|xauusd|eurusd|gbpusd|usdjpy|btcusd)(?: (?:on |at )?(?:the )?(.+))?$');
  // Only decode a complete six-letter instrument at a scan boundary. Names
  // such as "you" and "are" are ordinary words everywhere else.
  const scanCodes=new Map([['xauusd','gold'],['xagusd','silver'],['btcusd','bitcoin'],
    ['eurusd','euro dollar'],['gbpusd','pound dollar'],['usdjpy','dollar yen'],
    ['eurjpy','euro yen'],['gbpjpy','pound yen'],['audusd','aussie dollar']]);
  function scanSpelling(s){
    const parts=s.split(' ');
    for(const start of [0,parts.length-6]){
      if(start<0||parts.length<6)continue;
      const code=parts.slice(start,start+6).map(w=>letter(w)).join('');
      if(scanCodes.has(code))return [...parts.slice(0,start),scanCodes.get(code),...parts.slice(start+6)].join(' ');
    }
    return s;
  }
  const scanFrame=/^(?:(?:1|2|3|4|6|8|12)h|(?:1|2|3|5|10|15|30)m)$/;
  function scanSubject(s){
    s=s.replace(/\bpannel\b/g,'panel');
    if(/^(?:this|my|the current|the active|the) chart$/.test(s))return 'this chart';
    const panel=/^(?:the )?panel (?:number )?(one|two|three|four|[1-4])(?:,? (?:on |for )?(.+))?$/.exec(s);
    const suffix=!panel&&/^(.+?)(?:,? (?:on |in )?)(?:the )?panel (?:number )?(one|two|three|four|[1-4])$/.exec(s);
    const id=panel?.[1]||suffix?.[2];
    if(panel&&!panel[2])return 'panel '+id;
    const subject=panel?panel[2]:suffix?suffix[1]:s;
    const bare=subject.replace(/^the /,'').replace(/ (?:chart|time ?frame)$/,'')
      .replace(/\b(?:nas daq|naz dak|naz deck)\b/g,'nasdaq')
      .replace(/\bx (?:a|ay) (?:u|you) (?:u|you) (?:s|ess) (?:d|dee)\b/g,'gold')
      .replace(/\b(?:haitch|aitch) (?=one\b|four\b|[14]\b)/g,'h ')
      .replace(/ chart (?:on|at) (?:the )?/,' ');
    const result=scanInstrument(scanSpelling(bare));
    return result&&id?result+' on panel '+id:result;
  }
  function scanInstrument(bare){
    if(bare.includes(' ')){
      const parts=bare.split(' ');
      for(let i=1;i<Math.min(parts.length,4);i++){
        const tf=previewInterval(parts.slice(0,i).join(' '))||(i===1?parts[0]:null);
        if(!scanFrame.test(tf))continue;
        const right=scanMarket.exec(parts.slice(i).join(' ').replace(/^(?:on |for )?(?:the )?/,''));
        if(right&&!right[2])return (/^nas/.test(right[1])?'NAS100':right[1])+' '+tf;
      }
    }
    const target=scanMarket.exec(bare);
    const market=target?(/^nas/.test(target[1])?'NAS100':target[1]):'';
    if(target&&!target[2])return market;
    const frame=(target?target[2]:bare).replace(/-/g,' ');
    const spoken=previewInterval(frame);
    if(spoken&&scanFrame.test(spoken))return market?market+' '+spoken:spoken;
    if(scanFrame.test(frame))return market?market+' '+frame:frame;
    const code=/^(?:h|aitch) ?(one|four|1|4)$/.exec(frame)||/^(?:m|em) ?(one|five|fifteen|thirty|1|5|15|30)$/.exec(frame);
    const duration=/^(one|four|five|fifteen|thirty|1|4|5|15|30) ?(minutes?|hours?|m|h)$/.exec(frame);
    if(!code&&!duration)return null;
    const n=(code||duration)[1],unit=code?(/^(?:h|aitch)/.test(frame)?'h':'m'):duration[2][0];
    const tf=(NUM[n]||n)+unit;
    if(!/^(?:1h|4h|1m|5m|15m|30m)$/.test(tf))return null;
    return market?market+' '+tf:tf;
  }
  // Never feed a hesitation-stripped transcript to the action parser. A
  // repair must finish as a complete read-only scan or panel question.
  // Several independent readers can check one utterance. Share the normalized
  // wording only within that synchronous call, never between turns or users.
  let activeRead=null;
  function exactRead(text){
    if(activeRead?.input===text&&activeRead.exact!==undefined)return activeRead.exact;
    const exact=text.toLowerCase().trim().replace(/\s+/g,' ');
    if(activeRead?.input===text)activeRead.exact=exact;
    return exact;
  }
  function guardedRead(text){
    if(activeRead?.input!==text)return GUARD.test(text);
    return activeRead.guarded??=GUARD.test(text);
  }
  function correctionHeard(text){
    if(activeRead?.input!==text)return repairCue.test(text.toLowerCase());
    return activeRead.correction??=repairCue.test(text.toLowerCase());
  }
  function scanRead(text){
    if(activeRead?.input!==text)return scanWording(steadyRead(text));
    return activeRead.scan??=scanWording(steadyRead(text));
  }
  function steadyRead(text){
    if(activeRead?.input===text&&activeRead.normalized!==undefined)return activeRead.normalized;
    const normalized=exactRead(text)
      .replace(/(?:^|,? )(?:(?:u+h+|u+m+|e+rm+|hmm+),? )+/g,' ').trim()
      .replace(/^(scan|review|check|show me|compare),? \1 /,'$1 ')
      .replace(/\b(on|for|in|panel|pannel|number),? \1 /g,'$1 ');
    if(activeRead?.input===text)activeRead.normalized=normalized;
    return normalized;
  }
  const repairCue=/,? (?:sorry,? (?:i (?:mean|meant) |make that )?|actually,? (?:i (?:mean|meant) )?|i (?:mean|meant) |make that )/;
  function scanFields(raw){
    const target=scanSubject(raw);
    if(!target||target==='this chart')return null;
    const panel=/(?:^| on )panel (one|two|three|four|[1-4])$/.exec(target);
    const instrument=panel?target.slice(0,panel.index):target;
    const parts=instrument.split(' '),frame=scanFrame.test(parts.at(-1))?parts.pop():'';
    return {market:parts.join(' '),frame,panel:panel?.[1]};
  }
  function revisedTarget(subject,tail){
    if(!tail.length&&(!subject||!repairCue.test(subject)))return subject?scanSubject(subject):'this chart';
    const [start,...edits]=(subject||'this chart').split(repairCue);
    edits.push(...tail);
    if(edits.length>3)return null;
    const result=start==='this chart'?{}:scanFields(start);
    if(!result)return null;
    for(const edit of edits){
      const raw=edit.replace(/^(?:on |in |for )?(?:the )?/,'').replace(/ instead$/,'');
      // Bare numbers are ambiguous between intervals and panel IDs.
      const label=/^(time ?frame|interval|market|symbol) (?:is |should be )?(.+)$/.exec(raw);
      const fields=scanFields(label?label[2]:raw);
      if(!fields)return null;
      if(label){
        const key=/^(market|symbol)$/.test(label[1])?'market':'frame';
        if(!fields[key]||Object.values(fields).filter(Boolean).length!==1)return null;
      }
      for(const key of ['market','frame','panel'])if(fields[key])result[key]=fields[key];
    }
    const base=[result.market,result.frame].filter(Boolean).join(' ');
    return result.panel?base+(base?' on ':'')+'panel '+result.panel:base;
  }
  // A follow-up may omit fields already known to the scan. Keep those
  // absent, and never turn a question about a target into a committed edit.
  function spokenScanOptions(text){
    if(text.length>200||/[\r\n]/.test(text)||!/\bscan\b/i.test(text))return null;
    const q=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/[.!?？]+$/,'')
      .replace(/,? please$/,'').replace(/^please /,'').replace(/\bpannel\b/g,'panel')
      .replace(/\btime frame\b/g,'timeframe').replace(/\bticker\b/g,'market')
      .replace(/\b(choices?|alternatives?)\b/g,s=>s.endsWith('s')?'options':'option');
    const cmd=q.replace(/^(?:(?:can|could|would|should) (?:you|we|i)|what if (?:i|we)|what happens if (?:i|we)) (?:please )?/,'');
    const trial=cmd!==q||/[?？]/.test(text);
    const list=/^(?:show(?: me)?|list|find|give me) (?:the |my )?(?:closest )?scan options(?:,? (?:keep|keeping|without changing) (?:the |my )?(market|interval|timeframe|panel)(?: and (?:the |my )?(market|interval|timeframe|panel))?)?$/.exec(cmd);
    if(list)return 'show scan alternatives'+(list[1]?' keeping '+list.slice(1).filter(Boolean).join(' and '):'');
    if(/^(?:read(?: me)?|talk me through|walk me through|go through) (?:the |my )?scan options(?: (?:one by one|one at a time|aloud))?$/.test(cmd))
      return 'walk me through my scan options one at a time';
    if(/^(?:why (?:is|was) (?:this|that) scan option (?:ranked )?(?:here|there)|what (?:does|would) (?:this|that) scan option change)$/.test(cmd))
      return 'what would this scan option change';
    const move=/^(?:read(?: me)?|repeat|tell me|show me|go to|go back to) (?:the )?(first|last|current|next|previous|prior) scan option(?: again| aloud)?$/.exec(cmd);
    if(move)return 'read the '+(move[1]==='prior'?'previous':move[1])+' scan option';
    const relative=/^compare (?:this|that|the current) scan option (?:to|with|against) (?:the )?(first|next|previous|last)(?: one| option| scan option)?$/.exec(cmd);
    if(relative)return 'compare this scan option with the '+relative[1]+' one';
    const numbers={first:1,one:1,second:2,two:2,third:3,three:3,fourth:4,four:4};
    const number=s=>/^[1-4]$/.test(s)?Number(s):Object.hasOwn(numbers,s)?numbers[s]:null;
    const pair=/^compare (?:the )?scan options? (?:number )?(\w+) (?:and|versus|with|against) (?:(?:scan )?option )?(?:number )?(\w+)$/.exec(cmd);
    if(pair&&number(pair[1])&&number(pair[2]))return 'compare scan options '+number(pair[1])+' and '+number(pair[2]);
    const lead=/^(?:for (?:the|my|this) scan,? )?(use|choose|pick|go with|preview|try|read(?: me)?|repeat|explain) (.+)$/.exec(cmd);
    if(!lead)return null;
    const parts=lead[2].replace(/ for (?:the|my|this) scan$/,'').split(repairCue);
    if(parts.length>4)return null;
    const browse=/^(?:read|repeat)/.test(lead[1]);
    const verb=trial||/^(?:preview|try|explain)$/.test(lead[1])?'preview':'use';
    if(!browse&&parts.length===1&&/^(?:that|this|the current) scan option$/.test(parts[0]))return verb+' this scan option';
    // A spoken option number is a rank. A panel number is a chart identity.
    // Never interpret a repair that crosses the two numbering systems.
    let kind,id;
    for(const part of parts){
      const raw=part.replace(/^the /,'').replace(/ instead$/,'');
      const ref=/^(?:scan )?(option|panel) (?:number )?(\w+)(?: (?:from|as) (?:the |a )?scan options?)?$/.exec(raw);
      const ordinal=/^(\w+) (?:scan )?(option|panel)$/.exec(raw);
      const type=ref?.[1]||ordinal?.[2]||kind;
      const n=number(ref?.[2]||ordinal?.[1]||raw);
      if(!n||!type||kind&&type!==kind)return null;
      kind=type;id=n;
    }
    if(kind==='panel'){
      if(browse||!/\bscan options?\b/.test(cmd))return null;
      return verb+' panel '+id+' from the scan alternatives';
    }
    return (browse?'read':verb)+' scan option '+id;
  }
  function spokenScanRecall(text){
    if(text.length>200||/[\r\n]/.test(text)||!/\bscan\b/i.test(text))return null;
    // Require a scan context, even for partial rollbacks. Never generate
    // a general undo, or treat a question as a committed target change.
    const q=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/[.!?？]+$/,'')
      .replace(/,? please$/,'').replace(/^(?:please )?/,'').replace(/\btime frame\b/g,'timeframe')
      .replace(/\bpannel\b/g,'panel').replace(/\bticker\b/g,'symbol');
    const asking=/^(?:(?:can|could|would) (?:you|we)|what if (?:i|we)|what happens if (?:i|we)) /.test(q);
    const cmd=q.replace(/^(?:(?:can|could|would) (?:you|we)|what if (?:i|we)|what happens if (?:i|we)) /,'')
      .replace(/^please /,'');
    const trial=asking||/[?？]/.test(text);
    if(/^(?:walk me through|read (?:me )?back|go over|show me|review) (?:the |my )?(?:changes (?:to|for) (?:this |my |the )?scan|scan (?:changes|edits|corrections|history))$/.test(cmd))
      return 'show scan history';
    if(/^(?:which|what) (?:old|earlier|previous) scan (?:target |request )?(?:matches|fits|works (?:on|with)) (?:this chart|my chart|the active chart|the chart i have open)$/.test(cmd))
      return 'which earlier scan target matches this chart';
    const ago=/^(go back to|take me back to|bring back|restore|preview|show me|what was|compare (?:this |my )?scan (?:to|with)) (?:the |my )?scan(?: target| request)? (?:from )?([1-6]|one|two|three|four|five|six|an?) (?:steps?|edits?|changes?|corrections?) (?:ago|back)$/.exec(cmd);
    if(ago){
      const n=Number(ago[2])||Math.max(1,SMALL.indexOf(ago[2]));
      const preview=trial||/^(?:show|what|compare|preview)/.test(ago[1]);
      return (preview?'preview':'restore')+' the scan target from '+n+(n===1?' edit':' edits')+' ago';
    }
    // Move a single, explicit scan qualifier out of the way. Require all
    // remaining words to describe a field selection or a readback.
    const body=cmd.replace(/^(?:on|for|in) (?:my|the|that|this) scan,? /,'')
      .replace(/ (?:on|for|in) (?:my|the|that|this) scan$/,'')
      .replace(/\bscan (?=market|symbol|panel|interval|timeframe)/,'');
    if(/\bscan\b/.test(body))return null;
    const read=/^(?:what did (?:we|i) (?:last )?change (?:about|for|on)|what was the last change to|how did (?:we|i) change) (?:the |my )?(market|symbol|interval|timeframe|panel)$/.exec(body);
    if(read)return 'what was the last scan '+read[1]+' change';
    const rollback=/^(?:roll back|revert|reverse) (?:only |just )?(?:my |the )?(?:(?:last )?change to (?:the |my )?|last )?(market|symbol|interval|timeframe|panel)(?: change| edit| correction)?(?: only)?$/.exec(body);
    if(rollback)return (trial?'preview':'restore')+' previous '+rollback[1]+' for this scan';
    const request=/^(?:go back to|take me back to|bring back|restore|use|preview|show me) (.+)$/.exec(body);
    if(!request)return null;
    const fields=new Map();
    for(const part of request[1].split(/,? (?:and|but) |, /)){
      const item=/^(?:(?:keep|use|restore) )?(?:only |just )?(?:my |the )?(original|previous|prior|current|active) (market|symbol|interval|timeframe|panel)(?: only)?$/.exec(part);
      if(!item)return null;
      const field=item[2]==='symbol'?'market':item[2]==='interval'?'timeframe':item[2];
      if(fields.has(field))return null;
      fields.set(field,item[1]==='prior'?'previous':item[1]);
    }
    if(![...fields.values()].some(v=>v==='original'||v==='previous'))return null;
    return (trial||/^(?:preview|show me) /.test(body)?'preview ':'restore ')+
      [...fields].map(([k,v])=>v+' '+k).join(' and ')+' for this scan';
  }
  function spokenScanRevision(text){
    if(text.length>200||/[\r\n]/.test(text)||!/\b(?:scan|meant|mean|make that)\b/i.test(text))return null;
    const q=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/^please /,'')
      .replace(/[.!?？]+$/,'').replace(/,? please$/,'').replace(/\bpannel\b/g,'panel');
    if(/^(?:what (?:did you (?:pick up|catch)|have you got) for (?:my|that|the) scan|read (?:me )?back (?:my|that|the) scan (?:target|details))$/.test(q))return 'read back the scan target';
    if(/^(?:what changed (?:in|on) (?:my|that|the) scan|how did (?:my|that|the) scan target change)$/.test(q))return 'what changed in the scan request';
    if(/^(?:what was (?:my|the) (?:first|original) scan (?:request|target)|where did (?:my|the) scan start)$/.test(q))return 'what was the original scan target';
    const head=/^(?:for (?:this|that|my|the) scan,? )?(?:(?:sorry|actually),? )?(what if i meant|i meant|i mean|make that|change (?:my|the|that) scan to|correct (?:my|the|that) scan to),? (.+)$/.exec(q);
    if(!head)return null;
    const parts=head[2].replace(/ for (?:this|that|my|the) scan(?: instead)?$/,'').split(repairCue);
    if(parts.length>4)return null;
    const result={};
    for(const part of parts){
      const clause={};
      for(const fragment of part.split(/,? and |, /)){
        const raw=fragment.replace(/^(?:on |in |for )?(?:the )?/,'').replace(/ instead$/,'')
          .replace(/(^| (?:on|in) )(?:the )?(first|second|third|fourth) panel$/,(_,pre,n)=>pre+'panel '+({first:1,second:2,third:3,fourth:4})[n]);
        const label=/^(market|symbol|time ?frame|interval|panel number) (?:is |was |should be |to )?(.+)$/.exec(raw);
        const key=label&&(/market|symbol/.test(label[1])?'market':label[1]==='panel number'?'panel':'frame');
        const fields=scanFields(label?(key==='panel'?'panel ':'')+label[2]:raw);
        if(!fields||key&&(!fields[key]||Object.values(fields).filter(Boolean).length!==1))return null;
        // Two markets in a list are ambiguous. Only an explicit repair
        // cue allows a later value to replace an earlier value.
        for(const field of ['panel','market','frame']){
          if(!fields[field])continue;
          if(clause[field])return null;
          clause[field]=fields[field];
        }
      }
      Object.assign(result,clause);
    }
    const base=[result.market,result.frame].filter(Boolean).join(' ');
    const target=result.panel?base+(base?' on ':'')+'panel '+result.panel:base;
    const trial=head[1]==='what if i meant'||/[?？]/.test(text);
    return target?(trial?'what if i meant ':'i meant ')+target+(trial?'?':''):null;
  }
  // Only repair these homophones inside the closed scan grammar. A side
  // names the zone to inspect, never an order direction.
  function scanWording(q){
    return q.replace(/\b(?:op ?por ?tune ?(?:it ?y|it ?tea)|op er tune it y|oppertunity|oppurtunity|opportunitys)\b/g,'opportunity')
      .replace(/\b(?:trad|traid|tray d) (?=(?:opportunit|set[ -]?up))/g,'trade ')
      .replace(/\b(?:suh ply|sup ply|supply side)\b/g,'supply')
      .replace(/\b(?:dee? mand|demand side)\b/g,'demand')
      .replace(/\bre[ -]test\b/g,'retest')
      .replace(/\b(one|two|three|five|ten|fifteen|thirty|1|2|3|5|10|15|30) mins?\b/g,'$1 minutes')
      .replace(/\b(one|two|three|four|six|eight|twelve|1|2|3|4|6|8|12) hrs?\b/g,'$1 hours')
      .replace(/\b(one|four) ours\b/g,'$1 hours')
      .replace(/\b(?:h|aitch|haitch) won\b/g,'h one')
      .replace(/\b(?:m|em) fif teen(?: minutes)?\b/g,'m fifteen');
  }
  // Only remove restarts in the request itself. A repeated instrument,
  // interval or panel needs clarification, even if it sounds like a stutter.
  function scanLead(words){
    return words.replace(/^(?:ok(?:ay)?|so),? /,'')
      .replace(/^(?:hey )?saturn,? (?:ok(?:ay)?|so),? /,'')
      .replace(/[’]/g,"'")
      .replace(/^(?:hey )?saturn[, ]+/, '')
      .replace(/^(?:can|could|would) (?:ya|you know how to please just) /,'can you ')
      .replace(/^(?:can|could|would) (?:you )?(?:[-–—]|,|\.{3}) *(?=(?:can|could|would) you )/,'')
      .replace(/^(?:can you|could you|would you),? (?:sorry,? )?(?=(?:can|could|would) you )/,'')
      .replace(/\b(show me|find me|scan for|look for)(?: (?:a|an|any))?(?:,| *[-–—]| *\.{3}) *(?:sorry,? )?(?=\1 )/g,'')
      .replace(/\b(?:tra|trai|trad)[-–—,.]+ *(?=trade |trading )/g,'')
      .replace(/\b(?:op|opp|oppor|opport)[-–—,.]+ *(?=opportunit)/g,'')
      .replace(/\b(?:op por tune it ee|op por tune i ty|op por tune ity|op por tu ni ty|opp or tunity|op port unity|o p p o r t u n i t y|opper tune it y|opport unity|opportunityy|opportuity|opprotunity|opportunitty|oppertuniti|oppertunaty|oppotunity)\b/g,'opportunity')
      .replace(/\b(?:op por tune it ies|op por tune it ease|op por tu ni ties|opportunitys|opportunites|op port unities)\b/g,'opportunities')
      .replace(/\b(?:traed|trayd|traid|traiding|tradeing|tradign|trde|tray ding|trade ing|tray de|tray dee|t r a d e) (?=opportunit|set[ -]?up)/g,'trade ')
      .replace(/\b(?:opportunity|opportunities),? (opportunit(?:y|ies))\b/g,'$1')
      .replace(/,? (?:correction|i meant to say)[:,]? /g,', i meant ')
      .replace(/\b(?:panel|pannel) (?:should be|is|number is) (?=one\b|two\b|three\b|four\b|[1-4]\b)/g,'panel ')
      .replace(/\b(?:the chart (?:i'm|i am|we're|we are) looking at|the chart in front of me|the chart on (?:my |the )?screen|my current chart|the active panel)\b/g,'this chart')
      .replace(/\b(can you|could you|do you|do we|is there|are there|show me|find me|look for|scan for|show|find|trade|trading|a|an|any)(?:,? |[-–—] *)\1 /g,'$1 ')
      .replace(/\b(?:sh[o]?[-–—] *show|show,? show) /,'show ')
      .replace(/\btr(?:a|ai)?[-–—] *trade /,'trade ')
      .replace(/\b(?:op|opp|oppor)[-–—] *(?=opportunit)/,'')
      .replace(/\b(?:oppor tunity|op por tunity|op er tunity|opper tunity|oppor tune ity|op per tune it y|opport unity|opportune it y|opportoonity|oppertunety)\b/g,'opportunity')
      .replace(/\b(?:oppor tunities|op por tunities|op port unities|oppertunities|oppurtunities)\b/g,'opportunities')
      .replace(/\b(?:trayde|trayd|traid|tray d|tread|traiding|tray ding) (?=opportunit|set[ -]?up)/g,'trade ')
      .replace(/\b(opportunit(?:y|ies)|set[ -]?ups?|retest), (?=on |in |for |here\b|right now\b)/,'$1 ');
  }
  function spokenScan(text){
    if(/\btrade setup on [a-z]+, actually [a-z]+[.!?]?$/i.test(text))return null;
    if(text.length>200||!/(?:op[pou]|op (?:por|port|er|per)|o p p o r|set[ -]?up|re[ -]?test)/i.test(text)||/[\r\n]/.test(text))return null;
    if(/\b(?:notes?|noted|note ?book|journal|memo|remember|record|log|save|write|pin|tell me how|pretend|imagine|suppose|what if|do not|never|don['’]?t|buy|sell|approve|order|execute)\b/i.test(text))return null;
    let q=scanLead(scanRead(text)).replace(/[.!?？]+$/,'');
    // A leading chart reference is valid only if the remaining request
    // has no second target. Leave bare prepositions and free text alone.
    const prefix=/^(?:on|in|for) ([^,]{1,80}), (.+)$/.exec(q);
    if(prefix){
      if(!scanSubject(prefix[1]))return null;
      q=prefix[2];
    }
    q=q
      .replace(/^(?:hey )?saturn,? /,'').replace(/^(?:please )?(?:(?:can|could|would|will) you )?(?:please )?/,'')
      .replace(/^(?:(?:tell|show) me|check|see) (?:if|whether) (?:there(?:'s| is| are)|(?:you|we) (?:have|see)|(?:you|we) can (?:find|spot|see)) /,'do you see ')
      .replace(/^(?:can we|could we|let's) (?:find|look for|scan for|search for|spot) /,'look for ')
      .replace(/^(?:do ya see|d'you see|are you seeing|are we looking at|have you spotted|did you spot|can you spot) /,'do you see ')
      .replace(/^(?:point out|pick out|search for|look out for|help me (?:find|spot)|run a check for) /,'find ')
      .replace(/^(?:show|find|look for|scan for|check for)(?: me)? (?:a |an |any )?(?:possible |potential )?((?:trade|trading) opportunit(?:y|ies)) (?:forming |available )?(?:right now|at the moment) (?=on |in |for )/,'show me $1 ')
      .replace(/^((?:a |an |any )?(?:trade|trading) opportunit(?:y|ies)(?: (?:on|in|for) [^,]+)?)[,]? please$/,'show me $1')
      .replace(/ (?:without (?:leaving|changing) (?:this|my) chart|while staying on (?:this|my) chart)$/,' without switching')
      .replace(/,? (?:and |then )?(?:explain|tell me|show me) (?:the )?(?:reasoning|reasons|evidence|logic) (?:behind|for) (?:it|that|the scan)$/,' and explain why')
      .replace(/^(?:have (?:we|you) got|can we spot|(?:do (?:you|we) )?spot|are (?:you|we) picking up|are there any signs of) /,'do you see ')
      .replace(/^(?:run|do) (?:a )?(?:quick )?scan for /,'scan for ')
      .replace(/^(?:can we |please )?(?:take|have) a (?:quick )?look (?:at (.+?) )?for /,(_,scope)=>scope?'scan '+scope+' for ':'look for ')
      .replace(/^any ((?:trade|trading) (?:opportunities|set[ -]?ups))(?= on | here| right now|$)/,'show me $1')
      .replace(/,? please$/,'').replace(/ for me$/,'')
      .replace(/,? (?:and then |and |then )?(?:talk me through|break down) (?:the |those )?(?:checks|criteria)$/,' and explain why')
      .replace(/,? (?:and then |and |then )?(?:tell me|show me) (?:what|which checks) (passed|failed)$/,' and show which checks $1')
      .replace(/,? please$/,'').replace(/ (?:right now|at the moment|now)$/,'').replace(/ here$/,' on this chart');
    // Keep the scope explicit even when dictation put a comma before the
    // restriction. The remote reader requires a concrete target.
    const stay=/,? without (?:switching(?: (?:charts|panels))?|changing (?:panels|charts|the active chart))$/;
    let remote=stay.test(q);
    if(remote)q=q.replace(stay,'');
    // Keep requests for evidence attached to the same read-only scan.
    const detail=/(?:,? (?:and then|then|and) )(?:please )?(?:explain (?:why|the checks|the criteria|what(?:'s| is) missing)|(?:tell|show) me (?:what(?:'s| is) missing|which (?:checks|criteria) (?:passed|failed))|show (?:the (?:checks|criteria)|which checks (?:passed|failed))|walk me through the (?:checks|criteria))$/.exec(q);
    const evidence=!detail?'':/failed|missing/.test(detail[0])?' and show which checks failed':/passed/.test(detail[0])?' and show which checks passed':' and explain why';
    if(detail)q=q.slice(0,detail.index).replace(/ (?:right now|at the moment|now)$/,'').replace(/ here$/,' on this chart');
    if(!remote&&detail&&stay.test(q)){remote=true;q=q.replace(stay,'');}
    q=q.replace(/^(?:could|can) we (?:check|look) for /,'look for ')
      .replace(/^(?:are we close to|how close (?:are we|is it) to|give me a quick look at) (?:a |the )?(?=(?:supply|demand) (?:retest|set[ -]?up)\b)/,'do you see a ')
      .replace(/^(?:give me|can we see|any chance of) (?:a |an |any )?(?=(?:trade |trading |supply |demand |chart )?(?:opportunit|set[ -]?up|retest))/,'show me a ')
      .replace(/^(?:are there|do you see|do we have|can you see|any) (?:any )?((?:(?:trade|trading) )?(?:set[ -]?ups?|opportunities)) (?:forming|available)(?= on | in |$)/,'show me $1')
      .replace(/^what ((?:(?:trade|trading) )?(?:set[ -]?ups?|opportunities)) (?:do (?:we|you) see|are (?:forming|available))(?= on | in |$)/,'show me $1')
      .replace(/^(?:look|check|scan) for (.+?) (?:on|in) (.+)$/,'show me $1 on $2');
    const scan=/^(?:scan|check|review|look at) (.{1,145}?) for (.+)$/.exec(q);
    const show=!scan&&/^(?:(?:show|sho|shaw|find|spot|identify)(?: me)?|look for|scan for|check for|do (?:we|you) (?:see|have)|is there|are there|are (?:we|you) seeing|see) (.+?)(?: (?:on|for|in) (.+))?$/.exec(q);
    if(!scan&&!show)return null;
    const [phrase,...tail]=(scan?scan[2]:show[1]).split(repairCue);
    if(!scan&&tail.length&&show[2]&&(tail.length!==1||!/^(?:a |the )?(?:supply|demand)(?: setup| retest)?$/.test(tail[0])))return null;
    const noun=phrase.replace(/^(?:a|an|the|any|some) /,'').replace(/^(?:possible|potential|current) /,'');
    const kind=/^(?:(trade|trading|traed|tradeing|chart) )?(?:(supply|demand) )?(set[ -]?ups?|retests?|opp?[oue]r ?tunit(?:y|ies)|oppor tune it(?:y|ies)|oppor tune (?:it )?tea)$/.exec(noun);
    if(!kind||!kind[2]&&kind[3].startsWith('retest'))return null;
    let side=kind[2];
    const [subject,...patches]=((scan?scan[1]:show[2])||'').split(repairCue);
    if(prefix&&(scan||show[2])||!prefix&&!subject&&!kind[1]&&!side||patches.length+tail.length>3)return null;
    const edits=[];
    for(const part of (scan?[...patches,...tail]:[...tail,...patches])){
      const change=/^(?:the |a )?(supply|demand)(?: (?:set[ -]?up|retest))?(?: instead)?(?: (?:on|for|and) (.+))?$/.exec(part);
      if(change){
        side=change[1];
        if(change[2])edits.push(change[2]);
      }else edits.push(part);
    }
    const target=revisedTarget(prefix?prefix[1]:subject,edits);
    if(!target||remote&&target==='this chart')return null;
    // The side-specific reader supports a brief check only. Never silently
    // drop a request for detailed evidence or a panel restriction.
    if(side){
      if(detail)return null;
      const brief='do you see a '+side+' setup on '+target+(remote?' without switching':'');
      return brief.length<=200?brief:null;
    }
    // The destination is the read-only chartOpportunity route, never a switch.
    const normalized='show me an opportunity on '+target+evidence+(remote?' without switching':'');
    return normalized.length<=200?normalized:null;
  }
  // These are questions about a comparison, never panel-focus commands.
  // Keep the whole transcript if either reference is ambiguous or repeated.
  const panelWord='(?:one|two|three|four|[1-4])';
  const panelPair=new RegExp('^(?:compare|why (?:do|did)|tell me the difference between) (?:the )?panels? (?:number )?('+panelWord+') (?:and|with|versus|against) (?:panel (?:number )?)?('+panelWord+')(?: disagree)?(?: (?:for|on) (?:the )?(demand|supply)(?: checks)?)?(?: (at the same time|at the last common close))?$');
  const panelChecks=new RegExp("^(?:what (?:checks |criteria )?(passed|failed)|which (?:checks|criteria) (passed|failed)|what(?: is|'s) missing) (?:on|in|for) (?:the )?panel (?:number )?("+panelWord+")$");
  function spokenPanel(text){
    if(text.length>180||/[\r\n]/.test(text)||!/\b(?:pan{1,2}els?|scan|charts?|time ?frame)\b/i.test(text))return null;
    const q=steadyRead(text).replace(/[.!?]$/,'').replace(/’/g,"'")
      .replace(/^(?:hey )?saturn,? /,'').replace(/^(?:please )?(?:(?:can|could|would) you )?(?:please )?/,'')
      .replace(/,? please$/,'').replace(/\bpannel(s?)\b/g,'panel$1')
      .replace(/\bsup ply\b/g,'supply').replace(/\bde mand\b/g,'demand');
    const [request,...revisions]=q.split(repairCue);
    if(revisions.length>2)return null;
    const pair=panelPair.exec(request);
    if(pair){
      let first=periodCount(pair[1]),second=periodCount(pair[2]),side=pair[3];
      for(const revision of revisions){
        const change=/^(?:the )?(first|second) (?:one |panel )?(?:should be |is |to )(?:panel )?(?:number )?(one|two|three|four|[1-4])$/.exec(revision);
        if(change){
          if(change[1]==='first')first=periodCount(change[2]);
          else second=periodCount(change[2]);
        }else if(/^(?:supply|demand)(?: checks)?$/.test(revision))side=revision.split(' ')[0];
        else return null;
      }
      if(first===second)return null;
      return 'compare panels '+first+' and '+second+(side?' on '+side:'')+(pair[4]?' '+pair[4]:'');
    }
    const checks=panelChecks.exec(request);
    if(checks){
      let panel=periodCount(checks[3]),status=checks[1]||checks[2]||'failed';
      for(const revision of revisions){
        const move=/^(?:on |in )?panel (?:number )?(one|two|three|four|[1-4])$/.exec(revision);
        if(move)panel=periodCount(move[1]);
        else if(/^(passed|failed)(?: checks)?$/.test(revision))status=revision.split(' ')[0];
        else return null;
      }
      return 'what '+status+' on panel '+panel;
    }
    if(/^(?:where (?:can i find|is) (?:the |my )?requested chart|which panels? (?:match|matches) (?:my|the) (?:scan|request))$/.test(q))return 'which panels match';
    if(/^(?:are (?:the |those |these )?panels (?:in sync|using the same candles)|do (?:these|those) panels (?:match|agree))$/.test(q))return 'do the panels agree';
    if(/^(?:which|what) (?:panel|chart|time ?frame) did i ask (?:you to scan|for)$/.test(q))return 'repeat the scan request';
    if(/^(?:refresh|update) (?:the |my )?(?:remote|background|matching panel) (?:chart )?scan$/.test(q))return 'refresh the remote scan';
    return null;
  }
  // Only repair a complete, read-only chart question. Never interpret a
  // price here. A number must already be a valid count or navigation index.
  function spokenRange(exact){
    exact=exact.replace(/\bre[ -]tested\b/g,'retested');
    if(exact.length>190||!/\b(?:break|brake|breakouts?|retests?|re|candles?|candle[ -]?sticks?|visits?|match(?:es)?|probes?|wick|levels?|range)\b/.test(exact))return null;
    const q=exact.replace(/^(?:(?:hey )?saturn,? )?(?:(?:can|could|would) you )?(?:please )?/,'')
      .replace(/(?:,? please)?[?.!]?$/,'')
      .replace(/\b(?:break|brake)[ -]out(s?)\b/g,'breakout$1')
      .replace(/\bre[ -]test(s?)\b/g,'retest$1')
      .replace(/\bcandle[ -]?stick(s?)\b/g,'candle$1')
      .replace(/\b(up|down)[ -]side\b/g,'$1side')
      .replace(/\bmost recent\b/g,'latest')
      .replace(/^(?:tell me|show me) (?:if|whether) (?:it|price) (?:has )?(touched|retested) (?:the |that )?breakout level$/,
        (_,v)=>'did price '+(v==='touched'?'touch':'retest')+' the breakout level');
    // Let the existing timeframe whitelist handle the interval, including
    // spoken letter names. Reject mixed chart names and unclear durations.
    const tf=/^how many (?:new )?(?:candles|bars) (?:have )?(?:closed|completed|finished) (?:on|in) (?:the )?(.{1,25}?) (?:chart|time ?frame)$/.exec(q)||
      /^how many (?:new )?(.{1,25}?) (?:chart |time ?frame )?(?:candles|bars) (?:have )?(?:closed|completed|finished)$/.exec(q);
    if(tf&&/\bcandle[ -]?sticks?\b|\b(?:chart|time ?frame)\b/.test(exact))
      return spokenHistory('how many candles closed on '+tf[1],null);
    const scan=/^(?:scan(?: for)?|check(?: for)?|look for|find|show me|are there any|were there any) (?:any |recent )?(?:range )?breakouts?(?: (?:in|over|during|across) (?:the )?(?:last|latest|past) ([a-z0-9-]+) (?:completed |closed )?(?:bars?|candles?))?(?: (?:against|using|versus|compared (?:to|with)) (?:the )?(?:previous |prior |preceding )?([a-z0-9-]+) (?:bars?|candles?))?$/.exec(q);
    if(scan){
      if(scan[1]&&!(periodCount(scan[1])>0&&periodCount(scan[1])<=100)||
         scan[2]&&!(periodCount(scan[2])>=2&&periodCount(scan[2])<=200))return null;
      // "Show me breakouts" reopens an existing report when available.
      return (q==='show me breakouts'?q:'scan for breakouts')+
        (scan[1]?' over the last '+scan[1]+' candles':'')+(scan[2]?' against the previous '+scan[2]+' candles':'');
    }
    const simple=q.replace(/^(?:show me|take me to|walk me through|show|inspect|explain) (?:the )?/,'');
    if(/^(?:first|last|latest|next|previous) new (?:breakout|retest|candle|bar|probe)$/.test(simple)||
       /^(?:first|second|third|last|latest|previous|next|strongest|longest) (?:(?:upside|downside|upward|downward) )?breakout$/.test(simple)||
       /^(?:first|last|latest|next|previous|longest) (?:band|zone) visit$/.test(simple)||
       /^(?:first|last|latest|next|previous) (?:price|level) match$/.test(simple))
      return 'show the '+simple;
    if(/^(?:first|second|third|last|latest|next|previous|deepest) (?:breakout )?retest$/.test(simple))
      return 'show the '+simple.replace(/^latest /,'last ');
    if(/^(?:breakout|(?:breakout )?retest|(?:zone |band )?visit) (?:number )?[a-z0-9-]+$/.test(simple)){
      const n=periodCount(simple.split(' ').at(-1));
      if(n&&n<=200)return 'show '+simple;
    }
    if(/^(?:did (?:it|price) (?:retest|touch|revisit) (?:that |the )?(?:breakout (?:level|price)|broken edge|broken level)|how long did it take to retest|did (?:the|that) (?:breakout|retest) hold|what happened after (?:the|that) retest|how many (?:breakout )?retests were there|what changed since the breakout scan)$/.test(q))return q;
    if(/^how many (?:times did (?:price|it) breakout|breakouts (?:were|are) there)$/.test(q))return 'how many breakouts were there';
    if(/^(?:show|explain|review) (?:me )?(?:the )?breakout (?:summary|update)$/.test(q))
      return q.endsWith('update')?'review the breakout update':'show breakouts';
    return null;
  }
  function spokenOutcomeReview(exact){
    if(exact.length>180||!/\b(?:outcomes?|out[ -]comes?|matches|match|markers?|starts?)\b/.test(exact))return null;
    const q=exact.replace(/^(?:hey )?saturn,? /,'').replace(/^(?:(?:can|could|would|will) you )?(?:please )?/,'')
      .replace(/(?:,? please)?[?.!]?$/,'').replace(/\bout[ -]come(s?)\b/g,'outcome$1')
      .replace(/\bcandle[ -]?stick(s?)\b/g,'candle$1').replace(/\bfirst[ -]touch\b/g,'first touch');
    const compare=/^(?:compare|match up|show me the difference between) (?:the )?outcome drawings? (?:number )?([a-z0-9-]+) (?:with|and|versus|against|vs) (?:outcome )?(?:drawing )?(?:number )?([a-z0-9-]+)$/.exec(q);
    if(compare){
      const a=periodCount(compare[1]),b=periodCount(compare[2]);
      return a&&b&&a<=20&&b<=20&&a!==b?'compare outcome drawings '+a+' and '+b:null;
    }
    const item=/^(?:walk me through|tell me about|explain|show me|inspect|review) (?:the )?(outcome drawing|outcome marker|first touch marker|price marker|outcome for candle) (?:number )?([a-z0-9-]+(?: [a-z]+){0,3})$/.exec(q);
    if(item){
      const n=periodCount(item[2]);
      if(!n||n>(item[1]==='outcome drawing'?20:200))return null;
      return (item[1]==='outcome drawing'?'review ':'explain ')+item[1]+' '+n;
    }
    const nav=/^(?:(?:show me|explain|walk me through|take me to|tell me about) (?:the )?)?(first|next|previous|last|current) (outcome marker|first touch marker|(?:shared|changed|unchanged|unmatched|left only|right only|compared) start)$/.exec(q);
    if(nav)return nav[1]+' '+nav[2];
    const after=/^(?:tell me |show me )?(?:what happened|what did price do|how did price move) (?:in |over |during )?(?:the )?(?:next |following )?([a-z0-9-]+) (?:bars?|candles?) (?:after|following) (?:each |every |those |the )?((?:(?:added|lost|shared|changed|combined|current) )?(?:(?:price|zone|band) )?match(?:es)?)$/.exec(q);
    if(after){
      const n=periodCount(after[1]);
      return n&&n<=20?'what happened '+n+' candles after '+after[2]:null;
    }
    if(/^(?:show me|tell me|explain) (?:which|what) (?:outcome )?markers (?:overlap|share the same point)$/.test(q))return 'which markers overlap';
    if(/^(?:show me|tell me|explain) (?:which|what) (?:start|marker) (?:changed (?:the )?most|had the biggest difference)$/.test(q))return 'which start changed most';
    return null;
  }
  // Voice comparisons always produce a what-if, even when the recognizer
  // drops the final question mark. Never select or approve the result here.
  // A Fibonacci alternative is a separate, six-step draft. Do not translate
  // these numbers into chart-plan steps or turn a question into a correction.
  function spokenFibAlternative(text){
    if(text.length>240||/[\r\n]/.test(text)||!/\b(?:fib(?:onacci)?|fee bo|fee bonacci)\b/i.test(text))return null;
    const normalized=steadyRead(text).replace(/^(?:hey )?saturn,? /,'')
      .replace(/\b(?:fee bo na chi|fib oh nachi|fee bonacci|fibonacci)\b/g,'fib')
      .replace(/[.!?？]+$/,'').replace(/,? please$/,'');
    const ask=/[?？]/.test(text)||/^(?:(?:please )?(?:can|could|would) (?:you|we)|what (?:if|happens if|would happen if) (?:we|i|you)) /.test(normalized);
    const q=normalized.replace(/^please /,'')
      .replace(/^(?:(?:can|could|would) (?:you|we)|what (?:if|happens if|would happen if) (?:we|i|you)) /,'').replace(/^please /,'');
    if(/^(?:read|list|show|review|explain|walk me through)(?: me)? (?:the |my )?fib (?:alternative )?(?:steps|edits|corrections)$/.test(q))return 'list fib edits';
    if(/^(?:read|show|review|explain|compare|walk me through)(?: me)? (?:the |my |that )?fib alternative$/.test(q))return 'review fib alternative';
    const level=/^(?:how (?:would|does) (?:the )?(.+?) (?:level )?(?:move|shift|change)|what about (?:the )?(.+?)(?: level)?) (?:in|with|for) (?:the |this |that )?fib alternative$/.exec(q);
    if(level)return spokenFibTrial('how would the fib '+(level[1]||level[2])+' level change?');
    const step=s=>{
      const m=/^(?:the )?(?:fib (?:alternative )?(?:step|edit) (?:number |#)?([a-z0-9]+)|([a-z]+) fib (?:alternative )?(?:step|edit)|fib (?:alternative )?([a-z]+) (?:step|edit))$/.exec(s);
      const n=m&&stepNumber(m[1]||m[2]||m[3]);
      return n&&n<=6?n:null;
    };
    const show=/^(?:show|explain|read|review|walk me through)(?: me)? (.+)$/.exec(q);
    if(show){
      const parts=show[1].split(repairCue),first=step(parts[0]);
      if(!first||parts.length>2)return null;
      const correction=parts[1]?.replace(/ instead$/,'');
      const n=correction?step(correction)||stepNumber(correction):first;
      return n&&n<=6?'explain fib step '+n:null;
    }
    const swap=/^(?:swap|switch|interchange) (?:the )?fib (?:alternative )?(?:steps|edits) (?:number )?(\w+) (?:and|with) (?:number )?(\w+)$/.exec(q);
    if(swap){
      const a=stepNumber(swap[1]),b=stepNumber(swap[2]);
      return a&&b&&a!==b&&a<=6&&b<=6?'swap fib steps '+a+' and '+b+(ask?'?':''):null;
    }
    const change=/^(?:replace|change|correct) (.+?) (?:with|to) (.+)$/.exec(q);
    const at=/^insert (before|after) (.+?(?:\b(?:step|edit) (?:number |#)?\w+|\bfib (?:alternative )?(?:step|edit)))[:,]? (.+)$/.exec(q);
    const tail=/^(?:insert|add) (.+?) (before|after) (.+)$/.exec(q);
    if(!change&&!at&&!tail)return null;
    const n=step(change?.[1]||at?.[2]||tail[3]);
    if(!n)return null;
    const raw=change?.[2]||at?.[3]||tail[1];
    // Use the same anchor, history and field grammar as independent trials,
    // then require exactly one generated edit for the requested slot.
    const trial=spokenFibTrial('what if we '+raw.replace(/^(?:moving|shifting|flipping|switching) /,w=>
      ({'moving ':'move ','shifting ':'shift ','flipping ':'flip ','switching ':'switch '})[w])+'?');
    if(!trial?.startsWith('what if we ')||trial.includes(' then '))return null;
    const action=trial.slice('what if we '.length,-1);
    const prefix=change?'replace fib step '+n+' with ':'insert '+(at?.[1]||tail[2])+' fib step '+n+' ';
    return prefix+action+(ask?'?':'');
  }
  function spokenFibTrial(text){
    if(text.length>320||/[\r\n]/.test(text)||!/\b(?:anchors?|anchor[sz]|fib(?:onacci)?|fee bo|swing|midpoint|extensions?|retracements?|per ?cent)\b|%/i.test(text))return null;
    const q=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/^please /,'')
      .replace(/[.!?？]+$/,'').replace(/,? please$/,'')
      .replace(/\b(?:fee bo na chi|fib oh nachi|fibonacci)\b/g,'fib');
    const pct=/^(?:how (?:much )?would (?:the )?|what about (?:the )?)(?:fib )?(.+?)(?: (?:fib )?level)?(?: (?:change|move|shift))?$/.exec(q);
    if(pct){
      if(pct[1]==='midpoint')return 'how would the midpoint change?';
      const projection=/^(one hundred (?:and )?twenty[- ]seven point two|one hundred (?:and )?sixty[- ]one point eight|two hundred|two hundred (?:and )?sixty[- ]one point eight|127\.2|161\.8|200|261\.8)(?: ?%| per ?cent)$/.exec(pct[1]);
      const value=projection?(/^\d/.test(projection[1])?projection[1]:projection[1]==='two hundred'?'200':projection[1].startsWith('two')?'261.8':projection[1].includes('twenty')?'127.2':'161.8')+'%':spokenPercentage(pct[1]);
      if(value&&/\b(?:fib|level)\b/.test(q))return 'how would the '+value+' level change?';
    }
    const prefix=/^(?:what (?:if|happens if|would happen if) (?:i |we |you )?|how would (?:the )?(?:fib|levels) change if (?:i |we |you )?|could (?:you|we) |can we try )(.+)$/.exec(q);
    if(!prefix)return null;
    const parts=prefix[1].split(/,? (?:and then|then|and) (?=(?:move|shift|change|switch|reverse|flip|swap)\b)/);
    if(parts.length>6)return null;
    const edits=[];
    const anchor=s=>{
      const m=/^(?:the )?(?:fib )?(?:(first|second|start|end|a|b|both) anchors?|anchor (a|b|one|two|1|2|ay|bee|be))$/.exec(s);
      const label=m&&(m[1]||m[2]);
      return !label?null:label==='both'?'both anchors':['first','start','a','ay','one','1'].includes(label)?'anchor a':'anchor b';
    };
    const count=s=>{const v=periodCount(s);return v&&v<=999?v:null;};
    const direction=s=>({back:'earlier',backwards:'earlier',earlier:'earlier',forward:'later',forwards:'later',later:'later'})[s];
    function parseValue(s){
      const raw=s.replace(/^(?:to |by )?(?:the )?/,'');
      const shift=/^(.+) (?:bars?|candles?) (earlier|later|back|backwards|forward|forwards)$/.exec(raw);
      const reverse=/^(earlier|later|back|backwards|forward|forwards) (?:by )?(.+) (?:bars?|candles?)$/.exec(raw);
      if(shift||reverse){
        const n=count(shift?shift[1]:reverse[2]);
        return n?{n,direction:direction(shift?shift[2]:reverse[1])}:null;
      }
      const extreme=/^(highest high|lowest low|highest close|lowest close) (?:in|of|over) (?:the )?(?:last )?(.+) (?:closed |completed )?(?:bars|candles)$/.exec(raw);
      if(extreme){
        const n=count(extreme[2].replace(/ (?:closed|completed)$/,''));
        return n?{extreme:extreme[1],n}:null;
      }
      const field=/^(high|low|open|close|body high|body low|body edge|nearest wick|top of the body|bottom of the body)(?: (?:of |on |from )?(?:the )?(last (?:closed|completed) (?:bar|candle)|same candle|.+ (?:bars?|candles?) ago))?$/.exec(raw);
      if(!field)return null;
      const result={field:field[1].replace('top of the body','body high').replace('bottom of the body','body low')};
      if(field[2]&&field[2]!=='same candle'){
        result.n=field[2].startsWith('last ')?1:count(field[2].replace(/ (?:bars?|candles?) ago$/,''));
        if(!result.n)return null;
      }
      return result;
    }
    for(const part of parts){
      if(/^(?:flip (?:the )?fib|reverse (?:the )?swing|swap (?:the )?anchors)$/.test(part)){edits.push('flip the fib');continue;}
      const mode=/^switch to (?:fib )?(extensions?|retracements?)$/.exec(part);
      if(mode){edits.push(mode[1].startsWith('ext')?'switch to extensions':'switch to retracements');continue;}
      const [initial,...changes]=part.split(repairCue);
      const move=/^(?:moved?|moving|shift(?:ed|ing)?|changed?|changing) ((?:the )?(?:fib )?anchor \w+|.+?anchors?) (.+)$/.exec(initial);
      if(!move||changes.length>3)return null;
      let who=anchor(move[1]),v=parseValue(move[2]);
      if(!who||!v)return null;
      for(const change of changes){
        const patch=change.replace(/ instead$/,'');
        const n=count(patch.replace(/ (?:bars?|candles?)(?: ago)?$/,''));
        if(anchor(patch))who=anchor(patch);
        else if(n&&v.n)v.n=n;
        else if(v.direction&&/^(earlier|later|back|backwards|forward|forwards)$/.test(patch))v.direction=direction(patch);
        else{
          const next=parseValue(patch);
          if(!next)return null;
          if(v.field&&next.field&&!next.n&&!patch.includes('same candle'))next.n=v.n;
          v=next;
        }
      }
      if(v.extreme&&who==='both anchors')return null;
      edits.push(v.direction?'shift '+who+' '+v.n+' bars '+v.direction:
        'move '+who+' to '+(v.extreme?v.extreme+' in the last '+v.n+' closed candles':v.field+(v.n?' '+v.n+' bars ago':'')));
    }
    const out='what if we '+edits.join(' then ')+'?';
    return out.length<=220?out:null;
  }
  // Spoken panel groups can expand to several controls. Keep the expansion
  // inside a preview even after an apparently unambiguous correction.
  function spokenScreenTrial(text){
    if(/[\r\n]/.test(text)||!/\b(?:panels?|pannels?|charts?|zoom|scroll)\b/i.test(text))return null;
    const q=text.trim().toLowerCase().replace(/[.!?？]+$/,'').replace(/\s+/g,' ')
      .replace(/^(?:(?:hey )?saturn|um|uh|erm)[, ]+/,'').replace(/^(?:please )?/,'')
      .replace(/\bpannel(s?)\b/g,'panel$1').replace(/\bpanel number /g,'panel ')
      .replace(/\bpanel (won|too|to|fore|for)\b/g,(_,n)=>'panel '+({won:1,too:2,to:2,fore:4,for:4})[n]);
    const head=/^(?:(?:can|could|would) (?:you|we) )?(?:preview (?:these |the |my )?(?:(?:chart )?controls|screen changes|panel changes)[:,]? |what (?:if|(?:happens|would happen) if) (?:we|i|you) |show me what happens if (?:we|i|you) )/.exec(q);
    if(!head)return null;
    const parts=q.slice(head[0].length).replace(/\bhundred and (?=[a-z]+(?: [a-z]+)? (?:candles?|bars?)\b)/g,'hundred ')
      .split(/,? (?:and then|then|and|after that) /);
    const output=[],questions=[];
    let active=null,last=null;
    const id=value=>{const n=stepNumber(value);return n&&n<=4?n:null;};
    const count=value=>{const n=periodCount(value);return n&&n<=1000?n:null;};
    for(const part of parts){
      const extra=/^(?:tell me |show me |explain )?(?:the )?(final panel|where i would end up|which panel i would end up on|what might fail|what could go wrong|what would change|redundant steps)$/.exec(part);
      if(extra){questions.push(extra[1]);continue;}
      if(questions.length)return null;
      const [base,...corrections]=part.replace(/^(?:um|uh|erm),? /,'').split(/,? (?:sorry,? (?:i meant )?|actually,? |i mean |i meant )/);
      if(corrections.length>4)return null;
      const prefix=/^(?:on |in )?(?:the )?panel (\w+),? (.+)$/.exec(base);
      const suffix=/^(.+?) (?:on|in) (?:the )?panel (\w+)$/.exec(base);
      if(prefix&&suffix)return null;
      let panel=prefix?id(prefix[1]):suffix?id(suffix[2]):null;
      if((prefix||suffix)&&!panel)return null;
      const action=prefix?.[2]||suffix?.[1]||base;
      const layout=/^(?:show|split (?:the screen |it )?into|use) (\w+) (?:panels?|charts?)$/.exec(action);
      const select=/^(?:select|focus on|switch to) panel (\w+)$/.exec(action);
      const zoom=/^zoom (in|out)(?: (a little|a bit|a lot))?$/.exec(action);
      const scroll=/^(?:pan|scroll) (back|backwards?|forwards?|left|right) (?:by )?(.+) (?:candles?|bars?)$/.exec(action);
      const toggle=/^(show|hide) (?:the )?(volume|drawings|indicators)$/.exec(action);
      let item;
      if(layout&&!panel&&id(layout[1]))item={type:'layout',n:id(layout[1])};
      else if(select&&!panel&&id(select[1])){panel=id(select[1]);item={type:'panel'};}
      else if(zoom)item={type:'zoom',dir:zoom[1],size:zoom[2]||''};
      else if(scroll&&count(scroll[2]))item={type:'scroll',dir:scroll[1],n:count(scroll[2])};
      else if(toggle)item={type:'toggle',dir:toggle[1],key:toggle[2]};
      else if(panel&&last&&/^(?:do )?(?:the )?same(?: thing)?$/.test(action))item={...last};
      else return null;
      for(const raw of corrections){
        const s=raw.replace(/ instead$/,'');
        const target=/^(?:on )?panel (\w+)$/.exec(s);
        const amount=/^(.+) (bars?|candles?|panels?|charts?)$/.exec(s);
        if(target&&item.type!=='layout'&&id(target[1]))panel=id(target[1]);
        else if(item.type==='layout'&&amount&&/^(?:panel|chart)/.test(amount[2])&&id(amount[1]))item.n=id(amount[1]);
        else if(item.type==='scroll'&&amount&&/^(?:bar|candle)/.test(amount[2])&&count(amount[1]))item.n=count(amount[1]);
        else if(item.type==='scroll'&&/^(?:back|backwards?|forwards?|left|right)$/.test(s))item.dir=s;
        else if(item.type==='zoom'&&/^(?:zoom )?(in|out)$/.test(s))item.dir=s.split(' ').at(-1);
        else if(item.type==='zoom'&&/^(?:a little|a bit|a lot)$/.test(s))item.size=s;
        else if(item.type==='toggle'&&/^(?:hide|show)(?: it)?$/.test(s))item.dir=s.split(' ')[0];
        else return null;
      }
      if(panel&&(active!==panel||item.type==='panel')){output.push('select panel '+panel);active=panel;}
      if(item.type==='layout'){output.push('show '+item.n+' charts');active=null;last=null;}
      else if(item.type!=='panel'){
        last=item;
        output.push(item.type==='zoom'?('zoom '+item.dir+' '+item.size).trim():item.type==='scroll'?
          'scroll '+item.dir+' '+item.n+' bars':item.dir+' '+item.key);
      }
    }
    if(!output.length||output.length>6)return null;
    return 'preview controls: '+[...output,...questions].join(' then ');
  }
  // Keep hypothetical OHLC readings out of the drawing-edit grammar. A
  // fragment like “point oh five” can repair an explicit earlier price only.
  function candlePrice(raw,earlier){
    if(/^(?:original|actual)$/.test(raw))return raw;
    let s=raw.replace(/\b(?:decimal|dot)\b/g,'point');
    if(/^point /.test(s)){
      if(!earlier||!/^\d+\.\d+$/.test(earlier))return null;
      s=earlier.split('.')[0]+' '+s;
    }
    const parts=s.split(' point ');
    if(parts.length>2)return null;
    if(parts.length===2){
      const digits=parts[1].split(' ').map(v=>{
        if(/^\d{1,8}$/.test(v))return v;
        if(v==='oh')return '0';
        const d=SMALL.indexOf(v);
        return d>=0&&d<10?String(d):'';
      });
      if(digits.some(x=>!x)||digits.join('').length>8)return null;
      const whole=parts[0]==='zero'?'0':/^[a-z -]+$/.test(parts[0])?spokenPriceLiteral(parts[0]):parts[0];
      if(!whole||whole.includes('.'))return null;
      s=whole+'.'+digits.join('');
    }else if(/^[a-z -]+$/.test(s))s=spokenPriceLiteral(s);
    if(!s||!/^(?:0|[1-9]\d*|[1-9]\d{0,2}(?:,\d{3})+)(?:\.\d{1,8})?$/.test(s))return null;
    const price=s.replace(/,/g,'');
    return Number(price)>0&&price.replace(/^0+|\./g,'').length<=15?price:null;
  }
  // A comparison preview is a different object from the list of historical
  // examples. Keep every revision bound to that preview, including questions.
  function spokenExamplePreview(text){
    if(text.length>200||/[\r\n]/.test(text)||!/\b(?:examples?|eg ?zamples?|ex amples?|historical pair)\b/i.test(text))return null;
    const words=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/[.!?？]+$/,'')
      .replace(/^please /,'').replace(/,? please$/,'')
      .replace(/\b(?:eg ?zample|ex ample)(s?)\b/g,'example$1');
    const body=words.replace(/^(?:(?:can|could|would) (?:we|you|i)|what if (?:we|i)) (?:please )?/,'');
    const question=body!==words||/[?？]/.test(text);
    const emit=command=>command+(question?'?':'');
    function style(raw){
      const s=raw.replace(/^(?:an? |the )/,'')
        .replace(/\b(?:fee bo na chi|fib oh nachi|fib oh nat chi|fee bonacci|fib on achi)\b/g,'fibonacci');
      if(/^(?:labels|zones)$/.test(s))return s;
      if(/^(?:range box|body box|shared range|shared body|high line|low line|close line|channel|close fib)$/.test(s))return 'a '+s;
      if(/^(?:fib|fibonacci)(?: retracement)?$/.test(s))return 'fibonacci';
      if(/^(?:reverse|reversed) (?:fib|fibonacci)$/.test(s))return 'reversed fibonacci';
      if(/^(?:fib|fibonacci) extensions$/.test(s))return 'fib extensions';
      if(/^(?:fib|fibonacci) (?:from|between) (?:the )?(?:closes|closing prices)$/.test(s))return 'a close fib';
      if(/^(?:high and low|high low|wick) channel$/.test(s))return 'a channel';
      if(/^(?:full|wick to wick) range box$/.test(s))return 'a range box';
      if(/^(?:candle|real) body box$/.test(s))return 'a body box';
      const overlap=/^(?:overlapping|common|shared) (range|body)(?: box)?$/.exec(s);
      if(overlap)return 'a shared '+overlap[1];
      const line=/^line (?:between|through|connecting) (?:the )?(highs|lows|closes|closing prices)$/.exec(s);
      if(line)return 'a '+(line[1].startsWith('clos')?'close':line[1].slice(0,-1))+' line';
      return null;
    }
    const preview=/^(?:preview|show me a preview of|pre view) (?:the |both )?(?:historical pair|example pair|compared examples|two compared examples|pair of examples)(?: (?:as|with|using) (.+))?$/.exec(body);
    if(preview){
      const drawing=preview[1]?style(preview[1]):'labels';
      return drawing?emit('preview example pair with '+drawing):null;
    }
    const mode=/^(?:(?:change|switch|changed|switched) (?:the |this )?example preview to (.+)|(?:try|use|used) (.+) (?:on|for|in) (?:the |this )?example preview)(?: instead)?$/.exec(body);
    if(mode){
      if(!question&&/^(?:changed|switched|used) /.test(body))return null;
      const drawing=style((mode[1]||mode[2]).replace(/ instead$/,''));
      return drawing?emit('change the example preview to '+drawing):null;
    }
    const slot=w=>({ay:'a',bee:'b',older:'earlier',newer:'later'}[w]||w);
    const inspect=/^(?:inspect|describe|explain|read|show me) (?:the )?(?:example (?:label |anchor |point )?(a|ay|b|bee|first|second|earlier|later|older|newer)|(?:label |anchor |point )?(a|ay|b|bee|first|second|earlier|later|older|newer)(?: candle)? (?:in|on|of) (?:the |this )?example preview)$/.exec(body);
    if(inspect)return emit('inspect example '+slot(inspect[1]||inspect[2]));
    const replace=/^(?:in (?:the |this )?example preview,? )?(replace|change|switch|move|replaced|changed|switched|moved) (?:the )?(?:example |anchor |point |label )?(a|ay|b|bee|first|second|earlier|later|older|newer)(?: example| candle| one)? (?:to|with) example (.+)$/.exec(body);
    if(replace){
      if(!question&&replace[1].endsWith('ed'))return null;
      const ids=replace[3].split(repairCue).map(part=>periodCount(part.replace(/^(?:example )?(?:number )?/,'').replace(/ instead$/,'')));
      if(ids.length>2||ids.some(n=>!n||n>999))return null;
      return emit('replace example '+slot(replace[2])+' with example '+ids.at(-1));
    }
    if(/^(?:swap|switch|reverse) (?:the )?(?:labels on (?:the |this )?example preview|example labels a and b)$/.test(body))return emit('swap the example labels');
    const step=/^(undo|redo) (?:the )?(?:last )?(?:example preview (?:change|edit)|(?:change|edit) (?:to|in) (?:the |this )?example preview)$/.exec(body);
    if(step)return emit(step[1]+' example edit');
    if(/^(?:go back to|restore) (?:the )?(?:first|original) example (?:drawing )?preview$/.test(body))return emit('restore original example preview');
    if(/^(?:read|list|show)(?: me)? (?:the )?(?:example preview history|edits to (?:the |this )?example preview)$/.test(body))return emit('show example edit history');
    if(/^what (?:has )?changed in (?:the |this )?example preview$/.test(body))return emit('what changed in this preview');
    if(/^(?:which|what) candles (?:does (?:the |this )?example preview (?:use|include)|are included in (?:the |this )?example drawing)$/.test(body))return emit('which candles are included');
    if(/^(?:explain|walk me through|describe) (?:the |this )?example (?:drawing|preview)$/.test(body))return emit('explain this example drawing');
    return null;
  }
  // Numbered history is local to the last example search. Never substitute
  // a fresh search for a failed reference or silently move a pinned scope.
  function spokenExamples(text){
    if(text.length>210||/[\r\n]/.test(text)||!/\b(?:examples?|eg ?zamples?|ex amples?|historical|past|earlier|similar|before|contrast|shared history|history do)\b/i.test(text))return null;
    const q=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/[.!?？]+$/,'')
      .replace(/^(?:please )?(?:(?:can|could|would) you )?(?:please )?/,'').replace(/,? please$/,'')
      .replace(/\b(?:eg ?zample|ex ample)(s?)\b/g,'example$1')
      .replace(/\b(?:sup ply|suh ply)\b/g,'supply').replace(/\bdee? mand\b/g,'demand')
      .replace(/\bset[ -]up(s?)\b/g,'setup$1').replace(/\bre[ -]test(s?)\b/g,'retest$1');
    const [head,...edits]=q.split(repairCue);
    if(edits.length>2)return null;
    const search=/^(?:find|show|list|look for|pull up|compare) (?:me )?(?:the |some )?(?:historical|earlier|past) (?:examples|matches) (?:of|for|like) (?:the |this |my )?(actual|real|current|hypothetical|pinned) (candle|trial|scenario|setup)(?:,? (?:on|for) (?:the )?(supply|demand)(?: side)?)?$/.exec(head);
    const similar=/^(?:find|show|look for|have we seen)(?: me)? (?:similar (?:setups|retests)(?: before)?|this setup before)(?:,? (?:on|for) (?:the )?(supply|demand)(?: side)?)?$/.exec(head);
    if(search||similar){
      let base=search?.[1],side=search?.[3]||similar?.[1];
      const changed=new Set();
      for(const part of edits){
        const correction=part.replace(/ instead$/,'').replace(/^(?:for |on )?(?:the )?/,'');
        const target=/^(supply|demand)(?: side)?$/.exec(correction);
        const source=/^(actual|real|current|hypothetical|pinned)(?: (candle|trial|scenario|setup))?$/.exec(correction);
        if(target&&!changed.has('side')){side=target[1];changed.add('side');}
        else if(search&&source&&!changed.has('base')&&(!source[2]||source[2]===search[2])){base=source[1];changed.add('base');}
        else return null;
      }
      return (search?'find historical examples of the '+base+' '+search[2]:'find similar setups')+(side?' for '+side:'');
    }
    const number=part=>{
      const word=part.replace(/^(?:the )?(?:(?:historical |earlier |past )?examples? )?(?:number )?/,'').replace(/ example$/,'');
      const n=stepNumber(word)||periodCount(word);
      return n&&n<=999?n:null;
    };
    const compare=/^(?:compare|contrast|show me the difference between) (?:the )?(?:(?:past |historical |earlier )?examples? )?(.+)$/.exec(head);
    if(compare&&/\bexamples?\b/.test(head)&&!number(compare[1])){
      // "one hundred and two" also contains a conjunction. Only accept
      // a unique split with two independently valid references.
      const pair=[];
      for(const m of compare[1].matchAll(/ (?:versus|vs|and|with|against|to) /g)){
        const a=number(compare[1].slice(0,m.index)),b=number(compare[1].slice(m.index+m[0].length));
        if(a&&b)pair.push([a,b]);
      }
      if(pair.length===1){
        const ids=pair[0],patched=new Set();
        for(const part of edits){
          const patch=/^(?:the )?(first|second)(?: one| example)? (?:is |should be |was |to )?(.+?)(?: instead)?$/.exec(part);
          if(!patch||patched.has(patch[1]))return null;
          const n=number(patch[2]);
          if(!n)return null;
          patched.add(patch[1]);
          ids[patch[1]==='first'?0:1]=n;
        }
        return ids[0]!==ids[1]?'compare examples '+ids.join(' and '):null;
      }
    }
    const single=/^(?:show|inspect|explain|walk me through|read|review)(?: me)? (?:the )?(?:(?:historical |earlier |past )?example (.+)|(\w+) example)$/.exec(head);
    if(single&&/^(?:first|second)$/.test(single[2])&&!edits.length)return null;
    const contrast=/^(?:find|show|compare)(?: me)? (?:a |the )?(?:closest |nearest )?(approach|touch|return|body)(?: check)? contrast(?: for (.+))?$/.exec(head);
    if(single||contrast){
      const ref=single?.[1]||single?.[2]||contrast?.[2];
      const id=ref&&number(ref);
      if(id||contrast&&!ref){
        if(edits.length>1||edits.length&&!id)return null;
        const n=edits.length?number(edits[0].replace(/ instead$/,'')):id;
        if(id&&!n)return null;
        return contrast?'find the '+contrast[1]+' contrast'+(n?' for example '+n:''):'inspect example '+n;
      }
    }
    if(edits.length)return null;
    const nav=/^(?:show me |read |go to )?(?:the )?(next|previous) (?:historical |earlier |past )?example$/.exec(q);
    if(nav)return nav[1]+' example';
    if(/^what happened (?:right )?after (?:that|this|the selected) example$/.test(q))return 'what happened after that example';
    if(/^how (?:did you (?:select|choose|pick) (?:these|the) examples|were (?:these|the) examples (?:picked|chosen|selected))$/.test(q))return 'how were these examples selected';
    if(/^show (?:me )?(?:the )?(?:gaps in (?:the |these )?examples|example gaps)$/.test(q))return 'show example gaps';
    if(/^(?:find|show|list)(?: me)? (?:non[ -]?overlapping examples|examples (?:with no shared history|without overlap))$/.test(q))return 'show nonoverlapping examples';
    if(/^how much history do (?:these|both|the) examples share$/.test(q))return 'how much history do they share';
    if(/^(?:swap|reverse) (?:the )?(?:example order|order of (?:the |these )?examples)$/.test(q))return 'reverse the example comparison';
    const detail=/^(?:compare|contrast) (?:the )?(zones|candles|checks|outcomes) (?:of|for|in) (?:both|these|the) examples$/.exec(q);
    if(detail)return 'compare their '+detail[1];
    const why=/^(?:explain|walk me through) (?:the )?(approach|touch|return|body)(?: check)? difference between (?:the |these )?examples$/.exec(q);
    return why?'explain their '+why[1]+' difference':null;
  }
  // Keep analysis separate from trial edits. In particular, isolating one
  // field must not replace the other prices in the user's current scenario.
  function trialQuestion(words){
    const q=words.replace(/^(?:can|could|would) you (?:please )?/,'')
      .replace(/^(?:and |so )/,'')
      .replace(/\bopening price\b/g,'open').replace(/\bclosing price\b/g,'close')
      .replace(/\b(high|low|open|close) price\b/g,'$1');
    const scope=/,? (?:on|for) (?:the )?(supply|demand|both sides|supply and demand|demand and supply)$/.exec(q);
    const body=scope?q.slice(0,scope.index):q;
    const side=scope?' for '+(scope[1].includes(' ')?'both sides':scope[1]):'';
    const answer=command=>command+side+'?';
    const isolate=/^(?:what (?:if|would happen if|would change if)|would (?:it|that|the retest) (?:pass|count|qualify) if) (?:only (?:the )?(open|high|low|close) (?:had )?changed|(?:we|i) (?:had )?changed (?:only|just) (?:the )?(open|high|low|close)|(?:the )?(open|high|low|close) (?:alone|by itself) changed)$/.exec(body);
    if(isolate)return answer('what if only the '+(isolate[1]||isolate[2]||isolate[3])+' changed');
    const keep=/^(?:what (?:if|would happen if|would change if)|would (?:it|that|the retest) (?:pass|count|qualify) if) (?:(?:the )?(open|high|low|close) (?:had )?(?:remained unchanged|stayed (?:unchanged|the same|at its original value))|(?:we|i) (?:kept|left) (?:the )?(open|high|low|close) (?:unchanged|the same|as it was))$/.exec(body);
    if(keep)return answer('what if the '+(keep[1]||keep[2])+' stayed the same');
    const compare=/^(?:compare|contrast) (?:this|the current|my current) (?:candle trial|scenario|trial|hypothetical candle) (?:against|with|to|versus) (?:the |my )?(previous|prior|pinned) (?:one|scenario|candle trial|trial|candle)$/.exec(body);
    if(compare&&(/\b(?:trial|candle)\b/.test(body)||scope))return answer('compare this trial with the '+(compare[1]==='prior'?'previous':compare[1])+' trial');
    if(!scope&&/^compare (?:this|the current) (?:trial|scenario|hypothetical candle) (?:against|to|with) the (?:actual|real) candle$/.test(body))
      return answer('compare with the actual candle');
    const check=/^(?:explain|walk me through|talk me through) (?:the )?(approach|touch|return|body) check (?:in|for|on) (?:this|the) (?:scenario|trial|hypothetical candle)$/.exec(body);
    if(check&&side!==' for both sides')return answer('explain the '+check[1]+' check');
    if(/^(?:which|what) (?:of the |of my )?candle (?:changes|fields) (?:mattered|made (?:a|the) difference)$/.test(body))return answer('which candle fields mattered');
    if(/^(?:what (?:are|were)|show me) the (?:fewest|minimum) candle changes(?: needed)?$/.test(body))return answer('show minimum candle changes');
    if(/^which candle changes (?:work|worked) (?:alone|individually|by themselves)$/.test(body))return answer('which changes work alone');
    if(/^which candle changes (?:need each other|have to work together|depend on each other)$/.test(body))return answer('which changes need each other');
    if(/^(?:which candle combinations (?:are|were) invalid|show me (?:the )?invalid candle combinations)$/.test(body))return answer('show invalid combinations');
    if(/^show me (?:all |the )?candle combinations$/.test(body))return answer('show candle combinations');
    return null;
  }
  function spokenCandleTrial(text){
    if(text.length>350||/[\r\n]/.test(text)||!/\b(?:what if|what would|suppose|imagine|would|i meant|actually|sorry|candle|trial|scenario)\b/i.test(text))return null;
    const q=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/^please /,'').replace(/[.!?？]+$/,'').replace(/,? please$/,'')
      .replace(/^what if,? what if /,'what if ').replace(/\b(?:sup ply|suh ply)\b/g,'supply').replace(/\b(?:de mand|dee mand)\b/g,'demand')
      .replace(/^what would (?:change|happen) if /,'what if ');
    const analysis=trialQuestion(q);
    if(analysis)return analysis;
    const lead=/^(what if|suppose|imagine|would (?:it|that|the retest) (?:pass|count|qualify) if|sorry,? (?:i meant|make that)|actually,? i meant|i meant|actually|sorry),? (.+)$/.exec(q);
    if(!lead)return null;
    const fixOnly=/^(?:sorry|actually|i meant)/.test(lead[1]);
    const fields=new Map();
    let last,scope;
    const chunks=lead[2].split(repairCue);
    if(chunks.length>5)return null;
    for(const [index,chunk] of chunks.entries()){
      let line=chunk.replace(/ instead$/,'')
        .replace(/^(?:in|for) (?:this|the) (?:candle trial|hypothetical candle|scenario),? /,'')
        .replace(/ (?:for|on) (?:supply and demand|demand and supply)$/,' for both sides');
      const side=/(?:^|,? (?:for|on) )(?:the )?(demand|supply|both sides)(?: retest)?$/.exec(line);
      if(side){
        scope=side[1];
        line=line.slice(0,side.index);
        if(!line&&index)continue;
      }
      if(!line)return null;
      const items=line.replace(/\b(high|low|open|close), \1 /g,'$1 ').split(/(?:,? and |, )(?=(?:(?:the|its|it|a) )?(?:open(?:ed)?|high|low|close[d]?|closing|opening)\b)/);
      const names=new Set();
      for(const item of items){
        const part=item.replace(/^(?:the |that )?(?:last |latest )?(?:completed |closed )?(?:bar|candle|it) (?:had )?/,'')
          .replace(/^(?:the |its |a )?/,'').replace(/^(high|low|open|close),? \1 /,'$1 ');
        const m=/^(open(?:ing|ed)?|high|low|clos(?:ing|e|ed))(?: price)?(?: (?:had been|was|were|is|of|to|back to))?(?: at)? (.+)$/.exec(part);
        if(!m&&(!index||!last)){
          if(!fixOnly||chunks.length!==1||items.length!==1||scope||!/\b(?:point|dot|decimal)\b/.test(part))return null;
          const price=candlePrice(part);
          return price?'i meant '+price+'?':null;
        }
        const key=m?(m[1].startsWith('clos')?'close':m[1].startsWith('open')?'open':m[1]):last;
        // A new field after a repair cue could replace the earlier field or
        // extend it. Only patch an identified field, never guess between them.
        if(names.has(key)||index&&!fields.has(key))return null;
        const price=candlePrice(m?m[2].replace(/^(?:the |its )?(original|actual) (?:price|value)$/,'$1'):part,fields.get(key));
        if(!price)return null;
        names.add(key);fields.set(key,price);last=key;
      }
    }
    const out=(fixOnly?'i meant ':'what if ')+Array.from(fields,([k,v])=>k+' '+v).join(' and ')+(scope?' for '+scope:'')+'?';
    return fields.size&&out.length<=200?out:null;
  }
  // Resolve a self-correction inside its own drawing. If any other clause
  // is incomplete, leave the entire dictation for the clarification path.
  function correctedDrawingWindows(text){
    if(text.length>400||/[\r\n?？]/.test(text)||!correctionHeard(text))return null;
    const q=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/^(?:(?:can|could|would) you )?(?:please )?/,'')
      .replace(/[.!]$/,'').replace(/,? please$/,'')
      .replace(/\b(?:fee bo na chi|fib oh nachi|fee bonacci)\b/g,'fibonacci')
      .replace(/\b(?:tren d line|trend lyne|trendline)\b/g,'trend line')
      .replace(/\b(?:suh ply|sup ply)\b/g,'supply').replace(/\bdee? mand\b/g,'demand');
    const drawings=q.split(/,? (?:and )?then /);
    if(drawings.length>5)return null;
    function style(raw){
      const s=raw.replace(/^(?:draw|mark|plot|add) /,'').replace(/^(?:a |the )/,'');
      if(/^(?:range box|box|rectangle)$/.test(s))return 'draw a box around';
      if(/^(?:highs and lows|supply and demand|support and resistance|supply|demand)$/.test(s))
        return s==='highs and lows'?'mark the highs and lows of':'mark '+s+' over';
      if(/^(?:donchian channel)$/.test(s))return 'draw a donchian channel over';
      const fib=/^fib(?:onacci)?(?: (retracement|extensions?))?$/.exec(s);
      if(fib)return 'draw fibonacci '+(fib[1]?.startsWith('extension')?'extensions':'retracement')+' over';
      const trend=/^(?:trend line (?:through|along|on) (?:the )?(?:last two )?swing (highs|lows)|(?:swing )?(high|low) trend line)$/.exec(s);
      if(trend)return 'draw a trend line through the last two swing '+(trend[1]||trend[2]+'s')+' over';
      return null;
    }
    const out=[];
    let changed=false;
    for(const drawing of drawings){
      const [first,...edits]=drawing.split(repairCue);
      if(edits.length>3||!/^(draw|plot|mark|add) /.test(first))return null;
      let tool,n;
      for(const [i,part] of [first,...edits].entries()){
        const raw=part.replace(/ instead$/,'');
        const span=/^(?:(.+?) )?(?:around|over|of|using|for) (?:the )?(?:last )?(.+?) (?:candles|bars)$/.exec(raw);
        const label=span?.[1]||(!span&&raw);
        let next=label&&style(label);
        if(i&&tool?.startsWith('draw a trend line')&&/^(?:the )?(?:swing )?(?:highs|lows)$/.test(label))
          next=style('trend line through swing '+label.split(' ').at(-1));
        if(i&&tool?.startsWith('draw fibonacci')&&/^(?:the )?(?:extensions?|retracement)$/.test(label))
          next=style('fib '+label.replace(/^the /,''));
        if(!i&&(!next||!span)||span?.[1]&&!next)return null;
        if(next)tool=next;
        if(span||!next){
          const count=periodCount(span?span[2]:raw.replace(/^(?:the )?(?:last )?/,'').replace(/ (?:candles|bars)$/,''));
          if(!count||count>300)return null;
          n=count;
        }
      }
      if(!n||n<(tool==='draw a box around'||tool==='mark the highs and lows of'?5:10))return null;
      if(edits.length)changed=true;
      out.push(tool+(tool.startsWith('draw a trend line')||tool==='draw fibonacci extensions over'?' ':' the last ')+n+' candles');
    }
    return changed&&new Set(out).size===out.length?out.join(' then '):null;
  }
  // Closed, read-only requests. "Set up" and "trade" are normally protected
  // verbs, so only accept them inside a fully specified chart checklist.
  // Read the existing diagnostic or recorded timeframe comparison only.
  // A hypothetical recovery is not a request to refresh or change the chart.
  function evidenceInterval(raw){
    const value=raw.replace(/^the /,'').replace(/ (?:chart|time ?frame|interval)$/,'');
    if(/^(?:d1|d one|dee one|daily|day one|one day|1d)$/.test(value))return '1d';
    if(/^(?:w1|w one|double u one|weekly|one week|1w)$/.test(value))return '1w';
    if(value==='hourly')return '1h';
    const frame=scanInstrument(value);
    return /^(?:5m|15m|30m|1h|4h)$/.test(frame)?frame:null;
  }
  function spokenDataCheck(text){
    if(text.length>160||/[\r\n]/.test(text)||!/\b(?:set[ -]?up|opportunity|feed|feeds|data|scan|candles?|bars?|pairs?|reference|evidence|coverage|time ?frames?)\b/i.test(text))return null;
    const q=scanRead(text).replace(/[.!?？]+$/,'').replace(/^(?:hey )?saturn,? /,'')
      .replace(/^(?:please )?(?:(?:can|could|would) you )?(?:please )?/,'').replace(/,? please$/,'')
      .replace(/\b(?:trade |trading )?set[ -]?up\b/g,'setup').replace(/\btime frames?\b/g,m=>m.replace(' ',''))
      .replace(/\b(?:multi[ -]?timeframe|em tee eff|mtf) setup\b/g,'setup');
    if(GUARD.test(q.replace(/\bsetup\b/g,'')))return null;
    if(/^(?:(?:check|review|inspect|diagnose|audit) (?:my |the |this )?(?:setup|opportunity) (?:scan )?(?:data quality|data|history|candles|bars|readiness)|(?:do we have enough (?:closed )?(?:bars|candles)|is (?:this|the) (?:chart|data) ready) for (?:a |an |the )?(?:setup|opportunity) scan)$/.test(q))return 'check setup data';
    if(/^(?:what (?:went wrong with|stopped|blocked) (?:the |that |my )?(?:setup )?scan|why (?:did (?:the|that|my) (?:setup )?scan fail|was (?:the|that) (?:setup )?scan blocked))$/.test(q))return 'what blocked the scan';
    if(/^(?:how many (?:more )?(?:closed |complete )?(?:bars|candles) (?:are we (?:short|missing)|do we still need|are still missing)|how (?:many candles|many bars) short are we)$/.test(q))return 'how many more candles do we need';
    if(/^(?:show (?:me )?(?:the )?(?:gaps in (?:the |those )?(?:candles|bars|timestamps)|(?:bar|candle|scan) (?:time |timestamp )?gaps)|are there (?:any )?gaps (?:between|in) (?:the |those )?(?:bars|candles))$/.test(q))return 'show candle gaps';
    const issues=/^(?:(?:show|read|list)(?: me)? )?(?:the )?(?:(first|last|next|previous) (?:page of )?)?(?:(?:bad|invalid|broken|failed) (?:bars|candles)|(?:bar|candle) errors)$/.exec(q);
    if(issues)return issues[1]?issues[1]+' page of candle errors':'show candle errors';
    if(/^(?:what (?:has )?changed (?:in|with) (?:the |my )?(?:setup )?scan data|is (?:the |my )?(?:setup |scan )?data ready (?:yet|now)|recheck (?:the |my )?setup data)$/.test(q))return 'what changed in the scan data';
    if(/^why (?:do (?:we|you) (?:need|use)|are you using) (?:50|fifty) (?:closed )?(?:candles|bars)$/.test(q))return 'why do you need 50 candles';
    if(/^which (?:bar|candle) (?:are you (?:leaving out|excluding)|did you (?:exclude|leave out))$/.test(q))return 'which candle is excluded';
    if(/^(?:which setup pairs (?:can (?:i|we) (?:still )?(?:compare|use)|are (?:still )?(?:available|blocked|usable))|(?:show|compare|review)(?: me)? (?:the )?(?:setup pairs|setup coverage))$/.test(q))return 'compare setup coverage';
    if(/^(?:which (?:feed|timeframe) (?:should (?:i|we) (?:fix|restore|recover) first|is blocking (?:the )?most pairs)|show me (?:the )?feed priorities)$/.test(q))return 'show feed priorities';
    if(/^(?:where (?:does|did) (?:this|that|the) reference (?:price|close) come from|what (?:is|was) (?:the )?source of (?:that|the) reference price)$/.test(q))return 'show reference evidence';
    const follow=/^(?:show|read|explain|walk me through)(?: me)? (?:the )?(first|last|next|previous|same) (?:setup )?pair(?: evidence)?$/.exec(q);
    if(follow)return 'show '+follow[1]+' setup pair';
    const repair=/^what (?:would (?:restoring|fixing|recovering) (?:the )?(.+?) feed (?:change|unlock)|if (?:the )?(.+?) feed (?:came back|recovered|was available))$/.exec(q);
    if(repair){
      const frame=evidenceInterval(repair[1]||repair[2]);
      return frame?'what would restoring '+frame+' unlock':null;
    }
    const scope=/^(?:show|read|review|explain|compare|walk me through)(?: me)? (?:the )?setup (evidence|coverage|checks|criteria|check ?list) (?:on|for|across|between) (.+)$/.exec(q);
    if(!scope)return null;
    const [initial,...corrections]=scope[2].split(repairCue);
    const frames=initial.split(/ (?:and|with|versus|vs) /).map(evidenceInterval);
    if(frames.length>2||frames.some(f=>!f)||corrections.length>1)return null;
    if(corrections.length){
      const correction=/^(?:(?:the )?(first|second)(?: one| timeframe)? (?:is |should be )?)?(?:on |for )?(.+?)(?: instead)?$/.exec(corrections[0]);
      if(!correction||frames.length===2&&!correction[1])return null;
      const i=correction[1]==='second'?1:0,frame=evidenceInterval(correction[2]);
      if(!frame||!frames[i])return null;
      frames[i]=frame;
    }
    const checks=/^(?:checks|criteria|check ?list)$/.test(scope[1]);
    if(frames.length===2)return !checks&&frames[0]!==frames[1]?'compare setup evidence for '+frames.join(' and '):null;
    if(q.startsWith('compare '))return null;
    return 'show setup '+(checks?'checklist':'evidence')+' on '+frames[0];
  }
  // Only generate questions understood by saturn-strategy's recorded-check
  // reader. A correction can change one rule number or one evidence scope.
  // Never forward a transcript fragment, document title or source text.
  function spokenStrategyEvidence(text){
    if(text.length>200||/[\r\n]/.test(text)||
      !/\b(?:strategy|strat ?egy|rules?|roles?|rolls?|evidence|warm[ -]?up)\b/i.test(text)||guardedRead(text))return null;
    const q=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/[.!?？]+$/,'')
      .replace(/^(?:(?:can|could|would) you )?(?:please )?/,'').replace(/,? please$/,'')
      .replace(/\bstrat egy\b/g,'strategy').replace(/\bstrategy (?:role|roll)(s?)\b/g,'strategy rule$1')
      .replace(/\bevidence (?:bounce|boundaries|bound)\b/g,'evidence bounds')
      .replace(/\bwarm[ -]up\b/g,'warmup');
    const parts=q.split(repairCue);
    if(parts.length>2||parts.some(x=>!x))return null;
    const [base,repair]=parts;
    const ruleNumber=s=>{
      const x=s.replace(/^(?:the )?(?:strategy )?rule (?:number )?/,'').replace(/^number /,'').replace(/ instead$/,'');
      const n=stepNumber(x)||periodCount(x);
      return n&&n<=999?n:null;
    };
    const single=/^(?:explain|read back|walk me through|talk me through|what about|why did) (.+?)(?: (?:fail|pass|stay unknown))?$/.exec(base);
    const source=/^(?:(?:read|show|give|find)(?: me)? (?:the )?(?:original )?(?:source|evidence|passage|quote|wording) (?:behind|for|of)|where did|what(?:'s| is) the source (?:of|for)) (.+?)(?: come from)?$/.exec(base);
    const distance=/^(?:how (?:close|far off|far away) (?:is|was)|what(?:'s| is| was) (?:the )?(?:gap|margin|distance) (?:to|for)) (.+)$/.exec(base);
    const progress=/^(?:did|has) (.+?) (?:get|got|gotten|move|moved) (closer|further away|farther away)(?: since (?:the )?(?:last|previous) check)?$/.exec(base);
    const ref=single||source||distance||progress;
    const id=ref&&/^(?:(?:the |my )?(?:strategy )?rule (?:number |#)?([a-z0-9 -]+)|(?:the |my )?([a-z0-9-]+) (?:strategy )?rule)$/.exec(ref[1]);
    if(id){
      const first=ruleNumber(id[1]||id[2]),n=repair?ruleNumber(repair):first;
      if(first&&n)return progress?'did rule '+n+' get '+progress[2]:distance?'how close is rule '+n:
        source?'show source for rule '+n:'explain rule '+n;
    }
    const scopes=/^(?:the |my )?(long entries|short entries|long|short|entries|exits|entry rules|exit rules|long entry rules|short entry rules)$/;
    const scope=s=>{
      const hit=scopes.exec(s);
      return hit&&hit[1].replace(/entry rules$/,'entries').replace(/exit rules$/,'exits');
    };
    const m=/^(.*) (?:for|on|among) (.+)$/.exec(base);
    const filter=m&&scope(m[2]),replacement=repair&&scope(repair.replace(/^(?:for |on )/,'').replace(/ instead$/,''));
    if(m&&!filter||repair&&(!filter||!replacement))return null;
    const body=m?m[1]:base,end=filter?' for '+(replacement||filter):'';
    if(/^(?:compare|contrast) (?:my |the )?(?:strategy |rule )?evidence bounds$/.test(body))return 'compare strategy evidence bounds'+end;
    if(/^(?:show|read|explain|walk me through)(?: me)? (?:my |the )?(?:strategy |rule )?evidence bounds$/.test(body))return 'show strategy evidence bounds'+end;
    const change=/^(?:which (?:of my )?(?:strategy )?rules|show (?:me )?(?:the |my )?(?:strategy )?rules (?:that|which)) (?:have |had )?(gained data|lost data|stayed blocked|remained blocked|changed evidence status|gained evidence|lost evidence)$/.exec(body);
    if(change)return 'which rules '+change[1].replace('remained','stayed').replace(/ evidence$/,' data')+end;
    if(/^how many (?:of my )?(?:strategy )?rules (?:might still pass|could still pass|are still possible)$/.test(body))return 'how many strategy rules could still pass'+end;
    if(/^which (?:strategy )?rules (?:are already blocked|would still be blocked|are blocked anyway)$/.test(body))return 'which rules are blocked anyway'+end;
    if(/^which (?:strategy )?rules (?:need more data|still need more data|could extra data settle)$/.test(body))return 'which rules could more data settle'+end;
    if(filter)return null;
    if(/^(?:show|read|explain|list)(?: me)? (?:my |the )?(?:strategy |rule )?(?:missing evidence|evidence gaps)$/.test(body))return 'show evidence gaps';
    if(/^(?:show|read|explain|list)(?: me)? (?:my |the )?(?:strategy )?warmup (?:gaps|shortfall|requirements)$/.test(body))return 'show warmup gaps';
    if(/^(?:show|read|list|explain)(?: me)? (?:your |the )?strategy assumptions$/.test(body))return 'show strategy assumptions';
    if(/^(?:which (?:strategy )?rules (?:still )?need manual review|what (?:did you skip|needs manual review) in (?:my |the )?strategy)$/.test(body))return 'what still needs manual review';
    return null;
  }
  function spokenEvidence(text){
    if(text.length>200||/[\r\n]/.test(text)||!/\b(?:chart|checklist|check list|topic|history|rules|evidence|candles?|bars?)\b/i.test(text))return null;
    const q=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/[.!?？]+$/,'')
      .replace(/^(?:(?:can|could|would) you )?(?:please )?/,'').replace(/,? please$/,'')
      .replace(/\bcheck list\b/g,'checklist').replace(/\bset up checklist\b/g,'setup checklist');
    const check=/^(?:(?:show|review|read|walk me through|go through)(?: me)? (?:my |the )?)?(setup|risk|chart|entry|exit|trade plan) (checklist|coverage|gaps) (?:for|on) (?:this|my|the active|the current) chart$/.exec(q);
    if(check)return check[1]+' '+check[2]+' for this chart';
    if(guardedRead(text))return null;
    const topic=/^(?:read|show|check|open)(?: me)? (?:the )?(?:(?:chart |checklist )?topic (?:number )?(\w+)|(\w+) (?:chart |checklist )?topic) (here|elsewhere|on this chart|outside this chart|in other passages)$/.exec(q);
    if(topic){
      const n=stepNumber(topic[1]||topic[2]);
      return n&&n<=6?'show topic '+n+(/^(?:here|on this chart)$/.test(topic[3])?' here':' elsewhere'):null;
    }
    if(/^(?:which|what) (?:chart |checklist )?topics (?:are missing|did we miss) (?:here|on this chart)$/.test(q))return 'which topics are missing';
    if(/^(?:which|what) (?:chart |checklist )?topics (?:come from|have) (?:just |only )?(?:one|a single) source$/.test(q))return 'which topics have only one source';
    const citation=/^(?:which (?:sources|notes|passages) (?:mention|cite|discuss)|show (?:me )?(?:the )?(?:evidence|sources) for) (.+?) (?:for|on) (?:this|my|the active) chart$/.exec(q);
    if(citation){
      const parts=citation[1].split(' ');
      for(let i=1;i<parts.length;i++){
        const a=parts.slice(0,i).join(' '),b=parts.slice(i).join(' ');
        const first=previewStudy(a),kind=first||previewStudy(b),n=periodCount(first?b:a);
        if(kind&&kind!=='RSI'&&n>=2&&n<=500)return 'which sources mention '+kind.toLowerCase()+' '+n+' on this chart';
      }
      return null;
    }
    const scope='(?: for (?:my |the )?(long entries|short entries|entries|exits|long|short))?';
    const bounds=new RegExp('^(which rules still need more data|which rules are already blocked|how many rules might still pass|compare (?:my |the )?strategy evidence)'+scope+'$').exec(q);
    if(bounds)return (bounds[1].startsWith('compare')?'compare strategy evidence bounds':
      bounds[1].includes('blocked')?'which rules are blocked anyway':bounds[1].includes('need')?'which rules could more data settle':'how many strategy rules could still pass')+(bounds[2]?' for '+bounds[2]:'');
    const plan=new RegExp('^(?:show (?:me )?(?:the |my )?(?:strategy )?history plan|which (?:strategy )?history should (?:i|we) (?:check|load) first)'+scope+' with (?:up to |only )?(.+?) (?:more |extra )?(?:closed )?(?:bars?|candles?)$').exec(q);
    const change=/^what if (?:we|i) (?:only )?have (.+?) (?:more |extra )?(?:closed )?(?:bars?|candles?)(?: instead)?$/.exec(q);
    if(!plan&&!change)return null;
    const raw=plan?plan[2]:change[1],n=/^(?:zero|0)$/.test(raw)?0:periodCount(raw);
    if(!Number.isInteger(n)||n<0||n>9999)return null;
    return (plan?'show strategy history plan'+(plan[1]?' for '+plan[1]:'')+' with ':'what if we have ')+n+' extra closed candles';
  }
  // Keep a spoken correction attached to the point it follows. Only emit
  // complete destinations and let the chart enforce ordering and freshness.
  function spokenTrendPoints(text){
    if(text.length>380||/[\r\n?？]/.test(text)||!/\b(?:points?|anchors?|endpoints?)\b/i.test(text))return null;
    let q=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/^please /,'').replace(/[.!]$/,'').replace(/,? please$/,'')
      .replace(/\b(?:tren d line|trend lyne|trendline)\b/g,'trend line');
    if(!/\btrend line\b/.test(q)&&!/\bpoints?\b/.test(q))return null;
    q=q.replace(/^(?:on|for) (?:the |this |my )?trend line,? /,'').replace(/ (?:on|of) (?:the |this |my )?trend line$/,'')
      .replace(/\btrend line (anchors?|points?|endpoints?)\b/g,'$1');
    const ids={one:1,two:2,three:3,four:4,five:5,first:1,second:2,third:3,fourth:4,fifth:5,start:1,end:'last',last:'last',middle:'middle'};
    const id=s=>Object.hasOwn(ids,s)?ids[s]:/^[1-5]$/.test(s)?Number(s):null;
    const span=/^(?:move|shift|slide) (?:the )?(?:points|anchors) (\w+) (?:through|to) (\w+) (?:by )?(.+?) (?:candles?|bars?) (earlier|later|backwards?|forwards?)$/.exec(q);
    if(span){
      const a=id(span[1]),b=id(span[2]),n=periodCount(span[3]);
      if(!a||!b||a===b||!n||n>300)return null;
      return 'shift points '+a+' through '+b+' by '+n+' bars '+(/^(?:earlier|back)/.test(span[4])?'earlier':'later');
    }
    if(!/^(?:move|change|put|shift) /.test(q))return null;
    const clauses=q.split(/,? (?:and|then) (?=(?:(?:move|change|put|shift) )?(?:the )?(?:point |anchor |(?:\w+) (?:point|anchor|endpoint)\b))/);
    if(clauses.length>5)return null;
    const edits=[],seen=new Set();
    for(const clause of clauses){
      const parts=clause.split(repairCue);
      if(parts.length>4)return null;
      const target=/^(?:(?:move|change|put|shift) )?(?:the )?(?:(?:point|anchor) (?:number )?(\w+)|(\w+) (?:point|anchor|endpoint)) (?:(to|onto|at) )?(.+)$/.exec(parts[0]);
      if(!target)return null;
      let who=id(target[1]||target[2]),field,ago;
      if(!who)return null;
      parts[0]=target[4];
      for(const [i,s] of parts.entries()){
        const item=s.replace(/^the /,'').replace(/\bopening price\b/g,'open').replace(/\bclosing price\b/g,'close');
        if(/\bback\b/.test(item)&&!target[3])return null;
        const point=i&&/^(?:(?:anchor|point) (?:number )?(\w+)|(\w+) (?:anchor|point|endpoint))$/.exec(item);
        if(point){who=id(point[1]||point[2]);if(!who)return null;continue;}
        if(i&&/^(?:open|high|low|close)$/.test(item)){field=item;continue;}
        const at=/^(?:(open|high|low|close) (?:of |on |from |at )?(?:the )?)?(.+?) (?:bars?|candles?) (?:ago|back)(?: (?:at|using) (?:the )?(open|high|low|close))?$/.exec(item);
        const recent=/^(open|high|low|close) (?:of|on) (?:the )?(?:last|latest|most recent) (?:closed|completed) (?:bar|candle)$/.exec(item);
        if(at&&at[1]&&at[3])return null;
        const n=recent?1:at?periodCount(at[2]):i?periodCount(item):null;
        if(!n||n>300)return null;
        ago=n;field=recent?.[1]||at?.[1]||at?.[3]||field;
      }
      if(!field||!ago||seen.has(who))return null;
      seen.add(who);
      edits.push('point '+who+' to '+field+' '+ago+(ago===1?' bar ago':' bars ago'));
    }
    return 'move '+edits.join(' and ');
  }
  // Resolve only whole utterances. The drawing review owns the pending
  // window, tie list and approval, including whether a choice still exists.
  function spokenExtremes(text){
    if(text.length>280||/[\r\n]/.test(text)||!/\b(?:ties?|tied|tide|snap|edge|side|anchor|endpoint|start|end)\b/i.test(text))return null;
    const question=/[?？]\s*$/.test(text);
    let q=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/[.!?？]$/,'').replace(/,? please$/,'').replace(/^please /,'');
    const trial=question||/^(?:(?:can|could|would) (?:you|we)|preview|try|what if (?:i|we|you)|what about) /.test(q);
    q=q.replace(/^(?:(?:can|could|would) (?:you|we)|preview|try|what if (?:i|we|you)|what about) (?:please )?/,'')
      .replace(/\btide (?=(?:candles?|bars?|matches?)\b)/g,'tied ');
    if(/^(?:which (?:bars|candles) (?:are |were )?tied|(?:list|read|show)(?: me)? (?:the |all the )?(?:ties|tied (?:candles|bars|matches)))$/.test(q))return 'show tied candles';
    const page=/^(?:(?:show|read)(?: me)? |go to )?(?:the )?(first|last|next|previous) (?:page of |group of )?tied (?:candles|matches|bars)$/.exec(q);
    if(page)return 'show '+page[1]+' tied candles';
    const reply=q.replace(/^(?:go with|pick|choose|use|take) /,'').replace(/^the /,'').replace(/ instead$/,'');
    const tie=/^(?:(\w+) tied (?:candle|bar|match)|tied (?:candle|bar|match) (?:number )?(.+))$/.exec(reply);
    if(tie){
      const token=tie[1]||tie[2], lead=trial?'preview ':'use ';
      if(/^(?:earliest|oldest|latest|newest|last)$/.test(token))return lead+token+' candle';
      const n=stepNumber(token)||periodCount(token);
      return n&&n<=300?lead+'tied candle '+n:null;
    }
    q=q.replace(/^(?:on|for) (?:this |my |the )?(?:box|trend ?line|window),? /,'');
    if(!/^(?:snap|move|shift|align) /.test(q))return null;
    const parts=q.split(/,? (?:and then|and|then) /);
    if(parts.length>2)return null;
    const out=[];
    for(const part of parts){
      const m=/^(?:(?:snap|move|shift|align) )?(?:the |my )?(left (?:edge|side)|right (?:edge|side)|start|end|(?:first|second|last) (?:anchor|endpoint)|anchor (?:one|two)) (?:to|onto|with) (?:the )?(?:(first|last|earliest|latest|oldest|newest|most recent) )?(?:(?:bar|candle) with (?:the )?)?(.+?)(?: (?:in|within) (?:the |this |my )?(?:box|range|window))?$/.exec(part);
      if(!m)return null;
      const target=m[1].replace('side','edge').replace('endpoint','anchor').replace('anchor one','first anchor').replace('anchor two','second anchor').replace('last anchor','second anchor');
      const order=(m[2]||'').replace('oldest','earliest').replace(/newest|most recent/,'latest');
      const metric=m[3].replace(/^(highest|lowest) closing price$/,'$1 close')
        .replace(/^(widest|narrowest) bar$/,'$1 candle')
        .replace(/^biggest (bullish|bearish) body$/,'largest $1 body')
        .replace(/^longest (upper|lower|top|bottom) (?:wick|week|shadow)$/,'longest $1 wick')
        .replace('top wick','upper wick').replace('bottom wick','lower wick');
      if(!/^(?:highest high|lowest low|(?:highest|lowest) close|(?:widest|narrowest) candle|largest (?:bullish|bearish) body|longest (?:upper|lower) wick)$/.test(metric))return null;
      out.push(target+' to '+(order?order+' ':'')+metric);
    }
    return (trial?'preview ':'')+'snap '+out.join(' and ');
  }
  // Only canonicalize a complete read-only comparison. The reader, strategy
  // and timeframe handlers retain ownership of the current notes and chart.
  // Do not turn a decision into a trial or a trial into a decision. Keep the
  // relative position ("second rule") distinct from the document ID ("rule 2").
  function spokenConflictPreview(text){
    if(text.length>200||/[\r\n]/.test(text)||
      !/\b(?:conflicts?|con flicts?|clash(?:es)?|preview|simulat(?:e|ed|ion)|hypothetically|what if|what would|what happens if|which rules would)\b/i.test(text))return null;
    const q=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/[.!?？]+$/,'')
      .replace(/^(?:(?:can|could|would) you )?(?:please )?/,'').replace(/,? please$/,'')
      .replace(/\bcon flict(s?)\b/g,'conflict$1').replace(/\b(?:strategy|rule) clash(es)?\b/g,(_,s)=>s?'conflicts':'conflict')
      .replace(/\b(?:strategy (?:role|roll)|(?:roll|role) number)\b/g,'rule');
    const parts=q.split(repairCue);
    if(parts.length>2||parts.some(x=>!x))return null;
    const [body,repair]=parts;
    const number=(word,max)=>{
      const n=stepNumber(word)||periodCount(word);
      return n&&n<=max?n:null;
    };
    const pair=/^(?:compare|preview|explore|show|read|walk me through)(?: me)? (?:the )?(?:two |both |possible )?(?:choices|outcomes|sides|options|alternatives) (?:for|of|in) (?:the )?(?:strategy |rule )?conflict (?:number |#)?([a-z0-9 -]+)$/.exec(body);
    const jump=/^(?:preview|go to|jump to|open) (?:the )?(?:strategy |rule )?conflict (?:number |#)?([a-z0-9 -]+?)(?: in (?:the )?preview)?$/.exec(body);
    if(pair||jump){
      const original=number((pair||jump)[1],9999);
      const n=repair?number(repair.replace(/^(?:conflict )?(?:number )?/,'').replace(/ instead$/,''),9999):original;
      return original&&n?(pair?'compare choices for conflict ':'preview conflict ')+n:null;
    }
    const trial=/^(?:(?:preview|simulate) (?:keeping|choosing|picking)|(?:what (?:if|would happen if|happens if) (?:we|i)|hypothetically,? (?:if )?(?:we|i)) (?:keep|kept|choose|chose|pick|picked)) (.+?)(?: in (?:the |this )?(?:conflict )?preview)?$/.exec(body);
    if(trial){
      const target=s=>{
        const words=s.replace(/^the /,'').replace(/ instead$/,'');
        const relative=/^(first|second|other) (?:choice|rule|one|option)$/.exec(words);
        if(relative)return relative[1]+' choice';
        const id=/^(?:strategy )?rule (?:number |#)?([a-z0-9 -]+)$/.exec(words);
        const n=id&&number(id[1],999);
        return n?'rule '+n:null;
      };
      const original=target(trial[1]);
      if(!original)return null;
      let choice=repair?target(repair):original;
      if(repair&&!choice&&original.startsWith('rule ')){
        const n=number(repair.replace(/^number /,'').replace(/ instead$/,''),999);
        if(n)choice='rule '+n;
      }
      // The omission explorer also owns “what if I keep rule N”. Preserve
      // that dispatch when no conflict preview was explicitly requested.
      if(choice?.startsWith('rule ')&&/^what if (?:i|we) keep /.test(body)&&!body.endsWith('preview'))
        return 'what if i keep '+choice;
      return choice?'simulate keeping '+choice:null;
    }
    if(repair)return null;
    const nav=/^(?:show|read|go to|preview)(?: me)? (?:the )?(next|previous|prior) (?:page of )?(linked|related|remaining) (conflicts?)$/.exec(q);
    if(nav){
      const direction=nav[1]==='prior'?'previous':nav[1];
      if(nav[3]==='conflict')return nav[2]==='remaining'?null:'preview '+direction+' linked conflict';
      return direction+(nav[2]==='remaining'?' remaining':' linked')+' conflicts';
    }
    if(/^(?:show|read|list)(?: me)? (?:the |my )?(?:remaining|unresolved) conflicts in (?:the |this )?(?:conflict )?preview$/.test(q))return 'show remaining conflicts';
    if(/^(?:show|read|list)(?: me)? (?:the )?(?:linked|related) conflicts in (?:the |this )?(?:conflict )?preview$/.test(q))return 'show linked conflicts';
    if(/^(?:show|list|read|recap)(?: me)? (?:the |my )?simulated (?:decisions|choices|changes)$/.test(q))return 'show my simulated choices';
    if(/^(?:compare|review|show)(?: me)? both (?:outcomes|options|choices) in (?:the |this )?conflict preview$/.test(q))return 'compare both choices';
    if(/^which rules would (?:remain|stay active|still apply|be kept)(?: in (?:the |this )?(?:conflict )?preview)?$/.test(q))return 'which rules would stay';
    if(/^which rules would (?:be left out|drop out|be excluded)(?: in (?:the |this )?(?:conflict )?preview)?$/.test(q))return 'which rules would be excluded';
    return null;
  }
  function spokenConflict(text){
    if(text.length>230||/[\r\n]/.test(text)||!/\b(?:thresholds?|thresh|bounds?|limits?|passage|conflicts?|contradiction|clash|close|closes|closing|timing|rules?|entries|exits)\b/i.test(text))return null;
    const q=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/[.!?？]+$/,'').replace(/,? please$/,'')
      .replace(/^(?:(?:can|could|would) you )?(?:please )?/,'')
      .replace(/\bthresh holds?\b/g,s=>s.endsWith('s')?'thresholds':'threshold');
    const list=/^(?:compare|check|review|show|find|read)(?: me)? (?:the |my )?(?:(all|conflicting|incompatible|overlapping|one[ -]sided) )?(?:chart |note )?(thresholds|limits)(?: (?:in|from) (?:my |the )?(?:notes|library))?(?: (?:for|on) (?:my|this|the current|the active) chart)?$/.exec(q);
    if(list&&(list[2]==='thresholds'||/\b(?:notes|library)\b/.test(q)))return 'show '+(list[1]?list[1].replace(' ','-')+' ':'')+'chart thresholds';
    if(/^(?:which|what) (?:chart )?(?:thresholds|limits) (?:in my notes )?(?:clash|conflict|contradict each other)(?: (?:on this chart|in my notes))?$/.test(q))return 'show conflicting chart thresholds';
    const open=/^(?:(?:explain|read|show|open|go to|walk me through)(?: me)? )?(?:the )?(?:threshold (?:number )?([\w -]+)|([\w-]+) threshold)$/.exec(q);
    if(open){
      if(/^(?:last|next|previous)$/.test(open[2]))return open[2]+' threshold';
      const id=open[1]||open[2],n=stepNumber(id)||periodCount(id);
      return n&&n<=999?'explain threshold '+n:null;
    }
    const side=/^(?:where (?:does|did) (?:the |that |this )?(lower|upper) (?:bound|limit) (?:come from|originate)|(?:show|read)(?: me)? (?:the )?(?:sources?|passages?|evidence) for (?:the |that |this )?(lower|upper) (?:bound|limit))$/.exec(q);
    if(side)return 'show '+(side[1]||side[2])+' bound sources';
    if(/^(?:which (?:passages|notes) (?:caused|cause|create) (?:this|that|the) (?:conflict|clash|contradiction)|(?:explain|isolate|break down) (?:this|that|the) (?:threshold conflict|threshold clash))$/.test(q))return 'isolate this conflict';
    const omit=/^(?:what if (?:i|we) (?:left out|leave out|skip|exclude)|what happens if (?:i|we) (?:skip|exclude|leave out)|what about without) (?:the )?(?:passage (?:number )?(\w+)|(\w+) passage)(?: (?:for now|from (?:the )?comparison))?$/.exec(q);
    if(omit){
      const n=stepNumber(omit[1]||omit[2]);
      return n&&n<=5?'what if we skip passage '+n:null;
    }
    const joint=/^(?:check(?: for)?|show|find|look for|explain)(?: me)? (?:the |any )?(?:combined |joint |strategy )?(?:rule )?conflicts (?:in|for|across|between) (?:my |the )?(long|short) (entry rules|exit rules|entries|exits)(?:,? (?:without|leaving out|excluding) (?:the )?(?:rule (?:number )?([\w -]+)|([\w-]+) rule))?$/.exec(q);
    if(joint){
      const id=joint[3]||joint[4],n=id&&(stepNumber(id)||periodCount(id));
      if(id&&(!n||n>999))return null;
      return 'check joint compatibility for '+joint[1]+(joint[2].startsWith('ex')?' exits':' entries')+(n?' without rule '+n:'');
    }
    const rules=/^(?:can|could|do) (?:all )?rules (.+?) (?:all )?(?:work|hold|pass|be true) (?:at once|together|at the same time|simultaneously)$/.exec(q);
    if(rules){
      const ids=rules[1].split(/, (?:and )?| and /).map(s=>s.replace(/^(?:rule )?(?:number )?/,'')).map(s=>stepNumber(s)||periodCount(s));
      return ids.length>=3&&ids.every(n=>n&&n<=999)&&new Set(ids).size===ids.length?'can rules '+ids.join(' and ')+' hold together':null;
    }
    if(/^(?:is|was|could) (?:this |that |the )?(?:split|conflict|disagreement|clash) (?:be )?(?:just )?(?:a )?(?:timing (?:issue|difference|problem)|due to timing)$/.test(q))return 'was the split due to timing';
    const time=q.replace(/\b(?:synchronised|synchronized|shared|common|same) (?:candle |bar )?(?:closing time|close)\b/g,'shared close');
    const move=/^(?:(?:show|check|read|go to|take me to)(?: me)? )?(?:the )?(previous|prior|next|earlier|later|oldest|newest|first|last|earliest|latest|same) shared close$/.exec(time);
    if(move)return (({prior:'previous',oldest:'earliest',newest:'latest'})[move[1]]||move[1])+' shared close';
    const match=/^(?:(?:compare|align|check) (.+?)|did (.+?) agree) (?:at|on|using|as of) (?:their |the )?(?:latest |last )?shared close$/.exec(time);
    if(!match)return null;
    const source=match[1]||match[2];
    if(/^(?:the )?(?:all )?time ?frames$/.test(source))return 'compare all timeframes at the shared close';
    if(/^(?:this|that|the) (?:same )?pair$/.test(source))return 'compare that pair at the shared close';
    const codes=source.split(/ (?:with|and|versus|vs) /).map(s=>s.replace(/^the /,'').replace(/ (?:chart|time ?frame)$/,'')
      .replace(/^(one|four|five|fifteen|thirty|\d+)[ -](hour|minute|day|week)s?$/,(_,n,u)=>u[0]+' '+n));
    if(codes.length!==2||!codes.every(s=>/^(?:weekly|daily|(?:aitch|em|[hmdw]) ?(?:one|four|five|fifteen|thirty|1|4|5|15|30))$/.test(s)))return null;
    // Reuse the chart comparison's explicit vocabulary and duplicate checks.
    const comparison=spokenComparison('compare '+codes.map(s=>s.replace(/^weekly$/,'w 1').replace(/^daily$/,'d 1').replace(/^([hmdw])(\d+)$/,'$1 $2')).join(' and '));
    return comparison?.startsWith('analyse ')?'compare '+comparison.slice(8)+' at the shared close':null;
  }
  // Keep the complete utterance in scope. The Library owns the active
  // citations, candle history and match cursor, not the voice recognizer.
  function spokenCandleReview(text){
    if(text.length>220||/[\r\n]/.test(text)||!/\b(?:thresholds?|thresh|conditions|checks|rules|candles?|bars?|matches|match|matched|streak|run|criteria|limits|lined up|aligned|miss)\b/i.test(text))return null;
    const q=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/[.!?？]+$/,'')
      .replace(/^(?:(?:can|could|would|will) you )?(?:please )?/,'').replace(/,? please$/,'')
      .replace(/\bthresh holds\b/g,'thresholds').replace(/\b(?:close|clothes|clothed) (candles?|bars?)\b/g,'closed $1')
      .replace(/\b(?:last|latest) (?:clothes|cloze)$/,'latest close')
      .replace(/\b(?:conditions|criteria|limits|rules|checks|thresholds) (?:from|in) (?:my|the) (?:notes|library)\b/g,'note conditions');
    if(/^(?:check|compare|review|test) (?:my |the |these |those )?(?:note |chart |library )?(?:thresholds|checks|rules|conditions|limits|criteria) (?:against|on|at|with|for) (?:the )?(?:most recent|last|latest) (?:close|(?:closed|completed|finished) (?:candle|bar))$/.test(q)||
       /^(?:tell me )?which (?:of )?(?:my |the |these |those )?(?:note |library )?(?:checks|conditions|thresholds|rules|criteria) (?:matched|passed|held|were met) (?:at|on|for) (?:the )?(?:last|latest|most recent) (?:close|(?:closed|completed) (?:bar|candle))$/.test(q))
      return 'check thresholds against the latest close';
    const range=/ (?:in|over|during|across) the (?:past|last|most recent) ([a-z0-9 -]+?) (?:completed |closed )?(?:candles|bars)$/.exec(q);
    const joint=(range?q.slice(0,range.index):q).replace(/^(?:tell me |show me )/,'')
      .replace(/\ball (?:of )?(?:(?:my|the|these|those) )?(?:(?:library|note) )?(?:conditions|rules|criteria|checks|thresholds)\b/,'all conditions')
      .replace(/\b(?:together|at once|at the same time|on the same candle)$/,'').trim()
      .replace(/^the (first|last|latest|earliest|most recent) (full match|(?:candle|bar) (?:when|where) all conditions .+)$/,'show the $1 $2')
      .replace(/^the longest /,'show the longest ');
    const when=/^when (?:(?:did all conditions (first|last) (?:match|pass|hold|align|line up))|(?:were all conditions (first|last) (?:met|satisfied|true|aligned))|(?:(?:was|did we have) the (first|last|most recent|earliest) (?:time all conditions (?:matched|passed|held|lined up|were met)|full match)))$/.exec(joint);
    const find=/^(?:find|show|take me to|go to) (?:the )?(first|last|most recent|earliest|latest) (?:full match|(?:bar|candle) (?:when|where) all conditions (?:matched|passed|were met))$/.exec(joint);
    if(when||find){
      const position=find?.[1]||when[1]||when[2]||when[3];
      const n=range&&periodCount(range[1]);
      if(range&&(!n||n>600))return null;
      return 'when did all conditions '+(/^(first|earliest)$/.test(position)?'first':'last')+' match'+(range?' in the last '+n+' candles':'');
    }
    if(!range&&/^(?:what(?:'s|’s| has)? changed|what is different|which (?:checks|rules|conditions|thresholds) (?:changed|stopped matching)) since (?:that|this|the last) (?:full )?match$/.test(joint))
      return 'what changed since that match';
    const move=/^(?:(?:show|check|read|open|go to|take me to)(?: me)? )?(?:the )?(previous|prior|earlier|next|later) ((?:full )?match|(?:(?:closed|completed) )?(?:candle|bar))$/.exec(q);
    if(move)return (/^(next|later)$/.test(move[1])?'next':'previous')+(move[2].endsWith('match')?' match':' candle');
    if(!range&&/^(?:show|find|what was|what is|how long was) (?:the )?longest (?:(?:matching|full match) (?:streak|run)|(?:run|streak) (?:of (?:full )?matches|(?:when|where) all conditions (?:matched|held|were met)))$/.test(joint))
      return 'show the longest matching run';
    if(/^(?:(?:show|find|what was|what is)(?: me)? (?:the )?(?:nearest|closest) miss|which (?:candle|bar) came closest to (?:a full match|matching all (?:my )?conditions))$/.test(q))return 'show the closest miss';
    const span=/^(?:check|review|inspect|scan)(?: (?:my |the )?(?:note )?(?:conditions|thresholds|rules|checks) (?:against|over|for|across))? (?:the )?(?:last|latest|past|most recent) ([a-z0-9 -]+?) (?:completed |closed )?(?:candles|bars)$/.exec(q);
    if(span){
      const n=periodCount(span[1]);
      return n&&n<=600?'check the last '+n+' candles':null;
    }
    const category=/^(?:(?:show|read|list)(?: me)? (?:only )?(?:the )?(missed|failed|unmet|unknown|unverified|met|passed|matched) (?:checks|conditions|rules|thresholds)|which (?:of )?(?:my |these |the )?(?:checks|conditions|rules|thresholds) (?:were |are )?(missed|failed|unmet|unknown|unverified|met|passed|matched))$/.exec(q);
    if(category&&!/^which checks (?:passed|failed)$/.test(q)){
      const status=category[1]||category[2];
      return 'show '+(/^(missed|failed|unmet)$/.test(status)?'missed':/^(unknown|unverified)$/.test(status)?'unknown':'met')+' checks';
    }
    return null;
  }
  // Only a preview. The reader resolves a match against the current evidence.
  function spokenMatchReview(text){
    if(text.length>220||/[\r\n]/.test(text)||!/\b(?:match(?:es|ed|ing)?|streak|run|blockers?|box|rectangle|omission|conditions?|rules?|thresholds?|passage|original)\b/i.test(text))return null;
    const q=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/[.!?？]+$/,'')
      .replace(/^(?:(?:can|could|would|will) you )?(?:please )?/,'').replace(/,? please$/,'')
      .replace(/\bthresh hold\b/g,'threshold').replace(/\bfull (?:matches|match)\b/g,s=>s.slice(5));
    const box=/^(?:(?:preview|draw|put|show(?: me)?|sketch|mark)(?: a preview of)? (?:a |the )?(?:wick |range )?(?:box|rectangle) (?:around|round|over|covering)|box(?: in)?) (.+?)(?: on (?:my|the|this) chart)?$/.exec(q);
    if(box){
      const subject=box[1].replace(/^the /,'')
        .replace(/\ball (?:of )?(?:my |the |these )?(?:rules|conditions|checks|thresholds|criteria) (?:passed|were met|held|matched|lined up)(?: together)?$/,'matches');
      const run=/^(longest|first|earliest|last|latest|most recent|this|that|selected|current) (?:matching (?:run|streak|stretch)|(?:run|streak|stretch) (?:of |where |when |of consecutive )?matches|match (?:run|streak))$/.exec(subject);
      if(run){
        const label=/^(?:earliest|first)$/.test(run[1])?'the first':/^(?:last|latest|most recent)$/.test(run[1])?'the last':run[1]==='longest'?'the longest':'this';
        return 'preview box around '+label+' matching run';
      }
      const count=/^(?:last|most recent|latest) ([a-z0-9 -]+?) (?:matches|matching (?:candles|bars)|(?:candles|bars) (?:when|where) matches)$/.exec(subject);
      if(!count)return null;
      const n=periodCount(count[1]);
      return n>=2&&n<=300?'preview box around the last '+n+' matches':null;
    }
    if(/^(?:(?:which|what) (?:of my )?(?:rule|condition|threshold) (?:prevented|blocked|stopped|cost me) (?:the )?most matches|what (?:was|is) (?:the |my )?(?:biggest|main|top) (?:match )?blocker|(?:rank|list|show)(?: me)? (?:the |my )?(?:match |main )?blockers(?: by (?:sole )?misses)?)$/.test(q))return 'show match blockers';
    const omit=/^(?:what (?:happens |would happen )?if (?:we|i) (?:skip|skipped|drop|dropped|leave out|left out|exclude|excluded)|(?:check|compare|show me) without) (?:the )?(.+?)(?: for now)?$/.exec(q);
    if(omit){
      const subject=omit[1];
      if(/^(?:biggest|main|top) (?:match )?blocker$/.test(subject))return 'what if we skip the top blocker';
      if(/^(?:this|that) (?:rule|condition|threshold)$/.test(subject))return 'what if we skip that condition';
      const ref=/^(?:(rule|condition|threshold|passage) (?:number )?([a-z0-9 -]+)|([a-z0-9-]+) (rule|condition|threshold|passage))$/.exec(subject);
      if(!ref)return null;
      const kind=ref[1]||ref[4],id=ref[2]||ref[3],n=stepNumber(id)||periodCount(id);
      if(!n||n>(kind==='passage'?5:300))return null;
      return 'what if we skip '+kind+' '+n;
    }
    const extra=/^(?:(?:show|open|read|go to|take me to)(?: me)? )?(?:the )?(first|earliest|last|latest|most recent|previous|prior|earlier|next|later) (?:new|additional|extra) (?:match|matching candle|matching bar)$/.exec(q);
    if(extra){
      const direction=({earliest:'first',latest:'last','most recent':'last',prior:'previous',earlier:'previous',later:'next'})[extra[1]]||extra[1];
      return direction+' extra match';
    }
    if(/^(?:(?:take me |go )?back to (?:the |my )?original (?:bar|candle)|(?:end|finish|exit|leave) (?:the |this )?omission (?:preview|scenario))$/.test(q))return 'back to the original candle';
    return null;
  }
  // A named match box limits these follow-ups to the Library drawing.
  // Preserve questions as comparisons even when the speaker says "move".
  function spokenBoxFollowup(text){
    if(text.length>210||/[\r\n]/.test(text)||!/\b(?:box|matchbox|rectangle|runs?|streaks?|misses)\b/i.test(text))return null;
    const raw=steadyRead(text).replace(/^(?:hey )?saturn,? /,'');
    const trial=/[?？]$/.test(raw)||/^(?:can|could|would|will|should) (?:you|we|i) /.test(raw);
    const q=raw.replace(/[.!?？]+$/,'').replace(/^(?:(?:can|could|would|will) you )?(?:please )?/,'')
      .replace(/,? please$/,'').replace(/\b(?:rectangle|matchbox)\b/g,'box')
      .replace(/\b(?:this|that|the|my) (?:note |library )?(?:matching |matched |match )?box(?:['’]s)?\b/g,'the box')
      .replace(/\b(?:break out|brake out)\b/g,'breakout');
    if(/^(?:what happened (?:after|following|since) the box|(?:walk me through|show me|explain) what happened (?:after|since) the box|how did price behave after the box)$/.test(q))return 'what happened after the match box';
    if(/^(?:(?:(?:show|find|tell)(?: me)? |when was )?(?:the )?first breakout (?:after|from|of) the box|when did (?:price|it) first (?:leave|breakout of|break outside|exit) the box)$/.test(q))return 'first breakout after the match box';
    if(/^(?:(?:(?:show|find|tell)(?: me)? |when was )?(?:the )?first (?:return|re[ -]?entry) (?:after|to|into|inside) the box|when did (?:price|it) first (?:return to|come back (?:into|inside)|re[ -]?enter) the box)$/.test(q))return 'first return after the match box';
    if(/^(?:(?:do|does) the box (?:conditions|rules|checks) still (?:hold|match|pass|apply)|are the box (?:conditions|rules|checks) still (?:met|valid|true)|do (?:all )?(?:the |my )?(?:rules|conditions|checks) (?:for|from) the box still (?:hold|match|pass))$/.test(q))return 'do the match box conditions still hold';
    if(/^(?:when did the box (?:conditions|rules|checks) (?:recover|match again|start matching again|line up again)|when were the box (?:rules|conditions|checks) (?:all )?met again)$/.test(q))return 'when did the match box conditions recover';
    if(/^(?:show|list|read|explain)(?: me)? (?:the )?(?:exceptions (?:for|to|after) the box|(?:match |matching )?box exceptions|the box exceptions)$/.test(q))return 'show match box exceptions';
    if(/^(?:why (?:did you (?:choose|pick|select|draw) )?the box|explain (?:why you chose )?the box|what made you (?:pick|choose) the box)$/.test(q))return 'explain the match box';
    const boundary=/^(?:why did (?:this|that|the) (?:matching )?(?:run|streak) (start|begin|stop|end)|what (started|ended|stopped) (?:this|that|the) (?:matching )?(?:run|streak))$/.exec(q);
    if(boundary)return 'why did this run '+(/^(?:start|begin)/.test(boundary[1]||boundary[2])?'start':'end');
    if(/^(?:show|list|read|tell)(?: me)? (?:the )?(?:(?:extremes|highs? and lows?) (?:of|for|in) the box|box (?:extremes|highs? and lows?))$/.test(q))return 'show the box extremes';
    if(/^(?:(?:which|what) (?:candles|bars) (?:in|inside) the box (?:missed|failed|fell short)|show(?: me)? (?:the )?misses (?:in|inside) the box)$/.test(q))return 'which candles did not match';
    const page=/^(?:show|list|read|give)(?: me)? (?:the )?(?:(previous|earlier|next|later|first|latest|last) (?:page of )?)?(matching runs|matching streaks|intervening misses)$/.exec(q);
    if(page){
      const dir=({previous:'earlier',next:'later',latest:'last'})[page[1]]||page[1];
      if(!dir&&page[2]==='intervening misses')return 'which candles did not match';
      return 'show '+(dir?dir+' ':'the ')+(page[2]==='intervening misses'?'intervening misses':'matching runs');
    }
    const edit=/^(compare the box (?:to|with|against)|what if (?:we|i) (?:used|use)|(?:switch|move|change|shift) the box (?:to|onto)) (?:the )?(.+?)(?: instead)?$/.exec(q);
    if(!edit)return null;
    const target=/^(?:(earliest|latest|most recent|prior|previous|next|longest|shortest|first|last) (?:matching )?(?:run|streak)|(?:matching )?(?:run|streak) (?:number )?([a-z0-9 -]+)|([a-z0-9-]+) (?:matching )?(?:run|streak))$/.exec(edit[2]);
    if(!target)return null;
    const prefix=trial||/^(?:compare|what if)/.test(edit[1])?'compare this box with ':'switch this box to ';
    if(target[1])return prefix+'the '+(({earliest:'first',latest:'last','most recent':'last',prior:'previous'})[target[1]]||target[1])+' matching run';
    const token=target[2]||target[3],n=stepNumber(token)||periodCount(token);
    return n&&n<=300?prefix+'run '+n:null;
  }
  // Only rewrite complete event references. The chart resolves the selected
  // candle and stages a drawing for a separate approval.
  function spokenMatchEvent(text){
    if(text.length>210||/[\r\n]/.test(text)||!/\b(?:there|then|event|breakout|brakeout|break|brake|return|recovery|re[ -]?entry|exception|loss|candle|bar|box|rectangle|conditions|rules|checks|that point)\b/i.test(text))return null;
    const q=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/[.!?？]+$/,'')
      .replace(/^(?:(?:can|could|would|will) you )?(?:please )?/,'').replace(/,? please$/,'')
      .replace(/\b(?:break out|brake out|brakeout)\b/g,'breakout')
      .replace(/\bre[ -]?entry\b/g,'return');
    const mark=/^(?:mark|highlight|tag|annotate|put a marker (?:at|on)|add a marker (?:at|on)) (?:that|this|the selected) (breakout|event|return|recovery|exception|loss|wick break)(?: candle| bar)?(?: on (?:my|this|the) chart)?$/.exec(q);
    if(mark)return 'mark that '+mark[1];
    const span=/^(?:sketch|draw|preview|plot|show(?: me)?) (?:a |the )?(line|trend ?line|box|rectangle) from (?:there|that point|(?:this|that|the selected) (?:event|candle|bar)) (?:to|through|up to|back to) (?:the )?(next|following|first subsequent|previous|prior|latest|most recent|last) (?:(return|recovery|breakout|exception|loss|wick break)(?: (?:candle|bar))?|(?:closed |completed )?(?:candle|bar))(?: on (?:my|this|the) chart)?$/.exec(q);
    if(span){
      const dir=({following:'next','first subsequent':'next',prior:'previous','most recent':'latest',last:'latest'})[span[2]]||span[2];
      if(q.includes(' back to ')&&dir!=='previous')return null;
      return 'draw a '+(span[1].endsWith('line')?'line':'box')+' from there to the '+dir+' '+(span[3]||'candle');
    }
    const move=/^(?:(compare (?:that|it|this|that event) (?:with|to|against)|show(?: me)?|go to|take me to|read|inspect|jump to|walk me through) )?(?:the )?(prior|earlier|previous|later|following|next|first|earliest|last|latest|most recent) (breakout|return|recovery|exception|wick break|loss|event|bar|candle)(?: (?:after|before) that)?$/.exec(q);
    if(move){
      const direction=({prior:'previous',earlier:'previous',later:'next',following:'next',earliest:'first',latest:'last','most recent':'last'})[move[2]]||move[2];
      if(q.endsWith('after that')&&direction!=='next'||q.endsWith('before that')&&direction!=='previous')return null;
      if(/^(bar|candle)$/.test(move[3])&&!move[1]?.startsWith('compare'))return null;
      return (move[1]?.startsWith('compare')?'compare that with the ':'show the ')+direction+' '+(move[3]==='bar'?'candle':move[3]);
    }
    const detail=q.replace(/^(?:(?:show|tell) me |explain )/,'')
      .replace(/ (?:on|at|during) (?:this|that|the selected) (?:bar|candle|event)$/,' there');
    const state=/^(?:which|what) (?:of )?(?:my |the )?(?:rules|checks|conditions|criteria) (failed|missed|fell short|were missing|were unknown|had missing data|passed|held|still held|were met) there$/.exec(detail);
    if(state)return /missing|unknown/.test(state[1])?'what was missing there':/failed|missed|short/.test(state[1])?'what failed there':'what still held there';
    if(/^what (?:changed|was different) there$/.test(detail))return 'what changed there';
    if(/^what(?: has|['’]s)? changed since (?:that event|that candle|then|that point)$/.test(detail))return 'what changed since then';
    if(/^how far (?:did (?:it|price) (?:go|move) (?:outside|beyond) (?:the |that )?box|outside (?:the |that )?box was (?:it|price))$/.test(detail))return 'how far outside was it';
    if(/^how long (?:did it take (?:price )?to |until (?:it|price) )(?:come back|came back|return|returned|move back) (?:inside|into)(?: (?:the|that) box)?$/.test(detail))return 'how long until it came back';
    if(/^when did (?:the |my )?(?:rules|conditions|checks) (?:recover|all pass again|match again) after (?:that|that event|that candle)$/.test(detail))return 'when did the conditions recover after that';
    if(/^how long (?:was it )?(?:until|before|to) (?:the )?(?:next|following) breakout$/.test(detail))return 'how long until the next breakout';
    if(/^(?:take me |go )?back to (?:that|the prior|the previous) event$/.test(q))return 'back to that event';
    if(/^(?:read|show|repeat|describe)(?: me)? (?:the selected|this|that) event(?: again)?$/.test(q))return 'repeat that event';
    return null;
  }
  // Carry an omitted qualifier across a single correction only when both
  // halves name the same kind of chart object. Never re-route arbitrary tails.
  function chartCorrection(text){
    if(text.length>160||/[\r\n?？]/.test(text)||!correctionHeard(text))return null;
    const q=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/^please /,'')
      .replace(/[.!]$/,'').replace(/,? please$/,'').replace(/ instead$/,'')
      .replace(/\b(?:suh ply|sup ply)\b/g,'supply').replace(/\bdee? mand\b/g,'demand');
    const parts=q.split(repairCue);
    if(parts.length!==2)return null;
    const head=/^(mark|draw|plot|add) (.+)$/.exec(parts[0]);
    if(!head)return null;
    const verb=head[1],first=head[2],last=parts[1].replace(new RegExp('^'+verb+' '),'');
    const level=/^(?:the )?(?:(session|previous day|previous week|swing|last swing) )?(highs?|lows?)$/;
    const a=level.exec(first),b=level.exec(last);
    if(a&&b&&verb!=='add')return verb+' the '+[b[1]||a[1],b[2]].filter(Boolean).join(' ');
    const zone=/^(?:(?:the|a) )?(supply|demand|support|resistance)( zones?| levels?)?$/;
    const from=zone.exec(first),to=zone.exec(last);
    if(from&&to&&(/^(?:supply|demand)$/.test(from[1])===/^(?:supply|demand)$/.test(to[1])))
      return verb+' '+to[1]+(to[2]||from[2]||'');
    const trend=/^(?:a |the )?trend ?line (?:through|along|on) (?:the )?last two swing (?:highs|lows)$/.test(first);
    const side=/^(?:the )?(?:last two )?(?:swing )?(highs|lows)$/.exec(last);
    if(trend&&side)return 'draw a trend line through the last two swing '+side[1];
    const study=/^(ema|sma|rsi) (.+)$/.exec(first);
    if(study&&(verb==='plot'||verb==='add')){
      const before=periodCount(study[2]),after=periodCount(last.replace(new RegExp('^'+study[1]+' '),''));
      if(before>=2&&before<=200&&after>=2&&after<=200)return verb+' '+study[1]+' '+after;
    }
    return null;
  }
  // Resolve only complete event-specific requests. Keep tentative wording
  // tentative even when speech punctuation has been lost.
  function eventRevision(text){
    if(text.length>160||/[\r\n]/.test(text)||!/\b(?:event|end ?points?|anchors?|rectangle|box|candles?|bars?)\b/i.test(text))return null;
    const heard=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/[.!?？]+$/,'').replace(/,? please$/,'');
    const trial=/[?？]\s*$/.test(text)||/^(?:(?:can|could|would|will) (?:you|we)|what if (?:we|i)|preview) /.test(heard);
    const q=heard.replace(/^(?:(?:can|could|would|will) (?:you|we) |what if (?:we|i) |preview )?(?:please )?/,'')
      .replace(/^(?:actually|sorry),? /,'').replace(/ instead$/,'');
    const edit=s=>trial?'preview '+s:s;
    if(/^(?:why did you (?:choose|pick|use|select) (?:those|these|the) (?:two )?(?:event )?(?:end ?points|anchors)|explain (?:those|these|the) event (?:end ?points|anchors))$/.test(q))return 'why these endpoints';
    if(/^(?:measure|review|explain|read back) (?:that|this|the) event (?:line|drawing|rectangle|box|marker|preview)$/.test(q))return 'review event drawing';
    const compare=/^(?:compare|contrast) (?:this|that|the) event (?:drawing|line|box|preview) (?:to|with|against) (?:the )?(previous|original|initial|last)(?: one| version| drawing)?$/.exec(q);
    if(compare)return 'compare this event drawing with the '+(/previous|last/.test(compare[1])?'previous':'original');
    const span=/^(?:box|enclose|draw a (?:rectangle|box) around) (?:the )?(?:candles|bars) (?:from (?:here|there) )?(?:until|till) ((?:my|the) (?:conditions|rules|checks) (?:recover|match again|line up again)|price (?:returns|comes back inside|re[ -]?enters the box))$/.exec(q);
    if(span)return 'draw a box from there to the next '+(span[1].startsWith('price')?'return':'recovery');
    if(!/\bevent\b/.test(q))return null;
    const shape=/^(?:turn|change|convert|make) (?:the|this|that) event (?:preview|drawing|box|rectangle|line|marker) (?:to |into )?(?:a |an )?(line|trend line|rectangle|box|marker|body box|wick box|box around the bodies|box including the wicks)$/.exec(q);
    if(shape)return edit('make it a '+shape[1].replace('box around the bodies','body box').replace('box including the wicks','wick box'));
    const target=/^(?:move|change|extend) (?:the|this|that) event (?:line|box|rectangle|end ?point|end|drawing) (?:through|to|up to) (?:the )?(next|previous|latest|most recent|first|second|third|fourth|fifth) (return|re[ -]?entry|recovery|exception|brake out|break ?out|loss|wick break|candle|bar)$/.exec(q);
    if(target)return edit('end at the '+target[1].replace('most recent','latest')+' '+target[2].replace(/^re[ -]?entry$/,'return').replace(/^(?:brake out|break out)$/,'breakout').replace(/^bar$/,'candle'));
    const field=/^(?:move|change|anchor) (?:the )?(first|second|last|start|end|both) (?:event )?(?:anchors?|end ?points?) (?:to|at|on) (?:the )?(open|high|low|close|opening price|closing price|opening|closing)s?$/.exec(q);
    if(field)return edit('use the '+field[1].replace('last','second')+' anchor '+field[2].replace(/^opening(?: price)?$/,'open').replace(/^closing(?: price)?$/,'close'));
    const pair=/^(?:use|connect) (?:the )?(?:first|start) (?:event )?(?:anchor|end ?point) (open|high|low|close) (?:and|to) (?:the )?(?:second|last|end) (?:event )?(?:anchor|end ?point) (open|high|low|close)$/.exec(q);
    if(pair)return edit('use '+pair[1]+' and '+pair[2]);
    return null;
  }
  // Exact, already usable phrases need no spelling or chart interpretation.
  // No open-ended suffixes: a correction or extra clause goes through the
  // usual readers. Leave private instructions entirely as dictated.
  const PLAIN=/^\s*(?:(?:hey )?saturn[,!]? )?(?:hi|hello|hey|good (?:morning|afternoon|evening|night)|how are you|are you there|can you hear me|thanks|thank you(?: very much)?|nice|great|got it|that helps|stop|pause|resume|continue|repeat that|say that again|go back|what next|why|help|yes|no|okay|ok|never mind|one|two|three|four|first|second|next|previous|same|different|zoom (?:in|out)|(?:show|hide) volume|(?:mark|draw) (?:supply|demand|support|resistance)|(?:show|open) (?:gold|silver|bitcoin|nasdaq)|(?:add|show) (?:ema|sma|rsi|macd|vwap)(?: [1-9]\d{0,2})?)[.?!]?\s*$/i;
  const PRIVATE_LEAD=/^\s*(?:(?:hey )?saturn[,!]? )?(?:(?:can|could|would|will) you )?(?:please )?(?:remember|forget|teach|spell|save|don['’]?t|do not|never)\b/i;
  // Only exact coaching requests. Preserve bare context-only phrases for
  // their existing owners. Never turn a user's report into an instruction.
  function spokenCoach(text,ownsPractice){
    const command=coachWords(text);
    if(!command||command.startsWith('show my mistake clusters'))return command;
    // Only the current private review can authorize a contextual alias.
    // A recognizer without that context leaves the transcript unchanged.
    if(typeof ownsPractice!=='function')return null;
    try{return ownsPractice(command)===true?command:null;}catch{return null;}
  }
  function coachWords(text){
    if(typeof text!=='string'||text.length>160||!/\b(?:mistakes?|clusters?)\b/i.test(text)||
       /[^A-Za-z0-9 ,.!?？-]/.test(text)||guardedRead(text))return null;
    let q=exactRead(text).replace(/[.!?？]+$/,'').replace(/^(?:hey )?saturn,? /,'')
      .replace(/^(?:(?:can|could|would) you )?(?:please )?/,'').replace(/,? please$/,'');
    if(!q||/[,.!?？]/.test(q))return null;
    const comparison=/^compare (?:my |the )?(?:mistake )?(?:clusters|cluster rates) (?:over |in |for )?(?:the )?(?:last|past) (seven|fourteen|twenty[ -]eight|7|14|28) days (?:with|against) (?:the )?(?:previous|prior) (?:period|(seven|fourteen|twenty[ -]eight|7|14|28) days)$/.exec(q);
    if(comparison){
      const n=periodCount(comparison[1]);
      return comparison[2]&&periodCount(comparison[2])!==n?null:'compare last '+n+' days with previous '+n+' days';
    }
    const range=/ (?:(?:in|over|for|during) )?(?:the )?(?:last|past) (7|14|28|seven|fourteen|twenty[ -]eight) (?:completed )?days$/.exec(q);
    const weeks=/ (?:(?:in|over|for|during) )?(?:the )?(?:last|past) (1|2|4|one|two|four) weeks?$/.exec(q);
    const span=range||weeks;
    if(span)q=q.slice(0,span.index);
    if(/^(?:when (?:did|do) (?:my )?mistakes (?:pile up|cluster|happen together|occur together|happen on the same day)|when did i make (?:multiple|several|more than one) mistakes?|(?:show|review|find|list)(?: me)? (?:my |the )?(?:mistake clusters|clusters of (?:my )?mistakes|days (?:with|when i made) (?:multiple|several|more than one) mistakes?))$/.test(q))
      return 'show my mistake clusters'+(span?' in the last '+periodCount(span[1])*(weeks?7:1)+' days':'');
    if(span||!/\bclusters?\b/.test(q))return null;
    const number=/^(?:show|explain|review|read|open)(?: me)? (?:the )?(?:dates for )?(?:mistake )?(cluster|cluster pair|cluster weekday match) (?:number )?([a-z]+(?:[ -][a-z]+)?|\d{1,2})$/.exec(q);
    const ordinal=/^(?:show|review|read)(?: me)? (?:the )?([a-z]+) (cluster|cluster pair|cluster weekday match)$/.exec(q);
    if(number&&periodCount(number[2])||ordinal&&ORDINAL.includes(ordinal[1])){
      const n=number?periodCount(number[2]):ORDINAL.indexOf(ordinal[1]);
      const type=number?number[1]:ordinal[2];
      if(!n||n<1||n>(type==='cluster pair'?5:28))return null;
      return (type==='cluster pair'?'show cluster pair ':type==='cluster weekday match'?'show weekday match ':'show cluster ')+n;
    }
    if(/^(?:show|list|read|repeat)(?: me)? (?:the |my )?(?:cluster dates|dates of (?:the |my )?(?:mistake )?clusters)$/.test(q))return 'list cluster dates';
    if(/^(?:(?:show|review)(?: me)? )?(?:the )?(?:older|previous|earlier) (?:mistake )?cluster$/.test(q))return 'older cluster';
    if(/^(?:(?:show|review)(?: me)? )?(?:the )?(?:newer|next|later) (?:mistake )?cluster$/.test(q))return 'newer cluster';
    if(/^show(?: me)? (?:the |my )?(?:largest|biggest) (?:mistake )?cluster$/.test(q))return 'show the largest cluster';
    if(/^show(?: me)? (?:the )?(?:repeated cluster pairs|repeated pairs in (?:my |the )?clusters)$/.test(q))return 'show repeated pairs';
    if(/^(?:which goals did i miss|how did my goals go|show me my goals) (?:on )?that cluster day$/.test(q))return 'show my goals that day';
    if(/^what happened (?:on )?the day after (?:that|this) cluster$/.test(q))return 'what happened the next day';
    if(/^what happened (?:on )?the day before (?:that|this) cluster$/.test(q))return 'what happened the day before';
    if(/^(?:which days were (?:left out|excluded) from (?:the )?clusters|show (?:me )?(?:the )?(?:cluster gaps|excluded cluster days))$/.test(q))return 'show excluded days';
    if(/^(?:how can i avoid repeating that cluster|what can i practi[cs]e for (?:that|this) cluster)$/.test(q))return 'what can i practise';
    if(/^compare (?:the |my )?(?:mistake )?cluster rates$/.test(q))return 'compare cluster rates';
    if(/^compare (?:only |just )?(?:the )?(?:selected|current) cluster mistakes$/.test(q))return 'compare only the selected cluster mistakes';
    if(/^show (?:me )?(?:the )?cluster weekday matches$/.test(q))return 'show weekday matches';
    if(/^show (?:me )?(?:the )?excluded cluster matches$/.test(q))return 'show excluded matches';
    if(/^show (?:me )?(?:the )?cluster comparison rules$/.test(q))return 'show comparison rules';
    if(/^show (?:me )?(?:the )?repeated clusters$/.test(q))return 'show repeated clusters';
    return null;
  }
  function fix(text){
    if(typeof text!=='string'||!text||text.length>500)return text;
    if(text.length<=80&&PLAIN.test(text)||PRIVATE_LEAD.test(text))return text;
    const coach=coachWords(text);
    if(coach)return coach.startsWith('show my mistake clusters')?coach:text;
    const previous=activeRead;
    activeRead={input:text};
    try{return routeSpeech(text);}
    finally{activeRead=previous;}
  }
  // Keep chat delivery, playback startup and the combined spoken reply
  // separate. Bare voice timings belong to the user's troubleshooting log.
  // Only return fixed read-only commands, never an operation on the history.
  function spokenTiming(text){
    if(text.length>160||/[\r\n]/.test(text)||
      !/\b(?:timings?|times?|delays?|latency|slow(?:ed|est)?|long(?:est)?|stages?|repl(?:y|ies)|responses?|answers?|playback)\b/i.test(text)||guardedRead(text))return null;
    const q=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/[.!?？]+$/,'')
      .replace(/^(?:(?:can|could|would) you )?(?:please )?/,'').replace(/,? please$/,'')
      .replace(/\bplay back\b/g,'playback').replace(/\bstart[ -]up\b/g,'startup')
      .replace(/\b(?:re ply|re plies)\b/g,v=>v.replace(' ',''));
    if(/^(?:compare|break down|show|explain)(?: me)? (?:the |my |your )?(?:last two )?(?:reply|response|answer) (?:timing )?stages$/.test(q)||
      /^compare (?:the )?(?:chat|text) (?:and|versus|vs) (?:audio|playback|speech) (?:timings?|delays?|stages)$/.test(q))
      return 'compare reply stages';
    if(/^which (?:spoken )?(?:reply|response) stage took (?:the )?longest$/.test(q))return 'what slowed the spoken reply down';
    if(/^how many (?:of the |of my )?(?:recent )?(?:spoken |voice |chat )?(?:replies|responses|answers) (?:did you time|were timed|had timings)$/.test(q))return 'how many replies were timed';
    if(/^(?:(?:show|find|read)(?: me)? (?:the |your )?fastest (?:spoken|voice|audio) (?:reply|answer|response)|which (?:spoken|voice|audio) (?:reply|answer|response) was (?:the )?fastest)$/.test(q))
      return 'show fastest spoken reply';
    if(/^(?:what (?:held up|delayed) (?:that|the|your|the last|your last) (?:spoken|voice|audio) (?:reply|answer|response)|what slowed (?:that|the|your|the last|your last) (?:spoken|voice|audio) (?:reply|answer|response) down|why was (?:that|the last|your last) (?:spoken|voice|audio) (?:reply|answer|response) (?:so )?slow)$/.test(q))
      return 'what slowed the spoken reply down';
    if(/^(?:(?:show|find|read)(?: me)? (?:the |your )?slowest (?:spoken|voice|audio) (?:reply|answer|response)|which (?:spoken|voice|audio) (?:reply|answer|response) (?:took (?:the )?longest|was (?:the )?slowest))$/.test(q))
      return 'show slowest spoken reply';
    if(/^how long did (?:your |the |that )?(?:last )?(?:voice|audio|speech|playback) take to (?:start|begin|play)$/.test(q))return 'show playback delay';
    if(/^how long did (?:your |the |that )?(?:last )?(?:spoken|voice|audio) (?:reply|answer|response) take(?: to start)?$/.test(q))return 'show spoken reply timing';
    if(/^how long did (?:your |the |that )?(?:last )?(?:(?:text|chat) )?(?:reply|answer|response) take(?: to (?:appear|show up))?$/.test(q))return 'show chat timing';
    const parts=q.split(repairCue);
    if(parts.length>2||parts.some(x=>!x))return null;
    const request=/^(compare|show|list|read|check|explain|what was|what is|what were|what are)(?: me)? (?:the |your |my )?(?:(last two|previous two|latest two|recent|typical|average|last|latest) )?(.+)$/.exec(parts[0]);
    if(!request)return null;
    const channel=raw=>{
      const word=raw.replace(/^(?:the |my |your )/,'').replace(/ instead$/,'');
      if(/^(?:spoken|voice|audio) (?:repl(?:y|ies)|answers?|responses?)(?: timings?| times?| delays?| latency)?$/.test(word))return 'spoken';
      if(/^(?:(?:chat|text)(?: repl(?:y|ies)| answers?| responses?)?|reply|response) (?:timings?|times?|delays?|latency)$/.test(word))return 'chat';
      if(/^(?:local voice|playback|audio|speech|voice startup|audio startup|playback startup) (?:timings?|times?|delays?|latency)$/.test(word))return 'audio';
      return null;
    };
    const first=channel(request[3]),scope=parts[1]?channel(parts[1]):first;
    if(!first||!scope)return null;
    const comparing=request[1]==='compare',range=request[2]||'';
    if(!comparing&&range!=='recent'&&!/\b(?:times?|timings?|delays?|latency)$/.test(request[3]))return null;
    if(comparing&&range&&!['last two','previous two','latest two','recent'].includes(range)||!comparing&&range.endsWith('two'))return null;
    if(comparing)return scope==='spoken'?'compare spoken replies':scope==='audio'?'compare playback timings':'compare chat timings';
    const summary=['recent','typical','average'].includes(range);
    if(scope==='spoken')return summary?'show recent spoken replies':'show spoken reply timing';
    return scope==='audio'?(summary?'show recent playback timings':'show playback delay'):(summary?'show recent chat timings':'show chat timing');
  }
  // A checklist uses pin identifiers, not positions in the filtered view.
  // Never translate a status update, ambiguous ordinal or bare "next" here.
  function spokenChecklist(body,repairs,id,library){
    const q=body.replace(/\bcheck list\b/g,'checklist').replace(/^(?:what is|what's|what are|where is|where's|where are) (?:the )?(?=(?:evidence|exceptions|figures|conditions|related pins) )/,'show ');
    const check=/^(?:show|find|explain|read|review|open|walk me through|pull up)(?: me)? (?:the )?(?:(related pins|linked pins|supporting evidence|evidence|exceptions|conditions|figures|numbers) (?:for|on|behind|from|in) (?:the )?)?(pin check|checklist item|pinned check|check) (.+)$/.exec(q);
    if(check&&(check[1]||check[2]!=='check'||library)){
      let n=id(check[3]);
      if(!n||repairs.length>1)return null;
      if(repairs.length){
        const edit=repairs[0].replace(/\bcheck list\b/g,'checklist').replace(/^(?:(?:pin |pinned )?check |checklist item )/,'').replace(/ instead$/,'');
        n=id(edit);
        if(!n)return null;
      }
      const kind=({'linked pins':'related pins','supporting evidence':'evidence',numbers:'figures'})[check[1]]||check[1];
      return kind?'show '+kind+' for check '+n:'explain pin check '+n;
    }
    if(repairs.length)return null;
    const start=/^(?:show|review|read|open|pull up)(?: me)? (?:the |my )?(?:pin checklist|pinned checklist|checklist from (?:the |my )?pins|checklist for (?:the |my )?pinned (?:rules|passages))(?: (?:for|about|on) (risk(?: management)?|entries|entry|exit|exits|position sizing|drawdown|stop loss|profit target|liquidity|supply|demand|london(?: session)?|new york(?: session)?|asia(?:n session)?|news|breakouts?|retests?))?$/.exec(q);
    if(start)return 'show pin checklist'+(start[1]?' for '+start[1]:'');
    const filter=/^(?:show|review|read|list|find)(?: me)? (?:the |my )?(pending|outstanding|unreviewed|reviewed|unclear|conditional|unqualified|all) (?:pin checks|pinned checks|checklist items|items (?:on|in) (?:the |my )?(?:pin )?checklist)$/.exec(q);
    if(filter)return 'show '+(/^(?:outstanding|unreviewed)$/.test(filter[1])?'pending':filter[1])+' pin checks';
    if(/^(?:(?:read|show|open|go to)(?: me)? (?:the )?)?next (?:pending|outstanding|unreviewed) (?:check|pin check|checklist item)$/.test(q))return 'next pending check';
    if(/^(?:(?:show|read|review)(?: me)? (?:the |my )?(?:pin )?checklist progress|how (?:far|much) (?:am i through|have i reviewed in) (?:the |my )?(?:pin )?checklist|how many (?:pin checks|checklist items) (?:are left|remain|have i reviewed))$/.test(q))return 'show checklist progress';
    if(/^(?:back to|go back to|return to) (?:the |my )?(?:pin )?checklist$/.test(q))return 'back to checklist';
    const navigate=/^(?:(?:show|read|go to)(?: me)? (?:the )?)?(next|previous) (?:(?:checklist|pin check) (?:evidence|source)|(?:piece of )?evidence (?:for|on) (?:this|that|the current) (?:pin )?check)$/.exec(q)
      ||library&&/^(?:show |read )?(?:the )?(next|previous) evidence$/.exec(q);
    return navigate?navigate[1]+' evidence':null;
  }
  // The reader owns the selected documents, pins and passage cursor. Emit
  // only bounded reading commands, never a search string or a pin mutation.
  function spokenLibrary(text){
    if(typeof text!=='string'||text.length>200||/[\r\n]/.test(text)||!/\b(?:pins?|pinned|pin ned|passages?|pass ages?|check(?: ?list)?s?|library)\b/i.test(text)||GUARD.test(text))return null;
    const q=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/[.!?？]+$/,'')
      .replace(/^(?:please )?(?:(?:can|could|would) you )?(?:please )?/,'').replace(/,? please$/,'')
      .replace(/^(?:in|from) (?:my |the )?library,? /,'')
      .replace(/\bpin ned\b/g,'pinned').replace(/\bpass age(s?)\b/g,'passage$1')
      .replace(/\b(?:ex ceptions|ex cepsions)\b/g,'exceptions').replace(/\bcon ditions\b/g,'conditions');
    const [body,...repairs]=q.split(repairCue);
    if(repairs.length>2)return null;
    const id=word=>{
      const n=periodCount(word.replace(/^(?:number |#)/,''));
      return n&&n<=9999?n:null;
    };
    if(/\b(?:check(?: ?list)?s?|evidence)\b/.test(body)){
      const checklist=spokenChecklist(body,repairs,id,/\b(?:in|from) (?:my |the )?library,? /i.test(text));
      if(checklist)return checklist;
    }
    const one=raw=>{
      const n=id(raw);
      if(!n||repairs.length>1)return null;
      return repairs.length?id(repairs[0].replace(/^(?:pin |pinned passage )/,'').replace(/ instead$/,'')):n;
    };
    if(!repairs.length&&body.includes(' figure ')){
      const figure=/^(?:show|review|open|read)(?: me)? (?:the )?(?:pin|pinned passage) (.+?) figure (.+)$/.exec(q);
      if(figure){
        const pin=id(figure[1]),value=id(figure[2]);
        return pin&&value?'show pin '+pin+' figure '+value:null;
      }
      const figures=/^(?:compare|check|contrast) (?:pin|pinned passage) (.+?) figure (.+?) (?:with|vs|against|and|versus) (?:pin|pinned passage) (.+?) figure (.+)$/.exec(q);
      if(figures){
        const [a,b,c,d]=figures.slice(1).map(id);
        return a&&b&&c&&d&&(a!==c||b!==d)?'compare pin '+a+' figure '+b+' with pin '+c+' figure '+d:null;
      }
    }
    const compare=/^(?:compare|check|contrast) (?:the |my )?(pins?|pinned (?:passages?|rules?)|passages?) (?!for )(.+?)(?: (?:for|on) (scope|conditions|exceptions|examples|conflicts|disagreements))?$/.exec(body);
    if(compare){
      const passage=compare[1].startsWith('passage');
      if(passage&&compare[3]||id(compare[2]))return null;
      const parse=s=>id(s.replace(passage?/^passage /:/^(?:pin |pinned (?:passage|rule) )/,''));
      const options=[];
      for(const sep of compare[2].matchAll(/ (?:and|against|with|to|versus|vs) /g)){
        const a=parse(compare[2].slice(0,sep.index)),b=parse(compare[2].slice(sep.index+sep[0].length));
        if(a&&b)options.push([a,b]);
      }
      if(options.length!==1)return null;
      const ids=options[0],seen=new Set();
      for(const edit of repairs){
        const m=/^(?:the )?(first|second)(?: one)? (?:is |should be )?(.+?)(?: instead)?$/.exec(edit);
        if(!m||seen.has(m[1]))return null;
        const n=parse(m[2]);if(!n)return null;
        seen.add(m[1]);ids[m[1]==='first'?0:1]=n;
      }
      if(ids[0]===ids[1])return null;
      return 'compare '+(passage?'passages ':'pins ')+ids.join(' and ')+(compare[3]?' for '+compare[3]:'');
    }
    const context=/^(?:show|read|explain|check)(?: me)? (?:the )?(exceptions|conditions|context|scope|examples) (?:for|in|around|from) (?:pin|pinned passage) (.+)$/.exec(body);
    const adjacent=/^(?:show|read|what (?:came|comes|is|was))(?: me)? (?:the (?:passage|text) )?(?:right |immediately )?(before|after) (?:pin|pinned passage) (.+)$/.exec(body);
    const open=/^(?:show|open|review|read|pull up)(?: me)? (?:the )?(?:pin|pinned passage) (.+)$/.exec(body);
    if(context||adjacent||open){
      const n=one((context||adjacent||open).at(-1));
      if(!n)return null;
      return (context?'show '+context[1]+' for':adjacent?adjacent[1]:'show')+' pin '+n;
    }
    if(repairs.length)return null;
    if(/^(?:(?:next|previous|current|this) pin|(?:before|after) pin(?: [1-9]\d{0,3})?|show pinned (?:exceptions|conditions|examples|definitions|figures)|show pinned (?:conflicts|scope differences) (?:across (?:different )?(?:documents|sources)|within (?:the )?same (?:document|source)))$/.test(q))return q;
    if(/^(?:show|read|list|review)(?: me)? (?:all )?(?:my |the )?(?:pins|pinned passages)$/.test(q))return 'list pins';
    const nav=/^(?:show|read|open|go to)(?: me)? (?:the )?(next|previous|current|this) (?:pin|pinned passage)$/.exec(q);
    if(nav)return nav[1]+' pin';
    const relative=/^compare (?:this|the current) passage (?:with|to|against|versus) (?:the )?(next|previous|other source|other document)(?: one| passage)?$/.exec(q);
    if(relative)return 'compare this passage with the '+relative[1];
    const kind=/^(?:show|read|list|find)(?: me)? (?:all )?(?:the |my )?(exceptions|conditions|examples|definitions|figures) (?:in|from|among) (?:my |the )?(?:pins|pinned passages)$/.exec(q);
    if(kind)return 'show pinned '+kind[1];
    const conflicts=/^(?:show|find|review|check)(?: me)? (?:the |my )?pinned (?:rules|passages) for (conflicts|scope differences)(?: (across (?:different )?(?:documents|sources)|within (?:the )?same (?:document|source)))?$/.exec(q);
    if(conflicts)return conflicts[2]?'show pinned '+conflicts[1]+' '+conflicts[2]:conflicts[1]==='conflicts'?'check pinned rules for conflicts':null;
    if(/^do (?:the |my )?pinned (?:rules|passages) (?:contradict each other|conflict|disagree)$/.test(q))return 'check pinned rules for conflicts';
    const pair=/^(?:read|show|go to)(?: me)? (?:the )?(first|last|next|previous|current) pinned (conflict|rule pair)$/.exec(q);
    if(pair)return 'show '+pair[1]+' '+pair[2];
    const group=/^(?:show|open|read)(?: me)? (?:the )?pinned figure group (.+)$/.exec(q);
    if(group){const n=id(group[1]);return n?'show figure group '+n:null;}
    if(/^(?:group|compare|review) (?:my |the )?pinned (?:values|numbers|figures)$/.test(q))return 'review pinned figures';
    return null;
  }
  // A touch is one candle, a visit may cover several. Keep those anchors
  // distinct and leave all availability checks to the marked-zone reader.
  function spokenMarkedEvents(text){
    if(text.length>220||/[\r\n]/.test(text)||!/\b(?:events?|visits?|touch(?:es)?|breaks?|returns?|compared|comparison|compare)\b/i.test(text))return null;
    const raw=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/[.!?？]+$/,'')
      .replace(/^please /,'').replace(/,? please$/,'').replace(/\b(?:suh ply|sup ply)\b/g,'supply')
      .replace(/\bdee? mand\b/g,'demand').replace(/\b(supply|demand) zone (visits?|touch(?:es)?|breaks?|returns?)\b/g,'$1 $2')
      .replace(/\bmost recent\b/g,'latest');
    const q=raw.replace(/^(?:can|could|would) you (?:please )?/,'');
    const question=q!==raw||/[?？]/.test(text);
    const [head,...changes]=q.split(repairCue);
    if(changes.length>3)return text;
    if(!changes.length){
      const anchor=/^(?:compare|measure|start the comparison) from (?:the )?(start|end|beginning|finish) of (?:both visits|each visit|each marked visit)$/.exec(q);
      if(anchor)return 'compare from the '+(/^(?:end|finish)$/.test(anchor[1])?'end':'start')+' of each visit';
      if(/^(?:show|read|list)(?: me)? (?:the )?(?:completed )?(?:bars|candles) (?:in|for|behind) (?:this|the) event comparison$/.test(q))return 'show the comparison candles';
      if(/^which (?:compared )?event (?:moved (?:farther|further|more)|had the (?:largest|biggest|larger) move)$/.test(q))return 'which moved further';
      if(/^which (?:compared )?(?:event|visit) had more (?:zone )?touches$/.test(q))return 'which had more touches';
      if(/^which (?:compared )?event (?:closed|had a close) back inside (?:the zone )?first$/.test(q))return 'which closed back inside first';
      if(/^did (?:the |both )?(?:event|comparison) windows (?:overlap|share candles)$/.test(q))return 'did the windows overlap';
      if(/^(?:read|show|repeat)(?: me)? (?:the )?(?:marked )?event comparison(?: again)?$/.test(q))return 'repeat the event comparison';
      if(!question&&/^(?:swap|reverse) (?:the )?(?:compared events|event comparison|order of the compared events)$/.test(q))return 'swap the compared events';
      const select=/^(?:inspect|show|select|read)(?: me)? (?:the )?(first|second|a|b) (?:compared event|event in (?:this|the) comparison)$/.exec(q);
      if(select&&!question)return 'inspect '+(/^(?:first|a)$/.test(select[1])?'first':'second')+' compared event';
    }
    const window=/,? (?:over|for|after|using) (?:the )?(?:next )?([a-z0-9 -]+?) (?:completed |closed )?(?:bars?|candles?)$/.exec(head);
    let stem=window?head.slice(0,window.index):head;
    const named=/^(?:compare|contrast) (?:the )?(.+?) (supply|demand) (visit|touch|break|return) (?:and|versus|with|against|vs) (?:the )?(.+?) (supply|demand) (visit|touch|break|return)$/.exec(stem);
    if(named){
      if(named[2]!==named[5]||named[3]!==named[6])return text;
      stem='compare '+named[1]+' and '+named[4]+' '+named[2]+' '+named[3]+(named[3]==='touch'?'es':'s');
    }
    const count=word=>periodCount(word.replace(/^(?:number |#)/,''));
    const normalize=w=>{
      if(/^(?:latest|last|previous|next)$/.test(w))return w;
      const n=stepNumber(w)||count(w);
      return n&&n<=99?String(n):null;
    };
    const direct=/^(?:compare|contrast) (?:the )?(.+?) (?:and|versus|with|against|vs) (?:the )?(.+?) (?:marked )?(supply|demand) (visits|touches|breaks|returns)$/.exec(stem);
    const numbered=/^(?:compare|contrast) (?:the )?(?:marked )?(supply|demand) (visits|touches|breaks|returns) (?:number )?(.+?) (?:with|against|versus|and|vs) (.+)$/.exec(stem);
    const relative=/^(?:compare|contrast) (?:this|that|the selected|the current) (event|visit|touch|break|return|one) (?:to|with|against|versus|vs) (?:the )?(.+?) (?:(supply|demand) )?(one|visit|touch|break|return)$/.exec(stem);
    const repeat=window&&/^(?:compare|contrast) (?:the )?(?:two events|both events|these events|those events|compared events|event pair)$/.test(stem);
    if(!direct&&!numbered&&!relative&&!repeat)return null;
    let span=window&&count(window[1]);
    if(window&&(!span||span>100))return text;
    const pair=direct||numbered;
    let left=pair&&normalize(direct?direct[1]:numbered[3]);
    let right=repeat?null:normalize(direct?direct[2]:numbered?numbered[4]:relative[2]);
    let side=direct?.[3]||numbered?.[1]||relative?.[3];
    if(pair&&(!left||!right)||relative&&!right)return text;
    const seen=new Set();
    for(const edit of changes){
      const part=edit.replace(/ instead$/,'');
      const duration=/^(?:the )?(?:window (?:of |is |should be )?)?(?:next )?(.+?) (?:closed |completed )?(?:bars?|candles?)$/.exec(part);
      const slot=/^(?:the )?(first|second)(?: one| event)? (?:is |should be |was )?(?:the )?(.+)$/.exec(part);
      const zone=/^(?:the )?(supply|demand)(?: zone)?$/.exec(part);
      if(duration&&!seen.has('window')){
        span=count(duration[1]);
        if(!span||span>100)return text;
        seen.add('window');
      }else if(slot&&!seen.has(slot[1])&&(pair||relative&&slot[1]==='second')){
        const value=normalize(slot[2]);
        if(!value)return text;
        if(slot[1]==='first')left=value;else right=value;
        seen.add(slot[1]);
      }else if(zone&&side&&!seen.has('side')){
        side=zone[1];seen.add('side');
      }else return text;
    }
    const suffix=span?' over '+span+' closed candle'+(span===1?'':'s'):'';
    if(repeat)return 'compare them'+suffix;
    if(relative){
      if(/^(?:next|previous)$/.test(right)&&relative[1]!=='event'&&relative[1]!=='one'&&relative[4]!=='one'&&relative[1]!==relative[4])return text;
      return 'compare this '+relative[1]+' with the '+right+' '+(side?side+' ':'')+relative[4]+suffix;
    }
    if(!/^\d+$/.test(left)||left===right||/^(?:next|previous)$/.test(right))return text;
    return 'compare '+left+' and '+right+' '+side+' '+(direct?.[4]||numbered[2])+suffix;
  }
  function spokenZoneReview(text){
    if(text.length>210||/[\r\n]/.test(text)||!/\b(?:zones?|drawing|marked|re[ -]?tests?)\b/i.test(text))return null;
    const raw=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/[.!?？]+$/,'')
      .replace(/^please /,'').replace(/,? please$/,'')
      .replace(/\b(?:suh ply|sup ply)\b/g,'supply').replace(/\bdee? mand\b/g,'demand')
      .replace(/\bre[ -]test(s?)\b/g,'retest$1').replace(/\bre[ -]entr(y|ies)\b/g,'reentr$1')
      .replace(/\bpre view\b/g,'preview');
    const q=raw.replace(/^(?:can|could|would|will) you (?:please )?/,'');
    const [head,...patch]=q.split(repairCue);
    if(patch.length>2)return null;
    const number=(word,limit=9999)=>{
      const n=periodCount(word.replace(/^(?:number |#)/,''));
      return n&&n<=limit?n:null;
    };
    const drawing='(?: (?:on|from|for) (?:the )?drawing (.+))?';
    const history=new RegExp('^(?:show|read|inspect|review|explain|walk me through)(?: me)? (?:the |my )?(?:marked |approved )?(supply|demand)(?: zone)? (history|first touch|retests|deepest penetration|exits and reentries|invalidation)'+drawing+'$').exec(head)
      ||new RegExp('^(?:show|read|inspect|review|explain)(?: me)? (?:the )?(history|first touch|retests|deepest penetration|exits and reentries|invalidation) (?:of|for) (?:the |my )?(?:marked |approved )?(supply|demand) zone'+drawing+'$').exec(head);
    const review=!history&&new RegExp('^(?:review|inspect|check|what (?:has )?happened (?:since|after) (?:you |we |i )?(?:marked|drew)) (?:the |my )?(?:marked |approved )?(supply|demand|both|supply and demand) zones?'+drawing+'$').exec(head);
    if(history||review){
      if(review&&!/\b(?:marked|approved|drew|drawing)\b/.test(head))return null;
      const forward=history&&/^(supply|demand)$/.test(history[1]);
      let side=history?history[forward?1:2]:review[1];
      const kind=history&&history[forward?2:1],ref=history?history[3]:review[2];
      let id=ref&&number(ref,20),changedSide=false,changedDrawing=false;
      if(ref&&!id)return null;
      for(const correction of patch){
        const edit=correction.replace(/ instead$/,'');
        const replacement=/^(?:the )?(supply|demand)(?: zone)?$/.exec(edit);
        if(replacement&&!changedSide){side=replacement[1];changedSide=true;}
        else if(id&&!changedDrawing){
          id=number(edit.replace(/^(?:on )?drawing /,''),20);
          if(!id)return null;
          changedDrawing=true;
        }else return null;
      }
      if(side==='supply and demand')side='both';
      return (kind?'show marked '+side+' zone '+kind:'review marked '+side+(side==='both'?' zones':' zone'))+(id?' on drawing '+id:'');
    }
    if(!patch.length){
      const event=/^(?:show|read|explain|inspect|when was)(?: me)? (?:the )?(.+?) (supply|demand) zone (touch|visit|break|return)$/.exec(q);
      if(event){
        const n=/^(?:last|latest)$/.test(event[1])?'latest':stepNumber(event[1])||number(event[1],99);
        return n?'show '+n+' '+event[2]+' '+event[3]:null;
      }
      const retest=/^(?:show|read|inspect|explain)(?: me)? (?:the )?(?:(.+?) (?:zone )?retest|(?:zone )?retest (.+?))(?: (?:of|for) (?:the )?(first|second) zone)?$/.exec(q);
      if(retest&&/\bzone\b/.test(q)){
        const word=retest[1]||retest[2],n=/^(?:latest|last)$/.test(word)?'latest':stepNumber(word)||number(word);
        return n?'show '+n+(retest[3]?' retest of the '+retest[3]+' zone':' zone retest'):null;
      }
      const both=/^compare (?:the )?(?:two marked zones|both marked zones|supply and demand zones) (?:on|from) drawing (.+)$/.exec(q);
      if(both){const n=number(both[1],20);return n?'compare both zones on drawing '+n:null;}
      const pair=/^compare (?:the )?(?:(first )?retests (?:of|for) )?(?:the )?(?:marked )?(supply|demand) zone (?:on|from) drawing (.+?) (?:with|versus|against|and) (?:the )?(?:marked )?(supply|demand) zone (?:on|from) drawing (.+?)(?: over (?:the last )?(.+) (?:candles|bars))?$/.exec(q);
      if(pair){
        const a=number(pair[3],20),b=number(pair[5],20),count=pair[6]&&number(pair[6]);
        if(!a||!b||a===b&&pair[2]===pair[4]||pair[6]&&!count)return null;
        return 'compare '+(q.includes('retests ')?'first retests of ':'')+pair[2]+' on drawing '+a+' with '+pair[4]+' on drawing '+b+(count?' over the last '+count+' candles':'');
      }
      const shared=/^compare (?:the )?(?:last |latest )(.+) shared (?:zone candles|zone bars)$/.exec(q);
      if(shared){const n=number(shared[1]);return n?'compare last '+n+' shared candles':null;}
      if(/^(?:show|read|repeat|review)(?: me)? (?:the |my |this )?zone (?:draft|preview)$/.test(q))return 'review zone preview';
      if(/^(?:what changed in (?:the |my )?zone (?:draft|preview)|compare (?:the |my )?zone (?:draft|preview) changes)$/.test(q))return 'compare zone preview edits';
      const menu=/^(?:list|read|show|compare)(?: me)? (?:the )?(?:(fresh|untouched|retested|confirmed) )?(supply|demand|both) zone (?:candidates|options|alternatives) (?:sorted |ordered |ranked )?by (age|distance|width|touches)$/.exec(q);
      if(menu)return 'show '+(menu[1]?menu[1]+' ':'')+menu[2]+' zone options by '+menu[3];
    }
    // The chart interprets direct edits literally even with a question
    // mark. Only rewrite a direct command naming a pending zone preview.
    if(q!==raw||/[?？]/.test(text))return null;
    const edit=/^(?:change|revise|adjust) (?:the |my )?zone (?:draft|preview) to (?:(?:only )?(supply|demand|both)(?: zones?)?(?: only)?(?: (?:over|using) )?)?(?:(?:the last )?(.+?) (more |fewer )?(?:candles|bars))?$/.exec(head);
    if(!edit||!edit[1]&&!edit[2]||edit[1]&&edit[3]||edit[1]&&edit[2]&&!/ (?:over|using) /.test(head))return null;
    let side=edit[1],amount=edit[2]&&number(edit[2]);
    if(edit[2]&&!amount)return null;
    const seen=new Set();
    for(const part of patch){
      const correction=part.replace(/ instead$/,'');
      const target=/^(?:only )?(supply|demand|both)(?: zones?)?$/.exec(correction);
      if(target&&side&&!seen.has('side')){side=target[1];seen.add('side');}
      else if(amount&&!seen.has('amount')){
        amount=number(correction.replace(/^(?:the last )?/,'').replace(/ (?:candles|bars)$/,''));
        if(!amount)return null;
        seen.add('amount');
      }else return null;
    }
    return 'change zone preview to '+(side||'')+(amount?(side?' over ':'')+amount+' '+(edit[3]||'')+'candles':'');
  }
  // Selected objects live in the active chart panel. Do not translate a
  // market, a numbered drawing or an edit into a selection inspection.
  function spokenDrawingInspection(text){
    if(text.length>210||/[\r\n]/.test(text)||!/\b(?:selected|select ed|drawing|draw ing|highlighted|wick[ -]only|crossings?|endpoints|anchors)\b/i.test(text))return null;
    const q=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/[.!?？]+$/,'').replace(/’/g,"'")
      .replace(/^(?:please )?(?:(?:can|could|would) you )?(?:please )?/,'').replace(/,? please$/,'')
      .replace(/\bselect ed\b/g,'selected').replace(/\bdraw ing\b/g,'drawing')
      .replace(/\b(?:tren d line|trendline|trend lyne)\b/g,'trend line')
      .replace(/\b(?:fee bo na chi|fib oh nachi|fib on achi|fibonacci retracement|fibonacci)\b/g,'fib')
      .replace(/\b(?:end points|anchor points)\b/g,'anchors').replace(/\bmid point\b/g,'midpoint')
      .replace(/\b(?:wick only|wick-only)\b/g,'wick-only').replace(/\b(?:up ward|down ward)\b/g,w=>w.replace(' ',''));
    const overview=/^(?:inspect|describe|read|measure|explain|walk me through|tell me about|look at|check) (?:the |my |this )?(?:currently )?selected (drawing|shape|chart object|trend line|box|line|fib|zone)$/.exec(q);
    if(overview)return 'inspect selected '+overview[1];
    if(/^what (?:drawing|shape|chart object) (?:do i have selected|is currently selected|have i got selected)$/.test(q))return 'what drawing is selected';
    const topic=/^(?:show|read|list|explain)(?: me)? (?:the )?(anchors|coordinates|endpoints|settings|size|edges|midpoint|price range|time span|slope|fib levels) (?:of|for|on) (?:the |my |this )?(?:selected |current )?drawing$/.exec(q);
    if(topic){
      if(topic[1]==='settings')return 'show its drawing settings';
      if(topic[1]==='size'||topic[1]==='slope')return 'what is its '+topic[1];
      return 'show its '+topic[1];
    }
    if(/^where does (?:the |my |this )?(?:selected )?drawing (?:begin|start) and end$/.test(q))return 'show its anchors';
    if(/^are (?:the |my |this )?(?:selected )?drawing(?:'s)? anchors (?:on screen|visible)$/.test(q))return 'are its anchors visible';
    if(/^how many (?:bars|candles) does (?:the |my |this )?(?:selected )?drawing (?:span|cover)$/.test(q))return 'show its time span';
    if(/^is (?:the |my |this )?(?:selected )?drawing (?:locked|hidden|visible|editable)$/.test(q))return 'show its drawing settings';
    if(/^how far (?:away )?is (?:the |my |this )?(?:selected )?drawing from (?:the )?(?:last|latest) (?:candle )?close$/.test(q))return 'how far is it from the last close';
    const touch=/^did (?:the )?(?:last|latest) (?:closed|completed) (?:candle|bar) (touch|reach|cross) (?:the |my |this )?selected drawing$/.exec(q);
    if(touch)return 'did the last closed candle '+touch[1]+' it';
    const [head,...edits]=q.split(repairCue);
    if(edits.length>1)return null;
    const range=/^(?:check|review|scan|compare|inspect) (?:the |my |this |that )?(?:selected )?drawing(?: history)? (?:against|over|for|across|with|in) (?:the )?(?:last|latest|past) (.+?) (?:closed |completed )?(?:candles|bars)$/.exec(head)
      ||/^how (?:often|many times) did price (?:touch|cross|visit|enter|reach) (?:the |my |this )?selected drawing (?:in|over) (?:the )?(?:last|latest|past) (.+?) (?:closed |completed )?(?:candles|bars)$/.exec(head);
    if(range){
      let count=periodCount(range[1]);
      if(!count||count>500)return null;
      if(edits.length){
        count=periodCount(edits[0].replace(/^(?:the )?(?:last|latest) /,'').replace(/ instead$/,'').replace(/ (?:closed |completed )?(?:bars|candles)$/,''));
        if(!count||count>500)return null;
      }
      return 'check that drawing against the last '+count+' closed candles';
    }
    const event=/^(?:show|read|explain|inspect|walk me through)(?: me)? (?:the )?(?:((?!wick-only |upward |downward )[a-z0-9-]+) )?(wick-only touch|upward crossing|downward crossing|touch|visit|entry|exit|event|crossing)(?: (?:number )?(.+?))? (?:in|on|for|from) (?:the |my |this )?(?:selected )?drawing(?: history)?$/.exec(head);
    if(event){
      if(event[1]&&event[3])return null;
      if(/^(first|last|latest|next|previous|same)$/.test(event[1])&&!edits.length)return 'show '+event[1]+' '+event[2];
      const number=word=>stepNumber(word)||periodCount(word);
      let n=number(event[1]||event[3]||'');
      if(!n||n>999)return null;
      if(edits.length){
        n=number(edits[0].replace(/^number /,'').replace(/ instead$/,''));
        if(!n||n>999)return null;
      }
      return 'show '+event[2]+' '+n;
    }
    if(edits.length)return null;
    const adjacent=/^what happened (?:immediately |just )?(before|after) (?:that|the|this) drawing (visit|touch|crossing|event)$/.exec(q);
    if(adjacent)return 'what happened '+adjacent[1]+' that '+adjacent[2];
    if(/^(?:refresh|recheck|update) (?:the |my |this )?selected drawing history$/.test(q))return 'refresh the drawing history';
    if(/^(?:summarize|summarise|show|read|return to) (?:the |my |this )?selected drawing history$/.test(q))return 'show drawing history';
    if(/^(?:show|read|list)(?: me)? (?:the )?(?:gaps|missing intervals) in (?:the |my |this )?(?:selected )?drawing history$/.test(q))return 'show drawing history gaps';
    if(/^(?:show|read|list)(?: me)? (?:the )?(?:close breakdown|edge touches|closes inside) (?:for|in) (?:the |my |this )?(?:selected )?drawing(?: history)?$/.test(q))return 'show close breakdown';
    return null;
  }
  // A segment number identifies the span between two preview anchors.
  // Within that span, event numbers belong to their own event type.
  function spokenTrendReview(text){
    if(text.length>190||/[\r\n]/.test(text)||!/\b(?:segments?|seg ments?|trend|trendline|changed candles?)\b/i.test(text))return null;
    const q=steadyRead(text).replace(/^(?:hey )?saturn,? /,'').replace(/[.!?？]+$/,'')
      .replace(/^(?:please )?(?:(?:can|could|would) you )?(?:please )?/,'').replace(/,? please$/,'')
      .replace(/\bseg ment(s?)\b/g,'segment$1').replace(/\b(?:trendline|tren d line|trend lyne)\b/g,'trend line')
      .replace(/\b(?:trend line|trend) segment\b/g,'segment')
      .replace(/\bwick[ -]only touch(es)?\b/g,'wick touch$1')
      .replace(/\b(?:closing price|strict close|candle close) crossing(s?)\b/g,'close crossing$1')
      .replace(/\b(?:time|interval|candle) gaps?\b/g,w=>w.endsWith('s')?'gaps':'gap')
      .replace(/\bmost recent\b/g,'latest');
    const [head,...edits]=q.split(repairCue);
    if(edits.length>1)return null;
    const number=(raw,max)=>{
      const word=raw.replace(/^number /,'');
      const n=stepNumber(word)||periodCount(word);
      return n&&n<=max?String(n):null;
    };
    const segment=s=>{
      const ref=s.replace(/^(?:the )?(?:segment )?/,'').replace(/ segment$/,'');
      return /^(?:last|final)$/.test(ref)?'last':number(ref,99);
    };
    const subject=/^(?:show|inspect|review|explain|read|list|walk me through|summari[sz]e)(?: me)? (?:the )?(?:price )?(reactions|visits|wick touches|close crossings|gaps) (?:on|along|for|alongside|in) (?:the )?(.+)$/.exec(head);
    const response=/^(?:how did price react|what happened) (?:along|on|in) (?:the )?(.+)$/.exec(head);
    const rawRef=subject?.[2]||response?.[1];
    if(rawRef&&/\bsegment\b/.test(rawRef)){
      if(/^(?:this|that|current) segment$/.test(rawRef)||rawRef==='segment'&&head.includes('the segment'))
        return edits.length?null:'show segment '+(subject?.[1]||'reactions');
      let ref=segment(rawRef);
      if(!ref)return null;
      if(edits.length)ref=segment(edits[0].replace(/ instead$/,''));
      return ref?'show '+(subject?.[1]||'reactions')+' on segment '+ref:null;
    }
    if(!edits.length&&/^show (?:me )?the longest segment visit$/.test(q))return 'which visit lasted longest';
    const event=/^(?:read|show|explain|inspect|find|walk me through)(?: me)? (?:the )?(?:(\w+) )?segment (visit|wick touch|close crossing|gap)(?: (?:number )?(.+))?$/.exec(head);
    if(event){
      if(!!event[1]===!!event[3])return null;
      const key=event[1]||event[3];
      let ref=/^(?:next|previous|last|current|latest)$/.test(key)?key:number(key,999);
      if(!ref)return null;
      if(edits.length){
        const repair=edits[0].replace(/ instead$/,'').replace(/^(?:the )?(?:segment )?(visit|wick touch|close crossing|gap) /,(_,kind)=>kind===event[2]?'':'invalid ');
        if(/^segment /.test(repair))return null;
        ref=number(repair,999);
      }
      return ref?'show '+ref+' segment '+event[2]:null;
    }
    if(edits.length)return null;
    const around=/^what happened (?:just |immediately |right )?(before|after) (?:the|that|this) segment (visit|wick touch|close crossing)$/.exec(q);
    if(around)return 'what happened '+around[1]+' that segment '+around[2];
    const nav=/^(?:show|read|review|what about|explain)(?: me)? (?:the )?(next|previous) segment(?: reactions)?$/.exec(q);
    if(nav)return 'show the '+nav[1]+' segment';
    if(/^how (?:do|did) you (?:count|group) (?:the )?segment visits$/.test(q))return 'how did you count visits';
    if(/^which segment visits (?:changed sides|crossed sides)$/.test(q))return 'which visits changed sides';
    if(/^which segment visits (?:remained|stayed) on the same side$/.test(q))return 'which visits stayed on the same side';
    if(/^which segment visits (?:are|were) (?:uncertain|inconclusive)$/.test(q))return 'which visits are uncertain';
    if(/^(?:which segment visit lasted (?:the )?longest|show (?:me )?the longest segment visit)$/.test(q))return 'which visit lasted longest';
    if(/^(?:(?:compare|review) (?:the |my )?(?:last |latest )?trend(?: line)? (?:edits|changes)|what changed (?:in|after) (?:the |my )?(?:last |latest )?trend(?: line)? edit)$/.test(q))return 'compare trend edits';
    if(/^compare (?:this |my |the )?(?:current )?trend(?: line)?(?: preview)? (?:with|to|against) (?:the )?original(?: trend line| preview)?$/.test(q))return 'compare trend with original';
    const changed=/^(?:(?:show|read|list)(?: me)? (?:the )?changed (touches|closes|crossings) (?:for|on|in) (?:the |this )?trend(?: line)?(?: preview)?|which (touches|closes|crossings) changed (?:after|in) (?:the |this |my )?trend(?: line)? edit)$/.exec(q);
    if(changed)return 'show changed '+(changed[1]||changed[2]);
    const step=/^(?:read|show|inspect|explain|what about)(?: me)? (?:the )?(next|previous) changed candle(?: (?:in|for) (?:the |this )?trend(?: line)?(?: comparison)?)?$/.exec(q);
    return step?step[1]+' changed candle':null;
  }
  function routeSpeech(text){
    const examplePreview=spokenExamplePreview(text);if(examplePreview)return examplePreview;
    const examples=spokenExamples(text);if(examples)return examples;
    const timing=spokenTiming(text);if(timing)return timing;
    const dataCheck=spokenDataCheck(text);if(dataCheck)return dataCheck;
    const strategy=spokenStrategyEvidence(text);if(strategy)return strategy;
    const evidence=spokenEvidence(text);if(evidence)return evidence;
    const scan=spokenScan(text);
    if(scan)return scan;
    if(/^reverse the order of the compared events[.!]?$/i.test(text))return spokenMarkedEvents(text)||text;
    if(guardedRead(text)){
      // Only these complete read-only questions can use otherwise guarded words.
      if(/\bshare the same point[.!?]?$/i.test(text))return spokenOutcomeReview(exactRead(text))||text;
      if(/\bapproved (?:de mand|demand|sup ply|supply) zone(?: re[ -]?tests?)?[.!?]?$/i.test(text))return spokenZoneReview(text)||text;
      return text;
    }
    const recovery=spokenChartRecovery(text);if(recovery)return recovery;
    const sequence=spokenSequence(text);if(sequence)return sequence;
    const trendReview=spokenTrendReview(text);if(trendReview)return trendReview;
    const inspection=spokenDrawingInspection(text);if(inspection)return inspection;
    const marked=spokenMarkedEvents(text);if(marked)return marked;
    const zones=spokenZoneReview(text);if(zones)return zones;
    const plan=spokenPlanReview(text);if(plan)return plan;
    const simulation=spokenConflictPreview(text);if(simulation)return simulation;
    const corrected=chartCorrection(text);if(corrected)return corrected;
    const revisionEdit=eventRevision(text);if(revisionEdit)return revisionEdit;
    const event=spokenMatchEvent(text);if(event)return event;
    const boxFollow=spokenBoxFollowup(text);if(boxFollow)return boxFollow;
    const matchReview=spokenMatchReview(text);if(matchReview)return matchReview;
    const review=spokenCandleReview(text);if(review)return review;
    const conflict=spokenConflict(text);if(conflict)return conflict;
    const extremes=spokenExtremes(text);if(extremes)return extremes;
    const points=spokenTrendPoints(text);if(points)return points;
    const windows=correctedDrawingWindows(text);if(windows)return windows;
    const candle=spokenCandleTrial(text);if(candle)return candle;
    const options=spokenScanOptions(text);if(options)return options;
    const recall=spokenScanRecall(text);if(recall)return recall;
    const revision=spokenScanRevision(text);if(revision)return revision;
    const screen=spokenScreenTrial(text);if(screen)return screen;
    const fibEdit=spokenFibAlternative(text);if(fibEdit)return fibEdit;
    const fibTrial=spokenFibTrial(text);if(fibTrial)return fibTrial;
    const panel=spokenPanel(text);if(panel)return panel;
    const edit=spokenEdit(text);if(edit)return edit;
    // Never commit a partial code expansion if the rest of the utterance
    // isn't a chart request. In particular, don't rewrite quoted commands.
    const exact=exactRead(text);
    const outcome=!/[\r\n]/.test(text)&&spokenOutcomeReview(exact);
    if(outcome)return outcome;
    if(/\b(?:maybe|perhaps|roughly|about|around|or|instead|actually|sorry|i meant)\b/i.test(text))return text;
    const structured=(!/[\r\n]/.test(text)&&spokenRange(exact))||spokenHistory(exact,text)||spokenPreview(exact)||spokenFib(exact)||spokenComparison(exact)||spokenDrawings(exact,text);
    if(structured)return structured;
    if(/\d(?:\s+|[.,])\d|\b(?:for|fore|fife|won) (?:minutes?|hours?)\b|\b(?:to|too) hundred (?!please\b)/i.test(text))return text;
    // The task parser accepts the direct verb for these conversational lead-ins.
    const request=text.replace(/^(\s*(?:(?:hey )?saturn[,!]? )?)(?:(?:can|could) we|let['’]s) /i,'$1');
    // CODED only changes a suffix. It cannot create a chart opening verb,
    // a repairable verb, or a bare market at the beginning of a sentence.
    const direct=OPEN.exec(request),accent=!direct&&VERB.exec(request);
    if(!direct&&!accent&&!(request===text&&SHORT_MARKET.test(request)))return text;
    const candidate=coded(request);
    if(!direct&&!accent)return SHORT_FRAME.test(candidate)?candidate:text;
    const outVerb=direct?candidate:verbFix(candidate,accent);
    if(!outVerb)return text;
    const opening=direct||OPEN.exec(outVerb);
    if(!opening)return text;
    const repaired=repair(outVerb,opening[1].toLowerCase().replace(/(?:'s| is)$/,''));
    if(!repaired)return text;
    const out=coded(repaired);
    if(request!==text&&out===request&&!TARGET.test(out))return text;
    return GUARD.test(out)?text:out;
  }
  // complete as said, although the last word usually promises more ("on", "in")
  const COMPLETE=/^(?:(?:hey )?saturn,? )?(?:(?:can|could|would) you )?(?:please )?(?:(?:turn|switch) (?:(?:the )?(?:markup|grid|crosshair|volume|sound|alerts|news|levels|sessions|bid ask lines)|it|that|them) (?:back )?on|(?:turn|switch) (?:back )?on (?:the )?(?:markup|grid|crosshair|volume|sound|alerts|news|levels|sessions)|zoom (?:back |right )?in(?: (?:a bit|more|again))?|what am i looking at|where are we at|what can you help me with|is (?:the )?(?:markup|grid|crosshair|volume|sound) on|are (?:the )?(?:alerts|news|levels|sessions) on)[.!?]?$/i;
  // Terminal prepositions otherwise trigger the live "Go on" pause. Only
  // complete readbacks can take this shortcut, never an unfinished target.
  const READBACK_END=/^(?:(?:hey )?saturn,? )?(?:(?:can|could|would) you tell me )?(?:(?:what|which) (?:panel|chart|market|symbol|interval|time ?frame) (?:(?:am i|are we|is this|is that) on|did i ask for|are you waiting for)|where did (?:that|this) (?:value|price|number|level) come from|what (?:is|was) (?:that|this) (?:level|number|calculation|reading) based on)[.?!]?$/i;
  const complete=(text)=>typeof text==='string'&&text.length<=180&&(COMPLETE.test(text.trim())||READBACK_END.test(text.trim())||!!spokenCoach(text));
  const api=Object.freeze({fix,complete,spokenCoach,spokenLibrary});
  if(typeof module==='object'&&module.exports)module.exports=api;else root.AureumSaturnVoice=api;
})(typeof window==='undefined'?globalThis:window);
