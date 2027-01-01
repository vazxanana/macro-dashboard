/* Saturn's chart planner (batch 124): one message that asks for several things on the chart becomes one plan. The words are read into
   typed parts, never into fixed sentences, so the order and the phrasing are free; what is not understood is asked about or named, never
   dropped. Every part is worked out from closed candles only, shown as a preview with its evidence, and drawn after approval with the
   chart's own drawing tools, so each piece stays editable. Each step is checked on the page; a failed step keeps the rest of the plan.
   Display only: nothing here places, changes or closes an order. The pure parts (parse, revise, detect) run in tests without a page. */
(function(root){
  'use strict';
  // ---------------------------------------------------------------- words
  const ONES={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19},
    TENS={twenty:20,thirty:30,forty:40,fourty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
  const CONFUSED={30:13,40:14,50:15,60:16,70:17,80:18,90:19,13:30,14:40,15:50,16:60,17:70,18:80,19:90};
  const NW='(?:'+Object.keys(ONES).concat(Object.keys(TENS)).join('|')+')';
  function spokenNumbers(q){
    const small=w=>{const p=w.split(/[ -]+/);let n=0;for(const x of p)n+=ONES[x]||TENS[x]||0;return n;};
    // "two hundred", "one hundred and twenty", "fifty five"; a marker (~) remembers that the number was a word
    q=q.replace(new RegExp('\\b(?:(a|'+NW+') )?hundred(?: and)?(?: ('+NW+'(?:[ -]'+NW+')?))?\\b','g'),(all,h,rest)=>'~'+((h&&h!=='a'?small(h):1)*100+(rest?small(rest):0)));
    q=q.replace(new RegExp('\\b('+Object.keys(TENS).join('|')+')[ -]('+Object.keys(ONES).slice(0,9).join('|')+')\\b','g'),(a,t,o)=>'~'+(TENS[t]+ONES[o]));
    // "one" and "two" are often no number ("the slow one"): they count before a unit or a thing that is counted
    q=q.replace(/\bone\b(?! (?:hours?|minutes?|mins?|hrs?|days?|hundred|point|percent|h\b|m\b))/g,'1one');
    q=q.replace(new RegExp('\\b'+NW+'\\b','g'),w=>'~'+(ONES[w]||TENS[w]));
    q=q.replace(/~(\d+) point ~?(\d+)/g,'~$1.$2').replace(/1one/g,'one');
    return q;
  }
  const VOCAB='demand supply zone zones resistance support fibonacci retracement yesterday previous trendline trendlines highlight crosses crossovers crossover crossing crossings nasdaq average averages exponential london confluence confluences candles bollinger session sessions highs silver bitcoin daily asian trend lines rectangle swing minute minutes hourly above below levels tokyo asia'.split(' ');
  const KNOWN=new Set(('about after again along also always another anything around because before being between bigger both bring chart charts check clean clear could course current daily draws drawn every exactly final first follow found given gives going great green having latest layout light lines little looks lower market marks maybe might month morning needs never newest nearest nothing other over panel place plain please price prices quick quickly range ranges ready really right screen second setup shall should since simple small smaller sorry start still stuff thank thanks their there these thing things think those three through today together tonight touch trade trader trades trading under until using value visible wanna want weekly where which while whole without would write yellow your zoom supplied supplies demanded demands crossed session sessions closed closes close closing candle hours hour minutes supporting resistances averaged levelled leveled leaves leave below love lover even eleven').split(' ').concat(VOCAB));
  function distance(a,b){
    const d=Array.from({length:a.length+1},(_,i)=>[i]);for(let j=1;j<=b.length;j++)d[0][j]=j;
    for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
      d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
      if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
    }
    return d[a.length][b.length];
  }
  const nearWords=new Map(),SHORT='high highs trend vwap macd york box week line lines last zone zones ema emas rsi fib fibs with show draw gold silver supply demand candle candles and add asia new hull'.split(' ');
  function repair(w){
    if(w.length<3||KNOWN.has(w)||STOP.has(w)||SHORT.includes(w)||!/^[a-z]+$/.test(w))return w;
    // a short word is only repaired when two letters changed places, or one is missing from a trading word
    if(w.length<5){
      const letters=[...w].sort().join('');
      return SHORT.find(v=>v.length===w.length&&[...v].sort().join('')===letters&&distance(w,v)===1)||(w.length===4?SHORT.find(v=>v.length===5&&distance(w,v)===1&&v[0]===w[0]):w==='hul'?'hull':'')||w;
    }
    if(nearWords.has(w))return nearWords.get(w);
    if(w.length===6&&!PAIRS.has(w)){const L=[...w].sort().join(''),k=[...PAIRS].find(v=>[...v].sort().join('')===L&&distance(w,v)===1);if(k){nearWords.set(w,k);return k;}}
    let best=w,least=w.length>=7?3:2;
    for(const v of VOCAB)if(Math.abs(v.length-w.length)<least&&(v[0]===w[0]||v[1]===w[0])){const n=distance(w,v);if(n<least){least=n;best=v;}}
    if(nearWords.size>400)nearWords.clear();
    nearWords.set(w,best);return best;
  }
  function normal(text){
    let q=String(text||'').toLowerCase().replace(/[’‘`´]/g,"'").replace(/[“”"]/g,' ').replace(/\s+[-–—]+\s+|—/g,' , ').replace(/\s+/g,' ').trim();
    q=q.replace(/\b(?:u+h+m*|u+m+|e+r+m*|hmm+)\b[,.]?/g,' ').replace(/\b(?:you know|i guess|kind of|sort of|like)\b(?=,| um| uh)/g,' ');
    // letters said one by one, and what speech recognition writes for them
    q=q.replace(/\b(?:are|our|r|ar|or)[ .-]?(?:s|es|ess)[ .-]?(?:i|eye)\b\.?/g,'rsi').replace(/\b(?:e|ee)[ .-]?(?:m|em)[ .-]?(?:a|ay|eh)(?='?s\b|s\b|\b)\.?/g,'ema').replace(/\b(?:s|es|ess)[ .-]?(?:m|em)[ .-]?(?:a|ay|eh)(?='?s\b|s\b|\b)\.?/g,'sma')
      .replace(/\bm[ .-]?a[ .-]?c[ .-]?d\b\.?|\bmac ?d(?:ee)?\b|\bmack ?d(?:ee)?\b/g,'macd').replace(/\b(?:v|vee|vi)[ .-]?wap\b|\bv w a p\b/g,'vwap').replace(/\ba[ .]t[ .]r\b\.?/g,'atr')
      .replace(/\bemma(?='?s?\b)/g,'ema').replace(/\b(?:eam|mea|emaa|eema)(s?)\b/g,'ema$1').replace(/\b(?:ris|rsii|rssi)\b/g,'rsi').replace(/\bfbi\b/g,'fib')
      .replace(/\bfib(?:bon|on|en|in|o)?[ -]?a?[ -]?(?:n?acc?h?i|nacci|naci|natchi)\b/g,'fibonacci').replace(/\bphoebe ?(?:nachi|natchi)\b/g,'fibonacci')
      .replace(/\b(?:the )?man(?:d)? zone/g,'demand zone').replace(/\bdemand(?:s)? (?:soon|own|zoom)\b/g,'demand zone').replace(/\bsupply (?:soon|son|own|zoom)\b/g,'supply zone').replace(/\btrend (?:lion|lying|land|lane)s?\b/g,'trend line')
      .replace(/\b(?:nas|naz)[ -]?da[cqk]+\b|\bnas ?dag\b/g,'nasdaq').replace(/\byes(?:ter| to|to|ter ?)days?\b/g,m=>/s$/.test(m)&&!/ys$/.test(m)?"yesterday's":m.replace(/yes(?: ?to|ter|ter )day/,'yesterday'));
    q=q.replace(/\bh[ -]?(?:one)\b/g,'h1').replace(/\bh[ -]?four\b/g,'h4').replace(/\bm[ -]?fifteen\b/g,'m15').replace(/\bm[ -]?five\b/g,'m5').replace(/\bm[ -]?thirty\b/g,'m30').replace(/\bhalf[ -]?(?:an )?hour(?:ly)?\b/g,'30 minutes');
    // names that end in a number word, before the numbers are read: "s and p five hundred thirty minute" is the 30-minute S&P
    q=q.replace(/\b(s ?(?:&|and) ?p|spx|us) five hundred\b/g,'spx500').replace(/\b(nasdaq|us|nas) (?:one |a )?hundred\b/g,'nas100').replace(/\b(?:dow(?: jones)?|us) thirty\b(?! min)/g,'us30');
    q=q.replace(/\b(?:maximums?|highest(?: price| point)?|max(?= (?:and|&|\/|or) min))\b/g,'high').replace(/\b(?:minimums?|lowest(?: price| point)?|(high (?:and|&|\/|or) )min)\b/g,(m,a)=>(a||'')+'low');
    q=q.replace(/\b(?:all|the|of|both|these|those) (?:two|three|four|five|2|3|4|5)(?= (?:please|of|on|together|at|thanks)\b|[.,!?]|$)/g,'all').replace(/\b(?:outline|frame in|enclose|wrap)\b/g,'box');
    q=q.replace(/\bs p five hundred\b/g,'spx500').replace(/\bu s thirty\b/g,'us30').replace(/\b(?:a )?(?:couple|pair)(?: of)? (?=(?:\w+ ){0,2}(?:zones?|areas?|trend|demand|supply|boxes))/g,'two ')
      .replace(/\b(ema|sma|wma|hma|rsi|atr|adx|cci)(\d)/g,'$1 $2').replace(/\b(\d+)x (?=[a-z])/g,'$1 ').replace(/\bwks?\b/g,m=>m==='wk'?'week':'weeks').replace(/\b(?:yday|yest|ystd|ystday)\b/g,'yesterday')
      .replace(/([\da-z])-(periods?|days?|bars?|candles?|minutes?|mins?|hours?)\b/g,'$1 $2');
    q=q.replace(/\bvolume weighted average(?: price)?\b/g,'vwap').replace(/\bzones? (supply|demand)\b(?! and (?!~?\d|two|three|four|one)| ?[&\/])/g,'$1 zone').replace(/\b(?:goes |go |moves? )?up (?=over |above |through )/g,'').replace(/\b(?:goes |go |moves? )?down (?=under |below |beneath )/g,'');
    q=q.replace(/\b(?:leave|keep) (?:the |my )?(?:time ?frame|chart|market)(?: and (?:the )?(?:time ?frame|market))? (?:alone|as (?:it )?is|as they are|where it is)\b/g,' ');
    { const L=[...q.matchAll(/(?:^|\s)(\d)[.)] (?=\S)/g)];if(L.length>1&&L.every((m,i)=>+m[1]===i+1))q=q.replace(/(^|\s)\d[.)] (?=\S)/g,'$1, '); }   // a numbered list
    q=spokenNumbers(q).replace(/\b(candles?|bars?) last ~?(\d+)\b/g,'last $2 $1')
      .replace(/\b(panel|pane|chart) (?:number )?one\b/g,'$1 1');
    q=q.replace(/[a-z]+/g,repair);
    q=q.replace(/\bgreater than\b|\bhigher than\b|\bmore than\b|\bbigger than\b|\bin excess of\b|\bexceeds?\b|\bexceeding\b/g,'above').replace(/\bless than\b|\blower than\b|\bsmaller than\b|\bbeneath\b|\bunderneath\b/g,'below').replace(/>=?/g,' above ').replace(/<=?/g,' below ');
    q=q.replace(/(\d),(\d{3})\b(?!,\d{2}\b)/g,'$1$2').replace(/(\d)-(?=\d)/g,'$1/').replace(/\$/g,' ');
    return q.replace(/\s+/g,' ').trim();
  }
  // ---------------------------------------------------------------- markets and timeframes
  const MARKETS=[['nas100','nasdaq(?: ~?100)?|nas ?100|nas|nq|us ?100|ustec|us ?tech ?100'],['spx500','s ?& ?p(?: ?500)?|s and p(?: ?500)?|spx(?: ?500)?|sp ?500|us ?500|es'],['us30','dow(?: jones)?(?: ?30)?|us ?30|ym'],
    ['us2000','russell(?: ?2000)?|us ?2000'],['de40','dax(?: ?40)?|de ?40|ger ?40'],['uk100','ftse(?: ?100)?|uk ?100'],['jp225','nikkei(?: ?225)?|jp ?225'],['xau','gold|xau ?/?(?:usd)?|gc'],['xag','silver|xag ?/?(?:usd)?'],
    ['wtico','wti|crude(?: oil)?|oil'],['bco','brent(?: oil)?'],['natgas','nat(?:ural)? ?gas'],['btc','btc ?/?(?:usdt?)?|bitcoin'],['eth','eth ?/?(?:usdt?)?|ether(?:eum)?'],['sol','solana'],['xrp','xrp'],
    ['eurjpy','euro[ -]?yen'],['eurusd','euro[ -]?dollar|eu|fiber|euro(?! ?zone)'],['gbpusd','(?:pound|sterling)[ -]?dollar|cable|gu'],['usdjpy','dollar[ -]?yen|uj'],['gbpjpy','pound[ -]?yen|gj'],['eurjpy','euro[ -]?yen'],['audusd','aussie(?:[ -]?dollar)?'],['nzdusd','kiwi(?:[ -]?dollar)?'],['usdcad','dollar[ -]?cad|loonie'],['usdchf','dollar[ -]?swiss|swissy']];
  const CCY='eur|gbp|aud|nzd|usd|cad|chf|jpy',PAIRS=new Set('eurusd gbpusd audusd nzdusd usdjpy usdcad usdchf eurgbp eurjpy eurchf euraud eurcad eurnzd gbpjpy gbpchf gbpaud gbpcad gbpnzd audjpy audnzd audcad audchf nzdjpy nzdcad nzdchf cadjpy cadchf chfjpy'.split(' '));
  const MARKET_RE=MARKETS.map(([k,s])=>[k,new RegExp('^(?:'+s+")(?:'s)?(?![a-z0-9])")]);
  const FRAME_SEC={'1m':60,'2m':120,'3m':180,'5m':300,'10m':600,'15m':900,'30m':1800,'1h':3600,'2h':7200,'3h':10800,'4h':14400,'6h':21600,'8h':28800,'12h':43200,'1d':86400,'1w':604800};
  const frameId=(n,u)=>{const id=(u==='m'&&n===60?'1':u==='m'&&n===240?'4':n)+(u==='m'&&(n===60||n===240)?'h':u);return FRAME_SEC[id]?id:null;};
  // ---------------------------------------------------------------- the lexer: each rule reads one typed part from the start of the text
  const N='~?\\d+(?:\\.\\d+)?',HL="(?:highs?|lows?|hi|lo|hl|h/l|extremes?|extremities|levels?|range|top|bottom|tops|bottoms|peak|trough|topped(?: out)?|bottomed(?: out)?|peaked|troughed)";
  const RULES=[
    ['order',/^(?:(?:then |and )?(?:buy|sell|short|long)(?= (?:it|now|at|if|when|the|there|on|a|one|~?\d|gold|nas|for|me|with|here|from|limit|stop|market|some|half|quarter|~)\b|[.!?,]|$)|(?:place|open|enter|execute|submit|put(?: in)?|take|close|send)(?: me)? (?:a |an |the |my |any )?(?:(?:live|limit|market|buy|sell|long|short|stop|new|small|quick|pending|~?\d+(?:\.\d+)?(?: lots?)?)[ -])*(?:orders?|trades?|positions?|longs?|shorts?|buys?|sells?)\b|go (?:long|short)\b|(?:move|set|put|trail)(?: my| the| a)? (?:stop|sl|tp|take profit|stop loss)\b(?: loss)?)/],
    ['alert',/^(?:(?:alert|notify|ping|warn|text|message) me\b|tell me (?:when|if|once|as soon)\b(?! (?:it|they|any|these|those|the levels)(?: of (?:them|it))?(?: all)? (?:lines?|overlaps?|match|meets?|agrees?|coincides?|stacks?|clusters?|comes? together))|(?:set|add|create|make|put)(?: up)?(?: an?| the)? (?:price )?(?:alerts?|alarms?)\b|alerts?\b|alarms?\b|let me know when)/],
    ['usual',/^(?:my|the)? ?(?:usual|normal|regular|own|favou?rite) (?:pair of )?(?:emas?|smas?|averages?|moving averages?|indicators?|set-?ups?)\b/],
    ['golden',/^(?:golden|death) cross(?:es)?\b/],
    ['fix',/^(?:no,? wait|no,? sorry|sorry,? no|wait,? no|actually,? no|no,? actually|i mean(?:t)?|make (?:that|it)|scratch that|correction|or rather|no,? i mean(?:t)?|no,? make (?:that|it)|sorry|wait|actually|rather|no,? (?:hang|hold) on|(?:hang|hold) on|no(?= ~?\d))\b[, ]*(?:i mean(?:t)?|make (?:that|it))?/],
    ['neg',/^(?:without|no|not|don't (?:add|draw|show|mark|want|need|put|plot|include)|do not (?:add|draw|show|mark|want|need|put|plot|include)|except(?: for)?|skip|minus|excluding|leave out|forget|scrap|ditch|nothing (?:on|from|for|about))\b/],
    ['zone',/^zones? where (?:the )?(buyers|sellers)(?: (?:are|sit|wait|come in|step in))?\b/,m=>({side:m[1][0]==='b'?'demand':'supply'})],
    ['pdhl',/^(?:pdhs?(?: ?(?:and|&|\/|,|\+|plus)? ?(?:the )?pdls?)?|pdls?(?: ?(?:and|&|\/|,|\+)? ?(?:the )?pdhs?)?|pd ?h ?\/ ?l|pd levels)\b/],
    ['pwhl',/^(?:pwhs?(?: ?(?:and|&|\/|,|\+|plus)? ?(?:the )?pwls?)?|pwls?(?: ?(?:and|&|\/|,|\+)? ?(?:the )?pwhs?)?|pw ?h ?\/ ?l)\b/],
    ['period',/^(?:yesterdays?(?:'s?)?|(?:the )?(?:day|session) before(?: today)?(?:'s)?|(?:prior|previous|prev|last|past)[ -](?:trading[ -]|full[ -])?day(?:'s|s'?)?(?! chart))(?![a-z])/,()=>({of:'day'})],
    ['period',/^(?:prior|previous|prev|last|past)[ -](?:trading[ -])?week(?:'s|s'?|ly)?(?![a-z])/,()=>({of:'week'})],
    ['period',/^today(?:'s|s)?(?![a-z])/,()=>({of:'today'})],
    ['nyday',/^(?:new york|ny|exchange|5 ?pm|17:00)[ -](?:close|day|days|trading days?|day boundary|closes)\b/],
    ['session',/^(?:the )?(asian?|asia|tokyo|london|european?|new york|ny|us|american)(?:'s)?(?: (?:session|market|kill ?zone|trading hours|hours))?(?:'s|s'?)?(?=[ ,.;!?]|$)/,m=>({name:/^(?:asia|tokyo)/.test(m[1])?'asia':/^(?:lon|eur)/.test(m[1])?'london':'ny'})],
    ['sr',/^(?:supports?(?: levels?| lines?)? ?(?:and|&|\/|\+|,|n|or|with)? ?(?:the )?resistances?|resistances?(?: levels?| lines?)? ?(?:and|&|\/|\+|,|n|or|with)? ?(?:the )?supports?|s ?\/ ?r|s ?& ?r|s ?n ?r|s and r|snr|sr|key (?:levels?|areas?)|major levels?)\b(?: (?:levels?|lines?|zones?|areas?))?/,()=>({side:'both'})],
    ['sr',/^(supports?|resistances?)\b(?: (?:levels?|lines?|zones?|areas?))?/,m=>({side:m[1][0]==='s'?'support':'resistance'})],
    ['zone',/^(?:s ?& ?d|s ?\/ ?d|snd|s and d|supply(?: zones?| areas?)? ?(?:and|&|\/|\+|,|n|or|with|as well as|plus)? ?(?:the |a |an |one )?(?:(?:latest|newest|last|nearest|fresh) )?demand|demand(?: zones?| areas?)? ?(?:and|&|\/|\+|,|n|or|with|as well as|plus)? ?(?:the |a |an |one )?(?:(?:latest|newest|last|nearest|fresh) )?supply)\b(?: (?:zones?|areas?|levels?|boxes))?/,()=>({side:'both'})],
    ['zone',/^(demand|supply|buy(?:ing|er|ers|er's)?(?= (?:zones?|areas?))|sell(?:ing|er|ers|er's)?(?= (?:zones?|areas?)))\b(?: (?:zones?|areas?|levels?|box(?:es)?|blocks?))?/,m=>({side:/^[db]/.test(m[1])?'demand':'supply'})],
    ['zone',/^zones?\b(?: of (demand|supply)\b)?/,m=>({side:m[1]||'any'})],
    ['trend',/^(?:(up|down)?-?(?:trend)[ -]?lines?|(?:rising|falling|ascending|descending|diagonal) lines?|diagonals?|tls?|lines? (?:of|for) (?:the )?trends?|lines? trends?)\b/,m=>({side:m[1]==='up'||/^(?:ris|asc)/.test(m[0])?'up':m[1]==='down'||/^(?:fall|desc)/.test(m[0])?'down':'any'})],
    ['fib',/^(?:(?:fibonacci|fibo|fib)s?(?: (?:retracements?|retrace|levels?|lines?|tool|drawing|grid|pullback))*|retracements?(?: levels?)?|golden (?:pocket|zone))\b(?: (?:levels?|of|from|on|over|across)? ?(?:the )?(?:last|latest|recent|current|most recent|previous) (?:big |major |main )?(?:swing|leg|move|movement|impulse|push|wave|rally|drop)s?(?: (?:high|low)s? (?:to|and) (?:swing )?(?:high|low)s?)?)?/],
    ['cross',/^cross-?unders?\b/,()=>({dir:'down'})],
    ['cross',/^(?:cross(?:es|ed|ing|ings|over|overs|-overs?)?|x-?overs?)\b(?: (?:each other|one another))?(?: (?:to )?(?:the )?(up(?:wards?|side)?|down(?:wards?|side)?)\b)?/,m=>({dir:m[1]?m[1].startsWith('up')?'up':'down':null})],
    ['cut2',/^(?:cuts?|cutting|pass(?:es|ing)?|flips?|pierces?)\b(?: (?:through|over|across))?/],
    ['dir',/^(?:bullish|bearish|upside|downside|upward|downward)\b/,m=>({dir:/^(?:bull|up)/.test(m[0])?'up':'down'})],
    ['ma',/^(?:exponential (?:(?:moving )?averages?|mas?)|(?:moving )?averages? exponentials?|emas?|exponentials?)\b/,()=>({type:'ema'})],
    ['ma',/^(?:simple (?:(?:moving )?averages?|mas?)|smas?)\b/,()=>({type:'sma'})],
    ['ma',/^(?:weighted (?:moving )?averages?|wmas?)\b/,()=>({type:'wma'})],
    ['ma',/^(?:hull (?:moving )?averages?|hmas?|hull)\b/,()=>({type:'hma'})],
    ['ma',/^(?:moving averages?|averages?|mas?)\b/,()=>({type:'sma',loose:true})],
    ['rsi',/^(?:rsi|relative strength(?: index)?)(?:'s)?(?: (?:indicator|oscillator|line|value|reading))?\b/],
    ['ind',/^(macd|vwap|atr|average true range|bollingers?(?: bands?)?|bands(?= ?[(,.]|$)|bbands?|bbs?|stoch(?:astics?|astic oscillator)?|adx|super ?trend|ichimoku(?: cloud)?|keltner(?: channels?)?|donchian(?: channels?)?|obv|cci)\b(?: (?:indicator|bands?|line))?/,m=>({type:/^(?:atr|average)/.test(m[1])?'atr':/^b/.test(m[1])?'bb':/^st/.test(m[1])?'stoch':/^su/.test(m[1])?'st':/^ich/.test(m[1])?'ichi':/^kel/.test(m[1])?'kc':/^don/.test(m[1])?'donch':m[1]})],
    ['confluence',/^(?:confluences?(?: (?:zones?|areas?|levels?|points?))?|overlaps?|overlapp?ing(?: areas?| zones?)?|(?:line|lines|lining|stack|stacks) up|coincid(?:es?|ing)|match(?:es|ing)? up|comes? together|where (?:they|it|these|everything|those|the levels|all of (?:them|it|that))(?: all)? (?:meets?|agrees?|overlaps?|lines? up|stacks?(?: up)?|clusters?|coincides?))\b/],
    ['lastn',new RegExp('^(?:(?:last|past|previous|recent|final|latest|most recent) (?=~?\\d)|(?:candles?|bars?) last (?=~?\\d)|(?=~?\\d[\\d.]* (?:last|past|previous|recent|latest)))('+N+') (?:last |past |previous |recent |latest )?(?:closed |completed |hourly )?(?:candles?|bars?|candlesticks?|sticks?)\\b'),m=>({n:m[1]})],
    ['box',/^(?:box|boxes|boxed|rectangle|square)\b/],
    ['frame',/^(?:h ?(1|2|3|4|6|8|12)|~?(\d+)[ -]?(?:hours?|hrs?|h|hourly)|hours?|hourly)\b(?: ?(?:chart|time ?frame|tf|candles?))?/,m=>{const id=frameId(+(m[1]||m[2]||1),'h');return id&&{id,chart:/chart/.test(m[0])};}],
    ['frame',/^(?:m ?(1|2|3|5|10|15|30)|~?(\d+)[ -]?(?:minutes?|mins?|m))\b(?: ?(?:chart|time ?frame|tf|candles?))?/,m=>{const id=frameId(+(m[1]||m[2]),'m');return id&&{id,chart:/chart/.test(m[0])};}],
    ['frame',/^(?:daily|d1|1d|day)(?= (?:chart|time ?frame|tf|demand|supply|support|resistance|s\/r|zones?|trend|fib|levels?)\b|[.!?,)]|$| (?:and|with|for|plus)\b| \+)(?: ?(?:chart|time ?frame|tf))?/,m=>m[0]==='day'?null:{id:'1d',chart:/chart/.test(m[0])}],
    ['frame',/^~?1 ?days?\b(?: ?(?:chart|time ?frame|tf|candles?))?/,m=>({id:'1d',chart:/chart/.test(m[0])})],
    ['frame',/^(?:weekly|w1|1w)(?= (?:chart|time ?frame|tf|demand|supply|support|resistance|s\/r|zones?|trend|fib|levels?|and|plus)\b|[.!?,)]|$)(?: ?(?:chart|time ?frame|tf))?/,m=>({id:'1w',chart:/chart/.test(m[0])})],
    ['panel',/^(?:panel|chart|pane) (?:number )?~?([1-4])\b(?! ?(?:days?|hours?|h\b|m\b|min))|^(?:the )?(first|second|third|fourth|left|right) (?:panel|chart|pane)\b/,m=>({n:m[1]?+m[1]:{first:1,left:1,second:2,right:2,third:3,fourth:4}[m[2]]})],
    ['hl',new RegExp('^'+HL+"(?: ?(?:and|&|/|\\+|,|to|-|plus|then|n)? ?(?:the |its )?"+HL+')*(?![a-z0-9])')],
    ['op',/^(above|below|over|under|up|exceeding|past)\b/,m=>({op:/^(?:below|under)/.test(m[1])?'below':'above'})],
    ['between',/^between\b/],
    ['or',/^(?:or|either)\b/],
    ['mod',/^(latest|newest|most recent|recent|last|nearest|closest|near|freshest|fresh|untested|unmitigated|untouched|strongest|best|clean(?:est)?)\b/,m=>({mod:/^(?:near|clos)/.test(m[1])?'nearest':/^(?:fresh|unt|unm)/.test(m[1])?'fresh':/^(?:strong|best)/.test(m[1])?'strongest':'latest'})],
    ['when',/^(?:when(?:ever)?|if|while|where|only|as long as|provided|filtered?(?: by)?|with|but)\b/],
    ['num',new RegExp('^('+N+')(?:st|nd|rd|th)?(?![a-z0-9])'),m=>({n:m[1]})],
  ];
  // ordinary words that ask for nothing on their own
  const STOP=new Set(("a an the and & then also plus too as well i i'm im i'd i'll me my mine we us our you your it its it's is are be was were been am this that these those there here to of on in at for from by into onto up out off with so just now please pls plz can could would will shall should may might must do does did done have has had want wants wanted need needs like love prefer let lets let's get got give gives gimme go going goes take make makes made put puts throw chuck slap drop drops pop stick mark marks marked marking draw draws drawn drawing drawings show shows shown showing see seen look looks looking looked display plot plots plotted add adds added adding include including highlight highlights highlighted flag flags flagged circle label labels spot find finds identify detect pull bring load open switch change set setup set-up apply run build create prepare use using need sketch overlay overlaid insert place chart charts screen graph candle candles bar bars price prices line lines level levels area areas marker markers mark-up arrow arrows signal signals spots points point place places period periods length lengths len setting settings value indicator indicators tool tools thing things stuff timeframe time-frame tf time frame frames market instrument symbol panel pane window view all both each every any some one ones other others same new old big bigger small nice nicely neat clean clearly quick quickly fast slow real really very bit little few couple pair main major minor visible current currently active right left hand side again first second third next after before once finally lastly today tonight tomorrow morning evening day days week utc hey hi hello ok okay yo mate bro man dude sir saturn thanks thank cheers kindly good great cool perfect sure yes yeah yep what what's which who how where when why because since while if whether not only even still already together separately everything anything something order please? possible can't don't doing make sure think know tell ask purely alone help try trying plan merci ta danke gracias grazie ty thx oblige oblige overhead plan planning trade trading trader session analysis analyse analyze study work ready prep context reference them they their him her he she over under about around between through during until till against per via like. than latest last recent previous price's market's chart's swing leg move high low zones zone and/or over-lay cross-over confirmation confirm confirms confirmed valid proper properly correct exactly exact also-add my-chart whole complete full entire fully complete me: n w/ w plz. favour favor quickly. momentum trend direction see. area. colour color hold holds sits sitting stays stay reads reading showing gets getting it. come comes happen happens happened occur occurs oh ah nothing else needful that's thats till underneath beneath keep keeps kept stay chance losing track of. outline trigger triggers appears appear equal least equals equal-to is. visible. extra another more most lot simple basic usual standard default available possible needed necessary required important interesting relevant nearby then. next. sorry actually wait mean said say says says. bias idea ideas view. sense cut long short term entry entries exit").split(/\s+/));
  // trading words the planner cannot draw: named in a question, never dropped in silence
  const CANNOT=/^(?:order ?blocks?|obs?|fvgs?|fair value gaps?|imbalances?|liquidity(?: pools?| sweeps?| grabs?)?|volume(?: profile| nodes?)?|vol profile|poc|pivots?(?: points?)?|elliott?(?: waves?)?|gann(?: fan| box)?|harmonics?(?: patterns?)?|wyckoff|wolfe(?: waves?)?|head and shoulders|double (?:tops?|bottoms?)|triangles?|wedges?|flags? pattern|channels?|pitchforks?|market profile|delta|footprint|order ?flow|heat ?map|breaker(?: blocks?)?|divergences?|moon phases?|astrolog\w*|news|calendar|sentiment|cot|seasonality|correlation|dark pools?|options? (?:flow|walls?)|gamma(?: \w+)?|bos|choch|market structure|structure|monthly (?:high|low|open|levels?)[a-z ]*|(?:daily|weekly|midnight|ny|yearly) open|renko|heikin(?:[- ]ashi)?|parabolic sar|psar|aroon|cvd|open interest|patterns?|gaps?|bitcoin dominance)\b/;
  function lex(q){
    const out=[];let i=0,unknown=null;
    while(i<q.length){
      const rest=q.slice(i);
      const gap=/^[\s]+/.exec(rest);if(gap){i+=gap[0].length;continue;}
      if(/^[,;:.!?()\[\]\n•*|=]/.test(rest)){out.push({t:'cut',s:rest[0],i});i++;continue;}
      if(/^(?:and|then|also|plus|&|\+)(?![a-z])/.test(rest)){const m=/^(?:and|then|also|plus|&|\+)/.exec(rest);out.push({t:'and',s:m[0],i});i+=m[0].length;continue;}
      if(/^\//.test(rest)){out.push({t:'slash',s:'/',i});i++;continue;}
      const no=CANNOT.exec(rest);if(no){out.push({t:'cannot',s:no[0].trim(),i});i+=no[0].length;continue;}
      let hit=null;
      const pair=new RegExp('^('+CCY+')[ /-]?('+CCY+')(?![a-z])').exec(rest);
      if(pair&&PAIRS.has(pair[1]+pair[2]))hit={t:'market',k:pair[1]+pair[2],s:pair[0]};
      if(!hit)for(const [k,re] of MARKET_RE){const m=re.exec(rest);if(m){hit={t:'market',k,s:m[0]};break;}}
      if(hit&&hit.k==='spx500'&&hit.s==='es'&&/^es(?:ta|e)/.test(rest))hit=null;
      if(!hit)for(const [t,re,make] of RULES){
        const m=re.exec(rest);if(!m||!m[0])continue;
        const more=make?make(m):{};if(!more)continue;
        hit={t,s:m[0],...more};
        if(typeof hit.n==='string'){hit.spoken=hit.n[0]==='~';hit.n=+hit.n.replace('~','');}
        break;
      }
      if(hit){hit.i=i;out.push(hit);i+=hit.s.length;continue;}
      const w=/^(~?[a-z0-9'&/.%-]*[a-z0-9'%]|.)/.exec(rest)[0],plain=w.replace(/[.']+$/,'').replace(/^~/,'');
      out.push({t:STOP.has(plain)||STOP.has(w)?'stop':'word',s:w,i});i+=w.length;
    }
    return out;
  }
  // "ema fifty no wait fifty five": the last part of the same type is the one that was meant
  // Replace explicit corrections where the original value was attached.
  // Appending a frame at the end can move it from one drawing to another.
  function replaceSpokenSlot(out,T,j,notes){
    const fresh=T[j];
    let end=out.length-1;
    while(end>=0&&out[end].t==='cut'&&/^[,;.]$/.test(out[end].s))end--;
    if(end<0)return -1;
    const prior=out[end];
    const change=(from,to,replacement,last)=>{
      const old=out.slice(from,to+1);
      const label=seq=>seq.map(x=>x.s.replace(/~/g,'')).join(' ');
      const before=label(old),after=label(replacement);
      if(before!==after)notes.push('Correction heard — '+before+' → '+after+'.');
      out.splice(end+1);
      out.splice(from,to-from+1,...replacement.map((x,n)=>({...x,i:old[Math.min(n,old.length-1)].i})));
      return last;
    };
    if(fresh.t==='ma'&&T[j+1]?.t==='num'&&prior.t==='num'){
      const join=x=>x?.t==='slash'||x?.t==='and'&&x.s==='and';
      const pair=end>=3&&out[end-3].t==='ma'&&out[end-2].t==='num'&&join(out[end-1]);
      const two=join(T[j+2])&&T[j+3]?.t==='num';
      if(pair&&two)return change(end-3,end,T.slice(j,j+4),j+3);
      if(out[end-1]?.t==='ma')return change(end-1,end,T.slice(j,j+2),j+1);
    }
    if(fresh.t==='op'&&T[j+1]?.t==='num'&&prior.t==='num'&&out[end-1]?.t==='op')
      return change(end-1,end,T.slice(j,j+2),j+1);
    if(fresh.t==='frame'&&['zone','sr','trend','fib'].includes(prior.t)&&out[end-1]?.t==='frame')
      return change(end-1,end-1,[fresh],j);
    if(fresh.t==='market'&&prior.t==='frame'&&out[end-1]?.t==='market')
      return change(end-1,end-1,[fresh],j);
    if(prior.t==='panel'&&fresh.t==='num'&&Number.isInteger(fresh.n)&&fresh.n>=1&&fresh.n<=4)
      return change(end,end,[{...fresh,t:'panel',s:'panel '+fresh.n}],j);
    if(prior.t===fresh.t&&['frame','market','panel','num','lastn','zone','sr','dir'].includes(prior.t)){
      if(fresh.t==='num'&&/^(?:candles?|bars?|sticks?)$/.test(T[j+1]?.s||''))return -1;
      const value=fresh.t==='frame'&&prior.chart?{...fresh,chart:true}:fresh;
      return change(end,end,[value],j);
    }
    return -1;
  }
  function corrected(T,notes){
    const out=[];
    for(let i=0;i<T.length;i++){
      const x=T[i];
      if(x.t!=='fix'){out.push(x);continue;}
      let j=i+1;while(T[j]&&(T[j].t==='cut'||T[j].t==='stop'||T[j].t==='and'))j++;
      let next=T[j];if(!next)continue;
      const replaced=replaceSpokenSlot(out,T,j,notes);
      if(replaced>=0){i=replaced;continue;}
      if(next.t==='neg'){const a=j+1+(T[j+1]?.t==='stop'?1:0),b=a+1+(['stop','cut'].includes(T[a+1]?.t)?1:0);
        const was=out.findLast(y=>y.t==='zone'||y.t==='sr'),both=T[j+1]?.t==='stop'?T[j+2]:T[j+1];
        if(was&&both&&both.t===was.t&&both.side==='both'&&was.side!=='both'){was.side={demand:'supply',supply:'demand',support:'resistance',resistance:'support'}[was.side];i=T.indexOf(both);continue;}
        if(T[a]&&T[b]&&T[a].t===T[b].t){const k=out.findLastIndex(y=>y.t===T[a].t);if(k>=0)out.splice(k,1);i=a;}continue;}
      if(next.t==='lastn'){const k=out.findLastIndex(y=>y.t==='num');if(k>=0&&out.length-k<3){out.splice(k,1);continue;}}
      if(next.t==='num'||next.t==='lastn'){const at=out.findLastIndex(y=>y.t==='lastn');
        if(at>=0&&out.length-at<6&&/candle|bar|stick/.test(T[j+1]?.s||next.s)){out[at]={...out[at],n:next.n,spoken:next.spoken};i=next.t==='num'?j+1:j;continue;}}
      const kin=(a,b)=>a.t===b.t;
      for(let k=out.length-1;k>=0&&k>=out.length-14;k--)if(kin(out[k],next)){
        // a repeated name with its number ("ema 50 sorry ema 55") goes with the number
        if(next.t==='ma'&&out[k+1]?.t==='num')out.splice(k+1,1);
        else if(next.t==='ma'&&out[k-1]?.t==='num'&&T[j-1]?.t==='num')out.splice(k-1,1);
        else out.splice(k,1);
        break;
      }
    }
    return out;
  }
  function beside(T){
    const near=(i,d)=>{let j=i+d;while(T[j]?.t==='stop'||T[j]?.t==='word')j+=d;return j;},cross=T.some(x=>x.t==='cross'||x.t==='golden');
    T.forEach((x,i)=>{
      // "the 100 simple", "weighted 30"
      if(x.t==='stop'&&x.s==='simple'||x.t==='word'&&x.s==='weighted'){const p=T[i-1]?.t==='stop'&&/^periods?$/.test(T[i-1].s)?i-2:i-1;if(T[p]?.t==='num'||T[i+1]?.t==='num'){x.t='ma';x.type=x.s==='simple'?'sma':'wma';}}
      if(x.t==='cannot'&&x.s==='structure'&&T[i+1]?.s===':')x.t='stop';
      // "frame the last 40 bars", "into London" as a time of day
      if(x.t==='stop'&&x.s==='frame'&&T.slice(i+1,i+4).some(y=>y.t==='lastn'))x.t='box';
      if(x.t==='session'){const p=T[near(i,-1)+1]?.s;if(/^(?:into|before|until|during|after)$/.test(T[i-1]?.s||'')&&T[i+1]?.t!=='hl'||/^(?:the )?(?:open|close)$/.test(T[i+1]?.s||'')&&/^(?:for|the)$/.test(T[i-1]?.s||''))x.t='stop';
        if(x.t==='stop'&&/^(?:open|close)$/.test(T[i+1]?.s||''))T[i+1].t='stop';}
      if(x.t==='period'&&x.of==='today'&&T.slice(Math.max(0,i-5),i).some(y=>y.t==='session')&&/^(?:from|for|of)$/.test(T[i-1]?.s||''))x.t='stop';
      if(x.t==='word'&&/^(?:daily|weekly)$/.test(x.s)&&T[i-1]?.t==='market'&&T[i+1]?.t!=='hl'){x.t='frame';x.id=x.s==='daily'?'1d':'1w';}
      if(x.t==='hl'&&T[i-1]?.t==='mod'&&T.some(y=>y.t==='trend'||y.t==='fib')){x.t='stop';T[i-1].t='stop';}
      if(x.t==='frame'&&/^(?:in|for|within|got)$/.test(T[i-1]?.s||'')&&!x.chart&&T.some(y=>y!==x&&y.t==='frame')&&/min|hour/.test(x.s)&&!T.slice(Math.max(0,i-5),i).some(y=>['zone','sr','trend','fib'].includes(y.t)||/^(?:charts?|stay|keep)$/.test(y.s)))x.t='stop';
      // one average over another: "10 sma pops above the 20 sma", "ema 20 cuts the ema 50", "50 over 200"
      if(x.t==='op'||x.t==='cut2'){
        const l=near(i,-1),r=near(i,1),L=T[l],R=T[r],isMa=(k,d)=>T[k]?.t==='ma'||T[k]?.t==='num'&&T[near(k,d)]?.t==='ma'||T[k]?.s===')'&&T[k-1]?.t==='num'&&T.slice(Math.max(0,k-3),k).some(y=>y.t==='ma');
        if(isMa(l,-1)&&isMa(r,1)){x.t='cross';let d=x.op?x.op==='above'?'up':'down':null;const e=T.slice(r,r+6).find(y=>y.t==='dir');if(e)d=e.dir;x.dir=d;}
        else if(L?.t==='num'&&R?.t==='num'&&(cross||T[near(r,1)]?.t==='ma')&&T[near(l,-1)]?.t!=='rsi'){const d=x.op==='above'?'up':'down';if(!cross){x.t='cross';x.dir=d;}else x.t='slash';}
        else if(x.t==='cut2')x.t=T.filter(y=>y.t==='ma').length>1?'cross':'stop';
        if(x.t==='cross')x.made=true;
      }
      // "on the 15", "btcusd 15": a bare number that is a chart's minutes
      if(x.t==='num'&&[1,3,5,15,30,60,240].includes(x.n)&&(T[i-1]?.t==='market'||T[i-1]?.s==='the'&&/^(?:on|to|onto|into)$/.test(T[i-2]?.s||''))&&!['ma','rsi','num','ind','zone','sr'].includes(T[near(i,1)]?.t)&&(!T[i+1]||['cut','and'].includes(T[i+1].t)||/^[-–—]$/.test(T[i+1].s)||T[i+1].s==='with')){x.t='frame';x.id=frameId(x.n,'m');x.chart=true;x.guess=true;}
    });
    return T;
  }
  const VERB=/\b(?:mark|draw|show|add|put|plot|highlight|give|gimme|throw|chuck|slap|set ?up|need|want|wanna|like|get|display|overlay|include|flag|pull|stick|drop|find|identify|spot|see|make|load|bring|sketch|pop|label|lets|let's|let|prep|prepare|do|place|have)\b/;
  const QUESTION=/^(?:hey |hi |ok |so |and |saturn,? )*(?:what(?! i (?:need|want|would)| we need)(?:'s| is| are| does| do| was)?|why|how|when|explain|is|are|does|did|should|which|who|define|teach|tell me (?:about|what|how|why))\b/;
  const PAST=/\b(?:i|we) (?:just )?(?:drew|took|lost|won|entered|got|was|had|used|closed|sold|bought|missed|made|added|marked|followed|kept|broke|traded|learned|learnt|read|tried)\b/;
  const clone=x=>JSON.parse(JSON.stringify(x));
  /* The message as a plan: {ok, spec:{market, frame, panel, dayOf, items:[]}, asks:[], notes:[]}; null when it is no request for a
     drawing with parts. `asks` holds what must be answered first, each with `fix(answer)`. */
  // Recognise lists before prices and periods. Only strip consecutive labels starting
  // at one. An isolated "2." or "step 3" might be part of the request itself.
  function orderedRequest(text){
    let ordered=false;
    const labels=/(?:^|\s)(?:step\s+(one|two|three|four|five|six|seven|eight|nine|ten|10|[1-9])(?:[.:)]|\s*[-–—])?|\((10|[1-9])\)|(10|[1-9])[.:)])\s+(?=\S)/gi;
    const marks=[...text.matchAll(labels)];
    if(marks.length>1&&marks.every((m,i)=>{
      const v=(m[1]||m[2]||m[3]).toLowerCase();
      return (ONES[v]||Number(v))===i+1;
    })){
      ordered=true;
      text=text.replace(labels,', ');
    }
    const bullet=/^[ \t]*[-*•][ \t]+(?=\S)/gm;
    if([...text.matchAll(bullet)].length>1){ordered=true;text=text.replace(bullet,', ');}
    // Leave literal labels intact. Only treat "next" as a transition ahead
    // of a command, never in "next candle" or "next demand zone".
    if(!/\b(?:note|label|text|not|never|don['’]t|skip|without|except)\b/i.test(text)){
      text=text.replace(/\b(?:start(?: off)? with|begin with|follow(?:ed)? (?:that |it )?(?:with|by)|(?:finish|end)(?: off)? with|after (?:that|this)|once (?:that's|that is|that’s|it's|it is) done)\b[, ]*|\b(?:first(?:ly)?|second(?:ly)?|third(?:ly)?|next(?: up)?|finally|lastly)[,: ]+(?=(?:please )?(?:add|mark|draw|plot|show|put|highlight|overlay|include|box|open|switch)\b)/gi,()=>{
        ordered=true;return ', ';
      });
    }
    return {text,ordered};
  }
  function parse(text,options={}){
    if(typeof text!=='string'||!text.trim()||text.length>700)return null;
    const prices=[],positions=new Map();
    const request=orderedRequest(text),q=normal(priceClauses(request.text,prices)),ordered=request.ordered||/\bthen\b/.test(q);
    const notes=[],T=beside(corrected(lex(q),notes)),used=new Set(),items=[],asks=[];
    let priceIndex=0;
    if(prices.length)for(const x of T)if(x.s==='saturnprice'){x.t='price';x.price=prices[priceIndex++];}
    let merged=0;const spec={market:null,frame:null,panel:null,dayOf:null,items};
    const solid=(i,d,skip=['stop'])=>{let j=i+d;while(T[j]&&skip.includes(T[j].t)&&T[j].t!=='cut')j+=d;return j;};
    const has=(t)=>T.some(x=>x.t===t);
    // --- the chart
    const marks=T.map((x,i)=>x.t==='market'?i:-1).filter(i=>i>=0),keys=[...new Set(marks.map(i=>T[i].k))];
    marks.forEach(i=>used.add(i));
    if(keys.length>1&&/\binstead\b/.test(q)){const of=T.findIndex((x,i)=>x.s==='instead'&&T[i+1]?.s==='of'),k=of>=0?T[marks.filter(i=>i<of).at(-1)]?.k:keys.at(-1);if(k){notes.push('Planned for '+k.toUpperCase()+' only.');keys.splice(0,keys.length,k);}}
    for(const x of T)if(x.guess)notes.push('Read “'+x.s.replace('~','')+'” as the '+x.id+' chart.');
    if(keys.length===1)spec.market=keys[0];
    else if(keys.length>1)asks.push({kind:'market',text:'I plan one market at a time. Which first: '+keys.map(k=>k.toUpperCase()).join(' or ')+'?',choices:keys});
    const panels=[...new Set(T.filter(x=>x.t==='panel').map(x=>x.n))];
    if(panels.length===1)spec.panel=panels[0];
    if(panels.length>1)asks.push({kind:'panel',choices:panels,text:'This plan can draw on one panel at a time. Which panel should get the whole plan, '+panels.join(' or ')+'? For different drawings on each, cancel and ask separately.'});
    T.forEach((x,i)=>{if(x.t==='panel')used.add(i);if(x.t==='nyday'){spec.dayOf='ny';used.add(i);}});
    // a timeframe belongs to the thing it stands beside ("4h demand", "demand from the 4h") or else to the chart
    const HOLD=['zone','sr','trend','fib'],frames=T.map((x,i)=>x.t==='frame'?i:-1).filter(i=>i>=0),own=new Map();
    // Resolve lists of source intervals before selecting the destination chart.
    // "4h and 1h demand" describes two drawings, not a switch to 4h.
    const grouped=new Set();
    const joinAt=k=>T[k]?.t==='slash'||[',','and','&','plus','+'].includes(T[k]?.s);
    const drawAt=k=>HOLD.includes(T[k]?.t);
    for(const first of frames){
      if(grouped.has(first)||T[first].chart)continue;
      const refs=[first];
      let last=first;
      while(joinAt(last+1)){
        let k=last+2;
        if(T[last+1].s===','&&T[k]?.s==='and')k++;
        if(T[k]?.s==='the')k++;
        if(T[k]?.t!=='frame'||T[k].chart)break;
        refs.push(k);last=k;
      }
      if(refs.length<2)continue;
      let left=first-1,right=last+1;
      while(['the','both','each','of'].includes(T[left]?.s))left--;
      if(T[left]?.t==='market'||T[left]?.t==='neg'||/^(?:keep|stay|open|switch|to|load|chart|charts|use)$/.test(T[left]?.s))continue;
      while(T[right]?.t==='mod'||T[right]?.s==='the')right++;
      const suffix=/^(?:from|on|across|off|using|at)$/.test(T[left]?.s)&&drawAt(left-1);
      if(suffix&&drawAt(right)||!suffix&&!drawAt(right))continue;
      const targets=[suffix?left-1:right];
      // In "demand, support and a fib on both H4 and H1" the explicit
      // trailing list also applies to adjacent, unqualified drawings.
      if(suffix){
        let k=left-2;
        while(k>=0){
          while(T[k]?.t==='mod'||/^(?:a|an|the)$/.test(T[k]?.s))k--;
          if(!joinAt(k))break;
          if(T[k].s==='and'&&T[k-1]?.s===',')k--;
          if(!drawAt(--k)||T[k-1]?.t==='frame'||T[k-1]?.t==='neg')break;
          targets.unshift(k--);
        }
      }
      if(targets.some(k=>own.has(T[k])||T[k-1]?.t==='neg'||suffix&&T[k-1]?.t==='frame'))continue;
      const ids=[...new Set(refs.map(k=>T[k].id))];
      for(const k of targets){
        own.set(T[k],ids[0]);
        T[k].also=ids.slice(1);
      }
      for(const k of refs)grouped.add(k);
      for(let k=left;k<first;k++)if(T[k]&&/^(?:across|both|each|of|using)$/.test(T[k].s))T[k].t='stop';
      notes.push('Using '+ids.join(' and ')+' as drawing sources. The intervals in this list do not switch the chart.');
    }
    const chartish=i=>{const x=T[i];if(x.chart||T.slice(Math.max(0,i-6),i).some((y,k,L)=>/^charts?$/.test(y.s)&&!L.slice(k).some(z=>HOLD.includes(z.t)||z.t==='cut'||z.t==='frame')))return true;const p=T[i-1],pp=T[i-2];
      if(p&&p.t==='market'&&HOLD.includes(T[i+1]?.t)&&frames.some(f=>f!==i&&T[f].chart))return false;
      if(p&&p.t==='market'||T[i+1]?.t==='market')return true;
      const lead=[p,pp].filter(Boolean).map(y=>y.s).join(' ');
      return !!p&&/^(?:on|to|at|in|open|the|a|switch|load|using)$/.test(p.s)&&/\b(?:on|to|at|open|switch|load|using)\b/.test([pp?.s,p.s].join(' '))&&!HOLD.includes(T[solid(i,1,['stop','mod'])]?.t);};
    for(const i of frames){
      const x=T[i];used.add(i);
      if(grouped.has(i))continue;
      const after=T[solid(i,1,['stop','mod','num','dir'])],bi=solid(i,-1,['stop']),before=T[bi],words=T.slice(bi+1,i).map(y=>y.s).join(' ');
      const beside=after&&HOLD.includes(after.t)&&!T.slice(i+1,T.indexOf(after)).some(y=>/^(?:chart|and|with|show|draw|mark|add|put|me|give)$/.test(y.s));
      const br=T[i-1]?.t==='cut'&&/[(,]/.test(T[i-1].s)?T[i-2]:null;
      if(!x.chart&&br&&HOLD.includes(br.t)&&!own.has(br)&&(T[i-1].s==='('||frames.some(f=>f!==i&&(chartish(f)||HOLD.includes(T[f-2]?.t))))){own.set(br,x.id);continue;}
      const inside=before&&HOLD.includes(before.t)&&(/^(?:(?:must|should|has to|to) be )?(?:from|of|off|on|in|at)?(?: the| a)?$/.test(words)&&words||/^[,(]$/.test(words));
      if(!x.chart&&beside&&(T[i-1]?.t!=='market'||frames.some(f=>f!==i&&T[f].chart))){own.set(after,x.id);continue;}
      if(!x.chart&&inside&&(/^(?:from|of|off|\()|be from/.test(words)||/^on/.test(words)&&/\b(?:draw|show|put|mark|plot|bring) (?:them|it|both|those|these)(?: all)?(?: \w+)? (?:here|on (?:this|my|the) chart)\b/.test(q)||frames.some(f=>f!==i&&chartish(f)))){own.set(before,x.id);
        // "two demand zones and two supply zones from h4": the timeframe covers both
        let k=bi-1;while(k>=0&&(['and','stop','num','mod','slash'].includes(T[k].t)))k--;
        if(T[k]&&HOLD.includes(T[k].t)&&!own.has(T[k])&&(T[k].t===before.t||T[k].side)&&/^(?:from|of|off)/.test(words))own.set(T[k],x.id);
        continue;}
      // “support on the 4h and also on the daily”: the same thing on two timeframes
      const lastOwn=[...own.keys()].at(-1);if(!x.chart&&lastOwn&&T.slice(T.indexOf(lastOwn)+1,i).every(y=>['frame','stop','and','slash'].includes(y.t)&&!/^(?:stay|charts?|keep|remain|use|open|be)$/.test(y.s))&&T.slice(T.indexOf(lastOwn)+1,i).some(y=>y.t==='and'||y.t==='slash')){(lastOwn.also??=[]).push(x.id);continue;}
      x.main=true;
    }
    const main=[...new Set(T.filter(x=>x.main).map(x=>x.id))];
    if(main.length===1)spec.frame=main[0];
    else if(main.length>1){
      const sure=[...new Set(T.filter((x,i)=>x.main&&(x.chart||chartish(i))).map(x=>x.id))];
      const joined=T.some((x,i)=>x.main&&['and','slash'].includes(T[i-1]?.t)&&T[i-2]?.main||x.main&&T[i-1]?.t==='stop'&&T[i-2]?.t==='and'&&T[i-3]?.main);
      if(sure.length===1&&!joined){spec.frame=sure[0];}
      else asks.push({kind:'frame',text:'Which timeframe is the chart: '+main.join(' or ')+'?',choices:main});
    }
    // --- numbers beside averages
    const maGroups=[];
    const list=(i,d)=>{   // numbers joined by and, slash, comma: [index...]
      const got=[];let j=i;
      for(;;){const x=T[j];if(!x||x.t!=='num'||used.has(j)||x.n<2||x.n>1000||x.n%1)break;got.push(j);
        let k=j+d;while(T[k]&&(T[k].t==='slash'||T[k].t==='and'||T[k].t==='cut'&&T[k].s===','||T[k].t==='stop'&&/^(?:vs|versus|the|period|periods|with|to|over|than|of)$/.test(T[k].s)||T[k].t==='word'&&/^(?:vs|versus)$/.test(T[k].s)))k+=d;
        j=k;}
      return d<0?got.reverse():got;
    };
    // thresholds first: their number is never a length
    const conds=[];
    T.forEach((x,i)=>{
      if(x.t!=='rsi')return;
      let j=solid(i,1,['stop']);let period=null,pi=null;
      const back=i-1-(T[i-1]?.t==='stop'&&/^period$/.test(T[i-1].s)?1:0);
      const thresholdBefore=T[back]?.t==='num'&&T[solid(back,-1,['stop'])]?.t==='op';
      if(T[back]?.t==='num'&&!used.has(back)&&!thresholdBefore&&!(T[back-1]?.t==='ma'||T[back-1]?.t==='slash'||T[back-2]?.t==='num'&&T[back-1]?.t==='and'&&T[back-3]?.t==='ma')){period=T[back];pi=back;}
      if(T[j]?.t==='cut'&&/[(]/.test(T[j].s))j=solid(j,1,['stop']);
      if(T[j]?.t==='num'&&!period){const n2=solid(j,1,['stop','cut']);
        if(T[n2]?.t==='ma'&&T[j+1]?.t!=='cut'&&!T.slice(j+1,n2).some(y=>y.t==='and')&&T[solid(n2,1)]?.t!=='num'){}   // "rsi 20 ema": the number is the average's
        else {period=T[j];pi=j;j=solid(j,1,['stop']);}}
      while(T[j]&&(T[j].t==='cut'&&/[()]/.test(T[j].s)||T[j].t==='stop'))j++;
      const found=[];
      if(T[j]?.t==='between'){asks.push({kind:'filter',text:'I can filter on one RSI side: above or below one number. Which should I use?'});used.add(j);let k=j+1;while(T[k]&&['num','and','stop'].includes(T[k].t)){if(T[k].t==='num')used.add(k);k++;}}
      else if(T[j]?.t==='op'||T[j]?.t==='dir'){
        let k=j;
        for(;;){const v=solid(k,1,['stop']);if(T[k]?.t!=='op'||T[v]?.t!=='num'||used.has(v))break;
          found.push({op:T[k].op,v:T[v]});used.add(k);used.add(v);
          let m=solid(v,1,['stop']);
          if(T[m]?.t==='or'||T[m]?.t==='and'&&T[solid(m,1)]?.t==='op'){const o=solid(m,1,['stop','when']);
            if(T[o]?.t==='op'){used.add(m);k=o;continue;}
            if(T[m].t==='or'&&T[o]?.t==='num'){found.push({op:T[k].op,v:T[o]});used.add(m);used.add(o);}
            else if(T[o]?.t==='rsi')used.add(m);}
          break;}
      }
      // "above 50 rsi"
      if(!found.length&&!period){const v=solid(i,-1,['stop']),o=solid(v,-1,['stop']);if(T[v]?.t==='num'&&T[o]?.t==='op'){found.push({op:T[o].op,v:T[v]});used.add(o);used.add(v);}}
      if(!found.length&&thresholdBefore){const o=solid(back,-1,['stop']);found.push({op:T[o].op,v:T[back]});used.add(o);used.add(back);}
      if(pi!=null)used.add(pi);used.add(i);
      conds.push({i,period,found});
    });
    const typeAt=(i)=>T[i];
    T.forEach((x,i)=>{
      if(x.t!=='ma'||used.has(i))return;
      let a=solid(i,1,['stop']);while(T[a]?.t==='cut'&&/[(:]/.test(T[a].s))a=solid(a,1,['stop']);
      let bEnd=i-1;while(T[bEnd]?.t==='stop'&&/^(?:period|periods|day|bar|length)$/.test(T[bEnd].s))bEnd--;
      const before=T[bEnd]?.t==='num'?list(bEnd,-1):[];
      let after=T[a]?.t==='num'?list(a,1):[];
      // a number that belongs to the next name ("ema 20 and 50 sma") is left for it
      const steals=after.length&&(()=>{const e=after.at(-1),n=solid(e,1,['stop']);return ['ma','rsi'].includes(T[n]?.t)&&T[n-1]!==undefined&&!T.slice(e+1,n).some(y=>y.t!=='stop')&&T[solid(n,1)]?.t!=='num'&&!(T[n].t==='rsi'&&used.has(e));})();
      if(steals)after=after.slice(0,-1);
      let idx=before.length?before:after;
      if(before.length&&after.length&&T[a-1]===x)idx=before;
      idx=idx.filter(j=>!used.has(j));
      idx.forEach(j=>used.add(j));used.add(i);
      maGroups.push({type:x.type,loose:x.loose,ns:idx.map(j=>T[j]),i});
    });
    // "9 and 21" alone beside a crossing word, with the type said elsewhere
    const crossAt=T.map((x,i)=>x.t==='cross'||x.t==='golden'?i:-1).filter(i=>i>=0);
    if(crossAt.length&&!maGroups.some(g=>g.ns.length)){
      for(let i=0;i<T.length;i++)if(T[i].t==='num'&&!used.has(i)){const L=list(i,1);if(L.length===2){L.forEach(j=>used.add(j));
        const g=maGroups[0]||{type:'ema',loose:false,i};g.ns=L.map(j=>T[j]);if(!maGroups.length){maGroups.push(g);notes.push('You did not say which average, so I used EMA.');}break;}}
    }
    for(const g of maGroups)if(g.ns.length&&g.loose){const typed=maGroups.find(x=>!x.loose);if(typed&&!typed.ns.length)g.type=typed.type;}
    const mas=[];for(const g of maGroups)for(const n of g.ns)if(!mas.some(x=>x.type===g.type&&x.n===n.n))mas.push({kind:'ma',type:g.type,n:n.n,at:g.i});
    const negated=i=>{let j=i-1,room=5;while(j>=0&&room-->0){if(T[j].t==='neg')return true;if(!['stop','mod','num','frame'].includes(T[j].t))return false;if(T[j].t==='stop'&&/^(?:only|just|add|draw|show|mark)$/.test(T[j].s))return false;j--;}return false;};
    const put=(it,i)=>{if(negated(i)){if(items.some(x=>title(x)===title(it))){asks.push({kind:'part',part:title(it),text:'You asked for the '+title(it)+' and also not. Shall I draw the rest, with the '+title(it)+' in?'});return;}notes.push('Left out, as you asked: '+title(it)+'.');return;}
      const same=items.find(x=>title(x)===title(it)&&x.kind===it.kind);if(!same){items.push(it);positions.set(it,i);}
      if(it.kind==='zone'&&!asks.some(a=>a.part==='zones')&&T.some((x,j)=>x.t==='zone'&&x.side==='any'&&negated(j)))asks.push({kind:'part',part:'zones',text:'You said no zones and also named the '+title(it)+'. Shall I draw it?'});};
    // --- highs and lows: each belongs to the nearest period or session
    const periods=[];
    T.forEach((x,i)=>{if(x.t==='period'||x.t==='session')periods.push(i);});
    const hls=T.map((x,i)=>x.t==='hl'?i:-1).filter(i=>i>=0),claimed=new Map();
    for(const h of hls){
      if(/^levels?$|^range$/.test(T[h].s)&&!periods.length){T[h].t='stop';continue;}
      let best=null,score=99;
      for(const p of periods){const between=T.slice(Math.min(p,h)+1,Math.max(p,h));
        if(between.some(y=>['zone','sr','trend','fib','ma','rsi','cross','ind','period','session','box'].includes(y.t)))continue;
        const d=between.length+(p<h?0:between.some(y=>/^(?:of|from|for)$/.test(y.s))?0:3)+(claimed.has(p)?4:0);if(d<score){score=d;best=p;}}
      if(best!=null&&score<9){used.add(h);if(!claimed.has(best))claimed.set(best,[]);claimed.get(best).push(T[h].s);}
    }
    // "london and asia highs and lows", "the new york high and low, the london one as well"
    for(const p of periods)if(!claimed.has(p))for(const o of periods){if(!claimed.has(o)||Math.abs(o-p)>9)continue;
      const mid=T.slice(Math.min(p,o)+1,Math.max(p,o));
      if(T[p].t===T[o].t?!mid.some(y=>['zone','sr','trend','fib','ma','rsi','ind','cross','box'].includes(y.t)):mid.every(y=>['and','cut','slash'].includes(y.t)||y.t==='stop'&&y.s==='the')){claimed.set(p,claimed.get(o));break;}}
    const swingish=h=>/^(?:swing|to|and)$/.test(T[h-1]?.s||'')&&has('fib');
    for(const p of periods){
      const x=T[p],said=claimed.get(p);
      if(x.t==='session'&&!said){   // "new york" with no high or low: a session only when the word session was said
        if(!/session|market|hours|zone|'s$/.test(x.s))continue;
      }
      if(x.t==='period'&&!said&&x.of==='today'){x.t='stop';continue;}
      // "last day of trading", "yesterday" as a mere time reference
      if(x.t==='period'&&!said&&/\b(?:thing|stuff|one)\b(?: from| of)? (?:yesterday|last week)/.test(q)){asks.push({kind:'hl',text:'What of '+x.s+' should I mark: its high and low?'});used.add(p);continue;}
      if(x.t==='period'&&!said&&hls.length===0&&!T.slice(Math.max(0,p-4),p).some(y=>/^(?:mark|draw|show|add|plot|highlight|put|give|and|,|with)$/.test(y.s)))continue;
      used.add(p);
      const s=(said||[]).join(' '),hi=/\b(?:highs?|hi|top|tops|peak|topped|peaked)\b/.test(s),lo=/\b(?:lows?|lo|bottom|bottoms|trough|bottomed|troughed)\b/.test(s),only=hi&&!lo?'high':lo&&!hi?'low':null;
      const it=x.t==='session'?{kind:'session',name:x.name}:x.of==='today'?{kind:'day',which:'today'}:{kind:x.of};
      if(only)it.only=only;put(it,p);
    }
    T.forEach((x,i)=>{if(x.t==='pdhl'||x.t==='pwhl'){used.add(i);const h=/h/.test(x.s),l=/l/.test(x.s),it={kind:x.t==='pdhl'?'day':'week'};if(h!==l)it.only=h?'high':'low';put(it,i);}});
    { const d=items.filter(x=>x.kind==='day'&&x.only&&!x.which);if(d.length===2&&d[0].only!==d[1].only){items.splice(items.indexOf(d[1]),1);delete d[0].only;} }
    for(const h of hls)if(!used.has(h)&&T[h].t==='hl'&&!swingish(h)){
      if(/^(?:levels?|range|extremes?)$/.test(T[h].s)){T[h].t='stop';continue;}
      if(/^(?:tops?|bottoms?|peak|trough)$/.test(T[h].s))continue;
      asks.push({kind:'hl',text:'The high and low of what: yesterday, last week or a session?'});break;}
    // --- zones, support / resistance, trend lines, Fibonacci
    const countBefore=i=>{let j=i-1;while(T[j]&&(T[j].t==='mod'||T[j].t==='frame'||T[j].t==='stop'&&!/^(?:above|below)$/.test(T[j].s)))j--;return T[j]?.t==='num'&&!used.has(j)&&T[j].n>=1&&T[j].n<=6&&T[j].n%1===0?j:-1;};
    const modNear=i=>{for(let j=i-1;j>=0&&j>=i-5;j--){if(T[j].t==='mod')return T[j].mod;if(!['stop','num','frame'].includes(T[j].t))break;}const a=T[i+1]?.t==='stop'?T[i+2]:T[i+1];return a?.t==='mod'&&a.mod==='nearest'?'nearest':null;};
    T.forEach((x,i)=>{
      if(!HOLD.includes(x.t)||used.has(i))return;
      if(x.t==='zone'&&x.side==='any'){
        if(negated(i)&&T.some(y=>y.t==='zone'&&y.side!=='any')){used.add(i);return;}
        const near=[...items].reverse().find(y=>y.kind==='zone');
        if(near||T[i-1]?.t==='zone'||T[i-1]?.t==='confluence'){used.add(i);return;}
        x.side='both';
      }
      used.add(i);
      const it={kind:x.t};if(x.side&&x.t!=='fib')it.side=x.side;
      if(own.has(x))it.frame=own.get(x);
      const c=countBefore(i);if(c>=0&&x.t!=='fib'){used.add(c);if(T[c].n>1)it.count=T[c].n;}
      const m=modNear(i);if(m&&m!=='latest'&&(x.t==='zone'))it.pick=m;
      const sameStep=y=>!ordered||!T.slice(positions.get(y)+1,i).some(z=>z.t==='cut'||z.s==='then');
      if(x.t==='trend'&&it.side==='any')delete it.side;
      // Merge opposing sides independently for each source. Finding the first
      // matching demand zone must not discard supply on the remaining frames.
      for(const frame of new Set([it.frame,...(x.also||[])])){
        const part=frame?{...it,frame}:it;
        if(['sr','zone'].includes(x.t)&&part.side!=='both'&&!negated(i)){
          const twin=items.find(y=>y.kind===part.kind&&y.side!=='both'&&y.side!==part.side&&y.frame===part.frame&&sameStep(y)&&
            (x.t==='sr'?!part.count&&!y.count:(y.count||1)===(part.count||1)&&(y.pick||'')===(part.pick||'')));
          if(twin){twin.side='both';merged++;continue;}
        }
        put(part,i);
      }
    });
    // --- a box around the last n candles
    T.forEach((x,i)=>{if(x.t!=='lastn')return;used.add(i);
      const boxAt=T.findIndex(y=>y.t==='box'||y.t==='hl'&&/range/.test(y.s)||y.t==='stop'&&/^range$/.test(y.s));
      if(T.some(y=>y.t==='box')||boxAt>=0||/\b(?:range|consolidation|around|over|surround|wrap|enclose)\b/.test(q)){T.forEach((y,j)=>{if(y.t==='box')used.add(j);});put({kind:'range',n:x.n},i);}
      else if(has('zone')||has('sr')||has('trend')||has('fib')){spec.look=x.n;}
      else asks.push({kind:'part',part:'the last '+x.n+' candles',text:'What should I draw on the last '+x.n+' candles: a box around them?'});});
    if(has('box')&&!items.some(x=>x.kind==='range')&&!T.some(x=>x.t==='lastn')){
      const i=T.findIndex(x=>x.t==='box'),nearZone=items.some(x=>x.kind==='zone'||x.kind==='session'||x.kind==='day');T.forEach((y,j)=>{if(y.t==='box')used.add(j);});
      if(!nearZone)asks.push({kind:'box',text:'How many candles should the box hold?'});
    }
    // --- averages, their crossings and the RSI
    for(const m of mas)put({kind:'ma',type:m.type,n:m.n},m.at);
    let usual=T.findIndex(x=>x.t==='usual');if(usual>=0)used.add(usual);
    const usualType=usual<0?null:/\b(ema|sma)s?\b/.exec(T[usual].s)?.[1];
    if(usual>=0&&/indicator|set/.test(T[usual].s)){asks.push({kind:'part',part:'your usual indicators',text:'I don’t know which indicators are your usual ones. Name them, or shall I do the rest without them?'});usual=-1;}
    const cond=conds.filter(c=>c.found.length),flat=cond.flatMap(c=>c.found.map(f=>({...f,period:c.period})));
    let filter=null;
    if(flat.length>1&&!asks.some(a=>a.kind==='filter'))asks.push({kind:'filter',text:'You gave two RSI limits ('+flat.map(f=>f.op+' '+f.v.n).join(', ')+'). Which one should I use?',choices:flat.map(f=>f.op+' '+f.v.n)});
    if(flat.length){const f=flat[0];filter={n:f.period?.n??cond.find(c=>c.period)?.period.n??conds.find(c=>c.period)?.period.n??14,op:f.op,v:f.v.n};
      const pw=f.period||cond[0].period;
      if(pw?.spoken&&[30,40].includes(pw.n))asks.push({kind:'heard',slot:'rsi',choices:[CONFUSED[pw.n],pw.n],text:'I heard RSI '+pw.n+'. Did you mean '+CONFUSED[pw.n]+' or '+pw.n+'?'});
      if(f.v.spoken&&[13,14,15,16,17].includes(f.v.n))asks.push({kind:'heard',slot:'limit',choices:[CONFUSED[f.v.n],f.v.n],text:'I heard RSI '+f.op+' '+f.v.n+'. Did you mean '+CONFUSED[f.v.n]+' or '+f.v.n+'?'});
      if(!(filter.v>=0&&filter.v<=100))asks.push({kind:'filter',text:'RSI runs from 0 to 100, so '+filter.v+' can’t be reached. Which limit should I use?'});
      if(!(Number.isInteger(filter.n)&&filter.n>=2&&filter.n<=200))asks.push({kind:'heard',slot:'rsi',choices:[],text:'Which RSI length should I use? '+filter.n+' is out of range.'});}
    if(crossAt.length){
      crossAt.forEach(i=>used.add(i));
      const first=T[crossAt[0]],golden=first.t==='golden',twoWay=new Set(crossAt.filter(i=>T[i].t==='golden').map(i=>T[i].s[0])).size===2;
      let dir=first.dir||null;
      T.forEach((x,i)=>{if(x.t==='dir'){used.add(i);if(dir&&dir!==x.dir&&dir!=='both'&&/\b(?:only|strictly|just)\b/.test(q)&&!first.made)asks.push({kind:'dir',text:'You named one crossing direction and then the other. Which should I mark: upward, downward or both?'});dir=dir&&dir!==x.dir?first.made?dir:'both':x.dir;}});
      const ways=new Set();
      if(!golden)for(const c of crossAt){const p=solid(c,1,['stop']);if(T[p]?.t==='op'&&!used.has(p)){used.add(p);ways.add(T[p].op==='above'?'up':'down');}}
      if(ways.size===2&&dir&&dir!=='both')asks.push({kind:'dir',text:'You named both crossing directions and also only one. Which should I mark: upward, downward or both?'});
      else if(ways.size)dir=ways.size===2?'both':[...ways][0];
      let pair=mas.filter(m=>items.some(x=>x.kind==='ma'&&x.type===m.type&&x.n===m.n));
      if(golden){dir=twoWay?'both':/^g/.test(first.s)?'up':'down';if(pair.length<2){pair=[{type:'sma',n:50},{type:'sma',n:200}];for(const m of pair)put({kind:'ma',...m},crossAt[0]);notes.push('A '+first.s.replace(/es$/,'')+' is the 50 against the 200 simple average.');}}
      if(pair.length>2){const g=maGroups.filter(x=>x.ns.length===2);const near=g.sort((a,b)=>Math.abs(a.i-crossAt[0])-Math.abs(b.i-crossAt[0]))[0];if(near)pair=near.ns.map(n=>({type:near.type,n:n.n}));}
      // “50 crosses below 20” is “20 crosses above 50”; “bearish” already speaks of the fast one
      if(pair.length===2&&pair[0].n>pair[1].n){pair=[pair[1],pair[0]];if(!has('dir')&&!golden&&(dir==='up'||dir==='down'))dir=dir==='up'?'down':'up';}
      if(pair.length===2&&pair[0].type===pair[1].type)put({kind:'signal',type:pair[0].type,a:pair[0].n,b:pair[1].n,dir:dir||'both',...(filter?{rsi:filter}:{})},crossAt[0]);
      else if(pair.length===2)asks.push({kind:'pair',text:'I can mark crosses of two averages of the same kind. Should both be EMA or SMA?',filter,dir});
      else if(!negated(crossAt[0]))asks.push({kind:'pair',usual:usual>=0,text:pair.length>2?'Which two averages should cross? You named '+pair.map(p=>p.n).join(', ')+'.':pair.length===1?'Which average should the '+pair[0].type.toUpperCase()+' '+pair[0].n+' cross?':'Which two averages should cross, for example EMA 20 and 50?',one:pair.length===1?pair[0]:null,filter,dir:dir||'both'});
      if(conds.length&&!filter&&/\brsi\b[^,.;]*\bfilter|\bfilter\w*\b[^,.;]*\brsi\b/.test(q)&&!asks.some(a=>a.kind==='filter')){used.add(conds[0].i);filter={n:conds[0].period?.n||14,op:null,v:null};const g=items.find(x=>x.kind==='signal');asks.push({kind:'filter',text:'Which RSI limit should filter the crosses, for example above 50?'});void g;}
      else if(conds.length&&!filter&&!asks.some(a=>a.kind==='filter')){const c=conds[0];put({kind:'ind',type:'rsi',...(c.period?{n:c.period.n}:{})},c.i);}
    }else{
      T.forEach((x,i)=>{if(x.t==='dir'){x.t='stop';}});
      if(filter)asks.push({kind:'part',part:'RSI '+filter.op+' '+filter.v,text:'An RSI limit needs something to filter. Which crosses should I mark when RSI '+filter.n+' is '+filter.op+' '+filter.v+'?',needsCross:true,filter});
      else for(const c of conds)put({kind:'ind',type:'rsi',...(c.period?{n:c.period.n}:{})},c.i);
      const bare=maGroups.filter(g=>!g.ns.length);
      if(!mas.length&&(usual>=0||bare.length&&!negated(bare[0].i)))asks.push({kind:'length',usual:true,type:bare[0]?.type||'ema',text:'Which lengths should the averages have, for example 20 and 50?'});
    }
    for(const question of asks)if(question.usual){
      question.requestedType=usualType||(usual<0?question.type:null);
      if(usualType)question.type=usualType;
    }
    T.forEach((x,i)=>{if(x.t!=='ind')return;used.add(i);let j=solid(i,1,['stop']);const it={kind:'ind',type:x.type};
      if(['atr','bb','stoch','adx','cci','donch','kc','st'].includes(x.type)){if(T[j]?.t==='cut'&&T[j].s==='(')j++;if(T[j]?.t==='num'&&!used.has(j)&&!['zone','sr','candle'].includes(T[solid(j,1)]?.t)&&T[j].n%1===0){it.n=T[j].n;used.add(j);if(x.type==='bb'&&T[j+1]?.s===','&&T[j+2]?.t==='num')used.add(j+2);}
        else {const b=T[i-1]?.t==='stop'&&/^(?:period|periods|length|bar|day)$/.test(T[i-1].s)?i-2:i-1;if(T[b]?.t==='num'&&!used.has(b)){it.n=T[b].n;used.add(b);}}}
      put(it,i);});
    T.forEach((x,i)=>{if(x.t==='confluence'){used.add(i);put({kind:'confluence'},i);}});
    if(prices.length||ordered){
      T.forEach((x,i)=>{if(x.t==='price'){used.add(i);put({kind:'price',price:x.price},i);}});
      items.sort((a,b)=>positions.get(a)-positions.get(b));
    }
    // --- what is left over
    const kinds=new Set(items.map(x=>x.kind==='ma'?spec.market||spec.frame?title(x):'ma':title(x)));
    const parts=kinds.size+merged;
    const intent=VERB.test(q)||parts>=2||items.length>0&&(asks.length>0||has('cannot'));
    // An order inside a chart request is said plainly to be impossible; the rest waits for a yes
    const blocked=[],strangeWords=[];
    T.forEach((x,i)=>{
      if(x.t!=='order'&&x.t!=='cannot'&&x.t!=='alert'&&x.t!=='neg')return;
      if(x.t==='alert'){blocked.push('alert');used.add(i);return;}
      if(x.t==='neg'){used.add(i);return;}
      const back=T.slice(Math.max(0,i-7),i).map(y=>y.s).join(' ').split(/[,.;!?]/).at(-1);
      if(x.t==='order'&&/\b(?:looking (?:for|to)|want(?:ing)?(?: to)?|hoping to|thinking (?:of|about)|planning(?: to)?|trying to|like to)\b/.test(back)&&VERB.test(T.slice(i+1).filter(y=>y.t!=='order').map(y=>y.s).join(' '))&&!/lot|size/.test(q)){used.add(i);notes.push('I only draw: I never place or change orders.');}
      else if(x.t==='cannot'&&/\b(?:i think|because|cause|since|that's where|as that's)\b/.test(back)){used.add(i);strangeWords.push(x.s);}
      else if(x.t==='order'){blocked.push('order');used.add(i);}
      else if(x.t==='cannot'&&!negated(i)){blocked.push(x.s);used.add(i);}
    });
    const vague=/\b(?:put|add|draw|plot|show) (?:a|the|an) ~?\d+ (?:on|in|there|up)\b/.test(q)&&T.some((x,i)=>x.t==='num'&&!used.has(i));
    const odd=/(?:^|and |, ?)(?:put|add|draw|plot) (?:that|the|a) (?:thing|one|tool|line|stuff)\b/.test(q);
    // Only let an exact standalone drawing lower the normal two-part threshold.
    // Re-evaluating the same request with another minimum repeated all parsing.
    const min=options.min??(options.standalone&&items.length===1?1:2);
    if(!intent&&!options.follow||parts+(vague||odd?1:0)+(blocked.length?1:0)+(asks.length&&items.length?1:0)<min)return null;
    if(!items.length&&min>1)return null;
    const asked=/^(?:\w+ )?(?:what (?:does|would|do|will) (?:it|this|that|the chart) look like with|what i (?:usually|normally|always) (?:do|use|have|put)[^?]*can you|how i can (?:see|get|draw|have))\b/.test(q)||/[.!?] *(?:please |now |so )?(?:show|mark|draw|add|put|plot|frame|box|give|highlight)\b/.test(q);
    if(!options.follow&&!asked&&(QUESTION.test(q)&&!/^(?:hey |ok |so )*(?:(?:what|how) about\b|how the\b)/.test(q)&&!/\b(?:mark|draw|plot|highlight|add|put|overlay)\b/.test(q)||QUESTION.test(q)&&/^(?:how (?:do|does|can|to|should|did|is|are)|what (?:is|are|does|was|were)|what's|why|explain|should)/.test(q)||PAST.test(q)&&!/\b(?:please|can you|could you|now) (?:\w+ ){0,3}(?:mark|draw|show|add|put|plot)\b/.test(q)))return null;
    for(const b of [...new Set(blocked)])asks.push(b==='order'?{kind:'part',part:'the order',text:'I never place or change orders. Shall I do the chart part without it?'}:
      b==='alert'?{kind:'part',part:'the alert',text:'An alert has its own confirmation, so I keep it apart. Shall I do the chart part first?'}:{kind:'part',part:b,text:'I can’t draw “'+b+'” in a plan. Shall I do the rest without it?'});
    const loose=T.map((x,i)=>x.t==='num'&&!used.has(i)?i:-1).filter(i=>i>=0);
    if(loose.length&&!asks.length){const near=loose.map(i=>T[i].n);asks.push({kind:'part',part:'the number '+near.join(', '),text:'I could not place the number '+near.join(' and ')+'. What is it for, or shall I go on without it?'});}
    // a clause that names nothing I know is an unread request, unless it only gives a reason
    let clause=[];const clauses=[];for(let i=0;i<=T.length;i++){const x=T[i];if(!x||x.t==='cut'||x.t==='and'){if(clause.length)clauses.push(clause);clause=[];}else clause.push(i);}
    const strange=strangeWords;
    for(const [ci,c] of clauses.entries()){const w=c.filter(i=>T[i].t==='word');if(!w.length)continue;
      const known=c.some(i=>!['word','stop','when','mod','op','or'].includes(T[i].t)),lead=T[c[0]].s;
      const words=w.map(i=>T[i].s).join(' ');
      if(known||/^(?:because|so|since|before|as|i'm|im|i|it's|its|thanks|thank|that|which|hi|hey|hello|we|my|if|while|good|been|having|about|just|yo|ok|okay|alright|right|for|in|at|to|need|want|let|when)$/.test(lead)||c.length>7||!c.some(i=>/^(?:add|draw|mark|put|show|plot|highlight|throw|include|give|need|want|thing|things|stuff|that|those|the)$/.test(T[i].s))&&(c.length>2||ci===0||ci===clauses.length-1)||ci===0&&c.some(i=>/^(?:is|are|was|looks?)$/.test(T[i].s)))strange.push(words);
      else asks.push({kind:'part',part:words,text:'I don’t know “'+c.map(i=>T[i].s.replace('~','')).join(' ')+'” as a chart part. Shall I do the rest without it?'});}
    if(strange.length)notes.push('Words I did not use: “'+strange.join(' ').slice(0,80)+'”.');
    return {ok:!asks.length,spec,asks,notes,parts};
  }
  const FL={'1d':'daily','1w':'weekly'};
  const flabel=f=>FL[f]||f;
  const NAME={rsi:'RSI',macd:'MACD',vwap:'VWAP',atr:'ATR',bb:'Bollinger Bands',stoch:'Stochastic',adx:'ADX',st:'SuperTrend',ichi:'Ichimoku',kc:'Keltner channel',donch:'Donchian channel',obv:'OBV',cci:'CCI'};
  function title(it){
    if(it.kind==='mtf')return it.name;   // a reading across timeframes (assets/saturn-mtf.js)
    const f=it.frame?flabel(it.frame)+' ':'';
    switch(it.kind){
      case 'day':return (it.which==='today'?'today’s ':'previous day’s ')+(it.only||'high and low');
      case 'week':return 'last week’s '+(it.only||'high and low');
      case 'session':return {asia:'Asian',london:'London',ny:'New York'}[it.name]+' session '+(it.only||'high and low');
      case 'zone':return (it.count>1?it.count+' ':'')+(it.pick?it.pick+' ':'')+f+(it.side==='both'?'supply and demand zones':it.side+' zone'+(it.count>1?'s':''))+(it.back?' ('+it.back+' back)':'');
      case 'sr':return f+(it.side==='both'?'support and resistance':it.side);
      case 'trend':return f+(it.side?it.side+'-':'')+'trend line'+(it.count>1?'s':'');
      case 'fib':return f+'Fibonacci of the last swing'+(it.percents?' ('+it.percents.join('%, ')+'%)':'');
      case 'price':{
        const {kind,a,b,text}=it.price;
        return kind==='box'?'box from '+a+' to '+b:kind==='note'?'note “'+text+'” at '+a:kind==='ray'?'ray at '+a:b==null?'line at '+a:'lines at '+a+' and '+b;
      }
      case 'range':return (it.skipBars?'box of '+it.n+' candles ending '+it.skipBars+' closed bar'+(it.skipBars===1?'':'s')+' back':'box around the last '+it.n+' candles')+(it.eventMark?' with '+eventMarkLabel(it.eventMark):'');
      case 'ma':return it.type.toUpperCase()+' '+it.n;
      case 'ind':return NAME[it.type]+(it.n?' '+it.n:'');
      case 'signal':return (it.dir==='up'?'upward ':it.dir==='down'?'downward ':'')+it.type.toUpperCase()+' '+it.a+'/'+it.b+' crosses'+(it.rsi?' with RSI '+it.rsi.n+' '+it.rsi.op+' '+it.rsi.v:'');
      case 'confluence':return 'where the levels overlap';
    }
    return it.kind;
  }
  // ---------------------------------------------------------------- reading the candles (closed ones only, times in UTC seconds)
  const DAY=86400,sunday=(y,m,n)=>{const d=new Date(Date.UTC(y,m,1)).getUTCDay();return Date.UTC(y,m,1+(7-d)%7+(n-1)*7)/1000;},
    lastSunday=(y,m)=>{const end=new Date(Date.UTC(y,m+1,0));return Date.UTC(y,m+1,0)/1000-end.getUTCDay()*DAY;};
  const nyOff=t=>{const y=new Date(t*1000).getUTCFullYear();return t>=sunday(y,2,2)+7*3600&&t<sunday(y,10,1)+6*3600?-4*3600:-5*3600;},
    ukOff=t=>{const y=new Date(t*1000).getUTCFullYear();return t>=lastSunday(y,2)+3600&&t<lastSunday(y,9)+3600?3600:0;};
  const CRYPTO=new Set(['btc','eth','sol','xrp']);
  const dayKey=(t,dayOf)=>Math.floor((dayOf==='ny'?t+nyOff(t)+7*3600:t)/DAY),weekday=k=>(k+4)%7,trades=(k,m)=>CRYPTO.has(m)||weekday(k)>0&&weekday(k)<6;
  const weekKey=(k,m)=>Math.floor((k+(CRYPTO.has(m)?3:4))/7);
  function trueRange(B,n=14){let v=null;const out=B.map((b,i)=>{const r=i?Math.max(b.high-b.low,Math.abs(b.high-B[i-1].close),Math.abs(b.low-B[i-1].close)):b.high-b.low;v=v==null?r:(v*(n-1)+r)/n;return v;});return out;}
  function average(B,type,n){
    const c=B.map(b=>b.close),out=Array(c.length).fill(null);
    if(type==='sma'){let s=0;c.forEach((x,i)=>{s+=x;if(i>=n)s-=c[i-n];if(i>=n-1)out[i]=s/n;});return out;}
    if(type==='ema'){let s=0,e=null;c.forEach((x,i)=>{if(i<n){s+=x;if(i===n-1)e=s/n;}else e+=(x-e)*2/(n+1);if(e!=null)out[i]=e;});return out;}
    const wma=(v,k)=>v.map((_,i)=>{if(i<k-1)return null;let s=0;for(let j=0;j<k;j++){if(v[i-j]==null)return null;s+=v[i-j]*(k-j);}return s/(k*(k+1)/2);});
    if(type==='wma')return wma(c,n);
    const a=wma(c,Math.max(1,Math.floor(n/2))),b=wma(c,n);return wma(a.map((x,i)=>x==null||b[i]==null?null:2*x-b[i]),Math.max(1,Math.round(Math.sqrt(n))));
  }
  function wilder(B,n){
    const out=Array(B.length).fill(null);let g=0,l=0;
    for(let i=1;i<B.length;i++){const d=B[i].close-B[i-1].close,u=Math.max(d,0),w=Math.max(-d,0);
      if(i<=n){g+=u/n;l+=w/n;}else{g=(g*(n-1)+u)/n;l=(l*(n-1)+w)/n;}
      if(i>=n)out[i]=l===0?(g===0?50:100):100-100/(1+g/l);}
    return out;
  }
  const pivots=(B,k=3)=>{const H=[],L=[];for(let i=k;i<B.length-k;i++){let h=true,l=true;for(let j=1;j<=k&&(h||l);j++){if(B[i-j].high>=B[i].high||B[i+j].high>B[i].high)h=false;if(B[i-j].low<=B[i].low||B[i+j].low<B[i].low)l=false;}if(h)H.push(i);if(l)L.push(i);}return {H,L};};
  /* Supply and demand: the last candle against the move before a push of 1.5 average ranges within three candles that also closes past the
     five candles before it. A zone is dropped once a candle closes through it; the visits since are counted. */
  function zones(B,side,look=500,A=trueRange(B)){
    const up=side==='demand',out=[],from=Math.max(6,B.length-look);
    // At i+4 every possible confirmation is past. One later closing
    // extreme can reject a broken base before we scan all its visits.
    let later=up?Infinity:-Infinity;
    candidates:for(let i=B.length-2;i>=from;i--){
      if(i+4<B.length)later=up?Math.min(later,B[i+4].close):Math.max(later,B[i+4].close);
      const b=B[i];if(up?b.close>b.open:b.close<b.open)continue;
      let done=-1;
      for(let j=i+1;j<B.length&&j<=i+3;j++){
        const x=B[j];
        if(up?x.close>=b.high&&x.close-b.low>=1.5*A[i]:x.close<=b.low&&b.high-x.close>=1.5*A[i]){done=j;break;}
        if(up?x.close<x.open:x.close>x.open)continue candidates;
      }
      if(done<0)continue;
      const low=up?Math.min(b.low,B[i+1].low):Math.min(b.open,b.close),high=up?Math.max(b.open,b.close):Math.max(b.high,B[i+1].high);
      if(!(high>low)||(up?later<low:later>high))continue;
      for(let j=i-5;j<i;j++)if(up?B[done].close<=B[j].high:B[done].close>=B[j].low)continue candidates;
      if(out.some(z=>z.low<=high&&z.high>=low))continue;
      let visits=0,inside=true,broken=false;
      for(let j=done+1;j<B.length;j++){const x=B[j],hit=up?x.low<=high:x.high>=low;if(up?x.close<low:x.close>high){broken=true;break;}if(hit&&!inside)visits++;inside=hit;if(j===done+1&&hit)visits=Math.max(visits,1);}
      if(broken)continue;
      out.push({side,time:b.time,low,high,visits,push:Math.abs(B[done].close-(up?low:high))/A[i],confirmed:B[done].time});
    }
    return out;   // newest first
  }
  function levels(B,look=400,window=null){
    const W=window?.bars||B.slice(-look),A=window?.atr??trueRange(W).at(-1),{H,L}=pivots(W),pts=[...H.map(i=>({p:W[i].high,i})),...L.map(i=>({p:W[i].low,i}))].sort((a,b)=>a.p-b.p),out=[];
    let g=[];const flush=()=>{if(g.length>=2){const p=g.reduce((s,x)=>s+x.p,0)/g.length,is=g.map(x=>x.i).sort((a,b)=>a-b);out.push({price:p,touches:g.length,first:W[is[0]].time,last:W[is.at(-1)].time});}g=[];};
    for(const x of pts){if(g.length&&x.p-g[0].p>0.5*A)flush();g.push(x);}flush();
    const px=W.at(-1).close,rank=(x)=>x.touches-Math.abs(x.price-px)/(6*A);
    return {resistance:out.filter(x=>x.price>px).sort((a,b)=>rank(b)-rank(a)),support:out.filter(x=>x.price<=px).sort((a,b)=>rank(b)-rank(a))};
  }
  function trends(B,look=250,window=null){
    const W=window?.bars||B.slice(-look),A=window?.atr??trueRange(W).at(-1),P=pivots(W),res=[];
    for(const side of ['up','down']){const I=side==='up'?P.L:P.H,v=i=>side==='up'?W[i].low:W[i].high,s=side==='up'?1:-1;let best=null;
      for(let a=0;a<I.length;a++)for(let b=a+1;b<I.length;b++){
        const i=I[a],j=I[b];if(j-i<8||s*(v(j)-v(i))<=0)continue;
        const m=(v(j)-v(i))/(j-i),at=k=>v(i)+m*(k-i);let ok=true;
        for(let k=i;k<W.length;k++)if(s*(W[k].close-at(k))<-0.1*A){ok=false;break;}
        if(!ok)continue;
        const touches=I.filter(k=>k>=i&&Math.abs(v(k)-at(k))<=0.25*A),score=touches.length*10+j/W.length*8+(j-i)/W.length*4;
        if(!best||score>best.score)best={side,score,touches:touches.length,t1:W[i].time,p1:v(i),t2:W[j].time,p2:v(j),now:at(W.length-1)};
      }
      if(best)res.push(best);}
    return res;
  }
  // turns of at least `k` average ranges; the last point is the running extreme
  function swings(B,k=3,look=400,window=null){
    const W=window?.bars||B.slice(-look),A=(window?.atr??trueRange(W).at(-1))*k,out=[];if(W.length<20)return out;
    let dir=0,hi=0,lo=0;
    for(let i=1;i<W.length;i++){
      if(W[i].high>W[hi].high)hi=i;if(W[i].low<W[lo].low)lo=i;
      if(dir>=0&&W[hi].high-W[i].low>=A&&hi<i){out.push({kind:'high',i:hi,time:W[hi].time,price:W[hi].high});dir=-1;lo=i;for(let j=hi+1;j<=i;j++)if(W[j].low<W[lo].low)lo=j;hi=i;}
      else if(dir<=0&&W[i].high-W[lo].low>=A&&lo<i){out.push({kind:'low',i:lo,time:W[lo].time,price:W[lo].low});dir=1;hi=i;for(let j=lo+1;j<=i;j++)if(W[j].high>W[hi].high)hi=j;lo=i;}
      if(dir===1)lo=i;if(dir===-1)hi=i;
      if(dir===1){let m=out.at(-1).i;for(let j=m;j<=i;j++)if(W[j].high>=W[hi].high)hi=j;}
      if(dir===-1){let m=out.at(-1).i;for(let j=m;j<=i;j++)if(W[j].low<=W[lo].low)lo=j;}
    }
    if(dir===1)out.push({kind:'high',i:hi,time:W[hi].time,price:W[hi].high,running:true});
    if(dir===-1)out.push({kind:'low',i:lo,time:W[lo].time,price:W[lo].low,running:true});
    return out;
  }
  function structure(B){
    const S=swings(B),H=S.filter(x=>x.kind==='high').slice(-2),L=S.filter(x=>x.kind==='low').slice(-2);
    if(H.length<2||L.length<2)return {way:'unclear',why:'too few swings'};
    const h=H[1].price>H[0].price,l=L[1].price>L[0].price;
    return {way:h&&l?'up':!h&&!l?'down':'sideways',why:(h?'higher':'lower')+' high, '+(l?'higher':'lower')+' low'};
  }
  // One owner per closed snapshot. No computed series survives a new preview
  // or approval. A longer recovery read also gets its own calculations.
  function snapshotMath(B){
    const cache=new Map();
    const once=(key,compute)=>{
      if(!cache.has(key))cache.set(key,compute());
      return cache.get(key);
    };
    const ranges=()=>once('atr',()=>trueRange(B));
    const window=n=>once('window:'+n,()=>{
      const bars=B.length<=n?B:B.slice(-n);
      return {bars,atr:(bars===B?ranges():trueRange(bars)).at(-1)};
    });
    const ma=(type,n)=>once('ma:'+type+':'+n,()=>average(B,type,n));
    const latest=(type,n)=>{
      if(B.length<n)return null;
      if(!['hma','wma'].includes(type)||cache.has('ma:'+type+':'+n))return ma(type,n).at(-1);
      // The last Hull value needs only sqrt(n) recent weighted differences.
      // Keep the same summation order as the full signal series.
      return once('last:'+type+':'+n,()=>{
        const span=type==='hma'?Math.max(1,Math.round(Math.sqrt(n))):1;
        if(B.length<n+span-1)return null;
        const weighted=(i,k)=>{
          let total=0;
          for(let j=0;j<k;j++)total+=B[i-j].close*(k-j);
          return total/(k*(k+1)/2);
        };
        if(type==='wma')return weighted(B.length-1,n);
        let total=0;
        for(let j=0;j<span;j++){
          const i=B.length-1-j;
          total+=(2*weighted(i,Math.max(1,Math.floor(n/2)))-weighted(i,n))*(span-j);
        }
        return total/(span*(span+1)/2);
      });
    };
    return {ranges,window,ma,latest,rsi:n=>once('rsi:'+n,()=>wilder(B,n)),
      index:t=>once('index',()=>new Map(B.map((b,i)=>[b.time,i]))).get(t),
      zones:(side,n)=>once('zones:'+side+':'+n,()=>zones(B,side,n,ranges())).slice(),
      levels:()=>once('levels',()=>levels(B,400,window(400))),
      trends:()=>once('trends',()=>trends(B,250,window(250))).slice(),
      swings:()=>once('swings',()=>swings(B,3,400,window(400)))};
  }
  const signalWarmup=s=>Math.max(Math.max(s.a,s.b)*2,s.rsi?.n||0);
  function crossings(B,s,math=snapshotMath(B)){
    const a=math.ma(s.type,s.a),b=math.ma(s.type,s.b),r=s.rsi?math.rsi(s.rsi.n):null,warm=signalWarmup(s),out=[];let skipped=0;
    for(let i=1;i<B.length;i++){
      if(a[i]==null||b[i]==null||a[i-1]==null||b[i-1]==null||i<warm)continue;
      const up=a[i]>b[i]&&a[i-1]<=b[i-1],down=a[i]<b[i]&&a[i-1]>=b[i-1];
      if(!up&&!down||s.dir==='up'&&!up||s.dir==='down'&&!down)continue;
      if(r&&!(s.rsi.op==='above'?r[i]>s.rsi.v:r[i]<s.rsi.v)){skipped++;continue;}
      out.push({time:B[i].time,price:B[i].close,dir:up?'up':'down',rsi:r?.[i]});
    }
    return {hits:out,skipped,checked:Math.max(0,B.length-warm)};
  }
  function extremes(B){if(!B.length)return null;let h=B[0],l=B[0];for(const b of B){if(b.high>h.high)h=b;if(b.low<l.low)l=b;}return {high:h.high,ht:h.time,low:l.low,lt:l.time};}
  const stamp=t=>new Date(t*1000).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}).replace(',','')+' '+new Date(t*1000).toISOString().slice(11,16);
  const dayName=k=>new Date(k*DAY*1000).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
  /* One part of the plan on candles B (closed, UTC). ref = the time the reader stands at. Returns {lines, shapes, inds, code, marks, why}
     or {blocked}. Never fills a hole with something else: a shorter or older day is named as what it is. */
  function solve(it,B,o,math=snapshotMath(B)){
    const {market,sec,ref,fmt,dayOf}=o,last=B.at(-1),r={lines:[],shapes:[],inds:[],levels:[]};
    const ray=(t,p,text,col,dash)=>{r.shapes.push({type:'hr',t1:t,p1:p,...(col?{col}:{}),...(dash?{ls:'dash'}:{}),w:2},{type:'x',t1:t,p1:p,text,...(col?{col}:{})});r.levels.push({name:text,price:p});};
    if(!last)return {blocked:'no closed candles are loaded'};
    if(it.kind==='price'){
      const p=priceShapes(it.price,B,fmt,market);
      if(p.error)return {blocked:p.error};
      return {...r,shapes:p.add,lines:[p.what+'. These are your prices.'+p.warning]};
    }
    if(it.kind==='mtf')return root.AureumSaturnMtf?.solve(it,B,o)||{blocked:'the reading is not loaded on this page'};
    if(it.kind==='day'||it.kind==='week'){
      const now=dayKey(ref,dayOf),K=new Map();
      for(const b of B){const k=dayKey(b.time,dayOf);if(!trades(k,market))continue;const g=it.kind==='week'?weekKey(k,market):k;if(!K.has(g))K.set(g,[]);K.get(g).push(b);}
      const cur=it.kind==='week'?weekKey(now,market):now,keys=[...K.keys()].sort((a,b)=>a-b),g=it.which==='today'?keys.filter(k=>k===cur).at(-1):keys.filter(k=>k<cur).at(-1);
      if(g==null)return {blocked:it.which==='today'?'today has no closed candle yet':'the candles do not reach back to '+(it.kind==='week'?'last week':'the day before'),need:'history'};
      if(it.which!=='today'&&g===keys[0]&&!B.some(b=>dayKey(b.time,dayOf)<(it.kind==='week'?dayKey(K.get(g)[0].time,dayOf):g)))return {blocked:'the candles start inside '+(it.kind==='week'?'last week':'that day')+', so its high and low are not certain',need:'history'};
      const X=K.get(g),e=extremes(X),name=it.kind==='week'?'Last week':it.which==='today'?'Today':'Previous day',first=dayKey(X[0].time,dayOf);
      const label=it.kind==='week'?'last week (from '+dayName(first).replace(/^\w+ /,'')+')':it.which==='today'?'today so far':dayName(g);
      const parts=[];
      if(it.only!=='low'){ray(e.ht,e.high,name+' high',null,it.kind==='week');parts.push('high '+fmt(e.high)+' ('+stamp(e.ht)+')');}
      if(it.only!=='high'){ray(e.lt,e.low,name+' low',null,it.kind==='week');parts.push('low '+fmt(e.low)+' ('+stamp(e.lt)+')');}
      let s=label[0].toUpperCase()+label.slice(1)+': '+parts.join(', ')+'.';
      if(it.kind==='day'&&it.which!=='today'){
        if(now-g>1)s+=' That is the last day that traded; '+(trades(now-1,market)?'the day after it has no candles here.':'the days since were a weekend.');
        const full=Math.round(DAY/sec*(CRYPTO.has(market)||dayOf!=='ny'?1:23/24));if(sec<DAY&&X.length<full*0.6)s+=' A short day: '+X.length+' of about '+full+' candles.';
      }
      if(dayOf==='ny')s+=' Days turn at 17:00 New York.';
      r.lines.push(s);return r;
    }
    if(it.kind==='session'){
      if(sec>3600)return {blocked:'a session needs candles of one hour or less',need:'lower'};
      const Z={asia:[()=>9*3600,9,18,'Asian'],london:[ukOff,8,17,'London'],ny:[nyOff,8,17,'New York']}[it.name];
      const D=new Map();for(const b of B){const t=b.time+Z[0](b.time),k=Math.floor(t/DAY),h=(t%DAY)/3600;if(h>=Z[1]&&h<Z[2]&&trades(k,market)){if(!D.has(k))D.set(k,[]);D.get(k).push(b);}}
      const k=[...D.keys()].sort((a,b)=>b-a)[0];if(k==null)return {blocked:'no '+Z[3]+' session in the candles',need:'history'};
      const X=D.get(k),e=extremes(X),end=k*DAY+Z[2]*3600-Z[0](X[0].time),open=ref<end,parts=[];
      if(it.only!=='low'){ray(e.ht,e.high,Z[3]+' high','gold');parts.push('high '+fmt(e.high)+' ('+stamp(e.ht)+')');}
      if(it.only!=='high'){ray(e.lt,e.low,Z[3]+' low','gold');parts.push('low '+fmt(e.low)+' ('+stamp(e.lt)+')');}
      r.lines.push(Z[3]+' session of '+dayName(k)+(open?', still open':'')+': '+parts.join(', ')+'.');return r;
    }
    if(it.kind==='zone'){
      if(B.length<40)return {blocked:'at least 40 closed candles are needed',need:'history'};
      const A=math.ranges().at(-1),miss=[];
      for(const side of it.side==='both'?['demand','supply']:[it.side]){
        let Z=math.zones(side,it.look||500);
        if(it.pick==='nearest')Z.sort((a,b)=>Math.abs((a.low+a.high)/2-last.close)-Math.abs((b.low+b.high)/2-last.close));
        if(it.pick==='fresh')Z=Z.filter(z=>!z.visits);
        if(it.pick==='strongest')Z.sort((a,b)=>b.push-a.push);
        Z=Z.slice(it.back||0,(it.back||0)+(it.count||1));
        if(!Z.length){miss.push('no '+(it.pick==='fresh'?'untouched ':it.back?'older ':'')+'unbroken '+side+' zone in the last '+Math.min(it.look||500,B.length)+' candles');continue;}
        for(const z of Z){
          const text=(it.frame?flabel(it.frame)+' ':'')+side,col=side==='demand'?'up':'dn';
          const close=B[math.index(z.confirmed)]?.close,i=math.index(z.time);
          const prior=B.slice(i-5,i),up=side==='demand';
          const edge=up?Math.max(...prior.map(b=>b.high)):Math.min(...prior.map(b=>b.low));
          const atr=math.ranges()[i],threshold=up?B[i].low+1.5*atr:B[i].high-1.5*atr;
          (r.proof??=[]).push({side,time:z.time,low:z.low,high:z.high,edge,threshold,confirmed:z.confirmed,close,visits:z.visits});
          r.shapes.push({type:'r',t1:z.time,p1:z.high,t2:last.time,p2:z.low,col},{type:'x',t1:z.time,p1:z.high,text,col});
          r.levels.push({name:text+' zone',price:(z.low+z.high)/2,low:z.low,high:z.high,edge:side==='demand'?z.high:z.low});
          const d=side==='demand'?last.close-z.high:z.low-last.close;
          r.lines.push((it.frame?flabel(it.frame)+' ':'')+side+' '+fmt(z.low)+' to '+fmt(z.high)+', from '+stamp(z.time)+': price left it by '+z.push.toFixed(1)+' average ranges, '+(z.visits?'visited '+z.visits+(z.visits===1?' time':' times')+' since':'not visited since')+(d<=0?', price is in it now':', '+(d/A).toFixed(1)+' average candles away')+'.');
        }
      }
      if(!r.shapes.length)return {blocked:miss.join(' and ')};
      if(miss.length)r.lines.push(miss.join(' and ').replace(/^./,x=>x.toUpperCase())+'.');
      return r;
    }
    if(it.kind==='sr'){
      if(it.selected){
        const x=it.selected;
        if(!o.confirmedLevel)return {blocked:'the compared level could not be confirmed. Compare the levels again'};
        ray(x.first,x.price,flabel(it.frame)+' '+it.side,it.side==='support'?'up':'dn',true);
        r.lines.push(flabel(it.frame)+' '+it.side+' at '+fmt(x.price)+' ('+x.touches+' turns, last '+stamp(x.last)+' UTC).');
        return r;
      }
      if(B.length<60)return {blocked:'at least 60 closed candles are needed',need:'history'};
      const L=math.levels(),miss=[],n=it.count||(it.side==='both'?2:2);
      for(const side of it.side==='both'?['resistance','support']:[it.side]){
        const X=L[side].slice(0,n);if(!X.length){miss.push('no '+side+' with two turns '+(side==='support'?'below':'above')+' price');continue;}
        X.forEach(x=>{ray(x.first,x.price,(it.frame?flabel(it.frame)+' ':'')+side,side==='support'?'up':'dn',true);});
        r.lines.push(side[0].toUpperCase()+side.slice(1)+' '+X.map(x=>fmt(x.price)+' ('+x.touches+' turns, last '+stamp(x.last)+')').join(', ')+'.');
      }
      if(!r.shapes.length)return {blocked:miss.join(' and ')};
      if(miss.length)r.lines.push(miss.join(' and ').replace(/^./,x=>x.toUpperCase())+'.');
      return r;
    }
    if(it.kind==='trend'){
      let X=math.trends();if(it.side)X=X.filter(x=>x.side===it.side);
      else if(!it.count||it.count<2)X=X.sort((a,b)=>b.score-a.score).slice(0,1);
      if(!X.length)return {blocked:'no '+(it.side?it.side+'-':'')+'trend line holds: every one through two turns has a close beyond it'};
      for(const x of X){r.shapes.push({type:'t',t1:x.t1,p1:x.p1,t2:x.t2,p2:x.p2,ext:true,w:2,col:x.side==='up'?'up':'dn'});r.levels.push({name:x.side+'-trend line',price:x.now});
        const span=math.index(x.t2)-math.index(x.t1);
        (r.proof??=[]).push({...x,span,atr:math.window(250).atr});
        r.lines.push((x.side==='up'?'Rising':'Falling')+' line through '+fmt(x.p1)+' ('+stamp(x.t1)+') and '+fmt(x.p2)+' ('+stamp(x.t2)+'), '+x.touches+' touches, no close through it. It stands at '+fmt(x.now)+' now'+(x.touches<3?'. Two touches only: a third would confirm it':'')+'.');}
      return r;
    }
    if(it.kind==='fib'){
      const S=math.swings(),a=S.at(-2),b=S.at(-1);if(!a||!b||a.time===b.time)return {blocked:'no swing of three average candle ranges in the last candles'};
      r.proof=[{a,b,threshold:math.window(400).atr*3}];
      if(it.percents){
        if(!validFibLevels(it.percents))return {blocked:'invalid retracement percentages'};
        // The chart's native fib has a fixed grid. Use the existing ray and
        // text tools so only the percentages actually requested are drawn.
        const labels=[];
        for(const n of it.percents){
          const price=b.price-(b.price-a.price)*(n/100),name='Fib '+n+'%';
          ray(b.time,price,name);
          labels.push(name+' at '+fmt(price));
        }
        r.lines.push('Fibonacci from '+fmt(a.price)+' ('+stamp(a.time)+') to '+fmt(b.price)+' ('+stamp(b.time)+'). Labelled rays — '+labels.join(', ')+'.'+(b.running?' The swing endpoint can still move.':''));
        return r;
      }
      const lv=[0.382,0.5,0.618].map(x=>[x,b.price-(b.price-a.price)*x]);
      r.shapes.push({type:'f',t1:a.time,p1:a.price,t2:b.time,p2:b.price});for(const [x,p] of lv)r.levels.push({name:'Fibonacci '+x*100+'%',price:p});
      r.lines.push('Fibonacci on the last swing '+(b.kind==='high'?'up':'down')+', '+fmt(a.price)+' ('+stamp(a.time)+') to '+fmt(b.price)+' ('+stamp(b.time)+'): '+lv.map(([x,p])=>x*100+'% '+fmt(p)).join(', ')+(b.running?'. The swing is still running, so its end can move':'')+'.');
      return r;
    }
    if(it.kind==='range'){
      const skip=it.skipBars??0,need=it.n+skip;
      if(!Number.isSafeInteger(skip)||skip<0||!Number.isSafeInteger(it.n)||it.n<2||need>B.length)return {blocked:'only '+B.length+' closed candles are loaded, not '+need};
      const X=B.slice(B.length-need,B.length-skip),e=extremes(X),end=X.at(-1);
      r.shapes.push({type:'r',t1:X[0].time,p1:e.high,t2:end.time,p2:e.low});r.levels.push({name:'box high',price:e.high},{name:'box low',price:e.low});
      rangeSamples.set(r.shapes[0],{bars:B,sec});
      if(it.eventMark){
        const mark=rangeMarkup(it.eventMark,X,B.slice(B.length-skip),sec,fmt);
        if(mark.error)return {blocked:mark.error};
        r.shapes.push(...mark.shapes);r.lines.push(mark.detail);
      }
      r.lines.push('Box of '+it.n+' candles: '+fmt(e.low)+' to '+fmt(e.high)+', since '+stamp(X[0].time)+(skip?', ending '+stamp(end.time)+' ('+skip+' closed bar'+(skip===1?'':'s')+' back)':'')+'.');return r;
    }
    if(it.kind==='ma'){
      if(!Number.isInteger(it.n)||!(it.n>=2&&it.n<=1000))return {blocked:'a whole length from 2 to 1000 is needed'};
      const v=math.latest(it.type,it.n);if(v==null){
        const needed=it.type==='hma'?it.n+Math.round(Math.sqrt(it.n))-1:it.n;
        return {blocked:it.type.toUpperCase()+' '+it.n+' needs '+needed+' closed candles; '+B.length+' are loaded',need:'history'};
      }
      r.inds.push({t:it.type,n:it.n});r.levels.push({name:it.type.toUpperCase()+' '+it.n,price:v});
      r.lines.push(it.type.toUpperCase()+' '+it.n+' at '+fmt(v)+', price is '+(last.close>=v?'above':'below')+' it.');return r;
    }
    if(it.kind==='ind'){
      const n=it.n||indicatorLengths[it.type];
      r.inds.push({t:it.type,...(n?{n}:{})});r.lines.push(NAME[it.type]+(n?' '+n:'')+(it.type==='rsi'&&B.length>n*3?' at '+math.rsi(n).at(-1).toFixed(0):'')+'.');return r;
    }
    if(it.kind==='signal'){
      if(it.a===it.b)return {blocked:'the two averages are the same'};
      if(B.length<signalWarmup(it)+20)return {blocked:'too few closed candles for these lengths; '+B.length+' are loaded',need:'history'};
      const X=crossings(B,it,math);
      r.code=script(it);r.marks=X.hits;
      const l=X.hits.at(-1);r.lines.push(title(it)[0].toUpperCase()+title(it).slice(1)+': '+X.hits.length+' in '+X.checked+' closed candles'+(it.rsi?' ('+X.skipped+' left out by the RSI)':'')+(l?', last '+l.dir+' at '+fmt(l.price)+' on '+stamp(l.time)+(l.rsi!=null?' with RSI '+l.rsi.toFixed(0):''):'')+'. The marks keep updating as candles close. A cross is a mark, not a tested edge.');
      return r;
    }
    return {blocked:'I can’t draw that yet'};
  }
  // The rule as a small chart script. Only checked numbers go into it, never words of the reader.
  function script(s){
    const n=(v,lo,hi)=>{const x=Number(v);if(!Number.isFinite(x)||x<lo||x>hi)throw Error('Out of range');return String(x);},f={ema:'ta.ema',sma:'ta.sma',wma:'ta.wma',hma:'ta.hma'}[s.type];
    if(!f)throw Error('Unknown average');
    return {name:('Saturn '+s.type.toUpperCase()+' '+n(s.a,2,1000)+'/'+n(s.b,2,1000)+(s.rsi?' RSI '+n(s.rsi.n,2,200)+(s.rsi.op==='above'?' > ':' < ')+n(s.rsi.v,0,100):'')).slice(0,40),
      code:['//@version=5','indicator("Saturn '+s.type.toUpperCase()+' cross", overlay=true)','a = '+f+'(close, '+n(s.a,2,1000)+')','b = '+f+'(close, '+n(s.b,2,1000)+')',
        'ok = '+(s.rsi?'ta.rsi(close, '+n(s.rsi.n,2,200)+') '+(s.rsi.op==='above'?'>':'<')+' '+n(s.rsi.v,0,100):'true'),
        ...(s.dir!=='down'?['plotshape(ta.crossover(a, b) and ok and barstate.isconfirmed, title="Cross up", style=shape.triangleup, location=location.belowbar, color=color.green, size=size.small)']:[]),
        ...(s.dir!=='up'?['plotshape(ta.crossunder(a, b) and ok and barstate.isconfirmed, title="Cross down", style=shape.triangledown, location=location.abovebar, color=color.red, size=size.small)']:[])].join('\n')+'\n'};
  }
  function overlap(parts,A,fmt){
    const L=parts.flatMap((p,i)=>(p.levels||[]).map(x=>({...x,i}))),tol=0.35*A,best=[];
    for(const a of L){const g=[a];for(const b of L)if(b.i!==a.i&&!g.some(x=>x.i===b.i)&&(Math.abs(a.price-b.price)<=tol||b.low!=null&&a.price>=b.low&&a.price<=b.high))g.push(b);if(g.length>1)best.push(g);}
    best.sort((a,b)=>b.length-a.length);const out=[];
    for(const g of best){const P=g.map(x=>x.price),lo=Math.min(...P),hi=Math.max(...P);if(out.some(o=>lo<=o.high+tol&&hi>=o.low-tol))continue;out.push({low:lo,high:hi,names:g.map(x=>x.name)});if(out.length===3)break;}
    return out.length?{levels:[],inds:[],shapes:out.map(o=>({type:'b',price:(o.low+o.high)/2,hw:Math.max((o.high-o.low)/2,0.08*A),col:'gold'})),lines:out.map(o=>'Overlap near '+fmt((o.low+o.high)/2)+': '+o.names.join(', ')+'.')}:{blocked:'none of these levels meet within a third of an average candle'};
  }
  // ---------------------------------------------------------------- changing a plan in words: all of the sentence, or nothing
  function revise(text,spec){
    const scoped=/^(?:(?:actually|no|sorry)[, ]+)?(?:move|switch|change|retarget) (?:the |this |my )?(?:whole |entire )?(?:chart )?(?:plan|preview) (?:from (.+?) )?to (.+?)(?: instead)?[.!]*$/i.exec(text.trim());
    if(scoped){
      const from=scoped[1]&&planDestinations(scoped[1].toLowerCase()),to=planDestinations(scoped[2].toLowerCase());
      if(!to||to.length!==1||scoped[1]&&(!from||from.length!==1))
        return {ask:'Name one destination for the whole plan. For example, “move the plan to gold 1h”.'};
      if(from&&Object.entries(from[0]).some(([key,value])=>spec[key]!==value))
        return {ask:'That source does not match the explicit plan settings. Name just the new destination.'};
      const next=Object.assign(clone(spec),to[0]);
      const pinned=next.items.filter(x=>x.frame&&x.frame!==next.frame);
      const said=['plan target '+[next.market?.toUpperCase(),next.frame].filter(Boolean).join(' ')];
      if(pinned.length)said.push('kept separate timeframes for '+pinned.map(title).join(', '));
      return {spec:next,said};
    }
    const q=normal(text).replace(/~/g,'').replace(/[.!]+$/,'').replace(/^(?:(?:ok|okay|yes|please|and|now|hey|saturn|actually|can you|could you|just|instead|well|sorry|also)[, ]+|no, *)*/,'').replace(/,? (?:please|thanks|thank you|now)$/,'').trim();
    if(!q||q.length>200)return null;
    // a second verb starts a second change; “add a fib and vwap” is one
    const verbs=/^(?:and |then |also )*(?:add|remove|drop|delete|change|make|set|use|switch|swap|replace|put|take|show|only|keep|move|raise|lower|turn|lose|include|draw|hide|skip)\b/;
    const parts=[];for(const x of q.split(/\s*(?:,|;| and then | and | then | plus )\s*/).filter(Boolean)){if(parts.length&&!verbs.test(x))parts[parts.length-1]+=' and '+x;else parts.push(x);}
    if(parts.length>6)return {ask:'That is more than six changes. Tell me the first few.'};
    // A single disposable working copy is isolated from both the live draft
    // and its history. Incomplete edits never publish any of its mutations.
    const s=clone(spec),said=[];
    if(parts.length<2)return one(q,s);
    let odd=null;
    for(const p of parts){const x=one(p,s);if(!x){odd??=p;continue;}if(x.ask)return x;said.push(...x.said);}
    if(odd)return said.length?{ask:'I did not understand “'+odd+'”.'}:null;
    return {spec:s,said};
  }
  function one(q,s){
    const I=s.items,sig=I.find(x=>x.kind==='signal'),mas=I.filter(x=>x.kind==='ma'),done=(...said)=>({spec:s,said});
    let m;
    const length=(from,to)=>{
      to=+to;if(!(to>=2&&to<=1000&&to%1===0))return {ask:'An average needs a whole length from 2 to 1000.'};
      if(sig&&(sig.a===from?sig.b:sig.b===from?sig.a:null)===to)return {ask:'Both averages would be '+to+'. Pick another length.'};
      for(const x of mas)if(x.n===from)x.n=to;if(sig){if(sig.a===from)sig.a=to;else if(sig.b===from)sig.b=to;}
      return done('average '+from+' is now '+to);};
    if((m=/^(?:(?:change|make|set|move|put|turn|switch|use|try|want|bump|adjust)\s)?(?:the |my )?(slow(?:er|est)?|fast(?:er|est)?|long(?:er)?|short(?:er)?|big(?:ger)?|small(?:er)?)(?: (?:one|ema|sma|wma|hma|average|ma|moving average|line|period|length))*(?: (?:to|at|be|is|should be|into|as|a|with))* (\d+)$/.exec(q))){
      const n=(sig?[sig.a,sig.b]:mas.map(x=>x.n)).sort((a,b)=>a-b);if(n.length<2)return n.length?{ask:'There is only one average in the plan, '+n[0]+'. Shall I change that one?'}:null;
      return length(/^(?:slow|long|big)/.test(m[1])?n.at(-1):n[0],m[2]);}
    if((m=/^(?:(?:use|make it|try|with|want|set) )?(?:a |an |the )?(?:ema |sma )?(\d+) (?:instead of|rather than|not) (?:the )?(?:ema |sma )?(\d+)$/.exec(q)))m=[0,m[2],m[1]];
    else m=/^(?:change|swap|replace|switch|make|turn|move) (?:the )?(?:ema |sma |average |rsi )?(\d+)(?: ema| sma| average| one)? (?:to|with|for|by|into|a|an)(?: an?| the)? ?(?:ema |sma |rsi )?(\d+)(?: ema| sma)?$/.exec(q);
    if(m){const from=+m[1],to=+m[2],slots=[];
      if(mas.some(x=>x.n===from)||sig&&(sig.a===from||sig.b===from))slots.push('average');if(sig?.rsi?.v===from)slots.push('RSI limit');if(sig?.rsi?.n===from)slots.push('RSI length');if(I.some(x=>x.kind==='ind'&&x.n===from))slots.push('indicator');if(I.some(x=>x.kind==='range'&&x.n===from))slots.push('box');
      if(!slots.length)return {ask:'There is no '+from+' in the plan. It has '+I.map(title).join(', ')+'.'};
      const named=/rsi/.test(q)&&slots.some(x=>/RSI/.test(x))?slots.filter(x=>/RSI/.test(x)):/ema|sma|average/.test(q)?slots.filter(x=>x==='average'):slots;
      if(named.length!==1)return {ask:from+' is both the '+slots.join(' and the ')+'. Which one should become '+to+'?'};
      if(named[0]==='average')return length(from,to);
      if(named[0]==='RSI limit'){if(to<0||to>100)return {ask:'RSI runs from 0 to 100.'};sig.rsi.v=to;}
      else if(named[0]==='RSI length'){if(to<2||to>200)return {ask:'An RSI length runs from 2 to 200.'};sig.rsi.n=to;}
      else for(const x of I)if((named[0]==='box'?x.kind==='range':x.kind==='ind')&&x.n===from)x.n=to;
      return done(named[0]+' is now '+to);}
    if(/^(?:remove|drop|delete|lose|take (?:off|out|away)|without|no|turn off|get rid of|skip) (?:the )?(?:rsi(?: (?:filter|limit|condition|rule))?|filter)$/.test(q)&&sig?.rsi){delete sig.rsi;return done('no RSI filter');}
    if(/\brsi\b|limit|threshold|filter/.test(q)&&!/^(?:remove|drop|delete|add)\b/.test(q)&&(m=/^(?:(?:change|make|set|use|only|when|if|with|put|move|raise|lower|try) )*(?:it )?(?:the )?(?:rsi|limit|threshold|filter)(?: (?:limit|threshold|filter|level|value|(\d+)))?(?: (?:to|at|is|be|should be))*(?: (above|below|over|under))? (\d+(?:\.\d+)?)(?: instead)?$/.exec(q))){
      if(!sig)return {ask:'There are no crosses in the plan for an RSI limit to filter.'};
      if(!m[2]&&/rsi/.test(q)&&!/limit|threshold|filter|level/.test(q))return {ask:'Is '+m[3]+' the RSI length or its limit?'};
      const v=+m[3];if(v<0||v>100)return {ask:'RSI runs from 0 to 100.'};
      const op=m[2]?/^(?:above|over)$/.test(m[2])?'above':'below':sig.rsi?.op;if(!op)return {ask:'Should the RSI be above or below '+v+'?'};
      sig.rsi={n:m[1]?+m[1]:sig.rsi?.n||14,op,v};return done('RSI '+sig.rsi.n+' '+op+' '+v);}
    if((m=/^(?:(?:change|make|set|use) )?(?:the )?rsi (?:length|period)(?: (?:to|at|is))? (\d+)$/.exec(q))){if(!sig?.rsi)return {ask:'The plan has no RSI filter.'};const n=+m[1];if(n<2||n>200)return {ask:'An RSI length runs from 2 to 200.'};sig.rsi.n=n;return done('RSI length '+n);}
    const zs=I.filter(x=>x.kind==='zone');
    if((m=/^(?:(?:use|show|make it|make that|try|switch to|change (?:it |that )?to|want|give me|swap to|go with|do) )?(?:the )?(?:latest )?(supply|demand|both(?: sides| of them| zones)?|supply and demand)(?: zones?| side)?( instead)?$/.exec(q))&&(m[2]||/^(?:use|switch|change|make|swap|try|go|both)/.test(q))&&zs.length){
      const side=/^(?:both|supply and)/.test(m[1])?'both':m[1];if(zs.length>1)s.items=I.filter(x=>x.kind!=='zone'||x===zs[0]);const z=s.items.find(x=>x.kind==='zone');z.side=side;delete z.back;return done(title(z));}
    if((m=/^(?:(?:show|use|try|give me|take|go to|what about) )?(?:me )?(?:the |an )?(?:(one|zone) before(?: (?:that|it))?|(older|earlier|other|previous|another|next)(?: older| earlier)? (?:one|zone))(?: instead)?$/.exec(q))&&zs.length){
      if(zs.length>1)return {ask:'Which zone: '+zs.map(title).join(' or ')+'?'};zs[0].back=(zs[0].back||0)+1;return done('the zone before that one');}
    if((m=/^(?:(?:use|show|try|take|make it|want|give me) )?(?:the )?(nearest|closest|freshest|fresh|untested|untouched|strongest|latest|newest)(?: (?:one|zones?|demand|supply|zones? only))?(?: instead)?$/.exec(q))&&zs.length){
      const p=/^(?:near|clos)/.test(m[1])?'nearest':/^(?:fresh|unt)/.test(m[1])?'fresh':/^str/.test(m[1])?'strongest':null;for(const z of zs){delete z.back;if(p)z.pick=p;else delete z.pick;}return done(zs.map(title).join(' and '));}
    if(sig&&(m=/^(?:(?:only|just|show|mark|keep|use) )*(?:the )?(?:(bullish|up|upward|buy)|(bearish|down|downward|sell)|(both|all))(?: (?:crosses|crossings|ones|directions?|ways|sides?|signals?|crossovers?))+(?: only)?$/.exec(q))){sig.dir=m[1]?'up':m[2]?'down':'both';return done(sig.dir==='both'?'both crossing directions':'only '+(m[1]?'upward':'downward')+' crosses');}
    if((mas.length||sig)&&(m=/^(?:make (?:them|it|those)|use|switch (?:them |it )?to|change (?:them |it )?to|as) ?(?:an? )?(ema|sma|wma|hma)s?(?: instead)?$/.exec(q))){for(const x of mas)x.type=m[1];if(sig)sig.type=m[1];return done(m[1].toUpperCase()+' averages');}
    const T=lex(q);
    if(/^(?:use |with |on )?(?:utc|midnight) (?:days?|time|day boundary)$/.test(q)){s.dayOf=null;return done('UTC days');}
    if(T.length&&T.every(x=>['nyday','stop','when'].includes(x.t))&&T.some(x=>x.t==='nyday')){s.dayOf='ny';return done('days that turn at 17:00 New York');}
    if(T.some(x=>x.t==='market'||x.t==='frame')&&T.every(x=>['market','frame','stop','panel'].includes(x.t))&&T.filter(x=>x.t==='market').length<2&&T.filter(x=>x.t==='frame').length<2){
      const k=T.find(x=>x.t==='market')?.k,f=T.find(x=>x.t==='frame')?.id;if(k)s.market=k;if(f)s.frame=f;return done('the plan is for '+[k&&k.toUpperCase(),f].filter(Boolean).join(' '));}
    if((m=/^(?:remove|drop|delete|lose|take (?:off|out|away)|without|get rid of|no|skip|leave out|hide|ditch|forget|not) (?:the |that |those |any |my )?(.+)$/.exec(q))){
      const r=parse(m[1],{min:1,follow:true}),W=r?.spec.items||[],bare=lex(m[1]),all=bare.some(x=>x.t==='ma')&&!bare.some(x=>x.t==='num'),cross=bare.some(x=>x.t==='cross');
      const named=picker(m[1],s.market||null);
      if(named&&(named.foreign||named.negated||named.vague||named.nth||named.end||named.at!=null||named.above!=null||named.below!=null||named.n!=null))return {ask:'Approve the plan first, then name the one to remove.'};
      const hit=x=>all&&!cross&&(x.kind==='ma'||x.kind==='signal')||cross&&x.kind==='signal'||W.some(w=>w.kind===x.kind&&(w.kind==='ma'?w.n===x.n:w.kind==='ind'?w.type===x.type:w.kind==='session'?w.name===x.name:true))||x.kind==='zone'&&bare.some(y=>y.t==='zone')||x.kind==='signal'&&W.some(w=>w.kind==='ma'&&(w.n===x.a||w.n===x.b));
      const gone=I.filter(hit);if(!gone.length)return bare.some(x=>!['stop','word','cut'].includes(x.t))?{ask:'The plan has no '+m[1]+'. It has '+I.map(title).join(', ')+'.'}:null;
      const side=W.length===1&&(W[0].kind==='zone'||W[0].kind==='sr')&&W[0].side!=='both'&&gone.find(x=>x.kind===W[0].kind&&x.side==='both');
      if(side){side.side={demand:'supply',supply:'demand',support:'resistance',resistance:'support'}[W[0].side];return done('only the '+side.side+(side.kind==='zone'?' zone':'')+' is left');}
      if(gone.length===I.length)return {ask:'That would leave the plan empty. Say “cancel” to drop the whole plan.'};
      const removed=new Set(gone);
      s.items=I.filter(x=>!removed.has(x));return done('without '+gone.map(title).join(', '));}
    if((m=/^(?:add|include|put(?: in| on)?|show|draw|mark|plot|give me|throw in|highlight|want|with)(?: me)?(?: also)? (.+?)(?: too| as well| also)?$/.exec(q))||/^(?:fib|vwap|macd)/.test(q)&&(m=[0,q])){
      const r=parse(m[1],{min:1,follow:true});if(!r||!r.spec.items.length&&!r.asks.length)return null;
      if(r.asks.length){const pair=r.asks.find(a=>a.kind==='pair');if(pair&&r.asks.length===1&&!pair.one&&mas.length===2&&mas[0].type===mas[1].type)r.spec.items.push({kind:'signal',type:mas[0].type,a:mas[0].n,b:mas[1].n,dir:pair.dir||'both',...(pair.filter?{rsi:pair.filter}:{})});else return {ask:r.asks[0].text};}
      const existing=new Set(I.map(title)),fresh=r.spec.items.filter(x=>!existing.has(title(x)));
      if(!fresh.length){const name=title(r.spec.items[0]);return {ask:name[0].toUpperCase()+name.slice(1)+' is already in the plan.'};}
      if(I.length+fresh.length>14)return {ask:'A plan holds 14 parts at most.'};
      I.push(...fresh);if(r.spec.market)s.market=r.spec.market;if(r.spec.frame)s.frame=r.spec.frame;return done('added '+fresh.map(title).join(', '));}
    return null;
  }
  // ---------------------------------------------------------------- the conversation and the page
  const STATE=new WeakMap(),HOUR=3600e3;
  const state=env=>{let s=STATE.get(env);if(!s)STATE.set(env,s={draft:null,past:[],done:[],paused:null,near:false,at:0});return s;};
  const store=(env,edit)=>{try{const m=env.load?.()||{},p=m.planner&&typeof m.planner==='object'?m.planner:{};if(!edit)return p;edit(p);m.planner=p;env.save(m);return p;}catch{return {};}};
  const say=(ok,text,more)=>({ok,go:null,text,...more});
  const plainError=e=>e&&e.plain?e.message:'The page did not confirm it.';
  const where=c=>c.market.toUpperCase()+' '+flabel(c.frame);
  const formatter=(cx,B)=>{try{const f=cx?.fmt;if(f)return v=>f(v);}catch{}const p=B?.at(-1)?.close||1,d=p>500?1:p>20?2:5;return v=>Number(v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});};
  async function rows(env,k,tf,n,current=()=>true){
    let B=null;
    if(env.deskCan?.('rows'))try{B=await env.desk({do:'rows',k,tf,n});}catch{}
    if((!Array.isArray(B)||!B.length)&&current())B=await env.candles?.(k,tf,n);
    return Array.isArray(B)?B:[];
  }
  // One immutable price observation per timestamp, scoped to this plan read.
  // Conflicting copies cannot safely establish a swing or a moving average.
  function closedSnapshot(bars,sec,ref){
    if(!(sec>0))return {error:'the chart interval is unavailable'};
    const seen=new Map();
    let ordered=true,lastTime=-Infinity;
    for(const b of bars){
      if(!b||![b.time,b.open,b.high,b.low,b.close].every(Number.isFinite)||b.time+sec>ref)continue;
      const prior=seen.get(b.time);
      if(prior){
        if(['open','high','low','close','volume'].some(k=>b[k]!==prior[k]))
          return {error:'conflicting candles at the same time. Refresh the chart'};
        continue;
      }
      if(b.time<lastTime)ordered=false;
      lastTime=b.time;
      seen.set(b.time,{...b});
    }
    const unique=[...seen.values()];
    if(!ordered)unique.sort((a,b)=>a.time-b.time);
    return {bars:unique};
  }
  const indicatorLengths={rsi:14,atr:14,bb:20,stoch:14,adx:14,cci:20,donch:20,kc:20,st:10};
  // Keys are local to a single workOut. Preserve ordering of lists and every
  // setting, including filters and event markers that titles do not mention.
  function calculationIdentity(item,frame,look,evidence=false){
    if(!['ma','ind','signal','range','zone','sr','trend','fib','session','day','week'].includes(item.kind)||item.selected&&!evidence)return null;
    const fields={...item};
    if(evidence||['ma','ind','signal','range','day','week','session'].includes(item.kind))fields.frame||=frame;
    if(item.kind==='range')fields.skipBars??=0;
    if(item.kind==='zone')fields.look||=look||500;
    if(item.kind==='ind'&&!item.n&&Object.hasOwn(indicatorLengths,item.type))fields.n=indicatorLengths[item.type];
    const normalize=(value,depth=0)=>{
      if(depth>6)throw Error();
      if(Array.isArray(value))return value.map(v=>normalize(v,depth+1));
      if(value&&typeof value==='object'){
        if(Object.prototype.toString.call(value)!=='[object Object]')throw Error();
        return Object.fromEntries(Object.keys(value).sort().map(k=>[k,normalize(value[k],depth+1)]));
      }
      if(value===null||typeof value==='string'||typeof value==='boolean'||Number.isFinite(value)||value===undefined)return value;
      throw Error();
    };
    try{return JSON.stringify(normalize(fields));}catch{return null;}
  }
  function copyCalculation(part,it){
    const result=clone(part);
    result.it=it;
    const sample=rangeSamples.get(part.shapes?.[0]);
    if(sample)rangeSamples.set(result.shapes[0],sample);
    return result;
  }
  /* Everything the plan needs, worked out: which chart, each part's evidence and drawings. Reads only. */
  async function workOut(env,spec,observeClosed){
    const st=env.chartState?.();if(!st||st.ready===false)return {error:'The chart is still loading. Try again in a moment.'};
    if(spec.panel&&spec.panel>st.layout)return {error:'There is no panel '+spec.panel+': the layout shows '+st.layout+'.'};
    if(spec.panel&&spec.panel!==st.activeChart&&!env.deskCan?.('panel'))return {error:'Select panel '+spec.panel+' first; this page does not let me switch panels.'};
    const other=spec.panel&&spec.panel!==st.activeChart,cx0=other?env.drawingChart({...st,activeChart:spec.panel}):env.drawingChart(st);if(!cx0)return {error:'I can’t reach that chart. Try again in a moment.'};
    const now0={market:cx0.market(),frame:cx0.interval()},want={market:spec.market||now0.market,frame:spec.frame||now0.frame},same=want.market===now0.market&&want.frame===now0.frame;
    const replay=!!cx0.replay?.();if(replay&&!same)return {error:'A replay is running. Close it before I change the market or timeframe, or plan on '+where(now0)+'.'};
    const chart=(same?cx0.bars?.()||[]:[]).filter(Boolean).map(b=>({...b,time:b.time-(cx0.TZ||0)})),secOf=f=>FRAME_SEC[f]||(f===now0.frame?cx0.sec?.():0)||0;
    const session=state(env),request={},origin=st.activeChart,panel=other?spec.panel:origin;
    session.reading?.cancel?.();
    session.reading=request;
    if(replay&&!chart.length)return {error:'The replay has no visible candles. Wait for it to load.'};
    const current=()=>{
      if(session.reading!==request)return false;
      const active=env.chartState?.();
      if(!active||active.ready===false||active.activeChart!==origin)return false;
      const cx=env.drawingChart(other?{...active,activeChart:panel}:active);
      return !!cx&&cx.market()===now0.market&&cx.interval()===now0.frame&&!!cx.replay?.()===replay&&
        (!replay||cx.bars?.()?.at(-1)?.time-(cx.TZ||0)===chart.at(-1).time);
    };
    const interrupted={error:'The chart changed or the plan was interrupted while I read the candles. Ask again on the intended panel.'};
    const nowS=Math.floor(env.now()/1000),ref=replay&&chart.length?Math.min(nowS,chart.at(-1).time+secOf(now0.frame)):nowS,cache=new Map();
    // Share pending requests as well as completed reads. Limit remote work to
    // four at a time, including longer history requested by independent parts.
    let running=0,stopped=false;
    // One shared deadline for all feeds, including queued and recovery reads.
    let timer,finish,expired=false;
    const timeout={error:'the candle feed timed out'};
    const end=new Promise(resolve=>{finish=resolve;});
    request.cancel=()=>{stopped=true;finish(interrupted);};
    const waiting=[];
    const run=async task=>{
      if(running>=4)await new Promise(resolve=>waiting.push(resolve));
      else running++;
      try{
        if(stopped||!current())return interrupted;
        if(expired)return timeout;
        timer??=setTimeout(()=>{expired=true;finish(timeout);},8000);
        return await Promise.race([task(),end]);
      }
      catch{return {error:'the candle feed did not respond'};}
      finally{if(waiting.length)waiting.shift()();else running--;}
    };
    const get=(f,more=false)=>{
      const key=f+(more?'+':'');
      if(!cache.has(key)){
        const sec=secOf(f);
        const result=same&&f===now0.frame&&!more?Promise.resolve(closedSnapshot(chart,sec,ref)):
          run(async()=>{
            const live=()=>!expired&&!stopped&&current();
            const data=await rows(env,want.market,f,more?3000:1200,live);
            return live()?closedSnapshot(data,sec,ref):expired?timeout:interrupted;
          });
        cache.set(key,result);
      }
      return cache.get(key);
    };
    const calculations=new WeakMap();
    const mathFor=B=>{
      if(!calculations.has(B))calculations.set(B,snapshotMath(B));
      return calculations.get(B);
    };
    const selectedFrames=(it,f)=>{
      const frames=it.selected?.frames;
      return Array.isArray(frames)&&frames.length<=7&&frames.includes(f)&&frames.every(x=>Object.hasOwn(FRAME_SEC,x))?frames:null;
    };
    try{return await assemble();}
    finally{
      request.cancel();
      delete request.cancel;
      if(timer!=null)clearTimeout(timer);
    }
    async function assemble(){
    const initial=get(want.frame);
    for(const it of spec.items)if(it.kind!=='confluence')get(it.frame||want.frame);
    // The cross-timeframe evidence is required even if the base feed is slow.
    // Queue after direct reads and share the same four-request limit.
    for(const it of spec.items)if(it.kind==='sr'&&it.selected)
      for(const frame of selectedFrames(it,it.frame||want.frame)||[])get(frame);
    const first=await initial;
    if(!current()){stopped=true;return interrupted;}
    if(first.error||!first.bars.length)stopped=true;
    if(first.error)return {error:'Cannot preview '+where(want)+' — '+first.error+'.'};
    const base=first.bars,fmt=same?formatter(cx0,base):formatter(null,base);
    if(!base.length)return {error:'No candles of '+where(want)+' could be read. Nothing was changed.'};
    const solvePart=async it=>{
      if(it.kind==='confluence')return {it};
      const f=it.frame||want.frame,opt=x=>({market:want.market,sec:secOf(x),ref,fmt,dayOf:spec.dayOf});
      const job=spec.look&&!it.look&&it.kind==='zone'?{...it,look:spec.look}:it;
      let r,input;try{
        const data=await get(f);
        input={frame:f,count:data.bars?.length};
        if(session.reading!==request)return {it,blocked:interrupted.error};
        if(data.error)return {it,blocked:data.error,input};
        const options=opt(f);
        if(it.kind==='sr'&&it.selected){
          const frames=selectedFrames(it,f);
          if(!frames)return {it,blocked:'the level comparison is incomplete'};
          const series=await Promise.all(frames.map(async frame=>({f:frame,...await get(frame)})));
          if(!current())return {it,blocked:interrupted.error};
          const missing=series.filter(x=>x.error||!x.bars?.length);
          if(missing.length)return {it,blocked:'level comparison needs '+missing.map(x=>x.f+' ('+(x.error||'no closed candles')+')').join(', ')};
          options.confirmedLevel=!series.some(x=>x.error)&&root.AureumSaturnMtf?.confirmLevel?.(it,want.market,ref,series);
        }
        r=solve(job,data.bars,options,mathFor(data.bars));
        // recovery: a hole that finer or longer history can fill is filled once, and said
        if(r.blocked&&r.need){
          const f2=r.need==='lower'?'15m':['day','week','session'].includes(it.kind)?(secOf(f)>3600||it.kind!=='session'?'1h':f):f;
          const history=await get(f2,true);
          input.extra={frame:f2,count:history.bars?.length,error:history.error};
          if(!current())return {it,blocked:interrupted.error};
          if(history.error)return {it,blocked:r.blocked+'. Additional history unavailable — '+history.error,input};
          const again=history.bars.length?solve(job,history.bars,opt(f2),mathFor(history.bars)):r;
          if(!again.blocked){input.recovered=true;r=again;if(f2!==f)r.lines.push('Read from '+f2+' candles.');}
          else input.extra.reason=again.blocked;
        }
      }catch{r={blocked:'its candles could not be read'};}
      return {it,...r,input};
    };
    const shared=new Map(),copies=new Map(),kinds=new Map();
    for(const it of spec.items)kinds.set(it.kind,(kinds.get(it.kind)||0)+1);
    const parts=await Promise.all(spec.items.map((it,i)=>{
      if(kinds.get(it.kind)===1)return solvePart(it);
      const key=calculationIdentity(it,want.frame,spec.look);
      if(!key)return solvePart(it);
      const prior=shared.get(key);
      if(!prior){
        const result=solvePart(it);
        shared.set(key,{result,i});
        return result;
      }
      copies.set(i,prior.i);
      return prior.result.then(part=>copyCalculation(part,it));
    }));
    if(!current())return interrupted;
    const A=mathFor(base).ranges().at(-1);
    const repeatedLevels=[];
    if(parts.some(p=>p.it.kind==='confluence')){
      const seen=new Set(),sources=parts.filter((p,i)=>{
        if(p.blocked||!p.levels?.length)return false;
        const key=kinds.get(p.it.kind)>1&&calculationIdentity(p.it,want.frame,spec.look,true);
        if(key&&seen.has(key)){repeatedLevels.push(i);return false;}
        if(key)seen.add(key);
        return true;
      });
      const result=sources.length<2?{blocked:'overlap needs at least two distinct level sources'}:overlap(sources,A,fmt);
      for(const p of parts)if(p.it.kind==='confluence')Object.assign(p,clone(result));
    }
    const source={panel,frame:want.frame,replay,closed:base.at(-1).time};
    observeClosed?.(base,secOf(want.frame));
    return {now0,want,same,fromPanel:origin,switchPanel:other?spec.panel:null,panel,source,replay,ref,parts,copies:[...copies],repeatedLevels,look:spec.look,last:base.at(-1).close,atr:A,fmt};
    }
  }
  const print=w=>JSON.stringify(w.parts.map(p=>[title(p.it),p.blocked||'',(p.shapes||[]).map(s=>s.type==='r'&&(p.it.kind==='zone'||p.it.kind==='mtf')?[s.t1,s.p1,s.p2]:[s.t1,s.p1,s.t2,s.p2,s.price]),p.inds]));
  function describe(w,draft){
    const L=[],good=w.parts.filter(p=>!p.blocked),bad=w.parts.filter(p=>p.blocked);
    L.push((!good.length?'Plan blocked':draft.base?'Change ready':'Plan ready')+' for '+where(w.want)+(w.replay?' in the replay':'')+'. Nothing is drawn yet.');
    if(draft.said?.length)L.push('Changed: '+draft.said.join('; ')+'.');
    let n=0;if(w.switchPanel)L.push(++n+'. Go to panel '+w.switchPanel+'.');if(!w.same)L.push(++n+'. Switch from '+where(w.now0)+' to '+where(w.want)+'.');
    for(const p of good){
      const why=draft.explain&&HOW[p.it.kind];
      L.push(++n+'. '+p.lines.map(x=>x[0].toUpperCase()+x.slice(1)).join(' ')+(why?' '+why:''));
    }
    if(bad.length)L.push('Can’t do: '+bad.map(p=>title(p.it)+' ('+p.blocked+')').join('; ')+'.');
    if(bad.length)L.push('Say “retry blocked steps” to check again'+(good.length&&!draft.base?' or “preview only the ready steps” to leave those out':'')+'.');
    if(bad.length&&!draft.base)L.push('Say “list calculations” to change a blocked calculation by number.');
    if(draft.notes?.length)L.push(draft.notes.join(' '));
    if(draft.excluded)L.push('Say “what did we leave out?” to review omitted calculations or “recheck omitted steps” to check readiness.');
    if(w.copies?.length)L.push('Repeated calculations share a reading. I kept each requested step. Ask “show duplicate steps” to compare them.');
    if(good.length>1)L.push('Use the preview numbers, for example “explain step '+n+'” or “remove step '+n+'”.');
    L.push(good.length?'Times are UTC. Say “approve” to draw it, or change any part, for example “'+(good.some(p=>p.it.kind==='signal')?'change the slow one to 55':good.some(p=>p.it.kind==='zone')?'use the nearest zone':'add a fib')+'”.':'There is nothing to approve. Change the plan or say “cancel”.');
    return L.join('\n');
  }
  // Step numbers belong to the displayed preview. Panel and market changes
  // consume numbers, while blocked items stay in the spec without a number.
  const validFibLevels=v=>Array.isArray(v)&&v.length>0&&v.length<=8&&new Set(v).size===v.length&&v.every(x=>Number.isFinite(x)&&x>=0&&x<=100);
  function fibLevels(q,d){
    const cmd=q.replace(/^(?:(?:please|saturn|can you|could you)[, ]+)+/,'').replace(/[.!]+$/,'');
    const m=/^(draw|plot|mark|preview|set|change|use|add|remove|drop|reset) (?:the |a |my )?fib(?:onacci)?(?: retracement)?(?: levels?)?(?: (?:to |at |with )?(.+))?$/.exec(cmd);
    if(!m)return null;
    const [,verb,raw]=m,reset=verb==='reset',edit=['set','change','use','remove','drop','reset'].includes(verb);
    if(!reset&&(!raw||!/^[-+.\d]/.test(raw)))return null;
    if((verb==='remove'||verb==='drop')&&!/\blevels?\b|%|\bpercent\b/.test(cmd))return null;
    const fail=error=>({error:error+' No changes made.'});
    if(!d&&edit)return fail('First preview a Fibonacci drawing.');
    if(reset&&raw)return fail('Say “reset fib levels” to restore the standard grid.');
    const spec=d?clone(d.spec):{market:null,frame:null,panel:null,dayOf:null,items:[]};
    const fibs=spec.items.filter(i=>i.kind==='fib');
    if(fibs.length>1)return fail('There are several Fibonacci swings. Keep just one before editing levels.');
    if(!fibs.length&&edit)return fail('This preview has no Fibonacci drawing.');
    const fib=fibs[0]||{kind:'fib'};
    if(!fibs.length)spec.items.push(fib);
    if(reset){
      delete fib.percents;
      return {spec,said:['restored the standard Fibonacci grid']};
    }
    const parts=raw.replace(/\s*(?:percent|per cent)\b/g,'%').replace(/\s+%/g,'%').split(/\s*,\s*(?:and )?|\s+and\s+|\s+/);
    if(parts.some(p=>!/^\d{1,3}(?:\.\d{1,3})?%?$/.test(p)))return fail('Use a list of percentages, for example “set fib levels to 38.2%, 50% and 61.8%”.');
    const values=parts.map(p=>Number(p.replace('%','')));
    if(values.some((v,i)=>v>0&&v<=1&&!parts[i].endsWith('%')))return fail('Please spell out the percentage, for example 61.8% or 0.618%.');
    if(!validFibLevels(values))return fail('Choose one to eight distinct retracement percentages from 0% to 100%.');
    const remove=verb==='remove'||verb==='drop';
    if(fibs.length&&(remove||verb==='add')&&!fib.percents)return fail('The standard grid is fixed. Say “set fib levels to” followed by all the percentages you want.');
    if(remove&&values.some(n=>!fib.percents.includes(n)))return fail('One of those percentages is not in the preview.');
    const result=remove?fib.percents.filter(n=>!values.includes(n)):verb==='add'?[...(fib.percents||[]),...values]:values;
    if(!validFibLevels(result))return fail('Keep one to eight distinct levels. To remove the entire drawing say “remove the fib”.');
    fib.percents=result.sort((a,b)=>a-b);
    return {spec,said:['set Fibonacci levels to '+fib.percents.join('%, ')+'%']};
  }
  // Use the anchors retained by solve. A fresh chart read here could explain
  // a different line than the one still waiting for the user's approval.
  function drawingProof(q,d){
    const cmd=q.replace(/^(?:(?:please|saturn|can you|could you)[, ]+)+/,'').replace(/[.!?]+$/,'');
    const number=/^(?:explain (?:the )?(?:evidence|anchors|math|calculation) (?:for|behind)|show (?:me )?(?:the )?(?:evidence|anchors|math) (?:for|behind)|how did you (?:calculate|choose|derive)) step #?(\d{1,2})$/.exec(cmd);
    const named=/^(?:explain|why|how did you (?:calculate|choose|pick|derive|get|find)|show (?:me )?(?:the )?(?:evidence|math|anchors) (?:for|behind)) (?:the |this |that |these |those )?(fib(?:onacci)?(?: retracement)?|swing|swing anchors|trend ?line|(?:rising|falling) (?:trend )?line|(?:supply|demand)(?: zone)?|zone|anchors)(?: (?:anchors|calculation|math|evidence))?$/.exec(cmd);
    const pct=/^(?:explain|why|how did you (?:calculate|derive|get)|show (?:me )?(?:the )?math (?:for|behind)) (?:the |this |that )?(?:fib(?:onacci)?(?: level)? (?:at )?)?(\d{1,3}(?:\.\d{1,3})?) ?(?:%|percent|per cent)(?: (?:fib(?:onacci)?|retracement|level))?(?: (?:on|in|for) step #?(\d{1,2}))?$/.exec(cmd);
    if(!number&&!named&&!pct)return null;
    const w=d.work,fmt=w.fmt,key=named?.[1]||'',target=number?.[1]||pct?.[2];
    const kind=pct||/fib|swing/.test(key)?'fib':/line/.test(key)?'trend':/supply|demand|zone/.test(key)?'zone':null;
    const side=key.startsWith('rising')?'up':key.startsWith('falling')?'down':key.match(/^(supply|demand)/)?.[1];
    let index=Number(!!w.switchPanel)+Number(!w.same);
    const choices=w.parts.filter(p=>!p.blocked).map(p=>({p,n:++index})).filter(({p,n})=>p.proof&&
      (!target||n===Number(target))&&(!kind||p.it.kind===kind)&&(!side||p.proof.some(x=>x.side===side)));
    if(!choices.length)return target?{error:'Choose a displayed Fibonacci, trend line or zone step. The preview is unchanged.'}:null;
    if(choices.length>1)return {error:'Which preview step — '+choices.map(({n,p})=>n+' ('+title(p.it)+')').join(' or ')+'? Say “show evidence for step '+choices[0].n+'”.'};
    const [{p,n}]=choices;
    const L=['Step '+n+' on '+where({market:w.want.market,frame:p.it.frame||w.want.frame})+' — preview evidence, times in UTC.'];
    for(const x of p.proof){
      if(side&&x.side!==side)continue;
      if(p.it.kind==='fib'){
        const {a,b}=x,span=Math.abs(b.price-a.price),levels=p.it.percents||[38.2,50,61.8];
        if(pct&&!levels.includes(+pct[1]))return {error:'That percentage isn’t in step '+n+'. The preview lists '+levels.join('%, ')+'%. Nothing changed.'};
        L.push('The swing runs from the '+a.kind+' of '+fmt(a.price)+' at '+stamp(a.time)+' to the '+b.kind+' of '+fmt(b.price)+' at '+stamp(b.time)+'. The move spans '+fmt(span)+' price units. The reversal threshold is three average true ranges ('+fmt(x.threshold)+').');
        if(b.running)L.push('The last extreme is still moving. A reversal has not yet confirmed it.');
        const i=pct?levels.indexOf(+pct[1]):levels.indexOf(50)>=0?levels.indexOf(50):0;
        L.push('For '+levels[i]+'%, start at '+fmt(b.price)+(b.price>a.price?' and subtract ':' and add ')+levels[i]+'% of '+fmt(span)+'. The preview price is '+fmt(p.levels[i].price)+'.');
      }else if(p.it.kind==='trend'){
        L.push('The '+(x.side==='up'?'rising line joins two lows':'falling line joins two highs')+' — '+fmt(x.p1)+' at '+stamp(x.t1)+' and '+fmt(x.p2)+' at '+stamp(x.t2)+', '+x.span+' bars apart. It moves '+fmt(Math.abs(x.p2-x.p1)/x.span)+' per bar and reaches '+fmt(x.now)+' at the last closed bar.');
        L.push(x.touches+' turning points were within '+fmt(x.atr*0.25)+' of the line. A close more than '+fmt(x.atr*0.1)+' beyond it would have excluded it.');
      }else if(p.it.kind==='zone'){
        L.push('The '+x.side+' base at '+stamp(x.time)+' gave '+fmt(x.low)+' to '+fmt(x.high)+'. The candle at '+stamp(x.confirmed)+' closed at '+fmt(x.close)+', past the '+(x.side==='demand'?'high':'low')+' of '+fmt(x.edge)+' from the five candles before the base. The minimum push of 1.5 average ranges required a close '+(x.side==='demand'?'at or above ':'at or below ')+fmt(x.threshold)+'. Return visits since then — '+x.visits+'.');
      }
    }
    return {info:L.join('\n')+'\nNothing drawn. Approval is still required.'};
  }
  const stepWords='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen'.split(' ');
  const stepOrdinals='zeroth first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth'.split(' ');
  // A short reference is only meaningful immediately after a single step
  // was shown or edited. Never infer it from a saved execution or a group.
  function stepReply(q,d,focus,now){
    const cmd=q.replace(/^(?:(?:actually|sorry|no|wait|please|can you|could you)[, ]+)+/,'')
      .replace(/ (?:instead|please)(?=[.!?]*$)/,'');
    const corrected=/^(show|explain|drop|skip|remove|delete|change|replace|make|set) (?:the )?step (?:[a-z]+|\d{1,2})[, ]+(?:sorry|no|wait|i meant|actually)[, ]+(?:i meant )?step ([a-z]+|\d{1,2})(?= |[.!?]|$)(.*)$/.exec(cmd);
    if(corrected)return numberedChange(corrected[1]+' step '+corrected[2]+corrected[3],d);
    const direct=/^(show|explain|drop|remove|skip|delete|change|replace|make|set|move|swap) (that step|this step|that one|the other step|the other one|the next step|the previous step)(?= |[.?!]|$)(.*)$/.exec(cmd);
    const implicit=/^(?:make (?:it|that)|i meant) ((?:ema|sma|wma|hma|rsi) \d{1,4}|vwap|(?:supply|demand)(?: zone)?|support|resistance|trend ?line|fib(?:onacci)?)([.!?]*)$/.exec(cmd);
    if(!direct&&!(implicit&&focus))return null;
    if(!focus||focus.work!==d.work||now<focus.at||now-focus.at>=120000){
      // "remove that one" may refer to a drawing already on the chart.
      if(!focus&&direct&&!direct[2].includes('step'))return null;
      return {error:'Which preview step do you mean? Say its number. The plan is unchanged.'};
    }
    const w=d.work,offset=Number(!!w.switchPanel)+Number(!w.same);
    const choices=w.parts.filter(p=>!p.blocked).map((p,i)=>({n:offset+i+1,name:title(p.it)}));
    const ref=direct?.[2]||'that step';
    let n=focus.n;
    if(ref.includes('other')){
      const others=choices.filter(c=>c.n!==n);
      if(others.length!==1)return {error:others.length?'Which other step? '+others.map(c=>c.n+' — '+c.name).join(', ')+'. The plan is unchanged.':'There is no other available step.'};
      n=others[0].n;
    }else if(ref.includes('next'))n++;
    else if(ref.includes('previous'))n--;
    if(!choices.some(c=>c.n===n))return {error:'There is no matching drawing or indicator step. The plan is unchanged.'};
    const result=numberedChange(direct?direct[1]+' step '+n+direct[3]:'replace step '+n+' with '+implicit[1]+implicit[2],d);
    if(result)result.referenceAt=focus.at;
    return result;
  }
  // Resolve every reference against the same displayed preview. In particular,
  // dropping a step cannot renumber a later replacement in the same utterance.
  // Match only edits with an explicit preview-step target. Do not let an
  // invalid insertion fall through to the generic "add" interpretation.
  function layoutEdit(q){
    return /^(?:(?:actually|sorry|i meant|please|saturn|can you|could you)[, ]+)*(?:(?:reorder|rearrange|reverse) (?:the )?(?:preview )?steps?\b|(?:move|put) (?:the )?steps\b|(?:move|put) (?:the )?step [\w#]+ (?:first|last|to the (?:front|end))\b|(?:insert|add|put|include) .+? (?:before|after) (?:the )?(?:[a-z]+ )?step\b)/i.test(q);
  }
  function arrangePreview(command,d,visible,offset,value){
    const fail=msg=>({error:msg+' The plan is unchanged.',hold:true});
    const spec=clone(d.spec),items=spec.items;
    const at=n=>visible[value(n)-offset-1];
    const invalid='Choose displayed drawing or indicator steps. Panel and chart switches stay first.';
    const add=/^(?:insert|add|put|include) (.+?) (before|after) (?:the )?step (\d{1,2})$/.exec(command);
    if(add){
      const index=at(add[3]);
      if(index===undefined)return fail(invalid);
      if(items.length>=14)return fail('A plan holds 14 parts at most.');
      const name=add[1].replace(/^(?:a|an|the) /,'');
      if(!/^(?:(?:ema|sma|wma|hma|rsi) \d{1,4}|vwap|(?:nearest |fresh |strongest )?(?:supply|demand)(?: zone)?|support|resistance|trend ?line|fib(?:onacci)?(?: retracement)?)$/.test(name))
        return fail('Name one drawing or indicator, for example “insert EMA 20 before step 2”.');
      const parsed=parse('add '+name,{min:1});
      if(!parsed||parsed.asks.length||parsed.spec.items.length!==1)return fail(parsed?.asks[0]?.text||'Name one supported drawing or indicator.');
      const item=parsed.spec.items[0],label=title(item);
      if(items.some(x=>title(x)===label))return fail(label+' is already in the plan.');
      const focus=index+Number(add[2]==='after'),anchor=title(items[index]);
      items.splice(focus,0,item);
      return {spec,focus,said:['inserted '+label+' '+add[2]+' '+anchor]};
    }
    const reorder=/^(?:reorder|rearrange) (?:the )?(?:preview )?steps(?: (?:to|as|in this order))?[:,]? (.+)$/.exec(command);
    const move=/^(?:move|put) (?:the )?steps? (.+?) (first|last|to the front|to the end|(?:before|after) (?:the )?step \d{1,2})$/.exec(command);
    let order;
    if(/^reverse (?:the )?(?:preview )?steps$/.test(command))order=visible.slice().reverse();
    else{
      if(!move&&!reorder)return fail('Try “reorder steps 3, 1, 2” or “move steps 2 and 3 first”.');
      const picked=new Set();
      for(const token of (move||reorder)[1].split(/ *, *(?:(?:and|then) )?| (?:and|then) /)){
        const span=/^(?:step )?#?([a-z]+|\d{1,2})(?:(?: *[-–] *| through | to )(?:step )?#?([a-z]+|\d{1,2}))?$/.exec(token);
        if(!span||at(span[1])===undefined||span[2]&&at(span[2])===undefined)return fail(invalid);
        const a=value(span[1]),b=value(span[2]||span[1]);
        if(b<a)return fail('Use ascending ranges, or list the steps individually.');
        for(let n=a;n<=b;n++){
          if(picked.has(at(n)))return fail('Step '+n+' occurs twice. Use each step once.');
          picked.add(at(n));
        }
      }
      if(reorder){
        const missing=visible.flatMap((i,j)=>picked.has(i)?[]:[offset+j+1]);
        if(missing.length)return fail('Include the remaining steps too ('+missing.join(', ')+'), or move a group instead.');
        order=[...picked];
      }else{
        order=visible.filter(i=>!picked.has(i));
        const where=move[2],anchor=/step (\d+)$/.exec(where);
        let pos=/first|front/.test(where)?0:order.length;
        if(anchor){
          const index=at(anchor[1]);
          if(index===undefined)return fail(invalid);
          if(picked.has(index))return fail('Choose an anchor outside the group being moved.');
          pos=order.indexOf(index)+Number(where.startsWith('after'));
        }
        order.splice(pos,0,...picked);
      }
    }
    if(order.every((n,i)=>visible[i]===n))return fail('The visible steps are already in that order.');
    // Hidden blocked entries keep their slots, even if the next calculation
    // makes them available. Resolve all references against one snapshot.
    const sorted=order.map(i=>items[i]);
    visible.forEach((slot,i)=>{items[slot]=sorted[i];});
    return {spec,said:['preview order '+sorted.map(title).join(' → ')]};
  }
  // Calculations include blocked inputs and exclude panel and chart switches.
  // Keep their original IDs even in a reduced preview with omissions.
  // Transform one family from the original periods, never from the result of
  // the preceding edit. A 10/20 pair doubled in place must become 20/40.
  function averageRequest(q,question){
    const hypothetical=/^what if (?:i |we |you )?/.test(q);
    const command=q.replace(/^what if (?:i |we |you )?/,'').replace(/^(doubled|halved|increased|decreased|scaled|spaced) /,(_,verb)=>verb.slice(0,-1)+' ');
    const m=/^(double|halve|increase|decrease|scale|multiply|divide|space|spread|convert|switch) (?:all |both |each of )?(?:the |my )?(moving averages?|averages?|emas?|smas?|hmas?|wmas?)(?: (?:periods?|lengths?))?(?: (.+))?$/.exec(command);
    if(!m)return null;
    const family=/^[eshw]ma/.test(m[2])?m[2].slice(0,3):null;
    return {average:true,op:m[1],family,both:/^\w+ both /.test(command),args:spokenNumbers(m[3]||'').replace(/~/g,'').replace(/\bone\b/g,'1'),question:question||hypothetical};
  }
  function averageChange(request,d){
    const {op,family,args,question}=request;
    const fail=error=>({error:error+' Preview unchanged.',hold:!question});
    if(d.base)return fail('Use a fresh plan to change linked averages together.');
    const spec=clone(d.spec),selected=[],periods=new Set(),series=new Set(),said=[],short=[];
    spec.items.forEach((it,i)=>{
      if(!['ma','signal'].includes(it.kind)||family&&it.type!==family)return;
      selected.push(i);
      for(const n of it.kind==='ma'?[it.n]:[it.a,it.b]){
        periods.add(n);series.add(it.type+' '+n);
      }
    });
    if(!selected.length)return fail('No '+(family?family.toUpperCase():'moving average')+' calculations in this preview.');
    if(request.both&&series.size!==2)return fail('I found '+series.size+' distinct averages. Specify a family or say “all moving averages”.');
    if(d.excluded){
      const omitted=d.excluded.full.items.some((it,i)=>!d.excluded.keep.includes(i)&&['ma','signal'].includes(it.kind)&&(!family||family===it.type));
      if(omitted)return fail('Some matching calculations are omitted. Restore them first so their crosses stay linked.');
    }
    const ordered=[...periods].sort((a,b)=>a-b),mapping=new Map();
    const factor=/^by (\d{1,4})(%| percent| bars?| candles?| periods?)?$/.exec(args);
    const range=/^(?:evenly )?(?:from|between) (\d{1,4}) (?:to|and) (\d{1,4})(?: evenly)?$/.exec(args);
    const convert=/^(?:to|into) (ema|sma|wma|hma)s?$/.exec(args);
    let target=null,transform;
    if((op==='double'||op==='halve')&&!args)transform=n=>op==='double'?2*n:n/2;
    else if(['increase','decrease'].includes(op)&&factor&&+factor[1]){
      const sign=op==='increase'?1:-1,delta=sign*Number(factor[1]);
      transform=/%|percent/.test(args)?n=>n*(100+delta)/100:n=>n+delta;
    }else if(['scale','multiply','divide'].includes(op)&&factor&&!factor[2]&&+factor[1]){
      transform=n=>op==='divide'?n/Number(factor[1]):n*Number(factor[1]);
    }else if(['space','spread'].includes(op)&&range){
      const lo=Number(range[1]),hi=Number(range[2]);
      if(ordered.length<2||lo>=hi)return fail('Use at least two distinct periods and give the smaller endpoint first.');
      transform=(_,i)=>lo+(hi-lo)*i/(ordered.length-1);
    }else if(['convert','switch'].includes(op)&&convert){
      target=convert[1];transform=n=>n;
    }else return fail('Try “double my EMAs”, “decrease moving averages by 5” or “space EMAs evenly from 10 to 40”.');
    for(const [i,n] of ordered.entries()){
      const next=transform(n,i);
      if(!Number.isInteger(next))return fail('Period '+n+' would become '+Number(next.toFixed(4))+'. I need whole periods and won’t round them.');
      if(next<2||next>1000)return fail('Period '+n+' would become '+next+'. Average lengths run from 2 to 1000.');
      mapping.set(n,next);
    }
    const changed=[];
    for(const i of selected){
      const it=spec.items[i],before=title(it);
      if(target)it.type=target;
      if(it.kind==='ma')it.n=mapping.get(it.n);
      else {it.a=mapping.get(it.a);it.b=mapping.get(it.b);}
      if(title(it)===before)continue;
      changed.push(i);
      said.push(before+' → '+title(it));
      const gap=measuredShortfall({it,input:d.work.parts[i].input});
      if(gap)short.push(title(it)+' would need '+(gap.minimum-gap.count)+' more closed candles than the last sample.');
    }
    if(!changed.length)return {info:'The averages already match. Preview unchanged.'};
    const excluded=d.excluded&&clone(d.excluded);
    if(excluded)changed.forEach(i=>{excluded.full.items[excluded.keep[i]]=clone(spec.items[i]);});
    const names=(excluded?.full||spec).items.map(title);
    if(new Set(names).size!==names.length)return fail('That would duplicate an existing average or cross.');
    if(question)return calculationProposal([...said,...short]);
    return {spec,said,excluded,calculationIds:changed};
  }
  // A signal filter belongs to its crossover, not the standalone RSI study.
  // Match the calculation's original number even in a reduced preview.
  function signalRequest(q,question){
    const trial=q.startsWith('what if ');
    const cmd=spokenNumbers(q.replace(/^what if (?:we |i |you )?/,'')).replace(/~/g,'').replace(/\bone\b/g,'1')
      .replace(/^((?:(?:ema|sma|hma|wma) )?\d{1,4}\s*\/\s*\d{1,4}) for (.+)$/, 'set $2 to $1');
    const m=/^(?:set|change|changed|make|made|update|updated|switch|switched) (?:the |my )?(?:(all|both|first|second|third|last) )?(?:(ema|sma|wma|hma) )?(?:signals?|crossovers?)(?: calculation)?(?: (\d+))? (?:to |use |using )?(.+)$/.exec(cmd);
    if(!m)return null;
    return {signal:true,scope:m[1],family:m[2],id:m[3]&&Number(m[3]),patch:m[4],question:trial||question};
  }
  function signalChange(request,d){
    const {question,scope,family,id,patch}=request;
    const fail=error=>({error:error+' Preview unchanged.',hold:!question});
    if(d.base)return fail('Start a fresh plan to edit signal rules.');
    if(scope&&id!=null)return fail('Choose a group or one calculation number.');
    const spec=clone(d.spec),excluded=d.excluded&&clone(d.excluded);
    const number=i=>(excluded?excluded.keep[i]:i)+1;
    const fits=it=>it.kind==='signal'&&(!family||it.type===family);
    const ids=spec.items.flatMap((it,i)=>fits(it)&&(id==null||number(i)===id)?[i]:[]);
    if(!ids.length)return fail('No matching crossover in this preview. Say “list calculations”.');
    if(id==null&&excluded?.full.items.some((it,i)=>fits(it)&&!excluded.keep.includes(i)))
      return fail('A matching crossover is omitted. Restore it or give a visible calculation number.');
    if(scope&&scope!=='all'&&scope!=='both'){
      const index=scope==='last'?ids.length-1:['first','second','third'].indexOf(scope);
      if(index>=ids.length)return fail('I found '+ids.length+' matching crossover(s). Say “list calculations”.');
      ids.splice(0,ids.length,ids[index]);
    }
    if(scope==='both'&&ids.length!==2)return fail('I found '+ids.length+' matching crossovers. Name a calculation or say “all signals”.');
    if(!scope&&ids.length>1)return fail('Which crossover? Choose calculation '+ids.map(number).join(' or ')+'.');
    // A crossover owns its two periods. Editing them here must never rewrite
    // separate moving averages, even when those use exactly the same lengths.
    const pair=/^(?:(ema|sma|wma|hma) )?(?:periods? |lengths? )?(?:fast (?:to )?)?(\d{1,4})(?:\s*\/\s*| (?:and |over |by )?(?:slow (?:to )?)?)(\d{1,4})(?:,? (?:and |with )?(.+))?$/.exec(patch);
    const leg=!pair&&/^(fast|slow)(?: (?:length|period|average))? (to |by |up by |down by )?(\d{1,4})(?:,? (?:and |with )?(.+))?$/.exec(patch);
    const method=!pair&&!leg&&/^(ema|sma|wma|hma)(?: only| keeping (?:the )?(?:same )?(?:periods|lengths))?$/.exec(patch);
    const rest=pair?pair[4]:leg?leg[4]:method?null:patch;
    const dir=rest&&/^(up|upward|bullish|down|downward|bearish|both directions|either direction|reverse)(?: only)?(?: (?:and |with )?(.+))?$/.exec(rest);
    const tail=dir?dir[2]:rest;
    const filter=tail&&/^rsi(?: (\d{1,3}))? (above|below|over|under) (\d{1,3}(?:\.\d+)?)$/.exec(tail);
    const off=tail&&/^(?:without (?:the )?rsi(?: filter)?|no rsi(?: filter)?|unfiltered)$/.test(tail);
    const edit=tail&&/^rsi (period|length|limit|threshold) (?:to )?(\d{1,3}(?:\.\d+)?)$/.exec(tail);
    if(tail&&!filter&&!off&&!edit)return fail('Try “set signal calculation '+number(ids[0])+' to downward with RSI 14 below 45”.');
    const changed=[],said=[];
    for(const i of ids){
      const it=spec.items[i],before=title(it);
      if(pair||leg||method){
        if(pair){
          if(pair[1])it.type=pair[1];
          it.a=Number(pair[2]);
          it.b=Number(pair[3]);
        }else if(leg){
          const key=leg[1]==='fast'?'a':'b',n=Number(leg[3]);
          if(leg[2]==='by ')return fail('Tell me whether to move the '+leg[1]+' period up or down.');
          it[key]=leg[2]==='up by '?it[key]+n:leg[2]==='down by '?it[key]-n:n;
        }else it.type=method[1];
        if(it.a<2||it.b>1000||it.a>=it.b)
          return fail('Calculation '+number(i)+' would use '+it.a+'/'+it.b+'. Use periods from 2 to 1000 with fast below slow.');
      }
      if(dir){
        if(dir[1]==='reverse'){
          if(!['up','down'].includes(it.dir))return fail('Calculation '+number(i)+' allows both directions. Choose upward or downward.');
          it.dir=it.dir==='up'?'down':'up';
        }else it.dir=/^(up|bull)/.test(dir[1])?'up':/^(down|bear)/.test(dir[1])?'down':'both';
      }
      if(off)delete it.rsi;
      if(filter)it.rsi={n:Number(filter[1]??it.rsi?.n??14),op:/^(above|over)$/.test(filter[2])?'above':'below',v:Number(filter[3])};
      if(edit){
        if(!it.rsi)return fail('Calculation '+number(i)+' has no RSI filter. Include a period, above or below, and a limit.');
        it.rsi[/^(period|length)$/.test(edit[1])?'n':'v']=Number(edit[2]);
      }
      if(it.rsi){
        if(!Number.isInteger(it.rsi.n)||it.rsi.n<2||it.rsi.n>200)return fail('Use a whole RSI period from 2 to 200.');
        if(it.rsi.v>100||it.rsi.v<0||it.rsi.op==='above'&&it.rsi.v===100||it.rsi.op==='below'&&it.rsi.v===0)
          return fail('RSI ranges from 0 to 100. No value can be '+it.rsi.op+' '+it.rsi.v+'.');
      }
      if(title(it)===before)continue;
      changed.push(i);
      if(excluded)excluded.full.items[excluded.keep[i]]=clone(it);
      said.push('Calculation '+number(i)+' • '+before+' → '+title(it));
      const gap=question&&measuredShortfall({it,input:d.work.parts[i].input});
      if(gap)said.push('Calculation '+number(i)+' needs '+(gap.minimum-gap.count)+' more closed candles than the last sample.');
    }
    if(!changed.length)return {info:'Those signal rules already match. Preview unchanged.'};
    const labels=(excluded?.full||spec).items.map(title);
    if(new Set(labels).size!==labels.length)return fail('That would duplicate another calculation.');
    if(question)return calculationProposal(said);
    return {spec,said,excluded,calculationIds:changed,focus:changed.length===1?changed[0]:undefined};
  }
  // A combined zone calculation has two independent selections. Split only
  // the requested side, preserving the original frame and the other side.
  function zoneRevision(q,question){
    if(!/\b(supply|demand)\b/.test(q)||q.length>300)return null;
    const trial=q.startsWith('what if ');
    const words=spokenNumbers(q.replace(/^what if (?:we |i |you )?/,'')).replace(/~/g,'').replace(/\bone\b/g,'1');
    const chunks=words.split(/(?:,\s*|\s+(?:and then|then|and)\s+)(?=(?:(?:set|use|make|change|keep|switch|the) )*(?:supply|demand)\b)/);
    const edits=[];
    for(const chunk of chunks){
      const m=/^(?:(?:change|changed|set|use|used|make|made|switch|keep) )?(?:the )?(supply|demand)(?: (?:side|zones?|boxes))?(?: (?:in|for) calculation (\d{1,2}))? (?:to |at |as )?(?:the )?(.+)$/.exec(chunk);
      const inverted=/^(?:use|try|show|give me|keep|make it|switch to) (?:the )?((?:\d+ )?(?:nearest|closest|latest|newest|fresh|untested|untouched|strongest)) (supply|demand)(?: zones?)?(?: instead)?$/.exec(chunk);
      if(!m&&!inverted)return edits.length?{zone:true,invalid:true,question:trial||question}:null;
      const side=m?.[1]||inverted[2],value=m?.[3]||inverted[1];
      const rule=/^(?:(\d{1,2}) )?(nearest|closest|latest|newest|fresh|untested|untouched|strongest)(?: zones?)?(?: (?:from|over|in) (?:the )?(?:last )?(\d{1,4}) (?:candles|bars))?(?: instead)?$/.exec(value);
      const window=/^(?:lookback (?:to |of )?|(?:from|over|in) (?:the )?(?:last )?)(\d{1,4})(?: candles| bars)?$/.exec(value);
      const count=/^(\d{1,2}) (?:zones?|boxes)$/.exec(value);
      if(!rule&&!window&&!count)return edits.length||/^(?:\d+ )?(?:nearest|closest|latest|newest|fresh|untested|untouched|strongest|lookback)\b/.test(value)?{zone:true,invalid:true,question:trial||question}:null;
      edits.push({side,id:m?.[2],rule:rule?.[2],count:rule?.[1]||count?.[1],look:rule?.[3]||window?.[1]});
    }
    return {zone:true,edits,question:trial||question};
  }
  function zoneRevisionChange(request,d){
    const fail=error=>({error:error+' Preview unchanged.',hold:!request.question});
    if(request.invalid)return fail('Use one setting per side, like “set supply to nearest and demand to fresh”.');
    if(d.base)return fail('Use the drawing steps to edit an applied plan.');
    const spec=clone(d.spec),excluded=d.excluded&&clone(d.excluded);
    const changes=new Map(),seen=new Set();
    for(const edit of request.edits){
      const {side,id,count,look}=edit;
      if(seen.has(side))return fail('Give one correction for '+side+'.');
      seen.add(side);
      if(count&&(+count<1||+count>6))return fail('Choose one to six zones per side.');
      if(look&&(+look<40||+look>500))return fail('Choose a lookback of 40 to 500 closed candles.');
      const candidates=(excluded?.full||spec).items.flatMap((it,i)=>it.kind==='zone'&&(it.side===side||it.side==='both')&&(!id||+id===i+1)?[i]:[]);
      if(!candidates.length)return fail('No '+side+' calculation matches. Say “list calculations”.');
      if(candidates.length>1)return fail('Which '+side+'? Say “set '+side+' in calculation '+(candidates[0]+1)+' to nearest” or choose '+candidates.slice(1).map(i=>i+1).join(' or ')+'.');
      const i=excluded?excluded.keep.indexOf(candidates[0]):candidates[0];
      if(i<0)return fail('Restore the omitted '+side+' calculation before editing it.');
      const group=changes.get(i)||{};
      group[side]=edit;changes.set(i,group);
    }
    const changed=[],origins=[],items=[],said=[],zoneCounts=[];
    for(const [i,it] of spec.items.entries()){
      const group=changes.get(i);
      if(!group){items.push(it);origins.push(i);continue;}
      const sides=it.side==='both'?['demand','supply']:[it.side];
      for(const side of sides){
        const x={...it,side},edit=group[side];
        if(edit){
          if(edit.rule){
            delete x.back;
            const pick=({nearest:'nearest',closest:'nearest',fresh:'fresh',untested:'fresh',untouched:'fresh',strongest:'strongest'})[edit.rule];
            if(pick)x.pick=pick;else delete x.pick;
          }
          if(edit.count){x.count=+edit.count;zoneCounts.push({i:items.length,count:x.count,side});}
          if(edit.look)x.look=+edit.look;
          said.push(title(x)+' • '+(x.look||spec.look||500)+' candle lookback');
        }
        changed.push(items.length);items.push(x);origins.push(i);
      }
    }
    if(items.length>14)return fail('Splitting those sides would exceed 14 calculations.');
    if(excluded&&items.length!==spec.items.length)return fail('Restore omitted items before splitting combined zones.');
    spec.items=items;
    if(excluded)changed.forEach(i=>{excluded.full.items[excluded.keep[i]]=clone(items[i]);});
    const labels=(excluded?.full||spec).items.filter(it=>it.kind==='zone').map(it=>title(it)+' '+(it.look||spec.look||500));
    if(new Set(labels).size!==labels.length)return fail('This would duplicate a zone calculation.');
    if(request.question)return calculationProposal(said);
    return {spec,said,excluded,calculationIds:changed,calculationOrigins:origins,zoneCounts};
  }
  // Keep parsed edits only. Each what-if starts from the same unmodified
  // calculation list and is rebuilt through the usual guards when chosen.
  const calculationTrials=new WeakMap();
  function trialRequest(text,d){
    if(!calculationTrials.has(d))return null;
    const q=text.trim().toLowerCase().replace(/\s+/g,' ').replace(/^please /,'').replace(/[.!?？]+$/,'');
    const revision=/^(?:(?:what if (?:we |i )?)?(in|for|revise|edit|branch from|based on|copy|undo edit to|redo edit to|reset) (?:the )?(?:(?:calculation |plan )?(?:option|alternative) (?:number )?([1-9]\d?|one|two|three)|(that|first|second|third|last|latest|previous|other) (?:option|alternative)))(?:,? (?:and |but |then )?(.+))?$/.exec(q);
    if(revision){
      const [,verb,id,relative,body]=revision;
      const history=/^(undo|redo|reset)/.exec(verb)?.[1];
      const edit=!history&&body&&calculationRequest(body);
      if(history&&body||!history&&(!edit||edit.list))return {mode:'invalid'};
      return {mode:'revise',history,edit,relative,ids:id?[Number(id)||['','one','two','three'].indexOf(id)]:null,
        fork:['copy','branch from','based on'].includes(verb),question:/[?？]/.test(text)||q.startsWith('what if ')||!!edit?.question};
    }
    const other=/^(show|review|use|choose|preview|discard) (?:the )?other (?:option|alternative)$/.exec(q);
    if(other)return {mode:/[?？]/.test(text)||/^(show|review)$/.test(other[1])?'read':other[1]==='discard'?'drop':'use',relative:'other'};
    const simple=/^(compare|list|show|clear|discard) (?:my |the )?(?:calculation alternatives|plan alternatives|calculation options|what[- ]ifs)$/.exec(q);
    const pick=/^(use|try|choose|show|review|discard|forget|preview) (?:the )?(?:(first|second|third|last|latest|previous|that) (?:calculation |plan )?(?:alternative|option|one)|(?:calculation |plan )?(?:alternative|option) (?:number )?([1-9]\d?|one|two|three)|that (?:calculation )?alternative)$/.exec(q);
    const pair=/^compare (?:calculation |plan )?(?:alternatives|options) (\d{1,2}|one|two|three) (?:and|with|vs) (\d{1,2}|one|two|three)$/.exec(q);
    const row=/^what (?:changes|would change) (?:in|for) calculation (\d{1,2}|one|two|three) (?:across|between) (?:the )?(?:alternatives|options)$/.exec(q);
    if(!simple&&!pick&&!pair&&!row)return null;
    const number=n=>Number(n)||['','one','two','three'].indexOf(n);
    const verb=simple?.[1]||pick?.[1];
    const mode=/[?？]/.test(text)?'read':['discard','forget','clear'].includes(verb)?'drop':
      ['use','choose','try','preview'].includes(verb)?'use':'read';
    return {mode,all:!!simple,relative:pick?.[2],ids:pair?[number(pair[1]),number(pair[2])]:pick?.[3]?[number(pick[3])]:null,
      row:row&&number(row[1])};
  }
  // Rebuild from the common preview on every use. A saved revision is an
  // instruction, never a copy of chart data or authorization to draw.
  function rebuildTrial(option,d){
    const edits=[option.edit,...(option.edits||[])],ids=new Set(),said=[];
    let view=d,result;
    for(const [index,edit] of edits.entries()){
      result=calculationChange({...edit,question:false},view);
      if(!result.spec)return {error:result.error||result.info||'That calculation no longer applies.'};
      if(edits.length>1&&(result.spec.items.length!==view.spec.items.length||result.zoneCounts?.length))
        return {error:'Preview a zone split or quantity change separately before editing its new calculations.'};
      result.calculationIds.forEach(i=>ids.add(i));
      said.push(...result.said);
      view={...view,spec:result.spec,excluded:result.excluded};
    }
    return {...result,calculationIds:[...ids],said};
  }
  function reviseTrial(request,saved,option,d,fail){
    const edits=option.edits||[],redo=option.redo||[];
    let next;
    if(request.history){
      const back=request.history==='undo',reset=request.history==='reset';
      if(!(back||reset?edits:redo).length)return fail('No saved option edit to '+request.history+'.');
      next={...option,edits:reset?[]:back?edits.slice(0,-1):[...edits,redo.at(-1)],
        redo:reset?[...edits].reverse():back?[...redo,edits.at(-1)]:redo.slice(0,-1)};
    }else{
      if(edits.length>=6)return fail('This option already has six revisions. Undo one or start a fresh alternative.');
      next={...option,edits:[...edits,request.edit],redo:[]};
    }
    const old=rebuildTrial(option,d),result=rebuildTrial(next,d);
    if(!old.spec||!result.spec)return fail(result.error||old.error);
    const label=(item,spec)=>title(item)+(item.kind==='zone'?' • '+(item.look||spec.look||500)+' candles':'');
    const differences=from=>result.spec.items.flatMap((item,i)=>{
      const a=label(from.items[i],from),b=label(item,result.spec);
      return a===b?[]:['Calculation '+((d.excluded?d.excluded.keep[i]:i)+1)+' • '+a+' → '+b];
    });
    const delta=differences(old.spec),description=differences(d.spec).join('\n');
    if(!description)return fail('That would match the original preview. The saved option is unchanged.');
    if(!delta.length)return fail('No calculation setting would change.');
    const info='Option '+option.id+' • '+delta.join('\n');
    if(request.question)return {info:info+'\nHypothetical only. No option or chart changed.'};
    const existing=saved.options.find(o=>o!==option&&JSON.stringify(rebuildTrial(o,d).spec?.items)===JSON.stringify(result.spec.items));
    if(existing)return fail('Those settings already belong to option '+existing.id+'.');
    if(request.fork&&saved.options.length>=3)return fail('Discard an alternative before saving another copy.');
    const id=request.fork?saved.next:option.id;
    next={...next,id,description};
    const options=request.fork?[...saved.options,next]:saved.options.map(o=>o===option?next:o);
    return {info:info+'\n'+(request.fork?'Saved separately as option ':'Revised option ')+id+
      '. No chart change. Say “use calculation option '+id+'” for a fresh preview.',
      updateTrials:{...saved,options,next:saved.next+Number(request.fork),focus:id}};
  }
  function trialChange(request,d,now){
    const saved=calculationTrials.get(d),fail=error=>({error:error+' Preview unchanged.'});
    if(!saved||saved.work!==d.work||!Number.isFinite(now)||now<saved.at||now-saved.at>=120000)
      return fail('Those alternatives expired. Ask a new what-if question.');
    const options=saved.options;
    if(request.mode==='invalid')return fail('Name the option and one calculation edit, for example “in option one change calculation two to EMA 55”.');
    const focus=options.find(o=>o.id===saved.focus);
    if(request.relative==='other'&&(!focus||options.length!==2))
      return fail('I need two options and one focused option. Review an option by number first.');
    if(!request.ids&&!request.all&&!request.row&&(!request.relative||request.relative==='that')&&!focus&&options.length>1)
      return fail('Which option do you mean? Choose '+options.map(o=>o.id).join(' or ')+'.');
    const relative={first:0,second:1,third:2,last:-1,latest:-1,previous:-2,that:-1};
    const selected=request.ids?request.ids.map(n=>options.find(x=>x.id===n)):
      request.row||request.all?options:request.relative==='other'?options.filter(o=>o!==focus):
      [(!request.relative||request.relative==='that')&&focus||options.at(relative[request.relative]??-1)];
    if(selected.some(x=>!x)||new Set(selected).size!==selected.length)
      return fail('Choose distinct options from '+options.map(x=>x.id).join(', ')+'.');
    if(request.mode==='revise')return reviseTrial(request,saved,selected[0],d,fail);
    if(request.mode==='drop'){
      const kept=options.filter(x=>!selected.includes(x));
      return {info:'Discarded calculation alternatives • '+selected.map(x=>x.id).join(', ')+'. Preview unchanged.',
        updateTrials:kept.length?{...saved,options:kept}:null};
    }
    if(request.mode==='use')return {...rebuildTrial(selected[0],d),referenceAt:saved.at};
    const lines=['Current preview • '+where(d.work.want)+'. Each option starts from this preview.'];
    if(request.row){
      const i=d.excluded?d.excluded.keep.indexOf(request.row-1):request.row-1;
      if(i<0||!d.spec.items[i])return fail('Choose a visible calculation number from “list calculations”.');
      const describe=(it,spec)=>title(it)+(it.kind==='zone'?' • '+(it.look||spec.look||500)+' candles':'');
      lines.push('Calculation '+request.row+' • '+describe(d.spec.items[i],d.spec));
      for(const option of selected){
        const next=rebuildTrial(option,d);
        if(!next.spec)return fail('One alternative no longer applies. Ask again.');
        const items=next.spec.items.filter((_,k)=>(next.calculationOrigins?.[k]??k)===i);
        lines.push('Option '+option.id+' • '+items.map(it=>describe(it,next.spec)).join(' and '));
      }
    }else for(const option of selected)lines.push('Option '+option.id+' • '+option.description);
    lines.push('No new data read or preview change. Say “use calculation option '+selected[0].id+'” for a fresh preview.');
    return {info:lines.join('\n'),updateTrials:{...saved,focus:selected.length===1?selected[0].id:null}};
  }
  function calculationProposal(lines){
    const description=lines.join('\n');
    return {description,info:description+'\nProposed settings only. No new data read or preview change.'};
  }
  function rememberCalculationTrial(d,edit,{description,info},now){
    const previous=calculationTrials.get(d);
    const saved=previous&&previous.work===d.work&&now>=previous.at&&now-previous.at<120000?previous:
      {at:now,work:d.work,options:[],next:1};
    const known=saved.options.find(x=>x.description===description);
    if(known)return info+'\nAlready saved as calculation option '+known.id+'.';
    if(saved.options.length>=3)return info+'\nThree alternatives already saved. Discard one before saving another.';
    const id=saved.next;
    calculationTrials.set(d,{...saved,next:id+1,focus:id,options:[...saved.options,{id,edit,description}]});
    return info+'\nCalculation option '+id+'. Say “compare calculation alternatives” or “use calculation option '+id+'” to preview.';
  }
  function calculationRequest(text){
    const q=text.trim().toLowerCase().replace(/\s+/g,' ').replace(/^(?:(?:please|actually|sorry|no|i meant|could you|can you)[, ]+)+/,'').replace(/[.!?？]+$/,'');
    if(/^(?:list|show|read|explain) (?:me )?(?:the |my )?(?:plan |preview )?calculations$/.test(q))return {list:true};
    const average=averageRequest(q,/[?？]/.test(text));
    if(average)return average;
    const signal=signalRequest(q,/[?？]/.test(text));
    if(signal)return signal;
    const zone=zoneRevision(q,/[?？]/.test(text));
    if(zone)return zone;
    const edit=/^(?:what if (?:we |i |you )?)?(?:changed?|set|replaced?|correct|make|made) (?:the )?calculations?\b *(.*)$/.exec(q);
    return edit?{body:edit[1],question:/[?？]/.test(text)||q.startsWith('what if ')}:null;
  }
  function calculationChange(request,d){
    if(request.zone)return zoneRevisionChange(request,d);
    if(request.average)return averageChange(request,d);
    if(request.signal)return signalChange(request,d);
    const w=d.work,items=d.spec.items;
    const id=i=>(d.excluded?d.excluded.keep[i]:i)+1;
    const label=i=>'Calculation '+id(i)+' • '+title(items[i]);
    const fail=error=>({error:error+' Preview unchanged.',hold:!request.question&&!request.list});
    if(request.list){
      let n=Number(!!w.switchPanel)+Number(!w.same);
      return {info:items.map((it,i)=>label(i)+' — '+(w.parts[i].blocked?'blocked • '+w.parts[i].blocked:'step '+(++n))).join('\n')+
        '\nSay “change calculation '+id(0)+' to EMA 20” for a revised preview. Calculation numbers include blocked items.'};
    }
    if(d.base)return fail('Use the numbered drawing steps to edit an applied plan.');
    const split=/^(.+?) (?:to|with|into) (.+?)(?:,? respectively)?$/.exec(request.body);
    if(!split)return fail('Name a calculation and a replacement, for example “change calculation two to EMA 30”.');
    const selected=[];
    const number=s=>/^\d{1,2}$/.test(s)?Number(s):stepWords.indexOf(s);
    for(const term of split[1].split(/ *, *(?:and )?| and /)){
      const key=term.replace(/^(?:calculation |number |#)/,'');
      const range=/^(\w+) through (?:calculation )?(\w+)$/.exec(key);
      const first=number(range?range[1]:key),last=range?number(range[2]):first;
      if(range||first!==-1){
        if(first<1||last<first||last>(d.excluded?.full.items.length??items.length))return fail('Choose existing calculation numbers in ascending ranges.');
        for(let n=first;n<=last;n++){
          const i=items.findIndex((_,j)=>id(j)===n);
          if(i<0)return fail('Calculation '+n+' is not in this preview. Say “list calculations” or review omitted steps.');
          selected.push(i);
        }
      }else{
        const matches=items.flatMap((it,i)=>title(it).toLowerCase()===key?[i]:[]);
        if(matches.length!==1)return fail('I need one exact calculation name or number for “'+key+'”. Say “list calculations”.');
        selected.push(matches[0]);
      }
    }
    if(new Set(selected).size!==selected.length)return fail('You named the same calculation twice.');
    const targets=split[2].split(/ *, *(?:and )?| and /);
    if(targets.length!==selected.length)return fail('Give one replacement per calculation, in the order you named them.');
    const spec=clone(d.spec),said=[];
    for(const [j,i] of selected.entries()){
      const old=items[i],target=spokenNumbers(targets[j]).replace(/~/g,'');
      if(old.kind==='confluence')return fail('The overlap is derived. Change its source calculations or remove the overlap step.');
      const length=/^(?:length |period )?(\d{1,4})$/.exec(target);
      const replacement=length&&old.kind==='ma'?old.type+' '+length[1]:length&&old.kind==='ind'&&old.type==='rsi'?'rsi '+length[1]:target;
      if(length&&replacement===target)return fail(label(i)+' needs a named replacement.');
      if(!/^(?:(?:ema|sma|wma|hma|rsi) \d{1,4}|vwap|(?:nearest |fresh |strongest )?(?:supply|demand)(?: zone)?|support|resistance|trend ?line|fib(?:onacci)?(?: retracement)?)$/.test(replacement))
        return fail('Give one supported drawing or indicator for '+label(i)+'.');
      const parsed=parse('add '+replacement,{min:1});
      if(!parsed||parsed.asks.length||parsed.spec.items.length!==1)return fail(parsed?.asks[0]?.text||'Give one supported drawing or indicator for '+label(i)+'.');
      const item=parsed.spec.items[0];
      if(old.frame){
        if(!['zone','sr','trend','fib'].includes(item.kind)&&item.kind!==old.kind)
          return fail('That replacement cannot keep the separate '+old.frame+' timeframe. Choose a compatible drawing.');
        item.frame=old.frame;
      }
      if(title(old)===title(item))return fail(label(i)+' already has that setting.');
      spec.items[i]=item;
      said.push(label(i)+' → '+title(item));
    }
    const excluded=d.excluded&&clone(d.excluded);
    if(excluded)selected.forEach(i=>{excluded.full.items[excluded.keep[i]]=clone(spec.items[i]);});
    const names=(excluded?.full||spec).items.map(title);
    if(new Set(names).size!==names.length)return fail('That repeats another calculation, including any omitted items.');
    const overlap=items.some(x=>x.kind==='confluence');
    if(overlap)said.push('the dependent overlap must be recalculated');
    if(request.question)return calculationProposal(said);
    return {spec,said,excluded,calculationIds:selected,focus:selected.length===1?selected[0]:undefined};
  }
  // The preview owns the evidence, so returning to an older version restores
  // that observation. No candle data is saved with a reusable drawing plan.
  const rangeSamples=new WeakMap();
  function rangeRevision(raw){
    const q=raw.toLowerCase().trim().replace(/\s+/g,' ').replace(/[.!?？]+$/,'')
      .replace(/^(?:(?:actually|sorry|please|can you|could you|what if we|what if i|preview)[, ]+)+/,'')
      .replace(/\b(?:the )?([a-z]+) step\b/g,(s,n)=>stepOrdinals.includes(n)?'step '+stepOrdinals.indexOf(n):s)
      .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen)\b/g,n=>stepWords.indexOf(n));
    const markup=/^(?:(?:add|draw|plot) (?:a |the )?(?:(close|high|low|open) )?(?:trend ?line|line) from|connect|mark|label) (?:the )?(?:(first|last|latest|longest|strongest) )?(?:(upside|downside) )?(breakout|breakdown|return|re-?entry)(?: (?:number )?(\d{1,3}))?(?: (?:to|and|through) (?:the |its )?(?:next )?(return|re-?entry|breakout|last outside close|latest close))? (?:after|on|for) (?:the )?box step (\d{1,2})(?: (?:using|through) (closes|highs|lows|opens))?$/.exec(q);
    const clear=/^(?:remove|clear) (?:the )?(?:event markup|event line|event label) (?:on|from) box step (\d{1,2})$/.exec(q);
    if(markup||clear){
      const trial=/[?？]|\b(?:preview|what if|can you|could you)\b/i.test(raw);
      if(clear)return {verb:'markup',id:+clear[1],trial,clear:true};
      const [,field,rank,side,event,n,finish,id,through]=markup,label=/^(mark|label) /.test(q);
      const source=/^(return|re-?entry)$/.test(event)?'return':'breakout';
      const target=/^(return|re-?entry)$/.test(finish)?'return':finish||'label';
      const bad=(!!finish===label)||(label&&through)||(field&&through&&field!==through.slice(0,-1))||
        (n&&(!+n||rank))||(event==='breakdown'&&side==='upside')||
        (source==='return'&&['return','last outside close'].includes(target));
      return {verb:'markup',id:+id,trial,bad,mark:{source,target,field:field||through?.slice(0,-1)||'close',
        direction:event==='breakdown'||side==='downside'?-1:side?1:0,rank:rank||'first',number:Number(n)||0}};
    }
    const event=/^(extend|shift|move|fit|show|list) (?:the )?(?:(breakouts|breakout cycles) (?:of|after|for) (?:the )?)?box (?:in |on |at )?step (\d{1,2})(?: (to|through|from|until) (?:the )?(?:(first|last|latest|longest|strongest) )?(?:(upside|downside|upper|lower) )?(breakout|breakdown|outside close|re-?entry|return|wick breach)(?: (?:number )?(\d{1,3}))?(?: (to (?:the )?(?:next )?(?:re-?entry|return)))?)?$/.exec(q);
    if(event){
      const [,op,list,id,prep,rank,side,kind,number,back]=event;
      if(list&&/^(list|show)$/.test(op)&&!prep)return {id:+id,verb:'event',list:true,trial:true};
      if(list||!prep||/^(list|show)$/.test(op))return null;
      const trial=/[?？]|\b(?:preview|what if|can you|could you)\b/i.test(raw);
      const target=kind==='wick breach'?'wick':/^(?:return|re-?entry)$/.test(kind)?'return':'break';
      const direction=/^(upside|upper)$/.test(side)?1:side||kind==='breakdown'?-1:0;
      const bad=(op==='fit'?(prep!=='from'||!back||target!=='break'):prep==='from'||!!back)||
        (number&&(+number===0||rank))||(kind==='breakdown'&&direction===1)||rank==='longest'&&target==='wick';
      return {id:+id,verb:'event',op,rank,number:+number,direction,target,trial,bad};
    }
    const evidence=/^(inspect|explain the edges of|what happened after|review breaks (?:of|after)|fit|tighten) (?:the )?box (?:in |on |at )?step (\d{1,2})(?: to (?:the )?(shortest span|first extremes|last extremes|largest rise|largest fall))?$/.exec(q);
    if(evidence){
      const fit=/^(fit|tighten)$/.test(evidence[1]);
      if(!fit&&evidence[3])return null;
      return {id:+evidence[2],verb:fit?'fit':'inspect',target:evidence[3]||'shortest span',trial:!fit||/[?？]|\b(?:preview|what if|can you|could you)\b/i.test(raw)};
    }
    const op=/^(extend|trim|shrink|shift|move|resize|reset) (?:the )?(?:(left|right|older|newer) edge of (?:the )?)?box (?:in |on |at )?step (\d{1,2})(.*)$/.exec(q);
    if(!op)return null;
    const [,verb,edge,id,tail]=op,trial=/[?？]|\b(?:preview|what if)\b/i.test(raw);
    const amount=/^ (?:by |to )?(\d{1,5}) (?:closed )?(?:bars?|candles?)(?: (earlier|later|back|forward))?$/.exec(
      tail.replace(/^ (earlier|later|back|forward) (?:by )?(\d+ (?:closed )?(?:bars?|candles?))$/,' $2 $1'));
    const latest=verb==='reset'&&!edge&&/^ to (?:the )?(?:last|latest) closed (?:bar|candle)$/.test(tail);
    if(!latest&&(!amount||!+amount[1]||/^(move|shift)$/.test(verb)!==!!amount[2]||
       verb==='reset'||verb==='resize'&&edge||verb!=='resize'&&tail.startsWith(' to ')||verb==='resize'&&!tail.startsWith(' to ')))return null;
    return {verb,edge,id:+id,trial,n:+amount?.[1],direction:amount?.[2]};
  }
  function rangeCycles(later,high,low,direction){
    const cycles=[],wicks=[];
    let open=null;
    for(const [k,b] of later.entries()){
      const side=b.close>high?1:b.close<low?-1:0;
      if(!side){
        if(open){open.back=k;open=null;}
        if(b.high>high||b.low<low)wicks.push({k,side:b.high>high&&b.low<low?0:b.high>high?1:-1,
          distance:direction===1?b.high-high:direction===-1?low-b.low:Math.max(b.high-high,low-b.low),length:1});
        continue;
      }
      if(!open||open.side!==side){
        if(open)open.flip=true;
        open={k,side,length:0,distance:0};cycles.push(open);
      }
      open.length++;
      open.distance=Math.max(open.distance,side>0?b.close-high:low-b.close);
    }
    return {cycles,wicks};
  }
  function eventMarkLabel(m){
    const source=(m.number?'#'+m.number:m.rank)+(m.direction>0?' upside':m.direction<0?' downside':'')+' '+m.source;
    return m.target==='label'?source+' label':m.field+' line from '+source+' to '+m.target;
  }
  function rangeMarkup(m,inside,later,sec,fmt){
    const fail=error=>({error});
    if(!['breakout','return'].includes(m.source)||!['return','label','breakout','last outside close','latest close'].includes(m.target)||
      !['open','close','high','low'].includes(m.field)||![-1,0,1].includes(m.direction)||
      !['first','last','latest','longest','strongest'].includes(m.rank)||!Number.isInteger(m.number)||m.number<0||m.number>999)
      return fail('Choose an event and a valid line field.');
    const seq=inside.concat(later);
    if(!later.length)return fail('No later closed candles were recorded.');
    if(seq.some((b,k)=>k&&b.time-seq[k-1].time!==sec||b.low>Math.min(b.close,b.open)||b.high<Math.max(b.close,b.open)))
      return fail('A time gap or inconsistent candle prevents event markup.');
    const {high,low}=extremes(inside),{cycles}=rangeCycles(later,high,low,m.direction);
    const choices=cycles.filter(x=>(!m.direction||x.side===m.direction)&&(m.source!=='return'||x.back!=null));
    const score=x=>m.rank==='longest'?x.length:x.distance;
    const hit=['longest','strongest'].includes(m.rank)?choices.reduce((a,b)=>!a||score(b)>score(a)?b:a,null):
      choices.at(m.number?m.number-1:m.rank==='first'?0:-1);
    if(!hit)return fail('No such '+m.source+' on these recorded candles.');
    const from=m.source==='return'?hit.back:hit.k,a=later[from],col=hit.side>0?'up':'dn';
    const label=(hit.side>0?'Upside':'Downside')+' '+m.source;
    const point=b=>stamp(b.time)+' UTC at '+fmt(b[m.field]);
    if(m.target==='label')return {shapes:[{type:'x',text:label,t1:a.time,p1:a.close,col}],detail:label+' label on the close • '+point(a)+'.'};
    const to=m.target==='return'?hit.back:m.target==='breakout'?cycles.find(x=>x.k>from)?.k:
      m.target==='last outside close'?hit.k+hit.length-1:later.length-1;
    if(to==null)return fail('No confirmed '+m.target+' after that '+m.source+' in the recorded cycle.');
    if(to<=from)return fail('A line needs two distinct candle times. Try a label instead.');
    const b=later[to],delta=b[m.field]-a[m.field];
    return {shapes:[{type:'t',t1:a.time,p1:a[m.field],t2:b.time,p2:b[m.field],ext:false,w:2,col}],
      detail:label+' → '+m.target+' • '+m.field+' line from '+point(a)+' to '+point(b)+' • '+(to-from)+' intervals, change '+fmt(delta)+'.'};
  }
  function rangeEvidence(r,d,i,it,start,end,reject){
    const sample=rangeSamples.get(d.work.parts[i].shapes?.[0]);
    if(!sample)return reject('Refresh this box to inspect its candles.');
    const {bars,sec}=sample,inside=bars.slice(bars.length-start,bars.length-end),later=bars.slice(bars.length-end);
    if(inside.length!==it.n||bars.slice(bars.length-start).some(b=>b.low>Math.min(b.close,b.open)||b.high<Math.max(b.close,b.open)))
      return reject('The recorded candles have inconsistent prices or times.');
    const {high,low}=extremes(inside),fmt=d.work.fmt,utc=b=>stamp(b.time)+' UTC';
    const hits=(field,v)=>inside.flatMap((b,k)=>b[field]===v?[k]:[]);
    const highs=hits('high',high),lows=hits('low',low);
    if(r.verb==='event'){
      if(r.bad)return reject('Choose one event, or fit from a breakout to its return.');
      if(!later.length)return reject('No later closed candles were recorded for this box.');
      const seq=inside.concat(later);
      if(seq.some((b,k)=>k&&b.time-seq[k-1].time!==sec))
        return reject('A time gap interrupts the recorded box or later candles. Choose a continuous window.');
      // A cycle starts with an outside close, even if its wick never touched
      // the edge. An opposite outside close is not an observed return inside.
      const {cycles,wicks}=rangeCycles(later,high,low,r.direction);
      const describe=x=>(x.side===1?'Above':x.side===-1?'Below':'Both edges')+' at '+utc(later[x.k])+
        ' • '+x.length+' outside close'+(x.length===1?'':'s')+' • furthest close '+fmt(x.distance)+' beyond the edge • '+
        (x.back!=null?'back inside at '+utc(later[x.back]):x.flip?'opposite side next, no inside close':'still outside at the last recorded close');
      if(r.list)return {info:['Step '+r.id+' • '+cycles.length+' breakout cycle'+(cycles.length===1?'':'s')+', '+wicks.length+' wick breach'+(wicks.length===1?'':'es')+' with an inside close.',
        ...cycles.slice(0,12).map((x,k)=>(k+1)+'. '+describe(x)),
        ...(cycles.length>12?['Showing the first 12. Use a breakout number to choose a later one.']:[]),
        'Preview unchanged.'].join('\n'),focus:i};
      const options=(r.target==='wick'?wicks:cycles).filter(x=>(!r.direction||x.side===r.direction||!x.side)&&
        (r.target!=='return'||x.back!=null));
      const score=x=>r.rank==='longest'?x.length:x.distance;
      const chosen=r.rank==='strongest'||r.rank==='longest'?options.reduce((a,b)=>!a||score(b)>score(a)?b:a,null):
        options.at(r.number?r.number-1:r.rank==='last'||r.rank==='latest'?-1:0);
      if(!chosen)return reject('No such '+(r.target==='wick'?'wick breach':r.target==='return'?'inside return':'outside close')+' in the recorded candles.');
      if(r.op==='fit'&&chosen.back==null)return reject('That breakout has no confirmed return inside before a side change or the end of the sample.');
      const k=r.target==='return'||r.op==='fit'?chosen.back:chosen.k;
      const right=end-k-1,left=r.op==='fit'?end-chosen.k:r.op==='extend'?start:right+it.n;
      const next=extremes(bars.slice(bars.length-left,bars.length-right));
      const event=r.target==='wick'?'Wick breach at '+utc(later[k])+' with close '+fmt(later[k].close)+' inside':describe(chosen);
      return {left,right,detail:event+'. Refit to recorded wicks '+fmt(next.low)+' to '+fmt(next.high)+'. ',
        guard:{i,start,end:0,stamp:rangeStamp(bars,start,0)}};
    }
    if(r.verb==='inspect'){
      const edge=(name,v,indices)=>name+' '+fmt(v)+' • '+indices.length+' touches • first '+utc(inside[indices[0]])+
        (indices.length>1?', last '+utc(inside[indices.at(-1)]):'');
      const lines=['Recorded step '+r.id+' • '+(it.frame||d.work.want.frame)+' • '+it.n+' closed candles from '+utc(inside[0])+' to '+utc(inside.at(-1))+'.',
        edge('High',high,highs),edge('Low',low,lows),'Midpoint '+fmt(low+(high-low)/2)+'.'];
      const sequence=inside.concat(later),gaps=sequence.filter((b,k)=>k&&b.time-sequence[k-1].time!==sec).length;
      if(gaps)lines.push(gaps+' time gaps. Counts use loaded candles only.');
      if(!later.length)lines.push('No later closed candles in this preview.');
      else{
        const above=later.filter(b=>b.close>high),below=later.filter(b=>b.close<low),within=b=>b.close>=low&&b.close<=high;
        const outside=later.find(b=>!within(b)),back=outside&&later.find(b=>b.time>outside.time&&within(b));
        const wick=later.filter(b=>within(b)&&(b.high>high||b.low<low));
        lines.push('Later closes • '+above.length+' above, '+below.length+' below, '+(later.length-above.length-below.length)+' inside or on an edge.',
          'Wick beyond an edge with close inside • '+wick.length+(wick.length?', first '+utc(wick[0]):'')+'.');
        if(outside)lines.push('First outside close '+fmt(outside.close)+' '+(outside.close>high?'above':'below')+' at '+utc(outside)+'. '+
          (back?'First close back inside '+fmt(back.close)+' at '+utc(back)+'.':'No later close back inside.'));
        const last=later.at(-1);
        lines.push('Latest recorded close '+fmt(last.close)+' • '+(within(last)?'inside or on an edge':last.close>high?'above':'below')+'.');
      }
      return {info:lines.join('\n')+'\nPreview unchanged.',focus:i};
    }
    let first,last,detail='';
    if(r.target==='largest rise'||r.target==='largest fall'){
      const up=r.target==='largest rise',from=up?'low':'high',to=up?'high':'low',sign=up?1:-1;
      let best=0,a=0;
      for(let b=1;b<inside.length;b++){
        const move=sign*(inside[b][to]-inside[a][from]);
        if(move>best){first=a;last=b;best=move;}
        if(sign*(inside[b][from]-inside[a][from])<0)a=b;
      }
      if(!best)return reject('No positive move in that direction between distinct candles.');
      detail='Ordered wicks '+fmt(inside[first][from])+' → '+fmt(inside[last][to])+'. ';
    }else if(r.target==='shortest span'){
      // Any shortest cover has the latest prior opposite extreme at one end.
      let h=-1,l=-1;
      for(let k=0;k<inside.length;k++){
        const isHigh=inside[k].high===high,isLow=inside[k].low===low;
        const a=isHigh&&isLow&&k>0?k-1:Math.max(isHigh?l:-1,isLow?h:-1);
        if(a>=0&&(first==null||k-a<last-first)){first=a;last=k;}
        if(isHigh&&isLow&&k===0){first=0;last=1;}
        if(isHigh)h=k;if(isLow)l=k;
      }
      if([first,last].some(k=>inside[k].high===high&&inside[k].low===low))
        detail='Both extremes share one candle. Included its neighbour to keep a two-candle box. ';
    }else{
      const pick=r.target==='first extremes'?0:-1;
      first=Math.min(highs.at(pick),lows.at(pick));last=Math.max(highs.at(pick),lows.at(pick));
      if(first===last)return reject('Both selected extremes share one candle. Try the shortest span.');
    }
    const left=start-first,right=start-last-1;
    const next=extremes(inside.slice(first,last+1));
    return {left,right,detail:detail+utc(inside[first])+' to '+utc(inside[last])+', box '+fmt(next.low)+' to '+fmt(next.high)+'. ',
      guard:{i,start,end,stamp:rangeStamp(bars,start,end)}};
  }
  function rangeStamp(bars,start,end){
    return JSON.stringify(bars.slice(bars.length-start,bars.length-end).map(b=>[b.time,b.open,b.high,b.low,b.close]));
  }
  function reviseRange(r,d,at){
    const reject=error=>({error:error+' Preview unchanged.',hold:!r.trial});
    const i=at(r.id),spec=clone(d.spec),it=spec.items[i];
    if(it?.kind!=='range')return reject('Choose a displayed candle box step.');
    const old=title(it),end=it.skipBars||0,start=end+it.n;
    if(r.verb==='markup'){
      if(r.bad)return reject('Choose a label or a line between two different events.');
      const sample=rangeSamples.get(d.work.parts[i].shapes?.[0]);
      if(!sample)return reject('Refresh the recorded box first.');
      const {bars,sec}=sample;
      let detail='Remove the event markup and keep the box.';
      if(r.clear){
        if(!it.eventMark)return reject('There is no event markup on this box.');
        delete it.eventMark;
      }else{
        const mark=rangeMarkup(r.mark,bars.slice(bars.length-start,bars.length-end),bars.slice(bars.length-end),sec,d.work.fmt);
        if(mark.error)return reject(mark.error);
        detail=(it.eventMark?'Replace the event markup. ':'')+mark.detail;
        it.eventMark=r.mark;
      }
      if(old===title(it))return {info:'That event markup is already selected. Preview unchanged.'};
      if(spec.items.some((x,j)=>i!==j&&title(x)===title(it)))return reject('That repeats another box.');
      if(r.trial)return {info:'What if • '+detail+' Preview unchanged.'};
      const excluded=d.excluded&&clone(d.excluded);
      if(excluded)excluded.full.items[excluded.keep[i]]=clone(it);
      return {spec,excluded,said:[detail],focus:i,rangeGuard:{i,start,end:0,stamp:rangeStamp(bars,start,0)}};
    }
    if(it.eventMark&&r.verb!=='inspect'&&!r.list)return reject('Clear event markup from box step '+r.id+' before changing its window.');
    let right=end,left=start,detail='',guard;
    if(r.verb==='fit'||r.verb==='inspect'||r.verb==='event'){
      const edit=rangeEvidence(r,d,i,it,start,end,reject);
      if(edit.error||edit.info)return edit;
      ({right,left,detail,guard}=edit);
    }else if(r.verb==='reset'){right=0;left=it.n;}
    else if(r.verb==='resize')left=right+r.n;
    else if(r.direction){
      const delta=/^(earlier|back)$/.test(r.direction)?r.n:-r.n;
      if(!r.edge||/^(older|left)$/.test(r.edge))left+=delta;
      if(!r.edge||/^(newer|right)$/.test(r.edge))right+=delta;
    }else{
      const delta=r.verb==='extend'?r.n:-r.n;
      if(/^(right|newer)$/.test(r.edge))right-=delta;else left+=delta;
    }
    if(right<0)return reject('The right edge would pass the last closed candle.');
    if(left-right<2)return reject('Keep at least two closed candles inside the box.');
    const count=d.work.parts[i].input?.count;
    if(Number.isInteger(count)&&left>count)return reject('That window needs '+left+' closed candles. Only '+count+' were recorded.');
    it.n=left-right;
    if(right)it.skipBars=right;else delete it.skipBars;
    if(title(it)===old)return {info:detail+'The box already uses that window. Nothing changed.'};
    if(spec.items.some((x,j)=>j!==i&&title(x)===title(it)))return reject('That would duplicate another box.');
    const shared=Math.max(0,Math.min(start,left)-Math.max(end,right));
    const line='Step '+r.id+' • '+old+' → '+title(it)+'. '+detail+'On the same candle history, '+
      (shared?shared+' shared':'no overlap')+', '+(start-end-shared)+' removed, '+(it.n-shared)+' added';
    return r.trial?{info:'What if • '+line+'. Preview unchanged.'}:{spec,said:[line],focus:i,rangeGuard:guard};
  }
  function fieldTransfer(raw){
    const q=raw.toLowerCase().trim().replace(/\s+/g,' ').replace(/[.!?？]+$/,'')
      .replace(/^(?:(?:actually|sorry|i meant|please|saturn|can you|could you)[, ]+)+/,'')
      .replace(/^(?:what if (?:i|we) |preview )/,'').replace(/ (?:instead|only)$/,'')
      .replace(/\b(?:the )?([a-z]+) step\b/g,(s,n)=>stepOrdinals.includes(n)?'step '+stepOrdinals.indexOf(n):s)
      .replace(/\bstep (?:number )?([a-z]+)\b/g,(s,n)=>stepWords.includes(n)?'step '+stepWords.indexOf(n):s)
      .replace(/\btime frame\b/g,'timeframe');
    const copy=/^copy (?:just |only )?(?:the )?(period|length|method|timeframe|interval) (?:of|from) step (\d{1,2}) (?:onto|to) step (\d{1,2})$/.exec(q);
    const same=/^(?:give|make) step (\d{1,2}) (?:use )?the same (period|length|method|timeframe|interval) as step (\d{1,2})$/.exec(q);
    const swap=/^(?:swap|exchange) (?:just |only )?(?:the )?(period|length|method|timeframe|interval)s? (?:of|between|for) steps? (\d{1,2}) (?:and|with) (?:step )?(\d{1,2})$/.exec(q.replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen)\b/g,n=>stepWords.indexOf(n)));
    if(!copy&&!same&&!swap)return null;
    const [,field,a,b]=same?[null,same[2],same[3],same[1]]:copy||swap;
    return {field,a:+a,b:+b,swap:!!swap,trial:/[?？]|\b(?:what if|preview)\b/i.test(raw)};
  }
  function transferField(r,d,at){
    const reject=error=>({error:error+' Preview unchanged.',hold:!r.trial});
    const {field,a,b,swap,trial}=r,from=at(a),to=at(b);
    if(from===undefined||to===undefined||from===to)return reject('Choose two different displayed drawing or indicator steps.');
    const spec=clone(d.spec),items=spec.items;
    const key=field==='method'?'type':/^(period|length)$/.test(field)?'n':'frame';
    const good=it=>key==='frame'?['zone','sr','trend','fib'].includes(it.kind):it.kind==='ma'||
      key==='n'&&it.kind==='ind'&&it.type==='rsi'&&Number.isInteger(it.n);
    if(!good(items[from])||!good(items[to]))return reject(key==='frame'?'Both steps need independent drawing intervals.':
      key==='type'?'Both steps must be moving averages.':'Use moving averages or RSI steps with explicit lengths.');
    if(items[from][key]===items[to][key])return {info:'Those steps already share that setting. Nothing changed.'};
    const said=[];
    for(const [i,j,n] of swap?[[to,from,b],[from,to,a]]:[[to,from,b]]){
      const item=items[i],old=title(item),value=d.spec.items[j][key];
      if(value===undefined)delete item[key];else item[key]=value;
      if(item.kind==='ind'&&item.n>200)return reject('RSI periods cannot exceed 200.');
      said.push('Step '+n+' • '+old+' → '+title(item));
    }
    if(new Set(items.map(title)).size!==items.length)return reject('That would duplicate a drawing or indicator.');
    return trial?{info:'What if • '+said.join('. ')+'. Preview unchanged.'}:{spec,said,focus:swap?undefined:to};
  }
  function numberedChange(q,d,single=false){
    const w=d.work,visible=w.parts.map((p,i)=>p.blocked?null:i).filter(i=>i!==null);
    const offset=Number(!!w.switchPanel)+Number(!w.same);
    const ordinal=n=>n==='last'?offset+visible.length:n==='penultimate'?offset+visible.length-1:stepOrdinals.indexOf(n);
    const command=q.replace(/^(?:(?:actually|sorry|i meant|please|saturn|can you|could you)[, ]+)+/,'').replace(/[.!?]+$/,'')
      .replace(/ (?:instead|please)$/,'')
      .replace(/\b(?:the )?([a-z]+) (and|through|to) (?:the )?([a-z]+) steps\b/g,(m,a,join,b)=>
        ordinal(a)>0&&ordinal(b)>0?'steps '+ordinal(a)+' '+join+' '+ordinal(b):m)
      .replace(/\b(?:the )?([a-z]+) step\b/g,(m,n)=>ordinal(n)>0?'step '+ordinal(n):m)
      .replace(/\bstep (?:number )?(last|penultimate)\b/g,(_,n)=>'step '+ordinal(n))
      .replace(/\bstep (?:number |# *)?([a-z]+|\d+)\b/g,(_,n)=>'step '+(stepWords.includes(n)?stepWords.indexOf(n):n));
    const layout=!single&&layoutEdit(q);
    const windowEdit=!single&&rangeRevision(q);
    if(windowEdit)return reviseRange(windowEdit,d,n=>visible[n-offset-1]);
    const transfer=!single&&fieldTransfer(q);
    if(transfer)return transferField(transfer,d,n=>visible[n-offset-1]);
    if(!layout&&!/^(?:show|explain|keep|remove|drop|delete|skip|move|swap|change|replace|make|set) (?:only )?(?:the )?steps?\b/.test(command))return null;
    const at=n=>visible[+n-offset-1];
    const fail=text=>({error:text+' The plan is unchanged.'});
    const value=n=>n==='last'||n==='penultimate'?ordinal(n):stepWords.includes(n)?stepWords.indexOf(n):Number(n);
    if(layout)return q.includes('?')?fail('State the change directly to revise this preview.'):arrangePreview(command,d,visible,offset,value);
    if(!single){
      let clauses=command.split(/(?:, *| )(?:(?:and then|and|then) )?(?=(?:replace|change|make|set|drop|skip|remove|delete) (?:the )?step \d)/);
      // Expand parallel corrections before resolving any of their targets.
      // “steps 2 and 1 to EMA 50 and 20” follows spoken order.
      const parallel=/^(?:replace|change|make|set) (?:the )?steps (.+?) (?:to|with|on|using) (.+)$/.exec(command);
      if(parallel){
        const numbers=[];
        for(const token of parallel[1].split(/ *, *(?:and )?| and /)){
          const span=/^(?:step )?#?([a-z]+|\d{1,2})(?:(?: *[-–] *| through )(?:step )?#?([a-z]+|\d{1,2}))?$/.exec(token);
          if(!span)return fail('Give the step numbers in the same order as the replacements.');
          const a=value(span[1]),b=value(span[2]||span[1]);
          if(a>b||at(a)===undefined||at(b)===undefined)return fail('Use displayed drawing or indicator numbers.');
          for(let n=a;n<=b;n++)numbers.push(n);
        }
        if(numbers.length<2)return fail('Name at least two steps or use “change step 1”.');
        const targets=parallel[2].replace(/,? respectively$/,'').split(/ *, *(?:and )?| and /);
        const tokens=lex(normal(targets[0]));
        const shared=targets.length===1&&(/^(?:current chart|chart|chart interval)$/.test(targets[0])||
          tokens.length===1&&tokens[0].t==='frame');
        if(new Set(numbers).size!==numbers.length)return fail('Name each step only once.');
        if(!shared&&targets.length>numbers.length)return fail('Give one replacement per step or one timeframe for all selected drawings.');
        let average;
        clauses=numbers.slice(0,shared?numbers.length:targets.length).map((n,i)=>{
          let target=targets[shared?0:i];
          if(average&&/^\d{1,4}$/.test(target))target=average+' '+target;
          average=/^(ema|sma|hma|wma) \d{1,4}$/.exec(target)?.[1];
          return 'change step '+n+' to '+target;
        });
        if(clauses.length<numbers.length){
          if(q.includes('?'))return fail('State the edits directly to revise this preview.');
          for(const clause of clauses){
            const part=numberedChange(clause,d,true);
            if(!part?.spec)return part?.error?part:fail('Check the earlier replacements first.');
          }
          const held=clauses.map(c=>c.replace(/^change /,''));
          const n=numbers[clauses.length];
          const hint=average?' A number alone means '+average.toUpperCase()+'.':' Give a drawing or indicator name.';
          // Freeze shorthand now. Correcting EMA 20 later must not silently
          // change a following "50" from EMA 50 to a different indicator.
          const answers=numbers.map((_,i)=>clauses[i]?.replace(/^change step \d+ to /,''));
          return {pending:{numbers,answers},error:'I have '+held.join(', ')+'. What should replace step '+n+' ('+title(w.parts[at(n)].it)+')?'+hint+' You can also name a step or say “keep the rest”. The preview is unchanged.'};
        }
      }
      if(clauses.length>1){
        if(q.includes('?'))return fail('State the edits directly to revise this preview.');
        const spec=clone(d.spec),seen=new Set(),removed=new Set(),said=[];
        for(const clause of clauses){
          const ref=/^(replace|change|make|set|drop|skip|remove|delete) (?:the )?step (\d{1,2})\b/.exec(clause);
          if(!ref)return fail('Use one replacement or removal per step.');
          const i=at(ref[2]);
          if(seen.has(i))return fail('You named step '+ref[2]+' twice. Which edit should I keep?');
          const part=numberedChange(clause,d,true);
          if(!part?.spec)return part?.error?part:fail('Check the step numbers and edits.');
          seen.add(i);
          if(part.spec.items.length<spec.items.length)removed.add(i);
          else spec.items[i]=part.spec.items[i];
          said.push(...part.said);
        }
        if(removed.size===visible.length)return fail('Say “cancel” to discard the entire preview.');
        spec.items=spec.items.filter((_,i)=>!removed.has(i));
        const names=spec.items.map(title);
        if(new Set(names).size<names.length)return fail('The changes would repeat a drawing or indicator.');
        return {spec,said};
      }
    }
    const group=/^(show|explain|keep|drop|skip|remove|delete) (?:only )?(?:the )?steps? (.+)$/.exec(command);
    if(group&&(group[1]==='keep'||!/^\d+$/.test(group[2])||/\bsteps\b/.test(command))){
      const read=['show','explain'].includes(group[1]),keep=group[1]==='keep';
      if(!read&&q.includes('?'))return fail('State the change directly to revise this preview.');
      const chosen=new Map();
      for(const segment of group[2].split(/ *, *(?:and )?| and /)){
        const span=/^(?:step )?#?([a-z]+|\d{1,2})(?:(?: *(?:-|–) *| (?:through|to) )(?:step )?#?([a-z]+|\d{1,2}))?$/.exec(segment);
        if(!span)return fail('List the steps by number, for example “steps 2 and 4”.');
        const start=value(span[1]),end=value(span[2]||span[1]);
        if(start>end||at(start)===undefined||at(end)===undefined)return fail('Use displayed drawing or indicator numbers in ascending ranges.');
        for(let n=start;n<=end;n++)chosen.set(at(n),n);
      }
      if(read)return {info:Array.from(chosen,([i,n])=>'Step '+n+' — '+title(w.parts[i].it)+'. '+w.parts[i].lines.join(' ')+' '+(HOW[w.parts[i].it.kind]||'')).join('\n')};
      const remove=keep?d.spec.items.map((_,i)=>i).filter(i=>!chosen.has(i)):[...chosen.keys()];
      if(!remove.length)return fail('Those are already the only parts of the plan.');
      const discard=new Set(remove);
      if(!visible.some(i=>!discard.has(i)))return fail('Say “cancel” to discard the entire preview.');
      const spec=clone(d.spec),said=remove.map(i=>'removed '+title(spec.items[i]));
      spec.items=spec.items.filter((_,i)=>!discard.has(i));
      return {spec,said};
    }
    const m=/^(\w+) (?:the )?step (\d{1,2})(?: (.+))?$/.exec(command);
    if(!m)return fail('Choose one numbered step from the preview.');
    const [,verb,num,rest]=m,i=at(num);
    if(i===undefined)return fail(+num>0&&+num<=offset?'That step selects the chart. Change the panel, market or timeframe directly.':'Choose a displayed drawing or indicator number.');
    const spec=clone(d.spec),items=spec.items,old=title(items[i]);
    if((verb==='explain'||verb==='show')&&!rest){
      return {focus:i,info:'Step '+num+' — '+old+'. '+w.parts[i].lines.join(' ')+' '+(HOW[items[i].kind]||'')};
    }
    if(q.includes('?'))return fail('To edit the preview, state the change directly.');
    if(['drop','remove','delete','skip'].includes(verb)&&!rest){
      if(visible.length===1)return fail('That is the last available step. Say “cancel” to discard the preview.');
      items.splice(i,1);
      return {spec,said:['removed '+old]};
    }
    if(verb==='move'||verb==='swap'){
      const target=/^(before|after|with|and) (?:the )?(?:step )?(\d{1,2})$/.exec(rest||'');
      if(!target||['before','after'].includes(target[1])!==(verb==='move'))return fail('Try “move step 3 before step 2” or “swap step 2 with step 3”.');
      const j=at(target[2]);
      if(j===undefined||j===i)return fail('Choose two different drawing or indicator steps.');
      const other=items[j];
      if(verb==='swap')[items[i],items[j]]=[items[j],items[i]];
      else{
        const [item]=items.splice(i,1);
        items.splice(items.indexOf(other)+Number(target[1]==='after'),0,item);
      }
      return {spec,said:[verb==='swap'?'swapped '+old+' and '+title(other):'moved '+old+' '+target[1]+' '+title(other)]};
    }
    const interval=/^(?:to|on|from|using) (?:the )?(.+?)(?: timeframe)?$/.exec(rest||'');
    if(interval&&['change','make','set'].includes(verb)){
      const tokens=lex(normal(interval[1])),reset=/^(?:current chart|chart|chart interval|chart's)$/.test(interval[1]);
      if(reset||tokens.length===1&&tokens[0].t==='frame'){
        const item=items[i];
        if(!['zone','sr','trend','fib'].includes(item.kind))return fail('Only zones, support, resistance, trend lines and Fibonacci can use a separate timeframe.');
        if(reset)delete item.frame;
        else item.frame=tokens[0].id;
        const name=title(item);
        if(name===old)return fail('That step already uses this timeframe.');
        if(!single&&items.some((x,j)=>j!==i&&title(x)===name))return fail(name+' is already in the plan.');
        return {spec,focus:i,said:[old+' → '+name+(reset?' on the chart timeframe':'')]};
      }
    }
    const request=/^(?:(?:to|with|into) )?(?:a |an |the )?((?:ema|sma|wma|hma|rsi) \d{1,4}|vwap|(?:nearest |fresh |strongest )?(?:supply|demand)(?: zone)?|support|resistance|trend ?line|fib(?:onacci)?(?: retracement)?)$/.exec(rest||'');
    if(!request||!['replace','change','make','set'].includes(verb))return fail('Give one change, for example “replace step '+num+' with EMA 20”.');
    const parsed=parse('add '+request[1],{min:1});
    if(!parsed||parsed.asks.length||parsed.spec.items.length!==1)return fail(parsed?.asks[0]?.text||'Name one supported drawing or indicator.');
    const item=parsed.spec.items[0];
    if(items[i].frame&&['zone','sr','trend','fib'].includes(item.kind))item.frame=items[i].frame;
    if(title(item)===old||!single&&items.some(x=>title(x)===title(item)))return fail(title(item)+' is already in the plan.');
    items[i]=item;
    return {spec,focus:i,said:['replaced '+old+' with '+title(item)]};
  }
  // Keep version navigation separate from undoing changes already on the chart.
  // A retained version never references another version or an old redo branch.
  const versionOf=d=>({spec:d.spec,base:d.base,notes:d.notes,work:d.work,at:d.at,savedChoice:d.savedChoice,explain:d.explain,excluded:d.excluded});
  const versionLabel=d=>'Panel '+d.work.panel+' · '+where(d.work.want)+' · '+
    d.work.parts.map(p=>title(p.it)+(p.blocked?' (blocked)':'')).join(', ');
  function stepMapQuestion(q){
    const text=q.trim().toLowerCase().replace(/\s+/g,' ').replace(/[.!?]+$/,'')
      .replace(/^(?:(?:saturn|please|can you|could you)[, ]+)+/,'')
      .replace(/\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen)\b/g,n=>stepWords.indexOf(n));
    const range=/ (?:between versions? (\d{1,2}) and (?:version )?(\d{1,2})|since (?:version (\d{1,2})|the first preview|the original plan))$/.exec(text);
    const base=range?text.slice(0,range.index):text;
    const scope=range?{from:Number(range[1]||range[3]||1)-1,to:range[2]?+range[2]-1:undefined}:{};
    const rows=/^(?:which (?:plan )?steps (?:were |have been )?(moved|reordered|added|dropped|removed|renumbered|blocked|unblocked|unchanged)|(?:list|show)(?: me)? (?:the )?(moved|reordered|added|dropped|removed|renumbered|unblocked|unchanged) steps|(?:show|explain|compare|map)(?: me)? (?:the )?(?:plan )?(?:step changes|step numbers|step order|step map))$/.exec(base);
    if(rows){
      const filter=rows[1]||rows[2]||'all';
      if(filter==='blocked'&&!range)return null;
      return {...scope,filter:filter==='reordered'?'moved':filter==='dropped'?'removed':filter};
    }
    const single=/^(?:where did (?:the )?(original |previous )?step (\d{1,2}) go|what happened to (?:the )?(original |previous )?step (\d{1,2})|where was (?:the )?(?:current )?step (\d{1,2}) before)$/.exec(base);
    if(single)return {...scope,filter:'all',step:Number(single[2]||single[4]||single[5]),reverse:!!single[5],
      from:scope.from??((single[1]||single[3])==='original '?0:undefined)};
    return null;
  }
  // Match requested settings, never changing candle values or the old slot.
  // A different display number alone is not proof that a step was reordered.
  function stepMapReply(versions,at,request){
    const from=request.from??at-1,to=request.to??at;
    if(!versions[from]||!versions[to]||from===to)return say(false,versions.length<2?
      'There is only one preview so far.':'Choose two different versions from 1 to '+versions.length+'.');
    const a=versions[from].work,b=versions[to].work;
    if(a.panel!==b.panel||a.want.market!==b.want.market||a.want.frame!==b.want.frame||a.replay!==b.replay)
      return say(false,'These previews have different chart targets. I cannot track a step across them reliably.');
    const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?
      Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
    const index=w=>{
      let n=Number(!!w.switchPanel)+Number(!w.same);
      return w.parts.map(({it,blocked},i)=>({i,key:JSON.stringify(canonical(it)),blocked,
        number:blocked?null:++n,label:it.kind==='price'&&it.price?.kind==='note'?'price note':it.kind==='mtf'?'timeframe reading':title(it)}));
    };
    const left=index(a),right=index(b),rows=[];
    const focus=request.step===undefined?null:(request.reverse?right:left).find(p=>p.number===request.step);
    if(request.step!==undefined&&!focus)return say(false,'Choose a numbered drawing or indicator in preview '+(1+(request.reverse?to:from))+'.');
    const ids=new Set([...left,...right].map(p=>p.key));
    for(const id of ids){
      const old=left.filter(p=>p.key===id),next=right.filter(p=>p.key===id);
      rows.push({id,old:old[0],next:next[0],ambiguous:old.length>1||next.length>1});
    }
    const pos=p=>!p?'absent':p.blocked?'blocked':'step '+p.number;
    const lines=['Preview '+(from+1)+' to '+(to+1)+' · '+where(b.want)+'.'];
    let uncertain=0;
    for(const row of rows){
      const {id,old,next,ambiguous}=row;
      if(focus&&focus.key!==id)continue;
      if(ambiguous){uncertain++;continue;}
      const reordered=old&&next&&rows.some(r=>!r.ambiguous&&r.old&&r.next&&(old.i-r.old.i)*(next.i-r.next.i)<0);
      const state=!next?'removed':!old?'added':!old.blocked&&next.blocked?'blocked':old.blocked&&!next.blocked?'unblocked':
        reordered?'moved':old.number!==next.number?'renumbered':old.blocked!==next.blocked?'blocker changed':'unchanged';
      if(request.filter!=='all'&&request.filter!==state)continue;
      lines.push((old||next).label+' · '+state+' · '+pos(old)+' → '+pos(next)+(next?.blocked?' ('+next.blocked+')':'')+'.');
    }
    if(lines.length===1&&!uncertain)lines.push('No '+request.filter+' steps in this comparison.');
    if(uncertain)lines.push('Repeated settings prevent a unique match for '+uncertain+' item group'+(uncertain===1?'':'s')+'.');
    lines.push('Saved requests only. Renumbered steps kept their relative order. No chart actions ran.');
    return say(true,lines.join('\n'));
  }
  function historyRequest(q){
    const text=q.replace(/^(?:(?:saturn|please|can you|could you)[, ]+)+/,'').replace(/[.!?]+$/,'')
      .replace(/\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen)\b/g,n=>stepWords.indexOf(n))
      .replace(/\b(?:version|preview) (?:number |# *)?/g,'version ').replace(/\bstep (?:number |# *)?/g,'step ');
    const one=/^(?:compare|what changed (?:in|for)) step (\d{1,2}) (?:between|in|across) (?:versions?|previews) (\d{1,2}) (?:and|with|to|vs\.?|versus) (?:version )?(\d{1,2})$/.exec(text);
    if(one)return {compare:true,step:+one[1],from:+one[2]-1,to:+one[3]-1};
    const pair=/^(?:compare|what changed between|what's different between) (?:versions?|previews) (\d{1,2}) (?:and|with|to|vs\.?|versus) (?:version )?(\d{1,2})$/.exec(text);
    if(pair)return {compare:true,from:+pair[1]-1,to:+pair[2]-1};
    const since=/^(?:what(?:'s| has)? changed since|compare (?:this|the current (?:plan|version|preview)) (?:with|to)) version (\d{1,2})$/.exec(text);
    if(since)return {compare:true,from:+since[1]-1};
    const part=/^(?:(show|read|explain|copy|add|bring back|restore)(?: me)?(?: only)?|replace (?:the )?(?:current )?step (\d{1,2}) with) (?:the )?step (\d{1,2}) (?:from|in|of) version (\d{1,2})$/.exec(text);
    if(part){
      const read=['show','read','explain'].includes(part[1]);
      if(!read&&q.includes('?'))return {error:'State the change directly to revise the preview.'};
      return {read,from:+part[4]-1,step:+part[3],destination:part[2]?+part[2]:part[1]==='restore'?+part[3]:null};
    }
    if(/\bstep \d+\b.*\bversion \d+/.test(text)&&/^(?:restore|copy|add|bring back|replace|read|explain|show)\b/.test(text))
      return {error:'Name one step and one version without extra actions. The preview is unchanged.'};
    return null;
  }
  function historyStep(w,n){
    const offset=Number(!!w.switchPanel)+Number(!w.same);
    return w.parts.map((p,i)=>p.blocked?null:i).filter(i=>i!==null)[n-offset-1];
  }
  // Compare immutable readings only. The saved formatter may belong to a
  // different live chart, so do not call it or fetch candles here.
  function snapshotChanges(a,b,step){
    const changes=[],focus=step!==undefined;
    const source=focus?a.parts[historyStep(a,step)]:null;
    if(focus&&!source)return {error:'Choose a numbered drawing or indicator in the first preview.'};
    const same=a.panel===b.panel&&a.want.market===b.want.market&&a.want.frame===b.want.frame&&a.replay===b.replay;
    if(!same)return {changes:['Different panels, markets, timeframes or replay modes. I kept the price readings separate.']};
    const value=n=>String(n);
    const time=t=>Math.abs(t)<=8.64e12?new Date(t*1000).toISOString().slice(0,19).replace('T',' '):'unknown';
    if(!focus){
      if(a.source?.closed!==b.source?.closed&&[a.source?.closed,b.source?.closed].every(Number.isFinite))
        changes.push('Last completed candle (UTC) — '+time(a.source.closed)+' → '+time(b.source.closed));
      if(a.last!==b.last&&[a.last,b.last].every(Number.isFinite))changes.push('Last close — '+value(a.last)+' → '+value(b.last));
    }
    const key=p=>JSON.stringify([p.it.kind,title(p.it),p.it.frame||a.want.frame]);
    const group=p=>{
      const levels=new Map();
      for(const x of p.levels||[]){
        if(!levels.has(x.name))levels.set(x.name,[]);
        const v=Number.isFinite(x.low)&&Number.isFinite(x.high)?[x.low,x.high]:[x.price];
        if(v.every(Number.isFinite))levels.get(x.name).push(v);
      }
      return levels;
    };
    const show=rows=>rows?.length?rows.map(v=>v.map(value).join(' to ')).join(', '):'absent';
    const seen=new Set();
    for(const p of focus?[source]:a.parts){
      const id=key(p),name=title(p.it);
      if(seen.has(id))continue;
      seen.add(id);
      const matches=b.parts.filter(x=>key(x)===id);
      if(!matches.length){
        if(focus)changes.push(name+' is absent from the second preview. I did not substitute the item at its old position.');
        continue;
      }
      if(matches.length!==1||a.parts.filter(x=>key(x)===id).length!==1){
        changes.push(name+' appears more than once. Its individual values cannot be matched reliably.');continue;
      }
      const next=matches[0];
      if(p.blocked||next.blocked){
        if(p.blocked!==next.blocked)changes.push(name+' — '+(p.blocked||'ready')+' → '+(next.blocked||'ready'));
        continue;
      }
      const left=group(p),right=group(next),details=[];
      for(const label of new Set([...left.keys(),...right.keys()])){
        const before=show(left.get(label)),after=show(right.get(label));
        if(before!==after)details.push((label===name?'':label+' ')+before+' → '+after);
      }
      if(p.marks&&next.marks){
        const marks=part=>new Set(part.marks.map(x=>JSON.stringify([x.time,x.dir,x.price])));
        const old=marks(p),now=marks(next),added=[...now].filter(k=>!old.has(k)).length,missing=old.size+added-now.size;
        if(added||missing)details.push('recorded signals — '+added+' only in the second sample, '+missing+' only in the first');
      }
      if(!details.length&&JSON.stringify(p.lines)!==JSON.stringify(next.lines)){
        const i=p.lines.findIndex((line,j)=>line!==next.lines[j]),j=i<0?p.lines.length:i;
        details.push((p.lines[j]||'absent')+' → '+(next.lines[j]||'absent'));
      }
      if(!details.length&&print({parts:[p]})!==print({parts:[next]}))details.push('drawing coordinates or indicator settings changed');
      if(details.length)changes.push(name+' — '+details.join(' · '));
      else if(focus)changes.push(name+' — no change in the recorded evidence.');
    }
    return {changes};
  }
  // Compare the requested settings along the current undo branch. A new
  // candle, a blocked calculation or a different quote is not a user edit.
  function revisionPatterns(branch){
    const groups={ma:'Moving averages',ind:'Indicators',signal:'Crossover rules',sr:'Support and resistance',
      zone:'Supply and demand',trend:'Trend lines',fib:'Fibonacci levels',range:'Ranges',session:'Sessions',
      day:'Daily levels',week:'Weekly levels',mtf:'Timeframe readings',confluence:'Overlaps'};
    const fields=({spec})=>{
      const data=new Map([['Market',[spec.market?.toUpperCase()||'active market']],
        ['Timeframe',[spec.frame||'active interval']],['Panel',[spec.panel?'panel '+spec.panel:'active panel']]]);
      const order=[];
      for(const it of spec.items){
        // Never echo free-form notes, custom code or a user-supplied label.
        if(!Object.hasOwn(groups,it.kind))continue;
        const group=groups[it.kind];
        let label=it.kind==='mtf'?'reading on '+(it.frame||'chart interval'):title(it);
        if(it.kind==='zone')label+=' over '+(it.look||spec.look||500)+' candles';
        if(it.kind==='day'||it.kind==='week')label+=spec.dayOf==='ny'?' (New York close)':' (UTC)';
        if(!data.has(group))data.set(group,[]);
        data.get(group).push(label);
        order.push(label);
      }
      for(const arr of data.values())arr.sort();
      return {data,order};
    };
    const changes=new Map();
    let before=fields(branch[0]);
    for(let i=1;i<branch.length;i++){
      const after=fields(branch[i]);
      const record=(name,a,b)=>{
        if(!changes.has(name))changes.set(name,[]);
        changes.get(name).push({from:i,to:i+1,a,b});
      };
      let different=false;
      for(const name of new Set([...before.data.keys(),...after.data.keys()])){
        const a=before.data.get(name)||[],b=after.data.get(name)||[];
        if(JSON.stringify(a)===JSON.stringify(b))continue;
        different=true;
        record(name,a,b);
      }
      if(!different&&JSON.stringify(before.order)!==JSON.stringify(after.order))
        record('Step order',before.order,after.order);
      before=after;
    }
    return [...changes].filter(([,edits])=>edits.length>=2)
      .sort(([,a],[,b])=>b.length-a.length||b.at(-1).to-a.at(-1).to);
  }
  function revisionAdvice(branch,detail,patterns=revisionPatterns(branch)){
    const current=branch.at(-1).work,blocked=current.parts.filter(p=>p.blocked);
    const lines=['On '+where(current.want)+' · '+branch.length+' preview version'+(branch.length===1?'':'s')+' through the current one.'];
    if(!patterns.length)lines.push('No setting group changed twice. I need at least two edits to the same group to call it a pattern.');
    const short=arr=>arr.slice(0,3).join(', ')+(arr.length>3?' and '+(arr.length-3)+' more':'')||'none';
    for(const [name,edits] of patterns.slice(0,3)){
      const last=edits.at(-1),returned=JSON.stringify(edits[0].a)===JSON.stringify(last.b);
      lines.push(name+' changed '+edits.length+' times.'+(returned?' Back to the starting settings.':''));
      for(const e of edits.slice(detail?-4:-1)){
        const a=e.a.slice(),b=e.b.slice();
        // Show only the changed entries, preserving repeated identical items.
        if(name!=='Step order')for(let j=a.length-1;j>=0;j--){
          const k=b.indexOf(a[j]);
          if(k!==-1){a.splice(j,1);b.splice(k,1);}
        }
        lines.push('Versions '+e.from+' → '+e.to+' · '+short(a)+' → '+short(b));
      }
    }
    if(patterns.length>3)lines.push('Showing the three most frequently changed groups.');
    if(blocked.length)lines.push('Review '+blocked.length+' blocked '+(blocked.length===1?'step':'steps')+' first. Ask “which steps are blocked?”');
    else if(patterns.length){
      const pair=patterns[0][1].at(-1);
      lines.push('Check the latest change to '+patterns[0][0].toLowerCase()+' first. Say “compare versions '+pair.from+' and '+pair.to+'”.');
    }else lines.push('Say “show planned actions” to check the order before you decide.');
    lines.push('Preview history only. Nothing changed.');
    return say(true,lines.join('\n'));
  }
  function reviewChartMatches(env,d){
    const original=d.work,st=env.chartState?.(),cx=st&&env.drawingChart?.({...st,activeChart:original.panel});
    return !!cx&&st.ready!==false&&st.activeChart===original.fromPanel&&cx.market()===original.now0.market&&
      cx.interval()===original.now0.frame&&!!cx.replay?.()===original.replay&&(!d.savedChoice||sameSavedChoice(env,d.savedChoice));
  }
  // Park a cursor, never a copy of the user's preview. Replacing or dropping
  // the draft makes the cursor unreachable. A topic change can leave it intact.
  const parkedReviews=new WeakMap(),unresolvedSteps=new WeakSet();
  const correctionHold='Give the corrected steps or say “keep current steps” before approving.';
  // Collect corrections against one unchanged preview. Undefined means open,
  // null means keep the original. Rebuild the full change only when complete.
  function completeSteps(q,s,now){
    const p=s?.pendingSteps;
    if(!p||!s.near||p.draft!==s.draft||p.work!==s.draft?.work||now<p.at||now-p.at>=120000||q.length>180)return null;
    if(/^(?:what (?:do you have|have you got)(?: so far)?|which step (?:is missing|do you need)|repeat (?:the )?question)[?.!]*$/.test(q))
      return {pending:p,error:p.question,referenceAt:p.at,explain:p.explain};
    const retry=error=>({pending:p,error,referenceAt:p.at,explain:p.explain});
    const clean=q.replace(/^(?:(?:actually|sorry|please|use|make it|i meant|and)[, ]+)+/,'').replace(/[.!]+$/,'').replace(/ (?:please|instead)$/,'')
      .replace(/\b(?:the )?([a-z]+) step\b/g,(m,n)=>stepOrdinals.includes(n)?'step '+stepOrdinals.indexOf(n):m);
    const {numbers}=p,open=p.answers.indexOf(undefined);
    let answers=p.answers.slice(),back=p.back||[],forward=p.forward||[];
    const rewind=/^(undo|redo) (?:my |the )?(?:last )?(?:step |pending )?answer$/.exec(clean);
    const number=n=>stepWords.includes(n)?stepWords.indexOf(n):Number(n);
    // Resolve corrections against the original displayed numbers. The order
    // in which replacements were dictated need not match the preview order.
    if(/^(?:which|what) steps (?:still need answers|are (?:still )?(?:missing|open|unanswered|left))\??$/.test(clean))
      return retry('Still waiting for '+numbers.flatMap((n,i)=>answers[i]===undefined?['step '+n]:[]).join(', ')+'.');
    const swap=/^(?:swap|switch) (?:my |the )?(?:pending )?answers (?:for |to )?steps? ([a-z]+|\d{1,2}) (?:and|with) (?:step )?([a-z]+|\d{1,2})$/.exec(clean);
    const move=/^move (?:my |the )?(?:pending )?answer (?:for |from |to )?step ([a-z]+|\d{1,2}) to step ([a-z]+|\d{1,2})$/.exec(clean);
    const meant=/^step ([a-z]+|\d{1,2}),? (?:not|instead of) (?:step )?([a-z]+|\d{1,2})$/.exec(clean);
    const transfer=swap||move||meant;
    const keep=/^(?:keep|leave) (?:the )?(?:(?:step )([a-z]+|\d{1,2})|(this one|that one|it|the rest|rest|remaining steps))(?: as (?:is|it is|they are)| unchanged)?$/.exec(clean);
    const clear=/^(?:clear|forget|reopen) (?:the |my )?(?:answer (?:for|to) )?step ([a-z]+|\d{1,2})$/.exec(clean);
    const named=/^(?:(?:change|correct|replace|set|make|for) )?step ([a-z]+|\d{1,2})[, ]+(?:use |to |is |with )?(.+)$/.exec(clean);
    const ref=keep?.[1]||clear?.[1]||named?.[1];
    const pos=ref?numbers.indexOf(number(ref)):open;
    if(!transfer&&!rewind&&!keep&&!clear&&!named&&!/^(?:(?:ema|sma|wma|hma|rsi) |\d|vwap\b|(?:nearest |fresh |strongest )?(?:supply|demand)\b|support\b|resistance\b|trend ?line\b|fib(?:onacci)?\b)/.test(clean))return null;
    if(pos<0)return retry('This edit covers steps '+numbers.join(', ')+'. Name one of those or restate the full edit.');
    if(transfer){
      const a=numbers.indexOf(number(transfer[meant?2:1])),b=numbers.indexOf(number(transfer[meant?1:2]));
      if(a<0||b<0)return retry('This edit covers steps '+numbers.join(', ')+'. Choose two of those steps.');
      if(a===b)return retry('Choose two different steps.');
      if(answers[a]===undefined||swap&&answers[b]===undefined)
        return retry('There is no answer yet for step '+numbers[answers[a]===undefined?a:b]+'.');
      if(!swap&&answers[b]!==undefined)return retry('Step '+numbers[b]+' already has an answer. Say “swap answers for steps '+numbers[a]+' and '+numbers[b]+'” to exchange them.');
      if(answers[a]===answers[b])return retry('Those answers are already the same.');
      [answers[a],answers[b]]=[answers[b],answers[a]];
      for(const i of [a,b]){
        if(answers[i]==null)continue;
        const check=numberedChange('change step '+numbers[i]+' to '+answers[i],s.draft,true);
        if(!check?.spec)return retry((check?.error||'Check step '+numbers[i]+'.')+' I kept your previous answers.');
      }
    }else if(rewind){
      const undo=rewind[1]==='undo',source=undo?back:forward;
      if(!source.length)return retry('No pending answer to '+rewind[1]+'.');
      answers=source.at(-1);
      if(undo){back=back.slice(0,-1);forward=forward.concat([p.answers]);}
      else{forward=forward.slice(0,-1);back=back.concat([p.answers]);}
    }else if(keep&&/rest|remaining/.test(keep[2]||'')){
      answers.forEach((v,i)=>{if(v===undefined)answers[i]=null;});
    }else if(keep||clear){
      answers[pos]=clear?undefined:null;
    }else{
      const next=(named?named[2]:clean).split(/ *, *(?:and )?| and /);
      if(!next.every(v=>/^(?:(?:ema|sma|wma|hma|rsi) \d{1,4}|\d{1,4}|vwap|(?:nearest |fresh |strongest )?(?:supply|demand)(?: zone)?|support|resistance|trend ?line|fib(?:onacci)?(?: retracement)?)$/.test(v)))
        return named?retry('Give one drawing or indicator for step '+numbers[pos]+'.'):null;
      if(named&&next.length!==1)return retry('Give one replacement for the named step.');
      for(const input of next){
        const i=named?pos:answers.indexOf(undefined);
        if(i<0)return retry('Too many replacements. Give just the value for step '+numbers[open]+'.');
        let value=input;
        if(/^\d+$/.test(input)){
          const family=/^(ema|sma|hma|wma) \d+$/.exec(answers[i]||answers[i-1]||'')?.[1];
          if(!family)return retry('Which indicator should use that period for step '+numbers[i]+'? Include its name and period.');
          value=family+' '+input;
        }
        const part=numberedChange('change step '+numbers[i]+' to '+value,s.draft,true);
        if(!part?.spec)return retry((part?.error||'Check the replacement.')+' Try again for step '+numbers[i]+'.');
        answers[i]=value;
      }
    }
    const missing=answers.indexOf(undefined);
    if(missing!==-1){
      const held=answers.flatMap((v,i)=>v===undefined?[]:[v===null?'keep step '+numbers[i]:'step '+numbers[i]+' to '+v]);
      const question=(held.length?'I have '+held.join(', ')+'. ':'')+(answers.some((v,i)=>p.answers[i]!==undefined&&v!==p.answers[i])?'I still need step '+numbers[missing]+'. ':'')+'What should replace step '+numbers[missing]+'? The preview is unchanged.';
      if(!rewind&&answers.some((v,i)=>v!==p.answers[i])){
        back=back.concat([p.answers]).slice(-16);
        forward=[];
      }
      return {pending:{numbers,answers,question,back,forward},error:question,referenceAt:p.at,explain:p.explain};
    }
    const edits=answers.flatMap((v,i)=>v===null?[]:['change step '+numbers[i]+' to '+v]);
    if(!edits.length)return retry('All selected steps would stay as they are.');
    const change=numberedChange(edits.join(' and '),s.draft);
    if(!change?.spec)return retry((change?.error||'Check the replacement.')+' Correct a named step or try again for step '+numbers[open]+'.');
    return {...change,referenceAt:p.at,explain:p.explain};
  }
  function pausedReview(env){
    const s=STATE.get(env),d=s?.draft,pos=d&&parkedReviews.get(d);
    if(!pos||s.busy||s.asking||s.paused||!d.work||pos.work!==d.work)return null;
    const t=env.now(),age=t-pos.at,previewAge=t-d.at;
    if(!(age>=0&&age<120000&&previewAge>=0&&previewAge<HOUR*1.5)||
       !pos.chart||pos.chart!==reviewPosition(env,d))return null;
    return {token:pos.token,remainingMs:Math.min(120000-age,HOUR*1.5-previewAge)};
  }
  // Only the opaque menu entry can request a position. Never include a
  // setting name, instrument, free-form note or price in these summaries.
  function pausedPlanProgress(env,token){
    const s=STATE.get(env),d=s?.draft,pos=parkedReviews.get(d);
    if(!token||pos?.token!==token||pausedReview(env)?.token!==token)return null;
    const branch=[...s.past,versionOf(d)],patterns=revisionPatterns(branch);
    const count=d.work.parts.length,blocked=d.work.parts.filter(p=>p.blocked).length;
    const lines=['Preview '+branch.length+' of '+(branch.length+(d.future?.length||0))+'.',
      (count-blocked)+' of '+count+' parts ready, '+blocked+' blocked.'];
    const edits=patterns[pos.group]?.[1],change=edits?.[pos.edit];
    if(change){
      lines.push('Group '+(pos.group+1)+' of '+patterns.length+', change '+(pos.edit+1)+' of '+edits.length+'.');
      if(pos.side)lines.push('Viewing version '+(['earlier','older'].includes(pos.side)?change.from:change.to)+'.');
      else lines.push('Comparing versions '+change.from+' and '+change.to+'.');
    }else lines.push(patterns.length+' group'+(patterns.length===1?'':'s')+' with repeated edits.');
    return lines.join(' ');
  }
  function reviewPosition(env,d){
    try{
      if(!reviewChartMatches(env,d))return null;
      const key=savedChart(env);
      if(!key||!d.work.replay||d.work.panel===d.work.fromPanel)return key;
      const cx=env.drawingChart({...env.chartState(),activeChart:d.work.panel});
      const at=cx?.bars?.()?.at(-1)?.time;
      return Number.isFinite(at)?key+'|'+at:null;
    }catch{return null;}
  }
  function reviewCommand(q){
    const m=/^(?:please )?(pause|resume|continue|discard|forget|cancel|end) (?:the |my |this )?(?:paused )?(?:chart )?(?:plan|preview) (?:edit |revision )?(?:review|comparison)[.!]*$/.exec(q);
    if(m)return m[1]==='pause'?'pause':/^(?:resume|continue)$/.test(m[1])?'resume':'discard';
    if(/^(?:is (?:my |the )?plan review paused|how long (?:is left|do i have) (?:on|for) (?:the |my )?(?:paused )?plan review)[?.!]*$/.test(q))return 'status';
    return null;
  }
  function reviewPause(q,env,s,focus){
    const d=s.draft,command=reviewCommand(q),ticket=s.planTicket;
    const cursor=d&&parkedReviews.get(d);
    if(!command){
      if(cursor&&YES.test(q)&&!/^(?:apply|approve) (?:the )?plan[.!]*$/.test(q))
        return ()=>say(false,'The plan review is paused. Say “resume plan review” or explicitly approve the plan. Nothing ran.');
      return null;
    }
    return async()=>{
      if(s.planTicket!==ticket||s.draft!==d||d&&parkedReviews.get(d)!==cursor)
        return say(false,'The plan review changed. Nothing was resumed.');
      if(command==='discard'){
        if(d)parkedReviews.delete(d);
        if(cursor||focus)s.near=false;
        return say(!!(cursor||focus),(cursor||focus?'Closed the plan review.':'No plan review is open.')+' The plan itself is unchanged.');
      }
      const pos=cursor||(command==='pause'&&focus?.draft===d&&focus);
      if(!pos||!d?.work){
        if(focus)s.revisionFocus=focus;
        return say(false,focus?'The review is already open. Say “pause plan review” to hold your place.':'No paused review for this plan. Ask “what do I keep changing?” on a current preview.');
      }
      const age=env.now()-pos.at;
      if(age<0||age>=120000||env.now()<d.at||env.now()-d.at>=HOUR*1.5||s.asking||s.paused||pos.work!==d.work||!pos.chart||pos.chart!==reviewPosition(env,d)){
        parkedReviews.delete(d);
        s.near=false;
        return say(false,'The review expired or the chart changed. Ask for a fresh plan review.');
      }
      if(command==='pause'||command==='status'){
        if(!cursor)parkedReviews.set(d,{token:Object.freeze({}),at:pos.at,chart:pos.chart,work:d.work,group:pos.group,edit:pos.edit,side:pos.side});
        const seconds=Math.ceil((120000-age)/1000);
        return say(true,'Plan review paused. '+seconds+(seconds===1?' second':' seconds')+' left. Say “resume plan review” to return or “discard plan review” to clear it. Nothing applied.');
      }
      parkedReviews.delete(d);
      const restored={...pos,draft:d,work:d.work,hint:false,resumed:true};
      s.near=true;
      const lead='\nAsk “what changed since then?” to check the current preview against the latest available closed candles.';
      if(pos.edit==null){
        s.revisionFocus={...restored,group:0};
        const summary=revisionAdvice([...s.past,versionOf(d)],true);
        return {...summary,text:summary.text+lead};
      }
      const result=await reviewFollowup(pos.side?'show the '+pos.side+' version':'compare those two',env,s,restored)();
      return result.ok?{...result,text:result.text+lead}:result;
    };
  }
  // Keep the original prices fixed. A newly calculated zone can move or
  // disappear after a break, which would otherwise hide the interaction.
  function originalTouches(prior,bars,sec){
    const start=bars.findIndex(b=>b.time===prior.source.closed);
    if(start<0)return {error:'The original candle is outside the available history.'};
    if(bars[start].close!==prior.last)return {error:'The original close was revised. Refresh the preview before comparing touches.'};
    const later=bars.slice(start+1);
    if(!later.length)return {error:'No later completed candle was available.'};
    if(later.some(b=>b.low>Math.min(b.open,b.close)||b.high<Math.max(b.open,b.close)||Math.abs(b.time)>8.64e12))
      return {error:'An inconsistent candle prevents a reliable touch check.'};
    const gaps=later.filter((b,i)=>b.time-bars[start+i].time!==sec).length;
    const rows=[];
    let n=Number(!!prior.switchPanel)+Number(!prior.same);
    for(const part of prior.parts){
      if(part.blocked)continue;
      n++;
      if(!['day','week','session','zone','sr','fib','range','price'].includes(part.it.kind))continue;
      for(const level of part.levels||[]){
        const low=level.low??level.price,high=level.high??level.price;
        if(![low,high].every(Number.isFinite)||low>high)continue;
        let touches=0,first,above,below,inside,last,lastClose,run=0,longest=0,runStart,longestStart;
        let returns=0,firstReturn,firstClose,nextClose,seen=false,separated=false;
        for(const b of later){
          if(first!==undefined&&b.time===first+sec)nextClose=b.close;
          if(last!==undefined&&b.time-last!==sec)run=0;
          if(b.low>high||b.high<low){
            run=0;
            if(seen)separated=true;
            continue;
          }
          if(separated){returns++;firstReturn??=b.time;}
          separated=false;seen=true;
          if(!run)runStart=b.time;
          if(++run>longest){longest=run;longestStart=runStart;}
          last=b.time;lastClose=b.close;
          touches++;first??=b.time;firstClose??=b.close;
          if(b.close>high)above??=b.time;
          else if(b.close<low)below??=b.time;
          else inside??=b.time;
        }
        rows.push({n,name:level.name,low,high,touches,first,firstClose,nextClose,last,lastClose,above,below,inside,returns,firstReturn,longest,longestStart});
      }
    }
    return {rows,gaps,count:later.length,close:later.at(-1).close,end:later.at(-1).time};
  }
  function selectTouches(path,mode,step,zones){
    const rows=path.rows.filter(r=>(step===undefined||r.n===step)&&(!zones||r.low!==r.high));
    return rows.filter(r=>mode==='all'||(mode==='untouched'?!r.touches:mode==='above'?r.above!=null:mode==='below'?r.below!=null:mode==='inside'?r.inside!=null:r.touches));
  }
  const touchTime=t=>new Date(t*1000).toISOString().slice(0,19).replace('T',' ');
  const touchName=r=>'Step '+r.n+' · '+r.name+' '+r.low+(r.high!==r.low?'–'+r.high:'');
  function touchTimeline(path,rows,order,page){
    const distance=r=>Math.max(0,r.low-path.close,path.close-r.high);
    const key={first:r=>r.first,after:r=>r.first,last:r=>-r.last,most:r=>-r.touches,returns:r=>-r.returns,
      longest:r=>-r.longest,nearest:distance,chronology:r=>r.first}[order];
    const candidates=rows.filter(r=>order==='nearest'||(order==='returns'?r.returns:r.touches)).sort((a,b)=>key(a)-key(b));
    if(!candidates.length)return [order==='returns'?'No return after a separate candle away from the level was observed.':'No matching levels to compare.'];
    const selected=order==='chronology'?candidates:candidates.filter(r=>key(r)===key(candidates[0]));
    const label={first:'First touch',after:'First touch and the next candle',last:'Latest touch',most:'Most touching candles',returns:'Most returns after a full candle away',
      longest:'Longest consecutive run of touching candles',nearest:'Closest to the last checked close of '+path.close,chronology:'In order of first touch'}[order];
    const lines=[label+'. Times are candle opens in UTC.'];
    if(pathIndex(page)>=selected.length)return ['No further results in this check.'];
    if(path.gaps)lines.push('History has gaps. These results cover observed candles only.');
    if(selected.some((r,i)=>i&&key(r)===key(selected[i-1])))
      lines.push(['chronology','first','after','last'].includes(order)?'Same-candle touches cannot be ordered within that candle.':'Equal results are tied.');
    for(const r of selected.slice(pathIndex(page),pathIndex(page+1))){
      if(order==='after'){
        const position=v=>v>r.high?'above':v<r.low?'below':r.low===r.high?'on the level':'inside';
        const next=r.nextClose!==undefined?'Next close '+r.nextClose+' ('+position(r.nextClose)+').':
          r.first===path.end?'The next closed candle is not available yet.':'The next candle is missing from this check.';
        lines.push(touchName(r)+' — '+touchTime(r.first)+', close '+r.firstClose+' ('+position(r.firstClose)+'). '+next);
        continue;
      }
      const details=order==='nearest'?Number(distance(r).toPrecision(10))+' away, '+(path.close<r.low?'above the close':path.close>r.high?'below the close':'at the close'):
        order==='returns'?r.returns+' return'+(r.returns===1?'':'s')+', first at '+touchTime(r.firstReturn):
        order==='longest'?r.longest+' in a row from '+touchTime(r.longestStart):
        order==='last'?touchTime(r.last)+', candle closed at '+r.lastClose:
        order==='most'?r.touches+' touching candle'+(r.touches===1?'':'s')+', most recent at '+touchTime(r.last):
        touchTime(r.first)+', '+r.touches+' touching candle'+(r.touches===1?'':'s');
      lines.push(touchName(r)+' — '+details+'.');
    }
    if(selected.length>pathIndex(page+1))lines.push('Say “next levels” for more.');
    return lines;
  }
  const pathIndex=page=>page*8;
  function touchReport(path,mode,step,zones,order,page=0){
    if(!path||path.error)return [path?.error||'No touch check is available.'];
    const rows=selectTouches(path,'all',step,zones);
    if(!rows.length)return ['No fixed price levels were available for that check. Moving lines and indicators are excluded.'];
    const show=selectTouches(path,mode,step,zones);
    if(order)return touchTimeline(path,show,order,page);
    const time=touchTime;
    const lines=['Original fixed levels across '+path.count+' later closed candle'+(path.count===1?'':'s')+'. A touch means the candle range overlapped the level. Times are candle opens in UTC.'];
    if(path.gaps)lines.push('There are gaps between candles. Only the available ranges were checked.');
    if(!show.length)lines.push('No matching level in the available candles.');
    for(const r of show.slice(0,12)){
      const name=touchName(r);
      if(!r.touches){lines.push(name+' — no observed touch.');continue;}
      const info=[r.touches+' touching candle'+(r.touches===1?'':'s')+', first at '+time(r.first)];
      for(const k of ['above','below','inside'])if(r[k]!=null)
        info.push('first touching candle closing '+(k==='inside'&&r.low===r.high?'on the level':k)+' at '+time(r[k]));
      lines.push(name+' — '+info.join(', ')+'.');
    }
    if(show.length>12)lines.push('Showing 12 of '+show.length+'. Ask about a numbered step.');
    return lines;
  }
  function directCheck(q){
    const text=q.toLowerCase().trim().replace(/\s+/g,' ').replace(/[.!?]+$/,'').replace(/^(?:please |can you |could you )/,'');
    if(/^(?:what (?:has )?changed since (?:i asked|the (?:chart |plan )?preview)|recheck (?:the )?plan evidence)$/.test(text))return {fresh:true};
    const m=/^(?:which (?:of (?:my|the) )?(?:original |preview )?(?:levels|zones) (?:were touched|did price (?:touch|hit)|were hit)|(?:check|show) (?:the )?(?:level |zone )?touches)(?: (?:on|for) step (\d{1,2}))? since (?:the preview|i asked|then)$/.exec(text);
    return m?{fresh:true,touches:'all',zones:/\bzones?\b/.test(text),step:m[1]?Number(m[1]):undefined}:null;
  }
  function touchQuestion(text,view){
    const page=/^(next|previous|first) (?:page of )?(?:levels|touches)$/.exec(text);
    if(page&&view?.order)return {...view,fresh:false,page:page[1]==='first'?0:(view.page||0)+(page[1]==='next'?1:-1)};
    const timing=/^(?:which (?:one|level|zone|of (?:those|them)) (?:was (?:hit|touched)|did price (?:hit|touch))|when was the) (first|last|latest)(?: touch)?$/.exec(text);
    let order=timing?.[1];
    if(/^(?:what happened (?:right )?after (?:the )?first touch|how did (?:the )?next candle close after (?:the )?first touch)$/.test(text))order='after';
    if(order==='latest')order='last';
    if(/^(?:show (?:me )?(?:the )?(?:touch timeline|touches in order|order of touches)|in chronological order|what order were they (?:hit|touched) in)$/.test(text))order='chronology';
    if(/^(?:which (?:(?:one|level|zone) )?(?:was touched (?:the )?most|had (?:the )?most touches)|most touched levels)$/.test(text))order='most';
    if(/^(?:which (?:one|level|zone) (?:had (?:the )?most (?:returns|retests)|did price (?:return to|retest) (?:the )?most)|show (?:the )?most retested levels)$/.test(text))order='returns';
    if(/^(?:which (?:one|level|zone) had (?:the )?longest (?:run|streak)|show (?:the )?longest (?:touch )?(?:run|streak))$/.test(text))order='longest';
    const nearest=/^(?:which|what) (untouched |touched )?(?:one|level|zone) (?:is|was) (?:the )?(?:nearest|closest)(?: to (?:price|the (?:last )?close))?$/.exec(text);
    if(nearest)order='nearest';
    if(!order)return null;
    return {fresh:false,order,touches:nearest?.[1]?.trim()||view?.touches||'all',step:view?.step,zones:/\bzone\b/.test(text)||view?.zones};
  }
  function reviewCheck(text,focus){
    if(!focus.resumed&&!focus.direct)return null;
    if(focus.check?.path){
      const timeline=touchQuestion(text,focus.touchView);
      if(timeline)return timeline;
      if(focus.touchView&&/^(?:repeat (?:that|the check|the touch check)|show the touch check)$/.test(text))
        return {...focus.touchView,fresh:false};
      const filter=/^(?:show |which (?:ones |levels )?(?:were |closed )?|only )(?:the )?(untouched|touched|above|below|inside|all)(?: ones| levels)?$/.exec(text);
      if(filter)return {fresh:false,touches:filter[1],zones:focus.touchView?.zones,step:focus.touchView?.step};
      const step=/^(?:what about|show touches (?:on|for)) step (\d{1,2})$/.exec(text);
      if(step)return {fresh:false,touches:'all',step:Number(step[1])};
    }
    const step=/^(?:what (?:has )?changed (?:in|for|on)|recheck|check) step (\d{1,2}|[a-z]+)( since (?:then|the preview|i paused)| now)?$/.exec(text);
    if(step){
      const n=/^\d+$/.test(step[1])?Number(step[1]):stepWords.indexOf(step[1]);
      return {step:n,fresh:!!step[2]||!focus.check||!text.startsWith('what')};
    }
    if(/^(?:(?:what(?:'s| has)?|has anything) changed since (?:then|the preview|i paused|we paused|the last preview)|(?:recheck|check|refresh) (?:the )?(?:plan evidence|preview evidence|latest candles)|compare (?:it|this|the preview) (?:with|to) (?:now|the latest candles))$/.test(text))return {fresh:true};
    if(focus.check&&/^(?:repeat (?:that|the check|the latest check)|show (?:the )?(?:last|latest) (?:evidence )?check|which steps changed)$/.test(text))return {fresh:false};
    if(focus.check&&/^(?:how (?:fresh|old) is (?:that|this|the check)|was that (?:a new candle|live)|which candle did you use)$/.test(text))return {timing:true};
    return null;
  }
  async function compareReview(env,s,d,focus,request,valid,keep){
    const prior=focus.work,step=request.step;
    if(step!==undefined&&historyStep(prior,step)===undefined)
      return keep(say(false,'Choose a numbered drawing or indicator in the current preview. No candles were fetched.'));
    let check=focus.check;
    if(request.fresh){
      let newer,path;
      try{newer=await workOut(env,clone(d.spec),(bars,sec)=>{path=originalTouches(prior,bars,sec);});}catch{}
      if(!valid())return say(false,'The review changed or expired during the check. Ask for a fresh plan review.');
      const failed=reason=>keep(say(false,reason+' The original preview and its history are unchanged.'),{check:null});
      if(!newer||newer.error)return failed(newer?.error||'I couldn’t read the latest candles.');
      if(newer.panel!==prior.panel||newer.fromPanel!==prior.fromPanel||newer.replay!==prior.replay||
         newer.want.market!==prior.want.market||newer.want.frame!==prior.want.frame)
        return failed('The chart target changed. I kept the readings separate.');
      if(!Number.isFinite(newer.source.closed)||!Number.isFinite(prior.source.closed)||Math.abs(newer.source.closed)>8.64e12||newer.source.closed<prior.source.closed)
        return failed('The latest available candle is missing or older than the preview. I can’t compare these readings.');
      // Drop the live formatter. Further questions compare only these two
      // observations, even if the market moves before the next message.
      check={work:{...newer,fmt:null},at:env.now(),version:s.past.length+1,path};
    }
    if(!check||env.now()<check.at)return say(false,'Ask for a fresh check of the preview evidence.');
    const w=check.work,stamp=t=>new Date(t*1000).toISOString().slice(0,19).replace('T',' ')+' UTC';
    const timing='Last completed '+w.want.frame+' candle opened '+stamp(w.source.closed)+'. '+
      (w.source.closed>prior.source.closed?'A later candle was available.':
        w.last!==prior.last?'The same candle has a revised close.':'The same candle and close were available.');
    const header='Current preview '+check.version+' · '+where(w.want)+(w.replay?' · replay':'')+
      (request.fresh?' · new check':' · saved check, '+Math.floor((env.now()-check.at)/1000)+'s ago');
    const lines=[header,timing];
    if(request.touches){
      if(request.page<0)return keep(say(false,'You are on the first page of this check.'));
      const details=touchReport(check.path,request.touches,step,request.zones,request.order,request.page);
      if(request.page>0&&details.length===1)return keep(say(false,details[0]));
      lines.push(...details);
    }
    else if(!request.timing){
      const delta=snapshotChanges(prior,w,step);
      const blocked=w.parts.filter(p=>p.blocked);
      if(step!==undefined)lines.push('Step '+step+' in the current preview.');
      lines.push(...delta.changes);
      if(blocked.length&&step===undefined)lines.push('Unavailable in this check — '+blocked.map(p=>title(p.it)).join(', ')+'.');
      if(!delta.changes.length&&!blocked.length)lines.push('No recorded evidence changed.');
      if(check.path?.rows?.length&&step===undefined){
        const {rows,gaps}=check.path;
        lines.push(rows.filter(r=>r.touches).length+' of '+rows.length+' original fixed levels overlapped a later candle range.'+
          (gaps?' The history has gaps.':'')+' Ask “show touched levels” for details.');
      }
    }
    lines.push('Nothing drawn. The preview and its history are unchanged.');
    return keep(say(true,lines.join('\n')),{check,touchView:request.touches?request:request.timing?focus.touchView:null});
  }
  // All other short replies inspect the suggestion from saved versions.
  function reviewFollowup(q,env,s,focus){
    if(!focus)return null;
    const text=q.replace(/[.?!]+$/,'').replace(/^(?:please |can you |could you )/,'');
    const show=/^(?:show me|show (?:it|that|those|them)(?: to me)?|walk me through (?:it|that)|tell me more)$/.test(text);
    const why=/^(?:why|why (?:that|those|these)(?: one| two| versions| setting| group| first)?|how did you pick (?:that|those|them))$/.test(text);
    const compare=/^(?:compare (?:those|these|them|the two)(?: two| versions)?|what changed between (?:those|them)(?: two)?)$/.test(text);
    const side=/^(?:(?:show|read)(?: me)? )?(?:the )?(earlier|later|older|newer) (?:one|version|preview)$/.exec(text);
    const move=/^(?:show (?:me )?)?(?:the )?(previous|next|first|last|latest) (?:change|edit)(?: to that setting)?$/.exec(text);
    const group=/^(?:(?:show|explain|compare)(?: me)? )?(?:the )?(first|second|third|next|previous) (?:setting )?group$/.exec(text);
    const action=/^(?:apply|use|restore|approve|draw) (?:that|those|them|the (?:earlier|later|older|newer) one)$/.test(text)||
      !focus.hint&&YES.test(q)&&!/^(?:approve|apply) (?:the )?(?:plan|preview)[.!]*$/.test(q);
    const check=reviewCheck(text,focus);
    if(focus.direct&&!check&&!action)return null;
    if(!show&&!why&&!compare&&!side&&!move&&!group&&!action&&!check)return null;
    const ticket=s.planTicket,d=focus.draft;
    return async()=>{
      const valid=()=>s.planTicket===ticket&&s.near&&s.draft===d&&d.work===focus.work&&
        env.now()>=focus.at&&env.now()-focus.at<120000&&env.now()>=d.at&&env.now()-d.at<HOUR*1.5&&
        !!focus.chart&&reviewPosition(env,d)===focus.chart;
      if(!valid())return say(false,'That review expired or the chart changed. Ask for the current plan history.');
      if(action){
        s.revisionFocus=focus;
        return say(false,'Say “approve the plan” for the current preview, or name a version to restore first. Nothing was applied.');
      }
      const keep=(reply,patch={})=>{
        if(valid())s.revisionFocus={...focus,...patch};
        return reply;
      };
      if(check)return compareReview(env,s,d,focus,check,valid,keep);
      const branch=[...s.past,versionOf(d)],patterns=revisionPatterns(branch);
      const blocked=d.work.parts.filter(p=>p.blocked);
      if(show&&focus.hint)return keep(revisionAdvice(branch,true,patterns),{hint:false,group:0,edit:null});
      if(!focus.hint&&focus.edit==null&&!group&&!move&&(show||why)&&blocked.length){
        return keep(say(true,['These steps need attention before comparing settings.',
          ...blocked.map(p=>title(p.it)+' — '+p.blocked),'No data was refreshed.'].join('\n')));
      }
      if(!patterns.length){
        if(show)return keep(say(true,'Planned execution on '+where(d.work.want)+'.\n'+actionList(executionPlan(s,d,d.work))+'\nNothing changed.'));
        return keep(say(false,'There is no repeated edit to compare. Ask “list plan versions” to choose versions.'));
      }
      let index=focus.group;
      if(group){
        const word=group[1];
        index=word==='next'?index+1:word==='previous'?index-1:['first','second','third'].indexOf(word);
      }
      if(!patterns[index])return keep(say(false,'There are '+patterns.length+' repeated setting groups. I kept the current group.'));
      const [name,edits]=patterns[index];
      let pos=group?edits.length-1:focus.edit??edits.length-1;
      if(move)pos=move[1]==='previous'?pos-1:move[1]==='next'?pos+1:move[1]==='first'?0:edits.length-1;
      const pair=edits[pos];
      if(!pair)return keep(say(false,'No '+(move?.[1]||'matching')+' change for '+name.toLowerCase()+'. I kept the same comparison.'));
      const patch={hint:false,group:index,edit:pos,side:side?.[1]};
      if(why){
        const reason=focus.hint?'This setting just reached its second change.':
          'I ranked groups by how often you edited them, using the most recent change to break ties.';
        return keep(say(true,reason+' '+name+' changed '+edits.length+' times. Versions '+pair.from+' and '+pair.to+
          ' are immediately before and after change '+(pos+1)+'. This doesn’t establish a lasting preference.'),patch);
      }
      const earlier=side&&['earlier','older'].includes(side[1]);
      const query=side?'show version '+(earlier?pair.from:pair.to):'compare versions '+pair.from+' and '+pair.to;
      const result=await planHistory(query,env,s,d)();
      if(!valid())return say(false,'That preview changed. Ask for its current history.');
      return keep({...result,text:name+' · change '+(pos+1)+' of '+edits.length+'\n'+result.text},patch);
    };
  }
  function measuredShortfall({it,input}){
    const extra=input?.extra;
    const minimum=it.kind==='zone'?40:it.kind==='sr'&&!it.selected?60:it.kind==='range'?it.n+(it.skipBars||0):
      it.kind==='ma'&&it.n>=2&&it.n<=1000?it.n+(it.type==='hma'?Math.round(Math.sqrt(it.n))-1:0):
      it.kind==='signal'&&it.a!==it.b?signalWarmup(it)+20:null;
    const count=Math.max(input?.count??-1,extra?.frame===input?.frame?extra?.count??-1:-1);
    if(count>=0&&Number.isInteger(minimum)&&minimum>=2&&count<minimum)
      return {frame:input.frame,count,minimum,error:extra?.error};
  }
  // Summarise the actual feed attempts without re-reading a moving chart.
  function blockedInputGuide(w,mode){
    const groups=new Map(),ready=[],blocked=[],levels=[],other=[],recovered=[];
    let n=Number(!!w.switchPanel)+Number(!w.same);
    for(const [i,p] of w.parts.entries()){
      const {it,input}=p,name=title(it);
      if(!p.blocked){
        const label='Step '+(++n)+' — '+name;
        ready.push(label);
        if(p.levels?.length&&!w.repeatedLevels?.includes(i))levels.push(label+' ('+p.levels.length+' levels)');
        if(input?.recovered)recovered.push(label+' became available using '+input.extra.count+' closed '+input.extra.frame+' candles.');
        continue;
      }
      blocked.push(p);
      if(it.kind==='confluence')continue;
      const extra=input?.extra;
      const gap=measuredShortfall(p);
      if(gap){
        const {frame}=gap;
        if(!groups.has(frame))groups.set(frame,[]);
        groups.get(frame).push({name,...gap});
      }else{
        other.push(name+' — '+p.blocked+(extra&&!extra.error?' Additional '+extra.frame+' read returned '+extra.count+' closed candles. '+(extra.reason||''):''));
      }
    }
    const lines=['Saved preview on '+where(w.want)+'. No refresh or drawing.'];
    if(mode!=='overlap'){
      for(const [frame,parts] of groups){
        parts.sort((a,b)=>a.minimum-b.minimum);
        lines.push(frame+' • '+Math.max(...parts.map(p=>p.minimum))+' closed candles cover the shared length requirements. The counts do not add together.');
        for(const p of parts)lines.push(p.name+' — '+p.count+' of '+p.minimum+' loaded, short by '+(p.minimum-p.count)+'.'+(p.error?' Additional read failed — '+p.error+'.':''));
      }
      if(groups.size)lines.push('More candles can satisfy the length requirement. A matching pattern still needs a new check.');
      if(mode==='counts'&&!groups.size)lines.push('No measured candle shortfall in this preview.');
      if(mode==='all')lines.push(...recovered,...other);
    }
    if(mode==='overlap'||mode==='all'&&w.parts.some(p=>p.it.kind==='confluence')){
      const overlap=w.parts.find(p=>p.it.kind==='confluence');
      if(!overlap)lines.push('No overlap check was requested.');
      else{
        lines.push('Overlap needs levels from two different parts. '+levels.length+(levels.length===1?' part':' parts')+' supplied levels.',...levels);
        if(w.repeatedLevels?.length)lines.push('Repeated level sources are counted once.');
        if(levels.length<2)lines.push('Multiple levels from a single part cannot confirm an overlap.');
        else if(overlap.blocked)lines.push('The available levels did not meet the overlap test.');
        else lines.push(...overlap.lines);
        const unavailable=blocked.filter(p=>p.it.kind!=='confluence').map(p=>title(p.it));
        if(unavailable.length)lines.push('Excluded as unavailable — '+unavailable.join(', ')+'.');
      }
    }
    if(mode==='all')lines.push(ready.length+' ready, '+blocked.length+' blocked.');
    if(blocked.length)lines.push('Say “retry blocked steps” to recalculate the preview.');
    return say(true,lines.join('\n'));
  }
  // Only explicit retries compare the same ordered items. A restore or ordinary
  // refresh also sets beforeRefresh, but must never be presented as a retry.
  const retriedPreviews=new WeakSet();
  function retryDetailQuestion(text,focus){
    const q=text.trim().toLowerCase().replace(/\s+/g,' ').replace(/[.!?]+$/,'');
    if(/^(?:what can (?:still )?(?:proceed|run|go ahead)(?: independently| without (?:those|the blocked steps)| after (?:the )?retry)?|which (?:steps|parts) (?:can (?:proceed|run) independently|are independent)|show (?:the )?independent steps)$/.test(q))return {recovery:'ready'};
    if(/^(?:which (?:steps|results) share (?:a |the |the same )?(?:blocker|shortfall|input)|what (?:should i|can we) fix first|show (?:the )?(?:retry dependencies|recovery order|recovery thresholds))$/.test(q))return {recovery:'order'};
    if(focus&&/^(?:what else would (?:that|it) (?:help|cover|unblock)|which (?:other )?(?:steps|results) share (?:that|its|this) (?:shortfall|blocker|input))$/.test(q))return {recovery:'share',focus};
    const budget=/^(?:what if (?:we|i) (?:had|have|loaded)|would|is) ([1-9]\d{0,5}) (?:closed )?(?:(\d+[mhdw]) )?(?:candles|bars)(?: be enough| enough)?$/.exec(q);
    if(budget)return {recovery:'budget',count:+budget[1],frame:budget[2]};
    const pick=/^(?:(?:explain|read|show|inspect|review|what about) (?:the )?)?retry result (?:number )?(\d{1,2}|[a-z]+)$/.exec(q);
    if(pick)return {n:/^\d+$/.test(pick[1])?Number(pick[1]):stepWords.indexOf(pick[1])};
    const move=/^(?:(?:show|read|inspect|explain) (?:the )?)?(first|last|next|previous) (blocked |recovered )?(retry )?result$/.exec(q);
    if(move&&(move[3]||focus))return {move:move[1],filter:move[2]?.trim(),focus};
    if(focus&&/^(?:what (?:does (?:it|that one|this one) (?:still )?need|would unblock (?:it|that one))|how many more candles (?:for (?:it|that one)|does it need)|which preview step is (?:it|that)|what changed for (?:it|that one))$/.test(q))return {focus};
    return null;
  }
  function retryRecovery(after,rows,mode,reply,editing){
    const blocked=rows.filter(r=>r.p.blocked);
    const lines=['Saved retry on '+where(after.want)+'. No feed read or change to your plan.'];
    const name=r=>'Result '+r.n+' — '+title(r.p.it);
    if(mode.recovery==='ready'){
      let step=0,direct=0;
      if(after.switchPanel)lines.push('Step '+(++step)+' needs panel '+after.switchPanel+'.');
      if(!after.same)lines.push('Step '+(++step)+' switches to '+where(after.want)+'.');
      const sources=[],overlaps=[];
      for(const p of after.parts){
        if(p.blocked)continue;
        const n=++step;
        const r=rows.find(r=>r.p===p);
        const label='Step '+n+' — '+title(p.it)+(r?' (recovered in result '+r.n+')':' (stayed ready)');
        if(p.it.kind==='confluence'){overlaps.push(label);continue;}
        direct++;
        lines.push(label+'.');
        if(p.levels?.length)sources.push(n);
      }
      if(!direct)lines.push('No independent calculation is ready.');
      else lines.push((blocked.length?'These calculations do not require the blocked results. ':'All calculations were ready. ')+'Chart and data checks still apply.');
      for(const label of overlaps)lines.push(label+' needs two distinct level sources. Available steps — '+sources.join(', ')+'.');
      if(blocked.length)lines.push('Still unavailable — '+blocked.map(name).join(', ')+'.');
      if(direct&&blocked.length)lines.push(editing?'This changes an existing plan. Review each edit before removing steps.':'Say “preview only the ready steps” to recalculate a smaller preview.');
      if(!editing&&direct&&(blocked.length||overlaps.length||rows.some(r=>!r.p.blocked)))
        lines.push('Say “preview independent steps” to leave overlaps out, or “preview only recovered steps” for calculations that just became ready.');
      return reply(true,lines.join('\n'));
    }
    const groups=new Map(),other=[];
    for(const r of blocked){
      const gap=measuredShortfall(r.p);
      if(!gap){other.push(r);continue;}
      if(!groups.has(gap.frame))groups.set(gap.frame,[]);
      groups.get(gap.frame).push({...r,...gap});
    }
    if(mode.recovery==='share'||mode.recovery==='budget'){
      const n=mode.focus?.n,selected=n&&rows[n-1];
      const gap=selected?.p.blocked&&measuredShortfall(selected.p);
      if(selected&&!gap)return reply(false,name(selected)+(selected.p.blocked?' has no measured candle shortfall. '+selected.p.blocked:' already recovered. There is no current shortage to share.'),n);
      const frame=gap?.frame||mode.frame||(groups.size===1?[...groups.keys()][0]:null);
      if(!frame&&groups.size>1)return reply(false,'Name the timeframe for the candle count — '+[...groups.keys()].join(', ')+'.');
      const group=groups.get(frame);
      if(!group)return reply(false,'No measured candle shortfall'+(frame?' on '+frame:'')+' in the saved retry.',n);
      const count=gap?.minimum||mode.count;
      lines.push('At '+count+' closed '+frame+' candles in total'+(selected?' for '+name(selected):'')+' —');
      for(const r of group)lines.push(name(r)+(r.minimum<=count?' meets the length check.':' still needs '+(r.minimum-count)+' more.'));
      const rest=blocked.filter(r=>!group.some(x=>x.n===r.n));
      if(rest.length)lines.push('Outside this calculation — '+rest.map(name).join(', ')+'.');
    }else{
      if(!blocked.length)return reply(true,lines[0]+' All results are ready.');
      for(const [frame,group] of groups){
        const targets=[...new Set(group.map(x=>x.minimum))].sort((a,b)=>a-b);
        lines.push(frame+' • '+(group.length===1?'one measured shortage':'shared candle history')+'.');
        for(const target of targets){
          const at=group.filter(x=>x.minimum===target);
          lines.push(target+' total closed candles — '+at.map(x=>name(x)+' ('+(target-x.count)+' more)').join(', ')+'.');
        }
        if(group.length>1)lines.push('The highest threshold covers all '+group.length+' length checks on '+frame+'.');
      }
      for(const r of other)lines.push(name(r)+' requires a separate check — '+r.p.blocked+'.');
      if(groups.size>1)lines.push('Counts on different timeframes are separate.');
    }
    if(groups.size)lines.push('Only the length requirements are compared. Patterns and overlaps must be rechecked.');
    lines.push('Say “retry blocked steps” for a fresh preview.');
    return reply(true,lines.join('\n'),mode.focus?.n);
  }
  function retryReview(before,after,mode,s,env){
    if(!before||!retriedPreviews.has(after))
      return say(false,'No retry to compare for this preview. Say “retry blocked steps” if anything is blocked.');
    const rows=[],detail=typeof mode==='object';
    let step=Number(!!after.switchPanel)+Number(!after.same);
    const evidence=p=>{
      const input=p.input,extra=input?.extra;
      if(!input)return '';
      const counts=[];
      if(Number.isInteger(input.count))counts.push(input.count+' closed '+input.frame+' candles');
      if(extra&&!extra.error&&Number.isInteger(extra.count))
        counts.push('additional read '+extra.count+' on '+extra.frame+(extra.reason&&extra.reason!==p.blocked?' — '+extra.reason:''));
      return counts.length?' ('+counts.join(', ')+')':'';
    };
    const reason=p=>(p.blocked||'ready')+evidence(p);
    for(const [i,p] of after.parts.entries()){
      const old=before.parts[i];
      if(!p.blocked)step++;
      if(!old.blocked&&!p.blocked)continue;
      const kind=!p.blocked?'Recovered':!old.blocked?'Newly blocked':'Still blocked';
      const n=rows.length+1;
      rows.push({n,step,p,old,kind,line:'Result '+n+' • '+kind+' — '+title(p.it)+': '+reason(old)+' → '+reason(p)});
    }
    if(detail){
      const {move,filter,focus}=mode,now=env.now();
      if(focus&&(focus.work!==after||now<focus.at||now-focus.at>=120000))
        return say(false,'That retry selection expired. Say “show retry results” for current numbers.');
      if(!focus&&(move==='next'||move==='previous'))return say(false,'Choose a retry result first.');
      const matches=rows.filter(r=>!filter||!!r.p.blocked===(filter==='blocked'));
      const selected=move==='first'?matches[0]:move==='last'?matches.at(-1):
        move==='next'?matches.find(r=>r.n>focus.n):move==='previous'?matches.findLast(r=>r.n<focus.n):
        rows[(mode.n??focus?.n)-1];
      const reply=(ok,text,n)=>{
        if(n)s.retryFocus={work:after,at:now,n,prompt:text};
        return say(ok,text);
      };
      if(mode.recovery)return retryRecovery(after,rows,mode,reply,!!s.draft?.base);
      if(!selected)return reply(false,move?'No '+move+' '+(filter?filter+' ':'')+'retry result.':
        'Choose a retry result from 1 to '+rows.length+'.',focus?.n);
      const {n,step,p,old,line}=selected;
      const lines=[line,'Saved retry on '+where(after.want)+'. Nothing changed.'];
      if(!p.blocked)lines.push('Ready as preview step '+step+'. '+p.lines.join(' '));
      else{
        lines.push('This result has no executable preview step yet.');
        const gap=measuredShortfall(p),prior=old.blocked&&measuredShortfall(old);
        if(gap){
          const missing=gap.minimum-gap.count;
          lines.push(gap.count+' of '+gap.minimum+' closed '+gap.frame+' candles loaded. Need '+missing+' more for the length check.');
          if(prior&&prior.frame===gap.frame&&prior.minimum===gap.minimum){
            const delta=gap.count-prior.count;
            lines.push(delta?'Shortfall '+(delta>0?'fell':'grew')+' by '+Math.abs(delta)+'.':'The shortfall stayed the same.');
          }
        }else if(p.it.kind==='confluence'){
          const contributors=after.parts.filter(x=>x!==p&&!x.blocked&&x.levels?.length);
          lines.push('Overlap requires levels from two different parts. Available sources — '+(contributors.map(x=>title(x.it)).join(', ')||'none')+'.');
        }else lines.push('No measured candle shortfall. The saved reason is “'+p.blocked+'”.');
        lines.push('Say “retry blocked steps” for a fresh check.');
      }
      return reply(true,lines.join('\n'),n);
    }
    const listed=rows.filter(r=>mode==='retry'||r.kind===mode);
    return say(true,['Last retry on '+where(after.want)+'. Saved readings only.',
      ...(listed.length?listed.map(r=>r.line):['No steps in that category.']),
      ...(listed.length?['Say “explain retry result '+listed[0].n+'” to inspect it.']:[]),
      after.parts.some(p=>p.blocked)?'Ask “what would unblock this plan?” for the remaining requirements. Try “what can proceed independently?” or “show recovery order”.':'All steps are ready for review.'].join('\n'));
  }
  // One deeper read may cover several calculations. For each attainable
  // count keep the cheapest combination of independent timeframe windows.
  function planCandleAllowance(w,guide){
    const groups=new Map(),other=[],ready=[],ignored=[];
    for(const p of w.parts){
      const label=title(p.it);
      if(!p.blocked){ready.push(label);continue;}
      const gap=measuredShortfall(p);
      if(!gap){other.push(label);continue;}
      if(guide.frame&&gap.frame!==guide.frame){ignored.push(label);continue;}
      if(!groups.has(gap.frame))groups.set(gap.frame,[]);
      groups.get(gap.frame).push({...gap,label});
    }
    const lines=['Saved preview on '+where(w.want)+'. No new data or chart changes.',
      'Ready in this preview — '+(ready.join(', ')||'none')+'.'];
    if(other.length)lines.push('Needs separate checks — '+other.join(', ')+'.');
    if(ignored.length)lines.push('Outside '+guide.frame+' — '+ignored.join(', ')+'.');
    if(!groups.size)return say(true,lines.concat('No measured candle shortage'+(guide.frame?' on '+guide.frame:'')+'.').join('\n'));
    let states=new Map([[0,{cost:0,parts:[],ties:1}]]);
    for(const [frame,items] of groups){
      const next=new Map(states);
      for(const cost of [...new Set(items.map(r=>r.minimum-r.count))].sort((a,b)=>a-b)){
        const covered=items.filter(r=>r.minimum-r.count<=cost);
        for(const [n,plan] of states){
          const count=n+covered.length,total=cost+plan.cost,old=next.get(count);
          if(old&&old.cost<total)continue;
          if(old&&old.cost===total){next.set(count,{...old,ties:old.ties+plan.ties});continue;}
          next.set(count,{cost:total,parts:[...plan.parts,{frame,cost,covered}],ties:plan.ties});
        }
      }
      states=next;
    }
    const options=[...states].sort(([a],[b])=>a-b).filter(([,p],i,all)=>!all.slice(i+1).some(([,later])=>later.cost<=p.cost));
    const max=options.at(-1)[0];
    if(Number.isInteger(guide.goal)&&guide.goal>max)return say(false,lines.concat('Only '+max+' measured shortages in this selection.').join('\n'));
    const goal=guide.goal==='all'?max:guide.goal;
    const [count,best]=goal?options.find(([n])=>n>=goal):options.filter(([,p])=>p.cost<=guide.allowance).at(-1);
    lines.push('Extra closed candles needed — '+best.cost+'. Covers '+count+' of '+max+' measured length checks.'+
      (goal?'':' Unused allowance — '+(guide.allowance-best.cost)+'.'));
    if(best.ties>1)lines.push('One of '+best.ties+' equally small allocations.');
    for(const part of best.parts)lines.push(part.frame+' • '+part.cost+' more for '+part.covered.map(r=>r.label).join(', ')+'.');
    const larger=options.find(([n])=>n>count);
    if(larger)lines.push('Next threshold — '+larger[1].cost+' extra in total covers '+larger[0]+
      ' checks.'+(goal?'':' Short by '+(larger[1].cost-guide.allowance)+'.'));
    lines.push('Shared history is counted once per interval. These are sample lengths only. Patterns, timing and overlaps still need a fresh preview.');
    return say(true,lines.join('\n'));
  }
  function blockedInputQuestion(text){
    const cmd=text.trim().toLowerCase().replace(/\s+/g,' ').replace(/[.!]+$/,'');
    const allowance=/^(?:what (?:can|could) (?:we|i) cover with|plan with|what if (?:we|i) (?:load|add)) (?:only |up to )?(\d{1,6}) (?:more|extra|additional) (?:closed )?(?:candles|bars)(?: (?:on|for) (\d+[mhdw]))?[?？]?$/.exec(cmd);
    if(allowance)return {allocation:true,allowance:+allowance[1],frame:allowance[2]};
    const goal=/^(?:how many|fewest|minimum) (?:more|extra|additional) (?:closed )?(?:candles|bars) (?:to cover|for) (?:at least )?(all|[1-9]\d?) (?:blocked |missing )?(?:checks?|calculations?|steps?)(?: (?:on|for) (\d+[mhdw]))?[?？]?$/.exec(cmd);
    if(goal)return {allocation:true,goal:goal[1]==='all'?'all':+goal[1],frame:goal[2]};
    if(/^(?:what changed (?:after|on|since) (?:the |my )?(?:last )?(?:retry|recheck)|(?:show|compare|explain) (?:the )?(?:last )?retry results|which blockers changed)\??$/.test(cmd))return 'retry';
    const focus=/^(?:what|which) (?:steps|parts|drawings) (recovered|are (?:now ready|still blocked|newly blocked)|became blocked|remained blocked)(?: after (?:the )?retry)?\??$/.exec(cmd);
    if(focus)return /recovered|ready/.test(focus[1])?'Recovered':/still|remained/.test(focus[1])?'Still blocked':'Newly blocked';
    return /^(?:what (?:is blocking|would unblock) (?:this|my|the) plan|(?:explain|show|review) (?:the )?(?:plan dependencies|shared blockers|blocked inputs|plan recovery))\??$/.test(cmd)?'all':
      /^(?:how many (?:more )?(?:closed )?candles (?:are missing|do (?:we|i|you) need|are needed)(?: for (?:this|the) plan)?|show (?:the )?candle shortfalls)\??$/.test(cmd)?'counts':
      /^(?:what (?:feeds|supports) (?:the )?(?:overlap|confluence)|why (?:is|was) (?:the )?(?:overlap|confluence) blocked|show (?:the )?overlap inputs)\??$/.test(cmd)?'overlap':null;
  }
  function excludedChoice(text){
    const q=text.trim().toLowerCase().replace(/\s+/g,' ').replace(/[.!?]+$/,'');
    if(/^(?:what (?:did (?:we|you) leave out|was left out|is still omitted)|(?:show|list|review|explain) (?:the )?(?:omitted|excluded|left out) (?:steps|parts|calculations))$/.test(q))return {list:true};
    if(/^(?:recheck|retry|check) (?:the )?(?:omitted|excluded|left out) (?:steps|parts|calculations)$/.test(q))return {check:!text.includes('?'),list:text.includes('?')};
    if(/^(?:preview|restore|add back) (?:all )?(?:the )?(?:ready omitted|ready excluded|omitted ready) (?:steps|parts|calculations)$/.test(q))
      return {bulk:true,add:!text.includes('?')};
    const group=/^(show|why|explain|review|recheck|check|restore|preview|add back) (?:the )?(?:omitted|excluded) (?:steps?|parts?|calculations?)(?: (.+))?$/.exec(q);
    if(group)return {selection:group[2]||'',add:!text.includes('?')&&/^(restore|preview|add back)$/.test(group[1]),
      check:!text.includes('?')&&/^(recheck|check)$/.test(group[1])};
    return null;
  }
  function omissionSelection(text,full,missing){
    const normalize=s=>String(s).toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
    const labels=full.items.map(it=>normalize(title(it)));
    const number=s=>/^[1-9]\d?$/.test(s)?Number(s):stepWords.indexOf(s);
    const input=normalize(text).replace(/^numbers? /,'');
    // A title such as “support and resistance” may itself contain “and”.
    // Explicit comma-separated groups keep such titles intact.
    const pieces=labels.includes(input)?[input]:input.split(/\s*,\s*(?:and )?/).flatMap(piece=>
      labels.includes(piece)?[piece]:piece.split(/\s+(?:and|plus)\s+/));
    const selected=new Set();
    for(const raw of pieces){
      const ref=raw.replace(/^(?:(?:omitted|excluded) )?(?:(?:step|part|calculation) )?(?:number )?#?/,'');
      const named=labels.flatMap((label,i)=>label===ref&&missing.includes(i)?[i]:[]);
      if(named.length>1)return {error:'More than one omitted calculation has that name. Choose original numbers '+named.map(i=>i+1).join(', ')+'.'};
      let first=named.length?named[0]+1:number(ref),last=first;
      const span=!named.length&&/^([a-z]+|\d+) (?:through|to) #?([a-z]+|\d+)$/.exec(ref);
      if(span){first=number(span[1]);last=number(span[2]);}
      if(first<1||last<first||last>full.items.length)return {error:'Give each original number or exact calculation name. Use ascending ranges and separate names with commas.'};
      for(let n=first;n<=last;n++){
        if(!missing.includes(n-1))return {error:'Calculation '+n+' is already in the smaller preview.'};
        if(selected.has(n-1))return {error:'Calculation '+n+' was selected more than once.'};
        selected.add(n-1);
      }
    }
    return {ids:missing.filter(i=>selected.has(i))};
  }
  function narrowedSource(d,indices){
    // Keep stable original calculation IDs across successive reductions.
    const prior=d.excluded;
    const full=prior?.full||clone(d.spec);
    const keep=indices.map(i=>prior?prior.keep[i]:i);
    const reasons=prior?[...prior.reasons]:[];
    d.work.parts.forEach((p,i)=>{
      const id=prior?prior.keep[i]:i;
      if(!keep.includes(id))reasons[id]=p.blocked|| (p.it.kind==='confluence'?'needs its level sources':'ready but outside the chosen subset');
    });
    return {full,keep,reasons};
  }
  const omissionChecks=new WeakMap();
  const scopeHolds=new WeakMap();
  function holdCorrection(draft){
    scopeHolds.delete(draft);
    unresolvedSteps.add(draft);
  }
  function scopeCorrection(q,read){
    if(/^(?:which steps (?:did you understand|were valid)|show (?:the )?(?:held selection|scope problem)|why is (?:my |the )?selection on hold)$/.test(q))
      return {repair:'review',read:true};
    const fix=/^(?:replace|change|swap) (?:step )?(\d{1,2}) (?:with|for|to) (?:step )?(\d{1,2}) in (?:that|the|my) selection$/.exec(q);
    if(fix)return {repair:'replace',from:+fix[1],to:+fix[2],read};
    const extra=/^(add|drop|remove) (?:step )?(\d{1,2}) (to|from) (?:that|the|my) selection$/.exec(q);
    if(extra&&(extra[1]==='add')===(extra[3]==='to'))return {repair:extra[1]==='add'?'add':'drop',id:+extra[2],read};
    if(/^(?:keep|preview) (?:only )?(?:the )?valid (?:numbers|steps) (?:from|in) (?:that|the|my) selection$/.test(q))return {repair:'valid',read};
    if(/^(?:add|include|bring in) (?:the )?missing (?:level |overlap )?sources(?: too| to (?:the|that|my) selection)?$/.test(q))return {repair:'sources',read};
    if(/^(?:leave out|drop|exclude) (?:the )?overlap (?:from (?:that|the|my) selection|instead)$/.test(q))return {repair:'without',read};
    if(/^(?:remove|drop) (?:the )?duplicates? (?:from|in) (?:that|the|my) selection$/.test(q))return {repair:'dedupe',read};
    return null;
  }
  function repairSelection(work,held,cmd){
    const requested=held.ids||[],valid=new Map(),unknown=[],duplicates=[];
    const offset=Number(!!work.switchPanel)+Number(!work.same);
    let number=offset;
    work.parts.forEach(p=>{if(!p.blocked)valid.set(++number,p);});
    const matches=new Set();
    for(const n of requested){
      if(!valid.has(n))unknown.push(n);
      else if(matches.has(n))duplicates.push(n);
      else matches.add(n);
    }
    const overlap=n=>valid.get(n)?.it.kind==='confluence';
    const linked=[...matches].some(overlap);
    const missing=linked?[...valid.keys()].filter(n=>!matches.has(n)&&valid.get(n).levels?.length&&!work.repeatedLevels?.includes(historyStep(work,n))):[];
    const labels=ids=>ids.map(n=>n+' '+title(valid.get(n).it)).join(', ');
    const review=[held.reason,'Recognised once · '+(labels([...matches])||'none')+'.',
      unknown.length?'Unavailable numbers · '+unknown.join(', ')+'. Say “keep valid steps from that selection” to omit unavailable and repeated numbers.':'',
      duplicates.length?'Repeated numbers · '+duplicates.join(', ')+'. Say “remove duplicates from that selection”.':'',
      missing.length?'Missing sources · '+labels(missing)+'. Say “include missing sources” or “drop the overlap instead”.':'',
      'Available · '+labels([...valid.keys()])+'. Approval is paused.'].filter(Boolean).join('\n');
    if(cmd.repair==='review')return {summary:review};
    const fail=m=>({error:m+' '+review});
    if(!requested.length)return fail('Give a new selection, for example “preview only indicators”.');
    let ids=requested.slice();
    switch(cmd.repair){
      case 'replace':
        if(ids.filter(n=>n===cmd.from).length!==1)return fail('Name a number used exactly once.');
        ids[ids.indexOf(cmd.from)]=cmd.to;break;
      case 'drop':
        if(!ids.includes(cmd.id))return fail('That number was not requested.');
        ids=ids.filter(n=>n!==cmd.id);break;
      case 'add':ids.push(cmd.id);break;
      case 'valid':ids=[...matches];break;
      case 'dedupe':
        if(!duplicates.length)return fail('No repeated calculation numbers.');
        ids=[...new Set(ids)];break;
      case 'sources':
        if(!missing.length)return fail('No missing sources are linked to this selection.');
        ids.push(...missing);break;
      case 'without':
        if(!linked)return fail('No overlap in that selection.');
        ids=ids.filter(n=>!overlap(n));break;
    }
    if(!ids.length)return fail('That would leave no calculations.');
    return scopedSelection(work,'steps '+ids.join(', '));
  }
  const comparisonFocus=new WeakMap(),comparisonIndex=new WeakMap();
  function pairBatch(body,trial){
    const start=/^(?:for|in|on) (?:the|this|that) pair[, ]+/.test(body);
    if(!start&&!/\b(?:in|for|of) (?:the|that|this) pair\b/.test(body))return null;
    const input=body.replace(/^(?:for|in|on) (?:the|this|that) pair[, ]+/,'')
      .replace(/ (?:in|of|for) (?:the|that|this) pair\b/g,'');
    const zipped=/^(?:set|make|change) (?:the )?(?:first and second )?(period|length|method|offset|box offset|fast period|slow period|lookback|count|timeframe|interval)s (?:to )?([a-z0-9]{1,8}) (?:and|then) ([a-z0-9]{1,8})(?: respectively)?$/.exec(input);
    if(zipped)return {op:'batch',edits:[0,1].map(to=>({op:'set',field:zipped[1],to,value:zipped[2+to]})),read:trial};
    const chunks=input.split(/(?:,\s*(?:and )?| plus | and (?:then )?| then )/);
    if(!start&&chunks.length===1&&!/\bboth\b/.test(input))return null;
    if(!/^(?:set|change|make|swap|exchange|copy|first|second|both|the first|the second) /.test(input))return null;
    const edits=[];
    let field;
    for(const chunk of chunks){
      const text=chunk.replace(/^(?:(?:set|change|make) )?(?:the )?/,'');
      const ma=/^(first|second)(?: (?:one|average))? (?:to )?(ema|sma|wma|hma) (\d{1,4})$/.exec(text);
      const same=/^both (period|length|method|offset|box offset|fast period|slow period|lookback|count|timeframe|interval)s (?:to )?([a-z0-9]{1,8})$/.exec(text);
      const short=/^(first|second)(?: one)? (?:to )?([a-z0-9]{1,8})$/.exec(text);
      if(ma){
        const to=ma[1]==='first'?0:1;
        edits.push({op:'set',field:'method',to,value:ma[2]},{op:'set',field:'period',to,value:ma[3]});
        field=null;
      }else if(same){
        field=same[1];
        for(const to of [0,1])edits.push({op:'set',field,to,value:same[2]});
      }else if(short&&field){
        edits.push({op:'set',field,to:short[1]==='first'?0:1,value:short[2]});
      }else{
        const named=/^(first|second) (period|length|method|offset|box offset|fast period|slow period|lookback|count|timeframe|interval) (?:to )?([a-z0-9]{1,8})(?: bars| candles| periods)?$/.exec(text);
        const edit=named?{op:'set',field:named[2],to:named[1]==='first'?0:1,value:named[3]}:
          /^(?:copy|swap|exchange) /.test(text)?pairRevision(text+' in this pair',false,true):null;
        field=edit?.op==='set'?edit.field:null;
        edits.push(edit||{op:'invalid'});
      }
    }
    if(edits.length>8)return {op:'invalid',read:trial};
    return {op:'batch',edits,read:trial};
  }
  function pairRevision(q,read,single=false){
    if(!single){
      if(/^(?:show|review|list) (?:the )?(?:held|pending|failed) pair (?:edits|changes)$/.test(q))return {op:'held',read:true};
      if(/^(?:retry|recheck) (?:the )?(?:held )?pair (?:edits|changes)$/.test(q))return {op:'retry',read};
      const repair=/^(?:(drop|remove) (?:pair )?(?:change|edit) (\d{1,2})|(?:fix|replace|change) (?:pair )?(?:change|edit) (\d{1,2}) (?:with|to) (.+))$/.exec(q);
      if(repair)return {op:'repair',index:Number(repair[2]||repair[3])-1,replacement:repair[4],read};
      q=q.replace(/^(use|undo|review|explain|show|revert) (?:the |those |these |last )?pair (?:edits|changes)$/,'$1 pair edit');
    }
    if(/^(?:show|explain|review) (?:the |that |this )?pair (?:edit|change|consequences)$/.test(q))return {op:'review',read:true};
    if(/^(?:use|preview|keep) (?:the |that |this )?pair (?:edit|alternative|change)$/.test(q))return {op:'use',read};
    if(/^(?:undo|revert) (?:the |that |this |last )?pair (?:edit|change)$/.test(q))return {op:'undo',read};
    const body=q.replace(/^what if (?:i|we) /,'').replace(/^(?:actually|instead|please)[, ]+/,'')
      .replace(/^changed /,'change ').replace(/^swapped /,'swap ').replace(/^copied /,'copy ').replace(/^made /,'make ');
    const trial=read||q.startsWith('what if ');
    if(!single){
      const batch=pairBatch(body,trial);
      if(batch)return batch;
    }
    const set=/^(?:set|change|make|set the|change the|make the) (first|second) (period|length|method|offset|box offset|fast period|slow period|lookback|count|timeframe|interval) (?:in|of|for) (?:this|the|that) pair (?:to )?([a-z0-9]+)(?: bars| candles| periods)?$/.exec(body);
    if(set)return {op:'set',to:set[1]==='first'?0:1,field:set[2],value:set[3],read:trial};
    const swap=/^(?:swap|exchange) (?:the |their )?(period|length|method|offset|box offset|fast period|slow period|lookback|count|timeframe|interval)s (?:in|of|for) (?:this|the|that) pair$/.exec(body);
    if(swap)return {op:'swap',field:swap[1],read:trial};
    const copy=/^copy (?:the )?(first|second) (period|length|method|offset|box offset|fast period|slow period|lookback|count|timeframe|interval) to (?:the )?(first|second)(?: one| step)? in (?:this|the|that) pair$/.exec(body);
    if(copy)return {op:'copy',field:copy[2],from:copy[1]==='first'?0:1,to:copy[3]==='first'?0:1,read:trial};
    return null;
  }
  function assignPair(d,pair,edit,spec,assigned){
    const items=pair.map(i=>spec.items[i]),kind=items[0].kind;
    const key=({period:'n',length:'n',method:'type',offset:'skipBars','box offset':'skipBars','fast period':'a','slow period':'b',
      lookback:'look',count:'count',timeframe:'frame',interval:'frame'})[edit.field];
    const allowed={n:['ma','range','ind'],type:['ma','signal'],skipBars:['range'],a:['signal'],b:['signal'],look:['zone'],count:['zone','sr'],frame:['zone','sr','trend','fib']};
    if(!allowed[key]?.includes(kind)||items.some(it=>it.kind!==kind||it.selected||kind==='ind'&&it.type!=='rsi'))
      return {error:'That setting is not independently editable on both steps.'};
    if(edit.op==='copy'&&edit.from===edit.to)return {error:'Name two different steps for the copy.'};
    const values=pair.map(i=>d.spec.items[i][key]??({skipBars:0,look:spec.look||500,count:kind==='sr'?2:1,frame:d.work.want.frame,n:kind==='ind'?14:undefined})[key]);
    const changed=[],notes=[];
    for(const side of edit.op==='swap'?[0,1]:[edit.to]){
      const address=side+':'+key;
      if(assigned.has(address))return {error:'That setting was specified more than once. Give each setting once.'};
      assigned.add(address);
      const it=items[side],before=values[side];
      let value=edit.op==='set'?edit.value:values[1-side];
      if(key==='frame'){
        value=String(value).replace(/^([hm])(\d+)$/,'$2$1');
        if(!Object.hasOwn(FRAME_SEC,value))return {error:'Choose a supported drawing timeframe.'};
      }else if(key==='type'){
        if(!['ema','sma','wma','hma'].includes(value))return {error:'Choose EMA, SMA, WMA or HMA.'};
      }else{
        const [min,max]=key==='count'?[1,6]:key==='look'?[40,3000]:key==='skipBars'?[0,2998]:[2,kind==='ind'?200:kind==='range'?3000:1000];
        if(!/^\d+$/.test(String(value))||+value<min||+value>max)return {error:'Choose a whole '+edit.field+' from '+min+' to '+max+'.'};
        value=Number(value);
      }
      if(before===value)continue;
      it[key]=value;
      changed.push(pair[side]);
      notes.push((side?'Second':'First')+' '+edit.field+' · '+(before??'default')+' → '+value);
    }
    return {changed,notes};
  }
  function changePair(d,pair,edit){
    const spec=clone(d.spec),changed=[],notes=[],assigned=new Set();
    const edits=edit.edits||[edit];
    for(const [n,part] of edits.entries()){
      if(part.op==='invalid')return {error:'Change '+(n+1)+' was not understood. Name the side, setting and value.'};
      const result=assignPair(d,pair,part,spec,assigned);
      if(result.error)return {error:(edit.edits?'Change '+(n+1)+' · ':'')+result.error};
      for(const i of result.changed)if(!changed.includes(i))changed.push(i);
      notes.push(...result.notes);
    }
    if(edits.length>1&&edits.some(x=>x.op==='copy'))notes.push('Copies use the original pair settings');
    if(!changed.length)return {error:'Those settings already match.'};
    for(const i of changed){
      const it=spec.items[i];
      if(it.kind==='signal'&&it.a>=it.b)return {error:'The fast period must stay shorter than the slow period.'};
      if(it.kind==='range'&&it.n+(it.skipBars||0)>3000)return {error:'The box and its offset exceed 3000 candles.'};
    }
    const keys=spec.items.map(it=>calculationIdentity(it,d.work.want.frame,spec.look,true));
    for(const i of changed)if(keys[i]&&keys.some((k,j)=>j!==i&&k===keys[i]))return {error:'That would create a duplicate calculation. Keep one of the compared steps instead.'};
    return {spec,notes,changed};
  }
  function pairConsequences(before,after,pair,notes){
    const lines=[...notes];
    for(const i of pair){
      const a=before.parts[i],b=after.parts[i];
      lines.push(title(a.it)+' → '+title(b.it)+' · '+b.lines.join(' ').slice(0,230));
      if(a.it.kind==='ma'&&a.levels?.length&&b.levels?.length)
        lines.push('Recorded average difference · '+Number((b.levels[0].price-a.levels[0].price).toPrecision(6))+'.');
    }
    for(const [i,p] of after.parts.entries())if(p.it.kind==='confluence'){
      const old=before.parts[i];
      lines.push('Overlap · '+(p.blocked?'still unavailable':JSON.stringify(old.shapes)===JSON.stringify(p.shapes)?'same recorded bands':'bands changed. '+p.lines.join(' ')));
    }
    if(before.source?.closed!==after.source?.closed)lines.push('The chart advanced. New candles may also affect the difference.');
    else lines.push('Fresh readings can include revised candles.');
    return lines.join('\n');
  }
  function describePairBatch(batch){
    const side=i=>i===0?'first':'second';
    return batch.edits.map((edit,i)=>(i+1)+'. '+(edit.op==='invalid'?'Unrecognised change':
      edit.op==='swap'?'swap '+edit.field+'s':
      edit.op==='copy'?'copy '+side(edit.from)+' '+edit.field+' to '+side(edit.to):
      side(edit.to)+' '+edit.field+' → '+edit.value)).join('\n');
  }
  function comparisonQuestion(q,read,draft){
    const prior=comparisonFocus.get(draft);
    const focus=(mode,extra={})=>({duplicates:true,compare:mode,read:true,...extra});
    if(/^(?:show|list|find|check)(?: me)? (?:the )?(?:near[- ]duplicate|similar) (?:plan )?(?:steps|calculations|pairs)$/.test(q))return focus('list');
    const explicit=/^(?:compare (?:the settings (?:of|for) )?steps?|what differs between steps?) (\d{1,2}) (?:and|vs|with) (?:step )?(\d{1,2})(?: for differences)?$/.exec(q);
    if(explicit)return focus('detail',{pair:explicit.slice(1).map(Number)});
    if(!prior)return null;
    const edit=pairRevision(q,read);
    if(edit)return focus('edit',{prior,edit,read:edit.read});
    const nav=/^(?:show |inspect |explain )?(?:the )?(?:(first|next|previous|last|same) (?:similar|near[- ]duplicate) pair|(?:similar|near[- ]duplicate) pair (\d{1,2}))$/.exec(q);
    if(nav)return focus('detail',{prior,nav:nav[1]||Number(nav[2])});
    if(/^(?:why (?:are|aren't) these (?:two )?(?:different|duplicates)|what(?:'s| is) different (?:about|between) these (?:two )?steps|compare (?:their|both) settings)$/.test(q))return focus('detail',{prior});
    if(/^(?:which (?:one|step) needs (?:more|fewer) candles|compare (?:their|the) candle requirements)$/.test(q))return focus('candles',{prior});
    if(/^(?:compare (?:their|both) (?:results|readings|outputs)|do they (?:give|show) the same (?:result|levels|price))$/.test(q))return focus('results',{prior});
    if(/^(?:can (?:we|i) (?:combine|merge) these (?:two )?steps|would removing one (?:affect|change) (?:the )?overlap)$/.test(q))return focus('impact',{prior});
    const choose=/^(preview keeping|what if (?:we|i) kept|keep) (?:only )?(?:the )?(first|second|shorter|longer|earlier|later) (?:one|step|period|box) (?:of|from|in) (?:this|the|that) pair$/.exec(q);
    return choose?focus('choose',{prior,keep:choose[2],read:read||choose[1].startsWith('what')}):null;
  }
  function relatedCalculations(w,choice,ids,describe,first){
    const fail=error=>({error:error+' No steps changed.'});
    const priorIndex=comparisonIndex.get(w);
    const options=priorIndex?.options||w.parts.map((p,i)=>{
      if(!ids[i])return null;
      const raw=calculationIdentity(p.it,w.want.frame,w.look,true);
      return raw?JSON.parse(raw):null;
    });
    const changes=(a,b)=>{
      const x=options[a],y=options[b];
      return [...new Set([...Object.keys(x),...Object.keys(y)])].filter(k=>JSON.stringify(x[k])!==JSON.stringify(y[k]));
    };
    const names={type:'method',frame:'timeframe',n:'length',skipBars:'box offset',eventMark:'event marker',count:'count',look:'lookback',pick:'selection',side:'side',
      back:'offset',percents:'retracement grid',dir:'direction',a:'fast period',b:'slow period',rsi:'RSI filter',name:'session',which:'day',only:'extreme'};
    const value=v=>v===undefined||v===null?'default':Array.isArray(v)?v.join(', '):typeof v==='object'?
      (v.op&&Number.isFinite(v.v)?'RSI '+v.n+' '+v.op+' '+v.v:'custom setting'):String(v).slice(0,60);
    const diff=(a,b)=>changes(a,b).map(k=>(Object.hasOwn(names,k)?names[k]:'other setting')+' · '+value(options[a][k])+' → '+value(options[b][k])).join(', ');
    const pairs=priorIndex?.pairs||[];
    if(!priorIndex){
      for(let i=0;i<options.length;i++)if(options[i]&&first(i)===i){
        for(let j=i+1;j<options.length;j++)if(options[j]&&first(j)===j&&options[i].kind===options[j].kind&&changes(i,j).length===1)pairs.push([i,j]);
      }
      comparisonIndex.set(w,{options,pairs});
    }
    if(choice.compare==='list'){
      const lines=pairs.slice(0,8).map(([a,b],i)=>(i+1)+'. Steps '+ids[a]+' and '+ids[b]+' · '+title(w.parts[a].it)+' · '+diff(a,b));
      if(!lines.length)return {summary:'No same-family steps differing in just one setting. Check “show duplicate steps” for exact repeats'};
      return {summary:[pairs.length+' similar pairs differ in one setting. Exact copies are grouped.',...lines,
        'Say “inspect similar pair 1” to compare the saved readings'+(pairs.length>8?' or choose any number through '+pairs.length:'')].join('\n'),focus:{index:-1}};
    }
    let pair=choice.pair?.map(n=>historyStep(w,n))||choice.prior?.pair;
    if(choice.nav!==undefined){
      const at=choice.prior.index;
      const index=typeof choice.nav==='number'?choice.nav-1:choice.nav==='first'?0:choice.nav==='last'?pairs.length-1:choice.nav==='next'?at+1:choice.nav==='previous'?at-1:at;
      pair=pairs[index];
    }
    if(!pair||pair.some(i=>!options[i])||pair[0]===pair[1])return fail('Choose two different supported calculations, or ask “show similar steps”.');
    const [a,b]=pair,x=options[a],y=options[b],left=w.parts[a],right=w.parts[b];
    if(x.kind!==y.kind)return {summary:describe(a)+'\n'+describe(b)+'\nThese are different calculation families. I kept both steps separate'};
    const index=pairs.findIndex(([i,j])=>i===Math.min(a,b)&&j===Math.max(a,b));
    const lines=[describe(a)+'\n'+describe(b)],focus={pair,index};
    const exact=first(a)===first(b);
    const linked=w.parts.some(p=>p.it.kind==='confluence')&&!!(left.levels?.length||right.levels?.length);
    const mode=choice.compare;
    if(mode==='choose'){
      let keep=choice.keep==='first'?a:choice.keep==='second'?b:null;
      if(keep===null){
        const offset=['earlier','later'].includes(choice.keep),key=offset?'skipBars':'n';
        if(changes(a,b).length!==1||changes(a,b)[0]!==key||!Number.isFinite(x[key])||!Number.isFinite(y[key]))
          return fail('That preference is ambiguous. Name the first or second step in this pair.');
        keep=(x[key]>y[key])===['earlier','longer'].includes(choice.keep)?a:b;
      }
      const drop=keep===a?b:a;
      if(!exact&&linked&&w.parts[drop].levels?.length)return fail('That could change the overlap. Review its sources before removing a distinct input.');
      const included=new Set(w.parts.map((_,i)=>i));included.delete(drop);
      lines.push('Keep step '+ids[keep]+', omit step '+ids[drop]+'. All other steps stay in order');
      return {summary:lines.join('\n'),included,focus};
    }
    if(mode==='detail')lines.push(exact?'Same calculation and inputs. One reading serves both steps.':diff(a,b)||'No verified shared calculation.');
    if(mode==='candles'||mode==='detail'){
      const needed=v=>v.kind==='ma'?v.n+(v.type==='hma'?Math.round(Math.sqrt(v.n))-1:0):v.kind==='range'?v.n+v.skipBars:v.kind==='signal'?signalWarmup(v)+20:null;
      const m=needed(x),n=needed(y);
      if(m&&n)lines.push('Minimum closed candles · step '+ids[a]+' needs '+m+', step '+ids[b]+' needs '+n+'. '+(x.frame!==y.frame?'Different intervals. Compare counts separately.':'Shared history needs '+Math.max(m,n)+' candles.'));
      else if(mode==='candles')lines.push('No reliable minimum for this pair. Loaded counts are not required lengths.');
    }
    if(mode==='results'||mode==='detail'){
      lines.push(...[a,b].map(i=>'Step '+ids[i]+' · '+w.parts[i].lines.join(' ').slice(0,300)));
      if(x.frame!==y.frame)lines.push('Different intervals. The closes may not coincide.');
      else if(x.kind==='ma')lines.push('Absolute difference · '+Number(Math.abs(left.levels[0].price-right.levels[0].price).toPrecision(6))+'.');
      else if(x.kind==='range'){
        const shared=Math.max(0,Math.min(x.skipBars+x.n,y.skipBars+y.n)-Math.max(x.skipBars,y.skipBars));
        lines.push(shared+' closed candles in common.');
      }
    }
    if(mode==='impact'||mode==='detail')lines.push(exact?'One copy preserves this calculation.':linked?'A distinct level may feed the overlap. Keep both until the sources are reviewed.':'Different settings. Removing one loses its separate calculation.');
    if(!linked||exact)lines.push('Use “preview keeping the first step in this pair” or name the second');
    else lines.push('Ask “show plan dependencies” to inspect level sources');
    return {summary:lines.join('\n'),focus};
  }
  function duplicateQuestion(q,read){
    if(/^(?:(?:show|list|explain|check)(?: me)? (?:the )?(?:duplicate|repeated|equivalent) (?:plan |chart )?(?:steps|calculations)|which (?:steps|calculations) (?:are duplicates|can (?:we|i) combine|share (?:a )?reading)|how much (?:work is repeated|would we save by removing duplicates)|how many steps (?:could|would) we save)$/.test(q))
      return {duplicates:true,read:true};
    const pair=/^(?:are|do) steps? (\d{1,2}) and (?:step )?(\d{1,2}) (?:the same|duplicates|equivalent|share a reading)$/.exec(q);
    if(pair)return {duplicates:true,pair:pair.slice(1).map(Number),read:true};
    if(/^(?:preview (?:the |a )?(?:plan without duplicates|consolidated plan|plan with no repeated steps)|(?:combine|consolidate) (?:the |all )?duplicate (?:steps|calculations)|keep one copy of each (?:step|calculation))$/.test(q))
      return {duplicates:true,read};
    const one=/^(?:preview|keep) (?:only )?one copy of step (\d{1,2})$/.exec(q);
    return one?{duplicates:true,one:Number(one[1]),read}:null;
  }
  function duplicateSelection(w,choice){
    const copies=new Map(w.copies||[]),first=i=>copies.get(i)??i;
    let step=Number(!!w.switchPanel)+Number(!w.same);
    const ids=w.parts.map(p=>p.blocked?null:++step);
    const describe=i=>(ids[i]?'Step '+ids[i]:'Blocked calculation '+(i+1))+' · '+title(w.parts[i].it)+' · '+(w.parts[i].it.frame||w.want.frame);
    const fail=error=>({error:error+' No steps changed.'});
    if(choice.compare)return relatedCalculations(w,choice,ids,describe,first);
    if(choice.pair){
      const [a,b]=choice.pair.map(n=>historyStep(w,n));
      if(a===undefined||b===undefined||a===b)return fail('Choose two different numbered calculations.');
      const x=w.parts[a].it,y=w.parts[b].it,labels=describe(a)+'\n'+describe(b)+'\n';
      if(first(a)===first(b))return {focus:{pair:[a,b],index:-1},summary:labels+'Same calculation and inputs. One reading serves both steps. Say “keep one copy of step '+ids[a]+'” to preview the change'};
      const fields=[['kind','calculation'],['frame','timeframe'],['type','method'],['n','length'],['skipBars','box offset'],['eventMark','event marker'],
        ['side','side'],['look','lookback'],['count','count'],['pick','selection'],['back','offset'],['percents','retracement grid'],['dir','direction'],
        ['a','fast period'],['b','slow period'],['rsi','RSI filter'],['name','session'],['which','day'],['only','extreme'],['selected','level evidence']];
      const differences=fields.filter(([key])=>JSON.stringify(x[key])!==JSON.stringify(y[key])).map(([,label])=>label);
      return {focus:x.kind===y.kind?{pair:[a,b],index:-1}:null,summary:labels+(differences.length?'Different settings · '+differences.join(', '):'No verified shared calculation')+'. Equal prices alone do not make steps interchangeable'};
    }
    const target=choice.one===undefined?null:historyStep(w,choice.one);
    if(target===undefined)return fail('Choose a numbered calculation.');
    const included=new Set(w.parts.map((_,i)=>i)),lines=[];
    let blocked=0;
    for(const [i,j] of copies){
      if(target!==null&&first(target)!==j)continue;
      if(!ids[i]||!ids[j]){blocked++;lines.push(describe(i)+' repeats calculation '+(j+1)+' but remains blocked.');continue;}
      included.delete(i);
      lines.push(describe(i)+' repeats step '+ids[j]+'. Keep the first occurrence.');
    }
    const count=w.parts.length-included.size;
    if(!count&&target!==null)return fail('That step has no verified duplicate.');
    if(!count&&!blocked)return {summary:'No verified duplicates in this preview',unchanged:true};
    if(count){
      lines.push(count+' repeated step'+(count===1?'':'s')+' can be omitted. Other calculations keep their order.');
      if(w.parts.some(p=>p.it.kind==='confluence'))lines.push('Identical level sources count once for overlap.');
      if(choice.read)lines.push('Say “preview plan without duplicates” to review the shorter plan');
    }
    return {included,unchanged:!count,summary:lines.join('\n')};
  }
  function independentChoice(text,draft){
    const q=text.trim().toLowerCase().replace(/\s+/g,' ').replace(/^(?:(?:please|saturn)[, ]+)/,'').replace(/[.!?]+$/,'');
    const repair=scopeHolds.has(draft)&&scopeCorrection(q,text.includes('?'));
    if(repair)return repair;
    const comparison=comparisonQuestion(q,text.includes('?'),draft);
    if(comparison)return comparison;
    const duplicates=duplicateQuestion(q,text.includes('?'));
    if(duplicates)return duplicates;
    if(/^(?:show (?:the )?(?:plan dependencies|plan scope|calculation sources)|which steps (?:depend on other steps|use other timeframes)|what does (?:the )?overlap depend on)$/.test(q))
      return {scope:'map',read:true};
    const pick=/^(preview|keep|what if (?:we|i) (?:kept|keep)) only (?:the )?(indicators|moving averages|signals|drawings|zones|boxes|trend lines|fibs|fibonacci drawings|support and resistance|level sources|overlap with (?:its |the )?sources|chart timeframe steps|other timeframe steps|(?:[mh]\d+|\d+[mhdw]|daily|weekly) steps|steps? \d{1,2}(?:(?:, | and | through | to )\d{1,2}){0,11})$/.exec(q);
    if(pick)return {scope:pick[2],read:text.includes('?')||pick[1].startsWith('what')};
    const m=/^(?:(?:please|saturn)[, ]+)?(?:preview|keep|prepare a preview of) (?:only )?(?:the )?(independent(?: ready)?|ready independent|(?:newly )?recovered|newly ready|unchanged ready|previously ready|still ready) (?:steps|calculations|parts)(?: only)?[.!?]*$/.exec(text.trim().toLowerCase().replace(/\s+/g,' '));
    if(!m)return null;
    return {read:text.includes('?'),group:m[1].includes('independent')?'independent':/recovered|newly ready/.test(m[1])?'recovered':'stayed ready'};
  }
  // A narrower plan keeps the destination, display order and data dependencies.
  // The overlap solver considers every available level, even an average.
  function scopedSelection(work,scope){
    const {parts,want}=work,offset=Number(!!work.switchPanel)+Number(!work.same);
    let requested;
    const fail=error=>({error:error+' The preview is unchanged.',requested});
    let number=offset;
    const rows=parts.map((p,i)=>{
      const {it,input}=p,k=it.kind;
      const frames=new Set([it.frame||want.frame,...(Array.isArray(it.selected?.frames)?it.selected.frames:[])]);
      if(input?.recovered)frames.add(input.extra.frame);
      return {i,k,n:p.blocked?null:++number,label:title(it),frames:[...frames],source:!p.blocked&&!!p.levels?.length};
    });
    const sources=rows.filter(x=>x.source&&!work.repeatedLevels?.includes(x.i));
    const destination=where(want)+(work.panel?' · panel '+work.panel:'')+(work.replay?' · replay':'')+
      (offset?' · keeps '+offset+' chart setup step'+(offset===1?'':'s'):'');
    const deps=sources.map(x=>'step '+x.n).join(', ')||'no available level sources';
    if(scope==='map'){
      const lines=rows.map(x=>(x.n?'Step '+x.n:'Blocked')+' · '+x.label+' · '+
        (x.k==='confluence'?'compares '+deps+' using '+want.frame+' chart volatility':
          x.frames.join(' + ')+(work.repeatedLevels?.includes(x.i)?' · repeated level source':x.source?' · contributes levels':'')+(x.k==='signal'?' · calculates its own averages':'')));
      return {summary:[destination,...lines].join('\n')};
    }
    const families={'moving averages':['ma'],indicators:['ma','ind'],signals:['signal'],zones:['zone'],boxes:['range'],
      'trend lines':['trend'],fibs:['fib'],'fibonacci drawings':['fib'],'support and resistance':['sr']};
    const included=new Set(),addSources=scope.startsWith('overlap with ');
    if(/^steps? /.test(scope)){
      let ids=scope.match(/\d+/g).map(Number);
      if(/ through | to /.test(scope)){
        if(ids.length!==2||ids[1]<=ids[0])return fail('Use one ascending step range.');
        ids=Array.from({length:ids[1]-ids[0]+1},(_,i)=>ids[0]+i);
      }
      requested=ids;
      for(const id of ids){
        const i=historyStep(work,id);
        if(i===undefined)return fail('Step '+id+' is not a numbered calculation. Chart setup is retained automatically.');
        if(included.has(i))return fail('Step '+id+' was named twice.');
        included.add(i);
      }
    }else{
      let frame=scope.split(' ')[0].replace(/^([hm])(\d+)$/,'$2$1');
      if(frame==='daily')frame='1d';
      if(frame==='weekly')frame='1w';
      if(frame==='chart')frame=want.frame;
      for(const x of rows){
        const match=addSources?x.k==='confluence'||sources.includes(x):
          scope==='level sources'?x.source:
          scope==='drawings'?!['ma','ind','signal','confluence'].includes(x.k):
          families[scope]?families[scope].includes(x.k):
          x.k!=='confluence'&&(frame==='other'?x.frames.some(f=>f!==want.frame):x.frames.length===1&&x.frames[0]===frame);
        if(match&&x.n)included.add(x.i);
      }
      if(addSources&&!rows.some(x=>x.k==='confluence'&&x.n))return fail('No overlap is ready. Ask “show plan dependencies”.');
    }
    if(!included.size)return fail('No ready calculations match '+scope+'. Ask “show plan scope”.');
    if(rows.some(x=>included.has(x.i)&&x.k==='confluence')&&sources.some(x=>!included.has(x.i)))
      return fail('That would change the overlap. It compares '+deps+'. Say “preview only the overlap with its sources”.');
    let next=offset;
    const kept=[],skipped=[];
    for(const x of rows){
      if(included.has(x.i))kept.push('Step '+x.n+' → '+(++next)+' '+x.label);
      else skipped.push(x.label+(x.n?'':' (blocked)'));
    }
    return {included,unchanged:!skipped.length,summary:destination+'. '+kept.join(', ')+(skipped.length?'. Left out '+skipped.join(', '):'')};
  }
  function independentSelection(d,choice){
    const {work,beforeRefresh:before}=d,group=choice.group;
    if(choice.duplicates)return duplicateSelection(work,choice);
    if(choice.scope)return scopedSelection(work,choice.scope);
    if(group!=='independent'&&(!before||!retriedPreviews.has(work)||before.parts.length!==work.parts.length))
      return {error:'Retry the blocked steps first so I can compare the same calculations.'};
    const included=new Set(),omitted=[],labels=[];
    let oldStep=Number(!!work.switchPanel)+Number(!work.same),newStep=oldStep;
    work.parts.forEach((p,i)=>{
      const label=title(p.it);
      if(p.blocked){omitted.push(label+' (blocked)');return;}
      oldStep++;
      if(p.it.kind==='confluence'){omitted.push(label+' (requires level sources)');return;}
      if(group!=='independent'&&!!before.parts[i].blocked!==(group==='recovered')){
        omitted.push(label+(group==='recovered'?' (stayed ready)':' (recovered)'));return;
      }
      included.add(i);
      labels.push('Step '+oldStep+' → '+(++newStep)+' '+label);
    });
    if(!included.size)return {error:'No '+group+' calculations qualify. The preview is unchanged.'};
    const summary=labels.join(', ')+(omitted.length?'. Left out '+omitted.join(', '):'. All steps already qualify');
    return {included,summary,unchanged:!omitted.length};
  }
  function planHistory(q,env,s,d,retryFocus){
    const cmd=q.replace(/[.!]+$/,'');
    const request=historyRequest(q);
    const map=stepMapQuestion(q);
    const advice=/^(?:what (?:do i keep changing|have i (?:changed|edited) (?:most|repeatedly))(?: in (?:this|the|my) (?:plan|preview))?|what should i (?:review|check) first in (?:this|the|my) (?:plan|preview)|(?:show|explain|review)(?: me)? (?:the |my )?(?:repeated (?:plan|preview) (?:changes|edits)|(?:plan|preview) edit patterns))\??$/.test(cmd);
    const list=/^(?:(?:list|show|read)(?: me)? (?:the |my )?)?(?:plan versions|preview versions|plan history|preview history)\??$/.test(cmd);
    const recent=/^(?:what(?:'s| has)? changed since (?:last time|(?:the )?last (?:refresh|preview|check))|compare (?:the )?last two readings of (?:the |this )?preview)\??$/.test(cmd);
    const diff=recent||/^(?:what changed(?: in (?:the |my )?(?:plan|preview))?|compare (?:the )?(?:last two (?:versions|previews)|(?:plan|preview) (?:to|with) (?:the )?previous version))\??$/.test(cmd);
    const get=/^(show|read|restore|use|return to|go back to) (?:the )?(?:plan |preview )?version (\d{1,2})$/.exec(
      cmd.replace(/\bversion (?:number )?([a-z]+)$/,(m,n)=>stepWords.includes(n)?'version '+stepWords.indexOf(n):m));
    const redo=/^(?:redo(?: (?:that|it|the last edit|the last change|the preview edit))?|next version)$/.test(cmd);
    const undo=/^(?:undo|undo (?:that|it|the|my|last|edit|change|composite| )+|go back|back|previous version|take that back)$/.test(cmd);
    const refresh=/^(?:show|read|repeat|what(?:'s| is)(?: in)?)(?: me)? (?:the |my |that )?(?:plan|preview)(?: again)?\??$/.test(cmd);
    const status=/^(?:(?:what|which) (?:steps|parts|drawings) (?:are (?:ready|blocked|unavailable)|can you do|need more data)|what(?:'s| is) (?:ready|blocked)|why (?:is|are) (?:this|those steps|part of the plan|the plan) blocked)\??$/.test(cmd);
    const retry=/^(?:retry|recheck|check again) (?:the )?(?:(?:blocked|unavailable|missing) (?:steps|parts|drawings|data)|feeds?)$/.test(cmd);
    const choice=independentChoice(q,d);
    const omitted=excludedChoice(q);
    const trim=!!choice||/^(?:(?:preview|keep) only (?:the )?ready (?:steps|parts|drawings)|(?:skip|leave out) (?:the )?(?:unavailable|blocked) (?:steps|parts|drawings))$/.test(cmd);
    const guide=blockedInputQuestion(cmd)||retryDetailQuestion(cmd,retryFocus);
    if(!omitted&&!guide&&!map&&!advice&&!request&&!list&&!diff&&!get&&!redo&&!undo&&!refresh&&!status&&!retry&&!trim)return null;
    const original=d.work,ticket=s.planTicket;
    const valid=()=>s.planTicket===ticket&&s.draft===d&&s.near&&d.work===original&&env.now()>=d.at&&env.now()-d.at<HOUR*1.5;
    return async()=>{
      if(!valid())return say(false,'The preview changed. Ask for the latest plan history.');
      if(guide){
        if(!reviewChartMatches(env,d))return say(false,'The chart or saved plan changed. Ask for a fresh preview.');
        if(guide.allocation)return planCandleAllowance(original,guide);
        if(choice?.scope==='map')return say(true,scopedSelection(original,'map').summary+'\n'+blockedInputGuide(original,guide).text);
        return ['all','counts','overlap'].includes(guide)?blockedInputGuide(original,guide):retryReview(d.beforeRefresh,original,guide,s,env);
      }
      const at=s.past.length,versions=[...s.past,versionOf(d),...(d.future||[])];
      if(map)return reviewChartMatches(env,d)?stepMapReply(versions,at,map):
        say(false,'The chart or saved plan changed. Ask for a fresh preview.');
      if(advice){
        if(!reviewChartMatches(env,d))
          return say(false,'The chart or saved plan changed. Request a fresh preview before reviewing edits.');
        parkedReviews.delete(d);
        s.revisionFocus={draft:d,work:original,at:env.now(),group:0,edit:null,hint:false,chart:reviewPosition(env,d)};
        return revisionAdvice(versions.slice(0,at+1),/^(?:show|review|explain)/.test(cmd));
      }
      const line=i=>(i+1)+(i===at?' (current)':'')+'. '+versionLabel(versions[i]);
      if(list)return say(true,versions.map((_,i)=>line(i)).join('\n')+'\nSay “restore version 1” to preview a saved version. Nothing will be drawn.');
      if(request?.error)return say(false,request.error);
      if(request&&(!versions[request.from]||!versions[request.to??at]))return say(false,'Choose a version from 1 to '+versions.length+'.');
      if(diff||request?.compare){
        if(recent&&d.beforeRefresh){
          const delta=snapshotChanges(d.beforeRefresh,original);
          return say(true,'Last refresh on '+where(original.want)+'\n'+(delta.changes.join('\n')||'No recorded evidence changed.')+'\nSaved readings only. Nothing ran.');
        }
        if(recent&&cmd.includes('last refresh'))return say(false,'There is no earlier refresh for this preview.');
        if(diff&&!at)return say(false,'There is no earlier preview in this history.');
        const from=request?.from??at-1,to=request?.to??at;
        if(from===to)return say(false,'Choose two different preview versions.');
        const a=versions[from].work,b=versions[to].work,changes=[];
        const delta=snapshotChanges(a,b,request?.step);
        if(delta.error)return say(false,delta.error);
        if(request?.step!==undefined)return say(true,'Step '+request.step+' from preview '+(from+1)+' compared with preview '+(to+1)+'\n'+delta.changes.join('\n')+'\nSaved readings only. Nothing ran.');
        if(a.panel!==b.panel)changes.push('Panel '+a.panel+' → '+b.panel);
        if(where(a.want)!==where(b.want))changes.push(where(a.want)+' → '+where(b.want));
        const describePart=p=>p?title(p.it)+(p.blocked?' (blocked)':''):'none';
        // When steps disappear, don't report each shifted neighbour as a replacement.
        const left=a.parts.map(describePart),right=b.parts.map(describePart);
        for(let i=0,j=0;i<left.length||j<right.length;){
          if(left[i]===right[j]){i++;j++;continue;}
          if(j===right.length||left.length-i>right.length-j&&!right.includes(left[i],j)){
            changes.push('Removed item '+(i+1)+' — '+left[i++]);
          }else if(i===left.length||right.length-j>left.length-i&&!left.includes(right[j],i)){
            changes.push('Added item '+(j+1)+' — '+right[j++]);
          }else{
            changes.push('Item '+(i+1)+' — '+left[i++]+' → '+right[j++]);
          }
        }
        changes.push(...delta.changes);
        return say(true,'Preview '+(from+1)+' to '+(to+1)+'\n'+(changes.join('\n')||'Same chart and item labels. No recorded evidence changed.')+'\nThis compares the requested items, including blocked ones. Saved readings only. Nothing ran.'+
          (left.join()!==right.join()?' Ask “show step changes between versions '+(from+1)+' and '+(to+1)+'” to trace each item.':''));
      }
      const index=request?request.from:get?Number(get[2])-1:undo?at-1:redo?at+1:at;
      if(!versions[index])return say(false,get?'Choose a version from 1 to '+versions.length+'.':redo?'No later version is available.':'This is the first version of the plan. Say “cancel” to drop it.');
      const target=versions[index],prev=target.work;
      if(get&&/^(?:show|read)$/.test(get[1])){
        let n=0;
        const steps=[];
        if(prev.switchPanel)steps.push(++n+'. Go to panel '+prev.switchPanel);
        if(!prev.same)steps.push(++n+'. Switch to '+where(prev.want));
        for(const p of prev.parts)if(!p.blocked)steps.push(++n+'. '+title(p.it));
        const blocked=prev.parts.filter(p=>p.blocked).map(p=>title(p.it)+' — '+p.blocked);
        return say(true,['Version '+(index+1)+' · Panel '+prev.panel+' · '+where(prev.want),...steps,
          ...blocked.map(x=>'Blocked — '+x),'Saved description only. The pending plan is unchanged.'].join('\n'));
      }
      const stable=(...targets)=>{
        if(!valid())return false;
        const st=env.chartState();
        if(!st||st.ready===false)return false;
        return targets.every(w=>{
          if(st.activeChart!==w.fromPanel)return false;
          const cx=env.drawingChart({...st,activeChart:w.panel});
          return cx&&cx.market()===w.now0.market&&cx.interval()===w.now0.frame&&!!cx.replay?.()===w.replay;
        });
      };
      const changed=()=>say(false,'The chart or preview changed. I haven’t restored an earlier version.');
      if(omitted){
        if(!d.excluded||d.base)return say(false,'No smaller preview with omitted steps is active.');
        if(!stable(original)||!reviewChartMatches(env,d))return changed();
        const {full,keep,reasons}=d.excluded;
        const missing=full.items.map((_,i)=>i).filter(i=>!keep.includes(i));
        const choice=omitted.selection===undefined?{ids:missing}:omissionSelection(omitted.selection,full,missing);
        const wanted=choice.ids;
        if(!wanted?.length){
          if(omitted.add)holdCorrection(d);
          return say(false,(choice.error||'Choose omitted calculations by original number.')+' Available numbers • '+missing.map(i=>i+1).join(', ')+
            '. Nothing changed.'+(omitted.add?' Say “keep current steps” before approving or trying again.':''));
        }
        const previous=omissionChecks.get(d);
        const recent=previous&&previous.source===original&&env.now()>=previous.at&&env.now()-previous.at<120000;
        const row=(i,work)=>{
          const status=work?.parts[i];
          return 'Omitted '+(i+1)+' • '+title(full.items[i])+' — '+reasons[i]+(status?' → '+(status.blocked||'ready in the full plan'):'');
        };
        const dependency=ids=>{
          if(![...keep,...ids].some(i=>full.items[i].kind==='confluence'))return '';
          const required=missing.filter(i=>!ids.includes(i)&&full.items[i].kind!=='confluence');
          return required.length?'The overlap needs the original calculation set. Still missing • '+required.map(i=>(i+1)+' '+title(full.items[i])).join(', ')+'.':'';
        };
        const list=work=>{
          const needed=dependency(wanted),targets=needed?missing:wanted;
          const group=targets.length>1?'steps '+targets.map(i=>i+1).join(', '):'step '+(targets[0]+1);
          return [...wanted.map(i=>row(i,work)),needed,'Original calculation numbers stay fixed. Say “restore omitted '+group+'” for a new preview. Nothing applied.'].filter(Boolean).join('\n');
        };
        if(!omitted.check&&!omitted.add)return say(true,list(recent?previous.work:null));
        if(unresolvedSteps.has(d)&&omitted.add)return say(false,correctionHold);
        const hold=reason=>{
          if(omitted.add)holdCorrection(d);
          return say(false,reason+' Your smaller preview is unchanged.'+(omitted.add?' Say “keep current steps” before approving it.':''));
        };
        const read=async spec=>{
          const w=await workOut(env,spec);
          if(!stable(original)||!reviewChartMatches(env,d)||!w.error&&!stable(w))return {reply:changed()};
          if(w.error)return {reply:hold(w.error)};
          return {w};
        };
        let ids=wanted,complete;
        if(omitted.check||omitted.bulk){
          omissionChecks.delete(d);
          const {w,reply}=await read(clone(full));
          if(reply)return reply;
          omissionChecks.set(d,{source:original,work:w,at:env.now()});
          if(omitted.check)return say(true,list(w)+'\nSay “preview ready omitted steps” to bring available calculations back.');
          ids=missing.filter(i=>!w.parts[i].blocked);
          if(ids.length===missing.length)complete=w;
          if(keep.length+ids.length!==full.items.length)ids=ids.filter(i=>full.items[i].kind!=='confluence');
          if(!ids.length)return hold('No omitted calculations can be restored yet.');
        }
        const retained=[...keep,...ids].sort((a,b)=>a-b);
        const spec=clone(full);
        spec.items=spec.items.filter((_,i)=>retained.includes(i));
        if(spec.items.length<full.items.length&&spec.items.some(it=>it.kind==='confluence'))
          return hold(dependency(ids)||'Restore all original sources before including their overlap.');
        const {w,reply}=complete?{w:complete}:await read(spec);
        if(reply)return reply;
        const blocked=w.parts.flatMap((p,i)=>p.blocked?['Calculation '+(retained[i]+1)+' '+title(p.it)+' is unavailable — '+p.blocked+'.']:[]);
        if(blocked.length)return hold(blocked.join(' ')+' No calculations were added.');
        const offset=Number(!!w.switchPanel)+Number(!w.same);
        const said=ids.map(i=>'omitted '+(i+1)+' → step '+(offset+retained.indexOf(i)+1)+' '+title(full.items[i]));
        said.push('say “undo” for the smaller preview');
        const next={spec,work:w,notes:d.notes,savedChoice:d.savedChoice,explain:d.explain,said,print:print(w),at:env.now(),can:true,future:[],
          excluded:retained.length<full.items.length?{full,keep:retained,reasons}:null};
        const text=describe(w,next);
        s.past=versions.slice(Math.max(0,at-19),at+1);s.draft=next;s.at=next.at;
        return say(true,text);
      }
      if(status||retry||trim){
        if(!stable(original))return say(false,'The chart changed. Ask for a new preview first.');
        const ready=original.parts.filter(p=>!p.blocked),blocked=original.parts.filter(p=>p.blocked);
        if(status||!blocked.length&&!choice){
          const offset=Number(!!original.switchPanel)+Number(!original.same);
          return say(true,['Last preview on '+where(original.want)+' — '+ready.length+' ready, '+blocked.length+' blocked.',
            ...ready.map((p,i)=>(offset+i+1)+'. '+title(p.it)),
            ...blocked.map(p=>'Blocked — '+title(p.it)+': '+p.blocked),
            blocked.length?'Say “retry blocked steps” to refresh the preview. Ask “what would unblock this plan?” for the saved input details.':'All steps were available.'].join('\n'));
        }
        if(choice?.scope==='map')return reviewChartMatches(env,d)?say(true,scopedSelection(original,'map').summary+'\nSaved preview only. Nothing applied.'):changed();
        if(choice?.prior&&(comparisonFocus.get(d)!==choice.prior||choice.prior.work!==original||env.now()<choice.prior.at||env.now()-choice.prior.at>=120000)){
          comparisonFocus.delete(d);
          if(!choice.read)holdCorrection(d);
          return say(false,'That comparison expired. Ask “show similar steps” for a current list.'+(choice.read?'':' '+correctionHold));
        }
        if(choice?.edit){
          if(!reviewChartMatches(env,d))return changed();
          const {prior,edit}=choice,pair=prior.pair;
          let batch=edit.op==='batch'?edit:['retry','held','repair'].includes(edit.op)?prior.batch:null;
          const active=()=>valid()&&comparisonFocus.get(d)===prior&&reviewChartMatches(env,d)&&env.now()>=prior.at&&env.now()-prior.at<120000;
          const reply=(ok,message,draft=d,trial=null,failed=draft===d&&prior.failed,pending=null)=>{
            const result=say(ok,message);
            comparisonFocus.set(draft,{pair,index:prior.index,at:prior.at,work:draft.work,prompt:result.text.slice(0,5000),trial,failed,batch:pending});
            return result;
          };
          const reject=message=>{
            if(!edit.read)holdCorrection(d);
            const held=batch&&pair?batch:null;
            return reply(false,message+' Preview unchanged.'+(!edit.read?' '+correctionHold:'')+
              (held?'\nNo part was applied. Held changes\n'+describePairBatch(held)+'\nSay “replace pair change 1 with first period 15” or give the full correction again.':''),
              d,null,prior.failed||!edit.read,held);
          };
          if(unresolvedSteps.has(d)&&!prior.failed&&edit.op!=='review')return say(false,correctionHold);
          if(!pair||pair.some(i=>!original.parts[i]||original.parts[i].blocked))return reject('Choose a specific pair first.');
          if(edit.op==='invalid')return reject('Use at most eight changes at once.');
          if(['held','repair','retry'].includes(edit.op)&&!batch)return reject('No pending group of pair changes.');
          if(edit.op==='held')return reply(true,'Held pair changes\n'+describePairBatch(batch)+'\nThe preview is unchanged.',d,null,prior.failed,batch);
          if(edit.op==='repair'){
            const edits=batch.edits.slice(),old=edits[edit.index];
            if(!old)return reject('Choose a change from 1 to '+edits.length+'.');
            if(!edit.replacement){
              if(edits.length===1)return reject('That would leave no edits. Say “keep current steps” to discard this correction.');
              edits.splice(edit.index,1);
            }else if(old.op==='set'&&/^[a-z0-9]{1,8}$/.test(edit.replacement)){
              edits[edit.index]={...old,value:edit.replacement};
            }else{
              const patch=pairBatch('for this pair, '+edit.replacement,false);
              if(patch?.edits?.length!==1||patch.edits[0].op==='invalid')return reject('Give one replacement, including its side and setting.');
              edits[edit.index]=patch.edits[0];
            }
            batch={...batch,edits};
          }
          const record=d.pairEdit?.pair.every((i,j)=>i===pair[j])?d.pairEdit:null;
          if(edit.op==='review'){
            if(prior.batch)return reply(true,'Held pair changes\n'+describePairBatch(prior.batch)+'\nThe preview is unchanged.',d,null,prior.failed,prior.batch);
            const details=prior.trial?.details||record?.details;
            return reply(!!details,details?details+'\n'+(prior.trial?'Alternative only. Say “use that pair edit” to recalculate it.':'Preview only. Say “undo pair edit” to restore both steps.'):'No edit is recorded for this pair.',d,prior.trial);
          }
          if(d.base)return reject('This changes a plan already on the chart. Use a new preview first.');
          const undoPair=edit.op==='undo';
          if(undoPair&&(!record||s.past.at(-1)?.spec!==record.before))return reject('The latest change is not an edit to this pair.');
          if(edit.op==='use'&&!prior.trial)return reject('There is no pending alternative for this pair.');
          const request=edit.op==='use'?prior.trial.request:batch||edit;
          if(request.edits)batch=request;
          const change=undoPair?{spec:clone(record.before),notes:['Restore the previous pair settings'],changed:pair}:changePair(d,pair,request);
          if(change.error)return reject(change.error);
          const w=await workOut(env,change.spec);
          if(!active()||!stable(original)||!w.error&&!stable(w))return changed();
          if(w.error)return reject(w.error);
          if(w.panel!==original.panel||w.want.market!==original.want.market||w.want.frame!==original.want.frame||w.replay!==original.replay)return changed();
          const mismatch=w.parts.findIndex((p,i)=>!!p.blocked!==!!original.parts[i].blocked);
          if(mismatch>=0){
            const p=w.parts[mismatch];
            return reject(title(p.it)+(p.blocked?' is unavailable · '+p.blocked+'.':' became available and would change the numbered plan. Refresh first.'));
          }
          for(const i of change.changed){
            const p=w.parts[i];
            if(p.it.kind==='zone'&&['demand','supply'].some(side=>
              [side,'both'].includes(p.it.side)&&(p.proof||[]).filter(x=>x.side===side).length<(p.it.count||1)))
              return reject('Not all requested zones were found on the new settings.');
            if(p.it.kind==='sr'&&['support','resistance'].some(side=>[side,'both'].includes(p.it.side)&&
              (p.levels||[]).filter(x=>x.name.endsWith(side)).length<(p.it.count||1)))
              return reject('Not all requested support or resistance levels were found on the new settings.');
          }
          const details=pairConsequences(original,w,pair,change.notes);
          if(edit.read)return reply(true,'Alternative only. The preview is unchanged.\n'+details+
            (undoPair?'\nSay “undo pair edit” to restore the previous settings.':'\nSay “use that pair edit” to recalculate a new preview.'),d,undoPair?null:{request,details});
          const excluded=d.excluded&&clone(d.excluded);
          if(excluded)for(const i of change.changed)excluded.full.items[excluded.keep[i]]=clone(change.spec.items[i]);
          const next={spec:change.spec,work:w,notes:d.notes,explain:d.explain,savedChoice:d.savedChoice,excluded,
            said:[...change.notes,...(batch?['all changes share one undo']:[]),undoPair?'pair edit undone':'say “show pair consequences” or “undo pair edit”'],
            print:print(w),at:env.now(),can:true,future:undoPair?versions.slice(at):[],
            pairEdit:undoPair?null:{pair,before:d.spec,details}};
          const message=describe(w,next);
          s.past=undoPair?versions.slice(0,at-1):versions.slice(Math.max(0,at-19),at+1);
          s.draft=next;s.at=next.at;
          return reply(true,message,next);
        }
        if(choice?.duplicates&&choice.read){
          if(!reviewChartMatches(env,d))return changed();
          const info=duplicateSelection(original,choice);
          const reply=info.error?say(false,info.error):say(true,info.summary+'. Saved preview only. Nothing applied.');
          if(info.focus){
            const samePair=info.focus.pair?.every((i,j)=>i===choice.prior?.pair?.[j]);
            comparisonFocus.set(d,{...info.focus,work:original,at:choice.prior?.at??env.now(),prompt:reply.text.slice(0,5000),
              trial:samePair?choice.prior?.trial:null,batch:samePair?choice.prior?.batch:null,failed:samePair&&choice.prior?.failed});
          }
          else comparisonFocus.delete(d);
          return reply;
        }
        if(trim&&d.base)return say(false,'This edits an existing plan. Review each change before removing steps.');
        if(trim&&!ready.length)return say(false,'No steps are ready. Try “retry blocked steps” when the data is available.');
        let selection;
        if(choice){
          if(!reviewChartMatches(env,d))return changed();
          const held=scopeHolds.get(d);
          const recovering=unresolvedSteps.has(d)&&held?.work===original&&env.now()>=held.at&&env.now()-held.at<120000;
          if(choice.repair&&!recovering)return say(false,'No recent held selection for this preview. Ask “show plan scope” before choosing steps.');
          if(unresolvedSteps.has(d)&&!(recovering&&(choice.scope||choice.repair)))return say(false,correctionHold);
          selection=choice.repair?repairSelection(original,held,choice):independentSelection(d,choice);
          if(selection.error){
            if(choice.duplicates){holdCorrection(d);return say(false,selection.error+' '+correctionHold);}
            if((choice.scope||choice.repair)&&!choice.read){
              unresolvedSteps.add(d);
              if(choice.scope||selection.requested)scopeHolds.set(d,{work:original,at:recovering?held.at:env.now(),ids:selection.requested,reason:selection.error});
              return say(false,selection.error+' Ask “which steps were valid?” or give a corrected selection. Say “keep current steps” to retain the existing preview before approving.');
            }
            return say(false,selection.error);
          }
          if(choice.read||selection.unchanged&&!recovering)return say(true,selection.summary+'. Preview unchanged. Nothing applied.'+(recovering&&choice.repair!=='review'?' Approval is still paused.':''));
        }
        const spec=clone(d.spec);
        if(trim)spec.items=spec.items.filter((_,i)=>selection?selection.included.has(i):!original.parts[i].blocked);
        const w=await workOut(env,spec);
        if(!stable(original)||choice&&!reviewChartMatches(env,d))return changed();
        const changedScope=choice?.scope?.endsWith(' steps')&&!w.error&&!scopedSelection(w,choice.scope).unchanged;
        const retained=choice?.duplicates?original.parts.filter((_,i)=>selection.included.has(i)):null;
        const availabilityChanged=!w.error&&w.parts.some((p,i)=>retained?!!p.blocked!==!!retained[i]?.blocked:!!p.blocked);
        if(choice&&(w.error||changedScope||availabilityChanged)){
          holdCorrection(d);
          return say(false,(w.error||(changedScope?'The selected timeframe inputs changed.':retained?'Calculation availability changed.':'A selected calculation became unavailable.'))+' I kept the original preview. Say “keep current steps” to retain it or “retry blocked steps” to recalculate.');
        }
        if(w.error)return say(false,w.error+' The previous preview is unchanged.');
        if(!stable(w))return changed();
        if(trim&&!retained&&w.parts.some(p=>p.blocked))return say(false,'A ready step became unavailable. I kept the original preview. Say “retry blocked steps”.');
        const recovered=w.parts.filter((p,i)=>!p.blocked&&original.parts[i].blocked);
        const lost=retry?w.parts.filter((p,i)=>p.blocked&&!original.parts[i].blocked):[];
        if(retry)retriedPreviews.add(w);
        const said=selection?[selection.summary,'say “undo” to restore the full preview']:trim?['left out '+blocked.map(p=>title(p.it)).join(', ')]:
          [recovered.length?'now ready — '+recovered.map(p=>title(p.it)).join(', '):'no blocked steps recovered'];
        if(lost.length)said.push('newly blocked — '+lost.map(p=>title(p.it)).join(', '));
        const next={spec,work:w,base:d.base,savedChoice:d.savedChoice,notes:d.notes,said,print:print(w),at:env.now(),can:w.parts.some(p=>!p.blocked),future:trim?[]:d.future,beforeRefresh:trim?null:original};
        next.excluded=trim?narrowedSource(d,original.parts.flatMap((p,i)=>(selection?selection.included.has(i):!p.blocked)?[i]:[])):d.excluded;
        if(next.excluded?.keep.length===next.excluded?.full.items.length)next.excluded=null;
        const text=describe(w,next);
        if(trim)s.past=versions.slice(Math.max(0,at-19),at+1);
        s.draft=next;s.at=next.at;
        return say(true,text);
      }
      if(request){
        const i=historyStep(prev,request.step);
        if(i===undefined)return say(false,'Choose a numbered drawing or indicator in version '+(index+1)+'.');
        const source=prev.parts[i],label='Step '+request.step+' from version '+(index+1);
        if(request.read)return say(true,label+' on '+where(prev.want)+' — '+title(source.it)+'. '+source.lines.join(' ')+' Recorded preview only. Nothing changed.');
        if(!stable(original,prev))return changed();
        if(original.panel!==prev.panel||original.want.market!==prev.want.market||original.want.frame!==prev.want.frame||original.replay!==prev.replay)
          return say(false,'Those previews use different charts. Restore the full version to review it on its own chart.');
        const spec=clone(d.spec),append=request.destination===null;
        const j=append?spec.items.length:historyStep(original,request.destination);
        if(j===undefined)return say(false,'Choose a current drawing or indicator number. Say “add step '+request.step+' from version '+(index+1)+'” to append it.');
        const item=clone(target.spec.items[i]);
        if(['day','week'].includes(item.kind)&&target.spec.dayOf!==d.spec.dayOf)
          return say(false,'These versions use different daily boundaries. Restore the full version to keep its day settings.');
        if(item.kind==='zone'&&!item.look&&target.spec.look!==d.spec.look){
          if(!target.spec.look)return say(false,'The current plan would change that zone’s lookback. Restore its full version to keep its original scope.');
          item.look=target.spec.look;
        }
        if(spec.items.some(x=>title(x)===title(item)))return say(false,title(item)+' is already in the current preview.');
        const said=[label+' · '+(append?'added '+title(item):'replaced '+title(spec.items[j])+' with '+title(item))];
        spec.items[j]=item;
        // Recompute the specification, never reuse historical coordinates or indicator values.
        const w=await workOut(env,spec);
        if(!stable(original,prev))return changed();
        if(w.error)return say(false,w.error+' Your current preview is unchanged.');
        if(!stable(w))return changed();
        const unavailable=w.parts.find((p,k)=>p.blocked&&(k===j||!original.parts[k]?.blocked));
        if(unavailable)return say(false,title(unavailable.it)+' is unavailable — '+unavailable.blocked+'. The current preview is unchanged.');
        const next={spec,work:w,base:d.base,savedChoice:d.savedChoice,notes:d.notes,said,print:print(w),at:env.now(),can:true};
        const text=describe(w,next);
        s.past=versions.slice(Math.max(0,at-19),at+1);s.draft=next;s.at=next.at;
        return say(true,text);
      }
      if(!refresh&&!stable(original,prev))return changed();
      const w=await workOut(env,target.spec);
      if(!valid()||!refresh&&!stable(original,prev))return changed();
      if(w.error)return say(false,w.error+' Your current preview and history are kept.');
      if(!stable(w))return changed();
      const next={...target,work:w,print:print(w),at:env.now(),can:w.parts.some(p=>!p.blocked),beforeRefresh:refresh?original:null,
        future:versions.slice(index+1),said:refresh?null:['restored version '+(index+1)+' using current chart data']};
      const text=describe(w,next);
      s.past=versions.slice(0,index);s.draft=next;s.at=next.at;
      return say(true,text);
    };
  }
  async function preview(env,draft,guard,stillSelected){
    if(draft.after?.savedChoice)draft.savedChoice=draft.after.savedChoice;
    if(draft.savedChoice&&!sameSavedChoice(env,draft.savedChoice))return say(false,'The chart or saved plan changed. Request a fresh preview.');
    const s=state(env),w=await workOut(env,draft.spec);
    if(draft.savedChoice&&!sameSavedChoice(env,draft.savedChoice))return say(false,'The chart or saved plan changed during the preview. Nothing drawn.');
    if(stillSelected&&(!stillSelected()||s.draft||s.paused||s.asking))
      return say(false,'The comparison or pending plan changed. I did not replace it.');
    if(guard&&(!guard()||!w.error&&(w.panel!==draft.after.work.panel||w.replay!==draft.after.work.replay||w.now0.market!==draft.after.work.now0.market||w.now0.frame!==draft.after.work.now0.frame||w.switchPanel!==draft.after.work.switchPanel)))
      return say(false,'The chart or preview changed. Review the plan before editing a numbered step.');
    if(draft.rangeGuard){
      const {i,start,end,stamp}=draft.rangeGuard;
      const sample=!w.error&&rangeSamples.get(w.parts[i]?.shapes?.[0]);
      if(!sample||sample.bars.length<start||rangeStamp(sample.bars,start,end)!==stamp){
        holdCorrection(draft.after);
        return say(false,'The recorded box candles changed. Refresh the preview before fitting the box. '+correctionHold);
      }
      delete draft.rangeGuard;
    }
    if(draft.calculationIds){
      const ids=draft.calculationIds;
      const blocked=w.error||w.parts.filter((p,i)=>p.blocked&&(ids.includes(i)||!draft.after.work.parts[draft.calculationOrigins?.[i]??i]?.blocked||p.it.kind==='confluence'))
        .map(p=>title(p.it)+' — '+p.blocked).join('\n');
      const short=!blocked&&draft.zoneCounts?.find(({i,count})=>(w.parts[i].proof?.length||0)<count);
      if(short){
        holdCorrection(draft.after);
        return say(false,'Only '+(w.parts[short.i].proof?.length||0)+' of '+short.count+' '+short.side+' zones qualified. No replacements made. '+correctionHold);
      }
      delete draft.zoneCounts;
      if(blocked){
        holdCorrection(draft.after);
        return say(false,blocked+'\nNo replacements made. '+correctionHold);
      }
      delete draft.calculationIds;
      delete draft.calculationOrigins;
    }
    if(w.error)return say(false,w.error+(s.draft?' Your earlier plan is kept.':''));
    if(s.draft?.work&&s.draft!==draft&&draft.after===s.draft)s.past.push(versionOf(s.draft));else s.past=[];
    if(draft.after?.explain)draft.explain=true;
    delete draft.after;
    delete draft.future;
    if(s.past.length>20)s.past.shift();
    draft.work=w;draft.print=print(w);draft.at=env.now();draft.can=w.parts.some(p=>!p.blocked);s.draft=draft;s.asking=null;s.near=true;s.at=env.now();
    let text=describe(w,draft);
    if(s.past.length>=2&&(env.previewHintsAllowed?env.previewHintsAllowed()===true:learningAllowed(env)&&store(env).learn!==false)){
      const repeated=revisionPatterns([...s.past,draft]);
      const newest=repeated.find(([,changes])=>changes.length===2&&changes.at(-1).to===s.past.length+1);
      if(newest){
        s.revisionFocus={draft,work:w,at:env.now(),group:repeated.indexOf(newest),edit:null,hint:true,chart:reviewPosition(env,draft)};
        text+='\n'+newest[0]+' changed twice in this preview. Ask “what do I keep changing?” to review the edits.';
      }
    }
    return say(true,text);
  }
  const objects=w=>w.parts.filter(p=>!p.blocked).map(p=>({source:w.source,title:title(p.it),kind:p.it.kind,signal:p.it.kind==='signal'?p.it:null,frame:p.it.frame||w.want.frame,shapes:p.shapes||[],inds:p.inds||[],code:p.code||null,marks:p.marks||null,key:JSON.stringify([title(p.it),(p.shapes||[]).map(s=>[s.type,s.t1,s.p1,s.type==='r'&&(p.it.kind==='zone'||p.it.kind==='mtf')?0:s.t2,s.p2,s.price,s.text]),p.inds,p.code?.code])}));
  function steps(from,to,w){
    const keep=new Set(to.map(x=>x.key)),have=new Set(from.map(x=>x.key)),L=[];
    if(w?.switchPanel)L.push({do:'panel',n:w.switchPanel,name:'go to panel '+w.switchPanel});
    if(w&&!w.same)L.push({do:'chart',k:w.want.market,tf:w.want.frame,name:'open '+where(w.want)});
    for(const x of from)if(!keep.has(x.key))L.push({do:'drop',x,name:'take off '+x.title});
    for(const x of to)if(!have.has(x.key))L.push({do:'draw',x,name:x.title});
    return L;
  }
  const onChart=(env,want,panel)=>{const st=env.chartState?.();if(!st||st.ready===false)return 'The chart is still loading.';if(panel&&st.activeChart!==panel)return 'Panel '+st.activeChart+' is selected now, not panel '+panel+'.';if(st.market!==want.market||st.frame!==want.frame)return 'The chart now shows '+where(st)+', not '+where(want)+'.';return '';};
  async function takeOff(env,k,x){
    const kept=[];
    if(x.stored?.length){const r=await env.desk({do:'shapes',k,add:[],drop:x.stored});if(r.kept)kept.push(r.kept+(r.kept===1?' drawing':' drawings')+' of '+x.title+' you changed or locked');}
    if(x.script)await env.desk({do:'unscript',id:x.script,code:x.code?.code});
    const own=(x.inds||[]).filter(i=>i.own);if(own.length)await env.desk({do:'unind',list:own.map(({t,n})=>({t,n}))});
    return kept;
  }
  async function drawOne(env,k,x,job){
    const out={...clone(x),stored:[],inds:x.inds.map(i=>({...i,own:false}))};
    delete out.script;
    const addShapes=async add=>{
      const r=await env.desk({do:'shapes',k,add,drop:[]});
      if(!Array.isArray(r?.added))throw Error('Missing drawing confirmation');
      out.stored.push(...r.added);
      if(r.added.length!==add.length)throw Object.assign(Error('only '+r.added.length+' of '+add.length+' drawings appeared'),{plain:true});
    };
    try{
      if(x.shapes.length)await addShapes(x.shapes);
      for(const i of out.inds){
        const text=await env.desk({do:'ind',list:[{t:i.t,...(i.n?{n:i.n}:{})}]});
        if(typeof text!=='string'||!text.trim())throw Error('Missing indicator confirmation');
        if(/left out|out of its range/i.test(text))throw Object.assign(Error(text),{plain:true});
        i.own=!/already on/i.test(text);
      }
      if(x.code){if(env.deskCan?.('script')){
          const script=await env.desk({do:'script',name:x.code.name,code:x.code.code});
          if(!script?.id)throw Error('Missing signal confirmation');
          out.script=script;
        }
        else{const M=(x.marks||[]).slice(-30).map(m=>({type:m.dir==='up'?'arrowup':'arrowdown',t1:m.time,p1:m.price,col:m.dir==='up'?'up':'dn'}));if(M.length)await addShapes(M);}}
      return out;
    }catch(e){
      try{
        if(job&&onChart(env,job.want,job.panel))job.pending=out;
        else await takeOff(env,k,out);
      }
      catch{if(job)job.pending=out;}
      throw e;
    }
  }
  function actionList(j,scope='all'){
    const lines=[];
    j.steps.forEach((x,i)=>{
      const skipped=j.skipped?.includes(i);
      const state=i<j.i?skipped?'Skipped':'Completed':i>j.i?'Waiting':j.failure?'Stopped':'Next';
      if(scope==='done'&&(i>=j.i||skipped)||scope==='left'&&i<j.i||scope==='skipped'&&!skipped)return;
      lines.push((i+1)+'. '+state+' — '+x.name);
    });
    return lines.join('\n')||({done:'No completed actions.',left:'No actions left.',skipped:'No skipped actions.'}[scope]||'No chart changes needed.');
  }
  function pauseAfter(env,j){
    const s=state(env);
    if(!j.evidence&&j.steps[j.i].do!=='chart')j.evidence=previewChart(env)?.key;
    s.paused=j;s.near=true;s.at=env.now();
    return say(true,'Paused after action '+j.i+' of '+j.steps.length+' — '+j.said.at(-1)+'.\nNext — '+
      j.steps[j.i].name+'. Say “next step” for one action, “continue all” for the rest, or “undo”.'+
      (j.steps.length-j.i>2?'\nYou can also say “run the next two steps” or “show remaining steps”.':'')+
      (j.steps.length-j.i>=2&&j.steps.slice(j.i).every(x=>x.do==='draw')?'\nSay “defer step '+(j.i+1)+'” to preview a different order.':''));
  }
  function pauseQuestion(q,j,s){
    const text=q.replace(/^(?:please |can you |could you )+/,'').replace(/[?!.]+$/,'');
    const detail=/^(?:explain|describe|what happens (?:at|in)|what is|what's|why do we need) (?:the )?(?:(next|last|current) (?:step|action)|(?:step|action) (\d{1,2}))$/.exec(text);
    if(detail){
      const i=detail[1]?(detail[1]==='last'?j.steps.length-1:j.i):Number(detail[2])-1,x=j.steps[i];
      if(!x)return 'Choose an action from 1 to '+j.steps.length+'.';
      const state=j.skipped?.includes(i)?'Skipped':i<j.i?'Completed':i>j.i?'Waiting':j.failure?'Stopped':'Next';
      const lines=['Action '+(i+1)+' of '+j.steps.length+' — '+x.name+' ('+state+').'];
      if(j.undoing)lines.push('This describes the original order. Undo is incomplete.');
      if(x.do==='panel'||x.do==='chart')lines.push('This selects the intended chart before I change any drawings. It must stay first.');
      else if(x.do==='drop')lines.push('This removes the previous item before applying the revised plan. Edited or locked drawings can stay.');
      else{
        const matches=j.work.parts.filter(p=>!p.blocked&&title(p.it)===x.x.title);
        if(matches.length===1&&!j.skipped?.includes(i)){
          const p=matches[0];
          lines.push('From the approved preview on '+where(j.want)+' — '+p.lines.join(' '));
          if(HOW[p.it.kind])lines.push(HOW[p.it.kind]);
        }
      }
      if(i===j.i&&j.failure)lines.push(j.failure);
      return lines.join('\n');
    }
    const scope=/^(?:(?:show|read|list)(?: me)? (?:the )?(?:execution order|action list|plan progress|remaining steps|completed steps|skipped steps)|which steps (?:are left|did you (?:complete|skip))|what (?:did you (?:finish|complete|skip)|have you (?:finished|completed|skipped)))$/.test(text);
    if(scope){
      const part=/skip/.test(text)?'skipped':/complet|finish/.test(text)?'done':/remaining|left/.test(text)?'left':'all';
      return 'Execution order on '+where(j.want)+(j.undoing?' before undo began. Undo is still incomplete.':'.')+'\n'+actionList(j,part);
    }
    if(/^(?:what (?:would|will|does) (?:an )?undo (?:do|change|remove|restore)|what happens if (?:i|we) undo)$/.test(text)){
      const before=j.linked?current(s)?.have||[]:[];
      const remove=j.have.filter(x=>!before.includes(x)&&(x.stored?.length||x.script?.own||x.inds?.some(i=>i.own))),restore=before.filter(x=>!j.have.includes(x));
      return [j.pending?'First I need to clean up the interrupted drawing.':'Undo would stop the remaining actions.',
        'Try to take back — '+(remove.map(x=>x.title).join(', ')||'nothing')+'. Edited or locked drawings may stay.',
        'Restore — '+(restore.map(x=>x.title).join(', ')||'nothing')+'.',
        'Panel and market switches stay in place. Nothing changed just now.'].join('\n');
    }
    if(/^(?:what happens if (?:i|we) cancel|what (?:would|will) (?:stay|remain) if (?:i|we) cancel)$/.test(text)){
      if(j.undoing||j.pending)return 'Cleanup is incomplete. Say “undo” to finish reversing the plan.';
      return 'Cancelling would stop the remaining actions. Recorded items left on the chart — '+(j.have.map(x=>x.title).join(', ')||'none from this plan')+'. Nothing changed just now.';
    }
    if(!j.undoing&&/^(?:what(?:'s| is) next|what (?:would|will) you (?:do|try) next|what happens if (?:i|we) (?:continue|resume))$/.test(text))
      return (j.pending?'First retry cleanup. ':'')+'Action '+(j.i+1)+' of '+j.steps.length+' — '+j.steps[j.i].name+
        '. '+(j.single?'“Continue” runs one action at a time.':'“Continue” runs the remaining actions until completion or another interruption.')+' Nothing changed.';
    return null;
  }
  const controlNames={panel:'panel selection',charts:'market and timeframe switching',ind:'indicators',shapes:'drawing tools',script:'signal scripts',unind:'indicator removal',unscript:'script removal'};
  function actionControls(step){
    if(step.do==='chart')return ['charts'];
    if(step.do==='panel')return ['panel'];
    const x=step.x;
    if(step.do==='drop')return [x.stored?.length&&'shapes',x.script&&'unscript',x.inds?.some(i=>i.own)&&'unind'].filter(Boolean);
    return [x.shapes?.length&&'shapes',x.inds?.length&&'ind',x.code&&'script'].filter(Boolean);
  }
  function missingControls(env,j,end){
    if(typeof env.desk!=='function')return 'Chart controls are disconnected. Reconnect the page before continuing.';
    // Older adapters can perform actions without advertising every capability.
    // A control advertised at approval must still be available on resumption.
    for(let i=j.i;i<end;i++){
      const missing=actionControls(j.steps[i]).filter(k=>j.controls?.has(k)&&!env.deskCan?.(k));
      if(missing.length)return 'Action '+(i+1)+' needs '+missing.map(k=>controlNames[k]).join(' and ')+'. Reconnect those controls first.';
    }
    return '';
  }
  function resumeTarget(env,j){
    const x=j.steps[j.i],st=env.chartState?.();
    if(!st||st.ready===false)return 'The chart is still loading. Wait for it to finish.';
    if(st.layout&&j.panel>st.layout)return 'Panel '+j.panel+' is missing from this layout. Restore the layout before continuing.';
    if(x.do==='panel'||x.do==='chart'){
      if(x.do==='panel'&&st.activeChart!==j.work.fromPanel)
        return 'Panel selection changed. Return to panel '+j.work.fromPanel+' before retrying the switch.';
      if(x.do==='chart'){
        const bad=onChart(env,j.work.now0,j.panel);
        if(bad)return bad+' Check whether the switch already happened. I won’t repeat it on a different chart.';
      }
      const target=env.drawingChart?.({...st,activeChart:j.panel});
      if(!target||target.market()!==j.work.now0.market||target.interval()!==j.work.now0.frame||!!target.replay?.()!==j.work.replay)
        return 'Panel '+j.panel+' changed since approval. Check its market, timeframe and replay mode, then request a new preview.';
      return '';
    }
    const bad=onChart(env,j.want,j.panel);
    if(bad)return bad+' Return to the original chart first.';
    const view=previewChart(env);
    if(!view)return 'I can’t verify the closed candles. Wait until the chart has loaded and check again.';
    if(view.replay!==j.work.replay)return 'Replay mode changed. Return to the approved chart mode or request a new preview.';
    if(!j.evidence||view.key!==j.evidence)return 'The chart or candles changed. Undo the unfinished plan and request a new preview.';
    return '';
  }
  // Failed calls can leave partial effects. Keep a bounded summary with
  // the in-memory action rather than recording page errors in user memory.
  const failureNotes=new WeakMap();
  function rememberStop(step,job,message){
    const last=failureNotes.get(step);
    const label=job.pending?'cleanup pending':/candles changed/i.test(message)?'changed candles':
      /reconnect|disconnected/i.test(message)?'disconnected control':
      /still loading|page busy|not ready/i.test(message)?'page not ready':
      /panel|chart changed/i.test(message)?'chart selection':'unconfirmed action';
    const same=last&&job.failure===message&&last.label===label;
    failureNotes.set(step,{label,first:last?.first||label,previous:last?.label,
      consecutive:same?last.consecutive+1:1,changed:!!last&&!same});
  }
  function stoppedActions(env,j,query){
    const rows=j.steps.map((step,i)=>({step,i,count:j.stops?.get(step)||0,note:failureNotes.get(step)}));
    const history=rows.filter(r=>r.count&&(!query.repeated||r.count>1));
    if(query.repeated&&!history.length)return say(true,'No action has failed more than once in this plan. Nothing ran.');
    if(!history.length)return say(true,'No failed attempts are recorded for this plan. The pause itself is not a failed action.');
    const selected=query.step!=null?rows[query.step-1]:history.at(-1);
    if(!selected?.count)return say(false,'Choose a stopped action from '+history.map(r=>r.i+1).join(', ')+'. Nothing ran.');
    const {step,i,count,note}=selected;
    const summary=r=>'Action '+(r.i+1)+' • '+r.step.name+' • '+r.count+' failed attempt'+(r.count===1?'':'s')+
      (r.i===j.i?', still stopped':j.skipped?.includes(r.i)?', skipped after stopping':', later completed')+'.';
    const lines=query.history?history.map(summary):[summary(selected)];
    if(note){
      lines.push('First report • '+note.first+'. Latest • '+note.label+'.');
      if(note.changed)lines.push('The report changed since the previous attempt ('+note.previous+').');
      if(note.consecutive>1)lines.push('Same report '+note.consecutive+' times in a row. This does not establish the cause.');
    }
    const controls=actionControls(step);
    const related=rows.filter(r=>r.i>i&&r.i>=j.i&&actionControls(r.step).some(k=>controls.includes(k)));
    if(controls.length)lines.push('Controls • '+controls.map(k=>controlNames[k]).join(', ')+'.');
    if(related.length)lines.push('Remaining actions sharing a control • '+related.map(r=>'action '+(r.i+1)).join(', ')+'. Shared controls alone cannot predict a failure.');
    if(i===j.i){
      const issue=resumeTarget(env,j)||missingControls(env,j,j.i+1);
      if(issue)lines.push(issue);
      if(j.pending)lines.push('Cleanup remains incomplete. Check for leftovers before continuing.');
      else if(!issue){
        lines.push('Check the chart for a partial change before retrying.');
        if(count>1)lines.push('Avoid repeating the full plan. Review what is already visible or say “undo” to reverse recorded changes.');
        else lines.push('If nothing was applied, say “next step” to retry only this action.');
      }
    }
    return say(true,lines.concat('Nothing ran during this review.').join('\n'));
  }
  // Edits to paused work are a second, scoped proposal. Never regenerate
  // the completed prefix or give its approval to a replacement calculation.
  function pendingCorrection(raw,draft){
    if(typeof raw!=='string'||raw.length>160||/[\r\n]/.test(raw))return null;
    const q=raw.toLowerCase().trim().replace(/\s+/g,' ').replace(/^please /,'').replace(/[.!]+$/,'');
    if(/^(?:approve|accept|apply) (?:the )?(?:pending|paused|remaining) (?:step |action )?correction$/.test(q))return {op:'approve'};
    if(/^(?:discard|cancel|reject) (?:the )?(?:pending|paused|remaining) (?:step |action )?correction$/.test(q))return {op:'discard'};
    if(/^(?:show|review|repeat|explain) (?:the )?(?:pending|paused|remaining) (?:step |action )?correction\??$/.test(q))return {op:'show'};
    if(draft&&/^(?:what stays the same|which actions would change|what would change in the queue)\??$/.test(q))return {op:'show'};
    if(draft){
      if(/^(?:show (?:me )?(?:the )?before and after|compare (?:the )?correction (?:with|to) (?:the )?(?:approved|original) (?:step|action)|how would (?:that|the correction) change (?:the )?(?:value|box|reading))\??$/.test(q))return {op:'before'};
      if(/^(?:compare (?:it |that )?(?:with|to) (?:the )?previous correction|compare (?:the )?last two corrections)\??$/.test(q))return {op:'previous'};
      if(/^(?:show|list|review) (?:my |the )?(?:pending )?correction history\??$/.test(q))return {op:'history'};
      if(/^(?:how long (?:is left|do i have) (?:to approve|on) (?:this |that |the )?correction|when does (?:the |this )?correction expire)\??$/.test(q))return {op:'time'};
      const history=/^(undo|redo) (?:my |the |that )?(?:last |pending )?correction(?: edit)?$/.exec(q);
      if(history)return {op:history[1]};
      if(/^(?:restore|return to) (?:my |the )?first correction$/.test(q))return {op:'first'};
      if(/^(?:use|choose|adopt) (?:the |that )?(?:alternative|trial) (?:correction|setting)$/.test(q))return {op:'adopt'};
      if(/^(?:discard|cancel|drop) (?:the |that |this )?correction$/.test(q))return {op:'discard'};
      if(/^(?:undo|cancel|discard|no|nope|cancel that|undo that|discard that|undo it|never ?mind)$/.test(q))return {op:'clarify'};
      const adjust=/^(?:make (?:it|that) )?(\d{1,4})(?: periods?| bars?| candles?)? (longer|shorter)$/.exec(q);
      if(adjust)return {op:'edit',follow:true,n:draft.n,count:draft.cmd.count+Number(adjust[1])*(adjust[2]==='longer'?1:-1)};
      const family=/^(?:keep (?:the |that )?(?:period|length) (?:but |and )?)?(?:switch|change) (?:it |that )?to (ema|sma|wma|hma)$/.exec(q);
      if(family)return {op:'edit',follow:true,n:draft.n,count:draft.cmd.count,type:family[1]};
    }
    const edit=/^(?:preview |what if (?:i|we) )?(?:change|replace|correct|make|set) (?:the )?(?:pending |remaining )?(?:(?:action|step) ([a-z]+|\d{1,2})|next (?:action|step)) (?:to |with )?(.+?)\??$/.exec(q);
    const follow=draft&&/^(?:make (?:that|it)|i meant|use|set (?:the )?(?:period|length) to) (.+?)(?: instead)?\??$/.exec(q);
    const trial=draft&&/^(?:what (?:about|if (?:we used|i used|it were))|compare with|preview instead) (.+?)\??$/.exec(q);
    if(!edit&&!follow&&!trial)return null;
    const n=edit?edit[1]?Number(edit[1])||stepWords.indexOf(edit[1]):null:draft.n;
    const value=edit?edit[2]:(follow||trial)[1];
    const setting=/^(?:(ema|sma|wma|hma|rsi|period|length|box of|range of) )?(\d{1,4})(?: (candles|bars))?$/.exec(value);
    if(!edit&&!setting&&!/^\d|^(?:ema|sma|wma|hma|rsi|length|period|range|box)\b/.test(value))return null;
    return {op:'edit',n,type:setting?.[1],count:Number(setting?.[2]),bars:!!setting?.[3],follow:!edit,trial:!!trial};
  }
  function correctPending(env,s,j,cmd,ticket){
    if(s.planTicket!==ticket||s.paused!==j)return say(false,'That plan changed. Check the current queue.');
    const prior=j.correction,at=env.now(),reject=text=>say(false,text+' No chart or queue changes.');
    if(cmd.op==='discard'){
      j.correction=null;
      return prior?say(true,'Correction discarded. The approved queue is unchanged.'):reject('No correction is waiting.');
    }
    if(cmd.op!=='edit'&&!prior)return reject('Preview a pending correction first.');
    if(cmd.op==='clarify')return reject('Say “undo correction edit” for the last preview, “discard pending correction” for the proposal, or “undo the plan” for recorded work.');
    // After an unsuccessful edit, do not let a short approval silently
    // choose the previously displayed value. Show it again before adoption.
    if(prior&&cmd.op==='edit'){prior.review=true;prior.trial=null;}
    if(!s.near||j.detached||j.undoing||j.failure||j.pending||!(at>=s.at&&at-s.at<HOUR*1.5))
      return reject('Resolve any failed action, cleanup or expired approval before editing pending steps.');
    const chart=previewChart(env),issue=resumeTarget(env,j);
    if(issue||!chart||chart.key!==j.evidence)return reject(issue||'The original closed candles cannot be verified.');
    const continuing=prior&&prior.index===j.i&&prior.order===j.steps&&prior.chart===chart.key&&at>=prior.at&&at-prior.at<120000;
    if((cmd.op!=='edit'||cmd.follow)&&!continuing)
      return reject('The correction expired or its queue changed. Preview it again or discard it.');
    const n=cmd.op==='edit'?cmd.n??j.i+1:prior.n;
    const step=j.steps[n-1];
    if(!step||n<=j.i||step.do!=='draw'||j.steps.slice(j.i).some(x=>x.do!=='draw'))
      return reject('Choose an unstarted drawing or indicator after any switches and removals. Completed and skipped actions stay fixed.');
    if(j.stops?.get(step)||j.spec.items.some(x=>x.kind==='confluence'))
      return reject('A previous failure or a dependent overlap prevents an isolated edit.');
    const slots=j.work.parts.flatMap((p,i)=>!p.blocked&&title(p.it)===step.x.title?[i]:[]);
    if(slots.length!==1)return reject('I cannot isolate that calculation.');
    const slot=slots[0],part=j.work.parts[slot],old=part.it;
    if(!j.spec.items[slot]||title(j.spec.items[slot])!==step.x.title||old.frame&&old.frame!==j.want.frame||
       old.eventMark||!(old.kind==='ma'||old.kind==='range'||old.kind==='ind'&&old.type==='rsi'))
      return reject('Choose an independent moving average, RSI or unmarked range box on the current timeframe.');
    if(j.spec.items.some(x=>x.kind==='signal'&&(old.kind==='ma'&&x.type===old.type&&[x.a,x.b].includes(old.n)||old.kind==='ind'&&x.rsi)))
      return reject('This indicator is linked to a signal. Use a fresh plan to change them together.');
    if(typeof env.desk!=='function'||actionControls(step).some(k=>!j.controls?.has(k)||!env.deskCan?.(k)))
      return reject('Reconnect the approved chart control first.');
    if(cmd.op==='show'){prior.review=false;prior.trial=null;return say(true,prior.text);}
    if(cmd.op==='time'){
      const seconds=Math.ceil(Math.min(120000-(at-prior.at),HOUR*1.5-(at-s.at))/1000);
      return say(true,seconds+(seconds===1?' second':' seconds')+' left for action '+n+'. Reviewing or changing this proposal does not extend approval.');
    }
    const comparison=(a,b)=>{
      const diff=b.cmd.count-a.cmd.count;
      return ['Action '+n+' • '+a.name+' → '+b.name+'. Nothing ran.',
        'Before • '+a.lines.join(' '),'After • '+b.lines.join(' '),
        'Window • '+(diff?Math.abs(diff)+(diff>0?' longer':' shorter'):'same length')+'. The approved queue is unchanged.'].join('\n');
    };
    if(cmd.op==='before')return say(true,comparison({cmd:{count:old.n??14},name:step.x.title,lines:part.lines},prior.current));
    if(cmd.op==='previous')return prior.back.length?say(true,comparison(prior.back.at(-1),prior.current)):reject('No earlier correction in this preview.');
    if(cmd.op==='history'){
      return say(true,['Action '+n+' • pending corrections, oldest first.',
        ...prior.back.map((v,i)=>(i+1)+'. '+v.name),'Current • '+prior.current.name,
        'Redo • '+(prior.forward.slice().reverse().map(v=>v.name).join(', ')||'none'),
        'Alternative • '+(prior.trial?.name||'none')+'. Nothing ran.'].join('\n'));
    }
    if(cmd.op==='approve'&&prior.review)return reject('Review the selected value with “show pending correction”'+(prior.trial?' or choose “use the alternative setting”':'')+' before approval.');
    const same=continuing&&prior.n===n;
    let back=same?prior.back.slice():[],forward=same?prior.forward.slice():[];
    const chosen=cmd.op==='undo'?back.pop():cmd.op==='redo'?forward.pop():cmd.op==='first'?prior.first:cmd.op==='adopt'?prior.trial:null;
    if(!chosen&&['undo','redo','adopt'].includes(cmd.op))return reject('No matching correction to '+cmd.op+'. The current preview is unchanged.');
    const setting=chosen?.cmd||(cmd.op==='edit'?cmd:prior.cmd);
    const {count,bars}=setting;
    const type=cmd.follow&&(!setting.type||['length','period'].includes(setting.type))&&old.kind==='ma'?prior.cmd.type:setting.type;
    const range=old.kind==='range',ma=old.kind==='ma';
    const isBox=type==='box of'||type==='range of';
    if(!Number.isInteger(count)||count<2||count>(old.kind==='ind'?200:1000)||count>chart.bars.length||
      !range&&(bars||isBox)||range&&type&&!isBox&&type!=='length'||ma&&type==='rsi'||!ma&&['ema','sma','wma','hma'].includes(type))
      return reject('Use a supported length with enough closed candles and keep the same indicator or box family.');
    const item={...old,n:count};
    if(ma&&['ema','sma','wma','hma'].includes(type))item.type=type;
    if(title(old)===title(item)||old.kind==='ind'&&count===(old.n??14))return reject('That action already has this setting.');
    if(j.spec.items.some((it,i)=>i!==slot&&(title(it)===title(item)||item.kind==='ind'&&it.kind==='ind'&&it.type==='rsi'&&(it.n??14)===count))||j.have.some(x=>x.title===title(item))||
      j.steps.some((x,i)=>i!==n-1&&x.x?.title===title(item)))return reject('That would duplicate another item in the plan.');
    if(ma&&j.spec.items.some(it=>it.kind==='signal'&&it.type===item.type&&[it.a,it.b].includes(item.n)))
      return reject('That replacement would join a signal. Use a fresh plan to review them together.');
    const o={market:j.want.market,sec:FRAME_SEC[j.want.frame]||chart.cx.sec?.(),ref:j.work.ref,fmt:j.work.fmt,dayOf:j.spec.dayOf};
    const result=solve(item,chart.bars,o);
    if(result.blocked)return reject(result.blocked);
    const revised={it:item,...result,input:{frame:j.want.frame,count:chart.bars.length}};
    const [x]=objects({...j.work,parts:[revised]});
    const replacement={do:'draw',x,name:x.title};
    if(actionControls(replacement).join()!==actionControls(step).join())return reject('That would require different controls.');
    if(cmd.op==='approve'){
      if(prior.key!==x.key||prior.lines!==JSON.stringify(result.lines)||previewChart(env)?.key!==prior.chart)
        return reject('The calculation changed. Preview it again.');
      const replace=(list,i,value)=>list.map((v,k)=>i===k?value:v);
      j.steps=replace(j.steps,n-1,replacement);
      j.spec={...j.spec,items:replace(j.spec.items,slot,item)};
      j.work={...j.work,parts:replace(j.work.parts,slot,revised)};
      j.previousOrder=null;j.correction=null;j.single=true;
      return say(true,'Approved correction to action '+n+' • '+x.title+'. Nothing ran. Completed actions stay fixed. Say “next step” for action '+(j.i+1)+'.');
    }
    const current={name:x.title,lines:result.lines.slice(),cmd:{n,count,bars,type:ma?item.type:type}};
    if(chosen&&(chosen.name!==current.name||JSON.stringify(chosen.lines)!==JSON.stringify(current.lines)))
      return reject('That earlier calculation changed. Start a new preview.');
    if(cmd.trial){
      prior.trial=current;prior.review=true;
      return say(true,comparison(prior.current,current)+'\nAlternative only. Say “use the alternative setting” to select it or “show pending correction” to keep the previous proposal.');
    }
    if(same){
      if(cmd.op==='undo')forward.push(prior.current);
      else if(cmd.op==='redo')back.push(prior.current);
      else if(prior.current.name!==current.name){back.push(prior.current);forward=[];}
    }
    const text=['Preview only • action '+n+' on panel '+j.panel+' • '+where(j.want)+'. Nothing ran.',
      step.x.title+' → '+x.title+'.',...result.lines,
      'Completed actions stay fixed • '+(j.said.filter((_,i)=>!j.skipped?.includes(i)).join(', ')||'none')+'.',
      'Proposed remaining order • '+j.steps.slice(j.i).map((a,i)=>(j.i+i+1)+'. '+(j.i+i+1===n?x.title:a.name)).join(' • ')+'.',
      'Say “approve pending correction” to update only this action, or “discard pending correction”. Approval does not run it.'].join('\n');
    j.correction={cmd:current.cmd,n,key:x.key,lines:JSON.stringify(result.lines),order:j.steps,index:j.i,chart:chart.key,at:same?prior.at:at,text,
      current,first:same?prior.first:current,back:back.slice(-6),forward:forward.slice(-6)};
    return say(true,text);
  }
  function checkpointFocus(s,env,latest){
    const c=s?.checkpoint;
    if(!c||!s.near||s.planTicket!==c.ticket||s.paused!==c.job||c.order!==c.job.steps||c.index!==c.job.i||
      latest!==undefined&&latest!==c.prompt)return null;
    const age=env.now()-c.at;
    return age>=0&&age<120000?c:null;
  }
  function recoveryQuestion(q,focus=null){
    const text=q.replace(/^(?:please |can you |could you )+/,'').replace(/[?？!.]+$/,'');
    const boundary=text.replace(/\b(?:steps?|actions?)\b/g,'action').replace(/\b[a-z]+\b/g,w=>stepWords.includes(w)?String(stepWords.indexOf(w)):w);
    const stop=/^(?:what (?:if|happens if) (?:i|we|you) (?:stop|pause)|preview (?:a )?(?:stop|pause)|what would be left if (?:i|we) (?:stop|pause)) (after|before) action (\d{1,2})$/.exec(boundary);
    if(stop)return {checkpoint:'boundary',n:+stop[2]-(stop[1]==='before'?1:0),target:+stop[2]};
    const compare=/^compare (?:stopping |pausing )?(?:after )?action (\d{1,2}) (?:and|vs|versus|with|to) (?:stopping |pausing )?(?:after )?(?:action )?(\d{1,2})(?: as (?:stopping|pause) points)?$/.exec(boundary);
    if(compare&&/\b(?:after|stopping|pausing|points)\b/.test(boundary))return {checkpoint:'boundary',first:+compare[1],n:+compare[2]};
    if(/^(?:where (?:should|could|can) (?:i|we|you) (?:pause|stop)(?: safely| next)?|(?:show|suggest) (?:a |the )?(?:safe |next )?(?:stopping|pause) point|how far can (?:i|we) (?:go|get) safely)$/.test(text))return {checkpoint:'boundary',suggest:true};
    if(focus?.boundary){
      const move=/^(?:(?:what about|what if we stop|how about|preview) )?(?:one step |one action )(earlier|later|further|sooner)$/.exec(text);
      if(move)return {checkpoint:'boundary',n:focus.n+(/earlier|sooner/.test(move[1])?-1:1),opened:focus.at};
      const other=/^(?:compare (?:it|that|this) (?:with|to|against)|what about) (?:stopping )?after action (\d{1,2})$/.exec(boundary);
      if(other)return {checkpoint:'boundary',first:focus.n,n:+other[1],opened:focus.at};
      if(/^(?:what (?:would|will) be left (?:then|at that point)|what remains after that|show that stopping point again|what would still be waiting)$/.test(text))
        return {checkpoint:'boundary',n:focus.n,opened:focus.at};
    }
    const dependency=/^(?:what does (?:step|action) (\d{1,2}) (?:need|depend on)|(?:show|explain) (?:the )?(?:dependencies|requirements) for (?:action|step) (\d{1,2}))$/.exec(text);
    if(dependency)return {checkpoint:'dependencies',n:Number(dependency[1]||dependency[2])};
    if(/^(?:show (?:me )?(?:the )?(?:remaining dependencies|remaining blockers|path to completion)|which remaining (?:steps|actions) share (?:a |the same )?control)$/.test(text))return {checkpoint:'path'};
    if(focus){
      const selected={n:focus.n,opened:focus.at};
      if(/^(?:what does (?:that|it|this)(?: step| action)? (?:need|depend on)|what (?:else )?(?:uses|needs|shares) (?:that|the same) (?:tool|control)|what has to happen first|why is (?:it|that) waiting)$/.test(text))
        return {...selected,checkpoint:'dependencies'};
      if(/^(?:(?:can|could) (?:i|we|you) skip (?:it|that|this)(?: step| action)?|what if (?:i|we) skip (?:it|that|this)(?: step| action)?|is (?:that|it) optional)$/.test(q.replace(/^please /,'').replace(/[?？!.]+$/,'')))
        return {...selected,checkpoint:'skipReview'};
      if(/^(?:what (?:would|will) (?:i|we) (?:keep|lose) if (?:i|we) (?:cancel|undo)|what would (?:cancelling|undoing) (?:keep|remove|leave behind)|what if (?:i|we) (?:keep what is done|leave it here))$/.test(text))
        return {...selected,checkpoint:'options'};
      const move=/^(?:(?:show|review|explain|inspect)(?: me)? )?(?:the )?(first|last|next|previous|same) (?:remaining|pending) (?:step|action)$/.exec(text);
      if(move)return {...selected,checkpoint:'dependencies',move:move[1]};
    }
    if(/^(?:show (?:me )?(?:my |the )?(?:paused plan receipt|interrupted plan receipt|plan checkpoint|recovery summary)|what (?:actually ran|was verified|has been verified|did you verify) (?:before (?:the pause|you stopped)|so far)|what(?:'s| is) (?:verified|confirmed|done) (?:and|versus|vs) (?:what(?:'s| is) )?(?:pending|left|unverified))$/.test(text))return {checkpoint:'all'};
    if(/^(?:what should (?:i|we) do next (?:with|on) (?:this|the) (?:paused )?plan|compare (?:my |the )?(?:recovery options|resume and undo|continue and cancel)|what are my recovery options)$/.test(text))return {checkpoint:'options'};
    const checkpoint=/^(?:show|list|check|verify) (?:me )?(?:the |my )?(verified|confirmed|pending|unverified|uncertain|skipped) (?:steps|actions)(?: so far)?$/.exec(text);
    if(checkpoint)return {checkpoint:checkpoint[1]};
    const one=/^(?:verify|check|what was confirmed (?:for|on)) (?:step|action) (?:number )?(\d{1,2})(?: before (?:the pause|you stopped))?$/.exec(text);
    if(one)return {checkpoint:'one',n:Number(one[1])};
    if(/^(?:recheck (?:my |the )?(?:completed|confirmed|paused plan) drawings|are (?:my |the )?(?:completed|confirmed) drawings still (?:there|on the chart))$/.test(text))return {checkpoint:'drawings'};
    if(/^(?:show (?:the |my )?(?:failed attempts|plan retry history|stopped actions)|which (?:steps|actions) (?:failed more than once|needed retries))$/.test(text))
      return {stops:true,history:true,repeated:text.endsWith('more than once')};
    if(/^(?:did (?:it|that) fail (?:the same way|again)|has the error changed|what else uses that control|how many times did (?:it|that) fail|should i retry (?:it|that) again)$/.test(text))return {stops:true};
    const failures=/^(?:show failed attempts for|explain the retries for|what happened to) (?:step|action) (\d{1,2})$/.exec(text);
    if(failures)return {stops:true,step:Number(failures[1])};
    if(/^(?:what (?:do i need to|should i) (?:restore|fix|reconnect) first|show (?:the |my )?(?:plan )?recovery checklist|what changed (?:since approval|on the paused chart)|compare (?:this|the active) chart (?:with|to) (?:the |my )?(?:approved|paused) plan|which (?:controls|tools) (?:are missing|do i need))$/.test(text))return {};
    const trial=/^(?:what if (?:i|we) (?:restore|reconnect)|how far (?:could|can) we get if (?:i|we) (?:restore|reconnect)) (?:the )?(indicators|drawing tools|drawings|signal scripts|panel selection|chart controls|all controls|original chart)$/.exec(text);
    if(trial)return {trial:trial[1]};
    const until=/^(?:what (?:do i need|is missing) (?:for|through)|can (?:we|you) (?:get|continue) through) (?:step|action) (\d{1,2})$/.exec(text);
    if(until)return {end:Number(until[1])};
  }
  function checkpointPath(j,env,query,lines){
    const start=j.i,order=j.steps,end=query.checkpoint==='path'?order.length-1:query.n-1;
    const named=i=>'action '+(i+1)+' ('+order[i].name+')';
    if(end<start){
      lines.push('That action is behind the pause. Check its receipt instead of running it again.');
      return;
    }
    const needs=new Map(),gates=[];
    for(let i=start;i<order.length;i++){
      if(i<end&&order[i].do!=='draw')gates.push(named(i));
      for(const control of actionControls(order[i])){
        if(!needs.has(control))needs.set(control,[]);
        needs.get(control).push(i);
      }
    }
    lines.push('To reach '+named(end)+' • '+(start===end?'next in order.':'first resolve '+named(start)+(end>start+1?' through action '+end:'')+'.'));
    if(gates.length)lines.push('Required switch or removal before that action • '+gates.join(', ')+'.');
    if(end>start)lines.push('The approved order is a queue. A shared control alone does not mean one drawing needs another.');
    let firstGap=Infinity;
    for(const [control,indices] of needs){
      if(indices[0]>end)continue;
      const known=j.controls?.has(control),available=typeof env.desk==='function'&&env.deskCan?.(control);
      if(!known||!available)firstGap=Math.min(firstGap,indices[0]);
      lines.push(controlNames[control]+' • '+(!known?'unverified at approval':available?'available':'reconnect')+
        ' • actions '+indices.map(i=>i+1).join(', ')+(indices.includes(end)?' • needed here.':'.'));
    }
    if(Number.isFinite(firstGap))lines.push('First control gap • '+named(firstGap)+'. Check “show recovery checklist”.');
    if(query.checkpoint==='skipReview'){
      const x=order[end];
      const isolated=x.do==='draw'&&j.work.parts.filter(p=>!p.blocked&&title(p.it)===x.x.title).length===1;
      if(end!==start)lines.push('Only the next action can be skipped. Selecting a later action never changes the queue.');
      else if(j.pending||!isolated||resumeTarget(env,j))lines.push('I can’t isolate a safe skip right now. Check the original chart, cleanup and required steps.');
      else if(j.failure)lines.push('A skip cannot reverse partial changes. Inspect the failed action before deciding.');
      else lines.push('Skipping would leave out '+named(end)+'. '+(end+1<order.length?'The new next action would be '+named(end+1)+'. Say “skip this step and pause” to choose that.':'That would finish the remaining queue.'));
    }
    if(end+1<order.length)lines.push('Say “show the next remaining step” to inspect another action without running it.');
  }
  // This is a projection from the actual execution queue, including any
  // reordering or approved corrections. Never advance the job to simulate it.
  function stopProjection(env,j,s,query,valid){
    const at=j.i,order=j.steps,last=order.length;
    const refuse=text=>say(false,text+' Nothing ran.');
    const current=resumeTarget(env,j);
    const gate=j.pending?'Cleanup must finish first.':j.failure?'Inspect the stopped action for partial changes first.':
      j.correction?'A pending correction needs review. The projection uses the approved queue.':current||
      (typeof env.desk!=='function'?'Reconnect chart controls.':'');
    const rows=order.map((x,i)=>({x,n:i+1,label:(i+1)+'. '+x.name,keys:i<at?[]:actionControls(x)}));
    const rest=rows.slice(at),controls=new Map();
    for(const row of rest)for(const key of row.keys)if(!controls.has(key))
      controls.set(key,!j.controls?.has(key)?'unverified at approval':!env.deskCan?.(key)?'unavailable':'');
    const gap=rest.find(row=>row.keys.some(key=>controls.get(key)));
    const limit=gate?at:gap?gap.n-1:last;
    let n=query.suggest?limit:query.n;
    if(query.suggest&&n>at&&rows[n-1].x.do==='drop'&&n<last){
      // Avoid proposing a pause partway through a removal sequence.
      n=rest.find(r=>r.x.do==='drop').n-1;
    }
    if(query.target>last||[n,query.first??n].some(k=>k<at||k>last||k<0)||query.first===n)
      return refuse('Choose distinct stops from the current pause ('+at+') through action '+last+'. Completed or skipped work cannot be replayed here.');
    const list=items=>items.map(r=>r.label).join(' • ')||'none';
    const lines=['Stopping point preview • panel '+j.panel+' • '+where(j.want)+'. Nothing ran.',
      'Already completed • '+list(rows.slice(0,at).filter(r=>!j.skipped?.includes(r.n-1)))+'.'];
    if(j.skipped?.length)lines.push('Already skipped • '+list(rows.slice(0,at).filter(r=>j.skipped.includes(r.n-1)))+'.');
    if(gate)lines.push('Hold here. '+gate);
    if(gap)lines.push('First control gap • '+gap.label+' • '+gap.keys.filter(k=>controls.get(k)).map(k=>controlNames[k]+' '+controls.get(k)).join(', ')+'.');
    if(query.suggest)lines.push(n===at?'Stay at the current pause.':'Available controls cover through action '+n+'.');
    const low=Math.min(n,query.first??n),high=Math.max(n,query.first??n);
    if(query.first!=null){
      const extra=rows.slice(low,high),base=new Set(rows.slice(at,low).flatMap(r=>r.keys));
      const added=[...new Set(extra.flatMap(r=>r.keys))].filter(k=>!base.has(k));
      lines.push('After '+low+' versus after '+high+' • the longer route adds '+list(extra)+'.',
        'Additional controls • '+(added.map(k=>controlNames[k]).join(', ')||'none')+'.');
      if(low<=limit&&high>limit)lines.push('Only the shorter route fits the current checks.');
    }
    for(const end of query.first==null?[n]:[low,high]){
      const actions=rows.slice(at,end),waiting=rows.slice(end);
      lines.push((end===at?'Stay here':'After action '+end)+' • '+(end===at?'no new actions':end>limit?'blocked or unverified':end===last?'plan would finish':'pause before action '+(end+1))+'.');
      const switches=actions.filter(r=>['panel','chart'].includes(r.x.do)),drops=actions.filter(r=>r.x.do==='drop');
      if(switches.length)lines.push('Select first • '+list(switches)+'. Verify the destination after switching.');
      if(drops.length)lines.push('Attempt removal • '+list(drops)+'. Locked or edited items may stay.');
      const additions=actions.filter(r=>r.x.do==='draw');
      lines.push('Attempt to add • '+list(additions)+'.','Still waiting • '+list(waiting)+'.');
      if(rows.slice(0,end).some(r=>r.x.do==='drop')&&waiting.some(r=>r.x.do==='draw'))
        lines.push('Some removals precede additions still waiting. The revised chart would be incomplete here.');
    }
    if(j.have.some(x=>x.stored?.length))lines.push('Saved drawings were not read. Say “recheck completed drawings” before resuming.');
    if(n>at&&n<=limit&&query.first==null)lines.push('For a fresh check without running anything, ask “preview run '+(n===at+1?'step '+n:'steps '+(at+1)+' through '+n)+'”.');
    else if(query.first!=null&&low>at&&low<=limit)lines.push('To check the shorter route without running it, ask “preview run steps '+(at+1)+' through '+low+'”.');
    else lines.push('Ask “show recovery checklist” before proceeding.');
    if(!valid())return refuse('The pause changed. Check the current plan.');
    const prompt=lines.join('\n');
    s.checkpoint={job:j,ticket:s.planTicket,index:at,order,n,prompt:prompt.slice(0,5000),at:query.opened??env.now(),boundary:true};
    return say(true,prompt);
  }
  // Acknowledgements are historical. A saved drawing can be checked again,
  // but neither an indicator acknowledgement nor an available control proves
  // that an indicator is still visible. Never use this review to advance j.i.
  async function pausedCheckpoint(env,j,s,query){
    const ticket=s.planTicket,order=j.steps,at=j.i;
    const valid=()=>{
      const age=env.now()-s.at;
      return s.planTicket===ticket&&s.paused===j&&s.near&&!j.detached&&!j.undoing&&j.steps===order&&j.i===at&&age>=0&&age<HOUR*1.5;
    };
    const stale=()=>say(false,'This pause changed or expired. Check the current plan again. Nothing ran.');
    if(!valid())return stale();
    if(query.opened!=null&&!(env.now()>=query.opened&&env.now()-query.opened<120000))return stale();
    if(query.checkpoint==='boundary')return stopProjection(env,j,s,query,valid);
    if(query.move){
      const n=query.move==='first'?at+1:query.move==='last'?order.length:
        query.move==='next'?Math.max(at+1,query.n+1):query.move==='previous'?query.n-1:query.n;
      const boundary=n<at+1||n>order.length;
      query={...query,n:boundary?query.n:n,boundary};
    }
    if(query.n!=null&&!order[query.n-1])return say(false,'Choose an action from 1 to '+order.length+'. Nothing ran.');
    const receipt=executionReceipt(s,j);
    if(!receipt)return stale();
    const entries=receipt.rows.map((row,index)=>{
      const step=order[index],applied=j.confirmations?.get(step);
      const stored=applied?.stored||[];
      let status,detail='';
      if(row.kind==='skipped')status='skipped';
      else if(index>=at){
        if(index===at&&(j.pending||j.failure)){
          status='uncertain';
          detail=j.pending?'Cleanup is incomplete.':'Stopped without confirmation. Check for a partial change.';
        }else{
          status='pending';
          const controls=actionControls(step);
          const missing=controls.filter(k=>!env.deskCan?.(k));
          detail=missing.length?'Check '+missing.map(k=>controlNames[k]).join(' and ')+'.':index===at?'Next in order.':'Waiting.';
        }
      }else if(row.kind==='switch'){
        status='confirmed';detail='Selection checked at the time.';
      }else if(row.kind==='removal'){
        status='uncertain';detail='Removal ran. Edited or locked items may remain.';
      }else{
        status=row.unknown||!row.added.length&&!row.existing.length?'uncertain':'confirmed';
        detail=[row.added.length?'Added '+row.added.join(', ')+'.':'',row.existing.length?'Already present • '+row.existing.join(', ')+'.':'',
         row.unknown?'Signal ownership unknown.':status==='uncertain'?'No addition confirmed.':''].filter(Boolean).join(' ');
      }
      return {row,status,detail,stored};
    });
    const scope=({verified:'confirmed',unverified:'uncertain'})[query.checkpoint]||query.checkpoint;
    const detail=['one','dependencies','skipReview'].includes(scope);
    const selected=entries.filter(e=>scope==='all'||scope===e.status||detail&&e.row.n===query.n||scope==='drawings'&&e.stored.length);
    const lines=['Paused plan • panel '+j.panel+' • '+where(j.want)+'. Nothing ran.'];
    const counts=['confirmed','uncertain','skipped','pending'].map(k=>entries.filter(e=>e.status===k).length+' '+k);
    lines.push(counts.join(', ')+'. Confirmations describe what happened at the time.');
    if(!['options','path'].includes(scope)&&!selected.length)lines.push(scope==='drawings'?'No confirmed drawings to recheck.':'No '+scope+' actions.');
    if(query.boundary)lines.push('No further remaining action in that direction. Still reviewing action '+query.n+'.');
    if(['dependencies','path','skipReview'].includes(scope))checkpointPath(j,env,query,lines);
    let issue=resumeTarget(env,j),changed=false,unchecked=false;
    if(scope==='drawings'||scope==='options'||scope==='one'&&selected[0]?.stored.length){
      const recorded=entries.flatMap(e=>e.stored);
      if(recorded.length){
        let saved=null;
        if(!issue&&typeof env.desk==='function'&&env.deskCan?.('saved')){
          let timer;
          try{
            saved=await Promise.race([env.desk({do:'saved',k:j.want.market}),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),2500);})]);
          }catch{}finally{clearTimeout(timer);}
          if(!valid())return stale();
          issue=resumeTarget(env,j);
        }
        const canRead=!issue&&Array.isArray(saved)&&saved.every(v=>typeof v==='string')&&recorded.every(v=>typeof v==='string');
        const count=items=>{const map=new Map();for(const v of items)map.set(v,(map.get(v)||0)+1);return map;};
        const seen=canRead?count(saved):null,expected=count(recorded);
        for(const e of scope==='options'?entries:selected)if(e.stored.length){
          if(!canRead){unchecked=true;e.detail+=' Current drawings unverified.';continue;}
          const missing=e.stored.filter(v=>!seen.has(v)).length;
          const ambiguous=e.stored.some(v=>seen.has(v)&&seen.get(v)<expected.get(v));
          if(missing||ambiguous)changed=true;
          e.detail+=missing?' '+missing+' exact drawing record'+(missing===1?'':'s')+' missing or edited.':ambiguous?' Too few identical records to verify this action.':' Exact saved records still present.';
        }
      }
    }
    for(const e of selected)lines.push('Action '+e.row.n+' • '+e.status+' • '+e.row.name+(e.detail?' — '+e.detail:'')+
      (e.row.stops?' Failed attempts: '+e.row.stops+'.':''));
    const block=issue||missingControls(env,j,at+1);
    if(block)lines.push(block);
    if(j.pending)lines.push('Cleanup comes first. Say “undo” to attempt rollback or “check resume readiness” before retrying cleanup.');
    else if(j.failure)lines.push('Inspect action '+(at+1)+' for partial changes before retrying. Say “show failed attempts”.');
    else if(changed||unchecked)lines.push((changed?'Drawing records differ. ':'Drawing records are unverified. ')+'Inspect the drawings before proceeding. This review does not repair or replace them.');
    else if(entries.some(e=>e.status==='uncertain'))lines.push('Check the uncertain actions on the chart before continuing. Say “show uncertain actions”.');
    else if(!block&&scope!=='skipReview')lines.push('Say “next step” to attempt action '+(at+1)+' only. The chart will be checked again.');
    if(scope==='options'){
      const owned=entries.filter(e=>e.row.added.length).map(e=>e.row.n);
      const named=entries.filter(e=>e.row.added.length).map(e=>e.row.added.join(', '));
      const reused=entries.flatMap(e=>e.row.existing);
      if(named.length)lines.push('Recorded additions • '+named.join(' • ')+'.');
      if(reused.length)lines.push('Already present before the action • '+reused.join(', ')+'.');
      if(j.failure||j.pending)lines.push('A partial change may be outside those records.');
      lines.push('Unfinished queue • '+order.slice(at).map((step,k)=>(at+k+1)+'. '+step.name).join(' • ')+'.');
      if(!j.pending)lines.push('“Cancel” stops the remaining work and keeps completed changes.');
      lines.push('“Undo” attempts to reverse recorded changes. Actions with confirmed additions • '+(owned.join(', ')||'none')+'. Reused items are not additions.');
    }else lines.push('Say “compare recovery options”'+(scope!=='drawings'&&entries.some(e=>e.stored.length)?' or “recheck completed drawings”':'')+'.');
    if(!valid())return stale();
    const n=query.n??(scope==='path'?order.length:selected.length===1?selected[0].row.n:at+1);
    if(scope==='all'||scope==='pending')lines.push('Reviewing action '+n+'. Say “what does it need?” or “show the last remaining step”.');
    const prompt=lines.join('\n');
    s.checkpoint={job:j,ticket,index:at,order,n,prompt:prompt.slice(0,5000),at:query.opened??env.now()};
    return say(true,prompt);
  }
  function recoveryChecklist(env,j,s,live,query){
    const age=env.now()-s.at;
    if(j.undoing)return say(false,'Undo is incomplete. Say “undo” again.');
    if(!(age>=0&&age<HOUR*1.5))return say(false,'The paused approval expired. Say “undo” or “cancel”.');
    if(!live)return say(false,'The paused plan is no longer current. Check the plan before continuing.');
    if(query.checkpoint)return pausedCheckpoint(env,j,s,query);
    if(query.stops)return stoppedActions(env,j,query);
    const end=query.end??j.steps.length;
    if(end<=j.i||end>j.steps.length)return say(false,'Choose a remaining action from '+(j.i+1)+' to '+j.steps.length+'. Nothing ran.');
    const st=env.chartState?.(),step=j.steps[j.i],switching=['panel','chart'].includes(step.do);
    const lines=['Recovery through action '+end+'. Nothing ran.'];
    if(switching)lines.push('Before switching • panel '+(step.do==='panel'?j.work.fromPanel:j.panel)+'. Target panel '+j.panel+' must still show '+where(j.work.now0)+'.');
    lines.push('Approved destination • panel '+j.panel+' • '+where(j.want)+' • '+(j.work.replay?'replay':'live')+'.');
    if(st?.market&&st.frame&&st.activeChart)lines.push('Selected • panel '+st.activeChart+' • '+where(st)+'.');
    const issue=resumeTarget(env,j);
    if(issue)lines.push(issue);
    if(j.pending)lines.push('Cleanup still needs attention before retrying.');
    if(j.failure)lines.push('Check “'+step.name+'” for a partial change before retrying.');
    if(typeof env.desk!=='function')return say(true,lines.concat('Reconnect the page before checking individual controls.').join('\n'));
    const needs=new Map();
    for(let i=j.i;i<end;i++)for(const key of actionControls(j.steps[i])){
      if(!needs.has(key))needs.set(key,{actions:[],known:!!j.controls?.has(key),available:!!env.deskCan?.(key)});
      needs.get(key).actions.push(i+1);
    }
    const trial=query.trial,all=trial==='chart controls'||trial==='all controls';
    const restored=key=>all||trial===controlNames[key]||trial==='drawings'&&key==='shapes';
    if(trial)lines.push('What if you restore '+trial+'? This is only a preview.');
    if(trial==='original chart')lines.push('Returning to the chart would still require checking its mode and closed candles again.');
    let first=end+1;
    for(const [key,x] of needs){
      if(x.known&&x.available)continue;
      const assumed=x.known&&restored(key);
      const status=!x.known?'Unverified':assumed?'Assumed restored':'Reconnect';
      lines.push(status+' • '+controlNames[key]+' for action'+(x.actions.length>1?'s':'')+' '+x.actions.join(', ')+'.');
      if(!assumed)first=Math.min(first,x.actions[0]);
    }
    if(first<=end)lines.push('First control to check • action '+first+' — '+j.steps[first-1].name+'.');
    else lines.push(trial?'No further known control gaps through action '+end+'.':'Controls available through action '+end+'.');
    if(first===j.i+2)lines.push('Controls alone cover action '+(j.i+1)+'.');
    else if(first>j.i+2)lines.push('Controls alone cover actions '+(j.i+1)+' through '+(first-1)+'.');
    if(issue||trial||j.pending||j.failure)lines.push('Say “check resume readiness” before proceeding.');
    else if(first>j.i+1)lines.push('Say “continue through action '+(first-1)+'” for that range.');
    else lines.push('Say “which steps can run now?” to review alternatives.');
    return say(true,lines.join('\n'));
  }
  function pausedStatus(env,j,live,readiness=false){
    const x=j.steps[j.i];
    const lines=['Done: '+(j.said.filter((_,i)=>!j.skipped?.includes(i)).join(', ')||'nothing')+'. Waiting: '+j.steps.slice(j.i).map(y=>y.name).join(', ')+'.',
      j.failure?'Stopped at “'+x.name+'”. '+j.failure:'Paused before “'+x.name+'” as requested.'];
    if(j.skipped?.length)lines.push('Skipped — '+j.skipped.map(i=>j.steps[i].name).join(', ')+'.');
    const age=env.now()-state(env).at;
    const current=live&&age>=0&&age<HOUR*1.5;
    const block=!j.undoing&&current&&(resumeTarget(env,j)||missingControls(env,j,j.i+1));
    if(readiness){
      lines.unshift('Panel '+j.panel+' • '+where(j.want)+' • next action '+(j.i+1)+' of '+j.steps.length+'. Nothing ran.');
      if(current&&!j.undoing)lines.push('Time to resume — '+Math.ceil((HOUR*1.5-age)/60000)+' min remaining. Checking does not restart the timer.');
    }
    if(j.undoing)lines.push('Undo is incomplete. Say “undo” again.');
    else if(!current)lines.push('This plan has expired. Say “undo” or “cancel”.');
    else if(block)lines.push(block+(/^Action \d+ needs /.test(block)?' Say “which steps can run now?” to review the queue.':''));
    else if(j.pending)lines.push('Cleanup is incomplete. Say “continue” to retry cleanup first or “undo”.');
    else if(readiness){
      const later=missingControls(env,j,j.steps.length);
      lines.push(j.failure?'Check the chart for a partial change before retrying.':'The next action is ready.');
      if(later)lines.push(later+' Say “which steps can run now?” to review the queue.');
      lines.push('Say “next step” for just this action'+(later?'':', or “continue all” for the rest')+'.');
    }
    else if(j.single)lines.push('Say “next step” for one action, “continue all” for the rest, or “undo”.');
    else lines.push('Say “continue” to retry and finish the remaining steps'+(x.do==='draw'?', “skip that step” to leave it out':'')+', or “undo”.');
    return say(true,lines.join('\n'));
  }
  // Action numbers belong to the execution list, which can include panel and
  // removal commands missing from the original numbered drawing preview.
  // Numbered resumes name an exact execution boundary. Never reinterpret a
  // stale number as permission to run whatever happens to be next.
  function numberedResume(q){
    if(typeof q!=='string'||q.length>160)return null;
    const cmd=q.toLowerCase().trim().replace(/\s+/g,' ').replace(/^please /,'').replace(/[.!?]+$/,'')
      .replace(/\b(?:steps?|actions?)\b/g,'action')
      .replace(/\b[a-z]+\b/g,w=>stepWords.includes(w)?String(stepWords.indexOf(w)):w);
    const read=q.includes('?')||/^(?:preview|show|what |can |would |will )/.test(cmd);
    if(/^(?:what (?:would|will) (?:you|we) repeat|will (?:you|that) repeat (?:anything|completed action)|show (?:the )?safe resume point|where (?:can|should) (?:we|i) resume)$/.test(cmd))
      return {read:true};
    if(/^(?:resume|continue)(?: all)? without (?:repeating|redoing|rerunning) (?:the )?(?:completed|finished) (?:action|work)$/.test(cmd))
      return {read,all:cmd.includes(' all ')};
    const m=/^(?:(?:preview|show|can (?:you|we|i)|what happens if (?:you|we|i)) )?(?:resume from|continue from|continue with|run|do|retry) (?:only |just )?action (\d{1,2})(?: (?:through|to) (?:action )?(\d{1,2})| only| and (?:pause|stop))?$/.exec(cmd);
    if(!m)return null;
    return {read,retry:/\bretry\b/.test(cmd),from:+m[1],end:+(m[2]??m[1]),conflict:!!m[2]&&/\b(?:only|just|retry)\b/.test(cmd)};
  }
  async function resumeExact(env,s,j,cmd,valid){
    const next=j.i+1,start=cmd.from??next,end=cmd.all?j.steps.length:cmd.end??next;
    const reject=message=>say(false,message+' Nothing ran.');
    if(!valid())return reject('The plan changed. Check the current execution order.');
    if(cmd.conflict||start<1||end<start||end>j.steps.length)return reject('Use a forward range starting at action '+next+' and ending no later than '+j.steps.length+'.');
    if(start<next)return reject('Action '+start+' was '+(j.skipped?.includes(start-1)?'skipped':'completed')+' • '+j.steps[start-1].name+'. I won’t repeat it. The next action is '+next+'.');
    if(start>next)return reject('That would bypass action '+next+' • '+j.steps[j.i].name+'. Check “show remaining steps” first.');
    if(j.pending||j.failure)return reject(j.pending?'Cleanup is incomplete. Check resume readiness.':'Action '+next+' stopped without confirmation. Check for partial changes before saying “retry the failed step”.');
    if(cmd.retry)return reject('Action '+next+' has no current failure to retry. Say “run step '+next+'” to run it once.');
    const check=()=>!valid()||s.paused!==j||j.i+1!==next||j.undoing||j.correction?'The plan changed. Check the queue again.':
      resumeTarget(env,j)||missingControls(env,j,end);
    const block=check();
    if(block)return reject(block);
    const retained=new Set(j.have.map(x=>x.key).filter(Boolean));
    for(let i=j.i;i<end;i++){
      const step=j.steps[i],key=step.x?.key;
      if(!key)continue;
      if(step.do==='drop')retained.delete(key);
      if(step.do!=='draw')continue;
      if(retained.has(key))return reject('Action '+(i+1)+' repeats a retained or scheduled chart item. Check “show remaining steps” before proceeding.');
      retained.add(key);
    }
    // Re-read only when there are confirmed shape records. Never recreate
    // missing work or adopt a matching drawing as ours.
    const records=j.have.flatMap(x=>x.stored||[]);
    if(records.length){
      if(!env.deskCan?.('saved'))return reject('I can’t recheck saved drawings here.');
      let timer,saved;
      const token={};
      const stop=new Promise(resolve=>{
        token.cancel=()=>resolve(null);
        timer=setTimeout(token.cancel,2500);
      });
      s.reading=token;
      try{saved=await Promise.race([env.desk({do:'saved',k:j.want.market}),stop]);}
      catch{}finally{clearTimeout(timer);}
      if(s.reading!==token)return reject('The drawing check was interrupted.');
      s.reading=null;
      const issue=check();
      if(issue)return reject(issue);
      if(!Array.isArray(saved)||!saved.every(v=>typeof v==='string')||!records.every(v=>typeof v==='string'))
        return reject('I couldn’t verify the saved drawings. Check the original panel.');
      const counts=new Map();
      for(const v of records)counts.set(v,(counts.get(v)||0)+1);
      for(const v of saved)if(counts.has(v))counts.set(v,counts.get(v)-1);
      if([...counts.values()].some(v=>v!==0))return reject('Saved drawing counts changed. Check for edits, removals or duplicate copies with “recheck completed drawings”.');
    }
    if(cmd.read){
      const list=j.steps.slice(j.i,end).map((x,i)=>(next+i)+'. '+x.name);
      return say(true,['Preview only. Nothing ran.',actionList(j,'done'),actionList(j,'skipped'),
        'Completed and skipped actions stay behind. '+records.length+' saved drawing records checked. Indicator and script confirmations are historical.',
        'Would run on panel '+j.panel+' • '+where(j.want),...list,
        end===j.steps.length?'That would finish the plan.':'Then pause before action '+(end+1)+'.'].join('\n'));
    }
    j.single=true;
    return await go(env,j,end)||finish(env,j);
  }
  function pauseInstruction(q){
    const exact=numberedResume(q);
    if(exact)return {exact};
    const cmd=q.replace(/^please /,'').replace(/[.!]+$/,'')
      .replace(/\b(?:step|action)s?\b/g,'action')
      .replace(/\b[a-z]+\b/g,w=>stepWords.includes(w)?String(stepWords.indexOf(w)):w);
    let m;
    const priority=priorityInstruction(cmd);
    if(priority)return {priority};
    if(/^(?:which (?:remaining )?action (?:can (?:we |you )?run(?: now)?|are (?:blocked|ready))|what can (?:we |you )?(?:still )?run(?: now)?|(?:show|check|list) (?:the )?(?:blocked action|ready action|action readiness|missing controls)|(?:preview|show) (?:the )?ready[- ]first order)\??$/.test(cmd))
      return {queue:'review'};
    if(/^(?:apply|use|accept) (?:the )?ready[- ]first order$/.test(cmd))return {queue:'apply'};
    if((m=/^(?:preview|show me|what happens if (?:we|i|you) run) (?:the )?next (\d{1,2}) action\??$/.exec(cmd)))
      return {count:+m[1],read:true};
    if((m=/^(?:continue|run|resume|go) (through|up to and including|until before|up to but not including|and (?:stop|pause) before) action (\d{1,2})(?: and (?:stop|pause))?$/.exec(cmd)))
      return {end:+m[2]-Number(/before$|not including$/.test(m[1])),target:+m[2]};
    if((m=/^(?:do|run|continue with) (?:just |only )?(?:the )?next (\d{1,2}) action(?: only| and (?:pause|stop))?$/.exec(cmd)))
      return {count:+m[1]};
    if((m=/^(?:move|put) action (\d{1,2}) (before|after) (?:action )?(\d{1,2})$/.exec(cmd)))
      return {from:+m[1]-1,to:+m[3]-1,op:m[2]};
    if((m=/^swap action (\d{1,2}) (?:with|and) (?:action )?(\d{1,2})$/.exec(cmd)))
      return {from:+m[1]-1,to:+m[2]-1,op:'swap'};
    if((m=/^(?:move|put) action (\d{1,2}) (next|last|at the end)$/.exec(cmd)))
      return {from:+m[1]-1,op:m[2]==='next'?'next':'last'};
    if(/^(?:undo (?:the |that )?(?:reorder|order change)|restore (?:the )?previous (?:action|execution) order)$/.test(cmd))return {op:'restore'};
    return null;
  }
  function priorityInstruction(cmd){
    const q=cmd.replace(/\?$/,'');
    if(/^(?:apply|use|accept) (?:the )?(?:proposed order|priority order)$/.test(q))return {op:cmd.endsWith('?')?'show':'apply'};
    if(/^(?:show|explain|review|repeat) (?:the )?(?:proposed order|priority order)$/.test(q)||q==='what would move')return {op:'show'};
    if(/^(?:undo|revert) (?:the |that |last )?priority (?:change|edit)$/.test(q))return {op:'undo'};
    if(/^(?:cancel|discard|clear) (?:the )?(?:proposed order|priority order)$/.test(cmd))return {op:'cancel'};
    const match=/^(?:(then|also) )?(?:(?:prioritize|prioritise|put) (.+?)(?: first)?|(?:defer|postpone|leave) (.+?)(?: until last| for later)?|(?:pin|keep) (.+?)(?: in place)?|clear priority for (.+))$/.exec(q);
    if(!match)return null;
    const target=(match[2]||match[3]||match[4]||match[5]).replace(/^the /,'');
    const op=match[2]?'first':match[3]?'last':match[4]?'fixed':'normal';
    const family=({indicators:'ind',drawings:'shapes',scripts:'script'})[target];
    if(typeof family==='string')return {op,family,append:!!match[1]};
    if(!/^action \d{1,2}(?:(?:, (?:and )?| and | then )(?:action )?\d{1,2})*$/.test(target))return null;
    return {op,numbers:target.match(/\d+/g).map(Number),append:!!match[1]};
  }
  // The original numbers stay stable until adoption. Only a draft of the
  // remaining add operations is reordered, never prerequisites or completed work.
  function priorityOrder(env,s,j,cmd,prior){
    if(j.failure||j.steps.slice(j.i).some(x=>x.do!=='draw'))
      return say(false,'Resolve any stopped action, switch or removal before planning priorities. Nothing ran.');
    if(typeof env.desk!=='function')return say(false,'Reconnect chart controls first.');
    const available=new Map();
    const rows=j.steps.slice(j.i).map((step,i)=>{
      const controls=actionControls(step);
      const unavailable=controls.filter(k=>{
        if(!available.has(k))available.set(k,j.controls?.has(k)&&!!env.deskCan?.(k));
        return !available.get(k);
      });
      return {n:j.i+i+1,step,controls,unavailable};
    });
    const stamp=JSON.stringify(rows.map(x=>x.unavailable));
    const hasPrior=prior&&prior.job===j&&prior.steps===j.steps&&prior.index===j.i;
    if(cmd.op==='cancel')return say(!!hasPrior,hasPrior?'Proposed order discarded. The paused order is unchanged.':'No proposed order to discard.');
    if((cmd.append||['apply','show','undo','normal'].includes(cmd.op))&&!hasPrior)
      return say(false,'Preview an order first. Try “prioritize indicators” or “defer step '+rows[0].n+'”.');
    if(hasPrior&&prior.stamp!==stamp)return say(false,'Control availability changed. Request a new priority preview. Nothing ran.');
    const start={early:[],late:[],fixed:[]};
    const history=hasPrior?prior.history.slice():[start];
    if(cmd.op==='undo'){
      if(history.length===1)return say(false,'No priority change to undo.');
      history.pop();
    }else if(!['show','apply'].includes(cmd.op)){
      const chosen=cmd.numbers||rows.filter(r=>r.controls.includes(cmd.family)).map(r=>r.n);
      if(!chosen.length||new Set(chosen).size!==chosen.length||chosen.some(n=>!rows.some(r=>r.n===n)))
        return say(false,'Choose distinct remaining actions using the current numbers '+rows.map(r=>r.n).join(', ')+'. Nothing moved or ran.');
      const before=history.at(-1),without=list=>list.filter(n=>!chosen.includes(n));
      const early=without(before.early),late=without(before.late),fixed=without(before.fixed);
      if(cmd.op==='first')cmd.append?early.push(...chosen):early.unshift(...chosen);
      if(cmd.op==='last')late.push(...chosen);
      if(cmd.op==='fixed')fixed.push(...chosen);
      history.push({early,late,fixed});
      if(history.length>12)history.shift();
    }
    const {early,late,fixed}=history.at(-1);
    const rest=rows.map(x=>x.n).filter(n=>![...early,...late,...fixed].includes(n));
    const free=early.concat(rest,late);
    const proposed=rows.map(x=>fixed.includes(x.n)?x:rows[free.shift()-j.i-1]);
    const changed=proposed.some((r,i)=>r!==rows[i]);
    if(cmd.op==='apply'){
      if(!changed)return say(false,'The paused actions are already in that order. Nothing ran.');
      j.previousOrder={index:j.i,steps:j.steps};
      j.steps=j.steps.slice(0,j.i).concat(proposed.map(r=>r.step));
      return say(true,'Remaining order updated. Nothing ran.\n'+actionList(j,'left')+'\nSay “undo reorder” to restore the original order or “which steps can run now?” to check controls.');
    }
    s.priorityDraft={job:j,steps:j.steps,index:j.i,stamp,history};
    const lines=['Preview only. Nothing moved or ran. Proposed order using current numbers — '+proposed.map(x=>x.n).join(', ')+'.'];
    proposed.forEach((r,i)=>{
      const role=fixed.includes(r.n)?'fixed':early.includes(r.n)?'prioritized':late.includes(r.n)?'deferred':'original relative order';
      lines.push('Action '+r.n+' → position '+(j.i+i+1)+' • '+r.step.name+' • '+role+
        (r.unavailable.length?' • cannot confirm '+r.unavailable.map(k=>controlNames[k]).join(' and '):'')+'.');
    });
    const blocked=proposed.findIndex(x=>x.unavailable.length);
    if(blocked>=0)lines.push(blocked?'After adoption, stop before position '+(j.i+blocked+1)+' until controls are available.':'The proposed next action needs a control check before running.');
    lines.push('Use current numbers for edits. Say “keep step '+rows[0].n+' in place”, “undo priority change” or “discard proposed order”.'+
      (changed?' Say “apply proposed order” to change only the queue.':' The proposed order matches the current one.'));
    return say(true,lines.join('\n'));
  }
  // Check only controls advertised during approval. A legacy adapter that did
  // not advertise a tool cannot support a positive readiness claim for it.
  function reviewQueue(env,s,j,mode,previous){
    if(typeof env.desk!=='function')return say(false,'Chart controls are disconnected. Reconnect the page first.');
    const available=new Map();
    const rows=j.steps.slice(j.i).map((step,k)=>{
      const tools=actionControls(step);
      const unknown=tools.filter(key=>!j.controls?.has(key));
      const missing=tools.filter(key=>{
        if(!j.controls?.has(key))return false;
        if(!available.has(key))available.set(key,!!env.deskCan?.(key));
        return !available.get(key);
      });
      return {step,n:j.i+k+1,unknown,missing,ready:!missing.length&&!unknown.length};
    });
    const names=keys=>keys.map(key=>controlNames[key]).join(' and ');
    const ready=rows.filter(r=>r.ready),waiting=rows.filter(r=>!r.ready);
    const prefix=rows.findIndex(r=>!r.ready),count=prefix<0?rows.length:prefix;
    const proposal=ready.concat(waiting);
    const move=!j.failure&&ready.length>count&&rows.every(r=>r.step.do==='draw'&&!r.unknown.length);
    const stamp=JSON.stringify(rows.map(r=>[r.missing,r.unknown]));
    if(mode==='apply'){
      if(!move||previous?.job!==j||previous.order!==j.steps||previous.index!==j.i||previous.stamp!==stamp)
        return say(false,'Review the current controls first. Say “which steps can run now?” Nothing moved or ran.');
      j.previousOrder={index:j.i,steps:j.steps};
      j.steps=j.steps.slice(0,j.i).concat(proposal.map(r=>r.step));
      return say(true,'Only the remaining order changed. Nothing ran.\n'+actionList(j,'left')+
        '\nSay “continue through action '+(j.i+ready.length)+'” to stop before the first unavailable control, or “undo reorder”.');
    }
    const lines=['Panel '+j.panel+' • '+where(j.want)+' • remaining controls. Nothing ran.'];
    for(const r of rows){
      const status=[];
      if(r.missing.length)status.push('Needs '+names(r.missing));
      if(r.unknown.length)status.push('Cannot verify '+names(r.unknown));
      if(r.ready)status.push(prefix!==-1&&r.n>j.i+prefix+1?'Controls ready, waiting behind an earlier action':'Controls ready');
      lines.push(r.n+'. '+r.step.name+' — '+status.join('. ')+'.');
    }
    if(j.failure)lines.push('The stopped action needs review before reordering. Check for partial changes. '+j.failure);
    else if(!count)lines.push('I can’t confirm the next action is ready.');
    else if(count===rows.length)lines.push('All remaining controls are available.');
    else lines.push('In this order, say “continue through action '+(j.i+count)+'” to stop before action '+(j.i+count+1)+'.');
    if(move){
      s.readyOrder={job:j,order:j.steps,index:j.i,stamp};
      lines.push('Suggested order using current action numbers — '+proposal.map(r=>r.n).join(', ')+'.',
        'Say “apply ready-first order” to move the available items ahead. This only changes the queue.');
    }
    return say(true,lines.join('\n'));
  }
  function reorderPending(j,cmd){
    const {from,op}=cmd,first=j.i,last=j.steps.length-1;
    const to=op==='next'?first:op==='last'?last:cmd.to;
    if(j.failure)return say(false,'Resolve the stopped action before changing order. Say “next step” to retry just that action.');
    if(op==='restore'){
      if(!j.previousOrder||j.previousOrder.index!==first)return say(false,'There is no earlier order at this pause.');
      j.steps=j.previousOrder.steps;
      delete j.previousOrder;
    }else{
      if(!j.steps[from]||!j.steps[to]||from===to||Math.min(from,to)<first)
        return say(false,'Choose two different remaining actions. Say “show remaining steps” for their numbers.');
      if(j.steps.slice(Math.min(from,to),Math.max(from,to)+1).some(x=>x.do!=='draw'))
        return say(false,'Panel changes, chart switches and removals must stay in order. Only pending drawings and indicators can move.');
      const next=j.steps.slice(),target=next[to];
      if(op==='swap')[next[from],next[to]]=[next[to],next[from]];
      else{
        const [item]=next.splice(from,1);
        next.splice(next.indexOf(target)+Number(op==='after'||op==='last'),0,item);
      }
      if(next.every((x,i)=>x===j.steps[i]))return say(true,'Those actions are already in that order.\n'+actionList(j,'left'));
      j.previousOrder={index:first,steps:j.steps};
      j.steps=next;
    }
    return say(true,'Remaining execution order only. Nothing ran.\n'+actionList(j,'left')+
      '\nSay “next step” for one action or “continue all” to finish.'+(j.previousOrder?' Say “undo reorder” to restore the prior order.':''));
  }
  // The calendar is optional. Start it alongside approved work, never during a preview.
  function calendarForPlan(env,job){
    if(job.work?.replay||typeof env.events!=='function')return null;
    const s=state(env),at=env.now(),last=s.calendar;
    if(last&&at>=last.at&&at-last.at<30000)return last;
    const entry={at};
    s.calendar=entry;
    entry.ready=Promise.resolve().then(()=>s.calendar===entry?env.events():[]).catch(()=>[]).then(rows=>{
      if(Array.isArray(rows)&&rows.length)return rows;
      if(s.calendar===entry)s.calendar=null;
      return [];
    });
    return entry;
  }
  async function calendarNote(env,job,entry){
    if(!entry)return '';
    let timer;
    try{
      const rows=await Promise.race([entry.ready,new Promise(resolve=>{timer=setTimeout(()=>resolve([]),200);})]);
      const now=env.now();
      if(!rows.length||state(env).calendar!==entry||now<entry.at||now-entry.at>=30000)return '';
      const st=env.chartState();
      if(st.market!==job.want.market||st.frame!==job.want.frame||st.activeChart!==job.panel||env.drawingChart?.(st)?.replay?.())return '';
      let first=Infinity,name='';
      for(const row of rows){
        if(typeof row?.key!=='string'||!/^(?:USD|ALL)\|/.test(row.key))continue;
        const at=Date.parse(row.at),label=row.key.split('|')[1].trim();
        if(label&&at>now&&at-now<2*HOUR&&at<first){first=at;name=label;}
      }
      if(!name)return '';
      const minutes=Math.ceil((first-now)/60000);
      return 'Heads-up: '+name+' in '+(first-now<60000?'less than a minute':minutes+' minute'+(minutes===1?'':'s'))+'.';
    }catch{return '';}finally{if(timer!=null)clearTimeout(timer);}
  }
  /* Runs the steps one at a time and looks at the page before and after each. What is done stays; what is left waits for “continue”. */
  // Never race a chart mutation against a stop signal. Its acknowledgement
  // determines ownership and which items can be undone without touching the
  // user's existing work. Reads, unlike mutations, can be abandoned at once.
  function interrupt(env){
    const s=STATE.get(env);
    if(!s)return false;
    if(s.running){
      s.running.stopRequested=true;
      s.running.single=true;
      return true;
    }
    if(!s.approval&&!s.reading?.cancel)return false;
    if(s.approval)s.approval.stopped=true;
    s.reading?.cancel?.();
    s.reading=null;
    return true;
  }
  function requestedPause(env,job){
    const s=state(env);
    if(!job.evidence&&job.steps[job.i].do==='draw')job.evidence=previewChart(env)?.key;
    s.paused=job;s.near=!job.detached;s.at=env.now();
    const done=job.said.filter((_,i)=>!job.skipped?.includes(i));
    return say(true,'Paused before action '+(job.i+1)+' of '+job.steps.length+' — '+job.steps[job.i].name+'.\n'+
      'Completed — '+(done.join(', ')||'nothing')+'. '+(job.pending?'Cleanup is incomplete. Say “undo”.':job.detached?
        'The conversation changed. Say “undo” or “cancel”.':
        'Say “next step” to run one action, “continue all” to finish, “cancel” to keep completed work or “undo” to take it back.'));
  }
  async function go(env,job,stopAfter=null){
    const s=state(env);s.running=job;
    job.stopRequested=false;
    try{
      job.calendar=calendarForPlan(env,job);
      while(job.i<job.steps.length){
        // Immediate desk promises can otherwise starve the Stop button
        // until every step in a long plan has already finished.
        if(job.i&&!job.stopRequested&&typeof document!=='undefined'){
          if(typeof globalThis.scheduler?.yield==='function')await globalThis.scheduler.yield();
          else await new Promise(resolve=>setTimeout(resolve,0));
        }
        const x=job.steps[job.i];
        if(s.running!==job)return say(false,'Stopped: another plan took over.');
        if(job.stopRequested)return requestedPause(env,job);
        try{
          if(job.i){
            const missing=missingControls(env,job,job.i+1);
            if(missing)throw Object.assign(Error(missing),{plain:true});
          }
          if(x.do==='panel'){
            await env.desk({do:'panel',n:x.n});
            if(env.chartState()?.activeChart!==x.n)throw Object.assign(Error('Panel '+x.n+' was not selected.'),{plain:true});
          }
          else if(x.do==='chart'){
            if(job.panel&&env.chartState()?.activeChart!==job.panel)throw Object.assign(Error('Select panel '+job.panel+' first.'),{plain:true});
            await env.desk({do:'charts',list:[{k:x.k,tf:x.tf}]});const bad=onChart(env,job.want,job.panel);if(bad)throw Object.assign(Error(bad),{plain:true});}
          else{const bad=onChart(env,job.want,job.panel);if(bad)throw Object.assign(Error(bad),{plain:true});
            const evidence=previewChart(env)?.key;
            if(job.evidence&&job.evidence!==evidence)throw Object.assign(Error('The candles changed. Undo and request a new preview.'),{plain:true});
            if(!job.evidence)job.evidence=evidence;
            if(x.do==='drop'){job.kept.push(...await takeOff(env,job.want.market,x.x));job.have=job.have.filter(y=>y!==x.x);}
            else{
              if(job.pending){
                job.kept.push(...await takeOff(env,job.want.market,job.pending));
                job.pending=null;
                const changed=onChart(env,job.want,job.panel);
                if(changed)throw Object.assign(Error(changed),{plain:true});
                if(job.stopRequested){job.failure=null;return requestedPause(env,job);}
              }
              const {signal,...item}=x.x;
              const applied=await drawOne(env,job.want.market,item,job);
              job.have.push(applied);
              (job.confirmations??=new Map()).set(x,applied);
              // Only new, confirmed draws can teach a pair. Restored and retained
              // drawings, blocked readings and empty marker fallbacks do not count.
              if(signal&&(applied.script?.shown===true||applied.script?.own===true||applied.stored.length))job.signals.push(signal);
            }}
          job.said.push(x.name);job.i++;job.failure=null;
          if(job.stopRequested&&job.i<job.steps.length)return requestedPause(env,job);
          if((stopAfter==null?job.single:job.i>=stopAfter)&&job.i<job.steps.length)return pauseAfter(env,job);
        }catch(e){
          rememberStop(x,job,plainError(e));
          job.failure=plainError(e);
          (job.stops??=new Map()).set(x,(job.stops?.get(x)||0)+1);
          s.paused=job;s.near=!job.detached;s.at=env.now();const left=job.steps.slice(job.i+1);
          const completed=job.said.filter((_,i)=>!job.skipped?.includes(i));
          const skipped=job.skipped?.map(i=>job.steps[i].name)||[];
          return say(false,(completed.length?'Done so far: '+completed.join(', ')+'.\n':'')+(skipped.length?'Skipped — '+skipped.join(', ')+'.\n':'')+'I stopped at “'+x.name+'”: '+plainError(e)+(left.length?'\nStill waiting: '+left.map(y=>y.name).join(', ')+'.':'')+(job.pending?'\nCleanup is incomplete. Say “continue” to retry cleanup first or “undo”.':x.do==='draw'?'\nSay “continue” to try it again, “skip that step”, or “undo”.':'\nSay “continue” to retry or “undo”.'));
        }
      }
      s.paused=null;return null;
    }finally{if(s.running===job)s.running=null;}
  }
  const current=s=>s.done.at(-1)||null;
  function keep(env){const s=state(env),c=s.done.slice(-5);store(env,p=>{p.done=c.map(x=>({want:x.want,spec:x.spec,have:x.have.map(({shapes,marks,source,...y})=>y),at:x.at,linked:x.linked,from:x.from,...(x.removed?{removed:x.removed}:{})}));});}
  function recall(env){const s=state(env);if(s.recalled)return;s.recalled=true;const p=store(env);if(!s.done.length&&Array.isArray(p.done))s.done=p.done.filter(x=>x&&x.want&&x.spec?.items&&Array.isArray(x.have)&&env.now()-x.at<7*24*HOUR).map(x=>({...x,have:x.have.map(y=>({shapes:[],...y}))}));}
  // Execution numbers can differ from preview numbers. Keep a short-lived
  // account of the order actually used, without retaining raw desk replies.
  function executionReceipt(s,job){
    if(job.detached)return null;
    const rows=job.steps.map((step,i)=>{
      const skipped=!!job.skipped?.includes(i),stops=job.stops?.get(step)||0;
      const applied=job.confirmations?.get(step),added=[],existing=[];
      if(applied){
        for(const ind of applied.inds)(ind.own?added:existing).push([ind.t.toUpperCase(),ind.n].filter(Boolean).join(' '));
        const n=applied.stored.length;
        if(n)added.push(n+' saved drawing'+(n===1?'':'s'));
        if(applied.script?.own===true)added.push('signal');
        if(applied.script?.own===false)existing.push('signal');
      }
      const kind=skipped?'skipped':step.do==='drop'?'removal':step.do!=='draw'?'switch':added.length?'added':
        existing.length?'reused':'no addition confirmed';
      return {n:i+1,name:step.name,kind,stops,added,existing,unknown:!!applied?.script&&typeof applied.script.own!=='boolean'};
    });
    const unchanged=job.have.filter(item=>!job.steps.some(step=>job.confirmations?.get(step)===item)).map(item=>item.title);
    const blocked=(job.work?.parts||[]).filter(p=>p.blocked).map(p=>title(p.it)+' — '+p.blocked);
    return {rows,blocked,unchanged,kept:job.kept.slice(),owner:current(s),at:s.at,panel:job.panel};
  }
  function receiptQuestion(text,s){
    if(!s?.receipt||!s.near||s.paused||s.draft||s.asking||s.pick||typeof text!=='string'||text.length>130)return null;
    const q=text.trim().toLowerCase().replace(/\s+/g,' ').replace(/[.?!]+$/,'').replace(/^(?:please |can you |could you )+/,'');
    if(/^(?:(?:show|read|review|explain|repeat)(?: me)? (?:the |my |that |last )*(?:plan|execution) receipt|what (?:actually ran|did you (?:actually )?(?:apply|change|add)) (?:in|on|for) (?:the |that |my |last )*plan)$/.test(q))return {filter:'all'};
    const filter=/^(?:show|list|which were|what were) (?:me )?(?:the )?(added|reused|skipped|retried|blocked|unchanged|removed|switch) (?:actions|steps|items) (?:on|in|from) (?:the |that |my |last )*(?:receipt|plan)$/.exec(q);
    if(filter)return {filter:filter[1]};
    const pick=/^(?:(?:explain|show|inspect|read) (?:me )?(?:the )?)?(?:(first|last|next|previous|current) (?:receipt|completed) (?:action|step)|(?:receipt (?:action|step)|(?:action|step)) (?:number )?([a-z0-9]+)(?: (?:of|on|in) (?:the |my )?receipt)?)$/.exec(q);
    if(pick&&(/\breceipt\b/.test(q)||s.receipt.position!=null&&pick[1]))return {move:pick[1],n:pick[2]&&(stepWords.indexOf(pick[2])>0?stepWords.indexOf(pick[2]):Number(pick[2]))};
    if(s.receipt.position!=null&&/^(?:did (?:that|it) (?:already exist|need a retry)|was (?:that|it) already (?:there|on the chart)|what did that (?:step|action) (?:add|change))$/.test(q))return {move:'current'};
    return null;
  }
  function readReceipt(env,s,r,request){
    const st=env.chartState?.(),age=env.now()-r.at;
    if(s.receipt!==r||current(s)!==r.owner||!s.near||s.paused||s.draft||!(age>=0&&age<120000))
      return say(false,'That execution receipt expired or was superseded. No chart action ran.');
    if(!st||st.activeChart!==r.panel||st.market!==r.owner.want.market||st.frame!==r.owner.want.frame)
      return say(false,'Return to the panel and timeframe used for this plan to inspect its receipt.');
    const lead='Execution receipt • panel '+r.panel+' • '+where(r.owner.want)+'. Recorded at completion. No live check or chart change.';
    const line=x=>x.n+'. '+x.name+' — '+x.kind+'.'+(x.added.length?' Added '+x.added.join(', ')+'.':'')+
      (x.existing.length?' No new ownership recorded for '+x.existing.join(', ')+'.':'')+(x.unknown?' Signal ownership unconfirmed.':'')+
      (x.stops?' Stopped '+x.stops+' time'+(x.stops===1?'':'s')+' before '+(x.kind==='skipped'?'being skipped.':'completion.'):'');
    const {filter,move}=request;
    if(filter){
      const lines=r.rows.filter(x=>filter==='all'||filter==='retried'&&x.stops&&x.kind!=='skipped'||filter==='removed'&&x.kind==='removal'||filter==='reused'&&x.existing.length||x.kind===filter).map(line);
      if((filter==='all'||filter==='unchanged')&&r.unchanged.length)lines.push('Retained from the earlier plan • '+r.unchanged.join(', ')+'.');
      if((filter==='all'||filter==='blocked')&&r.blocked.length)lines.push('Blocked before execution • '+r.blocked.join(', ')+'.');
      if((filter==='all'||filter==='removed')&&r.kept.length)lines.push('Left in place • '+r.kept.join(', ')+'.');
      if(filter==='all'&&r.rows.length)lines.push('Say “explain receipt action one” to inspect an action.');
      return say(true,[lead,...(lines.length?lines:['No matching actions recorded.'])].join('\n'));
    }
    const n=move==='first'?1:move==='last'?r.rows.length:move==='next'?(r.position??0)+1:move==='previous'?(r.position??r.rows.length+1)-1:move==='current'?r.position:request.n;
    const row=r.rows[n-1];
    if(!row)return say(false,'No matching receipt action. The selection is unchanged.');
    r.position=n;
    return say(true,lead+'\n'+line(row)+(row.stops?'':' No stop recorded for this action.'));
  }
  async function finish(env,job){
    state(env).receipt=null;
    if(job.skipped?.length===job.steps.length&&job.steps.length){
      const s=state(env);s.paused=null;s.draft=null;s.past=[];
      return say(true,'All actions were skipped. Nothing was applied.');
    }
    const s=state(env);s.done.push({want:job.want,spec:job.spec,have:job.have,at:env.now(),linked:job.linked,from:job.from});if(s.done.length>10)s.done.shift();s.draft=null;s.past=[];s.near=!job.detached;s.at=env.now();keep(env);
    const completed=job.said.filter((_,i)=>!job.skipped?.includes(i));
    const w=job.work,L=[completed.length?'Done on '+where(job.want)+': '+completed.join(', ')+'. I checked each one on the chart.':job.skipped?.length?'No actions completed.':'The chart already shows all of it.'];
    s.receipt=executionReceipt(s,job);
    if(s.receipt&&job.steps.length>1)L.push('Say “show the plan receipt” to review what actually ran.');
    if(job.stopRequested)L.push('The last action was already in progress when you stopped me. It finished and there are no actions left.');
    if(job.skipped?.length)L.push('Skipped — '+job.skipped.map(i=>job.steps[i].name).join(', ')+'.');
    if(job.kept.length)L.push('Left in place: '+job.kept.join(', ')+'.');
    const near=w?.parts.flatMap(p=>p.levels||[]).filter(x=>!/^(?:EMA|SMA|WMA|HMA)/.test(x.name)).map(x=>({...x,d:x.low!=null&&w.last>=x.low&&w.last<=x.high?0:Math.min(...[x.low??x.price,x.high??x.price].map(v=>Math.abs(v-w.last)))})).sort((a,b)=>a.d-b.d)[0];
    if(near)L.push(near.d===0?'Price is inside the '+near.name+' now.':near.d<0.05*w.atr?'Price is at the '+near.name+' now.':'Nearest to price: '+near.name+' at '+w.fmt(near.low!=null?(w.last>near.high?near.high:near.low):near.price)+', '+(near.d/w.atr).toFixed(1)+' average candles away.');
    if(job.signals.length&&learningAllowed(env))store(env,p=>{
      if(p.learn===false)return;
      const day=new Date(env.now()).toISOString().slice(0,10),H=Array.isArray(p.pairs)?p.pairs:[];
      for(const {type,a,b,frame=job.want.frame} of job.signals){
        const {market}=job.want;
        if(!H.some(h=>h&&h.day===day&&h.a===a&&h.b===b&&h.type===type&&h.market===market&&h.frame===frame))
          H.push({a,b,type,day,market,frame});
      }
      p.pairs=H.slice(-30);
    });
    const note=await calendarNote(env,job,job.calendar);
    if(note)L.push(note);
    L.push('Say “undo only your last change” to take it back.');
    return say(true,L.join('\n'));
  }
  function learningAllowed(env){
    try{return !env.plannerLearningAllowed||env.plannerLearningAllowed()===true;}catch{return false;}
  }
  function pairHistory(env,spec={},type=null){
    if(!learningAllowed(env))return {paused:true};
    const p=store(env);
    if(p.learn===false)return {paused:true};
    const st=env.chartState?.();
    if(!st||st.ready===false)return {missing:true};
    const cell=env.drawingChart?.(spec.panel?{...st,activeChart:spec.panel}:st);
    if(spec.panel&&!cell)return {missing:true};
    const market=spec.market||cell?.market?.()||st.market,frame=spec.frame||cell?.interval?.()||st.frame;
    if(!market||!frame)return {missing:true};
    const today=new Date(env.now()).toISOString().slice(0,10);
    const rows=(Array.isArray(p.pairs)?p.pairs.slice(-30):[]).filter(x=>x&&
      ['ema','sma','wma','hma'].includes(x.type)&&(!type||x.type===type)&&
      Number.isInteger(x.a)&&Number.isInteger(x.b)&&x.a>=2&&x.a<x.b&&x.b<=1000&&
      typeof x.day==='string'&&/^\d{4}-\d\d-\d\d$/.test(x.day)&&x.day<=today&&
      Number.isFinite(Date.parse(x.day))&&new Date(x.day).toISOString().startsWith(x.day));
    const groups=[
      [where({market,frame}),rows.filter(x=>x.market===market&&x.frame===frame)],
      [market.toUpperCase()+' across intervals',rows.filter(x=>x.market===market)],
      ['older approvals without a recorded chart',rows.filter(x=>!x.market&&!x.frame)]
    ];
    let first;
    for(const [index,[scope,list]] of groups.entries()){
      const counts=new Map();
      for(const {type,a,b,day,frame} of list){
        const key=[type,a,b].join('|');
        if(!counts.has(key))counts.set(key,{type,a,b,dates:new Set(),intervals:{}});
        const entry=counts.get(key);
        entry.dates.add(day);
        const interval=typeof frame==='string'&&Object.hasOwn(FRAME_SEC,frame)?frame:'unspecified';
        const days=entry.intervals[interval]??=[];
        if(!days.includes(day))days.push(day);
      }
      const ranked=[...counts.values()].map(x=>({...x,days:x.dates.size,dates:[...x.dates].sort()})).sort((a,b)=>b.days-a.days);
      if(!ranked.length)continue;
      const result={scope,market,frame,ranked,top:ranked.filter(x=>x.days===ranked[0].days)};
      first??=result;
      if(ranked[0].days>=2)return result;
      if(index===1)break; // Prefer even sparse market evidence over unscoped legacy approvals.
    }
    return first||{scope:groups[0][0],ranked:[],top:[]};
  }
  const pairName=h=>h.type.toUpperCase()+' '+h.a+'/'+h.b;
  const pairStamp=h=>JSON.stringify([h.market,h.frame,h.scope,h.ranked]);
  function pairFollowup(q){
    const cmd=q.replace(/^(?:and |please |can you |could you )+/,'').replace(/[?!.]+$/,'');
    if(/^(?:why (?:that pair|those averages|the tie|are they tied)|how did you (?:choose|count|rank) (?:them|that|those|these pairs)|what did you count)$/.test(cmd))return {mode:'reason'};
    if(/^(?:which (?:timeframes|intervals) (?:did you count|were those on|did i use)|break (?:it|that|them) down by (?:timeframe|interval))$/.test(cmd))return {mode:'intervals'};
    if(/^(?:which (?:one|pair) did i (?:use|approve) (?:last|most recently)|which was (?:the )?most recent)$/.test(cmd))return {mode:'recent'};
    const period=/^(?:what about|show|compare|count)(?: approvals)?(?: (?:in|for))? (?:the )?(?:last|past) (\d{1,2}|seven|fourteen|thirty) (?:utc )?days$/.exec(cmd);
    if(period)return {mode:'period',days:Number(period[1])||({seven:7,fourteen:14,thirty:30})[period[1]]};
    const num=x=>({first:1,second:2,third:3,fourth:4,fifth:5})[x]??Number(x);
    const compare=/^compare (?:the )?(?:pairs? )?(first|second|third|fourth|fifth|[1-5]) (?:and|with|vs) (?:the )?(?:pair )?(first|second|third|fourth|fifth|[1-5])(?: (?:ones|pairs))?$/.exec(cmd);
    if(compare)return {mode:'compare',a:num(compare[1]),b:num(compare[2])};
    const select=/^(preview|show|explain|use) (?:me )?(?:the )?(?:pair )?(first|second|third|fourth|fifth|[1-5])(?: (?:one|pair|option))?$/.exec(cmd);
    if(select)return {mode:/^(?:use|preview)$/.test(select[1])&&!q.includes('?')?'preview':'detail',a:num(select[2])};
    return null;
  }
  function describePairs(history,follow,now){
    const shown=history.ranked.slice(0,5),a=shown[follow.a-1],b=shown[follow.b-1];
    const info=lines=>say(true,[history.scope+' · recorded approvals',...lines].join('\n'));
    if(!shown.length)return say(false,explainPair(history));
    if(follow.a&&!a||follow.b&&!b)return say(false,'Choose a pair from 1 to '+shown.length+'.');
    if(follow.mode==='reason'){
      const top=history.top;
      return info(['I check the exact chart first, then the same market across intervals if fewer than two days qualify. Older records without a chart are a last resort.',
        'Each pair counts once per UTC date, even when repeated. I retain up to 30 approval records.',
        top[0].days<2?'No pair has two distinct approval dates.':top.length>1?top.length+' pairs tied on '+top[0].days+' days. I won’t pick one automatically.':
        pairName(top[0])+' leads on '+top[0].days+' days.'+(shown[1]?' The next pair has '+shown[1].days+'.':'')]);
    }
    if(follow.mode==='intervals')return info(shown.map(x=>pairName(x)+' · '+Object.entries(x.intervals).map(([frame,days])=>frame+' ('+days.slice().sort().join(', ')+')').join(' · ')).concat('A date shared by two intervals counts once.'));
    if(follow.mode==='recent'){
      const last=history.ranked.map(x=>x.dates.at(-1)).sort().at(-1);
      const names=history.ranked.filter(x=>x.dates.at(-1)===last).map(pairName);
      return info([last+' UTC · '+names.join(', ')+(names.length>1?'. I don’t know their order within that day.':'.')]);
    }
    if(follow.mode==='period'){
      if(!follow.days||follow.days>30)return say(false,'Choose a window of 1 to 30 days.');
      const dates=n=>new Date(now-n*DAY*1000).toISOString().slice(0,10);
      const start=dates(follow.days-1),prior=dates(2*follow.days-1);
      return info(['UTC '+start+' through '+dates(0)+' compared with '+prior+' through '+dates(follow.days)+'.',
        ...shown.map(x=>{
          const current=x.dates.filter(day=>day>=start).length,previous=x.dates.filter(day=>day>=prior&&day<start).length;
          return pairName(x)+' · '+current+' recorded day'+(current===1?'':'s')+' vs '+previous+' previously.';
        }),'Only retained records count. Missing dates don’t prove inactivity.']);
    }
    if(follow.mode==='compare'){
      if(a===b)return say(false,'Choose two different pairs.');
      const overlap=a.dates.filter(day=>b.dates.includes(day));
      return info([pairName(a)+' · '+a.days+' days vs '+pairName(b)+' · '+b.days+' days.',
        'Shared UTC dates · '+(overlap.join(', ')||'none')+'.',
        ...[a,b].map(x=>pairName(x)+' only · '+(x.dates.filter(day=>!overlap.includes(day)).join(', ')||'none')+'.')]);
    }
    return info([pairName(a)+' · '+a.days+' approval days · '+a.dates.join(', ')+'.','Say “preview pair '+follow.a+'” to review both averages.']);
  }
  function explainPair(history){
    if(history.paused)return 'Chart habit learning is paused or unavailable. Name the averages directly.';
    if(history.missing)return 'Open the chart you want me to check first.';
    const {scope,top,ranked}=history;
    if(!top.length)return 'No matching pair approvals for '+scope+'. I need approvals on two separate UTC days to learn a usual pair.';
    const lines=ranked.slice(0,5).map((x,i)=>(i+1)+'. '+pairName(x)+' — '+x.days+' UTC day'+(x.days===1?'':'s')+' ('+x.dates.join(', ')+').');
    const verdict=top[0].days<2?'I need a second day of approvals.':top.length>1?'There’s a tie. Name the pair you want.':
      'Your usual pair is '+pairName(top[0])+'. Say “preview my usual '+top[0].type.toUpperCase()+'s” to see it.';
    return [scope+' · approved crossover history',...lines,verdict,'Ask “Which timeframes did you count?” or “Preview pair 1”.'].join('\n');
  }
  function executionPlan(s,d,w){
    const base=d.base&&current(s)===d.base&&d.base.want.market===w.want.market?d.base:null,have=base?base.have.slice():[];
    const objs=objects(w).map(o=>have.find(h=>h.edited&&h.title===o.title)||o).concat(have.filter(h=>h.kind==='mine'||h.kind==='alert'));
    return {steps:steps(have,objs,w),signals:[],i:0,said:[],kept:[],have,want:w.want,panel:w.panel,spec:d.spec,work:w,linked:!!base,from:w.same?null:w.now0};
  }
  async function approve(env,expected,ticket,single=false){
    const s=state(env),d=s.draft;if(!d||expected&&d!==expected||s.planTicket!==ticket)return say(false,'The plan changed. Look at the new one before approving.');
    if(unresolvedSteps.has(d))return say(false,correctionHold);
    const savedChanged=()=>d.savedChoice&&(s.planTicket!==ticket||!sameSavedChoice(env,d.savedChoice));
    const refresh=()=>{s.draft=null;s.past=[];return say(false,'The saved plan or chart changed since you chose it. Compare the plans again. Nothing was applied.');};
    if(savedChanged())return refresh();
    if(!d.can)return say(false,'There is nothing in this plan I can draw. Change it first.');
    const check=s.approval={stopped:false};
    let w;
    try{w=await workOut(env,d.spec);}
    finally{if(s.approval===check)s.approval=null;}
    if(s.draft!==d)return say(false,'The plan changed while I was checking it.');
    if(check.stopped)return say(false,'Stopped before applying the plan. Nothing ran. Review the preview before approving again.');
    if(savedChanged())return refresh();
    if(w.error)return say(false,w.error+' The plan is kept.');
    if(w.replay!==d.work.replay||w.panel!==d.work.panel||w.now0.market!==d.work.now0.market||w.now0.frame!==d.work.now0.frame){d.beforeRefresh=d.work;d.work=w;d.print=print(w);return say(false,'The chart changed since the preview. Here is the plan for it now.\n'+describe(w,d));}
    if(print(w)!==d.print){const old=new Map(d.work.parts.map(p=>[title(p.it),print({parts:[p]})])),diff=w.parts.filter(p=>old.get(title(p.it))!==print({parts:[p]})).map(p=>title(p.it));d.beforeRefresh=d.work;d.work=w;d.print=print(w);d.can=w.parts.some(p=>!p.blocked);return say(false,'New candles changed '+diff.join(', ')+', so I did not draw yet.\n'+describe(w,d));}
    if(s.planTicket!==ticket)return say(false,'The conversation changed. Review the plan before approving.');
    const job=executionPlan(s,d,w);
    job.controls=new Set(job.steps.flatMap(actionControls).filter(k=>env.deskCan?.(k)));
    job.single=single;
    s.draft=null;return await go(env,job)||finish(env,job);
  }
  async function undo(env,all){
    const s=state(env);recall(env);
    if(s.paused){
      const j=s.paused,before=j.linked?current(s)?.have||[]:[];
      const check=()=>onChart(env,j.want,j.panel);
      // Record each successful reversal immediately so another undo can resume.
      j.undoing=true;
      try{
        if(j.pending){const bad=check();if(bad)return say(false,bad+' Return there and say “undo”.');
          j.kept.push(...await takeOff(env,j.want.market,j.pending));j.pending=null;}
        for(const x of j.have.filter(x=>!before.includes(x))){
          const bad=check();if(bad)return say(false,bad+' Return there and say “undo”.');
          j.kept.push(...await takeOff(env,j.want.market,x));j.have.splice(j.have.indexOf(x),1);
        }
        for(const x of before.filter(x=>!j.have.includes(x))){
          const bad=check();if(bad)return say(false,bad+' Return there and say “undo”.');
          const again=await drawOne(env,j.want.market,await refill(env,x),j);
          before[before.indexOf(x)]=again;j.have.push(again);
        }
      }catch(e){return say(false,'Undo stopped. '+plainError(e)+' Say “undo” again to finish.');}
      s.paused=null;const kept=j.kept;
      keep(env);return say(true,'Took back the unfinished plan.'+(kept.length?' Left in place: '+kept.join(', ')+'.':'')+' Your own drawings are untouched.');}
    const c=current(s);if(!c)return null;
    const st=env.chartState?.();if(!st||st.market!==c.want.market)return say(false,'My last change is on '+where(c.want)+'. Open that market and say it again.');
    const kept=[],prior=c.linked&&!all?s.done.at(-2):null,names=[];
    if(!all&&Array.isArray(c.removed)){
      // Restore just the removed parts. Siblings may have been edited in the meantime.
      const k=c.want.market;
      if(prior?.want.market!==k||!env.deskCan?.('saved')||
        !uniqueSaved(prior.have.flatMap(x=>x.stored||[]),c.removed))
        return say(false,'I cannot verify the original drawing set. Nothing changed.');
      const before=await env.desk({do:'saved',k});
      if(!Array.isArray(before)||current(s)!==c||env.chartState()?.market!==k)
        return say(false,'I cannot verify the chart for undo.');
      const add=c.removed.filter(v=>!before.includes(v)).map(v=>JSON.parse(v));
      if(add.length)await env.desk({do:'shapes',k,add,drop:[]});
      const after=await env.desk({do:'saved',k});
      if(current(s)!==c||!uniqueSaved(after,c.removed))return say(false,'I could not confirm the full restoration. Check the drawings before retrying undo.');
      s.done.pop();s.draft=null;keep(env);s.near=true;s.at=env.now();
      return say(true,'Restored the removed drawings. I left the other drawings in place.');
    }
    const gone=c.have.filter(x=>!prior?.have.some(y=>y.key===x.key));
    for(const x of gone){kept.push(...await takeOff(env,c.want.market,x));names.push(x.title);}
    let back=[];
    if(prior){for(let i=0;i<prior.have.length;i++){const x=prior.have[i],live=c.have.find(y=>y.key===x.key);if(live)prior.have[i]=live;else{prior.have[i]=await drawOne(env,c.want.market,await refill(env,x));back.push(x.title);}}}
    if(all){let i=s.done.length-1;while(s.done[i]?.linked)i--;s.done.length=Math.max(0,i);}else s.done.pop();
    s.draft=null;keep(env);s.near=true;
    const restored=names.length&&names.join()===back.join()||!names.length&&back.length;
    return say(true,(restored?'Put back as it was: '+back.join(', ')+'.':'Taken back: '+(names.join(', ')||'nothing was left of it')+'.'+(back.length?' Put back: '+back.join(', ')+'.':''))+(kept.length?' Left in place: '+kept.join(', ')+'.':'')+(c.from&&!prior?' The chart stays on '+where(c.want)+'; it was '+where(c.from)+'.':'')+' Your own drawings are untouched.');
  }
  // after a reload the shapes of an older plan are known by what the chart stored
  const refill=async(env,x)=>({...x,shapes:x.shapes?.length?x.shapes:(x.stored||[]).map(v=>typeof v==='string'?JSON.parse(v):v)});
  const YES=/^(?:(?:yes|yep|yeah|ok|okay|sure|please|great|good|perfect|cool|nice)[, ]+)*(?:yes|yep|yeah|approve(?:d)?(?: (?:it|that|this|all|them|drawing|the drawing|plan|the plan|preview|the preview|changes?|the changes?))?|apply(?: (?:it|that|this|the plan|plan|all|them|the changes?))?|draw it|do it|go ahead|go for it|looks good|confirm(?: it)?|put it on(?: the chart)?|add it(?: to the chart)?)(?: (?:please|now|then|thanks))*[.! ]*$/;
  const NO=/^(?:(?:no|ok|okay|please)[, ]+)*(?:no|nope|cancel|discard|scrap|drop|forget|never ?mind|stop|abandon|leave)(?: (?:it|that|this|the|my|plan|preview|draft|change|changes|drawing|composite))*[.! ]*$/;
  const WITHOUT=/^(?:(?:yes|yep|yeah|ok|okay|sure|please|just|no)[, ]+)*(?:yes|yep|yeah|sure|ok|okay|go on|continue|carry on|do it|go ahead|skip (?:it|that|them)|ignore (?:it|that|them)|drop (?:it|that)|leave (?:it|that|them) out|without(?: (?:it|that|them))?|(?:do|continue|go on|carry on|go ahead)(?: with)?(?: the rest)?(?: without (?:it|that|them))?|the rest|just the (?:chart|rest|drawing)(?: part)?)[.! ]*$/;
  const REFUSE=/^(?:(?:no|nope|oh|ok|okay|please|wait)[, ]+)*(?:no|don'?t(?: (?:do (?:that|it)|remove (?:that|it)|change (?:that|it)))?|do not(?: do (?:that|it))?|not (?:that|this)(?: one)?|not now|(?:that(?:'s| is) (?:the )?)?wrong(?: one)?)[.! ]*$/;
  /* A question the plan waits on, answered: the answer goes into the slot it was asked for. */
  function clarification(a,raw){
    const kind=a.kind;
    if(!['market','frame','panel','dir','filter','heard','pair','length','box'].includes(kind))return {q:raw};
    const retry=()=>({text:'I need one clear answer. '+a.text});
    const split=raw.split(/\b(?:(?:no[, ]+)?(?:sorry(?:[, ]+i mean(?:t)?)?|wait|i mean(?:t)?|make that|actually|correction|scratch that|or rather))\b/i);
    const corrected=split.length>1;
    const trim=text=>text.replace(/^[, .:;]+|[, .:;!]+$/g,'').replace(/^(?:use|choose|go with|make it|on) (?:the )?/,'').replace(/ please$/,'');
    let q=trim(split.at(-1));
    if(corrected&&(!q||/\?|(?:^| )(?:(?:do )?not|skip|cancel|approve|apply|execute|buy|sell|then|except|without|or)\b/.test(q)))return retry();
    if(corrected&&/\b(?:approve|cancel|undo|apply|execute|buy|sell|save)\b/.test(raw))return retry();
    if(!corrected&&/^(?:approve|cancel|undo|apply|save|use my)\b/.test(raw))return {other:true};
    if(kind!=='panel'&&a.choices?.length){
      const choice=/^(?:the )?(first|second|third|fourth|last|1st|2nd|3rd|4th)(?: one| option| choice)?$/.exec(q);
      if(choice){
        const at=choice[1]==='last'?a.choices.length-1:({first:0,second:1,third:2,fourth:3})[choice[1]]??parseInt(choice[1],10)-1;
        if(a.choices[at]==null)return retry();
        const value=a.choices[at];
        if(kind==='market'||kind==='frame')return {field:kind,value,note:'Selected '+String(value).toUpperCase()+' from the choices.'};
        if(a.tieReview)return {q:String(value),tie:a.tieReview,note:'Selected '+value+' from the tied pairs.'};
        q=String(value);
      }
    }
    const n=normal(q),tokens=lex(n);
    if(kind==='market'||kind==='frame'){
      const matches=tokens.filter(t=>t.t===kind);
      if(!matches.length&&!corrected)return {q:raw};
      if(tokens.some(t=>t.t!==kind&&!/^(?:the|chart|market|timeframe|please|one|only|instead|,|!)$/.test(t.s))){
        if(!corrected&&/\b(?:draw|mark|add|plot|open|switch)\b/.test(raw))return {q:raw,other:true};
        return retry();
      }
      const unique=[...new Set(matches.map(x=>kind==='market'?x.k:x.id))];
      if(unique.length!==1)return retry();
      return {field:kind,value:unique[0],note:corrected?'Correction heard — '+String(unique[0]).toUpperCase()+'.':null};
    }
    if(!corrected)return {q};
    // Only a replacement for the requested field is eligible. Never carry
    // through an approval or another action attached to the corrected answer.
    const forms={
      panel:/^(?:(?:panel|chart|pane) (?:number )?)?(?:~?[1-4]|one|first|second|third|fourth|left|right)(?: panel)?$/,
      dir:/^(?:both|up|down|upward|downward|bullish|bearish)(?: directions?| crosses?)?$/,
      box:/^(?:last )?~?\d+(?: candles?| bars?)?$/,
      heard:/^(?:rsi )?~?\d+(?:\.\d+)?$/,
      filter:/^(?:rsi )?(?:(?:above|below|over|under) )?~?\d+(?:\.\d+)?$/,
      pair:/^(?:(?:ema|sma|wma|hma) )?~?\d+(?: *(?:\/|and|,) *~?\d+)?$/,
      length:/^(?:(?:ema|sma|wma|hma) )?~?\d+(?: *(?:\/|and|,) *~?\d+)?$/
    };
    if(!forms[kind].test(n))return retry();
    if(kind==='pair'||kind==='length'){
      const original=normal(trim(split[0]));
      const type=/^(ema|sma|wma|hma)\b/.exec(original)?.[1];
      const pair=/^(?:(?:ema|sma|wma|hma) )?~?(\d+) *(?:\/|and|,) *~?\d+$/.exec(original);
      if(pair&&/^~?\d+$/.test(n))q=pair[1]+' and '+q;
      if(type&&!/^(ema|sma|hma|wma)\b/.test(n))q=type+' '+q;
    }
    if(kind==='filter'&&/^~?\d+(?:\.\d+)?$/.test(n)){
      const side=/^(?:rsi )?(above|below|over|under) ~?\d+(?:\.\d+)?$/.exec(normal(trim(split.at(-2))));
      if(side)q=side[1]+' '+q;
    }
    return {q,note:'Correction heard — '+normal(q).replace(/~/g,'')+'.',corrected};
  }
  function answer(env,s,q){
    const a=s.asking.asks[0],spec=s.asking.spec,reply=clarification(a,q);
    if(reply.text)return reply;
    if(reply.other)return null;
    const next=edit=>({go:true,edit,note:reply.note,tie:reply.tie});
    if(reply.field)return next(()=>{spec[reply.field]=reply.value;});
    q=reply.q;
    const n=normal(q),num=[...n.matchAll(/~?(\d+(?:\.\d+)?)/g)].map(m=>+m[1]);
    if(reply.corrected&&['pair','length'].includes(a.kind)&&num.some(v=>!Number.isInteger(v)||v<2||v>1000))
      return {text:'Choose whole average lengths from 2 to 1000. '+a.text};
    if(a.kind==='part'){if(a.needsCross&&num.length===2){return next(()=>{const t=/\bsma\b/.test(n)?'sma':'ema';for(const x of num)if(!spec.items.some(y=>y.kind==='ma'&&y.n===x))spec.items.push({kind:'ma',type:t,n:x});spec.items.push({kind:'signal',type:t,a:num[0],b:num[1],dir:'both',rsi:a.filter});});}
      return WITHOUT.test(q)?next():null;}
    if(a.kind==='heard'){
      if(num.length!==1||! /^(?:rsi )?~?\d+(?:\.\d+)?$/.test(n))return null;
      if(a.slot==='rsi'&&(!Number.isInteger(num[0])||num[0]<2||num[0]>200))return {text:'Choose a whole RSI period from 2 to 200.'};
      if(a.slot==='limit'&&num[0]>100)return {text:'Choose an RSI limit from 0 to 100.'};
      return next(()=>{const g=spec.items.find(x=>x.kind==='signal');if(g?.rsi)g.rsi[a.slot==='rsi'?'n':'v']=num[0];for(const b of s.asking.asks)if(b.filter)b.filter[a.slot==='rsi'?'n':'v']=num[0];});
    }
    if(a.kind==='panel'){
      const m=/^(?:(?:use|on|put it on) )?(?:the )?(?:(?:panel|chart|pane) (?:number )?)?(~?[1-4]|one|two|three|four|first|second|third|fourth|left|right)(?: (?:panel|chart|pane))?(?: please)?[.!]*$/.exec(n);
      if(!m)return null;
      const id=ONES[m[1]]||({first:1,second:2,third:3,fourth:4,left:1,right:2})[m[1]]||Number(m[1].replace('~',''));
      return a.choices.includes(id)?next(()=>{spec.panel=id;}):{text:a.text};
    }
    if(a.kind==='market'||a.kind==='frame')return null;
    if(a.kind==='filter'){
      const m=/^(?:rsi (?:is )?)?(?:(above|below|over|under) )?~?(\d+(?:\.\d+)?)$/.exec(n),g=spec.items.find(x=>x.kind==='signal');
      if(!m)return null;
      const v=Number(m[2]);
      if(v>100)return {text:'RSI runs from 0 to 100. Which limit should I use?'};
      const choices=(a.choices||[]).filter(x=>x.endsWith(' '+v));
      const op=m[1]?/^(?:above|over)$/.test(m[1])?'above':'below':choices.length===1?choices[0].split(' ')[0]:null;
      if(!op)return {text:'Above or below '+v+'?'};
      return next(()=>{if(g)g.rsi={n:g.rsi?.n||14,op,v};for(const b of s.asking.asks)if(b.filter)Object.assign(b.filter,{op,v});});}
    if(a.kind==='dir'){const d=/\bboth\b/.test(n)?'both':/\bup|bull/.test(n)?'up':/\bdown|bear/.test(n)?'down':null;return d?next(()=>{const g=spec.items.find(x=>x.kind==='signal');if(g)g.dir=d;}):null;}
    if(a.kind==='hl'){const r=parse('high and low of '+q,{min:1,follow:true}),it=r?.spec.items[0];return it&&['day','week','session'].includes(it.kind)?next(()=>{spec.items.push(...r.spec.items);}):null;}
    if(a.kind==='box')return num.length===1&&num[0]>=2&&num[0]%1===0?next(()=>{spec.items.push({kind:'range',n:num[0]});}):null;
    if(a.kind==='pair'||a.kind==='length'){
      const t=/\b(ema|sma|wma|hma)\b/.exec(n)?.[1]||a.one?.type||a.type||'ema',N=[...new Set((a.one?[a.one.n]:[]).concat(num.filter(x=>x>=2&&x<=1000&&x%1===0)))];
      if(a.kind==='pair'&&/both/.test(a.text||'')&&/\b(?:ema|sma)\b/.test(n)&&!num.length){return next(()=>{const M=spec.items.filter(x=>x.kind==='ma');for(const x of M)x.type=t;spec.items.push({kind:'signal',type:t,a:M[0].n,b:M[1].n,dir:a.dir||'both',...(a.filter?{rsi:a.filter}:{})});});}
      if(a.kind==='pair'&&N.length!==2||!N.length)return null;
      return next(()=>{for(const x of N)if(!spec.items.some(y=>y.kind==='ma'&&y.type===t&&y.n===x))spec.items.push({kind:'ma',type:t,n:x});if(a.kind==='pair')spec.items.push({kind:'signal',type:t,a:N[0],b:N[1],dir:a.dir||'both',...(a.filter?{rsi:a.filter}:{})});});}
    return null;
  }
  function begin(env,r){
    const s=state(env);
    // “my usual averages”: only a pair approved on two different days counts as usual
    const unresolvedChart=r.asks.some(a=>['market','frame','panel'].includes(a.kind));
    for(const a of r.asks.filter(a=>a.usual&&!a.one&&!unresolvedChart)){
      const history=pairHistory(env,r.spec,a.requestedType);
      if(!history.top?.length||history.top[0].days<2)continue;
      if(history.top.length>1){
        a.choices=history.top.map(pairName);
        a.tieReview={stamp:pairStamp(history),panel:env.chartState()?.activeChart,type:a.requestedType};
        a.text='Which pair should I use? '+a.choices.join(' or ')+' tied on '+history.scope+'. Name a pair or say “the second one”.';
        continue;
      }
      const h=history.top[0],t=h.type;
      for(const n of [h.a,h.b])if(!r.spec.items.some(x=>x.kind==='ma'&&x.type===t&&x.n===n))r.spec.items.push({kind:'ma',type:t,n});
      if(a.kind==='pair')r.spec.items.push({kind:'signal',type:t,a:h.a,b:h.b,dir:a.dir||'both',...(a.filter?{rsi:a.filter}:{})});
      r.asks.splice(r.asks.indexOf(a),1);
      r.notes.push('Used your usual '+t.toUpperCase()+' '+h.a+' and '+h.b+', approved on '+h.days+' days ('+history.scope+').');
    }
    if(r.asks.length){s.asking={spec:r.spec,asks:r.asks,notes:r.notes,explain:r.explain,at:env.now()};s.near=true;s.at=env.now();
      return say(false,(r.spec.items.length?'So far: '+r.spec.items.map(title).join(', ')+'.\n':'')+r.asks[0].text+(r.asks.length>1?' ('+r.asks.length+' questions in all.)':''));}
    s.asking=null;return preview(env,{spec:r.spec,notes:r.notes,base:null,explain:r.explain});
  }
  const simple=r=>r.ok&&r.spec.items.every(x=>['ma','ind','day','week'].includes(x.kind)&&!x.only&&!x.which)&&!r.spec.panel&&!r.spec.dayOf;
  /* The one door for the page: null = not for the planner; otherwise {run} which answers and, when approved, draws. */
  /* An older chart command that understands the whole message keeps it: its own typed drawings, a chart setup, a “then … then …” list, or a
     list of steps as long as the parts I read. `others` = {context, plan}, the page's older readers; their answer is handed back unused. */
  // words of the older, narrower studies (comparisons, retests, drawings by number, rules on open / high / low, panels compared): never read as a plan
  const FOREIGN=/\b(?:versus|compar(?:e|ed|ing|ison)|smoothed|spread|blend(?:ed)?|consensus|divergence|envelope|regression|retests?|touches|(?:for|and) (?:breaks|returns)|on (?:high|low|open)s?(?= *(?:$|[,.;\n]| or | and (?:ema|sma|rsi)))|(?:candles?|bars?) ago|half|twice|source|percent|per cent|drawing \d|drawings? (?:one|two|three)|approved|collateral|goals?|remaining|for (?:chart|panel|panels|date|dates|interval|intervals|replays?) |replays?|history|handoff|routine|(?:latest|first|newest|last) (?:\w+ ){0,3}cross(?:ing|over|es)?|(?:must )?cross\w* (?:above|below)[^,]* (?:within|during|in) the (?:last|past|next)|close[ds]? (?:must )?(?:cross\w* )?(?:above|below|over|under)|over (?:the )?last [\w ]{1,14}(?:bars|candles))\b/;
  const RULE=/^(?:either )?(?:ema|sma|wma|rsi|atr|close|price)\b[^,?!]*(?:crosses|above|below|on (?:close|high|low))[^,?!]*\.?$/i;
  const covers=L=>L.reduce((n,x)=>n+(Array.isArray(x.list)?Math.max(1,x.list.length):1),0);
  function yields(raw,r,others){
    if(r.asks.some(x=>x.kind==='panel'))return false;
    const low=raw.toLowerCase();const kinds=new Set(r.spec.items.map(x=>x.kind==='signal'||x.kind==='ma'?'ma':x.kind==='ind'?x.type:x.kind)).size;
    if(r.spec.items.some(x=>x.kind==='price')&&r.asks.length)return false;
    if(/\bfrom (?:the )?(?:swing )?(?:low|high) to\b/.test(low))return true;
    if(kinds<3&&FOREIGN.test(low)&&!(r.spec.look||r.spec.items.some(x=>x.kind==='range'))||kinds<2&&r.ok&&RULE.test(low)&&!VERB.test(low))return true;
    // three different things with nothing unread is a plan, whoever else knows a word of it; zones, lines and crossings have no older list
    const basic=r.spec.items.every(x=>['day','week','ma','ind'].includes(x.kind));
    if(kinds>2&&r.ok&&!basic&&!r.spec.look&&!FOREIGN.test(low))return false;
    if((basic||r.asks.length)&&/\bthen (?:add|show|mark|draw|open|remove|clear|approve|hide|save)\b/.test(raw.toLowerCase()))return true;
    const c=others?.context?.();if(c?.length)return true;
    const L=basic&&others?.plan?.();if(!L?.length)return false;
    if(L.some(x=>/^(?:setup|preview)/.test(x.do||'')))return /\bset(?:ting)? ?up\b|\bsetup\b|\bpreview\b/i.test(raw);
    return covers(L)>=Math.max(r.parts,r.spec.items.length)&&!L.some(x=>/issue|^ask$|missed/i.test(x.do||''));
  }
  // ---------------------------------------------------------------- one drawn piece at a time: list, explain, rank, check, edit, remove
  /* A piece is one thing the reader sees: a zone box with its name, one level with its name, one line, one Fibonacci. Read from what the
     chart stored for Saturn's own drawings, so it is the same after a reload. */
  const KIND_NAME={f:'Fibonacci',t:'trend line',b:'overlap',r:'box'};
  function pieces(c){const out=[];for(const item of c?.have||[]){if(item.code||item.kind==='alert'||item.kind==='signal')continue;let last=null;
      for(const raw of item.stored||[]){let d=null;try{d=JSON.parse(raw);}catch{continue;}
        if(d.type==='x'&&last){last.stored.push(raw);last.shapes.push(d);last.name=d.text;continue;}
        last={item,stored:[raw],shapes:[d],name:d.type==='x'?'note “'+d.text+'”':d.type==='hr'||d.type==='h'?'your line':d.type==='t'?(d.p2>d.p1?'rising':'falling')+' trend line':d.type==='f'?'Fibonacci':d.type==='r'?'box':KIND_NAME[d.type]||'drawing'};out.push(last);}}
    out.forEach((x,i)=>{x.n=i+1;const d=x.shapes[0];x.type=d.type;x.col=d.col;
      x.group=x.item.kind==='zone'?'zone':x.item.kind==='sr'?'sr':x.item.kind==='trend'?'trend':x.item.kind==='fib'?'fib':x.item.kind==='range'?'box':x.item.kind==='confluence'?'overlap':['mine','price'].includes(x.item.kind)?(d.type==='r'?'box':'mine'):'hl';
      x.low=d.type==='r'?Math.min(d.p1,d.p2):d.type==='b'?d.price-d.hw:null;x.high=d.type==='r'?Math.max(d.p1,d.p2):d.type==='b'?d.price+d.hw:null;
      x.price=d.type==='hr'||d.type==='x'?d.p1:d.type==='h'||d.type==='b'?d.price:d.type==='t'||d.type==='f'?d.p2:(d.p1+d.p2)/2;});
    return out;}
  const spot=(x,fmt)=>x.type==='r'?fmt(x.low)+' to '+fmt(x.high):x.type==='f'?fmt(x.shapes[0].p1)+' to '+fmt(x.shapes[0].p2):x.type==='t'?'through '+fmt(x.shapes[0].p1)+' and '+fmt(x.price):x.type==='b'?'near '+fmt(x.price):fmt(x.price);
  const label=(x,fmt)=>x.n+'. '+x.name+' '+spot(x,fmt);
  async function sheet(env,c,savedOnly=false){
    const st=env.chartState(),cx=env.drawingChart(st);if(!cx||st.market!==c.want.market)return {error:'Those drawings are on '+where(c.want)+'. Open that market and ask again.'};
    const active=st.activeChart,frame=st.frame,session=state(env),request={};
    session.reading?.cancel?.();
    session.reading=request;
    const replay=!!cx.replay?.(),end=replay?cx.bars?.()?.at(-1)?.time:null;
    const current=()=>{
      const view=env.chartState(),cell=view&&view.ready!==false&&env.drawingChart(view);
      return session.reading===request&&cell&&view.activeChart===active&&view.market===c.want.market&&view.frame===frame&&
        !!cell.replay?.()===replay&&(!replay||cell.bars?.()?.at(-1)?.time===end);
    };
    const ensure=()=>{if(!current())throw Object.assign(Error('The chart changed. Check your drawings on the intended panel.'),{plain:true});};
    let P=pieces(c);const live=env.deskCan?.('saved')?await env.desk({do:'saved',k:c.want.market}):null,gone=[];
    ensure();
    if(live){const here=new Set(live);for(const x of P)if(!x.stored.every(s=>here.has(s)))gone.push(x);}
    if(savedOnly)return {P,gone,savedKnown:Array.isArray(live),fmt:formatter(cx,[])};
    const tf=c.want.frame,now0=st.frame===tf,chart=(cx.bars?.()||[]).filter(Boolean).map(b=>({...b,time:b.time-(cx.TZ||0)}));
    if(replay&&(!chart.length||!FRAME_SEC[st.frame]))return {error:'I need a visible replay candle and a known interval to check these drawings.'};
    const now=Math.floor(env.now()/1000),ref=replay?Math.min(now,chart.at(-1).time+FRAME_SEC[st.frame]):now,cache=new Map();
    const bars=async f=>{
      ensure();
      if(!cache.has(f))cache.set(f,(async()=>{
        const B=f===frame?chart:await rows(env,c.want.market,f,3000,current);
        const snapshot=closedSnapshot(B,FRAME_SEC[f],ref);
        if(snapshot.error)throw Object.assign(Error(snapshot.error),{plain:true});
        return snapshot.bars;
      })());
      const result=await cache.get(f);ensure();return result;
    };
    const B=await bars(tf);return {P,gone,bars,B,fmt:formatter(now0?cx:null,B),tf,ensure,saved:live};
  }
  // Share the sheet's per-interval reads. A missing interval leaves the other
  // drawings reviewable, but a changed chart invalidates the whole answer.
  async function reviewPieces(S,list){
    let next=0;
    const results=[];
    async function read(){
      while(next<list.length){
        S.ensure();
        const i=next++,x=list[i];
        if(S.gone.includes(x)){
          results[i]={ok:null,missing:true,text:'you changed or removed it'};
          continue;
        }
        try{results[i]=await evidence(S,x);}
        catch{
          S.ensure();
          results[i]={ok:null,unavailable:true,text:'could not verify the '+(x.item.frame||S.tf)+' candles'};
        }
      }
    }
    await Promise.all(Array.from({length:Math.min(4,list.length)},read));
    S.ensure();
    return results;
  }
  /* Why a piece stands where it does, counted again on the closed candles now. {ok:false} = the candles no longer give it. */
  async function evidence(S,x){
    const f=S.fmt,B=await S.bars(x.item.frame||S.tf),d=x.shapes[0],at=t=>B.findIndex(b=>b.time===t),eq=(a,b)=>Math.abs(a-b)<=Math.abs(b)*1e-9;
    if(x.item.signalSource)return {ok:null,text:'from an indicator comparison — '+x.item.signalSource+'. Recheck the indicator to verify the signal'};
    if(['mine','price'].includes(x.item.kind))return {ok:null,text:'a price you gave me, not a reading of the candles'};
    if(!B.length)return {ok:null,text:'the candles could not be read'};
    const A=trueRange(B),a=A.at(-1),last=B.at(-1);
    if(x.group==='zone'){const i=at(d.t1),up=/demand/.test(x.name);if(i<0||i>B.length-2)return {ok:null,text:'its first candle ('+stamp(d.t1)+') is older than the candles loaded'};
      const b=B[i],n=B[i+1],low=up?Math.min(b.low,n.low):Math.min(b.open,b.close),high=up?Math.max(b.open,b.close):Math.max(b.high,n.high);
      if(!eq(low,x.low)||!eq(high,x.high))return {ok:false,text:'its edges no longer match the candle of '+stamp(d.t1)};
      let done=-1;for(let j=i+1;j<Math.min(B.length,i+4);j++)if(up?B[j].close-b.high>=0&&B[j].close-b.low>=1.5*A[i]:b.low-B[j].close>=0&&b.high-B[j].close>=1.5*A[i]){done=j;break;}
      if(done<0)return {ok:false,text:'no push away from it is in the candles'};
      let visits=0,inside=true,broke=null;for(let j=done+1;j<B.length;j++){const y=B[j],hit=up?y.low<=x.high:y.high>=x.low;if(up?y.close<x.low:y.close>x.high){broke=y;break;}if(hit&&!inside)visits++;inside=hit;if(j===done+1&&hit)visits=Math.max(visits,1);}
      const push=Math.abs(B[done].close-(up?x.low:x.high))/A[i];
      if(broke)return {ok:false,visits,push,text:'a candle closed through it on '+stamp(broke.time)+', so it is broken'};
      return {ok:true,visits,push,text:'the candle of '+stamp(d.t1)+' against the move, then a push of '+push.toFixed(1)+' average ranges; '+(visits?'visited '+visits+(visits===1?' time':' times')+' since':'not visited since')+', no close through it'};}
    if(x.group==='sr'){const W=B.slice(-400),P=pivots(W),T=[...P.H.map(i=>({p:W[i].high,i})),...P.L.map(i=>({p:W[i].low,i}))].filter(y=>Math.abs(y.p-x.price)<=0.5*a).sort((p,q)=>p.i-q.i);
      const side=/resistance/.test(x.name)?1:-1,past=side*(last.close-x.price)>0;
      return {ok:T.length>=2,turns:T.length,text:T.length+' turn'+(T.length===1?'':'s')+' within half an average candle'+(T.length?', last '+stamp(W[T.at(-1).i].time):'')+(past?'; price has since closed '+(side>0?'above':'below')+' it':'')};}
    if(x.group==='trend'){const i=at(d.t1),j=at(d.t2);if(i<0||j<0)return {ok:null,text:'its anchor candles are older than the candles loaded'};
      const up=d.p2>d.p1,s=up?1:-1,v=k=>up?B[k].low:B[k].high;if(!eq(v(i),d.p1)||!eq(v(j),d.p2))return {ok:false,text:'its anchors no longer match the candles'};
      const m=(d.p2-d.p1)/(j-i),line=k=>d.p1+m*(k-i);for(let k=i;k<B.length;k++)if(s*(B[k].close-line(k))<-0.1*a)return {ok:false,text:'a candle closed beyond it on '+stamp(B[k].time)};
      const P=pivots(B),touches=(up?P.L:P.H).filter(k=>k>=i&&Math.abs(v(k)-line(k))<=0.25*a).length;
      return {ok:true,touches,text:'through the '+(up?'lows':'highs')+' of '+stamp(d.t1)+' and '+stamp(d.t2)+', '+Math.max(2,touches)+' touches, no close beyond it'};}
    if(x.group==='fib'||x.group==='box'){
      if(x.group==='fib'){const i=at(d.t1),j=at(d.t2);if(i<0||j<0)return {ok:null,text:'its anchor candles are older than the candles loaded'};const up=d.p2>d.p1,ok=eq(up?B[i].low:B[i].high,d.p1)&&eq(up?B[j].high:B[j].low,d.p2);
        return {ok,text:ok?'from the '+(up?'low':'high')+' of '+stamp(d.t1)+' to the '+(up?'high':'low')+' of '+stamp(d.t2)+', the last swing of at least three average ranges when it was drawn':'its anchors no longer match the candles'};}
      const X=B.filter(b=>b.time>=d.t1&&b.time<=d.t2),e=extremes(X),ok=!!e&&eq(e.high,x.high)&&eq(e.low,x.low);return {ok,text:ok?'the highest and lowest wick of the '+X.length+' candles since '+stamp(d.t1):'its edges no longer match those candles'};}
    if(x.group==='overlap')return {ok:null,text:'where levels of different parts lay within a third of an average candle'};
    if(d.type!=='hr')return {ok:null,text:'it has no candle rule of its own'};
    const b=B[at(d.t1)];if(!b)return {ok:null,text:'its candle is older than the candles loaded'};
    const side=eq(b.high,d.p1)?'high':eq(b.low,d.p1)?'low':null;return {ok:!!side,text:side?'the '+side+' of the candle of '+stamp(d.t1)+', a single price':'no candle of '+stamp(d.t1)+' reaches it now'};
  }
  const WHICH={first:1,second:2,third:3,fourth:4,fifth:5,sixth:6,'1st':1,'2nd':2,'3rd':3,'4th':4,'5th':5,'6th':6};
  /* The words that point at drawn pieces: null = no drawing is named. */
  const FILLER=new Set('the that this those these a an one ones of on from there here now again just it its is are still you your saturn saturns drew drawn put added add made mark marked chart drawing drawings line lines level levels zone zones please and1'.split(' '));
  const NOT=/(?:^| )(?:but|except|excluding|not|no|nothing|never|don'?t|do not|keep|leave|other than|apart from|besides|unless|without|instead)(?= |$)/;
  const OTHERS=/(?:^| )(?:i|i'?ve|my|mine|we|our|stop ?loss|stop|sl|tp|take ?profit|target|entry|order|trade|position)(?= |$)/;
  function picker(words,market){
    let q=' '+normal(words).replace(/~/g,'').replace(/\b1one\b/g,'one').replace(/[?.!,]+/g,' ').replace(/\s+/g,' ').trim()+' ';
    const f={};let m;
    if(NOT.test(q))f.negated=true;if(OTHERS.test(q))f.foreign=true;if(/ (?:one|any|some|either|couple) of | some | any /.test(q))f.vague=true;
    const take=re=>{const hit=re.exec(q);if(hit)q=q.replace(hit[0],' ');return hit;};
    if((m=take(/ (?:number|no|#) ?(\d{1,2}) /)))f.n=+m[1];
    if(take(/ (?:all|every|both)(?: of)?(?: the| those)? /))f.all=true;
    if((m=take(/ (below|under|beneath|above|over) (\d+(?:\.\d+)?) /))){f[/above|over/.test(m[1])?'above':'below']=+m[2];f.all=true;}
    if((m=take(/ (rising|falling) /)))f.slope=m[1];
    if((m=take(/ (first|second|third|fourth|fifth|sixth|1st|2nd|3rd|4th|5th|6th) /)))f.nth=WHICH[m[1]];
    if(take(/ at the (?:very )?top /)||take(/ (?:highest|top|upper|uppermost)(?: one)? /))f.end='high';
    else if(take(/ at the (?:very )?bottom /)||take(/ (?:lowest|bottom|lower)(?: one)? /))f.end='low';
    else if(take(/ (?:nearest|closest)(?: one)?(?: to (?:the )?price)? /))f.end='near';
    if((m=take(/ (?:at|near|around|@) (\d+(?:\.\d+)?) /)))f.at=+m[1];
    if(take(/ demand(?: zones?| areas?| box(?:es)?)? /)){f.group='zone';f.side=/demand/;}
    else if(take(/ supply(?: zones?| areas?| box(?:es)?)? /)){f.group='zone';f.side=/supply/;}
    else if((m=take(/ zones? /))){f.group='zone';f.plural=/s $/.test(m[0]);}
    else if((m=take(/ support(?: levels?| lines?)? and (?:the )?resistance(?: levels?| lines?)? /))){f.group='sr';f.all=true;}
    else if((m=take(/ support(?: level| line|s)? /))){f.group='sr';f.side=/support/;}
    else if((m=take(/ resistance(?: level| line|s)? /))){f.group='sr';f.side=/resistance/;}
    else if((m=take(/ trend ?-?lines? /))){f.group='trend';f.plural=/s $/.test(m[0]);}
    else if(take(/ (?:fib|fibs|fibonacci|retracement)(?: levels?| drawing)? /))f.group='fib';
    else if(take(/ overlaps? /))f.group='overlap';
    else if((m=take(/ (?:box|boxes|rectangle) /)))f.group='box';
    else if(take(/ (?:yesterday(?:'s)?|previous day(?:'s)?|last week(?:'s)?|session|london|asian?|new york) /)){f.group='hl';if(take(/ high /))f.side=/high/i;else if(take(/ low /))f.side=/low/i;}
    else if((m=take(/ (high|low)(?: line)?(?= )/))&&!f.end){f.group='hl';f.side=new RegExp(m[1],'i');}
    else if((m=take(/ (?:levels?|lines?) /))){f.group='line';f.plural=/s $/.test(m[0]);}
    else if(f.n==null&&!(f.end||f.nth||f.at!=null||f.above!=null||f.below!=null||f.slope))return null;
    if(f.side&&/(?:supports|resistances) /.test(normal(words)+' '))f.plural=true;
    // a market named is fine only when it is the one the drawings are on
    if(market&&q.trim())for(const t of lex(q.trim()))if(t.t==='market'&&t.k===(typeof market==='function'?market():market))q=q.replace(t.s,' ');
    f.unknown=q.split(' ').filter(w=>w&&!FILLER.has(w));return f;
  }
  function choose(P,f,last){
    let L=P;
    if(f.n!=null)return L.filter(x=>x.n===f.n);
    if(f.group==='line')L=L.filter(x=>['hr','h','t'].includes(x.type));else if(f.group)L=L.filter(x=>x.group===f.group);
    if(f.side)L=L.filter(x=>f.side.test(x.name));
    if(f.slope)L=L.filter(x=>x.name.startsWith(f.slope));
    if(f.below!=null)L=L.filter(x=>(x.high??x.price)<f.below);
    if(f.above!=null)L=L.filter(x=>(x.low??x.price)>f.above);
    if(f.at!=null&&L.length){const d=x=>x.low!=null&&f.at>=x.low&&f.at<=x.high?0:Math.abs(x.price-f.at),best=Math.min(...L.map(d));L=L.filter(x=>d(x)===best&&best<=Math.abs(f.at)*0.005);}
    if(f.nth)L=L.slice(f.nth-1,f.nth);
    if(f.end&&L.length>1){const key=x=>f.end==='near'?Math.abs(x.price-last):f.end==='high'?-x.price:x.price;L=[[...L].sort((a,b)=>key(a)-key(b))[0]];}
    return L;
  }
  const COLOURS={red:'#ef5350',green:'#21bb83',blue:'#2962ff',yellow:'#f5c542',orange:'#ff9800',purple:'#9c6ade',white:'#ffffff',black:'#111111',grey:'#8a8f98',gray:'#8a8f98',pink:'#ec6ea8',gold:'#d4a72c'};
  const styled=(d,how)=>{const o={...d};
    if(how.colour){delete o.col;o.cc=how.colour;}
    if(how.dash===true)o.ls='dash';if(how.dash===false)delete o.ls;
    if(how.width!=null&&d.type!=='x'){const w=Math.max(1,Math.min(3,(d.w||1)+how.width));if(w>1)o.w=w;else delete o.w;}
    if(how.price!=null){if(d.type==='hr'||d.type==='x')o.p1=how.price;if(d.type==='h')o.price=how.price;}
    return o;};
  // words about drawn pieces: {verb, pick, how}; null = something else
  function drawnAsk(raw,market){
    const pick=w=>picker(w,market),clean=p=>p&&!p.negated&&!p.foreign&&!p.unknown.length;
    const q=raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').replace(/^(?:(?:ok|okay|please|and|now|hey|saturn|can you|could you|actually)[, ]+)+/,'').replace(/(?: please| thanks)?[?.!]*$/,'');let m;
    if(/^(?:what (?:did|have) you (?:draw|drawn|put|add|added|mark|marked)(?: on (?:the|my) chart)?|(?:list|show me a list of|read out) (?:your |the |my |saturn'?s? )?(?:drawings?|drawn (?:things|parts|levels)|levels|zones|lines)|what(?:'s| is) (?:on the chart from you|drawn))$/.test(q))return {verb:'list'};
    const audit=mode=>({verb:'check',mode});
    if(/^(?:which (?:of your )?drawings (?:still hold|are still valid|still match)|show (?:only )?(?:the )?valid drawings)$/.test(q))return audit('matched');
    if(/^(?:which (?:of your )?drawings (?:failed|broke|no longer hold|are invalid)|show (?:only )?(?:the )?(?:failed|invalid|invalidated) drawings)$/.test(q))return audit('invalid');
    if(/^(?:which drawings (?:are unverified|couldn't you (?:check|verify))|show (?:only )?(?:the )?unverified drawings)$/.test(q))return audit('unverified');
    if(/^(?:which drawings (?:did i (?:change or remove|edit or delete)|are missing)|show (?:the )?(?:changed or removed|missing) drawings)$/.test(q))return audit('missing');
    if(/^(?:summari[sz]e (?:the )?drawing checks|how many drawings (?:still hold|are still valid)|check (?:the )?drawings briefly)$/.test(q))return audit('brief');
    if(/^(?:check (?:the )?drawings by (?:timeframe|interval)|break down (?:the )?drawing checks by (?:timeframe|interval))$/.test(q))return audit('interval');
    if(/^(?:check|verify|recheck|re-check) (?:your |the |those |my )?(?:drawings?|levels|zones|lines|chart drawings)(?: (?:against|on|with) (?:the )?(?:new |latest |closed )?candles)?$|^(?:are|is) (?:your |the |those |these |that )?(?:drawings?|levels?|zones?|lines?) (?:still )?(?:valid|good|correct|right|holding)(?: now)?$/.test(q))return {verb:'check'};
    if(/^(?:check|verify) .+|^(?:is|are) (?:the |that |this |those )?.+ still (?:valid|good|correct|holding|there|unbroken)$/.test(q)){const p=pick(q.replace(/^(?:check|verify|is|are) /,'').replace(/ still \w+$/,''));return clean(p)?{verb:'check',pick:p}:null;}
    if(/^(?:rank|order|sort|grade|compare) (?:them|these|those|your |the |all )?.*(?:\b(?:evidence|strength|levels?|zones?|lines?)\b)|^rank (?:them|these|those)$/.test(q)){const p=pick(q.replace(/\b(?:rank|order|sort|grade|compare|them|by|evidence|strength)\b/g,' '));return !p||clean(p)?{verb:'rank',pick:p}:null;}
    if(/^(?:which|what) .*\b(?:strongest|best|most (?:evidence|tested|touched|turns|reliable|important)|weakest)\b/.test(q)){const p=pick(q.replace(/\b(?:strongest|best|most|weakest|which|what|has|have|been|evidence|tested|touched|turns|reliable|important|the)\b/g,' '));return !p||clean(p)?{verb:'rank',pick:p}:null;}
    if((m=/^(?:why|explain|how did you (?:pick|choose|find|get)|what(?:'s| is) the (?:evidence|reason) (?:for|behind)|what evidence (?:is there )?for|tell me about) (.+)$/.exec(q))){const p=pick(m[1].replace(/^(?:did|do|is|was|are) (?:you )?(?:pick|choose|use|draw|mark|put)?/,' '));return clean(p)?{verb:'why',pick:p}:null;}
    if((m=/^(?:what|which)(?: one)?(?: is|'s) (?:the )?((?:nearest|closest) .+)$/.exec(q))){const p=pick(m[1]);return clean(p)?{verb:'why',pick:p}:null;}
    if((m=/^(?:remove|delete|drop|erase|take (?:off|away|out)|get rid of|clear|hide) (?!all drawings|the drawings|everything$)(.+)$/.exec(q))){const p=pick(m[1]);return p?{verb:'remove',pick:p}:null;}
    const how={};let t=q;
    if((m=/\b(red|green|blue|yellow|orange|purple|white|black|grey|gray|pink|gold)\b/.exec(t))&&/^(?:make|colou?r|paint|change|turn|set)\b/.test(t)){how.colour=COLOURS[m[1]];how.said=m[1];t=t.replace(/(?: (?:to|in|into|as))? (?:red|green|blue|yellow|orange|purple|white|black|grey|gray|pink|gold)$/,'').replace(/^(?:change|set) the colou?r of /,'make ').replace(/^(?:colou?r|paint|change|turn|set) /,'make ').replace(/ colou?r$/,'');}
    else if(/^(?:make|draw|change|turn|set)\b.*\b(?:dashed|dotted|solid)\b/.test(t)){how.dash=!/solid/.test(t);how.said=how.dash?'dashed':'solid';t=t.replace(/(?: (?:to|into|as))? (?:dashed|dotted|solid)(?: line)?$/,'');}
    else if(/^(?:make|draw)\b.*\b(?:thicker|bolder|thinner)$/.test(t)){how.width=/thinner/.test(t)?-1:1;how.said=/thinner/.test(t)?'thinner':'thicker';t=t.replace(/ (?:thicker|bolder|thinner)$/,'');}
    else if((m=/^(?:move|shift|put|set|drag) (.+?) (?:to|at) (\d+(?:\.\d+)?)$/.exec(t))){how.price=+m[2];how.said='moved to '+m[2];t='make '+m[1];}
    else return null;
    if(!(m=/^make (.+)$/.exec(t)))return null;const p=pick(m[1]);return p?{verb:'edit',pick:p,how}:null;
  }
  const evidenceRank={zone:(a,b)=>a.e.visits-b.e.visits||b.e.push-a.e.push,sr:(a,b)=>b.e.turns-a.e.turns,trend:(a,b)=>b.e.touches-a.e.touches};
  const RANKED={zone:'Zones: never visited first, then the longer push away',sr:'Levels: more turns first',trend:'Trend lines: more touches first'};
  const removalRequest=/^(?:please )?(?:preview (?:removing|removal of)|remove|delete|take off|clear) (?:only |just )?(?:the |those |your )?(?:(?:ones|drawings) (?:that |which )?(?:failed|no longer hold|are invalid)|(?:failed|invalidated|invalid) (?:ones|drawings))[.!]*$/;
  const staleReview=()=>say(false,'The drawing check is missing or out of date. Say “check the drawings” again. Nothing was removed.');
  const recentReview=(env,r)=>r&&env.now()>=r.at&&env.now()-r.at<120000&&r.key&&previewChart(env)?.key===r.key;
  const uniqueSaved=(saved,items)=>{
    if(!Array.isArray(saved))return false;
    const counts=new Map();
    for(const v of saved)counts.set(v,(counts.get(v)||0)+1);
    return new Set(items).size===items.length&&items.every(v=>counts.get(v)===1&&!JSON.parse(v).lock);
  };
  // Numbers refer to the original drawing list, never a renumbered shortlist.
  function removalEdit(q){
    const text=q.replace(/^(?:(?:actually|please|saturn|can you|could you)[, ]+)+/,'').replace(/[?!.]+$/,'');
    if(/^(?:restore|reset|go back to) (?:the )?(?:original |full )?(?:removal )?(?:preview|list)$/.test(text))return {op:'reset'};
    if(/^(?:undo (?:the |my )?(?:last )?(?:selection|preview edit)|go back one edit)$/.test(text))return {op:'back'};
    if(/^(?:what|which drawings) (?:are you keeping|will stay|would stay|did i exclude)$/.test(text))return {op:'kept'};
    if(/^(?:keep (?:them all|all of them|everything)|remove none)$/.test(text))return {op:'none'};
    const m=/^(keep|leave out|exclude|skip|spare|don't remove|do not remove|only remove|remove only|just remove|remove just|include|add back|why remove|why keep|why did you pick|why|explain) (.+)$/.exec(text);
    if(!m)return null;
    const op=/^(?:why|explain)/.test(m[1])?'why':/^(?:add back|include)/.test(m[1])?'include':/only|just/.test(m[1])?'only':'keep';
    const named=/^(?:the )?(?:(all|both) (?:the )?)?((?:supply |demand )?zones?|support|resistance|(?:rising |falling )?trend ?lines?|fibonacci|fib|boxes|box|previous day high|previous day low)$/.exec(m[2]);
    if(named)return {op,name:named[2],many:!!named[1]||named[2].endsWith('s'),both:named[1]==='both'};
    const tokens=m[2].split(/\s*,\s*(?:and )?| and /);
    const ids=tokens.map(token=>{
      const v=token.replace(/^(?:the )?(?:drawings? )?(?:numbers? )?#? */,'');
      if(/^[1-9]\d{0,2}$/.test(v))return Number(v);
      if(Object.hasOwn(ONES,v))return ONES[v];
      const [a,b,extra]=v.split(/[ -]/);
      if(extra===undefined&&Object.hasOwn(TENS,a)&&(!b||Object.hasOwn(ONES,b)&&ONES[b]<10))return TENS[a]+(ONES[b]||0);
      return null;
    });
    if(op==='why'&&!/^(?:drawing|number|#|\d)/.test(m[2])&&!ids[0])return null;
    return {op,ids};
  }
  async function reviseRemoval(env,s,d,edit){
    const r=d.edit.cleanup,original=r.original||r.failed;
    if(s.draft!==d||current(s)!==r.c||!recentReview(env,r)){
      if(s.draft===d)s.draft=null;
      return staleReview();
    }
    const selected=new Set(r.failed.map(x=>x.n));
    let ids=edit.ids||[];
    const choices=original.map(x=>x.n).join(', ');
    if(edit.name){
      const pick=picker(edit.name,r.c.want.market);
      const matches=pick?choose(original,pick):[];
      if(!matches.length||(!edit.many&&matches.length!==1)||(edit.both&&matches.length!==2)){
        if(edit.op!=='why')s.draft=null;
        return say(false,'That description matches '+matches.length+' failed drawings. '+
          (edit.op==='why'?'Ask about number '+choices.split(', ')[0]+'.':'I cancelled the removal. Check the drawings again and use their numbers.'));
      }
      ids=matches.map(x=>x.n);
    }
    if(ids.some(n=>!original.some(x=>x.n===n))||new Set(ids).size!==ids.length){
      // An invalid correction must not leave the old wider approval armed.
      if(edit.op!=='why')s.draft=null;
      return say(false,'Use distinct original drawing numbers from '+choices+'. '+
        (edit.op==='why'?'The preview is unchanged.':'I cancelled the removal. Check the drawings again.'));
    }
    if(edit.op==='kept'||edit.op==='why'){
      const rows=original.filter(x=>edit.op==='kept'?!selected.has(x.n):ids.includes(x.n));
      if(!rows.length)return say(true,'No failed drawings are excluded. Everything outside the preview stays.');
      return say(true,rows.map(x=>(selected.has(x.n)?'Would remove ':'Would keep ')+d.edit.reasons.get(x.n)).join('\n'));
    }
    const history=r.history||[];
    if(edit.op==='back'&&!history.length)return say(false,'This is already the first removal preview.');
    const failed=edit.op==='back'?history.at(-1):original.filter(x=>{
      if(edit.op==='none')return false;
      if(edit.op==='reset')return true;
      if(edit.op==='only')return ids.includes(x.n);
      if(edit.op==='include')return selected.has(x.n)||ids.includes(x.n);
      return selected.has(x.n)&&!ids.includes(x.n);
    });
    if(!failed.length){s.draft=null;return say(true,'Keeping every drawing. The removal is cancelled.');}
    if(edit.op!=='back'&&failed.length===selected.size&&failed.every(x=>selected.has(x.n)))
      return say(true,'That is already the selection. Pending removal:\n'+d.edit.what);
    const next={...r,original,failed,history:edit.op==='back'?history.slice(0,-1):[...history.slice(-9),r.failed]};
    try{return await failedDrawings(env,s,next,d,true);}
    finally{if(s.draft===d)s.draft=null;}
  }
  async function failedDrawings(env,s,r,draft=null,revising=false){
    const c=r?.c;
    const valid=()=>r&&current(s)===c&&!s.paused&&!s.asking&&s.draft===draft&&
      (draft||s.review===r)&&recentReview(env,r);
    if(!valid())return staleReview();
    if(!r.failed.length)return say(false,'No drawing in that check was confirmed invalid. Unverified drawings stay on the chart.');
    const S=await sheet(env,c);
    if(S.error||!valid())return staleReview();
    const list=r.failed.map(x=>S.P[x.n-1]);
    if(list.some((x,i)=>!x||JSON.stringify(x.stored)!==JSON.stringify(r.failed[i].stored)))return staleReview();
    const drop=list.flatMap(x=>x.stored);
    if(!uniqueSaved(S.saved,drop)||!uniqueSaved(c.have.flatMap(x=>x.stored||[]),drop))
      return say(false,'Some drawings are missing, locked or indistinguishable. I left them all in place.');
    const results=await reviewPieces(S,list);
    if(!valid()||results.some(e=>e.ok!==false))return staleReview();
    const reasons=new Map(draft?.edit.reasons);
    list.forEach((x,i)=>reasons.set(x.n,label(x,S.fmt)+' — '+results[i].text));
    const what=list.map(x=>reasons.get(x.n)).join('\n');
    if(!draft||revising){
      const at=env.now();
      s.draft={edit:{c,cleanup:r,what,reasons},spec:c.spec,at};
      s.near=true;s.at=at;
      const omit=(r.original||[]).filter(x=>!list.some(y=>y.n===x.n));
      return say(true,'Removal preview on '+where(c.want)+'. Only these failed drawings would come off:\n'+what+
        (omit.length?'\nKeeping drawing numbers '+omit.map(x=>x.n).join(', ')+'.':'')+
        (list.length>1?'\nTo narrow the list, say “keep number '+list[0].n+'”.':'')+
        '\nEverything else stays. Say “approve” or “cancel”.');
    }
    const saved=await env.desk({do:'saved',k:c.want.market});
    S.ensure();
    if(!valid()||!uniqueSaved(saved,drop)||draft.edit.what!==what)return staleReview();
    // Use a single removal command. Preserve siblings in their original groups.
    const request=s.reading;
    s.draft=null;s.review=null;
    let result,remaining;
    try{result=await env.desk({do:'shapes',k:c.want.market,add:[],drop});}
    catch{} // A page can lose the acknowledgement after saving. Read back before reporting.
    try{remaining=await env.desk({do:'saved',k:c.want.market});}catch{}
    if(!Array.isArray(remaining)||current(s)!==c||s.reading!==request)
      return say(false,'I could not verify the removal in this conversation. Check the original chart before retrying.');
    const removed=drop.filter(v=>!remaining.includes(v));
    if(!removed.length)return say(false,'The chart kept those drawings.');
    const spec=clone(c.spec),have=[];
    for(const item of c.have){
      if(!item.stored?.some(v=>removed.includes(v))){have.push(item);continue;}
      const stored=item.stored.filter(v=>!removed.includes(v));
      if(!stored.length)spec.items=spec.items.filter(it=>title(it)!==item.title);
      else have.push({...item,stored,shapes:stored.map(v=>JSON.parse(v)),edited:true,key:item.key+'#'+JSON.stringify(stored)});
    }
    s.done.push({want:c.want,spec,have,at:env.now(),linked:true,from:c.from,removed});
    if(s.done.length>10)s.done.shift();
    s.past=[];s.near=true;s.at=env.now();keep(env);
    if(result?.kept||removed.length!==drop.length)return say(false,'Only part of that removal was confirmed. Say “undo” to restore the removed parts.');
    return say(true,'Removed '+list.length+' failed drawing'+(list.length===1?'':'s')+'. Say “undo” to restore them.');
  }
  function onDrawn(env,s,ask,c,raw){
    return async()=>{
      const chartKey=ask.verb==='check'?previewChart(env)?.key:null;
      const S=await sheet(env,c,ask.mode==='missing');if(S.error)return say(false,S.error);
      if(!S.P.length)return say(false,'My last change has no single drawing on the chart to work with.');
      const f=S.fmt,left=S.P.filter(x=>!S.gone.includes(x));
      if(ask.mode==='missing'){
        if(!S.savedKnown)return say(false,'This chart cannot confirm which drawings are still saved.');
        return say(true,[where(c.want)+' — Changed or removed ('+S.gone.length+')',...S.gone.map(x=>label(x,f))].join('\n'));
      }
      if(ask.verb==='list')return say(true,'My drawings on '+where(c.want)+':\n'+S.P.map(x=>label(x,f)+(S.gone.includes(x)?' (you changed or removed it)':'')).join('\n')+'\nName one to ask why, change or remove it, for example “remove number 1”.');
      const w=ask.pick,acting=ask.verb==='remove'||ask.verb==='edit';
      if(acting&&w.foreign)return say(false,'I only change drawings I made, and those words point at something else. Nothing was changed. “What did you draw?” lists mine.');
      if(acting&&(w.negated||w.unknown?.length))return say(false,'I did not follow all of that, so I changed nothing. Name one drawing, or say its number:\n'+S.P.map(x=>label(x,f)).join('\n'));
      let L=ask.pick?choose(S.P,ask.pick,S.B.at(-1)?.close):S.P;
      if(!L.length)return say(false,'I see no drawing of mine that fits that. I have:\n'+S.P.map(x=>label(x,f)).join('\n'));
      if(ask.verb==='why'){const selected=L.slice(0,4),results=await reviewPieces(S,selected);
        const out=selected.map((x,i)=>{
        const e=results[i];
        return x.name+' '+spot(x,f)+': '+e.text+'.'+(e.ok===false?' Checked now, it no longer holds.':'');
      });
        return say(true,out.join('\n')+'\nRule used: '+[...new Set(L.slice(0,4).map(x=>HOW[x.item.kind]).filter(Boolean))].join(' ')+' A chart reading, not a tested edge.');}
      if(ask.verb==='check'){
        const results=await reviewPieces(S,L);
        if(!s.draft&&chartKey&&previewChart(env)?.key===chartKey&&current(s)===c&&
            !['matched','unverified'].includes(ask.mode)){
          s.review={at:env.now(),key:chartKey,c,failed:L.filter((x,i)=>results[i].ok===false)};
          s.near=true;s.at=env.now();
        }
        const summarize=rows=>{
          const bad=rows.filter(e=>e.ok===false).length,matched=rows.filter(e=>e.ok===true).length;
          return matched+' matched, '+bad+' invalidated, '+(rows.length-matched-bad)+' unverified.';
        };
        const summary=summarize(results),market=where(c.want);
        if(ask.mode==='brief')return say(true,market+' — '+summary);
        if(ask.mode==='interval'){
          const group=new Map();
          L.forEach((x,i)=>{
            const tf=x.item.frame||S.tf;
            if(!group.has(tf))group.set(tf,[]);
            group.get(tf).push(results[i]);
          });
          return say(true,[market+' — drawing checks by source interval',...Array.from(group,([tf,rows])=>tf+' — '+summarize(rows))].join('\n'));
        }
        if(ask.mode){
          const filter={
            matched:['Still match the closed candles',e=>e.ok===true],
            invalid:['No longer hold',e=>e.ok===false],
            unverified:['Unverified',e=>e.ok==null]
          }[ask.mode];
          const matches=L.flatMap((x,i)=>filter[1](results[i])?[label(x,f)+' — '+results[i].text+'.']:[]);
          return say(true,[market+' — '+filter[0]+' ('+matches.length+')',...matches,summary].join('\n'));
        }
        const out=L.map((x,i)=>{
          const e=results[i];
          if(e.missing)return '• '+label(x,f)+': you changed or removed it, so I did not check it.';
          return '• '+x.name+' '+spot(x,f)+': '+(e.ok===true?'matches the closed candles ('+e.text+')':e.ok===false?'NO LONGER HOLDS: '+e.text:'not checked: '+e.text)+'.';
        });
        const bad=results.some(e=>e.ok===false);
        const cutoff=S.B.length?'Checked against closed candles up to '+stamp(S.B.at(-1).time)+' UTC:':'No closed candles on '+S.tf+'.';
        return say(true,cutoff+'\n'+summary+'\n'+out.join('\n')+(bad&&s.review?'\nNothing was changed. Say “remove the ones that failed” for a removal preview.':''));}
      if(ask.verb==='rank'){const G={},other=[],results=await reviewPieces(S,L);for(const [i,x] of L.entries()){const e=results[i];if(evidenceRank[x.group]&&e.ok===true)(G[x.group]??=[]).push({...x,e});else other.push({...x,e});}
        const out=Object.entries(G).map(([g,X])=>RANKED[g]+':\n'+X.sort(evidenceRank[g]).map((x,i)=>'  '+(i+1)+') '+x.name+' '+spot(x,f)+': '+x.e.text).join('\n'));
        if(other.length)out.push('Not ranked: '+other.map(x=>x.name+' '+spot(x,f)+(x.e.ok===false?' (no longer holds)':x.e.missing||x.e.unavailable?' ('+x.e.text+')':'')).join(', ')+'.');
        return say(true,(out.join('\n'))+'\nThis counts past reactions within one kind. It is not a chance of holding, and none of it is a tested edge.');}
      const many=!ask.pick.vague&&(ask.pick.all||ask.pick.plural);
      if(L.length>1&&!many){s.pick={ask,c,at:env.now(),ids:L.map(x=>x.n)};s.near=true;s.at=env.now();return say(false,'Which one? '+L.map(x=>label(x,f)).join(', ')+'. Say the number, or “all of them”.');}
      const lost=L.filter(x=>S.gone.includes(x));L=L.filter(x=>left.includes(x));
      if(!L.length)return say(false,'You changed or removed '+(lost.length>1?'those drawings':'that drawing')+', so I leave '+(lost.length>1?'them':'it')+' as it is.');
      let notes='';
      if(ask.verb==='edit'&&ask.how.price!=null){
        if(L.some(x=>x.type!=='hr'&&x.type!=='h'))return say(false,'I can move a single level line. A zone, box or Fibonacci is anchored to its candles; drag it on the chart, or ask for another one.');
        if(L.length>1)return say(false,'One line at a time can go to one price.');
        const e=await evidence(S,{...L[0],price:ask.how.price,group:'sr',name:ask.how.price<S.B.at(-1).close?'support':'resistance'});
        notes=' At '+f(ask.how.price)+' the closed candles show '+(e.turns||0)+' turns: it would be your level, not one the candles gave.';
        const b=S.B;if(ask.how.price>Math.max(...b.map(x=>x.high))||ask.how.price<Math.min(...b.map(x=>x.low)))notes+=' That price is outside every candle loaded.';}
      const changes=L.map(x=>({piece:x,drop:x.stored,add:ask.verb==='edit'?x.shapes.map(d=>styled(d,ask.how)):[]}));
      const waiting=s.draft&&env.now()-s.draft.at<HOUR*1.5?s.draft.edit?'This replaces the change that was waiting ('+s.draft.edit.what+'); that one was not made.\n':'The preview that was waiting is dropped; nothing from it was drawn.\n':'';
      s.draft={edit:{c,changes,said:ask.verb==='remove'?'removed':ask.how.said,what:(ask.verb==='remove'?'take off ':'change ')+L.map(x=>x.name+' '+spot(x,f)).join(', ')},spec:c.spec,at:env.now()};s.near=true;s.at=env.now();
      return say(true,waiting+'Change ready. Nothing is changed yet.\n'+L.map(x=>(ask.verb==='remove'?'Take off ':ask.how.price!=null?'Move ':'Make ')+x.name+' '+spot(x,f)+(ask.verb==='remove'?'':ask.how.price!=null?' to '+f(ask.how.price):' '+ask.how.said)+'.').join('\n')+notes+(lost.length?' The one you changed stays.':'')+'\nSay “approve”, or “cancel”.');
    };
  }
  async function applyEdit(env,d){
    const s=state(env),{c,changes,said}=d.edit,st=env.chartState?.();
    if(s.draft!==d||current(s)!==c)return say(false,'The drawings changed since the preview. Ask again.');
    if(!st||st.market!==c.want.market)return say(false,'Open '+c.want.market.toUpperCase()+' first, then approve.');
    if(env.deskCan?.('saved')){const here=new Set(await env.desk({do:'saved',k:c.want.market}));if(changes.some(x=>x.drop.some(v=>!here.has(v)))){s.draft=null;return say(false,'You changed one of those drawings since the preview, so I did nothing.');}}
    const have=c.have.slice(),spec=clone(c.spec);let count=0;
    for(const item of new Set(changes.map(x=>x.piece.item))){
      const mine=changes.filter(x=>x.piece.item===item),drop=mine.flatMap(x=>x.drop),r=await env.desk({do:'shapes',k:c.want.market,add:mine.flatMap(x=>x.add),drop});count+=mine.length;
      const out=new Set(drop),stored=item.stored.filter(v=>!out.has(v)).concat(r.added),at=have.indexOf(item);
      if(!stored.length){have.splice(at,1);spec.items=spec.items.filter(x=>title(x)!==item.title);}
      else have[at]={...item,stored,shapes:stored.map(v=>JSON.parse(v)),edited:true,key:item.key+'#'+JSON.stringify(stored)};
      if(r.kept)return say(false,'The chart did not let one of those go. Say “undo” to put the rest back.');
    }
    s.done.push({want:c.want,spec,have,at:env.now(),linked:true,from:c.from});if(s.done.length>10)s.done.shift();s.draft=null;s.past=[];s.near=true;s.at=env.now();keep(env);
    return say(true,'Done: '+(count===1?'one drawing':count+' drawings')+' '+said+'. Say “undo” to put it back.');
  }
  // ---------------------------------------------------------------- the drawing tools by name, and a line or box at prices you give
  const TOOLS=[['hr',/horizontal ray/,'horizontal ray'],['h',/horizontal (?:line|level)/,'horizontal line'],['v',/vertical line/,'vertical line'],['cl',/cross ?(?:hair )?line/,'cross line'],['extended',/extended (?:trend ?)?line/,'extended line'],['t',/trend ?line/,'trend line'],['ray',/(?:trend )?ray/,'trend ray'],
    ['fe',/(?:fib(?:onacci)? extensions?|trend[ -]based (?:fib(?:onacci)? )?extension)/,'Fibonacci extension'],['ft',/fib(?:onacci)? time zones?/,'Fibonacci time zones'],['f',/fib(?:onacci)?(?: retracement)?/,'Fibonacci retracement'],['c',/(?:parallel )?channel/,'parallel channel'],['pf',/pitch ?fork/,'pitchfork'],['p',/measured move/,'measured move'],
    ['r',/(?:rectangle|box)/,'box'],['o',/(?:ellipse|oval|circle)/,'ellipse'],['tri',/triangle/,'triangle'],['a',/arrow/,'arrow'],['pl',/price label/,'price label'],['x',/(?:text|note)(?: box| label)?/,'text'],['m',/(?:price and date range|measure(?:ment)?|ruler)/,'price and date range'],['pr',/price range/,'price range'],['dr',/date range/,'date range'],
    ['w',/anchored v ?wap/,'anchored VWAP'],['b',/atr band/,'ATR band'],['lp',/long position/,'long position tool'],['sp',/short position/,'short position tool'],['brush',/(?:brush|pencil|free ?hand)/,'brush']];
  // tools nothing else in Saturn reads from a bare “draw a …”
  const BARE=new Set(['v','cl','extended','ray','fe','ft','c','pf','p','o','tri','a','pl','x','m','pr','dr','lp','sp','brush']);
  function toolAsk(q){
    const s=q.replace(/^(?:(?:ok|okay|please|hey|saturn|now|can you|could you)[, ]+)+/,'').replace(/(?: please| thanks)?[.!?]*$/,'');let m;
    if(/^(?:hide|unhide|show)(?: all)?(?: (?:the|my|your))? drawings(?: again)?$|^(?:hide|show) (?:them|all drawings)$/.test(s))return /^(?:hide)/.test(s)?{hide:true}:{hide:false};
    if(/^(?:what|which) drawing tools (?:are there|do (?:you|i) have|can you (?:use|select|pick))$|^list (?:the )?drawing tools$/.test(s))return {list:true};
    if(!(m=/^(select|use|pick|choose|activate|switch to|give me|get|open|draw|add|i want to draw) (?:the |a |an )?(.+?)( drawing)?( tool)?$/.exec(s)))return null;
    const hit=TOOLS.find(([,re])=>new RegExp('^'+re.source+'$').test(m[2]));if(!hit)return null;
    const tool=!!m[4]||!!m[3];if(!tool&&!(/^(?:draw|add|i want to draw)$/.test(m[1])&&BARE.has(hit[0])))return null;
    return {tool:hit[0],name:hit[2]};
  }
  const N1='\\$?((?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?)';
  // Read a complete price clause before speech normalization splits decimals,
  // thousands separators or the "and" inside a pair. Keep its place in the plan.
  function priceClauses(text,prices){
    if(!/\b(?:lines?|ray|rectangle|box|zone|area|note|label|text)\b/i.test(text)||/saturnprice/i.test(text))return text;
    const clause=/(^|[,;]\s*|\b(?:and|then|plus|also|with)\s+)((?:(?:please|can you|could you) )?(?:(?:draw|add|put|mark|plot|place|shade)(?: me)? )?(?:(?:a|an|the) )?(?:(?:two|2) )?(?:horizontal )?(?:lines?|ray|rectangle|box|zone|area|note|label|text) .{1,110}?)(?=\s*(?:[,;](?!\d)|(?:and(?!\s+(?:at )?\$?\d)|then|plus|also|with|on)\b|[.!?]*$))/gi;
    return text.trim().replace(/\s+/g,' ').replace(clause,(whole,sep,body)=>{
      const q=body.toLowerCase();
      const r=priceAsk(q)||priceAsk('draw '+q);
      if(!r)return whole;
      prices.push(r);
      return sep+'draw saturnprice';
    });
  }
  function priceAsk(q){
    const s=q.replace(/^(?:(?:ok|okay|please|hey|saturn|now|can you|could you)[, ]+)+/,'').replace(/(?: please| thanks)?[.!?]*$/,''),num=v=>+v.replace(/,/g,'');let m;
    // A later price belongs to another step, not the text of the first note.
    if(/ at \$?[\d,.]+(?:[,;]|\s+(?:and|then|plus|also|with)\b).* at \$?\d/.test(s)&&/\b(?:note|label|text)\b/.test(s))return null;
    const V='(?:draw|add|put|mark|plot|place|shade)(?: me)?(?: a| an| the)? ';
    if((m=new RegExp('^'+V+'(?:rectangle|box|zone|area) (?:from|between) '+N1+' (?:to|and|-) '+N1+'$').exec(s)))return {kind:'box',a:num(m[1]),b:num(m[2])};
    if((m=new RegExp('^'+V+'(?:horizontal )?ray (?:at|from) '+N1+'$').exec(s)))return {kind:'ray',a:num(m[1])};
    if((m=new RegExp('^'+V+'(?:note|text|label)(?: (?:saying|that says|reading))? (.{1,60}?) at '+N1+'$').exec(s)))return {kind:'note',text:m[1].replace(/^["“']|["”']$/g,''),a:num(m[2])};
    if((m=new RegExp('^'+V+'(?:two |2 )?(?:horizontal )?lines? at '+N1+' (?:and|&) (?:at )?'+N1+'$').exec(s)))return {kind:'lines',a:num(m[1]),b:num(m[2])};
    if((m=new RegExp('^'+V+'(?:horizontal )?line at '+N1+'$').exec(s)))return {kind:'lines',a:num(m[1])};
    return null;
  }
  function priceShapes(r,B,f,market){
      if(r.kind==='lines'&&r.a===r.b)return {error:'Both lines are at '+r.a+'. Ask for one line or give two different prices.'};
      const last=B.at(-1),from=B[Math.max(0,B.length-60)].time,hi=Math.max(...B.map(b=>b.high)),lo=Math.min(...B.map(b=>b.low)),P=[r.a,r.b].filter(x=>x!=null);
      if(P.some(p=>!(p>0)||p>last.close*3||p<last.close/3))return {error:'That price is far from '+market.toUpperCase()+' now ('+f(last.close)+'). Check the number.'};
      let add,what;
      if(r.kind==='box'){if(r.a===r.b)return {error:'A box needs two different prices.'};add=[{type:'r',t1:from,p1:Math.max(r.a,r.b),t2:last.time,p2:Math.min(r.a,r.b)}];what='a box from '+f(Math.min(r.a,r.b))+' to '+f(Math.max(r.a,r.b))+' over the last '+Math.min(60,B.length)+' candles';}
      else if(r.kind==='ray'){add=[{type:'hr',t1:from,p1:r.a}];what='a ray at '+f(r.a);}
      else if(r.kind==='note'){add=[{type:'x',t1:last.time,p1:r.a,text:r.text}];what='the note “'+r.text+'” at '+f(r.a);}
      else {add=P.map(p=>({type:'h',price:p}));what=(P.length===1?'a line at ':'lines at ')+P.map(f).join(' and ');}
      const out=P.filter(p=>p>hi||p<lo);
      return {add,what,warning:(out.length?' '+out.map(f).join(' and ')+' is outside every candle loaded.':'')};
  }
  // Preview evidence stays in memory. Compare closed OHLC values, never the
  // moving live candle or chart wrapper identity (the adapter may recreate it).
  function previewChart(env){
    const st=env.chartState?.();
    // Loaded X Charts panels omit ready. The registered chart must match.
    if(!st||st.ready===false||!st.activeChart||!st.market||!st.frame)return null;
    const cx=env.drawingChart(st);
    if(!cx||cx.market()!==st.market||cx.interval()!==st.frame)return null;
    const sec=FRAME_SEC[st.frame]||cx.sec?.(),replay=!!cx.replay?.(),chart=cx.bars?.();
    if(!Number.isFinite(sec)||sec<=0||!Array.isArray(chart)||!chart.length)return null;
    const tz=cx.TZ||0,now=Math.floor(env.now()/1000),end=chart.at(-1).time-tz;
    const ref=replay?Math.min(now,end+sec):now;
    const bars=chart.map(b=>({...b,time:b.time-tz})).filter(b=>b.time+sec<=ref);
    if(!bars.length||bars.some((b,i)=>![b.time,b.open,b.high,b.low,b.close].every(Number.isFinite)||i&&b.time<=bars[i-1].time))return null;
    const key=JSON.stringify([st.activeChart,st.market,st.frame,sec,replay,replay?end:null,
      bars.map(b=>[b.time,b.open,b.high,b.low,b.close])]);
    return {st,cx,bars,key,replay};
  }
  function confirmChart(env,s,d){
    // Consume consent even when the chart cannot be read or the write fails.
    s.draft=null;s.past=[];
    return !!d.chart&&previewChart(env)?.key===d.chart;
  }
  const changedChart=()=>say(false,'The chart or its closed candles changed. Nothing was added. Ask for a new preview and approve it again.');
  function priceReview(raw,r){
    if(typeof raw!=='string'||!r||raw.length>700)return null;
    const clean=raw.trim().replace(/\s+/g,' '),q=clean.toLowerCase().replace(/[.!?]+$/,'');
    if(/^(?:what would (?:an )?undo (?:do|change|restore)|what if i undo(?: (?:that|the last edit))?|preview undo)$/.test(q))return {undo:true};
    if(/^(?:what (?:changed|did i change)(?: (?:in|on) (?:the |this |my )?(?:preview|drawing|box|lines?|note|ray))?|compare (?:this|the preview) (?:with|to) the previous (?:preview|version))$/.test(q))return {};
    if(/^(?:what (?:changed|did i change) since (?:the )?(?:original|first)(?: preview)?|compare (?:this|the preview|the box) (?:with|to) (?:the )?original(?: preview)?)$/.test(q))return {first:true};
    const prefix=/^(?:what if (?:i |we |you )?|preview |what would (?:change|happen) if (?:i|we|you) )/i.exec(clean);
    if(!prefix&&!/[?？]$/.test(clean))return null;
    const body=clean.slice(prefix?.[0].length||0).replace(/[?？]+$/,'');
    if(/[\r\n]/.test(raw)&&/\btext to\b/i.test(body))return {edit:{error:'Give one line of text. Preview unchanged.'}};
    const edit=revisePrice(body.toLowerCase(),body,r,true);
    return edit&&{edit};
  }
  function priceImpact(a,b){
    const lines=[],size=n=>Number(n.toPrecision(12));
    const field=(name,x,y)=>lines.push(name+' '+(x===y?'stays at '+x:x+' → '+y+' ('+(y>x?'up ':'down ')+size(Math.abs(y-x))+')'));
    if(a.b!=null){
      const [lo,hi]=[Math.min(a.a,a.b),Math.max(a.a,a.b)],low=Math.min(b.a,b.b),high=Math.max(b.a,b.b);
      field('Top',hi,high);
      field('Bottom',lo,low);
      field(a.kind==='box'?'Height':'Line spacing',size(hi-lo),size(high-low));
      field('Midpoint',size((hi+lo)/2),size((high+low)/2));
    }else{
      field(a.kind==='ray'?'Ray':a.kind==='note'?'Note price':'Line',a.a,b.a);
      if(a.kind==='note'&&a.text!==b.text)lines.push('Text “'+a.text+'” → “'+b.text+'”');
    }
    return lines.join('. ')+'.';
  }
  function priceDraft(env,s,r,history=[],original=r){
    return async()=>{
      const chart=previewChart(env);
      if(!chart)return say(false,'Wait for the chart and its closed candles to load, then ask again.');
      const {st,cx,bars:B}=chart;
      const {error,add,what,warning}=priceShapes(r,B,formatter(cx,B),st.market);
      if(error)return say(false,error);
      s.draft={chart:chart.key,mine:{want:{market:st.market,frame:st.frame},add,what,request:{...r},history,original},spec:{items:[]},at:env.now()};s.near=true;s.at=env.now();
      return say(true,'Ready: '+what+' on '+where({market:st.market,frame:st.frame})+'. Nothing is drawn yet. These are your prices, not a reading of the candles.'+warning+'\nSay “approve”, or “cancel”.');
    };
  }
  // Treat a two-edge revision as a single decision. Checking each change
  // against the old opposite edge would reject a valid move past both edges.
  function edgeRevision(q,r){
    if(r.b==null||!['box','lines'].includes(r.kind)||q.length>250)return null;
    const clean=q.replace(/^(?:(?:actually|please|can you|could you|no|i meant)[, ]+)*/,'').replace(/[.!?？]+$/,'');
    const verb='(?:move|change|set|make|adjust) ',edge='(?:the |its |the box )?(top|bottom|upper|lower|high|low)(?: edge| boundary| price| line)? (?:to |at )?';
    const paired=new RegExp('^'+verb+edge+N1+'(?:,? (?:and|then) |, )(?:'+verb+')?'+edge+N1+'$').exec(clean);
    const either=new RegExp('^'+verb+edge+N1+' or (?:to |at )?'+N1+'$').exec(clean);
    const single=new RegExp('^'+verb+'(?:the |this |that )?(it|price|line|box|rectangle|zone|area) (?:to |at )?'+N1+'$').exec(clean);
    const upper=k=>/^(?:top|upper|high)$/.test(k),num=x=>Number(x.replace(/,/g,''));
    const draft=(hi,lo)=>r.a>r.b?{...r,a:hi,b:lo}:{...r,a:lo,b:hi};
    const high=Math.max(r.a,r.b),low=Math.min(r.a,r.b);
    const choice=(top,p)=>({label:(top?'top ':'bottom ')+p,request:top?draft(p,low):draft(high,p),valid:top?p>low:p<high});
    const ask=(reason,choices)=>({choices,reason});
    if(single){
      if(!['it','price'].includes(single[1])&&(r.kind==='lines')!==(single[1]==='line'))return null;
      const price=num(single[2]);
      return ask('Which edge should move to '+price+'?', [choice(true,price),choice(false,price)]);
    }
    if(!paired&&!either)return null;
    const first=upper((paired||either)[1]),a=num((paired||either)[2]),b=num(paired?paired[4]:either[3]);
    if(either||first===upper(paired[3])){
      const left=choice(first,a),right=choice(first,b);
      if(a===b&&left.valid)return left.request;
      return ask(a===b?'That would cross the opposite edge.':'I heard two prices for the '+(first?'top':'bottom')+'.',a===b?[left]:[left,right]);
    }
    const [hi,lo]=first?[a,b]:[b,a];
    if(hi<=lo)return ask('The top must be above the bottom. '+(hi===lo?'Both are '+hi+'.':'Did you mean to swap the prices?'),
      hi===lo?[]:[{label:'swap prices to top '+lo+' and bottom '+hi,request:draft(lo,hi),valid:true}]);
    return draft(hi,lo);
  }
  function priceChoiceText(edit,chart,trial=false){
    let usable=false;
    const lines=edit.choices.map((option,i)=>{
      const bad=option.valid?priceShapes(option.request,chart.bars,formatter(chart.cx,chart.bars),chart.st.market).error:'Top must be above bottom.';
      usable||=!bad;
      return (i+1)+'. '+option.label+(bad?' — '+bad:'');
    });
    return [edit.reason,...lines,usable&&!trial?'Use an option number or give corrected prices.':'Specify the corrected edge and price.'].join('\n');
  }
  function priceChoiceReply(text,choice){
    if(!choice||typeof text!=='string'||text.length>150)return null;
    const q=text.trim().toLowerCase().replace(/\s+/g,' ').replace(/[.!?？]+$/,'');
    if(/^(?:show (?:the )?(?:price )?(?:choices|options)|what are my options|why can'?t i approve)$/.test(q))return {show:true};
    if(/^(?:keep (?:the )?(?:previous|current) (?:prices|preview)|cancel (?:the )?price edit)$/.test(q))return {keep:true};
    const m=/^(?:(what if i (?:use|choose)|preview|use|pick|choose|i meant|go with) )?(?:the )?(?:option )?(one|two|1|2|first|second|top|bottom|upper|lower|swap)(?: one| edge| price| prices| option)?$/.exec(q);
    if(!m)return null;
    const word=m[2].replace('upper','top').replace('lower','bottom');
    const index=/^(one|1|first)$/.test(word)?0:/^(two|2|second)$/.test(word)?1:
      choice.choices.filter(x=>x.label.startsWith(word+' ')).length===1?choice.choices.findIndex(x=>x.label.startsWith(word+' ')):-1;
    return {index,trial:/[?？]\s*$/.test(text)||/^(what if|preview)/.test(q)};
  }
  // A revision replaces the whole preview. Never patch a live desk shape.
  function revisePrice(q,raw,r,trial=false){
    const edges=edgeRevision(q,r);
    if(edges)return edges;
    const edit=/^(?:(?:please|actually|can you|could you)[, ]+)*(?:change|set|move|make|adjust) (?:the |its |that |this |the box )?(top|bottom|upper|lower|high|low|horizontal ray|ray|horizontal line|line|note|label|text|price|it)(?: edge| boundary| price| line)?\b(.*)$/.exec(q);
    if(!edit)return null;
    const target=edit[1].replace(/^horizontal /,'');
    const error=message=>({error:message+(trial?' Preview unchanged.':' I dropped the previous preview. Nothing was drawn.')});
    if(target==='text'&&r.kind==='note'){
      const label=/\btext\s+to\s+(.+)$/i.exec(raw)?.[1].trim().replace(/^["“](.*)["”]$/,'$1');
      if(!label||label.length>60||/[\r\n\u202a-\u202e\u2066-\u2069]/.test(raw))
        return error('Give a single line of text up to 60 characters.');
      return {...r,text:label};
    }
    const pair=r.kind==='box'||r.kind==='lines'&&r.b!=null;
    if(pair&&!/^(top|upper|high|bottom|lower|low)$/.test(target))
      return error('Specify the upper or lower price.');
    const sameKind=target===(r.kind==='lines'?'line':r.kind)||r.kind==='note'&&target==='label';
    if(!pair&&!sameKind&&target!=='it'&&target!=='price')
      return error('That does not match the preview.');
    const value=new RegExp('^ (?:to |at )?'+N1+'(?: please)?[.!?]?$').exec(edit[2]);
    if(!value)return error('Give one exact price.');
    const price=Number(value[1].replace(/,/g,''));
    if(!pair)return {...r,a:price};
    const upper=/^(top|upper|high)$/.test(target),key=upper===(r.a>r.b)?'a':'b';
    const other=key==='a'?r.b:r.a;
    if(upper?price<=other:price>=other)return error('The top must be above the bottom.');
    return {...r,[key]:price};
  }
  // Keep a confirmed indicator annotation in the same drawing history as
  // ordinary chart tools. Only exact, newly stored shapes belong to this step.
  async function placeComparison(env,proposal,valid){
    const s=state(env);
    const ready=()=>valid()&&!s.draft&&!s.asking&&!s.paused;
    if(s.busy||!ready())return say(false,'Finish or cancel the pending chart plan, then preview the signal drawing again.');
    const {market:k,frame,add,what}=proposal;
    if(!env.deskCan?.('saved')||!env.deskCan?.('shapes'))return say(false,'This chart cannot verify saved drawings.');
    if(!Array.isArray(add)||!add.length||add.length>2||add.some(x=>!['r','hr','t'].includes(x.type)||
        !Number.isFinite(x.p1)||!Number.isFinite(x.t1)||x.type!=='hr'&&!(Number.isFinite(x.p2)&&Number.isFinite(x.t2)&&x.t2>x.t1)))
      return say(false,'I need exact candle anchors to draw this.');
    s.busy=true;
    try{
      recall(env);
      const c=current(s),before=await env.desk({do:'saved',k});
      const matches=(a,b)=>a.type===b.type&&a.t1===b.t1&&a.p1===b.p1&&a.t2===b.t2&&a.p2===b.p2;
      if(!Array.isArray(before)||!ready()||current(s)!==c)return say(false,'The chart changed. Please preview the signal again.');
      if(before.some(raw=>add.some(x=>matches(JSON.parse(raw),x))))return say(false,'A drawing already uses those anchors. I left the existing drawings alone.');
      const at=env.now(),shapes=add.map(x=>({...x,at}));
      let saved;
      try{await env.desk({do:'shapes',k,add:shapes,drop:[]});}catch{} // The acknowledgement may have been lost.
      try{saved=await env.desk({do:'saved',k});}catch{}
      if(!Array.isArray(saved)||current(s)!==c||!valid())return say(false,'I could not verify the write on the original chart. Check that panel before retrying.');
      const stored=[];
      for(const shape of shapes){
        const exact=saved.filter(raw=>{
          if(before.includes(raw))return false;
          const d=JSON.parse(raw);
          return d.at===at&&matches(d,shape);
        });
        if(exact.length===1)stored.push(exact[0]);
      }
      if(!stored.length)return say(false,'I could not confirm any new signal drawing. Check the original chart before retrying.');
      const item={title:what,kind:'mine',signalSource:what,frame,shapes:[],inds:[],stored,key:'comparison'+JSON.stringify(stored)};
      const linked=c?.want.market===k&&c.want.frame===frame;
      s.done.push({want:{market:k,frame},spec:linked?c.spec:{items:[]},have:[...(linked?c.have:[]),item],at,linked});
      if(s.done.length>10)s.done.shift();
      s.near=true;s.at=at;keep(env);
      const complete=stored.length===add.length;
      return say(complete,(complete?'Drawn — '+what+'.':'Only '+stored.length+' of '+add.length+' parts confirmed. Check the chart.')+
        ' Say “undo signal drawing” to remove the confirmed parts.',{drawingKey:item.key});
    }finally{s.busy=false;}
  }
  async function undoComparison(env,key,valid){
    const s=state(env),c=current(s),item=c?.have.at(-1);
    if(s.busy||s.draft||s.paused||s.asking||!key||!item?.signalSource||item.key!==key||!valid()||env.chartState()?.market!==c.want.market)
      return say(false,'That signal drawing is no longer the latest change on this chart. Nothing removed.');
    s.busy=true;
    try{
      const k=c.want.market,here=await env.desk({do:'saved',k});
      if(!valid()||current(s)!==c||env.chartState()?.market!==k||!uniqueSaved(here,item.stored))
        return say(false,'The chart or signal drawing changed. I left it in place.');
      await env.desk({do:'shapes',k,add:[],drop:item.stored});
      const after=await env.desk({do:'saved',k});
      if(!Array.isArray(after)||current(s)!==c||!valid()||item.stored.some(raw=>after.includes(raw)))
        return say(false,'I could not confirm the complete undo. Check the original chart.');
      s.done.pop();keep(env);
      return say(true,'Removed the last signal drawing. Other drawings stay in place.');
    }finally{s.busy=false;}
  }
  async function drawMine(env,d){
    const s=state(env),w=d.mine.want;if(s.draft!==d)return say(false,'That changed. Ask for it again.');
    if(d.mine.choice)return say(false,'Choose the prices first. Approval is paused. Say “show price choices”.');
    if(!confirmChart(env,s,d))return changedChart();
    const r=await env.desk({do:'shapes',k:w.market,add:d.mine.add,drop:[]});if(r.added.length!==d.mine.add.length)return say(false,'The drawing did not appear.');
    const c=current(s),same=c&&c.want.market===w.market,item={title:d.mine.what,kind:'mine',shapes:[],inds:[],stored:r.added,key:'mine'+JSON.stringify(r.added)};
    s.done.push({want:same?c.want:w,spec:same?c.spec:{items:[]},have:(same?c.have:[]).concat(item),at:env.now(),linked:!!same});if(s.done.length>10)s.done.shift();s.draft=null;s.near=true;s.at=env.now();keep(env);
    return say(true,'Drawn: '+d.mine.what+'. Say “undo” to take it back.');
  }
  // one chart reading asked for on its own, in a full plain sentence
  const SINGLE=/^(?:(?:ok|okay|please|hey|saturn|now|can you|could you)[, ]+)*(?:draw|show|mark|plot|add|find|highlight)(?: me)?(?: the| a| an| my)? (?:(?:latest|last|nearest|fresh|strongest) )?(?:trend ?lines?|fib(?:onacci)?(?: retracement| levels)?|support and resistance(?: levels| lines)?|support(?: level| line)?|resistance(?: level| line)?|(?:demand|supply)(?: and (?:demand|supply))? zones?)(?: (?:on|of) (?:the |this |my )?(?:chart|gold))?(?: please)?[.!]*$/i;
  // Compare saved definitions without loading a plan, requesting candles or
  // creating an approval. Resolve every possible separator against real names
  // because names may themselves include "and", "with" or "plan".
  function savedQuestion(q,prior){
    const question=q.includes('?');
    q=q.replace(/^(?:(?:can you|could you|please) )+/,'').replace(/[.?!]+$/,'');
    if(prior?.names.length===2){
      const combine=/^(?:combine|merge|mix) (?:the |these |both )?(?:saved )?plans?(?: (shared|unique) (?:steps|parts) only)?$/.exec(q);
      if(combine)return {mode:'mix',op:combine[1]||'all',prior};
      if(prior.mix){
        const repair=(action,more={})=>({mode:'mix',op:'repair',action,question,prior,...more});
        if(/^(?:repair (?:the )?(?:combined plan|mix)|(?:find|show|suggest) (?:the )?(?:largest )?compatible (?:mixes|mix|combinations)|how can i fix (?:the )?mix)$/.test(q))return repair('find');
        if(prior.mix.repair){
          const pick=/^(?:show |explain |use |adopt |apply )?(?:the )?(?:(first|next|previous|last|current) mix option|mix option (?:number )?#?([a-z0-9-]+))$/.exec(q);
          if(pick)return repair(/^(?:use|adopt|apply) /.test(q)?'adopt':'pick',{move:pick[1],number:ONES[pick[2]]||Number(pick[2])});
          const required=/^(require|protect|release) (?:part|step) (?:number )?#?([a-z0-9-]+) from (?:the )?(first|second)(?: saved)?(?: plan| one)?$/.exec(q);
          if(required)return repair(required[1]==='release'?'release':'protect',{side:required[3]==='first'?0:1,n:ONES[required[2]]||Number(required[2])});
          if(/^(?:compare|list|show) (?:the )?mix options$/.test(q))return repair('list');
          if(/^(?:stay on (?:the |this )?(?:current |active )?chart|only (?:the )?current chart)$/.test(q))return repair('here');
          if(/^(?:allow all destinations|show all destinations)$/.test(q))return repair('any');
          if(/^(?:cancel|discard) (?:the )?mix options$/.test(q))return repair('cancel');
          if(/^(?:apply|use|adopt) (?:this|that|the selected) mix option$/.test(q))return repair('adopt',{move:'current'});
        }
        const selectPart=/^(remove|exclude|restore|include|keep only) (?:the )?(?:part|step) (?:number )?#?([a-z0-9-]+) from (?:the )?(first|second)(?: saved)?(?: plan| one)?$/.exec(q);
        if(selectPart)return {mode:'mix',op:selectPart[1],side:selectPart[3]==='first'?0:1,n:ONES[selectPart[2]]||Number(selectPart[2]),prior};
        const change=/^(?:use|keep|show) (?:the )?(shared|unique|all) (?:steps|parts)(?: only)?$/.exec(q);
        if(change)return {mode:'mix',op:change[1],prior};
        const follow=/^(preview|prepare|explain|show|discard|cancel|undo|reverse) (?:the |last )?(?:combined plan|plan mix|mix|mix change|mix order)$/.exec(q);
        if(follow)return {mode:'mix',op:follow[1],prior};
      }
      const select=/^(?:preview|prepare|use|load) (?:the )?(first|second|1st|2nd|shorter|longer|other|that|this) (?:saved )?(?:one|plan)$/.exec(q);
      if(select)return {mode:'preview',prior,choice:select[1]};
      const number=/^preview (?:saved )?(?:plan|option) (?:number )?#?(1|2|one|two)$/.exec(q);
      if(number)return {mode:'preview',prior,choice:/^(1|one)$/.test(number[1])?'first':'second'};
      const one=/^(?:show|explain|describe|read) (?:me )?(?:the )?(first|second) (?:one|plan)$/.exec(q);
      if(one)return {mode:one[1],prior};
      const only=/^what(?:'s| is) (?:only|unique) (?:in|to) (?:the )?(first|second)(?: one| plan)?$/.exec(q);
      if(only)return {mode:only[1]+'Only',prior};
      if(/^(?:what do they (?:share|have in common)|show (?:the )?shared (?:parts|steps))$/.test(q))return {mode:'shared',prior};
      if(/^(?:which (?:one|plan) (?:has fewer (?:steps|parts)|is shorter)|compare (?:the )?plan sizes)$/.test(q))return {mode:'sizes',prior};
      if(/^(?:what changed|show (?:the )?differences|compare them again)$/.test(q))return {mode:'compare',prior};
    }
    if(prior&&/^(?:would (?:they|it|either plan) (?:switch|change) (?:the |my )?chart|which (?:one|plan) would switch (?:the )?chart|what (?:markets?|timeframes?) would (?:they|it) use)$/.test(q))return {mode:'scope',prior};
    if(/^compare (?:my |the )?(?:two )?(?:saved )?(?:chart )?plans$/.test(q))return {mode:'auto'};
    const pair=/^(?:compare|contrast|what(?:'s| is) the difference between) (?:my |the )?(?:(?:saved )?(?:chart )?plans? (.+)|(.+?) plans?)$/.exec(q);
    if(pair)return {mode:'compare',text:pair[1]||pair[2]};
    if(/\bplan (?:step|version|history|changes?)\b/.test(q))return null;
    const single=/^(?:show|describe|explain|what(?:'s| is) in|what would be in|read) (?:me )?(?:my |the )?(?:(?:saved )?(?:chart )?plan (.+)|saved (.+?) plan)$/.exec(q);
    if(single)return {mode:'single',text:single[1]||single[2]};
    return null;
  }
  function savedNames(plans,request){
    if(request.mode==='auto'){
      const names=Object.keys(plans);
      return names.length===2?[names]:[];
    }
    const options=token=>{
      const names=new Set([token,token.replace(/^(?:my |the )?(?:saved )?(?:chart )?plan /,'').replace(/ plan$/,''),token.replace(/^(?:my |the )/,'').replace(/ plan$/,'')]);
      return [...names].filter(n=>/^[a-z0-9][a-z0-9 _-]{0,29}$/.test(n)&&Object.hasOwn(plans,n));
    };
    if(request.mode==='single')return options(request.text).map(n=>[n]);
    const matches=[];
    for(const m of request.text.matchAll(/ (?:and|with|vs\.?|versus|to) /g)){
      for(const a of options(request.text.slice(0,m.index)))for(const b of options(request.text.slice(m.index+m[0].length))){
        if(a!==b)matches.push([a,b]);
      }
    }
    return matches;
  }
  function savedDescription(item,plan){
    const label=title(item);
    if(typeof label!=='string'||!label||/\bundefined\b/.test(label))throw Error();
    const details=[];
    if(item.frame&&!['zone','sr','trend','fib'].includes(item.kind))details.push(flabel(item.frame));
    if(item.kind==='zone')details.push((item.look||plan.look||500)+' candle lookback');
    if(item.kind==='day'||item.kind==='week')details.push(plan.dayOf==='ny'?'New York close':'UTC days');
    if(item.kind==='trend'&&item.count>1)details.push(item.count+' lines');
    return label+(details.length?' ('+details.join(', ')+')':'');
  }
  function savedScope(name,plan,st){
    const here=st&&st.ready!==false&&st.market&&st.frame;
    const market=plan.market||(here?st.market:null),frame=plan.frame||(here?st.frame:null);
    const label=(market?market.toUpperCase():'active market')+' '+(frame?flabel(frame):'active interval');
    const inherited=[!plan.market&&'market',!plan.frame&&'interval'].filter(Boolean);
    const changes=here?[market!==st.market&&'market',frame!==st.frame&&'interval'].filter(Boolean):[];
    const frames=[...new Set(plan.items.map(x=>x.frame).filter(f=>f&&f!==frame))];
    return '“'+name+'” — '+label+'. '+(inherited.length?'Uses the active '+inherited.join(' and ')+'. ':'')+
      (!here?'Open a chart to check switches.':changes.length?'Would switch '+changes.join(' and ')+'.':'No market or interval switch.')+
      (frames.length?' Also reads '+frames.map(flabel).join(', ')+'.':'');
  }
  function savedChart(env){
    try{
      const st=env.chartState();
      if(!st||st.ready===false||!st.market||!st.frame||!st.activeChart)return null;
      const cx=env.drawingChart?.(st);
      if(!cx||cx.market()!==st.market||cx.interval()!==st.frame)return null;
      const replay=!!cx.replay?.(),at=replay?cx.bars?.()?.at(-1)?.time:null;
      if(replay&&!Number.isFinite(at))return null;
      return JSON.stringify([st.activeChart,st.market,st.frame,replay,at]);
    }catch{return null;}
  }
  function sameSavedChoice(env,choice){
    const plans=store(env).plans;
    if(choice.names)return !!plans&&choice.names.every(n=>Object.hasOwn(plans,n))&&
      JSON.stringify(choice.names.map(n=>plans[n]))===choice.key&&savedChart(env)===choice.chart;
    return !!plans&&Object.hasOwn(plans,choice.name)&&JSON.stringify(plans[choice.name])===choice.key&&
      savedChart(env)===choice.chart;
  }
  // A plan has one destination. Keep explicit market/timeframe pairs together
  // and carry a shared field across alternatives only when it is unambiguous.
  function planDestinations(raw){
    if(!raw)return [{}];
    if(raw.length>160||/[?;\n]/.test(raw))return null;
    const groups=raw.replace(/[.!]+$/,'').split(/\s+(?:or|and)\s+/);
    if(groups.length>4)return null;
    const choices=[];
    for(const group of groups){
      const parts=group.split(/\b(?:sorry|actually|i meant?|make that|correction|no wait)\b/);
      const dest={};
      for(const part of parts){
        const tokens=lex(normal(part.trim().replace(/^[,: ]+|[,: ]+$/g,'')));
        const fields={};
        for(const tok of tokens){
          if(tok.t==='market'||tok.t==='frame'){
            const value=tok.t==='market'?tok.k:tok.id;
            if(!value||fields[tok.t]&&fields[tok.t]!==value)return null;
            fields[tok.t]=value;
          }else if(!/^(?:on|for|the|chart|timeframe|please|at|,)$/.test(tok.s))return null;
        }
        if(!Object.keys(fields).length)return null;
        Object.assign(dest,fields);
      }
      choices.push(dest);
    }
    for(const field of ['market','frame']){
      const values=new Set(choices.map(c=>c[field]).filter(Boolean));
      if(values.size>1&&choices.some(c=>!c[field]))return null;
      if(values.size===1)for(const c of choices)c[field]=[...values][0];
    }
    return choices.filter((c,i)=>choices.findIndex(x=>x.market===c.market&&x.frame===c.frame)===i);
  }
  function savedDestination(env,s,ticket,choice,index,inspect=false){
    const {name,options,at,chart}=choice;
    const valid=()=>s.planTicket===ticket&&chart&&env.now()>=at&&env.now()-at<120000&&sameSavedChoice(env,choice);
    if(!valid()||s.draft||s.paused||s.asking)return say(false,'The chart, saved plan or pending request changed. Ask for the saved plan again on the intended chart.');
    const plan=store(env).plans[name],st=env.chartState();
    const effective=x=>({market:x.market||plan.market||st.market,frame:x.frame||plan.frame||st.frame});
    const label=x=>[effective(x).market.toUpperCase(),effective(x).frame].join(' ');
    if(inspect){
      const rows=options.map((x,i)=>savedScope('Option '+(i+1),{...plan,...x},st));
      const text=rows.join('\n')+'\nChoose one for a preview. Nothing drawn.';
      s.destination={...choice,prompt:text};
      return say(true,text);
    }
    if(!options[index]){
      const text='Which chart for “'+name+'”? '+options.map((x,i)=>(i+1)+'. '+label(x)).join(' or ')+'. Choose one for a preview. Nothing drawn.';
      s.destination={...choice,prompt:text,targets:options.map(effective)};
      return say(false,text);
    }
    const spec=Object.assign(clone(store(env).plans[name]),options[index]);
    const notes=['Preview of “'+name+'”. Saved settings stay unchanged.'];
    return preview(env,{spec,notes,base:null,savedChoice:{name,key:choice.key,chart}},null,valid);
  }
  function destinationReply(q,choice){
    if(/^(?:compare (?:them|the options|those charts)|what would (?:change|switch)|which (?:one|option) (?:would )?(?:keep|keeps|stay on) (?:this|my|the current) chart)[?!.]*$/.test(q))return {inspect:true};
    const clean=q.replace(/[.!]+$/,'').replace(/^(?:choose|use|preview|i meant?|go with) (?:the )?/,'').replace(/^the /,'');
    if(/^(?:cancel|never mind|nevermind|neither)$/.test(clean))return {cancel:true};
    const ordinal=/^(?:(?:option|number|chart) )?(first|second|third|fourth|last|one|two|three|four|[1-4])(?: one| option| chart)?(\?)?$/.exec(clean);
    if(ordinal)return {index:ordinal[2]?-1:ordinal[1]==='last'?choice.options.length-1:({first:0,second:1,third:2,fourth:3,one:0,two:1,three:2,four:3})[ordinal[1]]??Number(ordinal[1])-1};
    if(/^(?:which ones?|what are my options|repeat (?:the )?choices|yes|approve|apply|both|all|do it)\??$/.test(clean))return {index:-1};
    const targets=planDestinations(clean);
    if(!targets)return null;
    const hits=choice.targets.map((x,i)=>targets.length===1&&Object.entries(targets[0]).every(([k,v])=>x[k]===v)?i:-1).filter(i=>i>=0);
    return {index:hits.length===1?hits[0]:-1};
  }
  function ownsDestination(text,env,latest){
    const pending=STATE.get(env)?.destination;
    return !!(pending&&pending.prompt===latest&&typeof text==='string'&&text.length<=180&&
      destinationReply(text.trim().toLowerCase().replace(/\s+/g,' '),pending));
  }
  function routeDestination(text,env,latest){
    if(ownsDestination(text,env,latest))return true;
    const s=STATE.get(env);
    if(s)s.destination=null;
    return false;
  }
  // Goal links contain market, interval and readiness only. A link is not
  // evidence that a chart meets a personal milestone or that it was done.
  function goalQuestion(text,follow){
    if(typeof text!=='string'||text.length>180)return null;
    const q=text.toLowerCase().trim().replace(/\s+/g,' ').replace(/^(?:please |can you |could you )/,'').replace(/[.!?]+$/,'');
    if(/^(?:(?:does|will) (?:this|the|my) (?:chart )?(?:plan|preview) (?:match|fit|support|line up with) (?:any of )?my (?:chart )?goals?|(?:compare|check) (?:this|the|my) (?:chart )?(?:plan|preview) (?:against|with) my (?:chart )?goals?|which (?:of my )?goals? (?:match|fit) (?:this|the|my) (?:plan|preview))$/.test(q))return 'summary';
    if(!follow)return null;
    if(/^(?:refresh|recheck|retry) (?:the |that )?(?:alternative|alternate|other) (?:timeframe|interval)(?: check)?$/.test(q))
      return {refreshInspection:true,inspect:true};
    const subset=/^(?:which (?:steps|parts) (?:are |would be )?|(?:show|list) (?:me )?(?:only )?(?:the )?)(newly blocked|still blocked|now available|newly available|still available|fixed|pinned|recalculated)(?: steps| parts| inputs)?(?: on (?:the |that )?(?:alternative|other|new) (?:timeframe|interval))?$/.exec(q);
    if(subset)return {subset:subset[1]};
    const detail=/^(?:explain|show|compare) (?:the )?(?:original )?step (one|two|three|four|five|six|seven|eight|nine|ten|first|second|third|fourth|fifth|last|\d{1,2}) (?:on|against|with) (?:the |that )?(?:alternative|other|new) (?:timeframe|interval)$/.exec(q);
    if(detail)return {subset:'detail',number:detail[1]};
    const contrast=/^(?:compare|why) (\d{1,2}[mhdw]|daily|weekly) (?:with|to|over|instead of|and|vs) (\d{1,2}[mhdw]|daily|weekly)$/.exec(q);
    if(contrast)return {pair:contrast.slice(1)};
    if(/^(?:compare (?:the )?(?:first two|both|those|these)(?: options| intervals| timeframes)?|which (?:one|interval|timeframe) (?:comes first|has more due goals))$/.test(q))return {pair:['first','second']};
    const select=/^(what about|show|check|preview|try|compare the plan on|preview the plan on|preview it on|check the plan on) (?:the )?(?:(?:option|interval|timeframe) )?(first|second|third|fourth|fifth|last|daily|weekly|\d{1,2}[mhdw]|\d{1,2})(?: one| option| timeframe| interval)?$/.exec(q);
    if(select)return {pick:select[2],preview:select[1].startsWith('preview'),inspect:/^(?:check|try|compare)/.test(select[1])};
    if(/^(?:which steps (?:would change|would be blocked)|check that timeframe|compare (?:it|that) with (?:the )?(?:current )?preview)$/.test(q))return {pick:'suggested',inspect:true};
    if(/^(?:repeat (?:the )?(?:interval|timeframe) comparison|show (?:that|the) comparison again)$/.test(q))return 'recap';
    if(/^(?:which (?:ones |goals )?(?:are )?due(?: today)?|what(?:'s| is) due|show due goals)$/.test(q))return 'due';
    if(/^(?:what(?:'s| is) blocked|which (?:ones|goals) are blocked|show blocked goals)$/.test(q))return 'blocked';
    if(/^(?:what (?:should i |do i )?(?:check|review) first|where (?:do|should) i start|what needs (?:my )?attention)$/.test(q))return 'priority';
    if(/^(?:why|why that one|why that timeframe|how did you (?:choose|decide)|what counts as a match)$/.test(q))return 'why';
    if(/^(?:what about (?:the )?other (?:intervals|timeframes)|show (?:the )?(?:other|linked) timeframes|which timeframes are missing)$/.test(q))return 'other';
    if(/^(?:preview (?:it|this plan|the plan) on (?:that|the suggested|the goal) (?:timeframe|interval)|preview that timeframe)$/.test(q))return 'preview';
    if(/^(?:repeat (?:that|the goal check)|show all goals again)$/.test(q))return 'summary';
    if(YES.test(q)&&!/^(?:approve|apply) (?:the )?(?:plan|preview)$/.test(q)||/^mark (?:it|that) (?:done|complete)$/.test(q))return 'ambiguous';
    return null;
  }
  function goalLinks(env,w){
    try{
      if(!learningAllowed(env)||!env.goalAccess?.(w.now0.market,w.want.market)||store(env).learn===false)return null;
      const goals=env.chartGoals?.();
      if(!Array.isArray(goals))return null;
      const grouped=new Map();
      for(const g of goals){
        if(g?.market!==w.want.market||!Object.hasOwn(FRAME_SEC,g.frame))continue;
        const r=g.readiness;
        if(!['ready','blocked','finished'].includes(r?.state))continue;
        const row=grouped.get(g.frame)||{frame:g.frame,ready:0,blocked:0,finished:0,due:0,steps:0};
        row[r.state]++;
        if(r.state==='ready'&&r.urgent===true)row.due++;
        if(r.state==='ready'&&r.stepDue===true)row.steps++;
        grouped.set(g.frame,row);
      }
      return [...grouped.values()].sort((a,b)=>b.due-a.due||b.ready-a.ready||FRAME_SEC[b.frame]-FRAME_SEC[a.frame]);
    }catch{return null;}
  }
  // Only the originating draft can resume a check. Keep the private report
  // in memory and give the menu an opaque identity and a countdown.
  const heldGoals=new WeakMap();
  function goalPauseCommand(q){
    if(/^(?:please )?(?:refresh|recheck|restart) (?:the |my )?paused (?:chart )?goal (?:check|comparison)[.!]*$/.test(q))return 'refresh';
    const m=/^(?:please )?(pause|resume|continue|discard|cancel|forget|end) (?:the |my |this )?(?:paused )?(?:chart )?goal (?:check|comparison)[.!]*$/.exec(q);
    if(m)return m[1]==='pause'?'pause':/^(?:resume|continue)$/.test(m[1])?'resume':'discard';
    if(/^(?:is (?:the |my )?(?:chart )?goal check paused|how long (?:is left|do i have) (?:on|for) (?:the |my )?(?:paused )?(?:chart )?goal check)[?.!]*$/.test(q))return 'status';
    return null;
  }
  function goalWindow(env,s,d,pos){
    if(!pos||!d?.work||s.draft!==d||s.asking||s.paused||d.work!==pos.work||!pos.chart)return null;
    const t=env.now(),age=t-pos.at,draftAge=t-d.at;
    if(!(age>=0&&age<120000&&draftAge>=0&&draftAge<HOUR*1.5)||pos.chart!==reviewPosition(env,d))return null;
    const rows=goalLinks(env,d.work);
    if(!rows)return null;
    const key=JSON.stringify(rows);
    return {remainingMs:Math.min(120000-age,HOUR*1.5-draftAge),changed:key!==pos.key,key};
  }
  function retireGoalPosition(d,pos){
    // Keep only enough to validate an explicit fresh check on the original
    // preview. Old choice numbers and evidence cannot return if links revert.
    if(pos.key!==undefined)heldGoals.set(d,{pos:{work:pos.work,chart:pos.chart,at:pos.at}});
  }
  function pausedGoalCheck(env){
    const s=STATE.get(env),d=s?.draft,held=heldGoals.get(d);
    if(!held||s.busy)return null;
    const window=goalWindow(env,s,d,held.pos);
    if(!window){heldGoals.delete(d);return null;}
    if(window.changed){retireGoalPosition(d,held.pos);return null;}
    return {remainingMs:window.remainingMs,token:held.token};
  }
  function pausedGoalProgress(env,token){
    const s=STATE.get(env),d=s?.draft,held=heldGoals.get(d);
    if(!token||held?.token!==token||s.busy)return null;
    const current=goalWindow(env,s,d,held.pos);
    if(!current||current.changed)return null;
    const pos=held.pos,count=pos.list.length,index=pos.list.indexOf(pos.offered);
    const lines=[count+' numbered option'+(count===1?'':'s')+'.'];
    if(index>=0)lines.push('Suggested option '+(index+1)+' of '+count+'.');
    if(pos.recap)lines.push('1 comparison available.');
    return lines.join(' ');
  }
  function handleGoalPause(q,env,s,prior,ticket){
    const d=s.draft,held=heldGoals.get(d),command=goalPauseCommand(q);
    if(!command){
      if(held&&s.near&&goalQuestion(q,true)==='ambiguous')
        return ()=>say(false,'The goal check is paused. Say “resume goal check” or explicitly approve the plan. Nothing ran.');
      return null;
    }
    return async()=>{
      if(ticket!==s.planTicket||d!==s.draft||held!==heldGoals.get(d))
        return say(false,'The goal check changed. Nothing was resumed.');
      if(command==='discard'){
        heldGoals.delete(d);
        return say(!!(held||prior),(held||prior?'Closed the goal check.':'No goal check is open.')+' The plan and goals are unchanged.');
      }
      const pos=held?.pos||prior;
      if(!pos)return say(false,'No goal check is paused for this preview. Ask “does this plan match my goals?” to start one.');
      const window=goalWindow(env,s,d,pos);
      if(!window){
        heldGoals.delete(d);
        return say(false,'The check expired or the chart, permissions or goal links changed. Request a fresh goal check.');
      }
      if(command==='refresh'&&held){
        heldGoals.delete(d);
        s.near=true;
        const fresh={at:pos.at,work:pos.work,chart:pos.chart,key:window.key};
        const reply=await reviewGoals(env,s,'summary',fresh,ticket)();
        if(s.planTicket!==ticket||s.draft!==d)return say(false,'The goal check changed. Ask again.');
        if(!reply.ok||!s.goalReview){s.near=false;return reply;}
        const text='Rechecked current goal links. Previous choices and comparisons were cleared. The original time limit still applies.\n'+reply.text;
        s.goalReview.prompt=text.slice(0,5000);
        return {...reply,text};
      }
      if(window.changed){
        if(held)retireGoalPosition(d,pos);
        return say(false,held?'Goal links changed. Say “refresh paused goal check” to rebuild the list or “discard goal check” to close it. Old choices are unavailable.':'Goal links changed. Ask for a fresh goal check.');
      }
      const left=window.remainingMs;
      if(!held&&command!=='pause'){
        const text='The goal check is already open. Say “pause goal check” to hold your place.';
        s.goalReview={...pos,prompt:text};
        return say(false,text);
      }
      if(command!=='resume'){
        if(!held)heldGoals.set(d,{token:Object.freeze({}),pos});
        const seconds=Math.ceil(left/1000);
        return say(true,'Goal check paused. '+seconds+(seconds===1?' second':' seconds')+' left. Say “resume goal check” or “discard goal check”.');
      }
      heldGoals.delete(d);
      const text='Resumed the saved goal check without refreshing candles.\n'+pos.summary;
      s.near=true;
      s.goalReview={...pos,prompt:text.slice(0,5000)};
      return say(true,text);
    };
  }
  function reviewGoals(env,s,mode,prior,ticket){
    const d=s.draft,w=d?.work,chart=w&&reviewPosition(env,d),at=prior?.at??env.now();
    const active=()=>s.planTicket===ticket&&s.near&&!s.paused&&!s.asking&&s.draft===d&&d?.work===w&&
      !!chart&&reviewPosition(env,d)===chart&&env.now()>=at&&env.now()-at<120000&&env.now()>=d.at&&env.now()-d.at<HOUR*1.5;
    return async()=>{
      const stale=()=>say(false,'The chart, goal links or preview changed. Ask for a fresh goal check.');
      if(!active()||prior&&(prior.work!==w||prior.chart!==chart))return stale();
      if(!prior)heldGoals.delete(d);
      const rows=goalLinks(env,w);
      if(!rows)return say(false,'Chart goal links are unavailable in this session. The plan is unchanged.');
      const key=JSON.stringify(rows);
      if(prior&&prior.key!==key)return stale();
      if(!rows.length)return say(true,'No active chart goal links are available for '+w.want.market.toUpperCase()+'. This check only sees linked goals that are still open for today.');
      const exact=rows.find(r=>r.frame===w.want.frame);
      const other=rows.filter(r=>r!==exact),choice=other.find(r=>r.ready);
      const canMove=choice&&!w.replay&&!d.base&&!d.savedChoice&&!d.spec.dayOf&&!unresolvedSteps.has(d)&&
        d.spec.items.every(it=>['day','week','session','ma','ind','signal','range','sr','trend','zone','fib','confluence'].includes(it.kind)&&!it.selected);
      const valid=()=>active()&&JSON.stringify(goalLinks(env,w))===key;
      const resolve=ref=>{
        const frame=ref==='suggested'?prior?.offered:ref==='daily'?'1d':ref==='weekly'?'1w':ref;
        if(frame&&Object.hasOwn(FRAME_SEC,frame))return rows.find(r=>r.frame===frame);
        const list=prior?.list||[];
        const n=ref==='last'?list.length:stepOrdinals.includes(ref)?stepOrdinals.indexOf(ref):Number(ref);
        return rows.find(r=>r.frame===list[n-1]);
      };
      const saved=prior?.recap?.inspection;
      const target=mode.refreshInspection?(saved&&resolve(saved.frame)):mode.pick?resolve(mode.pick):mode==='preview'?resolve('suggested'):null;
      if((mode==='preview'||mode.preview)&&canMove&&target?.ready&&target!==exact){
        const spec=clone(d.spec);
        spec.market=w.want.market;spec.frame=target.frame;
        return preview(env,{spec,after:d,base:null,notes:d.notes,said:['preview on '+where(spec)+' for the linked goal check']},valid);
      }
      const lines=['Chart goal check for '+where(w.want)+(w.replay?' in replay':'')+'.'];
      const describeRow=r=>flabel(r.frame)+' — '+r.ready+' ready, '+r.due+' due or overdue, '+r.blocked+' blocked, '+r.finished+' with all milestones finished.'+
        (r.steps?' A ready milestone is due or overdue.':'');
      let offered=mode==='why'?prior?.offered:undefined,listFrames=prior?.list||[],recap=prior?.recap,ok=true;
      const fail=reason=>{ok=false;lines.push(reason);};
      if(mode.subset){
        if(!saved)fail('Check a linked interval first. Try “check that timeframe” after a suggested interval.');
        else{
          const last=saved.parts.filter(p=>p.number).at(-1)?.number;
          const number=mode.number==='last'?last:stepOrdinals.includes(mode.number)?stepOrdinals.indexOf(mode.number):ONES[mode.number]??Number(mode.number);
          const matches=saved.parts.filter(p=>{
            switch(mode.subset){
              case 'detail':return p.number!=null&&p.number===number;
              case 'newly blocked':return !p.before&&p.after;
              case 'still blocked':return p.before&&p.after;
              case 'now available':case 'newly available':return p.before&&!p.after;
              case 'still available':return !p.before&&!p.after;
              case 'fixed':case 'pinned':return p.fixed;
              case 'recalculated':return !p.fixed&&!p.after;
            }
          });
          lines.push('Saved comparison with '+flabel(saved.frame)+'. No candles refreshed.');
          if(mode.subset==='detail'&&!matches.length)fail('Use a chart part number from the original preview. Panel and interval switches have no calculation to compare.');
          else if(!matches.length)lines.push('No '+mode.subset+' chart parts.');
          else for(const p of matches){
            lines.push(p.label+' · '+p.name+'. Original — '+(p.before||'available')+'. Alternative — '+(p.after||'available')+'.');
            if(p.fixed)lines.push('Input remains on '+flabel(p.fixed)+'.');
            if(p.average)lines.push(p.average);
          }
          offered=recap.offered;listFrames=recap.list;
          lines.push('Say “recheck the alternative timeframe” to refresh it.');
        }
      }else if(mode==='recap'){
        if(!recap)fail('Ask for a timeframe comparison first.');
        else{lines.push('From the saved check, without refreshing candles.',...recap.lines);offered=recap.offered;listFrames=recap.list;}
      }else if(mode.pair){
        const [a,b]=mode.pair.map(resolve);
        if(!a||!b||a===b)fail('Choose two different linked intervals. Say “show other timeframes” for the list.');
        else{
          const [first,second]=rows.indexOf(a)<rows.indexOf(b)?[a,b]:[b,a];
          listFrames=[a.frame,b.frame];
          lines.push('1. '+describeRow(a),'2. '+describeRow(b));
          if(!first.ready)lines.push('Neither interval has a ready goal.');
          else{
            const reason=first.due!==second.due?'more ready goals due or overdue':first.ready!==second.ready?'more ready goals':'a longer interval, used only to break a tie';
            lines.push(flabel(first.frame)+' ranks first because it has '+reason+'.');
            if(canMove&&first!==exact)offered=first.frame;
          }
          recap={lines:lines.slice(1),offered,list:listFrames};
        }
      }else if(mode.pick||mode.refreshInspection||mode==='preview'){
        if(mode.pick&&saved&&target?.frame!==saved.frame)recap=undefined;
        if(!target)fail(mode.refreshInspection?'Check an alternative timeframe first.':'Choose an interval from the last list or say “show other timeframes”.');
        else if(target===exact)lines.push('That is the current preview. '+describeRow(target));
        else if(!target.ready)fail(describeRow(target)+' There is no ready goal on that interval.');
        else if(!canMove)fail('Keep this preview on its original chart. Start a separate plan for a different interval.');
        else{
          offered=target.frame;
          lines.push(describeRow(target));
          if(mode.inspect){
            if(!mode.refreshInspection)recap=undefined;
            const spec={...clone(d.spec),market:w.want.market,frame:target.frame};
            let next;
            try{next=await workOut(env,spec);}catch{}
            if(!valid())return stale();
            if(!next||next.error||next.panel!==w.panel||next.replay!==w.replay||next.want.market!==w.want.market||next.want.frame!==target.frame){
              offered=undefined;
              fail('I couldn’t check that interval on the same chart. The current preview is still available.');
            }else if(mode.refreshInspection&&(!Number.isFinite(next.source?.closed)||next.source.closed<saved.closed)){
              offered=undefined;
              fail('The alternative feed is older than the saved check. I kept the earlier comparison.');
            }else{
              const ready=next.parts.filter(p=>!p.blocked).length;
              lines.push('On '+where(next.want)+', '+ready+' of '+next.parts.length+' chart parts are available. Compared with the original preview on '+where(w.want)+'.');
              const stamp=work=>new Date(work.source.closed*1000).toISOString().slice(0,19).replace('T',' ');
              if([w,next].every(x=>Number.isFinite(x.source?.closed)&&Math.abs(x.source.closed)<=8.64e12))
                lines.push('Last closed candle opens in UTC — original '+stamp(w)+', alternative '+stamp(next)+'.');
              const inspection={frame:target.frame,closed:next.source.closed,parts:[]};
              let n=Number(!!w.switchPanel)+Number(!w.same);
              for(const [i,p] of w.parts.entries()){
                const after=next.parts[i],label=p.blocked?'Previously blocked':'Original step '+(++n);
                const part={number:p.blocked?null:n,label,name:title(p.it),before:p.blocked||'',after:after.blocked||'',fixed:p.it.frame};
                inspection.parts.push(part);
                const status=after.blocked?(p.blocked?'still blocked':'newly blocked')+' — '+after.blocked:
                  p.blocked?'now available':p.it.frame?'keeps its '+flabel(p.it.frame)+' input':'recalculated on '+flabel(target.frame);
                lines.push(label+' · '+title(p.it)+' — '+status+'.');
                if(!p.blocked&&!after.blocked&&p.it.kind==='ma'){
                  const a=p.levels?.[0]?.price,b=after.levels?.[0]?.price;
                  if(Number.isFinite(a)&&Number.isFinite(b)){
                    part.average='Average value — original '+(w.fmt?.(a)??a)+', alternative '+(next.fmt?.(b)??b)+'.';
                    lines.push(part.average);
                  }
                }
              }
              if(mode.refreshInspection){
                lines.push(inspection.closed===saved.closed?'The alternative has the same latest candle time.':'The alternative has a later closed candle.');
                let changed=false;
                for(const [index,part] of inspection.parts.entries()){
                  const before=saved.parts[index].after;
                  if(before===part.after)continue;
                  changed=true;
                  lines.push(part.name+' since the last alternative check — '+(before||'available')+' → '+(part.after||'available')+'.');
                }
                if(!changed)lines.push('No availability or blocker changes since the last alternative check.');
              }
              lines.push('Try “which steps are newly blocked?” or “recheck the alternative timeframe”.');
              if(!ready)offered=undefined;
              recap={lines:lines.slice(1),offered,list:listFrames,inspection};
            }
          }
        }
      }else if(mode==='ambiguous')lines.push('I need a specific request. A goal check cannot complete a goal or approve a drawing.');
      else if(mode==='why')lines.push('I match the planned market and timeframe to available goal links. A drawing using another interval does not change the plan target. I rank other intervals by due ready goals, then ready goals, then longer intervals. A chart match alone cannot prove progress.');
      else if(mode==='due'||mode==='blocked'){
        const selected=rows.filter(r=>r[mode]);
        listFrames=selected.map(r=>r.frame);
        lines.push(...selected.map((r,i)=>(i+1)+'. '+describeRow(r)));
        if(!selected.length)lines.push(mode==='due'?'No ready linked goals are due or overdue here.':'No linked goals are blocked here.');
      }else if(mode==='priority'){
        const blocked=w.parts.filter(p=>p.blocked).length;
        const pattern=revisionPatterns([...s.past,versionOf(d)])[0];
        if(blocked)lines.push(blocked+' unavailable chart step'+(blocked===1?'':'s')+'. Ask “which steps are blocked?” before relying on this preview.');
        if(exact?.ready)lines.push('On the planned interval, review '+(exact.steps?'the due milestone':exact.due?'the due goal':'a ready goal')+' against the preview.');
        else if(choice){
          lines.push('There is no ready goal on this interval. Check '+flabel(choice.frame)+' for the same market.');
          if(canMove){offered=choice.frame;lines.push('Say “preview it on that timeframe” to recalculate before drawing.');}
        }else if(rows.some(r=>r.blocked))lines.push('There is no ready linked goal here. Check milestone dependencies before adding more work.');
        else lines.push('All linked milestones are already finished. No practice step is pending here.');
        if(pattern)lines.push(pattern[0]+' changed '+pattern[1].length+' times in this preview. Confirm that setting before drawing.');
      }else{
        if(mode==='summary')lines.push(exact?'Exact chart match. '+describeRow(exact):'No link matches the planned interval.');
        const list=mode==='other'?other:other.slice(0,3);
        listFrames=list.map(r=>r.frame);
        if(mode==='other'&&!list.length)lines.push('No other linked intervals for this market.');
        for(const [i,r] of list.entries()){
          const pinned=w.parts.filter(p=>p.it.frame===r.frame&&!p.blocked).length;
          lines.push((i+1)+'. Other interval '+describeRow(r)+(pinned?' Already used by '+pinned+' available step'+(pinned===1?'':'s')+' as input only.':''));
        }
        if(mode==='summary'&&other.length>3)lines.push('Say “show other timeframes” for the full list.');
        if(list.length>1)lines.push('Ask “compare the first two” to see how the goals rank.');
        if(canMove){
          offered=choice.frame;
          lines.push('Suggested interval for a separate check — '+flabel(offered)+'. Ask “which steps would change?” to check it first, or “preview it on that timeframe” to recalculate. Explicit step intervals stay fixed.');
        }else if(choice)lines.push('Start a separate plan to use a different interval safely.');
      }
      if(offered&&(mode.pick||mode.pair||mode.refreshInspection||mode.subset||mode==='recap'))lines.push('Say “preview it on that timeframe” to prepare a new preview on '+flabel(offered)+'.');
      lines.push('No chart or goal changed.');
      if(!valid())return stale();
      const reply=say(ok,lines.join('\n'));
      const summary=reply.text.slice(0,5000);
      s.goalReview={work:w,chart,at,key,offered,list:listFrames,recap,summary,prompt:summary};
      return reply;
    };
  }
  function ownsReview(text,env,latest){
    const s=STATE.get(env),focus=s?.revisionFocus;
    if(s?.paused&&numberedResume(text))return true;
    if(s?.paused&&pendingCorrection(text,s.paused.correction))return true;
    if(s?.near&&s.draft?.mine&&env.now()>=s.draft.at&&env.now()-s.draft.at<HOUR*1.5&&
      (priceReview(text,s.draft.mine.request)||priceChoiceReply(text,s.draft.mine.choice)))return true;
    if(s?.paused&&typeof text==='string'&&text.length<=160&&recoveryQuestion(text.trim().toLowerCase().replace(/\s+/g,' '),checkpointFocus(s,env,latest)))return true;
    if(receiptQuestion(text,s))return true;
    if(s?.near&&s.draft?.work&&!s.draft.mine&&!s.draft.alert&&!s.draft.edit&&typeof text==='string'&&text.length<=180&&
      (stepMapQuestion(text)||blockedInputQuestion(text)||independentChoice(text,s.draft)||excludedChoice(text)||retryDetailQuestion(text,s.retryFocus?.prompt===latest?s.retryFocus:null)))return true;
    if(s&&typeof text==='string'&&text.length<=160){
      const q=text.trim().toLowerCase().replace(/\s+/g,' ');
      if(goalPauseCommand(q)||s.near&&heldGoals.has(s.draft)&&goalQuestion(q,true)==='ambiguous')return true;
    }
    if(s?.near&&s.draft?.work&&!s.draft.mine&&!s.draft.alert&&!s.draft.edit&&goalQuestion(text,s.goalReview?.prompt===latest&&!!s.goalReview))return true;
    if(s?.near&&s.draft?.work&&!s.draft.mine&&!s.draft.alert&&!s.draft.edit&&typeof text==='string'&&text.length<=180&&directCheck(text))return true;
    if(s?.near&&s.draft?.work&&!s.draft.mine&&!s.draft.alert&&!s.draft.edit&&typeof text==='string'&&text.length<=180&&
      env.now()>=s.draft.at&&env.now()-s.draft.at<HOUR*1.5&&(fieldTransfer(text)||rangeRevision(text)))return true;
    if(s?.pendingSteps&&s.pendingSteps.prompt===latest&&typeof text==='string'&&completeSteps(text.trim().toLowerCase().replace(/\s+/g,' '),s,env.now()))return true;
    if(unresolvedSteps.has(s?.draft)&&typeof text==='string'&&/^keep (?:the )?current steps[.!]*$/i.test(text.trim()))return true;
    if(s?.near&&s.draft?.work&&!s.draft.mine&&!s.draft.alert&&!s.draft.edit&&typeof text==='string'&&text.length<=700&&
      env.now()>=s.draft.at&&env.now()-s.draft.at<HOUR*1.5&&
      (trialRequest(text,s.draft)||calculationRequest(text)||layoutEdit(text.trim().replace(/\s+/g,' '))||/^(?:(?:actually|sorry|i meant|please|saturn|can you|could you)[, ]+)*(?:change|replace|make|set) (?:the )?(?:steps?\b|[a-z]+ (?:and|through) (?:the )?[a-z]+ steps\b)/i.test(text.trim().replace(/\s+/g,' '))))return true;
    if(s&&typeof text==='string'&&text.length<=160){
      const command=reviewCommand(text.trim().toLowerCase().replace(/\s+/g,' '));
      if(command&&(parkedReviews.has(s.draft)||!focus||focus.prompt===latest))return true;
    }
    return !!(focus&&focus.prompt&&focus.prompt===latest&&typeof text==='string'&&text.length<=160&&
      reviewFollowup(text.trim().toLowerCase().replace(/\s+/g,' '),env,s,focus));
  }
  function routeReview(text,env,latest){
    const current=STATE.get(env);
    const pair=comparisonFocus.get(current?.draft);
    if(pair&&pair.prompt!==latest)comparisonFocus.delete(current.draft);
    if(current?.checkpoint&&current.checkpoint.prompt!==latest)current.checkpoint=null;
    if(current?.goalReview&&current.goalReview.prompt!==latest)current.goalReview=null;
    if(current?.retryFocus&&current.retryFocus.prompt!==latest)current.retryFocus=null;
    if(current?.pendingSteps&&current.pendingSteps.prompt!==latest)current.pendingSteps=null;
    if(ownsReview(text,env,latest))return true;
    const s=STATE.get(env);
    if(s)s.revisionFocus=null;
    return false;
  }
  function previewSavedChoice(env,s,request,ticket,names,specs){
    const {prior,choice}=request;
    const [a,b]=specs.map(x=>x.items.length);
    const mismatch=message=>{s.savedReview=prior;return say(false,message+' Say “preview the first plan” or “preview the second plan”.');};
    let i;
    if(choice==='shorter'||choice==='longer'){
      if(a===b)return mismatch('Both plans have '+a+' saved '+(a===1?'part':'parts')+'.');
      i=(choice==='shorter'?a<b:a>b)?0:1;
    }else if(['that','this','other'].includes(choice)){
      if(prior.focus==null)return mismatch('Which of the two plans do you mean?');
      i=choice==='other'?1-prior.focus:prior.focus;
    }else i=choice==='first'||choice==='1st'?0:1;
    const chart=prior.chart;
    const valid=()=>{
      const age=env.now()-prior.at;
      if(!chart||s.planTicket!==ticket||age<0||age>=120000||savedChart(env)!==chart)return false;
      const plans=store(env).plans||{};
      return names.every(n=>Object.hasOwn(plans,n))&&JSON.stringify(names.map(n=>plans[n]))===prior.key;
    };
    if(!valid())return say(false,'The comparison chart or saved settings changed. Compare the plans again on the intended panel.');
    const spec=clone(specs[i]),name=names[i];
    const savedChoice={name,key:JSON.stringify(spec),chart};
    const notes=['Selected the '+(i?'second':'first')+' saved plan “'+name+'”. This preview leaves the saved settings unchanged.'];
    return preview(env,{spec,notes,base:null,savedChoice},null,valid);
  }
  // Assemble by saved slot, not display label. Two visually similar indicators
  // can have different calculation settings or inherit different chart targets.
  // Partition only the selected source parts. No chart data is fetched and
  // no saved destination or daily boundary is silently substituted.
  function mixOptions(selected,required,here,market,frame){
    const wanted=selected.filter(x=>required.includes(x.id));
    const options=[],seen=new Set();
    for(const code of new Set(selected.map(x=>JSON.stringify(x.target)))){
      const target=JSON.parse(code);
      const current=target.market===market&&target.frame===frame;
      if(here&&!current)continue;
      const local=selected.filter(x=>JSON.stringify(x.target)===code&&x.item.kind!=='confluence');
      const days=new Set(local.map(x=>x.day).filter(Boolean));
      if(!days.size)days.add(null);
      for(const day of days){
        const pool=local.filter(x=>!x.day||x.day===day);
        if(!wanted.every(x=>pool.includes(x)))continue;
        // A shared setting consumes one place even when both plans require it.
        const settings=new Set(wanted.map(x=>x.signature));
        if(settings.size>14)continue;
        for(const x of pool)if(settings.size<14)settings.add(x.signature);
        const keep=pool.filter(x=>settings.has(x.signature));
        const key=JSON.stringify(keep.map(x=>x.id));
        if(!keep.length||seen.has(key))continue;
        seen.add(key);
        const used=keep.find(x=>x.day)?.day;
        const scope=target.market.toUpperCase()+' '+flabel(target.frame)+(used?' · '+(used==='ny'?'New York close':'UTC days'):'');
        const reason=x=>x.item.kind==='confluence'?'depends on original plan':JSON.stringify(x.target)!==code?'different destination':
          x.day&&x.day!==day?'different day boundary':'14-part limit';
        const dropped=selected.filter(x=>!keep.includes(x)).map(x=>x.label+' ('+reason(x)+')');
        options.push({scope,keep,dropped,current,count:settings.size});
      }
    }
    return options.sort((a,b)=>b.count-a.count||Number(b.current)-Number(a.current)||b.keep.length-a.keep.length);
  }
  function savedMix(env,s,request,ticket,names,specs){
    const {prior,op,side,n}=request,chart=prior.chart;
    const choice={names,key:prior.key,chart};
    const valid=()=>s.planTicket===ticket&&env.now()>=prior.at&&env.now()-prior.at<120000&&chart&&sameSavedChoice(env,choice);
    if(!valid())return say(false,'Compare both saved plans again on the intended chart.');
    const fail=message=>{s.savedReview=prior;return say(false,message+' No saved plans or drawings changed.');};
    if(op==='discard'||op==='cancel'){
      s.savedReview={...prior,mix:null};
      return say(true,'Dropped the mix. Both saved plans are unchanged.');
    }
    const [,market,frame]=JSON.parse(chart);
    const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?
      Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
    const slots=specs.flatMap((p,i)=>p.items.map((raw,j)=>{
      const item=clone(raw);
      if(item.kind==='zone'&&!item.look)item.look=p.look||500;
      const target={market:p.market||market,frame:p.frame||frame};
      const day=['day','week'].includes(item.kind)?p.dayOf==='ny'?'ny':'utc':null;
      return {id:i+'-'+j,i,j,item,day,target,label:names[i]+' #'+(j+1),
        signature:JSON.stringify([target,day,stable(item)])};
    }));
    const old=prior.mix,history=old?.history||[];
    let next=old?.current||{ids:[],reverse:false},past=history;
    if(op==='repair'){
      const {action,move,number,question}=request;
      const chosen=slots.filter(x=>next.ids.includes(x.id)).sort((a,b)=>next.reverse?b.i-a.i:a.i-b.i);
      const anchor=action==='find'?null:old.repair;
      const required=new Set(anchor?.required||[]);
      const here=action==='here'||(action!=='any'&&!!anchor?.here);
      if(action==='cancel'&&!question){
        s.savedReview={...prior,mix:{current:next,history}};
        return say(true,'Closed the alternatives. I kept the existing mix.');
      }
      if(action==='protect'||action==='release'){
        const part=chosen.find(x=>x.i===side&&x.j===n-1);
        if(!part)return fail('Choose an included part by its original number.');
        if(action==='protect'&&part.item.kind==='confluence')return fail('An overlap still needs its original plan. I kept the previous options.');
        if(action==='protect')required.add(part.id);else required.delete(part.id);
      }
      const options=mixOptions(chosen,[...required],here,market,frame);
      if(!options.length)return fail('No compatible mix meets those constraints. I kept the previous selection. Review the required parts or allow all destinations.');
      const index=move==='first'?0:move==='last'?options.length-1:move==='next'?anchor.index+1:move==='previous'?anchor.index-1:
        move==='current'||action==='list'||action==='cancel'?anchor.index:action==='pick'||action==='adopt'?number-1:0;
      const option=options[index];
      if(!option)return fail('Choose a mix option from 1 to '+options.length+'. I kept the previous selection.');
      if(action==='adopt'&&!question){
        const ids=new Set(option.keep.map(x=>x.id));
        next={...next,ids:slots.filter(x=>ids.has(x.id)).map(x=>x.id)};
      }else{
        const repair={required:[...required],here,index};
        const hypothetical=question&&['protect','release','here','any','adopt','cancel'].includes(action);
        s.savedReview=hypothetical?prior:{...prior,mix:{...old,repair}};
        const label=(x,i)=>'Option '+(i+1)+' of '+options.length+' • '+x.scope+' • '+x.count+' distinct part'+(x.count===1?'':'s')+(x.current?' on this chart.':' at a different destination.');
        const protectedLabels=chosen.filter(x=>required.has(x.id)).map(x=>x.label);
        return say(true,[
          ...(action==='list'?options.map(label):[label(option,index)]),
          'Kept in option '+(index+1)+' • '+option.keep.map(x=>x.label+' '+savedDescription(x.item,specs[x.i])).join(', '),
          'Omitted • '+(option.dropped.join(', ')||'none'),
          ...(protectedLabels.length?['Required • '+protectedLabels.join(', ')]:[]),
          ...(hypothetical?['Hypothetical only. The original selection is unchanged.']:[]),
          'Ranked by distinct settings, then current chart. Required parts take priority within the limit of 14 settings.',
          'Settings review only. Nothing calculated, drawn or saved. Say “next mix option”, “require part one from the first plan” or “adopt this mix option”.'
        ].join('\n'));
      }
    }else if(op==='undo'){
      if(!history.length)return fail('There is no earlier mix.');
      next=history.at(-1);past=history.slice(0,-1);
    }else if(op==='reverse'){
      next={...next,reverse:!next.reverse};
    }else if(['all','unique','shared'].includes(op)){
      const ids=slots.filter(slot=>op==='all'||slots.some(other=>slot.i!==other.i&&other.signature===slot.signature)===(op==='shared')).map(x=>x.id);
      if(!ids.length)return fail('No '+op+' parts across these two saved settings and destinations.');
      next={...next,ids};
    }else if(side!=null){
      const slot=slots.find(x=>x.i===side&&x.j===n-1);
      if(!slot)return fail('Choose an original part number in '+names[side]+' from 1 to '+specs[side].items.length+'.');
      const ids=new Set(next.ids);
      if(op==='keep only')ids.clear();
      if(op==='remove'||op==='exclude')ids.delete(slot.id);else ids.add(slot.id);
      if(!ids.size)return fail('That would leave an empty mix. Say “discard mix” to close it.');
      next={...next,ids:slots.filter(x=>ids.has(x.id)).map(x=>x.id)};
    }
    if(old&&op!=='undo'&&JSON.stringify(next)!==JSON.stringify(old.current))past=[...history.slice(-9),old.current];
    const selected=slots.filter(x=>next.ids.includes(x.id)).sort((a,b)=>next.reverse?b.i-a.i:a.i-b.i);
    const groups=new Map();
    for(const slot of selected){
      if(!groups.has(slot.signature))groups.set(slot.signature,[]);
      groups.get(slot.signature).push(slot);
    }
    const parts=[...groups.values()],days=new Set(selected.map(x=>x.day).filter(Boolean));
    const targets=new Set(selected.map(x=>JSON.stringify(x.target)));
    const warnings=[];
    if(targets.size!==1)warnings.push('Different destinations. Remove parts until one market and interval remain.');
    if(days.size>1)warnings.push('Incompatible New York and UTC day boundaries. Choose one convention.');
    if(parts.length>14)warnings.push('Reduce the mix to 14 parts or fewer.');
    if(selected.some(x=>x.item.kind==='confluence'))warnings.push('An overlap depends on its original plan. Exclude it before mixing.');
    const notes=['Combined '+names.join(' and ')+'. '+(selected.length-parts.length)+' duplicate settings folded together.'];
    const describe=parts.map((group,k)=>{
      const first=group[0];
      return (k+1)+'. '+savedDescription(first.item,specs[first.i])+' • '+first.target.market.toUpperCase()+' '+flabel(first.target.frame)+' • '+group.map(x=>x.label).join(' + ');
    });
    if(op==='preview'||op==='prepare'){
      if(warnings.length)return fail(warnings.join(' '));
      const spec={...selected[0].target,items:parts.map(group=>group[0].item)};
      if(days.has('ny'))spec.dayOf='ny';
      return preview(env,{spec,notes,base:null,savedChoice:choice},null,valid);
    }
    s.savedReview={...prior,mix:{current:next,history:past,...(old?.repair&&['show','explain'].includes(op)?{repair:old.repair}:{})}};
    const removed=slots.filter(x=>!next.ids.includes(x.id)).map(x=>x.label);
    return say(true,[...notes,...describe,...(removed.length?['Excluded • '+removed.join(', ')]:[]),...warnings,
      ...(warnings.length?['Say “repair the mix” to review compatible alternatives.']:[]),
      'Use original numbers, for example “remove part one from the second plan”. Say “preview the combined plan” to calculate. Nothing drawn or saved.'].join('\n'));
  }
  function savedReply(env,s,request,ticket){
    const prior=request.prior,now=env.now();
    const stale=()=>say(false,'That saved plan review changed or expired. Ask again by name.');
    if(s.planTicket!==ticket||prior&&(now<prior.at||now-prior.at>=120000))return stale();
    const plans=store(env).plans||{},pairs=prior?[prior.names]:savedNames(plans,request);
    if(pairs.length!==1){
      const names=Object.keys(plans);
      if(!names.length)return say(false,'I found no saved chart plans.');
      if(request.mode!=='single'&&names.length<2)return say(false,'I need two stored plans to compare. I found “'+names[0]+'”.');
      return say(false,(pairs.length?'Those words could mean several plans.':'I could not identify the requested plans.')+
        ' Choose '+(request.mode==='single'?'one name':'two different names')+' from '+names.join(', ')+'.');
    }
    const names=pairs[0],specs=names.map(name=>Object.hasOwn(plans,name)&&plans[name]);
    const key=JSON.stringify(specs);
    if(prior&&key!==prior.key)return stale();
    if(specs.some(x=>!Array.isArray(x?.items)||!x.items.length))return say(false,'A saved plan has no readable parts. Nothing changed.');
    let rows,scopes;
    try{
      const st=env.chartState();
      scopes=specs.map((p,i)=>savedScope(names[i],p,st));
      rows=specs.map(p=>p.items.map(item=>({kind:item.kind,label:savedDescription(item,p)})));
    }catch{return say(false,'I could not read all saved settings safely. Nothing changed.');}
    const mode=request.mode;
    if(mode==='mix')return savedMix(env,s,request,ticket,names,specs);
    if(mode==='preview')return previewSavedChoice(env,s,request,ticket,names,specs);
    const chart=!prior||['scope','compare','first','second'].includes(mode)?savedChart(env):prior.chart;
    s.savedReview={names,at:prior?.at??now,key,chart,focus:mode==='first'?0:mode==='second'?1:null,mix:prior?.chart===chart?prior?.mix:null};
    const list=xs=>xs.map(x=>x.label).join(', ')||'none';
    const done=lines=>say(true,[...lines,'Saved settings only. Nothing loaded or changed.'].join('\n'));
    if(mode==='scope')return done(scopes);
    if(['single','first','second'].includes(mode)){
      const i=mode==='second'?1:0;
      return done([scopes[i],...rows[i].map((x,j)=>(j+1)+'. '+x.label)]);
    }
    const [a,b]=rows,[A,B]=names;
    if(mode==='sizes')return done([A+' — '+a.length+' parts. '+B+' — '+b.length+' parts.',
      a.length===b.length?'Same number of saved parts.':(a.length<b.length?A:B)+' has fewer saved parts.']);
    const shared=[],left=[],right=b.slice();
    for(const x of a){
      const i=right.findIndex(y=>x.kind===y.kind&&x.label===y.label);
      if(i<0)left.push(x);else{shared.push(x);right.splice(i,1);}
    }
    if(mode==='firstOnly'||mode==='secondOnly')return done([mode==='firstOnly'?'Unique settings in '+A+' — '+list(left):'Unique settings in '+B+' — '+list(right)]);
    const common='Same part settings — '+list(shared)+'.';
    if(mode==='shared')return done([...scopes,common]);
    // Pair changes only when the unmatched settings have a unique counterpart.
    const changed=[];
    for(const x of [...left]){
      const candidates=right.filter(y=>x.kind===y.kind);
      if(candidates.length!==1||left.filter(y=>y.kind===x.kind).length!==1)continue;
      changed.push(x.label+' → '+candidates[0].label);
      left.splice(left.indexOf(x),1);right.splice(right.indexOf(candidates[0]),1);
    }
    return done([...scopes,common,...(changed.length?['Changed settings — '+changed.join(', ')+'.']:[]),
      'Only in '+A+' — '+list(left)+'.','Only in '+B+' — '+list(right)+'.',
      'Ask “show the second plan”, “combine both plans” or “preview the first plan”.']);
  }
  // Only consume a final request for an explanation. Labels and custom
  // formulas belong to their own editors, including any literal "then".
  function explainedPlan(text){
    if(typeof text!=='string'||text.length>700)return null;
    const q=text.trim().replace(/\s+/g,' ');
    const tail=/(?:[,;.] *| )(?:and then |then |and )?(?:explain(?: (?:it|them|each step|the plan|the levels|what you found|why|how you (?:picked|chose|found) (?:them|the levels)))?|tell me (?:why|what you found)|walk me through (?:it|the plan|each step))(?: please)?[.!?]*$/i.exec(q);
    if(!tail)return null;
    const base=q.slice(0,tail.index);
    if(!/^(?:(?:please|saturn|can you|could you)[, ]+)*(?:mark|plot|draw|add|highlight|overlay)\b/i.test(base)||
      /["“”]|\b(?:note|label|text|named|called|create|make|build|custom|indicator|approve|execute|remove|delete|hide|open|save|alert|buy|sell|order|trade|never|not|don['’]?t|without|no|explain)\b/i.test(base)||FOREIGN.test(base.toLowerCase()))return null;
    const r=parse(base,{min:1});
    if(!r?.spec.items.length||r.spec.items.some(it=>!HOW[it.kind]||it.kind==='mtf'))return null;
    return {...r,explain:true};
  }
  function turn(text,env,others){
    if(typeof text!=='string'||!env?.chartState)return null;
    const raw=text.trim(),q=raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' '),s=state(env),t=env.now();
    if(!raw||raw.length>700)return null;
    if(comparisonFocus.has(s.draft)&&!independentChoice(raw,s.draft)?.prior)comparisonFocus.delete(s.draft);
    const receiptRequest=receiptQuestion(raw,s),receipt=s.receipt;
    if(receiptRequest){
      const position=receipt.position,ticket=s.planTicket;
      return {run:async()=>s.busy||s.planTicket!==ticket||receipt.position!==position?
        say(false,'The conversation moved on. Ask about the receipt again.'):readReceipt(env,s,receipt,receiptRequest)};
    }
    const priorCheckpoint=checkpointFocus(s,env);
    s.checkpoint=null;
    const priorSaved=s.savedReview,priorPair=s.pairReview,planTicket=s.planTicket={};
    const priorStep=s.stepFocus,destination=s.destination,revisionFocus=s.revisionFocus;
    const priorReady=s.readyOrder;
    s.readyOrder=null;
    const priorPriority=s.priorityDraft;
    s.priorityDraft=null;
    const retryFocus=s.retryFocus;
    s.retryFocus=null;
    const goalReview=s.goalReview;
    s.goalReview=null;
    if(/^(?:forget all learning|forget habits|pause learning|stop learning)[.!?]*$/.test(q))heldGoals.delete(s.draft);
    const continuation=completeSteps(q,s,t);
    s.pendingSteps=null;
    s.revisionFocus=null;
    s.destination=null;
    s.stepFocus=null;
    s.pairReview=null;
    s.savedReview=null;
    if(/^(?:forget all learning|forget habits)[.!?]*$/.test(q)){store(env,p=>{delete p.pairs;});return null;}
    if(/^(?:pause|stop) learning[.!?]*$/.test(q)){store(env,p=>{p.learn=false;});return null;}
    if(/^(?:resume|start) learning[.!?]*$/.test(q)){store(env,p=>{delete p.learn;});return null;}
    const paused=s.paused,index=paused?.i,undoing=paused?.undoing,order=paused?.steps;
    const attempts=paused?.stops?.get(order?.[index])||0;
    const run=f=>({run:async()=>{
      if(s.busy||s.paused!==paused||paused?.i!==index||paused?.undoing!==undoing||paused?.steps!==order||
        attempts!==(paused?.stops?.get(order?.[index])||0))return say(false,'That step is running or has changed. Check the plan.');
      s.busy=true;
      try{
        const reply=await f();
        if(s.planTicket===planTicket&&s.revisionFocus&&reply?.text)s.revisionFocus.prompt=reply.text.slice(0,5000);
        return reply;
      }catch(e){return say(false,'That did not work: '+plainError(e)+' Nothing more was changed.');}
      finally{s.busy=false;}
    }});
    if(s.busy)return {run:async()=>say(false,'Wait for the current chart step to finish.')};
    const goalPause=handleGoalPause(q,env,s,goalReview,planTicket);
    if(goalPause)return run(goalPause);
    const goalMode=s.near&&s.draft?.work&&!s.draft.mine&&!s.draft.alert&&!s.draft.edit&&goalQuestion(q,!!goalReview);
    if(goalMode)return run(reviewGoals(env,s,goalMode,goalQuestion(q,false)?null:goalReview,planTicket));
    const explained=explainedPlan(raw);
    if(explained)return run(()=>{
      if(s.planTicket!==planTicket||s.paused||s.draft||s.asking||s.review||s.pick)
        return say(false,'Review or cancel the pending chart request before starting another plan.');
      if(explained.notes.some(n=>n.startsWith('Words I did not use')))
        return say(false,explained.notes.join(' ')+' Please rephrase the chart steps. Nothing drawn.');
      return begin(env,explained);
    });
    const pauseReview=reviewPause(q,env,s,revisionFocus);
    if(pauseReview)return run(pauseReview);
    const direct=s.near&&s.draft?.work&&!s.draft.mine&&!s.draft.alert&&!s.draft.edit&&directCheck(q);
    if(direct){
      const d=s.draft,work=d.work,chart=reviewPosition(env,d);
      const valid=()=>s.planTicket===planTicket&&s.draft===d&&d.work===work&&s.near&&!s.paused&&!s.asking&&
        env.now()>=d.at&&env.now()-d.at<HOUR*1.5&&!!chart&&reviewPosition(env,d)===chart;
      return run(()=>{
        if(!valid())return say(false,'The chart or preview changed. Ask for a fresh chart preview.');
        const focus={draft:d,work,chart,at:t,direct:true};
        return compareReview(env,s,d,focus,direct,valid,(reply,patch)=>{
          if(valid())s.revisionFocus={...focus,...patch};
          return reply;
        });
      });
    }
    const reviewReply=reviewFollowup(q,env,s,revisionFocus);
    if(reviewReply)return run(reviewReply);
    if(destination){
      const reply=destinationReply(q,destination);
      if(reply)return run(()=>reply.cancel?say(true,'Dropped the chart choice. Nothing drawn.'):savedDestination(env,s,planTicket,destination,reply.index,reply.inspect));
    }
    const pausedInquiry=s.paused&&(recoveryQuestion(q,priorCheckpoint)||/^(?:show|list|read) (?:me )?(?:the )?plan progress[?.!]*$/.test(q));
    const previewInquiry=s.draft?.work&&independentChoice(raw,s.draft)?.scope==='map';
    const saved=pausedInquiry||previewInquiry?null:savedQuestion(q,priorSaved);
    if(saved){
      if(s.paused||s.draft||s.asking)return run(()=>say(false,'Finish or cancel the pending plan before reviewing saved settings.'));
      s.review=null;s.pick=null;
      return run(()=>savedReply(env,s,saved,planTicket));
    }
    if(removalRequest.test(q)){
      const r=s.review;
      if(s.draft||s.asking||s.paused)return run(()=>say(false,'Finish or cancel the pending plan before a new removal preview.'));
      return run(()=>failedDrawings(env,s,r));
    }
    s.review=null;
    if(s.draft?.edit?.cleanup){
      const d=s.draft,r=d.edit.cleanup;
      const change=removalEdit(q);
      if(change)return run(()=>reviseRemoval(env,s,d,change));
      if(/^(?:remove|delete|take off|clear|drop) (?:the )?(?:drawings? |numbers? |#|\d)/.test(q))
        return run(()=>{
          if(s.draft===d)s.draft=null;
          return say(false,'I cancelled the group removal to avoid mixing requests. Check the drawings again, or request a single drawing by number.');
        });
      if(NO.test(q)||REFUSE.test(q))return run(()=>{
        if(s.draft===d)s.draft=null;
        return say(true,'Cancelled the removal. Nothing changed.');
      });
      if(/^(?:repeat|show|read) (?:the )?(?:removal )?preview[.!?]*$/.test(q))return run(()=>
        s.draft===d&&recentReview(env,r)?say(true,'Pending removal on '+where(r.c.want)+'.\n'+d.edit.what+'\nSay “approve” or “cancel”.'):staleReview());
      if(/^approve(?: (?:the )?removal)?[.!]*$/.test(q))return run(async()=>{
        try{return await failedDrawings(env,s,r,d);}
        finally{if(s.draft===d)s.draft=null;}
      });
      if(YES.test(q)||YES.test(q.replace(/\?/g,'')))return run(()=>say(false,'Say “approve” to confirm this removal, or “cancel”.'));
      s.draft=null;
    }
    const pairRequest=/^(?:(?:can|could) you |please )?(what are|which are|show me|explain|why did you choose|preview|plot|draw|add) my (?:usual|regular|normal) (?:(?:moving )?averages|average pair|(ema|sma|wma|hma)s?)(?: (?:here|on this chart))?[.!?]*$/.exec(q);
    const pairEvidence=/^(?:show (?:me )?(?:my |the )?(?:crossover history|average pair history|chart habit evidence)|which (?:days|dates) did you count for my (?:usual )?averages)[.!?]*$/.test(q);
    const follow=priorPair&&pairFollowup(q);
    if(pairRequest||pairEvidence||follow){
      const make=follow?.mode==='preview'||pairRequest&&/^(preview|plot|draw|add)$/.test(pairRequest[1])&&!q.includes('?');
      const type=follow?priorPair.type:pairRequest?.[2];
      const generation=s.pairGeneration;
      const original=env.chartState?.(),panel=original?.activeChart,market=original?.market,frame=original?.frame;
      const valid=()=>{
        if(s.pairGeneration!==generation||s.planTicket!==planTicket)return false;
        if(follow&&(env.now()<priorPair.at||env.now()-priorPair.at>=300000||panel!==priorPair.panel||market!==priorPair.market||frame!==priorPair.frame))return false;
        const st=env.chartState?.();
        return st&&st.ready!==false&&st.activeChart===panel&&st.market===market&&st.frame===frame;
      };
      return run(async()=>{
        if(!valid())return say(false,'The chart changed or the question expired. Ask about the averages on the intended panel.');
        const history=pairHistory(env,{},type);
        if(!history.top?.length)return say(!make,explainPair(history));
        const stamp=pairStamp(history);
        if(follow&&stamp!==priorPair.stamp)return say(false,'The recorded choices changed. Ask for your crossover history again.');
        if(!make||!follow&&(history.top.length!==1||history.top[0].days<2)){
          if(!s.draft&&!s.asking&&!s.paused)s.pairReview=follow?priorPair:{at:env.now(),type,panel,market,frame,stamp};
          return follow?describePairs(history,follow,env.now()):say(!make,explainPair(history));
        }
        if(s.draft||s.asking||s.paused)return say(false,'Finish or cancel the current plan before previewing your averages.');
        const h=follow?history.ranked[follow.a-1]:history.top[0];
        if(!h){
          s.pairReview=priorPair;
          return say(false,'Choose a pair from 1 to '+Math.min(5,history.ranked.length)+'.');
        }
        const items=[h.a,h.b].map(n=>({kind:'ma',type:h.type,n}));
        const unchanged=()=>{
          if(!valid())return false;
          return pairStamp(pairHistory(env,{},type))===stamp;
        };
        return preview(env,{spec:{items},notes:[(follow?'You selected ':'')+pairName(h)+' from '+h.days+' approval day'+(h.days===1?'':'s')+' on '+history.scope+'.'],base:null},null,unchanged);
      });
    }
    const live=s.near&&t-s.at<HOUR*1.5,ask=q.includes('?');
    if(s.draft?.alert){
      const reply=alertReply(q,env,s,s.draft,planTicket);
      if(reply)return run(reply);
    }
    // the structure markup is one switch for every chart (assets/pet-tasks.js), not a change to the plan
    if(/^(?:show|hide|mark|turn on|turn off|remove) (?:the )?(?:market )?(?:structure|markup) (?:on|for) (?:each|every|all|both)\b[^,;]*$/.test(q.replace(/[.?!]+$/,'')))return null;
    let m;
    // an interrupted plan
    if(paused){
      const correction=pendingCorrection(raw,paused.correction);
      if(correction)return run(()=>correctPending(env,s,paused,correction,planTicket));
      const recovery=recoveryQuestion(q,priorCheckpoint);
      if(recovery)return run(()=>recoveryChecklist(env,paused,s,s.planTicket===planTicket&&s.near&&live,recovery));
      const question=pauseQuestion(q,paused,s);
      if(question)return run(()=>say(true,question));
      if(/^(?:please )?(?:(?:can|could|should) (?:you|we|i) (?:safely )?(?:continue|resume|retry)(?: (?:the |this )?(?:plan|next step))?(?: safely| now| yet)?|(?:are (?:we|you)|is (?:the plan|the next step)) ready to (?:resume|continue)|(?:check|show) (?:the )?(?:resume readiness|resume checklist|readiness to resume)|what(?:'s| is) blocking (?:the |this )?(?:plan|next step|resume)|how (?:long|much time) (?:do (?:we|i) have to resume|until (?:the|this) plan expires))[?.!]*$/.test(q))
        return run(()=>pausedStatus(env,paused,s.planTicket===planTicket&&s.near&&live,true));
      const instruction=pauseInstruction(q);
      if(/^(?:undo|undo (?:it|that|the plan|only your last change)|take (?:it|that) back)[.!]*$/.test(q))return run(()=>undo(env,false));
      if(/^(?:what(?:'s| is) (?:left|waiting|missing)|what happened|where were we|status|why did you stop|why did (?:it|that|the plan) fail|how (?:do|can) (?:i|we) fix (?:it|that)|which step failed|what went wrong)[?.!]*$/.test(q))
        return run(()=>pausedStatus(env,paused,live));
      const single=/^(?:please )?(?:next step|(?:retry|run|do|continue with) (?:just |only )?(?:the next|the failed|this|that|one) (?:step|action)(?: only)?|(?:continue|resume) (?:one step at a time|step by step))[.!]*$/.test(q);
      const all=/^(?:please )?(?:continue all|(?:finish|run|resume|continue with) (?:the rest|all remaining (?:steps|actions)))[.!]*$/.test(q);
      const resume=single||all||/^(?:please )?(?:continue|carry on|go on|retry|try (?:it |that )?again|resume|keep going)(?: (?:from there|please|the plan|from where you stopped))*[.!]*$/.test(q);
      const skip=/^(?:please )?skip(?: (?:it|that|this|that step|this step|the step|that one))?(?: and (?:continue|pause))?[.!]*$/.test(q);
      if(paused.correction&&(resume||skip||instruction||YES.test(q)))
        return run(()=>say(false,'A correction is awaiting review. Say “approve pending correction” or “discard pending correction”. Nothing ran.'));
      if(paused.undoing){
        const edit=drawnAsk(raw,paused.want.market),tool=toolAsk(q);
        const control=live&&(YES.test(q)||NO.test(q))||
          /^(?:approve(?: (?:the )?alert)?|apply|confirm|cancel|undo)(?: (?:the )?(?:plan|preview|drawing|changes?))?[.!]*$/.test(q)||
          /^(?:use|run|load|apply) .+ plan(?: on .+)?[.!]*$/.test(q);
        if(resume||skip||instruction||control||
           tool&&!tool.list||priceAsk(q)||SINGLE.test(raw)||parse(raw)||['edit','remove'].includes(edit?.verb))
          return run(()=>say(false,'Undo is incomplete. Say “undo” again.'));
        return null;
      }
      const canResume=()=>s.planTicket===planTicket&&live&&s.near&&env.now()>=s.at&&env.now()-s.at<HOUR*1.5;
      const stalePlan=()=>resumeTarget(env,paused);
      if(instruction)return run(async()=>{
        if(!canResume())return say(false,'This plan or chart changed. Check the plan before continuing.');
        if(instruction.exact)return resumeExact(env,s,paused,instruction.exact,canResume);
        const targetIssue=stalePlan();
        if(targetIssue)return say(false,targetIssue);
        if(paused.pending)return say(false,'Cleanup is incomplete. Say “next step” to retry cleanup and that action, or “undo”.');
        if(instruction.priority)return priorityOrder(env,s,paused,instruction.priority,priorPriority);
        if(instruction.queue)return reviewQueue(env,s,paused,instruction.queue,priorReady);
        if(instruction.op)return reorderPending(paused,instruction);
        const end=instruction.end??paused.i+instruction.count;
        if(end<=paused.i||end>paused.steps.length||instruction.target>paused.steps.length)return say(false,'Choose an ending action from '+(paused.i+1)+' to '+paused.steps.length+'. Nothing ran.');
        if(instruction.read){
          const actions=paused.steps.slice(paused.i,end).map((x,i)=>(paused.i+i+1)+'. '+x.name);
          return say(true,['Preview only. Nothing ran.',...actions,end===paused.steps.length?'That would finish the plan.':'Then pause before '+(end+1)+'. '+paused.steps[end].name+'.'].join('\n'));
        }
        const blocked=missingControls(env,paused,end);
        if(blocked)return say(false,blocked+' Nothing ran.');
        // An interrupted range never grants permission to run the rest later.
        paused.single=true;
        return await go(env,paused,end)||finish(env,paused);
      });
      if(resume)return run(async()=>{
        if(!canResume())return say(false,'The plan paused earlier. Say “undo” or “cancel” first.');
        const blocked=stalePlan()||missingControls(env,paused,single||!all&&paused.single?paused.i+1:paused.steps.length);
        if(blocked)return say(false,blocked);
        if(single||all)paused.single=single;
        return await go(env,paused)||finish(env,paused);
      });
      if(skip)return run(async()=>{const j=s.paused,x=j.steps[j.i];
        if(!canResume()||j.pending||x.do!=='draw'||onChart(env,j.want,j.panel)||stalePlan())return say(false,'That step cannot be skipped safely. Say “continue” or “undo”.');
        const matches=j.work.parts.flatMap((p,k)=>!p.blocked&&title(p.it)===x.x.title?[k]:[]);
        if(matches.length!==1)return say(false,'I can’t isolate that drawing safely. Say “continue” or “undo”.');
        (j.skipped??=[]).push(j.i);
        j.i++;j.said.push('skipped '+x.name);j.failure=null;
        j.spec={...j.spec,items:j.spec.items.filter((_,k)=>k!==matches[0])};
        j.work={...j.work,parts:j.work.parts.filter((_,k)=>k!==matches[0])};
        if(/and pause/.test(q))j.single=true;
        if(j.single&&j.i<j.steps.length)return pauseAfter(env,j);
        return await go(env,j)||finish(env,j);
      });
      if(NO.test(q))return run(async()=>{const j=s.paused;
        if(j.pending)return say(false,'Cleanup is incomplete. Say “undo” or “continue”.');
        s.paused=null;
        if(j.steps.slice(0,j.i).some(x=>x.do==='drop')||j.have.some(x=>!j.linked||!current(s)?.have.includes(x))){
          const spec={...j.spec,items:j.spec.items.filter(i=>j.have.some(x=>x.title===title(i)))};
          s.done.push({want:j.want,spec,have:j.have,at:t,linked:j.linked,from:j.from});keep(env);
        }
        s.draft=null;s.past=[];
        return say(true,'The rest is cancelled. Recorded items left on the chart — '+(j.have.map(x=>x.title).join(', ')||'none from this plan')+'.');});
      if(YES.test(q)||VERB.test(q)||/^(?:use|run|load|apply|undo)\b/.test(q)||parse(raw))return run(()=>say(false,'A plan is paused. Say “continue”, “cancel” or “undo” first.'));
      return null;
    }
    if(s.pick&&t-s.pick.at<HOUR){const p=s.pick;s.pick=null;
      const n=/^(?:number |no |# ?)?(\d{1,2})[.!]*$/.exec(q),all=/^(?:all(?: of them)?|both)[.!]*$/.test(q),f=!n&&!all&&/^(?:the )?(?:\w+ )?one[.!]*$/.test(q)&&picker(q);
      if(f&&(f.negated||f.unknown.length))return run(()=>say(true,'Nothing was changed.'));
      if(NO.test(q)||REFUSE.test(q))return run(()=>say(true,'Nothing was changed.'));
      // the list shows each drawing's own number; a small number that is none of those counts along the choices
      const k=n&&(p.ids.includes(+n[1])?+n[1]:p.ids[+n[1]-1]);
      if(n&&!k){s.pick=p;return run(()=>say(false,'Say one of these numbers: '+p.ids.join(', ')+'.'));}
      if(n||all||f){const narrowed=n?{n:k}:all?{...p.ask.pick,all:true}:{...p.ask.pick,...f,group:p.ask.pick.group,side:p.ask.pick.side};return run(onDrawn(env,s,{...p.ask,pick:narrowed},p.c,raw));}}
    // saved plans
    if((m=/^save (?:this|the|my|that) (?:chart )?plan as ([a-z0-9][a-z0-9 _-]{0,29})[.!]*$/.exec(q))){const spec=s.draft?.spec||current(s)?.spec;return run(()=>{if(!spec)return say(false,'There is no plan to save yet.');let full=false,had=false;const name=m[1].trim();const p=store(env,p=>{p.plans=p.plans&&typeof p.plans==='object'&&!Array.isArray(p.plans)?p.plans:{};had=Object.hasOwn(p.plans,name);if(!had&&Object.keys(p.plans).length>=20){full=true;return;}p.plans[name]={...clone(spec),panel:null};});if(full)return say(false,'You have 20 saved plans, the most I keep. Delete one first.');if(!p.plans||!Object.hasOwn(store(env).plans||{},name))return say(false,'This device did not keep the plan.');return say(true,(had?'Replaced':'Saved')+' your plan “'+name+'”: '+spec.items.map(title).join(', ')+'. Say “use my '+name+' plan”, or add a market: “use my '+name+' plan on gold 15m”. Every use is worked out anew.');});}
    if(/^(?:show |list |what are )?(?:my |the )?(?:saved )?(?:chart )?plans[.!?]*$/.test(q)){const P=store(env).plans||{};if(!Object.keys(P).length)return null;return run(()=>say(true,'Your plans:\n'+Object.entries(P).map(([n,x])=>'• '+n+': '+x.items.map(title).join(', ')).join('\n')));}
    if((m=/^(?:delete|forget|remove) (?:my |the )?(?:plan (.+?)|(.+?) plan)[.!]*$/.exec(q))){const n=(m[1]||m[2]).trim();if(Object.hasOwn(store(env).plans||{},n))return run(()=>{store(env,p=>{delete p.plans[n];});return say(true,'Deleted your plan “'+n+'”. Drawings on the chart stay.');});}
    if((m=/^(?:use|run|load|open|apply|draw|do|prepare) (?:my |the )?(.+?) plan(?: (?:on|for) (.+?))?[.!]*$/.exec(q))){const P=store(env).plans||{},n=m[1].trim();if(Object.hasOwn(P,n)&&Array.isArray(P[n].items)){const spec=clone(P[n]);
        const options=planDestinations(m[2]);
        if(!options)return run(()=>say(false,'Name one chart, or separate complete choices with “or”, for example “gold 1h or silver 4h”. Nothing drawn.'));
        const choice={name:n,key:JSON.stringify(spec),chart:savedChart(env),options,at:t};
        return run(()=>savedDestination(env,s,planTicket,choice,options.length===1?0:-1));}}
    if(s.asking&&live){
      const pending=s.asking;
      if(NO.test(q)&&!WITHOUT.test(q))return run(()=>{
        if(s.asking!==pending||s.planTicket!==planTicket)return say(false,'That question changed. Nothing was cancelled.');
        s.asking=null;return say(true,'Dropped it. Nothing was drawn.');
      });
      const a=answer(env,s,q);
      if(a?.text)return run(()=>say(false,a.text));
      if(a)return run(()=>{
        if(s.asking!==pending||s.planTicket!==planTicket||!s.near||env.now()<pending.at||env.now()-pending.at>=HOUR*1.5)
          return say(false,'That chart question changed or expired. Ask for a fresh preview.');
        if(a.tie&&(env.chartState()?.activeChart!==a.tie.panel||pairStamp(pairHistory(env,pending.spec,a.tie.type))!==a.tie.stamp))
          return say(false,'The chart or approval history changed. Name the two averages directly or cancel and ask again.');
        a.edit?.();
        if(a.note)(pending.notes??=[]).push(a.note);
        pending.asks.shift();
        if(!pending.spec.items.length&&!pending.asks.length){s.asking=null;return say(false,'Then there is nothing left to draw.');}
        return begin(env,{spec:pending.spec,asks:pending.asks,notes:pending.notes,explain:pending.explain});
      });
      if(YES.test(q))return run(()=>say(false,'Nothing to approve yet. '+s.asking.asks[0].text));
    }
    // other talk since the preview: the plan still waits. Its own word draws it; a bare “yes” is asked about first
    if(s.draft&&!live&&t-s.at<HOUR*1.5&&!others?.asked?.()){
      if(/^(?:approve|apply)(?: (?:the )?plan)?[.! ]*$/.test(q)){s.near=true;return turn(text,env,others);}
      if(/^(?:yes|ok(?:ay)?|do it|go ahead|yes do it)[.! ]*$/.test(q))return run(()=>{s.near=true;return say(false,'The plan from before is still waiting, and nothing from it is drawn. Say “approve” to go ahead, or “cancel”.');});
      if(/^(?:cancel|(?:cancel|drop|discard) (?:the )?(?:plan|preview))[.! ]*$/.test(q))return run(()=>{s.draft=null;s.past=[];return say(true,'Dropped the plan. The chart is as it was.');});
    }
    if(s.draft?.mine&&live){
      const d=s.draft,r=d.mine.request;
      const reply=priceChoiceReply(raw,d.mine.choice);
      if(reply)return run(()=>{
        const chart=previewChart(env);
        if(s.draft!==d||s.planTicket!==planTicket||!s.near||env.now()<d.at||env.now()-d.at>=HOUR*1.5||chart?.key!==d.chart)return changedChart();
        const choice=d.mine.choice;
        if(reply.show)return say(true,priceChoiceText(choice,chart)+' Approval is paused.');
        if(reply.keep){
          if(/[?？]\s*$/.test(raw))return say(true,'That would keep '+d.mine.what+'. Approval is still paused.');
          s.draft={...d,mine:{...d.mine,choice:null}};
          return say(true,'Kept '+d.mine.what+'. Say “approve” or “cancel”.');
        }
        const option=choice.choices[reply.index];
        if(!option?.valid)return say(false,priceChoiceText(choice,chart)+' Approval is paused.');
        const next=option.request,check=priceShapes(next,chart.bars,formatter(chart.cx,chart.bars),chart.st.market);
        if(check.error)return say(false,check.error+' Approval is paused.');
        if(reply.trial)return say(true,priceImpact(r,next)+check.warning+' Preview unchanged. Approval is paused.');
        if(next.a===r.a&&next.b===r.b){
          s.draft={...d,mine:{...d.mine,choice:null}};
          return say(true,'Already at those prices. Kept '+d.mine.what+'. Say “approve” or “cancel”.');
        }
        return priceDraft(env,s,next,[...d.mine.history,r].slice(-10),d.mine.original)();
      });
      const review=priceReview(raw,r);
      if(review)return run(()=>{
        if(s.draft!==d||s.planTicket!==planTicket||!s.near||env.now()<d.at||env.now()-d.at>=HOUR*1.5)
          return say(false,'That preview changed or expired. Ask for the latest drawing.');
        const chart=previewChart(env);
        if(chart?.key!==d.chart)return changedChart();
        const previous=review.first?d.mine.original:d.mine.history.at(-1);
        if(!previous&&!review.edit)return say(false,'There is no earlier edit to compare. Preview unchanged.');
        if(review.edit?.error)return say(false,review.edit.error);
        if(review.edit?.choices)return say(true,priceChoiceText(review.edit,chart,true)+' Preview unchanged. No selection started.');
        const trial=review.edit||review.undo&&previous;
        const check=trial&&priceShapes(trial,chart.bars,formatter(chart.cx,chart.bars),chart.st.market);
        if(check?.error)return say(false,check.error+' Preview unchanged.');
        return say(true,(review.undo?'Undo would restore • ':trial?'What if • ':review.first?'Since the first preview • ':'Last edit • ')+
          (trial?priceImpact(r,trial):priceImpact(previous,r))+(check?.warning||'')+' Preview unchanged. Nothing drawn.');
      });
      if(/^(?:where did (?:those|these|the) prices come from|why those prices|what (?:data|prices) did you use|explain (?:the |this )?preview)[?.!]*$/.test(q))
        return run(()=>s.draft!==d||previewChart(env)?.key!==d.chart?changedChart():
          say(true,'I used your prices for '+d.mine.what+' on '+where(d.mine.want)+'. The closed candles provide chart context and a price range check. Nothing is drawn yet.'));
      if(/^(?:undo(?: (?:that|the last|last|my last)(?: edit| change)?)?|go back|previous version|take that back)[.!]*$/.test(q))return run(()=>{
        if(s.draft!==d)return changedChart();
        const history=d.mine.history;
        if(!history.length)return say(false,'This is the first preview. Say “cancel” to drop it.');
        if(!confirmChart(env,s,d))return changedChart();
        return priceDraft(env,s,history.at(-1),history.slice(0,-1),d.mine.original)();
      });
      const edit=r&&revisePrice(q,raw,r);
      if(edit)return run(()=>{
        if(s.draft!==d||s.planTicket!==planTicket||!s.near||env.now()<d.at||env.now()-d.at>=HOUR*1.5)return changedChart();
        if(edit.choices){
          const chart=previewChart(env);
          if(chart?.key!==d.chart){s.draft=null;return changedChart();}
          s.draft={...d,mine:{...d.mine,choice:edit}};
          return say(false,priceChoiceText(edit,chart)+' Approval is paused. Say “keep current prices” to discard this edit.');
        }
        if(!edit.error&&edit.a===r.a&&edit.b===r.b&&edit.text===r.text){
          if(previewChart(env)?.key!==d.chart)return changedChart();
          s.draft={...d,mine:{...d.mine,choice:null}};
          return say(true,'Already at those settings. Kept '+d.mine.what+'. Say “approve” or “cancel”.');
        }
        if(s.draft!==d||!confirmChart(env,s,d))return changedChart();
        if(edit.error)return say(false,edit.error);
        return priceDraft(env,s,edit,[...d.mine.history,r].slice(-10),d.mine.original)();
      });
    }
    if(s.draft&&live){
      const draft=s.draft;
      if(draft.work&&!draft.mine&&!draft.edit&&!draft.alert){
        if(unresolvedSteps.has(draft)&&/^keep (?:the )?current steps[.!]*$/.test(q))return run(()=>{
          if(s.planTicket!==planTicket||s.draft!==draft)return say(false,'Review the latest preview first.');
          unresolvedSteps.delete(draft);
          scopeHolds.delete(draft);
          return say(true,describe(draft.work,draft));
        });
        if(/^(?:show|read|list)(?: me)? (?:the )?(?:execution order|action list|planned actions)[?.!]*$/.test(q))
          return run(()=>s.draft===draft&&s.planTicket===planTicket?say(true,'Planned execution on '+where(draft.work.want)+'.\n'+actionList(executionPlan(s,draft,draft.work))+
            '\nNothing changed. Say “approve step by step” to pause after each action.'):say(false,'Review the latest preview first.'));
        if(/^(?:approve|apply)(?: the (?:preview|plan))? (?:step by step|one (?:step|action) at a time|(?:only )?the first (?:step|action)(?: only)?)[.!]*$/.test(q))
          return run(()=>approve(env,draft,planTicket,true));
        const history=planHistory(q,env,s,draft,retryFocus);
        if(history)return run(history);
        const correction=q.replace(/(?:, *| )(?:(?:and then|then|and) )?explain (?:the changes|each step|why|the new plan)[.!]*$/,'');
        const revised=correction!==q&&numberedChange(correction,draft);
        const trial=trialRequest(q,draft),trialSnapshot=trial&&calculationTrials.get(draft),calc=trial?null:calculationRequest(q);
        const change=trial?trialChange(trial,draft,t):calc?calculationChange(calc,draft):continuation||revised||drawingProof(q,draft)||stepReply(q,draft,priorStep,t)||numberedChange(q,draft)||fibLevels(q,draft);
        if(change){
          const snapshot=draft.work;
          const valid=()=>{
            if(trial&&calculationTrials.get(draft)!==trialSnapshot)return false;
            if(trial&&!change.error&&(env.now()<trialSnapshot.at||env.now()-trialSnapshot.at>=120000))return false;
            if(s.planTicket!==planTicket||s.draft!==draft||draft.work!==snapshot||!s.near||env.now()<draft.at||env.now()-draft.at>=HOUR*1.5)return false;
            if(change.referenceAt!=null&&(env.now()<change.referenceAt||env.now()-change.referenceAt>=120000))return false;
            const st=env.chartState();
            if(!st||st.ready===false||st.activeChart!==snapshot.fromPanel)return false;
            const cx=env.drawingChart(snapshot.switchPanel?{...st,activeChart:snapshot.panel}:st);
            return cx&&cx.market()===snapshot.now0.market&&cx.interval()===snapshot.now0.frame&&!!cx.replay?.()===snapshot.replay;
          };
          return run(async()=>{
            if(!valid())return say(false,'The preview changed. Check the latest step numbers.');
            const remember=w=>{
              const i=change.focus;
              if(!Number.isInteger(i)||!w.parts[i]||w.parts[i].blocked)return;
              const n=Number(!!w.switchPanel)+Number(!w.same)+w.parts.slice(0,i+1).filter(p=>!p.blocked).length;
              s.stepFocus={n,work:w,at:env.now()};
            };
            if(change.info)remember(snapshot);
            if(Object.hasOwn(change,'updateTrials')){
              if(change.updateTrials)calculationTrials.set(draft,change.updateTrials);
              else calculationTrials.delete(draft);
            }
            if(calc?.question&&change.description&&Number.isFinite(t))
              return say(true,rememberCalculationTrial(draft,calc,change,t));
            if(change.pending){
              holdCorrection(draft);
              const prompt=change.error+' Or say “keep current steps”.';
              s.pendingSteps={...change.pending,draft,work:snapshot,at:change.referenceAt??env.now(),prompt,question:change.pending.question||change.error,explain:!!(revised||change.explain)};
              return say(false,prompt);
            }
            if(change.error&&(change.hold||/\b(?:change|replace|set|make)\b.*\bsteps\b/.test(q))&&!q.includes('?')){
              holdCorrection(draft);
              return say(false,change.error+' '+correctionHold);
            }
            if(change.error||change.info)return say(!!change.info,change.error||change.info);
            const next={...change,notes:draft.notes,after:draft,base:draft.base};
            if(revised)next.explain=true;
            delete next.focus;
            delete next.referenceAt;
            const result=await preview(env,next,valid);
            if(s.draft===next&&s.planTicket===planTicket)remember(next.work);
            return result;
          });
        }
      }
      if(ask&&YES.test(q.replace(/\?/g,'').trim()))return run(()=>say(false,'Not drawn yet. Say “approve” without a question to draw it.'));
      if(YES.test(q)){const d=s.draft;if(d.edit)return run(()=>applyEdit(env,d));if(d.mine)return run(()=>drawMine(env,d));if(d.alert)return run(()=>say(false,'Say “approve alert” to switch it on.'));return run(()=>approve(env,d,planTicket));}
      if(NO.test(q)||REFUSE.test(q))return run(()=>{s.draft=null;s.past=[];return say(true,'Dropped the plan. The chart is as it was.');});
      if(/^(?:undo|go back|previous version|take that back)[.!]*$/.test(q))return run(()=>say(false,'There is no earlier version for this preview. Say “cancel” to drop it.'));
    }
    if(/^(?:undo|take (?:it|that) back|undo (?:it|that)|undo (?:only )?(?:your |my |the |that )?(?:last|latest) (?:change|edit|drawing|step|one|plan)(?: only)?|undo (?:the )?(?:plan|saturn drawing))[.!]*$/.test(q)&&(live||/plan|last|latest|saturn/.test(q)&&(recall(env),current(s)))&&(s.paused||(recall(env),current(s))))return run(()=>undo(env,false));
    if(/^(?:remove|clear|delete|take off|undo) (?:all|everything)(?: (?:of )?(?:what )?(?:you|your|saturn'?s?)(?: (?:drew|drawings?|added|did|put on|plan))?)(?: from the plan)?[.!]*$/.test(q)&&(recall(env),current(s)))return run(()=>undo(env,true));
    if(live&&!s.draft&&!s.asking&&/^(?:approve|apply)(?: (?:it|that|this|the plan|plan|drawing))?[.! ]*$/.test(q))return run(()=>say(false,'Nothing is waiting for approval.'));
    // one of Saturn's own drawings, by name
    if((!s.draft||s.draft.edit||s.draft.mine)&&!s.asking&&!s.paused){
      // Only a market-qualified reference or an actual drawing needs the
      // adapter. Never carry this dispatch-time observation into execution.
      let observed;
      const chart=()=>observed??=env.chartState?.();
      const a=drawnAsk(raw,()=>chart()?.market);
      if(a&&(recall(env),current(s))){const c=current(s),st=chart(),P=pieces(c);
        // to take off or change, anything that points at a drawing is answered here, also when nothing fits: the plan reader must not guess
        const acting=a.verb==='remove'||a.verb==='edit',named=acting||(a.pick?choose(P,a.pick,P.at(-1)?.price).length>0:P.length>0);
        // without a recent talk about it, only words that say these are drawings are taken; another market is left to other readers
        if(P.length&&(live||st?.market===c.want.market&&/\b(?:drawings?|drew|drawn|zones?|levels?|lines?|fib)\b/.test(q))&&(named||live&&a.pick?.group))return run(onDrawn(env,s,a,c,raw));}}
    const tool=toolAsk(q);
    if(tool&&env.deskCan?.('tool')){
      if(tool.list)return run(()=>say(true,'Say “select the … tool” with one of: '+TOOLS.map(x=>x[2]).join(', ')+'.'));
      if('hide' in tool)return run(async()=>{await env.desk({do:'hide',on:tool.hide});return say(true,tool.hide?'All drawings are hidden. Say “show drawings” to see them again.':'The drawings are shown.');});
      return run(async()=>{await env.desk({do:'tool',id:tool.tool});return say(true,'The '+tool.name+' tool is on. Tap the chart to place it; Esc or “select the cursor” leaves it. I have drawn nothing.');});}
    if(/^(?:select|use|switch to) (?:the )?cursor[.!]*$/.test(q)&&env.deskCan?.('tool'))return run(async()=>{await env.desk({do:'tool',id:''});return say(true,'Back to the cursor.');});
    const customFib=!s.draft&&!s.asking&&fibLevels(q,null);
    if(customFib)return run(()=>customFib.error?say(false,customFib.error):s.draft||s.asking?say(false,'The plan changed. Review it first.'):begin(env,{spec:customFib.spec,notes:[],asks:[]}));
    const at=priceAsk(q);
    if(at){s.draft=null;s.past=[];s.asking=null;return run(priceDraft(env,s,at));}
    // “all but the fib”, “not the zone”, “keep the trend line”: a removal said by what stays is never guessed
    if(live&&!ask&&(s.draft||current(s))&&/^(?:(?:please|no|and|now|ok|okay)[, ]+)*(?:(?:remove|delete|drop|erase|clear|take|get rid|hide|lose)\b.*\b(?:but|except|excluding|not|other than|apart from|besides|keep)\b|(?:keep|leave|not)\b.*\b(?:zones?|lines?|levels?|fib\w*|box|support|resistance|trend)\b)/.test(q)&&!/\b(?:leave|keep) (?:the |my )?(?:time ?frame|chart|market)\b/.test(q))
      return run(()=>say(false,'Say only what to take off, for example “remove the fib”. Nothing was changed.'));
    const active=live&&(s.draft&&!s.draft.alert&&!s.draft.edit&&!s.draft.mine?s.draft:current(s)&&{spec:current(s).spec,work:null,applied:current(s)});
    if(active){
      if((m=/^(?:why|explain|how did you (?:pick|choose|find|get)|where (?:did you get|does|is)|tell me about|what about) (?:did you (?:pick|choose|use) )?(?:that |this |the |those )?(.+?)(?: come from)?[?.!]*$/.exec(q))&&s.draft?.work){const T=lex(normal(m[1])),P=s.draft.work.parts.filter(p=>T.some(x=>x.t===p.it.kind&&(!x.side||x.side==='any'||x.side==='both'||p.it.side==='both'||x.side===p.it.side)||x.t==='cross'&&p.it.kind==='signal'||x.t==='period'&&['day','week'].includes(p.it.kind)||x.t==='session'&&p.it.kind==='session'));if(P.length)return run(()=>say(true,P.map(p=>p.blocked?title(p.it)+': '+p.blocked+'.':p.lines.join(' ')+' '+HOW[p.it.kind]).join('\n')));}
      if((m=/^(?:(?:please |then |and )?(?:alert|notify|tell|ping|warn) me (?:at|when|if|on|near)|set an? alert (?:at|on|for|near))(?: (?:price|it))?(?: (?:reaches|hits|touches|gets to|comes to|is at|enters|goes into|taps))? (?:the |that |this )?(.+?)[.!]*$/.exec(q))){const r=alertFor(active,m[1]);if(r)return run(()=>r.text?say(false,r.text):alertDraft(env,s,r));}
      if(/^(?:how do|do) (?:the |my |all )?(?:other |higher |bigger )?time ?frames (?:line up|agree|look|compare)[?.!]*$|^does (?:it|this|that|the plan) line up(?: (?:with|across|on) .*)?[?.!]*$|^what do (?:the )?(?:higher|other|bigger) time ?frames say[?.!]*$/.test(q))return run(()=>ladder(env,active));
      const x=!ask&&revise(raw,active.spec);
      if(x){
        const previous=s.draft;
        return run(()=>{
          if(s.planTicket!==planTicket||s.draft!==previous||!s.near||env.now()<s.at||env.now()-s.at>=HOUR*1.5||
             active.applied&&current(s)!==active.applied)return say(false,'That plan changed or expired. Review it before editing.');
          if(x.ask)return say(false,x.ask+' The plan is unchanged.');
          return preview(env,{spec:x.spec,said:x.said,notes:[],after:previous||undefined,base:previous?previous.base:active.applied||null});
        });
      }
    }
    const standalone=SINGLE.test(raw),r=parse(raw,{standalone});
    if(!r||!(standalone&&r.spec.items.length===1)&&(yields(raw,r,others)||simple(r)&&!others))return null;
    const priorDraft=s.draft,priorQuestion=s.asking;
    return run(()=>{
      if(s.planTicket!==planTicket||s.draft!==priorDraft||s.asking!==priorQuestion)
        return say(false,'The request changed. Ask for a fresh chart preview.');
      s.draft=null;s.past=[];s.asking=null;
      return begin(env,r);
    });
  }
  const HOW={mtf:'The rule: the invalidation is the swing whose break by a close would turn that timeframe; the zones follow the same rule as a demand or supply zone.',day:'It is the highest and lowest price of the day’s closed candles.',week:'It is the highest and lowest price of the week’s closed candles.',session:'It is the highest and lowest price inside the session’s own local hours.',zone:'The rule: the last candle against the move before a push of at least 1.5 average ranges that closes past the five candles before it, and no close through it since.',sr:'The rule: at least two turning points within half an average candle of each other.',trend:'The rule: a line through two turning points with no close beyond it; more touches and a later touch win.',fib:'The rule: the last swing of at least three average candle ranges.',range:'It holds the whole wicks.',ma:'It is worked out from closed candles.',ind:'It is the chart’s own indicator.',signal:'The rule: one average closes on the other side of the other'+', and the RSI filter, when there is one, is read on the same closed candle.',confluence:'The rule: levels of different parts within a third of an average candle.'};
  // A retained level keeps the context it was drawn in. Recalled drawings
  // without that evidence need a new reading before they can supply an alert.
  function alertFor(a,what){const T=lex(normal(what)),P=(a.work?.parts||[]).concat(a.applied?a.applied.have:[]),L=[];
    for(const p of P){const kind=p.it?.kind||p.kind;if(!T.some(x=>x.t===kind||x.t==='period'&&['day','week'].includes(kind)||x.t==='session'&&kind==='session'))continue;
      const source=a.work?.source||p.source;
      for(const x of p.levels||[])L.push({...x,source});
      if(!p.levels)for(const v of p.stored||[]){const d=typeof v==='string'?JSON.parse(v):v;if(d.type==='hr')L.push({source,name:p.title,price:d.p1});if(d.type==='r'&&kind==='zone')L.push({source,name:p.title,low:Math.min(d.p1,d.p2),high:Math.max(d.p1,d.p2),edge:/demand/i.test(p.title)?Math.max(d.p1,d.p2):Math.min(d.p1,d.p2)});}}
    const want=/\bhigh\b/.test(what)?/high/i:/\blow\b/.test(what)?/low/i:/supply/.test(what)?/supply/:/demand/.test(what)?/demand/:null,F=want?L.filter(x=>want.test(x.name)):L;
    if(!L.length)return null;
    if(!F.length&&/supply|demand/.test(what))return {text:'That zone is missing from the plan. Preview it first. No alert was set.'};
    const G=F.length?F:L;
    if(G.length>1)return {text:'Which one: '+G.slice(0,4).map(x=>x.name).join(', ')+'?'};
    const {source,name,edge,price,low,high}=G[0];
    return {source,name,price:edge??price,low,high,want:a.work?.want||a.applied?.want};}
  function alertReply(q,env,s,d,ticket){
    const clean=q.replace(/[.!?]+$/,'').replace(/^(?:(?:actually|sorry|please)[, ]+)+/,'');
    const edit=/^(?:(?:change|move|set|correct) (?:the |my |that )?(?:pending )?alert(?: price| level)? to|make (?:it|that)|i meant?|use) (?:the )?(.+?)(?: instead)?$/.exec(clean);
    const undo=/^(?:undo(?: (?:the |my )?(?:last )?(?:alert )?(?:edit|change|correction))?|go back|previous version|take that back)$/.test(clean);
    const cancel=/^(?:cancel|drop|discard) (?:the |my |that )?(?:pending )?alert(?: preview)?$/.test(clean);
    const read=/^(?:(?:show|read|repeat|explain) (?:the |my |that )?(?:(?:pending )?alert(?: preview)?|plan|preview)|why that price|what changed in the alert)$/.test(clean);
    const approve=/^approve (?:the )?alert[.!]*$/.test(q);
    if(!edit&&!undo&&!cancel&&!read&&!approve&&!/^approve (?:the )?alert\?+$/.test(q))return null;
    if(edit&&/^use /.test(clean)&&!/^(?:original|initial|top|bottom|upper|lower|middle|midpoint|\d)/.test(edit[1]))return null;
    return ()=>{
      if(s.draft!==d||s.planTicket!==ticket)return say(false,'That alert changed. Check the latest preview.');
      if(cancel&&!q.includes('?')){s.draft=null;s.past=[];return say(true,'Cancelled the pending alert. Existing lines are unchanged.');}
      const age=env.now()-d.at;
      if(!s.near||age<0||age>=120000){s.draft=null;s.past=[];return say(false,'That alert preview expired. Ask for a new one.');}
      if(approve)return setAlert(env,d);
      const chart=previewChart(env);
      if(!chart||chart.key!==d.chart){s.draft=null;s.past=[];return changedChart();}
      const history=d.alertHistory||[],current=d.alert,original=history[0]||current;
      const show=a=>'Pending alert at '+a.price+' on '+where(a.want)+' ('+a.name+'). Nothing switched on. Say “approve alert” or “cancel”.';
      if(read)return say(true,(history.length?'Original price '+original.price+'. ':'')+show(current));
      if(q.includes('?'))return say(false,show(current));
      if(undo){
        if(!history.length)return say(false,'There is no earlier alert edit. '+show(current));
        s.draft={...d,alert:history.at(-1),alertHistory:history.slice(0,-1)};
        return say(true,show(s.draft.alert));
      }
      const words=edit[1];
      const edge=/^(top|upper|bottom|lower|midpoint|middle)(?: edge| boundary)?(?: of (?:the |that )?zone)?$/.exec(words);
      let price,name;
      if(edge){
        const {low,high}=original;
        if(!Number.isFinite(low)||!Number.isFinite(high)||high<=low)return say(false,'This alert has no zone boundaries. '+show(current));
        const label=/top|upper/.test(edge[1])?'upper edge':/bottom|lower/.test(edge[1])?'lower edge':'midpoint';
        price=label==='upper edge'?high:label==='lower edge'?low:(low+high)/2;
        name=label+' of '+original.name;
      }else if(/^(?:original|initial) (?:price|level)$/.test(words)){
        ({price,name}=original);
      }else if(/^(?:\d{1,9}|\d{1,3}(?:,\d{3}){1,2})(?:\.\d{1,8})?$/.test(words)){
        price=Number(words.replace(/,/g,''));name='price you specified';
      }else return say(false,'Give one price or one zone boundary. '+show(current));
      const close=chart.bars.at(-1).close;
      if(!Number.isFinite(price)||price<=0||price<close/3||price>close*3)return say(false,'Check that price against the chart. '+show(current));
      if(price===current.price)return say(false,'That is already the pending price. '+show(current));
      const alert={...current,name,price};
      if(history.length>=10)return say(false,'Undo a correction or start a fresh alert preview. '+show(current));
      s.draft={...d,alert,alertHistory:[...history,current]};
      return say(true,'Changed the preview from '+current.price+' to '+price+'. '+show(alert));
    };
  }
  function alertDraft(env,s,r){
    const chart=previewChart(env);
    if(!chart||chart.st.market!==r.want.market||chart.st.frame!==r.want.frame)return changedChart();
    if(!r.source||r.source.panel!==chart.st.activeChart||r.source.frame!==chart.st.frame||r.source.closed!==chart.bars.at(-1).time)return changedChart();
    if(chart.replay||r.source.replay)return say(false,'Leave replay and preview the live level before setting an alert.');
    if(!Number.isFinite(r.price)||r.price<=0)return say(false,'I need a valid price for this alert.');
    s.draft={chart:chart.key,alert:r,spec:current(s)?.spec||s.draft?.spec,at:env.now()};s.near=true;s.at=env.now();
    return say(true,'Alert ready, not on yet: '+r.want.market.toUpperCase()+' at '+r.price+', the '+r.name+'. It draws a line that tells you when price crosses it. Say “approve alert” to switch it on.');}
  async function setAlert(env,d){
    const s=state(env);
    if(s.draft!==d)return say(false,'That alert changed. Ask for it again.');
    if(!confirmChart(env,s,d))return changedChart();
    const r=await env.desk({do:'shapes',k:d.alert.want.market,add:[{type:'h',price:d.alert.price,alert:true}],drop:[]});if(r.added.length!==1)return say(false,'The alert line did not appear. Nothing is on.');
    s.draft=null;s.done.push({want:d.alert.want,spec:current(s)?.spec||d.spec,have:(current(s)?.have||[]).concat({title:'the alert at the '+d.alert.name,kind:'alert',shapes:[],inds:[],stored:r.added,key:'alert'+d.alert.price}),at:env.now(),linked:!!current(s)});keep(env);return say(true,'The alert is on at '+d.alert.price+'. It works while this page is open.');}
  async function ladder(env,a){
    const st=env.chartState(),cx=st&&env.drawingChart(st);
    if(!cx||st.ready===false)return say(false,'Wait for the chart to finish loading.');
    const k=a.spec.market||st.market,session=state(env),request={};
    session.reading?.cancel?.();
    session.reading=request;
    const key=()=>{
      const view=env.chartState(),cell=view&&view.ready!==false&&env.drawingChart(view);
      if(!cell)return null;
      const replay=!!cell.replay?.();
      return JSON.stringify([view.activeChart,cell.market(),cell.interval(),replay,replay?cell.bars?.()?.at(-1)?.time:null]);
    };
    const original=key(),current=()=>session.reading===request&&original&&original===key();
    const replay=!!cx.replay?.(),now=Math.floor(env.now()/1000);
    const shown=(cx.bars?.()||[]).filter(Boolean).map(b=>({...b,time:b.time-(cx.TZ||0)}));
    if(replay&&(!shown.length||!FRAME_SEC[cx.interval()]||cx.market()!==k))
      return say(false,'I need the replay candle on the requested market to compare timeframes.');
    const ref=replay?Math.min(now,shown.at(-1).time+FRAME_SEC[cx.interval()]):now;
    const L=await Promise.all(['1d','4h','1h','15m'].map(async f=>{
      try{
        const B=cx.market()===k&&cx.interval()===f?shown:await rows(env,k,f,400,current);
        const result=closedSnapshot(B,FRAME_SEC[f],ref);
        if(result.error)return [f,'unclear',result.error];
        if(result.bars.length<60)return [f,'unclear','not enough candles'];
        const x=structure(result.bars);return [f,x.way,x.why];
      }catch{return [f,'unclear','history unavailable'];}
    }));
    if(!current())return say(false,'The chart changed while I compared the timeframes. Ask again on the intended panel.');
    const W=L.map(x=>x[1]),up=W.filter(x=>x==='up').length,down=W.filter(x=>x==='down').length;
    const missing=W.filter(x=>x==='unclear').length;
    const summary=missing?'I could assess '+(4-missing)+' of four timeframes. Full agreement is unknown.':
      up===4||down===4?'All four agree.':up>=3||down>=3?'Three of four agree.':'They do not agree.';
    return say(true,k.toUpperCase()+' by its closed swings'+(replay?' in replay':'')+':\n'+L.map(([f,w,y])=>'• '+flabel(f)+': '+w+' ('+y+')').join('\n')+'\n'+summary+' This is a reading of structure, not a tested edge.');}
  // another feature took the conversation: a bare “yes” is no longer about the plan
  const release=env=>{
    const s=STATE.get(env);
    if(!s)return;
    s.checkpoint=null;
    if(s.paused)s.paused.correction=null;
    if(s.running)s.running.detached=true;
    interrupt(env);
    s.retryFocus=null;s.revisionFocus=null;s.destination=null;s.savedReview=null;s.pairReview=null;s.planTicket=null;s.review=null;s.stepFocus=null;s.pendingSteps=null;
    s.goalReview=null;
    if(s.draft)calculationTrials.delete(s.draft);
    if(s.draft?.edit?.cleanup)s.draft=null;
    s.near=false;s.reading=null;s.receipt=null;
  };
  // a new conversation: nothing waits any more
  const drop=env=>{const s=STATE.get(env);if(s){release(env);s.calendar=null;s.pairGeneration={};s.draft=null;s.past=[];s.pick=null;s.asking=null;}};
  // a plan written by another reader (assets/saturn-strategy.js): previewed like any other, drawn only after “approve”
  async function propose(env,spec,notes=[],stillSelected){
    const s=state(env);
    if(s.paused||s.busy||stillSelected&&(s.draft||s.asking||!stillSelected()))return say(false,'Finish or cancel the current plan first.');
    if(!stillSelected){s.draft=null;s.past=[];s.asking=null;return preview(env,{spec,notes,base:null});}
    s.busy=true;
    try{return await preview(env,{spec,notes,base:null},null,stillSelected);}
    finally{s.busy=false;}
  }
  function pendingTarget(env){
    const d=STATE.get(env)?.draft,w=d?.work;
    if(!w||!d.can||env.now()<d.at||env.now()-d.at>=HOUR*1.5)return null;
    if(d.savedChoice&&!sameSavedChoice(env,d.savedChoice))return 'The saved plan or chart changed. Compare the plans again.';
    const st=env.chartState?.();
    if(!st||st.ready===false||w.panel>st.layout)return 'The preview panel is unavailable. Review the plan again.';
    const cx=env.drawingChart({...st,activeChart:w.panel});
    const changed=st.activeChart!==w.fromPanel||!cx||cx.market()!==w.now0.market||cx.interval()!==w.now0.frame||!!cx.replay?.()!==w.replay;
    const target='The preview targets panel '+w.panel+' — '+where(w.want)+'.';
    return target+(changed?' The chart changed since then. Review the preview again.':' It still needs approval.');
  }
  const api={pieces,picker,choose,drawnAsk,toolAsk,priceAsk,propose,pendingTarget,normal,lex,parse,title,revise,zones,levels,trends,swings,structure,crossings,average,wilder,trueRange,solve,script,turn,release,drop,interrupt,placeComparison,undoComparison};
  Object.assign(api,{ownsDestination,routeDestination,ownsReview,routeReview,pausedReview,pausedGoalCheck,pausedPlanProgress,pausedGoalProgress,explainedPlan});
  root.AureumSaturnPlanner=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
