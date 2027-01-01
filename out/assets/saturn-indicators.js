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
    q=shared(q.replace(/\b2-line (?=(?:ema|sma|hma|wma)\b)/g,'2 line '));
    return q.replace(/(>=|<=|>|<|\+|\*|\/|%)/g,' $1 ').replace(/ - /g,' minus ').replace(/[,;:]/g,' , ').replace(/\s+/g,' ').trim();
  }
  class Ask extends Error{}
  const ask=m=>{throw new Ask(m);};

  // ---------------------------------------------------------------- the grammar
  function channelEdge(side,period,width,atr){
    const mid={k:'ma',type:'ema',n:period,src:'close'};
    if(side==='middle')return mid;
    return {k:'op',op:side==='upper'?'add':'sub',a:mid,b:{k:'op',op:'mul',a:{k:'num',v:width},b:{k:'atr',n:atr}}};
  }
  function containment({length,mult,period,width,atr,mode}){
    const ops={inside:['<','>'],inclusive:['<=','>='],outside:['>','<'],both:['>','<']}[mode];
    return {join:mode==='outside'?'or':'and',list:['upper','lower'].map((band,i)=>({
      t:'cmp',op:ops[i],a:{k:'bb',band,n:length,mult},b:channelEdge(band,period,width,atr)
    }))};
  }
  // Only offer linked edits when both expressions still describe one symmetric pair.
  function containmentSettings(spec){
    const c=spec.cond,first=c?.list[0];
    if(c?.list.length!==2||first.a?.k!=='bb'||first.b?.a?.k!=='ma'||first.b?.b?.b?.k!=='atr')return null;
    const params={length:first.a.n,mult:first.a.mult,period:first.b.a.n,width:first.b.b.a?.v,atr:first.b.b.b.n};
    for(const mode of ['inside','inclusive','outside','both']){
      const expected=containment({...params,mode});
      if(expected.join===c.join&&expected.list.every((rule,i)=>c.list[i].t==='cmp'&&rule.op===c.list[i].op&&
         JSON.stringify(rule.a)===JSON.stringify(c.list[i].a)&&JSON.stringify(rule.b)===JSON.stringify(c.list[i].b)))return {...params,mode};
    }
    return null;
  }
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
    function channel(){
      const m=eat('(?:the )?keltner(?: channels?| bands?| line)?(?: (\\d+))?(?: ema)?(?: (?:with )?(\\d+(?:\\.\\d+)?)(?: x| times)? atr(?: (\\d+))?)?');
      if(!m||!m[1]||!m[2])ask('Give the Keltner EMA length and width in ATR units, for example “Keltner channel 20 with 1.5 ATR 14”.');
      const width=+m[2];
      if(!(width>0&&width<=20))ask('The Keltner width must be above 0 and at most 20.');
      if(!m[3])assumed.push('Keltner uses ATR 14 because no ATR length was given.');
      return {period:len(+m[1],'Keltner EMA',500),width,atr:len(+(m[3]||14),'ATR',200)};
    }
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
      if((m=eat('(upper|lower|middle)(?= keltner\\b)'))){
        const {period,width,atr}=channel();
        return channelEdge(m[1],period,width,atr);
      }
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
      if((m=eat('stoch(?:astic)?s? ?rsi(?: oscillator)?(?: (?:% )?([kd]))?'))){
        const settings=eat('(\\d+)(?: ,)? (\\d+)(?: ,)? (\\d+)(?: ,)? (\\d+)');
        if(!settings)ask('I can’t build a stochastic RSI without all four settings. Give me the RSI length, stochastic length, K smoothing and D smoothing, for example “stoch RSI 14 14 3 3”.');
        const smooth=(v,line)=>v>=1&&v<=100?v:ask('The %'+line+' smoothing runs from 1 to 100.');
        return {k:'stoch',rsi:len(+settings[1],'RSI',200),n:len(+settings[2],'Stochastic'),
          smooth:smooth(+settings[3],'K'),d:smooth(+settings[4],'D'),line:m[1]||null};
      }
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
    return {peek,at,eat,num,series,condition,len,ofSource,bollinger,channel,PATTERN,assumed,done:()=>i>=tokens.length,rest:()=>tokens.slice(i).join(' '),pos:()=>i,go:p=>{i=p;}};
  }
  function body(tokens){
    const r=reader(tokens),spec={plots:[],cond:null,bands:null,levels:[],hist:false,color:null,pane:null};
    const lead=()=>{for(;;)if(!r.eat('(?:that |which |to )?(?:will |should )?(?:show|shows|showing|plot|plots|plotting|draw|draws|drawing|display|displays|mark|marks|marking|highlight|highlights|highlighting|signal|signals|flag|flags|track|tracks|calculate|calculates|give|gives|puts?)(?: me)?|that|which|to|for|of|with|,|me'))return;};
    lead();
    let m;
    const bare=()=>r.at('(?:(?:candles?|bars?) (?:that are |that form )?)?(?:'+r.PATTERN+')');
    if(r.at('(?:(?:yesterday|previous|last|prior|today)\'?s? (?:day|week|month|session)?\'?s? ?(?:high|low|open|close)|(?:the )?(?:(?:asian?|london|new york) (?:session|range)|(?:previous|prior|last) (?:day|week)|yesterday|todays?)\\b)'))
      ask('Day, week and session levels are drawn on the chart, not written as an indicator here. Say for example “mark yesterday’s high and low”.');
    const squeeze=r.eat('(?:(?:candles?|bars?) )?(?:(?:when|where|if) )?(?:(?:a |the )?squeeze (?:with |when )?)?(?:the )?(?:bollinger bands?|bollinger|bb)(?= .*\\b(?:inside|outside|within)\\b.*\\bkeltner\\b)');
    if(squeeze){
      const [length,mult]=r.bollinger();
      const relation=r.eat('(?:(?:are|sit|lie|stay) )?(strictly inside|inside or touching|inside|within|outside|both outside)');
      if(!relation)ask('Say whether the Bollinger bands are inside or outside the Keltner channel.');
      const mode=relation[1]==='both outside'?'both':relation[1]==='outside'?'outside':relation[1]==='inside or touching'?'inclusive':'inside';
      if(/\bsqueeze\b/.test(squeeze[0])&&['both','outside'].includes(mode))ask('A squeeze and an outside test describe different states. Which should I mark?');
      spec.cond=containment({length,mult,...r.channel(),mode});
    }
    else if(/\bsqueeze\b/.test(tokens.join(' ')))ask('I can’t build a squeeze from that alone. Try “make an indicator for a squeeze when Bollinger bands 20 with 2 deviations are inside Keltner 20 with 1.5 ATR 14”.');
    else if(bare())spec.cond=r.condition();
    else if((m=r.eat('(?:the )?(?:bollinger(?: bands?)?|bb)(?! (?:upper|lower))'))){const [n,k]=r.bollinger();spec.bands={k,kind:'stdev',n,mid:{k:'ma',type:'sma',n,src:'close'}};}
    else if(r.at('(?:the )?keltner')){
      const {period,width,atr}=r.channel();
      r.assumed.push('Keltner: EMA '+period+' ± '+width+' × ATR '+atr+'.');spec.bands={k:width,kind:'atr',n:atr,mid:channelEdge('middle',period,width,atr)};}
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
        if(first.k==='stoch'&&!first.line)spec.plots.push({...first,line:'d'});while(r.at('(?:(?:, )?and|,)(?! (?:(?:with|in|as|on) |(?:a )?(?:lines?|levels?)\\b))')){r.eat('(?:, )?and|,');spec.plots.push(r.series());}}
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
      case 'stoch':return (x.rsi?'Stoch RSI':'Stochastic')+' %'+(x.line==='d'?'D':'K')+' ('+(x.rsi?x.rsi+', ':'')+x.n+', '+x.smooth+', '+x.d+')';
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
  function build(spec,seriesIds=null){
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
      else if(x.k==='stoch'){const raw=emit({k:'rawstoch',n:x.n,rsi:x.rsi}),k=x.smooth>1?emit({k:'smooth',of:raw,n:x.smooth}):raw;if(x.line!=='d')return k;e='ta.sma('+k+', '+x.d+')';}
      else if(x.k==='rawstoch'&&x.rsi){
        const source=emit({k:'rsi',src:'close',n:x.rsi});
        e='ta.stoch('+source+', '+source+', '+source+', '+x.n+')';
      }
      else if(x.k==='rawstoch')e='ta.stoch(close, high, low, '+x.n+')';
      else if(x.k==='smooth')e='ta.sma('+x.of+', '+x.n+')';
      else e=pine(x);
      if(!seen.has(e)){const v='s'+(++n);seen.set(e,v);lines.push(v+' = '+e);}
      return seen.get(e);
    };
    const col=spec.color?COLS[spec.color]:null,out=[];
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
      spec.plots.forEach((x,k)=>{
        const id=emit(x);
        if(Array.isArray(seriesIds))seriesIds.push(id);
        out.push('plot('+id+', title="'+q(text(x))+'", color='+plotColour(spec,k)+(spec.hist?', style=plot.style_histogram':'')+')');
      });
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
      if(x.k==='stoch'&&x.rsi)leaves.set('Stochastic RSI '+[x.rsi,x.n,x.smooth,x.d].join(', '),'RSI '+x.rsi+' of close, scaled from 0 to 100 between its own lowest and highest values over '+x.n+' candles. %K averages this over '+x.smooth+' candles. %D averages %K over '+x.d+' candles.');
      else if(x.k==='stoch')leaves.set('Stochastic','%K = the '+x.smooth+'-candle average of where the close sits (0 to 100) between the lowest low and highest high of '+x.n+' candles; %D = the '+x.d+'-candle average of %K');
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
    const settings=containmentSettings(spec);
    if(settings){
      const rule={inside:'Both Bollinger edges must sit strictly inside the Keltner channel. Equal edges do not count.',
        inclusive:'Both Bollinger edges must sit inside or touch the corresponding Keltner edges.',
        outside:'At least one Bollinger edge must extend strictly beyond the corresponding Keltner edge.',
        both:'Both Bollinger edges must extend strictly beyond the corresponding Keltner edges.'}[settings.mode];
      L.push(rule,'Bollinger uses the '+settings.length+'-candle simple average of closes ± '+settings.mult+' times their standard deviation. Keltner uses EMA '+settings.period+' ± '+settings.width+' times ATR '+settings.atr+'.',
        'This checks each closed candle. It does not infer breakout direction or require a change from the previous state.');
    }
    for(const [k,v] of leaves)L.push(k+' = '+v+'.');
    if(spec.levels.length)L.push('Flat lines at '+spec.levels.join(' and ')+'.');
    if(spec.color)L.push((spec.plots.some(x=>x.plotColor)?'Base colour: ':'Colour: ')+spec.color+'.');
    if(spec.plots.some(x=>x.plotColor))L.push(plotList(spec));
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
  // Only consume a complete explanation clause. Leave any additional
  // action in the formula so the strict reader can reject it.
  const explainTail=/ (?:, |(?:, )?(?:and |then |and then ))explain (?:how (?:it|this|the indicator) works|what (?:it|this) does|it|each line|both lines|the formula|the indicator)(?: in (?:plain english|simple terms))?\??$/;
  const lengths=/^(?:(?:use|with|using|of) )?(?:(?:periods|lengths)(?: of)? )?(\d+) (?:and|,|&|\/) (\d+)$/;
  function parse(raw){
    let q=normal(raw).replace(/ ?(?:, )?(?:please|pls|plz|for me|thanks|thank you)$/,'');
    const explain=explainTail.test(q);
    if(explain)q=q.replace(explainTail,'');
    const m=HEAD.test(q)?['']:OPEN.exec(q);if(!m)return {ok:false,ask:'Start with “make an indicator that …”.'};
    q=q.slice(m[0].length);
    // "an indicator that …" or "a … indicator"
    const lead=/^(?:(?:an?|new|custom) )*(?:indicator|oscillator)\b ?(?:, ?)?/.exec(q);
    if(lead)q=q.slice(lead[0].length);else{const t=/ (?:indicator|oscillator)(?= |$)/.exec(q);if(!t)return {ok:false,ask:'What should the indicator show?'};q=(q.slice(0,t.index)+q.slice(t.index+t[0].length)).trim();}
    if(!q.trim())return {ok:false,ask:'What should it show? For example “the difference between EMA 20 and EMA 50”, or “mark candles where RSI is below 30 and price is above the 200 EMA”.'};
    const pair=/^2 line (ema|sma|hma|wma)(?: (.+))?$/.exec(q);
    if(pair){
      const type=pair[1],values=lengths.exec(pair[2]||'');
      if(!pair[2])return {ok:false,pair:type,explain,ask:'Which two '+type.toUpperCase()+' periods should I use? For example, “9 and 21”.'};
      if(values)q=type+' '+values[1]+' and '+type+' '+values[2];
      else if(new RegExp('^\\d+ and '+type+' \\d+$').test(pair[2]))q=type+' '+pair[2];
      else return {ok:false,ask:'Give two periods only, for example “with periods 9 and 21”.'};
    }
    try{const x=body(q.split(' ').filter(Boolean));check(x.spec);return {ok:true,spec:x.spec,assumed:x.assumed,...(explain?{explain}: {})};}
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
    const stochastic=new Map();
    const walk=(x,limit)=>{if(!x)return;if(x.k==='op'){const num=x.a.k==='num'?x.a:null;if(num&&!num.fixed&&x.op==='mul')add(num,'v','multiplier','');else walk(x.a);walk(x.b,limit);return;}
      if(x.k==='prev'){walk(x.x);return;}if(x.k==='num'){if(!x.fixed)add(x,'v',limit?'threshold':'number',limit||'');return;}
      if(x.k==='stoch'&&x.rsi){
        // K and D are separate plots of the same oscillator. Keep their settings
        // linked even after cloning an existing chart or revising a crossover.
        const key=[x.rsi,x.n,x.smooth,x.d].join(',');
        if(!stochastic.has(key)){
          const linked=[];
          stochastic.set(key,linked);
          for(const [field,of,role] of [['rsi','rsi','length'],['n','stochastic','length'],['smooth','k','smoothing'],['d','d','smoothing']])
            S.push({o:x,key:field,role,of,v:x[field],linked});
        }
        stochastic.get(key).push(x);return;
      }
      if(x.n!=null)add(x,'n','length',x.k==='ma'?(x.src==='volume'?'volume':x.type):x.k);};
    spec.plots.forEach(x=>walk(x));
    if(spec.bands){walk(spec.bands.mid);add(spec.bands,'k','multiplier','band');add(spec.bands,'n','length',spec.bands.kind==='atr'?'atr':'deviation');}
    for(const c of spec.cond?.list||[]){walk(c.a);walk(c.b,c.a?.k);if(c.t==='rising'||c.t==='falling'||c.t==='run')add(c,'n','length',c.t);}
    spec.levels.forEach((v,i)=>add(spec.levels,i,'level',''));
    return S;
  }
  const EDIT=/^(?:(?:ok|okay|yes|please|and|now|actually|can you|could you|just|instead|also|no)[ ,]+)*(?:make|change|set|use|switch|swap|replace|add|remove|drop|draw|colou?r|turn|put|raise|lower)\b/;
  const plotList=(spec,showPalette=false)=>spec.plots.map((p,i)=>(i+1)+'. '+text(p)+
    (showPalette||p.plotColor?' in '+plotColour(spec,i).slice(6):'')).join('\n');
  const ordinal='(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|last|one|\\d+)';
  const plotRef='(?:the )?('+ordinal+' (?:plot|line)|(?:plot|line) (?:number )?'+ordinal+')';
  function plotIndex(ref,count){
    const key=ref.replace(/\b(?:plot|line|number)\b/g,'').trim();
    if(key==='last')return count-1;
    if(key==='one')return 0;
    if(/^\d+$/.test(key))return Number(key)-1;
    return 'first second third fourth fifth sixth seventh eighth ninth tenth'.split(' ').indexOf(key);
  }
  // Recognise a contrast only inside an active study preview. Parse both
  // sides independently so a wrong old value cannot target a different plot.
  function spokenSettingNumber(words){
    const units='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
    const tens='twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
    if(/^\d{1,6}(?:\.\d{1,6})?$/.test(words))return +words;
    const [integer,decimal,...extra]=words.split(' point ');
    if(extra.length)return null;
    const parts=integer.split(/[ -]/),t=tens.indexOf(parts[0]),one=units.indexOf(parts[1]);
    let value=units.indexOf(integer);
    if(t>=0&&(parts.length===1||parts.length===2&&one>0&&one<10))value=(t+2)*10+(parts.length===1?0:one);
    if(/^(?:one |two )?hundred$/.test(integer))value=integer.startsWith('two')?200:100;
    if(value<0)return null;
    if(decimal===undefined)return value;
    const digits=decimal.split(' ').map(x=>units.indexOf(x));
    return digits.length<=6&&digits.every(x=>x>=0&&x<=9)?Number(value+'.'+digits.join('')):null;
  }
  function settingCorrection(raw){
    if(typeof raw!=='string'||raw.length>160||/[?;:]/.test(raw))return null;
    const q=raw.toLowerCase().trim().replace(/\s+/g,' ').replace(/[.!]+$/,'').replace(/,? please$/,'')
      .replace(/^(?:(?:sorry|no|wait|actually|saturn)[, ]+)+/,'');
    const forward=/^i (?:meant|mean|said) (.+?),? (?:not|instead of|rather than) (.+)$/.exec(q);
    const reverse=/^not (.+?),? (?:i (?:meant|mean|said)|but) (.+)$/.exec(q);
    if(!forward&&!reverse)return null;
    function parseSetting(input){
      const field=/^(?:the )?(?:(ema|sma|wma|hma|rsi|atr|stochastic|k|d|band|volume) )?(?:(length|period|threshold|multiplier|level|smoothing) )?(?:of |at )?(.+)$/.exec(input);
      if(!field)return null;
      const v=spokenSettingNumber(field[3]);
      return v===null?null:{v,of:field[1],role:field[2]==='period'?'length':field[2]};
    }
    const from=parseSetting(forward?forward[2]:reverse[1]),to=parseSetting(forward?forward[1]:reverse[2]);
    if(!from&&!to)return null;
    if(!from||!to||from.of&&to.of&&from.of!==to.of||from.role&&to.role&&from.role!==to.role)
      return {ask:'Name one setting and both values, for example “I meant EMA 34, not EMA 20”.'};
    if(from.v===to.v)return {ask:'Those values are the same. Which setting should change?'};
    return {from:from.v,to:to.v,role:to.role||from.role,of:to.of||from.of};
  }
  function revise(raw,old,correction=null){
    const q=normal(raw).replace(/^(?:(?:ok|okay|yes|please|and|now|actually|can you|could you|just|instead|also|no)[ ,]+)*/,'').replace(/ (?:please|instead|thanks)$/,'');
    const spec=structuredClone(old);let m;
    const done=said=>{try{check(spec);return {spec,said};}catch(e){if(e instanceof Ask)return {ask:e.message};throw e;}};
    const settings=containmentSettings(spec);
    if(settings&&!correction){
      const mode=/^(?:switch to |use |mark |show )?(strict containment|strictly inside|inside or touching|include touches|exclude touches|either edge outside|both edges outside)$/.exec(q);
      const edit=/^(?:change|set|make) (?:the )?(bollinger length|bollinger width|keltner length|keltner ema|keltner width|atr length|keltner atr length) (?:to )?(\d+(?:\.\d+)?)$/.exec(q);
      if(mode||edit){
        if(mode)settings.mode=({'inside or touching':'inclusive','include touches':'inclusive','either edge outside':'outside','both edges outside':'both'})[mode[1]]||'inside';
        else{
          const key=({'bollinger length':'length','bollinger width':'mult','keltner length':'period','keltner ema':'period','keltner width':'width','atr length':'atr','keltner atr length':'atr'})[edit[1]];
          const n=Number(edit[2]),max=key==='atr'?200:500;
          if(key==='mult'||key==='width'){
            if(!(n>0&&n<=20))return {ask:'Choose a width above 0 and at most 20.'};
          }else if(!Number.isInteger(n)||n<2||n>max)return {ask:'Use a whole length from 2 to '+max+'.'};
          settings[key]=n;
        }
        spec.cond=containment(settings);
        return done(mode?mode[1]:'both edges updated for '+edit[1]+' '+edit[2]);
      }
    }
    const set=(found,to,what)=>{
      if(!found.length)return {ask:'There is no '+what+' in this indicator.'};
      if(found.length>1)return {ask:'More than one matches: '+found.map(s=>(s.of?s.of.toUpperCase()+' ':'')+s.role+' '+s.v).join(', ')+'. Say which, for example “change '+found[0].v+' to '+to+'”.'};
      const s=found[0];if(s.role==='length'&&!(to>=(s.of==='rising'||s.of==='falling'?1:2)&&to<=1000&&to%1===0))return {ask:'A length needs a whole number from 2 to 1000.'};
      if((s.o.k==='rsi'||s.linked&&s.key==='rsi')&&to>200)return {ask:'An RSI length runs from 2 to 200.'};
      if(s.role==='smoothing'&&(!Number.isInteger(to)||to<1||to>100))return {ask:'Smoothing needs a whole number from 1 to 100.'};
      if(s.role==='threshold'&&s.of==='rsi'&&!(to>=0&&to<=100))return {ask:'RSI runs from 0 to 100.'};
      if(s.role==='multiplier'&&!(to>0&&to<=20))return {ask:'A multiplier should be above 0 and at most 20.'};
      for(const target of s.linked||[s.o])target[s.key]=to;
      return done((s.of?s.of.toUpperCase()+' ':'')+s.role+' is now '+to);};
    const all=slots(spec);
    if(correction){
      const {from,to,of,role}=correction;
      const found=all.filter(s=>s.v===from&&(!of||s.of===of)&&(!role||s.role===role));
      if(!found.length)return {ask:'That old setting does not match the current preview. Say “list plots” to check it.'};
      if(found.length!==1)return {ask:'That value matches several settings. Name one series or use its plot number.'};
      return set(found,to,'matching setting');
    }
    // Select a plotted series by display order. Horizontal levels and signal
    // conditions are separate, so never silently treat them as numbered plots.
    const swap=new RegExp('^swap '+plotRef+' (?:and|with) '+plotRef+'$').exec(q);
    const edit=new RegExp('^(remove|drop|make|colour|color|change|set|switch|replace) '+plotRef+'(?: (.+))?$').exec(q);
    if(swap||edit){
      if(/\bno\b/.test(normal(raw))||/\?\s*$/.test(raw))return {ask:'Please state one plot change directly.'};
      const P=spec.plots;
      if(!P.length)return {ask:'There are no independently editable plots in this indicator.'};
      if(spec.levels.length&&/\bline\b/.test(q))return {ask:'Do you mean a plotted series or a flat level? Say “plot 1” for the first series.'};
      const i=plotIndex(swap?swap[1]:edit[2],P.length);
      const unknown={ask:'Choose a plot from the current list.\n'+plotList(spec)};
      if(!P[i])return unknown;
      if(swap){
        const j=plotIndex(swap[2],P.length);
        if(!P[j]||i===j)return unknown;
        [P[i],P[j]]=[P[j],P[i]];
        return done('swapped plots '+(i+1)+' and '+(j+1));
      }
      const [,verb,,detail]=edit;
      if(verb==='remove'||verb==='drop'){
        if(detail)return {ask:'Please name just the plot to remove.'};
        if(P.length===1)return {ask:'That would leave no plots. Change the plot or cancel the preview.'};
        return done('removed plot '+(i+1)+' ('+text(P.splice(i,1)[0])+')');
      }
      const choice=(detail||'').replace(/^(?:to |with |in )/,'');
      const p=P[i];
      if(Object.hasOwn(COLS,choice)){
        p.plotColor=choice;
        return done('plot '+(i+1)+' in '+choice);
      }
      if(!/^colou?r$/.test(verb)){
        const average=/^(?:an? )?(ema|sma|hma|wma)(?: (\d+))?$/.exec(choice);
        const length=/^(?:(?:length|period) (?:to |at )?)?(\d+)$/.exec(choice);
        if(average){
          if(p.k!=='ma'||p.src==='volume')return {ask:'Choose a price moving average to change its type.'};
          p.type=average[1];
          if(!average[2])return done('plot '+(i+1)+' is now '+text(p));
        }
        if(average||length){
          if(!['ma','rsi','atr','cci','highest','lowest'].includes(p.k))return {ask:'Name the specific setting in '+text(p)+' to change.'};
          const n=Number(average?average[2]:length[1]);
          const max=p.k==='rsi'||p.k==='atr'?200:p.k==='cci'?500:1000;
          if(n<2||n>max)return {ask:'Choose a whole length from 2 to '+max+'.'};
          p.n=n;
          return done('plot '+(i+1)+' is now '+text(p));
        }
      }
      return {ask:'Which change do you want for '+text(p)+'? Give one length, moving average type or colour.'};
    }
    if((m=/^(?:set|change|make|use) (?:the )?(?:% )?(k|d|stoch(?:astic)?) (?:smoothing|length|period) (?:to |at )?(\d+(?:\.\d+)?)$/.exec(q))){
      const of=m[1].startsWith('stoch')?'stochastic':m[1];
      if(of==='stochastic'&&q.includes('smoothing'))return {ask:'Which smoothing should change, K or D?'};
      return set(all.filter(s=>s.linked&&s.of===of),+m[2],of.toUpperCase()+' setting');
    }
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
    if((m=/^(?:(?:make|turn|colou?r|draw|change|set) (?:it|them|the (?:line|lines|marks?|signals?))|(?:change|set) the colou?r)(?: to| in)? (red|green|blue|orange|purple|yellow|white|black|gr[ae]y)$/.exec(q))){spec.color=m[1];for(const p of spec.plots)delete p.plotColor;return done('colour '+m[1]);}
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
  // Keep just the selected formula and the most recent alternative. A draft
  // owns its results, so undo, a new preview and approval cannot inherit them.
  const calculations=new WeakMap(),conditionMarks=new WeakMap();
  function formulaPlots(draft,chart,key,rows,code){
    const engine=root.MS_SCRIPT,run=engine?.run;
    if(typeof run!=='function')throw Error();
    let sample=calculations.get(draft);
    if(!sample||sample.chart!==chart||sample.key!==key||sample.engine!==engine||sample.run!==run){
      sample={chart,key,engine,run};
      calculations.set(draft,sample);
    }
    const slot=code===draft.built.code?'original':'alternative';
    if(sample[slot]?.code===code)return sample[slot];
    const result=run.call(engine,'pine',code,rows);
    if(result.error)return {error:result.error};
    if(!result.plots?.length||result.plots.some(p=>p.v?.length!==rows.length))throw Error();
    const plots=result.plots.map(p=>({v:Array.from(p.v)}));
    sample[slot]={code,plots};
    return sample[slot];
  }
  async function history(env,draft){
    const {built,spec}=draft;
    if(!spec.cond||!root.MS_SCRIPT)return '';
    try{const st=env.chartState?.();if(!st||st.ready===false)return '';
      if(env.drawingChart?.(st)?.replay?.())return '';
      const req=requirements(spec),fields=new Set(req.fields);
      let rows=comparisonRows(env),local=true,problem=rowProblem(rows,fields),delay='';
      if((problem||rows.length<req.bars)&&req.bars<=500&&typeof env.desk==='function'&&env.deskCan?.('rows')!==false){
        // Optional history should not hold up a usable formula preview.
        let timer;
        try{
          const remote=await Promise.race([env.desk({do:'rows',k:st.market,tf:st.frame,n:500}),
            new Promise(resolve=>{timer=setTimeout(()=>{delay=' History took too long to load.';resolve(null);},200);})]);
          const sec=env.drawingChart?.(st)?.sec?.(),now=env.now()/1000;
          if(Array.isArray(remote)&&remote.length){
            const extra=(Number.isFinite(sec)&&sec>0?remote.filter(b=>!Number.isFinite(b?.time)||b.time+sec<=now):remote.slice(0,-1)).slice(-500);
            const issue=rowProblem(extra,fields);
            if(!issue&&(problem||extra.length>rows.length)){
              rows=extra;local=false;problem='';
            }else if(!rows.length&&issue)problem=issue;
          }
        }catch{delay=' I couldn’t load more history.';}finally{if(timer!=null)clearTimeout(timer);}
      }
      const live=env.chartState?.();
      if(!live||live.ready===false||live.market!==st.market||live.frame!==st.frame||live.activeChart!==st.activeChart||env.drawingChart?.(live)?.replay?.())return '';
      if(problem||rows.length<req.bars)return '\nNo mark count yet. '+(problem||historyNeeded(rows.length,req.bars))+delay;
      const res=local?formulaPlots(draft,draft.chart,rowKey(rows),rows,built.code):root.MS_SCRIPT.run('pine',built.code,rows);
      const plot=res.plots?.[0];if(res.error||!plot)return res.error?'\nThe script did not run: '+res.error:'';
      if(plot.v?.length!==rows.length)return '';
      const v=plot.v.slice(req.bars-1),n=v.filter(marked).length;
      return '\nOn the last '+v.length+' closed '+String(st.market).toUpperCase()+' '+st.frame+' candles after warmup it would have marked '+n+'. This counts matches only.';}catch{return '';}
  }
  // Retain only the editable definitions. Script handles stay with the applied
  // study, never with a history entry, and a restored preview needs approval.
  const snapshot=d=>({spec:d.spec,assumed:d.assumed,chart:d.chart});
  // Only compare editable numbers in the same formula. A reordered series
  // must not look like two length corrections, even for two EMA plots.
  // Editable operations use private clones. Cache the summary of each
  // published definition only while the preview still holds it.
  const inputsBySpec=new WeakMap();
  function revisionInputs(spec){
    if(inputsBySpec.has(spec))return inputsBySpec.get(spec);
    const copy=structuredClone(spec),fields=slots(copy);
    const names=fields.map(x=>(x.of?x.of.toUpperCase()+' ':'')+x.role);
    const labels=names.map((name,i)=>{
      const plot=copy.plots.indexOf(fields[i].o);
      if(plot>=0)return 'Plot '+(plot+1)+' '+name;
      return names.indexOf(name)===names.lastIndexOf(name)?name:name+' #'+(1+names.slice(0,i).filter(x=>x===name).length);
    });
    delete copy.color;
    for(const p of copy.plots)delete p.plotColor;
    const plots=copy.plots.map(p=>JSON.stringify(p));
    fields.forEach((x,i)=>{for(const obj of x.linked||[x.o])obj[x.key]=i;});
    const result={labels,values:fields.map(x=>x.v),shape:JSON.stringify([copy,names]),plots};
    inputsBySpec.set(spec,result);
    return result;
  }
  function revisionPatterns(d){
    const versions=[...d.past,snapshot(d)],current=revisionInputs(d.spec);
    const rows=[current];
    for(let i=versions.length-2;i>=0;i--){
      if(versions[i].chart!==d.chart)break;
      const x=revisionInputs(versions[i].spec),next=rows[0];
      if(x.shape!==current.shape||x.plots.some((p,j)=>p!==next.plots[j]&&next.plots.includes(p)))break;
      rows.unshift(x);
    }
    const start=versions.length-rows.length+1,end=versions.length;
    const trends=current.labels.map((label,i)=>{
      const changes=[];
      rows.forEach((x,j)=>{
        const value=x.values[i];
        if(!j||value!==changes.at(-1).value)changes.push({value,v:start+j});
      });
      if(changes.length<3)return null;
      const latest=changes.at(-1),earlier=changes.slice(0,-1).findLast(x=>x.value===latest.value);
      const turning=changes.some(({value},j)=>j>1&&(value-changes[j-1].value)*(changes[j-1].value-changes[j-2].value)<0);
      const single=rows.findLastIndex(x=>x.values[i]!==latest.value&&x.values.every((v,k)=>k===i||v===current.values[k]));
      return {label,changes,earlier,turning,single:single<0?null:start+single};
    }).filter(Boolean).sort((a,b)=>b.changes.length-a.changes.length||b.changes.at(-1).v-a.changes.at(-1).v);
    return {start,end,trends};
  }
  const patternQuestion=/^(?:what (?:indicator |study )?(?:settings?|parameters?) (?:do i keep changing|have i changed (?:the )?most)|what do i keep changing (?:in|on) (?:this|the) (?:indicator|study)|(?:show|review|explain) (?:my |the )?(?:indicator|study) (?:edit patterns|repeated edits|revisions)|what should i (?:check|compare) next (?:in|on|for) (?:this|the) (?:indicator|study)|did i (?:reverse|undo) any (?:indicator|study) changes)$/;
  function reviewRevisions(env,d,at=env.now()){
    if(d.chart!==alternativeChart(env))return say(false,'The chart changed. Return to the preview chart to review these edits.');
    const {start,end,trends}=revisionPatterns(d);
    const lines=['Indicator preview '+(start===end?'version '+end:'versions '+start+'–'+end)+'. Only comparable numeric settings up to the selected version count.'];
    if(start>1)lines.push('I stopped at a change in chart, formula or plot order.');
    if(!trends.length)lines.push('No setting changed twice in this stretch. '+(start===end?'Say “list indicator versions” to review the available versions.':'Say “compare versions” to inspect the last edit.'));
    for(const t of trends.slice(0,4)){
      const evidence=t.changes.slice(-5).map(x=>'v'+x.v+' '+x.value).join(' → ');
      lines.push(t.label+' changed '+(t.changes.length-1)+' times. '+(t.changes.length>5?'Latest values: ':'')+evidence+'. '+
        (t.earlier?'Back to the value in version '+t.earlier.v+'.':t.turning?'The direction reversed.':'The changes went in one direction.'));
    }
    if(trends.length>4)lines.push('Showing the four most edited settings out of '+trends.length+'.');
    const target=trends.find(t=>t.single!==null);
    const s=state(env);
    s.revisionFocus=trends.length?{draft:d,at,target,end}:null;
    s.heldRevision=target?s.revisionFocus:null;
    if(target)lines.push('Say “compare versions '+target.single+' and '+end+'” to isolate '+target.label+'. Other numeric settings match.');
    else if(trends.length)lines.push('Several settings differ together. Change one at a time to isolate its effect.');
    lines.push('Preview only. Nothing applied.');
    return say(true,lines.join('\n'));
  }
  function revisionFollowup(q,focus){
    if(!focus)return null;
    const words=q.replace(/^(?:please |can you |could you )/,'').replace(/ please$/,'');
    if(!focus.hint&&YES.test(words)&&!/^(?:approve|apply) (?:the )?indicator$/.test(words))return 'clarify';
    if(/^(?:show me|show (?:me )?(?:those|the) (?:changes|edits)|tell me more|what did i change twice)$/.test(words))return 'review';
    if(/^(?:why (?:that|this) (?:one|setting|plot|parameter|pair)|why (?:compare )?those (?:2|versions)|how did you (?:choose|pick) (?:it|that|them))$/.test(words))return 'why';
    if(/^(?:compare (?:them|those|these|the suggested versions|those 2|those versions|the 2 versions)|show (?:me )?(?:that|the) comparison|what changed between them)$/.test(words))return 'compare';
    if(!focus.hint&&/^(?:show|read|explain) (?:me )?(?:the )?(earlier|older|first|later|newer|second) (?:one|version)$/.test(words)){
      if(/\bfirst\b/.test(words))return 'first';
      if(/\bsecond\b/.test(words))return 'second';
      return /\b(?:earlier|older)\b/.test(words)?'left':'right';
    }
    return null;
  }
  // A comparison can be resumed by name after an interruption. No approval,
  // drawing or preview edit is carried with the two read-only version numbers.
  const revisionCommand=q=>/^(?:please )?(pause|resume|continue|return to|go back to|discard|forget) (?:the |my |that )?(?:paused |last )?(?:indicator|study) (?:version |revision )?comparison$/.exec(q)?.[1];
  // The review list gets an identity, never a preview, formula or chart key.
  // The held comparison itself can outlive a pause (e.g. after resuming).
  const pausedComparisons=new WeakMap();
  function revisionRemaining(env,held,now){
    const elapsed=now-held.at,draftAge=now-held.draft.at;
    if(!Number.isFinite(elapsed)||!Number.isFinite(draftAge)||elapsed<0||draftAge<0)return 0;
    const left=Math.min(120000-elapsed,15*MIN-draftAge);
    if(left<=0||held.draft.chart!==alternativeChart(env))return 0;
    return left;
  }
  function pausedReview(env){
    const s=STATE.get(env),held=s?.heldRevision,token=pausedComparisons.get(held);
    if(!token||s.busy||s.draft!==held.draft)return null;
    try{
      const remainingMs=revisionRemaining(env,held,env.now());
      return remainingMs>0&&s.heldRevision===held&&s.draft===held.draft?{token,remainingMs}:null;
    }catch{return null;}
  }
  function pausedProgress(env,token){
    if(!token||pausedReview(env)?.token!==token)return null;
    const held=STATE.get(env).heldRevision,left=held.target?.single??held.selected;
    if(![left,held.end].every(Number.isInteger))return null;
    return 'Versions '+left+' and '+held.end+'. '+(held.target?'One setting isolated.':'Manually chosen comparison.');
  }
  function revisionCommandReply(env,s,held,command,question){
    if(!held||held!==s.heldRevision||held.draft!==s.draft)
      return say(false,'No indicator comparison is waiting. Ask to compare two preview versions.');
    const remainingMs=revisionRemaining(env,held,env.now());
    if(!remainingMs){
      s.heldRevision=null;
      return say(false,'That comparison expired or the chart changed. Ask for a new comparison.');
    }
    if(question&&['pause','discard','forget'].includes(command))
      return say(false,'Ask directly to pause or discard the comparison. The preview is unchanged.');
    if(command==='discard'||command==='forget'){
      s.heldRevision=null;
      return say(true,'Forgot the comparison. The indicator preview is unchanged.');
    }
    if(command==='pause'){
      s.near=false;
      if(!pausedComparisons.has(held))pausedComparisons.set(held,Object.freeze(Object.create(null)));
      const seconds=Math.ceil(remainingMs/1000);
      return say(true,'Comparison paused. Say “resume the indicator comparison” within '+seconds+(seconds===1?' second':' seconds')+'. Nothing applied.');
    }
    pausedComparisons.delete(held);
    s.near=true;
    return followRevision(env,s,s.draft,held,'compare');
  }
  function followRevision(env,s,d,focus,mode){
    const age=env.now()-focus.at;
    if(age<0||age>=120000||d.chart!==alternativeChart(env))return say(false,'The indicator comparison is out of date. Ask for a fresh review on the preview chart.');
    if(mode==='clarify'){
      s.revisionFocus=focus;
      return say(false,'Nothing applied. Say “approve the indicator” for the current preview, or restore a specific version first.');
    }
    if(mode==='review'||focus.hint)return reviewRevisions(env,d,focus.at);
    const {target,end}=focus;
    s.revisionFocus=focus;
    if(!target&&!focus.selected)return say(false,'I didn’t find two versions that isolate one repeated setting. Say “list indicator versions” and choose two numbers to compare.');
    const left=target?.single??focus.selected;
    if(mode==='why'){
      if(focus.selected)return say(true,'You selected versions '+left+' and '+end+' for this comparison. They may differ in more than one setting.');
      const prior=target.changes.findLast(x=>x.v<=left);
      return say(true,target.label+' changed '+(target.changes.length-1)+' times. Version '+left+' used '+prior.value+' and version '+end+' uses '+target.changes.at(-1).value+
        '. I chose the latest earlier version where that setting differs and all other numeric inputs match. This comparison does not measure performance.');
    }
    const version=mode==='first'?left:mode==='second'?end:mode==='left'?Math.min(left,end):Math.max(left,end);
    const cmd=mode==='compare'?'compare versions '+left+' and '+end:'show version '+version;
    return versionRequest(cmd,cmd,d,env,focus)();
  }
  // Follow the two versions the user actually compared. "First" follows
  // request order, whereas "earlier" follows the preview history.
  function revisionDetail(q){
    if(q.length>160)return null;
    const cmd=q.replace(/^(?:please |can you |could you )/,'').replace(/\bone\b/g,'1');
    if(/^(?:which version (?:is selected|is current|am i on)|which versions (?:are we comparing|did we compare))$/.test(cmd))return {op:'selected'};
    if(/^(?:which version (?:uses|needs) (?:more|less|fewer) (?:history|bars|candles)|compare (?:their |the )?(?:calculation windows|warmups))$/.test(cmd))return {op:'bars'};
    if(/^(?:what inputs changed|compare (?:their |the )?(?:inputs|data requirements)|which inputs (?:changed|were added|were removed))$/.test(cmd))return {op:'inputs'};
    if(/^(?:which plots (?:are unchanged|stayed the same|kept their formulas?)|show (?:the )?unchanged plots)$/.test(cmd))return {op:'same',formulaOnly:cmd.includes('formula')};
    if(/^(?:which plots (?:changed|were added|were removed)|show (?:the )?(?:changed plots|plot differences))$/.test(cmd))return {op:'changed'};
    if(/^(?:what changed in between|show (?:the )?intermediate (?:versions|edits)|walk me through those edits)$/.test(cmd))return {op:'steps'};
    const plot=/^(?:what changed (?:in|on|for)|compare|explain the changes (?:in|to)) plot (\d{1,2})(?: between them)?$/.exec(cmd);
    if(plot)return {op:'plot',index:+plot[1]-1};
    const trail=/^(?:trace|show the history of) plot (\d{1,2})(?: between them)?$/.exec(cmd);
    if(trail)return {op:'trail',index:+trail[1]-1};
    const restore=/^(?:restore|use|bring back) (?:only |just )?(?:the )?(period|length|method|source|colou?r) (?:of|for|on) plot (\d{1,2}) from (?:the )?(first|second|earlier|later|older|newer) (?:one|1|version)$/.exec(cmd);
    return restore&&{op:'restore',field:restore[1].replace('color','colour').replace('length','period'),index:+restore[2]-1,from:restore[3]};
  }
  function revisionDetailReply(raw,req,env,s,d,held){
    const fail=why=>say(false,why+' The preview is unchanged. Nothing applied.');
    if(!s.near||s.draft!==d||held!==s.heldRevision||held.draft!==d||!revisionRemaining(env,held,env.now()))
      return fail('The comparison expired or the chart changed. Compare the versions again.');
    const versions=[...d.past,d,...d.future];
    const first=held.selected??held.target?.single,last=held.end;
    const a=versions[first-1]?.spec,b=versions[last-1]?.spec;
    if(!a||!b||first===last)return fail('Choose two versions to compare.');
    const lo=Math.min(first,last),hi=Math.max(first,last);
    const rows=['Comparing versions '+first+' and '+last+'. Selected preview · version '+(d.past.length+1)+'.'];
    const shade=(spec,i)=>plotColour(spec,i).slice(6);
    const describe=(spec,i)=>spec.plots[i]?text(spec.plots[i])+' ('+shade(spec,i)+')':'absent';
    const plotChange=(x,y,i)=>'Plot '+(i+1)+' · '+describe(x,i)+' → '+describe(y,i);
    const changes=(x,y)=>Array.from({length:Math.max(x.plots.length,y.plots.length)},(_,i)=>i)
      .filter(i=>describe(x,i)!==describe(y,i));
    const index=req.index;
    if(index!=null&&!a.plots[index]&&!b.plots[index])return fail('That numbered plot is absent from both versions.');
    if(req.op==='restore'){
      if(/[?？;"“”\r\n]/.test(raw)||/^(?:can|could)\s+you\s/i.test(raw.trim()))return fail('Give the restore instruction directly to create a new preview.');
      if(s.plotRepair||s.plotFocus?.change||s.pendingDrawing||s.alternative||unresolvedPair.has(d)||heldRuleCorrections.has(d)||pendingRuleChoice.has(d))
        return fail('Finish the pending correction or comparison first.');
      const version=req.from==='first'?first:req.from==='second'?last:/^(earlier|older)$/.test(req.from)?lo:hi;
      const from=versions[version-1],spec=structuredClone(d.spec),old=from.spec.plots[index],current=spec.plots[index];
      if(from.chart!==d.chart||!old||!current||spec.cond||spec.bands||from.spec.cond||from.spec.bands)
        return fail('Choose a numbered plot available in both the source and the selected preview.');
      const field=req.field;
      if(field==='colour'){
        const colour=shade(from.spec,index);
        if(!Object.hasOwn(COLS,colour))return fail('That colour is unavailable in this preview.');
        if(shade(spec,index)===colour)return fail('That colour already matches version '+version+'.');
        current.plotColor=colour;
      }else{
        if(old.k!==current.k||typeOf(old)!==typeOf(current))return fail('Those plots use different formulas or scales. Restore the whole plot by version instead.');
        if(field==='period'&&['ma','atr','rsi','cci','highest','lowest'].includes(current.k)&&validPeriod(old.n))current.n=old.n;
        else if(field==='method'&&current.k==='ma'&&Object.hasOwn(AVG,old.type))current.type=old.type;
        else if(field==='source'&&['ma','src','rsi'].includes(current.k)&&typeof old.src==='string'&&typeof current.src==='string')current.src=old.src;
        else return fail('There is no single editable '+field+' on these plots.');
      }
      try{check(spec);}catch(e){if(e instanceof Ask)return fail(e.message);throw e;}
      if(build(spec).code===d.built.code)return fail('That '+field+' already matches version '+version+'.');
      s.plotFocus=s.linePair=s.plotBound=s.squeezeReview=s.stageFocus=s.timeline=s.periodGap=null;
      s.recentDraw=false;
      return preview(env,{spec,past:[...d.past,snapshot(d)],replaces:d.replaces,assumed:d.assumed},
        'Restored only the '+field+' from version '+version+'. '+plotChange(d.spec,spec,index)+'. Say “undo” to reverse this preview edit. Nothing applied.');
    }
    if(req.op==='bars'||req.op==='inputs'){
      const x=requirements(a),y=requirements(b);
      rows.push('Version '+first+' · '+x.bars+' complete candles · '+(x.fields.join(', ')||'constants')+'.',
        'Version '+last+' · '+y.bars+' complete candles · '+(y.fields.join(', ')||'constants')+'.');
      if(req.op==='bars')rows.push(x.bars===y.bars?'Equal calculation windows.':'Version '+(x.bars>y.bars?first:last)+' needs '+Math.abs(y.bars-x.bars)+' more complete candles.');
      else rows.push('Added inputs · '+(y.fields.filter(v=>!x.fields.includes(v)).join(', ')||'none')+'. Removed inputs · '+(x.fields.filter(v=>!y.fields.includes(v)).join(', ')||'none')+'.');
    }else if(req.op==='plot'){
      rows.push(plotChange(a,b,index));
      if(a.plots[index]&&b.plots[index]){
        const formula=text(a.plots[index])===text(b.plots[index]),colour=shade(a,index)===shade(b,index);
        rows.push(formula?(colour?'Same formula and colour.':'Only the displayed colour changed.'):colour?'The formula changed. The colour stayed the same.':'Both formula and colour changed.');
      }
    }else if(req.op==='steps'||req.op==='trail'){
      rows.push('In chronological order, by plot position.');
      const start=versions[lo-1].spec;
      if(req.op==='trail')rows.push('Version '+lo+' · '+describe(start,index));
      for(let i=lo;i<hi;i++){
        const x=versions[i-1].spec,y=versions[i].spec;
        if(req.op==='trail'){
          if(describe(x,index)!==describe(y,index))rows.push('Version '+(i+1)+' · '+describe(y,index));
        }else{
          const changed=changes(x,y);
          rows.push('Version '+(i+1)+' · '+(changed.length?'changed plot positions '+changed.map(n=>n+1).join(', '):'no displayed plot changes')+'.');
        }
      }
      if(req.op==='trail'&&rows.length>3&&describe(start,index)===describe(versions[hi-1].spec,index))rows.push('Back to the starting value.');
    }else if(req.op==='same'||req.op==='changed'){
      const changed=changes(a,b);
      const ids=req.op==='changed'?changed:a.plots.map((_,i)=>i).filter(i=>b.plots[i]&&
        (req.formulaOnly?text(a.plots[i])===text(b.plots[i]):describe(a,i)===describe(b,i)));
      rows.push(req.op==='changed'?'Changed plot positions, including colours.':req.formulaOnly?'Same formulas by plot position. Colours may differ.':'Same formulas and colours by plot position.');
      if(!ids.length)rows.push('No matching plot positions.');
      for(const i of ids.slice(0,12))rows.push(plotChange(a,b,i));
      if(ids.length>12)rows.push('Showing 12 of '+ids.length+' positions.');
    }
    s.revisionFocus=held;
    return say(true,rows.join('\n')+'\nPreview definitions only. Nothing applied.');
  }
  const versionLabel=x=>{
    const spec=x.spec,plots=spec.plots.map(p=>text(p)+(p.plotColor?' in '+p.plotColor:''));
    return [spec.cond||spec.bands?summary(spec):(spec.hist?'Histogram — ':'')+plots.join(', '),
      spec.levels.length?'levels '+spec.levels.join(', '):'',spec.color?'colour '+spec.color:''].filter(Boolean).join(' · ');
  };
  async function preview(env,x,head){
    const s=state(env),built=build(x.spec);
    if(s.draft&&x.past&&s.draft.chart!==alternativeChart(env))
      return say(false,'The chart changed. Return to the original chart or ask “where is my indicator preview?”. Nothing changed.');
    // Explanation preference belongs to this revision chain, not the next study.
    const explain=x.explain??(!!x.past&&s.draft?.explain);
    const draft={...x,explain,built,at:env.now(),past:(x.past||[]).slice(-20),future:x.future||[],chart:alternativeChart(env)};
    // Keep one local baseline per live preview. Do no extra script work until
    // asked, and never put prices into saved indicators or undo snapshots.
    try{
      const rows=comparisonRows(env);
      if(rows.length)previewSamples.set(draft,{rows,built,engine:root.MS_SCRIPT,run:root.MS_SCRIPT?.run});
    }catch{/* A formula preview also works without an available chart. */}
    s.draft=draft;s.near=true;s.asking=null;s.alternative=null;s.heldRevision=null;s.plotRepair=null;
    const note=draft.past.length||draft.future.length?'\nPreview '+(draft.past.length+1)+' of '+(draft.past.length+1+draft.future.length)+'. Say “list indicator versions” or “compare versions”.':'';
    if(explain){
      const {bars,fields}=requirements(x.spec),[a,b]=x.spec.plots;
      const lines=[head||'Preview, not on the chart yet.'];
      if(x.spec.plots.length===2&&a.k==='ma'&&b.k==='ma'&&a.type===b.type&&a.src===b.src&&a.n!==b.n){
        const [fast,slow]=a.n<b.n?[a,b]:[b,a];
        lines.push('The '+text(fast)+' reacts faster to recent changes. The '+text(slow)+' smooths out more of the short-term movement.');
      }
      lines.push('Inputs — '+(fields.join(', ')||'constant values')+'. Allow '+bars+' complete candle'+(bars===1?'':'s')+' for full calculation windows.');
      head=lines.join('\n');
    }
    const reply=show(built,x,head)+await history(env,draft);
    if(s.draft!==draft||!s.near)return say(false,'The preview changed before the reading finished.');
    const hint=draft.past.length>=2&&!draft.future.length&&(!env.previewHintsAllowed||env.previewHintsAllowed()===true)&&revisionPatterns(draft).trends.some(t=>t.changes.length===3&&t.changes.at(-1).v===draft.past.length+1)
      ?'\nA setting changed twice. Ask “what indicator settings do I keep changing?”':'';
    s.revisionFocus=hint?{draft,at:draft.at,hint:true}:null;
    const compareHint=x.spec.plots.length>1&&!x.spec.cond&&!x.spec.bands?'\nSay “compare plots 1 and 2 over 20 candles” to review their values and crosses.':'';
    const channelHint=containmentSettings(x.spec)?'\nTry “review squeeze over 20 candles” or “preview squeeze margins”.':'';
    return say(true,reply+note+hint+compareHint+channelHint);
  }
  // Each clause edits a private copy. Publish one undoable preview only
  // after every clause succeeds, without rebasing a draft onto another chart.
  const seriesEdit=new RegExp('^(?:change|make|set|replace|switch|colour|color|remove|drop|swap) '+plotRef+'(?: |$)');
  const fromVersion=new RegExp('^(restore|show|use) (?:just |only )?(?:the )?(?:formula (?:of|for) )?'+plotRef+' from (?:the )?(?:indicator )?version (\\d{1,2})$');
  // A composed plot owns its formula. Saving a copy of the input avoids
  // dangling references when an earlier plot is reordered or removed.
  // Index the actual formula tree in calculation order. Paths, not formula
  // strings, distinguish two identical operands used by separate branches.
  function formulaStages(plot){
    const rows=[];
    function visit(node,path){
      const inputs=[];
      for(const k of ['a','b','x','src'])if(node[k]&&typeof node[k]==='object')inputs.push(visit(node[k],path.concat(k)));
      const need=requirements({plots:[node]});
      rows.push({node,path,inputs,need});
      return rows.length;
    }
    visit(plot,[]);
    return rows;
  }
  function stageRequest(q,focus,d){
    if(!d||d.spec.cond||d.spec.bands||!d.spec.plots.length)return;
    q=q.replace(/^(?:can you |could you |please )/,'');
    const count=phrase=>{
      const mixed=/^(20|30|40|50|60|70|80|90)[ -](one|[1-9])$/.exec(phrase);
      if(mixed)return Number(mixed[1])+(mixed[2]==='one'?1:Number(mixed[2]));
      if(/^(one|2) 100$/.test(phrase))return phrase.startsWith('one')?100:200;
      return spokenSettingNumber(phrase);
    };
    const span=new RegExp('^(?:summari[sz]e|review|how did|what was the range of) '+plotRef+'(?: behave| move| change)? (?:over|in|for) (?:the )?(?:last |past )?([a-z0-9-]+(?: [a-z0-9]+)?) (?:closed )?(?:bars?|candles?)$').exec(q);
    if(span)return {ref:span[1],values:'window',count:count(span[2]),output:true};
    const trace=new RegExp('^(?:trace|break down|explain) '+plotRef+' (?:with (?:actual |real )?(?:values|numbers)|on (?:the )?(?:last|latest) closed candle)$').exec(q);
    if(trace)return {ref:trace[1],values:'all'};
    const start=new RegExp('^(?:trace|break down|show (?:the )?(?:calculation steps|stages) (?:for|of)) '+plotRef+'(?: step by step)?$').exec(q);
    if(start)return {ref:start[1]};
    if(focus?.draft!==d)return;
    const window=/^(?:summari[sz]e|review|how did|what was the range of) (?:stage ([a-z]+|\d+)|(?:that|this) stage|the output)(?: behave| move| change)? (?:over|in|for) (?:the )?(?:last |past )?([a-z0-9-]+(?: [a-z0-9]+)?) (?:closed )?(?:bars?|candles?)$/.exec(q);
    if(window)return {values:'window',number:window[1],output:q.includes('the output'),count:count(window[2])};
    if(focus.sample?.window){
      const pick=/^(?:(?:show|take me to|inspect|explain|what was|when was) (?:me )?(?:the )?)?(highest value|lowest value|biggest rise|biggest drop|largest rise|largest drop|first|last|previous|next|current)(?: (?:in|of|from))? (?:that (?:window|sample)|window candle|stage candle)$/.exec(q);
      if(pick)return {values:'window',pick:pick[1].replace('largest','biggest')};
      const other=/^(?:what about|compare|summari[sz]e|show) (?:stage ([a-z]+|\d+)|the output|that stage) (?:in|over|for) (?:the same|that) (?:window|sample)$/.exec(q);
      if(other)return {values:'window',number:other[1],output:q.includes('the output')};
      if(/^(?:repeat|refresh|update|show) (?:the |that )?stage window$/.test(q))
        return {values:'window',refresh:/^(?:refresh|update)/.test(q),count:focus.sample.window.count};
    }
    if(/^(?:show|read|list|refresh|update) (?:me )?(?:the )?(?:actual )?stage values$/.test(q))
      return {values:'all',refresh:/^(?:refresh|update)/.test(q)};
    const value=/^(?:(?:what (?:is|was)|read|inspect|show|explain) (?:the )?)?(?:value (?:of|for) (?:stage ([a-z]+|\d+)|that stage)|(?:stage ([a-z]+|\d+)|that stage)(?:'s)? value)$/.exec(q);
    if(value)return {values:'one',number:value[1]||value[2]};
    if(/^(?:what (?:fed|feeds) (?:this|that) stage|show (?:the )?(?:actual )?(?:stage inputs|input values)|where did that value come from)$/.test(q))return {values:'inputs'};
    if(/^(?:why did (?:that|this) stage change|what changed in (?:this|that) stage|show (?:the )?stage changes|compare stage values)$/.test(q))
      return {values:q.includes('stage changes')||q.includes('stage values')?'changes':'change'};
    const step=/^(?:(?:show|use|go to) (?:the )?)?(next|previous|first|last|latest|current) (?:calculation|trace) (?:bar|candle)$/.exec(q);
    if(step)return {values:'all',bar:step[1]};
    const offset=/^(?:show |read )?(?:the )?stage values ([a-z]+|\d+) (?:candles?|bars?) ago$/.exec(q);
    if(offset)return {values:'all',ago:offset[1]==='one'?1:Number(offset[1])};
    const move=/^(?:(?:explain|inspect|show) (?:the )?)?(next|previous|first|last|current|that) stage$/.exec(q);
    if(move)return {move:move[1]};
    if(/^(?:which stages depend on (?:it|that|this stage)|what depends on (?:it|that stage))$/.test(q))return {dependents:true};
    if(/^(?:repeat|show) (?:the )?(?:stages|calculation steps)$/.test(q))return {list:true};
    const m=/^(?:(explain|inspect|show|set|change) )?(?:stage ([a-z]+|\d+)|that stage)(?: (?:(period|length|source|type) )?to ([a-z0-9]+))?$/.exec(q);
    if(m)return {number:m[2],field:m[3],value:m[4],readOnly:['explain','inspect','show'].includes(m[1])};
    const source=/^use ([a-z0-9]+) for (?:stage ([a-z]+|\d+)|that stage)$/.exec(q);
    if(source)return {number:source[2],value:source[1],source:true};
  }
  // Evaluate all nodes in one local script. The emitted formula is shared
  // with the plot builder, including nested series and historical references.
  function stageValues(env,d,rows,cmd,focus,s,selection){
    const fail=msg=>say(false,msg+' The preview is unchanged.');
    const {plot,index}=selection,chart=alternativeChart(env),engine=root.MS_SCRIPT;
    if(chart==='offline'||typeof engine?.run!=='function')return fail('Open the chart with its indicator engine available.');
    const bars=comparisonRows(env),key=rowKey(bars),held=!cmd.ref&&!cmd.refresh&&focus?.sample;
    if(held&&(held.key!==key||held.engine!==engine||held.run!==engine.run))
      return fail('The trace sample changed. Say “refresh stage values” for a new reading.');
    const sec=env.drawingChart(env.chartState()).sec(),need=rows.at(-1).need;
    if(held&&held.sec!==sec)return fail('The candle interval changed. Refresh stage values.');
    const issue=rowProblem(bars,new Set(need.fields));
    if(issue)return fail(issue);
    if(bars.length<need.bars)return fail(historyNeeded(bars.length,need.bars));
    const last=bars.length-1,first=need.bars-1;
    const windowCount=cmd.count===undefined?held?.window?.count:cmd.count;
    if(cmd.values==='window'&&(!Number.isInteger(windowCount)||windowCount<1||windowCount>last-first+1))
      return fail('Choose 1 to '+(last-first+1)+' closed candles with complete calculation windows.');
    let at=held?held.at:last;
    if(cmd.ago!==undefined)at=last-cmd.ago;
    if(cmd.bar==='previous')at--;
    if(cmd.bar==='next')at++;
    if(cmd.bar==='first')at=first;
    if(cmd.bar==='latest'||cmd.bar==='last')at=last;
    if(!Number.isInteger(at)||at<first||at>last)return fail('Choose 0 to '+(last-first)+' candles ago for a full calculation window.');
    const compare=['changes','change'].includes(cmd.values);
    if(compare&&at===first)return fail('I need one earlier complete calculation window to compare changes.');
    if(compare&&bars[at].time-bars[at-1].time!==sec)return fail('A time gap separates these candles. I can’t report a consecutive change.');
    // Reuse the last trace only after verifying the entire closed sample,
    // draft, interpreter and interval. Keep repeated subexpressions once.
    let values=held?.values;
    if(!values){
      const read=[],seen=new Map(),ids=rows.map(({node})=>{
        if(node.k==='num')return -1;
        const id=JSON.stringify(node);
        if(!seen.has(id)){seen.set(id,read.length);read.push(node);}
        return seen.get(id);
      });
      if(read.length>64)return fail('This trace exceeds 64 distinct calculated stages. Isolate a shorter formula.');
      const series=read.length?formulaPlots(d,chart,key,bars,build({plots:read,levels:[]}).code).plots:[];
      if(!series||series.length!==read.length)return fail('The chart could not calculate each stage.');
      values=ids.map(id=>id<0?null:series[id].v);
    }
    const get=(i,t)=>t+1<rows[i].need.bars?null:values[i]?values[i][t]:rows[i].node.v;
    const fmt=n=>Number.isFinite(n)?String(Number(n.toPrecision(10))):'unavailable';
    const label=i=>'Stage '+(i+1)+' • '+text(rows[i].node);
    const sample={at,key,engine,run:engine.run,sec,values,window:held?.window};
    if(cmd.values==='window'){
      const begin=last-windowCount+1,points=[];
      let gaps=0,up=0,down=0,flat=0,low,high,rise,drop,mean=0;
      for(let t=begin;t<=last;t++){
        const v=get(index,t),prior=t>begin?get(index,t-1):null;
        const gap=t>begin&&bars[t].time-bars[t-1].time!==sec;
        if(gap)gaps++;
        if(!Number.isFinite(v))continue;
        const p={t,v};
        points.push(p);
        mean+=v/points.length-mean/points.length;
        if(!low||v<low.v)low=p;
        if(!high||v>high.v)high=p;
        if(gap||!Number.isFinite(prior)||!Number.isFinite(v-prior))continue;
        p.delta=v-prior;
        if(v>prior){up++;if(!rise||p.delta>rise.delta)rise=p;}
        else if(v<prior){down++;if(!drop||p.delta<drop.delta)drop=p;}
        else flat++;
      }
      if(!points.length)return fail('No available values for this stage in that window.');
      const heading='Plot '+(plot+1)+' • '+label(index)+' • '+windowCount+' closed candles ending '+candleTime(bars[last])+'.';
      const lines=[heading];
      if(cmd.pick){
        const pick=cmd.pick,p=pick==='next'?points.find(p=>p.t>at):pick==='previous'?points.slice().reverse().find(p=>p.t<at):
          pick==='current'?points.find(p=>p.t===at):({'highest value':high,'lowest value':low,'biggest rise':rise,'biggest drop':drop,first:points[0],last:points.at(-1)})[pick];
        if(!p)return fail('No such reading in this window. The selected candle is unchanged.');
        sample.at=p.t;
        lines.push(pick+' • '+candleTime(bars[p.t])+' • '+fmt(p.v)+'.');
        if(p.delta!==undefined)lines.push('Previous '+fmt(get(index,p.t-1))+' • change '+fmt(p.delta)+'.');
        const measure=pick.startsWith('biggest')?'delta':pick.endsWith('value')?'v':null;
        if(measure&&points.filter(x=>x[measure]===p[measure]).length>1)lines.push('Tied readings. Selected the earliest.');
        lines.push('Ask “what fed that stage?” for this candle.');
      }else{
        sample.at=last;
        lines.push(points.length+' available • mean '+fmt(mean)+'.',
          'Low '+fmt(low.v)+' at '+candleTime(bars[low.t])+'. High '+fmt(high.v)+' at '+candleTime(bars[high.t])+'.',
          'First '+fmt(get(index,begin))+' → last '+fmt(get(index,last))+'.',
          'Consecutive changes • '+up+' up, '+down+' down, '+flat+' flat.',
          'Try “biggest rise in that window” or “highest value in that window”.');
      }
      if(gaps)lines.push(gaps+(gaps===1?' time gap.':' time gaps.')+' Changes across gaps excluded.');
      if(points.length<windowCount)lines.push((windowCount-points.length)+' unavailable values excluded.');
      sample.window={count:windowCount};
      s.stageFocus={...selection,sample};
      return say(true,lines.join('\n'));
    }
    const change=(i,t)=>{
      const b=get(i,t),a=get(i,t-1);
      return fmt(a)+' → '+fmt(b)+(Number.isFinite(a)&&Number.isFinite(b)&&Number.isFinite(b-a)?' (change '+fmt(b-a)+')':' (change unknown)');
    };
    const position=at===last?'latest closed candle':last-at===1?'one candle ago':(last-at)+' candles ago';
    const lines=['Plot '+(plot+1)+' • '+candleTime(bars[at])+' • '+position+'.'];
    if(compare)lines.push('Compared with '+candleTime(bars[at-1])+'.');
    const one=i=>label(i)+' • '+(compare?change(i,at):fmt(get(i,at)))+'.';
    if(cmd.values==='all'||cmd.values==='changes')lines.push(...rows.map((_,i)=>one(i)));
    else{
      const {node,inputs,need:part}=rows[index];
      lines.push(one(index));
      if(cmd.values!=='one'){
        const t=node.k==='prev'?at-1:at;
        if(inputs.length){
          lines.push('Direct inputs • '+candleTime(bars[t])+'.');
          for(const id of inputs)lines.push(label(id-1)+' • '+(compare?change(id-1,t):fmt(get(id-1,t)))+'.');
          if(node.k==='op'){
            const [a,b]=inputs.map(id=>get(id-1,t));
            if([a,b,get(index,at)].every(Number.isFinite))lines.push(fmt(a)+' '+({add:'+',sub:'−',mul:'×',div:'÷'})[node.op]+' '+fmt(b)+' = '+fmt(get(index,at))+'.');
          }
        }
        const fields=inputs.length?(node.type==='vwma'?['volume']:[]):part.fields;
        if(fields.length)lines.push('Candle inputs • '+fields.map(f=>f+' '+(compare?fmt(bars[at-1][f])+' → ':'')+fmt(bars[at][f])).join(', ')+'.');
        lines.push('Full window • '+part.bars+' candles from '+candleTime(bars[at-part.bars+1])+'.',...part.notes);
      }
    }
    const from=at-first-(compare?1:0);
    if(bars.slice(from+1,at+1).some((b,i)=>b.time-bars[from+i].time!==sec))lines.push('Gaps in recorded candles. Window lengths count available bars.');
    if(!Number.isFinite(get(rows.length-1,at)))lines.push('The final output is unavailable on this candle.');
    if(at===last&&cmd.values==='all')lines.push('Try “show stage 1 value”, “what fed that stage?” or “previous trace candle”.');
    s.stageFocus={...selection,sample};
    return say(true,lines.join('\n'));
  }
  async function stageReply(raw,cmd,s,d,focus,env){
    const fail=x=>say(false,x+' The preview is unchanged.');
    if(d.chart!==alternativeChart(env))return fail('Return to the chart where you started the preview.');
    if(!cmd.ref&&(!(env.now()>=focus.at&&env.now()-focus.at<2*MIN)||focus.draft!==d))
      return fail('That reference expired. Trace the plot again.');
    const i=cmd.ref?plotIndex(cmd.ref,d.spec.plots.length):focus.plot;
    if(!d.spec.plots[i]||cmd.ref&&d.spec.levels.length&&cmd.ref.includes('line'))return fail('Use a listed plot number.');
    const spec=cmd.value?structuredClone(d.spec):d.spec,rows=formulaStages(spec.plots[i]);
    const n=cmd.output?rows.length-1:cmd.number?plotIndex(cmd.number,rows.length):
      cmd.ref||cmd.move==='first'?0:cmd.move==='last'?rows.length-1:focus.index+(cmd.move==='next'?1:cmd.move==='previous'?-1:0);
    if(!rows[n])return fail('Choose a stage from 1 to '+rows.length+'.');
    const {node,path,need}=rows[n],at=cmd.ref?env.now():focus.at;
    if(cmd.values){
      try{return stageValues(env,d,rows,cmd,focus,s,{draft:d,plot:i,index:n,at});}
      catch{return fail('I couldn’t verify the stage values. Check the chart and try again.');}
    }
    const describe=({node,need,inputs},idx)=>'Stage '+(idx+1)+' • '+text(node)+(inputs.length?' • uses '+inputs.join(' and '):'')+
      ' • '+need.bars+' complete '+(need.bars===1?'candle':'candles')+' for a full window.';
    const title='Plot '+(i+1)+' • '+text(spec.plots[i])+'.';
    if(!cmd.value){
      s.stageFocus={draft:d,plot:i,index:n,at,sample:cmd.ref?null:focus.sample};
      if(cmd.ref||cmd.list)return say(true,[title,...rows.map(describe),'Calculation order only. Try “explain stage 1”, “show stage values” or “which stages depend on it?”.'].join('\n'));
      if(cmd.dependents){
        const ids=rows.flatMap((r,j)=>r.path.length<path.length&&r.path.every((k,z)=>path[z]===k)?[j+1]:[]);
        return say(true,'Stage '+(n+1)+(ids.length?' feeds '+ids.join(', ')+' in plot '+(i+1)+'.':' is the final output.')+' Other plots keep independent copies.');
      }
      return say(true,[title,describe(rows[n],n),'Inputs • '+(need.fields.join(', ')||'constant')+'.',...need.notes].join('\n'));
    }
    if(unresolvedPair.has(d)||s.periodGap)return fail('Finish the pending period correction first.');
    if(/[;\r\n]/.test(raw))return fail('Give one stage change at a time.');
    const before=text(node),v=cmd.value;
    if(cmd.field&&!(cmd.field==='type'?/^(?:ema|sma|rma|wma|hma|vwma)$/.test(v):cmd.field==='source'?Object.hasOwn(SRC,v):/^\d+$/.test(v)))
      return fail('That value does not match the requested '+cmd.field+'.');
    if(Object.hasOwn(SRC,v)){
      if(!['ma','rsi','src'].includes(node.k)||typeof node.src!=='string')return fail('Change the stage that takes the raw input directly.');
      if((node.src==='volume')!==(v==='volume'))return fail('Keep price and volume on their original scales.');
      node.src=v;
    }else if(!cmd.source&&/^\d+$/.test(v)){
      if(!['ma','rsi','atr'].includes(node.k))return fail('Choose an average, RSI or ATR stage with one period.');
      const max=node.k==='ma'?1000:200;
      if(+v<2||+v>max)return fail('Choose a period from 2 to '+max+'.');
      node.n=+v;
    }else if(!cmd.source&&node.k==='ma'&&/^(?:ema|sma|rma|wma|hma|vwma)$/.test(v))node.type=v;
    else return fail('Choose a valid input, period or average type for that stage.');
    if(before===text(node))return say(true,'Stage '+(n+1)+' already matches. No revision added.');
    try{check(spec);}catch(e){if(e instanceof Ask)return fail(e.message);throw e;}
    const msg='Plot '+(i+1)+', stage '+(n+1)+' • '+before+' → '+text(node)+'. Full plot window '+rows.at(-1).need.bars+
      ' → '+requirements({plots:[spec.plots[i]]}).bars+' candles. Other plots unchanged.';
    if(raw.includes('?')||cmd.readOnly)return say(true,msg+' Hypothetical only. Nothing changed.');
    const result=await preview(env,{spec,past:[...d.past,snapshot(d)],replaces:d.replaces},msg);
    if(result.ok&&s.draft!==d)s.stageFocus={draft:s.draft,plot:i,index:n,at};
    return result;
  }
  function compositionRequest(q){
    const cmd=q.replace(/^(?:please |now |also )+/,'');
    let m;
    if((m=/^(?:add|append) (?:a |another )?(?:new )?plots? (?:for |of |with )?(.+)$/.exec(cmd)))return {op:'add',formula:m[1]};
    if((m=new RegExp('^insert (?:a )?plot (?:for |of )?(.+) (before|after) '+plotRef+'$').exec(cmd)))
      return {op:m[2],formula:m[1],ref:m[3]};
    if((m=new RegExp('^replace '+plotRef+' with (?:the )?(?:formula|series) (.+)$').exec(cmd)))
      return {op:'replace',ref:m[1],formula:m[2]};
    if((m=new RegExp('^(?:duplicate|copy) '+plotRef+'(?: (?:with |at )?(?:length |period )?(\\d+))?(?: in ([a-z]+))?$').exec(cmd)))
      return {op:'copy',ref:m[1],period:m[2],color:m[3]};
    if((m=new RegExp('^(smooth|add (?:a )?(?:signal line|smoothed copy) (?:for|of)) '+plotRef+' (?:using|with) (?:an? )?(ema|sma|hma|wma|rma|vwma) (\\d+)(?: in ([a-z]+))?$').exec(cmd)))
      return {op:m[1]==='smooth'?'smooth':'signal',ref:m[2],type:m[3],period:m[4],color:m[5]};
    if((m=new RegExp('^(?:use ([a-z][a-z0-9]*) (?:as (?:the )?source (?:for|of)|for) '+plotRef+'|(?:change|set|switch) (?:the )?source (?:on|for|of) '+plotRef+' to ([a-z0-9]+))$').exec(cmd)))
      return {op:'source',ref:m[2]||m[3],source:m[1]||m[4]};
    if((m=new RegExp('^move '+plotRef+' (before|after) '+plotRef+'$').exec(cmd)))return {op:'move',ref:m[1],way:m[2],target:m[3]};
    if((m=new RegExp('^(?:keep only|isolate) '+plotRef+'$').exec(cmd)))return {op:'only',ref:m[1]};
    return null;
  }
  function composePlots(raw,request,d,env,collect=false){
    const fail=message=>say(false,message+' The preview is unchanged.');
    if(d.chart!==alternativeChart(env))return fail('Return to the original chart before editing its plots.');
    if(unresolvedPair.has(d))return fail('Resolve the missing period first or say “keep current periods”.');
    if(/[?;\r\n]/.test(raw))return fail('State the plot edit directly and approve separately.');
    if(d.spec.cond||d.spec.bands||!d.spec.plots.length)return fail('Choose a preview with individually numbered plots.');
    const spec=structuredClone(d.spec),P=spec.plots;
    const {op,formula,ref,period,color,source,target}=request;
    if(spec.levels.length&&[ref,target].some(x=>x&&/\bline\b/.test(x)))return fail('Specify a plot number to distinguish it from a flat level.');
    const i=ref?plotIndex(ref,P.length):P.length,j=target?plotIndex(target,P.length):-1;
    if(ref&&!P[i]||target&&!P[j])return fail('Choose a listed plot.\n'+plotList(spec));
    if(color&&!Object.hasOwn(COLS,color))return fail('Choose a supported colour, for example blue or orange.');
    const p=P[i],label='Plot '+(i+1);
    let head,assumed=[],focus=i;
    try{
      if(formula){
        const parsed=body(formula.split(' ')),fragment=parsed.spec;
        if(fragment.bands||fragment.cond||fragment.hist||fragment.levels.length||fragment.pane!==null||!fragment.plots.length)
          return fail('Give just the plot formulas and an optional colour. Keep levels and signals separate.');
        if(op==='replace'&&fragment.plots.length!==1)return fail('Give one replacement series.');
        check(fragment);
        assumed=parsed.assumed;
        const at=i+(op==='after'?1:0);
        for(const line of fragment.plots){
          const shade=fragment.color||(op==='replace'&&p.plotColor);
          if(shade)line.plotColor=shade;
        }
        P.splice(at,op==='replace'?1:0,...fragment.plots);
        focus=fragment.plots.length===1?at:null;
        head=(op==='replace'?'Replaced':'Added')+' '+fragment.plots.length+' series at plot '+(at+1)+'.';
      }else if(op==='source'){
        if(!Object.hasOwn(SRC,source))return fail('Choose close, open, high, low, hl2, hlc3, ohlc4 or volume.');
        if(!['ma','rsi','src'].includes(p.k)||typeof p.src!=='string')return fail('Choose a simple average, RSI or raw price plot with one input.');
        p.src=source;
        head=label+' now uses '+source+'.';
      }else if(op==='only'){
        spec.plots=[p];
        focus=0;
        head='Kept only '+text(p)+' and any flat levels.';
      }else if(op==='move'){
        if(i===j)return fail('Choose two different plots.');
        const anchor=P[j];
        P.splice(i,1);
        P.splice(P.indexOf(anchor)+(request.way==='after'?1:0),0,p);
        focus=P.indexOf(p);
        head='Moved '+text(p)+' '+request.way+' '+text(anchor)+'.';
      }else{
        const copy=structuredClone(p);
        delete copy.plotColor;
        let line=copy;
        if(op==='copy'){
          if(period){
            const edited=revise('make plot '+(i+1)+' '+period,spec);
            if(!edited?.spec)return fail(edited?.ask||'Choose a plot with one editable period.');
            line=edited.spec.plots[i];
          }
        }else{
          if(+period<2||+period>1000)return fail('Use a smoothing period from 2 to 1000.');
          line={k:'ma',type:request.type,n:+period,src:copy};
          if(text(line).length>240)return fail('That formula is too deeply nested for a clear preview.');
        }
        const shade=color||(op==='smooth'&&p.plotColor);
        if(shade)line.plotColor=shade;
        if(op==='smooth')P[i]=line;
        else P.push(line);
        focus=P.indexOf(line);
        head=op==='smooth'?label+' is now '+text(line)+'.':'Added plot '+P.length+' from '+label.toLowerCase()+'. This copy keeps its own formula if you edit the original.';
      }
      if(spec.plots.length>64)return fail('The chart supports up to 64 plots.');
      check(spec);
      if(spec.levels.length&&typeOf(spec.plots[0])!==typeOf(d.spec.plots[0]))return fail('Remove the old flat levels before changing scales.');
    }catch(e){if(e instanceof Ask)return fail(e.message);throw e;}
    if(collect)return {spec,assumed,focus,head};
    if(build(spec).code===d.built.code)return say(true,'The plots already match. Preview history is unchanged.');
    return preview(env,{spec,assumed,past:[...d.past,snapshot(d)],replaces:d.replaces},
      head+'\n'+plotList(spec)+'\nNothing applied. Say “undo” to reverse this edit.');
  }
  // Resolve references against the working copy, then publish one preview.
  // A multi-series insertion has no unique target for "it".
  function missingPlotField(input){
    if(!/\b(?:plot|line|it|the copy)\b/.test(input))return null;
    if(/^(?:smooth|add (?:a )?(?:signal line|smoothed copy)) .+ (?:with|using) (?:an? )?(?:ema|sma|hma|wma|rma|vwma)$/.test(input)||
      /^(?:copy|duplicate|set|make|change) .+ (?:length|period)(?: to| at)?$/.test(input))return 'period';
    if(/^(?:change|set|switch) (?:the )?source (?:on|for|of) .+ to$/.test(input))return 'source';
    if(/^move .+ (?:before|after)(?: plot)?$/.test(input))return 'destination';
    if(new RegExp('^(?:change|make|set) (?:'+plotRef+'|it|that plot|the copy|the new plot) to$').test(input))return 'setting';
    if(new RegExp('^colou?r (?:'+plotRef+'|it|the copy|that plot|the new plot)(?: in)?$').test(input)||
      /^(?:copy|duplicate|smooth|make) .+ in$/.test(input))return 'color';
    return null;
  }
  const plotFieldHint={
    period:'Give the missing period, for example “use period 20”.',
    source:'Give the missing source, for example “use source open”.',
    color:'Give the missing colour, for example “use blue”.',
    setting:'Give the missing plot setting, for example “use period 20”, “use EMA 12” or “use blue”.',
    destination:'Give the destination in the working copy, for example “use plot 2”.'
  };
  function plotSequence(q){
    if(q.length>500||!/\b(?:then|and)\b| , /.test(q))return null;
    let command=q.replace(/^(?:please |now |also )+/,'').replace(/\bone\b/g,'1');
    // “Change plot 1 to 10, plot 2 to 20” has one verb but two explicit
    // targets. Never carry a removal, move, or inferred plot number forward.
    if(/^(?:change|make|set) plot \d+ to /.test(command))
      command=command.replace(/ (?:, (?:and )?|and |then )(?=plot \d+ to(?: |$))/g,' then change ');
    const parts=command
      .split(/(?: (?:, )?(?:and )?then | (?:, (?:and )?|and )(?=(?:copy|duplicate|insert|append|add|move|smooth|isolate|keep|change|make|set|switch|replace|use|colou?r|remove|drop|swap|apply|approve|confirm|explain)\b))/);
    if(parts.length<2||!(compositionRequest(parts[0])||seriesEdit.test(parts[0])||missingPlotField(parts[0])))return null;
    if(!parts.some(part=>compositionRequest(part)||missingPlotField(part)||/\b(?:it|that plot|the copy|the new plot)\b/.test(part))&&
      !parts.every(part=>/^(?:change|make|set|replace|switch|colour|color) /.test(part)&&seriesEdit.test(part)))return null;
    const explain=/^explain (?:it|the formula|the result|how it works|each line|each plot)$/.test(parts.at(-1));
    if(explain)parts.pop();
    return {parts,explain};
  }
  function plotRepairRequest(q,held,raw){
    const cmd=q.replace(/^please /,'').replace(/\bone\b/g,'1');
    if(/^(?:show|list|read|review) (?:the )?(?:pending|remaining|unchecked) (?:plot )?(?:edits|steps)$/.test(cmd))return {op:'pending'};
    if(/^(?:what (?:is missing|do you need|should i give you)|which (?:field|value) is missing)(?: for (?:that|this|the failed) step)?$/.test(cmd))return {op:'why'};
    if(held?.missing&&raw.length<=100){
      const answer=raw.toLowerCase().trim().replace(/[.!?？]+$/,'').replace(/\s+/g,' ')
        .replace(/^(?:please )?(?:use |make that |i meant |try |actually,? )?/,'').replace(/ (?:please|instead|for that step)$/,'');
      const key=held.missing;
      let value;
      if(key==='period')value=spokenSettingNumber(answer.replace(/^(?:the )?(?:period|length)(?: of| is)? /,'').replace(/ (?:bars|candles)$/,''));
      if(key==='destination'&&/^(?:the )?plot (?:number )?/.test(answer))
        value=spokenSettingNumber(answer.replace(/^(?:the )?plot (?:number )?/,''));
      if(key==='source'||key==='color'){
        const v=answer.replace(key==='source'?/^(?:the )?source(?: is)? /:/^(?:the )?colou?r(?: is)? /,'');
        if(Object.hasOwn(key==='source'?SRC:COLS,v))value=v;
      }
      if(key==='setting'){
        const setting=answer.replace(/^(?:period|length|colou?r) /,'');
        const average=/^(ema|sma|wma|hma) (.+)$/.exec(setting);
        const n=spokenSettingNumber(average?average[2]:setting);
        if(n!=null&&!/^colou?r /.test(answer))value=average?average[1]+' '+n:n;
        else if(Object.hasOwn(COLS,setting)&&!/^(?:period|length) /.test(answer))value=setting;
      }
      if(value!=null)return {op:'fill',key,value};
    }
    if(/^(?:why did (?:the |that )?(?:plot edit|indicator edit|edit sequence) fail|show (?:the )?failed (?:plot|indicator) edit|what went wrong with the plots)$/.test(cmd))return {op:'why'};
    if(/^(?:show|list|read) (?:the )?plots before (?:the failed edit|that step|the error)$/.test(cmd))return {op:'plots'};
    if(/^(?:keep|preview) (?:only )?(?:the )?(?:valid|successful) (?:plot )?(?:steps|edits)$/.test(cmd))return {op:'prefix'};
    if(/^(?:discard|cancel|forget) (?:the )?(?:failed (?:(?:plot|indicator) )?edits?|plot repair)$/.test(cmd))return {op:'cancel'};
    const edit=/^(skip|drop|replace|change) (?:the )?(?:failed (?:plot )?(?:step|edit)|(?:plot )?step (\d+))(?: (?:with|to) (.+))?$/.exec(cmd);
    if(edit)return {op:edit[1],index:edit[2]&&+edit[2],value:edit[3]};
    const fix=/^(?:use|i meant|try|make it) (plot|period|source|colou?r) ([a-z0-9]+)(?: (?:instead|for that step))?$/.exec(cmd);
    return fix?{op:'field',field:fix[1],value:fix[2]}:null;
  }
  function repairPlotSequence(raw,r,s,d,env,held){
    const fail=why=>say(false,why+' Nothing applied.');
    const age=env.now()-held.at;
    if(s.plotRepair!==held||held.draft!==d||d.chart!==alternativeChart(env)||!Number.isFinite(age)||age<0||age>=120000){
      if(s.plotRepair===held)s.plotRepair=null;
      return fail('That edit sequence expired or the chart changed. Start again on the current preview.');
    }
    const {sequence,n,why,plots,heads}=held,parts=sequence.parts.slice();
    if(r.op==='pending')return say(true,['Working copy only. No changes saved.',...parts.map((step,i)=>
      (i+1)+'. '+(i<n?'Checked':i===n?'Blocked':'Unchecked')+' · '+step),why,'Nothing applied.'].join('\n'));
    if(r.op==='why')return say(true,'Step '+(n+1)+' of '+parts.length+' — '+why+'\n'+n+' valid before it, '+(parts.length-n-1)+' still unchecked. No edits saved. Say “show plots before the error” or “replace step '+(n+1)+' with make plot 1 blue”.');
    if(r.op==='plots')return say(true,['Working copy before step '+(n+1)+' only.',...heads.map((h,i)=>(i+1)+'. '+h),plots,'Original preview unchanged.'].join('\n'));
    if(/[?？;"“”\r\n]/.test(raw)||/\b(?:approve|apply|confirm|execute)\b/i.test(raw))return fail('Give the correction directly. Approval is separate.');
    if(r.op==='cancel'){s.plotRepair=null;return say(true,'Discarded the failed edits. Original preview unchanged.');}
    if(r.index!=null&&r.index!==n+1)return fail('The blocked step is '+(n+1)+'. Replace that step or discard the failed edits.');
    if(r.op==='fill'){
      if(r.key!==held.missing)return fail('The missing field changed. Review the pending steps.');
      const period=r.key==='setting'&&typeof r.value==='string'&&r.value.includes(' ')?Number(r.value.split(' ')[1]):r.value;
      if((r.key==='period'||r.key==='setting'&&typeof period==='number')&&!validPeriod(period))return fail('Use a whole period from 2 to 1000.');
      if(r.key==='destination'){
        if(!Number.isInteger(r.value)||r.value<1||r.value>held.count)return fail('Choose a destination from plot 1 to '+held.count+'.');
        parts[n]=parts[n].replace(/ plot$/,'')+' plot '+r.value;
      }else parts[n]+=' '+r.value;
    }else if(r.op==='prefix')parts.length=n;
    else if(r.op==='skip'||r.op==='drop'){
      if(r.value)return fail('Skip the step or give a replacement.');
      parts.splice(n,1);
      // A pronoun in the suffix could now resolve to a different plot.
      if(parts.slice(n).some(x=>/\b(?:it|that plot|the copy|the new plot)\b/.test(x)))return fail('A later edit refers back to a plot. Replace the failed step or preview the valid edits.');
    }else if(r.op==='field'){
      if(held.missing)return fail(plotFieldHint[held.missing]);
      const changes={
        plot:/\b(?:it|that plot|the copy|the new plot|plot \d+)\b/g,
        period:/\b(?:(?:sma|ema|wma|hma|vwma|rma|length|period)(?: to)?|plot \d+ to) \d+\b/g,
        source:/\bto [a-z0-9]+$/g,
        color:/\b[a-z]+$/g
      };
      const key=r.field==='colour'?'color':r.field,pattern=changes[key],value=r.value;
      const input=parts[n];
      if(input.match(pattern)?.length!==1||(['plot','period'].includes(key)&&!/^\d+$/.test(value))||
        (key==='source'&&(!/\bsource\b/.test(input)||!Object.hasOwn(SRC,value)))||
        (key==='color'&&(!Object.hasOwn(COLS,value)||!/(?: in |^(?:make|colou?r) )/.test(input))))
        return fail('Specify the whole replacement for step '+(n+1)+'.');
      parts[n]=input.replace(pattern,m=>key==='plot'?'plot '+value:key==='source'?'to '+value:key==='period'?m.replace(/\d+$/,value):value);
    }else{
      if(!r.value||/\bthen\b| , /.test(r.value))return fail('Give one replacement edit for step '+(n+1)+'.');
      parts[n]=r.value;
    }
    if(!parts.length)return fail('There are no valid edits to keep. Replace the first step or discard the failed edits.');
    const full=parts.join(' then ');
    if(full.length>500)return fail('Keep the corrected sequence within 500 characters.');
    return composeSequence(full,{parts,explain:sequence.explain},d,env,held.at);
  }
  function composeSequence(raw,sequence,d,env,started=env.now()){
    const fail=why=>say(false,why+' The full preview is unchanged. Nothing applied.');
    const s=state(env);
    if(/[?？;\r\n]/.test(raw)||/\b(?:apply|approve|confirm|execute)\b/i.test(raw))return fail('State the changes directly and approve separately.');
    s.plotRepair=null;
    if(d.chart!==alternativeChart(env))return fail('Return to the original chart first.');
    if(unresolvedPair.has(d))return fail('Resolve the missing period before combining edits.');
    if(sequence.parts.length>6)return fail('Group up to six edits at once.');
    let spec=d.spec,focus=null,created=false;
    const heads=[],assumed=[];
    for(const [n,input] of sequence.parts.entries()){
      const reject=(why,missing=null)=>{
        s.plotRepair={draft:d,sequence,n,why,missing,count:spec.plots.length,plots:plotList(spec),heads:[...heads],at:started};
        return fail('Step '+(n+1)+' — '+why+' Say “show plots before the error” or “replace step '+(n+1)+' with make plot 1 blue”.');
      };
      if(n<sequence.parts.length-1&&/^(?:remove|drop|swap) /.test(input))
        return reject('Put a removal or swap last so plot numbers stay clear.');
      if(/\b(?:the copy|the new plot)\b/.test(input)&&!created)return reject('Specify the plot number for that reference.');
      if(focus===null&&/\b(?:it|that plot|the copy|the new plot)\b/.test(input))return reject('Name a single plot for that change.');
      const part=input.replace(/\b(?:it|that plot|the copy|the new plot)\b/g,'plot '+(focus+1));
      const missing=missingPlotField(part);
      if(missing)return reject(plotFieldHint[missing],missing);
      const request=compositionRequest(part);
      if(request){
        const same=created&&request.ref&&plotIndex(request.ref,spec.plots.length)===focus;
        const result=composePlots(raw,request,{...d,spec},env,true);
        if(!result.spec)return reject(result.text.replace(/ The preview is unchanged\.$/,''));
        spec=result.spec;
        focus=result.focus;
        created=!!same||['copy','signal','add','before','after'].includes(request.op);
        heads.push(result.head);
        assumed.push(...result.assumed);
      }else{
        const m=seriesEdit.exec(part);
        if(!m)return reject('Give a numbered plot change.');
        const edit=revise(part,spec);
        if(!edit?.spec)return reject(edit?.ask||'Give a valid plot edit.');
        const target=/^(?:remove|drop|swap) /.test(part)?null:plotIndex(m[1],spec.plots.length);
        created=created&&target!==null&&target===focus;
        focus=target;
        spec=edit.spec;
        heads.push(edit.said);
      }
    }
    if(build(spec).code===d.built.code)return say(true,'Those edits leave the same indicator. The preview history is unchanged.');
    return preview(env,{spec,assumed,past:[...d.past,snapshot(d)],replaces:d.replaces,explain:d.explain||sequence.explain},
      heads.map((line,i)=>(i+1)+'. '+line).join('\n')+'\n'+plotList(spec)+'\nOne preview. Say “undo” to reverse all these changes. Nothing applied.');
  }
  function plotRevision(q,raw,d,env){
    const cmd=q.replace(/^please /,'').replace(/\bone\b/g,'1');
    const restore=fromVersion.exec(cmd);
    const parts=!restore&&seriesEdit.test(cmd)&&cmd.split(/(?: , (?:and )?(?:then )?| (?:and then|then|and) (?=(?:make|set|change|replace|switch|colour|color|remove|drop|swap|approve|apply|confirm)\b))/);
    if(!restore&&!(parts?.length>1))return null;
    return ()=>{
      const fail=why=>say(false,why+' The indicator preview is unchanged.');
      if(d.chart!==alternativeChart(env))return fail('Return to the original chart before revising this indicator.');
      const read=restore&&restore[1]==='show';
      if(!read&&/[?\r\n]/.test(raw))return fail('State the edits directly to change the preview.');
      let spec=d.spec;
      const edits=[];
      if(restore){
        const [,,ref,version]=restore,all=[...d.past,snapshot(d),...d.future],source=all[Number(version)-1]?.spec;
        if(!source)return fail('Choose a version from 1 to '+all.length+'.');
        if(/\bline\b/.test(ref)&&(source.levels.length||d.spec.levels.length))return fail('Please specify a plot number to distinguish it from a flat level.');
        const i=plotIndex(ref,source.plots.length),old=source.plots[i];
        if(!old)return fail('That plot is absent from version '+version+'.');
        const label='Plot '+(i+1)+' from version '+version+' — '+text(old);
        if(read)return say(true,label+'. The current preview is unchanged.');
        if(!spec.plots[i])return fail('There is no matching numbered plot in this preview.');
        if(ref.includes('last')&&spec.plots.length!==source.plots.length)return fail('The plot counts differ. Give a specific plot number.');
        spec=structuredClone(d.spec);
        const colour=spec.plots[i].plotColor;
        spec.plots[i]=structuredClone(old);
        if(colour)spec.plots[i].plotColor=colour;
        else delete spec.plots[i].plotColor;
        try{check(spec);}catch(e){if(e instanceof Ask)return fail(e.message);throw e;}
        edits.push(label+'. Restored the formula and kept the current colours.');
      }else{
        if(parts.length>6)return fail('Group up to six plot edits at a time.');
        for(const [index,part] of parts.entries()){
          if(!seriesEdit.test(part))return fail('Name the plot for change '+(index+1)+' and approve separately.');
          if(index<parts.length-1&&/^(?:remove|drop|swap) /.test(part))
            return fail('Put a removal or swap last so plot numbers stay clear.');
          const edit=revise(part,spec);
          if(!edit?.spec)return fail('Change '+(index+1)+' — '+(edit?.ask||'Specify a length, average type or colour.'));
          spec=edit.spec;
          edits.push(edit.said);
        }
      }
      if(build(spec).code===d.built.code)return say(true,'Those edits leave the same indicator. The preview history is unchanged.');
      return preview(env,{spec,past:[...d.past,snapshot(d)],replaces:d.replaces},
        edits.join('\n')+'\nOne preview. Say “undo” to reverse this edit. Nothing applied.');
    };
  }
  function versionRequest(q,raw,d,env,resuming=null){
    const cmd=q.replace(/^please /,'').replace(/\bone\b/g,'1');
    const list=/^(?:list|show|read)(?: me)? (?:the |my )?(?:indicator |study |preview )?(?:versions|version history)$/.test(cmd);
    const compare=/^compare (?:the )?(?:last two )?(?:indicator |study |preview )?versions?(?: (\d{1,2}) (?:and|with|to|vs) (?:version )?(\d{1,2}))?$/.exec(cmd);
    const diff=/^what (?:changed|did (?:i|you) change)(?: in (?:this|the) (?:indicator|study|preview))?$/.test(cmd);
    const pick=/^(show|read|restore|use|go back to) (?:the )?(?:indicator |study |preview )?version (\d{1,2})$/.exec(cmd);
    const back=/^(?:previous version|undo (?:the )?(?:last )?(?:preview edit|edit)|go back 1 version)$/.test(cmd);
    const forward=/^(?:redo(?: (?:it|that|the last change|the last edit|the indicator edit))?|next version)$/.test(cmd);
    if(!list&&!compare&&!diff&&!pick&&!back&&!forward)return null;
    const all=[...d.past,snapshot(d),...d.future],at=d.past.length;
    const line=i=>'Version '+(i+1)+(at===i?' (current)':'')+' — '+versionLabel(all[i]);
    const invalid=()=>say(false,'Choose a version from 1 to '+all.length+'. The preview is unchanged.');
    if(list)return ()=>say(true,all.map((_,i)=>line(i)).join('\n'));
    if(compare||diff)return ()=>{
      const left=compare?.[1]?Number(compare[1])-1:at-1,right=compare?.[2]?Number(compare[2])-1:at;
      if(!compare?.[1]&&!at)return say(false,'There is no previous indicator preview to compare.');
      if(!all[left]||!all[right]||left===right)return invalid();
      const rows=[line(left),line(right)];
      const a=all[left].spec,b=all[right].spec;
      for(let i=0;i<Math.max(a.plots.length,b.plots.length);i++){
        const describe=s=>s.plots[i]?text(s.plots[i])+' ('+(s.plots[i].plotColor||s.color||'default')+')':'absent';
        if(describe(a)!==describe(b))rows.push('Plot '+(i+1)+' — '+describe(a)+' → '+describe(b));
      }
      if(build(a).code===build(b).code)rows.push('These versions generate the same script.');
      const s=state(env);
      if(!resuming&&s.draft===d)s.heldRevision=d.chart===alternativeChart(env)?
        {draft:d,at:env.now(),selected:left+1,end:right+1}:null;
      if(s.heldRevision?.draft===d)rows.push(a.plots.length&&b.plots.length?
        'Try “trace plot 1”, “which inputs changed?” or “which version needs more history?”':
        'Try “which inputs changed?” or “which version needs more history?”');
      return say(true,rows.join('\n')+'\nThe pending version has not changed.');
    };
    return ()=>{
      const i=pick?Number(pick[2])-1:at+(forward?1:-1);
      if(!all[i])return pick?invalid():say(false,forward?'There is no later indicator preview.':'This is the first indicator preview.');
      if(pick&&['show','read'].includes(pick[1]))return say(true,[line(i),...maths(all[i].spec),...(all[i].assumed||[]),'The pending version has not changed.'].join('\n'));
      if(/\?\s*$/.test(raw))return say(false,'To change the preview, ask directly without a question mark.');
      if(i===at)return say(true,'That indicator preview is already selected.');
      const result=preview(env,{...all[i],past:all.slice(0,i),future:all.slice(i+1),replaces:d.replaces},
        'Restored indicator preview '+(i+1)+'. Nothing applied.');
      const restored=state(env).draft,choice=ruleVersions.get(all[i].spec);
      if(choice&&restored!==d&&restored?.spec===all[i].spec){
        selectedRules.set(restored,choice);
        if(choice.held)heldRuleCorrections.add(restored);
      }
      return result;
    };
  }
  async function approve(env){
    const s=state(env),d=s.draft;
    if(heldRuleCorrections.has(d))return say(false,'Resolve the requested correction or say “keep current scenario” before approving.');
    if(pendingRuleChoice.has(d))return say(false,'A rule change is unresolved. Say “keep the original indicator” or compare the rules again. Nothing applied.');
    if(unresolvedPair.has(d))return say(false,'The period change is unresolved. Give new periods or say “keep current periods”. Nothing applied.');
    if(!d||d.chart!==alternativeChart(env))return say(false,'The chart changed. Return to the original chart or prepare a fresh indicator preview. Nothing applied.');
    const selected=selectedRules.get(d);
    if(selected&&!currentRuleEvidence(env,selected.record))
      return say(false,'The selected rule comparison expired or chart data changed. Say “refresh selected rules” to review the formula again. Nothing applied.');
    if(!env.deskCan?.('script'))return say(false,'Indicators can only be applied on X Charts, with its own-indicator tool ready. Nothing was applied; the preview is kept.');
    const old=d.replaces&&s.done.at(-1)===d.replaces?d.replaces:null;
    if(old)await env.desk({do:'unscript',id:old.script,code:old.built.code});
    let script;
    try{script=await env.desk({do:'script',name:d.built.name,code:d.built.code});}
    catch(e){
      let back='';if(old){try{old.script=await env.desk({do:'script',name:old.built.name,code:old.built.code});back=' The earlier version is back.';}catch{s.done.pop();back=' The earlier version is no longer on the chart.';}}
      return say(false,'It could not be applied: '+String(e?.plain||e?.message||'unknown error')+'.'+back+' The preview is kept.');
    }
    s.done.push({spec:d.spec,built:d.built,script,old});if(s.done.length>10)s.done.shift();s.draft=null;s.heldRevision=null;s.near=true;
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
  // Describe full windows, not the first non-null interpreter result. Sparse
  // extrema may appear before their named window fills.
  function requirements(spec){
    const fields=new Set(),notes=new Set();
    const source=s=>{
      if(typeof s==='object')return visit(s);
      const names=({hl2:'high low',hlc3:'high low close',ohlc4:'open high low close'})[s]||s;
      for(const name of names.split(' '))fields.add(name);
      return 1;
    };
    function visit(x){
      if(!x||x.k==='num')return 0;
      switch(x.k){
        case 'prev':return 1+visit(x.x);
        case 'op':
          if(x.op==='div')notes.add('A zero denominator makes the ratio undefined.');
          return Math.max(visit(x.a),visit(x.b));
        case 'src':return source(x.src);
        case 'body':return source('open close');
        case 'range':return source('hl2');
        case 'highest':case 'lowest':return source(x.src)+x.n-1;
        case 'bb':source('close');return x.n;
        case 'vwap':
          source('hlc3');source('volume');
          notes.add('VWAP resets each session day. Missing early bars can change its value.');
          return 1;
        case 'ma':
          if(x.type==='vwma')source('volume');
          if(['ema','rma'].includes(x.type))notes.add('Smoothed values may still depend on earlier candles.');
          return source(x.src)+x.n-1+(x.type==='hma'?Math.floor(Math.sqrt(x.n))-1:0);
        case 'rsi':return source(x.src)+x.n;
        case 'cci':case 'atr':source('hlc3');return x.n;
        case 'stoch':
          source(x.rsi?'close':'hlc3');
          notes.add('A flat range gives no meaningful position within that range.');
          return (x.rsi||0)+x.n+x.smooth-1+(x.line==='d'?x.d-1:0);
      }
      return 1;
    }
    const condition=c=>{
      if(c.t==='run'){source('open close');return c.n;}
      if(c.t==='engulf'){source('open close');return 2;}
      if(c.t==='doji')return source('ohlc4');
      if(['inside','outside'].includes(c.t)){source('hl2');return 2;}
      const pair=sides(c),width=Math.max(visit(pair.a),visit(pair.b));
      return width+(c.t==='cross'?1:['rising','falling'].includes(c.t)?c.n:0);
    };
    const b=spec.bands;
    const widths=spec.cond?spec.cond.list.map(condition):b?
      [visit(b.mid),visit({k:b.kind==='atr'?'atr':'bb',n:b.n})]:spec.plots.map(visit);
    if(fields.has('volume'))notes.add('Check that this feed supplies usable volume.');
    if(spec.cond){
      notes.add('Markers wait for a closed candle. A mark only means the rule matched.');
      if(spec.cond.list.some(c=>c.t==='cross'))notes.add('A crossover needs the previous candle too. Staying on the same side will not mark a fresh cross.');
      if(spec.cond.list.length>1)notes.add(spec.cond.join==='and'?'All conditions must hold on the same candle.':'A single matching condition is enough.');
    }
    else notes.add('Values on an open candle can change before it closes.');
    return {fields:[...fields],bars:Math.max(1,...widths),notes:[...notes]};
  }
  // A counterfactual shares one local sample across both definitions. A live
  // rows request would risk showing future data when the chart is in replay.
  const marked=v=>v===true||Number.isFinite(v);
  const candleTime=b=>new Date(b.time*1000).toISOString().slice(0,19).replace('T',' ')+' UTC';
  function comparisonRows(env){
    const st=env.chartState?.(),chart=st&&env.drawingChart?.(st);
    if(!chart||st.ready===false||chart.market?.()!==st.market||chart.interval?.()!==st.frame)return [];
    const sec=chart.sec?.(),tz=chart.TZ||0,now=Math.floor(env.now()/1000);
    // raw() is capped at the replay cursor. Do not fetch remote rows for a what-if.
    const visible=chart.raw?.()??chart.bars?.();
    if(!Array.isArray(visible)||!Number.isFinite(sec)||sec<=0)return [];
    // Replay fixtures and preloaded charts can have multiple future candles.
    // Bound the sample after excluding them so the warm-up window stays stable.
    const rows=[];
    for(let i=visible.length-1;i>=0&&rows.length<500;i--){
      const b=visible[i],time=Number.isFinite(b?.time)?b.time-tz:NaN;
      if(!Number.isFinite(time)||time+sec<=now)rows.push({...b,time});
    }
    return rows.reverse();
  }
  function historyNeeded(have,need){
    if(need>500)return 'This calculation needs '+need+' candles. The preview reads up to 500. Try a shorter period.';
    const gap=need-have;
    return 'I have '+have+' closed candles and need '+need+'. Load '+gap+' more closed candle'+(gap===1?'':'s')+' and try again.';
  }
  function rowProblem(rows,fields){
    for(let i=0;i<rows.length;i++){
      const b=rows[i];
      if(!Number.isFinite(b?.time)||!Number.isFinite(new Date(b.time*1000).getTime())||(i&&b.time<=rows[i-1].time))
        return 'Candle times are invalid, duplicated or out of order. Refresh the chart.';
      if(![b.open,b.high,b.low,b.close].every(Number.isFinite)||b.low>Math.min(b.open,b.close)||b.high<Math.max(b.open,b.close))
        return 'Candle '+(i+1)+' has missing or inconsistent prices. Refresh the chart.';
    }
    if(rows.length&&fields.has('volume')&&(!rows.every(b=>Number.isFinite(b.volume)&&b.volume>=0)||!rows.some(b=>b.volume>0)))
      return 'This rule needs usable volume. Choose a feed with volume or change the formula.';
    return '';
  }
  const rowKey=rows=>JSON.stringify(rows.map(b=>[b.time,b.open,b.high,b.low,b.close,b.volume]));
  const previewSamples=new WeakMap();
  const pendingRuleChoice=new WeakSet();
  // A selected scenario is a preview. Its correction still uses the original
  // rule numbers and frozen sample, never the shortened list of remaining rules.
  const selectedRules=new WeakMap(),heldRuleCorrections=new WeakSet(),ruleVersions=new WeakMap();
  const omissions=x=>x.omitted??(x.skip>=0?[x.skip]:[]);
  function currentRuleEvidence(env,record){
    const e=record.evidence,age=env.now()-record.at;
    try{return age>=0&&age<120000&&!!e?.key&&e.engine===root.MS_SCRIPT&&e.run===root.MS_SCRIPT?.run&&e.key===rowKey(comparisonRows(env));}
    catch{return false;}
  }
  const keepRule=/^keep (?:the |my )?original(?: rules?| conditions?| indicator| preview)?$/;
  const previewChange=/^(?:(?:please |can you |could you )?(?:what (?:has )?changed|what's changed|show (?:me )?(?:the )?changes|any new (?:marks|signals|candles)) since (?:the |my |that |this |our )?(?:indicator preview|preview of (?:the |my |that |this )?indicator|last indicator preview)|what changed since i asked about (?:the |my |that |this )?indicator)$/;
  // Preserve the checked sample, not a live reference to the chart. A later
  // close must not alter a follow-up about the results the user just saw.
  function timelineRequest(q){
    q=q.replace(/^(?:please |can you |could you )/,'');
    if(/^(?:why (?:do|did) (?:the |these |both )?(?:scenarios|rule versions|signals) disagree|(?:show|explain|summarize) (?:the )?(?:scenario |signal )?disagreements|how often did (?:both |the )?scenarios (?:agree|disagree)|which rules explain the disagreements)$/.test(q))
      return {kind:'impact',pair:'discord'};
    if(/^(?:what (?:are the limits of|can i infer from) (?:this|the) scenario comparison|which scenario (?:is better|is more reliable|is more profitable|should i use))$/.test(q))
      return {kind:'impact',pair:'limits'};
    const split=/^(?:(?:show|explain|trace|inspect) (?:the )?)?(first|previous|next|last|latest|longest|this|that) (?:(?:scenario )?([ab])[ -]only (?:signal|match|run)|disagreement run|run of disagreements)$/.exec(q);
    if(split)return {kind:'impact',pair:'discordRun',move:split[1],filter:split[2]};
    if(/^(?:what happened (?:after|before) that disagreement|how did that disagreement (?:start|end)|why did that disagreement (?:start|end))$/.test(q))
      return {kind:'impact',pair:'discordRun',move:'that',revisit:true};
    const compareOmissions=/^compare (?:ignoring|dropping|removing|omitting|without) (?:rule|condition) (one|\d{1,3}) (?:and|with|versus|vs|to) (?:(?:ignoring|dropping|removing|omitting|without) )?(?:(?:rule|condition) )?(one|\d{1,3})$/.exec(q);
    if(compareOmissions)return {kind:'impact',pair:'omit',ids:compareOmissions.slice(1).map(x=>spokenSettingNumber(x))};
    if(/^compare (?:my |the )?(?:last 2|both|these|those) (?:rule changes|rule versions|scenarios|what[- ]ifs)$/.test(q))return {kind:'impact',pair:'recent'};
    if(/^(?:review|repeat|show) (?:the )?(?:rule|scenario) comparison$/.test(q))return {kind:'impact',pair:'repeat'};
    if(/^(?:(?:compare|show) (?:the )?(?:scenario|rule version) (?:timing|runs|persistence)|which (?:scenario|version) (?:matched first|matched last|lasted longer|stayed active longer|had the longest run))$/.test(q))
      return {kind:'impact',pair:'timing'};
    const run=/^(?:(?:show|inspect|explain) (?:the )?)?(first|last|latest|longest|previous|next|this|that) (?:signal |match )?run (?:in|for|of) scenario (a|b)$/.exec(q);
    if(run)return {kind:'impact',pair:'timing',move:run[1],side:run[2]==='a'?0:1};
    const runId=/^(?:(?:show|inspect|explain) )?scenario (a|b) run (one|\d{1,4})$/.exec(q);
    if(runId)return {kind:'impact',pair:'timing',id:spokenSettingNumber(runId[2]),side:runId[1]==='a'?0:1};
    const side=/^(preview|select|use|show|explain) (?:the )?(?:(first|second) (?:scenario|rule version)|(?:scenario|rule version) (a|b|one|1|2))$/.exec(q);
    if(side)return {kind:'ruleDraft',side:['a','one','1','first'].includes(side[2]||side[3])?0:1,read:['show','explain'].includes(side[1])};
    const diff=/^(?:(?:inspect|explain|show) (?:the )?)?(first|next|previous|last|latest|this|that) (?:disagreement|different signal|differing candle|scenario difference)$/.exec(q);
    if(diff)return {kind:'impact',pair:'move',move:diff[1]};
    const inspectPair=/^(?:compare|check|explain) (?:the )?(?:2 |both )?scenarios (?:on|for|at) candle (one|\d{1,4})$/.exec(q);
    if(inspectPair)return {kind:'impact',pair:'inspect',id:spokenSettingNumber(inspectPair[1])};
    if(/^(?:preview|use|select) (?:that|this|the) (?:rule change|rule version|rule edit|what[- ]if(?: version)?|signal change|modified indicator|scenario)$/.test(q))return {kind:'ruleDraft'};
    if(/^(?:what would (?:that|the new) (?:formula|rule) (?:be|look like)|show (?:me )?(?:the |that )?(?:proposed|modified|what[- ]if) (?:formula|rules?))$/.test(q))return {kind:'ruleDraft',read:true};
    const omit=/^(?:what if (?:we |i |you )?(?:skip|skipped|ignore|ignored|drop|dropped|remove|removed)|what would change without|how many (?:signals|matches) without) (?:condition|rule) (one|\d{1,3})$/.exec(q);
    if(omit)return {kind:'impact',omit:spokenSettingNumber(omit[1])};
    const join=/^what if (?:we |i )?(?:required?|used?|allow(?:ed)?) (all|any|either|both)(?: of the)? (?:rules?|conditions?)(?: instead)?$/.exec(q);
    if(join)return {kind:'impact',join:join[1]};
    if(/^(?:which (?:rule|condition) (?:matters most|changes the most signals)|show (?:the )?(?:rule|condition) impact)$/.test(q))return {kind:'impact',rank:true};
    const changed=/^(?:(?:show|explain|inspect) (?:me )?(?:the )?)?(first|next|previous|last|latest|this|that|one|\d{1,4}) (?:changed|affected) (?:signal|match|candle)$/.exec(q);
    if(changed)return {kind:'impact',move:changed[1]};
    const inspect=/^would (?:candle (one|\d{1,4})|(?:this|that) candle) (?:still )?(?:match|qualify|trigger)(?: then| in that case)?$/.exec(q);
    if(inspect)return {kind:'impact',inspect:inspect[1]?spokenSettingNumber(inspect[1]):'focus'};
    if(/^(?:how far apart (?:were|are) (?:the )?(?:signals|matches)|(?:show |what was the )?(?:average )?signal spacing|show signal gaps)$/.test(q))
      return {kind:'spacing'};
    const spacing=/^which (?:signals|matches) (?:were|are) (closest|furthest|farthest) (?:apart|together)$/.exec(q);
    if(spacing)return {kind:'spacing',which:spacing[1]};
    const clusters=/^(?:(?:show|list)(?: me)? (?:the )?signal clusters|group (?:the )?signals)(?: (?:with|allowing) (?:up to )?(zero|one|two|three|four|five|six|seven|eight|nine|ten|\d{1,4}) quiet (?:bars?|candles?)(?: between (?:them|signals))?)?$/.exec(q);
    if(clusters)return {kind:'clusters',limit:clusters[1]?spokenSettingNumber(clusters[1]):undefined};
    const compare=/^compare (?:the )?(?:signal )?clusters? (\d{1,4}|one|two|three|four|five|six|seven|eight|nine|ten) (?:and|with|to|versus|vs) (?:(?:signal )?cluster )?(\d{1,4}|one|two|three|four|five|six|seven|eight|nine|ten)$/.exec(q);
    if(compare)return {kind:'clusters',pair:compare.slice(1).map(n=>spokenSettingNumber(n)-1)};
    if(/^compare (?:the )?(?:last|latest) (?:two|2) (?:signal )?clusters$/.test(q))return {kind:'clusters',pair:'recent'};
    if(/^compare (?:the )?first and (?:the )?(?:last|latest) (?:signal )?clusters$/.test(q))return {kind:'clusters',pair:'ends'};
    const adjacent=/^compare (?:this|that|the selected) (?:signal )?cluster (?:with|to) (?:the )?(next|previous|prior)(?: one| cluster)?$/.exec(q);
    if(adjacent)return {kind:'clusters',pair:adjacent[1]};
    const metric=/^which (?:of (?:the|those) two (?:clusters )?|cluster |one )?(was denser|had the higher match rate|moved more|had the bigger move|had the wider range|had more signals)$/.exec(q);
    if(metric)return {kind:'clusters',metric:metric[1]};
    const cluster=/^(?:(?:show|inspect|explain) (?:the )?)?(?:(first|last|latest|next|previous|largest|biggest|\d{1,4}) (?:signal )?cluster|(?:signal )?cluster (\d{1,4}))$/.exec(q);
    if(cluster)return {kind:'clusters',which:cluster[1]||cluster[2]};
    if(/^which (?:signal )?cluster had the most (?:signals|matches)$/.test(q))return {kind:'clusters',which:'largest'};
    const missWindow=/^compare (?:the )?first (one|\d{1,4}) (?:and|with|to|vs) (?:the )?last(?: (one|\d{1,4}))? (?:bars|candles) for (?:missed signals|failure patterns)$/.exec(q);
    if(missWindow)return {kind:'misses',trend:'all',width:spokenSettingNumber(missWindow[1]),end:spokenSettingNumber(missWindow[2]||missWindow[1])};
    if(/^(?:compare (?:the )?(?:early and recent|earlier and later|first and second half of) (?:missed signals|failure patterns)|how (?:did|have) (?:the )?(?:missed signals|failure patterns) (?:change|changed)|compare (?:the )?failure patterns by halves)$/.test(q))
      return {kind:'misses',trend:'all'};
    const trend=/^(?:show|list|which)(?: me)? (?:the )?(new|disappearing|more frequent|less frequent|unchanged) (?:failure patterns|missed signal patterns)$/.exec(q);
    if(trend)return {kind:'misses',trend:trend[1]};
    const shift=/^(?:explain |inspect |show )?(?:the )?(first|last|next|previous|one|\d{1,3}) (?:pattern change|failure shift)$/.exec(q);
    if(shift)return {kind:'misses',trend:'select',which:shift[1]};
    const proof=/^(?:show |explain |inspect )?(?:the )?(first|last|next|previous) (early|recent) (?:occurrence|example|miss)$/.exec(q);
    if(proof)return {kind:'misses',trend:'example',which:proof[1],side:proof[2]};
    if(/^(?:which (?:conditions|rules) (?:failed|were unmet) together(?: (?:the )?most(?: often)?)?|(?:show|list|summari[sz]e) (?:the )?(?:missed signal patterns|failure combinations|joint failures)|what kept blocking (?:the )?signals?)$/.test(q))
      return {kind:'misses',group:'summary'};
    const pair=/^(?:how often did|when did|did) (?:conditions|rules) (one|\d{1,2}) and (one|\d{1,2}) fail together$/.exec(q);
    if(pair)return {kind:'misses',group:'pair',pair:pair.slice(1).map(spokenSettingNumber)};
    const pattern=/^(?:(?:explain|inspect|show(?: me)?) (?:the )?)?(first|second|third|last|next|previous|one|\d{1,3}) (?:failure combination|missed signal pattern)$/.exec(q)
      || /^(?:explain|inspect|show(?: me)?) (?:failure combination|missed signal pattern) (one|\d{1,3})$/.exec(q);
    if(pattern)return {kind:'misses',group:'pattern',which:pattern[1]};
    const occurrence=/^(?:(?:explain|inspect|show(?: me)?) (?:the )?)?(first|second|third|last|latest|next|previous|one|\d{1,3}) (?:occurrence|candle with (?:that|this) (?:combination|pattern)|joint failure)$/.exec(q);
    if(occurrence)return {kind:'misses',group:'occurrence',which:occurrence[1]};
    if(/^(?:how often did (?:that|this) (?:combination|pattern) (?:repeat|occur)|show (?:the )?(?:combination|pattern) (?:dates|times)|when did (?:that|this) (?:combination|pattern) occur)$/.test(q))
      return {kind:'misses',group:'times'};
    const chosen=/^(?:why (?:did you (?:include|exclude|skip)|was)|(?:was|is)) (?:candle|bar) (one|\d{1,3})(?: (?:included|excluded|skipped|left out|in (?:the|that) (?:results|search)))?(?: (?:from|in|by) (?:the |that )?(?:search|results))?$/.exec(q);
    if(chosen)return {kind:'misses',inspect:spokenSettingNumber(chosen[1])};
    if(/^(?:why (?:was (?:that|this) (?:included|excluded|skipped)|did you (?:include|exclude|skip) (?:it|that))|is (?:this|that) in the results)$/.test(q))
      return {kind:'misses',inspect:'current'};
    const correction=/^(?:no , )?(?:i meant|search (?:for|on)|switch (?:the )?search to|try) (?:condition|rule) (one|\d{1,2})(?: instead)?$/.exec(q);
    if(correction)return {kind:'misses',correct:'rule',rule:spokenSettingNumber(correction[1])};
    if(/^(?:show|find|search for) (?:all |any )?(?:failures|misses) (?:for|of) (?:that|this|the same) (?:condition|rule)$/.test(q))
      return {kind:'misses',correct:'broad'};
    if(/^(?:only (?:show )?|show only )(?:the )?(?:sole blockers|near misses)(?: for (?:this|that|the same) (?:condition|rule))?$/.test(q))
      return {kind:'misses',correct:'narrow'};
    if(/^(?:which (?:indicator )?(?:condition|rule) failed (?:the )?most(?: often)?|(?:show|summari[sz]e) (?:the )?(?:condition failures|missed conditions|near misses)|how many (?:signal )?near misses(?: were there)?)$/.test(q))return {kind:'misses'};
    const count=/^how (?:often|many times) did (?:condition|rule) (one|\d{1,2}) fail$/.exec(q);
    if(count)return {kind:'misses',rule:spokenSettingNumber(count[1])};
    const near=/^(?:(?:explain|show(?: me)?|find|when was) (?:the )?)?(first|second|third|next|previous|last|latest|\d{1,3}) (?:signal )?near miss(?: (?:for|on) (?:condition|rule) (one|\d{1,2}))?$/.exec(q);
    if(near)return {kind:'misses',which:near[1],near:true,rule:near[2]?spokenSettingNumber(near[2]):undefined};
    const miss=/^(?:(?:explain|show(?: me)?|find|when was) (?:the )?)?(first|second|third|next|previous|last|latest|\d{1,3}) (?:(?:candle|bar) (?:where|when) (?:condition|rule) (one|\d{1,2}) failed|failure (?:of|for) (?:condition|rule) (one|\d{1,2}))$/.exec(q);
    if(miss)return {kind:'misses',which:miss[1],rule:spokenSettingNumber(miss[2]||miss[3])};
    const again=/^(next|previous) (?:such (?:candle|bar)|failure|one like that)$/.exec(q);
    if(again)return {kind:'misses',which:again[1],repeat:true};
    const why=/^(?:explain|what triggered|why did(?:n't)?|why did not) (?:the )?(first|second|third|latest|last|most recent|that|this|previous|next|\d{1,3}) (?:new )?(signal|mark|match|candle|bar)(?: (?:match|trigger|fire|fail|not match))?$/.exec(q);
    if(why)return {kind:'why',which:why[1],unit:why[2]};
    const number=/^(?:explain|what about|why did(?:n't)?) (?:new )?(signal|mark|match|candle|bar) (?:number )?(one|\d{1,3})(?: (?:match|trigger|fire|fail|not match))?$/.exec(q);
    if(number)return {kind:'why',which:number[2],unit:number[1]};
    const step=/^(previous|next) (signal|match|candle|bar)$/.exec(q);
    if(step)return {kind:'why',which:step[1],unit:step[2]};
    if(/^(?:which (?:rules|conditions) (?:passed|failed|matched|triggered)|why did(?:n't)? (?:that|it|this) (?:match|trigger|fire)|what triggered (?:it|that))$/.test(q))return {kind:'why'};
    if(/^(?:what|which (?:rules|conditions)) changed (?:from|since|compared to) the previous (?:candle|bar)$/.test(q))return {kind:'why',delta:true};
    if(/^(?:when was (?:that|this) (?:checked|comparison)|how old is (?:that|this|the) (?:comparison|check)|which candles did you (?:check|compare))$/.test(q))return {kind:'time'};
    const signal=/^(?:when was|show(?: me)?|what was|when did i get) (?:the )?(first|second|third|last|latest|most recent|\d{1,3}) (?:new )?(?:signal|mark|match)$/.exec(q);
    if(signal)return {kind:'signal',which:signal[1]};
    if(/^(?:how many (?:new )?(?:signals|matches) (?:in a row|were consecutive)|(?:show|list|what were) (?:the )?(?:new )?(?:signal|match) (?:runs|streaks)|(?:what was|show) (?:the )?longest (?:signal |match )?(?:run|streak))$/.test(q))return {kind:'runs'};
    if(/^(?:is it still matching|how long (?:is|was) the current (?:signal |match )?(?:run|streak)|how many (?:candles|bars) since (?:the )?last (?:match|signal))$/.test(q))return {kind:'recent'};
    const plot=/^(?:what about|show(?: me)?|how did|what changed (?:in|for)|how much did) (?:the )?(?:plot|line) (one|\d{1,2})(?: change| move)?$/.exec(q);
    if(plot)return {kind:'plot',n:spokenSettingNumber(plot[1])};
    if(/^(?:which (?:line|plot) (?:changed|moved) (?:the )?most|show (?:the )?largest plot change)$/.test(q))return {kind:'largest'};
    return null;
  }
  // Reconstruct condition membership lazily from the same closed sample.
  // Keep only the bits once they reproduce every saved result.
  function timelineRules(record){
    const e=record.evidence,spec=record.draft.spec,engine=root.MS_SCRIPT;
    if(!engine?.run||engine!==e.engine||engine.run!==e.run)throw Error();
    if(e.rules)return e.rules;
    const marks=new Set(record.marks),all=spec.cond.join==='and';
    const rules=spec.cond.list.map(rule=>{
      const label=condText(rule);
      if(spec.cond.list.length===1)return {label,hits:Uint8Array.from(record.candles,(_,i)=>marks.has(i))};
      const code=build({...spec,cond:{...spec.cond,list:[rule]}}).code;
      const result=engine.run('pine',code,e.rows),v=result.plots?.[0]?.v;
      if(result.error||v?.length!==e.rows.length)throw Error();
      return {label,hits:Uint8Array.from(v.slice(e.start),marked)};
    });
    if(!rules.length||record.candles.some((_,i)=>(all?rules.every(r=>r.hits[i]):rules.some(r=>r.hits[i]))!==marks.has(i)))throw Error();
    e.key=rowKey(e.rows);
    e.rows=null;
    return e.rules=rules;
  }
  // Exact failure sets partition missed signals. A pair search additionally
  // includes misses with other unmet rules, but never a successful OR signal.
  function timelineGroups(record,request,rules,response){
    if(rules.length<2)return response('This signal has only one condition. Ask “show missed conditions”.',false);
    const missed=record.candles.length-record.marks.length;
    const groups=record.groups??=(()=>{
      const found=new Map(),matches=new Set(record.marks);
      for(let i=0;i<record.candles.length;i++){
        if(matches.has(i))continue;
        const absent=rules.flatMap((r,j)=>r.hits[i]?[]:[j+1]);
        if(absent.length<2)continue;
        const key=absent.join(', ');
        if(!found.has(key))found.set(key,{absent,indices:[]});
        found.get(key).indices.push(i);
      }
      return [...found.values()].sort((a,b)=>b.indices.length-a.indices.length||a.indices[0]-b.indices[0]);
    })();
    const {group,which,pair}=request;
    if(pair&&(pair[0]===pair[1]||pair.some(n=>!rules[n-1])))return response('Choose two different conditions from 1 to '+rules.length+'.',false);
    if(!groups.length)return response(missed?'Every missed signal had just one unmet condition. Try “show the first near miss”.':'Every evaluated candle matched. No joint failures.');
    const title=g=>'conditions '+g.absent.join(', ');
    const describe=(g,j)=>'Combination '+(j+1)+' — '+title(g)+' on '+g.indices.length+' of '+missed+' missed signals.';
    if(group==='summary'){
      const total=groups.reduce((sum,g)=>sum+g.indices.length,0);
      const tied=groups.filter(g=>g.indices.length===groups[0].indices.length).length;
      const lines=[total+' of '+missed+' missed signals had multiple unmet conditions. Exact combinations, most frequent first.',
        ...groups.slice(0,5).map(describe)];
      if(tied>1)lines.push(tied+' combinations tie for first place.');
      if(groups.length>5)lines.push(groups.length+' combinations in total. Choose one by number.');
      if(record.draft.spec.cond.join==='or')lines.push('Matching candles are excluded even if some alternatives failed.');
      lines.push(...rules.map((r,j)=>(j+1)+'. '+r.label),'Try “explain failure combination 1” or “compare early and recent failure patterns”.');
      return response(lines.join('\n'));
    }
    const prior=record.groupFocus;
    const position=(length,current)=>({one:0,first:0,second:1,third:2,last:length-1,latest:length-1,next:(current??-1)+1,previous:(current??length)-1})[which]??Number(which)-1;
    let selected=prior;
    if(group==='pair'){
      const matched=groups.filter(g=>pair.every(n=>g.absent.includes(n)));
      const indices=matched.flatMap(g=>g.indices).sort((a,b)=>a-b);
      if(!indices.length)return response('No missed signal had both conditions '+pair.join(' and ')+' unmet. The selection is unchanged.',false);
      const exact=matched.find(g=>g.absent.length===2)?.indices.length||0;
      selected={indices,heading:'Conditions '+pair.join(' and ')+' were both unmet on '+indices.length+' of '+missed+' missed signals. Just this pair on '+exact+', additional failures on '+(indices.length-exact)+'.'};
    }else if(group==='pattern'){
      const j=position(groups.length,prior?.j),g=groups[j];
      if(!g)return response('Choose a failure combination from 1 to '+groups.length+'. The selection is unchanged.',false);
      selected={j,indices:g.indices,heading:describe(g,j)};
    }
    if(!selected)return response('Choose a combination first. Try “explain failure combination 1”.',false);
    const {indices,heading}=selected;
    if(group==='times'){
      const times=indices.slice(0,8).map((i,k)=>(k+1)+'. Candle '+(i+1)+' · '+candleTime(record.candles[i]));
      return response([heading,...times,...(indices.length>8?['Showing the first eight. Say “last occurrence” for the latest.']:[])].join('\n'));
    }
    const k=group==='occurrence'?position(indices.length,prior.k):0;
    if(indices[k]===undefined)return response('Choose an occurrence from 1 to '+indices.length+'. The selection is unchanged.',false);
    record.groupFocus={...selected,k};
    record.lastFilter={group:record.groupFocus};
    record.missSearch=record.lastFilter;
    return {heading:heading+' Occurrence '+(k+1)+' of '+indices.length+'.'+(k+1<indices.length?' Say “next occurrence”.':''),index:indices[k]};
  }
  // Compare disjoint equal counts of evaluated candles. Only exact sets on
  // missed signals count, including single blockers. Keep this cursor apart
  // from the separate pair search, which allows additional unmet rules.
  function timelineFailureShift(record,request,rules,response){
    const {trend,which,side}=request,prior=record.shift,total=record.candles.length;
    const pos=(n,i)=>({first:0,one:0,last:n-1,next:(i??-1)+1,previous:(i??n)-1})[which]??Number(which)-1;
    if(trend==='select'||trend==='example'){
      if(!prior)return response('Ask “compare early and recent failure patterns” first.',false);
      const j=trend==='select'?pos(prior.groups.length,prior.j):prior.j;
      const group=prior.groups[j];
      if(!group)return response('Choose a pattern change from 1 to '+prior.groups.length+'. I kept the selection.',false);
      if(trend==='select'){
        record.shift={...prior,j,early:undefined,recent:undefined};
        return response([group.title,...group.ids.map(id=>id+'. '+rules[id-1].label),
          ...['early','recent'].map(k=>group[k].length?'Try “first '+k+' example”.':'No '+k+' examples.')].join('\n'));
      }
      const indices=group[side],p=pos(indices.length,prior[side]);
      if(indices[p]===undefined)return response('No such '+side+' example for this pattern. I kept your place.',false);
      prior[side]=p;
      return {heading:group.title+' '+side+' example '+(p+1)+' of '+indices.length+'.',index:indices[p]};
    }
    if(total<2)return response('I need at least two evaluated closed candles to compare misses.',false);
    const width=trend==='all'?request.width??Math.floor(total/2):prior?.width;
    if(width===undefined)return response('Ask “compare early and recent failure patterns” first.',false);
    if(!Number.isInteger(width)||width<1||width*2>total||request.end!==undefined&&request.end!==width)
      return response('Choose equal non-overlapping windows of 1 to '+Math.floor(total/2)+' candles each.',false);
    const matches=new Set(record.marks),patterns=new Map(),misses={early:0,recent:0};
    for(let i=0;i<total;i++){
      if(matches.has(i)||i>=width&&i<total-width)continue;
      const k=i<width?'early':'recent';
      const ids=rules.flatMap((r,j)=>r.hits[i]?[]:[j+1]),key=ids.join(', ');
      if(!patterns.has(key))patterns.set(key,{ids,early:[],recent:[]});
      patterns.get(key)[k].push(i);
      misses[k]++;
    }
    const delta=g=>g.recent.length-g.early.length;
    const groups=[...patterns.values()].filter(g=>trend==='all'||(trend==='new'?!g.early.length:trend==='disappearing'?!g.recent.length:
      trend==='more frequent'?delta(g)>0:trend==='less frequent'?delta(g)<0:delta(g)===0))
      .sort((a,b)=>Math.abs(delta(b))-Math.abs(delta(a))||b.recent.length-a.recent.length);
    const lines=['First '+width+' vs last '+width+' evaluated candles. Missed signals — '+misses.early+' of '+width+' → '+misses.recent+' of '+width+'.'];
    if(total>2*width)lines.push('Excluded '+(total-2*width)+' middle candle'+(total-2*width===1?'':'s')+'.');
    if(record.gaps)lines.push('Equal candle counts may cover different amounts of time.');
    if(!groups.length){
      if(trend==='all')record.shift=null;
      return response([...lines,trend==='all'?'No misses in either window.':'No '+trend+' patterns. I kept the earlier selection.'].join('\n'));
    }
    groups.forEach((g,j)=>{
      g.title='Pattern change '+(j+1)+' — only '+(g.ids.length===1?'condition ':'conditions ')+g.ids.join(', ')+' unmet. '+g.early.length+' → '+g.recent.length+'.';
    });
    record.shift={width,groups,j:0};
    lines.push('Exact failures on missed candles, ranked by absolute change.',...groups.slice(0,5).map(g=>g.title));
    if(groups.length>5)lines.push(groups.length+' patterns. Choose a pattern change by number.');
    lines.push('Try “first pattern change” or “show new failure patterns”.');
    return response(lines.join('\n'));
  }
  // A near miss means exactly one unmet prerequisite among several required
  // conditions. An OR alternative can be absent on a matching candle.
  function timelineMisses(record,request,rules,response){
    if(request.trend)return timelineFailureShift(record,request,rules,response);
    if(request.group)return timelineGroups(record,request,rules,response);
    if(request.repeat&&record.missSearch?.group)return timelineGroups(record,{...request,group:'occurrence'},rules,response);
    if(request.repeat&&!record.missSearch)return response('Choose a search first. Try “show the first failure of rule 1”.',false);
    // An empty search is still explainable. Keep the last successful
    // navigation cursor separately so "next such candle" remains stable.
    const previous=record.lastFilter;
    if(request.inspect!==undefined||request.correct){
      if(!previous)return response('Search first. Try “show the first failure of rule 1”.',false);
      if(request.inspect!==undefined){
        const i=request.inspect==='current'?record.focus:request.inspect-1;
        if(i===undefined)return response('No candle is selected. Ask “why was candle 1 excluded?”',false);
        if(!record.candles[i])return response('Choose a candle from 1 to '+record.candles.length+'.',false);
        const {near,rule}=previous;
        const absent=rules.flatMap((r,j)=>r.hits[i]?[]:[j+1]);
        if(previous.group){
          const inside=previous.group.indices.includes(i);
          const reason=record.marks.includes(i)?'This candle matched the indicator.':'Unmet conditions — '+absent.join(', ')+'.';
          return {heading:(inside?'Included in':'Excluded from')+' this combination search. '+reason,index:i};
        }
        const name=near?'near misses'+(rule?' for condition '+rule:''):'failures of condition '+rule;
        const included=(!rule||absent.includes(rule))&&(!near||absent.length===1);
        const why=!absent.length?'All conditions passed.':rule&&!absent.includes(rule)?'Condition '+rule+' passed.':
          near&&absent.length>1?'More than one condition was unmet.':'Unmet conditions — '+absent.join(', ')+'.';
        const tip=near&&rule&&absent.includes(rule)&&!included?' Try “show all failures of that rule”.':'';
        return {heading:(included?'Included in':'Excluded from')+' the search for '+name+'. '+why+tip,index:i};
      }
      const rule=request.correct==='rule'?request.rule:previous.rule;
      if(rule===undefined)return response('Name the condition first, for example “I meant rule 1”.',false);
      request={which:'first',rule,near:request.correct==='rule'?previous.near:request.correct==='narrow'};
    }
    const {near,rule}=request.repeat?record.missSearch:request;
    const all=rules.length>1&&record.draft.spec.cond.join==='and';
    if(rule!==undefined&&!rules[rule-1])return response('Choose a condition from 1 to '+rules.length+'.',false);
    const reason=rules.length===1?'There is only one condition.':'Any one condition is enough to match.';
    if(near&&!all)return response(reason+' Near misses require multiple mandatory conditions. Try “show the first failure of rule 1”.',false);
    const failures=rules.map(()=>0),sole=rules.map(()=>0),found=[];
    let close=0;
    for(let i=0;i<record.candles.length;i++){
      let missing=0,last=-1;
      for(let j=0;j<rules.length;j++)if(!rules[j].hits[i]){failures[j]++;missing++;last=j;}
      const one=all&&missing===1;
      if(one){sole[last]++;close++;}
      if(request.which&&(near?one&&(rule===undefined||last===rule-1):!rules[rule-1].hits[i]))found.push(i);
    }
    if(!request.which){
      const total=record.candles.length,top=Math.max(...failures);
      const lines=[total+' evaluated candles. '+(all?close+' near misses with exactly one condition unmet.':
        reason+(rules.length>1?' An unmet alternative can still accompany a signal.':''))];
      if(rule===undefined&&top)lines.push('Most often unmet — '+rules.flatMap((r,j)=>failures[j]===top?[r.label]:[]).join(' and ')+'.');
      rules.forEach((r,j)=>{
        if(rule===undefined||rule===j+1)lines.push((j+1)+'. '+r.label+' — unmet on '+failures[j]+' of '+total+(all?', sole blocker on '+sole[j]:'')+'.');
      });
      if(close&&rule===undefined)lines.push('Try “show the first near miss”.');
      else if(top&&(!rule||failures[rule-1]))lines.push('Try “show the first failure of rule '+(rule||failures.indexOf(top)+1)+'”.');
      if(rule===undefined&&rules.length>1&&total-record.marks.length>close)lines.push('Ask “which conditions failed together?”');
      if(rule===undefined&&rules.length>1)lines.push('Try “show rule impact” to see what changes without each condition.');
      return response(lines.join('\n'));
    }
    const pos=request.which,focus=record.focus??record.candles.length-1;
    const number=({first:1,second:2,third:3,last:found.length,latest:found.length})[pos]??Number(pos);
    const i=pos==='next'?found.find(n=>n>focus):pos==='previous'?found.findLast(n=>n<focus):found[number-1];
    const name=near?'near miss'+(rule?' for condition '+rule:''):'failure of condition '+rule;
    record.lastFilter={near,rule};
    if(i===undefined)return response('No '+pos+' '+name+' in this comparison. Total found — '+found.length+'. The selected candle is unchanged.',false);
    record.focus=i;
    record.missSearch={near,rule};
    return {heading:'Selected '+name+' '+(found.indexOf(i)+1)+' of '+found.length+'.'};
  }
  function compareSignalClusters(record,request,groups,describe,lines,response){
    const last=groups.length-1,current=record.clusterIndex??last;
    const pair=request.metric?record.clusterPair:Array.isArray(request.pair)?request.pair:
      request.pair==='ends'?[0,last]:request.pair==='recent'?[last-1,last]:
      [current,current+(request.pair==='next'?1:-1)];
    if(!pair)return response('Choose two first. Try “compare clusters 1 and 2”.',false);
    delete record.clusterPair;
    if(!last)return response('Only one cluster in the saved sample. Try grouping with fewer quiet candles.',false);
    if(pair[0]===pair[1]||pair.some(i=>!groups[i]))return response('Choose two different clusters from 1 to '+groups.length+'.',false);
    const {rows,start}=record.evidence;
    const stats=pair.map(i=>{
      const hits=groups[i],a=hits[0],b=hits.at(-1);
      const span=rows.slice(start+a,start+b+1);
      const prices=span.length===b-a+1&&span.every((c,j)=>c.time===record.candles[a+j].time&&
        [c.open,c.high,c.low,c.close].every(Number.isFinite)&&c.low<=Math.min(c.open,c.close)&&c.high>=Math.max(c.open,c.close));
      const s={i,count:hits.length,size:b-a+1};
      if(prices){
        const low=Math.min(...span.map(c=>c.low)),high=Math.max(...span.map(c=>c.high));
        const open=span[0].open,close=span.at(-1).close;
        if(Number.isFinite(high-low))Object.assign(s,{low,high,open,close,move:close-open,width:high-low});
      }
      return s;
    });
    record.clusterPair=pair;
    const fmt=v=>Number(v.toPrecision(10));
    const [x,y]=stats;
    const label=s=>'Cluster '+(s.i+1);
    const winner=(title,a,b)=>title+' · '+(a===b?'tie':label(a>b?x:y))+'.';
    const m=request.metric;
    if(!m||/signals/.test(m))lines.push(winner('More signals',x.count,y.count));
    if(!m||/denser|rate/.test(m))lines.push(winner('Higher match rate',x.count*y.size,y.count*x.size));
    const price=!m||/move|range/.test(m);
    if(price){
      lines.push('Each span runs from the first matching candle’s open to the last matching candle’s close, including quiet candles. No later candles included.');
      if(x.move===undefined||y.move===undefined)lines.push('Price comparison unavailable for this sample.');
      else{
        if(!m||/move/.test(m))lines.push(winner('Larger absolute move',fmt(Math.abs(x.move)),fmt(Math.abs(y.move))));
        if(!m||/range/.test(m))lines.push(winner('Wider high–low range',fmt(x.width),fmt(y.width)));
      }
    }
    for(const s of stats){
      lines.push(describe(s.i)+' · '+fmt(100*s.count/s.size)+'% matched.');
      if(price&&s.move!==undefined)lines.push('Open '+s.open+' → close '+s.close+' · move '+fmt(s.move)+' · low '+s.low+' to high '+s.high+' · width '+fmt(s.width)+'.');
    }
    return response(lines.join('\n'));
  }
  function signalTiming(record,request,stamp,response){
    const {marks,candles,sec}=record;
    const limit=request.limit??record.clusterLimit??1;
    const groups=[[marks[0]]],intervals=[];
    // Include every intervening candle when checking continuity.
    for(let n=1;n<marks.length;n++){
      const a=marks[n-1],b=marks[n];
      let continuous=true;
      for(let i=a+1;i<=b;i++){
        if(candles[i].time-candles[i-1].time!==sec){continuous=false;break;}
      }
      if(continuous)intervals.push({n,a,b,bars:b-a});
      if(continuous&&b-a-1<=limit)groups.at(-1).push(b);
      else groups.push([b]);
    }
    if(request.kind==='spacing'){
      if(marks.length<2)return response('I need two matches to measure spacing.');
      if(!intervals.length)return response('Every pair crosses a gap. I cannot verify the spacing.');
      const skipped=marks.length-1-intervals.length;
      const widths=intervals.map(x=>x.bars);
      const low=Math.min(...widths),high=Math.max(...widths);
      const mean=Number((widths.reduce((a,b)=>a+b,0)/widths.length).toFixed(2));
      const bars=n=>n+' '+(n===1?'bar':'bars');
      const lines=['Average spacing between consecutive signal opens was '+bars(mean)+' across '+widths.length+' '+(widths.length===1?'interval':'intervals')+'. '+
        (low===high?'Every verified interval was '+bars(low):'Range '+low+' to '+bars(high))+'.'];
      if(skipped)lines.push('Excluded '+skipped+' across missing candles.');
      if(request.which){
        const size=request.which==='closest'?low:high;
        const pairs=intervals.filter(x=>x.bars===size);
        lines.push(size*sec+' seconds apart, with '+(size-1)+' quiet '+(size===2?'bar':'bars')+' between signals.');
        for(const p of pairs.slice(0,5))lines.push('Matches '+p.n+' and '+(p.n+1)+' · '+stamp(p.a)+' to '+stamp(p.b));
        if(pairs.length>5)lines.push('Showing 5 of '+pairs.length+' tied pairs.');
      }
      return response(lines.join('\n'));
    }
    const describe=i=>{
      const g=groups[i],a=g[0],b=g.at(-1);
      return 'Cluster '+(i+1)+' of '+groups.length+' · '+(a===b?'Single match':g.length+' of '+(b-a+1)+' candles matched')+' · '+stamp(a)+(b===a?'':' to '+stamp(b));
    };
    const lines=['Grouping allows up to '+limit+' quiet '+(limit===1?'candle':'candles')+' between matches. Missing candles split groups.'];
    if(request.pair||request.metric)return compareSignalClusters(record,request,groups,describe,lines,response);
    const which=request.which;
    if(!which){
      delete record.clusterPair;
      record.clusterLimit=limit;
      record.clusterIndex=groups.length-1;
      const start=Math.max(0,groups.length-5);
      if(start)lines.push('Showing the latest five clusters.');
      for(let i=start;i<groups.length;i++)lines.push(describe(i));
      if(groups.length>1)lines.push('Try “compare the last two clusters”.');
    }else{
      const current=record.clusterIndex??groups.length-1;
      let i=({first:0,last:groups.length-1,latest:groups.length-1,next:current+1,previous:current-1})[which]??Number(which)-1;
      if(which==='largest'||which==='biggest'){
        const max=Math.max(...groups.map(g=>g.length));
        i=groups.findIndex(g=>g.length===max);
        const ties=groups.filter(g=>g.length===max).length;
        if(ties>1)lines.push(ties+' clusters tied for most signals. Showing the first.');
      }
      if(!groups[i])return response('Choose a cluster from 1 to '+groups.length+'.',false);
      delete record.clusterPair;
      record.clusterIndex=i;
      lines.push(describe(i));
      const g=groups[i];
      lines.push('Matching candle numbers in this sample · '+g.slice(0,10).map(j=>j+1).join(', ')+(g.length>10?' …':''));
    }
    return response(lines.join('\n'));
  }
  // A hypothetical stays read-only until the user explicitly selects it.
  // Recompile against the same closed history before creating a new revision.
  function selectRuleDraft(env,record,read,side,correction){
    const d=record.draft,x=correction?.choice??(side==null?record.impact:record.impactPair?.options[side]),e=record.evidence;
    const fail=why=>say(false,why+' The original preview is unchanged.');
    if(side!=null&&!x)return fail('Compare two rule changes first.');
    if(!correction&&side==null&&record.impactPair)return fail('Which version? Say “preview scenario A” or “preview scenario B”.');
    if(!x||!d.spec.cond)return fail('Ask a rule what-if first, such as “what if we ignored rule one?”');
    if(unresolvedPair.has(d))return fail('Resolve the pending period change first.');
    const list=d.spec.cond.list.filter((_,i)=>!omissions(x).includes(i));
    const cond={...d.spec.cond,list,join:x.every?'and':'or'};
    if(!list.length||!correction&&x.skip<0&&cond.join===d.spec.cond.join)return fail('That already matches the current formula.');
    const spec={...d.spec,cond};
    const current=correction?.draft||d;
    const before=requirements(current.spec).bars,after=requirements(spec).bars;
    const note=(correction?.delta||'')+x.name+'. '+summary(spec)+'. Calculation window '+before+' → '+after+' closed candles.';
    if(read)return say(true,note+' This is hypothetical. Say “'+(correction?.command||(side==null?correction?'drop rule '+(x.skip+1)+' instead':'preview that rule change':'preview scenario '+(side?'B':'A')))+'” to select it. Nothing applied.');
    const stale='The chart history or calculator changed. Ask for a fresh comparison.';
    try{
      const rows=comparisonRows(env);
      if(!e?.key||e.key!==rowKey(rows)||e.engine!==root.MS_SCRIPT||e.run!==root.MS_SCRIPT?.run)return fail(stale);
      const result=e.engine.run('pine',build(spec).code,rows),values=result.plots?.[0]?.v;
      if(result.error||values?.length!==rows.length||e.start+x.matches.length!==rows.length||
         x.matches.some((hit,i)=>!!hit!==!!marked(values[e.start+i])))return fail('The revised formula did not reproduce the saved matches.');
    }catch{return fail(stale);}
    const result=preview(env,{spec,past:[...current.past,snapshot(current)],replaces:current.replaces},
      note+' Verified the same '+x.matches.length+' evaluated candles. Edit this preview, say “undo” to restore the '+(correction?'previous preview':'original')+' or approve separately.'+
      (record.impactPair&&side!=null?' To switch, say “use the other scenario”.':'')+' Say “review selected rules” before approval.');
    const revised=state(env).draft;
    if(revised&&revised!==current){
      const selected={record,choice:x,side};
      selectedRules.set(revised,selected);
      ruleVersions.set(revised.spec,selected);
    }
    return result;
  }
  function ruleCorrection(q){
    const body=q.replace(/^(?:no|sorry|actually)(?: ,)? /,'').replace(/^i meant /,'');
    if(/^refresh (?:the |my )?selected rules$/.test(body))return {refresh:true};
    if(/^(?:review (?:the |my )?selected rules|which (?:original )?rules (?:are left|are active|were removed)|compare (?:my |the )?(?:selected rules|rule choice) (?:to|with) (?:the )?original|check (?:the |my )?scenario before approval)$/.test(body))
      return {audit:true,read:true};
    const edit=body.replace(/^(?:what if (?:we |i )?|(?:can|could|would) (?:you|we|i) )/,'');
    const change=/^(also (?:drop|omit|remove)|restore|bring back|include) (?:the )?(?:original )?(?:rule|condition) (one|\d{1,3})$/.exec(edit);
    if(change)return {patch:change[1].startsWith('also')?'omit':'restore',id:spokenSettingNumber(change[2]),read:body!==edit,command:edit};
    if(/^(?:restore|bring back) (?:all )?(?:the )?original rules$/.test(edit))return {patch:'original',read:body!==edit,command:edit};
    const join=/^(require all|allow any)(?: of)? (?:the )?(?:remaining|selected|active) (?:rules|conditions)$/.exec(edit);
    if(join)return {patch:'join',every:join[1]==='require all',read:body!==edit,command:edit};
    if(/^(?:what did i choose|which (?:rule change|scenario) (?:did i (?:choose|select)|is selected)|review (?:my |the )?rule choice)$/.test(body))return {review:true};
    if(/^keep (?:the |my )?current (?:choice|scenario|rule change)$/.test(body))return {keep:true};
    const side=/^(?:(show|explain|switch to|select|preview|use|try) )?(?:the )?(?:(other|first|second) (?:scenario|rule version)|scenario (a|b|one|1|2|other))(?: instead)?$/.exec(body);
    if(side)return {target:side[2]||side[3],read:['show','explain'].includes(side[1])};
    const omit=/^(?:(drop|skip|ignore|omit) )?(?:the )?(?:original )?(?:rule|condition) (one|\d{1,3})( instead)?$/.exec(body);
    if(omit&&(omit[1]||omit[3]||body!==q))return {id:spokenSettingNumber(omit[2])};
    if(/^(?:(?:switch to|use|try|select|preview|drop|ignore) )?(?:the )?(?:scenario|rule|condition) .+ (?:or|and) .+$/.test(body)||
       /^(?:switch to|use|try|select|preview) (?:the )?scenario [a-z0-9]+$/.test(body))return {unclear:true};
    return null;
  }
  function reviseRuleChoice(env,d,selected,request,question){
    const {record,choice,side}=selected;
    const read=question||request.read;
    const hold=message=>{
      if(!read&&!request.review){heldRuleCorrections.add(d);selected.held=true;}
      return say(false,message+' Nothing applied.');
    };
    if(request.keep){
      if(!question){heldRuleCorrections.delete(d);selected.held=false;}
      return say(true,(question?'Current choice • ':'Kept ')+choice.name+'. Approval is separate.');
    }
    if(request.refresh){
      if(question)return say(true,'A refresh keeps the formula and starts a new preview without the saved comparison. Nothing changed.');
      if(heldRuleCorrections.has(d)||pendingRuleChoice.has(d)||unresolvedPair.has(d))
        return say(false,'Resolve the pending correction before refreshing the formula.');
      return preview(env,{spec:{...d.spec},past:[...d.past,snapshot(d)],replaces:d.replaces,assumed:d.assumed},
        'Fresh formula preview. The earlier comparison no longer describes this sample. Review the new reading before approval. Nothing applied.');
    }
    const now=env.now();
    if(now<record.at||now-record.at>=120000||d.chart!==alternativeChart(env))
      return hold('That rule comparison expired or the chart changed. Ask for a fresh comparison.');
    const count=x=>x.matches.reduce((n,v)=>n+v,0);
    const label=(x,i)=>i==null?x.name:'Scenario '+(i?'B':'A')+' • '+x.name;
    if(request.review)return say(true,label(choice,side)+'. '+count(choice)+' of '+choice.matches.length+' saved candles matched. '+summary(d.spec)+'. Still a preview.');
    if((request.audit||request.patch)&&!currentRuleEvidence(env,record))return hold('The chart history or calculator changed. Ask for a fresh comparison.');
    if(request.audit){
      const excluded=omissions(choice),before=requirements(record.draft.spec),after=requirements(d.spec);
      const original=new Set(record.marks);
      let retained=0;
      for(const i of original)retained+=Number(choice.matches[i]);
      let n=0;
      return say(true,[label(choice,side)+' · '+(choice.every?'all retained rules required':'any retained rule sufficient')+'.',
        ...record.draft.spec.cond.list.map((rule,i)=>'Original rule '+(i+1)+' → '+(excluded.includes(i)?'omitted':'active rule '+(++n))+' · '+condText(rule)),
        'Saved matches · '+retained+' retained, '+(count(choice)-retained)+' added, '+(original.size-retained)+' lost.',
        'Calculation window '+before.bars+' → '+after.bars+' closed candles. Inputs · '+after.fields.join(', ')+'.',
        'Edits use original rule numbers. '+(heldRuleCorrections.has(d)?'A correction is unresolved.':'Approval is separate.')+' Nothing applied.'].join('\n'));
    }
    if(request.unclear)return hold('Choose just one scenario or original rule number.');
    const options=record.impactPair?.options;
    let next,target;
    if(request.target){
      if(!options||request.target==='other'&&side==null)return hold('Name a scenario from a two-version comparison or give the original rule number to omit.');
      target=request.target==='other'?1-side:['first','one','1','a'].includes(request.target)?0:1;
      next=options[target];
    }else{
      let rules;
      try{rules=timelineRules(record);}catch{return hold('I could not verify the original rules.');}
      if(!['original','join'].includes(request.patch)&&!(request.id>=1&&request.id<=rules.length))return hold('Choose an original rule from 1 to '+rules.length+'.');
      const originalAll=record.draft.spec.cond.join==='and';
      if(request.patch){
        const omit=new Set(omissions(choice));
        let every=choice.every;
        if(request.patch==='original'){omit.clear();every=originalAll;}
        else if(request.patch==='join'){
          if(rules.length-omit.size<2)return hold('Restore another rule before changing how rules combine.');
          every=request.every;
        }else if(request.patch==='omit')omit.add(request.id-1);
        else omit.delete(request.id-1);
        if(omit.size>=rules.length)return hold('At least one rule must remain. Restore another rule first.');
        const ids=[...omit].sort((a,b)=>a-b);
        next=simulateRule(record,rules,ids[0]??-1,every,ids);
      }else next=simulateRule(record,rules,request.id-1,originalAll);
      const i=options?.findIndex(x=>omissions(x).join()===omissions(next).join()&&x.every===next.every);
      if(i>=0)target=i;
    }
    if(omissions(next).join()===omissions(choice).join()&&next.every===choice.every)return say(true,'Already selected • '+choice.name+'. Nothing changed.'+
      (heldRuleCorrections.has(d)?' Say “keep current scenario” before approving.':''));
    const added=[],lost=[];
    next.matches.forEach((v,i)=>{if(v!==choice.matches[i])(v?added:lost).push(i+1);});
    const list=(title,ids)=>title+' '+ids.length+(ids.length?' on candles '+ids.slice(0,8).join(', ')+(ids.length>8?' (first eight)':''):'')+'. ';
    const delta=label(choice,side)+' → '+label(next,target)+'. Saved matches '+count(choice)+' → '+count(next)+'. '+list('Added',added)+list('Lost',lost);
    if(!read)heldRuleCorrections.add(d);
    return selectRuleDraft(env,record,read,target,{draft:d,choice:next,delta,command:request.command});
  }
  // Replay only the Boolean combination of independently verified rule hits.
  // Never regenerate the draft, change the warmup, or enqueue a chart edit.
  function contiguousMatches(candles,sec,marks){
    const runs=[];
    for(const i of marks){
      const r=runs.at(-1);
      if(r&&i===r.last+1&&candles[i].time-candles[r.last].time===sec)r.last=i;
      else runs.push({first:i,last:i});
    }
    return runs;
  }
  function ruleDisagreements(record,pair,rules,request,stamp,response){
    const {candles,sec,marks}=record;
    const {options:[a,b],onlyA,onlyB,both,differences}=pair;
    const total=candles.length,neither=total-both-differences.length,union=total-neither;
    const lines=['A · '+a.name+'. B · '+b.name+'.'];
    const note='Saved candles only. Match counts measure rule overlap. Accuracy and profit were not tested. No indicator changed.';
    const direction=i=>a.matches[i]?b.matches[i]?'both':'A only':b.matches[i]?'B only':'neither';
    const reasons=(scenario,i)=>{
      const match=!!scenario.matches[i];
      const ids=rules.flatMap((r,k)=>k!==scenario.skip&&!!r.hits[i]===match?[k+1]:[]);
      return (scenario.every?'all required':'any sufficient')+' · '+(match?'passed':'unmet')+' rules '+ids.join(', ');
    };
    const runsFor=ids=>contiguousMatches(candles,sec,ids);
    const size=r=>r.last-r.first+1;
    const longest=runs=>runs.reduce((best,r,i)=>best<0||size(r)>size(runs[best])?i:best,-1);
    if(request.pair!=='discordRun'){
      lines.push('Agreed on '+(total-differences.length)+' of '+total+' closes · both matched '+both+', neither matched '+neither+'.',
        'Disagreed on '+differences.length+' · A only '+onlyA.length+', B only '+onlyB.length+'.',
        union?'Both matched on '+both+' of '+union+' closes with at least one signal.':'Neither version produced a signal. Agreement here comes entirely from silence.');
      const original=new Set(marks);
      for(const [label,ids,loser] of [['A',onlyA,b],['B',onlyB,a]]){
        if(!ids.length)continue;
        const runs=runsFor(ids),best=runs[longest(runs)];
        const kept=ids.reduce((n,i)=>n+Number(original.has(i)),0);
        lines.push(label+' only · '+runs.length+' runs. Longest '+size(best)+' starting '+stamp(best.first)+'. Original matched '+kept+' of '+ids.length+'.');
        const counts=rules.map((rule,j)=>j===loser.skip?0:ids.reduce((n,i)=>n+Number(!rule.hits[i]),0));
        lines.push('Unmet in '+(label==='A'?'B':'A')+' · '+counts.flatMap((n,j)=>n?['rule '+(j+1)+' ('+rules[j].label+') on '+n+'/'+ids.length]:[]).join(', ')+'.');
      }
      if(differences.length)lines.push('A candle can miss several conditions. Try “trace the longest disagreement run”.');
      else lines.push('Matching results in this window do not establish equivalent formulas.');
      if(request.pair==='limits')lines.push('These scenarios use the same sample. Consecutive matches may belong to one run. No independent sample, exits or costs were evaluated.');
      return response([...lines,note].join('\n'));
    }
    const filter=request.revisit?pair.lastDiscord:request.filter||'all';
    if(!filter)return response('Choose a disagreement run first. Try “first disagreement run”.',false);
    const ids=filter==='a'?onlyA:filter==='b'?onlyB:differences;
    const runs=runsFor(ids),pos=pair.discordPositions?.[filter];
    const index=({first:0,latest:runs.length-1,last:runs.length-1,longest:longest(runs),
      previous:(pos??runs.length)-1,next:(pos??-1)+1,this:pos,that:pos})[request.move];
    const run=runs[index],label=filter==='all'?'Disagreement':filter.toUpperCase()+' only';
    if(!run)return response(label+' runs in this sample · '+runs.length+'. I kept your position.',false);
    pair.discordPositions??={};
    pair.discordPositions[filter]=index;
    pair.lastDiscord=filter;
    const {first,last}=run;
    pair.pos=differences.indexOf(first);
    record.focus=first;
    lines.push(label+' run '+(index+1)+' of '+runs.length+' · candles '+(first+1)+' to '+(last+1)+' · '+stamp(first)+' to '+stamp(last)+'.');
    if(request.move==='longest'&&runs.filter(r=>size(r)===size(run)).length>1)lines.push('Several runs tied. Showing the earliest.');
    const edge=(from,to,title)=>{
      if(from<0||to>=total)return title+' · sample boundary. No adjacent close to compare.';
      if(candles[to].time-candles[from].time!==sec)return title+' · data gap. The transition is unknown.';
      const changes=rules.flatMap((r,j)=>r.hits[from]===r.hits[to]?[]:['rule '+(j+1)+(r.hits[to]?' passed':' stopped passing')]);
      return title+' · '+direction(from)+' → '+direction(to)+' · '+changes.join(', ')+'.';
    };
    let flips=0;
    for(let i=first+1;i<=last;i++)if(a.matches[i]!==a.matches[i-1])flips++;
    lines.push(edge(first-1,first,'Start'),'First close · '+direction(first)+'. A · '+reasons(a,first)+'. B · '+reasons(b,first)+'.',
      'Changes of matching side inside this run · '+flips+'.',edge(last,last+1,'End'),note);
    return response(lines.join('\n'));
  }
  function compareRuleTiming(record,pair,request,stamp,response){
    const {candles,sec}=record;
    const size=r=>r.last-r.first+1;
    const count=n=>n+' candle'+(n===1?'':'s');
    const stats=pair.options.map(({matches},k)=>{
      const marks=[];
      matches.forEach((yes,i)=>{if(yes)marks.push(i);});
      const runs=contiguousMatches(candles,sec,marks);
      const longest=runs.reduce((best,r)=>Math.max(best,size(r)),0);
      return {label:k?'B':'A',runs,marks,longest,leaders:runs.filter(r=>size(r)===longest)};
    });
    const lines=['Same '+count(candles.length)+' in both scenarios. Runs count consecutive matching closes.'];
    const {side,move,id}=request;
    if(side!=null){
      const {label,runs,leaders}=stats[side];
      const pos=pair.runPositions?.[side];
      const index=id!=null?id-1:({first:0,last:runs.length-1,latest:runs.length-1,longest:runs.indexOf(leaders[0]),
        next:(pos??-1)+1,previous:(pos??runs.length)-1,this:pos,that:pos})[move];
      const r=runs[index];
      if(!r)return response('Scenario '+label+' has '+runs.length+' observed runs. I kept your position.',false);
      pair.runPositions??=[];
      pair.runPositions[side]=index;
      const next=r.last+1;
      const before=!r.first?'Sample begins here.':candles[r.first].time-candles[r.first-1].time!==sec?
        'Starts after a gap.':'The preceding candle did not match.';
      const after=next===candles.length?'Still matching at the end of the sample.':candles[next].time-candles[r.last].time!==sec?
        'Interrupted by a gap.':'The next candle did not match.';
      const other=pair.options[1-side].matches;
      let overlap=0;
      for(let i=r.first;i<=r.last;i++)overlap+=Number(!!other[i]);
      lines.push('Scenario '+label+' run '+(index+1)+' of '+runs.length+' · '+count(size(r))+' · #'+(r.first+1)+' to #'+(r.last+1)+'.',
        'First open '+stamp(r.first)+'. Scheduled last close '+candleTime({time:candles[r.last].time+sec})+'.',
        before+' '+after,'Scenario '+stats[1-side].label+' also matched '+overlap+' of these '+count(size(r))+'.');
      if(move==='longest'&&leaders.length>1)lines.push(leaders.length+' tied for longest. Showing the first.');
    }else{
      const [a,b]=stats;
      for(const {label,runs,marks,longest,leaders} of stats){
        if(!runs.length){lines.push(label+' · no matches.');continue;}
        const end=runs.at(-1);
        lines.push(label+' · '+runs.length+' observed run'+(runs.length===1?'':'s')+'. First match '+stamp(marks[0])+', last '+stamp(end.last)+
          '. Longest '+count(longest)+(leaders.length>1?' ('+leaders.length+' tied)':'')+'. '+
          (end.last===candles.length-1?'Ends with '+count(size(end))+' matching.':count(candles.length-end.last-1)+' observed since the last match.'));
      }
      if(a.longest&&b.longest){
        const left=a.marks[0],right=b.marks[0],lo=Math.min(left,right),hi=Math.max(left,right);
        let interrupted=false;
        for(let i=lo+1;i<=hi;i++)if(candles[i].time-candles[i-1].time!==sec)interrupted=true;
        lines.push(left===right?'Both first matched on the same candle.':(left<right?'A':'B')+' first matched earlier in this sample'+
          (interrupted?'. A gap separates the first matches, so I cannot count a continuous lead.':' by '+count(hi-lo)+'.'));
        lines.push(a.longest===b.longest?'The longest runs tied.':(a.longest>b.longest?'A':'B')+' had the longer uninterrupted run by '+count(Math.abs(a.longest-b.longest))+'.');
      }
      const example=a.longest?'A':b.longest?'B':null;
      if(example)lines.push('Try “longest run in scenario '+example+'”.');
    }
    return response(lines.join('\n'));
  }
  function simulateRule(record,rules,skip,every,omitted=skip>=0?[skip]:[]){
      const {candles,marks}=record;
      const name=omitted.length>1?'Without rules '+omitted.map(i=>i+1).join(', '):
        skip>=0?'Without rule '+(skip+1)+' ('+rules[skip].label+')':every?'Requiring all conditions':'Allowing any condition';
      const original=new Set(marks),changed=[];
      const retained=rules.filter((_,j)=>!omitted.includes(j));
      const matches=Uint8Array.from(candles,(_,i)=>{
        const match=every?retained.every(r=>r.hits[i]):retained.some(r=>r.hits[i]);
        if(match!==original.has(i))changed.push(i);
        return match;
      });
      return {name,skip,omitted,every,changed,matches};
  }
  function ruleImpact(record,request,stamp,response){
    const {candles,marks}=record;
    if(!marks)return response('This indicator plots values and has no signal rule.',false);
    let rules;
    try{rules=timelineRules(record);}catch{return response('I could not verify the individual rules. Ask for a fresh indicator preview.',false);}
    if(rules.length<2)return response('This needs at least two conditions. Removing the only rule would leave no signal definition.',false);
    const all=record.draft.spec.cond.join==='and';
    const note='Same evaluated candles. The indicator preview is unchanged.';
    const simulate=(skip,every)=>simulateRule(record,rules,skip,every);
    if(request.pair){
      if(['omit','recent'].includes(request.pair)){
        record.impact=null;
        record.impactPair=null;
        let options=record.ruleHistory||[];
        if(request.ids){
          if(request.ids.some(id=>id<1||id>rules.length)||request.ids[0]===request.ids[1])
            return response('Choose two different rules from 1 to '+rules.length+'.',false);
          options=request.ids.map(id=>simulate(id-1,all));
        }
        if(options.length!==2)return response('Ask about two different changes first or say “compare dropping rule one versus rule two”.',false);
        const [a,b]=options;
        const differences=[],onlyA=[],onlyB=[];
        let both=0;
        for(let i=0;i<candles.length;i++){
          if(a.matches[i]!==b.matches[i]){
            differences.push(i);
            (a.matches[i]?onlyA:onlyB).push(i);
          }else if(a.matches[i])both++;
        }
        record.ruleHistory=options;
        record.impactPair={options,differences,onlyA,onlyB,both};
        pendingRuleChoice.add(record.draft);
      }
      const pair=record.impactPair;
      if(!pair)return response('Compare two rule changes first. Try “compare dropping rule one versus rule two”.',false);
      if(request.pair==='timing')return compareRuleTiming(record,pair,request,stamp,response);
      if(['discord','discordRun','limits'].includes(request.pair))return ruleDisagreements(record,pair,rules,request,stamp,response);
      const {options:[a,b],differences,onlyA,onlyB,both}=pair;
      if(request.pair==='move'||request.pair==='inspect'){
        let i;
        if(request.pair==='move'){
          const pos=({first:0,last:differences.length-1,latest:differences.length-1,next:(pair.pos??-1)+1,
            previous:(pair.pos??differences.length)-1,this:pair.pos,that:pair.pos})[request.move];
          if(!Number.isInteger(pos)||differences[pos]==null)return response('There are '+differences.length+' differing candles. I kept your position.',false);
          i=differences[pos];
        }else i=request.id-1;
        if(!candles[i])return response('Choose a candle from 1 to '+candles.length+'.',false);
        const pos=differences.indexOf(i);
        if(pos>=0)pair.pos=pos;
        record.focus=i;
        const outcome=match=>match?'match':'no match';
        return response(['Candle '+(i+1)+' · '+stamp(i)+' · original '+outcome(marks.includes(i))+'.',
          'A · '+a.name+' → '+outcome(a.matches[i])+'.','B · '+b.name+' → '+outcome(b.matches[i])+'.',
          ...rules.map((r,j)=>'Rule '+(j+1)+' · '+r.label+' · '+(r.hits[i]?'passed':'not met')+
            (a.skip===j?' (ignored in A)':b.skip===j?' (ignored in B)':'')+'.'),note].join('\n'));
      }
      const unique=(label,ids)=>label+' only '+ids.length+(ids.length?' · candles '+ids.slice(0,10).map(i=>i+1).join(', ')+(ids.length>10?' (first ten)':''):'')+'.';
      return response(['Original '+marks.length+' matches in '+candles.length+' candles.',
        'A · '+a.name+' → '+(both+onlyA.length)+' matches.','B · '+b.name+' → '+(both+onlyB.length)+' matches.',
        'Both '+both+'. Neither '+(candles.length-both-differences.length)+'.',unique('A',onlyA),unique('B',onlyB),
        differences.length?'Try “explain the first disagreement” or “why did the scenarios disagree?”.':'The matches coincide in this sample only.',
        'Say “compare scenario timing”, “preview scenario A”, “preview scenario B” or “keep the original”.',note].join('\n'));
    }
    if(request.rank||request.omit!==undefined||request.join){
      record.impact=null;
      record.impactPair=null;
      if(request.rank){
        const counts=Uint8Array.from(candles,(_,i)=>rules.reduce((n,r)=>n+r.hits[i],0));
        const effect=rules.map(r=>counts.reduce((n,c,i)=>n+Number(all?c===rules.length-1&&!r.hits[i]:c===1&&r.hits[i]),0));
        const top=Math.max(...effect);
        const leaders=effect.flatMap((x,j)=>x===top?[j+1]:[]);
        return response([top?'Most matches changed by omitting one rule at a time — '+leaders.join(', ')+'.':'No single omission changed a match.',
          ...rules.map((r,j)=>(j+1)+'. '+r.label+' — '+effect[j]+(all?' added':' lost')+' without it.'),
          'This measures match counts only. Try “what if we ignored rule one?”',note].join('\n'));
      }
      if(request.omit!==undefined&&!(request.omit>=1&&request.omit<=rules.length))
        return response('Choose a rule from 1 to '+rules.length+'.',false);
      if(['either','both'].includes(request.join)&&rules.length!==2)return response('There are '+rules.length+' rules. Say “require all conditions” or “allow any condition” in your what-if question.',false);
      const skip=request.omit===undefined?-1:request.omit-1;
      const every=request.join?['all','both'].includes(request.join):all;
      record.impact=simulate(skip,every);
      const {name,changed,matches}=record.impact;
      const selectable=skip>=0||every!==all;
      if(selectable){
        record.ruleHistory=[...(record.ruleHistory||[]).filter(x=>x.skip!==skip||x.every!==every),record.impact].slice(-2);
        pendingRuleChoice.add(record.draft);
      }
      else pendingRuleChoice.delete(record.draft);
      const after=matches.reduce((a,b)=>a+b,0);
      return response([name+' — '+marks.length+' → '+after+' matches in '+candles.length+' candles.',
        selectable?'Say “show the proposed formula”, “preview that rule change” or “keep the original”.'+(record.ruleHistory.length===2?' You can also say “compare the last two rule changes”.':''):'The formula already uses that logic.',
        changed.length?changed.length+(after>marks.length?' added':' lost')+'. Candle numbers '+changed.slice(0,10).map(i=>i+1).join(', ')+(changed.length>10?' (first ten)':'')+'. Try “explain the first changed signal”.':'No candle changed its result.',note].join('\n'));
    }
    const scenario=record.impact;
    if(!scenario)return response('Ask a what-if question first, such as “what if we ignored rule one?”',false);
    const {name,skip,every,changed,matches}=scenario;
    let i;
    if(request.inspect!==undefined)i=request.inspect==='focus'?record.focus:request.inspect-1;
    else{
      const move=request.move,n=changed.length;
      const pos=({first:0,last:n-1,latest:n-1,next:(scenario.pos??-1)+1,previous:(scenario.pos??n)-1,this:scenario.pos,that:scenario.pos})[move]??spokenSettingNumber(move)-1;
      if(!Number.isInteger(pos)||pos<0||pos>=n)return response('There are '+n+' changed candles. I kept your position.',false);
      scenario.pos=pos;i=changed[pos];
    }
    if(!candles[i])return response('Choose a candle from 1 to '+candles.length+'.',false);
    record.focus=i;
    const status=hit=>hit?'match':'no match';
    return response([name+' · candle '+(i+1)+' · '+stamp(i)+' · '+status(marks.includes(i))+' → '+status(matches[i])+'.',
      every?'All retained conditions required.':'Any retained condition sufficient.',
      ...rules.map((r,j)=>(j+1)+'. '+r.label+' — '+(r.hits[i]?'passed':'not met')+(j===skip?' (ignored)':'')+'.'),note].join('\n'));
  }
  function timelineReply(record,request,now){
    const {candles,marks,plots,sec,rolled}=record;
    const age=Math.floor((now-record.at)/1000);
    const header='Saved indicator comparison · '+age+'s ago. Times are candle opens in UTC.';
    const response=(line,ok=true)=>say(ok,[header,line,record.gaps?'Gaps in the sample break consecutive runs.':'',
      rolled?'The window rolled forward. Smoothing may reflect a different starting point.':''].filter(Boolean).join('\n'));
    const stamp=i=>candleTime(candles[i]);
    if(request.kind==='impact')return ruleImpact(record,request,stamp,response);
    if(request.kind==='why'||request.kind==='misses'){
      if(!marks)return response('This indicator plots values and has no signal rule.',false);
      const signal=['mark','match','signal'].includes(request.unit);
      if(signal&&!marks.length)return response('No new matches. Ask me to explain the last candle.');
      const count=signal?marks.length:candles.length,focus=record.focus??candles.length-1;
      let i=focus;
      if(request.kind==='why'&&['next','previous'].includes(request.which)){
        const next=request.which==='next';
        i=signal?(next?marks.find(j=>j>focus):marks.filter(j=>j<focus).at(-1)):focus+(next?1:-1);
        if(!candles[i])return response('There is no '+request.which+' '+request.unit+' in this comparison.',false);
      }else if(request.kind==='why'&&request.which&&!['this','that'].includes(request.which)){
        const n=({one:1,first:1,second:2,third:3})[request.which]??(/^\d+$/.test(request.which)?Number(request.which):count);
        if(n<1||n>count)return response('Choose a '+(signal?'match':'candle')+' from 1 to '+count+'.',false);
        i=signal?marks[n-1]:n-1;
      }else if(signal&&!marks.includes(i))i=marks.at(-1);
      if(request.delta&&(!i||candles[i].time-candles[i-1].time!==sec))
        return response('No adjacent previous candle in this comparison.',false);
      let rules;
      try{rules=timelineRules(record);}catch{return response('I could not verify the individual rules. Ask for a fresh indicator preview.',false);}
      let heading;
      if(request.kind==='misses'){
        const result=timelineMisses(record,request,rules,response);
        if(!result.heading)return result;
        heading=result.heading;
        i=result.index??record.focus;
      }
      if(request.inspect===undefined)record.focus=i;
      const status=v=>v?'passed':'not met';
      const lines=['Candle '+(i+1)+' of '+candles.length+' · '+stamp(i)+' · '+(marks.includes(i)?'match':'no match')+'.'];
      if(heading)lines.unshift(heading);
      if(rules.length>1)lines.push(record.draft.spec.cond.join==='and'?'All conditions required.':'Any one condition is enough.');
      if(request.delta)lines.push('Compared with '+stamp(i-1)+'.');
      for(const {label,hits} of rules){
        if(request.delta&&hits[i]===hits[i-1])continue;
        lines.push(label+' — '+(request.delta?status(hits[i-1])+' → ':'')+status(hits[i])+'.');
      }
      if(request.delta&&rules.every(r=>r.hits[i]===r.hits[i-1]))lines.push('No condition changed.');
      return response(lines.join('\n'));
    }
    if(request.kind==='time')return response(candles.length+' evaluated closed candles, '+stamp(0)+' through '+stamp(candles.length-1)+'.');
    if(['signal','recent','runs','spacing','clusters'].includes(request.kind)){
      if(!marks)return response('This indicator plots values and has no signal rule.',false);
      if(!marks.length)return response('No new matches in the evaluated candles.');
      if(request.kind==='spacing'||request.kind==='clusters')return signalTiming(record,request,stamp,response);
      if(request.kind==='signal'){
        const n=({first:1,second:2,third:3})[request.which]??(/^\d+$/.test(request.which)?Number(request.which):marks.length);
        if(n<1||n>marks.length)return response('Choose a match from 1 to '+marks.length+'.',false);
        const i=marks[n-1];
        record.focus=i;
        return response('Match '+n+' of '+marks.length+' opened at '+stamp(i)+'. The candle closed at '+candleTime({time:candles[i].time+sec})+'.');
      }
      const runs=contiguousMatches(candles,sec,marks);
      const size=r=>r.last-r.first+1;
      if(request.kind==='recent'){
        const last=runs.at(-1),since=candles.length-1-last.last;
        return response(since?since+' observed closed candle'+(since===1?'':'s')+' since the last match at '+stamp(last.last)+'.':
          'The final checked candle matched. '+size(last)+' consecutive matching candle'+(size(last)===1?'':'s')+' in this sample from '+stamp(last.first)+'.');
      }
      const longest=Math.max(...runs.map(size));
      return response(runs.length+' match run'+(runs.length===1?'':'s')+'. The longest in this sample had '+longest+' candle'+(longest===1?'':'s')+'.\n'+
        runs.slice(-5).reverse().map(r=>size(r)+' · '+stamp(r.first)+(r.first===r.last?'':' to '+stamp(r.last))).join('\n')+(runs.length>5?'\nShowing the five latest runs.':''));
    }
    if(!plots)return response('This preview tracks a signal rule. Ask about the first or last match.',false);
    const delta=p=>p.values.at(-1)-p.before;
    const usable=p=>[p.before,p.values.at(-1),delta(p)].every(Number.isFinite);
    if(request.kind==='largest'){
      if(plots.length<2||!plots.every(usable))return response('I need at least two plots with comparable numeric endpoints.',false);
      const biggest=Math.max(...plots.map(p=>Math.abs(delta(p))));
      return response('Largest absolute change in raw plot units — '+plots.filter(p=>Math.abs(delta(p))===biggest).map(p=>p.label).join(', ')+' ('+biggest+').');
    }
    const p=plots[request.n-1];
    if(!p)return response('Choose a plot from 1 to '+plots.length+'.',false);
    if(!usable(p)||!p.values.every(Number.isFinite))return response(p.label+' has missing values. I cannot verify the range.',false);
    const low=Math.min(...p.values),high=Math.max(...p.values);
    return response(p.label+' — '+p.before+' → '+p.values.at(-1)+' (change '+delta(p)+').\nNew low '+low+' at '+stamp(p.values.indexOf(low))+', high '+high+' at '+stamp(p.values.indexOf(high))+'.');
  }
  function previewChanges(env,d){
    const fail=message=>say(false,message+' The indicator preview is unchanged.');
    try{
      if(d.chart!==alternativeChart(env))return fail('Return to the original chart, interval and replay position first.');
      const baseline=previewSamples.get(d);
      if(!baseline)return fail('I had no closed candles at preview time. Request a new preview with the chart loaded.');
      const before=baseline.rows,now=comparisonRows(env),req=requirements(d.spec),fields=new Set(req.fields);
      for(const [label,rows] of [['At preview time',before],['Currently',now]]){
        const issue=rowProblem(rows,fields);
        if(issue||rows.length<req.bars)return fail(label+' — '+(issue||historyNeeded(rows.length,req.bars)));
      }
      const end=before.at(-1),at=now.findIndex(b=>b.time===end.time);
      if(at<0)return fail('The preview candle is missing from the loaded history. Ask for a fresh indicator preview.');
      // A rolled window is comparable when every retained candle still
      // matches. Refuse a backfill or revision masquerading as a new close.
      const common=Math.min(at+1,before.length);
      if(rowKey(before.slice(-common))!==rowKey(now.slice(at+1-common,at+1)))
        return fail('Earlier candles were revised or reordered. Ask for a fresh indicator preview.');
      const count=now.length-at-1;
      if(!count)return say(true,'No new closed candles since the indicator preview. The last one opened at '+candleTime(end)+'.');
      if(now.length<before.length||at+1>before.length)return fail('The loaded history window changed. Ask for a fresh indicator preview.');
      if(!root.MS_SCRIPT?.run||baseline.engine!==root.MS_SCRIPT||baseline.run!==root.MS_SCRIPT.run)
        return fail('The chart calculator changed or is unavailable. Ask for a fresh indicator preview.');
      const old=formulaPlots(baseline,d.chart,rowKey(before),before,d.built.code);
      const current=formulaPlots(d,d.chart,rowKey(now),now,d.built.code);
      if(!old.plots||old.plots.length!==current.plots?.length)return fail('I could not calculate both samples with the same formula.');
      const st=env.chartState();
      const lines=[String(st.market).toUpperCase()+' '+st.frame+' · '+count+' new closed candle'+(count===1?'':'s')+' since the indicator preview.',
        'Candle opens — '+candleTime(end)+' → '+candleTime(now.at(-1))+'.'];
      if(common<before.length)lines.push('The history window rolled forward. Smoothing may also reflect a new starting point.');
      const start=Math.max(at+1,req.bars-1);
      if(d.spec.cond){
        const v=current.plots[0].v,marks=[];
        for(let i=start;i<v.length;i++)if(marked(v[i]))marks.push(candleTime(now[i]));
        if(start>at+1)lines.push('Only '+(now.length-start)+' new candles have enough history to evaluate.');
        lines.push('Latest candle match — '+(marked(old.plots[0].v.at(-1))?'yes':'no')+' → '+(marked(v.at(-1))?'yes':'no')+'.',
          marks.length+' new rule matches.'+(marks.length?' Latest first — '+marks.slice(-5).reverse().join(', ')+'.':''));
      }else{
        for(let i=0;i<old.plots.length;i++){
          const a=old.plots[i].v.at(-1),b=current.plots[i].v.at(-1);
          const label='Plot '+(i+1)+(d.spec.plots[i]?' ('+text(d.spec.plots[i])+')':'');
          lines.push(label+' — '+([a,b].every(Number.isFinite)?a+' → '+b+(a===b?' (unchanged)':''):'numeric comparison unavailable')+'.');
        }
      }
      const sec=env.drawingChart(st)?.sec?.();
      if(Number.isFinite(sec)&&sec>0&&start<now.length){
        const candles=now.slice(start).map(b=>({time:b.time}));
        state(env).timeline={draft:d,at:env.now(),sec,candles,rolled:common<before.length,
          evidence:d.spec.cond?{rows:now,start,engine:baseline.engine,run:baseline.run}:null,
          gaps:candles.some((b,i)=>i>0&&b.time-candles[i-1].time!==sec),
          marks:d.spec.cond?current.plots[0].v.slice(start).flatMap((v,i)=>marked(v)?[i]:[]):null,
          plots:d.spec.cond?null:current.plots.map((p,i)=>({label:'Plot '+(i+1),before:old.plots[i].v.at(-1),values:p.v.slice(start)}))};
        lines.push(d.spec.cond?'Ask “show signal runs”, “show signal clusters”, “how far apart were the signals?”, “when was the last match?”, “show missed conditions” or “explain the last candle”.':'Ask “how did plot 1 change?” for the range.');
      }
      return say(true,lines.join('\n'));
    }catch{return fail('I could not verify both candle samples.');}
  }
  function freshSample(env,record){
    try{return !record?.key||record.key===rowKey(comparisonRows(env));}catch{return false;}
  }
  // Evaluate the individual rules only when asked, using the same engine as
  // the original marker. Check their combined result before explaining it.
  function markerReasons(prior,rows,index){
    const record=prior.record,engine=root.MS_SCRIPT;
    if(!engine?.run||engine!==record.engine||engine.run!==record.run)throw Error();
    // Only reached after the caller has rechecked the exact candle sample.
    // Store membership bits, not candle arrays, and publish only once the
    // combined rules reproduce both recorded marks for the requested candle.
    const marks=new Map(conditionMarks.get(record));
    const explanation=[prior.draft.spec,prior.spec].map((spec,n)=>{
      const value=record.flags[index]&(n?2:1);
      const rules=spec.cond.list.map(rule=>{
        const single={...spec,cond:{...spec.cond,list:[rule]}};
        const code=build(single).code;
        if(!marks.has(code)){
          const sample=calculations.get(prior.draft);
          const cached=sample?.key===record.key&&sample.chart===prior.chart&&sample.engine===engine&&sample.run===engine.run&&
            [sample.original,sample.alternative].find(x=>x?.code===code);
          const result=cached||engine.run('pine',code,rows),series=result.plots?.[0]?.v;
          if(result.error||series?.length!==rows.length)throw Error();
          marks.set(code,Uint8Array.from(series,marked));
        }
        return {label:condText(rule),hit:!!marks.get(code)[index]};
      });
      const all=spec.cond.join==='and';
      if((all?rules.every(r=>r.hit):rules.some(r=>r.hit))!==!!value)throw Error();
      return [(n?'Alternative':'Original')+' — '+(value?'marked':'no mark')+
        (rules.length>1?' ('+(all?'all conditions required':'any condition sufficient')+')':''),
        ...rules.map(r=>(r.hit?'Matched — ':'No match — ')+r.label)].join('\n');
    }).join('\n');
    conditionMarks.set(record,marks);
    return explanation;
  }
  function evidenceQuestion(q){
    q=q.replace(/\bone$/,'1');
    const page=/^(?:show (?:me )?(?:the )?)?(next|older|previous|newer|first|last) (?:10 |ten )?(?:signals|marks|markers|signal page)$/.exec(q);
    if(page)return {page:page[1]};
    const list=/^(?:(?:list|show|give)(?: me)? (?:the )?|which )(?:(?:last|latest) )?(added|new|gained|lost|removed|shared|common|changed) (?:signals?|marks?|markers?|candles?|dates?)$/.exec(q);
    if(list)return {group:list[1]};
    const when=/^which (?:signals?|marks?|candles?) (?:were |are )?(added|lost|removed|shared|changed)$/.exec(q);
    if(when)return {group:when[1]};
    const why=/^(?:explain|why|show me) (?:the )?(?:(latest|last) )?(?:(added|lost|removed|shared|changed) )?(?:signal|mark|marker|candle)(?: (?:number |#)?([1-9]\d{0,2}))?(?: in the comparison)?$/.exec(q);
    if(why)return {why:true,group:why[2],n:why[1]?1:Number(why[3]||1)};
    if(/^(?:which|what) (?:candles|dates) did you (?:compare|use)$/.test(q))return {range:true};
    const delta=/^(?:where (?:was|is) (?:the )?(?:biggest|largest) (?:difference|change)(?: (?:on|for|in))?|compare|show changes (?:on|for|in)) plot (?:number )?([1-9]\d?)$/.exec(q);
    return delta?{plot:Number(delta[1])}:null;
  }
  function signalMarkup(command){
    const q=command.replace(/^(?:(?:please|can you|could you|saturn|preview) )+/,'').replace(/\bone\b/g,'1');
    const connect=/^(?:connect|join|draw a trend ?line (?:through|between)) (?:the )?(highs|lows|closes) (?:of|on|for) (?:the )?(?:(added|lost|changed|shared) )?signals? (?:number |#)?([1-9]\d{0,2}) (?:and|to) (?:signal )?(?:number |#)?([1-9]\d{0,2})$/.exec(q);
    if(connect)return {kind:'trend',field:connect[1].slice(0,-1),group:connect[2],n:+connect[3],other:+connect[4]};
    const pair=/^(?:mark|draw|show) (?:the )?(high and low|highs and lows|high|low|open|close|midpoint|range) (?:of|for|on) (.+)$/.exec(q);
    const box=/^(?:box|(?:draw|put|add) (?:a )?box (?:around|on|over)) (.+)$/.exec(q);
    if(!pair&&!box)return null;
    const raw=pair?pair[2]:box[1];
    const target=/^(?:(?:the )?(?:(added|lost|shared|changed) )?(?:signal|mark) (?:number |#)?([1-9]\d{0,2})|(?:that|this) (?:signal|candle|mark)|its (?:body|wick))(?: (?:and|plus) (?:the )?(next|previous) ([1-9]\d?) (?:candles?|bars?))?$/.exec(raw);
    const body=/^(?:the )?body of (.+)$/.exec(raw);
    if(body&&box&&!/^(?:the )?body of /.test(body[1])){
      const inner=signalMarkup('box '+body[1]);
      return inner&&!inner.span?{...inner,kind:'body'}:null;
    }
    if(!target)return null;
    const field=pair?.[1];
    if(target[3]&&field&&!/high and low|highs and lows|range/.test(field))return null;
    return {kind:box?(raw==='its body'?'body':'box'):'rays',field:field?.includes(' and ')||field==='range'?'both':field,
      group:target[1],n:+target[2]||null,side:target[3],span:+target[4]||0};
  }
  const ink={red:'#ef5350',green:'#21bb83',blue:'#2962ff',yellow:'#f5c542',orange:'#ff9800',purple:'#9c6ade',white:'#ffffff',black:'#111111',grey:'#8a8f98',gray:'#8a8f98',pink:'#ec6ea8',gold:'#d4a72c'};
  // Resolve an explicit spoken repair before the normalizer splits number
  // words. The discarded phrase never becomes an edit or an approval.
  function drawingCorrection(raw,pending){
    if(!pending||pending.bound||typeof raw!=='string'||raw.length>180)return null;
    const q=raw.toLowerCase().trim().replace(/\s+/g,' ').replace(/[.!]+$/,'').replace(/[, ]+please$/,'')
      .replace(/^(?:please|saturn)[, ]+/,'');
    const a=pending.ask;
    const invalid=error=>({error:error||'Please specify one signal number, a candle count, or a named trend anchor.'});
    const integer=words=>{
      if(!words||/[.]|\bpoint\b/.test(words))return null;
      const n=spokenSettingNumber(words);
      return Number.isInteger(n)&&n>0&&n<=500?n:null;
    };
    const inline=/^(.+?)[, ]+(?:no(?:[, ]+(?:wait|sorry|actually|i meant?))?|actually|sorry|i meant?|make that|correction)[, ]+(.+)$/.exec(q);
    if(inline&&/^(?:move|change|set|use|switch|include|cover|extend|stretch)\b/.test(inline[1])){
      const [,first,last]=inline;
      const length=/^((?:(?:include|use|cover) (?:the )?(?:next|previous)|(?:extend|stretch) (?:it|the box|that box)(?: by)?)) (.+?)(?: (?:bars?|candles?)(?: (back|backwards|left|forward|forwards|right|both ways))?)?$/.exec(first);
      const endpoint=/^(?:change|move|set) (?:the )?(first|second) (?:anchor|point|end) to signal (?:number |#)?(.+)$/.exec(first);
      const move=/^(?:use|switch to|move (?:it|the box|the drawing) to) (?:(added|lost|changed|shared) )?signal (?:number |#)?(.+)$/.exec(first);
      if(length){
        const corrected=/^(?:(?:the )?(next|previous) )?(.+?)(?: (?:bars?|candles?))?(?: (back|backwards|left|forward|forwards|right|both ways))?$/.exec(last);
        const n=corrected&&integer(corrected[2]);
        if(!integer(length[2])||!n||n>99)return invalid();
        const direction=/\b(next|previous)$/.exec(length[1]);
        const side=corrected[3]||length[3];
        if(direction&&side||!direction&&corrected[1])return invalid();
        const cmd=direction?'include the '+(corrected[1]||direction[1]):length[1];
        return drawingRevision(cmd+' '+n+' candles'+(side?' '+side:''),pending)||invalid();
      }
      if(endpoint||move){
        const m=/^(?:(?:the )?(first|second) (?:anchor|point|end)(?: to) )?(?:(added|lost|changed|shared) )?(?:signal )?(?:number |#)?(.+)$/.exec(last);
        const n=m&&integer(m[3]);
        if(!integer((endpoint||move)[2])||!n||endpoint&&m[2]||move&&m[1])return invalid();
        const cmd=endpoint?'set the '+(m[1]||endpoint[1])+' anchor to signal ':
          'use '+(m[2]||move[1]?(m[2]||move[1])+' ':'')+'signal ';
        return drawingRevision(cmd+n,pending)||invalid();
      }
      return null;
    }
    const lead=q.replace(/^(?:(?:sorry|no|wait|actually)[, ]+)+/,'');
    const forward=/^(?:i (?:mean|meant|said)|correction|make that)[, ]+(.+?)(?:,? (?:not|instead of|rather than) (.+))?$/.exec(lead);
    const reverse=/^not (.+?),? (?:i (?:meant|mean|said)|but) (.+)$/.exec(lead);
    if(!forward&&!reverse)return null;
    const from=forward?forward[2]:reverse[1],to=forward?forward[1]:reverse[2];
    if(/\b(?:ema|sma|wma|hma|rsi|atr|threshold|period|multiplier|smoothing|plot)\b/.test(lead))return null;
    const anchor=words=>/^(?:the )?(first|second)(?: (?:anchor|point|end))?$/.exec(words)?.[1];
    if(anchor(to)){
      const previous=pending.past.at(-1),key=anchor(to)==='first'?'n':'other',wrong=key==='n'?'other':'n';
      if(a.kind!=='trend'||previous?.kind!=='trend'||previous[key]!==a[key]||previous[wrong]===a[wrong]||
        from&&(!anchor(from)||anchor(from)===anchor(to)))return invalid('Name the first or second anchor and its target signal.');
      return {ask:{...a,[wrong]:previous[wrong],[key]:a[wrong]}};
    }
    function field(words){
      const span=/^(?:the )?(?:(next|previous) )?(.+) (?:candles?|bars?)(?: (left|right))?$/.exec(words);
      const target=/^(?:the )?(?:(first|second) (?:anchor|point|end)(?: to| at) )?(?:(signal|mark) )?(?:number |#)?(.+)$/.exec(words);
      if(span&&span[1]&&span[3])return null;
      const n=integer(span?span[2]:target?.[3]);
      if(!n)return null;
      const keys=span?span[3]?[span[3]]:span[1]?['span']:['span','left','right']:
        target[1]?[target[1]==='first'?'n':'other']:target[2]?['n','other']:['n','other','span','left','right'];
      return {n,keys,side:span?.[1]};
    }
    const next=field(to),old=from&&field(from);
    if(!next||from&&!old)return invalid();
    const keys=next.keys.filter(k=>a[k]>0&&(!old||old.keys.includes(k)&&old.n===a[k])&&
      (k!=='span'||!old?.side||old.side===a.side));
    if(keys.length!==1||!old&&next.keys.length===5)return invalid('I could not match that correction to one pending drawing setting.');
    const key=keys[0];
    if((key==='n'||key==='other')&&a.kind!=='trend'&&/\b(?:anchor|point|end)\b/.test(lead))return invalid();
    if(!['n','other'].includes(key)&&next.n>99)return invalid('Choose a range from 1 to 99 candles.');
    return {ask:{...a,[key]:next.n,...(key==='span'&&next.side?{side:next.side}:{})}};
  }
  function drawingRevision(q,pending){
    if(!pending||pending.bound||q.length>160)return null;
    const text=q.replace(/^(?:(?:actually|please|can you|could you|saturn) (?:, )?)+/,'').replace(/ instead$/,'').replace(/\bone\b/g,'1');
    const a=pending.ask,trend=a.kind==='trend',box=['box','body'].includes(a.kind);
    const invalid=error=>({error});
    const change=fields=>({ask:{...a,...fields}});
    if(/^(?:(?:list|show|read)(?: me)? (?:the |my )?)?(?:drawing (?:history|versions|previews)|signal drawing history)$/.test(text))return {op:'list'};
    const inspect=/^(show|read|restore|use|go back to) (?:the )?drawing (?:preview|version) #?(\d{1,5})$/.exec(text);
    if(inspect)return {op:/^(show|read)$/.test(inspect[1])?'inspect':'restore',ref:+inspect[2]};
    const compare=/^compare (?:the )?drawing (?:previews|versions) #?(\d{1,5}) (?:with|and|to|vs) (?:drawing (?:preview|version) )?#?(\d{1,5})$/.exec(text);
    if(compare)return {op:'compare',ref:+compare[1],other:+compare[2]};
    const copy=/^(?:use|restore|copy|bring back) (?:just |only )?(?:the )?(colou?r|line style|appearance|geometry|anchors|range|extensions?) from (?:the )?(?:(original|previous) (?:drawing|preview|drawing preview)|drawing (?:version|preview) #?(\d{1,5}))$/.exec(text);
    if(copy)return {op:'restore',field:copy[1].replace('colour','color'),ref:copy[2]||+copy[3]};
    if(/^(?:reset|clear|remove) (?:the )?(?:drawing )?(?:colour|color|line style|appearance)$/.test(text))
      return change({...(/colou?r$|appearance$/.test(text)?{color:undefined}:{}),...(/style$|appearance$/.test(text)?{style:undefined}:{})});
    const look=/^(?:make|color|colour|change) (?:it|them|the drawing|the box|the line|the rays) (?:to )?([a-z]+) (?:and )?([a-z]+)$/.exec(text);
    if(look){
      const pair=look.slice(1),color=pair.find(x=>Object.hasOwn(ink,x)),style=pair.find(x=>x==='solid'||x==='dashed');
      if(color&&style)return change({color,style});
    }
    if(/^(?:undo|undo (?:the )?(?:last )?drawing edit|previous drawing preview)$/.test(text))return {op:'back'};
    if(/^(?:redo|redo (?:the )?drawing edit|next drawing preview)$/.test(text))return {op:'forward'};
    if(/^(?:reset (?:the )?(?:signal )?drawing|restore (?:the )?original drawing preview)$/.test(text))return {op:'reset'};
    if(/^(?:what changed|compare (?:the )?drawing previews|what did you change)$/.test(text))return {op:'diff'};
    if(/^(?:just (?:that|the signal) candle|remove (?:the )?extension|reset (?:the )?width)$/.test(text)&&box)
      return change({span:0,side:null,left:0,right:0});
    let m;
    if((m=/^(?:use|show|include|switch to|box) (?:just |only )?(?:the )?(?:candle )?(body|bodies|wicks?|full range|full candle)(?: only)?$/.exec(text))){
      if(!box)return invalid('Choose a box before changing its body or wick boundaries.');
      return change({kind:m[1].startsWith('bod')?'body':'box'});
    }
    if((m=/^(?:extend|stretch) (?:it|the box|that box) (?:by )?([1-9]\d?) (?:bars?|candles?)(?: (back|backwards|left|forward|forwards|right|both ways))?$/.exec(text))){
      if(!box)return invalid('Only a box has a finite time span to extend.');
      const n=+m[1],back=/^(?:back|backwards|left)$/.test(m[2]);
      return change({left:(a.left||0)+(back||m[2]==='both ways'?n:0),right:(a.right||0)+(back?0:n)});
    }
    if((m=/^(?:include|use|cover) (?:the )?(next|previous) ([1-9]\d?) (?:bars?|candles?)$/.exec(text))){
      if(!box&&!(a.kind==='rays'&&['both','high','low','midpoint'].includes(a.field)))return invalid('Choose a box or range level first.');
      return change({side:m[1],span:+m[2],left:0,right:0});
    }
    if((m=/^(?:use|connect|join) (?:the )?(highs|lows|closes)$/.exec(text))&&trend)
      return change({field:m[1].slice(0,-1)});
    if((m=/^(?:change|move|set) (?:the )?(first|second) (?:anchor|point|end) to signal (?:number |#)?([1-9]\d{0,2})$/.exec(text))){
      if(!trend)return invalid('Choose a trend line with two signals first.');
      return change({[m[1]==='first'?'n':'other']:+m[2]});
    }
    if((m=/^(?:use|move (?:it|the box|the drawing) to|switch to) (?:(lost|added|changed|shared) )?signal (?:number |#)?([1-9]\d{0,2})$/.exec(text))){
      if(trend)return invalid('Name the first or second anchor to move.');
      return change({n:+m[2],group:m[1]||a.group});
    }
    if(!trend&&/^(?:make (?:it|that) a box|use a box|box it)$/.test(text))return change({kind:'box',field:null});
    if(!trend&&(m=/^(?:(?:only|just) )?(?:use|mark|show|keep) (?:only |just )?(?:the )?(high and low|high|low|open|close|midpoint)(?: only)?$/.exec(text))){
      if(a.span&&/^(open|close)$/.test(m[1]))return invalid('Choose a single candle for its open or close.');
      return change({kind:'rays',field:m[1]==='high and low'?'both':m[1],left:0,right:0});
    }
    if((m=/^(?:make|colour|color|change) (?:it|them|the drawing|the box|the line|the rays) (?:to )?([a-z]+)$/.exec(text))){
      if(Object.hasOwn(ink,m[1]))return change({color:m[1]});
      if(['solid','dashed'].includes(m[1]))return change({style:m[1]});
    }
    if(/^(?:extend|stretch|include the (?:next|previous)|use (?:the )?(?:body|wicks?|signal)|move (?:it|the box) to|make it|change the (?:first|second) anchor)\b/.test(text))
      return invalid('I could not identify that drawing edit.');
    return null;
  }
  function pendingSignal(prior,ask,sketch,history={}){
    const point=sketch.point;
    const current={...ask,n:point.n,group:point.group,point,revision:history.revision||1};
    return {prior,ask:current,proposal:sketch.proposal,text:sketch.text,nextRevision:history.nextRevision||2,
      past:history.past||[],future:history.future||[],original:history.original||current};
  }
  // Retain version identities across undo, branching and trimming. A version
  // stores a drawing request only. Recalculate its shapes on the matched sample.
  function drawingHistory(env,prior,pending,edit){
    const {ask,original,past,future}=pending;
    const versions=new Map([original,...past,ask,...future.slice().reverse()].map(v=>[v.revision,v]));
    const find=ref=>ref==='previous'?past.at(-1):ref==='original'?original:versions.get(ref);
    const source=find(edit.ref);
    const missing='Choose a retained drawing version. Say “show drawing history” to list them.';
    if(edit.op==='list'||edit.op==='inspect'||edit.op==='compare'){
      const selected=edit.op==='list'?[...versions.values()]:edit.op==='compare'?[source,find(edit.other)]:[source];
      if(selected.some(v=>!v))return {read:true,error:missing};
      const lines=[];
      for(const item of selected){
        const label='Version '+item.revision+(item===ask?' (current)':'')+' — ';
        if(edit.op==='list'){
          const target=item.point?.plot?'plot '+item.point.plot+' difference':item.group+' signal '+item.n+(item.other?' and '+item.other:'');
          const kind=item.kind==='body'?'body box':item.kind==='box'?'range box':item.kind==='trend'?item.field+' trend line':(item.field==='both'?'high and low':item.field)+' rays';
          lines.push(label+[kind,target,item.span&&item.span+' '+item.side+' candles',item.left&&item.left+' left',item.right&&item.right+' right',item.color,item.style].filter(Boolean).join(' · '));
          continue;
        }
        const sketch=signalSketch(env,prior,item);
        if(!sketch.ok)return {error:sketch.text};
        lines.push(label+sketch.proposal.what);
      }
      if(edit.op==='compare'){
        const [a,b]=selected,fields=[];
        for(const [label,keys] of [['shape',['kind','field']],['anchors',['n','other','group']],['range',['side','span']],
          ['extensions',['left','right']],['colour',['color']],['line style',['style']]]){
          if(keys.some(key=>(a[key]||null)!==(b[key]||null)))fields.push(label);
        }
        lines.push(fields.length?'Changed — '+fields.join(', ')+'.':'Same drawing settings.');
      }
      lines.push('Still on drawing version '+ask.revision+'. Nothing applied.');
      return {read:true,text:lines.join('\n')};
    }
    if(!source)return {error:'That drawing version is unavailable. Request the drawing again.'};
    const field=edit.field;
    if(!field)return {ask:source};
    if(field==='geometry')return {ask:{...source,color:ask.color,style:ask.style}};
    const bothBoxes=[source,ask].every(x=>['box','body'].includes(x.kind));
    if(field.startsWith('extension')&&!bothBoxes)return {error:'Only boxes have width extensions.'};
    if(field==='anchors'&&((source.kind==='trend')!==(ask.kind==='trend')))
      return {error:'Choose two trend lines or two single-anchor drawings.'};
    if(field==='range'&&[source,ask].some(x=>x.kind==='trend'||x.kind==='rays'&&['open','close'].includes(x.field)))
      return {error:'Choose boxes or high, low and midpoint levels for a candle range.'};
    const keys=field==='anchors'?['n','other','group','point']:field==='range'?['span','side']:
      field.startsWith('extension')?['left','right']:field==='appearance'?['color','style']:field==='color'?['color']:['style'];
    const next={...ask};
    for(const key of keys)next[key]=source[key];
    return {ask:next};
  }
  function editSignalPreview(env,s,prior,pending,edit){
    const {past,future,original,ask}=pending;
    const keep=(ok,text)=>{s.pendingDrawing=pending;return say(ok,text);};
    const cancel=text=>say(false,text+' I cleared the drawing preview. Nothing was applied.');
    if(['list','inspect','compare','restore'].includes(edit.op)){
      edit=drawingHistory(env,prior,pending,edit);
      if(edit.read)return keep(!edit.error,edit.error||edit.text);
    }
    if(edit.error)return cancel(edit.error);
    if(edit.op==='diff'){
      const initial=signalSketch(env,prior,original);
      if(!initial.ok)return cancel(initial.text);
      return keep(true,initial.proposal.what===pending.proposal.what?'The drawing matches the initial preview.':
        'Original — '+initial.proposal.what+'\nCurrent — '+pending.proposal.what+'\nNothing applied.');
    }
    const back=edit.op==='back',forward=edit.op==='forward';
    const next=back?past.at(-1):forward?future.at(-1):edit.op==='reset'?original:edit.ask;
    if(!next)return keep(false,'No '+(back?'earlier':'later')+' drawing preview. Nothing applied.');
    const sketch=signalSketch(env,prior,next);
    if(!sketch.ok)return cancel(sketch.text);
    if(!back&&!forward&&sketch.proposal.what===pending.proposal.what)return keep(true,'Already selected. '+pending.text);
    prior.record.focus=sketch.point;
    s.pendingDrawing=pendingSignal(prior,next,sketch,{original,
      revision:back||forward?next.revision:pending.nextRevision,
      nextRevision:pending.nextRevision+Number(!back&&!forward),
      past:back?past.slice(0,-1):[...past.slice(-9),ask],
      future:forward?future.slice(0,-1):back?[...future.slice(-9),ask]:[]});
    return say(true,sketch.text);
  }
  function signalSketch(env,prior,ask){
    const r=prior.record;
    if(!r?.key)return say(false,'I need a comparison with closed candle data first.');
    const rows=comparisonRows(env),st=env.chartState(),cx=env.drawingChart(st),sec=cx?.sec?.();
    if(rowKey(rows)!==r.key||!Number.isFinite(sec)||sec<=0)return say(false,'The candle data changed. Compare the settings again.');
    const group=ask.group||r.lastGroup||'changed';
    const hits=ask.n&&r.flags?signalIndices(r,group):[];
    const point=ask.n?{group,n:ask.n,i:hits[ask.n-1]}:ask.point||r.focus;
    if(!point||!Number.isInteger(point.i))return say(false,ask.n?'There are '+hits.length+' '+group+' marks in this comparison.':'Choose a numbered signal or inspect a plot difference first.');
    const i=point.i,b=rows[i],label=point.plot?'plot '+point.plot+' difference':point.group+' signal '+point.n;
    const start=ask.side==='previous'?i-ask.span:i,end=ask.side==='next'?i+ask.span:i;
    const left=start-(ask.left||0),right=end+(ask.right||0);
    if(left<0||right>=rows.length)return say(false,'I need every requested candle in this closed sample. Choose a smaller range.');
    const segment=rows.slice(start,end+1),add=[];
    const high=Math.max(...segment.map(x=>x.high)),low=Math.min(...segment.map(x=>x.low));
    let details;
    if(ask.kind==='trend'){
      const j=hits[ask.other-1];
      if(j==null||j===i)return say(false,'Choose two different signals from the same list.');
      const [a,z]=[b,rows[j]].sort((x,y)=>x.time-y.time);
      add.push({type:'t',t1:a.time,p1:a[ask.field],t2:z.time,p2:z[ask.field],w:2});
      details='Connect '+ask.field+'s of '+group+' signals '+ask.n+' and '+ask.other+' — '+a[ask.field]+' at '+candleTime(a)+' to '+z[ask.field]+' at '+candleTime(z);
    }else{
      const anchor=label+' at '+candleTime(b)+(ask.span?' and '+ask.span+' '+ask.side+' candles':'');
      if(ask.kind==='rays'){
        const values={high,low,open:b.open,close:b.close,midpoint:(high+low)/2};
        const fields=ask.field==='both'?['high','low']:[ask.field];
        if(fields.length===2&&high===low)return say(false,'The high and low coincide. Ask for one level.');
        for(const key of fields){
          const bar=segment.find(x=>x[key]===values[key])||b;
          add.push({type:'hr',t1:bar.time,p1:values[key],w:2});
        }
        details='Horizontal rays for '+anchor+' — '+fields.map((k,j)=>k+' '+values[k]+' from '+candleTime({time:add[j].t1})).join(', ');
      }else{
        const body=ask.kind==='body',top=body?Math.max(...segment.map(x=>Math.max(x.open,x.close))):high,
          bottom=body?Math.min(...segment.map(x=>Math.min(x.open,x.close))):low;
        if(top===bottom)return say(false,'That box would have zero height. Mark a price instead.');
        add.push({type:'r',t1:rows[left].time,p1:top,t2:rows[right].time+sec,p2:bottom});
        details=(body?'Body box':'Range box')+' for '+anchor+' — '+bottom+' to '+top;
        if(ask.left||ask.right)details+='. Keeping those prices, extended '+(ask.left||0)+' bars left and '+(ask.right||0)+' right';
      }
    }
    if(ask.color||ask.style){
      for(const shape of add){
        if(ask.color)shape.cc=ink[ask.color];
        if(ask.style==='dashed')shape.ls='dash';
      }
      details+=' · '+[ask.color,ask.style].filter(Boolean).join(' ');
    }
    const what=String(st.market).toUpperCase()+' '+st.frame+' · '+details;
    return {ok:true,point,proposal:{what,add,market:st.market,frame:st.frame},text:'Drawing preview — '+what+'.\nSay “approve signal drawing” or “cancel drawing”. The indicator stays in preview.'};
  }
  const signalApproval=/^approve (?:the )?signal drawing$/;
  const signalUndo=/^(?:undo|remove) (?:the |my |last |the last )?signal drawing$/;
  function ownsComparison(raw,env){
    const s=STATE.get(env);
    if(typeof raw==='string'&&studyNotesCommand(raw,s?.studyNotes))return true;
    if(!s||typeof raw!=='string'||raw.length>500)return false;
    const q=normal(raw).replace(/[?]+$/,'');
    if(s.near&&s.draft&&s.heldRevision?.draft===s.draft&&revisionDetail(q))return true;
    if(s.draft&&(recoveryRequest(q)||s.near&&dependencyRequest(q)))return true;
    if(s.near&&s.draft&&(plotSequence(q)||s.plotRepair?.draft===s.draft&&(plotRepairRequest(q,s.plotRepair,raw)||YES.test(q))))return true;
    if(raw.length>200)return false;
    if(s.near&&s.draft&&q.length<=160&&pairHistoryRequest(q))return true;
    if(s.near&&s.draft&&q.length<=160&&/\b(?:fast|slow|both (?:periods|lines|averages))\b/i.test(raw)&&pairRevision(raw,s.draft,env))return true;
    if(s.pendingDrawing?.bound&&jointDecision(q))return true;
    if(s.near&&s.draft&&q.length<=160&&plotBoundQuestion(q,s.plotBound))return true;
    if(s.near&&s.draft&&s.plotFocus?.change&&plotClarification(raw))return true;
    if(s.near&&s.draft&&q.length<=160&&plotGroupRequest(q,s.plotFocus))return true;
    if(previewChange.test(q))return true;
    if(s.near&&s.draft&&q.length<=160&&(stageRequest(q,s.stageFocus,s.draft)||compositionRequest(q)))return true;
    if(s.near&&s.draft&&containmentSettings(s.draft.spec)){
      const request=squeezeRequest(q);
      if(request&&(request.start||request.plot||s.squeezeReview?.draft===s.draft))return true;
    }
    if(s.near&&!s.alternative&&!s.timeline&&selectedRules.has(s.draft)&&ruleCorrection(q))return true;
    if(pendingRuleChoice.has(s.draft)&&(q==='keep the original indicator'||s.near&&(keepRule.test(q)||YES.test(q)||timelineRequest(q)?.kind==='ruleDraft')))return true;
    if(s.near&&s.timeline&&s.timeline.draft===s.draft&&timelineRequest(q))return true;
    if(revisionCommand(q))return true;
    if(s.near&&s.revisionFocus?.draft===s.draft&&revisionFollowup(q,s.revisionFocus))return true;
    return signalApproval.test(q)||signalUndo.test(q)||!!(s.recentDraw&&q==='undo')||!!drawingCorrection(raw,s.pendingDrawing)||!!drawingRevision(q,s.pendingDrawing)||!!(s.near&&s.alternative&&
      (signalMarkup(q)||comparisonNavigation(q)||candleContextQuestion(q)||outcomeQuestion(q,s.alternative.record)||evidenceQuestion(q)));
  }
  function outcomeQuestion(q,r){
    const words=q.replace(/^(?:please |can you |could you )/,'');
    const request=/^(?:what happened after|what followed|show (?:me )?(?:the )?outcomes (?:for|after)|how often did price (?:rise|fall) after) (?:the )?(added|new|shared|lost|removed|changed) (?:signals|marks)(?: (?:over|in|after) (?:the )?(?:next )?([a-z0-9 -]{1,18}) (?:candles?|bars?))?$/.exec(words);
    if(request)return {group:({new:'added',removed:'lost'})[request[1]]||request[1],length:request[2]?spokenSettingNumber(request[2]):5,distinct:false};
    if(r?.lastGroup&&/^(?:what happened after (?:those|these) signals|what followed (?:those|these) marks)$/.test(words))
      return {group:r.lastGroup,length:5,distinct:false};
    const last=r?.outcomes;
    if(!last)return null;
    if(/^(?:exclude overlapping (?:signals|windows)|use non[- ]overlapping (?:signals|windows) only)$/.test(words))return {...last,distinct:true};
    if(/^(?:include overlapping (?:signals|windows)|include overlaps again)$/.test(words))return {...last,distinct:false};
    const horizon=/^(?:what about|and|try) ([a-z0-9 -]{1,18}) (?:candles?|bars?) (?:out|later|after each signal)$/.exec(words);
    if(horizon)return {...last,length:spokenSettingNumber(horizon[1])};
    const extreme=/^(?:which signal had|show (?:me )?(?:the )?signal with) (?:the )?(?:largest|biggest) (rise|fall|drop)$/.exec(words);
    if(extreme)return {...last,extreme:extreme[1]==='rise'?1:-1};
    return null;
  }
  function signalOutcomes(env,prior,query){
    const r=prior.record,{group,length,distinct,extreme}=query;
    if(!r?.key||!r.flags)return say(false,'I need a comparison with signal marks on closed candles.');
    if(!Number.isInteger(length)||length<1||length>100)return say(false,'Choose 1 to 100 whole candles after each signal.');
    const rows=comparisonRows(env),st=env.chartState?.(),sec=st&&env.drawingChart?.(st)?.sec?.();
    if(rowKey(rows)!==r.key||!Number.isFinite(sec)||sec<=0||sec!==r.interval)return say(false,'The candle sample or interval changed. Repeat the comparison first.');
    const hits=signalIndices(r,group),complete=[];
    let pending=0,gaps=0,overlaps=0,end=-1;
    // Scan oldest first so suppressing overlaps never depends on later prices.
    for(let k=hits.length-1;k>=0;k--){
      const i=hits[k],j=i+length;
      if(j>=rows.length){pending++;continue;}
      let contiguous=true;
      for(let t=i+1;t<=j;t++)if(rows[t].time-rows[t-1].time!==sec){contiguous=false;break;}
      if(!contiguous){gaps++;continue;}
      if(distinct&&i<end){overlaps++;continue;}
      const delta=rows[j].close-rows[i].close;
      if(!Number.isFinite(delta))return say(false,'I cannot safely measure the recorded price difference.');
      complete.push({i,j,n:k+1,delta});end=j;
    }
    const head=r.head+group+' signals · '+length+' closed candle'+(length===1?'':'s')+' later.';
    if(extreme){
      const matches=complete.filter(x=>extreme*x.delta>0).sort((a,b)=>extreme*(b.delta-a.delta)||b.i-a.i);
      if(!matches.length){r.focus=null;return say(false,'No measured '+(extreme>0?'rise':'fall')+' in those completed windows.');}
      const hit=matches[0],ties=matches.filter(x=>x.delta===hit.delta).length;
      r.focus={i:hit.i,n:hit.n,group};
      return say(true,[head,group+' signal '+hit.n+' · '+candleTime(rows[hit.i])+' to '+candleTime(rows[hit.j])+'.',
        'Close '+rows[hit.i].close+' → '+rows[hit.j].close+' ('+Number(hit.delta.toPrecision(10))+' price units).',
        ties>1?ties+' signals tied. I selected the latest.':'This was the only signal with that change.',
        'Ask “show that signal on the chart” to inspect it.'].join('\n'));
    }
    r.outcomes={group,length,distinct};r.focus=null;r.lastGroup=group;r.offset=0;
    const lines=[head,complete.length+' of '+hits.length+' measured. Excluded · '+pending+' unfinished, '+gaps+' with gaps, '+overlaps+' overlapping.'];
    if(!complete.length)return say(true,lines.join('\n'));
    const sorted=complete.map(x=>x.delta).sort((a,b)=>a-b),mid=Math.floor(sorted.length/2);
    const median=sorted.length%2?sorted[mid]:sorted[mid-1]/2+sorted[mid]/2;
    const up=sorted.filter(x=>x>0).length,down=sorted.filter(x=>x<0).length;
    lines.push('Higher close '+up+', lower '+down+', unchanged '+(sorted.length-up-down)+'. Median change '+Number(median.toPrecision(10))+' price units.',
      distinct?'Kept the earliest complete window, then the next starting at or after its ending close.':'Windows may overlap. Say “exclude overlapping windows” to separate them.',
      'These are recorded close changes. No trade outcome or forecast is implied.');
    return say(true,lines.join('\n'));
  }
  function candleContextQuestion(q){
    const words=q.replace(/\bone\b/g,'1');
    const ask=/^what happened (before|after) (?:the )?(?:(added|lost|changed|shared) )?(?:signal|mark) (?:number |#)?([1-9]\d{0,2})(?: (?:over|in) (?:the )?(?:next |previous )?(\d{1,3}) (?:candles?|bars?))?$/.exec(words);
    if(ask)return {before:ask[1]==='before',group:ask[2],n:+ask[3],length:+(ask[4]||5)};
    const span=/^(?:what about|show me|what happened) (?:the )?(?:(next|previous) )?(\d{1,3}) (?:candles?|bars?)(?: (before|after|later|earlier))?$/.exec(words);
    if(span&&(span[1]||span[3])&&!(span[1]&&span[3]))return {before:/^(?:previous|before|earlier)$/.test(span[1]||span[3]),length:+span[2]};
    if(/^(?:what happened next|what happened after (?:that|it|that candle)|what followed that signal)$/.test(q))return {before:false,length:5};
    if(/^(?:what led up to (?:it|that|that signal)|what happened before (?:that|it|that candle))$/.test(q))return {before:true,length:5};
    return null;
  }
  function candleContext(env,prior,query){
    const r=prior.record;
    if(!r.key)return say(false,'This comparison has no verified candle sample.');
    if(query.length<1||query.length>100)return say(false,'Choose between 1 and 100 closed candles.');
    const rows=comparisonRows(env);
    if(rowKey(rows)!==r.key)return say(false,'The candles changed. Repeat the comparison before inspecting other dates.');
    let point=r.focus;
    if(query.n){
      if(!r.flags)return say(false,'These are value plots. Compare a plot first.');
      const group=query.group||r.lastGroup||'changed',hits=signalIndices(r,group);
      if(query.n>hits.length)return say(false,'There are only '+hits.length+' '+group+' marks here.');
      point={n:query.n,group,i:hits[query.n-1]};
    }
    if(!point)return say(false,'Choose a numbered signal or compare a plot first.');
    const {i}=point,b=rows[i],side=query.before?'before':'after';
    const segment=query.before?rows.slice(Math.max(0,i-query.length),i):rows.slice(i+1,i+query.length+1);
    const ref=point.plot?'largest change on plot '+point.plot:point.group+' signal '+point.n;
    r.focus=point;
    if(!segment.length)return say(true,'No closed candles '+side+' '+ref+' in the current sample. I did not load anything beyond it.');
    const high=segment.reduce((a,b)=>a.high>=b.high?a:b),low=segment.reduce((a,b)=>a.low<=b.low?a:b);
    const first=segment[0],last=segment.at(-1),from=query.before?first:b,to=query.before?b:last;
    const delta=to.close-from.close;
    return say(true,[r.head+ref+' at '+candleTime(b)+', close '+b.close+'.',
      segment.length+' of '+query.length+' requested candles '+side+' it, from '+candleTime(first)+' to '+candleTime(last)+'.',
      'Close to close '+from.close+' → '+to.close+' ('+(delta>0?'+':'')+Number(delta.toPrecision(10))+').',
      'High '+high.high+' at '+candleTime(high)+'. Low '+low.low+' at '+candleTime(low)+'.',
      'The range excludes the selected candle. Counts use loaded bars, including any gaps in time.'].join('\n'));
  }
  function comparisonNavigation(q){
    const text=q.replace(/^(?:please |saturn )/,'').replace(/\bone\b/g,'1');
    if(/^(?:restore (?:my |the )?(?:original |previous )?chart view|go back to (?:my |the )?(?:original |previous )?(?:chart )?view|return to (?:my |the )?original view)$/.test(text))return {restore:true};
    if(/^(?:show (?:me )?that (?:candle|signal|difference|mark) on (?:the |my )?chart|(?:jump|go) to that (?:candle|signal|mark))$/.test(text))return {same:true};
    const relative=/^(?:show (?:me )?|go to |jump to )?(?:the )?(older|newer|next|previous) (?:signal|mark)(?: on (?:the |my )?chart)?$/.exec(text);
    if(relative)return {relative:relative[1]};
    const at=/^(?:show (?:me )?|go to |jump to |focus on |cent(?:re|er) on )(?:the )?(?:(added|new|lost|removed|shared|common|changed) )?(?:signal|mark|marker) (?:number |#)?([1-9]\d{0,2})( on (?:the |my )?chart)?$/.exec(text);
    if(at&&(at[3]||!text.startsWith('show ')))return {group:at[1],n:+at[2]};
    const peak=/^(?:show (?:me )?|go to |jump to )(?:the )?(?:largest|biggest) (?:change|difference) (?:in|on|for) plot ([1-9]\d?)(?: on (?:the |my )?chart)?$/.exec(text);
    if(peak)return {plot:+peak[1]};
    return null;
  }
  function signalIndices(r,group){
    const hits=[];
    for(let i=r.flags.length-1;i>=r.start;i--){
      const v=r.flags[i];
      if(group==='changed'?v===1||v===2:v===({lost:1,added:2,shared:3})[group])hits.push(i);
    }
    return hits;
  }
  const validRange=v=>v&&Number.isFinite(v.from)&&Number.isFinite(v.to)&&v.to>v.from;
  const sameRange=(a,b)=>validRange(a)&&validRange(b)&&Math.abs(a.from-b.from)<0.1&&Math.abs(a.to-b.to)<0.1;
  async function locateComparison(env,prior,query,valid){
    const r=prior.record,st=env.chartState?.(),cx=st&&env.drawingChart?.(st),scale=cx?.chart?.timeScale?.();
    if(!scale?.getVisibleLogicalRange||!scale.setVisibleLogicalRange||!cx?.bars)
      return say(false,'This chart cannot navigate to an individual candle.');
    if(!r?.key||!valid()||(!query.restore&&!freshSample(env,r)))return say(false,'The comparison changed. Ask the what-if question again.');
    const current={...scale.getVisibleLogicalRange()},view=r.view;
    if(!validRange(current))return say(false,'Wait for the chart to finish loading.');
    const shown=cx.bars(),zone=cx.TZ||0;
    if(!Array.isArray(shown)||!shown.length)return say(false,'No displayed candles are available.');
    // The time scale may contain extra indicator points. Use the chart’s own
    // mapping when present. Never substitute a nearby candle for an exact hit.
    const find=(time,bars=shown)=>{
      const index=bars.findIndex(b=>b.time-zone===time);
      if(index<0||bars.findIndex((b,i)=>i>index&&b.time-zone===time)>=0)return null;
      if(!scale.timeToCoordinate||!scale.coordinateToLogical)return index;
      const px=scale.timeToCoordinate(time+zone);
      const x=Number.isFinite(px)?scale.coordinateToLogical(px):null;
      return Number.isFinite(x)&&Math.abs(Math.round(x)-x)<0.05?Math.round(x):null;
    };
    const anchor=shown.at(-1).time-zone,base=find(anchor);
    const previousBase=view?.chart===cx.chart?find(view.anchor):null;
    const shift=previousBase==null?null:previousBase-view.base;
    const shifted=v=>({from:v.from+shift,to:v.to+shift});
    const continued=shift!=null&&sameRange(current,shifted(view.after));
    if(query.restore&&!continued)return say(false,'The earlier view is unavailable or you moved the chart. I left the view as it is.');
    if(base==null)return say(false,'I cannot align the current chart with its candle times.');
    let target,point,description,index,time,synthetic=false;
    if(query.restore)target=shifted(view.before);
    else{
      const rows=comparisonRows(env);
      if(query.same){
        if(!r.focus)return say(false,'Explain a signal or compare a plot first.');
        point=r.focus;
      }else if(query.plot){
        const info=explainSample(env,prior,{plot:query.plot});
        if(!info.ok||r.focus?.plot!==query.plot)return say(false,'There is no confirmed difference for that plot.');
        point=r.focus;
      }else{
        if(!r.flags)return say(false,'Choose a value plot to compare. This indicator has no signal markers.');
        if(query.relative&&!r.focus?.n)return say(false,'Pick a numbered signal first. The list runs from newest to oldest.');
        const group=query.relative?r.focus.group:({new:'added',removed:'lost',common:'shared'})[query.group]||query.group||r.lastGroup||'changed';
        const hits=signalIndices(r,group);
        const n=query.relative?r.focus.n+(/^(next|older)$/.test(query.relative)?1:-1):query.n;
        if(!hits.length||n<1||n>hits.length)return say(false,'There are '+hits.length+' '+group+' marks in the comparison. Nothing moved.');
        point={n,group,i:hits[n-1]};
      }
      const b=rows[point.i];
      time=b.time;index=find(time);
      if(index==null)return say(false,'The chart does not show that exact candle. I left the view unchanged.');
      const displayed=shown.find(x=>x.time-zone===time);
      synthetic=['open','high','low','close'].some(field=>displayed[field]!==b[field]);
      const width=current.to-current.from;
      target={from:index-width/2,to:index+width/2};
      description=(point.plot?'Largest change on plot '+point.plot:point.group+' signal '+point.n)+' — '+candleTime(b)+' · close '+b.close+'.';
    }
    if(!valid())return say(false,'The comparison changed before navigation.');
    scale.setVisibleLogicalRange(target);
    if(typeof requestAnimationFrame==='function')await new Promise(resolve=>{
      const timer=setTimeout(resolve,150);
      requestAnimationFrame(()=>{clearTimeout(timer);resolve();});
    });
    if(!valid()||env.drawingChart?.(env.chartState?.())?.chart!==cx.chart)return say(false,'The chart changed during navigation. Check the active panel.');
    const after=scale.getVisibleLogicalRange(),updated=cx.bars(),newBase=find(anchor,updated);
    if(!validRange(after)||newBase==null||zone!==(cx.TZ||0))return say(false,'I could not verify the visible range.');
    // Approaching the left edge may prepend older bars during the chart redraw.
    const rebase=v=>({from:v.from+(newBase-base),to:v.to+(newBase-base)});
    if(query.restore){
      if(!sameRange(after,rebase(target)))return say(false,'The chart adjusted the range. I could not confirm an exact restore.');
      r.view=null;
      return say(true,'Restored your original chart view. The indicator preview is unchanged.');
    }
    r.view={chart:cx.chart,anchor,base:newBase,before:rebase(continued?shifted(view.before):current),after:{from:after.from,to:after.to}};
    index=find(time,updated);
    if(index==null||index<after.from||index>after.to||!freshSample(env,r))return say(false,'I could not verify the target candle. Say “restore my chart view” to go back.');
    r.focus=point;
    return say(true,'In view — '+description+(synthetic?' The displayed bar differs from the raw candle used for this comparison.':'')+
      ' No indicator applied. Say “restore my chart view” to go back.');
  }
  function explainSample(env,prior,query){
    const r=prior.record;
    if(!r?.key)return say(false,'I only compared formulas. I have no confirmed candle sample for those settings.');
    const rows=comparisonRows(env);
    if(rowKey(rows)!==r.key)return say(false,'The closed candles changed. Ask the what-if question again for a fresh comparison.');
    const first=r.start,head=r.head+'candle open times in UTC';
    if(query.range)return say(true,head+'\n'+(rows.length-first)+' comparable candles from '+candleTime(rows[first])+' to '+candleTime(rows.at(-1))+'. I used '+first+' earlier candles for calculation windows.');
    if(query.plot){
      r.focus=null;
      const pair=r.series?.[query.plot-1];
      if(!pair)return say(false,'Choose a numbered value plot from this comparison.');
      let peak=null,count=0;
      for(let i=first;i<rows.length;i++){
        const a=pair[0][i],b=pair[1][i];
        if(!Number.isFinite(a)||!Number.isFinite(b))continue;
        count++;
        const gap=Math.abs(b-a);
        if(!peak||gap>=peak.gap)peak={i,a,b,gap};
      }
      if(!count)return say(false,'No matching numeric values for that plot.');
      if(peak.gap>0)r.focus={plot:query.plot,i:peak.i};
      return say(true,head+'\nPlot '+query.plot+' over '+count+' numeric pairs. '+(peak.gap===0?'All matched.':
        'Largest absolute difference '+Number(peak.gap.toPrecision(10))+' at '+candleTime(rows[peak.i])+' ('+peak.a+' → '+peak.b+').'));
    }
    if(!r.flags)return say(false,'These are value plots. Ask “compare plot 1” to find its biggest change.');
    if(query.page&&!r.lastGroup)return say(false,'Choose a list first, for example “show changed signals”.');
    const group=({new:'added',gained:'added',removed:'lost',common:'shared'})[query.group]||query.group||r.lastGroup||'changed';
    const hits=signalIndices(r,group);
    if(r.outcomes&&r.outcomes.group!==group)delete r.outcomes;
    r.focus=null;
    const line=i=>['','Lost','Added','Shared'][r.flags[i]]+' — '+candleTime(rows[i])+' · close '+rows[i].close;
    if(!query.why&&!query.page){r.lastGroup=group;r.offset=0;}
    if(!hits.length)return say(true,head+'\nNo '+group+' marks in this sample.');
    if(!query.why){
      const end=Math.floor((hits.length-1)/10)*10;
      const offset=query.page?({first:0,last:end,next:r.offset+10,older:r.offset+10,previous:r.offset-10,newer:r.offset-10})[query.page]:0;
      if(offset<0||offset>end)return say(false,'No '+(offset<0?'newer':'older')+' '+group+' marks in this sample.');
      r.offset=offset;
      return say(true,[head,hits.length+' '+group+' marks. Showing '+(offset+1)+'–'+Math.min(offset+10,hits.length)+', newest first.',
        ...hits.slice(offset,offset+10).map((i,j)=>(offset+j+1)+'. '+line(i)),
        'Ask “explain signal '+(offset+1)+'” or “show signal '+(offset+1)+' on the chart”.'+(offset<end?' Say “next signals” for older marks.':'')].join('\n'));
    }
    if(query.n>hits.length)return say(false,'Choose a '+group+' signal from 1 to '+hits.length+'.');
    const i=hits[query.n-1],b=rows[i];
    r.focus={i,group,n:query.n};
    try{return say(true,[head,line(i),'Open '+b.open+' · high '+b.high+' · low '+b.low,markerReasons(prior,rows,i)].join('\n'));}
    catch{return say(false,'I could not confirm the individual conditions against that mark. Nothing changed.');}
  }
  function sampleDifference(env,draft,alternativeCode,windowSize,fields,record,scope){
    if(!root.MS_SCRIPT?.run)return 'Formula comparison only. The chart calculator is unavailable.';
    try{
      const st=env.chartState?.(),chart=st&&env.drawingChart?.(st);
      if(!chart||st.ready===false||chart.market()!==st.market||chart.interval()!==st.frame)return 'Formula comparison only. Wait for the selected chart to load and try again.';
      const rows=comparisonRows(env);
      const problem=rowProblem(rows,fields);
      if(problem||rows.length<windowSize)return 'Formula comparison only. '+(problem||historyNeeded(rows.length,windowSize));
      const key=rowKey(rows);
      const left=formulaPlots(draft,scope,key,rows,draft.built.code).plots;
      if(!left)return 'Formula comparison only. The original formula could not be calculated.';
      const right=formulaPlots(draft,scope,key,rows,alternativeCode).plots;
      if(!right)return 'Formula comparison only. The alternative formula could not be calculated.';
      const head=String(st.market).toUpperCase()+' '+st.frame+(chart.replay?.()?' replay':'')+' · ';
      Object.assign(record,{key,start:windowSize-1,head,interval:chart.sec?.(),engine:root.MS_SCRIPT,run:root.MS_SCRIPT.run});
      if(draft.spec.cond){
        let shared=0,gained=0,lost=0;
        // Chart plotshape stores a marker at its y-coordinate, null elsewhere.
        record.flags=[];
        for(let i=windowSize-1;i<rows.length;i++){
          const a=marked(left[0].v[i]),b=marked(right[0].v[i]);
          record.flags[i]=(a?1:0)+(b?2:0);
          if(a&&b)shared++;else if(a)lost++;else if(b)gained++;
        }
        return head+(rows.length-windowSize+1)+' closed candles after allowing for both windows. Marks '+(shared+lost)+' → '+(shared+gained)+'. '+shared+' in common, '+gained+' added, '+lost+' lost. These counts do not measure performance.';
      }
      const changes=[];
      record.series=[];
      for(let i=0;i<Math.min(left.length,right.length);i++){
        record.series.push([left[i].v,right[i].v]);
        const a=left[i].v.at(-1),b=right[i].v.at(-1);
        if(Number.isFinite(a)&&Number.isFinite(b)&&a!==b)
          changes.push('Plot '+(i+1)+' — '+a+' → '+b);
      }
      return changes.length?head+'last closed candle from '+rows.length+' loaded bars\n'+changes.join('\n'):head+'No numeric difference confirmed on the last closed candle.';
    }catch{return '';}
  }
  function alternative(q){
    const match=/^(?:what if|what (?:would )?changes? if|how would (?:it|this|the indicator) change if) (?:(?:i|we) )?(.+)$/.exec(q);
    if(!match)return null;
    let cmd=match[1].replace(/^lowered /,'lower ').replace(/^(changed|used|raised) /,v=>v.slice(0,-2)+' ');
    const setting=/^(?:the )?((?:(?:ema|sma|wma|hma|rsi|atr|band|volume|stochastic|k|d) )?(?:length|period|threshold|limit|multiplier|width|smoothing|level)|plot \d+|ema|sma|wma|hma) (?:were|was|is|becomes) (\d+(?:\.\d+)?)$/.exec(cmd);
    if(setting)cmd='change the '+setting[1]+' to '+setting[2];
    if(!/^(?:change|use|set|raise|lower|replace|switch|make) /.test(cmd))return null;
    if(!/\b(?:length|period|threshold|limit|multiplier|width|level|ema|sma|wma|hma|rsi|atr|smoothing|plot|above|below)\b|^\w+ \d+ to \d+$/.test(cmd))return null;
    return cmd;
  }
  function alternativeChart(env){
    const st=env.chartState?.();
    if(!st)return 'offline';
    const chart=env.drawingChart?.(st),replay=!!chart?.replay?.();
    return JSON.stringify([st.ready!==false,st.market,st.frame,st.activeChart,chart?.sec?.(),replay,
      replay?(chart.raw?.()??chart.bars?.())?.at(-1)?.time:null]);
  }
  function compareAlternative(env,s,d,cmd){
    const pair=/\b(ema|sma|wma|hma|rsi|atr) \d+ (?:to|with|for|into) (?:an? )?(ema|sma|wma|hma|rsi|atr) \d+$/.exec(cmd);
    if(pair&&pair[1]!==pair[2])return say(false,'Name the plot number to change both its type and length. The pending preview is unchanged.');
    const x=revise(cmd,d.spec);
    if(!x?.spec)return say(false,(x?.ask||'Name one setting and its proposed value.')+' The pending preview is unchanged.');
    const alternativeCode=build(x.spec).code;
    if(alternativeCode===d.built.code)return say(true,'That gives the same indicator. The pending preview is unchanged.');
    const a=requirements(d.spec),b=requirements(x.spec);
    const record={},chart=alternativeChart(env);
    const sample=sampleDifference(env,d,alternativeCode,Math.max(a.bars,b.bars),new Set([...a.fields,...b.fields]),record,chart);
    s.alternative={draft:d,spec:x.spec,at:env.now(),chart,record};
    return say(true,['Current — '+versionLabel(d),'Alternative — '+versionLabel(x),
      'Calculation window in candles — '+a.bars+' → '+b.bars+'.',
      sample||'Formula comparison only. No difference measured on closed candles.',
      ...(record.key?[record.flags?'Ask “show changed signals” for dates or “what happened after added signals?” for later closes.':'Ask “compare plot 1” for the biggest change.']:[]),
      'The pending preview is unchanged. Say “preview that alternative” to select it before approval.'].join('\n'));
  }
  const plotPalette=['color.orange','color.blue','color.purple','color.green','color.red'];
  const plotColour=(spec,i)=>COLS[spec.plots[i].plotColor]||COLS[spec.color]||plotPalette[i%plotPalette.length];
  // Only an explicit plot reference narrows the answer. "It" still names
  // the whole study, including its longest calculation window.
  // Resolve a correction against the same preview that supplied the explanation.
  // In particular, "make it blue" after a plot question must not recolour all plots.
  function pendingPlotValues(env,draft,ids,alternative){
    try{
      const rows=comparisonRows(env),chart=alternativeChart(env);
      if(chart!==draft.chart||!root.MS_SCRIPT?.run)return 'No readings available on this chart.';
      const requirementsFor=spec=>requirements({...spec,plots:ids.map(i=>spec.plots[i]),levels:[]});
      const current=requirementsFor(draft.spec),next=alternative&&requirementsFor(alternative);
      const needed=Math.max(current.bars,next?.bars||0);
      const problem=rowProblem(rows,new Set([...current.fields,...(next?.fields||[])]));
      if(problem||rows.length<needed)return problem||historyNeeded(rows.length,needed);
      const key=rowKey(rows),read=code=>formulaPlots(draft,chart,key,rows,code).plots;
      const left=read(draft.built.code),right=alternative&&read(build(alternative).code);
      const stamp=new Date(rows.at(-1).time*1000).toISOString().replace('T',' ').replace('.000Z',' UTC');
      const values=ids.map(i=>{
        const a=left?.[i]?.v.at(-1),b=right?.[i]?.v.at(-1);
        if(!Number.isFinite(a)||alternative&&!Number.isFinite(b))return 'Plot '+(i+1)+' has no verified value.';
        return 'Plot '+(i+1)+' — '+a+(alternative?' → '+b+(a===b?' (same on this candle)':''):'');
      });
      return ['Last closed candle opened at '+stamp+' using '+rows.length+' loaded closed candles.',...values].join('\n');
    }catch{return 'I couldn’t verify the plotted values on this chart.';}
  }
  function plotClarification(raw){
    if(raw.length>180||/[\r\n;]/.test(raw))return null;
    const q=raw.trim().toLowerCase().replace(/[?!？.]+$/,'').replace(/\s+/g,' ').replace(/^please /,'');
    if(/^(?:which plots did you mean|repeat the plot choices|what are my plot choices|what was i changing)$/.test(q))return {review:true};
    if(/^(?:cancel|drop|forget) (?:that |the )?plot (?:choice|edit|change)$/.test(q))return {cancel:true};
    if(/^(?:start over with (?:the )?plot choices|show all plot choices)$/.test(q))return {reset:true,trial:/[?？]/.test(raw)};
    const trial=/[?？]/.test(raw);
    if(/^(?:undo (?:the |that )?(?:plot )?filter|go back one (?:plot )?filter)$/.test(q))return {back:true,trial};
    if(/^(?:compare (?:the )?plot choices|show (?:the )?(?:candidate|matching) (?:plot )?values|what are their values)$/.test(q))return {values:true};
    const reference='(?:plot|line) (?:number )?(\\d+|one|two|three|four|five|six|seven|eight|nine|ten)';
    const direct=new RegExp('^(?:(explain|preview|exclude|not|skip|i meant|choose|use|what if i chose|what would change on) (?:the )?)?'+reference+'(?:,? not '+reference+')?$').exec(q);
    if(direct){
      const op=direct[1],id=spokenSettingNumber(direct[2])-1;
      return {id,except:direct[3]?spokenSettingNumber(direct[3])-1:null,explain:op==='explain',
        exclude:['not','skip','exclude'].includes(op),line:/\bline\b/.test(q),trial:trial||['preview','what if i chose','what would change on'].includes(op)};
    }
    const update=/^(?:change (?:the )?pending (?:plot )?(?:edit|change) to|i meant) (red|green|blue|orange|purple|yellow|white|black|grey|gray|(?:ema|sma|wma|hma)(?: \d{1,4})?|\d{1,4})(?: instead(?: of (.+))?)?$/.exec(q);
    if(update)return {update:update[1],old:update[2],trial};
    const m=/^(?:(what if i chose|preview|i meant|choose|use|just|only) )?(?:the )?(?:(shorter|shortest|longer|longest) (?:one|plot|line|period)|(?:one|plot|line) (?:with (?:a )?(?:period|length) (?:of )?|at )(\d{1,4}|[a-z]+(?:[ -][a-z]+){0,3})|(?:one|plot|line) (?:using|based on|from) (?:the )?(open|high|low|close|hl2|hlc3|ohlc4)|(?:the )?(red|green|blue|orange|purple|yellow|white|black|grey|gray|ema|sma|wma|hma|rsi|atr|cci) (?:one|plot|line))$/.exec(q);
    return m&&{order:m[2],period:m[3],src:m[4],kind:m[5],trial:/[?？]/.test(raw)||['preview','what if i chose'].includes(m[1])};
  }
  function resolvePlotChoice(raw,request,s,draft,prev,env){
    const now=env.now(),{spec}=draft,P=spec.plots;
    if(prev.draft!==draft||!(now>=prev.at&&now-prev.at<2*MIN)||draft.chart!==alternativeChart(env))
      return say(false,'The plot choice expired or the chart changed. Repeat the edit. Nothing applied.');
    const original=prev.original||prev.choices;
    const describe=ids=>ids.map(i=>'Plot '+(i+1)+' — '+text(P[i])+' in '+plotColour(spec,i).slice(6)+'.').join('\n');
    const restore=(msg,ok=false,choices=prev.choices,change=prev.change,filters=prev.filters||[])=>{
      if(choices!==prev.choices&&choices.length<prev.choices.length)filters=[...filters,prev.choices];
      s.plotFocus={...prev,original,choices,change,filters};
      return say(ok,msg+' Pending change — '+change+'.\n'+describe(choices)+'\nThe preview is unchanged.');
    };
    if(request.cancel)return /[?？]/.test(raw)?restore('That would drop only the pending choice.',true):
      say(true,'Dropped the pending plot choice. The indicator preview is unchanged.');
    if(request.reset&&request.trial)return restore('These are the original choices.\n'+describe(original),true);
    if(request.review||request.reset)return restore('Choose a plot by number or detail.',true,request.reset?original:prev.choices,prev.change,request.reset?[]:prev.filters);
    if(request.back){
      if(!prev.filters?.length)return restore('There is no earlier filter.');
      if(request.trial)return restore('That would bring back these options.\n'+describe(prev.filters.at(-1)),true);
      return restore('Restored the previous choices.',true,prev.filters.at(-1),prev.change,prev.filters.slice(0,-1));
    }
    if(request.values)return restore(pendingPlotValues(env,draft,prev.choices),true);
    if(request.update){
      if(request.old&&request.old!==prev.change)return restore('That was not the pending setting.');
      for(const i of prev.choices){
        const revised=revise('make plot '+(i+1)+' '+request.update,spec);
        if(!revised?.spec)return restore('That setting is unavailable for plot '+(i+1)+'. Choose the target first.');
      }
      if(request.trial)return restore('That would replace '+prev.change+' with '+request.update+' for the eventual choice.',true);
      return restore('Corrected the pending setting. Choose a plot to revise the preview.',true,prev.choices,request.update);
    }
    let ids=prev.choices;
    if(request.id!=null){
      if(spec.levels.length&&request.line)return restore('Specify a plot rather than a flat level.');
      if(!ids.includes(request.id))return restore('That plot is outside the current choices. Say “show all plot choices” to reset the filter.');
      if(request.except!=null&&(!original.includes(request.except)||request.except===request.id||request.exclude))
        return restore('Those references conflict or fall outside the original choices.');
      if(request.explain)return restore(explainDraft('explain plot '+(request.id+1),draft).text,true);
      if(request.exclude){
        if(ids.length===1)return restore('That would leave no choices. Cancel the plot edit or reset the filter.');
        if(request.trial)return restore('That would exclude plot '+(request.id+1)+'.',true);
        return restore('Excluded plot '+(request.id+1)+'. Choose explicitly to revise the preview.',true,ids.filter(i=>i!==request.id));
      }
      ids=[request.id];
    }else if(request.order||request.period){
      if(!ids.every(i=>['ma','rsi','atr','cci'].includes(P[i].k)&&Number.isInteger(P[i].n)))
        return restore('These choices do not all have a single period. Use a plot number.');
      const values=ids.map(i=>P[i].n);
      const n=request.period?spokenSettingNumber(request.period):request.order.startsWith('short')?Math.min(...values):Math.max(...values);
      ids=ids.filter(i=>P[i].n===n);
    }else if(request.src)ids=ids.filter(i=>P[i].src===request.src);
    else if(Object.hasOwn(COLS,request.kind))ids=ids.filter(i=>plotColour(spec,i)===COLS[request.kind]);
    else ids=ids.filter(i=>(P[i].k==='ma'?P[i].type:P[i].k)===request.kind);
    if(!ids.length)return restore('None of those plots matches.');
    if(ids.length>1)return restore('Several plots still match. Name a colour, source or plot number.',false,request.trial?prev.choices:ids);
    const i=ids[0],x=revise('make plot '+(i+1)+' '+prev.change,spec);
    if(!x?.spec)return restore(x?.ask||'That change is unavailable for this plot.');
    if(request.trial){
      const old=plotColour(spec,i).slice(6),next=plotColour(x.spec,i).slice(6);
      const detail=text(P[i])===text(x.spec.plots[i])?
        (old===next?'Already set.':'Colour only — '+old+' → '+next+'. The calculation stays the same.'):
        text(P[i])+' → '+text(x.spec.plots[i])+'.\n'+pendingPlotValues(env,draft,[i],x.spec);
      return restore('Only plot '+(i+1)+' would be selected. '+x.said+'. '+detail,true);
    }
    if(build(x.spec).code===draft.built.code)return say(true,'Plot '+(i+1)+' already has that setting. Preview history is unchanged.');
    return preview(env,{spec:x.spec,past:[...draft.past,snapshot(draft)],replaces:draft.replaces},
      'Changed only '+x.said+'. Nothing applied. Say “undo” to reverse this edit.');
  }
  function focusedRevision(raw,q,s,draft,previous,env){
    const {spec}=draft,P=spec.plots;
    if(spec.cond||spec.bands||!P.length||raw.length>240)return null;
    if(previous?.change&&(YES.test(q)||new RegExp('^(?:the )?'+ordinal+'(?: one)?$').test(q)))return ()=>{
      if(previous.draft!==draft||env.now()<previous.at||env.now()-previous.at>=2*MIN)
        return say(false,'That choice expired. Repeat the edit. Nothing applied.');
      s.plotFocus=previous;
      return say(false,'Name the preview plot first: '+previous.choices.map(i=>'plot '+(i+1)).join(' or ')+'. Nothing applied.');
    };
    const reply=previous?.change&&new RegExp('^'+plotRef+'$').exec(q);
    const cmd=String(raw).toLowerCase().trim().replace(/[.!?]+$/,'').replace(/\s+/g,' ')
      .replace(/^(?:(?:sorry|no|wait|actually|saturn|please)[, ]+)+/,'').replace(/,? please$/,'');
    const change=/^(make|set|change|switch|colou?r) (?:the )?(it|(?:that|this|other|next|previous|red|green|blue|orange|purple|yellow|white|black|gr[ae]y|(?:ema|sma|hma|wma|rsi|atr|cci)(?: \d+)?) (?:plot|line|one)) (?:to |in )?(.+)$/.exec(cmd);
    const meant=/^i (?:meant|mean) (.+?) for (?:the )?((?:that|this|other|next|previous) (?:plot|line|one))$/.exec(cmd);
    if(!reply&&!change&&!meant)return null;
    const ref=change?.[2]||meant?.[2];
    if(ref==='it'&&!previous)return null;
    return ()=>{
      const fail=msg=>say(false,msg+' The preview is unchanged.');
      if(draft.chart!==alternativeChart(env))return fail('Return to the original chart first.');
      if(/[?;\r\n]/.test(raw))return fail('State the change directly and approve separately.');
      const at=env.now(),valid=previous?.draft===draft&&at>=previous.at&&at-previous.at<2*MIN;
      let ids=[],choice=previous?.change;
      if(reply){
        if(!valid)return fail('That choice expired. Repeat the edit.');
        const i=plotIndex(reply[1],P.length);
        if(!previous.choices.includes(i)||spec.levels.length&&/\bline\b/.test(q)){
          s.plotFocus=previous;
          return fail('Choose a matching plot number from '+previous.choices.map(j=>j+1).join(', ')+'.');
        }
        ids=[i];
      }else{
        const [name,period]=ref.split(' ');
        if(spec.levels.length&&/\bline\b/.test(ref))return fail('Specify a plot instead of a flat level.');
        if(Object.hasOwn(COLS,name))P.forEach((_,i)=>{if(plotColour(spec,i)===COLS[name])ids.push(i);});
        else if(/^(ema|sma|hma|wma|rsi|atr|cci)$/.test(name))
          P.forEach((p,i)=>{if((p.k==='ma'?p.type:p.k)===name&&(!/^\d+$/.test(period)||p.n===+period))ids.push(i);});
        else{
          if(!valid||previous.index==null)return fail('Choose a plot by number first.');
          const i=previous.index;
          ids=name==='other'?P.map((_,j)=>j).filter(j=>j!==i):[i+(name==='next'?1:name==='previous'?-1:0)];
        }
        const detail=(change?.[3]||meant[1]).replace(/ instead$/,'');
        const length=/^(?:(?:length|period) (?:to |at )?)?(.+)$/.exec(detail);
        const average=/^(?:an? )?(ema|sma|hma|wma)(?: (.+))?$/.exec(detail);
        const n=spokenSettingNumber(average?.[2]||length[1]);
        if(Object.hasOwn(COLS,detail))choice=detail;
        else if(/^colou?r$/.test(change?.[1]))return fail('Name one colour.');
        else if(average&&!average[2])choice=average[1];
        else if(Number.isInteger(n))choice=(average?average[1]+' ':'')+n;
        else return fail('Specify one length, moving average type or colour.');
      }
      if(!ids.length||ids.some(i=>!P[i]))return fail('No matching plot. Say “list plots” to review the preview.');
      if(ids.length>1){
        s.plotFocus={draft,at,choices:ids,change:choice};
        return fail('Which plot should change to '+choice+'? Reply with its plot number, colour or source. Say “compare the plot choices” for values or “preview plot '+(ids[0]+1)+'” to see the effect.\n'+ids.map(i=>(i+1)+'. '+text(P[i])+' in '+plotColour(spec,i).slice(6)).join('\n'));
      }
      const i=ids[0],x=revise('make plot '+(i+1)+' '+choice,spec);
      if(!x?.spec)return fail(x?.ask||'Specify a different setting.');
      if(build(x.spec).code===draft.built.code)return say(true,'Plot '+(i+1)+' already has that setting. Preview history is unchanged.');
      return preview(env,{spec:x.spec,past:[...draft.past,snapshot(draft)],replaces:draft.replaces},
        'Changed only '+x.said+'. Nothing applied. Say “undo” to reverse this edit.');
    };
  }
  // Compare two lines of one preview on exactly the same completed candles.
  // Keep formula revisions separate from the short-lived chart reading.
  function squeezeRequest(q){
    const review=/^(?:review|check|analyse|analyze|show) (?:the )?(?:squeeze|channel containment)(?: history)?(?: over (?:the last )?(\d+) (?:bars?|candles?))?$/.exec(q);
    if(review)return {start:true,window:review[1]?+review[1]:null};
    if(/^(?:list|show|summarize|summarise) (?:the )?squeeze runs$/.test(q))return {runs:'list'};
    const run=/^(?:show (?:me )?(?:the )?)?(first|last|latest|next|previous|longest|shortest) (completed? )?squeeze run$/.exec(q);
    if(run)return {runs:run[1],complete:!!run[2]};
    const number=/^(?:show (?:me )?)?squeeze run (\d+)$/.exec(q);
    if(number)return {runs:'number',number:+number[1]};
    const compare=/^compare squeeze runs (\d+) (?:and|with|vs) (\d+)$/.exec(q);
    if(compare)return {runs:'compare',a:+compare[1],b:+compare[2]};
    const boundary=/^(?:show )?(?:the )?(entry|release|first candle|last candle|tightest candle) of (?:that|this|the selected) run$/.exec(q);
    if(boundary)return {runs:'boundary',edge:boundary[1]};
    const pick=/^(?:show (?:me )?(?:the )?)?(first|last|latest|next|previous) (?:squeeze |channel )?(entry|release|touching candle|inside candle|outside candle|matching candle|failed candle)$/.exec(q);
    if(pick)return {move:pick[1],filter:pick[2]};
    if(/^(?:explain (?:that|the selected) (?:squeeze|release|channel reading)|which edge failed|what changed at that edge)$/.test(q))return {trace:true};
    if(/^(?:preview|build|make) (?:the |a )?(?:squeeze|channel) (?:margins|clearances)$/.test(q))return {plot:true};
    if(/^(?:show (?:the )?)?(tightest|widest) squeeze$/.test(q))return {rank:q.includes('tightest')?'tightest':'widest'};
    return null;
  }
  function squeezeRuns(points,rows,focus,request,scope){
    const runs=[];
    for(const p of points){
      if(p.release)runs.at(-1).release=p;
      if(!p.inside)continue;
      if(!p.prev?.inside)runs.push({id:runs.length+1,first:p,tight:p});
      const r=runs.at(-1);
      r.last=p;
      r.n=p.i-r.first.i+1;
      if(p.width<r.tight.width)r.tight=p;
    }
    if(!runs.length)return say(false,'No inside candles in this review. There are no squeeze runs.');
    const complete=r=>r.first.entry&&!!r.release;
    const fmt=n=>Number(n.toPrecision(10));
    const describe=r=>[
      'Run '+r.id+' • '+r.n+' observed '+(r.n===1?'candle':'candles')+' • '+candleTime(rows[r.first.i])+' to '+candleTime(rows[r.last.i])+'.',
      (r.first.entry?'Confirmed entry':'Start unknown')+', '+(r.release?'release at '+candleTime(rows[r.release.i]):'release unknown')+'.',
      'Bollinger width in price units • '+fmt(r.first.width)+' to '+fmt(r.last.width)+', minimum '+fmt(r.tight.width)+' at '+candleTime(rows[r.tight.i])+'.'
    ].join('\n');
    const summary=runs.length+' squeeze runs, '+runs.filter(complete).length+' with confirmed entry and release. Counts exclude the release candle.';
    const missing=()=>say(false,'No such run in this review. Selection unchanged. Try “list squeeze runs”.');
    if(request.runs==='list')return say(true,[summary,...runs.slice(0,4).map(describe),
      runs.length>4?'Showing the first four. Ask for a run by number.':'','Try “longest complete squeeze run” or “compare squeeze runs 1 and 2”.',scope].filter(Boolean).join('\n'));
    if(request.runs==='compare'){
      const a=runs[request.a-1],b=runs[request.b-1];
      if(!a||!b)return missing();
      if(a===b)return say(false,'Choose two different squeeze runs.');
      const diff=b.n-a.n;
      return say(true,[describe(a),describe(b),'Run '+b.id+' versus run '+a.id+' • '+(diff===0?'equal observed lengths':Math.abs(diff)+(diff>0?' more':' fewer')+' observed '+(Math.abs(diff)===1?'candle':'candles'))+'.',
        complete(a)&&complete(b)?'Both runs are complete.':'At least one boundary is unknown. Actual lengths may differ.',scope].join('\n'));
    }
    const list=request.complete?runs.filter(complete):runs;
    const here=runs.find(r=>r.first.i<=focus.index&&focus.index<=(r.release||r.last).i);
    let selected;
    switch(request.runs){
      case 'boundary':{
        if(!here)return say(false,'Select a squeeze run first.');
        const point=({'entry':here.first.entry&&here.first,'release':here.release,'first candle':here.first,'last candle':here.last,'tightest candle':here.tight})[request.edge];
        if(!point)return say(false,'No confirmed '+request.edge+' for this run. Selection unchanged.');
        focus.index=point.i;
        return null;
      }
      case 'number':selected=runs[request.number-1];break;
      case 'first':selected=list[0];break;
      case 'next':selected=list.find(r=>r.first.i>(focus.index??-1));break;
      case 'previous':selected=list.findLast(r=>r.last.i<(here?.first.i??focus.index??rows.length));break;
      case 'longest':case 'shortest':
        for(const r of list)if(!selected||(request.runs==='longest'?r.n>selected.n:r.n<selected.n))selected=r;
        break;
      default:selected=list.at(-1);
    }
    if(!selected)return missing();
    focus.index=selected.last.i;
    return say(true,[summary,describe(selected),'Selected the last inside candle. Try “show the release of that run” or “tightest candle of that run”.',
      /^(longest|shortest)$/.test(request.runs)?'Ranked by observed candle count. Earliest tie shown.':'',scope].filter(Boolean).join('\n'));
  }
  function reviewSqueeze(env,s,d,request,prior,question){
    const fail=msg=>say(false,msg),now=env.now(),settings=containmentSettings(d.spec);
    if(!settings)return fail('Start with a Bollinger inside Keltner condition.');
    const [upper,lower]=d.spec.cond.list;
    const margins=[{k:'op',op:'sub',a:upper.b,b:upper.a},{k:'op',op:'sub',a:lower.a,b:lower.b}];
    const explanation='Plot 1 measures upper Keltner minus upper Bollinger. Plot 2 measures lower Bollinger minus lower Keltner. Positive means inside, zero means touching, negative means outside.';
    if(request.plot){
      if(question)return say(true,explanation+' I would preview the two margins with a zero line. The original is unchanged.');
      if(unresolvedPair.has(d))return fail('Resolve the pending period correction first.');
      const spec=check({plots:margins,cond:null,bands:null,levels:[0],hist:false,pane:true,color:null});
      return preview(env,{spec,past:[...d.past,snapshot(d)],replaces:d.replaces},explanation+' Say “undo” to restore the channel condition. Nothing applied.');
    }
    const chart=alternativeChart(env);
    if(chart==='offline'||chart!==d.chart)return fail('Return to the chart used for the squeeze preview.');
    if(!request.start&&(!prior||prior.draft!==d||now<prior.at||now-prior.at>=2*MIN))return fail('Review the squeeze again. Readings last two minutes.');
    const rows=comparisonRows(env),key=rowKey(rows),engine=root.MS_SCRIPT;
    if(!request.start&&(prior.key!==key||engine!==prior.engine||engine?.run!==prior.run))return fail('The chart sample changed. Review the squeeze again.');
    const window=request.start?request.window:prior.window;
    if(window!=null&&!(window>=1&&window<=500))return fail('Choose 1 to 500 closed candles.');
    const {bars,fields}=requirements(d.spec),problem=rowProblem(rows,new Set(fields));
    if(problem)return fail(problem);
    const needed=bars+(window??1)-1;
    if(rows.length<needed)return fail(historyNeeded(rows.length,needed));
    const edges=[upper.a,upper.b,lower.a,lower.b];
    const code=build({plots:edges,levels:[],hist:false,pane:false}).code;
    const {plots}=formulaPlots(d,chart,key,rows,code);
    if(plots?.length!==4)return fail('I could not evaluate all four channel edges.');
    const sec=env.drawingChart(env.chartState()).sec(),points=[];
    const insideMode=settings.mode==='inclusive',start=window?rows.length-window:bars-1;
    let missing=0,gaps=0;
    for(let i=start;i<rows.length;i++){
      const [bu,ku,bl,kl]=plots.map(x=>x.v[i]),u=ku-bu,l=bl-kl;
      if(![bu,ku,bl,kl,u,l].every(Number.isFinite)){missing++;continue;}
      const strict=u>0&&l>0,touch=u===0||l===0,outside=u<0||l<0;
      const inside=insideMode?!outside:strict;
      const match=settings.mode==='both'?u<0&&l<0:settings.mode==='outside'?outside:inside;
      const last=points.at(-1),adjacent=last&&last.i===i-1;
      const prev=adjacent&&rows[i].time-rows[i-1].time===sec?last:null;
      if(adjacent&&!prev)gaps++;
      points.push({i,bu,ku,bl,kl,u,l,strict,inside,touch,outside,match,entry:!!prev&&!prev.inside&&inside,
        release:!!prev&&prev.inside&&!inside,prev,width:bu-bl});
    }
    if(!points.length)return fail('No complete channel readings in this window.');
    const focus=s.squeezeReview={draft:d,key,engine,run:engine.run,window,at:request.start?now:prior.at,index:request.start?undefined:prior.index};
    const count=k=>points.filter(p=>p[k]).length;
    const title=points.length+' complete readings • '+count('match')+' met the preview rule ('+settings.mode+').';
    const scope='Squeeze transitions use '+(insideMode?'inside or touching':'strict containment')+'. No transition across missing readings or gaps. No breakout direction inferred.';
    if(request.start)return say(true,[title,count('strict')+' strictly inside, '+count('outside')+' outside on either edge, '+count('touch')+' touching at least one edge. Touches may overlap outside readings.',
      count('entry')+' entries, '+count('release')+' releases. '+missing+' missing readings, '+gaps+' time gaps.',scope,
      'Try “list squeeze runs”, “first squeeze release”, “latest matching candle”, “tightest squeeze” or “preview squeeze margins”.'].join('\n'));
    if(request.runs){
      const result=squeezeRuns(points,rows,focus,request,scope);
      if(result)return result;
    }
    let point;
    if(request.rank){
      for(const p of points)if(p.inside&&(!point||(request.rank==='tightest'?p.width<point.width:p.width>point.width)))point=p;
    }else if(request.trace||request.runs==='boundary')point=points.find(p=>p.i===focus.index);
    else{
      const list=points.filter(p=>({'entry':p.entry,'release':p.release,'inside candle':p.inside,'outside candle':p.outside,
        'touching candle':p.touch,'matching candle':p.match,'failed candle':!p.match})[request.filter]);
      point=request.move==='first'?list[0]:request.move==='next'?list.find(p=>p.i>(focus.index??-1)):
        request.move==='previous'?list.findLast(p=>p.i<(focus.index??rows.length)):list.at(-1);
    }
    if(!point)return fail('No matching reading there. Selection unchanged. Try “latest matching candle”.');
    focus.index=point.i;
    const fmt=x=>Number(x.toPrecision(10));
    const describe=p=>candleTime(rows[p.i])+' • upper clearance '+fmt(p.u)+', lower clearance '+fmt(p.l)+'.';
    const edge=(name,b,k,clear)=>name+' • Bollinger '+fmt(b)+', Keltner '+fmt(k)+' • '+(clear===0?'touching':clear>0?'inside':'outside')+'.';
    return say(true,[title,'Candle '+(point.i-start+1)+' • '+(point.match?'matched':'did not match')+(point.entry?' • squeeze entry':point.release?' • squeeze release':'')+'.',
      point.prev?'Previous • '+describe(point.prev):'No adjacent reading in this window.','Selected • '+describe(point),
      edge('Upper',point.bu,point.ku,point.u),edge('Lower',point.bl,point.kl,point.l),
      request.rank?'Ranked by Bollinger width within the channel • '+fmt(point.width)+' price units. Earliest tie shown.':'',scope].filter(Boolean).join('\n'));
  }
  function jointDrawing(q){
    const target='(?:(?:the |this |that )?(selected|first|longest|shortest|last|latest|current|next|previous)? ?(?:joint|combined|matching) (?:run|streak))';
    const match=new RegExp('^(?:preview )?(?:box|mark|highlight|draw a box around) '+target+'(?: (?:using |by )?(bodies|wicks))?$').exec(q);
    if(match)return {mark:match[2]==='bodies'?'bodies':'wicks',move:match[1]==='selected'?null:match[1]};
    const detail=new RegExp('^(?:preview )?(?:mark|draw|box|connect) (?:the )?(high and low|high|low|midpoint|first candle|last candle|first miss|closing prices|highs|lows) (of|after|in|for) '+target+'$').exec(q);
    if(detail&&(detail[2]==='after'&&detail[1]!=='first miss'||
      q.replace(/^preview /,'').startsWith('connect ')&&!['closing prices','highs','lows'].includes(detail[1])||
      q.replace(/^preview /,'').startsWith('box ')&&!['first candle','last candle','first miss'].includes(detail[1])))return null;
    if(detail)return {mark:detail[1],move:detail[3]==='selected'?null:detail[3]};
    return null;
  }
  function jointDecision(q){
    if(/^(?:cancel|discard|drop|no)(?: (?:the )?(?:signal |joint )?drawing)?$/.test(q))return 'cancel';
    if(/^(?:show|repeat|review) (?:the )?(?:joint |signal )?drawing preview$/.test(q))return 'review';
    if(YES.test(q)||/^approve (?:the )?(?:joint )?drawing$/.test(q))return 'clarify';
    return null;
  }
  function jointDrawingValid(env,s,drawing,draft,focus){
    try{
      const now=env.now(),state=env.chartState(),cx=env.drawingChart(state);
      return !!(draft&&focus&&s.near&&s.draft===draft&&drawing.bound===focus&&focus.draft===draft&&
        focus.index===drawing.index&&now>=drawing.at&&now-drawing.at<30000&&now>=focus.at&&now-focus.at<2*MIN&&
        now>=draft.at&&now-draft.at<=15*MIN&&state.layout===drawing.layout&&(cx?.TZ||0)===drawing.tz&&
        cx?.replay?.()===false&&cx.visible?.()!==false&&alternativeChart(env)===draft.chart&&
        focus.engine===root.MS_SCRIPT&&focus.run===root.MS_SCRIPT?.run&&rowKey(comparisonRows(env))===focus.key);
    }catch{return false;}
  }
  function jointSketch(rows,r,sec,index,kind,confirmedEnd){
    const part=rows.slice(r.start,r.end+1),first=part[0],last=part.at(-1),add=[];
    const high=Math.max(...part.map(b=>b.high)),low=Math.min(...part.map(b=>b.low));
    let details;
    if(['high','low','high and low','midpoint'].includes(kind)){
      const levels=kind==='high and low'?['high','low']:[kind];
      if(levels.length===2&&high===low)return {error:'The levels coincide. Mark just the high or low.'};
      details=levels.map(field=>{
        const value=field==='high'?high:field==='low'?low:low+(high-low)/2;
        const b=field==='midpoint'?first:part.find(x=>x[field]===value);
        add.push({type:'hr',t1:b.time,p1:value,w:2});
        return field+' ray at '+value+' from '+candleTime(b);
      }).join(', ');
    }else if(['closing prices','highs','lows'].includes(kind)){
      if(part.length<2)return {error:'Use a run with two or more closes to connect its endpoints.'};
      const field=kind==='closing prices'?'close':kind.slice(0,-1);
      add.push({type:'t',t1:first.time,p1:first[field],t2:last.time,p2:last[field],w:2});
      details='First to last '+field+' • '+first[field]+' → '+last[field];
    }else{
      const miss=kind==='first miss',body=kind==='bodies';
      if(miss&&!confirmedEnd)return {error:'No confirmed first miss immediately after that run. I cannot mark across a gap or a missing reading.'};
      const single=miss?rows[r.end+1]:kind==='first candle'?first:kind==='last candle'?last:null;
      const top=single?single.high:body?Math.max(...part.map(b=>Math.max(b.open,b.close))):high;
      const bottom=single?single.low:body?Math.min(...part.map(b=>Math.min(b.open,b.close))):low;
      if(top===bottom)return {error:'That box has no height. Try a wick box or a single price level.'};
      add.push({type:'r',t1:(single||first).time,p1:top,t2:(single||last).time+sec,p2:bottom});
      details=(single?kind+' at '+candleTime(single):body?'Body box':'Wick box')+' • '+bottom+' to '+top;
    }
    return {add,details:'Joint run '+(index+1)+' • '+part.length+' closes, '+candleTime(first)+' through '+candleTime(last)+' UTC opens. '+details};
  }
  function jointConnector(q){
    const text=q.replace(/^preview (?:a )?(line|box) /,'draw a $1 ').replace(/^preview /,'')
      .replace(/\b(?:re-entry|return)\b/g,'reentry').replace(/\b(?:combined|matching) (?:run|streak)\b/g,'joint run');
    const link=/^(connect|draw a line from|draw a box from|measure from) (?:the )?(?:(first|last) (breakout|breakdown|break|reentry|wick breach|recovery|relapse|reversal|event)|((?:this|that|selected) event|there|end of (?:this |that |the )?joint run)) to (?:the )?(first|next|last|latest) (breakout|breakdown|break|reentry|wick breach|recovery|relapse|reversal|event|close|candle)(?: after (?:this |that |the )?joint run)?(?: using (highs|lows|closes|bodies|wicks))?$/.exec(text);
    if(!link)return null;
    const [,verb,ordinal,start,source,which,target,field]=link;
    const mark=verb==='measure from'?null:verb==='draw a box from'?'span':'connector';
    if(field&&(mark==='span'?!['bodies','wicks'].includes(field):['bodies','wicks'].includes(field)))return null;
    return {after:'connector',mark,ordinal,start,source,which,target,field};
  }
  function jointAfterRequest(q){
    const connector=jointConnector(q);
    if(connector)return connector;
    if(/^(?:what happened after|did (?:the )?(?:conditions|plots|rules) recover after|trace (?:the )?recovery after|did price break out after) (?:this |that |the |the selected )?(?:joint|combined|matching) (?:run|streak)$/.test(q))
      return {after:'summary'};
    const event=/^(show|explain|inspect|mark|box|preview a box around) (?:the )?(first|last|previous|next) (breakout|breakdown|break|reentry|re-entry|wick breach|recovery|relapse|reversal|event) (?:after|following) (?:this |that |the )?(?:joint|combined|matching) (?:run|streak)$/.exec(q);
    if(event)return {after:event[3].replace('re-entry','reentry'),which:event[2],mark:/^(?:mark|box|preview)/.test(event[1])?'event':null};
    if(/^(?:show|explain) (?:the )?(?:condition|plot|rule) recoveries after (?:this |that |the )?joint run$/.test(q))return {after:'rules'};
    if(/^(?:which|what) (?:joint )?(?:plot|rule|condition) recovered last$/.test(q))return {after:'rules'};
    return null;
  }
  // Follow only contiguous closes. An unknown plot interrupts evidence of
  // recovery, even when the candle's price itself is available.
  function jointAfter(rows,r,index,rules,adjacent,status,describe,cmd,focus,sec){
    const range=rows.slice(r.start,r.end+1);
    const high=Math.max(...range.map(b=>b.high)),low=Math.min(...range.map(b=>b.low));
    const names={breakout:'close above',breakdown:'close below',reentry:'close back inside',reversal:'opposite-side close',
      'wick breach':'wick outside with body inside',recovery:'all conditions recovered',relapse:'first miss after a match'};
    const items=[],counts={above:0,below:0,inside:0},last=rows.length-1;
    const track=rules.map(()=>({misses:0,returns:0}));
    let end=r.end,stop='',side='inside',all=true,firstReturn=null,outsideSince=null;
    const stamp=i=>candleTime(rows[i]);
    for(let i=r.end+1;i<=last;i++){
      if(!adjacent(i)){stop='time gap';break;}
      const states=rules.map(rule=>status(rule,i));
      if(states.includes('unknown')){stop='missing plot reading';break;}
      end=i;
      const b=rows[i],current=b.close>high?'above':b.close<low?'below':'inside';
      const kinds=[],notes=[];
      counts[current]++;
      if(current!==side){
        if(current==='inside'){
          kinds.push('reentry');
          notes.push((i-outsideSince)+' consecutive outside close'+(i-outsideSince===1?'':'s')+' before return');
          outsideSince=null;
        }else{
          if(side!=='inside')kinds.push('reversal');
          else outsideSince=i;
          kinds.push(current==='above'?'breakout':'breakdown');
        }
      }
      if(current==='inside'&&b.open>=low&&b.open<=high&&(b.high>high||b.low<low)){
        kinds.push('wick breach');
        notes.push(b.high>high&&b.low<low?'both edges, order unknown':b.high>high?'upper edge':'lower edge');
      }
      const met=states.every(x=>x==='met');
      if(met!==all){
        kinds.push(met?'recovery':'relapse');
        if(met&&firstReturn==null)firstReturn=i;
      }
      states.forEach((state,j)=>{
        const t=track[j];
        if(state==='missed'){t.firstMiss??=i;t.misses++;t.open=true;}
        else if(t.open){t.firstReturn??=i;t.lastReturn=i;t.returns++;t.open=false;}
      });
      const missed=states.flatMap((x,j)=>x==='missed'?[j+1]:[]);
      if(kinds.length)items.push({i,kinds,current,notes,missed});
      all=met;side=current;
    }
    const lines=['After joint run '+(index+1)+' • wick range '+low+' to '+high+' • '+(end-r.end)+' consecutive later closes. UTC candle opens.'];
    if(stop)lines.push('Stopped before '+stamp(end+1)+' because of a '+stop+'. Later candles excluded.');
    if(end===r.end){
      if(!stop)lines.push('No later completed candle yet.');
      return {lines,error:cmd.mark||cmd.which?'No confirmed later event.':null};
    }
    lines.push('Closes above '+counts.above+', below '+counts.below+', inside or on the edges '+counts.inside+'.');
    lines.push(firstReturn==null?'No confirmed joint recovery.':'First joint recovery • '+stamp(firstReturn)+' after '+(firstReturn-r.end-1)+' missed close'+(firstReturn-r.end===2?'':'s')+'.');
    lines.push('Last observed • '+stamp(end)+' • '+side+' • '+(all?'all conditions met':'conditions still missing')+
      (outsideSince==null?'':'. Outside for '+(end-outsideSince+1)+' closes')+'.');
    const detail=item=>{
      const b=rows[item.i];
      return item.kinds.map(k=>names[k]).join(' + ')+' • '+describe(item.i)+' • close '+b.close+' ('+item.current+') • high '+b.high+', low '+b.low+
        ' • '+(item.missed.length?'missed conditions '+item.missed.join(', '):'all conditions met')+
        (item.notes.length?' • '+item.notes.join(' • '):'')+'.';
    };
    if(cmd.after==='connector'){
      const has=(item,kind)=>kind==='event'||item.kinds.includes(kind)||kind==='break'&&item.kinds.some(k=>k==='breakout'||k==='breakdown');
      const starts=items.filter(x=>has(x,cmd.start));
      const from=cmd.source?.startsWith('end of ')?{i:r.end}:cmd.source?
        items.find(x=>focus.after?.index===index&&focus.after.i===x.i):cmd.ordinal==='first'?starts[0]:starts.at(-1);
      if(!from)return {lines,error:cmd.source?'Select a confirmed event after this joint run first.':'No confirmed '+cmd.start+' after that run.'};
      // A break and a recovery can share one candle. Their intrabar order is unknown.
      const latest=['last','latest'].includes(cmd.which);
      if(stop&&(latest||cmd.ordinal==='last'))return {lines,error:'Cannot identify the last endpoint across a '+stop+'. Choose a confirmed earlier pair.'};
      const targets=items.filter(x=>x.i>from.i&&has(x,cmd.target));
      const to=['close','candle'].includes(cmd.target)?{i:latest?end:from.i+1}:latest?targets.at(-1):targets[0];
      if(!to||to.i<=from.i||to.i>end)return {lines,error:'No strictly later confirmed '+cmd.target+' before the review stops. Selection unchanged.'};
      const a=rows[from.i],b=rows[to.i],part=rows.slice(from.i,to.i+1);
      const field=cmd.field==='highs'?'high':cmd.field==='lows'?'low':'close';
      const label=x=>x.kinds?x.kinds.map(k=>names[k]).join(' + '):x.i===r.end?'run end':'completed close';
      const difference=b[field]-a[field];
      const details='Joint run '+(index+1)+' • '+label(from)+' at '+stamp(from.i)+' → '+label(to)+' at '+stamp(to.i)+
        ' UTC opens • '+(to.i-from.i)+' intervals • '+field+' '+a[field]+' → '+b[field]+
        ' • change '+(difference>0?'+':'')+Number(difference.toPrecision(12))+'.';
      lines.push(details,'Start • '+describe(from.i),'End • '+describe(to.i));
      if(!cmd.mark)return {lines};
      if(cmd.mark==='span'){
        const body=cmd.field==='bodies',top=Math.max(...part.map(x=>body?Math.max(x.open,x.close):x.high)),
          bottom=Math.min(...part.map(x=>body?Math.min(x.open,x.close):x.low));
        if(!(top>bottom))return {lines,error:'The selected span has no height. Try a wick box or a line.'};
        return {lines,sketch:{details:details+' '+(body?'Body':'Wick')+' range '+bottom+' to '+top+' across '+part.length+' candles.',
          add:[{type:'r',t1:a.time,p1:top,t2:b.time+sec,p2:bottom}]}};
      }
      return {lines,sketch:{details,add:[{type:'t',t1:a.time,p1:a[field],t2:b.time,p2:b[field],w:2}]}};
    }
    if(cmd.after==='rules'){
      track.forEach((t,j)=>lines.push('Condition '+(j+1)+' • '+t.misses+' misses, '+t.returns+' recoveries'+
        (t.firstMiss==null?' • held throughout':' • first miss '+stamp(t.firstMiss))+
        (t.firstReturn==null?'':' • first return '+stamp(t.firstReturn)+', last return '+stamp(t.lastReturn))+(t.open?' • still unmet':'')+'.'));
      const latest=Math.max(...track.map(t=>t.lastReturn??-1));
      if(latest>=0)lines.push('Latest individual recovery • condition '+track.flatMap((t,j)=>t.lastReturn===latest?[j+1]:[]).join(', ')+' at '+stamp(latest)+'.');
    }else if(cmd.after==='summary'){
      const firstBreak=items.find(x=>x.kinds.some(k=>k==='breakout'||k==='breakdown'));
      const firstBack=items.find(x=>x.kinds.includes('reentry'));
      lines.push(firstBreak?detail(firstBreak):'No close beyond either wick edge.');
      if(firstBack)lines.push(detail(firstBack));
      lines.push('Wick-only breaches • '+items.filter(x=>x.kinds.includes('wick breach')).length+'. Try “show the first event after that joint run”.');
    }else{
      const matches=items.filter(x=>cmd.after==='event'||x.kinds.includes(cmd.after)||cmd.after==='break'&&x.kinds.some(k=>k==='breakout'||k==='breakdown'));
      const cursor=focus.after?.index===index?focus.after.i:null;
      const item=cmd.which==='first'?matches[0]:cmd.which==='last'?matches.at(-1):
        cmd.which==='previous'?matches.findLast(x=>x.i<(cursor??end+1)):matches.find(x=>x.i>(cursor??r.end));
      if(!item)return {lines,error:'No '+cmd.which+' '+cmd.after+' within the confirmed sample. Selection unchanged.'};
      lines.push('Event '+(matches.indexOf(item)+1)+' of '+matches.length+' • '+detail(item));
      return {lines,item};
    }
    return {lines};
  }
  function plotBoundQuestion(q,prior){
    if(/\b(?:and|while)\b/.test(q)){
      const pair=/^(?:when (?:did|were|was)|how often (?:did|were|was)|check|review|find)? ?(.+?)(?: (?:over|in) (?:the )?(?:last )?(one|\d+) (?:bars?|candles?|closes?))?$/.exec(q);
      const clause=new RegExp('^'+plotRef+' (?:(?:is|was|stayed|held) )?(above|below|at least|at most|>=|<=|>|<) (-?\\d+(?:\\.\\d+)?)$');
      const parts=pair?.[1].split(/ (?:and|while) /).map(part=>clause.exec(part));
      if(parts?.length>=2&&parts.length<=4&&parts.every(Boolean))
        return {ref:parts[0][1],joint:parts.map(([,ref,op,x])=>({ref,op,value:Number(x)})),window:pair[2]==='one'?1:pair[2]?+pair[2]:null};
    }
    if(prior?.request?.joint){
      const after=jointAfterRequest(q);
      if(after)return after;
      const drawing=jointDrawing(q);
      if(drawing)return drawing;
      if(/^(?:when did (?:they|both|all(?: my)? conditions) last match|what changed since the last match|why (?:did|didn't) they (?:stop matching|match))$/.test(q))return {move:'last'};
      if(/^(?:what changed since then|which (?:condition|plot) (?:failed|broke first)|why did that joint run end)$/.test(q))return {trace:true};
      const step=/^(?:show |explain )?(?:the )?(first|last|latest|previous|next|longest|shortest|current) (?:joint|combined|matching) (?:run|match|streak)$/.exec(q);
      if(step)return {move:step[1]};
      const trial=/^what if (?:the )?(?:threshold|condition) (one|\d+) (?:was|were|used) (-?\d+(?:\.\d+)?)$/.exec(q);
      if(trial)return {trial:Number(trial[2]),condition:trial[1]==='one'?0:Number(trial[1])-1};
    }
    const m=new RegExp('^(?:when did |when was |how long was |how often was |check |review )?'+plotRef+' (?:cross |stay |hold )?(above|below|at least|at most|>=|<=|>|<) (-?\\d+(?:\\.\\d+)?)(?: (?:over|in) (?:the )?(?:last )?(one|\\d+) (?:bars?|candles?|closes?))?$').exec(q);
    if(m)return {ref:m[1],op:m[2],value:+m[3],window:m[4]==='one'?1:m[4]?+m[4]:null};
    if(!prior)return null;
    const nav=/^(?:show |explain )?(?:the )?(first|last|latest|previous|next|longest|shortest|current) (?:plot )?threshold (?:run|cross|streak)$/.exec(q);
    if(nav)return {move:nav[1],cross:q.endsWith('cross')};
    if(/^(?:why did (?:that|the) threshold run end|trace that threshold run|how far did it go past the threshold)$/.test(q))return {trace:true};
    const change=/^(?:what if|try|check) (?:the )?(?:plot )?threshold (?:was |were |at )?(-?\d+(?:\.\d+)?)$/.exec(q);
    if(change)return {trial:+change[1]};
    return null;
  }
  function plotBoundReview(env,s,d,cmd,prior){
    const fail=msg=>say(false,msg),now=env.now(),chart=alternativeChart(env),engine=root.MS_SCRIPT;
    if(chart!==d.chart||chart==='offline')return fail('Return to the original indicator chart.');
    if(!cmd.ref&&(prior.draft!==d||now<prior.at||now-prior.at>=2*MIN))return fail('The threshold review expired. Ask about the plot again.');
    const rows=comparisonRows(env),key=rowKey(rows),sec=env.drawingChart(env.chartState()).sec();
    if(!cmd.ref&&(prior.key!==key||engine!==prior.engine||engine?.run!==prior.run))
      return fail('The chart sample changed. Ask about the plot threshold again.');
    if(cmd.joint||!cmd.ref&&prior.request.joint)
      return jointPlotReview(s,d,cmd,prior,{rows,key,sec,chart,now,engine,env});
    const request=cmd.ref?cmd:prior.request,{ref,op,window}=request,value=cmd.trial??request.value;
    const plots=d.spec.plots,id=plotIndex(ref,plots.length);
    if(!plots[id]||d.spec.cond||d.spec.bands)return fail('Choose a numbered value plot in the current preview.');
    if(!Number.isFinite(value))return fail('Choose a finite threshold.');
    if(window!=null&&(!Number.isInteger(window)||window<1||window>500))return fail('Choose 1 to 500 closed candles.');
    const {bars,fields}=requirements({...d.spec,plots:[plots[id]]}),problem=rowProblem(rows,new Set(fields));
    if(problem)return fail(problem);
    const need=bars+(window??1)-1;
    if(rows.length<need)return fail(historyNeeded(rows.length,need));
    const v=formulaPlots(d,chart,key,rows,d.built.code).plots?.[id]?.v;
    if(!v)return fail('No values available for this plot.');
    const first=window?rows.length-window:bars-1,last=rows.length-1;
    const up=['above','>','>=','at least'].includes(op),inclusive=['>=','<=','at least','at most'].includes(op);
    const meets=x=>x===value?inclusive:up?x>value:x<value;
    const adjacent=i=>rows[i].time-rows[i-1].time===sec;
    const runs=[],hits=[],fmt=i=>candleTime(rows[i])+' at '+v[i];
    let missing=0,gaps=0;
    for(let i=first;i<=last;i++){
      if(i>first&&!adjacent(i))gaps++;
      if(!Number.isFinite(v[i])){missing++;continue;}
      if(!meets(v[i]))continue;
      hits.push(i);
      const r=runs.at(-1);
      if(r&&r.end===i-1&&adjacent(i)){
        r.end=i;
        if(up?v[i]>v[r.peak]:v[i]<v[r.peak])r.peak=i;
      }else runs.push({start:i,end:i,peak:i,cross:i>=bars&&adjacent(i)&&Number.isFinite(v[i-1])&&!meets(v[i-1])});
    }
    const total=last-first+1-missing;
    if(!total)return fail('No finite values for this plot in that window.');
    const focus=s.plotBound=cmd.ref?{draft:d,request,key,at:now,engine,run:engine.run,index:runs.length-1,count:hits.length}:prior;
    const title='Plot '+(id+1)+' ('+text(plots[id])+') '+op+' '+value+'. ';
    const summary=hits.length+' of '+total+' usable closes matched. '+runs.filter(r=>r.cross).length+' confirmed crossings, '+runs.length+' observed runs. '+missing+' missing values and '+gaps+' time gaps. Latest close '+(!Number.isFinite(v[last])?'unknown':meets(v[last])?'matched':'outside')+'.';
    if(cmd.trial!=null)return say(true,title+summary+' Change in matching closes • '+(hits.length-prior.count)+'. Original threshold unchanged.');
    const size=r=>r.end-r.start+1;
    let index=focus.index;
    if(cmd.move){
      const choices=runs.map((r,i)=>i).filter(i=>!cmd.cross||runs[i].cross);
      index=cmd.move==='first'?choices[0]:cmd.move==='next'?choices.find(i=>i>index):
        cmd.move==='previous'?choices.findLast(i=>i<index):cmd.move==='current'?choices.find(i=>runs[i].end===last):
        /^(longest|shortest)$/.test(cmd.move)?choices.sort((a,b)=>(size(runs[a])-size(runs[b]))*(cmd.move==='longest'?-1:1))[0]:choices.at(-1);
      if(index==null)return fail('No matching threshold '+(cmd.cross?'cross':'run')+' there. Selection unchanged.');
      focus.index=index;
    }
    const r=runs[index];
    if(!r)return say(true,title+summary);
    const next=r.end+1;
    const before=r.cross?'Crossed from '+fmt(r.start-1):r.start===first?'Already matching or unknown at window start':'Start unconfirmed after missing data';
    const after=next>last?'Still matching at the last close':!adjacent(next)||!Number.isFinite(v[next])?'End unknown after missing data':
      (v[next]===value?'Touched threshold':'Left threshold range')+' at '+fmt(next);
    const distance=Math.abs(v[r.peak]-value);
    return say(true,title+summary+'\nRun '+(index+1)+' of '+runs.length+' • '+size(r)+' consecutive closes. '+before+'. First '+fmt(r.start)+'. Last '+fmt(r.end)+'. '+after+'.\nFurthest match • '+fmt(r.peak)+(Number.isFinite(distance)?' • distance '+Number(distance.toPrecision(10)):'')+'. Times are UTC candle opens.');
  }
  function jointPlotReview(s,d,cmd,prior,{rows,key,sec,chart,now,engine,env}){
    const request=cmd.joint?cmd:prior.request,{joint,window}=request,plots=d.spec.plots;
    const fail=msg=>say(false,msg);
    if(!cmd.joint)s.plotBound=prior;
    if(cmd.trial!=null&&(!joint[cmd.condition]||!Number.isFinite(cmd.trial)))
      return fail('Choose a threshold number from 1 to '+joint.length+' and a finite value. Original review unchanged.');
    if(window!=null&&(!Number.isInteger(window)||window<1||window>500))return fail('Choose 1 to 500 closed candles.');
    const rules=joint.map(({ref,op,value},index)=>({
      id:plotIndex(ref,plots.length),op,value:index===cmd.condition?cmd.trial:value,
      up:['above','>','>=','at least'].includes(op),inclusive:['>=','<=','at least','at most'].includes(op)
    }));
    if(d.spec.cond||d.spec.bands||rules.some(r=>!plots[r.id]||!Number.isFinite(r.value)))
      return fail('Use numbered value plots from the current preview and finite thresholds.');
    for(const a of rules)for(const b of rules){
      if(a.id===b.id&&a.up&&!b.up&&(a.value>b.value||a.value===b.value&&!(a.inclusive&&b.inclusive)))
        return fail('Plot '+(a.id+1)+' cannot be '+a.op+' '+a.value+' and '+b.op+' '+b.value+' at the same close.');
    }
    const {bars,fields}=requirements({...d.spec,plots:rules.map(r=>plots[r.id])});
    const problem=rowProblem(rows,new Set(fields));
    if(problem)return fail(problem);
    const need=bars+(window??1)-1;
    if(rows.length<need)return fail(historyNeeded(rows.length,need));
    const values=formulaPlots(d,chart,key,rows,d.built.code).plots;
    if(!values||rules.some(r=>!values[r.id]))return fail('Missing values for one or more selected plots.');
    const first=window?rows.length-window:bars-1,last=rows.length-1;
    const adjacent=i=>rows[i].time-rows[i-1].time===sec;
    const reading=(r,i)=>values[r.id].v[i];
    const status=(r,i)=>{
      const x=reading(r,i);
      if(!Number.isFinite(x))return 'unknown';
      return (x===r.value?r.inclusive:r.up?x>r.value:x<r.value)?'met':'missed';
    };
    const describe=i=>candleTime(rows[i])+' • '+rules.map((r,j)=>(j+1)+' = '+(Number.isFinite(reading(r,i))?reading(r,i):'unavailable')+' ('+status(r,i)+')').join(', ');
    const blockers=i=>rules.flatMap((r,j)=>status(r,i)==='missed'?[j+1]:[]).join(', ');
    const runs=[],solo=rules.map(()=>0);
    let count=0,unknown=0,gaps=0;
    for(let i=first;i<=last;i++){
      if(i>first&&!adjacent(i))gaps++;
      const states=rules.map(r=>status(r,i));
      if(states.includes('unknown')){unknown++;continue;}
      const miss=states.indexOf('missed');
      if(miss>=0){
        if(states.lastIndexOf('missed')===miss)solo[miss]++;
        continue;
      }
      count++;
      const prev=runs.at(-1);
      if(prev&&prev.end===i-1&&adjacent(i))prev.end=i;
      else runs.push({start:i,end:i,cross:i>=bars&&adjacent(i)&&rules.every(r=>status(r,i-1)!=='unknown')&&!!blockers(i-1)});
    }
    const title=rules.map((r,j)=>(j+1)+'. Plot '+(r.id+1)+' ('+text(plots[r.id])+') '+r.op+' '+r.value).join(' • ');
    const summary=[title,count+' of '+(last-first+1-unknown)+' usable closes matched all conditions. '+runs.length+' observed runs, '+unknown+' incomplete closes, '+gaps+' time gaps.',
      'Sole misses by condition • '+solo.map((x,j)=>(j+1)+' = '+x).join(', ')+'.','Latest • '+describe(last)+'.'];
    if(cmd.trial!=null)return say(true,[...summary,'Change in matching closes • '+(count-prior.count)+'. Original review unchanged.'].join('\n'));
    const focus=s.plotBound=cmd.joint?{draft:d,request,key,at:now,engine,run:engine.run,index:runs.length-1,count}:prior;
    if(!runs.length)return say(!cmd.mark,[...summary,'No confirmed joint match in this window.'].join('\n'));
    const size=r=>r.end-r.start+1;
    const originalIndex=focus.index;
    if(cmd.move){
      const options=runs.map((r,i)=>i).filter(i=>!cmd.cross||runs[i].cross);
      const idx=cmd.move==='first'?options[0]:cmd.move==='next'?options.find(i=>i>focus.index):
        cmd.move==='previous'?options.findLast(i=>i<focus.index):cmd.move==='current'?options.find(i=>runs[i].end===last):
        /^(longest|shortest)$/.test(cmd.move)?options.sort((a,b)=>(size(runs[a])-size(runs[b]))*(cmd.move==='longest'?-1:1))[0]:options.at(-1);
      if(idx==null)return fail('No joint run there. Selection unchanged.');
      focus.index=idx;
    }
    const r=runs[focus.index],next=r.end+1;
    const after=cmd.after?jointAfter(rows,r,focus.index,rules,adjacent,status,describe,cmd,focus,sec):null;
    if(after){
      if(after.error)return fail([...after.lines,after.error].join('\n'));
      if(!cmd.mark){
        if(after.item)focus.after={index:focus.index,i:after.item.i};
        return say(true,[title,...after.lines].join('\n'));
      }
    }
    if(cmd.mark){
      const state=env.chartState(),cx=env.drawingChart(state);
      const refuse=message=>{focus.index=originalIndex;return fail(message);};
      if(!Number.isSafeInteger(sec)||sec<=0||cx?.visible?.()===false||cx?.replay?.()!==false||
        !root.AureumSaturnPlanner?.placeComparison||!env.deskCan?.('saved')||!env.deskCan?.('shapes'))
        return refuse('Use a visible chart outside replay with saved drawing controls before marking this run.');
      const confirmed=next<=last&&adjacent(next)&&rules.every(x=>status(x,next)!=='unknown')&&!!blockers(next);
      const event=after?.item&&rows[after.item.i];
      if(event&&!(event.high>event.low))return refuse('The event candle has no height. No box previewed.');
      const sketch=after?.sketch||(event?{details:'Joint run '+(focus.index+1)+' • '+after.lines.at(-1)+' UTC open.',
        add:[{type:'r',t1:event.time,p1:event.high,t2:event.time+sec,p2:event.low}]}:
        jointSketch(rows,r,sec,focus.index,cmd.mark,confirmed));
      if(sketch.error)return refuse(sketch.error);
      const what=String(state.market).toUpperCase()+' '+state.frame+' • panel '+(state.activeChart??1)+' • '+sketch.details;
      const seconds=Math.ceil(Math.min(30000,focus.at+2*MIN-now,d.at+15*MIN-now)/1000);
      const message='Drawing preview • '+what+'.\n'+title+'.\nSay “approve signal drawing” within '+seconds+' seconds or “cancel drawing”. The indicator stays in preview.';
      s.pendingDrawing={bound:focus,at:now,index:focus.index,layout:state.layout,tz:cx.TZ||0,
        proposal:{market:state.market,frame:state.frame,what,add:sketch.add},text:message};
      if(event)focus.after={index:focus.index,i:after.item.i};
      else if(originalIndex!==focus.index)delete focus.after;
      return say(true,message);
    }
    if(originalIndex!==focus.index)delete focus.after;
    if(r.end<last){
      const delta=rules.map((rule,i)=>{
        const x=reading(rule,last)-reading(rule,r.end);
        return (i+1)+' '+(Number.isFinite(reading(rule,last))&&Number.isFinite(x)?(x>0?'+':'')+Number(x.toPrecision(10)):'unknown');
      });
      summary.push('Change since this run to the latest close • '+delta.join(', ')+'.');
    }
    summary.push('Joint run '+(focus.index+1)+' of '+runs.length+' • '+size(r)+' consecutive closes.',
      r.cross?'Last to qualify • condition '+blockers(r.start-1)+'. Previous • '+describe(r.start-1)+'.':'Start unconfirmed in this sample.',
      'First • '+describe(r.start)+'.','Last • '+describe(r.end)+'.',
      next>last?'Still matching at the last close.':!adjacent(next)||rules.some(x=>status(x,next)==='unknown')?'End unconfirmed after missing data.':
        'First to miss • condition '+blockers(next)+'. Following • '+describe(next)+'.','Times are UTC candle opens.');
    return say(true,summary.join('\n'));
  }
  function linePairRequest(q){
    const hold=/^(?:how many |which |did (?:the )?)?(?:(up|down|upward|downward|all) )?(?:plot |line )?(?:crosses|crossovers) (?:held|hold|lasted|last)(?: for)? (one|\d+) (?:more )?(?:bars?|candles?|closes?)$/.exec(q);
    if(hold)return {hold:hold[2]==='one'?1:+hold[2],dir:hold[1]?.replace('ward','')||'all'};
    const revisit=/^(?:show (?:me )?(?:the )?)?(first|last|next|previous) (held|failed|incomplete|unresolved) (?:line |plot )?(?:cross|crossover)$/.exec(q);
    if(revisit)return {pick:revisit[1],status:revisit[2]==='unresolved'?'incomplete':revisit[2]};
    if(/^(?:why did that cross (?:fail|hold)|explain (?:that|the selected) (?:plot |line )?cross|trace that (?:plot |line )?cross)$/.test(q))return {trace:true};
    if(/^(?:show|repeat|summarize) (?:the )?(?:plot |line )?cross (?:hold|persistence) (?:review|summary)$/.test(q))return {recap:true};
    const signal=/^(?:make|build|preview) (?:the |an? )?(?:(up|down|upward|downward) )?(?:held|persistent) (?:line |plot )?cross (?:signal|indicator)$/.exec(q);
    if(signal)return {signal:true,dir:signal[1]?.replace('ward','')};
    const match=new RegExp('^(?:compare|check|measure the gap between) (?:the )?(?:plots?|lines?) ('+ordinal+') (?:with|and|against|to|versus|vs) (?:(?:plot|line) )?('+ordinal+')(?: over (?:the last )?(\\d+) (?:bars?|candles?))?$').exec(q);
    if(match)return {pair:match.slice(1,3),window:match[3]?+match[3]:null};
    if(/^(?:compare (?:both|the two|these|the) (?:plots|lines)|which (?:line|plot) is higher)$/.test(q))return {both:true};
    const move=/^(?:show (?:me )?(?:the )?)?(first|last|latest|next|previous) (?:plot|line) (?:cross|crossover)$/.exec(q);
    if(move)return {move:move[1]};
    const gap=/^(?:show (?:me )?(?:the )?|where was the )?(widest|smallest|narrowest|latest) (?:plot |line )?(?:gap|spread)$/.exec(q);
    if(gap)return {gap:gap[1]};
    if(/^(?:reverse (?:the )?(?:plot|line) comparison|compare (?:those|the) (?:lines|plots) in reverse)$/.test(q))return {reverse:true};
    if(/^(?:preview|make|build) (?:the |that |this )?(?:plot |line )?spread(?: as a (histogram|line))?$/.test(q))return {spread:true,hist:q.endsWith('histogram')};
    return null;
  }
  function compareLines(env,s,d,request,previous,question,capturedRows=null){
    const fail=msg=>say(false,msg),spec=d.spec,plots=spec.plots,now=env.now();
    if(spec.cond||spec.bands||plots.length<2)return fail('Choose an indicator preview with at least two separate value plots.');
    if(request.both&&plots.length!==2)return fail('Which two plots? Say “compare plots 1 and 2”.');
    const start=request.both||request.pair;
    if(!start&&(!previous||previous.draft!==d||now<previous.at||now-previous.at>=2*MIN))
      return fail('Compare two preview plots again. Plot readings last two minutes.');
    const pair=request.both?[0,1]:request.pair?request.pair.map(x=>plotIndex(x,plots.length)):
      request.reverse?[...previous.pair].reverse():previous.pair;
    const [a,b]=pair,window=start?request.window:previous.window;
    if(a===b||!plots[a]||!plots[b])return fail('Choose two different plot numbers from this preview.');
    if(window!=null&&(!Number.isInteger(window)||window<1||window>500))return fail('Choose 1 to 500 complete candles.');
    const chart=alternativeChart(env);
    if(chart!==d.chart||chart==='offline')return fail('Return to the chart where you made this indicator preview.');
    const rows=capturedRows??comparisonRows(env),key=rowKey(rows),engine=root.MS_SCRIPT;
    if(!start&&(key!==previous.key||engine!==previous.engine||engine?.run!==previous.run))
      return fail('The chart sample changed. Compare the plots again.');
    const {bars,fields}=requirements({...spec,plots:pair.map(i=>plots[i])});
    const problem=rowProblem(rows,new Set(fields));
    if(problem)return fail(problem);
    const need=bars+(window??1)-1;
    if(rows.length<need)return fail(historyNeeded(rows.length,need));
    const series=formulaPlots(d,chart,key,rows,d.built.code).plots;
    if(!series?.[a]||!series[b])return fail('I could not read both plotted lines.');
    const first=window?rows.length-window:bars-1,points=[],crosses=[];
    const sec=env.drawingChart(env.chartState()).sec();
    let gaps=0,missing=0;
    for(let i=first;i<rows.length;i++){
      const x=series[a].v[i],y=series[b].v[i],prior=points.at(-1);
      if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(x-y)){missing++;continue;}
      const point={i,x,y,diff:x-y};
      if(prior&&prior.i===i-1){
        if(rows[i].time-rows[i-1].time!==sec)gaps++;
        else if(prior.diff<=0&&point.diff>0||prior.diff>=0&&point.diff<0)crosses.push({prior,point});
      }
      points.push(point);
    }
    if(!points.length)return fail('No complete candle has both values. Check the data and formula inputs.');
    const focus=s.linePair={draft:d,pair,window,key,engine,run:engine.run,at:start?now:previous.at,index:start?undefined:previous.index,
      persistence:start||request.reverse?undefined:previous.persistence};
    const title='Plot '+(a+1)+' ('+text(plots[a])+') minus plot '+(b+1)+' ('+text(plots[b])+').';
    if(request.spread){
      if(question)return say(true,title+' I would preview only this difference in its own pane with a zero line. The original is unchanged.');
      if(unresolvedPair.has(d))return fail('Resolve the pending period correction first.');
      const diff={k:'op',op:'sub',a:plots[a],b:plots[b]};
      const next=check({plots:[diff],pane:true,levels:[0],hist:request.hist});
      return preview(env,{spec:next,past:[...d.past,snapshot(d)],replaces:d.replaces},title+' Spread only, in a separate pane. Say “undo” to restore the lines. Nothing applied.');
    }
    const fmt=x=>Number(x.toPrecision(10));
    const describe=p=>candleTime(rows[p.i])+' • '+fmt(p.x)+' minus '+fmt(p.y)+' = '+fmt(p.diff)+'.';
    if(request.hold!=null||request.pick||request.recap||request.trace||request.signal){
      const settings=request.hold!=null?request:focus.persistence;
      if(!settings)return fail('Choose a horizon first. Try “which crosses held for 3 candles?”');
      const {hold,dir}=settings;
      if(!Number.isInteger(hold)||hold<1||hold>50)return fail('Choose 1 to 50 candles after each cross.');
      if(request.signal){
        const direction=request.dir||dir;
        if(direction==='all')return fail('Choose “preview an up held cross signal” or “preview a down held cross signal”.');
        if(hold>5)return fail('Signal previews support 1 to 5 following closes. Review a shorter horizon first.');
        if(unresolvedPair.has(d))return fail('Resolve the pending period correction first.');
        if(JSON.stringify(excl(plots[b]))!==JSON.stringify(plots[b]))return fail('The signal builder would shift the second plot to earlier candles. I kept the original lines.');
        const lead='Plot '+(a+1)+' crossing '+(direction==='up'?'above':'below')+' plot '+(b+1)+' and staying strictly on that side for '+hold+' more closes. The signal marks the confirmation close. It counts chart bars even across time gaps.';
        if(question)return say(true,lead+' The original is unchanged.');
        const ago=(x,k)=>{while(k-->0)x={k:'prev',x};return x;};
        const list=[{t:'cross',dir:direction,a:ago(plots[a],hold),b:ago(plots[b],hold)}];
        for(let k=hold-1;k>=0;k--)list.push({t:'cmp',op:direction==='up'?'>':'<',a:ago(plots[a],k),b:ago(plots[b],k)});
        const next=check({plots:[],levels:[],cond:{list,join:'and'},color:direction==='up'?'green':'red'});
        return preview(env,{spec:next,past:[...d.past,snapshot(d)],replaces:d.replaces},lead+' Say “undo” to restore the lines. Nothing applied.');
      }
      const byIndex=new Map(points.map(p=>[p.i,p]));
      const history=[];
      crosses.forEach(({point,prior},index)=>{
        const side=point.diff>0?'up':'down';
        if(dir!=='all'&&dir!==side)return;
        const steps=[];
        let status='held',reason='Stayed strictly on the crossed side.';
        for(let k=1;k<=hold;k++){
          const i=point.i+k,p=byIndex.get(i);
          if(!p||rows[i].time-rows[i-1].time!==sec){
            status='incomplete';
            reason=i>=rows.length?'No more closed candles.':!p?'Missing plot value.':'Time gap.';
            break;
          }
          steps.push(p);
          if(Math.sign(p.diff)!==Math.sign(point.diff)){
            status='failed';reason=(p.diff===0?'The lines tied':'The order reversed')+' on following close '+k+'.';break;
          }
        }
        history.push({point,prior,index,side,steps,status,reason});
      });
      focus.persistence={hold,dir};
      const scope=(dir==='all'?'All':dir==='up'?'Up':'Down')+' crosses • '+hold+' following closes.';
      if(request.pick||request.trace){
        const list=request.trace?history:history.filter(x=>x.status===request.status);
        const hit=request.trace?list.find(x=>x.index===focus.index):request.pick==='first'?list[0]:request.pick==='last'?list.at(-1):
          request.pick==='next'?list.find(x=>x.index>(focus.index??-1)):list.findLast(x=>x.index<(focus.index??crosses.length));
        if(!hit)return fail('No matching cross there. Selection unchanged. Try “first held cross” or “first failed cross”.');
        focus.index=hit.index;
        return say(true,[title,scope,'Cross '+(hit.index+1)+' of '+crosses.length+' • '+hit.side+' • '+hit.status+'. '+hit.reason,
          'Before • '+describe(hit.prior),'Cross • '+describe(hit.point),...hit.steps.map((p,k)=>'Close '+(k+1)+' • '+describe(p))].join('\n'));
      }
      const count=status=>history.filter(x=>x.status===status).length;
      return say(true,[title,scope,history.length+' checked • '+count('held')+' held, '+count('failed')+' failed, '+count('incomplete')+' incomplete.',
        'A tie or reversal ends the hold. A missing close stops the check. Windows can overlap.',
        'Try “first failed cross”, “last incomplete cross” or “preview an up held cross signal”.'].join('\n'));
    }
    if(request.move){
      const m=request.move,i=m==='first'?0:m==='next'?(focus.index??-1)+1:m==='previous'?(focus.index??crosses.length)-1:crosses.length-1;
      const hit=crosses[i];
      if(!hit)return fail('No confirmed plot cross there. The selection is unchanged.');
      focus.index=i;
      return say(true,[title,'Cross '+(i+1)+' of '+crosses.length+' • plot '+(a+1)+' crossed '+(hit.point.diff>0?'above':'below')+' plot '+(b+1)+'.',
        'Before • '+describe(hit.prior),'After • '+describe(hit.point)].join('\n'));
    }
    if(request.gap){
      const latest=request.gap==='latest';
      if(latest&&points.at(-1).i!==rows.length-1)return fail('The latest closed candle lacks one or both plot values.');
      const point=latest?points.at(-1):points.reduce((x,y)=>(Math.abs(y.diff)-Math.abs(x.diff))*(request.gap==='widest'?1:-1)>0?y:x);
      return say(true,title+'\n'+(latest?'Latest':request.gap==='widest'?'Widest':'Narrowest')+' gap • '+describe(point)+(latest?'':' Ranked by absolute distance. Earliest tie shown.'));
    }
    const above=points.filter(x=>x.diff>0).length,below=points.filter(x=>x.diff<0).length,up=crosses.filter(x=>x.point.diff>0).length;
    return say(true,[title,points.length+' paired closes • plot '+(a+1)+' was above on '+above+', below on '+below+', equal on '+(points.length-above-below)+'.',
      'Confirmed crosses within the sample • '+up+' up, '+(crosses.length-up)+' down. Skipped '+missing+' missing pairs and '+gaps+' time gaps.',
      points.at(-1).i===rows.length-1?'Latest • '+(points.at(-1).diff===0?'equal':'plot '+(points.at(-1).diff>0?a+1:b+1)+' higher')+' • '+describe(points.at(-1)):'Latest closed values incomplete.',
      'Try “last plot cross”, “which crosses held for 3 candles?”, “widest gap” or “preview that spread as a histogram”. Nothing applied.'].join('\n'));
  }
  // Use the compiler's shared series identities. Equal recent values alone
  // cannot establish that two formulas are interchangeable.
  function repeatedPlots(spec){
    const ids=[],groups=new Map();
    build(spec,ids);
    ids.forEach((id,i)=>{
      if(!groups.has(id))groups.set(id,[]);
      groups.get(id).push(i);
    });
    return [...groups.values()].filter(g=>g.length>1);
  }
  // Plot numbers are always absolute unless the user explicitly says "selected".
  function numberedSelection(words,hasGroup){
    const cmd=words.replace(/^what if (?:i |we )?/,'').replace(/\bone\b/g,'1');
    const list=/^(select|include|exclude|keep only) (?:the )?plots ((?:\d|last\b).*)$/.exec(cmd);
    if(list&&(list[1]==='select'||hasGroup)){
      const parts=list[2].split(/ (?:except|excluding|but not) (?:plots? )?/);
      if(parts.length>2||parts.length>1&&list[1]!=='select')return {by:'numbered',invalid:true};
      const ranges=part=>part.split(/ (?:, and|,|and) /).map(item=>{
        const bounds=/^(?:plot )?(\d+|last)(?:(?:-| (?:through|to) (?:plot )?)(\d+|last))?$/.exec(item);
        if(!bounds)return null;
        return [bounds[1],bounds[2]||bounds[1]];
      });
      return {by:list[1]==='select'?'numbered':null,op:list[1],ranges:ranges(parts[0]),omit:parts[1]&&ranges(parts[1])};
    }
    const ends=/^select (?:the )?(first|last) (\d+) plots$/.exec(cmd);
    if(ends)return {by:'numbered',edge:ends[1],count:+ends[2]};
    if(/^select (?:all|every) plots?$/.test(cmd))return {by:'numbered',all:true};
    if(!hasGroup)return null;
    if(/^(?:undo (?:that |the |last )?(?:plot )?selection change|restore (?:the )?previous (?:plot )?selection)$/.test(cmd))return {op:'back'};
    if(/^(?:compare|show) (?:the )?selected plot values$/.test(cmd))return {op:'values'};
    const relative=/^(exclude|keep only|drop from the selection) (?:the )?(first|second|third|fourth|fifth|last|shortest|longest) selected plot$/.exec(cmd);
    if(relative)return {op:relative[1]==='keep only'?'keep only':'exclude',relative:relative[2]};
    const shift=/^(shift|move) (?:the )?(?:plot )?selection (left|right|forward|back) (?:by )?(\d+)(?: plots?)?$/.exec(cmd);
    if(shift)return {op:'shift',offset:+shift[3]*(/^(?:left|back)$/.test(shift[2])?-1:1)};
    const extend=/^(?:extend (?:the )?(?:plot )?selection to|include) (?:the )?(next|previous) plot$/.exec(cmd);
    if(extend)return {op:'extend',end:extend[1]};
    const swap=/^(?:replace|swap) plot (\d+) (?:with|for) plot (\d+) in (?:the )?selection$/.exec(cmd);
    if(swap)return {op:'swap',old:+swap[1]-1,next:+swap[2]-1};
    return null;
  }
  function selectionTargets(request,all){
    if(request.invalid)return null;
    if(request.all)return all;
    if(request.edge)return request.count>0&&request.count<=all.length?
      (request.edge==='first'?all.slice(0,request.count):all.slice(-request.count)):null;
    const index=x=>x==='last'?all.length-1:+x-1;
    const ids=new Set();
    for(const [ranges,omit] of [[request.ranges,false],[request.omit,true]]){
      for(const pair of ranges||[]){
        if(!pair)return null;
        const [lo,hi]=pair.map(index);
        if(lo<0||hi>=all.length||hi<lo)return null;
        for(let k=lo;k<=hi;k++){
          if(omit){if(!ids.delete(k))return null;}
          else ids.add(k);
        }
      }
    }
    return all.filter(i=>ids.has(i));
  }
  function plotGroupRequest(q,previous){
    const words=q.replace(/？$/,'').replace(/^(?:please |can you |could you )/,'');
    const numbered=numberedSelection(words,previous?.group);
    if(numbered)return numbered;
    if(/^(?:which (?:plots|lines) (?:overlap exactly|are (?:identical|redundant|duplicates)|use the same formula)|(?:list|show|explain|find) (?:the )?(?:duplicate|redundant|identical) (?:plots|lines))$/.test(words))
      return {by:'duplicates',mode:'explain'};
    const clean=/^(preview removing|what if (?:we|i) remove|remove|drop|select) (?:the )?(?:duplicate|redundant) plots(?: (?:and )?keeping (?:the )?(first|last)(?: copy)?)?$/.exec(words);
    if(clean)return {by:'duplicates',mode:clean[1],last:clean[2]==='last'};
    const averages=/^select (?:all |the )?(moving averages|ema|sma|wma|hma|rma|vwma)(?: plots| lines)?(?: (?:with periods )?(?:between|from) (\d+) (?:and|to) (\d+))?$/.exec(words);
    if(averages)return {by:'averages',method:averages[1],range:averages[2]&&averages.slice(2).map(Number)};
    const match=new RegExp('^(?:which|list|show|select) (?:the )?(other )?plots (?:share|use|have|with) (?:the )?(?:same )?(source|period|length|type|method|colour|color) (?:as|with) '+plotRef+'$').exec(words);
    if(match)return {by:match[2],ref:match[3],other:!!match[1]};
    const length=new RegExp('^(?:which|list|show|select) (?:the )?plots (?:are |with )?(?:periods? )?(longer|shorter) than '+plotRef+'$').exec(words);
    if(length)return {by:length[1],ref:length[2]};
    if(!previous?.group)return null;
    const follow=words.replace(/^(?:what if (?:i |we )?|actually ,? ?|instead )/,'');
    const periods=follow.replace(/\b(?:the )?(?:selected|matching|their) (?:periods|lengths)\b/,'periods');
    if(/^(?:how are periods spaced|show (?:the )?period (?:spacing|gaps)|are periods evenly spaced)$/.test(periods))
      return {op:'edit',ladder:'inspect'};
    const span=/^(?:space|distribute|spread) periods (?:evenly )?from (\d+) to (\d+)(?: evenly)?$/.exec(periods);
    if(span)return {op:'edit',ladder:'spacing',start:Number(span[1]),end:Number(span[2])};
    const step=/^(?:set|space|stagger) periods (?:starting )?(?:at|from) (\d+)(?: ,)? (?:going |stepping )?(up|down|doubling|halving)(?: (?:by )?(\d+))?$/.exec(periods);
    if(step)return {op:'edit',ladder:step[2],start:Number(step[1]),step:step[3]&&Number(step[3])};
    const fixed=/^(?:set|stagger|space) periods (?:starting )?(?:at|from) (\d+)(?: ,)? (?:in steps of|by) (\d+)$/.exec(periods);
    if(fixed)return {op:'edit',ladder:'up',start:Number(fixed[1]),step:Number(fixed[2])};
    const order=/^(?:sort|arrange) periods (?:from )?(shortest to longest|longest to shortest|ascending|descending)$/.exec(periods);
    if(order)return {op:'edit',ladder:/^(shortest|ascending)/.test(order[1])?'ascending':'descending'};
    if(periods==='reverse periods')return {op:'edit',ladder:'reverse'};
    const custom=/^(?:set|change) periods to (\d+(?: (?:, and|,|and) \d+)*)$/.exec(periods);
    if(custom)return {op:'edit',ladder:'custom',values:custom[1].split(/ (?:, and|,|and) /).map(Number)};
    const property='(period|length|source|method|colour|color|average settings)';
    const selected='(?:the )?(?:selected plots|matching plots|those plots|those lines|them)';
    const copy=new RegExp('^copy (?:the )?'+property+' (?:of|from) '+plotRef+' (?:to|onto) '+selected+'$').exec(follow)
      ||new RegExp('^(?:give|make) '+selected+' (?:use )?the same '+property+' as '+plotRef+'$').exec(follow);
    if(copy)return {op:'edit',copy:copy[1],ref:copy[2]};
    const relative=new RegExp('^(?:set|make) (?:their|the selected|the matching) periods (?:to )?(\\d+) (longer|shorter|more|less) than '+plotRef+'$').exec(follow);
    if(relative)return {op:'edit',copy:'period',ref:relative[3],offset:Number(relative[1])*(/longer|more/.test(relative[2])?1:-1)};
    if(/^(?:show the matching plots|which plots are selected|what do they have in common|why those plots)$/.test(words))return {op:'read'};
    if(/^(?:select|show) (?:the )?(?:other|remaining|unmatched) plots$/.test(words))return {op:'invert'};
    if(words==='restore the matching plots')return {op:'restore'};
    const omit=new RegExp('^(?:exclude|leave out|include) '+plotRef+'(?: (?:from|in) (?:the )?(?:group|selection))?$').exec(words);
    if(omit)return {op:words.startsWith('include')?'include':'exclude',ref:omit[1]};
    const edit=/^(?:what if (?:i |we )?)?(?:make|set|switch|change|colou?r) (?:the )?(?:those plots|them|matching plots|selected plots|those lines) (?:to |in )?(?:(?:an? )?(ema|sma|hma|wma|rma|vwma)|(?:length|period) (\d+)|(?:use |source )?(close|open|high|low|hl2|hlc3|ohlc4|volume)|(red|green|blue|orange|purple|yellow|white|black|grey|gray))$/.exec(words);
    if(edit)return {op:'edit',method:edit[1],n:edit[2],src:edit[3],colour:edit[4]};
    const offset=/^(?:what if (?:i |we )?)?(increase|decrease|raise|lower) (?:the )?(?:selected periods|matching periods|their periods) by (\d+)$/.exec(words);
    if(offset)return {op:'edit',delta:Number(offset[2])*(/increase|raise/.test(offset[1])?1:-1)};
    return null;
  }
  function plotGroupReply(raw,request,s,d,previous,env){
    const P=d.spec.plots,at=env.now(),all=P.map((_,i)=>i);
    const fail=message=>say(false,message+' The indicator preview is unchanged.');
    if(d.chart!==alternativeChart(env))return fail('Return to the chart where you prepared this indicator.');
    if(!request.by&&(!previous?.group||previous.draft!==d||!(at>=previous.at&&at-previous.at<120000)))
      return fail('Choose a plot group again. The earlier selection expired.');
    if(s.plotRepair||unresolvedPair.has(d)||previous?.change){
      s.plotFocus=previous;
      return fail('Finish the pending plot correction first.');
    }
    if(d.spec.bands||d.spec.cond||P.length<2)return fail('Choose an indicator with at least two individually numbered plots.');
    const trial=/[?？]/.test(raw)||/^\s*(?:please\s+)?(?:what if|can you|could you)\b/i.test(raw);
    if(previous?.group)s.plotFocus=previous;
    const i=request.ref?plotIndex(request.ref,P.length):null;
    if(request.ref&&(!P[i]||d.spec.levels.length&&/\bline\b/.test(request.ref)))return fail('Use a listed plot number.');
    let group=previous?.group;
    if(request.by==='numbered'||request.ranges){
      const ids=selectionTargets(request,all);
      if(!ids)return fail('Use ascending ranges from 1 to '+P.length+' and omit only included plots. Try “select plots 1 through '+P.length+'”.');
      if(request.by)group={ids,initial:ids,reason:'numbered plots in preview order'};
      else {
        if(request.op!=='include'&&ids.some(k=>!group.ids.includes(k)))return fail('One of those plots is outside the selection. Say “which plots are selected?” first.');
        group={...group,ids:all.filter(k=>request.op==='include'?ids.includes(k)||group.ids.includes(k):
          request.op==='exclude'?group.ids.includes(k)&&!ids.includes(k):ids.includes(k))};
      }
    }else if(request.op==='values'){
      return say(true,pendingPlotValues(env,d,group.ids)+'\nThe selection and preview are unchanged.');
    }else if(request.op==='back'){
      if(!group.history?.length)return fail('No previous selection is available for this group.');
      group={...group,ids:group.history.at(-1),history:group.history.slice(0,-1)};
    }else if(request.relative){
      let selected;
      if(['shortest','longest'].includes(request.relative)){
        const periods=group.ids.map(k=>P[k].n);
        if(!periods.every(Number.isInteger))return fail('Some selected plots have no single period. Choose a plot number.');
        const n=request.relative==='shortest'?Math.min(...periods):Math.max(...periods);
        const tied=group.ids.filter(k=>P[k].n===n);
        if(tied.length>1)return fail('Plots '+tied.map(k=>k+1).join(', ')+' share period '+n+'. Choose one by plot number.');
        selected=tied[0];
      }else selected=group.ids[plotIndex(request.relative,group.ids.length)];
      if(selected==null)return fail('Only '+group.ids.length+' plots are selected. Use a position in this group.');
      group={...group,ids:request.op==='exclude'?group.ids.filter(k=>k!==selected):[selected]};
    }else if(request.op==='shift'||request.op==='extend'){
      const ids=request.op==='shift'?group.ids.map(k=>k+request.offset):request.end==='next'?
        [...group.ids,group.ids.at(-1)+1]:[group.ids[0]-1,...group.ids];
      if(ids.some(k=>!P[k]))return fail('That would go outside plots 1 to '+P.length+'. The current selection is still '+group.ids.map(k=>k+1).join(', ')+'.');
      group={...group,ids};
    }else if(request.op==='swap'){
      if(!group.ids.includes(request.old)||!P[request.next]||group.ids.includes(request.next))
        return fail('Name a selected plot first and an unselected plot second.');
      group={...group,ids:all.filter(k=>k===request.next||k!==request.old&&group.ids.includes(k))};
    }else if(request.by==='duplicates'){
      const repeated=repeatedPlots(d.spec);
      if(!repeated.length)return say(true,'No shared plot formulas. Different formulas can still coincide on individual candles. Nothing changed.');
      const report=repeated.map(g=>'Plots '+g.map(k=>k+1).join(', ')+' use the same calculation • '+text(P[g[0]])+
        '. Colours in order • '+g.map(k=>plotColour(d.spec,k).slice(6)).join(', ')+'.').join('\n');
      if(request.mode==='explain')return say(true,report+'\nColour does not change the values. Say “preview removing duplicate plots” to see what would remain.');
      const ids=repeated.flatMap(g=>request.last?g.slice(0,-1):g.slice(1)).sort((a,b)=>a-b);
      const keep=all.filter(k=>!ids.includes(k));
      if(request.mode==='select'){
        group={ids,initial:ids,reason:'extra copies of identical formulas'};
      }else{
        const spec=structuredClone(d.spec);
        spec.plots=keep.map(k=>({...spec.plots[k],plotColor:plotColour(d.spec,k).slice(6)}));
        const summary='Keep the '+(request.last?'last':'first')+' copy. Remove plots '+ids.map(k=>k+1).join(', ')+
          '. Remaining plot numbers • '+keep.map((k,j)=>(k+1)+' → '+(j+1)).join(', ')+'. Colours and levels stay in place.';
        if(trial||request.mode==='preview removing')return say(true,report+'\nWhat-if only. '+summary+' Nothing changed.');
        s.plotFocus=null;
        return preview(env,{spec,past:[...d.past,snapshot(d)],replaces:d.replaces},summary+' Say “undo” to restore the copies. Approve separately.');
      }
    }else if(request.by==='averages'){
      const {method,range}=request;
      if(range&&(!range.every(validPeriod)||range[0]>range[1]))return fail('Give a low and high period in order, from 2 to 1000.');
      const ids=all.filter(k=>P[k].k==='ma'&&(method==='moving averages'||P[k].type===method)&&
        (!range||P[k].n>=range[0]&&P[k].n<=range[1]));
      group={ids,initial:ids,reason:method+(range?' from '+range.join(' to '):'')};
    }else if(request.by){
      const by=request.by;
      const value=(p,k)=>{
        if(by==='source')return typeof p.src==='string'?p.src:null;
        if(by==='type'||by==='method')return by==='method'&&p.k!=='ma'?null:p.k==='ma'?p.type:p.k==='op'?null:p.k;
        if(by==='colour'||by==='color')return plotColour(d.spec,k).slice(6);
        return Number.isInteger(p.n)?p.n:null;
      };
      const base=value(P[i],i);
      if(base==null)return fail('Plot '+(i+1)+' has no single comparable '+by+'.');
      const ids=all.filter(k=>{
        const candidate=value(P[k],k);
        return candidate!=null&&(!request.other||k!==i)&&(by==='longer'?candidate>base:by==='shorter'?candidate<base:candidate===base);
      });
      group={ids,initial:ids,reason:'Plot '+(i+1)+' • '+by+(['longer','shorter'].includes(by)?' than ':' ')+base};
    }else if(request.op!=='edit'&&request.op!=='read'){
      const ids=request.op==='restore'?group.initial:all.filter(k=>request.op==='invert'?!group.ids.includes(k):
        request.op==='exclude'?k!==i&&group.ids.includes(k):k===i||group.ids.includes(k));
      group={...group,ids};
    }
    if(!group.ids.length)return fail('No plots match that selection.');
    const describe=(spec,ids)=>ids.map(k=>(k+1)+'. '+text(spec.plots[k])+' in '+plotColour(spec,k).slice(6)).join('\n');
    if(request.op!=='edit'){
      const query=(!request.by||request.by==='numbered')&&trial&&request.op!=='read';
      if(!request.by&&request.op!=='back'&&previous.group.ids.join(',')!==group.ids.join(','))
        group={...group,history:[...(previous.group.history||[]),previous.group.ids].slice(-10)};
      if(!query)s.plotFocus={draft:d,at:request.by?at:previous.at,group};
      return say(true,(query?'Would select':'Selected')+' plots '+group.ids.map(k=>k+1).join(', ')+'. Original filter • '+group.reason+'.\n'+
        describe(d.spec,group.ids)+'\n'+(query?'Selection unchanged.':request.by==='averages'&&group.ids.length>1?
          'Try “show the period spacing” or “set their periods from 5 by 5”.':'Say “make those plots purple” or “increase their periods by 2”.')+' Nothing applied.');
    }
    // Read the reference from the original preview even when it is a target.
    // Do not carry aliases, visual styling or nested expressions with a method.
    if(request.copy){
      const from=P[i],field=request.copy,label='Plot '+(i+1);
      if(field==='colour'||field==='color')request.colour=plotColour(d.spec,i).slice(6);
      else if(field==='period'||field==='length'){
        if(!['ma','rsi','atr','cci'].includes(from.k)||!Number.isInteger(from.n))return fail(label+' has no single supported period.');
        request.n=String(from.n+(request.offset||0));
      }else if(field==='source'){
        if(!['ma','rsi','src'].includes(from.k)||typeof from.src!=='string')return fail(label+' has no simple source to copy.');
        request.src=from.src;
      }else{
        if(from.k!=='ma')return fail(label+' is not a moving average.');
        if(field==='average settings'&&typeof from.src!=='string')return fail(label+' has a complex source. Copy just its method or period.');
        request.method=from.type;
      }
    }
    let lengths;
    if(request.ladder){
      const {ladder,start,end,step,values}=request,old=group.ids.map(k=>P[k].n),count=old.length;
      const unsupported=group.ids.find(k=>!['ma','rsi','atr','cci'].includes(P[k].k)||!Number.isInteger(P[k].n));
      if(unsupported!=null)return fail('Plot '+(unsupported+1)+' has no single period. Exclude it first.');
      if(count<2)return fail('Select at least two plots to arrange their periods.');
      if(ladder==='inspect'){
        const gaps=old.slice(1).map((n,j)=>n-old[j]);
        const even=gaps.every(n=>n===gaps[0]);
        return say(true,'Periods in selected plot order • '+old.join(', ')+'. '+(even?'Equal steps of '+gaps[0]:'Uneven steps • '+gaps.join(', '))+
          '. '+(new Set(old).size<count?'Some periods repeat. ':'')+'Preview unchanged.');
      }
      if(ladder==='custom'){
        if(values.length!==count)return fail('Give exactly '+count+' periods in plot order for plots '+group.ids.map(k=>k+1).join(', ')+'.');
        lengths=values;
      }else if(ladder==='reverse')lengths=old.reverse();
      else if(ladder==='ascending'||ladder==='descending')lengths=old.sort((a,b)=>ladder==='ascending'?a-b:b-a);
      else if(ladder==='spacing'){
        const gap=(end-start)/(count-1);
        if(!Number.isInteger(gap))return fail('Those endpoints need fractional periods. Give a whole step or list the periods individually.');
        lengths=old.map((_,j)=>start+j*gap);
      }else if(ladder==='doubling'||ladder==='halving'){
        if(step!=null)return fail('Use doubling or halving without a separate step.');
        lengths=old.map((_,j)=>start*(ladder==='doubling'?2:0.5)**j);
      }else{
        if(!step)return fail('Specify a positive step between periods.');
        lengths=old.map((_,j)=>start+j*(ladder==='up'?step:-step));
      }
      const bad=lengths.findIndex(n=>!validPeriod(n));
      if(bad>=0)return fail('Plot '+(group.ids[bad]+1)+' would need a whole period from 2 to 1000.');
    }
    const spec=structuredClone(d.spec);
    for(const [slot,k] of group.ids.entries()){
      const p=spec.plots[k],label='Plot '+(k+1);
      if(request.colour)p.plotColor=request.colour;
      else if(request.method){
        if(p.k!=='ma')return fail(label+' is not a moving average. Exclude that plot first.');
        p.type=request.method;
        if(request.copy==='average settings'){
          if(typeof p.src!=='string')return fail(label+' has a complex source. Copy just the method or period.');
          p.n=P[i].n;p.src=P[i].src;
        }
      }else if(request.src){
        if(!['ma','rsi','src'].includes(p.k)||typeof p.src!=='string')return fail(label+' has no simple editable source.');
        p.src=request.src;
      }else{
        if(!['ma','rsi','atr','cci'].includes(p.k)||!Number.isInteger(p.n))return fail(label+' has no single supported period.');
        p.n=lengths?lengths[slot]:request.n?Number(request.n):p.n+request.delta;
        if(p.n<2||p.n>1000)return fail(label+' would need a period from 2 to 1000.');
      }
    }
    try{check(spec);}catch(e){if(e instanceof Ask)return fail(e.message);throw e;}
    if(spec.levels.length&&typeOf(spec.plots[0])!==typeOf(P[0]))return fail('Remove the old flat levels before changing scales.');
    const before=requirements(d.spec),after=requirements(spec),changes=[];
    if(before.bars!==after.bars)changes.push('History needed • '+before.bars+' → '+after.bars+' candles.');
    const added=after.fields.filter(f=>!before.fields.includes(f)),removed=before.fields.filter(f=>!after.fields.includes(f));
    if(added.length)changes.push('New inputs • '+added.join(', ')+'.');
    if(removed.length)changes.push('Inputs no longer needed • '+removed.join(', ')+'.');
    const old=repeatedPlots(d.spec);
    for(const g of repeatedPlots(spec))if(!old.some(prev=>g.every(k=>prev.includes(k))))
      changes.push('Plots '+g.map(k=>k+1).join(', ')+' would share one formula.');
    const origin=(request.copy?'Using '+request.copy+' from plot '+(i+1)+'. ':'')+(changes.length?changes.join(' ')+'\n':'');
    if(trial)return say(true,'What-if only. '+origin+'Selected plots would become\n'+describe(spec,group.ids)+'\nCurrent preview unchanged.');
    if(build(spec).code===d.built.code)return say(true,'Those plots already match. No new revision.');
    const result=preview(env,{spec,past:[...d.past,snapshot(d)],replaces:d.replaces},
      origin+'Changed selected plots together. Say “undo” to reverse the group. Approve separately.\n'+describe(spec,group.ids));
    s.plotFocus={draft:s.draft,at:previous.at,group};
    return result;
  }
  function plotQuestion(q,s,draft,previous,env){
    const spec=draft.spec,P=spec.plots;
    if(spec.cond||spec.bands||!P.length)return null;
    const lead=q.replace(/^(?:can you |could you |please )/,'');
    const ask=/^(?:explain|how do you calculate|what goes into|how many (?:bars|candles) for|what are the (?:limits|limitations|inputs) (?:of|for)) (.+)$/.exec(lead)||
      /^(?:what (?:inputs|data|prices|fields)|how many (?:bars|candles)(?: of history)?) does (.+?) (?:use|need)$/.exec(lead)||
      /^(?:can|does) (.+?) repaint$/.exec(lead)||/^why is (.+?) blank$/.exec(lead);
    const follow=previous?.draft===draft&&env.now()>=previous.at&&env.now()-previous.at<2*MIN?previous:null;
    const next=/^(?:and|what about|how about) (?:the )?(.+)$/.exec(lead);
    const ref=(ask?.[1]||(follow&&next?.[1])||(follow?.choices&&lead)||'').replace(/^the /,'');
    if(!ref)return null;
    const numbered=new RegExp('^'+plotRef+'$').exec(ref);
    const short=follow&&(next||follow.choices)&&new RegExp('^('+ordinal+')(?: one)?$').exec(ref);
    const named=/^(ema|sma|hma|wma|vwma|rma|rsi|atr|cci|vwap)(?: (\d+))?(?: plot| line)?$/.exec(ref);
    const colour=/^(red|green|blue|orange|purple|yellow|white|black|gr[ae]y) (?:plot|line|one)$/.exec(ref);
    const relative=/^(that|this|other|next|previous) (?:plot|line|one)$/.exec(ref);
    let ids=[];
    if(numbered||short)ids=[plotIndex((numbered||short)[1],P.length)];
    else if(named||colour){
      P.forEach((p,i)=>{
        if(colour?plotColour(spec,i)===COLS[colour[1]]:
          (p.k==='ma'?p.type:p.k)===named[1]&&(!named[2]||p.n===+named[2]))ids.push(i);
      });
      if(!ids.length&&named&&!/ (?:plot|line)$/.test(ref))return null;
    }else if(relative&&(follow||ask&&/ (?:plot|line)$/.test(ref))){
      if(!follow||follow.index==null)return ()=>say(false,'Choose a plot by number first. Say “list plots” to see the choices.');
      const i=follow.index;
      if(relative[1]==='other')ids=P.map((_,j)=>j).filter(j=>j!==i);
      else ids=[i+(relative[1]==='next'?1:relative[1]==='previous'?-1:0)];
    }else return null;
    return ()=>{
      if(follow&&env.now()-follow.at>=2*MIN)return say(false,'Choose a plot again. The earlier reference expired.');
      if(!ids.length||ids.some(i=>!P[i]))return say(false,'No matching plot in this preview. Say “list plots” to see the choices.');
      if(follow?.choices&&!ask&&ids.some(i=>!follow.choices.includes(i))){
        s.plotFocus=follow;
        return say(false,'Choose a matching plot number from '+follow.choices.map(i=>i+1).join(', ')+'.');
      }
      const at=ask?env.now():follow.at;
      if(ids.length>1){
        s.plotFocus={draft,choices:ids,at};
        return say(false,'Which plot do you mean? Use its preview number.\n'+ids.map(i=>(i+1)+'. '+text(P[i])+' in '+plotColour(spec,i).slice(6)).join('\n'));
      }
      const i=ids[0],reply=explainDraft('explain plot '+(i+1),draft);
      s.plotFocus={draft,index:i,at};
      return say(true,'Plot '+(i+1)+' — '+text(P[i])+' in '+plotColour(spec,i).slice(6)+'.\n'+reply.text+
        '\nFormula only. I haven’t checked the chart feed.');
    };
  }
  function explainDraft(q,draft){
    q=q.replace(/^(?:(?:can|could|would) you )?(?:please )?/,'');
    const focus=new RegExp('^(?:explain|how do you calculate|what goes into|how many (?:bars|candles) for) '+plotRef+'$').exec(q);
    const math=/^(?:explain (?:it|this|that|the formula|the maths?|(?:this |the |my )?indicator|the preview)|how (?:does (?:it|this|the indicator) work|is (?:this|it) calculated)|what(?: is|'s) the formula)$/.test(q);
    const inputs=/^(?:what (?:inputs|data|prices|history) (?:does (?:it|this|the indicator) (?:need|use)|do (?:i|you) need)|how many (?:bars|candles)(?: of history)? (?:does (?:it|this|the indicator) need|do (?:i|you) need)|what(?: is|'s) the (?:lookback|warmup|warm up))$/.test(q);
    const limits=/^(?:what are (?:its|the) (?:limits|limitations|assumptions)|what can go wrong|can (?:this|it) repaint|why (?:is it blank|are there no signals)|does (?:this|it) repaint)$/.test(q);
    if(!focus&&!math&&!inputs&&!limits)return null;
    let spec=draft.spec;
    if(focus){
      const n=plotIndex(focus[1],spec.plots.length);
      if(spec.cond||spec.bands||!spec.plots[n])return say(false,'Choose a listed plot number, or say “explain the formula” for the whole preview.');
      spec={...spec,plots:[spec.plots[n]],levels:[]};
    }
    const {bars,fields,notes}=requirements(spec),lines=[];
    if(math||focus)lines.push(...maths(spec));
    lines.push('Inputs — '+(fields.join(', ')||'constant values')+'.');
    lines.push('Allow '+bars+' complete candle'+(bars===1?'':'s')+' for full calculation windows, assuming no missing data.');
    if(limits||inputs||focus)lines.push(...notes);
    if(limits)lines.push(...(draft.assumed||[]),'This describes the formula only. I haven’t checked the current feed or tested performance in this reply.');
    lines.push('Still a preview. Nothing applied.');
    return say(true,lines.join('\n'));
  }
  // returns {run} when the message is about an indicator made here, else null (and the conversation has moved on)
  // "Fast" and "slow" refer to periods, even after swapping the plots.
  // Keep the two colours and the display order, and publish one revision.
  const unresolvedPair=new WeakSet();
  const validPeriod=v=>Number.isInteger(v)&&v>=2&&v<=1000;
  function pairHistoryRequest(q){
    const cmd=q.replace(/^(?:please |can you |could you )/,'').replace(/\bone\b/g,'1');
    if(/^(?:which (?:line|average|period) is (?:fast|slow|faster|slower)|explain (?:the |these |my )?(?:fast and slow (?:lines|periods|averages)|period gap)|how far apart are (?:the |these )?periods|what are (?:the |my )?(?:fast and slow|current) periods)$/.test(cmd))
      return {current:true};
    const review=/^(?:compare (?:the |my )?(?:periods|fast and slow lines)|explain (?:the )?period changes|what changed (?:in|with) (?:the |my )?(?:periods|moving averages)|how did (?:the |my )?(?:periods|period gap|warmup) change)(?: (?:with|against|since|from) (?:the )?(previous (?:preview|version)|version \d{1,2}))?$/.exec(cmd);
    if(review)return {from:review[1]};
    const restore=/^(?:restore|bring back|use) (?:just |only )?(?:the )?(fast|slow) (?:period|length) from (?:the )?(previous (?:preview|version)|version \d{1,2})$/.exec(cmd);
    if(restore)return {from:restore[2],change:restore[1]};
    const gap=/^(?:restore|use) (?:the )?(?:period gap|spacing) from (?:the )?(previous (?:preview|version)|version \d{1,2}) (?:and )?(?:keep|keeping) (?:the )?(fast|slow)(?: period| line)? (?:fixed|unchanged)$/.exec(cmd);
    return gap&&{from:gap[1],change:gap[2]==='fast'?'slow':'fast',gap:true};
  }
  function averagePair(spec){
    const [a,b]=spec.plots;
    if(spec.cond||spec.bands||spec.plots.length!==2||a.k!=='ma'||b.k!=='ma'||a.type!==b.type||
      typeof a.src!=='string'||a.src!==b.src||a.n===b.n)return null;
    return {fast:Math.min(a.n,b.n),slow:Math.max(a.n,b.n),fastPlot:a.n<b.n?1:2,method:a.type,source:a.src,
      gap:Math.abs(a.n-b.n),bars:requirements(spec).bars};
  }
  function pairHistoryReply(raw,req,d,env){
    const fail=msg=>say(false,msg+' The preview is unchanged. Nothing applied.');
    if(d.chart!==alternativeChart(env))return fail('Return to the original chart and interval first.');
    const now=averagePair(d.spec),at=d.past.length;
    if(!now)return fail('Choose two moving averages with distinct lengths, the same method and the same source.');
    const describe=(p,i)=>'Version '+(i+1)+' · '+p.method.toUpperCase()+' on '+p.source+
      ' · fast '+p.fast+' (plot '+p.fastPlot+'), slow '+p.slow+' (plot '+(3-p.fastPlot)+'). Period gap '+p.gap+
      '. Allow '+p.bars+' complete candles for full calculation windows.';
    if(req.current)return say(true,describe(now,at)+'\nThe shorter period generally reacts sooner. The period gap measures lengths, not the price distance between the lines. Nothing applied.');
    const i=req.from?.startsWith('version ')?Number(req.from.slice(8))-1:at-1;
    const other=[...d.past,d,...d.future][i];
    if(!other||i===at)return fail('Choose a different available version. Say “list indicator versions”.');
    const old=averagePair(other.spec);
    if(!old||other.chart!==d.chart||old.method!==now.method||old.source!==now.source)
      return fail('These versions do not share a comparable pair on the same chart. Say “compare versions” to inspect the formulas.');
    if(req.change){
      if(/[?？;"“”\r\n]/.test(raw)||/^(?:can|could)\s+you\s/i.test(raw.trim()))return fail('State the restore command directly to create a new preview.');
      const s=state(env);
      if(unresolvedPair.has(d)||s.plotRepair||s.heldRevision||s.alternative||s.pendingDrawing||heldRuleCorrections.has(d)||pendingRuleChoice.has(d))
        return fail('Finish the outstanding correction or comparison before restoring a period.');
      const fast=req.change==='fast'?(req.gap?now.slow-old.gap:old.fast):now.fast;
      const slow=req.change==='slow'?(req.gap?now.fast+old.gap:old.slow):now.slow;
      if(!validPeriod(fast)||!validPeriod(slow)||fast>=slow)return fail('That would give '+fast+' and '+slow+'. Keep the fast length smaller and both within 2 to 1000.');
      if(fast===now.fast&&slow===now.slow)return fail('That setting already matches version '+(i+1)+'.');
      s.plotFocus=s.linePair=s.plotBound=s.squeezeReview=s.stageFocus=s.timeline=s.periodGap=null;
      s.recentDraw=false;
      return pairRevision('use '+fast+' and '+slow,d,env)();
    }
    const lines=[describe(old,i),describe(now,at)];
    for(const key of ['fast','slow']){
      const diff=now[key]-old[key];
      lines.push('The '+key+' period '+(!diff?'is unchanged.':(diff>0?'grew':'shrank')+' by '+Math.abs(diff)+
        ' and generally reacts '+(diff>0?'more slowly.':'more quickly.')));
    }
    if(old.fastPlot!==now.fastPlot)lines.push('The fast and slow roles swapped plot positions. This comparison follows period length.');
    const gap=now.gap-old.gap,bars=now.bars-old.bars;
    lines.push('Period gap '+(gap?(gap>0?'widened':'narrowed')+' by '+Math.abs(gap):'unchanged')+
      '. Full calculation window '+(bars?(bars>0?'increased':'decreased')+' by '+Math.abs(bars):'unchanged')+'.');
    const role=old.fast!==now.fast&&old.fast<now.slow?'fast':old.slow!==now.slow&&old.slow>now.fast?'slow':null;
    if(role)lines.push('To revise one setting, say “restore the '+role+' period from version '+(i+1)+'”.');
    if(gap&&now.fast+old.gap<=1000)lines.push('To match the old spacing, say “restore the period gap from version '+(i+1)+' keeping the fast period fixed”.');
    lines.push('Formula comparison only. No chart values or performance checked. Nothing applied.');
    return say(true,lines.join('\n'));
  }
  function periodPrompt(p){
    const need=p.role==='fast'?'a fast period below '+p.known:p.role==='slow'?'a slow period above '+p.known:
      'another period different from '+p.known;
    return 'I kept '+p.known+' for this correction. Give '+need+' as a whole number from 2 to 1000, or say “keep current periods”. Nothing applied.';
  }
  function ownsPeriodReply(raw,env,latest){
    const s=STATE.get(env),p=s?.periodGap;
    if(!p||!s.near||typeof raw!=='string')return false;
    if(p.draft!==s.draft||latest!==periodPrompt(p)||env.now()<p.at||env.now()-p.at>=120000||
      env.now()-p.draft.at>15*MIN||p.draft.chart!==alternativeChart(env)){
      s.periodGap=null;
      return false;
    }
    return !!periodAnswer(raw,p,s.draft,env)||/^keep (?:the )?current periods[.!]*$/i.test(raw.trim());
  }
  // A bare number only answers the immediately preceding question. Use
  // the same revision path as a fully stated correction, including undo.
  function periodAnswer(raw,p,d,env){
    if(!p||p.draft!==d||raw.length>100||/[\r\n;]/.test(raw))return null;
    const input=raw.toLowerCase().trim().replace(/\s+/g,' ').replace(/[.!]+$/,'');
    const remind=/^(?:what did you keep|which (?:one|period) (?:is missing|do you need)|what do you need)\??$/.test(input);
    const words=input.replace(/^(?:(?:actually|sorry|please|use|i meant|make it|the other one is)[, ]+)+/,'')
      .replace(/ (?:please|instead)$/,'');
    const reuse=/^(?:the )?(?:current|existing|original) (fast|slow)(?: one| period| line)?\??$/.exec(words);
    const text=words.replace(/\?$/,'');
    const label=/^(?:the )?(fast|slow)(?: one| line| period)? (?:is |to )?(.+)$/.exec(text);
    const tail=/^(.+?) for (?:the )?(fast|slow)(?: one| line| period)?$/.exec(text);
    const role=label?.[1]||tail?.[2];
    const value=label?.[2]||tail?.[1]||text;
    const relative=/^(.+?) (?:bars? |candles? )?(longer|shorter)(?: than (?:that|the other one))?$/.exec(value);
    const delta=relative&&spokenSettingNumber(relative[1]);
    const v=reuse?(reuse[1]==='fast'?Math.min:Math.max)(...d.spec.plots.map(x=>x.n)):
      value==='twice that'?p.known*2:value==='half that'?p.known/2:
      relative&&Number.isInteger(delta)&&delta>0?p.known+(relative[2]==='longer'?delta:-delta):spokenSettingNumber(value);
    if(!remind&&v===null)return null;
    const current=()=>env.now()>=p.at&&env.now()-p.at<120000&&d.chart===alternativeChart(env);
    const fresh=current();
    return ()=>{
      if(!fresh||!current())return say(false,'That period question expired or the chart changed. State both periods again. Nothing applied.');
      const wanted=v<p.known?'fast':'slow';
      if(remind||input.includes('?')||!validPeriod(v)||v===p.known||p.role&&p.role!==wanted||role&&role!==wanted){
        state(env).periodGap=p;
        return say(remind,periodPrompt(p));
      }
      const edit='use '+p.known+' and '+v+(p.explain?' then explain both lines':'');
      return pairRevision(edit,d,env)();
    };
  }
  // Work in speed order while preserving plot order, colour and source.
  // Only a complete, unambiguous adjustment can produce a new preview.
  function pairAdjustment(cmd){
    const shift=/^(increase|raise|lengthen|decrease|reduce|shorten) (?:the )?(fast|slow|both)(?: periods?| lines?| averages?) by (.+?)(?: bars?| candles?)?$/.exec(cmd);
    const size=/^make (?:the )?(fast|slow|both)(?: periods?| lines?| averages?) (.+?) (?:bars? |candles? )?(longer|shorter)$/.exec(cmd);
    if(shift||size){
      const amount=spokenSettingNumber(shift?shift[3]:size[2]);
      if(!Number.isInteger(amount)||amount<=0)return null;
      const more=shift?/^(increase|raise|lengthen)$/.test(shift[1]):size[3]==='longer';
      return {role:shift?shift[2]:size[1],adjust:n=>n+(more?amount:-amount)};
    }
    const scale=/^(double|halve) (?:the )?(fast|slow|both) (?:periods?|lines?|averages?)$/.exec(cmd);
    if(scale)return {role:scale[2],adjust:n=>scale[1]==='double'?2*n:n/2};
    const ratio=/^make (?:the )?(slow|fast)(?: period| line| average)? (twice|half) (?:the )?(slow|fast)(?: period| line| average)?$/.exec(cmd);
    if(ratio&&ratio[1]!==ratio[3])return {role:ratio[1],adjust:(_,other)=>ratio[2]==='twice'?2*other:other/2};
    return null;
  }
  function pairRevision(raw,d,env){
    const {plots,cond,bands}=d.spec;
    if(cond||bands||plots.length!==2||plots.some(p=>p.k!=='ma')||raw.length>200)return null;
    const input=raw.toLowerCase().trim().replace(/\s+/g,' ').replace(/[.!]+$/,'')
      .replace(/^(?:(?:sorry|actually|wait|please|saturn|no)[, ]+)+/,'');
    const suffix=/(?:,? (?:and then|and|then) explain (?:it|each line|both lines|how it works|the formula))$/;
    const cmd=input.replace(suffix,'').replace(/ (?:instead|please)$/,'');
    const adjust=pairAdjustment(cmd);
    const labeled=/^(?:set|change|make|use) (?:the )?(fast|slow)(?: line| period| average)? (?:to )?(.+?),? and (?:the )?(fast|slow)(?: line| period| average)?(?: to)?(?: (.+))?$/.exec(cmd);
    const byRole=/^(?:set|change|make|use) (?:the )?(fast|slow)(?:er)?(?: one| line| period| average)? (?:to )?(.+)$/.exec(cmd);
    const pair=/^(?:i meant|i mean|use|change both periods to|set both periods to) (?:periods )?(.+?) and (.+?)(?:,? (?:not|instead of) (.+?) and (.+))?$/.exec(cmd);
    const partial=/^(?:(?:use|i meant|i mean) (?:periods )?(.+?) and|(?:set|change) both periods to (.+?)(?: and)?|use periods (.+?))$/.exec(cmd);
    const one=partial?spokenSettingNumber(partial[1]||partial[2]||partial[3]):null;
    const blank=x=>/^(?:unknown|something|what)$/.test(x);
    if(!adjust&&!byRole&&one===null&&(!pair||spokenSettingNumber(pair[1])===null&&!(blank(pair[1])&&spokenSettingNumber(pair[2])!==null)))return null;
    return ()=>{
      const fail=why=>{
        unresolvedPair.add(d);
        return say(false,why+' The preview is unchanged. Give new periods or say “keep current periods”. Nothing applied.');
      };
      if(d.chart!==alternativeChart(env))return fail('Return to the original chart first.');
      if((adjust||labeled)&&/\b(?:wait|no|stop|cancel)\b/i.test(raw))return fail('State the new periods when ready.');
      if(/[?？;\r\n]/.test(raw)||/\b(?:approve|apply|confirm|execute)\b/i.test(raw))return fail('State the periods directly and approve separately.');
      const spec=structuredClone(d.spec),[a,b]=spec.plots;
      if(a.type!==b.type||a.src!==b.src||a.n===b.n)return fail('Use plot numbers for these two averages.');
      const [fast,slow]=a.n<b.n?[a,b]:[b,a];
      const askFor=(known,role)=>{
        if(role==='fast'&&known<=2||role==='slow'&&known>=1000)return fail('There is no valid '+role+' period for '+known+'.');
        unresolvedPair.add(d);
        const gap={known,role,draft:d,explain:suffix.test(input),at:env.now()};
        state(env).periodGap=gap;
        return say(false,periodPrompt(gap));
      };
      if(one!==null)return validPeriod(one)?askFor(one):fail('Give whole periods from 2 to 1000.');
      let lo=fast.n,hi=slow.n;
      if(adjust){
        if(unresolvedPair.has(d))return fail('Finish the pending period correction before adjusting lengths.');
        if(adjust.role!=='slow')lo=adjust.adjust(fast.n,slow.n);
        if(adjust.role!=='fast')hi=adjust.adjust(slow.n,fast.n);
      }else if(labeled){
        if(labeled[1]===labeled[3])return fail('Give one fast and one slow period.');
        const first=spokenSettingNumber(labeled[2]),second=spokenSettingNumber(labeled[4]||'');
        if(validPeriod(first)&&(!labeled[4]||blank(labeled[4])))return askFor(first,labeled[3]);
        if(validPeriod(second)&&blank(labeled[2]))return askFor(second,labeled[1]);
        [lo,hi]=labeled[1]==='fast'?[first,second]:[second,first];
      }else if(byRole){
        const v=spokenSettingNumber(byRole[2]);
        if(v!==null||/^(?:to|what|unknown)$/.test(byRole[2])){
          if(byRole[1]==='fast'&&(!validPeriod(v)||v>=hi))return askFor(hi,'fast');
          if(byRole[1]==='slow'&&(!validPeriod(v)||v<=lo))return askFor(lo,'slow');
        }
        if(byRole[1]==='fast')lo=v;else hi=v;
      }else{
        if(pair[3]){
          const old=pair.slice(3).map(spokenSettingNumber).sort((x,y)=>x-y);
          if(old[0]!==lo||old[1]!==hi)return fail('The current periods are '+lo+' and '+hi+'.');
        }
        [lo,hi]=pair.slice(1,3).map(spokenSettingNumber).sort((x,y)=>x-y);
        if(lo!==null&&hi!==null||blank(pair[1])||blank(pair[2])){
          if(validPeriod(lo)&&(lo===hi||!validPeriod(hi)))return askFor(lo);
          if(validPeriod(hi)&&!validPeriod(lo))return askFor(hi);
        }
      }
      if(!validPeriod(lo)||!validPeriod(hi))return fail('Give whole periods from 2 to 1000.');
      if(lo>=hi)return fail('The fast period must be shorter than the slow period.');
      if(lo===fast.n&&hi===slow.n)return fail('Those periods are already selected.');
      const summary='Fast period '+fast.n+' → '+lo+', slow period '+slow.n+' → '+hi+'. Still a preview.';
      fast.n=lo;slow.n=hi;
      try{check(spec);}catch(e){if(e instanceof Ask)return fail(e.message);throw e;}
      return preview(env,{spec,past:[...d.past,snapshot(d)],replaces:d.replaces,explain:d.explain||suffix.test(input)},summary);
    };
  }
  function dependencyRequest(q){
    if(q.length>150)return null;
    const words=q.replace(/^(?:(?:can|could|would) you )?(?:please )?/,'');
    if(/^(?:show|check|explain|trace) (?:the |my )?(?:indicator|formula|plot|signal) (?:dependencies|input gaps|data gaps|readiness)$/.test(words))return {mode:'all'};
    if(/^(?:which (?:plot|rule|part) (?:needs the most (?:history|candles)|sets the warmup)|what sets the indicator warmup)$/.test(words))return {mode:'longest'};
    if(/^(?:which (?:plots|rules|parts) (?:are missing data|are blocked)|what data is missing for (?:my|this) indicator)$/.test(words))return {mode:'blocked'};
    const input=/^(?:which (?:plots|rules|parts) (?:use|need|depend on)|what depends on) (?:the )?(open|high|low|close|volume)$/.exec(words);
    if(input)return {mode:'field',field:input[1]};
    const one=/^(?:show|explain|check|trace) (?:the )?(?:inputs|dependencies|data gaps) for (?:the )?(plot|rule|condition|part) (one|two|three|four|five|six|seven|eight|nine|ten|\d{1,2})$/.exec(words);
    if(one)return {mode:'one',kind:one[1],index:Number(one[2])||'zero one two three four five six seven eight nine ten'.split(' ').indexOf(one[2])};
    return null;
  }
  function dependencyReview(env,s,d,req){
    const fail=why=>say(false,why+' Nothing applied.');
    const age=env.now()-d.at;
    if(!s.near||s.draft!==d||!(age>=0&&age<=15*MIN)||d.chart!==alternativeChart(env))
      return fail('The preview changed or expired. Return to the original chart and check again.');
    const st=env.chartState?.(),chart=st&&env.drawingChart?.(st);
    if(chart?.visible?.()===false||st?.ready===false)return fail('Wait for the original chart to be visible and ready.');
    const spec=d.spec,b=spec.bands;
    const component=(label,expression,sub)=>({label,expression,...requirements(sub)});
    const plot=(label,p)=>component(label,text(p),{plots:[p]});
    const parts=spec.cond?spec.cond.list.map((c,i)=>component('Rule '+(i+1),condText(c),{cond:{list:[c],join:'and'}})):
      b?[plot('Centre',b.mid),component('Width',b.kind==='atr'?'ATR '+b.n:'standard deviation '+b.n,
        {plots:[{k:b.kind==='atr'?'atr':'bb',n:b.n}]})]:spec.plots.map((p,i)=>plot('Plot '+(i+1),p));
    const need=requirements(spec);
    let rows;
    try{rows=comparisonRows(env);}catch{return fail('Unable to inspect local closed candles.');}
    if(d.chart!==alternativeChart(env))return fail('The chart changed during the data check.');
    const prices=rowProblem(rows,new Set());
    for(const part of parts){
      const issues=[];
      if(part.bars>500)issues.push('exceeds the 500 candle preview limit');
      else if(rows.length<part.bars)issues.push('short by '+(part.bars-rows.length)+' closed candles');
      if(prices)issues.push('price or time check failed');
      if(part.fields.includes('volume')&&rows.length){
        const window=rows.slice(-part.bars);
        const missing=window.filter(r=>!Number.isFinite(r.volume)||r.volume<0).length;
        if(missing)issues.push('invalid volume on '+missing+' recent candles');
        else if(!window.some(r=>r.volume>0))issues.push('no positive volume in its window');
      }
      part.issues=issues;
    }
    const selected=parts.filter((p,i)=>req.mode==='one'?i+1===req.index:req.mode==='field'?p.fields.includes(req.field):
      req.mode==='longest'?p.bars===need.bars:req.mode==='blocked'?p.issues.length:true);
    if(req.mode==='one'&&(!selected.length||req.kind!=='part'&&(req.kind==='plot'?spec.cond||b:!spec.cond)))
      return fail('Choose a listed part from 1 to '+parts.length+'.');
    const longest=parts.filter(p=>p.bars===need.bars).map(p=>p.label);
    const lines=[rows.length+' local closed candles. Full window — '+need.bars+' candles, set by '+longest.join(' and ')+'.'];
    if(prices)lines.push(prices);
    if(!selected.length)lines.push(req.field?'No part uses '+req.field+'.':'No missing inputs detected in these windows.');
    for(const p of selected)lines.push(p.label+' • '+p.expression+' • '+(p.fields.join(', ')||'constant')+
      ' • '+p.bars+' candles • '+(p.issues.join(', ')||'window available')+'.');
    if(b)lines.push('Upper and lower bands both depend on the centre and width.');
    if(spec.cond)lines.push(spec.cond.join==='or'?'One matching rule can trigger the signal.':'Every rule must match on the same close.');
    lines.push(...new Set(selected.flatMap(p=>p.notes).filter(n=>!n.startsWith('Values on')&&!n.startsWith('Markers wait'))));
    lines.push('Input check only. An available window does not guarantee a defined value or signal. Nothing applied.');
    return say(true,lines.join('\n'));
  }
  function recoveryRequest(q){
    if(/^(?:where (?:is|was) (?:my |the )?indicator preview|why (?:is my indicator preview blocked|can't i apply (?:my |the )?indicator)|compare (?:the |my )?indicator preview (?:with|to) (?:this|the current) chart)$/.test(q))return 'inspect';
    if(/^(?:resume|continue|return to) (?:the |my )?indicator preview$/.test(q))return 'resume';
    if(/^(?:can i (?:use|copy)|what if (?:i|we) (?:use|copy)|check) (?:the |my |this )?indicator preview (?:on|to|for) (?:this|the active|the current) chart$/.test(q))return 'check';
    if(/^copy (?:the |my |this )?indicator preview to (?:this|the active|the current) chart$/.test(q))return 'copy';
  }
  function recoverDraft(env,s,d,command,queued,question){
    const age=env.now()-d.at;
    const fail=t=>say(false,t+' Nothing applied.');
    if(s.draft!==d||!(age>=0&&age<=15*MIN)||queued!==alternativeChart(env))
      return fail('The preview or selected chart changed. Ask again.');
    const unpack=key=>key==='offline'?[]:JSON.parse(key);
    const source=unpack(d.chart),dest=unpack(queued);
    const label=a=>!a.length?'offline':'panel '+(a[3]??'?')+' · '+a[1]+' '+a[2]+(a[5]?' in replay':' live');
    const lines=['Preview — '+label(source)+'. Selected — '+label(dest)+'.',versionLabel(d)+'.'];
    const diff=['readiness','market','interval','panel','candle duration','replay mode','replay position'].filter((_,i)=>source[i]!==dest[i]);
    lines.push(diff.length?'Changed — '+diff.join(', ')+'.':'The preview chart matches.');
    const title=()=>lines.join('\n');
    const blocked=s.plotRepair?.draft===d||heldRuleCorrections.has(d)||pendingRuleChoice.has(d)||unresolvedPair.has(d);
    if(blocked)lines.push('Resolve the pending correction on the original chart before copying or applying.');
    lines.push(Math.ceil((15*MIN-age)/1000)+' seconds left on this preview.');
    if(command==='resume'){
      if(diff.length||!dest[0])return fail(title()+' Return to the original chart first.');
      if(!question)s.near=true;
      return say(true,title()+(question?' No changes.':' Preview resumed. Nothing applied.'));
    }
    if(!dest[0]||!dest[1]||!dest[2]||!dest[3])return fail(title()+' Wait for a selected chart to load.');
    const st=env.chartState(),cx=env.drawingChart?.(st);
    if(cx&&(cx.market?.()!==st.market||cx.interval?.()!==st.frame||cx.visible?.()===false))
      return fail(title()+' The selected chart is hidden or still loading.');
    const {bars,fields}=requirements(d.spec);
    let rows;
    try{rows=comparisonRows(env);}catch{return fail(title()+' Cannot verify local candles.');}
    const issue=rowProblem(rows,new Set(fields));
    lines.push(issue||(rows.length<bars?historyNeeded(rows.length,bars):rows.length+' closed candles available for a '+bars+' candle window.'));
    if(!env.deskCan?.('script'))lines.push('The indicator tool is unavailable. Formula review only.');
    if(diff.length&&!blocked)lines.push('A copy starts a fresh preview here. It replaces the pending draft without carrying edit history, samples or any instruction to replace an applied indicator.');
    if(command!=='copy'||question||!diff.length)return say(true,title()+' Nothing changed.');
    if(blocked||issue||queued!==alternativeChart(env))return fail(title()+' Check the original preview and chart first.');
    s.plotFocus=null;s.periodGap=null;s.pendingDrawing=null;s.recentDraw=false;
    s.timeline=null;s.stageFocus=null;s.squeezeReview=null;s.linePair=null;
    return preview(env,{spec:structuredClone(d.spec),assumed:d.assumed?.slice(),explain:d.explain},
      'Copied the formula to '+label(dest)+'. Review it here before approving. No existing indicator changed.');
  }
  // User-pasted study notes are data. Only a single parsed value formula per
  // row survives the review; never keep or dispatch arbitrary pasted text.
  function studyNotesCommand(raw,held){
    const start=/^\s*(?:review|read|check) (?:my |these )?(?:custom )?indicator notes\s*:\s*/i.exec(raw);
    if(start)return {op:'start',body:raw.slice(start[0].length)};
    if(!held||raw.length>300)return null;
    const q=normal(raw).replace(/[?？]+$/,'');
    if(YES.test(q))return {op:'approve'};
    if(/^(?:cancel|forget|discard)(?: (?:the |my )?(?:indicator |study )?notes(?: review)?)?$/.test(q))return {op:'cancel'};
    if(/^(?:preview (?:the |my )?(?:indicator |study )?notes|build a preview from (?:these|the) notes)$/.test(q))return {op:'preview'};
    if(/^(?:review|show|summarise|summarize) (?:my |the )?(?:indicator |study )?notes$/.test(q))return {op:'review'};
    if(/^(?:what did you assume|show (?:the )?(?:note )?assumptions|which defaults did you use)$/.test(q))return {op:'defaults'};
    if(/^(?:what is missing|which rows need fixing|why can'?t they share a pane|check the scales)$/.test(q))return {op:'issues'};
    if(/^(?:undo|revert) (?:the |my |last )?(?:note |row )?(?:correction|edit)$/.test(q))return {op:'undo'};
    const index=x=>x==='one'?0:+x-1;
    const sample=/^compare (?:note )?rows? (one|\d+) (?:and|with|to|against) (?:row )?(one|\d+) (?:on|over|across) (?:the )?(?:last |latest )?(\d+|one) (?:closed )?(?:bars?|candles?)$/.exec(q);
    if(sample)return {op:'sample',id:index(sample[1]),other:index(sample[2]),window:index(sample[3])+1};
    const revise=/^(?:what changed (?:in|on)|check the correction (?:to|on)|compare (?:the )?(?:old and new|original and corrected)) (?:note )?row (one|\d+)(?: over (?:the last )?(\d+) (?:closed )?(?:candles|bars))?$/.exec(q);
    if(revise)return {op:'revision',id:index(revise[1]),window:revise[2]?+revise[2]:1};
    const sampleFollow=/^(?:compare (?:their |the |those )?(?:row )?values|check those rows)(?: (?:over|on) (?:the last )?(\d+) (?:closed )?(?:candles|bars))?$/.exec(q);
    if(sampleFollow)return {op:'resample',window:sampleFollow[1]?+sampleFollow[1]:1};
    if(/^(?:refresh|repeat) (?:the )?(?:note |row )?(?:comparison|readings)$/.test(q))return {op:'resample'};
    if(/^(?:what evidence is missing|why are (?:the )?values missing|how many (?:closed )?(?:bars|candles) do (?:we|i|you) need|check (?:the )?row inputs)$/.test(q))return {op:'evidence'};
    if(held.sample){
      const read=linePairRequest(q.replace(/\brow cross\b/,'plot cross').replace(/\brow comparison\b/,'plot comparison'));
      if(read&&(read.gap||read.move||read.hold!=null||read.pick||read.trace||read.recap||read.reverse))
        return {op:'reading',read};
    }
    const detail=/^(?:explain|show|what goes into) (?:note )?row (one|\d+)$/.exec(q);
    if(detail)return {op:'detail',id:index(detail[1])};
    const compare=/^compare (?:note )?rows? (one|\d+) (?:and|with|to) (?:row )?(one|\d+)$/.exec(q);
    if(compare)return {op:'compare',id:index(compare[1]),other:index(compare[2])};
    const replace=/^(?:fix|replace|change) (?:note )?row (one|\d+) (?:to|with|,) (.+)$/.exec(q);
    return replace?{op:'replace',id:index(replace[1]),value:replace[2]}:null;
  }
  function studyNoteRow(line){
    const input=line.trim().replace(/^[-*•]\s+/,'').replace(/^(?:fast|slow|base|signal|upper|lower|plot|line)\s*:\s*/i,'');
    if(!input||input.length>180||/[?？;:={}<>]/.test(input)||/\b(?:approve|apply|buy|sell|order|execute|ignore|alert|remove|delete|cancel)\b/i.test(input))
      return {issue:'Expected one value formula. Commands and script fragments are not study rows.'};
    try{
      const x=parse('make an indicator of '+input),spec=x.spec;
      if(!x.ok||x.explain||spec.cond||spec.bands||spec.hist||spec.levels.length||spec.pane!=null||spec.plots.length!==1)
        return {issue:'Give one supported value formula, for example EMA 21 of open. Keep separate plots on separate rows.'};
      if(spec.color)spec.plots[0].plotColor=spec.color;
      return {plot:spec.plots[0],assumed:x.assumed||[]};
    }catch{return {issue:'I couldn’t verify a single formula for this row.'};}
  }
  // Keep a private pair for the read-only line comparison. An incomplete
  // unrelated row cannot enter the calculation or become an editable draft.
  function readStudyPair(env,note,request){
    const failure=reason=>say(false,reason+' The notes are unchanged.');
    const {op,id,other}=request;
    let pair=note.pair;
    if(op==='sample'||op==='revision'){delete note.pair;delete note.sample;}
    if(op==='sample')pair={ids:[id,other]};
    if(op==='revision'){
      if(!note.previous||note.previous[id]===note.rows[id])return failure('No retained correction for this row.');
      pair={ids:[id,id],revision:true};
    }
    if(!pair&&note.rows.length===2)pair={ids:[0,1]};
    if(!pair)return failure('Choose two rows first, for example “compare rows 1 and 2 over 20 candles”.');
    const [a,b]=pair.ids,window=request.window??pair.window??1;
    if(window<1||window>500)return failure('Choose 1 to 500 closed candles.');
    if(a===b&&!pair.revision)return failure('Choose two distinct rows.');
    const rows=[pair.revision?note.previous[a]:note.rows[a],note.rows[b]];
    if(rows.some(r=>!r?.plot))return failure('Correct the missing or invalid row before checking its values.');
    const plots=rows.map(r=>r.plot),labels=pair.revision?['Original row '+(a+1),'Corrected row '+(a+1)]:['Row '+(a+1),'Row '+(b+1)];
    const spec={plots,cond:null,bands:null,levels:[],hist:false,color:null,pane:null};
    if(typeOf(plots[0])!==typeOf(plots[1]))return failure('The two rows use different scales. Compare their inputs instead of subtracting values.');
    if(op!=='reading'&&op!=='evidence'){
      note.pair={...pair,window};
      delete note.sample;
    }
    try{
      const need=requirements(spec),count=need.bars+window-1,data=comparisonRows(env);
      const fields=need.fields.join(', '),problem=rowProblem(data,new Set(need.fields));
      const heading=labels.join(' and ')+' • '+window+' closed candle'+(window===1?'':'s')+'.';
      const source='Inputs — '+fields+'. Full windows need '+count+' closed candles including '+(need.bars-1)+' for warm-up. '+data.length+' loaded.';
      const missing=problem||(data.length<count?historyNeeded(data.length,count):'')||
        (!root.MS_SCRIPT?.run?'The local chart calculator is unavailable.':'');
      if(op==='evidence'||missing){
        const possible=Math.max(0,data.length-need.bars+1);
        return say(!missing,[heading,source,missing||'The required source fields and history are available.',
          !problem&&possible&&possible<window?'Try “compare their values over '+possible+' candles”.':'',
          'Only local closed candles are used.'].filter(Boolean).join('\n'));
      }
      const d=op==='reading'?note.sample?.draft:{chart:note.chart,spec,built:build(spec)};
      if(!d)return failure('Compare the row values first.');
      const isolated={};
      const result=compareLines(env,isolated,d,request.read||{pair:['1','2'],window},note.sample,true,data);
      if(!result.ok)return failure(result.text.replace('Compare the plots again.','Say “refresh row comparison”.'));
      if(isolated.linePair)note.sample=isolated.linePair;
      const message=result.text.replace(/\nTry “.*$/,'').replace(/\b[Pp]lot ([12])\b/g,(_,n)=>labels[+n-1]);
      return say(true,[heading,message,op==='reading'?'':'Ask “widest gap”, “last row cross” or “what evidence is missing?”.',
        'Read-only comparison. Nothing applied.'].filter(Boolean).join('\n'));
    }catch{return failure('I couldn’t verify both formulas against the closed candles.');}
  }
  function studyNotesReply(env,s,request,question,chart){
    const at=env.now(),fail=msg=>say(false,msg+' Nothing applied.');
    if(request.op==='start'){
      if(s.draft||s.pendingDrawing||s.asking)return fail('Finish the current indicator preview or question before reviewing notes.');
      s.studyNotes=null;
      if(request.body.length>1800)return fail('Please send at most eight short indicator rows.');
      const lines=request.body.split(/\r\n?|\n|;/).filter(x=>x.trim());
      if(!lines.length||lines.length>8)return fail('Give one to eight formulas on separate lines or separate them with semicolons.');
      if(chart!==alternativeChart(env))return fail('The chart changed. Send the notes on the intended chart.');
      s.near=false;
      s.studyNotes={at,chart,rows:lines.map(studyNoteRow)};
    }
    const note=s.studyNotes;
    if(!note||!(at>=note.at&&at-note.at<5*MIN)||note.chart!==alternativeChart(env)||s.draft){
      s.studyNotes=null;
      return fail('The notes review expired or the chart changed. Send the notes again.');
    }
    const {op,id,other}=request;
    if(op==='approve')return fail('These are notes only. Say “preview indicator notes” to inspect the script before approval.');
    if(op==='cancel'){
      if(question)return say(true,'That would discard only the notes review.');
      s.studyNotes=null;return say(true,'Discarded the notes review. No chart changes.');
    }
    if([id,other].some(i=>i!=null&&!note.rows[i]))return fail('Choose a row from 1 to '+note.rows.length+'.');
    if(['sample','resample','reading','revision','evidence'].includes(op))return readStudyPair(env,note,request);
    const describe=(r,i)=>'Row '+(i+1)+' — '+(r.issue||text(r.plot)+(r.plot.plotColor?' in '+r.plot.plotColor:'')+' ('+typeOf(r.plot)+' scale).');
    if(op==='replace'){
      const replacement=studyNoteRow(request.value);
      if(replacement.issue)return fail(replacement.issue+' Kept the original row.');
      if(question)return say(true,'Would use '+describe(replacement,id)+' Notes unchanged.');
      note.previous=note.rows;note.rows=note.rows.slice();note.rows[id]=replacement;
      delete note.sample;delete note.pair;
    }
    if(op==='undo'){
      if(!note.previous)return fail('No row correction to undo.');
      if(question)return say(true,'That would restore the previous notes. Nothing changed.');
      note.rows=note.previous;delete note.previous;
      delete note.sample;delete note.pair;
    }
    const rows=note.rows,defaults=rows.flatMap((r,i)=>(r.assumed||[]).map(a=>'Row '+(i+1)+' — '+a));
    if(op==='defaults')return say(true,[...defaults,defaults.length?'These are parser defaults.':'No additional formula defaults were flagged.',
      'A plain price moving average uses close unless a different source is given.'].join('\n'));
    const spec={plots:rows.map(r=>r.plot),cond:null,bands:null,levels:[],hist:false,color:null,pane:null};
    const detail=i=>{
      const r=rows[i];
      if(r.issue)return describe(r,i);
      const need=requirements({...spec,plots:[r.plot]});
      return [describe(r,i),'Inputs — '+need.fields.join(', ')+'. Allow '+need.bars+' complete candles.',...r.assumed,...need.notes].join('\n');
    };
    if(op==='detail')return say(!rows[id].issue,detail(id));
    if(op==='compare'){
      if(id===other||rows[id].issue||rows[other].issue)return fail('Choose two different rows with verified formulas.');
      note.pair={ids:[id,other]};delete note.sample;
      const a=rows[id].plot,b=rows[other].plot;
      const relation=text(a)===text(b)?'These formulas match. Colour does not change their values.':
        typeOf(a)!==typeOf(b)?'Different scales need separate indicators.':'These formulas can share a scale.';
      return say(true,[detail(id),detail(other),relation,typeOf(a)===typeOf(b)?'Say “compare their values over 10 candles” to check this chart.':''].filter(Boolean).join('\n'));
    }
    const report=rows.map(describe).join('\n');
    const issues=rows.flatMap((r,i)=>r.issue?[describe(r,i)]:[]);
    if(!issues.length)try{check(spec);}catch(e){issues.push(e instanceof Ask?e.message:'I could not verify these formulas together.');}
    if(issues.length){
      const changed=op==='undo'||op==='replace';
      const head=op==='undo'?'Restored the preceding notes. ':op==='replace'?'Corrected row '+(id+1)+'. ':'';
      return say(changed,head+(op==='issues'?issues.join('\n'):report+'\n'+(rows.some(r=>r.issue)?'Resolve every row first.':issues.join('\n')))+
        ' Say “replace row 1 with EMA 9” using the row you want to correct. Nothing applied.');
    }
    if(op==='preview'&&!question){
      s.studyNotes=null;
      return preview(env,{spec,explain:true},'Each notes row maps to the same plot number. Approve separately.\n'+report+
        (defaults.length?'\n'+defaults.join('\n'):''));
    }
    return say(true,report+'\n'+(defaults.length?defaults.join('\n')+'\n':'')+
      'All rows fit one study. Ask “explain row 1” or say “preview indicator notes”. Nothing applied.');
  }
  function turn(raw,env,o={}){
    if(!env||!raw)return null;
    const s=state(env),q=normal(raw).replace(/[?]+$/,''),t=env.now();
    if(s.draft&&(t<s.draft.at||t-s.draft.at>15*MIN)){s.draft=null;s.revisionFocus=null;s.heldRevision=null;}
    const ticket=s.ticket={};
    const run=f=>({run:async()=>{
      if(s.ticket!==ticket||STATE.get(env)!==s)return say(false,'That indicator request was superseded. Review the latest preview.');
      if(s.busy)return say(false,'Still working on the last step.');
      s.busy=true;try{return await f();}finally{s.busy=false;}
    }});
    const expected=s.draft,nearby=s.near,plotFocus=s.plotFocus,revisionFocus=s.revisionFocus,linePair=s.linePair;
    const notes=studyNotesCommand(raw,s.studyNotes);
    if(notes){
      const chart=alternativeChart(env);
      return run(()=>studyNotesReply(env,s,notes,/[?？]/.test(raw),chart));
    }
    s.studyNotes=null;
    const compared=s.heldRevision,detailRequest=nearby&&expected&&compared?.draft===expected&&revisionDetail(q);
    if(detailRequest)return run(()=>revisionDetailReply(raw,detailRequest,env,s,expected,compared));
    const pairHistory=nearby&&expected&&raw.length<=200&&q.length<=160&&pairHistoryRequest(q);
    if(pairHistory)return run(()=>{
      const age=env.now()-expected.at;
      if(s.draft!==expected||!s.near||age<0||age>15*MIN)return say(false,'That preview changed. Review the current version first.');
      if(pairHistory.change&&s.plotFocus?.change)return say(false,'Finish the pending plot edit first. Nothing applied.');
      return pairHistoryReply(raw,pairHistory,expected,env);
    });
    const dependencies=expected&&nearby&&dependencyRequest(q);
    if(dependencies)return run(()=>dependencyReview(env,s,expected,dependencies));
    const recovery=expected&&recoveryRequest(q);
    if(recovery){
      const queued=alternativeChart(env);
      return run(()=>recoverDraft(env,s,expected,recovery,queued,/[?？]/.test(raw)));
    }
    const squeezeReview=s.squeezeReview,stageFocus=s.stageFocus,plotBound=s.plotBound;
    const heldDrawing=s.pendingDrawing;
    if(heldDrawing?.bound&&!signalApproval.test(q)){
      const decision=jointDecision(q);
      if(decision)return run(()=>{
        if(s.pendingDrawing!==heldDrawing)return say(false,'The drawing preview changed. Review it again.');
        if(decision==='cancel'&&!/[?？]/.test(raw)){
          s.pendingDrawing=null;
          return say(true,'Cancelled the joint drawing. The indicator stays in preview.');
        }
        if(!jointDrawingValid(env,s,heldDrawing,expected,plotBound)){
          s.pendingDrawing=null;
          return say(false,'The joint drawing expired or changed. Nothing applied.');
        }
        return say(decision==='review',heldDrawing.text);
      });
      s.pendingDrawing=null;
    }
    s.plotBound=null;
    s.stageFocus=null;
    s.linePair=null;s.squeezeReview=null;
    const timeline=s.timeline,detail=timeline&&nearby&&timelineRequest(q);
    // A later question can supersede a queued preview before it ever runs.
    // Keep the original record until a preview actually changes the draft.
    if(!detail)s.timeline=null;
    const selected=nearby&&selectedRules.get(expected);
    const correction=selected&&!timeline&&!s.alternative&&ruleCorrection(q);
    if(correction)return run(()=>{
      const age=env.now()-expected.at;
      if(!s.near||s.draft!==expected||age<0||age>15*MIN||expected.chart!==alternativeChart(env))
        return say(false,'That indicator preview changed or expired. Review it on the original chart.');
      return reviseRuleChoice(env,expected,selected,correction,raw.includes('?'));
    });
    if(expected&&pendingRuleChoice.has(expected)&&(q==='keep the original indicator'||nearby&&(keepRule.test(q)||YES.test(q)||!timeline&&timelineRequest(q)?.kind==='ruleDraft'))){
      return run(()=>{
        if(s.draft!==expected||s.near!==nearby)return say(false,'The indicator preview changed.');
        if(keepRule.test(q)&&!raw.includes('?')){
          pendingRuleChoice.delete(expected);
          s.near=true;
          return say(true,'Kept the original formula. Nothing applied. Approve the preview separately.');
        }
        if(timeline?.draft===expected)s.timeline=timeline;
        return say(false,'Nothing applied. '+(timeline?.impactPair?'Choose “preview scenario A”, “preview scenario B” or “keep the original”.':timeline?.impact?'Say “preview that rule change” or “keep the original”.':'Ask for a fresh comparison or say “keep the original”.'));
      });
    }
    if(detail)return run(()=>{
      const now=env.now();
      s.timeline=null;
      if(!expected||timeline.draft!==expected||!s.near||s.draft!==expected||now<timeline.at||now-timeline.at>=120000||
         now<expected.at||now-expected.at>15*MIN||expected.chart!==alternativeChart(env))
        return say(false,'That indicator comparison expired or the chart changed. Ask for a fresh comparison.');
      s.timeline=timeline;
      if(detail.kind==='ruleDraft'){
        const draft=selectRuleDraft(env,timeline,detail.read||raw.includes('?'),detail.side);
        if(s.draft!==expected)s.timeline=null;
        return draft;
      }
      return timelineReply(timeline,detail,now);
    });
    if(previewChange.test(q))return run(()=>{
      const age=expected&&env.now()-expected.at;
      if(!expected||!nearby||!s.near||s.draft!==expected||age<0||age>15*MIN)
        return say(false,'I need a current indicator preview on this chart first.');
      return previewChanges(env,expected);
    });
    const waiting=s.asking,periodGap=s.periodGap;
    s.periodGap=null;
    s.asking=null;
    const values=nearby&&waiting&&t>=waiting.at&&t-waiting.at<120000&&lengths.exec(q);
    if(values)return run(()=>{
      if(waiting.chart!==alternativeChart(env))return say(false,'The chart changed. Ask for the indicator again on this chart.');
      const p=parse('make an indicator of '+waiting.type+' '+values[1]+' and '+waiting.type+' '+values[2]);
      if(!p.ok){s.asking=waiting;return say(false,p.ask+' Give both periods again.');}
      return preview(env,{spec:p.spec,assumed:p.assumed,explain:waiting.explain});
    });
    s.revisionFocus=null;
    s.plotFocus=null;
    const withDraft=f=>run(()=>{
      const age=env.now()-expected.at;
      return s.draft===expected&&s.near===nearby&&age>=0&&age<=15*MIN?f():say(false,'That preview changed. Review the current version first.');
    });
    if(s.plotRepair&&(!nearby||expected!==s.plotRepair.draft))s.plotRepair=null;
    if(s.plotRepair&&YES.test(q))return withDraft(()=>{
      const age=env.now()-s.plotRepair.at;
      if(age<0||age>=120000||!Number.isFinite(age)||expected.chart!==alternativeChart(env)){
        s.plotRepair=null;return say(false,'The edit sequence expired or the chart changed. Check the original preview first. Nothing applied.');
      }
      return say(false,'The failed edits are still unresolved. Correct them or say “discard the failed edits” before approving the original preview. Nothing applied.');
    });
    const repair=nearby&&expected&&s.plotRepair?.draft===expected&&q.length<=500&&plotRepairRequest(q,s.plotRepair,raw);
    if(repair){
      const held=s.plotRepair;
      s.pendingDrawing=null;s.recentDraw=false;
      return withDraft(()=>repairPlotSequence(raw,repair,s,expected,env,held));
    }
    const prior=s.alternative;
    const sameComparison=()=>prior&&prior.draft===expected&&s.alternative===prior&&
      (!prior.record.key||prior.record.engine===root.MS_SCRIPT&&prior.record.run===root.MS_SCRIPT?.run)&&
      env.now()>=prior.at&&env.now()-prior.at<120000&&prior.chart===alternativeChart(env);
    const pending=s.pendingDrawing,immediateUndo=s.recentDraw&&q==='undo'&&s.near&&prior&&sameComparison();
    const command=revisionCommand(q),held=s.heldRevision;
    if(command){
      s.pendingDrawing=null;s.recentDraw=false;
      return run(()=>revisionCommandReply(env,s,held,command,raw.includes('?')));
    }
    if(held&&(held.draft!==expected||t<held.at||t-held.at>=120000||held.draft.chart!==alternativeChart(env)))s.heldRevision=null;
    const follow=expected&&nearby&&revisionFocus?.draft===expected&&revisionFollowup(q,revisionFocus);
    if(follow){
      s.plotFocus=plotFocus;
      return withDraft(()=>followRevision(env,s,expected,revisionFocus,follow));
    }
    if(expected&&nearby&&patternQuestion.test(q)){
      s.plotFocus=plotFocus;
      return withDraft(()=>reviewRevisions(env,expected));
    }
    // An approval queued before a correction must not consume the preview
    // until it actually runs. The per-turn ticket rejects superseded work.
    if(!signalApproval.test(q))s.pendingDrawing=null;
    s.recentDraw=false;
    const answer=nearby&&expected&&periodAnswer(raw,periodGap,expected,env);
    if(answer)return withDraft(answer);
    if(signalUndo.test(q)||immediateUndo){
      const key=s.lastDrawing;
      return run(async()=>{
        if(!key||!root.AureumSaturnPlanner?.undoComparison||/\?\s*$/.test(raw))return say(false,'No signal drawing removed. Say “undo signal drawing” after applying one.');
        try{
          const result=await root.AureumSaturnPlanner.undoComparison(env,key,()=>s.ticket===ticket&&s.lastDrawing===key);
          if(result.ok)s.lastDrawing=null;
          return result;
        }catch{return say(false,'I could not confirm the undo. Check the chart before retrying.');}
      });
    }
    if(signalApproval.test(q)){
      return run(async()=>{
        if(s.pendingDrawing!==pending)return say(false,'The drawing preview changed. Review the latest version.');
        s.pendingDrawing=null;
        if(pending?.bound)s.plotBound=plotBound;
        const valid=()=>pending&&s.ticket===ticket&&(pending.bound?
          jointDrawingValid(env,s,pending,expected,plotBound):
          s.near&&s.draft===expected&&prior===pending.prior&&sameComparison()&&freshSample(env,prior.record));
        try{
          if(/[?？]/.test(raw)||!valid()||!root.AureumSaturnPlanner?.placeComparison)
            return say(false,'No drawing applied. Ask for a fresh signal drawing preview first.');
          const result=await root.AureumSaturnPlanner.placeComparison(env,pending.proposal,valid);
          if(result.drawingKey){s.lastDrawing=result.drawingKey;s.recentDraw=true;}
          return say(result.ok,result.text);
        }catch{return say(false,'I could not confirm the signal drawing. Check the chart before retrying.');}
      });
    }
    if(pending&&prior===pending.prior&&s.near){
      const edit=drawingCorrection(raw,pending)||drawingRevision(q,pending);
      if(edit)return run(()=>{
        if(!sameComparison()||!freshSample(env,prior.record))return say(false,'The comparison changed. Ask for a fresh drawing preview.');
        if(/\?/.test(raw)&&!['list','inspect','compare','diff'].includes(edit.op)){
          s.pendingDrawing=pending;
          return say(false,'The drawing preview is unchanged. State the edit directly to change it.');
        }
        try{return editSignalPreview(env,s,prior,pending,edit);}
        catch{return say(false,'I could not verify the revised drawing. Preview it again before approval.');}
      });
      if(/^(?:cancel|discard|drop|no)(?: (?:the )?(?:signal )?drawing)?$/.test(q))
        return run(()=>say(true,'Cancelled the drawing. The indicator preview is unchanged.'));
      if(YES.test(q)||/^(?:approve (?:the )?drawing|(?:repeat|show) (?:the )?(?:signal )?drawing preview)$/.test(q))
        return run(()=>{
          if(!sameComparison()||!freshSample(env,prior.record))return say(false,'The drawing preview expired. Nothing applied.');
          s.pendingDrawing=pending;
          return say(!YES.test(q)&&!q.startsWith('approve'),pending.text);
        });
    }
    if(!s.near||!expected||prior?.draft!==expected)s.alternative=null;
    if(s.draft&&s.near&&q.length>160){
      const sequence=plotSequence(q);
      if(sequence)return withDraft(()=>composeSequence(raw,sequence,expected,env));
    }
    if(s.draft&&s.near&&q.length<=160){
      const clarification=plotFocus?.change&&plotClarification(raw);
      if(clarification)return withDraft(()=>resolvePlotChoice(raw,clarification,s,expected,plotFocus,env));
      const groupRequest=plotGroupRequest(q,plotFocus);
      if(groupRequest)return withDraft(()=>plotGroupReply(raw,groupRequest,s,expected,plotFocus,env));
      const squeeze=containmentSettings(expected.spec)&&squeezeRequest(q);
      if(squeeze&&(squeeze.start||squeeze.plot||squeezeReview))return withDraft(()=>{
        try{return reviewSqueeze(env,s,expected,squeeze,squeezeReview,raw.includes('?'));}
        catch{s.squeezeReview=null;return say(false,'I could not review the channel on this chart. Nothing applied.');}
      });
      const bound=plotBoundQuestion(q,plotBound);
      if(bound)return withDraft(()=>{
        try{return plotBoundReview(env,s,expected,bound,plotBound);}
        catch{s.plotBound=null;return say(false,'Unable to read that threshold on the current chart. Nothing applied.');}
      });
      const lines=linePairRequest(q);
      if(lines&&(lines.both||lines.pair||linePair))return withDraft(()=>{
        try{return compareLines(env,s,expected,lines,linePair,raw.includes('?'));}
        catch{s.linePair=null;return say(false,'I could not compare these lines on the current chart. Nothing applied.');}
      });
      const markup=prior?.draft===expected&&signalMarkup(q);
      if(markup)return withDraft(()=>{
        if(!sameComparison())return say(false,'The comparison expired or the chart changed. Ask the what-if question again.');
        try{
          const sketch=signalSketch(env,prior,markup);
          if(!sketch.ok)return sketch;
          prior.record.focus=sketch.point;
          s.pendingDrawing=pendingSignal(prior,markup,sketch);
          return say(true,sketch.text);
        }catch{return say(false,'I could not confirm the selected candles. Nothing was drawn.');}
      });
      const outcomes=prior?.draft===expected&&outcomeQuestion(q,prior.record);
      if(outcomes)return withDraft(()=>{
        if(!sameComparison())return say(false,'The comparison expired or the chart changed. Ask the what-if question again.');
        try{return signalOutcomes(env,prior,outcomes);}
        catch{return say(false,'I could not verify the recorded signal windows. Nothing changed.');}
      });
      const context=prior?.draft===expected&&candleContextQuestion(q);
      if(context)return withDraft(()=>{
        if(!sameComparison())return say(false,'The comparison expired or the chart changed. Ask the what-if question again.');
        try{return candleContext(env,prior,context);}
        catch{return say(false,'I could not read the surrounding candles. Nothing changed.');}
      });
      const navigation=prior?.draft===expected&&comparisonNavigation(q);
      if(navigation)return withDraft(async()=>{
        if(/\?\s*$/.test(raw))return say(false,'The chart has not moved. Give the navigation command without a question to move it.');
        const valid=()=>s.ticket===ticket&&s.draft===expected&&s.near&&sameComparison();
        try{return await locateComparison(env,prior,navigation,valid);}
        catch{return say(false,'I could not confirm the chart position. The indicator preview is unchanged.');}
      });
      const evidence=prior?.draft===expected&&evidenceQuestion(q);
      if(evidence)return withDraft(()=>{
        if(!sameComparison())return say(false,'The comparison expired or the chart changed. Ask the what-if question again.');
        try{return explainSample(env,prior,evidence);}
        catch{return say(false,'I could not read those candles again. Nothing changed.');}
      });
      if(prior?.draft===expected&&YES.test(q))return withDraft(()=>{
        s.alternative=prior;
        return say(false,'The original is pending — '+versionLabel(expected)+'. Say “preview that alternative” or “keep the original”, then approve the selected preview.');
      });
      if(prior?.draft===expected&&/^keep (?:the )?original$/.test(q))
        return withDraft(()=>{
          if(/\?\s*$/.test(raw))return say(false,'The original is still pending. Say “keep the original” to dismiss the alternative.');
          s.alternative=null;
          return say(true,'Still pending — '+versionLabel(expected)+'. Nothing applied.');
        });
      if(prior?.draft===expected&&/^(?:explain (?:that|the) alternative|how many (?:bars|candles) does (?:that|the) alternative need|what are (?:that|the) alternative's limits)$/.test(q))
        return withDraft(()=>{
          if(!sameComparison())return say(false,'The comparison expired or the chart changed. Ask the what-if question again.');
          const topic=q.startsWith('what')?'what are its limits':q.startsWith('how')?'how many candles does it need':'explain the formula';
          const reply=explainDraft(topic,prior);
          return say(true,'Alternative only — '+versionLabel(prior)+'\n'+reply.text+'\nThe original is still selected.');
        });
      const hypothetical=alternative(q);
      if(hypothetical)return withDraft(()=>{
        s.alternative=null;
        return compareAlternative(env,s,expected,hypothetical);
      });
      if(/^(?:preview|select|use) (?:that|the) alternative$/.test(q))return withDraft(()=>{
        if(/\?\s*$/.test(raw)||!sameComparison()||!freshSample(env,prior.record))
          return say(false,'Ask a fresh what-if question, then say “preview that alternative”. Nothing changed.');
        return preview(env,{spec:prior.spec,past:[...expected.past,snapshot(expected)],replaces:expected.replaces},
          'Selected the alternative for preview. Nothing applied.');
      });
      if(unresolvedPair.has(expected)){
        if(/^keep (?:the )?current periods$/.test(q)&&!raw.includes('?'))return withDraft(()=>{
          if(expected.chart!==alternativeChart(env))return say(false,'Return to the original chart first.');
          unresolvedPair.delete(expected);
          return say(true,'Kept '+versionLabel(expected)+'. Nothing applied. Say “approve” to apply this preview.');
        });
      }
      const sequence=plotSequence(q);
      if(sequence)return withDraft(()=>composeSequence(raw,sequence,expected,env));
      const stage=stageRequest(q,stageFocus,expected);
      if(stage)return withDraft(()=>{
        s.stageFocus=stageFocus;
        return stageReply(raw,stage,s,expected,stageFocus,env);
      });
      const composition=compositionRequest(q);
      if(composition)return withDraft(()=>composePlots(raw,composition,expected,env));
      const pairEdit=pairRevision(raw,expected,env);
      if(pairEdit)return withDraft(pairEdit);
      const series=plotRevision(q,raw,expected,env);
      if(series)return withDraft(series);
      const scoped=focusedRevision(raw,q,s,expected,plotFocus,env);
      if(scoped)return withDraft(scoped);
      const correction=settingCorrection(raw);
      if(correction)return withDraft(()=>{
        if(expected.chart!==alternativeChart(env))return say(false,'Return to the original chart first. The preview is unchanged.');
        const x=correction.ask?correction:revise(raw,expected.spec,correction);
        if(x.ask)return say(false,x.ask+' The preview is unchanged.');
        return preview(env,{spec:x.spec,past:[...expected.past,snapshot(expected)],replaces:expected.replaces},
          'Corrected '+correction.from+' to '+correction.to+'. Still a preview.');
      });
      const version=versionRequest(q,raw,s.draft,env);
      if(version)return withDraft(version);
      const question=plotQuestion(q,s,expected,plotFocus,env);
      if(question)return withDraft(question);
      const draft=s.draft,reply=explainDraft(q,draft);
      if(reply)return run(()=>{
        const age=env.now()-draft.at;
        return s.near&&s.draft===draft&&age>=0&&age<=15*MIN?reply:say(false,'That preview changed. Ask about the current version.');
      });
    }
    if(claims(raw)){
      const p=parse(raw);
      // other readers own code, structure, blends and the planner's own crosses
      let older=null;try{older=o.plan?.(raw);}catch{}
      const theirs=Array.isArray(older)&&older.length&&older.every(x=>x.do==='chartDrawing')||OTHERS.test(q)||p.ok&&plannerShape(p.spec)&&o.planner?.(raw);
      if(theirs){s.near=false;return null;}
      s.draft=null;s.near=true;
      if(!p.ok)return run(()=>{
        if(p.pair){
          s.asking={type:p.pair,explain:p.explain,at:t,chart:alternativeChart(env)};
          return say(false,p.ask);
        }
        return say(false,p.ask+' Nothing was made. Say the whole request again with that fixed.');
      });
      return run(()=>preview(env,{spec:p.spec,assumed:p.assumed,explain:p.explain}));
    }
    if(s.draft&&(s.near||/indicator/.test(q))){
      if(YES.test(q))return /\?\s*$/.test(String(raw))?run(()=>say(false,'Not applied yet. Say “approve” without a question to apply it.')):withDraft(()=>approve(env));
      if(NO.test(q))return withDraft(()=>{s.draft=null;s.heldRevision=null;return say(true,'Dropped. The chart is as it was.');});
      if(UNDO.test(q))return withDraft(()=>{
        if(/\?\s*$/.test(raw))return say(false,'The preview is unchanged. Say “undo” to go back.');
        if(!expected.past.length){s.draft=null;return say(true,'Dropped the preview. The chart is as it was.');}
        return versionRequest('previous version',raw,expected,env)();
      });
    }
    const last=s.done.at(-1);
    const current=s.near&&(s.draft||last);
    if(current?.spec?.plots?.length&&/^(?:(?:show|list|number)(?: me)? (?:the |my |these )?plots|which plot is which|what are the plots)$/.test(q))
      return run(()=>say(true,plotList(current.spec,!!current.spec.color||current.spec.plots.some(p=>p.plotColor))+'\nUse the plot number to change one series. Flat levels are separate.'));
    if(last&&!s.draft&&(s.near||/indicator/.test(q))&&UNDO.test(q))return run(()=>undo(env));
    const close=near(raw);
    if(close!=null){
      const p=parse('make an indicator of '+close);s.draft=null;s.near=true;
      if(!p.ok)return run(()=>say(false,(/\bstoch(?:astic)?s? ?rsi\b/.test(close)||/^(?:I can’t|Do you mean|A Keltner|Is )/.test(p.ask)?p.ask:'I can’t read that exactly. Do you mean bands (“3 ATR bands around the EMA 20”) or one line (“the EMA 20 plus 3 ATR”)?')+' Nothing was made or drawn.'));
      return run(()=>preview(env,{spec:p.spec,assumed:p.assumed}));
    }
    const base=s.near&&(s.draft||last);
    if(base){
      const x=!/\?$/.test(String(raw).trim())&&revise(raw,base.spec);
      if(x)return (expected?withDraft:run)(()=>{
        if(!expected&&(s.draft||!s.near||s.done.at(-1)!==last))return say(false,'The indicator changed. Review it first.');
        return x.ask?say(false,x.ask+' Nothing changed.'):preview(env,{spec:x.spec,past:expected?[...expected.past,snapshot(expected)]:[],replaces:expected?expected.replaces:last},'Changed: '+x.said+'. Not on the chart yet:');
      });
      if(s.draft&&EDIT.test(q)&&!/^(?:(?:ok|okay|please|and|now)[ ,]+)*(?:add|put|draw)\b/.test(q))return run(()=>say(false,'I did not understand that change, so the preview is unchanged. Change a number, the average type or the colour, or describe the whole indicator again.'));
    }
    s.near=false;return null;
  }
  const release=env=>{const s=STATE.get(env);if(s){s.ticket=null;s.near=false;s.studyNotes=null;s.timeline=null;s.periodGap=null;s.plotFocus=null;s.stageFocus=null;s.revisionFocus=null;s.heldRevision=null;s.plotRepair=null;s.alternative=null;s.pendingDrawing=null;s.recentDraw=false;}};
  const drop=env=>{release(env);STATE.delete(env);};
  const api={near,normal,parse,build,maths,revise,slots,claims,plannerShape,turn,release,drop,ownsComparison,ownsPeriodReply,pausedReview,pausedProgress};
  root.AureumSaturnIndicators=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
