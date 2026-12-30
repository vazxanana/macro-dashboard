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
    q=spokenNumbers(q).replace(/\b(candles?|bars?) last ~?(\d+)\b/g,'last $2 $1');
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
    ['frame',/^(?:weekly|w1|1w)(?= (?:chart|time ?frame|tf|demand|supply|support|resistance|s\/r|zones?|trend|fib|levels?)\b|[.!?,]|$)(?: ?(?:chart|time ?frame|tf))?/,m=>({id:'1w',chart:/chart/.test(m[0])})],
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
  function corrected(T){
    const out=[];
    for(let i=0;i<T.length;i++){
      const x=T[i];
      if(x.t!=='fix'){out.push(x);continue;}
      let j=i+1;while(T[j]&&(T[j].t==='cut'||T[j].t==='stop'||T[j].t==='and'))j++;
      let next=T[j];if(!next)continue;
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
  function parse(text,options={}){
    if(typeof text!=='string'||!text.trim()||text.length>700)return null;
    const prices=[],positions=new Map(),min=options.min??2;
    const q=normal(priceClauses(text,prices));
    const T=beside(corrected(lex(q))),used=new Set(),items=[],asks=[],notes=[];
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
    T.forEach((x,i)=>{if(x.t==='panel'){spec.panel=x.n;used.add(i);}if(x.t==='nyday'){spec.dayOf='ny';used.add(i);}});
    // a timeframe belongs to the thing it stands beside ("4h demand", "demand from the 4h") or else to the chart
    const HOLD=['zone','sr','trend','fib'],frames=T.map((x,i)=>x.t==='frame'?i:-1).filter(i=>i>=0),own=new Map();
    const chartish=i=>{const x=T[i];if(x.chart||T.slice(Math.max(0,i-6),i).some((y,k,L)=>/^charts?$/.test(y.s)&&!L.slice(k).some(z=>HOLD.includes(z.t)||z.t==='cut'||z.t==='frame')))return true;const p=T[i-1],pp=T[i-2];
      if(p&&p.t==='market'&&HOLD.includes(T[i+1]?.t)&&frames.some(f=>f!==i&&T[f].chart))return false;
      if(p&&p.t==='market'||T[i+1]?.t==='market')return true;
      const lead=[p,pp].filter(Boolean).map(y=>y.s).join(' ');
      return !!p&&/^(?:on|to|at|in|open|the|a|switch|load|using)$/.test(p.s)&&/\b(?:on|to|at|open|switch|load|using)\b/.test([pp?.s,p.s].join(' '))&&!HOLD.includes(T[solid(i,1,['stop','mod'])]?.t);};
    for(const i of frames){
      const x=T[i];used.add(i);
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
      if(x.t==='sr'&&it.side!=='both'){const twin=items.find(y=>y.kind==='sr'&&y.side!=='both'&&y.side!==it.side&&(y.frame||'')===(it.frame||''));if(twin&&!it.count&&!twin.count&&!negated(i)){twin.side='both';merged++;return;}}
      if(x.t==='zone'&&it.side!=='both'){const twin=items.find(y=>y.kind==='zone'&&y.side!=='both'&&y.side!==it.side&&(y.frame||'')===(it.frame||'')&&(y.count||1)===(it.count||1)&&(y.pick||'')===(it.pick||''));if(twin&&!negated(i)){twin.side='both';merged++;return;}}
      if(x.t==='trend'&&it.side==='any')delete it.side;
      put(it,i);for(const f of x.also||[])put({...it,frame:f},i);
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
    T.forEach((x,i)=>{if(x.t!=='ind')return;used.add(i);let j=solid(i,1,['stop']);const it={kind:'ind',type:x.type};
      if(['atr','bb','stoch','adx','cci','donch','kc','st'].includes(x.type)){if(T[j]?.t==='cut'&&T[j].s==='(')j++;if(T[j]?.t==='num'&&!used.has(j)&&!['zone','sr','candle'].includes(T[solid(j,1)]?.t)&&T[j].n%1===0){it.n=T[j].n;used.add(j);if(x.type==='bb'&&T[j+1]?.s===','&&T[j+2]?.t==='num')used.add(j+2);}
        else {const b=T[i-1]?.t==='stop'&&/^(?:period|periods|length|bar|day)$/.test(T[i-1].s)?i-2:i-1;if(T[b]?.t==='num'&&!used.has(b)){it.n=T[b].n;used.add(b);}}}
      put(it,i);});
    T.forEach((x,i)=>{if(x.t==='confluence'){used.add(i);put({kind:'confluence'},i);}});
    if(prices.length||/\bthen\b/.test(q)){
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
      const back=T.slice(Math.max(0,i-7),i).map(y=>y.s).join(' ').split(/[,.;!?]/).at(-1);
      if(x.t==='order'&&/\b(?:looking (?:for|to)|want(?:ing)?(?: to)?|hoping to|thinking (?:of|about)|planning(?: to)?|trying to|like to)\b/.test(back)&&VERB.test(T.slice(i+1).filter(y=>y.t!=='order').map(y=>y.s).join(' '))&&!/lot|size/.test(q)){used.add(i);notes.push('I only draw: I never place or change orders.');}
      else if(x.t==='cannot'&&/\b(?:i think|because|cause|since|that's where|as that's)\b/.test(back)){used.add(i);strangeWords.push(x.s);}
      else if(x.t==='order'){blocked.push('order');used.add(i);}
      else if(x.t==='alert'){blocked.push('alert');used.add(i);}
      else if(x.t==='cannot'&&!negated(i)){blocked.push(x.s);used.add(i);}
      else if(x.t==='neg')used.add(i);
    });
    const vague=/\b(?:put|add|draw|plot|show) (?:a|the|an) ~?\d+ (?:on|in|there|up)\b/.test(q)&&T.some((x,i)=>x.t==='num'&&!used.has(i));
    const odd=/(?:^|and |, ?)(?:put|add|draw|plot) (?:that|the|a) (?:thing|one|tool|line|stuff)\b/.test(q);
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
      case 'fib':return f+'Fibonacci of the last swing';
      case 'price':{
        const {kind,a,b,text}=it.price;
        return kind==='box'?'box from '+a+' to '+b:kind==='note'?'note “'+text+'” at '+a:kind==='ray'?'ray at '+a:b==null?'line at '+a:'lines at '+a+' and '+b;
      }
      case 'range':return 'box around the last '+it.n+' candles';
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
  function zones(B,side,look=500){
    const A=trueRange(B),up=side==='demand',out=[],from=Math.max(6,B.length-look);
    for(let i=B.length-2;i>=from;i--){
      const b=B[i];if(up?b.close>b.open:b.close<b.open)continue;
      const next=B.slice(i+1,i+4);let done=-1;
      for(let j=0;j<next.length;j++)if(up?next[j].close-b.high>=0&&next[j].close-b.low>=1.5*A[i]:b.low-next[j].close>=0&&b.high-next[j].close>=1.5*A[i]){done=i+1+j;break;}
      if(done<0)continue;
      const prior=B.slice(Math.max(0,i-5),i),edge=up?Math.max(...prior.map(x=>x.high)):Math.min(...prior.map(x=>x.low));
      if(up?B[done].close<=edge:B[done].close>=edge)continue;
      if(B.slice(i+1,done).some(x=>up?x.close<x.open:x.close>x.open))continue;   // a later opposite candle is the nearer base
      const low=up?Math.min(b.low,B[i+1].low):Math.min(b.open,b.close),high=up?Math.max(b.open,b.close):Math.max(b.high,B[i+1].high);
      if(!(high>low))continue;
      let visits=0,inside=true,broken=false;
      for(let j=done+1;j<B.length;j++){const x=B[j],hit=up?x.low<=high:x.high>=low;if(up?x.close<low:x.close>high){broken=true;break;}if(hit&&!inside)visits++;inside=hit;if(j===done+1&&hit)visits=Math.max(visits,1);}
      if(broken||out.some(z=>z.low<=high&&z.high>=low))continue;
      out.push({side,time:b.time,low,high,visits,push:Math.abs(B[done].close-(up?low:high))/A[i],confirmed:B[done].time});
    }
    return out;   // newest first
  }
  function levels(B,look=400){
    const W=B.slice(-look),A=trueRange(W).at(-1),{H,L}=pivots(W),pts=[...H.map(i=>({p:W[i].high,i})),...L.map(i=>({p:W[i].low,i}))].sort((a,b)=>a.p-b.p),out=[];
    let g=[];const flush=()=>{if(g.length>=2){const p=g.reduce((s,x)=>s+x.p,0)/g.length,is=g.map(x=>x.i).sort((a,b)=>a-b);out.push({price:p,touches:g.length,first:W[is[0]].time,last:W[is.at(-1)].time});}g=[];};
    for(const x of pts){if(g.length&&x.p-g[0].p>0.5*A)flush();g.push(x);}flush();
    const px=W.at(-1).close,rank=(x)=>x.touches-Math.abs(x.price-px)/(6*A);
    return {resistance:out.filter(x=>x.price>px).sort((a,b)=>rank(b)-rank(a)),support:out.filter(x=>x.price<=px).sort((a,b)=>rank(b)-rank(a))};
  }
  function trends(B,look=250){
    const W=B.slice(-look),A=trueRange(W).at(-1),P=pivots(W),res=[];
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
  function swings(B,k=3,look=400){
    const W=B.slice(-look),A=trueRange(W).at(-1)*k,out=[];if(W.length<20)return out;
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
  function crossings(B,s){
    const a=average(B,s.type,s.a),b=average(B,s.type,s.b),r=s.rsi?wilder(B,s.rsi.n):null,warm=Math.max(s.a,s.b)*2,out=[];let skipped=0;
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
  function solve(it,B,o){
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
      const A=trueRange(B).at(-1),miss=[];
      for(const side of it.side==='both'?['demand','supply']:[it.side]){
        let Z=zones(B,side,it.look||500);
        if(it.pick==='nearest')Z.sort((a,b)=>Math.abs((a.low+a.high)/2-last.close)-Math.abs((b.low+b.high)/2-last.close));
        if(it.pick==='fresh')Z=Z.filter(z=>!z.visits);
        if(it.pick==='strongest')Z.sort((a,b)=>b.push-a.push);
        Z=Z.slice(it.back||0,(it.back||0)+(it.count||1));
        if(!Z.length){miss.push('no '+(it.pick==='fresh'?'untouched ':it.back?'older ':'')+'unbroken '+side+' zone in the last '+Math.min(it.look||500,B.length)+' candles');continue;}
        for(const z of Z){
          const text=(it.frame?flabel(it.frame)+' ':'')+side,col=side==='demand'?'up':'dn';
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
      if(B.length<60)return {blocked:'at least 60 closed candles are needed',need:'history'};
      const L=levels(B),miss=[],n=it.count||(it.side==='both'?2:2);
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
      let X=trends(B);if(it.side)X=X.filter(x=>x.side===it.side);
      else if(!it.count||it.count<2)X=X.sort((a,b)=>b.score-a.score).slice(0,1);
      if(!X.length)return {blocked:'no '+(it.side?it.side+'-':'')+'trend line holds: every one through two turns has a close beyond it'};
      for(const x of X){r.shapes.push({type:'t',t1:x.t1,p1:x.p1,t2:x.t2,p2:x.p2,ext:true,w:2,col:x.side==='up'?'up':'dn'});r.levels.push({name:x.side+'-trend line',price:x.now});
        r.lines.push((x.side==='up'?'Rising':'Falling')+' line through '+fmt(x.p1)+' ('+stamp(x.t1)+') and '+fmt(x.p2)+' ('+stamp(x.t2)+'), '+x.touches+' touches, no close through it. It stands at '+fmt(x.now)+' now'+(x.touches<3?'. Two touches only: a third would confirm it':'')+'.');}
      return r;
    }
    if(it.kind==='fib'){
      const S=swings(B),a=S.at(-2),b=S.at(-1);if(!a||!b||a.time===b.time)return {blocked:'no swing of three average candle ranges in the last candles'};
      const lv=[0.382,0.5,0.618].map(x=>[x,b.price-(b.price-a.price)*x]);
      r.shapes.push({type:'f',t1:a.time,p1:a.price,t2:b.time,p2:b.price});for(const [x,p] of lv)r.levels.push({name:'Fibonacci '+x*100+'%',price:p});
      r.lines.push('Fibonacci on the last swing '+(b.kind==='high'?'up':'down')+', '+fmt(a.price)+' ('+stamp(a.time)+') to '+fmt(b.price)+' ('+stamp(b.time)+'): '+lv.map(([x,p])=>x*100+'% '+fmt(p)).join(', ')+(b.running?'. The swing is still running, so its end can move':'')+'.');
      return r;
    }
    if(it.kind==='range'){
      if(it.n<2||it.n>B.length)return {blocked:'only '+B.length+' closed candles are loaded, not '+it.n};
      const X=B.slice(-it.n),e=extremes(X);r.shapes.push({type:'r',t1:X[0].time,p1:e.high,t2:last.time,p2:e.low});r.levels.push({name:'box high',price:e.high},{name:'box low',price:e.low});
      r.lines.push('Box of '+it.n+' candles: '+fmt(e.low)+' to '+fmt(e.high)+', since '+stamp(X[0].time)+'.');return r;
    }
    if(it.kind==='ma'){
      if(!(it.n>=2&&it.n<=1000))return {blocked:'a length from 2 to 1000 is needed'};
      const v=average(B,it.type,it.n).at(-1);if(v==null)return {blocked:it.type.toUpperCase()+' '+it.n+' needs '+it.n+' closed candles; '+B.length+' are loaded',need:'history'};
      r.inds.push({t:it.type,n:it.n});r.levels.push({name:it.type.toUpperCase()+' '+it.n,price:v});
      r.lines.push(it.type.toUpperCase()+' '+it.n+' at '+fmt(v)+', price is '+(last.close>=v?'above':'below')+' it.');return r;
    }
    if(it.kind==='ind'){
      const n=it.n||{rsi:14,atr:14,bb:20,stoch:14,adx:14,cci:20,donch:20,kc:20,st:10}[it.type];
      r.inds.push({t:it.type,...(n?{n}:{})});r.lines.push(NAME[it.type]+(n?' '+n:'')+(it.type==='rsi'&&B.length>n*3?' at '+wilder(B,n).at(-1).toFixed(0):'')+'.');return r;
    }
    if(it.kind==='signal'){
      if(it.a===it.b)return {blocked:'the two averages are the same'};
      const X=crossings(B,it);if(X.checked<20)return {blocked:'too few closed candles for these lengths; '+B.length+' are loaded',need:'history'};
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
    const q=normal(text).replace(/~/g,'').replace(/[.!]+$/,'').replace(/^(?:(?:ok|okay|yes|please|and|now|hey|saturn|actually|can you|could you|just|instead|well|sorry|also)[, ]+|no, *)*/,'').replace(/,? (?:please|thanks|thank you|now)$/,'').trim();
    if(!q||q.length>200)return null;
    // a second verb starts a second change; “add a fib and vwap” is one
    const verbs=/^(?:and |then |also )*(?:add|remove|drop|delete|change|make|set|use|switch|swap|replace|put|take|show|only|keep|move|raise|lower|turn|lose|include|draw|hide|skip)\b/;
    const parts=[];for(const x of q.split(/\s*(?:,|;| and then | and | then | plus )\s*/).filter(Boolean)){if(parts.length&&!verbs.test(x))parts[parts.length-1]+=' and '+x;else parts.push(x);}
    if(parts.length<2)return one(q,spec);if(parts.length>6)return {ask:'That is more than six changes. Tell me the first few.'};
    let s=spec,odd=null;const said=[];
    for(const p of parts){const x=one(p,s);if(!x){odd??=p;continue;}if(x.ask)return x;s=x.spec;said.push(...x.said);}
    if(odd)return said.length?{ask:'I did not understand “'+odd+'”.'}:null;
    return {spec:s,said};
  }
  function one(q,spec){
    const s=clone(spec),I=s.items,sig=I.find(x=>x.kind==='signal'),mas=I.filter(x=>x.kind==='ma'),done=(...said)=>({spec:s,said});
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
      s.items=I.filter(x=>!hit(x));return done('without '+gone.map(title).join(', '));}
    if((m=/^(?:add|include|put(?: in| on)?|show|draw|mark|plot|give me|throw in|highlight|want|with)(?: me)?(?: also)? (.+?)(?: too| as well| also)?$/.exec(q))||/^(?:fib|vwap|macd)/.test(q)&&(m=[0,q])){
      const r=parse(m[1],{min:1,follow:true});if(!r||!r.spec.items.length&&!r.asks.length)return null;
      if(r.asks.length){const pair=r.asks.find(a=>a.kind==='pair');if(pair&&r.asks.length===1&&!pair.one&&mas.length===2&&mas[0].type===mas[1].type)r.spec.items.push({kind:'signal',type:mas[0].type,a:mas[0].n,b:mas[1].n,dir:pair.dir||'both',...(pair.filter?{rsi:pair.filter}:{})});else return {ask:r.asks[0].text};}
      const fresh=r.spec.items.filter(x=>!I.some(y=>title(y)===title(x)));if(!fresh.length)return {ask:title(r.spec.items[0])[0].toUpperCase()+title(r.spec.items[0]).slice(1)+' is already in the plan.'};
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
  async function rows(env,k,tf,n){let B=null;if(env.deskCan?.('rows'))try{B=await env.desk({do:'rows',k,tf,n});}catch{}if(!Array.isArray(B)||!B.length)B=await env.candles?.(k,tf,n);return Array.isArray(B)?B.filter(b=>[b.time,b.open,b.high,b.low,b.close].every(Number.isFinite)).sort((a,b)=>a.time-b.time):[];}
  /* Everything the plan needs, worked out: which chart, each part's evidence and drawings. Reads only. */
  async function workOut(env,spec){
    const st=env.chartState?.();if(!st||st.ready===false)return {error:'The chart is still loading. Try again in a moment.'};
    if(spec.panel&&spec.panel>st.layout)return {error:'There is no panel '+spec.panel+': the layout shows '+st.layout+'.'};
    if(spec.panel&&spec.panel!==st.activeChart&&!env.deskCan?.('panel'))return {error:'Select panel '+spec.panel+' first; this page does not let me switch panels.'};
    const other=spec.panel&&spec.panel!==st.activeChart,cx0=other?env.drawingChart({...st,activeChart:spec.panel}):env.drawingChart(st);if(!cx0)return {error:'I can’t reach that chart. Try again in a moment.'};
    const now0={market:cx0.market(),frame:cx0.interval()},want={market:spec.market||now0.market,frame:spec.frame||now0.frame},same=want.market===now0.market&&want.frame===now0.frame;
    const replay=!!cx0.replay?.();if(replay&&!same)return {error:'A replay is running. Close it before I change the market or timeframe, or plan on '+where(now0)+'.'};
    const chart=(cx0.bars?.()||[]).map(b=>({...b,time:b.time-(cx0.TZ||0)})),secOf=f=>FRAME_SEC[f]||(f===now0.frame?cx0.sec?.():0)||0;
    const nowS=Math.floor(env.now()/1000),ref=replay&&chart.length?Math.min(nowS,chart.at(-1).time+secOf(now0.frame)):nowS,cache=new Map();
    const closed=(B,sec)=>B.filter(b=>b.time+sec<=ref);
    const get=async(f,more)=>{const key=f+(more?'+':'');if(cache.has(key))return cache.get(key);
      const sec=secOf(f);let B=same&&f===now0.frame&&!more?closed(chart,sec):closed(await rows(env,want.market,f,more?3000:1200),sec);cache.set(key,B);return B;};
    const base=await get(want.frame),fmt=same?formatter(cx0,base):formatter(null,base);
    if(!base.length)return {error:'No candles of '+where(want)+' could be read. Nothing was changed.'};
    const parts=[];
    for(const it of spec.items){
      if(it.kind==='confluence'){parts.push({it});continue;}
      const f=it.frame||want.frame,opt=x=>({market:want.market,sec:secOf(x),ref,fmt,dayOf:spec.dayOf});
      const job=spec.look&&!it.look&&it.kind==='zone'?{...it,look:spec.look}:it;
      let r;try{r=solve(job,await get(f),opt(f));
        // recovery: a hole that finer or longer history can fill is filled once, and said
        if(r.blocked&&r.need){const f2=r.need==='lower'?'15m':['day','week','session'].includes(it.kind)?(secOf(f)>3600||it.kind!=='session'?'1h':f):f,B=await get(f2,true);const again=B.length?solve(job,B,opt(f2)):r;if(!again.blocked){r=again;if(f2!==f)r.lines.push('Read from '+f2+' candles.');}}
      }catch{r={blocked:'its candles could not be read'};}
      parts.push({it,...r});
    }
    const A=trueRange(base).at(-1);
    for(const p of parts)if(p.it.kind==='confluence')Object.assign(p,overlap(parts.filter(x=>!x.blocked&&x!==p),A,fmt));
    const panel=other?spec.panel:st.activeChart;
    const source={panel,frame:want.frame,replay,closed:base.at(-1).time};
    return {now0,want,same,switchPanel:other?spec.panel:null,panel,source,replay,ref,parts,last:base.at(-1).close,atr:A,fmt};
  }
  const print=w=>JSON.stringify(w.parts.map(p=>[title(p.it),p.blocked||'',(p.shapes||[]).map(s=>s.type==='r'&&(p.it.kind==='zone'||p.it.kind==='mtf')?[s.t1,s.p1,s.p2]:[s.t1,s.p1,s.t2,s.p2,s.price]),p.inds]));
  function describe(w,draft){
    const L=[],good=w.parts.filter(p=>!p.blocked),bad=w.parts.filter(p=>p.blocked);
    L.push((draft.base?'Change ready':'Plan ready')+' for '+where(w.want)+(w.replay?' in the replay':'')+'. Nothing is drawn yet.');
    if(draft.said?.length)L.push('Changed: '+draft.said.join('; ')+'.');
    let n=0;if(w.switchPanel)L.push(++n+'. Go to panel '+w.switchPanel+'.');if(!w.same)L.push(++n+'. Switch from '+where(w.now0)+' to '+where(w.want)+'.');
    for(const p of good)L.push(++n+'. '+p.lines.map(x=>x[0].toUpperCase()+x.slice(1)).join(' '));
    if(bad.length)L.push('Can’t do: '+bad.map(p=>title(p.it)+' ('+p.blocked+')').join('; ')+'.');
    if(draft.notes?.length)L.push(draft.notes.join(' '));
    L.push(good.length?'Times are UTC. Say “approve” to draw it, or change any part, for example “'+(good.some(p=>p.it.kind==='signal')?'change the slow one to 55':good.some(p=>p.it.kind==='zone')?'use the nearest zone':'add a fib')+'”.':'There is nothing to approve. Change the plan or say “cancel”.');
    return L.join('\n');
  }
  async function preview(env,draft){
    const s=state(env),w=await workOut(env,draft.spec);
    if(w.error)return say(false,w.error+(s.draft?' Your earlier plan is kept.':''));
    if(s.draft&&s.draft!==draft&&draft.after===s.draft)s.past.push(s.draft);else if(!draft.after)s.past=[];
    if(s.past.length>20)s.past.shift();
    draft.work=w;draft.print=print(w);draft.at=env.now();draft.can=w.parts.some(p=>!p.blocked);s.draft=draft;s.asking=null;s.near=true;s.at=env.now();
    return say(true,describe(w,draft));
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
  /* Runs the steps one at a time and looks at the page before and after each. What is done stays; what is left waits for “continue”. */
  async function go(env,job){
    const s=state(env);s.running=job;
    try{
      while(job.i<job.steps.length){
        const x=job.steps[job.i];
        if(s.running!==job)return say(false,'Stopped: another plan took over.');
        try{
          if(x.do==='panel'){
            await env.desk({do:'panel',n:x.n});
            if(env.chartState()?.activeChart!==x.n)throw Object.assign(Error('Panel '+x.n+' was not selected.'),{plain:true});
          }
          else if(x.do==='chart'){
            if(job.panel&&env.chartState()?.activeChart!==job.panel)throw Object.assign(Error('Select panel '+job.panel+' first.'),{plain:true});
            await env.desk({do:'charts',list:[{k:x.k,tf:x.tf}]});const bad=onChart(env,job.want,job.panel);if(bad)throw Object.assign(Error(bad),{plain:true});}
          else{const bad=onChart(env,job.want,job.panel);if(bad)throw Object.assign(Error(bad),{plain:true});
            if(x.do==='drop'){job.kept.push(...await takeOff(env,job.want.market,x.x));job.have=job.have.filter(y=>y!==x.x);}
            else{
              if(job.pending){
                job.kept.push(...await takeOff(env,job.want.market,job.pending));
                job.pending=null;
                const changed=onChart(env,job.want,job.panel);
                if(changed)throw Object.assign(Error(changed),{plain:true});
              }
              const {signal,...item}=x.x;
              const applied=await drawOne(env,job.want.market,item,job);
              job.have.push(applied);
              // Only new, confirmed draws can teach a pair. Restored and retained
              // drawings, blocked readings and empty marker fallbacks do not count.
              if(signal&&(applied.script?.shown===true||applied.script?.own===true||applied.stored.length))job.signals.push(signal);
            }}
          job.said.push(x.name);job.i++;
        }catch(e){
          s.paused=job;s.near=true;s.at=env.now();const left=job.steps.slice(job.i+1);
          return say(false,(job.i?'Done so far: '+job.said.join(', ')+'.\n':'')+'I stopped at “'+x.name+'”: '+plainError(e)+(left.length?'\nStill waiting: '+left.map(y=>y.name).join(', ')+'.':'')+(job.pending?'\nCleanup is incomplete. Say “continue” to retry cleanup first or “undo”.':x.do==='draw'?'\nSay “continue” to try it again, “skip that step”, or “undo”.':'\nSay “continue” to retry or “undo”.'));
        }
      }
      s.paused=null;return null;
    }finally{if(s.running===job)s.running=null;}
  }
  const current=s=>s.done.at(-1)||null;
  function keep(env){const s=state(env),c=s.done.slice(-5);store(env,p=>{p.done=c.map(x=>({want:x.want,spec:x.spec,have:x.have.map(({shapes,marks,source,...y})=>y),at:x.at,linked:x.linked,from:x.from}));});}
  function recall(env){const s=state(env);if(s.recalled)return;s.recalled=true;const p=store(env);if(!s.done.length&&Array.isArray(p.done))s.done=p.done.filter(x=>x&&x.want&&x.spec?.items&&Array.isArray(x.have)&&env.now()-x.at<7*24*HOUR).map(x=>({...x,have:x.have.map(y=>({shapes:[],...y}))}));}
  async function finish(env,job){
    const s=state(env);s.done.push({want:job.want,spec:job.spec,have:job.have,at:env.now(),linked:job.linked,from:job.from});if(s.done.length>10)s.done.shift();s.draft=null;s.past=[];s.near=true;s.at=env.now();keep(env);
    const w=job.work,L=[job.steps.length?'Done on '+where(job.want)+': '+job.said.join(', ')+'. I checked each one on the chart.':'The chart already shows all of it.'];
    if(job.kept.length)L.push('Left in place: '+job.kept.join(', ')+'.');
    const near=w?.parts.flatMap(p=>p.levels||[]).filter(x=>!/^(?:EMA|SMA|WMA|HMA)/.test(x.name)).map(x=>({...x,d:x.low!=null&&w.last>=x.low&&w.last<=x.high?0:Math.min(...[x.low??x.price,x.high??x.price].map(v=>Math.abs(v-w.last)))})).sort((a,b)=>a.d-b.d)[0];
    if(near)L.push(near.d===0?'Price is inside the '+near.name+' now.':near.d<0.05*w.atr?'Price is at the '+near.name+' now.':'Nearest to price: '+near.name+' at '+w.fmt(near.low!=null?(w.last>near.high?near.high:near.low):near.price)+', '+(near.d/w.atr).toFixed(1)+' average candles away.');
    if(!w?.replay)try{const E=await env.events?.(),t=env.now(),e=(E||[]).filter(x=>/^(?:USD|ALL)\|/.test(x?.key||'')).map(x=>({n:x.key.split('|')[1],at:Date.parse(x.at)})).filter(x=>x.at>t&&x.at-t<2*HOUR).sort((a,b)=>a.at-b.at)[0];if(e)L.push('Heads-up: '+e.n+' in '+Math.round((e.at-t)/6e4)+' minutes.');}catch{}
    L.push('Say “undo only your last change” to take it back.');
    if(job.signals.length)store(env,p=>{
      if(p.learn===false)return;
      const day=new Date(env.now()).toISOString().slice(0,10),H=Array.isArray(p.pairs)?p.pairs:[];
      for(const {type,a,b} of job.signals){
        if(!H.some(h=>h.day===day&&h.a===a&&h.b===b&&h.type===type))H.push({a,b,type,day});
      }
      p.pairs=H.slice(-30);
    });
    return say(true,L.join('\n'));
  }
  // a pair the reader approved on two different days is a habit; one day is chance
  function habit(env){const p=store(env),C=new Map();if(p.learn===false)return null;for(const h of Array.isArray(p.pairs)?p.pairs:[]){const k=[h.type,h.a,h.b].join('|');C.set(k,(C.get(k)||0)+1);}const b=[...C].sort((a,b)=>b[1]-a[1])[0];if(!b||b[1]<2)return null;const [type,a,c]=b[0].split('|');return {type,a:+a,b:+c,days:b[1]};}
  async function approve(env,expected){
    const s=state(env),d=s.draft;if(!d||expected&&d!==expected)return say(false,'The plan changed. Look at the new one before approving.');
    if(!d.can)return say(false,'There is nothing in this plan I can draw. Change it first.');
    const w=await workOut(env,d.spec);if(s.draft!==d)return say(false,'The plan changed while I was checking it.');
    if(w.error)return say(false,w.error+' The plan is kept.');
    if(w.replay!==d.work.replay||w.panel!==d.work.panel||w.now0.market!==d.work.now0.market||w.now0.frame!==d.work.now0.frame){d.work=w;d.print=print(w);return say(false,'The chart changed since the preview. Here is the plan for it now.\n'+describe(w,d));}
    if(print(w)!==d.print){const old=new Map(d.work.parts.map(p=>[title(p.it),print({parts:[p]})])),diff=w.parts.filter(p=>old.get(title(p.it))!==print({parts:[p]})).map(p=>title(p.it));d.work=w;d.print=print(w);d.can=w.parts.some(p=>!p.blocked);return say(false,'New candles changed '+diff.join(', ')+', so I did not draw yet.\n'+describe(w,d));}
    const base=d.base&&current(s)===d.base&&d.base.want.market===w.want.market?d.base:null,have=base?base.have.slice():[];
    const objs=objects(w).map(o=>have.find(h=>h.edited&&h.title===o.title)||o).concat(have.filter(h=>h.kind==='mine'||h.kind==='alert'));
    const job={steps:steps(have,objs,w),signals:[],i:0,said:[],kept:[],have,want:w.want,panel:w.panel,spec:d.spec,work:w,linked:!!base,from:w.same?null:w.now0};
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
  function answer(env,s,q){
    const a=s.asking.asks[0],spec=s.asking.spec,n=normal(q),num=[...n.matchAll(/~?(\d+(?:\.\d+)?)/g)].map(m=>+m[1]),next=(edit)=>{edit?.();return {go:true};};
    if(a.kind==='part'){if(a.needsCross&&num.length===2){return next(()=>{const t=/\bsma\b/.test(n)?'sma':'ema';for(const x of num)if(!spec.items.some(y=>y.kind==='ma'&&y.n===x))spec.items.push({kind:'ma',type:t,n:x});spec.items.push({kind:'signal',type:t,a:num[0],b:num[1],dir:'both',rsi:a.filter});});}
      return WITHOUT.test(q)?next():null;}
    if(a.kind==='heard'){if(num.length!==1)return null;return next(()=>{const g=spec.items.find(x=>x.kind==='signal');if(g?.rsi)g.rsi[a.slot==='rsi'?'n':'v']=num[0];for(const b of s.asking.asks)if(b.filter)b.filter[a.slot==='rsi'?'n':'v']=num[0];});}
    if(a.kind==='market'){const T=lex(n).find(x=>x.t==='market');return T?next(()=>{spec.market=T.k;}):null;}
    if(a.kind==='frame'){const T=lex(n).find(x=>x.t==='frame');return T?next(()=>{spec.frame=T.id;}):null;}
    if(a.kind==='filter'){const m=/(above|below|over|under)?\s*~?(\d+(?:\.\d+)?)/.exec(n),g=spec.items.find(x=>x.kind==='signal');if(!m||num.length!==1&&!/rsi/.test(n))return null;
      const v=num.at(-1);if(v<0||v>100)return {text:'RSI runs from 0 to 100. Which limit should I use?'};const c=(a.choices||[]).find(x=>x.endsWith(' '+v)),op=m[1]?/^(?:above|over)$/.test(m[1])?'above':'below':c?c.split(' ')[0]:null;if(!op)return {text:'Above or below '+v+'?'};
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
    const s=state(env),h=habit(env);
    // “my usual averages”: only a pair approved on two different days counts as usual
    if(h)for(const a of r.asks.filter(a=>a.usual)){const t=h.type;for(const n of [h.a,h.b])if(!r.spec.items.some(x=>x.kind==='ma'&&x.type===t&&x.n===n))r.spec.items.push({kind:'ma',type:t,n});if(a.kind==='pair')r.spec.items.push({kind:'signal',type:t,a:h.a,b:h.b,dir:a.dir||'both',...(a.filter?{rsi:a.filter}:{})});r.asks.splice(r.asks.indexOf(a),1);r.notes.push('Used your usual '+t.toUpperCase()+' '+h.a+' and '+h.b+', approved on '+h.days+' days.');}
    if(r.asks.length){s.asking={spec:r.spec,asks:r.asks,notes:r.notes,at:env.now()};s.near=true;s.at=env.now();
      return say(false,(r.spec.items.length?'So far: '+r.spec.items.map(title).join(', ')+'.\n':'')+r.asks[0].text+(r.asks.length>1?' ('+r.asks.length+' questions in all.)':''));}
    s.asking=null;return preview(env,{spec:r.spec,notes:r.notes,base:null});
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
  async function sheet(env,c){
    const st=env.chartState(),cx=env.drawingChart(st);if(!cx||st.market!==c.want.market)return {error:'Those drawings are on '+where(c.want)+'. Open that market and ask again.'};
    let P=pieces(c);const live=env.deskCan?.('saved')?await env.desk({do:'saved',k:c.want.market}):null,gone=[];
    if(live){const here=new Set(live);for(const x of P)if(!x.stored.every(s=>here.has(s)))gone.push(x);}
    const tf=c.want.frame,now0=st.frame===tf,replay=!!cx.replay?.(),chart=(cx.bars?.()||[]).map(b=>({...b,time:b.time-(cx.TZ||0)}));
    const ref=replay&&chart.length?chart.at(-1).time+(FRAME_SEC[tf]||0):Math.floor(env.now()/1000),cache=new Map();
    const bars=async f=>{if(!cache.has(f)){let B=replay||f===st.frame?chart:await rows(env,c.want.market,f,3000);cache.set(f,B.filter(b=>b.time+(FRAME_SEC[f]||0)<=ref));}return cache.get(f);};
    const B=await bars(tf);return {P,gone,bars,B,fmt:formatter(now0?cx:null,B),tf};
  }
  /* Why a piece stands where it does, counted again on the closed candles now. {ok:false} = the candles no longer give it. */
  async function evidence(S,x){
    const f=S.fmt,B=await S.bars(x.item.frame||S.tf),d=x.shapes[0],at=t=>B.findIndex(b=>b.time===t),eq=(a,b)=>Math.abs(a-b)<=Math.abs(b)*1e-9;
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
    for(const t of lex(q.trim()))if(t.t==='market'&&t.k===market)q=q.replace(t.s,' ');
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
  function onDrawn(env,s,ask,c,raw){
    return async()=>{
      const S=await sheet(env,c);if(S.error)return say(false,S.error);
      if(!S.P.length)return say(false,'My last change has no single drawing on the chart to work with.');
      const f=S.fmt,left=S.P.filter(x=>!S.gone.includes(x));
      if(ask.verb==='list')return say(true,'My drawings on '+where(c.want)+':\n'+S.P.map(x=>label(x,f)+(S.gone.includes(x)?' (you changed or removed it)':'')).join('\n')+'\nName one to ask why, change or remove it, for example “remove number 1”.');
      const w=ask.pick,acting=ask.verb==='remove'||ask.verb==='edit';
      if(acting&&w.foreign)return say(false,'I only change drawings I made, and those words point at something else. Nothing was changed. “What did you draw?” lists mine.');
      if(acting&&(w.negated||w.unknown?.length))return say(false,'I did not follow all of that, so I changed nothing. Name one drawing, or say its number:\n'+S.P.map(x=>label(x,f)).join('\n'));
      let L=ask.pick?choose(S.P,ask.pick,S.B.at(-1)?.close):S.P;
      if(!L.length)return say(false,'I see no drawing of mine that fits that. I have:\n'+S.P.map(x=>label(x,f)).join('\n'));
      if(ask.verb==='why'){const out=[];for(const x of L.slice(0,4)){const e=await evidence(S,x);out.push(x.name+' '+spot(x,f)+': '+e.text+'.'+(e.ok===false?' Checked now, it no longer holds.':''));}
        return say(true,out.join('\n')+'\nRule used: '+[...new Set(L.slice(0,4).map(x=>HOW[x.item.kind]).filter(Boolean))].join(' ')+' A chart reading, not a tested edge.');}
      if(ask.verb==='check'){const out=[];let bad=0;for(const x of L){if(S.gone.includes(x)){out.push('• '+label(x,f)+': you changed or removed it, so I did not check it.');continue;}const e=await evidence(S,x);if(e.ok===false)bad++;out.push('• '+x.name+' '+spot(x,f)+': '+(e.ok===true?'matches the closed candles ('+e.text+')':e.ok===false?'NO LONGER HOLDS: '+e.text:'not checked: '+e.text)+'.');}
        return say(true,'Checked against closed candles up to '+stamp(S.B.at(-1).time)+' UTC:\n'+out.join('\n')+(bad?'\nNothing was changed. Say “remove number …” to take one off.':''));}
      if(ask.verb==='rank'){const G={},other=[];for(const x of L){const e=await evidence(S,x);if(evidenceRank[x.group]&&e.ok===true)(G[x.group]??=[]).push({...x,e});else other.push({...x,e});}
        const out=Object.entries(G).map(([g,X])=>RANKED[g]+':\n'+X.sort(evidenceRank[g]).map((x,i)=>'  '+(i+1)+') '+x.name+' '+spot(x,f)+': '+x.e.text).join('\n'));
        if(other.length)out.push('Not ranked: '+other.map(x=>x.name+' '+spot(x,f)+(x.e.ok===false?' (no longer holds)':'')).join(', ')+'.');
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
  function priceDraft(env,s,r){
    return async()=>{
      const chart=previewChart(env);
      if(!chart)return say(false,'Wait for the chart and its closed candles to load, then ask again.');
      const {st,cx,bars:B}=chart;
      const {error,add,what,warning}=priceShapes(r,B,formatter(cx,B),st.market);
      if(error)return say(false,error);
      s.draft={chart:chart.key,mine:{want:{market:st.market,frame:st.frame},add,what},spec:{items:[]},at:env.now()};s.near=true;s.at=env.now();
      return say(true,'Ready: '+what+' on '+where({market:st.market,frame:st.frame})+'. Nothing is drawn yet. These are your prices, not a reading of the candles.'+warning+'\nSay “approve”, or “cancel”.');
    };
  }
  async function drawMine(env,d){
    const s=state(env),w=d.mine.want;if(s.draft!==d)return say(false,'That changed. Ask for it again.');
    if(!confirmChart(env,s,d))return changedChart();
    const r=await env.desk({do:'shapes',k:w.market,add:d.mine.add,drop:[]});if(r.added.length!==d.mine.add.length)return say(false,'The drawing did not appear.');
    const c=current(s),same=c&&c.want.market===w.market,item={title:d.mine.what,kind:'mine',shapes:[],inds:[],stored:r.added,key:'mine'+JSON.stringify(r.added)};
    s.done.push({want:same?c.want:w,spec:same?c.spec:{items:[]},have:(same?c.have:[]).concat(item),at:env.now(),linked:!!same});if(s.done.length>10)s.done.shift();s.draft=null;s.near=true;s.at=env.now();keep(env);
    return say(true,'Drawn: '+d.mine.what+'. Say “undo” to take it back.');
  }
  // one chart reading asked for on its own, in a full plain sentence
  const SINGLE=/^(?:(?:ok|okay|please|hey|saturn|now|can you|could you)[, ]+)*(?:draw|show|mark|plot|add|find|highlight)(?: me)?(?: the| a| an| my)? (?:(?:latest|last|nearest|fresh|strongest) )?(?:trend ?lines?|fib(?:onacci)?(?: retracement| levels)?|support and resistance(?: levels| lines)?|support(?: level| line)?|resistance(?: level| line)?|(?:demand|supply)(?: and (?:demand|supply))? zones?)(?: (?:on|of) (?:the |this |my )?(?:chart|gold))?(?: please)?[.!]*$/i;
  function turn(text,env,others){
    if(typeof text!=='string'||!env?.chartState)return null;
    const raw=text.trim(),q=raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' '),s=state(env),t=env.now();
    if(!raw||raw.length>700)return null;
    if(/^(?:forget all learning|forget habits)[.!?]*$/.test(q)){store(env,p=>{delete p.pairs;});return null;}
    if(/^(?:pause|stop) learning[.!?]*$/.test(q)){store(env,p=>{p.learn=false;});return null;}
    if(/^(?:resume|start) learning[.!?]*$/.test(q)){store(env,p=>{delete p.learn;});return null;}
    const paused=s.paused,index=paused?.i,undoing=paused?.undoing;
    const run=f=>({run:async()=>{
      if(s.busy||s.paused!==paused||paused?.i!==index||paused?.undoing!==undoing)return say(false,'That step is running or has changed. Check the plan.');
      s.busy=true;
      try{return await f();}catch(e){return say(false,'That did not work: '+plainError(e)+' Nothing more was changed.');}
      finally{s.busy=false;}
    }});
    if(s.busy)return {run:async()=>say(false,'Wait for the current chart step to finish.')};
    const live=s.near&&t-s.at<HOUR*1.5,ask=q.includes('?');
    // the structure markup is one switch for every chart (assets/pet-tasks.js), not a change to the plan
    if(/^(?:show|hide|mark|turn on|turn off|remove) (?:the )?(?:market )?(?:structure|markup) (?:on|for) (?:each|every|all|both)\b[^,;]*$/.test(q.replace(/[.?!]+$/,'')))return null;
    let m;
    // an interrupted plan
    if(paused){
      if(/^(?:undo|undo (?:it|that|the plan|only your last change)|take (?:it|that) back)[.!]*$/.test(q))return run(()=>undo(env,false));
      const resume=/^(?:please )?(?:continue|carry on|go on|retry|try (?:it |that )?again|resume|keep going)(?: (?:from there|please|with the rest|the plan|from where you stopped))*[.!]*$/.test(q);
      const skip=/^(?:please )?skip(?: (?:it|that|this|that step|this step|the step|that one))?(?: and continue)?[.!]*$/.test(q);
      if(paused.undoing){
        const edit=drawnAsk(raw,paused.want.market),tool=toolAsk(q);
        const control=live&&(YES.test(q)||NO.test(q))||
          /^(?:approve(?: (?:the )?alert)?|apply|confirm|cancel|undo)(?: (?:the )?(?:plan|preview|drawing|changes?))?[.!]*$/.test(q)||
          /^(?:use|run|load|apply) .+ plan(?: on .+)?[.!]*$/.test(q);
        if(resume||skip||control||
           tool&&!tool.list||priceAsk(q)||SINGLE.test(raw)||parse(raw)||['edit','remove'].includes(edit?.verb))
          return run(()=>say(false,'Undo is incomplete. Say “undo” again.'));
        return null;
      }
      if(resume)return run(async()=>{
        if(!live)return say(false,'The plan paused earlier. Say “undo” or “cancel” first.');
        return await go(env,paused)||finish(env,paused);
      });
      if(skip)return run(async()=>{const j=s.paused,x=j.steps[j.i];
        if(!live||j.pending||x.do!=='draw'||onChart(env,j.want,j.panel))return say(false,'That step cannot be skipped safely. Say “continue” or “undo”.');
        j.i++;j.said.push('skipped '+x.name);
        const retained=it=>title(it)!==x.x.title;
        j.spec={...j.spec,items:j.spec.items.filter(retained)};
        j.work={...j.work,parts:j.work.parts.filter(p=>retained(p.it))};
        return await go(env,j)||finish(env,j);
      });
      if(NO.test(q))return run(async()=>{const j=s.paused;
        if(j.pending)return say(false,'Cleanup is incomplete. Say “undo” or “continue”.');
        s.paused=null;
        if(j.steps.slice(0,j.i).some(x=>x.do==='drop')||j.have.some(x=>!j.linked||!current(s)?.have.includes(x))){
          const spec={...j.spec,items:j.spec.items.filter(i=>j.have.some(x=>x.title===title(i)))};
          s.done.push({want:j.want,spec,have:j.have,at:t,linked:j.linked,from:j.from});keep(env);
        }
        return say(true,'The rest is cancelled. What was drawn stays: '+(j.said.join(', ')||'nothing')+'.');});
      if(/^(?:what(?:'s| is) (?:left|waiting|missing)|what happened|where were we|status)[?.!]*$/.test(q)){const j=s.paused;return run(()=>say(true,'Done: '+(j.said.join(', ')||'nothing')+'. Waiting: '+j.steps.slice(j.i).map(x=>x.name).join(', ')+'.'));}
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
        if(m[2]){const T=lex(normal(m[2])),k=T.find(x=>x.t==='market')?.k,f=T.find(x=>x.t==='frame')?.id;if(!k&&!f)return run(()=>say(false,'I don’t know the chart “'+m[2]+'”. Name a market or a timeframe.'));if(k)spec.market=k;if(f)spec.frame=f;}
        return run(()=>preview(env,{spec,notes:[],base:null}));}}
    if(s.asking&&live){
      if(NO.test(q)&&!WITHOUT.test(q))return run(()=>{s.asking=null;return say(true,'Dropped it. Nothing was drawn.');});
      const a=answer(env,s,q);
      if(a?.text)return run(()=>say(false,a.text));
      if(a)return run(()=>{const k=s.asking;k.asks.shift();if(!k.spec.items.length&&!k.asks.length){s.asking=null;return say(false,'Then there is nothing left to draw.');}return begin(env,{spec:k.spec,asks:k.asks,notes:k.notes});});
      if(YES.test(q))return run(()=>say(false,'Nothing to approve yet. '+s.asking.asks[0].text));
    }
    // other talk since the preview: the plan still waits. Its own word draws it; a bare “yes” is asked about first
    if(s.draft&&!live&&t-s.at<HOUR*1.5&&!others?.asked?.()){
      if(/^(?:approve|apply)(?: (?:the )?plan)?[.! ]*$/.test(q)){s.near=true;return turn(text,env,others);}
      if(/^(?:yes|ok(?:ay)?|do it|go ahead|yes do it)[.! ]*$/.test(q))return run(()=>{s.near=true;return say(false,'The plan from before is still waiting, and nothing from it is drawn. Say “approve” to go ahead, or “cancel”.');});
      if(/^(?:cancel|(?:cancel|drop|discard) (?:the )?(?:plan|preview))[.! ]*$/.test(q))return run(()=>{s.draft=null;s.past=[];return say(true,'Dropped the plan. The chart is as it was.');});
    }
    if(s.draft&&live){
      if(ask&&YES.test(q.replace(/\?/g,'').trim()))return run(()=>say(false,'Not drawn yet. Say “approve” without a question to draw it.'));
      if(YES.test(q)){const d=s.draft;if(d.edit)return run(()=>applyEdit(env,d));if(d.mine)return run(()=>drawMine(env,d));if(d.alert)return /approve|alert/.test(q)?run(()=>setAlert(env,d)):run(()=>say(false,'Say “approve alert” to switch it on.'));return run(()=>approve(env,d));}
      if(s.draft.alert&&/^approve (?:the )?alert[.!]*$/.test(q)){const d=s.draft;return run(()=>setAlert(env,d));}
      if(NO.test(q)||REFUSE.test(q))return run(()=>{s.draft=null;s.past=[];return say(true,'Dropped the plan. The chart is as it was.');});
      if(/^(?:undo|undo (?:that|it|the|my|last|edit|change|composite| )+|go back|back|previous version|take that back)[.!]*$/.test(q))return run(()=>{const d=s.past.pop();if(!d)return say(false,'This is the first version of the plan. Say “cancel” to drop it.');s.draft=null;const old=s.past;return preview(env,{...d,said:['back to the version before'],after:undefined}).then(r=>{s.past=old;return r;});});
      if(!s.draft.edit&&!s.draft.mine&&/^(?:show|read|repeat|what(?:'s| is)(?: in)?)(?: me)? (?:the |my |that )?(?:plan|preview)(?: again)?[?.!]*$/.test(q))return run(async()=>preview(env,{...s.draft,after:undefined,said:null}).then(r=>r));
    }
    if(/^(?:undo|take (?:it|that) back|undo (?:it|that)|undo (?:only )?(?:your |my |the |that )?(?:last|latest) (?:change|edit|drawing|step|one|plan)(?: only)?|undo (?:the )?(?:plan|saturn drawing))[.!]*$/.test(q)&&(live||/plan|last|latest|saturn/.test(q)&&(recall(env),current(s)))&&(s.paused||(recall(env),current(s))))return run(()=>undo(env,false));
    if(/^(?:remove|clear|delete|take off|undo) (?:all|everything)(?: (?:of )?(?:what )?(?:you|your|saturn'?s?)(?: (?:drew|drawings?|added|did|put on|plan))?)(?: from the plan)?[.!]*$/.test(q)&&(recall(env),current(s)))return run(()=>undo(env,true));
    if(live&&!s.draft&&!s.asking&&/^(?:approve|apply)(?: (?:it|that|this|the plan|plan|drawing))?[.! ]*$/.test(q))return run(()=>say(false,'Nothing is waiting for approval.'));
    // one of Saturn's own drawings, by name
    if((!s.draft||s.draft.edit||s.draft.mine)&&!s.asking&&!s.paused){const a=drawnAsk(raw,env.chartState()?.market);
      if(a&&(recall(env),current(s))){const c=current(s),st=env.chartState?.(),P=pieces(c);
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
      if(x)return run(()=>x.ask?say(false,x.ask+' The plan is unchanged.'):preview(env,{spec:x.spec,said:x.said,notes:[],after:s.draft||undefined,base:s.draft?s.draft.base:active.applied||null}));
    }
    const single=SINGLE.test(raw)&&parse(raw,{min:1});
    if(single&&single.spec.items.length===1){s.draft=null;s.past=[];s.asking=null;return run(()=>begin(env,single));}
    const r=parse(raw);
    if(!r||yields(raw,r,others)||simple(r)&&!others)return null;
    s.draft=null;s.past=[];s.asking=null;
    return run(()=>begin(env,r));
  }
  const HOW={mtf:'The rule: the invalidation is the swing whose break by a close would turn that timeframe; the zones follow the same rule as a demand or supply zone.',day:'It is the highest and lowest price of the day’s closed candles.',week:'It is the highest and lowest price of the week’s closed candles.',session:'It is the highest and lowest price inside the session’s own local hours.',zone:'The rule: the last candle against the move before a push of at least 1.5 average ranges that closes past the five candles before it, and no close through it since.',sr:'The rule: at least two turning points within half an average candle of each other.',trend:'The rule: a line through two turning points with no close beyond it; more touches and a later touch win.',fib:'The rule: the last swing of at least three average candle ranges.',range:'It holds the whole wicks.',ma:'It is worked out from closed candles.',ind:'It is the chart’s own indicator.',signal:'The rule: one average closes on the other side of the other'+', and the RSI filter, when there is one, is read on the same closed candle.',confluence:'The rule: levels of different parts within a third of an average candle.'};
  // A retained level keeps the context it was drawn in. Recalled drawings
  // without that evidence need a new reading before they can supply an alert.
  function alertFor(a,what){const T=lex(normal(what)),P=(a.work?.parts||[]).concat(a.applied?a.applied.have:[]),L=[];
    for(const p of P){const kind=p.it?.kind||p.kind;if(!T.some(x=>x.t===kind||x.t==='period'&&['day','week'].includes(kind)||x.t==='session'&&kind==='session'))continue;
      const source=a.work?.source||p.source;
      for(const x of p.levels||[])L.push({...x,source});
      if(!p.levels)for(const v of p.stored||[]){const d=typeof v==='string'?JSON.parse(v):v;if(d.type==='hr')L.push({source,name:p.title,price:d.p1});if(d.type==='r'&&kind==='zone')L.push({source,name:p.title,edge:/demand/.test(p.title)?Math.max(d.p1,d.p2):Math.min(d.p1,d.p2)});}}
    const want=/\bhigh\b/.test(what)?/high/i:/\blow\b/.test(what)?/low/i:/supply/.test(what)?/supply/:/demand/.test(what)?/demand/:null,F=want?L.filter(x=>want.test(x.name)):L;
    if(!L.length)return null;const G=F.length?F:L;if(G.length>1)return {text:'Which one: '+G.slice(0,4).map(x=>x.name).join(', ')+'?'};return {source:G[0].source,name:G[0].name,price:G[0].edge??G[0].price,want:a.work?.want||a.applied?.want};}
  function alertDraft(env,s,r){
    const chart=previewChart(env);
    if(!chart||chart.st.market!==r.want.market||chart.st.frame!==r.want.frame)return changedChart();
    if(!r.source||r.source.panel!==chart.st.activeChart||r.source.frame!==chart.st.frame||r.source.closed!==chart.bars.at(-1).time)return changedChart();
    if(chart.replay||r.source.replay)return say(false,'Leave replay and preview the live level before setting an alert.');
    s.draft={chart:chart.key,alert:r,spec:current(s)?.spec||s.draft?.spec,at:env.now()};s.near=true;s.at=env.now();
    return say(true,'Alert ready, not on yet: '+r.want.market.toUpperCase()+' at '+r.price+', the '+r.name+'. It draws a line that tells you when price crosses it. Say “approve alert” to switch it on.');}
  async function setAlert(env,d){
    const s=state(env);
    if(s.draft!==d)return say(false,'That alert changed. Ask for it again.');
    if(!confirmChart(env,s,d))return changedChart();
    const r=await env.desk({do:'shapes',k:d.alert.want.market,add:[{type:'h',price:d.alert.price,alert:true}],drop:[]});if(r.added.length!==1)return say(false,'The alert line did not appear. Nothing is on.');
    s.draft=null;s.done.push({want:d.alert.want,spec:current(s)?.spec||d.spec,have:(current(s)?.have||[]).concat({title:'the alert at the '+d.alert.name,kind:'alert',shapes:[],inds:[],stored:r.added,key:'alert'+d.alert.price}),at:env.now(),linked:!!current(s)});keep(env);return say(true,'The alert is on at '+d.alert.price+'. It works while this page is open.');}
  async function ladder(env,a){const st=env.chartState(),k=a.spec.market||st.market,L=[];for(const f of ['1d','4h','1h','15m']){const B=(await rows(env,k,f,400)).filter(b=>b.time+FRAME_SEC[f]<=env.now()/1000);if(B.length<60){L.push([f,'unclear','not enough candles']);continue;}const x=structure(B);L.push([f,x.way,x.why]);}
    const W=L.map(x=>x[1]),up=W.filter(x=>x==='up').length,down=W.filter(x=>x==='down').length;
    return say(true,k.toUpperCase()+' by its closed swings:\n'+L.map(([f,w,y])=>'• '+flabel(f)+': '+w+' ('+y+')').join('\n')+'\n'+(up===4||down===4?'All four agree.':up>=3||down>=3?'Three of four agree.':'They do not agree.')+' This is a reading of structure, not a tested edge.');}
  // another feature took the conversation: a bare “yes” is no longer about the plan
  const release=env=>{const s=STATE.get(env);if(s)s.near=false;};
  // a new conversation: nothing waits any more
  const drop=env=>{const s=STATE.get(env);if(s){s.near=false;s.draft=null;s.pick=null;s.asking=null;}};
  // a plan written by another reader (assets/saturn-strategy.js): previewed like any other, drawn only after “approve”
  const propose=(env,spec,notes=[])=>{const s=state(env);if(s.paused||s.busy)return Promise.resolve(say(false,'Finish the current plan first.'));s.draft=null;s.past=[];s.asking=null;return preview(env,{spec,notes,base:null});};
  const api={pieces,picker,choose,drawnAsk,toolAsk,priceAsk,propose,normal,lex,parse,title,revise,zones,levels,trends,swings,structure,crossings,average,wilder,trueRange,solve,script,turn,release,drop};
  root.AureumSaturnPlanner=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
