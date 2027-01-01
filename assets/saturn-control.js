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

  function clause(q,now){
    let m;
    q=q.replace(/\bcandels?\b/g,'candles').replace(/\bzom\b/g,'zoom');
    if((m=/^(.+?) instead of (?:the )?(?:candles|candlesticks|line|bars)$/.exec(q)))q='switch to '+m[1];
    q=q.replace(/^(?:make it|put it (?:on|in)|go back to|back to|can i (?:get|see|have)|could i (?:get|see|have)|give me|let me see|i want(?: to see)?) (?=\S)/,(w)=>/^(?:go back to|back to) /.test(w)&&/(?:now|latest|start|live)\b/.test(q)?w:'switch to ');
    // zoom and the number of candles on screen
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
    if(/^(?:(?:scroll|go|jump)(?: back)? to (?:the )?(?:start|beginning)(?: of (?:the )?(?:chart|history|data))?|show (?:the )?(?:oldest|first) candle)$/.test(q))return {a:'edge',k:'start'};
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

  // the whole message, or nothing: a part this reader does not know leaves it all to the others
  function parse(text,now=Date.now()){
    if(typeof text!=='string'||text.length>240)return null;
    let q=text.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().replace(/[.!?]+$/,'');
    q=q.replace(/^(?:(?:hey |ok |okay )?saturn[,:]? )?(?:(?:please|pls|can you|could you|would you|will you) )*/,'').replace(/(?:,? (?:please|pls|for me|thanks|again))+$/,'').replace(/(\bto)? now$/,(m,to)=>to?m:'');
    if(!q)return null;
    const bare=q.replace(/^(show|bring|pull) me (?=the |my )/,'$1 ');
    const whole=clause(q,now)||(bare!==q?clause(bare,now):null);if(whole)return [whole];
    const keep=q.replace(/\bpoint and figure\b/g,'point & figure').replace(/\bbid and ask\b/g,'bidask').replace(/\bkeys and tips\b/g,'keys').replace(/\bchart data and evidence\b/g,'chart data & evidence').replace(/\blayouts and sync\b/g,'layouts');
    const parts=keep.split(/\s*(?:;|,? and then |,? then |,? and |, )\s*/).filter(Boolean);
    if(parts.length<2||parts.length>6)return null;
    const out=parts.map(p=>clause(p.replace(/^(?:also|then) /,''),now));
    return out.every(x=>x&&!x.soft)?out:null;
  }

  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  async function until(test,ms=2500){const end=Date.now()+ms;for(;;){if(test())return true;if(Date.now()>end)return false;await sleep(60);}}
  const day=t=>new Date(t*1000).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}),span=v=>(v.toTime-v.fromTime)/86400;
  // older candles can arrive after a move: wait until the number held stands still
  async function settle(st){let was=-1;for(let i=0;i<12;i++){await sleep(350);const n=st().bars;if(n===was)return;was=n;}}
  const ok=text=>({ok:true,text}), no=text=>({ok:false,text});

  async function one(x,env){
    const d=env.doc,P=env.page,H=P?.hands,st=()=>H.state(),q=s=>d.querySelector(s),press=s=>{const e=q(s);if(e)e.click();return !!e;};
    if(x.a==='refuse')return no('I don’t touch trading, broker or account controls.');
    if(x.a==='page'){const [href,name]=PAGES[x.k];env.go?env.go(href):d.defaultView.location.assign(href);return ok('Opening '+name+'.');}
    if(!H||!st())return no('X Charts is still loading. Try again in a moment.');
    const s=st(),pop=q('#cp-pop'),pal=q('#cp-pal');
    const current=H.navigationGuard?.();
    function confirmTarget(allowReplayChange=false){
      const v=st();
      if(!v||P!==env.page||H!==P.hands||v.act!==s.act||v.k!==s.k||v.tf!==s.tf||
        (current&&!current(allowReplayChange))||(!allowReplayChange&&!!s.replay!==!!v.replay)){
        throw Object.assign(Error('The active chart changed. Ask again on the intended panel.'),{plain:true,chartChanged:true});
      }
    }
    const menu=async()=>{press('#cp-b-type');return until(()=>!pop.hidden&&pop.classList.contains('typem'));};
    switch(x.a){
      case 'type':{
        if(s.type===x.k)return ok('Already showing '+NAMES[x.k]+'.');
        if(!await menu()||!press('#cp-pop [data-ty="'+x.k+'"]')){H.close();return no('This chart does not offer '+NAMES[x.k]+'.');}
        return await until(()=>st().type===x.k)?ok('The chart now shows '+NAMES[x.k]+'.'):no('I pressed '+NAMES[x.k]+' but the chart did not change.');
      }
      case 'sw':{
        const name=SW.find(y=>y[0]===x.k)[2],word=x.on?'on':'off';
        if(s[x.k]===x.on)return ok(name[0].toUpperCase()+name.slice(1)+' is already '+word+'.');
        if(!await menu()||!press('#cp-pop [data-sw="'+x.k+'"]')){H.close();return no('That switch is not offered here.');}
        const done=await until(()=>st()[x.k]===x.on);H.close();return done?ok('Turned '+word+' '+name+'.'):no('I could not turn '+word+' '+name+'.');
      }
      case 'scale':{
        if(x.k==='normal'){if(s.log)press('#cp-b-log');if(s.pct)press('#cp-b-pct');return await until(()=>!st().log&&!st().pct)?ok('The price scale is the normal one.'):no('The scale did not change.');}
        const name=x.k==='log'?'logarithmic':'percent';
        if(s[x.k]!==x.on)press('#cp-b-'+x.k);
        const other=x.k==='log'?'pct':'log';
        return await until(()=>st()[x.k]===x.on)?ok('The '+name+' price scale is '+(x.on?'on':'off')+'.'+(s[other]&&!st()[other]?' I turned the '+(other==='pct'?'percent':'logarithmic')+' scale off: only one of the two can be on.':'')):no('The scale did not change.');
      }
      case 'auto':press('#cp-b-auto');return ok('Pressed Auto: the price fits the candles in view, at the latest one.');
      case 'layout':{
        if(x.id)H.layout(x.id);else press('#cp-lay [data-n="'+x.n+'"]');
        return await until(()=>st().n===x.n&&(!x.id||st().lay===x.id))?ok('Showing '+x.n+(x.n===1?' chart.':' charts.')):no('The layout did not change.');
      }
      case 'panel':{
        if(!(x.n>=1&&x.n<=s.n))return no('There is no chart '+x.n+' on screen.');
        await P.pet.do({do:'panel',n:x.n});return st().act===x.n-1?ok('Chart '+x.n+' is selected.'):no('That chart did not become the selected one.');
      }
      case 'sync':{
        const name=SYNC.find(y=>y[0]===x.k)[2];
        if(!!s.syn[x.k]===x.on)return ok('Sync of '+name+' is already '+(x.on?'on':'off')+'.');
        press('#cp-b-sync');if(!await until(()=>!pop.hidden&&q('#cp-pop [data-syn="'+x.k+'"]')))return no('The sync menu did not open.');
        press('#cp-pop [data-syn="'+x.k+'"]');const done=await until(()=>!!st().syn[x.k]===x.on);H.close();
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
        // pressed again while older candles keep arriving, then only what is on screen is reported
        for(let i=0;i<6;i++){
          const before=st().bars;press('#cp-ranges [data-d="'+x.d+'"]');
          const changed=await until(()=>st().range===x.d);confirmTarget();
          if(!changed)return no('The range did not change.');
          await settle(st);confirmTarget();
          if(!x.d||st().bars===before||span(st())>=x.d*.85)break;
        }
        // the range ends at the latest candle and is as long as asked, neither shorter nor longer
        const good=v=>v.fromTime!=null&&span(v)>=x.d*.85&&span(v)<=x.d*1.15+4&&v.lastTime-v.toTime<4*86400;
        if(x.d&&!good(st())){const end=st().lastTime;await H.span(end-x.d*86400,end+1);confirmTarget();await settle(st);confirmTarget();}
        const v=st();if(v.fromTime==null)return no('I could not read what the chart shows.');
        const seen=day(v.fromTime)+' to '+day(v.toTime);
        if(!x.d)return ok('The chart shows all of the loaded history: '+seen+'.');
        return good(v)?ok('The chart shows '+RANGE[x.d]+': '+seen+'.'):no('I asked for '+RANGE[x.d]+', but the screen only shows '+seen+' (about '+Math.max(1,Math.round(span(v)))+' days). Try a higher timeframe, such as 4h or D.');
      }
      case 'scroll':case 'edge':{
        if(!s.bars||s.from==null)return no('The candles are still loading.');
        const by=x.a==='edge'?x.k:x.dir*(x.n||Math.max(5,Math.round((s.to-s.from)*.6)));const moved=H.scroll(by);
        if(!moved)return no(x.a==='edge'?'The chart is already there.':'It did not move: that is as far as the loaded candles go.');
        if(!await until(()=>st().fromTime!==s.fromTime||st().toTime!==s.toTime,1500))return no('The chart did not move.');
        if(x.a==='edge')return ok(x.k==='start'?'At the oldest loaded candle.':'At the latest candle.');
        return ok('Scrolled '+(moved<0?'back ':'forward ')+Math.round(Math.abs(moved))+' candles.');
      }
      case 'date':{
        if(!s.bars)return no('The candles are still loading.');
        const at=Date.parse(x.d.replace(' ','T')+(x.d.length>10?'Z':'T00:00:00Z'))/1000;await H.fill(at-15*86400,at+15*86400);
        // A partial fill can still cover the date. A different chart never can.
        confirmTarget();
        const r=await H.goDate(x.d);confirmTarget();if(!r)return no('I could not show '+x.d+' on this chart.');
        await sleep(200);confirmTarget();const shownAt=new Date(r.time*1000).toISOString().slice(0,10);
        if(r.kind==='before')return no(x.d+' is before the loaded candles. Showing the oldest one, '+shownAt+'.');
        if(r.kind==='after')return no(x.d+' is past the history shown. Showing its latest candle, '+shownAt+'.');
        return ok('Showing '+shownAt+(r.kind==='break'?', the next candle after '+x.d:'')+' (UTC).');
      }
      case 'zoom':{
        const w=()=>st().to-st().from,was=w();
        if(!H.zoom(x.in?1/x.f:x.f))return no(x.in?'It is as close as it goes.':'It is as far out as it goes.');
        return await until(()=>x.in?w()<was-.5:w()>was+.5,1500)?ok((x.in?'Zoomed in: about ':'Zoomed out: about ')+Math.round(w())+' candles wide.'):no('The zoom did not change.');
      }
      case 'span':{
        const moved=await H.span(x.from,x.to);confirmTarget();if(!moved)return no('I have no candles for '+x.name+' on this chart.');
        await settle(st);confirmTarget();const v=st(),seen=day(v.fromTime)+' to '+day(v.toTime),end=Math.min(x.to,Date.now()/1000);
        const whole=v.fromTime<x.from+5*86400&&v.toTime>end-5*86400&&v.fromTime>x.from-5*86400&&v.toTime<x.to+5*86400;
        return whole?ok('Showing '+x.name+': '+seen+'.'):no('I could not fit '+x.name+' exactly. The screen shows '+seen+'.');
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
        let n=0;for(let i=0;i<Math.min(x.n||1,200);i++){const was=R()?.at,b=btn(x.k);if(!b||b.disabled)break;b.click();if(R()?.at===was)break;n++;}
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
        press('#cp-st-clock');if(!await until(()=>!pop.hidden&&pop.classList.contains('tzp')))return no('The time zone list did not open.');
        const want=/^(?:device|local|my|this device|my device)$|device/.test(x.name)?'this device':x.name;
        const row=[...pop.querySelectorAll('[data-tz]')].find(b=>(b.querySelector('span')?.textContent||'').toLowerCase().includes(want));
        if(!row){H.close();return no('I have no time zone called “'+x.name+'” here.');}
        const key=row.dataset.tz,label=row.querySelector('span').textContent;row.click();
        return await until(()=>st().tz===key)?ok(key?'The charts read in '+label+' time.':'The charts read in this device’s time.'):no('The time zone did not change.');
      }
      case 'close':{
        if(pop.hidden&&pal.hidden)return no('No menu or panel is open on the chart.');
        H.close();return await until(()=>pop.hidden&&pal.hidden)?ok('Closed.'):no('It is still open.');
      }
      case 'open':{
        H.close();
        if(!press(x.button))return no('That is not offered on this screen.');
        if(x.row){if(!await until(()=>!pop.hidden&&q('#cp-pop [data-t="'+x.row+'"]')))return no('The tools menu did not offer it.');press('#cp-pop [data-t="'+x.row+'"]');}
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

  async function perform(actions,env){
    const said=[];let good=true;
    for(const x of actions){
      let r;try{const H=env.page?.hands;r=await one(H?yearOnScreen(x,H.state()):x,env);if(H&&/^(?:date|span|range|scroll|edge)$/.test(x.a))r={...r,text:r.text+holed(H.state())};}catch(e){if(e?.chartChanged)return no([...said,e.message].join('\n'));r=no('That did not work'+(e?.plain?': '+e.message:'.'));}
      said.push(r.text);good=good&&r.ok;
    }
    return {ok:good,text:said.join('\n')};
  }

  // env: {doc, page: window.AureumPageCompanion}. null = not mine
  function turn(text,env){
    const list=parse(text);if(!list||!env?.page?.hands)return null;
    // words that fit other talk too ("play", "close it", "next candle") are taken only while there is something on screen for them
    if(list.length===1&&list[0].soft){
      const x=list[0],s=env.page.hands.state();
      if(x.a==='rp'&&!s?.replay)return null;
      if(x.a==='close'&&env.doc.querySelector('#cp-pop')?.hidden!==false&&env.doc.querySelector('#cp-pal')?.hidden!==false)return null;
    }
    return {actions:list,run:()=>perform(list,env)};
  }

  const api={parse,dateOf,perform,turn};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.AureumSaturnControl=api;
})(typeof window!=='undefined'?window:globalThis);
