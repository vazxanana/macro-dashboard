/* Saturn's indicator maker: "make an indicator that ..." in plain words becomes a small chart script of the reader's own. The request is
   read by a strict grammar that must use every word; what is left over, missing or ambiguous is asked about or refused, never guessed.
   Preview first (the maths in words and the script), applied only after "approve", editable in words, "undo" takes it back.
   Display only: a script never places, changes or refuses an order. The pure parts run in tests without a page. */
(function(root){
  'use strict';
  const COLS={red:'color.red',green:'color.green',blue:'color.blue',orange:'color.orange',purple:'color.purple',yellow:'color.yellow',white:'color.white',black:'color.black',gray:'color.gray',grey:'color.gray'};
  const NUMW={two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,fifteen:15,twenty:20,thirty:30,fifty:50,hundred:100};
  const AVG={ema:'ema',sma:'sma',wma:'wma',hma:'hma',rma:'rma',vwma:'vwma'};
  const AVGNAME={ema:'exponential moving average',sma:'simple moving average',wma:'weighted moving average',hma:'Hull moving average',rma:'Wilder moving average',vwma:'volume-weighted moving average'};
  const SRC={close:'close',open:'open',high:'high',low:'low',hl2:'hl2',hlc3:'hlc3',ohlc4:'ohlc4',volume:'volume'};

  // one noun shared by several lengths: written out in full, only where a number cannot be a level ("above 30 and 50 sma" stays as it is)
  const NOUN='(ema|sma|wma|hma|rsi|atr|(?:(?:candle|bar|period)[ -])?(?:high|low)s)',LIST='(\\d+(?:(?: ?, ?| and | & )\\d+)+)';
  function shared(q){
    const nums=l=>l.match(/\d+/g),one=n=>/s$/.test(n)&&/high|low/.test(n)?(/high/.test(n)?'candle high':'candle low'):n;
    q=q.replace(new RegExp('(^|\\b(?:between|of|the|both|plot|plots|show|shows) )'+LIST+'[ -]+'+NOUN+'(?![a-z])(?! \\d)','g'),(all,before,list,noun)=>before+nums(list).map(n=>n+' '+one(noun)).join(' and '));
    return q.replace(new RegExp('\\b(ema|sma|wma|hma)s? '+LIST+'(?![\\d.])(?! ?(?:ema|sma|wma|hma|rsi|atr|x\\b|times|%))','g'),(all,noun,list)=>nums(list).map(n=>noun+' '+n).join(' and '));
  }
  function normal(text){
    let q=String(text||'').toLowerCase().replace(/[’‘`´]/g,"'").replace(/[“”"]/g,' ').replace(/\s+/g,' ').trim().replace(/[.!]+$/,'');
    q=q.replace(/\b(?:mak|maek|mke|amke)\b/g,'make').replace(/\b(?:creat|craete|cretae)\b/g,'create').replace(/\b(?:bulid|biuld)\b/g,'build')
      .replace(/\b(?:indcator|indicater|indicatr|inidcator|indiactor|indictor)(s?)\b/g,'indicator$1').replace(/(\d)x\b/g,'$1 x').replace(/\bhull (?:ma|moving average)\b/g,'hma').replace(/\bbollinger'?s?\b|\bbb bands?\b/g,m=>/band/.test(m)?'bollinger bands':'bollinger');
    q=q.replace(/\b(?:exponential moving averages?|exponential averages?|emas)\b/g,'ema').replace(/\b(?:simple moving averages?|simple averages?|smas)\b/g,'sma')
      .replace(/\bweighted moving average\b/g,'wma').replace(/\bhull moving average\b/g,'hma').replace(/\brelative strength index\b/g,'rsi').replace(/\baverage true range\b/g,'atr')
      .replace(/(\d)(?:st|nd|rd|th)\b/g,'$1').replace(/(\d)[- ]?(?:period|bar|candle)s?\b(?=[ -]?(?:ema|sma|wma|hma|rma|vwma|rsi|average|moving|high|low))/g,'$1 ').replace(/\b(rsi|atr|ema|sma|wma|hma|rma|vwma) ?\( ?(\d+) ?\)/g,'$1 $2')
      .replace(/\b(ema|sma|wma|hma|rsi|atr)(\d+)\b/g,'$1 $2').replace(/\b(?:two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|fifty|hundred)\b/g,w=>NUMW[w]);
    q=shared(q);
    return q.replace(/(>=|<=|>|<|\+|\*|\/|%)/g,' $1 ').replace(/ - /g,' minus ').replace(/[,;:]/g,' , ').replace(/\s+/g,' ').trim();
  }
  class Ask extends Error{}
  const ask=m=>{throw new Ask(m);};

  // ---------------------------------------------------------------- the grammar
  function reader(tokens){
    let i=0;const assumed=[];
    const peek=(k=0)=>tokens[i+k]||'';
    const at=re=>{const m=new RegExp('^(?:'+re+')(?= |$)').exec(tokens.slice(i).join(' '));return m?m:null;};
    const eat=re=>{const m=at(re);if(!m)return null;i+=m[0]?m[0].split(' ').length:0;return m;};
    const num=()=>/^\d+(?:\.\d+)?$/.test(peek())?+tokens[i++]:null;
    const len=(v,what,max=1000)=>{if(!(v>=2&&v<=max&&v%1===0))ask(what+' needs a whole length from 2 to '+max+', not '+v+'.');return v;};
    const unitCheck=()=>{if(at('(?:days?|weeks?|months?|hours?|minutes?)(?: (?:ema|sma|wma|hma|moving|average|rsi|atr|high|low))'))ask('Lengths here are counted in candles of the chart you are on, not '+peek()+'s. Give me a number of candles.');};
    const bollinger=()=>{
      let n=null,k=null,m;const l=eat('(?:with )?(?:length|period)(?: of)? (\\d+)')||eat('(\\d+)(?: period| candle)?(?! (?:standard )?(?:deviations?|stdevs?))');if(l)n=+l[1];
      if((m=eat('(?:, )?(?:(?:with|and) )?(\\d+(?:\\.\\d+)?) (?:standard )?(?:deviations?|stdevs?)')))k=+m[1];
      if(n==null){n=20;assumed.push('Bollinger length 20 (the usual one; you gave none).');}if(k==null){k=2;assumed.push('2 standard deviations (the usual width; you gave none).');}
      if(!(k>0&&k<=20))ask('The band width should be above 0 and at most 20.');return [len(n,'Bollinger',500),k];};
    const RAW='(close|open|high|low|hl2|hlc3|ohlc4|volume)(?: prices?)?',OPS='(plus|\\+|minus|times|x|\\*|multiplied by|\\/|divided by)';
    // what an average or RSI is taken of: a price, a candle size, another indicator, or "high minus low" (the whole of it, never just the first word)
    const ofSource=()=>{
      let m=eat('(?:of|on) (?:the )?'+RAW);
      if(m){
        const first=m[1],op=at(OPS);if(!op)return first;
        const after=tokens.slice(i+op[0].split(' ').length).join(' ');
        if(/^(?:the )?(?:ema|sma|wma|hma|rma|vwma|rsi|\d+(?:\.\d+)?(?: period| candle)? (?:ema|sma|wma|hma|rma|vwma|rsi))(?= |$)/.test(after))return first;
        const save=i;eat(OPS);const second=eat('(?:the )?'+RAW);
        if(second&&/^(?:minus|plus|\+)$/.test(op[0])&&!at(OPS))return {k:'op',op:op[0]==='minus'?'sub':'add',a:{k:'src',src:first},b:{k:'src',src:second[1]}};
        i=save;ask('Is the average taken of the whole of “'+first+' '+tokens.slice(i).join(' ')+'”, or of '+first+' alone and then worked out with the rest? Say it as two parts.');
      }
      if(eat('(?:of|on) (?:the )?(?:candle|bar) (?:range|size)s?'))return {k:'range'};
      if(at('(?:of|on) (?:the )?(?:(?:\\d+ )?(?:period |candle )?(?:ema|sma|wma|hma|rma|vwma|rsi|atr))')){eat('of|on');return primary(null);}
      return null;
    };
    function primary(ctx){
      eat('(?:the|a|an|its own)');
      if(eat('(?:previous|prior|last)(?= (?:candle|bar)\'?s? )')){eat('(?:candle|bar)\'?s?');const x=primary(ctx);return {k:'prev',x};}
      if(eat('previous|prior'))return {k:'prev',x:primary(ctx)};
      let m;
      if(eat('(?:difference|spread|gap) between'))return pairOf('sub','and');
      if(eat('ratio of'))return pairOf('div','to|and');
      if(eat('(?:average|mean|midpoint) (?:of|between)(?! (?:the )?last)')){const p=pairOf('add','and');return {k:'op',op:'div',a:p,b:{k:'num',v:2,fixed:true}};}
      if(eat('twice'))return {k:'op',op:'mul',a:{k:'num',v:2},b:primary(ctx)};
      if(eat('double'))return {k:'op',op:'mul',a:{k:'num',v:2},b:primary(ctx)};
      if(eat('half'))return {k:'op',op:'mul',a:{k:'num',v:0.5,fixed:true},b:primary(ctx)};
      if((m=eat('(highest|lowest)(?: (high|low|close|open))?(?: (?:of|in|over|from))?(?: the)?(?: (?:last|past|previous|prior))? (\\d+)(?: (?:candles?|bars?))?')))
        return {k:m[1]==='highest'?'highest':'lowest',src:m[2]||(m[1]==='highest'?'high':'low'),n:len(+m[3],'The '+m[1])};
      if((m=eat('(\\d+)(?: (?:candle|bar|period))? (high|low)')))return {k:m[2]==='high'?'highest':'lowest',src:m[2],n:len(+m[1],'The '+m[2])};
      if(/^\d/.test(peek())){
        const v=num();unitCheck();
        if((m=eat('(?:period |candle |bar )?(ema|sma|wma|hma|rma|vwma)')))return {k:'ma',type:m[1],n:len(v,m[1].toUpperCase()),src:ofSource()||'close'};
        if(eat('(?:period )?rsi'))return {k:'rsi',n:len(v,'RSI',200),src:ofSource()||'close'};
        if(eat('(?:period|candle|bar) atr'))return {k:'atr',n:len(v,'ATR',200)};
        if(eat('atr')){
          if(v>=5)ask('Do you mean an ATR of length '+v+' (say “atr '+v+'”) or '+v+' times the ATR (say “'+v+' times atr”)?');
          assumed.push('“'+v+' ATR” read as '+v+' × ATR 14 (the usual length).');return {k:'op',op:'mul',a:{k:'num',v},b:{k:'atr',n:14}};}
        if(at('(?:period |candle |bar )?(?:moving )?average(?! (?:of )?volume)')&&ctx!=='volume')ask('Which average: simple (SMA) or exponential (EMA)?');
        if(eat('(?:period |candle |bar )?(?:average )?volume(?: average)?'))return {k:'ma',type:'sma',n:len(v,'The volume average'),src:'volume'};
        if(ctx==='volume'&&eat('(?:period |candle |bar )?(?:moving )?average'))return {k:'ma',type:'sma',n:len(v,'The average'),src:ctx};
        return {k:'num',v};
      }
      unitCheck();
      if((m=eat('average (candle range|body|candle body)s?(?: (?:of|over)(?: the)?(?: last)? (\\d+)(?: (?:candles?|bars?))?)?'))){
        if(!m[2])ask('The average over how many candles?');return {k:'ma',type:'sma',n:len(+m[2],'The average'),src:{k:/range/.test(m[1])?'range':'body'}};}
      if((m=eat('(?:(upper|lower|middle) )?(?:bollinger(?: band)?s?|bb)(?: (?:band|line))?'))){
        if(!m[1])ask('Which Bollinger line: upper, middle or lower?');const [n,k]=bollinger();return {k:'bb',band:m[1],n,mult:k};}
      if((m=eat('(upper|lower) donchian(?: (?:channel|band|line))?(?: (\\d+))?'))){if(!m[2])ask('A Donchian channel of how many candles?');return {k:m[1]==='upper'?'highest':'lowest',src:m[1]==='upper'?'high':'low',n:len(+m[2],'The channel')};}
      if(eat('vwap')){assumed.push('VWAP of hlc3 × volume, starting again each day at 00:00 UTC.');return {k:'vwap'};}
      if((m=eat('(?:stochastic|stoch)(?: oscillator)?(?: %?k)?(?: (\\d+)(?: ,)? (\\d+)(?: ,)? (\\d+))?'))){
        if(!m[1])ask('Stochastic needs its three numbers, for example “stochastic 14 3 3”.');
        return {k:'stoch',n:len(+m[1],'Stochastic'),smooth:+m[2]>=1&&+m[2]<=100?+m[2]:ask('The %K smoothing runs from 1 to 100.'),d:+m[3]>=1&&+m[3]<=100?+m[3]:ask('The %D smoothing runs from 1 to 100.')};}
      if((m=eat('(?:(\\d+)(?: period)? )?cci(?: (\\d+))?'))){if(m[1]&&m[2])ask('Which number is the CCI length?');let n=+(m[1]||m[2]||0);if(!n){n=20;assumed.push('CCI length 20 (the usual one; you gave none).');}return {k:'cci',n:len(n,'CCI',500)};}
      if((m=eat('(ema|sma|wma|hma|rma|vwma)'))){let n=num(),src=ofSource();if(n==null){const l=eat('(?:with )?(?:length|period)(?: of)? (\\d+)');if(l)n=+l[1];}if(n==null)ask('What length should the '+m[1].toUpperCase()+' be?');return {k:'ma',type:m[1],n:len(n,m[1].toUpperCase()),src:src||ofSource()||'close'};}
      if((m=eat('(rsi|atr)'))){let n=num();if(n==null){const l=eat('(?:with )?(?:length|period)(?: of)? (\\d+)');if(l)n=+l[1];}if(n==null){n=14;assumed.push(m[1].toUpperCase()+' length 14 (the usual one; you gave none).');}const src=m[1]==='rsi'?ofSource():null;return m[1]==='rsi'?{k:'rsi',n:len(n,'RSI',200),src:src||'close'}:{k:'atr',n:len(n,'ATR',200)};}
      if((m=eat('average volume|volume average'))){const l=eat('(?:over|of)(?: the)?(?: last)? (\\d+)(?: (?:candles?|bars?))?');if(!l)ask('The average volume of how many candles?');return {k:'ma',type:'sma',n:len(+l[1],'The volume average'),src:'volume'};}
      if(ctx==='volume'&&(m=eat('(?:average|mean)(?: (?:of|over)(?: the)?(?: last)? (\\d+)(?: (?:candles?|bars?))?)?'))){if(!m[1])ask('The average of how many candles?');return {k:'ma',type:'sma',n:len(+m[1],'The average'),src:ctx};}
      if(ctx&&eat('(?:its )?(?:usual|normal)(?: level)?'))ask('“Usual” needs a number of candles. Say for example “twice the 20 average volume”.');
      if(ctx&&at('(?:average|mean)'))ask('Which average and length? For example “20 SMA” or “50 EMA”.');
      if(eat('(?:moving )?average'))ask('Which average and length? For example “20 SMA” or “50 EMA”.');
      if(eat('(?:candle|bar) (?:range|size)|range of (?:the|each) candle'))return {k:'range'};
      if(eat('(?:candle |bar )?body(?: size)?'))return {k:'body'};
      if((m=eat('(?:closing |close )?price|closing|close|open|high|low|volume|hl2|hlc3|ohlc4|candle')))
        return {k:'src',src:/price|closing|candle/.test(m[0])?'close':m[0]};
      return null;
    }
    function need(ctx){const x=primary(ctx);if(!x)ask(i<tokens.length?'I don’t know “'+tokens.slice(i,i+4).join(' ')+'”.':'Something is missing at the end.');return x;}
    function pairOf(op,join){
      const a=need();if(!eat(join))ask('I need two things to compare, joined by “and”.');const before=assumed.length,b=need();
      const made=x=>x.k!=='num'&&x.k!=='src';
      if(a.k==='num'&&b.k!=='src'||b.k==='num'&&made(a)&&!(a.k==='rsi'&&assumed.slice(0,before).some(t=>/^RSI length/.test(t))))
        ask('Is '+(a.k==='num'?a.v:b.v)+' a length or a plain number? Say both in full, for example “between the 10 SMA and the 30 SMA”.');
      return {k:'op',op,a,b};}
    function term(ctx){let a=need(ctx);for(;;){if(eat('times|x|\\*|multiplied by'))a={k:'op',op:'mul',a,b:need(ctx)};else if(eat('(?:, )?(?:all )?(?:\\/|divided by)'))a={k:'op',op:'div',a,b:need(ctx)};else return a;}}
    function series(ctx){
      let a=term(ctx),mixed=false;
      for(;;){
        const m=eat('plus|\\+|minus');if(!m)return a;
        const before=a,from=i,b=term(ctx);
        if(before.k==='num'&&b.k==='ma')ask('Is '+before.v+' a length or a plain number? Say both in full, for example “the 9 EMA minus the 21 EMA”.');
        // "a minus b divided by c" is read two ways by people: ask, never pick
        if(b.k==='op'&&b.op==='div'&&b.b.k!=='num')ask('Do you mean ('+text(before)+' '+(m[0]==='minus'?'−':'+')+' '+text(b.a)+') ÷ '+text(b.b)+'? Say “the difference between … and …, divided by …” for that.');
        a={k:'op',op:m[0]==='minus'?'sub':'add',a,b};
      }
    }
    const WORDS='(?:(>=|at least|at or above)|(<=|at most|at or below)|(>|above|over|greater than|higher than|more than|bigger than)|(<|below|under|less than|lower than|smaller than))';
    const PRED='(?:(?:is|are|closes|closed|trades|stays) )?'+WORDS;
    // "goes, drops, breaks above" is the moment it happens, not every candle it stays there
    const EVENT='(?:goes|gets|moves|drops|falls|breaks|rises|climbs|dips|jumps|pops|(?:closes|comes) back)(?: (?:back|out))?(?: (?:down|up))? (?:(above|over)|(below|under))(?: (?:the|its))?';
    const BARS='(?: (?:candles?|bars?|patterns?))?';
    const PATTERN='(?:an? )?(?:(?:(bullish|bearish) )?(engulfing)'+BARS+'|(inside|outside) (?:bars?|candles?)|(doji)s?'+BARS+'|(\\d+) (?:(green|bullish|up)|(red|bearish|down)) (?:candles|bars) in a row)';
    function atom(prev){
      let a=null,m;
      if((m=eat(PATTERN))){
        if(m[2])return {t:'engulf',dir:m[1]||'either'};if(m[3])return {t:m[3]};
        if(m[4]){assumed.push('Doji read as a body no bigger than 10% of the candle’s whole range.');return {t:'doji'};}
        return {t:'run',dir:m[6]?'green':'red',n:len(+m[5],'A run',50)};}
      // "the ema 9 and 21 cross", "crosses of the ema 9 and ema 21"
      if((m=eat('(?:(?:the )?cross(?:es|overs?|ings?) (?:of|between) )?(?:the )?(ema|sma|wma|hma) (\\d+) and (?:the )?(?:(ema|sma|wma|hma) )?(\\d+)(?: (?:ema|sma|wma|hma))?(?: cross(?:es|overs?|ings?)?)'))){
        const ma=(t,n)=>({k:'ma',type:t,n:len(+n,t.toUpperCase()),src:'close'});return {t:'cross',dir:'any',a:ma(m[1],m[2]),b:ma(m[3]||m[1],m[4])};}
      if(prev&&(at(PRED)||at(EVENT)||at('(?:is )?(?:rising|falling)|cross(?:es|ing)?')))a=prev;else a=series();
      const ctx=a.k==='src'?a.src:null;
      if((m=eat('(?:(?:is|has) )?cross(?:es|ed|ing)?(?: back)?(?: (?:(above|over|up through)|(below|under|down through)))?(?: (?:the|its))?'))){
        const dir=m[1]?'up':m[2]?'down':'any';return {t:'cross',dir,a,b:series(ctx)};}
      if((m=eat(EVENT)))return {t:'cross',dir:m[1]?'up':'down',a,b:series(ctx)};
      if((m=eat('(?:is )?(rising|falling)(?: (?:for|over)(?: the)?(?: last)? (\\d+)(?: (?:candles?|bars?))?)?'))){
        const n=m[2]?+m[2]:1;if(!(n>=1&&n<=200))ask('Rising or falling over 1 to 200 candles.');return {t:m[1],a,n};}
      // "twice its average", "2 times the 20 average": the thing compared is the subject
      if((m=eat('(?:is )?(?:(twice|double)|(\\d+(?:\\.\\d+)?) (?:times|x))(?: (?:as (?:big|large|high) as|the size of))?'))){
        const k=m[1]?2:+m[2];eat('(?:its|the)');const b=series(ctx||'close');return {t:'cmp',op:'>',a,b:{k:'op',op:'mul',a:{k:'num',v:k},b},loose:'at least'};}
      if((m=eat(PRED))){
        const op=m[1]?'>=':m[2]?'<=':m[3]?'>':'<';
        let k=null;const t=eat('(?:(twice|double)|(\\d+(?:\\.\\d+)?) (?:times|x))');if(t)k=t[1]?2:+t[2];
        eat('its');let b=series(ctx);if(k!=null)b={k:'op',op:'mul',a:{k:'num',v:k},b};return {t:'cmp',op,a,b};}
      ask(i<tokens.length?'I don’t know what “'+tokens.slice(i,i+4).join(' ')+'” should be tested for.':'What should '+text(a)+' do: be above, below or cross something?');
    }
    function condition(){
      const list=[atom()];let join=null;
      for(;;){const save=i,m=eat('(?:, )?(and|or|but)(?: (?:also|when|if))?|,');if(!m)break;
        if(at('(?:with|in|as|on)\\b')){i=save;break;}
        const j=m[1]==='or'?'or':'and';if(join&&join!==j)ask('You mixed “and” with “or”. Which goes together? Tell me in two indicators or use only one of them.');join=j;list.push(atom(list.at(-1).a||null));}
      return {join:join||'and',list};
    }
    return {peek,at,eat,num,series,condition,len,ofSource,bollinger,PATTERN,assumed,done:()=>i>=tokens.length,rest:()=>tokens.slice(i).join(' '),pos:()=>i,go:p=>{i=p;}};
  }
  function body(tokens){
    const r=reader(tokens),spec={plots:[],cond:null,bands:null,levels:[],hist:false,color:null,pane:null};
    const lead=()=>{for(;;)if(!r.eat('(?:that |which |to )?(?:will |should )?(?:show|shows|showing|plot|plots|plotting|draw|draws|drawing|display|displays|mark|marks|marking|highlight|highlights|highlighting|signal|signals|flag|flags|track|tracks|calculate|calculates|give|gives|puts?)(?: me)?|that|which|to|for|of|with|,|me'))return;};
    lead();
    let m;
    const bare=()=>r.at('(?:(?:candles?|bars?) (?:that are |that form )?)?(?:'+r.PATTERN+')');
    if(r.at('(?:(?:yesterday|previous|last|prior|today)\'?s? (?:day|week|month|session)?\'?s? ?(?:high|low|open|close)|(?:the )?(?:(?:asian?|london|new york) (?:session|range)|(?:previous|prior|last) (?:day|week)|yesterday|todays?)\\b)'))
      ask('Day, week and session levels are drawn on the chart, not written as an indicator here. Say for example “mark yesterday’s high and low”.');
    if(/\bstoch(?:astic)?s? ?rsi\b/.test(tokens.join(' ')))ask('I can’t build a stochastic RSI yet. I can build an RSI, or a stochastic of price (“stochastic 14 3 3”).');
    if(/\bsqueeze\b/.test(tokens.join(' ')))ask('I can’t build a squeeze yet: it needs a rule for when the Bollinger lines sit inside the Keltner lines. I can draw either set on its own.');
    if(bare())spec.cond=r.condition();
    else if((m=r.eat('(?:the )?(?:bollinger(?: bands?)?|bb)(?! (?:upper|lower))'))){const [n,k]=r.bollinger();spec.bands={k,kind:'stdev',n,mid:{k:'ma',type:'sma',n,src:'close'}};}
    else if((m=r.eat('(?:the )?keltner(?: channels?| bands?)?(?: (\\d+))?(?: ema)?(?: (?:with )?(\\d+(?:\\.\\d+)?)(?: x| times)? atr)?'))){
      if(!m[1]||!m[2])ask('A Keltner channel needs its EMA length and width, for example “keltner channel 20 ema with 1.5 atr”.');
      const k=+m[2];if(!(k>0&&k<=20))ask('The band width should be above 0 and at most 20.');
      r.assumed.push('Keltner: EMA '+m[1]+' ± '+k+' × ATR 14.');spec.bands={k,kind:'atr',n:14,mid:{k:'ma',type:'ema',n:r.len(+m[1],'The channel',500),src:'close'}};}
    else if((m=r.eat('(?:the )?donchian(?: channels?| bands?)?(?: (\\d+))?'))){
      if(!m[1])ask('A Donchian channel of how many candles?');const n=r.len(+m[1],'The channel');
      const h={k:'highest',src:'high',n},l={k:'lowest',src:'low',n};r.assumed.push('Donchian: highest high, lowest low and their middle over '+n+' candles, this one included.');
      spec.plots.push(h,l,{k:'op',op:'div',a:{k:'op',op:'add',a:{...h},b:{...l}},b:{k:'num',v:2,fixed:true}});}
    else if(r.eat('(?:(?:an? )?(?:arrows?|dots?|marks?|signals?|markers?|triangles?) )?(?:(?:on |the )?(?:candles?|bars?) )?(?:when|where|if|whenever|every time)')){spec.cond=r.condition();}
    else if((m=r.eat('(?:the )?(?:(\\d+(?:\\.\\d+)?) (atr|standard deviations?|stdevs?|deviations?)) (?:bands?|channel|envelope) (?:around|about|on either side of)'))||
            (m=r.eat('(?:the )?(?:bands?|channel|envelope) (\\d+(?:\\.\\d+)?) (atr|standard deviations?|stdevs?|deviations?) (?:around|about|on either side of)'))){
      const k=+m[1];if(!(k>0&&k<=20))ask('The band width should be above 0 and at most 20.');
      const mid=r.series();if(typeOf(mid)!=='price')ask('Bands need a price line in the middle.');
      const kind=m[2]==='atr'?'atr':'stdev';let n=null;const l=r.eat('(?:with )?(?:an? )?(?:atr |deviation )?(?:length|period)(?: of)? (\\d+)|(?:with )?(?:an? )?atr (\\d+)');
      if(l)n=r.len(+(l[1]||l[2]),'The band',200);else{n=kind==='atr'?14:mid.n;if(!n)ask('Over how many candles should the deviation be measured?');r.assumed.push(kind==='atr'?'ATR length 14 (the usual one; you gave none).':'Deviation measured over the middle line’s own '+n+' candles.');}
      spec.bands={k,kind,n,mid};}
    else if(r.at('(?:the )?(?:bands?|channel|envelope)'))ask('How wide, and around what? For example “2 ATR bands around the EMA 20”.');
    else{
      if(r.eat('(?:a )?histogram of'))spec.hist=true;
      const start=r.pos();
      const PAIR='(?:(?:the )?cross(?:es|overs?|ings?) (?:of|between) .*|(?:the )?(?:ema|sma|wma|hma) \\d+ and (?:the )?(?:(?:ema|sma|wma|hma) )?\\d+(?: (?:ema|sma|wma|hma))? cross(?:es|overs?|ings?)?)';
      if(r.at(PAIR)||bare()){spec.cond=r.condition();}
      else{
      const first=r.series();
      if(r.at('(?:cross(?:es|overs?|ings?)? (?:of|between)|(?:is|are|goes|gets|closes|crosses|crossing|cross|rising|falling|twice|double|above|below|over|under|at least|at most|greater|less|higher|lower|more|drops|falls|breaks|rises|climbs|dips|jumps|pops|moves|comes|at or)|>|<|>=|<=|(?:\\d+(?:\\.\\d+)? (?:times|x)))')){r.go(start);spec.cond=r.condition();}
      else{spec.plots.push(first);
        if(first.k==='stoch')spec.plots.push({...first,line:'d'});while(r.at('(?:(?:, )?and|,)(?! (?:(?:with|in|as|on) |(?:a )?(?:lines?|levels?)\\b))')){r.eat('(?:, )?and|,');spec.plots.push(r.series());}}
      }
    }
    for(;;){
      r.eat(',');r.eat('and');
      if((m=r.eat('(?:with )?(?:an? )?(?:horizontal )?(?:reference )?(?:lines?|levels?) (?:drawn )?at (?:\\+ )?(-?\\d+(?:\\.\\d+)?)(?:(?: ,)?(?: and)? (?:\\+ )?(-?\\d+(?:\\.\\d+)?))?(?: ,)?(?:(?: and)? (?:\\+ )?(-?\\d+(?:\\.\\d+)?))?'))){spec.levels.push(...m.slice(1).filter(x=>x!=null).map(Number));continue;}
      if((m=r.eat('with (?:\\+ )?(-?\\d+) and (?:\\+ )?(-?\\d+) (?:lines|levels)'))){spec.levels.push(+m[1],+m[2]);continue;}
      if(r.eat('(?:drawn )?as a histogram')){spec.hist=true;continue;}
      if((m=r.eat('(?:coloured |colored )?in (red|green|blue|orange|purple|yellow|white|black|gr[ae]y)|(?:coloured|colored) (red|green|blue|orange|purple|yellow|white|black|gr[ae]y)'))){spec.color=m[1]||m[2];continue;}
      if(r.eat('(?:in|on) (?:its|a) (?:own|separate) (?:pane|panel|window)|below the chart')){spec.pane=true;continue;}
      if(r.eat('on (?:the )?(?:price )?(?:chart|candles)')){spec.pane=false;continue;}
      break;
    }
    if(!r.done())ask('I could not place “'+r.rest()+'”.');
    return {spec,assumed:r.assumed};
  }
  // ---------------------------------------------------------------- meaning checks
  function typeOf(x){
    if(x.k==='num')return 'num';if(x.k==='src')return x.src==='volume'?'volume':'price';if(x.k==='rsi')return typeof x.src==='object'||x.src!=='volume'?'osc':'bad';if(x.k==='atr'||x.k==='range'||x.k==='body')return 'range';
    if(x.k==='ma')return typeof x.src==='object'?typeOf(x.src):x.src==='volume'?'volume':'price';
    if(x.k==='bb'||x.k==='vwap')return 'price';if(x.k==='stoch'||x.k==='cci')return 'osc';if(x.k==='highest'||x.k==='lowest')return 'price';if(x.k==='prev')return typeOf(x.x);
    const a=typeOf(x.a),b=typeOf(x.b);
    if(x.op==='mul')return a==='num'?b:b==='num'?a:'mixed';
    if(x.op==='div')return b==='num'?a:a==='num'?'mixed':'ratio';
    if(a===b)return x.op==='sub'&&a==='price'?'range':a;
    if(a==='num')return b;if(b==='num')return a;
    if([a,b].every(t=>t==='price'||t==='range'))return 'price';
    return 'bad';
  }
  const comparable=(a,b)=>a==='num'||b==='num'||a===b||a==='mixed'||b==='mixed';
  function check(spec){
    const all=spec.plots.concat(spec.bands?[spec.bands.mid]:[],(spec.cond?.list||[]).flatMap(c=>[c.a,c.b].filter(Boolean)));
    if(all.some(x=>typeOf(x)==='bad'))ask('That adds or subtracts things on different scales (for example price and volume), which has no meaning.');
    for(const c of spec.cond?.list||[])if(c.b){const a=typeOf(c.a),b=typeOf(c.b);if(!comparable(a,b))ask('“'+text(c.a)+'” and “'+text(c.b)+'” are on different scales, so comparing them means nothing. What did you mean?');if(a==='num'&&b==='num')ask('That compares two fixed numbers.');}
    // "rsi below 30 and above 70" would never mark anything: the words meant something else
    if(spec.cond?.join==='and'){const F=spec.cond.list.filter(c=>c.t==='cmp'&&c.b.k==='num');
      for(const x of F)for(const y of F)if(x.op[0]==='>'&&y.op[0]==='<'&&text(x.a)===text(y.a)&&(x.b.v>y.b.v||x.b.v===y.b.v&&(x.op==='>'||y.op==='<')))ask(text(x.a)+' can’t be above '+x.b.v+' and below '+y.b.v+' at once. Did you mean “or”?');}
    if(spec.plots.length){const T=[...new Set(spec.plots.map(typeOf))];if(T.includes('num'))ask('A fixed number is a level, not an indicator. Say “with a line at …”.');if(T.length>1)ask('Those are on different scales and can’t share one pane. Ask for two indicators.');}
    if(spec.cond&&(spec.levels.length||spec.hist||spec.pane===true))ask('Marks go on the candles; they can’t also be a histogram, levels or a pane of their own.');
    const overlay=spec.cond||spec.bands?true:typeOf(spec.plots[0])==='price';
    if(spec.pane===false&&!overlay)ask('That is not on the price scale, so it needs its own pane.');
    if(spec.pane===true&&spec.bands)ask('Bands belong on the price chart.');
    return spec;
  }
  // ---------------------------------------------------------------- words back
  const PREC={add:1,sub:1,mul:2,div:2};
  const ofText=src=>typeof src==='object'?' of '+(src.k==='op'?'('+text(src)+')':text(src)):src==='close'?'':' of '+src;
  function text(x){
    switch(x.k){
      case 'num':return String(x.v);
      case 'src':return x.src==='volume'?'volume':x.src;
      case 'ma':return x.type.toUpperCase()+' '+x.n+ofText(x.src);
      case 'rsi':return 'RSI '+x.n+ofText(x.src);
      case 'bb':return 'the '+x.band+' Bollinger line ('+x.n+', '+x.mult+')';
      case 'vwap':return 'VWAP';
      case 'stoch':return 'Stochastic %'+(x.line==='d'?'D':'K')+' ('+x.n+', '+x.smooth+', '+x.d+')';
      case 'cci':return 'CCI '+x.n;
      case 'atr':return 'ATR '+x.n;
      case 'range':return 'the candle range (high − low)';
      case 'body':return 'the candle body';
      case 'highest':case 'lowest':return 'the '+x.k+' '+x.src+' of '+x.n+' candles';
      case 'prev':return 'the previous '+text(x.x).replace(/^the /,'');
      default:{const w=c=>c.k==='op'&&PREC[c.op]<PREC[x.op]?'('+text(c)+')':text(c);return w(x.a)+' '+{add:'+',sub:'−',mul:'×',div:'÷'}[x.op]+' '+(x.b.k==='op'&&PREC[x.b.op]<=PREC[x.op]?'('+text(x.b)+')':text(x.b));}
    }
  }
  // inside a test, "the highest of 20" means the 20 before this candle: a candle can never close above a high that includes its own
  const excl=(x)=>x.k==='highest'||x.k==='lowest'?{k:'prev',x:{...x}}:x.k==='op'?{...x,a:excl(x.a),b:excl(x.b)}:x;
  const sides=c=>({...c,a:c.a,b:c.b&&excl(c.b)});
  function pine(x){
    switch(x.k){
      case 'num':return String(x.v);
      case 'src':return SRC[x.src];
      case 'ma':return 'ta.'+AVG[x.type]+'('+SRC[x.src]+', '+x.n+')';
      case 'rsi':return 'ta.rsi('+SRC[x.src]+', '+x.n+')';
      case 'vwap':return 'ta.vwap(hlc3)';
      case 'cci':return 'ta.cci(hlc3, '+x.n+')';
      case 'atr':return 'ta.atr('+x.n+')';
      case 'range':return '(high - low)';
      case 'body':return 'math.abs(close - open)';
      case 'highest':case 'lowest':return 'ta.'+x.k+'('+SRC[x.src]+', '+x.n+')';
      case 'prev':return 'nz('+'v_PREV'+')';
      default:return '('+pine(x.a)+' '+{add:'+',sub:'-',mul:'*',div:'/'}[x.op]+' '+pine(x.b)+')';
    }
  }
  function build(spec){
    const lines=[],seen=new Map();let n=0;
    // every series gets its own line, so history can be read from it and each is computed on every candle
    const emit=x=>{
      let e;
      if(x.k==='num')return String(x.v);
      if(x.k==='prev'){e=emit(x.x)+'[1]';}
      else if(x.k==='op'){e=emit(x.a)+' '+{add:'+',sub:'-',mul:'*',div:'/'}[x.op]+' '+emit(x.b);}
      else if((x.k==='ma'||x.k==='rsi')&&typeof x.src==='object')e='ta.'+(x.k==='rsi'?'rsi':AVG[x.type])+'('+emit(x.src)+', '+x.n+')';
      else if(x.k==='bb'){const m=emit({k:'ma',type:'sma',n:x.n,src:'close'});if(x.band==='middle')return m;const d=emit({k:'stdev',n:x.n});e=m+(x.band==='upper'?' + ':' - ')+x.mult+' * '+d;}
      else if(x.k==='stdev')e='ta.stdev(close, '+x.n+')';
      else if(x.k==='stoch'){const raw=emit({k:'rawstoch',n:x.n}),k=x.smooth>1?emit({k:'smooth',of:raw,n:x.smooth}):raw;if(x.line!=='d')return k;e='ta.sma('+k+', '+x.d+')';}
      else if(x.k==='rawstoch')e='ta.stoch(close, high, low, '+x.n+')';
      else if(x.k==='smooth')e='ta.sma('+x.of+', '+x.n+')';
      else e=pine(x);
      if(!seen.has(e)){const v='s'+(++n);seen.set(e,v);lines.push(v+' = '+e);}
      return seen.get(e);
    };
    const col=spec.color?COLS[spec.color]:null,CYCLE=['color.orange','color.blue','color.purple','color.green','color.red'],out=[];
    const q=s=>s.replace(/["\\\n]/g,' ').replace(/−/g,'-').replace(/×/g,'x').replace(/÷/g,'/').slice(0,60);
    let overlay=true;
    if(spec.cond){
      const parts=spec.cond.list.map(c=>{
        const up='close > open',dn='close < open';
        if(c.t==='engulf'){const bull='close > open and close[1] < open[1] and open <= close[1] and close >= open[1]',bear='close < open and close[1] > open[1] and open >= close[1] and close <= open[1]';
          return c.dir==='bullish'?'('+bull+')':c.dir==='bearish'?'('+bear+')':'(('+bull+') or ('+bear+'))';}
        if(c.t==='inside')return '(high < high[1] and low > low[1])';
        if(c.t==='outside')return '(high > high[1] and low < low[1])';
        if(c.t==='doji')return '(high > low and math.abs(close - open) <= 0.1 * (high - low))';
        if(c.t==='run')return '('+Array.from({length:c.n},(_,k)=>(k?(c.dir==='green'?'close['+k+'] > open['+k+']':'close['+k+'] < open['+k+']'):c.dir==='green'?up:dn)).join(' and ')+')';
        const s=sides(c),a=emit(s.a);
        if(c.t==='rising'||c.t==='falling'){const g=c.t==='rising'?'>':'<';return '('+Array.from({length:c.n},(_,k)=>a+(k?'['+k+']':'')+' '+g+' '+a+'['+(k+1)+']').join(' and ')+')';}
        const b=emit(s.b);
        if(c.t==='cross')return c.dir==='up'?'ta.crossover('+a+', '+b+')':c.dir==='down'?'ta.crossunder('+a+', '+b+')':'ta.cross('+a+', '+b+')';
        return a+' '+c.op+' '+b;
      });
      const only=spec.cond.list.length===1?spec.cond.list[0]:null,down=only?.dir==='down'||only?.dir==='bearish'||only?.dir==='red';
      out.push('hit = ('+parts.join(' '+spec.cond.join+' ')+') and barstate.isconfirmed',
        'plotshape(hit, title="Signal", style=shape.'+(only?.t==='cross'&&only.dir!=='any'?(down?'triangledown':'triangleup'):'circle')+', location=location.'+(only?.t==='cross'&&only.dir==='up'?'belowbar':'abovebar')+', color='+(col||(down?'color.red':'color.green'))+', size=size.small)');
    }else if(spec.bands){
      const b=spec.bands,mid=emit(b.mid),w=b.kind==='atr'?emit({k:'atr',n:b.n}):(lines.push('dev = ta.stdev(close, '+b.n+')'),'dev');
      out.push('plot('+mid+', title="'+q(text(b.mid))+'", color='+(col||'color.orange')+')',
        'plot('+mid+' + '+b.k+' * '+w+', title="Upper", color='+(col||'color.blue')+')','plot('+mid+' - '+b.k+' * '+w+', title="Lower", color='+(col||'color.blue')+')');
    }else{
      overlay=typeOf(spec.plots[0])==='price'&&spec.pane!==true;
      spec.plots.forEach((x,k)=>out.push('plot('+emit(x)+', title="'+q(text(x))+'", color='+(col||CYCLE[k%5])+(spec.hist?', style=plot.style_histogram':'')+')'));
    }
    for(const v of spec.levels)out.push('hline('+v+', title="'+v+'", color=color.gray)');
    const short=summary(spec).replace(/ is at or above /g,' >= ').replace(/ is at or below /g,' <= ').replace(/ is above /g,' > ').replace(/ is below /g,' < ').replace(/ crosses above /g,' x-up ').replace(/ crosses below /g,' x-down ').replace(/ and /g,', ');
    const name=('Saturn: '+short).replace(/−/g,'-').replace(/×/g,'x').replace(/÷/g,'/').replace(/["\\\n]/g,' ').slice(0,40);
    return {name,overlay,code:['//@version=5','indicator("'+name+'", overlay='+overlay+')',...lines,...out].join('\n')+'\n'};
  }
  const condText=c=>{const s=sides(c);
    if(c.t==='engulf')return 'a '+(c.dir==='either'?'bullish or bearish':c.dir)+' engulfing candle';
    if(c.t==='inside'||c.t==='outside')return 'an '+c.t+' bar';
    if(c.t==='doji')return 'a doji';
    if(c.t==='run')return c.n+' '+c.dir+' candles in a row';if(c.t==='rising'||c.t==='falling')return text(s.a)+' is '+c.t+' for '+c.n+' candle'+(c.n>1?'s in a row':'');
    if(c.t==='cross')return text(s.a)+' crosses '+(c.dir==='up'?'above ':c.dir==='down'?'below ':'')+text(s.b);
    return text(s.a)+' is '+{'>':'above','<':'below','>=':'at or above','<=':'at or below'}[c.op]+' '+text(s.b);};
  function summary(spec){
    if(spec.cond)return spec.cond.list.map(condText).join(' '+spec.cond.join+' ');
    if(spec.bands)return spec.bands.k+' '+(spec.bands.kind==='atr'?'ATR':'deviation')+' bands around '+text(spec.bands.mid);
    return spec.plots.map(text).join(', ');
  }
  function maths(spec){
    const L=[],leaves=new Map();
    const walk=x=>{if(!x)return;if(x.k==='op'){walk(x.a);walk(x.b);return;}if(x.k==='prev'){walk(x.x);return;}
      if(x.k==='ma')leaves.set(text(x),x.type==='sma'?'the plain average of the last '+x.n+' '+(typeof x.src==='object'?text(x.src):x.src)+' values':x.type==='ema'?AVGNAME.ema+' of '+(typeof x.src==='object'?text(x.src):x.src)+': each candle moves it 2/('+x.n+'+1) of the way to the new value':'the '+AVGNAME[x.type]+' of '+(typeof x.src==='object'?text(x.src):x.src)+' over '+x.n+' candles');
      if(x.k==='rsi')leaves.set(text(x),'100 − 100/(1 + average rise ÷ average fall) of '+(typeof x.src==='object'?text(x.src):x.src)+', Wilder smoothing over '+x.n+' candles (0 to 100)');
      if(x.k==='stoch')leaves.set('Stochastic','%K = the '+x.smooth+'-candle average of where the close sits (0 to 100) between the lowest low and highest high of '+x.n+' candles; %D = the '+x.d+'-candle average of %K');
      if(x.k==='cci')leaves.set(text(x),'(hlc3 − its '+x.n+'-candle average) ÷ (0.015 × the mean distance from that average)');
      if(x.k==='atr')leaves.set(text(x),'Wilder average over '+x.n+' candles of the true range (high − low, stretched to the previous close when there is a gap)');
      if(x.k==='body')leaves.set('the candle body','the size of close − open, without sign');};
    const sc=spec.cond?.list.map(sides)||[];
    spec.plots.forEach(walk);if(spec.bands){walk(spec.bands.mid);if(spec.bands.kind==='atr')walk({k:'atr',n:spec.bands.n});}sc.forEach(c=>{walk(c.a);walk(c.b);});
    if(spec.cond){L.push('Marks a candle when '+summary(spec)+'.');
      for(const c of sc){
        if(c.t==='engulf')L.push('Engulfing: this candle’s colour is opposite to the one before and its body covers that whole body (equal edges count).');
        if(c.t==='inside')L.push('Inside bar: high below and low above the candle before (strictly).');
        if(c.t==='outside')L.push('Outside bar: high above and low below the candle before (strictly).');}L.push('Marks only closed candles'+(sc.some(c=>c.t==='cross')?'; a cross means it was on the other side (or level) one candle earlier':'')+'.');}
    else if(spec.bands){const b=spec.bands;L.push('Middle: '+text(b.mid)+'. Upper and lower: middle ± '+b.k+' × '+(b.kind==='atr'?'ATR '+b.n:'standard deviation of close over '+b.n+' candles')+'.');}
    else L.push((spec.hist?'Histogram of ':'Line'+(spec.plots.length>1?'s':'')+': ')+summary(spec)+(build(spec).overlay?', on the price chart':', in a pane of its own')+'.');
    for(const [k,v] of leaves)L.push(k+' = '+v+'.');
    if(spec.levels.length)L.push('Flat lines at '+spec.levels.join(' and ')+'.');
    if(spec.color)L.push('Colour: '+spec.color+'.');
    return L;
  }
  // ---------------------------------------------------------------- the request
  const HELLO='(?:(?:please|pls|plz|hey|hi|yo|ok|okay|so|now|saturn|hyperion|atassa|can you|can u|could you|could u|would you|will you|i want you to|i want|i need|i\'d like)[ ,]+)*';
  const VERB='(?:make|create|build|write|code|design|give)(?: me| us)?';
  const OPEN=new RegExp('^'+HELLO+'(?:'+VERB+'|i want|i need|i\'d like)? ?(?:an?|my)(?: new| custom| simple| own)* ');
  const ASKED=new RegExp('^'+HELLO+'(?:'+VERB+'|i want|i need|i\'d like)\\b.*\\b(?:indicator|oscillator)\\b');
  // "indicator: …", "indicator that …" with no verb
  const HEAD=/^(?:(?:an?|new|custom) )*(?:indicator|oscillator) (?=(?:,|that|which|for|of|showing|to show|when) )/;
  const ASK_FIRST=new RegExp('^'+HELLO+'(?:(?:add|show|draw|plot|put|give|make|mark|create|build|use|i want|i need)(?: me| us)? )?(?:(?:an?|the) )?');
  const NEAR=/\bstoch(?:astic)?s? ?rsi\b|\bsqueeze\b|\bkeltner\b.*(?:\batr\b|\d\D+\d)|\d ?(?:x |times )?atrs? (?:away|from|above|below|around|either side|on either side|bands?|channel|envelope)\b|(?:\bplus|\bminus|\+) \d+(?:\.\d+)? ?atr\b|\d\.\d+ ?(?:x )?atr\b/;
  const WORDS_FOR=/^(?:(?:an?|the) )?(?:keltner|stoch|squeeze|bollinger|bands?\b|ema|sma|\d)/;
  // the request without its verb, when it is one of those; else null
  function near(raw){
    const q=normal(raw),m=ASK_FIRST.exec(q),rest=q.slice(m?m[0].length:0);
    if(q.length>200||!NEAR.test(q)||/\b(?:stop|sl|target|tp|alert|risk|position|size|lot|entry|trade|buy|sell|short|long)\b|^(?:what|why|how|is|are|does|explain|tell)\b/.test(q))return null;
    return m&&m[0].trim()||WORDS_FOR.test(rest)?rest:null;
  }
  // other readers own these: code and structure requests, blends, range midpoints and joint indicators
  const OTHERS=/\b(?:pine|script|code for|mql[45]?|metatrader|ninjascript|python|strategy|bos|choch|break of structure|structure|fvg|order blocks?|blend(?:ed|ing)?|joint|agreements?|range midpoint|dema|tema)\b/;
  // only a request whose thing asked for is the indicator itself: not "make a chart with the RSI indicator", not "give me an explanation of …"
  const THING=/^(?:(?!(?:chart|plan|layout|screen|list|note|alert|watchlist|copy|explanation|summary|guide|lesson|definition|example|of|with|the)\b)[\w.%]+ ){0,6}(?:indicator|oscillator)\b(?! (?:folder|file|list|group|template|library|settings?|work|disappear|button|menu|alert|off|again|name|section|tab)\b)/;
  const claims=raw=>{const q=normal(raw),m=OPEN.exec(q);return q.length<=300&&(HEAD.test(q)||!!m&&ASKED.test(q)&&THING.test(q.slice(m[0].length)));};
  function parse(raw){
    let q=normal(raw).replace(/ ?(?:, )?(?:please|pls|plz|for me|thanks|thank you)$/,'');
    const m=HEAD.test(q)?['']:OPEN.exec(q);if(!m)return {ok:false,ask:'Start with “make an indicator that …”.'};
    q=q.slice(m[0].length);
    // "an indicator that …" or "a … indicator"
    const lead=/^(?:(?:an?|new|custom) )*(?:indicator|oscillator)\b ?(?:, ?)?/.exec(q);
    if(lead)q=q.slice(lead[0].length);else{const t=/ (?:indicator|oscillator)(?= |$)/.exec(q);if(!t)return {ok:false,ask:'What should the indicator show?'};q=(q.slice(0,t.index)+q.slice(t.index+t[0].length)).trim();}
    if(!q.trim())return {ok:false,ask:'What should it show? For example “the difference between EMA 20 and EMA 50”, or “mark candles where RSI is below 30 and price is above the 200 EMA”.'};
    try{const x=body(q.split(' ').filter(Boolean));check(x.spec);return {ok:true,spec:x.spec,assumed:x.assumed};}
    catch(e){if(e instanceof Ask)return {ok:false,ask:e.message};throw e;}
  }
  // what the chart planner already draws exactly: one average cross, with or without an RSI limit
  function plannerShape(spec){
    const L=spec.cond?.list;if(!L||spec.color||spec.cond.join!=='and'||L.length>2)return false;
    const x=L.filter(c=>c.t==='cross'&&c.a.k==='ma'&&c.b.k==='ma'&&c.a.type===c.b.type&&c.a.src==='close'&&c.b.src==='close');
    return x.length===1&&L.every(c=>c===x[0]||c.t==='cmp'&&c.a.k==='rsi'&&c.a.src==='close'&&c.b.k==='num');
  }
  // ---------------------------------------------------------------- changing it in words
  function slots(spec){
    const S=[];const add=(o,key,role,of)=>S.push({o,key,role,of,v:o[key]});
    const walk=(x,limit)=>{if(!x)return;if(x.k==='op'){const num=x.a.k==='num'?x.a:null;if(num&&!num.fixed&&x.op==='mul')add(num,'v','multiplier','');else walk(x.a);walk(x.b,limit);return;}
      if(x.k==='prev'){walk(x.x);return;}if(x.k==='num'){if(!x.fixed)add(x,'v',limit?'threshold':'number',limit||'');return;}
      if(x.n!=null)add(x,'n','length',x.k==='ma'?(x.src==='volume'?'volume':x.type):x.k);};
    spec.plots.forEach(x=>walk(x));
    if(spec.bands){walk(spec.bands.mid);add(spec.bands,'k','multiplier','band');add(spec.bands,'n','length',spec.bands.kind==='atr'?'atr':'deviation');}
    for(const c of spec.cond?.list||[]){walk(c.a);walk(c.b,c.a?.k);if(c.t==='rising'||c.t==='falling'||c.t==='run')add(c,'n','length',c.t);}
    spec.levels.forEach((v,i)=>add(spec.levels,i,'level',''));
    return S;
  }
  const EDIT=/^(?:(?:ok|okay|yes|please|and|now|actually|can you|could you|just|instead|also|no)[ ,]+)*(?:make|change|set|use|switch|swap|replace|add|remove|drop|draw|colou?r|turn|put|raise|lower)\b/;
  function revise(raw,old){
    const q=normal(raw).replace(/^(?:(?:ok|okay|yes|please|and|now|actually|can you|could you|just|instead|also|no)[ ,]+)*/,'').replace(/ (?:please|instead|thanks)$/,'');
    const spec=structuredClone(old);let m;
    const done=said=>{try{check(spec);return {spec,said};}catch(e){if(e instanceof Ask)return {ask:e.message};throw e;}};
    const set=(found,to,what)=>{
      if(!found.length)return {ask:'There is no '+what+' in this indicator.'};
      if(found.length>1)return {ask:'More than one matches: '+found.map(s=>(s.of?s.of.toUpperCase()+' ':'')+s.role+' '+s.v).join(', ')+'. Say which, for example “change '+found[0].v+' to '+to+'”.'};
      const s=found[0];if(s.role==='length'&&!(to>=(s.of==='rising'||s.of==='falling'?1:2)&&to<=1000&&to%1===0))return {ask:'A length needs a whole number from 2 to 1000.'};
      if(s.o.k==='rsi'&&to>200)return {ask:'An RSI length runs from 2 to 200.'};
      if(s.role==='threshold'&&s.of==='rsi'&&!(to>=0&&to<=100))return {ask:'RSI runs from 0 to 100.'};
      if(s.role==='multiplier'&&!(to>0&&to<=20))return {ask:'A multiplier should be above 0 and at most 20.'};
      s.o[s.key]=to;return done((s.of?s.of.toUpperCase()+' ':'')+s.role+' is now '+to);};
    const all=slots(spec);
    if((m=/^(?:change|replace|switch|swap|make|turn|raise|lower) (?:the )?(?:(ema|sma|wma|hma|rsi|atr) )?(\d+(?:\.\d+)?) (?:to|with|for|into) (?:an? )?(?:(?:ema|sma|wma|hma|rsi|atr) )?(\d+(?:\.\d+)?)$/.exec(q)))
      return set(all.filter(s=>s.v===+m[2]&&(!m[1]||s.of===m[1])),+m[3],(m[1]?m[1].toUpperCase()+' ':'')+m[2]);
    if((m=/^(?:make|change|set|use|raise|lower|put) (?:the )?(?:(ema|sma|wma|hma|rsi|atr|band|volume) )?(length|period|threshold|limit|level|multiplier|width|number) (?:to |at )?(\d+(?:\.\d+)?)$/.exec(q))){
      const role=/length|period/.test(m[2])?'length':/multiplier|width/.test(m[2])?'multiplier':m[2]==='number'?'number':/level/.test(m[2])&&spec.levels.length?'level':'threshold';
      return set(all.filter(s=>(s.role===role||role==='threshold'&&s.role==='number')&&(!m[1]||s.of===m[1])),+m[3],(m[1]?m[1].toUpperCase()+' ':'')+m[2]);}
    if((m=/^(?:make|change|set) the (ema|sma|wma|hma) (?:to )?(\d+)$/.exec(q)))return set(all.filter(s=>s.role==='length'&&s.of===m[1]),+m[2],m[1].toUpperCase()+' length');
    if((m=/^(?:make|change|set|use) (?:it|that) (?:to |at )?(\d+(?:\.\d+)?)$/.exec(q)))return set(all,+m[1],'number');
    if((m=/^(?:use|switch to|change to|make (?:it|them)(?: an?)?) (?:an? )?(ema|sma|wma|hma)s?(?: instead(?: of (?:the )?(ema|sma|wma|hma))?)?$/.exec(q))){
      let n=0;const walk=x=>{if(!x||typeof x!=='object')return;if(x.k==='ma'&&x.src!=='volume'&&(!m[2]||x.type===m[2])){x.type=m[1];n++;}Object.values(x).forEach(walk);};walk(spec);
      return n?done(m[1].toUpperCase()+' averages'):{ask:'There is no such average in this indicator.'};}
    if((m=/^(?:(?:make|turn|colou?r|draw|change|set) (?:it|them|the (?:line|lines|marks?|signals?))|(?:change|set) the colou?r)(?: to| in)? (red|green|blue|orange|purple|yellow|white|black|gr[ae]y)$/.exec(q))){spec.color=m[1];return done('colour '+m[1]);}
    if((m=/^(?:add|draw|put) (?:an? )?(?:lines?|levels?) at (\d+(?:\.\d+)?)(?: and (\d+(?:\.\d+)?))?$/.exec(q))){spec.levels.push(+m[1],...(m[2]?[+m[2]]:[]));return done('line added');}
    if(/^(?:remove|drop) (?:the )?(?:lines|levels)$/.test(q)){if(!spec.levels.length)return {ask:'There are no flat lines in it.'};spec.levels=[];return done('lines removed');}
    if(/^(?:make|draw|change|turn) (?:it|them) (?:in)?to a histogram$|^(?:make|draw) (?:it |them )?as a histogram$|^make it a histogram$/.test(q)){spec.hist=true;return done('histogram');}
    if((m=/^(?:make|change|set|turn) (?:it|that) (above|below)(?: instead)?$/.exec(q))){
      const C=(spec.cond?.list||[]).filter(c=>c.t==='cmp'||c.t==='cross');if(C.length!==1)return {ask:C.length?'There are several tests. Which one should be '+m[1]+'?':'There is no above or below in this indicator.'};
      if(C[0].t==='cross')C[0].dir=m[1]==='above'?'up':'down';else C[0].op=(m[1]==='above'?'>':'<')+(C[0].op.endsWith('=')?'=':'');return done('now '+m[1]);}
    return null;
  }
  // ---------------------------------------------------------------- the conversation
  const STATE=new WeakMap(),MIN=60000;
  const state=env=>{let s=STATE.get(env);if(!s)STATE.set(env,s={draft:null,done:[],near:false,busy:false});return s;};
  const say=(ok,t)=>({ok,text:t});
  const show=(built,x,head)=>[head||'Preview, not on the chart yet:',...maths(x.spec),...(x.assumed||[]),'Script “'+built.name+'”:\n'+built.code.trim(),
    'Say “approve” to apply it, change it in words (for example “change '+((S=>S.find(s=>s.role==='threshold')||S.find(s=>s.role==='length'&&s.of!=='rsi'&&s.of!=='atr')||S.find(s=>s.role!=='level'))(slots(structuredClone(x.spec)))?.v??20)+' to 40” or “make it red”), or “cancel”.'].join('\n');
  // how often it would have marked, run on the loaded candles with the chart's own interpreter
  async function history(env,built,spec){
    if(!spec.cond||!root.MS_SCRIPT)return '';
    try{const st=env.chartState?.();if(!st||st.ready===false)return '';
      const rows=await env.desk({do:'rows',k:st.market,tf:st.frame,n:500});if(!rows||rows.length<50)return '';
      const res=root.MS_SCRIPT.run('pine',built.code,rows.slice(0,-1)),plot=res.plots?.[0];if(res.error||!plot)return res.error?'\nThe script did not run: '+res.error:'';
      const v=plot.v||[],n=v.filter(x=>x===true||Number.isFinite(x)&&x!==0).length;return '\nOn the last '+(rows.length-1)+' closed '+String(st.market).toUpperCase()+' '+st.frame+' candles it would have marked '+n+'. A count is not a tested edge.';}catch{return '';}
  }
  async function preview(env,x,head){
    const s=state(env),built=build(x.spec);s.draft={...x,built,at:env.now(),past:x.past||[]};s.near=true;s.asking=null;
    return say(true,show(built,x,head)+await history(env,built,x.spec));
  }
  async function approve(env){
    const s=state(env),d=s.draft;
    if(!env.deskCan?.('script'))return say(false,'Indicators can only be applied on X Charts, with its own-indicator tool ready. Nothing was applied; the preview is kept.');
    const old=d.replaces&&s.done.at(-1)===d.replaces?d.replaces:null;
    if(old)await env.desk({do:'unscript',id:old.script,code:old.built.code});
    let script;
    try{script=await env.desk({do:'script',name:d.built.name,code:d.built.code});}
    catch(e){
      let back='';if(old){try{old.script=await env.desk({do:'script',name:old.built.name,code:old.built.code});back=' The earlier version is back.';}catch{s.done.pop();back=' The earlier version is no longer on the chart.';}}
      return say(false,'It could not be applied: '+String(e?.plain||e?.message||'unknown error')+'.'+back+' The preview is kept.');
    }
    s.done.push({spec:d.spec,built:d.built,script,old});if(s.done.length>10)s.done.shift();s.draft=null;s.near=true;
    return say(true,(script?.shown===false?'It was already on the chart':'Applied “'+d.built.name+'” and checked it is on the chart')+'. You can change it in words, or say “undo”.');
  }
  async function undo(env){
    const s=state(env),x=s.done.at(-1);
    await env.desk({do:'unscript',id:x.script,code:x.built.code});s.done.pop();
    if(x.old){try{x.old.script=await env.desk({do:'script',name:x.old.built.name,code:x.old.built.code});return say(true,'Undone. The version before is back on the chart.');}
      catch{const i=s.done.indexOf(x.old);if(i>=0)s.done.splice(i,1);return say(false,'Removed the new version, but the earlier one could not be put back.');}}
    return say(true,'Removed “'+x.built.name+'”.');
  }
  const YES=/^(?:(?:yes|ok|okay|please)[ ,]+)*(?:yes|approve(?:d)?|apply|confirm|do it|go ahead|add it)(?: (?:it|that|this|the indicator|indicator))?(?: please)?$/;
  const NO=/^(?:no|cancel|discard|drop|scrap|never ?mind)(?: (?:it|that|this|the indicator|the preview))?$/;
  const UNDO=/^(?:please )?(?:undo|take (?:it|that) back|undo (?:it|that)|undo (?:the )?(?:last )?(?:change|indicator)|remove (?:the|that|this|your) indicator)$/;
  // returns {run} when the message is about an indicator made here, else null (and the conversation has moved on)
  function turn(raw,env,o={}){
    if(!env||!raw)return null;
    const s=state(env),q=normal(raw).replace(/[?]+$/,''),t=env.now();
    if(s.draft&&t-s.draft.at>15*MIN)s.draft=null;
    const run=f=>({run:async()=>{if(s.busy)return say(false,'Still working on the last step.');s.busy=true;try{return await f();}finally{s.busy=false;}}});
    if(claims(raw)){
      const p=parse(raw);
      // other readers own code, structure, blends and the planner's own crosses
      let older=null;try{older=o.plan?.(raw);}catch{}
      const theirs=Array.isArray(older)&&older.length&&older.every(x=>x.do==='chartDrawing')||OTHERS.test(q)||p.ok&&plannerShape(p.spec)&&o.planner?.(raw);
      if(theirs){s.near=false;return null;}
      s.draft=null;s.near=true;
      if(!p.ok)return run(()=>{s.asking=raw;return say(false,p.ask+' Nothing was made. Say the whole request again with that fixed.');});
      return run(()=>preview(env,{spec:p.spec,assumed:p.assumed}));
    }
    if(s.draft&&(s.near||/indicator/.test(q))){
      if(YES.test(q))return /\?\s*$/.test(String(raw))?run(()=>say(false,'Not applied yet. Say “approve” without a question to apply it.')):run(()=>approve(env));
      if(NO.test(q))return run(()=>{s.draft=null;return say(true,'Dropped. The chart is as it was.');});
      if(UNDO.test(q))return run(()=>{const d=s.draft,prev=d.past.at(-1);if(!prev){s.draft=null;return say(true,'Dropped the preview. The chart is as it was.');}return preview(env,{spec:prev,past:d.past.slice(0,-1),replaces:d.replaces},'Back to the version before. Not on the chart yet:');});
    }
    const last=s.done.at(-1);
    if(last&&!s.draft&&(s.near||/indicator/.test(q))&&UNDO.test(q))return run(()=>undo(env));
    const close=near(raw);
    if(close!=null){
      const p=parse('make an indicator of '+close);s.draft=null;s.near=true;
      if(!p.ok)return run(()=>say(false,(/^(?:I can’t|Do you mean|A Keltner|Is )/.test(p.ask)?p.ask:'I can’t read that exactly. Do you mean bands (“3 ATR bands around the EMA 20”) or one line (“the EMA 20 plus 3 ATR”)?')+' Nothing was made or drawn.'));
      return run(()=>preview(env,{spec:p.spec,assumed:p.assumed}));
    }
    const base=s.near&&(s.draft||last);
    if(base){
      const x=!/\?$/.test(String(raw).trim())&&revise(raw,base.spec);
      if(x)return run(()=>x.ask?say(false,x.ask+' Nothing changed.'):preview(env,{spec:x.spec,past:s.draft?[...s.draft.past,s.draft.spec]:[],replaces:s.draft?s.draft.replaces:last},'Changed: '+x.said+'. Not on the chart yet:'));
      if(s.draft&&EDIT.test(q)&&!/^(?:(?:ok|okay|please|and|now)[ ,]+)*(?:add|put|draw)\b/.test(q))return run(()=>say(false,'I did not understand that change, so the preview is unchanged. Change a number, the average type or the colour, or describe the whole indicator again.'));
    }
    s.near=false;return null;
  }
  const release=env=>{const s=STATE.get(env);if(s)s.near=false;};
  const api={near,normal,parse,build,maths,revise,slots,claims,plannerShape,turn,release};
  root.AureumSaturnIndicators=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
