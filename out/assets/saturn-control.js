/* Saturn's hands on the X Charts screen (29 Dec 2026): chart type, what is shown, layout and sync, range, scroll and go to a date,
   replay, watchlist, full screen, panels and dialogs, by words. A message is taken only when every part of it is understood, so the
   older readers keep everything else. It presses the page's own buttons (or AureumPageCompanion.hands where there is none), then reads
   the page again and says "done" only for what it can see. View only: no order, broker, account or settings control is ever pressed. */
(function(root){
  'use strict';
  const COUNT={a:1,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,twenty:20,fifty:50,hundred:100};
  const num=w=>w==null?null:/^\d+$/.test(w)?+w:COUNT[w]??null, N='(\\d+|a|one|two|three|four|five|six|seven|eight|nine|ten|twenty|fifty|hundred)';
  const rx=s=>new RegExp('^(?:'+s.replace(/#/g,N)+')$');
  const ON='(?:show|turn on|switch on|enable|open|display|bring back|unhide)', OFF='(?:hide|turn off|switch off|disable|close|remove)', THE='(?: the| my)?';
  const TYPES=[['hollow','hollow(?: candles?)?'],['heikin','heik[ie]n[ -]?ashi(?: candles?)?'],['volc','volume candles?'],['candles','(?:normal |regular |plain |japanese )?candle(?:s|stick|sticks)?'],
    ['bars','(?:ohlc )?bars?'],['step','step(?: line)?'],['area','area'],['baseline','base ?line'],['hilo','high[ -]?low'],['renko','renko'],['range','range(?: bars?)?'],['lbreak','(?:three )?line break'],['kagi','kagi'],['pnf','(?:point (?:and|&) figure|p ?& ?f|p and f)'],['line','line']];
  const NAMES={candles:'candles',hollow:'hollow candles',heikin:'Heikin-Ashi',bars:'bars',line:'a line',step:'a step line',area:'an area chart',baseline:'a baseline chart',volc:'volume candles',hilo:'high-low',renko:'Renko',range:'range bars',lbreak:'line break',kagi:'Kagi',pnf:'point and figure'};
  // the switches of the chart type menu: [key, words, what to call it]
  const SW=[['vol','volume(?: bars| histogram)?','volume'],['sess','session(?: shading|s)?|trading sessions','session shading'],['brk','(?:daily|day) (?:dividers?|separators?|breaks?|lines)','daily dividers'],
    ['xn','news (?:markers?|on the chart|flags)|(?:chart )?news markers','news markers'],['lvl','previous day(?:\'s)? levels|yesterday\'s levels toggle','the previous day’s levels'],['lg','ohlc(?: readout| values| legend)?|(?:price )?readout','the price readout'],
    ['wm','watermark|market name (?:behind the candles|watermark)','the watermark'],['ba','bid ?ask(?: lines?)?|bid and ask(?: lines?)?','the bid and ask lines']];
  const SYNC=[['cross','cross ?hairs?','the crosshair'],['k','markets?|symbols?','the market'],['tf','time ?frames?|intervals?','the timeframe'],['time','time|scrolling|scroll','the time position'],['range','date ?range|range','the date range'],['type','chart type|type','the chart type']];
  const RANGE={1:'one day',5:'five days',30:'one month',90:'three months',180:'six months',365:'one year',0:'all of the loaded history'};
  // dialogs: [id, words, button that opens it, Tools-menu row]
  const PANELS=[['indicators','indicators?(?: list| menu| panel| dialog| search)?','#cp-b-ind'],['look','(?:chart )?colou?rs?(?: menu| panel| settings)?|(?:chart )?background','#cp-b-look'],
    ['type','chart types?(?: menu| list)?|chart menu','#cp-b-type'],['layouts','(?:saved )?layouts?(?: menu| panel| and sync)?|sync (?:menu|settings)','#cp-b-sync'],['tz','time ?zones?(?: menu| list)?','#cp-st-clock'],
    ['keys','(?:keys?(?: and tips)?|keyboard shortcuts|shortcuts|hot ?keys)(?: list)?','#cp-b-help'],['tools','tools(?: menu| panel)?','#cp-b-shot'],['strat','strategy tester','#cp-b-shot','strat'],
    ['alerts','alerts? (?:panel|list|menu|window)','#cp-b-shot','alerts'],['evidence','chart data(?: and| &) evidence','#cp-b-shot','evidence'],['symbol','(?:market|symbol) search|search markets?|markets? (?:search|list|picker)','#cp-b-sym'],
    ['tf','time ?frame (?:menu|list|picker)','#cp-b-tf']];
  const TITLE={indicators:'the indicators',look:'the colours',type:'the chart type menu',layouts:'layouts and sync',tz:'the time zones',keys:'the keys and tips',tools:'the tools',strat:'the strategy tester',alerts:'the alerts list',evidence:'the chart data panel',symbol:'the market search',tf:'the timeframe menu'};
  const MONTHS=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'], MW='(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
  const PAGES={studio:['/studio','the Studio'],'morning page':['/morning','the Morning page']};

  // "3 march 2025", "march 2025", "2025-03-03 14:30", "yesterday", "10 days ago": the UTC date text the page's own Go to a date reads
  function dateOf(text,now){
    const t=String(text).replace(/,/g,' ').replace(/\b(\d+)(?:st|nd|rd|th)\b/g,'$1').replace(/\b(?:the|of)\b/g,' ').replace(/\s+/g,' ').trim();
    const iso=ms=>new Date(ms).toISOString().slice(0,10), mk=(y,m,d,h)=>{const x=Date.UTC(y,m,d);const D=new Date(x);return D.getUTCFullYear()===y&&D.getUTCMonth()===m&&D.getUTCDate()===d&&y>=1990&&x<=now?iso(x)+(h||''):null;};
    const this_=new Date(now).getUTCFullYear();let m;
    const time=s=>{const x=/^(.*?)(?: at)? (\d{1,2}):(\d\d)$/.exec(s);return x&&+x[2]<24&&+x[3]<60?[x[1],' '+x[2].padStart(2,'0')+':'+x[3]]:[s,''];};
    const [d,h]=time(t);
    if((m=/^(\d{4})-(\d\d?)-(\d\d?)$/.exec(d)))return mk(+m[1],m[2]-1,+m[3],h);
    if(d==='yesterday')return iso(now-864e5)+h;
    if((m=/^last (sun|mon|tues|wednes|thurs|fri|satur)day$/.exec(d))){const want=['sun','mon','tues','wednes','thurs','fri','satur'].indexOf(m[1]),back=(new Date(now).getUTCDay()-want+7)%7||7;return iso(now-back*864e5)+h;}
    if((m=/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(d)))return mk(+m[3],m[2]-1,+m[1],h);   // day first, as the site writes dates
    if((m=rx('# (day|week|month)s? ago').exec(d)))return iso(now-num(m[1])*{day:1,week:7,month:30}[m[2]]*864e5)+h;
    const month=w=>MONTHS.indexOf(w.slice(0,3));
    let day=null,mon=null,year=null;
    if((m=new RegExp('^(\\d{1,2}) '+MW+'(?: (\\d{4}))?$').exec(d))){day=+m[1];mon=month(m[2]);year=m[3];}
    else if((m=new RegExp('^'+MW+' (\\d{1,2})(?: (\\d{4}))?$').exec(d))){mon=month(m[1]);day=+m[2];year=m[3];}
    else if((m=new RegExp('^'+MW+' (\\d{4})$').exec(d))){mon=month(m[1]);day=1;year=m[2];}
    else return null;
    if(year)return mk(+year,mon,day,h);
    return mk(this_,mon,day,h)||mk(this_-1,mon,day,h);   // without a year, the last time that date has passed (on the page: the year on screen, when that is an earlier one)
  }

  // a month named as a whole ("january 2024"): its first and last moment
  function monthOf(text,now){
    const m=new RegExp('^(?:the month of )?'+MW+' (\\d{4})$').exec(String(text).trim());if(!m)return null;
    const mon=MONTHS.indexOf(m[1].slice(0,3)),y=+m[2],from=Date.UTC(y,mon,1);if(y<1990||from>now)return null;
    return {from:from/1000,to:Date.UTC(y,mon+1,1)/1000,name:['January','February','March','April','May','June','July','August','September','October','November','December'][mon]+' '+y};
  }

  // a day and a month said without a year
  const noYear=t=>new RegExp('\\b'+MW+'\\b').test(t)&&!/\b\d{4}\b/.test(t)?{noYear:true}:{};

  // Absolute positions count the displayed bars from the oldest loaded one.
  // Keep unqualified “show last N candles” for existing study follow-ups.
  const windowCount=w=>num(w)??({eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,thirty:30,forty:40,sixty:60,seventy:70,eighty:80,ninety:90,'one hundred':100,'two hundred':200,'five hundred':500,'one thousand':1000})[w];
  function barWindow(q){
    const count=windowCount;
    const m=/^(fit|zoom (?:in |out )?to|frame|show(?: me)?) (?:the )?(last|latest|newest|oldest|first) ([a-z0-9]+(?: hundred| thousand)?) (?:loaded )?(?:bars|candles)(?: ending ([a-z0-9]+(?: hundred| thousand)?) (?:bars?|candles?) ago)?( on (?:the )?(?:screen|chart)| in view)?$/.exec(q);
    if(m&&(!m[1].startsWith('show')||m[4]||m[5])){
      const n=count(m[3]),offset=m[4]?count(m[4]):0,first=/^(oldest|first)$/.test(m[2]);
      if(Number.isSafeInteger(n)&&Number.isSafeInteger(offset)&&!(first&&m[4]))return {a:'window',k:first?'start':'end',n,offset};
    }
    const span=/^(?:fit|show(?: me)?|zoom to|frame) (?:the )?loaded (?:candles|bars) (\d{1,7}) (?:through|to) (\d{1,7})$/.exec(q);
    return span?{a:'window',k:'start',offset:+span[1]-1,n:+span[2]-span[1]+1}:null;
  }
  const windowName=x=>x.k==='start'?'loaded bars '+(x.offset+1)+' through '+(x.offset+x.n):
    x.offset?x.n+' bars ending '+x.offset+' bars ago':'the latest '+x.n+' loaded bars';
  const windowError=(x,total)=>{
    if(!Number.isSafeInteger(x.n)||x.n<8||x.n>5000||!Number.isSafeInteger(x.offset)||x.offset<0||!Number.isSafeInteger(x.n+x.offset))
      return 'Use 8 to 5000 bars in ascending order. Loaded bar numbers start at 1.';
    if(Number.isSafeInteger(total)&&x.n+x.offset>total)return 'This window needs '+(x.n+x.offset)+' loaded bars. Only '+total+' are available.';
  };
  function windowBounds(x,s){
    const start=x.k==='start'?x.offset:s.bars-x.offset-x.n;
    return {start,end:start+x.n-1};
  }
  function windowFits(x,s){
    const {start,end}=windowBounds(x,s);
    return Number.isFinite(s.from)&&Number.isFinite(s.to)&&Math.max(0,Math.ceil(s.from))===start&&Math.min(s.bars-1,Math.floor(s.to))===end;
  }
  function clause(q,now){
    let m;
    q=q.replace(/\bcandels?\b/g,'candles').replace(/\bzom\b/g,'zoom');
    if((m=/^(.+?) instead of (?:the )?(?:candles|candlesticks|line|bars)$/.exec(q)))q='switch to '+m[1];
    q=q.replace(/^(?:make it|put it (?:on|in)|go back to|back to|can i (?:get|see|have)|could i (?:get|see|have)|give me|let me see|i want(?: to see)?) (?=\S)/,(w)=>/^(?:go back to|back to) /.test(w)&&/(?:now|latest|start|live)\b/.test(q)?w:'switch to ');
    // zoom and the number of candles on screen
    const window=barWindow(q);if(window)return window;
    if((m=/^(?:switch to )?(?:zoom (in|out)|(?:show |see )?(more|fewer|less) (?:candles|bars))(?: (?:a )?(bit|little|lot)(?: more)?| (alot)| (more|further))?$/.exec(q)))
      return {a:'zoom',in:m[1]?m[1]==='in':m[2]!=='more',f:/lot/.test(m[3]||m[4]||'')?2.5:/bit|little/.test(m[3]||'')?1.25:1.5};
    if((m=/^(?:show|open|bring up)(?: me)?(?: the)? (?:pine |script )editor$/.exec(q)))return {a:'pine',on:true};
    if(/^(?:close|hide)(?: the)? (?:(?:pine |script )?editor)$/.test(q))return {a:'pine',on:false};
    if(/^(?:close|hide)(?: the)? strategy tester$/.test(q))return {a:'closestrat'};
    if(/^(?:start|begin)(?: a| the)? (?:bar )?replay$/.test(q))return {a:'rpstart',days:1};
    if((m=/^replay (?:from|since) (.+)$/.exec(q))){const d=dateOf(m[1],now);if(d){const days=Math.round((Date.parse(new Date(now).toISOString().slice(0,10))-Date.parse(d.slice(0,10)))/864e5);if(days>=0&&days<=2000){const at=d.slice(11);if(days||at)return {a:'rpstart',days,...(at?{at}:{}),...noYear(m[1])};}}}
    if(/^(?:stop|exit|end|leave|close|quit)(?: the)? replay(?: mode)?$/.test(q))return {a:'rp',k:'exit'};
    if(/^(?:(?:jump|go|take me|scroll|bring me)(?: back)? to (?:now|today|the present|live|the (?:latest|newest|current) (?:candle|bar|price))|(?:show (?:me )?)?(?:the )?(?:latest|newest) (?:candle|bar))$/.test(q))return {a:'edge',k:'end'};
    if((m=/^(?:scroll|pan|move|go)(?: the chart)? (back|left|forwards?|right)(?: in time)?(?: (?:a )?(bit|little|lot))?$/.exec(q))&&(!/^go back$/.test(q)))
      return {a:'scroll',dir:/back|left/.test(m[1])?-1:1,n:m[2]?(m[2]==='lot'?200:20):null};
    if(/^(?:show (?:me )?)?(?:ytd|year to date)(?: view)?$/.test(q)){const y=new Date(now).getUTCFullYear();return {a:'span',from:Date.UTC(y,0,1)/1000,to:now/1000+86400,name:'the year to date'};}
    if((m=rx('(?:show (?:me )?)?(?:a )?# ?(day|month|year)s? view').exec(q))){const n=num(m[1]),d=m[2]==='day'?n:m[2]==='month'?(n===12?365:n*30):n*365;if([1,5,30,90,180,365].includes(d))return {a:'range',d};}
    if(/^fit (?:all )?(?:the )?(?:data|history)(?: on (?:the )?(?:screen|chart))?$/.test(q))return {a:'range',d:0};
    if(/^reset(?: the)? chart view$/.test(q))return {a:'auto'};
    if((m=/^(?:(?:show|go to|jump to|take me to)(?: me)? )?(.+)$/.exec(q))&&q!==m[1]){const M=monthOf(m[1],now);if(M)return {a:'span',...M};}
    if((m=/^(?:take|move|bring) (?:the chart|me) to (.+)$/.exec(q))){const d=dateOf(m[1],now);if(d)return {a:'date',d,...noYear(m[1])};}
    if((m=rx('(?:split(?: (?:it|the screen|the chart))? (?:in)?to) #').exec(q))){const n=num(m[1]);if(n>=1&&n<=4)return {a:'layout',n};}
    if((m=rx('(?:(?:switch to )?(?:a )?layout (?:with |of )?)?# (?:charts? |panels? )?stacked').exec(q))&&num(m[1])===2)return {a:'layout',n:2,id:'1x2'};
    if((m=/^(add|put|remove|delete|take) (.+?) (?:to|on|onto|from|off)(?: my| the)? watch ?list$/.exec(q))&&!/^(?:this|it|the current)\b/.test(m[2]))return {a:'wlm',name:m[2],on:/^(?:add|put)$/.test(m[1])};
    if(/^(?:candles|candlesticks|hollow candles|volume candles)$/.test(q))return {a:'type',k:q.startsWith('hollow')?'hollow':q.startsWith('volume')?'volc':'candles'};
    for(const [k,w] of TYPES){
      if(rx('(?:(?:switch|change|set|go|turn)(?: (?:the )?chart)?(?: (?:to|into))? |(?:use|show)(?: me)? )(?:an? )?(?:'+w+')(?: chart)?').test(q)&&!(k==='line'&&!/chart|^(?:switch|change|set)/.test(q)))return {a:'type',k};
      if(rx('(?:an? )?(?:'+w+') chart(?: type)?').test(q))return {a:'type',k};
      if((k==='heikin'||k==='renko'||k==='kagi')&&rx(w).test(q))return {a:'type',k};
    }
    for(const [k,w] of SW){
      if((m=rx('('+ON+'|'+OFF+')'+THE+' (?:'+w+')(?: (on|off))?').exec(q))){if(k==='lvl'&&/^(?:show|display|remove)\b/.test(q))continue;return {a:'sw',k,on:!rx(OFF).test(m[1])&&m[2]!=='off'};}
      if((m=rx('(?:'+w+') (on|off)').exec(q)))return {a:'sw',k,on:m[1]==='on'};
    }
    if((m=rx('(?:('+ON+'|'+OFF+') |)(?:the )?(log(?:arithmic)?|percent(?:age)?|%) (?:price )?(?:scale|axis)(?: (on|off))?').exec(q))||(m=rx('(?:switch|change|set)(?: the)? (?:price )?scale to() (log(?:arithmic)?|percent(?:age)?)()').exec(q)))
      return {a:'scale',k:/^log/.test(m[2])?'log':'pct',on:!(m[1]&&rx(OFF).test(m[1]))&&m[3]!=='off'};
    if(/^(?:(?:use |switch to |back to )?(?:a |the )?(?:normal|linear|regular) (?:price )?scale)$/.test(q))return {a:'scale',k:'normal'};
    if(/^(?:auto(?:matic)?(?: |-)?scale|fit (?:the )?(?:price )?scale|fit (?:the )?price)$/.test(q))return {a:'auto'};
    if((m=rx('(?:(?:show|open|use|give me|split(?: (?:it|the screen|the chart))? into|go to|switch to|make it) )?(?:me )?(#|single|just one) (?:charts?|panels?)(?: (?:layout|view|side by side))?').exec(q))){const n=num(m[1])??1;if(n>=1&&n<=4)return {a:'layout',n};}
    if((m=rx('(?:select|focus(?: on)?|activate|go to|switch to|click)(?: the)? (?:chart|panel)(?: number)? #').exec(q)))return {a:'panel',n:num(m[1])};
    if((m=/^(?:(sync|link|unsync|unlink)(?: the)? (.+?)(?: (?:on|across|between) (?:all )?(?:the )?(?:charts|panels))?|(?:stop|turn off) syncing(?: the)? (.+?))$/.exec(q))){
      const word=(m[2]||m[3]).replace(/^(?:all )?/,'');const hit=SYNC.find(([,w])=>rx(w).test(word));if(hit)return {a:'sync',k:hit[0],on:/^(?:sync|link)$/.test(m[1]||'')};}
    if((m=rx('(?:'+ON+'|'+OFF+')'+THE+' (?:watch ?list)(?: panel)?').exec(q)))return {a:'wl',on:!rx(OFF+'.*').test(q)};
    if(/^(?:show|open|switch to)(?: the)? data (?:panel|tab|window)$/.test(q))return {a:'side',k:'dt'};
    if(/^(?:add|put)(?: (?:this|it|the current)(?: market| one| chart)?)?(?: (?:to|on|in))(?: my| the)? watch ?list$/.test(q))return {a:'watch'};
    if((m=rx('('+ON+'|'+OFF+')'+THE+' (?:drawing (?:tool ?bar|tools|rail)|draw(?:ing)? buttons)').exec(q)))return {a:'rail',on:!rx(OFF).test(m[1])};
    if((m=rx('('+ON+'|'+OFF+')'+THE+' (?:(?:time )?range(?:s| buttons| bar| strip)|status bar|bottom bar)').exec(q)))return {a:'strip',on:!rx(OFF).test(m[1])};
    if((m=rx('(show|unhide|bring back|hide)(?: all)?'+THE+' (?:of )?(?:my )?drawings').exec(q)))return {a:'drawings',on:m[1]!=='hide'};
    if((m=rx('(show|unhide|bring back|hide)(?: all)?'+THE+' indicators').exec(q)))return {a:'indhide',on:m[1]!=='hide'};
    if((m=rx('(?:show|zoom(?: out| in)? to|set(?: the)? range to)(?: me)?(?: the)? (?:last |past )?# ?(day|week|month|year)s?(?: range)?').exec(q))&&(/range|^zoom|last|past/.test(q))){
      const n=num(m[1]),days=m[2]==='day'?n:m[2]==='week'?(n===1?5:0):m[2]==='month'?n*30:n*365,d=days===360?365:days;if([1,5,30,90,180,365].includes(d))return {a:'range',d};}
    if((m=rx('(?:show|zoom(?: out| in)? to)(?: me)? (?:the )?(?:last|past) (day|month|year)').exec(q)))return {a:'range',d:{day:1,month:30,year:365}[m[1]]};
    if((m=/^(1d|5d|1m|3m|6m|1y|all)(?: time)? range$|^range (1d|5d|1m|3m|6m|1y|all)$/.exec(q)))return {a:'range',d:{'1d':1,'5d':5,'1m':30,'3m':90,'6m':180,'1y':365,all:0}[m[1]||m[2]]};
    if(/^(?:show|zoom(?: out)? to)(?: me)? (?:all(?: of)?(?: the)? (?:history|data|candles)|everything on the chart|the whole (?:history|chart))$/.test(q))return {a:'range',d:0};
    if((m=rx('(?:scroll|pan|move)(?: the chart)? (back|left|backwards?|forwards?|right)(?: in time)?(?: (?:by )?# (?:candles?|bars?))?').exec(q)))return {a:'scroll',dir:/^(?:back|left)/.test(m[1])?-1:1,n:m[2]?num(m[2]):null};
    if(/^(?:(?:scroll|go|jump)(?: back)? to (?:the )?(?:start|beginning)(?: of (?:the )?(?:chart|history|data))?|(?:show )?(?:the )?(?:oldest|first) candle)$/.test(q))return {a:'edge',k:'start'};
    if(/^(?:scroll|go|jump) to (?:the )?(?:end|right edge)(?: of (?:the )?chart)?$/.test(q))return {a:'edge',k:'end'};
    if((m=/^(?:go|jump|scroll|take me|move)(?: (?:back|the chart))? to (.+)$|^(?:show|take)(?: me)? (?:the chart (?:on|at|for) )(.+)$|^show me (.+)$/.exec(q))){const d=dateOf(m[1]||m[2]||m[3],now);if(d)return {a:'date',d,...noYear(m[1]||m[2]||m[3])};}
    // replay: only the words that need a replay; with none running the plain ones are left to the other readers
    if(/^(?:pause|hold|stop)(?: the)? replay$/.test(q)&&!/^stop/.test(q))return {a:'rp',k:'pause'};
    if(/^(?:play|resume|continue|run|unpause)(?: the)? replay$/.test(q))return {a:'rp',k:'play'};
    if(/^(?:pause|play|resume)$/.test(q))return {a:'rp',k:q==='pause'?'pause':'play',soft:true};
    if((m=rx('(?:step|go)(?: the replay)? (forwards?|back(?:wards?)?)(?: (?:by )?# (?:candles?|bars?|steps?))?(?: (?:in|on) (?:the )?replay)?').exec(q)))return {a:'rp',k:/^f/.test(m[1])?'fwd':'back',n:m[2]?num(m[2]):1,soft:q.startsWith('go ')&&!/replay/.test(q)};
    if((m=rx('replay (?:of )?(?:the )?(?:last|past) # days?').exec(q))){const n=num(m[1]);if(n>=1&&n<=999)return {a:'rpstart',days:n};}
    if((m=/^(next|previous|one more) (?:candle|bar)$/.exec(q)))return {a:'rp',k:m[1]==='previous'?'back':'fwd',n:1,soft:true};
    if(/^restart(?: the)? replay$|^replay from the start(?: again)?$/.test(q))return {a:'rp',k:'restart'};
    if((m=/^(?:(?:set )?(?:the )?replay speed(?: to)? |replay (?:at )?)(1|2|5|10) ?(?:x|times)?$/.exec(q)))return {a:'speed',v:+m[1]};
    if((m=/^(?:(?:make the )?replay (faster|slower)|(speed up|slow down) (?:the )?replay)$/.exec(q)))return {a:'speed',step:/faster|speed up/.test(m[0])?1:-1};
    if(/^(?:(?:show )?(?:the )?chart only(?: mode| view)?|(?:turn on |enter )?focus mode(?: on)?|hide everything (?:but|except) the chart|hide (?:the |all (?:the )?)?(?:tool ?bars?|menus))$/.test(q))return {a:'focus',on:true};
    if(/^(?:(?:exit|leave|turn off|close)(?: the)? (?:chart only|focus mode)(?: mode| view)?|focus mode off|(?:show|bring back)(?: the)? (?:tool ?bars?|menus))$/.test(q))return {a:'focus',on:false};
    if(/^(?:(?:go |enter |switch to |turn on )?full[ -]?screen(?: mode)?(?: on)?|make (?:it|the chart) full[ -]?screen)$/.test(q))return {a:'full',on:true};
    if(/^(?:(?:exit|leave|close|turn off|stop)(?: the)? full[ -]?screen(?: mode)?|full[ -]?screen off)$/.test(q))return {a:'full',on:false};
    if((m=/^(?:(?:set|change|switch)(?: the)? (?:chart )?time ?zone to |(?:show|use)(?: the)? (?:times? in |chart in ))(.+?)(?: time)?$|^(?:use |switch to )(.+?) time(?: ?zone)?$|^(london|new york|tokyo|sydney|dubai|utc|hong kong|singapore|frankfurt) time$/.exec(q)))
      return {a:'tz',name:(m[1]||m[2]||m[3]).replace(/^(?:my |this )/,'')};
    if(/^(?:close|dismiss|hide|shut)(?: (?:it|this|that))?(?:(?: the)? (?:menu|pop ?up|panel|window|dialog|box))?$/.test(q)&&q.split(' ').length>1)return {a:'close',soft:!/menu|pop|panel|window|dialog|box/.test(q)};
    for(const [id,w,button,row] of PANELS)if(rx('(?:open|show|bring up|pull up|view)(?: me)?(?: the| my)? (?:'+w+')').test(q))return {a:'open',id,button,row};
    if((m=/^(?:open|go to|take me to)(?: the)? (studio|morning page)(?: page)?$/.exec(q)))return {a:'page',k:m[1]};
    // controls it never presses
    if(/^(?:open|show|go to|click|press|use)(?: the| my)? (?:trade (?:panel|ticket|button|window)|trading (?:panel|account)|paper (?:trading )?account|broker (?:settings|connection)|account (?:menu|settings))$|^(?:sign|log) (?:me )?out$/.test(q))return {a:'refuse'};
    return null;
  }

  // Recognise labels before looking at dates, chart numbers and replay counts.
  // A standalone "step forward" is a replay control, not a list label.
  function listed(q){
    const marker=/(?:^| +)(?:step (?:number )?(one|two|three|four|five|six|seven|eight|nine|ten|\d{1,2})(?:[.:),]| *[-–—])?|\((\d{1,2})\)|(\d{1,2})[.:)]|((?:first|second|third|fourth|fifth|sixth)(?:ly)?)[,:]?)(?= |$)/g;
    const found=[...q.matchAll(marker)];
    if(!found.length||found[0].index!==0)return null;
    // The period in "step two, select chart 2. Step three..." ends a sentence.
    const style=m=>m[1]?1:m[2]?2:m[3]?3:4;
    const labels=found.filter((m,i)=>style(m)===style(found[0])&&
      !(m[3]&&/\.$/.test(m[0])&&/ (?:chart|panel|pane) *$/.test(q.slice(0,m.index))));
    const ord=['first','second','third','fourth','fifth','sixth'];
    const parts=labels.map((m,i)=>q.slice(m.index+m[0].length,labels[i+1]?.index)
      .trim().replace(i+1<labels.length?/(?:[,.;]? (?:and then|then|and)|[,.;])$/ : /[.]$/,'').trim());
    const gap=labels.findIndex((m,i)=>(m[4]?ord.indexOf(m[4].replace(/ly$/,''))+1:num(m[1]||m[2]||m[3]))!==i+1);
    return {parts,gap};
  }
  // Only share a verb when every item names a chart switch. Keep drawing
  // requests and indicator names available to their own parsers.
  function switchList(text){
    const names=text.replace(/^(?:both|all of) /,'').replace(/\bbid and ask\b/g,'bidask')
      .split(/ *, *(?:and )?| (?:and|plus|&) /);
    const labels=names.map(name=>{
      const bare=name.replace(/^(?:my|the) /,'');
      return SW.find(([,pattern])=>rx(pattern).test(bare));
    });
    return labels.every(Boolean)?[...new Map(labels.map(row=>[row[0],row])).values()]:null;
  }
  function switchCommand(q){
    const suffix=/^(?:turn|switch|put) (.+?) (on|off)$/.exec(q);
    const prefix=/^(show|display|hide|turn on|turn off|switch on|switch off|enable|disable|bring back|unhide) (.+)$/.exec(q);
    if(!suffix&&!prefix)return null;
    const labels=switchList(suffix?suffix[1]:prefix[2]);
    if(!labels||labels.some(([key])=>key==='lvl'&&/^(?:show|display) /.test(q)))return null;
    const on=suffix?suffix[2]==='on':!/^(?:hide|turn off|switch off|disable)$/.test(prefix[1]);
    return labels.map(([k])=>({a:'sw',k,on}));
  }
  function readRequest(text,now,allowGaps=false){
    if(typeof text!=='string'||text.length>240)return null;
    let q=text.toLowerCase().replace(/(?:^|\r?\n)[ \t]*[-*•] +/g,(_,i)=>i?'; ':'').replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().replace(/[.!?]+$/,'');
    q=q.replace(/^(?:(?:hey |ok |okay )?saturn[,:]? )?(?:(?:please|pls|can you|could you|would you|will you) )*/,'').replace(/(?:,? (?:please|pls|for me|thanks|again))+$/,'').replace(/(\bto)? now$/,(m,to)=>to?m:'');
    if(!q)return null;
    const grouped=switchCommand(q);
    if(grouped)return grouped.length>6?{error:'Give me up to six chart controls at a time. No chart steps ran.'}:{actions:grouped};
    const read=p=>{
      const bare=p.replace(/^(show|bring|pull) me (?=the |my )/,'$1 ');
      return clause(p,now)||(bare!==p?clause(bare,now):null)||(allowGaps&&previewGap(p))||null;
    };
    const whole=read(q);
    if(whole&&!['wlm','tz'].includes(whole.a))return {actions:[whole]};
    const sequence=listed(q);
    // Do not let free-form timezone or watchlist names swallow later commands.
    const split=p=>p.replace(/\bpoint and figure\b/g,'point & figure').replace(/\bp and f\b/g,'p & f').replace(/\bbid and ask\b/g,'bidask').replace(/\bkeys and tips\b/g,'keys').replace(/\bchart data and evidence\b/g,'chart data & evidence').replace(/\blayouts and sync\b/g,'layouts')
      .replace(/(\d), (?=\d{4}\b)/g,'$1 ')
      .replace(/(?:[,.;]? )(?:(?:and )?(?:then|after that|next up|finally|lastly|once that['’]s done)|next(?! (?:bar|candle)\b))\b[:,]? */g,';')
      .split(/ *; */).flatMap(piece=>switchCommand(piece)?[piece]:piece.split(/,? and (?:also )?| *, */)).map(s=>s.trim().replace(/^(?:please|also) /,''));
    const parts=(sequence?.parts||[q]).flatMap(split);
    if(!sequence&&parts.length===1)return whole?{actions:[whole]}:null;
    const expanded=parts.flatMap(p=>(switchCommand(p)||[read(p)]).map(action=>({action,p})));
    const actions=expanded.map(item=>item.action);
    if(!actions.some(x=>x&&!x.soft))return null;
    const reject=message=>({error:message+' No chart steps ran.'});
    if(actions.length>6)return reject('Give me up to six chart controls at a time.');
    if(sequence&&sequence.gap!==-1)return reject('Check the step numbers. I expected step '+(sequence.gap+1)+' here.');
    // A bare replay verb is unambiguous only after a named replay command.
    let replay=false;
    for(const [i,x] of actions.entries()){
      if(!x||x.soft&&!(x.a==='rp'&&replay)){
        if(sequence||!expanded[i].p)return reject('Please clarify action '+(i+1)+' before I start.');
        return null;
      }
      if(x.a==='rpstart'||x.a==='rp'||x.a==='speed')replay=x.k!=='exit';
    }
    return {actions};
  }
  function parse(text,now=Date.now()){return readRequest(text,now)?.actions||null;}

  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  async function poll(test,ms=2500,guard){
    const end=Date.now()+ms;
    for(let i=0;;i++){
      if(i)guard();
      if(test())return true;
      const left=end-Date.now();
      if(left<=0)return false;
      await sleep(Math.min(left,i===0?16:i===1?40:60));
    }
  }
  const day=t=>new Date(t*1000).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}),span=v=>(v.toTime-v.fromTime)/86400;
  // older candles can arrive after a move: wait until the number held stands still
  async function settle(read,ready){
    const first={...read()};
    // X Charts preloads at the left edge. Only take the short path when
    // the requested view is complete and outside that preload region.
    if(ready&&!first.hole&&Number.isFinite(first.from)&&Number.isFinite(first.to)&&
       first.from>=Math.max(150,first.to-first.from)&&ready(first)){
      await sleep(32);
      const next=read();
      if(!next.hole&&next.fromTime===first.fromTime&&next.toTime===first.toTime&&
         next.bars===first.bars&&next.lastTime===first.lastTime&&ready(next))return next;
    }
    let was=-1,v=first;
    for(let i=0;i<12;i++){await sleep(350);v=read();if(v.bars===was)return v;was=v.bars;}
    return v;
  }
  const ok=text=>({ok:true,text}), no=text=>({ok:false,text});

  async function one(x,env,before){
    const d=env.doc,P=env.page,H=P?.hands,st=()=>H.state(),q=s=>d.querySelector(s),press=s=>{
      const e=q(s);if(!e||e.disabled||e.getAttribute?.('aria-disabled')==='true')return false;
      e.click();return true;
    };
    if(x.a==='refuse')return no('I don’t touch trading, broker or account controls.');
    if(x.a==='page'){const [href,name]=PAGES[x.k];env.go?env.go(href):d.defaultView.location.assign(href);return ok('Opening '+name+'.');}
    if(!H||!before)return no('X Charts is still loading. Try again in a moment.');
    const s={...before},pop=q('#cp-pop'),pal=q('#cp-pal');
    const current=H.navigationGuard?.();
    function confirmTarget(allowReplayChange=false){
      const v=st();
      if(env.cancelled?.()||!v||P!==env.page||H!==P.hands||v.act!==s.act||v.k!==s.k||v.tf!==s.tf||
        (current&&!current(allowReplayChange))||(!allowReplayChange&&!!s.replay!==!!v.replay)){
        throw Object.assign(Error('The active chart changed. Ask again on the intended panel.'),{plain:true,chartChanged:true});
      }
      return v;
    }
    const until=(test,ms)=>poll(test,ms,()=>{
      if(env.cancelled?.()||P!==env.page||H!==P.hands||
        (current&&x.a!=='layout'&&x.a!=='panel'&&!current(x.a==='rpstart'||x.a==='rp'&&x.k==='exit')))
        throw Object.assign(Error('The active chart changed. Ask again on the intended panel.'),{plain:true,chartChanged:true});
    });
    const menu=async()=>!!pop&&press('#cp-b-type')&&until(()=>!pop.hidden&&pop.classList.contains('typem'));
    const choose=selector=>{confirmTarget();return press(selector);};
    switch(x.a){
      case 'type':{
        if(s.type===x.k)return ok('Already showing '+NAMES[x.k]+'.');
        if(!await menu()||!choose('#cp-pop [data-ty="'+x.k+'"]')){if(!env.cancelled?.())H.close();return no('This chart does not offer '+NAMES[x.k]+'.');}
        return await until(()=>st().type===x.k)?ok('The chart now shows '+NAMES[x.k]+'.'):no('I pressed '+NAMES[x.k]+' but the chart did not change.');
      }
      case 'sw':{
        const name=SW.find(y=>y[0]===x.k)[2],word=x.on?'on':'off';
        if(x.restoreFrom!==undefined&&s[x.k]!==x.restoreFrom)return no(name+' changed before this restore step. I left it alone.');
        if(s[x.k]===x.on)return ok(name[0].toUpperCase()+name.slice(1)+' is already '+word+'.');
        if(!pop||!q('#cp-b-type'))return no('The chart type menu is unavailable. I couldn’t change '+name+'.');
        if(!await menu()){if(!env.cancelled?.())H.close();return no('The chart type menu didn’t open. I couldn’t change '+name+'.');}
        const checked=confirmTarget();
        if(typeof checked[x.k]!=='boolean'){H.close();return no('I can’t read the setting for '+name+'. I left it alone.');}
        if(x.restoreFrom!==undefined&&checked[x.k]!==x.restoreFrom){H.close();return no(name+' changed while opening the menu. I left it alone.');}
        if(checked[x.k]===x.on){H.close();return ok('The setting for '+name+' is already '+word+'.');}
        const control=q('#cp-pop [data-sw="'+x.k+'"]');
        if(!control||control.disabled||control.getAttribute?.('aria-disabled')==='true'){
          H.close();return no('The chart type menu has no available switch for '+name+'. I left it alone.');
        }
        control.click();
        const done=await until(()=>st()[x.k]===x.on);confirmTarget();H.close();return done?ok('Turned '+word+' '+name+'.'):no('I could not turn '+word+' '+name+'.');
      }
      case 'scale':{
        if(x.k==='normal'){if(s.log)press('#cp-b-log');if(s.pct)press('#cp-b-pct');return await until(()=>!st().log&&!st().pct)?ok('The price scale is the normal one.'):no('The scale did not change.');}
        const name=x.k==='log'?'logarithmic':'percent';
        if(s[x.k]!==x.on)press('#cp-b-'+x.k);
        const other=x.k==='log'?'pct':'log';
        return await until(()=>st()[x.k]===x.on)?ok('The '+name+' price scale is '+(x.on?'on':'off')+'.'+(s[other]&&!st()[other]?' I turned the '+(other==='pct'?'percent':'logarithmic')+' scale off: only one of the two can be on.':'')):no('The scale did not change.');
      }
      case 'auto':return press('#cp-b-auto')?ok('Pressed Auto on the selected chart.'):no('Auto is unavailable on this chart.');
      case 'layout':{
        if(x.id)H.layout(x.id);else if(!press('#cp-lay [data-n="'+x.n+'"]'))return no('This layout is unavailable.');
        return await until(()=>{const v=st();return v.n===x.n&&(!x.id||v.lay===x.id);})?ok('Showing '+x.n+(x.n===1?' chart.':' charts.')):no('The layout did not change.');
      }
      case 'panel':{
        if(!(x.n>=1&&x.n<=s.n))return no('There is no chart '+x.n+' on screen.');
        await P.pet.do({do:'panel',n:x.n});return st().act===x.n-1?ok('Chart '+x.n+' is selected.'):no('That chart did not become the selected one.');
      }
      case 'sync':{
        const name=SYNC.find(y=>y[0]===x.k)[2];
        if(!!s.syn[x.k]===x.on)return ok('Sync of '+name+' is already '+(x.on?'on':'off')+'.');
        if(!pop||!press('#cp-b-sync')||!await until(()=>!pop.hidden&&q('#cp-pop [data-syn="'+x.k+'"]')))return no('The sync menu did not open.');
        if(!choose('#cp-pop [data-syn="'+x.k+'"]')){H.close();return no('This sync switch is unavailable.');}
        const done=await until(()=>!!st().syn[x.k]===x.on);confirmTarget();H.close();
        return done?ok('Sync of '+name+' is '+(x.on?'on':'off')+'.'+(s.n===1?' It takes effect with more than one chart.':'')):no('The sync switch did not change.');
      }
      case 'wl':{
        if(s.wl!==x.on)press('#cp-b-wl');
        return await until(()=>st().wl===x.on)?ok('The watchlist is '+(x.on?'open.':'hidden.')):no('The watchlist did not change.');
      }
      case 'side':{
        if(!s.wl)press('#cp-b-wl');press('#cp-side [data-t="'+x.k+'"]');
        return await until(()=>q('#cp-side [data-t="'+x.k+'"]')?.getAttribute('aria-pressed')==='true'&&st().wl)?ok('The data panel is open.'):no('The data panel did not open.');
      }
      case 'watch':{
        if(s.watch.includes(s.k))return ok(s.label+' is already on your watchlist.');
        press('#cp-wl-add');return await until(()=>st().watch.includes(s.k))?ok('Added '+s.label+' to your watchlist.'):no('It was not added.');
      }
      case 'rail':{
        const shown=()=>!d.body.hasAttribute('data-rail-off'),b=q('#cp-rail-switch');if(!b)return no('This screen has no drawing toolbar switch. Press Draw.');
        if(shown()!==x.on)b.click();return await until(()=>shown()===x.on)?ok('The drawing toolbar is '+(x.on?'shown.':'hidden.')):no('The drawing toolbar did not change.');
      }
      case 'strip':{
        const shown=()=>d.body.hasAttribute('data-strip'),b=q('#cp-strip-switch');if(!b)return no('This screen has no switch for the range bar.');
        if(shown()!==x.on)b.click();return await until(()=>shown()===x.on)?ok('The range bar is '+(x.on?'shown.':'hidden.')):no('The range bar did not change.');
      }
      case 'drawings':{
        const hidden=()=>d.documentElement.hasAttribute('data-dr-hidden'),b=q('#ms-dr-bar [data-dh]');if(!b)return no('The drawing tools are not ready yet.');
        if(hidden()===x.on)b.click();return await until(()=>hidden()!==x.on)?ok(x.on?'Your drawings are shown.':'Drawings are hidden, not deleted. Say “show drawings” to bring them back.'):no('The drawings did not change.');
      }
      case 'indhide':{
        if(!s.ind)return ok('There are no indicators on the chart.');
        H.indHidden(!x.on);const want=x.on?0:s.ind;
        return await until(()=>st().indOff===want)?ok(x.on?'The indicators are shown.':'The indicators are hidden, not removed. Say “show indicators” to bring them back.'):no('The indicators did not change.');
      }
      case 'range':{
        if(!s.bars)return no('The candles are still loading.');
        const good=v=>v.fromTime!=null&&v.toTime!=null&&span(v)>=x.d*.85&&span(v)<=x.d*1.15+4&&v.lastTime-v.toTime<4*86400;
        let v=s;
        // pressed again while older candles keep arriving, then only what is on screen is reported
        for(let i=0;i<6;i++){
          const count=v.bars;
          if(!press('#cp-ranges [data-d="'+x.d+'"]'))return no('This range is unavailable on the chart.');
          const changed=await until(()=>st().range===x.d);confirmTarget();
          if(!changed)return no('The range did not change.');
          await settle(confirmTarget,x.d?good:null);v=confirmTarget();
          if(!x.d||v.bars===count||span(v)>=x.d*.85)break;
        }
        // the range ends at the latest candle and is as long as asked, neither shorter nor longer
        if(x.d&&!good(v)){const end=v.lastTime;await H.span(end-x.d*86400,end+1);await settle(confirmTarget,good);v=confirmTarget();}
        if(v.fromTime==null||v.toTime==null)return no('I could not read what the chart shows.');
        const seen=day(v.fromTime)+' to '+day(v.toTime);
        if(!x.d)return ok('The chart shows all of the loaded history: '+seen+'.');
        return good(v)?ok('The chart shows '+RANGE[x.d]+': '+seen+'.'):no('I asked for '+RANGE[x.d]+', but the screen only shows '+seen+' (about '+Math.max(1,Math.round(span(v)))+' days). Try a higher timeframe, such as 4h or D.');
      }
      case 'scroll':case 'edge':{
        if(!s.bars||s.from==null)return no('The candles are still loading.');
        const by=x.a==='edge'?x.k:x.dir*(x.n||Math.max(5,Math.round((s.to-s.from)*.6)));const moved=H.scroll(by);
        if(!moved)return no(x.a==='edge'?'The chart is already there.':'It did not move: that is as far as the loaded candles go.');
        if(!await until(()=>{const v=st();return v.fromTime!==s.fromTime||v.toTime!==s.toTime;},1500))return no('The chart did not move.');
        if(x.a==='edge')return ok(x.k==='start'?'At the oldest loaded candle.':'At the latest candle.');
        return ok('Scrolled '+(moved<0?'back ':'forward ')+Math.round(Math.abs(moved))+' candles.');
      }
      case 'date':{
        if(!s.bars)return no('The candles are still loading.');
        const at=Date.parse(x.d.replace(' ','T')+(x.d.length>10?'Z':'T00:00:00Z'))/1000;await H.fill(at-15*86400,at+15*86400);
        // A partial fill can still cover the date. A different chart never can.
        confirmTarget();
        const r=await H.goDate(x.d);confirmTarget();if(!r)return no('I could not show '+x.d+' on this chart.');
        // Older adapters expose only goDate's confirmed timestamp.
        const visible=await until(()=>{const v=confirmTarget();return !('fromTime' in v||'toTime' in v)||
          v.fromTime!=null&&v.toTime!=null&&v.fromTime<=r.time&&r.time<=v.toTime;},200);
        confirmTarget();const shownAt=new Date(r.time*1000).toISOString().slice(0,10);
        if(!visible)return no('I could not confirm '+shownAt+' in the visible chart range.');
        if(r.kind==='before')return no(x.d+' is before the loaded candles. Showing the oldest one, '+shownAt+'.');
        if(r.kind==='after')return no(x.d+' is past the history shown. Showing its latest candle, '+shownAt+'.');
        return ok('Showing '+shownAt+(r.kind==='break'?', the next candle after '+x.d:'')+' (UTC).');
      }
      case 'window':{
        const problem=windowError(x,s.bars);
        if(problem)return no(problem);
        if(!Number.isSafeInteger(s.bars)||!Number.isFinite(s.from)||!Number.isFinite(s.to)||s.to<=s.from)return no('The visible bar positions are unavailable.');
        if(s.replay&&s.replay.playing!==false)return no('Pause replay before fitting a fixed set of bars.');
        const {start,end}=windowBounds(x,s);
        const label='Loaded bars '+(start+1)+' through '+(end+1)+' ('+x.n+' in view).'+
          (['renko','range','lbreak','kagi','pnf'].includes(s.type)?' These are generated display bars.':'')+
          (!s.replay&&end===s.bars-1?' The latest bar may still be forming.':'');
        if(windowFits(x,s))return ok('Already in position. '+label);
        if(typeof H.zoom!=='function'||typeof H.scroll!=='function')return no('This chart cannot fit an exact bar window.');
        const read=()=>{
          const v=confirmTarget();
          if(v.n!==s.n||v.type!==s.type||v.bars!==s.bars||v.lastTime!==s.lastTime||v.replay?.at!==s.replay?.at||v.replay?.playing!==s.replay?.playing)
            throw Object.assign(Error('The displayed history changed. Check the view before trying again.'),{plain:true,chartChanged:true});
          return v;
        };
        const width=v=>v.to-v.from;
        const resize=async target=>{
          const v=read();
          if(!H.zoom(target/width(v)))return false;
          return until(()=>Math.abs(width(read())-target)<.01,500);
        };
        // The screen ignores zoom changes smaller than one logical bar.
        const delta=Math.abs(width(s)-x.n);
        if(delta>=.01&&delta<1.01&&!await resize(x.n>4997?x.n-3:x.n+3))return no('I could not adjust the bar spacing. Check the visible range.');
        if(delta>=.01&&!await resize(x.n))return no('The chart could not fit that width. Check the visible range.');
        const v=read();
        if(!windowFits(x,v)){
          const shift=end+.5-v.to;
          H.scroll(Math.abs(shift)<.5?Math.sign(shift)*.5:shift);
        }
        if(!await until(()=>windowFits(x,read()),500))return no('I could not confirm the exact visible bars. Check the chart before continuing.');
        const final=read();
        if(!windowFits(x,final))return no('The chart moved before I could confirm the requested bars.');
        return ok(label);
      }
      case 'zoom':{
        const was=s.to-s.from;let width;
        if(!H.zoom(x.in?1/x.f:x.f))return no(x.in?'It is as close as it goes.':'It is as far out as it goes.');
        const changed=await until(()=>{const v=st();width=v.to-v.from;return x.in?width<was-.5:width>was+.5;},1500);
        return changed?ok((x.in?'Zoomed in: about ':'Zoomed out: about ')+Math.round(width)+' candles wide.'):no('The zoom did not change.');
      }
      case 'span':{
        const moved=await H.span(x.from,x.to);confirmTarget();if(!moved)return no('I have no candles for '+x.name+' on this chart.');
        const end=Math.min(x.to,Date.now()/1000);
        const whole=v=>v.fromTime!=null&&v.toTime!=null&&v.fromTime<x.from+5*86400&&v.toTime>end-5*86400&&v.fromTime>x.from-5*86400&&v.toTime<x.to+5*86400;
        await settle(confirmTarget,whole);
        const v=confirmTarget();
        if(v.fromTime==null||v.toTime==null)return no('I could not read what the chart shows.');
        const seen=day(v.fromTime)+' to '+day(v.toTime);
        return whole(v)?ok('Showing '+x.name+': '+seen+'.'):no('I could not fit '+x.name+' exactly. The screen shows '+seen+'.');
      }
      case 'pine':{
        const on=()=>q('#cp-b-pine')?.getAttribute('aria-expanded')==='true';if(on()!==x.on)press('#cp-b-pine');
        return await until(()=>on()===x.on)?ok(x.on?'Opened the script editor.':'Closed the script editor.'):no('The script editor did not change.');
      }
      case 'closestrat':{
        const on=()=>!pop.hidden&&pop.classList.contains('strat');if(!on())return no('The strategy tester is not open.');
        H.close();return await until(()=>!on())?ok('Closed the strategy tester.'):no('It is still open.');
      }
      case 'wlm':{
        const m=H.market(x.name);if(!m)return no('I don’t have a market called “'+x.name+'” here.');
        if(s.watch.includes(m.k)===x.on)return ok(m.label+(x.on?' is already on your watchlist.':' is not on your watchlist.'));
        H.watch(m.k,x.on);return await until(()=>st().watch.includes(m.k)===x.on)?ok(x.on?'Added '+m.label+' to your watchlist.':'Removed '+m.label+' from your watchlist. Say “add '+x.name+' to my watchlist” to put it back.'):no('The watchlist did not change.');
      }
      case 'rpstart':{
        const exit=()=>(d.querySelector('.cp-cell.act')||d.querySelector('.cp-cell'))?.querySelector('[data-rp="exit"]')?.click();
        if(st().replay){exit();if(!await until(()=>!st().replay))return no('I could not close the replay that is running.');}
        confirmTarget(true);
        const from=Math.floor(Date.now()/864e5)*86400-x.days*86400,[hh,mm]=(x.at||'0:0').split(':'),when=from+hh*3600+mm*60,want=day(from)+(x.at?' '+x.at+' UTC':''),far=' Try a higher timeframe, such as '+(st().sec<14400?'4h or D':'D')+'.';
        // the chart needs some candles before the start to read
        const filled=await H.fill(from-40*Math.max(st().sec,3600)-5*86400,Date.now()/1000);
        confirmTarget(true);if(st().replay)throw Object.assign(Error('Replay changed. Ask again.'),{plain:true,chartChanged:true});
        if(!filled)return no('I could not load the candles back to '+want+' on this timeframe, so no replay was started.'+far);
        let text='';try{text=await P.pet.do({do:'replay',days:x.days||1});}catch(e){return no('The replay from '+want+' did not start.'+far);}
        confirmTarget(true);const r=st().replay;if(!r)return no('The replay did not start.');
        if(x.days&&(r.time-from>4*86400||from-r.time>86400)){const got=day(r.time);exit();return no('I could only have started on '+got+', not '+want+', so no replay is running.'+far);}
        if(x.at||!x.days){
          const moved=H.replayAt(when),t=st().replay?.time;if(!moved){exit();return no('I could not start at '+want+', so no replay is running.');}
          const at=new Date(t*1000).toISOString().slice(0,16).replace('T',' ')+' UTC';
          return ok('Replay started at '+at+(t===when?'.':', the first candle from '+want+'.'));
        }
        return ok(text+(day(r.time)===want?'':' That is the first candle from '+want+'.'));
      }
      case 'rp':case 'speed':{
        if(x.k==='exit'){if(!s.replay)return ok('No replay is running.');d.querySelector('.cp-cell [data-rp="exit"]')&&(d.querySelector('.cp-cell.act')||d.querySelector('.cp-cell')).querySelector('[data-rp="exit"]').click();return await until(()=>!st().replay)?ok('Replay closed. You are back on live candles.'):no('The replay is still running.');}
        if(!s.replay)return no('No replay is running. Say “replay the last 3 days” to start one.');
        const cell=()=>d.querySelector('.cp-cell.act')||d.querySelector('.cp-cell'),btn=k=>cell()?.querySelector('[data-rp="'+k+'"]'),R=()=>st().replay;
        if(x.a==='speed'){
          const L=[1,2,5,10],want=x.v||L[Math.max(0,Math.min(3,L.indexOf(s.replay.speed)+x.step))];
          for(let i=0;i<4&&R()&&R().speed!==want;i++)btn('speed')?.click();
          return R()?.speed===want?ok('Replay speed is '+want+'×.'):no('The speed did not change.');
        }
        if(x.k==='play'||x.k==='pause'){
          const want=x.k==='play';if(s.replay.playing!==want)btn('play')?.click();
          return await until(()=>R()&&R().playing===want,800)?ok(want?'The replay is playing.':'The replay is paused.'):no(want&&s.replay.at>=s.replay.end?'The replay is at the last loaded candle.':'The replay did not change.');
        }
        if(x.k==='restart'){btn('restart')?.click();return R()?.at===R()?.start?ok('The replay is back at its start.'):no('The replay did not restart.');}
        let n=0;
        for(let i=0;i<Math.min(x.n||1,200);i++){
          if(i&&i%8===0&&env.previewScope){
            const at=R()?.at;
            await sleep(0);
            if(confirmTarget().replay?.at!==at)return no('Replay moved separately after '+n+' steps. I stopped there.');
          }
          if(env.cancelled?.())break;
          const was=R()?.at,b=btn(x.k);if(!b||b.disabled)break;
          b.click();if(R()?.at===was)break;n++;
        }
        return n?ok('Stepped '+(x.k==='fwd'?'forward ':'back ')+n+(n===1?' candle.':' candles.')+(n<x.n?' That is as far as it goes.':'')):no('The replay cannot step further that way.');
      }
      case 'focus':{
        const on=()=>d.body.hasAttribute('data-focus');if(on()!==x.on)press(x.on?'#cp-b-focus':'#cp-focus-x');
        return await until(()=>on()===x.on)?ok(x.on?'Chart only. Say “show the toolbar” to bring it back.':'The toolbar is back.'):no('The view did not change.');
      }
      case 'full':{
        const on=()=>!!d.fullscreenElement;
        if(on()!==x.on)press('#cp-b-fs');
        return await until(()=>on()===x.on,1500)?ok(x.on?'Full screen. Press Esc or say “exit full screen” to leave.':'Left full screen.'):no('The browser did not allow it from a message. Press the Full screen button.');
      }
      case 'tz':{
        if(!pop||!press('#cp-st-clock')||!await until(()=>!pop.hidden&&pop.classList.contains('tzp')))return no('The time zone list did not open.');
        const want=/^(?:device|local|my|this device|my device)$|device/.test(x.name)?'this device':x.name;
        const row=[...pop.querySelectorAll('[data-tz]')].find(b=>(b.querySelector('span')?.textContent||'').toLowerCase().includes(want));
        if(!row){H.close();return no('I have no time zone called “'+x.name+'” here.');}
        const key=row.dataset.tz,label=row.querySelector('span').textContent;confirmTarget();row.click();
        return await until(()=>st().tz===key)?ok(key?'The charts read in '+label+' time.':'The charts read in this device’s time.'):no('The time zone did not change.');
      }
      case 'close':{
        if(pop.hidden&&pal.hidden)return no('No menu or panel is open on the chart.');
        H.close();return await until(()=>pop.hidden&&pal.hidden)?ok('Closed.'):no('It is still open.');
      }
      case 'open':{
        H.close();
        if(!press(x.button))return no('That is not offered on this screen.');
        if(x.row){if(!await until(()=>!pop.hidden&&q('#cp-pop [data-t="'+x.row+'"]')))return no('The tools menu did not offer it.');choose('#cp-pop [data-t="'+x.row+'"]');}
        const seen=x.id==='symbol'?()=>!pal.hidden:x.row?()=>!pop.hidden&&!q('#cp-pop [data-t="'+x.row+'"]')&&!!pop.textContent.trim():()=>!pop.hidden&&!!pop.textContent.trim();
        return await until(seen)?ok('Opened '+TITLE[x.id]+'.'):no('I could not open '+TITLE[x.id]+'.');
      }
    }
    return no('I can’t do that on this page.');
  }

  // "12 January" while the screen shows 2025 means 2025
  function yearOnScreen(x,s){
    if(!x.noYear||!s?.toTime)return x;const y=new Date(s.toTime*1000).getUTCFullYear(),now=new Date();if(y>=now.getUTCFullYear())return x;
    if(x.a==='date')return {...x,d:y+x.d.slice(4)};
    const then=new Date(Math.floor(Date.now()/864e5)*864e5-x.days*864e5);then.setUTCFullYear(y);return {...x,days:Math.round((Math.floor(Date.now()/864e5)*864e5-then.getTime())/864e5)};
  }
  // candles that are not loaded sit side by side on the chart: say so
  const holed=s=>s?.hole?' Note: nothing is loaded between '+day(s.hole[0])+' and '+day(s.hole[1])+', so those two sides sit next to each other on the chart.':'';

  // A stop retires this exact run. An adapter may still finish an operation
  // already sent to it, so its result cannot authorize later clicks.
  const runs=new WeakMap();
  // Keep a short-lived description, not a replayable command or adapter output.
  const stoppedRuns=new WeakMap();
  function controlLabel(x){
    const toggle=x.on?'show ':'hide ';
    switch(x.a){
      case 'panel':return 'select panel '+x.n;
      case 'layout':return 'arrange '+x.n+' panel'+(x.n===1?'':'s');
      case 'sw':return toggle+(SW.find(y=>y[0]===x.k)?.[2]||'display setting');
      case 'sync':return (x.on?'sync ':'stop syncing ')+(SYNC.find(y=>y[0]===x.k)?.[2]||'panels');
      case 'type':return 'switch to '+(NAMES[x.k]||'another chart type');
      case 'scale':return 'change price scaling';
      case 'zoom':return 'zoom '+(x.in?'in':'out');
      case 'window':return 'fit '+windowName(x);
      case 'scroll':return 'scroll '+(x.dir<0?'back':'forward')+(x.n?' by up to '+x.n+' candles':'');
      case 'edge':return 'go to the '+(x.k==='start'?'oldest':'latest')+' candle';
      case 'range':return 'fit '+(RANGE[x.d]||'the selected range');
      case 'open':return 'open '+(TITLE[x.id]||'the menu');
      case 'page':return 'open '+(PAGES[x.k]?.[1]||'another page');
      case 'speed':return 'change replay speed'+(x.v?' to '+x.v+'×':'');
      case 'rp':return ({fwd:'step forward in',back:'step back in',play:'play',pause:'pause',exit:'exit',restart:'restart'})[x.k]+' replay';
    }
    const item={wl:'watchlist',rail:'drawing toolbar',strip:'range bar',drawings:'drawings',indhide:'indicators',pine:'script editor'}[x.a];
    return item?toggle+item:({auto:'automatic scaling',date:'go to date',span:'show date range',rpstart:'start replay',
      watch:'add to watchlist',wlm:'edit watchlist',tz:'change time zone',close:'close menu',closestrat:'close strategy tester',
      full:'change full screen mode',focus:'change toolbar visibility',side:'open data panel'})[x.a]||'chart control';
  }
  function stoppedQuestion(text,env,scope){
    if(typeof text!=='string'||text.length>140)return null;
    const q=text.trim().toLowerCase().replace(/\s+/g,' ').replace(/^please /,'').replace(/[.?!]+$/,'');
    const detail=/^(?:explain|show|what happened (?:at|to)) (?:stopped )?chart control step (\d{1,2}|one|two|three|four|five|six)$/.exec(q);
    const filter=/^(?:show|list|read)(?: me)? (?:the )?(completed|remaining|skipped|unconfirmed|failed) chart controls?$/.exec(q);
    const review=/^(?:what happened (?:to|with) (?:the |my )?(?:stopped )?chart controls|(?:show|review|recap) (?:the |my )?stopped chart controls|which chart controls (?:ran|were skipped|are left|are unconfirmed)|what remains of (?:the |my )?chart controls)$/.test(q);
    if(!detail&&!filter&&!review)return null;
    const saved=stoppedRuns.get(scope);
    return {actions:[],run:async()=>{
      const age=saved&&Date.now()-saved.at;
      if(!saved||stoppedRuns.get(scope)!==saved||saved.hands!==env.page?.hands||env.cancelled?.()||!(age>=0&&age<120000))
        return no('No recent stopped chart controls to review on this page.');
      const index=detail?num(detail[1])-1:null;
      if(detail&&!saved.labels[index])return no('Choose a chart control step from 1 to '+saved.labels.length+'.');
      const part=filter?.[1]||(/ ran$/.test(q)?'completed':/ unconfirmed$/.test(q)?'unconfirmed':/ skipped$| are left$|^what remains/.test(q)?'skipped':'all');
      const rows=[];
      saved.labels.forEach((label,i)=>{
        const status=i<saved.done?'Completed':i===saved.unknown?'Unconfirmed':i===saved.failed?'Failed':'Skipped';
        if(detail?i!==index:part!=='all'&&status.toLowerCase()!==(part==='remaining'?'skipped':part))return;
        rows.push((i+1)+'. '+status+' — '+label+'.');
      });
      const lines=['Last stopped chart controls. This describes the earlier request, not the current screen.',
        ...(rows.length?rows:['No '+part+' controls.'])];
      if(saved.unknown!=null)lines.push('Step '+(saved.unknown+1)+' may still finish. Check it on the chart before repeating it.');
      lines.push('Nothing was retried. Ask separately for any skipped controls you still want.');
      return ok(lines.join('\n'));
    }};
  }
  function interrupt(scope){
    const job=runs.get(scope);
    if(!job)return false;
    job.stopped=true;
    job.stop();
    return true;
  }
  async function perform(actions,env){
    const scope=env.previewScope||env;
    if(runs.has(scope))return no('A chart control is still running. Wait for it to finish or stop it first.');
    reviewRequests.delete(scope);
    if(previews.get(scope)?.paused||previews.get(scope)?.rebuild)previews.delete(scope);
    stoppedRuns.delete(scope);
    const job={stopped:false,scope,hands:env.page?.hands};
    job.signal=new Promise(resolve=>{job.stop=resolve;});
    runs.set(scope,job);
    const guarded=Object.create(env,{cancelled:{value:()=>job.stopped||env.cancelled?.()}});
    try{return await sequence(actions,guarded,job);}
    finally{runs.delete(scope);}
  }
  async function sequence(actions,env,job){
    if(actions.some(x=>x.a==='refuse'))return no('I don’t touch trading, broker or account controls. No steps ran.');
    if(actions.slice(0,-1).some(x=>x.a==='page'))return no('Opening another page would interrupt the remaining chart steps. Put that step last. No steps ran.');
    if(actions.length>1&&actions.every(x=>x.a==='sw')){
      const s=env.page?.hands?.state?.(),missing=actions.filter(x=>typeof s?.[x.k]!=='boolean');
      if(missing.length)return no('I can’t read these display settings yet — '+missing.map(x=>SW.find(y=>y[0]===x.k)[2]).join(', ')+'. No chart steps ran.');
    }
    if(actions.length>1&&actions.some(x=>x.a==='panel')){
      let count=env.page?.hands?.state()?.n;
      for(const x of actions){
        if(x.a==='layout')count=x.n;
        if(x.a==='panel'&&Number.isInteger(count)&&(x.n<1||x.n>count))
          return no('Chart '+x.n+' is unavailable at that step. Choose a panel from 1 to '+count+' or change the layout first. No steps ran.');
      }
    }
    const said=[];
    const stopped=(done,unknown=null,failed=null)=>{
      if(job.dropped||job.hands!==env.page?.hands)return no(said.join('\n'));
      stoppedRuns.set(job.scope,{at:Date.now(),hands:job.hands,labels:actions.map(controlLabel),done,unknown,failed});
      return no([...said,'Ask “review stopped chart controls” for the step list.'].join('\n'));
    };
    for(const [i,x] of actions.entries()){
      let r,reportedFailure=false;
      try{
        const H=env.page?.hands,before=H?.state(),act=before?.act,k=before?.k,tf=before?.tf,replay=!!before?.replay;
        const guard=actions.length>1&&H?.navigationGuard?.();
        if(env.cancelled?.()){said.push('The request was interrupted. I stopped here.');return stopped(i);}
        r=await Promise.race([one(H&&before?yearOnScreen(x,before):x,env,before),job.signal]);
        if(job.stopped)throw Error('Stopped');
        reportedFailure=r?.ok===false;
        const after=H?.state();
        // A deliberate panel or layout change establishes a new target. Other
        // controls must still be on the original chart before the next step.
        const changeReplay=x.a==='rpstart'||x.a==='rp'&&x.k==='exit';
        if(env.cancelled?.()||H!==env.page?.hands)r=no('The request was interrupted. I stopped here.');
        else if(r.ok&&(x.a==='panel'&&after?.act!==x.n-1||x.a==='layout'&&after?.n!==x.n))
          r=no('The selected panel or layout changed before I could continue.');
        else if(r.ok&&actions.length>1&&H&&!['panel','layout','page'].includes(x.a)&&
          (!after||after.act!==act||after.k!==k||after.tf!==tf||(!changeReplay&&!!after.replay!==replay)||guard&&!guard(changeReplay)))
          r=no('The active chart changed. Check the result on the intended panel before continuing.');
        else if(r.ok&&x.a==='window'&&(!after||after.act!==act||after.k!==k||after.tf!==tf||after.type!==before.type||after.bars!==before.bars||after.lastTime!==before.lastTime||!windowFits(x,after)))
          r=no('I could not confirm the requested bars on the original panel.');
        else if(H&&/^(?:date|span|range|scroll|edge|window)$/.test(x.a))r={...r,text:r.text+holed(after)};
      }catch(e){r=no(e?.chartChanged?e.message:'That did not work'+(e?.plain?': '+e.message:'.'));}
      if(job.stopped)r=no('Stop requested. I can’t confirm this step. It may still finish on the chart. Check the selected panel before trying it again.');
      if(!r.ok){
        const left=actions.length-i-1;
        said.push((actions.length>1?'Step '+(i+1)+' of '+actions.length+' stopped. ':'')+r.text);
        if(left)said.push('Skipped '+left+' remaining '+(left===1?'step.':'steps.'));
        if(!job.stopped&&actions.length===1)return no(said.join('\n'));
        return reportedFailure&&!job.stopped?stopped(i,null,i):stopped(i,i);
      }
      said.push(r.text);
      // Synchronous controls otherwise run back to back in microtasks.
      // Let a stop click through, then verify the new target before continuing.
      if(env.previewScope&&i+1<actions.length){
        const hands=env.page?.hands;
        const key=()=>{const v=hands?.state();return v&&JSON.stringify([v.act,v.n,v.k,v.tf,!!v.replay]);};
        const left=actions.length-i-1;
        const halt=why=>{said.push(why+' Skipped '+left+' remaining '+(left===1?'step.':'steps.'));return stopped(i+1);};
        try{
          const before=key(),same=hands?.navigationGuard?.();
          await Promise.race([sleep(0),job.signal]);
          if(env.cancelled?.())return halt('Stopped after step '+(i+1)+'.');
          if(!before||hands!==env.page?.hands||key()!==before||same&&!same(false))
            return halt('The active chart changed before the next step.');
        }catch{return halt('I couldn’t verify the selected chart before the next step.');}
      }
    }
    return ok(said.join('\n'));
  }

  // A temporary reference to a panel, never a saved scan or an instruction to
  // restore a symbol, timeframe, viewport or replay position.
  const scanPins=new WeakMap(),scanRequests=new WeakMap();
  function scanGrid(env,scope){
    try{
      const hands=env.page?.hands,s=hands?.state(),state=scope.chartState?.();
      if(!state||state.ready===false||![1,2,3,4].includes(s?.n)||s.n!==state.layout||s.act+1!==state.activeChart)return null;
      const rows=[];
      for(let n=1;n<=s.n;n++){
        const cx=scope.drawingChart({...state,activeChart:n});
        if(!cx||rows.some(r=>r.cx===cx)||cx.visible?.()===false)return null;
        const k=cx.market(),tf=cx.interval();
        if(!k||!tf)return null;
        rows.push({n,cx,k,tf,tz:cx.TZ,replay:!!cx.replay()});
      }
      const active=rows[s.act];
      if(!active||active.k!==state.market||active.tf!==state.frame||active.k!==s.k||active.tf!==s.tf||active.replay!==!!s.replay)return null;
      return {hands,lay:s.lay,rows,active};
    }catch{return null;}
  }
  const sameScanRow=(a,b)=>!!a&&!!b&&a.cx===b.cx&&a.n===b.n&&a.k===b.k&&a.tf===b.tf&&a.tz===b.tz&&a.replay===b.replay;
  const scanLabel=r=>'panel '+r.n+' ('+r.k+' '+r.tf+')';
  const candleUTC=t=>new Date(t*1000).toISOString().slice(0,19).replace('T',' ')+' UTC';
  function scanViewport(row){
    try{
      const {cx,tz}=row,bars=cx.bars(),range=cx.chart.timeScale().getVisibleLogicalRange();
      const offset=tz==='UTC'?0:tz;
      if(!Array.isArray(bars)||!bars.length||!Number.isFinite(range?.from)||!Number.isFinite(range.to)||
        range.from>=range.to||!Number.isInteger(offset)||Math.abs(offset)>86400)return null;
      // Count candles whose centres are on screen, excluding empty space on either side.
      const start=Math.max(0,Math.ceil(range.from)),end=Math.min(bars.length-1,Math.floor(range.to));
      if(start>end)return {empty:true};
      const times=[];
      for(let i=start;i<=end;i++){
        const stamp=bars[i]?.time;
        if(!Number.isSafeInteger(stamp)||Math.abs(stamp)>253402214399||i>start&&stamp<=bars[i-1].time)return null;
        times.push(stamp-offset);
      }
      return {row,times,bars,first:times[0],last:times.at(-1),before:start,after:bars.length-1-end};
    }catch{return null;}
  }
  function scanChanges(previous,a,b,shared){
    if(!previous)return no('I need a smaller reference view. Compare scan ranges with at most 4,096 visible candles per panel.');
    const describe=(title,old,times)=>{
      const before=new Set(old),current=new Set(times);
      const entered=times.filter(t=>!before.has(t)),left=old.filter(t=>!current.has(t));
      if(!entered.length&&!left.length)return title+' unchanged ('+times.length+' opens).';
      const change=(list,verb)=>list.length+' '+verb+(list.length?' starting at '+candleUTC(list[0]):'');
      return title+' went from '+old.length+' to '+times.length+' opens. '+change(entered,'added')+', '+change(left,'removed')+'.';
    };
    const oldB=new Set(previous.b);
    return ok([describe('Panel '+a.row.n,previous.a,a.times),describe('Panel '+b.row.n,previous.b,b.times),
      describe('Shared coverage',previous.a.filter(t=>oldB.has(t)),shared),
      'These are changes in visible opening times since the comparison. They don’t confirm a change to the data feed.'].join(' '));
  }
  function inspectScanCandle(pin,topic,a,b,shared,aligned){
    const pick=topic.pick;
    let index=pick==='latest'||pick==='last'?shared.length-1:pick==='first'?0:Number(pick)-1;
    if(pick==='previous'||pick==='next'||pick==='same'){
      if(pin.cursor==null)return no('Inspect the first or latest shared candle first.');
      index=shared.indexOf(pin.cursor);
      if(index<0)return no('The inspected opening time is no longer visible on both panels. Pick a new shared candle.');
      index+=pick==='previous'?-1:pick==='next'?1:0;
    }
    if(index<0||index>=shared.length)return no('There are '+shared.length+' shared opens. Choose a candle from 1 to '+shared.length+'.');
    const time=shared[index],fields=['open','high','low','close'];
    const read=v=>{
      const i=v.before+v.times.indexOf(time),bar=v.bars[i];
      if(!fields.every(k=>Number.isFinite(bar[k]))||bar.high<Math.max(bar.open,bar.close)||bar.low>Math.min(bar.open,bar.close))return null;
      return {bar,tail:i===v.bars.length-1,text:scanLabel(v.row)+' — '+fields.map(k=>k+' '+bar[k]).join(', ')+'.'};
    };
    const x=read(a),y=read(b);
    if(!x||!y)return no('I can’t verify all four prices on both panels at '+candleUTC(time)+'. No candle was selected.');
    pin.cursor=time;
    const diff=fields.filter(k=>x.bar[k]!==y.bar[k]);
    const detail=!aligned?'Only the opening time is aligned across these markets or intervals.':
      diff.length?'The following fields differ — '+diff.join(', ')+'.':'All four displayed prices match.';
    return ok('Shared candle '+(index+1)+' of '+shared.length+' at '+candleUTC(time)+'. '+x.text+' '+y.text+' '+detail+
      (x.tail||y.tail?' The last loaded candle may still be forming.':''));
  }
  function explainScanGaps(a,b,aa,bb,from,to,caveat){
    const explain=(v,other)=>{
      let outside=0,inside=0,first=null;
      for(const t of v.times){
        if(t<from||t>to)outside++;
        else if(!other.has(t)){inside++;first??=t;}
      }
      return 'Panel '+v.row.n+' has '+outside+(outside===1?' open':' opens')+' outside the common span and '+inside+' unmatched inside it'+
        (inside?', starting at '+candleUTC(first):'')+'.';
    };
    const detail=explain(a,bb)+' '+explain(b,aa);
    const tips=caveat?'Check the market and interval before comparing bars.':'Check the visible dates and session settings. A timestamp alone cannot confirm a feed outage.';
    return ok(detail+caveat+' '+tips);
  }
  function compareScanWindows(pin,active,topic,info){
    const target=pin.target;
    if(active.replay)return no(info+'The selected panel is in replay. I can’t compare it with a live view.');
    if(active.n===target.n)return no(info+'Select another panel to compare its current view with this one.');
    if(topic.follow&&!sameScanRow(pin.compared,active))return no('The selected comparison panel changed. Say “compare scan ranges” for the new pair.');
    const a=scanViewport(target),b=scanViewport(active);
    for(const [row,v] of [[target,a],[active,b]]){
      if(!v)return no('I can’t verify the visible candle times on '+scanLabel(row)+'. Check the time scale and loaded candles.');
      if(v.empty)return no('No candle centres are visible on '+scanLabel(row)+'. Pan back over the loaded bars to compare.');
    }
    pin.compared=active;
    // Keep only bounded UTC timestamps for the explicit comparison, never prices.
    // Reading a follow-up should not silently replace the reference window.
    if(!topic.follow||topic.key==='summary'){
      delete pin.cursor;
      pin.reference=a.times.length<=4096&&b.times.length<=4096?{a:a.times,b:b.times}:null;
    }
    const label=v=>'Panel '+v.row.n,span=v=>label(v)+' shows '+v.times.length+' candle centres from '+candleUTC(v.first)+' to '+candleUTC(v.last)+'.';
    const counts=v=>label(v)+' has '+v.before+' earlier and '+v.after+' later loaded candles outside the view.';
    const from=Math.max(a.first,b.first),to=Math.min(a.last,b.last),aligned=target.k===active.k&&target.tf===active.tf;
    const caveat=aligned?'':' Different markets or intervals. Matching opening times alone don’t make the candles equivalent.';
    const earlier=a.first===b.first?'Both start together.':label(a.first<b.first?a:b)+' starts earlier.';
    const later=a.last===b.last?'Both end together.':label(a.last>b.last?a:b)+' ends later.';
    if(topic.key==='edges')return ok(info+earlier+' '+later+' '+counts(a)+' '+counts(b));
    if(topic.key==='count'){
      const diff=a.times.length-b.times.length;
      return ok(info+(diff===0?'Both show '+a.times.length+' candles.':label(diff>0?a:b)+' shows '+Math.abs(diff)+' more candles.')+' '+span(a)+' '+span(b)+caveat);
    }
    // The two timelines may have holes. Compare exact UTC opens, never infer bars
    // from wall time or label an absence as a feed outage.
    const aa=new Set(a.times),bb=new Set(b.times);
    const shared=a.times.filter(t=>bb.has(t));
    if(topic.key==='changes')return scanChanges(pin.reference,a,b,shared);
    if(from>to)return ok(info+span(a)+' '+span(b)+' The visible opening times don’t overlap. '+label(a.last<b.first?a:b)+' ends before the other starts. Check the date ranges first.');
    if(topic.key==='gaps')return explainScanGaps(a,b,aa,bb,from,to,caveat);
    const only=(v,set)=>v.times.filter(t=>t>=from&&t<=to&&!set.has(t));
    const overlap='Opening-time overlap from '+candleUTC(from)+' to '+candleUTC(to)+'. ';
    if(topic.key==='missing'){
      const unmatched=(v,set)=>{
        const times=only(v,set);
        return label(v)+' alone has '+times.length+' opens in that span'+(times.length?' (first '+candleUTC(times[0])+', last '+candleUTC(times.at(-1))+')':'')+'.';
      };
      return ok(info+overlap+unmatched(a,bb)+' '+unmatched(b,aa)+' This does not establish a feed gap.'+caveat);
    }
    if(!shared.length)return ok(info+overlap+'No visible candles open at exactly the same time.'+caveat);
    if(topic.key==='inspect')return inspectScanCandle(pin,topic,a,b,shared,aligned);
    const extent=shared.length+' matching opens. First '+candleUTC(shared[0])+', last '+candleUTC(shared.at(-1))+'.';
    if(topic.key==='shared')return ok(info+extent+' These are opening times. The last candle may still be forming.'+caveat);
    if(topic.key==='coverage'){
      const share=v=>label(v)+' shares '+shared.length+' of '+v.times.length+' visible opens ('+Math.floor(1000*shared.length/v.times.length)/10+'%).';
      return ok(info+share(a)+' '+share(b)+caveat);
    }
    return ok(info+span(a)+' '+span(b)+' '+extent+caveat+' Ask “inspect the latest shared candle” or “what changed since the comparison?”');
  }
  function scanWindowTopic(q,pin){
    if(/^(?:compare (?:the )?(?:visible )?scan (?:ranges|windows|views|candles)|compare (?:the )?(?:visible )?(?:ranges|candles) (?:with|against) (?:my |the )?pinned scan panel|do (?:the )?scan panels overlap)$/.test(q))return {key:'summary'};
    if(/^(?:compare|show) (?:the )?scan (?:candle )?coverage$/.test(q))return {key:'coverage'};
    if(!pin?.compared)return null;
    const inspect=q.match(/^(?:inspect|compare|show) (?:the )?(?:(first|last|latest|previous|next|same) (?:shared|matching) candle|(?:shared|matching) candle (?:number )?(\d{1,5}))$/);
    if(inspect)return {key:'inspect',pick:inspect[1]||inspect[2],follow:true};
    const follow=[
      ['changes',/^what changed since (?:the |my |our |that |the last )?(?:scan |range |scan range )?comparison$/],
      ['gaps',/^(?:explain (?:the )?(?:scan |candle |coverage )?gaps|why (?:do the opens differ|are (?:some )?candles missing))$/],
      ['missing',/^(?:which (?:opens|opening times|candles) (?:differ|are missing)|show unmatched opens)$/],
      ['edges',/^(?:which panel (?:goes further back|starts earlier|ends later|is further ahead)|how many (?:candles|bars) are off screen)$/],
      ['count',/^which panel shows more (?:bars|candles)$/],
      ['coverage',/^(?:what percentage (?:matches|overlaps)|how much (?:matches|overlaps))$/],
      ['shared',/^(?:what is the (?:first|last|latest) (?:shared|matching) (?:open|candle)|show shared opens)$/],
      ['summary',/^refresh (?:the )?scan (?:range|window) comparison$/]
    ].find(([,pattern])=>pattern.test(q));
    return follow?{key:follow[0],follow:true}:null;
  }
  function scanPanelRequest(text,env,scope){
    if(!/\bscan\b/i.test(text)&&!scanPins.get(scope)?.compared)return null;
    const q=text.trim().toLowerCase().replace(/[?.!]+$/,'').replace(/\s+/g,' ');
    const topic=scanWindowTopic(q,scanPins.get(scope));
    const save=q.match(/^pin (this panel|panel (?:[1-4]|one|two|three|four)|[a-z][a-z0-9]{1,14} \d{1,3}[mhdw]) for (?:a |the |my )?scan$/);
    const command=q.match(/^(show|where is|compare this panel with|what changed since i pinned|preview returning to|can (?:i|you) return to|return to|switch to|forget|unpin) (?:the |my )?(?:pinned )?scan panel$/);
    if(!topic&&scanPins.get(scope)?.compared){
      const pin=scanPins.get(scope);
      delete pin.compared;
      delete pin.reference;
      delete pin.cursor;
    }
    if(!save&&!command&&!topic)return null;
    const op=command?.[1],question=text.includes('?'),move=!question&&(op==='return to'||op==='switch to');
    const ticket={},before=scanGrid(env,scope),pending=move&&env.pendingTarget?.();
    scanRequests.set(scope,ticket);
    return {actions:[],run:async()=>{
      if(scanRequests.get(scope)!==ticket||env.cancelled?.())return no('That scan panel request is no longer current.');
      scanRequests.delete(scope);
      if(!question&&(op==='forget'||op==='unpin')){
        scanPins.delete(scope);
        return ok('The scan panel pin is clear. No panels changed.');
      }
      const now=scope.now?.()??Date.now(),pin=scanPins.get(scope);
      if(!save&&(!pin||now<pin.at||now-pin.at>=120000)){
        scanPins.delete(scope);
        return no('No current scan panel pin. Say “pin this panel for a scan” to remember it for two minutes.');
      }
      const grid=scanGrid(env,scope);
      if(!grid||!before)return no('I can’t verify the visible chart panels. Wait for X Charts to finish loading.');
      const {active,rows,hands,lay}=grid;
      if(hands!==before.hands||lay!==before.lay||rows.length!==before.rows.length||!rows.every((r,i)=>sameScanRow(r,before.rows[i]))||active.n!==before.active.n)
        return no('The chart selection or layout changed during the request. Check the panels and ask again.');
      if(save){
        let target=active;
        if(save[1].startsWith('panel '))target=rows[num(save[1].slice(6))-1];
        else if(save[1]!=='this panel'){
          const [market,tf]=save[1].split(' '),key=({gold:'xau',xauusd:'xau',nasdaq:'nas100'})[market]||market;
          const interval=text.match(/\b\d+M\b/)?.[0]||tf;
          const matches=rows.filter(r=>String(r.k).toLowerCase()===key&&r.tf===interval);
          if(matches.length>1)return no('Matching panels are '+matches.map(r=>r.n).join(', ')+'. Specify one, for example “pin panel '+matches[0].n+' for the scan”.');
          target=matches[0];
        }
        if(!target)return no('No visible match for '+save[1]+'. Visible charts are '+rows.map(scanLabel).join(', ')+'.');
        if(target.replay)return no('That panel is in replay. Choose a live panel to pin.');
        if(question)return ok('I could pin '+scanLabel(target)+' for two minutes. Nothing changed.');
        scanPins.set(scope,{target,hands,lay,count:rows.length,at:now});
        return ok('Pinned '+scanLabel(target)+' for two minutes. Say “return to my pinned scan panel” to select it. No scan ran.');
      }
      const old=pin.target,target=rows[old.n-1],info='Pinned '+scanLabel(old)+'. Selected '+scanLabel(active)+'. ';
      if(pin.hands!==hands||pin.count!==rows.length||pin.lay!==lay||old.cx!==target?.cx)
        return no(info+'The original layout or panel was replaced. Pin the intended panel again.');
      if(!sameScanRow(old,target)){
        const reason=target.replay?'is in replay':target.tz!==old.tz?'has a different time zone':'now shows '+target.k+' '+target.tf;
        const other=rows.find(r=>r.n!==old.n&&!r.replay&&r.k===old.k&&r.tf===old.tf&&r.tz===old.tz);
        return no(info+'Panel '+old.n+' '+reason+'. '+(other?'Check '+scanLabel(other)+' and pin it explicitly. ':'')+'Nothing switched.');
      }
      if(topic)return compareScanWindows(pin,active,topic,info);
      if(active.n===old.n)return ok(info+'Already selected. No scan ran.');
      if(active.replay||pending||env.pendingTarget?.())return no(info+'Finish the current replay or plan before switching.');
      if(!move)return ok(info+'Returning would only select panel '+old.n+'. It would leave drawings and zoom alone and would not run a scan.');
      const result=await perform([{a:'panel',n:old.n}],env);
      if(!result.ok)return result;
      const after=scanGrid(env,scope);
      if(env.cancelled?.()||after?.hands!==hands||after.lay!==lay||after.rows.length!==pin.count||!sameScanRow(old,after.active))
        return no('The panel switch was requested but I couldn’t confirm the pinned view. Check the selected chart. No scan ran.');
      return ok('Selected '+scanLabel(old)+'. No scan ran. Say “show a trade opportunity” to check this chart.');
    }};
  }
  // Questions use one fresh snapshot when answered. Never mix them into a
  // control sequence, or infer an intent to change the setting being queried.
  // The task reader owns scans, setup evidence and every retry. Only rescue a
  // direct, unqualified scan when that reader is missing on an X Charts page.
  // Never pass the request to the note or broker controls from this path.
  function scanScreenRequest(text,env){
    if(!env?.previewScope||typeof text!=='string'||text.length>180||/[\r\n]/.test(text)||
      !/\b(?:scan|scanner|op[pou]\w+|set[ -]?up|analysis)\b/i.test(text))return null;
    const q=text.toLowerCase().trim().replace(/’/g,"'").replace(/\s+/g,' ')
      .replace(/^(?:hey )?(?:saturn[, ]+)?(?:please )?(?:(?:can|could|would) you )?(?:please )?/,'')
      .replace(/[?!？.]+$/,'').replace(/,? please$/,'')
      .replace(/\b(?:oppurtunity|oppertunity|opurtunity|opportunitys|opportunites)\b/g,'opportunity');
    const direct=/^(?:(?:show|find|give|spot)(?: me)?|check for|look for|scan for|is there|do you see|scan (?:my|this|the current|the active) chart for) (?:a |any |an |the )?(?:(?:trade|trading) (?:opportunity|opportunities|set[ -]?ups?)|opportunities|opportunity)(?: (?:here|on (?:this|my|the active|the current) chart))?(?: right now)?$/.test(q);
    const note=/^why (?:did (?:the |my )?(?:opportunity|setup) scan (?:go to|become) (?:a )?note|did you (?:try to )?(?:save|make) a note instead of (?:a )?(?:scan|chart analysis))$/.test(q);
    const target=/^(?:(?:which|what) (?:chart|market|time ?frame|panel) (?:would|will) (?:you|the scanner) (?:scan|check|use)|(?:show|check|inspect) (?:me )?(?:the |my )?(?:chart|panel|market|time ?frame) (?:before|for) (?:a |the |my )?(?:setup |opportunity )?scan)$/.test(q);
    const link=/^(?:is (?:the |my )?(?:opportunity |setup |chart )?scanner (?:available|connected|loaded|working)|(?:check|show) (?:the )?(?:setup |opportunity )?scanner connection|how (?:can|do) i (?:ask for|request) (?:a |an )?(?:trade opportunity|setup scan|opportunity scan)(?: here)?)$/.test(q);
    const view=/^(?:check (?:the |my )?(?:view|screen|replay|loaded bars) before (?:a |the )?(?:setup |opportunity )?scan|would (?:the |this )?(?:setup |opportunity )?scan (?:use replay|see the latest candles|use live candles)|is (?:my |the )?chart scrolled back for (?:the |this )?scan)$/.test(q);
    if(!direct&&!note&&!target&&!link&&!view)return null;
    const available=()=>typeof root.AureumPetTasks?.run==='function'&&
      (typeof root.AureumPetTasks.chartRequest==='function'||typeof root.AureumPetTasks.ownsRequest==='function'||
        typeof root.AureumPetTasks.setupReviewTurn==='function');
    if(direct&&available())return null;
    return {actions:[],run:async()=>{
      if(env.cancelled?.())return no('That chart request was interrupted. Nothing ran.');
      const lines=[];
      if(note)lines.push('A note message doesn’t confirm chart analysis. I can’t verify whether anything was saved from that message.');
      const connected=available();
      lines.push(connected?'The chart scan tools are loaded. That alone doesn’t verify the data.':
        'The chart scan tools haven’t connected here. Wait for X Charts to finish loading.');
      const hands=env.page?.hands;
      let s;
      try{s=hands?.state?.();}catch{}
      if(env.cancelled?.()||hands!==env.page?.hands)return no('The chart connection changed. Nothing ran.');
      const panel=s&&Number.isSafeInteger(s.act)&&Number.isSafeInteger(s.n)&&s.act>=0&&s.act<s.n;
      const named=panel&&typeof s.k==='string'&&s.k.trim()&&typeof s.tf==='string'&&s.tf.trim();
      if(!panel)lines.push('I can’t identify the selected panel yet. Check the market and interval in the chart header.');
      else{
        lines.push('Selected panel '+(s.act+1)+' of '+s.n+(named?' • '+s.k+' · '+s.tf:'. The market or timeframe is unavailable.')+
          (s.n>1?' Select the intended panel before asking for a scan.':''));
        if(s.replay)lines.push('Replay is '+(s.replay.playing===true?'playing':s.replay.playing===false?'paused':'active')+'. Check the replay position before interpreting a result.');
        else lines.push(s.replay===null||s.replay===false?'Replay is off.':'Replay status is unavailable.');
        if(['renko','range','lbreak','kagi','pnf'].includes(s.type))lines.push('This chart uses generated bars. Their count cannot verify the underlying closed candles.');
        else if(!Number.isSafeInteger(s.bars)||s.bars<0)lines.push('The loaded bar count is unavailable.');
        else if(!s.bars)lines.push('No display bars have loaded yet.');
        else{
          const skipped=Number.isFinite(s.to)&&s.to>=0?Math.max(0,s.bars-1-Math.floor(s.to)):null;
          lines.push(s.bars+' display bars loaded. '+(skipped===null?'The visible range is unavailable.':
            skipped?skipped+' newer loaded bars are off screen.':'The view reaches the latest loaded bar.')+
            ' This count doesn’t verify completed candles.');
        }
      }
      lines.push(connected?'Say “check setup data” to verify candle coverage, then “check for a trade setup” for analysis.':
        'Once loaded, ask “check for a trade setup” on the intended chart.');
      lines.push('I didn’t run a scan, save a note or change the chart.');
      return (direct||!connected||!named?no:ok)(lines.join('\n'));
    }};
  }
  // A drawing selection belongs to the market. Interpret its UTC anchors
  // against the active panel only, without retaining user labels or notes.
  const drawingReviews=new WeakMap(),drawingTickets=new WeakMap(),drawingKeys=new WeakMap();
  const drawingNames={t:'trend line',ray:'trend ray',extended:'extended line',h:'horizontal line',hr:'horizontal ray',
    v:'vertical line',cl:'cross line',r:'box',f:'Fibonacci retracement',b:'ATR band',x:'text marker',a:'arrow',
    tri:'triangle',o:'ellipse',c:'parallel channel',fe:'Fibonacci extension',w:'anchored VWAP',m:'price and date range',
    pl:'price label',pr:'price range',dr:'date range',p:'measured move',lp:'long position drawing',sp:'short position drawing'};
  function historyTopic(q,prior){
    const pair=/^compare (?:its (?:visits|touches|crossings) (?:over|in) )?(?:the )?(?:last|latest) (\d{1,4}) (?:closed )?(?:candles|bars) (?:with|against|to|vs) (?:the )?(?:previous|preceding|prior)(?: (\d{1,4}))?(?: (?:closed )?(?:candles|bars))?$/.exec(q);
    if(pair)return {view:'compare',count:+pair[1],older:+(pair[2]??pair[1])};
    const window=/^(?:check|scan|review|compare) (?:it|that (?:line|box|level|drawing)|its (?:visits|touches|crossings)) (?:against|with|over|in|across) (?:the )?(?:last|latest) (\d{1,4}) (?:closed )?(?:candles|bars)$/.exec(q);
    const question=/^how (?:many times|often) did (?:price|it) (?:touch|visit|reach|cross|enter) (?:it|that (?:line|box|level|drawing)) (?:in|over) (?:the )?last (\d{1,4}) (?:closed )?(?:candles|bars)$/.exec(q);
    const resize=prior?.history&&/^(?:use|try|check) (?:the )?last (\d{1,4}) (?:closed )?(?:candles|bars) instead$/.exec(q);
    if(window||question||resize)return {count:+(window||question||resize)[1]};
    if(!prior?.history)return null;
    if(/^(?:compare (?:it|this window|that window|these candles) (?:with|against|to) (?:the )?(?:previous|preceding|prior) (?:window|period|one)|compare (?:the )?(?:drawing )?windows|what changed between (?:the |these )?windows)$/.test(q))return {view:'compare'};
    if(prior.history.older){
      if(/^refresh (?:the )?(?:drawing comparison|both windows)$/.test(q))return {view:'compare',count:prior.history.count,older:prior.history.older};
      const which=/^(?:inspect|show|open|switch to|go back to) (?:the )?(earlier|older|previous|recent|latest|newer) window$/.exec(q);
      if(which)return {view:'summary',earlier:['earlier','older','previous'].includes(which[1])};
    }
    if(/^(?:refresh (?:the |this )?drawing history|recheck (?:its|the) (?:visits|touches|crossings))$/.test(q))return {count:prior.history.count};
    if(/^(?:show (?:the )?drawing history|summarise (?:its|the) (?:interactions|visits)|back to (?:the )?drawing history)$/.test(q))return {view:'summary'};
    if(/^(?:are there gaps in (?:the|this) window|show (?:the )?(?:drawing history gaps|visit gaps|missing intervals))$/.test(q))return {view:'gaps'};
    if(/^(?:show (?:the )?(?:close breakdown|closes inside|edge touches)|how many (?:candles|bars) closed inside it)$/.test(q))return {view:'closes'};
    if(/^(?:what happened (?:just )?(before|after) (?:this|that|the) (?:visit|touch|crossing|event))$/.test(q))return {view:q.includes('before')?'before':'after'};
    const event=/^(?:(?:show|inspect|list|explain|find) (?:me )?)?(?:the |its )?(?:(first|last|latest|next|previous|same) )?(visits?|touch(?:es)?|wick(?:[ -]only)? touch(?:es)?|crossings?|upward crossings?|downward crossings?|entries|entry|exits?|events?)(?: (?:number )?(\d{1,3}))?$/.exec(q);
    if(event&&!(event[1]&&event[3]))return {view:'events',move:event[1]||null,number:event[3]===undefined?null:+event[3],kind:event[2]};
    return null;
  }
  function drawingTopic(text,prior){
    if(typeof text!=='string'||text.length>150)return null;
    const q=text.trim().toLowerCase().replace(/[’]/g,"'").replace(/\s+/g,' ').replace(/^(?:please |can you |could you )/,'').replace(/[?.!]+$/,'');
    if(/^(?:what (?:drawing|shape|chart object) (?:is selected|have i selected)|(?:inspect|explain|describe|measure|read) (?:the |my |this )?selected (?:drawing|shape|chart object|box|line|trend line|fib|zone))$/.test(q))
      return {mode:'overview',kind:q.endsWith('box')?'r':q.endsWith('trend line')?'t':q.endsWith('fib')?'f':null};
    if(!prior)return null;
    const history=historyTopic(q.replace(/that (?:trend line|trend ray|extended line|ray)\b/,'that line'),prior);
    if(history)return {mode:'history',prior,history};
    const match=[
      ['anchors',/^(?:where (?:does it|does that drawing) (?:start|end|start and end)|show (?:its|the drawing) (?:anchors|coordinates|endpoints))$/],
      ['state',/^(?:is (?:it|that drawing) (?:locked|hidden|visible|editable)|show its drawing settings|does it have an alert)$/],
      ['size',/^(?:how (?:wide|tall|large|big) is it|what(?:'s| is) its (?:size|height|price range|midpoint)|show its (?:edges|midpoint|price range))$/],
      ['span',/^(?:how (?:long is it|many (?:bars|candles) does it (?:span|cover))|show its time span)$/],
      ['slope',/^(?:which way does it slope|what(?:'s| is) its slope|is (?:it|that line) (?:rising|falling|flat))$/],
      ['view',/^(?:are its anchors (?:visible|on screen)|is it in the visible (?:range|window)|where is it in (?:my|the) chart window)$/],
      ['price',/^(?:how far is (?:it|that level) from (?:the )?(?:last|latest) close|compare it (?:with|to) (?:the )?(?:last|latest) (?:closed candle|close)|is (?:the )?(?:last|latest) close inside it|which edge is (?:closest|nearest))$/],
      ['touch',/^(?:did (?:the )?(?:last|latest) (?:closed )?(?:bar|candle) (?:touch|cross|reach) it|did it get touched on the last close)$/],
      ['levels',/^(?:show its (?:fib|fibonacci|retracement) levels|where is its (?:50|61\.8)% level)$/]
    ].find(([,re])=>re.test(q));
    return match?{mode:match[0],prior}:null;
  }
  function readDrawing(env,scope){
    const host=env.doc?.defaultView||root,hands=env.page?.hands,state=scope.chartState?.(),s=hands?.state?.();
    if(!state||state.ready===false||!s||s.act+1!==state.activeChart||s.n!==state.layout||s.k!==state.market||s.tf!==state.frame)return null;
    const cx=scope.drawingChart(state);
    if(!cx||cx.visible?.()===false||cx.market()!==s.k||cx.interval()!==s.tf||!!cx.replay?.()!==!!s.replay)return null;
    const sel=host.msDrawState?.()?.sel;
    if(!sel||sel.mk!==s.k||!Number.isInteger(sel.i)||sel.i<0)return null;
    const d=host.MSDraw?.saved?.(s.k)?.[sel.i];
    if(!d||typeof d!=='object'||typeof d.type!=='string')return null;
    if(!drawingKeys.has(d))drawingKeys.set(d,{});
    const identity=drawingKeys.get(d),replay=!!s.replay;
    const signature=JSON.stringify([s.act,s.n,s.k,s.tf,cx.TZ,s.type,s.log,s.pct,replay,replay?cx.bars()?.at(-1)?.time:null,sel.i,d.type,d.t1,d.p1,d.t2,d.p2,d.t3,d.p3,d.price,d.hw,d.ext,d.editedAt]);
    return {s,d,cx,host,replay,identity,signature};
  }
  // Match ms-draw's UTC conversion and fractional bar positions. Pixel
  // spacing is uniform in logical space, even across session breaks.
  const trendShape=d=>['t','ray','extended'].includes(d.type);
  function trendGeometry({host,cx,d,s},bars,sec,offset){
    const index=host.BT?.tfLogical;
    if(typeof index!=='function'||typeof s.log!=='boolean')return {error:'The chart cannot verify a moving boundary yet.'};
    if(['renko','range','lbreak','kagi','pnf','heikin'].includes(s.type))return {error:'Switch to regular candles to check the line against closed OHLC.'};
    if(![d.p1,d.p2].every(Number.isFinite)||![d.t1,d.t2].every(t=>Number.isSafeInteger(t)&&Math.abs(t)<253402214399))
      return {error:'Both line anchors need a valid time and price.'};
    const times=[d.t1+offset,d.t2+offset];
    if(times.some(t=>t<bars[0].time||t>=bars.at(-1).time+sec))return {error:'Load both line anchors in this chart before reviewing history.'};
    const [a,b]=times.map(t=>index(bars,bars.length,sec,t));
    if(![a,b].every(Number.isFinite)||a===b)return {error:'Both anchors map to the same chart position. A vertical line has no single price here.'};
    const snapped=times.some((t,i)=>Number.isInteger(i?b:a)&&bars[i?b:a]?.time!==t);
    const ray=d.type==='ray'||(d.type==='t'&&!!d.ext),both=d.type==='extended';
    const extent=both?'extended both ways':ray?'ray pointing '+(b>a?'right':'left'):'between anchors only';
    const covered=i=>both||(ray?(b>a?i>=a:i<=a):i>=Math.min(a,b)&&i<=Math.max(a,b));
    // Percent mode is affine. For logarithmic mode use the live series'
    // own transform and inverse, including its near-zero behaviour.
    const y=p=>s.log?cx.series?.priceToCoordinate?.(p):p;
    const y1=y(d.p1),y2=y(d.p2);
    if(![y1,y2].every(Number.isFinite)||(y1===y2&&d.p1!==d.p2))return {error:'The chart price scale is unavailable.'};
    const value=i=>{
      const v=y1+(y2-y1)*((i-a)/(b-a));
      return s.log?cx.series?.coordinateToPrice?.(v):v;
    };
    const precision=cx.dec?.();
    const fmt=p=>Number.isInteger(precision)&&precision>=0&&precision<=12?String(+p.toFixed(precision+3)):String(+p.toPrecision(14));
    return {a,b,covered,value,fmt,description:drawingNames[d.type]+' • '+extent+' • '+(s.log?'log scale':'linear price spacing')+
      ' • '+(+Math.abs(b-a).toPrecision(8))+' chart intervals between anchors.'+(snapped?' An anchor in a spacing gap maps to the next candle.':'')};
  }
  // A spacing gap interrupts both visits and close-to-close events.
  function drawingHistory(row,request,now){
    const {cx,d,s,replay}=row,cmd=request.history,prior=request.prior.history;
    const fresh=cmd.count!==undefined,count=fresh?cmd.count:prior.count;
    const fail=text=>({reply:no(text+' No chart changes.'),history:null});
    if(count<1||count>500)return fail('Choose between 1 and 500 closed candles.');
    if(replay)return fail('Close replay before comparing live drawing history.');
    let lo,hi;
    if(d.type==='r'&&[d.p1,d.p2].every(Number.isFinite)){lo=Math.min(d.p1,d.p2);hi=Math.max(d.p1,d.p2);}
    else if(d.type==='b'&&[d.price,d.hw].every(Number.isFinite)&&d.hw>=0){lo=d.price-d.hw;hi=d.price+d.hw;}
    else if(d.type==='h')lo=hi=d.price;
    else if(['hr','pl','cl'].includes(d.type))lo=hi=d.p1;
    if(!trendShape(d)&&(!Number.isFinite(lo)||!Number.isFinite(hi)))return fail('Select a horizontal level, box, band, trend line, ray or extended line.');
    const sec=cx.sec?.(),offset=cx.TZ==='UTC'?0:cx.TZ,bars=cx.bars?.();
    if(!Array.isArray(bars)||!Number.isSafeInteger(sec)||sec<1||!Number.isInteger(offset)||Math.abs(offset)>86400)return fail('No reliable candle clock.');
    let last=-1,t=-Infinity;
    for(let i=0;i<bars.length;i++){
      const time=bars[i]?.time;
      if(!Number.isSafeInteger(time)||Math.abs(time)>253402214399||time-t<sec)return fail('Overlapping or unordered candle times.');
      if(time-offset+sec<=now/1000)last=i;
      t=time;
    }
    if(last<0)return fail('No closed candles available.');
    const line=trendShape(d)?trendGeometry(row,bars,sec,offset):null;
    if(line?.error)return fail(line.error);
    const older=fresh?cmd.older:prior.older??(cmd.view==='compare'?count:undefined);
    if(older!==undefined&&(older<1||older>500))return fail('Choose between 1 and 500 closed candles for each window.');
    if(older&&last+1<count+older)return {reply:no('I need '+(count+older)+' closed candles for two full windows. Only '+(last+1)+' are loaded. Try smaller windows.'),history:fresh?null:prior};
    const earlier=cmd.earlier??(!fresh&&!!prior.earlier);
    const recent=measure(last,count),previous=older?measure(last-count,older):null;
    if(recent.error||previous?.error)return fail((older?(recent.error?'Recent':'Earlier')+' window • ':'')+(recent.error||previous.error));
    if(!fresh&&(recent.stamp!==prior.stamp||(prior.older&&previous.stamp!==prior.previousStamp)))
      return fail('The closed candles changed. Ask for the window again before using event numbers.');
    const history={count,older,earlier,stamp:recent.stamp,previousStamp:previous?.stamp,focus:fresh||earlier!==!!prior.earlier?null:prior.focus};
    const band=!line&&lo!==hi;
    const stale=now/1000-(bars[last].time-offset+sec)>3*sec;
    if(cmd.view==='compare'){
      const percent=n=>Number((n*100).toFixed(1))+'%';
      const amount=(n,noun,suffix='s')=>n+' '+noun+(n===1?'':suffix);
      const lines=['Panel '+(s.act+1)+' • '+s.k+' '+s.tf+' • '+(line?line.description:band?'Fixed bounds '+lo+' to '+hi:'Fixed level '+lo)];
      for(const [label,m] of [['Earlier',previous],['Recent',recent]]){
        const n=m.sample.length,up=m.stats('upward crossing'),down=m.stats('downward crossing'),pairs=n-1-m.gaps.length;
        lines.push(label+' • '+m.at(0)+' to '+m.at(n-1)+' • '+n+' of '+m.window.length+' covered'+(line?' • line '+line.fmt(m.levels[0])+' → '+line.fmt(m.levels.at(-1)):'')+'.',
          amount(m.touches.length,'touch','es')+' ('+percent(m.touches.length/n)+'), '+m.stats('wick-only touch')+' wick-only, '+amount(m.visits.length,'visit')+'. '+up+' upward and '+down+' downward crossings across '+amount(pairs,'consecutive pair')+(pairs?' ('+percent((up+down)/pairs)+')':', rate unavailable')+'.',
          'Closes • '+m.closes[0]+' below, '+m.closes[1]+(band?' inside or on an edge':' on the line')+', '+m.closes[2]+' above.'+(band?' Entries '+m.stats('entry')+', exits '+m.stats('exit')+'.':''));
        if(m.gaps.length)lines.push('Spacing gaps in this window • '+m.gaps.length+'.');
      }
      const delta=(recent.touches.length/recent.sample.length-previous.touches.length/previous.sample.length)*100;
      const boundaryGap=bars[last-count+1].time-bars[last-count].time!==sec;
      if(stale)lines.push('Old candle data. Verify the feed or session.');
      if(boundaryGap)lines.push('A spacing gap separates the windows.');
      if(recent.gaps.length||previous.gaps.length||boundaryGap||recent.sample.length<count||previous.sample.length<older||stale)
        lines.push('Partial coverage, stale data or spacing gaps limit the comparison. Rates describe covered candles only.');
      else lines.push(delta===0?'Touch rate unchanged.':'Touch rate '+(delta>0?'rose':'fell')+' by '+(+Math.abs(delta).toPrecision(3))+' percentage points.');
      lines.push('Visits restart at the split. No crossing or transition spans it. Event questions use the '+(earlier?'earlier':'recent')+' window. Ask “inspect the earlier window” or “inspect the recent window” for evidence.');
      return {reply:ok(lines.join('\n')),history};
    }
    const {sample,window,levels,side,at,events,visits,gaps,touches,closes,lower,upper,stats}=earlier?previous:recent;
    function measure(end,size){
      const start=Math.max(0,end+1-size),window=bars.slice(start,end+1);
      const levels=[];
      const sample=line?window.filter((_,i)=>{
        if(!line.covered(start+i))return false;
        levels.push(line.value(start+i));
        return true;
      }):window;
      if(!sample.length)return {error:'The '+line.description+' No closed candle centres fall on this drawing in the requested window.'};
      if(levels.some(p=>!Number.isFinite(p)))return {error:'The chart cannot resolve a reliable price along this line.'};
      if(sample.some(b=>![b.open,b.high,b.low,b.close].every(Number.isFinite)||b.low>Math.min(b.open,b.close)||b.high<Math.max(b.open,b.close)))
        return {error:'An inconsistent candle prevents a reliable comparison.'};
      const stamp=JSON.stringify([sec,line&&[line.a-start,line.b-start,levels.map(p=>p.toPrecision(14))],sample.map(b=>[b.time,b.open,b.high,b.low,b.close])]);
      const events=[],visits=[],gaps=[],touches=[],closes=[0,0,0];
      const side=(v,i)=>{
        if(!line)return v<lo?-1:v>hi?1:0;
        const price=levels[i];
        if(Math.abs(v-price)<=32*Number.EPSILON*Math.max(Math.abs(v),Math.abs(price)))return 0;
        return v<price?-1:1;
      };
      const band=!line&&lo!==hi;
      const at=i=>candleUTC(sample[i].time-offset+sec);
      const add=(kind,i,start=i)=>{const e={kind,i,start};events.push(e);return e;};
      let run=null,lower=0,upper=0;
      for(const [i,b] of sample.entries()){
        const prev=sample[i-1],gap=prev&&b.time-prev.time!==sec;
        const position=side(b.close,i),before=prev&&side(prev.close,i-1);
        closes[position+1]++;
        if(gap){gaps.push(i);run=null;}
        const contact=side(b.low,i)<=0&&side(b.high,i)>=0;
        if(line?contact:b.low<=lo&&b.high>=lo)lower++;
        if(!line&&b.low<=hi&&b.high>=hi)upper++;
        if(contact){
          if(!run){run={kind:'visit',i,start:i};visits.push(run);}
          run.i=i;
          const wick=position!==0&&side(b.open,i)===position;
          touches.push(add(wick?'wick-only touch':'touch',i));
        }else run=null;
        if(!prev||gap)continue;
        if(position===1&&before===-1)add('upward crossing',i,i-1);
        if(position===-1&&before===1)add('downward crossing',i,i-1);
        if(band&&before!==0&&position===0)add('entry',i,i-1);
        if(band&&before===0&&position!==0)add('exit',i,i-1);
      }
      const stats=kind=>events.filter(e=>e.kind===kind).length;
      return {sample,window,levels,side,at,events,visits,gaps,touches,closes,lower,upper,stats,stamp};
    }
    const lines=[(older?(earlier?'Earlier':'Recent')+' window • ':'')+'Panel '+(s.act+1)+' • '+s.k+' '+s.tf+' • '+window.length+' of '+(earlier?older:count)+' requested closed candles • '+at(0)+' to '+at(sample.length-1)+'.',
      line?line.description+' '+sample.length+' candle centres covered. Line price '+line.fmt(levels[0])+' → '+line.fmt(levels.at(-1))+'.':
        'Fixed '+(band?'bounds '+lo+' to '+hi:'level '+lo)+' across this window, regardless of drawing start or end.'];
    if(window.length<(earlier?older:count))lines.push('Limited by loaded history.');
    if(line&&sample.length<window.length)lines.push((window.length-sample.length)+' outside the drawing excluded.');
    if(stale)lines.push('Old candle data. Verify the feed or session.');
    if(gaps.length)lines.push(gaps.length+' spacing gap'+(gaps.length===1?'':'s')+'. I did not join evidence across missing intervals.');
    const result=(success=true)=>({reply:(success?ok:no)(lines.join('\n')),history});
    const bar=i=>at(i)+' • open '+sample[i].open+', high '+sample[i].high+', low '+sample[i].low+', close '+sample[i].close+'.'+
      (line?' Line '+line.fmt(levels[i])+' • close '+['below','on','above'][side(sample[i].close,i)+1]+'.':'');
    if(cmd.view==='latest'){
      const delta=side(sample[0].close,0)===0?0:Math.abs(sample[0].close-levels[0]);
      lines.push(bar(0),'Distance to line '+line.fmt(delta)+'. Candle range '+(touches.length?'overlaps':'misses')+' the line at the candle centre. No intrabar order inferred.');
      return result();
    }
    if(fresh||cmd.view==='summary'){
      lines.push(touches.length+' candle ranges overlap, including '+stats('wick-only touch')+' wick-only. '+visits.length+' visits (consecutive overlapping ranges).',
        'Strict crossings between consecutive closes • '+stats('upward crossing')+' upward, '+stats('downward crossing')+' downward. A boundary tie is not a crossing.');
      if(band)lines.push('Closes entering the bounds • '+stats('entry')+'. Leaving • '+stats('exit')+'.');
      lines.push('No intrabar order inferred. Ask “show visits”, “show crossings” or “show edge touches”.');
    }else if(cmd.view==='gaps'){
      lines.push(...gaps.slice(0,8).map(i=>at(i-1)+' → '+at(i)+'.'));
      lines.push(gaps.length?'Session breaks or missing bars may explain spacing.':'No spacing gaps in the loaded window.');
    }else if(cmd.view==='closes'){
      lines.push('Closes • '+closes[0]+' below, '+closes[1]+(band?' inside or on an edge':' on the level')+', '+closes[2]+' above.',
        band?'Ranges touching the lower edge • '+lower+'. Upper edge • '+upper+'. One candle can touch both.':'Ranges touching the level • '+lower+'.');
    }else if(cmd.view==='before'||cmd.view==='after'){
      if(!history.focus){lines.push('Choose a particular event first.');return result(false);}
      const after=cmd.view==='after',i=after?history.focus.i+1:history.focus.start-1;
      if(!sample[i]||gaps.includes(after?i:i+1)){lines.push('No consecutive candle '+cmd.view+' this event in the window.');return result(false);}
      lines.push('Immediately '+cmd.view+' the selected '+history.focus.kind+' • '+bar(i));
    }else{
      const type=cmd.kind.startsWith('visit')?'visit':cmd.kind.startsWith('wick')?'wick-only touch':cmd.kind==='entries'?'entry':cmd.kind.replace(/(?:es|s)$/,'');
      const list=type==='visit'?visits:type==='touch'?touches:type==='event'?events:
        events.filter(e=>type==='crossing'?e.kind.endsWith('crossing'):e.kind===type);
      if(!list.length){lines.push('No matching events.');return result(false);}
      const current=history.focus,step=cmd.move;
      const pos=list.findIndex(x=>x.kind===current?.kind&&x.start===current.start&&x.i===current.i);
      const index=cmd.number!==null?cmd.number-1:step==='first'?0:step==='next'&&!current?0:
        step==='next'?pos>=0?pos+1:list.findIndex(x=>x.i>current.i):
        step==='previous'&&current?pos>=0?pos-1:list.findLastIndex(x=>x.i<current.start):
        step==='same'?pos:list.length-1;
      const event=list[index];
      if(!event){lines.push('No matching event at that position.');return result(false);}
      history.focus=event;
      lines.push(event.kind+' '+(index+1)+' of '+list.length+' • '+(event.i-event.start+1)+' candle'+(event.i===event.start?'':'s')+'.');
      if(!step&&cmd.number===null)lines.push(...list.slice(-5).map((x,i)=>'Number '+(Math.max(0,list.length-5)+i+1)+' • '+x.kind+' • '+at(x.i)));
      lines.push(bar(event.start));
      if(event.i!==event.start)lines.push(bar(event.i));
      if(type==='visit')lines.push('Visit boundaries use loaded candles only. A gap splits visits.');
    }
    return result();
  }
  function drawingReport(row,mode,now){
    const {s,d,cx,host,replay}=row,finite=Number.isFinite;
    const name=Object.hasOwn(drawingNames,d.type)?drawingNames[d.type]:'drawing';
    const lines=['Selected '+name+' • panel '+(s.act+1)+' • '+s.k+' '+s.tf+(replay?' • replay':'')+'.'];
    const fmt=x=>String(Number(x.toPrecision(10))),valid=t=>Number.isSafeInteger(t)&&Math.abs(t)<253402214399;
    const anchors=[1,2,3].map(n=>({n,t:d['t'+n],p:d['p'+n]})).filter(a=>valid(a.t)||finite(a.p));
    const times=anchors.map(a=>a.t).filter(valid);
    const range=['r','f','o','m','pr'].includes(d.type)&&[d.p1,d.p2].every(finite)?[Math.min(d.p1,d.p2),Math.max(d.p1,d.p2)]:
      d.type==='b'&&[d.price,d.hw].every(finite)&&d.hw>=0?[d.price-d.hw,d.price+d.hw]:null;
    const level=d.type==='h'?d.price:['hr','cl','pl'].includes(d.type)?d.p1:null;
    const fail=reason=>no(lines[0]+' '+reason+' No chart changes.');
    if(mode==='overview'||mode==='anchors'){
      for(const a of anchors)lines.push('Anchor '+a.n+' • '+[valid(a.t)?candleUTC(a.t):'',finite(a.p)?'price '+fmt(a.p):''].filter(Boolean).join(' · ')+'.');
      if(finite(d.price))lines.push('Price • '+fmt(d.price)+'.');
      if(!anchors.length&&!finite(d.price))lines.push('No simple price or time anchors available.');
    }
    if(mode==='overview'||mode==='state'){
      const filter=host.BT?.drawingVisible;
      lines.push((d.lock?'Locked.':'Unlocked.')+(d.hid?' Hidden on this drawing.':typeof filter==='function'&&!filter(d,s.tf)?
        ' Filtered out on this interval.':' No individual hide flag. This does not verify screen visibility.'));
      if(['h','hr','t'].includes(d.type))lines.push(d.alert?'Drawing alert enabled.':d.fired?'Drawing alert fired and is now off.':'Drawing alert off.');
      else if(mode==='state')lines.push('No standard line alert for this drawing type.');
    }
    if(mode==='overview'||mode==='size'){
      if(range)lines.push('Anchor bounds • '+fmt(range[0])+' to '+fmt(range[1])+' • height '+fmt(range[1]-range[0])+' • midpoint '+fmt((range[1]+range[0])/2)+'.');
      else if([d.p1,d.p2].every(finite))lines.push('Price change from anchor 1 to 2 • '+fmt(d.p2-d.p1)+'.');
      else if(mode==='size')return fail('Two price anchors or a band are needed.');
    }
    if(mode==='levels'){
      if(d.type!=='f'||!range)return fail('Select a Fibonacci retracement with two price anchors.');
      lines.push('Reference retracements measured from anchor 2 toward anchor 1. The displayed grid may differ.');
      for(const n of [0,23.6,38.2,50,61.8,78.6,100])lines.push(n+'% • '+fmt(d.p2-(d.p2-d.p1)*n/100));
    }
    if(mode==='slope'){
      if(!['t','ray','extended'].includes(d.type)||![d.p1,d.p2].every(finite)||![d.t1,d.t2].every(valid)||d.t1===d.t2)
        return fail('A trend line needs two distinct times and prices.');
      const slope=(d.p2-d.p1)*3600/(d.t2-d.t1);
      lines.push((slope>0?'Rising':slope<0?'Falling':'Flat')+' • '+fmt(slope)+' price units per elapsed hour between anchors. This includes session gaps.');
    }
    if(mode==='view'||mode==='span'){
      if(!times.length)return fail('This drawing has no fixed time anchor.');
      const viewport=scanViewport({cx,tz:cx.TZ});
      if(!viewport||viewport.empty)return fail('No reliable visible candle range is available.');
      if(mode==='view')for(const [i,t] of times.entries())lines.push('Time anchor '+(i+1)+' • '+(t<viewport.first?'before':t>viewport.last?'after':'within')+' the visible candle opens. Price visibility is separate.');
      else{
        if(times.length<2)return fail('A time span needs at least two time anchors.');
        const from=Math.min(...times),to=Math.max(...times);
        const count=viewport.times.filter(t=>t>=from&&t<=to).length;
        lines.push(fmt((to-from)/60)+' elapsed minutes • '+count+' visible candle opens between anchors, endpoints included.'+
          (from<viewport.first||to>viewport.last?' Part of the span is outside the visible opens.':''));
      }
    }
    if(mode==='price'||mode==='touch'){
      if(replay)return fail('I will not mix replay and live candle evidence.');
      const edges=['r','b'].includes(d.type)?range:finite(level)?[level,level]:null;
      if(!edges)return fail('This comparison needs a fixed horizontal level, box or band.');
      const bars=cx.bars?.(),sec=cx.sec?.(),offset=cx.TZ==='UTC'?0:cx.TZ;
      if(!Array.isArray(bars)||!Number.isInteger(offset)||Math.abs(offset)>86400||!Number.isSafeInteger(sec)||sec<=0)return fail('Candle timing unavailable.');
      let latest=null,prev=-Infinity;
      for(const b of bars){
        if(!valid(b?.time)||b.time-prev<sec)return fail('Candle times overlap or are out of order.');
        if(b.time-offset+sec<=now/1000)latest=b;
        prev=b.time;
      }
      if(!latest)return fail('No closed candle is available.');
      const {open,high,low,close}=latest,end=latest.time-offset+sec;
      if(![open,high,low,close].every(finite)||low>Math.min(open,close)||high<Math.max(open,close))return fail('The last closed candle is inconsistent.');
      const [bottom,top]=edges,nearest=Math.min(Math.abs(close-bottom),Math.abs(close-top));
      lines.push('Last loaded close • '+candleUTC(end)+' • '+fmt(close)+(now/1000-end>3*sec?' • old candle, verify the session or feed.':'.'));
      lines.push('Close '+(close<bottom?'below':close>top?'above':close===bottom||close===top?'on the boundary':'inside')+' • distance to '+
        (bottom===top?'the level':Math.abs(close-bottom)===Math.abs(close-top)?'both edges':Math.abs(close-bottom)<Math.abs(close-top)?'the lower edge':'the upper edge')+' '+fmt(nearest)+'.');
      lines.push('Candle range '+fmt(low)+' to '+fmt(high)+(high>=bottom&&low<=top?' overlaps':' misses')+' the price bounds. This tests prices only, independent of drawing duration or extensions.');
      if(mode==='touch'){
        if(d.type==='r'&&times.length>=2&&(end<=Math.min(...times)||end-sec>Math.max(...times)))
          lines.push('The candle is outside the original box times. A price overlap alone cannot establish a touch.');
        else if(high>=bottom&&low<=top)lines.push('The candle range does not establish the order of intrabar moves.');
      }
    }
    if(mode==='overview')lines.push(trendShape(d)?'Ask “check it against the last 50 closed candles”, “what is its slope?” or “compare it with the latest close”.':
      'Ask “show its anchors”, “how many candles does it span?” or “compare it with the latest close”.');
    return ok(lines.join('\n'));
  }
  function drawingTurn(text,env,scope){
    const request=drawingTopic(text,drawingReviews.get(scope));
    if(!request){drawingReviews.delete(scope);return null;}
    const ticket={};drawingTickets.set(scope,ticket);
    return {actions:[],run:async()=>{
      if(drawingTickets.get(scope)!==ticket||env.cancelled?.())return no('That drawing request was interrupted.');
      const stop=message=>{drawingReviews.delete(scope);return no(message);};
      try{
        const row=readDrawing(env,scope),now=scope.now?.()??Date.now(),prior=request.prior;
        if(!row||!Number.isFinite(now))return stop('Select one saved drawing on the active chart first.');
        if(request.kind&&request.kind!==row.d.type)return stop('That is a different drawing type. Ask “what drawing is selected?”');
        if(prior&&(drawingReviews.get(scope)!==prior||now<prior.at||now-prior.at>=120000||row.cx!==prior.cx||row.identity!==prior.identity||row.signature!==prior.signature))
          return stop('The selection, drawing or panel changed, or the review expired. Ask “what drawing is selected?”');
        const latest=trendShape(row.d)&&['touch','price'].includes(request.mode);
        const report=latest?drawingHistory(row,{...request,history:{count:1,view:'latest'}},now):request.history?drawingHistory(row,request,now):null;
        const result=report?report.reply:drawingReport(row,request.mode,now);
        drawingReviews.set(scope,{at:prior?.at??now,cx:row.cx,identity:row.identity,signature:row.signature,prompt:result.text,history:report&&!latest?report.history:prior?.history});
        return result;
      }catch{return stop('I could not verify that drawing. Select it again on the active panel.');}
    }};
  }
  function viewQuestion(text){
    if(typeof text!=='string'||text.length>180)return null;
    const q=text.toLowerCase().trim().replace(/’/g,"'").replace(/\s+/g,' ')
      .replace(/^(?:hey )?(?:saturn[, ]+)?(?:please )?(?:(?:can|could|would) you )?(?:tell me )?/,'')
      .replace(/[.?!]+$/,'').replace(/,? please$/,'');
    const visibility=/^(?:is|are) (.+?) (?:currently |still )?(?:visible|shown|hidden|enabled|disabled|on|off|turned on|turned off|switched on|switched off)(?: on (?:the |my |this )?chart)?$/.exec(q);
    if(visibility){
      const labels=switchList(visibility[1]);
      if(labels)return {labels};
    }
    if(/^(?:describe (?:my |the |this )?(?:current )?chart view|chart view summary|what(?:'s| is) on (?:my|the) (?:active|selected) (?:chart|panel))$/.test(q))return 'overview';
    if(/^(?:(?:what|which) (?:chart|panel|pane) (?:is (?:currently )?(?:active|selected)|am i (?:on|using)|do i have selected)|where will you draw|which panel will you (?:use|draw on))$/.test(q))return 'panel';
    if(/^(?:(?:what|which) (?:chart type|chart mode|price scale|chart style) (?:is (?:active|selected)|am i (?:on|using))|is (?:my |the )?(?:chart|price scale) (?:in |on |using )?(?:log|logarithmic|linear|normal|percent|percentage)(?: scale| mode)?)$/.test(q))return 'mode';
    if(/^(?:what(?:'s| is) (?:being )?synced (?:across|between) (?:my |the )?(?:charts|panels)|which chart settings are synced|chart sync status)$/.test(q))return 'sync';
    if(/^(?:how many (?:bars|candles) (?:are (?:visible|loaded|on screen|in view)|can i see)|what (?:dates|date range|time range) (?:am i looking at|is visible|can i see|are visible)|am i (?:at|on) the latest (?:bar|candle)|visible chart range)$/.test(q))return 'window';
    if(/^(?:replay (?:status|settings|progress)|am i (?:in|on) replay(?: mode)?|is replay (?:on|active|running|playing|paused)|(?:what(?:'s| is) (?:the |my )?replay speed)|how (?:fast is replay(?: playing)?|many (?:bars|candles|steps) (?:are )?left in replay))$/.test(q))return 'replay';
    if(/^(?:which chart overlays are (?:on|visible)|what(?:'s| is) (?:turned |switched )?on in (?:my|the) chart view|how many indicators are (?:hidden|visible))$/.test(q))return 'overlays';
    return null;
  }
  function viewReport(topic,env){
    if(env.cancelled?.())return no('The request was interrupted.');
    const s=env.page.hands.state();
    if(!s||!Number.isInteger(s.act)||!Number.isInteger(s.n)||s.act<0||s.act>=s.n)return no('I can’t identify the active panel yet.');
    const name=[s.label||s.k,s.tf].filter(Boolean).join(' · ');
    const parts=['Panel '+(s.act+1)+' of '+s.n+' is selected'+(name?' — '+name:'')+'.'];
    if(topic.labels){
      for(const [key,,label] of topic.labels)parts.push(label+' — '+(s[key]===true?'on':s[key]===false?'off':'setting unavailable')+'.');
      return ok(parts.join('\n'));
    }
    const include=key=>topic===key||topic==='overview';
    if(topic==='panel'||topic==='overview'){
      const target=env.pendingTarget?.();
      if(target)parts.push(target);
      else if(topic==='panel')parts.push('A pending plan may specify another panel. Check its preview before approving.');
    }
    if(include('mode')){
      const style=Object.hasOwn(NAMES,s.type)?NAMES[s.type]:'unknown';
      const scale=s.log&&!s.pct?'logarithmic':s.pct&&!s.log?'percentage':s.log===false&&s.pct===false?'normal':'unknown';
      parts.push('Chart style — '+style+'. Price scale — '+scale+'.');
    }
    if(include('sync')){
      const linked=SYNC.filter(([key])=>s.syn?.[key]===true).map(([, ,label])=>label);
      parts.push(!s.syn?'Chart sync settings unavailable.':(linked.length?'Sync enabled for '+linked.join(', ')+'.':'No chart sync switches enabled.')+
        (s.n===1?' Sync takes effect with multiple panels.':''));
    }
    if(include('overlays')){
      const enabled=SW.filter(([key])=>s[key]===true).map(([, ,label])=>label);
      parts.push(enabled.length?'Display switches on — '+enabled.join(', ')+'.':
        SW.every(([key])=>s[key]===false)?'Display switches are off.':'Display switch states unavailable.');
      if(Number.isInteger(s.ind)&&Number.isInteger(s.indOff)&&s.indOff>=0&&s.indOff<=s.ind)
        parts.push('Indicators — '+(s.ind-s.indOff)+' visible, '+s.indOff+' hidden.');
      else parts.push('Indicator counts unavailable.');
    }
    if(include('window')){
      const synthetic=['renko','range','lbreak','kagi','pnf'].includes(s.type);
      const total=Number.isSafeInteger(s.bars)&&s.bars>=0?s.bars:null;
      const known=total!==null&&Number.isFinite(s.from)&&Number.isFinite(s.to)&&s.from<=s.to;
      const start=known?Math.max(0,Math.ceil(s.from)):0,end=known?Math.min(total-1,Math.floor(s.to)):-1;
      const count=Math.max(0,end-start+1);
      if(!known)parts.push((total===null?'':total+' loaded. ')+'The visible range is unavailable.');
      else{
        parts.push(count+' of '+total+' loaded '+(synthetic?'display bars':'bars')+' in view.'+
          (synthetic?' These are generated from the underlying candles.':''));
        if(count){
          const dates=[s.fromTime,s.toTime].map(t=>Number.isFinite(t)&&Math.abs(t)<8640000000000?new Date(t*1000).toISOString().slice(0,16).replace('T',' '):null);
          if(dates.every(Boolean)&&s.fromTime<=s.toTime)parts.push(dates.join(' to ')+' UTC.');
          const behind=total-end-1;
          parts.push(behind?behind+' newer loaded bars off screen.':'The latest loaded bar is visible.');
          if(!synthetic&&Array.isArray(s.hole)&&s.hole.length===2&&s.hole.every(Number.isFinite)&&
            s.fromTime<=s.hole[0]&&s.hole[0]<s.hole[1]&&s.hole[1]<=s.toTime)parts.push(holed(s).trim());
        }
      }
    }
    if(include('replay')){
      const r=s.replay;
      if(!r)parts.push(r===null||r===false?'Replay is off.':'Replay status unavailable.');
      else{
        parts.push('Replay '+(r.playing===true?'playing':r.playing===false?'paused':'active')+(Number.isFinite(r.speed)&&r.speed>0?' at '+r.speed+'×':'')+'.');
        if([r.at,r.end].every(Number.isSafeInteger)&&r.at>=0&&r.at<=r.end)
          parts.push(r.at===r.end?'At the final replay candle.':(r.end-r.at)+' steps left in replay.');
      }
    }
    return ok(parts.join('\n'));
  }

  // Keep only the explanation and the fields needed to simulate it again.
  // Never retain the original request, watchlist input or a pending approval.
  const previews=new WeakMap(),reviewRequests=new WeakMap(),windowTurns=new WeakMap();
  const clearActive=scope=>{
    const job=runs.get(scope);
    if(job)job.dropped=true;
    stoppedRuns.delete(scope);interrupt(scope);reviewRequests.delete(scope);
  };
  const drop=scope=>{
    windowTurns.delete(scope);
    clearActive(scope);return previews.delete(scope);
  };
  function sketch(x){
    const {a,k,id,n,on,noYear,d,days,at,dir,in:zoomIn,v,step}=x,name=a==='span'?x.name:undefined;
    return Object.freeze({a,k,id,n,on,noYear,d,name,days,at,dir,in:zoomIn,v,step,...(a==='window'?{offset:x.offset}:a==='zoom'?{f:x.f}:{})});
  }
  function revision(q,report){
    const clean=q.replace(/^(?:(?:actually|sorry|please|could you|can you)[, ]+)+/,'').replace(/^(?:what (?:would happen |happens )?if (?:i|we|you) |preview (?:it |that |the preview )?without |preview (?:it |that )?up to )/,prefix=>
      prefix.endsWith('without ')?'omit ':prefix.endsWith('up to ')?'stop after ':'');
    if(/^(?:restore|go back to|show) (?:the |my )?original (?:control )?preview$/.test(q))return {op:'restore'};
    // Bare "undo" belongs to the live chart. Only an explicitly scoped
    // request navigates the read-only control history.
    const history=/^(undo|redo) (?:the |my )?(?:last )?(?:(?:control )?preview (?:change|edit|fix|correction)|(?:change|edit|fix|correction) (?:in|to) (?:the |my )?(?:control )?preview)$/.exec(q);
    if(history)return {op:history[1]};
    if(/^(?:show|list|read) (?:the |my )?(?:control )?preview (?:edits|changes|history)$/.test(q))return {op:'history'};
    const restore=/^(?:restore|bring back|reinstate) (?:the )?original (?:preview )?step (\w+)(?: (before|after) (?:preview )?step (\w+))?$/.exec(q);
    if(restore)return {op:'reinstate',id:num(restore[1]),side:restore[2],target:restore[2]?num(restore[3]):null};
    const move=/^move (?:preview )?step (\w+) (before|after)(?: (?:preview )?step(?: (\w+))?)?$/.exec(clean);
    if(move)return {op:'move',ns:[num(move[1]),num(move[3])],side:move[2]};
    if(/^(?:omit|skip|drop|remove) (?:the |all )?(?:redundant|unnecessary) (?:preview )?steps(?: from (?:the |my )?preview)?$/.test(clean))return {op:'trim'};
    const relative=/^(?:omit|skip|leave out|drop) (?:the )?(first|second|third|fourth|fifth|sixth|last|penultimate|that|this|next|previous) (?:preview )?step$/.exec(clean);
    if(relative){
      const word=relative[1],offset={that:0,this:0,next:1,previous:-1}[word];
      if(offset!==undefined&&(!report.focus||report.choice))return {op:'unfocused'};
      const n=offset!==undefined?report.focus+offset:word==='last'?report.total:word==='penultimate'?report.total-1:
        ['first','second','third','fourth','fifth','sixth'].indexOf(word)+1;
      return {op:'omit',ns:[n]};
    }
    const range=/^(?:omit|skip|leave out|drop) steps? (\w+) (?:through|to)(?: (?:step )?(\w+))?$/.exec(clean);
    if(range){
      const a=num(range[1]),b=num(range[2]);
      if(!Number.isInteger(a)||!Number.isInteger(b)||a<1||b<a||b>report.total)return {op:'range',ns:[a,b]};
      return {op:'omit',ns:Array.from({length:b-a+1},(_,i)=>a+i)};
    }
    const unfinished=/^(omit|skip|leave out|drop|swap|switch) steps? (\w+) (?:and|with)(?: step)?$/.exec(clean);
    if(unfinished)return {op:/^(swap|switch)$/.test(unfinished[1])?'swap':'omit',ns:[num(unfinished[2]),null]};
    const edit=/^(omit|skip|leave out|drop|stop after|swap|switch) steps? (\w+)(?: (?:and|with) (?:step )?(\w+))?(?: (?:from|in) (?:that|the) preview)?$/.exec(clean);
    if(!edit)return null;
    const ordinal=x=>/^(?:one|two|three|four|five|six|seven|eight|nine|ten|\d{1,2})$/.test(x)?num(x):null;
    return {op:/^(?:swap|switch)$/.test(edit[1])?'swap':edit[1]==='stop after'?'stop':'omit',
      ns:edit.slice(2).filter(Boolean).map(ordinal)};
  }
  const previewState=({source,order,focus,label})=>({source,order,focus,label:label||'Original preview.'});
  // Keep only typed sketches, indices and labels. Each revision is simulated
  // from the same screen state and inherits the original two-minute window.
  function updatePreview(report,env,scope,s,source,order,note,focus,navigation){
    if(order.length>6)return no('Keep up to six steps. Omit a step before restoring another one.');
    if(order.slice(0,-1).some(i=>source[i].a==='page'))return no('Opening another page must stay last. I kept the previous preview. Nothing changed.');
    const ticket={};
    previews.set(scope,ticket);
    const reply=projectPreview(env,scope,ticket,s,source,order,report.time,note,report.baseline);
    if(ticket.report){
      const same=order.length===report.order.length&&order.every((id,i)=>id===report.order[i]&&JSON.stringify(source[id])===JSON.stringify(report.source[id]));
      const state=navigation||(same?{past:report.past,future:report.future,label:report.label}:
        {past:[...(report.past||[]),previewState(report)].slice(-12),future:[],label:note});
      Object.assign(ticket.report,state,{focus});
      if(report.topics?.size&&previews.get(scope)===ticket&&!env.cancelled?.())
        reply.text+='\n'+explainProjection(ticket.report,report.topics,env,scope,s);
    }
    return reply;
  }
  // Hold one missing position, never the input string. The original report
  // binds a short reply to this chart snapshot and its review deadline.
  function clarifyPositions(edit,report,scope){
    const {op,side}=edit,ns=edit.ns.slice();
    if(op==='swap'&&ns.length===1)ns.push(null);
    const valid=n=>Number.isInteger(n)&&n>=1&&n<=report.total;
    const [a,b]=ns;
    const range=op==='range';
    const missing=!valid(a)?0:ns.length===2&&(!valid(b)||a===b||range&&a>b)?1:-1;
    if(missing<0)return null;
    const fixed=ns[1-missing];
    if(ns.length===2&&!valid(fixed))return no('Give both step numbers from this preview. Nothing changed.');
    const candidates=report.order.map((_,i)=>i+1).filter(n=>{
      if(range)return (missing?n>fixed:n<fixed)&&Math.abs(n-fixed)+1<report.total;
      if(op==='omit'&&report.total<=ns.length)return false;
      if(op==='swap'||op==='move'){
        const from=missing?fixed:n,to=missing?n:fixed;
        const page=i=>report.source[report.order[i-1]].a==='page';
        if(page(from)||page(to)&&(op==='swap'||side==='after'))return false;
        if(op==='move'&&from===to+(side==='after'?1:-1))return false;
      }
      return n!==fixed;
    });
    if(!candidates.length)return no(range?'Choose a forward range that leaves at least one step. Nothing changed.':'Choose a different edit that leaves at least one step. Nothing changed.');
    const prompt=range?(missing?'Which step ends the range starting at '+fixed+'?':'Which step starts the range ending at '+fixed+'?'):
      op==='move'?(missing?'Move step '+fixed+' '+side+' which step?':'Which step should I move '+side+' step '+fixed+'?'):
      op==='swap'?'Swap step '+fixed+' with which step?':op==='stop'?'Which step should I stop after?':
      fixed?'Which step should I omit along with step '+fixed+'?':'Which step should I omit?';
    const {topics,...preview}=report;
    ns[missing]=null;
    const choice={positions:{op,side,ns,missing},prompt,candidates,topics};
    previews.set(scope,{report:{...preview,choice}});
    return no(prompt+' Choose '+candidates.join(' or ')+'. Nothing changed.');
  }
  function revisePreview(edit,report,env,scope,s){
    const {order,past=[],future=[]}=report;
    if(report.choice&&edit.op!=='history'){
      report={...report,choice:null};
      previews.set(scope,{report});
    }
    if(edit.op==='unfocused')edit={op:'omit',ns:[null]};
    if(edit.ns){
      const prompt=clarifyPositions(edit,report,scope);
      if(prompt)return prompt;
      if(edit.op==='range'){
        const [a,b]=edit.ns;
        edit={op:'omit',ns:Array.from({length:b-a+1},(_,i)=>a+i)};
      }
    }
    let source=report.source;
    let next=order.slice(),note;
    if(edit.op==='history'){
      return ok(['Control preview history only. Nothing changed on screen.',
        ...past.map(x=>'Earlier — '+x.label),'Current — '+previewState(report).label,
        ...future.map(x=>'Redo — '+x.label),'Say “undo preview edit” or “redo preview edit”.'].join('\n'));
    }
    if(edit.op==='undo'||edit.op==='redo'){
      const undo=edit.op==='undo',target=undo?past.at(-1):future[0];
      if(!target)return no('No '+(undo?'earlier':'later')+' control preview is available. Nothing changed.');
      const state={past:undo?past.slice(0,-1):[...past,previewState(report)],
        future:undo?[previewState(report),...future]:future.slice(1),label:target.label};
      return updatePreview(report,env,scope,s,target.source,target.order,(undo?'Undid':'Redid')+' one preview edit. '+target.label,target.focus,state);
    }
    if(edit.op==='reinstate'){
      const id=edit.id-1,anchor=order[edit.target-1],old=order.indexOf(id);
      if(!Number.isInteger(id)||id<0||id>=report.baseline.total)return no('Choose an original step from 1 to '+report.baseline.total+'. Nothing changed.');
      if(edit.side&&(anchor===undefined||anchor===id))return no('Choose a different current preview step as the destination.');
      source=source.slice();
      source[id]=report.baseline.source[id];
      if(old>=0)next.splice(old,1);
      let pos=edit.side?next.indexOf(anchor)+Number(edit.side==='after'):old;
      if(pos<0){
        pos=next.findIndex(i=>i>id&&i<report.baseline.total);
        if(pos<0)pos=next.length;
      }
      next.splice(pos,0,id);
      note='Restored original step '+edit.id+' at step '+(pos+1)+'.';
    }else if(edit.op==='trim'){
      const skip=new Set(report.lines.flatMap(line=>{
        const m=/^(\d+)\. (?:No change needed|Replay is already off)/.exec(line);
        return m?[+m[1]]:[];
      }));
      if(!skip.size)return ok('No confirmed redundant steps. I kept the previous preview.');
      next=order.filter((_,i)=>!skip.has(i+1));
      if(!next.length)return ok('Every step is redundant. I kept the preview for reference.');
      note='Omitted redundant steps '+[...skip].join(', ')+'.';
    }else if(edit.op==='restore'){
      source=report.baseline.source;
      next=source.map((_,i)=>i);
      note='Original preview restored.';
    }else{
      const {op,ns}=edit,[a,b]=ns;
      if(ns.some(n=>!Number.isInteger(n)||n<1||n>order.length)||a===b||op==='swap'&&!b||op==='stop'&&b)
        return no('Choose valid step numbers from this '+order.length+'-step preview. Nothing changed.');
      if(op==='move'){
        const [item]=next.splice(a-1,1);
        next.splice(next.indexOf(order[b-1])+Number(edit.side==='after'),0,item);
        note='Moved step '+a+' '+edit.side+' step '+b+'.';
      }else if(op==='swap'){
        [next[a-1],next[b-1]]=[next[b-1],next[a-1]];
        note='Swapped steps '+a+' and '+b+'.';
      }else if(op==='stop'){
        next=next.slice(0,a);
        note='Stopped after step '+a+'.';
      }else{
        next=next.filter((_,i)=>!ns.includes(i+1));
        note='Omitted '+(ns.length>2?'steps '+a+' through '+ns.at(-1):b?'steps '+a+' and '+b:'step '+a)+'.';
      }
      if(!next.length)return ok('Preview only. That would leave no steps. I kept the previous preview. Nothing changed.');
    }
    return updatePreview(report,env,scope,s,source,next,note);
  }
  // Correct a typed field, never pass the replacement words to the live parser.
  function spokenCorrection(q){
    const clean=q.replace(/\s+/g,' ').replace(/^(?:(?:please|actually|sorry|no|wait|can you|could you)[, ]+)+/,'')
      .replace(/^(?:what if (?:i|we|you) )/,'').replace(/ instead$/,'');
    const named=/^(?:(?:changed?|correct|make|replace) (?:preview )?step (\w+)(?: to| with)?|(?:preview )?step (\w+) (?:should be|should use|needs to be))[, ]+(.+)$/.exec(clean);
    const implicit=/^(?:i mean|i meant|make that|correction)[, ]+(.+)$/.exec(clean);
    if(!named&&!implicit)return null;
    const step=named?num(named[1]||named[2]):undefined;
    const words=named?named[3]:implicit[1];
    const bad={error:'Specify one panel, layout, zoom direction, candle movement, chart type, display toggle, sync setting or replay speed for a preview step. I kept the previous preview.'};
    if(named&&(!Number.isInteger(step)||step<1))return bad;
    if(/^(?:scroll|pan) (?:left|right) /.test(words)){
      const move=clause(words);
      if(move?.a==='scroll'&&move.n>=1&&move.n<=200)return {step,...move};
    }
    const window=barWindow(words);
    if(window)return windowError(window)?bad:{step,...window};
    let m;
    if((m=rx('(?:(?:select|use|go to|switch to) )?(?:the )?(?:panel|chart) (?:number )?#').exec(words))){
      const n=num(m[1]);return n>=1&&n<=4?{step,a:'panel',n}:bad;
    }
    if((m=rx('(?:(?:show|use|arrange) )?# (?:panels|charts)').exec(words))){
      const n=num(m[1]);return n>=1&&n<=4?{step,a:'layout',n}:bad;
    }
    if((m=/^zoom (in|out)$/.exec(words)))return {step,a:'zoom',in:m[1]==='in'};
    if((m=/^(?:set )?replay speed(?: to)? (1|2|5|10) ?(?:x|times)?$/.exec(words)))return {step,a:'speed',v:+m[1]};
    if(named&&(m=/^(1|2|5|10) ?x$/.exec(words)))return {step,a:'speed',v:+m[1]};
    for(const [k,w] of SW){
      if((m=rx('(show|hide|enable|disable) (?:the )?(?:'+w+')').exec(words)))return {step,a:'sw',k,on:['show','enable'].includes(m[1])};
      if((m=rx('(?:'+w+') (on|off)').exec(words)))return {step,a:'sw',k,on:m[1]==='on'};
    }
    for(const [k,w] of SYNC){
      if((m=rx('(sync|link|unsync|unlink|stop syncing) (?:the )?(?:'+w+')').exec(words)))return {step,a:'sync',k,on:['sync','link'].includes(m[1])};
    }
    if(named||/\bchart$/.test(words))for(const [k,w] of TYPES){
      if(rx('(?:(?:use|switch to) )?(?:an? )?(?:'+w+')(?: chart)?').test(words))return {step,a:'type',k};
    }
    if((m=rx('(?:(step|scroll|pan|move replay) )?(?:(back|backward|backwards|forward|forwards) (?:by )?)?# (?:bars?|candles?|steps?)').exec(words))){
      const n=num(m[3]);
      if(n<1||n>200)return bad;
      return {step,a:m[1]?(/scroll|pan/.test(m[1])?'scroll':'rp'):null,n,dir:m[2]?(/^back/.test(m[2])?-1:1):null};
    }
    if(named||/^(?:panel|chart|zoom|step|scroll|pan|move replay)\b/.test(words))return bad;
    return null;
  }
  // Match the control the person named, even when another step has focus.
  // Parse each side independently and retain only typed control fields.
  function replaceControl(q,report){
    const clean=q.replace(/^(?:(?:please|actually|sorry|no|wait)[, ]+)+/,'');
    const relative=/^(?:change|replace|make) (that|this|the next|the previous|the other) (?:preview )?step (?:to |with )?(.+)$/.exec(clean);
    if(relative){
      const offset={'the next':1,'the previous':-1}[relative[1]]||0;
      const other=relative[1]==='the other';
      const n=other?3-report.focus:report.focus+offset;
      if(!report.focus||report.choice||other&&report.total!==2||n<1||n>report.total)
        return {error:'Which preview step? Give its number and the replacement. Nothing changed.'};
      return spokenCorrection('change step '+n+' to '+relative[2]);
    }
    const direct=/^(?:replace (.+?) with|change (.+?) to) (.+?)(?: in (?:the |my )?preview)?$/.exec(clean);
    const reverse=/^(?:i meant? |use )?(.+?) instead of (.+?)(?: in (?:the |my )?preview)?$/.exec(clean);
    if(!direct&&!reverse)return null;
    const from=direct?direct[1]||direct[2]:reverse[2],to=direct?direct[3]:reverse[1];
    if(/^(?:preview )?step (?:\d+|one|two|three|four|five|six)$/.test(from))return null;
    const parseSide=words=>{
      const {step,...value}=spokenCorrection('change step 1 to '+words)||{error:true};
      return value;
    };
    const old=parseSide(from);
    if(old.error)return null;
    const change=parseSide(to);
    if(change.error||old.a&&change.a&&old.a!==change.a)
      return {error:'Name a replacement of the same kind for that preview step. I kept the previous preview.'};
    return {...change,from:old};
  }
  function matchesControl(x,old){
    if(old.a&&x.a!==old.a)return false;
    if(!old.a&&!['scroll','rp'].includes(x.a))return false;
    if(old.dir&&old.dir!==(x.a==='rp'?(x.k==='fwd'?1:-1):x.dir))return false;
    return ['k','on','n','in','v','offset'].every(key=>old[key]===undefined||old[key]===x[key]);
  }
  function correctPreview(edit,report,env,scope,s){
    // A new correction supersedes the previous question even if it cannot
    // be applied. A delayed answer must never revive the older edit.
    if(report.choice){
      report={...report,choice:null};
      previews.set(scope,{report});
    }
    if(edit.error)return no(edit.error);
    const {source,order}=report;
    const fits=x=>{
      if(edit.a&&edit.a!==x.a)return false;
      if(edit.from&&!matchesControl(x,edit.from))return false;
      if(!edit.from&&!edit.step&&(x.a==='sw'||x.a==='sync'))return x.k===edit.k;
      if(x.a==='rp')return ['fwd','back'].includes(x.k);
      return x.a==='scroll'||x.a===edit.a;
    };
    const candidates=order.map((id,i)=>fits(source[id])?i+1:null).filter(Boolean);
    const step=edit.step??(!edit.from&&candidates.includes(report.focus)?report.focus:candidates.length===1?candidates[0]:null);
    if(!step&&candidates.length>1){
      // Keep only typed fields and current preview positions, never the utterance.
      const {topics,...preview}=report;
      const prompt='Which preview step did you mean?';
      previews.set(scope,{report:{...preview,choice:{edit,candidates,topics,prompt}}});
      return no(prompt+' Choose '+candidates.join(' or ')+'. Nothing changed. Say “compare correction options” or identify the panel.');
    }
    if(!step||!candidates.includes(step))return no('That correction does not fit the selected preview step. I kept the previous preview.');
    const id=order[step-1],next=source.slice();
    next[id]=editedControl(source[id],edit);
    return updatePreview(report,env,scope,s,next,order,'Updated step '+step+' in the preview.',step);
  }
  function editedControl(old,edit){
    const x={...old};
    if(old.a==='window'){x.k=edit.k;x.n=edit.n;x.offset=edit.offset;}
    else if(old.a==='zoom')x.in=edit.in;
    else if(old.a==='type')x.k=edit.k;
    else if(old.a==='sw'||old.a==='sync'){x.k=edit.k;x.on=edit.on;}
    else if(old.a==='speed'){x.v=edit.v;delete x.step;}
    else{
      x.n=edit.n;
      if(old.a==='layout'&&x.n!==2)delete x.id;
      if(old.a==='scroll'&&edit.dir)x.dir=edit.dir;
      if(old.a==='rp'&&edit.dir)x.k=edit.dir===1?'fwd':'back';
    }
    return sketch(x);
  }
  const signature=s=>s&&JSON.stringify({
    k:s.k,tf:s.tf,n:s.n,act:s.act,bars:s.bars,fromTime:s.fromTime,toTime:s.toTime,type:s.type,log:s.log,pct:s.pct,
    replay:!!s.replay,at:s.replay?.at,end:s.replay?.end,playing:s.replay?.playing,speed:s.replay?.speed,
    sync:SYNC.map(([k])=>s.syn?.[k]),display:SW.map(([k])=>s[k])
  });
  function screenDifference(before,after){
    const a=JSON.parse(before),b=JSON.parse(after),lines=[];
    const changed=k=>a[k]!==b[k],number=(n,offset=0)=>Number.isSafeInteger(n)&&n>=0?String(n+offset):'unknown';
    const count=(k,label,offset=0)=>{if(changed(k))lines.push(label+' — '+number(a[k],offset)+' → '+number(b[k],offset)+'.');};
    const state=x=>x===true?'on':x===false?'off':'unknown';
    // Field labels are local. Never repeat arbitrary page strings or old preview instructions.
    if(changed('k'))lines.push('The selected market changed.');
    if(changed('tf')){
      const frame=f=>typeof f==='string'&&/^\d{1,3}[smhdw]$/i.test(f)?f:'unknown';
      lines.push('Timeframe — '+frame(a.tf)+' → '+frame(b.tf)+'.');
    }
    count('n','Panel count');count('act','Active panel',1);
    if(lines.length)return {text:lines.join(' ')+' Select the intended chart and request a new controls preview.'};
    count('bars','Loaded bars');
    if(changed('fromTime')||changed('toTime')){
      const utc=t=>Number.isSafeInteger(t)&&t>=0&&t<253402300800?new Date(t*1000).toISOString().slice(0,19).replace('T',' '):'unknown';
      const windowOf=x=>utc(x.fromTime)+' to '+utc(x.toTime);
      lines.push('The visible time window shifted. UTC '+windowOf(a)+' → '+windowOf(b)+'.');
    }
    if(changed('type')){
      const style=x=>typeof x==='string'&&Object.hasOwn(NAMES,x)?NAMES[x]:'unknown';
      lines.push('The chart style changed. '+style(a.type)+' → '+style(b.type)+'.');
    }
    if(changed('log')||changed('pct')){
      const scale=x=>x.log===true&&x.pct===true?'unknown':x.log===true?'logarithmic':x.pct===true?'percentage':x.log===false&&x.pct===false?'linear':'unknown';
      lines.push('The price scale changed. '+scale(a)+' → '+scale(b)+'.');
    }
    if(changed('replay'))lines.push(b.replay?'Replay started.':'Replay ended.');
    else if(b.replay){
      count('at','Replay cursor');count('end','Replay limit');
      if(changed('playing'))lines.push('Replay playback — '+state(a.playing)+' → '+state(b.playing)+'.');
      count('speed','Replay speed');
    }
    for(const [key,fields,prefix] of [['sync',SYNC,'Sync '],['display',SW,'Display ']]){
      fields.forEach(([, ,name],i)=>{
        if(a[key][i]!==b[key][i])lines.push(prefix+name+' — '+state(a[key][i])+' → '+state(b[key][i])+'.');
      });
    }
    const sameTarget=typeof b.k==='string'&&!!b.k&&typeof b.tf==='string'&&!!b.tf;
    return {text:lines.join(' ')+(sameTarget?'':' Confirm the chart and request a new preview.'),sameTarget};
  }
  // Original step IDs survive every swap and omission. Compare projections
  // only, without simulating a second request or changing the active ticket.
  function comparePreview(report,focus){
    const {baseline:base,order,source,outcome:next}=report;
    const changed=id=>JSON.stringify(source[id])!==JSON.stringify(base.source[id]);
    const at=(p,n)=>n<0?'Omitted.':p.stop&&n+1>p.stop?'Skipped after step '+p.stop+'.':
      p.lines[n+1].replace(/^\d+\. /,'');
    const describe=i=>{
      const j=order.indexOf(i),before=at(base,i),after=at(next,j);
      if(j<0)return 'Original step '+(i+1)+' omitted — '+before;
      const label='Original step '+(i+1)+(j===i?' (same position)':' → step '+(j+1));
      return label+' — '+(before===after?(changed(i)?'Setting changed, projected result unchanged. ':'')+after:before+' → '+after);
    };
    const lines=['Preview comparison only. Nothing changed on screen.'];
    if(focus){
      const n=num(focus[1]);
      if(!(n>=1&&n<=base.total))return no('The original preview had '+base.total+' steps. Nothing changed.');
      return ok([...lines,describe(n-1)].join('\n'));
    }
    if(order.length===base.total&&order.every((id,i)=>i===id&&!changed(id)))
      return ok(lines[0]+' The current steps match the original preview. '+base.target);
    const status=p=>p.stop?'Blocked at step '+p.stop+'. '+p.lines[p.stop].replace(/^\d+\. Blocked\. /,''):'No blocker identified.';
    lines.push('Original — '+base.total+' steps. '+base.target+' '+status(base),
      'Revised — '+order.length+(order.length===1?' step. ':' steps. ')+next.target+' '+status(next));
    const state=x=>x===true?'on':x===false?'off':'unknown';
    const cursor=p=>p.replay===true&&Number.isSafeInteger(p.cursor)&&Number.isSafeInteger(p.end)?
      'on with '+(p.end-p.cursor)+(p.end-p.cursor===1?' candle left':' candles left'):state(p.replay);
    if(cursor(base)!==cursor(next))lines.push('Replay — '+cursor(base)+' → '+cursor(next)+'.');
    for(const [key,,name] of SYNC)if(base.sync[key]!==next.sync[key])
      lines.push('Sync '+name+' — '+state(base.sync[key])+' → '+state(next.sync[key])+'.');
    if(base.original&&next.original)SW.forEach(([,,name],i)=>{
      if(base.switches[i]!==next.switches[i])lines.push(name+' — '+state(base.switches[i])+' → '+state(next.switches[i])+'.');
    });
    source.forEach((_,i)=>{
      const j=order.indexOf(i);
      if(i>=base.total){
        if(j>=0)lines.push('Added step '+(j+1)+' — '+at(next,j));
        return;
      }
      if(j!==i||changed(i)||at(base,i)!==at(next,j))lines.push(describe(i));
    });
    return ok(lines.join('\n'));
  }
  // Only repair the simulated sequence. Probe complete candidate orders before
  // replacing a preview, without creating executable actions or renewing its age.
  function repairPreview(report,env,scope,s,select,describeCandidate){
    const {order,source,stop,time,baseline}=report;
    const info=t=>ok('Preview only. Nothing changed on screen. '+t);
    if(!stop)return info('I found no blocked step in this preview.');
    const pos=stop-1,blocked=source[order[pos]],candidates=[];
    const add=(ids,note,parts=source)=>{
      if(ids.length<=6)candidates.push({ids,note,parts});
    };
    const before=(id,why)=>{
      const from=order.indexOf(id);
      if(from>=0&&from<=pos)return;
      const ids=order.filter(x=>x!==id);ids.splice(pos,0,id);
      const label=from>=0?'Move step '+(from+1):'Restore omitted original step '+(id+1);
      add(ids,label+' before step '+stop+' '+why+'.');
    };
    let advice;
    if(blocked.a==='panel'){
      if(!(blocked.n>=1&&blocked.n<=4))return info('Choose a panel from 1 to 4. I cannot preview a larger layout.');
      const fits=id=>source[id].a==='layout'&&source[id].n>=blocked.n;
      for(const id of order.slice(stop).filter(fits))before(id,'to make panel '+blocked.n+' available');
      for(let id=0;id<baseline.total;id++)if(!order.includes(id)&&fits(id))
        before(id,'to make panel '+blocked.n+' available');
      let needed=blocked.n;
      for(const id of order.slice(stop)){
        const x=source[id];
        if(x.a==='layout')break;
        if(x.a==='panel')needed=Math.max(needed,x.n);
      }
      if(order.length<6&&needed<=4){
        // New layout IDs follow all original IDs, so comparing or restoring
        // the initial request cannot accidentally include an inserted step.
        const parts=source.slice(),ids=order.slice();
        let id=parts.findIndex((x,i)=>i>=baseline.total&&!order.includes(i)&&x.n===needed);
        if(id<0)id=parts.push(sketch({a:'layout',n:needed}))-1;
        ids.splice(pos,0,id);
        add(ids,'Insert a '+needed+'-panel layout before step '+stop+' to make the requested panels available.',parts);
      }
      advice=needed>4?'Choose panel numbers between 1 and 4.':'Include a layout with at least '+needed+' panels before step '+stop+'. Keep the sequence within six steps.';
    }else if(blocked.a==='rp'||blocked.a==='speed'){
      // Do not carry replay settings across panel switches or invent a start date.
      for(let j=stop;j<order.length;j++){
        const x=source[order[j]];
        if(x.a==='panel'||x.a==='layout')break;
        if(x.a==='rpstart')before(order[j],'to start replay first');
        else if(x.a==='rp'&&((['fwd','play'].includes(blocked.k)&&x.k==='back')||
            (blocked.k==='back'&&x.k==='fwd')))before(order[j],'to leave room for the replay movement');
      }
      for(let j=pos-1;j>=0;j--){
        const x=source[order[j]];
        if(x.a==='panel'||x.a==='layout'||x.a==='rpstart')break;
        if(x.a==='rp'&&x.k==='exit'){
          const ids=order.slice();ids.splice(pos,0,ids.splice(j,1)[0]);
          add(ids,'Move the replay exit at step '+(j+1)+' after step '+stop+' so the replay control comes first.');
          break;
        }
      }
      advice=report.outcome.replay?'Choose a replay position with candles available in that direction.':
        'Specify where to start replay before step '+stop+'. I will not guess the start date.';
    }else return info(report.lines[stop]+' I cannot repair that by reordering the controls.');
    for(const {ids,note,parts} of candidates){
      const probe=projectPreview(env,scope,null,s,parts,ids,time,note,baseline);
      if(probe.stop)continue;
      if(describeCandidate)return describeCandidate(probe);
      if(!select)return info(note+' '+probe.target+' Say “preview that fix” to inspect all steps.');
      return updatePreview(report,env,scope,s,parts,ids,note);
    }
    return info('I could not clear all blockers with one correction. '+advice+' To see which controls could remain in order, say “find the longest unblocked preview”.');
  }
  // Compare the currently displayed sequence, not the pre-edit baseline.
  // The null projection ticket neither registers an edit nor grants permission
  // to run anything. Keep only the resulting descriptions for follow-ups.
  function screenImpact(env,scope,report,snapshot){
    const {source,order,time,outcome:before}=report;
    const after=projectPreview(env,scope,null,snapshot,source,order,time,'');
    const reached=p=>p.stop?p.stop-1:p.total;
    const effect=(p,n)=>n>p.stop&&p.stop?'Skipped after step '+p.stop+'.':
      p.lines[n].replace(/^\d+\. /,'').replace(/ Ask “how can I fix that\?”$/,'');
    const changes=order.map((_,i)=>{
      const old=effect(before,i+1),now=effect(after,i+1);
      return old===now?null:'Step '+(i+1)+' — '+old+' → '+now;
    });
    const lines=changes.filter(Boolean);
    if(before.stop!==after.stop){
      const blocker=p=>p.stop?'blocked at step '+p.stop:'no blocker';
      lines.unshift('Sequence — '+blocker(before)+' → '+blocker(after)+'. '+reached(after)+' of '+after.total+' steps would run.');
    }
    if(before.target!==after.target)lines.push('Destination — '+before.target+' → '+after.target);
    const moved=order.slice(0,Math.min(reached(before),reached(after))).some(id=>source[id].a==='rp')&&
       before.replay&&after.replay&&Number.isSafeInteger(before.cursor)&&Number.isSafeInteger(after.cursor)&&before.cursor!==after.cursor;
    if(moved)
      lines.push('Projected replay cursor — '+before.cursor+' → '+after.cursor+'.');
    return {changes,oldStop:before.stop,moved,destination:before.target!==after.target,
      text:lines.length?'Expected impact\n'+lines.join('\n'):'The projected steps and blockers are unchanged.'};
  }
  function impactQuestion(q){
    const cmd=q.replace(/^(?:please |could you |can you )/,'');
    if(/^(?:which (?:screen |control )?steps? needs? attention(?: first)?|what (?:should i|do i need to) (?:check|review|fix) first|where should i start)$/.test(cmd))return 'priority';
    if(/^(?:how (?:can|do|should) (?:i|we) (?:fix|resolve|clear) (?:the |that |this )?(?:new )?(?:blocker|blocked step|block)|how can i fix that|preview (?:a |the |that )?(?:fix|repair|correction))$/.test(cmd))return 'repair';
    if(/^(?:what (?:still works|can still run|would run)(?: before (?:the |that )?(?:blocker|blocked step))?|preview (?:only )?(?:the )?(?:steps before (?:the |that )?(?:blocker|blocked step)|reachable steps))$/.test(cmd))return 'prefix';
    if(/^(?:preview (?:it |that |the controls )?without (?:the )?(?:redundant|unnecessary) steps|which steps (?:are (?:now )?redundant|can i leave out))$/.test(cmd))return 'trim';
    if(/^(?:what if (?:i|we) (?:skip|omit)|preview (?:it |that )?without) (?:the |that )?(?:blocked step|blocker)$/.test(cmd))return 'skip';
    return null;
  }
  // Rehearse against the same validated screen as the change report.
  // These alternatives never overwrite the sequence retained for refresh.
  function impactAdvice(mode,ticket,env,scope,s){
    const {source,time}=ticket.report,{changes,oldStop,moved,destination}=ticket.impact;
    const order=source.map((_,i)=>i);
    const project=ids=>projectPreview(env,scope,null,s,source,ids,time,'');
    const current=project(order),{stop,lines,idle,total,target}=current;
    const reached=stop?stop-1:total;
    const clean=line=>line.replace(/ Ask “how can I fix that\?”$/,'');
    const info=message=>ok(message+'\nNo controls ran. Say “preview those controls again” to refresh the original sequence.');
    const render=(ids,heading)=>{
      if(!ids.length)return info(heading+' No steps remain.');
      const probe=project(ids);
      const text=probe.lines.slice(1).map((line,i)=>'Step '+(ids[i]+1)+' — '+clean(line).replace(/^\d+\. /,''));
      if(probe.stop)text.push('The sequence would stop at original step '+(ids[probe.stop-1]+1)+'.');
      return info([heading,...text,probe.target].join('\n'));
    };
    if(mode==='prefix')return render(order.slice(0,reached),stop?'Before step '+stop+' only.':'All steps are reachable.');
    if(mode==='trim'){
      if(!idle.length)return info('No redundant switches were identified in the '+reached+' reachable steps.');
      return render(order.filter(id=>!idle.includes(id+1)),'Leaving out already satisfied steps '+idle.join(', ')+'.');
    }
    if(mode==='skip'){
      if(!stop)return info('There is no blocked step to omit.');
      if(source[stop-1].a==='panel')return info('Skipping panel selection could send later steps to another chart. Ask “preview a fix” to check the layout first.');
      return render(order.filter(id=>id!==stop-1),'Without blocked step '+stop+'.');
    }
    if(mode==='repair'){
      if(!stop)return info('There is no remaining blocker. '+target);
      const blocked=source[stop-1];
      if(s.bars===0&&['range','scroll','date','edge','zoom'].includes(blocked.a))
        return info('Step '+stop+' needs loaded candles. Wait for chart history to load, then request a new preview. Reordering alone cannot supply the missing candles.');
      if(blocked.noYear&&!current.original)return info('Give a date with the year for step '+stop+'. The selected panel’s visible year is unknown.');
      const report={...current,order,time,baseline:current,outcome:current};
      return repairPreview(report,env,scope,s,false,probe=>info([...probe.lines,probe.target].join('\n')));
    }
    const notes=[];
    if(stop){
      notes.push('Check step '+stop+' first. '+clean(lines[stop]).replace(/^\d+\. Blocked\. /,'')+' Ask “preview a fix”.');
      if(total>stop)notes[0]+=' Steps after '+stop+' are skipped because of this blocker. Their own requirements are still unchecked.';
    }else if(oldStop)notes.push('Recheck step '+oldStop+' first. Its blocker cleared and '+(total-oldStop+1)+' more steps would now be reached.');
    if(destination)notes.push('Verify the changed destination. '+target);
    if(moved)notes.push('Check the replay position. The sequence would now finish at candle '+current.cursor+'.');
    const affected=order.slice(0,reached).filter(id=>changes[id]&&!idle.includes(id+1)&&(!oldStop||id+1<oldStop));
    if(affected.length)notes.push('First changed action still reachable in both previews — '+changes[affected[0]]);
    if(idle.length)notes.push('Already satisfied at '+(idle.length===1?'step ':'steps ')+idle.join(', ')+'. Ask “preview without redundant steps”.');
    if(!notes.length)notes.push('No projected action or destination needs a new review based on the tracked changes.');
    return info(notes.join('\n'));
  }
  function readPreview(env,scope,ticket,issue={},draftOnly=false){
    try{
      const report=draftOnly?ticket?.draft:ticket?.report,hands=env.page?.hands;
      if(!report||runs.has(scope)||previews.get(scope)!==ticket||env.cancelled?.())return null;
      if(!hands||hands!==report.hands){issue.text='The chart connection changed. Open the intended chart and ask for a new controls preview.';return null;}
      const snapshot=hands.state(),now=Date.now(),age=now-report.time;
      const calendar=report.source.some(x=>['rpstart','date','span'].includes(x.a));
      const remainingMs=Math.min(120000-age,calendar?(Math.floor(report.time/864e5)+1)*864e5-now:Infinity);
      if(!snapshot||!Number.isInteger(snapshot.n)||!Number.isInteger(snapshot.act)||snapshot.act<0||snapshot.act>=snapshot.n)return null;
      const key=signature(snapshot);
      if(previews.get(scope)!==ticket||runs.has(scope)||env.cancelled?.()||hands!==env.page?.hands)return null;
      if(!(age>=0&&remainingMs>0)){
        issue.text=calendar&&Math.floor(now/864e5)>Math.floor(report.time/864e5)?
          'The UTC date changed. Preview again with an explicit date.':'The two-minute review window is no longer valid. Ask for a new preview.';
        return null;
      }
      if(key!==report.key){
        const change=screenDifference(report.key,key);
        issue.text=change.text;
        if(change.sameTarget){issue.key=key;issue.snapshot=snapshot;}
        return null;
      }
      return {snapshot,remainingMs};
    }catch{return null;}
  }
  function retirePreview(scope,ticket,issue){
    if(previews.get(scope)!==ticket)return no('That control review changed. No controls ran.');
    previews.delete(scope);
    const {report}=ticket;
    let recovery='';
    if(issue.key&&!ticket.rebuild){
      // Only a new read-only projection can use these sketches. Omitted steps,
      // old choices, history and focus are intentionally left behind.
      const source=report.order.map(i=>report.source[i]);
      previews.set(scope,{rebuild:true,impact:issue.impact,report:{source,time:report.time,hands:report.hands,key:issue.key}});
      recovery=' Say “preview those controls again” to check the updated screen.';
    }else if(issue.key)recovery=' The screen changed again. Request a new preview.';
    return no('That control preview is out of date. '+(issue.text||'Preview the controls again.')+(issue.impact?'\n'+issue.impact.text+'\n':'')+recovery+' Nothing ran.');
  }
  function pausedReview(env){
    const scope=env?.previewScope||env,ticket=previews.get(scope);
    if(!ticket?.paused)return null;
    const current=readPreview(env,scope,ticket);
    return current?{token:ticket.paused,remainingMs:current.remainingMs}:null;
  }
  // Describe positions only. The step text, target and screen snapshot may
  // contain account-specific details and never belong in the shared menu.
  function controlProgress(report){
    const {stop,total,focus,choice,past,future,outcome}=report;
    const lines=[total+' preview step'+(total===1?'':'s')+'. None executed.'];
    if(stop)lines.push('Blocked at step '+stop+'. '+(total-stop)+' later step'+(total-stop===1?'':'s')+' unchecked.');
    else lines.push('No blocker identified.');
    if(outcome.idle.length)lines.push(outcome.idle.length+' already satisfied.');
    if(focus)lines.push('Last focus was step '+focus+'.');
    if(choice)lines.push('One unresolved question with '+choice.candidates.length+' options.');
    if(past?.length||future?.length)lines.push('Preview edits available to undo '+(past?.length||0)+', redo '+(future?.length||0)+'.');
    return lines.join(' ');
  }
  function pausedControlProgress(env,token){
    const scope=env?.previewScope||env,ticket=previews.get(scope);
    if(!token||ticket?.paused!==token||!readPreview(env,scope,ticket))return null;
    return controlProgress(ticket.report);
  }
  function resumeControlAt(scope,report,target){
    const {choice,focus,stop,total,lines}=report;
    const keep=reason=>no(reason+' The review is still paused. No controls ran.');
    if(target==='pending question'||target==='pending choice'){
      if(!choice)return keep('There is no unresolved choice.');
      previews.set(scope,{report,resumed:true});
      return ok('Preview only. '+(choice.prompt||'Which preview step did you mean?')+' Choose '+choice.candidates.join(' or ')+'. No controls ran.');
    }
    if(choice)return keep('Resolve the open choice first. Say “resume controls review at the pending question”.');
    let n;
    if(target==='blocker'||target==='blocked step'){
      if(!stop)return keep('No blocker was identified.');
      n=stop;
    }else if(target==='first skipped step'){
      if(!stop||stop===total)return keep('No later step was skipped.');
      n=stop+1;
    }else if(target==='last reachable step'){
      n=stop?stop-1:total;
      if(!n)return keep('The first step was blocked.');
    }else if(target==='first useful step'){
      n=report.order.findIndex((_,i)=>(!stop||i+1<stop)&&!report.outcome.idle.includes(i+1))+1;
      if(!n)return keep('No reachable change was identified.');
    }else if(target.startsWith('step '))n=num(target.slice(5));
    else{
      if(!focus)return keep('No earlier step was selected. Name a step number.');
      n=focus+(target==='next step'?1:target==='previous step'?-1:0);
    }
    if(!Number.isInteger(n)||n<1||n>total)return keep('Choose a step from 1 to '+total+'.');
    previews.set(scope,{report:{...report,focus:n},resumed:true});
    const detail=stop&&n>stop?'Step '+n+' was not evaluated because of step '+stop+'. '+lines[stop]:lines[n];
    return ok('Preview only. Resumed at step '+n+' of '+total+'. No controls ran.\n'+detail);
  }
  function controlReview(text,env,scope){
    if(typeof text!=='string'||text.length>100||/[\r\n]/.test(text))return null;
    const q=text.toLowerCase().trim().replace(/\s+/g,' ').replace(/[.?!]+$/,'');
    const match=/^(?:please )?(pause|resume|continue|discard|forget|cancel|return to|how long is left on) (?:my |the |this )?(?:paused )?(?:chart )?controls? review$/.exec(q);
    const ticket=previews.get(scope);
    const progress=/^(?:please )?(?:recap|summarize|summarise|show progress (?:on|for)|where (?:was i|did i leave off) (?:in|on)) (?:my |the |this )?(?:paused )?(?:chart )?controls? review$/.test(q);
    const resumeAt=/^(?:please )?(?:resume|continue|return to) (?:my |the |this )?(?:paused )?(?:chart )?controls? review (?:at|from|on) (?:the |my )?(blocker|blocked step|first skipped step|last reachable step|first useful step|focused step|last focus|next step|previous step|pending question|pending choice|step (?:one|two|three|four|five|six|seven|eight|nine|ten|\d{1,2}))$/.exec(q);
    const inspect=/^(?:what changed (?:on (?:the |my )?(?:screen|chart) )?since (?:the |my )?(?:(?:chart )?controls?|screen) (?:review|preview)|what changed since i asked about (?:the |my )?(?:screen|controls)|is (?:the |my )?controls? (?:review|preview) still current)$/.test(q)||
      ticket?.resumed&&/^(?:what(?:'s| has)? changed since then|what changed on (?:the |my )?(?:chart|screen))$/.test(q);
    const impactStep=ticket?.impact&&/^what changed (?:for|at) (?:screen |control )?step (one|two|three|four|five|six|seven|eight|nine|ten|\d{1,2})$/.exec(q);
    const impactList=ticket?.impact&&/^(?:which steps (?:are|were|would be) affected|what (?:is|would be) the impact|repeat the impact)$/.test(q);
    const advice=ticket?.impact&&impactQuestion(q);
    const rebuild=/^(?:please )?(?:preview (?:those|these|the same) controls again|refresh (?:the |my )?controls? preview)$/.test(q);
    if(!match&&!inspect&&!rebuild&&!impactStep&&!impactList&&!advice&&!progress&&!resumeAt)return null;
    const cmd=match?.[1],request={};
    reviewRequests.set(scope,request);
    return {actions:[],run:async()=>{
      const valid=()=>reviewRequests.get(scope)===request&&previews.get(scope)===ticket&&!env.cancelled?.();
      const stale=()=>no('That control review changed. No controls ran.');
      if(!valid())return stale();
      if(!ticket?.report)return no('No control review is available. Ask for a new controls preview.');
      const discard=['discard','forget','cancel'].includes(cmd);
      if(discard&&!text.includes('?')){
        previews.delete(scope);
        return ok('Discarded the controls review. Nothing changed on the chart.');
      }
      if(ticket.rebuild&&!rebuild&&!impactList&&!impactStep&&!advice)return no('That review is out of date. Say “preview those controls again” to check the updated screen.');
      const issue={},current=readPreview(env,scope,ticket,issue);
      if(!valid())return stale();
      if(!current){
        if(inspect&&issue.snapshot&&!ticket.rebuild){
          issue.impact=screenImpact(env,scope,ticket.report,issue.snapshot);
          if(!valid())return stale();
        }
        return retirePreview(scope,ticket,issue);
      }
      if(progress){
        if(!ticket.paused)return no('That controls review is not paused. Say “repeat the preview”.');
        const seconds=Math.ceil(current.remainingMs/1000);
        return ok(controlProgress(ticket.report)+' '+seconds+' second'+(seconds===1?'':'s')+' left. The review stays paused.');
      }
      if(resumeAt){
        if(!ticket.paused)return no('That review is already open. Nothing changed.');
        if(/[?？]/.test(text))return no('Say which step to resume directly. The review stays paused.');
        return resumeControlAt(scope,ticket.report,resumeAt[1]);
      }
      if(advice){
        const reply=impactAdvice(advice,ticket,env,scope,current.snapshot);
        return valid()?reply:stale();
      }
      if(impactStep||impactList){
        const {changes,text}=ticket.impact;
        const n=impactStep&&num(impactStep[1]);
        if(impactStep&&!(n>=1&&n<=changes.length))return no('Choose a step from 1 to '+changes.length+'. No controls ran.');
        return ok((impactStep?(changes[n-1]||'Step '+n+' has the same projected action.'):text)+' No controls ran. Say “preview those controls again” to refresh.');
      }
      if(rebuild&&ticket.rebuild){
        const {source,time}=ticket.report,fresh={};
        previews.set(scope,fresh);
        return projectPreview(env,scope,fresh,current.snapshot,source,source.map((_,i)=>i),time,'Checked against the updated screen.');
      }
      if(inspect||rebuild)return ok('The tracked chart settings still match the controls preview. No controls ran.'+
        (ticket.paused?' Say “resume controls review” to see the steps.':' Say “repeat the preview” to see the steps.'));
      if((discard||cmd==='pause')&&text.includes('?'))return no('Ask directly to pause or discard the review. Nothing changed.');
      if(cmd==='pause'||cmd==='how long is left on'){
        if(!ticket.paused&&cmd==='pause'){
          // Replace the ticket so a queued edit cannot reach the held preview.
          previews.set(scope,{report:ticket.report,paused:Object.freeze(Object.create(null))});
        }
        const seconds=Math.ceil(current.remainingMs/1000);
        return ok('Controls review '+(ticket.paused||cmd==='pause'?'paused':'open')+'. '+seconds+(seconds===1?' second':' seconds')+' left.'+
          (ticket.paused||cmd==='pause'?' Say “resume controls review” to continue.':'')+' No controls ran.');
      }
      if(!ticket.paused)return no('The controls review is already open. Say “repeat the preview”.');
      const {report}=ticket;
      previews.set(scope,{report,resumed:true});
      const position=report.choice?(report.choice.prompt||'Which preview step did you mean?')+' Choose '+report.choice.candidates.join(' or ')+'.':
        report.focus?'You were on step '+report.focus+'.':'';
      return ok([...report.lines,position].filter(Boolean).join('\n'));
    }};
  }
  function contextualChoice(q,report){
    if(!report.choice?.edit)return null;
    const words=q.replace(/^(?:actually|no|sorry|please)[, ]+/,'').replace(/^(?:(?:i meant|choose|use|apply it to|change|select) )/,'');
    if(/^(?:compare (?:the )?(?:correction options|possible edits|changes)|what would each (?:choice|option) do|which panels? are (?:they|those steps) on)$/.test(words))return {compare:true};
    const trial=/^(?:what if (?:we|i) (?:choose|edit|change|use) |what about |preview )/.test(words);
    const w=words.replace(/^(?:what if (?:we|i) (?:choose|edit|change|use) |what about |preview )/,'').replace(/ instead$/,'');
    if(/^(?:both(?: of them)?|both matches|all (?:of them|matches|matching steps))$/.test(w))return {both:w.startsWith('both'),trial};
    const match=/^(?:(?:the )?(?:(first|last|second|both|all) )?(?:one|ones|match|matches|step|steps) )?(on panel|before step|after step) (one|two|three|four|five|six|\d{1,2})$/.exec(w);
    if(match)return {relation:match[2],n:num(match[3]),which:match[1],trial};
    const omit=/^all (?:matches )?(?:except|but) (?:preview )?step (one|two|three|four|five|six|\d{1,2})$/.exec(w);
    if(omit)return {except:num(omit[1]),trial};
    const state=/^(?:the |all )?(blocked|skipped|reachable|redundant) (?:one|ones|match|matches|steps?)$/.exec(w);
    if(state)return {state:state[1],which:w.startsWith('all ')?'all':null,trial};
    return null;
  }
  function resolveControlChoice(selection,report,env,scope,s,question){
    const {candidates,edit,topics}=report.choice;
    const {source,order,outcome,stop}=report;
    const panel=n=>outcome.trace[n-1]?.panel;
    const state=n=>n===stop?'blocked':stop&&n>stop?'skipped':outcome.idle.includes(n)?'redundant':'reachable';
    const label=n=>'Step '+n+' • '+controlLabel(source[order[n-1]])+' • '+state(n)+' • '+
      (panel(n)?'starts on panel '+panel(n):'starting panel unknown');
    if(selection.compare){
      const lines=[report.choice.prompt+' Each correction starts from the same preview. Nothing selected.'];
      for(const n of candidates){
        const next=source.slice(),id=order[n-1];
        next[id]=editedControl(next[id],edit);
        const projected=projectPreview(env,scope,null,s,next,order,report.time);
        const description=JSON.stringify(next[id])===JSON.stringify(source[id])?'already matches':
          controlLabel(next[id])+(next[id].a==='rp'?' by '+next[id].n+' candles':'');
        lines.push(label(n)+' → '+description+'. '+(projected.stop?'Blocked at step '+projected.stop+'.':projected.target));
      }
      return ok(lines.join('\n'));
    }
    let selected=candidates;
    const keep=why=>no(why+' '+report.choice.prompt+' Choose '+candidates.join(' or ')+'. The correction is still pending.');
    const {relation,n,which}=selection;
    if(relation==='on panel')selected=candidates.filter(i=>panel(i)===n);
    else if(relation){
      if(n<1||n>report.total)return keep('That step is outside the preview.');
      selected=candidates.filter(i=>relation==='before step'?i<n:i>n);
    }else if(selection.except!=null){
      if(!candidates.includes(selection.except))return keep('That step is outside this correction.');
      selected=candidates.filter(i=>i!==selection.except);
    }else if(selection.state)selected=candidates.filter(i=>state(i)===selection.state||
      selection.state==='reachable'&&state(i)==='redundant');
    if(!selected.length)return keep('No matching step in that context.');
    if((selection.both||which==='both')&&selected.length!==2)return keep('“Both” needs exactly two matches.');
    if(['first','last','second'].includes(which)){
      const i=selected.at(which==='first'?0:which==='second'?1:-1);
      if(!i)return keep('That occurrence was not found.');
      selected=[i];
    }else if((relation||selection.state)&&selected.length>1&&!['all','both'].includes(which)){
      return keep('Several steps fit • '+selected.join(', ')+'. Specify first, last or all.');
    }
    const edits=new Map(selected.map(i=>[i,edit]));
    const result=applyLinkedCorrections({edits,trial:selection.trial},{...report,topics},env,scope,s,question);
    if(previews.get(scope)?.report===report)result.text+='\n'+report.choice.prompt+' Choose '+candidates.join(' or ')+'.';
    return result;
  }
  function choiceReply(q,report){
    const relative=report.choice&&/^(?:(?:use|choose|i meant) )?(?:the )?(first|second|third|fourth|fifth|sixth|last|earlier|later) (?:one|option|choice|match)$/.exec(q);
    const pick=report.choice&&/^(?:(?:use|choose|i meant) )?(?:preview )?(?:step )?(?:number )?(one|two|three|four|five|six|seven|eight|nine|ten|\d{1,2})$/.exec(q);
    const cancelChoice=report.choice&&/^(?:cancel (?:the )?(?:preview )?correction|never mind|nevermind|neither)$/.test(q);
    const options=report.choice&&/^(?:which steps?(?: again)?|what are (?:the|my) options|show (?:the )?choices|what would that change|what am i choosing between)$/.test(q);
    return {relative,pick,cancelChoice,options,contextual:contextualChoice(q,report)};
  }
  function ownsStepReply(text,scope,latest){
    const drawing=drawingReviews.get(scope);
    if(drawing&&drawingTopic(text,drawing)?.prior){
      if(latest===drawing.prompt)return true;
      drawingReviews.delete(scope);
    }
    const ticket=previews.get(scope),report=ticket?.report;
    if(ticket?.draft&&typeof latest==='string'&&latest.includes(ticket.draft.prompt)){
      const age=Date.now()-ticket.draft.time;
      return age>=0&&age<120000&&!!gapReply(text,ticket.draft);
    }
    if(ticket?.paused||ticket?.rebuild||!report?.choice?.prompt||typeof text!=='string'||text.length>160||
       typeof latest!=='string'||!latest.includes(report.choice.prompt))return false;
    const age=Date.now()-report.time;
    if(!(age>=0&&age<120000))return false;
    return Object.values(choiceReply(text.toLowerCase().trim().replace(/[?？.!]+$/,''),report)).some(Boolean);
  }
  function dependencyRequest(q){
    const downstream=/^(?:which steps? (?:depend|depends|rely|relies) on|what depends on|what would break without|check dependencies for) (?:preview )?step (\w+)$/.exec(q);
    if(downstream)return {omit:num(downstream[1])};
    const upstream=/^(?:what does|which steps does) (?:preview )?step (\w+) (?:depend|rely) on$/.exec(q);
    if(upstream)return {target:num(upstream[1])};
    const pair=/^compare (?:skipping|omitting|dropping) (?:preview )?steps? (\w+) (?:or|versus|vs|with skipping) (?:step )?(\w+)$/.exec(q);
    if(pair)return {pair:[num(pair[1]),num(pair[2])]};
    const select=/^(?:use|choose|preview) (?:the )?(first|second) (?:omission|skip) (?:option|alternative)$/.exec(q);
    if(select)return {pick:select[1]==='first'?0:1};
    if(/^(?:show (?:the )?(?:control |preview )?dependencies|which steps can i (?:drop|omit|skip) without blocking (?:the rest|other steps))$/.test(q))return {all:true};
    return null;
  }
  // Project each omission separately from the same snapshot. Keep the
  // displayed numbers, even when removing an early step shifts the others.
  function dependencies(request,report,env,scope,s,question){
    const {order,source,time,total,outcome:base}=report;
    if(report.choice)return no('Finish or cancel the open correction first. I kept the current preview.');
    if(request.pick!=null){
      const pair=report.omissionPair;
      if(!pair)return no('Compare two omissions first. Say “compare skipping step one or step two”.');
      const n=pair[request.pick];
      if(question)return ok('That would omit step '+n+' only. I kept the preview. Nothing ran.');
      return revisePreview({op:'omit',ns:[n]},report,env,scope,s);
    }
    const ids=request.pair||('omit' in request?[request.omit]:'target' in request?[request.target]:[]);
    if(ids.some(i=>!Number.isInteger(i)||i<1||i>total)||new Set(ids).size!==ids.length)
      return no('Choose different valid step numbers from 1 to '+total+'. The preview is unchanged.');
    if(total<2)return ok('This preview has one step. Omitting it leaves no controls to review.');
    const target=request.target;
    if(target===1)return ok('Step 1 has no earlier control in this preview.');
    const status=(p,n)=>p.stop===n?'blocked':p.stop&&n>p.stop?'skipped':'reachable';
    const effect=(p,n)=>p.lines[n]?.replace(/^\d+\. /,'')||'Skipped.';
    const lines=['Preview dependencies only. I checked one omission at a time. Nothing ran.'];
    const choices=target?order.slice(0,target-1).map((_,i)=>i+1):request.all?order.map((_,i)=>i+1):ids;
    const clear=[];
    for(const n of choices){
      const next=order.filter((_,i)=>i!==n-1);
      const p=projectPreview(env,scope,null,s,source,next,time);
      const changes=[];
      let lost=false;
      for(let j=n+1;j<=total;j++){
        if(target&&j!==target)continue;
        const was=status(base,j),now=status(p,j-1);
        if(was==='reachable'&&now!=='reachable')lost=true;
        const label='Step '+j+' — ';
        if(was!==now){
          changes.push(label+was+' → '+now+'. '+effect(p,j-1));
          continue;
        }
        if(now==='skipped')continue;
        const before=base.trace[j-1],after=p.trace[j-2];
        if(effect(base,j)!==effect(p,j-1))changes.push(label+effect(base,j)+' → '+effect(p,j-1));
        if(now!=='reachable')continue;
        if(before.panel!==after.panel&&['zoom','window','scroll','sw','scale','auto','type','date','range','span','edge','rp','rpstart','speed','watch'].includes(source[order[j-1]].a))
          changes.push(label+'target panel '+(before.panel??'unknown')+' → '+(after.panel??'unknown')+'.');
        if(source[order[j-1]].a==='rp'&&before.cursor!==after.cursor)
          changes.push(label+'replay position before this step '+(before.cursor??'unknown')+' → '+(after.cursor??'unknown')+'.');
      }
      if(!lost)clear.push(n);
      if(!target&&base.target!==p.target)changes.push('Destination — '+base.target+' → '+p.target);
      if(!target&&p.stop)changes.push('Stops at current step '+(order.indexOf(next[p.stop-1])+1)+'.');
      if(!target||changes.length)lines.push('Without step '+n+' ('+controlLabel(source[order[n-1]])+') — '+(changes.join(' ')||'No later projected step changes.'));
    }
    if(target&&lines.length===1)lines.push('No single earlier omission changed the projected result for step '+target+'.');
    if(request.all)lines.push('Omissions that keep every other reachable step reachable — '+(clear.join(', ')||'none')+'. The omitted action itself is lost.');
    if(request.pair)lines.push('Say “use the first omission option” or “use the second omission option” to revise only this preview.');
    previews.set(scope,{...previews.get(scope),report:{...report,omissionPair:request.pair}});
    return ok(lines.join('\n'));
  }
  function rescueRequest(q,active){
    if(active){
      const history=/^(?:(what if (?:i|we) |preview ))?(undo|redo|reset) (?:the |my )?(?:last |original )?rescue (?:change|choice|edit|search|selection)$/.exec(q);
      if(history)return {mode:history[2],trial:!!history[1]};
      if(/^(?:what changed (?:in|since) (?:the |my )?(?:last )?rescue (?:choice|search|edit)|compare (?:this |the )?rescue (?:choice|selection) (?:with|to) (?:the |my )?previous(?: one| choice)?)$/.test(q))
        return {mode:'delta'};
      const destination=/^(?:end|finish) (?:the |this )?rescue(?: preview| search)? on (?:panel (\w+)|(?:the )?(?:starting|original|current) panel)$/.exec(q);
      if(destination)return {mode:'destination',panel:destination[1]?num(destination[1]):'start'};
      const anchor=/^(?:keep|place|require) (?:preview )?step (\w+) on (?:panel (\w+)|(?:the )?(?:starting|original|current) panel) (?:in|for) (?:the )?rescue(?: search| preview)?$/.exec(q);
      if(anchor)return {mode:'anchor',ids:[num(anchor[1])],panel:anchor[2]?num(anchor[2]):'start'};
      if(/^(?:clear|release|remove) (?:the )?rescue destination$/.test(q))return {mode:'freeEnd'};
      if(/^(?:show|explain|list) (?:the |my )?rescue (?:constraints|requirements|restrictions)$/.test(q))return {mode:'rules'};
      const compare=/^(?:compare|show the difference between) (?:rescue )?options? (\w+) (?:and|with|to|vs|versus) (?:option )?(\w+)$/.exec(q);
      if(compare)return {mode:'compare',pair:compare.slice(1).map(num)};
      if(/^(?:compare (?:both |the |my |these )?(?:rescue )?(?:options|alternatives)|what(?:'s| is) the difference between (?:those|them|the two))$/.test(q))return {mode:'compare'};
      const choose=/^(?:show(?: me)?|pick|choose|select|switch to) (?:rescue )?option (?:number )?(\w+)$/.exec(q);
      if(choose)return {mode:'pick',number:num(choose[1])};
      const find=/^(which|pick|choose|select|show me) (?:the )?(?:rescue )?(?:options?|ones?) (?:that )?(keep|include|skip|omit|drop)s? (?:preview )?steps? (\w+)(?: and (?:step )?(\w+))?$/.exec(q);
      if(find)return {mode:'find',select:['pick','choose','select'].includes(find[1]),include:['keep','include'].includes(find[2]),ids:find.slice(3).filter(Boolean).map(num)};
    }
    const start=/^(?:find|show|suggest|preview) (?:the )?(?:longest|largest) (?:unblocked|workable|reachable) (?:control )?(?:preview|sequence)(?: (?:keeping|with) steps? (\w+)(?: and (?:step )?(\w+))?)?$/.exec(q);
    if(start)return {mode:'start',ids:start.slice(1).filter(Boolean).map(num)};
    const rule=/^(keep|require|exclude|release) (?:preview )?steps? (\w+)(?: and (?:step )?(\w+))? (?:in|from|for) (?:the )?rescue(?: search| preview)?$/.exec(q);
    if(rule)return {mode:rule[1],ids:rule.slice(2).filter(Boolean).map(num)};
    const move=/^(?:(?:show|explain) (?:the )?)?(first|previous|next|last|current) rescue (?:option|alternative)$/.exec(q);
    if(move)return {mode:move[1]};
    if(/^(?:apply|use|adopt) (?:the |this |that )?rescue (?:option|alternative)(?: in (?:the )?preview)?$/.test(q))return {mode:'apply'};
    if(/^(?:discard|cancel|clear) (?:the )?rescue (?:options|search|preview)$/.test(q))return {mode:'discard'};
    if(/^(?:why (?:was|is) (?:preview )?step \w+ omitted|why omit (?:preview )?step \w+)$/.test(q))
      return {mode:'explain',ids:[num(/step (\w+)/.exec(q)[1])]};
    return null;
  }
  // Six controls give at most 63 nonempty ordered subsets. Every option
  // starts with the same screen snapshot and remains a preview.
  function rescuePreview(req,report,env,scope,s,question){
    if(report.choice)return no('Finish or cancel the open correction first.');
    const {order,total,time,source,outcome:base,rescue}=report;
    const {mode,ids=[]}=req;
    if(!rescue&&mode!=='start')return no('Say “find the longest unblocked preview” first.');
    if(ids.some(n=>!Number.isInteger(n)||n<1||n>total)||new Set(ids).size!==ids.length)
      return no('Choose distinct steps from 1 to '+total+'. I kept the current preview.');
    const save=state=>previews.set(scope,{...previews.get(scope),report:{...report,rescue:state,omissionPair:undefined}});
    if(mode==='discard'){
      if(!question)save(undefined);
      return ok(question?'That would clear only the rescue options.':'Rescue options cleared. Your preview is unchanged.');
    }
    const past=rescue?.past||[],future=rescue?.future||[];
    const previous=rescue?.state,undo=mode==='undo',redo=mode==='redo';
    const revisit=undo||redo||mode==='reset';
    const selected=undo?past.at(-1):redo?future.at(-1):mode==='reset'?rescue.original:previous;
    if(revisit&&!selected)return no('No rescue change to '+mode+'. Your selection is unchanged.');
    const delta=(a,b)=>{
      const added=b.ns.filter(n=>!a.ns.includes(n)),lost=a.ns.filter(n=>!b.ns.includes(n));
      const lines=[];
      const describe=n=>n+' ('+controlLabel(source[order[n-1]])+')';
      if(added.length)lines.push('Restored steps — '+added.map(describe).join(', ')+'.');
      if(lost.length)lines.push('Newly omitted — '+lost.map(describe).join(', ')+'.');
      if(a.target!==b.target)lines.push('Earlier destination — '+a.target+' New destination — '+b.target);
      for(const n of b.ns){
        if(!a.ns.includes(n))continue;
        const from=a.panels[a.ns.indexOf(n)],to=b.panels[b.ns.indexOf(n)];
        if(from!==to)lines.push('Step '+n+' would start on panel '+from+' → '+to+'.');
      }
      for(const [key,label] of [['keep','Required'],['exclude','Excluded']]){
        if(a[key].join()!==b[key].join())lines.push(label+' steps — '+(a[key].join(', ')||'none')+' → '+(b[key].join(', ')||'none')+'.');
      }
      const before=new Map(a.anchors),after=new Map(b.anchors);
      for(const n of new Set([...before.keys(),...after.keys()])){
        if(before.get(n)!==after.get(n))lines.push('Step '+n+' panel restriction — '+(before.get(n)??'any')+' → '+(after.get(n)??'any')+'.');
      }
      if(a.destination!==b.destination)lines.push('Required finish — '+(a.destination??'any')+' → '+(b.destination??'any')+'.');
      return lines;
    };
    if(mode==='delta'){
      if(!past.length)return no('No earlier rescue choice to compare. Nothing ran.');
      return ok([...delta(past.at(-1),previous),'Only the rescue search changed. No controls ran.'].join('\n'));
    }
    const keep=new Set(mode==='start'?ids:selected.keep),exclude=new Set(mode==='start'?[]:selected.exclude);
    const anchors=new Map(mode==='start'?[]:selected.anchors);
    let destination=mode==='start'?null:selected.destination;
    if(mode==='anchor'||mode==='destination'){
      const panel=req.panel==='start'?s.act+1:req.panel;
      if(!Number.isInteger(panel)||panel<1||panel>4)return no('Choose a panel from 1 to 4. I kept the earlier search.');
      if(mode==='anchor'){
        if(exclude.has(ids[0]))return no('That step is excluded. Release it from the rescue search first.');
        anchors.set(ids[0],panel);
        keep.add(ids[0]);
      }else destination=panel;
    }
    if(mode==='freeEnd')destination=null;
    if(['require','keep','exclude','release'].includes(mode))for(const n of ids){
      keep.delete(n);exclude.delete(n);
      if(mode==='release'||mode==='exclude')anchors.delete(n);
      if(mode!=='release')(mode==='exclude'?exclude:keep).add(n);
    }
    const rules=['Required — '+([...keep].join(', ')||'none')+'. Excluded — '+([...exclude].join(', ')||'none')+'.'];
    if(destination)rules.push('Finish on panel '+destination+'.');
    for(const [step,panel] of anchors)rules.push('Step '+step+' must start on panel '+panel+'.');
    if(mode==='rules')return ok([...rules,'Current option '+(previous.index+1)+'. No controls ran.'].join('\n'));
    const mismatch=(ns,p)=>{
      if(destination&&p.finalPanel!==destination)return 'The sequence would not finish on panel '+destination+'.';
      for(const [step,panel] of anchors){
        if(p.trace[ns.indexOf(step)]?.panel!==panel)return 'Step '+step+' would not start on panel '+panel+'.';
      }
      return '';
    };
    const options=[];
    let length=0,unrestricted=0;
    for(let mask=1;mask<(1<<total);mask++){
      const ns=order.map((_,i)=>i+1).filter(n=>mask&(1<<(n-1)));
      if(ns.length<length||[...keep].some(n=>!ns.includes(n))||ns.some(n=>exclude.has(n)))continue;
      const next=ns.map(n=>order[n-1]),p=projectPreview(env,scope,null,s,source,next,time);
      if(p.stop)continue;
      unrestricted=Math.max(unrestricted,ns.length);
      if(mismatch(ns,p))continue;
      if(ns.length>length){options.length=0;length=ns.length;}
      options.push({ns,next,p});
    }
    if(!length)return no((unrestricted?'No reachable sequence meets those panel requirements. '+rules.join(' '):'No nonempty sequence clears the projected blockers under those constraints.')+' I kept the previous options. Nothing ran.');
    if(mode==='compare'||mode==='find'){
      const all=options.map((_,i)=>i+1);
      const numbers=mode==='compare'?req.pair||all:all.filter(n=>ids.every(id=>options[n-1].ns.includes(id)===req.include));
      if(!numbers.length)return no('No current rescue option matches those steps. I kept your selection.');
      if(numbers.some(n=>!Number.isInteger(n)||n<1||n>options.length)||new Set(numbers).size!==numbers.length)
        return no('Choose distinct rescue options from 1 to '+options.length+'. Your selection is unchanged.');
      if(mode==='find'&&req.select&&!question&&numbers.length===1){
        req.number=numbers[0];
      }else{
        const lines=['Preview only. Option '+(previous.index+1)+' stays selected. Nothing ran.'];
        const shared=options[numbers[0]-1].ns.filter(id=>numbers.every(n=>options[n-1].ns.includes(id)));
        const describe=id=>id+' ('+controlLabel(source[order[id-1]])+')';
        if(numbers.length>1){
          lines.push('Common steps — '+(shared.map(describe).join(', ')||'none')+'.');
          if(req.select)lines.push('More than one matches. Choose by option number.');
        }else if(mode==='compare')lines.push('Only one option fits the current constraints.');
        for(const n of numbers){
          const {ns,p}=options[n-1];
          const distinct=ns.filter(id=>numbers.length===1||!shared.includes(id));
          lines.push('Option '+n+' — '+(numbers.length===1?'keeps ':'also keeps ')+distinct.map(describe).join(', ')+'. '+p.target);
        }
        for(const id of shared){
          const contexts=numbers.map(n=>{
            const {ns,p}=options[n-1],before=p.trace[ns.indexOf(id)];
            return 'panel '+(before.panel??'unknown')+(before.cursor==null?'':', replay position '+before.cursor);
          });
          if(new Set(contexts).size>1)lines.push('Step '+id+' starts on a different view. '+contexts.map((context,i)=>'Option '+numbers[i]+': '+context).join('. ')+'.');
        }
        return ok(lines.join('\n'));
      }
    }
    const index=revisit?options.findIndex(o=>o.ns.join()===selected.ns.join()):mode==='pick'||mode==='find'?req.number-1:mode==='last'?options.length-1:mode==='next'?previous.index+1:mode==='previous'?previous.index-1:
      ['current','apply','explain'].includes(mode)?previous.index:0;
    const item=options[index];
    if(!item)return no('No rescue option there. I kept your current selection.');
    const {ns,next,p}=item;
    const omitted=order.map((_,i)=>i+1).filter(n=>!ns.includes(n));
    if(mode==='explain'){
      const n=ids[0];
      if(ns.includes(n))return ok('Step '+n+' is included at position '+(ns.indexOf(n)+1)+'.');
      if(exclude.has(n))return ok('You excluded step '+n+'. Say “release step '+n+' from the rescue search” to reconsider it.');
      const restored=order.filter((id,i)=>i+1===n||next.includes(id));
      const probe=projectPreview(env,scope,null,s,source,restored,time);
      if(!probe.stop){
        const why=mismatch(restored.map(id=>order.indexOf(id)+1),probe);
        if(why)return ok('Restoring step '+n+' would break a panel requirement. '+why+' Nothing ran.');
        return no('The projection changed. Please request a new preview.');
      }
      const alternate=options.findIndex(o=>o.ns.includes(n));
      return ok('Restoring step '+n+' alone would stop at current step '+(order.indexOf(restored[probe.stop-1])+1)+'. '+
        probe.lines[probe.stop].replace(/^\d+\. /,'')+' '+(alternate<0?'No equally long option keeps it.':'Rescue option '+(alternate+1)+' keeps it.')+' Nothing ran.');
    }
    if(mode==='apply'&&!question){
      if(!omitted.length)return ok('All steps are already reachable. No preview edit needed.');
      return updatePreview(report,env,scope,s,source,next,'Kept current steps '+ns.join(', ')+' in order. Nothing ran.');
    }
    const lines=['Rescue option '+(index+1)+' of '+options.length+' • '+length+' of '+total+' steps in the original order. Preview only. Nothing ran.',
      ...rules,
      'Kept — '+ns.join(', ')+'. Omitted — '+(omitted.map(n=>n+' ('+controlLabel(source[order[n-1]])+')').join(', ')||'none')+'.'];
    for(const [i,n] of ns.entries()){
      const before=base.trace[n-1],after=p.trace[i],changes=[];
      if(base.stop&&n>=base.stop)changes.push(n===base.stop?'previously blocked':'previously skipped');
      else if(before){
        if(before.panel!==after.panel)changes.push('starting panel '+(before.panel??'unknown')+' → '+(after.panel??'unknown'));
        if(before.cursor!==after.cursor)changes.push('replay position '+(before.cursor??'unknown')+' → '+(after.cursor??'unknown'));
      }
      lines.push('Step '+n+' → position '+(i+1)+(changes.length?' ('+changes.join(', ')+')':'')+'. '+p.lines[i+1].replace(/^\d+\. /,''));
    }
    lines.push(p.target+' This checks projected blockers only. Omitted controls can change the result.');
    if(unrestricted>length)lines.push('Without panel restrictions, up to '+unrestricted+' steps fit the same required and excluded list.');
    if(!anchors.size&&!destination)lines.push('To protect a chart target, say “finish the rescue on panel two” or “keep step one on panel two in the rescue”.');
    if(options.length>1)lines.push('Say “next rescue option” to inspect another order-preserving choice.');
    if(omitted.length)lines.push('Say “use this rescue option” to edit only the preview.');
    const state={keep:[...keep].sort((a,b)=>a-b),exclude:[...exclude].sort((a,b)=>a-b),index,anchors:[...anchors],destination,
      ns,target:p.target,panels:p.trace.map(row=>row.panel??'unknown')};
    const changes=previous?delta(previous,state):[];
    if(changes.length)lines.push(...changes);
    if(mode==='apply'||req.trial||question&&mode!=='start')lines.push('I kept your current selection.');
    else if(mode==='start')save({state,original:state,past:[],future:[]});
    else if(changes.length)save({state,original:rescue.original,
      past:undo?past.slice(0,-1):[...past,previous].slice(-10),
      future:undo?[...future,previous].slice(-10):redo?future.slice(0,-1):[]});
    return ok(lines.join('\n'));
  }
  // Bind every reference to the displayed numbering before changing anything.
  // This lets a layout and its dependent panel be repaired in a single edit.
  function linkedCorrections(core,report){
    let q=core.replace(/\s+/g,' ').replace(/^(?:(?:please|actually|sorry|no|wait|can you|could you)[, ]+)+/,'');
    const trial=/^what (?:would happen |happens )?if (?:i|we|you) /.test(q);
    if(trial)q=q.replace(/^what (?:would happen |happens )?if (?:i|we|you) /,'');
    const ord=['first','second','third','fourth','fifth','sixth'];
    q=q.replace(/\b(?:the )?(first|second|third|fourth|fifth|sixth|last|penultimate) (?:preview )?step\b/g,(_,w)=>
      'step '+(w==='last'?report.total:w==='penultimate'?report.total-1:ord.indexOf(w)+1));
    if(!/^(?:change|correct|make|replace|step|preview step|omit step|skip step|drop step) /.test(q))return null;
    if(/^(?:omit|skip|drop) step \w+ and step \w+$/.test(q))return null;
    const together=/^(?:change|correct|make|replace) (?:preview )?steps (\w+) and (?:step )?(\w+) (?:to|with) (.+)$/.exec(q);
    const pieces=together?[1,2].map(i=>'change step '+together[i]+' to '+together[3]):
      q.split(/(?:[,;] *(?:(?:and )?then |and )?| (?:and then|and|then) )(?=(?:also )?(?:change|correct|make|replace|step|preview step|skip|drop|omit) )/);
    if(pieces.length<2)return null;
    const fail=message=>({error:message+' I kept the previous preview. No chart steps ran.'});
    if(pieces.length>6)return fail('Give up to six corrections together.');
    const edits=new Map();
    for(let i=0;i<pieces.length;i++){
      const p=pieces[i].replace(/^also /,'');
      const omit=/^(?:omit|skip|drop) (?:preview )?step (\w+)$/.exec(p);
      const full=p.replace(/^((?:preview )?step \w+) (?:to|with) /,'change $1 to ');
      const edit=omit?{step:num(omit[1]),omit:true}:replaceControl(full,report)||spokenCorrection(full);
      if(!edit||edit.error||(!edit.step&&!edit.from))return fail('Give a step number and a complete replacement for correction '+(i+1)+'.');
      let n=edit.step;
      if(edit.from){
        const hits=report.order.flatMap((id,j)=>matchesControl(report.source[id],edit.from)?[j+1]:[]);
        if(hits.length!==1)return fail(hits.length?'That matches steps '+hits.join(' and ')+'. Name the step number.':'I could not find the original control for correction '+(i+1)+'.');
        n=hits[0];
      }
      if(!Number.isInteger(n)||n<1||n>report.total)return fail('Choose a step from 1 to '+report.total+'.');
      if(edits.has(n))return fail('Step '+n+' was named twice. Give one change per step.');
      const old=report.source[report.order[n-1]];
      if(!edit.omit&&((edit.a?old.a!==edit.a:!['rp','scroll'].includes(old.a))||
        old.a==='rp'&&!['fwd','back'].includes(old.k)))return fail('Correction '+(i+1)+' does not fit step '+n+'.');
      edits.set(n,edit);
    }
    return {edits,trial};
  }
  function applyLinkedCorrections(batch,report,env,scope,s,question){
    if(batch.error)return no(batch.error);
    const source=report.source.slice(),order=[],changed=[],skipped=[];
    report.order.forEach((id,i)=>{
      const n=i+1,edit=batch.edits.get(n);
      if(edit?.omit){skipped.push(n);return;}
      if(edit){
        const next=editedControl(source[id],edit);
        if(JSON.stringify(next)!==JSON.stringify(source[id]))changed.push(n);
        source[id]=next;
      }
      order.push(id);
    });
    if(!order.length)return no('Keep at least one control. I kept the previous preview.');
    if(!changed.length&&!skipped.length)return ok('Those settings already match. I kept the current preview and its history.');
    const note='One revision.'+(changed.length?' Updated steps '+changed.join(', ')+'.':'')+
      (skipped.length?' Omitted steps '+skipped.join(', ')+'. Remaining positions refer to the new list.':'');
    if(question||batch.trial){
      const outcome=projectPreview(env,scope,null,s,source,order,report.time,note);
      const trial={...report,...outcome,order,outcome};
      const detail=report.topics?.size?explainProjection(trial,report.topics,env,scope,s):'';
      return (outcome.stop?no:ok)([...outcome.lines,detail,'The previous preview is still selected.'].filter(Boolean).join('\n'));
    }
    const focus=changed.length?order.indexOf(report.order[changed.at(-1)-1])+1:undefined;
    return updatePreview(report,env,scope,s,source,order,note,focus);
  }
  // Splice typed controls into a simulation. Keep the original IDs for
  // comparison and restore, and recycle slots for discarded additions.
  function previewInsertion(core,report){
    const trial=/^what (?:would happen |happens )?if (?:i|we|you) /;
    const q=core.replace(/^(?:(?:please|actually|sorry|no|wait)[, ]+)+/,'');
    const body=q.replace(trial,'');
    const edge=/^(append|prepend|add) (.+?) (?:to|at) (?:the |my )?(?:(start|beginning|end) of (?:the |my )?)?(?:control )?preview$/.exec(body);
    const place=/^(?:insert|add|put) (.+?) (before|after) (?:(?:preview )?step (\w+)|(that|this|the first|the last) (?:preview )?step)$/.exec(body);
    const leading=/^(before|after) (?:preview )?step (\w+)[,:]? (?:insert|add|put) (.+)$/.exec(body);
    const replace=/^replace (?:preview )?steps (\w+) (?:through|to) (\w+) with (.+)$/.exec(body);
    const copy=/^(?:copy|duplicate) (?:preview )?steps? (\w+)(?: (?:through|to) (\w+))? (before|after) (?:preview )?step (\w+)$/.exec(body);
    if(!edge&&!place&&!leading&&!replace&&!copy)return null;
    const reject=error=>({error:error+' I kept the earlier preview. Nothing ran.'});
    const valid=n=>Number.isInteger(n)&&n>=1&&n<=report.total;
    let start,count=0,items;
    if(edge){
      const first=edge[3]&&edge[3]!=='end';
      if(edge[1]==='append'&&first||edge[1]==='prepend'&&edge[3]==='end')return reject('Choose either the beginning or the end.');
      start=first||edge[1]==='prepend'?0:report.total;
    }else if(replace){
      const a=num(replace[1]),b=num(replace[2]);
      if(!valid(a)||!valid(b)||a>b)return reject('Choose an existing forward range of preview steps.');
      start=a-1;count=b-a+1;
    }else{
      const focus=place?.[4];
      const anchor=focus==='the first'?1:focus==='the last'?report.total:focus?
        (!report.choice&&report.focus):num(place?.[3]||leading?.[2]||copy?.[4]);
      if(!valid(anchor))return reject('Name an anchor step from 1 to '+report.total+'.');
      start=anchor-Number((place?.[2]||leading?.[1]||copy?.[3])==='before');
    }
    if(copy){
      const a=num(copy[1]),b=num(copy[2]||copy[1]);
      if(!valid(a)||!valid(b)||a>b)return reject('Choose a forward range to copy.');
      items=report.order.slice(a-1,b).map(id=>report.source[id]);
    }else{
      const input=edge?.[2]||place?.[1]||leading?.[3]||replace?.[3];
      const parsed=readRequest(input,report.time);
      if(!parsed?.actions?.length)return reject(parsed?.error||'Name complete controls for this edit.');
      items=parsed.actions.map(sketch);
    }
    if(items.some(x=>['refuse','wlm','tz'].includes(x.a)))return reject('Use chart controls without broker actions, named watchlist entries or free-form time zones.');
    if(report.total-count+items.length>6)return reject('The revised preview would exceed six controls. Shorten the insertion or replace a range.');
    return {start,count,items,trial:trial.test(q),copy:!!copy};
  }
  function insertPreview(edit,report,env,scope,s,question){
    if(edit.error)return no(edit.error);
    const {start,count,items}=edit,base=report.baseline.total;
    const source=report.source.slice(0,base),order=report.order.slice();
    order.splice(start,count,...items);
    for(let i=0;i<order.length;i++){
      const id=order[i];
      if(typeof id==='number'&&id<base)continue;
      order[i]=source.push(typeof id==='number'?report.source[id]:id)-1;
    }
    if(order.slice(0,-1).some(id=>source[id].a==='page'))return no('Keep the page change last. I kept the previous preview.');
    const note=(count?'Replaced '+count+' step(s). ':edit.copy?'Copied controls. ':'Inserted controls. ')+
      (items.length===1?'New step '+(start+1):'New steps '+(start+1)+' through '+(start+items.length))+'.';
    if(question||edit.trial){
      const outcome=projectPreview(env,scope,null,s,source,order,report.time,note);
      const trial={...report,...outcome,order,outcome};
      const extra=report.topics?.size?explainProjection(trial,report.topics,env,scope,s):'';
      return (outcome.stop?no:ok)([...outcome.lines,extra,'The previous preview is still selected.'].filter(Boolean).join('\n'));
    }
    return updatePreview(report,env,scope,s,source,order,note,start+items.length);
  }
  // The chart's type-menu switches are shared across cells. Changing
  // selected panels does not reset a previous switch in the same preview.
  function visibilityRequest(q){
    const ask=q.replace(/^please /,'');
    if(/^(?:which (?:display |visibility )?(?:switches|settings) (?:are shared|affect all panels|would change)|show (?:the )?(?:shared switches|visibility changes)|what would be (?:shown|hidden) across panels)$/.test(ask))return {mode:'review'};
    if(/^(?:which (?:preview )?(?:steps|switches) (?:conflict|cancel each other out)|show (?:the )?visibility conflicts)$/.test(ask))return {mode:'conflicts'};
    const fix=/^(?:(what if (?:i|we) |preview ))?(?:keep|use) (?:only )?(?:the )?(first|last|original) (?:setting|choice|value) for (?:the )?(.+?)(?: in (?:the )?preview)?$/.exec(ask);
    const trace=/^(?:what happens to|trace|explain|which panels would show) (?:the )?(.+?) (?:in|across) (?:the |my )?(?:preview|panels)$/.exec(ask);
    if(!fix&&!trace)return null;
    const key=fix?.[3]||trace[1];
    const item=SW.find(([,words])=>rx(words).test(key));
    if(!item&&key!=='all shared switches')return null;
    return {mode:fix?.[2]||'review',key:item?.[0],trial:!!fix?.[1]};
  }
  function visibilityReview(request,report,env,scope,s,question){
    const groups=new Map(),edits=new Map(),lines=[];
    report.order.forEach((id,i)=>{
      const x=report.source[id];
      if(x.a!=='sw'||request.key&&request.key!==x.k||report.stop&&i+1>=report.stop)return;
      if(!groups.has(x.k))groups.set(x.k,[]);
      groups.get(x.k).push({n:i+1,on:x.on,panel:report.outcome.trace[i].panel});
    });
    const correcting=['first','last','original'].includes(request.mode);
    if(correcting&&report.stop)return no('Resolve the blocked step before consolidating switches. I kept the preview.');
    const state=v=>typeof v!=='boolean'?'unknown':v?'visible':'hidden';
    for(const [key,events] of groups){
      const label=SW.find(([k])=>k===key)[2],last=events.at(-1),start=s[key];
      const conflict=events.some(e=>e.on!==last.on);
      if(request.mode==='conflicts'&&!conflict)continue;
      const path=events.map(e=>'step '+e.n+' '+state(e.on)+(e.panel?' on panel '+e.panel:'')).join(', ');
      lines.push(label+' • starts '+state(start)+' • '+path+'. Final across panels — '+state(last.on)+
        (last.on===start?' (back at the starting value)':'')+'.'+(conflict?' Later steps override earlier choices.':''));
      if(!correcting)continue;
      if(request.mode==='original'&&typeof start!=='boolean')return no('I cannot verify the starting value for '+label+'. I kept the preview.');
      const keep=request.mode==='first'?events[0]:last;
      for(const e of events){
        if(e!==keep)edits.set(e.n,{omit:true});
        else if(request.mode==='original'&&e.on!==start)edits.set(e.n,{a:'sw',k:key,on:start});
      }
    }
    if(!lines.length)return request.mode==='conflicts'?ok('No opposing display switches before the preview ends or stops.'):
      no('No matching display switch in the reached steps. Nothing changed.');
    const intro='These settings are shared. A panel number identifies the selection at that step, not a separate setting.';
    if(!correcting)return ok([intro,...lines,report.stop?'Stopped before step '+report.stop+'.':'No screen changes.'].join('\n'));
    if(!edits.size)return ok('Those switch choices already match. The preview is unchanged.');
    const result=applyLinkedCorrections({edits,trial:request.trial},report,env,scope,s,question);
    return {...result,text:intro+'\n'+result.text};
  }
  // Compare checkpoints within the selected revision. Never replay a control
  // or infer a second panel's settings from those of the active panel.
  function checkpointQuestion(q){
    const ask=q.replace(/\s+/g,' ').replace(/^(?:please |can you |could you )/,'');
    const pair=rx('(?:compare (?:the )?(?:screen )?(?:after )?steps? # (?:and|to|with|vs) (?:after )?(?:step )?#|what (?:changes|would change) between steps? # and (?:step )?#)').exec(ask);
    if(pair)return {from:num(pair[1]||pair[3]),to:num(pair[2]||pair[4])};
    const single=rx('(?:show (?:me )?(?:the )?screen (before|after)|what would (?:i see|the screen look like) (before|after)|what (?:changes|would change) (at|after|in)) (?:preview )?step #').exec(ask);
    if(single){
      const n=num(single[4]),when=single[1]||single[2]||single[3];
      return {from:when==='at'||when==='in'?n-1:0,to:when==='before'?n-1:n,n};
    }
    if(/^(?:show (?:me )?(?:the )?(?:net screen changes|final screen|screen before and after)|what (?:would change|changes|will change) on (?:my |the )?screen(?: if i approve(?: this| it)?)?|what (?:would|will) i see (?:at the end|if i approve(?: this| it)?))$/.test(ask))return {from:0};
    return null;
  }
  function checkpointReview(req,report,s){
    const {order,source,stop,lines,total,outcome}=report;
    const reached=stop?stop-1:total,from=req.from,to=req.to??reached;
    const first=req.n??(req.to==null?1:from);
    if(first<1||first>total||to>total||from>to)
      return no('Choose steps in order from 1 to '+total+'. I kept the preview.');
    const block=stop?'Blocked at step '+stop+'. '+lines[stop].replace(/^\d+\. Blocked\. /,''):'';
    if(to>reached)return no(block+' There is no projected screen after that step.');
    const title=n=>n?'after step '+n:'current screen';
    const summary=['Preview only. Nothing changed on screen. '+title(from)+' → '+title(to)+'.'];
    const panelAt=n=>n<outcome.trace.length?outcome.trace[n].panel:outcome.finalPanel;
    if(to===total&&source[order[to-1]]?.a==='page')summary.push(outcome.target);
    else summary.push(panelAt(to)?'Selected panel '+panelAt(to)+'.':'The selected panel is uncertain.');
    const fields=new Map(),other=[];
    const flag=x=>x===true?'on':x===false?'off':'unknown';
    let log=s.log,pct=s.pct;
    const scale=()=>log===true&&pct===false?'logarithmic':pct===true&&log===false?'percentage':log===false&&pct===false?'linear':'unknown';
    const startScale=scale();
    const add=(name,start,value,i)=>{
      if(!fields.has(name))fields.set(name,{start,steps:[]});
      const f=fields.get(name);
      if(i<=from)f.start=value;
      else f.steps.push({value,i});
    };
    for(let i=1;i<=to;i++){
      const x=source[order[i-1]];
      if(x.a==='sw')add('Display '+SW.find(y=>y[0]===x.k)[2],flag(s[x.k]),flag(x.on),i);
      else if(x.a==='sync')add('Sync '+SYNC.find(y=>y[0]===x.k)[2],flag(s.syn?.[x.k]),flag(x.on),i);
      else if(x.a==='scale'){
        if(x.k==='normal')log=pct=false;
        else if(x.k==='log'){log=x.on;if(log)pct=false;}
        else{pct=x.on;if(pct)log=false;}
        add('Price scale',startScale,scale(),i);
      }else if(x.a==='layout'||x.a==='panel'){
        if(x.a==='layout'){
          add('Panel count',s.n,x.n,i);
          if(x.id&&i>from)other.push(lines[i]);
        }
        add('Active panel',s.act+1,panelAt(i)??'uncertain',i);
      }else if(i>from)other.push(lines[i]);
    }
    for(const [name,{start,steps}] of fields){
      if(!steps.length)continue;
      const end=steps.at(-1).value;
      const note=end!==start?'':steps.some(x=>x.value!==start)?' (restored)':' (unchanged)';
      summary.push(name+' — '+start+steps.map(x=>' → '+x.value+' at step '+x.i).join('')+note+'.');
    }
    if(other.length)summary.push('Other requested effects in this interval',...other);
    if(from===to)summary.push('This is the same checkpoint.');
    if(block&&req.to==null)summary.push(block);
    return ok(summary.join('\n'));
  }
  // Return selected settings at the end of a preview. Keep intervening
  // actions intact, including any effects they had while sync was enabled.
  function checkpointReturnRequest(q){
    const m=/^(?:(what if (?:we|i) |preview |can you |could you )|please )?(?:restore|return|reset) (.+?) (?:to |as )(?:(?:the|its|their) )?(?:(original|initial|starting)(?: settings?| values?| state)?|(?:it was |they were )?(before|after) (?:preview )?step (\w+))(?: at (?:the )?end)?$/.exec(q);
    if(!m)return null;
    const fields=new Set();
    const find=word=>{
      const name=word.replace(/^the /,'');
      if(/^(?:selected|active) panel$/.test(name))return ['panel'];
      if(/^(?:price )?scale$/.test(name))return ['scale'];
      if(/^(?:all )?(?:shared |display |visibility )(?:switches|settings)$/.test(name))return SW.map(([k])=>'sw:'+k);
      if(/^(?:all )?sync (?:switches|settings)$/.test(name))return SYNC.map(([k])=>'sync:'+k);
      const sw=SW.find(([,words])=>rx(words).test(name));
      if(sw)return ['sw:'+sw[0]];
      const sync=SYNC.find(([,words])=>rx('(?:sync (?:of )?(?:the )?(?:'+words+')|(?:'+words+') sync)').test(name));
      return sync?['sync:'+sync[0]]:null;
    };
    for(const word of m[2].replace(/\bbid and ask\b/g,'bid ask').split(/, (?:and )?| and /)){
      const keys=find(word);
      if(!keys)return null;
      keys.forEach(key=>fields.add(key));
    }
    return {fields,trial:!!m[1],when:m[4],step:m[3]?0:num(m[5])};
  }
  function checkpointSnapshot({order,source},s,n){
      const state=new Map([['panel',s.act+1]]);
      for(const [k] of SW)state.set('sw:'+k,s[k]);
      for(const [k] of SYNC)state.set('sync:'+k,s.syn?.[k]);
      let log=s.log,pct=s.pct,count=s.n;
      for(const id of order.slice(0,n)){
        const x=source[id];
        if(x.a==='sw'||x.a==='sync')state.set(x.a+':'+x.k,x.on);
        if(x.a==='layout'){
          count=x.n;
          if(state.get('panel')>count)state.set('panel',null);
        }
        if(x.a==='panel')state.set('panel',x.n);
        if(x.a==='scale'){
          if(x.k==='normal')log=pct=false;
          else if(x.k==='log'){log=x.on;if(log)pct=false;}
          else{pct=x.on;if(pct)log=false;}
        }
      }
      state.set('scale',log===true&&pct===false?'log':pct===true&&log===false?'pct':log===false&&pct===false?'normal':null);
      return {state,count};
  }
  function checkpointReturn(req,report,env,scope,s,question){
    const {order,source,total,stop}=report;
    if(stop)return no('Resolve blocked step '+stop+' first. I kept the current preview.');
    if(req.when&&!(req.step>=1&&req.step<=total))return no('Choose a checkpoint from step 1 to '+total+'.');
    const at=req.step-Number(req.when==='before'),end=total-Number(source[order.at(-1)].a==='page');
    if(at>end)return no('The last step leaves the chart. Choose an earlier checkpoint.');
    const target=checkpointSnapshot(report,s,at).state,final=checkpointSnapshot(report,s,end),items=[],changes=[];
    const value=x=>typeof x==='boolean'?(x?'on':'off'):x==='normal'?'linear':x==='pct'?'percentage':x??'unknown';
    for(const field of req.fields){
      const before=final.state.get(field),after=target.get(field),[a,k]=field.split(':');
      const label=a==='scale'?'Price scale':a==='panel'?'Selected panel':a==='sw'?SW.find(y=>y[0]===k)[2]:'Sync '+SYNC.find(y=>y[0]===k)[2];
      if(before===after&&after!=null&&(!k||typeof after==='boolean'))continue;
      if(k&&typeof after!=='boolean'){
        // Untouched unknown switches do not need a restore action in a group.
        if(before===after&&req.fields.size>1)continue;
        return no('Cannot verify '+label+' at that checkpoint. The entire preview is unchanged.');
      }
      if(after==null)return no('Cannot verify '+label+' at that checkpoint. The entire preview is unchanged.');
      if(a==='panel'&&after>final.count)return no('Panel '+after+' would be unavailable in the final layout. Keep at least '+after+' panels first.');
      changes.push(label+' — '+value(before)+' → '+value(after)+'.');
      items.push(a==='panel'?{a,n:after}:a==='scale'?(after==='normal'?{a,k:after}:{a,k:after,on:true}):{a,k,on:after});
    }
    if(!items.length)return ok('The selected settings already end at those values. I kept the preview and its history.');
    if(total+items.length>6)return no('This needs '+items.length+' extra steps and only '+(6-total)+' fit. Choose fewer settings or shorten the preview. Nothing changed.');
    const result=insertPreview({start:end,count:0,items,trial:req.trial},report,env,scope,s,question);
    const lines=['Final settings from '+(at?'after step '+at:'the original screen')+'. Earlier actions stay in place.',...changes];
    if(items.some(x=>x.a==='sync'))lines.push('Restoring sync does not reverse changes already shared across charts.');
    if(end<total)lines.push('The return steps come before leaving the chart.');
    return {...result,text:lines.join('\n')+'\n'+result.text};
  }
  // Add paired controls around a range, preserving the identity of each
  // existing step so original-step comparisons and undo still work.
  function temporaryRequest(q){
    const m=/^(?:(what if (?:we|i) |preview |can you |could you )|please )?(?:temporarily )?(.+?) (?:only )?(?:during|for) (?:preview )?steps? (\w+)(?: (?:through|to) (?:step )?(\w+))?(?: then restore(?: it| them)?)?$/.exec(q);
    if(!m||!/^(?:hide|show|select|switch|enable|disable|sync|unsync|turn|use|stop syncing|focus on|restore) /.test(m[2]))return null;
    return {body:m[2],trial:!!m[1],first:num(m[3]),last:num(m[4]??m[3])};
  }
  function temporaryPreview(req,report,env,scope,s,question){
    const {first,last}=req,{source,order,total}=report;
    const reject=why=>no(why+' I kept the previous preview. Nothing ran.');
    if(report.stop)return reject('Resolve blocked step '+report.stop+' first.');
    if(!(first>=1&&last>=first&&last<=total))return reject('Choose a forward range from step 1 to '+total+'.');
    const interval=order.slice(first-1,last).map(id=>source[id]);
    if(interval.some(x=>x.a==='page'))return reject('End the temporary change before leaving the chart.');
    const actions=readRequest(req.body,report.time)?.actions;
    const field=x=>x.a==='scale'||x.a==='panel'?x.a:x.a+':'+x.k;
    if(!actions?.length||actions.some(x=>!['sw','sync','panel','scale'].includes(x.a)))
      return reject('Use display switches, sync, price scale or panel selection for a temporary change.');
    const prior=checkpointSnapshot(report,s,first-1),enter=[],exit=[],seen=new Map();
    for(const x of actions){
      const key=field(x),before=prior.state.get(key);
      if(seen.has(key)){
        if(JSON.stringify(sketch(x))!==seen.get(key))return reject('Two temporary instructions disagree on the same setting.');
        continue;
      }
      seen.set(key,JSON.stringify(sketch(x)));
      const collision=interval.findIndex(y=>field(y)===key||key==='panel'&&y.a==='layout');
      if(collision>=0)return reject('Step '+(first+collision)+' changes the temporary setting or its layout. Choose a shorter range.');
      if(before==null||x.a==='panel'&&!(before>=1&&before<=prior.count)||['sw','sync'].includes(x.a)&&typeof before!=='boolean')
        return reject('I cannot verify the setting to restore before step '+first+'.');
      if(x.a==='panel'&&!(x.n>=1&&x.n<=prior.count))return reject('Only '+prior.count+' panels are available before step '+first+'.');
      const changed=x.a==='panel'?before!==x.n:x.a==='scale'?
        (x.k==='normal'?before!=='normal':(before===x.k)!==x.on):before!==x.on;
      if(!changed)continue;
      enter.push(sketch(x));
      exit.unshift(sketch(x.a==='panel'?{a:'panel',n:before}:x.a==='scale'?
        {a:'scale',k:before,on:before==='normal'?undefined:true}:{a:x.a,k:x.k,on:before}));
    }
    if(!enter.length)return ok('Those settings already hold throughout the selected steps. No revision needed.');
    if(total+2*enter.length>6)return reject('This needs '+(2*enter.length)+' extra steps including restoration. Only '+(6-total)+' fit.');
    const base=report.baseline.total,next=source.slice(0,base);
    const sequence=[...order.slice(0,first-1),...enter,...order.slice(first-1,last),...exit,...order.slice(last)]
      .map(x=>typeof x==='number'?(x<base?x:next.push(source[x])-1):next.push(x)-1);
    const note='Temporary change around '+(first===last?'step '+first:'steps '+first+' through '+last)+
      ' of the prior preview. Restore the earlier settings at '+(exit.length===1?'step '+(last+2):'steps '+(last+enter.length+1)+' through '+(last+enter.length+exit.length))+'.'+
      (enter.some(x=>x.a==='sync')?' Restoring sync leaves any changes already shared in place.':'');
    const outcome=projectPreview(env,scope,null,s,next,sequence,report.time,note);
    if(outcome.stop)return reject(outcome.lines[outcome.stop]);
    if(question||req.trial)return ok([...outcome.lines,'The previous preview is still selected.'].join('\n'));
    return updatePreview(report,env,scope,s,next,sequence,note,first+enter.length);
  }
  function previewFollowup(text,env,scope){
    const ticket=previews.get(scope),report=ticket?.report;
    if(!report||ticket.paused||ticket.rebuild||typeof text!=='string'||text.length>160)return null;
    const q=text.toLowerCase().trim().replace(/[?？.!]+$/,'');
    const temporary=temporaryRequest(q);
    if(temporary)return {actions:[],run:async()=>{
      const issue={},snapshot=readPreview(env,scope,ticket,issue)?.snapshot;
      if(!snapshot)return retirePreview(scope,ticket,issue);
      return temporaryPreview(temporary,report,env,scope,snapshot,/[?？]/.test(text));
    }};
    const restore=checkpointReturnRequest(q);
    if(restore)return {actions:[],run:async()=>{
      const issue={},snapshot=readPreview(env,scope,ticket,issue)?.snapshot;
      if(!snapshot)return retirePreview(scope,ticket,issue);
      return checkpointReturn(restore,report,env,scope,snapshot,/[?？]/.test(text));
    }};
    const checkpoint=checkpointQuestion(q);
    if(checkpoint)return {actions:[],run:async()=>{
      const issue={},snapshot=readPreview(env,scope,ticket,issue)?.snapshot;
      if(!snapshot)return retirePreview(scope,ticket,issue);
      return checkpointReview(checkpoint,report,snapshot);
    }};
    const visibility=visibilityRequest(q);
    if(visibility)return {actions:[],run:async()=>{
      const issue={},snapshot=readPreview(env,scope,ticket,issue)?.snapshot;
      if(!snapshot)return retirePreview(scope,ticket,issue);
      return visibilityReview(visibility,report,env,scope,snapshot,/[?？]/.test(text));
    }};
    const contextual=contextualChoice(q,report);
    if(contextual)return {actions:[],run:async()=>{
      const issue={},snapshot=readPreview(env,scope,ticket,issue)?.snapshot;
      if(!snapshot)return retirePreview(scope,ticket,issue);
      return resolveControlChoice(contextual,report,env,scope,snapshot,/[?？]/.test(text));
    }};
    const dependency=dependencyRequest(q),rescue=rescueRequest(q,report.rescue);
    const step=/^(?:explain|show me|what happens (?:at|in)|what would happen (?:at|in)) (?:preview )?step (one|two|three|four|five|six|seven|eight|nine|ten|\d{1,2})$/.exec(q);
    const recap=/^(?:repeat|recap|show me) (?:that|the|my) (?:last )?(?:chart |control )?preview(?: again)?$/.test(q);
    const panel=/^(?:which|what) panel would (?:i|we|you) (?:end up|finish|be) on$/.test(q);
    const blocked=/^(?:why (?:is|was) (?:it|that|that step|the preview) blocked|which steps? (?:would be skipped|would fail|was blocked|would be blocked))$/.test(q);
    const redundant=/^(?:which|what) steps? (?:would do nothing|are unnecessary|can i skip|would make no difference)$/.test(q);
    const diff=/^(?:compare (?:the |my )?(?:(?:revised|current) )?(?:control )?previews?(?: (?:with|to) (?:the )?original)?|compare (?:it|this|that) (?:with|to) (?:the )?original(?: preview)?|what changed (?:from|since|in) (?:the |my )?(?:(?:original|revised) )?(?:control )?preview|what changed (?:from|since) the original)$/.test(q);
    const originalStep=/^(?:what happened to|where is|compare|explain) (?:the )?original step (one|two|three|four|five|six|\d{1,2})$/.exec(q);
    const {core,topics}=previewQuestions(q);
    const insertion=previewInsertion(core,report);
    if(insertion)return {actions:[],run:async()=>{
      const issue={},snapshot=readPreview(env,scope,ticket,issue)?.snapshot;
      if(!snapshot)return retirePreview(scope,ticket,issue);
      return insertPreview(insertion,{...report,topics},env,scope,snapshot,/[?？]/.test(text));
    }};
    const batch=linkedCorrections(core,report);
    if(batch)return {actions:[],run:async()=>{
      const issue={},snapshot=readPreview(env,scope,ticket,issue)?.snapshot;
      if(!snapshot)return retirePreview(scope,ticket,issue);
      return applyLinkedCorrections(batch,{...report,topics},env,scope,snapshot,/[?？]/.test(text));
    }};
    const edit=revision(core,report),correction=replaceControl(core,report)||spokenCorrection(core);
    const {relative,pick,cancelChoice,options}=choiceReply(q,report);
    const suggest=/^(?:how (?:can|do|could|would) (?:i|we|you) (?:fix|repair|unblock) (?:it|this|that|the preview|the blocked step)|suggest (?:a |the )?(?:fix|repair|correction)|what would fix (?:it|that|the preview))$/.test(q);
    const fix=/^(?:preview|show me|show) (?:that|the|your) (?:suggested )?(?:fix|correction|repair|corrected preview|fixed preview)$/.test(core);
    if(!rescue&&!dependency&&!step&&!recap&&!panel&&!blocked&&!redundant&&!edit&&!diff&&!originalStep&&!suggest&&!fix&&!correction&&!pick&&!relative&&!cancelChoice&&!options)return null;
    return {actions:[],run:async()=>{
      const issue={},snapshot=readPreview(env,scope,ticket,issue)?.snapshot;
      if(!snapshot)return retirePreview(scope,ticket,issue);
      if(rescue)return rescuePreview(rescue,report,env,scope,snapshot,/[?？]/.test(text));
      if(dependency)return dependencies(dependency,report,env,scope,snapshot,/[?？]/.test(text));
      if(cancelChoice){
        if(/[?？]/.test(text))return ok('That would cancel the correction. The preview and question are unchanged.');
        previews.set(scope,{report:{...report,choice:null}});
        return ok('Correction cancelled. I kept the control preview. Nothing changed on screen.');
      }
      if(pick||relative||options){
        const {edit:setting,candidates,positions,prompt}=report.choice;
        const pos=relative&&relative[1];
        const index=pos==='last'?candidates.length-1:
          candidates.length===2&&pos==='earlier'?0:candidates.length===2&&pos==='later'?1:
          ['first','second','third','fourth','fifth','sixth'].indexOf(pos);
        const n=relative?candidates[index]:pick&&num(pick[1]);
        if(options||!candidates.includes(n)||/[?？]/.test(text)){
          const choices=candidates.map(i=>{
            const original=report.lines[i]||i+'. Skipped after step '+report.stop+'.';
            if(!options||positions)return original;
            const before=report.source[report.order[i-1]];
            const replacement=editedControl(before,setting);
            const count=replacement.a==='rp'?' by '+replacement.n+' candles':'';
            return original+' Proposed edit: '+controlLabel(replacement)+count+'.';
          });
          return (options?ok:no)([(prompt||'Choose one preview step.')+' Nothing changed.',...choices].join('\n'));
        }
        if(positions){
          const ns=positions.ns.slice();
          ns[positions.missing]=n;
          return revisePreview({...positions,ns},{...report,topics:report.choice.topics},env,scope,snapshot);
        }
        return correctPreview({...setting,step:n},{...report,topics:report.choice.topics},env,scope,snapshot);
      }
      const request={...report,topics};
      if(suggest||fix)return repairPreview(request,env,scope,snapshot,fix);
      if(correction)return correctPreview(correction,request,env,scope,snapshot);
      if(edit)return revisePreview(edit,request,env,scope,snapshot);
      if(diff||originalStep)return comparePreview(report,originalStep);
      const {lines,stop,total,target}=report;
      if(recap)return ok(lines.join('\n'));
      const reply=t=>ok('Preview only. Nothing changed. '+t);
      if(step){
        const n=num(step[1]);
        if(n<1||n>total)return no('That preview has '+total+' step(s). Nothing changed.');
        previews.set(scope,{report:{...report,focus:n,choice:report.choice?.positions?null:report.choice}});
        return reply(lines[n]||('Step '+n+' would be skipped because of step '+stop+'. '+lines[stop]));
      }
      if(blocked)return reply(stop?lines[stop]+(total>stop?' Skipped steps: '+Array.from({length:total-stop},(_,i)=>i+stop+1).join(', ')+'.':'')+' Try “show preview dependencies” or “find the longest unblocked preview”.':'No blocker was identified in this preview.');
      if(panel)return reply(target+(stop?' The sequence would stop at step '+stop+'.':''));
      const skips=lines.filter(x=>/^\d+\. (?:No change needed|Replay is already off)/.test(x));
      return reply((skips.join('\n')||'No redundant switches identified.')+(stop?' I checked only up to step '+stop+'.':''));
    }};
  }
  // Peel off only complete, read-only questions. Keep the original control
  // list intact, including grouped switches and names containing "and".
  function previewQuestions(body){
    const topics=new Set();
    let core=body.trim().replace(/[?!.]+$/,'');
    const separators=[...core.matchAll(/(?:\s*[,;?.]\s*(?:and then |and |then )?|\s+(?:and then|and|then)\s+)/gi)];
    for(const sep of separators.reverse()){
      const q=core.slice(sep.index+sep[0].length).toLowerCase().trim()
        .replace(/^(?:please )?(?:also )?(?:(?:explain|describe|summarize|summarise|tell me|show(?: me)?|flag|list) )?(?:the |any )?/,'');
      if(/^(?:impact|effects?|changes|what (?:would |will )?change[s]?|what would happen|how (?:this|that|it) would affect (?:my|the) chart)$/.test(q))topics.add('impact');
      else if(/^(?:blockers?|blocked steps?|skipped steps?|risks of failure|what (?:could|would|might) (?:fail|be blocked|go wrong)|(?:which|what) steps? (?:would|could|might) (?:fail|be skipped|be blocked)|(?:whether|if) anything (?:would|could) (?:fail|be blocked))$/.test(q))topics.add('blocked');
      else if(/^(?:final panel|where (?:would i|i would|i'd|i’ll|i will) end up|(?:which|what) panel (?:would i|i would|i'd) (?:end up|finish|be) on)$/.test(q))topics.add('panel');
      else if(/^(?:redundant steps|unnecessary steps|which steps? (?:can i skip|i can skip|are unnecessary|would do nothing))$/.test(q))topics.add('redundant');
      else if(/^(?:suggest a (?:fix|repair)|how (?:to|can i|i can) (?:fix|unblock) (?:it|that|this|the blocked step))$/.test(q))topics.add('fix');
      else break;
      core=core.slice(0,sep.index).trimEnd();
    }
    return {core:topics.size?core:body,topics};
  }
  function explainProjection(report,topics,env,scope,s){
    const {stop,total,target}=report,answers=[];
    const {idle}=report.outcome;
    if(topics.has('impact')){
      const reached=stop?stop-1:total;
      answers.push(reached+' of '+total+' steps would run'+(stop?' before the blocker':'')+'. '+target);
      const applied=report.order.slice(0,reached).map(id=>report.source[id]);
      SW.forEach(([key,,name],i)=>{
        if(!applied.some(x=>x.a==='sw'&&x.k===key))return;
        const final=report.outcome.switches[i];
        if(!report.outcome.original){answers.push('Across panels, '+name+' would be '+(final?'visible.':'hidden.'));return;}
        answers.push('You would finish with '+name+(final?' visible':' hidden')+(s[key]===final?', as it is now.':'.'));
      });
    }else if(topics.has('panel'))answers.push(target);
    if(topics.has('blocked')){
      const skipped=Array.from({length:stop?total-stop:0},(_,i)=>stop+i+1);
      answers.push(stop?'Step '+stop+' would block the sequence.'+(skipped.length?' Saturn would skip '+(skipped.length===1?'step ':'steps ')+skipped.join(', ')+'.':''):'No blocker was identified in this preview.');
    }
    if(topics.has('redundant')||topics.has('impact')&&idle.length){
      answers.push(idle.length?'Already in effect at '+(idle.length===1?'step ':'steps ')+idle.join(', ')+'.':'No redundant switches identified in the steps reached.');
    }
    if(topics.has('fix'))answers.push(repairPreview(report,env,scope,s,false).text);
    return answers.join('\n');
  }
  // Route hypothetical controls before the executable parser.
  // Only explicitly requested previews accept gaps. Keep action sketches, not
  // the user's words. A completed answer can only create another preview.
  function previewGap(p){
    const k=/^(?:select|activate|switch to|focus on) (?:the )?panel(?: number)?$/.test(p)?'panel':
      /^(?:split (?:the )?(?:screen|chart) into|switch to layout)$/.test(p)?'layout':
      /^(?:zoom|sync|unsync)$/.test(p)?p:null;
    return k?{a:'gap',k}:null;
  }
  function draftPrompt(draft){
    const index=draft.source.findIndex(x=>x.a==='gap'),kind=draft.source[index].k;
    const remaining=draft.source.filter(x=>x.a==='gap').length;
    const prompt={panel:'Which panel? Say “panel two”, for example.',layout:'How many panels? Choose one to four.',
      zoom:'Zoom in or out?',sync:'What should sync?',unsync:'What should stop syncing?'}[kind];
    const options=/sync/.test(kind)?' Choose crosshair, market, timeframe, time, date range or chart type.':'';
    return {...draft,index,kind,prompt:'Preview step '+(index+1)+' of '+draft.source.length+'. '+prompt+options+
      (remaining>1?' I’ll ask about '+(remaining-1)+' more after this.':'')+' Nothing ran.'};
  }
  function gapReply(text,draft){
    if(typeof text!=='string'||text.length>100)return null;
    const q=text.toLowerCase().trim().replace(/[?？.!]+$/,'').replace(/^(?:please |actually,? )/,'').replace(/ please$/,'');
    if(/^(?:cancel|discard|forget)(?: (?:this |the )?(?:control )?(?:draft|preview))?$/.test(q))return {cancel:true};
    if(/^(?:show|read|review|list) (?:me )?(?:the |my |this )?(?:control )?draft(?: answers| steps)?$/.test(q))return {list:true};
    const undo=/^(undo|redo) (?:the |my )?(?:last )?draft (?:answer|edit|change)$/.exec(q);
    if(undo)return {history:undo[1]};
    const options=/^(?:compare|show|list) (?:my |the )?(?:draft )?(?:choices|options|alternatives)(?: for (?:draft )?step (\w+))?$/.exec(q);
    if(options)return {options:true,index:options[1]?num(options[1])-1:draft.index};
    const edit=/^(?:(what if) (?:i |we )?)?(change|replace|correct|clear|reset) (?:draft )?step (\w+)(?: (?:to|with) (.+))?$/.exec(q);
    if(edit){
      const i=num(edit[3])-1,kind=draft.gaps[i];
      if(!kind||draft.source[i].a==='gap')return {error:'Choose a previously answered draft step.'};
      const reset=/^(clear|reset)$/.test(edit[2]);
      const action=reset&&!edit[4]?{a:'gap',k:kind}:!reset&&edit[4]&&draftAnswer(edit[4],kind)?.action;
      if(!action)return {error:'Give a replacement for the same control or ask to compare options for step '+(i+1)+'.'};
      return {index:i,action,trial:!!edit[1]};
    }
    if(/^(?:repeat the question|which step|what is missing|what are my (?:choices|options)|what do you need)$/.test(q))return {repeat:true};
    return draftAnswer(q,draft.kind);
  }
  function draftAnswer(q,k){
    let answer;
    if(k==='panel'||k==='layout'){
      const m=(k==='panel'?/^(?:select )?(?:panel )?(?:number )?(\d{1,2}|one|two|three|four)$/:
        /^(\d{1,2}|one|two|three|four)(?: panels?)?$/).exec(q);
      if(!m)return null;
      const n=num(m[1]);
      if(!(n>=1&&n<=4))return {invalid:true};
      answer=k==='panel'?'select panel '+n:n+' panels';
    }else if(k==='zoom'){
      const m=/^(?:zoom )?(in|out)$/.exec(q);
      if(!m)return null;
      answer='zoom '+m[1];
    }else{
      const word=q.replace(new RegExp('^'+k+' '),'');
      if(!SYNC.some(([,w])=>rx(w).test(word)))return null;
      answer=k+' '+word;
    }
    const action=clause(answer,Date.now());
    return action?.a===(k==='unsync'?'sync':k)?{action}:null;
  }
  function draftAlternatives(draft,index,env,scope,s){
    const kind=draft.gaps[index];
    if(!kind)return no('Choose a draft question by step number. '+draft.prompt);
    const answers=kind==='zoom'?['in','out']:/sync/.test(kind)?
      ['crosshair','market','timeframe','time','date range','chart type']:['1','2','3','4'];
    const lines=['Step '+(index+1)+' alternatives. No selection changed.'];
    for(const word of answers){
      const action=draftAnswer(word,kind)?.action;
      if(!action)continue;
      const source=draft.source.slice();
      source[index]=sketch(action);
      const gap=source.findIndex(x=>x.a==='gap');
      const label=controlLabel(action);
      if(gap!==-1&&gap<index){
        lines.push(label+' — answer step '+(gap+1)+' first to check the effect.');
        continue;
      }
      const prefix=gap===-1?source:source.slice(0,gap);
      const trial=projectPreview(env,scope,null,s,prefix,prefix.map((_,i)=>i),draft.time,'');
      const result=trial.stop?trial.lines[trial.stop]:trial.lines[index+1].replace(/^\d+\. /,'')+
        (gap===-1?' '+trial.target:' Checked up to step '+gap+'.');
      lines.push(label+' — '+result);
    }
    return ok(lines.join('\n')+'\n'+draft.prompt);
  }
  function answerDraft(text,env,scope){
    const ticket=previews.get(scope),draft=ticket?.draft;
    if(!draft)return null;
    const reply=gapReply(text,draft);
    if(!reply){previews.delete(scope);return null;}
    return {actions:[],run:async()=>{
      const issue={},s=readPreview(env,scope,ticket,issue,true)?.snapshot;
      if(!s||ticket.draft!==draft){
        if(previews.get(scope)===ticket&&ticket.draft===draft)previews.delete(scope);
        return no('That draft is out of date. '+(issue.text||'Request a fresh preview.')+' Nothing ran.');
      }
      const hypothetical=reply.trial||/[?？]/.test(text);
      if(reply.error)return no(reply.error+' '+draft.prompt);
      if(reply.list)return ok(draft.source.map((x,i)=>(i+1)+'. '+
        (x.a==='gap'?'Waiting for '+x.k:controlLabel(x)+(draft.gaps[i]?' (answered)':''))).join('\n')+'\n'+draft.prompt);
      if(reply.options)return draftAlternatives(draft,reply.index,env,scope,s);
      if(reply.history){
        const back=reply.history==='undo',stack=back?draft.past:draft.future;
        if(!stack.length)return no('No draft answer to '+reply.history+'. '+draft.prompt);
        const next=draftPrompt({...draft,source:stack.at(-1),
          past:back?stack.slice(0,-1):[...draft.past,draft.source],
          future:back?[...draft.future,draft.source]:stack.slice(0,-1)});
        if(hypothetical)return ok('That would return to step '+(next.index+1)+'. I kept the draft. '+draft.prompt);
        ticket.draft=next;
        return ok((back?'Undid':'Redid')+' one draft change. '+next.prompt);
      }
      if(reply.repeat)return ok(draft.prompt);
      if(reply.invalid)return no('Choose one to four. '+draft.prompt);
      if(reply.cancel){
        if(hypothetical)return ok('That would discard the draft. '+draft.prompt);
        previews.delete(scope);
        return ok('Chart preview discarded. Nothing ran.');
      }
      const source=draft.source.slice();
      const index=reply.index??draft.index;
      source[index]=sketch(reply.action);
      if(JSON.stringify(source[index])===JSON.stringify(draft.source[index]))return ok('That answer is unchanged. '+draft.prompt);
      if(hypothetical){
        if(source.some(x=>x.a==='gap'))return ok('Step '+(index+1)+' would '+(reply.action.a==='gap'?'need an answer':controlLabel(reply.action))+'. I kept the original draft. '+draft.prompt);
        const trial=projectPreview(env,scope,null,s,source,source.map((_,i)=>i),draft.time,'');
        return ok(trial.lines.join('\n')+'\nI kept the original draft. '+draft.prompt);
      }
      if(source.some(x=>x.a==='gap')){
        ticket.draft=draftPrompt({...draft,source,past:[...draft.past,draft.source].slice(-12),future:[]});
        return ok('Step '+(index+1)+(reply.action.a==='gap'?' cleared. ':' — '+controlLabel(reply.action)+'. ')+ticket.draft.prompt);
      }
      delete ticket.draft;
      const result=projectPreview(env,scope,ticket,s,source,source.map((_,i)=>i),draft.time,'');
      if(draft.topics.size&&ticket.report)result.text+='\n'+explainProjection(ticket.report,draft.topics,env,scope,s);
      return result;
    }};
  }
  function previewRequest(text,env){
    if(typeof text!=='string'||text.length>480||!env?.page?.hands)return null;
    const prefix=/^(?:hey saturn[, ]+)?(?:please )?(?:(what (?:would|will) happen if (?:i|we|you)|what happens if (?:i|we|you))\s+|(?:preview|explain|walk me through|check) (?:these |the |my )?(?:chart )?(?:controls|control steps|screen changes)(?:\s*[:,–—-]\s*|\s+|$))/i.exec(text.trim());
    if(!prefix)return null;
    const body=text.trim().slice(prefix[0].length).trim().replace(/^(?:were to |was to )/i,'');
    const {core,topics}=previewQuestions(body);
    const parsed=readRequest(core,Date.now(),!prefix[1]);
    if(prefix[1]&&topics.size&&!parsed)return null;
    // Keep unrelated "what if" questions available to other readers.
    if(prefix[1]&&!parsed&&!/^(?:zoom|scroll|pan|sync|unsync|replay|split|switch to|hide|show|open|select|start replay|pause replay|exit replay)\b/i.test(body))return null;
    const scope=env.previewScope||env,ticket={};
    previews.set(scope,ticket);
    return {actions:[],run:async()=>{
      if(previews.get(scope)!==ticket||env.cancelled?.())return no('The request was interrupted.');
      if(!parsed||parsed.error)return no(parsed?.error||'I need a complete list of chart controls, for example “preview these controls — zoom in then hide volume”. Nothing changed.');
      const list=parsed.actions;
      if(list.some(x=>x.a==='refuse'))return no('I don’t operate trading, account or broker controls. Nothing changed.');
      if(list.slice(0,-1).some(x=>x.a==='page'))return no('Opening another page would interrupt the chart sequence. Put that step last. Nothing changed.');
      const s=env.page.hands.state();
      if(!s||!Number.isInteger(s.act)||!Number.isInteger(s.n)||s.act<0||s.act>=s.n)return no('I can’t read the active panel yet. Nothing changed.');
      if(list.some(x=>x.a==='gap')){
        ticket.draft=draftPrompt({source:list.map(sketch),gaps:list.map(x=>x.a==='gap'?x.k:null),past:[],future:[],
          topics,key:signature(s),hands:env.page.hands,time:Date.now()});
        return ok(ticket.draft.prompt+' Say “compare options” or “show draft” to check the steps.');
      }
      const result=projectPreview(env,scope,ticket,s,list.map(sketch),list.map((_,i)=>i),Date.now(),'');
      if(topics.size&&ticket.report&&previews.get(scope)===ticket&&!env.cancelled?.())
        result.text+='\n'+explainProjection(ticket.report,topics,env,scope,s);
      return result;
    }};
  }
  function projectPreview(env,scope,ticket,s,source,order,time,note,baseline){
      const h=env.page.hands,list=order.map(i=>source[i]);
      const lines=['Preview only. Nothing changed. '+(note?note+' ':'')+'Starting on panel '+(s.act+1)+' of '+s.n+'.'];
      const sync={...s.syn},switches={...s},idle=[],trace=[];
      let count=s.n,panel=s.act+1,replay=!!s.replay,cursor=s.replay?.at,end=s.replay?.end,original=true;
      const finish=stop=>{
        const target=!stop&&list[list.length-1]?.a==='page'?'You would leave the chart.':
          panel?'You would be on panel '+panel+' of '+count+'.':'The final panel is uncertain. Select one explicitly.';
        const finalPanel=stop||list.at(-1)?.a==='page'?null:panel;
        const outcome={lines,stop,target,finalPanel,replay,cursor,end,original,sync,total:list.length,source,idle,trace,switches:SW.map(([k])=>switches[k])};
        if(ticket===null)return outcome;
        if(previews.get(scope)!==ticket||env.cancelled?.())return no('The request was interrupted.');
        ticket.report={lines,time,hands:h,key:signature(s),stop,total:list.length,target,source,order,outcome,baseline:baseline||outcome};
        return (stop?no:ok)(lines.join('\n'));
      };
      const select=n=>{if(panel!==n){panel=n;original=false;replay=null;cursor=end=undefined;}};
      const show={wl:'the watchlist',rail:'the drawing toolbar',strip:'the range bar',drawings:'drawings',indhide:'indicators',pine:'the script editor'};
      for(const [i,action] of list.entries()){
        trace.push({panel,cursor});
        const x=original?yearOnScreen(action,s):action;
        const blocked=why=>{
          lines.push((i+1)+'. Blocked. '+why+(i+1<list.length?' Later steps would not run.':'')+' Ask “how can I fix that?”');
          return finish(i+1);
        };
        if(x.a==='panel'&&!(x.n>=1&&x.n<=count))return blocked('That layout has '+count+' panel(s). Select a valid panel or change the layout first.');
        if(original&&s.bars===0&&['range','scroll','date','edge','zoom'].includes(x.a))return blocked('This needs loaded candles.');
        if(x.noYear&&!original)return blocked('Name a year because the target panel’s visible year is unknown.');
        let effect;
        switch(x.a){
          case 'layout':
            count=x.n;if(panel>count)select(null);
            effect='Arrange '+count+' panel'+(count===1?'':'s')+(x.id==='1x2'?' vertically':'')+'.'+(!panel?' Select a panel next to make the target explicit.':'');break;
          case 'panel':select(x.n);effect='Select panel '+panel+'.';break;
          case 'type':effect='Switch to '+NAMES[x.k]+(count>1&&sync.type?' across synced panels':'')+'.';break;
          case 'sw':{
            const name=SW.find(y=>y[0]===x.k)[2];
            if(switches[x.k]===x.on)idle.push(i+1);
            effect=switches[x.k]===x.on?'No change needed for '+name+'.':(x.on?'Show ':'Hide ')+name+'.';
            if(count>1)effect+=' Shared across panels.';
            switches[x.k]=x.on;break;
          }
          case 'sync':sync[x.k]=x.on;effect=(x.on?'Sync ':'Stop syncing ')+SYNC.find(y=>y[0]===x.k)[2]+'.'+(count===1&&x.on?' This takes effect with multiple panels.':'');break;
          case 'scale':effect=x.k==='normal'?'Restore linear pricing.':(x.on?'Enable ':'Disable ')+(x.k==='log'?'logarithmic':'percentage')+' scaling.';break;
          case 'auto':effect='Use automatic price scaling.';break;
          case 'zoom':effect='Zoom '+(x.in?'in to show fewer':'out to show more')+' candles.'+
            (x.f===1.25||x.f===2.5?' Requested visible width is '+Math.round((x.in?1/x.f:x.f)*100)+'% of the current width, subject to chart limits.':'');break;
          case 'window':{
            const earlier=list.slice(0,i);
            const known=original&&!earlier.some(y=>['type','date','span','range','rp','rpstart','layout','scroll','edge','zoom','window'].includes(y.a));
            const problem=windowError(x,known?s.bars:null);
            if(problem)return blocked(problem);
            const play=earlier.findLast(y=>y.a==='rpstart'||y.a==='rp'&&['play','pause','exit'].includes(y.k));
            if(replay&&original&&(play?play.k==='play':s.replay?.playing))return blocked('Pause replay before fitting a fixed set of bars.');
            if(known&&Number.isSafeInteger(s.bars)&&windowFits(x,s))idle.push(i+1);
            effect='Fit '+windowName(x)+'. '+(known?'Count from the oldest loaded bar.':'Check available bars again on the target panel.')+
              (x.k==='end'&&!x.offset&&!replay?' The latest bar may still be forming.':'');
            break;
          }
          case 'date':effect='Look for '+x.d+' UTC. This may require more history.';break;
          case 'range':effect='Fit '+RANGE[x.d]+' in view.';break;
          case 'span':effect='Show '+x.name+' if the candles are available.';break;
          case 'edge':effect='Jump to the '+(x.k==='start'?'oldest':'latest')+' loaded candle.';break;
          case 'scroll':effect='Scroll '+(x.dir<0?'back':'forward')+(x.n?' by up to '+x.n+' candles':' within loaded history')+'.';break;
          case 'rpstart':
            effect=(replay?'Replace the current replay':'Start replay')+' from '+day(Math.floor(Date.now()/864e5)*86400-x.days*86400)+(x.at?' '+x.at+' UTC':'')+', subject to available history.';
            replay=true;cursor=end=undefined;break;
          case 'rp':case 'speed':
            if(x.k==='exit'){if(replay===false)idle.push(i+1);effect=replay===false?'Replay is already off.':'Exit replay and return to live candles.';replay=false;break;}
            if(replay===false)return blocked('Start replay first.');
            if(x.k==='play'&&Number.isFinite(cursor)&&cursor===end)return blocked('Replay is at its final loaded candle.');
            effect=replay===null?'Requires replay on the selected panel. ':'';
            if(x.a==='speed')effect+='Change replay speed '+(x.v?'to '+x.v+'×':x.step>0?'up':'down')+'.';
            else if(x.k==='fwd'||x.k==='back'){
              const amount=Math.min(x.n||1,200),forward=x.k==='fwd';
              // X Charts reserves the first 21 bars for replay history.
              const left=forward?end-cursor:cursor-21;
              if(Number.isFinite(left)&&left<=0)return blocked('No more replay candles in that direction.');
              const n=Number.isFinite(left)?Math.min(amount,left):amount;
              if(Number.isFinite(cursor))cursor+=forward?n:-n;
              effect+='Step '+(forward?'forward':'back')+' by up to '+n+' replay candle(s).';
            }else{effect+=({restart:'Restart replay.',pause:'Pause replay.',play:'Play replay.'})[x.k];if(x.k!=='pause')cursor=undefined;}
            break;
          case 'full':effect=x.on?'Request full screen. Browser permission may be needed.':'Leave full screen.';break;
          case 'focus':effect=x.on?'Hide toolbars for chart-only mode.':'Restore the toolbars.';break;
          case 'side':effect='Open the data panel.';break;
          case 'watch':effect='Add the selected market to the watchlist.';break;
          case 'wlm':effect=(x.on?'Add the named market to':'Remove the named market from')+' the watchlist if recognised.';break;
          case 'open':effect='Open '+TITLE[x.id]+'.';break;
          case 'tz':effect='Change the display time zone if the requested zone is available.';break;
          case 'page':effect='Leave the chart and open '+PAGES[x.k][1]+'.';break;
          case 'close':effect='Close the active menu or panel if open.';break;
          case 'closestrat':effect='Close the strategy tester if open.';break;
          default:
            if(!show[x.a])return blocked('I cannot preview this control.');
            effect=(x.on?'Show ':'Hide ')+show[x.a]+'.'+(!x.on&&['drawings','indhide'].includes(x.a)?' This would not delete them.':'');
        }
        lines.push((i+1)+'. '+effect);
      }
      return finish(null);
  }

  // Relative edits refer to visible bar centres, never the blank right margin.
  // An explicit preview can be refined repeatedly without touching the chart.
  function relativeWindow(text,env,scope){
    if(typeof text!=='string'||text.length>180||typeof env.page?.hands?.state!=='function')return null;
    const prior=windowTurns.get(scope),hands=env.page.hands;
    let q=text.trim().toLowerCase().replace(/\s+/g,' ').replace(/[.!?]+$/,'').replace(/^(?:hey )?saturn[, ]+/,'').replace(/^please /,'');
    const hypothetical=/\?/.test(text)||/^(?:preview |what (?:if|would happen if) (?:we|you|i) )/.test(q);
    q=q.replace(/^(?:preview |what (?:if|would happen if) (?:we|you|i) )/,'');
    const page=/^(?:show |go to |move to )?(?:the )?(previous|next|earlier|later) (?:chart |bar |candle )window(?: with ([a-z0-9 ]+) (?:bars?|candles?) (?:of )?overlap)?$/.exec(q);
    const move=/^(?:shift|move|slide) (?:the |this )?(?:chart |bar |candle )?window (?:by )?([a-z0-9 ]+) (?:bars?|candles?) (earlier|later|left|right|back|forward)$/.exec(q);
    const edge=/^(extend|trim) (?:the |this )?(?:chart )?window (?:on |from )?(?:the )?(left|right|both sides) by ([a-z0-9 ]+) (?:bars?|candles?)$/.exec(q);
    const size=/^(?:resize|set|change|make) (?:the |this )?(?:chart )?window (?:to )?([a-z0-9 ]+) (?:bars|candles),? (?:keeping|keep|holding|hold) (?:the )?(left|start|right|end|centre|center)(?: fixed)?$/.exec(q);
    const center=/^(?:center|centre) (?:the |this )?(?:chart |bar )?window on (?:loaded )?(?:bar|candle) ([a-z0-9 ]+)$/.exec(q);
    const recall=/^(?:review|repeat|show) (?:the )?(?:proposed window|window preview)$/.test(q);
    const apply=/^(?:apply|use) (?:the )?(?:proposed window|window preview)$/.test(q);
    const cancel=/^(?:discard|cancel) (?:the )?window preview$/.test(q);
    const undo=/^(?:undo (?:the |last )?window (?:change|shift|move)|restore (?:the )?previous chart window)$/.test(q);
    if(!page&&!move&&!edge&&!size&&!center&&!apply&&!recall&&!cancel&&!undo)return null;
    const amount=page?page[2]:move?.[1]??edge?.[3]??size?.[1]??center?.[1];
    const count=amount?windowCount(amount):0;
    if(!Number.isSafeInteger(count))return null;
    const ticket={...prior};
    windowTurns.set(scope,ticket);
    const stamp=s=>JSON.stringify([s.act,s.n,s.k,s.tf,s.type,s.bars,s.lastTime,s.from,s.to,s.replay?.at,!!s.replay,s.replay?.playing]);
    const windowSpec=(start,end)=>({a:'window',k:'start',offset:start,n:end-start+1});
    return {actions:[],run:async()=>{
      if(windowTurns.get(scope)!==ticket||env.cancelled?.()||hands!==env.page?.hands||runs.has(scope))return no('That window request changed or was interrupted. Nothing moved.');
      const s={...hands.state()},now=Date.now();
      if(!Number.isSafeInteger(s.bars)||!Number.isFinite(s.from)||!Number.isFinite(s.to)||s.from>=s.to)return no('The current bar positions are unavailable.');
      const live=windowSpec(Math.max(0,Math.ceil(s.from)),Math.min(s.bars-1,Math.floor(s.to)));
      if(prior?.at!=null&&(now<prior.at||now-prior.at>=120000||prior.hands!==hands||prior.stamp!==stamp(s))){
        if(prior.draft||undo||recall||apply||cancel){
          windowTurns.delete(scope);
          return no('The chart window changed or the review expired. Ask again from the visible bars.');
        }
        delete ticket.restore;delete ticket.at;
      }
      if(cancel){
        if(!ticket.draft)return no('There is no window preview to discard.');
        if(!hypothetical)delete ticket.draft;
        return ok(hypothetical?'The window preview is still open.':'Window preview discarded. Nothing moved.');
      }
      if((recall||apply)&&!ticket.draft)return no('Preview a chart window first.');
      if(undo&&ticket.draft)return no('Apply or discard the window preview first.');
      if(undo&&!ticket.restore)return no('There is no previous chart window to restore.');
      if(s.replay&&s.replay.playing!==false)return no('Pause replay before adjusting this window.');
      if(live.n<1)return no('Bring at least one loaded bar into view first.');
      const base=ticket.draft||live;
      let {start,end}=windowBounds(base,s);
      if(amount&&count<1)return no('Use a positive bar count. Nothing changed.');
      if(page||move){
        if(page&&count>=base.n)return no('Overlap must be smaller than the window. Nothing changed.');
        const backward=page?/previous|earlier/.test(page[1]):/earlier|left|back/.test(move[2]);
        const step=(backward?-1:1)*(page?base.n-count:count);
        start+=step;end+=step;
      }else if(edge){
        const delta=count*(edge[1]==='trim'?-1:1);
        if(edge[2]!=='right')start-=delta;
        if(edge[2]!=='left')end+=delta;
      }else if(size||center){
        const width=size?count:base.n;
        if(center)start=count-1-Math.floor((width-1)/2);
        else if(/end|right/.test(size[2]))start=end-width+1;
        else if(/cent/.test(size[2]))start=Math.floor((start+end-width+1)/2);
        end=start+width-1;
      }
      const target=undo?ticket.restore:windowSpec(start,end),problem=windowError(target,s.bars);
      if(problem)return no((target.offset<0?'That would go before the oldest loaded bar.':problem)+' Nothing moved.');
      const overlap=Math.max(0,Math.min(live.offset+live.n,target.offset+target.n)-Math.max(live.offset,target.offset));
      const detail='From '+windowName(live)+' to '+windowName(target)+'. '+overlap+' bars in common.'+
        (center&&target.n%2===0?' The chosen bar is the left of the two middle bars.':'');
      if(hypothetical||recall||ticket.draft&&!apply){
        if(undo)return ok('Preview only. '+detail+' Nothing moved.');
        Object.assign(ticket,{at:ticket.at??now,hands,stamp:stamp(s),draft:target});
        return ok('Preview only. '+detail+' Say “apply window preview” or “discard window preview”.');
      }
      const result=await perform([target],env);
      if(windowTurns.get(scope)!==ticket)return result;
      windowTurns.delete(scope);
      if(result.ok){
        const after=hands.state();
        if(!after||env.cancelled?.()||env.page?.hands!==hands||!windowFits(target,after)||after.n!==s.n||after.bars!==s.bars||after.lastTime!==s.lastTime||after.act!==s.act||after.k!==s.k||after.tf!==s.tf||after.type!==s.type)
          return no('The chart changed before I could confirm the requested window.');
        if(!undo&&!windowError(live,s.bars)&&!windowFits(target,s)){
          windowTurns.set(scope,{at:Date.now(),hands,stamp:stamp(after),restore:live});
          result.text+=' Say “undo window change” to restore the previous bars.';
        }
      }
      return result;
    }};
  }
  // env: {doc, page: window.AureumPageCompanion}. null = not mine
  // A display pin survives ordinary chart edits, but never a conversation reset.
  // Store only named display flags. No prices, drawings, indicators or order state.
  const displayPins=new WeakMap(),displayRequests=new WeakMap();
  // A restore preview fixes both the selected controls and their original values.
  // Never broaden an edited list when a new switch changes during the conversation.
  function displayRestoreWords(q,pin){
    if(/^(?:refresh|update|recheck) (?:my |the |that )?display restore(?: preview)?$/.test(q))return {op:'refresh'};
    if(/^(?:what (?:has )?changed since (?:my |the |that )?display restore preview|show (?:the )?display conflicts|which display changes need review)$/.test(q))return {op:'drift'};
    if(pin?.draft?.decisions){
      const choose=/^(keep (?:the )?(?:live|current)|use (?:the )?pinned) (?:settings? for )?(.+)$/.exec(q);
      if(choose&&(choose[2]==='all conflicts'||switchList(choose[2])))return {op:choose[1].startsWith('keep')?'live':'pinned',names:choose[2]==='all conflicts'?null:choose[2]};
      const reverse=/^(undo|redo) (?:the |my |last )?display choice$/.exec(q);
      if(reverse)return {op:reverse[1]+'Choice'};
    }
    const start=/^(preview restoring|restore) (?:my |the )?(?:saved|pinned) (?:chart )?display (?:settings|switches) (except|excluding|only|just) (.+)$/.exec(q);
    if(start)return {op:'start',exclude:['except','excluding'].includes(start[2]),names:start[3],apply:start[1]==='restore'};
    const subset=/^(preview restoring|restore) (?:only|just) (.+?) from (?:my |the )?(?:display pin|pinned display settings|saved display settings)$/.exec(q);
    if(subset)return {op:'start',names:subset[2],apply:subset[1]==='restore'};
    const undo=/^(undo|redo|preview undoing|preview redoing) (?:(?:my|the|that|last) )?(?:last )?display restore$/.exec(q);
    if(undo)return {op:undo[1].includes('undo')?'undo':'redo',apply:!undo[1].startsWith('preview')};
    const action=/^(approve|apply|confirm|cancel|discard|review|show|repeat) (?:that |the |my )?display restore(?: preview)?$/.exec(q);
    if(action)return {op:['cancel','discard'].includes(action[1])?'cancel':['approve','apply','confirm'].includes(action[1])?'apply':'read'};
    if(!pin?.draft)return null;
    const edit=/^(?:actually[, ]+)?(only|just|include|add|exclude|skip|leave out|restore only|restore just) (.+?)(?: instead)?$/.exec(q);
    const keep=/^(?:keep|leave) (.+?) (?:alone|unchanged|as it is|as they are)$/.exec(q);
    const why=/^why (?:restore|change|include|exclude) (.+)$/.exec(q);
    const names=edit?.[2]||keep?.[1]||why?.[1];
    if(names&&switchList(names)){
      const op=why?'why':keep||['exclude','skip','leave out'].includes(edit[1])?'exclude':['include','add'].includes(edit[1])?'include':'only';
      return {op,names};
    }
    if(/^(?:what (?:will|would) (?:you |that )?change|what is left|what's left)$/.test(q))return {op:'read'};
    if(/^(?:include|restore) (?:all|everything) (?:again|instead)$/.test(q))return {op:'all'};
    return null;
  }
  // Compare only the switches the user previously selected. A switch which
  // already matched when previewed was never approved for an actual change.
  function reconcileDisplay(pin,prior,request,question,s,named){
    const {op}=request,flags=pin.flags;
    const label=k=>SW.find(row=>row[0]===k)[2],word=b=>b?'on':'off';
    const keys=prior.decisions?.scope||prior.keys;
    if(prior.replay!==!!s.replay)return no('Replay changed. Return to the previous mode or start a new display preview.');
    const unread=keys.filter(k=>typeof s[k]!=='boolean');
    if(unread.length)return no('I can’t read '+unread.map(label).join(', ')+'. The restore preview is unchanged.');
    const changed=keys.filter(k=>prior.before[k]!==s[k]);
    let decisions=prior.decisions,lead=[];
    if(op==='refresh'||op==='drift'){
      const before=Object.fromEntries(Object.keys(flags).map(k=>[k,s[k]]));
      const choices={};
      for(const k of keys){
        const previous=decisions?.choices[k];
        if(changed.includes(k))lead.push(label(k)+' '+word(prior.before[k])+' → '+word(s[k])+
          (s[k]===flags[k]?' • now matches the pin.':' • differs from the pin.'));
        if(s[k]===flags[k])choices[k]='match';
        else if(previous==='live')choices[k]='live';
        else if(previous==='ask'||changed.includes(k)||prior.interrupted)choices[k]='ask';
        else choices[k]='pinned';
      }
      if(!changed.length)lead.push('No selected display switches changed since the preview.');
      if(prior.interrupted)lead.push('The earlier restore stopped. Matching values do not confirm who changed them.');
      decisions={scope:keys,choices,past:[],future:[]};
      if(op==='refresh'&&!question)prior={...prior,before,interrupted:false};
    }else{
      if(changed.length)return no('The display changed again. Say “refresh display restore” before choosing.');
      const {past,future,choices}=decisions;
      if(op==='undoChoice'||op==='redoChoice'){
        const undo=op==='undoChoice',from=undo?past:future;
        if(!from.length)return no('There is no display choice to '+(undo?'undo':'redo')+'.');
        decisions={...decisions,choices:from.at(-1),past:undo?past.slice(0,-1):[...past,choices],future:undo?[...future,choices]:future.slice(0,-1)};
      }else{
        const pick=named.length?named:keys.filter(k=>choices[k]==='ask');
        if(!pick.length||pick.some(k=>!keys.includes(k)||choices[k]==='match'))
          return no('Choose a differing switch from this preview. The selection is unchanged.');
        if(pick.every(k=>choices[k]===op))return ok('Those choices already match. No settings changed.');
        decisions={...decisions,choices:{...choices,...Object.fromEntries(pick.map(k=>[k,op]))},past:[...past,choices].slice(-10),future:[]};
      }
    }
    const group=choice=>keys.filter(k=>decisions.choices[k]===choice);
    const ask=group('ask'),live=group('live'),pinned=group('pinned');
    if(live.length)lead.push('Keep current • '+live.map(label).join(', ')+'.');
    if(pinned.length)lead.push('Would restore • '+pinned.map(k=>label(k)+' '+word(flags[k])).join(', ')+'.');
    if(ask.length)lead.push('Needs a choice • '+ask.map(label).join(', ')+'.');
    if(question||op==='drift'){
      lead.push('Preview unchanged. '+(prior.decisions&&!changed.length?'Say “keep current” or “use pinned” with a switch name.':'Say “refresh display restore” to review current settings.'));
    }else{
      pin.draft={...prior,decisions,keys:pinned};
      lead.push(ask.length?'Say “keep current '+label(ask[0])+'” or “use pinned '+label(ask[0])+'”.':
        pinned.length?'Say “apply display restore” to confirm.':'Nothing left to apply.');
    }
    return ok('Preview only. '+lead.join(' '));
  }
  async function restoreDisplay(pin,request,question,s,env,scope,now){
    const {op,names}=request,history=op==='undo'||op==='redo',editing=!history&&op!=='start';
    const prior=history?pin.history:editing?pin.draft:null;
    if(op==='cancel'){
      if(!question)delete pin.draft;
      return ok(!prior?'No display restore is pending.':question?'The restore preview is still open.':'Display restore cancelled. The pin is unchanged.');
    }
    if((history||editing)&&(!prior||now<prior.at||now-prior.at>=120000||history&&prior.op!==op))
      return no(history?'No recent display restore to '+op+'.':'No current restore preview. Say “preview restoring my pinned display settings”.');
    const flags=pin.flags,keys=Object.keys(flags);
    const named=names?switchList(names)?.map(([k])=>k):[];
    if(!named||named.some(k=>!keys.includes(k)))return no('Name only switches available in this display pin. Nothing changed.');
    if(['refresh','drift','pinned','live','undoChoice','redoChoice'].includes(op))
      return reconcileDisplay(pin,prior,request,question,s,named);
    if(prior?.interrupted)return no('That restore stopped. Say “refresh display restore” to inspect the remaining changes.');
    if(prior?.decisions&&Object.values(prior.decisions.choices).includes('ask')){
      if(op==='read')return reconcileDisplay(pin,prior,{op:'drift'},true,s,[]);
      return no('Resolve the display conflicts before continuing. Say “show display conflicts”.');
    }
    const target=history?prior.target:flags;
    let chosen=prior?.keys||keys;
    if(op==='only'||op==='start'&&names&&!request.exclude)chosen=named;
    if(op==='exclude'||request.exclude)chosen=chosen.filter(k=>!named.includes(k));
    if(op==='include')chosen=[...new Set([...chosen,...named])];
    if(op==='all')chosen=keys;
    const check=history?prior.keys:editing?[...new Set([...chosen,...prior.keys])]:chosen;
    const unread=check.filter(k=>typeof s[k]!=='boolean');
    if(unread.length)return no('I can’t read '+unread.map(k=>SW.find(row=>row[0]===k)[2]).join(', ')+'. No settings changed.');
    if(prior&&(prior.replay!==!!s.replay||check.some(k=>s[k]!==prior.before[k])))
      return no('The display changed since that '+(history?'restore':'preview')+'. Nothing changed. '+(history?'Preview the current settings again.':'Say “refresh display restore” to keep your selection.'));
    const label=k=>SW.find(row=>row[0]===k)[2],word=b=>b?'on':'off';
    if(op==='why')return ok(named.map(k=>label(k)+' is '+word(s[k])+', pinned '+word(flags[k])+
      (s[k]===flags[k]?'. Already matches.':chosen.includes(k)?'. Included in this restore.':'. Left unchanged by this restore.')).join(' '));
    const changes=chosen.filter(k=>s[k]!==target[k]);
    const before=Object.fromEntries(keys.map(k=>[k,s[k]]));
    const preview=changes.map(k=>(target[k]?'Show ':'Hide ')+label(k)+'.').join(' ');
    const execute=!question&&(op==='apply'||request.apply);
    if(!execute){
      if(!history&&!question&&op!=='read')pin.draft={keys:chosen,before,at:prior?.at??now,replay:!!s.replay};
      const excluded=history?[]:keys.filter(k=>!chosen.includes(k)&&s[k]!==flags[k]&&typeof s[k]==='boolean');
      return ok('Preview only. '+(preview||'No selected switches need changing.')+
        (excluded.length?' Leaving '+excluded.map(label).join(', ')+' unchanged.':'')+
        (history?' Say “'+op+' display restore” to continue.':question?' No selection changed.':
          ' Say “apply display restore” or “cancel display restore”.'));
    }
    delete pin.draft;
    if(!changes.length)return ok(chosen.length===keys.length?'Every pinned display switch still matches. Nothing changed.':'No selected switches need changing.');
    if(!previews.get(scope)?.paused)drop(scope);
    delete pin.history;
    const result=await perform(changes.map(k=>({a:'sw',k,on:target[k],restoreFrom:before[k]})),env);
    if(!result.ok){
      if(!history&&displayPins.get(scope)===pin&&pin.hands===env.page?.hands&&!env.cancelled?.()){
        pin.draft={keys:changes,before,at:prior?.at??now,replay:!!s.replay,interrupted:true};
        return no(result.text+' Say “refresh display restore” to inspect unfinished switches without repeating earlier steps.');
      }
      return result;
    }
    const after=env.page?.hands?.state?.();
    if(displayPins.get(scope)!==pin||pin.hands!==env.page?.hands||!after||after.k!==pin.k||after.tf!==pin.tf||
      after.act!==pin.act||after.n!==pin.n||!!after.replay!==!!s.replay||changes.some(k=>after[k]!==target[k]))
      return no('The chart changed before I could confirm the complete display restore. Check the switches on the original chart.');
    const next=op==='undo'?'redo':'undo';
    pin.history={op:next,keys:changes,before:{...target},target:before,replay:!!s.replay,at:history?prior.at:now};
    return ok(result.text+' Say “'+next+' display restore” to reverse just these changes.');
  }
  function displayPin(text,env,scope){
    if(typeof text!=='string'||text.length>150||typeof env.page?.hands?.state!=='function')return null;
    const q=text.trim().toLowerCase().replace(/\s+/g,' ').replace(/^(?:hey )?saturn[, ]+/,'').replace(/^please /,'').replace(/[.!?]+$/,'').replace(/’/g,"'");
    const save=/^(?:pin|remember|save) (?:my |the |these |this |current )?(?:chart )?display (?:switches|settings)(?: for later)?$/.test(q);
    const command=/^(show|read back|forget|clear|discard|restore|preview restoring|compare with) (?:my |the )?(?:saved|pinned) (?:chart )?display (?:settings|switches)$/.exec(q)?.[1];
    const diff=/^(?:what(?:'s| has)? changed since i (?:pinned|saved) (?:my |the )?(?:chart )?display(?: settings)?|which display switches changed)$/.test(q);
    const request=displayRestoreWords(q,displayPins.get(scope));
    if(!save&&!command&&!diff&&!request)return null;
    const hands=env.page.hands,ticket={};
    displayRequests.set(scope,ticket);
    return {actions:[],run:async()=>{
      if(displayRequests.get(scope)!==ticket||env.cancelled?.()||hands!==env.page?.hands||runs.has(scope))
        return no('That display request was interrupted or another chart control is running.');
      displayRequests.delete(scope);
      if(['forget','clear','discard'].includes(command)){
        if(text.includes('?'))return ok('Forgetting removes the display pin and its restore history. Nothing changed.');
        return ok(displayPins.delete(scope)?'Forgot the pinned display settings.':'There are no pinned display settings.');
      }
      const now=Date.now(),pin=displayPins.get(scope);
      if(!save&&(!pin||pin.hands!==hands||now<pin.time||now-pin.time>=600000)){
        displayPins.delete(scope);
        return no('No current display pin. Say “pin my chart display settings” first.');
      }
      const list=flags=>SW.filter(([k])=>typeof flags[k]==='boolean').map(([k,,name])=>name+' '+(flags[k]?'on':'off')).join(', ');
      if(command==='show'||command==='read back')return ok('Pinned on panel '+(pin.act+1)+' — '+list(pin.flags)+'.');
      const s=hands.state();
      if(!s||!Number.isInteger(s.act)||!Number.isInteger(s.n)||s.act<0||s.act>=s.n||!s.k||!s.tf)
        return no('I can’t identify the chart yet. No settings changed.');
      if(save){
        const flags=Object.fromEntries(SW.filter(([k])=>typeof s[k]==='boolean').map(([k])=>[k,s[k]]));
        if(!Object.keys(flags).length)return no('I can’t read any display switches yet.');
        if(text.includes('?'))return ok('Preview only. I would pin '+list(flags)+' for 10 minutes. Nothing changed.');
        displayPins.set(scope,{hands,time:now,act:s.act,n:s.n,k:s.k,tf:s.tf,flags});
        return ok('Pinned for 10 minutes on panel '+(s.act+1)+' — '+list(flags)+'. Ask “which display switches changed?” or “preview restoring my pinned display settings”.');
      }
      if(pin.act!==s.act||pin.n!==s.n||pin.k!==s.k||pin.tf!==s.tf)
        return no('Return to the original layout, panel '+(pin.act+1)+', market and timeframe to use this display pin.');
      if(request||command==='restore'||command==='preview restoring')
        return restoreDisplay(pin,request||{op:'start',apply:command==='restore'},text.includes('?'),s,env,scope,now);
      const fields=SW.filter(([k])=>Object.hasOwn(pin.flags,k));
      const missing=fields.filter(([k])=>typeof s[k]!=='boolean');
      if(missing.length)return no('I can’t read '+missing.map(([,,name])=>name).join(', ')+'. No settings changed.');
      const changes=fields.filter(([k])=>s[k]!==pin.flags[k]);
      if(!changes.length)return ok('Every pinned display switch still matches. Nothing changed.');
      return ok('Since the pin — '+changes.map(([k,,name])=>name+(s[k]?' off → on':' on → off')).join(', ')+'.');
    }};
  }

  function turn(text,env){
    if(env){
      const scope=env.previewScope||env;
      drawingTickets.delete(scope);
      reviewRequests.delete(scope);
      displayRequests.delete(scope);
      scanRequests.delete(scope);
      const drawing=drawingTurn(text,env,scope);
      if(drawing)return drawing;
      const scanPanel=scanPanelRequest(text,env,scope);
      if(scanPanel)return scanPanel;
      const clarification=answerDraft(text,env,scope);
      if(clarification)return clarification;
      const pinned=displayPin(text,env,scope);
      if(pinned)return pinned;
      const pin=displayPins.get(scope);
      if(pin)delete pin.draft;
      const follow=controlReview(text,env,scope)||stoppedQuestion(text,env,scope)||previewFollowup(text,env,scope);
      if(follow)return follow;
      const relative=relativeWindow(text,env,scope);
      if(relative){
        if(!previews.get(scope)?.paused)previews.delete(scope);
        return relative;
      }
      if(previews.get(scope)?.paused)clearActive(scope);
      else drop(scope);
      const scanScreen=scanScreenRequest(text,env);
      if(scanScreen)return scanScreen;
    }
    const preview=previewRequest(text,env);if(preview)return preview;
    const topic=viewQuestion(text);
    const connected=typeof env?.page?.hands?.state==='function';
    if(topic&&connected)return {actions:[],run:async()=>viewReport(topic,env)};
    const result=readRequest(text,Date.now());
    if(!connected){
      // The shared chat adapter supplies a preview scope only on chart pages.
      if(env?.previewScope&&(topic||result?.actions?.every(x=>!x.soft&&!['page','refuse'].includes(x.a))))
        return {actions:[],run:async()=>no('X Charts hasn’t connected its screen controls yet. Wait for the chart to load and ask again. No chart steps ran.')};
      return null;
    }
    if(!result)return null;
    if(result.error)return {actions:[],run:async()=>no(result.error)};
    const list=result.actions;
    // words that fit other talk too ("play", "close it", "next candle") are taken only while there is something on screen for them
    if(list.length===1&&list[0].soft){
      const x=list[0],s=env.page.hands.state();
      if(x.a==='rp'&&!s?.replay)return null;
      if(x.a==='close'&&env.doc.querySelector('#cp-pop')?.hidden!==false&&env.doc.querySelector('#cp-pal')?.hidden!==false)return null;
    }
    return {actions:list,run:()=>perform(list,env)};
  }

  function leaveReview(scope){
    const ticket=previews.get(scope);
    if(ticket?.resumed&&!ticket.paused)drop(scope);
  }
  function resetControls(scope){
    drawingTickets.delete(scope);
    drawingReviews.delete(scope);
    scanPins.delete(scope);
    scanRequests.delete(scope);
    displayPins.delete(scope);
    displayRequests.delete(scope);
    return drop(scope);
  }
  const api={parse,dateOf,perform,turn,drop:resetControls,interrupt,pausedReview,pausedControlProgress,leaveReview,ownsStepReply};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.AureumSaturnControl=api;
})(typeof window!=='undefined'?window:globalThis);
